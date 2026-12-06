#!/usr/bin/env node
'use strict';
/* D5 规格稿附录生成器 (设计工具 · 非交付物): 直接从 d5-skins2.js 的字符画生成规格稿附录 A / B / C 的字符画块,
   写到 ../spec-parts/p4.md。不手抄——长串重复字符经终端 / 读屏显示会被改坏 (2026-11-27 踩到)。
   用法: node gen-appendix.js   (在 d5-proto 目录下) */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load(file) {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const ctx = {window: {}, MobLookKit: {declare() {}, regions() { return {}; }}};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.window;
}

const P2 = load('d5-skins2.js').PD_PROTO2;
const M = P2.maps;
/* 定稿参数: 做法 B 衣服全蓝 + 白细线纹帽 */
P2.setHat('zig');
P2.setOpt({clothes: 'bluefull', shoes: 'dark', pack: true});
const fin = (rows) => rows.map((s) => s.split('').map(P2.remap).join(''));

const F1 = {}; ['FACE', 'HEAD_SIDE', 'HEAD_BACK', 'BODY_FRONT', 'BODY_BACK', 'BODY_SIDE', 'ARM', 'LEG_F', 'LEG_B', 'LEG_S']
  .forEach((k) => { F1[k] = fin(M[k]); });
const F2 = {}; ['FACE2', 'HEAD_SIDE2', 'HEAD_BACK2', 'BODY_FRONT2', 'BODY_BACK2', 'ARM2', 'LEG_F2', 'LEG_B2', 'LEG_S2']
  .forEach((k) => { F2[k] = fin(M[k]); });
const NG = {FACE: fin(M.FACE_NG), FACE2: fin(M.FACE2_NG), HEAD_SIDE: fin(M.HEAD_SIDE_NG), HEAD_SIDE2: fin(M.HEAD_SIDE2_NG)};

const PACK = {
  back: ['cBBBB', 'BBBBbb', 'bbbbbb', 'BBBBbb', 'BWBBWb', 'BBBBbb', 'BBBBbb', 'bbbbbb'],
  side: ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb'],
  top: ['cBBBB', 'cBBBBb', 'BBBBbb'],
};
const crownSide1 = P2.web(10, 2, 1).concat(['u'.repeat(10)]);
const brimSide1 = P2.web(12, 1, 1);
const crownSide2 = P2.web(20, 4, 2).concat(['u'.repeat(20), 'u'.repeat(20)]);
const brimSide2 = P2.web(24, 2, 2).concat(['u'.repeat(24)]);
const crownTop2 = P2.web(20, 20, 2);
const gls1 = 'FDDFFDDF'; const gls2 = 'FFDDDDFFFFDDDDFF';

/* 多列并排: cols = [{rows, w?, note?}]; note = {行号: 文本} 落在该行末尾 */
function side(cols, notes) {
  const n = Math.max(...cols.map((c) => c.rows.length));
  const w = cols.map((c) => c.w || Math.max(...c.rows.map((s) => s.length)));
  const out = [];
  for (let i = 0; i < n; i++) {
    let line = cols.map((c, k) => ((c.rows[i] || '').padEnd(w[k]))).join('   ').replace(/\s+$/, '');
    if (notes && notes[i]) line = (line + ' '.repeat(Math.max(2, 46 - line.length)) + '# ' + notes[i].replace(/^← /, '')); /* 注记一律 '# ' 起头, 自查脚本据此截断 */
    out.push(line);
  }
  return out;
}
const block = (title, lines) => ['', title].concat(lines);

const A = [];
A.push('```text');
A.push(...side([
  {rows: F1.FACE}, {rows: F1.HEAD_SIDE}, {rows: F1.HEAD_BACK},
], {0: '头正面 8×8 · 头左面 8×8 · 头后面 8×8（依次三列）', 2: '← 以上 3 行被帽冠 / 帽檐环盖住', 3: '← 额 / 发', 4: '← 墨镜 / 镜腿', 6: '← 红晕 + 嘴 / 耳 / 后颈露肤带'}));
A.push('');
A.push(...side([
  {rows: F1.BODY_FRONT}, {rows: F1.BODY_BACK}, {rows: F1.BODY_SIDE},
], {0: '身正面 8×12 · 身背面 8×12 · 身侧面 4×12', 1: '← 肩襟线 + 肩扣（画面左）/ 竖背带', 4: '← 大象印图 7×5 起：行首 = 画面右；垂鼻 3 纹素竖笔在高列号端（画面左）、象眼紧邻其后，另一端 2 纹素竖笔是尾；`.` 露卫衣蓝', 7: '← 垂鼻下端落在第 6 列（v1.0.1 订正）', 11: '← 下摆罗纹'}));
A.push('');
A.push(...side([
  {rows: F1.ARM}, {rows: F1.LEG_F}, {rows: F1.LEG_B}, {rows: F1.LEG_S},
], {0: '臂 4×12 · 腿前面 4×12 · 腿后面 4×12 · 腿侧面 4×12', 8: '← 袖口罗纹 / 裤脚收口', 9: '← 鞋（鞋面 / 鞋头提亮 / 鞋底）'}));
A.push('');
A.push(...side([
  {rows: crownSide1, w: 12}, {rows: brimSide1, w: 14}, {rows: PACK.back}, {rows: PACK.side}, {rows: PACK.top},
], {0: '帽冠侧面 10×3 · 帽檐环侧面 12×1 · 背包背面 6×8 · 背包侧面 3×8 · 背包顶面 6×3', 2: '← 帽冠下 1 行帽影带'}));
A.push('```');

const B = [];
B.push('```text');
B.push(...side([
  {rows: F2.FACE2}, {rows: F2.HEAD_SIDE2}, {rows: F2.HEAD_BACK2},
], {0: '脸 下 12 行 ×16 · 头左面 下 12 行 ×16 · 头后面 下 12 行 ×16', 2: '← 圆角框 / 发亮', 4: '← 镜片微光 G / 镜腿', 8: '← 鼻 / 露肤带（后颈）', 9: '← 红晕 + 嘴'}));
B.push('');
B.push(...side([
  {rows: F2.BODY_FRONT2}, {rows: F2.BODY_BACK2},
], {0: '身正面 16×24 · 身背面 16×24', 1: '← 肩扣（各 2×2）', 6: '← 大象印图 14×9 起：行首 = 画面右；垂鼻 = 第 14 列 3 纹素竖笔（画面左端），深色眼（第 11 列）在其后；行首第 1 列的单粒 Q 是尾；`.` 处透出 1× 底稿', 23: '← 下摆罗纹'}));
B.push('');
B.push(...side([
  {rows: F2.ARM2}, {rows: F2.LEG_F2}, {rows: F2.LEG_S2}, {rows: F2.LEG_B2},
], {0: '臂 8×24 · 腿前面 8×24 · 腿侧面 8×24 · 腿后面 8×24', 16: '← 袖口罗纹', 18: '← 袖子推到小臂：以下露肤', 10: '← 膝部磨白 / 侧袋袋盖', 22: '← 鞋'}));
B.push('');
B.push(...side([
  {rows: crownSide2}, {rows: brimSide2},
], {0: '帽冠侧面 20×6 · 帽檐环侧面 24×3（檐侧矩形只 2 纹素高：可见 2 行都是白纹）', 2: '← 檐侧第 3 行：越出 2 纹素矩形，渲染不消费', 4: '← 帽冠下 2 行帽影带'}));
B.push('');
B.push(...side([
  {rows: crownTop2},
], {0: '帽冠顶面 20×20（帽檐环顶面 24×24 同一规则，每行多 4 列）', 4: '← 每 6 行一组：波浪 4 行 + 纯帽色 2 行'}));
B.push('```');

const C = [];
C.push('```text');
C.push(...side([
  {rows: NG.FACE}, {rows: NG.FACE2},
], {0: '脸 8×8（1×）· 脸 下 12 行 ×16（2×）', 4: '← 眼：眼白 X + 瞳 N + 眼线', 8: '← 以下 4 行同附录 B'}));
C.push('');
C.push(...side([
  {rows: [M.HEAD_SIDE[4], NG.HEAD_SIDE[4]], w: 10}, {rows: [M.HEAD_SIDE2[3], M.HEAD_SIDE2[4], NG.HEAD_SIDE2[3], NG.HEAD_SIDE2[4]], w: 18},
  {rows: [gls1], w: 18}, {rows: [gls2, gls2]},
], {0: '头左面的镜腿行（上 = 戴着，下 = 架帽檐）· 墨镜薄条贴图行（1× 一行 / 2× 两行）'}));
C.push('```');

const doc = `## 附录 A 出样稿 · 1× 密度字符画（新造型底稿 + 立体件）

> 1 个字母 = 1 模型像素 = 1 纹素；色值见**表 PD-PAL**。定稿参数（衣服全蓝 · 白纹帽）下的字符画，已按表 PD-ID 换过色。
> 字母表：\`S\` 肤 · \`s\` 肤影 · \`L\` 肤亮 · \`H\` 发 · \`h\` 发影 · \`i\` 发亮 · \`U\` 帽 · \`u\` 帽影 · \`p\` 帽面白纹 · \`F\` 墨镜框 · \`D\` 镜片 ·
> \`T\` 卫衣 · \`t\` 卫衣影 · \`y\` 罗纹亮 · \`O\` 大象身（米白）· \`G\` 大象耳（中灰）· \`Q\` 大象轮廓 / 肩扣（深灰）· \`P\` 裤 · \`d\` 裤影 · \`q\` 缝线 / 磨白 ·
> \`E\` 鞋 · \`e\` 鞋影 · \`m\` 鞋底灰 · \`K\` 红晕 · \`M\` 嘴 · \`R\` 背带 · \`B\` 背包 · \`b\` 背包影 · \`c\` 背包亮 · \`W\` 背包扣 · \`.\` 不落笔（露出该件主色：卫衣处 = 卫衣蓝、裤处 = 裤深蓝）。
> 出处 = 原型 \`d5-proto/d5-skins2.js\`（本附录由 \`d5-proto/gen-appendix.js\` 直接生成，不手抄）。噪点（3~4%）与顶 / 底面压暗不逐像素列出，沿现状画法。
> **朝向**：每块字符画的行首 = 该面贴图的第 0 列；脸 / 身正面的第 0 列在正面看时观察者的右侧 ⇒ **列号大 = 画面左**（§4.0）。
> 右侧面 / 右臂 / 右腿取镜像；腿的镜像只翻「外侧」所在的一侧（腿前面的缝线、外侧面的侧袋都靠外侧）。帽冠顶面 10×10 与帽檐环顶 / 底面 12×12
> 是白点落在 \`(x + y) mod 5 = 0\` 的格（1× 回退档的帽墙只有 2 行，画不出线）。
${A.join('\n')}

## 附录 B 出样稿 · 半像素细节层（2× 密度）

> 坐标 = 2× 纹素；叠在「附录 A 每格放成 2×2」的底上（附录 A 的每个字母在这里占 2×2）。头的三个面各叠**下 12 行 × 16 列**（叠放起点 = 第 4 纹素行；
> 起点 + 叠层行数 = 该面纹素高 16——**起点是纹素行数，不乘密度**）。身 / 臂 / 腿 / 帽给的是整面。出处同附录 A。
> 帽面白纹（2× 档，R2-5 / R2-10）：白点落在 \`y − tri(x mod 6) ≡ 0 (mod 6)\`、\`tri = 0,1,2,3,2,1\` 的纹素上——帽墙 4 行里是一条完整的波浪
> （峰在第 0 行 x = 0, 6, 12…，谷在第 3 行 x = 3, 9, 15…）；帽顶每 6 行一组，读作菱形细格。背包三面在 2× 档是附录 A 的每格放成 2×2。
${B.join('\n')}

## 附录 C 留档 · 备选造型「墨镜架在帽檐上」（PO 未选，不做）

> R2-2 PO 选「戴在脸上」。这一档只留档，供日后 PO 改口时直接取用；字母同附录 A / B，另加 \`X\` 眼白 [235,235,245] · \`N\` 瞳 [70,118,196]。
${C.join('\n')}

- 另加一只薄条盒（帽骨第 3 只盒，区域名 \`hat3\`）：1× origin [−4, 30, −6.5] · size [8, 1, 1]（2× 档坐标 ×2），贴图 uv 起点 [64, 32]（2× [128, 64]）——架在帽檐环前缘上。
- 此档下的「眨眼」恢复为真眨眼（眼区涂肤色 + 一条眼线），没有镜片反光。
`;

fs.writeFileSync(path.join(__dirname, '..', 'spec-parts', 'p4.md'), doc, 'utf8');
console.log('ok p4.md lines=' + doc.split('\n').length);
