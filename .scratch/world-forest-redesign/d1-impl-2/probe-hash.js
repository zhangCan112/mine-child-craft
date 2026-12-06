/* D1-impl-2 探针(不入库): 480² home 建场 sha256 + 孤立建场中位耗时。
   用法: node [--expose-gc] probe-hash.js [size] [n] */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const size = parseInt(process.argv[2] || '480', 10);
const n = parseInt(process.argv[3] || '5', 10);
const w = mkSizedWorld({size});
const t0 = performance.now();
w.build('home');
const first = Math.round(performance.now() - t0);
const hash = w.hash();
const rows = [];
for (let i = 0; i < n; i++) {
  global.gc && global.gc();
  const t = performance.now();
  w.build('home');
  rows.push(Math.round(performance.now() - t));
}
const sorted = rows.slice().sort((a, b) => a - b);
const hash2 = w.hash();
console.log(JSON.stringify({size, firstMs: first, hash, hashAgain: hash2, same: hash === hash2,
  rows, median: sorted[Math.floor(sorted.length / 2)], min: sorted[0], max: sorted[sorted.length - 1]}));
