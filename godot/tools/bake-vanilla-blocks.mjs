#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {decodePng, encodePng} from './bake-block-atlas.mjs';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const RAW = path.join(PACK, 'raw');
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

const STRUCTURE_BLOCKS = [
  'barrel', 'bell', 'birch_planks', 'blast_furnace', 'bricks', 'cartography_table',
  'carved_pumpkin', 'chiseled_stone_bricks', 'cracked_stone_bricks', 'mossy_stone_bricks',
  'stone_bricks', 'polished_andesite', 'smooth_stone', 'terracotta', 'white_terracotta',
  'white_wool', 'yellow_wool',
  'cobblestone_slab', 'dark_oak_slab', 'mossy_cobblestone_slab', 'smooth_stone_slab',
  'spruce_slab', 'stone_brick_slab', 'stone_slab',
  'cobblestone_stairs', 'dark_oak_stairs', 'mossy_cobblestone_stairs', 'spruce_stairs',
  'stone_brick_stairs',
  'cobblestone_wall', 'mossy_cobblestone_wall', 'stone_brick_wall',
  'cobweb', 'composter', 'dark_oak_fence', 'dark_oak_planks', 'dirt_path', 'farmland',
  'fletching_table', 'glass_pane', 'white_stained_glass_pane', 'yellow_stained_glass_pane',
  'green_carpet', 'light_gray_carpet', 'red_carpet', 'white_carpet', 'yellow_carpet',
  'hay_block', 'iron_bars', 'lectern', 'loom', 'magma_block', 'oak_fence_gate',
  'oak_pressure_plate', 'oak_wall_sign', 'potted_cactus', 'potted_dandelion', 'pumpkin',
  'red_bed', 'white_bed', 'yellow_bed', 'redstone_torch', 'smithing_table', 'smoker',
  'stonecutter', 'stripped_oak_log', 'stripped_oak_wood', 'tall_grass', 'vine',
  'water_cauldron', 'white_wall_banner', 'wheat',
];
const STRUCTURE_BLOCK_ITEMS = STRUCTURE_BLOCKS.filter((n) => ![
  'farmland', 'oak_wall_sign', 'potted_cactus', 'potted_dandelion', 'water_cauldron',
  'white_wall_banner', 'white_wool', 'wheat',
].includes(n));
const SLAB_BLOCKS = ['cobblestone_slab', 'dark_oak_slab', 'mossy_cobblestone_slab',
  'smooth_stone_slab', 'spruce_slab', 'stone_brick_slab', 'stone_slab'];
const STAIR_BLOCKS = ['cobblestone_stairs', 'dark_oak_stairs', 'mossy_cobblestone_stairs',
  'spruce_stairs', 'stone_brick_stairs'];
const WALL_BLOCKS = ['cobblestone_wall', 'mossy_cobblestone_wall', 'stone_brick_wall'];
const PANE_BLOCKS = ['glass_pane', 'white_stained_glass_pane', 'yellow_stained_glass_pane'];
const CARPET_BLOCKS = ['green_carpet', 'light_gray_carpet', 'red_carpet', 'white_carpet', 'yellow_carpet'];
const BED_BLOCKS = ['red_bed', 'white_bed', 'yellow_bed'];
const FACING4 = ['north', 'south', 'west', 'east'];
const WOOL_OF = {green_carpet: 'green', light_gray_carpet: 'light_gray', red_carpet: 'red',
  white_carpet: 'white', yellow_carpet: 'yellow', red_bed: 'red', white_bed: 'white', yellow_bed: 'yellow'};

const WIRE_BLOCKS = [
  'nether_portal', 'end_portal', 'soul_soil',
  'redstone_wire', 'repeater', 'comparator', 'observer', 'stone_button', 'stone_pressure_plate',
  'activator_rail', 'piston_head', 'wither_skeleton_skull',
];
const RAIL_BLOCKS = ['rail', 'powered_rail', 'detector_rail', 'activator_rail'];
const RAIL_SHAPES = ['north_south', 'east_west', 'ascending_east', 'ascending_west', 'ascending_north',
  'ascending_south', 'south_east', 'south_west', 'north_west', 'north_east'];
const RAIL_STRAIGHT = RAIL_SHAPES.slice(0, 6);
const MINECART_ITEMS = ['minecart', 'chest_minecart', 'hopper_minecart', 'tnt_minecart', 'furnace_minecart'];
const DOOR_WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'pale_oak'];
const NEW_PLANKS = ['spruce_planks', 'jungle_planks', 'acacia_planks', 'pale_oak_planks'];
const IO_BLOCKS = [
  ...NEW_PLANKS,
  'oak_button',
  ...DOOR_WOODS.filter((w) => w !== 'oak')
    .flatMap((w) => [`${w}_button`, `${w}_pressure_plate`, `${w}_door`, `${w}_trapdoor`, `${w}_fence_gate`]),
  'iron_door', 'iron_trapdoor', 'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate',
  'note_block', 'lightning_rod',
];
const SENSOR_BLOCKS = [
  'copper_block', 'target', 'daylight_detector', 'trapped_chest', 'copper_bulb',
  'sculk_sensor', 'calibrated_sculk_sensor', 'tripwire_hook', 'tripwire',
];
const SENSOR_ITEMS = SENSOR_BLOCKS.filter((n) => n !== 'tripwire');
const AUDIT_BLOCKS = [
  'bone_block', 'emerald_block', 'green_wool', 'lapis_block', 'light_gray_wool',
  'raw_copper_block', 'raw_gold_block', 'raw_iron_block', 'red_mushroom', 'brown_mushroom',
  'red_wool', 'white_stained_glass', 'yellow_stained_glass',
];
const AUDIT_ITEMS = [
  'brick', 'clay', 'gold_nugget', 'green_dye', 'iron_nugget', 'light_gray_dye', 'nether_brick',
  'red_dye', 'white_dye', 'yellow_dye',
];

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
  ...STRUCTURE_BLOCKS,
  ...WIRE_BLOCKS,
  ...IO_BLOCKS,
  ...SENSOR_BLOCKS,
  ...AUDIT_BLOCKS,
];

const TOOL_TIERS = ['wooden', 'stone', 'iron', 'diamond'];
const TOOL_KINDS = ['pickaxe', 'axe', 'shovel', 'sword', 'hoe'];
const ITEM_EXTRA = [
  'stick', 'coal', 'charcoal', 'oak_log', 'oak_planks', 'cobblestone', 'dirt',
  'crafting_table', 'furnace', 'torch', 'apple', 'bread', 'raw_iron', 'diamond', 'flint',
  'gravel', 'oak_sapling', 'wheat_seeds', 'raw_copper', 'lapis_lazuli', 'redstone',
  'porkchop', 'cooked_porkchop', 'beef', 'cooked_beef',
  'cooked_chicken', 'cooked_mutton', 'cooked_rabbit', 'cooked_cod', 'cooked_salmon',
  'baked_potato', 'rotten_flesh', 'carrot', 'potato', 'spider_eye', 'iron_ingot', 'bone',
  'arrow', 'tipped_arrow', 'gunpowder', 'string', 'slime_ball', 'ender_pearl',
  'phantom_membrane', 'glowstone_dust', 'sugar', 'glass_bottle', 'copper_ingot', 'wheat',
  'beetroot', 'leather', 'feather', 'rabbit_hide', 'rabbit_foot', 'mutton', 'bamboo',
  'golden_apple', 'golden_carrot', 'cod', 'salmon', 'pufferfish', 'tropical_fish', 'ink_sac',
  'bone_meal', 'seagrass', 'chest', 'oak_slab', 'oak_stairs', 'oak_fence', 'oak_door',
  'oak_trapdoor', 'ladder', 'sand', 'tnt', 'glass', 'ice', 'cactus', 'powder_snow',
  'flint_and_steel', 'bucket', 'water_bucket', 'lava_bucket',
  'white_wool', 'chicken', 'rabbit', 'milk_bucket', 'black_dye', 'saddle', 'shears',
  'sweet_berries', 'bowl', 'mushroom_stew', 'egg', 'armadillo_scute', 'turtle_scute', 'brush',
  'bow', 'trident', 'crossbow',
  'splash_potion',
  'stone', 'coal_ore', 'iron_ore', 'copper_ore', 'gold_ore', 'diamond_ore',
  'redstone_ore', 'lapis_ore', 'emerald_ore', 'nether_quartz_ore',
  'grass_block', 'oak_leaves', 'glowstone',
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
  'raw_gold', 'gold_ingot', 'emerald', 'quartz', 'clay_ball', 'snowball', 'deepslate',
  'birch_log', 'spruce_log', 'jungle_log', 'acacia_log', 'dark_oak_log',
  'dandelion', 'poppy', 'blue_orchid', 'allium', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley',
  'sandstone', 'mossy_cobblestone', 'coal_block', 'iron_block', 'gold_block', 'diamond_block', 'red_sand',
  'redstone_block', 'redstone_lamp', 'lever', 'piston', 'sticky_piston', 'slime_block', 'honey_block',
  'rail', 'powered_rail', 'detector_rail',
  'netherrack', 'soul_sand', 'nether_bricks', 'end_stone', 'dragon_egg',
  'repeater', 'comparator', 'observer', 'stone_button', 'stone_pressure_plate', 'activator_rail',
  'soul_soil', ...MINECART_ITEMS, 'ender_eye', 'elytra', 'firework_rocket', 'end_crystal',
  'wither_skeleton_skull', 'amethyst_shard', 'writable_book', 'written_book',
  ...IO_BLOCKS,
  ...SENSOR_ITEMS,
  ...STRUCTURE_BLOCK_ITEMS,
  ...AUDIT_BLOCKS,
  ...AUDIT_ITEMS,
];
const ITEM_ICON_ALIAS = {
  tipped_arrow: 'item/tipped_arrow_base',
  oak_slab: 'block/oak_planks',
  oak_stairs: 'block/oak_planks',
  oak_fence: 'block/oak_planks',
  crossbow: 'item/crossbow_standby',
  sticky_piston: 'block/piston_top_sticky',
  barrel: 'block/barrel_side',
  blast_furnace: 'block/blast_furnace_front',
  cartography_table: 'block/cartography_table_top',
  composter: 'block/composter_top',
  dark_oak_fence: 'block/dark_oak_planks',
  fletching_table: 'block/fletching_table_top',
  hay_block: 'block/hay_block_side',
  lectern: 'block/lectern_top',
  loom: 'block/loom_front',
  magma_block: 'block/magma',
  oak_fence_gate: 'block/oak_planks',
  oak_pressure_plate: 'block/oak_planks',
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').flatMap((w) => [
    [`${w}_button`, `block/${w}_planks`], [`${w}_pressure_plate`, `block/${w}_planks`],
    [`${w}_fence_gate`, `block/${w}_planks`],
  ])),
  oak_button: 'block/oak_planks',
  light_weighted_pressure_plate: 'block/gold_block',
  heavy_weighted_pressure_plate: 'block/iron_block',
  pumpkin: 'block/pumpkin_side',
  smithing_table: 'block/smithing_table_top',
  smoker: 'block/smoker_front',
  stonecutter: 'block/stonecutter_side',
  stripped_oak_wood: 'block/stripped_oak_log',
  tall_grass: 'block/tall_grass_bottom',
  stone_button: 'block/stone',
  stone_pressure_plate: 'block/stone',
  target: 'block/target_side',
  daylight_detector: 'block/daylight_detector_top',
  sculk_sensor: 'block/sculk_sensor_top',
  calibrated_sculk_sensor: 'block/calibrated_sculk_sensor_top',
  copper_bulb: 'block/copper_bulb',
  tripwire_hook: 'block/tripwire_hook',
  ...Object.fromEntries(SLAB_BLOCKS.map((n) => [n, `block/${n.replace(/_slab$/, '')}`])),
  ...Object.fromEntries(STAIR_BLOCKS.map((n) => [n, `block/${n.replace(/_stairs$/, '')}`])),
  ...Object.fromEntries(WALL_BLOCKS.map((n) => [n, `block/${n.replace(/_wall$/, '')}`])),
  ...Object.fromEntries(PANE_BLOCKS.map((n) => [n, `block/${n.replace(/_pane$/, '')}`])),
  ...Object.fromEntries([...CARPET_BLOCKS, ...BED_BLOCKS].map((n) => [n, `block/${WOOL_OF[n]}_wool`])),
  dark_oak_slab: 'block/dark_oak_planks', dark_oak_stairs: 'block/dark_oak_planks',
  spruce_slab: 'block/spruce_planks', spruce_stairs: 'block/spruce_planks',
  stone_brick_slab: 'block/stone_bricks', stone_brick_stairs: 'block/stone_bricks',
  stone_brick_wall: 'block/stone_bricks',
};
const GENERATED_ITEM_ICONS = new Set([
  'chest', 'white_wool', 'bee_nest', 'beehive', 'turtle_egg',
  'creaking_heart', 'mycelium', 'pale_oak_log', 'pale_oak_leaves',
  'wither_skeleton_skull', 'shield', 'trapped_chest',
]);
const ITEM_OVERRIDES = {
  ...Object.fromEntries(['white_wool', 'green_wool', 'light_gray_wool', 'red_wool']
    .map((n) => [n, {tags: ['minecraft:wool']}])),
  stick: {tags: ['handheld']},
  shears: {tool: {type: 'shears', tier: 0, speed: 1.5, attack_damage: 1}, durability: 238},
  bow: {tool: {type: 'bow', ammo_tag: 'minecraft:arrows', projectile: 'minecraft:arrow'}, durability: 384},
  trident: {tool: {type: 'trident', attack_damage: 9, attack_speed: 1.1}, durability: 250},
  crossbow: {tool: {type: 'crossbow'}, durability: 465},
  shield: {tool: {type: 'shield'}, durability: 336, tags: ['shield']},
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
  wheat: {place_block: ''},
  wheat_seeds: {place_block: 'minecraft:wheat'},
  redstone: {place_block: 'minecraft:redstone_wire'},
  string: {place_block: 'minecraft:tripwire'},
  elytra: {tool: {type: 'armor', slot: 'chestplate'}, durability: 432},
};
const BOX_RENDER = new Set(['chest', 'trapped_chest']);
const ITEM_SUBSET = [
  ...TOOL_TIERS.flatMap((t) => TOOL_KINDS.map((k) => `${t}_${k}`)), ...ITEM_EXTRA,
];
const ITEMS_SYNTHETIC = {
  chest: {name: 'chest', displayName: 'Chest', stackSize: 64},
  powder_snow: {name: 'powder_snow', displayName: 'Powder Snow', stackSize: 64},
};
const TIER_OF = {wooden: 'wood', stone: 'stone', iron: 'iron', diamond: 'diamond'};

const CROSS_FLOOR = new Set([
  'torch', 'oak_sapling', 'short_grass', 'dead_bush', 'dandelion', 'poppy',
  'blue_orchid', 'allium', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley',
  'bamboo', 'turtle_egg', 'red_mushroom', 'brown_mushroom',
  'tall_grass', 'wheat', 'potted_cactus', 'potted_dandelion', 'redstone_torch',
]);
const POWER_LEVELS = Array.from({length: 16}, (_, i) => i);
const WIRE_SIDES = ['side', 'none', 'up'];
const WIRE_DIRS = ['north', 'south', 'east', 'west'];
const PROPERTIES = {
  ...Object.fromEntries(SLAB_BLOCKS.map((n) => [n, {type: ['bottom', 'top', 'double']}])),
  ...Object.fromEntries(STAIR_BLOCKS.map((n) => [n, {facing: FACING4, half: ['bottom', 'top']}])),
  ...Object.fromEntries([...WALL_BLOCKS, 'iron_bars'].map((n) => [n, {type: ['post', 'x', 'z', 'cross']}])),
  ...Object.fromEntries(PANE_BLOCKS.map((n) => [n, {axis: ['x', 'z']}])),
  ...Object.fromEntries(BED_BLOCKS.map((n) => [n, {facing: FACING4, half: ['foot', 'head']}])),
  ...Object.fromEntries([
    'carved_pumpkin', 'fletching_table', 'lectern', 'loom', 'smithing_table', 'stonecutter',
    'oak_wall_sign', 'white_wall_banner',
  ].map((n) => [n, {facing: FACING4}])),
  blast_furnace: {facing: FACING4, lit: [false, true]},
  smoker: {facing: FACING4, lit: [false, true]},
  bell: {attach: ['floor', 'ceiling']},
  hay_block: {axis: ['x', 'y', 'z']},
  stripped_oak_log: {axis: ['x', 'y', 'z']},
  stripped_oak_wood: {axis: ['x', 'y', 'z']},
  oak_fence_gate: {facing: FACING4, open: [false, true]},
  tall_grass: {half: ['lower', 'upper']},
  farmland: {moisture: [0, 1, 2, 3, 4, 5, 6, 7]},
  wheat: {age: [0, 1, 2, 3, 4, 5, 6, 7]},
  redstone_torch: {lit: [true, false]},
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
  ladder: {facing: ['north', 'south', 'west', 'east']},
  bee_nest: {honey_level: [0, 1, 2, 3, 4, 5]},
  beehive: {honey_level: [0, 1, 2, 3, 4, 5]},
  water_cauldron: {level: [1, 2, 3]},
  turtle_egg: {hatch: [0, 1, 2], eggs: [1, 2, 3, 4]},
  creaking_heart: {active: ['false', 'true']},
  anvil: {facing: ['north', 'south', 'west', 'east']},
  grindstone: {facing: ['north', 'south', 'west', 'east']},
  nether_portal: {axis: ['x', 'z']},
  end_portal_frame: {eye: [false, true]},
  redstone_ore: {lit: [false, true]},
  redstone_wire: {power: POWER_LEVELS, ...Object.fromEntries(WIRE_DIRS.map((d) => [d, WIRE_SIDES]))},
  repeater: {facing: FACING4, delay: [1, 2, 3, 4], locked: [false, true], powered: [false, true]},
  comparator: {facing: FACING4, delay: [1, 2, 3, 4], locked: [false, true], powered: [false, true],
    mode: ['compare', 'subtract']},
  observer: {facing: ['north', 'east', 'south', 'west', 'up', 'down'], powered: [false, true]},
  stone_button: {facing: FACING4, powered: [false, true]},
  stone_pressure_plate: {powered: [false, true]},
  piston_head: {facing: FACING4, type: ['normal', 'sticky']},
  wither_skeleton_skull: {facing: FACING4},
  ...Object.fromEntries(RAIL_BLOCKS.map((n) => [n,
    n === 'rail' ? {shape: RAIL_SHAPES} : {shape: RAIL_STRAIGHT, powered: [false, true]}])),
  ...Object.fromEntries([...DOOR_WOODS, 'iron'].map((w) => [`${w}_door`,
    {facing: ['north', 'south', 'west', 'east'], open: [false, true], hinge: ['left', 'right'],
      half: ['lower', 'upper']}])),
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_trapdoor`,
    {facing: ['north', 'south', 'west', 'east'], half: ['bottom', 'top'], open: [false, true]}])),
  iron_trapdoor: {facing: ['north', 'south', 'west', 'east'], half: ['bottom', 'top'], open: [false, true]},
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_fence_gate`, {facing: FACING4, open: [false, true]}])),
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_button`, {facing: FACING4, powered: [false, true]}])),
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_pressure_plate`, {powered: [false, true]}])),
  light_weighted_pressure_plate: {power: POWER_LEVELS},
  heavy_weighted_pressure_plate: {power: POWER_LEVELS},
  note_block: {powered: [false, true]},
  lightning_rod: {facing: ['up', 'down', 'north', 'south', 'west', 'east'], powered: [false, true]},
  lectern: {facing: FACING4, has_book: [false, true], powered: [false, true]},
  target: {power: POWER_LEVELS},
  daylight_detector: {inverted: [false, true]},
  copper_bulb: {lit: [false, true], powered: [false, true]},
  sculk_sensor: {sculk_sensor_phase: ['inactive', 'active', 'cooldown'], power: POWER_LEVELS},
  calibrated_sculk_sensor: {facing: FACING4, sculk_sensor_phase: ['inactive', 'active', 'cooldown'],
    power: POWER_LEVELS},
  tripwire_hook: {attached: [false, true], facing: FACING4, powered: [false, true]},
  tripwire: {attached: [false, true], disarmed: [false, true], powered: [false, true],
    north: [false, true], east: [false, true], south: [false, true], west: [false, true]},
};
const TINT = new Set([
  'grass_block', 'oak_leaves', 'birch_leaves', 'spruce_leaves', 'jungle_leaves',
  'acacia_leaves', 'dark_oak_leaves', 'tall_grass', 'vine',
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
  nether_portal: ['minecraft:nether_portal'],
  end_portal: ['minecraft:end_portal'],
  end_portal_frame: ['minecraft:end_portal_frame'],
  redstone_wire: ['minecraft:redstone_wire'],
  repeater: ['minecraft:redstone_repeater'],
  comparator: ['minecraft:redstone_comparator'],
  observer: ['minecraft:redstone_observer'],
  stone_button: ['minecraft:redstone_button'],
  stone_pressure_plate: ['minecraft:redstone_plate'],
  oak_pressure_plate: ['minecraft:redstone_plate'],
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_button`, ['minecraft:redstone_button']])),
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak')
    .map((w) => [`${w}_pressure_plate`, ['minecraft:redstone_plate']])),
  light_weighted_pressure_plate: ['minecraft:redstone_plate'],
  heavy_weighted_pressure_plate: ['minecraft:redstone_plate'],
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
  ...Object.fromEntries(SLAB_BLOCKS.map((n) => [n, {render_kind: 'custom', hitbox: 'slab', light_opacity: 0}])),
  ...Object.fromEntries(STAIR_BLOCKS.map((n) => [n, {render_kind: 'custom', hitbox: 'stairs', light_opacity: 0}])),
  ...Object.fromEntries(WALL_BLOCKS.map((n) => [n, {render_kind: 'custom', hitbox: 'wall', light_opacity: 0}])),
  ...Object.fromEntries(PANE_BLOCKS.map((n) => [n, {render_kind: 'custom', hitbox: 'pane', light_opacity: 0}])),
  ...Object.fromEntries(CARPET_BLOCKS.map((n) => [n, {render_kind: 'custom', hitbox: 'carpet',
    light_opacity: 0, support: 'floor'}])),
  ...Object.fromEntries(BED_BLOCKS.map((n) => [n, {render_kind: 'custom', hitbox: 'bed',
    light_opacity: 0, support: 'floor'}])),
  barrel: {inventory_size: 27, screen: 'chest'},
  bell: {render_kind: 'custom', hitbox: 'bell', light_opacity: 0},
  blast_furnace: {inventory_size: 3, screen: 'furnace', light_emission_lit: 13},
  smoker: {inventory_size: 3, screen: 'furnace', light_emission_lit: 13},
  cobweb: {render_kind: 'cross', hitbox: 'none', support: 'none', light_opacity: 0},
  composter: {render_kind: 'custom', hitbox: 'composter', light_opacity: 0},
  dark_oak_fence: {render_kind: 'custom', hitbox: 'fence', light_opacity: 0},
  dirt_path: {render_kind: 'custom', hitbox: 'path', light_opacity: 0},
  farmland: {render_kind: 'custom', hitbox: 'path', light_opacity: 0},
  iron_bars: {render_kind: 'custom', hitbox: 'bars', light_opacity: 0},
  lectern: {render_kind: 'custom', hitbox: 'lectern', light_opacity: 0},
  stonecutter: {hitbox: 'full'},
  oak_fence_gate: {render_kind: 'custom', hitbox: 'gate', light_opacity: 0},
  oak_pressure_plate: {render_kind: 'custom', hitbox: 'plate', light_opacity: 0, support: 'floor'},
  oak_wall_sign: {render_kind: 'custom', hitbox: 'sign', light_opacity: 0, support: 'side_facing'},
  white_wall_banner: {render_kind: 'custom', hitbox: 'banner', light_opacity: 0, support: 'side_facing'},
  potted_cactus: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0},
  potted_dandelion: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0},
  redstone_torch: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0,
    light_emission: 0, light_emission_lit: 7},
  tall_grass: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0},
  vine: {render_kind: 'cross', hitbox: 'none', support: 'none', light_opacity: 0},
  water_cauldron: {render_kind: 'custom', hitbox: 'cauldron', light_opacity: 0},
  wheat: {render_kind: 'cross', hitbox: 'none', support: 'floor', light_opacity: 0},
  nether_portal: {render_kind: 'custom', hitbox: 'decal:portal', light_opacity: 0},
  end_portal: {render_kind: 'custom', hitbox: 'decal:end_portal', light_opacity: 0},
  redstone_wire: {render_kind: 'custom', hitbox: 'decal:wire', support: 'floor', light_opacity: 0},
  redstone_ore: {light_emission_lit: 9},
  repeater: {render_kind: 'custom', hitbox: 'plate', support: 'floor', light_opacity: 0},
  comparator: {render_kind: 'custom', hitbox: 'plate', support: 'floor', light_opacity: 0},
  stone_button: {render_kind: 'custom', hitbox: 'button', support: 'side_facing', light_opacity: 0},
  stone_pressure_plate: {render_kind: 'custom', hitbox: 'plate', support: 'floor', light_opacity: 0},
  lever: {render_kind: 'custom', hitbox: 'decal:lever', support: 'floor', light_opacity: 0},
  piston_head: {render_kind: 'custom', hitbox: 'piston_head', light_opacity: 0},
  wither_skeleton_skull: {render_kind: 'custom', hitbox: 'skull', support: 'floor', light_opacity: 0},
  ...Object.fromEntries([...DOOR_WOODS.filter((w) => w !== 'oak'), 'iron'].map((w) => [`${w}_door`,
    {render_kind: 'custom', hitbox: 'door', support: 'floor', light_opacity: 0}])),
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_trapdoor`,
    {render_kind: 'custom', hitbox: 'trapdoor', light_opacity: 0}])),
  iron_trapdoor: {render_kind: 'custom', hitbox: 'trapdoor', light_opacity: 0},
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_fence_gate`,
    {render_kind: 'custom', hitbox: 'gate', light_opacity: 0}])),
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_button`,
    {render_kind: 'custom', hitbox: 'button', support: 'side_facing', light_opacity: 0}])),
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_pressure_plate`,
    {render_kind: 'custom', hitbox: 'plate', support: 'floor', light_opacity: 0}])),
  light_weighted_pressure_plate: {render_kind: 'custom', hitbox: 'plate', support: 'floor', light_opacity: 0},
  heavy_weighted_pressure_plate: {render_kind: 'custom', hitbox: 'plate', support: 'floor', light_opacity: 0},
  lightning_rod: {render_kind: 'custom', hitbox: 'rod', support: 'side_facing', light_opacity: 0},
  target: {light_opacity: 15},
  daylight_detector: {render_kind: 'custom', hitbox: 'daylight', support: 'floor', light_opacity: 0},
  trapped_chest: {inventory_size: 27, screen: 'chest', render_kind: 'box', hitbox: 'chest'},
  copper_bulb: {light_emission_lit: 15},
  sculk_sensor: {render_kind: 'custom', hitbox: 'sensor', support: 'floor', light_opacity: 0},
  calibrated_sculk_sensor: {render_kind: 'custom', hitbox: 'sensor', support: 'floor', light_opacity: 0},
  tripwire_hook: {render_kind: 'custom', hitbox: 'tripwire_hook', support: 'side_facing', light_opacity: 0},
  tripwire: {render_kind: 'custom', hitbox: 'decal:tripwire', support: 'floor', light_opacity: 0},
  ...Object.fromEntries(RAIL_BLOCKS.map((n) => [n,
    {render_kind: 'custom', hitbox: 'decal:rail', support: 'floor', light_opacity: 0}])),
};

const FOOD = {
  bread: [5, 6], apple: [4, 2.4], porkchop: [3, 1.8], beef: [3, 1.8], cooked_porkchop: [8, 12.8], cooked_beef: [8, 12.8],
  cooked_chicken: [6, 7.2], cooked_mutton: [6, 9.6], cooked_rabbit: [5, 6], cooked_cod: [5, 6],
  cooked_salmon: [6, 9.6], baked_potato: [5, 6], rotten_flesh: [4, 0.8], carrot: [3, 3.6],
  potato: [1, 0.6], spider_eye: [2, 3.2],
  chicken: [2, 1.2], rabbit: [3, 1.8], sweet_berries: [2, 0.4], mushroom_stew: [6, 7.2],
  honey_bottle: [6, 1.2], cod: [2, 0.4], salmon: [2, 0.4], pufferfish: [1, 0.2],
  tropical_fish: [1, 0.2], golden_apple: [4, 9.6], golden_carrot: [6, 14.4],
  beetroot: [1, 1.2], mutton: [2, 1.2],
};

const SOUND_GROUPS = ['stone', 'deepslate', 'nether', 'wood', 'bamboo', 'grass', 'gravel', 'sand', 'snow',
  'glass', 'metal', 'anvil', 'slime', 'honey', 'wool'];
const SOUND_OVERRIDE = {
  dirt: 'gravel', grass_block: 'grass', sand: 'sand', red_sand: 'sand', gravel: 'gravel', glass: 'glass',
  snow_block: 'snow', powder_snow: 'snow', clay: 'gravel', water: 'stone', lava: 'stone', ice: 'glass',
  soul_sand: 'sand', mycelium: 'grass', podzol: 'grass',
  oak_leaves: 'grass', birch_leaves: 'grass', spruce_leaves: 'grass', jungle_leaves: 'grass',
  acacia_leaves: 'grass', dark_oak_leaves: 'grass', pale_oak_leaves: 'grass',
  torch: 'wood', oak_sapling: 'grass', short_grass: 'grass', dead_bush: 'grass',
  dandelion: 'grass', poppy: 'grass', blue_orchid: 'grass', allium: 'grass', oxeye_daisy: 'grass',
  cornflower: 'grass', lily_of_the_valley: 'grass',
  tnt: 'grass', fire: 'wool', cactus: 'wool',
  iron_block: 'metal', gold_block: 'metal', diamond_block: 'metal', redstone_block: 'metal',
  rail: 'metal', powered_rail: 'metal', detector_rail: 'metal',
  hopper: 'metal', dispenser: 'metal', dropper: 'metal', brewing_stand: 'metal',
  anvil: 'anvil', grindstone: 'stone', enchanting_table: 'stone',
  slime_block: 'slime', honey_block: 'honey',
  bamboo: 'bamboo', bee_nest: 'grass', beehive: 'wood', creaking_heart: 'wood', pale_oak_log: 'wood',
  glowstone: 'glass', redstone_lamp: 'glass',
  deepslate: 'deepslate', netherrack: 'nether', nether_quartz_ore: 'nether', nether_bricks: 'stone',
  end_stone: 'stone', end_portal_frame: 'stone', dragon_egg: 'stone', turtle_egg: 'sand',
  bell: 'anvil', hay_block: 'grass', farmland: 'gravel', dirt_path: 'grass', cobweb: 'wool',
  vine: 'grass', tall_grass: 'grass', wheat: 'grass', iron_bars: 'metal', glass_pane: 'glass',
  white_stained_glass_pane: 'glass', yellow_stained_glass_pane: 'glass', composter: 'wood',
  lectern: 'wood', stonecutter: 'stone', magma_block: 'stone', carved_pumpkin: 'wood',
  pumpkin: 'wood', stripped_oak_log: 'wood', stripped_oak_wood: 'wood',
  nether_portal: 'glass', end_portal: 'glass', soul_soil: 'sand',
  repeater: 'wood', comparator: 'wood', redstone_wire: 'stone', lever: 'wood',
  observer: 'stone', stone_button: 'stone', stone_pressure_plate: 'stone',
  activator_rail: 'metal', piston_head: 'stone', wither_skeleton_skull: 'stone',
  iron_door: 'metal', iron_trapdoor: 'metal', lightning_rod: 'metal', note_block: 'wood',
  light_weighted_pressure_plate: 'metal', heavy_weighted_pressure_plate: 'metal',
  copper_block: 'metal', copper_bulb: 'metal', trapped_chest: 'wood', tripwire_hook: 'wood',
  tripwire: 'stone', target: 'grass', daylight_detector: 'wood', sculk_sensor: 'stone',
  calibrated_sculk_sensor: 'stone',
  ...Object.fromEntries(NEW_PLANKS.map((n) => [n, 'wood'])),
  ...Object.fromEntries(DOOR_WOODS.flatMap((w) => [
    [`${w}_button`, 'wood'], [`${w}_pressure_plate`, 'wood'], [`${w}_trapdoor`, 'wood'],
  ])),
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_door`, 'wood'])),
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_fence_gate`, 'wood'])),
  ...Object.fromEntries([...CARPET_BLOCKS, ...BED_BLOCKS, 'white_wool', 'yellow_wool',
    'green_wool', 'light_gray_wool', 'red_wool'].map((n) => [n, 'wool'])),
  white_stained_glass: 'glass', yellow_stained_glass: 'glass',
  emerald_block: 'metal', lapis_block: 'metal', raw_copper_block: 'metal',
  raw_gold_block: 'metal', raw_iron_block: 'metal',
  red_mushroom: 'grass', brown_mushroom: 'grass',
  ...Object.fromEntries([...SLAB_BLOCKS, ...STAIR_BLOCKS].map((n) => [n,
    /^(cobblestone|mossy_cobblestone|smooth_stone|stone_brick|stone)/.test(n) ? 'stone' : 'wood'])),
  ...Object.fromEntries([...WALL_BLOCKS].map((n) => [n, 'stone'])),
  ...Object.fromEntries(['barrel', 'birch_planks', 'cartography_table', 'dark_oak_planks',
    'dark_oak_fence', 'fletching_table', 'loom', 'oak_fence_gate', 'oak_pressure_plate',
    'oak_wall_sign', 'smithing_table', 'white_wall_banner'].map((n) => [n, 'wood'])),
  ...Object.fromEntries(['bricks', 'chiseled_stone_bricks', 'cracked_stone_bricks',
    'mossy_stone_bricks', 'polished_andesite', 'smooth_stone', 'stone_bricks', 'terracotta',
    'white_terracotta', 'blast_furnace', 'smoker'].map((n) => [n, 'stone'])),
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

function isTallPng(buf) {
  return buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(20) > buf.readUInt32BE(16);
}

function cropFirstFrame(buf) {
  const w = buf.readUInt32BE(16);
  const img = decodePng(buf);
  return encodePng(w, w, img.rgba.slice(0, w * w * 4));
}

function syncIcon(icon, src) {
  const rel = icon.replace(/^res:\/\//, '');
  const dst = path.join(GODOT_DIR, ...rel.split('/'));
  if (!icon.endsWith('.png') || !fs.existsSync(src)) return 0;
  if (fs.existsSync(dst)) {
    const cur = fs.readFileSync(dst);
    if (!isTallPng(cur)) return 0;
    fs.writeFileSync(dst, cropFirstFrame(cur));
    return 1;
  }
  fs.mkdirSync(path.dirname(dst), {recursive: true});
  const srcBuf = fs.readFileSync(src);
  fs.writeFileSync(dst, isTallPng(srcBuf) ? cropFirstFrame(srcBuf) : srcBuf);
  return 1;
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
  const FOOD_CHECK = ['bread', 'apple', 'porkchop', 'beef', 'cooked_porkchop', 'cooked_beef',
    'cooked_chicken', 'spider_eye', 'golden_apple', 'golden_carrot', 'beetroot', 'mutton'];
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
    const baked = blockDefs[blockDefs.length - 1];
    if (!SOUND_GROUPS.includes(baked.sound_group)) {
      throw new Error(`${name} sound_group「${baked.sound_group}」不在 SOUND_GROUPS`);
    }
  }
  const itemsByName = new Map(items.map((i) => [i.name, i]));
  const itemDefs = [];
  let copied = 0;
  for (const name of ITEM_SUBSET) {
    const e = itemsByName.has(name) ? itemsByName.get(name) : ITEMS_SYNTHETIC[name];
    if (e === undefined) throw new Error(`items.json 缺 ${name}`);
    const toolM = /^(wooden|stone|iron|diamond)_(pickaxe|axe|shovel|sword|hoe)$/.exec(name);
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
      const raw = blockIconRaw(n);
      return raw === null ? null : `res://packs/vanilla/textures/block/${path.basename(raw)}`;
    };
    const blockIconRaw = (n) => {
      for (const cand of [n, `${n}_side`, `${n}_front`]) {
        const abs = path.join(RAW, 'textures', 'block', `${cand}.png`);
        if (fs.existsSync(abs)) return abs;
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
      copied += syncIcon(def.icon, iconSrc(name));
    } else if (GENERATED_ITEM_ICONS.has(name) && fs.existsSync(generatedIcon(name))) {
      def.icon = `res://packs/vanilla/textures/item/${name}.png`;
    } else if (def.place_block !== '') {
      def.icon = blockIcon(name);
      if (def.icon !== null) copied += syncIcon(def.icon, blockIconRaw(name));
    }
    itemDefs.push(def);
  }
  for (const extra of ['bow_pulling_0', 'bow_pulling_1', 'bow_pulling_2']) {
    const src = path.join(RAW, 'textures', 'item', `${extra}.png`);
    const dst = path.join(PACK, 'textures', 'item', `${extra}.png`);
    if (fs.existsSync(src) && !fs.existsSync(dst)) {
      fs.mkdirSync(path.dirname(dst), {recursive: true});
      const srcBuf = fs.readFileSync(src);
      fs.writeFileSync(dst, isTallPng(srcBuf) ? cropFirstFrame(srcBuf) : srcBuf);
      copied += 1;
    }
  }
  if (copied > 0) console.log(`icons: copied ${copied} missing texture files into packs/vanilla/textures`);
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
