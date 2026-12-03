'use strict';
/* T2 — 内部引用禁令（票 W0-02 / API §6 T2）
   扫 t2-patterns.json 的 full_scan（packs/**、tests/gate/**、tests/integration/**，gd/tres/tscn）
   与 whitebox_scan（tests/unit 只禁 public_class + wall_clock）；
   .gd 分两路：string_rules（internal_path/facade_bypass/file_io）扫「剥注释留字符串」的 text
   （preload/load("res://mc_engine/internal/…")、"user://"、get_node("/root/Mc…") 才扫得到），
   其余标识符规则扫剥注释+字符串的 code；.tres/.tscn 原文行扫全部规则；
   packs 下 manifest.json 的 id 为纯命名空间（walk 收 .json 真跑 scanManifest）；
   报错格式 `文件:行 命中规则 片段`；行尾 `# t2:allow <理由>` 豁免但理由须登记 tools/t2-allow.json。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, matchAny, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const PATTERNS = readJson(path.join(GODOT, 'tools', 't2-patterns.json'));
const ALLOW = readJson(path.join(GODOT, 'tools', 't2-allow.json'));
const ALLOW_MARKER = /^\s*t2:allow\s+(.+?)\s*$/;
const STRING_RULES = new Set(PATTERNS.string_rules || []);

function scanFile(file, ruleNames, problems, gdStrip) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const raw = fs.readFileSync(file, 'utf8');
  const rows = gdStrip ? processGd(raw) : raw.split(/\r?\n/).map((l, i) => ({no: i + 1, code: l, text: l, comment: ''}));
  const isGd = file.endsWith('.gd');
  for (const r of rows) {
    const allow = r.comment.match(ALLOW_MARKER);
    if (allow && !(ALLOW[rel] && ALLOW[rel][allow[1]] === true)) {
      problems.push(`${rel}:${r.no} t2:allow 理由未登记 「${allow[1]}」`);
    }
    for (const rule of ruleNames) {
      let re = PATTERNS.full[rule];
      if (rule === 'node3d_tripwire') {
        if (PATTERNS.tripwire_gd_only && !isGd) continue;
        if (PATTERNS.tripwire_skip_path_contains && rel.includes(PATTERNS.tripwire_skip_path_contains)) continue;
      }
      // .gd：字符串型规则扫 text（留字符串），其余扫 code（剥字符串）；非 .gd 原文行双路等价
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
  // S12：放宽为 &"…" 与 "…" 两种（String 型 id / 数组字典值也纳入）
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
    // 只查各 pack 根的 manifest.json（vanilla/raw-manifest.json 是资产清单，无 pack id）
    if (f.endsWith('manifest.json') && /^godot\/packs\/[^/]+\/manifest\.json$/.test(rel)) {
      scanManifest(f, problems);
    }
  }
  assert.deepStrictEqual(problems, [], `T2 命中 ${problems.length} 处:\n${problems.join('\n')}`);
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

// 红自证：字符串型规则必须扫得到字符串字面量内容（R1/R2）——
// preload("res://mc_engine/internal/x.gd") 与 get_node("/root/Mc…") 在剥字符串的旧 code 路径下
// 永不命中；本用例把含这两行的夹具落盘（test-results 已 gitignore）→ 断言两规则都红 → 清理。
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
