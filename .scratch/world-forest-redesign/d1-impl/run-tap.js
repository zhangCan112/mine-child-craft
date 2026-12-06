/* D1 施工脚本(不入库): 跑 node --test 并把 TAP 输出按 UTF-8 直写文件(PowerShell 重定向会按 GBK 毁中文) */
'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const out = process.argv[2];
const files = process.argv.slice(3);
const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files],
  {cwd: path.join(__dirname, '..', '..', '..'), maxBuffer: 1024 * 1024 * 1024});
fs.writeFileSync(out, Buffer.concat([r.stdout, r.stderr]));
const s = fs.readFileSync(out, 'utf8').split('\n');
const pick = s.filter((l) => /^not ok|^# (pass|fail|tests|skipped)/.test(l) || /^\s+error:/.test(l));
console.log(pick.map((l) => l.slice(0, 400)).join('\n'));
