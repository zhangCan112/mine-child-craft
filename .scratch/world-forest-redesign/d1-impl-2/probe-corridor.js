/* D1-impl-2 探针(不入库): 路床通廊内草丛/花/树方块分布量化(决定东径诊断的修法)。
   用法: node probe-corridor.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const w = mkSizedWorld({size: 480});
w.build('home');
console.log(JSON.stringify(w.run('(function(){' +
  ' const acc = {band0: {tuft: 0, flower: 0, tree: 0, cells: 0}, center2: {tuft: 0, flower: 0, tree: 0, cells: 0},' +
  '   band1: {tuft: 0, flower: 0, tree: 0, cells: 0}, ring0: {tuft: 0, flower: 0, tree: 0, cells: 0}};' +
  ' const isTree = (b) => b === 5 || b === 7 || b === 98 || b === 99;' +
  ' const isFlower = (b) => b === B_FLOWER_Y || b === B_FLOWER_W;' +
  ' for (let x = 2; x < WORLD_W - 2; x++) for (let z = 2; z < WORLD_D - 2; z++) {' +
  '   const c = advPathCorridorAt(x, z); if (!c) continue;' +
  '   const top = ADV_GROUND + advHeightAt(x, z);' +
  '   let k = null;' +
  '   if (c.kind === "ring") k = "ring0"; else if (c.band === 0) k = "band0"; else k = "band1";' +
  '   for (let y = top + 1; y <= top + 2; y++) { const b = worldCells[(y * WORLD_D + z) * WORLD_W + x];' +
  '     if (b === 0) continue; const a = acc[k]; if (b === B_GRASS_TUFT) a.tuft++; else if (isFlower(b)) a.flower++; else if (isTree(b)) a.tree++; }' +
  '   acc[k].cells++;' +
  '   /* 中心 ±2: 到轴 a1/a2 的距离 ≤ 2 */' +
  '   let dmin = 99; const cx = x - ADV_O.x, cz = z - ADV_O.z;' +
  '   for (const a of ADV_PATH_AXES) { if (a.kind !== "path") continue; let d;' +
  '     if (a.dir === "x") { if (cz < a.lo || cz > a.hi) continue; d = Math.min(Math.abs(cx - a.a1), Math.abs(cx - a.a2)); }' +
  '     else { if (cx < a.lo || cx > a.hi) continue; d = Math.min(Math.abs(cz - a.a1), Math.abs(cz - a.a2)); } if (d < dmin) dmin = d; }' +
  '   if (dmin <= 2) { acc.center2.cells++; for (let y = top + 1; y <= top + 2; y++) { const b = worldCells[(y * WORLD_D + z) * WORLD_W + x];' +
  '     if (b === 0) continue; const a = acc.center2; if (b === B_GRASS_TUFT) a.tuft++; else if (isFlower(b)) a.flower++; else if (isTree(b)) a.tree++; } }' +
  ' }' +
  ' /* 北径轴心 (218/219) z∈[130,150] 草丛计数(D1-R2-grass-closeup 机位脚下) */' +
  ' let closeupTufts = 0; for (let x = 216; x <= 221; x++) for (let z = 130; z <= 150; z++) {' +
  '   const top = ADV_GROUND + advHeightAt(x, z); if (worldCells[((top + 1) * WORLD_D + z) * WORLD_W + x] === B_GRASS_TUFT) closeupTufts++; }' +
  ' const ids = {tuft: B_GRASS_TUFT, fy: B_FLOWER_Y, fw: B_FLOWER_W};' +
  ' return {acc, closeupTufts_216to221_z130to150: closeupTufts, ids}; })()'), null, 1));
