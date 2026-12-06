/* D1-impl-2 探针(不入库): 同装具下新旧 480² 建场中位耗时与比值。
   旧世界 = paths-build 的 T15_BASE(515b3f6) 覆盖 adventure-core + paths-core 两件(与六个耗时测试同口径:
   home/loot/paths 用 515b3f6, k-landmarks/mine 用 ae02bef, dress 用 2ba9b01, forecourt/k-core 用 efcafb2,
   grove-rail 用 e927357——都早于 D1, 建场耗时同量级, 这里取 515b3f6 作代表)。
   用法: node --expose-gc probe-ratio.js */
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
const n = 5;
const med = (rows) => rows.slice().sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const run = (label, opts) => {
  const w = mkSizedWorld(opts);
  const rows = [];
  for (let i = 0; i < n; i++) {
    global.gc && global.gc();
    const t = performance.now();
    w.build('home');
    rows.push(Math.round(performance.now() - t));
  }
  return {label, rows, median: med(rows), hash: w.hash()};
};
const o = run('old', {size: 480, sources});
const nw = run('new', {size: 480});
console.log(JSON.stringify({old: o, new: nw, ratio: +(nw.median / o.median).toFixed(3)}));
