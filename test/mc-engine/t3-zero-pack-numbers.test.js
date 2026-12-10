'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('./helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const CFG = readJson(path.join(GODOT, 'tools', 't3_numbers.json'));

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
  const stale = [];
  for (const [file, nums] of Object.entries(CFG.file_allow)) {
    for (const num of Object.keys(nums)) {
      if (!used.has(`${file}|${num}`)) stale.push(`${file} ["${num}"] ${nums[num]}`);
    }
  }
  assert.deepStrictEqual(stale, [], `T3 file_allow 陈旧登记 ${stale.length} 条（代码里已无该数值，删除该条）:\n${stale.join('\n')}`);
});
