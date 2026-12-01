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
   (3×3 中心柱螺旋标准件)。
   T-FOR-11 实体化范围(U 批 B, impl-plan §B.3 :273-277/E-9/E-10):
   advBuildUndergroundDress 总装+advBuildAdit 标准平硐件掏面×2(煤/铁)+
   advGuaranteeOre/advVein 两矿位新口(唯一写方块口 = advTryOre, 自动进
   advOreSpots 白名单/生态恢复 C 通道)。分段契约(Dress 入口本票先立,
   T-FOR-12 往里追加道具段; U稿 B.13 批 B 建场序 两坑与山洞后巢穴前):
   本票段 = 硐道口/接口厅/保底矿/富脉/金腔;
   〔T-FOR-12 道具段追加位: 支架/轨道/灯/门扇门框/箱/引导物〕
   (恒等面收窄为 advBuildCaveNet/advBuildSink=P1 两入口)。
   坐标口径: 几何表按内容坐标书写(= U 稿 480 世界系 − 160, junction-
   registry/loot-registry 同口径), 运行期经 advU10O 读 ADV_O 平移成
   世界坐标写入; 160² 钉档 o=(0,0) 恒等书写值。裸装载回落: 缺 ADV_O
   恒等(内容书写态), 缺 advOnOpenLand 全裁(安全恒等不掏)。
   E-8 逐件门(impl-plan §C): 每件按自己的申报足迹 fp 过 advOnOpenLand
   (世界坐标), 不过则整件不掏——160² 生成 8 件(lampCoal/carTN_C/slopeE/
   ringN/E3/goldE/E4/J2)裁 7 件(lampIron/carTN_I/slopeW/faceW/E1/E2/
   toolRoom; 西厅 TN-I 落西带深水足迹 = E-8 原例), 240² 起全 15 件。
   批 B 六件同门分档(T-FOR-11): 160² 生成煤硐/TN-V 接口厅/金腔/U-01 富脉域,
   裁铁硐与 U-02 富脉域(西带足迹, E-8 原例同款), 240² 起全六件。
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
     advBuildUndergroundDress()(U 批 B: 硐道口+接口厅+保底矿+富脉+金腔
     +T12 道具段[矿场件/硐道道具/TN-V 导视]) · advBuildAdit()(标准平硐件
     掏面×2) · advGuaranteeOre(candidates, id, min)(保底矿口: 显式坐标表
     零掷点) · advVein(candidates, id, quota, salt)(富脉口: 散斑盐 9401) ·
     advBuildMine()(矿场道具段: 车场/环巷/工具房/掌子面支架轨道灯箱引导
     物, 12) · advBuildCaveNet()(空壳, P1) · advBuildShaft()
     (cx, cz, yLo, yHi 内容坐标) · advBuildSink()(空壳, P1)
   依赖(均经全局名, 调用期解析): adventure-core 的 ADV_O(坐标平移)与
     advOnOpenLand(E-8 门), setBlockRaw/getBlock(写格/读格), advTryOre
     (矿位唯一写口+白名单记账), advContentRand(内容坐标散列, 富脉散斑);
     裸装载(单测恒等直证)恒等回落见上, 装载零副作用(顶层只有常量表与纯函数)。
   可测性: 零 THREE · 零 DOM · 建场零全局随机源(掷点只走
     SceneKit.rand/advContentRand; 保底矿按显式坐标表落位零掷点, 富脉散斑
     盐恒 9401——U稿 B.13 盐值节) · 有单测
     (test/adventure-underground-core.test.js)与建场专题
     (test/adventure-underground-build.test.js,
     test/adventure-underground-dress-build.test.js)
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

/* ============ T-FOR-11 批 B(两坑山洞后, U稿 B.13 建场序) ============
   掏两条新手硐道口与 TN-V 接口厅 → 落保底矿/富脉/金腔(唯一写方块口 =
   advTryOre, 自动进 advOreSpots 白名单/生态恢复 C 通道)。
   分段契约(Dress 本票先立, T-FOR-12 往里追加道具段): 本票段 = 硐道口/
   接口厅/保底矿/富脉/金腔;
   〔T-FOR-12 道具段追加位: 支架/轨道/灯/门扇门框/箱/引导物〕
   (U稿 B.13 批 B 道具行: 支架 · 轨道 · 灯 · 门扇门框 · 箱 · 引导物)。
   掷点面: 保底矿按显式坐标表落位零掷点(U稿 B.13 盐值节); 富脉散斑掷点走
   advContentRand(世界坐标入参内容坐标散列, W1c-02b), 盐恒 9401(U稿 B.13
   盐值表); 零全局随机源。E-8 逐件门: 六件各按申报足迹 fp 过 advU10Gate
   (世界坐标), 不过整件不掏不落(160² 生成煤硐/TN-V/金腔/U-01 富脉域, 裁
   铁硐与 U-02 富脉域——西带足迹; 240² 起全六件)。维度门: 本批只在 home
   建场序内被 advBuildWorld 调用, 建场级隔离由七场景快照锁兑现(W1-00)。 */

/* 六件申报足迹(内容坐标闭矩形 [x1,z1,x2,z2]; 硐道件含两壁保底矿带, 金腔含
   腔壁一圈, 富脉域 = 矿场壁面带(U稿 B.15 表 2 落位域); 与建场专题判据表
   T11_FP 同源同值) */
const ADV_T11_FP = {
  aditCoal: [105, 51, 123, 54], /* U稿 B.1 :183-186 敞槽+下坡 z52..53 + 两壁 z51/z54 */
  aditIron: [8, 48, 25, 51], /* U稿 B.1 :196-200 敞槽+下坡 z49..50 + 两壁 z48/z51 */
  tnv: [59, 33, 63, 38], /* U稿 B.4 :284-285 接口厅 x[219,223]z[193,198] 减 160 */
  gold: [66, 32, 71, 37], /* U稿 B.4 :288 金腔-E x[227,230]z[193,196]+开口 z197 + 壁一圈 */
  veinU01: [109, 36, 126, 51], /* U稿 B.2 :213/:216 U-01 车场/北环巷/东坡壁面带 */
  veinU02: [0, 40, 17, 47], /* U稿 B.3 :243/:246 U-02 车场/两坡/西掌子面壁面带 */
};

/* 站位表(U稿 B.1 :184/:197 逐字, 内容坐标): 煤硐敞槽 x105..107(地板 20/
   站位 21)下坡 x108..123 每 2 格降 1; 铁硐敞槽 x24..25(地板 19/站位 20)
   下坡 x9..23 向西降 */
function advT11CoalStandY(x) {
  if (x <= 107) return 21;
  if (x <= 109) return 20;
  if (x <= 111) return 19;
  if (x <= 113) return 18;
  if (x <= 115) return 17;
  if (x <= 117) return 16;
  if (x <= 119) return 15;
  if (x <= 121) return 14;
  return 13;
}
function advT11IronStandY(x) {
  if (x >= 22) return 20;
  if (x === 21) return 19;
  if (x === 20) return 18;
  if (x === 19) return 17;
  if (x >= 17) return 16;
  if (x >= 15) return 15;
  if (x >= 13) return 14;
  if (x >= 11) return 13;
  return 12;
}

/* 标准平硐件掏面(U稿 B.1 标准平硐件 1): 敞槽段 = 坑壁切口削平(无顶天光直射,
   地板补石保持实心——坑下留守「敞槽或 ≥2 格实心盖」两剖面之一, U稿 B.13),
   下坡段站位表逐列空气 [站位, 站位+2], 支架门洞 1 宽×2 高(门框柱/门楣不掏
   不加——归 12)。煤/铁各自 E-8 逐件门; 内容坐标书写, 经 o 平移写世界格。 */
function advT11CarveAdit(kind, o) {
  const coal = kind === 'coal';
  if (!advU10Gate(coal ? ADV_T11_FP.aditCoal : ADV_T11_FP.aditIron, o)) return;
  const z1 = coal ? 52 : 49;
  const xLo = coal ? 105 : 9;
  const xHi = coal ? 123 : 25;
  const openLo = coal ? 105 : 24; /* 敞槽段 x 域: 煤 105..107 · 铁 24..25 */
  const openHi = coal ? 107 : 25;
  const openY = coal ? 21 : 20; /* 敞槽段空气底(地板 = openY−1) */
  const standY = coal ? advT11CoalStandY : advT11IronStandY;
  for (let x = xLo; x <= xHi; x++) {
    const open = x >= openLo && x <= openHi;
    const yLo = open ? openY : standY(x);
    for (let z = z1; z <= z1 + 1; z++) {
      for (let y = yLo; y <= yLo + 2; y++) {
        setBlockRaw(x + o.x, y, z + o.z, 0);
      }
      if (open && getBlock(x + o.x, yLo - 1, z + o.z) === 0) {
        setBlockRaw(x + o.x, yLo - 1, z + o.z, 3); /* 削平切口地板补石(air 才补) */
      }
    }
  }
  const mx = coal ? 122 : 9; /* 支架门洞(U稿 B.1 :186 煤 (282,13~14,211) ·
      :200 铁 (169,12~13,208); (170,·,208)/(8,·,48) 石壁与门楣保持不掏) */
  const mz = coal ? 51 : 48;
  const myLo = coal ? 13 : 12;
  for (let y = myLo; y <= myLo + 1; y++) {
    setBlockRaw(mx + o.x, y, mz + o.z, 0);
  }
}

/* TN-V 接口厅(U稿 B.4 :284-285): z=193(内容 33)一行空气 2..4 地板 1 实心
   (= A-CAVE-END 站位行); z=194..198(内容 34..38)空气 3..5 地板 2 实心;
   z≤32 零写入(穴室不动, I.1 :1099); 幽光/路标石/冷篝火/家向石不加(归 12);
   厅西/东壁 x58/x64 不掏(西门 E1 与东门 E3 的穿壁行归批 A 的 E1/E3 件) */
function advT11CarveTnv(o) {
  if (!advU10Gate(ADV_T11_FP.tnv, o)) return;
  for (let x = 59; x <= 63; x++) {
    for (let y = 2; y <= 4; y++) setBlockRaw(x + o.x, y, 33 + o.z, 0);
    if (getBlock(x + o.x, 1, 33 + o.z) === 0) setBlockRaw(x + o.x, 1, 33 + o.z, 3);
    for (let z = 34; z <= 38; z++) {
      for (let y = 3; y <= 5; y++) setBlockRaw(x + o.x, y, z + o.z, 0);
      if (getBlock(x + o.x, 2, z + o.z) === 0) setBlockRaw(x + o.x, 2, z + o.z, 3);
    }
  }
}

/* 保底煤候选(U稿 B.1 :190 逐字, 内容坐标): z=211 壁 7 · z=214 壁 7
   (全部在 y14~19 ⊂ 煤带 y12~20)+ 候补 = 同列脚高格(站位−1)。
   (282,14,211)=(122,14,51) 与支架门洞声明(U稿 :186, 本件掏空 1宽×2高)重叠:
   申报空气优先, 落位前摘除(真件由 advTryOre 石头门天然承担, 显式摘除使
   门洞位不依赖运行期读格) */
function advT11CoalOreCands() {
  const eyes = [
    [110, 19], [112, 19], [114, 18], [116, 17], [118, 16], [120, 15], [122, 14],
    [111, 19], [113, 19], [115, 18], [117, 17], [119, 16], [121, 15], [123, 14],
  ];
  const out = [];
  for (let i = 0; i < eyes.length; i++) {
    out.push([eyes[i][0], eyes[i][1], i < 7 ? 51 : 54]);
  }
  for (let i = 0; i < eyes.length; i++) {
    out.push([eyes[i][0], advT11CoalStandY(eyes[i][0]) - 1, i < 7 ? 51 : 54]);
  }
  return out.filter((c) => !(c[0] === 122 && c[1] === 14 && c[2] === 51));
}

/* 保底铁候选(U稿 B.1 :204 逐字, 内容坐标): z=208 壁 7 · z=211 壁同高 6 格
   (候选 13, 全部在 y13~16 ⊂ 铁带 y6~16)+ 候补 = 同列脚高格(站位−1) */
function advT11IronOreCands() {
  const wall48 = [[16, 16], [15, 16], [14, 16], [13, 15], [12, 15], [11, 14], [10, 14]];
  const wall51 = [[16, 16], [15, 16], [14, 15], [13, 15], [12, 14], [11, 14]];
  const out = [];
  for (const [x, y] of wall48) out.push([x, y, 48]);
  for (const [x, y] of wall51) out.push([x, y, 51]);
  for (const [x] of wall48) out.push([x, advT11IronStandY(x) - 1, 48]);
  for (const [x] of wall51) out.push([x, advT11IronStandY(x) - 1, 51]);
  return out;
}

function advGuaranteeOre(candidates, id, min) {/* 保底矿口(impl-plan §B.3): 显式
   内容坐标表按表序逐位经 advTryOre(内部过 ADV_O 平移)补足 min 为止——
   候选已是目标矿种计入保底账不重镶, 失败(非石头/越表)跳下一位, 表尽则
   尽力补; 零掷点(U稿 B.13 盐值节「保底矿与富脉按显式坐标表落位, 不掷点」)。
   成败判定走落位后回读(advTryOre 现网签名无返回值) */
  const o = advU10O();
  let n = 0;
  for (const c of candidates) {
    if (n >= min) break;
    const wx = c[0] + o.x;
    const wz = c[2] + o.z;
    if (getBlock(wx, c[1], wz) === id) {
      n++; /* 既有同种矿计入保底(不重镶) */
      continue;
    }
    advTryOre(wx, c[1], wz, id);
    if (getBlock(wx, c[1], wz) === id) n++;
  }
}

function advVein(candidates, id, quota, salt) {/* 富脉口(U稿 B.15 表 2): 候选表
   位经 advContentRand(世界坐标入参内容坐标散列, W1c-02b)散斑掷点(盐恒
   9401, U稿 B.13 盐值表「掷点只决定候选位里取哪些补足」), 中选轮+补位轮
   都只经 advTryOre 写格, 恰达 quota(viable 不足则尽力补); 既有同种矿不计
   配额(配额=新落位数); 双跑逐格相同。成败判定走落位后回读(advTryOre
   现网签名无返回值) */
  const o = advU10O();
  const place = (c) => {
    const wx = c[0] + o.x;
    const wz = c[2] + o.z;
    if (getBlock(wx, c[1], wz) === id) return false;
    advTryOre(wx, c[1], wz, id);
    return getBlock(wx, c[1], wz) === id;
  };
  let n = 0;
  const rest = [];
  for (const c of candidates) {
    if (n >= quota) break;
    if (advContentRand(c[0] + o.x, c[2] + o.z, salt) < 0.5 && place(c)) {
      n++;
      continue;
    }
    rest.push(c);
  }
  for (const c of rest) {
    if (n >= quota) break;
    if (place(c)) n++;
  }
}

/* 富脉候选自造(U稿 B.15 表 2 落位域): 域内石头壁格 = 四水平邻至少一格被掏
   出空气的石头格, y 收进矿带(煤 12~15 · 铁 9~13), 内容坐标表序 x→z→y 升序。
   excl = 门框格排除表(内容坐标 [x,y,z] 列表): S-U16 门框优先于 B.13 矿批
   ——门框柱/门楣格自候选域除名, 落位矿不被道具段门框直覆(拦截申报面;
   建场① 差分锁钉死富脉落位=集成态逐格, 候选域扣减只此一处, 道具段
   回填邻格的埋矿面归道具选址让位, 不动矿批) */
function advT11VeinCands(fp, yLo, yHi, excl) {
  const o = advU10O();
  const out = [];
  for (let x = fp[0]; x <= fp[2]; x++) {
    for (let z = fp[1]; z <= fp[3]; z++) {
      for (let y = yLo; y <= yHi; y++) {
        const wx = x + o.x;
        const wz = z + o.z;
        if (getBlock(wx, y, wz) !== 3) continue;
        if (getBlock(wx - 1, y, wz) !== 0 && getBlock(wx + 1, y, wz) !== 0 &&
            getBlock(wx, y, wz - 1) !== 0 && getBlock(wx, y, wz + 1) !== 0) continue;
        if (excl && excl.some((c) => c[0] === x && c[1] === y && c[2] === z)) continue;
        out.push([x, y, z]);
      }
    }
  }
  return out;
}

/* 富脉门框格排除表(S-U16 × B.15 表 2, 内容坐标): 煤门 门框柱 (121,13..15,51)
   +门楣 (122,15,51) ∈ veinU01; 铁门 门框柱 (8,12..14,48)+门楣 (9,14,48)
   (铁侧四格在 veinU02 扫描带外一行, 照排以保两门同构, 声明性防御) */
const T12_VEIN_DOOR_CELLS = {
  coal: [[121, 13, 51], [121, 14, 51], [121, 15, 51], [122, 15, 51]],
  iron: [[8, 12, 48], [8, 13, 48], [8, 14, 48], [9, 14, 48]],
};

/* 金腔-E 壁矿 6~10(U稿 B.4 :272/B.15 表 2): 金落腔壁环格(腔列四水平邻,
   眼高 = 腔空气带同层 FLOORS=[4,5,5,6]), 全经 advTryOre; 先盘点腔壁既有金
   (散布矿可能已落位), 补至 8 且总量钳 10(散布撞腔壁罕见, 钳位保 6~10 窗);
   环格北缘 z32 列摘除(U 不进 z≤192, 穴室北界 I.1 :1099); 成败判定走落位
   后回读(advTryOre 现网签名无返回值) */
function advT11GoldWallOre(o) {
  if (!advU10Gate(ADV_T11_FP.gold, o)) return;
  const seen = new Set();
  const ring = [];
  for (let i = 0; i < 4; i++) {
    const cx = 67 + i;
    for (let z = 33; z <= 36; z++) {
      const nb = [[cx - 1, z], [cx + 1, z], [cx, z - 1], [cx, z + 1]];
      for (const [nx, nz] of nb) {
        if (nz <= 32) continue; /* U 不进 z≤192(穴室北界, I.1 :1099) */
        if (nx >= 67 && nx <= 70 && nz >= 33 && nz <= 36) continue; /* 腔体自身格非壁(壁=环, 空气带由批 A 已掏) */
        for (let y = ADV_U10_GOLD_FLOORS[i]; y <= ADV_U10_GOLD_FLOORS[i] + 1; y++) {
          const k = nx + ',' + y + ',' + nz;
          if (!seen.has(k)) {
            seen.add(k);
            ring.push([nx, y, nz]);
          }
        }
      }
    }
  }
  let n = 0;
  for (const [x, y, z] of ring) {
    if (getBlock(x + o.x, y, z + o.z) === 38) n++;
  }
  const want = Math.min(8, 10 - n); /* 目标总量 8, 含既有金钳 10 */
  for (const [x, y, z] of ring) {
    if (n >= want) break;
    const wx = x + o.x;
    const wz = z + o.z;
    if (getBlock(wx, y, wz) !== 3) continue;
    advTryOre(wx, y, wz, 38);
    if (getBlock(wx, y, wz) === 38) n++;
  }
}

/* 落矿段(U稿 B.13 批 B): 保底矿→富脉→金腔, 各件 E-8 逐件门同掏段; 探针
   配额: 保底煤 12/保底铁 8(U稿 B.1 :163/:204), 富脉煤 40/铁 30(U稿 B.15
   表 2 【定】), 金腔金 6~10(B.4 :272) */
function advT11PlaceOres(o) {
  if (advU10Gate(ADV_T11_FP.aditCoal, o)) {
    advGuaranteeOre(advT11CoalOreCands(), 36, 12);
  }
  if (advU10Gate(ADV_T11_FP.aditIron, o)) {
    advGuaranteeOre(advT11IronOreCands(), 37, 8);
  }
  if (advU10Gate(ADV_T11_FP.veinU01, o)) {
    advVein(advT11VeinCands(ADV_T11_FP.veinU01, 12, 15, T12_VEIN_DOOR_CELLS.coal),
        36, 40, 9401);
  }
  if (advU10Gate(ADV_T11_FP.veinU02, o)) {
    advVein(advT11VeinCands(ADV_T11_FP.veinU02, 9, 13, T12_VEIN_DOOR_CELLS.iron),
        37, 30, 9401);
  }
  advT11GoldWallOre(o);
}

function advBuildAdit() {/* 标准平硐件×2(U稿 B.1): 硐道掏面(敞槽削平段+下坡段
    站位表+支架门洞)——煤/铁各自 E-8 逐件门; 灯房/支架/轨道/门扇门框等道具
    段归 T-FOR-12, 本件只掏不加件; 保底矿随 Dress 落矿段按同件门落位 */
  const o = advU10O();
  advT11CarveAdit('coal', o);
  advT11CarveAdit('iron', o);
}

function advBuildUndergroundDress() {/* U 批 B 总装(两坑与山洞后巢穴建场前,
    U稿 B.13 批 B): 内序 = 掏(两条新手硐道口+TN-V 接口厅)→落矿(保底矿/
    富脉/金腔, 全经 advTryOre)→道具(T12 分段契约: 落矿段先于道具段——
    建场序 保底矿富脉金腔→道具, 桩记录序专测执法)。
    〔T-FOR-12 道具段: 矿场件 advBuildMine + 硐道道具×2 + TN-V 导视;
    支架/轨道/灯/门扇门框/箱/引导物全结构件直写, 落位序 = 矿场→硐道→
    导视(箱在矿后由分段契约测钉)。〕 */
  const o = advU10O();
  advBuildAdit(); /* 掏段: 标准平硐件掏面×2(煤/铁) */
  advT11CarveTnv(o); /* 掏段: TN-V 接口厅 */
  advT11PlaceOres(o); /* 落矿段 */
  advBuildMine(); /* 道具段: 矿场件(U-01 车场/工具房 + U-02 车场/掌子面) */
  advT12AditProps('coal', o); /* 道具段: 煤硐硐道道具(支架门/火把/灯房/轨道) */
  advT12AditProps('iron', o); /* 道具段: 铁硐硐道道具(同构) */
  advT12TnvProps(o); /* 道具段: TN-V 导视五件 */
  advT12LampChests(o); /* 道具段: 灯房真宝箱×2 收尾——矿种写(保底矿/富脉/
      金腔/路标石主题顶)全部先于箱写(Dress 分段契约: 记录序 矿种写 < 箱写) */
}

/* ============ T-FOR-12 地下道具层(矿场件, impl-plan §B.3 :279-282) ============
   U稿 B.1 标准平硐件 3~8 + B.2/B.3 矿场件 + B.4 TN-V 导视 + G.2/G.3 引导
   物与冷篝火 + D.3 巢位行(行在 adventure-core ADV_NESTS, 腔体由本段负责
   U-01/U-02 两处, custom 跳丘)。坐标书写 = 内容坐标(U稿 480 系减 160),
   与红方单一权威申报表 test/helpers/t12-spec-tables.js 同源同值(js 面不
   require 测试件, 本段表 = 写者侧, 桩/建场两测件按表对账)。
   写格纪律: 道具全结构件直写(advT12Put = setBlockRaw 直写), 禁走
   advTryOre(白名单账面 = T11 态零增量, T15 路碑先例); 全显式坐标零掷点。
   E-8 逐件门: 每件按申报足迹过 advU10Gate(世界坐标), 不过整件不落
   (160² 放行 carTN_C/aditCoal/lampCoal/tnv/ringN, 裁 aditIron/lampIron/
   carTN_I/slopeW/faceW/toolRoom; 240² 起全件)。裸装载回落: 缺 PrefabKit
   支架整件跳过(t11 桩未注入, 装配缝护栏)、缺 advLootRegister 只落格不
   登记(安全恒等)。落地序(件内): 轨道→支架→其余件→引导物(同格让位:
   引导石压轨尖格, 矿场家向石臂与车场轨交叠 2 格有意嵌平)。 */

/* 十域申报足迹(内容坐标闭矩形; = t12-spec-tables T12_FP 同值, 支架/
   家向石嵌壁包络已含; slopeE 两坡无道具不设门) */
const ADV_T12_FP = {
  aditCoal: [105, 50, 123, 54],
  aditIron: [8, 48, 25, 54],
  lampCoal: [121, 53, 124, 57],
  lampIron: [8, 50, 10, 54],
  carTN_C: [110, 43, 123, 51],
  ringN: [112, 37, 123, 44],
  carTN_I: [6, 40, 17, 47],
  faceW: [0, 40, 2, 47],
  toolRoom: [126, 42, 131, 51],
  tnv: [59, 33, 63, 38],
};

/* 道具格唯一写入: setBlockRaw 直写不改账(结构件直写不记账)。
   轨道 id 沿革: 一轮票面 98, 二轮合并与 T-16 白桦两件(98/99)撞号让位改 100
   (F.3 顺延; 本文件 require 装载不入 config 词法, 轨道写入用字面量), 下同。 */
function advT12Put(x, y, z, id, o) {
  setBlockRaw(x + o.x, y, z + o.z, id);
}

/* 支架可用性: PrefabKit 在册才落(t11 桩域缺件整件跳过, 裸装载回落缝) */
function advT12KitOk() {
  return typeof PrefabKit !== 'undefined';
}

/* 矿用支架一句落位(P-U01 经 PrefabKit, 蓝图行 prefab-kit 'mine-support'
   :1756, 缺省 ids {post:5, beam:6, brace:89}): 锚 y=柱脚层(踩面), face
   'south' = 梁横跨 x(沿 x 长边布置), face 'west' = 梁横跨 z(沿 z 巷道
   横跨, span3 时两柱各嵌一壁)。v 直传蓝图变档(span/heavy/broken)。 */
function advT12Support(x, y, z, o, v) {
  PrefabKit.place('mine-support', x + o.x, y, z + o.z, v);
}

/* 箱落位: setBlockRaw 72 + advLootRegister 只报编号(id 查 ADV_LOOT_CHESTS,
   坐标与档不抄第二份); 登记缺件域安全跳过(裸装载回落) */
function advT12Chest(id, x, y, z, o) {
  advT12Put(x, y, z, 72, o);
  if (typeof advLootRegister === 'function') advLootRegister(id);
}

/* 家向石 V 五块(尖格+四臂, 臂偏移与 paths-core ADV_WAY_ARMS 同值抄录;
   尖向随行语义, 嵌壁臂写进石壁=嵌平) */
const ADV_T12_WAY_ARMS = {
  E: [[-1, -1], [-2, -2], [-1, 1], [-2, 2]],
  W: [[1, -1], [2, -2], [1, 1], [2, 2]],
  S: [[-1, -1], [-2, -2], [1, -1], [2, -2]],
  N: [[-1, 1], [-2, 2], [1, 1], [2, 2]],
};
function advT12Way(x, y, z, dir, o) {
  advT12Put(x, y, z, 4, o); /* 尖格圆石 */
  const arms = dir ? ADV_T12_WAY_ARMS[dir] : [];
  for (const [ax, az] of arms) advT12Put(x + ax, y, z + az, 4, o);
}

/* ---------- U-01 煤矿场件(B.2: 车场 TN-C + 东工具房; 门内侧顶灯随
   carTN_C 门). 布局: 轨道中线 z47 x111..122 + 支岔 x122 z48..50; 支架沿
   两长边 z44/z50 每 4 格一副(span2 face south); 空灯柱 3 @z46; 工作台
   熔炉 @z49; 冷篝火 (121,49); 落石堆两处(半砖 @z45 / 楼梯 @z48); 车场
   家向石 (118,48) 尖格+臂(东南在 V 四向词汇外, 四臂落无冲突格); 工具房
   圆石台+巢心+U-01-C2+密支架 heavy 斜撑两副。 */
function advT12MineCoal(o) {
  if (!advU10Gate(ADV_T12_FP.carTN_C, o)) return;
  for (let x = 111; x <= 122; x++) advT12Put(x, 13, 47, 100, o); /* 轨道中线 */
  for (let z = 48; z <= 50; z++) advT12Put(122, 13, z, 100, o); /* 一支岔向支架门 */
  if (advT12KitOk()) {
    /* 长边支架: 北缘 z44 三副(span2); 南缘 z50 一副(span3)——锚 x116 让位
       (113,15,51) 富脉煤的唯一暴露邻格 (113,15,50)(旧锚 113 梁 y15 压此格,
       建场④ 埋矿实证): 柱 x114/117, 与硐道站 108/117 及门框柱 121 的 LOG
       站距集 {108,114,117,121} 全距 ≥3(6/3/4) */
    for (const [sx, sz] of [[113, 44], [117, 44], [121, 44]]) {
      advT12Support(sx, 13, sz, o, {face: 'south'});
    }
    advT12Support(116, 13, 50, o, {face: 'south', span: 3});
  }
  for (const lx of [111, 115, 119]) advT12Put(lx, 13, 46, 97, o); /* 空灯柱×3(顶空) */
  advT12Put(114, 13, 49, 46, o); /* 矿工的工作台 */
  advT12Put(115, 13, 49, 47, o); /* 熔炉 */
  advT12Put(121, 13, 49, 82, o); /* 冷篝火(熄) 门内侧 */
  advT12Put(112, 13, 45, 86, o); /* 落石堆一: 圆石半砖×2 */
  advT12Put(113, 13, 45, 87, o);
  /* 落石堆二: 圆石楼梯×2——堆位施工自由度(B.2), 选址让位 (109,13,48)
     富脉煤的唯一暴露邻格 (110,13,48)(旧址 110/111 填此格, 建场④ 埋矿实证),
     移车场中部净格 z48(邻 z47 轨=贴地薄块不遮, 四邻全空气/轨面零矿) */
  advT12Put(115, 13, 48, 94, o);
  advT12Put(116, 13, 48, 95, o);
  advT12Put(122, 16, 50, 19, o); /* 门内侧顶灯(B.1 平硐件 7) */
  advT12Way(118, 13, 48, null, o); /* 车场家向石: 尖格+四臂(G.2 表 A「东南」
      在 V 四向词汇外, 臂落无冲突格: (116,46)/(120,46)/(117,49)/(119,49)) */
  advT12Put(116, 13, 46, 4, o);
  advT12Put(120, 13, 46, 4, o);
  advT12Put(117, 13, 49, 4, o);
  advT12Put(119, 13, 49, 4, o);
  /* 灯房支架(B.1 平硐件 2): 灯房内 span2 face south, 柱 y13..14 梁 y15 */
  if (advU10Gate(ADV_T12_FP.lampCoal, o) && advT12KitOk()) {
    advT12Support(123, 13, 55, o, {face: 'south'});
  }
}

/* ---------- U-01 东工具房(B.2, 240² 起): 圆石台+巢心(D.3 U-01 巢位)+
   U-01-C2(T2)+密支架 heavy 斜撑两副(柱 y11..12 梁 y13 肩撑 y12) */
function advT12ToolRoom(o) {
  if (!advU10Gate(ADV_T12_FP.toolRoom, o)) return;
  advT12Put(129, 11, 48, 4, o); /* 圆石台 */
  advT12Put(129, 12, 48, 70, o); /* 巢心 B_SPAWNER(D.3 U-01) */
  advT12Chest('U-01-C2', 131, 11, 50, o); /* U P0 T2 真宝箱 */
  if (advT12KitOk()) {
    advT12Support(127, 11, 46, o, {face: 'south', heavy: 1});
    advT12Support(130, 11, 46, o, {face: 'south', heavy: 1});
  }
}

/* ---------- U-02 铁矿场件(B.3, 240² 起): 车场 TN-I + 西掌子面. 布局:
   轨道 2 轨面域 z43..44 x6..16; 支架稀两副 @z42; 空灯柱 2 @z41; 工作台
   熔炉 @z45; 冷篝火 (8,46); 车场家向石 (12,45) 尖南(臂嵌轨面=嵌平);
   掌子面圆石台+巢心+U-02-C2+密支架 heavy 两副。 */
function advT12MineIron(o) {
  if (!advU10Gate(ADV_T12_FP.carTN_I, o)) return;
  for (let x = 6; x <= 16; x++) {
    advT12Put(x, 11, 43, 100, o);
    advT12Put(x, 11, 44, 100, o);
  }
  if (advT12KitOk()) {
    advT12Support(9, 11, 42, o, {face: 'south'});
    advT12Support(13, 11, 42, o, {face: 'south'});
  }
  for (const lx of [6, 16]) advT12Put(lx, 11, 41, 97, o); /* 空灯柱×2 */
  advT12Put(6, 11, 45, 46, o); /* 工作台 */
  advT12Put(7, 11, 45, 47, o); /* 熔炉 */
  advT12Put(8, 11, 46, 82, o); /* 冷篝火(熄) 门内侧 */
  advT12Way(12, 11, 45, 'S', o); /* 车场家向石尖南(臂嵌轨面) */
  if (advT12KitOk() && advU10Gate(ADV_T12_FP.faceW, o)) {
    advT12Support(1, 9, 42, o, {face: 'south', heavy: 1});
    advT12Support(1, 9, 44, o, {face: 'south', heavy: 1});
  }
}

/* ---------- U-02 西掌子面(B.3, 240² 起): 圆石台+巢心(D.3 U-02 巢位)+
   U-02-C2(T2); 密支架随 faceW 门在 advT12MineIron 内落(足迹同件) */
function advT12FaceW(o) {
  if (!advU10Gate(ADV_T12_FP.faceW, o)) return;
  advT12Put(1, 9, 43, 4, o); /* 圆石台 */
  advT12Put(1, 10, 43, 70, o); /* 巢心 B_SPAWNER(D.3 U-02) */
  advT12Chest('U-02-C2', 0, 9, 45, o); /* U P0 T2 真宝箱 */
}

function advBuildMine() {/* 标准件: 矿场(车场/环巷/支架/轨道)道具段(T-FOR-12):
    U-01 车场+东工具房 / U-02 车场+西掌子面, 各件 E-8 逐件门; 全结构件
    直写零掷点(确定性双跑逐格相同); U-04 守卫房腔体 P1 不建(行先落,
    B.12/T-FOR-26) */
  const o = advU10O();
  advT12MineCoal(o);
  advT12ToolRoom(o);
  advT12MineIron(o);
  advT12FaceW(o);
}

/* 硐道轨道/支架铺设段(下坡段; 敞槽段 B.1 平硐件 3 不设) */
const T12_SLOPE = {
  coal: [108, 122],
  iron: [9, 22],
};

/* ---------- 硐道道具段(11 契约移交, B.1 标准平硐件 3~8): 支架门门框柱+
   门楣+门扇(关着)+场景火把+灯房灯块+灯房支架+灯房箱+灯房路标石+灯房
   家向石+路段家向石+硐道支架每 4 格+硐道轨道从第 4 格起(敞槽段不设) */
function advT12AditProps(kind, o) {
  const coal = kind === 'coal';
  const fp = coal ? ADV_T12_FP.aditCoal : ADV_T12_FP.aditIron;
  if (!advU10Gate(fp, o)) return;
  const standY = coal ? advT11CoalStandY : advT11IronStandY;
  const z1 = coal ? 52 : 49; /* 硐道两行 z */
  const slope = coal ? T12_SLOPE.coal : T12_SLOPE.iron; /* 下坡段 x 域(敞槽不设) */
  /* 硐道轨道: 地面中线每格一块, 从第 4 格起铺到灯房门口(B.1 平硐件 4) */
  for (let x = slope[0]; x <= slope[1]; x++) {
    advT12Put(x, standY(x), z1, 100, o);
    advT12Put(x, standY(x), z1 + 1, 100, o);
  }
  /* 硐道支架: 每 4 格一副 span3 face west(两柱各嵌一壁, 巷道净空不占),
     站位选在保底矿眼与候选位之外的净壁段, 且与门框柱/车场南缘木柱全距
      3(站距判据): 煤 x108/x117 · 铁 x17/x20(沿革: 一轮铁站 x17/x20/x23,
      二轮合并让位删 x23——该站 span3 梁 dy2 压 14 铁坑组硐口木框区
      x[21,28] z[47,48] 禁建矩形与西柱让位掏面格 (23,22..24,49)(14 红方
      裁决表注记在案), 集成已并票现态优先; 余两站间距 3 保站距判据) */
  if (advT12KitOk()) {
    const stations = coal ? [108, 117] : [17, 20];
    const az = coal ? 53 : 50;
    for (const sx of stations) {
      advT12Support(sx, standY(sx), az, o, {face: 'west', span: 3});
    }
  }
  /* 支架门(S-U16): 门洞 1×2 由 11 掏, 本段装门扇(64/65 关着)+门楣(木板)
     +门框柱(原木)+门内侧顶灯(B.1 平硐件 7, 车场一侧门楣里侧; 煤 (282,16,210)
     / 铁 (169,14,206) 两门各自钉格)。对侧 (283,·,211)/(170,·,208) keepStone
     = 保持不写(B.1 候选表第 7 眼语义: 该壁原样保持, 掏空/门框柱/灯具才禁
     ——直写石头会把保底铁第 7 眼 (170,14,208) 埋进壁里, FR-IRON 可见掉 1) */
  const mx = coal ? 122 : 9;
  const mz = coal ? 51 : 48;
  const my = coal ? 13 : 12;
  advT12Put(mx, my, mz, 64, o);
  advT12Put(mx, my + 1, mz, 65, o);
  advT12Put(mx, my + 2, mz, 6, o); /* 门楣 */
  for (let y = my; y <= my + 2; y++) advT12Put(mx - 1, y, mz, 5, o); /* 门框柱 */
  advT12Put(mx, coal ? 16 : 14, coal ? 50 : 46, 19, o); /* 门内侧顶灯 */
  /* 场景火把(B.1 平硐件 5, 贴壁)+火把架柱(木板一根垫底——级联薄块支承
     判据认 topFlat 底座, 悬空火把会被建场④真清扫器摘除; 架柱立在硐道
     地板上, 压该列轨面一格=让位) */
  advT12Put(coal ? 116 : 17, 16, coal ? 52 : 49, 6, o);
  advT12Put(coal ? 116 : 17, 17, coal ? 52 : 49, 48, o);
  /* 灯房: 灯块+家向石+路标石垛(B.1 平硐件 2/6); 箱归 advT12LampChests
     收尾(分段契约: 矿种写全部先于箱写); 灯房支架柱用圆石(F.5 post 词汇
     原木/圆石内, 与 S-U16 原木门框柱观感区分; 铁灯房整间落在 aditIron
     足迹包络内, 原木柱会进硐道支架站距原木计数集与门框柱 x8 距 2 违 ≥3
     ——圆石非原木不入该集, 煤铁两灯房同材质对称) */
  if (advU10Gate(coal ? ADV_T12_FP.lampCoal : ADV_T12_FP.lampIron, o)) {
    if (advT12KitOk()) {
      /* 煤: span2 face south(柱 x122/124 梁 x122..124 @z55); 铁: span3 face
         west(柱 (9,·,50)/(9,·,53) 梁 z50..53)——各让位灯房家向石/箱/垛 */
      advT12Support(coal ? 123 : 9, coal ? 13 : 12, coal ? 55 : 52, o,
          coal ? {face: 'south', ids: {post: 4, beam: 6, brace: 89}} :
              {face: 'west', span: 3, ids: {post: 4, beam: 6, brace: 89}});
    }
    if (coal) {
      advT12Put(122, 16, 55, 19, o); /* 灯房顶灯块 (282,16,215) */
      advT12Way(121, 13, 55, 'W', o); /* 灯房家向石尖西(G.2 语义=最近地面口) */
      advT12Put(121, 13, 56, 4, o); /* 路标石垛身 */
      advT12Put(121, 14, 56, 36, o); /* 路标石主题顶=煤矿石(S-U19) */
    } else {
      advT12Put(9, 15, 52, 19, o); /* 灯房顶灯块 (169,15,212) */
      advT12Way(10, 12, 52, 'E', o); /* 灯房家向石尖东 */
      advT12Put(10, 12, 53, 4, o); /* 路标石垛身 */
      advT12Put(10, 13, 53, 37, o); /* 路标石主题顶=铁矿石 */
    }
  }
  /* 路段家向石(G.2 表 B: 尖指最近地面口=煤西铁东; 臂嵌壁/嵌平自由度,
     落位在轨道层=嵌平, 尖格压轨一根为有意让位) */
  if (coal) {
    advT12Way(114, 17, 52, 'W', o);
    advT12Put(112, 17, 51, 4, o);
    advT12Put(113, 17, 51, 4, o);
    advT12Put(115, 17, 51, 4, o);
    advT12Put(116, 17, 50, 4, o);
  } else {
    advT12Way(17, 16, 49, null, o); /* 尖格压轨一根(让位); 臂手工落净格——
        内建 E 臂首格 (16,16,48) 恰是保底铁矿眼(账面格), 避让不抄账面;
        臂判据扫尖格同层 ±2 盒, 四臂全落 y16 层 */
    advT12Put(15, 16, 50, 4, o);
    advT12Put(15, 16, 51, 4, o);
    advT12Put(14, 16, 51, 4, o);
  }
}

/* ---------- TN-V 导视五件(B.4 :293, 11 契约移交): 幽光+家向石 V 尖北+
   三垛路标石主题顶+冷篝火(G.3 :991) ---------- */
function advT12TnvProps(o) {
  if (!advU10Gate(ADV_T12_FP.tnv, o)) return;
  advT12Put(61, 6, 36, 34, o); /* 幽光 (221,6,196) 厅顶嵌入 */
  advT12Way(61, 3, 34, 'N', o); /* 家向石 V 尖北 */
  advT12Put(59, 3, 34, 4, o); /* 西门旁路标石垛身 */
  advT12Put(59, 4, 34, 14, o); /* 苔石顶 */
  advT12Put(63, 3, 34, 4, o); /* 东门旁垛身 */
  advT12Put(63, 4, 34, 14, o); /* 苔石顶 */
  advT12Put(60, 3, 38, 4, o); /* 南门旁垛身 */
  advT12Put(60, 4, 38, 31, o); /* 黑曜石顶 */
  advT12Put(62, 3, 37, 82, o); /* 冷篝火(熄) (222,3,197) */
}

/* ---------- 灯房真宝箱×2(U P0 T1, U稿 E 节; 坐标与档只查
   ADV_LOOT_CHESTS): 道具段末笔收尾——Dress 全流矿种写(保底矿/富脉/金腔/
   路标石主题顶)先于箱写(分段契约记录序专测) ---------- */
function advT12LampChests(o) {
  if (advU10Gate(ADV_T12_FP.lampCoal, o)) advT12Chest('U-01-C1', 124, 13, 56, o);
  if (advU10Gate(ADV_T12_FP.lampIron, o)) advT12Chest('U-02-C1', 8, 12, 53, o);
}

function advBuildCaveNet() {/* 标准件: 洞穴网(折线隧道+岔口厅+盲龛); 恒等空壳(P1) */
}

function advBuildSink() {/* 标准件: 落水洞(干井口+水垫+浅阶); 恒等空壳(P1) */
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advBuildUndergroundCarve, advBuildUndergroundDress,
    advBuildAdit, advGuaranteeOre, advVein,
    advBuildMine, advBuildCaveNet, advBuildShaft, advBuildSink};
}
