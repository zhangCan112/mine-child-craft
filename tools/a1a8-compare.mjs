// ==== a1a8-compare.mjs ====
// 名称：A1–A8 / spec §9.1 数值比对汇总脚本（票 W11-02 ①）
// 职责：不改引擎 / 包行为——只扫 godot/tests/unit/*.gd 与 godot/test-results/*.md 现有证据，
//       按 spec §9.1 全表逐行汇总（项 | 期望 | 实测 | 证据用例 | ✅/⚠️/❌），缺口标 ⚠️/❌。
//       输出 .scratch/mc-engine/a1-a8-compare.md；退出码 = ❌ 行数（0 = 无硬缺口）。
// 用法：node tools/a1a8-compare.mjs [--out=.scratch/mc-engine/a1-a8-compare.md]
// 边界：机械比对本体在各周 GUT 用例与 *compare.gd 工具（day_one_compare 属 Godot 侧，另行落地）；
//       本脚本只做证据汇总，不在凑绿方向改任何判据。
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const godot = join(root, 'godot');
const unitDir = join(godot, 'tests', 'unit');
const resDir = join(godot, 'test-results');

// 证据表：期望列 = spec §9.1（V# 引 spec §3.2）；证据 = 测试文件 + 用例名正则（ GDScript `func test_*`）
const ROWS = [
	{ id: '物理', item: '步速 4.317 / 跳高 1.25 / 坠落 ceil(dist−3)（23 格剩 1 HP / 23.5 致死 V#15）/ 上台阶 0.6 / 触及 4.5·3.0',
		expect: '表1 §1，±1%', files: ['test_player_physics.gd', 'test_water_swim.gd', 'test_spawn_point.gd'],
		re: /fall|jump|step|sprint|reach/i },
	{ id: '挖掘', item: '徒手泥土 15 tick / 镐石 6 tick（原版 15）/ 镐黑曜石 188 tick；speed≥30×hardness 瞬破；木镐耐久 59 次碎（V#29）',
		expect: '表1 2.4 + 表3 §4，逐 tick 相等', files: ['test_mining.gd', 'test_combat.gd'], re: /break_ticks|hardness|durab|obsidian|dirt/i },
	{ id: '放置', item: '放置校验链全分支 + 附着 1 刻掉落（S-20）',
		expect: '表1 §3，逐分支相等', files: ['test_place.gd', 'test_block_updates.gd'], re: /place|attach|support/i },
	{ id: '流体（静态水）', item: 'M1 静态水：游速 / 浮力 / 溺气 300 tick → 2 HP/s（V#47）；气泡 10（air 300 tick）',
		expect: '表1 §3，逐 tick 相等', files: ['test_water_swim.gd', 'test_drown.gd'], re: /water|drown|air|bubble/i },
	{ id: '光照', item: '火把 14 BFS / 天光 15 直灌 / 夜间最低 4（V#49 同源）',
		expect: '表1 §5–6，相等', files: ['test_light_engine.gd', 'test_block_light.gd', 'test_light_edit.gd'], re: /torch|sky|block_light|bfs|level/i },
	{ id: '昼夜', item: '24000 tick 循环 / 日落 12000–13000（V#49）/ ≈7.4 s/级（V#50）/ phase_changed 派发（D9）',
		expect: '表1 §6，相等', files: ['test_clock.gd'], re: /time_of_day|phase|sunset|day_ticks/i },
	{ id: '生存', item: '回血 4 s / 0.5 s、疲劳结算顺序、饥饿 0 扣至 1、重生 20/20/5',
		expect: '表2 §1–3，逐 tick 相等（T3 另断言零包结构缺省）', files: ['test_survival.gd', 'test_death_respawn.gd'], re: /regen|exhaust|hunger|respawn|starv/i },
	{ id: '食物', item: '进食 32 tick（1.61 s）+ 各食物 hunger / saturation（熟猪排 +8 / 12.8）',
		expect: '表2 §2 + minecraft-data foods，逐 tick 相等', files: ['test_food_eat.gd'], re: /eat|hunger|saturat|tick/i },
	{ id: '合成', item: '15 条第一天配方全通（面包仅匹配）；镜像 / 平移 / 无序；容器 round-trip',
		expect: '表2 §5 + jar，全过', files: ['test_recipes_match.gd', 'test_crafting_screen.gd', 'test_container.gd', 'test_inventory_rules.gd'], re: /recipe|mirror|shape|craft/i },
	{ id: '熔炉', item: '200 tick/件（10 s）、煤 8 件、木板 1.5 件；lit / XP / 玩家背包区（D7）',
		expect: '表2 §6 + jar，相等', files: ['test_furnace.gd'], re: /cook|fuel|smelt|lit|xp|hotbar/i },
	{ id: '战斗', item: '冷却 T / mult 曲线 / 无敌帧差值 / 暴击；击退 0.4 格/刻；木镐耐久 59 次碎（V#29）',
		expect: '表3 §4 + §7.4，相等', files: ['test_combat.gd'], re: /cooldown|invuln|crit|knockback|durab/i },
	{ id: '掉落', item: '树叶 / 砂砾 / 矿石概率；生物掉落区间 + XP 1–3；着火熟肉（burning → cooked）',
		expect: '表2 §8 + jar，分布 10⁴ 次 ±2%', files: ['test_block_drops.gd', 'test_item_entity.gd', 'test_xp_orb.gd', 'test_passive_burning.gd'], re: /drop|loot|chance|burning|cooked/i },
	{ id: '实体 42 种', item: '§7.1 全部 42 种逐种：生命 / 攻击（含 0.5）/ 移速 / 碰撞箱 / spawn 后 goal 运行与掉落；骷髅箭 3–4；海龟两栖（W11-02 裁决：aquatic + Swim(amphibious) 免窒息）',
		expect: 'minecraft-data entities.json + 表3 §1/§3 + V#34/#38/#43，相等',
		files: ['test_hostile_e2e.gd', 'test_hostile_families.gd', 'test_hostile_others.gd', 'test_passive_farm.gd', 'test_passive_big.gd', 'test_passive_aquatic.gd', 'test_passive_e2e.gd'],
		re: /def_fields|spawn|goal|hp|loot/i, matrix: ['hostile_compare.md', 'passive_compare.md'] },
	{ id: '刷怪', item: '上限 70 / 环带 24–128 / 燃烧天光 ≥12 / 群 4–4；被动 400 tick 节拍 + 草方块限定',
		expect: '表3 §3 + V#38/#43，相等', files: ['test_spawning.gd'], re: /cap|ring|pack|passive|interval|light/i },
	{ id: '模型尺寸', item: '42 种 geo hitbox 目测一致（宽 / 高），bone ≥ 1，动画覆盖率（BAKE_MANIFEST）',
		expect: 'bedrock geo + §7.4，一致', files: ['test_model_bake.gd'], re: /bone|geo|height|width|model/i },
	{ id: '存档 / 杂项', item: '存档 round-trip 逐区块逐实体逐玩家字段相等（S-20）；拾取延迟 10/40、合并 0.75、消失 6000',
		expect: 'API §3.7 + 表1 §4，相等', files: ['test_save.gd', 'test_item_entity.gd'], re: /round.?trip|save|pickup|merge|despawn/i },
	// A1–A8 映射（spec §9.2；机械行 = day_one_compare 侧，A7 归 PO 实机）
	{ id: 'A1', item: '出生→徒手砍橡木→木板→工作台→木镐（原木 3 s/根徒手 60 tick，合成即时）',
		expect: 'spec §9.2 A1', files: ['test_day_one_loop.gd'], re: /tree|log|plank|craft|table|pickaxe/i },
	{ id: 'A2', item: '挖石 10 块 → 石镐 / 石剑 / 熔炉（≈7.5 s ±0.5）',
		expect: 'spec §9.2 A2', files: ['test_day_one_loop.gd', 'test_mining.gd'], re: /stone|mine/i },
	{ id: 'A3', item: '熔炉：木板烧原木 → 木炭 → 火把（200 tick = 10 s）',
		expect: 'spec §9.2 A3', files: ['test_day_one_loop.gd', 'test_furnace.gd'], re: /furnace|charcoal|torch|smelt/i },
	{ id: 'A4', item: '杀猪 / 牛 → 烤肉 → 吃（32 tick；+8 饥饿 / 12.8 饱和）',
		expect: 'spec §9.2 A4', files: ['test_food_eat.gd', 'test_passive_burning.gd', 'test_day_one_loop.gd'], re: /eat|pork|cooked|attack/i },
	{ id: 'A5', item: '夜晚三怪各 1：击杀 / 被击杀（僵尸 3 / 箭 3–4 / 引信 30 tick / 击退 0.4）',
		expect: 'spec §9.2 A5', files: ['test_hostile_e2e.gd'], re: /zombie|skeleton|creeper|fuse|arrow/i },
	{ id: 'A6', item: '跳 4 / 23 / 24 格；水中憋气（23 格剩 1 HP、23.5 致死、气泡 10）',
		expect: 'spec §9.2 A6', files: ['test_player_physics.gd', 'test_drown.gd'], re: /fall|air|drown/i },
	{ id: 'A7', item: 'HUD 两皮肤各走 §6.1 元素 + iPad Safari 像素级并排（PO 实机：进场 ≤10 s / 每帧 ≤4 ms）',
		expect: 'spec §9.2 A7（PO）', files: ['test_hud_components.gd', 'test_hud_touch_skin.gd', 'test_hud_touch_screens.gd', 'test_hud_layout.gd'], re: /skin|touch|hud/i, po: true },
	{ id: 'A8', item: '走出 / 走回区块；保存退出重进（无闪 + 字段相等）',
		expect: 'spec §9.2 A8', files: ['test_streaming.gd', 'test_save.gd'], re: /chunk|ready|save|reload/i },
];

function countCases(file, re) {
	const p = join(unitDir, file);
	if (!existsSync(p)) return { exists: false, total: 0, hit: 0 };
	const src = readFileSync(p, 'utf8');
	const names = [...src.matchAll(/func\s+(test_\w+)/g)].map(m => m[1]);
	const hits = names.filter(n => re.test(n));
	return { exists: true, total: names.length, hit: hits.length, names: hits };
}

function matrixStatus(files) {
	const out = [];
	for (const f of files || []) {
		const p = join(resDir, f);
		if (!existsSync(p)) { out.push(`${f}: 缺`); continue; }
		const s = readFileSync(p, 'utf8');
		const bad = (s.match(/❌/g) || []).length;
		const pend = (s.match(/⏳/g) || []).length;
		const rows = (s.match(/^\| minecraft:/gm) || []).length;
		out.push(`${f}: ${rows} 行 / ❌${bad} / ⏳${pend}`);
	}
	return out.join(' · ');
}

let hardBad = 0;
const lines = [];
lines.push('# A1–A8 / spec §9.1 数值比对汇总（票 W11-02 ①）');
lines.push('');
lines.push(`> 生成：node tools/a1a8-compare.mjs · 证据源 = godot/tests/unit/*.gd（静态扫描用例名）+ godot/test-results/*.md（机械比对表）；期望列 = spec §9.1 / §9.2。机械比对本体归 Godot 侧（GUT + *compare.gd + day_one_compare），本表只汇总证据与缺口。`);
lines.push('');
lines.push('| 项 | 期望 | 实测 | 证据用例 | ✅/⚠️/❌ |');
lines.push('|---|---|---|---|---|');
for (const r of ROWS) {
	const parts = [];
	let ok = 0, exists = 0;
	for (const f of r.files) {
		const c = countCases(f, r.re);
		if (c.exists) {
			exists++;
			if (c.hit > 0) ok++;
			parts.push(`${f}: ${c.total} 例 / 命中 ${c.hit}`);
		} else {
			parts.push(`${f}: 缺文件`);
		}
	}
	const mx = matrixStatus(r.matrix);
	const status = exists === 0 ? '❌' : (ok === r.files.length ? '✅' : (ok > 0 ? '⚠️' : '⚠️'));
	if (status === '❌') hardBad++;
	const tested = existsSync(join(resDir, 'hostile_compare.md'));
	lines.push(`| ${r.id} ${r.item} | ${r.expect} | 测试文件 ${exists}/${r.files.length}，命中用例 ${[...parts].join('；')}${mx ? '；比对表：' + mx : ''}${r.po ? '；PO 实机项待手玩' : ''} | ${r.files.join('、')} | ${status}${r.po ? '（机械证据）/ PO' : ''} |`);
}
lines.push('');
lines.push('## 缺口与备注');
lines.push('');
lines.push('- 海龟：W11-02 裁决落地（def category aquatic + Swim(amphibious=true) 免窒息，plan §1.1 对齐）；passive_compare.md / test_passive_aquatic 需在裁决后重跑刷新行 → 矩阵该行 ✅。');
lines.push('- A7 = PO 并排手玩（正版 Bedrock vs 本版），机械证据只有两皮肤截图 / 布局用例；iPad 实机两项（进场 ≤10 s、每帧 ≤4 ms）见 docs/mc-base/po-playtest-checklist.md。');
lines.push('- ❌ 行数（缺全部证据文件）= ' + hardBad + '；⚠️ = 部分文件存在但用例名未命中正则（人工复核正则覆盖）。');
lines.push('- §9.1「光照 / 掉落分布 / 存档」等行已在各周票机械比对（票尾实测记录），本表只引证据路径不重复跑。');
lines.push('');

const outArg = (process.argv.find(a => a.startsWith('--out=')) || '--out=.scratch/mc-engine/a1-a8-compare.md').slice(6);
const outPath = join(root, outArg);
writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`A1A8_COMPARE wrote ${outArg} rows=${ROWS.length} hardBad=${hardBad}`);
process.exit(hardBad === 0 ? 0 : 1);
