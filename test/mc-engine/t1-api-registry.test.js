'use strict';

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
  const N = classes.length;
  const sumMembers = classes.reduce((s, c) => s + c.members, 0);
  const M = sumMembers + reg.facade.methods.length;
  const D = classes.reduce((s, c) => s + c.fields.length, 0);
  assert.ok(N <= reg.budget.classes, `N=${N} 超 budget ${reg.budget.classes}`);
  assert.ok(M <= reg.budget.members, `M=${M} 超 budget ${reg.budget.members}`);
  assert.ok(D <= reg.budget.fields, `D=${D} 超 budget ${reg.budget.fields}`);
  assert.strictEqual(N, reg.totals.classes, `totals.classes 漂移: ${N} ≠ ${reg.totals.classes}`);
  assert.strictEqual(sumMembers + reg.facade.methods.length, reg.totals.members, 'totals.members 漂移');
  assert.strictEqual(D, reg.totals.fields, 'totals.fields 漂移');
  assert.strictEqual(M, 195, `M 应为 195（193 + M7 API v0.2 批 3 McWorld.switch_layer/current_layer），实际 ${M}`);
  const md = fs.readFileSync(API_MD, 'utf8');
  const rowRe = /\|\s*(\d+)\s*\|\s*(Mc\w+)\s*\|\s*([^|]+?)\s*\|\s*(\d+)\s*(字)?\s*(?=\|)/g;
  const mdRows = [];
  let m;
  while ((m = rowRe.exec(md)) !== null) {
    mdRows.push({idx: Number(m[1]), name: m[2], form: m[3].trim(), count: Number(m[4]), isFields: Boolean(m[5])});
  }
  assert.strictEqual(mdRows.length, 28, `API §0 解析出 ${mdRows.length} 行（应为 28）`);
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
  const proj = fs.readFileSync(PROJECT, 'utf8');
  const iStart = proj.indexOf('[autoload]');
  assert.ok(iStart >= 0, 'project.godot 缺 [autoload] 节');
  const iEnd = proj.indexOf('\n[', iStart + 1);
  const secText = proj.slice(iStart + '[autoload]'.length, iEnd === -1 ? proj.length : iEnd);
  const entries = secText.split(/\r?\n/).filter((l) => /^\w+=/.test(l));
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
  assert.match(facadeSrc, /func\s+version\s*\(\)\s*->\s*String[\s\S]*?return\s+McPacks\.API_VERSION/,
    'mc.gd version() 须 return McPacks.API_VERSION');
  const packsSrc = fs.readFileSync(path.join(GODOT, 'mc_engine', 'public', 'mc_packs.gd'), 'utf8');
  const apiVer = packsSrc.match(/const\s+API_VERSION\s*:=\s*"([^"]+)"/);
  assert.ok(apiVer, 'mc_packs.gd 缺 API_VERSION');
  assert.strictEqual(apiVer[1], '0.1', `API_VERSION 应为 "0.1"，实际 ${apiVer[1]}`);
  const propRe = /^var\s+(blocks|items|recipes|packs):\s*\w+:\s*$[\s\S]*?^\tget:\s*$/gm;
  const gettered = [...facadeSrc.matchAll(propRe)].map((x) => x[1]);
  for (const n of ['blocks', 'items', 'recipes', 'packs']) {
    assert.ok(gettered.includes(n), `mc.gd 属性 ${n} 缺 getter-only 写法`);
  }
  assert.doesNotMatch(facadeSrc, /^var\s+(blocks|items|recipes|packs):\s*\w+\s*$/m,
    'mc.gd 门面属性不得为普通可写 var');
  const memberRe = /^(?:@\w+(?:\([^)]*\))?\s+)*(?:var|signal)\s+(\w+)/;
  const declared = new Set([...facadeSrc.matchAll(/^(?:@\w+(?:\([^)]*\))?\s+)*(?:var|signal)\s+(\w+)\s*/gm)]
    .map((x) => x[1]).filter((n) => !n.startsWith('_')));
  const facadeProps = new Set(reg.facade.properties);
  const extra = [...declared].filter((n) => !facadeProps.has(n));
  assert.deepStrictEqual(extra, [], `mc.gd 多出未登记的公开属性: ${extra.join(', ')}`);
  const missingFacade = reg.facade.properties.filter((n) => !declared.has(n));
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
  const missingInRepo = classes.filter((c) => !fs.existsSync(path.join(GODOT, c.path.replace('res://', ''))));
  console.log(`T1: N=${N}/${reg.budget.classes} M=${M}/${reg.budget.members} D=${D}/${reg.budget.fields}; missing_in_repo=${missingInRepo.length} ` +
    `[${missingInRepo.map((c) => c.name).join(', ')}]; missing_facade_props=${missingFacade.length} ` +
    `[${missingFacade.join(', ')}]`);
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

test('欠账四：rule/事件未知名报错 + mc_entity 删 _test_player 分支', () => {
  const engine = path.join(GODOT, 'mc_engine');
  const ruleSrc = fs.readFileSync(path.join(engine, 'internal', 'rule_defaults.gd'), 'utf8');
  assert.match(ruleSrc, /static func value\([\s\S]{0,200}?not _DEFAULTS\.has\([\s\S]{0,200}?push_error/,
    'Rule.value 缺未知名 push_error 守卫');
  const evRaw = fs.readFileSync(path.join(engine, 'public', 'mc_events.gd'), 'utf8');
  const evRows = processGd(evRaw);
  const evSrc = evRows.map((r) => r.code).join('\n');
  const evText = evRows.map((r) => r.text).join('\n');
  const expected = ['block_edited', 'block_broken', 'entity_spawned', 'entity_died', 'entity_hurt',
    'player_changed', 'player_died', 'player_respawned', 'recipe_crafted', 'item_picked_up',
    'item_damaged', 'item_broke', 'tick', 'phase_changed',
    'save_loaded', 'save_saved', 'pack_loaded', 'pack_unloaded',
    'world_started', 'world_ended',
    'furnace_progress',
    'explosion',
    'block_group_broken',
    'weather_changed', 'lightning_struck', 'view_changed',
    'chat_command', 'gamerule_changed', 'player_slept',
    'layer_changed', 'advancement_earned', 'vibration'];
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
  assert.doesNotMatch(evSrc, /^var\s+EVENTS\b/m, 'EVENTS 必须保持 const（var 会计入 M 预算）');
  const entSrc = fs.readFileSync(path.join(engine, 'public', 'mc_entity.gd'), 'utf8');
  assert.doesNotMatch(entSrc, /_test_player/, 'mc_entity.gd 仍引用 _test_player（W2-03 后应删）');
  const fn = entSrc.match(/func _player\(\)\s*->\s*Node:[\s\S]{0,200}?return null/);
  assert.ok(fn, 'mc_entity.gd 缺 _player()');
  assert.match(fn[0], /Mc\.game\.player/, '_player() 须走 Mc.game.player');
});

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
