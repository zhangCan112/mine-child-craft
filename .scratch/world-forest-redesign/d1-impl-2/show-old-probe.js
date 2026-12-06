/* D1-impl-2 工具(不入库): 逐行解码混合编码文本(先严格 UTF-8, 失败回退 GBK), 落盘为纯 UTF-8。
    用法: node show-old-probe.js <in> <out> */
'use strict';
const fs = require('node:fs');
const buf = fs.readFileSync(process.argv[2]);
const u8 = new TextDecoder('utf-8', {fatal: true});
const gbk = new TextDecoder('gbk');
const lines = [];
let start = 0;
for (let i = 0; i <= buf.length; i++) {
  if (i === buf.length || buf[i] === 0x0a) {
    const b = buf.subarray(start, i);
    start = i + 1;
    let s;
    try { s = u8.decode(b); } catch (e) { s = gbk.decode(b); }
    lines.push(s.replace(/\r$/, ''));
  }
}
fs.writeFileSync(process.argv[3], lines.join('\n'), 'utf8');
console.log('lines', lines.length);
