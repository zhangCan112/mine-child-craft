'use strict';
/* 黑巢地上守卫与涌出规则面红测 (T-FOR-17, R-10) — node --test (零依赖)
   运行: node --test test/adventure-den-guard.test.js
   票: ADV_NESTS[3].kinds 改守卫池(只换池不改配额) · 派生锚 ADV_DEN_GUARD_ANCHOR
   (巢位行 ax/az, A.4-1 schema) · ADV_ERUPT.POOL 换池 · 涌出怪游荡半径
   FR-K-DEN-WANDER-R=10 · E-2 提示语 · 守卫锚距西径 K 段 >=14 探针。
   规格: docs/design/world-forest-redesign-spec.md §3.1.3/§10.7 #22/§11 E-2;
   .scratch/world-forest-redesign/ui-design/10-core.md B.4/G.1/J.2。
   home 侧常量判定(主稿 §8 裁决 #5): ADV_ERUPT.POOL / ADV_NESTS[3].kinds /
   ADV_DEN_NEST_DOOR 改动不算动副本内部; 副本维度内部零变化由
   test/adventure-den.test.js 既有钉测守住(本票零触碰其副本段)。
   装具: 数据钉走 sized-world 钉档 vm(W4-00); 壳行为走 B 段 Node require 壳
   装具(adventure-nest-wiring.test.js 同范式复制, 装载序同构 index.html)。
   红期口径: 标「红」的用例在实现落地前必须失败(红因=断言红); 标「钉」
   的用例接线前后都须绿(现网回归面)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const {mkEl} = require('./helpers/fake-dom.js'); /* 假 DOM 工厂唯一来源(conventions §7.2) */

const ROOT = path.join(__dirname, '..');

/* ============================================================
   数据钉段 — sized-world 钉档 vm(装载全链, 零建场)
   ============================================================ */

const w160 = mkSizedWorld({size: 160}); /* 数据钉共享一个 vm(装载期常量面) */

test('T-FOR-17 W1 红: ADV_ERUPT 换池不改配额(池 苦力怕x2 僵尸x2 蜘蛛x1, QUOTA/节拍原值) + 游荡半径 10', () => {
  assert.deepStrictEqual(w160.run('ADV_ERUPT.POOL'),
      [['creeper', 2], ['zombie', 2], ['spider', 1]],
      '涌出池 = R-10 新池(苦力怕 x2 僵尸 x2 蜘蛛 x1; 旧池 僵尸x2 骷髅 蜘蛛 随 R-10 换池)');
  assert.strictEqual(w160.run('ADV_ERUPT.QUOTA'), 5, '涌出自持配额 5 不变(只换池不改配额)');
  assert.strictEqual(w160.run('ADV_ERUPT.TRY_S'), 3, '涌出节拍 3s 不变');
  assert.strictEqual(w160.run('ADV_ERUPT.P'), 0.6, '到拍概率 0.6 不变');
  assert.strictEqual(w160.run('ADV_ERUPT.WANDER_R'), 10,
      '涌出怪游荡半径 FR-K-DEN-WANDER-R=10(K 稿 J.2; 游荡边不到路)');
  assert.strictEqual(w160.run('advEruptStep(ADV_ERUPT.TRY_S, 0, 15000, 0, () => 0).spawn.type'),
      'creeper', '池首权重段取种 = creeper(浮点起点; 旧值 zombie 随池序同步)');
  assert.deepStrictEqual(
      w160.run('advEruptStep(ADV_ERUPT.TRY_S, 0, 15000, ADV_ERUPT.QUOTA, () => 0)'),
      {t: 0, spawn: null}, '配额满本拍作废(涌出自持小配额回归钉)');
  const bad = w160.run(`(() => { const legal = new Set(ADV_ERUPT.POOL.map((p) => p[0]));
      const bad = [];
      for (let i = 0; i < 200; i++) {
        const r = advEruptStep(ADV_ERUPT.TRY_S, 0, 15000, 0, Math.random);
        if (r.spawn && !legal.has(r.spawn.type)) bad.push(r.spawn.type);
      } return bad; })()`);
  assert.strictEqual(bad.length, 0, '涌出取种 200 掷不出池(取种口随池收口)' + ' 实 ' + bad.length);
});

test('T-FOR-17 W2 红: 黑巢守卫池改 + 派生锚 ADV_DEN_GUARD_ANCHOR 回写行 ax/az(schema A.4-1)', () => {
  assert.deepStrictEqual(w160.run('ADV_NESTS[3].kinds'),
      ['creeper', 'creeper', 'cave_spider'],
      '守卫池 = 苦力怕 x2 洞穴蜘蛛 x1(R-10; 数量不超现状上限, 主打种在前)');
  /* typeof 防御: 红期常量缺席读 null(红因=断言红, 非 vm 装具炸, conventions §7.4) */
  const anchor = w160.run('typeof ADV_DEN_GUARD_ANCHOR === "undefined" ? null : ADV_DEN_GUARD_ANCHOR');
  assert.deepStrictEqual(anchor, {x: 29, z: 80},
      '派生锚 = ADV_NESTS[3] + (3,8) = 内容 (29,80); 开发档 480 世界系 (189,240); 生产档 480 随 RELOC480 迁 (69,270)(改造 D3, 见 W7)');
  const anchorDerived = w160.run('ADV_DEN_GUARD_ANCHOR.x === ADV_NESTS[3].x + 3 && ' +
      'ADV_DEN_GUARD_ANCHOR.z === ADV_NESTS[3].z + 8');
  assert.strictEqual(anchorDerived, true, '锚是派生量(单一权威不抄第二份坐标, ADV_DEN_NEST_DOOR 同款)');
  assert.strictEqual(w160.run('ADV_NESTS[3].ax'), anchor.x, '行 ax 回写守卫家锚(A.4-1 坐标族平移)');
  assert.strictEqual(w160.run('ADV_NESTS[3].az'), anchor.z, '行 az 回写守卫家锚(A.4-1 坐标族平移)');
  assert.strictEqual(w160.run('ADV_NESTS[3].near == null'), true,
      '黑巢行无 near(R-G1 例外: 进场即刷/常驻不卸载, 现状不变回归钉)');
  assert.deepStrictEqual(w160.run('ADV_DEN_NEST_DOOR'), {x: 26.5, z: 79.5},
      '涌出锚 ADV_DEN_NEST_DOOR 不动(派生口径零变化回归钉)');
  assert.strictEqual(w160.run('ADV_NESTS[3].x'), 26, '黑巢行 x 不动(K 稿 B.4 不动清单)');
  assert.strictEqual(w160.run('ADV_NESTS[3].z'), 72, '黑巢行 z 不动(K 稿 B.4 不动清单)');
});

test('T-FOR-17 W6 红: E-2 提示语改字(q26_den_chest.hint 东北边改西边, 主稿 §11 E-2 建议原文)', () => {
  assert.strictEqual(w160.run('ADV_QUESTS[26].id'), 'q26_den_chest', '第 27 条 = 巢穴副本宝箱(回归钉)');
  assert.strictEqual(w160.run('ADV_QUESTS[26].hint'),
      '西边的黑石丘藏着怪物的巢穴，钻进最深处，敲碎小宝箱吧！',
      'E-2 建议原文: 西边的黑石丘(黑巢现位置在小屋西偏北, 旧「东北边」与位置不符)');
  assert.strictEqual(w160.run('ADV_QUESTS[26].hint.indexOf("东北边") < 0'), true,
      '旧方位字串零残留');
  assert.strictEqual(w160.run('ADV_QUESTS[26].goal'), '打碎怪物巢穴深处的宝箱',
      'goal 不动(只改 hint 一句, E-2 面窄改)');
});

/* ============================================================
   掷环心段 — 巢位核心纯函数(Node require, 调用期全局名注入)
   ============================================================ */

const SC = require('../js/adventure-spawn-core.js');
Object.assign(globalThis, SC); /* advRingSpot: 环带掷点单一权威 */
const Nest = require('../js/adventure-nest-core.js');

test('T-FOR-17 W3 红: advNestSpot 掷环心自取 ax/az(守卫出生环绕家锚), 缺 ax 行回落 x/z 现状', () => {
  assert.ok(Nest.ADV_NEST_SCHEMA.indexOf('ax') >= 0 &&
      Nest.ADV_NEST_SCHEMA.indexOf('az') >= 0, 'schema 权威清单含 ax/az(A.4-1, 回归钉)');
  /* rnd ()=>0: 角度 0, 半径 1.5(advRingSpot 消费序先角度后半径) */
  const den = {x: 26, z: 72, ax: 29, az: 80, den: true, kinds: ['creeper']};
  assert.deepStrictEqual(Nest.advNestSpot(den, () => 0, () => 1),
      {x: 30.5, y: null, z: 80},
      'y 缺省行掷环心 = (ax,az) 家锚(现状环心 nest.x=红; 守卫出生环绕锚 K 稿 B.4)');
  const plain = {x: 26, z: 72, kinds: ['zombie']};
  assert.deepStrictEqual(Nest.advNestSpot(plain, () => 0, () => 1),
      {x: 27.5, y: null, z: 72}, '无 ax 行环心 = (x,z)(三普通巢现状逐字节回归钉)');
  const denY = {x: 26, z: 72, ax: 29, az: 80, y: 21, kinds: ['creeper']};
  assert.deepStrictEqual(Nest.advNestSpot(denY, () => 0, (x, y) => (y === 21 ? 0 : 3)),
      {x: 30.5, y: 21, z: 80}, '显式 y 行同环心(落位校验路径一致, 家锚语义统一)');
});

/* ============================================================
   探针段 — 守卫锚距西径(生产档 480 世界系, 改造 D3 迁位后新址)
   ============================================================ */

test('T-FOR-17 W7 红: 守卫锚距西径 K 段 >=14(南段恰 14), 游荡边与涌出锚不到路不进栏, 丘西/北不布守卫', () => {
  /* 〔改造 D3 §10.1 #1〕旧址三段的「守卫锚距西径 K 段」读数是开发档 480 世界系口径——
     生产档 480 黑巢已经 ADV_NEST_RELOC480 迁到西野南麓 (66,262), 本测改断言到新址
     (D3 稿 §1.2/§1.4 间距复核); 旧址读数留给 D3 退役记录(订正 ⑦: 绕行理由消失) */
  const w4 = mkSizedWorld({size: 480}); /* 装载不建场: 常量派生面(480 世界系) */
  /* typeof 防御: 红期常量缺席读 null(红因=断言红, 非 vm 装具炸, conventions §7.4) */
  const anchor = w4.run('typeof ADV_DEN_GUARD_ANCHOR === "undefined" ? null : ' +
      '{x: ADV_DEN_GUARD_ANCHOR.x, z: ADV_DEN_GUARD_ANCHOR.z}');
  assert.deepStrictEqual(anchor, {x: 69, z: 270},
      '480 世界系锚 (69,270) = 新址丘心 (66,262) + (3,8) (D3 稿 §1.3 守卫锚派生 n+(3,8) 零改)');
  const door = w4.run('ADV_DEN_NEST_DOOR');
  assert.deepStrictEqual(door, {x: 66.5, z: 269.5}, '480 涌出锚 (66.5,269.5)(D3 稿 §1.3 派生 n+(0.5,7.5))');
  /* 西径 band 0 南缘: 从路床通廊判据实读(paths-core 单一权威), 不抄第二份坐标 */
  let southEdge = 0;
  for (let z = 200; z <= 260; z++) {
    const c = w4.run('advPathCorridorAt(66, ' + z + ')');
    if (c && c.band === 0) southEdge = Math.max(southEdge, z);
  }
  assert.strictEqual(southEdge, 236, '西径 x=66 处 band 0 南缘 z=236(路床 z∈[232,233] + 3)');
  const dAnchor = Math.hypot(anchor.x - 66, anchor.z - southEdge);
  assert.ok(dAnchor >= 33, 'P2 探针: 守卫锚到 band 0 南缘 ' + dAnchor.toFixed(2) + ' >= 33');
  assert.ok(anchor.z - southEdge >= 30, '守卫锚 z 到 band 0 南缘 ' + (anchor.z - southEdge) + ' >= 30(D3 §10.2 480 钉)');
  const ringOut = Nest.ADV_NEST_RING[1];
  assert.ok(anchor.z - ringOut - southEdge >= 16,
      '守卫出生环北缘 z=' + (anchor.z - ringOut) + ' 到 band 0 南缘 ' + (anchor.z - ringOut - southEdge) +
      ' >= 索敌 12 + 4(D3 §1.2: 北坡无守卫, 看一眼就跑得掉)');
  const wr = w4.run('ADV_ERUPT.WANDER_R');
  assert.ok(door.z - wr - southEdge >= wr,
      '游荡边不到路: 涌出怪北游荡边 z=' + (door.z - wr) + ' 到 band 0 南缘 ' + (door.z - wr - southEdge) +
      ' >= 游荡半径(D3 稿 §1.4 读数 23.5)');
  const penX1 = w4.run('ADV_PEN.x1');
  assert.strictEqual(penX1, 200, '畜栏西栅线 x=200(480 世界系, K 稿 B.4)');
  assert.ok(penX1 - door.x >= wr,
      '游荡边不进栏: 涌出锚距畜栏西栅 ' + (penX1 - door.x) + ' >= 游荡半径(新址离家 156 格)');
  /* 丘北坡与西半侧永远无守卫(D3 §1.4): 守卫出生环 1.5~4.5 → x∈[64.5,73.5] × z∈[265.5,274.5],
   * 整个 z<265.5 的半圆(丘北坡 + 南敞廊以北)无守卫; 西缘 64.5 在丘心以东(丘西 1.5 格外无守卫) */
  const nest = w4.run('({x: ADV_NESTS[3].x, z: ADV_NESTS[3].z})');
  assert.deepStrictEqual([anchor.x - ringOut, anchor.x + ringOut, anchor.z - ringOut, anchor.z + ringOut],
      [64.5, 73.5, 265.5, 274.5], '守卫出生环范围 = D3 稿 §1.4 读数 x∈[64.5,73.5] × z∈[265.5,274.5]');
  assert.ok(anchor.z - ringOut >= nest.z + 3.5,
      '守卫出生环北界 ' + (anchor.z - ringOut) + ' >= 敞廊中段 z=' + (nest.z + 3.5) + ': 丘北坡不布守卫');
  assert.ok(anchor.x - ringOut >= nest.x - 1.5,
      '守卫出生环西界 ' + (anchor.x - ringOut) + ' >= 丘心西 1.5 格: 丘西半侧外延不布守卫');
});

/* 〔改造 D3 §10.2 480 钉〕黑巢迁位派生面: ADV_NESTS[3] 世界 (66,262) · 守卫锚 (69,270) ·
   ADV_FLATS 黑巢行圆心 = (66,262) · 压平圆/涌出锚/守卫锚三件全随 ADV_NESTS[3] 派生(零改) */
test('改造 D3 480 钉: 黑巢行世界 (66,262) d=156.4 R3, ADV_FLATS 黑巢行圆心随迁, 派生三件零改', () => {
  const w4 = mkSizedWorld({size: 480}); /* 装载不建场: 常量派生面 */
  const den = w4.run('ADV_NESTS[3]');
  assert.deepStrictEqual([den.x, den.z], [66, 262], 'ADV_NESTS[3] 世界 (66,262)(D3 §1.2 新址)');
  assert.strictEqual(den.den, true, 'den 旗标不动(建场分派 advBuildDenNest)');
  assert.deepStrictEqual(w4.run('ADV_NEST_RELOC480[3]'), [-120, 30], '黑巢重定位增量 Δ(-120,+30)(D3 §2.3)');
  const hut = w4.run('ADV_HUT_C');
  const d = Math.hypot(den.x - hut.x, den.z - hut.z);
  assert.ok(Math.abs(d - 156.4) < 0.1, '新址距小屋 d=' + d.toFixed(1) + ' ≈ 156.4(R3, D3 §1.2)');
  assert.strictEqual(w4.run('advForestRing(66, 262).id'), 'R3a', '新址落 R3a 环带(区域之主 + 黑巢)');
  const denFlat = w4.run('ADV_FLATS.filter((f) => f.cx === ADV_NESTS[3].x && f.cz === ADV_NESTS[3].z)' +
      '.map((f) => [f.cx, f.cz, f.r])');
  assert.deepStrictEqual(denFlat, [[66, 262, 9]],
      'ADV_FLATS 黑巢 r9 行圆心 = (66,262)(派生自 ADV_NESTS[3], 零改自动跟走)');
  assert.deepStrictEqual(w4.run('ADV_DEN_GUARD_ANCHOR'), {x: 69, z: 270}, '守卫锚 (69,270)');
  assert.deepStrictEqual(w4.run('ADV_DEN_NEST_DOOR'), {x: 66.5, z: 269.5}, '涌出锚 (66.5,269.5)');
  assert.deepStrictEqual([den.ax, den.az], [69, 270], '行 ax/az 回写守卫锚(随迁)');
  /* 行键零新增(schema 16 键): 迁位只动 x/z 两键 */
  const Nest = require('../js/adventure-nest-core.js');
  for (const k of Object.keys(den)) {
    assert.ok(Nest.ADV_NEST_SCHEMA.includes(k), '黑巢行键 ' + k + ' 在 ADV_NEST_SCHEMA 内(行键零新增)');
  }
  assert.strictEqual(w4.run('ADV_NESTS.length'), 7, '七巢行数不动(下标 0..6 稳定)');
});

/* ============================================================
   B 段 — 壳行为(Node require 壳装具, adventure-nest-wiring 同范式)
   ============================================================ */

const callsW = []; /* 行为断言调用记录(toast/sfx/loadScene...) */
const spokenW = []; /* TTS 断言 */
const memW = new Map(); /* 存储介质(SyncDB 槽底层) */
const dropsSpawnedW = []; /* Drops.spawn 掉落记录 */
const mobsSpawnedW = []; /* Mobs.spawn 记录(巢怪归属/数量断言) */
let listResultW = []; /* Mobs.list() 可注入结果 */
let litStub = 0; /* 方块光桩值 */
let AM = null; /* 壳模式对象(loadFixture 惰性装载一次) */
let AN = null; /* 壳内部挂点 */
let apiN = null; /* vm 真件面板 */

const MOB_CFG_W = {
  zombie: {name: '僵尸', hp: 30, dmg: 5, speed: 2.3, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55},
  skeleton: {name: '骷髅', hp: 26, dmg: 6, speed: 2.6, range: 14, cd: 2.6, h: 1.9, ranged: true, hitR: 0.55},
  spider: {name: '蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
  creeper: {name: '苦力怕', hp: 28, dmg: 33, speed: 3.1, range: 2.0, cd: 9, h: 1.7, hitR: 0.5},
  cave_spider: {name: '洞穴蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
};

function loadFixture() {/* 幂等装载: 首个用例进入时执行一次(difficulty/nest-wiring 同范式) */
  if (AM) return;
  globalThis.performance = {now: () => 0};
  const elCache = {};
  globalThis.document = {
    createElement: () => mkEl(),
    getElementById: (id) => (elCache[id] = elCache[id] || mkEl()),
    body: mkEl(),
  };
  /* 真引擎件: 与 adventure-mode.test.js 同一装载序 + cascade-core */
  const engW = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
    location: {search: '?wtSize=160', protocol: 'file:'}});
  for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js',
    'js/voxel.js', 'js/cascade-core.js', 'js/scene-kit.js', 'js/prefab-kit.js',
    'js/items-core.js', 'js/equipment-core.js', 'js/item-use-registry.js',
    'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), engW, {filename: f});
  }
  globalThis.DailyBudget = require('../js/daily-budget.js');
  apiN = vm.runInContext(`({
    getBlock, setBlockRaw, getFluidLv, setFluidLv, worldEvents, hashRand, blockKey, isOpaque, world, worldCells,
    SceneKit, PrefabKit,
    groundTop, lightSkyAt, lightBlockAt, isSolid,
    BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H, IS_TOUCH, DAYLIGHT, Daylight, FLUID, GLIDE,
    CAMPFIRE, HUNGER,
    B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
    B_GRASS_TUFT, B_SAPLING, B_TORCH, B_CHEST, B_BED, B_BED_FOOT,
    B_CAMPFIRE: (typeof B_CAMPFIRE !== 'undefined' ? B_CAMPFIRE : null),
    B_CAMPFIRE_OUT: (typeof B_CAMPFIRE_OUT !== 'undefined' ? B_CAMPFIRE_OUT : null),
    B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W, B_CACTUS,
    B_WHEAT_0, B_WHEAT_1, B_WHEAT_2,
    B_SNOW, B_SNOWY_GRASS, B_ICE, B_SANDSTONE, B_DEAD_BUSH, B_ORCHID,
    B_SNOWY_LEAVES,
    B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN,
    B_PORTAL, B_PORTAL_DIM, B_OBSIDIAN, B_GLOWSTONE, B_NETHER_BRICK,
    B_NETHERRACK, B_LAVA,
    B_ANCIENT_DEBRIS,
    B_SPAWNER,
    B_LOOT_CHEST, B_LOOT_CHEST_SMALL,
    B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
    B_SLAB_PLANKS, B_SLAB_PLANKS_TOP, B_FENCE_PLANKS,
    ITEMS, isTool, toolOf, stackMax, mkStack, durOf, breakTime, itemUses,
    EQUIP_SLOTS, mkWorn, wornPut, wornNormalize, armorOf, isArmor,
    armorPoints, toughPoints, armorReduce, kbResist, wornWear,
    mkInventory, add, count, remove, moveSlot, damageTool, serialize, deserialize, HOTBAR_SLOTS, INV_SLOTS,
    BAG_EXPAND_SLOTS, BAG_MAX_SLOTS,
    raycastVoxel, collidesAtPlayer, rollBlockDrop, rollDrops, MOB_DROPS, Drops,
    RECIPES, canCraft, shapeCost, matchGrid, gridCraft, fillGrid, take, costEntry, FUEL, fuelUnits, smeltOf, B_TNT,
  })`, engW);
  Object.assign(globalThis, apiN);
  /* 夜刷落点确定性: 天光桩恒暗(方块光走 litStub 脚本缝) */
  globalThis.groundTop = () => 24;
  globalThis.lightSkyAt = () => 0;
  globalThis.lightBlockAt = (x, y, z) => (typeof litStub === 'function' ? litStub(x, y, z) : litStub);
  /* 掉落物实体库代理: vm 真件 + spawn 记账 */
  const RealDropsW = apiN.Drops;
  globalThis.Drops = {
    spawn(id, n, x, y, z) {
      dropsSpawnedW.push({id, n, x, y, z});
      return RealDropsW.spawn(id, n, x, y, z);
    },
    update: (...a) => RealDropsW.update(...a),
    render: () => RealDropsW.render(),
    onCollect: (cb) => RealDropsW.onCollect(cb),
    list: () => RealDropsW.list(),
    clear() {
      callsW.push(['dropsClear']);
      RealDropsW.clear();
    },
  };
  /* 单块编辑 seam + applySweep 快照桥(difficulty-wiring 同款) */
  const engCascadeW = vm.runInContext('({core: CascadeCore, policy: CascadeCore.mkPolicy(BLOCKS)})', engW);
  globalThis.editBlock = (x, y, z, id) => {
    const old = apiN.getBlock(x, y, z);
    apiN.setBlockRaw(x, y, z, id);
    callsW.push(['edit', x, y, z, id]);
    return (id === 0 && old !== 0) ?
      engCascadeW.core.cascadeRemove(apiN.getBlock, apiN.setBlockRaw, x, y, z, old, engCascadeW.policy) : [];
  };
  const CascadeLibW = require('../js/cascade-core.js');
  const localBlocksW = {};
  for (const k of Object.keys(apiN.BLOCKS)) {
    const b = apiN.BLOCKS[k];
    const nb = {};
    if (b.fell) nb.fell = true;
    if (b.thin != null) nb.thin = b.thin;
    if (b.fall) nb.fall = true;
    if (b.solid === false) nb.solid = false;
    if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
    localBlocksW[+k] = nb;
  }
  const localPolicyW = CascadeLibW.mkPolicy(localBlocksW);
  globalThis.applySweep = () => {
    const W = apiN.WORLD_W;
    const H = apiN.WORLD_H;
    const D = apiN.WORLD_D;
    const snap = new Uint8Array(apiN.worldCells);
    const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
      0 : snap[(y * D + z) * W + x];
    const write = (x, y, z, id) => {
      snap[(y * D + z) * W + x] = id;
    };
    const removed = CascadeLibW.cascadeSweep(read, write, localPolicyW, W, H, D);
    const orig = apiN.worldCells;
    for (let i = 0; i < snap.length; i++) {
      if (snap[i] === orig[i]) continue;
      const x = i % W;
      const t = (i - x) / W;
      const z = t % D;
      const y = (t - z) / D;
      apiN.setBlockRaw(x, y, z, snap[i]);
    }
    return removed;
  };
  /* 假应用层 */
  globalThis.sfx = (k) => callsW.push(['sfx', k]);
  globalThis.Fx = new Proxy({debrisBurst() {
    callsW.push(['debris']);
  }}, {get(t, k) {
    if (typeof k === 'symbol' || Object.prototype.hasOwnProperty.call(t, k)) return t[k];
    return () => {};
  }});
  globalThis.SyncDB = {
    ready: Promise.resolve(),
    slot(key, schema) {
      return require('../js/save-slot.js').mkSaveSlot({
        get: (k) => (memW.has(k) ? memW.get(k) : null),
        set: (k, v) => memW.set(k, v),
        remove: (k) => memW.delete(k),
      }, key, schema);
    },
  };
  globalThis.loadScene = (fn) => {
    callsW.push(['loadScene']);
    apiN.world.clear();
    fn();
  };
  globalThis.dayTime = 0;
  globalThis.dayCycleOn = false;
  globalThis.applyDaylight = () => callsW.push(['applyDaylight']);
  globalThis.setSkyBase = () => {};
  globalThis.setPlayerGlow = () => {};
  globalThis.setFluidEditSink = () => {};
  globalThis.playerAirS = 15;
  globalThis.SpeechKit = {speak(s) {
    spokenW.push(s);
  }, cancel() {}};
  globalThis.showToast = (s) => callsW.push(['toast', s]);
  globalThis.AudioMixer = {setMood() {}};
  globalThis.setTouchActions = () => {};
  globalThis.aimClick = () => {};
  globalThis.Input = {refreshMain() {}};
  globalThis.showPage = () => {};
  globalThis.uiPause = () => {};
  globalThis.iconOf = () => '';
  globalThis.btnImg = () => '';
  globalThis.Avatar = {setItem() {}, swing() {}, flash() {}, setArmor() {}};
  /* 假怪物库(窄面形状对齐真库) */
  globalThis.Mobs = {
    spawn(type, x, z, opts) {
      const m = {type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0, attackCd: 0, attackT: 0,
        target: null, nest: -1,
        cfg: MOB_CFG_W[type] || {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55},
        hp: 0, maxHp: 0};
      m.hp = m.maxHp = m.cfg.hp;
      if (opts && opts.hpMult) m.hp = m.maxHp = Math.round(m.cfg.hp * opts.hpMult);
      mobsSpawnedW.push(m);
      return m;
    },
    update() {}, render() {},
    hit() {
      return {hp: 10, dead: false, freshDead: false};
    },
    onDeath() {},
    clear() {
      mobsSpawnedW.length = 0;
    },
    remove(m) {
      m.gone = true;
    },
    list() {
      return listResultW;
    },
    steer(m, y) {
      m.yaw = y;
    },
    move(m, dx, dz) {
      m.pos.x += dx;
      m.pos.z += dz;
    },
    gait() {},
    settle() {},
    scaleTo(m, s) {
      m.drawScale = s;
    },
    setPos(m, x, z) {
      m.pos.x = x;
      m.pos.z = z;
    },
    walkDist: () => 0, /* 实走距离窄面桩: 恒 0 = 索敌实走门恒放行 */
    debrisColor() {
      return 0x1a2b3c;
    },
  };
  globalThis.CombatCore = require('../js/combat-core.js');
  globalThis.CombatKit = require('../js/combat-kit.js');
  globalThis.pos = {x: 61.5, y: 25, z: 76.5, set() {}};
  globalThis.vel = {set() {}, x: 0, y: 0, z: 0};
  globalThis.yaw = 0;
  globalThis.pitch = 0;
  globalThis.onGround = false;
  globalThis.flyMode = false;
  globalThis.setFly = () => {};
  const ModeKitW = require('../js/mode-kit.js');
  globalThis.mkMode = ModeKitW.mkMode;
  globalThis.mkMainAct = ModeKitW.mkMainAct;
  globalThis.mkBubbleBar = ModeKitW.mkBubbleBar;
  globalThis.mkArmorBar = ModeKitW.mkArmorBar;
  globalThis.mkHungerBar = ModeKitW.mkHungerBar;
  globalThis.mkHeartsBar = ModeKitW.mkHeartsBar;
  globalThis.ModeKit = ModeKitW;
  ModeKitW.spawn = (x, y, z, o) => {
    globalThis.pos.x = x;
    globalThis.pos.y = y;
    globalThis.pos.z = z;
    globalThis.yaw = (o && o.yaw) || 0;
  };
  /* 装载序同构 index.html: spawn-core → difficulty-core → nest-core → loot-core →
     adventure-core → loot-registry → junction/paths → maps → dims → 分区四件 */
  Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
  Object.assign(globalThis, require('../js/adventure-difficulty-core.js'));
  Object.assign(globalThis, require('../js/adventure-nest-core.js'));
  Object.assign(globalThis, require('../js/adventure-loot-core.js'));
  Object.assign(globalThis, require('../js/adventure-core.js'));
  Object.assign(globalThis, require('../js/adventure-loot-registry.js'));
  Object.assign(globalThis, require('../js/adventure-junction-registry.js'));
  Object.assign(globalThis, require('../js/adventure-paths-core.js'));
  Object.assign(globalThis, require('../js/adventure-maps-core.js'));
  Object.assign(globalThis, require('../js/adventure-dims-core.js'));
  Object.assign(globalThis, require('../js/adventure-underground-core.js'));
  Object.assign(globalThis, require('../js/adventure-north-core.js'));
  Object.assign(globalThis, require('../js/adventure-south-core.js'));
  Object.assign(globalThis, require('../js/adventure-k-core.js'));
  Object.assign(globalThis, require('../js/paired-block-core.js'));
  const CraftW = require('../js/craft-core.js');
  Object.assign(globalThis, {SMELT_T: CraftW.SMELT_T, smeltStep: CraftW.smeltStep,
    furnaceRefund: CraftW.furnaceRefund});
  globalThis.FurnaceKit = require('../js/furnace-kit.js');
  globalThis.PlaceKit = require('../js/place-kit.js');
  globalThis.CampfireFxCore = null;
  try {
    globalThis.CampfireFxCore = require('../js/campfire-fx-core.js');
  } catch {
    globalThis.CampfireFxCore = null;
  }
  globalThis.Backpack = require('../js/backpack.js');
  globalThis.WorldJournal = require('../js/world-journal-core.js');
  globalThis.mkWorldJournal = WorldJournal.mkWorldJournal;
  globalThis.fluidCell = WorldJournal.fluidCell;
  globalThis.HungerCore = require('../js/hunger-core.js');
  globalThis.setSprintPolicy = () => {};
  globalThis.takePlayerMeters = () => ({sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0});
  globalThis.equipArmorPiece = () => {};
  globalThis.SaveMigration = require('../js/save-migration-core.js');
  AM = require('../js/modes/adventure.js');
  AN = AM.adv;
}

function freshW() {/* 干净进场: cleanup 先于 init(switchMode 生命周期镜像) */
  loadFixture();
  AM.cleanup(); /* 先 cleanup: flush 落盘在先 */
  memW.clear(); /* 会话介质清零(防上一用例的存档把 init 复活进 den) */
  callsW.length = 0;
  spokenW.length = 0;
  dropsSpawnedW.length = 0;
  mobsSpawnedW.length = 0;
  listResultW = [];
  litStub = 0;
  AM.init();
  AN.advGetPEnt().hp = 999; /* 大血袋: 长时段 update 链饿伤/意外受击不致死 */
}

const gotoP = (x, z) => {
  globalThis.pos.x = x;
  globalThis.pos.y = 25;
  globalThis.pos.z = z;
};

/* 涌出怪手工坯(镜像 advEruptTick 挂件面: __nightHome=巢口 + __erupt 记账) */
function eruptMob(x, z) {
  return {type: 'zombie', pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0,
    attackCd: 99, attackT: 0, target: null, nest: -1, cfg: MOB_CFG_W.zombie,
    __nightHome: {x: 26.5, z: 79.5}, __erupt: true};
}

test('T-FOR-17 W4 红: 涌出怪游荡边 10 — 锚 3 格驻留不收队(现网 2 格门=红), 11 格照旧收队, 巢守 2 格门不动', () => {
  freshW();
  gotoP(61.5, 76.5); /* 出生点: 家环安全圈内, 任何怪不索敌(远距双保险) */
  const mNear = eruptMob(26.5, 82.5); /* 距巢口 3: >2(现网门) 且 <=10(游荡边) */
  const mFar = eruptMob(26.5, 90.5); /* 距巢口 11: >游荡边 → 收队照旧 */
  const mGuard = {type: 'zombie', pos: {x: 44, y: 25, z: 63}, dead: false, gone: false, yaw: 0,
    attackCd: 99, attackT: 0, target: null, nest: 0, cfg: MOB_CFG_W.zombie}; /* 巢守距本巢锚 (44,60) 3 格 */
  listResultW = [mNear, mFar, mGuard];
  AM.update(1 / 60);
  assert.strictEqual(mNear.pos.z, 82.5,
      '涌出怪距巢口 3(游荡边内)驻留不收队(现网 ADV_NEST_HOME_R=2 门=红: 会掉头回家)');
  assert.ok(mFar.pos.z < 90.5,
      '涌出怪距巢口 11(出游荡边)收队向巢口(游荡边外科目, FR-K-DEN-WANDER-R=10)');
  assert.ok(mGuard.pos.z < 63,
      '巢穴守卫距巢锚 3 照旧收队(非涌出怪走 ADV_NEST_HOME_R=2 现状门, 回归钉)');
});

test('T-FOR-17 W5 红: 黑巢守卫出生环绕守卫锚(29,80) 重播 10 轮采样, 丘西/北外延不可达', () => {
  const seen = [];
  for (let round = 0; round < 10; round++) {
    freshW(); /* 真实 home 行(黑巢 = ADV_NESTS[3])进场即刷 */
    const guards = mobsSpawnedW.filter((m) => m.nest === 3);
    assert.ok(guards.length >= 2 && guards.length <= 3,
        '黑巢行存量 2~3(只换池不改配额, 现状回归): ' + guards.length);
    for (const g of guards) {
      const d = Math.hypot(g.pos.x - 29, g.pos.z - 80);
      assert.ok(d >= 1.4 && d <= 4.6,
          '守卫绕锚 (29,80) 出生环 1.5~4.5: 距 ' + d.toFixed(2) + ' @ (' +
          g.pos.x.toFixed(2) + ',' + g.pos.z.toFixed(2) + ') 第 ' + round + ' 轮(现状环心 26,72=红)');
      seen.push(g);
    }
  }
  assert.ok(seen.length >= 20, '重播 10 轮采样 >= 20 只(环心换位是确定性几何, 非抽样运气): ' + seen.length);
  for (const g of seen) {
    assert.ok(g.pos.x >= 24.4 && g.pos.z >= 75.4,
        '丘西(x<21)/丘北(z<67) 外延不可达(锚减环半径 4.5 的边界余量读数)');
  }
});
