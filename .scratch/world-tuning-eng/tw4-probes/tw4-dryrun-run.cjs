/* tw4-dryrun-run.cjs — T-W4 切档预演的跑批器: 用 node:test 编程接口按 node --test 的缺省发现规则跑测试,
   逐文件记通过 / 失败 / 耗时与红用例明细(Node 24 的 TAP 报告器是平的、不带文件归属; 逐文件耗时是串行轮之间
   可比的口径)。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-run.cjs <cwd> <out.json> [test-file ...]
     不给 test-file 即跑全量。环境变量(均可选): TW4_PROBE_PRELOAD=<tw4-cfgload-probe.cjs 的路径> 给每个测试
     子进程挂 --require(装载面普查用); TW4_CONCURRENCY=<n> 文件级并发, 缺省串行(并发轮的逐文件耗时被争用
     污染, 只报墙钟)。
   输出 out.json: {cwd, wallSeconds, overall{success, counts, durationMs},
     files{<相对路径>: {success, counts, durationMs, failures[{nesting, name, line, msg}]}}}; 格式样本见同目录
     tw4-dryrun-run.sample.json(2026-11-26 原轮的单文件红样输出)。counts 的键 = tests / failed / passed /
     cancelled / skipped / todo / topLevel / suites(Node v24 的 test:summary 事件, 已核)。
   控制台只打 ASCII; 中文测试名与消息进 UTF-8 的 JSON。口径与读数见 arch-tw4-default-480.md 附录 A · C;
   2026-11-26 入库, 取数时在仓外运行, 逻辑未动。 */
'use strict';
const fs = require('fs');
const path = require('path');
const {run} = require('node:test');

const cwd = process.argv[2];
const outFile = process.argv[3];
const only = process.argv.slice(4);
if (!cwd || !outFile) {
  console.error('usage: node tw4-dryrun-run.cjs <cwd> <out.json> [test-file ...]');
  process.exit(2);
}

// Same defaults as `node --test` without path arguments (Node docs: test runner execution model).
const DEFAULT_PATTERNS = [
  '**/*.test.?(c|m)js',
  '**/*-test.?(c|m)js',
  '**/*_test.?(c|m)js',
  '**/test-*.?(c|m)js',
  '**/test.?(c|m)js',
  '**/test/**/*.?(c|m)js',
];

function relOf(p) {
  if (!p) return '';
  const abs = path.isAbsolute(p) ? p : path.resolve(cwd, p);
  return path.relative(cwd, abs).split(path.sep).join('/');
}
function msgOf(err) {
  if (!err) return '';
  const m = err.message || (err.cause && err.cause.message) || String(err);
  return String(m).replace(/\s+/g, ' ').slice(0, 400);
}
function bucket(rel) {
  if (!files.has(rel)) files.set(rel, {success: null, counts: null, durationMs: 0, failures: []});
  return files.get(rel);
}

const opts = only.length ? {cwd, files: only} : {cwd, patterns: DEFAULT_PATTERNS};
// Optional --require preload for every child test process (config-load probe).
if (process.env.TW4_PROBE_PRELOAD) opts.execArgv = ['--require', process.env.TW4_PROBE_PRELOAD];
// Optional file-level concurrency (the programmatic default ran files one at a time here).
if (process.env.TW4_CONCURRENCY) opts.concurrency = Number(process.env.TW4_CONCURRENCY);
const t0 = Date.now();
const files = new Map();
let overall = null;
let summaries = 0;
let failEvents = 0;
const stream = run(opts);

stream.on('test:fail', (ev) => {
  failEvents++;
  const b = bucket(relOf(ev.file));
  b.failures.push({
    nesting: ev.nesting,
    name: String(ev.name),
    line: ev.line,
    msg: msgOf(ev.details && ev.details.error),
  });
});
stream.on('test:summary', (ev) => {
  summaries++;
  if (!ev.file) {
    overall = ev;
    return;
  }
  const b = bucket(relOf(ev.file));
  b.success = ev.success;
  b.counts = ev.counts;
  b.durationMs = ev.duration_ms;
});
stream.on('error', (e) => {
  console.log('stream_error ' + String(e && e.message).replace(/[^\x20-\x7e]/g, '?'));
});
// The tests stream starts paused; it must be flowing for events to be emitted.
stream.resume();

stream.on('end', () => {
  const out = {
    cwd,
    wallSeconds: Math.round((Date.now() - t0) / 100) / 10,
    overall: overall ? {success: overall.success, counts: overall.counts, durationMs: overall.duration_ms} : null,
    files: Object.fromEntries([...files.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
  };
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  let failingFiles = 0;
  let filesNoSummary = 0;
  for (const b of files.values()) {
    if (b.failures.length > 0) failingFiles++;
    if (!b.counts) filesNoSummary++;
  }
  const c = (overall && overall.counts) || {};
  console.log('files=' + files.size + ' summaries=' + summaries + ' failEvents=' + failEvents +
      ' failingFiles=' + failingFiles + ' filesNoSummary=' + filesNoSummary +
      ' tests=' + c.tests + ' passed=' + c.passed + ' failed=' + c.failed + ' skipped=' + c.skipped +
      ' todo=' + c.todo + ' wallSeconds=' + out.wallSeconds);
});
