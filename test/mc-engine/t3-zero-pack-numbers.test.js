'use strict';
/* T3 — 零包无数值（票 W0-02 / API §6 T3 R-02）
   扫 godot/mc_engine 下全部 .gd 的字面量数字（剥注释与字符串后）：
   命中 known_gameplay → 红（应经 McHooks.rule 由 VanillaPack 供给）；
   否则须在 global_allow ∪ file_allow[文件]。
   票 R3-04：豁免理由只住 t3_numbers.json（file_allow[文件][数值] = 理由），代码里不再写行内标记；
   登记了但代码里已无该数值的条目 = 基线过期，须删除（防登记表积陈旧项）。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const CFG = readJson(path.join(GODOT, 'tools', 't3_numbers.json'));
// S8：覆盖十六进制 0x… 与科学计数法 42e-2（词法 tripwire 固有边界：算术组合/字符串 to_float 不在拦截范围）
const NUM_RE = /(?<![\w.])((?:0x[0-9A-Fa-f]+)|(?:(?:\d+\.\d+|\d+)(?:[eE][-+]?\d+)?))(?![\w.])/g;

test('T3 零包无数值：mc_engine 字面量全在白名单', () => {
  const problems = [];
  const used = new Set();
  const files = walk(path.join(GODOT, 'mc_engine'), ['.gd']);
  for (const f of files) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const fileAllow = CFG.file_allow[rel] || {};
    for (const r of processGd(fs.readFileSync(f, 'utf8'))) {
      let m;
      NUM_RE.lastIndex = 0;
      while ((m = NUM_RE.exec(r.code)) !== null) {
        const num = m[1];
        const rule = CFG.known_gameplay[num];
        if (fileAllow[num] !== undefined) { used.add(`${rel}|${num}`); continue; }
        if (rule) {
          problems.push(`${rel}:${r.no} 数值 ${num} 是玩法数值（${rule}）` +
            ` 应经 McHooks.rule("${rule}") 由 VanillaPack 供给`);
        } else if (!CFG.global_allow.includes(num)) {
          problems.push(`${rel}:${r.no} 数值 ${num} 不在白名单` +
            `（登记方式：确属结构常量 → 改 t3_numbers.json global_allow；` +
            `按文件豁免 → file_allow["${rel}"]["${num}"] = 理由）`);
        }
      }
    }
  }
  assert.deepStrictEqual(problems, [], `T3 白名单外数值 ${problems.length} 处:\n${problems.join('\n')}`);
  // 基线不过期：登记了却没用到 = 陈旧项（只减不增纪律，同 T8）
  const stale = [];
  for (const [file, nums] of Object.entries(CFG.file_allow)) {
    for (const num of Object.keys(nums)) {
      if (!used.has(`${file}|${num}`)) stale.push(`${file} ["${num}"] ${nums[num]}`);
    }
  }
  assert.deepStrictEqual(stale, [], `T3 file_allow 陈旧登记 ${stale.length} 条（代码里已无该数值，删除该条）:\n${stale.join('\n')}`);
});
