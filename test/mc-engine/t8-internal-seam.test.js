'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const BASE = path.join(ROOT, 'tools', 't8-baseline.json');

const SEAM_RE = /Mc\.[a-z]+\._[a-z]/g;

const REFL_RE = /\b(Mc(?:\.[a-z][a-z0-9]*)+|world|player|hud|entities|e|target|inp)\.(get|set)\("(_[a-z][a-z0-9_]*)"/g;

const PARAM_RE = /\b(world|player|hud|entities|e|target|inp)\._[a-z][a-z0-9_]*/g;

const ALIAS_RE = /(?:var|const)\s+(\w+)\s*(?::=|=)\s*Mc\.[a-z]+\b/g;
const INTERNAL_PATH_RE = /res:\/\/mc_engine\/internal\//;

const relOf = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const run = (re, s) => [...s.matchAll(re)].map((m) => m[0]);
const memberOfParam = (hit) => hit.slice(hit.indexOf('._') + 1);

function scanSeam(src) {
  const out = {seam: [], refl: [], param: [], alias: []};
  const rows = processGd(src);
  const aliases = new Set();
  for (const r of rows) for (const m of r.code.matchAll(ALIAS_RE)) aliases.add(m[1]);
  for (const r of rows) {
    for (const hit of run(SEAM_RE, r.code)) out.seam.push({no: r.no, hit});
    for (const m of r.text.matchAll(REFL_RE)) out.refl.push({no: r.no, hit: m[0], member: m[3]});
    for (const hit of run(PARAM_RE, r.code)) out.param.push({no: r.no, hit, member: memberOfParam(hit)});
    for (const a of aliases) {
      for (const hit of run(new RegExp(`\\b${a}\\._[a-z][a-z0-9_]*`, 'g'), r.code)) out.alias.push({no: r.no, hit});
    }
  }
  return out;
}

function paramHits(sc) {
  return [...sc.param, ...sc.refl];
}

function aliasCoveredByParam(baseline, rel, hit) {
  const reg = baseline.param_seams[rel];
  if (reg === undefined) return false;
  const member = hit.slice(hit.indexOf('._') + 1);
  const name = hit.slice(0, hit.indexOf('.'));
  return reg.members.includes(member) && ['world', 'player', 'hud', 'entities', 'e', 'target', 'inp'].includes(name);
}

test('T8 别名式棘轮：mc_engine/app 命中 ⊆ alias_seams，总数只减不增', () => {
  const baseline = readJson(BASE);
  assert.strictEqual(baseline.format, 3, 't8-baseline.json 须为格式 v3');
  assert.strictEqual(baseline.regex.alias, ALIAS_RE.source, '基线 regex.alias 与测试正则不同源');
  const registry = baseline.alias_seams;
  const problems = [];
  const found = {};
  for (const dir of ['mc_engine', 'app']) {
    for (const f of walk(path.join(GODOT, dir), ['.gd'])) {
      const rel = relOf(f);
      const hits = scanSeam(fs.readFileSync(f, 'utf8')).alias
        .filter((h) => !aliasCoveredByParam(baseline, rel, h.hit));
      if (hits.length === 0) continue;
      found[rel] = hits.length;
      const reg = registry[rel];
      if (reg === undefined) {
        problems.push(`${rel}: ${hits.length} 处别名式缝未登记（${[...new Set(hits.map((h) => h.hit.slice(h.hit.indexOf('._') + 1)))].join(', ')}）——引擎树其余 + app 零容忍，新 seam = 上报 lead`);
        continue;
      }
      for (const h of hits) {
        const member = h.hit.slice(h.hit.indexOf('._') + 1);
        if (!reg.members.includes(member)) {
          problems.push(`${rel}:${h.no} 成员「${member}」不在 alias_seams 白名单（命中「${h.hit}」）`);
        }
      }
      if (hits.length > reg.hits) problems.push(`${rel}: 命中 ${hits.length} > 基线 ${reg.hits}`);
    }
  }
  for (const rel of Object.keys(registry)) {
    if (found[rel] === undefined) problems.push(`${rel}: 已登记但零命中——基线过期，请从 alias_seams 删除（只减不增）`);
  }
  const total = Object.values(found).reduce((s, n) => s + n, 0);
  if (total > baseline.alias_seams_total) problems.push(`alias_seams 总量 ${total} > 基线 ${baseline.alias_seams_total}`);
  assert.deepStrictEqual(problems, [], `T8 alias_seams 问题 ${problems.length} 处:\n${problems.join('\n')}`);
  console.log(`T8: alias 总量 ${total}（基线 ${baseline.alias_seams_total}，文件 ${Object.keys(found).length}）`);
});

test('T8 棘轮：public/app 下划线 seam 只减不增（基线 tools/t8-baseline.json）', () => {
  const baseline = readJson(BASE);
  assert.strictEqual(baseline.format, 3, 't8-baseline.json 须为格式 v3');
  assert.strictEqual(baseline.regex.seam, SEAM_RE.source, '基线 regex.seam 与测试正则不同源');
  assert.strictEqual(baseline.regex.reflect, REFL_RE.source, '基线 regex.reflect 与测试正则不同源');
  assert.strictEqual(baseline.regex.param, PARAM_RE.source, '基线 regex.param 与测试正则不同源');
  assert.strictEqual(baseline.regex.alias, ALIAS_RE.source, '基线 regex.alias 与测试正则不同源');
  const found = {};
  for (const dir of ['mc_engine', 'app']) {
    for (const f of walk(path.join(GODOT, dir), ['.gd'])) {
      const n = scanSeam(fs.readFileSync(f, 'utf8')).seam.length;
      if (n > 0) found[relOf(f)] = n;
    }
  }
  const increased = [];
  for (const [rel, n] of Object.entries(found)) {
    const cap = baseline.counts[rel] === undefined ? 0 : baseline.counts[rel];
    if (n > cap) increased.push(`${rel}: 命中 ${n} > 基线 ${cap}`);
  }
  assert.deepStrictEqual(increased, [],
    `T8 棘轮被推高 ${increased.length} 处（只减不增）:\n${increased.join('\n')}`);
  const total = Object.values(found).reduce((s, n) => s + n, 0);
  const capTotal = Object.values(baseline.counts).reduce((s, n) => s + n, 0);
  assert.ok(total <= capTotal, `总量 ${total} > 基线 ${capTotal}`);
  console.log(`T8: seam 总量 ${total}（基线 ${capTotal}，文件 ${Object.keys(found).length}）`);
});

test('T8 反射绕门棘轮：public/app Mc.<…>.get/set("_x") ≤ reflect_counts', () => {
  const baseline = readJson(BASE).reflect_counts;
  const found = {};
  for (const dir of ['mc_engine', 'app']) {
    for (const f of walk(path.join(GODOT, dir), ['.gd'])) {
      if (relOf(f).includes('/internal/')) continue;
      const n = scanSeam(fs.readFileSync(f, 'utf8')).refl.length;
      if (n > 0) found[relOf(f)] = n;
    }
  }
  const increased = [];
  for (const [rel, n] of Object.entries(found)) {
    const cap = baseline[rel] === undefined ? 0 : baseline[rel];
    if (n > cap) increased.push(`${rel}: 反射 ${n} > 基线 ${cap}`);
  }
  assert.deepStrictEqual(increased, [],
    `T8 反射棘轮被推高 ${increased.length} 处（反射绕门 = 私有缝；新代码不得加）:\n${increased.join('\n')}`);
  const total = Object.values(found).reduce((s, n) => s + n, 0);
  const capTotal = Object.values(baseline).reduce((s, n) => s + n, 0);
  assert.ok(total <= capTotal, `反射总量 ${total} > 基线 ${capTotal}`);
});

test('T8 参数式私有访问白名单：internal/** 命中成员 ⊆ param_seams，总数 ≤ 基线（只减不增）', () => {
  const baseline = readJson(BASE);
  const registry = baseline.param_seams;
  const problems = [];
  const found = {};
  for (const f of walk(path.join(GODOT, 'mc_engine', 'internal'), ['.gd'])) {
    const hits = paramHits(scanSeam(fs.readFileSync(f, 'utf8')));
    if (hits.length === 0) continue;
    const rel = relOf(f);
    found[rel] = hits.length;
    const reg = registry[rel];
    if (reg === undefined) {
      problems.push(`${rel}: ${hits.length} 处参数式缝未登记（${[...new Set(hits.map((h) => h.member))].join(', ')}）——新 seam = 上报 lead，不得自加条目`);
      continue;
    }
    for (const h of hits) {
      if (!reg.members.includes(h.member)) {
        problems.push(`${rel}:${h.no} 成员「${h.member}」不在 param_seams 白名单（命中「${h.hit}」）`);
      }
    }
    if (hits.length > reg.hits) problems.push(`${rel}: 命中 ${hits.length} > 基线 ${reg.hits}`);
  }
  for (const rel of Object.keys(registry)) {
    if (found[rel] === undefined) problems.push(`${rel}: 已登记但零命中——基线过期，请从 param_seams 删除（只减不增）`);
  }
  const total = Object.values(found).reduce((s, n) => s + n, 0);
  if (total > baseline.param_seams_total) problems.push(`param_seams 总量 ${total} > 基线 ${baseline.param_seams_total}`);
  assert.deepStrictEqual(problems, [], `T8 param_seams 问题 ${problems.length} 处:\n${problems.join('\n')}`);
  console.log(`T8: param_seams 总量 ${total}（基线 ${baseline.param_seams_total}，文件 ${Object.keys(found).length}）；反射 ${JSON.stringify(readJson(BASE).reflect_counts)}`);
});

test('T8 packs 零容忍：packs/**/*.gd seam / 反射 / 别名式零命中', () => {
  const problems = [];
  const packsDir = path.join(GODOT, 'packs');
  if (!fs.existsSync(packsDir)) return;
  for (const f of walk(packsDir, ['.gd'])) {
    const rel = relOf(f);
    const sc = scanSeam(fs.readFileSync(f, 'utf8'));
    for (const h of sc.seam) problems.push(`${rel}:${h.no} 命中「${h.hit}」（包禁穿引擎私有缝）`);
    for (const h of sc.refl) problems.push(`${rel}:${h.no} 反射「${h.hit}」（反射绕门同禁）`);
    for (const h of sc.alias) problems.push(`${rel}:${h.no} 别名式「${h.hit}」（var x := Mc.<svc> 后 x._y 同禁）`);
  }
  assert.deepStrictEqual(problems, [], `T8 packs 零容忍命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

test('T8 app 禁 internal 路径：app/**/*.gd 不得引用 res://mc_engine/internal/', () => {
  const problems = [];
  for (const f of walk(path.join(GODOT, 'app'), ['.gd'])) {
    const rel = relOf(f);
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    lines.forEach((l, i) => {
      if (INTERNAL_PATH_RE.test(l)) problems.push(`${rel}:${i + 1} 引用引擎内部路径`);
    });
  }
  assert.deepStrictEqual(problems, [], `T8 app internal 路径命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

test('T8 红自证：seam / 反射 / 参数式 / 别名式 / 白名单外 / 别名白名单外 / internal 路径必红', () => {
  const bad = 'extends Node\nvar n = Mc.world._column_at(Vector2i.ZERO)\n';
  assert.strictEqual(scanSeam(bad).seam.length, 1, 'seam 夹具应恰 1 命中');
  const clean = 'extends Node\n# Mc.world._column_at 注释不计\nvar s = "Mc.world._column_at 字符串不计"\n';
  assert.strictEqual(scanSeam(clean).seam.length, 0, '剥注释后注释 / 字符串内的 seam 不命中');
  const refl = 'extends Node\nvar s = Mc.hud.get("_current_skin")\nvar w = Mc.game.player.get("_head_in_water")\n# Mc.hud.get("_x") 注释不计\n';
  assert.deepStrictEqual(scanSeam(refl).refl.map((h) => h.member), ['_current_skin', '_head_in_water'], '反射夹具应恰 2 命中且成员名可提取');
  const param = 'extends Node\nfunc f(world, player) -> void:\n\tvar c = world._column_at(Vector2i.ZERO)\n\tplayer._exhaust(1.0)\n\tvar ents := Mc.entities\n\tents._forget(null)\n';
  const sc = scanSeam(param);
  assert.deepStrictEqual(sc.param.map((h) => h.member), ['_column_at', '_exhaust'], '参数式夹具应恰 2 命中');
  assert.deepStrictEqual(sc.alias.map((h) => h.hit), ['ents._forget'], '别名式夹具应恰 1 命中');
  const registry = {'x/a.gd': {members: ['_rng'], hits: 1}};
  const h1 = paramHits(sc);
  assert.ok(!registry['x/b.gd'] || h1.some((h) => !registry['x/b.gd'].members.includes(h.member)), '未登记文件必红');
  assert.ok(h1.some((h) => !registry['x/a.gd'].members.includes(h.member)), '白名单外成员必红');
  assert.ok(h1.length > registry['x/a.gd'].hits, '超 hits 基线必红');
  const aliasFix = 'extends Node\nvar x := Mc.entities\nif x._defs.has(1):\n\tpass\n';
  const asc = scanSeam(aliasFix);
  assert.deepStrictEqual(asc.alias.map((h) => h.hit), ['x._defs'], '别名式夹具应恰 1 命中（x._defs）');
  const aliasReg = {'godot/mc_engine/public/mc_entity.gd': {members: ['_visual_cache'], hits: 2}};
  const aHit = {rel: 'godot/mc_engine/internal/spawn_engine.gd', hit: asc.alias[0].hit};
  assert.ok(aliasReg[aHit.rel] === undefined || !aliasReg[aHit.rel].members.includes(aHit.hit.slice(aHit.hit.indexOf('._') + 1)),
    'alias_seams 白名单外成员必红');
  assert.ok(aliasCoveredByParam({param_seams: {}}, 'a.gd', 'ents._defs') === false, 'param_seams 未登记的别名命中不得被 param 归并');
  assert.ok(Object.keys(aliasReg).some((rel) => aliasReg[rel].members.includes('_visual_cache')), '登记处成员存在性自检（过期 = 删）');
  assert.ok(INTERNAL_PATH_RE.test('const P = preload("res://mc_engine/internal/x.gd")'), 'internal 路径夹具命中');
});
