#!/usr/bin/env node
'use strict';
/* D5 规格稿 v1.0 -> v1.0.1 结构比对 (设计工具 · 非交付物)。
   派令口径: 表数 / 锚名 / WA 数不变。本脚本拿 v1.0 备份与当前稿逐项比, 顺带列出每张表的行数变化与改动行。
   用法 (在 spec-parts 目录下): node check-v101.cjs */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..', '..', '..');
const OLD = path.join(__dirname, '..', '_old', 'world-tuning-player-detail-visual-spec.v1.0.md');
const NOW = path.join(ROOT, 'docs', 'design', 'world-tuning-player-detail-visual-spec.md');
const A = fs.readFileSync(OLD, 'utf8').split('\n');
const B = fs.readFileSync(NOW, 'utf8').split('\n');
const bad = [];
const ok = (cond, msg) => { if (!cond) bad.push(msg); console.log((cond ? 'OK   ' : 'FAIL ') + msg); };

/* 表: 表头行 + 紧随的分隔行算一张; 记 (起始行, 列数, 数据行数, 首格文字) */
function tables(L) {
  const out = []; let inCode = false;
  for (let i = 0; i < L.length; i++) {
    if (/^```/.test(L[i])) { inCode = !inCode; continue; }
    if (inCode) continue;
    if (/^\|/.test(L[i]) && /^\|\s*-{3,}/.test(L[i + 1] || '')) {
      const cols = L[i].replace(/\\\|/g, '').split('|').length - 2;
      let j = i + 2; let rows = 0;
      while (j < L.length && /^\|/.test(L[j])) { rows++; j++; }
      out.push({at: i + 1, cols, rows, head: L[i].split('|')[1].trim()});
      i = j - 1;
    }
  }
  return out;
}
const TA = tables(A); const TB = tables(B);
ok(TA.length === TB.length, '表数: v1.0 ' + TA.length + ' -> v1.0.1 ' + TB.length);
TA.forEach((t, i) => {
  const u = TB[i] || {};
  const same = t.cols === u.cols && t.head === u.head;
  ok(same, '表 ' + (i + 1) + '「' + t.head.slice(0, 14) + '」列数 ' + t.cols + (t.rows === u.rows ? '' : '  行数 ' + t.rows + ' -> ' + u.rows));
});

/* 锚名: 稿里自称「稳定锚名」的, 以及所有 §x.y 二 / 三级标题 */
const anchors = (L) => L.filter((s) => /稳定锚名/.test(s)).map((s) => (s.match(/\*\*([^*]+)\*\*/) || [])[1]).filter(Boolean);
const heads = (L) => { const o = []; let inCode = false; L.forEach((s) => { if (/^```/.test(s)) inCode = !inCode; else if (!inCode && /^#{2,3} /.test(s)) o.push(s); }); return o; };
const AA = anchors(A); const AB = anchors(B);
ok(AA.join('|') === AB.join('|'), '稳定锚名 ' + AB.length + ' 个: ' + AB.join(' · '));
const HA = heads(A).map((s) => s.replace(/^#+ /, '').replace(/（.*$/, ''));
const HB = heads(B).map((s) => s.replace(/^#+ /, '').replace(/（.*$/, ''));
ok(HA.join('|') === HB.join('|'), '二 / 三级标题 ' + HB.length + ' 个, 序列不变');
/* 7.3 标题括注改了, 单独确认编号没动 */
ok(heads(B).filter((s) => /^### 7\.3 /.test(s)).length === 1 && heads(B).filter((s) => /^### 9\.6 /.test(s)).length === 1, '§7.3 / §9.6 标题编号仍在');

/* WA: 以「| WA-n |」起头的数据行 */
const wa = (L) => L.filter((s) => /^\|\s*WA-\d+\s*\|/.test(s));
ok(wa(A).length === wa(B).length && wa(B).length === 14, '表 WA 行数: ' + wa(A).length + ' -> ' + wa(B).length);
/* 槽: 以「| `PD_」起头 */
const slot = (L) => L.filter((s) => /^\|\s*`PD_/.test(s)).map((s) => s.split('|')[1].trim()).join(' ');
ok(slot(A) === slot(B), '表 SLOT 槽行不变');

/* 改动行清单 (按表 / 段落归并) */
console.log('\n--- 改动行 (旧行号 -> 新行号) ---');
const setB = new Set(B); const setA = new Set(A);
let n = 0;
A.forEach((s, i) => { if (!setB.has(s)) { n++; console.log('- 旧 ' + (i + 1) + ': ' + s.slice(0, 70)); } });
B.forEach((s, i) => { if (!setA.has(s)) { console.log('+ 新 ' + (i + 1) + ': ' + s.slice(0, 70)); } });
console.log('旧稿消失的行 ' + n + ' 行; 新稿新增的行 ' + B.filter((s) => !setA.has(s)).length + ' 行');

/* 红线: js/ test/ css/ index.html 零改动由调用方另核 */
console.log(bad.length ? ('\n结构比对: ' + bad.length + ' 项不符') : '\n结构比对: 表数 / 锚名 / 标题序列 / WA 数 / SLOT 全部不变');
process.exit(bad.length ? 1 : 0);
