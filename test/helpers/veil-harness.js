'use strict';
/* ==== VeilHarness — 过渡页/渐晕链端到端测试装具(W4-05, 拆解 §3.3) ====
   一句话职责: 宿主域桥接 js/modes/adventure.js(配方镜像 test/adventure-mode.test.js:
   引擎件 vm 装真、应用层桩铺 globalThis、再 require 壳), 并把过渡页两新件
   (transition-page-core/transition-page)按 index.html 同构装载序桥进来——
   core 先 require、裸名(SKIN/TILE/COPY/MOTION/WT_LOAD/dress/mk)上 globalThis,
   再 require 装配层, 装配层九缝(veilShow/veilArrived/veilStep/veilClear/cardArm/
   cardRelease/cardDone/cardWillBuild/tick)以记录透传桩铺 globalThis 后才 require 壳
   ——经典脚本共享词法环境在 Node 侧的等价物, 序即依赖。
   与既有装具(adventure-mode.test.js)的三处刻意差异(拆解「派 W4-05 前必读」):
   ① performance.now 可控(既有装具冻结 0, 量不了同步段时长/渐晕计时);
   ② requestAnimationFrame 可控队列(「提交过一帧」=cardArm 注册 rAF→markPainted,
      既有装具 rAF 空转, onclick 必走不盖分支——拆解明示的设计依赖, 本装具手动放帧);
   ③ loadScene 桩可控: 可注入抛错(L-14 切图抛错走真链: kind 经 advSetMap→loadScene)
      与同步段时长(veilArrived 的 blockMs 测量面, L-10 分流)。
   读数桩: globalThis.ringMounted 可控桩(装配层对引擎读数 typeof 调用期解析;
   world.js 不入宿主域, 装具里读数恒为桩——拆解红测面「读数都做成测试可控的桩」)。
   interface: advance(ms)/now()/flushRaf() · veilCtl{loadSceneThrow,loadSceneMs} ·
     probe.set(fn) · calls/spoken/seamLog/created · Core/TP/AdventureMode/A/api ·
     elById(id)/pv()/fresh()/resetVeilState()
   依赖(均经全局名, 调用期解析): fake-dom mkEl(测试装具唯一元素工厂, conventions
   §7.2) · Node vm · save-slot/save-migration 等真件(镜像既有装具清单)
   可测性声明: 两新件缺位时 Core/TP 容错为 null(L-0 断言红, 装具不炸);
   渐晕真链三缝经 seamLog 记账, 时戳与 advance 对齐供帧级断言 ==== */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const {mkEl} = require('./fake-dom.js');

const ROOT = path.join(__dirname, '..', '..');

/* ---------- 可控时钟(W4-05 差异①): performance.now 全局唯一时钟源 ---------- */
let clockNow = 0;
globalThis.performance = {now: () => clockNow};
const now = () => clockNow;
const advance = (ms) => {
  clockNow += ms; return clockNow;
};

/* ---------- 可控 rAF(W4-05 差异②): 队列制, flushRaf 手动放帧 ---------- */
const rafQ = [];
globalThis.requestAnimationFrame = (cb) => {
  rafQ.push(cb); return rafQ.length;
};
const flushRaf = () => {
  const q = rafQ.splice(0);
  for (const cb of q) cb();
};

/* ---------- 假 DOM(既有装具同款 + created 登记面供「元素移除」断言) ---------- */
const elCache = {};
const created = [];
const docBody = mkEl();
globalThis.document = {
  createElement: (tag) => {
    const el = mkEl(tag);
    created.push(el);
    return el;
  },
  getElementById: (id) => (elCache[id] = elCache[id] || mkEl()),
  body: docBody,
};
const elById = (id) => created.find((e) => e.id === id) || null; /* 装配层建的元素走此查
  (getElementById 的自动建档会伪造存在性, 断言「元素在/移除」禁用它) */
const pv = () => globalThis.document.getElementById('portalVeil'); /* 渐晕皮(既有桩同款) */

/* ---------- 应用层记账(既有装具同款) ---------- */
const calls = [];
const spoken = [];
const mem = new Map(); /* 存储介质: SyncDB 槽底层(真 mkSaveSlot 包它) */

/* ---------- 过渡页两新件: 容错 require + 裸名桥接(缺位=null, L-0 断言红) ---------- */
let Core = null;
try {
  Core = require(path.join(ROOT, 'js/transition-page-core.js'));
} catch {/* 红相: MODULE_NOT_FOUND → L-0 断言红 */}
let TP = null;
try {
  TP = require(path.join(ROOT, 'js/transition-page.js'));
} catch {/* 同上 */}
if (Core) {
  /* 裸名上 globalThis(装配层对核心零 require、全裸名——index.html 装载序同构) */
  for (const k of ['SKIN', 'TILE', 'COPY', 'MOTION', 'WT_LOAD', 'dress', 'mk']) {
    globalThis[k] = Core[k];
  }
}
const seamLog = []; /* 三缝记账行: ['veilShow'|'veilArrived'|'veilStep'|'veilClear',
    时戳(ms), 返回值或实参]——时戳由 advance 对齐, 帧级断言(封顶 250/立即揭)用 */
if (TP) {
  /* 九缝记录透传桩: 真装配层跑真核心, 只在缝上记账(不改行为) */
  globalThis.veilShow = (gate) => {
    const r = TP.veilShow(gate);
    seamLog.push(['veilShow', clockNow, gate && gate.kind, gate && gate.to]);
    return r;
  };
  globalThis.veilArrived = (blockMs) => {
    const r = TP.veilArrived(blockMs);
    seamLog.push(['veilArrived', clockNow, blockMs]);
    return r;
  };
  globalThis.veilStep = (dt) => {
    const r = TP.veilStep(dt);
    seamLog.push(['veilStep', clockNow, r]);
    return r;
  };
  globalThis.veilClear = () => {
    const r = TP.veilClear();
    seamLog.push(['veilClear', clockNow, null]);
    return r;
  };
  globalThis.cardArm = (d) => TP.cardArm(d);
  globalThis.cardRelease = () => TP.cardRelease();
  globalThis.cardDone = (ms) => TP.cardDone(ms);
  globalThis.cardWillBuild = () => TP.cardWillBuild();
  globalThis.tick = (dt) => TP.tick(dt);
}

/* ---------- 读数桩(装配层 typeof 调用期解析面): 缺省恒「未就绪」 ---------- */
const probe = {
  fn: () => false,
  set(fn) {
    probe.fn = fn;
  },
};
globalThis.ringMounted = (cx, cz, r) => probe.fn(cx, cz, r);

/* ---------- 真引擎件: config + voxel + 四纯核心/库, 共享一个 vm 词法环境
   (镜像 adventure-mode.test.js:36-56) ---------- */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/hunger-core.js', /* 饥饿核心(T-H01): adventure.js 顶层
    advHungerBeat 消费 HungerCore——vm 同 eng 词法环境同构, 绿方装具补装, 断言零改动 */
  'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/cascade-core.js', 'js/scene-kit.js', 'js/prefab-kit.js',
  'js/items-core.js', 'js/equipment-core.js', 'js/item-use-registry.js',
  'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
/* town 系容错补装(既有装具同款: 文件缺席整段跳过) */
for (const f of ['js/town-assembly-core.js', 'js/town-map-core.js',
  'js/town-interact-core.js', 'js/town-npc-anchor-core.js',
  'js/town-npc-behavior-core.js', 'js/town-npc-registry.js']) {
  try {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
  } catch {/* 红相容差: 缺件不炸装具 */}
}

/* ---------- 引擎产物桥接(既有装具 api 同款清单) ---------- */
const api = vm.runInContext(`({
  getBlock, setBlockRaw, getFluidLv, setFluidLv, worldEvents, hashRand, blockKey, isOpaque, world, worldCells,
  SceneKit, PrefabKit,
  groundTop, lightSkyAt, lightBlockAt,
  BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H, IS_TOUCH, DAYLIGHT, Daylight, FLUID, GLIDE,
  setSprintPolicy, takePlayerMeters, /* 疾跑政策缝+米表(T-H02): adventure.js 注入/每帧消费——
    eng 里 voxel.js 的顶层函数, 绿方装具补桥, 断言零改动 */
  HUNGER, HungerCore, /* 饥饿参数表+核心(T-H01/T-H03): adventure.js 顶层 advHungerBeat
    与接线消费 HungerCore/HUNGER——本装具经 require 装载 adventure.js, 全局名走
    globalThis, 绿方装具补桥(eng 已装 hunger-core.js/config.js), 断言零改动 */
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
  B_GRASS_TUFT, B_SAPLING, B_TORCH, B_CHEST, B_BED, B_BED_FOOT,
  B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W, B_CACTUS,
  B_WHEAT_0, B_WHEAT_1, B_WHEAT_2,
  B_SNOW, B_SNOWY_GRASS, B_ICE, B_SANDSTONE, B_DEAD_BUSH, B_ORCHID,
  B_SNOWY_LEAVES,
  B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN,
  B_PORTAL, B_PORTAL_DIM, B_OBSIDIAN, B_GLOWSTONE, B_NETHER_BRICK,
  B_SPAWNER, B_LOOT_CHEST, B_LOOT_CHEST_SMALL,
  B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
  ITEMS, isTool, toolOf, stackMax, mkStack, durOf, breakTime, itemUses,
  EQUIP_SLOTS, mkWorn, wornPut, wornNormalize, armorOf, isArmor,
  armorPoints, toughPoints, armorReduce, kbResist, wornWear,
  mkInventory, add, count, remove, moveSlot, damageTool, serialize, deserialize, HOTBAR_SLOTS, INV_SLOTS,
  BAG_EXPAND_SLOTS, BAG_MAX_SLOTS,
  raycastVoxel, collidesAtPlayer, rollBlockDrop, rollDrops, MOB_DROPS, Drops,
  RECIPES, canCraft, shapeCost, matchGrid, gridCraft, fillGrid, take, costEntry, FUEL, fuelUnits, smeltOf, B_TNT,
})`, eng);
Object.assign(globalThis, api);
const RealDrops = api.Drops;

/* ---------- 应用层桩(既有装具同款清单; 注释从简, 语义见原装具) ---------- */
globalThis.Drops = {
  spawn(id, n, x, y, z, opts) {
    return RealDrops.spawn(id, n, x, y, z, opts);
  },
  update: (...a) => RealDrops.update(...a),
  render: () => RealDrops.render(),
  onCollect: (cb) => RealDrops.onCollect(cb),
  list: () => RealDrops.list(),
  clear() {
    calls.push(['dropsClear']);
    RealDrops.clear();
  },
};
globalThis.editBlock = (x, y, z, id) => {
  api.setBlockRaw(x, y, z, id);
  calls.push(['edit', x, y, z, id]);
};
/* 世界卫生清扫 seam(镜像 world.js applySweep 装配的窄面: 返回清扫清单数组,
   init 建场闭包 for..of 直迭代——红相空桩误写 () => 0, 迭代即 TypeError, 装具修) */
globalThis.applySweep = () => [];
globalThis.sfx = (k) => calls.push(['sfx', k]);

/* 篝火气流 sim 录制器(require 期捕获, 必须先于壳) */
globalThis.UPDRAFT_SIM = {
  added: [], removed: [], _keys: new Set(),
  add(e) {
    const k = e.x + ',' + e.y + ',' + e.z;
    if (this._keys.has(k)) return;
    this._keys.add(k);
    this.added.push(e);
  },
  remove(x, y, z) {
    if (!this._keys.delete(x + ',' + y + ',' + z)) return;
    this.removed.push([x, y, z]);
  },
  clear() {
    this._keys.clear();
    this.added.length = 0;
    this.removed.length = 0;
  },
};

globalThis.SyncDB = {
  ready: Promise.resolve(),
  slot(key, schema) {
    return require(path.join(ROOT, 'js/save-slot.js')).mkSaveSlot({
      get: (k) => (mem.has(k) ? mem.get(k) : null),
      set: (k, v) => {
        mem.set(k, v);
      },
      remove: (k) => {
        mem.delete(k);
      },
    }, key, schema);
  },
};

/* 场景装填 seam(W4-05 差异③): 可控桩 —— 缺省=清场+真跑建场闭包(与既有装具同款
   行为, L-10 到达链要真切图); loadSceneMs=同步段时长注入(clock 推进, veilArrived
   的 blockMs 测量面); loadSceneThrow=注入抛错(L-14: 异常从 advVeilArrive 内炸出) */
const veilCtl = {loadSceneThrow: null, loadSceneMs: 0};
globalThis.loadScene = (fn) => {
  calls.push(['loadScene']);
  if (veilCtl.loadSceneThrow) throw veilCtl.loadSceneThrow;
  if (veilCtl.loadSceneMs) advance(veilCtl.loadSceneMs);
  api.world.clear();
  if (globalThis.UPDRAFT_SIM) globalThis.UPDRAFT_SIM.clear();
  fn();
};
globalThis.dayTime = 0;
globalThis.dayCycleOn = false;
globalThis.applyDaylight = () => calls.push(['applyDaylight']);
globalThis.setPlayerGlow = (on) => calls.push(['glow', on]);
globalThis.SpeechKit = {speak(s) {
  spoken.push(s);
}, cancel() {}};
globalThis.showToast = (s) => calls.push(['toast', s]);
globalThis.AudioMixer = {setMood(m) {
  calls.push(['mood', m]);
}};
globalThis.setTouchActions = (l) => {
  calls.push(['touchActions', Array.isArray(l) ? l.length : 0]); /* 窄面记账(渐晕链不消费触屏条) */
};
globalThis.aimClick = (b) => calls.push(['aimClick', b]);
globalThis.Input = {refreshMain(icon, label) {
  calls.push(['touchMain', icon, label]);
}};
globalThis.showPage = (id) => calls.push(['showPage', id]);
globalThis.uiPause = () => calls.push(['uiPause']);
globalThis.iconOf = () => '';
globalThis.btnImg = () => '';
globalThis.Avatar = {setItem(id) {
  calls.push(['setItem', id]);
}, swing() {
  calls.push(['swing']);
}, flash() {
  calls.push(['flash']);
}, setWings(mode) {
  calls.push(['setWings', mode]);
}, forceWingsHidden() {
  calls.push(['setWings', 'hidden']);
}, setArmor(worn) {
  calls.push(['setArmor', worn ? 'worn' : '']);
}};

/* fake 怪物库(窄面: 渐晕链不涉战斗, spawn/list/clear 保形即可) */
globalThis.Mobs = {
  spawn(type, x, z) {
    const m = {type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0,
      attackCd: 0, attackT: 0, target: null, nest: -1, hp: 20, maxHp: 20,
      cfg: {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55}};
    calls.push(['mobSpawn', type]);
    return m;
  },
  update() {}, render() {},
  hit(m, dmg) {
    calls.push(['mobHit', m && m.type, dmg]);
    return {hp: m && m.hp, dead: false, freshDead: false};
  },
  onDeath() {},
  clear() {
    calls.push(['mobsClear']);
  },
  remove(m) {
    m.gone = true;
  },
  list() {
    return [];
  },
  steer() {}, move() {}, gait() {}, scaleTo() {}, pulseTint() {}, settle() {},
  setPos() {}, walkDist() {
    return 0;
  },
  debrisColor() {
    return 0x1a2b3c;
  },
};
globalThis.Fx = new Proxy({debrisBurst() {
  calls.push(['debris']);
}}, {get(t, k) {
  if (typeof k === 'symbol' || Object.prototype.hasOwnProperty.call(t, k)) return t[k];
  return (...a) => calls.push(['fx:' + String(k)]);
}});
globalThis.CombatCore = require(path.join(ROOT, 'js/combat-core.js'));
globalThis.CombatKit = require(path.join(ROOT, 'js/combat-kit.js'));
globalThis.pos = {x: 61.5, y: 25, z: 76.5, set() {}};
globalThis.vel = {set() {}};
globalThis.yaw = 0;
globalThis.pitch = 0;
globalThis.onGround = false;
globalThis.flyMode = false;
globalThis.setFly = (v) => {
  globalThis.flyMode = v;
  globalThis.vel.y = 0;
};
globalThis.camera = {fov: 72, updateProjectionMatrix() {
  calls.push(['projMatrix']);
}}; /* world.js PerspectiveCamera 桩(既有装具同款窄面) */

const ModeKit = require(path.join(ROOT, 'js/mode-kit.js'));
globalThis.mkMode = ModeKit.mkMode;
globalThis.mkMainAct = ModeKit.mkMainAct;
globalThis.mkBubbleBar = ModeKit.mkBubbleBar;
globalThis.mkArmorBar = ModeKit.mkArmorBar;
globalThis.mkHungerBar = ModeKit.mkHungerBar; /* T-H05 饥饿条(init 建机消费, 绿方装具补桥) */
globalThis.mkHeartsBar = ModeKit.mkHeartsBar; /* T-H05b 心条(同上, mkArmorBar 同款桥法) */
globalThis.ModeKit = ModeKit;
globalThis.setFluidEditSink = () => {};
globalThis.playerAirS = 15;
ModeKit.spawn = (x, y, z, o) => {
  calls.push(['spawn', x, y, z, o]);
  globalThis.pos.x = x; globalThis.pos.y = y; globalThis.pos.z = z;
  globalThis.yaw = (o && o.yaw) || 0;
};

/* 探险核心族: index.html 装载序同构铺全局(既有装具同款清单) */
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-spawn-core.js')));
/* 真宝箱分档(T-FOR-06, 镜像 index.html 装载行): loot-core 先于 adventure-core,
   loot-registry 后于 adventure-core(modes/adventure.js advBuildScene 同拍
   advLootReset 与 home 建场期 advLootRegister 调用期解析前须在册) */
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-loot-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-loot-registry.js')));
/* T-FOR-09 建场骨架(镜像 index.html 装载行): junction-registry/paths-core 在
   loot-registry 之后, 分区四件在 dims-core 之后——advBuildWorld 新序调用期
   解析六新入口(veil-harness 的 loadScene 走真建场), 缺装即 ReferenceError */
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-junction-registry.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-paths-core.js')));
globalThis.SaveMigration = require(path.join(ROOT, 'js/save-migration-core.js'));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-maps-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-dims-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-underground-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-north-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-south-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/adventure-k-core.js')));
Object.assign(globalThis, require(path.join(ROOT, 'js/paired-block-core.js')));
const CraftCore = require(path.join(ROOT, 'js/craft-core.js'));
Object.assign(globalThis, {SMELT_T: CraftCore.SMELT_T, smeltStep: CraftCore.smeltStep,
  furnaceRefund: CraftCore.furnaceRefund});
globalThis.FurnaceKit = require(path.join(ROOT, 'js/furnace-kit.js'));
globalThis.PlaceKit = require(path.join(ROOT, 'js/place-kit.js'));
globalThis.Backpack = require(path.join(ROOT, 'js/backpack.js'));
globalThis.WorldJournal = require(path.join(ROOT, 'js/world-journal-core.js'));
globalThis.mkWorldJournal = globalThis.WorldJournal.mkWorldJournal;
globalThis.fluidCell = globalThis.WorldJournal.fluidCell;
globalThis.DailyBudget = require(path.join(ROOT, 'js/daily-budget.js'));
globalThis.budgetDateStr = globalThis.DailyBudget.budgetDateStr;
globalThis.CampfireFxCore = null;
try {
  globalThis.CampfireFxCore = require(path.join(ROOT, 'js/campfire-fx-core.js'));
} catch {/* 红相容差(既有装具同款容错) */}

/* 壳最后 require(装载序即依赖; 九缝桥已就位——经典脚本序在 Node 侧的等价物) */
const AdventureMode = require(path.join(ROOT, 'js/modes/adventure.js'));
const A = AdventureMode.adv;

/* ---------- 会话入口(既有装具 freshInit 窄版) ---------- */
const fresh = () => {
  calls.length = 0;
  spoken.length = 0;
  globalThis.camera = {fov: 72, updateProjectionMatrix() {
    calls.push(['projMatrix']);
  }};
  AdventureMode.init();
};

/* ---------- 渐晕态清场(测试间隔离: 冷却烧完+复位会话复位表) ---------- */
const resetVeilState = () => {
  /* idle 推进 ~1s: 烧掉 0.8s 传送冷却(防连触), veil 若悬置也走完 */
  for (let i = 0; i < 70; i++) {
    advance(1000 / 60);
    AdventureMode.update(1000 / 60 / 1000);
  }
};

/* ---------- 南缘越线解锁前置(T8 组5 剧本前置, 红方装具补) ----------
   advEdgeOpenDir('south') = advEdgeBarriersHidden || advEdgeDirUnlocked(解锁派生),
   counts 缺省三向全锁——南缘越线不发令(东向恒开但 to='town' 非剧本断言面)。
   注入点经绿方实测: ADV.quest.counts.unlockedDesert = 1。 */
const unlockSouth = () => {
  const q = A.ADV && A.ADV.quest;
  if (!q || !q.counts) return;
  q.counts.unlockedDesert = 1;
};

module.exports = {now, advance, flushRaf, veilCtl, probe, calls, spoken, seamLog,
  Core, TP, AdventureMode, A, api, elById, pv, fresh, resetVeilState, unlockSouth,
  mem, created,
  get pos() {
    return globalThis.pos;
  }}; /* pos 走 getter: 全局重绑定(装具/壳侧)不产生陈旧引用 */
