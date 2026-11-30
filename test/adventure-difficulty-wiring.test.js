/* 难度接线壳层红测 (T-FOR-03) — node --test (零依赖)
   运行: node --test test/adventure-difficulty-wiring.test.js
   票: 森林重规划 T-FOR-03(impl-plan §B.2 + §A.6 壳层改动面三行): js/modes/adventure.js
   壳层接难度核心三处 — advNightLayRing(封顶读 advNightCapAt / 夜池按环带带主题优先 /
   落点门加家环与落点安全圈) · advMobAI(索敌与收队半径读档; 玩家在安全区内不索敌、
   已在追的立即收队) · advMobDmg(签名冻结, 改读环带封顶经难度核心)。
   规格: 主稿 R-02/R-03/R-05/R-06 · R-U10 · N-M05; §7.1 #1 #2 #3 #9 #10 #18;
   §3.4.2 难度分档表(封顶 12/13/15/18 · 伤害 4/10/11/12 · 索敌收队 12~16/16~24)。
   退化档红线(验收): 非森林行恒 LEGACY = 现网常量(远征图行为逐字节不变,
   既有测试零改动的行为面); 裸核心装具语境同退化(advMobDmg 旧断言等价)。
   装具两层:
   A 段 vm 同一词法环境(经典 script 语义): engine + 难度核心 + adventure-core +
   maps-core 共享一个 context, 壳层 advMapRow 绑定以 var 镜像 — advMobDmg 的
   环带读数按浏览器真形态直测;
   B 段 Node require 壳装具(adventure-nether.test.js C 段同范式, 加铺难度核心):
   advMobAI / advNightLayRing 行为断言(家环不索敌不刷 / 半径读档 / 安全区 /
   落点门 / 夜池按环带)。
   红期口径: 标「红」的用例在接线前必须失败(失败原因=行为缺席, 非 ReferenceError);
   标「钉」的用例是退化档回归钉(接线前后都须绿, 防实现越界改坏远征图)。 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkEl} = require('./helpers/fake-dom.js'); /* 假 DOM 工厂唯一来源(conventions §7.2) */

const ROOT = path.join(__dirname, '..');

/* ============================================================
   A 段 — advMobDmg 环带读数(vm 同一词法环境, 经典 script 语义)
   ============================================================ */

const engA = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js',
  'js/voxel.js', 'js/scene-kit.js', 'js/prefab-kit.js',
  'js/items-core.js', 'js/equipment-core.js', 'js/inventory-core.js', 'js/craft-core.js',
  'js/drops.js', 'js/cascade-core.js',
  /* index.html 装载序同构: spawn-core → 难度核心 → adventure-core → maps-core */
  'js/adventure-spawn-core.js', 'js/adventure-difficulty-core.js', 'js/adventure-core.js',
  'js/adventure-maps-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), engA, {filename: f});
}
/* 壳层绑定镜像: 壳未装的语境只喂 advMobDmg 消费的名字(当前地图行 + 当前维度,
   F1 维度门消费名); pos 用 voxel.js 自有的全局位置对象(与浏览器运行时同一引用形态) */
vm.runInContext('var advMapRow = ADV_HOME_ROW; var advDim = "overworld";', engA);
const runA = (src) => vm.runInContext(src, engA);

/* 环带取伤害: d 为距小屋中心的 x 向偏移(同 z, 距离=|dx|) */
function dmgAtA(d, dmg, rowExpr) {
  return runA(`advMapRow = ${rowExpr || 'ADV_HOME_ROW'};
    pos.x = ADV_HUT_C.x + ${d}; pos.y = 25; pos.z = ADV_HUT_C.z;
    advMobDmg({cfg: {dmg: ${dmg}}});`);
}

test('T-FOR-03 A1 红: ADV_HOME_ROW 行能力旗标 tiers 在位(退化档分流的行依据)', () => {
  assert.strictEqual(runA('ADV_HOME_ROW.tiers'), true, 'home 行 tiers:true(§A.4-2); 非森林行无此字段恒 LEGACY');
});

test('T-FOR-03 A2 红: advMobDmg 读环带封顶 D0=4(苦力怕 33→4, 僵尸 5→4, 蜘蛛 3 不变; 血 5 挨一下剩 1)', () => {
  assert.strictEqual(dmgAtA(30, 33), 4, 'd=30 ∈ (24,40] D0: 苦力怕 33 封顶 4(现网 10)');
  assert.strictEqual(dmgAtA(30, 5), 4, '僵尸 5 → 4(§7.1 #18 只减不增)');
  assert.strictEqual(dmgAtA(30, 3), 3, '蜘蛛 3 不变');
  assert.strictEqual(5 - dmgAtA(30, 33), 1, '复活血 5 挨一下剩 1, 跑得回家(主稿 §3.4.2)');
});

test('T-FOR-03 A3 红: advMobDmg 环带链 D1=10 D2=11 D3=12(只减不增链)', () => {
  assert.strictEqual(dmgAtA(60, 33), 10, 'd=60 D1: 10(与现网同值, 钉)');
  assert.strictEqual(dmgAtA(100, 33), 11, 'd=100 D2: 11(现网 10)');
  assert.strictEqual(dmgAtA(200, 33), 12, 'd=200 D3: 12(现网 10)');
});

test('T-FOR-03 A4 钉: 远征图行(无 tiers)恒 LEGACY — 苦力怕仍 10, 不吃环带', () => {
  assert.strictEqual(dmgAtA(30, 33, 'ADV_MAPS.find((r) => r.id === "desert")'), 10,
      '远征图坐标会撞 home 环带几何 — 行门控不触发, 恒 LEGACY 10');
});

test('T-FOR-03 A5 钉: 裸核心装具语境(无壳层行绑定)退化旧常量 ADV_DMG_CAP=10', () => {
  runA('advMapRow = undefined;');
  assert.strictEqual(dmgAtA(30, 33, 'undefined'), 10, '无行绑定 → 退化 10(advMobDmg 旧断言语境等价)');
  runA('advMapRow = ADV_HOME_ROW;');
});

test('T-FOR-03 F1-A 红: advMobDmg 维度门 — den/nether 维度恒退化 ADV_DMG_CAP(副本退化档红线)', () => {
  runA('advMapRow = ADV_HOME_ROW; advDim = "den"; pos.x = ADV_HUT_C.x + 30; pos.y = 25; pos.z = ADV_HUT_C.z;');
  assert.strictEqual(runA('advMobDmg({cfg: {dmg: 33}})'), 10,
      'den 内玩家位置撞 home 环带几何 → 伪档封顶 4~0 漂移; 副本面恒 10(impl-plan §0 退化档)');
  runA('advDim = "nether";');
  assert.strictEqual(runA('advMobDmg({cfg: {dmg: 33}})'), 10, 'nether 同退化(现网恒 10)');
  runA('advDim = "overworld";');
  assert.strictEqual(runA('advMobDmg({cfg: {dmg: 33}})'), 4, '回 overworld 恢复环带(D0=4) — 门按维度精确, 不误伤森林图');
});

/* ============================================================
   B 段 — 壳行为(Node require 壳装具, 难度核心铺全局)
   ============================================================ */

const callsW = []; /* 行为断言调用记录(toast/sfx/loadScene...) */
const spokenW = []; /* TTS 断言 */
const memW = new Map(); /* 存储介质(SyncDB 槽底层) */
const dropsSpawnedW = []; /* Drops.spawn 掉落记录 */
const mobsSpawnedW = []; /* Mobs.spawn 记录(夜刷落点断言) */
let listResultW = []; /* Mobs.list() 可注入结果 */
let AM = null; /* 壳模式对象(loadWiringFixture 惰性装载一次) */
let AN = null; /* 壳内部挂点 */

const MOB_CFG_W = {
  zombie: {name: '僵尸', hp: 30, dmg: 5, speed: 2.3, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55},
  skeleton: {name: '骷髅', hp: 26, dmg: 6, speed: 2.6, range: 14, cd: 2.6, h: 1.9, ranged: true, hitR: 0.55},
  spider: {name: '蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
  creeper: {name: '苦力怕', hp: 28, dmg: 33, speed: 3.1, range: 2.0, cd: 9, h: 1.7, hitR: 0.5},
};

function loadWiringFixture() {/* 幂等装载: 首个 B 段用例进入时执行一次(nether C 段同范式) */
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
  const apiW = vm.runInContext(`({
    getBlock, setBlockRaw, getFluidLv, setFluidLv, worldEvents, hashRand, blockKey, world, worldCells,
    SceneKit, PrefabKit,
    EQUIP_SLOTS, mkWorn, wornPut, wornNormalize, armorOf, isArmor, /* 装备核心(T5 壳顶层 mkWorn 消费) */
    armorPoints, toughPoints, armorReduce, kbResist, wornWear, /* 装备战斗件(T6 漏斗经全局名消费) */
    groundTop, lightSkyAt, lightBlockAt,
    BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H, IS_TOUCH, DAYLIGHT, Daylight, FLUID,
    HUNGER,
    B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
    B_GRASS_TUFT, B_SAPLING, B_TORCH, B_CHEST, B_BED, B_TNT,
    B_NETHERRACK, B_LAVA, B_OBSIDIAN, B_GLOWSTONE, B_PORTAL, B_PORTAL_DIM, B_NETHER_BRICK,
    B_ANCIENT_DEBRIS, B_LOOT_CHEST, B_LOOT_CHEST_SMALL,
    B_SPAWNER, /* 黑巢巢之心(den-nest 建场经 advBuildDenNest 消费) */
    B_SNOWY_LEAVES, /* 覆雪树叶(世界边界 T12 北带冠盖建场消费) */
    B_FLOWER_Y, B_FLOWER_W, /* 花田建场件 */
    B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN, /* 傀儡合成建场播撒(mob-crafting T1/T2) */
    B_CAMPFIRE, B_CAMPFIRE_OUT, /* 篝火两态(T-C3 放置链经全局名消费) */
    B_SLAB_PLANKS, B_SLAB_PLANKS_TOP, B_FENCE_PLANKS, /* C11 产线落位件(檐板/窗台/畜栏) */
    B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
    B_SNOWY_GRASS, B_SNOW, B_ICE, B_CACTUS, B_SANDSTONE, B_ORCHID, B_DEAD_BUSH,
    B_FARMLAND, B_WHEAT_0, B_WHEAT_1, B_WHEAT_2, B_WHEAT_3,
    ITEMS, isTool, toolOf, stackMax, mkStack, durOf, breakTime, itemUses,
    mkInventory, add, count, remove, moveSlot, damageTool, serialize, deserialize, HOTBAR_SLOTS, INV_SLOTS,
    raycastVoxel, collidesAtPlayer, rollBlockDrop, rollDrops, MOB_DROPS, Drops,
    RECIPES, canCraft, shapeCost, matchGrid, gridCraft, fillGrid, take, costEntry, FUEL, fuelUnits, smeltOf,
  })`, engW);
  Object.assign(globalThis, apiW);
  /* 夜刷落点确定性: 光查询全黑桩(方块光 0 且夜内天光折算 ≤7 → 光照门恒过),
     落点几何只由环带掷点决定(红/绿两侧同桩, 断言只看落点.zone 归属) */
  globalThis.groundTop = () => 24;
  globalThis.lightSkyAt = () => 0;
  globalThis.lightBlockAt = () => 0;
  /* 掉落物实体库代理: vm 真件 + spawn 记账 */
  const RealDropsW = apiW.Drops;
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
  /* 单块编辑 seam + applySweep 快照桥: 真级联核心镜像 world.js 装配(nether C 段同款桥) */
  const engCascadeW = vm.runInContext('({core: CascadeCore, policy: CascadeCore.mkPolicy(BLOCKS)})', engW);
  globalThis.editBlock = (x, y, z, id) => {
    const old = apiW.getBlock(x, y, z);
    apiW.setBlockRaw(x, y, z, id);
    callsW.push(['edit', x, y, z, id]);
    return (id === 0 && old !== 0) ?
      engCascadeW.core.cascadeRemove(apiW.getBlock, apiW.setBlockRaw, x, y, z, old, engCascadeW.policy) : [];
  };
  const CascadeLibW = require('../js/cascade-core.js');
  const localBlocksW = {};
  for (const k of Object.keys(apiW.BLOCKS)) {
    const b = apiW.BLOCKS[k];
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
    const W = apiW.WORLD_W;
    const H = apiW.WORLD_H;
    const D = apiW.WORLD_D;
    const snap = new Uint8Array(apiW.worldCells);
    const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
      0 : snap[(y * D + z) * W + x];
    const write = (x, y, z, id) => {
      snap[(y * D + z) * W + x] = id;
    };
    const removed = CascadeLibW.cascadeSweep(read, write, localPolicyW, W, H, D);
    const orig = apiW.worldCells;
    for (let i = 0; i < snap.length; i++) {
      if (snap[i] === orig[i]) continue;
      const x = i % W;
      const t = (i - x) / W;
      const z = t % D;
      const y = (t - z) / D;
      apiW.setBlockRaw(x, y, z, snap[i]);
    }
    return removed;
  };
  /* 假应用层 */
  globalThis.sfx = (k) => callsW.push(['sfx', k]);
  globalThis.Fx = new Proxy({
    debrisBurst() {
      callsW.push(['debris']);
    },
    kick() {
      callsW.push(['kick']);
    },
    boom() {
      callsW.push(['boom']);
    },
    portalBeam(x, y, z, o) {
      return {x, y, z, w: o && o.w, h: o && o.h};
    },
    removeBeam() {},
  }, {get(t, k) {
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
    apiW.world.clear();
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
  /* 假怪物库(窄面形状对齐真库; 行为断言走记录) */
  globalThis.Mobs = {
    spawn(type, x, z, opts) {
      const m = {type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0, attackCd: 0, attackT: 0,
        target: null, nest: -1,
        cfg: MOB_CFG_W[type] || {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55}};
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
    scaleTo() {}, pulseTint() {},
    setPos(m, x, z) {
      m.pos.x = x;
      m.pos.z = z;
    },
    walkDist: () => 0, /* 实走距离窄面桩: 恒 0 = 索敌实走门恒放行(断言只看半径面) */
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
  /* 刷怪核心 → 难度核心 → adventure-core → maps-core → dims-core(index.html 序):
     难度核心铺全局是本票装具与既有装具的唯一差异 — 壳层环带读数在此语境激活 */
  Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
  Object.assign(globalThis, require('../js/adventure-difficulty-core.js'));
  /* 真宝箱分档核件(T-FOR-06 合并连带装具补齐): 镜像 index.html 相对序
     (spawn-core :378 → difficulty-core :379 → loot-core :381 → adventure-core
     :382 → loot-registry :383 → maps-core :384)——集成侧 advBuildScene 新增
     advLootReset() 调用(与 advOreSpotsReset 同拍清空真宝箱索引, 建场件经
     advLootRegister 登记也经全局名找件), 本装具缺它即 ReferenceError 连坐。
     try 容错=CampfireFxCore 同款先例: 本票分支先于 06 并入, 文件缺位即跳过
     (经理合并后集成侧文件在, 装载生效) */
  try {
    Object.assign(globalThis, require('../js/adventure-loot-core.js'));
  } catch {
    /* 06 未并入本分支: 缺位容错跳过 */
  }
  const CoreW = require('../js/adventure-core.js');
  Object.assign(globalThis, CoreW);
  /* 真宝箱登记清单(T-FOR-06): 顶层消费 adventure-core 的 advShiftAll 平移派生
     (K 段内容坐标装载期平移), 装载位必须在 adventure-core 之后(index.html
     :382→:383 同序); 缺位容错同上 */
  try {
    Object.assign(globalThis, require('../js/adventure-loot-registry.js'));
  } catch {
    /* 06 未并入本分支: 缺位容错跳过 */
  }
  /* T-FOR-09 建场骨架(镜像 index.html 装载行): junction-registry/paths-core 在
     loot-registry 之后, 分区四件在 dims-core 之后——advBuildWorld 新序调用期
     解析六新入口(loadScene 走真建场), 缺装即 ReferenceError 连坐 */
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
  loadWiringFixture();
  AM.cleanup();
  callsW.length = 0;
  spokenW.length = 0;
  dropsSpawnedW.length = 0;
  mobsSpawnedW.length = 0;
  listResultW = [];
  AM.init();
  AN.advGetPEnt().hp = 999; /* 大血袋: 长时段 update 链饿伤/意外受击不致死(死亡会传送玩家破环带位) */
}

function mkMobW(type, x, z, home, over) {/* 注入 AI 的怪(窄面形状, attackCd 大 = 攻击门恒关) */
  return Object.assign({type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0,
    attackCd: 99, attackT: 0, nest: -1, cfg: MOB_CFG_W[type],
    __nightHome: home || {x, z}}, over || {});
}

/* 一帧 AI: 玩家置位 + 注入怪 → update 一帧 → 回收怪, 返回怪朝向;
   py 缺省 25(地表), 硐道安全区用例显式传 18(R-U10 矩形 y[12,24] 内) */
function aiYawW(mob, px, pz, day, py) {
  freshW();
  globalThis.dayTime = day || 5000; /* 白天: 夜刷缝不参与, 断言只看 AI 半径/安全区面 */
  globalThis.pos.x = px;
  globalThis.pos.y = (py != null) ? py : 25;
  globalThis.pos.z = pz;
  listResultW = [mob];
  AM.update(1 / 60);
  listResultW = [];
  return mob.yaw;
}

/* ---------- 家环/安全区不索敌(已在追的立即收队 = 同一条件翻转为收队分支) ---------- */

test('T-FOR-03 B1 红: 玩家在家环内, 10 格僵尸不索敌(收队朝巢锚反方向, 旧码追玩家)', () => {
  loadWiringFixture(); /* 先装具后取全局(惰性装载序) */
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  /* 怪在玩家东侧 10 格, 巢锚更东 10 格: 追玩家 = 朝 -x(atan2(-10,0)=-π/2),
     收队回锚 = 朝 +x(atan2(10,0)=+π/2), 两向相反, 断言无歧义 */
  const mob = mkMobW('zombie', hx + 10, hz, {x: hx + 20, z: hz});
  const yaw = aiYawW(mob, hx, hz);
  assert.ok(Math.abs(yaw - Math.PI / 2) < 1e-6,
      '家环内(d=0<24)不索敌且立即收队: yaw=atan2(10,0)=+π/2; 旧码索敌得 -π/2');
});

test('T-FOR-03 B2 红: 玩家在煤硐安全区矩形内(R-U10), 5 格僵尸不索敌(旧码照追)', () => {
  loadWiringFixture();
  const pit = globalThis.ADV_PITS[0]; /* 煤坑(源 :244 ore=B_COAL_ORE) */
  const px = pit.cx + 14; /* 硐道矩形 [cx+4,cx+24]×[cz-1,cz+4]×y[12,24] 的中心点 */
  const pz = pit.cz + 1;
  const mob = mkMobW('zombie', px - 5, pz, {x: px - 5, z: pz});
  const yaw = aiYawW(mob, px, pz, 5000, 18); /* 玩家 y=18 ∈ 硐道矩形 y[12,24](R-U10 带 y 门控) */
  assert.ok(Math.abs(yaw - Math.PI / 2) > 1e-6,
      '安全区内不索敌(玩家 y=18∈[12,24]): 旧码 5 格照追(yaw=atan2(5,0)=+π/2)');
});

test('T-FOR-03 B3 红: 索敌半径读档 D3=16 — 玩家在 D3 环, 14 格僵尸照索敌(旧码 12 半径放走)', () => {
  loadWiringFixture();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  const mob = mkMobW('zombie', hx + 160 - 14, hz, {x: hx + 160 - 14, z: hz});
  const yaw = aiYawW(mob, hx + 160, hz); /* d=160>150 → D3 aggroR 16 */
  assert.ok(Math.abs(yaw - Math.PI / 2) < 1e-6, '14 ≤ D3.aggroR 16 → 索敌(yaw=atan2(14,0)=+π/2); 旧码 12 半径不追');
});

test('T-FOR-03 B3c 红: 收队半径读档 D1=18 — 玩家在 D1 环, 巢锚 17.5 格仍追(旧码 16 收队)', () => {
  loadWiringFixture();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  const px = hx + 60; /* d=60 ∈ (40,85] → D1 leashR 18 */
  const mob = mkMobW('zombie', px - 6, hz, {x: px - 23.5, z: hz}); /* distHome=17.5 ∈ (16,18] */
  const yaw = aiYawW(mob, px, hz);
  assert.ok(Math.abs(yaw - Math.PI / 2) < 1e-6,
      'distHome 17.5 ≤ D1.leashR 18 → 仍索敌(yaw=atan2(6,0)=+π/2); 旧码 16 收队得 -π/2');
});

test('T-FOR-03 B3b 钉: D0 半径不变 — 玩家在 D0 环, 13 格僵尸不索敌(aggroR 12 = 现网)', () => {
  loadWiringFixture();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  const mob = mkMobW('zombie', hx + 30 - 13, hz, {x: hx + 30 - 13, z: hz});
  const yaw = aiYawW(mob, hx + 30, hz); /* d=30 ∈ (24,40] → D0 aggroR 12 */
  assert.ok(Math.abs(yaw) < 1e-6, '13 > 12 不索敌且 distHome 0 ≤ 2 不移动(D0=现状口径)');
});

/* ---------- 夜刷面: 家环内不刷 + 落点门 + 夜池按环带 ---------- */

test('T-FOR-03 B4 红: 玩家在家环内(HOME 档 nightCap 0), 夜刷零落单(旧码 cap 12 照刷)', () => {
  loadWiringFixture();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  freshW();
  globalThis.dayTime = 18000; /* 午夜 */
  globalThis.pos.x = hx;
  globalThis.pos.y = 25;
  globalThis.pos.z = hz;
  for (let i = 0; i < 12; i++) AM.update(2.1); /* 12 拍(节拍 2s) */
  const night = mobsSpawnedW.filter((m) => m.__nightMob);
  assert.strictEqual(night.length, 0, '家环内配额 = HOME.nightCap 0 − 现存 = 0, 一只不刷');
});

test('T-FOR-03 B5 红: 落点门之家环拒绝 — 玩家贴家环外沿, 掷进家环的落点全部作废', () => {
  loadWiringFixture();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  freshW();
  globalThis.dayTime = 18000;
  globalThis.pos.x = hx + 24.6; /* d=24.6 ∈ D0(封顶 12 放行), 出生环 24~40 朝家半边全落家环内 */
  globalThis.pos.y = 25;
  globalThis.pos.z = hz;
  for (let i = 0; i < 40; i++) AM.update(2.1);
  const night = mobsSpawnedW.filter((m) => m.__nightMob);
  assert.ok(night.length >= 10, '装具自证: 夜刷确有落单(红期与绿期都须成立, 防空转假绿)');
  for (const m of night) {
    const d = Math.hypot(m.pos.x - hx, m.pos.z - hz);
    assert.ok(d > 24, '落点门: 家环(d≤24)内掷点本拍作废, 落点 ' + d.toFixed(1));
  }
});

test('T-FOR-03 B6 红: 落点门之落点安全圈(N-M05) — 北门锚 9 格圆+走廊内零落单', () => {
  loadWiringFixture();
  const gate = globalThis.ADV_EDGE_GEOM.homeGates.north;
  const landSafe = globalThis.advLandingSafeAt;
  freshW();
  globalThis.dayTime = 18000;
  globalThis.pos.x = gate.px + 24; /* 玩家在门锚正东 24: 出生环 24~40 盖住门锚圆与走廊 */
  globalThis.pos.y = 25;
  globalThis.pos.z = gate.pz;
  for (let i = 0; i < 200; i++) AM.update(2.1);
  const night = mobsSpawnedW.filter((m) => m.__nightMob);
  assert.ok(night.length >= 30, '装具自证: 夜刷确有落单(D3 封顶 18 放行)');
  for (const m of night) {
    assert.strictEqual(landSafe(m.pos.x, m.pos.z), false,
        '落点安全圈(三门锚圆 r9 + 走廊矩形)内掷点作废, 落点 ' +
      m.pos.x.toFixed(1) + ',' + m.pos.z.toFixed(1));
  }
});

test('T-FOR-03 B7 红: 夜池按环带(带主题优先) — D1 心腹地夜里出骷髅(行池无骷髅)', () => {
  loadWiringFixture();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  freshW();
  globalThis.dayTime = 18000;
  globalThis.pos.x = hx + 60; /* d=60 → D1 池 [僵尸3,蜘蛛2,苦力怕2,骷髅1]; 心腹地无带主题 */
  globalThis.pos.y = 25;
  globalThis.pos.z = hz;
  for (let i = 0; i < 300; i++) AM.update(2.1);
  /* 只看环带铺法的落单: 涌出通道(__erupt)走黑巢旧池(含骷髅), 不在本断言面 */
  const night = mobsSpawnedW.filter((m) => m.__nightMob && !m.__erupt);
  assert.ok(night.length >= 100, '装具自证: 夜刷确有落单(权重抽样量足)');
  const types = new Set(night.map((m) => m.type));
  assert.ok(types.has('skeleton'), 'D1 起夜池加骷髅(§7.1 #3); 旧码行池僵尸/苦力怕/蜘蛛无骷髅');
});

/* ---------- 远征图退化档回归钉(接线前后都须绿) ---------- */

test('T-FOR-03 B8 钉: 远征图(desert 行无 tiers)壳行为恒现网 — 半径 12 不读档, 安全区门禁不跨图触发', () => {
  loadWiringFixture();
  freshW();
  const hx = globalThis.ADV_HUT_C.x;
  const hz = globalThis.ADV_HUT_C.z;
  AN.advSetMap('desert'); /* 行无 tiers 字段 → 恒 LEGACY(切图后不再 freshW: init 会把行复位回 home) */
  globalThis.dayTime = 5000;
  /* 钉 1: 远征图局部坐标恰等于家环心 — 家环/安全区判据不得跨图触发, 5 格照索敌 */
  globalThis.pos.x = hx;
  globalThis.pos.y = 25;
  globalThis.pos.z = hz;
  const m1 = mkMobW('zombie', hx - 5, hz, {x: hx - 5, z: hz});
  listResultW = [m1];
  AM.update(1 / 60);
  listResultW = [];
  assert.ok(Math.abs(m1.yaw - Math.PI / 2) < 1e-6, '远征图不触发家环不索敌(几何是 home 图专属)');
  /* 钉 2: 14 格不索敌(LEGACY aggroR 12, 不随距离误入高档) */
  const m2 = mkMobW('zombie', hx - 14, hz, {x: hx - 14, z: hz});
  listResultW = [m2];
  AM.update(1 / 60);
  listResultW = [];
  assert.ok(Math.abs(m2.yaw) < 1e-6, '远征图恒 LEGACY: 14 > 12 不索敌');
  AN.advSetMap('home', AN.ADV.spawn); /* 切回 home, 不串扰后续用例 */
});

test('T-FOR-03 F1-B 红: den 副本退化档 — nestA 房内 5 格守卫照索敌(伪 HOME 档白拿, 修前红)', () => {
  loadWiringFixture();
  freshW();
  AN.advSetDim('den'); /* 进副本: advDim='den', advMapRow 仍 home 行(F1 缺陷语境) */
  const room = globalThis.ADV_DEN.rooms.nestA; /* 西南苦力怕巢 A(dims-core 在册) */
  const px = (room.x1 + room.x2) / 2;
  const pz = (room.z1 + room.z2) / 2;
  globalThis.dayTime = 5000;
  globalThis.pos.x = px;
  globalThis.pos.y = 25;
  globalThis.pos.z = pz;
  const mob = mkMobW('zombie', px - 5, pz, {x: px - 5, z: pz});
  listResultW = [mob];
  AM.update(1 / 60);
  listResultW = [];
  assert.ok(Math.abs(mob.yaw - Math.PI / 2) < 1e-6,
      '副本内守卫照索敌(退化档 aggroR 12, yaw=atan2(5,0)=+π/2); 伪 HOME 档 aggroR 0+家环门=白拿(impl-plan §0 副本退化档)');
});
