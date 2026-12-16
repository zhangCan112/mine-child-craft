'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const PACK = path.join(ROOT, 'godot', 'packs', 'vanilla');
const RULES = path.join(PACK, 'rules', 'rules.json');
const BAKED = path.join(PACK, 'biome', 'biome_colors.json');
const GEN_BIOMES = path.join(PACK, 'gen', 'biomes_overworld.gd');
const CHANNELS = [
  ['grass', 'grass_color'],
  ['foliage', 'foliage_color'],
  ['water', 'water_color'],
  ['sky', 'sky_color']
];
const SWAMP_GRASS = [
  [76, 118, 60],
  [106, 112, 57]
];
const BIOME_COUNT = 14;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function hexRgb(hex) {
  const m = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/i.exec(String(hex));
  return m ? [1, 2, 3].map((i) => parseInt(m[i], 16)) : null;
}

function isRgb(v) {
  return Array.isArray(v) && v.length === 3 &&
      v.every((n) => Number.isInteger(n) && n >= 0 && n <= 255);
}

function sameRgb(a, b) {
  return isRgb(a) && isRgb(b) && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function fmt(rgb) {
  return isRgb(rgb) ? rgb.join(',') : JSON.stringify(rgb);
}

function grassOptions(baked) {
  const modifier = baked.grass_modifier ?? 'none';
  if (modifier === 'none') {
    return [hexRgb(baked.grass_color)];
  }
  if (modifier === 'swamp') {
    return SWAMP_GRASS;
  }
  return null;
}

function biomeColorProblems(colors, baked) {
  const problems = [];
  for (const [id, entry] of Object.entries(colors)) {
    const b = baked[id];
    if (!b || typeof b !== 'object') {
      problems.push(`${id}: biome_colors.json 无此群系`);
      continue;
    }
    if (!entry || typeof entry !== 'object') {
      problems.push(`${id}: 规则值不是对象`);
      continue;
    }
    for (const [channel, key] of CHANNELS) {
      const got = entry[channel];
      const label = `${id}.${channel}`;
      if (!isRgb(got)) {
        problems.push(`${label}: 缺失或不是 [r,g,b]（0–255 整数），实得 ${fmt(got)}`);
        continue;
      }
      const want = hexRgb(b[key]);
      if (want === null) {
        problems.push(`${label}: biome_colors.json 的 ${key} 不是 #RRGGBB`);
        continue;
      }
      const options = channel === 'grass' ? grassOptions(b) : [want];
      if (options === null) {
        problems.push(`${label}: grass_modifier「${b.grass_modifier}」尚无单色取值规则`);
        continue;
      }
      if (!options.some((o) => sameRgb(got, o))) {
        problems.push(`${label} 规则 ${fmt(got)} 不在允许值 {${options.map(fmt)}} 内` +
            `（biome_colors.json ${key}=${b[key]}）`);
      }
    }
  }
  return problems;
}

test('biome_colors: 14 群系 × 草/叶/水/天空四通道与 biome_colors.json 逐通道一致', () => {
  const colors = readJson(RULES).biome_colors;
  const baked = readJson(BAKED).biomes;
  assert.strictEqual(Object.keys(colors).length, BIOME_COUNT,
    `biome_colors 应覆盖 ${BIOME_COUNT} 个群系`);
  const problems = biomeColorProblems(colors, baked);
  assert.deepStrictEqual(problems, [],
    'rules.json biome_colors 与烘焙表不一致（沼泽草色例外：vanilla 按噪声在 ' +
      '5011004 / 6975545 两色间取舍，引擎无逐位置噪声，取其一）:\n' + problems.join('\n'));
});

test('biome_colors: 主世界生成器群系常量集合 == 着色表键集合（生成得出来的群系都有色）', () => {
  const colors = readJson(RULES).biome_colors;
  const src = fs.readFileSync(GEN_BIOMES, 'utf8');
  const ids = [...src.matchAll(/^const _[A-Z_]+ := &"(minecraft:[a-z_]+)"$/gm)]
    .map((m) => m[1]);
  assert.strictEqual(ids.length, BIOME_COUNT,
    `biomes_overworld.gd 群系常量应 ${BIOME_COUNT} 个，实得 ${ids.length}`);
  assert.deepStrictEqual(ids.sort(), Object.keys(colors).sort(),
    '生成器群系常量与 biome_colors 键不一致（新增群系须两处同步）');
});

test('biome_colors: 天色回退值 sky_day_color == plains 天空通道', () => {
  const rules = readJson(RULES);
  assert.deepStrictEqual(rules.sky_day_color, [...rules.biome_colors['minecraft:plains'].sky, 255],
    '空 biome_colors 时天空回退到 sky_day_color，应等于 plains 的 sky');
});

test('biome_colors 检查自证: 逐类改坏的副本都被报出，合格副本零问题', () => {
  const colors = readJson(RULES).biome_colors;
  const baked = readJson(BAKED).biomes;
  const clone = () => JSON.parse(JSON.stringify(colors));
  const cases = [
    ['天空通道改值', (c) => {
      c['minecraft:desert'].sky[2] -= 1;
    }, 'minecraft:desert.sky'],
    ['删天空通道', (c) => {
      delete c['minecraft:taiga'].sky;
    }, 'minecraft:taiga.sky'],
    ['水色改成平原值', (c) => {
      c['minecraft:swamp'].water = [63, 118, 228];
    }, 'minecraft:swamp.water'],
    ['叶色越界', (c) => {
      c['minecraft:plains'].foliage[1] = 256;
    }, 'minecraft:plains.foliage'],
    ['沼泽草色照抄色图原值', (c) => {
      c['minecraft:swamp'].grass = [106, 196, 78];
    }, 'minecraft:swamp.grass'],
    ['群系不在烘焙表', (c) => {
      c['minecraft:custom_biome'] = {grass: [1, 1, 1], foliage: [1, 1, 1], water: [1, 1, 1], sky: [1, 1, 1]};
    }, 'minecraft:custom_biome:']
  ];
  for (const [name, mutate, expect] of cases) {
    const c = clone();
    mutate(c);
    const problems = biomeColorProblems(c, baked);
    assert.ok(problems.some((p) => p.startsWith(expect)),
      `${name}: 应报出「${expect}」开头的问题，实得 ${JSON.stringify(problems)}`);
  }
  assert.deepStrictEqual(biomeColorProblems(clone(), baked), [], '未改动的副本应零问题');
  const swampAlt = clone();
  swampAlt['minecraft:swamp'].grass = [76, 118, 60];
  assert.deepStrictEqual(biomeColorProblems(swampAlt, baked), [],
    '沼泽草色取 vanilla 另一修饰色 5011004 同样合格');
  const darkForest = clone();
  darkForest['minecraft:dark_forest'] = {grass: [89, 174, 48], foliage: [89, 174, 48],
    water: [63, 118, 228], sky: [121, 166, 255]};
  const dark = biomeColorProblems(darkForest, baked);
  assert.ok(dark.some((p) => p.startsWith('minecraft:dark_forest.grass') && p.includes('dark_forest')),
    `dark_forest 修饰器未定义单色取值，应报出: ${JSON.stringify(dark)}`);
});
