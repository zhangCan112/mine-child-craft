#!/usr/bin/env node
'use strict';
/* D5 规格稿拼装 (设计工具 · 非交付物): 附录生成 -> 四段拼成 docs/design/world-tuning-player-detail-visual-spec.md。
   用法 (在 ui-design 目录下): node spec-parts/assemble.cjs */
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const here = __dirname;
const ui = path.join(here, '..');
execFileSync(process.execPath, [path.join(ui, 'd5-proto', 'gen-appendix.js')], {stdio: 'inherit'});
const doc = ['p1', 'p2', 'p3', 'p4'].map((p) => fs.readFileSync(path.join(here, p + '.md'), 'utf8')).join('');
const out = path.join(ui, '..', '..', '..', 'docs', 'design', 'world-tuning-player-detail-visual-spec.md');
fs.writeFileSync(out, doc, 'utf8');
console.log('assembled -> ' + out + '  lines=' + doc.split('\n').length + '  bytes=' + Buffer.byteLength(doc, 'utf8'));
execFileSync(process.execPath, [path.join(here, 'check-spec.cjs')], {stdio: 'inherit'});
