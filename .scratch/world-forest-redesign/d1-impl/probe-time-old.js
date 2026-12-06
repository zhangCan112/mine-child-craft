/* D1 鏂藉伐鎺㈤拡(涓嶅叆搴?: 480虏 寤哄満鍒嗘璁℃椂 */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const cp=require('node:child_process');const fs=require('node:fs');const opts={size:480};opts.sources={};for(const f of ['js/adventure-core.js','js/scene-kit.js'])opts.sources[f]=cp.execSync('git show 0fa93cfad7fe7948f544da5fbccdae7825fea4c4:'+f,{cwd:'.',maxBuffer:64*1024*1024}).toString('utf8');const w = mkSizedWorld(opts);
w.run('(function(){ globalThis.__t = {}; const names = ["advBaseTerrain","advBuildLake","advBuildUndergroundCarve","advScatterOres",' +
  '"advBuildCave","advBuildUndergroundDress","advBuildHut","advBuildPlaza","advBuildFarm","advBuildPen","advBuildPath","advBuildPond",' +
  '"advBuildTower","advBuildStones","advBuildK","advBuildNorth","advBuildSouth","advBuildPaths","advBuildHomeMill","advCavePostPaths",' +
  '"advBuildEdgeBands","advPlantTrees","advBuildGroves","advPlantNewlandTrees","advBuildPineGrove","advPlantPumpkins","advScatterTufts",' +
  '"advScatterFlowers","advBuildMeadow"];' +
  ' for (const n of names) { if (typeof globalThis[n] !== "function") continue; const f = globalThis[n];' +
  '  globalThis[n] = function() { const t0 = performance.now(); const r = f.apply(this, arguments); const dt = performance.now() - t0;' +
  '   __t[n] = (__t[n] || 0) + dt; return r; }; } })()');
/* 閫愭《璁℃椂: 鏍稿績寰幆鍐呴儴 */
w.run('(function(){ globalThis.__t2 = {}; const names = ["advHeightAt","advNoiseAt","advForestDensity","advForestBeltAt","advPathCorridorAt","advLandingZoneAt","advTreeBlocked","advKeepoutHit","advForestSpecies","advForestRing"];' +
  ' for (const n of names) { if (typeof globalThis[n] !== "function") continue; const f = globalThis[n];' +
  '  globalThis[n] = function() { const t0 = performance.now(); const r = f.apply(this, arguments); const dt = performance.now() - t0;' +
  '   __t2[n] = __t2[n] || [0, 0]; __t2[n][0] += dt; __t2[n][1]++; return r; }; } })()');
const t0 = Date.now();
w.build('home');
console.log('total ms', Date.now() - t0);
console.log(JSON.stringify(w.run('__t'), null, 1));
console.log(JSON.stringify(w.run('__t2'), null, 1));

