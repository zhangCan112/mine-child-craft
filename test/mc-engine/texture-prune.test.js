'use strict';
/* 死贴图门禁（自检报告 A6 / docs/godot-reset/resource-scene-audit.md）：
   prune-vanilla-textures.mjs 干跑，出现可删贴图即红并列出文件；
   防回潮——res:// 里不得新增无引用贴图。 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'godot', 'tools', 'prune-vanilla-textures.mjs');

test('texture prune dry-run', () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--dry-run'], {encoding: 'utf8'});
  assert.strictEqual(r.status, 0, `prune 干跑退出码 ${r.status}`);
  const m = r.stdout.match(/删除文件总数:\s*(\d+)/);
  assert.ok(m, '输出缺「删除文件总数」行');
  assert.strictEqual(Number(m[1]), 0,
    `存在可删贴图 ${m[1]} 张（清单见上方输出；用 npm run prune:textures 复查，确认后 --apply）`);
});
