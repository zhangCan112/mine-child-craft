import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'godot', '.cache', 'jar', 'data', 'minecraft', 'loot_table', 'entities');
const OUT = join(ROOT, 'godot', 'packs', 'vanilla', 'loot', 'entities');
const IDS = ['zombie', 'zombie_villager', 'husk', 'drowned', 'skeleton', 'stray', 'bogged',
  'creeper', 'spider', 'enderman', 'witch', 'slime', 'slime_medium', 'slime_small',
  'phantom', 'creaking',
  'cow', 'mooshroom', 'pig', 'sheep', 'chicken', 'rabbit', 'bat', 'wolf', 'fox',
  'llama', 'polar_bear', 'goat', 'panda', 'armadillo', 'ocelot', 'parrot', 'horse', 'donkey',
  'frog', 'bee',
  'cod', 'salmon', 'tropical_fish', 'pufferfish', 'squid', 'dolphin', 'turtle', 'axolotl'];

let ids = IDS;
const idsIdx = process.argv.indexOf('--ids');
if (idsIdx >= 0) ids = process.argv[idsIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);

function bake(json) {
  const out = [];
  for (const pool of json.pools ?? []) {
    if (pool.conditions?.some((c) => c?.predicate?.type_specific?.type === 'minecraft:slime'
      && c.predicate.type_specific.size !== 1)) continue;
    if (pool.conditions?.some((c) => c.condition === 'minecraft:damage_source_properties')) continue;
    const items = (pool.entries ?? []).filter((e) => e.type === 'minecraft:item');
    if (!items.length) continue;
    const unique = [...new Set(items.map((e) => e.name))];
    const split = unique.length > 1;
    for (const name of unique) {
      const entry = items.find((e) => e.name === name);
      const e = parseEntry(entry, pool);
      if (!e) continue;
      if (split) e.chance = poolChance(pool) / unique.length;
      out.push(e);
      if (!split) break;
    }
  }
  return out;
}

function poolChance(pool) {
  let chance = 1.0;
  for (const c of pool.conditions ?? []) {
    if (c.condition === 'minecraft:random_chance_with_enchanted_bonus') chance = c.unenchanted_chance;
    if (c.condition === 'minecraft:random_chance') chance = c.chance;
  }
  return chance;
}

function isOnFireCond(c) {
  if (!c || c.condition !== 'minecraft:entity_properties') return false;
  const p = c.predicate ?? {};
  if (p.flags?.is_on_fire === true) return true;
  return p.type_specific?.on_fire === true;
}

function smeltConditionOnFire(fn) {
  for (const c of fn.conditions ?? []) {
    if (isOnFireCond(c)) return true;
    if (c.condition === 'minecraft:any_of' && (c.terms ?? []).some(isOnFireCond)) return true;
  }
  return false;
}

function buildSmeltMap() {
  const dir = join(ROOT, 'godot', '.cache', 'jar', 'data', 'minecraft', 'recipe');
  const map = {};
  if (!existsSync(dir)) return map;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || f.includes('_from_')) continue;
    let j;
    try { j = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { continue; }
    if (j?.type !== 'minecraft:smelting') continue;
    const ing = j.ingredient;
    const ids = typeof ing === 'string' ? [ing] : Array.isArray(ing) ? ing : [];
    if (ids.length !== 1) continue;
    const out = j.result?.id ?? j.result;
    if (typeof out === 'string') map[ids[0]] = out;
  }
  return map;
}
const SMELT = buildSmeltMap();

function parseEntry(itemEntry, pool) {
  let requiresPlayer = false;
  for (const c of pool.conditions ?? []) {
    if (c.condition === 'minecraft:killed_by_player') requiresPlayer = true;
  }
  let min = 1;
  let max = 1;
  let looting = 0;
  for (const f of itemEntry.functions ?? []) {
    if (f.function === 'minecraft:set_count') {
      if (typeof f.count === 'number') { min = max = Math.floor(f.count); }
      else { min = Math.floor(f.count.min); max = Math.floor(f.count.max); }
    }
    if (f.function === 'minecraft:enchanted_count_increase' && typeof f.count?.max === 'number') {
      looting = Math.floor(f.count.max);
    }
  }
  return {item: itemEntry.name, min, max, chance: poolChance(pool),
    requires_player_kill: requiresPlayer, looting_bonus: looting,
    ...(SMELT[itemEntry.name] && (itemEntry.functions ?? []).some((f) =>
      f.function === 'minecraft:furnace_smelt' && smeltConditionOnFire(f))
      ? {cooked_item: SMELT[itemEntry.name]} : {})};
}

mkdirSync(OUT, {recursive: true});
const verify = process.argv.includes('--verify');
let problems = [];
for (const id of ids) {
  const src = join(SRC, `${id === 'slime_medium' || id === 'slime_small' ? 'slime' : id}.json`);
  if (!existsSync(src)) { problems.push(`${id}: 源表缺失 ${src}`); continue; }
  const table = bake(JSON.parse(readFileSync(src, 'utf8')));
  const dst = join(OUT, `${id}.json`);
  const text = JSON.stringify(table, null, 2) + '\n';
  if (verify) {
    if (!existsSync(dst)) problems.push(`${id}: 产物缺失 ${dst}`);
    else if (readFileSync(dst, 'utf8') !== text) problems.push(`${id}: 产物与源烘结果不一致`);
    continue;
  }
  writeFileSync(dst, text);
}
if (verify) {
  if (problems.length) { console.error('VERIFY FAIL:\n' + problems.join('\n')); process.exit(1); }
  console.log(`bake-entity-loot --verify OK：${ids.length} 表与源一致`);
} else {
  console.log(`bake-entity-loot：写入 ${ids.length} 表 → ${OUT}`);
}
