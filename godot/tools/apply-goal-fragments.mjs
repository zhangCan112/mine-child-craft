#!/usr/bin/env node
'use strict';
/* apply-goal-fragments.mjs — 票 W7-04 契约 4：
   把 packs/vanilla/goals/fragments/<id>.json 渲染成 .tres 文本块打印到 stdout（供 W8-01/02 粘贴进
   entities/<id>.res 的 goals Array[Dictionary]——本工具不直接写 .tres，避免与 W8 def 主体冲突）。
   用法：node tools/apply-goal-fragments.mjs <id> [id…]   （无参 = 全部 14 敌对） */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FRAG_DIR = path.join(ROOT, 'godot', 'packs', 'vanilla', 'goals', 'fragments');
const REGISTRY = JSON.parse(fs.readFileSync(path.join(ROOT, 'godot', 'packs', 'vanilla', 'goals', 'goal_registry.json'), 'utf8'));

const HOSTILES = ['zombie', 'husk', 'drowned', 'zombie_villager', 'skeleton', 'stray', 'bogged',
	'creeper', 'spider', 'enderman', 'witch', 'slime', 'phantom', 'creaking'];

// ext_resource id：goal 名 snake_case（与文件名一致）
const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

function render(id) {
	const fragPath = path.join(FRAG_DIR, `${id}.json`);
	if (!fs.existsSync(fragPath)) {
		console.error(`apply-goal-fragments: fragments/${id}.json 不存在（先跑 bake-vanilla-goals.mjs）`);
		process.exit(1);
	}
	const frag = JSON.parse(fs.readFileSync(fragPath, 'utf8'));
	const lines = [];
	lines.push(`# ===== W7-04 goal 片段：${id}（由 fragments/${id}.json 渲染，粘贴进 entities/${id}.tres 的 goals =====`);
	const exts = [...new Set(frag.goals.map((g) => g.goal))];
	for (const g of exts) {
		const p = REGISTRY.goals[g];
		if (!p) {
			console.error(`apply-goal-fragments: goal_registry 无 ${g}`);
			process.exit(1);
		}
		lines.push(`[ext_resource type="Script" path="${p}" id="${snake(g)}"]`);
	}
	lines.push('goals = [');
	for (const g of frag.goals) {
		const params = Object.keys(g.params).length > 0
			? JSON.stringify(g.params).replaceAll('"', '') : '{}';
		lines.push(`{ "goal": ExtResource("${snake(g.goal)}").new(), "priority": ${g.priority}, "params": ${params} },`);
	}
	lines.push(']');
	return lines.join('\n');
}

const ids = process.argv.slice(2);
for (const id of ids.length > 0 ? ids : HOSTILES) console.log(render(id));
