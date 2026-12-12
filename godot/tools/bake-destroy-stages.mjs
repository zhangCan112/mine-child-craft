#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng, encodePng} from './bake-block-atlas.mjs';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const SRC_DIR = path.join(PACK, 'raw', 'textures', 'block');
const OUT_DIR = path.join(PACK, 'textures', 'atlas');
const PNG_OUT = path.join(OUT_DIR, 'destroy_stages.png');
const JSON_OUT = path.join(OUT_DIR, 'destroy_stages.json');
const CELL_PX = 16;
const FRAMES = 10;
const sha1 = (b) => createHash('sha1').update(b).digest('hex');

function bake() {
  const imgs = [];
  for (let i = 0; i < FRAMES; i++) {
    const file = path.join(SRC_DIR, `destroy_stage_${i}.png`);
    if (!fs.existsSync(file)) throw new Error(`贴图缺失 raw/textures/block/destroy_stage_${i}.png（raw/ 由 node godot/tools/import-vanilla.mjs 解出）`);
    const img = decodePng(fs.readFileSync(file));
    if (img.w !== CELL_PX || img.h !== CELL_PX) {
      throw new Error(`destroy_stage_${i}.png 为 ${img.w}×${img.h}，非 ${CELL_PX}×${CELL_PX}`);
    }
    imgs.push(img);
  }
  const w = CELL_PX * FRAMES;
  const h = CELL_PX;
  const atlas = new Uint8Array(w * h * 4);
  for (let f = 0; f < FRAMES; f++) {
    const img = imgs[f];
    for (let y = 0; y < h; y++) {
      atlas.set(img.rgba.subarray(y * CELL_PX * 4, (y + 1) * CELL_PX * 4), (y * w + f * CELL_PX) * 4);
    }
  }
  const png = encodePng(w, h, atlas);
  const json = `${JSON.stringify({frames: FRAMES, size: [w, h]})}\n`;
  return {png, json, meta: {frames: FRAMES, w, h, bytes: png.length}};
}

function verify() {
  const bad = [];
  for (const f of [PNG_OUT, JSON_OUT]) {
    if (!fs.existsSync(f)) bad.push(`${path.basename(f)}: 文件缺失`);
  }
  if (bad.length === 0) {
    const r = bake();
    if (sha1(fs.readFileSync(PNG_OUT)) !== sha1(r.png)) bad.push('destroy_stages.png: 与内存重烘不一致');
    if (fs.readFileSync(JSON_OUT, 'utf8') !== r.json) bad.push('destroy_stages.json: 与内存重烘不一致');
    const meta = JSON.parse(fs.readFileSync(JSON_OUT, 'utf8'));
    if (meta.frames !== FRAMES || meta.size[0] !== CELL_PX * FRAMES || meta.size[1] !== CELL_PX) {
      bad.push('destroy_stages.json: frames/size 与烘焙口径不符');
    }
  }
  if (bad.length > 0) {
    console.error(`verify FAIL:\n${bad.join('\n')}`);
    return false;
  }
  console.log('verify OK: destroy_stages.png / destroy_stages.json 与内存重烘一致');
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  if (process.argv.includes('--verify')) {
    process.exit(verify() ? 0 : 1);
  }
  const r = bake();
  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(PNG_OUT, r.png);
  fs.writeFileSync(JSON_OUT, r.json);
  console.log(`baked: destroy_stages.png ${r.meta.w}×${r.meta.h}（${r.meta.frames} 帧，${r.meta.bytes} B sha1=${sha1(r.png)}）`);
  console.log(`baked: destroy_stages.json ${Buffer.byteLength(r.json)} B`);
}
