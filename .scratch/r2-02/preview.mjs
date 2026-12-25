// 临时预览：图集 6× 最近邻放大、透明处铺品红格（目检用；不属于交付）
import fs from 'node:fs';
import {bake, encodePng} from '../../godot/tools/bake-block-atlas.mjs';
const r = bake();
const img = await (async () => { const z = await import('node:zlib'); return null; })();
// 直接从落盘 PNG 解码
const {decodePng} = await import('../../godot/tools/bake-block-atlas.mjs');
const a = decodePng(fs.readFileSync('godot/packs/vanilla/textures/atlas/block_atlas.png'));
const S = 6;
const out = new Uint8Array(a.w * S * a.h * S * 4);
for (let y = 0; y < a.h * S; y++) for (let x = 0; x < a.w * S; x++) {
  const o = (y * a.w * S + x) * 4;
  const s = ((y / S | 0) * a.w + (x / S | 0)) * 4;
  const al = a.rgba[s + 3];
  const bg = ((x / 6 | 0) + (y / 6 | 0)) % 2 ? [60, 0, 60] : [120, 0, 120];
  out[o] = (a.rgba[s] * al + bg[0] * (255 - al)) / 255;
  out[o + 1] = (a.rgba[s + 1] * al + bg[1] * (255 - al)) / 255;
  out[o + 2] = (a.rgba[s + 2] * al + bg[2] * (255 - al)) / 255;
  out[o + 3] = 255;
}
fs.mkdirSync('.scratch/r2-02', {recursive: true});
fs.writeFileSync('.scratch/r2-02/atlas_preview.png', encodePng(a.w * S, a.h * S, out));
// 像素探针：草侧上绿下棕、草顶灰、树叶有孔
const cell = (slot) => { const cx = (slot % 16) * 16, cy = (slot / 16 | 0) * 16; return (x, y) => Array.from(a.rgba.slice(((cy + y) * a.w + cx + x) * 4, ((cy + y) * a.w + cx + x) * 4 + 4)); };
const j = JSON.parse(fs.readFileSync('godot/packs/vanilla/textures/atlas/block_atlas.json', 'utf8'));
const slotOf = (id, f) => Math.round(j[id][f][0] * 16) + Math.round(j[id][f][1] * 16) * 16;
const g = cell(slotOf('minecraft:grass_block', 'side'));
console.log('grass side top/mid/bot', JSON.stringify([g(8, 1), g(8, 6), g(8, 13)]));
const t = cell(slotOf('minecraft:grass_block', 'top'));
console.log('grass top', JSON.stringify([t(0, 0), t(8, 8)]));
const l = cell(slotOf('minecraft:oak_leaves', 'side'));
let holes = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (l(x, y)[3] === 0) holes++;
console.log('leaves alpha0 pixels', holes, 'sample', JSON.stringify([l(0, 0), l(8, 8)]));
console.log('preview .scratch/r2-02/atlas_preview.png');
