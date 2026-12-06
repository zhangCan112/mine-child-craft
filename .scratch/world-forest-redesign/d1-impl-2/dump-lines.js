/* D1-impl-2 工具(不入库): 把 UTF-16LE(PowerShell 5.1 重定向产物)或 UTF-8 文本按行 JSON 转义落盘, 供 Read 工具直读。
    用法: node dump-lines.js <in> <out> */
'use strict';
const fs = require('node:fs');
const b = fs.readFileSync(process.argv[2]);
let t;
if (b[0] === 0xff && b[1] === 0xfe) {
  t = b.toString('utf16le').replace(/^\uFEFF/, '');
} else {
  t = b.toString('utf8');
}
const lines = t.split(/\r?\n/);
fs.writeFileSync(process.argv[3], lines.map((l) => JSON.stringify(l)).join('\n'), 'utf8');
console.log('lines', lines.length);
