#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const RAW = path.join(PACK, 'raw');
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

const BLOCK_SUBSET = [
  'stone', 'dirt', 'grass_block', 'cobblestone', 'oak_log', 'oak_leaves', 'oak_planks',
  'sand', 'gravel', 'water', 'lava', 'bedrock', 'coal_ore', 'iron_ore', 'copper_ore', 'gold_ore',
  'diamond_ore', 'redstone_ore', 'lapis_ore', 'emerald_ore', 'obsidian', 'crafting_table',
  'furnace', 'torch', 'oak_sapling', 'short_grass', 'dead_bush', 'dandelion', 'poppy',
  'blue_orchid', 'allium', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley', 'glass',
  'sandstone', 'clay', 'ice', 'snow_block', 'mossy_cobblestone', 'coal_block', 'iron_block',
  'gold_block', 'diamond_block', 'bookshelf', 'tnt', 'chest', 'oak_slab', 'oak_stairs',
  'oak_fence', 'oak_door', 'oak_trapdoor', 'ladder', 'fire', 'cactus', 'powder_snow',
  'deepslate', 'red_sand', 'podzol', 'birch_log', 'birch_leaves', 'spruce_log',
  'spruce_leaves', 'jungle_log', 'jungle_leaves', 'acacia_log', 'acacia_leaves',
  'dark_oak_log', 'dark_oak_leaves',
  'redstone_block', 'redstone_lamp', 'lever', 'piston', 'sticky_piston',
  'slime_block', 'honey_block', 'hopper', 'dispenser', 'dropper',
  'rail', 'powered_rail', 'detector_rail',
  'netherrack', 'soul_sand', 'glowstone', 'nether_bricks', 'nether_quartz_ore',
  'end_stone', 'end_portal_frame', 'dragon_egg',
  'bee_nest', 'beehive', 'bamboo', 'turtle_egg', 'creaking_heart', 'mycelium',
  'pale_oak_log', 'pale_oak_leaves',
  'enchanting_table', 'anvil', 'grindstone', 'brewing_stand',
];

const TOOL_TIERS = ['wooden', 'stone', 'iron', 'diamond'];
const TOOL_KINDS = ['pickaxe', 'axe', 'shovel', 'sword'];
const ITEM_EXTRA = [
  'stick', 'coal', 'charcoal', 'oak_log', 'oak_planks', 'cobblestone', 'dirt',
  'crafting_table', 'furnace', 'torch', 'apple', 'bread', 'raw_iron', 'diamond', 'flint',
  'gravel', 'oak_sapling', 'wheat_seeds', 'raw_copper', 'lapis_lazuli', 'redstone',
  'porkchop', 'cooked_porkchop', 'beef', 'cooked_beef',
  'cooked_chicken', 'cooked_mutton', 'cooked_rabbit', 'cooked_cod', 'cooked_salmon',
  'baked_potato', 'rotten_flesh', 'carrot', 'potato', 'spider_eye', 'iron_ingot', 'bone',
  'arrow', 'tipped_arrow', 'gunpowder', 'string', 'slime_ball', 'ender_pearl',
  'phantom_membrane', 'glowstone_dust', 'sugar', 'glass_bottle', 'copper_ingot', 'wheat',
  'beetroot', 'leather', 'feather', 'rabbit_hide', 'rabbit_foot', 'mutton', 'wool', 'bamboo',
  'golden_apple', 'golden_carrot', 'cod', 'salmon', 'pufferfish', 'tropical_fish', 'ink_sac',
  'bone_meal', 'seagrass', 'chest', 'oak_slab', 'oak_stairs', 'oak_fence', 'oak_door',
  'oak_trapdoor', 'ladder', 'sand', 'tnt', 'glass', 'ice', 'cactus', 'powder_snow',
  'flint_and_steel', 'bucket', 'water_bucket', 'lava_bucket',
  'white_wool', 'chicken', 'rabbit', 'milk_bucket', 'black_dye', 'saddle', 'shears',
  'sweet_berries', 'bowl', 'mushroom_stew', 'egg', 'armadillo_scute', 'turtle_scute', 'brush',
  'bow', 'trident', 'crossbow',
  'cod_bucket', 'salmon_bucket', 'tropical_fish_bucket', 'pufferfish_bucket', 'axolotl_bucket',
  'honeycomb', 'honey_bottle', 'lead',
  'bee_nest', 'beehive', 'turtle_egg', 'creaking_heart', 'mycelium',
  'pale_oak_log', 'pale_oak_leaves',
  'enchanting_table', 'anvil', 'grindstone', 'brewing_stand',
  'bookshelf', 'obsidian', 'hopper', 'dispenser', 'dropper',
  'enchanted_book', 'book', 'paper', 'blaze_powder', 'blaze_rod', 'nether_wart', 'potion',
  'ghast_tear', 'magma_cream', 'fermented_spider_eye', 'glistering_melon_slice',
  'leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots',
  'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots',
  'diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots',
  'shield',
];
const ITEM_ICON_ALIAS = {
  tipped_arrow: 'item/tipped_arrow_base',
  wool: 'block/white_wool',
  oak_slab: 'block/oak_planks',
  oak_stairs: 'block/oak_planks',
  oak_fence: 'block/oak_planks',
  crossbow: 'item/crossbow_standby',
  shield: 'gui/sprites/container/slot/shield',
};
const GENERATED_ITEM_ICONS = new Set([
  'chest', 'white_wool', 'bee_nest', 'beehive', 'turtle_egg',
  'creaking_heart', 'mycelium', 'pale_oak_log', 'pale_oak_leaves',
]);
const ITEM_OVERRIDES = {
  white_wool: {tags: ['minecraft:wool']},
  shears: {tool: {type: 'shears', tier: 0, speed: 1.5, attack_damage: 1}, durability: 238},
  bow: {tool: {type: 'bow'}, durability: 384},
  trident: {tool: {type: 'trident', attack_damage: 9, attack_speed: 1.1}, durability: 250},
  crossbow: {tool: {type: 'crossbow'}, durability: 465},
  shield: {tool: {type: 'shield'}, durability: 336},
  leather_helmet: {tool: {type: 'armor', slot: 'helmet'}, durability: 55},
  leather_chestplate: {tool: {type: 'armor', slot: 'chestplate'}, durability: 80},
  leather_leggings: {tool: {type: 'armor', slot: 'leggings'}, durability: 75},
  leather_boots: {tool: {type: 'armor', slot: 'boots'}, durability: 65},
  iron_helmet: {tool: {type: 'armor', slot: 'helmet'}, durability: 165},
  iron_chestplate: {tool: {type: 'armor', slot: 'chestplate'}, durability: 240},
  iron_leggings: {tool: {type: 'armor', slot: 'leggings'}, durability: 225},
  iron_boots: {tool: {type: 'armor', slot: 'boots'}, durability: 195},
  diamond_helmet: {tool: {type: 'armor', slot: 'helmet'}, durability: 363},
  diamond_chestplate: {tool: {type: 'armor', slot: 'chestplate'}, durability: 528},
  diamond_leggings: {tool: {type: 'armor', slot: 'leggings'}, durability: 495},
  diamond_boots: {tool: {type: 'armor', slot: 'boots'}, durability: 429},
};
const BOX_RENDER = new Set(['chest']);
const ITEM_SUBSET = [
  ...TOOL_TIERS.flatMap((t) => TOOL_KINDS.map((k) => `${t}_${k}`)), ...ITEM_EXTRA,
];
const ITEMS_SYNTHETIC = {
  wool: {name: 'wool', displayName: 'Wool', stackSize: 64},
  chest: {name: 'chest', displayName: 'Chest', stackSize: 64},
  powder_snow: {name: 'powder_snow', displayName: 'Powder Snow', stackSize: 64},
};
const TIER_OF = {wooden: 'wood', stone: 'stone', iron: 'iron', diamond: 'diamond'};

const CROSS_FLOOR = new Set([
  'torch', 'oak_sapling', 'short_grass', 'dead_bush', 'dandelion', 'poppy',
  'blue_orchid', 'allium', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley',
  'lever', 'rail', 'powered_rail', 'detector_rail', 'bamboo', 'turtle_egg',
]);
const PROPERTIES = {
  furnace: {facing: ['north', 'south', 'west', 'east'], lit: [false, true]},
  redstone_lamp: {lit: [false, true]},
  lever: {powered: [false, true]},
  piston: {facing: ['north', 'south', 'west', 'east'], extended: [false, true]},
  sticky_piston: {facing: ['north', 'south', 'west', 'east'], extended: [false, true]},
  hopper: {facing: ['down', 'north', 'south', 'west', 'east']},
  dispenser: {facing: ['north', 'south', 'west', 'east']},
  dropper: {facing: ['north', 'south', 'west', 'east']},
  oak_log: {axis: ['x', 'y', 'z']},
  birch_log: {axis: ['x', 'y', 'z']},
  spruce_log: {axis: ['x', 'y', 'z']},
  jungle_log: {axis: ['x', 'y', 'z']},
  acacia_log: {axis: ['x', 'y', 'z']},
  dark_oak_log: {axis: ['x', 'y', 'z']},
  torch: {attach: ['floor', 'wall']},
  water: {level: [8, 7, 6, 5, 4, 3, 2, 1, 0]},
  lava: {level: [8, 7, 6, 5, 4, 3, 2, 1, 0]},
  oak_slab: {type: ['bottom', 'top', 'double']},
  oak_stairs: {facing: ['north', 'south', 'west', 'east'], half: ['bottom', 'top']},
  oak_door: {facing: ['north', 'south', 'west', 'east'], open: [false, true]},
  oak_trapdoor: {facing: ['north', 'south', 'west', 'east'], half: ['bottom', 'top'], open: [false, true]},
  ladder: {facing: ['north', 'south', 'west', 'east']},
  bee_nest: {honey_level: [0, 1, 2, 3, 4, 5]},
  beehive: {honey_level: [0, 1, 2, 3, 4, 5]},
  turtle_egg: {hatch: [0, 1, 2], eggs: [1, 2, 3, 4]},
  creaking_heart: {active: ['false', 'true']},
  anvil: {facing: ['north', 'south', 'west', 'east']},
  grindstone: {facing: ['north', 'south', 'west', 'east']},
};
const TINT = new Set([
  'grass_block', 'oak_leaves', 'birch_leaves', 'spruce_leaves', 'jungle_leaves',
  'acacia_leaves', 'dark_oak_leaves',
]);

const NO_CULL_SELF = new Set([
  'oak_leaves', 'birch_leaves', 'spruce_leaves', 'jungle_leaves', 'acacia_leaves',
  'dark_oak_leaves', 'pale_oak_leaves',
]);

const EXTRA_TAGS = {
  sand: ['minecraft:falling_blocks'],
  gravel: ['minecraft:falling_blocks'],
  fire: ['minecraft:fire'],
  cactus: ['minecraft:cactus'],
  powder_snow: ['minecraft:powder_snow'],
  ladder: ['minecraft:climbable'],
  obsidian: ['minecraft:obsidian'],
  redstone_block: ['minecraft:redstone_block'],
  redstone_lamp: ['minecraft:redstone_lamp'],
  lever: ['minecraft:redstone_lever'],
  piston: ['minecraft:piston'],
  sticky_piston: ['minecraft:sticky_piston'],
  slime_block: ['minecraft:slime_blocks'],
  honey_block: ['minecraft:slime_blocks'],
  hopper: ['minecraft:hopper'],
  dispenser: ['minecraft:dispenser'],
  dropper: ['minecraft:dropper'],
  pale_oak_log: ['minecraft:logs', 'minecraft:mineable/axe'],
};

const BLOCK_OVERRIDES = {
  oak_slab: {render_kind: 'custom', hitbox: 'slab', light_opacity: 0},
  oak_stairs: {render_kind: 'custom', hitbox: 'stairs', light_opacity: 0},
  oak_fence: {render_kind: 'custom', hitbox: 'fence', light_opacity: 0},
  oak_door: {render_kind: 'custom', hitbox: 'door', support: 'floor', light_opacity: 0},
  oak_trapdoor: {render_kind: 'custom', hitbox: 'trapdoor', light_opacity: 0},
  ladder: {render_kind: 'custom', hitbox: 'ladder', support: 'side_facing'},
  fire: {render_kind: 'cross', support: 'floor'},
  cactus: {render_kind: 'box', hitbox: 'cactus', support: 'floor', light_opacity: 0},
  soul_sand: {hitbox: 'full'},
  end_portal_frame: {hitbox: 'full'},
  dragon_egg: {hitbox: 'full'},
  bamboo: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0},
  turtle_egg: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0},
};

const FOOD = {
  bread: [5, 6], apple: [4, 2.4], porkchop: [3, 1.8], beef: [3, 1.8], cooked_porkchop: [8, 12.8], cooked_beef: [8, 12.8],
  cooked_chicken: [6, 7.6], cooked_mutton: [6, 9.6], cooked_rabbit: [5, 6], cooked_cod: [5, 6],
  cooked_salmon: [6, 9.6], baked_potato: [5, 6], rotten_flesh: [4, 0.8], carrot: [3, 3.6],
  potato: [1, 0.6], spider_eye: [2, 1.8],
  chicken: [2, 1.2], rabbit: [3, 1.8], sweet_berries: [2, 0.4], mushroom_stew: [6, 7.2],
  honey_bottle: [6, 1.2], cod: [2, 0.4], salmon: [2, 0.4], pufferfish: [1, 0.2],
  tropical_fish: [1, 0.2],
};

const SOUND_OVERRIDE = {
  dirt: 'grass', grass_block: 'grass', sand: 'sand', gravel: 'gravel', glass: 'glass',
  snow_block: 'snow', clay: 'gravel', water: 'stone', ice: 'glass', lava: 'stone',
  soul_sand: 'sand', mycelium: 'grass',
};
function sound_group(name, material) {
  if (SOUND_OVERRIDE[name] !== undefined) return SOUND_OVERRIDE[name];
  if (material.includes('pickaxe') || material.includes('hoe')) return 'stone';
  if (material.includes('axe')) return 'wood';
  if (material.includes('shovel') || material.includes('plant') || material.includes('leaves')) return 'grass';
  return 'stone';
}
function light_opacity(e, name) {
  if (!e.transparent) return 15;
  if (name === 'water' || name === 'ice' || name.endsWith('_leaves')) return 1;
  return 0;
}

function collect_tags() {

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
  const foods = JSON.parse(fs.readFileSync(path.join(RAW, 'minecraft-data', 'foods.json'), 'utf8'));
  const foodsByName = new Map(foods.map((f) => [f.name, f]));
  const FOOD_CHECK = ['bread', 'apple', 'porkchop', 'beef', 'cooked_porkchop', 'cooked_beef'];
  for (const [name, [hung, sat]] of Object.entries(FOOD)) {
    if (!FOOD_CHECK.includes(name)) continue;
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
    const shapeRaw = shapes.blocks[name];
    const shape = Array.isArray(shapeRaw) ? shapeRaw[0] : shapeRaw;
    const override = BLOCK_OVERRIDES[name];
    if (typeof shape !== 'number') throw new Error(`${name} collisionShape 数据缺失`);
    const HITBOX_FULL_OK = new Set([
      'chest', 'piston', 'sticky_piston', 'honey_block', 'hopper',
      'enchanting_table', 'anvil', 'grindstone', 'brewing_stand',
    ]);
    if (override === undefined && shape !== 1 && shape !== 0 && !HITBOX_FULL_OK.has(name)) throw new Error(`${name} collisionShape=${shape} 非本票口径`);
    const defTags = [...new Set([...(tags.get(name) || []), ...(EXTRA_TAGS[name] ?? [])])].sort();
    const isCross = CROSS_FLOOR.has(name);
    const STATION_INV = {furnace: 3, chest: 27, hopper: 5, dispenser: 9, dropper: 9, brewing_stand: 5};
    const STATION_SCREEN = {
      crafting_table: 'crafting', furnace: 'furnace', chest: 'chest',
      hopper: 'hopper', dispenser: 'dispenser', dropper: 'dropper',
      enchanting_table: 'enchanting', anvil: 'anvil', grindstone: 'grindstone',
      brewing_stand: 'brewing',
    };
    blockDefs.push({
      id: `minecraft:${name}`,
      properties: PROPERTIES[name] !== undefined ? PROPERTIES[name] : {},
      tags: defTags,
      hardness: e.hardness,
      blast_resistance: e.resistance,
      light_opacity: light_opacity(e, name),
      light_emission: e.emitLight,
      light_emission_lit: name === 'furnace' ? 13 : (name === 'redstone_lamp' ? 15 : -1),
      is_fluid: name === 'water' || name === 'lava',
      is_replaceable: defTags.includes('minecraft:replaceable'),
      support: isCross ? 'floor' : 'none',
      hitbox: shape === 1 || HITBOX_FULL_OK.has(name) ? 'full' : 'none',
      render_kind: isCross ? 'cross' : (BOX_RENDER.has(name) ? 'box' : 'cube'),
      visual: null,
      variants: [],
      tint: TINT.has(name),
      inventory_size: STATION_INV[name] ?? 0,
      screen: STATION_SCREEN[name] ?? '',
      sound_group: sound_group(name, e.material),
    });
    if (NO_CULL_SELF.has(name)) blockDefs[blockDefs.length - 1].cull_self = false;
    if (override !== undefined) Object.assign(blockDefs[blockDefs.length - 1], override);
  }
  const itemsByName = new Map(items.map((i) => [i.name, i]));
  const itemDefs = [];
  for (const name of ITEM_SUBSET) {
    const e = itemsByName.has(name) ? itemsByName.get(name) : ITEMS_SYNTHETIC[name];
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
        speed: tier.speed,
        attack_damage: atk,
        attack_speed: typeof spd === 'number' ? spd : spd[TIER_OF[toolM[1]]],
      };
      def.durability = tier.durability !== undefined ? tier.durability : (e.maxDurability !== undefined ? e.maxDurability : tier.durability);
    } else if (e.maxDurability !== undefined) {
      def.durability = e.maxDurability;
    }
    if (ITEM_OVERRIDES[name] !== undefined) Object.assign(def, ITEM_OVERRIDES[name]);
    const blockIcon = (n) => {
      for (const cand of [n, `${n}_side`, `${n}_front`]) {
        if (fs.existsSync(path.join(RAW, 'textures', 'block', `${cand}.png`))) {
          return `res://packs/vanilla/textures/block/${cand}.png`;
        }
      }
      return null;
    };
    const iconSrc = (n) => {
      const alias = ITEM_ICON_ALIAS[n];
      if (alias !== undefined) return path.join(RAW, 'textures', `${alias}.png`);
      return path.join(RAW, 'textures', 'item', `${n}.png`);
    };
    const iconDst = (n) => {
      const alias = ITEM_ICON_ALIAS[n];
      if (alias !== undefined) return path.posix.basename(alias);
      return n;
    };
    const generatedIcon = (n) => path.join(PACK, 'textures', 'item', `${n}.png`);
    if (fs.existsSync(iconSrc(name))) {
      def.icon = `res://packs/vanilla/textures/item/${iconDst(name)}.png`;
    } else if (GENERATED_ITEM_ICONS.has(name) && fs.existsSync(generatedIcon(name))) {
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
