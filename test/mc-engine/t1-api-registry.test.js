'use strict';
/* T1 — API 面登记表门禁（票 W0-02 / API §6 T1）
   ① 预算复算 N/M/D ≤ 32/180/56（M = 28 类 members 和 + 门面 version() 1 个 = 177）；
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
  // S10 口径：totals.members = 全量 API 成员（28 类 members 和 + 门面 version() 1 个 = 177）
  assert.strictEqual(sumMembers + reg.facade.methods.length, reg.totals.members, 'totals.members 漂移');
  assert.strictEqual(D, reg.totals.fields, 'totals.fields 漂移');
  assert.strictEqual(M, 177, `M 应为 177（176 + Mc.version），实际 ${M}`);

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
  assert.strictEqual(entries.length, 1, `[autoload] 应恰 1 项，实际: ${entries.join('; ')}`);
  assert.match(entries[0], /^Mc="\*?res:\/\/mc_engine\/public\/mc\.gd"$/, `autoload 项不对: ${entries[0]}`);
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
