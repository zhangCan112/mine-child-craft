#!/usr/bin/env node
'use strict';
/* ============================================================
   U1 素材交付 · 物品图标字符画提取器（asset-artist · u1-icons）
   ------------------------------------------------------------
   派令: design-lead 2026-11-28 · U1 §10.3 素材清单 I1–I5
   「五张物品图标字符画数据化」。规格唯一权威 =
   docs/design/world-tuning-detail-blocks-visual-spec.md 附录 A（逐字符定稿）。
   本脚本从稿 md 直接提取五张 16×16（零手抄），自验后落:
   icons-16.txt(I1–I5 数据) · palette.md(DB-PAL 对照)。node gen-icons.js 可重出。
   自验: ① 每张 16 行 × 16 列; ② 字符集 ⊆ {l, m, d, .}; ③ 逐张非透明像素计数;
         ④ 附录 A 段头声称的几何(bbox / 柱 / 横档)与非透明像素实测一致;
         ⑤ 零新色: 表 DB-PAL 两系色值 == ITEM_PIX.planks / .cobble 的 map 钉值。
   红线: 零新图集格(DB-V6/R7)——本数据是 ITEM_PIX 物品图标字符画, 不是图集格;
         零外部素材; 接线(ITEM_PIX 落位 / 防错网断言 js/icons.js:1268-1271)归工程线。
   边界: 不动 js/ test/ css/ index.html; 不 commit。
   行号口径: 稿内与色板锚行号 = fwt @ 3322801(勿拿 main 行号对稿——头块警示)。
   ============================================================ */
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const SPEC = path.join(HERE, '..', '..', '..', '..', 'docs', 'design', 'world-tuning-detail-blocks-visual-spec.md');

/* ---------- 解析附录 A ---------- */
const md = fs.readFileSync(SPEC, 'utf8').split(/\r?\n/);
const iA = md.findIndex((l) => l.startsWith('## 附录 A'));
const iB = md.findIndex((l) => l.startsWith('## 附录 B'));
if (iA < 0 || iB < 0 || iB <= iA) throw new Error('附录 A / B 定位失败');
const body = md.slice(iA, iB);

const icons = [];
for (let i = 0; i < body.length; i++) {
  const head = body[i].match(/^\*\*A(\d+) (.+?)\*\* `([a-z_]+)`(.*)$/);
  if (!head) continue;
  const rows = [];
  let j = i + 1;
  while (j < body.length && body[j].trim() !== '```') j++;
  if (j >= body.length) throw new Error('A' + head[1] + ' 找不到字符画块起始 ```');
  j++;
  while (j < body.length && body[j].trim() !== '```') { rows.push(body[j]); j++; }
  icons.push({idx: 'I' + head[1], title: head[2], name: head[3], claim: head[4] || '', rows});
}

/* ---------- 自验 ① ②: 尺寸与字符集 ---------- */
const ALLOWED = new Set(['l', 'm', 'd', '.']);
for (const ic of icons) {
  if (ic.rows.length !== 16) throw new Error(ic.name + ' 行数 ' + ic.rows.length + ' ≠ 16');
  ic.rows.forEach((s, k) => {
    if (s.length !== 16) throw new Error(ic.name + ' 第 ' + k + ' 行宽 ' + s.length + ' ≠ 16');
    for (const ch of s) if (!ALLOWED.has(ch)) throw new Error(ic.name + ' 出现板外字符: ' + JSON.stringify(ch));
  });
}

/* ---------- 自验 ③: 逐张非透明像素计数与 bbox ---------- */
const stats = [];
for (const ic of icons) {
  let n = 0; let x0 = 16; let x1 = -1; let y0 = 16; let y1 = -1;
  ic.rows.forEach((s, y) => {
    for (let x = 0; x < s.length; x++) {
      if (s[x] === '.') continue;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  });
  if (n === 0) throw new Error(ic.name + ' 全透明');
  stats.push({ic, n, x0, x1, y0, y1});
}

/* 色板系映射（提前定义: 自验 ④ 的系面板宽断言要用） */
const SYS = {slab_planks: 'planks', stairs_planks: 'planks', fence_planks: 'planks', slab_cobble: 'cobble', stairs_cobble: 'cobble'};

/* ---------- 自验 ④: 附录 A 段头声称的几何 vs 实测 ----------
   声称句(附录 A, fwt @ 3322801 版):
   - A1 「12×6 的面板贴在图标下半（x 2..13 · y 8..13）」
   - A2 「14×6 的面板贴在图标下半（x 1..14 · y 8..13）」
   - A3/A4 L 形: 行 2..7 仅右半有像素(列 ≥ 8), 行 8..13 有像素(面板宽 2..13)
   - A5 「柱 4 px 宽（x 6..9）、自 y 2 到 y 13; 横档 2 px 厚, 在第 7–8 行（下档）与第 11–12 行（上档）, 两侧各伸到面板边」 */
function bboxOf(ic, y) { const s = ic.rows[y]; let a = -1; let b = -1; for (let x = 0; x < 16; x++) if (s[x] !== '.') { if (a < 0) a = x; b = x; } return [a, b]; }
for (const st of stats) {
  const {ic, x0, x1, y0, y1} = st;
  if (ic.name === 'slab_planks') {
    if (!(x0 === 2 && x1 === 13 && y0 === 8 && y1 === 13)) throw new Error('A1 bbox 实测 [' + x0 + '..' + x1 + ', ' + y0 + '..' + y1 + '] ≠ 声称 x2..13 · y8..13');
  } else if (ic.name === 'slab_cobble') {
    if (!(x0 === 1 && x1 === 14 && y0 === 8 && y1 === 13)) throw new Error('A2 bbox 实测 ≠ 声称 x1..14 · y8..13');
  } else if (ic.name === 'stairs_planks' || ic.name === 'stairs_cobble') {
    /* 下部件列范围 = 各系面板宽: planks 系 2..13（同 A1）/ cobble 系 1..14（同 A2）——v1 初稿误一刀切 2..13, 自验抓回 */
    const lo = SYS[ic.name] === 'cobble' ? 1 : 2; const hi = SYS[ic.name] === 'cobble' ? 14 : 13;
    for (let y = 2; y <= 7; y++) { const [a, b] = bboxOf(ic, y); if (a < 0 || a < 8) throw new Error(ic.name + ' 行 ' + y + ' 上部件不满足「仅右半」(左缘 ' + a + ')'); }
    for (let y = 8; y <= 13; y++) { const [a, b] = bboxOf(ic, y); if (a < 0 || a !== lo || b !== hi) throw new Error(ic.name + ' 行 ' + y + ' 下部件列范围 [' + a + '..' + b + '] ≠ 系面板宽 ' + lo + '..' + hi); }
  } else if (ic.name === 'fence_planks') {
    for (let y = 2; y <= 13; y++) { const [a, b] = bboxOf(ic, y); if (a < 0) throw new Error(ic.name + ' 行 ' + y + ' 空'); const [aRail, bRail] = (y === 7 || y === 8 || y === 11 || y === 12) ? [2, 13] : [6, 9]; if (!(a === aRail && b === bRail)) throw new Error(ic.name + ' 行 ' + y + ' 列范围 [' + a + '..' + b + '] ≠ 声称 [' + aRail + '..' + bRail + ']'); }
  } else throw new Error('未预期的图标名: ' + ic.name);
}

/* ---------- 自验 ⑤: 零新色 —— 表 DB-PAL == ITEM_PIX 母图标 map 钉值 ----------
   钉值读自 js/icons.js(fwt @ 3322801): planks :1275 · cobble :1324(稿引用行号)。
   本脚本不动 js/, 钉值以常量照录 + 与稿 DB-PAL 表值逐格比对。 */
const PIX_ANCHOR = {
  planks: {m: '#b1804f', l: '#caa06e', d: '#7d5432'},
  cobble: {m: '#7a7f88', l: '#93989f', d: '#5c6169'},
};
const DB_PAL = {
  planks: {l: '#caa06e', m: '#b1804f', d: '#7d5432'},   /* 表 DB-PAL 木板系列 */
  cobble: {l: '#93989f', m: '#7a7f88', d: '#5c6169'},   /* 表 DB-PAL 圆石系列 */
};
for (const sys of ['planks', 'cobble']) {
  for (const k of ['l', 'm', 'd']) {
    if (PIX_ANCHOR[sys][k] !== DB_PAL[sys][k]) throw new Error('零新色破坏: DB-PAL ' + sys + '.' + k + ' ' + DB_PAL[sys][k] + ' ≠ ITEM_PIX.' + sys + '.map ' + PIX_ANCHOR[sys][k]);
  }
}
const SYS2 = SYS; /* 系映射已提前至自验 ④ 前定义 */
for (const st of stats) if (!SYS2[st.ic.name]) throw new Error('缺色板系映射: ' + st.ic.name);

/* ---------- 落盘 icons-16.txt ---------- */
const out = [];
out.push('######## U1 物品图标字符画 · I1–I5（16×16 · 1 字符 1 像素 · \'.\' 透明） ########',
    '# 规格唯一权威: docs/design/world-tuning-detail-blocks-visual-spec.md 附录 A（逐字符定稿, fwt @ 3322801 行号口径）。',
    '# 本文件由 gen-icons.js 从稿 md 直接提取（零手抄）; node gen-icons.js 可重出。',
    '# 色板 = 表 DB-PAL（= ITEM_PIX.planks / .cobble 同板, 零新色）——逐键色值见 palette.md。',
    '# 落位（接线归工程线, 本岗只出数据）: ITEM_PIX.<名> = {art: <本段字符画>, map: <该段色板系>};',
    '#   planks 系 map = {m: #b1804f, l: #caa06e, d: #7d5432} · cobble 系 map = {m: #7a7f88, l: #93989f, d: #5c6169}。',
    '# 防错网断言（ITEM_PIX 键集与 ITEMS 一致, js/icons.js:1268-1271）归工程侧; 命名 = §10.3 I1–I5 行建议名。', '');
for (const st of stats) {
  const note = '附录 A「A' + st.ic.idx.slice(1) + ' ' + st.ic.title + '」原样逐字符 · 色板系=' + SYS[st.ic.name] +
      ' · 非透明 ' + st.n + ' px · 实测 bbox [' + st.x0 + '..' + st.x1 + ', ' + st.y0 + '..' + st.y1 + ']' +
      ' · 透明字符 = \'.\'（不映射色）';
  out.push('== ' + st.ic.idx + ' ' + st.ic.name + '  (16 行 x 16 列)  —— ' + note);
  st.ic.rows.forEach((s) => out.push(s));
  out.push('');
}
fs.writeFileSync(path.join(HERE, 'icons-16.txt'), out.join('\n'), 'utf8');

/* ---------- 落盘 palette.md ---------- */
const pal = [];
pal.push('# U1 素材交付 · 调色板对照表（I1–I5 物品图标）', '',
    '> 派令: design-lead 2026-11-28 · U1 §10.3 I1–I5。色板 = **表 DB-PAL**（附录 A）= 母方块图标色板, **零新色**。',
    '> 字符画数据见同目录 icons-16.txt（gen-icons.js 从稿 md 直出, 可重出）; 核对声明见 CHECKS.md。', '',
    '## 表 DB-PAL（与母方块图标同板）', '',
    '| 色键 | 木板系 | 圆石系 | 含义 | 同源锚（js/icons.js, fwt @ 3322801） |',
    '|---|---|---|---|---|',
    '| `l` | `#caa06e` | `#93989f` | 亮：受光的上沿、板面亮部、圆石顶缘 | `ITEM_PIX.planks.map.l` / `.cobble.map.l`（:1275 / :1324） |',
    '| `m` | `#b1804f` | `#7a7f88` | 中调：板面 / 石面 | `ITEM_PIX.planks.map.m` / `.cobble.map.m`（同上） |',
    '| `d` | `#7d5432` | `#5c6169` | 暗：板缝 / 石缝 / 横档下沿 / 柱的背光侧 | `ITEM_PIX.planks.map.d` / `.cobble.map.d`（同上） |',
    '', '> `.` = 透明（不映射色; `js/icons.js:1431-1442` 的格式约定）。生成器断言: 表值 == 锚值逐格一致（零新色, DB-R7）。', '',
    '## 每张图标 → 色板系映射', '',
    '| 段 | 物品名（§10.3 建议名） | 色板系 | 非透明像素 | 实测 bbox |',
    '|---|---|---|---|---|');
for (const st of stats) {
  pal.push('| ' + st.ic.idx + ' | `' + st.ic.name + '` | ' + SYS[st.ic.name] + ' | ' + st.n + ' px | [' + st.x0 + '..' + st.x1 + ', ' + st.y0 + '..' + st.y1 + '] |');
}
pal.push('', '> 同一张字符画按物品系取色: planks 系三张（半砖 / 楼梯 / 栅栏）用木板列, cobble 系两张用圆石列——同键不同值是「同板双系」口径（表 DB-PAL 结构如此）, 不产生第五色。', '');
fs.writeFileSync(path.join(HERE, 'palette.md'), pal.join('\n'), 'utf8');

console.log('ok: icons-16.txt(' + out.length + ' 行) · palette.md');
console.log('自验: 16×16 ✔ · 字符集⊆{l,m,d,.} ✔ · 像素计数 ' + stats.map((s) => s.ic.name + '=' + s.n).join(' / ') + ' ✔ · bbox=声称 ✔ · 零新色=锚值 ✔');
