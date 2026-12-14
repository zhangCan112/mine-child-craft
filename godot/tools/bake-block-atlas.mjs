#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');

const BLOCK_TEX = path.join(PACK, 'raw', 'textures', 'block');
const OUT_DIR = path.join(PACK, 'textures', 'atlas');
const PNG_OUT = path.join(OUT_DIR, 'block_atlas.png');
const JSON_OUT = path.join(OUT_DIR, 'block_atlas.json');
const sha1 = (b) => createHash('sha1').update(b).digest('hex');

const CELL_PX = 16;

const FACES = {
  grass_block: {top: 'grass_block_top', side: 'grass_block_side', bottom: 'dirt'},
  oak_log: {top: 'oak_log_top', side: 'oak_log', bottom: 'oak_log_top'},
  crafting_table: {top: 'crafting_table_top', side: 'crafting_table_side', front: 'crafting_table_front', bottom: 'oak_planks'},
  furnace: {top: 'furnace_top', side: 'furnace_side', front: 'furnace_front', bottom: 'furnace_top'},
  sandstone: {top: 'sandstone_top', side: 'sandstone', bottom: 'sandstone_bottom'},
  tnt: {top: 'tnt_top', side: 'tnt_side', bottom: 'tnt_bottom'},
  water: {top: 'water_still', side: 'water_still', bottom: 'water_still'},
  lava: {top: 'lava_still', side: 'lava_still', bottom: 'lava_still'},
  snow_block: {top: 'snow', side: 'snow', bottom: 'snow'},
  bookshelf: {top: 'oak_planks', side: 'bookshelf', bottom: 'oak_planks'},
  deepslate: {top: 'deepslate_top', side: 'deepslate', bottom: 'deepslate_top'},
  podzol: {top: 'podzol_top', side: 'podzol_side', bottom: 'dirt'},
  birch_log: {top: 'birch_log_top', side: 'birch_log', bottom: 'birch_log_top'},
  spruce_log: {top: 'spruce_log_top', side: 'spruce_log', bottom: 'spruce_log_top'},
  jungle_log: {top: 'jungle_log_top', side: 'jungle_log', bottom: 'jungle_log_top'},
  acacia_log: {top: 'acacia_log_top', side: 'acacia_log', bottom: 'acacia_log_top'},
  dark_oak_log: {top: 'dark_oak_log_top', side: 'dark_oak_log', bottom: 'dark_oak_log_top'},
  chest: {top: 'chest_top', side: 'chest_side', bottom: 'chest_bottom', front: 'chest_front'},
  oak_slab: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_stairs: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_fence: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_door: {top: 'oak_door_top', side: 'oak_door_top', bottom: 'oak_door_bottom', front: 'oak_door_top'},
  fire: {cross: 'fire_0'},
  cactus: {top: 'cactus_top', side: 'cactus_side', bottom: 'cactus_bottom'},
  piston: {top: 'piston_top', side: 'piston_side', bottom: 'piston_bottom'},
  sticky_piston: {top: 'piston_top_sticky', side: 'piston_side', bottom: 'piston_bottom'},
  honey_block: {top: 'honey_block_top', side: 'honey_block_side', bottom: 'honey_block_bottom'},
  hopper: {top: 'hopper_top', side: 'hopper_outside', bottom: 'hopper_inside'},
  dispenser: {top: 'furnace_top', side: 'furnace_side', front: 'dispenser_front', bottom: 'furnace_top'},
  dropper: {top: 'furnace_top', side: 'furnace_side', front: 'dropper_front', bottom: 'furnace_top'},
  end_portal_frame: {top: 'end_portal_frame_top', side: 'end_portal_frame_side', bottom: 'end_stone'},
  bee_nest: {top: 'bee_nest_top', side: 'bee_nest_side', front: 'bee_nest_front', bottom: 'bee_nest_bottom'},
  beehive: {top: 'beehive_end', side: 'beehive_side', front: 'beehive_front', bottom: 'beehive_end'},
  bamboo: {cross: 'bamboo_stalk'},
  turtle_egg: {cross: 'turtle_egg'},
  creaking_heart: {top: 'creaking_heart_top', side: 'creaking_heart', bottom: 'creaking_heart_top'},
  mycelium: {top: 'mycelium_top', side: 'mycelium_side', bottom: 'dirt'},
  pale_oak_log: {top: 'pale_oak_log_top', side: 'pale_oak_log', bottom: 'pale_oak_log_top'},
  pale_oak_leaves: {top: 'pale_oak_leaves', side: 'pale_oak_leaves', bottom: 'pale_oak_leaves'},
  enchanting_table: {top: 'enchanting_table_top', side: 'enchanting_table_side', bottom: 'enchanting_table_bottom'},
  anvil: {top: 'anvil_top', side: 'anvil', bottom: 'anvil'},
  grindstone: {top: 'grindstone_round', side: 'grindstone_side', bottom: 'grindstone_pivot'},
  brewing_stand: {top: 'brewing_stand_base', side: 'brewing_stand', bottom: 'brewing_stand_base'},
};

const M3_BLOCKS = new Set([
  'oak_slab', 'oak_stairs', 'oak_fence', 'oak_door', 'oak_trapdoor', 'ladder', 'fire', 'cactus', 'powder_snow',
]);
const M3_ANIMS = new Set(['fire_0']);

const M6_BLOCKS = new Set([
  'redstone_block', 'redstone_lamp', 'lever', 'piston', 'sticky_piston',
  'slime_block', 'honey_block', 'hopper', 'dispenser', 'dropper',
  'rail', 'powered_rail', 'detector_rail',
]);

const M7_BLOCKS = new Set([
  'netherrack', 'soul_sand', 'glowstone', 'nether_bricks', 'nether_quartz_ore',
  'end_stone', 'end_portal_frame', 'dragon_egg',
]);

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
      if (depth === 8 || depth === 16) return byte;
      return (byte >> (8 - depth - (bitPos & 7))) & ((1 << depth) - 1);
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

function animMeta(name, img) {
  if (img.h === CELL_PX) return null;
  const metaFile = path.join(BLOCK_TEX, `${name}.png.mcmeta`);
  if (!fs.existsSync(metaFile)) throw new Error(`动画条 ${name}.png 缺 .mcmeta`);
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')).animation ?? {};
  const frametime = meta.frametime ?? 1;
  const rows = img.h / CELL_PX;
  if (img.h % CELL_PX !== 0) throw new Error(`动画条 ${name}.png 帧数与高度不符`);
  if (Array.isArray(meta.frames)) {
    if (meta.frames.length < 1 || meta.frames.some((v) => !Number.isInteger(v) || v < 0 || v >= rows)) {
      throw new Error(`动画条 ${name}.png 帧数与高度不符`);
    }
    return {frames: meta.frames, frametime};
  }
  return {frames: rows, frametime};
}

const CHEST_PNG = path.join(PACK, 'raw', 'textures', 'entity', 'chest', 'normal.png');
const CHEST_ICON_OUT = path.join(PACK, 'textures', 'item', 'chest.png');

const chestCells = (() => {
  let memo = null;
  return () => {
    if (memo !== null) return memo;
    const img = decodePng(fs.readFileSync(CHEST_PNG));
    const px = (x, y) => {
      const o = (y * img.w + x) * 4;
      return img.rgba.slice(o, o + 4);
    };
    const tile = (x, y) => {
      const out = new Uint8Array(CELL_PX * CELL_PX * 4);
      for (let r = 0; r < 14; r++) {
        for (let c = 0; c < 14; c++) out.set(px(x + c, y + r), ((r + 1) * CELL_PX + c + 1) * 4);
      }
      return out;
    };
    const stack = (x) => {
      const out = new Uint8Array(CELL_PX * CELL_PX * 4);
      const rows = [[14, 4, 1], [33, 10, 5]];
      for (const [y0, n, dst] of rows) {
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < 14; c++) out.set(px(x + c, y0 + r), ((dst + r) * CELL_PX + c + 1) * 4);
        }
      }
      return out;
    };
    memo = {
      chest_top: tile(14, 0),
      chest_bottom: tile(14, 19),
      chest_side: stack(0),
      chest_front: stack(42),
    };
    return memo;
  };
})();

function bake() {
  const defs = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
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
  const anims = {};
  let slotTotal = 0;
  for (const name of texNames) {
    if (chestCells()[name] !== undefined) continue;
    const file = path.join(BLOCK_TEX, `${name}.png`);
    if (!fs.existsSync(file)) throw new Error(`贴图缺失 raw/textures/block/${name}.png（raw/ 由 node godot/tools/import-vanilla.mjs 解出）`);
    const img = decodePng(fs.readFileSync(file));
    if (img.w !== CELL_PX || img.h % CELL_PX !== 0) throw new Error(`贴图 ${name}.png 为 ${img.w}×${img.h}，非 ${CELL_PX}×${CELL_PX}`);
    const meta = animMeta(name, img);
    if (meta !== null) {
      const count = Array.isArray(meta.frames) ? meta.frames.length : meta.frames;
      const cols = Math.ceil(count / 16);
      anims[name] = {
        count,
        order: Array.isArray(meta.frames) ? meta.frames : null,
        frametime: meta.frametime,
        cols,
        rows: Math.ceil(count / cols),
      };
      slotTotal += count;
    } else {
      slotTotal += 1;
    }
  }
  const grid = slotTotal > 256 ? 32 : 16;
  const cache = new Map();
  const slots = [];
  const used = new Set();
  const cellOf = (e) => [e.cell % grid, Math.floor(e.cell / grid)];
  const animOut = {};
  const placeAnim = (name, a) => {
    const img = decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
    let chosenCols = a.cols;
    let chosenCell0 = -1;
    for (let cols = a.cols; cols <= grid; cols++) {
      const rows = Math.ceil(a.count / cols);
      if (rows > grid) continue;
      for (let c0 = 0; c0 < grid * grid; c0++) {
        const x0 = c0 % grid;
        const y0 = Math.floor(c0 / grid);
        if (x0 + cols > grid || y0 + rows > grid) continue;
        let ok = true;
        for (let r = 0; r < rows && ok; r++) {
          for (let c = 0; c < cols; c++) {
            if (used.has(c0 + r * grid + c)) { ok = false; break; }
          }
        }
        if (ok) { chosenCols = cols; chosenCell0 = c0; break; }
      }
      if (chosenCell0 >= 0) break;
    }
    if (chosenCell0 < 0) throw new Error(`动画条 ${name} 超出 ${grid}×${grid} 格图集`);
    let first = null;
    for (let k = 0; k < a.count; k++) {
      const row = a.order === null ? k : a.order[k];
      const cell = chosenCell0 + (k % chosenCols) + Math.floor(k / chosenCols) * grid;
      if (used.has(cell)) throw new Error(`动画条 ${name} 帧 ${k} 格 ${cell} 重叠`);
      used.add(cell);
      const rgba = img.rgba.slice(row * CELL_PX * CELL_PX * 4, (row + 1) * CELL_PX * CELL_PX * 4);
      const entry = {cell, rgba};
      slots.push(entry);
      if (first === null) first = entry;
    }
    cache.set(name, first);
    animOut[name] = {cell0: chosenCell0, frames: a.count, cols: chosenCols, frametime: a.frametime};
  };
  if (anims.water_still !== undefined) placeAnim('water_still', anims.water_still);
  const slotOf = (name) => {
    if (cache.has(name)) return cache.get(name);
    const synth = chestCells()[name];
    let img = null;
    if (synth !== undefined) img = {w: CELL_PX, h: CELL_PX, rgba: synth};
    else img = decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
    let cell = 0;
    while (used.has(cell)) cell++;
    if (cell >= grid * grid) throw new Error(`图集 ${grid}×${grid} 格已满（${name}.png 无处安放）`);
    used.add(cell);
    const entry = {cell, rgba: img.rgba};
    slots.push(entry);
    cache.set(name, entry);
    return entry;
  };
  const placeStatics = (pick) => {
    for (const [id, faces] of Object.entries(blocks)) {
      const n = id.replace(/^minecraft:/, '');
      if (!pick(n)) continue;
      for (const tex of Object.values(faces)) {
        if (anims[tex] === undefined) slotOf(tex);
      }
    }
  };
  placeStatics((n) => !M6_BLOCKS.has(n) && !M3_BLOCKS.has(n) && !M7_BLOCKS.has(n));
  for (const [name, a] of Object.entries(anims)) {
    if (name !== 'water_still' && !M3_ANIMS.has(name)) placeAnim(name, a);
  }
  placeStatics((n) => !M6_BLOCKS.has(n) && M3_BLOCKS.has(n));
  for (const [name, a] of Object.entries(anims)) {
    if (name !== 'water_still' && M3_ANIMS.has(name)) placeAnim(name, a);
  }
  placeStatics((n) => M6_BLOCKS.has(n));
  placeStatics((n) => M7_BLOCKS.has(n));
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
  for (const e of slots) {
    const [cx, cy] = cellOf(e);
    for (let row = 0; row < CELL_PX; row++) {
      atlas.set(e.rgba.subarray(row * CELL_PX * 4, (row + 1) * CELL_PX * 4),
        (((cy * CELL_PX + row) * size) + cx * CELL_PX) * 4);
    }
  }
  for (let i = 3; i < atlas.length; i += 4) if (atlas[i] < 255) transparent += 1;
  const png = encodePng(size, size, atlas);
  const iconPng = encodePng(CELL_PX, CELL_PX, chestCells().chest_front);
  const json = JSON.stringify({_meta: {
    size, grid, cell_px: CELL_PX, png_sha1: sha1(png), png_bytes: png.length,
    blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent_pixels: transparent,
    ...(Object.keys(animOut).length > 0 ? {anim: animOut} : {}),
    source: 'packs/vanilla/textures/block（W3-04 import-vanilla 抽取）；分面表 tools/bake-block-atlas.mjs FACES',
  }, ...Object.fromEntries(Object.entries(mapping))}, null, 2) + '\n';
  return {png, json, iconPng, meta: {size, grid, blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent, bytes: png.length}};
}

const RAW_MODELS = path.join(PACK, 'raw', 'models', 'block');

const TINTS_OUT = path.join(OUT_DIR, 'block_tints.json');

const MODEL_FACE_TO_ENGINE = {east: 0, west: 1, up: 2, down: 3, south: 4, north: 5};

const TINT_KIND = {
  grass_block: 'grass', short_grass: 'grass', fern: 'grass', bush: 'grass', lily_of_the_valley: 'grass',
  oak_leaves: 'foliage', birch_leaves: 'foliage', spruce_leaves: 'foliage',
  jungle_leaves: 'foliage', acacia_leaves: 'foliage', dark_oak_leaves: 'foliage',
  flowering_azalea_leaves: 'foliage', azalea_leaves: 'foliage', cherry_leaves: 'foliage',
  mangrove_leaves: 'foliage',
  water: 'water',
};
const NO_TINT = new Set(['pale_oak_leaves']);
const KIND_INT = {grass: 1, foliage: 2, water: 3};

function loadModel(name) {
  const file = path.join(RAW_MODELS, `${name}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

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
    if (NO_TINT.has(name)) continue;
    let kind = TINT_KIND[name] ?? null;
    const res = name === 'water' || def.is_fluid ? {textures: {}, elements: null, chain: []} : resolveModel(name);
    if (kind === null && res.chain.includes('tinted_cross')) kind = 'grass';
    if (kind === null && res.chain.includes('leaves')) kind = 'foliage';
    if (kind === null && name === 'water') kind = 'water';
    if (kind === null) continue;
    const faces = [0, 0, 0, 0, 0, 0];
    if (res.elements === null) {
      if (def.is_fluid) faces.fill(KIND_INT[kind]);
    } else {
      for (const el of res.elements) {
        for (const [fname, face] of Object.entries(el.faces ?? {})) {
          const f = MODEL_FACE_TO_ENGINE[fname];
          if (f === undefined || face.tintindex === undefined) continue;
          let tex = String(face.texture ?? '');
          while (tex.startsWith('#')) tex = String(res.textures[tex.slice(1)] ?? '');
          if (/_overlay$/.test(tex.replace(/^minecraft:block\//, ''))) continue;
          faces[f] = KIND_INT[kind];
        }
      }
    }
    if (def.render_kind === 'cross' && faces.some((v) => v > 0)) faces.fill(faces.find((v) => v > 0));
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
  fs.mkdirSync(path.dirname(CHEST_ICON_OUT), {recursive: true});
  fs.writeFileSync(CHEST_ICON_OUT, r.iconPng);
}

function writeTints() {
  const r = bakeTints();
  fs.mkdirSync(path.dirname(TINTS_OUT), {recursive: true});
  fs.writeFileSync(TINTS_OUT, r.json);
  console.log(`block_tints.json: ${r.meta.blocks} 个方块有着色面（${Object.entries(r.meta.kinds).map(([k, v]) => `${k}=${v}`).join(', ')}）`);
}

function verify() {
  const bad = [];
  const files = [PNG_OUT, JSON_OUT, CHEST_ICON_OUT];
  for (const f of files) if (!fs.existsSync(f)) bad.push(`${path.basename(f)}: 文件缺失`);
  if (bad.length === 0) {
    const r = bake();
    const diskPng = fs.readFileSync(PNG_OUT);
    const diskJson = fs.readFileSync(JSON_OUT, 'utf8');
    const diskIcon = fs.readFileSync(CHEST_ICON_OUT);
    if (sha1(diskPng) !== sha1(r.png)) bad.push('block_atlas.png: 与内存重烘不一致');
    if (diskJson !== r.json) bad.push('block_atlas.json: 与内存重烘不一致');
    if (sha1(diskIcon) !== sha1(r.iconPng)) bad.push('item/chest.png: 与内存重烘不一致');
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
  console.log('verify OK: block_atlas.png / block_atlas.json / item/chest.png / block_tints.json 全部一致');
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
  writeTints();
}
