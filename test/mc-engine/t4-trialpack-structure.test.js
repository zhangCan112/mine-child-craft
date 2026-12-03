'use strict';
/* T4-结构 — TrialPack 目录结构（票 W0-02 / plan §2.3）
   godot/packs/trial/ 不存在 → skip（W0-05 前置）；存在则：
   manifest 必含 id/api/data；.tres 的 ext_resource 只许 res://mc_engine/public/；
   .tres 的 id/result_id/input/place_block 必带命名空间前缀；T2 扫描器对该目录零命中。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const TRIAL = path.join(ROOT, 'godot', 'packs', 'trial');
const PATTERNS = readJson(path.join(ROOT, 'godot', 'tools', 't2-patterns.json'));

test('T4-结构 TrialPack', (t) => {
  if (!fs.existsSync(TRIAL)) return t.skip('TrialPack 未建（W0-05）');
  const manifestPath = path.join(TRIAL, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return t.skip('TrialPack 未建（W0-05）');
  const problems = [];
  // ① manifest 键
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const key of ['id', 'api', 'data']) {
    assert.ok(manifest[key] !== undefined, `manifest 缺键 ${key}`);
  }
  assert.ok(!manifest.id.includes(':'), 'manifest.id 应为纯命名空间');
  // ② .tres ext_resource 前缀 + 命名空间 id
  for (const f of walk(TRIAL, ['.tres', '.tscn'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const raw = fs.readFileSync(f, 'utf8');
    const re = /\[ext_resource[^\]]*path="([^"]+)"/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (!m[1].startsWith('res://mc_engine/public/')) {
        problems.push(`${rel} ext_resource 越界: ${m[1]}（只许 res://mc_engine/public/）`);
      }
    }
    const ns = /^(id|result_id|input|place_block)\s*=\s*&"([^"]*)"/gm;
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
