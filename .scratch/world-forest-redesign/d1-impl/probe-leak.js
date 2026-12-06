/* 漏/慢探针(不入库): 同一 vm 上下文连建 480² 五次, 看 建场耗时 / 堆 / 外存 是否逐次增长 */
'use strict';
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));
const size = parseInt(process.argv[2] || '480', 10);
const n = parseInt(process.argv[3] || '5', 10);
const w = mkSizedWorld({size});
const mb = (v) => Math.round(v / 1048576);
const rows = [];
for (let i = 0; i < n; i++) {
  global.gc && global.gc();
  const before = process.memoryUsage();
  const t0 = performance.now();
  w.build('home');
  const dt = Math.round(performance.now() - t0);
  const after = process.memoryUsage();
  rows.push({i, ms: dt, heapMB: mb(after.heapUsed), extMB: mb(after.external), abMB: mb(after.arrayBuffers), dHeap: mb(after.heapUsed - before.heapUsed)});
}
console.log(JSON.stringify(rows, null, 1));
