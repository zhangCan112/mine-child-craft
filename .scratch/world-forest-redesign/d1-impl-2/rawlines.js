/* D1-impl-2 工具(不入库): 按行号打印原始字节(JSON 转义, 看得见前导空格)。
   用法: node rawlines.js <file> <from> <to> */
'use strict';
const fs = require('node:fs');
const [file, from, to] = process.argv.slice(2);
const src = fs.readFileSync(file, 'utf8');
const eol = src.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
const lines = src.split(eol);
console.log('eol', JSON.stringify(eol), 'total', lines.length);
for (let i = Number(from); i <= Number(to); i++) console.log(i, JSON.stringify(lines[i - 1]));
