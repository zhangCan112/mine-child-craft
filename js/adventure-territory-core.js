'use strict';
/* ============================================================
   地盘标记核心 (AdventureTerritoryCore) — 应用层·纯核心
   ------------------------------------------------------------
   巢的地盘标记环的纯决策单源: 巢类 → 环带半径三段与各环地面料覆盖率(D3 稿 §5.1
   环带半径 · §5.0-3 覆盖率硬指标), 一米件位表(K 五处, 丘心相对偏移, §5.2 格级清单)。
   机制不携建场: 环带判据/覆盖率门/件位表全纯函数, 掷点走调用期解析的 advContentRand
   (内容坐标散列, 零 Math.random), 建场消费在 adventure-k-core(K-04/K-09 现建, K-10/
   K-11/K-19 随 P1 建场票)与各分区 build。
   interface: ADV_TERR_KINDS(巢类四行: rings=[内环外缘,中环外缘,外环外缘] 自丘心量 +
     cover=各环地面料掷点概率) · ADV_TERR_KIND_K(K 四行下标 → 巢类, 行键 schema 锁死故
     巢类不进行) · advTerrKindOf(nest, idx)→巢类 · advTerrRing(r, kind)→0 内/1 中/2 外/
     -1 环外 · advTerrHit(x, z, nest, salt, idx)→bool(覆盖率门: 环内且散列 < 该环概率) ·
     ADV_TERR_SALTS(K 五处地盘标记盐, D3 §5.2: 9140~9144) · ADV_TERR_PIECES(K 五处一米件
     位表 {nest: 下标, at: [dx,dz], kind}) · advTerrPieces(idx)→[件]
   依赖(均经全局名, 调用期解析): advContentRand(adventure-core 装载期函数, 本模块装载序
     在其之后或之前皆可, 函数体内才许引用)。index.html 加载序: adventure-core 之后、
     adventure-k-core 之前(k-core 经 typeof 守卫消费)。
   可测性: 零 THREE·零 DOM·有单测(test/adventure-territory-core.test.js)
   设计出处: docs/design/world-forest-redesign-rework-spec-mobs.md §5.0~§5.2
   ============================================================ */

/* ---------- 巢类四行(§5.1 环带半径; 覆盖率 = §5.0-3 硬指标「内 ≥35% → 中 ≥18% → 外 ≥6%」
   作各环掷点概率: 普通 r 4~8(内 ≤4 · 中 4~6 · 外 6~8) · 精英 r 4~10(内 ≤4 · 中 4~7 ·
   外 7~10) · 黑巢 r 5~12(内 = 丘裙 ≤5 不铺 · 中 5~8 · 外 8~12) · 区域之主前庭 r 12~16。
   rings = [内环外缘, 中环外缘, 外环外缘]; cover 与三环一一对应。
   lord 行口径: 稿面只给「前庭 r 12~16」两端(内缘 12 / 外缘 16), 三环中缘未定——14 为区间中点占位
   (与普通/精英「中缘 = 跨度之半」同式), 内环 ≤12 = 前庭本身不铺(同黑巢丘裙读法, cover 0);
   区域之主巢随 P1 建场票定稿, 本票零消费(ADV_NESTS 现无 lord 行), 回执 Q 项申报。 ---------- */
const ADV_TERR_KINDS = {
  normal: {rings: [4, 6, 8], cover: [0.35, 0.18, 0.06]},
  elite: {rings: [4, 7, 10], cover: [0.35, 0.18, 0.06]},
  den: {rings: [5, 8, 12], cover: [0, 0.18, 0.06]},
  lord: {rings: [12, 14, 16], cover: [0, 0.18, 0.06]},
};

/* K 四行下标 → 巢类(ADV_NESTS 行键 schema 锁死, 巢类不进行; §2.2 逐巢表等级列):
   [0] K-09 僵尸一家的地窖(普通) · [1] K-10 蛛巢(精英) · [2] K-11 苦力怕窝(精英) ·
   [3] K-04 黑巢(den)。其余行(矿场守卫 custom / N·S 巢)按行旗标派生: den → 黑巢,
   lord → 区域之主(前庭环 12~16), 缺省普通 */
const ADV_TERR_KIND_K = {0: 'normal', 1: 'elite', 2: 'elite', 3: 'den'};

/* K 五处地盘标记盐(§5.2 「每巢标记清单与盐」: 9140~9154 与既有 9110/9111/9120~9123/9130
   不撞; K-04 旧址 9110/9111 条带盐退役, K-19 丘盐 9130 不动只加标记盐) */
const ADV_TERR_SALTS = {3: 9140, 0: 9141, 1: 9142, 2: 9143, k19: 9144};

/* 一米件位表(§5.2 格级清单, 丘心相对偏移 [dx,dz]; ★ = D3 新增件; kind 取值:
   lamp 翻倒灯柱 · crater 浅弹坑 · cocoon 茧 · sign 路标石 · waystone 家向石 ·
   flag 旗标 · fence 翻倒栅栏 · farmland 荒废耕地 · bush 枯灌木 · fire 院外冷篝火 ·
   deadlamp 灭灯柱)。K-04 全表与 K-09 480 院布局全表由 k-core 现建(位表此处是件数对账锚,
   建场写法以 k-core K4_LAYOUT_480 / K9_LAYOUT_480 为准, k-core 测试交叉核对); K-10 /
   K-11 / K-19 随 P1 建场票按本表出(§10.1 #5)。 */
const ADV_TERR_PIECES = [
  /* K-04 黑巢 (66,262): 件数对账锚(§1.4: 翻倒灯柱 2 · 弹坑 4 · 茧 2 · 路标石 2 · 家向石 3 · 灭灯柱 1) */
  {nest: 3, at: [-5, 6], kind: 'lamp'}, {nest: 3, at: [7, 2], kind: 'lamp'},
  {nest: 3, at: [6, -4], kind: 'crater'}, {nest: 3, at: [4, 9], kind: 'crater'},
  {nest: 3, at: [-6, 9], kind: 'crater'}, {nest: 3, at: [-7, -4], kind: 'crater'},
  {nest: 3, at: [5, -3], kind: 'cocoon'}, {nest: 3, at: [6, 5], kind: 'cocoon'},
  {nest: 3, at: [0, -22], kind: 'sign'}, {nest: 3, at: [10, 0], kind: 'sign'},
  {nest: 3, at: [2, -22], kind: 'waystone'}, {nest: 3, at: [-10, -4], kind: 'waystone'},
  {nest: 3, at: [12, -6], kind: 'waystone'}, {nest: 3, at: [-8, -8], kind: 'deadlamp'},
  /* K-09 (304,206) 480 院布局(D3-impl-2 裁定方案 C 西南朝向, 读序机位 = 环 9 东路口 (279,222); k-core 现建):
     ★ 翻倒灯柱 (297,209) · 翻倒栅栏 ×3 (299,206)(301,211)(305,212) · 院外冷篝火 (306,209) ·
     荒废耕地 2×2 (306~307,212~213) · 后坡口路标石 (303,192) · ★ 路边路标石 (282,214) */
  {nest: 0, at: [-7, 3], kind: 'lamp'},
  {nest: 0, at: [-5, 0], kind: 'fence'}, {nest: 0, at: [-3, 5], kind: 'fence'}, {nest: 0, at: [1, 6], kind: 'fence'},
  {nest: 0, at: [2, 3], kind: 'fire'},
  {nest: 0, at: [2, 6], kind: 'farmland'}, {nest: 0, at: [3, 6], kind: 'farmland'},
  {nest: 0, at: [2, 7], kind: 'farmland'}, {nest: 0, at: [3, 7], kind: 'farmland'},
  {nest: 0, at: [-1, -14], kind: 'sign'}, {nest: 0, at: [-22, 8], kind: 'sign'},
  /* K-10 蛛巢 (288,158): 附录一 D.2 配方按 Δ(+32,-38) 平移 + ★ 路边路标石 (305,156)(P1) */
  {nest: 1, at: [-4, -4], kind: 'flag'}, {nest: 1, at: [-6, 0], kind: 'cocoon'},
  {nest: 1, at: [6, 1], kind: 'cocoon'}, {nest: 1, at: [-1, 6], kind: 'cocoon'},
  {nest: 1, at: [-5, 4], kind: 'fire'}, {nest: 1, at: [17, -2], kind: 'sign'},
  /* K-11 苦力怕窝 (168,160): 附录一 D.3 配方按 Δ(-12,-16) 平移 + ★ 环缘翻倒灯柱 (176,172)
     + ★ 节点路标石 (191,204)(P1; 节点件归 I-2 铁坑节点, 相对 K-11 丘心 (23,44)) */
  {nest: 2, at: [4, -4], kind: 'flag'}, {nest: 2, at: [-5, 3], kind: 'crater'},
  {nest: 2, at: [6, 1], kind: 'crater'}, {nest: 2, at: [-3, -4], kind: 'crater'},
  {nest: 2, at: [-4, -2], kind: 'fence'}, {nest: 2, at: [5, 3], kind: 'fence'},
  {nest: 2, at: [3, 5], kind: 'fence'}, {nest: 2, at: [-5, -5], kind: 'fire'},
  {nest: 2, at: [8, 12], kind: 'lamp'}, {nest: 2, at: [23, 44], kind: 'sign'},
  /* K-19 荒废的看守屋 (311,284): 附录一 D.4 原样(院外冷篝火 (309,277) · 后坡口路标石 (313,272)), 本票不建 */
  {nest: 'k19', at: [-2, -7], kind: 'fire'}, {nest: 'k19', at: [2, -12], kind: 'sign'},
];

function advTerrKindOf(nest, idx) {/* 巢位行 → 巢类: K 四行按下标表; 其余按行旗标(den→黑巢 · lord→区域之主前庭环),
    缺省普通 */
  if (idx != null && ADV_TERR_KIND_K[idx] !== undefined) return ADV_TERR_KIND_K[idx];
  if (nest && nest.den) return 'den';
  if (nest && nest.lord) return 'lord';
  return 'normal';
}

function advTerrRing(r, kind) {/* 距丘心 r → 环号: 0 内(r≤rings[0]) · 1 中 · 2 外(含外缘) · -1 环外 */
  const rr = (ADV_TERR_KINDS[kind] || ADV_TERR_KINDS.normal).rings;
  if (r <= rr[0]) return 0;
  if (r <= rr[1]) return 1;
  if (r <= rr[2]) return 2;
  return -1;
}

function advTerrHit(x, z, nest, salt, idx) {/* 覆盖率门(纯函数): (x,z) 在 nest 的地盘环内且内容散列
    < 该环地面料概率 → true; 环外/内环概率 0(黑巢丘裙)恒 false。散列吃世界坐标经 advContentRand
    减 o 还原内容坐标(档位无关), 零 Math.random; 消费方另做表面守卫(草/泥 + 顶上无物) */
  const kind = advTerrKindOf(nest, idx);
  const ring = advTerrRing(Math.hypot(x - nest.x, z - nest.z), kind);
  if (ring < 0) return false;
  const p = ADV_TERR_KINDS[kind].cover[ring];
  return p > 0 && advContentRand(x, z, salt) < p;
}

function advTerrPieces(idx) {/* 一米件位表取件: 下标(K 四行)或 'k19' → 该巢的件清单(新数组) */
  return ADV_TERR_PIECES.filter((p) => p.nest === idx).map((p) => ({dx: p.at[0], dz: p.at[1], kind: p.kind}));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_TERR_KINDS, ADV_TERR_KIND_K, ADV_TERR_SALTS, ADV_TERR_PIECES,
    advTerrKindOf, advTerrRing, advTerrHit, advTerrPieces};
}
