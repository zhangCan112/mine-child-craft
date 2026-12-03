'use strict';
// ==== minecraft-data.test.js ====
// 名称: minecraft-data
// 职责: 校验 W0-04 拉取的 minecraft-data 12 个 JSON 的完整性与关键内容
// 用法: node --test test/mc-engine/minecraft-data.test.js
// 边界: 目录不存在时整组 skip; 只做结构/关键键断言, 不做深度内容校验
// 实现: fs 读取 + JSON.parse; 数组型数据按 name 字段查找
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RAW = path.join(__dirname, '..', '..', 'godot', 'packs', 'vanilla', 'raw', 'minecraft-data');

const FILES = [
  'blocks', 'items', 'recipes', 'foods', 'entities', 'blockCollisionShapes',
  'enchantments', 'effects', 'materials', 'particles', 'tints', 'biomes',
];

const exists = fs.existsSync(RAW);

// 数组型数据按 name 查找(1.21.4 的 blocks/items/foods/entities 均为对象数组)
function findByName(data, name) {
  if (Array.isArray(data)) return data.find((x) => x && x.name === name);
  return data[name];
}

test('12 个文件齐全', { skip: !exists && 'raw/minecraft-data 不存在' }, () => {
  for (const f of FILES) {
    assert.ok(fs.existsSync(path.join(RAW, f + '.json')), '缺文件: ' + f);
  }
});

for (const f of FILES) {
  test('可 JSON.parse: ' + f, { skip: !exists && 'raw/minecraft-data 不存在' }, () => {
    const data = JSON.parse(fs.readFileSync(path.join(RAW, f + '.json'), 'utf8'));
    assert.ok(data !== null && typeof data === 'object');
  });
}

test('blocks.json 含 stone 且 hardness 为数字 1.5', { skip: !exists && 'raw/minecraft-data 不存在' }, () => {
  const blocks = JSON.parse(fs.readFileSync(path.join(RAW, 'blocks.json'), 'utf8'));
  const stone = findByName(blocks, 'stone');
  assert.ok(stone, '找不到 stone');
  assert.strictEqual(typeof stone.hardness, 'number');
  assert.strictEqual(stone.hardness, 1.5);
});

test('foods.json 含 apple', { skip: !exists && 'raw/minecraft-data 不存在' }, () => {
  const foods = JSON.parse(fs.readFileSync(path.join(RAW, 'foods.json'), 'utf8'));
  // 实测 1.21.4 foods.json 为对象数组(40 项, 含 name/foodPoints), 非顶层键
  const apple = findByName(foods, 'apple');
  assert.ok(apple, '找不到 apple');
  assert.strictEqual(typeof apple.foodPoints, 'number');
});

test('entities.json 含 zombie', { skip: !exists && 'raw/minecraft-data 不存在' }, () => {
  const entities = JSON.parse(fs.readFileSync(path.join(RAW, 'entities.json'), 'utf8'));
  // 实测 1.21.4 entities.json 为对象数组(149 项, 数字索引), 按 name 找 zombie
  const zombie = findByName(entities, 'zombie');
  assert.ok(zombie, '找不到 zombie');
  assert.strictEqual(zombie.name, 'zombie');
});
