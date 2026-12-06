/* D1-impl-2 探针(不入库): 核区窗(x∈[192,288) z∈[184,288) y∈[25,42)) 旧树格(5/7)在新世界的去向分类。
   用法: node probe-core37.js */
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
const spotsOld = ow.run('JSON.stringify(advTreeSpots())');
const nw = mkSizedWorld({size: 480});
nw.build('home');
const na = nw.cells();
const spotsNew = nw.run('JSON.stringify(advTreeSpots())');
console.log('spots equal', spotsOld === spotsNew, 'n', JSON.parse(spotsNew).length);
/* 逐棵: 37 棵核心橡树各自"干柱 + 以干为心 5×5 冠包络"的格集, 新旧逐格比对 */
const trees = JSON.parse(spotsNew);
let perTreeEqual = 0; const unequal = [];
for (const t of trees) {
  const diffs = [];
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = 25; y < 42; y++) {
    const i = (y * nw.D + (t.z + dz)) * nw.W + (t.x + dx);
    const a = oa[i]; const b = na[i];
    const isTreeA = a === 5 || a === 7; const isTreeB = b === 5 || b === 7 || b === 98 || b === 99;
    if (a === b) continue;
    if (isTreeA || isTreeB) diffs.push([t.x + dx, y, t.z + dz, a, b]);
  }
  if (diffs.length === 0) perTreeEqual++; else unequal.push({tree: t, diffs: diffs.slice(0, 6), n: diffs.length});
}
console.log('perTreeEqual', perTreeEqual, '/', trees.length);
for (const u of unequal) console.log(JSON.stringify(u));
/* 窗内旧树格去向 */
const cls = {};
for (let x = 192; x < 288; x++) for (let z = 184; z < 288; z++) for (let y = 25; y < 42; y++) {
  const i = (y * nw.D + z) * nw.W + x;
  if (oa[i] !== 5 && oa[i] !== 7) continue;
  if (oa[i] === na[i]) continue;
  const k = oa[i] + '->' + na[i]; cls[k] = (cls[k] || 0) + 1;
}
console.log('window old tree cells changed:', JSON.stringify(cls));
