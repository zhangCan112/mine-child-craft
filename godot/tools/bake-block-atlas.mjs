#!/usr/bin/env node
'use strict';
/* bake-block-atlas.mjs — 票 R2-02 契约 ①：方块贴图图集烘焙器（Node >= 20，零依赖，自带 PNG 编解码）
    输入 packs/vanilla/blocks/vanilla_blocks.json（方块表 = 方块序 + render_kind）+ packs/vanilla/raw/textures/block/*.png
      （原料 = import-vanilla.mjs 从 jar 解出的 raw/，不入库、不导入；res:// 里的 textures/block/ 只留运行时图标，
       票 G-01 起不再作为烘焙输入；raw/ 缺失先运行 node godot/tools/import-vanilla.mjs）
    输出 packs/vanilla/textures/atlas/block_atlas.png（256×256 = 16×16 格 ×16px；> 256 槽 → 512×512）
        + packs/vanilla/textures/atlas/block_atlas.json：
          { "_meta": {size, grid, cell_px, png_sha1, slots, anim?}, "<block id>": { "top"|"side"|"bottom"|"front"|"cross": [u0,v0,u1,v1] } }
          UV 为归一化格矩形（引擎侧再做 ½ 像素内缩）；同贴图去重共槽；透明通道原样保留（树叶 / 玻璃 / 花草）。
    分面表 FACES = 方块 → 槽位贴图名（jar 实名；缺省 <name>.png；缺文件硬失败）。变体随机贴图本票取第一张（M2）。
    票 R2-08 ①：动画条（<name>.png 高 = 帧数 ×16px，帧数 / frametime 读 <name>.png.mcmeta）全部帧烘进图集，
      布局 cols = ceil(frames / 16) 列 × ceil(frames / cols) 行、首帧格 cell0 = 0；第 k 帧格 = cell0 + k % cols + floor(k / cols)·grid
      （与 shader 帧格偏移同式；普通贴图取其余空闲格）；方块面映射仍指向首帧格，_meta.anim = {<name>: {cell0, frames, cols, frametime}}
      用法：node godot/tools/bake-block-atlas.mjs [--verify] [--tints-only]（缺省图集 + 着色类表一并烘）
    票 R2-08 ②：另烘 packs/vanilla/textures/atlas/block_tints.json —— 读 raw/models/block/<name>.json（沿 parent 链取
      elements 与 #贴图引用），凡带 tintindex 的面记着色类（面序 +X −X +Y −Y +Z −Z；0 无 / 1 grass / 2 foliage / 3 water）；
      着色类由 TINT_KIND 表按方块名定，缺表时沿 parent 链名推（tinted_cross → grass、leaves → foliage）、流体 → water；
      贴图名以 _overlay 结尾的面跳过（草侧叠加层本票不做）。着色类查表是烘焙期工具常数（原版 tintindex 只标「着色」不标色系）。
    --verify：内存重烘（确定性编码）与落盘 PNG / JSON 的 sha1 比对，全符 exit 0、任一不符 exit 1。 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
// 票 G-01：源贴图改读 jar 解包目录 raw/（.gdignore + gitignore，Godot 不扫描）；res:// textures/block/ 只放运行时图标
const BLOCK_TEX = path.join(PACK, 'raw', 'textures', 'block');
const OUT_DIR = path.join(PACK, 'textures', 'atlas');
const PNG_OUT = path.join(OUT_DIR, 'block_atlas.png');
const JSON_OUT = path.join(OUT_DIR, 'block_atlas.json');
const sha1 = (b) => createHash('sha1').update(b).digest('hex');

const CELL_PX = 16;
// 槽位贴图表：缺省 = <name>.png；表值 = {top, side, bottom, front?, cross?}（cross 方块只需 cross）
const FACES = {
  grass_block: {top: 'grass_block_top', side: 'grass_block_side', bottom: 'dirt'},
  oak_log: {top: 'oak_log_top', side: 'oak_log', bottom: 'oak_log_top'},
  crafting_table: {top: 'crafting_table_top', side: 'crafting_table_side', front: 'crafting_table_front', bottom: 'oak_planks'},
  furnace: {top: 'furnace_top', side: 'furnace_side', front: 'furnace_front', bottom: 'furnace_top'},
  sandstone: {top: 'sandstone_top', side: 'sandstone', bottom: 'sandstone_bottom'},
  tnt: {top: 'tnt_top', side: 'tnt_side', bottom: 'tnt_bottom'},
  water: {top: 'water_still', side: 'water_still', bottom: 'water_still'},
  snow_block: {top: 'snow', side: 'snow', bottom: 'snow'},
  bookshelf: {top: 'oak_planks', side: 'bookshelf', bottom: 'oak_planks'},
};

// ===== PNG 编解码（仅本工具用；解码支持色型 0/2/3/4/6、位深 1/2/4/8/16、非隔行；编码固定 RGBA8 filter 0）=====
const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const paeth = (a, b, c) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('非 PNG');
  let p = 8;
  let ihdr = null;
  let palette = null;
  let trns = null;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      ihdr = {w: data.readUInt32BE(0), h: data.readUInt32BE(4), depth: data[8], ct: data[9], interlace: data[12]};
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (ihdr === null || ihdr.interlace !== 0) throw new Error('PNG 隔行 / 无 IHDR 不支持');
  const {w, h, depth, ct} = ihdr;
  const channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct];
  if (channels === undefined) throw new Error(`PNG 色型 ${ct} 不支持`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = Math.max(1, (channels * depth) >> 3);
  const stride = Math.ceil(w * channels * depth / 8);
  if (raw.length !== (stride + 1) * h) throw new Error('PNG 行长不符');
  const out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      if (ft === 1) line[i] = (line[i] + a) & 0xff;
      else if (ft === 2) line[i] = (line[i] + b) & 0xff;
      else if (ft === 3) line[i] = (line[i] + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) line[i] = (line[i] + paeth(a, b, c)) & 0xff;
      else if (ft !== 0) throw new Error(`PNG filter ${ft} 不支持`);
    }
    const sample = (x, ch) => {
      const bitPos = x * channels * depth + ch * depth;
      const byte = line[bitPos >> 3];
      if (depth === 8 || depth === 16) return byte; // 16 位取高字节
      return (byte >> (8 - depth - (bitPos & 7))) & ((1 << depth) - 1); // 1/2/4 位：原始样本值
    };
    const gray = (v) => (depth === 1 ? v * 255 : depth === 2 ? v * 85 : depth === 4 ? v * 17 : v);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (ct === 0 || ct === 4) {
        const g = gray(sample(x, 0));
        out[o] = g; out[o + 1] = g; out[o + 2] = g;
        out[o + 3] = ct === 4 ? gray(sample(x, 1)) : (trns !== null && sample(x, 0) === trns[0] ? 0 : 255);
      } else if (ct === 3) {
        const idx = sample(x, 0);
        if (palette === null || idx * 3 + 2 >= palette.length) throw new Error('PNG 调色板越界');
        out[o] = palette[idx * 3]; out[o + 1] = palette[idx * 3 + 1]; out[o + 2] = palette[idx * 3 + 2];
        out[o + 3] = trns !== null && idx < trns.length ? trns[idx] : 255;
      } else {
        out[o] = sample(x, 0); out[o + 1] = sample(x, 1); out[o + 2] = sample(x, 2);
        out[o + 3] = ct === 6 ? sample(x, 3) : 255;
      }
    }
    prev = line;
  }
  return {w, h, rgba: out};
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ===== 烘焙 =====
// 票 R2-08 ①：动画条元数据 —— {frames, frametime}（缺 .mcmeta = 单帧；帧数 = 高 / 16）
function animMeta(name, img) {
  if (img.h === CELL_PX) return null;
  const metaFile = path.join(BLOCK_TEX, `${name}.png.mcmeta`);
  if (!fs.existsSync(metaFile)) throw new Error(`动画条 ${name}.png 缺 .mcmeta`);
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')).animation ?? {};
  const frametime = meta.frametime ?? 1;
  let frames = meta.frames ?? img.h / CELL_PX;
  if (!Array.isArray(frames)) frames = img.h / CELL_PX;
  if (img.h % CELL_PX !== 0 || frames > img.h / CELL_PX) throw new Error(`动画条 ${name}.png 帧数与高度不符`);
  return {frames, frametime};
}

function bake() {
  const defs = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
  // 第一遍：方块 → 面槽 → 贴图名（先收集再分配，动画帧数决定图集尺寸）
  const blocks = {};
  const texNames = new Set();
  for (const def of defs) {
    const name = def.id.replace(/^minecraft:/, '');
    const faces = FACES[name] ?? {top: name, side: name, bottom: name};
    const cross = def.render_kind === 'cross';
    const out = {};
    for (const slotName of cross ? ['cross'] : ['top', 'side', 'bottom', 'front']) {
      const tex = cross ? (faces.cross ?? name) : faces[slotName];
      if (tex === undefined) continue;
      out[slotName] = tex;
      texNames.add(tex);
    }
    blocks[def.id] = out;
  }
  const anims = {}; // 贴图名 → {frames, frametime, cols, rows}
  let slotTotal = 0;
  for (const name of texNames) {
    const file = path.join(BLOCK_TEX, `${name}.png`);
    if (!fs.existsSync(file)) throw new Error(`贴图缺失 raw/textures/block/${name}.png（raw/ 由 node godot/tools/import-vanilla.mjs 解出）`);
    const img = decodePng(fs.readFileSync(file));
    if (img.w !== CELL_PX || img.h % CELL_PX !== 0) throw new Error(`贴图 ${name}.png 为 ${img.w}×${img.h}，非 ${CELL_PX}×${CELL_PX}`);
    const meta = animMeta(name, img);
    if (meta !== null) {
      const cols = Math.ceil(meta.frames / 16);
      anims[name] = {...meta, cols, rows: Math.ceil(meta.frames / cols)};
      slotTotal += meta.frames;
    } else {
      slotTotal += 1;
    }
  }
  const grid = slotTotal > 256 ? 32 : 16;
  const cache = new Map(); // 贴图名 → {slot, rgba}
  const slots = []; // slot → {cell, rgba}（cell = 图集格号）
  const used = new Set(); // 已占格号（动画帧占 cols 列 × rows 行的整块，其余格按序填普通贴图）
  const cellOf = (e) => [e.cell % grid, Math.floor(e.cell / grid)];
  // 第二遍：分配格位 —— 动画帧先占块（第 k 帧 = cell0 + k % cols + floor(k / cols)·grid，与 shader 帧格偏移同式；
  // cell0 = 0 起、cols 列 × rows 行不出图集），普通贴图再按面槽序去重、取最小空闲格
  const animOut = {};
  for (const [name, a] of Object.entries(anims)) {
    if (a.rows > grid) throw new Error(`动画条 ${name} ${a.rows} 行超出 ${grid} 格图集`);
    const img = decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
    const cell0 = 0;
    if (a.cols > grid) throw new Error(`动画条 ${name} ${a.cols} 列超出 ${grid} 格图集`);
    let first = null;
    for (let k = 0; k < a.frames; k++) {
      const cell = cell0 + (k % a.cols) + Math.floor(k / a.cols) * grid;
      if (used.has(cell)) throw new Error(`动画条 ${name} 帧 ${k} 格 ${cell} 重叠`);
      used.add(cell);
      const rgba = img.rgba.slice(k * CELL_PX * CELL_PX * 4, (k + 1) * CELL_PX * CELL_PX * 4);
      const entry = {cell, rgba};
      slots.push(entry);
      if (first === null) first = entry;
    }
    cache.set(name, first);
    animOut[name] = {cell0, frames: a.frames, cols: a.cols, frametime: a.frametime};
  }
  const slotOf = (name) => {
    if (cache.has(name)) return cache.get(name);
    const img = decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
    let cell = 0;
    while (used.has(cell)) cell++;
    if (cell >= grid * grid) throw new Error(`图集 ${grid}×${grid} 格已满（${name}.png 无处安放）`);
    used.add(cell);
    const entry = {cell, rgba: img.rgba};
    slots.push(entry);
    cache.set(name, entry);
    return entry;
  };
  const size = grid * CELL_PX;
  const atlas = new Uint8Array(size * size * 4);
  const mapping = {};
  let nRects = 0;
  let transparent = 0;
  for (const [id, faces] of Object.entries(blocks)) {
    mapping[id] = {};
    for (const [slotName, tex] of Object.entries(faces)) {
      const e = slotOf(tex);
      const [cx, cy] = cellOf(e);
      mapping[id][slotName] = [cx / grid, cy / grid, (cx + 1) / grid, (cy + 1) / grid];
      nRects += 1;
    }
  }
  // 写图集：全部槽（动画帧含首帧）各占一格
  for (const e of slots) {
    const [cx, cy] = cellOf(e);
    for (let row = 0; row < CELL_PX; row++) {
      atlas.set(e.rgba.subarray(row * CELL_PX * 4, (row + 1) * CELL_PX * 4),
        (((cy * CELL_PX + row) * size) + cx * CELL_PX) * 4);
    }
  }
  for (let i = 3; i < atlas.length; i += 4) if (atlas[i] < 255) transparent += 1;
  const png = encodePng(size, size, atlas);
  const json = JSON.stringify({_meta: {
    size, grid, cell_px: CELL_PX, png_sha1: sha1(png), png_bytes: png.length,
    blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent_pixels: transparent,
    ...(Object.keys(animOut).length > 0 ? {anim: animOut} : {}),
    source: 'packs/vanilla/textures/block（W3-04 import-vanilla 抽取）；分面表 tools/bake-block-atlas.mjs FACES',
  }, ...Object.fromEntries(Object.entries(mapping))}, null, 2) + '\n';
  return {png, json, meta: {size, grid, blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent, bytes: png.length}};
}

// ===== 票 R2-08 ②：tintindex 面着色类表 =====
const RAW_MODELS = path.join(PACK, 'raw', 'models', 'block');
// 产物住 textures/atlas/（与 block_atlas.json 同处）：packs/<包>/blocks/ 单层 *.json 会被 McPacks 当方块表加载（实测登记失败），不可放
const TINTS_OUT = path.join(OUT_DIR, 'block_tints.json');
// 引擎面序 +X −X +Y −Y +Z −Z（VERTEX_CONTRACT.md）← 模型面名（east/west/up/down/south/north = ±X/±Y/±Z）
const MODEL_FACE_TO_ENGINE = {east: 0, west: 1, up: 2, down: 3, south: 4, north: 5};
// 着色类表（方块名 → grass / foliage / water）；缺表时沿 parent 链名推、流体 → water
// （云杉 / 白桦树叶 Java 用常数色 0x619961 / 0x80A755，不走 colormap——本包当前未含，记偏差待后续票）
const TINT_KIND = {
  grass_block: 'grass', short_grass: 'grass', fern: 'grass', bush: 'grass', lily_of_the_valley: 'grass',
  oak_leaves: 'foliage', jungle_leaves: 'foliage', acacia_leaves: 'foliage', dark_oak_leaves: 'foliage',
  flowering_azalea_leaves: 'foliage', azalea_leaves: 'foliage', cherry_leaves: 'foliage',
  pale_oak_leaves: 'foliage', mangrove_leaves: 'foliage',
  water: 'water',
};
const KIND_INT = {grass: 1, foliage: 2, water: 3};

function loadModel(name) {
  const file = path.join(RAW_MODELS, `${name}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

// 沿 parent 链：textures 子覆盖父（子先写、父只补缺）、取链上第一个带 elements 的模型（子无则用父）
function resolveModel(name) {
  const textures = {};
  let elements = null;
  const chain = [];
  let cur = name;
  const seen = new Set();
  while (cur !== null && !seen.has(cur)) {
    seen.add(cur);
    const m = loadModel(cur);
    if (m === null) break;
    chain.push(cur);
    for (const [k, v] of Object.entries(m.textures ?? {})) {
      if (!(k in textures)) textures[k] = v;
    }
    if (elements === null && Array.isArray(m.elements)) elements = m.elements;
    const parent = m.parent ?? null;
    cur = parent === null ? null : String(parent).replace(/^minecraft:block\//, '').replace(/^block\//, '');
  }
  return {textures, elements, chain};
}

function bakeTints() {
  const defs = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
  const out = {};
  const kinds = {};
  for (const def of defs) {
    const name = def.id.replace(/^minecraft:/, '');
    // 着色类：表 > parent 链名推 > 流体
    let kind = TINT_KIND[name] ?? null;
    const res = name === 'water' || def.is_fluid ? {textures: {}, elements: null, chain: []} : resolveModel(name);
    if (kind === null && res.chain.includes('tinted_cross')) kind = 'grass';
    if (kind === null && res.chain.includes('leaves')) kind = 'foliage';
    if (kind === null && def.is_fluid) kind = 'water';
    if (kind === null) continue;
    const faces = [0, 0, 0, 0, 0, 0];
    if (res.elements === null) {
      if (def.is_fluid) faces.fill(KIND_INT[kind]); // 流体无模型：六面全着色
    } else {
      for (const el of res.elements) {
        for (const [fname, face] of Object.entries(el.faces ?? {})) {
          const f = MODEL_FACE_TO_ENGINE[fname];
          if (f === undefined || face.tintindex === undefined) continue;
          let tex = String(face.texture ?? '');
          while (tex.startsWith('#')) tex = String(res.textures[tex.slice(1)] ?? '');
          if (/_overlay$/.test(tex.replace(/^minecraft:block\//, ''))) continue; // 草侧叠加层跳过
          faces[f] = KIND_INT[kind];
        }
      }
    }
    if (def.render_kind === 'cross' && faces.some((v) => v > 0)) faces.fill(faces.find((v) => v > 0)); // cross 六面同格同类
    if (faces.some((v) => v > 0)) {
      out[def.id] = faces;
      kinds[name] = kind;
    }
  }
  const json = JSON.stringify({_meta: {
    source: 'packs/vanilla/raw/models/block/*.json tintindex（沿 parent 链）；着色类表 tools/bake-block-atlas.mjs TINT_KIND',
    face_order: '+X -X +Y -Y +Z -Z', kind_int: KIND_INT, kinds,
  }, ...out}, null, 2) + '\n';
  return {json, meta: {blocks: Object.keys(out).length, kinds}};
}

function writeOut(r) {
  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(PNG_OUT, r.png);
  fs.writeFileSync(JSON_OUT, r.json);
}

function writeTints() {
  const r = bakeTints();
  fs.mkdirSync(path.dirname(TINTS_OUT), {recursive: true});
  fs.writeFileSync(TINTS_OUT, r.json);
  console.log(`block_tints.json: ${r.meta.blocks} 个方块有着色面（${Object.entries(r.meta.kinds).map(([k, v]) => `${k}=${v}`).join(', ')}）`);
}

function verify() {
  const bad = [];
  for (const f of [PNG_OUT, JSON_OUT]) if (!fs.existsSync(f)) bad.push(`${path.basename(f)}: 文件缺失`);
  if (bad.length === 0) {
    const r = bake();
    const diskPng = fs.readFileSync(PNG_OUT);
    const diskJson = fs.readFileSync(JSON_OUT, 'utf8');
    if (sha1(diskPng) !== sha1(r.png)) bad.push('block_atlas.png: 与内存重烘不一致');
    if (diskJson !== r.json) bad.push('block_atlas.json: 与内存重烘不一致');
    const meta = JSON.parse(diskJson)._meta;
    if (meta.png_sha1 !== sha1(diskPng)) bad.push('block_atlas.json._meta.png_sha1 != 落盘 PNG sha1');
  }
  if (fs.existsSync(TINTS_OUT)) {
    if (fs.readFileSync(TINTS_OUT, 'utf8') !== bakeTints().json) bad.push('block_tints.json: 与内存重烘不一致');
  }
  if (bad.length > 0) {
    console.error(`verify FAIL:\n${bad.join('\n')}`);
    return false;
  }
  console.log('verify OK: block_atlas.png / block_atlas.json / block_tints.json 全部一致');
  return true;
}

export {bake, bakeTints, decodePng, encodePng};

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  if (process.argv.includes('--verify')) {
    process.exit(verify() ? 0 : 1);
  }
  if (!process.argv.includes('--tints-only')) {
    const r = bake();
    writeOut(r);
    console.log(`baked: ${r.meta.blocks} blocks / ${r.meta.slots} slots（${r.meta.rects} 面槽矩形，${r.meta.transparent} 透明像素）`);
    console.log(`block_atlas.png: ${r.meta.size}×${r.meta.size}（grid ${r.meta.grid}）${r.meta.bytes} B sha1=${sha1(r.png)}`);
    console.log(`block_atlas.json: ${Buffer.byteLength(r.json)} B`);
  }
  // 票 R2-08：着色类表随图集一并烘（--tints-only 只烘它）
  writeTints();
}
