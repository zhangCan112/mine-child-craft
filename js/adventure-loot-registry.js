'use strict';
/* ============================================================
   冒险·真宝箱登记清单 (AdventureLootRegistry, 术语见 GLOSSARY.md) — 应用层·注册表
   ------------------------------------------------------------
   真宝箱分档(R-01)的静态唯一权威: 全图 74 只箱的「编号/坐标/箱型/档」
   清单与 T1~T4 四张掉落表——建场件落位只报编号(advLootRegister 查清单),
   坐标与档不抄第二份; 表内容权威在主稿 §3.3.2, 落点权威在四附录 E 节。
   interface: ADV_LOOT_TIERS(T1~T4 四档表, 条目扩形词汇见 adventure-loot-core
     头注) · ADV_LOOT_CHESTS(74 行 {id, x, y, z, type, tier, x2?, table?}:
     type 71 双格/72 单格, x2=双格第二格 x, table=行专表覆盖缺省档表)
   依赖(均经全局名, 装载期解析): js/adventure-core.js 的 advShiftAll(K 段
     内容坐标装载期平移派生——本文件装载位在 adventure-core 之后,
     index.html 与测试装载行同序)。装载零副作用: 顶层只做坐标表派生。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-loot-registry.test.js)
   ============================================================ */

/* ---------- 四档掉落表(主稿 §3.3.2 逐格) ----------
   T1 低档补给箱: 食物 1 条 + 照明/燃料 1 条 + 50% 小材料(材料包驮 any 组)。
   T2 进阶箱: 铁 2~4 + 铁工具五选一 + 杂项三选一; rare 金锭包/扩容包/金苹果。
   T3 稀有箱: 钻 1~2 + 金 3~5 + 铁装四选一 + 骨粉 6。
   T4 传说箱: 钻 3~4 + 钻装四选一(不出钻石工具) + 金苹果 2; rare 滑翔材料包。 */
const ADV_LOOT_TIERS = {
  T1: {
    rolls: [
      {any: [['apple', 2, 1], ['bread', 2, 1]]}, /* 食物 1 条: 苹果 2~3 或面包 2~3 等权 */
      {any: [['torch', 4, 4], ['coal', 3, 3]]}, /* 照明/燃料 1 条: 火把 4~8 或煤 3~6 */
    ],
    rare: [
      ['lantern', 0.1], /* 灯笼 p=.10 */
      {p: 0.5, items: [{any: [['stick', 4, 4], ['sapling', 2, 0]]}]}, /* 50% 小材料=材料包驮 any 组 */
    ],
  },
  T2: {
    rolls: [
      ['iron_ingot', 2, 2], /* 铁 2~4 */
      {any: [['pick_iron', 1, 0], ['axe_iron', 1, 0], ['sword_iron', 1, 0],
        ['shears', 1, 0], ['bow_item', 1, 0]]}, /* 铁工具五选一 */
      {any: [['leather', 2, 2], ['string', 2, 2], ['bone', 3, 3]]}, /* 杂项三选一 */
    ],
    rare: [
      {p: 0.5, items: [['gold_ingot', 1, 1]]}, /* 金锭 1~2 p=.5(材料包驮标准条) */
      ['bag_upgrade', 0.08],
      ['golden_apple', 0.05],
    ],
  },
  T3: {
    rolls: [
      ['diamond', 1, 1], /* 钻 1~2 */
      ['gold_ingot', 3, 2], /* 金 3~5 */
      {any: [['helmet_iron', 1, 0], ['chestplate_iron', 1, 0],
        ['leggings_iron', 1, 0], ['boots_iron', 1, 0]]}, /* 铁装四选一 */
      ['bone_meal', 6, 0], /* 骨粉 6 恒得 */
    ],
    rare: [
      ['golden_apple', 0.5],
      ['bag_upgrade', 0.15],
    ],
  },
  T4: {
    rolls: [
      ['diamond', 3, 1], /* 钻 3~4 */
      {any: [['helmet_diamond', 1, 0], ['chestplate_diamond', 1, 0],
        ['leggings_diamond', 1, 0], ['boots_diamond', 1, 0]]}, /* 钻装四选一(不出钻石工具) */
      ['golden_apple', 2, 0], /* 金苹果 2 恒得 */
    ],
    rare: [
      {p: 0.5, items: [['gold_ingot', 4, 0], ['string', 2, 0], ['leather', 2, 0]]}, /* 滑翔材料包(单门全给) */
      ['bag_upgrade', 0.3],
    ],
  },
};

/* ---------- K 段 16 行(K 稿 E 节落点表锚) ----------
   内容坐标书写(= K 稿 480² 世界系减 o), advShiftAll 装载期平移派生世界坐标;
   160² 钉档下 o=(0,0) 恒等。单格行与双格行分组平移: advShift 逐字段显式是
   硬要求, x2 缺省行不进 ['x','x2'] 名单(防 undefined+o=NaN)。
   〔改造 D3 §10.1 #2 三表同量〕K-09-C1 与 ADV_NESTS[0] 同读一张增量表
   (advNestReloc(0), adventure-core 单一权威): 生产档 480 箱随巢迁到新址地窖,
   开发档增量恒 [0,0]; 裸装载缝(缺 adventure-core)同恒等。 */
const K09_CHEST_RELOC = typeof advNestReloc === 'function' ? advNestReloc(0) : [0, 0];
const K_CHESTS = advShiftAll([ /* 单格 14 行(72) */
  {id: 'K-02-C1', x: 60, y: 25, z: 77, type: 72, tier: 'T1',
    table: {rolls: [['bread', 3, 0], ['apple', 4, 0]], rare: []}}, /* 应急食盒: 面包 3+苹果 4 零掷(K 稿 B.2 食物专表) */
  {id: 'K-03-C1', x: 71, y: 25, z: 98, type: 72, tier: 'T1'}, /* 风车门前东侧 */
  {id: 'K-06-C1', x: 109, y: 25, z: 56, type: 72, tier: 'T1'}, /* 煤坑头架南柱脚下(矿井口) */
  {id: 'K-08-C1', x: 64, y: 25, z: 11, type: 72, tier: 'T1'}, /* 山洞口侧阶旁 */
  {id: 'K-09-C1', x: 48 + K09_CHEST_RELOC[0], y: 19, z: 54 + K09_CHEST_RELOC[1], type: 72, tier: 'T1'}, /* 近巢地窖里屋
      (生产档 480 随巢迁位: 内容 (148,40) = 世界 (308,19,200), 增量与 ADV_NESTS[0] 同读一张表) */
  {id: 'K-19-C1', x: 153, y: 20, z: 119, type: 72, tier: 'T1'}, /* D2 里屋 */
  {id: 'K-21-C1', x: 140, y: 25, z: 58, type: 72, tier: 'T1'}, /* 灯油棚门西 */
  {id: 'K-22-C1', x: 14, y: 27, z: 108, type: 72, tier: 'T1'}, /* 老屋基 */
  {id: 'K-13-C1', x: 116, y: 34, z: 68, type: 72, tier: 'T2'}, /* 望塔顶角(原 51 换 72, 本票首个消费者) */
  {id: 'K-10-C1', x: 104, y: 18, z: 32, type: 72, tier: 'T2'}, /* 精英巢巢心室 */
  {id: 'K-11-C1', x: 12, y: 18, z: 12, type: 72, tier: 'T2'}, /* 精英巢巢心室 */
  {id: 'K-18-C1', x: 142, y: 34, z: 94, type: 72, tier: 'T2'}, /* 教学岛末岛 */
  {id: 'K-19-C2', x: 145, y: 20, z: 126, type: 72, tier: 'T2'}, /* 普通巢巢心旁 */
  {id: 'K-20-C1', x: 24, y: 38, z: 138, type: 72, tier: 'T2'}, /* 巨橡冠顶 */
], ['x'], ['z']);
const K_CHESTS_DOUBLE = advShiftAll([ /* 双格 2 行(71, 王座箱) */
  {id: 'K-10-C2', x: 97, y: 19, z: 25, x2: 98, type: 71, tier: 'T3'},
  {id: 'K-11-C2', x: 17, y: 19, z: 5, x2: 18, type: 71, tier: 'T3'},
], ['x', 'x2'], ['z']);

/* ---------- N/S/U 58 行(四附录 E 节) ----------
   注意: N/S 与 U 的其余 12 行坐标仍是附录稿的 480² 世界系绝对值, **不过
   advShiftAll**(只有 K 段与 U-01-C1/U-02-C1/U-01-C2/U-02-C2 四行内容坐标
   过平移)——其余行后票按新地建场坐标系校准(占位行授权)。U-01-C1/U-02-C1
   两行已随 T-FOR-11 校准、U-01-C2/U-02-C2 两行随 T-FOR-12 校准为内容坐标
   书写(= U 稿 480² 世界系减 160), 经 advShiftAll 装载期平移派生世界坐标
   (K 段同款, x2 缺省行不进双字段名单, 防 undefined+o=NaN)。
   N 稿 71 行未标次格, 按 S/U 稿「双格沿 x 依次格」惯例补 x2=x+1。 */
const N_CHESTS = [ /* N 稿 E 节 21 行(T1 7 · T2 8 · T3 4 · T4 2) */
  {id: 'N-01-C1', x: 255, y: 37, z: 95, type: 72, tier: 'T2'}, /* 崖顶棚内 */
  {id: 'N-02-C1', x: 187, y: 25, z: 120, type: 72, tier: 'T1'}, /* 小屋内 */
  {id: 'N-03-C1', x: 292, y: 26, z: 106, type: 72, tier: 'T1'}, /* 湖心岛 */
  {id: 'N-04-C1', x: 84, y: 26, z: 132, type: 72, tier: 'T2'}, /* 木排 */
  {id: 'N-05-C1', x: 90, y: 25, z: 237, type: 72, tier: 'T1'}, /* 西桥头石龛 */
  {id: 'N-06-C1', x: 128, y: 29, z: 221, type: 72, tier: 'T2'}, /* 灯房内 */
  {id: 'N-07-C1', x: 85, y: 21, z: 81, type: 72, tier: 'T2'}, /* 塔底灯房 */
  {id: 'N-07-C2', x: 82, y: 5, z: 66, x2: 83, type: 71, tier: 'T4'}, /* 王座厅王座箱 */
  {id: 'N-08-C1', x: 141, y: 19, z: 90, type: 72, tier: 'T2'}, /* 根厅储藏室 */
  {id: 'N-08-C2', x: 146, y: 11, z: 88, x2: 147, type: 71, tier: 'T3'}, /* 巢主厅王座箱 */
  {id: 'N-09-C1', x: 356, y: 20, z: 92, type: 72, tier: 'T2'}, /* 营地厅 */
  {id: 'N-09-C2', x: 346, y: 10, z: 88, x2: 347, type: 71, tier: 'T3'}, /* 巢主厅王座箱 */
  {id: 'N-10-C1', x: 372, y: 25, z: 211, type: 72, tier: 'T1'}, /* 驿栈一层 */
  {id: 'N-11-C1', x: 404, y: 36, z: 128, x2: 405, type: 71, tier: 'T3'}, /* 最高柱顶 */
  {id: 'N-12-C1', x: 166, y: 19, z: 66, type: 72, tier: 'T1'}, /* 入口厅 */
  {id: 'N-12-C2', x: 160, y: 19, z: 56, type: 72, tier: 'T2'}, /* 巢心旁 */
  {id: 'N-13-C1', x: 336, y: 19, z: 140, type: 72, tier: 'T1'}, /* 入口厅 */
  {id: 'N-13-C2', x: 338, y: 19, z: 133, type: 72, tier: 'T2'}, /* 箭房 */
  {id: 'N-15-C1', x: 240, y: 25, z: 57, type: 72, tier: 'T1'}, /* 帐篷内 */
  {id: 'N-天-C1', x: 286, y: 42, z: 116, x2: 287, type: 71, tier: 'T3'}, /* 岛 2 棚顶 */
  {id: 'N-天-C2', x: 302, y: 39, z: 128, x2: 303, type: 71, tier: 'T4'}, /* 末岛心 */
];
const S_CHESTS = [ /* S 稿 E.2 落点表 21 行(T1 7 · T2 8 · T3 4 · T4 2) */
  {id: 'S-01-C1', x: 225, y: 40, z: 393, x2: 226, type: 71, tier: 'T3'}, /* 木阶 14 级顶 */
  {id: 'S-02-C1', x: 280, y: 24, z: 367, type: 72, tier: 'T1'},
  {id: 'S-03-C1', x: 187, y: 26, z: 357, type: 72, tier: 'T1'},
  {id: 'S-04-C1', x: 96, y: 24, z: 313, type: 72, tier: 'T2'}, /* 常驻女巫 */
  {id: 'S-06-C1', x: 125, y: 27, z: 251, type: 72, tier: 'T1'},
  {id: 'S-07-C1', x: 353, y: 19, z: 382, type: 72, tier: 'T2'}, /* L1 军械库 */
  {id: 'S-07-C2', x: 367, y: 5, z: 377, x2: 368, type: 71, tier: 'T4'}, /* L3 王座箱 */
  {id: 'S-08-C1', x: 356, y: 8, z: 328, type: 72, tier: 'T2'}, /* L2 货舱 */
  {id: 'S-08-C2', x: 350, y: 8, z: 314, x2: 351, type: 71, tier: 'T3'}, /* L2 船底厅王座箱 */
  {id: 'S-09-C1', x: 402, y: 26, z: 344, type: 72, tier: 'T2'}, /* 丘上料棚 */
  {id: 'S-10-C1', x: 409, y: 37, z: 316, type: 72, tier: 'T2'}, /* 石阶坡道 14 级 */
  {id: 'S-11-C1', x: 234, y: 25, z: 419, type: 72, tier: 'T1'},
  {id: 'S-13-C1', x: 108, y: 9, z: 357, type: 72, tier: 'T2'}, /* L2 侧室 */
  {id: 'S-13-C2', x: 115, y: 9, z: 358, x2: 116, type: 71, tier: 'T3'}, /* L2 巢主厅王座箱 */
  {id: 'S-14-C1', x: 326, y: 26, z: 416, type: 72, tier: 'T1'},
  {id: 'S-14-C2', x: 337, y: 21, z: 411, type: 72, tier: 'T2'}, /* 巢心旁 */
  {id: 'S-15-C1', x: 262, y: 25, z: 427, type: 72, tier: 'T1'},
  {id: 'S-15-C2', x: 273, y: 20, z: 421, type: 72, tier: 'T2'}, /* 巢心旁 */
  {id: 'S-16-C1', x: 240, y: 24, z: 456, type: 72, tier: 'T1'}, /* 半埋: 箱块替换顶块, 箱面与沙面齐平 */
  {id: 'S-天-C1', x: 240, y: 41, z: 380, x2: 241, type: 71, tier: 'T3'}, /* 浮岛 */
  {id: 'S-天-C2', x: 271, y: 37, z: 404, x2: 272, type: 71, tier: 'T4'}, /* 浮岛 */
];
const U_CHESTS = [ /* U 稿 E 节 16 行(T1 6 · T2 5 · T3 3 · T4 2) */
  ...advShiftAll([ /* 四行已校准(T-FOR-11 两行 / T-FOR-12 两行, 内容坐标书写, 随 o 平移) */
    {id: 'U-01-C1', x: 124, y: 13, z: 56, type: 72, tier: 'T1'}, /* 煤硐灯房(世界 284,13,216) */
    {id: 'U-02-C1', x: 8, y: 12, z: 53, type: 72, tier: 'T1'}, /* 铁硐灯房(世界 168,12,213) */
    {id: 'U-01-C2', x: 131, y: 11, z: 50, type: 72, tier: 'T2'}, /* 东工具房(世界 291,11,210) */
    {id: 'U-02-C2', x: 0, y: 9, z: 45, type: 72, tier: 'T2'}, /* 西掌子面(世界 160,9,205) */
  ], ['x'], ['z']),
  /* 其余 12 行仍占位(480² 绝对值, 不过平移, 待后票校准) */
  {id: 'U-03-C1', x: 234, y: 10, z: 137, type: 72, tier: 'T1'}, /* 北岭井底车场 */
  {id: 'U-03-C2', x: 226, y: 9, z: 136, type: 72, tier: 'T2'}, /* 蠹虫巢侧室 */
  {id: 'U-03-C3', x: 226, y: 9, z: 121, x2: 227, type: 71, tier: 'T3'}, /* 账房(矿洞保险箱) */
  {id: 'U-04-C1', x: 248, y: 9, z: 352, type: 72, tier: 'T1'}, /* 南坡井底车场 */
  {id: 'U-04-C2', x: 233, y: 8, z: 351, type: 72, tier: 'T2'}, /* 守卫房 */
  {id: 'U-05-C1', x: 242, y: 13, z: 214, type: 72, tier: 'T1'}, /* 家下环岔口厅 */
  {id: 'U-06-C1', x: 249, y: 3, z: 260, type: 72, tier: 'T2'}, /* 北廊东端营地 */
  {id: 'U-06-C2', x: 244, y: 7, z: 320, x2: 245, type: 71, tier: 'T3'}, /* 南径最后营地 */
  {id: 'U-07-C1', x: 101, y: 9, z: 235, type: 72, tier: 'T1'}, /* 沉桥下 */
  {id: 'U-09-C1', x: 224, y: 3, z: 266, x2: 225, type: 71, tier: 'T3'}, /* 西室 */
  {id: 'U-09-C2', x: 245, y: 4, z: 279, x2: 246, type: 71, tier: 'T4'}, /* 王座 */
  {id: 'U-09-C3', x: 248, y: 4, z: 264, x2: 249, type: 71, tier: 'T4'}, /* 储藏室 */
];

/* 全图清单唯一权威: 16 + 21 + 21 + 16 = 74 行(主稿 §3.3.3 配额 K 8/6/2/0 ·
   N 7/8/4/2 · S 7/8/4/2 · U 6/5/3/2; 档合计 T1 28 · T2 27 · T3 13 · T4 6) */
const ADV_LOOT_CHESTS = [...K_CHESTS, ...K_CHESTS_DOUBLE, ...N_CHESTS, ...S_CHESTS, ...U_CHESTS];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_LOOT_CHESTS, ADV_LOOT_TIERS};
}
