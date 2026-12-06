/* D1-impl-2 工具(不入库): 逐文件跑 node --test(一次一个文件, 防爆纪律), 落盘 TAP 原文并打印紧凑摘要。
    用法: node runtests.js [--pattern "<name regex>"] <file-stem>[<file-stem> ...]
    输出: 每文件 pass/total + 每枚 not ok 的名字与 error 段前几行(UTF-8 直读, 不经控制台编码)。 */
'use strict';
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const args = process.argv.slice(2);
let pattern = null;
const files = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--pattern') pattern = args[++i];
  else files.push(args[i]);
}
const outDir = path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode');
fs.mkdirSync(outDir, {recursive: true});
for (const stem of files) {
  const t0 = Date.now();
  const cmdArgs = ['--test', '--test-reporter=tap'];
  if (pattern) cmdArgs.push('--test-name-pattern', pattern);
  cmdArgs.push('test/' + stem + '.test.js');
  const r = spawnSync(process.execPath, cmdArgs, {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024});
  const out = (r.stdout || '') + (r.stderr || '');
  const tag = (pattern ? 'pat-' : '') + stem;
  fs.writeFileSync(path.join(outDir, 'd1impl2-t-' + tag + '.txt'), out, 'utf8');
  const lines = out.split(/\r?\n/);
  const sum = {};
  for (const l of lines) {
    const m = /^# (tests|pass|fail|skipped|cancelled) (\d+)$/.exec(l);
    if (m) sum[m[1]] = Number(m[2]);
  }
  console.log('== ' + stem + (pattern ? ' [' + pattern + ']' : '') + ' :: exit ' + r.status +
      ' :: tests ' + sum.tests + ' pass ' + sum.pass + ' fail ' + sum.fail + ' :: ' + Math.round((Date.now() - t0) / 1000) + 's');
  for (let i = 0; i < lines.length; i++) {
    if (!/^not ok /.test(lines[i])) continue;
    console.log('   ' + lines[i].slice(0, 150));
    /* error 段: 向后找 "  error: " 起, 取到 YAML 块结束(缩进回退)前若干行 */
    let j = i + 1; let shown = 0;
    while (j < lines.length && shown < 7) {
      const l = lines[j];
      if (/^\s*(duration_ms|type|location|failureType|code|name|expected|actual|operator|stack):/.test(l)) { j++; continue; }
      if (/^\s{4}\S/.test(l) || /^\s+-\s*$/.test(l) || /^\s{2}\S/.test(l)) { console.log('      ' + l.slice(0, 220)); shown++; }
      if (/^(ok|not ok|# Subtest)/.test(l)) break;
      j++;
    }
  }
}
