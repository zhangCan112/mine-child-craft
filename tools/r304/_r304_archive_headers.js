'use strict';
/* R3-04 一次性归档脚本：把 godot/{mc_engine,app,packs} 全部 .gd 的模块头（## 五要素）原样抽进
   docs/mc-base/engine-modules.md——清注释前保住设计意图（PO 口径：设计意图 / 决策 / 数据来源写进 docs/）。
   只读源码、只写这一个 md；可重复跑（覆盖）。用法：node tools/r304/_r304_archive_headers.js */
const fs = require('node:fs');
const path = require('node:path');
const {walk} = require('../../test/mc-engine/helpers/scan-gd.js');

const ROOT = path.join(__dirname, '..', '..');
const GODOT = path.join(ROOT, 'godot');
const OUT = path.join(ROOT, 'docs', 'mc-base', 'engine-modules.md');
const relOf = (f) => path.relative(ROOT, f).replace(/\\/g, '/');

const scopes = ['mc_engine/public', 'mc_engine/internal', 'app', 'packs'];
const entries = [];
for (const s of scopes) {
  const dir = path.join(GODOT, s);
  for (const f of walk(dir, ['.gd'])) {
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    const header = [];
    for (const ln of lines) {
      if (/^##\s/.test(ln)) header.push(ln.replace(/^##\s/, ''));
      else if (header.length > 0) break;
    }
    if (header.length > 0) entries.push({file: relOf(f), header});
  }
}
entries.sort((a, b) => a.file.localeCompare(b.file));

const layer = (f) => (f.includes('/public/') ? '引擎公开面（mc_engine/public）'
  : f.includes('/internal/') ? '引擎内部（mc_engine/internal）'
    : f.startsWith('godot/app/') ? '应用入口（app）' : '内容包（packs）');

let md = '# 引擎模块一览（原模块头归档）\n\n';
md += '> 来源：票 R3-04（PO 第 4 步「注释禁令」）。2026-12-10 清除代码内注释**之前**，把全部脚本的模块头原样归档于此。\n';
md += '> 内容是归档时点的快照：职责 / interface / 依赖 / 可测性 / 禁止事项，按文件原样摘录，未改写。\n';
md += '> **权威性**：公开 API 的权威是 `engine-api-v0.1.md`；本文是内部模块设计意图的索引，冲突以源码与 API 文档为准。\n';
md += '> **约束已机器化**：原「禁止事项」里的结构约定（class_name / 墙钟 / HUD 帧回调）由 `test/mc-engine/module-structure.test.js` 强制；\n';
md += '> 数值（T3）、内部引用（T2）、下划线缝（T8）、公开成员预算（T1）各由同名门禁强制。本文余下的是**意图与取舍**。\n\n';
let cur = '';
for (const e of entries) {
  const l = layer(e.file);
  if (l !== cur) { cur = l; md += `\n## ${l}\n`; }
  md += `\n### \`${e.file}\`\n\n`;
  for (const h of e.header) md += `${h}\n\n`;
}
md += '\n---\n\n归档文件数：' + entries.length + '。生成脚本：`tools/r304/_r304_archive_headers.js`。\n';
fs.writeFileSync(OUT, md, 'utf8');
console.log(`archived ${entries.length} module headers → ${relOf(OUT)} (${md.length} chars)`);
