// v4 行区间替换: prefab-kit.js shop-awning 行(654 起, 至 'stash-hut' 行前)
// + pfMerge doorOpen 行删除 + PF_ENUMS signVariant 行删除
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = 'E:/my-craft-demo';
const HERE = path.join(ROOT, '.scratch/town-shop-v3');

function readLines(f) {
  return fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
}
function writeLines(f, lines) {
  fs.writeFileSync(path.join(ROOT, f), lines.join('\n'));
}
function findStartsWith(lines, prefix, from = 0) {
  for (let i = from; i < lines.length; i++) {
    if (lines[i].startsWith(prefix)) return i;
  }
  throw new Error('anchor not found: ' + prefix);
}
function expectLine(lines, idx, text, tag) {
  if (lines[idx] !== text) {
    throw new Error(tag + ': line ' + (idx + 1) + ' = ' + JSON.stringify(lines[idx]) +
        ' but expected ' + JSON.stringify(text));
  }
}

{
  const f = 'js/prefab-kit.js';
  const lines = readLines(f);
  const start = findStartsWith(lines, "  'shop-awning': {");
  const end = findStartsWith(lines, "  'stash-hut': {", start);
  const row = fs.readFileSync(path.join(HERE, 'shop-row-v4.js'), 'utf8').split('\n');
  if (row[row.length - 1] === '') row.pop();
  lines.splice(start, end - start, ...row, '');
  writeLines(f, lines);
  console.log(f + ': shop row replaced ' + (end - start) + ' lines with ' + (row.length + 1));
}
{
  const f = 'js/prefab-kit.js';
  const lines = readLines(f);
  const idx = findStartsWith(lines, "  if (pfHas(d, 'doorOpen'))");
  expectLine(lines, idx,
      "  if (pfHas(d, 'doorOpen')) e.doorOpen = !!e.doorOpen; /* shop-awning 门洞敞开 */",
      'doorOpen 钳位行');
  lines.splice(idx, 1);
  writeLines(f, lines);
  console.log(f + ': doorOpen clamp line removed');
}
{
  const f = 'js/prefab-kit.js';
  const lines = readLines(f);
  const idx = findStartsWith(lines, "  signVariant: 'icon/blank',");
  expectLine(lines, idx, "  signVariant: 'icon/blank',", 'PF_ENUMS signVariant 行');
  lines.splice(idx, 1);
  writeLines(f, lines);
  console.log(f + ': PF_ENUMS signVariant removed');
}
/* 边界自检 */
{
  const lines = readLines('js/prefab-kit.js');
  if (lines.some((l) => l.includes("signVariant: 'icon/blank'"))) throw new Error('signVariant 残留');
  if (lines.some((l) => l.includes('doorOpen'))) throw new Error('doorOpen 残留');
  if (lines.some((l) => l.includes('awningTrim'))) throw new Error('旧槽残留');
  console.log('anchors ok');
}
