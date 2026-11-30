'use strict';
/* ============================================================
   难度核心 (AdventureDifficultyCore) — 应用层·纯核心
   ------------------------------------------------------------
   冒险模式难度政策「档」的唯一出处: 森林图距离环带档(HOME 家环 +
   D0~D3 四档, 主稿 §3.4.2)与地下地层档(L1~L4, 边界归深档)各凝
   一张表, 外加三个「何处安全/封顶几多」判据函数(家圆 R-05 / 新手
   硐道 R-U10 / 三门落点 N-M05)。机制不携政策: 表值全部写字面量
   (装载序先于 adventure-core, 顶层读其常量即 ReferenceError),
   锚点(小屋中心/坑位/门锚/矿 id)一律调用期解析——挪锚则档与判据
   随之; LEGACY 退化档逐字记现网旧常量, 非森林图取档恒返同一引用,
   「其他图逐字节不变」因此可断言。
   interface: ADV_TIERS(环带档六行)/ADV_STRATA(地层档四行)/
     ADV_HOME_SAFE_R·ADV_LANDSAFE_R·ADV_LAND_CORRIDOR(安全区规格
     常量) · advTierAt(px,pz)·advTierY(y)·advTierOf(row,px,pz)
     (取档三件) · advNightCapAt(px,pz)·advDmgCapAt(px,pz)(环带封
     顶取值) · advHomeSafeAt(px,pz)·advSafeZoneAt(px,py,pz)·
     advLandingSafeAt(px,pz)(安全区三判据)
   依赖(均经全局名, 调用期解析): ADV_HUT_C/ADV_PITS/ADV_EDGE_GEOM/
     B_COAL_ORE/B_IRON_ORE(adventure-core)。index.html 装载序:
     adventure-spawn-core → 本文件 → adventure-core → 壳
   可测性: 零 THREE·零 DOM·有单测(test/adventure-difficulty-core.test.js)
   ============================================================ */

/* ---------- 安全区规格三常量(设计初值, 规格名回注) ---------- */
const ADV_HOME_SAFE_R = 24; /* FR-HOME-SAFE-R: 家圆半径, 家环 d≤24(主稿 §3.1.2) */
const ADV_LANDSAFE_R = 9; /* FR-N-LANDSAFE-R: 落点门圆半径(N 稿 J.2) */
const ADV_LAND_CORRIDOR = 14; /* FR-N-LAND-CORRIDOR: 落点走廊纵深(N 稿 J.2) */

/* ---------- 环带档六行(主稿 §3.4.2 波次 0 订正回灌版): 选择谓词闭右 d>dLo && d≤dHi ---------- */
const ADV_TIERS = [
  {id: 'HOME', dLo: -Infinity, dHi: ADV_HOME_SAFE_R, nightCap: 0, dmgCap: 0, nestMin: 0, nestMax: 0,
    respawnT: 0, aggroR: 0, leashR: 0, pool: []},
  {id: 'D0', dLo: 24, dHi: 40, nightCap: 12, dmgCap: 4, nestMin: 2, nestMax: 3, respawnT: 60,
    aggroR: 12, leashR: 16, pool: [['zombie', 2], ['spider', 1], ['creeper', 1]]},
  {id: 'D1', dLo: 40, dHi: 85, nightCap: 13, dmgCap: 10, nestMin: 3, nestMax: 4, respawnT: 60,
    aggroR: 13, leashR: 18, pool: [['zombie', 3], ['spider', 2], ['creeper', 2], ['skeleton', 1]]},
  {id: 'D2', dLo: 85, dHi: 150, nightCap: 15, dmgCap: 11, nestMin: 4, nestMax: 4, respawnT: 90,
    aggroR: 14, leashR: 20, pool: [['zombie', 3], ['spider', 2], ['creeper', 2], ['skeleton', 2]]},
  {id: 'D3', dLo: 150, dHi: Infinity, nightCap: 18, dmgCap: 12, nestMin: 5, nestMax: 5, respawnT: 120,
    aggroR: 16, leashR: 24,
    pool: [['zombie', 3], ['spider', 2], ['creeper', 2], ['skeleton', 2], ['enderman', 1]]},
  {id: 'LEGACY', dLo: null, dHi: null, nightCap: 12, dmgCap: 10, nestMin: 2, nestMax: 3, respawnT: 60,
    aggroR: 12, leashR: 16, pool: [['zombie', 2], ['creeper', 1], ['spider', 1]]},
];

/* ---------- 地层档四行(§3.4.2 L 档行): 谓词取首个 y≤yMax 的行(边界归深档) ---------- */
const ADV_STRATA = [
  {id: 'L4', yMax: 5, nightCap: 18, dmgCap: 12, nestMin: 5, nestMax: 5, respawnT: 120,
    aggroR: 16, leashR: 24, pool: []},
  {id: 'L3', yMax: 11, nightCap: 18, dmgCap: 12, nestMin: 5, nestMax: 5, respawnT: 120,
    aggroR: 16, leashR: 24, pool: []},
  {id: 'L2', yMax: 15, nightCap: 18, dmgCap: 11, nestMin: 4, nestMax: 4, respawnT: 90,
    aggroR: 14, leashR: 20, pool: []},
  {id: 'L1', yMax: Infinity, nightCap: 18, dmgCap: 10, nestMin: 3, nestMax: 4, respawnT: 60,
    aggroR: 13, leashR: 18, pool: []},
];

/* ---------- 取档三件 ---------- */

/* LEGACY 退化行出口(同引用同一性: 「其他图逐字节不变」的断言基础) */
function advLegacyTier() {
  return ADV_TIERS[5];
}

/* 环带取档: 距小屋中心(ADV_HUT_C 调用期)按闭右区间 24|40|85|150 选行;
   读数异常(NaN)比较恒假落空 → 兜底退化档 */
function advTierAt(px, pz) {
  const d = Math.hypot(px - ADV_HUT_C.x, pz - ADV_HUT_C.z);
  for (const row of ADV_TIERS) {
    if (row.dLo === null) continue; /* LEGACY 永不被距离选中 */
    if (d > row.dLo && d <= row.dHi) return row;
  }
  return advLegacyTier();
}

/* 地层取档: 浅表只认 yMax 升序, 取首个 y≤yMax 的行(边界归深档);
   兜底返最深档(读数异常按更严处断) */
function advTierY(y) {
  for (const s of ADV_STRATA) {
    if (y <= s.yMax) return s;
  }
  return ADV_STRATA[0];
}

/* 行取档: 非森林图行(无 tiers 字段)恒返退化档同一引用; 巢行带 y 且
   y<17 走地层档(腔体按自身深度, R-G10), 否则按玩家位置走环带档 */
function advTierOf(row, px, pz) {
  if (!row || !row.tiers) return advLegacyTier();
  if (row.y != null && row.y < 17) return advTierY(row.y);
  return advTierAt(px, pz);
}

/* 环带封顶取值: 夜怪封顶/伤害封顶随玩家所在环带(§3.4.4) */
function advNightCapAt(px, pz) {
  return advTierAt(px, pz).nightCap;
}

function advDmgCapAt(px, pz) {
  return advTierAt(px, pz).dmgCap;
}

/* ---------- 安全区三判据 ---------- */

/* 家圆判据(R-05/H1): 以小屋中心为心半径 ADV_HOME_SAFE_R, 闭(家环 d≤24) */
function advHomeSafeAt(px, pz) {
  return Math.hypot(px - ADV_HUT_C.x, pz - ADV_HUT_C.z) <= ADV_HOME_SAFE_R;
}

/* 新手硐道矩形(R-U10 字面, 以坑位为锚): 煤硐 [cx+4,cx+24]×[cz−1,cz+4]×
   y[12,24] · 铁硐 [cx−16,cx+2]×[cz+3,cz+9]×y[11,22], 全闭区间;
   矿 id(B_COAL_ORE/B_IRON_ORE)调用期解析, 他种矿坑不设区 */
function advAditRect(pit) {
  if (pit.ore.id === B_COAL_ORE) {
    return {x1: pit.cx + 4, x2: pit.cx + 24, z1: pit.cz - 1, z2: pit.cz + 4, y1: 12, y2: 24};
  }
  if (pit.ore.id === B_IRON_ORE) {
    return {x1: pit.cx - 16, x2: pit.cx + 2, z1: pit.cz + 3, z2: pit.cz + 9, y1: 11, y2: 22};
  }
  return null;
}

/* 安全区 = 家圆 ∪ 两条新手硐道: 家圆分支不看 y; 矩形每次调用按
   ADV_PITS 现值重算(坑挪则区随, 函数求值非抄死字面) */
function advSafeZoneAt(px, py, pz) {
  if (advHomeSafeAt(px, pz)) return true;
  for (const pit of ADV_PITS) {
    const r = pit && pit.ore ? advAditRect(pit) : null;
    if (r && px >= r.x1 && px <= r.x2 && pz >= r.z1 && pz <= r.z2 &&
        py >= r.y1 && py <= r.y2) {
      return true;
    }
  }
  return false;
}

/* 三门落点保护带(N-M05): 走廊矩形自门锚派生(G.6 480 档逐值)——
   北走廊 [px−4,px+4]×[pz+2,pz+纵深+3] · 西走廊 [px+2,px+纵深+3]×
   [pz−4,pz+4] · 东保护带 patch [px−44.5,px−29.5]×[pz−3.5,pz+3.5] ·
   东主路两行 [px−44.5,px]×[pz+1.5,pz+3.5]; 南门不收 */
function advLandingCorridors(g) {
  const n = g.north;
  const w = g.west;
  const e = g.east;
  return [
    {x1: n.px - 4, x2: n.px + 4, z1: n.pz + 2, z2: n.pz + ADV_LAND_CORRIDOR + 3},
    {x1: w.px + 2, x2: w.px + ADV_LAND_CORRIDOR + 3, z1: w.pz - 4, z2: w.pz + 4},
    {x1: e.px - 44.5, x2: e.px - 29.5, z1: e.pz - 3.5, z2: e.pz + 3.5},
    {x1: e.px - 44.5, x2: e.px, z1: e.pz + 1.5, z2: e.pz + 3.5},
  ];
}

/* 落点安全判据: 三门锚(ADV_EDGE_GEOM.homeGates 调用期)圆半径
   ADV_LANDSAFE_R 闭 ∪ 门锚派生走廊矩形闭 */
function advLandingSafeAt(px, pz) {
  const g = ADV_EDGE_GEOM.homeGates;
  for (const dir of ['north', 'west', 'east']) {
    const gate = g[dir];
    if (gate && Math.hypot(px - gate.px, pz - gate.pz) <= ADV_LANDSAFE_R) return true;
  }
  for (const r of advLandingCorridors(g)) {
    if (px >= r.x1 && px <= r.x2 && pz >= r.z1 && pz <= r.z2) return true;
  }
  return false;
}

/* 尾导出守卫: 浏览器经典 script 顶层声明即全局, 无模块系统; Node 单测
   require 取件(守卫形态与 adventure-spawn-core.js 先例一致,
   词 module 只在守卫块内出现, 装载纪律扫描) */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_TIERS, ADV_STRATA, ADV_HOME_SAFE_R, ADV_LANDSAFE_R,
    ADV_LAND_CORRIDOR, advTierAt, advTierY, advTierOf, advNightCapAt,
    advDmgCapAt, advHomeSafeAt, advSafeZoneAt, advLandingSafeAt};
}
