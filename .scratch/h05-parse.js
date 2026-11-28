'use strict';
const fs = require('fs');
let d = fs.readFileSync('.scratch/t-h05-full2.log', 'utf8').replace(/^\uFEFF/, '');
/* 每个测试文件一个子进程: 汇总段形如 "✖ tests 2711" 前带特殊符号, 用宽松匹配 */
const sum = [...d.matchAll(/(?:tests|pass|fail|suites|cancelled|skipped|todo)\s+[0-9]+/g)].map((m) => m[0]);
const seen = new Set();
for (const s of sum) { if (!seen.has(s)) { seen.add(s); } }
console.log([...seen].join(' | '));
/* 失败测试名: spec reporter 失败清单段 "✖ <name>" — ✖ 编码不定, 改用 "failing tests:" 后的 test at 行 */
const fails = [...d.matchAll(/^test at (test\\[^\r\n]+)$/gm)].map((m) => m[1]);
console.log('failing test locations:', fails.length);
console.log(fails.join('\n'));
