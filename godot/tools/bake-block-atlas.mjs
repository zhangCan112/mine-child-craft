#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const JAR_CACHE = path.join(GODOT_DIR, '.cache', 'jar');
const TEX_JAR_ROOT = path.join(JAR_CACHE, 'assets', 'minecraft', 'textures');
const JAR_DEFAULT = 'E:\\mc-assets\\1.21.4\\client-1.21.4.jar';

const BLOCK_TEX = path.join(PACK, 'raw', 'textures', 'block');
const OUT_DIR = path.join(PACK, 'textures', 'atlas');
const PNG_OUT = path.join(OUT_DIR, 'block_atlas.png');
const JSON_OUT = path.join(OUT_DIR, 'block_atlas.json');
const sha1 = (b) => createHash('sha1').update(b).digest('hex');

const CELL_PX = 16;

const DOOR_WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'pale_oak'];
const NEW_PLANKS = ['spruce_planks', 'jungle_planks', 'acacia_planks', 'pale_oak_planks'];
const IO_BLOCKS = [
  ...NEW_PLANKS,
  ...DOOR_WOODS.flatMap((w) => [`${w}_button`, `${w}_pressure_plate`, `${w}_door`, `${w}_trapdoor`, `${w}_fence_gate`]),
  'iron_door', 'iron_trapdoor', 'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate',
  'note_block', 'lightning_rod',
];
const SENSOR_BLOCKS = [
  'copper_block', 'target', 'daylight_detector', 'trapped_chest', 'copper_bulb',
  'sculk_sensor', 'calibrated_sculk_sensor', 'tripwire_hook', 'tripwire',
];
const PART_SLOTS = {
  redstone_wire: ['dot', 'line0', 'line1'],
  sculk_sensor: ['tendril'],
  calibrated_sculk_sensor: ['tendril', 'amethyst'],
  tripwire_hook: ['hook'],
};

const FACES = {
  grass_block: {top: 'grass_block_top', side: 'grass_block_side', bottom: 'dirt'},
  oak_log: {top: 'oak_log_top', side: 'oak_log', bottom: 'oak_log_top'},
  crafting_table: {top: 'crafting_table_top', side: 'crafting_table_side', front: 'crafting_table_front', bottom: 'oak_planks'},
  furnace: {top: 'furnace_top', side: 'furnace_side', front: 'furnace_front', bottom: 'furnace_top'},
  sandstone: {top: 'sandstone_top', side: 'sandstone', bottom: 'sandstone_bottom'},
  tnt: {top: 'tnt_top', side: 'tnt_side', bottom: 'tnt_bottom'},
  water: {top: 'water_still', side: 'water_still', bottom: 'water_still'},
  lava: {top: 'lava_still', side: 'lava_still', bottom: 'lava_still'},
  snow_block: {top: 'snow', side: 'snow', bottom: 'snow'},
  bookshelf: {top: 'oak_planks', side: 'bookshelf', bottom: 'oak_planks'},
  deepslate: {top: 'deepslate_top', side: 'deepslate', bottom: 'deepslate_top'},
  podzol: {top: 'podzol_top', side: 'podzol_side', bottom: 'dirt'},
  birch_log: {top: 'birch_log_top', side: 'birch_log', bottom: 'birch_log_top'},
  spruce_log: {top: 'spruce_log_top', side: 'spruce_log', bottom: 'spruce_log_top'},
  jungle_log: {top: 'jungle_log_top', side: 'jungle_log', bottom: 'jungle_log_top'},
  acacia_log: {top: 'acacia_log_top', side: 'acacia_log', bottom: 'acacia_log_top'},
  dark_oak_log: {top: 'dark_oak_log_top', side: 'dark_oak_log', bottom: 'dark_oak_log_top'},
  chest: {top: 'chest_top', side: 'chest_side', bottom: 'chest_bottom', front: 'chest_front'},
  oak_slab: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_stairs: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_fence: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_door: {top: 'oak_door_top', side: 'oak_door_top', bottom: 'oak_door_bottom', front: 'oak_door_top'},
  fire: {cross: 'fire_0'},
  cactus: {top: 'cactus_top', side: 'cactus_side', bottom: 'cactus_bottom'},
  piston: {top: 'piston_top', side: 'piston_side', bottom: 'piston_bottom'},
  sticky_piston: {top: 'piston_top_sticky', side: 'piston_side', bottom: 'piston_bottom'},
  honey_block: {top: 'honey_block_top', side: 'honey_block_side', bottom: 'honey_block_bottom'},
  hopper: {top: 'hopper_top', side: 'hopper_outside', bottom: 'hopper_inside'},
  dispenser: {top: 'furnace_top', side: 'furnace_side', front: 'dispenser_front', bottom: 'furnace_top'},
  dropper: {top: 'furnace_top', side: 'furnace_side', front: 'dropper_front', bottom: 'furnace_top'},
  end_portal_frame: {top: 'end_portal_frame_top', side: 'end_portal_frame_side', bottom: 'end_stone'},
  bee_nest: {top: 'bee_nest_top', side: 'bee_nest_side', front: 'bee_nest_front', bottom: 'bee_nest_bottom'},
  beehive: {top: 'beehive_end', side: 'beehive_side', front: 'beehive_front', bottom: 'beehive_end'},
  bamboo: {cross: 'bamboo_stalk'},
  turtle_egg: {cross: 'turtle_egg'},
  creaking_heart: {top: 'creaking_heart_top', side: 'creaking_heart', bottom: 'creaking_heart_top'},
  mycelium: {top: 'mycelium_top', side: 'mycelium_side', bottom: 'dirt'},
  pale_oak_log: {top: 'pale_oak_log_top', side: 'pale_oak_log', bottom: 'pale_oak_log_top'},
  pale_oak_leaves: {top: 'pale_oak_leaves', side: 'pale_oak_leaves', bottom: 'pale_oak_leaves'},
  enchanting_table: {top: 'enchanting_table_top', side: 'enchanting_table_side', bottom: 'enchanting_table_bottom'},
  anvil: {top: 'anvil_top', side: 'anvil', bottom: 'anvil'},
  grindstone: {top: 'grindstone_round', side: 'grindstone_side', bottom: 'grindstone_pivot'},
  brewing_stand: {top: 'brewing_stand_base', side: 'brewing_stand', bottom: 'brewing_stand_base'},
  barrel: {top: 'barrel_top', side: 'barrel_side', bottom: 'barrel_bottom'},
  bell: {top: 'bell_top', side: 'bell_side', bottom: 'bell_bottom'},
  blast_furnace: {top: 'blast_furnace_top', side: 'blast_furnace_side', front: 'blast_furnace_front', bottom: 'blast_furnace_top'},
  cartography_table: {top: 'cartography_table_top', side: 'cartography_table_side1', front: 'cartography_table_side2', bottom: 'dark_oak_planks'},
  carved_pumpkin: {top: 'pumpkin_top', side: 'pumpkin_side', front: 'carved_pumpkin', bottom: 'pumpkin_top'},
  magma_block: {top: 'magma', side: 'magma', bottom: 'magma'},
  cobblestone_slab: {top: 'cobblestone', side: 'cobblestone', bottom: 'cobblestone'},
  dark_oak_slab: {top: 'dark_oak_planks', side: 'dark_oak_planks', bottom: 'dark_oak_planks'},
  mossy_cobblestone_slab: {top: 'mossy_cobblestone', side: 'mossy_cobblestone', bottom: 'mossy_cobblestone'},
  smooth_stone_slab: {top: 'smooth_stone', side: 'smooth_stone_slab_side', bottom: 'smooth_stone'},
  spruce_slab: {top: 'spruce_planks', side: 'spruce_planks', bottom: 'spruce_planks'},
  stone_brick_slab: {top: 'stone_bricks', side: 'stone_bricks', bottom: 'stone_bricks'},
  stone_slab: {top: 'stone', side: 'stone', bottom: 'stone'},
  cobblestone_stairs: {top: 'cobblestone', side: 'cobblestone', bottom: 'cobblestone'},
  dark_oak_stairs: {top: 'dark_oak_planks', side: 'dark_oak_planks', bottom: 'dark_oak_planks'},
  mossy_cobblestone_stairs: {top: 'mossy_cobblestone', side: 'mossy_cobblestone', bottom: 'mossy_cobblestone'},
  spruce_stairs: {top: 'spruce_planks', side: 'spruce_planks', bottom: 'spruce_planks'},
  stone_brick_stairs: {top: 'stone_bricks', side: 'stone_bricks', bottom: 'stone_bricks'},
  cobblestone_wall: {top: 'cobblestone', side: 'cobblestone', bottom: 'cobblestone'},
  mossy_cobblestone_wall: {top: 'mossy_cobblestone', side: 'mossy_cobblestone', bottom: 'mossy_cobblestone'},
  stone_brick_wall: {top: 'stone_bricks', side: 'stone_bricks', bottom: 'stone_bricks'},
  dark_oak_fence: {top: 'dark_oak_planks', side: 'dark_oak_planks', bottom: 'dark_oak_planks'},
  dirt_path: {top: 'dirt_path_top', side: 'dirt_path_side', bottom: 'dirt'},
  farmland: {top: 'farmland_moist', side: 'dirt', bottom: 'dirt'},
  fletching_table: {top: 'fletching_table_top', side: 'fletching_table_side', front: 'fletching_table_front', bottom: 'birch_planks'},
  glass_pane: {top: 'glass', side: 'glass', bottom: 'glass'},
  white_stained_glass_pane: {top: 'white_stained_glass', side: 'white_stained_glass', bottom: 'white_stained_glass'},
  yellow_stained_glass_pane: {top: 'yellow_stained_glass', side: 'yellow_stained_glass', bottom: 'yellow_stained_glass'},
  green_carpet: {top: 'green_wool', side: 'green_wool', bottom: 'green_wool'},
  light_gray_carpet: {top: 'light_gray_wool', side: 'light_gray_wool', bottom: 'light_gray_wool'},
  red_carpet: {top: 'red_wool', side: 'red_wool', bottom: 'red_wool'},
  white_carpet: {top: 'white_wool', side: 'white_wool', bottom: 'white_wool'},
  yellow_carpet: {top: 'yellow_wool', side: 'yellow_wool', bottom: 'yellow_wool'},
  hay_block: {top: 'hay_block_top', side: 'hay_block_side', bottom: 'hay_block_top'},
  lectern: {top: 'lectern_top', side: 'lectern_sides', front: 'lectern_front', bottom: 'lectern_base'},
  loom: {top: 'loom_top', side: 'loom_side', front: 'loom_front', bottom: 'loom_bottom'},
  oak_fence_gate: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_pressure_plate: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  oak_wall_sign: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks'},
  white_wall_banner: {top: 'white_wool', side: 'white_wool', bottom: 'white_wool'},
  pumpkin: {top: 'pumpkin_top', side: 'pumpkin_side', bottom: 'pumpkin_top'},
  smithing_table: {top: 'smithing_table_top', side: 'smithing_table_side', front: 'smithing_table_front', bottom: 'smithing_table_bottom'},
  smoker: {top: 'smoker_top', side: 'smoker_side', front: 'smoker_front', bottom: 'smoker_bottom'},
  stonecutter: {top: 'stonecutter_top', side: 'stonecutter_side', front: 'stonecutter_saw', bottom: 'stonecutter_bottom'},
  stripped_oak_log: {top: 'stripped_oak_log_top', side: 'stripped_oak_log', bottom: 'stripped_oak_log_top'},
  stripped_oak_wood: {top: 'stripped_oak_log_top', side: 'stripped_oak_log', bottom: 'stripped_oak_log_top'},
  bone_block: {top: 'bone_block_top', side: 'bone_block_side', bottom: 'bone_block_top'},
  water_cauldron: {top: 'cauldron_inner', side: 'cauldron_side', bottom: 'cauldron_bottom'},
  red_bed: {top: 'bed_red_top', side: 'bed_red_side', front: 'bed_red_side', bottom: 'oak_planks'},
  white_bed: {top: 'bed_white_top', side: 'bed_white_side', front: 'bed_white_side', bottom: 'oak_planks'},
  yellow_bed: {top: 'bed_yellow_top', side: 'bed_yellow_side', front: 'bed_yellow_side', bottom: 'oak_planks'},
  potted_cactus: {cross: 'potted_cactus'},
  potted_dandelion: {cross: 'potted_dandelion'},
  composter: {top: 'composter_top', side: 'composter_side', bottom: 'composter_bottom'},
  tall_grass: {cross: 'tall_grass_bottom'},
  wheat: {cross: 'wheat_stage7'},
  redstone_wire: {top: 'redstone_dust_dot_0', side: 'redstone_dust_dot_0', bottom: 'redstone_dust_dot_0'},
  repeater: {top: 'repeater', side: 'smooth_stone_slab_side', bottom: 'smooth_stone'},
  comparator: {top: 'comparator', side: 'smooth_stone_slab_side', bottom: 'smooth_stone'},
  observer: {top: 'observer_top', side: 'observer_side', bottom: 'observer_side', front: 'observer_back'},
  stone_button: {top: 'stone', side: 'stone', bottom: 'stone'},
  stone_pressure_plate: {top: 'stone', side: 'stone', bottom: 'stone'},
  piston_head: {top: 'piston_side', side: 'piston_side', bottom: 'piston_side', front: 'piston_top'},
  wither_skeleton_skull: {top: 'wither_skeleton_skull_top', side: 'wither_skeleton_skull_side',
    bottom: 'wither_skeleton_skull_bottom', front: 'wither_skeleton_skull'},
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_door`,
    {top: `${w}_door_top`, side: `${w}_door_top`, bottom: `${w}_door_bottom`, front: `${w}_door_top`}])),
  iron_door: {top: 'iron_door_top', side: 'iron_door_top', bottom: 'iron_door_bottom', front: 'iron_door_top'},
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').map((w) => [`${w}_trapdoor`,
    {top: `${w}_trapdoor`, side: `${w}_trapdoor`, bottom: `${w}_trapdoor`}])),
  iron_trapdoor: {top: 'iron_trapdoor', side: 'iron_trapdoor', bottom: 'iron_trapdoor'},
  ...Object.fromEntries(DOOR_WOODS.filter((w) => w !== 'oak').flatMap((w) => [
    [`${w}_fence_gate`, {top: `${w}_planks`, side: `${w}_planks`, bottom: `${w}_planks`}],
    [`${w}_pressure_plate`, {top: `${w}_planks`, side: `${w}_planks`, bottom: `${w}_planks`}],
  ])),
  ...Object.fromEntries(DOOR_WOODS.map((w) => [`${w}_button`,
    {top: `${w}_planks`, side: `${w}_planks`, bottom: `${w}_planks`}])),
  light_weighted_pressure_plate: {top: 'gold_block', side: 'gold_block', bottom: 'gold_block'},
  heavy_weighted_pressure_plate: {top: 'iron_block', side: 'iron_block', bottom: 'iron_block'},
  lightning_rod: {top: 'lightning_rod', side: 'lightning_rod', bottom: 'lightning_rod'},
  target: {top: 'target_top', side: 'target_side', bottom: 'target_top'},
  daylight_detector: {top: 'daylight_detector_top', side: 'daylight_detector_side', bottom: 'daylight_detector_side'},
  trapped_chest: {top: 'trapped_chest_top', side: 'trapped_chest_side', bottom: 'trapped_chest_bottom',
    front: 'trapped_chest_front'},
  copper_bulb: {top: 'copper_bulb', side: 'copper_bulb', bottom: 'copper_bulb'},
  sculk_sensor: {top: 'sculk_sensor_top', side: 'sculk_sensor_side', bottom: 'sculk_sensor_bottom',
    tendril: 'sculk_sensor_tendril_inactive'},
  calibrated_sculk_sensor: {top: 'calibrated_sculk_sensor_top', side: 'sculk_sensor_side',
    bottom: 'sculk_sensor_bottom', front: 'calibrated_sculk_sensor_input_side',
    tendril: 'sculk_sensor_tendril_inactive', amethyst: 'calibrated_sculk_sensor_amethyst'},
  tripwire_hook: {top: 'oak_planks', side: 'oak_planks', bottom: 'oak_planks', hook: 'tripwire_hook'},
  tripwire: {top: 'tripwire', side: 'tripwire', bottom: 'tripwire'},
};

const BED_COLORS = ['red', 'white', 'yellow'];
const POWER_LEVELS = Array.from({length: 16}, (_, i) => i);
const WIRE_TEX = ['dot', 'line0', 'line1'];
const WIRE_FACES = (p) => ({
  dot: `redstone_dust_dot_${p}`, line0: `redstone_dust_line0_${p}`, line1: `redstone_dust_line1_${p}`,
  top: `redstone_dust_dot_${p}`, side: `redstone_dust_dot_${p}`, bottom: `redstone_dust_dot_${p}`,
});
const RAIL_BLOCKS = ['rail', 'powered_rail', 'detector_rail', 'activator_rail'];
const ROT_SIDES = [['east', 'e'], ['south', 's'], ['west', 'w']];
const ROT_TOP_STATES = (base, lit) => ({
  'powered=true': {top: lit},
  ...Object.fromEntries(ROT_SIDES.map(([f, s]) => [`facing=${f}`, {top: `${base}_${s}`}])),
  ...Object.fromEntries(ROT_SIDES.map(([f, s]) => [`facing=${f},powered=true`, {top: `${lit}_${s}`}])),
});
const RAIL_TOP = (tex) => ({top: tex, side: tex, bottom: tex});
const RAIL_CURVES = {south_east: 'rail_corner', south_west: 'rail_corner_sw',
  north_west: 'rail_corner_nw', north_east: 'rail_corner_ne'};
const RAIL_STATES = (n) => (n === 'rail'
  ? {'shape=east_west': RAIL_TOP(`${n}_x`),
    ...Object.fromEntries(Object.entries(RAIL_CURVES).map(([s, t]) => [`shape=${s}`, RAIL_TOP(t)]))}
  : {
    'powered=true': RAIL_TOP(`${n}_on`),
    'shape=east_west': RAIL_TOP(`${n}_x`),
    'shape=east_west,powered=true': RAIL_TOP(`${n}_on_x`),
  });
const STATE_FACES = {
  furnace: {'lit=true': {front: 'furnace_front_on'}},
  blast_furnace: {'lit=true': {front: 'blast_furnace_front_on'}},
  smoker: {'lit=true': {front: 'smoker_front_on'}},
  redstone_lamp: {'lit=true': {top: 'redstone_lamp_on', side: 'redstone_lamp_on', bottom: 'redstone_lamp_on'}},
  farmland: {'moisture=0': {top: 'farmland'}},
  wheat: Object.fromEntries(Array.from({length: 8}, (_, age) => [`age=${age}`, {cross: `wheat_stage${age}`}])),
  oak_door: {
    'half=lower': {top: 'oak_door_bottom', side: 'oak_door_bottom', front: 'oak_door_bottom', bottom: 'oak_door_bottom'},
    'half=upper': {top: 'oak_door_top', side: 'oak_door_top', front: 'oak_door_top', bottom: 'oak_door_top'},
  },
  ...Object.fromEntries([...DOOR_WOODS.filter((w) => w !== 'oak'), 'iron'].map((w) => [`${w}_door`, {
    'half=lower': {top: `${w}_door_bottom`, side: `${w}_door_bottom`, front: `${w}_door_bottom`, bottom: `${w}_door_bottom`},
    'half=upper': {top: `${w}_door_top`, side: `${w}_door_top`, front: `${w}_door_top`, bottom: `${w}_door_top`},
  }])),
  lightning_rod: {
    'powered=true': {top: 'lightning_rod_on', side: 'lightning_rod_on', bottom: 'lightning_rod_on'},
  },
  daylight_detector: {
    'inverted=true': {top: 'daylight_detector_inverted_top'},
  },
  copper_bulb: {
    'powered=true': {top: 'copper_bulb_powered', side: 'copper_bulb_powered', bottom: 'copper_bulb_powered'},
    'lit=true': {top: 'copper_bulb_lit', side: 'copper_bulb_lit', bottom: 'copper_bulb_lit'},
    'lit=true,powered=true': {top: 'copper_bulb_lit_powered', side: 'copper_bulb_lit_powered',
      bottom: 'copper_bulb_lit_powered'},
  },
  sculk_sensor: {
    'sculk_sensor_phase=active': {tendril: 'sculk_sensor_tendril_active'},
    'sculk_sensor_phase=cooldown': {tendril: 'sculk_sensor_tendril_active'},
  },
  calibrated_sculk_sensor: {
    'sculk_sensor_phase=active': {tendril: 'sculk_sensor_tendril_active'},
    'sculk_sensor_phase=cooldown': {tendril: 'sculk_sensor_tendril_active'},
  },
  ...Object.fromEntries(BED_COLORS.map((color) => [`${color}_bed`, {
    'half=head': {top: `bed_${color}_head_top`},
  }])),
  end_portal_frame: {'eye=true': {top: 'end_portal_frame_eye'}},
  redstone_wire: Object.fromEntries(POWER_LEVELS.map((p) => [`power=${p}`, WIRE_FACES(p)])),
  repeater: ROT_TOP_STATES('repeater', 'repeater_on'),
  comparator: ROT_TOP_STATES('comparator', 'comparator_on'),
  observer: {
    'powered=true': {front: 'observer_back_on'},
    'facing=up': {bottom: 'observer_front'},
    'facing=down': {top: 'observer_front'},
    'facing=up,powered=true': {bottom: 'observer_front', front: 'observer_back_on'},
    'facing=down,powered=true': {top: 'observer_front', front: 'observer_back_on'},
  },
  piston_head: {'type=sticky': {front: 'piston_top_sticky'}},
  ...Object.fromEntries(RAIL_BLOCKS.map((n) => [n, RAIL_STATES(n)])),
};

const STRUCT_BLOCKS = new Set([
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
]);
const STRUCT_ANIMS = new Set(['magma', 'stonecutter_saw']);

const M3_BLOCKS = new Set([
  'oak_slab', 'oak_stairs', 'oak_fence', 'oak_door', 'oak_trapdoor', 'ladder', 'fire', 'cactus', 'powder_snow',
]);
const M3_ANIMS = new Set(['fire_0']);

const M6_BLOCKS = new Set([
  'redstone_block', 'redstone_lamp', 'lever', 'piston', 'sticky_piston',
  'slime_block', 'honey_block', 'hopper', 'dispenser', 'dropper',
  'rail', 'powered_rail', 'detector_rail',
]);

const M7_BLOCKS = new Set([
  'netherrack', 'soul_sand', 'glowstone', 'nether_bricks', 'nether_quartz_ore',
  'end_stone', 'end_portal_frame', 'dragon_egg',
]);

const LATE_BLOCKS = new Set([
  'nether_portal', 'end_portal', 'soul_soil',
  'redstone_wire', 'repeater', 'comparator', 'observer', 'stone_button', 'stone_pressure_plate',
  'activator_rail', 'piston_head', 'wither_skeleton_skull',
  ...IO_BLOCKS,
  ...SENSOR_BLOCKS,
]);
const AUDIT_BLOCKS = new Set([
  'bone_block', 'emerald_block', 'green_wool', 'lapis_block', 'light_gray_wool',
  'raw_copper_block', 'raw_gold_block', 'raw_iron_block', 'red_mushroom', 'brown_mushroom',
  'red_wool', 'white_stained_glass', 'yellow_stained_glass',
]);
const LATE_ANIMS = new Set(['nether_portal']);

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const paeth = (a, b, c) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('非 PNG');
  let p = 8;
  let ihdr = null;
  let palette = null;
  let trns = null;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      ihdr = {w: data.readUInt32BE(0), h: data.readUInt32BE(4), depth: data[8], ct: data[9], interlace: data[12]};
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  if (ihdr === null || ihdr.interlace !== 0) throw new Error('PNG 隔行 / 无 IHDR 不支持');
  const {w, h, depth, ct} = ihdr;
  const channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct];
  if (channels === undefined) throw new Error(`PNG 色型 ${ct} 不支持`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = Math.max(1, (channels * depth) >> 3);
  const stride = Math.ceil(w * channels * depth / 8);
  if (raw.length !== (stride + 1) * h) throw new Error('PNG 行长不符');
  const out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      if (ft === 1) line[i] = (line[i] + a) & 0xff;
      else if (ft === 2) line[i] = (line[i] + b) & 0xff;
      else if (ft === 3) line[i] = (line[i] + ((a + b) >> 1)) & 0xff;
      else if (ft === 4) line[i] = (line[i] + paeth(a, b, c)) & 0xff;
      else if (ft !== 0) throw new Error(`PNG filter ${ft} 不支持`);
    }
    const sample = (x, ch) => {
      const bitPos = x * channels * depth + ch * depth;
      const byte = line[bitPos >> 3];
      if (depth === 8 || depth === 16) return byte;
      return (byte >> (8 - depth - (bitPos & 7))) & ((1 << depth) - 1);
    };
    const gray = (v) => (depth === 1 ? v * 255 : depth === 2 ? v * 85 : depth === 4 ? v * 17 : v);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (ct === 0 || ct === 4) {
        const g = gray(sample(x, 0));
        out[o] = g; out[o + 1] = g; out[o + 2] = g;
        out[o + 3] = ct === 4 ? gray(sample(x, 1)) : (trns !== null && sample(x, 0) === trns[0] ? 0 : 255);
      } else if (ct === 3) {
        const idx = sample(x, 0);
        if (palette === null || idx * 3 + 2 >= palette.length) throw new Error('PNG 调色板越界');
        out[o] = palette[idx * 3]; out[o + 1] = palette[idx * 3 + 1]; out[o + 2] = palette[idx * 3 + 2];
        out[o + 3] = trns !== null && idx < trns.length ? trns[idx] : 255;
      } else {
        out[o] = sample(x, 0); out[o + 1] = sample(x, 1); out[o + 2] = sample(x, 2);
        out[o + 3] = ct === 6 ? sample(x, 3) : 255;
      }
    }
    prev = line;
  }
  return {w, h, rgba: out};
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0)),
  ]);
}

function animMeta(name, img) {
  if (img.h === CELL_PX) return null;
  const metaFile = path.join(BLOCK_TEX, `${name}.png.mcmeta`);
  if (!fs.existsSync(metaFile)) throw new Error(`动画条 ${name}.png 缺 .mcmeta`);
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')).animation ?? {};
  const frametime = meta.frametime ?? 1;
  const rows = img.h / CELL_PX;
  if (img.h % CELL_PX !== 0) throw new Error(`动画条 ${name}.png 帧数与高度不符`);
  if (Array.isArray(meta.frames)) {
    if (meta.frames.length < 1 || meta.frames.some((v) => !Number.isInteger(v) || v < 0 || v >= rows)) {
      throw new Error(`动画条 ${name}.png 帧数与高度不符`);
    }
    return {frames: meta.frames, frametime};
  }
  return {frames: rows, frametime};
}

const SYNTH_PNG = {
  chest: path.join(PACK, 'raw', 'textures', 'entity', 'chest', 'normal.png'),
  trapped_chest: path.join(PACK, 'raw', 'textures', 'entity', 'chest', 'trapped.png'),
};
const CHEST_ICON_OUT = path.join(PACK, 'textures', 'item', 'chest.png');
const TRAPPED_ICON_OUT = path.join(PACK, 'textures', 'item', 'trapped_chest.png');
const SKULL_ICON_OUT = path.join(PACK, 'textures', 'item', 'wither_skeleton_skull.png');
const SKULL_SKIN = 'entity/skeleton/wither_skeleton.png';

const loadTex = (name) => decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
const texPx = (img, x, y) => img.rgba.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 4);
const texPut = (out, x, y, rgba) => out.set(rgba, (y * CELL_PX + x) * 4);

function chestCells(prefix) {
  const img = decodePng(fs.readFileSync(SYNTH_PNG[prefix]));
  const px = (x, y) => texPx(img, x, y);
  const tile = (x, y) => {
    const out = new Uint8Array(CELL_PX * CELL_PX * 4);
    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 14; c++) out.set(px(x + c, y + r), ((r + 1) * CELL_PX + c + 1) * 4);
    }
    return out;
  };
  const stack = (x) => {
    const out = new Uint8Array(CELL_PX * CELL_PX * 4);
    const rows = [[14, 4, 1], [33, 10, 5]];
    for (const [y0, n, dst] of rows) {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < 14; c++) out.set(px(x + c, y0 + r), ((dst + r) * CELL_PX + c + 1) * 4);
      }
    }
    return out;
  };
  return {
    [`${prefix}_top`]: tile(14, 0),
    [`${prefix}_bottom`]: tile(14, 19),
    [`${prefix}_side`]: stack(0),
    [`${prefix}_front`]: stack(42),
  };
}

function jarTexture(rel) {
  const dst = path.join(TEX_JAR_ROOT, ...rel.split('/'));
  if (!fs.existsSync(dst)) {
    const jar = process.env.MC_JAR || JAR_DEFAULT;
    fs.mkdirSync(path.dirname(dst), {recursive: true});
    const entry = `assets/minecraft/textures/${rel}`;
    const r = spawnSync('tar.exe', ['-xf', jar, '-C', JAR_CACHE, entry], {stdio: 'inherit'});
    if (r.error || r.status !== 0 || !fs.existsSync(dst)) {
      throw new Error(`jar 抽取失败 ${entry}（用 MC_JAR 指向 client-1.21.4.jar）`);
    }
  }
  return fs.readFileSync(dst);
}

function skullCells() {
  const img = decodePng(jarTexture(SKULL_SKIN));
  const face = (x, y) => {
    const out = new Uint8Array(CELL_PX * CELL_PX * 4);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const px = texPx(img, x + c, y + r);
        for (let dr = 0; dr < 2; dr++) {
          for (let dc = 0; dc < 2; dc++) out.set(px, ((r * 2 + dr) * CELL_PX + c * 2 + dc) * 4);
        }
      }
    }
    return out;
  };
  return {
    wither_skeleton_skull_top: face(8, 0),
    wither_skeleton_skull_bottom: face(16, 0),
    wither_skeleton_skull_side: face(0, 8),
    wither_skeleton_skull: face(8, 8),
  };
}

const BED_WOOL = {red: 'red_wool', white: 'white_wool', yellow: 'yellow_wool'};
const BED_PILLOW = {red: 'white_wool', white: 'light_gray_wool', yellow: 'white_wool'};

function bedCells() {
  const out = {};
  const planks = loadTex('oak_planks');
  for (const color of BED_COLORS) {
    const blanket = loadTex(BED_WOOL[color]);
    const pillow = loadTex(BED_PILLOW[color]);
    const top = new Uint8Array(CELL_PX * CELL_PX * 4);
    const headTop = new Uint8Array(CELL_PX * CELL_PX * 4);
    const side = new Uint8Array(CELL_PX * CELL_PX * 4);
    for (let y = 0; y < CELL_PX; y++) {
      for (let x = 0; x < CELL_PX; x++) {
        texPut(top, x, y, texPx(blanket, x, y));
        texPut(headTop, x, y, texPx(blanket, x, y));
        const woolRow = y <= 2 || y >= 13;
        const plankRow = (y >= 3 && y <= 5) || (y >= 10 && y <= 12);
        if (woolRow) texPut(side, x, y, texPx(blanket, x, y));
        else if (plankRow) texPut(side, x, y, texPx(planks, x, y));
      }
    }
    for (let y = 5; y <= 10; y++) {
      for (let x = 3; x <= 12; x++) texPut(headTop, x, y, texPx(pillow, x, y));
    }
    for (let x = 8; x < CELL_PX; x++) texPut(side, x, 0, texPx(pillow, x, 0));
    out[`bed_${color}_top`] = top;
    out[`bed_${color}_head_top`] = headTop;
    out[`bed_${color}_side`] = side;
  }
  return out;
}

function potCells() {
  const pot = loadTex('flower_pot');
  const cactus = loadTex('cactus_side');
  const flower = loadTex('dandelion');
  const cactusOut = Uint8Array.from(pot.rgba);
  const flowerOut = Uint8Array.from(pot.rgba);
  for (let y = 4; y <= 10; y++) {
    for (let x = 6; x <= 9; x++) {
      const s = texPx(cactus, x, y + 3);
      if (s[3] > 0) texPut(cactusOut, x, y, s);
    }
  }
  for (let y = 0; y <= 11; y++) {
    for (let x = 0; x < CELL_PX; x++) {
      const s = texPx(flower, x, y);
      if (s[3] > 0) texPut(flowerOut, x, y, s);
    }
  }
  return {potted_cactus: cactusOut, potted_dandelion: flowerOut};
}

const rotCell = (img) => {
  const out = new Uint8Array(img.rgba.length);
  for (let y = 0; y < CELL_PX; y++) {
    for (let x = 0; x < CELL_PX; x++) {
      out.set(texPx(img, y, CELL_PX - 1 - x), (y * CELL_PX + x) * 4);
    }
  }
  return out;
};

const ROT_TURNS = {rail: ['_x'], rail_corner: ['_sw', '_nw', '_ne'], powered_rail: ['_x'], powered_rail_on: ['_x'],
  detector_rail: ['_x'], detector_rail_on: ['_x'], activator_rail: ['_x'], activator_rail_on: ['_x'],
  repeater: ['_e', '_s', '_w'], repeater_on: ['_e', '_s', '_w'],
  comparator: ['_e', '_s', '_w'], comparator_on: ['_e', '_s', '_w']};

function rotCells() {
  const out = {};
  for (const [base, turns] of Object.entries(ROT_TURNS)) {
    let img = loadTex(base);
    for (const suffix of turns) {
      img = {w: CELL_PX, h: CELL_PX, rgba: rotCell(img)};
      out[`${base}${suffix}`] = img.rgba;
    }
  }
  return out;
}

function wireCells() {
  const out = {};
  for (const kind of WIRE_TEX) {
    const mask = loadTex(`redstone_dust_${kind}`);
    for (const p of POWER_LEVELS) {
      const red = Math.round(0x4b + (0xff - 0x4b) * (p / 15));
      const green = p === 15 ? 0x40 : 0;
      const cell = new Uint8Array(CELL_PX * CELL_PX * 4);
      for (let i = 0; i < CELL_PX * CELL_PX; i++) {
        const m = mask.rgba[i * 4];
        cell[i * 4] = Math.round(m * red / 255);
        cell[i * 4 + 1] = Math.round(m * green / 255);
        cell[i * 4 + 2] = 0;
        cell[i * 4 + 3] = mask.rgba[i * 4 + 3];
      }
      out[`redstone_dust_${kind}_${p}`] = cell;
    }
  }
  return out;
}

function endPortalCell() {
  let seed = 0x9e3779b9 >>> 0;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const n = CELL_PX * CELL_PX;
  const cell = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    cell[i * 4] = 8;
    cell[i * 4 + 1] = 6;
    cell[i * 4 + 2] = 14;
    cell[i * 4 + 3] = 255;
  }
  for (let k = 0; k < 22; k++) {
    const i = Math.floor(rnd() * n);
    const b = 90 + Math.floor(rnd() * 165);
    const tint = rnd();
    cell[i * 4] = tint < 0.6 ? b : Math.floor(b * 0.6);
    cell[i * 4 + 1] = tint < 0.6 ? b : (tint < 0.8 ? Math.floor(b * 0.8) : Math.floor(b * 0.5));
    cell[i * 4 + 2] = b;
  }
  return cell;
}

const synthCells = (() => {
  let memo = null;
  return () => {
    if (memo !== null) return memo;
    memo = {...chestCells('chest'), ...chestCells('trapped_chest'), ...skullCells(), ...bedCells(), ...potCells(), ...wireCells(),
      ...rotCells(), end_portal: endPortalCell()};
    return memo;
  };
})();

function bake() {
  const defs = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
  const blocks = {};
  const blockStates = {};
  const texNames = new Set();
  for (const def of defs) {
    const name = def.id.replace(/^minecraft:/, '');
    const faces = FACES[name] ?? {top: name, side: name, bottom: name};
    const cross = def.render_kind === 'cross';
    const out = {};
    for (const slotName of cross ? ['cross'] : ['top', 'side', 'bottom', 'front']) {
      const tex = cross ? (faces.cross ?? name) : faces[slotName];
      if (tex === undefined) continue;
      out[slotName] = tex;
      texNames.add(tex);
    }
    blocks[def.id] = out;
    const states = STATE_FACES[name];
    if (states === undefined) continue;
    for (const [key, over] of Object.entries(states)) {
      const allowed = cross ? ['cross'] : ['top', 'side', 'bottom', 'front', ...(PART_SLOTS[name] ?? [])];
      for (const slotName of Object.keys(over)) {
        if (!allowed.includes(slotName)) throw new Error(`STATE_FACES.${name}["${key}"] 槽 ${slotName} 不合法`);
        texNames.add(over[slotName]);
      }
      if (key === '') throw new Error(`STATE_FACES.${name} 条件键不能为空`);
      for (const part of key.split(',')) {
        const [prop, value] = part.split('=');
        if (value === undefined || !def.properties.hasOwnProperty(prop)) {
          throw new Error(`STATE_FACES.${name}["${key}"] 条件属性 ${prop} 不在方块定义里`);
        }
        if (!def.properties[prop].some((v) => String(v) === value)) {
          throw new Error(`STATE_FACES.${name}["${key}"] 取值 ${value} 不在 ${prop} 允许表`);
        }
      }
    }
    blockStates[def.id] = states;
  }
  const anims = {};
  let slotTotal = 0;
  for (const name of texNames) {
    if (synthCells()[name] !== undefined) continue;
    const file = path.join(BLOCK_TEX, `${name}.png`);
    if (!fs.existsSync(file)) throw new Error(`贴图缺失 raw/textures/block/${name}.png（raw/ 由 node godot/tools/import-vanilla.mjs 解出）`);
    const img = decodePng(fs.readFileSync(file));
    if (img.w !== CELL_PX || img.h % CELL_PX !== 0) throw new Error(`贴图 ${name}.png 为 ${img.w}×${img.h}，非 ${CELL_PX}×${CELL_PX}`);
    const meta = animMeta(name, img);
    if (meta !== null) {
      const count = Array.isArray(meta.frames) ? meta.frames.length : meta.frames;
      const cols = Math.ceil(count / 16);
      anims[name] = {
        count,
        order: Array.isArray(meta.frames) ? meta.frames : null,
        frametime: meta.frametime,
        cols,
        rows: Math.ceil(count / cols),
      };
      slotTotal += count;
    } else {
      slotTotal += 1;
    }
  }
  const grid = 32;
  const cache = new Map();
  const slots = [];
  const used = new Set();
  const cellOf = (e) => [e.cell % grid, Math.floor(e.cell / grid)];
  const animOut = {};
  const placeAnim = (name, a) => {
    const img = decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
    let chosenCols = a.cols;
    let chosenCell0 = -1;
    for (let cols = a.cols; cols <= grid; cols++) {
      const rows = Math.ceil(a.count / cols);
      if (rows > grid) continue;
      for (let c0 = 0; c0 < grid * grid; c0++) {
        const x0 = c0 % grid;
        const y0 = Math.floor(c0 / grid);
        if (x0 + cols > grid || y0 + rows > grid) continue;
        let ok = true;
        for (let r = 0; r < rows && ok; r++) {
          for (let c = 0; c < cols; c++) {
            if (used.has(c0 + r * grid + c)) { ok = false; break; }
          }
        }
        if (ok) { chosenCols = cols; chosenCell0 = c0; break; }
      }
      if (chosenCell0 >= 0) break;
    }
    if (chosenCell0 < 0) throw new Error(`动画条 ${name} 超出 ${grid}×${grid} 格图集`);
    let first = null;
    for (let k = 0; k < a.count; k++) {
      const row = a.order === null ? k : a.order[k];
      const cell = chosenCell0 + (k % chosenCols) + Math.floor(k / chosenCols) * grid;
      if (used.has(cell)) throw new Error(`动画条 ${name} 帧 ${k} 格 ${cell} 重叠`);
      used.add(cell);
      const rgba = img.rgba.slice(row * CELL_PX * CELL_PX * 4, (row + 1) * CELL_PX * CELL_PX * 4);
      const entry = {cell, rgba};
      slots.push(entry);
      if (first === null) first = entry;
    }
    cache.set(name, first);
    animOut[name] = {cell0: chosenCell0, frames: a.count, cols: chosenCols, frametime: a.frametime};
  };
  if (anims.water_still !== undefined) placeAnim('water_still', anims.water_still);
  const slotOf = (name) => {
    if (cache.has(name)) return cache.get(name);
    const synth = synthCells()[name];
    let img = null;
    if (synth !== undefined) img = {w: CELL_PX, h: CELL_PX, rgba: synth};
    else img = decodePng(fs.readFileSync(path.join(BLOCK_TEX, `${name}.png`)));
    let cell = 0;
    while (used.has(cell)) cell++;
    if (cell >= grid * grid) throw new Error(`图集 ${grid}×${grid} 格已满（${name}.png 无处安放）`);
    used.add(cell);
    const entry = {cell, rgba: img.rgba};
    slots.push(entry);
    cache.set(name, entry);
    return entry;
  };
  const placeStatics = (pick) => {
    for (const [id, faces] of Object.entries(blocks)) {
      const n = id.replace(/^minecraft:/, '');
      if (!pick(n)) continue;
      for (const tex of Object.values(faces)) {
        if (anims[tex] === undefined) slotOf(tex);
      }
      for (const over of Object.values(blockStates[id] ?? {})) {
        for (const tex of Object.values(over)) {
          if (anims[tex] === undefined) slotOf(tex);
        }
      }
    }
  };
  placeStatics((n) => !M6_BLOCKS.has(n) && !M3_BLOCKS.has(n) && !M7_BLOCKS.has(n) && !STRUCT_BLOCKS.has(n)
    && !LATE_BLOCKS.has(n) && !AUDIT_BLOCKS.has(n));
  for (const [name, a] of Object.entries(anims)) {
    if (name !== 'water_still' && !M3_ANIMS.has(name) && !STRUCT_ANIMS.has(name) && !LATE_ANIMS.has(name)) {
      placeAnim(name, a);
    }
  }
  placeStatics((n) => !M6_BLOCKS.has(n) && M3_BLOCKS.has(n));
  for (const [name, a] of Object.entries(anims)) {
    if (name !== 'water_still' && M3_ANIMS.has(name)) placeAnim(name, a);
  }
  placeStatics((n) => M6_BLOCKS.has(n));
  placeStatics((n) => M7_BLOCKS.has(n));
  for (const [name, a] of Object.entries(anims)) {
    if (STRUCT_ANIMS.has(name)) placeAnim(name, a);
  }
  placeStatics((n) => STRUCT_BLOCKS.has(n));
  for (const [name, a] of Object.entries(anims)) {
    if (LATE_ANIMS.has(name)) placeAnim(name, a);
  }
  placeStatics((n) => LATE_BLOCKS.has(n));
  placeStatics((n) => AUDIT_BLOCKS.has(n));
  const size = grid * CELL_PX;
  const atlas = new Uint8Array(size * size * 4);
  const mapping = {};
  let nRects = 0;
  let transparent = 0;
  for (const [id, faces] of Object.entries(blocks)) {
    mapping[id] = {};
    const rectOf = (tex) => {
      const e = slotOf(tex);
      const [cx, cy] = cellOf(e);
      return [cx / grid, cy / grid, (cx + 1) / grid, (cy + 1) / grid];
    };
    for (const [slotName, tex] of Object.entries(faces)) {
      mapping[id][slotName] = rectOf(tex);
      nRects += 1;
    }
    const states = blockStates[id];
    if (states === undefined) continue;
    mapping[id].states = {};
    for (const [key, over] of Object.entries(states)) {
      mapping[id].states[key] = {};
      for (const [slotName, tex] of Object.entries(over)) {
        mapping[id].states[key][slotName] = rectOf(tex);
        nRects += 1;
      }
    }
  }
  for (const e of slots) {
    const [cx, cy] = cellOf(e);
    for (let row = 0; row < CELL_PX; row++) {
      atlas.set(e.rgba.subarray(row * CELL_PX * 4, (row + 1) * CELL_PX * 4),
        (((cy * CELL_PX + row) * size) + cx * CELL_PX) * 4);
    }
  }
  for (let i = 3; i < atlas.length; i += 4) if (atlas[i] < 255) transparent += 1;
  const png = encodePng(size, size, atlas);
  const iconPng = encodePng(CELL_PX, CELL_PX, synthCells().chest_front);
  const skullIconPng = encodePng(CELL_PX, CELL_PX, synthCells().wither_skeleton_skull);
  const trappedIconPng = encodePng(CELL_PX, CELL_PX, synthCells().trapped_chest_front);
  const json = JSON.stringify({_meta: {
    size, grid, cell_px: CELL_PX, png_sha1: sha1(png), png_bytes: png.length,
    blocks: Object.keys(mapping).length, slots: slots.length, rects: nRects, transparent_pixels: transparent,
    ...(Object.keys(animOut).length > 0 ? {anim: animOut} : {}),
    source: 'packs/vanilla/textures/block（W3-04 import-vanilla 抽取）；分面表 tools/bake-block-atlas.mjs FACES；状态贴图表同文件 STATE_FACES（states 键为「属性=值」，多条件逗号分隔，取全部命中且条件最多的一条覆盖槽位）；grid 恒 32（512²，容量 1024 槽，水 / 岩浆 / 火焰动画条全量落图）',
  }, ...Object.fromEntries(Object.entries(mapping))}, null, 2) + '\n';
  return {png, json, iconPng, skullIconPng, trappedIconPng, meta: {size, grid, blocks: Object.keys(mapping).length,
    slots: slots.length, rects: nRects, transparent, bytes: png.length}};
}

const RAW_MODELS = path.join(PACK, 'raw', 'models', 'block');

const TINTS_OUT = path.join(OUT_DIR, 'block_tints.json');

const MODEL_FACE_TO_ENGINE = {east: 0, west: 1, up: 2, down: 3, south: 4, north: 5};

const TINT_KIND = {
  grass_block: 'grass', short_grass: 'grass', fern: 'grass', bush: 'grass', lily_of_the_valley: 'grass',
  tall_grass: 'grass', vine: 'foliage',
  oak_leaves: 'foliage', birch_leaves: 'foliage', spruce_leaves: 'foliage',
  jungle_leaves: 'foliage', acacia_leaves: 'foliage', dark_oak_leaves: 'foliage',
  flowering_azalea_leaves: 'foliage', azalea_leaves: 'foliage', cherry_leaves: 'foliage',
  mangrove_leaves: 'foliage',
  water: 'water',
};
const NO_TINT = new Set(['pale_oak_leaves']);
const KIND_INT = {grass: 1, foliage: 2, water: 3};

function loadModel(name) {
  const file = path.join(RAW_MODELS, `${name}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function resolveModel(name) {
  const textures = {};
  let elements = null;
  const chain = [];
  let cur = name;
  const seen = new Set();
  while (cur !== null && !seen.has(cur)) {
    seen.add(cur);
    const m = loadModel(cur);
    if (m === null) break;
    chain.push(cur);
    for (const [k, v] of Object.entries(m.textures ?? {})) {
      if (!(k in textures)) textures[k] = v;
    }
    if (elements === null && Array.isArray(m.elements)) elements = m.elements;
    const parent = m.parent ?? null;
    cur = parent === null ? null : String(parent).replace(/^minecraft:block\//, '').replace(/^block\//, '');
  }
  return {textures, elements, chain};
}

function bakeTints() {
  const defs = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
  const out = {};
  const kinds = {};
  for (const def of defs) {
    const name = def.id.replace(/^minecraft:/, '');
    if (NO_TINT.has(name)) continue;
    let kind = TINT_KIND[name] ?? null;
    const res = name === 'water' || def.is_fluid ? {textures: {}, elements: null, chain: []} : resolveModel(name);
    if (kind === null && res.chain.includes('tinted_cross')) kind = 'grass';
    if (kind === null && res.chain.includes('leaves')) kind = 'foliage';
    if (kind === null && name === 'water') kind = 'water';
    if (kind === null) continue;
    const faces = [0, 0, 0, 0, 0, 0];
    if (res.elements === null) {
      if (def.is_fluid || def.render_kind === 'cross') faces.fill(KIND_INT[kind]);
    } else {
      for (const el of res.elements) {
        for (const [fname, face] of Object.entries(el.faces ?? {})) {
          const f = MODEL_FACE_TO_ENGINE[fname];
          if (f === undefined || face.tintindex === undefined) continue;
          let tex = String(face.texture ?? '');
          while (tex.startsWith('#')) tex = String(res.textures[tex.slice(1)] ?? '');
          if (/_overlay$/.test(tex.replace(/^minecraft:block\//, ''))) continue;
          faces[f] = KIND_INT[kind];
        }
      }
    }
    if (def.render_kind === 'cross' && faces.some((v) => v > 0)) faces.fill(faces.find((v) => v > 0));
    if (faces.some((v) => v > 0)) {
      out[def.id] = faces;
      kinds[name] = kind;
    }
  }
  const json = JSON.stringify({_meta: {
    source: 'packs/vanilla/raw/models/block/*.json tintindex（沿 parent 链）；着色类表 tools/bake-block-atlas.mjs TINT_KIND',
    face_order: '+X -X +Y -Y +Z -Z', kind_int: KIND_INT, kinds,
  }, ...out}, null, 2) + '\n';
  return {json, meta: {blocks: Object.keys(out).length, kinds}};
}

function writeOut(r) {
  fs.mkdirSync(OUT_DIR, {recursive: true});
  fs.writeFileSync(PNG_OUT, r.png);
  fs.writeFileSync(JSON_OUT, r.json);
  fs.mkdirSync(path.dirname(CHEST_ICON_OUT), {recursive: true});
  fs.writeFileSync(CHEST_ICON_OUT, r.iconPng);
  fs.writeFileSync(SKULL_ICON_OUT, r.skullIconPng);
  fs.writeFileSync(TRAPPED_ICON_OUT, r.trappedIconPng);
}

function writeTints() {
  const r = bakeTints();
  fs.mkdirSync(path.dirname(TINTS_OUT), {recursive: true});
  fs.writeFileSync(TINTS_OUT, r.json);
  console.log(`block_tints.json: ${r.meta.blocks} 个方块有着色面（${Object.entries(r.meta.kinds).map(([k, v]) => `${k}=${v}`).join(', ')}）`);
}

function verify() {
  const bad = [];
  const files = [PNG_OUT, JSON_OUT, CHEST_ICON_OUT, SKULL_ICON_OUT, TRAPPED_ICON_OUT];
  for (const f of files) if (!fs.existsSync(f)) bad.push(`${path.basename(f)}: 文件缺失`);
  if (bad.length === 0) {
    const r = bake();
    const diskPng = fs.readFileSync(PNG_OUT);
    const diskJson = fs.readFileSync(JSON_OUT, 'utf8');
    const diskIcon = fs.readFileSync(CHEST_ICON_OUT);
    const diskSkull = fs.readFileSync(SKULL_ICON_OUT);
    const diskTrapped = fs.readFileSync(TRAPPED_ICON_OUT);
    if (sha1(diskPng) !== sha1(r.png)) bad.push('block_atlas.png: 与内存重烘不一致');
    if (diskJson !== r.json) bad.push('block_atlas.json: 与内存重烘不一致');
    if (sha1(diskIcon) !== sha1(r.iconPng)) bad.push('item/chest.png: 与内存重烘不一致');
    if (sha1(diskSkull) !== sha1(r.skullIconPng)) bad.push('item/wither_skeleton_skull.png: 与内存重烘不一致');
    if (sha1(diskTrapped) !== sha1(r.trappedIconPng)) bad.push('item/trapped_chest.png: 与内存重烘不一致');
    const meta = JSON.parse(diskJson)._meta;
    if (meta.png_sha1 !== sha1(diskPng)) bad.push('block_atlas.json._meta.png_sha1 != 落盘 PNG sha1');
  }
  if (fs.existsSync(TINTS_OUT)) {
    if (fs.readFileSync(TINTS_OUT, 'utf8') !== bakeTints().json) bad.push('block_tints.json: 与内存重烘不一致');
  }
  if (bad.length > 0) {
    console.error(`verify FAIL:\n${bad.join('\n')}`);
    return false;
  }
  console.log('verify OK: block_atlas.png / block_atlas.json / item/chest.png / item/wither_skeleton_skull.png / block_tints.json 全部一致');
  return true;
}

export {bake, bakeTints, decodePng, encodePng};

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  if (process.argv.includes('--verify')) {
    process.exit(verify() ? 0 : 1);
  }
  if (!process.argv.includes('--tints-only')) {
    const r = bake();
    writeOut(r);
    console.log(`baked: ${r.meta.blocks} blocks / ${r.meta.slots} slots（${r.meta.rects} 面槽矩形，${r.meta.transparent} 透明像素）`);
    console.log(`block_atlas.png: ${r.meta.size}×${r.meta.size}（grid ${r.meta.grid}）${r.meta.bytes} B sha1=${sha1(r.png)}`);
    console.log(`block_atlas.json: ${Buffer.byteLength(r.json)} B`);
  }
  writeTints();
}
