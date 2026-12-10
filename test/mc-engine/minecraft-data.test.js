'use strict';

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
  const apple = findByName(foods, 'apple');
  assert.ok(apple, '找不到 apple');
  assert.strictEqual(typeof apple.foodPoints, 'number');
});

test('entities.json 含 zombie', { skip: !exists && 'raw/minecraft-data 不存在' }, () => {
  const entities = JSON.parse(fs.readFileSync(path.join(RAW, 'entities.json'), 'utf8'));
  const zombie = findByName(entities, 'zombie');
  assert.ok(zombie, '找不到 zombie');
  assert.strictEqual(zombie.name, 'zombie');
});
