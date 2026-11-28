#!/usr/bin/env node
'use strict';
/* ============================================================
   D5 素材交付 · 字符画数据导出器（asset-artist · d5-skin）
   ------------------------------------------------------------
   派令: design-lead 2026-11-27 · D5 定稿 §9.3 素材清单 A1–A5
   「字符画数据完整化与逐面核对」。交付 = 字符画数据 + 调色板对照,
   与定稿附录 A / B 及 d5-proto/out/maps.txt 同构(机器可读可重出)。
   产出(同目录): maps-1x.txt · maps-2x.txt · maps-glider-2x.txt · palette.md
   口径: 定稿参数 = 衣服全蓝(做法 B) + 帽面白色细线纹(zig) + 深色鞋 + 背包留
         ——与 dump-maps.js 的 FINAL 段一致(setHat('zig') + bluefull)。
   数据源: vm 装载原型 d5-skins2.js(附录 A/B 的生成同源), FINAL 集零手抄;
   补缺面(顶/底面、右面镜像、帽檐环顶 24×24、背包整面补噪底列、翼逐面)
   在本脚本推导; 翼 1× 用 vm 重放仓内 js/mob-look/player.js 的翼画法
   (fill/px 结构层; noise=铺底色、mul 压暗不逐像素——同附录 A 顶/底面口径)。
   自验: ① §4.1 帽面白纹公式独立实现 vs 原型 web() 逐字节比对;
         ② 128²/256² 全部贴图矩形两两不重叠断言(含本岗新排的翼 2× 区);
         ③ 与仓内 maps.txt 的 FINAL 段逐字节比对(同源防漂);
         ④ 全部段宽/行数断言; ⑤ 整面段行数 = rect 高(层/越出口径段豁免;
         v1.0.1 同步轮新增——root.top/bottom 曾 8 行 vs rect 8×4, 已裁)。
   修订: v1.0.1 同步轮(2026-11-27)——跟随设计会话完工的新原型(垂鼻镜像落高列号端
         + 噪底换色表修正)重出; 1× root.top/bottom 裁 8 行 → 4 行; 帽檐环 ⚠ 越界注
         摘除(定稿 v1.0.1 文字已按实况微正); palette o/O 用途区分注记。
   复现依赖: .scratch/world-tuning/ui-design/d5-proto/d5-skins2.js(随 v1.0.1 批入库)
         + 同目录 dump-maps.js(读法注记版)。
   边界: 不写 paint 代码、不动 js/ test/ css/ index.html; 不 commit。
   重出: node gen-maps.js
   ============================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const HERE = __dirname;
const WT = path.join(HERE, '..', '..');            /* .scratch/world-tuning */
const ROOT = path.join(WT, '..', '..');            /* 仓库根 */
const PROTO = path.join(WT, 'ui-design', 'd5-proto');

/* ---------- 装载原型 d5-skins2.js（附录 A/B 同源） ---------- */
function loadProto(file) {
  const src = fs.readFileSync(path.join(PROTO, file), 'utf8');
  const ctx = {window: {}, MobLookKit: {declare() {}, regions() { return {}; }}};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.window;
}
const P2 = loadProto('d5-skins2.js').PD_PROTO2;

/* 定稿口径（同 dump-maps.js FINAL 段） */
P2.setHat('zig');
P2.setOpt({clothes: 'bluefull', shoes: 'dark', pack: true});
const fin = (rows) => rows.map((s) => s.split('').map(P2.remap).join(''));
const mir = (rows) => rows.map((s) => s.split('').reverse().join(''));
const x2 = (rows) => rows.flatMap((s) => {
  const d = s.split('').map((c) => c + c).join('');
  return [d, d];
});

/* ---------- faceRects 复刻（与 js/mob-look-kit.js 同式） ---------- */
function faceRects(u, v, w, h, d) {
  return {
    top: [u + d, v, w, d],
    bottom: [u + d + w, v, w, d],
    left: [u, v + d, d, h],
    front: [u + d, v + d, w, h],
    right: [u + d + w, v + d, d, h],
    back: [u + 2 * d + w, v + d, w, h],
  };
}

/* ---------- 盒表：uv 落位（2× 档 + 1× 回退档 ÷2；翼 2× 为本岗新排） ----------
   人形 2× 坐标 = 原型 d5-skins2.js BONES2 原样; 1× = 官方新版布局(基座 humanoid ÷2)。
   立体件 2× = §4.1 定稿表; 1× = ÷2（§4.1「1× 回退档的落位 = 全部坐标 ÷2」）。
   翼 1× = js/mob-look/player.js 现状原值(1× 回退档不动翼); 2× = 等比 ×2 重排(A4)。 */
const BOXES = {
  1: {
    head: {uv: [0, 0], size: [8, 8, 8], tag: '人形'},
    root: {uv: [16, 16], size: [8, 12, 4], tag: '人形'},
    legR: {uv: [0, 16], size: [4, 12, 4], tag: '人形'},
    armR: {uv: [40, 16], size: [4, 12, 4], tag: '人形'},
    legL: {uv: [16, 48], size: [4, 12, 4], tag: '人形'},
    armL: {uv: [32, 48], size: [4, 12, 4], tag: '人形'},
    hat: {uv: [64, 0], size: [10, 3, 10], tag: '立体件·帽冠 H1'},
    hat2: {uv: [64, 16], size: [12, 1, 12], tag: '立体件·帽檐环 H2'},
    pack: {uv: [0, 64], size: [6, 8, 3], tag: '立体件·背包 H3'},
    wingL: {uv: [68, 68], size: [1, 12, 1], tag: '翼·骨杆(现状不动)'},
    wingL2: {uv: [76, 68], size: [1, 12, 10], tag: '翼·膜(现状不动)'},
    wingL3: {uv: [68, 86], size: [1, 1, 1], tag: '翼·翼尖粒(现状不动)'},
  },
  2: {
    head: {uv: [0, 0], size: [16, 16, 16], tag: '人形'},
    root: {uv: [32, 32], size: [16, 24, 8], tag: '人形'},
    legR: {uv: [0, 32], size: [8, 24, 8], tag: '人形'},
    armR: {uv: [80, 32], size: [8, 24, 8], tag: '人形'},
    legL: {uv: [32, 96], size: [8, 24, 8], tag: '人形'},
    armL: {uv: [64, 96], size: [8, 24, 8], tag: '人形'},
    hat: {uv: [128, 0], size: [20, 6, 20], tag: '立体件·帽冠 H1'},
    hat2: {uv: [128, 32], size: [24, 2, 24], tag: '立体件·帽檐环 H2'},
    pack: {uv: [0, 128], size: [12, 16, 6], tag: '立体件·背包 H3'},
    wingL: {uv: [136, 136], size: [2, 24, 2], tag: '翼·骨杆(A4 重排)'},
    wingL2: {uv: [152, 136], size: [2, 24, 20], tag: '翼·膜(A4 重排)'},
    wingL3: {uv: [136, 172], size: [2, 2, 2], tag: '翼·翼尖粒(A4 重排)'},
  },
};

/* ---------- §4.1 帽面白纹公式的独立实现（自验 ① 用） ---------- */
function webSpec(w, h, d) {
  const tri = [0, 1, 2, 3, 2, 1];
  const rows = [];
  for (let y = 0; y < h; y++) {
    let s = '';
    for (let x = 0; x < w; x++) {
      let c = 'U';
      if (d >= 2) { if ((((y - tri[x % 6]) % 6) + 6) % 6 === 0) c = 'p'; }
      else if ((x + y) % 5 === 0) c = 'p';
      s += c;
    }
    rows.push(s);
  }
  return rows;
}

/* ---------- vm 重放 js/mob-look/player.js 的翼画法（1× 现状对照） ----------
   记录器: noise/noiseAll=铺底色(噪点不逐像素, 同附录口径) · fill/px=覆盖 · mul=忽略。
   色值→字母: 翼五色(本交付新定字母, 值 = glider-ui-spec §6.3 / player.js 钉值):
     g 金骨主[233,177,21] · l 金高光[253,255,118] · n 膜亮缘[208,138,90] ·
     v 膜主[176,85,58] · z 暗折线[138,64,40]。其余色(现状人形板)记 '?'(不导出)。 */
function replayWing1x() {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'mob-look', 'player.js'), 'utf8');
  let paint = null;
  vm.runInNewContext(src, {MobLookKit: {declare(t, look) { paint = look.tex.paint; }}});
  const R = {};
  for (const [name, c] of Object.entries(BOXES[1])) R[name] = faceRects(c.uv[0], c.uv[1], ...c.size);
  const grids = [];
  const gridFor = (rect) => {
    let gr = grids.find((q) => q.rect.every((n, i) => n === rect[i]));
    if (!gr) { gr = {rect, cells: Array.from({length: rect[3]}, () => new Array(rect[2]).fill(null))}; grids.push(gr); }
    return gr;
  };
  const hit = (x, y) => grids.find((q) => x >= q.rect[0] && x < q.rect[0] + q.rect[2] && y >= q.rect[1] && y < q.rect[1] + q.rect[3]);
  const COLMAP = {'233,177,21': 'g', '253,255,118': 'l', '208,138,90': 'n', '176,85,58': 'v', '138,64,40': 'z'};
  const chr = (c) => COLMAP[c.join(',')] || '?';
  const layBase = (rect, c) => {
    const gr = gridFor(rect);
    for (let y = 0; y < gr.cells.length; y++) for (let x = 0; x < gr.cells[y].length; x++) {
      if (gr.cells[y][x] === null) gr.cells[y][x] = chr(c);
    }
  };
  const layFill = (rect, c) => {
    /* 复用包含整个 rect 的已存在 grid(noise 底先建); 找不到才新建——
       防 fill 窄条(前缘金脊列等)另建平行 grid 导致导出精确定位漏写 */
    let gr = grids.find((q) => q.rect[0] <= rect[0] && q.rect[1] <= rect[1] &&
        q.rect[0] + q.rect[2] >= rect[0] + rect[2] && q.rect[1] + q.rect[3] >= rect[1] + rect[3]);
    if (!gr) gr = gridFor(rect);
    const ox = rect[0] - gr.rect[0]; const oy = rect[1] - gr.rect[1];
    for (let y = 0; y < rect[3]; y++) for (let x = 0; x < rect[2]; x++) gr.cells[oy + y][ox + x] = chr(c);
  };
  const g = {
    noise: (rect, c) => layBase(rect, c),
    noiseAll: (bone, c) => { for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) layBase(bone[f], c); },
    fill: (rect, c) => layFill(rect, c),
    px: (x, y, c) => { const gr = hit(x, y); if (gr) gr.cells[y - gr.rect[1]][x - gr.rect[0]] = chr(c); },
    mul: () => {},
  };
  paint(g, R);
  const out = {};
  for (const b of ['wingL', 'wingL2', 'wingL3']) {
    out[b] = {};
    for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) {
      const gr = grids.find((q) => q.rect.every((n, i) => n === R[b][f][i]));
      out[b][f] = gr.cells.map((r) => r.join(''));
      if (out[b][f].some((s) => s.includes('?'))) throw new Error('翼重放出现未映射色: ' + b + '.' + f);
    }
  }
  return out;
}

/* ---------- 背包字符画补噪底列（附录 A 原样 5 列; §9.3 基线背面 6×8 / 顶 6×3 / 身前 6×8） ----------
   paint 先 nz(pack 面,'B',0.03) 铺 B 噪底 → 字符画未覆盖列的实际渲染 = 噪底色 B。补 'B' 与渲染一致。 */
const PACK_BACK_RAW = ['cBBBB', 'BBBBbb', 'bbbbbb', 'BBBBbb', 'BWBBWb', 'BBBBbb', 'BBBBbb', 'bbbbbb'];
const PACK_SIDE_RAW = ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb'];
const PACK_TOP_RAW = ['cBBBB', 'cBBBBb', 'BBBBbb'];
const pad = (rows, w, ch) => rows.map((s) => s + ch.repeat(w - s.length));
const PACK_BACK_1X = pad(PACK_BACK_RAW, 6, 'B');
const PACK_FRONT_1X = pad(PACK_SIDE_RAW, 6, 'B');
const PACK_SIDE_1X = PACK_SIDE_RAW;
const PACK_TOP_1X = pad(PACK_TOP_RAW, 6, 'B');

/* ---------- 帽面行组（paint paintExtras 同式） ---------- */
const rep = (n, s) => Array.from({length: n}, () => s);
const crownSide = (d) => P2.web(10 * d, 3 * d - d, d).concat(rep(d, 'u'.repeat(10 * d)));
const crownTop = (d) => P2.web(10 * d, 10 * d, d);
const brimSide = (d) => P2.web(12 * d, d, d).concat(rep(d - 1, 'u'.repeat(12 * d)));
const brimTop = (d) => P2.web(12 * d, 12 * d, d);

/* ---------- 段落组装 ---------- */
const S1 = {}; /* 1× FINAL */
['FACE', 'HEAD_SIDE', 'HEAD_BACK', 'BODY_FRONT', 'BODY_BACK', 'ARM', 'LEG_F', 'LEG_B', 'LEG_S']
    .forEach((k) => { S1[k] = fin(P2.maps[k]); });
const BODY_SIDE_1X = fin(P2.maps.BODY_SIDE);
const S2 = {}; /* 2× FINAL */
['FACE2', 'HEAD_SIDE2', 'HEAD_BACK2', 'BODY_FRONT2', 'BODY_BACK2', 'ARM2', 'LEG_F2', 'LEG_B2', 'LEG_S2']
    .forEach((k) => { S2[k] = fin(P2.maps[k]); });
const WING1 = replayWing1x();

const files = {f1: [], f2: [], fg: []};
function emit(buf, title, rows, note) {
  const w = rows[0] ? rows[0].length : 0;
  rows.forEach((s, i) => {
    if (s.length !== w) throw new Error('宽度不齐: ' + title + ' 第 ' + i + ' 行 ' + s.length + ' ≠ ' + w);
  });
  buf.push('== ' + title + '  (' + rows.length + ' 行 x ' + w + ' 列)' + (note ? '  —— ' + note : ''));
  rows.forEach((s) => buf.push(s));
  buf.push('');
}

/* ---------- 1× 全部面（maps-1x.txt） ---------- */
files.f1.push('######## D5 1x 定稿字符画 · SK-1 底稿 + MD-1 立体件回退档（画布 128²） ########',
    '# 口径: 衣服全蓝(做法 B) + 帽面白色细线纹 1x 档稀疏白点 ((x+y) mod 5 = 0) + 深色鞋 + 背包留。',
    '# 1 个字母 = 1 模型像素 = 1 纹素; 色值见 palette.md(= 定稿表 PD-PAL + 翼五色新字母)。',
    '# 噪点(3~4%)与顶/底面压暗不逐像素列出(沿现状画法, 同附录 A 体例)。node gen-maps.js 可重出。', '');
emit(files.f1, '1x head.front', S1.FACE, '附录 A「头正面」原样 · uv[0,0] front=[8,8,8,8]');
emit(files.f1, '1x head.left', S1.HEAD_SIDE, '附录 A「头左面」原样 · left=[0,8,8,8]');
emit(files.f1, '1x head.right', mir(S1.HEAD_SIDE), '补缺: 附录 A 注「右侧取镜像」, 此处逐行落定 · right=[16,8,8,8]');
emit(files.f1, '1x head.back', S1.HEAD_BACK, '附录 A「头后面」原样 · back=[24,8,8,8]');
emit(files.f1, '1x head.top', rep(8, 'H'.repeat(8)), '补缺: 附录 A 未列; paint=发色噪底(顶面压暗口径同现状, 不另 mul)。被帽冠罩住仍涂满(F18②) · top=[8,0,8,8]');
emit(files.f1, '1x head.bottom', rep(8, 'S'.repeat(8)), '补缺: 附录 A 未列; paint=肤噪底 ×0.8 压暗(现状口径) · bottom=[16,0,8,8]');
const RT1 = faceRects(...BOXES[1].root.uv, ...BOXES[1].root.size);
emit(files.f1, '1x root.front', S1.BODY_FRONT, '附录 A「身正面」原样 · uv[16,16] · 消费落位: front=' + JSON.stringify(RT1.front));
emit(files.f1, '1x root.back', S1.BODY_BACK, '附录 A「身背面」原样 · 消费落位: back=' + JSON.stringify(RT1.back));
emit(files.f1, '1x root.left', BODY_SIDE_1X, '附录 A「身侧面」原样（paint 左右两 facing 共用同份） · 消费落位: left=' + JSON.stringify(RT1.left) + ' right=' + JSON.stringify(RT1.right));
emit(files.f1, '1x root.right', BODY_SIDE_1X, '附录 A「身侧面」原样（与 left 同份不镜像） · 消费落位: left=' + JSON.stringify(RT1.left) + ' right=' + JSON.stringify(RT1.right));
emit(files.f1, '1x root.top', rep(4, 'T'.repeat(8)), '补缺: paint=卫衣噪底; rect 宽 8 × 高 4 = 8×4 纹素(v1.0.1 同步轮裁行: 8 行 → 4 行) · 消费落位: top=' + JSON.stringify(RT1.top));
emit(files.f1, '1x root.bottom', rep(4, 'P'.repeat(8)), '补缺: paint=裤噪底 ×0.85 压暗(现状口径); rect 宽 8 × 高 4 = 8×4 纹素(v1.0.1 同步轮裁行) · 消费落位: bottom=' + JSON.stringify(RT1.bottom));
for (const arm of ['armR', 'armL']) {
  for (const f of ['front', 'back', 'left', 'right']) {
    emit(files.f1, '1x ' + arm + '.' + f, S1.ARM,
        '附录 A「臂」原样(paint 四向共用同份, 左右臂不镜像) · rect=' + JSON.stringify(faceRects(...BOXES[1][arm].uv, ...BOXES[1][arm].size)[f]));
  }
  emit(files.f1, '1x ' + arm + '.top', rep(4, 'T'.repeat(4)), '补缺: paint=袖色噪底 · rect=' + JSON.stringify(faceRects(...BOXES[1][arm].uv, ...BOXES[1][arm].size).top));
  emit(files.f1, '1x ' + arm + '.bottom', rep(4, 'S'.repeat(4)), '补缺: paint=肤噪底 ×0.85(现状口径) · rect=' + JSON.stringify(faceRects(...BOXES[1][arm].uv, ...BOXES[1][arm].size).bottom));
}
for (const leg of ['legR', 'legL']) {
  const flip = leg === 'legL';
  const LF = flip ? mir(S1.LEG_F) : S1.LEG_F;
  const LB = flip ? mir(S1.LEG_B) : S1.LEG_B;
  const LS = flip ? mir(S1.LEG_S) : S1.LEG_S;
  /* 消费落位交叉(T-W10 b51c177 权威·解剖学腿名): 素材 legX 段 ↔ kit leg(反X) 区——
     kit legR←素材 legL(镜像份)、kit legL←素材 legR(原样份, 装具 regionOf 同映射);
     v1.0.2 曾按素材自身贴图位取值(不交叉), 被工程线 player-density 装具证伪, 本轮修正 */
  const uvX = leg === 'legR' ? BOXES[1].legL.uv : BOXES[1].legR.uv;
  const rl = faceRects(...uvX, ...BOXES[1][leg].size);
  const landSide = ' · 消费落位(侧面一面·O-2): left=' + JSON.stringify(rl.left) + ' right=' + JSON.stringify(rl.right) + '（本份两 facing 共用）';
  emit(files.f1, '1x ' + leg + '.front', LF, (flip ? '补缺(镜像): ' : '附录 A「腿前面」原样: ') + '缝线/磨白靠外侧 · 消费落位: front=' + JSON.stringify(rl.front));
  emit(files.f1, '1x ' + leg + '.back', LB, (flip ? '补缺(镜像): ' : '附录 A「腿后面」原样: ') + ' · 消费落位: back=' + JSON.stringify(rl.back));
  emit(files.f1, '1x ' + leg + '.left', LS, (flip ? '补缺(镜像): ' : '附录 A「腿侧面」原样: ') + '侧袋靠外侧' + landSide);
  emit(files.f1, '1x ' + leg + '.right', LS, (flip ? '补缺(镜像): ' : '附录 A「腿侧面」原样: ') + '与 left 同份' + landSide);
  emit(files.f1, '1x ' + leg + '.top', rep(4, 'P'.repeat(4)), '补缺: paint=裤噪底 · 消费落位: top=' + JSON.stringify(rl.top));
  emit(files.f1, '1x ' + leg + '.bottom', rep(4, 'e'.repeat(4)), '补缺: paint=鞋影实涂(fill e) · 消费落位: bottom=' + JSON.stringify(rl.bottom));
}
/* 立体件 1×（回退档 = 2× ÷2） */
for (const f of ['front', 'back', 'left', 'right']) {
  emit(files.f1, '1x hat.' + f, crownSide(1), '附录 A「帽冠侧面」原样 · rect=' + JSON.stringify(faceRects(...BOXES[1].hat.uv, ...BOXES[1].hat.size)[f]));
}
emit(files.f1, '1x hat.top', crownTop(1), '附录 A「帽冠顶面」原样 · 1× 白点规则 (x+y) mod 5 = 0 · rect=' + JSON.stringify(faceRects(...BOXES[1].hat.uv, ...BOXES[1].hat.size).top));
emit(files.f1, '1x hat.bottom', rep(10, 'u'.repeat(10)), '补缺: paint=帽影实涂(fill u) · rect=' + JSON.stringify(faceRects(...BOXES[1].hat.uv, ...BOXES[1].hat.size).bottom));
for (const f of ['front', 'back', 'left', 'right']) {
  emit(files.f1, '1x hat2.' + f, brimSide(1), '附录 A「帽檐环侧面」原样(1 行白纹; 1× 檐厚 1 纹素画不下帽影行) · rect=' + JSON.stringify(faceRects(...BOXES[1].hat2.uv, ...BOXES[1].hat2.size)[f]));
}
emit(files.f1, '1x hat2.top', brimTop(1), '补缺: 附录 A 仅文字规则「(x+y) mod 5」, 此处逐行 · rect=' + JSON.stringify(faceRects(...BOXES[1].hat2.uv, ...BOXES[1].hat2.size).top));
emit(files.f1, '1x hat2.bottom', rep(12, 'u'.repeat(12)), '补缺: paint=帽影实涂(fill u; §4.1「从下方看底面是帽影色」) · rect=' + JSON.stringify(faceRects(...BOXES[1].hat2.uv, ...BOXES[1].hat2.size).bottom));
emit(files.f1, '1x pack.back', PACK_BACK_1X, '附录 A「背包背面」原样 5 列纹样 + 补缺第 6 列噪底 B(§9.3 基线背面 6×8; paint 先铺 B 噪底) · back=' + JSON.stringify(faceRects(...BOXES[1].pack.uv, ...BOXES[1].pack.size).back));
emit(files.f1, '1x pack.front', PACK_FRONT_1X, '补缺: 附录 A 未单列身前 facing(被躯干遮挡); paint=同侧面纹样 + 噪底补满 · front=' + JSON.stringify(faceRects(...BOXES[1].pack.uv, ...BOXES[1].pack.size).front));
emit(files.f1, '1x pack.left', PACK_SIDE_1X, '附录 A「背包侧面」原样 · rect=' + JSON.stringify(faceRects(...BOXES[1].pack.uv, ...BOXES[1].pack.size).left));
emit(files.f1, '1x pack.right', PACK_SIDE_1X, '附录 A「背包侧面」原样(与 left 同份) · rect=' + JSON.stringify(faceRects(...BOXES[1].pack.uv, ...BOXES[1].pack.size).right));
emit(files.f1, '1x pack.top', PACK_TOP_1X, '附录 A「背包顶面」原样 5 列 + 补缺第 6 列噪底 B(基线顶 6×3) · rect=' + JSON.stringify(faceRects(...BOXES[1].pack.uv, ...BOXES[1].pack.size).top));
emit(files.f1, '1x pack.bottom', rep(3, 'b'.repeat(6)), '补缺: paint=背包影实涂(fill b) · rect=' + JSON.stringify(faceRects(...BOXES[1].pack.uv, ...BOXES[1].pack.size).bottom));
/* 翼 1×（现状对照；1× 回退档翼不动） */
const WN = {wingL: '骨杆', wingL2: '膜', wingL3: '翼尖粒'};
for (const b of ['wingL', 'wingL2', 'wingL3']) {
  for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) {
    emit(files.f1, '1x ' + b + '(' + WN[b] + ').' + f, WING1[b][f],
        '现状 player.js 翼画法 vm 重放(结构层; 噪点不列) · 1× 回退档翼维持现状区不重排 · rect=' + JSON.stringify(faceRects(...BOXES[1][b].uv, ...BOXES[1][b].size)[f]));
  }
}

/* ---------- 2× 全部面（maps-2x.txt） ---------- */
files.f2.push('######## D5 2x 定稿字符画 · SK-2 半像素细节层 + MD-1 立体件（画布 256²） ########',
    '# 口径: 附录 A 每格放成 2×2 作底, 叠本文件的半像素细节层(附录 B 同构)。层的「叠放 oy」是纹素行数, 不乘密度。',
    '# 帽面白色细线纹 = §4.1 公式 y - tri(x mod 6) ≡ 0 (mod 6), tri = 0,1,2,3,2,1, 白纹色 p [236,238,246]。',
    '# 未标「层」的段即整面。node gen-maps.js 可重出。', '');
emit(files.f2, '2x head.front 层', S2.FACE2, '附录 B「脸」原样 · 12 行叠放 oy=4 纹素行, 底 = 1x head.front 每格 2×2 · front=[16,16,16,16]');
emit(files.f2, '2x head.left 层', S2.HEAD_SIDE2, '附录 B「头左面」原样 · 叠放 oy=4 · left=[0,16,16,16]');
emit(files.f2, '2x head.right 层', mir(S2.HEAD_SIDE2), '补缺: 2× 右面镜像逐行(附录 B 未列) · 叠放 oy=4 · right=[32,16,16,16]');
emit(files.f2, '2x head.back 层', S2.HEAD_BACK2, '附录 B「头后面」原样 · 叠放 oy=4 · back=[48,16,16,16]');
emit(files.f2, '2x head.top', rep(16, 'H'.repeat(16)), '补缺: 噪底发色, 无半像素层 · top=[16,0,16,16]');
emit(files.f2, '2x head.bottom', rep(16, 'S'.repeat(16)), '补缺: 噪底 ×0.8(现状口径) · bottom=[32,0,16,16]');
const RT2 = faceRects(...BOXES[2].root.uv, ...BOXES[2].root.size);
emit(files.f2, '2x root.front', S2.BODY_FRONT2, '附录 B「身正面」原样(整面 24 行) · 消费落位: front=' + JSON.stringify(RT2.front));
emit(files.f2, '2x root.back', S2.BODY_BACK2, '附录 B「身背面」原样(整面) · 消费落位: back=' + JSON.stringify(RT2.back));
emit(files.f2, '2x root.left', x2(BODY_SIDE_1X), '补缺: 无半像素层(paint 身侧面无 st2); 整面 = 1x root.left 每格 2×2 · 消费落位: left=' + JSON.stringify(RT2.left) + ' right=' + JSON.stringify(RT2.right));
emit(files.f2, '2x root.right', x2(BODY_SIDE_1X), '补缺: 同 left 不镜像 · 消费落位: left=' + JSON.stringify(RT2.left) + ' right=' + JSON.stringify(RT2.right));
emit(files.f2, '2x root.top', rep(8, 'T'.repeat(16)), '补缺: 噪底 · 消费落位: top=' + JSON.stringify(RT2.top));
emit(files.f2, '2x root.bottom', rep(8, 'P'.repeat(16)), '补缺: 噪底 ×0.85(现状口径) · 消费落位: bottom=' + JSON.stringify(RT2.bottom));
for (const arm of ['armR', 'armL']) {
  for (const f of ['front', 'back', 'left', 'right']) {
    emit(files.f2, '2x ' + arm + '.' + f, S2.ARM2, '附录 B「臂」原样(paint 四向共用; 2× 不镜像) · rect=' + JSON.stringify(faceRects(...BOXES[2][arm].uv, ...BOXES[2][arm].size)[f]));
  }
  const rc2 = faceRects(...BOXES[2][arm].uv, ...BOXES[2][arm].size);
  emit(files.f2, '2x ' + arm + '.top', rep(8, 'T'.repeat(8)), '补缺: 噪底 · rect=' + JSON.stringify(rc2.top));
  emit(files.f2, '2x ' + arm + '.bottom', rep(8, 'S'.repeat(8)), '补缺: 噪底 ×0.85 · rect=' + JSON.stringify(rc2.bottom));
}
for (const leg of ['legR', 'legL']) {
  const flip = leg === 'legL';
  const LF2 = flip ? mir(S2.LEG_F2) : S2.LEG_F2;
  const LB2 = flip ? mir(S2.LEG_B2) : S2.LEG_B2;
  const LS2 = flip ? mir(S2.LEG_S2) : S2.LEG_S2;
  /* 消费落位交叉(T-W10 b51c177 权威·解剖学腿名, 同 1×——素材 legX 段 ↔ kit leg(反X) 区) */
  const uvX = leg === 'legR' ? BOXES[2].legL.uv : BOXES[2].legR.uv;
  const rl = faceRects(...uvX, ...BOXES[2][leg].size);
  const landSide = ' · 消费落位(侧面一面·O-2): left=' + JSON.stringify(rl.left) + ' right=' + JSON.stringify(rl.right) + '（本份两 facing 共用）';
  emit(files.f2, '2x ' + leg + '.front', LF2, (flip ? '补缺(镜像): ' : '附录 B「腿前面」原样: ') + '口袋明线斜 3 粒 + 膝部磨白(只腿前) · 消费落位: front=' + JSON.stringify(rl.front));
  emit(files.f2, '2x ' + leg + '.back', LB2, (flip ? '补缺(镜像): ' : '附录 B「腿后面」原样: ') + ' · 消费落位: back=' + JSON.stringify(rl.back));
  emit(files.f2, '2x ' + leg + '.left', LS2, (flip ? '补缺(镜像): ' : '附录 B「腿侧面」原样: ') + '侧袋袋盖+缝线' + landSide);
  emit(files.f2, '2x ' + leg + '.right', LS2, (flip ? '补缺(镜像): ' : '附录 B「腿侧面」原样: ') + '与 left 同份' + landSide);
  emit(files.f2, '2x ' + leg + '.top', rep(8, 'P'.repeat(8)), '补缺: 噪底 · 消费落位: top=' + JSON.stringify(rl.top));
  emit(files.f2, '2x ' + leg + '.bottom', rep(8, 'e'.repeat(8)), '补缺: 鞋影实涂(fill e) · 消费落位: bottom=' + JSON.stringify(rl.bottom));
}
for (const f of ['front', 'back', 'left', 'right']) {
  emit(files.f2, '2x hat.' + f, crownSide(2), '附录 B「帽冠侧面」原样(上 2/3 白纹波浪 + 下 1/3 帽影带, §4.1) · rect=' + JSON.stringify(faceRects(...BOXES[2].hat.uv, ...BOXES[2].hat.size)[f]));
}
emit(files.f2, '2x hat.top', crownTop(2), '附录 B「帽冠顶面」原样(波浪每 6 行一组读作菱形细格) · rect=' + JSON.stringify(faceRects(...BOXES[2].hat.uv, ...BOXES[2].hat.size).top));
emit(files.f2, '2x hat.bottom', rep(20, 'u'.repeat(20)), '补缺: 帽影实涂(fill u) · rect=' + JSON.stringify(faceRects(...BOXES[2].hat.uv, ...BOXES[2].hat.size).bottom));
for (const f of ['front', 'back', 'left', 'right']) {
  emit(files.f2, '2x hat2.' + f, brimSide(2), '附录 B「帽檐环侧面」原样照录 · 定稿 v1.0.1 已按实况微正: 檐侧可见 2 行均为白纹, 第 3 行(帽影 u)越出矩形属渲染不消费的历史口径, 底面帽影不变 · rect=' + JSON.stringify(faceRects(...BOXES[2].hat2.uv, ...BOXES[2].hat2.size)[f]));
}
emit(files.f2, '2x hat2.top', brimTop(2), '补缺: 附录 B 仅文字「同一规则, 每行多 4 列」, 此处逐行 · rect=' + JSON.stringify(faceRects(...BOXES[2].hat2.uv, ...BOXES[2].hat2.size).top));
emit(files.f2, '2x hat2.bottom', rep(24, 'u'.repeat(24)), '补缺: 帽影实涂(fill u; §4.1 檐底=帽影色) · rect=' + JSON.stringify(faceRects(...BOXES[2].hat2.uv, ...BOXES[2].hat2.size).bottom));
emit(files.f2, '2x pack.back', x2(PACK_BACK_1X), '补缺: 附录 B 只给文字规则「附录 A 每格放成 2×2」; 本段 = 1x pack.back(含噪底列)×2 · back=' + JSON.stringify(faceRects(...BOXES[2].pack.uv, ...BOXES[2].pack.size).back));
emit(files.f2, '2x pack.front', x2(PACK_FRONT_1X), '补缺: 同上(身前 facing, 被躯干遮挡) · front=' + JSON.stringify(faceRects(...BOXES[2].pack.uv, ...BOXES[2].pack.size).front));
emit(files.f2, '2x pack.left', x2(PACK_SIDE_1X), '补缺: = 1x pack.left 每格 2×2 · rect=' + JSON.stringify(faceRects(...BOXES[2].pack.uv, ...BOXES[2].pack.size).left));
emit(files.f2, '2x pack.right', x2(PACK_SIDE_1X), '补缺: 同 left · rect=' + JSON.stringify(faceRects(...BOXES[2].pack.uv, ...BOXES[2].pack.size).right));
emit(files.f2, '2x pack.top', x2(PACK_TOP_1X), '补缺: = 1x pack.top(含噪底列)×2 · rect=' + JSON.stringify(faceRects(...BOXES[2].pack.uv, ...BOXES[2].pack.size).top));
emit(files.f2, '2x pack.bottom', rep(6, 'b'.repeat(12)), '补缺: 背包影实涂(fill b) · rect=' + JSON.stringify(faceRects(...BOXES[2].pack.uv, ...BOXES[2].pack.size).bottom));
/* A5 镜片反光态 */
const GLEAM = S2.FACE2.map((s) => s.split('').map((c) => (c === 'G' ? 'W' : c)).join(''));
emit(files.f2, '2x head.front 层·反光态(A5)', GLEAM, '本岗新出: 常态层的 G(镜片微光 [104,100,108]) 两纹素 → W([246,244,240]), 差异在层内行 4 的 x=3 与 x=10(两片镜片同侧靠观察者右上); 持续 0.13 秒(表 SLOT PD_BLINK) · 仅 2× 档有微光点, 1× 无此态');
files.f2.push('== A5 差异说明 —— 常态 = 2x head.front 层(微光点 G); 反光态 = 上段(微光点 W)。',
    '差异纹素共 2 个: (x=3, 层内行 4) 与 (x=10, 层内行 4)——art 为准(层内行 4 = FFDWDDDFFDWDDDFF, W/G 同位)。其余逐纹素不变。',
    '隔离判据 PD-A4: 纸娃娃恒常态——实现侧换贴图须走独立小件或快照隔离(WA-9), 归工程线。', '');

/* ---------- 翼 2× 重排（maps-glider-2x.txt） ---------- */
files.fg.push('######## D5 翼贴图 2× 重排 · A4（画布 256² · 等比 ×2 · 五色不变） ########',
    '# 字母: g 金骨主[233,177,21] · l 金高光[253,255,118] · n 膜亮缘[208,138,90] · v 膜主[176,85,58] · z 暗折线[138,64,40]',
    '#   (五色 = glider-ui-spec §6.3 / js/mob-look/player.js 常量 / icons.js ITEM_PIX.glider 同源钉值; 字母为本交付新定, 避开定稿已占字母)。',
    '# UV 落位(本岗新排, 与 §4.1 三盒及人形区不重叠, 画布 256² 内):',
    '#   骨杆 wingL  uv [136,136] size [2,24,2]   → 区 [136..144, 136..162]',
    '#   膜   wingL2 uv [152,136] size [2,24,20]  → 区 [152..178, 136..162]',
    '#   翼尖 wingL3 uv [136,172] size [2,2,2]   → 区 [136..144, 172..176]',
    '#   翼区总占 [136..178, 136..176]; 人形区 y≤128 · 帽冠 y≤26 · 帽檐环 y≤58 · 背包 x≤36 —— 全部无交(脚本已断言)。',
    '# 1× 回退档(画布 128²): 翼维持现状 uv [68,68]/[76,68]/[68,86] 不重排(逐面字符画见 maps-1x.txt)。',
    '# 展/收两态同一份贴图承载(翼的展收是骨旋转, 非贴图变体; 膜 left/right 主面=展平可见, top/bottom 窄边=前后缘)。',
    '# node gen-maps.js 可重出。', '');
for (const b of ['wingL', 'wingL2', 'wingL3']) {
  for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) {
    emit(files.fg, '2x ' + b + '(' + WN[b] + ').' + f, x2(WING1[b][f]),
        '等比 ×2(= 1× 结构层每格 2×2; 辐条折线随之翻倍连续) · rect=' + JSON.stringify(faceRects(...BOXES[2][b].uv, ...BOXES[2][b].size)[f]));
  }
}

/* ---------- 自验 ①: §4.1 公式 vs 原型 web() ---------- */
for (const [w, h, d] of [[10, 2, 1], [10, 10, 1], [12, 1, 1], [12, 12, 1], [20, 4, 2], [20, 20, 2], [24, 2, 2], [24, 24, 2]]) {
  const a = webSpec(w, h, d);
  const b = P2.web(w, h, d);
  if (a.join('\n') !== b.join('\n')) throw new Error('帽面白纹公式与原型 web() 不一致: ' + w + 'x' + h + 'x' + d);
}

/* ---------- 自验 ②: 全部贴图矩形两两不重叠 ---------- */
function overlapAssert(d) {
  const rects = [];
  for (const [name, c] of Object.entries(BOXES[d])) {
    const r = faceRects(c.uv[0], c.uv[1], ...c.size);
    for (const [f, q] of Object.entries(r)) rects.push([name + '.' + f, q]);
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const [, a] = rects[i]; const [, b] = rects[j];
      const ax2 = a[0] + a[2]; const ay2 = a[1] + a[3]; const bx2 = b[0] + b[2]; const by2 = b[1] + b[3];
      if (a[0] < bx2 && b[0] < ax2 && a[1] < by2 && b[1] < ay2) {
        throw new Error('贴图矩形重叠(' + d + 'x): ' + rects[i][0] + ' ' + JSON.stringify(a) + ' vs ' + rects[j][0] + ' ' + JSON.stringify(b));
      }
    }
    const q = rects[i][1];
    if (q[0] < 0 || q[1] < 0 || q[0] + q[2] > 128 * d || q[1] + q[3] > 128 * d) {
      throw new Error('矩形出画布(' + d + 'x): ' + rects[i][0] + ' ' + JSON.stringify(q));
    }
  }
  return rects.length;
}
const n1 = overlapAssert(1);
const n2 = overlapAssert(2);

/* ---------- 自验 ⑤: 整面段行数 = rect 高（层段 / 越出口径段豁免） ---------- */
for (const buf of [files.f1, files.f2, files.fg]) {
  for (const line of buf) {
    const m = line.match(/^== .+?  \((\d+) 行 x \d+ 列\)/);
    const rms = [...line.matchAll(/\[(\d+),(\d+),(\d+),(\d+)\]/g)];
    if (!m || rms.length === 0) continue;
    const rows = parseInt(m[1], 10); const rectH = parseInt(rms[rms.length - 1][4], 10); /* 段头末一个四元组的高(side 消费落位列 left+right, 两 rect 同高) */
    const isLayer = /层\s*$/.test(line.split('——')[0]) || /叠放/.test(line);
    const isOverflow = /越出/.test(line);
    if (!isLayer && !isOverflow && rows !== rectH) {
      throw new Error('整面段行数 ≠ rect 高: ' + line.slice(0, 60) + ' (行数 ' + rows + ' vs rect 高 ' + rectH + ')');
    }
  }
}

/* ---------- 自验 ③: 与仓内 maps.txt 的 FINAL 段逐字节比对（同源防漂） ---------- */
const ref = fs.readFileSync(path.join(PROTO, 'out', 'maps.txt'), 'utf8').split(/\r?\n/);
function refSeg(title) {
  const i = ref.findIndex((l) => l.startsWith('== ' + title + '  '));
  if (i < 0) throw new Error('maps.txt 缺段: ' + title);
  const rows = [];
  for (let j = i + 1; j < ref.length && ref[j] !== ''; j++) rows.push(ref[j]);
  return rows;
}
const CMP1 = {FACE: S1.FACE, HEAD_SIDE: S1.HEAD_SIDE, HEAD_BACK: S1.HEAD_BACK, BODY_FRONT: S1.BODY_FRONT,
  BODY_BACK: S1.BODY_BACK, ARM: S1.ARM, LEG_F: S1.LEG_F, LEG_B: S1.LEG_B, LEG_S: S1.LEG_S};
for (const [k, v] of Object.entries(CMP1)) {
  if (refSeg('fin 1x ' + k).join('|') !== v.join('|')) throw new Error('与 maps.txt fin 1x ' + k + ' 不一致');
}
const CMP2 = {FACE2: S2.FACE2, HEAD_SIDE2: S2.HEAD_SIDE2, HEAD_BACK2: S2.HEAD_BACK2, BODY_FRONT2: S2.BODY_FRONT2,
  BODY_BACK2: S2.BODY_BACK2, ARM2: S2.ARM2, LEG_F2: S2.LEG_F2, LEG_B2: S2.LEG_B2, LEG_S2: S2.LEG_S2};
for (const [k, v] of Object.entries(CMP2)) {
  if (refSeg('fin 2x ' + k).join('|') !== v.join('|')) throw new Error('与 maps.txt fin 2x ' + k + ' 不一致');
}
if (refSeg('fin BODY_SIDE 1x').join('|') !== BODY_SIDE_1X.join('|')) throw new Error('与 maps.txt fin BODY_SIDE 不一致');
if (refSeg('fin 2x crown top (web 20x20)').join('|') !== crownTop(2).join('|')) throw new Error('与 maps.txt fin 2x crown top 不一致');
if (refSeg('fin 2x crown side (web 20x4 + 2 rows u)').join('|') !== crownSide(2).join('|')) throw new Error('与 maps.txt fin 2x crown side 不一致');
if (refSeg('fin 2x brim side (web 24x2 + 1 row u)').join('|') !== brimSide(2).join('|')) throw new Error('与 maps.txt fin 2x brim side 不一致');
if (refSeg('fin 1x crown top (web 10x10)').join('|') !== crownTop(1).join('|')) throw new Error('与 maps.txt fin 1x crown top 不一致');
if (refSeg('fin 1x brim side (web 12x1)').join('|') !== brimSide(1).join('|')) throw new Error('与 maps.txt fin 1x brim side 不一致');
if (refSeg('fin 1x PACK_BACK').join('|') !== PACK_BACK_RAW.join('|')) throw new Error('与 maps.txt fin PACK_BACK 不一致');
if (refSeg('fin 1x PACK_SIDE').join('|') !== PACK_SIDE_RAW.join('|')) throw new Error('与 maps.txt fin PACK_SIDE 不一致');
if (refSeg('fin 1x PACK_TOP').join('|') !== PACK_TOP_RAW.join('|')) throw new Error('与 maps.txt fin PACK_TOP 不一致');

/* ---------- 自验 ④ 补充: 帽檐环 2× 侧面越界注的数值依据 ---------- */
const brimSideRectH = BOXES[2].hat2.size[1]; /* = 2 纹素 */
const brimSideRows = brimSide(2).length; /* = 3 行 */
if (brimSideRows !== brimSideRectH + 1) throw new Error('帽檐环 2× 侧面越界口径变化, 请复核 CHECKS 注记');

/* ---------- 落盘 ---------- */
fs.writeFileSync(path.join(HERE, 'maps-1x.txt'), files.f1.join('\n'), 'utf8');
fs.writeFileSync(path.join(HERE, 'maps-2x.txt'), files.f2.join('\n'), 'utf8');
fs.writeFileSync(path.join(HERE, 'maps-glider-2x.txt'), files.fg.join('\n'), 'utf8');

/* ---------- palette.md（色板对照表） ---------- */
const PAL = P2.PAL;
const SRC = {
  S: '现状(肤)', s: '派生(肤影)', L: '派生(肤亮)', H: '参考照(发)', h: '派生(发影)', i: '派生(发亮)',
  U: '参考照(帽)', u: '派生(帽影)', w: '派生(帽亮)', p: '参考照(帽面白纹)',
  F: '参考照(镜框)', f: '派生(框影)', D: '参考照(镜片)', G: '参考照(镜片微光/象耳, 一色两用)',
  T: '现状衫(做法 B)', t: '现状衫影', y: '派生(罗纹亮)',
  O: '象身米白印图底(米白 = 参考照卫衣色移作印图; 由原型耳填充 A remap→O 而来——原型卫衣底色 O 已 remap→T = 蓝衫, 勿与衫影派生档 o 混读)',
  Q: '大象轮廓 / 肩扣 / 象眼(深灰派生, 表 PD-PAL 大象行「轮廓 / 扣 [78,76,74]」)', P: '现状裤(做法 B)', d: '现状裤影', q: '现状裤亮(缝线/磨白)',
  E: '现状(鞋)', e: '现状(鞋影)', m: '现状(鞋底灰)',
  B: '现状(背包)', b: '现状(背包影)', c: '现状(背包亮)', W: '现状(背包扣; A5 反光态复用)',
  R: '现状(背带)', r: '现状(背带影)', M: '现状派生(嘴)', K: '现状派生(红晕)',
  g: '翼五色·金骨主(glider §6.3 = player.js:107 = #e9b115)', l: '翼五色·金高光(§6.3 = player.js:108 = #fdff76)',
  n: '翼五色·膜亮缘(§6.3 = player.js:109 = #d08a5a)', v: '翼五色·膜主(§6.3 = player.js:110 = #b0553a)',
  z: '翼五色·暗折线(§6.3 = player.js:111 = #8a4028)——字母 z 与原型磨白 z(118,160,216) 同字母不同义: 原型 z 在做法 B remap 下→q, 定稿不出现',
};
const used = new Set();
const scan = (rows) => rows.forEach((s) => s.split('').forEach((c) => { if (PAL[c]) used.add(c); }));
['FACE', 'HEAD_SIDE', 'HEAD_BACK', 'BODY_FRONT', 'BODY_BACK', 'ARM', 'LEG_F', 'LEG_B', 'LEG_S', 'BODY_SIDE']
    .forEach((k) => scan(S1[k] || fin(P2.maps[k])));
Object.values(S2).forEach(scan);
scan(PACK_BACK_1X); scan(PACK_FRONT_1X); scan(PACK_TOP_1X); scan(GLEAM);
'glnvz'.split('').forEach((c) => used.add(c));
'Upu'.split('').forEach((c) => used.add(c)); /* 帽面行组的 U/p */
used.add('u'); used.add('b'); used.add('e'); /* fill 面 */
const md = [];
md.push('# D5 素材交付 · 调色板对照表（palette）', '',
    '> 派令: design-lead 2026-11-27 · D5 §9.3 A1–A5。本表 = 交付字符画实际使用的字母全集 ↔ RGB ↔ 定稿表 PD-PAL 出处逐项对照。',
    '> 现状原值不改（肤/衫 T/裤 P/鞋/背包 B/背带 R——R2-8 做法 B 的可核口径）。翼五色字母为本交付新定（规格只锁色值），避开定稿已占字母。',
    '> 生成器: `gen-maps.js`（node 可重出）。核对声明见同目录 CHECKS.md。', '',
    '## 1. 定稿消费集（字符画实际使用）', '',
    '| 字母 | RGB | 表 PD-PAL 出处 / 说明 |',
    '|---|---|---|');
const WING_PAL = {g: [233, 177, 21], l: [253, 255, 118], n: [208, 138, 90], v: [176, 85, 58], z: [138, 64, 40]};
for (const c of Array.from(used).sort()) {
  const rgb = WING_PAL[c] ? WING_PAL[c].join(',') : (PAL[c] ? PAL[c].join(',') : '?'); /* 翼字母优先查翼值——防撞原型同字母键(如 z: 原型磨白 118,160,216 ≠ 翼暗折线) */
  md.push('| ' + c + ' | ' + rgb + ' | ' + (SRC[c] || '?') + ' |');
}
md.push('', '> 翼五色 RGB 已入表体（查表翼值优先）: g=[233,177,21] · l=[253,255,118] · n=[208,138,90] · v=[176,85,58] · z=[138,64,40]（与 glider-ui-spec §6.3 / js/mob-look/player.js:107-111 / icons.js ITEM_PIX.glider 钉值一致）。', '');
md.push('## 2. 表 PD-PAL 有定义但定稿字符画未消费（留档说明，非缺口）', '',
    '| 字母 | RGB | 说明 |', '|---|---|---|',
    '| w | ' + PAL.w.join(',') + ' | 帽亮（表 PD-PAL 派生档）——定稿帽面只有 U/u/p 三色, w 备用未消费 |',
    '| f | ' + PAL.f.join(',') + ' | 墨镜框影——定稿墨镜只有 F/D/G, f 备用未消费 |',
    '| X · N | ' + PAL.X.join(',') + ' · ' + PAL.N.join(',') + ' | 眼白/瞳——仅附录 C 备选造型(PO 未选, 不做) |',
    '| o | ' + PAL.o.join(',') + ' | 衫影派生档(米白卫衣的影)→remap 为 t(蓝衫影 [58,108,176]), 定稿消费的是 t; o 字面不消费——勿与象身米白 O(236,232,224) 混读 |',
    '| k | ' + PAL.k.join(',') + ' | 米白卫衣褶皱派生档→remap 为 y(罗纹亮), 定稿消费的是 y; k 字面不消费 |',
    '| A | ' + PAL.A.join(',') + ' | 原型耳填充(灰)→remap 为 O(象身米白印图底 [236,232,224]), 定稿以 O 消费; 字面 A 不消费 |',
    '| J · j · z(原型) | ' + PAL.J.join(',') + ' 等 | 原型浅蓝牛仔——做法 B remap 后→ P / d / q(注意: 原型小写 z=磨白 与本交付翼字母 z 无冲突: remap 后原型 z 已不出现) |',
    '| Y · V | ' + PAL.Y.join(',') + ' · ' + PAL.V.join(',') + ' | 原型明线/象眼白——定稿 remap 后不消费 |', '');
md.push('## 3. 原型 PAL v2 全表（对照基线, 与 d5-proto/out/maps.txt「PAL v2」段同源）', '', '```');
Object.keys(PAL).forEach((k) => md.push(k + ' ' + PAL[k].join(',')));
md.push('```', '');
fs.writeFileSync(path.join(HERE, 'palette.md'), md.join('\n'), 'utf8');

console.log('ok: maps-1x.txt(' + files.f1.length + ' 行) · maps-2x.txt(' + files.f2.length + ' 行) · maps-glider-2x.txt(' + files.fg.length + ' 行) · palette.md');
console.log('自验: 帽纹公式=原型 web() ✔ · 不重叠断言 1x ' + n1 + ' 面 / 2x ' + n2 + ' 面 ✔ · 与 maps.txt FINAL 段逐字节一致 ✔ · 整面段行数=rect 高 ✔');
