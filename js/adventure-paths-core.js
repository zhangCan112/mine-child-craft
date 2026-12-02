'use strict';
/* ============================================================
   冒险·路网与引导物建场件 (AdventurePaths, 术语见 GLOSSARY.md) — 应用层·建场件
   ------------------------------------------------------------
   K/N/S 三分区共用的路网与引导物建场件仓: 路床 K 段(直段/断点/斜段,
   圆石间断铺与踩出的道两语言)+K 段引导物(冷篝火/灭灯柱/路标石/家向石
   尖指家锚)+落点三石三床; 建场序位=结构件后边缘带与植被前(U 稿 B.13)。
   写者门: 路床/引导物=在世界内 && advInKRect && !advLandingZoneAt(落点
   安全区零触碰) && !advPathsBandHit(带足迹, 论证见 advPathsBandHit 注);
   落点三石三床只看世界内。建场写经 advPathsGate 逐格门落笔; 件 y 一律
   随地表(advHeightAt+up; 稿面不符裁决见 GLOSSARY)。断点留白仅生产档
   生效(非生产档路床连续铺)。落点安全区自派 advLandingZoneAt(三门 9 圆+
   走廊矩形+南矩形; ADV_EDGE_GEOM 缺席退化跳过, 与 difficulty-core 的
   advLandingSafeAt 互不替代)。advPathCorridorAt 通廊: 四径 band0=±3/
   band1=4..8, 外环 K 段 ±2 无 band1, 落点走廊优先。建场零随机(硬红线);
   全表确定性零新盐(盐若用必 91xx 且不撞 9101)。
   interface: advBuildPaths()(路网与引导物建场总入口) ·
     advPathCorridorAt(x,z)(通廊判据: null | {kind:'path'|'ring'|'landing', band?}) ·
     advLandingZoneAt(x,z)(落点安全区自派判据) · advLampPost(x,z)(灭灯柱) ·
     advHomeWayStone(x,z,dir?)(家向石: 尖格+四臂) ·
     advSignStone(x,z,topId,h)(路标石: 垛身+主题顶) · advColdFire(x,z)(冷篝火) ·
     advTakeoffPad(x,z)(起飞坪: 3x3 圆石圈中空一格) ·
     advPathsRoadCellAt(x,z)(T15 路床格判定, 与 advPathsRoads 落床格同集) ·
     advPathsRoadInCrown(x,z)(冠足印 5×5 缺角内含床格 → 不可立树) ·
     advPathsRoadCells()(路床格集 Set "x,z", 惰性建一次) ·
     ADV_TREE_YIELDS(让树表世界坐标行 {x,z,why})
   依赖(均经全局名, 调用期解析): js/adventure-core.js 的 ADV_O/advShiftAll
     (装载期平移缝)/advInKRect/advOnlyProdTier/ADV_HUT(家锚派生)/
     ADV_EDGE_GEOM(typeof 守卫)/ADV_GROUND/advHeightAt; js/voxel.js 的
     setBlockRaw/getBlock(建场写读)。装载零副作用: 顶层只做让树表坐标
     派生, 不读引擎件不建场(裸 require 导出面完整)。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-paths-core.test.js
     模块契约面 + test/adventure-paths-build.test.js 建场集成面)
   ============================================================ */

/* ---------- 装载期平移缝(junction-registry 同款): advShiftAll 调用期解析,
   缺席(裸装载)恒等回落并克隆行对象(与 advShiftAll 同返新对象语义) ---------- */
function advPathsShift(list, xFields, zFields) {
  if (typeof advShiftAll !== 'function') {
    return list.map((r) => Object.assign({}, r));
  }
  return advShiftAll(list, xFields, zFields);
}

/* ---------- 让树表(K 稿 G.5 十三 + E-6 探针增补四, 内容坐标书写) ----------
   行 = {x, z, why}; 全表世界 x < 448(E-6 town v2 硬约束); 核区树清单
   (advTreeSpots)零交集(全为新地树域), 消费=advTreeSpots 候选滤除+
   advPlantNewlandTrees 植点跳过(typeof 守卫两态, 裸装载退化语义)。 */
const ADV_TREE_YIELDS_SRC = [
  {x: 53, z: 20, why: 'K稿#1 北径通廊4~8'},
  {x: 73, z: 15, why: 'K稿#2 W环8通廊'},
  {x: 147, z: 81, why: 'K稿#3 E-6 东径通廊外带'},
  {x: 152, z: 79, why: 'K稿#4 E-6 东径通廊外带'},
  {x: 13, z: 77, why: 'K稿#5 西径南下段'},
  {x: 26, z: 90, why: 'K稿#6 西径 z254~255 段'},
  {x: 20, z: 75, why: 'K稿#7 黑巢前庭中环'},
  {x: 142, z: 58, why: 'K稿#8 K21 院禁树圈'},
  {x: 136, z: 52, why: 'K稿#9 K21 院禁树圈'},
  {x: 99, z: 139, why: 'K稿#10 南池支径'},
  {x: 149, z: 2, why: 'K稿#11 外环K段两侧2'},
  {x: 53, z: 146, why: 'K稿#12 南径通廊'},
  {x: 151, z: 125, why: 'K稿#13 K19 丘足印'},
  {x: 160, z: 69, why: 'E6增补 (320,229) 轴线通廊'},
  {x: 188, z: 76, why: 'E6增补 (348,236) 轴线通廊'},
  {x: 189, z: 68, why: 'E6增补 (349,228) 轴线通廊'},
  {x: 268, z: 72, why: 'E6增补 (428,232) 轴线通廊'},
];
const ADV_TREE_YIELDS = advPathsShift(ADV_TREE_YIELDS_SRC, ['x'], ['z']);

/* ---------- 落点安全区自派判据(R-G11/到达体验) ---------- */
function advLandingRectAt(x, z) {/* 落点走廊矩形面(R-G11 landing 走廊): 南矩形(S 稿
   G.4, 内容 [50,58]x[272,287] 书写, 只吃 ADV_O)+北/西/东走廊矩形(与
   difficulty-core advLandingCorridors 同构)。通廊判据 landing 只认矩形——
   门 9 圆是安全区保护面不属走廊(core 取点 (30,232) 钉: 西门圈内无径
   不算廊, 红方裁决修测 2026-12-01)。 */
  const cx = x - ADV_O.x;
  const cz = z - ADV_O.z;
  if (cx >= 50 && cx <= 58 && cz >= 272 && cz <= 287) return true;
  if (typeof ADV_EDGE_GEOM === 'undefined' || !ADV_EDGE_GEOM || !ADV_EDGE_GEOM.homeGates) {
    return false; /* 门锚判据随 ADV_EDGE_GEOM 缺席退化: 南矩形已查, 不抛错 */
  }
  const g = ADV_EDGE_GEOM.homeGates;
  const n = g.north; const w = g.west; const e = g.east;
  if (n && x >= n.px - 4 && x <= n.px + 4 && z >= n.pz + 2 && z <= n.pz + 17) return true;
  if (w && x >= w.px + 2 && x <= w.px + 17 && z >= w.pz - 4 && z <= w.pz + 4) return true;
  if (e) {
    if (x >= e.px - 44.5 && x <= e.px - 29.5 && z >= e.pz - 3.5 && z <= e.pz + 3.5) return true;
    if (x >= e.px - 44.5 && x <= e.px && z >= e.pz + 1.5 && z <= e.pz + 3.5) return true;
  }
  return false;
}
function advLandingZoneAt(x, z) {/* 落点安全区=走廊矩形面 + 北/西/东三门 9 圆 */
  if (advLandingRectAt(x, z)) return true;
  if (typeof ADV_EDGE_GEOM === 'undefined' || !ADV_EDGE_GEOM || !ADV_EDGE_GEOM.homeGates) {
    return false; /* 门锚判据随 ADV_EDGE_GEOM 缺席退化, 不抛错 */
  }
  const g = ADV_EDGE_GEOM.homeGates;
  for (const dir of ['north', 'west', 'east']) {
    const gate = g[dir];
    if (gate && Math.hypot(x - gate.px, z - gate.pz) <= 9) return true;
  }
  return false;
}

/* ---------- 通廊轴表(R-G11, 内容坐标书写; dir='x' 纵轴双格 a1/a2 跨 z,
   dir='z' 横轴双格 a1/a2 跨 x; ring=J5→J6 线段内容端点) ---------- */
const ADV_PATH_AXES = [
  {kind: 'path', dir: 'x', a1: 58, a2: 59, lo: -134, hi: 76}, /* 北径(门到 K 段全长) */
  {kind: 'path', dir: 'z', a1: 74, a2: 75, lo: 93, hi: 317}, /* 东径 */
  {kind: 'path', dir: 'z', a1: 72, a2: 73, lo: -127, hi: 39}, /* 西径主干(西门到 K 交界) */
  {kind: 'path', dir: 'x', a1: 12, a2: 13, lo: 73, hi: 93}, /* 西径 r2 横段 */
  {kind: 'path', dir: 'z', a1: 94, a2: 95, lo: 12, hi: 37}, /* 西径 r3 纵段 */
  {kind: 'path', dir: 'x', a1: 37, a2: 38, lo: 82, hi: 93}, /* 西径 r4 横段 */
  {kind: 'path', dir: 'z', a1: 82, a2: 83, lo: 37, hi: 39}, /* 西径 r5 纵段 */
  {kind: 'path', dir: 'x', a1: 60, a2: 61, lo: 89, hi: 110}, /* 南径 r1 既有段 */
  {kind: 'path', dir: 'x', a1: 61, a2: 62, lo: 111, hi: 140}, /* 南径 r2 续段 */
  {kind: 'path', dir: 'x', a1: 56, a2: 57, lo: 150, hi: 160}, /* 南径 r3 西折段 */
  {kind: 'ring', x1: 146, z1: -8, x2: 160, z2: 24}, /* 外环 K 段(J5→J6 线段) */
];

function advPathCorridorAt(x, z) {/* 通廊判据: landing 只认走廊矩形(门圆不属走廊) */
  if (advLandingRectAt(x, z)) return {kind: 'landing'}; /* 走廊矩形; 门圆不属走廊 */
  const cx = x - ADV_O.x;
  const cz = z - ADV_O.z;
  let ring = false;
  let best = -1;
  for (const a of ADV_PATH_AXES) {
    let d;
    if (a.kind === 'ring') {/* 线段距(参数夹取端点), ±2 无 band1 */
      const l2 = (a.x2 - a.x1) * (a.x2 - a.x1) + (a.z2 - a.z1) * (a.z2 - a.z1);
      let t = ((cx - a.x1) * (a.x2 - a.x1) + (cz - a.z1) * (a.z2 - a.z1)) / l2;
      t = Math.max(0, Math.min(1, t));
      d = Math.hypot(cx - (a.x1 + (a.x2 - a.x1) * t), cz - (a.z1 + (a.z2 - a.z1) * t));
      if (d <= 2) ring = true;
      continue;
    }
    if (a.dir === 'x') {
      if (cz < a.lo || cz > a.hi) continue;
      d = Math.min(Math.abs(cx - a.a1), Math.abs(cx - a.a2));
    } else {
      if (cx < a.lo || cx > a.hi) continue;
      d = Math.min(Math.abs(cz - a.a1), Math.abs(cz - a.a2));
    }
    if (best < 0 || d < best) best = d;
  }
  if (ring) return {kind: 'ring', band: 0};
  if (best >= 0 && best <= 8) return {kind: 'path', band: best <= 3 ? 0 : 1}; /* ≥9 出通廊 */
  return null;
}

/* ---------- 五建场件(纯写者: 随地表 + 世界界裁剪; 写者门在 advBuildPaths) ---------- */
function advPathsTop(x, z) {/* 地表块 y(建场件通用基准) */
  return ADV_GROUND + advHeightAt(x, z);
}
function advPathsPutY(x, y, z, id) {/* 定 y 纯写(无裁剪; 世界界裁剪在 advPathsGate 门上) */
  setBlockRaw(x, y, z, id);
}
function advPathsPut(x, z, up, id) {/* 件格写一: y=本格地表+up */
  advPathsPutY(x, advPathsTop(x, z) + up, z, id);
}
function advLampPost(x, z) {/* 灭灯柱: 2 高圆石柱, 顶上空着(不写火把)(§0.4 #4) */
  advPathsPut(x, z, 1, 4);
  advPathsPut(x, z, 2, 4);
}
/* 家向石四臂偏移(键=尖指方向; 尖格在锚位, 两臂向反方向张开) */
const ADV_WAY_ARMS = {
  E: [[-1, -1], [-2, -2], [-1, 1], [-2, 2]],
  W: [[1, -1], [2, -2], [1, 1], [2, 2]],
  S: [[-1, -1], [-2, -2], [1, -1], [2, -2]],
  N: [[-1, 1], [-2, 2], [1, 1], [2, 2]],
};
function advWayDirAt(x, z, dir) {/* 家向石方向: 显式注记优先, 缺省家锚 ADV_HUT 心占优轴派生 */
  if (dir) return dir;
  const dx = (ADV_HUT.x1 + ADV_HUT.x2) / 2 - x;
  const dz = (ADV_HUT.z1 + ADV_HUT.z2) / 2 - z;
  return Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 'E' : 'W') : (dz >= 0 ? 'S' : 'N');
}
function advHomeWayStone(x, z, dir) {/* 家向石: V 五块圆石, 尖头指向家(§0.4 #3);
   逐格随地表——尖格随锚格, 四臂各随各格自身地表(K 稿 G.1「嵌平件随地表
   写」逐格适用, 红方裁决修测 2026-12-01) */
  const d = advWayDirAt(x, z, dir);
  advPathsPut(x, z, 1, 4); /* 尖格随锚格地表 */
  for (const [ax, az] of ADV_WAY_ARMS[d]) {
    advPathsPut(x + ax, z + az, 1, 4); /* 臂格随各格自身地表 */
  }
}
function advSignStone(x, z, topId, h) {/* 路标石: h-1 层圆石垛身 + 顶块主题(K 稿 G.2) */
  for (let i = 1; i < h; i++) advPathsPut(x, z, i, 4);
  advPathsPut(x, z, h, topId);
}
function advColdFire(x, z) {/* 冷篝火: 熄灭态单格(B_CAMPFIRE_OUT=82) */
  advPathsPut(x, z, 1, 82);
}
function advTakeoffPad(x, z) {/* 起飞坪: 3x3 圆石圈中空一格(心放篝火位)(§0.4 #8);
   环随锚点地表嵌平 */
  const y = advPathsTop(x, z) + 1;
  for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    advPathsPutY(x + dx, y, z + dz, 4);
  }
}

/* ---------- K 段路床规格表(K 稿 G.1, 内容坐标书写; 世界=内容+ADV_O) ----------
   lang: cobble=圆石间断铺 | dirt=踩出的道; runs 全含界; gaps=断点空盒
   (留白仅生产档, 非生产档连续铺); diags=斜段端点对(理想线逐点落床); box=申报足迹 */
const ADV_ROADS = [
  {name: '北径W北', lang: 'cobble', runs: [[58, 59, -8, 43], [58, 59, 55, 76]],
    gaps: [[58, 59, 44, 54]], diags: [[61, 76, 59, 74]], box: [58, 61, -8, 76]},
  {name: '南径W南', lang: 'cobble', runs: [[61, 62, 111, 139], [56, 57, 150, 160]],
    gaps: [[56, 62, 140, 149]], diags: [], box: [56, 62, 111, 160]},
  {name: '西径W西', lang: 'cobble',
    runs: [[0, 12, 72, 73], [12, 13, 73, 93], [12, 17, 94, 95], [28, 37, 94, 95],
      [37, 38, 82, 93], [37, 39, 82, 83]],
    gaps: [[18, 27, 94, 95]], diags: [], box: [0, 39, 72, 95]},
  {name: '渡口支径K段', lang: 'cobble',
    runs: [[4, 17, 94, 95], [28, 37, 94, 95]],
    gaps: [[18, 27, 94, 95]], diags: [[0, 88, 4, 94], [37, 95, 38, 92]], box: [0, 38, 88, 95]},
  {name: '内环W环1', lang: 'cobble', runs: [[116, 117, 70, 94], [117, 126, 97, 98]],
    gaps: [], diags: [], box: [116, 126, 70, 98]},
  {name: '内环W环2', lang: 'cobble', runs: [[117, 118, 98, 116]],
    gaps: [], diags: [[117, 116, 102, 125]], box: [102, 118, 97, 125]},
  {name: '内环W环3', lang: 'cobble', runs: [[72, 100, 126, 128]],
    gaps: [], diags: [], box: [72, 100, 126, 128]},
  {name: '内环W环4', lang: 'cobble', runs: [[63, 64, 90, 122]],
    gaps: [], diags: [[72, 126, 64, 122]], box: [63, 72, 90, 126]},
  {name: '内环W环5', lang: 'cobble', runs: [[38, 63, 91, 92], [37, 38, 68, 91]],
    gaps: [], diags: [], box: [37, 63, 68, 92]},
  {name: '内环W环6', lang: 'cobble',
    runs: [[33, 36, 66, 67], [27, 28, 54, 66], [29, 30, 52, 53], [32, 34, 49, 50]],
    gaps: [[29, 33, 54, 55]], diags: [], box: [27, 36, 49, 67]},
  {name: '内环W环7', lang: 'cobble',
    runs: [[33, 34, 35, 48], [34, 56, 34, 35], [57, 58, 12, 34]],
    gaps: [], diags: [], box: [33, 58, 12, 48]},
  {name: '内环W环8', lang: 'cobble', runs: [[58, 90, 10, 11], [101, 102, 10, 11]],
    gaps: [[91, 100, 10, 11]], diags: [[102, 12, 110, 30], [110, 30, 116, 40]],
    box: [58, 116, 10, 40]},
  {name: '内环W环9', lang: 'cobble', runs: [[119, 120, 43, 68]],
    gaps: [], diags: [[116, 40, 119, 43], [120, 68, 116, 70]], box: [116, 120, 40, 70]},
  {name: '内环W环10', lang: 'cobble', runs: [[94, 114, 70, 71]],
    gaps: [], diags: [[114, 71, 113, 73]], box: [93, 114, 70, 73]},
  {name: '外环K段', lang: 'dirt', runs: [], gaps: [],
    diags: [[146, -8, 160, 24]], box: [144, 160, -8, 24]}, /* J5(306,152)到J6(320,184) */
  {name: '石阵支径', lang: 'cobble', runs: [], gaps: [],
    diags: [[132, 106, 160, 112]], box: [132, 160, 106, 112]},
  {name: '南池支径', lang: 'cobble', runs: [[98, 99, 137, 160]],
    gaps: [], diags: [], box: [98, 99, 137, 160]},
  {name: '风车支径', lang: 'cobble', runs: [], gaps: [],
    diags: [[77, 88, 72, 98]], box: [72, 77, 88, 98]},
  {name: '油棚支径', lang: 'cobble', runs: [[140, 141, 59, 73]],
    gaps: [], diags: [], box: [140, 141, 59, 73]},
  {name: '煤坑支径', lang: 'cobble', runs: [[102, 103, 62, 76]],
    gaps: [], diags: [], box: [102, 103, 62, 76]},
  {name: '铁坑支径', lang: 'dirt', runs: [[16, 34, 48, 49], [15, 16, 30, 35], [15, 16, 44, 48]],
    gaps: [[15, 16, 36, 43]], diags: [], box: [15, 34, 30, 49]},
  {name: '北落点床', lang: 'dirt', runs: [[58, 59, -133, -119]], gaps: [], diags: [], box: [58, 59, -133, -119]},
  {name: '西落点床', lang: 'dirt', runs: [[-125, -112, 72, 73]], gaps: [], diags: [], box: [-125, -112, 72, 73]},
  {name: '南落点床', lang: 'dirt', runs: [[56, 57, 272, 285]], gaps: [], diags: [], box: [56, 57, 272, 285]},
];

/* ---------- K 段引导物规格表(K 稿 G.2 节点表 + G.1 断点件, 内容坐标) ----------
   G.2 口径: I-4 冷篝火归 K-12(不另放), I-5 灭灯柱不设(广场已点灯柱归 13)。 */
const ADV_FIRES = [ /* 冷篝火 8 */
  [34, 67], [34, 48], [60, 13], [87, 77], [116, 70], [128, 98], [101, 126], [73, 127],
];
const ADV_LAMPS = [ /* 灭灯柱 9 */
  [38, 67], [32, 48], [62, 13], [115, 45], [112, 77], [124, 97], [99, 126], [71, 127], [62, 56],
];
const ADV_SIGNS = [ /* 路标石 18: [x, z, 顶块主题 id, 垛高 h] */
  [33, 70, 9, 2], [34, 46, 37, 2], [63, 15, 36, 3], [115, 43, 54, 2], [91, 77, 79, 2],
  [110, 77, 36, 2], [129, 97, 17, 2], [100, 125, 8, 2], [74, 129, 60, 2],
  [64, 90, 4, 2], [38, 84, 4, 2], [97, 138, 8, 2], [27, 66, 37, 2], [101, 10, 54, 2],
  [59, 151, 8, 2], [28, 96, 60, 2], [15, 48, 37, 3], [18, 28, 17, 2],
];
const ADV_WAYS = [ /* 家向石 17: [x, z, 显式方向(空串=家锚派生)]; 末三行=落点三石 */
  [36, 68, 'E'], [36, 49, ''], [58, 14, ''], [121, 41, ''], [85, 77, 'W'], [119, 72, ''],
  [126, 97, ''], [102, 127, ''], [70, 125, ''], [99, 138, ''], [58, 42, ''], [90, 10, ''],
  [64, 140, ''], [17, 96, ''], [60, -130, 'S'], [-122, 72, 'E'], [56, 285, 'N'],
];
const ADV_LAND_STONES = [ /* 落点家向石三件(N 稿 G.6 北/西 + S 稿 G.4 南) */
  [60, -130], [-122, 72], [56, 285],
];

/* ---------- 建场写者 ---------- */
function advPathsBandHit(x, z) {/* 四向带足迹命中(advOnOpenLand 同款矩形排除; 160² 档
   K 规格路床行会压进带区——冰湖镜带/T8 西带锁定/SE apron 净空既有钉所迫;
   裸装具无 rect 字段即不排除)。生产档 480 带区贴世界外缘, 与 K 区
   [160,320)² 天然无交, 本排除在生产档零作用。 */
  if (typeof ADV_EDGE_GEOM === 'undefined' || !ADV_EDGE_GEOM) return false;
  const g = ADV_EDGE_GEOM;
  const hits = (r) => !!r && x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;
  return hits(g.north && g.north.rect) || hits(g.south && g.south.rect) ||
      hits(g.west && g.west.rect) || hits(g.east && g.east.rect);
}
function advPathsGate(x, z, worldOnly) {/* 写者门: 世界内; worldOnly=落点件只看世界内 */
  if (x < 0 || z < 0 || x >= WORLD_W || z >= WORLD_D) return false;
  if (worldOnly) return true;
  if (typeof advInKRect !== 'function' || !advInKRect(x, z)) return false;
  if (advPathsBandHit(x, z)) return false; /* 既有带区钉面零破坏(见 advPathsBandHit 注) */
  return !advLandingZoneAt(x, z); /* 落点安全区零触碰(E-1) */
}
function advPathsRoadCell(seg, x, z, diagLine) {/* 路床语言一格(随地表)。
   直段: cobble 间断铺=((x+z)偶格写 4, 奇格零写); 斜段(diagLine): 理想线
   逐点落床不分奇偶——间断铺跳写会让相邻写点距超 1, 理想线 3x3 有床的
   属性断言断档(渡口支径 (2,91) 实测, 红方修测 2026-12-01 首次执行暴露);
   dirt: 顶块草换泥土, 非草皮格零写(advEdgeRewrite 同式语义)。 */
  if (seg.lang === 'cobble') {
    if (diagLine || (x + z) % 2 === 0) advPathsPut(x, z, 0, 4);
  } else if (getBlock(x, advPathsTop(x, z), z) === 1) {
    advPathsPut(x, z, 0, 2); /* 踩出的道: 顶块草换泥土 */
  }
}
function advPathsRoadRect(seg, x1, x2, z1, z2, worldOnly) {/* 矩形域逐格(内容坐标入参) */
  for (let cx = x1; cx <= x2; cx++) {
    for (let cz = z1; cz <= z2; cz++) {
      const x = cx + ADV_O.x;
      const z = cz + ADV_O.z;
      if (!advPathsGate(x, z, worldOnly)) continue;
      advPathsRoadCell(seg, x, z);
    }
  }
}
function advPathsRoadDiag(seg, dx1, dz1, dx2, dz2, worldOnly, runOdd) {/* 斜段: 端点理想线
   逐点落床; 奇格点若属任一 cobble 直段 run 则让位(直段「奇格零写」权威) */
  const ax = dx1 + ADV_O.x;
  const az = dz1 + ADV_O.z;
  const bx = dx2 + ADV_O.x;
  const bz = dz2 + ADV_O.z;
  const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const z = Math.round(az + (bz - az) * t);
    if (!advPathsGate(x, z, worldOnly)) continue;
    if ((x + z) % 2 !== 0 && runOdd && runOdd.has(x + ',' + z)) continue;
    advPathsRoadCell(seg, x, z, true); /* 斜段理想线逐点落床 */
  }
}
function advPathsRoads() {
  /* 断点留白仅生产档(非生产档断点照铺——路床连续铺契约); typeof 守卫裸装载回落同式 */
  const prod = typeof advOnlyProdTier === 'function' ? advOnlyProdTier() : ADV_O.x >= 160;
  /* 全段直段奇格床位集: 斜段理想线逐点落床让位——直段「奇格零写」语义
     权威(北径 diag 端点 (59,74) 奇格在 run2 内, 实测所迫), 偶格照写与
     直段偶格断言同向。 */
  const runOdd = new Set();
  for (const seg of ADV_ROADS) {
    if (seg.lang !== 'cobble') continue;
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let cx = x1; cx <= x2; cx++) {
        for (let cz = z1; cz <= z2; cz++) {
          runOdd.add((cx + ADV_O.x) + ',' + (cz + ADV_O.z));
        }
      }
    }
  }
  for (const seg of ADV_ROADS) {
    const worldOnly = seg.name.indexOf('落点') >= 0; /* 落点三床: 只看在世界内 */
    for (const [x1, x2, z1, z2] of seg.runs) advPathsRoadRect(seg, x1, x2, z1, z2, worldOnly);
    if (!prod) {/* 非生产档: 断点照铺(160² 路床样本契约) */
      for (const [x1, x2, z1, z2] of seg.gaps) advPathsRoadRect(seg, x1, x2, z1, z2, worldOnly);
    }
    for (const [dx1, dz1, dx2, dz2] of seg.diags) advPathsRoadDiag(seg, dx1, dz1, dx2, dz2, worldOnly, runOdd);
  }
}
function advPathsGuides() {/* 引导物落位: 逐格过写者门(件臂可跨进安全区, 门按格判) */
  const landing = new Set(ADV_LAND_STONES.map((p) => p[0] + ',' + p[1]));
  const put = (x, z, up, id, worldOnly) => {
    if (advPathsGate(x, z, worldOnly)) advPathsPut(x, z, up, id);
  };
  for (const [x, z] of ADV_FIRES) {
    const wx = x + ADV_O.x;
    const wz = z + ADV_O.z;
    put(wx, wz, 1, 82, false);
  }
  for (const [x, z] of ADV_LAMPS) {
    const wx = x + ADV_O.x;
    const wz = z + ADV_O.z;
    put(wx, wz, 1, 4, false);
    put(wx, wz, 2, 4, false);
  }
  for (const [x, z, topId, h] of ADV_SIGNS) {
    const wx = x + ADV_O.x;
    const wz = z + ADV_O.z;
    for (let i = 1; i < h; i++) put(wx, wz, i, 4, false);
    put(wx, wz, h, topId, false);
  }
  for (const [x, z, dir] of ADV_WAYS) {
    const wx = x + ADV_O.x;
    const wz = z + ADV_O.z;
    const worldOnly = landing.has(x + ',' + z); /* 落点三石: 只看在世界内 */
    const d = advWayDirAt(wx, wz, dir || undefined);
    if (advPathsGate(wx, wz, worldOnly)) advPathsPut(wx, wz, 1, 4); /* 尖格随锚格地表 */
    for (const [ax, az] of ADV_WAY_ARMS[d]) {
      if (advPathsGate(wx + ax, wz + az, worldOnly)) {
        advPathsPut(wx + ax, wz + az, 1, 4); /* 臂格随各格自身地表(逐格随地表) */
      }
    }
  }
}
function advBuildPaths() {/* 路网与引导物建场总入口(结构件后边缘带与植被前) */
  advPathsRoads();
  advPathsGuides();
}

/* ---------- T15 路床格判定(D3-impl-2 裁定①: D1 §2.2 规则 1「路床永远无树」漏项补接线) ----------
   消费方: adventure-core advPlantNewlandTrees 禁区链(paths-core 后装载, 消费点 typeof 守卫同
   advPathCorridorAt 先例)。枚举与建场写者 advPathsRoads 同口径: 各段 runs 矩形格(非生产档含
   gaps 断点照铺) ∪ 斜段理想线点(奇格点落 cobble 直段 run 内让位), 逐格过写者门 advPathsGate。
   圆石间断铺的奇格(草地棋盘格)同样是路床格——草地能过新区树的「脚下草皮」守卫, 正是漏项所在。
   装载期惰性建一次 Set(表与门皆静态, 建场前后同值); 纯查表零掷点。 */
let advPathsRoadCellsCache = null;
function advPathsRoadCells() {/* → Set<"x,z">(世界坐标), 与 advPathsRoads 落床格逐格同集 */
  if (advPathsRoadCellsCache) return advPathsRoadCellsCache;
  const prod = typeof advOnlyProdTier === 'function' ? advOnlyProdTier() : ADV_O.x >= 160;
  const runOdd = new Set();
  for (const seg of ADV_ROADS) {
    if (seg.lang !== 'cobble') continue;
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let cx = x1; cx <= x2; cx++) {
        for (let cz = z1; cz <= z2; cz++) runOdd.add((cx + ADV_O.x) + ',' + (cz + ADV_O.z));
      }
    }
  }
  const set = new Set();
  const add = (x, z, worldOnly) => {
    if (advPathsGate(x, z, worldOnly)) set.add(x + ',' + z);
  };
  for (const seg of ADV_ROADS) {
    const worldOnly = seg.name.indexOf('落点') >= 0;
    const rect = (x1, x2, z1, z2) => {
      for (let cx = x1; cx <= x2; cx++) {
        for (let cz = z1; cz <= z2; cz++) add(cx + ADV_O.x, cz + ADV_O.z, worldOnly);
      }
    };
    for (const [x1, x2, z1, z2] of seg.runs) rect(x1, x2, z1, z2);
    if (!prod) {
      for (const [x1, x2, z1, z2] of seg.gaps) rect(x1, x2, z1, z2);
    }
    for (const [dx1, dz1, dx2, dz2] of seg.diags) {
      const ax = dx1 + ADV_O.x;
      const az = dz1 + ADV_O.z;
      const bx = dx2 + ADV_O.x;
      const bz = dz2 + ADV_O.z;
      const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const x = Math.round(ax + (bx - ax) * t);
        const z = Math.round(az + (bz - az) * t);
        if ((x + z) % 2 !== 0 && runOdd.has(x + ',' + z)) continue;
        add(x, z, worldOnly);
      }
    }
  }
  advPathsRoadCellsCache = set;
  return set;
}
function advPathsRoadCellAt(x, z) {/* 世界坐标 (x,z) 是否 T15 路床格 */
  return advPathsRoadCells().has(x + ',' + z);
}
function advPathsRoadInCrown(x, z) {/* 立柱位 (x,z) 的冠足印 5×5 缺角(SceneKit.tree / pine 的 rad2
    层削角, 同 adventure-core advForestCrownClear 足印)内含路床格 → 真 = 不可立树(干不落床,
    冠叶亦不落床; 冠足印是冠叶实际落格的超集, 冠叶只落空气格) */
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
      if (advPathsRoadCellAt(x + dx, z + dz)) return true;
    }
  }
  return false;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advBuildPaths, advPathCorridorAt, advLandingZoneAt, advLampPost,
    advHomeWayStone, advSignStone, advColdFire, advTakeoffPad, ADV_TREE_YIELDS,
    advPathsRoadCells, advPathsRoadCellAt, advPathsRoadInCrown};
}
