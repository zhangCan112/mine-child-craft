'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {processGd} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const FILES = [
  'godot/mc_engine/internal/automation_rails.gd',
  'godot/mc_engine/internal/redstone_engine.gd',
  'godot/mc_engine/internal/redstone_runtime.gd',
  'godot/mc_engine/internal/vibrations.gd',
  'godot/mc_engine/internal/piston_engine.gd',
  'godot/mc_engine/internal/falling_tnt.gd',
  'godot/mc_engine/internal/block_updates.gd',
  'godot/mc_engine/internal/rule_defaults.gd',
  'godot/mc_engine/public/mc_player.gd',
];
const ID_RE = /minecraft:[a-z0-9_/.-]+/g;

function scan(src) {
  const out = [];
  for (const r of processGd(src)) {
    for (const m of r.text.matchAll(ID_RE)) out.push({no: r.no, hit: m[0]});
  }
  return out;
}

test('引擎红石文件不含 minecraft: 字面量（AG-1 的红石部分、E6）', () => {
  const problems = [];
  for (const rel of FILES) {
    const file = path.join(ROOT, rel);
    assert.ok(fs.existsSync(file), `${rel} 不存在：文件改名后要同步本清单`);
    for (const h of scan(fs.readFileSync(file, 'utf8'))) {
      problems.push(`${rel}:${h.no} 「${h.hit}」`);
    }
  }
  assert.deepStrictEqual(problems, [],
    `引擎红石文件里出现原版 id ${problems.length} 处（原版 id 只能住内容包的 rule 表）:\n${problems.join('\n')}`);
});

test('红自证：字符串字面量里的 minecraft: id 必红，注释与来自数据表的值不红', () => {
  const bad = [
    'extends RefCounted',
    'const _X := &"minecraft:tnt"',
    'var s = "minecraft:arrow"',
    'const _OK := &"mc:item"',
  ].join('\n');
  assert.deepStrictEqual(scan(bad).map((h) => h.no), [2, 3], 'StringName 与字符串里的 id 各命中一次，mc: 命名空间不算');
  const clean = [
    'extends RefCounted',
    '# minecraft:tnt 只是注释',
    'var entity := StringName(String(row.get("entity", "")))',
  ].join('\n');
  assert.deepStrictEqual(scan(clean), [], '注释与从表里读出来的值不计');
  const dotted = 'var s = &"minecraft:redstone_wire"\n';
  assert.deepStrictEqual(scan(dotted).map((h) => h.hit), ['minecraft:redstone_wire'], '带下划线的 id 完整命中');
});
