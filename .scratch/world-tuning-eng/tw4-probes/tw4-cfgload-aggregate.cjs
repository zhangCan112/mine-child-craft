/* tw4-cfgload-aggregate.cjs — 把装载面普查的 JSONL 汇总成逐测试文件的表: 上下文形态 × 次数、装载后 WT_SIZE 分布。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-cfgload-aggregate.cjs <loads.jsonl> <out.md> <copy-root> [label]
     <copy-root> 用来把 JSONL 里的测试绝对路径折成相对路径; [label] 写进 md 首行的轮次标签(缺省 unlabelled)。
   控制台 ASCII; md 为 UTF-8。口径见 arch-tw4-default-480.md 附录 A · C2、附录 B。
   2026-11-26 入库; 入库时只改一处——md 首行原本写死「control copy, HEAD 52339e6, no switch」, 改成可选参数。 */
'use strict';
const fs = require('fs');
const path = require('path');

const [jsonl, outMd, root] = process.argv.slice(2);
const lines = fs.readFileSync(jsonl, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const byTest = new Map();
for (const r of lines) {
  const rel = path.relative(root, r.test).split(path.sep).join('/');
  if (!byTest.has(rel)) byTest.set(rel, []);
  byTest.get(rel).push(r);
}
function shape(loc) {
  if (loc === null) return 'noLocation';
  if (loc === 'ERR') return 'locErr';
  const m = /(?:^|[?&])wtSize=(\d+)/.exec(loc.search);
  if (m) return 'wtSize=' + m[1];
  return (loc.search ? 'locationNoWtSize{' + loc.search + '}' : 'locationEmptySearch') + '/' + loc.protocol;
}
const rows = [...byTest.entries()].map(([rel, recs]) => {
  const shapes = {};
  const wts = {};
  const vias = {};
  for (const r of recs) {
    const s = shape(r.loc);
    shapes[s] = (shapes[s] || 0) + 1;
    const w = String(r.wt);
    wts[w] = (wts[w] || 0) + 1;
    vias[r.via] = (vias[r.via] || 0) + 1;
  }
  return {rel, loads: recs.length, shapes, wts, vias};
}).sort((a, b) => a.rel.localeCompare(b.rel));

const o = [];
o.push('records=' + lines.length + ' testFiles=' + rows.length);
let noLoc = 0;
let withPinned = 0;
let other = 0;
for (const r of rows) {
  const tags = Object.keys(r.shapes);
  const hasNo = tags.some((t) => t === 'noLocation');
  const hasPin = tags.some((t) => t === 'wtSize=160');
  if (hasNo) noLoc++;
  if (hasPin) withPinned++;
  if (tags.some((t) => t !== 'noLocation' && t !== 'wtSize=160')) other++;
}
o.push('filesWithNoLocationLoad=' + noLoc + ' filesWithWtSize160Load=' + withPinned + ' filesWithOtherShapes=' + other);
o.push('--- per file: loads | shapes | WT_SIZE after load ---');
for (const r of rows) {
  o.push(String(r.loads).padStart(3) + '  ' + r.rel + '  ' + JSON.stringify(r.shapes) + '  wt=' + JSON.stringify(r.wts));
}
console.log(o.join('\n'));

const md = [];
md.push('# config.js vm-load map (' + (process.argv[5] || 'unlabelled') + ')');
md.push('');
md.push('records ' + lines.length + ' / test files ' + rows.length);
md.push('');
md.push('| loads | test file | context shapes at load | WT_SIZE after |');
md.push('|---|---|---|---|');
for (const r of rows) {
  md.push('| ' + r.loads + ' | ' + r.rel + ' | ' + Object.entries(r.shapes).map(([k, v]) => k + ' ×' + v).join('; ') +
      ' | ' + Object.entries(r.wts).map(([k, v]) => k + ' ×' + v).join(', ') + ' |');
}
fs.writeFileSync(outMd, md.join('\n') + '\n');
