'use strict';
/* T3 — 零包无数值（票 W0-02 / API §6 T3 R-02）
   扫 godot/mc_engine 下全部 .gd 的字面量数字（剥注释与字符串后）：
   命中 known_gameplay → 红（应经 McHooks.rule 由 VanillaPack 供给）；
   否则须在 global_allow ∪ file_allow[文件]；行尾 `# t3:allow <理由>` 豁免但理由须登记 file_allow[文件]。 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const CFG = readJson(path.join(GODOT, 'tools', 't3_numbers.json'));
// S8: 覆盖十六进制 0x… 与科学计数法 42e-2（词法 tripwire 固有边界：算术组合/字符串 to_float 不在拦截范围）
const NUM_RE = /(?<![\w.])((?:0x[0-9A-Fa-f]+)|(?:(?:\d+\.\d+|\d+)(?:[eE][-+]?\d+)?))(?![\w.])/g;
const MARKER_RE = /^\s*t3:allow\s*(.*)$/;

test('T3 零包无数值：mc_engine 字面量全在白名单', () => {
  const problems = [];
  const files = walk(path.join(GODOT, 'mc_engine'), ['.gd']);
  for (const f of files) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const fileAllow = CFG.file_allow[rel] || {};
    for (const r of processGd(require('node:fs').readFileSync(f, 'utf8'))) {
      const marker = r.comment.match(MARKER_RE);
      let m;
      NUM_RE.lastIndex = 0;
      while ((m = NUM_RE.exec(r.code)) !== null) {
        const num = m[1];
        const rule = CFG.known_gameplay[num];
        const registered = marker && fileAllow[num] !== undefined;
        if (registered) continue; // 已登记的临时豁免行
        if (rule) {
          problems.push(`${rel}:${r.no} 数值 ${num} 是玩法数值（${rule}）` +
            ` 应经 McHooks.rule("${rule}") 由 VanillaPack 供给` +
            (marker ? `；# t3:allow 理由「${(marker[1] || '').trim() || '(空)'}」未在 file_allow[${rel}] 登记` : ''));
        } else if (!CFG.global_allow.includes(num) && fileAllow[num] === undefined) {
          problems.push(`${rel}:${r.no} 数值 ${num} 不在白名单` +
            `（登记方式：确属结构常量 → 改 t3_numbers.json global_allow；` +
            `临时豁免 → 行尾 # t3:allow 理由 并登记 file_allow["${rel}"]["${num}"]）` +
            (marker ? `；# t3:allow 理由未登记` : ''));
        }
      }
    }
  }
  assert.deepStrictEqual(problems, [], `T3 白名单外数值 ${problems.length} 处:\n${problems.join('\n')}`);
});
