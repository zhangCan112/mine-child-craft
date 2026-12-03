'use strict';
/* Godot headless + GUT 运行包装 — node --test
   运行: node --test test/mc-engine/godot-headless.test.js
   ① 缺 Godot 可执行 → skip；② global_script_class_cache 落后于源码 → 先 --import；
   ③ headless 跑 GUT（-gexit -gjunit_xml_file）；④ 判定 = 退出码 + junit.xml
   （failures+errors>0 即红，GUT 退出码语义由 W0-01 实测落档）；⑤ 落 summary.json。 */
const test = require('node:test');
const assert = require('node:assert');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = process.env.GODOT_BIN || 'E:\\godot\\4.7.2-stable\\Godot_v4.7.2-stable_win64_console.exe';
const GODOT_DIR = path.join(ROOT, 'godot');
const XML = path.join(GODOT_DIR, 'test-results', 'junit.xml');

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
    const imp = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, '--import'], {stdio: 'inherit', timeout: 180000});
    assert.strictEqual(imp.status, 0, `godot --import 失败, exit ${imp.status}`);
  }
  // ② headless 跑 GUT（junit 目录必须先存在，否则 GUT 报 Could not create export file）
  fs.mkdirSync(path.join(GODOT_DIR, 'test-results'), {recursive: true});
  const args = ['--headless', '--path', GODOT_DIR, '-s', 'res://addons/gut/gut_cmdln.gd',
    '-gdir=res://tests', '-ginclude_subdirs', '-gexit', `-gjunit_xml_file=${XML}`];
  const r = spawnSync(GODOT, args, {stdio: 'inherit', timeout: 180000});
  // ③ 退出码口径（W0-01 实测：见票尾实测记录）
  assert.strictEqual(r.status, 0, `godot exit ${r.status}`);
  // ④ junit 判定
  assert.ok(fs.existsSync(XML), 'junit.xml 未生成');
  const xml = fs.readFileSync(XML, 'utf8');
  const count = (tag) => (xml.match(new RegExp(`<${tag.replace('/', '\\/')}` + '(?:\\s[^>]*)?>', 'g')) || []).length;
  const tests = count('testcase');
  const failures = count('failure');
  const errors = count('error');
  const skipped = count('skipped');
  assert.ok(failures + errors === 0, `GUT 红: failures=${failures} errors=${errors}\n${xml}`);
  // ⑤ summary
  fs.mkdirSync(path.join(GODOT_DIR, 'test-results'), {recursive: true});
  fs.writeFileSync(path.join(GODOT_DIR, 'test-results', 'summary.json'), JSON.stringify({
    tests, failures, errors, skipped, exit_code: r.status, date: new Date().toISOString(),
  }, null, 2) + '\n');
});
