'use strict';
/* T8 — 下划线第二接口棘轮门禁（票 W4-05 契约 7 / arch-review-w3 欠账一）
   ① 棘轮：扫 godot/mc_engine 与 godot/app 两棵树的全部 .gd 的 `Mc\.[a-z]+\._[a-z]`（剥注释照 T2：
     # 与成对三引号字符串都剥；不扫参数名——正则要求点后紧跟下划线），
     每文件命中数 ≤ tools/t8-baseline.json 登记数（只减不增；基线无的文件须为 0）。
   ② packs 零容忍：packs 树 .gd 同正则零命中（包不得穿引擎私有缝）。
   ③ app 禁 internal 路径：app 树 .gd 不得出现 res://mc_engine/internal/（诊断页归 tools/pages/）。
   红自证：对内联夹具跑同一扫描函数，三类各造一命中必红。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const BASE = path.join(ROOT, 'tools', 't8-baseline.json');
const SEAM_RE = /Mc\.[a-z]+\._[a-z]/g;
const INTERNAL_PATH_RE = /res:\/\/mc_engine\/internal\//;

// 单文件扫描：processGd 剥注释与字符串（照 T2 口径），返回命中行号数组
function scanSeam(src) {
  const hits = [];
  for (const r of processGd(src)) {
    SEAM_RE.lastIndex = 0;
    let m;
    while ((m = SEAM_RE.exec(r.code)) !== null) hits.push({no: r.no, hit: m[0]});
  }
  return hits;
}

test('T8 棘轮：public/app 下划线 seam 只减不增（基线 tools/t8-baseline.json）', () => {
  const baseline = readJson(BASE).counts;
  const found = {};
  for (const dir of ['mc_engine', 'app']) {
    for (const f of walk(path.join(GODOT, dir), ['.gd'])) {
      const rel = path.relative(ROOT, f).replace(/\\/g, '/');
      const hits = scanSeam(fs.readFileSync(f, 'utf8'));
      if (hits.length > 0) found[rel] = hits.length;
    }
  }
  const increased = [];
  for (const [rel, n] of Object.entries(found)) {
    const cap = baseline[rel] === undefined ? 0 : baseline[rel];
    if (n > cap) increased.push(`${rel}: 命中 ${n} > 基线 ${cap}`);
  }
  assert.deepStrictEqual(increased, [],
    `T8 棘轮被推高 ${increased.length} 处（只减不增）:\n${increased.join('\n')}`);
  const total = Object.values(found).reduce((s, n) => s + n, 0);
  const capTotal = Object.values(baseline).reduce((s, n) => s + n, 0);
  assert.ok(total <= capTotal, `总量 ${total} > 基线 ${capTotal}`);
  console.log(`T8: seam 总量 ${total}（基线 ${capTotal}，文件 ${Object.keys(found).length}）`);
});

test('T8 packs 零容忍：packs/**/*.gd 零 seam 命中', () => {
  const problems = [];
  const packsDir = path.join(GODOT, 'packs');
  if (!fs.existsSync(packsDir)) return;
  for (const f of walk(packsDir, ['.gd'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    for (const h of scanSeam(fs.readFileSync(f, 'utf8'))) {
      problems.push(`${rel}:${h.no} 命中「${h.hit}」（包禁穿引擎私有缝）`);
    }
  }
  assert.deepStrictEqual(problems, [], `T8 packs 零容忍命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

test('T8 app 禁 internal 路径：app/**/*.gd 不得引用 res://mc_engine/internal/', () => {
  const problems = [];
  for (const f of walk(path.join(GODOT, 'app'), ['.gd'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    lines.forEach((l, i) => {
      if (INTERNAL_PATH_RE.test(l)) problems.push(`${rel}:${i + 1} 引用引擎内部路径`);
    });
  }
  assert.deepStrictEqual(problems, [], `T8 app internal 路径命中 ${problems.length} 处:\n${problems.join('\n')}`);
});

// 红自证：内联夹具各造一命中 → 同一扫描必红（不落盘、不动真文件）
test('T8 红自证：seam / packs / internal 路径三类必红', () => {
  const bad = 'extends Node\nvar n = Mc.world._column_at(Vector2i.ZERO)\n';
  assert.strictEqual(scanSeam(bad).length, 1, 'seam 夹具应恰 1 命中');
  // 注释与字符串照 T2 剥除：注释里的 seam 不命中
  const clean = 'extends Node\n# Mc.world._column_at 注释不计\nvar s = "Mc.world._column_at 字符串不计"\n';
  assert.strictEqual(scanSeam(clean).length, 0, '剥注释后注释 / 字符串内的 seam 不命中');
  assert.ok(INTERNAL_PATH_RE.test('const P = preload("res://mc_engine/internal/x.gd")'), 'internal 路径夹具命中');
});
