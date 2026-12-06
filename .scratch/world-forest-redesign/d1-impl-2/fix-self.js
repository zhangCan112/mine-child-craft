/* D1-impl-2 工具(不入库): 修 fix-rebase6.js 里五处 replaceBlock 起始标记串漏闭合双引号(…)', '});' → …)", '});')。 */
'use strict';
const fs = require('node:fs');
const p = __dirname + '/fix-rebase6.js';
let s = fs.readFileSync(p, 'utf8');
const bad = ")', '});', [";
const good = ")\", '});', [";
const n = s.split(bad).length - 1;
s = s.split(bad).join(good);
fs.writeFileSync(p, s, 'utf8');
console.log('occurrences', n, '-> fixed');
