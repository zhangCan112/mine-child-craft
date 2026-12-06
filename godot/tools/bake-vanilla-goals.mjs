#!/usr/bin/env node
'use strict';
/* bake-vanilla-goals.mjs — 票 W7-04 契约 3：
   读 .cache/bedrock-samples/behavior_pack/entities/<id>.json（带 // 注释，先剥）
   → components ∪ component_groups 的 minecraft:behavior.*（priority 整数）
   → BEHAVIOR_MAP（单源 = packs/vanilla/goals/goal_registry.json 的 behavior_map 段）
   → packs/vanilla/goals/fragments/<id>.json：[{goal, priority, params}]
   → 合并 docs/mc-base/facts/goal-priorities.md（R16 复核表：bedrock 优先级 | 表3 §2 对照 | 偏差）。
   优先级不手抄：bedrock 为唯一落值源（R2）；表3 §2 只在 bedrock 缺该 behavior 时回退（标 source: yarn-table3）。
   用法：node tools/bake-vanilla-goals.mjs [--verify] */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GODOT = path.join(ROOT, 'godot');
const CACHE = path.join(GODOT, '.cache', 'bedrock-samples', 'behavior_pack', 'entities');
const OUT_DIR = path.join(GODOT, 'packs', 'vanilla', 'goals', 'fragments');
const REGISTRY = JSON.parse(fs.readFileSync(path.join(GODOT, 'packs', 'vanilla', 'goals', 'goal_registry.json'), 'utf8'));
const BEHAVIOR_MAP = REGISTRY.behavior_map;
const FACTS = path.join(ROOT, 'docs', 'mc-base', 'facts', 'goal-priorities.md');

const HOSTILES = ['zombie', 'husk', 'drowned', 'zombie_villager', 'skeleton', 'stray', 'bogged',
	'creeper', 'spider', 'enderman', 'witch', 'slime', 'phantom', 'creaking'];

// 票 W9-01 契约 3：--all = 42 全集（14 敌对 + 28 被动/中性/水生，计划 §1.1 表行序）
const PASSIVES = ['cow', 'mooshroom', 'pig', 'sheep', 'chicken', 'rabbit', 'bat', 'wolf', 'fox',
	'llama', 'polar_bear', 'goat', 'panda', 'armadillo', 'ocelot', 'parrot', 'horse', 'donkey',
	'frog', 'bee', 'cod', 'salmon', 'tropical_fish', 'pufferfish', 'squid', 'dolphin', 'turtle',
	'axolotl'];

// 票 W9-01 契约 3：Tempt 物品表（数据不是 goal 逻辑；与计划 §1.1 / 表3 §2 一致，
// 只列 vanilla_items.json 已登记的 id——登记核实见票契约 1）
const TEMPT_ITEMS = {
	cow: ['minecraft:wheat'],
	mooshroom: ['minecraft:wheat'],
	sheep: ['minecraft:wheat'],
	pig: ['minecraft:carrot', 'minecraft:potato', 'minecraft:beetroot'],
	chicken: ['minecraft:wheat_seeds'],
	rabbit: ['minecraft:wheat_seeds', 'minecraft:carrot'],
	wolf: ['minecraft:bone'],
};

// 表3 §2 通用模板（对照基线；只在 bedrock 缺该 behavior 时回退，标 source: yarn-table3）
const TABLE3 = {
	Float: 0, attack: 1, HurtByTarget: 1, NearestAttackableTarget: 2,
	'Swell/快走': 2, RandomStroll: 3, LookAtPlayer: 4, RandomLookAround: 4,
};

function stripComments(src) {
	let out = '';
	let i = 0;
	let inStr = false;
	let q = '';
	while (i < src.length) {
		const c = src[i];
		if (inStr) {
			out += c;
			if (c === '\\') { out += src[i + 1]; i += 2; continue; }
			if (c === q) inStr = false;
			i += 1; continue;
		}
		if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i += 1; continue; }
		if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1; i += 2; continue; }
		if (c === '"' || c === "'") { inStr = true; q = c; }
		out += c;
		i += 1;
	}
	return out;
}

function behaviorsOf(id) {
	const file = path.join(CACHE, `${id}.json`);
	if (!fs.existsSync(file)) return {mapped: [], unmapped: [], missing: true};
	const j = JSON.parse(stripComments(fs.readFileSync(file, 'utf8')));
	const e = j['minecraft:entity'];
	const comps = {...(e.components || {})};
	for (const g of Object.values(e.component_groups || {})) Object.assign(comps, g.components || {});
	const mapped = [];
	const unmapped = [];
	for (const k of Object.keys(comps)) {
		if (!k.startsWith('minecraft:behavior.')) continue;
		const short = k.slice('minecraft:behavior.'.length);
		const goal = BEHAVIOR_MAP[short];
		const p = comps[k].priority;
		if (goal !== undefined) {
			mapped.push({behavior: short, goal, priority: typeof p === 'number' ? p : -1});
		} else {
			unmapped.push({behavior: short, priority: typeof p === 'number' ? p : -1});
		}
	}
	mapped.sort((a, b) => a.priority - b.priority || a.goal.localeCompare(b.goal));
	return {mapped, unmapped, missing: false};
}

function writeFragments(ids) {
	fs.mkdirSync(OUT_DIR, {recursive: true});
	const rows = [];
	const allUnmapped = [];
	for (const id of ids) {
		const {mapped, unmapped, missing} = behaviorsOf(id);
		if (missing) {
			rows.push({id, missing: true, goals: [], unmapped: []});
			allUnmapped.push(`${id}: <entity.json 缺失>`);
			continue;
		}
		// 票 W9-01 契约 3：Tempt 条目 params 写 items（TEMPT_ITEMS 常量注入，数据非逻辑）
		const frag = mapped.map((m) => ({
			goal: m.goal,
			priority: m.priority,
			params: m.goal === 'Tempt' && TEMPT_ITEMS[id] ? {items: TEMPT_ITEMS[id]} : {},
		}));
		fs.writeFileSync(path.join(OUT_DIR, `${id}.json`),
			JSON.stringify({_source: 'bedrock-samples behavior_pack/entities（票 W7-04 契约 3，不手抄；Tempt items 注入票 W9-01 契约 3）', id, goals: frag}, null, '\t') + '\n', 'utf8');
		rows.push({id, missing: false, goals: mapped, unmapped});
		for (const u of unmapped) allUnmapped.push(`${id}: ${u.behavior} p=${u.priority}`);
	}
	return {rows, allUnmapped};
}

function factsTable(rows, allUnmapped) {
	const lines = [];
	lines.push('# goal-priorities.md — bedrock 优先级复核表（R16 / 票 W7-04 契约 3）');
	lines.push('');
	lines.push('> 唯一落值源 = bedrock-samples `behavior_pack/entities/<id>.json`（脚本烘、不手抄，R2）；');
	lines.push('> 表3 §2（mc-canonical-behaviors-3 §2 通用怪模板）只在 bedrock 缺该 behavior 时作回退（标 `source: yarn-table3`）。');
	lines.push('');
	for (const r of rows) {
		lines.push(`## ${r.id}`);
		if (r.missing) {
			lines.push('- entity.json 缺失（R11：bedrock main 无该实体，记偏差）');
			lines.push('');
			continue;
		}
		if (r.goals.length === 0) lines.push('- 无 minecraft:behavior.*（1.21.4 新增怪，记偏差）');
		for (const g of r.goals) {
			const t3 = TABLE3[g.goal] !== undefined ? String(TABLE3[g.goal]) : '—';
			const dev = TABLE3[g.goal] !== undefined && TABLE3[g.goal] !== g.priority ? `偏差 ${g.priority - TABLE3[g.goal]}` : '一致';
			lines.push(`- ${g.goal} p=${g.priority}（bedrock ${g.behavior}）| 表3 §2 对照 ${t3} | ${dev}`);
		}
		for (const u of r.unmapped) {
			lines.push(`- unmapped: ${u.behavior} p=${u.priority}（无 BEHAVIOR_MAP 项，W8 票决定落法）`);
		}
		lines.push('');
	}
	if (allUnmapped.length > 0) {
		lines.push('## unmapped 汇总');
		lines.push('');
		for (const u of allUnmapped) lines.push(`- ${u}`);
		lines.push('');
	}
	return lines.join('\n');
}

function verify(rows) {
	const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
	const goalsOf = (id) => (byId[id] && !byId[id].missing ? byId[id].goals.map((g) => `${g.goal}@${g.priority}`) : []);
	const problems = [];
	const has = (id, goal, p) => {
		const hit = goalsOf(id).find((s) => s.startsWith(goal + '@'));
		if (!hit) problems.push(`${id} 缺 ${goal}`);
		else if (p !== undefined && !hit.endsWith('@' + p)) problems.push(`${id} ${goal} 优先级 ${hit.split('@')[1]} ≠ 期望 ${p}（bedrock 实值，记偏差）`);
	};
	has('zombie', 'NearestAttackableTarget', 2);
	has('zombie', 'HurtByTarget', 1);
	has('zombie', 'MeleeAttack'); // bedrock melee_box_attack（票验收写 p=2 为旧口径，实值记偏差）
	has('zombie', 'RandomStroll');
	has('zombie', 'LookAtPlayer');
	has('creeper', 'Swell');
	has('skeleton', 'RangedAttack');
	for (const id of HOSTILES) {
		const f = path.join(OUT_DIR, `${id}.json`);
		if (!fs.existsSync(f)) problems.push(`fragments/${id}.json 缺失`);
	}
	if (problems.length > 0) {
		console.error('VERIFY FAIL:\n' + problems.map((p) => ' - ' + p).join('\n'));
		process.exit(1);
	}
	console.log('VERIFY OK: 14 fragments + zombie/creeper/skeleton 抽查通过');
}

// 票 W9-01 契约 3：HOSTILES → --ids 参数（缺省仍 14 敌对；--all = 42 全集）
let ids = HOSTILES;
const idsIdx = process.argv.indexOf('--ids');
if (idsIdx >= 0) ids = process.argv[idsIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);
else if (process.argv.includes('--all')) ids = [...HOSTILES, ...PASSIVES];

const baked = writeFragments(ids);
const rows = baked.rows;
const fullRun = ids.length === HOSTILES.length && ids.every((x) => HOSTILES.includes(x));
fs.mkdirSync(path.dirname(FACTS), {recursive: true});
if (fullRun) {
	// 缺省全量跑（14 敌对）：整表重写（W7-04 原行为）
	fs.writeFileSync(FACTS, factsTable(rows, baked.allUnmapped), 'utf8');
} else {
	// 票 W9-01：子集跑（--ids / --all）→ 追加「W9-01 被动段」区域（重跑先剥旧区域，不覆盖敌对表）
	const marker = '# ===== W9-01 被动段（bake --ids）=====';
	let base = '';
	if (fs.existsSync(FACTS)) {
		base = fs.readFileSync(FACTS, 'utf8');
		const i = base.indexOf(marker);
		if (i >= 0) base = base.slice(0, i).replace(/\n+$/, '\n');
	}
	fs.writeFileSync(FACTS,
		base + '\n' + marker + '\n\n' + factsTable(rows, baked.allUnmapped), 'utf8');
}
console.log(`baked ${rows.filter((r) => !r.missing).length}/${ids.length} fragments → ${path.relative(ROOT, OUT_DIR)}`);
console.log(`facts → ${path.relative(ROOT, FACTS)}`);
if (process.argv.includes('--verify')) verify(rows);
