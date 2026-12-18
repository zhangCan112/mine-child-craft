'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const PACK = path.join(ROOT, 'godot', 'packs', 'vanilla');

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(PACK, rel), 'utf8'));

test('红石线分段贴图：点与两种线各 16 级功率，共 48 槽，互不重叠且落在图集网格上', () => {
  const atlas = readJson('textures/atlas/block_atlas.json');
  const grid = atlas._meta.grid;
  const wire = atlas['minecraft:redstone_wire'];
  assert.ok(wire && wire.states, 'block_atlas.json 缺 redstone_wire 的状态贴图表');
  const seen = new Set();
  const cells = new Set();
  for (let p = 0; p < 16; p++) {
    const over = wire.states[`power=${p}`];
    assert.ok(over, `缺 power=${p} 的贴图`);
    for (const slot of ['dot', 'line0', 'line1']) {
      const rect = over[slot];
      assert.ok(Array.isArray(rect) && rect.length === 4, `power=${p} 缺 ${slot} 槽`);
      const key = rect.join(',');
      assert.ok(!seen.has(key), `${slot} power=${p} 与别的槽重叠`);
      seen.add(key);
      const [x0, y0, x1, y1] = rect.map((v) => v * grid);
      for (const v of [x0, y0, x1, y1]) {
        assert.ok(Number.isInteger(v) && v >= 0 && v <= grid, `${slot} power=${p} 的矩形 ${rect} 没有对齐 ${grid}×${grid} 网格`);
      }
      assert.strictEqual(x1 - x0, 1);
      assert.strictEqual(y1 - y0, 1);
      cells.add(`${x0},${y0}`);
    }
  }
  assert.strictEqual(seen.size, 48, '红石线共 48 槽');
  assert.ok(atlas._meta.slots <= grid * grid, `图集槽总数 ${atlas._meta.slots} 超出容量`);
});

test('红石线与红石矿石的方块定义对齐 Java 1.21.4', () => {
  const blocks = readJson('blocks/vanilla_blocks.json');
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const wire = byId.get('minecraft:redstone_wire');
  assert.ok(wire, '缺 redstone_wire');
  assert.deepStrictEqual(wire.properties.power, Array.from({length: 16}, (_, i) => i));
  for (const d of ['north', 'south', 'east', 'west']) {
    assert.deepStrictEqual(wire.properties[d], ['side', 'none', 'up'],
      `${d} 的取值表应为 side / none / up，且 side 在第一位（缺省值）`);
  }
  const ore = byId.get('minecraft:redstone_ore');
  assert.ok(ore, '缺 redstone_ore');
  assert.deepStrictEqual(ore.properties.lit, [false, true], 'redstone_ore 要有 lit 属性');
  assert.strictEqual(ore.light_emission_lit, 9, '点亮的红石矿石发光 9');
  assert.strictEqual(ore.light_emission, 0, '未点亮时不发光');
});

test('block_shapes.wire 是分段写法：薄板碰撞盒 + 9 段几何', () => {
  const rules = readJson('rules/rules.json');
  const wire = rules.block_shapes.wire;
  assert.ok(wire && Array.isArray(wire.boxes) && Array.isArray(wire.parts), 'block_shapes.wire 应为 {boxes, parts}');
  assert.deepStrictEqual(wire.boxes, [[0, 0, 0, 1, 0.0625, 1]], '碰撞盒不变：1/16 厚的薄板');
  const ids = wire.parts.map((p) => p.id).sort();
  assert.deepStrictEqual(ids, ['dot', 'east', 'east_up', 'north', 'north_up', 'south', 'south_up', 'west', 'west_up'],
    '1 个点 + 4 条平臂 + 4 条上爬臂');
  for (const part of wire.parts) {
    assert.ok(part.box.length === 6, `${part.id} 的 box 要 6 个数`);
    assert.ok(['dot', 'line0', 'line1'].includes(part.tex), `${part.id} 的贴图槽只能是 dot / line0 / line1`);
    assert.ok(part.when && typeof part.when === 'object', `${part.id} 缺出现条件`);
  }
  const half = {north: [0, 0, 1, 0.5], west: [0, 0, 1, 0.5], south: [0, 0.5, 1, 1], east: [0, 0.5, 1, 1]};
  for (const [id, uv] of Object.entries(half)) {
    const part = wire.parts.find((p) => p.id === id);
    assert.deepStrictEqual(part.uv, uv, `${id} 臂只取半张线贴图（照原版 redstone_dust_side / side_alt 的 uv）`);
  }
  for (const id of ['north_up', 'south_up', 'east_up', 'west_up']) {
    const part = wire.parts.find((p) => p.id === id);
    assert.strictEqual(part.uv, undefined, `${id} 上爬臂用整张贴图`);
    assert.strictEqual(part.box[1], 0, `${id} 上爬臂从格子底画起`);
  }
  for (const id of ['north', 'south', 'east', 'west']) {
    const box = wire.parts.find((p) => p.id === id).box;
    assert.strictEqual(box[1], 0.015625, `${id} 平臂离地 0.25/16`);
    assert.strictEqual(box[4], 0.015625, `${id} 平臂是零厚度的面片`);
  }
});
