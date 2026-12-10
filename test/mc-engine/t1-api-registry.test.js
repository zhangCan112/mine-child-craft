'use strict';
/* T1 — API 面登记表门禁（票 W0-02 / API §6 T1）
   ① 预算复算 N/M/D ≤ 32/180/56（M = 28 类 members 和 + 门面 version() 1 个 = 178）；
   ② api_registry.json ↔ engine-api-v0.1.md §0 登记表逐行同步（名/形态/数）；
   ③ 仓库 mc_engine/** 每个 class_name Mc* 必在登记表且 path 一致（反向判红）；
   ④ 已实现文件成员计数 ≤ 登记 members；data 类 @export var ⊆ fields；
   ⑤ 公开签名出现 _Mc[A-Z] → 红；⑥ 门面断言：[autoload] 恰 1 项 Mc、mc.gd 无 class_name、含 version()。
   W0 口径：登记表中有、仓库尚无的类 → 允许缺失但计数（missing_in_repo，不判红）；
   门面 14 属性同理（已建属性必须是登记子集，缺的计入 missing）——W1+ 补齐后收紧。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const REG = path.join(GODOT, 'api_registry.json');
const API_MD = path.join(ROOT, 'docs', 'mc-base', 'engine-api-v0.1.md');
const PROJECT = path.join(GODOT, 'project.godot');
const FACADE = path.join(GODOT, 'mc_engine', 'public', 'mc.gd');

test('T1 API 登记表：预算 + 表同步 + 仓库一致 + 门面断言', () => {
  const reg = readJson(REG);
  const classes = reg.classes;

  // ① 预算：N ≤ classes；M = Σ members + 门面 version() 1；D ≤ fields
  const N = classes.length;
  const sumMembers = classes.reduce((s, c) => s + c.members, 0);
  const M = sumMembers + reg.facade.methods.length;
  const D = classes.reduce((s, c) => s + c.fields.length, 0);
  assert.ok(N <= reg.budget.classes, `N=${N} 超 budget ${reg.budget.classes}`);
  assert.ok(M <= reg.budget.members, `M=${M} 超 budget ${reg.budget.members}`);
  assert.ok(D <= reg.budget.fields, `D=${D} 超 budget ${reg.budget.fields}`);
  assert.strictEqual(N, reg.totals.classes, `totals.classes 漂移: ${N} ≠ ${reg.totals.classes}`);
  // S10 口径：totals.members = 全量 API 成员（28 类 members 和 + 门面 version() 1 个 = 178）
  assert.strictEqual(sumMembers + reg.facade.methods.length, reg.totals.members, 'totals.members 漂移');
  assert.strictEqual(D, reg.totals.fields, 'totals.fields 漂移');
  assert.strictEqual(M, 180, `M 应为 180（177 + W7-02 McEntity.target + W8-02 McWorld.explode + G-02 McGame.set_view_radius），实际 ${M}`);

  // ② 与 API §0 Markdown 登记表逐行同步（一行两类）+ 双向集合比对（R6：JSON 多出的类也红）
  const md = fs.readFileSync(API_MD, 'utf8');
  const rowRe = /\|\s*(\d+)\s*\|\s*(Mc\w+)\s*\|\s*([^|]+?)\s*\|\s*(\d+)\s*(字)?\s*(?=\|)/g;
  const mdRows = [];
  let m;
  while ((m = rowRe.exec(md)) !== null) {
    mdRows.push({idx: Number(m[1]), name: m[2], form: m[3].trim(), count: Number(m[4]), isFields: Boolean(m[5])});
  }
  assert.strictEqual(mdRows.length, 28, `API §0 解析出 ${mdRows.length} 行（应为 28）`);
  // 一行两类 → idx 交替；排序后须恰为 1..28（顺序/缺行漂移即红）
  assert.deepStrictEqual(mdRows.map((r) => r.idx).sort((a, b) => a - b), mdRows.map((_, i) => i + 1),
    'API §0 行号漂移（应有 1..28 各一次）');
  const byName = new Map(classes.map((c) => [c.name, c]));
  assert.deepStrictEqual(classes.map((c) => c.name).sort(), mdRows.map((r) => r.name).sort(),
    `api_registry.json 与 API §0 类集合不同源: JSON 独有 [${
      classes.filter((c) => !mdRows.some((r) => r.name === c.name)).map((c) => c.name).join(', ')}] ` +
    `MD 独有 [${mdRows.filter((r) => !byName.has(r.name)).map((r) => r.name).join(', ')}]`);
  for (const r of mdRows) {
    const c = byName.get(r.name);
    assert.ok(c, `API §0 的 ${r.name} 不在 api_registry.json`);
    if (!c) continue;
    assert.strictEqual(c.form, r.form, `${r.name} 形态漂移: JSON=${c.form} MD=${r.form}`);
    if (r.isFields) {
      assert.strictEqual(c.fields.length, r.count, `${r.name} 数据字段数漂移: ${c.fields.length} ≠ ${r.count}`);
      assert.strictEqual(c.members, 0, `${r.name} data 类 members 应为 0`);
    } else {
      assert.strictEqual(c.members, r.count, `${r.name} members 漂移: JSON=${c.members} MD=${r.count}`);
      assert.deepStrictEqual(c.fields, [], `${r.name} 非 data 类不应有 fields`);
    }
  }

  // ⑥ 门面断言（A-01）
  const proj = fs.readFileSync(PROJECT, 'utf8');
  const iStart = proj.indexOf('[autoload]');
  assert.ok(iStart >= 0, 'project.godot 缺 [autoload] 节');
  const iEnd = proj.indexOf('\n[', iStart + 1);
  const secText = proj.slice(iStart + '[autoload]'.length, iEnd === -1 ? proj.length : iEnd);
  const entries = secText.split(/\r?\n/).filter((l) => /^\w+=/.test(l));
  // G-01（2026-12-09）：接入 godot-ai 编辑器插件后，插件会往 [autoload] 登记开发期辅助节点 _mcp_game_helper
  //（其导出插件在导出时摘掉，不进任何发布包）——A-01「唯一门面 autoload」口径不变：除它之外只允许 Mc 一项
  const MCP_HELPER = '_mcp_game_helper="*res://addons/godot_ai/runtime/game_helper.gd"';
  const own = entries.filter((l) => l !== MCP_HELPER);
  const unknown = own.filter((l) => !/^Mc="\*?res:\/\/mc_engine\/public\/mc\.gd"$/.test(l));
  assert.deepStrictEqual(unknown, [],
    `[autoload] 出现未知项（只允许 Mc 与 godot-ai 的 _mcp_game_helper），实际: ${unknown.join('; ')}`);
  assert.strictEqual(own.length, 1, `[autoload] 自有项应恰 1 项（Mc），实际: ${own.join('; ')}`);
  assert.match(own[0], /^Mc="\*?res:\/\/mc_engine\/public\/mc\.gd"$/, `autoload 项不对: ${own[0]}`);
  const facadeSrc = fs.readFileSync(FACADE, 'utf8');
  assert.doesNotMatch(facadeSrc, /^\s*class_name\b/m, 'mc.gd 不得有 class_name');
  assert.match(facadeSrc, /func\s+version\s*\(/, 'mc.gd 缺 version()');
  // R1：version() 单一真源 = McPacks.API_VERSION；API 文档 §3 口径为 "0.1"
  assert.match(facadeSrc, /func\s+version\s*\(\)\s*->\s*String[\s\S]*?return\s+McPacks\.API_VERSION/,
    'mc.gd version() 须 return McPacks.API_VERSION');
  const packsSrc = fs.readFileSync(path.join(GODOT, 'mc_engine', 'public', 'mc_packs.gd'), 'utf8');
  const apiVer = packsSrc.match(/const\s+API_VERSION\s*:=\s*"([^"]+)"/);
  assert.ok(apiVer, 'mc_packs.gd 缺 API_VERSION');
  assert.strictEqual(apiVer[1], '0.1', `API_VERSION 应为 "0.1"，实际 ${apiVer[1]}`);
  // R4：门面已实现属性须 getter-only（var _x + var x: T: get:），不允许普通可写 var
  const propRe = /^var\s+(blocks|items|recipes|packs):\s*\w+:\s*$[\s\S]*?^\tget:\s*$/gm;
  const gettered = [...facadeSrc.matchAll(propRe)].map((x) => x[1]);
  for (const n of ['blocks', 'items', 'recipes', 'packs']) {
    assert.ok(gettered.includes(n), `mc.gd 属性 ${n} 缺 getter-only 写法`);
  }
  assert.doesNotMatch(facadeSrc, /^var\s+(blocks|items|recipes|packs):\s*\w+\s*$/m,
    'mc.gd 门面属性不得为普通可写 var');
  // S7：成员正则收口——@export_range(...) / @onready 等注解 + `var x :=` 推断型都计
  const memberRe = /^(?:@\w+(?:\([^)]*\))?\s+)*(?:var|signal)\s+(\w+)/;
  const declared = new Set([...facadeSrc.matchAll(/^(?:@\w+(?:\([^)]*\))?\s+)*(?:var|signal)\s+(\w+)\s*/gm)]
    .map((x) => x[1]).filter((n) => !n.startsWith('_')));
  const facadeProps = new Set(reg.facade.properties);
  const extra = [...declared].filter((n) => !facadeProps.has(n));
  assert.deepStrictEqual(extra, [], `mc.gd 多出未登记的公开属性: ${extra.join(', ')}`);
  const missingFacade = reg.facade.properties.filter((n) => !declared.has(n));

  // ③ 仓库 class_name Mc* 必在登记表（登记表锚 path）
  const gdFiles = walk(path.join(GODOT, 'mc_engine'), ['.gd']);
  const repoClasses = new Map();
  for (const f of gdFiles) {
    const src = fs.readFileSync(f, 'utf8');
    const cm = src.match(/^\s*class_name\s+(Mc\w+)/m);
    if (!cm) continue;
    const rel = path.relative(GODOT, f).replace(/\\/g, '/');
    repoClasses.set(cm[1], {file: f, rel, expectedPath: `res://${rel}`});
  }
  const unregistered = [...repoClasses.keys()].filter((n) => !byName.has(n));
  assert.deepStrictEqual(unregistered, [], `仓库有公开类不在登记表: ${unregistered.join(', ')}`);
  for (const [name, info] of repoClasses) {
    const c = byName.get(name);
    if (!c) continue;
    assert.strictEqual(info.expectedPath, c.path, `${name} path 漂移: 文件在 ${info.expectedPath}，登记 ${c.path}`);
  }

  // W0 宽容口径：登记表有、仓库无 → 计数不判红
  const missingInRepo = classes.filter((c) => !fs.existsSync(path.join(GODOT, c.path.replace('res://', ''))));
  console.log(`T1: N=${N}/32 M=${M}/180 D=${D}/56; missing_in_repo=${missingInRepo.length} ` +
    `[${missingInRepo.map((c) => c.name).join(', ')}]; missing_facade_props=${missingFacade.length} ` +
    `[${missingFacade.join(', ')}]`);

  // ④/⑤ 已实现文件：成员计数 ≤ 登记；data 类 @export ⊆ fields；签名泄漏 _Mc[A-Z]
  for (const [name, info] of repoClasses) {
    const c = byName.get(name);
    if (!c) continue;
    const rows = processGd(fs.readFileSync(info.file, 'utf8'));
    let funcs = 0;
    let signals = 0;
    let vars = 0;
    const exportsSeen = [];
    const leakRe = /_Mc[A-Z]/;
    for (const r of rows) {
      if (leakRe.test(r.code)) assert.fail(`${name}:${r.no} 泄漏内部类型（含续行签名）: ${r.code.trim()}`);
      // GDScript 顶层成员顶格写；函数体内成员带缩进，不计数
      const cf = r.code.match(/^(?:static\s+)?func\s+([A-Za-z_]\w*)/);
      if (cf) {
        if (!cf[1].startsWith('_')) funcs++;
      }
      const cv = r.code.match(memberRe);
      if (cv) {
        if (r.code.includes('@export')) exportsSeen.push(cv[1]);
        if (/^signal\s/.test(r.code)) signals++;
        else if (!cv[1].startsWith('_')) vars++;
      }
    }
    const total = funcs + signals + vars - (c.kind === 'data' ? exportsSeen.length : 0);
    assert.ok(total <= c.members, `${name} 成员 ${total} > 登记 ${c.members}（funcs=${funcs} signals=${signals} vars=${vars}）`);
    if (c.kind === 'data') {
      const bad = exportsSeen.filter((f) => !c.fields.includes(f));
      assert.deepStrictEqual(bad, [], `${name} @export 字段不在登记 fields: ${bad.join(', ')}`);
    }
  }
});

// 欠账四（W4-05）：拼错名即报错的三处静态门禁（GUT 运行时用例经私有 _last_error 观测，见 tests/unit）
test('欠账四：rule/事件未知名报错 + mc_entity 删 _test_player 分支', () => {
  const engine = path.join(GODOT, 'mc_engine');

  // ① rule_defaults.gd：value()（同名读值函数）对未知名 rule push_error，不静默 null
  const ruleSrc = fs.readFileSync(path.join(engine, 'internal', 'rule_defaults.gd'), 'utf8');
  assert.match(ruleSrc, /static func value\([\s\S]{0,200}?not _DEFAULTS\.has\([\s\S]{0,200}?push_error/,
    'Rule.value 缺未知名 push_error 守卫');

  // ② mc_events.gd：EVENTS 名表 = API §3.10 全名（拼错/漏抄即红）+ emit/on 接守卫
  //   票 R3-04 发现本断言此前假绿：行尾注释里的「载荷 [a, b]」让非贪婪正则提前在注释的 ] 处终止，
  //   W8-02 登记的 explosion 从未被数到。现用剥注释后的文本匹配，并补齐期望表。
  const evRaw = fs.readFileSync(path.join(engine, 'public', 'mc_events.gd'), 'utf8');
  // 名表比对用 text（剥注释、留字符串——&"name" 的字面量要留着数）；守卫断言用 code（剥字符串）
  const evRows = processGd(evRaw);
  const evSrc = evRows.map((r) => r.code).join('\n');
  const evText = evRows.map((r) => r.text).join('\n');
  const expected = ['block_edited', 'block_broken', 'entity_spawned', 'entity_died', 'entity_hurt',
    'player_changed', 'player_died', 'player_respawned', 'recipe_crafted', 'item_picked_up',
    'item_damaged', 'item_broke', 'tick', 'phase_changed',
    'save_loaded', 'save_saved', 'pack_loaded', 'pack_unloaded',
    'world_started', 'world_ended',
    'furnace_progress',  // W5-03：API §3.10 补（VanillaPack 发，HUD 熔炉屏消费）
    'explosion'];  // W8-02：API §3.10 登记 +1（McWorld.explode 末尾发）
  const mConst = evText.match(/const EVENTS:\s*Array\[StringName\]\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(mConst, 'mc_events.gd 缺 const EVENTS 名表');
  const got = [...mConst[1].matchAll(/&"(\w+)"/g)].map((x) => x[1]);
  assert.deepStrictEqual(got.sort(), [...expected].sort(), `EVENTS 与 API §3.10 不同源: 实际 [${got.join(', ')}]`);
  assert.match(evText, /EVENTS\.has\(event\)\s+or\s+String\(event\)\.contains\(":"\)/,
    '事件名校验须放行 EVENTS 内或带 ns: 前缀的名字');
  assert.match(evSrc, /func emit\([\s\S]{0,200}?_check_name\(event/,
    'emit 缺未知名守卫');
  assert.match(evSrc, /func _add\([\s\S]{0,200}?_check_name\(event/,
    'on/once（_add）缺未知名守卫');
  // const 不计 T1 的 M 预算：memberRe 只数 var|signal，EVENTS 为 const —— 防将来误改成 var
  assert.doesNotMatch(evSrc, /^var\s+EVENTS\b/m, 'EVENTS 必须保持 const（var 会计入 M 预算）');

  // ③ mc_entity.gd：_player() 不再优先读测试缝 _test_player，统一走 Mc.game.player
  const entSrc = fs.readFileSync(path.join(engine, 'public', 'mc_entity.gd'), 'utf8');
  assert.doesNotMatch(entSrc, /_test_player/, 'mc_entity.gd 仍引用 _test_player（W2-03 后应删）');
  const fn = entSrc.match(/func _player\(\)\s*->\s*Node:[\s\S]{0,200}?return null/);
  assert.ok(fn, 'mc_entity.gd 缺 _player()');
  assert.match(fn[0], /Mc\.game\.player/, '_player() 须走 Mc.game.player');
});

// 红自证（票 R3-04）：EVENTS 名表比对必须不受注释影响。此前行尾注释里的「载荷 [a, b]」让非贪婪正则
// 在注释的 ] 处提前终止，W8-02 的 explosion 登记从未被数到——测试假绿。喂一段带同类注释的夹具：
// 剥注释后应数到最后一个名字。
test('T1 红自证：EVENTS 名表比对不受行尾注释里的方括号影响', () => {
  const fixture = [
    'const EVENTS: Array[StringName] = [',
    '\t&"a", &"b",  # 载荷 [x: int, y: int]（注释里有方括号）',
    '\t&"c",',
    ']',
  ].join('\n');
  const text = processGd(fixture).map((r) => r.text).join('\n');
  const m = text.match(/const EVENTS:\s*Array\[StringName\]\s*=\s*\[([\s\S]*?)\]/);
  const got = [...m[1].matchAll(/&"(\w+)"/g)].map((x) => x[1]);
  assert.deepStrictEqual(got, ['a', 'b', 'c'], '剥注释后应数到全部 3 个名字');
  const naive = fixture.match(/const EVENTS:\s*Array\[StringName\]\s*=\s*\[([\s\S]*?)\]/);
  const naiveGot = [...naive[1].matchAll(/&"(\w+)"/g)].map((x) => x[1]);
  assert.deepStrictEqual(naiveGot, ['a', 'b'], '对照：原文匹配会被注释里的 ] 截断（漏 c）');
});
