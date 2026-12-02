'use strict';
/* ============================================================
   冒险·核心分区建场 (AdventureK, 术语见 GLOSSARY.md) — 应用层·建场件
   ------------------------------------------------------------
   K 分区建场件仓的单一入口, 只接 K 分区「新件」(K 稿 B 节各件);
   **存量件的原地升级留在 adventure-core 原函数**(望塔/广场/农田等不动窝)
   ——advBuildK 只接新件, 这是模块边界的钉死语义。建场总装按 U 稿
   B.13/impl-plan §A.5 序位调用(石阵后北/南分区前)。两票实体化共存:
   T-FOR-17 首件 K-04 黑巢地上前庭(K 稿 B.4 地表段: 翻倒灯柱/浅弹坑/
   苔石斑中环+家的边界带/白羊毛茧), T-FOR-18 K-09 近巢地窖(K 稿 D.1
   地下段: 掏腔+巢心件+地表读法+地盘标记环), 后续 K 新件(K-10/K-11/
   K-19)随 K 线建场票逐件入列。
   坐标口径: 各段各按其票口径——K-04 段内容表 160 基准字面量经 advKShift
   装载期平移(裸装载恒等回落缝; 开发档冻结), 生产档 480 改走 K4_LAYOUT_480 丘心相对偏移表(改造 D3 §10.1 #3, 随地表写); K-09/T13/T14 段书写值一律 K 稿内容坐标,
   写块前经 ADV_O 平移(160² o={0,0} 恒等书写值, 480² o={160,160} 生效; K-09 另加 advNestReloc(0) 迁位增量, 改造 D3 §10.1 #2,
   生产档 480 院布局改走 K9_LAYOUT_480 丘心相对偏移表 + 随地表写, D3-impl-2 裁定方案 C 西南朝向);
   确定性掷点走 advContentRand(世界坐标减 o 还原内容坐标再掷, 两档逐值
   同构)。
   interface: advBuildK()(K 分区新件建场总入口; 现 = K-04 前庭段 +
     K-09 近巢地窖段 + T-FOR-13 家区新件段 + T-FOR-14 两坑口/山洞口/湖段
     (K-05 湖栈桥垂柳/K-06 煤坑头架/K-07 铁坑带档门/K-08 山洞口箱; 调用
     序=前庭地表段先、地窖段后、家区段再后、T14 段最后; K-09 掏腔/巢心段
      与 480 院布局 advK9Yard480 由 advBuildK09 按迁位增量分派) ·
     advBuildHomeMill()(T-FOR-13 K-03 家标风车段, 序位
     特殊: 由 advBuildWorld 在 advBuildPaths 之后调用——塔基与风车支径床
     共格须整板后写, 见其头注)
   依赖(均经全局名, 调用期解析): ADV_GROUND/ADV_O/advHeightAt/advContentRand/
     advShiftAll(adventure-core 装载期常量与坐标表派生器, 装载序在其后;
     裸装载语境缺 adventure-core 时 K-04 表恒等回落 = 内容书写值,
     junction-registry 同款缝) · advBandHitAt(T-FOR-14 铁坑/山洞口组带档门,
     adventure-core 薄判据) · advLampPost(T13/T14 灭灯柱消费,
     adventure-paths-core) · advHomeWayStone(T14 家向石全件 V 消费,
     adventure-paths-core 同上) · voxel.js 的 getBlock/setBlockRaw ·
     scene-kit.js 的 SceneKit.fill · adventure-loot-core 的 advLootRegister
     (裸域调用零引擎件时 advBuildK 退化缝直返零副作用; 现网装载链
     voxel.js 必在场不触本缝)。方块 id 一律数值字面量(4 圆石/5 原木/
     6 木板/7 树叶/14 苔石/36 煤矿/37 铁矿/41 耕地/52 白羊毛/70 巢心/
     72 小真宝箱/82 熄篝火/97 木栅栏; 宿主域无 config 具名常量, loot-build
     同款口径, 零依赖)。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-k-core.test.js +
     test/adventure-forecourt-build.test.js)
   设计出处: docs/design/world-forest-redesign-spec.md §3.1.3/§10.7 #22 ·
     .scratch/world-forest-redesign/ui-design/10-core.md B.4(K-04)/D.1(K-09)
     (K 稿逐格坐标, 内容坐标 = 480 世界系 − 160, 160² 恒 0)/G.1/J.2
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


/* ---------- 〔改造 D3 §10.1 #3〕K-04 前庭两套布局: DEV 冻结 / 480 丘心相对 ----------
   K4_LAYOUT_DEV = 上段现表原样(160 基准字面量 + advKShift), 冻结给 160/240/320, 逐字节不变;
   K4_LAYOUT_480 = D3 稿 §1.4 偏移表(丘心 = ADV_NESTS[3] 世界坐标 + 偏移; 生产档 480 黑巢已经
   ADV_NEST_RELOC480 迁西野南麓 (66,262)): 旧址同件 Δ(-120,+30) 平移(翻倒灯柱删「家的边界」那根
   → ×2 · 弹坑 ×4 · 茧 ×2)+ ★ 新件(路口路标石/家向石 · 北坡路标石/家向石 ×2/灭灯柱)+ 苔石斑
   「环带 13 + 条带 7 → 全部环带 20 格」(盐 9140, 5<d≤8 取 13 · 8<d≤12 取 7, 按散列值 top-n
   恰数, 内密外疏)。y 口径: 新址是坡地(压平圆 r9 外 ±1~3), 480 件一律随各格地表写
   (k4Top = ADV_GROUND + advHeightAt, paths-core 件同口径); r9 内恒 y24 与旧址写法等值。
   消费 paths-core 引导物件(advSignStone/advHomeWayStone/advLampPost)不收编, 与 T13/T14 段同口径。 */
const K4_LAYOUT_480 = {
  lamps: [[-5, 6], [7, 2]], /* 翻倒灯柱 ×2 (61,268)(73,264): 柱基 + 东邻横躺 */
  craters: [[6, -4], [7, -4], [6, -5], /* 弹坑 (72,258) 3 格 */
    [4, 9], [3, 9], [4, 10], [5, 9], /* (70,271) 4 格 */
    [-6, 9], [-7, 9], [-6, 10], /* (60,271) 3 格 */
    [-7, -4], [-7, -5], [-6, -4]], /* (59,258) 3 格 */
  cocoons: [{wool: [5, -3], log: [6, -3], fence: [5, -2]}, /* 茧 (71,259) */
    {wool: [6, 5], log: [7, 5], fence: [6, 6]}], /* 茧 (72,267) */
  signs: [[0, -22], [10, 0]], /* 路标石 ×2 石英顶: ★ 路口 (66,240) · 北坡 (76,262) */
  ways: [[2, -22], [-10, -4], [12, -6]], /* 家向石 ×3: ★ 路口 (68,240) · 北坡 (56,258)(78,256) */
  lampPost: [[-8, -8]], /* 灭灯柱 ×1 北坡 (58,254) */
  moss: {lo: 5, hi: 8, n: 13, lo2: 8, hi2: 12, n2: 7, salt: 9140}, /* 苔石斑 20 格 = 环带 13 + 外环 7 */
  corridor: {x1: -2, x2: 2, z1: 4, z2: 8}, /* 涌出台阶走廊带(旧址 x[24,28]×z[76,80] 同相对几何) */
};
function advK4Top(x, z) {/* 480 件地表(随高度场): 与 paths-core advPathsTop 同式 */
  return ADV_GROUND + advHeightAt(x, z);
}

function advK4Build480() {/* K-04 前庭 480 布局建场(丘心相对偏移, 随地表写) */
  const n = ADV_NESTS[3];
  const L = K4_LAYOUT_480;
  const at = ([dx, dz]) => [n.x + dx, n.z + dz];
  for (const l of L.lamps) {/* 翻倒灯柱: 柱基立着 + 东邻格横躺 */
    const [x, z] = at(l);
    setBlockRaw(x, advK4Top(x, z) + 1, z, 4);
    setBlockRaw(x + 1, advK4Top(x + 1, z) + 1, z, 4);
  }
  for (const c of L.craters) {/* 浅弹坑: 表面格去草成空气, 露出脚下泥土(1 深) */
    const [x, z] = at(c);
    const top = advK4Top(x, z);
    const face = getBlock(x, top, z);
    if ((face === 1 || face === 2) && getBlock(x, top + 1, z) === 0) setBlockRaw(x, top, z, 0);
  }
  for (const c of L.cocoons) {/* 白羊毛茧: 羊毛 + 横躺原木 + 顶叶 + 邻格木栅栏 */
    const [wx, wz] = at(c.wool);
    const [lx, lz] = at(c.log);
    const [fx, fz] = at(c.fence);
    setBlockRaw(wx, advK4Top(wx, wz) + 1, wz, 52);
    setBlockRaw(lx, advK4Top(lx, lz) + 1, lz, 5);
    setBlockRaw(wx, advK4Top(wx, wz) + 2, wz, 7);
    setBlockRaw(fx, advK4Top(fx, fz) + 1, fz, 97);
  }
  for (const s of L.signs) advSignStone(n.x + s[0], n.z + s[1], 17, 2); /* 路标石: 圆石垛 + 石英顶 */
  for (const w of L.ways) advHomeWayStone(n.x + w[0], n.z + w[1]); /* 家向石: 尖头家锚派生(指东) */
  for (const p of L.lampPost) advLampPost(n.x + p[0], n.z + p[1]); /* 灭灯柱: 2 高圆石柱 */
  advK4Moss480();
}

function advK4Moss480() {/* 苔石斑 20 格(环带 13 + 外环 7): 候选 = 环内表面草/泥且顶上无物 +
    不在前庭件 ±1 光环 + 不在涌出台阶走廊带; 每环按 advContentRand(盐 9140) 取散列值最小的
    n 格(恰数; 内环面密度 ≥ 外环 = 由密到疏)。嵌平随地表(坡地苔石贴坡面) */
  const n = ADV_NESTS[3];
  const M = K4_LAYOUT_480.moss;
  const C = K4_LAYOUT_480.corridor;
  const cells = [];
  for (const l of K4_LAYOUT_480.lamps) cells.push(l, [l[0] + 1, l[1]]);
  for (const c of K4_LAYOUT_480.craters) cells.push(c);
  for (const c of K4_LAYOUT_480.cocoons) cells.push(c.wool, c.log, c.fence);
  const inHalo = (dx, dz) => cells.some((c) => Math.abs(dx - c[0]) <= 1 && Math.abs(dz - c[1]) <= 1);
  const faceOk = (x, z) => {/* 表面草/泥且顶上无物(随地表 y) */
    const top = advK4Top(x, z);
    const face = getBlock(x, top, z);
    return (face === 1 || face === 2) && getBlock(x, top + 1, z) === 0;
  };
  /* 地盘标记核心消费(改造 D3 §10.1 #6): 环带判据走 advTerrRing(巢类 'den' 环半径 5/8/12 单一权威),
     typeof 守卫裸装载回落同值三段(≤5 丘裙 0 · ≤8 中环 1 · ≤12 外环 2); 盐 = ADV_TERR_SALTS[3] = 9140 */
  const ringOf = typeof advTerrRing === 'function' ? (d) => advTerrRing(d, 'den') :
      (d) => (d <= M.lo ? 0 : d <= M.hi ? 1 : 2);
  const pick = (ring, count) => {
    const cands = [];
    for (let dx = -M.hi2 - 1; dx <= M.hi2 + 1; dx++) {
      for (let dz = -M.hi2 - 1; dz <= M.hi2 + 1; dz++) {
        const d = Math.hypot(dx, dz);
        if (ringOf(d) !== ring) continue; /* 黑巢中环 1 = 5<d≤8 · 外环 2 = 8<d≤12 */
        if (dx >= C.x1 && dx <= C.x2 && dz >= C.z1 && dz <= C.z2) continue;
        if (inHalo(dx, dz)) continue;
        const x = n.x + dx;
        const z = n.z + dz;
        if (!faceOk(x, z)) continue;
        cands.push({x, z, r: advContentRand(x, z, M.salt)});
      }
    }
    cands.sort((a, b) => (a.r - b.r) || (a.x - b.x) || (a.z - b.z));
    return cands.slice(0, count);
  };
  for (const c of pick(1, M.n).concat(pick(2, M.n2))) {
    setBlockRaw(c.x, advK4Top(c.x, c.z), c.z, 14);
  }
}


/* ---------- K-09 近巢地窖(10-core.md §D.1, 内容坐标) ----------
   近巢 ADV_NESTS[0] 锚 (44,60) = 地表丘心(PrefabKit 'mound' 盐 5101,
   advBuildNest 既有不动)。僵尸一家住过的农户地窖: 丘南地窖口→入口阶梯
   (2 宽直下)→入口厅→通道→巢心室(刷怪笼)→后阶梯(1 格级, 末三级露天坡)
   回地表——一条南北向地窖道, 站在厅里两头都亮, 没有死胡同。
   掏空纪律(D.0 建场顺序行): 丘(上游 advBuildNest 已建)→掏(空气)→件;
   只掏自然块与丘体, 地板 s-1 与厅室顶板不填=自然层自带(草皮 y24/泥
   y20~23/石 y≤19); 地表以上的空气天然在场, 不设顶不回填。
   差分红线: 本函数写入/掏空的每一格都必须落在
   test/adventure-k-core.test.js 的 FOOTPRINT 六矩形内(建场① 执法;
   test/adventure-core.test.js T-FOR-09 段同表语义双档复核); 后阶梯露天
   坡 y27~29 只写天然在场的空气=零差分笔, 在 FOOTPRINT 执法面之外
   (矩形不扩、断言不改, 订正批 2026-12-01 · 依据 18 评审⑪措辞收口)。
   〔D3-impl-2 · design-lead 裁定方案 C〕生产档 480 院布局 = K9_LAYOUT_480(丘心相对, 西南朝向,
   件 y 随各格地表, advK9Yard480 建场); 开发档(增量零)走旧址原布局(内容坐标绝对 y), 逐字节不变。 */

/* K-09 480 院布局(丘心相对偏移 [dx,dz]; 读序机位 = 环 9 东路口 (279,222) 朝丘心 (304,206), 视轴
   u = (−0.84,+0.54)): 院外面件全部转到机位可见侧——★ 翻倒灯柱落视轴上偏左半格(柱基方位 −1.5°, 比
   丘近 7 格; 不遮地窖口方位 2°~5°) · 翻倒栅栏 ×3 分列视轴左(−4.5°)/右(7.6°, 12.9°)前方 · 院外冷篝火在
   地窖口东南侧(8.1°) · 耕地 2×2 右前方(13°~15°) · ★ 路边路标石落环 9 路床(x=279~280)东 2 格(§5.1「路只
   到院外件」) · 后坡口路标石不动(朝北看 K-10 旗标, 探针 7/8 机位可见)。新址东南半边被 L1 松岭(后混入)
   抬 +1、后坡口一带 +2(压平圆 r8 不压平), 故全部件随各格地表写。地窖道内部
   拓扑(南口阶梯→入口厅→巢心室→后阶梯)仍是 D.1 的南北向刚体平移(D3 稿 §2.3「一字不改地平移」), 不随
   院朝向旋转。位表登记副本在 adventure-territory-core ADV_TERR_PIECES(k-core 测试交叉核对)。 */
const K9_LAYOUT_480 = {
  lamp: [-7, 3], /* ★ 翻倒灯柱: 柱基 (297,209) + 东邻横躺 (298,209) */
  fences: [[-5, 0], [-3, 5], [1, 6]], /* 翻倒栅栏 ×3: (299,206) · (301,211) · (305,212) */
  fire: [2, 3], /* 院外冷篝火 (306,209) */
  farm: [2, 6], /* 荒废耕地 2×2 左上角 (306,212): x∈[306,307] × z∈[212,213] */
  backSign: [-1, -14], /* 后坡口路标石(圆石·苔石顶) (303,192), 朝北 */
  roadSign: [-22, 8], /* ★ 路边路标石(圆石底·石英顶) (282,214) */
  salt: 9141, /* D3 §5.2 K-09 标记盐(旧址盐 9110 随迁位退役) */
};

function advK9Yard480(ax, az) {/* K-09 480 院布局建场(丘心 (ax,az) 世界坐标): 一米件与院外件 y 随各格地表
    (压平圆 r8 外的后坡口/路边路标石落新址坡地, 不嵌进地表; r8 内恒 y24 与旧址绝对 y 写法等值);
    路标石消费 paths-core advSignStone(圆石垛 + 主题顶, h=2), 与 K4_LAYOUT_480 同口径不收编。
    零 Math.random; 苔石斑走地盘标记核心覆盖率门(advTerrHit, 盐 9141) */
  const L = K9_LAYOUT_480;
  const top = (x, z) => ADV_GROUND + advHeightAt(x, z);
  const at = (o) => [ax + o[0], az + o[1]];
  for (const f of L.fences) {/* 翻倒的木板栅栏 ×3(B_FENCE_PLANKS=97) */
    const [x, z] = at(f);
    setBlockRaw(x, top(x, z) + 1, z, 97);
  }
  {/* 院外冷篝火(熄灭态 B_CAMPFIRE_OUT=82, 无光) */
    const [x, z] = at(L.fire);
    setBlockRaw(x, top(x, z) + 1, z, 82);
  }
  for (let dx = 0; dx <= 1; dx++) {/* 荒废耕地 2×2(B_FARMLAND=41, 草皮面换耕地嵌平) */
    for (let dz = 0; dz <= 1; dz++) {
      const x = ax + L.farm[0] + dx;
      const z = az + L.farm[1] + dz;
      setBlockRaw(x, top(x, z), z, 41);
    }
  }
  advSignStone(ax + L.backSign[0], az + L.backSign[1], 14, 2); /* 后坡口路标石: 圆石·苔石顶 */
  {/* ★ 翻倒灯柱: 柱基圆石立着 + 东邻格圆石横躺 */
    const [x, z] = at(L.lamp);
    setBlockRaw(x, top(x, z) + 1, z, 4);
    setBlockRaw(x + 1, top(x + 1, z) + 1, z, 4);
  }
  advSignStone(ax + L.roadSign[0], az + L.roadSign[1], 17, 2); /* ★ 路边路标石: 圆石·石英顶 */
  /* 地盘标记环 r4~8(绕丘心): 苔石 14 嵌平, 盐 9141, 由密到疏 = 越靠巢越密(改造 D3 §10.1 #6:
     advTerrHit 普通巢三环 0.35/0.18/0.06; typeof 守卫裸装载回落同盐 p 表)。只换草皮面且上方
     无物——栅栏/耕地/冷篝火脚下天然让位, 斑点嵌平可走; 先件后环 */
  for (let x = ax - 8; x <= ax + 8; x++) {
    for (let z = az - 8; z <= az + 8; z++) {
      const d = Math.hypot(x - ax, z - az);
      if (d < 4 || d > 8) continue;
      const t = top(x, z);
      if (getBlock(x, t, z) !== 1 || getBlock(x, t + 1, z) !== 0) continue;
      const hit = typeof advTerrHit === 'function' ? advTerrHit(x, z, {x: ax, z: az}, L.salt, 0) :
          advContentRand(x, z, L.salt) < (d < 6 ? 0.30 : 0.12); /* 内带面密度 ≥ 外带(2.5x 档距) */
      if (hit) setBlockRaw(x, t, z, 14);
    }
  }
}

function advBuildK09() {
  /* 〔改造 D3 §10.1 #2 三表同量〕内容坐标原点 = ADV_O + 巢位重定位增量(与 ADV_NESTS[0] /
     K-09-C1 / 交叉登记 K-09 圆同读 advNestReloc(0) 一张表): 开发档增量 [0,0] 逐字节不变,
     生产档 480 整段拓扑一字不改地平移到 (304,206)(D3-impl-2 裁定方案 C); 裸装载缝(缺 adventure-core)恒等 */
  const k9 = typeof advNestReloc === 'function' ? advNestReloc(0) : [0, 0];
  const ox = ADV_O.x + k9[0];
  const oz = ADV_O.z + k9[1];
  /* 迁位生效(增量非零)= 生产档 480: 地表读法换 K9_LAYOUT_480 西南朝向 + 盐 9141 + ★ 件(改造 D3 §10.1 #4);
     开发档维持旧址原样(盐 9110, 无 ★ 件) */
  const moved = k9[0] !== 0 || k9[1] !== 0;
  const carve = (x1, y1, z1, x2, y2, z2) => {/* 内容坐标掏腔(空气) */
    SceneKit.fill(x1 + ox, y1, z1 + oz, x2 + ox, y2, z2 + oz, 0);
  };
  const put = (x, y, z, id) => setBlockRaw(x + ox, y, z + oz, id);

  /* ① 掏腔。入口阶梯 x∈[44,45]: z61 s25(=丘南地窖口 2 格高那排)→z56 s20,
      每级空气 s..s+1(2 高净空), 地板 s-1 不动=自然实心 */
  const FRONT = [[61, 25], [60, 24], [59, 23], [58, 22], [57, 21], [56, 20]];
  for (const [z, s] of FRONT) carve(44, s, z, 45, s + 1, z);
  /* 入口厅 x∈[43,48]×z∈[53,55] 空气 y19~21(地板 y18/顶板 y22 自然不动) */
  carve(43, 19, 53, 48, 21, 55);
  /* 通道 (46, z56~57) → 巢心室 x∈[47,51]×z∈[58,62], 同为空气 y19~21 */
  carve(46, 19, 56, 46, 21, 57);
  carve(47, 19, 58, 51, 21, 62);
  /* 后阶梯 x∈[44,45]: z52 s20→z47 s25 逐级 +1; 末三级(z49..47)露天坡——
     站层以上一并掏(草皮掏掉不设顶, 直通天空; y25+ 本就空气, 写空气
     零差分), z46 与草皮 y24 不掏=自然 runout */
  const BACK = [[52, 20, 0], [51, 21, 0], [50, 22, 0],
    [49, 23, 1], [48, 24, 1], [47, 25, 1]];
  for (const [z, s, open] of BACK) {
    carve(44, s, z, 45, s + 1, z);
    if (open) carve(44, s + 2, z, 45, s + 4, z);
  }

  /* ② 巢心与箱。刷怪笼 (49,19,60) 巢心室正中踩地板(D.1 巢心与平息行;
      B_SPAWNER=70); 腔内不得有其他光源——巢心平息门六邻读数恰 4(§A.7-2)。
      真宝箱 K-09-C1 (48,19,54) 入口厅东端地上(E 节; B_LOOT_CHEST_SMALL=72);
      建场期登记, 坐标与档只查 ADV_LOOT_CHESTS 不抄第二份(480² 随 registry
      平移命中)。方块 id 全字面引用(宿主域无 config 具名常量, loot-build
      同款口径——test/adventure-k-core.test.js ID 表同源) */
  put(49, 19, 60, 70);
  put(48, 19, 54, 72);
  advLootRegister('K-09-C1');

  /* 〔D3-impl-2〕生产档 480: 院布局换西南朝向(K9_LAYOUT_480, 丘心 = 内容锚 (44,60) 的世界像) */
  if (moved) {
    advK9Yard480(ox + 44, oz + 60);
    return;
  }

  /* ③ 地表读法(D.1 地表读法行, 全部草皮 y24 上落地; 先于标记环——环的
      「只换草皮面且上方空气」判据自动让位栅栏/耕地格, 不与其叠脚) */
  for (const [fx, fz] of [[41, 65], [42, 66], [47, 62]]) {
    put(fx, 25, fz, 97); /* 翻倒的木板栅栏 ×3(B_FENCE_PLANKS=97) */
  }
  for (let x = 50; x <= 51; x++) {
    for (let z = 61; z <= 62; z++) put(x, 24, z, 41); /* 荒废耕地 2×2(B_FARMLAND=41) */
  }
  put(47, 25, 60, 82); /* 冷篝火(熄灭态 B_CAMPFIRE_OUT=82, 无光) */
  put(43, 25, 46, 4); /* 后坡口路标石: 圆石底(BLOCKS[4]) */
  put(43, 26, 46, 14); /* 苔石顶(叠 2, BLOCKS[14]) */

  /* ④ 地盘标记环 r4~8(绕锚 (44,60)): 苔石 14 嵌平 y24, 盐 9110 确定性
      (D.1 盐值), 由疏到密=越靠巢越密(内带 r<6 面密度 ≥ 外带)。
      只换草皮面: y24 为草皮且上方空气才写——湖面水格/丘体脚下/栅栏耕地
      路标石脚下天然让位, 斑点嵌平可走(开发档旧址原样; 生产档 480 走 advK9Yard480 盐 9141) */
  for (let x = 36; x <= 52; x++) {
    for (let z = 52; z <= 68; z++) {
      const d = Math.hypot(x - 44, z - 60);
      if (d < 4 || d > 8) continue;
      const wx = x + ox;
      const wz = z + oz;
      if (getBlock(wx, 24, wz) !== 1 || getBlock(wx, 25, wz) !== 0) continue;
      const p = d < 6 ? 0.30 : 0.12; /* 内带面密度 ≥ 外带(2.5x 档距) */
      if (advContentRand(wx, wz, 9110) < p) setBlockRaw(wx, 24, wz, 14);
    }
  }
}


/* ---------- T-FOR-13 家区新件段(K 稿 B.1 广场枢纽/B.2 复活保障/B.3 风车,
   内容坐标书写, 写块经 ADV_O 平移; 160² o={0,0} 恒等) ----------
   · 已点灯柱 ×18 = 纯消费 paths-core advLampPost(2 高圆石柱)后补顶格火把
     48(N-K01 灯柱=柱体+顶火把; 消费不收编)——灯位表 K 稿 B.2: 外沿 11
     (L1~L11, 离小屋中心 C(61,81) r≈25, 西北近巢侧留空档)+内部 5(A~E)
     +广场枢纽 2(P1·P2, B.1 ⑥)。灯位是规格权威, 零挪位。
   · 冷篝火/家向石/东路标石 = T15 G.2 I-5 节点同格件幂等复写(advBuildPaths
     在本段之后按同表重写同值, 双写零差分——单源在 paths-core, 此处消费
     是 K-01 广场枢纽行的落位义务表达)。
   · 西南路标石(顶=灯块 19) = 本票新件(B.1 ⑤ 风车支径出口处, 点灯人设施)。
   · 家门起飞坪(N-K05): 圈 8 格石砖 13 嵌平 y24、中心留圆石(放篝火格)——
     paths-core advTakeoffPad 是圆石圈且写 advPathsTop+1 浮层, 与本坪
     「石砖嵌平不动高度」不符, 故按稿直写不消费(K 稿 B.1 ⑥: 广场圆石
     铺装不动的唯一例外)。
   · 应急食盒 K-02-C1 (60,25,77)=72 檐下(B.1 ②/B.2 H3, T1 食物专表),
     建场期登记(登记表 T-FOR-06 已在册, 勿加行)。
   序位: advBuildK 在 advBuildPaths 之前(§A.5/U 稿 B.13), 本段全部格子
   要么与路床/引导物不同格, 要么被 paths 同表幂等重写——唯风车塔基与
   支径床共格, 塔基须后写, 独立成 advBuildHomeMill 段(见其头注)。 */
const T13_LAMPS_RAW = [ /* 灯柱位(K 稿 B.2 家环灯位表, 内容 = 480 世界 − 160) */
  {x: 83, z: 94}, /* L1 风车东南、起飞坪落区外 */
  {x: 74, z: 103}, /* L2 风车正南、南径东 */
  {x: 62, z: 106}, /* L3 南径东侧 */
  {x: 48, z: 103}, /* L4 畜栏南偏西 */
  {x: 40, z: 93}, /* L5 畜栏西南角外 J9 支径旁 */
  {x: 39, z: 79}, /* L6 畜栏西栅外 1 格「最后一根亮着的灯」 */
  {x: 39, z: 69}, /* L7 畜栏西北角外 */
  /* L7~L8 之间西北留空(K 稿: 近巢地盘环压着灯环, 「巢那一边是黑的」) */
  {x: 55, z: 57}, /* L8 畜栏北偏东 */
  {x: 62, z: 56}, /* L9 北径东侧(=T15 G.2 第 9 根灭灯柱同格, 本票点亮) */
  {x: 74, z: 59}, /* L10 小屋东北 */
  {x: 83, z: 69}, /* L11 广场北 */
  {x: 56, z: 77}, /* A 小屋西北角外, 屋西小径起点灯 */
  {x: 67, z: 78}, /* B 小屋东北角外、门口段南侧 */
  {x: 67, z: 85}, /* C 南下小径东侧、东畦旁 */
  {x: 56, z: 84}, /* D 畜栏东门与踏石旁 */
  {x: 63, z: 89}, /* E 农田东南角、南径起点 */
  {x: 79, z: 76}, /* P1 广场枢纽灯(B.1 ⑥ = B.2 P1 行) */
  {x: 91, z: 76}, /* P2 广场枢纽灯 */
];
const T13_SW_SIGN = {x: 76, z: 89, top: 19}; /* 西南路标石(顶=灯块, h=2) */
const T13_TAKEOFF = {x: 84, z: 85}; /* 家门起飞坪心(放篝火格) */
const T13_RATION = {x: 60, y: 25, z: 77}; /* 应急食盒 K-02-C1 */

/* T-FOR-13 家区新件建场段(K-02 复活保障 + K-01 广场枢纽新句; K-03 风车
   独立后写段见 advBuildHomeMill) */
function advBuildHome() {
  const ox = ADV_O.x;
  const oz = ADV_O.z;
  /* ① 已点灯柱 ×18: 柱体消费 advLampPost(随地表 y+1/+2; 其内部地表基准
     = ADV_GROUND + advHeightAt, 此处顶格火把直写用同式求 y+3——
     advPathsTop 不在 paths-core 导出面, require 域全局不在册, 同式直算) */
  for (const l of T13_LAMPS_RAW) {
    advLampPost(l.x + ox, l.z + oz);
    setBlockRaw(l.x + ox, ADV_GROUND + advHeightAt(l.x + ox, l.z + oz) + 3,
        l.z + oz, 48);
  }
  /* ② 广场枢纽(B.1 ⑥): 冷篝火/家向石(尖指西)/东路标石(陶橙瓦)与 I-5
     同格幂等复写, 西南路标石为本票新件 */
  advColdFire(87 + ox, 77 + oz);
  advHomeWayStone(85 + ox, 77 + oz, 'W');
  advSignStone(91 + ox, 77 + oz, 79, 2);
  advSignStone(T13_SW_SIGN.x + ox, T13_SW_SIGN.z + oz, T13_SW_SIGN.top, 2);
  /* ③ 家门起飞坪(N-K05): 圈 8 格石砖 13 嵌平 y24, 中心留圆石不写 */
  for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0],
    [-1, 1], [0, 1], [1, 1]]) {
    setBlockRaw(T13_TAKEOFF.x + dx + ox, ADV_GROUND, T13_TAKEOFF.z + dz + oz, 13);
  }
  /* ④ 应急食盒 K-02-C1(B.1 ②/B.2 H3): 檐下 (60,25,77)=72 + 建场期登记 */
  setBlockRaw(T13_RATION.x + ox, T13_RATION.y, T13_RATION.z + oz, 72);
  advLootRegister('K-02-C1');
}

/* ---------- K-03 家标风车段(K 稿 B.3, 内容坐标) ----------
   锚 (72,24,95) = ADV_HUT_C + (11,14); PrefabKit 'windmill-tower' 缺省
   face:south / sailStatic:true / bladeSpan:4(叶片静态, 旋转待 PO 追认);
   顶灯 (72,35,95)=19 由建场在 place 之后直写(锥尖 dy10 上方 1 格, 夜态
   家标; 蓝图行本身无光槽); 真宝箱 K-03-C1 (71,25,98)=72 门前东侧檐下。
   序位红线: 本段挂在 advBuildPaths 之后、边缘带与植被之前——风车支径
   diag 理想线床格 (74,94)(74,95)(73,96)(73,97) 与塔基 dy0 6×6 石砖板共格,
   塔基须整板后写(K 稿 B.3 塔基 x[229,234]×z[252,257] 全 13 一层石砖板);
   树避让不受益于写序——风车矩形在 advTreeBlocked 家区禁区在册(树最后写)。 */
function advBuildHomeMill() {
  if (typeof setBlockRaw !== 'function') return; /* 裸域退化缝(advBuildK 同款) */
  const ox = ADV_O.x;
  const oz = ADV_O.z;
  PrefabKit.place('windmill-tower', 72 + ox, ADV_GROUND, 95 + oz);
  setBlockRaw(72 + ox, ADV_GROUND + 11, 95 + oz, 19); /* 顶灯 */
  setBlockRaw(71 + ox, ADV_GROUND + 1, 98 + oz, 72); /* K-03-C1 */
  advLootRegister('K-03-C1');
}


/* ---------- T-FOR-14 两坑口/山洞口/湖段(K 稿 B.5/B.6/B.7/B.8, 内容坐标
   书写, 写块经 ADV_O 平移; 160² o={0,0} 恒等) ----------
   · 湖组(K-05 B.5, 四档同建): 栈桥 5 格木板 6 嵌平水面 y24 (36,24,60..64);
     桥头灭灯柱消费 advLampPost(36+ox, 60+oz)(板先写柱后写, 柱基=板顶+1
     恰 y25/26); 桥头垂柳 x2——原木 5 (35,25,64)/(37,25,64) 立湖岸沙, 叶 7
     各 3 格 [(x,26,64),(x,26,63),(x,25,63)](叶距立柱菱形 <=2, 清扫不移除)。
   · 煤坑组(K-06 B.6, 四档同建): 硐口木框柱 5 (105,23..25,51)/(105,23..25,54)
     +梁 6 (105,24,52)/(105,24,53); 矿井头架柱 5 (109,25..27,51)/(109,25..27,54)
     +梁 6 (109,27,52)/(109,27,53)+吊桶栅栏 97 (109,26,52); 坑底冷篝火 82
     (101,18,51)(嵌平换掉矿化煤面); 坑底路标石 (101,·,55) y21=4/y22=14/
     y23=36; 安全栅栏 97 六格 [(106,23,51),(107,24,51),(106,23,54),(107,24,54),
     (108,25,52),(108,25,53)]; T1 箱 K-06-C1=72 (109,25,56)+advLootRegister
     (登记表 T-FOR-06 在册, 坐标与档只查登记表不抄第二份); 南沿灭灯柱
     advLampPost(102+ox, 62+oz); 家向石消费 advHomeWayStone(103+ox,
     62+oz) 全件 V(尖格+四臂, 不传 dir 家锚派生——见家向石口径注记)。
   · 铁坑组(K-07 B.7, 带档门): 木框东柱 5 (26,22..24,49)+梁 6
     (24,23,49)/(25,23,49)——西柱 (23,22..24,49) 让位不写(红方裁决修测
     批 dac550a 表注记: 规格×T11 掏面硬冲突, 该列是 T11 铁硐下坡段
     掏面空气 y20..22, 原木 fell=true 建场清扫器按「组件无接地」实移
     (480² 实测移 3), 按源码为准 U 掏面占优, 规格终态归收口批); 头架柱 5
     (23,25..27,52)/(26,25..27,52)+梁 6 (24,27,52)/(25,27,52)+吊桶 97
     (24,26,52); 冷篝火 82 (22,18,46); 路标石 (26,·,46) y19=4/y20=14/
     y21=37; 栅栏 97 [(24,23,51),(25,24,51),(23,23,50),(26,23,50)]; 灭
     灯柱 advLampPost(23+ox, 55+oz); 家向石消费 advHomeWayStone(26+ox,
     56+oz) 全件 V(臂随组过带档门); 本组零箱(坑口不出箱, B.7 明文——
     灯房 T1 箱 U-02-C1 归 U 的箱额)。
   · 带档门(E-8 同族): 铁坑组/山洞口箱足迹压 160² 带矩形(西带 x≤31/北带
     z≤23), 每格写前过 advBandHitAt(世界坐标)门命中即跳过——160² 整组零
     写入零登记, 非带档 240²+ 照建; 几何唯一权威=ADV_EDGE_GEOM(core 薄判据);
     缝语义=advBandHitAt 缺席即拦(缺席=不能确认带外=不写, 保守——原
     「缺席照写」会把铁组建进 paths-build 旧世界制造差分伪影; 红方裁决
     修测批 dac550a 反转)。
   · 山洞口箱(K-08 B.8 ④): K-08-C1=72 (64,25,11)+advLootRegister——同一
     advBandHitAt 门, 门开才写才登记。
   · 直写不记账(T15 路碑先例): 本段全部直写格不进矿位白名单/宝箱账
     (advTryOre 零调用; 唯一账面=两处 advLootRegister 建场期登记, 同
     K-02-C1/K-03-C1 先例)。确定性: 零 Math.random(本段全直写无掷点)。
   · 家向石口径注记(红方裁决修测批 dac550a 恢复全件消费): 首版按申报
     锚直写尖格属缩水, 根因是红方申报缺漏(只申报尖格, V 四臂落出申报
     足迹触差分建场①红线); 现申报已补八臂格(t14 表 WAY_ARMS: 煤臂向
     东开 (104,61)(105,60)(104,63)(105,64)、铁臂向西开 (25,55)(24,54)
     (25,57)(24,58)), 差分足迹矩形已扩(煤 B [102,105]×[60,64]、铁
     [22,26]×[46,58]), 两处恢复消费 advHomeWayStone(x, z) 全件 V(不传
     dir, 家锚 ADV_HUT 心占优轴派生: 煤尖指 W/铁尖指 E, 480² vm 实派;
     尖格随锚格地表、四臂各随各格自身地表); 铁组家向石仍在带档门内
     (门关整组不写, 臂随组)。
   序位: advBuildK 在 advBuildPaths 之前——本段格与路网床/引导物表零共格
     (煤坑支径床 y24 与灭灯柱/家向石 y25+ 异层; 北径间断铺奇格零写不碰
     洞口泥皮格), 无 T13 风车式后写缝。 */
function advBuildKLandmarks() {
  const ox = ADV_O.x;
  const oz = ADV_O.z;
  /* 带档门薄壳: 内容坐标入参, 门吃世界坐标(铁坑/山洞口组专用)。
     typeof 守卫调用期解析缝(k-core advKShift 同款纪律), 缝语义=缺席即拦
     (红方裁决修测批 dac550a 反转): advBandHitAt 缺席(旧 core 源码钉死的
     差分装具/组合态)=几何权威缺席, 不能确认带外即不写(conservative——
     原「缺席视同门关照写」会把铁组建进 paths-build 旧世界, 制造差分
     伪影); 正式装载链 adventure-core 必在册, 门照常工作; k-core 裸域
     单测走 advBuildK 首行退化缝直返, 不触本缝 */
  const bandHit = (x, z) => typeof advBandHitAt !== 'function' ||
      advBandHitAt(x + ox, z + oz);
  const putG = (x, y, z, id) => {/* 门开才写(每格过门, T14 铁坑/山洞口径) */
    if (bandHit(x, z)) return;
    setBlockRaw(x + ox, y, z + oz, id);
  };

  /* ① 湖组(K-05 B.5): 栈桥→桥头灭灯柱(板先柱后)→垂柳 x2 */
  for (let z = 60; z <= 64; z++) setBlockRaw(36 + ox, 24, z + oz, 6);
  advLampPost(36 + ox, 60 + oz);
  for (const wx of [35, 37]) {
    setBlockRaw(wx + ox, 25, 64 + oz, 5); /* 垂柳立柱(岸沙 y24 之上) */
    for (const [lx, ly, lz] of [[wx, 26, 64], [wx, 26, 63], [wx, 25, 63]]) {
      setBlockRaw(lx + ox, ly, lz + oz, 7); /* 悬桥侧 3 格树叶 */
    }
  }

  /* ② 煤坑组(K-06 B.6): 木框→头架→坑底件→安全栅栏→箱→南沿柱石 */
  for (const pz of [51, 54]) {
    for (let y = 23; y <= 25; y++) setBlockRaw(105 + ox, y, pz + oz, 5);
  }
  for (const bz of [52, 53]) setBlockRaw(105 + ox, 24, bz + oz, 6);
  for (const pz of [51, 54]) {
    for (let y = 25; y <= 27; y++) setBlockRaw(109 + ox, y, pz + oz, 5);
  }
  for (const bz of [52, 53]) setBlockRaw(109 + ox, 27, bz + oz, 6);
  setBlockRaw(109 + ox, 26, 52 + oz, 97); /* 梁下吊桶 */
  setBlockRaw(101 + ox, 18, 51 + oz, 82); /* 坑底冷篝火(熄灭态) */
  setBlockRaw(101 + ox, 21, 55 + oz, 4); /* 坑底路标石: 圆石·苔石·煤矿石 */
  setBlockRaw(101 + ox, 22, 55 + oz, 14);
  setBlockRaw(101 + ox, 23, 55 + oz, 36);
  for (const [fx, fy, fz] of [[106, 23, 51], [107, 24, 51], [106, 23, 54],
    [107, 24, 54], [108, 25, 52], [108, 25, 53]]) {
    setBlockRaw(fx + ox, fy, fz + oz, 97); /* 安全栅栏围敞槽北南东三面 */
  }
  setBlockRaw(109 + ox, 25, 56 + oz, 72); /* K-06-C1 头架南柱脚下 */
  advLootRegister('K-06-C1');
  advLampPost(102 + ox, 62 + oz); /* 南沿灭灯柱(支径床 y24 在册, 柱基落 y25) */
  advHomeWayStone(103 + ox, 62 + oz); /* 家向石全件 V(尖格+四臂, 不传 dir
     家锚派生; 见头注口径注记) */

  /* ③ 铁坑组(K-07 B.7, 带档门; 零箱)。西柱让位(红方裁决修测批 dac550a
     表注记): 稿行西柱 3 格 (23,22..24,49) 删写入——规格×T11 掏面硬冲突,
     该列是 T11 铁硐下坡段掏面(空气 y20..22), 原木 fell=true 建场清扫器
     按「组件无接地」实移(480² 实测移 3), 按源码为准 U 掏面占优, 规格
     终态归收口批; 东柱与余件照建不动 */
  for (let y = 22; y <= 24; y++) putG(26, y, 49, 5); /* 东柱 */
  for (const bx of [24, 25]) putG(bx, 23, 49, 6);
  for (const px of [23, 26]) {
    for (let y = 25; y <= 27; y++) putG(px, y, 52, 5);
  }
  for (const bx of [24, 25]) putG(bx, 27, 52, 6);
  putG(24, 26, 52, 97); /* 梁下吊桶 */
  putG(22, 18, 46, 82); /* 坑底冷篝火 */
  putG(26, 19, 46, 4); /* 坑底路标石: 圆石·苔石·铁矿石 */
  putG(26, 20, 46, 14);
  putG(26, 21, 46, 37);
  for (const [fx, fy, fz] of [[24, 23, 51], [25, 24, 51], [23, 23, 50],
    [26, 23, 50]]) putG(fx, fy, fz, 97);
  if (!bandHit(23, 55)) advLampPost(23 + ox, 55 + oz); /* 南沿灭灯柱 */
  if (!bandHit(26, 56)) advHomeWayStone(26 + ox, 56 + oz); /* 家向石全件 V
     (尖格+四臂, 不传 dir 家锚派生; 臂随组过带档门, 见头注口径注记) */

  /* ④ 山洞口箱(K-08 B.8 ④, 同门——门开才写才登记) */
  if (!bandHit(64, 11)) {
    setBlockRaw(64 + ox, 25, 11 + oz, 72); /* K-08-C1 上层侧阶旁 */
    advLootRegister('K-08-C1');
  }
}


function advBuildK() {/* K 分区新件建场总入口(§A.5/U 稿 B.13 序位: 石阵后
   北/南分区前); K-04 前庭段(T-FOR-17)、K-09 地窖段(T-FOR-18)与 T-FOR-13
   家区新件段共存, 后续 K 新件在此逐件入列; 存量件原地升级留在
   adventure-core 原函数 */
  if (typeof setBlockRaw !== 'function') return; /* 裸域退化缝(k-core 同名单测
      无引擎件直调: 零读写零副作用零返回; 现网装载链 voxel.js 必在场不触缝) */
  /* K-04 黑巢地上前庭段(T-FOR-17): ①翻倒灯柱 ②浅弹坑 ③白羊毛茧 ④苔石斑——
     〔改造 D3 §10.1 #3〕两套布局按档选表: 生产默认档 480 走 K4_LAYOUT_480(丘心相对, 随地表);
     开发档 160/240/320 走 K4_LAYOUT_DEV(现表原样冻结, 逐字节不变) */
  if (typeof advOnlyProdTier === 'function' && advOnlyProdTier()) {
    advK4Build480();
  } else {
    for (const l of K4_LAMPS) {
      setBlockRaw(l.x, ADV_GROUND + 1, l.z, 4);
      setBlockRaw(l.x + 1, ADV_GROUND + 1, l.z, 4);
    }
    for (const c of K4_CRATERS) setBlockRaw(c.x, ADV_GROUND, c.z, 0);
    for (const c of K4_COCOONS) {
      setBlockRaw(c.woolX, ADV_GROUND + 1, c.woolZ, 52);
      setBlockRaw(c.logX, ADV_GROUND + 1, c.logZ, 5);
      setBlockRaw(c.leafX, ADV_GROUND + 2, c.leafZ, 7);
      setBlockRaw(c.fenceX, ADV_GROUND + 1, c.fenceZ, 97);
    }
    advK4Moss(); /* 苔石斑(中环环带 13 + 家的边界带 7) */
  }
  /* K-09 近巢地窖段(T-FOR-18): 掏腔+巢心/箱+地表读法+地盘标记环 */
  advBuildK09();
  /* T-FOR-13 家区新件段: 灯柱圈/广场枢纽/起飞坪/应急食盒(风车后写段
     advBuildHomeMill 由 advBuildWorld 在 advBuildPaths 之后调用) */
  advBuildHome();
  /* T-FOR-14 两坑口/山洞口/湖段: 湖组/煤坑组四档同建, 铁坑组与山洞口箱
     过 advBandHitAt 带档门(160² 整组零写入零登记, 240²+ 照建) */
  advBuildKLandmarks();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advBuildK, advBuildHomeMill};
}
