#!/usr/bin/env node
'use strict';
/* bake-vanilla-blocks.mjs — 票 W2-01 契约 1：离线烘焙器（Node >= 20，零依赖）
   输入 godot/packs/vanilla/raw/minecraft-data 的 blocks / items / blockCollisionShapes 三表
      + raw/tags/block 下全部标签 + godot/tools/vanilla_tool_table.json（V#29/V#30/V#1 补数）
   输出 packs/vanilla/blocks/vanilla_blocks.json、items/vanilla_items.json（Array[Dictionary]）
      + 刷新 packs/vanilla/bake-manifest.json（四件 sha1：两表 + rules.json + manifest.json）
   --verify：重算四件 sha1 与 bake-manifest 比对，全符 exit 0、任一不符 exit 1。 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const RAW = path.join(PACK, 'raw');
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

// 契约 2：方块子集（45，>= 40；跳过 minecraft:air / cave_air / void_air）
const BLOCK_SUBSET = [
  'stone', 'dirt', 'grass_block', 'cobblestone', 'oak_log', 'oak_leaves', 'oak_planks',
  'sand', 'gravel', 'water', 'bedrock', 'coal_ore', 'iron_ore', 'copper_ore', 'gold_ore',
  'diamond_ore', 'redstone_ore', 'lapis_ore', 'emerald_ore', 'obsidian', 'crafting_table',
  'furnace', 'torch', 'oak_sapling', 'short_grass', 'dead_bush', 'dandelion', 'poppy',
  'blue_orchid', 'allium', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley', 'glass',
  'sandstone', 'clay', 'ice', 'snow_block', 'mossy_cobblestone', 'coal_block', 'iron_block',
  'gold_block', 'diamond_block', 'bookshelf', 'tnt',
];
// 契约 3：物品子集（31，>= 16）
// 契约 3：物品子集（35，>= 16）——W6-01 补食物 4 条（生/熟猪排、生/熟牛排）
const TOOL_TIERS = ['wooden', 'stone', 'iron', 'diamond'];
const TOOL_KINDS = ['pickaxe', 'axe', 'shovel', 'sword'];
const ITEM_EXTRA = [
  'stick', 'coal', 'charcoal', 'oak_log', 'oak_planks', 'cobblestone', 'dirt',
  'crafting_table', 'furnace', 'torch', 'apple', 'bread', 'raw_iron', 'diamond', 'flint',
  // W2-04 补数（loot 掉落物，勿删；重跑不抹——W3-02 发现的坑已在此收编）
  'gravel', 'oak_sapling', 'wheat_seeds', 'raw_copper', 'lapis_lazuli', 'redstone',
  // W6-01 补数（食物链路；值 = minecraft-data foods.json foodPoints / saturationRatio ÷ 2，V#26）
  'porkchop', 'cooked_porkchop', 'beef', 'cooked_beef',
];
const ITEM_SUBSET = [
  ...TOOL_TIERS.flatMap((t) => TOOL_KINDS.map((k) => `${t}_${k}`)), ...ITEM_EXTRA,
];
const TIER_OF = {wooden: 'wood', stone: 'stone', iron: 'iron', diamond: 'diamond'};

// 契约 3：support = floor 的附着类（火把 / 树苗 / 花 / 草丛 / 枯灌木）；render_kind = cross 同类
const CROSS_FLOOR = new Set([
  'torch', 'oak_sapling', 'short_grass', 'dead_bush', 'dandelion', 'poppy',
  'blue_orchid', 'allium', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley',
]);
const PROPERTIES = {
  furnace: {facing: ['north', 'south', 'west', 'east'], lit: [false, true]},
  oak_log: {axis: ['x', 'y', 'z']},
  torch: {attach: ['floor', 'wall']},
};
const TINT = new Set(['grass_block', 'oak_leaves']);
// 票 R2-04：cull_self = false 的分层方块（Java 精致图形：叶|叶共享面不剔；快速图形才剔）。
// 只对 false 写字段（true 为 McBlockDef 缺省，表内不写——与 hand-fix 后的 vanilla_blocks.json 逐字节同构）
const NO_CULL_SELF = new Set(['oak_leaves']);
// W6-01：food = [foodPoints, saturationRatio ÷ 2]（= saturationModifier × nutrition × 2，V#26；对照 raw/minecraft-data/foods.json）
const FOOD = {bread: [5, 6], apple: [4, 2.4], porkchop: [3, 1.8], beef: [3, 1.8], cooked_porkchop: [8, 12.8], cooked_beef: [8, 12.8]};
// sound_group 归一（契约 3 的 8 组）：先按方块名定点覆盖，再按 material 兜底
const SOUND_OVERRIDE = {
  dirt: 'grass', grass_block: 'grass', sand: 'sand', gravel: 'gravel', glass: 'glass',
  snow_block: 'snow', clay: 'gravel', water: 'stone', ice: 'glass',
};
function sound_group(name, material) {
  if (SOUND_OVERRIDE[name] !== undefined) return SOUND_OVERRIDE[name];
  if (material.includes('pickaxe') || material.includes('hoe')) return 'stone';
  if (material.includes('axe')) return 'wood';
  if (material.includes('shovel') || material.includes('plant') || material.includes('leaves')) return 'grass';
  return 'stone';
}
function light_opacity(e, name) {
  if (!e.transparent) return 15; // 契约 3：transparent == false → 15
  if (name === 'water' || name === 'oak_leaves' || name === 'ice') return 1;
  return 0; // 玻璃 / cross 植物 / 火把
}

function collect_tags() {
  // jar tags/block/**/*.json → Map<方块名, [标签 id（保留 minecraft: 前缀）]>
  const root = path.join(RAW, 'tags', 'block');
  const out = new Map();
  const walk = (dir, prefix) => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      if (e.isDirectory()) walk(path.join(dir, e.name), `${prefix}${e.name}/`);
      else if (e.name.endsWith('.json')) {
        const tag = `minecraft:${prefix}${e.name.slice(0, -5)}`;
        const j = JSON.parse(fs.readFileSync(path.join(dir, e.name), 'utf8'));
        const arr = Array.isArray(j) ? j : (j.values || []);
        for (const id of arr) {
          const m = /^minecraft:(.+)$/.exec(id);
          if (m === null) continue;
          if (!out.has(m[1])) out.set(m[1], []);
          out.get(m[1]).push(tag);
        }
      }
    }
  };
  walk(root, '');
  return out;
}

function bake() {
  const blocks = JSON.parse(fs.readFileSync(path.join(RAW, 'minecraft-data', 'blocks.json'), 'utf8'));
  const items = JSON.parse(fs.readFileSync(path.join(RAW, 'minecraft-data', 'items.json'), 'utf8'));
  const shapes = JSON.parse(fs.readFileSync(path.join(RAW, 'minecraft-data', 'blockCollisionShapes.json'), 'utf8'));
  const table = JSON.parse(fs.readFileSync(path.join(GODOT_DIR, 'tools', 'vanilla_tool_table.json'), 'utf8'));
  const tags = collect_tags();
  const byName = new Map(blocks.map((b) => [b.name, b]));
  // W6-01：食物补数与 minecraft-data foods.json 校验（foodPoints / saturationRatio ÷ 2），不符硬失败
  const foods = JSON.parse(fs.readFileSync(path.join(RAW, 'minecraft-data', 'foods.json'), 'utf8'));
  const foodsByName = new Map(foods.map((f) => [f.name, f]));
  for (const [name, [hung, sat]] of Object.entries(FOOD)) {
    const e = foodsByName.get(name);
    if (e === undefined) throw new Error(`foods.json 缺 ${name}`);
    if (e.foodPoints !== hung || Math.abs(e.saturationRatio / 2 - sat) > 1e-6) {
      throw new Error(`${name} FOOD [${hung}, ${sat}] != foods.json [${e.foodPoints}, ${e.saturationRatio / 2}]`);
    }
  }

  const blockIds = new Set(BLOCK_SUBSET);
  const blockDefs = [];
  for (const name of BLOCK_SUBSET) {
    const e = byName.get(name);
    if (e === undefined) throw new Error(`blocks.json 缺 ${name}`);
    const shape = shapes.blocks[name];
    // 契约 3：hitbox 只收 full / empty；其他键（台阶/楼梯）本票不收 → 硬失败暴露
    if (shape !== 1 && shape !== 0) throw new Error(`${name} collisionShape=${shape} 非本票口径`);
    const defTags = (tags.get(name) || []).sort();
    const isCross = CROSS_FLOOR.has(name);
    blockDefs.push({
      id: `minecraft:${name}`,
      properties: PROPERTIES[name] !== undefined ? PROPERTIES[name] : {},
      tags: defTags,
      hardness: e.hardness, // 基岩 -1 / 火把 0 / 水 100 随数据
      blast_resistance: e.resistance,
      light_opacity: light_opacity(e, name),
      light_emission: e.emitLight, // 火把 14
      light_emission_lit: name === 'furnace' ? 13 : -1,
      is_fluid: name === 'water',
      is_replaceable: defTags.includes('minecraft:replaceable'),
      support: isCross ? 'floor' : 'none',
      hitbox: shape === 1 ? 'full' : 'none',
      render_kind: isCross ? 'cross' : 'cube',
      visual: null,
      variants: [],
      tint: TINT.has(name),
      inventory_size: name === 'furnace' ? 3 : 0, // W3-04 契约 5：熔炉 3 槽容器
      screen: name === 'crafting_table' ? 'crafting' : (name === 'furnace' ? 'furnace' : ''),
      sound_group: sound_group(name, e.material),
    });
    if (NO_CULL_SELF.has(name)) blockDefs[blockDefs.length - 1].cull_self = false;  // R2-04（末位，同引擎字段序）
  }

  const itemsByName = new Map(items.map((i) => [i.name, i]));
  const itemDefs = [];
  for (const name of ITEM_SUBSET) {
    const e = itemsByName.get(name);
    if (e === undefined) throw new Error(`items.json 缺 ${name}`);
    const toolM = /^(wooden|stone|iron|diamond)_(pickaxe|axe|shovel|sword)$/.exec(name);
    const def = {
      id: `minecraft:${name}`,
      max_stack: toolM !== null ? 1 : (e.stackSize !== undefined ? e.stackSize : 64),
      food: FOOD[name] !== undefined ? FOOD[name] : null,
      tool: null,
      durability: 0,
      visual: null,
      tags: [],
      place_block: blockIds.has(name) ? `minecraft:${name}` : '',
    };
    if (toolM !== null) {
      const tier = table.tiers[TIER_OF[toolM[1]]];
      const kind = toolM[2];
      const spd = table.attack_speed[kind];
      const atk = table.attack_damage[kind][TIER_OF[toolM[1]]];
      def.tool = {
        type: kind,
        tier: tier.tier,
        speed: tier.speed, // V#1 / V#29
        attack_damage: atk, // V#30（items.json 无此字段，取补数表）
        attack_speed: typeof spd === 'number' ? spd : spd[TIER_OF[toolM[1]]],
      };
      def.durability = tier.durability !== undefined ? tier.durability : (e.maxDurability !== undefined ? e.maxDurability : tier.durability);
    } else if (e.maxDurability !== undefined) {
      def.durability = e.maxDurability;
    }
    // W3-04 契约 5：icon = 物品贴图，缺则方块物品取方块侧面贴图（M1 平面近似）。
    // crafting_table / furnace 等无同名方块贴图（jar 只有 _front/_side 分面）→ 依次回退 <name>_side / <name>_front
    const blockIcon = (n) => {
      for (const cand of [n, `${n}_side`, `${n}_front`]) {
        if (fs.existsSync(path.join(RAW, 'textures', 'block', `${cand}.png`))) {
          return `res://packs/vanilla/textures/block/${cand}.png`;
        }
      }
      return null;
    };
    if (fs.existsSync(path.join(RAW, 'textures', 'item', `${name}.png`))) {
      def.icon = `res://packs/vanilla/textures/item/${name}.png`;
    } else if (def.place_block !== '') {
      def.icon = blockIcon(name);
    }
    itemDefs.push(def);
  }

  fs.mkdirSync(path.join(PACK, 'blocks'), {recursive: true});
  fs.mkdirSync(path.join(PACK, 'items'), {recursive: true});
  const blocksPath = path.join(PACK, 'blocks', 'vanilla_blocks.json');
  const itemsPath = path.join(PACK, 'items', 'vanilla_items.json');
  fs.writeFileSync(blocksPath, JSON.stringify(blockDefs, null, 2) + '\n');
  fs.writeFileSync(itemsPath, JSON.stringify(itemDefs, null, 2) + '\n');

  const manifest = {
    generated_at: new Date().toISOString(),
    note: 'vanilla 打包表 sha1 指纹（blocks/items 表 + 手写 rules/manifest）；raw/ 不入库（.gdignore）',
    files: {
      'blocks/vanilla_blocks.json': sha1(blocksPath),
      'items/vanilla_items.json': sha1(itemsPath),
      'rules/rules.json': sha1(path.join(PACK, 'rules', 'rules.json')),
      'manifest.json': sha1(path.join(PACK, 'manifest.json')),
    },
  };
  // W3-04：recipes/tags 两件由 bake-vanilla-recipes.mjs 产出，存在则并入指纹（只增不删）
  for (const rel of ['recipes/vanilla_recipes.json', 'tags/vanilla_item_tags.json']) {
    const abs = path.join(PACK, rel);
    if (fs.existsSync(abs)) manifest.files[rel] = sha1(abs);
  }
  fs.writeFileSync(path.join(PACK, 'bake-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`baked: ${blockDefs.length} blocks -> blocks/vanilla_blocks.json`);
  console.log(`baked: ${itemDefs.length} items -> items/vanilla_items.json`);
  console.log(`bake-manifest.json: ${Object.keys(manifest.files).length} files fingerprinted`);
}

function verify() {
  const mfPath = path.join(PACK, 'bake-manifest.json');
  if (!fs.existsSync(mfPath)) {
    console.error('verify FAIL: bake-manifest.json 不存在（先跑无参烘焙）');
    return false;
  }
  const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
  const bad = [];
  for (const [rel, want] of Object.entries(mf.files)) {
    const abs = path.join(PACK, rel);
    if (!fs.existsSync(abs)) { bad.push(`${rel}: 文件缺失`); continue; }
    const got = sha1(abs);
    if (got !== want) bad.push(`${rel}: sha1 ${got} != 记录 ${want}`);
  }
  if (bad.length > 0) {
    console.error(`verify FAIL:\n${bad.join('\n')}`);
    return false;
  }
  console.log(`verify OK: ${Object.keys(mf.files).length} files sha1 全部一致`);
  return true;
}

if (process.argv.includes('--verify')) {
  process.exit(verify() ? 0 : 1);
}
bake();
