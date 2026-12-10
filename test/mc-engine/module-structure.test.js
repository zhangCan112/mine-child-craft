'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const ENGINE = path.join(GODOT, 'mc_engine');
const relOf = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const camelToSnake = (s) => s.slice(2).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const codeText = (f) => processGd(fs.readFileSync(f, 'utf8')).map((r) => r.code).join('\n');

const WALL_CLOCK_ALLOW = new Set([
  'godot/mc_engine/internal/frame_scheduler.gd',
  'godot/mc_engine/internal/mesh_gen_bridge.gd',
]);
const HUD_PROCESS_ALLOW = new Set([
  'godot/mc_engine/internal/hud/hud_screen.gd',
]);
const WALL_CLOCK_RE = /\b(?:Time\.get_ticks\w*|OS\.get_ticks\w*)\s*\(/;
const PROCESS_RE = /^\s*func\s+_(?:physics_)?process\s*\(/m;

function engineScripts() {
  return walk(ENGINE, ['.gd']).map((f) => ({rel: relOf(f), code: codeText(f), base: path.basename(f)}));
}

function scanRules(entries) {
  const out = {classNameFile: [], publicClassName: [], internalClassName: [], wallClock: [], hudProcess: []};
  for (const {rel, code, base} of entries) {
    const cm = code.match(/^\s*class_name\s+(Mc\w+)/m);
    if (cm && base !== `mc_${camelToSnake(cm[1])}.gd`) {
      out.classNameFile.push(`${rel} class_name ${cm[1]} 应在文件 mc_${camelToSnake(cm[1])}.gd`);
    }
    const inPublic = rel.startsWith('godot/mc_engine/public/');
    const inInternal = rel.startsWith('godot/mc_engine/internal/');
    if (inPublic && base !== 'mc.gd' && !cm) out.publicClassName.push(`${rel} public 脚本缺 class_name Mc*`);
    if (inInternal && /^\s*class_name\s/m.test(code)) out.internalClassName.push(`${rel} internal 不得加 class_name`);
    if (WALL_CLOCK_RE.test(code) && !WALL_CLOCK_ALLOW.has(rel)) {
      out.wallClock.push(`${rel} 用墙钟（游戏计时走 McClock tick；性能测量须登记 WALL_CLOCK_ALLOW）`);
    }
    const inHud = /\/mc_engine\/(public|internal)\/hud\//.test(rel);
    if (inHud && PROCESS_RE.test(code) && !HUD_PROCESS_ALLOW.has(rel)) {
      out.hudProcess.push(`${rel} HUD 组件不得有 _process / _physics_process（订 McClock.tick）`);
    }
  }
  return out;
}

function flatten(r) {
  return [...r.classNameFile, ...r.publicClassName, ...r.internalClassName, ...r.wallClock, ...r.hudProcess];
}

test('R3-04 结构约定：class_name / 墙钟 / HUD 帧回调', () => {
  const entries = engineScripts();
  assert.ok(entries.length > 60, `引擎脚本数异常（${entries.length}）——扫描范围可能失效`);
  const hits = scanRules(entries);
  const live = new Map(entries.map((e) => [e.rel, e.code]));
  for (const rel of WALL_CLOCK_ALLOW) {
    assert.ok(WALL_CLOCK_RE.test(live.get(rel) || ''), `WALL_CLOCK_ALLOW 陈旧：${rel} 已不用墙钟，删除该条`);
  }
  for (const rel of HUD_PROCESS_ALLOW) {
    assert.ok(PROCESS_RE.test(live.get(rel) || ''), `HUD_PROCESS_ALLOW 陈旧：${rel} 已无帧回调，删除该条`);
  }
  assert.deepStrictEqual(flatten(hits), [], `结构约定违反 ${flatten(hits).length} 处:\n${flatten(hits).join('\n')}`);
});

test('R3-04 红自证：五条规则各造一命中必红', () => {
  const P = 'godot/mc_engine/public/';
  const I = 'godot/mc_engine/internal/';
  const e = (rel, src) => ({rel, code: processGd(src).map((r) => r.code).join('\n'), base: path.basename(rel)});
  const bad = [
    e(`${P}_probe_wrong_name.gd`, 'class_name McProbeWrong\nextends Node'),
    e(`${P}_probe_no_class.gd`, 'extends Node'),
    e(`${I}mc_probe_internal.gd`, 'class_name McProbeInternal\nextends Node'),
    e(`${I}_probe_wall_clock.gd`, 'extends Node\nfunc f() -> int:\n\treturn Time.get_ticks_msec()'),
    e(`${I}hud/_probe_hud_process.gd`, 'extends Control\nfunc _process(_d: float) -> void:\n\tpass'),
  ];
  const r = scanRules(bad);
  assert.strictEqual(r.classNameFile.length, 1, `① class_name↔文件名 应恰 1 命中: ${r.classNameFile.join('; ')}`);
  assert.strictEqual(r.publicClassName.length, 1, `② public 缺 class_name 应恰 1 命中: ${r.publicClassName.join('; ')}`);
  assert.strictEqual(r.internalClassName.length, 1, `③ internal class_name 应恰 1 命中: ${r.internalClassName.join('; ')}`);
  assert.strictEqual(r.wallClock.length, 1, `④ 墙钟 应恰 1 命中: ${r.wallClock.join('; ')}`);
  assert.strictEqual(r.hudProcess.length, 1, `⑤ HUD 帧回调 应恰 1 命中: ${r.hudProcess.join('; ')}`);
  const good = [
    e('godot/mc_engine/internal/frame_scheduler.gd', 'extends Node\nfunc f() -> int:\n\treturn Time.get_ticks_usec()'),
    e('godot/mc_engine/public/mc_probe_ok.gd', 'class_name McProbeOk\nextends Node'),
    e('godot/mc_engine/public/mc.gd', 'extends Node'),
    e(`${I}rules.gd`, 'extends Node\nvar s := "Time.get_ticks_usec("'),
  ];
  const r2 = scanRules(good);
  assert.deepStrictEqual(flatten(r2), [], `合法形态不应命中: ${flatten(r2).join('; ')}`);
});
