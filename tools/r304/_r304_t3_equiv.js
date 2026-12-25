'use strict';
/* R3-04 迁移前等价性验证（一次性脚本，不入门禁）：
   把 t3:allow 行内标记临时当作不存在，按「数值在 file_allow 即放行」的新口径重扫，与旧口径结果比对。
   输出：旧口径问题数 / 新口径问题数 / 差异明细。差异为 0 ⇒ 迁移不放宽也不收紧。 */
const fs = require('node:fs');
const path = require('node:path');
const {walk, processGd, readJson} = require('../../test/mc-engine/helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const CFG = readJson(path.join(GODOT, 'tools', 't3_numbers.json'));
const NUM_RE = /(?<![\w.])((?:0x[0-9A-Fa-f]+)|(?:(?:\d+\.\d+|\d+)(?:[eE][-+]?\d+)?))(?![\w.])/g;
const MARKER_RE = /^\s*t3:allow\s*(.*)$/;

function scan(markerMode) {
  const problems = [];
  const usedKeys = new Set();
  for (const f of walk(path.join(GODOT, 'mc_engine'), ['.gd'])) {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const fileAllow = CFG.file_allow[rel] || {};
    for (const r of processGd(fs.readFileSync(f, 'utf8'))) {
      const marker = r.comment.match(MARKER_RE);
      let m;
      NUM_RE.lastIndex = 0;
      while ((m = NUM_RE.exec(r.code)) !== null) {
        const num = m[1];
        const rule = CFG.known_gameplay[num];
        if (markerMode === 'new') {
          if (CFG.global_allow.includes(num) || fileAllow[num] !== undefined) {
            if (fileAllow[num] !== undefined) usedKeys.add(`${rel}|${num}`);
            continue;
          }
          problems.push(`${rel}:${r.no} ${num}`);
        } else {
          const registered = marker && fileAllow[num] !== undefined;
          if (registered) { usedKeys.add(`${rel}|${num}`); continue; }
          const allowed = !rule && (CFG.global_allow.includes(num) || fileAllow[num] !== undefined);
          if (allowed) continue;
          problems.push(`${rel}:${r.no} ${num}`);
        }
      }
    }
  }
  return {problems, usedKeys};
}

const oldR = scan('old');
const newR = scan('new');
console.log(`old: problems=${oldR.problems.length}`);
console.log(`new: problems=${newR.problems.length}`);
const oldSet = new Set(oldR.problems);
const newSet = new Set(newR.problems);
const onlyNew = newR.problems.filter((p) => !oldSet.has(p));
const onlyOld = oldR.problems.filter((p) => !newSet.has(p));
console.log(`only in new (收紧): ${onlyNew.length}`);
for (const p of onlyNew.slice(0, 30)) console.log('  + ' + p);
console.log(`only in old (放宽): ${onlyOld.length}`);
for (const p of onlyOld.slice(0, 30)) console.log('  - ' + p);
let stale = 0;
for (const [file, nums] of Object.entries(CFG.file_allow)) {
  for (const num of Object.keys(nums)) {
    if (!newR.usedKeys.has(`${file}|${num}`)) { stale++; console.log(`  stale: ${file} [${num}] ${nums[num]}`); }
  }
}
console.log(`stale registrations (登记了但代码里没有该数值): ${stale}`);
