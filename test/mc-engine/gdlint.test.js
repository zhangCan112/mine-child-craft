'use strict';
/* gdlint 门禁（票 W0-02 / R1-05）：gdlint（gdtoolkit）不在 PATH → skip；
   GDLINT_REQUIRED=1 或 CI 下缺 gdlint → 红（CI 门禁）；
   在 PATH 则 cwd=godot 跑五个目录（mc_engine/packs/tests/app/tools），非 0 退出 → 红。
   规则集见 godot/.gdlintrc。 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const DIRS = ['mc_engine', 'packs', 'tests', 'app', 'tools'];

test('gdlint', (t) => {
  const probe = spawnSync('gdlint', ['--version'], {encoding: 'utf8'});
  if (probe.error || probe.status === null) {
    const required = Boolean(process.env.GDLINT_REQUIRED) || Boolean(process.env.CI);
    if (required) {
      throw new Error('GDLINT_REQUIRED/CI：gdlint 不在 PATH（pip install "gdtoolkit>=4,<5"）');
    }
    return t.skip('gdlint 不在 PATH（pip install "gdtoolkit>=4,<5" 后可用）');
  }
  const r = spawnSync('gdlint', DIRS, {cwd: GODOT, stdio: 'inherit', encoding: 'utf8'});
  assert.strictEqual(r.status, 0, `gdlint exit ${r.status}（命中 N 条 / M 文件 见上方输出；规则集 godot/.gdlintrc）`);
});
