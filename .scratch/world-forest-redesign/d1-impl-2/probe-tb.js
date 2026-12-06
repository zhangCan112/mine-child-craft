/* D1-impl-2 探针(不入库): advTreeBlocked 内部各段计数与成本拆分 + 表规模。
   用法: node probe-tb.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const w = mkSizedWorld({size: 480});
console.log(JSON.stringify(w.run('(function(){' +
  ' const sizes = {pits: ADV_PITS.length, nests: ADV_NESTS.length, path: ADV_PATH.length,' +
  '   keepout: ADV_HOME_KEEP_OUT.length, groves: ADV_GROVES.length};' +
  ' const N = 240 * 1000;' +
  ' const bench = function(label, f) { const t0 = performance.now(); let s = 0; for (let i = 0; i < N; i++) s += f(i);' +
  '   return [label, Math.round(performance.now() - t0), s]; };' +
  ' const rows = [];' +
  ' const h = ADV_HUT;' +
  ' rows.push(bench("hutRect", (i) => { const x = i % 480, z = (i * 7) % 480; return (x >= h.x1 - 2 && x <= h.x2 + 2 && z >= h.z1 - 2 && z <= h.z2 + 2) ? 1 : 0; }));' +
  ' rows.push(bench("lakeHypot", (i) => { const x = i % 480, z = (i * 7) % 480; return Math.hypot(x - ADV_LAKE.cx, z - ADV_LAKE.cz) <= ADV_LAKE.r + 2 ? 1 : 0; }));' +
  ' rows.push(bench("pitsLoop", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0; for (const p of ADV_PITS) if (Math.hypot(x - p.cx, z - p.cz) <= p.r + 1) k++; return k; }));' +
  ' rows.push(bench("nestsLoop", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0; for (const n of ADV_NESTS) { if (n.custom) continue; if (Math.hypot(x - n.x, z - n.z) < 4) k++; } return k; }));' +
  ' rows.push(bench("grovesLoop", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0; for (const g of ADV_GROVES) { if (Math.hypot(x - (g.cx + ADV_O.x), z - (g.cz + ADV_O.z)) <= g.r) k++; } return k; }));' +
  ' rows.push(bench("grovesLoopBBox", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0; for (const g of ADV_GROVES) { const dx = x - (g.cx + ADV_O.x), dz = z - (g.cz + ADV_O.z); if (dx > g.r || dx < -g.r || dz > g.r || dz < -g.r) continue; if (Math.hypot(dx, dz) <= g.r) k++; } return k; }));' +
  ' rows.push(bench("pathRects", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0; for (const r of ADV_PATH) if (advInRect(x, z, r)) k++; return k; }));' +
  ' rows.push(bench("fiveHypots", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0;' +
  '   if (Math.hypot(x - ADV_PINE.cx, z - ADV_PINE.cz) <= ADV_PINE.r) k++;' +
  '   if (Math.hypot(x - ADV_TOWER.x, z - ADV_TOWER.z) <= 6) k++;' +
  '   if (Math.hypot(x - ADV_STONES.cx, z - ADV_STONES.cz) <= ADV_STONES.r + 2) k++;' +
  '   if (Math.hypot(x - ADV_MEADOW.cx, z - ADV_MEADOW.cz) <= ADV_MEADOW.r + 2) k++;' +
  '   if (Math.hypot(x - ADV_POND.cx, z - ADV_POND.cz) <= ADV_POND.r + 2) k++; return k; }));' +
  ' rows.push(bench("keepoutLoop", (i) => { const x = i % 480, z = (i * 7) % 480; let k = 0; for (const r of ADV_HOME_KEEP_OUT) if (advInRect(x, z, r)) k++; return k; }));' +
  ' rows.push(bench("keepoutHit", (i) => advKeepoutHit(i % 480, (i * 7) % 480, "tree", "core") ? 1 : 0));' +
  ' rows.push(bench("full", (i) => advTreeBlocked(i % 480, (i * 7) % 480) ? 1 : 0));' +
  ' return {sizes, rows}; })()')));
