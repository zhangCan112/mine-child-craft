/* D1-impl-2 工具(不入库): 精确字符串替换, 旧/新串各放文件(避开 shell 引号与编码坑)。
   用法: node repstr.js <file> <oldFile> <newFile> [expectCount=1] */
'use strict';
const fs = require('node:fs');
const [file, oldFile, newFile, expect] = process.argv.slice(2);
const src = fs.readFileSync(file, 'utf8');
const oldS = fs.readFileSync(oldFile, 'utf8').replace(/\r?\n$/, '');
const newS = fs.readFileSync(newFile, 'utf8').replace(/\r?\n$/, '');
const n = src.split(oldS).length - 1;
const want = Number(expect || 1);
if (n !== want) throw new Error('匹配数 ' + n + ' ≠ 期望 ' + want + ': ' + oldS.slice(0, 80));
fs.writeFileSync(file, src.split(oldS).join(newS), 'utf8');
console.log('replaced', n, 'x in', file, ':', JSON.stringify(oldS.slice(0, 60)), '->', JSON.stringify(newS.slice(0, 60)));
