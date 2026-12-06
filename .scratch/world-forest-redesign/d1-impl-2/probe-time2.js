/* D1-impl-2 探针(不入库): 480² 建场分段计时, 只包粗粒度建场函数(细粒度包装开销会算进父函数)。
   用法: node probe-time2.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const w = mkSizedWorld({size: 480});
w.run('(function(){ globalThis.__t = {}; const names = ["advBaseTerrain","advScatterOres","advBuildK","advBuildPaths",' +
  '"advBuildEdgeBands","advPlantTrees","advBuildGroves","advPlantNewlandTrees","advBuildPineGrove","advScatterTufts",' +
  '"advScatterFlowers","advBuildMeadow","advBuildUndergroundDress","advBuildHomeMill","advCavePostPaths"];' +
  ' for (const n of names) { if (typeof globalThis[n] !== "function") continue; const f = globalThis[n];' +
  '  globalThis[n] = function() { const t0 = performance.now(); const r = f.apply(this, arguments); __t[n] = Math.round((__t[n] || 0) + performance.now() - t0); return r; }; } })()');
/* 计数器(零开销近似): advTreeBlocked / advForestDensity / advNoiseAt 调用次数 */
w.run('(function(){ globalThis.__c = {treeBlocked: 0, density: 0, noise: 0, heightAt: 0};' +
  ' const tb = advTreeBlocked; advTreeBlocked = function() { __c.treeBlocked++; return tb.apply(this, arguments); };' +
  ' const fd = advForestDensity; advForestDensity = function() { __c.density++; return fd.apply(this, arguments); };' +
  ' const na = advNoiseAt; advNoiseAt = function() { __c.noise++; return na.apply(this, arguments); }; })()');
for (let rep = 0; rep < 2; rep++) {
  w.run('__t = {}; __c = {treeBlocked: 0, density: 0, noise: 0, heightAt: 0};');
  const t0 = performance.now();
  w.build('home');
  console.log('total ms', Math.round(performance.now() - t0));
  console.log(JSON.stringify(w.run('__t')));
  if (rep === 1) console.log(JSON.stringify(w.run('__c')));
}
