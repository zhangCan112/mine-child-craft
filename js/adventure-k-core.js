'use strict';
/* ============================================================
   冒险·核心分区建场 (AdventureK, 术语见 GLOSSARY.md) — 应用层·建场件
   ------------------------------------------------------------
   K 分区建场件仓的单一入口, 只接 K 分区「新件」(K 稿 B 节各件);
   **存量件的原地升级留在 adventure-core 原函数**(望塔/广场/农田等不动窝)
   ——advBuildK 只接新件, 这是模块边界的钉死语义。建场总装按 U 稿
   B.13/impl-plan §A.5 序位调用(石阵后北/南分区前); T-FOR-18 起实体化,
   首件 K-09 近巢地窖(掏腔+巢心件+地表读法+地盘标记环), 后续 K 新件
   (K-10/K-11/K-19)随 K 线建场票逐件入列。
   坐标口径: 本文件书写值一律 K 稿内容坐标(10-core.md §D 原文), 写块前
   经 ADV_O 平移(160² o={0,0} 恒等书写值, 480² o={160,160} 生效);
   确定性掷点走 advContentRand(世界坐标减 o 还原内容坐标再掷, 两档逐值
   同构)。
   interface: advBuildK()(K 分区新件建场总入口; 现 = K-09 近巢地窖)
   依赖(均经全局名, 调用期解析): voxel.js 的 setBlockRaw/getBlock ·
     scene-kit.js 的 SceneKit.fill(引擎件, 恒先载); adventure-core 的
     ADV_O/advContentRand · adventure-loot-core 的 advLootRegister(装载序
     在本文件之前——index.html 分区四件末位)。方块 id 一律数值字面量
     (70 巢心/72 小真宝箱/41 耕地/82 熄篝火/97 木栅栏/14 苔石/4 圆石;
     宿主域无 config 具名常量, loot-build 同款口径, 零 config 依赖)。
   可测性: 零 THREE · 零 DOM · 有单测(test/adventure-k-core.test.js)
   ============================================================ */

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
   test/adventure-core.test.js T-FOR-09 段同表语义双档复核)。 */

function advBuildK09() {
  const ox = ADV_O.x;
  const oz = ADV_O.z;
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
     (D.1 盐值), 由疏到密=越靠巢越密(内带 r<6 面密度 ≥ 外带, 家的边界
     斑带同向)。只换草皮面: y24 为草皮且上方空气才写——湖面水格/丘体
     脚下/栅栏耕地路标石脚下天然让位, 斑点嵌平可走 */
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

function advBuildK() {/* K 分区新件建场总入口(§A.5/U 稿 B.13 序位: 石阵后
   北/南分区前); 后续 K 新件在此逐件入列; 存量件原地升级留在
   adventure-core 原函数 */
  advBuildK09();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {advBuildK};
}
