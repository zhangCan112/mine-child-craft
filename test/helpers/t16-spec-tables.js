'use strict';
/* ============================================================
   T-FOR-16 成簇野林 + 桦树 规格表共享件(测试辅助件, 非模块):
   簇清单/约束/足迹的内容坐标单源(坐标书写同 t15-spec-tables 缝:
   世界 480 = 内容 + o, o = (S-160)/2; 簇只在 480 生产档生成,
   内容坐标随档派生仅用于表书写统一)。
   消费方: test/adventure-grove-build.test.js(建场集成面主消费)。
   表权威: 主稿 R-15/§3.2/§3.7.1/§3.7.2/§5.3 + N 稿 F.1(N 簇四行,
   盐 9221~9224 规格明文) + S 稿 G.2(S 簇四行; F.5 盐表未给簇盐,
   红方按主稿 §5.3 S 段顺延定 9341~9344, 9301~9334 已占用) +
   N 稿 F.2(B-N01/B-N02 两方块三图集格, 号段 98+ 顺延) +
   主稿 E-3(旧规格表 DENS-F 后继指针)。
   票面口径: 9 簇簇清单按验收项「K 稿 K-20 巨橡是 P1, 不进本票」
   收窄为 8 簇建场; K-20 排除锚在册防扩票(K20_DEFERRED)。
   ============================================================ */

/* 簇清单 18 行(内容坐标; N 簇心 z 为负 = K 矩形北界外)。quota 键:
   oak=SceneKit.tree 橡 / birch=SceneKit.tree ids 桦(98/99) /
   pine=SceneKit.pine / giantOak=巨橡(2x2 干三层冠+螺旋台阶+冠顶平台) /
   giantBirch=巨橡几何换桦皮 / giantPine=巨松(2x2 干三层锥冠, 无台阶) /
   deadwood=枯木(原木柱 3~5 高无冠, 不入再生白名单, 仅 S 簇)
    〔改造 D1 §2.3〕8 行 → 18 行: K 两翼与内部 +10 簇(part 'K' 两道门 / S 侧 3 簇 /
    r ≤7 无巨树小簇), 与 js/adventure-core.js ADV_GROVES 逐行同序; hasGiant/anchorExpect
    = 小簇跳过巨树与盘内干锚数的消费端口径。 */
const GROVES = [
  {id: 'G-N1', part: 'N', cx: 24, cz: -62, r: 13, salt: 9221,
    quota: {birch: 31, giantBirch: 1}, note: '白桦林: 守林人小屋屋后'},
  {id: 'G-N2', part: 'N', cx: 96, cz: -94, r: 12, salt: 9222,
    quota: {pine: 31, giantPine: 1}, note: '纯黑松: 垭口以东、猎人崖以北'},
  {id: 'G-N3', part: 'N', cx: 106, cz: -24, r: 12, salt: 9223,
    quota: {birch: 16, pine: 15, giantOak: 1}, note: '混交: 外环东北段的林间道'},
  {id: 'G-N4', part: 'N', cx: 216, cz: -26, r: 12, salt: 9224,
    quota: {oak: 31, giantOak: 1}, note: '橡林: 镇郊田野西缘'},
  {id: 'G-S1', part: 'S', cx: 102, cz: 146, r: 14, salt: 9341,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 南池支径 x=258 中心线 2 格 keep-out; 不进 S-12 场地(z>=336 以南不种)'},
  {id: 'G-S2', part: 'S', cx: -48, cz: 118, r: 14, salt: 9342,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 不进 S-06 河床(z<=253 不种); 离 S-04 足印 >=8 格'},
  {id: 'G-S3', part: 'S', cx: 178, cz: 202, r: 13, salt: 9343,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 不进 S-07 前庭(x>=352 不种); 离 S-08 泻湖足印 >=6 格'},
  {id: 'G-S4', part: 'S', cx: -8, cz: 256, r: 10, salt: 9344,
    quota: {oak: 25, deadwood: 6, giantOak: 1},
    note: '避让: 不进南屏障(z>=430 不种); 离 S-03 梯田足印 >=8 格'},
  /* 〔改造 D1 §2.3〕K 两翼与内部新增 10 簇: part 'K' 两道门(路床 band 0 / 落点安全区);
     r ≤7 小簇 quota 无 giant*(跳过巨树选址); 盐 9231~9234 / 9345~9347 / 9121~9123 */
  {id: 'G-N5', part: 'K', cx: 180, cz: 26, r: 12, salt: 9231,
    quota: {oak: 20, birch: 11, giantOak: 1}, note: '橡 + 桦: 外环东段以东, 与 L1 松岭隔路相望'},
  {id: 'G-N6', part: 'K', cx: -20, cz: 20, r: 10, salt: 9232,
    quota: {birch: 15, pine: 16, giantBirch: 1}, note: '桦 + 松: 外环西北段东侧, 与 L2 桦台相邻'},
  {id: 'G-W1', part: 'K', cx: -94, cz: 24, r: 10, salt: 9233,
    quota: {oak: 31, giantOak: 1}, note: '橡: 西野 R3 的西林墙'},
  {id: 'G-W2', part: 'K', cx: -66, cz: 30, r: 12, salt: 9234,
    quota: {birch: 31, giantBirch: 1}, note: '白桦: 西野 R2/R3 交界, 林间道两侧'},
  {id: 'G-S5', part: 'S', cx: 176, cz: 134, r: 11, salt: 9345,
    quota: {oak: 25, deadwood: 6, giantOak: 1}, note: '橡 + 枯木: 外环东南段以东'},
  {id: 'G-S6', part: 'S', cx: 90, cz: 214, r: 11, salt: 9346,
    quota: {oak: 25, deadwood: 6, giantOak: 1}, note: '橡 + 枯木: 外环南段以南, 石圈以西'},
  {id: 'G-S7', part: 'S', cx: 30, cz: 172, r: 10, salt: 9347,
    quota: {oak: 18, birch: 13, giantOak: 1}, note: '橡 + 桦: 外环西南段以北, 旱梯田以北'},
  {id: 'G-K1', part: 'K', cx: 12, cz: 26, r: 7, salt: 9121,
    quota: {oak: 12, birch: 8}, note: 'R1 小簇(无巨树): 铁坑西北, 湖与北径之间的第一片林子'},
  {id: 'G-K2', part: 'K', cx: 132, cz: 90, r: 6, salt: 9122,
    quota: {oak: 9, birch: 5}, note: 'R1 小簇(无巨树): 望塔与石阵之间'},
  {id: 'G-K4', part: 'K', cx: 8, cz: 124, r: 6, salt: 9123,
    quota: {oak: 14}, note: 'R1 小簇(无巨树): 老屋基以南'},
];

/* N 簇约束(N 稿 F.1: 四簇都在 K 北界以北(G-N3 南缘 z=148)、离岭 >=12、
   离三处落点走廊 >=40; 岭线 z=40 引 N 稿 J.4 自核同款数字, 480 世界坐标。
   「离落点走廊 >=40」红方裁决取簇心读法: 心到走廊矩形欧氏 >=40 —
   盘缘读法下 G-N2 只有 30.7 与 N 稿 J.4「4 簇逐一核过 ✓」矛盾, 唯
   簇心读法(G-N2 = 42.7)自洽; 伴随牙 = 心到三门锚 >= 9+40 */
const N_LIMITS = {
  kNorthBorderZ: 148, /* 盘南缘 <= 148(世界 480) */
  ridgeZ: 40, /* 北岭脊线(世界 480, N 稿 J.4 自核口径) */
  minRidgeDist: 12, /* 盘北缘 >= ridgeZ + 12 = 52 */
  minLandingDist: 40, /* 簇心到三落点走廊矩形 >= 40(簇心读法, N 稿 G.6) */
  gateMinDist: 49, /* 簇心到三门锚 >= ADV_LANDSAFE_R(9) + 40 */
  /* 落点走廊矩形(N 稿 G.6 落点安全圈行, 世界 480) */
  landingCorridors: [
    [214, 25, 222, 40], /* 北 */
    [33, 226, 48, 234], /* 西 */
    [432, 229, 447, 236], /* 东 */
  ],
};

/* S 簇约束(S 稿 G.2 + B.0 足迹; 世界坐标, 足迹矩形给内容坐标包络) */
const S_KEEPOUT = {
  s12SouthZ: 336, /* G-S1: z>=336 不种 */
  s06BedZ: 253, /* G-S2: z<=253 不种 */
  s07CourtX: 352, /* G-S3: x>=352 不种 */
  southBarrierZ: 430, /* G-S4: z>=430 不种 */
  /* S-04 药圃足迹(世界 [84,100]x[310,326], B.0) 内容包络 [x1,z1,x2,z2] */
  s04Footprint: [-76, 150, -60, 166],
  /* S-03 旱梯田足迹(世界 [164,194]x[354,381], B.0 南移后) 内容包络 */
  s03Footprint: [4, 194, 34, 221],
  /* S-08 沉船湾泻湖足印包络: 泻湖椭圆(心世界 (352,312) 半轴 11x7)+
     沉船 [347,357]x[313,326](B.8) => 世界 [341,363]x[305,326] 内容包络 */
  s08Lagoon: [181, 145, 203, 166],
  /* 南径中轴列 keep-out 2 格(世界: 列 x 216..217, 段 z 320..447, G.1) */
  southPathCols: [216, 217, 320, 447],
  /* 南池支径 x=258 中心线 2 格 keep-out(G-S1 专条, G.2) */
  g1PathColX: 258,
  /* 外环 S 段折线 keep-out 2 格(世界坐标顶点序, G.1) */
  outerRingS: [[341, 240], [300, 332], [217, 362], [134, 332], [102, 240]],
};

/* K-20 排除锚(内容: 世界 (184,298); P1 归 T-FOR-24, 本票不建不扩) */
const K20_DEFERRED = {cx: 24, cz: 138};

/* 〔改造 D1〕S 稿 G.2 足印距离三约束(S-03/S-04 >=8, S-08 >=6)的原四簇专条 */
const S_ORIGIN4 = ['G-S1', 'G-S2', 'G-S3', 'G-S4'];

/* 〔改造 D1 §2.3〕新增 10 簇簇心所在环带(advForestRing, d = 到小屋心 (221,241)):
   小簇与 G-S7 在 R1, 多数在 R2, G-W1 在 R3a(规格「西野 R3」); 无 R3b 簇 */
const RINGS = {
  'G-N5': 'R2', 'G-N6': 'R2', 'G-W1': 'R3a', 'G-W2': 'R2',
  'G-S5': 'R2', 'G-S6': 'R2', 'G-S7': 'R1',
  'G-K1': 'R1', 'G-K2': 'R1', 'G-K4': 'R1',
};

/* 每簇普通树+巨树棵数合计(规格 FR-GROVE-TREES ~=32 含 1 棵巨树) */
function quotaTotal(q) {
  return Object.keys(q).reduce((s, k) => s + q[k], 0);
}

/* 〔改造 D1 §2.3〕quota 是否含巨树键(giantOak/giantBirch/giantPine): r ≤7 小簇
   quota 无 giant* → 建场跳过巨树选址, 全部配额按普通树铺(14~20 棵) */
function hasGiant(q) {
  return Object.keys(q).some((k) => k.indexOf('giant') === 0);
}

/* 〔改造 D1〕盘内干锚数期望(trunkAnchors 口径: 每段连续干列一段一锚): 巨树 2x2 贡献
   5 锚(col1 全高 + col2 基段 + col2 顶格 + col3 + col4, 巨树吃 4 棵普通树配额),
   故有巨树簇 = (quotaTotal − 4) + 5 = quotaTotal; 无巨树小簇 = quotaTotal */
function anchorExpect(q) {
  return quotaTotal(q);
}

/* 申报足迹矩形(世界坐标, 随档 o 派生): 每簇盘包络 r+2(树冠 rad2 出盘缘);
   y 统一 [20,42](高度场 +3 与巨树冠顶 37 内) */
function footprintRects(o) {
  const rects = [];
  for (const g of GROVES) {
    rects.push([g.cx - g.r - 2 + o.x, g.cx + g.r + 2 + o.x,
      g.cz - g.r - 2 + o.z, g.cz + g.r + 2 + o.z]);
  }
  return rects;
}

function inRects(rects, x, y, z) {
  if (y < 20 || y > 42) return false;
  for (const [x1, x2, z1, z2] of rects) {
    if (x >= x1 && x <= x2 && z >= z1 && z <= z2) return true;
  }
  return false;
}

/* 点到矩形包络 [x1,z1,x2,z2] 的欧氏距离(0 = 在内) */
function distToRect(rect, x, z) {
  const [x1, z1, x2, z2] = rect;
  const dx = Math.max(x1 - x, 0, x - x2);
  const dz = Math.max(z1 - z, 0, z - z2);
  return Math.hypot(dx, dz);
}

/* 点到折线的欧氏距离(逐段投影截断) */
function distToPolyline(pts, x, z) {
  let m = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const l2 = (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
    let t = l2 === 0 ? 0 : ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + (bx - ax) * t;
    const pz = az + (bz - az) * t;
    m = Math.min(m, Math.hypot(x - px, z - pz));
  }
  return m;
}

/* 点到列段([x1,x2]x[z1,z2] 列带)的欧氏距离 */
function distToColBand(band, x, z) {
  const dx = Math.max(band[0] - x, 0, x - band[1]);
  const dz = Math.max(band[2] - z, 0, z - band[3]);
  return Math.hypot(dx, dz);
}

module.exports = {GROVES, N_LIMITS, S_KEEPOUT, K20_DEFERRED, S_ORIGIN4, RINGS,
  quotaTotal, hasGiant, anchorExpect, footprintRects, inRects, distToRect, distToPolyline, distToColBand};
