/* D1-impl-2 探针(不入库): W4-02 新口径读数——近圈(非核非带非簇, d≤nearW, [40,W-40)²)树账(tree+pine 调用)
   vs 模型期望 Σ advForestDensity(静态门过滤后的格)。用法: node probe-w402.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
for (const size of [320, 480]) {
  const w = mkSizedWorld({size});
  w.run('(globalThis.__treeLog = []);' +
    ' (function(){ for (const n of ["tree", "pine"]) { const f = SceneKit[n].bind(SceneKit);' +
    '  SceneKit[n] = function(x, y, z) { globalThis.__treeLog.push([x, z]); return f(x, y, z); }; } })()');
  w.build('home');
  const r = w.run('(function(){ const o = ADV_O; const nearW = ADV_NEWLAND.nearW; const g = ADV_EDGE_GEOM;' +
    ' const coreX1 = 32 + o.x, coreX2 = 128 + o.x, coreZ1 = 24 + o.z, coreZ2 = 128 + o.z;' +
    ' const inBand = (x, z) => (z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1);' +
    ' const inGrove = (x, z) => ADV_GROVES.some((gr) => Math.hypot(x - (gr.cx + o.x), z - (gr.cz + o.z)) <= gr.r);' +
    ' const nearD = (x, z) => Math.max(Math.max(coreX1 - x, x - (coreX2 - 1), 0), Math.max(coreZ1 - z, z - (coreZ2 - 1), 0));' +
    ' const gates = g.homeGates; const yieldSet = new Set(ADV_TREE_YIELDS.map((r) => r.x + "," + r.z));' +
    ' let area = 0, expAll = 0, expStatic = 0, areaStatic = 0;' +
    ' for (let x = 40; x < WORLD_W - 40; x++) for (let z = 40; z < WORLD_D - 40; z++) {' +
    '   if (x >= coreX1 && x < coreX2 && z >= coreZ1 && z < coreZ2) continue; if (inBand(x, z)) continue; if (inGrove(x, z)) continue;' +
    '   if (nearD(x, z) > nearW) continue; area++; const d = advForestDensity(x, z, "tree"); expAll += d;' +
    '   /* 静态门(镜像 advPlantNewlandTrees 立柱前的纯判据) */' +
    '   if (advTreeBlocked(x, z)) continue; if (advKeepoutHit(x, z, "tree", "newland")) continue;' +
    '   const c = advForestCorridor(x, z); if (c && c.band === 1) { const rid = advForestRing(x, z).id; if (rid === "R0" || rid === "R1") continue; }' +
    '   if (yieldSet.has(x + "," + z)) continue;' +
    '   let nearGate = false; for (const dir in gates) if (Math.hypot(x - gates[dir].px, z - gates[dir].pz) < 3) nearGate = true; if (nearGate) continue;' +
    '   areaStatic++; expStatic += d; }' +
    ' let nearN = 0, coreN = 0;' +
    ' for (const p of globalThis.__treeLog) { const x = Math.floor(p[0]), z = Math.floor(p[1]);' +
    '   if (x >= coreX1 && x < coreX2 && z >= coreZ1 && z < coreZ2) { coreN++; continue; } if (inBand(x, z)) continue;' +
    '   if (nearD(x, z) <= nearW && !inGrove(x, z)) nearN++; }' +
    ' /* 加回让树位(T-FOR-15 回加口径) */' +
    ' for (const y of ADV_TREE_YIELDS) { const x = y.x, z = y.z; if (x >= coreX1 && x < coreX2 && z >= coreZ1 && z < coreZ2) { coreN++; continue; } if (inBand(x, z)) continue;' +
    '   if (nearD(x, z) <= nearW && !inGrove(x, z)) nearN++; }' +
    ' const coreD = coreN / ((coreX2 - coreX1) * (coreZ2 - coreZ1));' +
    ' return {area, areaStatic, nearN, coreN, expAll: +expAll.toFixed(1), expStatic: +expStatic.toFixed(1),' +
    '   ratioOld: +(nearN / area / coreD).toFixed(3), vsAll: +(nearN / expAll).toFixed(3), vsStatic: +(nearN / expStatic).toFixed(3)}; })()');
  console.log(size, JSON.stringify(r));
}
