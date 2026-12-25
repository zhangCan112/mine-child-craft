'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, matchAny, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const PATTERNS = readJson(path.join(GODOT, 'tools', 't2-patterns.json'));
const ALLOW = readJson(path.join(GODOT, 'tools', 't2-allow.json'));
const STRING_RULES = new Set(PATTERNS.string_rules || []);
const ALLOW_USED_PER_FILE = {};

function scanFile(file, ruleNames, problems, gdStrip) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const rows = gdStrip ? processGd(raw) : raw.split(/\r?\n/).map((l, i) => ({no: i + 1, code: l, text: l, comment: ''}));
  const rawLines = raw.split(/\r?\n/);
  const keyOf = (r) => rawLines[r.no - 1].replace(/\s*#\s*t[23]:allow\b.*$/, '').trim();
  const isGd = file.endsWith('.gd');
  const lineAllow = (ALLOW[rel] && ALLOW[rel].lines) || {};
  const allowUsed = ALLOW_USED_PER_FILE[rel] || (ALLOW_USED_PER_FILE[rel] = new Set());
  for (const r of rows) {
    const codeKey = keyOf(r);
    const allow = Object.prototype.hasOwnProperty.call(lineAllow, codeKey) ? lineAllow[codeKey] : null;
    if (allow) allowUsed.add(codeKey);
    for (const rule of ruleNames) {
      let re = PATTERNS.full[rule];
      if (rule === 'node3d_tripwire') {
        if (PATTERNS.tripwire_gd_only && !isGd) continue;
        if (PATTERNS.tripwire_skip_path_contains && rel.includes(PATTERNS.tripwire_skip_path_contains)) continue;
      }
      const target = isGd && STRING_RULES.has(rule) ? r.text : r.code;
      const rx = new RegExp(re, 'g');
      let m;
      while ((m = rx.exec(target)) !== null) {
        if (allow) break;
        problems.push(`${rel}:${r.no} 命中规则 ${rule} 片段「${m[0]}」`);
      }
    }
  }
}

function scanNsPrefix(file, problems) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const re = /^(id|result_id|input|place_block)\s*=\s*&?"([^"]*)"/gm;
  let m;
  while ((m = re.exec(raw)) !== null) {
    if (!m[2].includes(':')) {
      problems.push(`${rel}:${
        raw.slice(0, m.index).split(/\r?\n/).length} 命中规则 ns_prefix 字段 ${m[1]}="${m[2]}" 缺命名空间前缀`);
    }
  }
}

function scanManifest(file, problems) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const id = JSON.parse(fs.readFileSync(file, 'utf8')).id;
  if (typeof id !== 'string' || !id || id.includes(':')) {
    problems.push(`${rel} manifest.id 应为纯命名空间（不含 :），实际「${id}」`);
  }
}

test('T2 内部引用禁令：full_scan 零命中 + manifest.id 纯命名空间', () => {
  const problems = [];
  const all = walk(GODOT, ['.gd', '.tres', '.tscn', '.json']);
  for (const f of all) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    if (matchAny(rel, PATTERNS.full_scan)) {
      scanFile(f, Object.keys(PATTERNS.full), problems, f.endsWith('.gd'));
      if (f.endsWith('.tres')) scanNsPrefix(f, problems);
    }
    if (matchAny(rel, PATTERNS.whitebox_scan)) {
      scanFile(f, PATTERNS.whitebox, problems, true);
    }
    if (f.endsWith('manifest.json') && /^godot\/packs\/[^/]+\/manifest\.json$/.test(rel)) {
      scanManifest(f, problems);
    }
  }
  assert.deepStrictEqual(problems, [], `T2 命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

test('T2 t2-allow.json 基线不过期：lines 登记项全部仍被用到', () => {
  const stale = [];
  for (const [rel, entry] of Object.entries(ALLOW)) {
    for (const code of Object.keys(entry.lines || {})) {
      if (!(ALLOW_USED_PER_FILE[rel] && ALLOW_USED_PER_FILE[rel].has(code))) {
        stale.push(`${rel} lines["${code.slice(0, 70)}"]`);
      }
    }
  }
  assert.deepStrictEqual(stale, [], `t2-allow.json 陈旧登记 ${stale.length} 条（代码里已无该行，删除该条）:\n${stale.join('\n')}`);
});

test('T2 tripwire — packs 禁止绕过门面 new 公开类（S14）', () => {
  const problems = [];
  const packsDir = path.join(GODOT, 'packs');
  if (!fs.existsSync(packsDir)) return;
  const bypass = /\bMc[A-Z]\w*\.new\(/;
  for (const f of walk(packsDir, ['.gd'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    for (const r of processGd(fs.readFileSync(f, 'utf8'))) {
      const m = r.code.match(bypass);
      if (m) problems.push(`${rel}:${r.no} 命中规则 facade_new 片段「${m[0]}」（须走 Mc.xxx）`);
    }
  }
  assert.deepStrictEqual(problems, [], `S14 bypass 命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

test('T2 红自证：未登记的违规行必红，登记只放行精确匹配的那一行', () => {
  const dir = path.join(GODOT, 'test-results');
  fs.mkdirSync(dir, {recursive: true});
  const fixture = path.join(dir, 't2_lines_probe_fixture.gd');
  const rel = 'godot/test-results/t2_lines_probe_fixture.gd';
  const allowedLine = 'const _Probe := preload("res://mc_engine/internal/chunk_column.gd")';
  const sneakyLine = 'const _Probe2 := preload("res://mc_engine/internal/chunk_column.gd")';
  fs.writeFileSync(fixture, [allowedLine, sneakyLine, ''].join('\n'), 'utf8');
  ALLOW[rel] = {lines: {[allowedLine]: '夹具放行行'}};
  ALLOW_USED_PER_FILE[rel] = new Set();
  try {
    const problems = [];
    scanFile(fixture, ['internal_path'], problems, true);
    assert.strictEqual(problems.length, 1, `应恰 1 处命中（只有未登记的那行）: ${problems.join('; ')}`);
    assert.ok(problems[0].startsWith(`${rel}:2 `), `命中的应是第 2 行（未登记者）: ${problems[0]}`);
    assert.ok(ALLOW_USED_PER_FILE[rel].has(allowedLine), '登记行被记为已用到');
  } finally {
    delete ALLOW[rel];
    delete ALLOW_USED_PER_FILE[rel];
    fs.rmSync(fixture, {force: true});
  }
});

test('T2 internal 常量禁令：public/packs 禁引用 internal 非下划线常量', () => {
  const problems = [];
  const dirs = [path.join(GODOT, 'mc_engine', 'public'), path.join(GODOT, 'packs')];
  const preloadRe = /([A-Za-z_]\w*)\s*(?::=|=|:)\s*preload\(\s*["']res:\/\/mc_engine\/internal\//;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const f of walk(dir, ['.gd'])) {
      const rel = path.relative(ROOT, f).replace(/\\/g, '/');
      const rows = processGd(fs.readFileSync(f, 'utf8'));
      const aliases = new Set();
      for (const r of rows) {
        const m = r.code.match(preloadRe);
        if (m) aliases.add(m[1]);
      }
      for (const r of rows) {
        for (const name of aliases) {
          const re = new RegExp(`\\b${name}\\.([A-Za-z]\\w*)`, 'g');
          let m;
          while ((m = re.exec(r.code)) !== null) {
            if (m[1] === 'new' || m[1].startsWith('_') || /^_?[a-z]/.test(m[1])) continue;
            problems.push(`${rel}:${r.no} 命中规则 internal_const 片段「${m[0]}」`);
          }
        }
      }
    }
  }
  assert.deepStrictEqual(problems, [], `T2 internal_const 命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

test('T2 红自证：引用 internal 非下划线常量必红', () => {
  const dir = path.join(GODOT, 'test-results');
  fs.mkdirSync(dir, {recursive: true});
  const fixture = path.join(dir, 't2_const_probe_fixture.gd');
  fs.writeFileSync(fixture, [
    'extends Node',
    'const _Column := preload("res://mc_engine/internal/chunk_column.gd")',
    'var ok_read := _Column._READY == 5',
    'var bad := _Column.GENERATED',
    '',
  ].join('\n'), 'utf8');
  try {
    const problems = [];
    const rows = processGd(fs.readFileSync(fixture, 'utf8'));
    for (const r of rows) {
      const re = /\b_Column\.([A-Za-z]\w*)/g;
      let m;
      while ((m = re.exec(r.code)) !== null) {
        if (m[1] === 'new' || m[1].startsWith('_')) continue;
        problems.push(`${path.relative(ROOT, fixture)}:${r.no} 命中规则 internal_const 片段「${m[0]}」`);
      }
    }
    assert.strictEqual(problems.length, 1, `应恰 1 处命中（_Column.GENERATED）: ${problems.join('; ')}`);
  } finally {
    fs.rmSync(fixture, {force: true});
  }
});

test('T2 红自证：字符串字面量内部引用必红', () => {
  const dir = path.join(GODOT, 'test-results');
  fs.mkdirSync(dir, {recursive: true});
  const fixture = path.join(dir, 't2_string_probe_fixture.gd');
  fs.writeFileSync(fixture, [
    'extends Node',
    'const P = preload("res://mc_engine/internal/x.gd")',
    'var n = get_node("/root/McBlocks")',
    '',
  ].join('\n'), 'utf8');
  try {
    const problems = [];
    scanFile(fixture, ['internal_path', 'facade_bypass'], problems, true);
    assert.ok(problems.some((p) => p.includes('internal_path')),
      `internal_path 未命中 preload 字符串: ${problems.join('; ')}`);
    assert.ok(problems.some((p) => p.includes('facade_bypass')),
      `facade_bypass 未命中 get_node("/root/Mc…"): ${problems.join('; ')}`);
    assert.strictEqual(problems.length, 2, `应恰 2 处命中: ${problems.join('; ')}`);
  } finally {
    fs.rmSync(fixture, {force: true});
  }
});
