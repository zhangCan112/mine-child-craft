/* D1-impl-2 工具(不入库): 按行号删段(1 基, 闭区间)。
   用法: node dellines.js <file> <from> <to> */
'use strict';
const fs = require('node:fs');
const [file, from, to] = process.argv.slice(2);
const src = fs.readFileSync(file, 'utf8');
const eol = src.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
const lines = src.split(eol);
const a = Number(from); const b = Number(to);
if (!(a >= 1 && b >= a && b <= lines.length)) throw new Error('行号越界: ' + from + '..' + to + ' / ' + lines.length);
const out = lines.slice(0, a - 1).concat(lines.slice(b));
fs.writeFileSync(file, out.join(eol), 'utf8');
console.log('deleted', file, 'lines', a, '..', b, '=', (b - a + 1), 'lines; remain', out.length);
