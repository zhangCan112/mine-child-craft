/* D1-impl-2 探针(不入库): 通廊 band 0 / 中心 ±2 内"新增树方块"(旧 0 新树)按 up 分层计数 + 新世界 hash。
   用法: node probe-clear.js */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e';
const sources = {};
for (const f of ['js/adventure-core.js', 'js/adventure-paths-core.js']) {
  sources[f] = execSync('git show ' + BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
}
const ow = mkSizedWorld({size: 480, sources});
ow.build('home');
const oa = ow.cells();
const nw = mkSizedWorld({size: 480});
const t0 = performance.now();
nw.build('home');
const ms = Math.round(performance.now() - t0);
const rows = nw.run('(function(){' +
  ' const out = []; const isTree = (b) => b === 5 || b === 7 || b === 98 || b === 99;' +
  ' const axisD = (x, z) => { let dmin = 99; const cx = x - ADV_O.x, cz = z - ADV_O.z;' +
  '   for (const a of ADV_PATH_AXES) { if (a.kind !== "path") continue; let d;' +
  '     if (a.dir === "x") { if (cz < a.lo || cz > a.hi) continue; d = Math.min(Math.abs(cx - a.a1), Math.abs(cx - a.a2)); }' +
  '     else { if (cx < a.lo || cx > a.hi) continue; d = Math.min(Math.abs(cz - a.a1), Math.abs(cz - a.a2)); } if (d < dmin) dmin = d; } return dmin; };' +
  ' for (let x = 2; x < WORLD_W - 2; x++) for (let z = 2; z < WORLD_D - 2; z++) {' +
  '   const c = advPathCorridorAt(x, z); if (!c || c.band !== 0) continue;' +
  '   const top = ADV_GROUND + advHeightAt(x, z);' +
  '   for (let up = 1; up <= 4; up++) { const b = worldCells[((top + up) * WORLD_D + z) * WORLD_W + x]; if (!isTree(b)) continue;' +
  '     out.push({x, z, up, id: b, kind: c.kind, d: c.kind === "ring" ? 0 : axisD(x, z), ring: advForestRing(x, z).id}); } }' +
  ' return out; })()');
const acc = {};
/* 旧值需要 top: 重算 top 以定位旧格 */
const topOf = (x, z) => 24 + ow.run('advHeightAt(' + x + ',' + z + ')');
for (const r of rows) {
  const topO = topOf(r.x, r.z);
  r.old = oa[((topO + r.up) * nw.D + r.z) * nw.W + r.x];
  const k = (r.kind === 'ring' ? 'ring' : 'd' + r.d) + '/up' + r.up + '/' + (r.old === 0 ? 'NEW' : 'old');
  acc[k] = (acc[k] || 0) + 1;
}
const keys = Object.keys(acc).sort();
console.log('build ms', ms, 'hash', nw.hash());
for (const k of keys) console.log(k, acc[k]);
console.log('NEW at up<=2 in band0:', JSON.stringify(rows.filter((r) => r.up <= 2 && r.old === 0)));
