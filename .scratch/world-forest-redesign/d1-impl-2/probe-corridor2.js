/* D1-impl-2 探针(不入库): 通廊 band0 / 中心±2 内地表 +1..+4 层的树方块逐格归因(新旧值 + 最近干锚 + 环带)。
   用法: node probe-corridor2.js */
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
nw.build('home');
const rows = nw.run('(function(){' +
  ' const out = []; const isTree = (b) => b === 5 || b === 7 || b === 98 || b === 99;' +
  ' const axisD = (x, z) => { let dmin = 99; const cx = x - ADV_O.x, cz = z - ADV_O.z;' +
  '   for (const a of ADV_PATH_AXES) { if (a.kind !== "path") continue; let d;' +
  '     if (a.dir === "x") { if (cz < a.lo || cz > a.hi) continue; d = Math.min(Math.abs(cx - a.a1), Math.abs(cx - a.a2)); }' +
  '     else { if (cx < a.lo || cx > a.hi) continue; d = Math.min(Math.abs(cz - a.a1), Math.abs(cz - a.a2)); } if (d < dmin) dmin = d; } return dmin; };' +
  ' const nearTrunk = (x, z) => { let best = null; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {' +
  '     const tx = x + dx, tz = z + dz; const t = ADV_GROUND + advHeightAt(tx, tz);' +
  '     const b = worldCells[((t + 1) * WORLD_D + tz) * WORLD_W + tx]; if (b !== 5 && b !== 98) continue;' +
  '     const d = Math.hypot(dx, dz); if (!best || d < best.d) best = {dx, dz, d: +d.toFixed(2), log: b, axisD: axisD(tx, tz)}; } return best; };' +
  ' for (let x = 2; x < WORLD_W - 2; x++) for (let z = 2; z < WORLD_D - 2; z++) {' +
  '   const c = advPathCorridorAt(x, z); if (!c || c.kind !== "path" || c.band !== 0) continue;' +
  '   const top = ADV_GROUND + advHeightAt(x, z);' +
  '   for (let y = top + 1; y <= top + 4; y++) { const b = worldCells[(y * WORLD_D + z) * WORLD_W + x]; if (!isTree(b)) continue;' +
  '     out.push({x, y, z, up: y - top, id: b, axisD: axisD(x, z), ring: advForestRing(x, z).id, inCore: advInCore(x, z), trunk: nearTrunk(x, z)}); } }' +
  ' return out; })()');
for (const r of rows) r.old = oa[(r.y * nw.D + r.z) * nw.W + r.x];
const byD = {};
for (const r of rows) { const k = 'd' + r.axisD; (byD[k] = byD[k] || []).push(r); }
for (const k of Object.keys(byD).sort()) {
  console.log(k, 'count', byD[k].length);
  for (const r of byD[k]) console.log('  ', JSON.stringify(r));
}
