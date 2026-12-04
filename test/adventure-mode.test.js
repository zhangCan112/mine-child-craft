'use strict';
/* 探险模式 (js/modes/adventure.js) 单测 — node --test (零依赖)
   运行: node --test test/adventure-mode.test.js
   形态镜像 test/nether-mode.test.js(该文件已随下界模式退役删除; 此处存录其
   测试形态出处): 引擎全局以 fake 注入(replace-don't-layer),
   但体素底座(config/voxel/scene-kit/items-core/inventory-core)用 vm 装真件——
   地形生成(矿带/密度/湖黏土/矿坑界内/重进复现)必须对着真散布函数断言,
   fake SceneKit 会把「确定性」断言变成同义反复。
   只测模式政策: 建场确定性 → 存档往返(edits 重放/背包序列化) → 死亡政策 → 面板开关。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* ---------- 假 DOM(mode-kit 惰性渲染用) — 工厂唯一来源 test/helpers/fake-dom.js
   (conventions §7.2: 测试文件禁自定义元素工厂, 防「第四站点」漏网; 本文件原为
   家族 B 原型副本, T-UI-03/04 教训后收敛) ---------- */
const {mkEl} = require('./helpers/fake-dom.js');
const {assertSinkMirror, sinkFrames} =
    require('./helpers/glide-anchors.js'); /* 滑翔拍板锚对账+缓降窗口派生(fake-dom 同款 helpers 缝) */

const fakeClock = 0;
globalThis.performance = {now: () => fakeClock};
const elCache = {};
const docBody = mkEl();
globalThis.document = {
  createElement: () => mkEl(),
  getElementById: (id) => (elCache[id] = elCache[id] || mkEl()),
  body: docBody,
};

/* ---------- 真引擎件: config + voxel + scene-kit + 四纯核心/库, 共享一个 vm 词法环境 ---------- */
const ROOT = path.join(__dirname, '..'); /* 诊断镜像: .scratch/glider 下放, 多退一级到仓库根 */
/* groundTop 桩: drops 壳段 restY 用(world.js 太重不装) */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/cascade-core.js', 'js/scene-kit.js', 'js/prefab-kit.js', /* 蓝图件库(P0): 建场薄壳调用期解析消费 */
  'js/items-core.js', 'js/equipment-core.js', 'js/item-use-registry.js',
  'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
/* T-SEAM-05 town 系装具 vm 补装(dims-core.test.js 同款惯例): town 维度行 build
   建场六装配件已机械迁入 dims-core(ADR-0011 决策 6b), js/modes/town.js 模式壳
   退场——壳层 advSetDim('town') 到达测试经 :421 的 dims-core require 上全局的
   townBuild(行 build 闭包同文件直引)驱动建场; 模式壳四桩(mkMode/ModeKit/
   loadScene/requestLock)随壳退场(eng 域无消费方), town-map/assembly/interact
   三纯件保留 eng 装载(townBuildSteps/townAssemblyOps 由 townBuild 建场期经
   全局名消费, mkTownTargets 由壳层建机步经全局名消费) */
for (const f of ['js/town-assembly-core.js', 'js/town-map-core.js',
  'js/town-interact-core.js', 'js/town-npc-anchor-core.js']) {/* T-NPC-12 红方装具扩装
    (报备, T-NPC-10 §6.3③ 装具修订先例): 锚点核心=消费机取数器真源, 链序镜像
    index.html(interact-core → anchor-core, conventions.test.js 镇民链同序) */
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
/* T-NPC-13 红方装具扩装(报备, 上行 T-NPC-12 同款先例): 行为层推进者核心入 eng 链
    (镜像 index.html: anchor-core → behavior-core → registry, conventions gate 同序;
    adventure.js 经全局名消费, 故桥接宿主域)。红期容差: 文件缺席或四函数未齐则整段
    跳过(实现落位前装具不炸, 红因归各测试首断言——bridgeIdleFns 同款口径)。 */
if (fs.existsSync(path.join(ROOT, 'js/town-npc-behavior-core.js'))) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/town-npc-behavior-core.js'), 'utf8'),
      eng, {filename: 'js/town-npc-behavior-core.js'});
  if (vm.runInContext('["townPatrolState","townPatrolStep","townPatrolPose",' +
      '"townPatrolLegById"].every((n) => typeof globalThis[n] === "function")', eng)) {
    Object.assign(globalThis, vm.runInContext('({townPatrolState, townPatrolStep,' +
        'townPatrolPose, townPatrolLegById})', eng));
  }
  /* T-NPC-13 c2 红方装具扩装(报备, 上行同款先例): 日程面五函数+两表守卫式桥接——
      红期(日程面未施工)整段跳过, 红因归日程测试首断言; 巡逻桥接零触碰
      (分组独立 every, 不因日程缺席拖垮巡逻桥)。 */
  if (vm.runInContext('["townScheduleState","townScheduleStep","townSchedulePose",' +
      '"townScheduleLegById","townScheduleLegOf"].every((n) => typeof globalThis[n] === "function")', eng)) {
    Object.assign(globalThis, vm.runInContext('({townScheduleState, townScheduleStep,' +
        'townSchedulePose, townScheduleLegById, townScheduleLegOf})', eng));
  }
  if (vm.runInContext('typeof TOWN_NPC_SCHEDULE === "object" &&' +
      ' typeof TOWN_SCHEDULE_PLANS === "object"', eng)) {
    Object.assign(globalThis, vm.runInContext('({TOWN_NPC_SCHEDULE, TOWN_SCHEDULE_PLANS})', eng));
  }
}
Object.assign(globalThis, vm.runInContext(
    '({TOWN_MAP, townBuildSteps, townAssemblyOps, mkTownTargets,' +
    'townTargetOf, TOWN_UI_EVENTS, TOWN_INTERACTS, anchorOf, TOWN_NPC_ANCHORS,' +
    'anchorChanged,' +
    'townProtectedAt: (typeof townProtectedAt === "function" ? townProtectedAt : null)})',
    eng)); /* T-NPC-12
    红方扩提取(报备): 消费机协议面四件——townTargetOf(六键形状冻结函数)/
    TOWN_UI_EVENTS(冻结事件名表)/TOWN_INTERACTS(冻结清单)/anchorOf+TOWN_NPC_ANCHORS
    (取数器+锚点表)。机器只消费不复制(T-SEAM-04 core 零改动守门口径); 提取供
    adventure.js CJS 域全局名解析与 T-NPC-12 红测断言引用; anchorChanged
    (验收补丁)=重发判定谓词铺全局——乙组消费机测试走真谓词单源路径, 不留
    壳层同语义副本的生存缝(判据单份红线); townProtectedAt 桥(T2b 红方装具扩,
    报备): typeof 桥形铺全局供壳层三缝「调用期解析」消费(U4 镇域判据, advEdgeProtectedAt
    同款形态), 判据未落时返 null(红因=挂点/接线断言红), 落地后即真函数 */
const api = vm.runInContext(`({
  getBlock, setBlockRaw, getFluidLv, setFluidLv, worldEvents, hashRand, blockKey, isOpaque, world, worldCells,
  SceneKit, PrefabKit,
  groundTop, lightSkyAt, lightBlockAt,
  BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H, IS_TOUCH, DAYLIGHT, Daylight, FLUID, GLIDE,
  CAMPFIRE, /* 篝火参数块(T-C4 烫伤节拍/伤害口径, config 真件) */
  HUNGER, /* 饥饿参数表(T-H03 接线消费, config 真件; 绿方装具补桥——T-H01 落表后
     本面板漏此键, 装具随装载契约补齐, 断言零改动) */
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
  B_GRASS_TUFT, B_SAPLING, B_TORCH, B_CHEST, B_BED, B_BED_FOOT,
  B_CAMPFIRE: (typeof B_CAMPFIRE !== 'undefined' ? B_CAMPFIRE : null), /* 篝火两态(红测期安全代理, 绿方落 config 行后为真值) */
  B_CAMPFIRE_OUT: (typeof B_CAMPFIRE_OUT !== 'undefined' ? B_CAMPFIRE_OUT : null),
  B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W, B_CACTUS,
  B_WHEAT_0, B_WHEAT_1, B_WHEAT_2,
  B_SNOW, B_SNOWY_GRASS, B_ICE, B_SANDSTONE, B_DEAD_BUSH, B_ORCHID,
  B_SNOWY_LEAVES, /* 覆雪树叶(世界边界 T12: 北带落雪杉冠盖件, 建场经全局名消费) */
  B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN, /* 怪物合成材料件(mob-crafting T1/T2: 召唤材料+南瓜生长点) */
  B_PORTAL, B_PORTAL_DIM, B_OBSIDIAN, B_GLOWSTONE, B_NETHER_BRICK,
  B_NETHERRACK, B_LAVA, /* 下界建场件(T-H03 HUD 测经 advSetDim('nether') 建场消费,
     config 真件; 绿方装具补桥——红期该腿在更早断言即红未达此处, 断言零改动) */
  B_ANCIENT_DEBRIS, /* 远古残骸(装备 T7): advNetherBuild 深层散布同上装具补桥 */
  B_SPAWNER, /* 黑巢巢之心(den-nest: home 行 build 经 advBuildDenNest 消费) */
  B_LOOT_CHEST, /* 战利品宝箱(den-nest §7.5: place-kit 宝箱配对计划经全局名消费) */
  B_LOOT_CHEST_SMALL, /* 低档奖励箱(den-nest §7.5 D18: 小箱 id 认主经全局名消费) */
  B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
  ITEMS, isTool, toolOf, stackMax, mkStack, durOf, breakTime, itemUses,
  EQUIP_SLOTS, mkWorn, wornPut, wornNormalize, armorOf, isArmor,
  armorPoints, toughPoints, armorReduce, kbResist, wornWear, /* 装备战斗件(T6 漏斗经全局名消费) */
  mkInventory, add, count, remove, moveSlot, damageTool, serialize, deserialize, HOTBAR_SLOTS, INV_SLOTS,
  BAG_EXPAND_SLOTS, BAG_MAX_SLOTS,
  raycastVoxel, collidesAtPlayer, rollBlockDrop, rollDrops, MOB_DROPS, Drops,
  RECIPES, canCraft, shapeCost, matchGrid, gridCraft, fillGrid, take, costEntry, FUEL, fuelUnits, smeltOf, B_TNT,
})`, eng);
Object.assign(globalThis, api); /* 模式文件经全局名消费这些真件(经典 script 词法环境) */
/* 掉落物实体库: vm 真件(壳段无 THREE/DOM 不建观感, 实体逻辑照跑), clear 记账以兼容既有断言 */
const RealDrops = api.Drops;
globalThis.Drops = {
  spawn: (...a) => RealDrops.spawn(...a),
  update: (...a) => RealDrops.update(...a),
  render: () => RealDrops.render(),
  onCollect: (cb) => RealDrops.onCollect(cb),
  list: () => RealDrops.list(),
  clear() {
    calls.push(['dropsClear']);
    RealDrops.clear();
  },
};
/* 单块编辑 seam: world.js 太重——真级联核心镜像 world.js 的装配(cascade-core
   在 vm 里加载, policy 用同一 mkPolicy 派生), 碎屑反馈归浏览器; 破坏返回级联
   清单(与真 editBlock 契约一致, 方块级联设计稿 D3) */
const engCascade = vm.runInContext('({core: CascadeCore, policy: CascadeCore.mkPolicy(BLOCKS)})', eng);
globalThis.editBlock = (x, y, z, id) => {
  const old = api.getBlock(x, y, z);
  api.setBlockRaw(x, y, z, id);
  calls.push(['edit', x, y, z, id]);
  return (id === 0 && old !== 0) ?
    engCascade.core.cascadeRemove(api.getBlock, api.setBlockRaw, x, y, z, old, engCascade.policy) : [];
};
/* 世界卫生清扫 seam(P14/D9): 镜像 world.js applySweep 的装配。Node v24 的
   vm context 对热循环不 JIT(实测 77~390× 慢), 全图扫描 ~80 万格不可行 →
   快照桥接: 世界数据拷到 Node realm, 用同一份 cascade-core(require)与
   同一 mkPolicy 派生在 Node 侧跑, 差异格回写走真 setBlockRaw(含 topCache
   失效; 干净世界零回写)。行为保真: 真核心代码+真旗标派生+真数据。 */
const Core = require('../js/cascade-core.js');
const localBlocks = {};
for (const k of Object.keys(api.BLOCKS)) {
  const b = api.BLOCKS[k];
  const nb = {};
  if (b.fell) nb.fell = true;
  if (b.thin != null) nb.thin = b.thin;
  if (b.fall) nb.fall = true;
  if (b.solid === false) nb.solid = false;
  if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
  localBlocks[+k] = nb;
}
const localPolicy = Core.mkPolicy(localBlocks);
globalThis.applySweep = () => {
  const W = api.WORLD_W; const H = api.WORLD_H; const D = api.WORLD_D;
  const snap = new Uint8Array(api.worldCells);
  const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
    0 : snap[(y * D + z) * W + x];
  const write = (x, y, z, id) => {
    snap[(y * D + z) * W + x] = id;
  };
  const removed = Core.cascadeSweep(read, write, localPolicy, W, H, D);
  const orig = api.worldCells;
  for (let i = 0; i < snap.length; i++) {
    if (snap[i] === orig[i]) continue;
    const x = i % W;
    const t = (i - x) / W;
    const z = t % D;
    const y = (t - z) / D;
    api.setBlockRaw(x, y, z, snap[i]);
  }
  return removed;
};
globalThis.sfx = (k) => calls.push(['sfx', k]);

/* 篝火 T-C5 装具扩装(报备): Node 侧气流 sim 录制器——镜像 world.js 装配的
   UPDRAFT_SIM 消费面(add/remove/clear, 键控去重同 updraft-core)。必须在下方
   require adventure.js 之前铺全局: adventure.js 顶层构造 advCampfires 时捕获
   UPDRAFT_SIM(require 期), 后铺不生效(C3 vm 全局装载序同款陷阱) */
globalThis.UPDRAFT_SIM = {
  added: [], removed: [], /* 断言面: 注册载荷/注销坐标逐条记录 */
  _keys: new Set(),
  add(e) {
    const k = e.x + ',' + e.y + ',' + e.z;
    if (this._keys.has(k)) return; /* 键去重(镜像真 sim 注册口径) */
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

/* ---------- 假应用层(调用期解析的全局名) ---------- */
const calls = [];
const spoken = [];
let touchList = null;
const mem = new Map(); /* 存储介质: SyncDB 槽底层(真 mkSaveSlot 包它) */
globalThis.SyncDB = {
  ready: Promise.resolve(),
  slot(key, schema) {
    return require('../js/save-slot.js').mkSaveSlot({
      get: (k)=> (mem.has(k) ? mem.get(k) : null),
      set: (k, v)=> {
        mem.set(k, v);
      },
      remove: (k)=> {
        mem.delete(k);
      },
    }, key, schema);
  },
};
globalThis.loadScene = (fn) => {
  calls.push(['loadScene']);
  api.world.clear();
  if (UPDRAFT_SIM) UPDRAFT_SIM.clear(); /* T-C5 镜像生产 clearWorld(world.js:844): 换场景注销全量——残留注册会掩盖 readd 重注册缺陷 */
  fn();
}; /* 场景装填 seam: 清场+建场(收尾重建归渲染层, 行为断言不需要) */
/* 昼夜 seam(world.js 未装, 昼夜 D1): dayTime/dayCycleOn 是 world.js 顶层
   可写绑定, 模式经全局名读写; applyDaylight 只记账不观感(场景驱动归渲染层);
   setPlayerGlow 是玩家随身光机制缝(昼夜 D7 灯笼消费, 方块 uniform+PointLight
   归 world.js)——同样只记账 */
globalThis.dayTime = 0;
globalThis.dayCycleOn = false;
globalThis.applyDaylight = () => calls.push(['applyDaylight']);
globalThis.setPlayerGlow = (on) => calls.push(['glow', on]);
globalThis.SpeechKit = {speak(s) {
  spoken.push(s);
}, cancel() {}};
globalThis.showToast = (s) => calls.push(['toast', s]);
globalThis.AudioMixer = {setMood(m) {
  calls.push(['mood', m]); /* 场景曲情绪(advSyncMood): 探险按维度/昼夜上报 */
}};
globalThis.setTouchActions = (l) => {
  touchList = l;
};
globalThis.aimClick = (b) => calls.push(['aimClick', b]); /* 智能主动作(mkMainAct)的路由终点 */
globalThis.Input = {refreshMain(icon, label) {
  calls.push(['touchMain', icon, label]);
}}; /* 主动作键观感刷新(2026-10-26 别名收口: 过渡名 refreshTouchMain 已撤,
     adventure 走 Input.refreshMain 正式名; 无 setActions — mkMode 触屏
     声明回落 setTouchActions 走上面的假桩) */
globalThis.showPage = (id) => calls.push(['showPage', id]);
globalThis.uiPause = () => calls.push(['uiPause']);
globalThis.iconOf = () => ''; /* 像素图标工坊未加载: 空串=跳过图标 */
globalThis.btnImg = () => ''; /* 按钮像素图标工坊未加载: 空串=面板 chrome 无图(不炸) */
globalThis.Avatar = {setItem(id) {
  calls.push(['setItem', id]);
}, swing() {
  calls.push(['swing']);
}, flash() {
  calls.push(['flash']);
}, setWings(mode) {/* T-G04 滑翔态意图接口(v1.2 目标态声明 'hidden'|'spread'): 模式层展/收翼迁移点消费 */
  calls.push(['setWings', mode]);
}, forceWingsHidden() {/* GP03 v1.2 对账兜底导出(deecefb): 进场/读档/死亡/切模式强制 hidden
    —— 与 setWings('hidden') 同键记录(观测面统一"翼目标态声明", 装具不钉 API 选型) */
  calls.push(['setWings', 'hidden']);
}, setArmor(worn) {
  calls.push(['setArmor', worn ? EQUIP_SLOTS.map((s) => (worn[s] ? worn[s].id : '')).join(',') : '']);
}};
/* ---------- fake 怪物库/掉落物库(T14 战斗段): 窄面形状对齐真库 ----------
   行为断言全部走调用记录(spawned/hitLog/moveLog), 不伸手进模式内部;
   玩家受击走真实受击状态机(mob-core), 分支结果仍由 nextHit 脚本控制 */
const RealMobCore = require('../js/mob-core.js');
const mobsState = {spawned: [], deathCbs: []};
const dropsState = {spawned: [], cbs: []};
const hitLog = [];
const moveLog = [];
const settleLog = []; /* Mobs.settle 调用记录(帧尾兜底口记账; 2026-11-04 候选②后无断言消费, 保留作布线探针) */
const walkLog = []; /* Mobs.walkDist 调用记录(实走索敌布线断言, 2026-11 穿墙修复) */
let nextWalkDist = 0; /* walkDist 脚本返回值(0=总可达: 现有测试全按旧直线语义绿) */
let listResult = [];
let nextHit = {hp: 10, dead: false, freshDead: false};
const ADV_MOB_CFG = {/* 四怪数值摘自 mob-registry.js MOB_TYPES(巢穴池, 行为断言所需最小集)
   + F4 农场四怪(牧场生成断言所需, passive 旗标照抄表) */
  zombie: {name: '僵尸', hp: 30, dmg: 5, speed: 2.3, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55},
  skeleton: {name: '骷髅', hp: 26, dmg: 6, speed: 2.6, range: 14, cd: 2.6, h: 1.9, ranged: true, hitR: 0.55},
  spider: {name: '蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
  creeper: {name: '苦力怕', hp: 28, dmg: 33, speed: 3.1, range: 2.0, cd: 9, h: 1.7, hitR: 0.5},
  cow: {name: '牛', hp: 15, dmg: 0, speed: 1.4, range: 0, cd: 0, h: 1.3, hitR: 0.7, passive: true},
  pig: {name: '猪', hp: 15, dmg: 0, speed: 1.3, range: 0, cd: 0, h: 0.9, hitR: 0.6, passive: true},
  sheep: {name: '羊', hp: 12, dmg: 0, speed: 1.2, range: 0, cd: 0, h: 1.2, hitR: 0.65, passive: true},
  chicken: {name: '鸡', hp: 6, dmg: 0, speed: 1.5, range: 0, cd: 0, h: 0.7, hitR: 0.35, passive: true},
  golem: {name: '铁傀儡', hp: 110, dmg: 15, speed: 2.0, range: 3.0, cd: 1.6, h: 2.8, hitR: 1.0},
  /* golem 行摘 mob-registry.js MOB_TYPES.golem(mob-crafting T5) */
};
globalThis.Mobs = {
  spawn(type, x, z, opts) {
    const cfg = ADV_MOB_CFG[type] || {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55};
    const m = {type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0, attackCd: 0, attackT: 0,
      target: null, nest: -1, cfg,
      hp: cfg.hp, maxHp: cfg.hp, /* 生命族字段照抄真库 spawn(mobs.js L209): 召唤入桶
          hp:m.hp 与重召 min(g.hp, maxHp) 都消费它, fake 缺字段会 NaN 化 */
    };
    mobsState.spawned.push(m);
    return m;
  },
  update() {}, render() {},
  hit(m, dmg, kdx, kdz, kpow) {
    hitLog.push({m, dmg, kdx, kdz, kpow});
    if (m.pos === globalThis.pos) RealMobCore.hitState(m, dmg); /* 玩家实体走真实受击(血量断言有据) */
    /* T-C4 评审 SPEC-1: 对齐真库 mobs.js freshDead 触链行为(:507-510) —
       烫死与战斗死同走触链, 掉落掷骰归消费方; sfx('death') 产品音装具不模拟 */
    if (nextHit.freshDead) for (const cb of mobsState.deathCbs) cb(m);
    return nextHit;
  },
  onDeath(cb) {
    mobsState.deathCbs.push(cb);
  },
  clear() {
    calls.push(['mobsClear']);
    mobsState.spawned.length = 0;
    mobsState.deathCbs.length = 0;
  },
  remove(m) {/* 镜像真库: 置 gone 交下帧回收(昼夜 D5 黎明清场消费) */
    m.gone = true;
  },
  list() {
    return listResult;
  },
  remove(m) {/* 昼夜 D6: 夜怪温和清场消费(真库口径=立即移除; fake 标 gone 记账) */
    m.gone = true;
    calls.push(['mobsRemove', m]);
  },
  steer(m, y) {
    m.yaw = y;
  },
  move(m, dx, dz) {
    moveLog.push({m, dx, dz});
    m.pos.x += dx;
    m.pos.z += dz;
  },
  gait() {},
  scaleTo(m, s) {/* 体型(引信膨胀/傀儡诞生拼装缩放, 镜像真库 mobs.js scaleTo) */
    m.drawScale = s;
  },
  pulseTint(m, r, g, b) {/* 帧内瞬时着色(镜像真库意图 API) */
    m.tr = r; m.tg = g; m.tb = b;
  },
  settle(m) {/* 无位移收敛兜底口(2026-11-04 候选②起贴地随引擎 move/setPos 内部序,
      模式帧尾只剩兜底调用): 窄面桩只记账不动 Y —— y 相关断言(引信门 |Δy|<2.5 /
      攻击门 |Δy|<3)不漂移 */
    settleLog.push(m);
  },
  setPos(m, x, z) {/* 栏内钳制落位(2026-11-04 候选②起 herd 钳制走此意图出口):
      窄面桩真写坐标(与真库同效, 钳回立即可见) */
    m.pos.x = x;
    m.pos.z = z;
  },
  walkDist(x0, z0, y0, x1, z1, budget) {/* 实走距离(2026-11 穿墙票起索敌走此口):
      窄面桩只记账返脚本值 nextWalkDist(真 BFS 行为面在 mobs.test.js) */
    walkLog.push({x0, z0, y0, x1, z1, budget});
    return nextWalkDist;
  },
  debrisColor() {
    return 0x1a2b3c;
  },
};
/* Drops 并线(T12×T14): 代理 vm 真件(T12 挖掘掉落/真空拾取链可真跑),
   同时记账 spawn/收集回调(T14 行为断言走调用记录); opts 随参透传(丢弃件
   stillT/holdFar/thrown/life/dur, 2026-10) */
globalThis.Drops = {
  spawn(id, n, x, y, z, opts) {
    dropsState.spawned.push({id, n, x, y, z, opts});
    return RealDrops.spawn(id, n, x, y, z, opts);
  },
  update: (...a) => RealDrops.update(...a),
  render: () => RealDrops.render(),
  onCollect(cb) {
    dropsState.cbs.push(cb);
    RealDrops.onCollect(cb);
  },
  list: () => RealDrops.list(),
  clear() {
    calls.push(['dropsClear']);
    dropsState.spawned.length = 0;
    dropsState.cbs.length = 0;
    RealDrops.clear();
  },
};
globalThis.sfx = (n) => {
  calls.push(['sfx', n]);
};
globalThis.Fx = new Proxy({debrisBurst() {
  calls.push(['debris']);
}, kick() {
  calls.push(['kick']);
}, boom() {
  calls.push(['boom']);
}, arc() {
  calls.push(['arc']);
}, pop() {
  calls.push(['pop']);
}}, {get(t, k) {
  /* T-C9 红方装具演进: 未知入口容忍记录(篝火特效走 Fx 句柄制新入口, 入口命名=
     实现自由度[UI 定稿 §5.1]——桩不绑名, 未知键落 calls 供禁用面扫描) */
  if (typeof k === 'symbol' || Object.prototype.hasOwnProperty.call(t, k)) return t[k];
  return (...a) => calls.push(['fx:' + String(k)]);
}}); /* T13 爆炸组合/引信火花观感走调用记录; T15 仪式冲击波/烟花再加 pop */
globalThis.CombatCore = require('../js/combat-core.js'); /* 战斗核心: 真模块(弹道/盒判定是纯函数) */
globalThis.CombatKit = require('../js/combat-kit.js'); /* 玩家战斗壳: 真模块(C6-T3) */
globalThis.pos = {x: 61.5, y: 25, z: 76.5, set() {}};
globalThis.vel = {set() {}};
globalThis.yaw = 0;
globalThis.pitch = 0;
globalThis.onGround = false;
globalThis.flyMode = false;
globalThis.setFly = (v)=> {
  globalThis.flyMode = v;
  globalThis.vel.y = 0;
}; /* 镜像 voxel.js setFly: 模式经意图入口写飞行态 */
/* ---------- T-H03 装具: voxel 缝两镜像桩(红方报备, 票面要求 9) ----------
   setSprintPolicy/takePlayerMeters 是 voxel.js 引擎缝(T-H02), 模式层经全局名消费
   ——上方 setFly 镜像桩同款纪律(自铺玩家状态桩, docs/player-state-seam-design.md):
   Node 侧物理不跑, 米表走脚本值, 桩按「读即清」引擎契约镜像(T-H02 红测 #9 钉死)。
   hungerSeam 是断言面: 门控装配/摘缝测试直读 policy 注册态。 */
const hungerSeam = {policy: null, meters: {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0}};
globalThis.setSprintPolicy = (fn) => {
  hungerSeam.policy = fn || null; /* 模式层唯一写面(置 null 复位恒许) */
};
globalThis.takePlayerMeters = () => {
  const r = {sprintM: hungerSeam.meters.sprintM, swimM: hungerSeam.meters.swimM,
    jumps: hungerSeam.meters.jumps, sprintJumps: hungerSeam.meters.sprintJumps};
  hungerSeam.meters = {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0}; /* 读即清 */
  return r;
};

const ModeKit = require('../js/mode-kit.js');
globalThis.mkMode = ModeKit.mkMode;
globalThis.mkMainAct = ModeKit.mkMainAct; /* 智能主动作分派(手持感知): touch 列表顶层即消费 */
globalThis.mkBubbleBar = ModeKit.mkBubbleBar; /* 溺气泡条(liquid D10): 真件, 假 DOM 惰性渲染 */
globalThis.mkArmorBar = ModeKit.mkArmorBar; /* 装备条(装备 T5): 真件, 假 DOM 惰性渲染 */
globalThis.mkHungerBar = ModeKit.mkHungerBar; /* 饥饿条(T-H05): 真件, 假 DOM 惰性渲染 */
globalThis.mkHeartsBar = ModeKit.mkHeartsBar; /* 心条(T-H05b): 真件, 假 DOM 惰性渲染(红期缺席=断言红; 绿方落 mode-kit 自动接通) */
globalThis.ModeKit = ModeKit;
globalThis.setFluidEditSink = () => {}; /* 流体账本缝(liquid D8): world.js 太重——空桩(账本入档断言不涉流体) */
globalThis.playerAirS = 15; /* 溺气余秒(liquid D9): voxel 真件在 vm, 物理不在 Node 跑——恒满气(气泡条藏) */
ModeKit.spawn = (x, y, z, o) => {
  calls.push(['spawn', x, y, z, o]);
  /* 镜像真 kitSpawn 写 pos/yaw: 位置+血量入档链(死亡·回家即时落盘)依赖
     spawn 后全局 pos 已是重生态; 出生点恰等于假 pos 初值, 既有断言不受扰 */
  globalThis.pos.x = x; globalThis.pos.y = y; globalThis.pos.z = z;
  globalThis.yaw = (o && o.yaw) || 0;
}; /* 出生点记账 + 位置/朝向写回(其余玩家状态不真写) */

/* 探险核心(S1 纯函数段迁 js/adventure-core.js) + 背包壳(S6, ADR 0002
   inventory_save 唯一持有): 浏览器按 index.html 加载序在壳之前, Node 侧
   显式铺到全局再 require 壳——壳顶层即消费这些全局名 */
/* 刷怪核心(候选 2, index.html 加载序在 adventure-core 之前): 壳层 advSpawnNest 与
   advNestStep/advNightStepPool 薄壳经全局名消费 advRingSpot 等三件 */
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
/* 真宝箱分档(T-FOR-06, 镜像 index.html 装载行): loot-core 先于 adventure-core,
   loot-registry 后于 adventure-core(home 建场期 advLootRegister 消费) */
Object.assign(globalThis, require('../js/adventure-loot-core.js'));
const AdventureCore = require('../js/adventure-core.js');
Object.assign(globalThis, AdventureCore);
Object.assign(globalThis, require('../js/adventure-loot-registry.js'));
/* T-FOR-09 建场骨架(镜像 index.html 装载行): junction-registry/paths-core 在
   loot-registry 之后; 分区四件在 dims-core 之后——loadScene seam 执行真建场
   fn(=advBuildWorld), 新序调用期解析六新入口须在全局 */
Object.assign(globalThis, require('../js/adventure-junction-registry.js'));
Object.assign(globalThis, require('../js/adventure-paths-core.js'));
/* 存档迁移核心(T-W3 W3-03 装具扩装, index.html 加载序同构: world-journal-core
   之后、壳之前): 壳层 advWorldSlot schema encode/decode 调用期消费 SaveMigration
   ——铺容器名(壳要消费的裸名是容器, mkWorldJournal 先例同辙) */
globalThis.SaveMigration = require('../js/save-migration-core.js');
/* 冒险地图核心(T4, index.html 加载序同构: adventure-core → maps-core → 壳):
    壳层 advSetMap/init 经全局名消费 ADV_MAPS/advMapArrive */
Object.assign(globalThis, require('../js/adventure-maps-core.js'));
/* 维度规格核心(adventure-core → maps-core → dims-core → 壳, index.html 加载序同构):
    壳层 advSetDim/HUD/advSyncMood/ADV_SCENE_KEYS 经全局名读表 ADV_DIMS/advDimRow */
Object.assign(globalThis, require('../js/adventure-dims-core.js'));
/* T-FOR-09 分区四件(index.html 相对序: dims-core 之后): advBuildWorld 新序
   调用期解析须在全局(loadScene seam 同上注) */
Object.assign(globalThis, require('../js/adventure-underground-core.js'));
Object.assign(globalThis, require('../js/adventure-north-core.js'));
Object.assign(globalThis, require('../js/adventure-south-core.js'));
Object.assign(globalThis, require('../js/adventure-k-core.js'));
/* 配对方块行注册表(2026-11-04 候选①, 加载序 dims-core 之后同 index.html):
    place-kit/TNT 链经全局名消费 advPairedBlockRows */
Object.assign(globalThis, require('../js/paired-block-core.js'));
/* 难度核心(T-FOR-08 红方装具扩装, 报备): 位序只需先于壳装载(当前零功能影响:
    adventure-core 不消费难度全局, 半径传参设计); index.html 参考序
    spawn-core → difficulty-core → adventure-core。壳层死亡落点判据经全局名消费
    ADV_HOME_SAFE_R(D 稿 DR-HOME-R 随总纲取值, 单一权威在 difficulty-core) */
Object.assign(globalThis, require('../js/adventure-difficulty-core.js'));
/* 烧炼三件(SMELT_T/smeltStep/furnaceRefund)已迁 craft-core(2026-10 归属错位修复):
   Node 侧 require 真模块铺到全局, 浏览器侧 index.html 里 craft-core 先于本批加载同构 */
const CraftCore = require('../js/craft-core.js');
Object.assign(globalThis, {SMELT_T: CraftCore.SMELT_T, smeltStep: CraftCore.smeltStep,
  furnaceRefund: CraftCore.furnaceRefund});
globalThis.FurnaceKit = require('../js/furnace-kit.js'); /* 熔炉装配 kit(T4): 壳顶层即构造 station */
globalThis.PlaceKit = require('../js/place-kit.js'); /* 放置链 kit(§8): 壳顶层即构造 editor */
globalThis.Backpack = require('../js/backpack.js');
/* 世界改动日志(index.html 加载序在模式之前; Node 侧显式铺全局同构):
   真模块直测在 test/world-journal-core.test.js, 这里只供壳经全局名消费 */
globalThis.WorldJournal = require('../js/world-journal-core.js');
globalThis.mkWorldJournal = WorldJournal.mkWorldJournal;
globalThis.fluidCell = WorldJournal.fluidCell;
globalThis.DailyBudget = require('../js/daily-budget.js'); /* 每日预算(零 DOM, Node 直载):
  budgetDateStr 经全局名被 advOreMined/繁育账消费——挖掘起点记账(2026-11-08 补)活了
  之前 mined sink 从未触发, 这条全局缺失被掩盖(T15 钻石测试现形) */
globalThis.budgetDateStr = DailyBudget.budgetDateStr;
globalThis.CampCore = require('../js/camp-core.js'); /* 篝火营地核心(T-FOR-11 裁决修测 M
  补桥): advOreRegenTick 经全局名消费 CampCore.dayIndex(跨天序数), 装具缺桥时
  advTodayOrd 走 NaN 保守早退——矿位回填不可达, E-10 基线测无从驱动(壳注释明示
  「精简装载环境无法判今日→保守不回填」); 浏览器装载链 CampCore 在壳之前 */
/* 篝火特效核心(T-C9 红方装具铺装, CampfireKit 同款惯例): 壳顶层即构造 fx 管理器,
   Node 侧先铺全局再 require 壳(绿方三域解析 cfKitResolve 同款); 红测期文件缺位=
   容错 null(绿方 typeof 守卫兜底, 各测试自断言在册红) */
globalThis.CampfireFxCore = null;
try {
  globalThis.CampfireFxCore = require('../js/campfire-fx-core.js');
} catch {
  globalThis.CampfireFxCore = null;
}

globalThis.HungerCore = require('../js/hunger-core.js'); /* 饥饿核心(T-H01, index.html :402
    加载序在壳之前——Node 侧同构铺全局; 绿方装具补装, 断言零改动) */

const AdventureMode = require('../js/modes/adventure.js');
const A = AdventureMode.adv; /* 内部挂点(键计数以 adventure.js 尾部清单为准——
    mob-crafting T5/T6 起含 advGolemsAll/advGolemTick/advTryRepairGolem/
    advSweepNightMobs); adventure-core 的常量表与纯函数经上方
    Object.assign(globalThis, AdventureCore) 直调, 不再经挂点转发 */

/* ---------- 世界快照与统计助手(对真 worldCells 断言) ---------- */
const W = api.WORLD_W;
const D = api.WORLD_D;
const H = api.WORLD_H;
const cell = (x, y, z) => api.worldCells[(y * D + z) * W + x];
function countId(id, pred) {
  let n = 0;
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (cell(x, y, z) === id && (!pred || pred(x, y, z))) n++;
      }
    }
  }
  return n;
}
/* T-FOR-15 G8 红方裁决修测(2026-12-01): 路标石主题顶矿石(K 稿 G.2: 煤 36 /
   铁 37 顶指向矿坑)是场景件非矿, 顶层块越深度带是设计——按石列豁免
   (160² 档带排除门拦下的列空转无害; 金/钻无主题顶不涉)。 */
const SIGN_ORE_COLS = {};
/* 〔T-FOR-14 修测批二 2026-12-01〕+1 列 (101,55): 煤坑底路标石顶=煤矿石
   (K 稿 B.6, y23 越煤带是设计, 场景件非矿, G8 豁免惯例) */
SIGN_ORE_COLS[api.B_COAL_ORE] = [[63, 15], [110, 77], [101, 55]];
SIGN_ORE_COLS[api.B_IRON_ORE] = [[34, 46], [27, 66], [15, 48]];
function bandOk(id, yLo, yHi) {
  const oM = globalThis.ADV_O || {x: 0, z: 0};
  const skip = new Set((SIGN_ORE_COLS[id] || []).map(([cx, cz]) => (cx + oM.x) + ',' + (cz + oM.z)));
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (cell(x, y, z) === id && (y < yLo || y > yHi) && !skip.has(x + ',' + z)) return false;
      }
    }
  }
  return true;
}
/* 树干列: 自表面起 4 连续原木(树高 4~6; 小屋角柱只到 y27, 不误计; T5 起树随
   圈层丘体扎根, 干基 y 随高度场 21~28 浮动, 逐列扫窗) */
function treeTrunks(skip) {
  let n = 0;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      if (skip && skip(x, z)) continue;
      for (let y = 21; y <= 28; y++) {
        if (cell(x, y, z) === 5 && cell(x, y + 1, z) === 5 && cell(x, y + 2, z) === 5 && cell(x, y + 3, z) === 5) {
          n++;
          break;
        }
      }
    }
  }
  return n;
}
const inCircle = (x, z, c, r) => Math.hypot(x - c.cx, z - c.cz) <= r;
const inRect = (x, z, x1, z1, x2, z2) => x >= x1 && x <= x2 && z >= z1 && z <= z2;

function glideCamStub() {/* world.js:51 PerspectiveCamera(72) 桩(T-G04 相机面): fov 基值 72
   + updateProjectionMatrix 记账(「fov 变更帧必更新投影」断言用); freshInit 每测重置——
   老段 aimDownAt/clearAim 会运行时覆盖/删除 globalThis.camera, 全量跑序下 T-G04 段
   基值被污染(定向跑不显), 故在公共入口统一复位 */
  return {fov: 72, updateProjectionMatrix() {
    calls.push(['projMatrix']);
  }};
}

function glideHygiene() {/* 滑翔态卫生复位(相机桩同款「公共入口统一复位」先例):
   尾块桥接(见 :5767 globalThis.isGliding = G.isGliding)铺后不撤, 老段测试若收尾
   残留滑翔态(T-G04 死亡重生: cleanup 卸装备后零物理帧, eng 域 gliding 收不掉),
   模式层 advGlideOn() 经桥接读到 true, 后续挖掘类测试蓄力被误判不起(全量跑序
   红而定向跑绿)。浏览器主循环下残留在卸装备后下一物理帧即收(voxel.js 滑翔中
   卸翼路径) — 此处代跑同款一帧: 强卸装备恰一帧再还原装备位; 无残留零开销
   (不跑帧), 有残留只动 eng 物理绑定态(pos/vel 单帧位移对断言面不可观测) */
  if (!G.gliding) return;
  const keep = G.gliderEquipped;
  G.setGliderEquipped(false);
  G.physics(GDT);
  G.setGliderEquipped(keep);
}

function freshInit() {
  calls.length = 0;
  spoken.length = 0;
  hitLog.length = 0;
  moveLog.length = 0;
  settleLog.length = 0;
  walkLog.length = 0;
  nextWalkDist = 0;
  listResult = [];
  nextHit = {hp: 10, dead: false, freshDead: false};
  globalThis.camera = glideCamStub(); /* 相机桩复位(防老段运行时污染, 见上注) */
  AdventureMode.init();
  glideHygiene(); /* 滑翔态复位(防老段残留直通桥接件, 见 glideHygiene 注) */
}

/* 造一只战斗用怪(形状=模式 AI 消费的最小集; cfg 摘 MOB_TYPES, extra 覆盖测试剧本) */
function mkAdvMob(type, x, y, z, extra) {
  return Object.assign({type, pos: {x, y, z}, dead: false, gone: false, yaw: 0,
    attackCd: 0, attackT: 0, target: null, nest: 0,
    cfg: ADV_MOB_CFG[type] || {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55}}, extra || {});
}

/* ============ 测试 ============ */

test('探险模式: 注册表行在场(gated 共享儿童时限 + 派生脚本路径) + main.js MODES 接线', () => {
  const ModeRegistry = require('../js/mode-registry.js');
  const row = ModeRegistry.all.find((m) => m.id === 'adventure');
  assert.ok(row, 'mode-registry.js 有 adventure 行');
  assert.strictEqual(row.gated, true, '计入儿童时限(共享 play 预算, 不新增账本)');
  assert.match(row.name, /\S/, '有面向家长的显示名');
  assert.strictEqual(ModeRegistry.scriptSrc(row), 'js/modes/adventure.js');
  assert.ok(ModeRegistry.playModeIds().includes('adventure'), '在儿童时限成员清单里');
  const mainSrc = fs.readFileSync(path.join(ROOT, 'js', 'main.js'), 'utf8');
  assert.ok(/adventure:\s*AdventureMode/.test(mainSrc), 'main.js MODES 表已接线');
  assert.strictEqual(AdventureMode.id, 'adventure', '模式对象 id');
});

test('探险模式: init 建场 — 草原地层/出生小屋/出生点/快捷栏 9 槽镜像背包', () => {
  freshInit();
  /* 地层随圈层高度场(T5): 表面=24+advHeightAt 处草 / 下 4 层泥 / 再下石头到 y0;
     (40,110) 在深险圈——采样列的表面高度按高度场取, 层序随之
     (〔边界原型·T2~T5〕原 (10,10) 已落进北/西带改写区, 采样列换到四带之外) */
  const sy = A.ADV.ground + AdventureMode.adv.heightAt(40, 110);
  assert.strictEqual(cell(40, sy, 40), 1, '(40,110) 表面草皮贴高度场 y' + sy);
  assert.strictEqual(cell(40, sy - 1, 40), 2, '表面下泥土(上层)');
  assert.strictEqual(cell(40, sy - 4, 40), 2, '泥土第 4 层');
  assert.strictEqual(cell(40, sy - 5, 40), 3, '泥层下石头');
  assert.strictEqual(cell(40, 0, 40), 3, '直到 y0 都是石头');
  /* 出生小屋: 原木角柱 + 木板墙/地板/顶 + 北门洞; 工作台/熔炉不送(任务链要有仪式感) */
  const hut = A.ADV.hut;
  assert.strictEqual(cell(hut.x1, 25, hut.z1), 5, '角柱是原木');
  assert.ok(countId(6, (x, y, z)=>y === 28 && inRect(x, z, hut.x1, hut.z1, hut.x2, hut.z2)) >= 40,
      '木板屋顶盖满小屋');
  assert.strictEqual(cell(61, 25, hut.z1), 0, '北墙正中是门洞');
  assert.strictEqual(countId(46, (x, y, z)=>inRect(x, z, hut.x1 - 1, hut.z1 - 1, hut.x2 + 1, hut.z2 + 1)), 0,
      '不送工作台(B_CRAFT)');
  assert.strictEqual(countId(47, (x, y, z)=>inRect(x, z, hut.x1 - 1, hut.z1 - 1, hut.x2 + 1, hut.z2 + 1)), 0,
      '不送熔炉(B_FURNACE)');
  /* 出生: 小屋门口, 步行(不飞行) */
  const sp = calls.find((c) => c[0] === 'spawn');
  assert.ok(sp, '玩家出生');
  assert.strictEqual(sp[2], A.ADV.ground + 1, '站在草地上');
  assert.ok(Math.abs(sp[1] - (hut.x1 + hut.x2 + 1) / 2) <= 1, '出生在门洞正前方(x 对齐门口)');
  assert.ok(sp[3] < hut.z1 - 0.5 && sp[3] > hut.z1 - 3.5, '出生在门北侧几步(面朝旷野背对小屋)');
  assert.strictEqual(globalThis.flyMode, false, '步行(不飞行)');
  /* 快捷栏: 9 个 item 型槽(镜像背包槽 0~8), 数字键/滚轮/点选走 mkHotbar */
  assert.strictEqual(AdventureMode.hotbar.items.length, api.HOTBAR_SLOTS, '快捷栏 9 槽');
  assert.ok(Array.isArray(touchList) && touchList.length >= 1, '声明了触屏按钮');
  assert.ok(!touchList.some((b) => b.hold === 'Space' || b.hold === 'ShiftLeft'),
      '跳跃/下降已收归引擎常驻键(直接触控改造), 模式列表不再自带');
  assert.ok(spoken.some((s) => String(s).indexOf('探险') >= 0 || String(s).indexOf('欢迎') >= 0), '进场欢迎语音');
});

test('智能主动作(手持感知, 2026-10-24): 拿放置物→aimClick(2)+返 false 不连发; 工具/食物/空手→aimClick(0); 图标随手持刷新', () => {
  freshInit();
  const inv = A.advGetInv();
  const main = touchList[0];
  assert.strictEqual(typeof main.holdAct, 'function', '主动作键 holdAct 在位');
  /* 木板: 放置型(ITEMS.block=6) → 放置一次, 不进连发(holdAct 返 false = 放置分支的行为面) */
  inv.slots[0] = {id: 'planks', n: 4};
  AdventureMode.hotbar.select(0); /* 选中槽 0(advHeldChanged → 图标同步) */
  assert.strictEqual(main.holdAct(), false, '手持木板判定可放置(返 false → input.js 跳过 onHold 连发)');
  assert.ok(calls.some((c) => c[0] === 'aimClick' && c[1] === 2), '路由 aimClick(2) 放置/使用链');
  assert.ok(calls.some((c) => c[0] === 'touchMain' && c[1] === 'brick'), '图标切到砖块(放置态)');
  calls.length = 0;
  /* 木镐: 工具(非放置) → 挖/打起步, 进连发 */
  inv.slots[0] = {id: 'pick_wood', n: 1, dur: 120};
  assert.notStrictEqual(main.holdAct(), false, '挖打分支返回非 false → 进 onHold 连发');
  assert.ok(calls.some((c) => c[0] === 'aimClick' && c[1] === 0), '路由 aimClick(0) 挖/打链');
  /* 食物与空手: 0 分支(吃路径在 onMouse(0) 内建, 不回归) */
  inv.slots[0] = {id: 'apple', n: 1};
  assert.notStrictEqual(main.holdAct(), false, '食物非放置物(0 分支)');
  inv.slots[0] = null;
  assert.notStrictEqual(main.holdAct(), false, '空手非放置物(0 分支)');
  /* 背包变动(拾取入包)走 advSyncHotbar 的图标同步路径(放置态重申) */
  calls.length = 0;
  inv.slots[0] = {id: 'planks', n: 1};
  dropsState.cbs[0]('planks', 1); /* 收集回调: add 入包 → advSyncHotbar → 图标刷新 */
  assert.ok(calls.some((c) => c[0] === 'touchMain' && c[1] === 'brick'), '拾取入包同步放置态图标');
});

test('探险模式: 湖 — 水面 + 沙底 + 湖底黏土层(红砖链源头) 2~3 格厚', () => {
  freshInit();
  const lake = A.ADV.lake;
  const water = countId(api.B_WATER, (x, y, z)=>y === 24 && inCircle(x, z, lake, lake.r));
  assert.ok(water >= 60, '湖心有水(可趟水): ' + water + ' 格');
  assert.ok(countId(8, (x, y, z)=>y >= 23 && inCircle(x, z, lake, lake.r)) >= 60, '沙质湖底/湖岸');
  const clay = countId(api.B_CLAY, (x, y, z)=>inCircle(x, z, lake, lake.r));
  assert.ok(clay >= 150, '湖底黏土层足够厚实(每水柱 2~3 格): ' + clay + ' 格');
  assert.ok(countId(api.B_CLAY, (x, y, z)=>!inCircle(x, z, lake, lake.r + 1)) === 0, '黏土只在湖底生成');
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (cell(x, y, z) === api.B_CLAY && (y < 19 || y > 23)) assert.fail('黏土浅层越界: ' + x + ',' + y + ',' + z);
      }
    }
  }
});

test('探险模式: 四矿物深度带 + 矿簇密度序(常见→稀有) — 全图矿不越带', () => {
  freshInit();
  assert.ok(bandOk(api.B_COAL_ORE, 12, 20), '煤矿只在 y12~20');
  assert.ok(bandOk(api.B_IRON_ORE, 6, 16), '铁矿只在 y6~16');
  assert.ok(bandOk(api.B_GOLD_ORE, 2, 10), '金矿只在 y2~10');
  assert.ok(bandOk(api.B_DIAMOND_ORE, 0, 5), '钻石矿只在 y0~5');
  const coal = countId(api.B_COAL_ORE);
  const iron = countId(api.B_IRON_ORE);
  const gold = countId(api.B_GOLD_ORE);
  const dia = countId(api.B_DIAMOND_ORE);
  assert.ok(coal > iron && iron > gold && gold > dia, '相对丰度递减(煤>铁>金>钻): ' + coal + '/' + iron + '/' + gold + '/' + dia);
  /* 密度参数(p/列)未动, 2026-10-27 世界扩容 128→160 面积 ×1.56 → 区间同比上调 */
  assert.ok(coal >= 470 && coal <= 2500, '煤矿常见: ' + coal);
  assert.ok(iron >= 190 && iron <= 1875, '铁矿中等: ' + iron +
      '(2026-10-23 矿坑改每级 1 格台阶, 铁坑 r7→9 加深后坑壁教学裸露 +~200, 上限随校)');
  assert.ok(gold >= 47 && gold <= 545, '金矿偏少: ' + gold);
  assert.ok(dia >= 10 && dia <= 250, '钻石稀有但任务链(3 颗)挖得到: ' + dia);
});

test('探险模式: 2 个露天矿坑 — 阶梯漏斗坑挖到地表以下, 坑壁裸露煤/铁矿(可见性教学)', () => {
  freshInit();
  const pits = A.ADV.pits;
  assert.strictEqual(pits.length, 2, '两个露天矿坑');
  pits.forEach((p, i) => {
    assert.ok(p.cx - p.r >= 0 && p.cx + p.r < W && p.cz - p.r >= 0 && p.cz + p.r < D,
        '矿坑 ' + i + ' 坐标在界内');
    assert.strictEqual(cell(p.cx, 22, p.cz), 0, '矿坑 ' + i + ' 中心被挖开(漏斗见底)');
    assert.ok(p.floor < 20, '矿坑 ' + i + ' 挖进石头层');
  });
  /* 坑壁裸露矿: 煤坑里能看见煤, 铁坑里能看见铁 */
  const coalPit = pits[0];
  const ironPit = pits[1];
  assert.ok(countId(api.B_COAL_ORE, (x, y, z)=>inCircle(x, z, coalPit, coalPit.r + 1)) >= 8,
      '煤坑壁裸露煤矿');
  assert.ok(countId(api.B_IRON_ORE, (x, y, z)=>inCircle(x, z, ironPit, ironPit.r + 1)) >= 8,
      '铁坑壁裸露铁矿');
});

test('探险模式: 山洞隧道通 y<10 深处, 沿途裸露铁/金/钻石矿(不用猜地下有矿)', () => {
  freshInit();
  const cave = A.ADV.cave;
  /* T5 起隧道向南(zStart 北端洞口 < zEnd 穴室), 扫描窗方向无关取 min/max */
  const zLo = Math.min(cave.zStart, cave.zEnd) - 3;
  const zHi = Math.max(cave.zStart, cave.zEnd) + 3;
  /* 隧道最深处: 台阶逐级向下, 存在 y<10 的洞内空间 */
  let deepAir = 0;
  for (let y = 1; y < 10; y++) {
    for (let z = zLo; z <= zHi; z++) {
      for (let x = cave.x1 - 3; x <= cave.x2 + 3; x++) {
        if (x >= 0 && z >= 0 && cell(x, y, z) === 0) deepAir++;
      }
    }
  }
  assert.ok(deepAir >= 20, '山洞挖到 y<10 深处: ' + deepAir + ' 格空间');
  const nearCave = (x, y, z)=>x >= cave.x1 - 3 && x <= cave.x2 + 3 && z >= zLo && z <= zHi;
  assert.ok(countId(api.B_IRON_ORE, (x, y, z)=>nearCave(x, y, z) && y >= 6 && y <= 16) >= 4, '沿途铁矿带');
  assert.ok(countId(api.B_GOLD_ORE, (x, y, z)=>nearCave(x, y, z) && y >= 2 && y <= 10) >= 2, '沿途金矿带');
  assert.ok(countId(api.B_DIAMOND_ORE, (x, y, z)=>nearCave(x, y, z) && y <= 5) >= 2, '深处钻石矿(含穴室保底)');
});

test('探险模式: 4 个怪物巢穴 — 土丘洞穴地形就位 + init 每巢按锚位档限量首刷(2~3/3~4)(T14)', () => {
  const realRandom = Math.random;
  Math.random = () => 0.999; /* 掷骰钉死: 存量取档上界(D0=3/D1=4)——上界执法可观测且
      确定性(真随机跨 D1 值域会 flaky, 见 :1063 同族); 用后还原(本文件 :9195 桩先例) */
  try {
    freshInit();
    const nests = A.ADV.nests;
    /* T-FOR-12 乙类适配(2026-12-01): 4→7, 尾三行矿场守卫行(custom 自理腔体,
       坐标按 480 书写, 小档 E-8 门自理; 无丘无地面洞口, 落位/卸载语义由
       nest-core/mode 机制测承继) */
    assert.strictEqual(nests.length, 7, '七巢行(前四行三普通巢+黑巢主巢+近巢地窖, 尾三行矿场守卫)');
    nests.forEach((n, i) => {
      if (n.custom) return;
      assert.ok(n.x >= 2 && n.x < W - 2 && n.z >= 2 && n.z < D - 2, '巢穴 ' + i + ' 在界内');
      assert.ok(Array.isArray(n.kinds) && n.kinds.length >= 2, '巢穴 ' + i + ' 常量表带刷怪种类池');
      if (n.den) return; /* 黑巢是石质巨丘+深洞道(黑曜石斑), 不是泥土土丘——专属断言在 adventure-den.test */
      if (i === 0) {
        /* T-FOR-18 近巢地窖: 丘不动但丘心被入口阶梯凿穿(D.1 s24 空气 y24~25,
           顶板=丘体本身 y26~27)——土丘穹顶断言换成地窖道断言 */
        assert.strictEqual(cell(n.x, 25, n.z), 0, '近巢丘心 (44,25,60) 是入口阶梯(空气)');
        assert.strictEqual(cell(n.x, 26, n.z) !== 0, true, '近巢丘心顶板 (44,26,60) 是丘体(实心)');
        assert.strictEqual(cell(n.x, 25, n.z + 2), 0, '近巢仍有丘南洞口(既有 mound 行不动)');
        return;
      }
      assert.strictEqual(cell(n.x, 25, n.z), 2, '巢穴 ' + i + ' 是土丘(泥土穹顶)');
      assert.strictEqual(cell(n.x, 25, n.z + 2), 0, '巢穴 ' + i + ' 有洞口');
    });
    /* init 首刷: 巢守存量按巢锚环带档读数(T-FOR-05 读档口径, SM 台账 PO 追认第 5 件;
       依据: 巢锚坐标距小屋(61,81) → advTierAt → 主稿 §3.4.2 难度分档表存量列——
       巢0(44,60) d=27 → D0 2..3 · 巢1(96,36) d=57 → D1 3..4 ·
       巢2(20,16) d=77 → D1 3..4 · 巢3 黑巢(26,72) d=36 → D0 2..3(R-G1 例外行, 常驻不卸);
       T-FOR-18 起: 巢 0 行带 near=48 → seed 不播只武装首刷哨兵(05-N4 语义吃真实行),
       出生点 d≈24<48 在带内 → 进场首拍即播(出门即遇守卫, 主稿 §10.8 #9)——
       seed 期计数 0, 落位改在 K-09 地窖腔内站位层 y19(T-FOR-18 M2 承接行为断言);
       巢1/2/3 现状不变。种类取自本巢 kinds 池, 落位在洞口附近环带(不贴脸);
       F4 牧场动物也在 spawned 里(无 nest 归属), 按挂件滤出巢穴怪再断言 */
    const nestStockBand = [[0, 0], [3, 4], [3, 4], [2, 3]];
    const byNest = [[], [], [], []];
    for (const m of mobsState.spawned) {
      if (m.__livestockIdx != null) continue; /* F4 牧场动物不是巢穴怪 */
      assert.ok(m.nest >= 0 && m.nest < 4, '刷出的怪挂巢穴归属(m.nest)');
      byNest[m.nest].push(m);
    }
    byNest.forEach((ms, i) => {
      const band = nestStockBand[i];
      assert.ok(ms.length >= band[0] && ms.length <= band[1],
          '巢 ' + i + ' 首刷按锚位档 ' + band[0] + '~' + band[1] + ' 只: ' + ms.length);
      for (const m of ms) {
        assert.ok(nests[i].kinds.indexOf(m.type) >= 0, '种类取自本巢 kinds 池');
        const d = Math.hypot(m.pos.x - nests[i].x, m.pos.z - nests[i].z);
        assert.ok(d >= 1.5 && d <= 5, '巢 ' + i + ' 出生在洞口附近环带: d=' + d.toFixed(2));
      }
    });
    assert.strictEqual(mobsState.deathCbs.length, 1, '击杀掉落回调注册在 init(clear 会解除, 每次进场重挂)');
    assert.strictEqual(dropsState.cbs.length, 1, '收集回调注册在 init');
  } finally {
    Math.random = realRandom;
  }
});

test('探险模式: 树林 ~40 棵, 避开出生区/巢穴/矿坑/湖/山洞/家园广场/农田/围栏/小径', () => {
  freshInit();
  const skipZone = (x, z) => {
    const hut = A.ADV.hut;
    if (inRect(x, z, hut.x1 - 2, hut.z1 - 2, hut.x2 + 2, hut.z2 + 2)) return true; /* 出生区 */
    if (inCircle(x, z, A.ADV.lake, A.ADV.lake.r + 2)) return true; /* 湖 */
    for (const p of A.ADV.pits) if (inCircle(x, z, p, p.r + 1)) return true; /* 矿坑 */
    for (const n of A.ADV.nests) if (Math.hypot(x - n.x, z - n.z) < 4) return true; /* 巢穴 */
    const c = A.ADV.cave;
    /* 山洞(含洞口小丘, T5 起隧道向南) */
    if (inRect(x, z, c.x1 - 3, Math.min(c.zStart, c.zEnd) - 5, c.x2 + 3, Math.max(c.zStart, c.zEnd) + 4)) return true;
    const plz = AdventureCore.ADV_GATE_PLAZA; /* 家园广场 */
    if (inRect(x, z, plz.x1, plz.z1, plz.x2, plz.z2)) return true;
    const fm = AdventureCore.ADV_FARM; /* 农田+水路(±1) */
    if (inRect(x, z, fm.x1 - 1, fm.z1, fm.x2 + 1, fm.z2)) return true;
    const pen = AdventureCore.ADV_PEN; /* 畜牧围栏 */
    if (inRect(x, z, pen.x1, pen.z1, pen.x2, pen.z2)) return true;
    for (const r of AdventureCore.ADV_PATH) if (inRect(x, z, r.x1, r.z1, r.x2, r.z2)) return true; /* 圆石小径 */
    return false;
  };
  const total = treeTrunks(null);
  const outside = treeTrunks(skipZone);
  /* 2026-10-27 扩容: 橡树目标 56(ADV_TREES 随面积上调) + 松林 ~14(ADV_PINE 圈内) */
  let pines = 0;
  const PINE = AdventureCore.ADV_PINE;
  for (let z = PINE.cz - PINE.r; z <= PINE.cz + PINE.r; z++) {
    for (let x = PINE.cx - PINE.r; x <= PINE.cx + PINE.r; x++) {
      if (Math.hypot(x - PINE.cx, z - PINE.cz) > PINE.r) continue;
      for (let y = 21; y <= 29; y++) {/* 干基随高度场 21~28 浮动, 逐列扫窗 */
        if (cell(x, y, z) === 5 && cell(x, y - 1, z) === 1) {
          pines++;
          break;
        }
      }
    }
  }
  /* 〔边界原型·T2~T5〕带内树入账: 橡树 37(带区候选已排)+松林 ~14+
     带内云杉 ~28(孤杉/云杉/远景/远排, 黑巢 POI 圈不落)+黑巢敞廊木柱 1 */
  assert.ok(total >= 62 && total <= 88, '全图树(橡树+松林+带内云杉) ~82 棵: ' + total);
  assert.ok(pines >= 12, '松林圈内松树成林(实测 ' + pines + ')');
  assert.strictEqual(total, outside, '保护区内一棵树都不种(生成时就避开, 不靠后清理)');
});

/* 地形确定性(两次 init 逐字节一致)的直测在 adventure-core.test.js(advBuildWorld
   逐字节复现); 模式侧的重进一致性由存档往返/级联/牧场各行为链的 cleanup→freshInit
   比对覆盖 */

test('探险模式: 世界存档往返 — 场景确定性重建 + 玩家 edits 重放(build 模式同款架构)', () => {
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [['61,24,80', 0], ['70,25,80', 4]]}));
  freshInit();
  assert.strictEqual(cell(61, 24, 80), 0, 'edits 重放: 小屋地板被玩家挖开(覆盖生成结果)');
  assert.strictEqual(cell(70, 25, 80), 4, 'edits 重放: 旷野上玩家放的圆石');
  /* 挖掘记账(T12 的挖掘/放置将记 journal) → cleanup 落盘 → 重进重放
     (非站点格与 advMarkEdit 等价: journal.mark 是世界档记账的深层入口) */
  A.advJournal.mark('90,24,90', 3);
  A.advJournal.mark('91,24,91', 0);
  AdventureMode.cleanup();
  const saved = JSON.parse(mem.get('adventure_world_save'));
  assert.ok(saved._v === 3, '存档带版本号(v3 布局记录代标, ADR 0026)');
  assert.deepStrictEqual(saved.layout, {w: 160, d: 160}, '存档带布局记录(160 产线档自记尺寸档)');
  const flat = (saved.edits.home || []).map((e)=>e[0]);
  assert.ok(flat.includes('90,24,90') && flat.includes('91,24,91'), '改动落盘(edits 只存差异)');
  freshInit();
  assert.strictEqual(cell(90, 24, 90), 3, '重进: 玩家改动重放');
  assert.strictEqual(cell(91, 24, 91), 0, '重进: 玩家挖开的洞还在');
});

test('世界改动日志: 流体格旧档重放 — {id,lv} 双通道(方块+水位) + 落盘形状逐键回写(world-journal-core 互锁的真链路侧)', () => {
  mem.clear();
  /* 旧档字面量(liquid D8 起的既有形状, encode 对照 git HEAD 一字未动):
     edits 里流体格带 {id,lv}, 裸值照旧 */
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [
    ['61,24,80', 0], ['70,25,80', 4], ['80,25,80', {id: api.B_WATER, lv: 3}],
  ]}));
  freshInit();
  assert.strictEqual(cell(61, 24, 80), 0, '裸值挖除重放');
  assert.strictEqual(cell(70, 25, 80), 4, '裸值放置重放');
  assert.strictEqual(cell(80, 25, 80), api.B_WATER, '流体格: 方块通道重放');
  assert.strictEqual(api.getFluidLv(80, 25, 80), 3, '流体格: 水位通道重放(双通道, 不走排程)');
  /* 记账一笔流体格(流体缝在测试里是空桩, 直走 journal.mark) → 落盘 → 形状逐键回写 */
  A.advJournal.mark('81,25,81', {id: api.B_WATER, lv: 2});
  AdventureMode.cleanup();
  const saved = JSON.parse(mem.get('adventure_world_save'));
  assert.ok(saved.edits.home.some((e) => e[0] === '80,25,80' && e[1] && e[1].id === api.B_WATER && e[1].lv === 3),
      '旧档流体格原样回写 {id,lv}(encode 形状一字不改)');
  assert.ok(saved.edits.home.some((e) => e[0] === '81,25,81' && e[1] && e[1].lv === 2), 'mark 的流体格入档');
  freshInit(); /* 重进: 水位精确恢复(逐格最后写赢) */
  assert.strictEqual(api.getFluidLv(80, 25, 80), 3, '重进水位恢复');
  assert.strictEqual(api.getFluidLv(81, 25, 81), 2, '重进新记的水位恢复');
  assert.strictEqual(cell(81, 25, 81), api.B_WATER, '重进流体方块在场');
});

test('昼夜 D1: dayTime 随世界档往返 + dayCycleOn 进场置位/退场复位 + 坏档兜底清晨', () => {
  mem.clear();
  /* 夜晚时刻的世界档: 重进时间连续(否则退出重进永远白天, 火把与床失去意义) */
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [], dayTime: 21000}));
  freshInit();
  assert.strictEqual(globalThis.dayTime, 21000, '重进恢复昼夜时刻');
  assert.strictEqual(globalThis.dayCycleOn, true, '探险是唯一置位昼夜循环的模式');
  assert.ok(calls.some((c) => c[0] === 'applyDaylight'), '进场即刷一次天色(夜晚重进当帧即夜)');
  AdventureMode.cleanup();
  assert.strictEqual(globalThis.dayCycleOn, false, '退场关循环(其余模式观感恒白天)');
  const saved = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(saved.dayTime, 21000, 'cleanup 落盘带 dayTime(5s 节流同一出口)');
  /* 老档无 dayTime → 缺省清晨 0: 首个夜晚必然可经历(教学价值, 设计稿 §2.5) */
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: []}));
  freshInit();
  assert.strictEqual(globalThis.dayTime, 0, '老档缺省清晨 0');
  /* 越界坏档 → decode 拒收兜底 0 */
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [], dayTime: 99999}));
  freshInit();
  assert.strictEqual(globalThis.dayTime, 0, '越界坏档兜底清晨');
});

test('探险模式: 位置与血量随世界档保留 — 重进原地续命; 老档无 pos/hp 回出生点满血(不回归)', () => {
  mem.clear();
  /* 老档只有 edits(无 pos/hp) → defaults 补 null → 出生点满血 */
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: []}));
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 30, '老档无 hp → 满血');
  const s0 = calls.find((c) => c[0] === 'spawn');
  assert.deepStrictEqual([s0[1], s0[2], s0[3]], [A.ADV.spawn.x, A.ADV.spawn.y, A.ADV.spawn.z],
      '老档无 pos → 出生小屋门口');
  /* 残血 + 走到旷野 → cleanup 全量落盘带上 pos/hp */
  A.advGetPEnt().hp = 7; A.ADV.player.hp = 7; /* 账本与实体同源(死亡政策口径) */
  globalThis.pos.x = 90.5; globalThis.pos.y = 26; globalThis.pos.z = 91.5; globalThis.yaw = 2.5;
  AdventureMode.cleanup();
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(sv.hp, 7, '血量落盘');
  assert.deepStrictEqual(sv.pos, {x: 90.5, y: 26, z: 91.5, yaw: 2.5}, '位置+朝向落盘');
  /* 重进: 原位置残血续命 */
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 7, '重进: 残血保留');
  assert.strictEqual(A.ADV.player.hp, 7, '账本同步');
  const s1 = calls.find((c) => c[0] === 'spawn');
  assert.deepStrictEqual([s1[1], s1[2], s1[3]], [90.5, 26, 91.5], '重进: 上次退出位置');
  assert.strictEqual(s1[4].yaw, 2.5, '重进: 朝向保留');
});

test('探险模式: 死亡即时落盘 — 5s 节流窗口内重进也是出生点血 5(不留死亡点残血档; D 稿 S-1)', () => {
  mem.clear();
  freshInit();
  A.advGetPEnt().hp = 3; A.ADV.player.hp = 3; /* 残血 */
  globalThis.pos.x = 8; globalThis.pos.y = 8; globalThis.pos.z = 8; /* 「死亡点」远离出生小屋 */
  AdventureMode.onVoidFall(); /* 死亡类事件唯一行为入口(坠出世界与致命一击同缝) */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(sv.hp, 5, '死亡落盘: 血 5(PO 原话血保留 5 点)');
  assert.deepStrictEqual([sv.pos.x, sv.pos.y, sv.pos.z], [A.ADV.spawn.x, A.ADV.spawn.y, A.ADV.spawn.z],
      '死亡落盘: 出生点(非死亡点)');
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 5, '重进: 血 5(随档, 读档兜底只救 hp<1)');
  const s1 = calls.find((c) => c[0] === 'spawn');
  assert.deepStrictEqual([s1[1], s1[2], s1[3]], [A.ADV.spawn.x, A.ADV.spawn.y, A.ADV.spawn.z],
      '重进: 出生小屋门口');
});

test('探险模式: 回家即时落盘 — 满血+小屋位置即刻入档(5s 窗口内重进不在受困点残血)', () => {
  mem.clear();
  freshInit();
  A.advGetPEnt().hp = 5; A.ADV.player.hp = 5;
  globalThis.pos.x = 10; globalThis.pos.y = 10; globalThis.pos.z = 10; /* 受困点 */
  A.ADV.homeCd = -1e9; /* 就绪(冷却是跨测试的全局账本, 用完还原) */
  AdventureMode.onKey('KeyH'); /* 🏠 回家键(桌面行为入口) */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(sv.hp, A.ADV.player.maxHp, '回家落盘: 满血');
  assert.deepStrictEqual([sv.pos.x, sv.pos.y, sv.pos.z], [A.ADV.spawn.x, A.ADV.spawn.y, A.ADV.spawn.z],
      '回家落盘: 小屋(非受困点)');
  A.ADV.homeCd = -1e9; /* 还原, 不影响后续冷却类测试 */
});

test('探险模式: 全局背包存档 — inventory_save 序列化往返(T5 serialize 形状) + 快捷栏镜像', () => {
  mem.clear();
  const slots = new Array(api.INV_SLOTS).fill(null);
  slots[0] = {id: 'log', n: 3};
  slots[12] = {id: 'pick_wood', n: 1, dur: 120};
  mem.set('inventory_save', JSON.stringify({_v: 1, slots}));
  freshInit();
  assert.strictEqual(A.advGetInv().slots[0].id, 'log', '背包从全局存档恢复');
  assert.strictEqual(A.advGetInv().slots[12].id, 'pick_wood', '工具槽(带耐久)恢复');
  assert.ok(String(elCache['hotbar'].children.map((c)=>c.innerHTML).join('')).indexOf('原木') >= 0,
      '快捷栏第 1 槽镜像背包(名字渲染出来)');
  /* 拾取入包(T12/T14 将经 inventory-core add) → cleanup 落盘 → 重进恢复 */
  api.add(A.advGetInv(), 'coal', 5);
  AdventureMode.cleanup();
  const invSave = JSON.parse(mem.get('inventory_save'));
  assert.strictEqual(invSave.slots.length, api.INV_SLOTS, '存档形状: 27 槽');
  assert.strictEqual(invSave._v, 1, 'T5 serialize 形状 {_v:1,slots}');
  freshInit();
  assert.strictEqual(api.serialize(A.advGetInv()).slots.filter(Boolean).length, 3, '重进: 原木+木镐+新捡的煤都在');
  assert.strictEqual(A.advGetInv().slots[12].dur, 120, '工具耐久随槽往返');
  assert.strictEqual(A.ADV.quest.step, 0, '任务存档占位 {step:0}(T15 填)');
});

test('探险模式: 死亡政策 — 背包保留 + 回出生点血 5 + TTS 安抚(救护代价口径, D 稿 S-1)', () => {
  mem.clear();
  freshInit();
  api.add(A.advGetInv(), 'log', 7);
  const before = api.serialize(A.advGetInv());
  const birthSpawn = calls.find((c) => c[0] === 'spawn').slice(1);
  /* 政策纯函数段(core 直调): 结算=血 5 + 回出生点 + 背包不动 */
  const plan = advDeathPlan({hp: 2, maxHp: 30}, A.ADV.spawn);
  assert.strictEqual(plan.hp, 5, '血量 5(ADV_DEATH_HP, 绝对值非 5 颗心)');
  assert.strictEqual(plan.keepInv, true, '背包保留(零掉落口径)');
  assert.strictEqual(plan.x, A.ADV.spawn.x, '回出生点');
  /* 行为链: 坠出世界(骨架期唯一可达的"死亡类"事件)走同一政策; 致命一击归 T14 */
  A.advGetPEnt().hp = 2;
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.onVoidFall();
  const respawn = calls.find((c) => c[0] === 'spawn');
  assert.ok(respawn, '重生');
  assert.deepStrictEqual(respawn.slice(1), birthSpawn, '重生点 = 出生小屋门口(与出生同一处)');
  assert.ok(spoken.some((s)=>/[不怕|别怕|休息|再来]/.test(String(s))), 'TTS 安抚话术');
  assert.strictEqual(A.advGetPEnt().hp, 5, '玩家实体血量同步为 5');
  assert.deepStrictEqual(api.serialize(A.advGetInv()), before, '背包原样保留(一个物品都不掉)');
});

test('探险模式: 🎒/Tab 开关背包配方书面板(本单只挂上, 合成站点解锁归 T13)', () => {
  mem.clear();
  freshInit();
  const panelRoot = docBody.children.find((c)=>c.classList.contains('mkp-mask'));
  assert.ok(!panelRoot || panelRoot.parentNode !== docBody, '进场默认不开面板');
  AdventureMode.onKey('Tab');
  const root = docBody.children.find((c)=>c.classList.contains('mkp-mask'));
  assert.ok(root, 'Tab 打开背包+配方书面板(自建遮罩挂 body)');
  assert.notStrictEqual(root.style.display, 'none', '面板可见');
  AdventureMode.onKey('Tab');
  assert.strictEqual(root.style.display, 'none', '再按 Tab 收起');
  AdventureMode.cleanup();
  assert.ok(calls.some((c) => c[0] === 'dropsClear') && calls.some((c) => c[0] === 'mobsClear'),
      '退出清掉落物与怪物');
  assert.strictEqual(root.parentNode, null, 'cleanup 卸载面板 DOM');
  assert.ok(calls.some((c) => c[0] === 'setItem' && c[1] === globalThis.PLAYER.heldItem),
      '退出复位默认手持物(Avatar 跨模式存活)');
});

/* ============ T14 巢穴战斗掉落 ============ */
/* 巢穴节律纯函数(advNestCount/advNestStep)与 D9 挥击伤害表、掉落清单纯函数的
   直测在 test/adventure-core.test.js——此处只留行为链 */

test('T14 巢穴节律: 行为 — 全清 60 秒后四巢按锚位档各再刷(合计 10~14 只)', () => {
  const realRandom = Math.random;
  Math.random = () => 0.999; /* 掷骰钉死(桩先例 :9195): 再刷取档上界(D0=3/D1=4)——
      时序与掷骰双确定性(巢1/巢2 锚位 D1 3..4 依据: 距小屋(61,81) 57/77 →
      advTierAt D1 → §3.4.2 存量表)。T-FOR-18: 巢 0 行带 near=48 → 待首刷态
      (T=-1)且出生点在带内 → 清场后首拍即播(出门即遇守卫, §10.8 #9); 其落位
      走显式 y 环带掷点, rnd=0.999 的掷点格由行 ring 决定——可能落腔(3 只)也
      可能废掷作废(0 只, FR-K-NEST-SPAWN-RETRY 本拍作废语义), 两形皆合法;
      其余三巢现状不变(无 near 进场即刷/60s 拍) */
  try {
    freshInit();
    mobsState.spawned.length = 0; /* 全清(连同尸体) */
    listResult = [];
    for (let i = 0; i < 1; i++) AdventureMode.update(1 / 60); /* 首拍: 巢 0 待首刷 */
    const t1 = mobsState.spawned.length;
    assert.ok(t1 === 0 || t1 === 3,
        '巢 0 首拍: 掷中腔内落 3 只(D0 上界)或废掷作废 0 只: ' + t1);
    for (let i = 1; i < 3540; i++) AdventureMode.update(1 / 60); /* 至 59s: 还不到 */
    assert.strictEqual(mobsState.spawned.length, t1, '60s 内其余三巢不刷(巢 0 已于首拍结算)');
    for (let i = 0; i < 120; i++) AdventureMode.update(1 / 60); /* 跨过 60s */
    const got = mobsState.spawned.length - t1;
    assert.ok(got >= 11 && got <= 14,
        '60s 拍: 巢1/2 D1 上界 4+4 + 巢3 D0 上界 3 = 11 恒得, 巢 0 再刷 3 或废掷 0: ' + got);
  } finally {
    Math.random = realRandom;
  }
});

test('T14 巢穴节律: 计时逐巢独立 — B/C/D 巢有活怪不重刷, A 巢单独出怪', () => {
  freshInit();
  mobsState.spawned.length = 0;
  listResult = [mkAdvMob('spider', 87, 25, 97, {nest: 1}), mkAdvMob('zombie', 57, 25, 21, {nest: 2}),
    mkAdvMob('cave_spider', 90, 25, 15, {nest: 3})];
  for (let i = 0; i < 3660; i++) AdventureMode.update(1 / 60); /* 61s */
  const got = mobsState.spawned;
  /* T-FOR-18: A 巢行带 near=48 → 待首刷首拍即播 + 60s 拍再掷, 至多两掷×上界 3;
     环带掷点有废掷作废语义, 掷数下界不钉(落位行为归 T-FOR-18 M2 有界掷钉测);
     本测钉的是节律隔离: B/C/D 有活怪不跟着刷, 新增怪全归 A 巢 */
  assert.ok(got.length >= 0 && got.length <= 6,
      '只有 A 巢出怪(首拍+60s 拍至多 2 掷×3): ' + got.length);
  assert.ok(got.every((m) => m.nest === 0), '出怪都归 A 巢(B/C/D 巢没跟着刷)');
});

test('T14 玩家挥击: 点击 → 准星方向最近怪按工具伤害受击 + 命中扣耐久 + 冷却节拍', () => {
  mem.clear();
  freshInit();
  api.add(A.advGetInv(), 'sword_wood', 1); /* 木剑进槽 0 */
  AdventureMode.onDigit(1); /* 选中槽 0 */
  globalThis.yaw = 0; /* 面朝 -Z(camera-rig lookDir 同式) */
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  const front = mkAdvMob('zombie', 40, 25, 47.4, {attackCd: 99}); /* 北侧 2.6 格(面前, 出怪反击圈) */
  listResult = [front];
  nextHit = {hp: 20, dead: false, freshDead: false};
  hitLog.length = 0;
  AdventureMode.onMouse(0);
  assert.strictEqual(hitLog.length, 1, '命中准星方向的怪');
  assert.strictEqual(hitLog[0].m, front, '打的是面前那只');
  assert.strictEqual(hitLog[0].dmg, 7, '木剑伤害 7(D9)');
  assert.ok(calls.some((c) => c[0] === 'swing'), '出手带挥臂观感');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hit'), '命中音');
  assert.strictEqual(A.advGetInv().slots[0].dur, 119, '命中扣耐久 -1');
  /* 冷却内连点只挥一次(swingCd 0.38 口径照 nether) */
  AdventureMode.onMouse(0);
  assert.strictEqual(hitLog.length, 1, '冷却内连点不重复结算');
  /* 身后的怪不打(准星锥判定), 也不出手不空挥 */
  for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60); /* 烧掉 0.38s 冷却 */
  const behind = mkAdvMob('zombie', 40, 25, 52.6, {attackCd: 99});
  listResult = [behind];
  hitLog.length = 0;
  calls.length = 0;
  AdventureMode.onMouse(0);
  assert.strictEqual(hitLog.length, 0, '身后的怪不打');
  assert.ok(!calls.some((c) => c[0] === 'swing'), '锥内无怪不出手(挖掘/放置点击政策归 T12, 不抢语义)');
});

test('T14 工具耐久: 归零即消失 + 安抚 TTS(与 T12 共用政策, 独立实现各管各路径)', () => {
  mem.clear();
  freshInit();
  api.add(A.advGetInv(), 'pick_wood', 1);
  A.advGetInv().slots[0].dur = 1; /* 下一击就坏 */
  AdventureMode.onDigit(1);
  globalThis.yaw = 0;
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  listResult = [mkAdvMob('zombie', 40, 25, 47.4, {attackCd: 99})];
  nextHit = {hp: 20, dead: false, freshDead: false};
  AdventureMode.onMouse(0);
  assert.ok(!A.advGetInv().slots[0], '破板: 工具槽清空(remove)');
  assert.ok(spoken.some((s) => /[再做|不哭|别难过|陪]/.test(String(s))), '安抚 TTS');
});

test('T14 掉落链路(行为): 击杀回调 → Drops.spawn 逐条落地(表与掷骰一致)', () => {
  freshInit();
  assert.strictEqual(mobsState.deathCbs.length, 1, 'onDeath 回调在 init 注册');
  dropsState.spawned.length = 0;
  mobsState.deathCbs[0]({type: 'creeper', pos: {x: 86, y: 25, z: 96}});
  assert.strictEqual(dropsState.spawned.length, 1, '苦力怕火药一条(保底)');
  assert.strictEqual(dropsState.spawned[0].id, 'gunpowder', '掉落 id = MOB_DROPS 表');
  assert.ok(dropsState.spawned[0].n >= 1 && dropsState.spawned[0].n <= 2, '保底 1 + 50% 加成 1');
  assert.strictEqual(dropsState.spawned[0].x, 86, '落点 = 击杀点');
  assert.strictEqual(dropsState.spawned[0].y, 25.8, '高度 = 击杀点上方 0.8');
  /* 未收录怪种不掉落不炸(2026-11-01 按族补齐后战斗怪全覆盖, 真实键仅剩 mix 伪类型) */
  dropsState.spawned.length = 0;
  mobsState.deathCbs[0]({type: 'mix', pos: {x: 0, y: 10, z: 0}});
  assert.strictEqual(dropsState.spawned.length, 0, '掉落表没写就是没有(不抛错)');
});

test('T14 击杀观感: 碎块(debrisColor) + 击杀计数 toast(nether 先例)', () => {
  mem.clear();
  freshInit();
  globalThis.yaw = 0;
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  listResult = [mkAdvMob('spider', 40, 25, 47.4, {attackCd: 99})];
  nextHit = {hp: 0, dead: true, freshDead: true};
  calls.length = 0;
  AdventureMode.onMouse(0); /* 空手 3 伤害击杀(脚本 freshDead) */
  assert.strictEqual(A.ADV.killCount, 1, '击杀计数 +1');
  assert.ok(calls.some((c) => c[0] === 'debris'), '击杀碎块(Fx.debrisBurst)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('击杀') >= 0), '击杀计数 toast');
});

test('T14 收集: 入包+快捷栏镜像; 背包满拒收返 false + toast「🎒 背包满啦」', () => {
  mem.clear();
  freshInit();
  const cb = dropsState.cbs[0];
  assert.notStrictEqual(cb('bone', 2), false, '有空位: 收下(非 false)');
  assert.strictEqual(api.count(A.advGetInv(), 'bone'), 2, '骨头入包');
  assert.ok(String(elCache['hotbar'].children.map((c)=>c.innerHTML).join('')).indexOf('骨头') >= 0,
      '快捷栏镜像新物品');
  for (let i = 0; i < api.INV_SLOTS; i++) A.advGetInv().slots[i] = {id: 'coal', n: 64}; /* 27 槽全满 */
  calls.length = 0;
  assert.strictEqual(cb('bone', 1), false, '满包拒收(掉落物 1.2s 冷却后重试)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('背包满') >= 0), 'toast 背包满啦');
  assert.strictEqual(api.count(A.advGetInv(), 'bone'), 0, '拒收不入包');
  assert.strictEqual(api.count(A.advGetInv(), 'coal'), 64 * api.INV_SLOTS, '满包原样不动');
});

test('T14 收集播报: 3 秒合并窗 — 同项合数量, 到期一句播报(防刷屏)', () => {
  /* 合并文案纯函数 advPickupText 的直测在 adventure-core.test.js */
  mem.clear();
  freshInit();
  spoken.length = 0; /* 进场欢迎语音不计入播报断言 */
  const cb = dropsState.cbs[0];
  cb('coal', 1);
  cb('coal', 1);
  cb('bone', 2);
  assert.strictEqual(spoken.length, 0, '窗口内不逐条播报');
  for (let i = 0; i < 200; i++) AdventureMode.update(1 / 60); /* 3.3s: 窗口到期 */
  const picks = spoken.filter((s) => String(s).indexOf('捡到') >= 0);
  assert.strictEqual(picks.length, 1, '到期只播一句');
  assert.ok(picks[0].indexOf('2 个煤炭') >= 0 && picks[0].indexOf('2 个骨头') >= 0,
      '同项合并数量: ' + picks[0]);
});

test('T14 玩家受击: 受击音+闪红+震屏+语音 3 秒节流(nether 全套先例)', () => {
  mem.clear();
  freshInit();
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  listResult = [mkAdvMob('zombie', 40.4, 25, 49.6), mkAdvMob('spider', 39.6, 25, 50.4)];
  nextHit = {hp: 22, dead: false, freshDead: false};
  calls.length = 0;
  spoken.length = 0;
  hitLog.length = 0;
  AdventureMode.update(1 / 60); /* 同帧两只各打一下 */
  assert.strictEqual(hitLog.length, 2, '两只怪都命中玩家');
  assert.ok(hitLog.every((h) => h.m.pos === globalThis.pos), '受击者=玩家实体');
  assert.ok(hitLog.some((h) => h.dmg === 5), '僵尸按自身 dmg 5 攻击');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hurt'), '受击音 hurt');
  assert.ok(calls.some((c) => c[0] === 'flash'), '身体闪红(Avatar.flash 主提醒)');
  assert.ok(calls.some((c) => c[0] === 'kick'), '轻震屏');
  assert.strictEqual(spoken.filter((s) => String(s).indexOf('快躲开') >= 0).length, 1,
      '语音 3 秒节流: 同帧两击只播一句');
});

test('T14 玩家阵亡: 怪物致命一击走 advPlayerDied — 回出生小屋血 5+背包保留+不播受击话术', () => {
  mem.clear();
  freshInit();
  api.add(A.advGetInv(), 'log', 5);
  const before = api.serialize(A.advGetInv());
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  listResult = [mkAdvMob('zombie', 40.4, 25, 49.6)];
  nextHit = {hp: 0, dead: true, freshDead: true};
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(calls.some((c) => c[0] === 'spawn'), '致命一击 → 重生(advPlayerDied)');
  assert.ok(spoken.some((s) => /[不怕|别怕|休息]/.test(String(s))), '死亡安抚话术(专属文案)');
  assert.ok(!spoken.some((s) => String(s).indexOf('快躲开') >= 0), '致命一击不走受击话术(不抢戏)');
  assert.strictEqual(A.advGetPEnt().hp, 5, '血 5 重来(死亡代价, D 稿 S-1)');
  assert.deepStrictEqual(api.serialize(A.advGetInv()), before, '背包一个物品都不掉');
});

test('T14 儿童可控: 苦力怕单击伤害封顶(33 → 10, 满血 30 不被秒杀)', () => {
  freshInit();
  globalThis.pos.x = 96; globalThis.pos.y = 25; globalThis.pos.z = 36; /* T5 巢 1(蜘蛛)新位 (96,36) 洞口前 */
  listResult = [mkAdvMob('creeper', 96.4, 25, 35.6, {nest: 1})];
  nextHit = {hp: 20, dead: false, freshDead: false};
  hitLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(hitLog.some((h) => h.m.pos === globalThis.pos && h.dmg === 10), '伤害封顶 10');
});

test('T14 索敌收敛: 玩家在索敌半径外怪驻巢不追; 引出巢区过远掉头回巢(收队)', () => {
  freshInit();
  /* 玩家在出生小屋(61.5,76.5), 巢 0 在(44,60)(T5 近巢新位): 相距 ~24 格 > 索敌半径 12 */
  const guard = mkAdvMob('zombie', 45, 25, 60, {nest: 0});
  listResult = [guard];
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(moveLog.length, 0, '玩家在索敌半径外: 原地驻巢(不追击不游荡出巢)');
  /* 玩家进索敌半径(距怪 4 格) → 开战逼近 */
  globalThis.pos.x = 49; globalThis.pos.y = 25; globalThis.pos.z = 60;
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  const chase = moveLog.find((mv) => mv.m === guard);
  assert.ok(chase && chase.dx > 0, '进索敌半径: 朝玩家逼近(dx>0)');
  /* 被击退引出巢区(离巢 20 格 > 收队半径 16) → 不再追, 掉头回巢 */
  guard.pos.x = 64; guard.pos.z = 60;
  globalThis.pos.x = 61.5; globalThis.pos.z = 76.5; /* 玩家远走 */
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  const home = moveLog.find((mv) => mv.m === guard);
  assert.ok(home && home.dx < 0, '离巢超收队半径: 掉头回巢(dx<0 朝巢 44)');
});

test('T14 骷髅远程: 索敌内保持距离放箭, 箭沿预测弹道命中玩家受击(CombatCore 先例)', () => {
  freshInit();
  globalThis.pos.x = 44; globalThis.pos.y = 25; globalThis.pos.z = 58; /* 距骷髅 4 格(巡航距内) */
  listResult = [mkAdvMob('skeleton', 44, 25, 54, {nest: 0})]; /* 巢 0(44,60)土丘外的开阔地 */
  nextHit = {hp: 24, dead: false, freshDead: false};
  calls.length = 0;
  spoken.length = 0;
  hitLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'shoot'), '骷髅放箭(shoot 音)');
  let hitPlayer = false;
  for (let i = 0; i < 150 && !hitPlayer; i++) {
    AdventureMode.update(1 / 60);
    hitPlayer = hitLog.some((h) => h.m.pos === globalThis.pos);
  }
  assert.ok(hitPlayer, '箭按弹道飞到玩家(不是即时判定)');
  assert.ok(hitLog.some((h) => h.m.pos === globalThis.pos && h.dmg === 6), '箭伤 = 骷髅 dmg 6');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hurt'), '箭命中 → 受击音');
});

/* ============ T12 挖掘与采集交互 ============ */

test('T12 蓄力纯函数: advMineStep — breakTime 真值驱动(时间累积/换目标/清零直测在 adventure-core.test.js)', () => {
  const step = advMineStep;
  /* breakTime 真值驱动: 徒手石头 7.5s · 木镐匹配 1.125s · tier 不足 drops:false
     (2026-11-04 起 kit 蓄力链对 drops:false 不起蓄力=挖不动, 本测试只守 advMineStep 累计契约) */
  const bare = api.breakTime(api.BLOCKS[3], null);
  assert.strictEqual(bare.time, 7.5, '徒手石头 7.5s');
  assert.strictEqual(bare.drops, false, '石头 tier1 徒手不掉落');
  const pick = api.breakTime(api.BLOCKS[3], {id: 'pick_wood', n: 1, dur: 120});
  assert.strictEqual(pick.time, 1.125, '木镐匹配 1.5×1.5/2');
  assert.strictEqual(pick.drops, true, '木镐达 tier1 掉圆石');
  const m2 = step({t: 0, key: '', need: 0, drops: true}, '5,10,5', bare, 7.5);
  assert.strictEqual(m2.done, true, '蓄满 7.5s 一帧到点');
  assert.strictEqual(m2.drops, false, 'drops 透传(徒手石头只碎不掉)');
});

/* advPlaceCheck/advSapDue 的纯函数直测全簇在 adventure-core.test.js;
   进食政策 T-H04 起单源 HungerCore.eatPolicy(test/hunger-core.test.js) */


/* ---------- 行为链共用: 动态找一块干净的草地(避开树/草丛/小屋), 准星 fake 指向它 ---------- */
function findGrassSpot() {
  for (let x = 3; x < 50; x++) {
    for (let z = 3; z < 50; z++) {
      if (cell(x, 24, z) === 1 && cell(x, 25, z) === 0 && cell(x, 26, z) === 0) return {x, z};
    }
  }
  throw new Error('找不到干净草地');
}
function aimDownAt(spot) {/* 准星 fake: 从 (x,28.5,z) 正下方 → 命中 (x,24,z) 草地 */
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: spot.x + 0.5, y: 28.5, z: spot.z + 0.5},
    dir: {x: 0, y: -1, z: 0}})};
}
function clearAim() {
  delete globalThis.camera;
  delete globalThis.CameraRig;
}
function holdOnly(id, n, dur) {/* 背包清空后只在快捷栏 0 槽放一件并选中 */
  const inv = A.advGetInv();
  inv.slots = new Array(api.INV_SLOTS).fill(null);
  if (id) inv.slots[0] = dur != null ? {id, n: 1, dur} : {id, n};
  AdventureMode.hotbar.select(0);
}

test('T12 草丛散布: 确定性 + 只长草地顶 + 密度可发现不铺满(T11 缺口补齐)', () => {
  mem.clear();
  freshInit();
  const tufts = countId(api.B_GRASS_TUFT);
  assert.ok(tufts >= 250 && tufts <= 1200, '草原上可发现但不铺满: ' + tufts + ' 丛');
  let onGrass = 0; let bandTufts = 0;
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (cell(x, y, z) === api.B_GRASS_TUFT) {
          if (z >= 128) {
            bandTufts++; /* 〔边界原型·T2~T5〕南带沙斑草丛是带建场件(南 spec 走查反馈
              修订 2026-11-06「多点小草」: 沙丘地里长草=设计本体), 归 adventure-core
              边界带题验收, 不入 home 草地散布口径(东带花丛同款豁免先例) */
            continue;
          }
          assert.strictEqual(cell(x, y - 1, z), 1, '草丛脚下直接是草皮');
          assert.strictEqual(y, A.ADV.ground + AdventureMode.adv.heightAt(x, z) + 1,
              '草丛在本地表面上一层(T5 起随圈层丘体贴地)');
          onGrass++;
        }
      }
    }
  }
  assert.strictEqual(onGrass, tufts - bandTufts,
      '带外每丛脚下都是草地(不占沙/水/矿坑/铺装; 南带带建件单算 ' + bandTufts + ' 丛)');
  const again = (freshInit(), countId(api.B_GRASS_TUFT));
  assert.strictEqual(again, tufts, '重进草丛位置完全复现(确定性散布)');
});

test('T12 挖掘行为链: 蓄力到点破坏 — 记账/掉落物 spawn/耐久 −1/触屏政策本块即停', () => {
  mem.clear();
  freshInit();
  holdOnly('shovel_wood', 1, 120); /* 木锹 matched 草地: 0.6×1.5/2 = 0.45s */
  const spot = findGrassSpot();
  aimDownAt(spot);
  const hit = {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0};
  AdventureMode.onMouse(0, hit); /* 开始蓄力(准星指住方块按住) */
  for (let i = 0; i < 2; i++) AdventureMode.update(0.15); /* 0.3s: 不到点 */
  assert.strictEqual(cell(spot.x, 24, spot.z), 1, '蓄力未满方块还在');
  assert.ok(A.advMine.t > 0 && A.advMine.t < A.advMine.need, '进度环数据在累积');
  for (let i = 0; i < 6 && cell(spot.x, 24, spot.z) !== 0; i++) AdventureMode.update(0.15); /* 补满 0.45s(浮点尾差容错) */
  assert.strictEqual(cell(spot.x, 24, spot.z), 0, '到点破坏(editBlock 挖除)');
  assert.ok(calls.some((c) => c[0] === 'edit' && c[1] === spot.x && c[2] === 24 && c[3] === spot.z && c[4] === 0),
      'editBlock 走单块编辑 seam');
  assert.strictEqual(A.advGetInv().slots[0].dur, 119, '破坏成功工具耐久 −1');
  assert.ok(globalThis.Drops.list().some((d) => d.id === 'dirt' && d.n === 1),
      '草地掉落泥土实体 spawn(保底 1)');
  assert.strictEqual(A.advMine.down, false, '触屏单击政策: 本块完成即停(无按住)');
  clearAim();
});

test('门·左键开关/右键拆除(2026-11-04 用户票「门拆不来了」): onMouse(0) 成对换开态不进蓄力 · onMouse(2) 整扇两格清+恰掉门×1', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  const set = (x, y, z, id) => {
    api.worldCells[(y * D + z) * W + x] = id;
  };
  set(spot.x, 25, spot.z, B_DOOR); set(spot.x, 26, spot.z, B_DOOR_TOP); /* 地上摆一扇门 */
  const hit = {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0};
  AdventureMode.onMouse(0, hit); /* 左键(触屏 ⛏️ 键空手同路 aimClick(0)): 开关门 */
  assert.strictEqual(cell(spot.x, 25, spot.z), B_DOOR_OPEN, '左键: 下半换开态 id');
  assert.strictEqual(cell(spot.x, 26, spot.z), B_DOOR_TOP_OPEN, '左键: 上半成对随动');
  assert.strictEqual(A.advMine.down, false, '左键对门不进蓄力(拆不掉的根因: 两键全被开关吞)');
  AdventureMode.onMouse(2, hit); /* 右键(触屏轻点同路 aimClick(2)): 拆门 */
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '右键: 下半清');
  assert.strictEqual(cell(spot.x, 26, spot.z), 0, '右键: 上半配对连清(整扇回收)');
  assert.strictEqual(globalThis.Drops.list().filter((d) => d.id === 'door')
      .reduce((s, d) => s + d.n, 0), 1, '恰掉 1 扇门(pairedBreakApply 配对政策, 不双掉)');
  assert.strictEqual(A.advMine.down, false, '右键不进蓄力');
});

test('T12 挖掘行为链: 松手态换目标熄火 — 单击的蓄力不跟准星漂到别的方块', () => {
  mem.clear();
  freshInit();
  holdOnly('shovel_wood', 1, 120); /* 木锹 matched 草地: 0.45s/块 */
  const spot = findGrassSpot();
  aimDownAt(spot);
  AdventureMode.onMouse(0, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0}); /* 单击起蓄(未按住 = 桌面已松手/触屏单击的净状态) */
  AdventureMode.update(0.15);
  assert.ok(A.advMine.t > 0, '单击蓄力已起步(本块完成即停政策不变)');
  /* 第二块干净草地: 准星移过去(单击意图只认起步那块, 不是"此后扫过的任何一块") */
  let spot2 = null;
  for (let x = 3; x < 50 && !spot2; x++) {
    for (let z = 3; z < 50; z++) {
      if ((x !== spot.x || z !== spot.z) && cell(x, 24, z) === 1 && cell(x, 25, z) === 0 && cell(x, 26, z) === 0) {
        spot2 = {x, z};
        break;
      }
    }
  }
  assert.ok(spot2, '找到第二块草地');
  aimDownAt(spot2);
  AdventureMode.update(0.15);
  assert.strictEqual(A.advMine.down, false, '松手态换目标即熄火(不跟准星连敲)');
  for (let i = 0; i < 6; i++) AdventureMode.update(0.15); /* 0.9s: 若未熄火, 0.45s 的方块早已挖穿 */
  assert.strictEqual(cell(spot2.x, 24, spot2.z), 1, '新目标不被挖穿');
  assert.strictEqual(cell(spot.x, 24, spot.z), 1, '原目标也不被挖穿(熄火不是转移)');
  clearAim();
});

test('T12 挖掘行为链: 掉落物真空拾取 — update 喂玩家胸口点 → onCollect 入包', () => {
  mem.clear();
  freshInit();
  holdOnly('shovel_wood', 1, 120);
  const spot = findGrassSpot();
  aimDownAt(spot);
  AdventureMode.onMouse(0, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 8 && cell(spot.x, 24, spot.z) !== 0; i++) AdventureMode.update(0.15); /* 破坏 */
  assert.strictEqual(cell(spot.x, 24, spot.z), 0, '破坏发生(有掉落物可捡)');
  clearAim();
  const keep = {x: pos.x, y: pos.y, z: pos.z};
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 0.5; /* 玩家站在掉落物旁 */
  for (let i = 0; i < 30 && api.count(A.advGetInv(), 'dirt') === 0; i++) {
    AdventureMode.update(0.05); /* 吸附 → 收集 → onCollect → add 入包 */
  }
  assert.strictEqual(api.count(A.advGetInv(), 'dirt'), 1, '泥土捡进背包');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'pick'), '拾取音效');
  pos.x = keep.x; pos.y = keep.y; pos.z = keep.z; /* 复位共享玩家位 */
});

test('T12 挖掘行为链: tier 不足 — 挖不动就是真挖不动: 方块原地不动+不起蓄力+TTS 提示(2026-11-04 用户票)', () => {
  mem.clear();
  freshInit();
  holdOnly('pick_wood', 1, 120); /* 木镐 tier1 < 铁矿 tier2: drops:false = 挖不动(原「只碎不掉」废止) */
  const spot = findGrassSpot();
  api.setBlockRaw(spot.x, 24, spot.z, 0); /* 竖井直达铁矿(测试布景) */
  api.setBlockRaw(spot.x, 23, spot.z, 0);
  api.setBlockRaw(spot.x, 22, spot.z, api.B_IRON_ORE);
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: spot.x + 0.5, y: 24.5, z: spot.z + 0.5},
    dir: {x: 0, y: -1, z: 0}})};
  AdventureMode.onMouse(0, {x: spot.x, y: 22, z: spot.z, nx: 0, ny: 1, nz: 0});
  AdventureMode.update(0.01); /* 首帧: tier 门禁命中 — 不起蓄力只提醒 */
  assert.strictEqual(A.advMine.t, 0, '挖不动不起蓄力(t 恒 0)');
  assert.strictEqual(cell(spot.x, 22, spot.z), api.B_IRON_ORE, '方块原地不动(真挖不动)');
  for (let i = 0; i < 24; i++) AdventureMode.update(0.5); /* 按住 12s 也不破 */
  assert.strictEqual(cell(spot.x, 22, spot.z), api.B_IRON_ORE, '按住再久方块也不消失');
  assert.ok(!globalThis.Drops.list().some((d) => d.id === 'iron_ore'), 'tier 不足零掉落');
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ore'), 0, '背包没有铁矿石');
  assert.ok(spoken.some((s) => String(s).indexOf('更硬') >= 0), 'TTS 提示换更硬的镐子');
  clearAim();
});

test('T12 耐久政策: damageTool 归零 — remove 清槽 + 安抚 TTS + 空手(槽已空, MC 口径)', () => {
  mem.clear();
  freshInit();
  holdOnly('shovel_wood', 1, 1); /* 剩 1 耐久: 再挖一块即破板 */
  const spot = findGrassSpot();
  aimDownAt(spot);
  AdventureMode.onMouse(0, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 8 && cell(spot.x, 24, spot.z) !== 0; i++) AdventureMode.update(0.15);
  assert.strictEqual(cell(spot.x, 24, spot.z), 0, '破坏完成');
  assert.strictEqual(A.advGetInv().slots[0], null, '工具归零消失(remove 清槽)');
  assert.ok(spoken.some((s) => String(s).indexOf('再做一个') >= 0), '安抚 TTS(零惩罚哲学)');
  assert.ok(calls.some((c) => c[0] === 'setItem' && c[1] === null),
      '手持观感=空手(槽已空, 与 advHeldChanged 空槽同一口径)');
  clearAim();
});

test('手持一致: 选中槽 → Avatar 跟随(工具/方块/薄片 def, 空槽=空手)', () => {
  mem.clear();
  freshInit();
  const lastSet = () => calls.filter((c) => c[0] === 'setItem').pop();
  holdOnly('pick_wood', 1, 120); /* select(0) → onPick → advHeldChanged 全链 */
  assert.strictEqual(lastSet()[1], 'pick_wood', '选中工具 → 手持工具');
  holdOnly('planks', 5);
  assert.strictEqual(lastSet()[1], 'planks', '选中方块 → 手持方块本体(不再回落锄头)');
  holdOnly('apple', 2);
  assert.strictEqual(lastSet()[1], 'apple', '选中食物 → 手持薄片(不再回落锄头)');
  holdOnly(null);
  assert.strictEqual(lastSet()[1], null, '空槽 → 空手(MC 口径)');
});

test('手持一致: 放完最后一个方块 → 空手(advSyncHotbar 观感跟进, 修「人物仍举着已用完的方块」)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  const hitTop = {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0};
  holdOnly('dirt', 2);
  calls.length = 0; /* 滤掉选中链的 setItem, 只看放置后的观感 */
  AdventureMode.onMouse(2, hitTop);
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '还剩 1 个');
  assert.ok(calls.some((c) => c[0] === 'setItem' && c[1] === 'dirt'),
      '未放光: 手上仍是泥土(advSyncHotbar 重申, 同目标幂等)');
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0}); /* 瞄刚放的泥土顶 */
  assert.strictEqual(cell(spot.x, 26, spot.z), 2, '第二个泥土叠上去');
  assert.strictEqual(A.advGetInv().slots[0], null, '放光: 槽清空');
  assert.ok(calls.some((c) => c[0] === 'setItem' && c[1] === null),
      '放光: 手持观感回落空手(MC 口径, 不再举着已用完的方块)');
});

test('T12 放置行为链: 泥土/火把(顶+贴墙)/树苗 — 落点+背包 −1+记账; 违规落点 toast 拒绝', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  const hitTop = {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0};
  holdOnly('dirt', 3);
  calls.length = 0;
  AdventureMode.onMouse(2, hitTop);
  assert.strictEqual(cell(spot.x, 25, spot.z), 2, '泥土放草地顶(实心块贴面)');
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '背包 −1');
  assert.ok(calls.some((c) => c[0] === 'edit' && c[4] === 2), '放置记账走 editBlock seam');
  /* 火把 thin: 放在刚放的泥土顶 ok / 贴侧面也 ok(墙火把, wall 旗标) */
  holdOnly('torch', 3);
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0}); /* 泥土块顶面 */
  assert.strictEqual(cell(spot.x, 26, spot.z), api.B_TORCH, '火把放泥土顶 ok');
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '火把 −1');
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 1, ny: 0, nz: 0}); /* 贴侧面 → 墙火把收 */
  assert.strictEqual(cell(spot.x + 1, 25, spot.z), api.B_TORCH, '墙火把贴侧面落块');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '火把再 −1');
  assert.ok(calls.some((c) => c[0] === 'edit'), '贴墙放置同样记账');
  /* 拒绝路径: 落点非空气(叠放) → toast 拒绝不扣件 */
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 1, ny: 0, nz: 0});
  assert.ok(!calls.some((c) => c[0] === 'edit'), '落点非空气不落块');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '被拒不扣物品');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('放不了') >= 0), '拒绝 toast');
  /* 收拾布景, 树苗放置走干净草地 */
  api.setBlockRaw(spot.x, 25, spot.z, 0);
  api.setBlockRaw(spot.x, 26, spot.z, 0);
  api.setBlockRaw(spot.x + 1, 25, spot.z, 0);
  holdOnly('sapling', 1);
  AdventureMode.onMouse(2, hitTop);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_SAPLING, '树苗放草地顶');
  assert.strictEqual(A.advSaplings.size, 1, '树苗挂上 20s 计时');
});

test('T12 树苗关页兜底: 5s 节流窗口内关页 → onPageHide 落盘 → 重进树苗还在(2026-10 丢档修复)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('sapling', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_SAPLING, '树苗种下');
  AdventureMode.update(0.016); /* 关页前最后一帧: 时钟桩恒 0 → 5s 节流不触发 */
  assert.ok(!mem.has('adventure_world_save'), '节流窗口内世界档未落盘(关页丢档前提成立)');
  AdventureMode.onPageHide(); /* main.js pagehide 收口分发(不走 cleanup) */
  const saved = JSON.parse(mem.get('adventure_world_save'));
  assert.ok((saved.edits.home || []).some((e) => e[0] === spot.x + ',25,' + spot.z && e[1] === api.B_SAPLING),
      'onPageHide 已把树苗格落进世界档');
  freshInit(); /* 重进 */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_SAPLING, '重进树苗还在(不再丢档)');
  assert.strictEqual(A.advSaplings.size, 1, '计时重挂(重进重计 20s)');
});

test('T12 树苗生长链: 20s 到期长成树 + 逐块记账 + 重进树还在(计时不落盘不重挂)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('sapling', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advSaplings.size, 1, '计时挂表');
  for (let i = 0; i < 39; i++) AdventureMode.update(0.5); /* 19.5s: 未到期 */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_SAPLING, '19.5s 还是树苗');
  AdventureMode.update(0.5); /* 20s 到点 */
  assert.strictEqual(cell(spot.x, 25, spot.z), 5, '长成树干(SceneKit.tree 确定性外观)');
  assert.ok(cell(spot.x, 26, spot.z) === 5 || cell(spot.x, 26, spot.z) === 7, '树向上长');
  assert.strictEqual(A.advSaplings.size, 0, '到期移出计时 Map');
  AdventureMode.cleanup(); /* 落盘 */
  const saved = JSON.parse(mem.get('adventure_world_save'));
  const flat = (saved.edits.home || []).map((e) => e[0]);
  assert.ok(flat.includes(spot.x + ',25,' + spot.z), '树干格记账(edits 存差异)');
  freshInit(); /* 重进: 确定性重建 + edits 重放 */
  assert.strictEqual(cell(spot.x, 25, spot.z), 5, '重进树还在(不靠计时重演)');
  assert.strictEqual(A.advSaplings.size, 0, '长成的树不再是树苗, 不重挂计时');
});

/* ---------- 篝火 tracer 行为链(篝火票据 T-C1: 合成→放置即燃→侧账→燃尽消失) ----------
   合成链(图案/镜像/手位)由 craft-core.test 全套罩住, 本文件从放置起走模式整链:
   放置即燃(onPlaced→侧账满时长) → update gameplay 块同拍累喂(20tps 量化) →
   燃尽干净消失(方块 0/无掉落/台账删净/上方依附薄块随级联脱落) → 挖除删账。 */

test('T-C1 tracer 行为链: 放置即燃侧账满 6000 刻 → update 累喂整刻燃尽 → 方块干净消失无掉落台账删净', () => {
  mem.clear();
  freshInit();
  assert.ok(api.ITEMS.campfire, 'ITEMS.campfire 接线(三件漏一即红)');
  assert.ok(api.B_CAMPFIRE != null, 'B_CAMPFIRE 接线(config 两态行)');
  assert.ok(A.advCampfires && A.advCampfires.map instanceof Map,
      'advCampfires kit 实例经 AdventureMode.adv 导出(测试缝, advFurnace 同款)');
  const spot = findGrassSpot();
  holdOnly('campfire', 2); /* 合成产出 ×2(图案合成归 craft-core.test 全套) */
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '放置即燃: 燃烧态方块落格(零点燃步骤)');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '背包 −1');
  const entry = A.advCampfires.map.get(spot.x + ',25,' + spot.z);
  assert.ok(entry, '侧账建条(onPlaced 同缝, 树苗挂表同款)');
  assert.strictEqual(entry.left, 6000, '侧账=满时长 6000 刻(spec §3.3)');
  /* update 同拍累喂: 每帧 0.5s=10 刻(20tps 累积器量化), 599 帧后差 1 刻不燃 */
  for (let i = 0; i < 599; i++) AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '5990 刻: 火还在(整刻边界不提前燃)');
  assert.strictEqual(A.advCampfires.map.get(spot.x + ',25,' + spot.z).left, 10, '余量 10 刻(整刻零漂)');
  dropsState.spawned.length = 0;
  AdventureMode.update(0.5); /* 恰 6000 刻到点 */
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '燃尽: 方块消失(干净消失, spec §3.4)');
  assert.ok(calls.some((c) => c[0] === 'edit' && c[1] === spot.x && c[2] === 25 && c[3] === spot.z && c[4] === 0),
      '燃尽走编辑链收尾(editBlock+记账, 与挖掘同款——掉落除外)');
  assert.strictEqual(A.advCampfires.map.size, 0, '侧账删净(零残留)');
  assert.ok(!dropsState.spawned.some((d) => d.id === 'campfire'),
      '燃尽无掉落(⭐R1-06 PO 拍板: 推荐掉木炭被否)');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '背包无新增(消失不回物品)');
});

test('T-C1 燃尽级联: 篝火上方依附 thin 块随底座脱落(破坏侧既有机制零新增)', () => {
  mem.clear();
  freshInit();
  assert.ok(api.B_CAMPFIRE != null, 'B_CAMPFIRE 接线');
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  /* 布景: 篝火正上方一格火把(直写布景——火把 thin 依附判据进不了篝火顶,
     此格验收的是「燃尽收尾走级联链」既有机制本身, 布景构造不限放置路径) */
  api.setBlockRaw(spot.x, 26, spot.z, api.B_TORCH);
  for (let i = 0; i < 600; i++) AdventureMode.update(0.5); /* 6000 刻烧尽 */
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '篝火燃尽消失');
  assert.strictEqual(cell(spot.x, 26, spot.z), 0, '上方依附 thin 块随之脱落(级联照常)');
});

test('T-C1 挖除删账: 燃尽前挖走篝火 → 方块消失+侧账同步删条+回收篝火×1' +
    '(T-C3 翻新: 两态行配 drop, 旧「无回收」断言随行为翻转)', () => {
  mem.clear();
  freshInit();
  assert.ok(api.B_CAMPFIRE != null, 'B_CAMPFIRE 接线');
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advCampfires.map.size, 1, '前置: 侧账在册');
  dropsState.spawned.length = 0;
  /* 破坏 seam 直调(退炉钩同缝先例: 挖掘/TNT 同路, 破坏钩在 advMarkEdit presence Map) */
  A.advBreakBlock(spot.x, 25, spot.z, api.B_CAMPFIRE, {time: 0, drops: true});
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '挖走: 方块消失');
  assert.strictEqual(A.advCampfires.map.size, 0, '侧账同步删条(挖除走 advMarkEdit seam)');
  assert.strictEqual(dropsState.spawned.filter((d) => d.id === 'campfire').length, 1,
      '挖掘回收: campfire 掉落恰一条(T-C3 翻新——原「两态行不配 drop」已由 T-C3 配回收行, 裁决记录见票回执)');
  assert.strictEqual(dropsState.spawned.find((d) => d.id === 'campfire').n, 1,
      '保底 1 零加成(非木炭, PO 拍板沿用)');
});

test('T-C1 合成计数: craft_campfire 经通用 counts 通道自动累加(账照记) · 零任务消费(核心任务表零引用)', () => {
  mem.clear();
  freshInit();
  assert.ok(api.ITEMS.campfire, 'ITEMS.campfire 接线(前置)');
  A.advOnCraft({item: 'campfire', n: 2, leftover: 0}); /* 合成事件入口(advOnCraft 通用记账) */
  assert.strictEqual(A.ADV.quest.counts.craft_campfire, 2,
      '通用链件数口径 +2(一炉两件; spec 3.2 验收「=1」按产 1 假设写死, 件/次单位出入见回执请示)');
  /* 零消费(⭐R1-13 纯玩具无任务): 核心任务表零引用——二期免费台账只记不判 */
  const acSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'adventure-core.js'), 'utf8');
  assert.ok(!acSrc.includes('craft_campfire'), 'adventure-core 任务表零引用 craft_campfire');
});

/* ---------- 篝火 T-C3: 水浇熄灭/点击重燃/挖掘回收(模式整链, campfire-spec §3.4) ----------
   纯函数几何/话术在 adventure-core.test, kit 接线在 campfire-kit.test, 本文件走
   模式整链: 放置→水浇(editBlock 世界缝)→update 同拍浇熄→空手点击重燃→水邻再熄
   (自然因果)→两态挖掘回收。 */

test('T-C3 水浇整链: 放置即燃 → 邻格水(editBlock 缝) → update 下一拍浇熄 — 熄灭态落格+侧账删条+编辑链记账+零掉落', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 放置即燃');
  assert.strictEqual(A.advCampfires.map.size, 1, '前置: 侧账在册');
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER); /* 南邻水浇(世界编辑缝) */
  dropsState.spawned.length = 0;
  AdventureMode.update(0.5); /* 一帧至多 10 刻: 浇熄判定在第一刻 */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '浇熄: 熄灭态落格(id 互换, spec §3.4)');
  assert.strictEqual(cell(spot.x, 25, spot.z + 1), api.B_WATER, '水保留(浇熄不是吸水)');
  assert.strictEqual(A.advCampfires.map.size, 0, '侧账删条(熄灭态零侧账)');
  assert.ok(calls.some((c) => c[0] === 'edit' && c[1] === spot.x && c[2] === 25 &&
      c[3] === spot.z && c[4] === api.B_CAMPFIRE_OUT),
  'id 互换走编辑链记账(与燃尽收尾同缝)');
  assert.strictEqual(dropsState.spawned.length, 0, '浇熄零掉落(两态互换非挖掘回收)');
});

test('T-C3 点击重燃整链: 半烧→浇熄→空手点击 — 燃烧态落格+侧账满时长重建(非余量)+话术逐字 · 水仍邻接下一拍再熄(自然因果)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 375; i++) AdventureMode.update(0.5); /* 半烧 ~3000 刻(远不及 6000 燃尽) */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 半烧仍在燃');
  assert.ok(A.advCampfires.map.get(spot.x + ',25,' + spot.z).left < 6000, '前置: 余量已亏(半烧)');
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '前置: 浇熄');
  holdOnly(null); /* 空手点击(TNT 空手先例: 手持任意口径, 重燃不扣件) */
  spoken.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '重燃: 燃烧态落格(id 互换)');
  assert.strictEqual(A.advCampfires.map.get(spot.x + ',25,' + spot.z).left, 6000,
      '侧账满时长重建(非余量续算, 重燃=新的一炉)');
  assert.ok(spoken.some((s) => String(s).includes('点一下，就能再点着的火堆')),
      '话术逐字(重燃引导定稿, advCampfireRelightHint 消费)');
  assert.strictEqual(A.advGetInv().slots[0], null,
      '重燃零扣件(空手可点)');
  AdventureMode.update(0.5); /* 水仍邻接 */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '水仍邻接: 重燃后下一拍再熄(自然因果零防呆)');
  assert.strictEqual(A.advCampfires.map.size, 0, '再熄删条');
});

test('T-C3-R1 重燃话术视觉通道: hint-bubble 双行气泡(name 金大+desc 白小) · 零 toast · TTS 通道零改动(评审 SPEC-1)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '前置: 浇熄成熄灭态');
  holdOnly(null);
  spoken.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 重燃成功(因果链既有断言原样)');
  /* 视觉通道: 单例 div.hint-bubble 挂 body, 双行 markup=<b>名</b><i>desc</i>
     (mode-kit §②两通道分工: toast 承载系统消息, 气泡承载物品认知——重燃提示是
     「物品认知」教学面, ADR 0018 可供性, 评审裁定走气泡); 3.2s 淡出档复用
     mode-kit 渲染路径(时点行为归 mode-kit.test 既有断言, 此处不重复计时) */
  const bubble = docBody.children.find((c) => c.classList.contains('hint-bubble'));
  assert.ok(bubble, '重燃同拍出现提示气泡(div.hint-bubble 挂 body)');
  assert.strictEqual(bubble.innerHTML,
      '<b>' + api.BLOCKS[api.B_CAMPFIRE_OUT].name + '</b><i>点一下，就能再点着的火堆</i>',
      '双行全消费: name 金大字+desc 白小字(ItemHint 形态, advCampfireRelightHint 单源)');
  assert.strictEqual(+bubble.style.opacity, 1, '气泡即刻可见');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).includes('点一下')),
      '视觉通道零 toast(旧通道退役, 零双通道并发出声)');
  assert.ok(spoken.some((s) => String(s).includes('点一下，就能再点着的火堆')),
      'TTS 通道零改动(advSpeak 照旧, 视觉/语音双通道同拍)');
});

test('T-C10b 放置失败话术通道(定稿 v1.6 §6.5-3): 篝火失败同拍 hint-bubble 双行气泡+TTS 全文逐字含「哦」 · 零 toast(仅 toast=不符)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  globalThis.editBlock(spot.x, 24, spot.z, api.B_WATER); /* 地表换水: 支承门拒绝(五类失败①同门) */
  spoken.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '落点仍是空气(拒绝零世界变化)');
  /* 视觉通道(mode-kit §② 两通道分工: toast 承载系统消息/气泡承载物品认知——
     篝火失败句=教学面归气泡, T-C10b 接线): 单例 div.hint-bubble 挂 body+双行 markup */
  const bubble = docBody.children.find((c) => c.classList.contains('hint-bubble'));
  assert.ok(bubble, '失败同拍出现教学气泡(div.hint-bubble 挂 body)');
  assert.strictEqual(bubble.innerHTML, '<b>篝火</b><i>要放在结实的东西上面哦</i>',
      '双行全消费: name「篝火」+desc 逐字(v1.6 §6.5-3 通道断言)');
  assert.ok(spoken.some((s) => String(s) === '篝火要放在结实的东西上面哦'),
      'TTS 全文逐字含句尾「哦」(SpeechKit 消费, 无拼名)');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).includes('结实')),
      '篝火句零 toast(通道退役, 仅 toast=不符)');
});

test('T-C3 挖掘回收整链: 燃烧态/熄灭态挖走均还篝火×1 — 燃烧态挖走侧账删条(保底 1 零加成, 非木炭)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  /* 燃烧态 */
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  dropsState.spawned.length = 0;
  A.advBreakBlock(spot.x, 25, spot.z, api.B_CAMPFIRE, {time: 0, drops: true});
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '燃烧态挖走: 方块消失');
  assert.strictEqual(A.advCampfires.map.size, 0, '侧账同步删条(advMarkEdit seam)');
  const got = dropsState.spawned.filter((d) => d.id === 'campfire');
  assert.strictEqual(got.length, 1, '燃烧态回收: campfire 掉落恰一条');
  assert.strictEqual(got[0].n, 1, '保底 1 零加成(恒 1 件, 非木炭)');
  /* 熄灭态 */
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '前置: 浇熄成熄灭态');
  dropsState.spawned.length = 0;
  A.advBreakBlock(spot.x, 25, spot.z, api.B_CAMPFIRE_OUT, {time: 0, drops: true});
  const got2 = dropsState.spawned.filter((d) => d.id === 'campfire');
  assert.strictEqual(got2.length, 1, '熄灭态同款回收(烧剩价值保留)');
  assert.strictEqual(got2[0].n, 1, '熄灭态保底 1');
});

/* ---------- 篝火 T-C9: 世界特效触发接线(模式整链, UI 定稿 §5/§5.10) ----------
   纯逻辑面在 campfire-fx-core.test, 本文件走模式挂缝: 特效触发点直接挂 C3 已建缝
   (advPlaceKit onPlaced 即燃/onCampfireRelit 重燃/advCampfires opts onQuench 浇熄/
   onBurnout 燃尽/advMarkEdit drop 挖掘缝), 装配面驱动 A.advCampfireFx 管理器。
   句柄生命周期(开/三态摘/clear/悬空无害)与观感参数由核心测试守门, 这里只证
   「谁在何时调」——C3 缝同拍触发 + 行为红线面(零震屏碎块/点燃恰 1 次〔T-C11
   翻新: 原「零 campfire 音效字面量」守门随登记接线翻新, 见 T-C11 段〕/
   渐弱零 UI 倒计时件)。 */

/* 导出缝守卫: 绿方未落地时红因=AssertionError(非 TypeError 装具炸, conventions §7.4 红因分类) */
function fxMgr() {
  assert.ok(A.advCampfireFx && typeof A.advCampfireFx.open === 'function',
      'advCampfireFx 管理器经 adv 测试缝导出(advCampfires 同款, T-C9 新测试缝)');
  return A.advCampfireFx;
}

test('T-C9 放置即燃: fx 三发射器在册(句柄开) · 零 kick/零 debris · 点燃恰 1 次' +
    '(T-C11 守门翻新: 登记后接线才合法, 原零调用断言随票翻新为恰 1 次)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 放置即燃(T-C1 链)');
  fxMgr();
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), true,
      'fx 开: 三发射器在册(放置=开, UI 定稿 §5.1 句柄制)');
  const e = A.advCampfireFx.emitters(spot.x, 25, spot.z);
  assert.ok(e && e.flame && e.smoke && e.vortex && e.column,
      '火苗/烟/旋涡/柔柱四件快照在册(§5.1 五件套之常驻三件+柔柱)');
  assert.ok(!calls.some((c) => c[0] === 'kick' || c[0] === 'debris'),
      '点燃零震屏零碎块(§5.5-4 禁用: kick/debrisBurst)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'campfire_lit').length, 1,
      '点燃恰 1 次(放置成功同拍, spec §3.7; 声本体 campfire_lit=T-C11 登记+接线)');
  assert.ok(!calls.some((c) => c[0] === 'sfx' && String(c[1]).indexOf('campfire_') === 0 && c[1] !== 'campfire_lit'),
      '放置场景零其他 campfire 声(零燃尽声零第三声, R1-15)');
});

test('T-C9 水浇同拍摘柱: 放置→邻水→update 一帧 — fx 即刻摘(零残帧)+白汽 4 粒在册', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '前置: 浇熄落格(T-C3 链)');
  fxMgr();
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), false,
      'fx 即刻摘(浇熄=摘, onQuench 缝同拍)');
  const now = A.advCampfireFx.particles(spot.x, 25, spot.z);
  assert.strictEqual(now.flame.length + now.smoke.length + now.vortex.length, 0,
      '零火苗残帧(§5.7-3 三发射器即刻摘除)');
  assert.strictEqual(now.transients.filter((t) => t.kind === 'steam').length, 4,
      '白汽 4 粒在册(§5.7-2 一缕白汽)');
});

test('T-C9 点击重燃: fx 恢复且渐起重爬(rateScale 归 0 起步) — place-kit onCampfireRelit 缝同拍', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  AdventureMode.update(0.5);
  fxMgr();
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), false, '前置: 浇熄已摘柱');
  holdOnly(null);
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 重燃落格(T-C3 链)');
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), true,
      'fx 重开(重燃=新的一炉, onCampfireRelit 缝同拍)');
  assert.strictEqual(A.advCampfireFx.emitters(spot.x, 25, spot.z).flame.rateScale, 0,
      '渐起重爬(点燃过渡 §5.5 置燃共用, 非续旧相位)');
});

test('T-C9 燃尽: 6000 刻烧尽 — fx 摘+轻灰 pop+尾烟 3 粒 · 再 2s 粒子全清(onBurnout 缝同拍)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 599; i++) AdventureMode.update(0.5);
  AdventureMode.update(0.5); /* 恰 6000 刻燃尽(T-C1 链同款喂刻) */
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '前置: 燃尽方块消失');
  fxMgr();
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), false,
      'fx 摘(燃尽=摘, onBurnout 缝同拍)');
  const now = A.advCampfireFx.particles(spot.x, 25, spot.z);
  const pop = now.transients.find((t) => t.kind === 'pop');
  assert.ok(pop && pop.color === '#d6d2c8', '轻灰 pop 在册(§5.6-2 轻轻散掉)');
  assert.strictEqual(now.transients.filter((t) => t.kind === 'tailSmoke').length, 3,
      '尾烟恰 3 粒(§5.6-3 一撮)');
  for (let i = 0; i < 4; i++) AdventureMode.update(0.5); /* 2.0s 渐熄尾巴 */
  const after = A.advCampfireFx.particles(spot.x, 25, spot.z);
  assert.strictEqual(after.flame.length + after.smoke.length + after.vortex.length, 0,
      '≤2s 粒子全清(§5.6-1 无残影帧)');
});

test('T-C9 挖掘: fx 即刻摘零过渡(advMarkEdit seam) — 零 pop 零白汽零尾烟', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  dropsState.spawned.length = 0;
  A.advBreakBlock(spot.x, 25, spot.z, api.B_CAMPFIRE, {time: 0, drops: true});
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '前置: 挖走(T-C3 链)');
  fxMgr();
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), false,
      'fx 即刻摘(挖掘=摘, advMarkEdit seam 同拍)');
  assert.strictEqual(A.advCampfireFx.particles(spot.x, 25, spot.z).transients.length, 0,
      '零过渡零 pop(挖掘是回收非事件, §5.1)');
});

/* ---------- 篝火 T-C11: 音效登记与接线(模式整链, spec §3.7+UI 定稿 §7) ----------
   声本体两行登记(js/audio-registry.js, 逐格断言归 audio-registry.test), 触发点
   接线按 spec §11 排进本票: lit=放置成功/熄灭态重燃成功同拍(两锚共用一键);
   out=方块移除帧(侧账归零→editBlock 移除同一帧=spec §3.7「消失瞬间」精确语义,
   不等 §5.6-1 发射器渐熄/粒子清尾观感尾巴)。通道=advSfx 媒体缝(GLOSSARY
   advProfile 词条「壳内直接调用点全量经薄包装路由」; dev 静默经 profile 置换,
   体验馆同装配零分支——showroom-mode.test 体验馆同口径段锁通道面)。
   红线面: 零循环燃烧声/事件 TTS 零条目(R1-15)/浇熄缺省不配声(§7.2)。 */

test('T-C11 放置/浇熄/重燃三场景恰 1 次: lit=放置+重燃同拍各 1 · 浇熄零声零播报(缺省不配声 §7.2) · 重燃 TTS 恰既有话术 1 条(零新增)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 放置即燃(T-C1 链)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'campfire_lit').length, 1,
      '点燃恰 1 次(放置成功同拍, spec §3.7「点燃 1 声(放置/重燃同点)」)');
  assert.strictEqual(calls.filter((c) => c[0] === 'speak').length, 0,
      '放置零 TTS(事件播报零条目, R1-15)');
  /* 浇熄: 邻水→下一刻转熄灭态——缺省不配声不播报(§7.2 不做清单, lava_hiss 复用与否列 §9.2-1 非本票) */
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '前置: 浇熄成熄灭态(T-C3 链)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && String(c[1]).indexOf('campfire') === 0).length, 0,
      '浇熄零 campfire 声(不新增浇熄音效, §7.2/§9.2-1)');
  assert.strictEqual(spoken.length, 0, '浇熄零播报(事件 TTS 零条目, R1-15)');
  /* 重燃: 空手点击熄灭态→燃烧态——lit 恰 1 次(与放置共用一键 §7.1 触发列), TTS 恰既有教学话术 */
  holdOnly(null);
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 重燃成功(T-C3 链)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'campfire_lit').length, 1,
      '重燃点燃恰 1 次(熄灭态点击重燃成功同拍, 与放置同键共用)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && String(c[1]).indexOf('campfire') === 0).length, 1,
      '重燃场景 campfire 声总账恰 1(lit 本体, 零第二声)');
  assert.strictEqual(spoken.length, 1,
      '重燃 TTS 恰 1 条=既有教学话术(T-C3 既有条目非事件播报——本票零新增 TTS 条目)');
});

test('T-C11 燃尽恰 1 次+长站火边零循环: 5990 刻燃烧期仅放置 1 lit 零 out · 燃尽帧 out 恰 1 与 editBlock 移除同帧 · 全生命周期总账恰 2', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  /* 长站火边: 599 帧=5990 刻(299.5s 游戏时)——循环燃烧声 R1-15 负断言(全程只此放置 1 声) */
  for (let i = 0; i < 599; i++) AdventureMode.update(0.5);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 5990 刻火还在(T-C1 整刻边界)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'campfire_lit').length, 1,
      '燃烧期 lit 恰 1(放置帧, 不重复=零循环燃烧声)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'campfire_out').length, 0,
      '燃烧期零 out(燃尽声只在消失瞬间)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && String(c[1]).indexOf('campfire') === 0).length, 1,
      '长站火边 campfire 声总账恰 1(R1-15 零循环声可证: 299.5s 仅 1 声)');
  /* 燃尽帧: 侧账归零→editBlock 移除同一帧触发(施工注记精确语义, 不等 §5.6-1 观感尾巴) */
  const from = calls.length;
  AdventureMode.update(0.5);
  const frame = calls.slice(from);
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '燃尽: 方块移除(spec §3.7「消失瞬间」)');
  assert.ok(frame.some((c) => c[0] === 'edit' && c[1] === spot.x && c[2] === 25 && c[3] === spot.z && c[4] === 0),
      '燃尽帧内 editBlock 移除(T-C1 既有断言同款证据)');
  assert.strictEqual(frame.filter((c) => c[0] === 'sfx' && c[1] === 'campfire_out').length, 1,
      '燃尽恰 1 次且在移除帧(与 editBlock 移除同一同步帧, 施工注记=UI 定稿 §5.6-5「同拍」)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && String(c[1]).indexOf('campfire') === 0).length, 2,
      '全生命周期 campfire 声总账恰 2(lit 1+out 1, spec §3.4 拍板口径「点燃 1 声+燃尽 1 声」)');
});

test('T-C11 三锚窗口零播报面+字面量归属(R1-15 静态网+源码切片, T-G05 先例): campfire_lit 恰在 onPlaced+onCampfireRelit 体窗口 · ' +
    'campfire_out 恰在 onBurnout 体窗口(移除帧同体) · onPlaced/onBurnout 窗口零 advSpeak 零 kitHintShow · ' +
    'onCampfireRelit 窗口 advSpeak 恰 1(既有话术)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const cut = (anchor, close, tag) => {
    const s = src.indexOf(anchor);
    assert.ok(s >= 0, '锚定位: ' + tag);
    const e = src.indexOf(close, s);
    assert.ok(e > s, '体闭合定位: ' + tag);
    return src.slice(s, e);
  };
  const placed = cut('onPlaced: (blockId, x, y, z) => {', '\n  },', 'onPlaced');
  const relit = cut('onCampfireRelit: (x, y, z) => {', '\n  },', 'onCampfireRelit');
  const burnout = cut('onBurnout: (x, y, z, k) => {', '\n  }});', 'onBurnout');
  const litTok = 'advSfx(\'campfire_lit\')';
  const outTok = 'advSfx(\'campfire_out\')';
  assert.strictEqual(placed.split(litTok).length - 1, 1, '放置窗口 campfire_lit 恰 1 处(放置成功同拍)');
  assert.strictEqual(relit.split(litTok).length - 1, 1, '重燃窗口 campfire_lit 恰 1 处(重燃成功同拍, 与放置同键共用)');
  assert.strictEqual(burnout.split(outTok).length - 1, 1,
      '燃尽窗口 campfire_out 恰 1 处(onBurnout 体=editBlock 移除同一同步体=移除帧精确语义)');
  assert.ok(placed.indexOf('advSpeak') < 0 && placed.indexOf('kitHintShow') < 0,
      '放置窗口零 TTS 零气泡(点燃事件播报零条目, R1-15)');
  assert.ok(burnout.indexOf('advSpeak') < 0 && burnout.indexOf('kitHintShow') < 0 && burnout.indexOf('advToast') < 0,
      '燃尽窗口零 TTS 零气泡零 toast(燃尽事件播报零条目, R1-15)');
  assert.strictEqual(relit.split('advSpeak(').length - 1, 1,
      '重燃窗口 advSpeak 恰 1 条(既有教学话术, 本票零新增播报)');
});

test('T-C9 渐弱期: 烧至剩余 ≤600 刻窗内 — 火苗降档气柱满额 · 零话术新增(禁 UI 倒计时件)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 545; i++) AdventureMode.update(0.5); /* 5450 刻: 余 550 刻(<600 渐弱窗内) */
  const entry = A.advCampfires.map.get(spot.x + ',25,' + spot.z);
  assert.ok(entry && entry.left === 550, '前置: 余量 550 刻(渐弱窗内, 整刻零漂)');
  spoken.length = 0;
  calls.length = 0;
  fxMgr();
  const e = A.advCampfireFx.emitters(spot.x, 25, spot.z);
  assert.ok(e.flame.rateScale < 1 && e.flame.rateScale >= 0.4,
      '火苗降档中(§5.8 线性降至 40% 的窗内值)');
  assert.strictEqual(e.smoke.rateScale, 1, '烟量不变(§5.8)');
  assert.strictEqual(e.column.opacityScale, 1, '气柱观感不衰减(§5.8/ADR 0017 相容)');
  AdventureMode.update(0.5);
  assert.strictEqual(spoken.length, 0, '渐弱期零话术(无任何 UI 倒计时/进度条式表达)');
  assert.ok(!calls.some((c) => c[0] === 'sfx'), '渐弱期零音效(渐弱只发生在世界内火焰本身)');
});

test('T-C9 clear 连带清场: init 复位(reset 缝)后 fx 零残留 — 切模式/重进场纪律', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  fxMgr();
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), true, '前置: fx 在册');
  freshInit(); /* init 链 advCampfires.reset() 同缝(T-C1: 台账复位) */
  assert.strictEqual(A.advCampfireFx.active(spot.x, 25, spot.z), false,
      'clear 连带清场(UI 定稿 §5.1: clear 模式切换连带清场)');
  assert.strictEqual(A.advCampfireFx.particles(spot.x, 25, spot.z).flame.length, 0,
      '粒子零残留(§5.10 切模式 Fx.clear 后零残留)');
});

/* ---------- 篝火 T-C4: 烫伤模式层(玩家结算+怪物同规则, campfire-spec §3.6, ADR 0019) ----------
   引擎只报事件(spec §6-2: emit 时点在 voxel.test 钉死), 本组只测模式行为面:
   消费 fireTick → advEnvHurt(CAMPFIRE.burnHp) 原值直扣不经甲(D8, 摔落/岩浆
   同通道) · 零 TTS 零 toast(安静的环境反馈, 受击音照走既有 hurt 通道) ·
   血尽走现有零惩罚死亡(不开第二套血尽语义) · 怪物同节拍同伤害(结算归模式层
   怪物更新, R2-2 防御工事玩法; 烫死零击杀归属, 掉落归 mobs.js onDeath 现有链
   — 本装具不触发该回调, 模式层零代发即无 spawn 记账) · 事件注入=直写 vm 域
   worldEvents 真对象(T-G05 同款, 模式层测试不跑引擎物理步); 块首归零防残留。 */

/* T-C4 事件注入: 模拟引擎 fireTick 置位(voxel.js 计息到点同帧语义) */
function fireEvt() {
  api.worldEvents.fireTick = true;
}

test('T-C4 玩家烫伤: fireTick 消费 → 每拍扣 1 血原值直扣 · 消费即清 · 零 TTS 零 toast 受击音照走', () => {
  mem.clear();
  freshInit();
  api.worldEvents.fireTick = false;
  assert.strictEqual(api.CAMPFIRE.burnTick, 20, '参数锚: 节拍 20 刻=1s(spec §3.9 拍板锚, GLIDE.sink 对账同款)');
  assert.strictEqual(api.CAMPFIRE.burnHp, 1, '参数锚: 每拍 1 血(spec §3.9 初值, 微调不判变更但须同步本锚)');
  const pe = A.advGetPEnt();
  const hp0 = pe.hp;
  fireEvt();
  spoken.length = 0; calls.length = 0; /* T-G05 同款双清(:5947): 吞掉 init 欢迎语音/toast 残留, 断言面只看本拍 */
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 1, '一拍扣 1 血(§3.9 初值, 环境伤原值直扣 D8)');
  assert.strictEqual(A.ADV.player.hp, hp0 - 1, '账本同步(头顶血条重绘依据)');
  assert.strictEqual(api.worldEvents.fireTick, false, '事件消费即清(T-G05 land 同款契约)');
  assert.strictEqual(spoken.length, 0, '零 TTS(安静的环境反馈 — 无「好烫」类播报)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hurt'),
      '受击音照走(既有 hurt 通道, UI 定稿 §8-6 零新增)');
  assert.ok(!calls.some((c) => c[0] === 'toast'), '零 toast 播报');
  fireEvt();
  calls.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 2, '两拍两血(站 2.1s 扣 2 的模式面; 节拍边界 emit 在 voxel.test 可证)');
  AdventureMode.cleanup();
});

test('T-C4 全身钻甲不折减: 环境伤原值直扣不经甲(D8) — 四件钻甲在身穿戴仍扣满 1 血', () => {
  mem.clear(); /* 测试隔离(armor 键跨测试泄漏防法, 装备 T9 同款手法) */
  freshInit();
  api.worldEvents.fireTick = false;
  const inv = A.advGetInv();
  inv.slots[5] = api.mkStack('helmet_diamond');
  inv.slots[6] = api.mkStack('chestplate_diamond');
  inv.slots[7] = api.mkStack('leggings_diamond');
  inv.slots[8] = api.mkStack('boots_diamond');
  for (let s = 5; s <= 8; s++) A.advTryWearSlot(s); /* 免选中指定槽穿上(装备页同链) */
  const w = A.advWornState();
  assert.ok(w.helmet && w.chestplate && w.leggings && w.boots,
      '前置: 四件钻甲全在身(armor pts 3+8+6+3>0, 折减通道若被误走必可见)');
  const pe = A.advGetPEnt();
  const hp0 = pe.hp;
  fireEvt();
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 1, '钻甲不折减: 仍扣满 1 血(环境伤不经 advArmorFold 折算漏斗)');
  assert.strictEqual(api.worldEvents.fireTick, false, '消费即清');
  /* 尾部卫生: 脱甲回包再落盘, 防四件钻甲顺存档泄入后续测试(armor 键持久化,
     装备 T9 注同款顾虑); 再清 mem 双保险 */
  A.advWornTakeOff('helmet');
  A.advWornTakeOff('chestplate');
  A.advWornTakeOff('leggings');
  A.advWornTakeOff('boots');
  AdventureMode.cleanup();
  mem.clear();
});

test('T-C4 烫至血尽: 走现有死亡流程 — 重生血 5+背包全保留(D 稿 S-1, 不开第二套血尽语义)', () => {
  mem.clear();
  freshInit();
  api.worldEvents.fireTick = false;
  const inv = A.advGetInv();
  inv.slots[3] = api.mkStack('leather'); /* 塞一件物品看守背包(死亡零惩罚) */
  const before = api.serialize(inv);
  const pe = A.advGetPEnt();
  pe.hp = 1;
  A.ADV.player.hp = 1; /* 濒死直驱(账本与实体同源口径) */
  const births = calls.filter((c) => c[0] === 'spawn').length; /* init 落位那记(基线) */
  fireEvt();
  AdventureMode.update(1 / 60);
  assert.ok(calls.filter((c) => c[0] === 'spawn').length > births,
      '血尽走 advPlayerDied(重生落位, 现有流程 — 与 init 落位区分的增量记账)');
  assert.strictEqual(pe.hp, 5, '重生血 5(死亡代价口径, D 稿 S-1)');
  assert.deepStrictEqual(api.serialize(A.advGetInv()), before, '装备背包全保留(零掉落)');
  assert.strictEqual(api.worldEvents.fireTick, false, '致死事件照常消费即清');
  AdventureMode.cleanup();
});

test('T-C4 怪物同规则: 踩燃烧篝火 0.9s 零拍 · 续站至 2.1s 恰两拍(零击退零归属参数) · 离火清零再踩从零起拍', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '前置: 燃烧态在册(T-C3 同链放置)');
  globalThis.yaw = 0;
  globalThis.pos.x = 100; globalThis.pos.y = 25; globalThis.pos.z = 100; /* 玩家停远(距 spot≥70>索敌圈): 怪不索敌不移动 */
  const mob = mkAdvMob('zombie', spot.x + 0.5, 26, spot.z + 0.5,
      {__nightHome: {x: spot.x + 0.5, z: spot.z + 0.5}, attackCd: 99}); /* 家锚=脚下(distHome=0)站桩(索敌测试同款) */
  listResult = [mob];
  nextHit = {hp: 29, dead: false, freshDead: false}; /* 非致命脚本 */
  for (let i = 0; i < 54; i++) AdventureMode.update(1 / 60); /* 0.9s */
  assert.ok(!moveLog.some((e) => e.m === mob), '前置: 怪站桩不动(超圈不索敌, 火上位置不漂移)');
  assert.strictEqual(hitLog.filter((h) => h.m === mob).length, 0,
      '0.9s 零拍(接触不满节拍不烫, ADR 0019 — 与玩家同门)');
  for (let i = 0; i < 72; i++) AdventureMode.update(1 / 60); /* 续站至 2.1s */
  const beats = hitLog.filter((h) => h.m === mob);
  assert.strictEqual(beats.length, 2, '2.1s 恰两拍(每满 1s 一拍, 怪物与玩家同节拍 R2-2)');
  assert.ok(beats.every((h) => h.dmg === 1 && h.kdx === 0 && h.kdz === 0 && h.kpow === 0),
      '每拍 dmg=1(§3.9 burnHp 初值)+零击退零归属(Mobs.hit 后三参全零)');
  mob.pos.x = spot.x + 2.5; /* 挪离火格(支撑格非燃烧篝火) */
  for (let i = 0; i < 54; i++) AdventureMode.update(1 / 60); /* 离火 0.9s */
  assert.strictEqual(hitLog.filter((h) => h.m === mob).length, 2,
      '离火段零事件(离火即刻清零, 计数冻结在 2)');
  mob.pos.x = spot.x + 0.5; /* 再踩回火顶 */
  for (let i = 0; i < 66; i++) AdventureMode.update(1 / 60); /* 1.1s */
  assert.strictEqual(hitLog.filter((h) => h.m === mob).length, 3,
      '再踩 1.1s 恰第三拍(从零起拍; 残留 0.9+1.1 会伪两拍共 4 记)');
  listResult = [];
  AdventureMode.cleanup();
});

test('T-C4 怪物烫死: 血尽走 Mobs.hit 现有死亡返回 — 零击杀记账(killCount 不动/无击杀 toast) · 掉落链触发 · 死后零参与', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  globalThis.yaw = 0;
  globalThis.pos.x = 100; globalThis.pos.y = 25; globalThis.pos.z = 100;
  const mob = mkAdvMob('zombie', spot.x + 0.5, 26, spot.z + 0.5,
      {__nightHome: {x: spot.x + 0.5, z: spot.z + 0.5}, attackCd: 99});
  listResult = [mob];
  nextHit = {hp: 0, dead: true, freshDead: true}; /* 致死脚本: 首拍到点即死 */
  let burnDeathProbe = null;
  mobsState.deathCbs.push((m) => {
    burnDeathProbe = m; /* 探针: onDeath 掉落链触发记录(票尾验收子句「烫死照常掉落」的链侧证) */
  });
  for (let i = 0; i < 66; i++) AdventureMode.update(1 / 60); /* 1.1s: 首拍结到即死 */
  assert.strictEqual(hitLog.filter((h) => h.m === mob).length, 1,
      '前置: 烫死一拍结到(结算走 Mobs.hit 现有死亡返回, 掉落归 mobs.js onDeath 现有链)');
  assert.ok(burnDeathProbe === mob,
      '烫死触发 onDeath 掉落链(与战斗死同走 freshDead 触链, 参数=实体 m — 零归属特判只挡记账链 advOnKill, 不挡掉落链)');
  assert.strictEqual(A.ADV.killCount, 0, '零击杀记账(环境烫死无归属, 不走 advOnKill)');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('击杀') >= 0),
      '无击杀 toast(零归属特判 R2-2)');
  hitLog.length = 0;
  for (let i = 0; i < 72; i++) AdventureMode.update(1 / 60); /* 死后仍站火上 1.2s */
  assert.strictEqual(hitLog.filter((h) => h.m === mob).length, 0,
      '死后零参与(尸体不再结算烫伤)');
  listResult = [];
  AdventureMode.cleanup();
});

test('T-H04 食物链(P4): 长按吃 — 按下起步零消耗(轻点不再立即进食 D9), 按住 HUNGER.eatS 完成: hunger+food 不回 HP(spec §3.6/§4.3)', () => {
  mem.clear();
  freshInit();
  A.advGetPEnt().hp = 20;
  A.ADV.player.hp = 20; /* 账本与实体同源(死亡政策口径) */
  A.ADV.player.hunger = 10; A.ADV.player.sat = 2; /* 非满饥饿(排除饱腹禁食前置) */
  holdOnly('apple', 2);
  spoken.length = 0;
  /* eatS=1.6s=32 刻(config HUNGER.eatS, research §6); 数值实现期可调——
     帧预算按 0.05s×31=1.55s(<eatS 不完成)与 ×33=1.65s(≥eatS 完成)夹逼 */
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0}); /* 按下: 起步进食, 不立即完成 */
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '按下起步: 零消耗(轻点不再立即进食, D9)');
  assert.strictEqual(A.ADV.player.hunger, 10, '起步拍三值不动(进度未满)');
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放——红期残留 advMouseHeld 会污染后续测试(最小复现 [F4+TNT]) */
    AdventureMode.onHold(true); /* 按住(桌面 mousedown 保持/触屏 mkHoldMine 同缝, advMouseHeld 轨道) */
    for (let i = 0; i < 31; i++) AdventureMode.update(0.05); /* 1.55s < eatS: 未完成 */
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '按住不足 eatS: 零消耗(1.55s<1.6s, research §6)');
    for (let i = 0; i < 2; i++) AdventureMode.update(0.05); /* 累计 1.65s ≥ eatS: 完成 */
    assert.strictEqual(A.advGetInv().slots[0].n, 1, '长按满 eatS: 完成, 吃掉 1 个');
    assert.strictEqual(A.ADV.player.hunger, 14, '苹果 hunger+4(10→14, spec §4.3/research §7 正典)');
    assert.ok(Math.abs(A.ADV.player.sat - 4.4) < 1e-9, 'sat=min(2+2.4, 14)=4.4(上限规则, spec §4.3)');
    assert.strictEqual(A.advGetPEnt().hp, 20, '普通食物不再直回 HP(P4: 食物回饥饿, 饥饿回血)');
    assert.strictEqual(A.ADV.player.hp, 20, 'HP 双账本同不动');
    assert.strictEqual(A.advMine.down, false, '吃不进挖掘蓄力(吃优先于挖掘蓄力既有事实保留)');
    assert.ok(spoken.some((s) => String(s).indexOf('咔嚓') >= 0), 'TTS 咀嚼话术沿用(spec §3.6)');
    assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('吃掉 苹果') &&
        String(c[1]).includes('饥饿 +4')), 'toast 文案「吃掉 X，饥饿 +N」(spec §3.6 字面)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
  AdventureMode.cleanup();
});

test('T9 雪球投掷链: 手持右键掷出 — 消耗 1 颗+掷出音+挥臂; 命中怪伤害 1 点+击退+白絮+命中音; 触屏专用键(使用动作注册表)同路', () => {
  mem.clear();
  freshInit();
  holdOnly('snowball', 3);
  /* 触屏条边沿重声明(2026-11-16 用户票): 选中雪球 → 基表 4 键(含「任务」键) + ❄️ 扔雪球键
     ——此前触屏无专用键只能靠轻点画布, 任务 q21 不可完成 */
  assert.ok(Array.isArray(touchList) && touchList.length === 5, '触屏条 = 基表 4 + 扔雪球键 1');
  const throwKey = touchList.find((b) => b.icon === 'snowball');
  assert.ok(throwKey && throwKey.label === '扔雪球', '扔雪球专用键: snowball 图标(委托雪球物品图)+无障碍名');
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  const zombie = mkAdvMob('zombie', 40, 25, 47.4, {attackCd: 99}); /* 北侧 2.6 格 */
  listResult = [zombie];
  /* 准星 fake: 玩家眼高沿 -Z 平射(aimDownAt 同款, 用完 clearAim 收口) */
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: 40, y: 26.4, z: 50}, dir: {x: 0, y: 0, z: -1}})};
  hitLog.length = 0;
  AdventureMode.onMouse(2, {x: 40, y: 24, z: 46, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '掷出消耗 1 颗');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'snow_throw'), '掷出「噗」音');
  assert.ok(calls.some((c) => c[0] === 'swing'), '出手带挥臂观感');
  assert.ok(!calls.some((c) => c[0] === 'sfx' && c[1] === 'shoot'), '不吃箭矢发射音(muteSfx 口径)');
  /* 冷却内连点不重复消耗(swingAction 与剑同轨占冷却) */
  AdventureMode.onMouse(2, {x: 40, y: 24, z: 46, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '冷却内连点不扣');
  /* 弹道步进至命中: 伤害 1 点(2026-11-16 用户拍板) + 击退政策 + 白絮观感 + 命中音 */
  for (let i = 0; i < 60 && !hitLog.length; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(hitLog.length, 1, '雪球飞到怪(hurt 前 Mobs.hit 先结算)');
  assert.strictEqual(hitLog[0].dmg, 1, '雪球伤害默认 1 点(ADV_SNOWBALL_DMG)');
  assert.strictEqual(hitLog[0].kpow, 1.1, '击退政策(打雪仗主反馈)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'snow_hit'), '命中「噗嗤」音');
  assert.ok(calls.some((c) => c[0] === 'debris'), '命中白絮小粒子(Fx.debrisBurst 现成件)');
  assert.ok(!calls.some((c) => c[0] === 'sfx' && c[1] === 'hit'), '不吃近战/箭命中音(muteSfx 口径)');
  clearAim();
  /* 触屏专用键同路: holdAct 直调执行器(advUseRun 'throw_snowball' 绑定), 再掷 1 颗 */
  for (let i = 0; i < 40; i++) AdventureMode.update(1 / 60); /* 推过投掷冷却 0.6s(挥击同轨) */
  holdOnly('snowball', 2);
  const key2 = touchList.find((b) => b.icon === 'snowball');
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: 40, y: 26.4, z: 50}, dir: {x: 0, y: 0, z: -1}})};
  assert.strictEqual(key2.holdAct(), false, '专用键 holdAct 返 false(一次性, 不进连发)');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '专用键同路掷出扣 1(执行器绑定)');
  clearAim();
  /* 手持非雪球: 右键链照旧走放置(投掷不拦截) */
  holdOnly('dirt', 2);
  AdventureMode.onMouse(2, {x: 40, y: 24, z: 46, nx: 0, ny: 1, nz: 0});
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'snow_throw') === true, '前置音仍在账上(不误清)');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '泥土走放置链扣 1(投掷没拦截放置)');
});

test('T-H04 金苹果(D5): heal 10 一次性直回双账本 + 满饥饿例外可吃 — full 旗标退役(spec §4.3/§3.6)', () => {
  mem.clear();
  freshInit();
  A.advGetPEnt().hp = 12;
  A.ADV.player.hp = 12;
  A.ADV.player.hunger = 20; A.ADV.player.sat = 0; /* 满饥饿: 普通食物拒, 金苹果例外可吃;
     sat 置 0 免快速回血拍扰动(1.65s < regen 4s 拍零触发) */
  holdOnly('golden_apple', 2);
  spoken.length = 0;
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0}); /* 按下起步 */
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '按下零消耗(长按口径, D9)');
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 1.65s ≥ eatS 完成 */
    assert.strictEqual(A.advGetInv().slots[0].n, 1, '满饥饿金苹果照吃(heal 食物饱腹例外, research §6/spec §3.6)');
    assert.strictEqual(A.advGetPEnt().hp, 22, 'heal 10 一次性直回: 12+10=22(D5 设计值, 非旧 full 回满 30)');
    assert.strictEqual(A.ADV.player.hp, 22, 'heal 双账本同写(hp 惯例)');
    assert.strictEqual(A.ADV.player.hunger, 20, 'hunger 20+4 钳 20(上限)');
    assert.ok(Math.abs(A.ADV.player.sat - 9.6) < 1e-9, 'sat=min(0+9.6, 20)=9.6(spec §4.3)');
    assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).includes('生命 +10')),
        '金苹果保留「生命 +N」口径(spec §3.6)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
  AdventureMode.cleanup();
});

/* ============ T13 合成与烧炼接线 ============ */
/* advNearStation 纯函数直测在 adventure-core.test.js; smeltStep/furnaceRefund 的
   暂停保进度/8 件热值/大步结转/满包余量清单等丰富口径在本文件(烧炼表同款
   断言的权威地点是消费面, craft-core.test.js 只钉基础节拍)——经 CraftCore 直调 */

test('T13 站点行为链: 放置工作台 → 走近 4 格解锁 + 首次靠近一句 TTS 引导 + 重进缓存重建', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  const spot = findGrassSpot();
  holdOnly('craft_table', 1);
  pos.x = spot.x + 2.5; pos.y = 25; pos.z = spot.z + 0.5; /* 站 2 格外放置(reach 6 内) */
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CRAFT, '工作台放进世界(放置链复用 advTryPlace)');
  assert.strictEqual(A.advStationOk(), true, '站旁边 → table 级解锁(站点缓存命中, 不扫全图)');
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(spoken.filter((s) => String(s).indexOf('工作台') >= 0).length, 1,
      '首次靠近给一句 TTS 引导(上升沿触发, 不唠叨)');
  pos.x = spot.x + 30; pos.z = spot.z + 30; /* 走远 */
  AdventureMode.update(1 / 60);
  assert.strictEqual(A.advStationOk(), false, '走出 4 格锁回(table 级卡片重新灰显)');
  /* 退世界重进: 站点只可能来自玩家放置(edits 全量差异) → 重放后缓存重建 */
  AdventureMode.cleanup();
  freshInit();
  pos.x = spot.x + 1.5; pos.z = spot.z + 0.5;
  assert.strictEqual(A.advStationOk(), true, '重进后已放置站点仍在缓存(edits 重放收集)');
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CRAFT, '工作台方块也在(存档往返)');
});

test('T13 onCraft 链路: TTS 具体表扬(产物名入句) + leftover 转脚下掉落物 + 零余量不 spawn', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  const inv = A.advGetInv();
  const before = globalThis.Drops.list().length;
  A.advOnCraft({item: 'planks', n: 4, leftover: 3}); /* 满包合成: 3 件放不下(craft 已扣料) */
  assert.ok(spoken.some((s) => String(s).indexOf('木板') >= 0 && String(s).indexOf('做好啦') >= 0 &&
      String(s).indexOf('想办法') >= 0), 'TTS 表扬: 产物名入句 + 夸努力口径(D8 例句)');
  const got = globalThis.Drops.list().slice(before);
  assert.strictEqual(got.length, 1, '余量整撮成一个掉落物实体');
  assert.strictEqual(got[0].id, 'planks', '掉落物 = 产物本体');
  assert.strictEqual(got[0].n, 3, '余量 3 件(Drops.spawn 脚下, 零惩罚口径)');
  assert.ok(Math.hypot(got[0].x - pos.x, got[0].z - pos.z) < 1.5, '落在玩家脚边');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('木板') >= 0), 'toast 回显');
  /* 零余量: 不产生掉落物 */
  const before2 = globalThis.Drops.list().length;
  A.advOnCraft({item: 'planks', n: 4, leftover: 0});
  assert.strictEqual(globalThis.Drops.list().length, before2, 'leftover 0 不 spawn');
  assert.ok(inv, '背包对象稳定(面板闭包不脱钩)');
});

test('T13 烧炼节律纯函数: smeltStep — 2.5s/件 · 煤热值 8 件 · 无热暂停进度保留 · 余时结转', () => {
  const step = CraftCore.smeltStep;
  const mk = (n) => ({input: {id: 'iron_ore', n}, fuel: {id: 'coal', n: 1}, out: null, heat: 0, prog: 0});
  /* 一件: 恰 2.5s 烧成; 唯一一块煤折成热值入炉(自动燃料), 烧 1 件后余 7 */
  const s = step(mk(1), 2.5);
  assert.deepStrictEqual(s.out, {id: 'iron_ingot', n: 1}, '2.5s 产一件(D8: MC 10s → 儿童 2.5s)');
  assert.strictEqual(s.input, null, '料尽清空');
  assert.strictEqual(s.fuel, null, '煤 1 件已折成热值入炉');
  assert.strictEqual(s.heat, 7, '煤热值 8 件: 烧 1 件后余 7');
  assert.strictEqual(s.prog, 0, '完成后进度归零');
  /* 一块煤正好烧 8 件(ITEMS.fuel 热值口径) */
  let s8 = mk(8);
  for (let i = 0; i < 8; i++) s8 = step(s8, 2.5);
  assert.deepStrictEqual(s8.out, {id: 'iron_ingot', n: 8}, '一块煤(热值 8)烧完 8 件铁锭');
  assert.strictEqual(s8.input, null, '料尽');
  assert.strictEqual(s8.heat, 0, '热值耗光(8 件 × 2.5s = 20s = 8 热值)');
  /* 无热无燃料: 暂停且进度保留(关面板/燃料断档都不清零不白烧) */
  const ps = step({input: {id: 'iron_ore', n: 2}, fuel: null, out: null, heat: 0, prog: 1.2}, 5);
  assert.strictEqual(ps.prog, 1.2, '暂停进度保留');
  assert.strictEqual(ps.out, null, '暂停不产出');
  /* 大步长: 余时结转下一件 + 进度钳在 2.5 内 */
  const big = step(mk(3), 6);
  assert.strictEqual(big.out.n, 2, '6s 一气烧成 2 件');
  assert.ok(Math.abs(big.prog - 1) < 1e-9, '余 1s 结转下一件(6 - 2×2.5)');
  assert.ok(big.prog <= 2.5, '进度钳制(显示层再钳一次)');
});

test('T13 退炉政策纯函数: furnaceRefund — 炉内三笔全额退包 + 满包转余量清单', () => {
  const inv = api.mkInventory();
  const left = CraftCore.furnaceRefund(inv, {input: {id: 'iron_ore', n: 3}, fuel: {id: 'coal', n: 2},
    out: {id: 'iron_ingot', n: 2}, heat: 1.5, prog: 0.8});
  assert.strictEqual(left.length, 0, '有空位: 三笔全退(零惩罚口径)');
  assert.strictEqual(api.count(inv, 'iron_ore'), 3, '待烧料退回');
  assert.strictEqual(api.count(inv, 'coal'), 2, '燃料退回');
  assert.strictEqual(api.count(inv, 'iron_ingot'), 2, '产物退回');
  const full = api.mkInventory();
  for (let i = 0; i < api.INV_SLOTS; i++) full.slots[i] = {id: 'stone', n: 64};
  const left2 = CraftCore.furnaceRefund(full, {input: {id: 'iron_ore', n: 3}, fuel: {id: 'coal', n: 2},
    out: {id: 'iron_ingot', n: 2}, heat: 0, prog: 0});
  assert.deepStrictEqual(left2, [{id: 'iron_ore', n: 3}, {id: 'coal', n: 2}, {id: 'iron_ingot', n: 2}],
      '满包容纳不下 → 逐笔转掉落清单(调用方 Drops.spawn 脚下)');
});

/* advTntRoll/advTntDmg 纯函数直测在 adventure-core.test.js */

test('T13 熔炉行为链: 走近点击开面板 → 自动放料(扣包) → 2.5s/件烧成 → 关面板取产入包', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('furnace', 1);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_FURNACE, '熔炉放进世界(放置链复用 advTryPlace)');
  /* 离 4 格远点击: 不开面板只给提示; 走近点击才开 */
  pos.x = spot.x + 20; pos.z = spot.z + 20;
  calls.length = 0;
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advFurnace.at(), null, '离炉 20 格: 点击不开面板(4 格门槛)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('走近') >= 0), '给走近提示');
  pos.x = spot.x + 0.5; pos.z = spot.z + 2.5; /* 距炉 2 格 */
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.notStrictEqual(A.advFurnace.at(), null, '走近 4 格内点击熔炉 → 打开烧炼面板(开态真值= kit 绑定)');
  const fk = api.blockKey(spot.x, 25, spot.z);
  assert.strictEqual(A.advFurnace.at(), fk, '面板绑定这台炉(F1 拍板①)');
  /* 自动放料: 面板只报意图, 模式层执行 take — 矿石全入炉 + 最省凑料 1 块煤(热值 8 ≥ 5 件) */
  api.add(A.advGetInv(), 'iron_ore', 5);
  api.add(A.advGetInv(), 'coal', 2);
  A.advFurnace.autoFill();
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ore'), 0, '矿石全入炉(take 扣包)');
  assert.strictEqual(api.count(A.advGetInv(), 'coal'), 1, '最省凑料: 1 块煤已覆盖 5 件热值');
  assert.strictEqual(A.advFurnace.state(fk).input.n, 5, '炉内待烧 5 件');
  assert.strictEqual(A.advFurnace.state(fk).fuel.n, 1, '炉内燃料 1 块煤');
  /* 烧炼 12.5s+: 5 件铁锭 + 完成播报(产物名入句) */
  spoken.length = 0;
  for (let i = 0; i < 340; i++) AdventureMode.update(0.05); /* 17s > 12.5s */
  assert.deepStrictEqual(A.advFurnace.state(fk).out, {id: 'iron_ingot', n: 5}, '5 件全部烧成');
  assert.ok(spoken.some((s) => String(s).indexOf('铁锭') >= 0 && String(s).indexOf('烧好') >= 0),
      '完成播报(产物名入句)');
  A.advFurnace.close();
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ingot'), 5, '关面板取产入包');
  assert.strictEqual(A.advFurnace.at(), null, '面板收起');
  assert.strictEqual(A.advFurnace.state(fk).out, null, '产物槽清空');
});

test('F1 死亡不动炉: 阵亡回出生点满血, 炉内容原样保留(拍板①持久化——旧清炉政策退役)', () => {
  mem.clear();
  freshInit();
  const s = findGrassSpot();
  holdOnly('furnace', 1);
  AdventureMode.onMouse(2, {x: s.x, y: 24, z: s.z, nx: 0, ny: 1, nz: 0}); /* 放置链布炉(editBlock+记账) */
  const fk = api.blockKey(s.x, 25, s.z);
  api.add(A.advGetInv(), 'iron_ore', 3);
  api.add(A.advGetInv(), 'coal', 1);
  pos.x = s.x + 0.5; pos.y = 25; pos.z = s.z + 0.5;
  AdventureMode.onMouse(0, {x: s.x, y: 25, z: s.z, nx: 0, ny: 1, nz: 0});
  A.advFurnace.autoFill();
  const f = A.advFurnace.state(fk);
  assert.ok(f && f.input, '料已入炉(前提)');
  f.out = {id: 'iron_ingot', n: 2};
  AdventureMode.onVoidFall(); /* 死亡类事件 → advPlayerDied */
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ore'), 0, '炉料不退包(留在炉里)');
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ingot'), 0, '产物不退包');
  const f2 = A.advFurnace.state(fk);
  assert.deepStrictEqual(f2.input, {id: 'iron_ore', n: 3}, '炉态原样保留');
  assert.deepStrictEqual(f2.fuel, {id: 'coal', n: 1});
  assert.deepStrictEqual(f2.out, {id: 'iron_ingot', n: 2});
});

test('F1 炉态持久化: cleanup 只落盘不退料(旧 D8 退料退役) — 重进炉内物品/进度照旧继续烧', () => {
  mem.clear();
  freshInit();
  const s = findGrassSpot();
  holdOnly('furnace', 1);
  AdventureMode.onMouse(2, {x: s.x, y: 24, z: s.z, nx: 0, ny: 1, nz: 0}); /* 放置链布炉(editBlock+记账) */
  const fk = api.blockKey(s.x, 25, s.z);
  api.add(A.advGetInv(), 'iron_ore', 3);
  api.add(A.advGetInv(), 'coal', 1);
  pos.x = s.x + 0.5; pos.y = 25; pos.z = s.z + 0.5;
  AdventureMode.onMouse(0, {x: s.x, y: 25, z: s.z, nx: 0, ny: 1, nz: 0});
  A.advFurnace.autoFill();
  for (let i = 0; i < 24; i++) AdventureMode.update(0.05); /* 1.2s: 首件烧到半程 */
  const f = A.advFurnace.state(fk);
  assert.ok(f.prog > 0.5 && f.prog < 2.5, '首件半程进度(断点前提)');
  A.advFurnace.close();
  AdventureMode.cleanup();
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ore'), 0, '不退料——炉态随世界档走');
  const wsv = JSON.parse(mem.get('adventure_world_save'));
  assert.ok(Array.isArray(wsv.furnaces) &&
      wsv.furnaces.some((e) => e[0] === fk && e[1].input && e[1].input.n === 3),
  '炉内三笔进 furnaces 字段');
  /* 重进: 炉态恢复(物品/热值/进度), 接着烧完——煤在开烧瞬间整件折成热值,
     断点时燃料槽空、热值在档是正确状态(燃料按件计费口径) */
  freshInit();
  const f2 = A.advFurnace.state(fk);
  assert.ok(f2, '重进炉态恢复');
  assert.deepStrictEqual({id: f2.input.id, n: f2.input.n}, {id: 'iron_ore', n: 3});
  assert.strictEqual(f2.fuel, null, '煤已折成热值(燃料槽空)');
  assert.ok(f2.heat > 7 && f2.heat <= 8, '热值随档(8 − 已烧 0.48)');
  assert.ok(Math.abs(f2.prog - f.prog) < 0.01, '烧炼进度原样(接着烧)');
  for (let i = 0; i < 140; i++) AdventureMode.update(0.05); /* 7s > 余下 6.3s */
  assert.deepStrictEqual(A.advFurnace.state(fk).out, {id: 'iron_ingot', n: 3}, '恢复后继续烧成');
});

test('F1 多炉独立: 两炉异料并烧各产各的 + 面板绑定哪台看哪台 + TTS 只报绑定炉', () => {
  mem.clear();
  freshInit();
  const spots = [];
  outer: for (let x = 3; x < 50; x++) {
    for (let z = 3; z < 50; z++) {
      if (cell(x, 24, z) === 1 && cell(x, 25, z) === 0 && cell(x, 26, z) === 0) {
        spots.push({x, z});
        if (spots.length === 2) break outer;
      }
    }
  }
  assert.strictEqual(spots.length, 2, '两块干净草地(前提)');
  for (const s of spots) {
    holdOnly('furnace', 1);
    AdventureMode.onMouse(2, {x: s.x, y: 24, z: s.z, nx: 0, ny: 1, nz: 0}); /* 放置链布炉(editBlock+记账) */
  }
  const k1 = api.blockKey(spots[0].x, 25, spots[0].z);
  const k2 = api.blockKey(spots[1].x, 25, spots[1].z);
  api.add(A.advGetInv(), 'iron_ore', 3);
  api.add(A.advGetInv(), 'sand', 2);
  api.add(A.advGetInv(), 'coal', 2);
  /* 炉1: 吃首现矿种铁(单槽单矿种), 沙子留包 */
  pos.x = spots[0].x + 0.5; pos.y = 25; pos.z = spots[0].z + 0.5;
  AdventureMode.onMouse(0, {x: spots[0].x, y: 25, z: spots[0].z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advFurnace.at(), k1, '点击炉1 绑定炉1');
  A.advFurnace.autoFill();
  assert.deepStrictEqual(A.advFurnace.state(k1).input, {id: 'iron_ore', n: 3}, '炉1 吃铁矿');
  assert.strictEqual(api.count(A.advGetInv(), 'sand'), 2, '沙子留在包里(单槽单矿种口径)');
  A.advFurnace.close();
  /* 炉2: 吃沙 */
  pos.x = spots[1].x + 0.5; pos.z = spots[1].z + 0.5;
  AdventureMode.onMouse(0, {x: spots[1].x, y: 25, z: spots[1].z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advFurnace.at(), k2, '点击炉2 绑定切换');
  A.advFurnace.autoFill();
  assert.deepStrictEqual(A.advFurnace.state(k2).input, {id: 'sand', n: 2}, '炉2 吃沙子');
  /* 双炉并烧 8s(炉1 3 件 7.5s / 炉2 2 件 5s): 面板开着的是炉2 —
     炉2 完成播报玻璃; 炉1 完成不播(非绑定炉不合唱) */
  spoken.length = 0;
  for (let i = 0; i < 160; i++) AdventureMode.update(0.05); /* 8s */
  assert.deepStrictEqual(A.advFurnace.state(k1).out, {id: 'iron_ingot', n: 3}, '炉1 各烧各的(铁锭×3)');
  assert.deepStrictEqual(A.advFurnace.state(k2).out, {id: 'glass', n: 2}, '炉2 各烧各的(玻璃×2)');
  assert.ok(spoken.some((t) => String(t).indexOf('玻璃') >= 0 && String(t).indexOf('烧好') >= 0),
      '绑定炉(炉2)完成播报');
  assert.ok(!spoken.some((t) => String(t).indexOf('铁锭') >= 0), '非绑定炉(炉1)烧成不播报');
});

test('F1 挖炉退料: 挖掉熔炉 → 三笔全额入包 + 炉状态删除 + 绑定面板连带关闭(挖掘/TNT 同一钩子)', () => {
  mem.clear();
  freshInit();
  const s = findGrassSpot();
  holdOnly('furnace', 1);
  AdventureMode.onMouse(2, {x: s.x, y: 24, z: s.z, nx: 0, ny: 1, nz: 0}); /* 放置链布炉(editBlock+记账) */
  const fk = api.blockKey(s.x, 25, s.z);
  api.add(A.advGetInv(), 'iron_ore', 3);
  api.add(A.advGetInv(), 'coal', 2);
  pos.x = s.x + 0.5; pos.y = 25; pos.z = s.z + 0.5;
  AdventureMode.onMouse(0, {x: s.x, y: 25, z: s.z, nx: 0, ny: 1, nz: 0});
  A.advFurnace.autoFill();
  assert.strictEqual(A.advFurnace.state(fk).fuel.n, 1, '1 块煤入炉(前提)');
  /* 蓄力链有专测 — 直接走破坏 seam(退炉钩在 advMarkEdit, 挖掘/TNT 爆炸同路) */
  A.advBreakBlock(s.x, 25, s.z, api.B_FURNACE, {time: 0.5, drops: true});
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ore'), 3, '待烧料全额退包');
  assert.strictEqual(api.count(A.advGetInv(), 'coal'), 2, '燃料退包(炉内 1 + 背包余 1)');
  assert.strictEqual(A.advFurnace.state(fk), null, '炉状态删除');
  assert.strictEqual(A.advFurnace.at(), null, '绑定面板连带关闭');
});

test('F2 炉口火焰差异增删: 燃烧=heat>0且有料在列 · 无料/熄灭出列 · 挖炉即清 · 退出全清', () => {
  mem.clear();
  freshInit();
  /* 炉态直灌 Map(F1 多炉口径, T15 记账先例)——观感层不进方块数据/存档,
     Node 无 THREE 只断言差异增删节律(advFlameCount 只读计数 seam) */
  const fk = api.blockKey(12, 25, 12);
  A.advFurnace.map.set(fk, {input: {id: 'iron_ore', n: 2}, fuel: {id: 'coal', n: 1}, out: null, heat: 4, prog: 0});
  assert.strictEqual(A.advFlameCount(), 0, '未起烧(计数前提)');
  AdventureMode.update(0.05);
  assert.strictEqual(A.advFlameCount(), 1, '燃烧中(heat>0 且有料) → 火焰在列');
  /* 无料有热不算烧(与 smeltStep 推进条件一致——设计稿 §2.1 燃烧判定) */
  A.advFurnace.state(fk).input = null;
  AdventureMode.update(0.05);
  assert.strictEqual(A.advFlameCount(), 0, '无料(余热尚在) → 差异删');
  A.advFurnace.state(fk).input = {id: 'iron_ore', n: 1};
  AdventureMode.update(0.05);
  assert.strictEqual(A.advFlameCount(), 1, '补料复烧 → 差异加');
  /* 热值耗尽(无热无燃料): 熄灭出列(smeltStep 每步写回新对象, 改前须重取) */
  const fx = A.advFurnace.state(fk);
  fx.heat = 0; fx.fuel = null;
  AdventureMode.update(0.05);
  assert.strictEqual(A.advFlameCount(), 0, '热值耗尽 → 熄灭出列');
  /* 挖炉(advFurnaceDrop 钩子, 挖掘/TNT 同路): 不等下一帧即时清 */
  A.advFurnace.state(fk).heat = 4;
  AdventureMode.update(0.05);
  assert.strictEqual(A.advFlameCount(), 1, '再燃(前提)');
  A.advFurnace.drop(fk);
  assert.strictEqual(A.advFlameCount(), 0, '挖炉 → 火焰即时清(场景对象不渗漏)');
  /* 退出模式: 全清 */
  A.advFurnace.map.set(fk, {input: {id: 'iron_ore', n: 2}, fuel: {id: 'coal', n: 1}, out: null, heat: 4, prog: 0});
  AdventureMode.update(0.05);
  assert.strictEqual(A.advFlameCount(), 1, '燃烧中(前提)');
  AdventureMode.cleanup();
  assert.strictEqual(A.advFlameCount(), 0, 'cleanup → 火焰全清');
});

test('T13 TNT 行为链: 放置 → 空手短按点燃 → 引信延时 → 爆炸破坏记账 + 波及怪物受击', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('tnt', 1);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_TNT, 'TNT 放进世界(5 火药+4 沙合成的放置型物品)');
  holdOnly(null); /* 空手也能点(手持任意口径) */
  calls.length = 0;
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  AdventureMode.update(0.05); /* 短按判定(D3): 测试环境无按住 → 松手即点燃 */
  AdventureMode.update(0.05); /* 引信首帧: 火花弧观感(点燃发生在上一帧的 tap 判定内) */
  assert.ok(calls.some((c) => c[0] === 'arc'), '短按点燃引信(advTntTapTick 松手判定, 火花弧观感在列)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('点燃') >= 0), '点燃提示');
  /* 玩家走远(TNT 不伤玩家 — 儿童挖矿神器口径), 引信 1.45s 后布一只静止的怪在波及圈 */
  pos.x = spot.x + 20; pos.z = spot.z + 20;
  listResult = [];
  for (let i = 0; i < 28; i++) AdventureMode.update(0.05); /* 与点燃帧合计烧掉 1.45s 引信 */
  const still = {name: '僵尸', hp: 30, dmg: 5, speed: 0, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55};
  const mob = mkAdvMob('zombie', spot.x + 2.0, 25, spot.z + 0.5, {nest: 0, cfg: still}); /* 距爆心 1.5 格 */
  listResult = [mob];
  nextHit = {hp: 6, dead: false, freshDead: false};
  hitLog.length = 0;
  for (let i = 0; i < 3; i++) AdventureMode.update(0.05); /* 引信到点起爆 */
  assert.ok(calls.some((c) => c[0] === 'boom'), '引信烧完起爆(Fx.boom, 引信清单已清)');
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, 'TNT 源块清除');
  assert.ok(calls.some((c) => c[0] === 'boom'), 'Fx.boom 爆炸观感(旧 TNT 模式口径)');
  assert.ok(hitLog.some((h) => h.m === mob && h.dmg === 24), '波及怪物受击(距爆心 1.5 格 → 伤害 24)');
  /* 破坏记账: 半径内可采集方块逐块 editBlock+记账, 70% 掷骰产生掉落物 */
  const edits = calls.filter((c) => c[0] === 'edit' && c[4] === 0);
  assert.ok(edits.length >= 10, '半径内方块破坏走 editBlock+记账: ' + edits.length + ' 格');
  assert.ok(globalThis.Drops.list().length >= 1, '70% 掷骰掉落物落地(统计上必有一批)');
});

test('T13 TNT 短按/按住二分(D3): 按住 0.25s+ 转蓄力挖走回收, 短按点燃', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('tnt', 1);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_TNT, 'TNT 放进世界');
  holdOnly(null); /* 空手挖(手持任意口径) */
  aimDownAt(spot); /* 准星 fake: 射线打最高块 = y25 的 TNT */
  AdventureMode.onHold(true); /* 模拟桌面按住(触屏连挖路由与桌面 mousedown 同一标志) */
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 5; i++) AdventureMode.update(0.05); /* 0.25s: 短按窗口耗尽 */
  assert.strictEqual(A.advMine.down, true, 'tap 已转蓄力(蓄力状态机在挖)');
  assert.ok(!calls.some((c) => c[0] === 'arc'), '按住不点燃(无火花弧)');
  for (let i = 0; i < 6 && cell(spot.x, 25, spot.z) !== 0; i++) AdventureMode.update(0.05); /* 0.15s 蓄满 */
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, 'TNT 挖走(editBlock 破坏, MC 硬度 0 可回收)');
  assert.ok(globalThis.Drops.list().some((d) => d.id === 'tnt'), '掉 tnt 物品回收');
  AdventureMode.onHold(false);
  /* 短按回路: 再放一块 → 点按松手 → 点燃(现状口径回归锚点) */
  holdOnly('tnt', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  holdOnly(null);
  calls.length = 0;
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  AdventureMode.update(0.05); /* 无按住 → 松手即点燃 */
  AdventureMode.update(0.05); /* 引信首帧: 火花弧观感 */
  assert.ok(calls.some((c) => c[0] === 'arc'), '短按=点燃(现状口径不变, 引信火花在列)');
  clearAim();
});

test('T13 TNT 重力随迁(2026-12 用户票): 点燃后支撑被挖 → 级联下沉, 引信坐标跟到落点起爆', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('tnt', 1);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_TNT, 'TNT 放进世界(脚下草地=支撑, 不触发下落)');
  const set = (x, y, z, id) => {
    api.worldCells[(y * D + z) * W + x] = id; /* 掀床测试同款裸写装具 */
  };
  set(spot.x, 28, spot.z, 4); /* 旧位判别石: d(旧位 25)=3 入圈 / d(落点 24)=4 出圈 */
  holdOnly(null);
  calls.length = 0;
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  AdventureMode.update(0.05); /* 松手即点燃(短按判定) */
  AdventureMode.update(0.05); /* 引信首帧: 火花弧观感 */
  /* 挖掉脚下支撑(破坏 seam 直调, 蓄力链有专测): 级联规则④把点燃 TNT 沉进坑 */
  A.advBreakBlock(spot.x, 24, spot.z, cell(spot.x, 24, spot.z), {drops: true});
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '原格腾空(级联移动语义: 原格 0)');
  assert.strictEqual(cell(spot.x, 24, spot.z), api.B_TNT, '点燃 TNT 沉进坑(fall 旗标, 引信不冻住重力)');
  const fuses = A.advTntFuses();
  assert.strictEqual(fuses.length, 1, '引信仍在烧(没有因移动丢失)');
  assert.strictEqual(fuses[0].y, 24, '引信 y 随迁到落点(place-kit onCascade 缝; 漏迁=旧位空烧永不爆)');
  assert.ok(fuses[0].t > 0 && fuses[0].t < 1.5, '同一根引信续烧未重燃: t=' + fuses[0].t);
  for (let i = 0; i < 32; i++) AdventureMode.update(0.05); /* 引信烧完(1.4s 余量+余量) */
  assert.strictEqual(cell(spot.x, 24, spot.z), 0, '落点起爆(源块清除)');
  assert.ok(calls.some((c) => c[0] === 'boom'), '落点爆炸观感(Fx.boom)');
  assert.strictEqual(cell(spot.x, 28, spot.z), 4, '旧位判别石完好(没有在旧坐标空爆)');
});

test('T13 TNT 掀床=整床回收(2026-11-04 架构评审候选①: TNT 链漏接床的补线, 门/宝箱同族口径) — 掀床尾连床头+恰掉 1 张', () => {
  mem.clear();
  freshInit();
  /* 几何确定性: TNT 抬高一格(y26, 柱顶)——床尾(sx−3,25) d=hypot(3,1)=3.16
     入半径(ADV_TNT_R 3.5)且其支承(sx−3,24) d=hypot(3,2)=3.61 出半径(不走
     thin 失撑级联, 直接破坏路径可达配对计划); 床头(sx−4,25) d=4.12 出半径
     → 床尾被掀(身份门放行) → 床头由配对计划回收+补发 1 张 */
  const spot = (() => {
    for (let x = 8; x < 50; x++) {
      for (let z = 3; z < 50; z++) {
        if (cell(x, 24, z) === 1 && cell(x, 25, z) === 0 && cell(x, 26, z) === 0 &&
            cell(x - 1, 25, z) === 0 && cell(x - 2, 25, z) === 0 &&
            cell(x - 3, 25, z) === 0 && cell(x - 4, 25, z) === 0) return {x, z};
      }
    }
    throw new Error('找不到带西向余量的干净草地');
  })();
  const set = (x, y, z, id) => {
    api.worldCells[(y * D + z) * W + x] = id;
  };
  set(spot.x, 25, spot.z, 2); /* 柱块: TNT 垫高一格 */
  set(spot.x, 26, spot.z, api.B_TNT);
  set(spot.x - 4, 25, spot.z, api.B_BED); set(spot.x - 3, 25, spot.z, api.B_BED_FOOT); /* 正典形: 床头在较小坐标端 */
  holdOnly(null);
  calls.length = 0;
  AdventureMode.onMouse(0, {x: spot.x, y: 26, z: spot.z, nx: 0, ny: 1, nz: 0}); /* 空手短按点燃 */
  AdventureMode.update(0.05); /* 松手即点燃 */
  AdventureMode.update(0.05); /* 引信首帧 */
  pos.x = spot.x + 20; pos.z = spot.z + 20; /* 玩家走远(不伤玩家口径) */
  for (let i = 0; i < 31; i++) AdventureMode.update(0.05); /* 烧完 1.45s 引信起爆 */
  assert.strictEqual(cell(spot.x, 26, spot.z), 0, 'TNT 源块清除');
  assert.strictEqual(cell(spot.x - 3, 25, spot.z), 0, '床尾被掀(半径内, 直接破坏路径)');
  assert.strictEqual(cell(spot.x - 4, 25, spot.z), 0, '床头配对连清(整床回收——TNT 链此前沿用 lone 半)');
  assert.strictEqual(globalThis.Drops.list().filter((d) => d.id === 'bed')
      .reduce((s, d) => s + d.n, 0), 1, '恰掉 1 张床(床尾无表由计划补发, 不双掉)');
});

test('T12 剪刀树叶行为链(D2): 剪刀破坏树叶掉树叶方块, 掉落走 shearDrop 专属表', () => {
  mem.clear();
  freshInit();
  holdOnly('shears', 1, 500);
  const spot = findGrassSpot();
  api.setBlockRaw(spot.x, 25, spot.z, 7); /* 树叶布景(准星射线最高块) */
  aimDownAt(spot);
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 4 && cell(spot.x, 25, spot.z) !== 0; i++) AdventureMode.update(0.15); /* 0.2×1.5/5 触下限 0.15s */
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '树叶剪碎(剪刀品类匹配加速)');
  assert.ok(globalThis.Drops.list().some((d) => d.id === 'leaves' && d.n === 1),
      '剪刀 × shearDrop: 掉树叶方块本身(修复 leaves 物品无获取途径)');
  assert.ok(!globalThis.Drops.list().some((d) => d.id === 'sapling'), '不掉默认表的概率件');
  assert.strictEqual(A.advGetInv().slots[0].dur, 499, '剪刀耐久 −1');
  clearAim();
});

/* ============ 引导链 v2: 15 步主线 + 终章 + 大宝箱 ============ */

test('QUESTS 数据表: 15 步主线 + 终章 + 远征章 11 + 滑翔翼 q27 — 步序照引导链 v2/远征链+链尾追加, id 唯一(形状五件套直测在 adventure-core.test.js)', () => {
  const qs = ADV_QUESTS; /* 任务表常量经 core 全局直取 */
  assert.strictEqual(qs.length, 28,
      '15 步主线 + 终章 + 远征章 11(引导 1 + 每图 3 + 巢穴宝箱, den-nest D12) + 滑翔翼 q27(T-G01/glider-spec §3.7, R2-05)');
  assert.deepStrictEqual(qs.map((q) => q.id),
      ['q1_log', 'q2_planks', 'q3_table', 'q4_chest', 'q5_sapling', 'q6_pick_wood',
        'q7_cobble', 'q8_pick_stone', 'q9_coal', 'q10_torch', 'q11_iron', 'q12_smelt',
        'q13_pick_iron', 'q14_fight', 'q15_diamond', 'finale',
        'q16_plaza', 'q17_desert', 'q18_cactus', 'q19_temple',
        'q20_snow', 'q21_snowball', 'q22_igloo', 'q23_swamp', 'q24_bogged', 'q25_witch_chest',
        'q26_den_chest', 'q27_glider'],
      '步序 = 引导链 v2(砍树→…→钻石剑, docs/story-quest-research.md) + 远征章(T8: 广场→沙漠三连→' +
        '雪原三连→沼泽三连) + 巢穴宝箱(den-nest) + 滑翔翼(链尾追加, 不插步不移老档 step 下标)');
  assert.strictEqual(qs[15].finale, true, '第 16 条是终章(主线 15 条不带 finale 标记)');
  assert.ok(qs.slice(0, 15).every((q) => !q.finale), '主线步骤无 finale 标记');
  assert.ok(qs.slice(16).every((q) => !q.finale), '远征章与滑翔翼不冒用终章标记(称号仪式感专属)');
  assert.strictEqual(new Set(qs.map((q) => q.id)).size, 28, 'id 唯一');
});

test('T15 谓词逐条: 最小满足触发 / 空账本或差一不触发 / 复合步条件缺一不可', () => {
  const qs = ADV_QUESTS;
  const ck = (i, c) => qs[i].check(c);
  assert.strictEqual(ck(0, {collect_log: 5}), true, '步1: 捡 5 原木(v2 原木预算: 5 根=20 板恰好覆盖早期链)');
  assert.strictEqual(ck(0, {collect_log: 4}), false, '步1: 差一根');
  assert.strictEqual(ck(0, {}), false, '步1: 空账本');
  assert.strictEqual(ck(1, {craft_planks: 4}), true, '步2: 合成 4 木板(一次手搓即 4)');
  assert.strictEqual(ck(1, {craft_planks: 3}), false, '步2: 差一块');
  assert.strictEqual(ck(2, {craft_craft_table: 1, place_craft_table: 1}), true, '步3: 合成+放置');
  assert.strictEqual(ck(2, {craft_craft_table: 1}), false, '步3: 只合成没放下');
  assert.strictEqual(ck(2, {place_craft_table: 1}), false, '步3: 只放下不算(文案「合成并放置」)');
  assert.strictEqual(ck(3, {craft_chest: 1, place_chest: 1, open_chest: 1}), true, '步4: 箱子三条件');
  assert.strictEqual(ck(3, {craft_chest: 1, place_chest: 1}), false, '步4: 没打开不算(收纳要教到交互)');
  assert.strictEqual(ck(3, {craft_chest: 1, open_chest: 1}), false, '步4: 没放置不算');
  assert.strictEqual(ck(4, {place_sapling: 1}), true, '步5: 种树苗');
  assert.strictEqual(ck(5, {craft_pick_wood: 1}), true, '步6: 木镐');
  assert.strictEqual(ck(6, {mine_cobble: 8}), true, '步7: 挖 8 圆石');
  assert.strictEqual(ck(6, {mine_cobble: 7}), false, '步7: 差一块');
  assert.strictEqual(ck(7, {craft_pick_stone: 1}), true, '步8: 石镐');
  assert.strictEqual(ck(8, {mine_coal_ore: 5}), true, '步9: 挖 5 煤');
  assert.strictEqual(ck(8, {mine_coal_ore: 4}), false, '步9: 差一个');
  assert.strictEqual(ck(9, {craft_torch: 4}), true, '步10: 合成 4 火把(一次配方即 4)');
  assert.strictEqual(ck(10, {mine_iron_ore: 5}), true, '步11: 挖 5 铁矿');
  assert.strictEqual(ck(11, {place_furnace: 1, smelt_iron_ingot: 3}), true, '步12: 放熔炉+烧 3 铁锭');
  assert.strictEqual(ck(11, {smelt_iron_ingot: 3}), false, '步12: 只烧没放炉不算');
  assert.strictEqual(ck(11, {place_furnace: 1, smelt_iron_ingot: 2}), false, '步12: 差一块铁锭');
  assert.strictEqual(ck(12, {craft_pick_iron: 1}), true, '步13: 铁镐');
  assert.strictEqual(ck(13, {kill_mob: 1}), true, '步14: 打败 1 只怪物');
  assert.strictEqual(ck(14, {mine_diamond_ore: 3}), true, '步15: 挖 3 钻石');
  assert.strictEqual(ck(14, {mine_diamond_ore: 2}), false, '步15: 差一颗');
  assert.strictEqual(ck(15, {craft_sword_diamond: 1}), true, '终章: 合成钻石剑');
  assert.strictEqual(ck(15, {craft_pick_diamond: 1}), false, '终章: 钻石镐不算(要的是剑)');
  /* prog 进度分子: 复合步取各条件已得之和, 单条件步钳在 target */
  assert.strictEqual(qs[2].prog({craft_craft_table: 1}), 1, '步3 prog: 合成半程');
  assert.strictEqual(qs[3].prog({craft_chest: 1, place_chest: 1}), 2, '步4 prog: 三条件走到 2');
  assert.strictEqual(qs[11].prog({place_furnace: 1, smelt_iron_ingot: 2}), 3, '步12 prog: 1+2');
  assert.strictEqual(qs[0].prog({collect_log: 9}), 5, '步1 prog: 超量钳在 target');
  assert.strictEqual(qs[0].prog({}), 0, '空账本 prog 0');
});

test('事件计数累计链: 挖→拾取→合成→放置→烧成→开箱→击杀 七类挂点只 += (与步进解耦)', () => {
  mem.clear();
  freshInit();
  const c = () => A.ADV.quest.counts;
  /* 挖: 玩家蓄力破坏石头 ×8(掉圆石) — advBreakBlock 挂点 */
  for (let i = 0; i < 8; i++) A.advBreakBlock(90 + i, 24, 90, 3, {time: 1, drops: true});
  assert.strictEqual(c().mine_cobble, 8, '挖 8 块石头 → mine_cobble 8');
  /* 拾取: init 挂的 Drops 收集回调链 — advOnCollect 挂点 */
  dropsState.cbs[0]('log', 1);
  dropsState.cbs[0]('log', 2);
  assert.strictEqual(c().collect_log, 3, '捡原木 1+2 → collect_log 3');
  /* 合成: advOnCraft 挂点(按产出件数累计) */
  A.advOnCraft({item: 'planks', n: 4, leftover: 0});
  assert.strictEqual(c().craft_planks, 4, '合成一次木板 4 件 → craft_planks 4');
  /* 放置: advTryPlace 成功分支(站点两键 + 引导链 v2 的箱子/树苗) */
  let spot = findGrassSpot();
  holdOnly('craft_table', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(c().place_craft_table, 1, '放置工作台 → place_craft_table 1');
  spot = findGrassSpot(); /* 上一格已被占, 顺延下一块净地 */
  holdOnly('chest', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(c().place_chest, 1, '放置箱子 → place_chest 1(引导链 v2)');
  const chestAt = spot; /* 箱位记住(后续布景顺延净地) */
  spot = findGrassSpot();
  holdOnly('sapling', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(c().place_sapling, 1, '种下树苗 → place_sapling 1(引导链 v2)');
  /* 开箱: 点击箱子行为链(开箱即记账, 不等搬运)——走近 4 格内点击 */
  pos.x = chestAt.x + 0.5; pos.z = chestAt.z + 0.5;
  AdventureMode.onMouse(0, {x: chestAt.x, y: 25, z: chestAt.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(c().open_chest, 1, '打开箱子 → open_chest 1(引导链 v2)');
  AdventureMode.onKey('Tab'); /* 箱子开着先收箱子 */
  /* 烧成: advFurnaceTick 产出分支(3 件铁锭 = 7.5s+) — 炉态直灌 Map(F1 多炉口径) */
  spot = findGrassSpot();
  A.advFurnace.map.set(api.blockKey(spot.x, 25, spot.z), {input: {id: 'iron_ore', n: 3},
    fuel: {id: 'coal', n: 1}, out: null, heat: 0, prog: 0});
  for (let i = 0; i < 170; i++) AdventureMode.update(0.05); /* 8.5s */
  assert.strictEqual(c().smelt_iron_ingot, 3, '烧成 3 件铁锭 → smelt_iron_ingot 3');
  /* 击杀: 挥击行为链(mkMelee onKill——挥击/箭/TNT 三路共用的击杀挂点) */
  globalThis.yaw = 0;
  listResult = [mkAdvMob('zombie', pos.x, 25, pos.z - 2.4, {attackCd: 99})];
  nextHit = {hp: 0, dead: true, freshDead: true};
  AdventureMode.onMouse(0);
  listResult = [];
  assert.strictEqual(c().kill_mob, 1, '击杀怪物 → kill_mob 1(引导链 v2)');
  /* 未发生的事件不预置键(账本从零长出来) */
  assert.strictEqual(c().mine_diamond_ore, undefined, '没挖钻石就没有键');
});

test('T15 不越级: 第 n 步只查第 n 步谓词 — 后期计数全满仍逐级推进(一周期一步)', () => {
  mem.clear();
  freshInit();
  /* 把全部计数一次灌满(模拟玩家把后面的事全提前做了) — 步进仍从第 1 步逐级走 */
  const c = A.ADV.quest.counts;
  c.collect_log = 5; c.craft_planks = 4; c.craft_craft_table = 1; c.place_craft_table = 1;
  c.craft_chest = 1; c.place_chest = 1; c.open_chest = 1; c.place_sapling = 1;
  c.craft_pick_wood = 1; c.mine_cobble = 8; c.craft_pick_stone = 1; c.mine_coal_ore = 5;
  c.craft_torch = 4; c.mine_iron_ore = 5; c.place_furnace = 1; c.smelt_iron_ingot = 3;
  c.craft_pick_iron = 1; c.kill_mob = 1; c.mine_diamond_ore = 3; c.craft_sword_diamond = 1;
  AdventureMode.update(0.51); /* 一个节流周期只查当前步一次 */
  assert.strictEqual(A.ADV.quest.step, 1, '首查只推第 1 步(不直接跳终章)');
  AdventureMode.update(0.51);
  assert.strictEqual(A.ADV.quest.step, 2, '逐级推进: 一步一周期');
});

test('T15 步进链(行为): 捡齐 5 原木 → 表扬 TTS+完成 toast+音效+引导下一步+落盘+任务卡刷新', () => {
  mem.clear();
  freshInit();
  assert.ok(spoken.some((s) => String(s).indexOf('原木') >= 0), '进场欢迎句带第 1 步语音引导(hint 并句, 不 cancel 打断)');
  spoken.length = 0;
  calls.length = 0;
  dropsState.cbs[0]('log', 5); /* 捡齐 5 原木(v2 原木预算) */
  AdventureMode.update(0.49); /* 节流窗内 */
  assert.strictEqual(A.ADV.quest.step, 0, '0.5s 节流窗内不检查(省帧)');
  AdventureMode.update(0.03); /* 累计过窗 → 查 → 步进 */
  assert.strictEqual(A.ADV.quest.step, 1, '第 1 步完成步进');
  assert.ok(spoken.some((s) => String(s).indexOf('原木') >= 0), '表扬 TTS 提及原木');
  assert.ok(spoken.some((s) => String(s).indexOf('木板') >= 0), '语音引导下一步(木板, 表扬+引导并句)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'level'), '完成音效 level 琶音');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('完成') >= 0), '完成 toast');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('新任务') >= 0), '新任务图标 toast');
  assert.ok(String(A.advQuestPaint().innerHTML).indexOf('木板') >= 0, '任务卡刷新显示当前步(木板)');
  /* 落盘: step+counts 都进 adventure_quest_save */
  AdventureMode.cleanup();
  const saved = JSON.parse(mem.get('adventure_quest_save'));
  assert.strictEqual(saved.step, 1, 'step 落盘');
  assert.strictEqual(saved.counts.collect_log, 5, 'counts 落盘(中途退出当前步进度不丢)');
  freshInit();
  assert.strictEqual(A.ADV.quest.step, 1, '重进恢复 step');
  assert.strictEqual(A.ADV.quest.counts.collect_log, 5, '重进恢复 counts');
});

test('任务提醒(2026-11-07 用户票): Q 键唤出当前任务+进度 — TTS+toast 同句, 2s 节流防连点, 全完成态分支', () => {
  mem.clear();
  freshInit();
  /* 触屏初表带「任务」键(rare 顶部小键区, 与 🎒🏠 同区, 与桌面 Q 键同源):
     freshInit 触发触屏声明 → setTouchActions 假桩捕获动作表 */
  assert.ok(Array.isArray(touchList) && touchList.some((b) => b.label === '任务' && typeof b.act === 'function'),
      '触屏基表带「任务」提醒键');
  /* 进度中态: 捡 3 根原木 → 报任务+差值, toast 带数字 */
  dropsState.cbs[0]('log', 3);
  spoken.length = 0;
  calls.length = 0;
  AdventureMode.onKey('KeyQ');
  assert.ok(spoken.some((s) => String(s).indexOf('当前任务') >= 0 && String(s).indexOf('原木') >= 0),
      'TTS 报当前任务(第 1 步原木)');
  assert.ok(spoken.some((s) => String(s).indexOf('还差 2 步') >= 0), 'TTS 报进度差值(3/5 → 还差 2 步)');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('3/5') >= 0), 'toast 带进度数字');
  /* 节流: 真实时钟下紧接第二次必然落在 2s 窗内 → 静默 */
  spoken.length = 0;
  calls.length = 0;
  AdventureMode.onKey('KeyQ');
  assert.strictEqual(spoken.length, 0, '节流窗内不重播(防连点刷屏)');
  assert.strictEqual(calls.length, 0, '节流窗内不刷 toast');
  /* 全完成态: step 越过末条 → 免查档报自由探险(freshInit 重置节流戳=新会话, 免等 2s 真实时钟) */
  freshInit();
  spoken.length = 0;
  calls.length = 0;
  A.ADV.quest.step = 99;
  AdventureMode.onKey('KeyQ');
  assert.ok(spoken.some((s) => String(s).indexOf('自由探险') >= 0), '全完成态播「自由探险」(不查越界步)');
});

test('T15 老档归一化: {step:N} 无 counts → 补空表当前步从零继续; counts 损坏同样归一', () => {
  mem.clear();
  mem.set('adventure_quest_save', JSON.stringify({_v: 1, step: 6})); /* step 0 基: QUESTS[6] = 挖 8 圆石(引导链 v2 位次) */
  freshInit();
  assert.strictEqual(A.ADV.quest.step, 6, 'step 保留');
  assert.deepStrictEqual(A.ADV.quest.counts, {}, 'counts 补空表(mkSaveSlot defaults 只补缺失字段)');
  /* 当前步(挖 8 圆石)从零累计: 历史计数不追溯——玩家挖过什么无法从世界状态重建 */
  for (let i = 0; i < 8; i++) A.advBreakBlock(80 + i, 24, 80, 3, {time: 1, drops: true});
  AdventureMode.update(0.55);
  assert.strictEqual(A.ADV.quest.step, 7, '从零计数照样推进第 7 步(圆石步完成)');
  /* 损坏 counts(非对象) → init 归一化空表, step 钳在表界 */
  mem.clear();
  mem.set('adventure_quest_save', JSON.stringify({_v: 1, step: 99, counts: 3}));
  freshInit();
  assert.deepStrictEqual(A.ADV.quest.counts, {}, '损坏 counts 归一空表');
  assert.strictEqual(A.ADV.quest.step, ADV_QUESTS.length, '越界 step 钳到表外上界(远征章末位后=全完成)');
});

test('T15 钻石首获仪式: 首次挖到钻石矿触发一次(专属 TTS+音效+冲击波碎块), 第二颗起不再', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  calls.length = 0;
  const bt = {time: 1, drops: true};
  A.advBreakBlock(70, 5, 70, api.B_DIAMOND_ORE, bt);
  assert.ok(spoken.some((s) => /钻石/.test(String(s)) && /亮晶晶|宝贝|仔细/.test(String(s))),
      '专属 TTS(夸仔细口径, 不与普通拾取播报同句)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'gem'), '专属音效 gem 琶音');
  assert.ok(calls.filter((x) => x[0] === 'pop').length >= 2, '双层冲击波球(Fx.pop 现成件, 钻色+金光)');
  assert.ok(calls.some((x) => x[0] === 'debris'), '钻色碎块(Fx.debrisBurst)');
  assert.ok(calls.some((x) => x[0] === 'arc'), '金色弧光(Fx.arc)');
  const pops = calls.filter((x) => x[0] === 'pop').length;
  const riteTts = spoken.filter((s) => /亮晶晶/.test(String(s))).length;
  A.advBreakBlock(71, 5, 70, api.B_DIAMOND_ORE, bt);
  assert.strictEqual(calls.filter((x) => x[0] === 'pop').length, pops, '第二颗不再放仪式(首获专属)');
  assert.strictEqual(spoken.filter((s) => /亮晶晶/.test(String(s))).length, riteTts, '仪式 TTS 不重播');
  assert.strictEqual(A.ADV.quest.counts.mine_diamond_ore, 2, '计数照累计(仪式≠记账)');
  assert.strictEqual(A.ADV.quest.step, 0, '仪式≠步进(第 15 步要凑满 3 颗)');
});

test('F3 金苹果首获仪式: 首次合成触发一次(金光冲击波+gem 琶音+专属 TTS), 第二次不再', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  calls.length = 0;
  A.advOnCraft({item: 'golden_apple', n: 1, leftover: 0});
  assert.ok(spoken.some((s) => /金灿灿/.test(String(s)) && /金子/.test(String(s))),
      '专属 TTS(首获话术; cancel-then-speak 压过常规合成表扬)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'gem'), '专属音效 gem 琶音(钻石首获同款)');
  assert.ok(calls.filter((x) => x[0] === 'pop').length >= 2, '金光双层冲击波(Fx.pop)');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('第一个金苹果') >= 0), '仪式 toast');
  assert.strictEqual(A.ADV.quest.counts.craft_golden_apple, 1, '合成记账照走(仪式≠记账)');
  assert.strictEqual(A.ADV.quest.step, 0, '仪式≠步进(金苹果不加任务步, 自由玩出口)');
  const pops = calls.filter((x) => x[0] === 'pop').length;
  const riteTts = spoken.filter((s) => /金灿灿/.test(String(s))).length;
  A.advOnCraft({item: 'golden_apple', n: 1, leftover: 0}); /* 再合一个 */
  assert.strictEqual(calls.filter((x) => x[0] === 'pop').length, pops, '第二次合成不再仪式(首获专属)');
  assert.strictEqual(spoken.filter((s) => /金灿灿/.test(String(s))).length, riteTts, '仪式 TTS 不重播');
  assert.strictEqual(A.ADV.quest.counts.craft_golden_apple, 2, '计数照累计');
});

test('T15 终章: 合成钻石剑 → 「小小探险家」称号+烟花+入档; 只触发一次, 重进不重复', () => {
  mem.clear();
  freshInit();
  A.ADV.quest.step = 15; /* 测试捷径: 直达终章(主线 15 步谓词已由直测覆盖) */
  spoken.length = 0;
  calls.length = 0;
  A.advOnCraft({item: 'sword_diamond', n: 1, leftover: 0});
  AdventureMode.update(0.55);
  assert.strictEqual(A.ADV.quest.step, 16, '终章完成(表外 step=16)');
  assert.strictEqual(A.ADV.quest.title, '小小探险家', '称号写入 quest 账本');
  assert.ok(spoken.some((s) => String(s).indexOf('小小探险家') >= 0), '称号 TTS');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'win'), '胜利和弦 win');
  assert.ok(calls.filter((x) => x[0] === 'pop').length >= 4, '四色烟花(Fx.pop 组合)');
  assert.ok(calls.filter((x) => x[0] === 'debris').length >= 1, '烟花碎块');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('小小探险家') >= 0), '称号 toast');
  const pops2 = calls.filter((x) => x[0] === 'pop').length;
  const titleTts = spoken.filter((s) => String(s).indexOf('小小探险家') >= 0).length;
  A.advOnCraft({item: 'sword_diamond', n: 1, leftover: 0}); /* 再合成一把 */
  for (let i = 0; i < 20; i++) AdventureMode.update(0.05);
  assert.strictEqual(calls.filter((x) => x[0] === 'pop').length, pops2, '烟花不放第二遍');
  assert.strictEqual(spoken.filter((s) => String(s).indexOf('小小探险家') >= 0).length, titleTts,
      '称号不重复授予');
  /* 称号随档: cleanup 落盘 → 重进 step=16 不再触发 */
  AdventureMode.cleanup();
  freshInit();
  spoken.length = 0;
  calls.length = 0;
  for (let i = 0; i < 20; i++) AdventureMode.update(0.05);
  assert.strictEqual(A.ADV.quest.step, 16, '重进 step 保持表外(终章完成)');
  assert.strictEqual(A.ADV.quest.title, '小小探险家', '称号随档恢复');
  assert.ok(!spoken.some((s) => String(s).indexOf('小小探险家') >= 0), '重进不重复授予称号');
  assert.strictEqual(calls.filter((x) => x[0] === 'pop').length, 0, '重进不放烟花');
});

test('T15 任务卡 UI: 打开背包即见 — 当前步目标+进度, 完成步划线, 称号置顶, 不剧透未来步', () => {
  mem.clear();
  freshInit();
  const html = () => String(A.advQuestPaint().innerHTML);
  assert.ok(html().indexOf('原木') >= 0, '进场任务卡显示第 1 步(原木)');
  assert.ok(!html().includes('钻石'), '不剧透未来步骤');
  assert.ok(!html().includes('<s>'), '还没有完成史(无划线区)');
  AdventureMode.updateHud(null); /* mkMode 把 cfg.hud 包装成 updateHud(写 MK.hud) */
  assert.ok(String(elCache['hud'].innerHTML).indexOf('任务') >= 0, 'HUD 常驻一行任务进度(免开背包)');
  /* 推到第 3 步看历史区与进度数字 */
  A.ADV.quest.step = 2;
  A.advQuestPaint();
  assert.ok(/<s>[^]*木板[^]*<\/s>/.test(html()), '已完成步划线(<s> 历史区, 木板在第 2 步)');
  assert.ok(html().indexOf('工作台') >= 0, '当前步换成工作台');
  assert.ok(html().indexOf('0 / 2') >= 0, '复合步进度 0 / 2(合成+放置)');
  /* 全线完成态(主线+远征章): 称号置顶 + 自由玩提示(step 走到表外才是真·全完成) */
  A.ADV.quest.step = ADV_QUESTS.length;
  A.ADV.quest.title = '小小探险家';
  A.advQuestPaint();
  assert.ok(html().indexOf('小小探险家') >= 0, '称号置顶显示');
  assert.ok(html().indexOf('自由') >= 0, '全部完成提示(循环出口: 自由玩)');
  assert.ok(html().indexOf('<s>') >= 0, '全史划线保留');
});

/* ============ 引导链 v2: 大宝箱行为链(全局共享账户 + 点选搬运 + 材料扩容) ============ */

test('大宝箱: 走近点击开面板(4 格门槛, 熔炉同款) → 存入并堆/整槽搬 → 取出耐久原样 → 账户随档', () => {
  mem.clear();
  freshInit();
  /* 放一个箱子进世界(放置链复用 advTryPlace) */
  const spot = findGrassSpot();
  holdOnly('chest', 1);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CHEST, '箱子放进世界');
  /* 走近 4 格门槛: 远处点击只提示, 近处点击开面板并记 open_chest */
  pos.x = spot.x + 20; pos.z = spot.z + 20;
  calls.length = 0;
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.ADV.chestOpen, false, '离箱 20 格: 点击不开面板(4 格门槛)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('走近') >= 0), '给走近提示');
  pos.x = spot.x + 0.5; pos.z = spot.z + 2.5; /* 距箱 2 格 */
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.ADV.chestOpen, true, '走近 4 格内点击箱子 → 打开大宝箱面板');
  assert.strictEqual(A.ADV.quest.counts.open_chest, 1, '开箱记账 open_chest(箱子步三条件之一)');
  /* 存入: 木板 20 件整槽进箱(并堆上限 64 内一次收下) */
  const inv = A.advGetInv();
  inv.slots[5] = {id: 'planks', n: 20};
  A.advChestDeposit(5);
  assert.strictEqual(inv.slots[5], null, '背包槽清空(整摞搬走)');
  assert.deepStrictEqual(A.getSaveView().chest.slots[0], {id: 'planks', n: 20}, '入箱落首格');
  assert.strictEqual(A.getSaveView().chest.size, 18, '已放一箱: 基础 9+箱轨 9(ADR 0007)');
  /* 工具连耐久整槽搬: 磨损铁镐入箱再取出, 耐久不被重铸满(add 会满耐久, 禁走) */
  inv.slots[6] = {id: 'pick_iron', n: 1, dur: 111};
  A.advChestDeposit(6);
  A.advChestWithdraw(1);
  assert.strictEqual(inv.slots[0].dur, 111, '取出落首个空位(槽0), 耐久原样 111(不重铸 500)');
  assert.strictEqual(A.getSaveView().chest.slots[1], null, '箱格清空');
  /* 账户随档: cleanup → 重进, 存进去的还在 */
  AdventureMode.cleanup();
  assert.strictEqual(A.ADV.chestOpen, false, '收面板');
  freshInit();
  assert.deepStrictEqual(A.getSaveView().chest.slots[0], {id: 'planks', n: 20}, '重进账户恢复(全局共享, 挖掉箱子也不丢)');
  AdventureMode.onKey('Tab'); /* 箱子开着, Tab 先收箱子 */
});

/* ============ 2026-10-24 背包面板点选搬运: 快捷栏腾位/换序(交互优化) ============ */

test('背包点选搬运: 快捷栏↔主格腾位 + 同物并堆 + 快捷栏镜像同步 + 即时落盘', () => {
  mem.clear();
  freshInit();
  const inv = A.advGetInv();
  calls.length = 0;
  /* 快捷栏杂物 → 主格空位: 腾出手上格 */
  inv.slots[2] = {id: 'coal', n: 10};
  A.advInvMove(2, 20);
  assert.deepStrictEqual({...inv.slots[20]}, {id: 'coal', n: 10}, '煤搬去主格槽 20');
  assert.strictEqual(inv.slots[2], null, '快捷栏槽 2 腾空');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'pick'), '搬运叮咚(与大宝箱存取同款)');
  /* 同物并堆: 40+50 → 目标吃满 64, 余量 26 留原槽 */
  inv.slots[9] = {id: 'coal', n: 40};
  inv.slots[10] = {id: 'coal', n: 50};
  A.advInvMove(10, 9);
  assert.deepStrictEqual({...inv.slots[9]}, {id: 'coal', n: 64});
  assert.deepStrictEqual({...inv.slots[10]}, {id: 'coal', n: 26});
  /* 异种对调 = 快捷栏换序; 选中槽(槽 0)被搬换时快捷栏镜像同步 + 手持观感安静跟进 */
  inv.slots[0] = {id: 'torch', n: 4};
  inv.slots[1] = {id: 'planks', n: 3};
  calls.length = 0;
  A.advInvMove(0, 1);
  assert.deepStrictEqual({...inv.slots[0]}, {id: 'planks', n: 3}, '换序: 木板进槽 0');
  assert.deepStrictEqual({...inv.slots[1]}, {id: 'torch', n: 4});
  assert.strictEqual(AdventureMode.hotbar.items[0].item, 'planks', '快捷栏镜像跟随(腾出的格立即可用)');
  assert.ok(!calls.some((c) => c[0] === 'toast' && String(c[1]).includes('在手')), '安静跟进: 不播「在手」');
  /* 原地/空搬运零副作用 */
  calls.length = 0;
  A.advInvMove(3, 3);
  A.advInvMove(5, 7);
  assert.ok(!calls.some((c) => c[0] === 'sfx'), '无变动不响不动包');
  /* 即时落盘(离散动作即做即存): 再搬一步, 另开背包壳读同一介质, 布局已在档 */
  A.advInvMove(20, 26);
  const probe = Backpack.mkBackpack().load();
  assert.deepStrictEqual({...probe.slots[26]}, {id: 'coal', n: 10}, '搬运动作已随档(不等 5s 节流)');
});

test('大宝箱扩容: 材料不够温和提示不动包 → 8 圆石扩到 18 格 → 4 铁锭顶格 27 → 顶格后无档', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  calls.length = 0;
  const inv = A.advGetInv();
  const chest = () => A.getSaveView().chest;
  /* 没材料: 温和提示(零惩罚), 格数不动 */
  A.advChestExpand();
  assert.strictEqual(chest().size, 9, '材料不够不扩容');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('材料') >= 0), '温和提示');
  /* 8 圆石 → 18 格(第一档, 第 7 步挖圆石即凑齐) */
  api.add(inv, 'cobble', 8);
  calls.length = 0;
  A.advChestExpand();
  assert.strictEqual(chest().size, 18, '扩到 18 格');
  assert.strictEqual(api.count(inv, 'cobble'), 0, '8 圆石已扣');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'level'), '扩容晋升琶音');
  /* 4 铁锭 → 27 格顶格 */
  api.add(inv, 'iron_ingot', 4);
  A.advChestExpand();
  assert.strictEqual(chest().size, 27, '顶格 27 格(与背包同宽)');
  assert.strictEqual(api.count(inv, 'iron_ingot'), 0, '4 铁锭已扣');
  /* 顶格后再扩: 静默无档 */
  const size = chest().size;
  A.advChestExpand();
  assert.strictEqual(chest().size, size, '顶格不再扩');
  /* 档位随档: cleanup → 重进 size 不回落(扩容不可逆) */
  AdventureMode.cleanup();
  freshInit();
  assert.strictEqual(chest().size, 27, '重进档位保持');
});

test('大宝箱箱轨容量(ADR 0007): 放一箱 +9 → 挖掉 −9 → 超容存量留档不丢, 重进恢复', () => {
  mem.clear();
  freshInit();
  const chest = () => A.getSaveView().chest;
  assert.strictEqual(chest().size, 9, '没放箱子: 基础 9 格');
  /* 找相邻双格干净草地(两箱并排放地面; 右键箱子=开面板不能当放置跳板) */
  const spot = (() => {
    for (let x = 3; x < 50; x++) {
      for (let z = 3; z < 48; z++) {
        if (cell(x, 24, z) === 1 && cell(x, 25, z) === 0 && cell(x, 26, z) === 0 &&
          cell(x + 1, 24, z) === 1 && cell(x + 1, 25, z) === 0 && cell(x + 1, 26, z) === 0) {
          return {x, z};
        }
      }
    }
    throw new Error('找不到相邻双格草地');
  })();
  holdOnly('chest', 2);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(chest().size, 18, '放一箱: 9+9=18(放箱即扩, 无需材料)');
  AdventureMode.onMouse(2, {x: spot.x + 1, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(chest().size, 27, '再放一箱: 9+18=27');
  /* 灌满 27 格后挖掉一箱: 容量缩回 18, 第 19~27 格存量留档不丢(不可见但零损失)。
     用工具灌(可堆叠物会并堆成少数几摞, 占不满格) */
  const inv = A.advGetInv();
  for (let i = 0; i < 27; i++) inv.slots[i] = {id: 'pick_iron', n: 1, dur: 1};
  for (let i = 0; i < 27; i++) A.advChestDeposit(i);
  assert.strictEqual(chest().slots.filter(Boolean).length, 27, '27 格全占(工具整槽搬不并堆)');
  /* drops:true: 2026-11-04 起 drops:false=拒绝破坏(挖不动), 本测试意旨箱子账本非 tier 门 */
  A.advBreakBlock(spot.x + 1, 25, spot.z, api.B_CHEST, {time: 1, drops: true});
  assert.strictEqual(chest().size, 18, '挖掉一箱: 容量 27→18(随现存箱子数缩放)');
  assert.ok(chest().slots[26], '第 27 格存量仍在档(不清理不丢失)');
  assert.strictEqual(chest().slots.filter(Boolean).length, 27, '挖箱不动账户内容(零损失口径)');
  /* 前 18 格照常存取; cleanup → 重进: 账本现算恢复, 存量原样 */
  A.advChestWithdraw(0);
  assert.deepStrictEqual({...inv.slots[0]}, {id: 'pick_iron', n: 1, dur: 1}, '缩容后前 18 格照常取回(耐久原样)');
  AdventureMode.cleanup();
  freshInit();
  assert.strictEqual(chest().size, 18, '重进容量按现存箱子数现算(一箱=18)');
  assert.strictEqual(chest().slots.filter(Boolean).length, 26, '重进 26 件存量原样(取走一件后 26; 容量回来自然可见)');
});

test('大宝箱联动: 背包快满提醒在做过箱子步后指向收纳(话术升级不改触发口径)', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  const inv = A.advGetInv();
  A.ADV.quest.counts.place_chest = 1; /* 模拟箱子步已做 */
  for (let i = 0; i < 24; i++) inv.slots[i] = {id: 'coal', n: 1};
  AdventureMode.update(0.51);
  assert.ok(spoken.some((s) => String(s).indexOf('箱子里') >= 0), '话术指向箱子(教过的机制被复用)');
  assert.ok(!spoken.some((s) => String(s).indexOf('合成一些') >= 0), '不再用合成出口');
});

/* ============ code-review 修复轮 S4: 提醒政策行为链(纯函数直测在 adventure-core.test.js) ============ */

test('S4① 低耐久预警行为链: 首次 <0.25 提醒一次, 同命不唠叨, 破板重置后再做同款可再预警', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  const warnCount = () => spoken.filter((s) => String(s).indexOf('快没劲') >= 0).length;
  /* 挥击磨损的行为入口: 准星锥内命中怪 → mkMelee onWear → advWearHeld('hit')
     (蓄力挖掘同缝, S3 合一后单一实现) */
  const swingWear = () => {
    globalThis.yaw = 0;
    listResult = [mkAdvMob('zombie', pos.x, 25, pos.z - 2.4, {attackCd: 99})];
    nextHit = {hp: 20, dead: false, freshDead: false};
    AdventureMode.onMouse(0);
    listResult = [];
    for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60); /* 烧掉 0.38s 挥击冷却 */
  };
  holdOnly('pick_wood', 1, 31); /* 31/120≈0.258: 下一击 30/120=0.25 恰在线上 */
  swingWear();
  assert.strictEqual(A.advGetInv().slots[0].dur, 30, '命中扣耐久(挥击路径)');
  assert.strictEqual(warnCount(), 0, '0.25 恰在线上不提醒(严小于口径)');
  A.advGetInv().slots[0].dur = 29; /* 下一击 28/120≈0.233 跌破线 */
  swingWear();
  assert.strictEqual(warnCount(), 1, '首次跌破提醒一次');
  swingWear(); /* 仍 <0.25 但本命已提醒过 */
  assert.strictEqual(warnCount(), 1, '同命第二次不唠叨(节流=账本)');
  A.advGetInv().slots[0].dur = 1; /* 下一击破板 */
  swingWear();
  assert.ok(!A.advGetInv().slots[0], '破板清槽(remove)');
  assert.ok(spoken.some((s) => String(s).indexOf('用坏了') >= 0), '破板安抚话术仍在');
  holdOnly('pick_wood', 1, 29); /* 再做一把同款(破板已重置账本) */
  swingWear();
  assert.strictEqual(warnCount(), 2, '破板重置: 新一把重新预警(每工具每命一次)');
});

test('S4② 背包快满行为链: 占用 ≥24/27 一次性 toast+TTS「背包快满啦，去合成一些吧」', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  calls.length = 0;
  const inv = A.advGetInv();
  const fullCount = () => spoken.filter((s) => String(s).indexOf('背包快满') >= 0).length;
  for (let i = 0; i < 23; i++) inv.slots[i] = {id: 'coal', n: 1};
  AdventureMode.update(0.51); /* 首查(init 复位半秒节流) */
  assert.strictEqual(fullCount(), 0, '23 格未到线不提醒');
  inv.slots[23] = {id: 'coal', n: 1}; /* 24/27 到线 */
  AdventureMode.update(0.51);
  assert.strictEqual(fullCount(), 1, '到 24/27 提醒一次');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('背包快满') >= 0),
      'toast 与 TTS 同文案');
  inv.slots[24] = {id: 'coal', n: 1}; /* 持续满格 */
  AdventureMode.update(0.51);
  assert.strictEqual(fullCount(), 1, '持续满格不重复轰炸');
  inv.slots[23] = null; inv.slots[24] = null; /* 回落(整理/合成腾格子) */
  AdventureMode.update(0.51);
  assert.strictEqual(fullCount(), 1, '回落不提醒(只重新武装) — 冷却口径: 回落再满的上升沿');
  inv.slots[23] = {id: 'coal', n: 1}; inv.slots[24] = {id: 'coal', n: 1}; /* 再满 */
  AdventureMode.update(0.51);
  assert.strictEqual(fullCount(), 2, '回落再满: 允许再提醒一次');
});

test('S4③ 工具坏指路行为链: 破板安抚 TTS 并句当前任务步 hint(挖掘路径实测)', () => {
  mem.clear();
  freshInit();
  spoken.length = 0;
  holdOnly('shovel_wood', 1, 1); /* 剩 1 耐久: 挖一块即破板 */
  const spot = findGrassSpot();
  aimDownAt(spot);
  AdventureMode.onMouse(0, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 8 && cell(spot.x, 24, spot.z) !== 0; i++) AdventureMode.update(0.15);
  assert.strictEqual(cell(spot.x, 24, spot.z), 0, '破坏完成');
  assert.ok(!A.advGetInv().slots[0], '工具归零消失');
  const broke = spoken.find((s) => String(s).indexOf('用坏了') >= 0);
  assert.ok(broke, '安抚 TTS 在场');
  assert.ok(broke.indexOf('不哭') >= 0, '安抚口径不变');
  assert.ok(broke.indexOf('接下来') >= 0 && broke.indexOf('原木') >= 0,
      '并句当前任务步 hint(第 1 步「捡回 5 根原木」——cancel-then-speak 不拆两句)');
  clearAim();
});

/* ============ 2026-10-23 玩法实测修复轮: 矿坑出得来 + 面板不弹出发菜单 + 回小屋逃生口 ============ */

test('修复①: 矿坑台阶每级恰 1 格 — 跳跃 1.42 格可登, 下得去也上得来(曾每级 2 格困人)', () => {
  freshInit();
  /* 坑心 → 坑沿(+x 轴逐环)取"顶部实心高度", 相邻差 ≤1 = 每步可跳上(修复前中心差 2 格) */
  const topSolid = (x, z) => {
    for (let y = 26; y >= 1; y--) if (cell(x, y, z) !== 0) return y;
    return 0;
  };
  for (const p of A.ADV.pits) {
    let prev = null;
    for (let k = 0; k <= p.r; k++) {
      /* T-FOR-11 裁决修测 N: 新手煤硐口段(敞槽削平+硐道顶棚, U稿 B.1 :170/:183
         申报剖面, 内容 x[105,123]×z[51,54])合法打断坑沿 +x 台阶面——豁免其列,
         台阶判据照旧覆盖坑心至坑沿其余段 */
      if (p.cz === 52 && p.cx + k >= 105 && p.cx + k <= 123) {
        prev = null;
        continue;
      }
      const top = topSolid(p.cx + k, p.cz);
      if (prev !== null) {
        assert.ok(top - prev <= 1,
            '台阶差 ≤1 格(距坑心 ' + k + '), 实差 ' + (top - prev) + ' — 跳跃 1.42 格上不来');
      }
      prev = top;
    }
  }
  /* 加深半径后坑底仍落在对应矿带内(可见性教学不回归) */
  assert.strictEqual(topSolid(A.ADV.pits[0].cx, A.ADV.pits[0].cz), 16,
      '煤坑底 y16(煤带 12~20)');
  assert.strictEqual(topSolid(A.ADV.pits[1].cx, A.ADV.pits[1].cz), 15,
      '铁坑底 y15(铁带 6~16)');
});

test('修复②: 面板关闭状态同步 — ✕/Esc 走 onClose 后 panelOpen 不卡 true(曾卡住挖不了矿)', () => {
  mem.clear();
  freshInit();
  AdventureMode.onKey('Tab');
  assert.strictEqual(A.ADV.panelOpen, true, 'Tab 开背包');
  A.advPanelClose(); /* ✕/Esc 统一出口(mkCraftPanel.close → onClose 也走这) */
  assert.strictEqual(A.ADV.panelOpen, false, '关闭后状态同步(修复前 ✕ 直 hide 卡 true)');
  A.advPanelClose(); /* 幂等: 已关再关不翻状态 */
  assert.strictEqual(A.ADV.panelOpen, false, '重复关闭幂等');
  AdventureMode.onKey('Tab'); /* Tab 路径不受影响: 再开 */
  assert.strictEqual(A.ADV.panelOpen, true);
  AdventureMode.onKey('Tab'); /* 再经 Tab 关 */
  assert.strictEqual(A.ADV.panelOpen, false);
});

test('修复③: 🏠 回小屋逃生口 — 满血传送 + 60s 冷却拒绝(受困自救, 不播死亡安抚)', () => {
  mem.clear();
  freshInit();
  /* 纯函数口径(core 直调): 冷却判据(60s 窗口, 边界恰 60 算就绪) */
  assert.strictEqual(advHomeReady(-1e9, 0), true, '从未用过: 立即可用');
  assert.strictEqual(advHomeReady(0, 59.9), false, '冷却内拒绝');
  assert.strictEqual(advHomeReady(0, 60), true, '边界 60s 恰就绪');
  /* 行为链: 残血受困 → 回家满血 + 传送出生点; 冷却内再按不传送 */
  const e = A.advGetPEnt();
  e.hp = 7; A.ADV.player.hp = 7;
  A.ADV.homeCd = -1e9;
  calls.length = 0;
  AdventureMode.onKey('KeyH');
  assert.strictEqual(A.ADV.player.hp, A.ADV.player.maxHp, '回家满血');
  assert.ok(calls.some((c) => c[0] === 'spawn' && c[1] === A.ADV.spawn.x && c[4] &&
      c[4].yaw === A.ADV.spawn.yaw), '传送回出生小屋(带朝向)');
  const cdAfter = A.ADV.homeCd;
  e.hp = 7; A.ADV.player.hp = 7;
  AdventureMode.onKey('KeyH'); /* 假时钟恒 0: 冷却未过 */
  assert.strictEqual(A.ADV.player.hp, 7, '冷却内不回血');
  assert.strictEqual(A.ADV.homeCd, cdAfter, '冷却时间不被刷新');
  assert.strictEqual(calls.filter((c) => c[0] === 'spawn').length, 1, '冷却内不传送');
});

/* ============ 方块级联(设计稿 D4/D5/P6): 砍树行为链 — 「砍树悬浮」bug 的修复面 ============ */

/* 找一棵带树冠、±6 内无其它树干的自然树(确定性生成, 草地顶 y=24/干基 y=25) */
function findLoneTree() {
  for (let z = 4; z < D - 4; z++) {
    for (let x = 4; x < W - 4; x++) {
      if (cell(x, 25, z) !== 5 || cell(x, 26, z) !== 5) continue;
      if (cell(x, 29, z) !== 7 && cell(x, 30, z) !== 7) continue; /* 有树冠(th=4~6 通用) */
      let alone = true;
      for (let dz = -6; dz <= 6 && alone; dz++) {
        for (let dx = -6; dx <= 6; dx++) {
          if ((dx || dz) && cell(x + dx, 25, z + dz) === 5) {
            alone = false; break;
          }
        }
      }
      if (alone) return {x, z};
    }
  }
  throw new Error('地图上找不到独立树');
}
function treeLeaves(t) {/* 该树树冠盒(干±2 × y27..31)内树叶数 */
  let n = 0;
  for (let y = 27; y <= 31; y++) {
    for (let z = t.z - 2; z <= t.z + 2; z++) {
      for (let x = t.x - 2; x <= t.x + 2; x++) if (cell(x, y, z) === 7) n++;
    }
  }
  return n;
}

test('方块级联①: 砍树底一节=整树倒 — 干/叶全清+原木掉落雨+话术', () => {
  mem.clear();
  freshInit();
  const t = findLoneTree();
  assert.ok(treeLeaves(t) >= 40, '树冠 ~49 叶');
  A.advBreakBlock(t.x, 25, t.z, 5, {time: 3, drops: true});
  for (let y = 25; y <= 31; y++) assert.strictEqual(cell(t.x, y, t.z), 0, '干列 y=' + y + ' 清空');
  assert.strictEqual(treeLeaves(t), 0, '树冠全清(4 格内已无原木)');
  const logs = dropsState.spawned.filter((d) => d.id === 'log').length;
  assert.ok(logs >= 4, '原木掉落 ≥4(触发块+级联默认表), 实际 ' + logs);
  assert.ok(spoken.some((s) => String(s).indexOf('大树倒啦') >= 0), '整树倒话术');
});

test('方块级联②(红线): 级联块全量记账 — cleanup 落盘→重进(重建+重放)整树不复活', () => {
  mem.clear();
  freshInit();
  const t = findLoneTree();
  A.advBreakBlock(t.x, 25, t.z, 5, {time: 3, drops: true});
  assert.strictEqual(treeLeaves(t), 0, '砍后树冠清空');
  AdventureMode.cleanup(); /* 落盘 */
  freshInit(); /* 重进: 确定性重建 + edits 重放 */
  for (let y = 25; y <= 31; y++) {
    assert.strictEqual(cell(t.x, y, t.z), 0, '重进: 干列不复活(级联块漏记会复活半棵树)');
  }
  assert.strictEqual(treeLeaves(t), 0, '重进: 树冠不复活');
});

test('方块级联③: 挖火把/树苗的底座 → 依附块脱落掉落, 树苗计时撤销', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('torch', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_TORCH, '火把放上草地');
  A.advBreakBlock(spot.x, 24, spot.z, 1, {time: 1, drops: true});
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '火把随底座脱落');
  assert.ok(dropsState.spawned.some((d) => d.id === 'torch'), '火把掉落(默认表, 可捡回)');
  const spot2 = findGrassSpot(); /* 首块草地已挖开, 顺位找到下一块(确定性) */
  holdOnly('sapling', 1);
  AdventureMode.onMouse(2, {x: spot2.x, y: 24, z: spot2.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot2.x, 25, spot2.z), api.B_SAPLING, '树苗放上草地');
  assert.strictEqual(A.advSaplings.size, 1, '挂上 20s 计时');
  A.advBreakBlock(spot2.x, 24, spot2.z, 1, {time: 1, drops: true});
  assert.strictEqual(cell(spot2.x, 25, spot2.z), 0, '树苗随底座脱落');
  assert.strictEqual(A.advSaplings.size, 0, '计时撤销(advCascadeApply 清理)');
  assert.ok(dropsState.spawned.some((d) => d.id === 'sapling'), '树苗掉落(可捡回重种)');
});

test('方块级联④: TNT 波及原木 → 整树级联倒 — 默认表掉落, 不进任务(P6)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  for (let y = 25; y <= 32; y++) api.setBlockRaw(spot.x, y, spot.z, 5); /* 8 节高原木柱 */
  api.setBlockRaw(spot.x, 25, spot.z, api.B_TNT); /* 爆源=柱基换装 TNT(走引信行为链起爆) */
  holdOnly(null); /* 空手短按点燃(手持任意口径) */
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  AdventureMode.onMouse(0, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  AdventureMode.update(0.05); /* 松手即点燃 */
  listResult = [];
  for (let i = 0; i < 32; i++) AdventureMode.update(0.05); /* 1.6s > 引信 1.5s 起爆 */
  for (let y = 25; y <= 32; y++) assert.strictEqual(cell(spot.x, y, spot.z), 0, '整柱清空');
  const logs = dropsState.spawned.filter((d) => d.id === 'log').length;
  assert.ok(logs >= 4, '级联原木默认表必得(源块破坏即掀整柱), 实际 ' + logs);
  assert.ok(Object.keys(A.ADV.quest.counts).every((k) => k.indexOf('mine_') !== 0),
      'TNT 链(含级联)不进任务计数(TNT 掀掉的不算)');
});

test('方块级联⑤(二期 D7): 沙随底座沉降 — 移动两格记账, 重进不错位(红线)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('sand', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), 8, '沙放草地顶(脚下实心, 放置不落)');
  A.advBreakBlock(spot.x, 24, spot.z, 1, {time: 1, drops: true}); /* 挖草皮 */
  assert.strictEqual(cell(spot.x, 24, spot.z), 8, '沙落进挖开的格(规则④)');
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '原位空出');
  /* 红线: 触发格先记+移动后记(last-write-wins), 重进不错位 */
  AdventureMode.cleanup();
  freshInit();
  assert.strictEqual(cell(spot.x, 24, spot.z), 8, '重进: 沙在落位');
  assert.strictEqual(cell(spot.x, 25, spot.z), 0, '重进: 原位不复活(两格记账)');
});

test('方块级联⑥(三期 P15): 砍树干中段=整树倒(树桩连带) — 干/叶全清+话术', () => {
  mem.clear();
  freshInit();
  const t = findLoneTree();
  assert.ok(treeLeaves(t) >= 40, '布景: 树冠在场');
  A.advBreakBlock(t.x, 26, t.z, 5, {time: 3, drops: true}); /* 砍第二节 */
  for (let y = 25; y <= 31; y++) assert.strictEqual(cell(t.x, y, t.z), 0, '干列全清 y=' + y + '(含树桩)');
  assert.strictEqual(treeLeaves(t), 0, '树冠全清(旧口径树桩会撑起 15~49 片浮空叶)');
  assert.ok(spoken.some((s) => String(s).indexOf('大树倒啦') >= 0), '整树倒话术');
  const logs = dropsState.spawned.filter((d) => d.id === 'log').length;
  assert.ok(logs >= 4, '原木掉落含树桩(材料零损失), 实际 ' + logs);
});

test('方块级联⑦(三期 P14 红线): 旧档浮空冠重进治愈 — 治愈记账落盘, 二次进世界幂等', () => {
  mem.clear();
  freshInit();
  const t = findLoneTree();
  assert.ok(treeLeaves(t) >= 40, '布景: 树冠在场');
  /* 模拟级联合并前的旧档: 当年砍光树干只记 edits(那个年代无级联) → 重进剩浮空冠 */
  const edits = [];
  for (let y = 25; cell(t.x, y, t.z) === 5; y++) edits.push([t.x + ',' + y + ',' + t.z, 0]);
  assert.ok(edits.length >= 4, '树干 edits 在场');
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits}));
  freshInit(); /* 重进: 重建+重放 → P14 清扫治愈 */
  assert.strictEqual(treeLeaves(t), 0, '孤儿冠被清扫治愈(静默, 无掉落无话术)');
  for (let y = 25; y <= 31; y++) assert.strictEqual(cell(t.x, y, t.z), 0, '干列空');
  assert.ok(!dropsState.spawned.some((d) => d.id === 'sapling' || d.id === 'apple'),
      '治愈不掉落(装场期迁移不是游戏事件, 防刷档)');
  AdventureMode.cleanup(); /* 治愈记账落盘 */
  const saved = JSON.parse(mem.get('adventure_world_save'));
  const healN = saved.edits.home.length - edits.length;
  assert.ok(healN >= 40, '治愈格逐块记账(漏记=重进复活/重复清扫), 实际新增 ' + healN);
  freshInit(); /* 二次进世界: 幂等 */
  assert.strictEqual(treeLeaves(t), 0, '二次进: 依然干净');
  AdventureMode.cleanup();
  const saved2 = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(saved2.edits.home.length, saved.edits.home.length, '幂等: 二次进世界零新增治愈记账');
});

/* ============ F4 牧场(二期设计稿 §4): 散布在场 / 收获链 / 恐惧游荡 / 死畜账 / 熟食链 ============ */

test('F4 牧场: init 动物在场 — 确定性清单 10 只(牛2羊2猪3鸡3)挂 __livestockIdx, 重进原位复现', () => {
  mem.clear();
  freshInit();
  const herd = () => mobsState.spawned.filter((m) => m.__livestockIdx != null);
  const h1 = herd();
  assert.strictEqual(h1.length, 10, '2 群共 10 只');
  assert.deepStrictEqual(h1.map((m) => m.__livestockIdx).sort((a, b) => a - b),
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], '索引 0..9 各一只(死畜账的对账键)');
  const byType = {};
  for (const m of h1) {
    assert.strictEqual(m.cfg.passive, true, m.type + ' 带 passive 旗标(表照抄)');
    byType[m.type] = (byType[m.type] || 0) + 1;
  }
  assert.deepStrictEqual(byType, {cow: 2, sheep: 2, pig: 3, chicken: 3}, '群位 A 牛羊 / 群位 B 猪鸡');
  /* 不贴脸: 群位离出生 ≥15(环带 ≤1.8, 条目至少 13 格外) */
  for (const m of h1) {
    assert.ok(Math.hypot(m.pos.x - A.ADV.spawn.x, m.pos.z - A.ADV.spawn.z) > 13,
        '牧场离出生小屋足够远(群位 ≥15 的推论)');
  }
  /* 重进复现: 位置不存档, 重进回散布原位(确定性清单, 设计稿 §6 差异清单) */
  const snap1 = h1.map((m) => [m.__livestockIdx, m.type, +m.pos.x.toFixed(6), +m.pos.z.toFixed(6)])
      .sort((a, b) => a[0] - b[0]);
  freshInit();
  const snap2 = herd().map((m) => [m.__livestockIdx, m.type, +m.pos.x.toFixed(6), +m.pos.z.toFixed(6)])
      .sort((a, b) => a[0] - b[0]);
  assert.deepStrictEqual(snap2, snap1, '重进散布原位逐字段复现');
});

test('F4 收获链: 击杀动物掉落掷骰照常 + killBurst verb「收获」 + kill_mob 不记账(战斗步只认怪物)', () => {
  mem.clear();
  freshInit();
  dropsState.spawned.length = 0;
  /* 掉落链: init 挂的 onDeath 回调掷骰(收获与怪物击杀同一管线, 零新逻辑) */
  mobsState.deathCbs[0]({type: 'cow', pos: {x: 45, y: 25, z: 45}, __livestockIdx: 0});
  assert.deepStrictEqual(dropsState.spawned.map((d) => d.id).sort(), ['leather', 'raw_beef'],
      '牛掉生牛肉+皮革(MOB_DROPS 表)');
  assert.ok(dropsState.spawned.every((d) => d.y === 25.8 && d.x === 45), '落点=尸体上方 0.8(击杀观感同款)');
  assert.deepStrictEqual(A.getSaveView().world.livestock,
      {home: {dead: [0], bred: [], sheared: {}}, desert: {dead: [], bred: [], sheared: {}},
        snow: {dead: [], bred: [], sheared: {}}, swamp: {dead: [], bred: [], sheared: {}},
        nether: {dead: [], bred: [], sheared: {}}, den: {dead: [], bred: [], sheared: {}},
        town: {dead: [], bred: [], sheared: {}}},
      '死畜索引顺手落账(同一回调; v3 三栏桶: dead/bred/sheared 剪毛账; den 桶 den-nest D8; town 空桶 §6.3.3 恒空不播种)');
  /* 收获观感 + 不记账(挥击行为链: 准星锥内命中, 脚本 freshDead) */
  globalThis.yaw = 0;
  pos.x = 40; pos.y = 25; pos.z = 50;
  calls.length = 0;
  listResult = [mkAdvMob('cow', 40, 25, 47.4)];
  nextHit = {hp: 0, dead: true, freshDead: true};
  AdventureMode.onMouse(0);
  listResult = [];
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('收获') >= 0),
      'killBurst verb=收获(温和口径替代「击杀」)');
  assert.strictEqual(A.ADV.quest.counts.kill_mob, undefined, 'kill_mob 不记动物(收获不是战斗)');
  assert.strictEqual(A.ADV.killCount, 1, '击杀计数照走(toast 口径共用)');
  /* 对照: 怪物击杀照旧「击杀」+记账(先烧掉 0.38s 挥击冷却再补一击) */
  calls.length = 0;
  for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60);
  listResult = [mkAdvMob('zombie', 40, 25, 47.4)];
  nextHit = {hp: 0, dead: true, freshDead: true};
  AdventureMode.onMouse(0);
  listResult = [];
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('击杀') >= 0), '怪物照旧 verb=击杀');
  assert.strictEqual(A.ADV.quest.counts.kill_mob, 1, '战斗教学步只认怪物');
});

test('F4 恐惧游荡: 玩家靠近 ≤2.5 让开(×0.8 背向) · 受击存活 3 秒逃窜(×2.2) · 不进战斗 AI 不反击', () => {
  mem.clear();
  freshInit();
  const cow = mkAdvMob('cow', 47, 25, 79.5); /* 玩家正北 2.5 格(恰让开圈沿, 含等号);
    2026-10-27 起场景挪进围栏钳制带内——advHerdClamp 会把栏外牲畜一帧收回,
    测试牛须在带内才走得到受击链(生产中牲畜只在栏内, 语义不变) */
  globalThis.yaw = 0; /* 面朝 -Z */
  globalThis.pos.x = 47; globalThis.pos.y = 25; globalThis.pos.z = 82;
  listResult = [cow];
  moveLog.length = 0;
  hitLog.length = 0;
  AdventureMode.update(1 / 60);
  const avoid = moveLog.find((e) => e.m === cow);
  assert.ok(avoid && avoid.dz < 0 && Math.abs(avoid.dx) < 1e-9, '缓步让开: 背向玩家(dz<0)');
  assert.ok(Math.abs(Math.abs(avoid.dz) - 1.4 * 0.8 / 60) < 1e-9,
      '让开速度 = speed×0.8(牛 1.4): ' + avoid.dz.toFixed(5));
  assert.strictEqual(hitLog.length, 0, '不反击(动物零伤害也不出手)');
  /* 受击存活 → 逃窜计时挂实体私有字段, 随后 3 秒 ×2.2 背向 */
  nextHit = {hp: 10, dead: false, freshDead: false};
  AdventureMode.onMouse(0); /* 挥击命中: 动物是 Mobs 实体, 准星锥内最近怪天然在列 */
  assert.strictEqual(cow.__fleeT, 3, '受击存活 → __fleeT=3(私有字段挂受击时刻)');
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  const flee = moveLog.find((e) => e.m === cow);
  assert.ok(flee && flee.dz < 0, '逃窜方向背向玩家');
  assert.ok(Math.abs(Math.abs(flee.dz) - 1.4 * 2.2 / 60) < 1e-9,
      '逃窜速度 = speed×2.2: ' + flee.dz.toFixed(5));
  /* 计时到期 + 玩家在 2.5 格外 → 原地平静(关掉闲逛便于断言) */
  cow.__fleeT = 0;
  cow.__ambleT = 999;
  cow.__ambleWalk = false;
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(!moveLog.some((e) => e.m === cow), '逃窜结束且玩家在圈外: 不动(不追击不恋战)');
  assert.ok(!hitLog.some((h) => h.m.pos === globalThis.pos), '全程不反击(hitLog 里只有玩家挥击的那一记)');
});

test('索敌视野=实走距离: 墙后(walkDist=∞)不追不动 · 直线超圈不查 · 可达照追 · 隔墙不出手', () => {
  /* 2026-11 穿墙票: 旧口径 aggro 按直线量距——墙后玩家在半径内被假索敌,
     怪贴脸穿墙追。新口径走 Mobs.walkDist(实走搜索), 本测试钉模式布线
     (真 BFS 的墙/绕行/立柱行为面在 mobs.test.js); 家锚在脚下(distHome=0)
     时非索敌态站桩不动, 不误触收队 */
  mem.clear();
  freshInit();
  globalThis.yaw = 0;
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  const zb = mkAdvMob('zombie', 40, 25, 45.5, {__nightHome: {x: 40, z: 45.5}});
  /* 墙后: 直线 4.5 在索敌圈内但实走 ∞ → 站桩不动(不假索敌) */
  listResult = [zb];
  nextWalkDist = Infinity;
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(!moveLog.some((e) => e.m === zb), '实走超圈: 不追不动(大于警觉范围就站桩)');
  assert.ok(walkLog.some((e) => e.z0 === 45.5 && e.z1 === 50), '直线在圈内 → 查了实走距离');
  /* 直线超圈: 不查(直线是实走的下界, 粗筛短路免空跑) */
  globalThis.pos.z = 80; /* 直线 34.5 > 索敌 12 */
  walkLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(walkLog.length, 0, '直线超圈不发起搜索(下界短路)');
  /* 可达(实走 3 ≤ 12): 追击照旧(逼近分支 move 在账; __wdT=0 越过 0.4s 节流窗立即重查) */
  globalThis.pos.z = 50;
  nextWalkDist = 3;
  zb.__wdT = 0; /* 清节流钟: 下一帧即重查实走距离(F4 测试 poke 私有字段同款) */
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(moveLog.some((e) => e.m === zb), '实走在圈内: 照常追击');
  /* 隔墙不出手: 直线 2 在攻击圈内但实走 ∞(薄墙后) → 不打; 实走 ≤2 照打 */
  const zb2 = mkAdvMob('zombie', 40, 25, 48, {__nightHome: {x: 40, z: 48}, attackCd: 0});
  nextWalkDist = Infinity;
  listResult = [zb2];
  hitLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(!hitLog.some((h) => h.m.pos === globalThis.pos), '隔墙不出手(贴身攻击实走门 ≤2)');
  nextWalkDist = 2;
  zb2.__wdT = 0; /* 同上: 立即重查 */
  AdventureMode.update(1 / 60);
  assert.ok(hitLog.some((h) => h.m.pos === globalThis.pos), '实走 ≤2 照打(直线攻击圈不受损)');
  /* 贴脸续进(2026-11-06 僵立票回归锁): 直线在攻击圈内但列距 >2(对角跨柱
     角) → 继续逼近不僵立(原版停圈上既不开打也不追=玩家站着永远不被打),
     且列距 >2 仍不出手(穿墙门不动摇) */
  const zb3 = mkAdvMob('zombie', 40, 25, 48, {__nightHome: {x: 40, z: 48}, attackCd: 0});
  nextWalkDist = 3;
  listResult = [zb3];
  moveLog.length = 0;
  hitLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.ok(moveLog.some((e) => e.m === zb3), '列距 >2 未开打: 继续逼近不僵立(死锁回归锁)');
  assert.ok(!hitLog.some((h) => h.m.pos === globalThis.pos), '列距 >2 不出手(穿墙门不动摇)');
  listResult = [];
});

test('F4 死畜记账: 击杀动物 → dead 索引落账随档 → 重进该索引不复活(牧场不重生, MC 口径)', () => {
  mem.clear();
  freshInit();
  const herd = mobsState.spawned.filter((m) => m.__livestockIdx != null);
  assert.strictEqual(herd.length, 10, '前提: 满员牧场');
  const victim = herd[4]; /* 群位 B 首只猪 */
  dropsState.spawned.length = 0;
  mobsState.deathCbs[0](victim); /* 走真实 onDeath 回调(掉落+落账同帧) */
  const deadBuckets = {home: {dead: [victim.__livestockIdx], bred: [], sheared: {}},
    desert: {dead: [], bred: [], sheared: {}}, snow: {dead: [], bred: [], sheared: {}},
    swamp: {dead: [], bred: [], sheared: {}}, nether: {dead: [], bred: [], sheared: {}},
    den: {dead: [], bred: [], sheared: {}}, town: {dead: [], bred: [], sheared: {}}};
  assert.deepStrictEqual(A.getSaveView().world.livestock, deadBuckets, '死畜账在内存(v3 三栏桶形状)');
  assert.ok(dropsState.spawned.length >= 1, '掉落照常(收获链不断)');
  AdventureMode.cleanup();
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.deepStrictEqual(sv.livestock, deadBuckets, '死畜索引随世界档落盘(home 桶)');
  freshInit();
  const again = mobsState.spawned.filter((m) => m.__livestockIdx != null);
  assert.strictEqual(again.length, 9, '重进 9 只(死畜不复活)');
  assert.ok(!again.some((m) => m.__livestockIdx === victim.__livestockIdx), '被杀索引不再生成');
  assert.strictEqual(again.filter((m) => m.type === 'pig').length, 2, '猪少一只(不重生)');
  assert.strictEqual(again.filter((m) => m.type === 'cow').length, 2, '别的群原样');
});

/* ============ 剪羊毛(2026-10-28): 剪毛不伤羊 + 隔天毛长回 ============ */

test('剪羊毛行为链: 右键对准羊 → 掉羊毛 1~3 + 羊进没毛态 + 剪毛账落桶 + 耐久 −1 + shear 音; 剪毛零伤害', () => {
  mem.clear();
  freshInit();
  holdOnly('shears', 1, 500);
  /* 触屏条边沿重声明: 选中剪刀 → 基表 4 键(2026-11-07 用户票起基表含「任务」键) + ✂️ 剪羊毛键 */
  assert.ok(Array.isArray(touchList) && touchList.length === 5, '触屏条 = 基表 4 + 剪羊毛键 1');
  const useKey = touchList.find((b) => b.icon === 'shear');
  assert.ok(useKey && useKey.label === '剪羊毛', '剪羊毛专用键: shear 图标(委托剪刀物品图)+无障碍名');
  globalThis.dayTime = 5000; /* 剪毛时刻(落账断言用) */
  globalThis.yaw = 0; /* 面朝 -Z */
  pos.x = 47; pos.y = 25; pos.z = 82;
  const sheep = mkAdvMob('sheep', 47, 25, 80, {__livestockIdx: 2}); /* 正前方 2 格(锥内) */
  listResult = [sheep];
  dropsState.spawned.length = 0;
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0}); /* 右键 = 使用档剪毛 */
  assert.strictEqual(sheep.__sheared, true, '羊进没毛态(实体旗标)');
  assert.deepStrictEqual(sheep.hideSlots, ['woolBody', 'woolHead'], '羊毛独立骨整骨隐藏(render 逐实例跳过)');
  assert.strictEqual(hitLog.length, 0, '剪毛零伤害(温和收获口径, 不进 Mobs.hit)');
  const woolN = dropsState.spawned.filter((d) => d.id === 'wool').reduce((s, d) => s + d.n, 0);
  assert.ok(woolN >= 1 && woolN <= 3, '掉羊毛 1~3 团(MC 口径): ' + woolN);
  assert.ok(dropsState.spawned.every((d) => d.id !== 'wool' || d.y === 25.8), '落点=羊身上方 0.8(掉落同款)');
  assert.strictEqual(A.advGetInv().slots[0].dur, 499, '剪刀耐久 −1');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'shear'), 'shear 音(咔嚓)');
  assert.deepStrictEqual(A.getSaveView().world.livestock.home.sheared, {'2': 5000},
      '剪毛账落桶 {索引: 剪毛时刻}(世界档 v3)');
  /* 已剪的羊: 再点不掉毛(话术提示等长回) */
  for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60); /* 推过挥击/剪共用冷却 */
  dropsState.spawned.length = 0;
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(dropsState.spawned.filter((d) => d.id === 'wool').length, 0, '已剪的羊不再掉毛');
  assert.strictEqual(A.advGetInv().slots[0].dur, 499, '空剪不扣耐久(没剪成)');
  /* 非羊目标: 对准牛 → 提示话术, 不掉毛不扣耐久(先烧过 3s 话术节流窗) */
  for (let i = 0; i < 240; i++) AdventureMode.update(1 / 60);
  spoken.length = 0;
  listResult = [mkAdvMob('cow', 47, 25, 80)];
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0});
  assert.ok(spoken.some((s) => String(s).indexOf('毛茸茸的羊') >= 0), '对准牛 → 引导话术');
  assert.strictEqual(dropsState.spawned.filter((d) => d.id === 'wool').length, 0, '牛不掉羊毛');
  /* 幼崽免剪(免伤同口径): __baby 旗标不被选为目标 */
  listResult = [mkAdvMob('sheep', 47, 25, 80, {__baby: true})];
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(dropsState.spawned.filter((d) => d.id === 'wool').length, 0, '幼崽不被剪');
  listResult = [];
});

test('剪羊毛触屏专用键: holdAct 直调执行器 = 右键同轨(一次性动作不进连发)', () => {
  mem.clear();
  freshInit();
  holdOnly('shears', 1, 500);
  const useKey = touchList.find((b) => b.icon === 'shear');
  globalThis.yaw = 0;
  pos.x = 47; pos.y = 25; pos.z = 82;
  const sheep = mkAdvMob('sheep', 47, 25, 80, {__livestockIdx: 3});
  listResult = [sheep];
  assert.strictEqual(useKey.holdAct(), false, 'holdAct 返 false(一次性, 不进连发)');
  assert.strictEqual(sheep.__sheared, true, '专用键直调执行器 → 剪毛(与右键同一管线)');
  listResult = [];
});

test('剪羊毛隔天长回: dayTime 回绕沿(自然过午夜/睡醒跳零) → 毛长回来+剪毛账销', () => {
  mem.clear();
  freshInit();
  holdOnly('shears', 1, 500);
  globalThis.dayTime = 5000;
  globalThis.yaw = 0;
  pos.x = 47; pos.y = 25; pos.z = 82;
  const sheep = mkAdvMob('sheep', 47, 25, 80, {__livestockIdx: 2});
  listResult = [sheep];
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(sheep.__sheared, true, '前提: 已剪');
  sheep.__fleeT = 0; sheep.__ambleT = 999; sheep.__ambleWalk = false; /* 静置便于断言 */
  AdventureMode.update(1 / 60); /* 对表帧: prevT=5000(账本随会话复位后, 首帧语义=对表) */
  globalThis.dayTime = 100; /* 模拟回绕沿(5000 → 过午夜 → 次日 100) */
  AdventureMode.update(1 / 60); /* 跨沿帧: 日计数 +1 → 长回施加 */
  assert.strictEqual(sheep.__sheared, false, '隔一天毛长回来');
  assert.strictEqual(sheep.hideSlots, null, '羊毛 overlay 恢复显示');
  assert.deepStrictEqual(A.getSaveView().world.livestock.home.sheared, {}, '剪毛账销(桶回空)');
  listResult = [];
});

test('剪毛跨档: 剪毛账随世界档 → 重进没毛态复现; 离场跨天后重进 = 毛已长回(账销)', () => {
  mem.clear();
  freshInit();
  holdOnly('shears', 1, 500);
  globalThis.dayTime = 5000;
  globalThis.yaw = 0;
  pos.x = 47; pos.y = 25; pos.z = 82;
  listResult = [mkAdvMob('sheep', 47, 25, 80, {__livestockIdx: 2})];
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0});
  listResult = [];
  AdventureMode.cleanup();
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.deepStrictEqual(sv.livestock.home.sheared, {'2': 5000}, '剪毛时刻随世界档落盘');
  freshInit(); /* 重进: dayTime=5000(同一天) → 没毛态复现 */
  const again = mobsState.spawned.find((m) => m.__livestockIdx === 2);
  assert.strictEqual(again.type, 'sheep', '前提: 2 号是羊');
  assert.strictEqual(again.__sheared, true, '重进没毛态复现');
  assert.deepStrictEqual(again.hideSlots, ['woolBody', 'woolHead'], '羊毛 overlay 仍隐藏');
  /* 离场跨天: 档里 dayTime 已回绕到剪毛时刻之前 → 播种时判「已长回」销账 */
  const sv2 = JSON.parse(mem.get('adventure_world_save'));
  sv2.dayTime = 100;
  mem.set('adventure_world_save', JSON.stringify(sv2));
  freshInit();
  const back = mobsState.spawned.find((m) => m.__livestockIdx === 2);
  assert.strictEqual(back.__sheared, undefined, '跨天后重进: 有毛(不挂没毛态)');
  assert.strictEqual(back.hideSlots, undefined, '羊毛 overlay 正常显示');
  assert.deepStrictEqual(A.getSaveView().world.livestock.home.sheared, {}, '过期剪毛账播种时销');
});

test('会话复位注册表收口①: 节流器/羊毛跨沿账本重进归零(卡1观察项, 行为变更拍板)', () => {
  mem.clear();
  freshInit();
  A.advSessionLedgerSet({woolPrevT: 6000, woolDayN: 5, farmHintT: 3,
    breedT: 2, smeltTtsT: 9, stoneEggT: 30}); /* 污染六件账(写入测试缝) */
  AdventureMode.cleanup();
  const t = A.advSessionLedger();
  assert.strictEqual(t.woolPrevT, null, 'cleanup: prevT 归 null(重进重对表)');
  assert.strictEqual(t.woolDayN, 0, 'cleanup: 会话日计数归零');
  assert.strictEqual(t.farmHintT, 0, 'cleanup: 农田引导节流归零');
  assert.strictEqual(t.breedT, 0, 'cleanup: 繁育节拍归零');
  assert.strictEqual(t.smeltTtsT, 0, 'cleanup: 熔炼播报节流归零');
  assert.strictEqual(t.stoneEggT, 0, 'cleanup: 石阵点击节流归零');
});

test('会话复位注册表收口②: stale prevT 重进不伪计回绕 — 当天剪的毛不提前长回', () => {
  mem.clear();
  freshInit();
  holdOnly('shears', 1, 500);
  globalThis.dayTime = 5000;
  globalThis.yaw = 0;
  pos.x = 47; pos.y = 25; pos.z = 82;
  listResult = [mkAdvMob('sheep', 47, 25, 80, {__livestockIdx: 2})];
  AdventureMode.onMouse(2, {x: 47, y: 24, z: 79, nx: 0, ny: 1, nz: 0});
  listResult = [];
  globalThis.dayTime = 6000;
  AdventureMode.update(1 / 60); /* herd tick 首帧对表 → prevT=6000(同天不跨沿) */
  AdventureMode.cleanup();
  /* 重进采用比 prevT 早的时刻(5s 落盘节流窗内丢新值的旧档形态)——老账本会把
     5500<6000 误判成回绕沿 → 当天剪的毛立即长回 */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  sv.dayTime = 5500;
  mem.set('adventure_world_save', JSON.stringify(sv));
  freshInit();
  const again = mobsState.spawned.find((m) => m.__livestockIdx === 2);
  assert.strictEqual(again.__sheared, true, '前提: 同天重进没毛态复现');
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advSessionLedger().woolDayN, 0, '首帧重对表: 不伪计新的一天');
  assert.strictEqual(again.__sheared, true, '当天剪的毛不提前长回(伪回绕回归钉)');
  assert.deepStrictEqual(again.hideSlots, ['woolBody', 'woolHead'], '羊毛 overlay 仍隐藏');
});

test('剪过毛的羊死亡不掉羊毛(MC 口径): 肉照掉, 击杀账照走', () => {
  mem.clear();
  freshInit();
  dropsState.spawned.length = 0;
  mobsState.deathCbs[0]({type: 'sheep', pos: {x: 45, y: 25, z: 45}, __livestockIdx: 2, __sheared: true});
  const ids = dropsState.spawned.map((d) => d.id);
  assert.ok(!ids.includes('wool'), '没毛的羊不掉羊毛: ' + ids.join(','));
  assert.ok(ids.includes('raw_mutton'), '生羊肉照掉(MOB_DROPS 表)');
  assert.deepStrictEqual(A.getSaveView().world.livestock.home.dead, [2], '死畜账照走');
  assert.deepStrictEqual(A.getSaveView().world.livestock.home.sheared, {}, '死畜剪毛账一并销(不留孤儿)');
});

test('剪毛档形兼容: 老单账 {dead:[..]} 读档 → home 桶收敛 v3 三栏(sheared 恒在, 不出残缺桶)', () => {
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({edits: [], map: 'home', pos: null, hp: null,
    furnaces: [], livestock: {dead: [1]}, dayTime: 0}));
  freshInit();
  assert.deepStrictEqual(A.getSaveView().world.livestock.home, {dead: [1], bred: [], sheared: {}},
      '老单账 → 三栏桶(缺 sheared 的残缺桶会让剪毛账读写炸, 本断言钉住)');
});


test('F4 熟食链: 炉烧生肉→熟肉(SMELTS 四条, 与矿物同套节律) + 吃熟肉走饥饿营养口径(P4: hunger+8 不回血)', () => {
  /* 纯表复核(逐条钉口径在 craft-core.test; 此处验探险消费面) */
  assert.strictEqual(smeltOf('raw_beef'), 'cooked_beef');
  assert.strictEqual(smeltOf('raw_porkchop'), 'cooked_porkchop');
  assert.strictEqual(smeltOf('raw_chicken'), 'cooked_chicken');
  assert.strictEqual(smeltOf('raw_mutton'), 'cooked_mutton');
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  const fk = api.blockKey(spot.x, 25, spot.z);
  A.advFurnace.map.set(fk, {input: {id: 'raw_beef', n: 1}, fuel: {id: 'coal', n: 1}, out: null, heat: 0, prog: 0});
  for (let i = 0; i < 60; i++) AdventureMode.update(0.05); /* 3s > 2.5s 烧成一件 */
  assert.deepStrictEqual(A.advFurnace.state(fk).out, {id: 'cooked_beef', n: 1}, '生牛肉烧成牛排');
  /* 吃熟肉(T-H04 改口径): 长按完成 → hunger+8(P4 营养模型), HP 不动(旧「回血 8」退役) */
  A.advGetPEnt().hp = 20;
  A.ADV.player.hp = 20; /* 账本与实体同源(死亡政策口径) */
  A.ADV.player.hunger = 10; A.ADV.player.sat = 0;
  holdOnly('cooked_beef', 2);
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0}); /* 按下起步 */
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留 advMouseHeld 污染后续测试, 最小复现 [F4+TNT]) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 1.65s ≥ eatS 完成 */
    assert.strictEqual(A.advGetInv().slots[0].n, 1, '吃掉 1 个');
    assert.strictEqual(A.ADV.player.hunger, 18, '牛排 hunger+8(10→18, spec §4.3 正典「生不如熟」档)');
    assert.ok(Math.abs(A.ADV.player.sat - 12.8) < 1e-9, 'sat=min(0+12.8, 18)=12.8(好档 0.8 系数, research §7)');
    assert.strictEqual(A.advGetPEnt().hp, 20, '吃熟肉不再直回 HP(P4: 食物回饥饿, 饥饿回血)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
});

/* ============ 昼夜 D5 夜怪壳层(mc-daylight-torch §6.2) ============ */

test('昼夜 D5 夜怪刷怪: 夜间到拍环带出怪挂 __nightMob/__nightHome · 满配额封顶', () => {
  mem.clear();
  freshInit();
  const before = mobsState.spawned.length; /* init 的巢穴+牧场存量(不进配额口径: list 才算) */
  globalThis.dayTime = 18000; /* 午夜 */
  listResult = []; /* 怪物存量 0 → 配额 = CAP − 0 */
  /* 玩家锚出家环(D0 腹地 d≈38: T-FOR-03 门语义 R-02/R-06 家环内夜怪封顶 0,
     难度全局在場即 armed——缺省出生点在环内=零配额永不出怪), 出怪/环带/封顶
     断言本体不动, 只挪位置 */
  globalThis.pos.x = 96; globalThis.pos.y = 25; globalThis.pos.z = 96;
  for (let i = 0; i < 250; i++) AdventureMode.update(0.1); /* 25s≈12 拍(T-TEST-T11 同款加固:
     环带 24-40 有一部分掷进家环/落点带被门作废, 多拍消掷点间歇红; 断言零放松) */
  /* 涌出通道(__erupt 黑巢夜袭)同挂 __nightMob 但落点=巢口非环带——T11 与
     T-FOR-03 接线专测 B7 同款断言面口径: 只看环带铺法, 涌出不在本测面 */
  const night = mobsState.spawned.slice(before).filter((m) => m.__nightMob && !m.__erupt);
  assert.ok(night.length >= 1, '到拍至少出一只夜怪(测试世界光场全 0=暗)');
  for (const m of night) {
    assert.ok(ADV_NIGHT.POOL.some((p) => p[0] === m.type), '池内种: ' + m.type);
    const d = Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z);
    assert.ok(d >= ADV_NIGHT.RING_LO - 1 && d <= ADV_NIGHT.RING_HI + 1, '落点在出生环带: ' + d.toFixed(1));
    assert.ok(m.__nightHome && m.__nightHome.x === m.pos.x && m.__nightHome.z === m.pos.z,
        '家锚=出生环点(挂实体私有字段)');
  }
  /* 满配额: 怪物存量 12(含巢穴怪口径) → 到拍不再出怪(环带层口径——涌出走自己的
     巢口节拍, 不进「环带配额门」的断言面, 同上行过滤口径) */
  listResult = Array.from({length: ADV_NIGHT.CAP}, () => mkAdvMob('zombie', 50, 25, 50));
  const before2 = mobsState.spawned.length;
  for (let i = 0; i < 25; i++) AdventureMode.update(0.1);
  const ringAfter = mobsState.spawned.slice(before2).filter((m) => m.__nightMob && !m.__erupt);
  assert.strictEqual(ringAfter.length, 0, '满配额(CAP=12)不再刷(环带层)');
});

test('昼夜 D5 入夜播报: 首夜并句火把引导一次性落任务档 · 次夜只报天黑了', () => {
  mem.clear();
  freshInit(); /* dayTime 0(清晨档) */
  globalThis.dayTime = 13000; /* 入夜上沿 */
  AdventureMode.update(1 / 60);
  assert.ok(spoken.some((s) => s === '天黑了，放个火把照亮周围吧！'), '首夜完整句(SpeechKit cancel-then-speak 并句)');
  assert.strictEqual(JSON.parse(mem.get('adventure_quest_save')).firstNight, true,
      'firstNight 一次性随任务档即时落盘');
  spoken.length = 0;
  globalThis.dayTime = 23600; /* 黎明上沿(无夜怪: 静默不播报) */
  AdventureMode.update(1 / 60);
  globalThis.dayTime = 12000; /* 白天: 账本回落 */
  AdventureMode.update(1 / 60);
  assert.strictEqual(spoken.filter((s) => s.indexOf('天黑了') >= 0).length, 0, '黎明/白天不再入夜句');
  spoken.length = 0;
  globalThis.dayTime = 13001; /* 第二夜 */
  AdventureMode.update(1 / 60);
  assert.ok(spoken.includes('天黑了'), '次夜简句');
  assert.ok(!spoken.some((s) => s.indexOf('火把') >= 0), '火把引导只给首夜');
});

test('昼夜 D5 黎明清场: 上沿触发灰白烟+移除 · 巢穴怪/牧场动物不清 · 上沿只发一次', () => {
  mem.clear();
  freshInit();
  globalThis.dayTime = 13000; /* 入夜(黎明账本落 false) */
  AdventureMode.update(1 / 60);
  const nm = mkAdvMob('zombie', 60, 25, 60, {__nightMob: true});
  const nmDead = mkAdvMob('spider', 62, 25, 62, {__nightMob: true, dead: true}); /* 夜怪尸体一并收 */
  const nestMob = mkAdvMob('zombie', 40, 25, 52); /* 巢穴怪(nest=0, 无 __nightMob) */
  const cow = mkAdvMob('cow', 55, 25, 55); /* 牧场动物 */
  listResult = [nm, nmDead, nestMob, cow];
  calls.length = 0;
  spoken.length = 0;
  globalThis.dayTime = 23600; /* 日出折线跨沿(internalSky(15)≥12) */
  AdventureMode.update(1 / 60);
  assert.strictEqual(nm.gone, true, '夜怪被移除');
  assert.strictEqual(nmDead.gone, true, '夜怪尸体一并收走');
  assert.strictEqual(nestMob.gone, false, '巢穴怪不清(脚本怪与昼夜解耦)');
  assert.strictEqual(cow.gone, false, '牧场动物不清');
  assert.strictEqual(calls.filter((c) => c[0] === 'debris').length, 2, '每只夜怪一撮灰白烟(尸体也算)');
  assert.ok(spoken.includes('天亮了，怪物回家啦'), '清场播报');
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(calls.filter((c) => c[0] === 'debris').length, 0, '上沿只触发一次(不重复清)');
  assert.ok(!spoken.includes('天亮了，怪物回家啦'), '不重复播报');
});

test('昼夜 D5 黎明账本对齐: 存档时刻已在明侧重进不误触发清场', () => {
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [], dayTime: 23600}));
  freshInit(); /* init 账本对齐当下(明侧 true), 无上沿 */
  listResult = [mkAdvMob('zombie', 60, 25, 60, {__nightMob: true})];
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(calls.filter((c) => c[0] === 'debris').length, 0, '无上沿不清场');
  assert.ok(!spoken.includes('天亮了，怪物回家啦'), '不播报');
});

test('昼夜 D5 防刷怪圈接线: advNightRead 读 groundTop+1 同格双通道 · 界外 null · 火把格拒绝', () => {
  mem.clear();
  freshInit();
  const r1 = A.advNightRead(70, 70);
  assert.ok(r1, '界内返回读数');
  assert.strictEqual(r1.y, api.groundTop(70, 70) + 1, '落点格 = groundTop+1(Mobs.spawn 同口径)');
  /* 火把方块光写入落点格 → 双通道读数随之(核心 advNightCanSpawn 拒绝 = 防刷怪圈) */
  const gy = api.groundTop(70, 70) + 1;
  vm.runInContext(`lightBlock[(${gy} * ${api.WORLD_D} + 70) * ${api.WORLD_W} + 70] = 14`, eng);
  const r2 = A.advNightRead(70, 70);
  assert.strictEqual(r2.block, 14, '方块光通道读数');
  assert.strictEqual(advNightCanSpawn(r2.sky, r2.block, 18000), false, '火把格不可刷');
  assert.strictEqual(A.advNightRead(-5, 70), null, '界外 null');
  assert.strictEqual(A.advNightRead(500, 70), null, '界外 null(越 WORLD_W)');
});

test('昼夜 D5 夜怪 AI: 家锚=出生环点不归巢穴 · 玩家走近照常索敌', () => {
  mem.clear();
  freshInit();
  globalThis.dayTime = 18000;
  const m = mkAdvMob('zombie', 100, 25, 100, {__nightMob: true, __nightHome: {x: 110, z: 100}});
  listResult = [m];
  globalThis.pos.x = 61.5; /* 玩家远(45 格): 不索敌, 收队走向自家锚(东) */
  globalThis.pos.z = 76.5;
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  const walk = moveLog.find((e) => e.m === m);
  assert.ok(walk && walk.dx > 0, '收队走向出生环点(东)——巢穴 0 在西, 不被巢穴收编');
  globalThis.pos.x = 96; /* 玩家逼近 4 格(≤索敌 12 且家锚内 16): 索敌 */
  globalThis.pos.z = 100;
  moveLog.length = 0;
  AdventureMode.update(1 / 60);
  const chase = moveLog.find((e) => e.m === m);
  assert.ok(chase && chase.dx < 0, '索敌逼近玩家(西)');
});

/* ============ 昼夜 D6: 床·放置/睡觉链路(设计稿 §7) ============ */

test('昼夜 D6 床·放置(两格床改版): 结构放置沿朝向占两格 — 床尾在点击格/床头伸向朝向侧, 下方无支撑拒', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('bed', 1);
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  globalThis.yaw = 0; /* 朝北(−z): 床头候选 = 目标格 z−1, 正典形床头在较小 z 端 */
  setBlockRaw(spot.x, 25, spot.z - 1, 0); /* 床头候选格清空(草丛也是阻碍, read!==0 即 blocked) */
  setBlockRaw(spot.x, 26, spot.z - 1, 0);
  setBlockRaw(spot.x, 24, spot.z - 1, 2); /* 床头候选格正下方垫泥土(地形斜坡可能无支撑) */
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_BED_FOOT, '床尾在点击格(床沿玩家朝向伸两格)');
  assert.strictEqual(cell(spot.x, 25, spot.z - 1), api.B_BED, '床头在 z−1(正典形=床头在轴向较小坐标端, 配对可重建)');
  assert.strictEqual(A.advGetInv().slots[0], null, '放置扣 1 张床');
  /* 悬空拒: 净空区立一格泥土, 点它顶面; 床头候选格(z−1)的地板挖掉 → 无支撑拒 */
  const qx = spot.x + 2; const qz = spot.z + 2;
  for (let y = 25; y <= 27; y++) {
    setBlockRaw(qx, y, qz, 0);
    setBlockRaw(qx, y, qz + 1, 0);
    setBlockRaw(qx, y, qz - 1, 0);
  }
  setBlockRaw(qx, 24, qz - 1, 0); /* 床头候选格正下方挖空(无支撑) */
  setBlockRaw(qx, 25, qz, 2); /* 独立泥土块 */
  holdOnly('bed', 1);
  calls.length = 0;
  AdventureMode.onMouse(2, {x: qx, y: 25, z: qz, nx: 0, ny: 1, nz: 0});
  assert.ok(!cell(qx, 26, qz) && !cell(qx, 26, qz - 1), '床头格无支撑不放床(advBedSiteOk nosupport)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('床要放在地上') >= 0), '无支撑话术 toast');
});

test('昼夜 D6 床·睡觉条件(时钟改版): 白天开拨盘 · 床边有怪「附近有怪物，睡不着」 · 动物不拦(§7.2)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  setBlockRaw(spot.x, 25, spot.z, api.B_BED);
  globalThis.dayTime = 6000; /* 正午 */
  listResult = [];
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advSleepClock.on, true, '白天点床开时钟拨盘(夜窗已撤销, 自选醒来时刻)');
  assert.strictEqual(A.ADV.panelOpen, true, '拨盘走面板门卫(挖/放/打全关)');
  assert.strictEqual(A.advSleep.on, false, '未确认不开转场');
  A.advSleepClock.on = false; /* 手动复位, 不渗入后续分支 */
  A.ADV.panelOpen = false;
  /* 深夜 + 床边 ~2 格有怪 */
  globalThis.dayTime = 20000;
  listResult = [mkAdvMob('zombie', spot.x + 2.5, 25, spot.z + 0.5, {})];
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('附近有怪物') >= 0), '床边有怪拒睡 toast');
  assert.strictEqual(A.advSleepClock.on, false, '有怪连拨盘都不开(怪圈保留)');
  assert.strictEqual(A.advSleep.on, false, '不开转场');
  /* 牧场动物贴床不拦(passive 口径, F4「动物不算怪」) → 开拨盘 + 确认入睡 */
  listResult = [mkAdvMob('sheep', spot.x + 1, 25, spot.z + 1, {})];
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advSleepClock.on, true, '动物在旁可开拨盘');
  A.advSleepClockConfirm(); /* 「睡觉」确认(挂点行为面, 与触屏/桌面同路径) */
  assert.strictEqual(A.advSleep.on, true, '确认后开转场');
  assert.ok(spoken.some((s) => s.indexOf('呼——呼——') >= 0), '鼾声起(§7.2)');
  A.advSleep.on = false; /* 手动复位, 不渗入后续测试 */
});

test('昼夜 D6 床·睡着转场: 渐黑1.5s→停2s→唤醒沿(跳清晨+夜怪清场缝+出生点设床边)→渐亮≈5s(§7.2)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  setBlockRaw(spot.x, 25, spot.z, api.B_BED);
  globalThis.dayTime = 20000; /* 深夜 */
  listResult = [];
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5; /* 站床边点击 */
  calls.length = 0;
  spoken.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advSleepClock.on, true, '点床开拨盘(时钟改版)');
  A.advSleepClockConfirm(); /* 确认睡觉(拨盘缺省拨到清晨 tick 0 = MC 一键跳夜等价) */
  assert.strictEqual(A.advSleepClock.on, false, '确认后拨盘收起');
  assert.strictEqual(A.advSleep.on, true, '转场开启');
  /* 黑屏期输入被门挡: 挖掘不启动 */
  AdventureMode.onMouse(0, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advMine.down, false, '转场期不进蓄力(onMouse 顶层门)');
  /* 渐黑推进 1s: 遮罩半透明(状态机逐帧直驱, 非 CSS transition) */
  for (let i = 0; i < 20; i++) AdventureMode.update(0.05);
  const fade = globalThis.document.getElementById('fade');
  const op1 = +fade.style.opacity;
  assert.ok(op1 > 0.55 && op1 < 0.75, '渐黑半程遮罩 ≈0.67, 实际 ' + op1);
  /* 唤醒沿前布怪: 夜怪(带 __nightMob 私有字段, D5 刷怪时挂)与巢穴怪(不带)各一 */
  const nightMob = mkAdvMob('zombie', spot.x + 1.5, 25, spot.z + 0.5, {});
  nightMob.__nightMob = true;
  const nestMob = mkAdvMob('zombie', spot.x - 2.5, 25, spot.z - 2.5, {nest: 1});
  listResult = [nightMob, nestMob];
  calls.length = 0;
  spoken.length = 0;
  /* 推过唤醒沿(总 3.5s): dayTime=0 + 夜怪清场 + 出生点设床边 */
  for (let i = 0; i < 54; i++) AdventureMode.update(0.05); /* +2.7s → 3.7s */
  assert.strictEqual(globalThis.dayTime, 0, '唤醒沿跳清晨(dayTime=0)');
  assert.strictEqual(nightMob.gone, true, '__nightMob 夜怪被清(D5 黎明清场复用同缝, 现在起向前兼容)');
  assert.notStrictEqual(nestMob.gone, true, '巢穴怪不清(脚本怪与昼夜解耦, §6.2 口径)');
  assert.ok(calls.some((c) => c[0] === 'debris'), '清场灰白烟碎屑观感');
  assert.ok(spoken.some((s) => s.indexOf('睡饱啦，天亮了') >= 0), '睡饱 TTS(§7.2)');
  /* 出生点设床边: ADV.spawn 换床四邻格心(距床心 ≤1.5 格) + ModeKit.spawn 同参落位 */
  const sp = A.ADV.spawn;
  const dSp = Math.hypot(sp.x - (spot.x + 0.5), sp.z - (spot.z + 0.5));
  assert.ok(dSp > 0.01 && dSp <= 1.5, '出生点=床四邻格心, 距床心 ' + dSp);
  assert.strictEqual(sp.y, 25, '床同层站姿(邻格脚下支承顶面)');
  const spawnCall = calls.filter((c) => c[0] === 'spawn').pop();
  assert.deepStrictEqual([spawnCall[1], spawnCall[2], spawnCall[3]], [sp.x, sp.y, sp.z],
      '唤醒落位=出生点(ModeKit.spawn 记忆, MC 口径)');
  /* 即时落盘: 清晨+床边位即刻入档(死亡/回家同口径防 5s 节流窗口) */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(sv.dayTime, 0, 'dayTime=0 即刻入档(重进是清晨)');
  assert.deepStrictEqual([sv.pos.x, sv.pos.y, sv.pos.z], [sp.x, sp.y, sp.z], '床边位入档');
  /* 推过 5s: 遮罩归零收尾 */
  for (let i = 0; i < 30; i++) AdventureMode.update(0.05);
  assert.strictEqual(+fade.style.opacity, 0, '渐亮收尾遮罩归零');
  assert.strictEqual(A.advSleep.on, false, '转场结束');
  /* 死亡出生点已换床边: 同缝消费不另开实现 — 落点按 J-4 安全圈判据取用:
     本床在 [3,50)² 旷野(距小屋中心远超 24) → 圈外床边不用, 回落小屋门口 */
  AdventureMode.onVoidFall(); /* 死亡类事件唯一行为入口 */
  const dieSpawn = calls.filter((c) => c[0] === 'spawn').pop();
  assert.deepStrictEqual([dieSpawn[1], dieSpawn[3]], [ADV_SPAWN.x, ADV_SPAWN.z],
      '死亡消费账本同缝, 圈外床边按 J-4 回落小屋门口(圈内侧见 T-FOR-08 新测)');
  /* 当晚可再睡(状态复位可重入) + 拨盘自选时刻(时钟改版核心行为): 拨到正午,
     唤醒沿恰落在拨针时刻(clockDelta 现算, 渐黑期世界时间照走也不偏) */
  globalThis.dayTime = 20000;
  listResult = []; /* 巢穴怪仍在床边会拦睡(条件纯函数照常生效), 清场后再点 */
  spoken.length = 0;
  calls.length = 0;
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advSleepClock.on, true, '可再开拨盘');
  A.advSleepClock.target = 6000; /* 拨针拨到正午(预设钮同路径的直赋) */
  A.advSleepClockConfirm();
  assert.strictEqual(A.advSleep.on, true, '可再睡');
  for (let i = 0; i < 74; i++) AdventureMode.update(0.05); /* +3.7s: 过唤醒沿(3.5s) */
  assert.strictEqual(globalThis.dayTime, 6000, '唤醒沿跳拨盘时刻(正午 6000, 非清晨 0)');
  assert.ok(spoken.some((s) => s.indexOf('睡饱啦') >= 0), '白天醒来也报睡饱(相位分支)');
  /* 测试隔离: 手动复位睡觉态与出生点账本(4.2s 未走满 5s, 转场未自然收尾) */
  for (let i = 0; i < 30; i++) AdventureMode.update(0.05); /* 渐亮收尾推进 */
  A.advSleep.on = false;
  A.ADV.spawn = ADV_SPAWN;
  globalThis.document.getElementById('fade').style.opacity = 0;
});

test('昼夜 D6 床·转场退出复位: cleanup 中断睡觉 — 遮罩归零/状态复位(不渗入其他模式)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  setBlockRaw(spot.x, 25, spot.z, api.B_BED);
  globalThis.dayTime = 20000;
  listResult = [];
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  A.advSleepClockConfirm(); /* 点床开拨盘 → 确认入睡(时钟改版两步) */
  assert.strictEqual(A.advSleep.on, true, '转场开启');
  AdventureMode.update(0.5); /* 渐黑中 */
  AdventureMode.cleanup();
  assert.strictEqual(A.advSleep.on, false, 'cleanup 复位转场');
  assert.strictEqual(+globalThis.document.getElementById('fade').style.opacity, 0, '遮罩归零');
  assert.strictEqual(globalThis.dayTime, 20000, '未到唤醒沿不改时间(中断不跳清晨)');
  A.ADV.spawn = ADV_SPAWN; /* 测试隔离 */
});

/* ============ 昼夜 D7 灯笼壳层(mc-daylight-torch §8.2) ============ */

test('昼夜 D7 灯笼点亮政策: 夜里选中才 glow(skyDim>0) · 白天/换手/燃尽即灭', () => {
  mem.clear();
  freshInit();
  holdOnly('lantern', 1, 300);
  calls.length = 0;
  globalThis.dayTime = 18000; /* 午夜(skyDim 11) */
  AdventureMode.update(1 / 60);
  assert.deepStrictEqual(calls.filter((c) => c[0] === 'glow'), [['glow', true]],
      '夜+选中+有耐久 → 开随身光(方块 uniform+PointLight 同缝)');
  /* 白天(skyDim 0): 立刻关(不亮不耗, 孩子不会白浪费) */
  globalThis.dayTime = 6000;
  AdventureMode.update(1 / 60);
  assert.deepStrictEqual(calls.filter((c) => c[0] === 'glow').slice(-1), [['glow', false]], '白天熄灭');
  /* 换手火把: 熄灭(手持火把不发光, vanilla 口径拍板⑤) */
  globalThis.dayTime = 18000;
  holdOnly('torch', 2);
  AdventureMode.update(1 / 60);
  assert.deepStrictEqual(calls.filter((c) => c[0] === 'glow').slice(-1), [['glow', false]], '手持别物不亮');
  /* 白天持满再久也不耗耐久 */
  globalThis.dayTime = 6000;
  holdOnly('lantern', 1, 300);
  for (let i = 0; i < 60; i++) AdventureMode.update(0.5); /* 30 秒白天 */
  assert.strictEqual(A.advGetInv().slots[0].dur, 300, '白天不耗秒');
});

test('昼夜 D7 灯笼耗秒: 夜里每持满 1 秒扣 1 耐久(damageTool 管线) · 半秒进度不丢', () => {
  mem.clear();
  freshInit();
  holdOnly('lantern', 1, 300);
  globalThis.dayTime = 18000;
  AdventureMode.update(0.5); /* 0.5s: 未持满 */
  assert.strictEqual(A.advGetInv().slots[0].dur, 300, '未满 1 秒不扣');
  AdventureMode.update(0.5); /* 恰 1.0s: 扣 1 */
  assert.strictEqual(A.advGetInv().slots[0].dur, 299, '持满 1 秒扣 1(damageTool)');
  for (let i = 0; i < 8; i++) AdventureMode.update(0.25); /* 再 2 秒: 扣 2 */
  assert.strictEqual(A.advGetInv().slots[0].dur, 297, '累计跨秒连续扣(余时结转)');
  /* 熄灭窗口不计时: 白天停 3 秒再入夜, 从 0 重新累计 */
  globalThis.dayTime = 6000;
  for (let i = 0; i < 6; i++) AdventureMode.update(0.5);
  globalThis.dayTime = 18000;
  AdventureMode.update(0.9); /* 熄灭期后首步 0.9s 不扣(累计器已归零) */
  assert.strictEqual(A.advGetInv().slots[0].dur, 297, '重新累计不白扣');
  AdventureMode.update(0.2); /* 1.1s: 扣 1 */
  assert.strictEqual(A.advGetInv().slots[0].dur, 296);
});

test('昼夜 D7 灯笼燃尽: 耐久归零整槽消失 + TTS 安抚「灯笼用完了，我们再做一个吧」+ 随身光即灭', () => {
  mem.clear();
  freshInit();
  holdOnly('lantern', 1, 1); /* 下一秒燃尽 */
  globalThis.dayTime = 18000;
  spoken.length = 0;
  calls.length = 0;
  AdventureMode.update(1.05); /* 持满 1 秒: dur 1→0 */
  assert.strictEqual(A.advGetInv().slots[0], null, '燃尽: 灯笼整槽消失(remove)');
  assert.ok(spoken.includes('灯笼用完了，我们再做一个吧'), 'TTS 安抚话术(§8.2 拍板句, D4/D9 安抚惯例)');
  assert.ok(calls.some((c) => c[0] === 'toast'), 'toast 同句并线');
  /* 燃尽帧内 glow 决策先于扣耐久(当帧仍亮), 下一帧起熄灭 */
  assert.strictEqual(calls.filter((c) => c[0] === 'glow').slice(-1)[0][1], true, '燃尽当帧仍亮(决策先于扣耐久)');
  AdventureMode.update(1 / 60); /* 燃尽后: 不再说话不复活 */
  assert.strictEqual(calls.filter((c) => c[0] === 'glow').slice(-1)[0][1], false, '随后帧随身光关闭');
  assert.strictEqual(spoken.filter((s) => s.indexOf('灯笼用完了') >= 0).length, 1, '安抚只说一次');
  assert.strictEqual(A.advGetInv().slots[0], null, '槽保持空');
  /* 破灯笼不会误伤工具预警账本: 再做一盏满耐久(合成管线) */
  api.add(A.advGetInv(), 'lantern', 1);
  assert.deepStrictEqual({...A.advGetInv().slots[0]}, {id: 'lantern', n: 1, dur: 300}, '新灯笼满耐久入包(回填首个空位)');
});

/* ============ 南瓜生长点(docs/mob-crafting-design.md D2, mob-crafting T2) ============ */

test('南瓜生长点: 建场播撒 3 处在场 — 采集经挖掘链掉南瓜物品+记采集时 dayTime', () => {
  mem.clear();
  freshInit();
  const spots = advPumpkinSpots(); /* core 直调(globalThis) */
  assert.strictEqual(spots.length, 3, '3 处生长点');
  for (const s of spots) {
    assert.strictEqual(cell(s.x, s.y, s.z), api.B_PUMPKIN, '播撒在位(' + s.x + ',' + s.z + ')');
    assert.strictEqual(cell(s.x, s.y - 1, s.z), 1, '草皮基底(浮空不成立)');
  }
  /* 采集: 真挖掘链(advBreakBlock → cascade → mined sink) — 掉落+账双断言 */
  const nDrops = dropsState.spawned.length;
  A.advBreakBlock(spots[0].x, spots[0].y, spots[0].z, api.B_PUMPKIN, {time: 1, drops: true});
  assert.strictEqual(cell(spots[0].x, spots[0].y, spots[0].z), 0, '挖走');
  assert.ok(dropsState.spawned.length > nDrops, '掉南瓜物品(普通掉落链)');
  assert.strictEqual(A.advPumpkinRegen()['0'], dayTime, '采集账记采集时 dayTime(点位 0 桶键)');
});

test('南瓜跨游戏日回填: 到期位空回填+edits 记账 · 未到期留账 · 被占销账 · 孤儿/坏账销', () => {
  mem.clear();
  freshInit();
  const spots = advPumpkinSpots();
  api.setBlockRaw(spots[0].x, spots[0].y, spots[0].z, 0); /* 布景: 位 0/1 挖空(不经链) */
  api.setBlockRaw(spots[1].x, spots[1].y, spots[1].z, 0);
  const regen = A.advPumpkinRegen();
  regen['0'] = 5; /* 采集于昨日时段(dayTime 5, 当前回绕后 0) → 到期 */
  regen['1'] = 0; /* 当日采集(dayTime 0) → 未到期 */
  regen['2'] = 5; /* 位上南瓜还在(被占) → 销账路 */
  regen['9'] = 5; /* 孤儿键(越界点位) → 销 */
  regen['x'] = 'bad'; /* 坏值 → 内存侧兜底销 */
  A.advPumpkinRegenTick();
  assert.strictEqual(cell(spots[0].x, spots[0].y, spots[0].z), api.B_PUMPKIN, '到期位空 → 回填');
  assert.strictEqual(cell(spots[1].x, spots[1].y, spots[1].z), 0, '未到期不回填(一游戏日一茬)');
  assert.strictEqual(regen['0'], undefined, '结算销账(回填不留尾账)');
  assert.strictEqual(regen['1'], 0, '未到期留账');
  assert.strictEqual(regen['2'], undefined, '被占销账(玩家改建永久优先)');
  assert.strictEqual(regen['9'], undefined, '孤儿账销');
  assert.strictEqual(regen['x'], undefined, '坏账销');
  assert.strictEqual(cell(spots[2].x, spots[2].y, spots[2].z), api.B_PUMPKIN, '被占位原样(不顶掉)');
  /* edits 记账: 回填走 advMarkEdit(重放幂等红线) — saveView 与落盘 JSON 同一份 encode */
  const k = spots[0].x + ',' + spots[0].y + ',' + spots[0].z;
  const hit = A.getSaveView().world.edits.home.find((e) => e[0] === k);
  assert.ok(hit && hit[1] === api.B_PUMPKIN, '回填经 advMarkEdit 入账(重放幂等)');
});

test('南瓜重进不复播: 当日采集档重进仍空(播撒被重放压回, 无同日刷洞), 跨日结算回填', () => {
  mem.clear();
  freshInit();
  const spots = advPumpkinSpots();
  A.advBreakBlock(spots[0].x, spots[0].y, spots[0].z, api.B_PUMPKIN, {time: 1, drops: true});
  assert.strictEqual(A.advPumpkinRegen()['0'], 0, '采集入账(dayTime 0)');
  AdventureMode.cleanup(); /* 强制落盘(剪毛跨档测试同款手法) */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.deepStrictEqual(sv.pumpkinRegen, {'0': 0}, '采集账随世界档落盘');
  freshInit(); /* 重进: 建场播撒 → journal 重放(压回挖空) → 装场结算(未到期) */
  assert.strictEqual(cell(spots[0].x, spots[0].y, spots[0].z), 0, '当日采集: 重进不复活');
  assert.strictEqual(A.advPumpkinRegen()['0'], 0, '采集账跨档保留(未到期)');
  A.advPumpkinRegen()['0'] = 5; /* 模拟已跨游戏日(账值 > 当前 dayTime) */
  A.advPumpkinRegenTick();
  assert.strictEqual(cell(spots[0].x, spots[0].y, spots[0].z), api.B_PUMPKIN, '跨游戏日结算回填');
});

/* ============ 矿位销账·零变化基线(生态恢复 C 通道, T-FOR-11 E-10) ============ */

test('矿位跨天回填 E-10 零变化基线: 到期位空按白名单回填+edits 记账; 孤儿账核销不回填不残留; 被占销账; 未到期留账', () => {
  mem.clear();
  freshInit();
  assert.strictEqual(typeof A.advOreRegen, 'function',
      '矿位账访问器在册(测试播种缝, advPumpkinRegen 同款先例; 缺席即红)');
  assert.strictEqual(typeof A.advOreRegenTick, 'function',
      '矿位回填直调缝在册(装场结算同款入口)');
  const regen = A.advOreRegen();
  const spots = globalThis.advOreSpots;
  assert.ok(spots.length >= 2, '建场白名单非空(矿位插件位置记录, advTryOre 建场期逐位记账)');
  /* 布景: 两个真白名单位挖掉(位空待回填) + 一个非白名单位挖掉(孤儿账) */
  const hit = spots[0];
  const hit2 = spots[1];
  api.setBlockRaw(hit.x, hit.y, hit.z, 0);
  api.setBlockRaw(hit2.x, hit2.y, hit2.z, 0);
  const orphan = {x: 1, y: 2, z: 1}; /* 深地下石格, 不在白名单 */
  api.setBlockRaw(orphan.x, orphan.y, orphan.z, 0);
  const key = (p) => 'home:' + p.x + ',' + p.y + ',' + p.z;
  regen[key(hit)] = '2000-01-01'; /* 久远昨日 = 到期 */
  regen[key(hit2)] = '2000-01-01';
  regen[key(orphan)] = '2000-01-01'; /* 孤儿: 到期+位空, 但白名单查无 */
  const future = key({x: 3, y: 2, z: 1});
  regen[future] = '2999-12-31'; /* 未来日期 = 未到期 */
  A.advOreRegenTick();
  assert.strictEqual(globalThis.getBlock(hit.x, hit.y, hit.z), hit.id,
      '到期位空+白名单在册 → 回填原矿种');
  assert.strictEqual(globalThis.getBlock(hit2.x, hit2.y, hit2.z), hit2.id,
      '第二真矿位同样回填');
  assert.strictEqual(regen[key(hit)], undefined, '结算销账(回填不留尾账)');
  assert.strictEqual(regen[key(hit2)], undefined, '第二真矿位销账');
  assert.strictEqual(globalThis.getBlock(orphan.x, orphan.y, orphan.z), 0,
      '孤儿账核销不回填(E-10 结论: 按当前基座白名单查矿种, 查无=一并核销, 不回填不残留)');
  assert.strictEqual(regen[key(orphan)], undefined, '孤儿账一并销');
  assert.strictEqual(regen[future], '2999-12-31', '未到期留账');
  /* 零变化面: 孤儿核销不进 edits(回填才走 advMarkEdit, 重放幂等红线) */
  const view = A.getSaveView();
  const ed = view.world.edits.home.find((e) => e[0] === hit.x + ',' + hit.y + ',' + hit.z);
  assert.ok(ed && ed[1] === hit.id, '回填经 advMarkEdit 入账(重放幂等)');
  const noEd = view.world.edits.home.find((e) =>
    e[0] === orphan.x + ',' + orphan.y + ',' + orphan.z);
  assert.strictEqual(noEd, undefined, '孤儿核销零写入(不进 edits, 世界零变化)');
});

test('南瓜雕刻: 剪刀右键 B_PUMPKIN → 原地变换 B_CARVED_PUMPKIN(记账+耐久扣+pick), 非南瓜静默', () => {
  mem.clear();
  freshInit();
  const s = advPumpkinSpots()[0];
  aimDownAt({x: s.x, z: s.z}); /* 准星 fake: 正下方射线 → 命中南瓜顶面(x,25,z) */
  holdOnly('shears', 1, 500); /* 持剪刀(耐久 500) */
  pos.x = s.x + 0.5; pos.y = 25; pos.z = s.z + 2.5;
  AdventureMode.onMouse(2, {x: s.x, y: s.y, z: s.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(s.x, s.y, s.z), api.B_CARVED_PUMPKIN, '原地变换雕刻南瓜(不掉落不捡起, 差异 B16)');
  assert.strictEqual(A.advJournal.edits.get(s.x + ',' + s.y + ',' + s.z), api.B_CARVED_PUMPKIN,
      '雕刻进世界档账本(活体编辑=D4 召唤检测缝, 重放幂等)');
  assert.strictEqual(A.advGetInv().slots[0].dur, 499, '雕一次扣 1 耐久(剪毛同管线)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'pick'), '正反馈叮(既有键 pick)');
  assert.ok(spoken.some((t) => t.includes('雕')), '成功话术');
  /* 非南瓜: 雕刻分派静默不误伤(再点草皮→无变换无音效; attempt 恒真不落放置) */
  calls.length = 0;
  const g = findGrassSpot();
  aimDownAt({x: g.x, z: g.z});
  AdventureMode.onMouse(2, {x: g.x, y: 24, z: g.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(g.x, 24, g.z), 1, '草皮原样(非南瓜不误伤)');
  assert.strictEqual(calls.some((c) => c[0] === 'sfx' && c[1] === 'pick'), false, '无雕刻音效');
  clearAim();
});

test('召唤接线: 雕刻南瓜最后就位 → golem 塔位破壳+__golem+家锚 · 塔材消耗(拆头重放不能再召)', () => {
  mem.clear();
  freshInit();
  const gx = 90; const gz = 90; /* 空旷区搭塔(避核心圈) */
  api.setBlockRaw(gx, 25, gz, api.B_IRON_BLOCK); /* 脚 */
  api.setBlockRaw(gx, 26, gz, api.B_IRON_BLOCK); /* 胸 */
  api.setBlockRaw(gx - 1, 26, gz, api.B_IRON_BLOCK); /* 臂西 */
  api.setBlockRaw(gx + 1, 26, gz, api.B_IRON_BLOCK); /* 臂东 */
  aimDownAt({x: gx, z: gz}); /* 准星射线命中胸格顶面 → 放置目标 (gx,27,gz) */
  holdOnly('carved_pumpkin', 1);
  pos.x = gx + 0.5; pos.y = 25; pos.z = gz + 2.5;
  const nBefore = mobsState.spawned.filter((m) => m.type === 'golem').length;
  dropsState.spawned.length = 0;
  calls.length = 0;
  AdventureMode.onMouse(2, {x: gx, y: 26, z: gz, nx: 0, ny: 1, nz: 0});
  const golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, nBefore + 1, '召唤出一只铁傀儡');
  const gm = golems[golems.length - 1];
  assert.strictEqual(gm.__golem, true, '__golem 双标记(友方身份)');
  assert.deepStrictEqual(gm.__golemHome, {x: gx, z: gz}, '家锚=塔位(D5 巡逻锚)');
  assert.strictEqual(gm.pos.x, gx + 0.5, '破壳而出: 立于塔位中心(先消耗后落地)');
  assert.strictEqual(gm.pos.z, gz + 0.5, '破壳而出: z 同锚列中心');
  assert.strictEqual(gm.pos.y, 25, '脚踩塔基地面(塔基自报 y-2 显式落位——列顶口径在地下维度=岩穹顶)');
  /* 塔材消耗(2026-11-08 用户票: 拆头重放能再召=白嫖刷傀儡; 正典同——JE 搭建
     成功材料随生成消失): 五格全空, 账上最后写赢=空气(重进重放不复活塔) */
  assert.strictEqual(cell(gx, 25, gz), 0, '塔材消耗: 脚格空');
  assert.strictEqual(cell(gx, 26, gz), 0, '塔材消耗: 胸格空');
  assert.strictEqual(cell(gx - 1, 26, gz), 0, '塔材消耗: 臂西空');
  assert.strictEqual(cell(gx + 1, 26, gz), 0, '塔材消耗: 臂东空');
  assert.strictEqual(cell(gx, 27, gz), 0, '塔材消耗: 头格空(拆头重放落空, 判据无从成立)');
  const sv = A.getSaveView().world.edits.home;
  assert.strictEqual(sv.find((e) => e[0] === gx + ',26,' + gz)[1], 0, '消耗入账(空气最后写赢)');
  assert.strictEqual(dropsState.spawned.length, 0, '消耗不掉落(不是拆塔返还, 是合成代价)');
  /* 诞生仪式观感: 塔材逐格碎屑(5 格) + 重锤一声 + 诞生态挂上(缩放动画由 tick 消费) */
  assert.ok(calls.filter((c) => c[0] === 'debris').length >= 5, '塔材逐格碎屑(头橙/铁灰)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'boom'), '重锤一声(塔散傀儡立)');
  assert.strictEqual(gm.__golemBirthT, 0, '诞生仪式态(advGolemTick 拼装缩放的种子)');
  clearAim();
});

test('诞生仪式: advGolemTick 拼装缩放 0.25→1 站桩不走 AI, 落地金圈+叮+还原; 桶重召不重播', () => {
  mem.clear();
  freshInit();
  summonGolemAt(90, 90);
  const gm = mobsState.spawned.filter((m) => m.type === 'golem')[0];
  listResult = [gm]; /* fake 面: tick 走 Mobs.list() */
  calls.length = 0;
  A.advGolemTick(0.3); /* 1/3 进度 */
  assert.strictEqual(gm.drawScale, 0.25 + 0.75 / 3, '缩放爬升(0.25→1 线性拼装)');
  assert.ok(Math.abs(gm.tr - 1.4) < 1e-6, '越拼越亮(tint 1+0.6×(1−p))');
  assert.strictEqual(calls.some((c) => c[0] === 'pop'), false, '未完成不收尾');
  A.advGolemTick(0.7); /* 跨过 0.9s(0.3+0.7≥T, 浮点安全) → 落地 */
  assert.strictEqual(gm.drawScale, 1, '落地满体型');
  assert.strictEqual(gm.__golemBirthT, undefined, '诞生态销(只此一次)');
  assert.strictEqual(gm.tr, 1, '着色还原');
  assert.ok(calls.some((c) => c[0] === 'pop'), '落地金圈');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'pick'), '落地叮一声');
  calls.length = 0;
  A.advGolemTick(0.5); /* 完成后正常 AI 巡逻(游荡节拍回写), 不再触发仪式 */
  assert.strictEqual(calls.some((c) => c[0] === 'pop'), false, '仪式不重播');
  /* 桶重召(respawn 路)不带诞生态: cleanup 落盘+freshInit 装场重召走全链
     (advGolemsRespawn 是模块内函数不在挂点面, 经装场驱动) */
  gm.gone = true; /* 模拟清场 */
  mobsState.spawned.length = 0;
  AdventureMode.cleanup();
  freshInit();
  const reborn = mobsState.spawned.filter((m) => m.type === 'golem')[0];
  assert.ok(reborn, '前提: 桶重召出一只');
  assert.strictEqual(reborn.__golemBirthT, undefined, '重召不重播诞生仪式(直接满体型)');
  assert.strictEqual(reborn.drawScale, undefined, '重召不写缩放(引擎缺省满体型)');
  listResult = [];
});

test('召唤重放不重召: 老档重进塔不复活(消耗账最后写赢)+按桶 1 只(重放走 setBlockRaw 不经 advMarkEdit 红线)', () => {
  mem.clear();
  freshInit();
  const gx = 90; const gz = 90;
  api.setBlockRaw(gx, 25, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx, 26, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx - 1, 26, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx + 1, 26, gz, api.B_IRON_BLOCK);
  aimDownAt({x: gx, z: gz});
  holdOnly('carved_pumpkin', 1);
  pos.x = gx + 0.5; pos.y = 25; pos.z = gz + 2.5;
  AdventureMode.onMouse(2, {x: gx, y: 26, z: gz, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(mobsState.spawned.filter((m) => m.type === 'golem').length, 1, '前提: 已召唤一只');
  AdventureMode.cleanup(); /* 强制落盘(南瓜跨档测试同款手法) */
  freshInit(); /* 重进: journal 重放按账序回放(放置→消耗), 最后写赢=空气——塔不复活 */
  assert.strictEqual(cell(gx, 27, gz), 0, '重进头格空气(消耗账重放, 塔不复活——拆头再召无从谈起)');
  assert.strictEqual(cell(gx, 25, gz), 0, '重进脚格空气(同上)');
  /* T6 起桶随档落盘(payload 修后), 重进按桶重召 1 只(D6 拍板 P3 存活跨档);
     红线不变式=journal 重放不 mint 新傀儡: 恰好 1 只(桶里那只), 重放若重召会是 2 */
  const golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, 1, '重进恰好 1 只(桶重召复原, 重放零新召唤)');
  assert.deepStrictEqual(golems[0].__golemHome, {x: gx, z: gz}, '重召家锚=桶锚(非重放 mint 的新召)');
  assert.strictEqual(golems[0].__golemBirthT, undefined, '重召不播诞生仪式');
  clearAim();
});

test('召唤上限: ADV_GOLEM_MAX 3 只 — 满员结构成立但不召唤+钉死话术', () => {
  mem.clear();
  freshInit();
  const gx = 90; const gz = 90;
  api.setBlockRaw(gx, 25, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx, 26, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx - 1, 26, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx + 1, 26, gz, api.B_IRON_BLOCK);
  aimDownAt({x: gx, z: gz});
  holdOnly('carved_pumpkin', 1);
  pos.x = gx + 0.5; pos.y = 25; pos.z = gz + 2.5;
  listResult = [0, 1, 2].map((i) => ({type: 'golem', __golem: true, dead: false, gone: false})); /* 满员 */
  AdventureMode.onMouse(2, {x: gx, y: 26, z: gz, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(mobsState.spawned.filter((m) => m.type === 'golem').length, 0, '满员不 spawn');
  assert.strictEqual(cell(gx, 27, gz), api.B_CARVED_PUMPKIN, '结构照常成立(头在位)');
  assert.ok(spoken.some((t) => t.includes('铁傀儡够多啦')), '满员钉死话术');
  clearAim();
});

test('副本召唤落位: den 显式落厅地面(列顶=岩穹, 不落位=站穹顶看不见)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('den'); /* 切界唯一入口进副本(建场+布防走真缝; den 是地下巨洞:
      整图岩体掏洞, groundTop 列顶=岩穹顶 y39, 厅地面顶面=ADV_DEN.ground+1) */
  const DEN = globalThis.ADV_DEN; /* 维度规格(rooms/ground 坐标唯一权威) */
  /* 大厅内开阔位搭塔(厅心 80,80 r14): 脚7/胸8/臂8/头9——塔基自报脚踩面 7 */
  const gx = 80; const gz = 90; const fy = DEN.ground + 1;
  api.setBlockRaw(gx, fy, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx, fy + 1, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx - 1, fy + 1, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx + 1, fy + 1, gz, api.B_IRON_BLOCK);
  holdOnly('carved_pumpkin', 1);
  pos.x = gx + 0.5; pos.y = fy; pos.z = gz + 2.5;
  aimDownAt({x: gx, z: gz});
  AdventureMode.onMouse(2, {x: gx, y: fy + 1, z: gz, nx: 0, ny: 1, nz: 0});
  const golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, 1, '前提: 副本里召唤出一只');
  assert.strictEqual(golems[0].pos.y, fy, '傀儡落厅地面(修复前=岩穹顶 y40, 玩家看不见却照打怪)');
  assert.strictEqual(golems[0].pos.x, gx + 0.5, '塔壳原位破壳(锚列随壳消耗清空, 恰容身)');
  assert.deepStrictEqual(golems[0].__golemHome, {x: gx, z: gz}, '家锚=塔位(桶键=den, 跨档口径不变)');
  clearAim();
});

test('副本傀儡生命周期: 同窗进出照存(重召落厅地面+桶血复原) · 跨窗重置除名(副本一切同命)', () => {
  mem.clear();
  A.advDenTodaySet(null); /* 日键还原真钟(防前用例覆写残留) */
  freshInit();
  A.advSetDim('den');
  const DEN = globalThis.ADV_DEN;
  const gx = 80; const gz = 90; const fy = DEN.ground + 1;
  api.setBlockRaw(gx, fy, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx, fy + 1, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx - 1, fy + 1, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx + 1, fy + 1, gz, api.B_IRON_BLOCK);
  aimDownAt({x: gx, z: gz});
  holdOnly('carved_pumpkin', 1);
  pos.x = gx + 0.5; pos.y = fy; pos.z = gz + 2.5;
  AdventureMode.onMouse(2, {x: gx, y: fy + 1, z: gz, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(mobsState.spawned.filter((m) => m.type === 'golem').length, 1,
      '前提: 副本里召唤一只');
  A.advGolemsAll().den[0].hp = 50; /* 桶血改半(修理投资的档面形态; 实体血不回写桶) */
  /* —— 同日离开 → 再进: 傀儡照存(重召), 家锚+桶血复原, 同样落厅地面 —— */
  A.advSetDim('overworld', {x: 80.5, y: 26, z: 80.5, yaw: 0});
  A.advSetDim('den');
  let golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, 1, '同日重进: 傀儡重召(桶唯一权威)');
  assert.strictEqual(golems[0].hp, 50, '桶血复原(修理投资不丢)');
  assert.strictEqual(golems[0].pos.y, fy, '重召同样显式落厅地面(不落穹顶)');
  assert.deepStrictEqual(golems[0].__golemHome, {x: gx, z: gz}, '家锚=桶锚');
  assert.strictEqual(golems[0].__golemBirthT, undefined, '重召不播诞生仪式');
  /* —— 跨窗(日键覆写模拟出窗): 军全新, 傀儡除名不再存在 —— */
  A.advDenTodaySet('2099-01-02');
  A.advSetDim('overworld', {x: 80.5, y: 26, z: 80.5, yaw: 0});
  A.advSetDim('den');
  golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, 0, '跨窗重进: 傀儡不存在(桶已随窗除名)');
  assert.strictEqual(A.advGolemsAll().den.length, 0, '桶除名(不复活也不留死账)');
  assert.strictEqual(A.advDenState().wave, 1, '波次归 1(跨窗重置 D20/D23 既有口径)');
  A.advDenTodaySet(null);
  clearAim();
});

/* ============ mob-crafting T5/T6: 傀儡 AI/修理/报复 + golems 桶持久化 ============ */

/* 搭塔召唤一件套(召唤接线三测试同款布景): 空旷区 (gx,gz) 直立 T + 准星放头 → 傀儡落地 */
function summonGolemAt(gx, gz) {
  api.setBlockRaw(gx, 25, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx, 26, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx - 1, 26, gz, api.B_IRON_BLOCK);
  api.setBlockRaw(gx + 1, 26, gz, api.B_IRON_BLOCK);
  aimDownAt({x: gx, z: gz});
  holdOnly('carved_pumpkin', 1);
  pos.x = gx + 0.5; pos.y = 25; pos.z = gz + 2.5;
  AdventureMode.onMouse(2, {x: gx, y: 26, z: gz, nx: 0, ny: 1, nz: 0});
}

test('修理傀儡: 手持铁锭对近旁受伤傀儡 → 扣 1 锭回 28 血+桶同步; 满血 noop 不扣锭, 非铁锭/无傀儡近旁回落', () => {
  mem.clear();
  freshInit();
  summonGolemAt(90, 90);
  const gm = mobsState.spawned.filter((m) => m.type === 'golem')[0];
  assert.ok(gm, '前提: 已召唤一只');
  listResult = [gm]; /* fake 面: 修理扫描走 Mobs.list()(召唤只进 spawned 桶) */
  gm.hp = 54; /* 模拟守夜挨打(110−56) */
  pos.x = gm.pos.x; pos.z = gm.pos.z; /* 贴身(3 格近旁扫描, 不走准星) */
  holdOnly('iron_ingot', 2);
  calls.length = 0;
  assert.strictEqual(A.advTryRepairGolem(), true, '有锭+近旁受伤傀儡: 修理成立');
  assert.strictEqual(gm.hp, 82, '54+28=82(一锭一档裂纹, ceil(110/4))');
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ingot'), 1, '扣 1 锭');
  assert.strictEqual(A.advGolemsAll().home[0].hp, 82, '桶 hp 同步(修理投资跨档不丢)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'pick'), '正反馈叮');
  assert.strictEqual(A.advTryRepairGolem(), true, '再修: 成立');
  assert.strictEqual(gm.hp, 110, '82+28 封顶 maxHp 110');
  assert.strictEqual(A.advGolemsAll().home[0].hp, 110, '桶同步满血');
  /* 满血 noop: 消费意图(不回落放置=铁锭满血右键无事)但不扣锭+节流话术 */
  holdOnly('iron_ingot', 1);
  assert.strictEqual(A.advTryRepairGolem(), true, '满血使用: 仍算 attempt(本不可放置, 零损失)');
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ingot'), 1, '满血不扣锭');
  assert.ok(spoken.some((t) => t.includes('不用修')), '满血话术');
  /* 非铁锭: 返 false 回落使用链 */
  holdOnly('shears', 1, 500);
  assert.strictEqual(A.advTryRepairGolem(), false, '非铁锭不修');
  /* 无傀儡近旁: 返 false 回落(铁锭无放置语义=零损失), 不扣锭 */
  holdOnly('iron_ingot', 1);
  pos.x = 10; pos.z = 10;
  assert.strictEqual(A.advTryRepairGolem(), false, '3 格近旁无傀儡: 回落');
  assert.strictEqual(api.count(A.advGetInv(), 'iron_ingot'), 1, '回落不扣锭');
  listResult = [];
  clearAim();
});

test('傀儡出手与夜怪报复: 出手挂 __hurtBy+零击退 → 近战夜怪转火傀儡; 骷髅/苦力怕不分派; 傀儡回收仇恨解除; 友军不进战斗轨', () => {
  mem.clear();
  freshInit();
  globalThis.yaw = 0;
  /* 全场景平移出家环(Δ=+26,+16: T-FOR-03 inSafe 门 R-03 玩家在安全区压制报复转火,
     门 armed 后环内锚不转火; 平移保持两两 delta 不变, 朝向断言常量照钉) */
  globalThis.pos.x = 96; globalThis.pos.y = 25; globalThis.pos.z = 94; /* 玩家在东, 与傀儡方位岔开 */
  const gm = mkAdvMob('golem', 88, 25, 92, {__golem: true, __golemHome: {x: 86, z: 92}, attackCd: 0});
  const zb = mkAdvMob('zombie', 88, 25, 94, {__nightHome: {x: 88, z: 94}, attackCd: 99});
  const sk = mkAdvMob('skeleton', 92, 25, 92, {__nightHome: {x: 92, z: 92}, attackCd: 99,
    __hurtBy: 'golem', __hurtByMob: gm}); /* 曾被傀儡打过(标记在身) */
  const cr = mkAdvMob('creeper', 90, 25, 90, {__nightHome: {x: 90, z: 90}, attackCd: 99,
    __hurtBy: 'golem', __hurtByMob: gm,
    cfg: Object.assign({}, ADV_MOB_CFG.creeper, {boom: true, fuseS: 3})}); /* 照抄注册表 boom 族 */
  listResult = [gm, zb, sk, cr];
  nextWalkDist = 0; /* 索敌实走门全员放行 */
  /* 傀儡一帧直调: 候选三人取最近(zombie 2 格) → 出手一记 */
  hitLog.length = 0;
  A.advGolemTick(1 / 60);
  assert.strictEqual(hitLog.length, 1, '傀儡出手一记');
  assert.strictEqual(hitLog[0].m, zb, '打的是最近夜怪');
  assert.strictEqual(hitLog[0].kdx, 0, '零击退 x(拍板④不击飞)');
  assert.strictEqual(hitLog[0].kdz, 0, '零击退 z');
  assert.strictEqual(hitLog[0].kpow, 0, '零击退强度');
  assert.strictEqual(zb.__hurtBy, 'golem', '报复标记挂上(advMobAI 侧分派转火的缝)');
  assert.strictEqual(zb.__hurtByMob, gm, '仇恨对象=出手傀儡');
  /* 报复分派(主 update 一帧): 近战僵尸转火傀儡; 骷髅箭道/苦力怕引信是玩家通道不分派 */
  AdventureMode.update(1 / 60);
  assert.ok(Math.abs(zb.yaw - Math.atan2(0, -2)) < 1e-6, '近战僵尸转火傀儡(不盯玩家)');
  assert.ok(Math.abs(sk.yaw - Math.atan2(70 - 66, 78 - 76)) < 1e-6, '骷髅不分派: 仍瞄玩家(实现注记)');
  assert.ok(Math.abs(cr.yaw - Math.atan2(70 - 64, 78 - 74)) < 1e-6, '苦力怕不分派: 仍盯玩家(实现注记)');
  /* 仇恨随傀儡回收解除 → 回落盯玩家 */
  gm.gone = true;
  zb.__wdT = 0; sk.__wdT = 0; cr.__wdT = 0; /* 清实走节流钟: 下一帧立即重查(穿墙票同款 poke) */
  AdventureMode.update(1 / 60);
  assert.strictEqual(zb.__hurtBy, null, '仇恨随傀儡回收解除');
  assert.ok(Math.abs(zb.yaw - Math.atan2(8, 0)) < 1e-6, '回落盯玩家(东向)');
  /* 友军不进 advMobAI 战斗轨(回归钉): 傀儡在玩家 2.8 格+nests[0](44,60) 牵引圈内
     也绝不锁玩家出手——漏 skip 会 home 回落 nests[0] 照常 aggro, 反手打玩家 10 伤
     (场景同平移出家环: inSafe 门 armed 后环内锚会以「安全区压制」假绿, 回归钉须
     在门外才有牙) */
  const gm2 = mkAdvMob('golem', 38, 25, 60, {__golem: true, __golemHome: {x: 38, z: 60}, attackCd: 0});
  globalThis.pos.x = 40; globalThis.pos.z = 62;
  listResult = [gm2];
  nextWalkDist = 0;
  hitLog.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(hitLog.length, 0, '傀儡贴脸玩家零出手(advMobAI skip __golem)');
  listResult = [];
});

test('清场免疫: advSweepNightMobs 只收 __nightMob — 傀儡/牧场怪不带该字段天然豁免(负空间钉死)', () => {
  mem.clear();
  freshInit();
  const gm = mkAdvMob('golem', 62, 25, 76, {__golem: true, __golemHome: {x: 60, z: 76}});
  const zb = mkAdvMob('zombie', 58, 25, 76, {__nightMob: true});
  const cow = mkAdvMob('cow', 47, 25, 80);
  listResult = [gm, zb, cow];
  calls.length = 0;
  spoken.length = 0;
  const n = A.advSweepNightMobs();
  assert.strictEqual(n, 1, '只清夜怪一只');
  assert.strictEqual(zb.gone, true, '夜怪收走(灰白烟+remove)');
  assert.strictEqual(gm.gone, false, '傀儡豁免: 清场不误伤友军(改白名单此条即红)');
  assert.strictEqual(cow.gone, false, '牧场动物豁免(同口径)');
  assert.ok(spoken.some((t) => t.includes('天亮了')), '清场 TTS');
  assert.ok(calls.some((c) => c[0] === 'debris'), '灰白烟碎屑观感');
  listResult = [];
});

test('傀儡死亡: onDeath 出桶销账(家锚匹配)+掉铁锭 3~5(MOB_DROPS 既有行, 净亏成本无刷铁漏洞)', () => {
  mem.clear();
  freshInit();
  summonGolemAt(90, 90);
  assert.strictEqual(A.advGolemsAll().home.length, 1, '前提: 召唤入桶(锚+满血)');
  const gm = mobsState.spawned.filter((m) => m.type === 'golem')[0];
  dropsState.spawned.length = 0;
  mobsState.deathCbs[0](gm); /* 走真实 onDeath 回调(出账+掉落同帧, F4 死畜测试同款手法) */
  assert.strictEqual(A.advGolemsAll().home.length, 0, '死亡出桶(锚点 (x,z) 销账, 当天不再复活)');
  assert.strictEqual(dropsState.spawned.length, 1, '掉落一条 roll(golem 表单行)');
  assert.strictEqual(dropsState.spawned[0].id, 'iron_ingot', '掉铁锭(MOB_DROPS.golem)');
  assert.ok(dropsState.spawned[0].n >= 3 && dropsState.spawned[0].n <= 5,
      '3~5 锭(36 锭成本掉 4±1, 无刷铁漏洞)');
  assert.strictEqual(dropsState.spawned[0].x, gm.pos.x, '尸体落点 x');
  assert.strictEqual(dropsState.spawned[0].y, 25.8, '落点上方 0.8(击杀碎块观感)');
  clearAim();
});

test('golems 桶持久化: 召唤随档落盘 → 重进按桶重召(家锚+hp 复原, 落点同几何); 死亡跨档不复活', () => {
  mem.clear();
  freshInit();
  summonGolemAt(90, 90);
  A.advGolemsAll().home[0].hp = 80; /* 模拟修理过的 80 血(修理投资跨档不丢, D6 拍板 P3) */
  AdventureMode.cleanup(); /* 强制落盘(南瓜跨档测试同款手法) */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.deepStrictEqual(sv.golems.home, [{x: 90, z: 90, hp: 80}],
      '桶随世界档落盘, 形状 {x,z,hp}(不存 axis/游荡位)');
  freshInit(); /* 重进: 直接 freshInit 勿 mem.clear(读档重进测试惯例) */
  let golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, 1, '装场按桶重召一只');
  const gm = golems[0];
  assert.deepStrictEqual(gm.__golemHome, {x: 90, z: 90}, '家锚=存档位(游荡位置不存档, 牧场同口径)');
  assert.strictEqual(gm.hp, 80, 'hp 从桶恢复(min(g.hp, maxHp), 修理投资不丢)');
  assert.strictEqual(gm.pos.x, 90.5, '破壳原位复原(塔锚列中心, 召唤/重召同几何)');
  /* 死亡销账 → 跨档不再复活(拍板③) */
  mobsState.deathCbs[0](gm);
  AdventureMode.cleanup();
  freshInit();
  golems = mobsState.spawned.filter((m) => m.type === 'golem');
  assert.strictEqual(golems.length, 0, '死亡跨档不复活(桶无条目)');
  assert.strictEqual(JSON.parse(mem.get('adventure_world_save')).golems.home.length, 0,
      '空桶落盘(不复活有据)');
  clearAim();
});

/* ============ T8 任务链与门解锁(远征章, 冒险地图设计稿 §2.3) ============ */

test('T8 解锁链第一环: 完成 q16 广场引导 → 解锁键置位+档落盘+开放仪式(琶音/白闪)+南沙丘屏障让开; roundtrip 零门面(T9 无门阵)', () => {
  /* 〔世界边界·T9〕home 门阵退役: 解锁观感= rites 白闪让开屏障(南=大沙丘散去),
      不再有「门面运行时熄→亮」——旧门区保持零门体(拆除钉在 adventure-core 测) */
  mem.clear();
  freshInit();
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  let sCol = null;
  for (let x = 0; x < api.WORLD_W && !sCol; x++) {
    for (let z = 144; z <= 147 && !sCol; z++) {
      if (cell(x, topY(x, z) + 1, z) !== 0) {
        sCol = [x, topY(x, z) + 1, z]; /* 沙丘列(建场在册前提, z144..147 屏障带) */
      }
    }
  }
  assert.ok(sCol, '前提: 南沙丘屏障列在册(锁定态建场)');
  A.ADV.quest.step = 16;
  spoken.length = 0;
  calls.length = 0;
  A.ADV.quest.counts.visit_plaza = 1; /* 测试捷径: 广场发现记账(挂点链在下一题) */
  AdventureMode.update(0.55); /* 过 0.5s 谓词节流窗 → q16 完成 → 开放仪式白闪起 */
  assert.strictEqual(A.ADV.quest.step, 17, 'q16 完成, 接棒 q17(到达沙漠)');
  assert.strictEqual(A.ADV.quest.counts.unlockedDesert, 1, '解锁键置位(T4 键名约定)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'gate_unlock'), '开放仪式音效 gate_unlock(四音琶音)');
  assert.ok(globalThis.document.getElementById('portalVeil').classList.contains('edge'),
      'rite 白闪变体已挂(解锁让开演出, 家园无门可亮)');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s: 白闪满格同图重建 */
  assert.strictEqual(cell(sCol[0], sCol[1], sCol[2]), 0, '白闪后南沙丘格变空气(屏障让开=建场读键)');
  assert.strictEqual(AdventureCore.advEdgeProtectedAt(sCol[0], sCol[1], sCol[2]), false,
      '同格保护解除(逐向门控换源单一开放判据)');
  assert.ok(spoken.some((s) => String(s).indexOf('通往黄沙沙漠的路打开啦') >= 0),
      '到达段方向句(0.4s 后播, 指南边地平线 R9)');
  assert.strictEqual(A.ADV.quest.counts.visit_desert, undefined, 'rite 不记账(到达型键留给真到达)');
  /* 任务档即时落盘含解锁键(往返第一半) */
  const saved = JSON.parse(mem.get('adventure_quest_save'));
  assert.strictEqual(saved.step, 17, 'step 随步进即时落盘');
  assert.strictEqual(saved.counts.unlockedDesert, 1, '解锁键同拍落盘');
  /* 重进: 旧门区仍零门体(T9 无门阵, 装场读键只影响屏障显隐) */
  AdventureMode.cleanup();
  freshInit();
  assert.strictEqual(A.ADV.quest.counts.unlockedDesert, 1, '解锁键随任务档往返(第二半)');
  for (let x = 77; x <= 95; x++) {
    for (let z = 73; z <= 90; z++) {
      assert.notStrictEqual(cell(x, 25, z), api.B_PORTAL,
          '旧门区重进后仍无门面 @(' + x + ',25,' + z + ')');
    }
  }
});

test('T8 老档不回退: 终章通关档(step=16+称号) → 接棒远征章首条, step/称号原样保留', () => {
  mem.clear();
  mem.set('adventure_quest_save', JSON.stringify({_v: 1, step: 16,
    counts: {craft_sword_diamond: 1}, title: '小小探险家'}));
  freshInit();
  assert.strictEqual(A.ADV.quest.step, 16, 'step 原样保留(远征章追加尾部, 前 16 条含义不变)');
  assert.strictEqual(A.ADV.quest.title, '小小探险家', '称号保留(重进不重复授予)');
  assert.strictEqual(ADV_QUESTS[16].id, 'q16_plaza', '当前步接棒远征章首条(广场引导)');
  assert.notStrictEqual(A.ADV.quest.counts.unlockedDesert, 1, '未完成解锁任务: 南缘屏障仍锁');
});

test('T8 计数挂点四路: 广场发现(位置型) / 结构宝箱(图+坐标) / 雪球投掷 / 怪种击杀 — 事件处只 += 与步进解耦', () => {
  mem.clear();
  freshInit();
  const c = () => A.ADV.quest.counts;
  /* 广场发现: 玩家脚格进广场矩形(advQuestVisitTick 每帧查, 首记去重) */
  pos.x = 85.5; pos.z = 81.5; /* 家园广场内(2026-10-27 广场东移后 x78-92) */
  AdventureMode.update(1 / 60);
  assert.strictEqual(c().visit_plaza, 1, '进广场 → visit_plaza 记账');
  pos.x = 61.5; pos.z = 76.5; /* 离开广场回小屋门口 */
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(c().visit_plaza, 1, '离开不重记(目标型键, 首记去重)');
  /* 结构宝箱: 切到沙漠图, 走近神殿宝箱开箱 → chest_temple(建场真箱) */
  const drow = ADV_MAPS.find((r) => r.id === 'desert');
  A.advSetMap('desert', advMapArrive(drow));
  const tc = ADV_DESERT.temple;
  pos.x = tc.cx + 0.5; pos.y = 21; pos.z = tc.cz + 0.5; /* 站宝箱旁(开箱 4 格门槛) */
  AdventureMode.onMouse(0, {x: tc.cx, y: 20, z: tc.cz, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(c().chest_temple, 1, '神殿宝箱开箱 → chest_temple');
  assert.strictEqual(c().open_chest, 1, '大宝箱开箱记账照走(open_chest 并行)');
  AdventureMode.onKey('Tab'); /* 箱子开着先收箱子(T15 同款), 不挡后续点击 */
  /* 雪球投掷: 手持雪球掷出 → throw_snowball(T9 投掷链挂点; 准星桩照 T9 惯例) */
  holdOnly('snowball', 5);
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: pos.x, y: pos.y + 1.4, z: pos.z}, dir: {x: 0, y: 0, z: -1}})};
  AdventureMode.onMouse(2, {x: 60, y: 24, z: 60, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(c().throw_snowball, 1, '掷出雪球 → throw_snowball 1');
  clearAim();
  for (let i = 0; i < 45; i++) AdventureMode.update(1 / 60); /* 推过雪球冷却 0.6s(挥击同轨, 换手不躲冷却) */
  /* 怪种击杀: 挥击行为链打死沼骸 → kill_bogged(与 kill_mob 并行分账);
     玩家仍在神殿宝箱室(y21), 怪同层放锥内 */
  globalThis.yaw = 0;
  listResult = [mkAdvMob('bogged', pos.x, pos.y, pos.z - 2.4, {attackCd: 99})];
  nextHit = {hp: 0, dead: true, freshDead: true};
  AdventureMode.onMouse(0);
  listResult = [];
  assert.strictEqual(c().kill_bogged, 1, '击杀沼骸 → kill_bogged 1(按怪种分账)');
  assert.strictEqual(c().kill_mob, 1, 'kill_mob 总账并行(引导链步 14 同源)');
  /* 挖仙人掌挂 ADV_MINE_TALLY 既有通道(core 直测已覆盖映射) */
  assert.strictEqual(ADV_MINE_TALLY[api.B_CACTUS], 'mine_cactus', '仙人掌走挖掘挂点映射');
});

test('弓射击(2026-10-28 Route A): 右键/射箭键沿准星放箭 → 弹步进命中击杀记账; 拉弓冷却与挥击同轨连点不连发; 攻击键=空手挖/打(MC 正典回归); 触屏条两键(基表+射箭键边沿重声明)', () => {
  mem.clear();
  freshInit();
  /* 站家园广场开阔处(弹道不碰建筑), 手持弓 + 准星朝前(T9 雪球同款桩) */
  pos.x = 85.5; pos.z = 81.5;
  holdOnly('bow_item', 1);
  assert.ok(calls.some((c) => c[0] === 'touchMain' && c[1] === 'pick' && c[2] === '挖/打'),
      '主键恒镐·挖/放(持弓=空手挖/打——弓态主键已撤, 弓图标由专用键承载)');
  /* 触屏条边沿重声明(2026-10-28 拍板「弓 = 射箭 + 空手两个键」): 选中弓 →
     setTouchActions 收到基表 4 键(2026-11-07 用户票起基表含「任务」键) + 🏹 射箭键 */
  assert.ok(Array.isArray(touchList) && touchList.length === 5, '触屏条 = 基表 4 + 射箭键 1');
  const useKey = touchList.find((b) => b.icon === 'bow');
  assert.ok(useKey && useKey.label === '射箭', '射箭专用键: bow 图标(委托弓物品图)+无障碍名');
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: pos.x, y: pos.y + 1.4, z: pos.z}, dir: {x: 0, y: 0, z: -1}})};
  const shots = () => calls.filter((c) => c[0] === 'sfx' && c[1] === 'shoot').length;
  /* 射箭专用键直调执行器不走 aimClick(专用键身份=恒射箭): 出箭且 holdAct
     返 false = 一次性动作不进连发(input.js 对 holdAct 键自动 main 尺寸) */
  assert.strictEqual(useKey.holdAct(), false, '射箭键 holdAct 返 false(一次性, 不进连发)');
  assert.strictEqual(shots(), 1, '射箭专用键 → 放箭(直调 advUseRun 执行器)');
  AdventureMode.onMouse(2, {x: 60, y: 24, z: 60, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(shots(), 1, '轻点/右键 → 使用档经 advTryUseHeld(注册表驱动)同轨冷却, 连点不连发');
  /* 弹道步进: 怪在准星线上 2 格 → 箭 22 格/秒命中 → 击杀记账走 advOnKill(与挥击同拍);
     箭从人物弓位出膛(advBolts origin 注入——修第三人称箭从人物背后飞出) */
  globalThis.yaw = 0;
  listResult = [mkAdvMob('zombie', pos.x, pos.y, pos.z - 2, {attackCd: 99})];
  nextHit = {hp: 0, dead: true, freshDead: true};
  for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60); /* ~0.1s 后命中 */
  listResult = [];
  assert.strictEqual(A.ADV.quest.counts.kill_mob, 1, '箭杀怪 → kill_mob 1(advBolts.onHitMob → advOnKill)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hit'), '命中怪 → hit 音效(kit 内置)');
  /* 攻击键回归 MC 正典(2026-10-28 Route A: 撤 1148fe2 攻击键弓分支): 持弓左键
     = 空手挖/打——不出箭; 近战锥内有怪时挥砍命中(空手 3 点, 一刀不杀 30 血僵尸) */
  for (let i = 0; i < 12; i++) AdventureMode.update(1 / 60); /* 推过拉弓冷却(累计 0.7s > 0.55s) */
  const hitLogLen = hitLog.length;
  nextHit = {hp: 3, dead: false, freshDead: false}; /* 桩复位: 空手 3 点只伤不死(上一段的必杀脚本不沿用) */
  listResult = [mkAdvMob('zombie', pos.x, pos.y, pos.z - 2, {attackCd: 99})];
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 59, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(shots(), 1, '攻击键(左键/⛏️)持弓 → 不出箭(空手挖/打, MC 正典回归)');
  assert.ok(hitLog.length > hitLogLen, '锥内有怪 → 近战挥砍命中(空手伤害, 击杀走多刀)');
  for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60);
  listResult = [];
  assert.strictEqual(A.ADV.quest.counts.kill_mob, 1, '无第二记箭杀(攻击键不放箭, kill_mob 停在 1)');
  clearAim();
});

test('T8 边缘传送真任务链: 广场踩点实完成 q16 → rite 白闪泵 → 南缘越线白闪切 desert → 记账/到达播报/接棒 q18 — 真链不注入 counts(与组5 注入路径互为独立)', () => {
  mem.clear();
  freshInit();
  /* 真踩点(位置型挂点当帧记账): 区别于组5 的 unlockedDesert 注入与 T8-1 的 visit_plaza 捷径 */
  A.ADV.quest.step = 16;
  pos.x = 85.5; pos.z = 81.5; /* 家园广场内(x78-92) */
  /* 帧内序: 谓词检查先于踩点记账(mode js 4051/4052) — 首帧记账, 过 0.5s 谓词窗才完成 */
  for (let i = 0; i < 40; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.ADV.quest.counts.visit_plaza, 1, '广场踩点 → visit_plaza 记账(真踩点, 非注入)');
  assert.strictEqual(A.ADV.quest.step, 17, 'q16 完成, 接棒 q17');
  assert.strictEqual(A.ADV.quest.counts.unlockedDesert, 1, '解锁键置位(真链, 非注入)');
  /* rite 白闪泵: 到达 0.4s 同图重建 + 吃掉 0.8s 传送冷却, 再去南缘(冷却窗吞触发窗的老时间线修正) */
  for (let i = 0; i < 55; i++) AdventureMode.update(1 / 60); /* ~0.92s: rite 到达+冷却归零 */
  /* 南缘越线(floor z = WORLD_D-1 贴钳制面): T9 拆门后去沙漠的唯一入口 */
  pos.x = 40.5; pos.y = 25; pos.z = (api.WORLD_D - 1) + 0.5;
  spoken.length = 0;
  calls.length = 0;
  AdventureMode.update(1 / 60); /* 首帧: 越线瞬间 advVeilFire(kind edge, 无站桩) */
  assert.strictEqual(A.advNetherState().map, 'home', '发令帧: 白闪未满格不切图');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s: 满格切图 */
  assert.strictEqual(A.advNetherState().map, 'desert', '切到沙漠图');
  assert.strictEqual(A.ADV.quest.counts.visit_desert, 1, '到达记账 visit_desert(切图时刻挂点)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'portal_travel'), '到达琶音');
  assert.ok(spoken.some((s) => String(s).indexOf('黄沙沙漠') >= 0), '到达播报');
  /* q17 到达型完成: 再过谓词节流窗 → 接棒 q18 */
  for (let i = 0; i < 35; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.ADV.quest.step, 18, 'q17 完成, 接棒 q18(仙人掌)');
  AdventureMode.cleanup();
});

test('昼夜 D7 灯笼退场复位: cleanup 关随身光(PointLight 不渗入其他模式)', () => {
  mem.clear();
  freshInit();
  holdOnly('lantern', 1, 300);
  globalThis.dayTime = 18000;
  AdventureMode.update(1 / 60); /* 点亮中 */
  calls.length = 0;
  AdventureMode.cleanup();
  assert.deepStrictEqual(calls.filter((c) => c[0] === 'glow'), [['glow', false]], 'cleanup 兜底熄灭(幂等复位)');
});

/* ============ 农田闭环(farm-and-recipe 设计稿 D3)与配方解锁(D2) — 壳行为链 ============ */

test('农田 D3 锄地: 空手右键草地→耕地(世界档记账+翻土声); 手持方块右键=放置不被锄地劫持', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  aimDownAt(spot); /* 准星 fake: 射线命中 (x,24,z) 草地顶面 */
  holdOnly(null); /* 空手=锄(D7) */
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 24, spot.z), api.B_FARMLAND, '草地锄成耕地');
  assert.strictEqual(A.advJournal.edits.get(spot.x + ',24,' + spot.z), api.B_FARMLAND,
      '锄地进世界档账本(重放即重建)');
  assert.ok(spoken.some((t) => t.includes('种子')), '锄成给播种引导话术');
  /* 手持放置物: 右键归放置链——草地不再被锄(回归锚点: 放置优先于空手锄) */
  holdOnly('dirt', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 24, spot.z), api.B_FARMLAND, '耕地原样(未被再锄)');
  assert.strictEqual(cell(spot.x, 25, spot.z), 2, '泥土放进了上格(放置链照常)');
  clearAim();
});

test('农田 D3 播种→催熟→生长全链: 非耕地不扣件·耕地落苗扣种·骨粉+1 阶·20s/阶段到熟即停', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  pos.x = spot.x + 0.5; pos.y = 25; pos.z = spot.z + 2.5;
  api.setBlockRaw(spot.x, 24, spot.z, api.B_FARMLAND); /* 锄好的耕地布景 */
  /* 准星指邻列草地: 播种 attempt 落空不扣件(执行器走准星, 弓同口径) */
  globalThis.camera = {};
  globalThis.CameraRig = {aim: () => ({origin: {x: spot.x + 3.5, y: 28.5, z: spot.z + 0.5},
    dir: {x: 0, y: -1, z: 0}})};
  holdOnly('wheat_seeds', 3);
  AdventureMode.onMouse(2, {x: spot.x + 3, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advGetInv().slots[0].n, 3, '非耕地播种不扣种子');
  /* 准星指耕地: 落麦苗+扣 1+挂生长计时+记账 */
  aimDownAt(spot);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_WHEAT_0, '麦苗落位');
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '扣 1 粒种子');
  assert.strictEqual(A.advJournal.edits.get(spot.x + ',25,' + spot.z), api.B_WHEAT_0,
      '播种进世界档账本(重放即重建)');
  /* 骨粉催熟: 0 阶→1 阶(D7 确定性 +1), 扣 1 */
  holdOnly('bone_meal', 2);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_WHEAT_1, '骨粉 +1 阶');
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '扣 1 份骨粉');
  /* 生长: 20s/阶段推进, 成熟即停(计时撤表) */
  holdOnly(null);
  AdventureMode.update(20);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_WHEAT_2, '20s 长到 2 阶');
  AdventureMode.update(20);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_WHEAT_3, '再 20s 成熟');
  AdventureMode.update(20);
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_WHEAT_3, '成熟后不再生长(计时已撤)');
  clearAim();
});

test('配方解锁播报(D2): 击杀记账达成→0.5s 节拍播报一次, 不重复播', () => {
  mem.clear();
  freshInit();
  A.getSaveView().quest.counts.kill_skeleton = 1; /* 首杀骷髅(模拟击杀记账; counts 为活引用) */
  AdventureMode.update(0.6); /* 过 0.5s 节拍窗 */
  assert.ok(spoken.some((t) => t.includes('骨粉') && t.includes('解锁')), '解锁播报+指路背包');
  spoken.length = 0;
  AdventureMode.update(0.6);
  assert.ok(!spoken.some((t) => t.includes('解锁')), '同一次达成只播一次');
  AdventureMode.update(0.6);
  assert.ok(!spoken.some((t) => t.includes('解锁')), '计数没新增就不播');
});

/* ============ 丢弃在地上 + 大背包扩容(2026-10, docs/bag-and-drop-design.md) ============ */

test('丢弃: advDropSlot 整摞离包 → 定向掉落物(thrown/holdFar/耐久随件/10 分钟存留) → 站着不吸回, 走远再回来原耐久拾回', () => {
  mem.clear();
  freshInit();
  const inv = A.advGetInv();
  api.add(inv, 'pick_iron', 1);
  inv.slots[0].dur = 321; /* 用旧了的镐 */
  AdventureMode.onDigit(1); /* 选中槽 0 */
  globalThis.yaw = 0; /* 面朝 -Z(voxel 移动同式) */
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  A.advDropSlot(0);
  assert.strictEqual(inv.slots[0], null, '整摞离包');
  const live = api.Drops.list();
  assert.strictEqual(live.length, 1, '恰一件掉落物');
  const pick = live[0];
  assert.strictEqual(pick.id, 'pick_iron');
  assert.strictEqual(pick.thrown, true, '丢弃旗在(退场回收判据)');
  assert.strictEqual(pick.holdFar, true, 'holdFar 门在(站着不吸回)');
  assert.strictEqual(pick.dur, 321, '耐久随件(捡回不重铸)');
  assert.strictEqual(pick.life, 600, '丢弃件 10 分钟存留');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'snow_throw'), '脱手音');
  /* 站在原地 4s: 不吃回去 */
  for (let i = 0; i < 240; i++) AdventureMode.update(1 / 60);
  assert.ok(!inv.slots.some((s) => s && s.id === 'pick_iron'), '站着不动不吸回(holdFar)');
  /* 走远 6 格(解锁)再走回来 */
  for (let i = 0; i < 60; i++) {
    globalThis.pos.z -= 0.1; AdventureMode.update(1 / 60);
  }
  assert.strictEqual(pick.holdFar, false, '离开过吸附圈即解锁');
  for (let i = 0; i < 90; i++) {
    globalThis.pos.z += 0.1; AdventureMode.update(1 / 60);
  }
  for (let i = 0; i < 120; i++) AdventureMode.update(1 / 60); /* 吸附+收集余拍 */
  const back = inv.slots.find((s) => s && s.id === 'pick_iron');
  assert.ok(back, '回来后自动拾回');
  assert.strictEqual(back.dur, 321, '耐久原样回家(不经 mkStack 重铸)');
});

test('大背包: 手持使用扩容 27→33 恰一次(消耗+庆祝+记账), 已顶格礼貌拒绝不消耗', () => {
  mem.clear();
  freshInit();
  const inv = A.advGetInv();
  assert.strictEqual(inv.slots.length, 27, '进场基础 27');
  api.add(inv, 'bag_upgrade', 1);
  AdventureMode.onDigit(1); /* 选中槽 0 */
  A.advTryExpandBag();
  assert.strictEqual(inv.slots.length, 33, '扩到 33(就地 push, 引用稳定)');
  assert.strictEqual(inv.slots[0], null, '手持件已消耗');
  assert.ok(spoken.some((s) => String(s).includes('变大')), 'TTS 庆祝');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'level'), '晋升琶音(仪式感)');
  /* 再合一个再用: 顶格拒绝 + 不消耗 */
  api.add(inv, 'bag_upgrade', 1);
  AdventureMode.onDigit(1);
  A.advTryExpandBag();
  assert.strictEqual(inv.slots.length, 33, '顶格不再扩');
  assert.ok(inv.slots.some((s) => s && s.id === 'bag_upgrade'), '拒绝时不消耗');
  assert.ok(spoken.some((s) => String(s).includes('最大')), '礼貌拒绝话术');
  /* 扩容后的格子真的能用: 第 28 格(槽 27)可收物 */
  assert.strictEqual(api.add(inv, 'coal', 5), 0, '扩容区可入包');
});

test('退场回收: advReclaimThrown 把地上丢弃件收回包(耐久原样); 满包装不下的转普通掉落物留地上', () => {
  mem.clear();
  freshInit();
  const inv = A.advGetInv();
  api.Drops.spawn('planks', 5, 40, 26, 50, {thrown: true, holdFar: true, life: 600});
  api.Drops.spawn('pick_iron', 1, 41, 26, 50, {thrown: true, dur: 77, life: 600});
  A.advReclaimThrown();
  assert.strictEqual(inv.slots.find((s) => s && s.id === 'planks').n, 5, '木板回包');
  assert.strictEqual(inv.slots.find((s) => s && s.id === 'pick_iron').dur, 77, '耐久原样回家');
  assert.ok(api.Drops.list().every((d) => d.gone), '回收即记账(离场收口归随后的 Drops.clear)');
  /* 满包: 装不下 → 摘旗留地上(转普通件, 掐断二次回收) */
  mem.clear();
  freshInit();
  for (let i = 0; i < 27; i++) A.advGetInv().slots[i] = {id: 'cobble', n: 64};
  api.Drops.spawn('planks', 5, 40, 26, 50, {thrown: true, holdFar: true, life: 600});
  A.advReclaimThrown();
  const left = api.Drops.list()[0];
  assert.ok(left && left.id === 'planks' && left.n === 5, '装不下留地上');
  assert.strictEqual(left.thrown, false, '摘丢弃旗(不再退场回收)');
  assert.strictEqual(left.holdFar, false, '摘 holdFar(转普通件口径)');
});
test('维度规格收口: ADV_SCENE_KEYS 两注册表派生(桶键=地图行+维度行, 加维度零手抄)', () => {
  const Dims = globalThis.ADV_DIMS;
  assert.ok(Array.isArray(Dims) && Dims.length === 3, '三维度行(nether/den/town)');
  const want = [...globalThis.ADV_MAPS.map((r) => r.id), ...Dims.map((r) => r.id)].sort();
  assert.deepStrictEqual(Object.keys(A.advSceneEdits).sort(), want, '分桶键全集=ADV_MAPS+ADV_DIMS 派生');
});


/* ============ 装备 T5: wear 使用档 + 装备条脱下编排 + 存档 armor 键 ============ */

/* 槽形浅拷回宿主(adventure.js 是宿主 require, 但 wornPut 返回对象由 vm eng
   realm 的函数构造——跨 realm 一层展开即够) */
const localW = (p) => (p ? {...p} : null);

test('装备 T5: wear 执行器 — 穿上=手持消耗进槽+观感对齐; 换装旧件回包(零损失红线)', () => {
  freshInit();
  const inv = A.advGetInv();
  inv.slots[0] = api.mkStack('helmet_iron'); /* 直写快捷栏首格(可控落槽) */
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2); /* 右键 = 使用档派发(advTryUseHeld → wear) */
  assert.deepStrictEqual(localW(A.advWornState().helmet),
      {id: 'helmet_iron', dur: 330}, '穿上=槽形满耐久(wornPut dur 缺省兜底)');
  assert.strictEqual(api.count(inv, 'helmet_iron'), 0, '手持件消耗进槽(穿上=从背包移除, 手持互斥)');
  assert.ok(calls.some((c) => c[0] === 'setArmor' && String(c[1]).includes('helmet_iron')),
      'Avatar.setArmor 已声明(T4 观感对齐)');
  /* 换装: 金帽穿上 → 旧件铁帽原样回包 */
  inv.slots[0] = api.mkStack('helmet_gold');
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2);
  assert.deepStrictEqual(localW(A.advWornState().helmet),
      {id: 'helmet_gold', dur: 154}, '换装金帽入槽');
  assert.strictEqual(api.count(inv, 'helmet_iron'), 1, '被换下旧件回包(零损失红线)');
  assert.strictEqual(api.count(inv, 'helmet_gold'), 0, '新件已消耗');
  /* 拒收路径: 手持非盔甲右键 → 不走 wear(回落吃/放置链) */
  inv.slots[0] = api.mkStack('leather');
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2);
  assert.deepStrictEqual(localW(A.advWornState().helmet),
      {id: 'helmet_gold', dur: 154}, '非盔甲不动穿戴(wornPut 拒收三路)');
  AdventureMode.cleanup();
});

test('装备 T5: 装备条脱下编排 — 点槽旧件回包+槽清空; 空槽礼貌话术不炸', () => {
  freshInit();
  const inv = A.advGetInv();
  inv.slots[0] = api.mkStack('chestplate_diamond');
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2); /* 穿上 */
  assert.ok(A.advWornState().chestplate, '前置: 已穿上钻甲');
  A.advWornTakeOff('chestplate'); /* 装备条点槽的同一条编排(模式层回包) */
  assert.strictEqual(A.advWornState().chestplate, null, '脱下=槽清空');
  assert.strictEqual(api.count(inv, 'chestplate_diamond'), 1, '旧件回包(零损失)');
  A.advWornTakeOff('boots'); /* 空槽点按 */
  assert.ok(spoken.length > 0 || calls.some((c) => c[0] === 'toast'),
      '空槽礼貌回应(话术或 toast, 不炸)');
  A.advWornTakeOff('boots'); /* 再点一次: 幂等不炸 */
  AdventureMode.cleanup();
});

/* ============ 装备 T9: 装备页一键穿上(advTryWear 槽参 — 免选中指定槽) ============ */

test('装备 T9: advTryWearSlot — 免选中指定槽穿上(装备页点格同链); 换装旧件回包; 满包拒绝不消耗', () => {
  mem.clear(); /* 测试隔离(存储介质清空, 全文件惯例): 前测 cleanup 落盘的
     armor 键不得被本测 init 读回——否则首穿实为换装, 档内旧件提前入包,
     回包计数翻倍(穿戴档跨测试泄漏, 与 3802 行 roundtrip 尾段同款手法) */
  freshInit();
  const inv = A.advGetInv();
  inv.slots[5] = api.mkStack('helmet_iron'); /* 非选中槽(装备页点格语义, 不动 hotbar.sel) */
  A.advTryWearSlot(5);
  assert.deepStrictEqual(localW(A.advWornState().helmet),
      {id: 'helmet_iron', dur: 330}, '指定槽穿上=槽形满耐久(wornPut dur 缺省兜底)');
  assert.strictEqual(inv.slots[5], null, '源槽消耗(穿上=从背包移除)');
  assert.ok(calls.some((c) => c[0] === 'setArmor' && String(c[1]).includes('helmet_iron')),
      'Avatar.setArmor 已声明(观感对齐)');
  /* 换装: 金帽从指定槽穿上 → 铁帽原样回包(零损失红线) */
  inv.slots[6] = api.mkStack('helmet_gold');
  A.advTryWearSlot(6);
  assert.deepStrictEqual(localW(A.advWornState().helmet), {id: 'helmet_gold', dur: 154});
  assert.strictEqual(api.count(inv, 'helmet_iron'), 1, '被换下旧件回包');
  assert.strictEqual(inv.slots[6], null, '新件已消耗');
  /* 满包拒绝: 背包塞满 → 换装不动账(旧件装不下, 零损失) */
  for (let i = 0; i < inv.slots.length; i++) {
    if (!inv.slots[i]) inv.slots[i] = {id: 'stone', n: 64};
  }
  inv.slots[7] = api.mkStack('helmet_iron');
  A.advTryWearSlot(7);
  assert.deepStrictEqual(localW(A.advWornState().helmet), {id: 'helmet_gold', dur: 154},
      '满包: 换装不发生');
  assert.ok(inv.slots[7], '新件不消耗(未动任何账)');
  AdventureMode.cleanup();
});

test('装备 T5: 存档 armor 键 roundtrip — cleanup 落盘重进恢复; 老档无键 → 空穿; advSaveView 透出', () => {
  freshInit();
  const inv = A.advGetInv();
  inv.slots[0] = api.mkStack('chestplate_netherite');
  inv.slots[1] = api.mkStack('boots_leather');
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2);
  AdventureMode.hotbar.select(1);
  AdventureMode.onMouse(2);
  AdventureMode.cleanup(); /* 落盘(journal payload armor 键随节流窗口 flush) */
  freshInit(); /* 重进 */
  const w = A.advWornState();
  assert.deepStrictEqual(localW(w.chestplate),
      {id: 'chestplate_netherite', dur: 1184}, '胸甲穿戴恢复(重进原样)');
  assert.deepStrictEqual(localW(w.boots),
      {id: 'boots_leather', dur: 130}, '靴子穿戴恢复');
  const view = A.getSaveView().armor;
  assert.deepStrictEqual(localW(view.chestplate),
      {id: 'chestplate_netherite', dur: 1184}, 'advSaveView 透出(四份存档快照缝)');
  /* 老档无 armor 键 → 空穿(wornNormalize 兜底, 全新档同路径) */
  mem.clear(); /* 清存储介质: 下一 init 读不到任何档(armor 键缺失的归一路径) */
  freshInit();
  const w0 = A.advWornState();
  /* vm 跨 realm: EQUIP_SLOTS 是 vm 数组, map 沿 receiver realm 构造——
     展开拷回宿主再 map(null 是 primitive, 元素无原型差) */
  assert.deepStrictEqual([...EQUIP_SLOTS].map((s) => w0[s]), [null, null, null, null, null],
      '老档缺 armor 键 → 五槽全空(wornNormalize 幂等兜底, 第五槽翼同路归一)');
  AdventureMode.cleanup();
});

/* ============ 装备 T6: 战斗单一漏斗(减伤+击退抗性) + 命中磨损破碎仪式 ============ */

/* 全套穿上 helper: 走真实 wear 执行器(T5 同路径, 逐件手持右键) */
function wearAll(inv, ids) {
  for (const id of ids) {
    inv.slots[0] = api.mkStack(id);
    AdventureMode.hotbar.select(0);
    AdventureMode.onMouse(2);
  }
}

test('装备 T6: 战斗漏斗 — 减伤/击退抗性经穿戴档折算(正典公式手算锚); 空穿原样透传', () => {
  freshInit();
  const inv = A.advGetInv();
  /* 空穿: armor=0 → cut=0 原样; kb=0 → kpow 不动 */
  hitLog.length = 0; nextHit = {hp: 25, dead: false, freshDead: false};
  A.advHitPlayer(5, 1, 0, 0.5);
  assert.strictEqual(hitLog.length, 1, '漏斗恰收口一次 Mobs.hit');
  assert.strictEqual(hitLog[0].dmg, 5, '空穿零减伤(公式 armor=0 → 原样)');
  assert.strictEqual(hitLog[0].kpow, 0.5, '空穿零击退抗性');
  /* 全钻(armor 20/tough 8): inner=20−5/4=18.75 → cut=18.75/25=0.75 → 5→1.25;
     钻石无 kb 属性 → kpow 原样(D10 抗性只下界合金有) */
  wearAll(inv, ['helmet_diamond', 'chestplate_diamond', 'leggings_diamond', 'boots_diamond']);
  hitLog.length = 0;
  A.advHitPlayer(5, 1, 0, 0.5);
  assert.strictEqual(hitLog[0].dmg, 1.25, '正典公式手算锚: 5×(1−18.75/25)=1.25');
  assert.strictEqual(hitLog[0].kpow, 0.5, '钻石无击退抗性 → kpow 原样');
  /* 全下界(armor 20/tough 12/kb 0.4): inner=20−5/5=19 → cut=19/25=0.76 → 5→1.2;
     kpow 0.5×(1−0.4)=0.3(0.5 是精确半格, 浮点尾差不外漏) */
  wearAll(inv, ['helmet_netherite', 'chestplate_netherite', 'leggings_netherite', 'boots_netherite']);
  hitLog.length = 0;
  A.advHitPlayer(5, 1, 0, 0.5);
  assert.strictEqual(hitLog[0].dmg, 1.2, '下界韧性 12: 5×(1−19/25)=1.2(手算锚)');
  assert.strictEqual(hitLog[0].kpow, 0.3, 'kb 0.4 → kpow×0.6=0.3(D10)');
  AdventureMode.cleanup();
});

test('装备 T6: 命中磨损与破碎仪式 — 每件 dur−1; 归零槽清空+破话术+观感对齐+随档落盘', () => {
  freshInit();
  const inv = A.advGetInv();
  wearAll(inv, ['helmet_leather', 'chestplate_leather']);
  const w = A.advWornState();
  w.helmet.dur = 1; /* 直写近破耐久(测试注入尸账, inv.slots 直写同款手法) */
  nextHit = {hp: 27, dead: false, freshDead: false};
  spoken.length = 0;
  A.advHitPlayer(3, 1, 0, 0.4);
  assert.strictEqual(w.helmet, null, '磨到 0 → 槽清空(破碎=消失, 工具同款口径)');
  assert.strictEqual(w.chestplate.dur, 159, '未破件 dur−1(命中磨损 1/件)');
  assert.ok(spoken.some((s) => String(s).indexOf('碎掉了') >= 0), '破碎 TTS 话术(安抚不吓人)');
  assert.ok(calls.some((c) => c[0] === 'toast' && String(c[1]).indexOf('\u{1F494}') >= 0),
      '破碎 toast(💔 报件名)');
  const lastSet = calls.filter((c) => c[0] === 'setArmor').pop();
  assert.ok(lastSet && String(lastSet[1]).indexOf('helmet_leather') < 0, '观感对齐: 破件已从 overlay 卸下');
  AdventureMode.cleanup(); /* 落盘(journal armor 键随节流窗口 flush) */
  freshInit();
  assert.strictEqual(A.advWornState().helmet, null, '破碎随档落盘(重进不复活)');
  assert.strictEqual(A.advWornState().chestplate.dur, 159, '磨损余量随档落盘');
  AdventureMode.cleanup();
});

test('装备 T6: 环境伤害不吃甲(D8) + 致死分支走死亡政策(漏斗不抢戏)', () => {
  freshInit();
  const inv = A.advGetInv();
  wearAll(inv, ['helmet_diamond', 'chestplate_diamond', 'leggings_diamond', 'boots_diamond']);
  const pe = A.advGetPEnt();
  const hp0 = pe.hp;
  A.advEnvHurt(10, '测试环境伤');
  assert.strictEqual(pe.hp, hp0 - 10, '环境伤害原值直扣(advEnvHurt 不经漏斗, D8)');
  calls.length = 0; spoken.length = 0;
  nextHit = {hp: 0, dead: true, freshDead: true};
  A.advHitPlayer(30, 1, 0, 0);
  assert.ok(calls.some((c) => c[0] === 'spawn'), '致死走 advPlayerDied(重生政策)');
  assert.ok(spoken.some((s) => /[不怕|别怕|休息]/.test(String(s))), '死亡安抚话术(与 T14 同缝)');
  AdventureMode.cleanup();
});

test('装备 T6: 单一漏斗源码钉 — 玩家直挨 Mobs.hit 绝迹(近战/自爆/箭矢全收口)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');
  assert.strictEqual((src.match(/Mobs\.hit\(p\b/g) || []).length, 0,
      '玩家直调 Mobs.hit(p 绝迹——受击全走 advHitPlayer 漏斗');
  assert.ok(/Mobs\.hit\(advGetPEnt\(\)/.test(src), '漏斗内恰一次玩家受击结算(单一权威)');
  assert.ok(/hurtPlayer:\s*advArmorFold/.test(src), '箭矢链注入减伤缝(kit 不知盔甲, 怪弹同吃甲)');
});

/* ============ T7 转正·波次二(TNT 屏障豁免/分向文案/P5 静止帧性能) ============ */

test('T7 转正 TNT: 爆炸覆盖东栅栏件 — 屏障格原地不动+零掉落(掷骰口), 普通带内格照常破坏', () => {
  mem.clear();
  freshInit();
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  /* 锚点 (155,81)(2026-11-15 F2 矮墙换装): 草面 y22/上空 y23, 中段矮墙 z79..83
      两高墙身(石砖 13), 爆球 r=3.5 覆盖 10 个保护格(墙身两高×z79..83); 东向
      无禁放柱, TNT 可放(翻越彩蛋同源口径)。前提格断言先钉, 建场漂移时报得明白 */
  assert.strictEqual(cell(155, topY(155, 81), 81), 1, '锚点草面在册(建场确定性前提)');
  assert.strictEqual(cell(157, topY(157, 81) + 1, 81), 13, '中段矮墙下格在爆球覆盖内(前提)');
  assert.strictEqual(AdventureCore.advEdgeProtectedAt(155, topY(155, 81) + 1, 81), false,
      '锚点上方非保护格(东向无禁放柱, TNT 可放)');
  holdOnly('tnt', 1);
  pos.x = 155.5; pos.y = 25; pos.z = 83.5;
  AdventureMode.onMouse(2, {x: 155, y: topY(155, 81), z: 81, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(155, topY(155, 81) + 1, 81), api.B_TNT, 'TNT 落东带腹地(放置守卫不拦东向)');
  holdOnly(null);
  calls.length = 0;
  aimDownAt({x: 155, z: 81}); /* 准星 fake: 蓄力链瞄准 TNT(直下命中 y23) */
  AdventureMode.onMouse(0, {x: 155, y: topY(155, 81) + 1, z: 81, nx: 0, ny: 1, nz: 0});
  AdventureMode.update(0.05); /* 短按判定(D3): 松手即点燃 */
  AdventureMode.update(0.05); /* 引信首帧: 火花弧观感 */
  assert.ok(calls.some((c) => c[0] === 'arc'), '短按点燃引信');
  pos.x = 100.5; pos.z = 100.5; /* 走远(腹地), 引信烧完起爆 */
  listResult = [];
  for (let i = 0; i < 34; i++) AdventureMode.update(0.05); /* 引信 1.5s(ADV_TNT_FUSE)烧完 */
  assert.ok(calls.some((c) => c[0] === 'boom'), '起爆发生(Fx.boom)');
  /* 屏障 10 格原地不动(矮墙两高墙身 z79..83; 高度随地形现算) */
  assert.strictEqual(cell(157, topY(157, 81) + 1, 81), 13, '矮墙下格原地不动 z81');
  assert.strictEqual(cell(157, topY(157, 81) + 2, 81), 13, '矮墙上格原地不动 z81');
  for (const z of [79, 83]) assert.strictEqual(cell(157, topY(157, z) + 1, z), 13, '矮墙墙身原地不动 z' + z);
  for (const z of [80, 82]) assert.strictEqual(cell(157, topY(157, z) + 1, z), 13, '矮墙墙身原地不动 z' + z);
  assert.strictEqual(calls.filter((c) => c[0] === 'edit' &&
      AdventureCore.advEdgeProtectedAt(c[1], c[2], c[3])).length, 0,
  '受保护格零破坏记账(sink 守卫拦直接破坏, cascadeGuard 复原不留级联账)');
  assert.ok(calls.some((c) => c[0] === 'edit' && c[1] === 157), '桩脚普通土格照常破坏(放开语义, 只保件不保土)');
  /* 屏障件格零掉落: 掷骰落点=被毁格中心(+0.5/+0.8), 对 10 个在爆球内的保护格
     中心做邻域匹配(墙脚泥土的合法掉落落点也在 x157 列, 只按列过滤会误伤);
     墙头花 y0+2 不在保, TNT 炸掉合法(N2 口径)——z82 丛位顶层漏保非缺陷 */
  const protCenters = [];
  for (const z of [79, 80, 81, 82, 83]) {
    const y0 = topY(157, z) + 1;
    for (const y of [y0, y0 + 1]) protCenters.push([157.5, y + 0.8, z + 0.5]);
  }
  const badDrops = globalThis.Drops.list().filter((d) => protCenters.some(([cx2, cy2, cz2]) =>
    Math.abs(d.x - cx2) < 0.3 && Math.abs(d.y - cy2) < 0.3 && Math.abs(d.z - cz2) < 0.3));
  assert.strictEqual(badDrops.length, 0, '屏障件格零掉落物(掷骰刷物口已堵; 桩脚泥土掉落合法在列)');
  /* 普通带内格照常破坏(守卫不误伤放开语义) */
  assert.strictEqual(cell(154, topY(154, 81), 81), 0, '普通草皮对照格照常炸掉');
  assert.ok(calls.some((c) => c[0] === 'edit' && c[1] === 154 && c[2] === topY(154, 81) &&
      c[3] === 81 && c[4] === 0), '对照格破坏记账在列');
  assert.strictEqual(cell(155, topY(155, 81) + 1, 81), 0, 'TNT 源块清除');
  AdventureMode.cleanup();
  clearAim();
});

test('T7 转正 文案: advMineHardText 分向命中非空+两两不同, 普通格空串, 老签名不炸', () => {
  mem.clear();
  freshInit();
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  let nCol = null;
  for (let x = 0; x < 40 && !nCol; x++) {
    for (let z = 0; z < 24 && !nCol; z++) {
      if (AdventureCore.advEdgeNorthMountainH(x, z) >= 2) nCol = [x, topY(x, z), z];
    }
  }
  /* 分向检序对齐 E10(北 z≤31/南 z≥128/西 x≤31/其余=东); id 只进普通分支,
     屏障文案由坐标判据决定(屏障件与带内可挖件同 id, 只有坐标能分) */
  const texts = {
    north: A.advMineHardText(api.B_SNOW, nCol[0], nCol[1], nCol[2]),
    south: A.advMineHardText(api.B_SANDSTONE, 80, topY(80, 145), 145),
    west: A.advMineHardText(api.B_WATER, 15, topY(15, 80), 80),
    east: A.advMineHardText(5, 157, topY(157, 81) + 1, 81),
  };
  for (const k of Object.keys(texts)) assert.ok(texts[k].length > 0, k + ' 向屏障文案非空');
  assert.strictEqual(new Set(Object.values(texts)).size, 4, '四向文案两两不同(分向命中, 不钉全文)');
  assert.strictEqual(A.advMineHardText(api.B_SNOW, 80, topY(80, 100), 100), '',
      '带内普通格无屏障文案(放开语义)');
  assert.strictEqual(A.advMineHardText(api.B_SNOW), '', '老签名 (id) 普通块返空串(向后兼容)');
  assert.ok(A.advMineHardText(api.B_OBSIDIAN).length > 0, '老签名硬块文案保留(传送门魔法不炸)');
  AdventureMode.cleanup();
});

test('W1-02 话术逐值锁(160²): advMineHardText 四向屏障文案逐字节不变(R8 文案骨架不动; 分向判据改派生后此锁兜底)', () => {
  mem.clear();
  freshInit();
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  let nCol = null;
  for (let x = 0; x < 40 && !nCol; x++) {
    for (let z = 0; z < 24 && !nCol; z++) {
      if (AdventureCore.advEdgeNorthMountainH(x, z) >= 2) nCol = [x, topY(x, z), z];
    }
  }
  assert.strictEqual(A.advMineHardText(api.B_SNOW, nCol[0], nCol[1], nCol[2]),
      '这堆雪冻得硬邦邦的，挖不动——先去把任务做完，它自己会让开的！', '北向文案逐值');
  assert.strictEqual(A.advMineHardText(api.B_SANDSTONE, 80, topY(80, 145), 145),
      '沙丘晒得硬邦邦的，挖不动——先去把任务做完，等风停了它就让路！', '南向文案逐值');
  assert.strictEqual(A.advMineHardText(api.B_WATER, 15, topY(15, 80), 80),
      '这片雾塘又深又沉，挖不动——先去把任务做完，沼泽会一直等你！', '西向文案逐值');
  assert.strictEqual(A.advMineHardText(5, 157, topY(157, 81) + 1, 81),
      '栅栏和牌子不能拆哦～从小路走过去就是小镇啦！', '东向文案逐值(T-SEAM-02 视觉 spec §B.4 定稿)');
  AdventureMode.cleanup();
});

test('T7 转正 P5: 静止玩家 120 帧 — setSkyBase 调用 ≤2(首帧写一次), 腹地旁路+量化键 memo 生效', () => {
  mem.clear();
  freshInit();
  /* 装 fake scene+计数器(先例: 装→断言→delete 防渗漏); setSkyBase/scene 缺席时
     advEdgeSkyTick 守卫早退, 装上后走全链 */
  const skyCalls = [];
  globalThis.setSkyBase = (sky, fogC) => skyCalls.push([sky, fogC]);
  globalThis.scene = {background: {set() {}}, fog: {color: {set() {}}, near: 90, far: 230},
    add() {}, remove() {}};
  try {
    pos.x = 80.5; pos.y = 25; pos.z = 80.5; /* 腹地: 四缘均 >68 → P5① 旁路共享常量 */
    for (let i = 0; i < 120; i++) AdventureMode.update(0.05);
    assert.ok(skyCalls.length >= 1, '首帧至少写一次(旁路不是死路)');
    assert.ok(skyCalls.length <= 2, '静止 120 帧 setSkyBase 调用 ' + skyCalls.length + ' ≤ 2(量化键 memo 同值不重写)');
    assert.deepStrictEqual(skyCalls[0][0], [0.56, 0.78, 1], '首写天色=home 档(旁路返回值)');
    assert.deepStrictEqual(skyCalls[0][1], [0.56, 0.78, 1], '首写雾色=home 天色');
    assert.strictEqual(scene.fog.near, 90, '腹地雾距=home 档 near90');
    assert.strictEqual(scene.fog.far, 230, '腹地雾距=home 档 far230');
  } finally {
    AdventureMode.cleanup(); /* 复位 mode 内部态(含量化键) */
    delete globalThis.setSkyBase;
    delete globalThis.scene;
  }
});

/* ============ 世界边界 T8 波次二(壳装配): 边缘传送/近前引导/解锁演出 — 组 5/6/7 ============ */

test('T8 组5 边缘传送端到端: 解锁沙漠→南缘行推帧→白闪切 desert+回程门内侧落点+面朝图内+记账/音/播报/冷却; 冷却防抖+veil 非空闲不二触', () => {
  mem.clear();
  freshInit();
  /* counts 注入解锁沙漠(init 已把 ADV.quest.counts 同一对象缝给 AC——引用写键即生效) */
  A.ADV.quest.counts.unlockedDesert = 1;
  /* 南缘行(floor z = WORLD_D-1 = 碰撞钳制面贴墙位): 触发线纯几何命中 */
  pos.x = 40.5; pos.y = 25; pos.z = (api.WORLD_D - 1) + 0.5;
  spoken.length = 0;
  AdventureMode.update(1 / 60); /* 首帧: 越线瞬间 advVeilFire(kind edge, 无站桩) */
  assert.strictEqual(A.advNetherState().map, 'home', '发令帧: 白闪未满格不切图');
  assert.strictEqual(A.advNetherState().portalCd, AdventureCore.ADV_PORTAL.cd - 1 / 60,
      '发令同拍进冷却(0.8s 盖过转场窗; 同帧 advPortalTick 已衰减一帧, 精确口径)');
  assert.ok(globalThis.document.getElementById('portalVeil').classList.contains('edge'),
      '白闪变体 class 已挂(#portalVeil.edge, 忌纯白纯黑的暖白渐变)');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s: 满格切图 */
  const g = ADV_MAPS.find((r) => r.id === 'desert').gates[0]; /* 回程门(北缘 (58,3) face north) */
  assert.strictEqual(A.advNetherState().map, 'desert', '切到沙漠图(kind=edge 天然落入 map 到达路径)');
  assert.ok(Math.abs(pos.x - (g.px + 2.5)) < 1e-9 && Math.abs(pos.z - (g.pz + 3.0)) < 1e-9,
      '落点=新门内侧 2.5 格(advMapArriveAt face north: (px+2.5, pz+3.0))');
  assert.strictEqual(globalThis.yaw, 0, 'yaw 面朝图内(face north → yawIn 0)');
  assert.strictEqual(A.ADV.quest.counts.visit_desert, 1, '到达记账 visit_desert(q17 任务链继续成立)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'portal_travel'), '到达琶音(零新资产, Q2)');
  assert.ok(spoken.some((s) => String(s).indexOf('黄沙沙漠') >= 0), '到达播报');
  /* —— 冷却防抖: 落地即回 home 南缘行, 冷却窗内不二次传送, 过后可 —— */
  A.advSetMap('home', A.ADV.spawn);
  pos.x = 40.5; pos.z = (api.WORLD_D - 1) + 0.5; /* 再站南缘行 */
  calls.length = 0;
  for (let i = 0; i < 18; i++) AdventureMode.update(1 / 60); /* 0.3s < 余冷却: 早退链吃掉 */
  assert.strictEqual(A.advNetherState().map, 'home', '冷却窗内缘行不二次传送');
  assert.strictEqual(calls.filter((x) => x[0] === 'sfx' && x[1] === 'portal_travel').length, 0,
      '防抖窗内零到达音(veil 非空闲/冷却双保险, 恰一次传送)');
  for (let i = 0; i < 36; i++) AdventureMode.update(1 / 60); /* 冷却过期→再发令→满格 */
  assert.strictEqual(A.advNetherState().map, 'desert', '冷却过后可再传送');
  assert.strictEqual(A.ADV.quest.counts.visit_desert, 2, '二次到达记账(可重复走)');
  for (let i = 0; i < 25; i++) AdventureMode.update(1 / 60); /* 淡出收尾: veil 全窗走完 */
  assert.ok(!globalThis.document.getElementById('portalVeil').classList.contains('edge'),
      '到达+淡出后白闪 class 摘除(advVeilReset, 不渗其他模式)');
  AdventureMode.cleanup();
});

test('T8 组5b 沼泽门 x 平面分派: 旧 z 平面过渡态的 x=160 越界回卷写消除(卷绕列无门体格+门面在 x=px 平面)', () => {
  mem.clear();
  freshInit();
  A.advSetMap('swamp');
  const rg = ADV_MAPS.find((r) => r.id === 'swamp').gates[0]; /* 东缘 (154,70) face east */
  assert.strictEqual(rg.face, 'east', '前提: 沼泽门贴东缘(x 平面门)');
  /* 修前: advGatesBuild 不分派, z 平面 advPortalFrame 会把塔楼/步道写到
      x=px+6=160(越界)——worldCells 行主序下卷绕污染下一 z 行的 x=0 列
      (z69/70/71 写 → (0,·,70/71/72))。修后: advGateIsX → advPortalFrameX
      转置镜像, 结构 x∈[px-1,px+1] 全部界内, 卷绕列必须干净 */
  const gateIds = [api.B_OBSIDIAN, api.B_NETHER_BRICK, api.B_GLOWSTONE, api.B_PORTAL];
  for (let y = 23; y <= 32; y++) {
    for (const z of [69, 70, 71, 72]) {
      assert.ok(!gateIds.includes(cell(0, y, z)),
          '回卷列 (0,' + y + ',' + z + ') 无门体格(x=160 越界写消除)');
    }
  }
  assert.strictEqual(cell(rg.px, 25, rg.pz + 2), api.B_PORTAL,
      '回程门常亮: 内口门面在 x=px 单平面(转置镜像几何)');
  AdventureMode.cleanup();
});

test('T8 组6 解锁拦截: counts 全锁三向缘行零切图; 北近前区 30s 节流(31s 窗恰 1 次、62s 累计恰 2 次)+含世界名+分级点名; 解锁态静默; 东向任何状态零话术零传送', () => {
  mem.clear();
  freshInit(); /* counts 缺省={} = 三向全锁(老档零迁移口径) */
  /* 三向缘行: 锁定向零切图(物理挡住之外, 判据层也不放行) */
  for (const [ex, ez] of [[40.5, 0.5], [40.5, (api.WORLD_D - 1) + 0.5], [0.5, 80.5]]) {
    pos.x = ex; pos.y = 25; pos.z = ez;
    AdventureMode.update(1 / 60);
    AdventureMode.update(1 / 60);
    assert.strictEqual(A.advNetherState().map, 'home', '全锁缘行零切图 (' + ex + ',' + ez + ')');
  }
  /* 北近前区(z≤18 山体南麓带内): 节流 30s(G3 实机走查拍板 2026-11-07, 6s 太密) →
      每 30s 窗至多一提; 占位含该向世界名。先用大步长消化上一腿缘行遗留的
      节流窗(计时器归零当帧仍处西缘 → 播的是西向, 清掉不计入) */
  pos.x = 40.5; pos.z = 17.5;
  AdventureMode.update(30.1);
  spoken.length = 0;
  for (let i = 0; i < 310; i++) AdventureMode.update(0.1); /* 31s: 过 30s 窗恰一提 */
  const n = spoken.filter((s) => String(s).indexOf('白雪雪原') >= 0).length;
  assert.ok(n === 1, '31s 窗内北向话术恰 1 次(30s 节流, 实得 ' + n + ')');
  for (let i = 0; i < 310; i++) AdventureMode.update(0.1); /* 再 31s: 窗过再提一次 */
  const n2 = spoken.filter((s) => String(s).indexOf('白雪雪原') >= 0).length;
  assert.ok(n2 === 2, '62s 累计恰 2 次(间隔≥30s 节流窗, 实得 ' + n2 + ')');
  assert.ok(spoken.some((s) => String(s).indexOf('任务卡') >= 0),
      '链未走到: 泛指任务卡(不剧透未来步; 锁门话术已退役, advEdgeHintAt 分级自担)');
  /* 分级: 前置任务已是当前步(q19 神殿宝箱 unlock snow) → 点名 goal */
  A.ADV.quest.step = 19;
  spoken.length = 0;
  AdventureMode.update(30.1); /* 过 30s 节流窗 */
  assert.ok(spoken.some((s) => String(s).indexOf('打开沙漠神殿的宝箱') >= 0),
      '前置任务已当前步: 点名具体做什么');
  /* 解锁态静默: 北随 snow 解锁 → advEdgeHintAt 开放向返 null(零话术——
      此处 z=17.5 不在触发线上, 只验 hint 静默不验传送) */
  A.ADV.quest.counts.unlockedSnow = 1;
  spoken.length = 0;
  AdventureMode.update(6.1);
  AdventureMode.update(0.2);
  assert.strictEqual(spoken.filter((s) => String(s).indexOf('白雪雪原') >= 0).length, 0,
      '解锁态近前区 hint 静默(单一开放判据)');
  assert.strictEqual(A.advNetherState().map, 'home', '近前区不是触发线: 不传送');
  /* 东向任何状态: 触发线/hint 判据恒 null → 零话术零传送(T5 收尾语义) */
  A.ADV.quest.counts.unlockedDesert = 1;
  A.ADV.quest.counts.unlockedSwamp = 1;
  pos.x = (api.WORLD_W - 1) + 0.5; pos.z = 80.5;
  spoken.length = 0;
  for (let i = 0; i < 30; i++) AdventureMode.update(0.1); /* 3s: 覆盖节流窗多帧 */
  assert.strictEqual(A.advNetherState().map, 'home', '东缘行零传送(全解锁态也一样)');
  assert.strictEqual(spoken.length, 0, '东向零话术(栅栏收尾不打扰彩蛋)');
  AdventureMode.cleanup();
});

test('T8 组7 解锁演出: home 完成点亮 → rite 白闪后北山正面格变空气+保护解除+边缘播报; 远征图完成点亮 → 不切图+回家语义播报+切回 home 后山体不存在', () => {
  /* —— A: home 上完成 q19(挂 unlock snow) —— */
  mem.clear();
  freshInit();
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  let mCol = null;
  for (let x = 0; x < api.WORLD_W && !mCol; x++) {
    for (let z = 1; z <= 23 && !mCol; z++) {
      if (AdventureCore.advEdgeNorthMountainH(x, z) >= 2 && cell(x, topY(x, z) + 1, z) !== 0) {
        mCol = [x, topY(x, z) + 1, z]; /* 山体正面格(建场在册前提) */
      }
    }
  }
  assert.ok(mCol, '前提: 北山体列在册(锁定态建场)');
  A.ADV.quest.step = 19;
  A.ADV.quest.counts.chest_temple = 1;
  spoken.length = 0;
  AdventureMode.update(0.55); /* q19 完成 → 解锁键置位 → 点亮仪式 → rite 白闪起 */
  assert.strictEqual(A.ADV.quest.counts.unlockedSnow, 1, '解锁键置位(q19.unlock=snow)');
  assert.ok(globalThis.document.getElementById('portalVeil').classList.contains('edge'),
      'rite 白闪变体 class 已挂(与 edge 同款暖白渐变)');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* 白闪满格: 同图重建 */
  assert.strictEqual(cell(mCol[0], mCol[1], mCol[2]), 0, '白闪后山体正面格变空气(屏障让开=建场读键)');
  assert.strictEqual(AdventureCore.advEdgeProtectedAt(mCol[0], mCol[1], mCol[2]), false,
      '同格保护解除(逐向门控换源单一开放判据)');
  assert.ok(spoken.some((s) => String(s).indexOf('通往白雪雪原的路打开啦') >= 0),
      '边缘播报出现(方向词指路, 不引用门阵 R9)');
  assert.strictEqual(A.advNetherState().map, 'home', '同图重建不切图');
  assert.strictEqual(A.ADV.quest.counts.visit_snow, undefined, 'rite 不记账(到达型键留给真到达)');
  assert.ok(!globalThis.document.getElementById('portalVeil').classList.contains('edge'), '白闪退场 class 摘除');
  /* —— B: 远征图完成点亮 → 只播报不白闪; 切回 home 建场读键延迟生效 —— */
  mem.clear();
  freshInit();
  A.advSetMap('desert');
  A.ADV.quest.step = 19;
  A.ADV.quest.counts.chest_temple = 1;
  spoken.length = 0;
  AdventureMode.update(0.55); /* 在沙漠图完成 q19 */
  assert.strictEqual(A.advNetherState().map, 'desert', '远征图完成点亮: 地图不切');
  assert.ok(spoken.some((s) => String(s).indexOf('回到家里就能看到') >= 0),
      '播报含「回家就能看到」语义(建场读键延迟生效)');
  assert.ok(!globalThis.document.getElementById('portalVeil').classList.contains('edge'),
      '不白闪(rite 只在 home 图触发)');
  A.advSetMap('home', A.ADV.spawn); /* 切回 home: 装场读键 */
  assert.strictEqual(cell(80, topY(80, 10) + 1, 10), 0,
      '切回 home 后北山体不存在(新建场读解锁键, x80 中段山体列抽查)');
  AdventureMode.cleanup();
});

/* ============ 〔世界边界·T11〕过渡带主题夜怪铺法(world-edge-tickets T11) ============ */

test('T11 主题换怪铺法: 北带铺流浪者 · 南带铺尸壳 · 西带铺沼骸(环带节拍/CAP/家锚路径不变)', () => {
  const run = (x, z, want, label) => {
    mem.clear();
    freshInit();
    listResult = []; /* 怪物存量 0 → 配额 = CAP − 0(D5 同款口径) */
    globalThis.dayTime = 18000; /* 午夜 */
    globalThis.pos.x = x; globalThis.pos.z = z; /* 落点进带(主题判据读玩家位) */
    const before = mobsState.spawned.length; /* init 的巢穴+牧场存量(不进配额口径) */
    for (let i = 0; i < 220; i++) AdventureMode.update(0.1); /* 22s > 10 拍: 带内掷环必有界内过光拍(T-TEST-T11 姊妹加固: 110→220 帧) */
    const night = mobsState.spawned.slice(before).filter((m) => m.__nightMob && !m.__erupt);
    assert.ok(night.length >= 1, label + ': 到拍至少出一只(测试世界光场全 0=暗)');
    for (const m of night) {
      assert.strictEqual(m.type, want, label + ': 铺出主题怪 ' + m.type);
      const d = Math.hypot(m.pos.x - x, m.pos.z - z);
      assert.ok(d >= ADV_NIGHT.RING_LO - 1 && d <= ADV_NIGHT.RING_HI + 1,
          label + ': 环带落位不变(只换怪不换铺法): ' + d.toFixed(1));
      assert.ok(m.__nightHome && m.__nightHome.x === m.pos.x && m.__nightHome.z === m.pos.z,
          label + ': 家锚=出生环点(既有机制复用)');
    }
  };
  run(80, 20, 'stray', '北带 (80,20)');
  run(80, 140, 'husk', '南带 (80,140)');
  run(20, 80, 'bogged', '西带 (20,80)');
});

test('T11 同池回落: 腹地铺 home 同池 · 远征图行池不被带矩形串装(地图行门控)', () => {
  /* 腹地(带外 home 区): home 同池逐位现状 */
  mem.clear();
  freshInit();
  listResult = [];
  globalThis.dayTime = 18000;
  globalThis.pos.x = 96; globalThis.pos.z = 96; /* 腹地锚出家环(D0 d≈38: T-FOR-03 门语义
     家环内夜怪封顶 0, 门 armed 后环内锚零出怪), 出怪/同池断言本体不动 */
  const before = mobsState.spawned.length;
  for (let i = 0; i < 220; i++) AdventureMode.update(0.1); /* T-TEST-T11 姊妹加固: 110→220 帧(22s≈11 掷), 腹地同机制同型断言同票同法消间歇红 */
  const night = mobsState.spawned.slice(before).filter((m) => m.__nightMob && !m.__erupt);
  assert.ok(night.length >= 1, '腹地到拍至少出一只');
  for (const m of night) {
    assert.ok(ADV_NIGHT.POOL.some((p) => p[0] === m.type), '腹地 home 同池种: ' + m.type);
  }
  /* 远征图门控: 沙漠图玩家坐标撞 home 北带矩形, 铺的仍是本图行池(防串装) */
  mem.clear();
  freshInit();
  listResult = [];
  const drow = ADV_MAPS.find((r) => r.id === 'desert');
  A.advSetMap('desert', advMapArrive(drow));
  globalThis.dayTime = 18000;
  globalThis.pos.x = 80; globalThis.pos.z = 10; /* 坐标撞 home 北带矩形 */
  const before2 = mobsState.spawned.length;
  for (let i = 0; i < 220; i++) AdventureMode.update(0.1); /* T-TEST-T11 消间歇红: 110→220 帧, 掷环光门全废概率可忽略; 断言零放松 */
  const dNight = mobsState.spawned.slice(before2).filter((m) => m.__nightMob && !m.__erupt);
  assert.ok(dNight.length >= 1, '沙漠图到拍至少出一只');
  for (const m of dNight) {
    assert.ok(drow.nightPool.some((p) => p[0] === m.type), '沙漠图行池种(不串北带主题): ' + m.type);
    assert.notStrictEqual(m.type, 'stray', '无北带流浪者串装(行池门控)');
  }
  A.advSetMap('home', A.ADV.spawn); /* 切回 home: 行视图复位, 不串扰后续测试 */
});


/* ============ T-SEAM-02 去程: east 带式触发线+恒开放+到达面扩展+门口开间(壳行为链) ============ */

test('T-SEAM-02 去程进镇端到端: 主径踩线带内恒开放白闪 → advSetDim 落 spawn 锚(79,25,112) · 播报/toast · 任务链不挂 town', () => {
  mem.clear();
  freshInit();
  const stepBefore = A.ADV.quest.step;
  /* 主径踩线: 门口开间带内(x≥157 且 z∈[74,75], 主径轴线) */
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60); /* 首帧: 越线瞬间 advVeilFire(kind edge, 无站桩) */
  assert.strictEqual(A.advNetherState().map, 'home', '发令帧: 白闪未满格不切图不切界');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s: 满格瞬间到达 */
  assert.strictEqual(A.advNetherState().dim, 'town', '白闪满格 → advSetDim 进 town 维度(town 不在 ADV_MAPS, 到达分流守卫前置不得吞)');
  assert.strictEqual(A.advNetherState().map, 'home', '维度期间 advMap 冻结 home(切界不动图账)');
  assert.strictEqual(globalThis.pos.x, 79, '落 spawn 锚 x=79(TOWN_MAP.anchors 派生)');
  assert.strictEqual(globalThis.pos.y, 25, '落 spawn 锚 y=25(groundY+1 站立面)');
  assert.strictEqual(globalThis.pos.z, 112, '落 spawn 锚 z=112(南主路上)');
  assert.ok(spoken.some((s) => String(s).indexOf('到小镇啦') >= 0), '到达播报「到小镇啦！」(分支内定值)');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('到小镇啦') >= 0), '到达 toast 🏘️ 到小镇啦');
  assert.strictEqual(A.ADV.quest.step, stepBefore, '任务链不挂 town(引导链 v2 十五步不动)');
  AdventureMode.cleanup();
});

test('T-SEAM-02 east 触发带外壳: 偏离主径的栅栏段不触发 · 翻越彩蛋落点(z 出带)不触发落隔离带照旧', () => {
  mem.clear();
  freshInit();
  /* 偏离主径: 贴栅栏 z100(带外) */
  globalThis.pos.x = 156.8; globalThis.pos.y = 25; globalThis.pos.z = 100.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'overworld', '栅栏段带外不触发(带式判据)');
  /* 翻越彩蛋落点: 隔离带 x158~159 且 z 出带(开间外翻越不触发, 与入口天然分流) */
  globalThis.pos.x = 158.5; globalThis.pos.z = 73.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'overworld', '彩蛋落点 (158,73) z 出带不触发');
  globalThis.pos.z = 100.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'overworld', '彩蛋落点 (158,100) 带外不触发');
  AdventureMode.cleanup();
});

test('T-SEAM-02 栅栏保护拒绝话术改稿: east 命中保护判据 → 视觉 spec B.4 定稿(指路收尾, 退役「还没盖好」)', () => {
  mem.clear();
  freshInit();
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  const east = A.advMineHardText(5, 157, topY(157, 81) + 1, 81); /* 远段桩基面(开间外) */
  assert.strictEqual(east, '栅栏和牌子不能拆哦～从小路走过去就是小镇啦！',
      'east 拒绝话术=B.4 定稿逐字(保护理由换成指路, 零否定收尾)');
  assert.ok(east.indexOf('还没盖好') < 0, '旧稿「小镇还没盖好呢」退役(与恒开放矛盾)');
  AdventureMode.cleanup();
});


/* ============ T-SEAM-03 回程: 镇侧带式触发线+east 来向锚(双向边缘白闪收口, 壳行为链) ============ */

test('T-SEAM-03 回程端到端: 镇内南缘越线(z≥132)白闪回 home → 落 east 锚(约 154.5,75)面朝西' +
    ' · 维度回 overworld 昼夜照转 · 播报「回到家啦！」· 白闪整链同款 · 落点不落触发线口袋 · 双向再入镇', () => {
  mem.clear();
  freshInit();
  /* 去程(T-SEAM-02 已清链路, 复用为回程的前提段): 主径踩线白闪进镇 */
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60); /* 越线瞬间发令(无站桩) */
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s 满格到达 */
  assert.strictEqual(A.advNetherState().dim, 'town', '进镇(town 维度在场方可回程)');
  assert.strictEqual(globalThis.dayCycleOn, true, '镇内昼夜解冻(dayCycle:true 随世界钟昼夜, ADR-0017 决策 1)');
  /* 回程发令: 南向镇口带式 z≥132(核心区南界 z127 外 5 格缓冲, §6.3.5);
     发令帧维态实证=「直喂 advMap 会落南锚」反例的现场 */
  globalThis.pos.z = 132.5; /* 任意 x: 站主路 x79 */
  AdventureMode.update(1 / 60); /* 越线瞬间发令 */
  assert.strictEqual(A.advNetherState().dim, 'town', '回程发令帧: 白闪未满格仍在镇');
  assert.ok(A.advNetherState().portalCd > 0, '发令即进 0.8s 冷却(盖过转场窗防连触, 去程同款)');
  assert.strictEqual(A.advNetherState().map, 'home',
      '维态实证: 维度期间 advMap 冻结 home——来向若直喂 advMap, advHomeArriveGate(\'home\') 反查落空兜底南锚(红测试反例锁)');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s 满格到达 */
  assert.strictEqual(A.advNetherState().dim, 'overworld', '回 home: 维度回 overworld');
  assert.strictEqual(A.advNetherState().map, 'home', '图账 home');
  assert.strictEqual(globalThis.dayCycleOn, true, '回 home 主世界昼夜照转(镇内时间随世界钟, 回程端点既有链自动复位零残留)');
  assert.ok(calls.some((x) => x[0] === 'applyDaylight'), 'applyDaylight 恢复当下天色(昼夜照转)');
  /* 落点=east 锚门口内侧(§6.3.5 约 (154.5,75)), 绝不落南锚(56.5,126) */
  const ax = globalThis.pos.x; const az = globalThis.pos.z;
  assert.ok(ax >= 154 && ax <= 155, '落 east 锚窗 x∈[154,155]: ' + ax);
  assert.ok(az >= 74.5 && az <= 75.5, '落 east 锚窗 z∈[74.5,75.5]: ' + az);
  assert.ok(ax > 100 && az < 130, '绝不落南锚(南锚 x=56.5/z=126): ' + ax + ',' + az);
  assert.strictEqual(globalThis.pos.y, 25, '落基准地表站立面');
  assert.strictEqual(globalThis.yaw, Math.PI * 1.5, '面朝西(yaw 3π/2)——回程验收锚唯此');
  assert.ok(spoken.some((s) => String(s).indexOf('回到家啦') >= 0),
      '到达播报「回到家啦！」(to=\'home\' 现成句沿用, 零新增)');
  assert.ok(calls.some((x) => x[0] === 'toast' && String(x[1]).indexOf('回到家啦') >= 0),
      '到达 toast 🏡 回到家啦(现成句)');
  assert.ok(calls.some((x) => x[0] === 'sfx' && x[1] === 'portal_travel'),
      '白闪整链复用: portal_travel 音(满格第二段, kind=\'edge\' 现成参数)');
  /* 落点不落触发线口袋: 站锚不动跨过冷却窗, 零二次传送 */
  for (let i = 0; i < 50; i++) AdventureMode.update(1 / 60); /* >0.8s 冷却走完 */
  assert.strictEqual(A.advNetherState().map, 'home', '站锚零二次传送(锚位不落触发线口袋)');
  /* 双向收口(§6.3.5 理由①语言对称): 从锚沿主路向东再踩去程线 → 白闪回镇 */
  globalThis.pos.x = 157.2; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60); /* 去程发令 */
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'town', '双向收口: 家门口踩线白闪回镇');
  assert.strictEqual(globalThis.pos.x, 79, '回镇落 spawn 锚(去程语义不变, T-SEAM-02 锚同值)');
  AdventureMode.cleanup();
});

/* ============ T-TEST-T14 镇天缝覆盖钉(ADR-0017 决策 1 四步切界序, test-only 覆盖钉债票) ============ */

test('T-TEST-T14 钉1 改道钉: 进镇分支 setSkyBase 改道调用, 实参=行色端点(advEdgeRgb 同源 [r,g,b] 0..1)', () => {
  mem.clear();
  freshInit();
  /* 缝注入(先例: T7 转正 P5 装→断言→delete 防渗漏; null 安全照本文件 :4274 展开式 + T7 :4551 mock 先例, nether 测试件已退役):
     装具缺省无 setSkyBase, advSetDim 进镇分支 typeof 守卫静默跳过=行色改道在全量门
     零直接断言(本票缝隙成因); 同缝另有 advMapRowCleanup 退场复位 setSkyBase(null)
     (cleanup 链 :2109, 窗外), mock 须 null 安全防渗漏炸。实参断言直锚行色端点数值
     +同源换算双证, 非零参弱化(T-TEST-T14 票面 §3 钉1) */
  const skyBaseCalls = [];
  globalThis.setSkyBase = (c) => skyBaseCalls.push(c ? [c[0], c[1], c[2]] : null);
  try {
    const before = skyBaseCalls.length;
    A.advSetDim('town'); /* 切界唯一入口直达(先例: T-SEAM-03 回程触发线逐点) */
    const win = skyBaseCalls.slice(before); /* 分支执行窗切片(与钉2 同构窗口哲学) */
    assert.strictEqual(A.advNetherState().dim, 'town', '前提: 直达镇维度(dayCycle:true 分支执行前提)');
    assert.strictEqual(win.length, 1, '进镇分支执行窗内 setSkyBase 改道恰一次(行色必走天基色缝)');
    assert.deepStrictEqual(win[0], AdventureCore.advEdgeRgb(0xa8cbe0),
        '改道实参=行色端点(town 行 sky.color 午后暖阳, advEdgeRgb 同源 [r,g,b] 0..1 对照)');
    assert.deepStrictEqual(win[0], [168 / 255, 203 / 255, 224 / 255],
        '端点数值直断(独立锚 0xa8cbe0=[168,203,224]/255; 直写会被 applyDaylight 每 50 tick 覆写回主世界端点)');
  } finally {
    AdventureMode.cleanup(); /* 复位 mode 内部态(dayCycleOn 等) */
    delete globalThis.setSkyBase; /* 防渗漏(先例同款) */
  }
});

test('T-TEST-T14 钉2 首拍钉: 进镇分支执行窗内 applyDaylight 恰一次(首拍, 与主循环每帧拍捕获窗区分)', () => {
  mem.clear();
  freshInit();
  /* 捕获窗=本次 advSetDim('town') 同步执行窗: 窗前后对 calls 内 applyDaylight 记账
     快照差分(:4875 .some() 存在断言在此升格为窗口内恰一次计数); freshInit→init 的
     切图首拍记账落在窗前快照不入窗; 装具无 main.js 主循环, 窗后零帧=每帧拍零混入。
     setSkyBase 缺席时 typeof 守卫只跳过改道, 不触首拍链(advApplySky/dayCycleOn/applyDaylight) */
  const daylightCount = () => calls.filter((x) => x[0] === 'applyDaylight').length;
  const before = daylightCount();
  A.advSetDim('town'); /* 切界唯一入口直达(先例: T-SEAM-03 回程触发线逐点) */
  const after = daylightCount();
  assert.strictEqual(A.advNetherState().dim, 'town', '前提: 直达镇维度(dayCycle:true 分支执行前提)');
  assert.strictEqual(after - before, 1,
      '分支执行窗内 applyDaylight 恰一次(首拍=ADR-0017 决策 1「分支内补昼夜首拍」, 消解天体/云/uDim 冻结遗留态)');
  assert.strictEqual(globalThis.dayCycleOn, true,
      '首拍挂在分支内非主循环(dayCycleOn 同闸开, 时间推进+场景驱动同源)');
  AdventureMode.cleanup();
});

test('T-SEAM-03 回程触发线 z 逐点: z=131 不触发/z=132 触发(任意 x 带式) · 南彩蛋带整段(z94~127)零误触(抽 z=100/127)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town'); /* 切界唯一入口直达(去程链路已由 T-SEAM-02 专测覆盖) */
  assert.strictEqual(A.advNetherState().dim, 'town', '直达镇维度');
  /* 不触发面: z=131(线内一格, floor 判据同源) · 南彩蛋带抽点 z=100/127
     (整段 z94~127 在触发线北, §6.3.5 零误触面) */
  for (const [px, pz] of [[79, 131.5], [79, 100.5], [79, 127.5], [30, 127.5]]) {
    globalThis.pos.x = px; globalThis.pos.y = 25; globalThis.pos.z = pz;
    for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
    assert.strictEqual(A.advNetherState().dim, 'town',
        'z=' + pz + ' 不触发(缓冲内一格/南彩蛋带零误触)');
  }
  /* 触发面: z=132 任意 x(轴向带式判据无 x 依赖, 抽主路 x79 与镇西 x30) */
  for (const px of [79, 30]) {
    globalThis.pos.x = px; globalThis.pos.y = 25; globalThis.pos.z = 132.5;
    AdventureMode.update(1 / 60); /* 越线瞬间发令 */
    assert.strictEqual(A.advNetherState().dim, 'town', 'z=132 x=' + px + ' 发令帧仍在镇');
    assert.ok(A.advNetherState().portalCd > 0, 'z=132 x=' + px + ' 发令进冷却(确系回程发令)');
    for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
    assert.strictEqual(A.advNetherState().dim, 'overworld', 'z=132 x=' + px + ' 白闪回 home');
    assert.ok(globalThis.pos.x >= 154 && globalThis.pos.x <= 155 &&
        globalThis.pos.z >= 74.5 && globalThis.pos.z <= 75.5,
    'x=' + px + ' 任意 x 同落 east 锚窗(带式判据)');
    A.advSetDim('town'); /* 归位镇维度继续下一点(切界唯一入口无冷却门) */
    for (let i = 0; i < 50; i++) AdventureMode.update(1 / 60); /* 回程冷却走空 */
  }
  AdventureMode.cleanup();
});

test('T-SEAM-03 回程早退链(镇侧同款纪律): 睡觉转场中不触发 · 解除后照常发令(冷却/白闪中两闸已在端到端发令帧断言)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  for (let i = 0; i < 50; i++) AdventureMode.update(1 / 60); /* 冷却窗走空 */
  globalThis.pos.x = 79; globalThis.pos.y = 25; globalThis.pos.z = 132.5;
  A.advSleep.on = true; /* 睡觉转场中(早退链第三闸, advEdgeTick 同款纪律) */
  A.advSleep.t = 0;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'town', '睡觉中不触发');
  A.advSleep.on = false; A.advSleep.t = 0; /* 中断复位(昼夜 D6 同款口径) */
  AdventureMode.update(1 / 60); /* 解除即照常 */
  assert.ok(A.advNetherState().portalCd > 0, '解除后越线发令(冷却置位)');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'overworld', '白闪回 home 照常');
  AdventureMode.cleanup();
});

test('T-SEAM-03 缓冲常量在位+判据注释回引 §6.3.5(防误触参数可微调, 判据形状不变)', () => {
  /* 票面①: 缓冲 5 格=防误触参数可微调、判据形状不变(建议常量提取+注释
     回引 §6.3.5, 不抄第二份几何)——壳层 town 维度分支的线值常量在位守门 */
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const m = src.match(/const\s+(ADV_TOWN_RETURN\w*)\s*=\s*132\b/);
  assert.ok(m, '镇侧回程触发线常量在位(const ADV_TOWN_RETURN* = 132, 壳层 town 维度分支)');
  const at = src.indexOf(m[0]);
  const ctx = src.slice(Math.max(0, at - 400), at + m[0].length + 200);
  assert.ok(ctx.indexOf('6.3.5') >= 0, '常量注释回引 town-map-design §6.3.5(不抄第二份几何)');
});

test('TIDEA-17 缓冲带回程预告(城镇翻新 U-06): 线南 6 格一次性「再往前就回家啦!」·线边徘徊零重刷(迟滞 12 格重臂)·预告不改变触发线语义(z132 照常发令, ADR-0011 决策 4)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town'); /* 切界唯一入口直达(预告臂随进镇置位, advSetDim) */
  for (let i = 0; i < 50; i++) AdventureMode.update(1 / 60); /* 冷却窗走空 */
  const hintToasts = () => calls.filter((x) => x[0] === 'toast' &&
      String(x[1]).indexOf('再往前') >= 0).length;
  /* 缓冲带内(线南 6 格窗: z≥126): 一次性预告 */
  globalThis.pos.x = 79; globalThis.pos.y = 25; globalThis.pos.z = 131.5;
  AdventureMode.update(1 / 60);
  assert.strictEqual(hintToasts(), 1, '进缓冲带恰一次预告(邀请句, 不碰 home 侧话术)');
  /* 线边徘徊(126~131 间抖动): armed 已撤且未退到重臂线→零重刷 */
  globalThis.pos.z = 127.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  globalThis.pos.z = 130.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(hintToasts(), 1, '线边徘徊零重刷(迟滞防抖不刷屏)');
  /* 退到线南 12 格(z≤120)→迟滞重臂; 再进带→恰再加一次 */
  globalThis.pos.z = 110.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(hintToasts(), 1, '重臂退距内零预告');
  globalThis.pos.z = 131.5;
  for (let i = 0; i < 5; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(hintToasts(), 2, '退距重臂后再进带→恰再加一次');
  /* 预告不改变触发线: z=132 越线照常发令(白闪链路一格不动) */
  globalThis.pos.z = 132.5;
  AdventureMode.update(1 / 60);
  assert.ok(A.advNetherState().portalCd > 0, '越线照常发令(触发线语义零变化)');
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'overworld', '白闪回 home(回程链路不变)');
  AdventureMode.cleanup();
});

/* TIDEA-15 到达时刻卡装配测随卡移除撤除(PO 返工 2026-11-15: 时刻卡=进镇
   提醒之一被点名「不要」, 函数+装配调用+css 块全清回到 9bca4ac 之前形态;
   到达播报链保留面=advSpeak+advToast+C 项裁决 toast 在册, 行为面仍由
   T-SEAM-02/03 到达链 e2e 承担) */

test('T-SEAM-03 east 锚所落格可站立(建场探针, 三向现锚同款): 落点脚箱覆盖格 y24 实垫 y25/26 净空', () => {
  mem.clear();
  freshInit(); /* 建场 home 真实世界(建场探针跑真世界, 非表数据自证) */
  const g = advHomeArriveGate('town'); /* 全局名(maps-core 已铺 Node 全局) */
  const a = advMapArriveAt(g);
  assert.ok(a.x >= 154 && a.x <= 155 && a.z >= 74.5 && a.z <= 75.5,
      '探针目标=east 锚落点(非南锚兜底): ' + a.x + ',' + a.z);
  /* 落点脚箱覆盖格探针: 窗=PLAYER 现值(hx/hz 引 js/config.js 的 PLAYER 表,
     world-tuning 补丁改引表: 玩家对齐后半宽 0.3, 旧字面量 ±0.2 比真实足印窄)→
     覆盖格 {floor(x−hx)}×{floor(z−hz)} .. {floor(x+hx)}×{floor(z+hz)} */
  const xs = [...new Set([Math.floor(a.x - PLAYER.hx), Math.floor(a.x + PLAYER.hx)])];
  const zs = [...new Set([Math.floor(a.z - PLAYER.hz), Math.floor(a.z + PLAYER.hz)])];
  for (const bx of xs) {
    for (const bz of zs) {
      const top = getBlock(bx, 24, bz);
      assert.ok(top !== 0 && BLOCKS[top] && BLOCKS[top].solid !== false,
          '(' + bx + ',' + bz + ') y24 实垫可站立: id=' + top);
      assert.strictEqual(getBlock(bx, 25, bz), 0, '(' + bx + ',' + bz + ') y25 脚格净空');
      assert.strictEqual(getBlock(bx, 26, bz), 0, '(' + bx + ',' + bz + ') y26 头格净空');
    }
  }
  AdventureMode.cleanup();
});


/* ============ T-SEAM-04 镇内交互机宿主挂载(adventure 壳 town 分支, ADR-0011 决策 6a) ============
   观测缝契约(本票新增, advNetherState 先例同款形状): A.advTownState() →
   {targets: advTownTargets}——壳层镇内交互机只读快照(targets=机器引用,
   可调 focus/found/reset/snapshot 四方法 + 引用比较验换代)。建机函数
   advTownInteractBoot(模式壳 townInteractBoot 先例形状+adv 前缀), 弃机
   行为面由用例锁(内联或函数由实现定, 源文本不重复锚弃机名)。
   T-NPC-10 扩形: 快照增 puppets 键(进镇摆放 14 实体的只读标量快照数组
   {id, look, x, y, z, yaw}, 离镇清场回空)——挂载覆盖与摆放行为守于
   test/boot.test.js T-NPC-10 两测, 本节聚焦交互机。 */

test('T-SEAM-04 进镇建机(直达): advSetDim(\'town\') 专属步建机 — 壳层机器在位 · 注册快照二十条全 active · ' +
    'focus/found/reset/snapshot 接口面完整(对齐 T-MAP-04 core 行为)', () => {
  mem.clear();
  freshInit();
  assert.ok(!A.advTownState().targets, '未进镇无机器(壳层运行态初始化为空)');
  A.advSetDim('town'); /* 切界唯一入口直达(去程链路已由 T-SEAM-02 专测覆盖) */
  assert.strictEqual(A.advNetherState().dim, 'town', '直达镇维度');
  const t = A.advTownState().targets;
  assert.ok(t, '进镇即建机: 壳层机器在位(advSetDim(\'town\') 专属步, den 专属步 advDenSeed 同位先例)');
  const snap = t.snapshot();
  const ids = Object.keys(snap.states);
  assert.strictEqual(ids.length, 20, '交互注册快照二十条(TOWN_INTERACTS: 9 既有+11 npc 条目, T-NPC-10 入册, 坐标单源锚点)');
  for (const id of ids) {
    assert.strictEqual(snap.states[id], 'active', '初始全 active(' + id + ')');
  }
  assert.strictEqual(snap.focusId, null, '初始无主目标');
  for (const k of ['focus', 'found', 'reset', 'snapshot']) {
    assert.strictEqual(typeof t[k], 'function', '接口面.' + k + ' 在位(T-UI 消费面就绪)');
  }
  /* core 行为对齐: focus 迁移+found 单向 active→done(emit 缺省空实现旁路不炸) */
  const f = t.focus('bell-tower');
  assert.ok(f.changed, 'focus 迁移成功(core 同款)');
  assert.strictEqual(t.snapshot().focusId, 'bell-tower', '主目标在位');
  const fd = t.found('task:tour-plaza');
  assert.ok(fd.changed, 'found 迁移成功(core 同款)');
  assert.strictEqual(t.snapshot().states['task:tour-plaza'], 'done', '轻任务达成态在位');
  A.advSetDim('overworld'); /* 离镇退场(弃机详测见专条) */
  AdventureMode.cleanup();
});

test('T-SEAM-04 进镇建机(端到端): 主径踩线白闪进镇后机器在位(T-SEAM-02 链路零扰动 · emit 空实现旁路 events 面照常)', () => {
  mem.clear();
  freshInit();
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60); /* 越线瞬间发令(无站桩) */
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s 满格到达 */
  assert.strictEqual(A.advNetherState().dim, 'town', '白闪满格进镇(T-SEAM-02 链路照旧)');
  const t = A.advTownState().targets;
  assert.ok(t, '端到端进镇机器在位(到达分流 advSetDim(\'town\') 同一专属步)');
  assert.strictEqual(Object.keys(t.snapshot().states).length, 20, '注册快照二十条(9 既有+11 npc, T-NPC-10)');
  const r = t.focus('windmill');
  assert.ok(r.changed && Array.isArray(r.events), 'events 面照常可得(emit 缺省空实现旁路, T-UI 票只换 emit 不改机器)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-SEAM-04 离镇弃机+再进新机不串轮: found/focus 状态离镇即清 — 两轮进镇状态隔离(第一轮 done/focus 不泄漏第二轮) · 机器引用换代 · 回程白闪路径同链弃机', () => {
  mem.clear();
  freshInit();
  /* 第一轮进镇: 交互状态留痕 */
  A.advSetDim('town');
  const t1 = A.advTownState().targets;
  assert.ok(t1, '第一轮进镇建机');
  t1.found('task:tour-plaza');
  t1.found('task:find-bread');
  t1.focus('bell-tower');
  assert.strictEqual(t1.snapshot().states['task:tour-plaza'], 'done', '第一轮状态留痕(前置)');
  assert.strictEqual(t1.snapshot().focusId, 'bell-tower', '第一轮主目标留痕(前置)');
  A.advSetDim('overworld'); /* 离镇(advSetDim 离开 town) */
  assert.ok(!A.advTownState().targets, '离镇弃机: 状态清空(下次进场新机不串轮的弃机半边)');
  /* 第二轮进镇: 新机, 第一轮状态零泄漏 */
  A.advSetDim('town');
  const t2 = A.advTownState().targets;
  assert.ok(t2, '第二轮进镇建机');
  assert.notStrictEqual(t2, t1, '新机引用换代(每次进场新机, 不复用旧机)');
  for (const [id, st] of Object.entries(t2.snapshot().states)) {
    assert.strictEqual(st, 'active', '第二轮全 active(第一轮 done 不泄漏: ' + id + ')');
  }
  assert.strictEqual(t2.snapshot().focusId, null, '第二轮无主目标(第一轮 focus 不泄漏)');
  /* 回程白闪路径(维度→overworld 到达, T-SEAM-03 链)同链弃机 */
  globalThis.pos.x = 79; globalThis.pos.y = 25; globalThis.pos.z = 132.5;
  AdventureMode.update(1 / 60); /* 回程发令(镇侧带式 z≥132) */
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* 满格到达 */
  assert.strictEqual(A.advNetherState().dim, 'overworld', '回程白闪出镇');
  assert.ok(!A.advTownState().targets, '回程到达(维度→overworld)同链弃机');
  A.advSetDim('town');
  const t3 = A.advTownState().targets;
  assert.ok(t3 && t3 !== t2, '回程路径后再进亦新机');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-SEAM-04 镇内幂等: 重复 advSetDim(\'town\') 不重置机器(dim===advDim 首行守卫 · 建机只在进镇沿, 非每帧非每调用)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  assert.ok(t, '进镇建机(前置)');
  t.found('task:tour-plaza');
  A.advSetDim('town'); /* 镇内重复调用(dim===advDim 首行幂等守卫) */
  const t2 = A.advTownState().targets;
  assert.strictEqual(t2, t, '重复进镇调用不重建不重置(同一机器引用)');
  assert.strictEqual(t2.snapshot().states['task:tour-plaza'], 'done', '状态存活(镇内状态不被重复进镇洗掉)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-SEAM-04 den 先例形状对齐: 建机调用挂在 advSetDim 切界缝(town 专属步, den 专属步 advDenSeed 同位先例 · 非每帧)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const head = src.indexOf('function advSetDim(');
  const next = src.indexOf('function advSetMap(', head);
  assert.ok(head >= 0 && next > head, 'advSetDim 函数体可定位');
  const body = src.slice(head, next);
  assert.ok(body.indexOf('advTownInteractBoot') >= 0,
      '建机调用在 advSetDim 函数体内(town 专属步; 弃机行为面已由不串轮用例锁死, 源文本不重复锚弃机名)');
});

test('T-SEAM-04 core 零改动守门: 壳层只消费 mkTownTargets 工厂 — 机器逻辑五件面零复制于 adventure.js' +
    '(「T-UI 票只换 emit 不改机器」契约, diff 零 hunk 由 commit 证据承担)', () => {
  const advSrc = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const coreSrc = fs.readFileSync(path.join(ROOT, 'js', 'town-interact-core.js'), 'utf8');
  assert.ok(advSrc.indexOf('mkTownTargets(') >= 0, '壳层消费 mkTownTargets 工厂(只消费不复制)');
  for (const [frag, what] of [
    ['function mkTownTargets', '工厂本体'],
    ['function townInteractRegistry', '注册派生'],
    ['function townTargetOf', '目标形状'],
    ['const TOWN_INTERACTS', '注册清单'],
    ['const TOWN_UI_EVENTS', '事件名表'],
  ]) {
    assert.ok(coreSrc.indexOf(frag) >= 0, what + ' 在 core(基线在位)');
    assert.ok(advSrc.indexOf(frag) < 0, what + ' 零复制于壳层(adventure.js 只消费不定义)');
  }
  const coreTestSrc = fs.readFileSync(path.join(ROOT, 'test', 'town-interact-core.test.js'), 'utf8');
  assert.ok(coreTestSrc.indexOf('town-interact-core') >= 0,
      'core 同名单测指向不变(零改动基线)');
});

test('T-SEAM-04 登记回填: dimension-registry-design.md §5 不进表清单有 town 分支登记(票面授权的一句话新增, 设计权威新增条目非改写)', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs', 'dimension-registry-design.md'), 'utf8');
  const s5 = doc.indexOf('## 5. 「不进表」清单');
  const s6 = doc.indexOf('## 6. 新副本施工单');
  assert.ok(s5 >= 0 && s6 > s5, '§5 节可定位');
  const body = doc.slice(s5, s6);
  assert.ok(body.indexOf('town') >= 0,
      '§5 不进表清单有 town 分支登记(建机/弃机宿主挂壳层, ADR-0011 决策 6a 落地登记)');
});

/* ============ T-NPC-12 锚点动态化消费机(anchorOf 消费 + focus 重发节奏) ============
   观测缝契约(本票新增): A.advTownAnchorTick(legById, policy) → {changed, events}——
   装配层消费机, 裁决三(README §3.3)落事件流: 逐锚 anchorOf(id, legIndex) 取数,
   anchorChanged(prev, next) 谓词判到站跳变; 跳变且该 NPC 正被主目标 focus →
   重发恰一条同形状既有事件 TOWN_UI_EVENTS.targetFocus(payload {target: 六键
   townTarget}, anchor 携新值恰三键 {x,y,z}——face 不入协议载荷, registry 快照
   口径), 零协议增项; 默认策略「聚焦才发」(无焦点不刷事件), policy='always'
   「到站即发」参数化。legIndex 全注入(legById 参, 生产行为层未入恒缺省 0);
   prev 账本随建机建/随离镇清(离镇弃机步同链)。事件经返回值+emit 双面暴露
   (mkTownTargets 同款惯例, emit 走 townUiTargetEvent 守卫式旁路)。
   interactFocus 悬挂面: 现状零生产者零悬挂态(T-UI-03 域预留, town-ui
   targetEvent 对 town-ui/interact/* 静默忽略)——本票对账=主目标面实装,
   悬挂面扩展留 T-UI-03 落地时按同机器焦点判定点续接(票面施工记录在册)。 */

test('T-NPC-12 消费机挂点在位: 进镇后 advTownAnchorTick 可调(注入式验收缝, adv 挂点透出)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  assert.strictEqual(typeof A.advTownAnchorTick, 'function',
      '消费机挂点在位(T-NPC-12 红本体: advTownAnchorTick 未落实现)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 G01 聚焦重发恰一条(验收①): npc:g01 在主目标 focus 下 legIndex 0→1 → 恰一条 ' +
    'targetFocus(anchor=新航点快照恰三键, target 恰六键, state 携当前值)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  t.focus('npc:g01'); /* 主目标挂 G01(原生迁移, 与重发同事件名不同路径) */
  const r = A.advTownAnchorTick({'npc:g01': 1}); /* 注入到站: leg0(66,66,east)→leg1 */
  assert.strictEqual(typeof A.advTownAnchorTick, 'function', '消费机挂点在位(前置)');
  assert.ok(r.changed, '到站跳变记账(leg0→leg1 锚值实变)');
  assert.strictEqual(r.events.length, 1, '恰一条重发事件(验收①: 恰一条, 不刷屏)');
  const ev = r.events[0];
  assert.strictEqual(ev.name, TOWN_UI_EVENTS.targetFocus,
      '事件名=冻结表 targetFocus(重发既有事件, 零新事件名)');
  const target = ev.payload.target;
  assert.deepStrictEqual(Object.keys(target).sort(),
      ['anchor', 'iconKey', 'id', 'kind', 'label', 'state'],
      '重发 target 恰六键(townTargetOf 冻结形状, 零键集增项)');
  assert.strictEqual(target.id, 'npc:g01', 'target.id 对账');
  assert.strictEqual(target.kind, 'npc', 'target.kind 对账(npc 条目)');
  assert.strictEqual(target.iconKey, 'care', 'target.iconKey 对账(G01 关怀语义定稿)');
  assert.strictEqual(target.label, '铁守护·阿稳', 'target.label 对账(注册表定值)');
  assert.strictEqual(target.state, 'active', 'target.state 携当前值(初聚焦 active)');
  const leg1 = anchorOf('npc:g01', 1); /* G01 巡逻环 waypoints[1] */
  assert.deepStrictEqual(target.anchor, {x: leg1.x, y: leg1.y, z: leg1.z},
      'anchor 携新航点快照恰三键 {x,y,z}(92,24,66 站; face 不入协议载荷)');
  assert.deepStrictEqual(target.anchor, {x: 92, y: 24, z: 66},
      'anchor 字面对账 G01 leg1(独立于实现的期望字面值)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 无焦点零事件(验收①反面·默认「聚焦才发」): npc:g01 未被 focus 时到站跳变 → ' +
    '零事件(跳变照记账, changed=true)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  A.advTownState().targets.focus('bell-tower'); /* 主目标挂非 NPC(对照组: g01 无人挂) */
  const r = A.advTownAnchorTick({'npc:g01': 1});
  assert.ok(r.changed, '到站跳变照记账(账本与事件分账)');
  assert.strictEqual(r.events.length, 0, '零事件(默认策略聚焦才发, 无焦点不刷)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 c2 零重发翻钉(原「静态 13 键零重发」随日程扩形翻转): 白天账本域 leg0 注入 13 村民零重发(在岗幂等) · 离谱腿注入=真跳变重发恰一条(日程锚=真多航点锚)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  t.focus('npc:v01'); /* 聚焦一个日程 NPC: 账本域内注入零事件, 跳变重发恰一条 */
  /* 白天账本域注入: 日程机白天 dwell@工作位 leg0(装配建账同源 leg), 13 村民全 0 */
  const zero = {};
  for (const row of TOWN_NPC_ANCHORS) {
    if (row.npcId !== 'G01') zero[row.id] = 0;
  }
  const r0 = A.advTownAnchorTick(zero);
  assert.strictEqual(r0.changed, false,
      '13 村民账本域(leg0=工作位)注入零跳变(白天在岗幂等)');
  assert.strictEqual(r0.events.length, 0, '零重发(账本域内幂等, 验收②日程版)');
  /* 对照组: 离谱腿注入=真跳变——c2 后 13 村民是多航点日程锚,
     旧「任意 legIndex 恒返首航点零重发」死语废除(跳变照记账+聚焦重发) */
  const r2 = A.advTownAnchorTick({'npc:v01': 2});
  assert.strictEqual(r2.changed, true,
      '日程锚注入 leg2=真跳变(聚集位≠工作位账本——静态死语翻钉本体)');
  assert.strictEqual(r2.events.length, 1, '聚焦中的跳变重发恰一条(协议不变)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 重发稀疏幂等+账本写赢: 同腿重复 tick 零事件 · 到站再跳(leg1→leg2)再发恰一条', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  t.focus('npc:g01');
  const r1 = A.advTownAnchorTick({'npc:g01': 1});
  assert.strictEqual(r1.events.length, 1, '首次到站恰一条(前置)');
  const r2 = A.advTownAnchorTick({'npc:g01': 1});
  assert.strictEqual(r2.changed, false, '同腿重复 tick 零跳变(账本已写赢)');
  assert.strictEqual(r2.events.length, 0, '同锚不再发(稀疏: 重发频次≥航点步长时间)');
  const r3 = A.advTownAnchorTick({'npc:g01': 2});
  assert.strictEqual(r3.events.length, 1, '再跳到站(leg1→leg2)再发恰一条');
  const leg2 = anchorOf('npc:g01', 2);
  assert.deepStrictEqual(r3.events[0].payload.target.anchor, {x: leg2.x, y: leg2.y, z: leg2.z},
      '再发 anchor 携 leg2 新航点(92,24,92 站)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 重发零状态扰动(对账): 重发是同形状事件刷新非迁移 — 机器 focusId/states 零变', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  t.focus('npc:g01');
  A.advTownAnchorTick({'npc:g01': 1});
  const snap = t.snapshot();
  assert.strictEqual(snap.focusId, 'npc:g01', '重发不迁主目标(focusId 原位)');
  assert.strictEqual(snap.states['npc:g01'], 'active', '重发不迁状态(active 原位)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 策略参数化·到站即发(policy=always): 无焦点下到站跳变仍发恰一条 ' +
    '(对照默认策略同场景零事件, 票面 §3 参数化验收)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const r = A.advTownAnchorTick({'npc:g01': 1}, 'always');
  assert.strictEqual(r.events.length, 1, '到站即发策略生效(无焦点也发恰一条)');
  assert.strictEqual(r.events[0].name, TOWN_UI_EVENTS.targetFocus, '同冻结事件名(策略不改协议面)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 done 态重发携 done(完成态回看): found 后到站跳变重发 target.state=done 携新锚', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  t.focus('npc:g01');
  t.found('npc:g01'); /* 完成态: core focus 重复聚焦携 done 的同款回看语义 */
  const r = A.advTownAnchorTick({'npc:g01': 1});
  assert.strictEqual(r.events.length, 1, 'done 态重发照发(回看语义)');
  assert.strictEqual(r.events[0].payload.target.state, 'done', 'state 携当前 done 值');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 同形状既有事件+协议回归(验收③): 重发与原生 focus 事件键集同序 · ' +
    'TOWN_UI_EVENTS 四名表/townTargetOf 六键零改动(快照形状断言)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t = A.advTownState().targets;
  const r0 = t.focus('npc:g01'); /* 原生迁移事件=同形状基线 */
  assert.strictEqual(r0.events.length, 1, '原生 focus 恰一条(基线前置)');
  const e0 = r0.events[0];
  const r1 = A.advTownAnchorTick({'npc:g01': 1});
  const e1 = r1.events[0];
  assert.strictEqual(e1.name, e0.name, '重发事件名与原生同款(同形状既有事件)');
  assert.deepStrictEqual(Object.keys(e1.payload), Object.keys(e0.payload),
      'payload 键集同序(恰一键 {target}, 零增项)');
  assert.deepStrictEqual(Object.keys(e1.payload.target), Object.keys(e0.payload.target),
      'target 键集同序(恰六键, 零增项)');
  assert.deepStrictEqual(Object.keys(e1.payload.target.anchor).sort(), ['x', 'y', 'z'],
      '重发 anchor 恰三键(face 不入协议载荷, 与原生 e0 同构)');
  assert.deepStrictEqual(Object.keys(e0.payload.target.anchor).sort(), ['x', 'y', 'z'],
      '原生 anchor 亦恰三键(基线自证: 两面同构)');
  /* 协议回归快照: 冻结名表四事件与六键形状函数零改动(本票零协议增项的表主面) */
  assert.deepStrictEqual({...TOWN_UI_EVENTS}, {
    targetFocus: 'town-ui/target/focus', targetUpdate: 'town-ui/target/update',
    interactFocus: 'town-ui/interact/focus', interactBlur: 'town-ui/interact/blur'},
  'TOWN_UI_EVENTS 四事件名表快照零改动(冻结面)');
  const probe = townTargetOf(
      {id: 'npc:g01', kind: 'npc', iconKey: 'care', label: '铁守护·阿稳'},
      {anchor: {x: 1, y: 2, z: 3}, state: 'active'});
  assert.deepStrictEqual(Object.keys(probe).sort(),
      ['anchor', 'iconKey', 'id', 'kind', 'label', 'state'],
      'townTargetOf 六键形状零改动(冻结面)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 账本生命周期: 离镇清账·再进重置(首跳再发不串轮) — prev 账本随建机建/随弃机清', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const t1 = A.advTownState().targets;
  t1.focus('npc:g01');
  const r1 = A.advTownAnchorTick({'npc:g01': 1});
  assert.strictEqual(r1.events.length, 1, '第一轮到站重发(前置)');
  A.advSetDim('overworld'); /* 离镇: 机器与 prev 账本同链清 */
  A.advSetDim('town');
  const t2 = A.advTownState().targets;
  assert.notStrictEqual(t2, t1, '第二轮新机(机器换代前置, T-SEAM-04 既有面)');
  t2.focus('npc:g01');
  const r2 = A.advTownAnchorTick({'npc:g01': 1}); /* 同腿再注入: 新账本视作首跳 */
  assert.strictEqual(r2.events.length, 1,
      '再进首跳再发(账本重置, 第一轮 leg1 不泄漏——不串轮)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-12 非镇维度旁路: overworld 下 tick 直调零炸零事件(行身份维度门, 零 town 字面判据)', () => {
  mem.clear();
  freshInit();
  const r = A.advTownAnchorTick({'npc:g01': 1});
  assert.deepStrictEqual(r, {changed: false, events: []},
      '非镇维度旁路零炸(维度门+账本未建双守卫)');
  AdventureMode.cleanup();
});

test('T-NPC-12/13 update 逐帧接线(源文本守门): 消费机挂 AdventureMode.update 段内且 ' +
    '生产路径带 legById 实参供数(推进者上链, 票面断点注记② 修订原「恒缺省 leg0」钉) — ' +
    '镜像 T-SEAM-04 den 先例形状对齐的源文本断言', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const atUpdate = src.indexOf('update(dt) {\n    advStore.tick();'); /* update 段锚(首行签名) */
  const atNext = src.indexOf('onMouse(button, hit)'); /* update 段界(下一方法) */
  const seg = src.slice(atUpdate, atNext);
  assert.ok(atUpdate > 0 && atNext > atUpdate, 'update 段可定位(段锚=advStore.tick() 首行)');
  assert.ok(/advTownAnchorTick\(.+\);/.test(seg),
      'advTownAnchorTick(带实参) 调用在 update 段内(T-NPC-13: 生产路径 legById 注入供数, ' +
      '零参调用随推进者上链退役——消费机形零改, 只换供数)');
});

/* ============ T-NPC-13 行为层票(a2+b1 面): G01 巡逻环推进者+本体滑行+走摆 ============
   票面 §6.1-1 四面红(现状即红): 生产路径下 G01 恒 leg0 静止/快照恒进场初值/
   bones 恒 bind——推进者+位姿+走摆任一缺席即红。拍板口径(拍板回执 a2+b1):
   本体=航点间匀速滑行(root 插值+yaw 过渡+快照同步), 动画=骨骼级走摆(与腿内
   进度强耦合); idle 面已由 po-idle-fix 先行落地(d 面勿重做), 本票动画面只做
   走摆。口径固化(§10-3): HUD 标记=「下一站」语义——行走中标记指到站锚而本体
   在路上, 到站瞬间 legIndex 推进刷新标记(裁决三到站跳变节奏逐字保持, 纯
   legIndex 整数缝不变, 6 岁可读性论证=标记稳定不抖)。
   装具: eng 域无 kit/THREE——傀儡面循案卷③ idle 先例往账本注假行
   (advTownState().puppets / .patrol / advTownIdleState().parts 引用注入);
   生产链节拍用「镜像四步」直驱(patrol tick → anchor tick(legById) → idle →
   patrol apply), 真链序由源文本接线钉锁; 全链端到端另有一测直泵 update()。
   红期归因: 各测首断言=挂点/核心缺席归因(红因=实现缺席非装具炸)。 */

/* 假巡逻账行(形状=生产 advTownPatrols 行 {id,anchorId,root,bones,state}): state
    由桥接真核心构造(装具不造第二份状态机——判据单份红线)。 */
function mkPatrolRow(state) {
  return {id: 'G01', anchorId: 'npc:g01',
    root: mkFakeBone(), bones: humanoidBones(true), state};
}
/* 注入 G01+V01 快照行(placeTownNpc 口径: 站立面 y+1, face 派生 yaw)+巡逻行。
    红期容差: patrol 挂点/核心缺席只注快照行不炸(全链木头桩测专靠此容差走红)。 */
function injectPatrolRows() {
  const puppets = A.advTownState().puppets;
  puppets.length = 0;
  puppets.push({id: 'G01', look: 'town_g01', x: 66, y: 25, z: 66, yaw: -Math.PI / 2});
  puppets.push({id: 'V01', look: 'town_v01', x: 79, y: 25, z: 94, yaw: Math.PI});
  const patrol = A.advTownState().patrol;
  if (!patrol || typeof globalThis.townPatrolState !== 'function') {
    return {puppets, patrol: null}; /* 红期: 挂点缺席, 木头桩测以移动断言归因 */
  }
  patrol.length = 0;
  patrol.push(mkPatrolRow(globalThis.townPatrolState('npc:g01')));
  return {puppets, patrol};
}
/* 生产链节拍镜像(真链序由接线钉锁, 本驱动供行为断言): patrol → anchor → idle → apply */
function pumpPatrolChain(dt, frames, onFrame) {
  for (let i = 0; i < frames; i++) {
    const legById = A.advTownPatrolTick(dt);
    const r = A.advTownAnchorTick(legById);
    A.advTownNpcIdleTick(dt);
    A.advTownPatrolApply();
    if (onFrame) onFrame(i, legById || {}, r || {changed: false, events: []});
  }
}

test('T-NPC-13 挂点在位: advTownPatrolTick/advTownPatrolApply + advTownState 恰三键扩形(patrol 账)', () => {
  mem.clear();
  freshInit();
  assert.strictEqual(typeof A.advTownPatrolTick, 'function',
      '红因=advTownPatrolTick 缺席(推进者消费机未落实现, 非装具炸)');
  assert.strictEqual(typeof A.advTownPatrolApply, 'function',
      '红因=advTownPatrolApply 缺席(位姿/走摆施加机未落实现)');
  A.advSetDim('town');
  const st = A.advTownState();
  assert.deepStrictEqual(Object.keys(st).sort(), ['patrol', 'puppets', 'targets'],
      'advTownState 恰三键 {targets,puppets,patrol}(T-SEAM-04 挂点扩形, T-NPC-10 puppets 先例)');
  assert.ok(Array.isArray(st.patrol), 'patrol 账为数组(eng 沙盒无 kit=空账, 生产由 place 建)');
  assert.strictEqual(st.patrol.length, 0, '沙盒空账(摆放链缺席不建账, idle 同款容差)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 推进者+位姿(木头桩红本体 §6.1-1): 生产节拍 30s 后 G01 到站 wp1(92,66) · leg 推进 0→1 · 静态 V01 零扰动', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  assert.strictEqual(typeof A.advTownPatrolTick, 'function',
      '红因=推进者挂点缺席(实现缺席非装具炸)');
  const {puppets, patrol} = injectPatrolRows();
  pumpPatrolChain(0.5, 60); /* 30s=首站停驻窗口 [29,32) 内观测(29s 到站+3s 停驻,
      32s 起步第二腿——红方裁决: 原 35s 窗已跨起步沿实态第二腿, 与节奏测停驻
      预算互斥, 观测窗收进窗口而非放松断言; 争议裁决记录入票面 §11.5) */
  const g01 = puppets.find((p) => p.id === 'G01');
  assert.strictEqual(g01.x, 92, 'G01 到站 wp1 x=92(木头桩红本体: 现状恒 66 静止)');
  assert.strictEqual(g01.z, 66, '到站 z=66(东行腿轴对齐)');
  assert.strictEqual(g01.yaw, -Math.PI / 2, '到站朝向=行进方向(面东)');
  assert.strictEqual(patrol[0].state.leg, 1, 'legIndex 到站推进 0→1(票面 §6.2)');
  assert.strictEqual(patrol[0].state.phase, 'dwell', '到站回停驻');
  const v01 = puppets.find((p) => p.id === 'V01');
  assert.deepStrictEqual(v01, {id: 'V01', look: 'town_v01', x: 79, y: 25, z: 94, yaw: Math.PI},
      '静态锚零扰动(V01 快照逐键恒进场初值——硬约束 2)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 位姿跟随+快照=实位(T-SEAM-04 扩形): 腿中 root 与快照逐键同步 · patrol 零写 y(y 通道归 idle) · 到站精确落点', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  assert.strictEqual(typeof A.advTownPatrolTick, 'function',
      '红因=推进者挂点缺席(实现缺席非装具炸)');
  idleImplGuard(); /* mkIdleRow 依赖 idle 桥接纯面(townNpcIdlePhaseOffset 等,
      bridgeIdleFns 后方可装)——红方裁决: 本测原缺 guard=装具炸非断言红,
      补齐归位(走摆测同款先例; 争议裁决记录入票面 §11.5) */
  const {puppets, patrol} = injectPatrolRows();
  const parts = A.advTownIdleState().parts;
  parts.length = 0;
  parts.push(mkIdleRow('G01', 'humanoid', humanoidBones(true), 66, 66, -Math.PI / 2));
  const root = patrol[0].root;
  pumpPatrolChain(0.5, 20); /* 10s=停驻 3+行走 7s(progress≈7/26, 腿中) */
  const g01 = puppets.find((p) => p.id === 'G01');
  assert.ok(g01.x > 66 && g01.x < 92, '腿中: 本体在路上(66<x<92, 「HUD 指到站锚、本体在路上」)');
  assert.strictEqual(g01.x, root.position.x, '快照 x=root 实位(T-SEAM-04 一致性, patrol 同步缝)');
  assert.strictEqual(g01.z, root.position.z, '快照 z=root 实位');
  assert.strictEqual(g01.yaw, root.rotation.y, '快照 yaw=root 实位');
  assert.strictEqual(root.position.y, 0, 'patrol 零写 y(注入值原样——y 通道归 idle 呼吸, 通道分账)');
  pumpPatrolChain(0.5, 40); /* 跨到站沿(共 30s>29s), 到站后 apply 精确落 wp1 */
  assert.strictEqual(g01.x, 92, '到站精确落点 x=92(无插值过冲残留)');
  assert.strictEqual(g01.z, 66, '到站精确落点 z=66');
  assert.strictEqual(g01.yaw, -Math.PI / 2, '到站朝向面东(行进方向)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 走摆(动画面收窄): 行走中四肢骨骼反相摆动(幅度=参数表) · flower/hip 零触碰 · 停驻零写四肢(idle 接管)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  assert.strictEqual(typeof A.advTownPatrolTick, 'function',
      '红因=推进者挂点缺席(实现缺席非装具炸)');
  idleImplGuard(); /* 走摆复用 idle apply 幂等面(桥接纯面, 案卷③装具同款) */
  const {patrol} = injectPatrolRows();
  const parts = A.advTownIdleState().parts;
  parts.length = 0;
  parts.push(mkIdleRow('G01', 'humanoid', humanoidBones(true), 66, 66, -Math.PI / 2));
  const bones = patrol[0].bones;
  pumpPatrolChain(0.5, 20); /* 腿中(行走 7s, 摆相≈0.6π 非过零, 读数稳) */
  assert.ok(Math.abs(bones.armR.rotation.x) > 0.05,
      '行走摆臂显著(|armR|≈0.52 rad——「稍微有点动作」的走动观感)');
  assert.strictEqual(bones.armL.rotation.x, -bones.armR.rotation.x, '双臂反相(apply 同号约定)');
  assert.strictEqual(bones.legL.rotation.x, -bones.legR.rotation.x, '双腿反相');
  assert.ok(bones.armL.rotation.x * bones.legL.rotation.x < 0,
      '左臂×左腿反号(左臂右腿同相=自然步态, 与 idle 同号约定)');
  assert.ok(Math.abs(bones.armL.rotation.x) <= 0.55 + 1e-9, '臂幅≤WALK_ARM_AMP(参数表上界)');
  assert.ok(Math.abs(bones.legL.rotation.x) <= 0.7 + 1e-9, '腿幅≤WALK_LEG_AMP(参数表上界)');
  assert.strictEqual(bones.flower.rotation.x, 0, 'G01 flower 骨零转(零触碰红线)');
  assert.strictEqual(bones.flower.rotation.y, 0, 'flower 零转 y');
  assert.strictEqual(bones.flower.rotation.z, 0, 'flower 零转 z');
  assert.strictEqual(bones.hip.rotation.x, 0, 'hip 骨零转(零触碰红线)');
  /* 到站停驻: patrol 零写四肢(idle 微动画接管——「停驻望广场」+呼吸不中断) */
  pumpPatrolChain(0.5, 40); /* 跨到站沿 */
  const frozen = ['armL', 'armR', 'legL', 'legR'].map(
      (k) => bones[k].rotation.x);
  for (let i = 0; i < 5; i++) A.advTownPatrolApply(); /* 停驻中连拍 apply(无 idle tick) */
  ['armL', 'armR', 'legL', 'legR'].forEach((k, i) => {
    assert.strictEqual(bones[k].rotation.x, frozen[i],
        '停驻中 patrol 零写 ' + k + '(四肢通道归 idle, 走摆只在行走帧施加)');
  });
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 到站事件节奏(裁决三守门 §6.1-2): 进场首拍对齐一跳+每腿恰一到站一跳 · 腿中逐帧零事件 · anchor 恒精确航点值(零逐帧插值)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  assert.strictEqual(typeof A.advTownPatrolTick, 'function',
      '红因=推进者挂点缺席(实现缺席非装具炸)');
  injectPatrolRows();
  A.advTownState().targets.focus('npc:g01'); /* 主目标挂 G01(聚焦策略下跳变才发事件) */
  /* 锚点表真源字面(四航点, TOWN_NPC_ANCHORS G01 环) */
  const WP_ANCHORS = [
    {x: 66, y: 24, z: 66}, {x: 92, y: 24, z: 66},
    {x: 92, y: 24, z: 92}, {x: 66, y: 24, z: 92}];
  const eventFrames = [];
  const legChangeFrames = [];
  const anchors = [];
  let prevLeg = 0;
  let totalEvents = 0;
  /* 120s > 全环 116s(4×(3+26)), 观测窗覆盖一闭环 */
  pumpPatrolChain(0.5, 240, (i, legById, r) => {
    assert.ok(Object.keys(legById).every((k) => k === 'npc:g01'),
        'legById 键域恒仅 g01(静态 13 锚零进表, 每帧执法)');
    totalEvents += r.events.length;
    if (r.events.length > 0) {
      eventFrames.push(i);
      assert.strictEqual(r.events.length, 1, '事件帧恰一事件(无逐帧刷屏)');
      anchors.push(r.events[0].payload.target.anchor);
    }
    const leg = A.advTownState().patrol[0].state.leg;
    if (leg !== prevLeg) {
      legChangeFrames.push(i);
      prevLeg = leg;
    }
  });
  assert.strictEqual(legChangeFrames.length, 4, '120s 内恰 4 次到站推进(全环 116s)');
  assert.strictEqual(totalEvents, 5,
      '恰 5 事件=进场首拍账本对齐一跳+4 次到站跳变(「下一站」语义; 到站跳变节奏每腿恰一, 裁决三)');
  assert.deepStrictEqual(eventFrames, [0].concat(legChangeFrames),
      '事件帧集=首拍+到站帧(腿中数百帧零事件——锚点不逐帧插值化的节奏证明)');
  assert.deepStrictEqual(anchors,
      [WP_ANCHORS[1], WP_ANCHORS[2], WP_ANCHORS[3], WP_ANCHORS[0], WP_ANCHORS[1]],
      '事件 anchor 序列=下一站航点精确值循环(wp1→wp2→wp3→wp0→wp1, 恰三键协议载荷, 零插值坐标)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 离镇清账+重建(不串轮): 离镇 patrol 账回空 · place/leave 双端接线(源切片) · 重进新账', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  assert.strictEqual(typeof A.advTownPatrolTick, 'function',
      '红因=推进者挂点缺席(实现缺席非装具炸)');
  const {patrol} = injectPatrolRows();
  assert.strictEqual(patrol.length, 1, '前置: 巡逻账在位');
  pumpPatrolChain(0.5, 10); /* 5s: 行进中离镇 */
  A.advSetDim('overworld');
  assert.strictEqual(A.advTownState().patrol.length, 0,
      '离镇清巡逻账(advTownPuppetsLeave 同节拍, 状态不串轮)');
  /* place/leave 双端接线源切片(eng 沙盒建不了真傀儡, 生产重建半边以源切片锁) */
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const placeStart = src.indexOf('function advTownPuppetsPlace');
  const placeEnd = src.indexOf('\n}', placeStart);
  assert.ok(src.slice(placeStart, placeEnd).indexOf('advTownPatrols') >= 0,
      'advTownPuppetsPlace 建巡逻账(生产重建半边: 多航点锚才入账)');
  const leaveStart = src.indexOf('function advTownPuppetsLeave');
  const leaveEnd = src.indexOf('\n}', leaveStart);
  assert.ok(src.slice(leaveStart, leaveEnd).indexOf('advTownPatrols') >= 0,
      'advTownPuppetsLeave 清巡逻账(离镇同节拍)');
  A.advSetDim('town');
  assert.strictEqual(A.advTownState().patrol.length, 0,
      '重进新账(eng 沙盒摆放链缺席=空账; 真实重建归 boot 摆放测+上行 place 切片)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 全链端到端(木头桩红 §6.1-1): 真 AdventureMode.update 生产节拍 35s, G01 离场行进', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  injectPatrolRows(); /* 红期容差: 只注快照行(挂点/核心缺席不炸) */
  const parts = A.advTownIdleState().parts;
  parts.length = 0;
  parts.push(mkIdleRow('G01', 'humanoid', humanoidBones(true), 66, 66, -Math.PI / 2));
  for (let i = 0; i < 70; i++) AdventureMode.update(0.5); /* 35s 真链路 */
  const g01 = A.advTownState().puppets.find((p) => p.id === 'G01');
  assert.ok(g01.x > 66,
      '木头桩红本体: 生产 update 链 35s 后 G01 已离 wp0 行进(现状恒 66 静止——' +
      '推进者/位姿接线任一缺席即红, 票面 §6.1-1)');
  AdventureMode.cleanup();
});

test('T-NPC-13 update 链接线钉(源文本): patrol tick→anchor 供数→idle→patrol apply 四站序(§4.2 节拍)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const atUpdate = src.indexOf('update(dt) {\n    advStore.tick();');
  const atNext = src.indexOf('onMouse(button, hit)');
  const atPatrol = src.indexOf('const advLegById = advTownPatrolTick(dt);');
  const atFeed = src.indexOf('advTownAnchorTick(advLegById);');
  const atIdle = src.indexOf('advTownNpcIdleTick(dt);', atUpdate);
  const atApply = src.indexOf('advTownPatrolApply();', atUpdate);
  assert.ok(atUpdate > 0 && atNext > atUpdate, 'update 段可定位');
  assert.ok(atPatrol > atUpdate && atPatrol < atNext,
      '推进者在 update 段内(绿方按此形状接线——签名细节红方裁, 派令随附)');
  assert.ok(atFeed > atPatrol, 'legById 注入在推进之后(供数序)');
  assert.ok(atIdle > atFeed, 'idle 在 anchor 消费机后(既有钉保持)');
  assert.ok(atApply > atIdle,
      '走摆/位姿施加在 idle 后(行走帧压手脚通道, 停驻帧让位 idle——通道分账序)');
  assert.ok(atApply < atNext, '四站全在 update 段内');
});


/* ============ T-NPC-13 c2 面: 十三村民日程时间轴(装配层) ============
   票面 §11.7.0-④ 装配裁决: 分流判据=「TOWN_SCHEDULE_PLANS 含该锚」→日程机,
   否则巡逻机(G01); 账行五键 {id,anchorId,root,bones,state} 零扩形; 建账/摆放带
   日程初始 leg(白天 dayTime∈day 段恒 leg0=工作位=现网零漂移; 夜间进镇直接在家);
   dayTime 读全局(裸名, typeof 守卫); update 链四站字面零改动;
   advTownPatrolApply 零改动(日程 pose 恰七键同形); advTownAnchorTick 零改动
   (legById 供数面不变——T-NPC-12 十二条零漂移)。
   装具: mkScheduleRow/injectScheduleRow 注账式(案卷③ 先例), state 由桥接真核心
   townScheduleState 构造(装具不造第二份状态机——判据单份红线); 红期(日程面未
   施工)桥接缺席返 null, 红因归各测首断言。真 update 泵的 dayTime 经
   globalThis.dayTime 注入(裸名全局, 生产 main.js 同款来源), 测试尾 finally 清除。 */

/* 假日程账行+快照行注入(形状=生产 advTownPatrols 行五键, T-NPC-13 先例同款):
   初始摆放=初始 leg 航点(白天=工作位/夜间=家, 摆放与账本同源)。红期容差:
   日程桥接缺席返 null(不炸装具, 红因=日程面未施工)。 */
function injectScheduleRow(npcId, dayTime) {
  if (typeof townScheduleState !== 'function') return null; /* 红期容差桩 */
  const id = 'npc:' + npcId.toLowerCase();
  const st = townScheduleState(id, dayTime);
  const leg0 = anchorOf(id, st.leg); /* 初始 leg 航点(夜间进镇=家, 与账本同源) */
  const puppets = A.advTownState().puppets;
  puppets.length = 0;
  puppets.push({id: npcId, look: 'town_' + npcId.toLowerCase(),
    x: leg0.x, y: leg0.y + 1, z: leg0.z, yaw: st.yaw});
  const patrol = A.advTownState().patrol;
  patrol.length = 0;
  patrol.push({id: npcId, anchorId: id, root: mkFakeBone(),
    bones: humanoidBones(true), state: st});
  return {puppet: puppets[0], row: patrol[0]};
}

test('T-NPC-13 c2 日程账行推进+快照跟随(注账式): dusk 段 V01 工作位起步 → 腿中插值 → 到站精确落聚集(79,80) · 行进朝向=几何派生 / 停驻朝向=face 语义', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const inj = injectScheduleRow('V01', 11000); /* 白天建账: 工作位 leg0 dwell */
  assert.ok(inj, '红因=日程面未施工(townScheduleState 桥接缺席, 非装具炸)');
  const {puppet, row} = inj;
  assert.deepStrictEqual([puppet.x, puppet.z], [79, 94],
      '建账摆放=工作位(白天 dayTime∈day 段恒 leg0——现网镇貌零漂移)');
  assert.strictEqual(puppet.yaw, Math.PI, '摆放 yaw=工作位 face 语义(面南迎客, SEM 零漂移)');
  assert.strictEqual(row.state.leg, 0, '账本 leg0');
  globalThis.dayTime = 12040; /* dusk 首读数帧: 段切起步 */
  try {
    pumpPatrolChain(1, 7, () => {
      globalThis.dayTime += 20;
    }); /* 起步帧+走 6s: t=6/14 腿中 */
    assert.strictEqual(row.state.phase, 'walk', 'dusk 段首帧起步(日程机接管)');
    assert.strictEqual(row.state.dir, 1, 'dir=+1(向聚集)');
    assert.strictEqual(puppet.x, 79, '北行腿 x 轴对齐恒 79');
    assert.ok(puppet.z > 80 && puppet.z < 94,
        '腿中快照 z∈(80,94) 插值行进(现状恒 94 静止=日程机未接管即红)');
    assert.strictEqual(puppet.yaw, 0, '行进朝向=几何派生(北行→0, 不复用 face)');
    pumpPatrolChain(1, 9, () => {
      globalThis.dayTime += 20;
    }); /* 走满 14s 到站+停驻帧 */
    assert.strictEqual(row.state.phase, 'dwell', '到站回停驻');
    assert.strictEqual(row.state.leg, 1, 'legIndex 到站推进 0→1');
    assert.deepStrictEqual([puppet.x, puppet.z], [79, 80],
        '到站精确落聚集航点(79,80)——无插值过冲残留');
    assert.strictEqual(puppet.yaw, 0, '停驻朝向=聚集 face north→0(面钟塔主轴, 停驻=face 语义)');
  } finally {
    globalThis.dayTime = 0; /* 重置回装具基线值(全文件既有惯例)——不可 delete:
        严格模式下 adventure.js 既有 30+ 处裸读 dayTime, 删除即 ReferenceError
        链式掀翻后续测试(绿相实证 45 连炸, c2 装具缺陷随绿相裁决修) */
  }
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 c2 分流守门(源文本): advTownPatrolTick 体内按「PLANS 在册」分流——' +
    '日程行 townScheduleStep(state, dayTime, dt) · G01 行 townPatrolStep 原样零漂移', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const atTick = src.indexOf('function advTownPatrolTick');
  assert.ok(atTick > 0, '推进者可定位');
  const atEnd = src.indexOf('\nfunction ', atTick + 10);
  const body = src.slice(atTick, atEnd);
  assert.ok(body.indexOf('TOWN_SCHEDULE_PLANS') >= 0,
      '分流判据=段表在册(「PLANS 含该锚」票面 §11.7.0-④)');
  assert.ok(body.indexOf('townScheduleStep') >= 0,
      '日程行走日程机 townScheduleStep(state, dayTime, dt)');
  assert.ok(body.indexOf('townPatrolStep') >= 0,
      'G01 行巡逻机原样(G01 零触碰——硬约束)');
  assert.ok(body.indexOf('dayTime') >= 0,
      'dayTime 读数入日程机(全局单钟注入, ADR-0017 决策 4)');
});

test('T-NPC-13 c2 注入缝事件节奏: V01 日程行 dusk 起步帧恰一跳重发 · 行走中逐帧零事件 · 到站帧零事件(dwell legById=本体位同值, 账本幂等)', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const inj = injectScheduleRow('V01', 11000);
  assert.ok(inj, '红因=日程面未施工(桥接缺席, 非装具炸)');
  A.advTownState().targets.focus('npc:v01');
  const eventFrames = [];
  globalThis.dayTime = 12040;
  try {
    pumpPatrolChain(1, 40, (i, legById, r) => {
      if (r.events.length > 0) {
        eventFrames.push(i);
        assert.strictEqual(r.events.length, 1, '事件帧恰一事件(无逐帧刷屏)');
      }
    });
  } finally {
    globalThis.dayTime = 0; /* 重置回装具基线值(全文件既有惯例)——不可 delete:
        严格模式下 adventure.js 既有 30+ 处裸读 dayTime, 删除即 ReferenceError
        链式掀翻后续测试(绿相实证 45 连炸, c2 装具缺陷随绿相裁决修) */
  }
  assert.deepStrictEqual(eventFrames, [0],
      '40 帧观测窗恰起步帧 1 次重发(行走 14s+到站+停驻帧全零事件——' +
      '到站帧 legById=1=dwell 本体位同值零跳变, 重发节奏=每腿起步帧恰一跳)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('T-NPC-13 c2 夜间进镇摆放同源: dayTime=night 建账 leg=家(79,96) · 快照摆家位 · 注入账本 leg 零重发(零首拍跳变)', () => {
  mem.clear();
  freshInit();
  globalThis.dayTime = 15000; /* night 段进镇前置: 生产 prev 账本建账同读全局——
      「摆放/建账/注入三方同源」断言的前提(缺此行 prev=工作位即假红, 红方测试
      缺陷随绿相裁决修; try/finally 重置基线, 不依赖下一测自设自清兜底——
      评审修复①排序解耦) */
  try {
    A.advSetDim('town');
    const inj = injectScheduleRow('V01', 15000); /* night 段进镇: 直接在家 */
    assert.ok(inj, '红因=日程面未施工(桥接缺席, 非装具炸)');
    const {puppet} = inj;
    assert.deepStrictEqual([puppet.x, puppet.z], [79, 96],
        '夜间进镇摆放=家航点(「夜间回屋休息」语义, 摆放与账本同源)');
    assert.strictEqual(puppet.yaw, 0, '家 face north→yaw=0');
    /* 注入全 13 村民 night 腿(账本域=prev 键域口径, 红方测试缺陷随绿相裁决修):
       prev 建账在 night 前提下逐行=家位——单键注入会让其余 12 行 undefined→
       缺省工作位, 对 prev(家)=12 行假跳变; 全键注入才是「三方同源零首拍跳变」 */
    const nightLegs = {};
    for (const id of Object.keys(TOWN_SCHEDULE_PLANS)) {
      nightLegs[id] = TOWN_SCHEDULE_PLANS[id][2].leg; /* night 段=段表 [2] */
    }
    const r = A.advTownAnchorTick(nightLegs);
    assert.strictEqual(r.changed, false,
        '注入 13 村民账本 night leg(=家)零跳变——摆放/建账/注入三方同源, 进镇首拍零重发');
    assert.strictEqual(r.events.length, 0, '零事件(夜间进镇零扰动)');
    A.advSetDim('overworld');
    AdventureMode.cleanup();
  } finally {
    globalThis.dayTime = 0; /* 重置回装具基线值(与其他 c2 测 finally 惯例一致) */
  }
});

test('T-NPC-13 c2 全日端到端(真 update 泵): V01 日程账随全局 dayTime 走一日——dusk 到聚集 · night 到家 · dawn 回工作位 · 恰三次到站', () => {
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const inj = injectScheduleRow('V01', 11900);
  assert.ok(inj, '红因=日程面未施工(桥接缺席, 非装具炸)');
  A.advTownState().targets.focus('npc:v01');
  const arrivals = [];
  let prevPhase = 'dwell';
  globalThis.dayTime = 11900;
  try {
    for (let i = 0; i < 1205; i++) {/* 1205 帧=24100tick>24000 跨回绕; 窗收在次日
        dusk 起步帧(i≈1207)之前——恰含三次到站(红方泵窗算术随绿相裁决修) */
      globalThis.dayTime = (globalThis.dayTime + 20) % 24000;
      AdventureMode.update(1); /* 真 update 链(patroTick→anchorTick→idle→apply) */
      const row = A.advTownState().patrol[0];
      const ph = row.state.phase;
      if (prevPhase === 'walk' && ph === 'dwell') {
        arrivals.push({leg: row.state.leg, dayTime: globalThis.dayTime});
      }
      prevPhase = ph;
    }
  } finally {
    globalThis.dayTime = 0; /* 重置回装具基线值(全文件既有惯例)——不可 delete:
        严格模式下 adventure.js 既有 30+ 处裸读 dayTime, 删除即 ReferenceError
        链式掀翻后续测试(绿相实证 45 连炸, c2 装具缺陷随绿相裁决修) */
  }
  assert.deepStrictEqual(arrivals.map((a) => a.leg), [1, 2, 0],
      '到站序列: 聚集(1)→家(2)→工作位(0)——全日日程三段往返(真链路)');
  assert.ok(arrivals.length === 3 && arrivals[0].dayTime >= 12040 && arrivals[0].dayTime < 13670,
      '第一次到站落 dusk 段(到聚集)');
  assert.ok(arrivals[1].dayTime >= 13670 && arrivals[1].dayTime < 22330,
      '第二次到站落 night 段(到家)');
  const end = A.advTownState().patrol[0].state;
  assert.strictEqual(end.leg, 0, '一日终态: 回工作位 leg0(day 段在岗)');
});

test('T-NPC-13 c2 建账分流(源文本): advTownPuppetsPlace 镇民建账按「PLANS 在册」判据——日程锚带初始 leg 建日程账 · G01 建巡逻账(同函数双机种)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const placeStart = src.indexOf('function advTownPuppetsPlace');
  assert.ok(placeStart > 0, '建账函数可定位');
  const placeEnd = src.indexOf('\n}', placeStart);
  const body = src.slice(placeStart, placeEnd);
  assert.ok(body.indexOf('TOWN_SCHEDULE_PLANS') >= 0,
      '建账分流判据=段表在册(c2 后 13 村民全入账——旧「多航点锚才入账」口径翻转)');
  assert.ok(body.indexOf('townScheduleState') >= 0,
      '日程锚建日程账(state=townScheduleState(id, dayTime) 带段初值)');
  assert.ok(body.indexOf('advTownPatrols') >= 0,
      '仍建 patrol 账(账行五键零扩形——G01 巡逻账与日程账同账本异机种)');
});


/* ============ 城镇翻新波次三 TIDEA-02: 进镇迎宾钟三响(真链路+真墙钟) ============
   钟声挂 advVeil 到达分支(白闪落定同拍), 直调 advSetDim 不经过 arrive 分支
   不响——测试必须走 T-SEAM-02 主径踩线真链路; 三响两迟到发走真 setTimeout
   (Node 沙盒同源), await 真墙钟等发完; 换维/cleanup 双清点行为用
   「迟到响在册时回程」黑盒钉死(零跨场漏播)。 */

test('TIDEA-02 进镇迎宾钟三响: 到达帧首响+500ms 节律三响齐(真墙钟) · 回程零钟声 · 二进镇迟到响随换维清(零跨场漏播)', async () => {
  mem.clear();
  freshInit();
  const bellCount = () => calls.filter((x) => x[0] === 'sfx' && x[1] === 'bell_town').length;
  /* 去程(T-SEAM-02 链路复用): 主径踩线白闪进镇 */
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60); /* 越线瞬间发令 */
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* +0.45s 满格到达 */
  assert.strictEqual(A.advNetherState().dim, 'town', '前置: 进镇');
  assert.strictEqual(bellCount(), 1, '首响与白闪落定同拍(到达帧同步在册)');
  await new Promise((r) => setTimeout(r, 1150)); /* 真墙钟: 500/1000ms 两迟到响发完 */
  assert.strictEqual(bellCount(), 3, '三响齐(500ms 温和节律, 儿童舒适口径)');
  /* 回程不响: 南缘越线白闪回 home, 回程到达分支无钟 */
  globalThis.pos.z = 132.5;
  AdventureMode.update(1 / 60);
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'overworld', '前置: 回 home');
  assert.strictEqual(bellCount(), 3, '回程零钟声(迎宾钟仅进镇向)');
  /* 二进镇: 每轮迎宾(非会话一次性); 首响后立即回程 → 换维清迟到响 */
  for (let i = 0; i < 50; i++) AdventureMode.update(1 / 60); /* >0.8s 传送冷却走完(T-SEAM-03 双向先例), 否则去程触发被冷却拒 */
  globalThis.pos.x = 157.2; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60);
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'town', '前置: 二进镇');
  assert.strictEqual(bellCount(), 4, '二进镇首响再响(每轮迎宾)');
  globalThis.pos.z = 132.5;
  AdventureMode.update(1 / 60); /* 发令回程(两迟到响尚在真墙钟窗外) */
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60); /* 0.45s<500ms 满格回 home */
  assert.strictEqual(A.advNetherState().dim, 'overworld', '前置: 二回程(迟到响在册时换维)');
  await new Promise((r) => setTimeout(r, 1150));
  assert.strictEqual(bellCount(), 4, '迟到响随 advSetDim 清(零跨场漏播)');
  AdventureMode.cleanup();
});

/* ============ 城镇翻新波次三 TIDEA-11: 景区四声(区域一次性触发) ============
   ADR-0011 增补口径黑盒钉死: 进区一声/区内徘徊零重响/迟滞窗(r+2)内往返
   不重臂/出窗重臂再进再响/四区各就位/会话态归零(重进可再响)。 */

test('TIDEA-11 景区四声: 进区一声·区内徘徊零重响·迟滞带内往返不重臂·出窗重臂再进再响 · 四区各就位 · 进镇零误触', () => {
  mem.clear();
  freshInit();
  const ambCount = (k) => calls.filter((x) => x[0] === 'sfx' && x[1] === k).length;
  /* 去程进镇(T-SEAM-02 链路复用) */
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60);
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(A.advNetherState().dim, 'town', '前置: 进镇');
  assert.strictEqual(ambCount('amb_windmill') + ambCount('amb_rooster') +
      ambCount('amb_market') + ambCount('amb_birds'), 0,
  '镇外+落点(79,112)四区全静(进镇零景区音)');
  /* 樱花区: 门樱双株中点(79,101.5) r7 → z=102 进区 */
  globalThis.pos.z = 102;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_birds'), 1, '进樱花带一声(birds-chirp)');
  globalThis.pos.z = 101;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_birds'), 1, '区内徘徊零重响(一次性 flag)');
  globalThis.pos.z = 110.5; /* 距心恰 9.0=迟滞窗缘(r+2): 不出窗不重臂 */
  AdventureMode.update(1 / 60);
  globalThis.pos.z = 102;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_birds'), 1, '迟滞带内往返不重臂不重响(边界防抖)');
  globalThis.pos.z = 115; /* 距心 13.5>9 出窗重臂 */
  AdventureMode.update(1 / 60);
  globalThis.pos.z = 102;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_birds'), 2, '出窗重臂→再进第二声(离区重臂语义)');
  /* 另外三区各就位(权威坐标: 风车落位圈/鸡店西门(105,76)/广场簇) */
  globalThis.pos.x = 56; globalThis.pos.z = 47;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_windmill'), 1, '风车落位圈一声(wood-creak)');
  globalThis.pos.x = 105; globalThis.pos.z = 76;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_rooster'), 1, '鸡店西门一声(rooster-crow)');
  globalThis.pos.x = 85; globalThis.pos.z = 75;
  AdventureMode.update(1 / 60);
  assert.strictEqual(ambCount('amb_market'), 1, '广场簇一声(market-ambience)');
  AdventureMode.cleanup();
});

test('TIDEA-11 会话态归零: cleanup 重进后同区再响(一次性 flag 随会话清, 非永久静音)', () => {
  mem.clear();
  freshInit();
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60);
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  globalThis.pos.z = 102;
  AdventureMode.update(1 / 60);
  assert.strictEqual(calls.filter((x) => x[0] === 'sfx' && x[1] === 'amb_birds').length, 1,
      '前置: 首轮进区一声');
  AdventureMode.cleanup();
  mem.clear();
  freshInit();
  /* 二轮进镇同区 → 会话态已清(advSessionResets 挂钩), 再响 */
  globalThis.pos.x = 157.2; globalThis.pos.y = 25; globalThis.pos.z = 74.5;
  AdventureMode.update(1 / 60);
  for (let i = 0; i < 27; i++) AdventureMode.update(1 / 60);
  globalThis.pos.z = 102;
  AdventureMode.update(1 / 60);
  assert.strictEqual(calls.filter((x) => x[0] === 'sfx' && x[1] === 'amb_birds').length, 1,
      '重进后同区再响(freshInit 清桩=本轮口径; 再响即会话态已归零, 非永久静音)');
  AdventureMode.cleanup();
});

/* ============ 滑翔翼 T-G01: 数据层集成(任务 q27 + 第五槽穿戴/耐久豁免/存档五键) ============ */

test('q27 数据行: 合成滑翔翼(glider-spec §3.7) — 文案逐字/记账键 craft_glider/无 unlock 无 finale', () => {
  const q = ADV_QUESTS.find((x) => x.id === 'q27_glider');
  assert.ok(q, 'q27_glider 应在任务表(链尾追加, R2-05)');
  assert.strictEqual(q.icon, '🪂', '图标=伞翼');
  assert.strictEqual(q.goal, '合成滑翔翼');
  assert.strictEqual(q.target, 1);
  assert.strictEqual(q.hint, '用 4 块金锭、2 根线、2 张皮革，在工作台合成滑翔翼！');
  assert.strictEqual(q.praise, '滑翔翼做好啦！穿上它，从高处跳下就会张开翅膀，飞起来咯！');
  assert.strictEqual(q.prog({craft_glider: 3}), 1, 'prog 封顶 1');
  assert.strictEqual(q.prog({}), 0, 'prog 空账本 0');
  assert.strictEqual(q.check({craft_glider: 1}), true, 'check ≥1 触发');
  assert.strictEqual(q.check({}), false, 'check 空账本不触发');
  assert.strictEqual(q.unlock, undefined, '链尾追加: 无 unlock(不挂图解锁)');
  assert.strictEqual(q.finale, undefined, '链尾追加: 无 finale 标记(称号仪式专属)');
});

test('q27 行为链: 老档全通关 step=27 读入新表恰接棒 q27 — 合成滑翔翼步进表外+praise', () => {
  mem.clear();
  /* 旧 27 条全通关的档: step=27(旧表表外上界)——新表 28 条后恰指向 q27_glider */
  mem.set('adventure_quest_save', JSON.stringify({_v: 1, step: 27, counts: {}}));
  freshInit();
  assert.strictEqual(A.ADV.quest.step, 27, '老档 step 27 保留(钳制上界随表长)');
  assert.strictEqual(ADV_QUESTS[27].id, 'q27_glider',
      '新表 step 27 恰指向 q27(链尾追加=老档顺位接棒, 不丢步不跳步)');
  spoken.length = 0;
  A.advOnCraft({item: 'glider', n: 1, leftover: 0});
  AdventureMode.update(0.55); /* 越过节流窗触发步进检查 */
  assert.strictEqual(A.ADV.quest.counts.craft_glider, 1,
      '合成记账 craft_glider(配方注册即有, 零新记账机制)');
  assert.strictEqual(A.ADV.quest.step, 28, 'q27 完成(新表表外=自由探险)');
  assert.ok(spoken.some((s) => String(s).indexOf('滑翔翼做好啦') >= 0), 'praise 播报(链尾正常仪式)');
});

test('q27 行为链: 引导期提前合成不跳步 — 计数保留, 步进仍按链序', () => {
  mem.clear();
  freshInit(); /* step 0 从砍树开始 */
  A.advOnCraft({item: 'glider', n: 1, leftover: 0});
  AdventureMode.update(0.55);
  assert.strictEqual(A.ADV.quest.counts.craft_glider, 1, '提前合成照记账(不丢)');
  assert.strictEqual(A.ADV.quest.step, 0, 'step 0 不跳步(步进只看当前步谓词)');
});

test('装备 T-G01: 第五槽穿戴 — 皮全套+翼同穿 armorPoints 7 不变 · advWornTakeOff 卸翼回包 · advTryWearSlot 槽参同效', () => {
  freshInit();
  const inv = A.advGetInv();
  wearAll(inv, ['helmet_leather', 'chestplate_leather', 'leggings_leather', 'boots_leather', 'glider']);
  const w = A.advWornState();
  assert.deepStrictEqual(localW(w.glider), {id: 'glider', dur: 1},
      '翼入第五槽(手持右键=穿上, 与盔甲同管线)');
  assert.strictEqual(api.armorPoints(w), 7,
      '皮全套 7 点+翼 0 点=7(盔甲点不计滑翔翼, sumArmor 机械零贡献)');
  /* 卸下: 装备条点槽同一条编排 → 回背包(零损失红线) */
  const before = api.count(inv, 'glider');
  A.advWornTakeOff('glider');
  assert.strictEqual(A.advWornState().glider, null, '卸下清槽');
  assert.strictEqual(api.count(inv, 'glider'), before + 1, '翼回背包(零损失)');
  /* 装备页槽参同效: mkStack 放指定槽 → advTryWearSlot 穿上(T9 同路径) */
  inv.slots[6] = api.mkStack('glider');
  A.advTryWearSlot(6);
  assert.deepStrictEqual(localW(A.advWornState().glider), {id: 'glider', dur: 1}, '槽参穿上同效');
  assert.strictEqual(inv.slots[6], null, '背包格消耗');
  assert.ok(A.advWornState().helmet, '卸/穿翼不动盔甲槽(甲翼互不排斥)');
  AdventureMode.cleanup();
});

test('装备 T-G01: 战斗磨损豁免翼 — 命中扣甲翼 dur 恒 1 槽不空(ADR 0012 红线), 盔甲照常磨损', () => {
  freshInit();
  const inv = A.advGetInv();
  wearAll(inv, ['helmet_leather', 'glider']);
  const w = A.advWornState();
  assert.strictEqual(w.glider.dur, 1, '翼满耐久入槽');
  /* 连打 4 发(hp30 伤 3×4=12 不致死): 盔甲逐发磨损, 翼纹丝不动 */
  for (let i = 0; i < 4; i++) {
    nextHit = {hp: 30, dead: false, freshDead: false};
    A.advHitPlayer(3, 1, 0, 0.2);
  }
  assert.strictEqual(w.glider.dur, 1, '翼耐久恒 1(wornWear 豁免 glider 槽, 任何代码路径不扣)');
  assert.strictEqual(w.glider.id, 'glider', '翼槽仍在(永不因磨损清槽)');
  assert.strictEqual(w.helmet.dur, 106, '皮帽照常磨损 110−4=106(豁免只翼, 盔甲口径不变)');
  AdventureMode.cleanup();
});

test('装备 T-G01: 存档五键 roundtrip — 翼随档恢复, armor 存档视图五键', () => {
  freshInit();
  const inv = A.advGetInv();
  wearAll(inv, ['helmet_leather', 'glider']);
  AdventureMode.cleanup(); /* 落盘(journal payload armor 键随节流窗口 flush) */
  freshInit(); /* 重进 */
  const w = A.advWornState();
  assert.deepStrictEqual(localW(w.glider), {id: 'glider', dur: 1}, '翼随档恢复');
  assert.deepStrictEqual(localW(w.helmet), {id: 'helmet_leather', dur: 110}, '皮帽随档恢复');
  const view = A.getSaveView().armor;
  assert.deepStrictEqual(Object.keys(view).sort(),
      ['boots', 'chestplate', 'glider', 'helmet', 'leggings'],
      'armor 存档视图五键(第五键=glider, 存档三缝机械改)');
  assert.deepStrictEqual(localW(view.glider), {id: 'glider', dur: 1}, '视图透出翼(四份存档快照缝)');
  AdventureMode.cleanup();
});

test('装备 T-G01: 老档四键无翼键 — 读入归一 glider:null 其余保真(无感升级, 无迁移脚本)', () => {
  freshInit();
  const inv = A.advGetInv();
  wearAll(inv, ['helmet_leather', 'glider']);
  AdventureMode.cleanup();
  /* 老档模拟: 直接剥落盘档的 glider 键(等价本特性上线前的旧版档) */
  const raw = JSON.parse(mem.get('adventure_world_save'));
  delete raw.armor.glider;
  mem.set('adventure_world_save', JSON.stringify(raw));
  freshInit();
  const w = A.advWornState();
  assert.strictEqual(w.glider, null, '老档无翼键 → 第五槽空(wornNormalize 补 null, 无感升级)');
  assert.deepStrictEqual(localW(w.helmet), {id: 'helmet_leather', dur: 110}, '四甲键保真');
  AdventureMode.cleanup();
});

/* ============================================================
   T-G05 无翼摔落伤害 — 模式层结算(红测试)
   票面: docs/glider-tickets.md T-G05 · 规则形状: ADR 0014 钉死 ·
   计量口径: glider-spec §3.5 · 参数初值: §3.9(无伤阈值 3/每格扣血 1)
   引擎事实(T-G02 已入库): worldEvents.land 三字段(voxel.js:431-435 置位,
   landFall=落差格数, landGliding=触地时滑翔态), 消费方读完置回 false。
   本组只测模式层行为面: 消费 land 事件 → 伤害 = max(0, floor(landFall)−3)
   经 advEnvHurt 结算(原值直扣不经甲, D8) → 血尽 advPlayerDied 现有流程。
   事件注入=直写 vm 域 worldEvents 真对象(装具 pos/vel 为假件, 模式层
   测试不跑引擎物理步, 与引擎置位同帧语义); 块首归零防跨块残留。
   ============================================================ */

/* T-G05 事件注入: 模拟引擎 land 事件置位(voxel.js:431-435 同帧三字段) */
function landEvt(fall, gliding) {
  api.worldEvents.land = true;
  api.worldEvents.landFall = fall;
  api.worldEvents.landGliding = !!gliding;
}

test('T-G05 摔落参数表: 3 格无伤 · 5 格扣 2 · 10 格扣 7 · 击退高度同式(规则一元) · 零 TTS', () => {
  freshInit();
  api.worldEvents.land = false;
  const pe = A.advGetPEnt();
  const hp0 = pe.hp;
  /* 3 格台: max(0, floor(3)−3)=0 — 无伤阈值 3(ADR 0014, 参数表初值) */
  landEvt(3);
  AdventureMode.update(1 / 60);
  assert.strictEqual(api.worldEvents.land, false, '3 格事件被消费(消费即清契约, voxel.js 注释)');
  assert.strictEqual(pe.hp, hp0, '3 格台无伤(落差 ≤3 无伤)');
  /* 5 格: floor(5)−3=2 — 扣 2 血 */
  landEvt(5);
  spoken.length = 0; calls.length = 0;
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 2, '5 格扣 2 血(>3 起每整格 1 血)');
  assert.strictEqual(api.worldEvents.land, false, '事件消费即清');
  assert.strictEqual(spoken.length, 0, '摔落扣血零 TTS(ADR 0014 明文: 不配安抚/预警/任何播报)');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hurt'),
      '受击观感照走(环境伤与战斗同源, ADR 只豁免话术)');
  assert.ok(!calls.some((c) => c[0] === 'toast'), '摔落路径零 toast 播报');
  /* 10 格: floor(10)−3=7 — 扣 7 血 */
  landEvt(10);
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 2 - 7, '10 格扣 7 血');
  assert.strictEqual(api.worldEvents.land, false, '事件消费即清');
  /* 被怪物击退上天 6 格后落地: 同公式无豁免分支(边界语义「规则一元」, 票面要求 5) */
  landEvt(6);
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 2 - 7 - 3, '击退上天按击飞高度计(6−3=3, 无翼即计)');
  assert.strictEqual(api.worldEvents.land, false, '事件消费即清');
  AdventureMode.cleanup();
});

test('T-G05 滑翔零伤: 触地滑翔态任意落差零伤害 · 20 格滑到 2 格取消只摔 2 格账(收翼重置原案例)', () => {
  freshInit();
  api.worldEvents.land = false;
  const pe = A.advGetPEnt();
  const hp0 = pe.hp;
  /* 滑翔中触地(软着陆): landGliding=true 零伤害旗标(票面要求 1) */
  landEvt(20, true);
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0, '滑翔 20 格直接触地零伤害(滑翔落地永不触发)');
  assert.strictEqual(api.worldEvents.land, false, '滑翔触地事件同样消费即清');
  /* spec §3.5 原案例: 20 格高展翼滑到 2 格高取消 → 收翼点重置峰值(引擎 T-G02 保证)
     → 落地 landFall=2 → max(0, 2−3)=0 无伤 — 滑翔段不计落差的可证账 */
  landEvt(2, false);
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0, '只摔收翼后 2 格账 → 无伤(滑翔段不计入落差)');
  assert.strictEqual(api.worldEvents.land, false, '事件消费即清');
  AdventureMode.cleanup();
});

test('T-G05 摔至血尽: 走现有死亡流程(重生血 5+背包全保留) — 死亡安抚话术属存量非新增', () => {
  freshInit();
  api.worldEvents.land = false;
  const inv = A.advGetInv();
  inv.slots[3] = api.mkStack('leather'); /* 塞一件物品看守背包(死亡零惩罚) */
  const before = api.serialize(inv);
  const pe = A.advGetPEnt();
  /* 前置消费帧: 吞掉 init 落位后的首个伪 land 事件(vel=0 落位沿, 非真实摔落;
     init 免疫吞或结算 0 伤两态皆清) — 本块测其后真实摔落至血尽, 不绑定 init
     免疫的实现形状(红方裁决: 测试不得钉死实现取舍) */
  landEvt(0);
  AdventureMode.update(1 / 60);
  assert.strictEqual(api.worldEvents.land, false, '前置伪事件被消费');
  landEvt(99); /* floor(99)−3=96 ≥ hp30: 血尽 */
  AdventureMode.update(1 / 60);
  assert.ok(calls.some((c) => c[0] === 'spawn'), '血尽走 advPlayerDied(重生落位, 现有流程)');
  assert.strictEqual(pe.hp, 5, '重生血 5(现有死亡流程 + S-1 代价口径)');
  assert.ok(spoken.some((s) => /[不怕|别怕|休息]/.test(String(s))),
      '存量死亡安抚话术(现有流程自带 — 零 TTS 禁的是新增播报, 不消现有流程)');
  assert.deepStrictEqual(api.serialize(A.advGetInv()), before, '装备背包全保留(死亡零惩罚不变)');
  AdventureMode.cleanup();
});

test('T-G05 落水零伤(有翼无翼任意高度) + 平地帧零结算: splash 路径与 1.42 格跳跃峰值不扣血(边界语义)', () => {
  freshInit();
  api.worldEvents.land = false;
  const pe = A.advGetPEnt();
  const hp0 = pe.hp;
  /* 落水: 引擎保证身处流体触底零参与 land + splash 清零(T-G02 已入库) —
     模式层无 land 事件即零结算; splash 音效分发在 main(模式层不参与) */
  api.worldEvents.splash = true;
  for (let i = 0; i < 10; i++) AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0, '落水(splash 事件路径)零伤害(有翼无翼、任意高度, spec §3.5)');
  api.worldEvents.splash = false; /* 归零(main 分发缝职责, 测试自清防跨块污染) */
  /* 平地跳跃峰值 1.42 格(spec §3.5 参数表锚): 结算跑公式但恒无伤 */
  landEvt(1.42);
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0, '平地跳跃峰值 1.42 格恒无伤(floor(1.42)−3<0, 向下取整=儿童友好档)');
  assert.strictEqual(api.worldEvents.land, false, '无伤事件同样消费即清(不残留跨帧)');
  AdventureMode.cleanup();
});

test('T-G05 传送免疫(观察项 2): 死亡/传送(spawn)后首个 land 事件零结算(残留峰值幻影防护), 后续真实摔落照常', () => {
  freshInit();
  api.worldEvents.land = false;
  /* 虚空死亡 = 「高处残留峰值 + 向下传送落地」最典型路径: onVoidFall →
     advPlayerDied → ModeKit.spawn(kitSpawn 置 onGround=false 且不重置
     fallPeakY — voxel.js 写面=physics) → 重生首物理步 land 跃迁沿置位 →
     landFall = 残留峰值 − 落点y = 幻影大额 → 不免疫则满血即二次蒸发 */
  AdventureMode.onVoidFall();
  const pe = A.advGetPEnt();
  const hp0 = pe.hp; /* 重生满血后的基线 */
  spoken.length = 0; calls.length = 0;
  landEvt(40, false); /* 模拟重生首帧幻影事件(峰值残留 40 格) */
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0, '重生后首个 land 事件零结算(spawn 幻影免疫, 不二次死亡循环)');
  assert.strictEqual(api.worldEvents.land, false, '幻影事件被吞(消费即清, 不留跨帧)');
  /* 免疫只吞 spawn 后首个事件: 此后真实摔落照常结算(不误伤真机制) */
  landEvt(5, false);
  AdventureMode.update(1 / 60);
  assert.strictEqual(pe.hp, hp0 - 2, '免疫窗后的真实 5 格摔落照扣 2');
  assert.strictEqual(api.worldEvents.land, false, '事件消费即清');
  AdventureMode.cleanup();
});

test('T-G05 他模式零参与: build/arena 不订阅 land 事件(静态守门, 不订阅即天然不参与)', () => {
  for (const f of ['js/modes/build.js', 'js/modes/arena.js']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(src.indexOf('worldEvents.land') < 0,
        f + ' 零 land 消费(建造/竞技场无 HP 不涉, 不加模式分支 — 票面要求 3)');
  }
});

/* ============================================================
   T-G04 探险装配 — 滑翔接线/迁移点消费/金描边/HUD 槽抑制/动作暂停/相机 U-01（红测试）
   票面: docs/glider-tickets.md T-G04 · 行为契约: glider-spec §3.4 状态总表
   逐行 + §3.6 相机(路径 B 口径) + §3.8 体验馆 + §4.2 接缝 ·
   UI 权威: glider-ui-spec v1.2(2026-11-16) §3.2/§3.3/§7.1/§6.4/§6.5/§8 ·
   PO 确认口径: glider-spec §8②(HUD 第五槽滑翔中抑制脱下意图)。
   v1.2 语义纠偏(72bac91): setWings 意图签名=目标态声明
   ('hidden'|'spread'), 'folded' 不再是可调用目标; 装备态不再操纵翼
   (Avatar.setArmor 不消费 worn.glider)——模式层只剩滑翔态迁移驱动:
   展沿→setWings('spread'), 收翼四触发→setWings('hidden'); 非滑翔
   穿/卸零 setWings 调用(装备与滑翔两信号独立分流)。
   引擎事实(T-G02 已入库): 装备位唯一通道 setGliderEquipped/on 经
   isGliding 可读(voxel.js:247-253); 滑翔态唯一写面=physics——
   装备位不同步, 物理永不展翼, 后续全链红(红因自证点)。
   消费点时序(T-G02 评审观察项 1, 经理随令路由): 引擎 gliding 在
   setFly/切模式时无同步复位——模式层全路径先同步引擎装备位再消费
   isGliding 驱动观感; 切模式/死亡收场路径覆盖清零。
   驱动形态: vm 真物理帧(physics)先于模式帧(update), 与 main.js
   主循环同序(main.js:384→396); land 事件注入先例=T-G05 landEvt。
   ============================================================ */

/* T-G04 装具: vm 域 voxel 滑翔真件桥接(voxel.test.js __v 同款惯例) */
vm.runInContext(`
  var keys = {}; var touchMove = {x: 0, y: 0}; var touchSprint = false;
  /* input.js 占位(仅 physics 调用期读取, voxel.test.js:18 同款) */
  globalThis.__glide = {
    physics, keys, touchMove,
    setGliderEquipped, isGliding,
    get pos() { return pos; }, get vel() { return vel; },
    get onGround() { return onGround; },
    get gliding() { return gliding; },
    get gliderEquipped() { return gliderEquipped; },
    get glideLatch() { return glideLatch; },
    get yaw() { return yaw; }, set yaw(v) { yaw = v; },
  };
`, eng);
const G = eng.__glide;
globalThis.isGliding = G.isGliding; /* 模式层经全局名消费(浏览器顶层函数=全局, Node 侧铺真件直通 vm) */
globalThis.setGliderEquipped = G.setGliderEquipped;
globalThis.camera = glideCamStub(); /* T-G04 段消费面: 相机桩(每测试经 freshInit 复位, 见 glideCamStub 注) */

test('滑翔锚对账: config GLIDE.sink === spec §3.9 拍板锚(T-G04 前置守门: 调参 = 改 config + 同步 glide-anchors.js)', () => {
  assertSinkMirror(api.GLIDE);
});

const GDT = 1 / 60;
function glideFrame(n) {/* 主循环同序: physics 先于 mode.update(main.js:384→396) */
  for (let i = 0; i < n; i++) {
    G.physics(GDT);
    AdventureMode.update(GDT);
  }
}
function glideClearEvents() {
  api.worldEvents.land = false; api.worldEvents.splash = false;
}
function glideTopAt(x, z) {/* 列扫表面(eng 的 groundTop 是装具桩, 不可用于选址) */
  for (let y = api.WORLD_H - 1; y >= 0; y--) if (api.getBlock(x, y, z)) return y;
  return 0;
}
/* 滑翔高台: (x,z) 列上空清空(防树叶/地形歧义)后立 h 格石柱, 周围 5×5 清空;
   返回柱顶方块 y(玩家脚位=柱顶+1; 台旁地面=原表面, 离地=柱高) */
function glideTower(x, z, h) {
  const gy = glideTopAt(x, z);
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let y = gy + 1; y <= gy + h + 10; y++) api.setBlockRaw(x + dx, y, z + dz, 0);
    }
  }
  for (let y = gy + 1; y <= gy + h; y++) api.setBlockRaw(x, y, z, 3);
  return gy + h;
}
function glidePlace(x, topY, z) {/* 摆玩家到 (x,topY,z) 方块顶面并跑一帧落定贴地 */
  G.pos.set(x + 0.5, topY + 1, z + 0.5);
  G.vel.set(0, 0, 0);
  glideFrame(2);
}
function glideTap(key) {/* 单键边沿一帧(keys 帧首快照 prevSpace 防按住振荡) */
  G.keys[key] = true;
  glideFrame(1);
  G.keys[key] = false;
}
function glideWings() {
  return calls.filter((c) => c[0] === 'setWings').map((c) => c[1]);
}
function glideSfx(kind) {
  return calls.filter((c) => c[0] === 'sfx' && c[1] === kind).length;
}
function glideSlotEl() {/* HUD 第五槽按钮(mkArmorBar 真件建在 docBody, 取最新一条) */
  const roots = docBody.children.filter((c) => c.className === 'armorbar');
  const root = roots[roots.length - 1];
  return root && root.children.find((b) => b.dataset.slot === 'glider');
}
function glideGoldOn() {/* 金描边态: 装备态基名 'armorbar-slot'(空槽多 .off), 滑翔中沿触发
  class 切换多出描边类; 未装备空槽恒不算金边 */
  const el = glideSlotEl();
  return !!el && !el.classList.contains('off') && el.className !== 'armorbar-slot';
}
/* 进入稳定滑翔态并停在空中(展翼断言前置): 装备+高台跳跃, 循环至引擎展翼 */
function glideAirborne() {/* 诊断镜像 patch: 走崖法进滑翔(原「跳+单帧 W」剧本在水平
  速度逐帧赋值模型下单帧位移≈0.08 格、纯垂直跳高 1.42<2, 物理不可达——
  .scratch/glider/repro-jump-glide.js 纯引擎实证; 本体断言链逐字保留) */
  const top = glideTower(80, 80, 6); /* 诊断 patch: 塔挪 (80,80)——(20,20) 在西界引导带
      (advEdgeHintAt: x≤22)内, 走崖滑翔误触「西边雾气」话术入 spoken */
  glidePlace(80, top, 80);
  G.keys['KeyW'] = true;
  for (let i = 0; i < 60 && !G.gliding; i++) glideFrame(1);
  G.keys['KeyW'] = false; /* 滑翔中松 W 水平立停(GLIDE.speed 逐帧赋值) */
  return G.gliding;
}

/* ---------- 装备位→引擎意图接线(票面要求 1) ---------- */

test('T-G04 装备位接线: 穿上/卸下/读档对账全路径同步引擎装备位(T-G02 唯一通道)', () => {
  freshInit();
  glideClearEvents();
  assert.strictEqual(G.gliderEquipped, false, '无翼进场: 引擎装备位 off');
  calls.length = 0;
  const inv = A.advGetInv();
  wearAll(inv, ['glider']);
  assert.strictEqual(G.gliderEquipped, true, '穿上滑翔翼: advTryWear 路径同步装备位 on');
  assert.strictEqual(glideWings().length, 0, '非滑翔穿上零 setWings 调用(v1.2: 装备态不再操纵翼, 装备→HUD/装备页图标分流)');
  A.advWornTakeOff('glider');
  assert.strictEqual(G.gliderEquipped, false, '卸下: advWornTakeOff 路径同步装备位 off');
  assert.strictEqual(glideWings().length, 0, '非滑翔卸下零 setWings 调用(翼可见性唯一驱动=滑翔状态沿)');
  /* 读档对账: 落盘→重进, 有翼档装备位 on; 再全清重进 off */
  inv.slots[0] = api.mkStack('glider');
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2);
  AdventureMode.cleanup();
  freshInit();
  assert.strictEqual(G.gliderEquipped, true, '有翼档重进: init 对账同步装备位 on(advSyncArmor 全路径)');
  AdventureMode.cleanup();
});

/* ---------- 滑翔态迁移点消费: spec §3.4 状态总表逐行(票面要求 2, 验收主线) ---------- */

test('T-G04 自动展翼(≥4 格高台跳): setWings(spread)+wing_open+金描边 on+只缓降高度只减不增', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  const top = glideTower(20, 20, 6);
  glidePlace(20, top, 20);
  spoken.length = 0; calls.length = 0;
  G.keys['KeyW'] = true; /* 诊断镜像 patch: 走崖法进滑翔(单帧起跳物理不可达), 本体断言逐字保留 */
  let opened = -1;
  for (let i = 0; i < 60; i++) {
    glideFrame(1);
    if (G.gliding && opened < 0) opened = i;
    if (opened >= 0) break;
  }
  G.keys['KeyW'] = false;
  assert.ok(G.gliding, '≥4 格高台跳出 → 引擎自动展翼(离地>2 规则一元)');
  assert.ok(glideWings().includes('spread'), '展翼迁移点 → Avatar.setWings("spread")(UI spec §6.4 意图接口)');
  assert.strictEqual(glideSfx('wing_open'), 1, '展翼瞬间 → sfx("wing_open") 恰一次(UI spec §7.1)');
  assert.ok(glideGoldOn(), '展翼 → HUD 第五槽金描边 class on(UI spec §3.3)');
  assert.strictEqual(spoken.length, 0, '展翼零 TTS(R1-09)');
  /* 只缓降: 垂直恒 sink 匀速 + 高度单调不增(任意操作不能回升) */
  let yPrev = G.pos.y;
  for (let i = 0; i < 10; i++) {
    glideFrame(1);
    assert.strictEqual(G.vel.y, api.GLIDE.sink, '滑翔中垂直速度恒=缓降速率(格/秒恒值)');
    assert.ok(G.pos.y <= yPrev + 1e-9, '高度只减不增(无任何爬升手段)');
    yPrev = G.pos.y;
  }
  assert.ok(glideGoldOn(), '持续滑翔金描边保持 on(与滑翔态严格一致)');
  assert.strictEqual(glideSfx('wing_open'), 1, '持续滑翔帧不重播 wing_open(防叠爆半场)');
  AdventureMode.cleanup();
});

test('T-G04 走崖自动展翼(未按跳): 走出悬崖同样展翼 + 平地连跳 10 次零误展(阈值自洽锚)', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  /* 正向锚①: 直接走出台沿(不按跳)→展翼 */
  const top = glideTower(20, 20, 6);
  glidePlace(20, top, 20);
  G.keys['KeyW'] = true;
  for (let i = 0; i < 60 && !G.gliding; i++) glideFrame(1);
  G.keys['KeyW'] = false;
  assert.ok(G.gliding, '直接走出悬崖(未按跳) → 同样自动展翼(不分起因, 规则一元)');
  assert.strictEqual(glideSfx('wing_open'), 1, '走崖展翼同点 wing_open');
  /* 落地收翼回到地面态(为平地段清态) */
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '走崖滑翔落地(测试段收尾)');
  /* 正向锚②: 平地连跳 10 次 → 零误展(跳高 1.42 < 阈值 2) */
  calls.length = 0;
  let jumps = 0;
  for (let i = 0; i < 600 && jumps < 10; i++) {
    if (G.onGround && !G.keys['Space']) {
      glideTap('Space');
      jumps++;
    } else {
      glideFrame(1);
    }
    assert.strictEqual(G.gliding, false, '平地跳跃全程零误展(第 ' + jumps + ' 跳, 帧 ' + i + ')');
  }
  assert.strictEqual(jumps, 10, '完成 10 次平地连跳');
  assert.strictEqual(glideSfx('wing_open'), 0, '平地连跳零展翼音效');
  assert.ok(!glideWings().includes('spread'), '平地连跳零 setWings("spread")');
  AdventureMode.cleanup();
});

test('T-G04 落地自动收翼: wing_close+setWings(hidden)+金描边 off, 落地即跑即跳', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  calls.length = 0; spoken.length = 0; /* 诊断 patch: 补 spoken 清零(原稿漏清——init 欢迎句会入账, test 2 的 5619 同款先例) */
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '滑翔落地');
  assert.strictEqual(glideSfx('wing_close'), 1, '落地自动收翼 → sfx("wing_close") 恰一次(四触发之一)');
  assert.ok(glideWings().includes('hidden'), '收翼迁移点 → Avatar.setWings("hidden")(v1.2 目标态声明)');
  assert.ok(!glideGoldOn(), '落地收翼 → 金描边 class off(回常态白边)');
  assert.strictEqual(spoken.length, 0, '落地收翼零 TTS(零话术红线)');
  /* 即跑即跳: 落地后立即恢复地面移动(R1-04) */
  const x0 = G.pos.x; const z0 = G.pos.z;
  G.keys['KeyW'] = true;
  glideFrame(15); /* 诊断 patch: 落地跑动窗 10→15 帧——原稿 10 帧位移约 0.9x 格,
      浮点边界 1.0±ε(引擎速度逐帧赋值+摩擦), 15 帧过阈语义不变(证「立即能跑」) */
  G.keys['KeyW'] = false;
  assert.ok(Math.hypot(G.pos.x - x0, G.pos.z - z0) > 1, '落地后立即能跑(地面移动恢复)');
  glideTap('Space');
  assert.ok(!G.onGround, '落地后立即能跳(起跳离地)');
  for (let i = 0; i < 120 && !G.onGround; i++) glideFrame(1);
  assert.strictEqual(G.gliding, false, '平地跳零误展(收尾自洽)');
  AdventureMode.cleanup();
});

test('T-G04 水面软着陆: 触水收翼+溅水+入水零伤害(收翼四触发之二)', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  /* 摆玩家到水面上方(装具直写 vm pos, 等效传送): 3×3×1 静水池 */
  const cx = 40; const cz = 40;
  const gy = glideTopAt(cx, cz);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      api.setBlockRaw(cx + dx, gy, cz + dz, api.B_WATER);
      api.setBlockRaw(cx + dx, gy + 1, cz + dz, 0);
    }
  }
  G.pos.set(cx + 0.5, gy + 2.5, cz + 0.5);
  G.vel.set(0, 0, 0);
  const hp0 = A.advGetPEnt().hp;
  calls.length = 0; spoken.length = 0; /* 诊断 patch: 补 spoken 清零(原稿漏清欢迎句) */
  for (let i = 0; i < sinkFrames(2) && G.gliding; i++) glideFrame(1); /* 从 gy+2.5 到
      bodyF 采样入水线 gy+0.5 = 2 格缓降, 窗=派生(sinkFrames, 速率知识单点在
      glide-anchors.js; 历史手数 30→60→160 系按当时锚逐次放宽) */
  assert.strictEqual(G.gliding, false, '滑翔触水面 → 软着陆收翼(spec §3.4 R1-05)');
  assert.strictEqual(api.worldEvents.splash, true, '溅水事件置位(引擎事实, 轻溅入泳)');
  assert.strictEqual(glideSfx('wing_close'), 1, '软着陆 → wing_close(四触发同点)');
  assert.ok(glideWings().includes('hidden'), '软着陆 → setWings("hidden")(v1.2 目标态声明)');
  assert.strictEqual(A.advGetPEnt().hp, hp0, '软着陆零伤害');
  assert.strictEqual(spoken.length, 0, '软着陆零 TTS');
  AdventureMode.cleanup();
});

test('T-G04 主动取消闩锁三段: 取消收翼+闩锁(高处不重展)→空中再点再展→落地闩锁清恢复自动展', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  calls.length = 0; spoken.length = 0; /* 诊断 patch: 补 spoken 清零(原稿漏清欢迎句) */
  /* 段一: 滑翔中再点跳跃 = 立即收翼+闩锁(R2-04) */
  glideTap('Space');
  assert.strictEqual(G.gliding, false, '滑翔中按跳跃 → 立即收翼转无翼坠落');
  assert.strictEqual(glideSfx('wing_close'), 1, '主动取消 → wing_close(四触发之三)');
  assert.ok(glideWings().includes('hidden'), '主动取消 → setWings("hidden")(v1.2 目标态声明)');
  assert.ok(!glideGoldOn(), '取消即金描边 off');
  assert.strictEqual(spoken.length, 0, '取消零 TTS');
  /* 段二: 闩锁期高处继续坠落不自动重展(R2-03), 空中再点跳跃=解除+主动再展 */
  glideFrame(8);
  assert.strictEqual(G.gliding, false, '闩锁期间高处经过 → 不自动重展(取消闩锁)');
  glideTap('Space');
  assert.strictEqual(G.gliding, true, '空中再点跳跃 → 解除闩锁+主动再展翼');
  assert.strictEqual(glideSfx('wing_open'), 1, '主动再展与自动展同点 wing_open(UI spec §7.1)');
  assert.ok(glideGoldOn(), '再展 → 金描边重新 on');
  /* 段三: 落地闩锁无条件清除 → 再跳崖恢复自动展翼 */
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '落地');
  assert.strictEqual(G.glideLatch, false, '落地闩锁无条件清除(ADR 0016)');
  calls.length = 0;
  assert.ok(glideAirborne(), '落地后再跳崖 → 恢复自动展翼(闩锁已清)');
  assert.strictEqual(glideSfx('wing_open'), 1, '闩锁清后再跳崖自动展(全链第四次展翼音效)');
  AdventureMode.cleanup();
});

test('T-G04 滑翔中卸翼 A6 全语义: 装备页口照常生效+引擎立即收翼+按无翼坠落扣血(有意设计不得修掉)', () => {
  freshInit();
  glideClearEvents();
  const inv = A.advGetInv();
  wearAll(inv, ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  const hp0 = A.advGetPEnt().hp;
  calls.length = 0; spoken.length = 0; /* 诊断 patch: 补 spoken 漏清(init 欢迎句会
      入账, test 4 的 5685 同款先例; 断言窗=卸翼+坠落全程, 前置期旧账不该算) */
  /* 装备页面板口(A6 合法入口, UI spec §3.2: 面板口承担「随时可卸」全语义) */
  A.advWornTakeOff('glider');
  assert.strictEqual(A.advWornState().glider, null, '装备页卸下照常生效(不受 HUD 抑制影响)');
  assert.strictEqual(G.gliderEquipped, false, '卸下同步引擎装备位 off');
  /* 诊断 patch: 原稿此处同步断言 G.gliding===false——引擎契约是 physics 帧级
     (voxel.js:243-245「滑翔中卸翼=立即收翼按无翼坠落(physics 帧级判定)」;
     setGliderEquipped 只翻装备位), 模式层物理隔离不可达——改一帧等价验证 A6 语义 */
  glideFrame(1);
  assert.strictEqual(G.gliding, false, '滑翔中卸翼 → 引擎下一 physics 帧收翼(A6: 立刻收翼)');
  assert.strictEqual(glideSfx('wing_close'), 1, '滑翔中卸翼 → wing_close(四触发之四)');
  assert.ok(glideWings().includes('hidden'), '卸翼收翼 → setWings("hidden") 无翼残影(v1.2 目标态声明)');
  /* 按无翼坠落: 落地落差自收翼点重计 → 扣血(ADR 0014 有意设计, 不得当 bug 修掉) */
  for (let i = 0; i < 400 && !G.onGround; i++) glideFrame(1);
  assert.ok(G.onGround, '卸翼后无翼坠落到地(无卡死)');
  assert.ok(A.advGetPEnt().hp < hp0, '落地按无翼坠落扣血(高空卸翼 → 高→摔因果出口)');
  assert.strictEqual(glideSfx('wing_close'), 1, '卸翼收翼后无重复音效');
  assert.strictEqual(spoken.length, 0, '卸翼坠落全程零 TTS');
  AdventureMode.cleanup();
});

test('T-G04 全态兜底·未装备零参与: 无翼高坠零滑翔面(无展翼/无金边/无翼音效)', () => {
  freshInit();
  glideClearEvents();
  /* 守门型: 接线后防「未装备也展翼」回归; 现状接线缺失天然零参与 */
  const top = glideTower(20, 20, 6);
  glidePlace(20, top, 20);
  calls.length = 0;
  G.keys['Space'] = true; G.keys['KeyW'] = true;
  glideFrame(1);
  G.keys['Space'] = false; G.keys['KeyW'] = false;
  for (let i = 0; i < 400 && !G.onGround; i++) glideFrame(1);
  assert.ok(G.onGround, '无翼高台跳落地');
  assert.strictEqual(G.gliding, false, '未装备: 零滑翔参与');
  assert.strictEqual(glideSfx('wing_open'), 0, '未装备: 零展翼音效');
  assert.ok(!glideWings().includes('spread'), '未装备: 零 setWings("spread")(身上永不出现翼)');
  assert.ok(!glideGoldOn(), '未装备: 金描边不动');
  AdventureMode.cleanup();
});

test('T-G04 滑翔水平转向跟手: yaw 同源操控(双通道同一移动意图入口, spec §3.4 R1-02)', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  /* 转向后水平移动方向随 yaw(操控=yaw 视角控制同源; vm 物理即桌面/触屏共用移动意图) */
  G.yaw = Math.PI / 2; /* 原朝 -z, 转 90° 后前方 = -x(yaw 同源: dx=-sin(yaw), dz=-cos(yaw)) */
  const x0 = G.pos.x; const z0 = G.pos.z;
  G.keys['KeyW'] = true;
  glideFrame(15); /* 诊断 patch: 12→15 帧(12 帧位移恰 1.0 格卡浮点边界, 断言是严格小于) */
  G.keys['KeyW'] = false;
  assert.ok(G.pos.x < x0 - 1, '转向后前移朝 -x(yaw=90° 时 dx=-sin(90°)=-1)');
  assert.ok(Math.abs(G.pos.z - z0) < 0.5, 'z 向位移可忽略(方向随 yaw 旋转)');
  assert.ok(G.gliding, '操控转向期间保持滑翔(轻操控不收翼)');
  AdventureMode.cleanup();
});

/* ---------- 金描边呼吸(UI spec §3.3, 票面要求 3) ---------- */

test('T-G04 金描边与滑翔态严格一致: 展亮收灭零闪烁 + 边沿单次 class 切换(零逐帧重画)', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  const el = glideSlotEl();
  assert.ok(el, 'HUD 第五槽按钮在场');
  const ops0 = {add: el.__classOps.add, remove: el.__classOps.remove};
  /* 持续滑翔 30 帧: class 稳定 on 且零新增切换(不进 mkArmorBar 签名, 无逐帧重画) */
  glideFrame(30);
  assert.ok(glideGoldOn(), '持续滑翔金描边保持 on');
  assert.strictEqual(el.__classOps.add, ops0.add, '持续滑翔帧零新增 class add(零逐帧重画)');
  const ops1 = {add: el.__classOps.add, remove: el.__classOps.remove};
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '落地');
  assert.ok(!glideGoldOn(), '收翼即回常态(描边与滑翔态严格一致)');
  assert.strictEqual(el.__classOps.remove, ops1.remove, '收翼沿 class remove 恰一次(零闪烁抖动)');
  /* 第一人称退化兜底同样生效(UI spec §3.3): 金描边是 HUD DOM class, 不依赖
     相机视角状态——本链全程零视角参数参与即证(路径 B 下唯一可见滑翔状态信号) */
  AdventureMode.cleanup();
});

test('T-G04 金描边 CSS 参数(UI spec §3.3 定稿): #e9b115 + 1.0↔0.55 + 周期 1.6s ease-in-out', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
  assert.ok(css.indexOf('#e9b115') >= 0, '金描边色 #e9b115(与图标金骨同源)');
  assert.ok(/1\.6s/.test(css), '呼吸周期 ≈1.6s');
  assert.ok(/0\.55/.test(css), '不透明度下界 0.55(1.0↔0.55 循环)');
  assert.ok(/ease-in-out/.test(css), 'ease-in-out 缓动');
  assert.ok(/@keyframes/.test(css), '呼吸走 CSS animation keyframes(class 切换零逐帧重画)');
});

/* ---------- HUD 第五槽滑翔中抑制(spec §8② PO 已确认, 票面要求 4) ---------- */

test('T-G04 HUD 槽滑翔中抑制: 点第五槽零副作用零话术(不报意图), 落地解锁照常卸下', () => {
  freshInit();
  glideClearEvents();
  const inv = A.advGetInv();
  wearAll(inv, ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  const el = glideSlotEl();
  assert.ok(el, 'HUD 第五槽在场');
  const wingsBefore = api.count(inv, 'glider');
  calls.length = 0; spoken.length = 0;
  el._ev.click(); /* 滑翔中点第五槽(mode-kit.test.js:1674 同款派发) */
  assert.ok(A.advWornState().glider, '滑翔中点槽: 装备不动(锁槽防误脱)');
  assert.strictEqual(api.count(inv, 'glider'), wingsBefore, '滑翔中点槽: 零背包变动');
  assert.strictEqual(G.gliderEquipped, true, '滑翔中点槽: 引擎装备位不动');
  assert.strictEqual(spoken.length, 0, '滑翔中点槽: 零 TTS(不弹话术)');
  assert.ok(!calls.some((c) => c[0] === 'toast'), '滑翔中点槽: 零 toast(不报意图)');
  assert.ok(!calls.some((c) => c[0] === 'sfx'), '滑翔中点槽: 零音效副作用');
  /* 落地解锁: 同一入口照常生效 */
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '落地');
  el._ev.click();
  assert.strictEqual(A.advWornState().glider, null, '落地后点槽: 卸下照常生效(落地解锁)');
  assert.strictEqual(api.count(inv, 'glider'), wingsBefore + 1, '落地后点槽: 翼回背包(零损失)');
  AdventureMode.cleanup();
});

/* ---------- 滑翔中动作暂停(spec §3.4/R1-18, 票面要求 5) ---------- */

test('T-G04 滑翔中动作暂停: 挖/攻/吃/放四类无效(不触发不消耗无残留), 落地立即恢复', () => {
  freshInit();
  glideClearEvents();
  const inv = A.advGetInv();
  inv.slots[0] = api.mkStack('apple'); /* 手持食物(吃) */
  inv.slots[1] = api.mkStack('dirt'); /* 手持可放置方块(放) */
  AdventureMode.hotbar.select(1);
  wearAll(A.advGetInv(), ['glider']); /* 翼另穿(穿戴走手持槽, 先备好手持再穿翼;
      诊断 patch: 原稿 wearAll(inv, []) 是漏穿翼笔误——空列表零循环, 前置永败) */
  inv.slots[0] = api.mkStack('apple');
  inv.slots[1] = api.mkStack('dirt');
  AdventureMode.hotbar.select(1);
  const top = glideTower(80, 80, 6); /* 诊断 patch: 塔挪 (80,80)——(20,20) 在西界引导带
      (advEdgeHintAt: x≤22)内, spoken 误收「西边雾气」话术(见 diag-v4.tap) */
  glidePlace(80, top, 80);
  G.keys['KeyW'] = true; /* 诊断镜像 patch: 走崖法进滑翔(单帧起跳物理不可达) */
  for (let i = 0; i < 60 && !G.gliding; i++) glideFrame(1);
  G.keys['KeyW'] = false;
  assert.ok(G.gliding, '前置: 滑翔中(手持泥土)');
  /* 模式层动作坐标对齐(vm 世界台柱旁, 距离<reach): 挖/放 hit 指向台柱, 攻击怪摆锥内 */
  globalThis.pos.x = 80.5; globalThis.pos.y = top + 1; globalThis.pos.z = 80.5;
  globalThis.yaw = 0;
  const hit = {x: 80, y: top, z: 80, nx: 0, ny: 1, nz: 0}; /* 台柱顶方块(脚下) */
  listResult = [mkAdvMob('zombie', globalThis.pos.x, globalThis.pos.y, globalThis.pos.z - 2)];
  /* 挖: 蓄力不推进(方块完好, 零 edit) */
  const cellBefore = api.getBlock(80, top - 1, 80);
  const pe = A.advGetPEnt();
  pe.hp = 20; A.ADV.player.hp = 20; /* 扣血至非满(吃的前置: 满血不吃) */
  const apples0 = api.count(inv, 'apple');
  const dirts0 = api.count(inv, 'dirt');
  calls.length = 0; spoken.length = 0; hitLog.length = 0;
  AdventureMode.onMouse(0, hit); /* 挖(左键) */
  AdventureMode.onMouse(2, hit); /* 放(右键, 手持泥土) */
  globalThis.yaw = -Math.PI / 2; /* 前方=+x? 转向正对怪(z-2 处, yaw=π 时前方 +z) */
  globalThis.yaw = 0; /* 前方 -z, 怪在 z-2 正前 */
  AdventureMode.onMouse(0, null); /* 攻击(锥内有怪) */
  AdventureMode.hotbar.select(0);
  AdventureMode.onMouse(2, null); /* 吃(手持苹果) */
  glideFrame(30); /* 30 帧(0.5s)蓄力观察窗 */
  assert.strictEqual(api.getBlock(80, top - 1, 80), cellBefore, '滑翔中挖: 方块完好(不触发无半途残留)');
  assert.ok(!calls.some((c) => c[0] === 'edit'), '滑翔中挖/放: 零方块编辑');
  assert.strictEqual(hitLog.length, 0, '滑翔中攻击: Mobs.hit 零调用(不触发)');
  assert.strictEqual(api.count(inv, 'apple'), apples0, '滑翔中吃: 食物零消耗');
  assert.strictEqual(api.count(inv, 'dirt'), dirts0, '滑翔中放: 材料零消耗');
  assert.strictEqual(pe.hp, 20, '滑翔中吃: 不回血(无效果)');
  assert.strictEqual(spoken.length, 0, '滑翔中四类动作零话术(准星原位原样零惊扰)');
  /* 落地立即恢复: 放/攻/吃即时三断言 */
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '落地');
  globalThis.pos.x = G.pos.x; globalThis.pos.y = G.pos.y; globalThis.pos.z = G.pos.z;
  calls.length = 0; hitLog.length = 0;
  AdventureMode.hotbar.select(1); /* 诊断 patch: 剧本补手持复位——原稿滑翔段 select(0)
      切苹果后未切回泥土槽, 落地放手持苹果→放置前置失败(道具前置断裂非实现问题) */
  /* 诊断 patch: 布独立放置踏板——原稿 hit 指玩家脚下顶面(目标格=玩家脚位被
      collidesAtPlayer 拒, place-kit.js:279), 挪旁格又撞柱体(走崖滑翔落地贴柱,
      v8 打印实证 hitTgt=3 被石柱占): 放置断言需要一块确定可放格——基面实体+
      目标格/头顶清空, 对踏板顶面放 */
  const padX = Math.floor(G.pos.x) + 1; const padY = Math.floor(G.pos.y) - 1; const padZ = Math.floor(G.pos.z);
  api.setBlockRaw(padX, padY, padZ, 3);
  api.setBlockRaw(padX, padY + 1, padZ, 0);
  api.setBlockRaw(padX, padY + 2, padZ, 0);
  AdventureMode.onMouse(2, {x: padX, y: padY, z: padZ, nx: 0, ny: 1, nz: 0});
  assert.ok(calls.some((c) => c[0] === 'edit'), '落地后放: 立即生效(edit 记账)');
  listResult = [mkAdvMob('zombie', globalThis.pos.x, globalThis.pos.y, globalThis.pos.z - 2)];
  AdventureMode.onMouse(0, null);
  assert.strictEqual(hitLog.length, 1, '落地后攻击: 立即生效(Mobs.hit 收口)');
  pe.hp = 10; A.ADV.player.hp = 10; /* 诊断 patch: 剧本补 hp 前置(heal 类之外不吃 hp, 保留观测位) */
  A.ADV.player.hunger = 10; A.ADV.player.sat = 2; /* 诊断 patch(T-H04 改口径): 饱腹禁食前置——
      满饥饿拒吃是吃的自有前置(spec §3.6), 与滑翔闸无关; 原稿 hp<max 前置随 P4 语义退役 */
  listResult = []; /* 诊断 patch(T-H04): 进食段跑 update 帧, 清攻击腿怪清单防 AI 扰动 */
  AdventureMode.hotbar.select(0); /* 诊断 patch: 切回苹果(吃断言的手持前置, 原稿依赖滑翔段残留) */
  AdventureMode.onMouse(2, null); /* 按下起步(轻点不再立即进食, D9) */
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 长按满 eatS 完成 */
    assert.strictEqual(api.count(inv, 'apple'), apples0 - 1, '落地后吃恢复: 长按完成扣件(吃闸只拦滑翔期)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
  AdventureMode.cleanup();
});

test('T-G04 按住挖到一半进入滑翔: 展翼沿清蓄力(无半途残留), 滑翔中不续挖', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  const top = glideTower(20, 20, 6);
  glidePlace(20, top, 20);
  globalThis.pos.x = 20.5; globalThis.pos.y = top + 1; globalThis.pos.z = 20.5;
  const hit = {x: 20, y: top, z: 20, nx: 0, ny: 1, nz: 0};
  /* 地面按住挖(蓄力进行中) */
  AdventureMode.onMouse(0, hit);
  G.keys['KeyW'] = false;
  glideFrame(10); /* 蓄力推进若干帧(未到破坏点) */
  /* 走崖进入滑翔(按住状态保留——桌面 mousedown 未松; 诊断镜像 patch: 单帧起跳
     物理不可达, 改持续 W 走出柱沿, 本体断言链逐字保留) */
  G.keys['KeyW'] = true;
  for (let i = 0; i < 60 && !G.gliding; i++) {
    glideFrame(1);
  }
  G.keys['KeyW'] = false;
  assert.ok(G.gliding, '前置: 按住挖中走崖进入滑翔');
  const cellTop = api.getBlock(20, top, 20);
  glideFrame(120); /* 2 秒滑翔窗(蓄力若残留早该挖穿) */
  assert.strictEqual(api.getBlock(20, top, 20), cellTop, '滑翔期方块完好(蓄力已清, 无半途残留)');
  assert.ok(!calls.some((c) => c[0] === 'edit' && c[1] === 20 && c[2] === top && c[3] === 20),
      '滑翔期零挖掘 edit');
  AdventureMode.cleanup();
});

/* ---------- 相机 U-01 路径 B(UI spec §8 定稿口径, 票面要求 6) ---------- */

test('T-G04 相机路径 B·FOV 微扩: 展翼沿 +6°~8° 0.3s 匀速过渡, 落地收翼恢复原值; 零暗角滤镜震屏', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  assert.strictEqual(globalThis.camera.fov, 72, 'FOV 基值 72(world.js:51 口径)');
  /* 与翼展开同拍起的 0.3s 匀速微扩(速度感的最小表达) */
  const frames = [];
  for (let i = 0; i < 18; i++) {/* 0.3s = 18 帧 */
    glideFrame(1);
    frames.push(globalThis.camera.fov);
  }
  const kick = frames[frames.length - 1] - 72;
  assert.ok(kick >= 6 && kick <= 8, 'FOV 微扩终值 = 原值 +6°~8°(实测 +' + kick.toFixed(2) + '°)');
  for (let i = 1; i < frames.length; i++) {
    const step = frames[i] - frames[i - 1];
    const stepPrev = i > 1 ? frames[i - 1] - frames[i - 2] : step;
    assert.ok(Math.abs(step - stepPrev) < 1e-6, '匀速过渡(每帧等步长, 0.3s 线性)');
  }
  assert.ok(calls.some((c) => c[0] === 'projMatrix'), 'fov 变更帧调用 updateProjectionMatrix(改 fov 必更新投影才可见)');
  /* 落地收翼恢复原值 */
  for (let i = 0; i < sinkFrames(6) && !G.onGround; i++) glideFrame(1); // 塔高 6 格缓降窗=派生(glide-anchors.js)
  assert.ok(G.onGround, '落地');
  glideFrame(30); /* 恢复过渡窗 */
  assert.strictEqual(globalThis.camera.fov, 72, '落地收翼 → FOV 恢复原值 72');
  /* 零暗角/滤镜/震屏/色偏: 滑翔全程 Fx 观感全家零调用(惊悚面禁用, A9 安静口径) */
  assert.ok(!calls.some((c) => ['kick', 'debris', 'boom', 'arc', 'pop'].includes(c[0])),
      '滑翔全程零 Fx 观感副作用(除 FOV 外不加任何屏效)');
  /* 准星原位原样: 模式层零触碰准星(静态守门, #crosshair 归输入层) */
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  assert.ok(src.indexOf('crosshair') < 0, '模式文件零准星触碰(准星保持原位原样)');
  AdventureMode.cleanup();
});

/* ---------- 全态兜底: 切模式复位/死亡重生(票面要求 1 收场路径+§3.4 兜底) ---------- */

test('T-G04 切模式清场: 滑翔中退出 → 装备位 off+观感复位+引擎滑翔态可收; 重进零误播(收场覆盖清零)', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  calls.length = 0;
  AdventureMode.cleanup(); /* 滑翔中直接切模式 */
  assert.strictEqual(G.gliderEquipped, false, 'cleanup: 引擎装备位收场清零(观察项 1 路由要求)');
  assert.ok(glideWings().slice(-1)[0] === 'hidden', 'cleanup: 翼观感复位 hidden(收场覆盖清零, 切模式翼显隐复位无残影)');
  assert.ok(!glideGoldOn() || !glideSlotEl(), 'cleanup: 金描边随装备条卸载(无残影)');
  assert.strictEqual(globalThis.camera.fov, 72, 'cleanup: FOV 收场复原(滑翔中退出不留扩幅)');
  glideFrame(1); /* 切出后引擎物理照跑(main 循环全局): 装备位 off → 引擎收滑翔态 */
  assert.strictEqual(G.gliding, false, '装备位 off 后引擎物理帧收滑翔态(stale 窗口收口)');
  /* 重进(有翼档): 进场对账先同步装备位, isGliding 消费不误播(T-G02 观察项 1) */
  calls.length = 0;
  /* 诊断 patch: spawn 复位到已知地面——ADV.spawn 跨测试残留(前段测试睡床设点/塔顶),
     重进时 spawn 在高空+装备 on → 引擎「离地>2 规则一元」自动展翼属真沿非误播 */
  {
    const sGy = glideTopAt(25, 25);
    A.ADV.spawn = {x: 25.5, y: sGy + 1, z: 25.5, yaw: 0};
  }
  freshInit();
  glidePlace(25, glideTopAt(25, 25), 25); /* 诊断 patch: 重进剧本补落地——cleanup 落盘档
      pos 在塔顶高空(滑翔中退出), 装备保留语义→重进对账装备位 on→「离地>2 规则一元」
      自动展翼属真沿非误播(v6 打印实证 pos=(79.67,30.84,80.50) equip=true); 断言语义=
      进场对账零 stale 误播, 场景须玩家在地面(摆到已知地表贴地, 等效档 pos 落地) */
  glideFrame(3); /* 进场对账落地态三帧稳定 */
  assert.strictEqual(glideSfx('wing_open'), 0, '重进后零误播 wing_open(进场对账, stale 不触发观感)');
  assert.ok(!glideWings().includes('spread'), '重进后零误展翼观感(无残影)');
  AdventureMode.cleanup();
});

test('T-G04 死亡重生: 滑翔中致死 → 滑翔态清零+装备保留+无翼残影, 重生后零误播', () => {
  freshInit();
  glideClearEvents();
  wearAll(A.advGetInv(), ['glider']);
  assert.ok(glideAirborne(), '前置: 进入滑翔');
  calls.length = 0;
  /* 滑翔中被致命一击(摔不死的滑翔态, 用战斗击杀构造死亡) */
  nextHit = {hp: 0, dead: true, freshDead: true};
  A.advHitPlayer(999, 0, 0, 0);
  assert.ok(A.advWornState().glider, '死亡零惩罚: 装备保留(滑翔翼仍在第五槽)');
  assert.ok(glideWings().slice(-1)[0] === 'hidden', '死亡路径: 翼观感复位 hidden(滑翔态清零无残影)');
  assert.ok(!glideGoldOn() || !glideSlotEl(), '死亡路径: 金描边复位(无残影)');
  calls.length = 0;
  glideFrame(3); /* 重生后帧(重生传送经 advTeleport 免疫, 物理收滑翔态) */
  assert.strictEqual(glideSfx('wing_open'), 0, '重生后零误播 wing_open');
  assert.strictEqual(G.gliderEquipped, true, '重生后装备位对账 on(装备保留语义)');
  AdventureMode.cleanup();
});

/* ---------- 收口: spec §7 U-01 回填(票面硬性交付) + 体验馆同口径(§3.8) ---------- */

test('T-G04 spec §7 U-01 行已回填: 相机路径结论+理由一句(票面硬性交付, 缺此不做完)', () => {
  const spec = fs.readFileSync(path.join(ROOT, 'docs', 'glider-spec.md'), 'utf8');
  const row = spec.split('\n').find((l) => l.indexOf('| U-01 |') >= 0);
  assert.ok(row, '§7 U-01 行在场');
  assert.ok(row.indexOf('路径 B') >= 0 || row.indexOf('路径 A') >= 0,
      'U-01 行已回填结论(路径 A 或 B)');
  assert.ok(/代价|理由|基建|落在/.test(row), '结论附理由一句(实现侧评估记录)');
  assert.ok(row.indexOf('回填本行') < 0 || row.indexOf('路径') >= 0,
      '遗留回填语已被结论取代');
});

test('T-G04 体验馆同口径(§3.8): showroom 壳零滑翔面覆写(同一 adventure 内核, 零场景硬编码分支)', () => {
  /* 守门型: 结构证明——体验馆=adventure.js 同一内核+dev 政策缝, 滑翔面无第二实现 */
  const shell = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'showroom.js'), 'utf8');
  for (const tok of ['setWings', 'wing_open', 'wing_close', 'isGliding', 'setGliderEquipped']) {
    assert.ok(shell.indexOf(tok) < 0, 'showroom 壳零覆写滑翔面(' + tok + ' 不出现——同口径零第二实现)');
  }
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  assert.ok(src.indexOf('isGliding') >= 0, '滑翔消费在 adventure 内核(体验馆经同一模式文件同口径开放)');
  assert.ok(src.indexOf('setGliderEquipped') >= 0, '装备位接线在 adventure 内核(探险/体验馆同缝)');
});

test('T-G05 inPlace 血尽变体(dev 政策): 原地满血复活零传送/零免疫置位/零背包操作(评审补测·源码切片守门)', () => {
  /* 追令原意=动态切 inPlace 后注入致死摔落断言原地复活链(对照 R3 的 home
     变体)。装具事实: advProfile 政策缝是本模块(CJS require)作用域内 let,
     运行时换装经 showroom 门面的 vm 共享词法(test/showroom-mode.test.js
     :371-383 专用装具先例)——本文件无动态切换缝且追令纪律禁扩接口面。
     inPlace 死亡链的行为面(满血+夜怪清场+原地复活)已由 showroom 装具
     覆盖(:1388); 本块钉死摔落机制不变量的静态等价网(经理已认可): 后人
     以任何形式(advTeleport 包装/直写免疫旗/触背包)在 inPlace 分支误动,
     切片即红——「空中复活真摔落被吞无人报警」的回归网眼等效闭合 */
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const mDied = src.indexOf('function advPlayerDied');
  const mBranch = src.indexOf('if (advProfile.death === \x27inPlace\x27)');
  assert.ok(mDied > 0 && mBranch > mDied, 'inPlace 分支定位(advPlayerDied 首分支)');
  const mEnd = src.indexOf('return;', mBranch);
  assert.ok(mEnd > mBranch && mEnd - mBranch < 600, '分支体窗口(首个 return 前 ≤600 字符, 形状大改须人核)');
  const body = src.slice(mBranch, mEnd);
  assert.ok(body.indexOf('advTeleport') < 0,
      'inPlace 分支零传送包装(原地复活无落位 — 空中复活后真摔落照常结算)');
  assert.ok(body.indexOf('advLandImmuneNext') < 0,
      'inPlace 分支零免疫置位(置旗即吞空中复活真摔落, 违票面要求 5「按击飞高度计」)');
  assert.ok(body.indexOf('advInv') < 0, 'inPlace 分支零背包操作(装备背包全保留, 死亡零惩罚)');
});

test('T-G05 传送免疫单点收口(静态守门): ModeKit.spawn 调用仅存于 advTeleport 内部(评审补测)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const hit = [...src.matchAll(/ModeKit\.spawn\(/g)];
  assert.strictEqual(hit.length, 1,
      'js/modes/adventure.js 内 ModeKit.spawn( 调用恰一处(死亡/回家/睡醒/切界×2/切图/init 七口共享单点)');
  const tpDef = src.indexOf('function advTeleport');
  const tpEnd = src.indexOf('\n}', tpDef);
  assert.ok(tpDef > 0 && tpEnd > tpDef && hit[0].index > tpDef && hit[0].index < tpEnd,
      '唯一调用位于 advTeleport 函数体内(新增传送口必须经包装挂免疫, 幻影防护链不漏)');
});


/* ============ 案卷③ NPC 待机微动画(PO 验收体验反馈, po-idle-fix) ============
   观测缝契约(本票新增): A.advTownNpcIdleTick(dt) — 镇维度专属 idle 消费机
   (advTownAnchorTick 同位同节拍, update 链直调挂点): 逐傀儡 townNpcIdlePose
   (t+逐 id 错峰相位)→townNpcIdleApply(骨骼旋转+根浮, 形态表与纯面单测见
   test/town-npc-idle.test.js 头注释表); humanoid 头转朝玩家经
   townNpcIdleHeadTarget(注视距离门)/townNpcIdleHeadStep(限步 lerp)。
   A.advTownIdleState() → 恰二键 {t, parts}: t=注入 dt 累计相位(秒),
   parts=骨柄引用账(注入式验收缝, T-NPC-12 注入先例; 含 THREE 骨柄非纯
   标量快照口径, 生产由 advTownPuppetsPlace 建/advTownPuppetsLeave 清)。
   装具: idle 纯面注入独立小沙盒(town-ui-core.js+town-npc.js 源, 不桥
   mkTownNpcPuppet/placeTownNpc——摆放链缺席则 advTownPuppetsPlace 照旧
   整段跳过, 既有测试零扰动), 六函数经 globalThis 桥接供宿主域
   adventure.js 消费(T-SEAM-05 桥接先例); 假骨行注入 parts 账直测消费机
   (骨柄最小面 {rotation:{x,y,z}, position:{y}}, 零 THREE 依赖)。 */

let idleBridged = false;
let idleFnsPresent = false;
function bridgeIdleFns() {
  if (idleBridged) return;
  idleBridged = true;
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}},
    location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
  for (const f of ['js/town-ui-core.js', 'js/town-npc.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
  }
  /* 红期容差: idle 段缺席则不桥(挂点断言负责报红), 全员在册才桥(部分落
      实现视为未完丁, 同样走红) */
  const ok = vm.runInContext(
      '["townNpcIdleKindOf","townNpcIdlePose","townNpcIdlePhaseOffset",' +
      '"townNpcIdleHeadTarget","townNpcIdleHeadStep","townNpcIdleApply"]' +
      '.every((n) => typeof globalThis[n] === "function")', ctx);
  if (!ok) return;
  idleFnsPresent = true;
  const fns = vm.runInContext(
      '({townNpcIdleKindOf, townNpcIdlePose, townNpcIdlePhaseOffset,' +
      ' townNpcIdleHeadTarget, townNpcIdleHeadStep, townNpcIdleApply})', ctx);
  Object.assign(globalThis, fns);
}
/* 红因守卫(T-NPC-05 先例口径): idle 纯面缺席时抛明确中文错, 红=实现缺席
 * 可归因, 不留裸 TypeError/ReferenceError 装具炸嫌疑 */
function idleImplGuard() {
  bridgeIdleFns();
  if (!idleFnsPresent) {
    throw new Error('案卷③ 红期: town-npc.js idle 段六函数未落实现' +
      '(红因=实现缺席非装具炸)');
  }
}

/* closeTo 助手: node:assert 无 closeTo(Chai 专属 API)——案卷③红段 8 处
   assert.closeTo 全数 TypeError, 红期被未落实现守卫早退掩盖(2026-11-16
   绿方争议裁定成律, 与 test/town-npc-idle.test.js 同款本地补
   |actual-expected|<=delta 断言, 语义与 chai 同形) */
function closeTo(actual, expected, delta, msg) {
  assert.ok(Math.abs(actual - expected) <= delta,
      (msg || 'closeTo') + '(实际 ' + actual + ', 期望 ' + expected +
      ', 容差 ' + delta + ')');
}

/* 假骨柄(最小面): rotation 三轴可写 + 根浮动只写 position.y */
function mkFakeBone() {
  return {rotation: {x: 0, y: 0, z: 0}, position: {x: 0, y: 0, z: 0}};
}
/* 假 idle 账行: 形状=生产 parts 行 {id,kind,root,bones,x,z,baseY,yaw,off,headYaw} */
function mkIdleRow(id, kind, bones, x, z, yaw) {
  return {id, kind, root: {position: {y: 0}}, bones, x, z,
    baseY: 25, yaw, off: globalThis.townNpcIdlePhaseOffset(id), headYaw: 0};
}
function humanoidBones(withG01Flower) {
  const b = {head: mkFakeBone(), armL: mkFakeBone(), armR: mkFakeBone(),
    legL: mkFakeBone(), legR: mkFakeBone()};
  if (withG01Flower) {
    b.flower = mkFakeBone();
    b.hip = mkFakeBone();
  }
  return b;
}
function injectIdleRows() {
  const parts = A.advTownIdleState().parts;
  parts.length = 0;
  /* V01 广场南入口(79,94) 面南 yaw=pi · G01 巡逻首角(66,66) 面东 yaw=-pi/2
     (townYawOfFace 口径: 前向 (-sin,·,-cos)); 动物三只按各自氛围锚。 */
  parts.push(mkIdleRow('V01', 'humanoid', humanoidBones(false), 79, 94, Math.PI));
  parts.push(mkIdleRow('G01', 'humanoid', humanoidBones(true), 66, 66, -Math.PI / 2));
  parts.push(mkIdleRow('A01', 'bird',
      {head: mkFakeBone(), tail: mkFakeBone(), legR: mkFakeBone(), legL: mkFakeBone()},
      105, 79, -Math.PI / 2));
  parts.push(mkIdleRow('A02', 'cat',
      {head: mkFakeBone(), tail: mkFakeBone(), legR: mkFakeBone(), legL: mkFakeBone()},
      56, 47, 0));
  parts.push(mkIdleRow('A03', 'llama',
      {head: mkFakeBone(), neck: mkFakeBone(), legR: mkFakeBone(), legL: mkFakeBone()},
      53, 98, Math.PI));
  /* 远端对照 humanoid: 注视距离外头恒回正 */
  parts.push(mkIdleRow('V99', 'humanoid', humanoidBones(false), 200, 200, 0));
  return parts;
}
function readIdleRow(row) {
  const bones = {};
  for (const k of Object.keys(row.bones)) {
    bones[k] = {rx: row.bones[k].rotation.x, ry: row.bones[k].rotation.y,
      rz: row.bones[k].rotation.z};
  }
  return {headYaw: row.headYaw, rootY: row.root.position.y, bones};
}

test('案卷③ idle 消费机挂点在位 + 空账安全幂等(离镇/未进镇零炸)', () => {
  bridgeIdleFns();
  mem.clear();
  freshInit();
  assert.strictEqual(typeof A.advTownNpcIdleTick, 'function',
      'advTownNpcIdleTick 未落实现(案卷③红本体: idle 消费机缺席)');
  assert.strictEqual(typeof A.advTownIdleState, 'function',
      'advTownIdleState 未落实现(案卷③红本体: 注入式验收缝缺席)');
  A.advSetDim('town');
  const st = A.advTownIdleState();
  assert.deepStrictEqual(Object.keys(st).sort(), ['parts', 't'],
      'advTownIdleState 恰二键 {t, parts}');
  assert.strictEqual(st.t, 0, '初始相位 0');
  assert.strictEqual(st.parts.length, 0,
      '空账(town-npc 摆放链缺席沙盒)——消费机旁路不建账');
  /* 空账连调三次: 幂等零炸, t 不累计 */
  A.advTownNpcIdleTick(1 / 60);
  A.advTownNpcIdleTick(1 / 60);
  A.advTownNpcIdleTick(1 / 60);
  assert.strictEqual(A.advTownIdleState().t, 0, '空账不累计相位(旁路幂等)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('案卷③ 注入式行为: 全员形态逐帧生效 · 头转收敛+注视门 · dt 确定性重放', () => {
  idleImplGuard();
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const parts = injectIdleRows();
  globalThis.pos.x = 83; globalThis.pos.y = 24; globalThis.pos.z = 94; /* V01 正东 4 格 */
  const dt = 1 / 60;
  for (let i = 0; i < 300; i++) A.advTownNpcIdleTick(dt); /* 5 秒 */
  const t = A.advTownIdleState().t;
  closeTo(t, 5, 1e-9, '注入 dt 逐帧累计=300×1/60(相位账=dt 和, 零墙钟)');
  const v01 = parts[0];
  closeTo(v01.headYaw, 1.0, 1e-9,
      'V01 头转收敛到 +HEAD_YAW_MAX=1.0(面南身体, 玩家在东=rel +90° 越角域, ' +
      '钳到边界——原版期望 +π/2 与角域钳自相矛盾, 与纯面②同款裁定修正)');
  /* 假骨柄形状是 {rotation:{x,y,z}}(mkFakeBone), 原版直取 .rx/.ry/.rz 是
     装具形状笔误(undefined 恒不等), 首次真执行即暴露——已裁定修正 */
  assert.strictEqual(v01.bones.head.rotation.y, v01.headYaw,
      '头骨 ry=headYaw 账(apply 直写)');
  const pose = globalThis.townNpcIdlePose;
  closeTo(v01.bones.armL.rotation.x,
      pose(t + v01.off, 'humanoid').armSwing, 1e-12,
      'V01 左臂=pose(t+错峰相位).armSwing(相位累计+错峰+apply 三链对账)');
  assert.strictEqual(v01.bones.armR.rotation.x, -v01.bones.armL.rotation.x,
      'V01 右臂反相');
  const g01 = parts[1];
  assert.strictEqual(g01.bones.flower.rotation.x, 0, 'G01 flower 骨零转(红线)');
  assert.strictEqual(g01.bones.flower.rotation.y, 0, 'G01 flower 骨零转(红线)');
  assert.strictEqual(g01.bones.flower.rotation.z, 0, 'G01 flower 骨零转(红线)');
  closeTo(g01.bones.armL.rotation.x, pose(t + g01.off, 'humanoid').armSwing, 1e-12,
      'G01 臂摆照常(铁傀儡 humanoid 骨架)');
  const a01 = parts[2];
  closeTo(a01.bones.head.rotation.x, pose(t + a01.off, 'bird').headPitch, 1e-12,
      'A01 啄地点头=pose.headPitch(形态表: bird)');
  const a02 = parts[3];
  closeTo(a02.bones.tail.rotation.y, pose(t + a02.off, 'cat').tailYaw, 1e-12,
      'A02 尾慢摆=pose.tailYaw(形态表: cat)');
  const a03 = parts[4];
  closeTo(a03.bones.neck.rotation.x, pose(t + a03.off, 'llama').neckPitch, 1e-12,
      'A03 低头啃草=pose.neckPitch(形态表: llama)');
  const v99 = parts[5];
  assert.strictEqual(v99.headYaw, 0, '远端对照(200,200)注视距离外头恒 0(不扭头)');
  /* dt 确定性重放: 同 dt 序列从复位态重放, 逐骨逐帧读数 deepEqual */
  const snap = parts.map(readIdleRow);
  parts.length = 0;
  A.advTownNpcIdleTick(dt); /* 空账一拍=相位账复位(自愈) */
  assert.strictEqual(A.advTownIdleState().t, 0, '空账拍后相位复位');
  const again = injectIdleRows();
  globalThis.pos.x = 83; globalThis.pos.z = 94;
  for (let i = 0; i < 300; i++) A.advTownNpcIdleTick(dt);
  assert.deepStrictEqual(again.map(readIdleRow), snap,
      '同 dt 序列重放逐骨逐帧一致(确定性: 零随机零墙钟)');
  A.advSetDim('overworld');
  AdventureMode.cleanup();
});

test('案卷③ 注视距离门回正 · 离镇清 idle 账 · 非镇维度零消费', () => {
  idleImplGuard();
  mem.clear();
  freshInit();
  A.advSetDim('town');
  const parts = injectIdleRows();
  const v01 = parts[0];
  globalThis.pos.x = 83; globalThis.pos.y = 24; globalThis.pos.z = 94;
  for (let i = 0; i < 100; i++) A.advTownNpcIdleTick(1 / 60);
  closeTo(v01.headYaw, 1.0, 1e-9,
      '近距收敛后头钳在 +HEAD_YAW_MAX=1.0 边界(前置; 原版 |headYaw|>1 在钳域下' +
      '不可达=纯面②同款裁定修正)');
  globalThis.pos.x = 130; globalThis.pos.z = 130; /* 出注视距离 */
  for (let i = 0; i < 200; i++) A.advTownNpcIdleTick(1 / 60);
  closeTo(v01.headYaw, 0, 1e-9, '出注视距离后头缓回正(目标 0 限步收敛)');
  /* 离镇: idle 账随 advTownPuppetsLeave 同节拍清(空账零残留) */
  A.advSetDim('overworld');
  assert.strictEqual(A.advTownIdleState().parts.length, 0,
      '离镇清 idle 账(离镇弃机同链, 骨柄引用零残留)');
  assert.strictEqual(A.advTownIdleState().t, 0, '离镇相位账复位');
  /* 非镇维度: 注入账也不消费(维度门在消费前) */
  injectIdleRows();
  for (let i = 0; i < 5; i++) A.advTownNpcIdleTick(1 / 60);
  const st = A.advTownIdleState();
  assert.strictEqual(st.t, 0, '非镇维度不累计相位');
  for (const row of st.parts) {
    for (const k of Object.keys(row.bones)) {
      assert.strictEqual(row.bones[k].rotation.x, 0, '非镇维度骨零消费(' + row.id + '.' + k + ')');
    }
  }
  AdventureMode.cleanup();
});

/* ============================================================
   ============ PO 实屏验收缺陷修复票红测(树 3c89723) ============
   案②: NPC 跨模式残留——镇内 AdventureMode.cleanup() 不清场
        (会话复位表只归维度相位, 不摘傀儡), 傀儡渗入体验馆;
   案④: 镇民「可拆解」穿体误挖——体素射线对 puppet mesh 不可见,
        视线穿傀儡盒即挖穿身后/脚下块(SM 三候选根因全源码否,
        真路径=第四条, 判据见票文)。
   ============================================================ */

/* ---------- 案②④装具扩装(红方报备, T-NPC-12 §6.3③ 装具修订先例
    口径): 惰性臂装——镇民摆放链三件+假 scene 收进 poArm(), 本票各测试
    开跑时自装自治。理由(两害并防):
    ① 既有「腹地雾距」测试 :4511-4525 自装 scene 后 delete 防渗漏
       (装→断言→delete 先例), 模块级安装会被它摘走(全量跑实测)——
       每测试重挂即免疫;
    ② 本票测试排在文件尾, 惰性臂装让既有测试全程跑在零装具
       基线(摆放链 typeof 守卫照旧跳过), 漂移面按构造归零。
    adventure.js 在本文件为 Node 域 require(:410), 全局名解析落
    globalThis——摆放链两件按 index.html 加载序镜像: town-npc-registry
    (TOWN_NPCS) → town-npc(mkTownNpcPuppet/placeTownNpc); anchorOf/
    TOWN_NPC_ANCHORS/mkTownTargets/townYawOfFace 已由 :48-63 T-SEAM-05
    块与 :388 dims-core 铺好。MobLookKit 以最小假桩替身(mkTownNpcPuppet
    唯一消费面=MobLookKit.puppet; placeTownNpc 唯一触面=root.position.set)。
    假 scene 记账账本直曝供测试清点; root 带 __poNpcPuppet 标(断言面)。 */
const PO_SCENE_CHILDREN = [];
function poArm() {/* 幂等臂装: 摆放链三件 + 假 scene, 并清零账本 */
  globalThis.MobLookKit = {
    puppet() {
      return {root: {position: {set() {}}, __poNpcPuppet: true}, bones: {}};
    },
  };
  Object.assign(globalThis, require('../js/town-npc-registry.js'));
  Object.assign(globalThis, require('../js/town-npc.js'));
  /* 合并收尾(po-accept-fix⊕po-idle-fix 同进程, 集成线裁定): poArm 镜像
     index.html 镇民链生产装载序补挂 TOWN_UI_PARAMS——③案卷 idle tick
     生产路径(advTownNpcIdleTick)对非空傀儡账调 townNpcIdleHeadTarget,
     参数懒解析缺席即抛(③票设计, 不静默)。假傀儡 bones={} 空骨走缺骨
     容差零写, 本装具断言面(scene 清点/蓄力/挖掘)零语义变化。 */
  globalThis.TOWN_UI_PARAMS = require('../js/town-ui-core.js').TOWN_UI_PARAMS;
  globalThis.scene = {
    children: PO_SCENE_CHILDREN,
    add(o) {
      PO_SCENE_CHILDREN.push(o);
    },
    remove(o) {
      const i = PO_SCENE_CHILDREN.indexOf(o);
      if (i >= 0) PO_SCENE_CHILDREN.splice(i, 1);
    },
  };
  PO_SCENE_CHILDREN.length = 0;
  return PO_SCENE_CHILDREN;
}
const poNpcRootsInScene = () => PO_SCENE_CHILDREN.filter((c) => c.__poNpcPuppet).length;
let PoTownUi = null; /* 案②-B: town-ui 适配层(红期容忍装载, town-ui.test.js 同款) */
try {
  PoTownUi = require('../js/town-ui.js');
} catch {
  PoTownUi = null;
}

/* ---------- 案②-B 专用窄桩: 带监听记录的文档桩 + 类名递归寻件
    (town-ui.test.js fakeDoc/dlgElOf 同形; 元素工厂仍走 mkEl 单源) ---------- */
function poFakeDoc() {
  const body = mkEl('body');
  const listeners = {};
  return {
    body,
    createElement: (tag) => mkEl(tag),
    getElementById: () => null,
    addEventListener: (type, fn) => {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    removeEventListener: (type, fn) => {
      const list = listeners[type] || [];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    },
    fire: (type, evt) => {
      for (const fn of (listeners[type] || []).slice()) fn(evt || {});
    },
  };
}
function poFindByClass(root, cls) {
  if (root.classList && root.classList.contains(cls)) return root;
  for (const c of root.children || []) {
    const hit = poFindByClass(c, cls);
    if (hit) return hit;
  }
  return null;
}

test('PO②-A 跨模式残留守门: 镇内 cleanup() 清场 — scene 傀儡摘净 · 弃机 · 傀儡账回空 · 源形状挂镇清场链', () => {
  mem.clear();
  freshInit();
  poArm();
  A.advSetDim('town');
  assert.ok(A.advTownState().targets, '前置: 进镇建机');
  assert.strictEqual(A.advTownState().puppets.length, 14, '前置: 傀儡账 14 行');
  assert.strictEqual(poNpcRootsInScene(), 14, '前置: scene 挂 14 傀儡 root');
  AdventureMode.cleanup(); /* PO 复现路径: 镇内直接切模式, 不走 advSetDim 离镇链 */
  assert.strictEqual(poNpcRootsInScene(), 0,
      'cleanup 摘净 scene 傀儡(跨模式零残留, PO②本体)');
  assert.strictEqual(A.advTownState().targets, undefined,
      'cleanup 弃机(机器不渗下模式, 会话复位表只归维度相位的缺口半边)');
  assert.strictEqual(A.advTownState().puppets.length, 0, 'cleanup 傀儡账回空');
  /* 源形状(:5081 先例口径): cleanup 体挂镇清场链(advSetDim 离镇链同源) */
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const head = src.indexOf('  cleanup() {');
  const next = src.indexOf('  update(dt) {', head);
  assert.ok(head >= 0 && next > head, 'cleanup 函数体可定位');
  assert.ok(src.slice(head, next).indexOf('advTownPuppetsLeave') >= 0,
      'cleanup 体内挂镇清场(advTownPuppetsLeave, 离镇链 :2413 同源三行)');
});

test('PO②-B 衍生缝: 会话中切模式(cleanup 弃机)→ town-ui sync 掉机 defer 收口 — 卡态复原+面板 idle+HUD 收敛', () => {
  assert.ok(PoTownUi, '前置: js/town-ui.js 可装载');
  mem.clear();
  freshInit();
  poArm();
  A.advSetDim('town');
  assert.ok(A.advTownState().targets, '前置: 进镇建机(机器在位)');
  const doc = poFakeDoc();
  const spoken = [];
  const pending = [];
  const pages = [];
  const entry = {/* town-ui.test.js DLG_TASK_SEEK 同形快照
      (形状=townInteractRegistry 快照同形, 锚=真 market 锚) */
    id: 'task:find-bread', kind: 'task', iconKey: 'find', label: '找面包',
    anchor: {x: 90, y: 24, z: 84}, state: 'active', sessionKind: 'seek',
    taskRef: 'task:find-bread'};
  const dl = Math.hypot(1.5, 4); /* 锚前 4 格 · 高 1.5 → 距 4.27 < 24 命中门内 */
  const cam = {/* 八键形状照 town-ui.test.js :1105 先例(cam 只用 origin/dir) */
    origin: {x: entry.anchor.x, y: entry.anchor.y + 1.5, z: entry.anchor.z + 4},
    dir: {x: 0, y: -1.5 / dl, z: -4 / dl},
    yaw: 0, pitch: 0, fovDeg: 90, aspect: 1, vw: 100, vh: 100};
  const ui = PoTownUi.mkTownUi({
    doc,
    machineRef: () => A.advTownState().targets || null, /* 壳层运行态直连(生产同源) */
    speech: {speak: (s) => spoken.push(String(s)), cancel() {}},
    timer: {
      set: (fn, ms) => {
        const h = {fn, ms};
        pending.push(h);
        return h;
      },
      clear: (h) => {
        const i = pending.indexOf(h);
        if (i >= 0) pending.splice(i, 1);
      },
    },
    showPage: (id) => pages.push(id),
    camRef: () => cam,
    hlSource: () => [entry],
    poseRef: () => ({x: entry.anchor.x, y: entry.anchor.y + 1,
      z: entry.anchor.z + 4, yaw: 0}),
    onInteract: () => {},
    sfx: () => {},
  });
  ui.sync(); /* 进镇挂载(首次对账) */
  doc.fire('mousemove', {}); /* hover 命中(事件驱动口径) */
  doc.fire('pointerdown', {});
  doc.fire('pointerup', {}); /* 点选开会话(完整点选链, :1478 先例同驱动) */
  assert.strictEqual(ui.cardState(), 'dialog-dimmed', '前置: 会话中(A 卡收敛)');
  AdventureMode.cleanup(); /* PO 复现: 残机不清 → UI 掉机感知靠本票弃机 */
  ui.sync(); /* 壳层每帧对账 */
  assert.strictEqual(ui.cardState(), 'idle-exploring',
      '掉机→defer 收会话(A 卡 deferred 复原, PO②衍生缝本体)');
  const panel = poFindByClass(ui.root, 'town-dlg-panel');
  assert.ok(panel, '会话面板构件在位');
  assert.strictEqual(panel.hidden, true, '面板收起');
  assert.strictEqual(panel.getAttribute('data-state'), 'idle', '会话态归零(idle)');
  assert.strictEqual(ui.root.hidden, true, 'HUD 容器收敛(leaveTown 既有语义)');
});

test('PO②-C 正控: 镇↔主世界往返照旧清场 · 镇内 cleanup 后重进不翻倍 · 主世界直接 cleanup 零炸零多余', () => {
  mem.clear();
  freshInit();
  poArm();
  A.advSetDim('town');
  assert.strictEqual(poNpcRootsInScene(), 14, '进镇 14');
  A.advSetDim('overworld');
  assert.strictEqual(poNpcRootsInScene(), 0, '离镇照旧清(既有离镇链, :3049 幂等守卫不回归)');
  A.advSetDim('town');
  assert.strictEqual(poNpcRootsInScene(), 14, '重进重摆 14(往返不翻倍)');
  AdventureMode.cleanup(); /* 镇内 cleanup(清场本体由 ②-A 锁, 此处驱动残账场景) */
  freshInit(); /* cleanup 残账零串场: 再走一轮完整往返 */
  poArm();
  A.advSetDim('town');
  assert.strictEqual(poNpcRootsInScene(), 14, 'cleanup 后再进镇仍 14(账不叠)');
  A.advSetDim('overworld');
  AdventureMode.cleanup(); /* 主世界直接 cleanup: 镇外路径零炸零多余动作 */
  assert.strictEqual(poNpcRootsInScene(), 0, '主世界 cleanup 零傀儡动作(不误伤)');
});

/* ---------- 案④装具: 靶场构造(进镇+净空走廊+摆靶石+可切换瞄准
    rig)。几何全部自锚点表运行时派生(anchorOf('npc:v01') 单源, 不钉
    地图字面): eye=(锚+0.06, 锚+2.5, 锚−2.5) · 靶石 B=(锚, 锚+2,
    锚+2)(视线穿 v01 傀儡盒后命中) · 对照石 C=(锚+2, 锚+2, 锚+2)
    (视线不穿任何傀儡盒)。石头 id=3 木镐 1.125s(徒手 tier1 不掉落
    不起蓄力, T12 断言在册); 60×0.15=9s ≫ 蓄力窗 ---------- */
function poTownGun() {
  A.advSetDim('town');
  const a = anchorOf('npc:v01');
  for (let x = a.x; x <= a.x + 3; x++) {/* 视线走廊净空(含 B/C 落位列) */
    for (let y = a.y + 1; y <= a.y + 3; y++) {
      for (let z = a.z - 3; z <= a.z + 3; z++) {
        api.worldCells[(y * D + z) * W + x] = 0;
      }
    }
  }
  const B = {x: a.x, y: a.y + 2, z: a.z + 2};
  const C = {x: a.x + 2, y: a.y + 2, z: a.z + 2};
  api.worldCells[(B.y * D + B.z) * W + B.x] = 3;
  api.worldCells[(C.y * D + C.z) * W + C.x] = 3;
  const eye = {x: a.x + 0.06, y: a.y + 2.5, z: a.z - 2.5};
  const faceB = {x: B.x + 0.5, y: B.y + 0.5, z: B.z - 0.5}; /* B 的 −z 面心 */
  const faceC = {x: C.x + 0.5, y: C.y + 0.5, z: C.z - 0.5};
  const line = (f) => {
    const dx = f.x - eye.x;
    const dy = f.y - eye.y;
    const dz = f.z - eye.z;
    const l = Math.hypot(dx, dy, dz);
    return {origin: {x: eye.x, y: eye.y, z: eye.z},
      dir: {x: dx / l, y: dy / l, z: dz / l}};
  };
  let which = 'B';
  globalThis.camera = {}; /* 准星 fake(aimDownAt :1161 先例同口径) */
  globalThis.CameraRig = {aim: () => line(which === 'B' ? faceB : faceC)};
  return {a, B, C, eye, faceB, faceC, lineB: line(faceB), lineC: line(faceC),
    aimAt(w) {
      which = w;
    }};
}
function poLerp(p, q, t) {/* 线段采样点(穿盒断言: eye→面心 ×t) */
  return {x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t};
}

test('PO④-1 穿体守门: 视线穿镇民傀儡盒指靶石 — onMouse(0) 不起蓄力 · 到时窗后靶石完好 · 傀儡账无扰', () => {
  mem.clear();
  freshInit();
  poArm();
  holdOnly('pick_wood', 1, 120);
  const g = poTownGun();
  const hitB = api.raycastVoxel(g.lineB.origin, g.lineB.dir, PLAYER.reach);
  assert.ok(hitB && hitB.x === g.B.x && hitB.y === g.B.y && hitB.z === g.B.z,
      '前置: 体素射线命中靶石 B(几何真值, 非同义反复)');
  const row = A.advTownState().puppets.find((p) => p.id === 'V01');
  assert.ok(row, '前置: v01 傀儡在账');
  const mid = poLerp(g.eye, g.faceB, 0.6);
  const midInBox = mid.x >= row.x - 0.5 && mid.x <= row.x + 0.5 &&
      mid.y >= row.y && mid.y <= row.y + 2 &&
      mid.z >= row.z - 0.5 && mid.z <= row.z + 0.5;
  assert.ok(midInBox,
      '前置: 视线段穿 v01 傀儡盒(×0.6 采样点入盒, 傀儡账单源)');
  AdventureMode.onMouse(0, hitB);
  assert.strictEqual(A.advMine.down, false,
      '穿体点击=镇民命中豁免: 不起蓄力(PO④本体)');
  for (let i = 0; i < 60; i++) AdventureMode.update(0.15);
  assert.strictEqual(cell(g.B.x, g.B.y, g.B.z), 3, '靶石 B 完好(豁免持续, 未破坏)');
  assert.strictEqual(A.advTownState().puppets.length, 14, '傀儡账无扰(14 在场)');
  clearAim();
});

test('PO④-2 按住漂移: 按住中准星扫过镇民换靶 — 每帧喂点豁免熄火不跟挖(松手态熄火既有 place-kit :362, 按住态为本票)', () => {
  mem.clear();
  freshInit();
  poArm();
  holdOnly('pick_wood', 1, 120);
  const g = poTownGun();
  g.aimAt('C');
  const hitC = api.raycastVoxel(g.lineC.origin, g.lineC.dir, PLAYER.reach);
  assert.ok(hitC && hitC.x === g.C.x && hitC.y === g.C.y && hitC.z === g.C.z,
      '前置: C 线命中对照石 C');
  for (const p of A.advTownState().puppets) {
    assert.ok(Math.hypot(p.x - g.C.x, p.z - g.C.z) >= 2.5,
        '前置: C 与全体傀儡水平距≥2.5(对照线无穿盒歧义: ' + p.id + ')');
  }
  AdventureMode.onMouse(0, hitC);
  AdventureMode.onHold(true); /* 桌面按住(触屏连挖同标志, :1863 先例) */
  AdventureMode.update(0.15);
  AdventureMode.update(0.15);
  assert.ok(A.advMine.t > 0, '前置: C 蓄力已起步(进度>0)');
  g.aimAt('B'); /* 按住中扫到 B 线(穿 v01 盒) */
  AdventureMode.update(0.15);
  assert.strictEqual(A.advMine.down, false,
      '穿盒喂点=豁免熄火(按住不跟挖过镇民, PO④按住半边)');
  for (let i = 0; i < 59; i++) AdventureMode.update(0.15);
  assert.strictEqual(cell(g.B.x, g.B.y, g.B.z), 3, 'B 完好(豁免贯穿整个按住窗)');
  AdventureMode.onHold(false);
  clearAim();
});

test('PO④-3 正控: 无傀儡遮挡靶石照常挖穿(豁免不误伤普通挖掘)', () => {
  mem.clear();
  freshInit();
  poArm();
  holdOnly('pick_wood', 1, 120);
  const g = poTownGun();
  g.aimAt('C');
  const hitC = api.raycastVoxel(g.lineC.origin, g.lineC.dir, PLAYER.reach);
  assert.ok(hitC, '前置: C 线命中');
  AdventureMode.onMouse(0, hitC);
  for (let i = 0; i < 60 && cell(g.C.x, g.C.y, g.C.z) !== 0; i++) {
    AdventureMode.update(0.15);
  }
  assert.strictEqual(cell(g.C.x, g.C.y, g.C.z), 0,
      'C 照常挖穿(木镐 1.125s, 60 帧富余; 触屏单击本块完成即停)');
  clearAim();
});

/* ============ T-SPINNER-LEAK: 风车叶片 mesh 不跨场(离场清场清单) ============
   票面病灶: 进过一次小镇后, 叶片 mesh(townBuild spinner case 挂全局 scene 根 +
   SpinnerCore.register)残留到所有地图持续旋转——清场唯一生产调用点在
   townBuild(只防重建场重复注册), 离场共通清单 advSceneLeave 清了
   beams/flames/saplings/entities 独缺 spinner。修复方向: SpinnerCore.drain +
   scene.remove + dispose 挂进 advSceneLeave(与 advBeamsClear「旧世界的束不
   跨场」同原则); townBuild 现存 drain 保留作重入护栏。
   装具: 真 SpinnerCore(require 单例)+哑 THREE(mkSpinnerMesh 消费面, dispose
   记账)+记账 scene——spinner case 三守卫全开, 走真 townBuild→spinner case
   注册链(非等价直注); 桩挂宿主 global(conventions §7.1 条 3), finally 摘除。 */

test('T-SPINNER-LEAK 离场排空: 进镇真注册叶片后出镇, advSceneLeave 排空 SpinnerCore 注册表 ' +
    '+ scene.remove + geometry/material dispose · 切图零残留 · 重进镇链路照常', () => {
  mem.clear();
  const {SpinnerCore} = require('../js/spinner-core.js'); /* 引擎真件(鸭子类型哑 mesh, spinner-core.test.js 同约定) */
  const geoDisposed = [];
  const matDisposed = [];
  const removed = [];
  const spawned = []; /* THREE.Mesh 构造账=叶片 mesh 全集(仅 mkSpinnerMesh 消费此桩;
      傀儡 root 走 MobLookKit 桩, PO 段粘性安装的摆放链在场也不混账) */
  try {
    /* 旋转三桩只在本测试在场(conventions §7.1 条 3: 桩挂宿主 global);
       BufferGeometry/Mesh 带 rotation——哑对象消费面=rotation[axis]+dispose */
    globalThis.SpinnerCore = SpinnerCore;
    globalThis.THREE = {
      BufferGeometry: function() {
        this.setAttribute = (name, attr) => {
          this[name] = attr;
        };
        this.computeBoundingSphere = () => {};
        this.dispose = () => geoDisposed.push(this);
      },
      Float32BufferAttribute: function(array, itemSize) {
        this.array = array;
        this.itemSize = itemSize;
      },
      MeshBasicMaterial: function(params) {
        Object.assign(this, params);
        this.dispose = () => matDisposed.push(this);
      },
      Mesh: function(geometry, material) {
        this.geometry = geometry;
        this.material = material;
        this.position = {set() {}};
        this.rotation = {x: 0, y: 0, z: 0};
        spawned.push(this);
      },
    };
    globalThis.scene = {add: () => {}, remove: (o) => removed.push(o)};
    SpinnerCore.drain(); /* 表态隔离(require 单例, 进程内跨测试共享) */
    freshInit();
    /* 进镇(切界唯一入口直达, T-SEAM-03 同款): 行 build→townBuild→spinner case
       全真链——mkSpinnerMesh 产真哑 mesh, scene.add + SpinnerCore.register */
    A.advSetDim('town');
    assert.strictEqual(A.advNetherState().dim, 'town', '前提: 在镇维度');
    assert.ok(spawned.length >= 1, '前提: 进镇建上叶片 mesh(spinner case 走通), 实建 ' + spawned.length);
    SpinnerCore.tickSpinners(0.5); /* 步进半秒: 注册表活的实证(此刻未排水) */
    for (const m of spawned) {
      assert.ok(m.rotation.x !== 0 || m.rotation.z !== 0,
          '前提: 叶片注册在册且 tick 写 rotation(axis 白名单 x|z)');
    }
    /* 出镇(离场共通清单 advSceneLeave 的生产入口之一, T6 同款) */
    A.advSetDim('overworld');
    assert.strictEqual(A.advNetherState().dim, 'overworld', '前提: 已出镇');
    /* ① 注册表排空: 出镇后注册表恒空(main.js tickSpinners 对空表自然 no-op) */
    assert.strictEqual(SpinnerCore.drain().length, 0,
        '①出镇排空 SpinnerCore 注册表(孤儿叶片根除)');
    /* ② mesh 卸载: 进镇建上的每片叶已 scene.remove(引用一一对应)+双 dispose */
    assert.ok(spawned.every((m) => removed.includes(m)),
        '②进镇建上的叶片 mesh 已 scene.remove(引用一一对应, 实摘 ' +
        spawned.filter((m) => removed.includes(m)).length + '/' + spawned.length + ')');
    assert.ok(spawned.every((m) => geoDisposed.includes(m.geometry)),
        '②geometry.dispose 每片叶到位');
    assert.ok(spawned.every((m) => matDisposed.includes(m.material)),
        '②material.dispose 每片叶到位');
    /* 跨图残留症状锁(票面: 进过一次镇, 每张地图都转): 出镇后切图, 注册表保持空 */
    A.advSetMap('desert');
    A.advSetMap('home', A.ADV.spawn);
    assert.strictEqual(SpinnerCore.drain().length, 0, '切图后注册表仍空(跨图零残留)');
    /* 重进镇链路照常(townBuild 重入护栏与离场排空共存零冲突): 新进场新叶新注册 */
    const before = spawned.length;
    A.advSetDim('town');
    assert.ok(spawned.length > before, '重进镇重新挂叶建场(新建场链路未被排空误伤)');
    SpinnerCore.tickSpinners(0.5);
    for (const m of spawned.slice(before)) {
      assert.ok(m.rotation.x !== 0 || m.rotation.z !== 0, '重进镇新叶重新注册在册');
    }
    A.advSetDim('overworld');
    assert.strictEqual(SpinnerCore.drain().length, 0, '再次出镇再次排空(离场清单幂等)');
  } finally {
    delete globalThis.THREE;
    delete globalThis.scene;
    delete globalThis.SpinnerCore;
    SpinnerCore.drain(); /* 单例表态复位(同文件后续测试零残留) */
  }
});

/* ============ U4 镇域保护判据(T2b)· 行为面三缝接线(架构方案 §3.2) ============
   装态: 镇维度直达(A.advSetDim('town') 切界唯一入口先例); 话术/TNT/放置缝均
   纯 seam 直触(:4512 hardText 直触先例), 镇墙圈几何由 T1a+T2 已落 TOWN_MAP
   单源。镇维度门=行身份比对(advDimRow(advDim)===ADV_TOWN_DIM_ROW, 壳层零
   town 字面特判守门红线, dims-core 在册)——镇态 advMap 保持 'home'(T6 维度
   期间不动), advMap==='town' 是死门, 三缝接线禁用该形态。 */

test('U4 话术缝: 镇态镇域命中出镇域话术(先于 home 方位分支——零误中沙丘/雾塘) · 不在保静默 · 镇态零 home 判据误中 · home 态既有话术零漂移', () => {
  A.advSetDim('town');
  /* 镇墙圈在保格 → 镇域话术(非空, 且零 home 四向文案特征——镇判据先于
     home 方位分支, 票面验收「不误中 home 沙丘/雾塘」) */
  for (const [x, y, z, what] of [
    [60, 25, 128, '南墙身'], [60, 24, 128, '南垫层'], [31, 25, 64, '西墙身'],
    [31, 27, 32, '西接头柱顶'], [78, 29, 129, '门额牌'], [128, 26, 90, '东墙身']]) {
    const t = A.advMineHardText(13, x, y, z);
    assert.ok(t.length > 0, '镇域命中非空: ' + what + ' (' + x + ',' + y + ',' + z + ')');
    assert.ok(!t.includes('沙丘') && !t.includes('雾塘') && !t.includes('雪冻') && !t.includes('栅栏'),
        '镇话术零误中 home 方位文案(' + x + ',' + y + ',' + z + '): ' + t);
  }
  /* 不在保格 → 静默(柱帽/净空/镇内普通格/y 域外) */
  for (const [x, y, z] of [[31, 27, 128], [78, 26, 129], [79, 25, 100], [60, 23, 128]]) {
    assert.strictEqual(A.advMineHardText(13, x, y, z), '',
        '不在保静默(' + x + ',' + y + ',' + z + ')');
  }
  /* 镇态零 home 判据误中(pier/翼墙域窗遍历——镇态坐标不喂 home 几何判据,
     早返形态规格: 镇态话术缝只消费镇判据, home 高度场/方位桶对镇坐标零误判) */
  for (let x = 14; x <= 20; x++) {
    for (let z = 29; z <= 31; z++) {
      for (let y = 24; y <= 28; y++) {
        const t = A.advMineHardText(13, x, y, z);
        assert.ok(!t.includes('雾塘') && !t.includes('雪冻') && !t.includes('沙丘') && !t.includes('栅栏'),
            '镇态零 home 话术误中(' + x + ',' + y + ',' + z + '): ' + t);
      }
    }
  }
  /* home 态回归(分支重排零漂移锁): 南沙/西雾塘/东界三向既有话术照旧非空 */
  A.advSetDim('home');
  const topY = (x, z) => AdventureCore.ADV_GROUND + AdventureCore.advHeightAt(x, z);
  assert.ok(A.advMineHardText(api.B_SANDSTONE, 80, topY(80, 145), 145).length > 0,
      'home 南沙话术照旧(分支重排零漂移)');
  assert.ok(A.advMineHardText(api.B_WATER, 15, topY(15, 80), 80).length > 0,
      'home 西雾塘话术照旧(分支重排零漂移)');
  assert.ok(A.advMineHardText(5, 157, topY(157, 81) + 1, 81).length > 0,
      'home 东界话术照旧(分支重排零漂移)');
  assert.strictEqual(A.advMineHardText(13, 60, 25, 128), '',
      'home 态镇墙坐标格零误触镇分支(判据各归各维度)');
});

test('U4 TNT 缝: advEdgeTntProtected 镇维度同守(挂点在位) · 在保 true/不在保 false · home 态零漂移', () => {
  assert.strictEqual(typeof A.advEdgeTntProtected, 'function',
      'advEdgeTntProtected 挂点在位(测试挂点纪律, advMineHardText 挂点先例)');
  A.advSetDim('town');
  for (const [x, y, z, what] of [
    [60, 25, 128, '南墙身'], [31, 24, 64, '西垫层'], [31, 27, 32, '西接头柱顶'],
    [78, 29, 129, '门额牌']]) {
    assert.ok(A.advEdgeTntProtected(x, y, z), '镇 TNT 在保: ' + what + ' (' + x + ',' + y + ',' + z + ')');
  }
  for (const [x, y, z] of [[31, 27, 128], [78, 26, 129], [79, 25, 100]]) {
    assert.ok(!A.advEdgeTntProtected(x, y, z), '镇 TNT 不在保(' + x + ',' + y + ',' + z + ')');
  }
  A.advSetDim('home');
  assert.ok(!A.advEdgeTntProtected(79, 25, 100), 'home 态普通格 false(零漂移)');
  assert.strictEqual(A.advEdgeTntProtected(60, 25, 128),
      typeof advEdgeProtectedAt === 'function' && advEdgeProtectedAt(60, 25, 128),
      'home 态同坐标=home 判据语义(镇判据不越界, 维度门形态照抄)');
});

test('U4 放置缝: advTownPlaceGuardAt 镇守卫(挂点在位) · 在保 true · 净空/柱帽/普通 false · home 态零误伤', () => {
  assert.strictEqual(typeof A.advTownPlaceGuardAt, 'function',
      'advTownPlaceGuardAt 挂点在位(镇侧放置守卫具名提取, placeGuard OR 并列缝)');
  A.advSetDim('town');
  for (const [x, y, z, what] of [
    [60, 25, 128, '南墙身'], [31, 24, 64, '西垫层'], [31, 27, 32, '西接头柱顶'],
    [76, 25, 129, '门柱'], [78, 29, 129, '门额牌']]) {
    assert.ok(A.advTownPlaceGuardAt(x, y, z), '镇放置守卫在保: ' + what + ' (' + x + ',' + y + ',' + z + ')');
  }
  for (const [x, y, z] of [[77, 25, 129], [31, 27, 128], [79, 25, 100]]) {
    assert.ok(!A.advTownPlaceGuardAt(x, y, z), '镇放置守卫不在保(' + x + ',' + y + ',' + z + ')');
  }
  A.advSetDim('home');
  for (const [x, y, z] of [[60, 25, 128], [31, 25, 64], [79, 25, 100]]) {
    assert.ok(!A.advTownPlaceGuardAt(x, y, z),
        'home 态镇守卫恒 false(' + x + ',' + y + ',' + z + ')');
  }
});
/* ---------- 篝火 T-C5: 存档与口径(campfire-spec §3.8/§4/§6 红线 7) ----------
   台账档键(campfires, 只记燃烧态) + 重放对账(缺账补满/僵账核销/非法拒收) +
   重进续烧(整刻零漂) + 气流重注册。对账落点四处(init/切图/切界×2)由本文件
   init 路径与 adventure-nether 跨图段分头罩。 */

/* 相邻两格草地净空(T-C5 对账/双火测试布景: 两燃块)——基座确定性建场,
   freshInit 前后扫格结果一致 */
function findTwoGrassSpots() {
  for (let x = 3; x < W - 1; x++) {
    for (let z = 3; z < D; z++) {
      if (cell(x, 24, z) === 1 && cell(x, 25, z) === 0 &&
          cell(x + 1, 24, z) === 1 && cell(x + 1, 25, z) === 0) {
        return [{x, z}, {x: x + 1, z}];
      }
    }
  }
  throw new Error('找不到相邻双草地净空');
}

test('T-C5 存档往返: 放置→亏刻→cleanup 落盘 campfires 档键 → 重进台账恢复续烧(非重置, 整刻零漂)', () => {
  mem.clear();
  freshInit();
  assert.ok(api.B_CAMPFIRE != null, '接线前置');
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 20; i++) AdventureMode.update(0.5); /* 亏 200 刻 */
  const k = spot.x + ',25,' + spot.z;
  assert.strictEqual(A.advCampfires.map.get(k).left, 5800, '前置: 亏 200 刻(余 5800)');
  AdventureMode.cleanup(); /* 落盘(journal payload campfires 键随 flush) */
  const saved = JSON.parse(mem.get('adventure_world_save'));
  assert.deepStrictEqual(saved.campfires, [[k, {left: 5800}]],
      'campfires 档键落地([[posKey,{left}]], 只记燃烧态, 刻数随存档)');
  freshInit(); /* 重进 */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '重进: 方块仍燃烧态(edits 重放)');
  assert.strictEqual(A.advCampfires.map.get(k).left, 5800,
      '台账恢复 5800(档键灌装, 非满时长重置——重进续烧口径)');
  for (let i = 0; i < 300; i++) AdventureMode.update(0.5); /* 再烧 3000 刻 */
  assert.strictEqual(A.advCampfires.map.get(k).left, 2800,
      '续烧零漂移: 5800−3000=2800 恰(§4 整刻域, 重进不重置不跳变)');
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '仍在燃(2800 刻远未燃尽)');
});

test('T-C5 熄灭态重进: 浇熄→档键空数组(只记燃烧态) → 重进熄灭态在+台账空 → 空手重燃满时长', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  holdOnly('campfire', 1);
  AdventureMode.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
  globalThis.editBlock(spot.x, 25, spot.z + 1, api.B_WATER);
  AdventureMode.update(0.5); /* 浇熄(T-C3 链) */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '前置: 浇熄(id 互换)');
  AdventureMode.cleanup();
  const saved = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(saved.campfires.length, 0, '熄灭态不进档(encode 清扫永不产 ≤0 残账)');
  freshInit(); /* 重进 */
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE_OUT, '重进: 熄灭态在(edits 重放同态)');
  assert.strictEqual(A.advCampfires.map.size, 0, '台账空(熄灭态零侧账)');
  holdOnly(null); /* 空手点击重燃(T-C3 先例) */
  AdventureMode.onMouse(2, {x: spot.x, y: 25, z: spot.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(cell(spot.x, 25, spot.z), api.B_CAMPFIRE, '重燃: 燃烧态落格');
  assert.strictEqual(A.advCampfires.map.get(spot.x + ',25,' + spot.z).left, 6000,
      '满时长重建(重燃=新的一炉, 非余量续算)');
});

test('T-C5 重放对账: 缺账燃块补满 6000 + 非法档条整条拒收(合法 keep 刻数原样)', () => {
  mem.clear();
  freshInit(); /* 建基座(确定性建场: 找格结果跨 init 稳定) */
  const spots = findTwoGrassSpots();
  const k1 = spots[0].x + ',25,' + spots[0].z;
  const k2 = spots[1].x + ',25,' + spots[1].z;
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({
    edits: {home: [[k1, api.B_CAMPFIRE], [k2, api.B_CAMPFIRE]]},
    campfires: [[k1, {left: 2500}], ['broken-key', {left: 100}], [k2 + ',', {left: -5}]],
  }));
  freshInit(); /* 重进: edits 重放两燃块 + 档键对账 */
  assert.strictEqual(cell(spots[0].x, 25, spots[0].z), api.B_CAMPFIRE, '燃块 k1 重放在场');
  assert.strictEqual(cell(spots[1].x, 25, spots[1].z), api.B_CAMPFIRE, '燃块 k2 重放在场');
  assert.strictEqual(A.advCampfires.map.get(k1).left, 2500, '合法条 keep(刻数原样, 非补满非重置)');
  assert.strictEqual(A.advCampfires.map.get(k2).left, 6000,
      '缺账燃块补满 6000(重放对账 plant——在世无账=满时长)');
  assert.strictEqual(A.advCampfires.map.size, 2,
      '非法档条整条拒收(垃圾键/负刻; 台账恰 2 条零夹带)');
});

test('T-C5 僵账核销: 档含条目而世界无燃块 → 重进对账 drop 删条(在账无世=核销)', () => {
  mem.clear();
  freshInit();
  const spot = findGrassSpot();
  const k = spot.x + ',25,' + spot.z;
  const kz = (spot.x + 3) + ',25,' + spot.z; /* 僵尸账: 无对应燃块 */
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({
    edits: {home: [[k, api.B_CAMPFIRE]]},
    campfires: [[k, {left: 4000}], [kz, {left: 4000}]],
  }));
  freshInit(); /* 重进 */
  assert.strictEqual(A.advCampfires.map.get(k).left, 4000, '在账在世: keep(对照组)');
  assert.ok(!A.advCampfires.map.has(kz) && cell(spot.x + 3, 25, spot.z) !== api.B_CAMPFIRE,
      '在账无世: 僵账核销 drop(台账删条, 世界不被凭空补块)');
  assert.strictEqual(A.advCampfires.map.size, 1, '核销后台账恰 1 条');
});

test('T-C5 气流重注册: 重进对账后 sim 注册数=燃烧态格数(readd 缝; 装具清场镜像生产, 残留必露馅)', () => {
  mem.clear();
  freshInit();
  const spots = findTwoGrassSpots();
  holdOnly('campfire', 2);
  AdventureMode.onMouse(2, {x: spots[0].x, y: 24, z: spots[0].z, nx: 0, ny: 1, nz: 0});
  AdventureMode.onMouse(2, {x: spots[1].x, y: 24, z: spots[1].z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(UPDRAFT_SIM.added.length, 2, '前置: 放置即注册(两格, T-C2 链)');
  AdventureMode.cleanup();
  freshInit(); /* loadScene 桩已镜像生产清场: sim 注册全清后重挂 */
  assert.strictEqual(UPDRAFT_SIM.added.length, 2,
      '重进对账后 sim 重注册恰 2(台账恢复≠注册恢复, readd 缝补注册)');
  const got = UPDRAFT_SIM.added.map((e) => e.x + ',' + e.y + ',' + e.z).sort();
  const want = [spots[0].x + ',25,' + spots[0].z, spots[1].x + ',25,' + spots[1].z].sort();
  assert.deepStrictEqual(got, want, '注册键=两燃烧格(presence 口径)');
  freshInit(); /* 再重进: 清场→重挂, 幂等不累加 */
  assert.strictEqual(UPDRAFT_SIM.added.length, 2, '再重进: 重注册仍恰 2(幂等, 残留注册即红)');
});

test('T-C5 fx 增项(C9 评审 SPEC-3 移交): 读档恢复特效句柄重开 — 存档含燃烧态→重进发射器在位; 熄灭态零特效照旧', () => {
  mem.clear();
  freshInit();
  const fx = A.advCampfireFx; /* C9 测试缝(advCampfires 同款导出)——缝缺席时本条首断言干净红 */
  assert.ok(fx && typeof fx.active === 'function',
      'advCampfireFx 经 adv 测试缝导出(句柄制, fx.open 幂等)');
  const spots = findTwoGrassSpots();
  holdOnly('campfire', 2);
  AdventureMode.onMouse(2, {x: spots[0].x, y: 24, z: spots[0].z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(fx.active(spots[0].x, 25, spots[0].z), true, '前置: 放置即燃发射器在位');
  AdventureMode.onMouse(2, {x: spots[1].x, y: 24, z: spots[1].z, nx: 0, ny: 1, nz: 0});
  globalThis.editBlock(spots[1].x, 25, spots[1].z + 1, api.B_WATER);
  AdventureMode.update(0.5); /* 第二格浇熄(一燃一熄双态布景) */
  assert.strictEqual(cell(spots[1].x, 25, spots[1].z), api.B_CAMPFIRE_OUT, '前置: 第二格浇熄');
  AdventureMode.cleanup();
  freshInit(); /* 读档重进: init 重放+对账完成后逐燃烧格重开 fx(§5.10 程序面) */
  assert.strictEqual(cell(spots[0].x, 25, spots[0].z), api.B_CAMPFIRE, '前置: 燃烧态恢复');
  assert.strictEqual(A.advCampfireFx.active(spots[0].x, 25, spots[0].z), true,
      '读档恢复: 燃烧格发射器在位(重开缝接线, 不钉速率——渐起语义归 C9)');
  assert.ok(A.advCampfireFx.emitters(spots[0].x, 25, spots[0].z), '发射器句柄在位(非裸布尔)');
  assert.strictEqual(cell(spots[1].x, 25, spots[1].z), api.B_CAMPFIRE_OUT, '前置: 熄灭态恢复');
  assert.strictEqual(A.advCampfireFx.active(spots[1].x, 25, spots[1].z), false,
      '熄灭态格零特效照旧(重开只认燃烧态)');
});

test('R5-A 切模式重入重挂特效场: 每次进场 init 都对 Fx 重挂 campfireField(main.js ' +
    'switchMode 序 cleanup→Fx.clear() 先摘场 — 挂场若只在模块顶层装载期一次, ' +
    '摘后无人重挂=篝火特效渲染场全灭不可自愈)', () => {
  /* 装配契约(T-C13-R5 A 区 §2.2 走查缺口): switchMode 单一收口序 =
     cleanup → Fx.clear() → clearWorld → 新模式 init(), Fx.clear 摘掉
     effects.js 全部特效场(含 campfireField 句柄)。campfireField 顶层
     装载期挂一次是装载期一次性语义, init 必须每进场自挂回场。
     本测只守「每进场必有挂场调用」; 同 fx 重挂的幂等单例句柄语义
     (防双绘双 sheet)归 effects-campfire-sheet.test.js R5-A 守门, 两测
     合取=切模式往返后恰一场一 sheet 自愈。 */
  const fieldCalls = () => calls.filter((c) => c[0] === 'fx:campfireField').length;
  freshInit();
  assert.ok(fieldCalls() >= 1,
      'init 后应有 campfireField 挂场调用(Fx.clear 摘场后 init 必须自挂) — ' +
      '现实现 init 零挂场调用, 切模式往返后篝火特效渲染场全灭');
  freshInit();
  assert.ok(fieldCalls() >= 1,
      '第二次进场仍重挂(每进场重挂契约, 防只补首次的半修) — 摘后再进场必须自愈');
});

/* ============================================================
   ============ T-H03 · 探险接线: 三值账本 + tick + 回血饿伤 + 门控装配 + 存档四点 + 临时 HUD 行（红阶段） ============
   票面: .scratch/hunger/tickets.md T-H03 · 行为权威: .scratch/hunger/spec.md
   §3.1–§3.5/§3.8(行为) §5.4(接线清单) §6(存档) · 正典: docs/mc-hunger-research.md
   装具: hungerSeam 两镜像桩(setSprintPolicy/takePlayerMeters, 上方装具段)——
   红期 js/modes/adventure.js 未接线, 断言落 ADV.player 缺键/桩零注册=干净断言红
   (conventions §7.4: 断言红≠装具炸); 绿方实现后全数转绿, 断言零改动。
   账本注入/断言面 = A.ADV.player.{hunger,sat,exh}（票面「ADV.player 扩三值——
   hp 镜像账本同容器」; 绿方须保证三值是活账本, 同 hp 双写惯例）。 */

test('T-H03 接线: init 建饥饿账 — ADV.player 三值 20/5/0 + 疾跑政策缝注册（门控装配）', () => {
  mem.clear();
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 20, '饥饿账 20(spec §3.1 初始, research §1)');
  assert.strictEqual(A.ADV.player.sat, 5, '饱和账 5');
  assert.strictEqual(A.ADV.player.exh, 0, '耗竭账 0');
  assert.strictEqual(typeof hungerSeam.policy, 'function',
      'init 注册疾跑政策进 voxel 缝(spec §5.4 门控装配; 缺省 null=恒许)');
  AdventureMode.cleanup();
});

test('T-H03 接线: update 每帧喂 tick — 米表→耗竭→结算全链(疾跑 40m 掉半格; 读即清不双计; 零 dt 冻结)', () => {
  mem.clear();
  freshInit();
  /* 帧预算: 每帧 0.05s 共 7 帧=0.35s < 0.5s 快速回血拍——饱和消耗全部归米表结算, 独占可断言 */
  hungerSeam.meters.sprintM = 40; /* 一批疾跑 40m(research §2: 0.1/m → 4.0 耗竭) */
  AdventureMode.update(0.05);
  assert.strictEqual(A.ADV.player.sat, 4, '40m=4.0 耗竭 → 结算一次 sat−1(米表消费链全通)');
  assert.strictEqual(A.ADV.player.hunger, 20, '饱和未尽不掉饥饿(结算序: 先饱和后饥饿, spec §3.1)');
  AdventureMode.update(0.05); /* 米表已读清的空帧 */
  assert.strictEqual(A.ADV.player.sat, 4, '读即清: 空帧零双计(引擎契约, T-H02 红测钉死)');
  for (let i = 0; i < 4; i++) {
    hungerSeam.meters.sprintM = 40;
    AdventureMode.update(0.05);
  }
  assert.strictEqual(A.ADV.player.sat, 0, '再四批: 饱和尽 4→0(hunger 仍不动)');
  assert.strictEqual(A.ADV.player.hunger, 20, '饱和未尽期间饥饿恒 20');
  hungerSeam.meters.sprintM = 40;
  AdventureMode.update(0.05);
  assert.strictEqual(A.ADV.player.hunger, 19, '饱和尽后结算改扣饥饿 20→19(掉半格: 每 1 点=半格, spec §3.7)');
  AdventureMode.update(0); /* 零 dt 零意图零变化(暂停不喂同口径, spec §9-5/§3.8) */
  assert.strictEqual(A.ADV.player.hunger, 19, 'dt=0 冻结: tick 只由注入 dt 驱动');
  AdventureMode.cleanup();
});

test('T-H03 接线: 回血意图消费 — 双账本同写 + maxHp 钳 + 快速回血拍(0.5s/−1.5sat, D3)', () => {
  mem.clear();
  freshInit();
  let pe = A.advGetPEnt();
  A.ADV.player.hunger = 18; A.ADV.player.sat = 0; /* 账本注入(D2 单判据: ≥18 回血) */
  pe.hp = 25; A.ADV.player.hp = 25;
  for (let i = 0; i < 16; i++) AdventureMode.update(0.25); /* 4s 一拍(帧切片不丢拍) */
  assert.strictEqual(pe.hp, 26, '回血 +1HP 写战斗实体账(advGetPEnt 账)');
  assert.strictEqual(A.ADV.player.hp, 26, '回血 +1HP 同写 ADV.player 镜像账(hp 双账本惯例)');
  pe = A.advGetPEnt();
  pe.hp = 30; A.ADV.player.hp = 30;
  for (let i = 0; i < 16; i++) AdventureMode.update(0.25);
  assert.strictEqual(pe.hp, 30, '满血钳 maxHp=30 不溢(钳归模式层, spec §3.3)');
  /* 快速回血: hunger 20 且 sat>0 → 0.5s 拍 +1HP、sat −1.5(D3) */
  A.ADV.player.hunger = 20; A.ADV.player.sat = 5;
  pe.hp = 28; A.ADV.player.hp = 28;
  for (let i = 0; i < 4; i++) AdventureMode.update(0.25); /* 1s = 两拍 */
  assert.strictEqual(A.advGetPEnt().hp, 30, '快速回血两拍 +2HP(钳 30)');
  assert.strictEqual(A.ADV.player.sat, 2, 'sat 5−1.5×2=2(饱和直接消耗即代价)');
  AdventureMode.cleanup();
});

test('T-H03 接线: 饿伤意图消费 — advEnvHurt(1,null,{mute}) 原值直扣 + hp=10 下限停 + 不吃甲 + 回升即停', () => {
  mem.clear();
  freshInit();
  let pe = A.advGetPEnt();
  A.ADV.player.hunger = 0; A.ADV.player.sat = 0;
  pe.hp = 25; A.ADV.player.hp = 25;
  spoken.length = 0;
  for (let i = 0; i < 16; i++) AdventureMode.update(0.25); /* 4s 一拍 */
  assert.strictEqual(pe.hp, 24, 'hunger 0 每 4s 意图 1 拍 → hp−1(简单难度, spec §3.4/P3)');
  assert.strictEqual(A.ADV.player.hp, 24, '饿伤双账本同写');
  assert.ok(calls.some((c) => c[0] === 'sfx' && c[1] === 'hurt'),
      'mute 路径受击观感照走(受击音, recon advEnvHurt 语义/D14)');
  assert.strictEqual(spoken.length, 0, 'mute=零 TTS(D14: 每 4s 一播必刷屏)');
  assert.strictEqual(hitLog.length, 0, '饿伤不走战斗漏斗(环境伤漏斗原值直扣, 不过甲)');
  /* 全钻甲: 原值直扣不经甲折算(正典: 饿伤无视盔甲, spec §3.4) */
  wearAll(A.advGetInv(), ['helmet_diamond', 'chestplate_diamond', 'leggings_diamond', 'boots_diamond']);
  for (let i = 0; i < 16; i++) AdventureMode.update(0.25);
  assert.strictEqual(A.advGetPEnt().hp, 23, '饿伤不吃甲: 再 −1 原值(走甲折算会是 0.2/拍)');
  /* hp=10 下限停: 下限判定先于扣血, 零 0 伤害观感噪声 */
  pe = A.advGetPEnt();
  pe.hp = 10; A.ADV.player.hp = 10;
  calls.length = 0;
  for (let i = 0; i < 16; i++) AdventureMode.update(0.25);
  assert.strictEqual(pe.hp, 10, 'hp≤10 拍跳过: 简单难度饿死人是不做的(P3)');
  assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'hurt').length, 0,
      '下限拍零结算零观感(spec §3.4 下限判定先于扣血)');
  /* hunger 回升即停 */
  A.ADV.player.hunger = 1;
  for (let i = 0; i < 16; i++) AdventureMode.update(0.25);
  assert.strictEqual(A.advGetPEnt().hp, 10, 'hunger 回升 >0 → 饿伤自停(spec §3.4)');
  AdventureMode.cleanup();
});

test('T-H03 门控: 政策判据 — hunger ≤6 拒绝疾跑 / ≥7 放行 / 回升恢复(每帧重判自然生效)', () => {
  mem.clear();
  freshInit();
  assert.strictEqual(typeof hungerSeam.policy, 'function', '前置: init 已注册政策(接线, 红期缺装配即红)');
  A.ADV.player.hunger = 7;
  assert.strictEqual(hungerSeam.policy(), true, 'hunger 7 可疾跑(sprintMin=7 即 >6, research §5)');
  A.ADV.player.hunger = 6;
  assert.strictEqual(hungerSeam.policy(), false, 'hunger 6 拒绝疾跑(进行中中断归引擎每帧重判, spec §3.5)');
  A.ADV.player.hunger = 0;
  assert.strictEqual(hungerSeam.policy(), false, 'hunger 0 拒绝');
  A.ADV.player.hunger = 7;
  assert.strictEqual(hungerSeam.policy(), true, '回升 ≥7 自动恢复');
  AdventureMode.cleanup();
});

test('T-H03 门控: cleanup 摘缝 — 切模式无幽灵政策(注册在先, 置 null 复位恒许)', () => {
  mem.clear();
  freshInit();
  assert.strictEqual(typeof hungerSeam.policy, 'function', '前置: 进场已注册(红: 缺装配即红)');
  AdventureMode.cleanup();
  assert.strictEqual(hungerSeam.policy, null,
      '退场 setSprintPolicy(null): 缺省恒许, 其他模式零影响(spec §3.5/§5.3)');
});

/* ---------- 耗竭事件采样(spec §3.2/§4.2: 米表族+模式事件族两族挂点各一) ---------- */

test('T-H03 采样: 引擎米表四桶 — 跳跃 0.05/次·疾跑跳 0.2/次·游泳 0.01/m(米表读数→accrue 的桥)', () => {
  mem.clear();
  freshInit();
  hungerSeam.meters.jumps = 4;
  hungerSeam.meters.sprintJumps = 1;
  hungerSeam.meters.swimM = 100;
  AdventureMode.update(0.05); /* 一帧消费(帧内四桶合计 < 4.0 不结算, exh 直读) */
  assert.ok(Math.abs(A.ADV.player.exh - 1.4) < 1e-9,
      '4×0.05 + 1×0.2 + 100×0.01 = 1.4 耗竭入账(速率表 research §2)');
  hungerSeam.meters.jumps = 0; hungerSeam.meters.sprintJumps = 0; hungerSeam.meters.swimM = 0;
  AdventureMode.update(0.05);
  assert.ok(Math.abs(A.ADV.player.exh - 1.4) < 1e-9, '读即清: 空帧零双计');
  AdventureMode.cleanup();
});

test('T-H03 采样: 近战命中 +0.1 — advMelee onHit 挂点(命中才采样, 挥空不计)', () => {
  mem.clear();
  freshInit();
  api.add(A.advGetInv(), 'sword_wood', 1);
  AdventureMode.onDigit(1);
  globalThis.yaw = 0; /* 面朝 -Z(T14 挥击测试同摆位) */
  globalThis.pos.x = 40; globalThis.pos.y = 25; globalThis.pos.z = 50;
  listResult = [mkAdvMob('zombie', 40, 25, 47.4, {attackCd: 99})];
  nextHit = {hp: 20, dead: false, freshDead: false};
  AdventureMode.onMouse(0); /* 命中一次 */
  assert.ok(Math.abs(A.ADV.player.exh - 0.1) < 1e-9, '命中一次 exh+0.1(attackExh, spec §4.2)');
  for (let i = 0; i < 30; i++) AdventureMode.update(1 / 60); /* 烧掉 0.38s 挥击冷却 */
  listResult = [];
  AdventureMode.onMouse(0); /* 锥内无怪: 挥空 */
  assert.ok(Math.abs(A.ADV.player.exh - 0.1) < 1e-9, '挥空零入账(onHit 才采样)');
  AdventureMode.cleanup();
});

test('T-H03 采样: 受击 +0.1 走战斗漏斗(过甲口径 D7) — 环境伤漏斗不计(溺水/烫伤/饿伤同族)', () => {
  mem.clear();
  freshInit();
  A.advHitPlayer(1, 1, 0, 0); /* 战斗漏斗一次(过甲) */
  assert.ok(Math.abs(A.ADV.player.exh - 0.1) < 1e-9, '受击 exh+0.1(hurtExh, spec §4.2/D7)');
  A.advEnvHurt(1, '测试环境伤'); /* 环境漏斗: 原值直扣 */
  assert.ok(Math.abs(A.ADV.player.exh - 0.1) < 1e-9,
      '环境伤零耗竭(D7: 正典「不可被盔甲防护」分界, spec §3.2)');
  AdventureMode.cleanup();
});

test('T-H03 采样: 破坏方块 +0.005/格 — 消费侧结算成功处; 级联连带方块不计(D8)', () => {
  mem.clear();
  freshInit();
  const spots = findTwoGrassSpots();
  /* 直破一格(纯目标格, 无连带) */
  A.advBreakBlock(spots[0].x, 24, spots[0].z, 1, {time: 0, drops: true});
  assert.ok(Math.abs(A.ADV.player.exh - 0.005) < 1e-12, '玩家直接破坏一格 exh+0.005(breakExh, spec §4.2)');
  /* 级联: 原木(fell 家族, 失撑整组件倒)叠两根, 挖脚下草地 → 连带倒零加账 */
  api.setBlockRaw(spots[1].x, 25, spots[1].z, 5);
  api.setBlockRaw(spots[1].x, 26, spots[1].z, 5);
  A.advBreakBlock(spots[1].x, 24, spots[1].z, 1, {time: 0, drops: true});
  assert.strictEqual(cell(spots[1].x, 25, spots[1].z), 0, '前置: 级联确实连带清了原木(fell 失撑组件)');
  assert.strictEqual(cell(spots[1].x, 26, spots[1].z), 0, '前置: 第二根同组件连带');
  assert.ok(Math.abs(A.ADV.player.exh - 0.01) < 1e-12,
      '两格直破=0.005×2; 级联连带零加账(D8: 引擎结算非玩家动作)');
  AdventureMode.cleanup();
});

/* ---------- 存档四点(spec §6: payload/defaults/encode/decode + init 灌账; hp 键四点先例) ---------- */

test('T-H03 存档: 三值往返 — cleanup 落盘重进原样(payload/encode/decode/init 四点全链)', () => {
  mem.clear();
  freshInit();
  /* 无档进场先断缺省(红期 ADV.player 缺键即红; 也堵「注入键残留对象上的假绿」
     ——ADV.player 是长寿对象, 注入键跨 init 残留, 红期往返腿会平凡绿) */
  assert.strictEqual(A.ADV.player.hunger, 20, '无档进场 hunger 缺省 20(spec §6 decode 兜底路径)');
  assert.strictEqual(A.ADV.player.sat, 5, '无档进场 sat 缺省 5');
  assert.strictEqual(A.ADV.player.exh, 0, '无档进场 exh 缺省 0');
  A.ADV.player.hunger = 13; A.ADV.player.sat = 2.5; A.ADV.player.exh = 1.234;
  AdventureMode.cleanup(); /* 落盘复用现行 flush 时机(死亡/回家/5s 节流/pagehide 零新增) */
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 13, 'hunger 往返原样(spec §6)');
  assert.strictEqual(A.ADV.player.sat, 2.5, 'sat 往返原样');
  assert.strictEqual(A.ADV.player.exh, 1.234, 'exh 往返原样');
  AdventureMode.cleanup();
});

test('T-H03 存档: 千分位量化入档 — hunger 取整 / sat·exh 千分位(D12 encode 面)', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 13.7; A.ADV.player.sat = 3.3333333; A.ADV.player.exh = 1.2345678;
  AdventureMode.cleanup();
  const saved = JSON.parse(mem.get('adventure_world_save') || '{}'); /* 宿主侧 JSON 往返(§7.1 铁律 4) */
  assert.strictEqual(saved.hunger, 14, 'hunger 整数域键取整入档(D12)');
  assert.strictEqual(saved.sat, 3.333, 'sat 千分位量化 Math.round(x*1000)/1000(D12)');
  assert.strictEqual(saved.exh, 1.235, 'exh 千分位量化(量化误差 ≤0.0005 ≪ 最小增量 0.005)');
  AdventureMode.cleanup();
});

test('T-H03 存档: 老档缺键回落 20/5/0 + 坏值钳域 + sat≤hunger 不变式(decode 面)', () => {
  mem.clear();
  freshInit();
  AdventureMode.cleanup(); /* 产出真实世界档 */
  const sv = JSON.parse(mem.get('adventure_world_save'));
  delete sv.hunger; delete sv.sat; delete sv.exh; /* 老档形状: 饥饿三键尚未存在 */
  mem.set('adventure_world_save', JSON.stringify(sv));
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 20, '老档缺 hunger → 20(儿童零惩罚兜底, spec §6)');
  assert.strictEqual(A.ADV.player.sat, 5, '缺 sat → 5');
  assert.strictEqual(A.ADV.player.exh, 0, '缺 exh → 0(hp:null/armor:null 先例同款)');
  /* 坏值钳域 */
  const bad = JSON.parse(mem.get('adventure_world_save'));
  bad.hunger = 999; bad.sat = -5; bad.exh = 99;
  mem.set('adventure_world_save', JSON.stringify(bad));
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 20, '越上界钳 20');
  assert.strictEqual(A.ADV.player.sat, 0, '负值钳 0');
  assert.ok(A.ADV.player.exh >= 0 && A.ADV.player.exh <= 4, 'exh 钳回域内(99 不得漏入, spec §6)');
  /* sat ≤ hunger 不变式(spec §9-6 读档三处钳之一) */
  const bad2 = JSON.parse(mem.get('adventure_world_save'));
  bad2.hunger = 5; bad2.sat = 99; bad2.exh = 0;
  mem.set('adventure_world_save', JSON.stringify(bad2));
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 5, 'hunger 5 照收');
  assert.strictEqual(A.ADV.player.sat, 5, 'sat 99 钳到 hunger(sat≤hunger 不变式)');
  AdventureMode.cleanup();
});

test('T-H03 死亡: home 路径饥饿减半/饱和耗竭清零(rescue 口径, D 稿 S-2) + 节拍累加器不进档(档只存三值)', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 3; A.ADV.player.sat = 0; A.ADV.player.exh = 2;
  nextHit = {hp: 0, dead: true, freshDead: true};
  A.advHitPlayer(999, 1, 0, 0); /* 致死 → advPlayerDied(death 'home' 缺省路径) */
  assert.strictEqual(A.ADV.player.hunger, 1, '死亡饥饿减半 floor(3/2)=1(PO 原话减半, D15 新口径)');
  assert.strictEqual(A.ADV.player.sat, 0, '死亡饱和清零(裁决 J-3)');
  assert.strictEqual(A.ADV.player.exh, 0, '死亡耗竭清零(派生默认案)');
  AdventureMode.cleanup(); /* 死亡即时 flush 已覆盖三值(现行落盘时机零新增) */
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 1, '死亡后重进饥饿 1(减半值随档, 不再减半)');
  /* 节拍累加器不进档(spec §5.4): 拍中途退场, 余量不接力 */
  A.ADV.player.hunger = 18; A.ADV.player.sat = 0;
  const pe = A.advGetPEnt();
  pe.hp = 25; A.ADV.player.hp = 25;
  for (let i = 0; i < 15; i++) AdventureMode.update(0.25); /* 3.75s: 差 0.25s 不满拍 */
  assert.strictEqual(A.advGetPEnt().hp, 25, '前置: 未满拍零回血');
  AdventureMode.cleanup(); /* 3.75s 拍账不进档 */
  freshInit();
  A.advGetPEnt().hp = 25; A.ADV.player.hp = 25; /* 重进重置实体账口径与档一致 */
  AdventureMode.update(0.25);
  assert.strictEqual(A.advGetPEnt().hp, 25,
      '累加器 init 清零: 0.25s 不接力成拍(若 3.75s 入档则此处 +1HP 即红)');
  AdventureMode.cleanup();
});

/* ---------- 临时 HUD 行(spec §3.7/票面要求 7: 🍗 饥饿: N / 20, T-H05 换正式条后退役) ---------- */

/* ---------- T-H05 占位退役(红方改写 T-H03「临时饥饿行」测试——红先行+spec 背书):
    UI 稿 §7.2 裁定「🍗 临时行移除, 正式条取代」(spec §3.7「T-H05 正式条落成后移除」同向),
    断言从「行在」翻转为「行退场」; 真条上岗的 DOM 面断言见文件尾 T-H05 段。 ---------- */

test('T-H05 退役: 临时饥饿行退场 — 真条上岗后主世界/下界零 🍗 文本行, 镇内安静模式照旧(改写自 T-H03 HUD 测)', () => {
  mem.clear();
  freshInit();
  const hungerLine = (lines) => (lines || []).find((l) => /饥饿/.test(String(l)));
  assert.ok(!hungerLine(A.advHudLines(null)),
      '主世界零饥饿文本行(正式条取代——UI 稿 §7.2 本稿裁定移除; 红期行仍在=干净断言红)');
  A.advSetDim('nether');
  assert.ok(!hungerLine(A.advHudLines(null)), '下界分支零饥饿文本行(维度不门禁照旧, 读数改由真条恒显承担)');
  A.advSetDim('overworld', A.ADV.spawn);
  A.advSetDim('town');
  const town = A.advHudLines(null);
  assert.ok(!/饥饿/.test(town.join('|')), '镇内安静模式零饥饿行(照生命行待遇: 只留横幅)');
  A.advSetDim('overworld', A.ADV.spawn); /* 归位主世界(cleanup 前还原维度态) */
  AdventureMode.cleanup();
});

/* ---------- 低饥饿一次性提醒(D14/票面要求 8: 首次 ≤6 会话级 TTS+toast, 句式不锁) ---------- */

test('T-H03 提醒: 首次 hunger ≤6 一次性 TTS+toast(D14) — 停在 6 不刷屏, 新会话重新武装', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 7; A.ADV.player.sat = 0;
  const speakN0 = spoken.length;
  const toastN0 = calls.filter((c) => c[0] === 'toast').length;
  hungerSeam.meters.sprintM = 40; /* 4.0 耗竭 → hunger 7→6 跨沿(失去疾跑阈值) */
  AdventureMode.update(0.05);
  assert.ok(spoken.length > speakN0, '跨沿 ≤6 落 TTS 提醒(温和提醒, 句式实现期定不锁字面)');
  assert.ok(calls.filter((c) => c[0] === 'toast').length > toastN0, 'toast 同拍落地(TTS+toast 两通道)');
  for (let i = 0; i < 12; i++) AdventureMode.update(0.2); /* 停在 hunger 6 共 2.4s */
  assert.strictEqual(spoken.length, speakN0 + 1, '会话级一次性: 不刷屏(D14)');
  assert.strictEqual(calls.filter((c) => c[0] === 'toast').length, toastN0 + 1, 'toast 同款一次性');
  AdventureMode.cleanup();
  freshInit(); /* 新会话: 旗标随 advSessionResets 复位(票面要求 8) */
  A.ADV.player.hunger = 7; A.ADV.player.sat = 0;
  const speakN1 = spoken.length;
  hungerSeam.meters.sprintM = 40;
  AdventureMode.update(0.05);
  assert.ok(spoken.length > speakN1, '新会话重新提醒(旗标会话级, 非终身一次)');
  AdventureMode.cleanup();
});

/* ---------- 装配守门(红方先例: 源码切片断言, 装备 T6 单一漏斗源码钉同款) ---------- */

test('T-H03 装配守门: advProfileDefault.hunger=true 新行为锚 + 体验馆 dev 政策 hunger:false(政策缝, 不做第二实现)', () => {
  const advSrc = fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');
  const profSlice = advSrc.slice(advSrc.indexOf('const advProfileDefault'),
      advSrc.indexOf('let advProfile ='));
  assert.ok(/hunger:\s*true/.test(profSlice),
      '政策缝缺省 hunger:true(新行为锚点更新, spec §3.8/§9-10)');
  const srSrc = fs.readFileSync(path.join(ROOT, 'js/modes/showroom.js'), 'utf8');
  const srSlice = srSrc.slice(srSrc.indexOf('const showroomProfile'),
      srSrc.indexOf('function showroomDevInstall'));
  assert.ok(/hunger:\s*false/.test(srSlice),
      '体验馆 dev 政策 hunger:false(P1 不接入/D10, U2 政策缝正路)');
});

test('T-H03 模式隔离: 建造/竞技场零饥饿词(零行为变化守门——饥饿只挂探险, mode-registry 零改动)', () => {
  const buildSrc = fs.readFileSync(path.join(ROOT, 'js/modes/build.js'), 'utf8');
  assert.strictEqual((buildSrc.match(/hunger/gi) || []).length, 0,
      '建造模式零饥饿词(payload 分叉 scene+edits 是刻意设计, spec §6)');
  const arenaSrc = fs.readFileSync(path.join(ROOT, 'js/modes/arena.js'), 'utf8');
  assert.strictEqual((arenaSrc.match(/hunger/gi) || []).length, 0,
      '竞技场零饥饿词(共享 physics 经引擎缝缺省恒许=行为零变化)');
});

/* ============================================================
   ============ T-H05 · HUD 饥饿条: 探险接线（红阶段） ============
   票面: .scratch/hunger/tickets.md T-H05 · 视觉权威: .scratch/hunger/ui-hud-spec.md
   (§3.1 装配产出挂 doc.body / §7.2 装配·喂点·收口 / §3.5 体验馆不装配)
   红期 adventure.js 未接线 → docBody 无 hungerbar = 干净断言红; 绿方须:
   ① mode-kit 出 mkHungerBar(UI 稿 §7.1 interface) ② adventure init 建/cleanup 收/
   update 喂(L5821-5822 邻位) ③ 装具 L454-455 同位补 globalThis.mkHungerBar 桥接。
   事件缝: 进食完成 → pop() 直调(UI 稿 §7.2/U3, 调用点归 T-H04 完成分支)。
   DOM 检索走假 DOM 子树遍历(findClass, mkEl 工厂仍唯一来源 helpers/fake-dom)。 */

/* 假 DOM 子树按类查找(mode-kit.test.js collect 同形遍历; 非元素工厂——守门面只锁工厂) */
function findClass(root, cls) {
  if (root.classList && root.classList.contains(cls)) return root;
  for (const c of root.children || []) {
    const hit = findClass(c, cls);
    if (hit) return hit;
  }
  return null;
}
const hungerSrcOfA = (c) => String(c.getAttribute('src') || c.src || '');
function hungerCellStateA(c) {/* 满/半/熄三态互斥判读(与 mode-kit.test T-H05 段同口径) */
  if (c.classList.contains('off')) return 'x';
  return hungerSrcOfA(c).indexOf('hunger_half') >= 0 ? 'h' : 'f';
}

test('T-H05 接线: init 建真条 — hungerbar 在 docBody(占位升级真条) · 初值 20 全满 · update 喂点活(19 → 半格步进)', () => {
  mem.clear();
  hungerSeam.meters = {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0}; /* 米表清零防跨测泄漏 */
  freshInit();
  const bar = findClass(docBody, 'hungerbar');
  assert.ok(bar, '真条出现(T-H03 🍗 文本行升级为正式条——UI 稿 §7.2 装配; 红期缺席即红)');
  const cells = () => bar.children.filter((c) => c.classList.contains('hunger-cell'));
  assert.strictEqual(cells().length, 10, '十格条(spec §3.7 半格粒度)');
  /* 图标桩换可辨图源(装具常置 iconOf 空串桩不辨满/半; 退出还原) */
  const saveI = globalThis.iconOf;
  const saveB = globalThis.btnIcon;
  globalThis.iconOf = (id) => 'icon:' + id;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    assert.strictEqual(cells().map(hungerCellStateA).join(''), 'ffffffffff', '初值 20 → 10 满');
    A.ADV.player.hunger = 19;
    AdventureMode.update(0.05);
    assert.strictEqual(cells().map(hungerCellStateA).join(''), 'hfffffffff',
        '喂点活: 模式每帧喂 update(hunger, sat)(UI 稿 §7.2 喂点=advBubbles/advArmorBar 邻位), 19 → 半格步进');
    A.ADV.player.hunger = 0;
    A.ADV.player.sat = 0;
    AdventureMode.update(0.05);
    assert.strictEqual(cells().map(hungerCellStateA).join(''), 'xxxxxxxxxx', 'hunger 0 → 全熄');
    assert.ok(bar.classList.contains('sat-empty') && bar.classList.contains('hunger-low'),
        'sat 0 + hunger ≤6 状态类端到端在位(类面经模式喂点驱动)');
  } finally {
    globalThis.iconOf = saveI;
    globalThis.btnIcon = saveB;
  }
  AdventureMode.cleanup();
});

test('T-H05 低核接线: IS_LOWCORE_TOUCH 注入 — 低核档根类 lowcore 挂上 · 常规档不挂(UI 稿 §6/§7.2)', () => {
  mem.clear();
  globalThis.IS_LOWCORE_TOUCH = true;
  try {
    freshInit();
    const bar = findClass(docBody, 'hungerbar');
    assert.ok(bar, '前置: 真条在位(接线, 红期缺装配即红)');
    assert.ok(bar.classList.contains('lowcore'), '低核档: lowcore 根类挂上(降频不降形, 模式层注入缝)');
  } finally {
    delete globalThis.IS_LOWCORE_TOUCH; /* 还原: 不向同文件后续测试泄漏低核态 */
  }
  AdventureMode.cleanup();
  mem.clear();
  freshInit();
  const bar2 = findClass(docBody, 'hungerbar');
  assert.ok(bar2 && !bar2.classList.contains('lowcore'), '常规档: 零 lowcore 类(桌面全量动效)');
  AdventureMode.cleanup();
});

test('T-H05 事件消费: 进食完成事件(advOnEatVisual, 并发 T-H04 红方缝名) → 真条 pop 类挂上(消费接线归本票, UI 稿 §5.4/U3)', () => {
  mem.clear();
  hungerSeam.meters = {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0};
  freshInit();
  const bar = findClass(docBody, 'hungerbar');
  assert.ok(bar, '前置: 真条在位(红期缺装配即红)');
  assert.strictEqual(typeof A.advOnEatVisual, 'function',
      '前置: 视觉缝在(T-H04 红方红测已钉缝名 advOnEatVisual——完成恰发一次/取消·饱腹拒不发; 其报告落盘后以报告终准)');
  A.ADV.player.hunger = 10;
  A.ADV.player.sat = 2;
  holdOnly('bread', 2);
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  AdventureMode.onHold(true);
  for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 1.65s ≥ HUNGER.eatS 1.6s 长按完成(T-H04 状态机) */
  assert.ok(bar.classList.contains('pop'),
      '完成结算 → 真条挂 pop 类(T-H04 发事件一次/T-H05 消费: advHungerBar.pop() 一行接线, U3 归本票面)');
  AdventureMode.onHold(false);
  AdventureMode.cleanup();
});

test('T-H05 收口: cleanup 后条随模式壳清场 — 零 hungerbar 残留(advBubbles 同款生命周期: init 建/cleanup 收)', () => {
  mem.clear();
  freshInit();
  assert.ok(findClass(docBody, 'hungerbar'), '前置: 进场真条在位(红期缺装配即红)');
  AdventureMode.cleanup();
  assert.strictEqual(findClass(docBody, 'hungerbar'), null, 'cleanup 后零 hungerbar DOM(模式壳清场, 无幽灵)');
});

test('T-H05 模式隔离: 其余模式壳零饥饿条引用 — build/arena/focus/math/robot/tank-range(零行为变化守门)', () => {
  /* mkHungerBar 住 mode-kit 家族: 全模式加载、按需使用零影响(recon §4 同款现状注记)——
     模式壳零引用 ⇒ 建造/竞技场/训练营/坦克页面永不建饥饿条 DOM(DOM 面=零引用即零构造) */
  for (const f of ['build.js', 'arena.js', 'focus.js', 'math.js', 'robot.js', 'tank-range.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', f), 'utf8');
    assert.strictEqual((src.match(/hungerbar/gi) || []).length, 0,
        f + ' 零 hungerbar/mkHungerBar 引用(饥饿只挂探险, mode-registry 零改动)');
  }
});

/* ============================================================
   ============ T-H04 · 食物语义 + 进食长按交互 + 音效（红阶段） ============
   票面: .scratch/hunger/tickets.md T-H04 · 行为权威: .scratch/hunger/spec.md
   §3.5/§3.6(进食交互/疾跑暂停) §4.3(食物营养表) §0.2-D5/D6/D9/D10 ·
   正典: docs/mc-hunger-research.md §6(进食交互/音效表)/§7(食物数值表)
   驱动约定(红方装具事实, 绿方按此实现): 按下=onMouse(0/2)(吞点击不落放置),
   按住轨道=onHold(true/false)→advMouseHeld(桌面 mousedown 保持经 input.js
   clearHeldInput 同缝、触屏 mkHoldMine 同缝——票面「触屏按住驱动缝分派」),
   进度推进=update(dt) 每帧; 完成=累计 ≥ HUNGER.eatS(1.6s/32 刻)。
   红因: 断言红(旧瞬发点击吃/旧 full 回满/旧 food 回血值与红测新口径全冲突)。
   视觉缝登记: advOnEatVisual(PO 裁定 T-H04 只发事件, T-H05 pop() 消费,
   ui-hud-spec §5.4/U3——调用点在完成结算, 取消/拒吃零事件)。 */

test('T-H04 两路同口径: 右键/触屏按住同吃(D9 统一按住) — 右键起步吞点击; 轻点(按住缺席)满窗零消耗', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 10; A.ADV.player.sat = 2;
  holdOnly('bread', 2);
  /* 右键路(桌面右键与触屏轻点同路由): 按下起步 */
  AdventureMode.onMouse(2, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(A.advGetInv().slots[0].n, 2, '右键按下: 零消耗(起步)');
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 1.65s ≥ eatS */
    assert.strictEqual(A.advGetInv().slots[0].n, 1, '右键按住满 eatS: 完成(桌面左/右键两路, spec §3.6)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
  /* 触屏轻点=按下即松(onHold 不来 true): 起步后零按住推进 → 取消(D9 钉死) */
  AdventureMode.onMouse(2, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  for (let i = 0; i < 40; i++) AdventureMode.update(0.05); /* 2s 拍窗: 轻点零推进 */
  assert.strictEqual(A.advGetInv().slots[0].n, 1, '触屏轻点不再立即进食: 2s 内零消耗(D9)');
  AdventureMode.cleanup();
});

test('T-H04 取消四面: 松开/换槽/开面板/死亡 → 零消耗; 取消后进度不接力(重按需满 eatS)', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 10; A.ADV.player.sat = 2;
  try {/* 追票(卫生自修): 任一断言失败也必释放按住轨道(红期残留污染后续测试) */
    /* 松开取消 */
    holdOnly('bread', 2);
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 16; i++) AdventureMode.update(0.05); /* 0.8s */
    AdventureMode.onHold(false); /* 松开 */
    for (let i = 0; i < 20; i++) AdventureMode.update(0.05);
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '松开取消: 零消耗(spec §3.6)');
    /* 进度不接力: 重按 0.8s 不完成(若接力 0.8+0.8=1.6 会假完成) */
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 16; i++) AdventureMode.update(0.05);
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '取消后进度不接力: 重按 0.8s 不完成');
    for (let i = 0; i < 17; i++) AdventureMode.update(0.05); /* 重起累计满 1.65s */
    assert.strictEqual(A.advGetInv().slots[0].n, 1, '重按满 eatS 完成(取消=从头计)');
    AdventureMode.onHold(false);
    /* 换槽取消 */
    holdOnly('bread', 2);
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 16; i++) AdventureMode.update(0.05);
    AdventureMode.hotbar.select(1); /* 换槽 */
    for (let i = 0; i < 20; i++) AdventureMode.update(0.05);
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '换槽取消: 零消耗(spec §3.6)');
    /* 开面板取消 */
    AdventureMode.hotbar.select(0);
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 16; i++) AdventureMode.update(0.05);
    AdventureMode.onKey('Tab'); /* 开背包面板 */
    for (let i = 0; i < 20; i++) AdventureMode.update(0.05);
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '开面板取消: 零消耗(spec §3.6)');
    AdventureMode.onKey('Tab'); /* 收面板还原 */
    /* 死亡取消 */
    holdOnly('bread', 2);
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 16; i++) AdventureMode.update(0.05);
    const savedNext = nextHit;
    nextHit = {hp: 0, dead: true, freshDead: true};
    A.advHitPlayer(999, 1, 0, 0); /* 致死 → advPlayerDied(home 缺省路径) */
    nextHit = savedNext;
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '死亡取消: 零消耗(spec §3.6 取消条件含死亡)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 每腿自释之外, 断言失败兜底必到 */
  }
  AdventureMode.cleanup();
});

test('T-H04 腐肉 sick(D6): 掷骰两分支 — 命中一次性 exh+3.0, 未命中零加账(rnd 缺省 Math.random 注桩)', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 10; A.ADV.player.sat = 0; A.ADV.player.exh = 0;
  holdOnly('rotten_flesh', 2);
  const realRandom = Math.random;
  try {
    Math.random = () => 0.9; /* ≥ sick 0.8: 未命中 */
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05);
    assert.strictEqual(A.advGetInv().slots[0].n, 1, '前置: 腐肉吃掉 1 个');
    assert.strictEqual(A.ADV.player.hunger, 14, 'hunger+4(10→14, spec §4.3 正典腐肉 4)');
    assert.ok(Math.abs(A.ADV.player.sat - 0.8) < 1e-9, 'sat=min(0+0.8, 14)=0.8');
    assert.strictEqual(A.ADV.player.exh, 0, '未命中(0.9≥0.8): 零耗竭入账');
    AdventureMode.onHold(false);
    /* 命中分支 */
    Math.random = () => 0; /* < sick 0.8: 命中 */
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05);
    assert.ok(Math.abs(A.ADV.player.exh - 3.0) < 1e-9,
        '命中(0<0.8): 一次性 exh+3.0(HUNGER.sickExh, D6 折算: 正典 80% 概率 Hunger I 全程 3.0)');
    assert.strictEqual(A.ADV.player.hunger, 18, '第二件: hunger 14+4=18');
  } finally {
    AdventureMode.onHold(false); /* 追票(卫生自修): 按住轨道断言失败也必释放(与 Math.random 还原同兜底) */
    Math.random = realRandom;
  }
  AdventureMode.cleanup();
});

test('T-H04 进食中疾跑暂停(D9/spec §3.5): 同一政策函数判定 — 按住进食期 hunger≥7 亦拒疾跑, 取消即恢复', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 15; A.ADV.player.sat = 2;
  assert.strictEqual(typeof hungerSeam.policy, 'function', '前置: 政策在缝上(T-H03 接线)');
  assert.strictEqual(hungerSeam.policy(), true, '前置: hunger 15 ≥7 可疾跑(research §5)');
  holdOnly('bread', 2);
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    AdventureMode.update(0.05);
    assert.strictEqual(hungerSeam.policy(), false,
        '进食中疾跑暂停(政策体 = canSprint && !eating, MC 1.14.2+ 口径, spec §3.5/D9)');
    AdventureMode.onHold(false); /* 松开取消 */
    AdventureMode.update(0.05);
    assert.strictEqual(hungerSeam.policy(), true, '取消后恢复(hunger 15 ≥7)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 断言失败兜底必到 */
  }
  AdventureMode.cleanup();
});

test('T-H04 音效接线: 进食中每口 eat_bite + 完成 eat_done — 登记先于调用(spec §9-7, 字面量经 advSfx 路由)', () => {
  mem.clear();
  freshInit();
  A.ADV.player.hunger = 10; A.ADV.player.sat = 2;
  holdOnly('bread', 2);
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 1.65s 完成 */
    assert.ok(calls.filter((c) => c[0] === 'sfx' && c[1] === 'eat_bite').length >= 1,
        '进食中至少一口 eat_bite(每口节拍 ~0.4s 设计值, 数值可调不钉死)');
    assert.strictEqual(calls.filter((c) => c[0] === 'sfx' && c[1] === 'eat_done').length, 1,
        '完成恰一次 eat_done(spec §3.6 两枚新 SFX kind)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
  AdventureMode.cleanup();
});

test('T-H04 视觉事件缝 advOnEatVisual: 完成恰发一次(T-H05 pop 消费), 取消/饱腹拒不发(ui-hud-spec §5.4/U3)', () => {
  mem.clear();
  freshInit();
  assert.ok(typeof A.advOnEatVisual === 'function',
      '最小缝 advOnEatVisual 在测试面(PO 裁定: T-H04 只发事件, T-H05 消费 pop(); 缝缺席即红)');
  A.ADV.player.hunger = 20; A.ADV.player.sat = 2;
  holdOnly('bread', 2);
  const seen = [];
  A.advOnEatVisual((ev) => seen.push(ev));
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    /* 饱腹拒: 恒算 attempt 不进蓄力, 零事件 */
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05);
    assert.strictEqual(seen.length, 0, '饱腹拒吃零事件(ui-hud-spec §5.4: 拒吃不 pop)');
    /* 松手取消: 零事件 */
    A.ADV.player.hunger = 10;
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 10; i++) AdventureMode.update(0.05);
    AdventureMode.onHold(false);
    for (let i = 0; i < 5; i++) AdventureMode.update(0.05);
    assert.strictEqual(seen.length, 0, '松手取消零事件(ui-hud-spec §5.4: 取消零观感)');
    /* 完成: 恰一次(时机=完成结算分支) */
    AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05);
    assert.strictEqual(seen.length, 1,
        '完成结算恰发一次(ui-hud-spec U3: 调用点在完成结算=T-H04 领地, T-H05 只消费)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 每腿自释之外, 断言失败兜底必到 */
  }
  AdventureMode.cleanup();
});

test('T-H04 存档联动: 进食后三值经存档往返不丢(T-H03 四点 × 进食路径补链)', () => {
  mem.clear();
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 20, '无档进场缺省 20(T-H03 decode 兜底已钉)');
  A.ADV.player.hunger = 10; A.ADV.player.sat = 2;
  holdOnly('bread', 1);
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05);
    assert.strictEqual(A.ADV.player.hunger, 15, '前置: 进食入账 10+5(面包 food 5, spec §4.3)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 完成/中断/断言失败三路必到 */
  }
  AdventureMode.cleanup(); /* flush(现行落盘时机零新增) */
  freshInit();
  assert.strictEqual(A.ADV.player.hunger, 15, '进食后 hunger 往返原样(payload/encode/decode/init 全链)');
  assert.strictEqual(A.ADV.player.sat, 8, 'sat=min(2+6, 15)=8 往返原样(上限规则)');
  AdventureMode.cleanup();
});

test('T-H04 补票(T-H03 遗留破坏采样漏挂): 蓄力链整链破坏也入账 — 任何玩家直接破坏后 exh 有进账(D8)', () => {
  mem.clear();
  freshInit();
  holdOnly('shovel_wood', 1, 120); /* 木锹草地 0.45s(T12 同摆位) */
  const spot = findGrassSpot();
  aimDownAt(spot);
  A.ADV.player.exh = 0;
  const hit = {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0};
  AdventureMode.onMouse(0, hit); /* 蓄力起步(place-kit mineTick 蓄力链) */
  for (let i = 0; i < 12 && cell(spot.x, 24, spot.z) !== 0; i++) {
    AdventureMode.update(0.15); /* 到点破坏(T12 蓄力链: kit breakBlock 内部直调) */
  }
  assert.strictEqual(cell(spot.x, 24, spot.z), 0, '前置: 蓄力链完成破坏(editBlock)');
  assert.ok(Math.abs(A.ADV.player.exh - 0.005) < 1e-12,
      '破坏发生后耗竭有进账(0.005/格, spec §4.2/D8; 挂缝归绿方——PlaceKit 级 sink 或 adv 包装收拢, 行为面钉死)');
  AdventureMode.cleanup();
});

/* ============================================================
   ============ T-H05b · HUD 心形生命条: 探险接线（红阶段） ============
   票面: scrum-master 派单 T-H05b(PO 裁定 A 案成对改造) · 视觉权威:
   ui-hud-spec §3.1(pairbar 镜像行: 心条组左+饥饿条组右, 模式装配层拼容器挂
   doc.body) · §7.2(装配/喂点/收口/❤️ 行移除两处) · 正典 research §8.1。
   红期 adventure.js 未接线 → docBody 无 pairbar/healthbar = 干净断言红; 绿方须:
   ① mode-kit 出 mkHeartsBar(§7.1) ② adventure init 拼 pairbar 容器挂 doc.body,
   mkHeartsBar/mkHungerBar 双双 mount 进容器(心左/鸡腿右镜像序)/cleanup 收/
   update 喂(每帧喂点先例邻位, advGetPEnt().hp + ADV.player.maxHp——HP 双账本
   同写惯例) ③ advHudLines 移除 ❤️ 行两处(L5647 下界分支/L5657 主世界分支;
   行号=本票红方 HEAD 实测) ④ 装具桥接已由本票补(globalThis.mkHeartsBar)。
   DOM 检索走假 DOM 子树遍历(findClass, mkEl 工厂仍唯一来源 helpers/fake-dom)。 */
const heartSrcOfA = (c) => String(c.getAttribute('src') || c.src || '');
function heartCellStateA(c) {/* 满/半/熄三态互斥判读(mode-kit.test T-H05b 段同口径;
   判读序先 off 后 heart_half——'heart' 是 'heart_half' 前缀) */
  if (c.classList.contains('off')) return 'x';
  return heartSrcOfA(c).indexOf('heart_half') >= 0 ? 'h' : 'f';
}

test('T-H05b 接线: init 装配镜像行 — pairbar 挂 doc.body · 心左(第一)/鸡腿右(第二)镜像序 · 初值 15 满心 · hp 变化驱动 update', () => {
  mem.clear();
  hungerSeam.meters = {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0}; /* 米表清零防跨测泄漏 */
  freshInit();
  const pair = findClass(docBody, 'pairbar');
  assert.ok(pair, '镜像行容器 pairbar 出现(UI 稿 §3.1 模式装配层拼装; 红期缺席即红)');
  assert.strictEqual(pair.parentNode, docBody, 'pairbar 挂 doc.body(advBubbles 同款挂法)');
  const kids = pair.children;
  const heartFirst = kids.length >= 2 && kids[0].classList.contains('healthbar');
  const hungerSecond = kids.length >= 2 && kids[1].classList.contains('hungerbar');
  assert.ok(heartFirst && hungerSecond,
      '镜像序: 心条组第一子件(左)·饥饿条组第二子件(右)——MC 正典构图 space-between 两端对齐(research §8.1)');
  const hearts = pair.children[0];
  const cells = () => hearts.children.filter((c) => c.classList.contains('heart-cell'));
  assert.strictEqual(cells().length, 15, '十五心条(maxHp=30, 每心 2HP)');
  /* 图标桩换可辨图源(装具常置 btnIcon 桩不辨满/半; 退出还原) */
  const saveB = globalThis.btnIcon;
  globalThis.btnIcon = (n) => 'btn:' + n;
  try {
    assert.strictEqual(cells().map(heartCellStateA).join(''), 'fffffffffffffff', '初值满血 30 → 15 满');
    A.advGetPEnt().hp = 7; A.ADV.player.hp = 7; /* HP 双账本同写惯例(死亡政策口径) */
    AdventureMode.update(0.05);
    assert.strictEqual(cells().map(heartCellStateA).join(''), 'fffhxxxxxxxxxxx',
        '喂点活: hp 7 → 3 满+1 半+11 空(模式每帧喂 update(hp, maxHp), UI 稿 §7.2 喂点=每帧喂点先例邻位)');
    A.advGetPEnt().hp = 0; A.ADV.player.hp = 0;
    AdventureMode.update(0.05);
    assert.strictEqual(cells().map(heartCellStateA).join(''), 'xxxxxxxxxxxxxxx', 'hp 0 → 全熄');
    assert.ok(hearts.classList.contains('hp-low'), 'hp≤4 抖动类端到端在位(类面经模式喂点驱动)');
  } finally {
    globalThis.btnIcon = saveB;
  }
  AdventureMode.cleanup();
});

test('T-H05b 低核接线: IS_LOWCORE_TOUCH 注入 — healthbar 根类 lowcore 挂上 · 常规档不挂(UI 稿 §6/§7.2 照 T-H05 口径)', () => {
  mem.clear();
  globalThis.IS_LOWCORE_TOUCH = true;
  try {
    freshInit();
    const hearts = findClass(docBody, 'healthbar');
    assert.ok(hearts, '前置: 心条在位(接线, 红期缺装配即红)');
    assert.ok(hearts.classList.contains('lowcore'), '低核档: lowcore 根类挂上(抖动降频不降形, 模式层注入缝)');
  } finally {
    delete globalThis.IS_LOWCORE_TOUCH; /* 还原: 不向同文件后续测试泄漏低核态 */
  }
  AdventureMode.cleanup();
  mem.clear();
  freshInit();
  const hearts2 = findClass(docBody, 'healthbar');
  assert.ok(hearts2 && !hearts2.classList.contains('lowcore'), '常规档: 零 lowcore 类(桌面全量动效)');
  AdventureMode.cleanup();
});

test('T-H05b 收口: cleanup 后镜像行随模式壳清场 — 零 healthbar/pairbar 残留(advHungerBar 同款生命周期: init 建/cleanup 收)', () => {
  mem.clear();
  freshInit();
  assert.ok(findClass(docBody, 'healthbar') && findClass(docBody, 'pairbar'),
      '前置: 进场镜像行在位(红期缺装配即红)');
  AdventureMode.cleanup();
  assert.strictEqual(findClass(docBody, 'healthbar'), null, 'cleanup 后零 healthbar DOM(模式壳清场, 无幽灵)');
  assert.strictEqual(findClass(docBody, 'pairbar'), null, 'cleanup 后零 pairbar DOM(容器一并收口)');
});

test('T-H05b 退役: ❤️ 生命文本行退场 — 心条上岗后主世界/下界零 ❤️ 生命行, 镇内安静模式照旧(UI 稿 §7.2 A 案移除两处)', () => {
  mem.clear();
  freshInit();
  const hpLine = (lines) => (lines || []).find((l) => /生命/.test(String(l)));
  assert.ok(!hpLine(A.advHudLines(null)),
      '主世界零生命文本行(❤️ 行移除, 读数改由心条恒显承担; 红期行仍在=干净断言红)');
  assert.ok(!/❤️/.test((A.advHudLines(null) || []).join('|')), '主世界零 ❤️ 字符(文本行退役, 零文字红线)');
  A.advSetDim('nether');
  assert.ok(!hpLine(A.advHudLines(null)), '下界分支零生命文本行(❤️ 行移除两处之另一处)');
  assert.ok(!/❤️/.test((A.advHudLines(null) || []).join('|')), '下界零 ❤️ 字符');
  A.advSetDim('overworld', A.ADV.spawn);
  A.advSetDim('town');
  const town = A.advHudLines(null);
  assert.ok(!/生命|❤️/.test(town.join('|')), '镇内安静模式零生命行(照旧只留横幅——TIDEA-12 口径不动)');
  A.advSetDim('overworld', A.ADV.spawn); /* 归位主世界(cleanup 前还原维度态) */
  AdventureMode.cleanup();
});

test('T-H05b 模式隔离: 其余模式壳零心条/镜像行引用 — build/arena/focus/math/robot/tank-range(零行为变化守门)', () => {
  /* mkHeartsBar 住 mode-kit 家族: 全模式加载、按需使用零影响(T-H05 同款现状注记)——
     模式壳零引用 ⇒ 建造/竞技场/训练营/坦克页面永不建心条与镜像行 DOM */
  for (const f of ['build.js', 'arena.js', 'focus.js', 'math.js', 'robot.js', 'tank-range.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', f), 'utf8');
    assert.strictEqual((src.match(/healthbar|pairbar|mkHeartsBar/gi) || []).length, 0,
        f + ' 零 healthbar/pairbar/mkHeartsBar 引用(心条只挂探险, mode-registry 零改动)');
  }
});

/* ============================================================
   ============ 终审修复 · D9 进食进度可见(B-2) + 窄屏 @media(B-3)（红阶段） ============
   票面: scrum-master 派单(终审 .scratch/hunger/final-review.md 应修#1/#3 合并修复票)。
   B-2: advEatFraction(adventure.js 已导出 0..1)全仓零消费——PO 裁定最小视觉形态:
   快捷栏上方细进度条, class 面=容器 .eat-progress + 填充条 .eat-progress-fill,
   宽度百分比=advEatFraction×100, 仅进食中可见, 取消/完成即隐(隐藏类)。
   隐藏类名票面未登记, 红方按家族最简语言钉 `hidden`(绿方照用勿另立名, 改名=红测一字翻)。
   B-3: ui-hud-spec §6 窄屏 @media (max-width: 559px) 照抄块未落 style.css。
   红期两缺口全在 → 干净断言红; 绿方须:
   ① adventure init 建 DOM(容器+填充条, 挂 pairbar/HUD 区, mkEl 口径)/cleanup 收/
   update 喂(advEatTick 之后同帧读数, HUD 喂点邻位) ② style.css 补 .eat-progress
   选择器族(容器/填充条/.eat-progress.hidden 隐藏态)与 §6 照抄 @media 块。
   css 类面提取口径: 先剥块注释再 ruleOf(T-H05 ruleOf 同形 + T-H05b 绿方备注:
   注释内嵌规则块会污染朴素提取——注释里抄的块不得到算在册)。
   DOM 检索走假 DOM 子树遍历(findClass, mkEl 工厂仍唯一来源 helpers/fake-dom)。 */
const pctOf = (w) => Math.round(parseFloat(w)); /* 宽度%读数: 容忍 '50%'/'49.99%' 两种写法,
  钉映射值不钉字符串格式(mode-kit 填充家族 Math.round(r*100)+'%' 先例) */
function cssPlainOf() {/* style.css 剥注释文本(提取唯一入口, 防注释内嵌规则块伪造在册) */
  return fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, ' ');
}
function cssRuleOf(cssPlain, sel) {/* 规则块提取: 全部匹配选择器的声明拼接(T-H05 ruleOf 同形) */
  let out = '';
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(cssPlain)) !== null) {
    if (m[1].split(',').some((s) => s.trim() === sel)) out += m[2];
  }
  return out;
}

test('t-fix(B-2) 接线: init 建进度条 — eat-progress 容器 + eat-progress-fill 填充条挂 HUD 区(docBody 子树可达) · cleanup 收口零残留', () => {
  mem.clear();
  freshInit();
  const bar = findClass(docBody, 'eat-progress');
  assert.ok(bar, '进度条容器出现(终审 B-2: advEatFraction 零消费=视觉件缺装配, 红期缺席即红)');
  const fill = findClass(bar, 'eat-progress-fill');
  assert.ok(fill, '填充条 eat-progress-fill 是容器子树子件(PO class 面: 容器+填充条两级)');
  AdventureMode.cleanup();
  assert.strictEqual(findClass(docBody, 'eat-progress'), null,
      'cleanup 后零 eat-progress DOM(模式壳清场, advVitalRow 同款生命周期)');
});

test('t-fix(B-2) 行为映射: update 喂点把 advEatFraction 刷进填充条宽度 — 未在吃 0→0% · 1.6s 中段→50% · 进食中可见 · 取消→hidden 回归', () => {
  mem.clear();
  hungerSeam.meters = {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0}; /* 米表清零防跨测泄漏 */
  freshInit();
  const bar = findClass(docBody, 'eat-progress');
  assert.ok(bar, '前置: 进度条在位(红期缺装配即红)');
  const fill = findClass(bar, 'eat-progress-fill');
  assert.ok(fill, '前置: 填充条在位(PO class 面)');
  AdventureMode.update(0.05); /* 喂点每帧刷: 未在吃 fraction=0 也要刷(T-H05 喂点口径) */
  assert.strictEqual(pctOf(fill.style.width), 0, '未在吃 → 宽度 0%(票面 0→0% 映射锚)');
  assert.ok(bar.classList.contains('hidden'), '未在吃 → 隐藏类在(仅进食中可见, 待机态)');
  A.ADV.player.hunger = 10;
  A.ADV.player.sat = 2;
  holdOnly('bread', 2);
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0}); /* 按下起步(T-H04 同驱动) */
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放(红期残留污染后续测试) */
    AdventureMode.onHold(true);
    for (let i = 0; i < 16; i++) AdventureMode.update(0.05); /* 0.8s = eatS 1.6s 中段 */
    assert.ok(!bar.classList.contains('hidden'), '进食中可见(隐藏类摘除)');
    assert.strictEqual(pctOf(fill.style.width), 50,
        '中段宽度=advEatFraction×100: 0.8/1.6 → 50%(票面 1.6s 中段→~50%)');
    AdventureMode.onHold(false); /* 松开=取消 */
    AdventureMode.update(0.05); /* 取消巡检 + 喂点同帧读净态 */
    assert.ok(bar.classList.contains('hidden'), '取消 → 隐藏类回归(取消即隐)');
    assert.strictEqual(A.advGetInv().slots[0].n, 2, '取消零消耗(一致性旁证, spec §3.6)');
  } finally {
    AdventureMode.onHold(false); /* 松开=取消+进度复位: 断言失败兜底必到 */
  }
  AdventureMode.cleanup();
});

test('t-fix(B-2) 完成即隐: 长按满 eatS 完成结算 → 隐藏类挂回(单件面包: 完成即空槽, PO 自动续吃自然不续)', () => {
  mem.clear();
  hungerSeam.meters = {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0};
  freshInit();
  const bar = findClass(docBody, 'eat-progress');
  assert.ok(bar, '前置: 进度条在位(红期缺装配即红)');
  A.ADV.player.hunger = 10;
  A.ADV.player.sat = 2;
  holdOnly('bread', 1); /* 单件: 完成后槽空, 连吃续段不启动——观感断言不被续吃污染(PO 裁定 BE 近似) */
  AdventureMode.onMouse(0, {x: 60, y: 24, z: 80, nx: 0, ny: 1, nz: 0});
  try {/* 追票(卫生自修): 按住轨道断言失败也必释放 */
    AdventureMode.onHold(true);
    for (let i = 0; i < 33; i++) AdventureMode.update(0.05); /* 1.65s ≥ eatS 完成(T-H04 状态机) */
    AdventureMode.update(0.05); /* 喂点读净态一帧(完成已收驱动状态) */
    assert.ok(bar.classList.contains('hidden'), '完成结算 → 隐藏类挂回(完成即隐)');
    assert.ok(!A.advGetInv().slots[0], '前置自证: 面包已耗(完成路径非取消, 连吃判据不续)');
  } finally {
    AdventureMode.onHold(false);
  }
  AdventureMode.cleanup();
});

test('t-fix(B-2) 模式隔离: 其余模式壳零进度条引用 — build/arena/focus/math/robot/tank-range(照 T-H05 锚体例)', () => {
  /* 进食进度只挂探险: 模式壳零引用 ⇒ 六页面永不建进度条 DOM(零行为变化守门,
     T-H05/T-H05b 锚同体例; 红阶段即绿——防绿期把视觉件散进别家壳) */
  for (const f of ['build.js', 'arena.js', 'focus.js', 'math.js', 'robot.js', 'tank-range.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', f), 'utf8');
    assert.strictEqual((src.match(/eat-progress|advEatProgress|mkEatProgress/gi) || []).length, 0,
        f + ' 零 eat-progress/advEatProgress/mkEatProgress 引用(进食视觉只挂探险, mode-registry 零改动)');
  }
});

test('t-fix(B-2) 装配守门 css 类面: .eat-progress 选择器族在 style.css(容器/填充条/隐藏态 — 剥注释后提取防污染)', () => {
  const css = cssPlainOf(); /* 先剥注释: 注释内嵌规则块不得到算在册(T-H05b 绿方备注) */
  for (const sel of ['.eat-progress', '.eat-progress-fill', '.eat-progress.hidden']) {
    assert.ok(cssRuleOf(css, sel).length > 0,
        'style.css 缺 ' + sel + ' 规则块(PO class 面硬契约: 类名/选择器照裁定, 不量像素)');
  }
});

test('t-fix(B-3) 窄屏块: @media (max-width: 559px) 在册且块内 .pairbar 照抄规则在位(UI 稿 §6 — 剥注释后取块提取)', () => {
  const css = cssPlainOf(); /* 注释剥离先行: 注释里抄的媒体块/规则不伪造在册 */
  const at = css.indexOf('@media (max-width: 559px)');
  assert.ok(at >= 0, 'style.css 缺 @media (max-width: 559px) 块(终审 B-3: UI 稿 §6 窄屏双条纵堆未落)');
  const open = css.indexOf('{', at);
  let depth = 0;
  let end = -1;
  for (let i = open; i < css.length; i++) {/* 花括号计数取整块体(块内嵌一层规则) */
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  assert.ok(end > open, '前置: 媒体块花括号闭合(结构完整)');
  const decl = cssRuleOf(css.slice(open, end + 1), '.pairbar');
  assert.ok(decl.length > 0, '窄屏块缺 .pairbar 规则(照抄块唯一选择器——块内选择器在册)');
  assert.ok(/flex-direction:\s*column/.test(decl), '纵堆: flex-direction: column(UI 稿 §6 照抄实值)');
  assert.ok(/gap:\s*6px/.test(decl), '堆间距: gap: 6px(照抄实值)');
  assert.ok(/width:\s*auto/.test(decl), '容器宽: width: auto(照抄实值)');
});

/* ============================================================
   T-FOR-08 死亡代价机制(P0 行为面, D 稿 death-rescue-transition-visual-spec
   v1.0.2) — 红测试: S-1 血 5 / S-2 rescue 接线 / S-9 话术表 / S-10 落点选择
   / E-16 读档兜底基线 / T-10 可站立性复核 / DR-HOME-R 同源断言。
   流程不变版(P0): 死亡仍同步完成, 零呈现改动, 零新存档键。
   ============================================================ */

/* 圈内造一块可站立格(直铺支承+两格净空, 不依赖地形分布; 距小屋中心 dx 格) */
function mkHomeCircleSpot(dx, dz) {
  const c = ADV_HUT_C;
  const X = Math.floor(c.x + dx);
  const Z = Math.floor(c.z + dz);
  setBlockRaw(X, 24, Z, 1); /* 支承实心 */
  setBlockRaw(X, 25, Z, 0); /* 站位净空 */
  setBlockRaw(X, 26, Z, 0); /* 头格净空 */
  return {x: X + 0.5, y: 25, z: Z + 0.5, yaw: 2.5};
}

test('T-9/E-16 读档兜底基线(零变化锁): 存档 hp=0/缺键/超界 → 读档满血 30(E-16 保留不改)', () => {
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [], hp: 0}));
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 30, '存档 hp=0 → 满血兜底(advLoad.hp>=1 才采用)');
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: []}));
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 30, '存档缺 hp 键 → 满血兜底');
  mem.clear();
  mem.set('adventure_world_save', JSON.stringify({_v: 1, edits: [], hp: 999}));
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 30, '存档 hp 超界(999>maxHp) → 钳满血兜底');
});

test('死亡结算(表 SETTLE/P0): 血5 双账本+落盘, 饥饿减半/饱和耗竭清零, 背包原样, 重进随档不再减半', () => {
  mem.clear();
  freshInit();
  api.add(A.advGetInv(), 'log', 7);
  const before = api.serialize(A.advGetInv());
  const pe = A.advGetPEnt();
  pe.hp = 2; A.ADV.player.hp = 2;
  A.ADV.player.hunger = 3; A.ADV.player.sat = 0; A.ADV.player.exh = 2;
  spoken.length = 0;
  AdventureMode.onVoidFall(); /* home 缺省路径(死亡仍同步完成, 流程不变版) */
  assert.strictEqual(pe.hp, 5, '实体账血 5(ADV_DEATH_HP)');
  assert.strictEqual(A.ADV.player.hp, 5, '镜像账血 5(双账本同写)');
  assert.strictEqual(A.ADV.player.hunger, 1, '饥饿 floor(3/2)=1(rescue 接线, S-2)');
  assert.strictEqual(A.ADV.player.sat, 0, '饱和清零(裁决 J-3)');
  assert.strictEqual(A.ADV.player.exh, 0, '耗竭清零(派生默认案)');
  const sv = JSON.parse(mem.get('adventure_world_save'));
  assert.strictEqual(sv.hp, 5, '结算即时落盘 hp 5(防节流窗口)');
  assert.strictEqual(sv.hunger, 1, '落盘三值随结算');
  assert.deepStrictEqual(api.serialize(A.advGetInv()), before, '背包原样(零掉落)');
  freshInit();
  assert.strictEqual(A.advGetPEnt().hp, 5, '重进血 5(随档, 读档不再抬满)');
  assert.strictEqual(A.ADV.player.hunger, 1, '重进饥饿 1(随档, 读档不再减半)');
});

test('救护话术接线(S-9): 死亡 → 盖上安抚句在先 + 到家句在后; 旧死亡话术与骷髅 toast 退役', () => {
  mem.clear();
  freshInit();
  const pe = A.advGetPEnt();
  pe.hp = 2; A.ADV.player.hp = 2;
  calls.length = 0; spoken.length = 0;
  AdventureMode.onVoidFall();
  const ia = spoken.findIndex((s) => String(s).indexOf('救护小狗来接你回家啦') >= 0);
  const ih = spoken.findIndex((s) => String(s).indexOf('你一直在努力') >= 0);
  assert.ok(ia >= 0, '盖上安抚句已播(表 SAY-R 盖上①)');
  assert.ok(ih > ia, '到家句在安抚句之后, 且首死说揭幕①(轮换按表序取下一条, S-9)');
  assert.ok(!calls.some((c) => c[0] === 'toast'), '死亡路径零文字 toast(R-17: 画面与语音已覆盖)');
  const src = fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');
  assert.ok(src.indexOf('不怕不怕，回到小屋休息好啦') < 0, '旧死亡话术退役(拆进 SAY-R 两句)');
  assert.ok(src.indexOf('💀 回到出生小屋') < 0, '骷髅 toast 退役(「满血」已不成立)');
});

test('救护话术轮换(S-9): 会话内按序轮换(两组各自取下一条), 会话复位(init)归零', () => {
  assert.ok(typeof ADV_RESCUE_SAY === 'object' && Array.isArray(ADV_RESCUE_SAY.arrive),
      'ADV_RESCUE_SAY 在册含 arrive 组(在册守卫先行, 红因纪律 conventions §7.4)');
  assert.ok(Array.isArray(ADV_RESCUE_SAY.home),
      'ADV_RESCUE_SAY 在册含 home 组(在册守卫先行)');
  mem.clear();
  freshInit();
  const grpAt = (ss, group) => {
    const at = ss.findIndex((s) => group.indexOf(String(s)) >= 0);
    return at < 0 ? -1 : group.indexOf(String(ss[at]));
  };
  const seen = [];
  for (let i = 0; i < 4; i++) {
    const pe = A.advGetPEnt();
    pe.hp = 2; A.ADV.player.hp = 2;
    spoken.length = 0;
    AdventureMode.onVoidFall();
    seen.push(spoken.map(String));
  }
  assert.deepStrictEqual(seen.map((ss) => grpAt(ss, ADV_RESCUE_SAY.arrive)), [0, 1, 2, 0],
      '盖上组按表序轮换 ①②③①');
  assert.deepStrictEqual(seen.map((ss) => grpAt(ss, ADV_RESCUE_SAY.home)), [0, 1, 0, 1],
      '到家组按表序轮换 ①②①②');
  freshInit(); /* 会话复位: advSessionResets 跑表归零 */
  const pe = A.advGetPEnt();
  pe.hp = 2; A.ADV.player.hp = 2;
  spoken.length = 0;
  AdventureMode.onVoidFall();
  const at = spoken.findIndex((s) => ADV_RESCUE_SAY.arrive.indexOf(String(s)) >= 0);
  assert.ok(at >= 0 && ADV_RESCUE_SAY.arrive.indexOf(String(spoken[at])) === 0,
      '复位后从盖上①重来(轮换计数随 advSessionResets 归零)');
});

test('死亡落点(S-10/J-4): 圈内账本 → 落账本值(x/y/z/yaw); 圈外账本 → 回落 ADV_SPAWN(小屋门口)', () => {
  mem.clear();
  freshInit();
  const spawnBefore = A.ADV.spawn;
  const pe = A.advGetPEnt();
  /* 圈内: 床边风格账本(距小屋中心 hypot(12,6)≈13.4 < 24, 铺好的可站立格) */
  A.ADV.spawn = mkHomeCircleSpot(12, 6);
  pe.hp = 2; A.ADV.player.hp = 2;
  calls.length = 0;
  AdventureMode.onVoidFall();
  let sp = calls.filter((k) => k[0] === 'spawn').pop();
  assert.deepStrictEqual([sp[1], sp[2], sp[3]], [A.ADV.spawn.x, A.ADV.spawn.y, A.ADV.spawn.z],
      '圈内: 落账本值(床边 x/y/z)');
  assert.strictEqual(sp[4] && sp[4].yaw, 2.5, '朝向随所选落点(账本 yaw)');
  /* 圈外: 旷野账本(距心约 95 > 24) → 回落小屋门口出生点 */
  A.ADV.spawn = {x: 8.5, y: 25, z: 8.5, yaw: 1};
  pe.hp = 2; A.ADV.player.hp = 2;
  calls.length = 0;
  AdventureMode.onVoidFall();
  sp = calls.filter((k) => k[0] === 'spawn').pop();
  assert.deepStrictEqual([sp[1], sp[3]], [ADV_SPAWN.x, ADV_SPAWN.z], '圈外: 回落小屋门口(门口两步)');
  A.ADV.spawn = spawnBefore;
});

test('床边可站立性复核(T-10/J-4 配套): 圈内账本落点被围(站位/头格实心) → 同样回落 ADV_SPAWN', () => {
  mem.clear();
  freshInit();
  const spawnBefore = A.ADV.spawn;
  const spot = mkHomeCircleSpot(12, 6);
  const X = Math.floor(spot.x);
  const Z = Math.floor(spot.z);
  setBlockRaw(X, 25, Z, 3); /* 站位格被围(实心) */
  setBlockRaw(X, 26, Z, 3); /* 头格被围(两格净空破) */
  A.ADV.spawn = spot;
  const pe = A.advGetPEnt();
  pe.hp = 2; A.ADV.player.hp = 2;
  calls.length = 0;
  AdventureMode.onVoidFall();
  const sp = calls.filter((k) => k[0] === 'spawn').pop();
  assert.deepStrictEqual([sp[1], sp[3]], [ADV_SPAWN.x, ADV_SPAWN.z],
      '不可站立 → 同样回落小屋门口(§2.2 落点可站立性; 方块读在结算帧有效)');
  A.ADV.spawn = spawnBefore;
});

test('家环半径同源(DR-HOME-R): 死亡落点判据读 difficulty-core 的 ADV_HOME_SAFE_R 同一常量, 非复制字面值', () => {
  mem.clear();
  freshInit();
  const spawnBefore = A.ADV.spawn;
  const spot = mkHomeCircleSpot(28, 0); /* 水平距 28: 真值 24 圈外, 拨 40 圈内 */
  A.ADV.spawn = spot;
  const pe = A.advGetPEnt();
  pe.hp = 2; A.ADV.player.hp = 2;
  calls.length = 0;
  AdventureMode.onVoidFall();
  let sp = calls.filter((k) => k[0] === 'spawn').pop();
  assert.notDeepStrictEqual([sp[1], sp[3]], [spot.x, spot.z],
      '半径真值 24: 28 格账本在圈外(回落小屋门口)');
  globalThis.ADV_HOME_SAFE_R = 40; /* 拨同一常量: 判据必须随动(读共享常量的行为证明) */
  pe.hp = 2; A.ADV.player.hp = 2;
  calls.length = 0;
  AdventureMode.onVoidFall();
  sp = calls.filter((k) => k[0] === 'spawn').pop();
  assert.deepStrictEqual([sp[1], sp[3]], [spot.x, spot.z],
      '半径拨 40: 同一账本落点落在圈内(常量同源, 没有抄死的第二份)');
  globalThis.ADV_HOME_SAFE_R = 24; /* 还原(与 difficulty-core 设计初值一致) */
  A.ADV.spawn = spawnBefore;
});

test('T-FOR-08 防御写回不变量: 残血受击后实体与回执对齐(pe.hp=回执值, pe.dead=false) — 假死残留不泄漏', () => {
  mem.clear();
  freshInit();
  const pe = A.advGetPEnt();
  pe.hp = 5; A.ADV.player.hp = 5; /* 血 5 救护档(残血受击场景, advHitPlayer 评审注记微修) */
  nextHit = {hp: 20, dead: false, freshDead: false}; /* 回执脚本: 存活 */
  A.advHitPlayer(10, 1, 0, 0); /* 10 伤: 装具对玩家真跑 hitState(5-10→假死残留), 回执报存活 */
  assert.strictEqual(pe.hp, 20, '实体血对齐回执写回(20, 覆盖真跑假死的 0 — 防御性同值写回语义)');
  assert.strictEqual(pe.dead, false, '实体存活对齐回执(假死残留不泄漏, 怪物 AI 索敌不卡死)');
  AdventureMode.cleanup();
});
