'use strict';
/* 巢位接线壳层红测 (T-FOR-05) — node --test (零依赖)
   运行: node --test test/adventure-nest-wiring.test.js
   票: 森林重规划 T-FOR-05(impl-plan §B.2 + §A.6 壳层改动面三行): js/modes/adventure.js
   壳层接巢位核心(T-FOR-04 产物 js/adventure-nest-core.js)三处 —
   advSpawnNest(advNestSpot 掷点 + 显式 y 落位 + 三掷作废 + 巢主乘数通道) ·
   advNestTick(advNestGate 三门消费 {spawn, reason} / advNestUnload 滞回卸载 /
   存量与再刷间隔读档 / 平息沿反馈 win+toast) · advSeedMapMobs(逐巢首刷只对
   无 near 行执行)。规格: 主稿 §3.5(§3.5.2 刷怪口径 · §3.5.3 平息持久化) ·
   R-04 四件(近场首刷/远场卸载 · 巢心平息门 · 显式 y 落位 · 巢主重生门)。
   维度门红线(T-FOR-03 评审 F1 带回): 巢位机制的判定点带 advDim==='overworld'
   门, 副本面(den/nether/town)恒退化现网——den 钉测锁「黑巢进场即刷现状不变、
   无新门语义泄漏」。
   读档口径(工程裁决, 票面注记): 巢守存量与再刷间隔按「巢锚环带档」读数
   (y<17 行走地层档, R-G10 地层分支)——seed 发生在玩家尚在出生点时, 环带档
   按玩家位置走会把首刷读成 HOME 档零只; 锚位档下现网四行读数: 近巢/黑巢
   D0(2..3@60s 行为不变=验收钉), 中/远巢 D1(3..4@60s, 难度分档表梯度本意)。
   伤害封顶/索敌收队仍按玩家档走 T-FOR-03 既有通道, 本票不碰。
   装具: B 段 Node require 壳装具(adventure-difficulty-wiring.test.js 同范式,
   难度核心铺全局之外加铺巢位核心——index.html 装载序同构 spawn-core →
   difficulty-core → nest-core → adventure-core → 壳); 探针段桥接真 mobs.js
   (vm 同词法环境)走真洞判据(§A.7-1 探针, 本票首测)。
   红期口径: 标「红」的用例在接线前必须失败(失败原因=行为缺席或现网行为
   与规格不符, 非 ReferenceError——挂点缝先断言 typeof); 标「钉」的用例是
   退化档回归钉(接线前后都须绿, 防实现越界改坏现网)。 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkEl} = require('./helpers/fake-dom.js'); /* 假 DOM 工厂唯一来源(conventions §7.2) */

const ROOT = path.join(__dirname, '..');

/* ============================================================
   B 段 — 壳行为(Node require 壳装具, 难度核心 + 巢位核心铺全局)
   ============================================================ */

const callsW = []; /* 行为断言调用记录(toast/sfx/loadScene...) */
const spokenW = []; /* TTS 断言 */
const memW = new Map(); /* 存储介质(SyncDB 槽底层) */
const dropsSpawnedW = []; /* Drops.spawn 掉落记录(卸载不掉落断言) */
const mobsSpawnedW = []; /* Mobs.spawn 记录(巢怪归属/数量断言) */
let listResultW = []; /* Mobs.list() 可注入结果 */
let litStub = 0; /* 方块光桩值(平息门/平息沿用例脚本化; 数值或 (x,y,z)=>v) */
let AM = null; /* 壳模式对象(loadNestFixture 惰性装载一次) */
let AN = null; /* 壳内部挂点 */
let CoreW = null; /* adventure-core(巢位常量收口/读档纯函数断言面) */
let apiN = null; /* vm 真件面板(getBlock/setBlockRaw/B_LOOT_CHEST...) */
let engN = null; /* vm 词法环境(探针段真 mobs.js 桥接进同一世界) */

const MOB_CFG_W = {
  zombie: {name: '僵尸', hp: 30, dmg: 5, speed: 2.3, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55},
  skeleton: {name: '骷髅', hp: 26, dmg: 6, speed: 2.6, range: 14, cd: 2.6, h: 1.9, ranged: true, hitR: 0.55},
  spider: {name: '蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
  creeper: {name: '苦力怕', hp: 28, dmg: 33, speed: 3.1, range: 2.0, cd: 9, h: 1.7, hitR: 0.5},
  cave_spider: {name: '洞穴蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
};

function loadNestFixture() {/* 幂等装载: 首个用例进入时执行一次(difficulty-wiring 同范式) */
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
  engN = engW; /* 探针段复用同一词法环境(世界数据共享) */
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
    CAMPFIRE,
    HUNGER,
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
  /* 夜刷落点确定性: 天光桩恒暗(方块光走 litStub 脚本缝——平息门用例改写) */
  globalThis.groundTop = () => 24;
  globalThis.lightSkyAt = () => 0;
  globalThis.lightBlockAt = (x, y, z) => (typeof litStub === 'function' ? litStub(x, y, z) : litStub);
  /* 掉落物实体库代理: vm 真件 + spawn 记账(卸载不掉落断言面) */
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
  /* 假怪物库(窄面形状对齐真库; 巢怪断言走记录 + hpMult 通道照真库 :227 镜像) */
  globalThis.Mobs = {
    spawn(type, x, z, opts) {
      const m = {type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0, attackCd: 0, attackT: 0,
        target: null, nest: -1,
        cfg: MOB_CFG_W[type] || {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55},
        hp: 0, maxHp: 0};
      m.hp = m.maxHp = m.cfg.hp;
      if (opts && opts.hpMult) m.hp = m.maxHp = Math.round(m.cfg.hp * opts.hpMult); /* 真库 hpMult 通道镜像 */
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
      m.gone = true; /* 卸载=立即移除(不掉落不计击杀; 断言面 gone 旗 + dropsSpawnedW 空) */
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
      m.drawScale = s; /* 体型通道记录(巢主 ×1.15 断言面) */
    },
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
  /* 刷怪核心 → 难度核心 → 巢位核心 → adventure-core → maps-core → dims-core
     (index.html 装载序同构 :379-383): 难度/巢位两核心铺全局是本装具与
     adventure-mode.test.js 装具的差异——壳层读档与掷点在此语境激活 */
  Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
  Object.assign(globalThis, require('../js/adventure-difficulty-core.js'));
  Object.assign(globalThis, require('../js/adventure-nest-core.js'));
  Object.assign(globalThis, require('../js/adventure-loot-core.js')); /* T-FOR-06: advBuildScene
      建场期 advLootReset/登记经全局名消费(difficulty-wiring 装具未铺此件=11 fail 在案) */
  CoreW = require('../js/adventure-core.js');
  Object.assign(globalThis, CoreW);
  Object.assign(globalThis, require('../js/adventure-loot-registry.js')); /* T-FOR-06: 装载序同构, 后于 adventure-core */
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

function freshW5() {/* 干净进场: cleanup 先于 init(switchMode 生命周期镜像; cleanup 内
    advMapRowCleanup 归 home 行 + 会话复位归 overworld, 注入行不跨用例渗漏) */
  loadNestFixture();
  AM.cleanup(); /* 先 cleanup: flush 落盘在先(「先 flush 后复位」, advStore.flush),
      清介质必须在 flush 之后才真正生效 */
  memW.clear(); /* 会话介质清零(防上一用例的 D23 副本存档把 init 复活进 den:
      advDenRestoreGate 读 mem 持久化, 不清则 N15 之后 init 自动切副本, 维度
      门钉测口径被装具态污染——红方裁决: 装具卫生, 非 Semantics 放行;
      清点必须在 cleanup 的 flush 之后, 否则 den 存档复写回介质) */
  callsW.length = 0;
  spokenW.length = 0;
  dropsSpawnedW.length = 0;
  mobsSpawnedW.length = 0;
  listResultW = [];
  litStub = 0;
  AM.init();
  AN.advGetPEnt().hp = 999; /* 大血袋: 长时段 update 链饿伤/意外受击不致死 */
}

const ticks = (n) => {
  for (let i = 0; i < n; i++) AM.update(1 / 60);
};
const nestMobs = (i) => mobsSpawnedW.filter((m) => m.nest === i);
const gotoP = (x, z) => {
  globalThis.pos.x = x;
  globalThis.pos.y = 25;
  globalThis.pos.z = z;
};
/* 注入行换装: cleanup/init 链之外的行视图缝(每测起步 freshW5 自动归 home 行) */
function swapRows(rows, tiers) {
  assert.strictEqual(typeof AN.advApplyMapRow, 'function',
      '挂点缝 advApplyMapRow 在位(T-FOR-05 接线面; 红因=行为缺席)');
  AN.advApplyMapRow({id: 't05', tiers: tiers !== false, nests: rows});
  globalThis.Mobs.clear();
  listResultW = [];
  mobsSpawnedW.length = 0;
  AN.advSeedMapMobs();
}
const carve = (x0, z0, x1, z1, y, id) => {
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) apiN.setBlockRaw(x, y, z, id);
  }
};
const seamOk = (name) => assert.strictEqual(typeof AN[name], 'function',
    '挂点缝 ' + name + ' 在位(T-FOR-05 接线面; 红因=行为缺席)');

/* 注入行常用锚(160 基准, ADV_O=0): 小屋心 (61,81) */
const R_FAR = {x: 20, z: 16, kinds: ['zombie', 'zombie', 'skeleton'], near: 48}; /* 锚位 D1: 距小屋 77 */
const R_D2 = {x: 151, z: 81, kinds: ['zombie']}; /* 无 near, 锚位 D2(距小屋 90): 存量 4/再刷 90s */
const R_D0 = {x: 44, z: 60, kinds: ['zombie', 'zombie', 'skeleton']}; /* 无 near, 锚位 D0: 2..3/60s = 现网 */
const R_Y = {x: 100, z: 100, y: 21, kinds: ['zombie'], near: 48}; /* 显式 y 巢(D0 锚位) */
const R_Y_LORD = {x: 100, z: 100, y: 21, kinds: ['zombie'], near: 48,
  lord: 'zombie', cx: 100, cy: 21, cz: 103, ring: [1.5, 2.5]}; /* 巢主 + 王座箱格 */

/* ============ 红测 ============ */

test('T-FOR-05 N1 红: 挂点接线缝在位(advApplyMapRow/advSeedMapMobs/advSpawnNest/advNestTick/advNestTierAt)', () => {
  freshW5();
  for (const s of ['advApplyMapRow', 'advSeedMapMobs', 'advSpawnNest', 'advNestTick', 'advNestTierAt']) {
    seamOk(s);
  }
});

test('T-FOR-05 N2 红: 巢位核心三件在壳层消费面(nest-core 铺全局 + 环带常量收口)', () => {
  freshW5();
  /* 环带常量双份收口(上游评审 N3, 首选删旧): advNestSpot 切换消费后,
     adventure-core 的 ADV_NEST_RING_LO/HI 必须删净(全仓消费面 grep 核过仅
     导出与 advSpawnNest 两处, 同票收口), 巢位核心 ADV_NEST_RING 是唯一权威 */
  assert.strictEqual(false, 'ADV_NEST_RING_LO' in CoreW, '旧环带常量已删(删旧常量, 非互锁)');
  assert.strictEqual(false, 'ADV_NEST_RING_HI' in CoreW, '旧环带常量已删(删旧常量, 非互锁)');
  const Nest = require('../js/adventure-nest-core.js');
  assert.deepStrictEqual(Nest.ADV_NEST_RING, [1.5, 4.5], '巢位核心环带常量仍是唯一权威(1.5~4.5)');
});

test('T-FOR-05 N3 红: 读档纯函数在核心(advNestCountAt/advNestStepAt, 按档另起名 §A.4-2)', () => {
  freshW5();
  assert.strictEqual(typeof CoreW.advNestCountAt, 'function', '按档存量纯函数在核心(行为缺席=红)');
  assert.strictEqual(typeof CoreW.advNestStepAt, 'function', '按档再刷节拍纯函数在核心(行为缺席=红)');
  assert.strictEqual(CoreW.advNestCountAt(() => 0, 4, 4), 4, '存量 D2(4..4)下限掷 = 4');
  assert.strictEqual(CoreW.advNestCountAt(() => 0.999, 2, 3), 3, '存量 2..3 上限掷 = 3(advNestCount 同式)');
  assert.strictEqual(CoreW.advNestCountAt(() => 0, 0, 0), 0, '存量 0..0 = 0(HOME 档零只)');
  assert.deepStrictEqual(CoreW.advNestStepAt(0, 88, 1, 90), {spawn: false, t: 89}, '再刷 90s 档: 88+1 未到拍只累计');
  assert.deepStrictEqual(CoreW.advNestStepAt(0, 89.5, 1, 90), {spawn: true, t: 0}, '再刷 90s 档: 到拍发令并归零');
  assert.deepStrictEqual(CoreW.advNestStepAt(1, 30, 1, 90), {spawn: false, t: 0}, '有活怪计时归零(advNestStep 同构)');
});

test('T-FOR-05 N4 红: 近场首刷门 — near 行 seed 不播, 玩家进带才首刷(advNestGate far 门消费)', () => {
  freshW5();
  seamOk('advSeedMapMobs');
  swapRows([R_FAR]);
  assert.strictEqual(nestMobs(0).length, 0, 'near 行 map 进场不 seed(现网逐巢全播=红)');
  gotoP(61.5, 76.5); /* 出生点距锚 (20,16) 约 73 格 > near 48 */
  ticks(3660); /* 61s: 现网节拍到拍会播(无距离门)=红 */
  assert.strictEqual(nestMobs(0).length, 0, '带外不首刷(far 门拒, 61s 也不播)');
  gotoP(20.5, 16.5); /* 进带 */
  ticks(1); /* 首刷=进带当拍即播(不等再刷间隔) */
  const got = nestMobs(0).length;
  assert.ok(got >= 3 && got <= 4, '进带首刷按锚位档 D1 存量 3~4 只: ' + got);
});

test('T-FOR-05 N5 红: 远场卸载滞回带 — near+16 外卸载(gone/不掉落/不计击杀), 带内不卸, 回带再首刷', () => {
  freshW5();
  seamOk('advNestTick');
  swapRows([R_FAR]);
  gotoP(20.5, 16.5);
  ticks(1); /* 首刷 */
  assert.ok(nestMobs(0).length >= 3, '首刷在带内发生');
  gotoP(80, 16); /* 距锚 60: 带内滞回段(48 < d ≤ 64) */
  ticks(120); /* 2s */
  assert.ok(nestMobs(0).every((m) => !m.gone), '滞回带内不卸载(防边界抖动)');
  gotoP(84, 16); /* 距锚恰 64: 卸载半径上(> 才卸) */
  ticks(60);
  assert.ok(nestMobs(0).every((m) => !m.gone), '恰等卸载半径 64 不卸(滞回开区间)');
  gotoP(84.5, 16); /* 64.5 > 64 */
  ticks(60);
  const mobs0 = nestMobs(0);
  assert.ok(mobs0.length > 0, '卸载前确有巢怪');
  assert.ok(mobs0.every((m) => m.gone), '出滞回带整巢卸载(Mobs.remove)');
  assert.strictEqual(dropsSpawnedW.length, 0, '卸载不掉落');
  assert.strictEqual(AN.ADV.killCount, 0, '卸载不计击杀');
  gotoP(20.5, 16.5); /* 回带 */
  ticks(1);
  assert.ok(nestMobs(0).some((m) => !m.gone), '回带重新首刷(卸载态=待首刷)');
});

test('T-FOR-05 N6 红: 平息门 — 巢心六邻方块光最大值 ≥8 不首刷不再刷, 7 放行(advNestCoreLit 消费)', () => {
  freshW5();
  swapRows([R_Y]);
  carve(95, 95, 105, 105, 21, 0); /* 巢腔: y21 掏空 11×11, y20 天然实心 */
  carve(95, 95, 105, 105, 20, 3); /* 地板钉实(确定性) */
  gotoP(100.5, 100.5);
  litStub = 8; /* 平息门槛值(巢心六邻读数) */
  ticks(120);
  assert.strictEqual(nestMobs(0).length, 0, 'lit=8 平息: 不首刷(现网不看光照=红)');
  gotoP(80, 16);
  ticks(120);
  assert.strictEqual(nestMobs(0).length, 0, 'lit=8 带外带内都不播(离带再回也不播)');
  litStub = 7;
  gotoP(100.5, 100.5);
  ticks(1);
  assert.ok(nestMobs(0).length >= 2, 'lit=7 放行首刷(D0 存量 2~3): ' + nestMobs(0).length);
});

test('T-FOR-05 N7 红: 平息沿反馈 — 光跨 <8 → ≥8 一次性沿: sfx 复用 win + toast「巢穴安静下来了」', () => {
  freshW5();
  swapRows([R_Y]);
  carve(95, 95, 105, 105, 21, 0);
  carve(95, 95, 105, 105, 20, 3);
  gotoP(100.5, 100.5);
  litStub = 0;
  ticks(2); /* 账本对齐当下(armed, 不误触) */
  assert.strictEqual(callsW.filter((c) => c[0] === 'sfx' && c[1] === 'win').length, 0, '暗态零沿');
  litStub = 8;
  ticks(1);
  assert.strictEqual(callsW.filter((c) => c[0] === 'sfx' && c[1] === 'win').length, 1,
      '跨沿一次性: 音效复用 win(主稿 §3.5.3)');
  assert.strictEqual(callsW.filter((c) => c[0] === 'toast' && c[1] === '巢穴安静下来了').length, 1,
      '跨沿一次性: toast 原文「巢穴安静下来了」');
  ticks(120);
  assert.strictEqual(callsW.filter((c) => c[0] === 'sfx' && c[1] === 'win').length, 1,
      '亮态持续不重触(一次性沿)');
  litStub = 7;
  ticks(2);
  litStub = 8;
  ticks(1);
  assert.strictEqual(callsW.filter((c) => c[0] === 'sfx' && c[1] === 'win').length, 2,
      '熄灭再点亮=新的一次性沿(可逆: 拿走火把巢穴苏醒)');
});

test('T-FOR-05 N8 红: 王座箱门与巢主通道 — 箱在巢主随刷(hpMult/speedMult/scaleTo 既有通道), 箱碎主不刷', () => {
  freshW5();
  swapRows([R_Y_LORD]);
  carve(95, 95, 105, 105, 21, 0);
  carve(95, 95, 105, 105, 20, 3);
  apiN.setBlockRaw(100, 21, 103, apiN.B_LOOT_CHEST); /* 王座箱在原位 */
  gotoP(100.5, 100.5);
  ticks(1);
  const guards = nestMobs(0).filter((m) => m.type === 'zombie');
  const lords = nestMobs(0).filter((m) => m.type === 'zombie' && m.hp === 39);
  assert.ok(guards.length >= 2, '守卫按档存量首刷(D0 2~3): ' + guards.length);
  assert.strictEqual(lords.length, 1, '巢主 ×1 随首刷回来(箱在才刷; 现网无巢主逻辑=红)');
  if (lords.length === 1) {
    assert.strictEqual(lords[0].hp, Math.round(30 * 1.3), '巢主血量 ×1.3 走 spawn hpMult 通道(FR-NESTLORD-HP)');
    assert.strictEqual(lords[0].speedMult, 1.15, '巢主速度 ×1.15 走逐实例 speedMult 通道(FR-NESTLORD-SPEED)');
    assert.strictEqual(lords[0].drawScale, 1.15, '巢主体型 ×1.15 走 Mobs.scaleTo 通道(FR-NESTLORD-SCALE)');
  }
  /* 箱碎(不删守卫): 全清后到拍再刷 — 守卫回来, 主不回来 */
  apiN.setBlockRaw(100, 21, 103, 0); /* edits 记空气 = 王座箱碎 */
  listResultW = [];
  mobsSpawnedW.length = 0;
  gotoP(100.5, 100.5);
  ticks(3660); /* 61s > D0 再刷 60s */
  assert.ok(nestMobs(0).filter((m) => m.hp === 30).length >= 2, '守卫照常再刷(平息未点亮)');
  assert.strictEqual(nestMobs(0).filter((m) => m.hp === 39).length, 0,
      '王座箱碎 → 巢主不再刷(重生门读格)');
});

test('T-FOR-05 N9 红: 显式 y 落位 — 巢守站在巢腔站位层(pos.y 直写 advDenLay 先例), 环带半径承行 ring', () => {
  freshW5();
  seamOk('advSpawnNest');
  swapRows([R_Y]);
  carve(95, 95, 105, 105, 21, 0);
  carve(95, 95, 105, 105, 20, 3);
  gotoP(100.5, 100.5);
  AN.advSpawnNest(0);
  const mobs0 = nestMobs(0);
  assert.ok(mobs0.length >= 2, '首刷发生: ' + mobs0.length);
  for (const m of mobs0) {
    assert.strictEqual(m.pos.y, 21, '显式 y 巢守落位在巢腔站位层(现网贴列顶 25=红)');
    const d = Math.hypot(m.pos.x - 100, m.pos.z - 100);
    assert.ok(d >= 1.5 && d <= 4.5, '落位在巢心环带(核心 ADV_NEST_RING): d=' + d.toFixed(2));
  }
});

test('T-FOR-05 N10 红: 落位校验重掷 — 三掷全废本拍作废(站格空气 + 脚下实心, FR-K-NEST-SPAWN-RETRY=3)', () => {
  freshW5();
  swapRows([R_Y]);
  carve(95, 95, 105, 105, 21, 3); /* 整片 Landing 区钉死实心: 掷点全嵌墙 */
  carve(95, 95, 105, 105, 20, 3);
  gotoP(100.5, 100.5);
  AN.advSpawnNest(0);
  assert.strictEqual(nestMobs(0).length, 0, '三掷不过本拍作废(现网不看落位照刷=红)');
});

test('T-FOR-05 N11 红: 存量与再刷间隔读档 — 锚位环带档(D2: 4 只/90s), D0 行为不变(2..3/60s 钉)', () => {
  freshW5();
  swapRows([R_D2]);
  assert.strictEqual(nestMobs(0).length, 4,
      'D2 锚位存量 4(nestMin=nestMax=4; 现网 2..3=红): ' + nestMobs(0).length);
  listResultW = [];
  mobsSpawnedW.length = 0;
  gotoP(151.5, 81.5); /* 带外无 near 行不设门, 平位等节拍 */
  ticks(5340); /* 89s */
  assert.strictEqual(nestMobs(0).length, 0, 'D2 再刷间隔 90s: 89s 不播(现网 60s=红)');
  ticks(120); /* 91s */
  assert.strictEqual(nestMobs(0).length, 4, '90s 到拍按档存量再刷 4 只');
  /* D0 钉: 近巢锚位存量与现网同值 */
  swapRows([R_D0]);
  const got = nestMobs(0).length;
  assert.ok(got >= 2 && got <= 3, 'D0 锚位存量 2~3 = 现网(难度梯度不动近巢): ' + got);
});

test('T-FOR-05 N12 红: 地层档 — y<17 行按 R-G10 走 advTierY(L3: 5 只/120s)', () => {
  freshW5();
  carve(95, 95, 105, 105, 11, 0); /* 深腔 y11(先于换行播种: 生产序=建场后播种,
      腔体先就绪, 播种落位走同一条 advNestSpot 校验路径) */
  carve(95, 95, 105, 105, 10, 3);
  swapRows([{x: 100, z: 100, y: 11, kinds: ['zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie']}]);
  assert.strictEqual(nestMobs(0).length, 5,
      'y11 → 地层 L3 存量 5(R-G10 地层分支; 现网 2..3=红): ' + nestMobs(0).length);
  assert.ok(nestMobs(0).every((m) => m.pos.y === 11), '地层巢守落位 y=11');
});

test('T-FOR-05 N13 钉: 非森林行恒 LEGACY 同一引用 — 远征图巢行为逐字节(§A.4-2 退化档红线)', () => {
  freshW5();
  seamOk('advNestTierAt');
  AN.advApplyMapRow({id: 't05-exp', nests: [{x: 151, z: 81, kinds: ['zombie']}]});
  assert.strictEqual(AN.advNestTierAt(0), CoreW.advLegacyTier(),
      '无 tiers 行 → LEGACY 同一引用(同引用同一性可断言)');
  globalThis.Mobs.clear();
  listResultW = [];
  mobsSpawnedW.length = 0;
  AN.advSeedMapMobs();
  const got = nestMobs(0).length;
  assert.ok(got >= 2 && got <= 3, '远征行存量 2~3(LEGACY=现网常量): ' + got);
});

test('T-FOR-05 N14 钉: 黑巢行(den:true, 无 near)行为不变 — 进场即刷/常驻不卸载/全清 60s 再刷(R-G1 例外)', () => {
  freshW5(); /* home 行缺省(四行含黑巢) */
  const den = nestMobs(3);
  assert.ok(den.length >= 2 && den.length <= 3, '黑巢行进场即刷 2~3 只(现状): ' + den.length);
  gotoP(150, 10); /* 距黑巢锚 (26,72) 约 139 格 */
  ticks(120);
  assert.ok(nestMobs(3).every((m) => !m.gone), '无 near 行恒不卸载(常驻, R-G1 唯一例外)');
  listResultW = [];
  mobsSpawnedW.length = 0;
  gotoP(61.5, 76.5);
  ticks(3660); /* 61s: 全清 60s 再刷 */
  const reborn = nestMobs(3);
  assert.ok(reborn.length >= 2 && reborn.length <= 3, '黑巢行全清 60s 再刷 2~3(现状): ' + reborn.length);
});

test('T-FOR-05 N15 红: den 退化档钉测 — 副本面巢位机制恒惰(黑巢进场即刷现状不变, 无新门语义泄漏)', () => {
  freshW5();
  seamOk('advSpawnNest');
  seamOk('advNestTick');
  AN.advSetDim('den'); /* 切界唯一入口进副本(建场+布防走真缝) */
  const denGuards = mobsSpawnedW.filter((m) => m.nest === -1 || m.nest == null);
  assert.ok(denGuards.length > 0, '副本布防照旧(黑巢进场即刷现状不变)');
  const before = mobsSpawnedW.length;
  AN.advSpawnNest(0); /* 副本维度直调: 必须惰(维度门) */
  assert.strictEqual(mobsSpawnedW.length, before, 'den 内 advSpawnNest 不播主世界巢(现网无门=红)');
  AN.advNestTick(0.5);
  AN.advNestTick(0.5);
  assert.strictEqual(mobsSpawnedW.length, before, 'den 内 advNestTick 零巢位语义(不刷不卸)');
  AN.advSeedMapMobs();
  assert.strictEqual(mobsSpawnedW.length, before, 'den 内 advSeedMapMobs 不播主世界巢');
});

test('T-FOR-05 N16 红: 守卫家锚自取 ax/az(nest.ax ?? nest.x, 平移器不物化缺省) — 收队以家锚为原点', () => {
  freshW5();
  /* 行: 锚 (20,16), 家锚 (40,16) — 家锚东偏 20 > 收队半径 16(D1 档 leashR) */
  swapRows([{x: 20, z: 16, ax: 40, az: 16, kinds: ['zombie'], near: 48}]);
  const m = {type: 'zombie', pos: {x: 20.5, y: 25, z: 16.5}, dead: false, gone: false, yaw: 0,
    attackCd: 99, attackT: 0, target: null, nest: 0, cfg: MOB_CFG_W.zombie};
  gotoP(19.5, 16.5); /* 玩家在怪西侧贴脸(索敌半径内, 距小屋 77 ∈ D1) */
  listResultW = [m];
  AM.update(1 / 60);
  assert.ok(m.pos.x > 20.5,
      'distHome(ax 家锚)=19.5 > 收队半径 16 → 不索敌, 掉头向东回家锚(现网锚 nest.x 恒索敌西向逼近=红)');
});

/* ============================================================
   探针段 — 守卫不上地表(impl-plan §A.7-1, 本票首测)
   真 mobs.js 桥接进壳装具(vm 同词法), 真 groundHeightUnder 洞判据:
   地下巢 y 落位后走 200 步, pos.y 恒 21、不嵌墙、不上地表。
   y=21 是引擎洞判据的临界站位(列顶 23 站面 24 > 21+2.5, 余量 0.5)。
   ============================================================ */

let RealMobsN = null; /* 真 mobs.js 实例(vm 内装载, 惰性) */
function loadRealMobs() {
  if (RealMobsN) return RealMobsN;
  /* 复用壳装具的同一 vm 词法环境(engN): 世界数据(worldCells/topCache)与
     真 groundTop/getBlock/isSolid 共享——桥接的是引擎实例, 不是第二份世界 */
  const eng = engN;
  /* THREE 最小桩 + 引擎缝(mobs.test.js 同款形态; document 不定义 → 名牌段跳过) */
  function mk() {
    return {set() {
      return this;
    }, compose() {
      return this;
    }, multiplyMatrices() {
      return this;
    },
    setFromEuler() {
      return this;
    }, setFromAxisAngle() {
      return this;
    }, fromArray() {
      return this;
    },
    setRGB() {}, setScalar() {
      return this;
    }};
  }
  eng.THREE = {
    Matrix4: function() {
      return mk();
    },
    Quaternion: function() {
      return mk();
    },
    Euler: function() {
      return mk();
    },
    Vector3: function(x, y, z) {
      this.x = x || 0; this.y = y || 0; this.z = z || 0;
    },
    Color: function() {
      return mk();
    },
    MeshLambertMaterial: function() {},
    DynamicDrawUsage: 1,
    InstancedMesh: function() {
      this.instanceMatrix = {setUsage() {}, needsUpdate: false};
      this.instanceColor = null;
      this.count = 0;
      this.frustumCulled = true;
      this.setMatrixAt = () => {};
      this.setColorAt = () => {
        this.instanceColor = {needsUpdate: false};
      };
      this.dispose = () => {};
    },
  };
  eng.scene = {add() {}, remove() {}};
  eng.sfx = () => {};
  eng.MobLookKit = require('../js/mob-look-kit.js');
  eng.MobCore = require('../js/mob-core.js');
  const lookDir = path.join(ROOT, 'js', 'mob-look');
  for (const f of fs.readdirSync(lookDir).filter((x) => x.endsWith('.js')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(lookDir, f), 'utf8'), eng, {filename: f});
  }
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/mobs.js'), 'utf8'), eng, {filename: 'js/mobs.js'});
  RealMobsN = vm.runInContext('Mobs', eng);
  return RealMobsN;
}

test('T-FOR-05 N17 红: 守卫不上地表 — 地下巢 y=21 落位后真引擎走 200 步不越出腔体不嵌墙(§A.7-1 探针)', () => {
  freshW5();
  seamOk('advSpawnNest');
  /* 合成腔体: 房 9×9(116..124)², 墙一厚(114..125 环), 顶 y23(列顶 23=临界余量),
     底 y20 实心, 顶上 24..31 空气(真地表形态: 列顶站面 24 > 21+2.5 余量 0.5) */
  const X0 = 114; const X1 = 125; const RX0 = 116; const RX1 = 124;
  const Z0 = 34; const Z1 = 45; const RZ0 = 36; const RZ1 = 44;
  for (let x = X0; x <= X1; x++) {
    for (let z = Z0; z <= Z1; z++) {
      const inRoom = x >= RX0 && x <= RX1 && z >= RZ0 && z <= RZ1;
      for (let y = 0; y <= 20; y++) apiN.setBlockRaw(x, y, z, 3); /* 底与地基实心 */
      apiN.setBlockRaw(x, 21, z, inRoom ? 0 : 3); /* 房/墙 */
      apiN.setBlockRaw(x, 22, z, inRoom ? 0 : 3);
      apiN.setBlockRaw(x, 23, z, 3); /* 顶(列顶 23) */
      for (let y = 24; y < apiN.WORLD_H; y++) apiN.setBlockRaw(x, y, z, 0); /* 顶上空气=地表形态 */
    }
  }
  swapRows([{x: 120, z: 40, y: 21, kinds: ['zombie'], near: 48}]);
  const keep = globalThis.Mobs;
  globalThis.Mobs = loadRealMobs(); /* 桥接真引擎(壳层 Mobs.spawn/move 走真洞判据) */
  try {
    gotoP(120.5, 40.5);
    AN.advSpawnNest(0);
    const mobs = globalThis.Mobs.list().filter((m) => m.nest === 0);
    assert.ok(mobs.length >= 1, '真引擎 spawn + 壳层 y 落位发生');
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    let walked = 0;
    for (const m of mobs) {
      assert.strictEqual(m.pos.y, 21, '落位在腔内站位层(壳层直写前: 现网 spawn 贴列顶=红)');
      for (let s = 0; s < 200; s++) {
        const d = dirs[s % 8];
        globalThis.Mobs.move(m, d[0] * 0.05, d[1] * 0.05, 1 / 60);
        const bx = Math.floor(m.pos.x); const bz = Math.floor(m.pos.z);
        assert.strictEqual(m.pos.y, 21, '步 ' + s + ': 脚高恒腔底站面 21(不上地表不坠穿)');
        assert.strictEqual(apiN.getBlock(bx, 21, bz), 0, '步 ' + s + ': 脚格空气(不嵌墙)');
        assert.strictEqual(apiN.getBlock(bx, 22, bz), 0, '步 ' + s + ': 头格空气(不嵌墙)');
        assert.ok(m.pos.x > RX0 - 0.5 && m.pos.x < RX1 + 1.5 && m.pos.z > RZ0 - 0.5 && m.pos.z < RZ1 + 1.5,
            '步 ' + s + ': 未越出腔体足迹');
        walked++;
      }
    }
    assert.ok(walked >= 200, '200 步探针完成: ' + walked);
  } finally {
    globalThis.Mobs = keep; /* 还原假库(装具卫生) */
  }
});


/* ============================================================
   T-FOR-18 段 — 近巢地窖(impl-plan §B.3 + K 稿 D.1): ADV_NESTS[0] 行加
   y/near/ring 后, 05 的机制面第一次吃到真实行(第一个真实消费者)。
   断言面: M1 行字段与平移纯净(钉) · M2 near 行 seed 不播 + 出门即遇守卫
   (主稿 §10.8 #9: 出生点 d≈24 在近场 48 内, 进场首拍即播) · M3 守卫不上
   地表探针在真实 K-09 腔体首测(§A.7-1: 机制落位 y19 + 真引擎走 200 步
   逐格站面跟随, 不越腔不嵌墙不上地表; y21 临界站位在阶梯袋位补测)。
   真实腔体坐标(内容坐标, 160² 恒等书写值; K 稿 D.1 原文):
   巢心室 x∈[47,51]×z∈[58,62] 站位 y19 · 入口厅 x∈[43,48]×z∈[53,55] ·
   通道 (46,56~57) · 入口阶梯 x∈[44,45] z61..56 s25..20 · 后阶梯 z52..47
   s20..25(末三级露天) · 刷怪笼 (49,19,60) · 锚=丘心 (44,60)。
   红期口径: M2/M3 在行字段与 advBuildK 实体化落地前必须失败(失败原因=
   行为缺席: seed 即播/落位站面错/无腔可站), 非 ReferenceError。
   ============================================================ */

/* K-09 站面地图(内容坐标): 每格的合法脚高(腔内走动逐格跟随判据)。
   阶梯 = 站位格与头顶格空、地板实心; 厅室 3 高站 19; 露天坡末三级站 23..25。 */
const K09_STAND = {};
(function fillStand() {
  const room = (x, z) => (x >= 43 && x <= 48 && z >= 53 && z <= 55) ||
      (x === 46 && z >= 56 && z <= 57) || (x >= 47 && x <= 51 && z >= 58 && z <= 62);
  for (let x = 43; x <= 51; x++) {
    for (let z = 53; z <= 62; z++) {
      if (room(x, z)) K09_STAND[x + ',' + z] = 19; /* 厅/通道/巢心室: 地板 y18 */
    }
  }
  const front = {61: 25, 60: 24, 59: 23, 58: 22, 57: 21, 56: 20}; /* 入口阶梯 */
  const back = {52: 20, 51: 21, 50: 22, 49: 23, 48: 24, 47: 25, 46: 25}; /* 后阶梯+地表 runout */
  for (const x of [44, 45]) {
    for (const z of Object.keys(front)) K09_STAND[x + ',' + z] = front[z];
    for (const z of Object.keys(back)) K09_STAND[x + ',' + z] = back[z];
  }
})();
const K09_BOX = {x1: 42, x2: 52, z1: 46, z2: 63}; /* K-09 全足迹包围盒(腔体含壁+后阶梯) */
const K09_ROOM = {x1: 47, x2: 51, z1: 58, z2: 62}; /* 巢心室(FR-K-NEST-RING 判据「环带落在室内」) */
function k09StandAt(bx, bz) {
  return Object.prototype.hasOwnProperty.call(K09_STAND, bx + ',' + bz) ?
      K09_STAND[bx + ',' + bz] : null;
}

test('T-FOR-18 M1: ADV_NESTS[0] 行加 y/near/ring — y=19(巢心站位)/near=48(近场首刷)/ring 环带在册; 其余三行纯净(钉)', () => {
  freshW5();
  const rows = CoreW.ADV_NESTS;
  /* T-FOR-12 乙类适配(2026-12-01): 4→7(尾部追加三矿场守卫行), 行 0 与
     其余三行钉不变; 尾三行字段由 test/adventure-mine-build.test.js D.3 钉 */
  assert.strictEqual(rows.length, 7, '七巢行(T-FOR-12 尾部追加三矿场守卫行, 0..3 下标稳定)');
  const n0 = rows[0];
  assert.strictEqual(n0.x, 44, '巢 0 锚 x 不动(地表丘心, K 稿 C.3 行不动)');
  assert.strictEqual(n0.z, 60, '巢 0 锚 z 不动');
  assert.strictEqual(n0.y, 19, '巢 0 显式 y=19(巢心室站位, D.1 s19)');
  assert.strictEqual(n0.near, 48, '巢 0 near=48(近场首刷半径, ADV_NEST_NEAR_R)');
  assert.ok(Array.isArray(n0.ring) && n0.ring.length === 2,
      '巢 0 ring 在册([lo,hi] 环带; FR-K-NEST-RING-NORMAL 地下巢按巢给值)');
  assert.ok(n0.ring[0] > 0 && n0.ring[0] <= n0.ring[1],
      'ring 形如 [lo,hi] 且 0 < lo <= hi: ' + JSON.stringify(n0.ring));
  assert.ok(!n0.custom, '巢 0 不带 custom(丘不动, 通用 mound 行照建, K 稿 D.1)');
  /* 其余三行纯净(钉): 机制新字段不泄漏到地表巢/黑巢 */
  for (const i of [1, 2, 3]) {
    assert.strictEqual(rows[i].y, undefined, '巢 ' + i + ' 无 y(缺省=列顶现状)');
    assert.strictEqual(rows[i].near, undefined, '巢 ' + i + ' 无 near(进场即刷现状)');
    assert.strictEqual(rows[i].ring, undefined, '巢 ' + i + ' 无 ring(缺省环带)');
  }
});

test('T-FOR-18 M2 红: 出门即遇守卫 — 真实行 near=48: seed 不播, 出生点在带内首拍即播, 守卫落腔内站位层 y19', () => {
  freshW5();
  seamOk('advSpawnNest');
  gotoP(61.5, 76.5); /* 出生点(门口两步): 距锚 (44,60) d=hypot(17.5,16.5)≈24 < 48 在带内 */
  assert.strictEqual(nestMobs(0).length, 0, 'near 行 map 进场不 seed(05-N4 语义吃到真实行)');
  ticks(1); /* 待首刷哨兵: 进带当拍即播(第一掷发生在本拍) */
  /* 环带掷点落位校验存在废掷(腔内有效格有限), 掷空本拍作废——有界补掷累计
     到 20 只再断言「环带落在室内」: 单只落室率由环带几何决定, 单批押注是
     概率性过严(裁决修测: 首批全落厅/通道是合法形态); 60 掷上界下 P(20 只
      全不落室) < 约 7e-8(ring [3,7.3] 的室内格占腔内有效格约 55%(25/45);
      订正批 2026-12-01 · 依据 18 评审⑨注释数字订正, 断言零改) */
  for (let a = 0; a < 60 && nestMobs(0).length < 20; a++) AN.advSpawnNest(0);
  const got = nestMobs(0);
  assert.ok(got.length >= 20, '出门即遇守卫: 出生点在带内, 首拍起有界掷内必落位(got ' +
      got.length + ')');
  let inRoom = 0;
  for (const m of got) {
    assert.strictEqual(m.pos.y, 19, '守卫站巢心室站位层 y19(显式 y 落位直写): got ' + m.pos.y);
    const bx = Math.floor(m.pos.x);
    const bz = Math.floor(m.pos.z);
    assert.strictEqual(apiN.getBlock(bx, 19, bz), 0, '守卫脚格空气(落位校验, 不嵌墙)');
    assert.strictEqual(apiN.getBlock(bx, 18, bz) !== 0, true, '守卫脚下实心(腔地板 y18)');
    assert.strictEqual(apiN.getBlock(bx, 20, bz), 0, '守卫头格空气(净空)');
    assert.ok(bx >= K09_BOX.x1 && bx <= K09_BOX.x2 && bz >= K09_BOX.z1 && bz <= K09_BOX.z2,
        '守卫在 K-09 腔体足迹内: (' + bx + ',' + bz + ')');
    if (bx >= K09_ROOM.x1 && bx <= K09_ROOM.x2 && bz >= K09_ROOM.z1 && bz <= K09_ROOM.z2) inRoom++;
  }
  assert.ok(inRoom >= 1, '环带落在室内(FR-K-NEST-RING 判据列「巢心室 5×5, 环带落在室内」): ' +
      inRoom + '/' + got.length + ' 在巢心室');
});

test('T-FOR-18 M3 红: 守卫不上地表探针 — 真实 K-09 腔体(§A.7-1 首测): 机制落位 y19 + 真引擎 200 步逐格站面跟随', () => {
  freshW5();
  seamOk('advSpawnNest');
  const keep = globalThis.Mobs;
  globalThis.Mobs = loadRealMobs(); /* 真引擎桥接(真 groundHeightUnder 洞判据) */
  globalThis.Mobs.clear(); /* 装具卫生: loadRealMobs 的真实例跨测缓存(file 级单例),
      N17 段留下的 nest0/y21 怪账不清会顶掉本测 spawn 循环并污染 y19 断言
      (裁决修测: 跨测死怪清账, 非实现语义改动) */
  try {
    gotoP(61.5, 76.5);
    for (let a = 0; a < 40 && globalThis.Mobs.list().filter((m) => m.nest === 0).length === 0; a++) {
      AN.advSpawnNest(0);
    }
    const mobs = globalThis.Mobs.list().filter((m) => m.nest === 0);
    assert.ok(mobs.length >= 1, '机制落位发生(显式 y 行真引擎 spawn)');
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    let walked = 0;
    for (const m of mobs) {
      assert.strictEqual(m.pos.y, 19, '落位在腔内站位层 y19(壳层直写): got ' + m.pos.y);
      for (let s = 0; s < 200; s++) {
        const d = dirs[s % 8];
        globalThis.Mobs.move(m, d[0] * 0.05, d[1] * 0.05, 1 / 60);
        const bx = Math.floor(m.pos.x);
        const bz = Math.floor(m.pos.z);
        const stand = k09StandAt(bx, bz);
        assert.ok(stand !== null,
            '步 ' + s + ': 位置在 K-09 腔体站面图内 (' + bx + ',' + bz + ')');
        assert.strictEqual(m.pos.y, stand,
            '步 ' + s + ': 脚高逐格跟随腔体站面(站 ' + stand + ', got ' + m.pos.y + ', 格 ' +
            bx + ',' + bz + ')');
        assert.strictEqual(apiN.getBlock(bx, m.pos.y, bz), 0, '步 ' + s + ': 脚格空气(不嵌墙)');
        assert.strictEqual(apiN.getBlock(bx, m.pos.y + 1, bz), 0, '步 ' + s + ': 头格空气(不嵌墙)');
        walked++;
      }
    }
    assert.ok(walked >= 200, '200 步探针完成: ' + walked);
  } finally {
    globalThis.Mobs = keep; /* 还原假库(装具卫生) */
  }
});

test('T-FOR-18 M3b 红: y21 临界站位探针(§A.7-1 上界余量) — 阶梯袋位 (44,57) 站 21 走 200 步: y21 临界站位稳定, 不越腔不嵌墙', () => {
  freshW5();
  const keep = globalThis.Mobs;
  globalThis.Mobs = loadRealMobs();
  try {
    /* y21 在真实腔体的合法站位 = 入口阶梯袋位 (44..45,57)(空气 y21~22, 地板 y20);
       巢心室 3 高(空气 y19~21, 顶板 y22)无 y21 站位——临界余量实测在此袋位:
       列顶站面 25 > 21+2.5, 余量 1.5(§A.7-1 口径; 测试名 2026-12-01 订正批⑩
       收口「只沿阶梯升」→「y21 临界站位稳定」, 8 向轮换步进净位移为零) */
    const m = globalThis.Mobs.spawn('zombie', 44.5, 57.5, {yaw: 0});
    m.pos.y = 21;
    m.nest = 0;
    assert.strictEqual(m.pos.y, 21, 'y21 临界站位落袋位');
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    let maxStand = 0;
    for (let s = 0; s < 200; s++) {
      const d = dirs[s % 8];
      globalThis.Mobs.move(m, d[0] * 0.05, d[1] * 0.05, 1 / 60);
      const bx = Math.floor(m.pos.x);
      const bz = Math.floor(m.pos.z);
      const stand = k09StandAt(bx, bz);
      assert.ok(stand !== null, '步 ' + s + ': 位置在腔体站面图内 (' + bx + ',' + bz + ')');
      assert.strictEqual(m.pos.y, stand, '步 ' + s + ': 脚高跟随站面(站 ' + stand +
          ', got ' + m.pos.y + ')');
      assert.strictEqual(apiN.getBlock(bx, m.pos.y, bz), 0, '步 ' + s + ': 脚格空气');
      assert.strictEqual(apiN.getBlock(bx, m.pos.y + 1, bz), 0, '步 ' + s + ': 头格空气');
      if (stand > maxStand) maxStand = stand;
    }
    assert.ok(maxStand <= 25, '阶梯升到口即止(stand ≤25), 未越出腔体足迹: max=' + maxStand);
  } finally {
    globalThis.Mobs = keep;
  }
});
