/* tw4-dryrun-compare.cjs — 切档预演报告: 读跑批器产出的 run.json, 按类别汇总, 列出红文件与红用例
   (带行号与消息); 给了对照轮的 JSON 时, 标出每个红文件在对照轮里的红绿与耗时。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-compare.cjs <run.json> <out.md> [control.json] [label]
     [label] 写进 md 首行的轮次标签(缺省 unlabelled)。类别名是历史命名: pinned24 = v1.0 清单的 23 个测试文件
     加装具(实际钉档面以 arch-tw4-default-480.md 附录 B 为准), demoBoot = 经 test/helpers/demo-boot.js 全链
     引导的 10 个 demo 系文件, boot = test/boot.test.js, otherTest = 其余。控制台 ASCII; md 为 UTF-8。
   2026-11-26 入库; 入库时只改一处——md 首行原本写死「naive switch, no test pinning」(对 R3 / R4 / R5 的报告
   并不成立), 改成可选参数。 */
'use strict';
const fs = require('fs');

const runPath = process.argv[2];
const outMd = process.argv[3];
const ctlPath = process.argv[4];
const run = JSON.parse(fs.readFileSync(runPath, 'utf8'));
const ctl = ctlPath ? JSON.parse(fs.readFileSync(ctlPath, 'utf8')) : null;

// Appendix B of the architecture doc: files that load js/config.js in a vm context
// and are planned to be pinned to the 160 regression-baseline tier by W4-00.
const PINNED24 = [
  'adventure-mode', 'adventure-maps-core', 'adventure-dims-core', 'adventure-den', 'adventure-core',
  'adventure-nether', 'arena-core', 'campfire-kit', 'place-kit', 'paired-block-core', 'light-core',
  'furnace-kit', 'showroom-mode', 'scene-kit', 'showroom-core', 'prefab-kit', 'town-interact-core',
  'town-assembly-core', 'town-map-core', 'town-ui', 'updraft-core', 'town-npc-anchor-core',
  'world-journal-core',
].map((n) => 'test/' + n + '.test.js');
PINNED24.push('test/helpers/sized-world.js');

// Tests that boot the full index.html chain through test/helpers/demo-boot.js (mkBoot).
const DEMO_BOOT = [
  'demo-host', 'demo-host-chrome', 'demo-lod', 'demo-host-isolation', 'demo-ratio-fine-parts',
  'demo-ratio-observe', 'demo-ratio', 'demo-ratio-overlay', 'demo-lod-replay', 'demo-size',
].map((n) => 'test/' + n + '.test.js');

const BOOT = 'test/boot.test.js';

function cat(rel) {
  if (rel === BOOT) return 'boot';
  if (PINNED24.includes(rel)) return 'pinned24';
  if (DEMO_BOOT.includes(rel)) return 'demoBoot';
  if (/\.test\.js$/.test(rel)) return 'otherTest';
  return 'nonTest';
}

const rows = Object.entries(run.files).map(([rel, b]) => ({
  rel,
  cat: cat(rel),
  tests: b.counts ? b.counts.tests : -1,
  failed: b.counts ? b.counts.failed : -1,
  passed: b.counts ? b.counts.passed : -1,
  skipped: b.counts ? b.counts.skipped : -1,
  sec: Math.round((b.durationMs || 0) / 100) / 10,
  failures: b.failures,
}));

const byCat = {};
for (const r of rows) {
  const c = (byCat[r.cat] = byCat[r.cat] || {files: 0, failing: 0, tests: 0, failed: 0, sec: 0});
  c.files++;
  if (r.failed > 0) c.failing++;
  c.tests += Math.max(r.tests, 0);
  c.failed += Math.max(r.failed, 0);
  c.sec += r.sec;
}

const o = [];
o.push('wallSeconds=' + run.wallSeconds);
o.push('overall ' + JSON.stringify(run.overall && run.overall.counts));
o.push('categories ' + JSON.stringify(byCat));
o.push('--- failing files (switched) ---');
const failing = rows.filter((r) => r.failed > 0).sort((a, b) => b.failed - a.failed);
for (const r of failing) {
  let ctlNote = 'ctl=?';
  if (ctl) {
    const c = ctl.files[r.rel];
    ctlNote = !c ? 'ctl=notrun' : (c.counts && c.counts.failed > 0 ? 'ctl=FAIL' : 'ctl=green') +
        '(' + (c ? Math.round((c.durationMs || 0) / 100) / 10 : '-') + 's)';
  }
  o.push(r.cat.padEnd(10) + ' fail=' + String(r.failed).padStart(3) + '/' + String(r.tests).padStart(4) +
      ' ' + String(r.sec).padStart(7) + 's ' + r.rel + ' ' + ctlNote);
}
o.push('--- passing files by category (count) ---');
for (const k of Object.keys(byCat)) {
  o.push(k + ' files=' + byCat[k].files + ' failing=' + byCat[k].failing + ' tests=' + byCat[k].tests +
      ' failed=' + byCat[k].failed + ' sumSec=' + Math.round(byCat[k].sec));
}
o.push('--- slowest 12 files ---');
rows.slice().sort((a, b) => b.sec - a.sec).slice(0, 12).forEach((r) => {
  o.push(r.cat.padEnd(10) + ' ' + String(r.sec).padStart(8) + 's ' + r.rel);
});
o.push('--- boot.test.js ---');
const boot = rows.find((r) => r.rel === BOOT);
if (boot) {
  o.push('boot tests=' + boot.tests + ' failed=' + boot.failed + ' sec=' + boot.sec);
}
o.push('--- pinned24 list files actually run ---');
o.push(String(PINNED24.filter((p) => run.files[p]).length) + '/' + PINNED24.length +
    ' missing=' + JSON.stringify(PINNED24.filter((p) => !run.files[p])));
console.log(o.join('\n'));

// UTF-8 detail report.
const md = [];
md.push('# Probe C dry-run report (' + (process.argv[5] || 'unlabelled') + ')');
md.push('');
md.push('- run: ' + runPath);
md.push('- wall seconds: ' + run.wallSeconds);
md.push('- overall: ' + JSON.stringify(run.overall && run.overall.counts));
md.push('');
md.push('## Failing files');
md.push('');
md.push('| category | failed/tests | seconds | file | control |');
md.push('|---|---|---|---|---|');
for (const r of failing) {
  const c = ctl && ctl.files[r.rel];
  const ctlNote = !ctl ? '?' : (!c ? 'not run' : (c.counts && c.counts.failed > 0 ? 'FAIL' : 'green') +
      ' / ' + (c ? Math.round((c.durationMs || 0) / 100) / 10 : '-') + ' s');
  md.push('| ' + r.cat + ' | ' + r.failed + '/' + r.tests + ' | ' + r.sec + ' | ' + r.rel + ' | ' + ctlNote + ' |');
}
md.push('');
md.push('## Failing tests');
md.push('');
for (const r of failing) {
  md.push('### ' + r.rel + ' (' + r.cat + ')');
  md.push('');
  for (const f of r.failures) {
    md.push('- L' + f.line + ' ' + f.name + ' — `' + f.msg + '`');
  }
  md.push('');
}
fs.writeFileSync(outMd, md.join('\n') + '\n');
