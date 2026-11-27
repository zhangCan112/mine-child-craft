#!/usr/bin/env node
'use strict';
/* D5 原型 · 字符画导出 (设计工具 · 非交付物): 把 d5-skins.js / d5-skins2.js 的字符画与帽面白纹
   写到 out/maps.txt (UTF-8), 供规格稿附录誊抄。不走控制台, 免被终端编码搅坏。
   用法: node dump-maps.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load(file, kit) {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const ctx = {window: {}, MobLookKit: kit};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.window;
}

const kit = {declare() {}, regions() { return {}; }};
const w1 = load('d5-skins.js', kit);
const w2 = load('d5-skins2.js', kit);
const M1 = w1.PD_PROTO.maps;
const P2 = w2.PD_PROTO2;
const M2 = P2.maps;

const out = [];
/* 文件头读法注记 (规格 v1.0.1 加; T-W9 完工通报票外发现②): 本文件分四段、两套字母含义, 容易拿「1x」段的源字母去对附录 A。
   写清楚哪段是定稿、权威在哪、为什么必须随原型更新。注记行以 '# ' 起头、以空行收尾 —— gen-maps.js 的 refSeg 只认 "== 段名  " 行, 不受影响 */
const HEAD = [
  '# 读前先看 (规格 v1.0.1, 2026-11-27 加): 本文件 = 原型侧字符画导出 (node dump-maps.js 重出), 分四段, 字母含义随段不同 ——',
  '#   「1x」「2x」两段 = 原型 d5-skins2.js 的源字母 (换色表之前): O = 卫衣底 · A = 大象身 · G = 耳 · V = 象眼 · J = 牛仔。不是定稿字母, 别拿这两段对规格附录 A / B。',
  '#   「FINAL」段 (以下写作 == fin …) = 换色后的定稿字母, 与规格附录 A / B 同源 (同一份原型、同一套定稿参数): O = 大象身 · T = 卫衣 · G = 耳 · Q = 轮廓 / 肩扣 · . = 不落笔 (露该件主色)。',
  '#   「PAL v2」段 = 原型调色板全表 (含 FINAL 用不到的字母)。',
  '#   交付数据的权威 = .scratch/world-tuning/asset-artist/d5-skin/ (批(二-k) 入库, node gen-maps.js 可重出); 它的自验 ③ 拿本文件 FINAL 段做逐字节比对,',
  '#   所以本文件须随原型一起更新 (改 d5-skins2.js 后跑 node dump-maps.js), 不是历史留档。',
  '#   v1.0 -> v1.0.1: fin 1x BODY_FRONT 第 8 行 (行号从 0 起) 垂鼻改到第 6 列 (规格 §7.3 更正 3), 其余逐字节不变; v1.0 原件 = 提交 3d598e1 里的本文件。',
  '',
];
out.push(...HEAD);
const show = (title, rows) => {
  out.push('== ' + title + '  (' + rows.length + ' 行 x ' + (rows[0] ? rows[0].length : 0) + ' 列)');
  rows.forEach((s) => out.push(s));
  out.push('');
};
const pick = (m, keys) => keys.map((k) => [k, m[k]]);

/* ---------- 1x ----------
out.push('######## 1x ########');
/* 背包三面在两份皮肤文件里都没进 maps 导出 (只在 paintExtras 闭包里用), 按文件内常量照录 */
const PACK = {
  PACK_BACK: ['cBBBB', 'BBBBbb', 'bbbbbb', 'BBBBbb', 'BWBBWb', 'BBBBbb', 'BBBBbb', 'bbbbbb'],
  PACK_SIDE: ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb'],
  PACK_TOP: ['cBBBB', 'cBBBBb', 'BBBBbb'],
};
Object.keys(PACK).forEach((k) => show('1x ' + k, PACK[k]));
['FACE', 'HEAD_SIDE', 'HEAD_BACK', 'BODY_FRONT', 'BODY_BACK', 'BODY_SIDE', 'ARM', 'LEG_F', 'LEG_B', 'LEG_S',
  'FACE_NG', 'HEAD_SIDE_NG'].forEach((k) => show('1x ' + k, M2[k]));
show('1x crown side (web 10x2 + 1 row u)', P2.web(10, 2, 1).concat(['u'.repeat(10)]));
show('1x crown top (web 10x10)', P2.web(10, 10, 1));
show('1x brim side (web 12x1)', P2.web(12, 1, 1));
show('1x gls strip (8x1)', ['FDDFFDDF']);

/* ---------- 2x ---------- */
out.push('######## 2x ########');
['FACE2', 'HEAD_SIDE2', 'HEAD_BACK2', 'ELE', 'BODY_FRONT2', 'BODY_BACK2', 'ARM2', 'LEG_F2', 'LEG_B2', 'LEG_S2',
  'FACE2_NG', 'HEAD_SIDE2_NG'].forEach((k) => show('2x ' + k, M2[k]));
for (const hat of ['dots', 'zig']) {
  P2.setHat(hat);
  show('2x ' + hat + ' crown side (web 20x4 + 2 rows u)', P2.web(20, 4, 2).concat(['u'.repeat(20), 'u'.repeat(20)]));
  show('2x ' + hat + ' brim side (web 24x2 + 1 row u)', P2.web(24, 2, 2).concat(['u'.repeat(24)]));
  show('2x ' + hat + ' crown top (web 20x20)', P2.web(20, 20, 2));
}
show('2x gls strip (16x2)', ['FFDDDDFFFFDDDDFF', 'FFDDDDFFFFDDDDFF']);

/* ---------- FINAL (定稿: 做法 B 衣服全蓝 + 白细线纹帽; 字符已按 remap 换过) ---------- */
out.push('######## FINAL (clothes=bluefull, hat=zig) ########');
P2.setHat('zig');
P2.setOpt({clothes: 'bluefull', shoes: 'dark', pack: true});
const fin = (rows) => rows.map((s) => s.split('').map(P2.remap).join(''));
const KEYS1 = ['FACE', 'HEAD_SIDE', 'HEAD_BACK', 'BODY_FRONT', 'BODY_BACK', 'ARM', 'LEG_F', 'LEG_B', 'LEG_S'];
const KEYS2 = ['FACE2', 'HEAD_SIDE2', 'HEAD_BACK2', 'BODY_FRONT2', 'BODY_BACK2', 'ARM2', 'LEG_F2', 'LEG_B2', 'LEG_S2'];
const FIN1 = {}; KEYS1.forEach((k) => { FIN1[k] = fin(M2[k]); show('fin 1x ' + k, FIN1[k]); });
const FIN2 = {}; KEYS2.forEach((k) => { FIN2[k] = fin(M2[k]); show('fin 2x ' + k, FIN2[k]); });
show('fin BODY_SIDE 1x', fin(M2.BODY_SIDE));
show('fin 1x crown side (web 10x2 + 1 row u)', P2.web(10, 2, 1).concat(['u'.repeat(10)]));
show('fin 1x crown top (web 10x10)', P2.web(10, 10, 1));
show('fin 1x brim side (web 12x1)', P2.web(12, 1, 1));
show('fin 2x crown side (web 20x4 + 2 rows u)', P2.web(20, 4, 2).concat(['u'.repeat(20), 'u'.repeat(20)]));
show('fin 2x brim side (web 24x2 + 1 row u)', P2.web(24, 2, 2).concat(['u'.repeat(24)]));
show('fin 2x crown top (web 20x20)', P2.web(20, 20, 2));
Object.keys(PACK).forEach((k) => show('fin 1x ' + k, PACK[k]));
const used = new Set();
Object.keys(FIN1).concat(Object.keys(FIN2)).forEach((k) => (FIN1[k] || FIN2[k]).forEach((s) => s.split('').forEach((c) => { if (P2.PAL[c]) used.add(c); })));
PACK && Object.values(PACK).forEach((rows) => rows.forEach((s) => s.split('').forEach((c) => { if (P2.PAL[c]) used.add(c); })));
'Upwu'.split('').forEach((c) => used.add(c));
P2.web(20, 4, 2).forEach((s) => s.split('').forEach((c) => { if (P2.PAL[c]) used.add(c); }));
out.push('== fin palette (used chars)');
Array.from(used).sort().forEach((k) => out.push(k + ' ' + P2.PAL[k].join(',')));

/* ---------- palette ---------- */
out.push('######## PAL v2 ########');
Object.keys(P2.PAL).forEach((k) => out.push(k + ' ' + P2.PAL[k].join(',')));

fs.writeFileSync(path.join(__dirname, 'out', 'maps.txt'), out.join('\n'), 'utf8');
console.log('ok ' + out.length + ' lines');
