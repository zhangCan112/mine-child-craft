/* D1-impl-2 探针(不入库): 细分微基准——heightAt / advHeightAt / setBlockRaw / advTreeBlocked 单次成本。
   用法: node probe-micro.js */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const w = mkSizedWorld({size: 480});
console.log(JSON.stringify(w.run('(function(){' +
  ' const nFlats = ADV_FLATS.length, nFlatsView = advFlats().length;' +
  ' const nBase = ADV_FLATS.filter((f) => f.base !== undefined).length;' +
  ' const N = 240 * 1000;' +
  ' const bench = function(label, f) { const t0 = performance.now(); let s = 0; for (let i = 0; i < N; i++) s += f(i);' +
  '   return [label, Math.round(performance.now() - t0), s]; };' +
  ' const opts = {salt: 3305, base: 0, flats: advFlats(), org: ADV_O,' +
  '   amp: (i, j) => advRingAmp(Math.hypot(i * 16 + ADV_O.x - ADV_HUT_C.x, j * 16 + ADV_O.z - ADV_HUT_C.z))};' +
  ' const out = {nFlats, nFlatsView, nBase, rows: []};' +
  ' out.rows.push(bench("heightAt", (i) => SceneKit.heightAt(i % 480, (i * 7) % 480, opts)));' +
  ' out.rows.push(bench("advHeightAt", (i) => advHeightAt(i % 480, (i * 7) % 480)));' +
  ' out.rows.push(bench("advNoiseAt", (i) => advNoiseAt(i % 480, (i * 7) % 480)));' +
  ' out.rows.push(bench("advTreeBlocked", (i) => advTreeBlocked(i % 480, (i * 7) % 480) ? 1 : 0));' +
  ' out.rows.push(bench("advForestDensity-tree", (i) => advForestDensity(i % 480, (i * 7) % 480, "tree") * 1e6));' +
  ' out.rows.push(bench("advForestRing", (i) => advForestRing(i % 480, (i * 7) % 480).dMax));' +
  ' out.rows.push(bench("advPathCorridorAt", (i) => advPathCorridorAt(i % 480, (i * 7) % 480) ? 1 : 0));' +
  ' out.rows.push(bench("advLandingZoneAt", (i) => advLandingZoneAt(i % 480, (i * 7) % 480) ? 1 : 0));' +
  ' out.rows.push(bench("advForestBeltAt", (i) => advForestBeltAt(i % 480, (i * 7) % 480) ? 1 : 0));' +
  ' out.rows.push(bench("advKeepoutHit", (i) => advKeepoutHit(i % 480, (i * 7) % 480, "tree", "newland") ? 1 : 0));' +
  ' out.rows.push(bench("advContentRand", (i) => advContentRand(i % 480, (i * 7) % 480, 7002) * 1e6));' +
  ' out.rows.push(bench("setBlockRaw x1", (i) => { setBlockRaw(i % 480, 10, (i * 7) % 480, 3); return 0; }));' +
  ' out.rows.push(bench("setBlockRaw x28", (i) => { for (let y = 0; y < 28; y++) setBlockRaw(i % 480, y, (i * 7) % 480, 3); return 0; }));' +
  ' return out; })()')));
