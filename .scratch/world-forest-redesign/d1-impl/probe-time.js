/* D1 施工探针(不入库): 480² 建场分段计时 */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const w = mkSizedWorld({size: 480});
w.run('(function(){ globalThis.__t = {}; const names = ["advBaseTerrain","advBuildLake","advBuildUndergroundCarve","advScatterOres",' +
  '"advBuildCave","advBuildUndergroundDress","advBuildHut","advBuildPlaza","advBuildFarm","advBuildPen","advBuildPath","advBuildPond",' +
  '"advBuildTower","advBuildStones","advBuildK","advBuildNorth","advBuildSouth","advBuildPaths","advBuildHomeMill","advCavePostPaths",' +
  '"advBuildEdgeBands","advPlantTrees","advBuildGroves","advPlantNewlandTrees","advBuildPineGrove","advPlantPumpkins","advScatterTufts",' +
  '"advScatterFlowers","advBuildMeadow"];' +
  ' for (const n of names) { if (typeof globalThis[n] !== "function") continue; const f = globalThis[n];' +
  '  globalThis[n] = function() { const t0 = performance.now(); const r = f.apply(this, arguments); const dt = performance.now() - t0;' +
  '   __t[n] = (__t[n] || 0) + dt; return r; }; } })()');
/* 逐桶计时: 核心循环内部 */
w.run('(function(){ globalThis.__t2 = {}; const names = ["advHeightAt","advNoiseAt","advForestDensity","advForestBeltAt","advPathCorridorAt","advLandingZoneAt","advTreeBlocked","advKeepoutHit","advForestSpecies","advForestRing"];' +
  ' for (const n of names) { if (typeof globalThis[n] !== "function") continue; const f = globalThis[n];' +
  '  globalThis[n] = function() { const t0 = performance.now(); const r = f.apply(this, arguments); const dt = performance.now() - t0;' +
  '   __t2[n] = __t2[n] || [0, 0]; __t2[n][0] += dt; __t2[n][1]++; return r; }; } })()');
const t0 = Date.now();
w.build('home');
console.log('total ms', Date.now() - t0);
console.log(JSON.stringify(w.run('__t'), null, 1));
console.log(JSON.stringify(w.run('__t2'), null, 1));
