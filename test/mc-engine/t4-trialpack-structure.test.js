'use strict';
/* T4-结构 — TrialPack 目录结构（票 W0-02 / plan §2.3；票 W11-01 契约 6 扩面）
   godot/packs/trial/ 不存在 → skip（W0-05 前置）；存在则：
   manifest 必含 id/api/data 且 data 含 blocks/items/recipes/entities 四 glob（全量活体证明）；
   .tres/.tscn 的 ext_resource：只许 res://mc_engine/public/ 与 res://packs/trial/（包内资源）；
   hud/ 子目录收紧——只许 res://mc_engine/public/hud/<id>_base.tscn（皮肤基场景）+
   res://mc_engine/public/mc_hud_skin.gd（皮肤数据脚本）+ res://packs/trial/，且皮肤场景不挂脚本；
   .tres 的 id/result_id/input/place_block 必带命名空间前缀；T2 扫描器对该目录零命中。
   红自证：同一判定函数对内联夹具（vanilla 路径 / internal 脚本 / hud 挂脚本）必红。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const TRIAL = path.join(ROOT, 'godot', 'packs', 'trial');
const PATTERNS = readJson(path.join(ROOT, 'godot', 'tools', 't2-patterns.json'));

const ALLOW_PUBLIC = 'res://mc_engine/public/';
const ALLOW_TRIAL = 'res://packs/trial/';
const HUD_BASE_RE = /^res:\/\/mc_engine\/public\/hud\/[a-z0-9_]+_base\.tscn$/;
const SKIN_SCRIPT = 'res://mc_engine/public/mc_hud_skin.gd';
const EXT_RE = /\[ext_resource[^\]]*type="(\w+)"[^\]]*path="([^"]+)"|\[ext_resource[^\]]*path="([^"]+)"[^\]]*type="(\w+)"/g;

// ext_resource 判定（rel = 仓库相对路径，type / p = 资源类型与路径）→ 违规说明或 null
function extProblem(rel, type, p) {
  if (rel.includes('/hud/')) {
    if (type === 'Script') return p === SKIN_SCRIPT ? null : '皮肤场景只许挂 McHudSkin 数据脚本，不得挂组件脚本';
    if (HUD_BASE_RE.test(p) || p.startsWith(ALLOW_TRIAL)) return null;
    return 'hud/ ext_resource 越界（只许 public/hud/<id>_base.tscn + packs/trial/）';
  }
  return p.startsWith(ALLOW_TRIAL) || p.startsWith(ALLOW_PUBLIC) ? null
    : 'ext_resource 越界（只许 res://mc_engine/public/ 与 res://packs/trial/）';
}

// 单文件 ext_resource 扫描：返回问题串数组
function scanExt(rel, raw) {
  const out = [];
  let m;
  EXT_RE.lastIndex = 0;
  while ((m = EXT_RE.exec(raw)) !== null) {
    const type = m[1] || m[4];
    const p = m[2] || m[3];
    const why = extProblem(rel, type, p);
    if (why) out.push(`${rel} ext_resource 越界: ${p}（${why}）`);
  }
  return out;
}

test('T4-结构 TrialPack', (t) => {
  if (!fs.existsSync(TRIAL)) return t.skip('TrialPack 未建（W0-05）');
  const manifestPath = path.join(TRIAL, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return t.skip('TrialPack 未建（W0-05）');
  const problems = [];
  // ① manifest 键 + 全量 data glob（W11-01：1 方块 + 1 物品 + 1 配方 + 1 怪）
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const key of ['id', 'api', 'data']) {
    assert.ok(manifest[key] !== undefined, `manifest 缺键 ${key}`);
  }
  assert.ok(!manifest.id.includes(':'), 'manifest.id 应为纯命名空间');
  for (const kind of ['blocks', 'items', 'recipes', 'entities']) {
    assert.ok(manifest.data && typeof manifest.data[kind] === 'string',
      `manifest.data 缺 ${kind} glob（T4 全量：1 方块 + 1 物品 + 1 配方 + 1 怪）`);
  }
  // ② .tres/.tscn ext_resource 前缀 + 命名空间 id
  for (const f of walk(TRIAL, ['.tres', '.tscn'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const raw = fs.readFileSync(f, 'utf8');
    problems.push(...scanExt(rel, raw));
    const ns = /^(id|result_id|input|place_block)\s*=\s*&?"([^"]*)"/gm;
    let m;
    while ((m = ns.exec(raw)) !== null) {
      if (!m[2].includes(':')) {
        problems.push(`${rel} 字段 ${m[1]}=&"${m[2]}" 缺命名空间前缀`);
      }
    }
  }
  // ③ .gd 也要过 T2 全表
  for (const f of walk(TRIAL, ['.gd'])) {
    for (const r of processGd(fs.readFileSync(f, 'utf8'))) {
      for (const rule of Object.keys(PATTERNS.full)) {
        if (rule === 'node3d_tripwire') continue;
        const rx = new RegExp(PATTERNS.full[rule], 'g');
        let m;
        while ((m = rx.exec(r.code)) !== null) {
          problems.push(`${path.relative(ROOT, f)}:${r.no} 命中规则 ${rule} 片段「${m[0]}」`);
        }
      }
    }
  }
  assert.deepStrictEqual(problems, [], `T4-结构问题:\n${problems.join('\n')}`);
});

// 红自证（W11-01 验收 2）：同一判定函数对四类夹具必红、对合法引用零命中
test('T4-结构 红自证：hud/ 与包外 ext_resource 越界必红', () => {
  const bad = [
    ['godot/packs/trial/hud/hotbar.tscn', 'PackedScene', 'res://packs/vanilla/hud/java_desktop/hotbar.tscn'],
    ['godot/packs/trial/hud/hotbar.tscn', 'Script', 'res://mc_engine/internal/hud/hud_hotbar.gd'],
    ['godot/packs/trial/hud/hotbar.tscn', 'Script', 'res://mc_engine/public/hud/hud_base.gd'],
    ['godot/packs/trial/hud/skin.tres', 'Texture2D', 'res://packs/vanilla/textures/gui/sprites/hud/hotbar.png'],
    ['godot/packs/trial/entities/drone.tres', 'Script', 'res://packs/vanilla/goals/melee_attack.gd'],
    ['godot/packs/trial/blocks/trial_block.tres', 'Script', 'res://mc_engine/internal/x.gd'],
  ];
  for (const [rel, type, p] of bad) {
    assert.ok(extProblem(rel, type, p), `夹具应红: ${rel} → ${p}`);
  }
  const good = [
    ['godot/packs/trial/hud/hotbar.tscn', 'PackedScene', 'res://mc_engine/public/hud/hotbar_base.tscn'],
    ['godot/packs/trial/hud/skin.tres', 'Script', 'res://mc_engine/public/mc_hud_skin.gd'],
    ['godot/packs/trial/hud/skin.tres', 'PackedScene', 'res://packs/trial/hud/hotbar.tscn'],
    ['godot/packs/trial/entities/drone.tres', 'Script', 'res://packs/trial/goals/orbit.gd'],
    ['godot/packs/trial/entities/drone.tres', 'Script', 'res://mc_engine/public/mc_entity_def.gd'],
  ];
  for (const [rel, type, p] of good) {
    assert.strictEqual(extProblem(rel, type, p), null, `合法引用误红: ${rel} → ${p}`);
  }
  // 原文扫描路径（type 在 path 之后的写法同样收得到）
  const raw = '[gd_scene load_steps=3 format=3]\n\n[ext_resource type="PackedScene" path="res://packs/vanilla/hud/x.tscn" id="1"]\n' +
    '[ext_resource path="res://packs/vanilla/hud/y.tscn" type="Script" id="2"]\n';
  assert.strictEqual(scanExt('godot/packs/trial/hud/a.tscn', raw).length, 2, '两种 ext_resource 写法都应命中');
  // 真实 hud/ 场景不挂组件脚本（回归：trial 皮肤只继承基场景改属性）
  for (const f of walk(path.join(TRIAL, 'hud'), ['.tscn'])) {
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\[ext_resource[^\]]*type="Script"/,
      `${path.relative(ROOT, f)} 皮肤场景不得挂脚本`);
  }
});
