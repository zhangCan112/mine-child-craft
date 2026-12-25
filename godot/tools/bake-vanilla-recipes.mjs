#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const RAW = path.join(PACK, 'raw');
const OUT_RECIPES = path.join(PACK, 'recipes', 'vanilla_recipes.json');
const OUT_TAGS = path.join(PACK, 'tags', 'vanilla_item_tags.json');
const ITEMS_JSON = path.join(PACK, 'items', 'vanilla_items.json');
const FUEL_TABLE = path.join(GODOT_DIR, 'tools', 'vanilla_fuel_table.json');
const SKIPPED_MD = path.join(GODOT_DIR, '..', '.scratch', 'mc-engine', 'recipes-skipped.md');
const TOTAL_EXPECTED = 1370;
const ACCEPTED = new Set(['minecraft:crafting_shaped', 'minecraft:crafting_shapeless', 'minecraft:smelting']);
const PLANKS_FALLBACK = new Set([
  'minecraft:birch_planks', 'minecraft:spruce_planks', 'minecraft:jungle_planks',
  'minecraft:acacia_planks', 'minecraft:dark_oak_planks', 'minecraft:pale_oak_planks',
]);
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

function walkJson(dir, prefix, out) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.isDirectory()) walkJson(path.join(dir, e.name), `${prefix}${e.name}/`, out);
    else if (e.name.endsWith('.json')) out.push({file: `${prefix}${e.name}`, p: path.join(dir, e.name)});
  }
}

function normIngredient(v, synTags) {
  if (typeof v === 'string') {
    if (v.startsWith('#')) return {kind: 'tag', value: v};
    return {kind: 'id', value: v};
  }
  if (Array.isArray(v)) {
    if (v.length === 0) return null;
    const ids = v.map(String).sort();
    for (const id of ids) if (!/^[a-z0-9._-]+:[a-z0-9/._-]+$/.test(id)) return null;
    const key = createHash('sha1').update(ids.join('\n')).digest('hex').slice(0, 8);
    const tag = `minecraft:_bake/${key}`;
    synTags.set(tag, ids);
    return {kind: 'tag', value: `#${tag}`};
  }
  if (v !== null && typeof v === 'object') {
    if (typeof v.tag === 'string') return {kind: 'tag', value: `#${v.tag}`};
    if (typeof v.item === 'string') return {kind: 'id', value: v.item};
  }
  return null;
}

function bake() {
  const registeredItems = fs.existsSync(ITEMS_JSON)
    ? new Set(JSON.parse(fs.readFileSync(ITEMS_JSON, 'utf8')).map((i) => String(i.id)))
    : null;
  const recipeFiles = [];
  walkJson(path.join(RAW, 'recipe'), '', recipeFiles);
  const counts = {shaped: 0, shapeless: 0, smelting: 0, skipped: 0, unknown_ingredient: 0, unregistered_result: 0,
    dead_ingredient: 0};
  const skippedLines = ['# recipes-skipped.md — 烘焙跳过清单（bake-vanilla-recipes.mjs 追加制）', ''];
  const synTags = new Map();
  const recipes = [];
  for (const {file, p} of recipeFiles) {
    let j;
    try {
      j = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      counts.skipped++;
      counts.unknown_ingredient++;
      skippedLines.push(`- ${file}: JSON 解析失败`);
      continue;
    }
    const type = String(j.type || '');
    if (!ACCEPTED.has(type)) {
      counts.skipped++;
      skippedLines.push(`- ${file}: 类型 ${type || '(缺)'} 不收录`);
      continue;
    }
    const unknown = (what, v) => {
      counts.skipped++;
      counts.unknown_ingredient++;
      skippedLines.push(`- ${file}: ${what} 未知形式 ${JSON.stringify(v).slice(0, 120)}`);
    };
    const result = j.result;
    if (result === null || typeof result !== 'object' || typeof result.id !== 'string') {
      unknown('result', result);
      continue;
    }
    let resultId = String(result.id);
    if (registeredItems !== null && !registeredItems.has(resultId)) {
      if (type === 'minecraft:crafting_shapeless' && PLANKS_FALLBACK.has(resultId)
          && registeredItems.has('minecraft:oak_planks')) {
        resultId = 'minecraft:oak_planks';
      } else {
        counts.skipped++;
        counts.unregistered_result++;
        skippedLines.push(`- ${file}: 产物未注册 ${resultId}`);
        continue;
      }
    }
    if (type === 'minecraft:crafting_shaped') {
      const key = {};
      let bad = null;
      for (const [ch, v] of Object.entries(j.key || {})) {
        const n = normIngredient(v, synTags);
        if (n === null) { bad = ['key', v]; break; }
        key[ch] = n.value;
      }
      if (bad) { unknown(...bad); continue; }
      const pattern = (j.pattern || []).map(String);
      if (pattern.length === 0) { unknown('pattern', j.pattern); continue; }
      recipes.push({
        kind: 'CRAFT_SHAPED', pattern, key, file,
        result_id: resultId,
        result_count: Number(result.count ?? 1),
      });
      counts.shaped++;
    } else if (type === 'minecraft:crafting_shapeless') {
      const ingredients = [];
      let bad = null;
      for (const v of j.ingredients || []) {
        const n = normIngredient(v, synTags);
        if (n === null) { bad = ['ingredients', v]; break; }
        ingredients.push(n.value);
      }
      if (bad) { unknown(...bad); continue; }
      if (ingredients.length === 0) { unknown('ingredients', j.ingredients); continue; }
      recipes.push({
        kind: 'CRAFT_SHAPELESS', ingredients, file,
        result_id: resultId,
        result_count: Number(result.count ?? 1),
      });
      counts.shapeless++;
    } else {
      const n = normIngredient(j.ingredient, synTags);
      if (n === null) { unknown('ingredient', j.ingredient); continue; }
      recipes.push({
        kind: 'SMELT',
        input: n.value,
        file,
        result_id: resultId,
        result_count: Number(result.count ?? 1),
        xp: Number(j.experience ?? 0),
        cook_ticks: Number(j.cookingtime ?? 200),
      });
      counts.smelting++;
    }
  }
  const fuel = JSON.parse(fs.readFileSync(FUEL_TABLE, 'utf8'));
  for (const f of fuel) {
    recipes.push({kind: 'FUEL', input: String(f.input), burn_ticks: Number(f.burn_ticks)});
  }
  const tagRaw = new Map();
  const tagEntries = [];
  const tagFiles = [];
  walkJson(path.join(RAW, 'tags', 'item'), '', tagFiles);
  for (const {file, p} of tagFiles) {
    let j;
    try {
      j = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch {
      skippedLines.push(`- tags/${file}: JSON 解析失败，标签跳过`);
      continue;
    }
    const arr = Array.isArray(j) ? j : (Array.isArray(j.values) ? j.values : null);
    if (arr === null) {
      skippedLines.push(`- tags/${file}: 结构非数组，标签跳过`);
      continue;
    }
    tagRaw.set(`minecraft:${file.slice(0, -5)}`, arr.map(String));
  }
  const resolveTag = (tag, seen) => {
    if (seen.has(tag)) return [];
    seen.add(tag);
    const out = [];
    for (const v of tagRaw.get(tag) || []) {
      if (v.startsWith('#')) out.push(...resolveTag(v.slice(1), seen));
      else out.push(v);
    }
    return out;
  };
  for (const tag of [...tagRaw.keys()].sort()) {
    const ids = [...new Set(resolveTag(tag, new Set()))];
    tagEntries.push({tag, ids});
  }
  for (const tag of [...synTags.keys()].sort()) tagEntries.push({tag, ids: synTags.get(tag)});
  tagEntries.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  const tagMembers = new Map(tagEntries.map((t) => [t.tag, t.ids]));
  const live = (spec) => {
    const s = String(spec);
    if (s.startsWith('#')) return (tagMembers.get(s.slice(1)) || []).some((id) => registeredItems.has(id));
    return registeredItems.has(s);
  };
  const kept = [];
  for (const r of recipes) {
    if (r.file !== undefined) {
      const specs = r.kind === 'CRAFT_SHAPED' ? Object.values(r.key)
        : (r.kind === 'CRAFT_SHAPELESS' ? r.ingredients : [r.input]);
      const dead = registeredItems === null ? [] : specs.filter((s) => !live(s));
      const file = r.file;
      delete r.file;
      if (dead.length > 0) {
        counts.skipped++;
        counts.dead_ingredient++;
        counts[r.kind === 'CRAFT_SHAPED' ? 'shaped' : r.kind === 'CRAFT_SHAPELESS' ? 'shapeless' : 'smelting']--;
        skippedLines.push(`- ${file}: 材料未注册 ${dead.join(', ')}`);
        continue;
      }
    }
    kept.push(r);
  }
  recipes.length = 0;
  recipes.push(...kept);
  fs.mkdirSync(path.join(PACK, 'recipes'), {recursive: true});
  fs.mkdirSync(path.join(PACK, 'tags'), {recursive: true});
  fs.writeFileSync(OUT_RECIPES, JSON.stringify(recipes, null, 2) + '\n');
  fs.writeFileSync(OUT_TAGS, JSON.stringify(tagEntries, null, 2) + '\n');
  fs.mkdirSync(path.dirname(SKIPPED_MD), {recursive: true});
  fs.writeFileSync(SKIPPED_MD, skippedLines.join('\n') + '\n');
  const mfPath = path.join(PACK, 'bake-manifest.json');
  const mf = fs.existsSync(mfPath)
    ? JSON.parse(fs.readFileSync(mfPath, 'utf8'))
    : {generated_at: '', note: '', files: {}};
  for (const key of Object.keys(mf.files)) {
    if (key.includes('vanilla_fuel_table.json')) delete mf.files[key];
  }
  mf.generated_at = new Date().toISOString();
  mf.files['recipes/vanilla_recipes.json'] = sha1(OUT_RECIPES);
  mf.files['tags/vanilla_item_tags.json'] = sha1(OUT_TAGS);
  fs.writeFileSync(mfPath, JSON.stringify(mf, null, 2) + '\n');
  console.log(`baked: ${recipes.length} recipes -> recipes/vanilla_recipes.json`);
  console.log(`baked: ${tagEntries.length} tags -> tags/vanilla_item_tags.json`);
  console.log(JSON.stringify({
    shaped: counts.shaped, shapeless: counts.shapeless, smelting: counts.smelting,
    skipped: counts.skipped, unknown_ingredient: counts.unknown_ingredient,
    unregistered_result: counts.unregistered_result, dead_ingredient: counts.dead_ingredient,
    fuel: fuel.length,
    sum: counts.shaped + counts.shapeless + counts.smelting + counts.skipped,
  }));
}

function verify() {
  const mfPath = path.join(PACK, 'bake-manifest.json');
  if (!fs.existsSync(mfPath)) {
    console.error('verify FAIL: bake-manifest.json 不存在（先跑无参烘焙）');
    return false;
  }
  const recipeFiles = [];
  walkJson(path.join(RAW, 'recipe'), '', recipeFiles);
  const counts = {shaped: 0, shapeless: 0, smelting: 0, skipped: 0};
  for (const {p} of recipeFiles) {
    let j = null;
    try { j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { counts.skipped++; continue; }
    const type = String(j.type || '');
    if (type === 'minecraft:crafting_shaped') counts.shaped++;
    else if (type === 'minecraft:crafting_shapeless') counts.shapeless++;
    else if (type === 'minecraft:smelting') counts.smelting++;
    else counts.skipped++;
  }
  const sum = counts.shaped + counts.shapeless + counts.smelting + counts.skipped;
  const fuel = JSON.parse(fs.readFileSync(FUEL_TABLE, 'utf8')).length;
  console.log(JSON.stringify({...counts, fuel}));
  if (sum !== TOTAL_EXPECTED) {
    console.error(`verify FAIL: 四计数和 ${sum} != ${TOTAL_EXPECTED}`);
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
  console.log(`verify OK: sum=${sum}, fuel=${fuel}, ${Object.keys(mf.files).length} files sha1 全部一致`);
  return true;
}

if (process.argv.includes('--verify')) {
  process.exit(verify() ? 0 : 1);
}
bake();
