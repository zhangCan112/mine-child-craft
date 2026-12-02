'use strict';
/* 难度核心 (js/adventure-difficulty-core.js) 单测 — node --test (零依赖)
   运行: node --test test/adventure-difficulty-core.test.js
   T-FOR-02 红测: ADV_TIERS 六行数值逐项对主稿 §3.4.2(波次 0 订正回灌版),
   LEGACY 逐项等于旧常量(ADV_NIGHT.CAP/ADV_DMG_CAP/巢守五件), 三个安全区
   判据每条边界内外各取一点(R-05 家圆 / R-U10 硐道矩形 / N-M05 落点门)。
   装载零副作用与「装载期不读 adventure-core 常量」(impl-plan §A.2 硬规则 1)
   由 bare-require 先行证明: require 先于任何全局注入, 模块顶层若读
   ADV_HUT_C/ADV_PITS/ADV_EDGE_GEOM 即在此 ReferenceError。
   装具: 真引擎件 vm 同一上下文(W4-00 显式定档 480 产线档——R-U10/N-M05
   矩形均为 480 字面), adventure-core 只为取旧常量与门锚/坑锚真值;
   判据函数全部调用期解析消费全局名, 测试以覆写全局验证派生。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
/* 红因前置(§A.2 硬规则 1): bare-require 先于全局注入——加载零依赖零副作用 */
const Diff = require('../js/adventure-difficulty-core.js');
const SRC = fs.readFileSync(path.join(ROOT, 'js/adventure-difficulty-core.js'), 'utf8');

/* 源码卫生: 剥注释后再扫(头注「零 THREE·零 DOM」字样不算引用) */
const STRIPPED = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

/* 池的多重集比较: [种,权重] 序与语义无关(advWeightedPick 按权重分段), 按种名排序 */
const normPool = (pool) => pool.map(([t, w]) => [t, w]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
const tierById = (id) => Diff.ADV_TIERS.find((r) => r.id === id);

/* ============ 模块面与装载纪律 ============ */

test('模块面: interface 九件齐备, 常量三件为规格设计初值', () => {
  for (const fn of ['advTierAt', 'advTierY', 'advTierOf', 'advNightCapAt', 'advDmgCapAt',
    'advHomeSafeAt', 'advSafeZoneAt', 'advLandingSafeAt']) {
    assert.strictEqual(typeof Diff[fn], 'function', 'interface 缺函数: ' + fn);
  }
  assert.strictEqual(Diff.ADV_HOME_SAFE_R, 24, 'FR-HOME-SAFE-R 设计初值 24(主稿 §3.1.2)');
  assert.strictEqual(Diff.ADV_LANDSAFE_R, 9, 'FR-N-LANDSAFE-R 设计初值 9(N 稿 J.2)');
  assert.strictEqual(Diff.ADV_LAND_CORRIDOR, 14, 'FR-N-LAND-CORRIDOR 设计初值 14(N 稿 J.2)');
});

test('装载纪律: 顶层只有常量与函数声明, 零 THREE 零 DOM 零全局写(§A.7-6)', () => {
  assert.ok(!/\bTHREE\b/.test(STRIPPED), '零 THREE(纯判据不碰引擎渲染)');
  assert.ok(!/\bdocument\b/.test(STRIPPED) && !/\bwindow\b/.test(STRIPPED) &&
    !/\bcreateElement\b/.test(STRIPPED), '零 DOM');
  assert.ok(!/\brequire\s*\(/.test(STRIPPED), '零 require(经典 script 共享词法, 无模块系统)');
  const guardIdx = STRIPPED.search(/if\s*\(\s*typeof\s+module\s*!==\s*'undefined'/);
  assert.ok(guardIdx >= 0, '尾导出双端守卫在位(module 守卫形)');
  const firstModule = STRIPPED.indexOf('module');
  assert.ok(firstModule === STRIPPED.indexOf('module', guardIdx),
      'module 词元只在尾导出守卫内使用(装载面零模块系统残留)');
  assert.ok(!/\bglobalThis\b/.test(STRIPPED), '零全局写(顶层只声明, 不注入)');
});

/* ============ ADV_TIERS 六行: 四档数值逐项对主稿 §3.4.2 ============ */

test('ADV_TIERS: 六行齐备, 行序 HOME D0 D1 D2 D3 LEGACY', () => {
  assert.deepStrictEqual(Diff.ADV_TIERS.map((r) => r.id),
      ['HOME', 'D0', 'D1', 'D2', 'D3', 'LEGACY'], '六行(家环 + 四档 + 退化档)');
});

test('ADV_TIERS D0: 24<d≤40 复活缓冲档——伤害封顶降 4, 其余原样现状(§3.4.2)', () => {
  const r = tierById('D0');
  assert.strictEqual(r.nightCap, 12, '夜怪封顶 12(现状)');
  assert.strictEqual(r.dmgCap, 4, '伤害封顶 4(原 10: 复活缓冲——血 5 挨一下剩 1 跑得回家)');
  assert.strictEqual(r.nestMin, 2, '巢守存量下限 2(现状)');
  assert.strictEqual(r.nestMax, 3, '巢守存量上限 3(现状)');
  assert.strictEqual(r.respawnT, 60, '再刷 60 秒(现状)');
  assert.strictEqual(r.aggroR, 12, '索敌 12(现状)');
  assert.strictEqual(r.leashR, 16, '收队 16(现状)');
  assert.strictEqual(r.dHi, 40, '上界 d≤40');
  assert.deepStrictEqual(normPool(r.pool), normPool([['zombie', 2], ['spider', 1], ['creeper', 1]]),
      '夜池 僵尸2 蜘蛛1 苦力怕1(现状, 无远程)');
});

test('ADV_TIERS D1: 40<d≤85 第一只远程入场(§3.4.2)', () => {
  const r = tierById('D1');
  assert.strictEqual(r.nightCap, 13, '夜怪封顶 13');
  assert.strictEqual(r.dmgCap, 10, '伤害封顶 10(=今天的体感)');
  assert.strictEqual(r.nestMin, 3, '巢守存量下限 3');
  assert.strictEqual(r.nestMax, 4, '巢守存量上限 4');
  assert.strictEqual(r.respawnT, 60, '再刷 60 秒');
  assert.strictEqual(r.aggroR, 13, '索敌 13');
  assert.strictEqual(r.leashR, 18, '收队 18');
  assert.strictEqual(r.dHi, 85, '上界 d≤85');
  assert.deepStrictEqual(normPool(r.pool),
      normPool([['zombie', 3], ['spider', 2], ['creeper', 2], ['skeleton', 1]]),
      '夜池 僵尸3 蜘蛛2 苦力怕2 骷髅1(第一只会射箭的)');
});

test('ADV_TIERS D2: 85<d≤150 再刷变慢打完有喘息(§3.4.2)', () => {
  const r = tierById('D2');
  assert.strictEqual(r.nightCap, 15, '夜怪封顶 15');
  assert.strictEqual(r.dmgCap, 11, '伤害封顶 11');
  assert.strictEqual(r.nestMin, 4, '巢守存量 4');
  assert.strictEqual(r.nestMax, 4, '巢守存量 4(单值档)');
  assert.strictEqual(r.respawnT, 90, '再刷 90 秒');
  assert.strictEqual(r.aggroR, 14, '索敌 14');
  assert.strictEqual(r.leashR, 20, '收队 20');
  assert.strictEqual(r.dHi, 150, '上界 d≤150');
  assert.deepStrictEqual(normPool(r.pool),
      normPool([['zombie', 3], ['spider', 2], ['creeper', 2], ['skeleton', 2]]),
      '夜池 僵尸3 蜘蛛2 苦力怕2 骷髅2');
});

test('ADV_TIERS D3: d>150 边地圈区域之主的地界(§3.4.2)', () => {
  const r = tierById('D3');
  assert.strictEqual(r.nightCap, 18, '夜怪封顶 18(=全局实体上限 FR-MOB-CAP-MAX)');
  assert.strictEqual(r.dmgCap, 12, '伤害封顶 12(上限: 12×3=36≥30 无甲至少三击)');
  assert.strictEqual(r.nestMin, 5, '巢守存量 5');
  assert.strictEqual(r.nestMax, 5, '巢守存量 5(单值档)');
  assert.strictEqual(r.respawnT, 120, '再刷 120 秒');
  assert.strictEqual(r.aggroR, 16, '索敌 16');
  assert.strictEqual(r.leashR, 24, '收队 24');
  assert.strictEqual(r.dHi, Infinity, '上界开放(d>150 全收)');
  assert.deepStrictEqual(normPool(r.pool),
      normPool([['zombie', 3], ['spider', 2], ['creeper', 2], ['skeleton', 2], ['enderman', 1]]),
      '夜池 僵尸3 蜘蛛2 苦力怕2 骷髅2 末影人1(带内换单种池是壳层逻辑, 表存全池)');
});

test('ADV_TIERS HOME: 家环 d≤24 全零 = 无怪(§3.4.2 首行)', () => {
  const r = tierById('HOME');
  assert.strictEqual(r.dHi, 24, '家环上界 d≤24(与 ADV_HOME_SAFE_R 同一设计值)');
  assert.strictEqual(r.nightCap, 0, '夜怪封顶 0(无怪)');
  assert.strictEqual(r.dmgCap, 0, '伤害封顶 0(家环绝对安全)');
  assert.strictEqual(r.nestMin, 0, '巢守存量 0');
  assert.strictEqual(r.nestMax, 0, '巢守存量 0');
  assert.strictEqual(r.respawnT, 0, '再刷 0(不刷)');
  assert.strictEqual(r.aggroR, 0, '索敌 0');
  assert.strictEqual(r.leashR, 0, '收队 0');
  assert.strictEqual(r.pool.length, 0, '夜池空(无怪)');
});

test('ADV_TIERS HOME 上界与家圆半径同源: dHi === ADV_HOME_SAFE_R', () => {
  assert.strictEqual(tierById('HOME').dHi, Diff.ADV_HOME_SAFE_R,
      '同一设计值 FR-HOME-SAFE-R/DR-HOME-R=24(主稿 §10 对表 10)');
});

/* ============ ADV_STRATA 地层档四行(advTierY 的表) ============ */

test('ADV_STRATA: L4 L3 L2 L1 四行, 数值对 §3.4.2 L 档行', () => {
  assert.deepStrictEqual(Diff.ADV_STRATA.map((r) => r.id), ['L4', 'L3', 'L2', 'L1'],
      '地层四行, 深档在前(浅表只认 yMax 升序)');
  const [l4, l3, l2, l1] = Diff.ADV_STRATA;
  assert.strictEqual(l1.nightCap, 18, 'L1 夜怪封顶 18(全局口径)');
  assert.strictEqual(l1.dmgCap, 10, 'L1 伤害封顶 10(D1 档)');
  assert.strictEqual(l1.nestMin, 3, 'L1 巢守存量下限 3(D1 档)');
  assert.strictEqual(l1.nestMax, 4, 'L1 巢守存量上限 4(D1 档)');
  assert.strictEqual(l1.respawnT, 60, 'L1 再刷 60 秒');
  assert.strictEqual(l1.aggroR, 13, 'L1 索敌 13');
  assert.strictEqual(l1.leashR, 18, 'L1 收队 18');
  assert.strictEqual(l2.nightCap, 18, 'L2 夜怪封顶 18');
  assert.strictEqual(l2.dmgCap, 11, 'L2 伤害封顶 11(D2 档)');
  assert.strictEqual(l2.nestMin, 4, 'L2 巢守存量 4(D2 档)');
  assert.strictEqual(l2.nestMax, 4, 'L2 巢守存量 4');
  assert.strictEqual(l2.respawnT, 90, 'L2 再刷 90 秒');
  assert.strictEqual(l2.aggroR, 14, 'L2 索敌 14');
  assert.strictEqual(l2.leashR, 20, 'L2 收队 20');
  for (const s of [l3, l4]) {
    assert.strictEqual(s.dmgCap, 12, s.id + ' 伤害封顶 12(D3 档)');
    assert.strictEqual(s.nestMin, 5, s.id + ' 巢守存量 5(D3 档)');
    assert.strictEqual(s.nestMax, 5, s.id + ' 巢守存量 5');
    assert.strictEqual(s.respawnT, 120, s.id + ' 再刷 120 秒');
    assert.strictEqual(s.aggroR, 16, s.id + ' 索敌 16');
    assert.strictEqual(s.leashR, 24, s.id + ' 收队 24');
    assert.strictEqual(s.nightCap, 18, s.id + ' 夜怪封顶 18(全局)');
  }
  for (const s of Diff.ADV_STRATA) {
    assert.strictEqual(s.pool.length, 0, s.id + ' 夜池空(地下无随机刷怪, 现状)');
  }
});

/* ============ 真引擎件装具(480 产线档): 旧常量与门锚/坑锚真值 ============ */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=480', protocol: 'file:'}}); /* W4-00 显式定档: 480 产线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js',
  'js/voxel.js', 'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const api = vm.runInContext(`({
  getBlock, setBlockRaw, blockKey, isOpaque, SceneKit, PrefabKit, Daylight, groundTop,
  BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H,
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
  B_SAPLING, B_TORCH, B_TNT, B_GRASS_TUFT, B_BED, B_BED_FOOT, DAYLIGHT,
  B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W, B_CACTUS,
  B_WHEAT_0, B_WHEAT_1, B_WHEAT_2, B_SNOW, B_ICE, B_SANDSTONE, B_GLOWSTONE, B_CHEST,
  B_SNOWY_GRASS, B_DEAD_BUSH, B_ORCHID, B_SNOWY_LEAVES,
  B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN,
  CascadeCore, B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
  B_SLAB_PLANKS, B_SLAB_PLANKS_TOP, B_FENCE_PLANKS, B_SPAWNER, B_OBSIDIAN, B_PORTAL,
  B_NETHER_BRICK, ITEMS, isTool, toolOf, breakTime, stackMax, durOf,
  mkInventory, add, count, remove, damageTool, serialize, deserialize, INV_SLOTS,
  rollBlockDrop, rollDrops, FUEL, fuelUnits, smeltOf, SMELT_T,
})`, eng);
Object.assign(globalThis, api); /* 纯核心经全局名消费真件(经典 script 词法环境) */
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
const Core = require('../js/adventure-core.js'); /* 只为取旧常量与门锚/坑锚真值 */
Object.assign(globalThis, Core);

const HUT = ADV_HUT_C; /* 480 档: {x: 221, z: 241}(小屋中心, 圈层锚点) */
const GATES = ADV_EDGE_GEOM.homeGates; /* 480 档: 北(218,23) 西(31,230) 东(476.5,232.5) */

/* ============ LEGACY 逐项等于旧常量(票面验收) ============ */

test('LEGACY: 逐项等于现网旧常量(§A.4-2 退化档清单)', () => {
  const lg = tierById('LEGACY');
  assert.strictEqual(lg.nightCap, ADV_NIGHT.CAP, '夜怪封顶 = ADV_NIGHT.CAP');
  assert.strictEqual(lg.nightCap, 12, '且字面 12(双保险)');
  assert.strictEqual(lg.dmgCap, ADV_DMG_CAP, '伤害封顶 = ADV_DMG_CAP');
  assert.strictEqual(lg.dmgCap, 10, '且字面 10');
  assert.strictEqual(lg.nestMin, ADV_NEST_MIN, '巢守存量下限 = ADV_NEST_MIN');
  assert.strictEqual(lg.nestMin, 2, '且字面 2');
  assert.strictEqual(lg.nestMax, ADV_NEST_MAX, '巢守存量上限 = ADV_NEST_MAX');
  assert.strictEqual(lg.nestMax, 3, '且字面 3');
  assert.strictEqual(lg.respawnT, ADV_NEST_RESPAWN_T, '再刷 = ADV_NEST_RESPAWN_T');
  assert.strictEqual(lg.respawnT, 60, '且字面 60');
  assert.strictEqual(lg.aggroR, ADV_NEST_AGGRO_R, '索敌 = ADV_NEST_AGGRO_R');
  assert.strictEqual(lg.aggroR, 12, '且字面 12');
  assert.strictEqual(lg.leashR, ADV_NEST_LEASH_R, '收队 = ADV_NEST_LEASH_R');
  assert.strictEqual(lg.leashR, 16, '且字面 16');
  assert.deepStrictEqual(normPool(lg.pool), normPool(ADV_NIGHT.POOL),
      '夜池 = ADV_NIGHT.POOL(现状缺省池多重集)');
});

test('advTierOf: 行无 tiers 恒得 LEGACY 同一对象——「其他图逐字节不变」可断言(§A.4-2)', () => {
  const lg = tierById('LEGACY');
  assert.strictEqual(Diff.advTierOf({id: 'snow', nests: []}, 0, 0), lg, '远征图行 → LEGACY 同一引用');
  assert.strictEqual(Diff.advTierOf({}, 0, 0), lg, '空行同样回落');
  assert.strictEqual(Diff.advTierOf(null, 0, 0), lg, 'null 行防御性回落');
});

/* ============ advTierAt: 环带档边界内外各取一点(§3.4.2 档界) ============ */

test('advTierAt: 家环/D0/D1/D2/D3 档界逐点——闭右区间 24|40|85|150', () => {
  const at = (d) => Diff.advTierAt(HUT.x + d, HUT.z).id;
  assert.strictEqual(at(0), 'HOME', 'd=0 家环');
  assert.strictEqual(at(24), 'HOME', 'd=24 家环(闭: 家环 d≤24)');
  assert.strictEqual(at(24.5), 'D0', 'd=24.5 D0(家环外第一步)');
  assert.strictEqual(at(40), 'D0', 'd=40 D0(闭右: 24<d≤40)');
  assert.strictEqual(at(40.5), 'D1', 'd=40.5 D1');
  assert.strictEqual(at(85), 'D1', 'd=85 D1(闭右: 40<d≤85)');
  assert.strictEqual(at(85.5), 'D2', 'd=85.5 D2');
  assert.strictEqual(at(150), 'D2', 'd=150 D2(闭右: 85<d≤150)');
  assert.strictEqual(at(150.5), 'D3', 'd=150.5 D3');
  assert.strictEqual(at(200), 'D3', 'd=200 D3(边地圈)');
});

test('advTierAt: 沿 z 轴同判——环带是圆不是方', () => {
  assert.strictEqual(Diff.advTierAt(HUT.x, HUT.z + 30).id, 'D0', 'z 向 d=30 → D0');
  assert.strictEqual(Diff.advTierAt(HUT.x, HUT.z - 100).id, 'D2', 'z 向负向 d=100 → D2');
});

test('advNightCapAt / advDmgCapAt: 按玩家所在环带取封顶(§3.4.4)', () => {
  assert.strictEqual(Diff.advNightCapAt(HUT.x + 30, HUT.z), 12, 'D0 夜怪封顶 12');
  assert.strictEqual(Diff.advDmgCapAt(HUT.x + 30, HUT.z), 4, 'D0 伤害封顶 4');
  assert.strictEqual(Diff.advNightCapAt(HUT.x + 100, HUT.z), 15, 'D2 夜怪封顶 15');
  assert.strictEqual(Diff.advDmgCapAt(HUT.x + 100, HUT.z), 11, 'D2 伤害封顶 11');
  assert.strictEqual(Diff.advNightCapAt(HUT.x + 200, HUT.z), 18, 'D3 夜怪封顶 18');
  assert.strictEqual(Diff.advDmgCapAt(HUT.x + 200, HUT.z), 12, 'D3 伤害封顶 12');
  assert.strictEqual(Diff.advNightCapAt(HUT.x, HUT.z), 0, '家环封顶 0(无怪)');
  assert.strictEqual(Diff.advDmgCapAt(HUT.x, HUT.z), 0, '家环伤害封顶 0');
});

/* ============ advTierY: 地层档(§3.4.2 L1~L4 行) ============ */

test('advTierY: 边界归深档——两档并存取更严(R-G10 同精神)', () => {
  assert.strictEqual(Diff.advTierY(19).id, 'L1', 'y19 → L1(R-G10 锚: K-09 巢心室仍取 D0 档)');
  assert.strictEqual(Diff.advTierY(16).id, 'L1', 'y16 → L1');
  assert.strictEqual(Diff.advTierY(15).id, 'L2', 'y15 → L2(L1 与 L2 并存取更严)');
  assert.strictEqual(Diff.advTierY(12).id, 'L2', 'y12 → L2');
  assert.strictEqual(Diff.advTierY(11).id, 'L3', 'y11 → L3(L2 与 L3 并存取更严)');
  assert.strictEqual(Diff.advTierY(6).id, 'L3', 'y6 → L3');
  assert.strictEqual(Diff.advTierY(5).id, 'L4', 'y5 → L4(L3 与 L4 并存取更严; U-09 锚 y∈[1,5] 深暗带)');
  assert.strictEqual(Diff.advTierY(1).id, 'L4', 'y1 → L4');
});

test('advTierOf: tiers 行按 R-G10 取法——y<17 地层档, 否则环带档', () => {
  assert.strictEqual(Diff.advTierOf({tiers: true, y: 16}, 0, 0).id, 'L1',
      '行有 y 且 y<17 → 地层档(16<17 → L1; 玩家位置(0,0) 不消费)');
  assert.strictEqual(Diff.advTierOf({tiers: true, y: 5}, 0, 0).id, 'L4', 'y5 → 地层最严档');
  assert.strictEqual(Diff.advTierOf({tiers: true, y: 11}, 0, 0).id, 'L3', 'y11 → L3');
  assert.strictEqual(Diff.advTierOf({tiers: true, y: 15}, 0, 0).id, 'L2', 'y15 → L2');
  assert.strictEqual(Diff.advTierOf({tiers: true, y: 17}, HUT.x + 30, HUT.z).id, 'D0',
      'y=17 → 环带档(腔体 y≥17 浅层巢按玩家位置)');
  assert.strictEqual(Diff.advTierOf({tiers: true, y: 19}, HUT.x + 30, HUT.z).id, 'D0',
      'y=19 → 环带档(R-G10 锚: K-09 巢心室 y19 在 L1 上沿仍取 D0——玩家在 D0 环)');
  assert.strictEqual(Diff.advTierOf({tiers: true}, HUT.x + 30, HUT.z).id, 'D0',
      '行无 y(地表巢) → 环带档');
});

/* ============ advHomeSafeAt: 家圆 R-05(H1) ============ */

test('advHomeSafeAt: 家圆以小屋中心为心半径 24, 边界内外各取一点', () => {
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x, HUT.z), true, '圆心在家环内');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x + 24, HUT.z), true, 'd=24 边界点在内(家环 d≤24 闭)');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x + 24.1, HUT.z), false, 'd=24.1 在外');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x - 24, HUT.z), true, '西侧边界点在内');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x, HUT.z + 24), true, '南侧边界点在内');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x, HUT.z + 24.1), false, '南侧界外');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x + 16, HUT.z + 16), true, '对角 d≈22.6 在内(圆不是方)');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x + 17, HUT.z + 17), false, '对角 d≈24.04 在外');
  assert.strictEqual(Diff.advHomeSafeAt(HUT.x + 100, HUT.z), false, '远点在外');
});

/* ============ advSafeZoneAt: 家圆 ∪ 两条新手硐道安全区矩形(R-U10) ============ */

test('advSafeZoneAt: 煤硐矩形 x[264,284] z[211,216] y[12,24] 边界内外各取一点', () => {
  assert.strictEqual(ADV_PITS[0].cx, 260, '480 档煤坑锚 cx=260(100+160)');
  assert.strictEqual(ADV_PITS[0].cz, 212, '480 档煤坑锚 cz=212(52+160)');
  assert.strictEqual(Diff.advSafeZoneAt(274, 18, 212), true, '煤硐矩形内');
  assert.strictEqual(Diff.advSafeZoneAt(264, 18, 212), true, 'x 下界闭');
  assert.strictEqual(Diff.advSafeZoneAt(284, 18, 212), true, 'x 上界闭');
  assert.strictEqual(Diff.advSafeZoneAt(274, 12, 212), true, 'y 下界闭');
  assert.strictEqual(Diff.advSafeZoneAt(274, 24, 212), true, 'y 上界闭');
  assert.strictEqual(Diff.advSafeZoneAt(274, 18, 211), true, 'z 下界闭');
  assert.strictEqual(Diff.advSafeZoneAt(274, 18, 216), true, 'z 上界闭');
  assert.strictEqual(Diff.advSafeZoneAt(263.9, 18, 212), false, 'x 界外 0.1');
  assert.strictEqual(Diff.advSafeZoneAt(284.1, 18, 212), false, 'x 界外 +0.1');
  assert.strictEqual(Diff.advSafeZoneAt(274, 11.9, 212), false, 'y 界外 0.1');
  assert.strictEqual(Diff.advSafeZoneAt(274, 24.1, 212), false, 'y 界外 +0.1');
  assert.strictEqual(Diff.advSafeZoneAt(274, 18, 210.9), false, 'z 界外 0.1');
  assert.strictEqual(Diff.advSafeZoneAt(274, 18, 216.1), false, 'z 界外 +0.1');
});

test('advSafeZoneAt: 铁硐矩形 x[168,186] z[207,213] y[11,22] 边界内外各取一点', () => {
  assert.strictEqual(ADV_PITS[1].cx, 184, '480 档铁坑锚 cx=184(24+160)');
  assert.strictEqual(ADV_PITS[1].cz, 204, '480 档铁坑锚 cz=204(44+160)');
  assert.strictEqual(Diff.advSafeZoneAt(177, 16, 210), true, '铁硐矩形内');
  assert.strictEqual(Diff.advSafeZoneAt(168, 16, 210), true, 'x 下界闭');
  assert.strictEqual(Diff.advSafeZoneAt(186, 16, 210), true, 'x 上界闭');
  assert.strictEqual(Diff.advSafeZoneAt(177, 11, 210), true, 'y 下界闭');
  assert.strictEqual(Diff.advSafeZoneAt(177, 22, 210), true, 'y 上界闭');
  assert.strictEqual(Diff.advSafeZoneAt(177, 16, 207), true, 'z 下界闭');
  assert.strictEqual(Diff.advSafeZoneAt(177, 16, 213), true, 'z 上界闭');
  assert.strictEqual(Diff.advSafeZoneAt(167.9, 16, 210), false, 'x 界外 0.1');
  assert.strictEqual(Diff.advSafeZoneAt(186.1, 16, 210), false, 'x 界外 +0.1');
  assert.strictEqual(Diff.advSafeZoneAt(177, 10.9, 210), false, 'y 界外 0.1');
  assert.strictEqual(Diff.advSafeZoneAt(177, 22.1, 210), false, 'y 界外 +0.1');
  assert.strictEqual(Diff.advSafeZoneAt(177, 16, 206.9), false, 'z 界外 0.1');
  assert.strictEqual(Diff.advSafeZoneAt(177, 16, 213.1), false, 'z 界外 +0.1');
});

test('advSafeZoneAt: 家圆分支 y 无关; 远点三区皆外', () => {
  assert.strictEqual(Diff.advSafeZoneAt(HUT.x, 1, HUT.z), true, '家圆分支不看 y');
  assert.strictEqual(Diff.advSafeZoneAt(HUT.x + 60, 20, HUT.z + 40), false, '三区皆外的远点');
});

test('advSafeZoneAt: 矩形以 ADV_PITS 为锚派生——坑挪则区随(§A.2 硬规则 1 函数求值)', () => {
  const saved = ADV_PITS;
  try {
    /* 坑锚整体 +10/+10: 安全区矩形必须跟着走, 而不是抄死的 480 字面 */
    globalThis.ADV_PITS = [
      {cx: saved[0].cx + 10, cz: saved[0].cz + 10, ore: saved[0].ore},
      {cx: saved[1].cx + 10, cz: saved[1].cz + 10, ore: saved[1].ore},
    ];
    assert.strictEqual(Diff.advSafeZoneAt(284, 18, 222), true, '煤硐矩形随坑锚东移南移');
    assert.strictEqual(Diff.advSafeZoneAt(274, 18, 212), false, '原煤硐点脱区');
    assert.strictEqual(Diff.advSafeZoneAt(187, 16, 220), true, '铁硐矩形随坑锚');
    assert.strictEqual(Diff.advSafeZoneAt(177, 16, 210), false, '原铁硐点脱区');
  } finally {
    globalThis.ADV_PITS = saved;
  }
});

/* ============ advLandingSafeAt: 三门锚 + 半径 9 + 走廊矩形(N-M05) ============ */

test('advLandingSafeAt: 门锚真值自核(480 档派生自 ADV_EDGE_GEOM.homeGates)', () => {
  assert.strictEqual(GATES.north.px, 218, '北门锚 px=218(58+160)');
  assert.strictEqual(GATES.north.pz, 23, '北门锚 pz=23(带内缘)');
  assert.strictEqual(GATES.west.px, 31, '西门锚 px=31');
  assert.strictEqual(GATES.west.pz, 230, '西门锚 pz=230(70+160)');
  assert.strictEqual(GATES.east.px, 476.5, '东门锚 px=476.5(栅栏线 477−0.5)');
  assert.strictEqual(GATES.east.pz, 232.5, '东门锚 pz=232.5(72.5+160)');
});

test('advLandingSafeAt: 三门锚圆半径 9, 边界内外各取一点', () => {
  assert.strictEqual(Diff.advLandingSafeAt(227, 23), true, '北门锚正东 9 圆上(闭)');
  assert.strictEqual(Diff.advLandingSafeAt(227.1, 23), false, '9.1 出圆(且不在走廊带)');
  assert.strictEqual(Diff.advLandingSafeAt(209, 23), true, '北门锚正西 9 圆上');
  assert.strictEqual(Diff.advLandingSafeAt(208.9, 23), false, '出圆');
  assert.strictEqual(Diff.advLandingSafeAt(224.4, 30.5), false, '圆缘斜向 9.85 出(走廊 x>222 亦不收)');
  assert.strictEqual(Diff.advLandingSafeAt(40, 232), true, '西门走廊内(距锚 15.1, 只能来自走廊)');
});

test('advLandingSafeAt: 北走廊矩形 x[214,222] z[25,40] 边界内外各取一点', () => {
  assert.strictEqual(Diff.advLandingSafeAt(215, 38), true, '北走廊内(距锚 15.3, 纯走廊点)');
  assert.strictEqual(Diff.advLandingSafeAt(214, 38), true, 'x 下界闭');
  assert.strictEqual(Diff.advLandingSafeAt(213.9, 38), false, 'x 界外 0.1');
  assert.strictEqual(Diff.advLandingSafeAt(222, 38), true, 'x 上界闭');
  assert.strictEqual(Diff.advLandingSafeAt(222.1, 38), false, 'x 界外 +0.1');
  assert.strictEqual(Diff.advLandingSafeAt(215, 40), true, 'z 上界闭');
  assert.strictEqual(Diff.advLandingSafeAt(215, 40.1), false, 'z 界外 +0.1');
});

test('advLandingSafeAt: 西走廊矩形 x[33,48] z[226,234] 边界内外各取一点', () => {
  assert.strictEqual(Diff.advLandingSafeAt(46, 232), true, '西走廊内(距锚 15.1, 纯走廊点)');
  /* 西门矩形 x1=33 整条边落在门圆 r9 内(锚 31,230 最近 2.0), 并集语义下不可探——
     矩形近门侧边界由圆覆盖, 这里只探圆外可达的三条边 */
  assert.strictEqual(Diff.advLandingSafeAt(48, 232), true, 'x 上界闭(距锚 17.1, 纯走廊点)');
  assert.strictEqual(Diff.advLandingSafeAt(48.1, 232), false, 'x 界外 +0.1');
  assert.strictEqual(Diff.advLandingSafeAt(40, 226), true, 'z 下界闭(距锚 9.85, 纯走廊点)');
  assert.strictEqual(Diff.advLandingSafeAt(40, 225.9), false, 'z 界外 0.1');
  assert.strictEqual(Diff.advLandingSafeAt(40, 234), true, 'z 上界闭(距锚 9.85, 纯走廊点)');
  assert.strictEqual(Diff.advLandingSafeAt(40, 234.1), false, 'z 界外 +0.1');
  assert.strictEqual(Diff.advLandingSafeAt(32.9, 220.9), false,
      '圆与矩形皆外(距锚 9.30 出圆, x<33 出矩形)');
});

test('advLandingSafeAt: 东走廊保护带 patch x[432,447] z[229,236] 边界内外各取一点', () => {
  assert.strictEqual(Diff.advLandingSafeAt(440, 232), true, '东 patch 内(距锚 36.5, 纯走廊点)');
  assert.strictEqual(Diff.advLandingSafeAt(432, 232), true, 'x 下界闭');
  assert.strictEqual(Diff.advLandingSafeAt(431.9, 232), false, 'x 界外 0.1');
  assert.strictEqual(Diff.advLandingSafeAt(447, 232), true, 'x 上界闭');
  assert.strictEqual(Diff.advLandingSafeAt(447.1, 232), false, 'x 界外 +0.1');
  assert.strictEqual(Diff.advLandingSafeAt(440, 229), true, 'z 下界闭');
  assert.strictEqual(Diff.advLandingSafeAt(440, 228.9), false, 'z 界外 0.1');
  assert.strictEqual(Diff.advLandingSafeAt(440, 236), true, 'z 上界闭');
  assert.strictEqual(Diff.advLandingSafeAt(440, 236.1), false, 'z 界外 +0.1');
});

test('advLandingSafeAt: 东向主路两行 z[234,236] 自 patch 向门延伸, 边界内外各取一点', () => {
  assert.strictEqual(Diff.advLandingSafeAt(460, 234), true, '主路两行内(patch 与门之间)');
  assert.strictEqual(Diff.advLandingSafeAt(460, 235), true, '第二行内');
  assert.strictEqual(Diff.advLandingSafeAt(460, 233.9), false, 'z 界外 0.1');
  assert.strictEqual(Diff.advLandingSafeAt(460, 236), true, 'z 上界闭');
  assert.strictEqual(Diff.advLandingSafeAt(460, 236.1), false, 'z 界外 +0.1');
  assert.strictEqual(Diff.advLandingSafeAt(431.9, 234), false, 'x 界外 0.1(patch 西缘外)');
});

test('advLandingSafeAt: 只认三门——南门锚不收; 家环边缘不是落点安全区', () => {
  assert.strictEqual(GATES.south.px, 214, '南门锚在位(480: 54+160)');
  assert.strictEqual(GATES.south.pz, 448, '南门锚 pz=448(480−32)');
  assert.strictEqual(Diff.advLandingSafeAt(214, 443), false, '南门锚 5 格也不安全(三门锚无南)');
  assert.strictEqual(Diff.advLandingSafeAt(HUT.x + 24, HUT.z), false,
      '家环边缘点不是落点安全区(两判据独立)');
  assert.strictEqual(Diff.advLandingSafeAt(300, 300), false, '旷野点不安全');
});

test('advLandingSafeAt: 走廊以门锚派生——门挪则区随(调用期解析)', () => {
  const saved = ADV_EDGE_GEOM;
  try {
    globalThis.ADV_EDGE_GEOM = {homeGates: {
      north: {px: GATES.north.px + 10, pz: GATES.north.pz + 10, face: 'north'},
      west: {px: GATES.west.px + 10, pz: GATES.west.pz + 10, face: 'west'},
      east: {px: GATES.east.px + 10, pz: GATES.east.pz + 10, face: 'east'},
      south: GATES.south,
    }};
    assert.strictEqual(Diff.advLandingSafeAt(237, 33), true, '北门圆随门锚东移南移');
    assert.strictEqual(Diff.advLandingSafeAt(227, 23), false, '原北门圆点脱区');
    assert.strictEqual(Diff.advLandingSafeAt(230, 48), true, '北走廊随门锚');
    assert.strictEqual(Diff.advLandingSafeAt(215, 38), false, '原北走廊点脱区');
  } finally {
    globalThis.ADV_EDGE_GEOM = saved;
  }
});

/* ============ index.html 加载行: spawn-core 之后、adventure-core 之前(§A.3) ============ */

test('index.html: 加载行在 adventure-spawn-core 之后、adventure-core 之前', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const tag = '<script src="js/adventure-difficulty-core.js" defer></script>';
  const iSpawn = html.indexOf('js/adventure-spawn-core.js');
  const iDiff = html.indexOf('js/adventure-difficulty-core.js');
  const iCore = html.indexOf('js/adventure-core.js');
  assert.ok(iSpawn >= 0, 'spawn-core 加载行在位(基线事实)');
  assert.ok(iCore > iSpawn, 'adventure-core 在 spawn-core 之后(基线事实)');
  assert.ok(html.includes(tag), '难度核心加载行在位(带 defer)');
  assert.ok(iDiff > iSpawn, '难度核心在 spawn-core 之后');
  assert.ok(iDiff < iCore, '难度核心在 adventure-core 之前');
});
