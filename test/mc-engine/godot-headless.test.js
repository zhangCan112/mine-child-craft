'use strict';
/* Godot headless + GUT 运行包装 — node --test
   运行: node --test test/mc-engine/godot-headless.test.js
   ① 缺 Godot 可执行 → skip；② global_script_class_cache 落后于源码 → 先 --import；
   ③ 跑前删旧 junit.xml/summary.json（防 Godot/GUT 异常退出但 exit 0 时沿用上次绿文件）；
   ④ headless 跑 GUT（cwd=仓库根、junit 路径正斜杠），捕获输出；
   ⑤ 判定 = 退出码（超时/ENOENT 也红）+ junit.xml（failures+errors=0 且 tests ≥ 1
      且 <testsuite 数 ≥ tests/**／test_*.gd 文件数——GUT 对解析失败脚本只 warn 并移除、
      退出码仍 0，靠脚本级对账抓静默消失）+ Godot 输出无 SCRIPT ERROR/Parse Error 行；
   ⑥ 失败先打印输出与 junit 再断言；⑦ 落 summary.json。 */
const test = require('node:test');
const assert = require('node:assert');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = process.env.GODOT_BIN || 'E:\\godot\\4.7.2-stable\\Godot_v4.7.2-stable_win64_console.exe';
const GODOT_DIR = path.join(ROOT, 'godot');
const RESULTS = path.join(GODOT_DIR, 'test-results');
const XML = path.join(RESULTS, 'junit.xml');
const SUMMARY = path.join(RESULTS, 'summary.json');

const latestGdMtime = (dir) => {
  let latest = 0;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) latest = Math.max(latest, latestGdMtime(p));
    else if (p.endsWith('.gd')) latest = Math.max(latest, fs.statSync(p).mtimeMs);
  }
  return latest;
};

test('GUT headless 全量通过', (t) => {
  if (!fs.existsSync(GODOT)) return t.skip('GODOT_BIN 缺失');
  // ① class_name 缓存缺失或早于最新 .gd → 先 --import 重建
  const cache = path.join(GODOT_DIR, '.godot', 'global_script_class_cache.cfg');
  if (!fs.existsSync(cache) || fs.statSync(cache).mtimeMs < latestGdMtime(GODOT_DIR)) {
    const imp = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '--import'],
      {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, timeout: 180000, maxBuffer: 64 * 1024 * 1024});
    assert.strictEqual(imp.status, 0, `godot --import 失败, exit ${imp.status}` +
      (imp.error ? ` (${imp.error.code ?? imp.error.message})` : '') +
      `\n${(imp.stdout || '') + (imp.stderr || '')}`);
  }
  // ② 跑前删旧产物：junit/summary 只能来自本次运行
  fs.mkdirSync(RESULTS, {recursive: true});
  fs.rmSync(XML, {force: true});
  fs.rmSync(SUMMARY, {force: true});
  const args = ['--headless', '--path', GODOT_DIR, '-s', 'res://addons/gut/gut_cmdln.gd',
    '-gdir=res://tests', '-ginclude_subdirs', '-gexit', `-gjunit_xml_file=${XML.replace(/\\/g, '/')}`];
  // GUT_SELECT=<模式名> 时透传 -gselect= 只跑命中用例（调试单脚本/单用例用，正式门禁仍全量）
  if (process.env.GUT_SELECT) args.push(`-gselect=${process.env.GUT_SELECT}`);
  const r = spawnSync(GODOT, args,
    {stdio: 'pipe', encoding: 'utf8', cwd: ROOT, timeout: 600000, maxBuffer: 64 * 1024 * 1024});
  const out = (r.stdout || '') + (r.stderr || '');
  const exitMsg = `godot exit ${r.status}` +
    (r.status === null ? `（${r.error ? `${r.error.code ?? ''} ${r.error.message}`.trim() : `signal ${r.signal}`}）` : '');
  // ③ Godot 输出里的解析错误行 → 红（GUT 对解析失败脚本只 warn 不计失败、退出码 0）
  const parseErrs = out.split(/\r?\n/).filter((l) => /SCRIPT ERROR|Parse Error/.test(l));
  if (r.status !== 0 || parseErrs.length > 0) {
    console.error('--- godot 输出 ---\n' + out);
    assert.strictEqual(r.status, 0, exitMsg);
    assert.deepStrictEqual(parseErrs, [], `Godot 输出含解析错误行 ${parseErrs.length} 条（GUT 静默丢弃解析失败脚本）:\n${parseErrs.join('\n')}`);
  }
  // ④ junit 判定
  assert.ok(fs.existsSync(XML), `junit.xml 未生成（${exitMsg}）`);
  const xml = fs.readFileSync(XML, 'utf8');
  const count = (tag) => (xml.match(new RegExp(`<${tag.replace('/', '\\/')}` + '(?:\\s[^>]*)?>', 'g')) || []).length;
  const tests = count('testcase');
  const failures = count('failure');
  const errors = count('error');
  const skipped = count('skipped');
  const suites = count('testsuite');
  const gdScripts = walk(path.join(GODOT_DIR, 'tests'), ['.gd'])
    .filter((f) => /^test_.+\.gd$/.test(path.basename(f))).length;
  const failMsg = `GUT 红: failures=${failures} errors=${errors} tests=${tests} suites=${suites} ` +
    `期望 test_*.gd=${gdScripts}\n--- godot 输出 ---\n${out}\n--- junit ---\n${xml}`;
  assert.ok(tests >= 1, `junit tests=${tests}（plan A2 要求 ≥ 1）\n${failMsg}`);
  if (!process.env.GUT_SELECT) { // -gselect 只跑子集，套件数守门不适用
    assert.ok(suites >= gdScripts && suites >= 1,
      `testsuite 数 ${suites} < test_*.gd 文件数 ${gdScripts}（有测试脚本被 GUT 静默丢弃）\n${failMsg}`);
  }
  assert.ok(failures + errors === 0, failMsg);
  // ⑤ summary
  fs.writeFileSync(SUMMARY, JSON.stringify({
    tests, failures, errors, skipped, suites, expected_scripts: gdScripts,
    exit_code: r.status, date: new Date().toISOString(),
  }, null, 2) + '\n');
});
