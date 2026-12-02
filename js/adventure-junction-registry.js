'use strict';
/* ============================================================
   冒险·交界接口表 (AdventureJunctionRegistry, 术语见 GLOSSARY.md) — 应用层·注册表
   ------------------------------------------------------------
   分区交界几何的静态唯一权威: U 稿 I.1 接口锚点表(16 行)与 I.2 地下禁入
   足迹表(8 显式行), 分区建场件落位只查表、交界坐标不抄第二份; 锚值权威
   在 U 稿 I.1(:1096-1111)/I.2(:1117-1124)——三巢/两坑逐值, 山洞=I.2 缓
   冲矩形(东界以现场源码为准, 非 ADV_CAVE 字面; 概念词条见 GLOSSARY)。
   坐标口径: 内容坐标书写(= U 稿 480² 世界系 − 160), 装载期经 advShiftAll
   平移派生(loot-registry K 段同款); 160² 钉档 o=(0,0) 恒等书写值。装载缝
   (单一权威): o 只认 adventure-core 的 advShiftAll/ADV_O, 不抄第二份
   (W1-01 grep 验收); 裸装载语境(本同名单测首断言直证)恒等回落=书写态。
   锚点行 y 键=站位格脚底高度(缺省行=地表语义, 行可省)。
   N/S 引用型注记: I.2 的 N/S 十行稿内无显式坐标(主稿 §3.9.2/§2.8 半径
   +2 口径), 随 P2 径接线票补行, 本表只收显式 8 行。双 id 折叠(09 评审,
   T-FOR-11): I.1 双 id 行以 ADIT id 收录, PIT 不在册(16 行=16 接口行)。
   校准提示(T-FOR-06): N/S/U 真宝箱占位行对表校准随 T-FOR-10/11 接线
   进行(loot-registry 段头注同源)。
   (订正批 2026-12-01 · 依据 09 评审⑫措辞订正+⑬叙事段压缩 ≤15 行收口)
   interface: ADV_JUNCTIONS(16 行 {id, x, y?, z, x2?/z2?}: x/y/z=站位格,
     x2/z2=双格站位第二格) · ADV_U_KEEPOUT(8 行: disc 行 {id, shape:'disc',
     cx, cz, r, yLo?, yHi?} · rect 行 {id, shape:'rect', x1, x2, z1, z2,
     yLo?, yHi?}; yLo/yHi 缺省 = 全深)
   依赖(均经全局名, 调用期解析): js/adventure-core.js 的 advShiftAll 与
     ADV_O(内容坐标装载期平移派生——本文件装载位在 adventure-core 之后,
     index.html 与测试装载行同序; 裸装载恒等回落见上装载缝注)。
     装载零副作用: 顶层只做坐标表派生。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-junction-registry.test.js)
   ============================================================ */

/* 装载期平移缝: advShiftAll 调用期解析(经典 script 全局名); 缺席(裸装载)
   恒等回落并克隆行对象(与 advShiftAll 同返新对象语义)。逐字段点名硬要求
   (adventure-core 头注): x2/z2 缺省行不进双字段名单(防 undefined+o=NaN,
   loot-registry 同款分拆)。 */
function advJunctionShift(list, xFields, zFields) {
  if (typeof advShiftAll !== 'function') {
    return list.map((r) => Object.assign({}, r));
  }
  return advShiftAll(list, xFields, zFields);
}

/* ---------- 锚点表(U 稿 I.1 :1096-1111 逐行, 内容坐标书写) ----------
   单格行与双格行分三组平移(x2 行/x2+z2 行缺省字段各异), 组序 = I.1 稿序。 */
const ADV_JUNCTIONS_SINGLE = advJunctionShift([ /* 单格站位 12 行 */
  {id: 'A-N-MINE', x: 78, y: 25, z: -28}, /* 北岭井口 3×3 心(世界 238,25,132) */
  {id: 'A-S-MINE', x: 84, y: 25, z: 188}, /* 南坡井口 3×3 心(世界 244,25,348) */
  {id: 'A-LORD-U', x: 76, y: 3, z: 112}, /* 深暗之主心 TN-D(世界 236,3,272) */
  {id: 'C-U09', x: 76, y: 3, z: 112}, /* U-09 连通点 = TN-D */
  {id: 'C-N07', x: -64, y: 5, z: -80}, /* N-07 连通点(世界 96,5,80) */
  {id: 'C-S07', x: 208, y: 5, z: 224}, /* S-07 连通点(世界 368,5,384) */
  {id: 'C-N09', x: 192, y: 10, z: -60}, /* N-09 连通点(世界 352,10,100) */
  {id: 'C-S08', x: 192, y: 8, z: 158}, /* S-08 连通点(世界 352,8,318) */
  {id: 'SK-1', x: 102, y: 24, z: -68}, /* 落水洞 SK-1 地表口(世界 262,24,92) */
  {id: 'SK-2', x: -62, y: 24, z: 73}, /* 落水洞 SK-2 地表口(世界 98,24,233) */
  {id: 'SK-3', x: 66, y: 24, z: 232}, /* 落水洞 SK-3 地表口(世界 226,24,392) */
  {id: 'A-U09-ESCAPE', x: 87, y: 25, z: 115}, /* U-09 逃生井地表井口心(世界 247,25,275) */
], ['x'], ['z']);
const ADV_JUNCTIONS_X2 = advJunctionShift([ /* x2 双格站位 3 行(x2=第二格 x) */
  {id: 'A-IRON-ADIT', x: 24, y: 20, z: 49, x2: 25}, /* 铁硐口两格站位, 硐口 2 宽×3 高 y20~22 */
  {id: 'A-CAVE-MOUTH', x: 61, z: 10, x2: 62}, /* 山洞口 2 宽(世界 221~222,170) */
  {id: 'A-CAVE-END', x: 61, y: 2, z: 33, x2: 63}, /* 山洞深端接口站位(世界 221,2,193);
      x2 = 穴室东界(世界 223 = 源码 ADV_CAVE.x2+1, I.1 :1099 原注「以源码为准」) */
], ['x', 'x2'], ['z']);
const ADV_JUNCTIONS_Z2 = advJunctionShift([ /* z2 双格站位 1 行(z2=第二格 z) */
  {id: 'A-COAL-ADIT', x: 105, y: 21, z: 52, z2: 53}, /* 煤硐口两格站位, 硐口 2 宽×3 高 y21~23 */
], ['x'], ['z', 'z2']);
/* I.1 稿序组装(:1096 A-COAL-ADIT → :1111 A-U09-ESCAPE) */
const ADV_JUNCTIONS = [...ADV_JUNCTIONS_Z2, ...ADV_JUNCTIONS_X2, ...ADV_JUNCTIONS_SINGLE];

/* ---------- 禁入足迹表(U 稿 I.2 :1117-1124 显式 8 行, 内容坐标书写) ----------
   disc 行 cx/cz 平移(r/yLo/yHi 非坐标不平移); rect 行 x1/x2/z1/z2 分组平移
   (yLo/yHi 不平移)——坑两行 y 全深(I.2 :1121-1122 只留「坑下留守」规则,
   yLo/yHi 缺省)。disc 组内存稿序, rect 两行随后, 消费按 id 查行。
   〔改造 D3 §10.1 #2 三表同量〕K-09 圆与 ADV_NESTS[0] 同读一张增量表
   (advNestReloc(0), adventure-core 单一权威; 裸装载缝同恒等): 生产档 480 世界心
   (261,172) 稿面址被 T15 内环W环8 路床正压, design-lead 裁定(D3-impl-2 方案 C)取代: 生产档 480 世界心
   (304,206), 开发档恒等 (44,60)。 */
const K09_DISC_RELOC = typeof advNestReloc === 'function' ? advNestReloc(0) : [0, 0];
const ADV_U_KEEPOUT_DISC = advJunctionShift([ /* disc 6 行 */
  /* K-09 圆随巢迁位(改造 D3 §10.1 #2 三表同量): 增量与 ADV_NESTS[0] 同读 advNestReloc(0)——
     生产档 480 世界心 (304,206)(D3-impl-2 裁定方案 C); 开发档/裸装载恒等 (44,60) */
  {id: 'K-09', shape: 'disc', cx: 44 + K09_DISC_RELOC[0], cz: 60 + K09_DISC_RELOC[1], r: 10,
    yLo: 14, yHi: 23}, /* 近巢(= ADV_NESTS[0]) */
  {id: 'K-10', shape: 'disc', cx: 96, cz: 36, r: 16, yLo: 7, yHi: 23}, /* 中巢(= ADV_NESTS[1]) */
  {id: 'K-11', shape: 'disc', cx: 20, cz: 16, r: 16, yLo: 7, yHi: 23}, /* 远巢(= ADV_NESTS[2]) */
  {id: 'COAL-PIT', shape: 'disc', cx: 100, cz: 52, r: 8}, /* 煤坑(= ADV_PITS[0], y 全深缺省) */
  {id: 'IRON-PIT', shape: 'disc', cx: 24, cz: 44, r: 9}, /* 铁坑(= ADV_PITS[1], y 全深缺省) */
  {id: 'K-19', shape: 'disc', cx: 151, cz: 124, r: 10, yLo: 14, yHi: 23}, /* K-19 近圈新巢 */
], ['cx'], ['cz']);
const ADV_U_KEEPOUT_RECT = advJunctionShift([ /* rect 2 行 */
  {id: 'A-DEN', shape: 'rect', x1: 20, x2: 32, z1: 75, z2: 96, yLo: 5, yHi: 25}, /* 黑巢丘足迹 */
  {id: 'CAVE', shape: 'rect', x1: 59, x2: 64, z1: 8, z2: 32, yLo: 1, yHi: 27}, /* 山洞缓冲矩形 */
], ['x1', 'x2'], ['z1', 'z2']);
const ADV_U_KEEPOUT = [...ADV_U_KEEPOUT_DISC, ...ADV_U_KEEPOUT_RECT];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_JUNCTIONS, ADV_U_KEEPOUT};
}
