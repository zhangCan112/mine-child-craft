#!/usr/bin/env node
'use strict';
/* bake-vanilla-recipes.mjs — 票 W3-04 契约 4：配方 + 物品标签烘焙器（Node >= 20，零依赖）
   输入 raw/recipe 递归全部 JSON + raw/tags/item 递归全部 JSON（jar 1.21.4 解包产物）
   输出 packs/vanilla/recipes/vanilla_recipes.json（Array[Dictionary]，文件名序 = 注册序）
       + packs/vanilla/tags/vanilla_item_tags.json（[{tag, ids}]，只保留 minecraft: 命名空间）
   收录：crafting_shaped / crafting_shapeless / smelting；其余类型跳过计数。
   原料形态："#tag" 字符串 / {"tag"} / {"item"} 对象 → 归一；值数组（jar 键/成分的多物品
   形态，如火把 X=煤或木炭）→ 归一为合成标签 "#minecraft:_bake/<sha1-8>"（随 tags 表登记），
   不按未知形式跳过——否则火把等 12 条含数组 key 的配方（含第一天配方）会被误跳（票面偏差，
   已记实测记录）。真正未知形式 → 跳过 + 计 unknown_ingredient + 写 .scratch 清单。
   票 W5-03 契约 2：SMELT 的 xp 改读 jar experience；末尾追加 FUEL 条目
   （tools/vanilla_fuel_table.json，V#28/V#139）。
   --verify：重算 sha1 比 bake-manifest.json + 重算四计数打印 {shaped, shapeless, smelting,
   skipped, fuel}，和 ≠ 1370 → exit 1。 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const PACK = path.join(GODOT_DIR, 'packs', 'vanilla');
const RAW = path.join(PACK, 'raw');
const OUT_RECIPES = path.join(PACK, 'recipes', 'vanilla_recipes.json');
const OUT_TAGS = path.join(PACK, 'tags', 'vanilla_item_tags.json');
const FUEL_TABLE = path.join(GODOT_DIR, 'tools', 'vanilla_fuel_table.json');
const SKIPPED_MD = path.join(GODOT_DIR, '..', '.scratch', 'mc-engine', 'recipes-skipped.md');
const TOTAL_EXPECTED = 1370;
const ACCEPTED = new Set(['minecraft:crafting_shaped', 'minecraft:crafting_shapeless', 'minecraft:smelting']);
const sha1 = (p) => createHash('sha1').update(fs.readFileSync(p)).digest('hex');

function walkJson(dir, prefix, out) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.isDirectory()) walkJson(path.join(dir, e.name), `${prefix}${e.name}/`, out);
    else if (e.name.endsWith('.json')) out.push({file: `${prefix}${e.name}`, p: path.join(dir, e.name)});
  }
}

// 原料形态归一：返回 {kind: 'id'|'tag'|'syn', value} 或 null（未知形式）
// syn = 值数组 → 合成标签（value = 标签全名），需要登记进 tags 表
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
  const recipeFiles = [];
  walkJson(path.join(RAW, 'recipe'), '', recipeFiles); // 文件名排序 = 注册序（_collect_data 同口径）
  const counts = {shaped: 0, shapeless: 0, smelting: 0, skipped: 0, unknown_ingredient: 0};
  const skippedLines = ['# recipes-skipped.md — 烘焙跳过清单（bake-vanilla-recipes.mjs 追加制）', ''];
  const synTags = new Map(); // 合成标签 → ids（数组形态原料归一产物）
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
    if (type === 'minecraft:crafting_shaped') {
      const key = {};
      let bad = null;
      for (const [ch, v] of Object.entries(j.key || {})) {
        const n = normIngredient(v, synTags);
        if (n === null) { bad = ['key', v]; break; }
        key[ch] = n.value; // 'tag' 形态已带 "#syn" 前缀，id 原样
      }
      if (bad) { unknown(...bad); continue; }
      const pattern = (j.pattern || []).map(String);
      if (pattern.length === 0) { unknown('pattern', j.pattern); continue; }
      recipes.push({
        kind: 'CRAFT_SHAPED', pattern, key,
        result_id: String(result.id),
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
        kind: 'CRAFT_SHAPELESS', ingredients,
        result_id: String(result.id),
        result_count: Number(result.count ?? 1),
      });
      counts.shapeless++;
    } else {
      const n = normIngredient(j.ingredient, synTags);
      if (n === null) { unknown('ingredient', j.ingredient); continue; }
      recipes.push({
        kind: 'SMELT',
        input: n.value,
        result_id: String(result.id),
        result_count: Number(result.count ?? 1),
        xp: Number(j.experience ?? 0), // 票 W5-03 契约 2：xp 读 jar experience（熟猪排/牛排 0.35、铁矿 0.7）
        cook_ticks: Number(j.cookingtime ?? 200),
      });
      counts.smelting++;
    }
  }
  // 票 W5-03 契约 2：末尾追加 FUEL 条目（jar 无 fuel 表 V#139 → tools/vanilla_fuel_table.json）
  const fuel = JSON.parse(fs.readFileSync(FUEL_TABLE, 'utf8'));
  for (const f of fuel) {
    recipes.push({kind: 'FUEL', input: String(f.input), burn_ticks: Number(f.burn_ticks)});
  }

  // 物品标签：raw/tags/item/** → [{tag, ids}]，只保留 minecraft: 命名空间；
  // 嵌套 "#tag" 引用递归展开（jar 1.21.4 的 *_tool_materials 等即引用 #planks）；
  // 合成标签一并登记
  const tagRaw = new Map(); // tag 全名 → 原始 values（含 # 引用）
  const tagEntries = [];
  const tagFiles = [];
  walkJson(path.join(RAW, 'tags', 'item'), '', tagFiles);
  for (const {file, p} of tagFiles) {
    // jar tags/item 根即 minecraft 命名空间（walkJson 前缀为空），file 形如 "planks.json"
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
    if (seen.has(tag)) return []; // 环引用防御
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

  fs.mkdirSync(path.join(PACK, 'recipes'), {recursive: true});
  fs.mkdirSync(path.join(PACK, 'tags'), {recursive: true});
  fs.writeFileSync(OUT_RECIPES, JSON.stringify(recipes, null, 2) + '\n');
  fs.writeFileSync(OUT_TAGS, JSON.stringify(tagEntries, null, 2) + '\n');
  fs.mkdirSync(path.dirname(SKIPPED_MD), {recursive: true});
  fs.writeFileSync(SKIPPED_MD, skippedLines.join('\n') + '\n');

  // bake-manifest.json 追加（保留 bake-vanilla-blocks 的既有条目，只增不删）
  const mfPath = path.join(PACK, 'bake-manifest.json');
  const mf = fs.existsSync(mfPath)
    ? JSON.parse(fs.readFileSync(mfPath, 'utf8'))
    : {generated_at: '', note: '', files: {}};
  mf.generated_at = new Date().toISOString();
  mf.files['recipes/vanilla_recipes.json'] = sha1(OUT_RECIPES);
  mf.files['tags/vanilla_item_tags.json'] = sha1(OUT_TAGS);
  mf.files['../../tools/vanilla_fuel_table.json'] = sha1(FUEL_TABLE); // 相对 PACK（verify 的 path.join(PACK, rel) 口径）
  delete mf.files['../tools/vanilla_fuel_table.json']; // 清理先前误写相对层级的键
  delete mf.files['tools/vanilla_fuel_table.json'];
  fs.writeFileSync(mfPath, JSON.stringify(mf, null, 2) + '\n');
  console.log(`baked: ${recipes.length} recipes -> recipes/vanilla_recipes.json`);
  console.log(`baked: ${tagEntries.length} tags -> tags/vanilla_item_tags.json`);
  console.log(JSON.stringify({
    shaped: counts.shaped, shapeless: counts.shapeless, smelting: counts.smelting,
    skipped: counts.skipped, unknown_ingredient: counts.unknown_ingredient,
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
  // 四计数复核（直接重算，独立于产物文件）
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
