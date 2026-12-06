#!/usr/bin/env node
'use strict';
/* ============================================================
   D5 原型截图助手 (设计工具 · 一次性 · 非交付物)
   ------------------------------------------------------------
   用 headless Chrome 给 index.html / strip.html / anim.html 出图到 out/。
   用法:  node shot.js                 -> 出全部图
          node shot.js po-3 动画       -> 只出文件名含这些关键词的图
   为什么是 Node 不是 PowerShell: PO 图要用中文文件名, 而 Windows
   PowerShell 5.1 把无 BOM 的 .ps1 按 ANSI 读 (中文注释 / 文件名都会坏);
   URL 参数含逗号与 & 时 -File 传参也会被拆。Node 一律走参数数组。
   ============================================================ */
const {execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(__dirname, 'out');
const BASE = 'file:///' + __dirname.replace(/\\/g, '/') + '/';
const WANT = process.argv.slice(2);
const HATQ = process.env.D5_HAT ? '&hat=' + process.env.D5_HAT : ''; /* 换装稿 2× 帽面白纹: zig (细线纹, 展示页默认) | dots (圆点) */
const FIN = '&hat=zig&clothes=bluefull'; /* 定稿参数: 白细线纹帽 + 衣服全蓝 (做法 B) */

/* name · 页面 · 查询串 · 窗口宽高 (设备像素, dpr 1) */
const ZOOM2 = 28 + 2 * (320 + 28); /* zoom: 表头 28 + 每行 (320 + 28) */
const ZOOM4 = 28 + 4 * (320 + 28);
const STRIP2 = 34 + 2 * 300;
const STRIP4 = 34 + 4 * 300;
const SHOTS = [
  /* ---- 设计自用 (全候选, 含中间档) ---- */
  {name: 'sheet.png', page: 'index.html', q: 'shot=sheet', w: 1200, h: 28 + 4 * (372 + 28)},
  {name: 'zoom-v0-3.png', page: 'index.html', q: 'shot=zoom&v=0-3', w: 1360, h: ZOOM4},
  {name: 'zoom-v0-1.png', page: 'index.html', q: 'shot=zoom&v=0-1', w: 1360, h: ZOOM2},
  {name: 'zoom-v2-3.png', page: 'index.html', q: 'shot=zoom&v=2-3', w: 1360, h: ZOOM2},
  {name: 'zoom-v2.png', page: 'index.html', q: 'shot=zoom&v=2', w: 1360, h: 348},
  {name: 'zoom-v3.png', page: 'index.html', q: 'shot=zoom&v=3', w: 1360, h: 348},
  {name: 'faceclose-v0-2-3.png', page: 'index.html', q: 'shot=face&v=0,2,3', w: 3 * 388, h: 452},
  {name: 'mobs-v0-2-3.png', page: 'index.html', q: 'shot=mobs&v=0,2,3', w: 3 * 1108, h: 722},
  {name: 'strip-walk.png', page: 'strip.html', q: 'strip=walk', w: 1470, h: STRIP4},
  {name: 'strip-shoulder.png', page: 'strip.html', q: 'strip=shoulder', w: 1470, h: STRIP4},
  {name: 'strip-land.png', page: 'strip.html', q: 'strip=land', w: 1470, h: STRIP2},
  {name: 'strip-face.png', page: 'strip.html', q: 'strip=face', w: 1470, h: STRIP2},
  {name: 'anim-walk-side.png', page: 'anim.html', q: 'mode=walk&view=side', w: 1400, h: 720},
  /* ---- 换装稿 (look=ref: 按 PO 参考照; 第二轮确认用) ----
     环境变量 D5_HAT=zig|dots: 整套图里 2× 帽面白纹用哪种 (展示页默认取「细线纹」= 更像参考照);
     名称带 -hat- 的两张是花纹对照对, 不吃环境变量 */
  {name: 'ref-z2.png', page: 'index.html', q: 'shot=zoom&v=2&look=ref' + HATQ, w: 1360, h: 348},
  {name: 'ref-z3.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref' + HATQ, w: 1360, h: 348},
  {name: 'ref-z4.png', page: 'index.html', q: 'shot=zoom&v=4&look=ref' + HATQ, w: 1360, h: 348},
  {name: 'ref-z3-lines.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref&hat=lines', w: 1360, h: 348},
  {name: 'ref-hat-dots.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref&hat=dots', w: 1360, h: 348},
  {name: 'ref-hat-zig.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref&hat=zig', w: 1360, h: 348},
  {name: 'ref-shoulder-hat-dots-po.png', page: 'index.html', q: 'shot=shoulder&v=3&look=ref&po=1&hat=dots', w: 548, h: 852},
  {name: 'ref-shoulder-hat-zig-po.png', page: 'index.html', q: 'shot=shoulder&v=3&look=ref&po=1&hat=zig', w: 548, h: 852},
  {name: 'ref-z3-4-po.png', page: 'index.html', q: 'shot=zoom&v=3,4&look=ref&po=1' + HATQ, w: 1360, h: ZOOM2},
  {name: 'ref-z0-2-3-po.png', page: 'index.html', q: 'shot=zoom&v=0,2,3&look=ref&po=1' + HATQ, w: 1360, h: 28 + 3 * 348},
  {name: 'ref-shoulder-po.png', page: 'index.html', q: 'shot=shoulder&v=0,2,3&look=ref&po=1' + HATQ, w: 3 * 548, h: 852},
  {name: 'ref-front-po.png', page: 'index.html', q: 'shot=front&v=0,2,3&look=ref&po=1' + HATQ, w: 3 * 548, h: 852},
  {name: 'ref-front3-4-po.png', page: 'index.html', q: 'shot=front&v=3,4&look=ref&po=1' + HATQ, w: 2 * 548, h: 852},
  {name: 'ref-back-po.png', page: 'index.html', q: 'shot=back&v=0,2,3&look=ref&po=1' + HATQ, w: 3 * 508, h: 742},
  {name: 'ref-face.png', page: 'index.html', q: 'shot=face&v=2,3&look=ref' + HATQ, w: 2 * 528, h: 452},
  {name: 'ref-face3-4.png', page: 'index.html', q: 'shot=face&v=3,4&look=ref' + HATQ, w: 2 * 528, h: 452},
  {name: 'ref-sheet.png', page: 'index.html', q: 'shot=sheet&look=ref' + HATQ, w: 1200, h: 28 + 3 * 400},
  {name: 'ref-torso.png', page: 'index.html', q: 'shot=torso&v=2,3&look=ref' + HATQ, w: 2 * 508, h: 542},
  {name: 'ref-mobs-po.png', page: 'index.html', q: 'shot=mobs&look=ref&po=1' + HATQ, w: 3 * 1108, h: 722},
  {name: 'ref-strip-face.png', page: 'strip.html', q: 'strip=face&look=ref' + HATQ, w: 1470, h: STRIP2},
  {name: 'ref-anim-walk.png', page: 'anim.html', q: 'mode=walk&view=shoulder&look=ref' + HATQ, w: 1400, h: 720},
  /* ---- 换装稿的选项对照 (鞋色 / 背包): 同一机位各出一张, 展示页并排 ---- */
  {name: 'ref-opt-shoes-dark.png', page: 'index.html', q: 'shot=front&v=3&look=ref&po=1' + HATQ, w: 548, h: 852},
  {name: 'ref-opt-shoes-white.png', page: 'index.html', q: 'shot=front&v=3&look=ref&po=1&shoes=white' + HATQ, w: 548, h: 852},
  {name: 'ref-opt-pack-on.png', page: 'index.html', q: 'shot=back&v=3&look=ref&po=1' + HATQ, w: 508, h: 742},
  {name: 'ref-opt-pack-off.png', page: 'index.html', q: 'shot=back&v=3&look=ref&po=1&nopack=1' + HATQ, w: 508, h: 742},
  /* ---- 换装稿的「衣服改蓝」对照 (PO 第二轮第 7 答): A 只上衣改蓝 · B 上衣 + 裤子都用原人物的蓝 ---- */
  {name: 'ref-blue-a-z3-po.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref&po=1&clothes=blue' + HATQ, w: 1360, h: 348},
  {name: 'ref-blue-b-z3-po.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref&po=1&clothes=bluefull' + HATQ, w: 1360, h: 348},
  {name: 'ref-blue-a-front.png', page: 'index.html', q: 'shot=front&v=3&look=ref&po=1&clothes=blue' + HATQ, w: 548, h: 852},
  {name: 'ref-blue-b-front.png', page: 'index.html', q: 'shot=front&v=3&look=ref&po=1&clothes=bluefull' + HATQ, w: 548, h: 852},
  {name: 'ref-blue-a-shoulder.png', page: 'index.html', q: 'shot=shoulder&v=3&look=ref&po=1&clothes=blue' + HATQ, w: 548, h: 852},
  {name: 'ref-blue-b-shoulder.png', page: 'index.html', q: 'shot=shoulder&v=3&look=ref&po=1&clothes=bluefull' + HATQ, w: 548, h: 852},
  /* ---- 定稿效果 (PO 第二轮 + 追加问后: 做法 B 上衣 + 裤子全用原人物的蓝 · 白细线纹帽 · 墨镜戴脸上 · 背包留 · 深色鞋) ---- */
  {name: 'fin-z0-2-3-po.png', page: 'index.html', q: 'shot=zoom&v=0,2,3&look=ref&po=1' + FIN, w: 1360, h: 28 + 3 * 348},
  {name: 'fin-z3-po.png', page: 'index.html', q: 'shot=zoom&v=3&look=ref&po=1' + FIN, w: 1360, h: 348},
  {name: 'fin-shoulder-po.png', page: 'index.html', q: 'shot=shoulder&v=0,2,3&look=ref&po=1' + FIN, w: 3 * 548, h: 852},
  {name: 'fin-front-po.png', page: 'index.html', q: 'shot=front&v=0,2,3&look=ref&po=1' + FIN, w: 3 * 548, h: 852},
  {name: 'fin-back-po.png', page: 'index.html', q: 'shot=back&v=0,2,3&look=ref&po=1' + FIN, w: 3 * 508, h: 742},
  {name: 'fin-face.png', page: 'index.html', q: 'shot=face&v=2,3&look=ref' + FIN, w: 2 * 528, h: 452},
  {name: 'fin-torso.png', page: 'index.html', q: 'shot=torso&v=2,3&look=ref' + FIN, w: 2 * 508, h: 542},
  {name: 'fin-mobs-po.png', page: 'index.html', q: 'shot=mobs&look=ref&po=1' + FIN, w: 3 * 1108, h: 722},
  {name: 'fin-shoulder3.png', page: 'index.html', q: 'shot=shoulder&v=3&look=ref&po=1' + FIN, w: 548, h: 852},
  {name: 'fin-shoulder3-hatdark.png', page: 'index.html', q: 'shot=shoulder&v=3&look=ref&po=1' + FIN + '&hatdark=1', w: 548, h: 852},
  /* ---- 给 PO 看的 (中文说明名; 候选名换说法: 现状 / 方案甲 / 方案乙) ---- */
  {name: 'po-1-越肩默认视角.png', page: 'index.html', q: 'shot=shoulder&v=0,2,3&po=1', w: 3 * 548, h: 852},
  {name: 'po-2-正面.png', page: 'index.html', q: 'shot=front&v=0,2,3&po=1', w: 3 * 548, h: 852},
  {name: 'po-3-头肩特写-现状与方案甲.png', page: 'index.html', q: 'shot=zoom&v=0,2&po=1', w: 1360, h: ZOOM2},
  {name: 'po-4-头肩特写-方案甲与方案乙.png', page: 'index.html', q: 'shot=zoom&v=2,3&po=1', w: 1360, h: ZOOM2},
  {name: 'po-5-背面近看.png', page: 'index.html', q: 'shot=back&v=0,2,3&po=1', w: 3 * 508, h: 742},
  {name: 'po-6-人物与怪物并排-现状.png', page: 'index.html', q: 'shot=mobs&v=0&po=1', w: 1108, h: 722},
  {name: 'po-7-人物与怪物并排-方案乙.png', page: 'index.html', q: 'shot=mobs&v=3&po=1', w: 1108, h: 722},
  {name: 'po-8-动画-走路跑步-侧面.png', page: 'strip.html', q: 'strip=walk&po=1', w: 1470, h: STRIP4},
  {name: 'po-9-动画-走路跑步-默认视角.png', page: 'strip.html', q: 'strip=shoulder&po=1', w: 1470, h: STRIP4},
  {name: 'po-10-动画-落地.png', page: 'strip.html', q: 'strip=land&po=1', w: 1470, h: STRIP2},
  {name: 'po-11-动画-站着不动.png', page: 'strip.html', q: 'strip=face&po=1', w: 1470, h: STRIP2},
];

fs.mkdirSync(OUT, {recursive: true});
for (const s of SHOTS) {
  if (WANT.length && !WANT.some((k) => s.name.includes(k))) continue;
  const png = path.join(OUT, s.name);
  const args = ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
    '--hide-scrollbars', '--screenshot=' + png, '--window-size=' + s.w + ',' + s.h,
    '--virtual-time-budget=10000', BASE + s.page + '?' + s.q];
  let err = '';
  try {
    execFileSync(CHROME, args, {stdio: ['ignore', 'ignore', 'pipe'], timeout: 90000});
  } catch (e) { err = String(e.message || e).split('\n')[0]; }
  let size = -1;
  try { size = fs.statSync(png).size; } catch (e) { /* 无文件 */ }
  console.log((size >= 0 ? 'OK  ' : 'FAIL') + ' ' + String(size).padStart(8) + '  ' + s.name + (err ? '  ' + err : ''));
}
