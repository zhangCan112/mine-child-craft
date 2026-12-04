'use strict';
/* vanilla raw 产物校验 — node --test
   运行: node --test test/mc-engine/vanilla-raw.test.js
   raw/ 不存在 → skip（先跑 node godot/tools/import-vanilla.mjs）；
   存在则校验清单、每目录计数、金丝雀 JSON、.gdignore、zh_cn 关键词。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const RAW = path.join(ROOT, 'godot', 'packs', 'vanilla', 'raw');
const MANIFEST = path.join(ROOT, 'godot', 'packs', 'vanilla', 'raw-manifest.json');
const EXPECT = {
  'raw/blockstates': 1097,
  'raw/models': 3289,
  'raw/items': 1385,
  'raw/textures/block': 1088,
  'raw/textures/item': 644,
  'raw/recipe': 1370,
  'raw/loot_table': 1237,
  'raw/tags': 562,
  'raw/textures/gui': 545, // W3-04：HUD 贴图源
  'raw/font': 7, // W3-04：字体源
};

function countFiles(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.isDirectory()) n += countFiles(path.join(dir, e.name));
    else n++;
  }
  return n;
}

test('raw-manifest.json 可解析且 source.jar.sha1 匹配', (t) => {
  if (!fs.existsSync(RAW)) return t.skip('raw 未导入：先跑 node godot/tools/import-vanilla.mjs');
  const mf = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  assert.strictEqual(mf.source.jar.sha1, 'a7e5a6024bfd3cd614625aa05629adf760020304');
  assert.strictEqual(mf.source.jar.bytes, 28335587);
});

test('每个 dirs 条目实际递归文件数 == count', (t) => {
  if (!fs.existsSync(RAW)) return t.skip('raw 未导入：先跑 node godot/tools/import-vanilla.mjs');
  const mf = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  for (const [rel, meta] of Object.entries(mf.dirs)) {
    const actual = countFiles(path.join(ROOT, 'godot', 'packs', 'vanilla', rel));
    assert.strictEqual(actual, meta.count, `${rel} 实际 ${actual} != 清单 ${meta.count}`);
    assert.strictEqual(actual, EXPECT[rel], `${rel} 实际 ${actual} != 期望 ${EXPECT[rel]}`);
  }
});

test('金丝雀 JSON 可 JSON.parse', (t) => {
  if (!fs.existsSync(RAW)) return t.skip('raw 未导入：先跑 node godot/tools/import-vanilla.mjs');
  for (const rel of [
    'blockstates/stone.json',
    'recipe/stick.json',
    'tags/block/mineable/pickaxe.json',
    'loot_table/blocks/stone.json',
  ]) {
    const p = path.join(RAW, ...rel.split('/'));
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(p, 'utf8')), `JSON.parse 失败: ${rel}`);
  }
});

test('raw/.gdignore 存在且 zh_cn 含 block.minecraft.stone', (t) => {
  if (!fs.existsSync(RAW)) return t.skip('raw 未导入：先跑 node godot/tools/import-vanilla.mjs');
  assert.ok(fs.existsSync(path.join(RAW, '.gdignore')), '.gdignore 缺失');
  const zh = fs.readFileSync(path.join(RAW, 'lang', 'zh_cn.json'), 'utf8');
  assert.ok(zh.includes('"block.minecraft.stone"'), 'zh_cn.json 缺 block.minecraft.stone 键');
});
