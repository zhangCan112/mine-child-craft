/* D1-impl-2 工具(不入库): 按行标记拼接替换。
   用法: node splice.js <file> <startMarkerFile> <endMarkerLine> <newBlockFile>
   从首个含 startMarker 的行(含)起, 到其后首条 trim 后 === endMarkerLine 的行(含)止, 整段换成 newBlockFile 内容。
   标记写在文件里避免 PowerShell 引号/编码坑。 */
'use strict';
const fs = require('node:fs');
const [file, startFile, endLine, newFile] = process.argv.slice(2);
const src = fs.readFileSync(file, 'utf8');
const eol = src.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
const lines = src.split(eol);
const startMarker = fs.readFileSync(startFile, 'utf8').replace(/\r?\n$/, '');
const block = fs.readFileSync(newFile, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
let s = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].indexOf(startMarker) >= 0) { s = i; break; }
}
if (s < 0) throw new Error('startMarker 未找到: ' + startMarker);
let e = -1;
for (let i = s + 1; i < lines.length; i++) {
  if (lines[i].trim() === endLine) { e = i; break; }
}
if (e < 0) throw new Error('endLine 未找到: ' + endLine);
const out = lines.slice(0, s).concat(block, lines.slice(e + 1));
fs.writeFileSync(file, out.join(eol), 'utf8');
console.log('spliced', file, 'lines', s + 1, '..', e + 1, '->', block.length, 'lines');
