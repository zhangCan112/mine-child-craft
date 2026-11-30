'use strict';
/* ============================================================
   冒险·核心分区建场 (AdventureK, 术语见 GLOSSARY.md) — 应用层·建场件
   ------------------------------------------------------------
   K 分区建场件仓的单一入口, 只接 K 分区「新件」(K 稿 B 节各件);
   **存量件的原地升级留在 adventure-core 原函数**(望塔/广场/农田等不动窝)
   ——advBuildK 只接新件, 这是模块边界的钉死语义。建场总装按 U 稿
   B.13/impl-plan §A.5 序位调用。本票(T-FOR-17)实体化首件 K-04 黑巢地上
   前庭(K 稿 B.4): 翻倒灯柱 x3/浅弹坑 x4/苔石斑(中环环带+家的边界带)/
   白羊毛茧 x2——「越靠近丘, 灯越不可能点着」的家的边界叙事。装载位
   紧随 adventure-dims-core 之后(index.html 相对序, 分区四件最后一件)。
   interface: advBuildK()(K 分区新件建场总入口)
   依赖(均经全局名, 调用期解析): ADV_GROUND/ADV_O/advContentRand/
     advShiftAll(adventure-core 装载期常量与坐标表派生器, 装载序在其后;
     内容表 160 基准字面量装载期平移, maps-core 同款; 裸装载语境缺
     adventure-core 时恒等回落 = 内容书写值, junction-registry 同款缝) ·
     getBlock/setBlockRaw(voxel 引擎缝; 裸域调用零引擎件时在册退化缝
     直返零副作用)。交界几何只经 adventure-junction-registry 锚点表
     (本票零交界件)。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-k-core.test.js)
   设计出处: docs/design/world-forest-redesign-spec.md §3.1.3/§10.7 #22 ·
     .scratch/world-forest-redesign/ui-design/10-core.md B.4(K 稿逐格坐标,
     内容坐标 = 480 世界系 − 160, 160² 恒 0)/G.1/J.2
   ============================================================ */

/* 装载期平移缝(junction-registry 同款): advShiftAll 调用期解析(经典 script
   全局名); 缺席(裸装载)恒等回落并克隆行对象(与 advShiftAll 同返新对象
   语义)。逐字段点名硬要求(adventure-core 头注: 表里混非坐标值绝不全扫)。 */
function advKShift(list, xFields, zFields) {
  if (typeof advShiftAll !== 'function') {
    return list.map((r) => Object.assign({}, r));
  }
  return advShiftAll(list, xFields, zFields);
}

/* ---------- K-04 前庭件内容表(160 基准字面量, K 稿 B.4 逐格申报) ----------
   y 口径: 地表件 y=ADV_GROUND+1(=25), 茧顶叶 y=ADV_GROUND+2(=26), 苔石嵌平
   y=ADV_GROUND(=24), 弹坑表面格写 0(露 y23 泥土)。方块 id: 4 圆石/14 苔石/
   5 原木/7 树叶/52 白羊毛(B_WOOL)/97 木栅栏(B_FENCE_PLANKS)——与 F1 契约
   同一口径。建场零 Math.random: 苔石斑散列盐 9110/9111(K 91xx 段专用)。 */
const K4_LAMPS_RAW = [ /* 翻倒灯柱 x3: 柱基 1 格立着 + 东邻格 1 格圆石横躺 */
  {x: 33, z: 83}, /* 家的边界第一根(480 193,243) */
  {x: 21, z: 78}, /* 中环(480 181,238) */
  {x: 33, z: 74}, /* 中环(480 193,234) */
];
const K4_CRATERS_RAW = [ /* 浅弹坑 x4 组内格(每组 3~5 格, 组序 = K 稿申报序) */
  {x: 32, z: 68}, {x: 33, z: 68}, {x: 32, z: 67}, /* (480 192,228) */
  {x: 30, z: 81}, {x: 29, z: 81}, {x: 30, z: 82}, {x: 31, z: 81}, /* (480 190,241) */
  {x: 20, z: 81}, {x: 19, z: 81}, {x: 20, z: 82}, /* (480 180,241) */
  {x: 19, z: 68}, {x: 19, z: 67}, {x: 20, z: 68}, /* (480 179,228) */
];
const K4_COCOONS_RAW = [ /* 白羊毛茧 x2: 羊毛+旁横躺原木+顶上一格树叶+邻格木栅栏 */
  {woolX: 31, woolZ: 69, logX: 32, logZ: 69, leafX: 31, leafZ: 69,
    fenceX: 31, fenceZ: 70}, /* 茧A(480 191,229) */
  {woolX: 32, woolZ: 77, logX: 33, logZ: 77, leafX: 32, leafZ: 77,
    fenceX: 32, fenceZ: 78}, /* 茧B(480 192,237) */
];
const K4_LAMPS = advKShift(K4_LAMPS_RAW, ['x'], ['z']);
const K4_CRATERS = advKShift(K4_CRATERS_RAW, ['x'], ['z']);
const K4_COCOONS = advKShift(K4_COCOONS_RAW,
    ['woolX', 'logX', 'leafX', 'fenceX'], ['woolZ', 'logZ', 'leafZ', 'fenceZ']);
/* 申报地面件格(内容坐标, 苔石斑守卫专用, 不平移): 6 灯柱格 + 13 弹坑格 +
   6 茧地面格(茧叶在 y26 不入地面集), 由申报表派生(单一权威不抄第二份) */
const K4_GROUND_CELLS = [];
for (const l of K4_LAMPS_RAW) K4_GROUND_CELLS.push({x: l.x, z: l.z}, {x: l.x + 1, z: l.z});
for (const c of K4_CRATERS_RAW) K4_GROUND_CELLS.push({x: c.x, z: c.z});
for (const c of K4_COCOONS_RAW) {
  K4_GROUND_CELLS.push({x: c.woolX, z: c.woolZ},
      {x: c.logX, z: c.logZ}, {x: c.fenceX, z: c.fenceZ});
}
/* 苔石斑守卫参数(K 稿 B.4): 中环环带 = 丘心 (26,72) 5<dist<=8 候选按盐 9110
   p<0.18 落(恰 13 格); 家的边界带 = 内容 x[33,36] x z[73,83] 候选按列取盐
   9111 最小 n 格(n: x33=3 x34=2 x35=2 x36=1, 共 7 格, 取用率 100/67/40/9%
   即「由疏到密」); 涌出台阶走廊带 x[24,28]xz[76,80] 避开 */
const K4_MOSS_CENTER = {x: 26, z: 72};
const K4_MOSS_RING = {lo: 5, hi: 8};
const K4_CORRIDOR = {x1: 24, x2: 28, z1: 76, z2: 80};
const K4_SALT_RING = 9110;
const K4_SALT_STRIP = 9111;
const K4_MOSS_P = 0.18;
const K4_STRIP_COLS = [{x: 33, n: 3}, {x: 34, n: 2}, {x: 35, n: 2}, {x: 36, n: 1}];
const K4_STRIP_Z = {lo: 73, hi: 83};
/* 申报足迹(唯矩形, 内容坐标): 苔石斑扫描域 = 差分比对上界(建场①: 新旧差异
   格 ⊆ 本矩形; 扫描域限死在矩形内, 矩形外零写块) */
const K4_FOOT = {x1: 18, x2: 36, z1: 64, z2: 84};

/* ---------- 苔石斑守卫(内容坐标判据, 世界坐标读数) ---------- */

/* halo 守卫: 候选格避申报地面件格 ±1(切比雪夫距)——苔石不与前庭件贴脸 */
function advK4InHalo(cx, cz) {
  for (const g of K4_GROUND_CELLS) {
    if (Math.abs(cx - g.x) <= 1 && Math.abs(cz - g.z) <= 1) return true;
  }
  return false;
}

/* 表面守卫: 表面 (·,24,·) 属 {草 1, 泥 2} 且顶上无物(嵌平地面观感;
   铺装/沙岸/水面/丘体/已有件天然排除, 只读零写副作用) */
function advK4FaceOk(wx, wz) {
  const face = getBlock(wx, ADV_GROUND, wz);
  return (face === 1 || face === 2) && getBlock(wx, ADV_GROUND + 1, wz) === 0;
}

/* 草丛投影守卫(顶上无物以建成终态计): 苔石建场序在草丛散布(advScatterTufts)
   之前, 候选格若按草丛判据会落草丛(老路盐 9101 p>=0.955 + 草皮表面), 苔石
   让位不夺草丛位——判据与 advScatterTufts 老路联动(改草丛密度须同步本守卫)。
   前庭矩形全在带/核路由(西带深 32: 内容 x<32 带内, x>=32 核内, 无新区格),
   草丛巢 3 格守卫被环带 d>5/带列 x>=33 几何蕴含, 故老路单盐判据在此精确 */
function advK4TuftShadowed(wx, wz) {
  return advContentRand(wx, wz, 9101) >= 0.955 &&
      getBlock(wx, ADV_GROUND, wz) === 1;
}

/* 苔石斑(K 稿 B.4): 中环环带盐 9110 p<0.18 + 家的边界带盐 9111 按列 top-n;
   掷点走 advContentRand(减 o 还原内容坐标, 散列档位无关, 160²/480² 同格同判
   → 20 格随 o 平移等数); 扫描域 = 申报足迹矩形, 零 Math.random */
function advK4Moss() {
  for (let wx = ADV_O.x + K4_FOOT.x1; wx <= ADV_O.x + K4_FOOT.x2; wx++) {
    for (let wz = ADV_O.z + K4_FOOT.z1; wz <= ADV_O.z + K4_FOOT.z2; wz++) {
      const cx = wx - ADV_O.x;
      const cz = wz - ADV_O.z;
      const d = Math.hypot(cx - K4_MOSS_CENTER.x, cz - K4_MOSS_CENTER.z);
      if (d <= K4_MOSS_RING.lo || d > K4_MOSS_RING.hi) continue; /* 环带 5<d<=8 */
      if (cx >= K4_CORRIDOR.x1 && cx <= K4_CORRIDOR.x2 &&
          cz >= K4_CORRIDOR.z1 && cz <= K4_CORRIDOR.z2) continue; /* 涌出台阶走廊带 */
      if (advK4InHalo(cx, cz) || !advK4FaceOk(wx, wz)) continue;
      if (advK4TuftShadowed(wx, wz)) continue; /* 草丛位让位(终态顶上无物口径) */
      if (advContentRand(wx, wz, K4_SALT_RING) < K4_MOSS_P) {
        setBlockRaw(wx, ADV_GROUND, wz, 14); /* 苔石嵌平地面 */
      }
    }
  }
  for (const col of K4_STRIP_COLS) {
    const cands = [];
    for (let cz = K4_STRIP_Z.lo; cz <= K4_STRIP_Z.hi; cz++) {
      if (advK4InHalo(col.x, cz) ||
          !advK4FaceOk(ADV_O.x + col.x, ADV_O.z + cz)) continue;
      if (advK4TuftShadowed(ADV_O.x + col.x, ADV_O.z + cz)) continue;
      cands.push({z: cz, r: advContentRand(ADV_O.x + col.x, ADV_O.z + cz, K4_SALT_STRIP)});
    }
    cands.sort((a, b) => a.r - b.r); /* 按列取散列值最小的 n 格(由疏到密) */
    for (let i = 0; i < col.n && i < cands.length; i++) {
      setBlockRaw(ADV_O.x + col.x, ADV_GROUND, ADV_O.z + cands[i].z, 14);
    }
  }
}

function advBuildK() {/* K 分区新件建场总入口(存量件原地升级留 adventure-core
    原函数); 本票实体 K-04 黑巢地上前庭(K 稿 B.4), 后续 K 新件随 K 线票入列 */
  if (typeof setBlockRaw !== 'function') return; /* 裸域退化缝(k-core 同名单测
      无引擎件直调: 零读写零副作用零返回; 现网装载链 voxel.js 必在场不触本缝) */
  /* ① 翻倒灯柱 x3: 圆石柱基立着 + 东邻格圆石横躺(地表上一层) */
  for (const l of K4_LAMPS) {
    setBlockRaw(l.x, ADV_GROUND + 1, l.z, 4);
    setBlockRaw(l.x + 1, ADV_GROUND + 1, l.z, 4);
  }
  /* ② 浅弹坑 x4: 表面格写 0 去草, 露 y23 泥土(1 深, 可走进走出) */
  for (const c of K4_CRATERS) setBlockRaw(c.x, ADV_GROUND, c.z, 0);
  /* ③ 白羊毛茧 x2: 羊毛 52 + 旁横躺原木 5 + 顶上一格树叶 7(菱形 2 格内有那段
     原木, 进场真清扫器不移除) + 邻格木栅栏 97 */
  for (const c of K4_COCOONS) {
    setBlockRaw(c.woolX, ADV_GROUND + 1, c.woolZ, 52);
    setBlockRaw(c.logX, ADV_GROUND + 1, c.logZ, 5);
    setBlockRaw(c.leafX, ADV_GROUND + 2, c.leafZ, 7);
    setBlockRaw(c.fenceX, ADV_GROUND + 1, c.fenceZ, 97);
  }
  advK4Moss(); /* ④ 苔石斑(中环环带 13 + 家的边界带 7) */
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advBuildK};
}
