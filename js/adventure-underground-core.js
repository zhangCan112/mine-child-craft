'use strict';
/* ============================================================
   冒险·地下分区建场 (AdventureUnderground, 术语见 GLOSSARY.md) — 应用层·建场件
   ------------------------------------------------------------
   U 分区(地下)建场件仓的七个入口: 两批总装入口(advBuildUndergroundCarve
   = U 批 A 只掏不加件, 建场序插湖后散矿前; advBuildUndergroundDress
   = U 批 B 硐道口+接口厅+保底矿+液体+道具, 插两坑与山洞之后巢穴建场
   之前——插入位出处 U 稿 B.13 建场序)+五标准件(advBuildAdit 硐道+
   灯房+支架门+保底矿 / advBuildMine 矿场 / advBuildCaveNet 洞穴网 /
   advBuildShaft 3×3 中心柱螺旋井筒 / advBuildSink 落水洞)。
   T-FOR-10 实体化范围: advBuildUndergroundCarve(15 件申报几何, 批 A
   只掏不加件, 全部写入空气 0, 零掷点——几何全确定性, U稿 B.13 盐值节
   「保底矿与富脉按显式坐标表落位, 不掷点」的掏洞版)+advBuildShaft
   (3×3 中心柱螺旋标准件); 其余五入口仍恒等空壳(实体化在 11/12/P1)。
   坐标口径: 几何表按内容坐标书写(= U 稿 480 世界系 − 160, junction-
   registry/loot-registry 同口径), 运行期经 advU10O 读 ADV_O 平移成
   世界坐标写入; 160² 钉档 o=(0,0) 恒等书写值。裸装载回落: 缺 ADV_O
   恒等(内容书写态), 缺 advOnOpenLand 全裁(安全恒等不掏)。
   E-8 逐件门(impl-plan §C): 每件按自己的申报足迹 fp 过 advOnOpenLand
   (世界坐标), 不过则整件不掏——160² 生成 8 件(lampCoal/carTN_C/slopeE/
   ringN/E3/goldE/E4/J2)裁 7 件(lampIron/carTN_I/slopeW/faceW/E1/E2/
   toolRoom; 西厅 TN-I 落西带深水足迹 = E-8 原例), 240² 起全 15 件。
   ADV_U_KEEPOUT 语义(U稿 I.2 :1117-1124): 六非坑行(K-09/K-10/K-11/
   A-DEN/CAVE/K-19)禁入由申报几何自守(15 件足迹与六行无交, 逐件核对
   过); 两坑行(COAL-PIT/IRON-PIT)非全域禁入——I.2 行语义 = 坑下留守
   规则(U稿 B.13 :585-588), E4 在煤坑正下方按站位表掏到 10 是设计
   本意(坑心 2 格内空气顶 12 = 煤坑最低石面 14 − 2)。
   〔裁决中·交界表〕K-10 行(r16, y7..23)南缘 z52 压 E4 走廊(z51..53,
   K-10 心(96,36) 到 (96,51) 距 15 < 16): U稿 B.2 :234 已请「K-10 地下
   部分实际半径控制 ≤13」(r≤13 时距 15 在外), 本件按申报几何全量掏
   E4 不裁格; K-10 行半径收口归交界表票裁(动 adventure-junction-
   registry.js, 非本件)。
   斜边体素化自由度(U稿 B.4 :280 只钉端点/折点/路点/坡率, 内部逐格
   不钉): E1/E2/E3 走廊取 2 宽带(与门口行 2 宽同构, 坡率 ≤1/格),
   E3 折后段(J2 北门向)取 3 宽带(坡 2/格的带间连通); 端点/折点/路点
   逐字申报, 走通由 1 格级 BFS 探针夹住(test/helpers/underground-
   pieces.js advU10Walkable)。
   维度门义务(T-FOR-03 F1 红线, 实体化时防漏门): 凡消费行旗标/档位的
   入口必须带 advDim 门——U 件只在地下图生成, 副本/镇域/体验馆场景
   不得激活(advNestDimOk 同款先例); 本批建场级隔离由七场景快照锁
   兑现(home 变, den/nether/town/desert/snow/swamp 逐字不变,
   test/adventure-core.test.js W1-00)。
   interface: advBuildUndergroundCarve()(U 批 A: 只掏不加件) ·
     advBuildUndergroundDress()(U 批 B, 恒等空壳) · advBuildAdit()(空壳) ·
     advBuildMine()(空壳) · advBuildCaveNet()(空壳) · advBuildShaft()
     (cx, cz, yLo, yHi 内容坐标) · advBuildSink()(空壳)
   依赖(均经全局名, 调用期解析): adventure-core 的 ADV_O(坐标平移)与
     advOnOpenLand(E-8 门), setBlockRaw(写格); 裸装载(单测恒等直证)
     恒等回落见上, 装载零副作用(顶层只有常量表与纯函数)。
   可测性: 零 THREE · 零 DOM · 零 Math.random/SceneKit.rand(掏洞阶段
     零掷点) · 有单测(test/adventure-underground-core.test.js)与建场
     专题(test/adventure-underground-build.test.js)
   ============================================================ */

/* ---------- 装载缝: o 只认 adventure-core 的 ADV_O(单一权威, W1-01
   grep 纪律不抄第二份); 裸装载语境(单测无 adventure-core)恒等回落 =
   内容书写态(junction-registry advJunctionShift 同款, 调用期解析) */
function advU10O() {
  return (typeof ADV_O !== 'undefined') ? ADV_O : {x: 0, z: 0};
}

/* E-8 逐件门: 件足迹闭矩形(世界坐标)过 advOnOpenLand, 不过整件不掏;
   advOnOpenLand 缺席(裸装载)全裁 = 安全恒等。 */
function advU10Gate(fp, o) {
  return typeof advOnOpenLand === 'function' &&
      advOnOpenLand(fp[0] + o.x, fp[1] + o.z, fp[2] + o.x, fp[3] + o.z);
}

/* ---------- 15 件申报几何(U稿 B.1~B.4 抄录, 内容坐标; fp = 足迹闭
   矩形 [x1,z1,x2,z2]; boxes = 空气矩形簇 [x1,z1,x2,z2,y0,y1] 端点含;
   boxes 为 null 的三件经派生器生成——金腔随 E3 坡面, E4 随站位表,
   斜边三条随折线插值) ---------- */
const ADV_U10_PIECES = [
  {id: 'lampCoal', fp: [121, 53, 124, 56], /* U稿 B.1 :185 */
    boxes: [[121, 54, 124, 56, 13, 15], [122, 53, 123, 53, 13, 15]]},
  {id: 'lampIron', fp: [8, 50, 10, 53], /* U稿 B.1 :198 */
    boxes: [[8, 51, 10, 53, 12, 14], [9, 50, 10, 50, 12, 14]]},
  {id: 'carTN_C', fp: [110, 44, 123, 51], /* U稿 B.2 :225-226 南墙整行实心只开南门 */
    boxes: [[110, 44, 123, 50, 13, 15], [110, 51, 111, 51, 13, 15]]},
  {id: 'slopeE', fp: [124, 44, 125, 50], /* U稿 B.2 :228 站位 x284=12 x285=11 */
    boxes: [[124, 44, 124, 45, 12, 14], [124, 49, 124, 50, 12, 14],
      [125, 44, 125, 45, 11, 13], [125, 49, 125, 50, 11, 13]]},
  {id: 'toolRoom', fp: [126, 43, 131, 50], /* U稿 B.2 :229 地板10 空气11~13 */
    boxes: [[126, 43, 131, 50, 11, 13]]},
  {id: 'ringN', fp: [112, 37, 123, 44], /* U稿 B.2 :230-231 巷宽2 中央柱
     x[114,121]z[39,42] 实心不掏+北壁两口 z43|44 */
    boxes: [[112, 42, 113, 43, 13, 15], [112, 40, 113, 41, 12, 14],
      [112, 38, 113, 39, 11, 13], [112, 37, 113, 37, 10, 12],
      [114, 37, 121, 38, 10, 12], [122, 37, 123, 37, 10, 12],
      [122, 38, 123, 39, 11, 13], [122, 40, 123, 41, 12, 14],
      [122, 42, 123, 43, 13, 15], [112, 43, 113, 44, 13, 15],
      [122, 43, 123, 44, 13, 15]]},
  {id: 'carTN_I', fp: [6, 41, 17, 47], /* U稿 B.3 :255-258 三门(支架门 z48 归 11 不掏) */
    boxes: [[6, 41, 16, 46, 11, 13], [9, 47, 10, 47, 11, 13],
      [17, 42, 17, 43, 11, 13], [17, 44, 17, 45, 11, 13]]},
  {id: 'slopeW', fp: [3, 41, 5, 46], /* U稿 B.3 :259 石柱 x[3,5]z[43,44] 实心 */
    boxes: [[3, 41, 3, 42, 9, 11], [3, 45, 3, 46, 9, 11],
      [4, 41, 5, 42, 10, 12], [4, 45, 5, 46, 10, 12]]},
  {id: 'faceW', fp: [0, 41, 2, 46], /* U稿 B.3 :260 地板8 空气9~11 */
    boxes: [[0, 41, 2, 46, 9, 11]]},
  {id: 'E1', fp: [16, 35, 59, 43], /* U稿 B.4 :286 西门→折(36,40)→东北门 */
    boxes: [[58, 35, 59, 36, 3, 5], [16, 42, 17, 43, 11, 13]]},
  {id: 'E2', fp: [16, 44, 77, 53], /* U稿 B.4 :289 东南门→折(54,47)→J2西门 */
    boxes: [[16, 44, 17, 45, 11, 13], [76, 51, 77, 53, 13, 15]]},
  {id: 'E3', fp: [63, 35, 81, 49], /* U稿 B.4 :287 东门→折(76,41)→J2北门 */
    boxes: [[63, 35, 64, 36, 3, 5], [79, 48, 81, 49, 13, 15]]},
  {id: 'goldE', fp: [67, 33, 70, 37], /* U稿 B.4 :288 地板=E3 坡面, 派生 */
    boxes: null},
  {id: 'E4', fp: [83, 51, 111, 53], /* U稿 B.4 :291 站位表逐列, 派生 */
    boxes: null},
  {id: 'J2', fp: [76, 48, 84, 55], /* U稿 B.4 :290 地板12 空气13~15 三门 */
    boxes: [[77, 49, 83, 55, 13, 15], [76, 51, 76, 53, 13, 15],
      [79, 48, 81, 48, 13, 15], [84, 51, 84, 53, 13, 15]]},
];

/* ---------- E4 站位表(U稿 B.4 :291 逐字): 内容 x84→13 · 85~86→12 ·
   87~88→11 · 89~102→10 · 103~104→11 · 105~106→12 · 107~111→13;
   每列掏空气 [站位, 站位+2] × z[51,53](坑下留守与叠置留厚由表自带) */
function advU10E4StandY(x) {
  if (x === 84) return 13;
  if (x <= 86) return 12;
  if (x <= 88) return 11;
  if (x <= 102) return 10;
  if (x <= 104) return 11;
  if (x <= 106) return 12;
  return 13;
}
function advU10E4Boxes() {
  const out = [];
  for (let x = 84; x <= 111; x++) {
    const y = advU10E4StandY(x);
    out.push([x, 51, x, 53, y, y + 2]);
  }
  return out;
}

/* ---------- 金腔-E 盲龛(U稿 B.4 :288): 4×4 腔 2 高(净空恰 2), 地板与所在
   x 的 E3 路面石头层共面(空气起 = E3 站位 4/5/5/6, 站位 4~6, 平接无落差;
   坡率出处 B.4 :287 每 2 格 +1), 开口 (68..69, z37) 2 宽 2 高接 E3 走道 */
const ADV_U10_GOLD_FLOORS = [4, 5, 5, 6];
function advU10GoldBoxes() {
  const out = [];
  for (let i = 0; i < 4; i++) {
    for (let z = 33; z <= 36; z++) {
      out.push([67 + i, z, 67 + i, z,
        ADV_U10_GOLD_FLOORS[i], ADV_U10_GOLD_FLOORS[i] + 1]);
    }
  }
  out.push([68, 37, 69, 37, 5, 6]);
  return out;
}

/* ---------- 斜边走廊体素化(端点/折点/路点钉死, 内部自由度收在这):
   沿 x 逐列对折线站点线性插值取中线 zc(Math.round 半数向上, 确定),
   带 wide(2 = [zc, zc+1], 与门口行 2 宽同构; 3 = [zc-1, zc+1], 供
   坡 2/格段带间连通), 钳进件足迹 z 域, 每列掏空气 [站位, 站位+2]。
   站位逐列差 ≤1(1 格级), 站点处 zc/坡率与申报一致。 */
function advU10StripBoxes(stations, standY, zLo, zHi, wide) {
  const out = [];
  const xLo = stations[0][0];
  const xHi = stations[stations.length - 1][0];
  for (let x = xLo; x <= xHi; x++) {
    let zc = null;
    for (let s = 0; s + 1 < stations.length; s++) {
      const a = stations[s];
      const b = stations[s + 1];
      if (x >= a[0] && x <= b[0]) {
        zc = Math.round(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
        break;
      }
    }
    if (zc === null) continue;
    const z1 = Math.max(zLo, wide === 3 ? zc - 1 : zc);
    const z2 = Math.min(zHi, zc + 1);
    if (z2 < z1) continue;
    const y = standY(x);
    out.push([x, z1, x, z2, y, y + 2]);
  }
  return out;
}

/* E1 站位: 东北门 11 → 西门 3, 每 5 格 −1(U稿 :286 西行向每 5 格 +1);
   x23..25 坑下下沉 −1(铁坑心(24,44) d≤2 留守: 空气顶 ≤ 最低石面 13 − 2,
   U稿 B.13 :588, E4 沉 10 同款先例) */
function advU10E1StandY(x) {
  const dip = (x >= 23 && x <= 25) ? 1 : 0;
  return Math.max(3, Math.min(11, 11 - Math.floor((x - 16) / 5))) - dip;
}
/* E2 站位: 东南门 11 → J2 西门 13(x37/x58 两级, U稿 :289); x22..26 过
   铁坑心下沉 11→10→9→10→11(坑下留守同上, 坡率仍 1 格级) */
function advU10E2StandY(x) {
  if (x <= 21) return 11;
  if (x === 22) return 10;
  if (x <= 25) return 9;
  if (x === 26) return 10;
  return Math.min(13, 11 + Math.floor((x - 16) / 21));
}
/* E3 站位: 东门 3 → 折点(76,41) 9(每 2 格 +1, U稿 :287) → 北门 13
   (折后 4 列每格 +1) */
function advU10E3StandY(x) {
  return x <= 76 ? 3 + Math.floor((x - 63) * 6 / 13) : 9 + (x - 76);
}

/* 折线站点 [x, zc](经由路点核对: E1 (50,38)(40,39)(31,41)(21,42);
   E2 (28,45)(39,46)(49,47)(58,48)(67,50)(75,52); E3 折=路点 (76,41)) */
const ADV_U10_E1_LINE = [[16, 42], [20, 42], [24, 41], [28, 41], [32, 40],
  [36, 40], [38, 39], [42, 38], [46, 38], [50, 37], [53, 36], [56, 36],
  [59, 35]];
const ADV_U10_E2_LINE = [[16, 44], [20, 45], [24, 45], [28, 45], [33, 46],
  [38, 46], [43, 46], [48, 47], [54, 47], [58, 48], [62, 48], [66, 50],
  [70, 50], [74, 52], [77, 52]];
const ADV_U10_E3A_LINE = [[63, 35], [65, 36], [67, 37], [69, 38], [71, 39],
  [73, 40], [75, 41], [76, 41]];
const ADV_U10_E3B_LINE = [[76, 41], [77, 43], [78, 45], [79, 47], [80, 48]];

/* 派生件 boxes 组装: 静态簇 + 斜边走廊(E3 折后段 3 宽) */
function advU10PieceBoxes(p) {
  if (p.id === 'goldE') return advU10GoldBoxes();
  if (p.id === 'E4') return advU10E4Boxes();
  const out = p.boxes.slice();
  if (p.id === 'E1') {
    out.push(...advU10StripBoxes(ADV_U10_E1_LINE, advU10E1StandY, 35, 43, 2));
  } else if (p.id === 'E2') {
    out.push(...advU10StripBoxes(ADV_U10_E2_LINE, advU10E2StandY, 44, 53, 2));
  } else if (p.id === 'E3') {
    out.push(...advU10StripBoxes(ADV_U10_E3A_LINE, advU10E3StandY, 35, 49, 2));
    out.push(...advU10StripBoxes(ADV_U10_E3B_LINE, advU10E3StandY, 35, 49, 3));
  }
  return out;
}

/* 单簇掏空: 全部写空气 0(批 A 只掏不加件; 目标格在掏洞时点全为实心
   石头——本入口在 advBaseTerrain/advBuildLake 之后、advScatterOres
   之前, U稿 B.13 建场序①) */
function advU10CarveBox(b, o) {
  for (let x = b[0]; x <= b[2]; x++) {
    for (let z = b[1]; z <= b[3]; z++) {
      for (let y = b[4]; y <= b[5]; y++) {
        setBlockRaw(x + o.x, y, z + o.z, 0);
      }
    }
  }
}

function advBuildUndergroundCarve() {/* U 批 A: 只掏不加件(湖后散矿前, U稿
   B.13); E-8 逐件门不过则整件不掏(160² 生成 8 件裁 7 件, 240² 起全 15) */
  const o = advU10O();
  for (const p of ADV_U10_PIECES) {
    if (!advU10Gate(p.fp, o)) continue;
    for (const b of advU10PieceBoxes(p)) advU10CarveBox(b, o);
  }
}

/* ---------- 3×3 中心柱螺旋井筒标准件: 签名 (cx, cz, yLo, yHi) 内容
   坐标; 环位顺时针起北 N,NE,E,SE,S,SW,W,NW, 位 i 掏空气 [yLo+i+1, yHi]
   (踏面 yLo+i 不掏 = 1 格级螺旋), 中心柱不掏, 足迹恰 3×3, 只掏不加件 */
const ADV_U10_SHAFT_RING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1],
  [-1, 1], [-1, 0], [-1, -1]];
function advBuildShaft(cx, cz, yLo, yHi) {
  const o = advU10O();
  const wx = cx + o.x;
  const wz = cz + o.z;
  for (let i = 0; i < 8; i++) {
    for (let y = yLo + i + 1; y <= yHi; y++) {
      setBlockRaw(wx + ADV_U10_SHAFT_RING[i][0], y, wz + ADV_U10_SHAFT_RING[i][1], 0);
    }
  }
}

function advBuildUndergroundDress() {/* U 批 B: 硐道口+接口厅+保底矿+液体+
   道具(两坑与山洞后, U稿 B.13); 恒等空壳, 实体化在 T-FOR-11/12 */
}

function advBuildAdit() {/* 标准件: 硐道+灯房+支架门+保底矿; 恒等空壳(T-FOR-11) */
}

function advBuildMine() {/* 标准件: 矿场(车场/环巷/支架/轨道); 恒等空壳(T-FOR-12) */
}

function advBuildCaveNet() {/* 标准件: 洞穴网(折线隧道+岔口厅+盲龛); 恒等空壳(P1) */
}

function advBuildSink() {/* 标准件: 落水洞(干井口+水垫+浅阶); 恒等空壳(P1) */
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advBuildUndergroundCarve, advBuildUndergroundDress,
    advBuildAdit, advBuildMine, advBuildCaveNet, advBuildShaft, advBuildSink};
}
