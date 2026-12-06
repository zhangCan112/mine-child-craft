/* D1-impl-2 工具(不入库): 把若干提交的 message 原始字节落盘并统计 U+FFFD/问号, 判别提交信息是否损坏。
    用法: node gitmsg.js <hash> [<hash> ...] */
'use strict';
const {execSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const outDir = path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode');
for (const h of process.argv.slice(2)) {
  const buf = execSync('git log -1 --format=%B ' + h, {maxBuffer: 16 * 1024 * 1024});
  const txt = buf.toString('utf8');
  const bad = (txt.match(/\uFFFD/g) || []).length;
  const q = (txt.match(/\?/g) || []).length;
  const file = path.join(outDir, 'd1impl2-msg-' + h.slice(0, 7) + '.txt');
  fs.writeFileSync(file, txt, 'utf8');
  console.log(h.slice(0, 7), 'bytes', buf.length, 'chars', txt.length, 'U+FFFD', bad, '"?"', q, '->', file);
  console.log('   subject:', JSON.stringify(txt.split(/\r?\n/)[0].slice(0, 90)));
}
