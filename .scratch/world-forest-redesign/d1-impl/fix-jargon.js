/* D1 施工脚本(不入库): D1 设计稿 6 处黑话 → 标准术语(docs/process-glossary.md), 只改词不改语义 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const p = path.join(__dirname, '..', '..', '..', 'docs', 'design', 'world-forest-redesign-rework-spec-forest.md');
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (s.indexOf(a) < 0) throw new Error('missing: ' + a);
  if (s.indexOf(a) !== s.lastIndexOf(a)) throw new Error('multi: ' + a);
  s = s.replace(a, b);
};
rep('巨橡 / 巨桦 / 巨松 / 枯木 全在册）', '巨橡 / 巨桦 / 巨松 / 枯木 全部登记在案）');
rep('（桦 98/99 与松 7 全在册）', '（桦 98/99 与松 7 均已登记在案）');
rep('槽值守门的同款纪律', '槽值质量门禁的同款纪律');
rep('### 6.2 会红的测试（按红因归类）', '### 6.2 会红的测试（按失败原因分类）');
rep('| 测试 | 红因 | 处置 |', '| 测试 | 失败原因 | 处置 |');
rep('会让键集守门与', '会让键集质量门禁与');
fs.writeFileSync(p, s);
console.log('ok');
