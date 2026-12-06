// bake-entity-loot.mjs — 票 W8-03：从 jar loot_table/entities/*.json 烘精简掉落表到
// packs/vanilla/loot/entities/<id>.json（14+2 张，slime 按尺寸拆 slime/slime_medium/slime_small）。
// 精简条目：{item, min, max, chance, requires_player_kill, looting_bonus}
//   set_count uniform {min,max} → min/max（floor）；enchanted_count_increase → looting_bonus（每级 max）
//   killed_by_player → requires_player_kill；random_chance_with_enchanted_bonus → unenchanted_chance
//   其他条件（frog / smelts / music disc tag / fishing_patrol）按票提示忽略；tag 条目跳过。
// 用法：node tools/bake-entity-loot.mjs [--verify]
//   源：godot/.cache/jar/data/minecraft/loot_table/entities/
import {readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'godot', '.cache', 'jar', 'data', 'minecraft', 'loot_table', 'entities');
const OUT = join(ROOT, 'godot', 'packs', 'vanilla', 'loot', 'entities');
const IDS = ['zombie', 'zombie_villager', 'husk', 'drowned', 'skeleton', 'stray', 'bogged',
  'creeper', 'spider', 'enderman', 'witch', 'slime', 'slime_medium', 'slime_small',
  'phantom', 'creaking'];
// 票 W9-01 契约 6：--ids 子集烘（缺省仍 16 敌对）
let ids = IDS;
const idsIdx = process.argv.indexOf('--ids');
if (idsIdx >= 0) ids = process.argv[idsIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);

function bake(json) {
  const out = [];
  for (const pool of json.pools ?? []) {
    if (pool.conditions?.some((c) => c?.predicate?.type_specific?.type === 'minecraft:slime'
      && c.predicate.type_specific.size !== 1)) continue; // 非小号史莱姆 → 该池不出
    const items = (pool.entries ?? []).filter((e) => e.type === 'minecraft:item');
    if (!items.length) continue; // tag 条目（音乐碟等）跳过
    // 同池多 item 条目 = 池内均匀三选一（zombie 稀有铁锭/胡萝卜/马铃薯）：唯一名各摊池 chance/n；
    // 同名重复条目（slime 的 frog 互斥分支）只取首个整池 chance
    const unique = [...new Set(items.map((e) => e.name))];
    const split = unique.length > 1;
    for (const name of unique) {
      const entry = items.find((e) => e.name === name);
      const e = parseEntry(entry, pool);
      if (!e) continue;
      if (split) e.chance = poolChance(pool) / unique.length;
      out.push(e);
      if (!split) break; // 同名重复只取首个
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
    requires_player_kill: requiresPlayer, looting_bonus: looting};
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
