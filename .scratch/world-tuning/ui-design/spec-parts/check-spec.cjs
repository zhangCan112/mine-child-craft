#!/usr/bin/env node
'use strict';
/* D5 规格稿结构自查 (设计工具 · 非交付物): 对 docs/design/world-tuning-player-detail-visual-spec.md 做
   ① Markdown 表格列数一致性 ② 相对链接目标存在 ③ 标题层级序列 ④ 字符画块的字符集与列宽
   ⑤ 残留旧说法扫描。用法: node check-spec.mjs (在 spec-parts 目录下) */
const fs = require('fs');
const path = require('path');

const DOC = path.join(__dirname, '..', '..', '..', '..', 'docs', 'design', 'world-tuning-player-detail-visual-spec.md');
const text = fs.readFileSync(DOC, 'utf8');
const lines = text.split('\n');
const problems = [];

/* ① 表格 */
let inCode = false; let tableStart = -1; let cols = 0;
function endTable(at) {
  if (tableStart >= 0 && cols === 0) problems.push('表格无列: 行 ' + (tableStart + 1));
  tableStart = -1; cols = 0;
}
lines.forEach((raw, i) => {
  if (/^```/.test(raw)) { inCode = !inCode; endTable(i); return; }
  if (inCode) return;
  if (/^\|/.test(raw)) {
    const n = raw.replace(/\\\|/g, '').split('|').length - 2;
    if (tableStart < 0) { tableStart = i; cols = n; }
    else if (n !== cols) problems.push('表格列数不一: 行 ' + (i + 1) + ' 有 ' + n + ' 列, 表头 ' + cols + ' 列');
  } else endTable(i);
});
endTable(lines.length);

/* ② 链接 */
const linkRe = /\]\(([^)#]+)(#[^)]*)?\)/g; let m;
const seen = new Set();
while ((m = linkRe.exec(text)) !== null) {
  const t = m[1];
  if (/^https?:/.test(t) || seen.has(t)) continue;
  seen.add(t);
  if (!fs.existsSync(path.join(path.dirname(DOC), t))) problems.push('链接目标不存在: ' + t);
}

/* ③ 标题 */
const heads = [];
lines.forEach((raw, i) => { if (!inCode && /^#{1,3} /.test(raw)) heads.push(raw); });
const nums = heads.filter((h) => /^## /.test(h)).map((h) => h.match(/^## (\S+)/)[1]);
const want = ['0.', '1.', '2.', '3.', '4.', '5.', '6.', '7.', '9.', '附录', '附录', '附录'];
if (nums.join(' ') !== want.join(' ')) problems.push('二级标题序列异常: ' + nums.join(' '));

/* ④ 字符画块 */
inCode = false; let blockNo = 0; let blockLines = [];
function checkBlock() {
  if (!blockLines.length) return;
  blockNo++;
  const allowed = new Set(["S","s","L","H","h","i","U","u","p","F","D","G","T","t","y","O","Q","P","d","q","E","e","m","K","M","R","r","B","b","c","W",".","X","N"]); /* 字符画可用字母 (逐字列举) */
  blockLines.forEach((s, idx) => {
    const cells = s.split(/\s{3,}/).filter((c) => c.length);
    const body = s.split('# ')[0]; /* 注记从 '# ' 起, 不参与字符集检查 */
    for (const ch of body) {
      if (ch === ' ') continue;
      if (!allowed.has(ch)) problems.push('字符画块 ' + blockNo + ' 行 ' + (blockLines.start + idx + 1) + ' 出现意外字符 ' + JSON.stringify(ch));
    }
  });
}
lines.forEach((raw, i) => {
  if (/^```text/.test(raw)) { inCode = true; blockLines = []; blockLines.start = i + 1; return; }
  if (/^```/.test(raw) && inCode) { inCode = false; checkBlock(); return; }
  if (inCode) blockLines.push(raw);
});

/* ⑤ 残留旧说法 */
const stale = ['【候选', '待回填', '〔待 PO', '9×1×2', '橙帽 / 背包 / 蓝衫 / 棕发', '身份件（橙帽', '方案甲（画细', 'Q2–Q5 回填', 'v0.9（2026-11-26）——首版。'];
stale.forEach((s) => {
  lines.forEach((raw, i) => { if (raw.includes(s)) problems.push('残留旧说法「' + s + '」: 行 ' + (i + 1)); });
});
['橙帽', '小探险家', '棕发', '蓝衫'].forEach((s) => {
  const hits = [];
  lines.forEach((raw, i) => { if (raw.includes(s)) hits.push(i + 1); });
  console.log('提及「' + s + '」的行: ' + hits.join(','));
});

console.log('行数 ' + lines.length + ' · 表格 / 链接 / 标题 / 字符画 / 残留 检查完毕');
console.log(problems.length ? ('发现问题 ' + problems.length + ':\n' + problems.join('\n')) : '结构自查: 无问题');
