'use strict';
/* ============================================================
   T-FOR-14 规格表共享件(测试辅助件, 非模块): 两坑口/山洞口/湖/望塔
   建场件的内容坐标单源(世界 = 内容 + ADV_O; K 稿坐标书写系 = 480 世界
   坐标, 内容 = 世界 − 160, 160² o={0,0} 恒等书写值)。
   消费方: test/adventure-k-landmarks-build.test.js(建场集成面主消费)。
   表权威: K 稿 B.5(K-05 湖)/B.6(K-06 煤坑)/B.7(K-07 铁坑)/
   B.8(K-08 山洞口)/B.10(K-13 望塔) + U 稿 I.1 硐口禁建行 + 主稿
   §3.11 R-G12/§10.7 #31/#32 + 交界表(js/adventure-junction-registry.js,
   锚点对表断言在消费测试段 0); 逐格出处见各表行注释。
   档位口径(红方裁决 2026-12-01, E-8 同族): 铁坑组/山洞口地表组的
   足迹在 160² 落进带矩形(西带 x<=31 / 北带 z<=21), 且 U 侧硐道掏面
   在 160² 已按 E-8 几何判据不生成(advU10Gate)、T15 引导物在 160²
   被 band 门拦下(advPathsBandHit)——三处同族同裁: 足迹压带矩形的
   档整组不生成, 非带档(240²+)照建。湖/煤坑/望塔三组四档同建。
   ============================================================ */

/* ---------- K-05 湖(K 稿 B.5, 内容坐标; 四档同建) ---------- */
/* 栈桥: x=36 x z∈[60,64] 5 格木板 6 嵌平水面 y24(480 x=196, z∈[220,224]) */
const BRIDGE = {x: 36, z1: 60, z2: 64, y: 24, id: 6};
/* 桥头灭灯柱 (196,25~26,220): 2 高圆石立在栈桥北端板面上(柱体消费
   advLampPost——板先写柱后写, 柱基=板顶+1 恰 y25) */
const BRIDGE_LAMP = {x: 36, y1: 25, y2: 26, z: 60, id: 4};
/* 桥头垂柳 x2: 原木立柱立在湖岸沙面上(沙 y24), 各挑 3 格树叶悬桥侧水面;
   叶距立柱菱形 <=2(进场清扫不移除, 建场④探针) */
const WILLOWS = [
  {log: [35, 25, 64], leaves: [[35, 26, 64], [35, 26, 63], [35, 25, 63]]},
  {log: [37, 25, 64], leaves: [[37, 26, 64], [37, 26, 63], [37, 25, 63]]},
];
const LOG_ID = 5;
const LEAF_ID = 7;
/* 岸上四件(I-1 节点: 冷篝火/家向石尖指东/灭灯柱/路标石顶红砖) = T15 已落
   (paths-core ADV_FIRES/ADV_WAYS/ADV_LAMPS/ADV_SIGNS 在册; 480² 在场钉,
   160² 被 band/落点门拦下属 T15 既有档差, 非本票面) */
const I1_T15 = {fire: [34, 67], way: [36, 68], lamp: [38, 67], sign: [33, 70]};

/* ---------- K-06 煤坑(K 稿 B.6, 内容坐标; 四档同建) ---------- */
/* 硐口木框: 原木柱 3 高 x2(立在自然踩面块 y22 上, 净空 y21~23 两侧) +
   木板横梁 y2(净空顶+1; 锚 A-COAL-ADIT (105,21,52/53)) */
const COAL_FRAME = {
  posts: [[105, 23, 51], [105, 24, 51], [105, 25, 51],
    [105, 23, 54], [105, 24, 54], [105, 25, 54]],
  beams: [[105, 24, 52], [105, 24, 53]],
};
/* 坑沿矿井头架: 原木柱 3 高 x2(立在坑沿草皮) + 木板梁 y2 + 梁下木栅栏吊桶 */
const COAL_HEADFRAME = {
  posts: [[109, 25, 51], [109, 26, 51], [109, 27, 51],
    [109, 25, 54], [109, 26, 54], [109, 27, 54]],
  beams: [[109, 27, 52], [109, 27, 53]],
  bucket: [109, 26, 52],
};
/* 坑底冷篝火(熄灭态 82; 踩面块 y18 即篝火格=嵌平坑底, 换掉矿化面) */
const COAL_FIRE = [101, 18, 51];
/* 坑底路标石 3 叠: 圆石/苔石/煤矿石(顶=煤 36) */
const COAL_SIGN = {x: 101, z: 55, stack: [[21, 4], [22, 14], [23, 36]]};
/* 安全栅栏 x6(木栅栏 97; 西面进槽方向不设——煤组缺省无西面行) */
const COAL_FENCES = [[106, 23, 51], [107, 24, 51], [106, 23, 54],
  [107, 24, 54], [108, 25, 52], [108, 25, 53]];
/* T1 箱 K-06-C1 (269,25,216) 头架南柱脚下(登记表 T-FOR-06 已在册) */
const COAL_CHEST = {x: 109, y: 25, z: 56, id: 72, reg: 'K-06-C1'};
/* 南沿灭灯柱+家向石(支径终点旁; 支径床 y24 在册, 柱石立其上) */
const COAL_LAMP = {x: 102, y1: 25, y2: 26, z: 62, id: 4};
const COAL_WAY = {x: 103, y: 25, z: 62};
/* 家向石四臂(消费 advHomeWayStone 全件 V 五块, T15 I-1/I-3/I-6 同款落地形态;
   红方裁决修测 2026-12-01: 首版申报只列尖格属申报缺漏, 全件消费被逼成
   尖格直写缩水——打回恢复全件, 臂格补申报)。臂向=advWayDirAt 家锚
   ADV_HUT 心 (61,81) 占优轴派生(480² vm 实派): 煤 (103,62) 尖指 W→臂向
   东开 [104,61][105,60][104,63][105,64]; 铁 (26,56) 尖指 E→臂向西开
   [25,55][24,54][25,57][24,58]; 各臂随各格自身地表(列顶 y24 草→臂 y25)。 */
const WAY_ARMS = {
  coal: [[104, 61], [105, 60], [104, 63], [105, 64]],
  iron: [[25, 55], [24, 54], [25, 57], [24, 58]],
};
/* 硐口正前方 3 格禁建(U 稿 I.1: 480 x∈[262,264] x z∈[211,214] 不放
   高于踩面的件)——本组零行落此矩形(负向断言) */
const COAL_KEEPOUT = {x1: 102, x2: 104, z1: 51, z2: 54};

/* ---------- K-07 铁坑(K 稿 B.7, 内容坐标; 带档整组不生成) ----------
   西柱让位(红方裁决修测 2026-12-01, 规格×T11 掏面硬冲突): 稿行西柱
   (183,22~24,209)=(23,22..24,49) 落在 T11 铁硐下坡段掏面列(x9..23 空气
   y20..22)——柱基 y22 悬于硐顶, BLOCKS[5] 原木 fell=true, 建场清扫器按
   「组件无接地」实移(480² 实测移 3, paths-build 建场④ 现场取证)。两规
   格字面互斥(照写=建场即被引擎删除), 按源码为准原则 U 掏面(已并集成
   reality)占优, 西柱 3 格让位不写; 梁西端 (24,23,49) 悬空但木板 6 无
   fell/fall 物理稳定。规格终态(删除/改锚/归 T-FOR-12 支架收编)归收口
   批裁定, 红测改让位钉(该列保持掏面态)。 */
const IRON_FRAME = {
  posts: [[26, 22, 49], [26, 23, 49], [26, 24, 49]],
  beams: [[24, 23, 49], [25, 23, 49]],
  westPostYielded: [[23, 22, 49], [23, 23, 49], [23, 24, 49]],
};
const IRON_HEADFRAME = {
  posts: [[23, 25, 52], [23, 26, 52], [23, 27, 52],
    [26, 25, 52], [26, 26, 52], [26, 27, 52]],
  beams: [[24, 27, 52], [25, 27, 52]],
  bucket: [24, 26, 52],
};
const IRON_FIRE = [22, 18, 46];
const IRON_SIGN = {x: 26, z: 46, stack: [[19, 4], [20, 14], [21, 37]]};
const IRON_FENCES = [[24, 23, 51], [25, 24, 51], [23, 23, 50], [26, 23, 50]];
const IRON_LAMP = {x: 23, y1: 25, y2: 26, z: 55, id: 4};
const IRON_WAY = {x: 26, y: 25, z: 56};
const IRON_KEEPOUT = {x1: 21, x2: 28, z1: 47, z2: 48};
/* 带档共格注记(规格绝对格保留, 红方登记): 西栅 (23,23,50) 同列 z=50 是
   T11 铁硐下坡段掏面行(z49..50, x9..23)——非带档下栅栏浮置硐顶上方 1 格
   (木栅栏 97 无 fell/fall 物理稳定, 清扫器不动)。规格括注「踩面 y21」是
   T11 掏面前自然地形, 掏面后该列踩面降至 y19; 坐标以稿为准, 现象归规格
   订正收口批(主稿 §11 同族)。 */
/* 下坑点路标石 (175,25~27,208) = T15 已落(ADV_SIGNS [15,48,37,3]; 480 钉) */
const IRON_T15_SIGN = {x: 15, z: 48, stack: [[25, 4], [26, 4], [27, 37]]};

/* ---------- K-08 山洞口(K 稿 B.8, 内容坐标; 带档整组不生成) ---------- */
/* 东侧阶 2 格: (63,24,12) 掏空+(63,23,12) 圆石(站 24); (63,24/23,11) 掏空
   +(63,22,11) 圆石(站 23); 自 (63,13) 站 25 一格级下到 (62,11) 站 22 */
const CAVE_STEPS = {
  carve: [[63, 24, 12], [63, 24, 11], [63, 23, 11]],
  cobble: [[63, 23, 12], [63, 22, 11]],
};
/* 削 1 格泥皮: (59,25,8) 小丘西缘去 1 格(露草皮, 2 宽北径贴丘而过) */
const CAVE_MOUND_CUT = [59, 25, 8];
/* T1 箱 K-08-C1 (224,25,171) 上层侧阶旁(登记表已在册; 随组带档门) */
const CAVE_CHEST = {x: 64, y: 25, z: 11, id: 72, reg: 'K-08-C1'};
/* 节点 I-3 四件 = T15 已落(480 钉) */
const I3_T15 = {fire: [60, 13], lamp: [62, 13], sign: [63, 15], way: [58, 14]};

/* ---------- K-13 望塔(K 稿 B.10, 内容坐标; advBuildTower 原函数升级) ---------- */
/* 顶台起飞坪: y33 3x3 圆石圈 8 格(木板换圆石), 中心 (114,66) 心灯砖不动
   (= 放篝火格); 圈不碰楼梯口 (114|115,33,64) 与顶角箱 (116,34,68) */
const TOWER_PAD = {x1: 113, x2: 115, z1: 65, z2: 67, y: 33, center: [114, 66], id: 4};
/* 顶台护沿(R-G12/#31): 垛口上 y35 木栅栏 x20(周圈 24 格去四角原木柱位);
   20 格原本全空气、垛口基座全圆石、清扫器移除 0(探针在消费测试) */
const TOWER_RAIL = {y: 35, x1: 111, x2: 117, z1: 63, z2: 69, id: 97};
/* 顶角箱换型 (276,34,228) = T-FOR-06 已落(钉, 防回退) */
const TOWER_CHEST = {x: 116, y: 34, z: 68, id: 72};
/* 门外节点 I-6 四件 = T15 已落(480 钉; 160² 两件在场属 T15 档差) */
const I6_T15 = {fire: [116, 70], way: [119, 72], lamp: [112, 77], sign: [110, 77]};

/* ---------- 档位门(E-8 同族, 见文件头) ---------- */
/* 组足迹压 160² 带矩形 → 该档整组不生成; 非带档照建 */
const BAND_GATE_GROUPS = ['iron', 'cave'];
/* 带档哨兵格(160² 组门红证: 建场后须保持基线值——门生效即零写入) */
const BAND_GATE_SENTINELS = [
  {group: 'iron', cell: [23, 22, 49], base: 0},
  {group: 'iron', cell: [26, 19, 46], base: 0},
  {group: 'cave', cell: [63, 24, 12], base: 54},
  {group: 'cave', cell: [59, 25, 8], base: 3},
  {group: 'cave', cell: [64, 25, 11], base: 3},
];

/* ---------- 申报足迹(内容坐标闭矩形 [x1,x2,z1,z2], 世界 = 内容 + o;
   y 统一 [16,36]: 坑底篝火 y18 ~ 望塔护沿 y35) ---------- */
function footprintRects(o) {
  return [
    [35 + o.x, 37 + o.x, 60 + o.z, 64 + o.z], /* 湖组: 桥/柳/桥头柱 */
    [101 + o.x, 109 + o.x, 51 + o.z, 56 + o.z], /* 煤坑组 A: 框/头架/篝火/石/栅/箱 */
    [102 + o.x, 105 + o.x, 60 + o.z, 64 + o.z], /* 煤坑组 B: 南沿柱石+家向石臂(向东开) */
    [22 + o.x, 26 + o.x, 46 + o.z, 58 + o.z], /* 铁坑组(带档门): 含家向石臂(向西开 z 至 58) */
    [59 + o.x, 64 + o.x, 8 + o.z, 12 + o.z], /* 山洞口组(带档门) */
    [111 + o.x, 117 + o.x, 63 + o.z, 69 + o.z], /* 望塔组: 起飞坪+护沿 */
  ];
}
function inRects(rects, x, y, z) {
  if (y < 16 || y > 36) return false;
  for (const [x1, x2, z1, z2] of rects) {
    if (x >= x1 && x <= x2 && z >= z1 && z <= z2) return true;
  }
  return false;
}
/* 禁建矩形负向断言: 全部申报写格(展开)与 keepout 无交 */
function declaredCells() {
  const out = [];
  for (const c of COAL_FRAME.posts) out.push([c[0], c[1], c[2]]);
  for (const c of COAL_FRAME.beams) out.push([c[0], c[1], c[2]]);
  for (const c of COAL_HEADFRAME.posts) out.push([c[0], c[1], c[2]]);
  for (const c of COAL_HEADFRAME.beams) out.push([c[0], c[1], c[2]]);
  out.push(COAL_HEADFRAME.bucket, COAL_FIRE);
  for (const s of COAL_SIGN.stack) out.push([COAL_SIGN.x, s[0], COAL_SIGN.z]);
  for (const c of COAL_FENCES) out.push(c);
  out.push([COAL_CHEST.x, COAL_CHEST.y, COAL_CHEST.z]);
  out.push([COAL_LAMP.x, COAL_LAMP.y1, COAL_LAMP.z], [COAL_LAMP.x, COAL_LAMP.y2, COAL_LAMP.z]);
  out.push([COAL_WAY.x, COAL_WAY.y, COAL_WAY.z]);
  for (const a of WAY_ARMS.coal) out.push([a[0], 25, a[1]]);
  for (const c of IRON_FRAME.posts) out.push([c[0], c[1], c[2]]);
  for (const c of IRON_FRAME.beams) out.push([c[0], c[1], c[2]]);
  for (const c of IRON_HEADFRAME.posts) out.push([c[0], c[1], c[2]]);
  for (const c of IRON_HEADFRAME.beams) out.push([c[0], c[1], c[2]]);
  out.push(IRON_HEADFRAME.bucket, IRON_FIRE);
  for (const s of IRON_SIGN.stack) out.push([IRON_SIGN.x, s[0], IRON_SIGN.z]);
  for (const c of IRON_FENCES) out.push(c);
  out.push([IRON_LAMP.x, IRON_LAMP.y1, IRON_LAMP.z], [IRON_LAMP.x, IRON_LAMP.y2, IRON_LAMP.z]);
  out.push([IRON_WAY.x, IRON_WAY.y, IRON_WAY.z]);
  for (const a of WAY_ARMS.iron) out.push([a[0], 25, a[1]]);
  for (const c of CAVE_STEPS.carve) out.push(c);
  for (const c of CAVE_STEPS.cobble) out.push(c);
  out.push(CAVE_MOUND_CUT, [CAVE_CHEST.x, CAVE_CHEST.y, CAVE_CHEST.z]);
  for (let x = TOWER_PAD.x1; x <= TOWER_PAD.x2; x++) {
    for (let z = TOWER_PAD.z1; z <= TOWER_PAD.z2; z++) {
      if (x === TOWER_PAD.center[0] && z === TOWER_PAD.center[1]) continue;
      out.push([x, TOWER_PAD.y, z]);
    }
  }
  for (let x = TOWER_RAIL.x1; x <= TOWER_RAIL.x2; x++) {
    out.push([x, TOWER_RAIL.y, TOWER_RAIL.z1], [x, TOWER_RAIL.y, TOWER_RAIL.z2]);
  }
  for (let z = TOWER_RAIL.z1 + 1; z <= TOWER_RAIL.z2 - 1; z++) {
    out.push([TOWER_RAIL.x1, TOWER_RAIL.y, z], [TOWER_RAIL.x2, TOWER_RAIL.y, z]);
  }
  for (const wl of WILLOWS) {
    out.push(wl.log);
    for (const l of wl.leaves) out.push(l);
  }
  out.push([BRIDGE_LAMP.x, BRIDGE_LAMP.y1, BRIDGE_LAMP.z],
      [BRIDGE_LAMP.x, BRIDGE_LAMP.y2, BRIDGE_LAMP.z]);
  for (let z = BRIDGE.z1; z <= BRIDGE.z2; z++) out.push([BRIDGE.x, BRIDGE.y, z]);
  return out;
}

module.exports = {
  BRIDGE, BRIDGE_LAMP, WILLOWS, LOG_ID, LEAF_ID, I1_T15,
  COAL_FRAME, COAL_HEADFRAME, COAL_FIRE, COAL_SIGN, COAL_FENCES,
  COAL_CHEST, COAL_LAMP, COAL_WAY, COAL_KEEPOUT, WAY_ARMS,
  IRON_FRAME, IRON_HEADFRAME, IRON_FIRE, IRON_SIGN, IRON_FENCES,
  IRON_LAMP, IRON_WAY, IRON_KEEPOUT, IRON_T15_SIGN,
  CAVE_STEPS, CAVE_MOUND_CUT, CAVE_CHEST, I3_T15,
  TOWER_PAD, TOWER_RAIL, TOWER_CHEST, I6_T15,
  BAND_GATE_GROUPS, BAND_GATE_SENTINELS,
  footprintRects, inRects, declaredCells,
};
