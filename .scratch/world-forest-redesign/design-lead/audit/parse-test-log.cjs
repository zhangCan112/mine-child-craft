// parse-test-log.cjs — 解析 node --test 规格日志: 汇总 / 整文件崩(疑似 OOM) / 测试级失败名 / OOM 位置
// 用法: node parse-test-log.cjs <log> <out.txt>
const fs = require('fs');
const [,, logPath, outPath] = process.argv;
const lines = fs.readFileSync(logPath, 'utf8').split(/\r?\n/);
const out = [];
const push = (s) => out.push(s);
const info = {};
for (const l of lines) {
  const m = l.match(/^[^\w]*?(tests|suites|pass|fail|cancelled|skipped|duration_ms)\s+(\d[\d.]*)/);
  if (m) info[m[1]] = m[2];
}
push('== summary ==');
push(JSON.stringify(info));
push('lines total ' + lines.length);
// FATAL 位置 + 前文最近的文件/测试线索
const fatals = [];
lines.forEach((l, i) => { if (/FATAL ERROR/.test(l)) fatals.push(i); });
push('== FATAL count ' + fatals.length + ' ==');
for (const i of fatals) {
  const ctx = [];
  for (let j = i - 1; j >= Math.max(0, i - 400) && ctx.length < 4; j--) {
    const l = lines[j];
    if (/test[\\/][a-z0-9-]+\.test\.js/.test(l) || /^\s*✖ /.test(l) || /^not ok/.test(l) || /^\s*▶ /.test(l)) ctx.push(l.slice(0, 170));
  }
  push('-- FATAL @' + i + ': ' + lines[i].slice(0, 120));
  ctx.reverse().forEach((c) => push('   ctx: ' + c));
}
// 整文件失败
push('== whole-file failures ==');
const fileFail = new Set();
for (const l of lines) if (/^\s*(✖|×)\s+test[\\/][a-z0-9-]+\.test\.js\s+\(/.test(l)) fileFail.add(l.trim().slice(0, 170));
[...fileFail].sort().forEach((l) => push(l));
// 测试级失败
push('== test-level failures ==');
const tf = new Set();
for (const l of lines) if (/^\s*(✖|×)\s+\S/.test(l) && !/test[\\/][a-z0-9-]+\.test\.js\s+\(/.test(l)) tf.add(l.trim().slice(0, 220));
[...tf].sort().forEach((l) => push(l));
// "failing tests:" 段之后的重复块跳过: 上面用 Set 去重即可
// 失败详情: 抓 AssertionError / Error 首行 + 所在 file:line
push('== failure details (file:line + first error line) ==');
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  const m = l.match(/test at (test[\\/][a-z0-9-]+\.test\.js:\d+:\d+)/);
  if (m) {
    let err = '';
    for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) { if (/Error/.test(lines[j])) { err = lines[j].trim().slice(0, 200); break; } }
    const t = lines[i - 1].trim().slice(0, 170);
    push(m[1] + ' | ' + t + ' | ' + err);
  }
}
fs.writeFileSync(outPath, out.join('\n'), 'utf8');
console.log('written', outPath, out.length, 'lines');
