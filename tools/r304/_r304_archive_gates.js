'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');
const {stripJs} = require('../../test/mc-engine/helpers/strip-js.js');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'test', 'mc-engine');
const OUT = path.join(ROOT, 'docs', 'mc-base', 'quality-gates.md');

const files = [...walk(DIR, ['.js'])].sort();
let md = '# 质量门禁一览（原头注释归档）\n\n';
md += '> 来源：票 R3-04（PO 第 4 步「注释禁令」）。2026-12-10 清除 `test/mc-engine/*.js` 头注释**之前**，把每个门禁 / helper 的头部规则说明原样归档于此。\n';
md += '> **权威性**：各门禁的契约口径以 `engine-api-v0.1.md` §6（T1–T10 表）为准；本文是各文件头部说明的快照索引，冲突以源码与 API 文档为准。\n';
md += '> **规则由代码强制**：门禁本体是测试代码本身（红自证在内）；本文只保留「为什么这样设计」的意图。\n\n';
let n = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const r = stripJs(src);
  const head = r.comments.filter((c) => c.no <= 40).map((c) => c.text.replace(/^\/\*\*?|\/\/|\*\/$/g, '').split('\n').map((l) => l.replace(/^\s*\*\s?/, '')).join('\n').trim());
  if (head.length === 0) continue;
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  md += `\n## \`${rel}\`\n\n`;
  for (const h of head) md += '```\n' + h + '\n```\n\n';
  n++;
}
md += '\n---\n\n归档文件数：' + n + '。生成脚本：`tools/r304/_r304_archive_gates.js`。\n';
fs.writeFileSync(OUT, md, 'utf8');
console.log(`archived ${n} gate headers → docs/mc-base/quality-gates.md (${md.length} chars)`);
