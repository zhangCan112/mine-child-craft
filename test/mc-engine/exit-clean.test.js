'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = process.env.GODOT_BIN || 'E:\\godot\\4.7.2-stable\\Godot_v4.7.2-stable_win64_console.exe';
const GODOT_DIR = path.join(ROOT, 'godot');
const SANDBOX = path.join(GODOT_DIR, 'test-results', 'userdata-exit', 'AppData');
const LEAK_REPORT = /leaked at exit|still in use at exit|Pages in use exist at exit|were leaked at exit/;

test('退出干净：登记匿名函数钩子、载入 vanilla、开过世界后退出，退出码为 0 且引擎没有泄漏报告', (t) => {
  if (!fs.existsSync(GODOT)) return t.skip('GODOT_BIN 缺失');
  fs.mkdirSync(SANDBOX, {recursive: true});
  const r = spawnSync(GODOT, ['--headless', '--path', GODOT_DIR, 'res://tools/exit_probe.tscn'], {
    cwd: ROOT, encoding: 'utf8', timeout: 90000,
    env: {...process.env, APPDATA: SANDBOX, MC_USER_SANDBOX: SANDBOX},
  });
  const out = (r.stdout || '') + (r.stderr || '');
  assert.ifError(r.error);
  assert.strictEqual(r.status, 0,
    `退出码 ${r.status}（3221225477 即 0xC0000005 访问违例）\n${out.slice(-1200)}`);
  assert.doesNotMatch(out, LEAK_REPORT, `引擎报告退出时有对象没释放：\n${out.slice(-1500)}`);
});
