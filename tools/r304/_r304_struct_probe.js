'use strict';
/* R3-04 结构约定盘点（一次性诊断；门禁是 module-structure.test.js）：
   逐条验证原模块头「禁止事项」里的结构约定在当前代码上是否成立。全部成立才能写成门禁。 */
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd} = require('../../test/mc-engine/helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const codeOf = (src) => processGd(src).map((r) => r.code);

const r = {internal_class_name: [], public_missing_class_name: [], internal_static_violation: [],
  internal_reads_mc: [], hud_process: [], engine_wall_clock: [], engine_randf: []};
const internalDir = path.join(GODOT, 'mc_engine', 'internal');
const publicDir = path.join(GODOT, 'mc_engine', 'public');
const hudDirs = ['public/hud', 'internal/hud'].map((d) => path.join(GODOT, 'mc_engine', d));

for (const f of walk(internalDir, ['.gd'])) {
  const code = codeOf(fs.readFileSync(f, 'utf8')).join('\n');
  if (/^\s*class_name\s/m.test(code)) r.internal_class_name.push(rel(f));
}
for (const f of walk(publicDir, ['.gd'])) {
  const base = path.basename(f);
  if (base === 'mc.gd') continue; // autoload 与 class_name 不能同名（engine-api 既定）
  const code = codeOf(fs.readFileSync(f, 'utf8')).join('\n');
  if (!/^\s*class_name\s+Mc/m.test(code)) r.public_missing_class_name.push(rel(f));
}
for (const hd of hudDirs) for (const f of walk(hd, ['.gd'])) {
  const code = codeOf(fs.readFileSync(f, 'utf8')).join('\n');
  if (/^\s*func\s+_process\s*\(/m.test(code) || /^\s*func\s+_physics_process\s*\(/m.test(code)) r.hud_process.push(rel(f));
}
for (const f of walk(path.join(GODOT, 'mc_engine'), ['.gd'])) {
  const code = codeOf(fs.readFileSync(f, 'utf8')).join('\n');
  const rf = rel(f);
  if (/Time\.(get_ticks|get_unix)|OS\.get_ticks/.test(code)) r.engine_wall_clock.push(rf);
}

console.log(`internal 带 class_name（约定：应 0）: ${r.internal_class_name.length}`);
for (const x of r.internal_class_name) console.log('  ' + x);
console.log(`public 缺 class_name（约定：仅 mc.gd 例外）: ${r.public_missing_class_name.length}`);
for (const x of r.public_missing_class_name) console.log('  ' + x);
console.log(`hud 组件有 _process/_physics_process（约定：应 0，held_item 订 tick）: ${r.hud_process.length}`);
for (const x of r.hud_process) console.log('  ' + x);
console.log(`引擎出现墙钟（T2 whitebox_scan 只扫 tests/gate；引擎自身呢？）: ${r.engine_wall_clock.length}`);
for (const x of r.engine_wall_clock) console.log('  ' + x);
