/* D1 施工脚本(不入库): t16-spec-tables 头注释补 D1 18 簇 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const p = path.join(__dirname, '..', '..', '..', 'test', 'helpers', 't16-spec-tables.js');
const L = fs.readFileSync(p, 'utf8').split('\n');
const i = L.findIndex((l) => l.indexOf('/* 簇清单 8 行(') >= 0);
if (i < 0) throw new Error('header line missing');
L[i] = L[i].replace('/* 簇清单 8 行(', '/* 簇清单 18 行(');
const j = L.findIndex((l, k) => k > i && l.indexOf('deadwood=') >= 0);
if (j < 0) throw new Error('deadwood line missing');
L.splice(j + 1, 0,
  '    〔改造 D1 §2.3〕8 行 → 18 行: K 两翼与内部 +10 簇(part \'K\' 两道门 / S 侧 3 簇 /',
  '    r ≤7 无巨树小簇), 与 js/adventure-core.js ADV_GROVES 逐行同序; hasGiant/anchorExpect',
  '    = 小簇跳过巨树与盘内干锚数的消费端口径。 */');
/* 原 deadwood 行尾的注释块收尾符去掉(注释块改由新行收尾) */
L[j] = L[j].replace(' */', '');
fs.writeFileSync(p, L.join('\n'));
console.log(L.slice(i, j + 5).join('\n'));
