'use strict';
/* gdlint 门禁（票 W0-02）：gdlint（gdtoolkit）不在 PATH → skip；
   在则跑四个目录（mc_engine/packs/tests/app），非 0 退出 → 红。 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const DIRS = ['godot/mc_engine', 'godot/packs', 'godot/tests', 'godot/app', 'godot/tools'].map((d) => path.join(ROOT, d));

test('gdlint', (t) => {
  const probe = spawnSync('gdlint', ['--version'], {encoding: 'utf8'});
  if (probe.error || probe.status === null) {
    return t.skip('gdlint 不在 PATH（pip install gdtoolkit 后可用）');
  }
  const r = spawnSync('gdlint', DIRS, {stdio: 'inherit', encoding: 'utf8'});
  assert.strictEqual(r.status, 0, `gdlint exit ${r.status}`);
});
