#!/usr/bin/env node
'use strict';
/* bake-block-atlas.mjs — 票 R2-02 契约 ①：方块贴图图集烘焙器（Node >= 20，零依赖，自带 PNG 编解码）
    输入 packs/vanilla/blocks/vanilla_blocks.json（方块表 = 方块序 + render_kind）+ packs/vanilla/textures/block/*.png
    输出 packs/vanilla/textures/atlas/block_atlas.png（256×256 = 16×16 格 ×16px；> 256 槽 → 512×512）
        + packs/vanilla/textures/atlas/block_atlas.json：
          { "_meta": {size, grid, cell_px, png_sha1, slots}, "<block id>": { "top"|"side"|"bottom"|"front"|"cross": [u0,v0,u1,v1] } }
          UV 为归一化格矩形（引擎侧再做 ½ 像素内缩）；同贴图去重共槽；透明通道原样保留（树叶 / 玻璃 / 花草）。
    分面表 FACES = 方块 → 槽位贴图名（jar 实名；缺省 <name>.png；缺文件硬失败）。变体随机贴图本票取第一张（M2）。
    --verify：内存重烘（确定性编码）与落盘 PNG / JSON 的 sha1 比对，全符 exit 0、任一不符 exit 1。 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const BLOCK_TEX = path.join(PACK, 'textures', 'block');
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
function bake() {
  const defs = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
  const cache = new Map(); // 贴图名 → {slot, rgba}
  const slots = []; // slot → rgba（16×16）
  const slotOf = (name) => {
    if (cache.has(name)) return cache.get(name);
    const file = path.join(BLOCK_TEX, `${name}.png`);
    if (!fs.existsSync(file)) throw new Error(`贴图缺失 textures/block/${name}.png`);
    const img = decodePng(fs.readFileSync(file));
    // 动画条带（16×N·16，如 water_still.png 16×512）取首帧；其余尺寸硬失败
    if (img.w !== CELL_PX || img.h % CELL_PX !== 0) throw new Error(`贴图 ${name}.png 为 ${img.w}×${img.h}，非 ${CELL_PX}×${CELL_PX}`);
    const entry = {slot: slots.length, rgba: img.h === CELL_PX ? img.rgba : img.rgba.slice(0, CELL_PX * CELL_PX * 4)};
    slots.push(entry);
    cache.set(name, entry);
    return entry;
  };
  const grid = slots.length > 256 ? 32 : 16;
  const blocks = {};
  for (const def of defs) {
    const name = def.id.replace(/^minecraft:/, '');
    const faces = FACES[name] ?? {top: name, side: name, bottom: name};
    const cross = def.render_kind === 'cross';
    const out = {};
    for (const slotName of cross ? ['cross'] : ['top', 'side', 'bottom', 'front']) {
      const tex = cross ? (faces.cross ?? name) : faces[slotName];
      if (tex === undefined) continue;
      out[slotName] = tex;
    }
    blocks[def.id] = out;
  }
  const size = grid * CELL_PX;
  const atlas = new Uint8Array(size * size * 4);
  const mapping = {};
  let nRects = 0;
  let transparent = 0;
  for (const [id, faces] of Object.entries(blocks)) {
    mapping[id] = {};
    for (const [slotName, tex] of Object.entries(faces)) {
      const e = slotOf(tex);
      const cx = e.slot % grid;
      const cy = Math.floor(e.slot / grid);
      for (let row = 0; row < CELL_PX; row++) {
        atlas.set(e.rgba.subarray(row * CELL_PX * 4, (row + 1) * CELL_PX * 4),
          (((cy * CELL_PX + row) * size) + cx * CELL_PX) * 4);
      }
      mapping[id][slotName] = [cx / grid, cy / grid, (cx + 1) / grid, (cy + 1) / grid];
      nRects += 1;
    }
  }
  for (let i = 3; i < atlas.length; i += 4) if (atlas[i] < 255) transparent += 1;
  const png = encodePng(size, size, atlas);
  const json = JSON.stringify({_meta: {
    size, grid, cell_px: CELL_PX, png_sha1: sha1(png), png_bytes: png.length,
    blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent_pixels: transparent,
    source: 'packs/vanilla/textures/block（W3-04 import-vanilla 抽取）；分面表 tools/bake-block-atlas.mjs FACES',
  }, ...Object.fromEntries(Object.entries(mapping))}, null, 2) + '\n';
  return {png, json, meta: {size, grid, blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent, bytes: png.length}};
}

function writeOut(r) {
  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(PNG_OUT, r.png);
  fs.writeFileSync(JSON_OUT, r.json);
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
  if (bad.length > 0) {
    console.error(`verify FAIL:\n${bad.join('\n')}`);
    return false;
  }
  console.log('verify OK: block_atlas.png / block_atlas.json sha1 全部一致');
  return true;
}

export {bake, decodePng, encodePng};

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  if (process.argv.includes('--verify')) {
    process.exit(verify() ? 0 : 1);
  }
  const r = bake();
  writeOut(r);
  console.log(`baked: ${r.meta.blocks} blocks / ${r.meta.slots} slots（${r.meta.rects} 面槽矩形，${r.meta.transparent} 透明像素）`);
  console.log(`block_atlas.png: ${r.meta.size}×${r.meta.size}（grid ${r.meta.grid}）${r.meta.bytes} B sha1=${sha1(r.png)}`);
  console.log(`block_atlas.json: ${Buffer.byteLength(r.json)} B`);
}
