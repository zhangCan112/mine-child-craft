#!/usr/bin/env node
'use strict';
/* ============================================================
   D5 原型 · v1.0.1 订正的逐格核对 (设计工具 · 非交付物)
   ------------------------------------------------------------
   回答的问题: 改 d5-skins2.js 之后, 定稿参数 (衣服全蓝 + 白细线纹帽) 下
     1) 1× 身正面每个纹素的「落图字母」(字符画字母; '.' = 露底色, 记成 (底色键))
     2) 2× 身正面每个纹素的「合成字母」(2× 层字母; 层上 '.' = 透出 1× 底稿; 底稿也是 '.' = 露底色)
     3) 噪底 nz 取色用原键还是换色后的键 (定稿衣服全蓝时, 原键 O = 照片配色的米白)
     4) 垂鼻在哪一端: 印图块里「整列 3 粒深灰」在第几列 (贴图列号大 = 画面左; 第 0 列在画面右)
   为什么要有它: 长串字符画经终端 / 读屏会被改坏, 连带影响不能手推, 一律脚本算。
   用法 (在 d5-proto 下):
     node v101-diff.cjs            没有 out/v101-baseline.txt 时 = 把当前结果存成基线
                                   已有基线 = 逐格比对, 打印差异清单 (不改基线)
     node v101-diff.cjs --reset    丢弃旧基线, 按当前结果重建
   ============================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname, 'd5-skins2.js');
const BASE = path.join(__dirname, 'out', 'v101-baseline.txt');
const src = fs.readFileSync(SRC, 'utf8');
const nzRemap = (src.match(/g\.noise\(r, PAL\[rc\(k\)\], a\)/g) || []).length;
const nzPlain = (src.match(/g\.noise\(r, PAL\[k\], a\)/g) || []).length;

const ctx = {window: {}, MobLookKit: {declare() {}, regions() { return {}; }}};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const P2 = ctx.window.PD_PROTO2;
const M = P2.maps;
P2.setHat('zig');
P2.setOpt({clothes: 'bluefull', shoes: 'dark', pack: true});
const rc = P2.remap;
/* nz 的底色键: 两处都改过 = 换色后的键; 否则 = 原键 (改前的行为) */
const base = (k) => (nzRemap === 2 && nzPlain === 0 ? rc(k) : k);

const B1 = M.BODY_FRONT;
const B2 = M.BODY_FRONT2;
const LEAK1 = '(' + base('O') + ')';
const eff1 = B1.map((s) => s.split('').map((c) => (c === '.' ? LEAK1 : rc(c))));
const eff2 = B2.map((s, r) => s.split('').map((c, x) => {
  if (c !== '.') return rc(c);
  const b = B1[r >> 1][x >> 1];
  return b === '.' ? LEAK1 : rc(b);
}));

const out = [];
out.push('# nz: remap=' + nzRemap + ' plain=' + nzPlain + '  => 噪底取色键 = ' + (nzRemap === 2 && nzPlain === 0 ? '换色后' : '原键'));
out.push('# nz-keys ' + ['S', 'H', 'O', 'J', 'F', 'f', 'U', 'u', 'B'].map((k) => k + '>' + base(k)).join(' '));
out.push('# 坐标: r 行 c 列, 均从 0 起; 列号大 = 画面左');
eff1.forEach((row, r) => out.push('1x r' + r + ' ' + row.join(' ')));
eff2.forEach((row, r) => out.push('2x r' + r + ' ' + row.join(' ')));

/* 垂鼻端: 1× 印图块 = r4..r8 × c0..c6; 2× 层印图块 = r6..r14 × c1..c14 (只看 2× 层自己的字母) */
function darkCols(rows, r0, r1, c0, c1, pick) {
  const res = [];
  for (let c = c0; c <= c1; c++) {
    let n = 0;
    for (let r = r0; r <= r1; r++) if (pick(r, c) === 'Q') n++;
    res.push(n);
  }
  return res;
}
const d1 = darkCols(eff1, 4, 8, 0, 6, (r, c) => eff1[r][c]);
const d2 = darkCols(B2, 6, 14, 1, 14, (r, c) => rc(B2[r][c]));
const full3 = (arr, c0) => arr.map((n, i) => (n === 3 ? c0 + i : -1)).filter((i) => i >= 0);
out.push('# 1x 印图各列深灰粒数 c0..c6: ' + d1.join(',') + '  3 粒整列 at c' + full3(d1, 0).join(',c'));
out.push('# 2x 层印图各列深灰粒数 c1..c14: ' + d2.join(',') + '  3 粒整列 at c' + full3(d2, 1).join(',c'));

const text = out.join('\n') + '\n';
const exists = fs.existsSync(BASE) && !process.argv.includes('--reset');
if (!exists) {
  fs.writeFileSync(BASE, text, 'utf8');
  console.log('基线已存: out/v101-baseline.txt  (' + out.length + ' 行)');
  console.log(text);
} else {
  const old = fs.readFileSync(BASE, 'utf8').split('\n');
  const now = text.split('\n');
  let diffs = 0;
  const n = Math.max(old.length, now.length);
  for (let i = 0; i < n; i++) {
    const a = old[i] || ''; const b = now[i] || '';
    if (a === b) continue;
    diffs++;
    const ma = a.match(/^([12]x) r(\d+) /);
    if (ma) {
      const ta = a.slice(ma[0].length).split(' ');
      const tb = b.slice(b.match(/^([12]x) r(\d+) /)[0].length).split(' ');
      const cells = [];
      for (let k = 0; k < ta.length; k++) if (ta[k] !== tb[k]) cells.push('c' + k + ':' + ta[k] + '>' + tb[k]);
      console.log('差异 ' + ma[1] + ' r' + ma[2] + '  ' + cells.join('  '));
    } else {
      console.log('差异 行' + (i + 1));
      console.log('  旧 ' + a);
      console.log('  新 ' + b);
    }
  }
  console.log(diffs ? ('共 ' + diffs + ' 行有差异') : '与基线逐格相同');
}
