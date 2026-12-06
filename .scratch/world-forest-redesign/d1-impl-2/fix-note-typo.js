/* D1-impl-2 工具(不入库): 六个重定基线文件头注里「重定前 对 X」去掉多余的「对」。 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const T = path.join(__dirname, '..', '..', '..', 'test');
for (const f of ['adventure-grove-rail', 'adventure-home-build', 'adventure-k-landmarks-build',
  'adventure-paths-build', 'adventure-underground-dress-build', 'adventure-mine-build']) {
  const p = path.join(T, f + '.test.js');
  let s = fs.readFileSync(p, 'utf8');
  const n = s.split('失准, 重定前 对 ').length - 1;
  s = s.split('失准, 重定前 对 ').join('失准, 重定前 ');
  fs.writeFileSync(p, s, 'utf8');
  console.log(f, 'fixed', n);
}
