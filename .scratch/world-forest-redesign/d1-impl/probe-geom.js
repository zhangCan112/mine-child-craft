/* D1 施工探针(不入库): 480² 几何与现状读数——屏障带矩形 / 核区树清单 / 既有簇盘 */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));

const w = mkSizedWorld({size: 480});
const t0 = Date.now();
w.build('home');
console.log('build ms', Date.now() - t0);
const g = w.run('ADV_EDGE_GEOM');
console.log('ADV_O', JSON.stringify(w.run('ADV_O')));
console.log('north', JSON.stringify(g.north.rect), 'south', JSON.stringify(g.south.rect),
  'west', JSON.stringify(g.west.rect), 'east', JSON.stringify(g.east.rect));
console.log('homeGates', JSON.stringify(g.homeGates));
console.log('ADV_HUT_C', JSON.stringify(w.run('ADV_HUT_C')));
const spots = w.run('JSON.parse(JSON.stringify(advTreeSpots()))');
console.log('core spots', spots.length);
/* G-K2 盘 (292,250) r6 与核区重叠格 */
const near = spots.filter((s) => Math.hypot(s.x - 292, s.z - 250) <= 6);
console.log('core spots within G-K2 disc', JSON.stringify(near));
/* 既有 8 簇盘内是否有核区树 */
for (const gr of w.run('JSON.parse(JSON.stringify(ADV_GROVES))')) {
  const hit = spots.filter((s) => Math.hypot(s.x - (gr.cx + 160), s.z - (gr.cz + 160)) <= gr.r);
  if (hit.length) console.log('core spots in', gr.id, JSON.stringify(hit));
}
/* 新 10 簇的盘与核矩形交集 */
const NEW = [
  ['G-N5', 180, 26, 12], ['G-N6', -20, 20, 10], ['G-W1', -94, 24, 10], ['G-W2', -66, 30, 12],
  ['G-S5', 176, 134, 11], ['G-S6', 90, 214, 11], ['G-S7', 30, 172, 10],
  ['G-K1', 12, 26, 7], ['G-K2', 132, 90, 6], ['G-K4', 8, 124, 6],
];
for (const [id, cx, cz, r] of NEW) {
  const wx = cx + 160; const wz = cz + 160;
  let inCore = 0; let blocked = 0; let blockedBy = {};
  for (let x = wx - r; x <= wx + r; x++) for (let z = wz - r; z <= wz + r; z++) {
    if (Math.hypot(x - wx, z - wz) > r - 1) continue;
    if (w.run('advInCore(' + x + ',' + z + ')')) inCore++;
    /* 临时摘掉簇盘判据后的禁区 */
    const b = w.run('(function(){ const save = advOnlyProdTier; advOnlyProdTier = function(){ return false; };' +
      ' const v = advTreeBlocked(' + x + ',' + z + '); advOnlyProdTier = save; return v; })()');
    if (b) blocked++;
  }
  console.log(id, 'cells in core', inCore, 'blocked(non-grove)', blocked);
}
/* 落点安全区/通廊 与新 K 簇盘交集 */
for (const [id, cx, cz, r] of NEW) {
  const wx = cx + 160; const wz = cz + 160;
  let b0 = 0; let b1 = 0; let land = 0;
  for (let x = wx - r; x <= wx + r; x++) for (let z = wz - r; z <= wz + r; z++) {
    if (Math.hypot(x - wx, z - wz) > r) continue;
    const c = w.run('advPathCorridorAt(' + x + ',' + z + ')');
    if (c && c.band === 0) b0++;
    if (c && c.band === 1) b1++;
    if (w.run('advLandingZoneAt(' + x + ',' + z + ')')) land++;
  }
  console.log(id, 'corridor band0', b0, 'band1', b1, 'landing', land);
}
