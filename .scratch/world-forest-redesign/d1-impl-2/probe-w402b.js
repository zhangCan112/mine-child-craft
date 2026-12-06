/* D1-impl-2 探针(不入库): W4-02 近圈树账按来源分账(新区散布 vs 其它建场件)。
    用法: node probe-w402b.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
for (const size of [320, 480]) {
  const w = mkSizedWorld({size});
  w.run('(globalThis.__treeLog = []); globalThis.__phase = "other";' +
    ' (function(){ for (const n of ["tree", "pine"]) { const f = SceneKit[n].bind(SceneKit);' +
    '  SceneKit[n] = function(x, y, z) { globalThis.__treeLog.push([x, z, n, globalThis.__phase]); return f(x, y, z); }; }' +
    '  const g = advPlantNewlandTrees; advPlantNewlandTrees = function() { globalThis.__phase = "newland"; try { return g(); } finally { globalThis.__phase = "other"; } };' +
    '  const h = advBuildGroves; advBuildGroves = function() { globalThis.__phase = "groves"; try { return h(); } finally { globalThis.__phase = "other"; } };' +
    ' })()');
  w.build('home');
  const r = w.run('(function(){ const o = ADV_O; const nearW = ADV_NEWLAND.nearW; const g = ADV_EDGE_GEOM;' +
    ' const coreX1 = 32 + o.x, coreX2 = 128 + o.x, coreZ1 = 24 + o.z, coreZ2 = 128 + o.z;' +
    ' const inBand = (x, z) => (z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1);' +
    ' const inGrove = (x, z) => ADV_GROVES.some((gr) => Math.hypot(x - (gr.cx + o.x), z - (gr.cz + o.z)) <= gr.r);' +
    ' const nearD = (x, z) => Math.max(Math.max(coreX1 - x, x - (coreX2 - 1), 0), Math.max(coreZ1 - z, z - (coreZ2 - 1), 0));' +
    ' const acc = {}; const core = {};' +
    ' for (const p of globalThis.__treeLog) { const x = Math.floor(p[0]), z = Math.floor(p[1]);' +
    '   if (x >= coreX1 && x < coreX2 && z >= coreZ1 && z < coreZ2) { const k = p[2] + "/" + p[3]; core[k] = (core[k] || 0) + 1; continue; }' +
    '   if (inBand(x, z)) continue; if (nearD(x, z) > nearW || inGrove(x, z)) continue;' +
    '   const k = p[2] + "/" + p[3]; acc[k] = (acc[k] || 0) + 1; }' +
    ' return {near: acc, core}; })()');
  console.log(size, JSON.stringify(r));
}
