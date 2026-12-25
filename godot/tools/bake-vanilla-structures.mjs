#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readNbtFile, toJsonable} from './nbt.mjs';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const CACHE = path.join(GODOT_DIR, '.cache', 'jar');
const JAR_DEFAULT = 'E:\\mc-assets\\1.21.4\\client-1.21.4.jar';
const OUT_REL = 'structures/vanilla_structures.json';
const OUT_FILE = path.join(PACK, ...OUT_REL.split('/'));
const MANIFEST = path.join(PACK, 'bake-manifest.json');
const DATA = path.join(CACHE, 'data', 'minecraft');
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');
const ns = (id) => String(id ?? '').replace(/^minecraft:/, '');
const DIRS = {north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0]};
const OPP = {north: 'south', south: 'north', east: 'west', west: 'east'};

const BATCHES = ['village/plains', 'village/common', 'igloo', 'pillager_outpost', 'ruined_portal'];
const POOLS = [
  'village/plains/decor', 'village/plains/houses', 'village/plains/streets',
  'village/plains/terminators', 'village/plains/town_centers', 'village/plains/trees',
  'village/plains/villagers',
  'village/common/animals', 'village/common/butcher_animals', 'village/common/cats',
  'village/common/iron_golem', 'village/common/sheep', 'village/common/well_bottoms',
  'pillager_outpost/base_plates', 'pillager_outpost/features',
  'pillager_outpost/feature_plates', 'pillager_outpost/towers',
];
const STRUCTURES = ['village_plains', 'pillager_outpost', 'igloo', 'ruined_portal'];
const ALIAS = {
  'minecraft:infested_chiseled_stone_bricks': 'minecraft:chiseled_stone_bricks',
  'minecraft:infested_mossy_stone_bricks': 'minecraft:mossy_stone_bricks',
  'minecraft:infested_stone_bricks': 'minecraft:stone_bricks',
  'minecraft:wall_torch': 'minecraft:torch',
};
const AIR = {id: ''};
const LOOT_TOP_UP = {
  'chests/village/village_cartographer': {
    unless: 'minecraft:sugar_cane',
    pools: [
      {rolls: [1, 1], chance: 1, entries: [{item: 'minecraft:paper', weight: 1, chance: 1, min: 12, max: 12}]},
    ],
  },
};

function findJar(argv) {
  const i = argv.indexOf('--jar');
  if (i >= 0 && argv[i + 1]) return argv[i + 1];
  if (process.env.MC_JAR) return process.env.MC_JAR;
  return JAR_DEFAULT;
}

function extractJar(jarPath) {
  if (BATCHES.every((b) => fs.existsSync(path.join(DATA, 'structure', ...b.split('/')))) &&
      fs.existsSync(path.join(DATA, 'worldgen', 'template_pool', 'village', 'plains', 'houses.json'))) {
    return;
  }
  if (!fs.existsSync(jarPath)) {
    console.error(`找不到 client jar：${jarPath}（--jar <path> 或环境变量 MC_JAR）`);
    process.exit(2);
  }
  fs.mkdirSync(CACHE, {recursive: true});
  const r = spawnSync('tar.exe', ['-xf', jarPath, '-C', CACHE, 'data/minecraft/structure',
    'data/minecraft/worldgen/structure', 'data/minecraft/worldgen/template_pool',
    'data/minecraft/loot_table/chests'], {stdio: 'inherit'});
  if (r.error || r.status !== 0) {
    console.error(`解压失败（tar exit ${r.status ?? r.error?.message}）`);
    process.exit(1);
  }
}

function walk(d, out = []) {
  for (const e of fs.readdirSync(d, {withFileTypes: true})) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name === 'zombie') continue;
      walk(p, out);
    } else if (e.name.endsWith('.nbt')) out.push(p);
  }
  return out;
}

function parseState(text) {
  const m = /^([a-z_:/]+)(?:\[([^\]]*)\])?$/.exec(text);
  if (m === null) throw new Error(`final_state 无法解析：${text}`);
  const props = {};
  for (const part of (m[2] ?? '').split(',')) {
    if (part === '') continue;
    const eq = part.indexOf('=');
    props[part.slice(0, eq)] = part.slice(eq + 1);
  }
  return {Name: m[1], Properties: props};
}

function mapper(defs, items) {
  const stateKey = (s) => JSON.stringify([s.id, Object.entries(s.props).sort(([a], [b]) => (a < b ? -1 : 1))]);
  return (name, props, context) => {
    if (name === 'minecraft:jigsaw' || name === 'minecraft:structure_block') return null;
    if (name === 'minecraft:air' || name === 'minecraft:cave_air' || name === 'minecraft:void_air') {
      return {state: AIR, key: 'air'};
    }
    const id = ALIAS[name] ?? name;
    const def = defs.get(id);
    if (def === undefined) throw new Error(`${context}：包内无方块定义 ${name}`);
    const out = {};
    if (name === 'minecraft:wall_torch') out.attach = 'wall';
    if (name === 'minecraft:ladder') out.facing = OPP[props.facing] ?? props.facing;
    if (name.endsWith('_door')) out.half = props.half === 'upper' ? 'upper' : 'lower';
    if (name.endsWith('_bed')) out.half = props.part;
    if (id === 'minecraft:bell') out.attach = props.attachment === 'floor' ? 'floor' : 'ceiling';
    if (id.endsWith('_pane')) out.axis = (props.east === 'true' || props.west === 'true') ? 'x' : 'z';
    if (id.endsWith('_wall') || id === 'minecraft:iron_bars') {
      const linked = (k) => props[k] !== undefined && props[k] !== 'false' && props[k] !== 'none';
      const x = linked('east') || linked('west');
      const z = linked('north') || linked('south');
      out.type = x && z ? 'cross' : (x ? 'x' : (z ? 'z' : 'post'));
    }
    if (id === 'minecraft:water' || id === 'minecraft:lava') out.level = Number(props.level) === 0 ? 8 : 7;
    for (const [k, allowed] of Object.entries(def.properties)) {
      if (k in out || !(k in props)) continue;
      const hit = allowed.find((a) => String(a) === String(props[k]));
      if (hit !== undefined) out[k] = hit;
    }
    const state = {id, props: out};
    return {state, key: stateKey(state)};
  };
}

function entityData(id, nbt) {
  const data = {persistent: true};
  if (id === 'minecraft:villager') {
    const prof = ns(nbt.VillagerData?.profession);
    if (prof !== 'none' && prof !== 'nitwit' && prof !== '') data.profession = prof;
  }
  return data;
}

function bakeTemplate(file, rel, defs, items, entityIds, lootWanted) {
  const nbt = readNbtFile(fs.readFileSync(file)).value;
  const [sx, sy, sz] = nbt.size;
  const map = mapper(defs, items);
  const palette = [];
  const paletteIndex = new Map();
  const cells = new Uint8Array(sx * sy * sz);
  const jigsaws = [];
  const doors = [];
  for (const b of nbt.blocks) {
    const p = nbt.palette[b.state];
    const [x, y, z] = b.pos;
    if (p.Name === 'minecraft:jigsaw') {
      const j = toJsonable(b.nbt ?? {});
      const front = String(p.Properties.orientation ?? 'north_up').split('_')[0];
      jigsaws.push({pos: [x, y, z], front, name: ns(j.name), target: ns(j.target),
        pool: ns(j.pool), joint: j.joint === 'rollable' ? 'rollable' : 'aligned'});
      if (j.final_state === undefined || ns(j.final_state) === 'structure_void') continue;
      const fin = parseState(String(j.final_state));
      const mapped = map(fin.Name, fin.Properties, `${rel}@${x},${y},${z} final_state`);
      if (mapped === null) continue;
      const code = paletteCode(palette, paletteIndex, mapped, null, lootWanted, rel);
      cells[x + z * sx + y * sx * sz] = code;
      continue;
    }
    const mapped = map(p.Name, p.Properties ?? {}, `${rel}@${x},${y},${z}`);
    if (mapped === null) continue;
    let loot = null;
    let data = null;
    if (b.nbt !== undefined) {
      const raw = toJsonable(b.nbt);
      if (typeof raw.LootTable === 'string') {
        loot = ns(raw.LootTable);
        lootWanted.add(loot);
      }
      if (typeof raw.CustomName === 'string') data = {name: raw.CustomName};
      if (raw.id === 'minecraft:sign') {
        const lines = (raw.front_text?.messages ?? []).map((m) => {
          try {
            return String(JSON.parse(m).text ?? '');
          } catch {
            return '';
          }
        }).filter((s) => s !== '');
        if (lines.length > 0) data = {...(data ?? {}), lines};
      }
    }
    cells[x + z * sx + y * sx * sz] = paletteCode(palette, paletteIndex, mapped, data, lootWanted, rel, loot);
    if (p.Name.endsWith('_door') && (p.Properties ?? {}).half === 'lower') {
      const [dx, dz] = DIRS[p.Properties.facing] ?? [0, 0];
      doors.push({pos: [x, y, z], out: [-dx, 0, -dz]});
    }
  }
  const entities = [];
  for (const e of nbt.entities ?? []) {
    const id = String(e.nbt?.id ?? '');
    if (!entityIds.has(id)) continue;
    const pos = e.pos ?? e.blockPos ?? [0, 0, 0];
    entities.push({id, pos: [Math.floor(pos[0]), Math.floor(pos[1]), Math.floor(pos[2])],
      data: entityData(id, e.nbt ?? {})});
  }
  let solid = 0;
  let listed = 0;
  for (const c of cells) {
    if (c === 0) continue;
    listed++;
    if (palette[c - 1].id !== '') solid++;
  }
  return {
    size: [sx, sy, sz],
    palette,
    cells: Buffer.from(cells).toString('base64'),
    jigsaws,
    doors,
    entities,
    solid,
    listed,
  };
}

function paletteCode(palette, index, mapped, data, lootWanted, rel, loot = null) {
  const key = `${mapped.key}|${JSON.stringify(data ?? null)}|${loot ?? ''}`;
  if (index.has(key)) return index.get(key);
  const entry = {...mapped.state};
  if (data !== null) entry.data = data;
  if (loot !== null) entry.loot = loot;
  palette.push(entry);
  const code = palette.length;
  if (code > 254) throw new Error(`${rel}：调色板超 254 项`);
  index.set(key, code);
  return code;
}

function compileLoot(json) {
  const pools = [];
  for (const pool of json.pools ?? []) {
    const rolls = typeof pool.rolls === 'object'
      ? [pool.rolls.min ?? 1, pool.rolls.max ?? 1]
      : [pool.rolls ?? 1, pool.rolls ?? 1];
    let poolChance = 1;
    for (const c of pool.conditions ?? []) {
      const cond = ns(c.condition);
      if (cond === 'random_chance') poolChance *= c.chance ?? 1;
      if (cond === 'random_chance_with_looting') poolChance *= c.chance ?? 1;
      if (cond === 'table_bonus') poolChance *= (c.chances ?? [1])[0] ?? 1;
    }
    const entries = [];
    const walkEntry = (e, chance) => {
      const type = ns(e.type);
      const weight = e.weight ?? 1;
      let ch = chance;
      for (const c of e.conditions ?? []) {
        const cond = ns(c.condition);
        if (cond === 'random_chance' || cond === 'random_chance_with_looting') ch *= c.chance ?? 1;
        if (cond === 'table_bonus') ch *= (c.chances ?? [1])[0] ?? 1;
        if (cond === 'alternative') {
          for (const t of c.terms ?? []) {
            if (ns(t.condition) === 'random_chance') ch *= t.chance ?? 1;
          }
        }
      }
      if (type === 'item') {
        const entry = {item: e.name, weight, chance: ch, min: 1, max: 1};
        for (const f of e.functions ?? []) {
          if (ns(f.function) !== 'set_count') continue;
          if (typeof f.count === 'object') {
            entry.min = f.count.min ?? 1;
            entry.max = f.count.max ?? 1;
          } else {
            entry.min = f.count;
            entry.max = f.count;
          }
        }
        entries.push(entry);
      } else if (type === 'empty') {
        entries.push({item: '', weight, chance: ch, min: 0, max: 0});
      } else if (Array.isArray(e.children)) {
        for (const c of e.children) walkEntry(c, ch);
      }
    };
    for (const e of pool.entries ?? []) walkEntry(e, 1);
    pools.push({rolls, chance: poolChance, entries});
  }
  return pools;
}

function bake() {
  const blocksJson = JSON.parse(fs.readFileSync(path.join(PACK, 'blocks', 'vanilla_blocks.json'), 'utf8'));
  const defs = new Map(blocksJson.map((d) => [d.id, d]));
  const items = new Set(JSON.parse(fs.readFileSync(path.join(PACK, 'items', 'vanilla_items.json'), 'utf8'))
    .map((d) => d.id));
  const entityIds = new Set(fs.readdirSync(path.join(PACK, 'entities'))
    .filter((n) => n.endsWith('.tres')).map((n) => `minecraft:${n.slice(0, -5)}`));
  const templates = {};
  const lootWanted = new Set();
  for (const batch of BATCHES) {
    for (const file of walk(path.join(DATA, 'structure', ...batch.split('/'))).sort()) {
      const rel = path.relative(path.join(DATA, 'structure'), file).replace(/\\/g, '/').replace(/\.nbt$/, '');
      templates[rel] = bakeTemplate(file, rel, defs, items, entityIds, lootWanted);
    }
  }
  const loot = {};
  for (const id of [...lootWanted].sort()) {
    const file = `${path.join(DATA, 'loot_table', ...id.split('/'))}.json`;
    const pools = compileLoot(JSON.parse(fs.readFileSync(file, 'utf8')));
    for (const pool of pools) {
      pool.entries = pool.entries.filter((e) => e.item === '' || items.has(e.item));
    }
    loot[`minecraft:${id}`] = pools.filter((p) => p.entries.some((e) => e.item !== ''));
  }
  for (const [id, top] of Object.entries(LOOT_TOP_UP)) {
    const target = loot[`minecraft:${id}`];
    if (target === undefined || items.has(top.unless)) continue;
    for (const pool of top.pools) {
      const entries = pool.entries.filter((e) => items.has(e.item));
      if (entries.length > 0) target.push({...pool, entries});
    }
  }
  const pools = {};
  for (const id of POOLS) {
    const json = JSON.parse(fs.readFileSync(`${path.join(DATA, 'worldgen', 'template_pool', ...id.split('/'))}.json`, 'utf8'));
    const entries = [];
    for (const el of json.elements ?? []) {
      const e = el.element ?? {};
      const type = ns(e.element_type);
      const weight = el.weight ?? 1;
      if (type === 'empty_pool_element') {
        entries.push({weight});
        continue;
      }
      if (type === 'list_pool_element' && Array.isArray(e.elements)) {
        for (const sub of e.elements) {
          const s = sub.element ?? sub;
          if (ns(s.element_type) === 'empty_pool_element') continue;
          if (templates[ns(s.location)] !== undefined) {
            entries.push({weight, template: ns(s.location),
              projection: (s.projection ?? e.projection) === 'terrain_matching' ? 'terrain_matching' : 'rigid'});
          }
        }
        continue;
      }
      if ((type === 'legacy_single_pool_element' || type === 'single_pool_element') && e.location !== undefined &&
          templates[ns(e.location)] !== undefined) {
        entries.push({weight, template: ns(e.location),
          projection: e.projection === 'terrain_matching' ? 'terrain_matching' : 'rigid'});
        continue;
      }
      entries.push({weight});
    }
    pools[`minecraft:${id}`] = {
      fallback: json.fallback === undefined ? '' : ns(json.fallback),
      entries,
    };
  }
  const structures = {};
  for (const id of STRUCTURES) {
    const json = JSON.parse(fs.readFileSync(path.join(DATA, 'worldgen', 'structure', `${id}.json`), 'utf8'));
    const out = {type: ns(json.type)};
    if (ns(json.type) === 'jigsaw') {
      out.start_pool = ns(json.start_pool);
      out.max_distance = json.max_distance_from_center ?? 0;
      out.size = json.size ?? 0;
      out.terrain_adaptation = json.terrain_adaptation ?? 'none';
    }
    structures[`minecraft:${id}`] = out;
  }
  const doc = {
    _source: 'jar client-1.21.4 data/minecraft/structure（village/plains 非僵尸件、village/common 实体件、igloo、pillager_outpost、ruined_portal）+ worldgen/template_pool + worldgen/structure + loot_table/chests；工具 tools/bake-vanilla-structures.mjs；cells 为 base64 稠密格（0 = 未列 / 保留原地形，n = palette[n-1]，id 为空串即空气）；方块属性按包内方块定义压缩（门上下两格各带 half、wall_torch→torch.attach=wall、梯子 facing 取反面对墙、床 part→half、板 / 栏杆连接→axis / type、水与岩浆 level 0→8）；拼图块取 final_state 入格并另存 jigsaws；list 池元素摊平；战利品表压成 rolls 范围 + 权重条目，仅保留包内已注册物品；甘蔗未注册时制图师箱子在原版池之外另加一池保底纸 ×12',
    templates,
    pools,
    structures,
    loot,
  };
  return JSON.stringify(doc, null, 1) + '\n';
}

function verify() {
  if (!fs.existsSync(OUT_FILE)) {
    console.error('verify FAIL: structures/vanilla_structures.json 不存在（先跑无参烘焙）');
    return false;
  }
  const want = bake();
  const got = fs.readFileSync(OUT_FILE, 'utf8');
  if (got !== want) {
    console.error('verify FAIL: structures/vanilla_structures.json 与内存重烘不一致（重跑 bake）');
    return false;
  }
  const mf = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  if (mf.files[OUT_REL] !== sha1(OUT_FILE)) {
    console.error(`verify FAIL: bake-manifest.json 的 ${OUT_REL} 指纹与磁盘不一致（重跑 bake）`);
    return false;
  }
  const doc = JSON.parse(got);
  const total = Object.values(doc.templates).reduce((s, t) => s + t.listed, 0);
  console.log(`verify OK: ${Object.keys(doc.templates).length} 个模板（${total} 格）· ${Object.keys(doc.pools).length} 个模板池 · ` +
    `${Object.keys(doc.loot).length} 张战利品表 · ${Buffer.byteLength(got)} B`);
  return true;
}

function write() {
  const text = bake();
  fs.mkdirSync(path.dirname(OUT_FILE), {recursive: true});
  fs.writeFileSync(OUT_FILE, text);
  const doc = JSON.parse(text);
  const totals = Object.values(doc.templates);
  if (fs.existsSync(MANIFEST)) {
    const mf = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
    mf.files[OUT_REL] = sha1(OUT_FILE);
    fs.writeFileSync(MANIFEST, JSON.stringify(mf, null, 2) + '\n');
  }
  console.log(`baked: ${totals.length} templates -> ${OUT_REL}（${totals.reduce((s, t) => s + t.listed, 0)} 格 / ` +
    `${totals.reduce((s, t) => s + t.jigsaws.length, 0)} 拼图块 / ${totals.reduce((s, t) => s + t.entities.length, 0)} 实体）`);
  console.log(`pools: ${Object.keys(doc.pools).length} · structures: ${Object.keys(doc.structures).length} · loot tables: ${Object.keys(doc.loot).length}`);
  console.log(`${OUT_REL}: ${Buffer.byteLength(text)} B sha1=${sha1(OUT_FILE)}`);
}

extractJar(findJar(process.argv.slice(2)));
if (process.argv.includes('--verify')) {
  process.exit(verify() ? 0 : 1);
}
write();
