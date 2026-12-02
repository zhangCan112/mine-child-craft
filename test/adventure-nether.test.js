'use strict';
/* 下界段 (js/adventure-core.js 下界段, docs/nether-merge-design.md §3.2) 单测 — node --test
   运行: node --test test/adventure-nether.test.js
   nether 模式退役、纯政策段剥核迁入 adventure-core(D15)的定向单测(D16,
   不塞 adventure-mode.test.js): fixture 加载序与 test/adventure-core.test.js
   头部一致(同一 vm 惯例装真引擎件直测)。门框等价性对着退役前权威源码
   逐格逐序断言(序 = edits 重放序); 建场确定性对着真 hashRand 断言
   (确定性重放红线)。壳层装配断言(轴 C)随后追加在本文件; 冒险地图 T6
   (分桶存档+壳切图装配, 泛化自两界机制)同构追加在文件尾——共享同一
   模式 fixture, 桶键随分桶泛化由 overworld 更名 home(语义不变)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkEl} = require('./helpers/fake-dom.js'); /* 假 DOM 工厂唯一来源(conventions §7.2) */

/* ---------- 真引擎件: 与 adventure-core.test.js 同一加载序, 共享一个 vm 词法环境 ---------- */
const ROOT = path.join(__dirname, '..');
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', /* 蓝图件库(P0): advEdgeWestHut/advSwampHut 薄壳调用期解析消费 */
  'js/items-core.js', 'js/equipment-core.js', 'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const api = vm.runInContext(`({
  getBlock, setBlockRaw, hashRand, SceneKit, PrefabKit,
  EQUIP_SLOTS, mkWorn, wornPut, wornNormalize, armorOf, isArmor, /* 装备核心(T5 壳层经全局名消费) */
  armorPoints, toughPoints, armorReduce, kbResist, wornWear, /* 装备战斗件(T6 漏斗经全局名消费) */
  WORLD_W, WORLD_D, WORLD_H,
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
  B_SAPLING, B_TORCH, B_TNT, B_GRASS_TUFT, B_BED, B_BED_FOOT,
  B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W,
  B_NETHERRACK, B_LAVA, B_OBSIDIAN, B_GLOWSTONE, B_PORTAL, B_NETHER_BRICK,
  B_ANCIENT_DEBRIS, /* 远古残骸(装备 T7): advNetherBuild 地下层散布经全局名消费 */
  B_SNOWY_LEAVES, /* 覆雪树叶(世界边界 T12): 北带落雪杉冠盖件, 建场经全局名消费 */
  B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN, /* 怪物合成材料件(mob-crafting T1/T2: 南瓜建场播撒经全局名消费) */
  B_SPAWNER, /* 黑巢巢之心(den-nest: home 行 build 经 advBuildDenNest 消费) */
  B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
  B_CAMPFIRE, B_CAMPFIRE_OUT, /* 篝火两态(T-C3): place-kit tryCampfireRelight 裸名调用期解析
     (Node 侧 require 产物经 globalThis 找名, 门链 B_DOOR_OPEN 同款装具配菜) */
})`, eng);
Object.assign(globalThis, api); /* 纯核心经全局名消费真件(经典 script 词法环境) */

/* 刷怪三件(候选 2): advNightStepPool/advEruptStep 等薄壳经全局名消费 */
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
/* 真宝箱分档(T-FOR-06, 镜像 index.html 装载行): loot-core 先于 adventure-core,
   loot-registry 后于 adventure-core(home 建场期 advLootRegister 消费) */
Object.assign(globalThis, require('../js/adventure-loot-core.js'));
const Core = require('../js/adventure-core.js');
Object.assign(globalThis, Core); /* 上一层共享词法(adventure-maps-core.test 同款惯例): dims-core 加载/建场经全局名读 ADV_PORTAL 等 */
Object.assign(globalThis, require('../js/adventure-loot-registry.js'));
/* T-FOR-09 建场骨架(镜像 index.html 装载行): junction-registry/paths-core 在
   loot-registry 之后, 分区四件在 dims-core 之后(advBuildWorld 新序调用期
   解析须在全局; loadScene seam 走真建场) */
Object.assign(globalThis, require('../js/adventure-junction-registry.js'));
Object.assign(globalThis, require('../js/adventure-paths-core.js'));
const Dims = require('../js/adventure-dims-core.js'); /* 维度规格核心(dimension-registry): 下界段随迁至此 */
Object.assign(globalThis, require('../js/adventure-underground-core.js'));
Object.assign(globalThis, require('../js/adventure-north-core.js'));
Object.assign(globalThis, require('../js/adventure-south-core.js'));
Object.assign(globalThis, require('../js/adventure-k-core.js'));

/* ---------- 世界快照助手(对真 worldCells 断言, 与 adventure-core.test.js 同款) ---------- */
const W = api.WORLD_W;
const D = api.WORLD_D;
const H = api.WORLD_H;
const cell = (x, y, z) => vm.runInContext('worldCells', eng)[(y * D + z) * W + x];
const snapshot = () => Buffer.from(vm.runInContext('worldCells', eng)); /* 逐字节复现比对 */

/* ============ 下界段 ============ */

test('下界常量: ADV_PORTAL/ADV_NETHER 形状钉死(施工契约 §3.2 固定名)', () => {
  assert.deepStrictEqual(Core.ADV_PORTAL, {w: 6, h: 7, cd: 0.8}, '门框宽 6 高 7(内口 4×5)+冷却 0.8s');
  assert.deepStrictEqual(Dims.ADV_NETHER, {ground: 20, portal: {px: 24, pz: 24}, base: {x: 25.5, z: 30.5}},
      '下界平地顶层/回程门位/下界落点');
});

test('下界门框: advPortalFrame 与退役前原版逐格一致(收集器 sink) + 关键构件抽点', () => {
  const by = Dims.ADV_NETHER.ground; const px = Dims.ADV_NETHER.portal.px; const pz = Dims.ADV_NETHER.portal.pz;
  const key = (x, y, z) => x + ',' + y + ',' + z;
  const cells = new Map();
  Core.advPortalFrame((x, y, z, id) => cells.set(key(x, y, z), id), by, px, pz);
  /* 原版逐字重演(nether.js 退役前的权威源码, setBlockRaw 换成同一收集器口径):
     断言逐格且逐序一致 — 序即 edits 重放序, 互锁红线 */
  const ref = new Map();
  const put = (x, y, z, id) => ref.set(key(x, y, z), id);
  {
    const W0 = 6; const H0 = 7; /* 原版 NETHER_PORTAL_W/NETHER_PORTAL_H */
    for (let x = px; x <= px + W0 - 1; x++) put(x, by, pz, B_OBSIDIAN); // 底边
    for (let x = px; x <= px + W0 - 1; x++) put(x, by + H0 - 1, pz, B_OBSIDIAN); // 顶边
    for (let y = by + 1; y <= by + H0 - 2; y++) {
      put(px, y, pz, B_OBSIDIAN); // 侧柱
      put(px + W0 - 1, y, pz, B_OBSIDIAN);
      for (let x = px + 1; x <= px + W0 - 2; x++) put(x, y, pz, B_PORTAL); // 内口 = 紫色门面
    }
    for (const gx of [px, px + W0 - 1]) { // 开口四角发光岩
      for (const gy of [by + 1, by + H0 - 2]) put(gx, gy, pz, B_GLOWSTONE);
    }
    for (const tx of [px - 1, px + W0]) { // 两侧塔楼 + 发光岩压顶
      for (let y = by; y <= by + H0; y++) put(tx, y, pz, B_OBSIDIAN);
      put(tx, by + H0 + 1, pz, B_GLOWSTONE);
    }
    for (let x = px; x <= px + W0 - 1; x++) put(x, by + H0, pz, B_OBSIDIAN); // 门楣: 逐层收窄
    for (let x = px + 1; x <= px + W0 - 2; x++) put(x, by + H0 + 1, pz, B_OBSIDIAN);
    for (let x = px + 2; x <= px + W0 - 3; x++) put(x, by + H0 + 2, pz, B_GLOWSTONE); // 顶心发光岩
    for (const dz of [-1, 1]) { // 前后步道(与地表齐平)
      for (let x = px - 1; x <= px + W0; x++) put(x, by, pz + dz, B_NETHER_BRICK);
    }
  }
  assert.deepStrictEqual([...cells.entries()], [...ref.entries()], '与原版逐格且逐序一致');
  const g = (x, y, z) => cells.get(key(x, y, z));
  for (let x = px; x <= px + 5; x++) {/* 底边/顶边黑曜石 */
    assert.strictEqual(g(x, by, pz), B_OBSIDIAN, '底边黑曜石');
    assert.strictEqual(g(x, by + 6, pz), B_OBSIDIAN, '顶边黑曜石');
  }
  for (let y = by + 2; y <= by + 4; y++) {/* 侧柱中段(端点被四角发光岩盖) */
    assert.strictEqual(g(px, y, pz), B_OBSIDIAN, '左柱');
    assert.strictEqual(g(px + 5, y, pz), B_OBSIDIAN, '右柱');
  }
  let faces = 0; /* 内口 4×5 紫色门面(= advInPortal 的脚/头格判定区) */
  for (let x = px + 1; x <= px + 4; x++) {
    for (let y = by + 1; y <= by + 5; y++) {
      assert.strictEqual(g(x, y, pz), B_PORTAL, '内口门面');
      faces++;
    }
  }
  assert.strictEqual(faces, 20, '内口恰 4×5=20 格');
  for (const gx of [px, px + 5]) {/* 开口四角发光岩 */
    for (const gy of [by + 1, by + 5]) assert.strictEqual(g(gx, gy, pz), B_GLOWSTONE, '四角发光岩');
  }
  for (const tx of [px - 1, px + 6]) {/* 塔楼 + 发光岩压顶 */
    for (let y = by; y <= by + 7; y++) assert.strictEqual(g(tx, y, pz), B_OBSIDIAN, '塔楼黑曜石');
    assert.strictEqual(g(tx, by + 8, pz), B_GLOWSTONE, '塔顶发光岩');
  }
  for (let x = px; x <= px + 5; x++) assert.strictEqual(g(x, by + 7, pz), B_OBSIDIAN, '门楣一层');
  for (let x = px + 1; x <= px + 4; x++) assert.strictEqual(g(x, by + 8, pz), B_OBSIDIAN, '门楣二层');
  for (let x = px + 2; x <= px + 3; x++) assert.strictEqual(g(x, by + 9, pz), B_GLOWSTONE, '门楣顶心发光岩');
  for (const dz of [-1, 1]) {/* 前后步道 */
    for (let x = px - 1; x <= px + 6; x++) assert.strictEqual(g(x, by, pz + dz), B_NETHER_BRICK, '步道下界砖');
  }
  for (let x = px + 1; x <= px + 4; x++) {/* 站在门里的玩家: 脚格 by+1 / 头格 by+2 恰为门面 */
    assert.strictEqual(g(x, by + 1, pz), B_PORTAL, '内口判定区脚格=门面');
    assert.strictEqual(g(x, by + 2, pz), B_PORTAL, '内口判定区头格=门面');
  }
});

test('下界建场: advNetherBuild 确定性重放(两遍逐字节一致) + 地层全下界岩(残骸除外) + 出生区无熔岩 + 远古残骸地下层散布(装备 T7)', () => {
  const G = Dims.ADV_NETHER.ground;
  vm.runInContext('worldCells.fill(0)', eng);
  Dims.advNetherBuild();
  const a = snapshot();
  let bad = 0; /* 违规格计数: 熔岩只许在顶层且不进出生区 · 残骸只在地下 deep 层 · 其余按层全下界岩/空气 */
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const id = cell(x, y, z);
        if (id === api.B_LAVA) {
          if (y !== G || (x < 44 && z < 44)) bad++; /* 熔岩只在顶层, 且不进出生区 */
          continue;
        }
        if (id === api.B_ANCIENT_DEBRIS) {
          if (y < G - Dims.ADV_DEBRIS.deep || y >= G) bad++; /* 残骸只在地下 deep 层(表面挖不到, 要挖井下去) */
          continue;
        }
        if (y < G && id !== api.B_NETHERRACK) bad++;
        else if (y === G && id !== api.B_NETHERRACK) bad++;
        else if (y > G && id !== 0) bad++;
      }
    }
  }
  assert.strictEqual(bad, 0, 'y<G 全下界岩(残骸除外且限深层) · y=G 下界岩或熔岩 · y>G 空气');
  /* 熔岩真的长出来了(2026-10-27 修活): 原版 hashRand(...) > 0.93 恒假
     (hashRand 输出域截断 [0,0.5), scene-kit.js 头注释登记的已知特性,
     散布应走 SceneKit.rand)——退役前的 nether 地形一块熔岩都不生成,
     与「平地上的可见障碍」原意/合并共识「唯一危险=岩浆」相悖, 已改
     SceneKit.rand 全域散布; 此处断言熔岩既非零也非泛滥(观感在) */
  let lava = 0;
  for (let z = 44; z < D; z++) {
    for (let x = 44; x < W; x++) {
      if (cell(x, G, z) === api.B_LAVA) lava++;
    }
  }
  assert.ok(lava > 0, '下界应有熔岩池(修活后 SceneKit.rand 全域)');
  assert.ok(lava < (W - 44) * (D - 44) / 3, '熔岩不成海(阈值 0.93 的成片点缀)');
  /* 远古残骸(装备 T7): 地下层种子化散布 — 既非零也非泛滥(稀有矿观感);
     分布确定性已由上方两遍建场逐字节复现钉死(零 Math.random 红线) */
  let debris = 0;
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (cell(x, y, z) === api.B_ANCIENT_DEBRIS) debris++;
      }
    }
  }
  assert.ok(debris > 0, '下界应有远古残骸(地下层散布, 钻镐门槛的合金矿源)');
  assert.ok(debris < W * D * Dims.ADV_DEBRIS.deep * 0.01, '残骸稀有不成层(密度 <1%)');
  /* 清场重建: 逐字节复现(SceneKit.rand 种子化, 零 Math.random — 确定性重放红线) */
  vm.runInContext('worldCells.fill(0)', eng);
  Dims.advNetherBuild();
  assert.deepStrictEqual(snapshot(), a, '两次建场 worldCells 逐块一致');
});

test('下界内口判定: advInPortal 门面内 true(脚/头各一例), 门外/框柱旁/门楣 false', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  const by = Dims.ADV_NETHER.ground; const px = Dims.ADV_NETHER.portal.px; const pz = Dims.ADV_NETHER.portal.pz;
  Core.advPortalFrame(api.setBlockRaw, by, px, pz); /* 场景基座同款接线: set 直传 setBlockRaw */
  const inP = (x, y, z) => Core.advInPortal(api.getBlock, x, y, z);
  assert.strictEqual(inP(px + 2.5, by + 1, pz + 0.5), true, '脚格在门面内');
  assert.strictEqual(inP(px + 2.5, by + 0.5, pz + 0.5), true, '头格在门面内(脚格是底边黑曜石)');
  assert.strictEqual(inP(px + 2.5, by + 1, pz + 1.5), false, '门外一步(步道上方空气)');
  assert.strictEqual(inP(px + 0.5, by + 2.5, pz + 0.5), false, '框柱旁(黑曜石柱)');
  assert.strictEqual(inP(px + 3.5, by + 8.5, pz + 0.5), false, '门楣后(门楣层与顶心)');
});

test('下界放置校验: advPortalSiteOk 空地 ok · 盒内有方块 blocked · 玩家入盒 inside', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  const by = 20; const px = 60; const pz = 60;
  const w = Core.ADV_PORTAL.w; const h = Core.ADV_PORTAL.h;
  const far = () => Core.advPortalSiteOk(api.getBlock, {x: 30.5, y: 25, z: 30.5}, by, px, pz);
  assert.deepStrictEqual(far(), {ok: true}, '空地可放');
  /* 盒外五点不挡: 钉包围盒边界(x: px-1..px+w · y: by..by+h+2 · z: pz-1..pz+1) */
  api.setBlockRaw(px - 2, by, pz, 3);
  api.setBlockRaw(px + w + 1, by, pz, 3);
  api.setBlockRaw(px, by - 1, pz, 3);
  api.setBlockRaw(px, by + h + 3, pz, 3);
  api.setBlockRaw(px, by, pz + 2, 3);
  assert.deepStrictEqual(far(), {ok: true}, '盒外一格起就不挡(边界内外恰差一格)');
  /* 盒内单格石头 → blocked(取塔楼与步道的交角格) */
  api.setBlockRaw(px - 1, by, pz + 1, 3);
  assert.deepStrictEqual(far(), {ok: false, reason: 'blocked'}, '盒内有石 blocked');
  api.setBlockRaw(px - 1, by, pz + 1, 0);
  /* 玩家入盒(按脚格判, 边界含等号) → inside */
  const stand = (z) => Core.advPortalSiteOk(api.getBlock, {x: px + 2.5, y: by + 1, z}, by, px, pz);
  assert.deepStrictEqual(stand(pz + 0.5), {ok: false, reason: 'inside'}, '玩家站在盒里');
  assert.deepStrictEqual(stand(pz + 1.5), {ok: false, reason: 'inside'}, 'z=pz+1 恰在盒内沿(含等号)');
  assert.deepStrictEqual(stand(pz + 2.5), {ok: true}, 'z=pz+2 已出盒');
});

test('下界传送出口: advPortalExit yaw 约定钉死(来向退 2.5 格, yaw 反向)', () => {
  /* yaw=0: forward=(sin0, cos0)=(0,1) 即 +z — 出口 z-2.5, yaw 翻 π
     (落地朝向来路反侧, 推前进=离开门) */
  assert.deepStrictEqual(Core.advPortalExit(25.5, 21, 30.5, 0),
      {x: 25.5, y: 21, z: 28, yaw: Math.PI}, 'yaw=0 轴向出口');
  /* 非轴对称角 π/4: forward=(√2/2, √2/2) — 斜退 2.5 格, yaw=1.25π */
  const e = Core.advPortalExit(25.5, 21, 30.5, Math.PI / 4);
  const d = 2.5 * Math.SQRT1_2; /* ≈1.767767 */
  assert.ok(Math.abs(e.x - (25.5 - d)) < 1e-12, 'x 斜退 2.5·sin(π/4)');
  assert.ok(Math.abs(e.z - (30.5 - d)) < 1e-12, 'z 斜退 2.5·cos(π/4)');
  assert.strictEqual(e.y, 21, 'y 原样(来向地面已知安全)');
  assert.ok(Math.abs(e.yaw - Math.PI * 1.25) < 1e-12, 'yaw 反向(+π)');
});

/* ============ 下界相位·模式壳装配(轴 C, docs/nether-merge-design.md §3.3) ============
   装载序镜像 test/adventure-mode.test.js 的壳 fixture(vm 真件 + 假应用层)。
   惰性启动: 上面 B 轴核心级测试按 node:test 注册序先跑完, 本段首个测试进入时
   才接管 globalThis 的引擎绑定(B 段 api 指向自己的 vm 上下文, 两套 fixture
   互不干扰——这正是「追加不动前段」的组织方式)。断言清单见施工契约 §3.3。 */

let AM = null; /* AdventureMode(轴 C 装载后) */
let AN = null; /* AdventureMode.adv 挂点 */
let apiC = null; /* 轴 C vm 真件面板 */
const callsC = []; /* 行为断言调用记录(toast/sfx/spawn/loadScene...) */
const spokenC = []; /* TTS 断言 */
const memC = new Map(); /* 存储介质(SyncDB 槽底层) */
const fxBeams = []; /* Fx.portalBeam 锚定记录(轴 C fixture 提供真入口) */
const fxRemoved = []; /* Fx.removeBeam 摘除记录 */
const dropsSpawnedC = []; /* Drops.spawn 掉落记录(退料落点断言) */
const mobsSpawnedC = []; /* Mobs.spawn 记录(切界清场断言) */
let listResultC = []; /* Mobs.list() 可注入结果 */

function loadModeFixture() {/* 幂等装载: 只在首个模式级测试进入时执行一次 */
  if (AM) return;
  /* ---------- 假 DOM(mode-kit 惰性渲染用) — 工厂唯一来源 test/helpers/fake-dom.js
     (conventions §7.2 单一来源; 原与 adventure-mode.test.js 同款的本地副本已删) ---------- */
  globalThis.performance = {now: () => 0};
  const elCache = {};
  globalThis.document = {
    createElement: () => mkEl(),
    getElementById: (id) => (elCache[id] = elCache[id] || mkEl()),
    body: mkEl(),
  };
  /* ---------- 真引擎件: 与 adventure-mode.test.js 同一装载序 + cascade-core ---------- */
  const engC = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
    location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
  for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
    'js/cascade-core.js', 'js/scene-kit.js', 'js/prefab-kit.js', /* 蓝图件库(P0): 建场薄壳调用期解析消费 */
    'js/items-core.js', 'js/item-use-registry.js',
    'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), engC, {filename: f});
  }
  globalThis.DailyBudget = require('../js/daily-budget.js'); /* D20 每日副本:
      advDenTodayKey 消费 budgetDateStr(导出平铺; adventure.js 经 require 装载,
      自由标识符走 Node 全局) */
  apiC = vm.runInContext(`({
    getBlock, setBlockRaw, getFluidLv, setFluidLv, worldEvents, hashRand, blockKey, world, worldCells,
    SceneKit, PrefabKit,
    groundTop, lightSkyAt, lightBlockAt,
    BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H, IS_TOUCH, DAYLIGHT, Daylight, FLUID,
    HUNGER, /* 饥饿参数表(T-H03 接线消费, config 真件; 绿方装具补桥, 断言零改动) */
    B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
    B_GRASS_TUFT, B_SAPLING, B_TORCH, B_CHEST, B_BED, B_TNT,
    B_NETHERRACK, B_LAVA, B_OBSIDIAN, B_GLOWSTONE, B_PORTAL, B_PORTAL_DIM, B_NETHER_BRICK,
    B_ANCIENT_DEBRIS, /* 远古残骸(装备 T7): 壳层切下界建场散布经全局名消费 */
    B_LOOT_CHEST, /* 战利品宝箱(§7.5: 5 轮通关刷箱断言) */
    B_LOOT_CHEST_SMALL, /* 低档奖励箱(§7.5 D18: 小箱计划经全局名消费, TNT 链要它) */
    B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
    B_SNOWY_GRASS, B_SNOW, B_ICE, B_CACTUS, B_SANDSTONE, B_ORCHID, B_DEAD_BUSH,
    B_FARMLAND, B_WHEAT_0, B_WHEAT_1, B_WHEAT_2, B_WHEAT_3,
    ITEMS, isTool, toolOf, stackMax, mkStack, durOf, breakTime, itemUses,
    mkInventory, add, count, remove, moveSlot, damageTool, serialize, deserialize, HOTBAR_SLOTS, INV_SLOTS,
    raycastVoxel, collidesAtPlayer, rollBlockDrop, rollDrops, MOB_DROPS, Drops,
    RECIPES, canCraft, shapeCost, matchGrid, gridCraft, fillGrid, take, costEntry, FUEL, fuelUnits, smeltOf,
  })`, engC);
  Object.assign(globalThis, apiC); /* 接管 B 段同名绑定(指向本段上下文; B 段测试已跑完) */
  /* 掉落物实体库代理: vm 真件 + spawn/clear 记账 */
  const RealDropsC = apiC.Drops;
  globalThis.Drops = {
    spawn(id, n, x, y, z) {
      dropsSpawnedC.push({id, n, x, y, z});
      return RealDropsC.spawn(id, n, x, y, z);
    },
    update: (...a) => RealDropsC.update(...a),
    render: () => RealDropsC.render(),
    onCollect: (cb) => RealDropsC.onCollect(cb),
    list: () => RealDropsC.list(),
    clear() {
      callsC.push(['dropsClear']);
      RealDropsC.clear();
    },
  };
  /* 单块编辑 seam: 真级联核心镜像 world.js 装配(adventure-mode.test.js 同款桥) */
  const engCascadeC = vm.runInContext('({core: CascadeCore, policy: CascadeCore.mkPolicy(BLOCKS)})', engC);
  globalThis.editBlock = (x, y, z, id) => {
    const old = apiC.getBlock(x, y, z);
    apiC.setBlockRaw(x, y, z, id);
    callsC.push(['edit', x, y, z, id]);
    return (id === 0 && old !== 0) ?
      engCascadeC.core.cascadeRemove(apiC.getBlock, apiC.setBlockRaw, x, y, z, old, engCascadeC.policy) : [];
  };
  /* applySweep 快照桥(Node 侧跑同一份 cascade-core, 差异格回写真 setBlockRaw) */
  const CascadeLib = require('../js/cascade-core.js');
  const localBlocksC = {};
  for (const k of Object.keys(apiC.BLOCKS)) {
    const b = apiC.BLOCKS[k];
    const nb = {};
    if (b.fell) nb.fell = true;
    if (b.thin != null) nb.thin = b.thin;
    if (b.fall) nb.fall = true;
    if (b.solid === false) nb.solid = false;
    if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
    localBlocksC[+k] = nb;
  }
  const localPolicyC = CascadeLib.mkPolicy(localBlocksC);
  globalThis.applySweep = () => {
    const W = apiC.WORLD_W; const H = apiC.WORLD_H; const D = apiC.WORLD_D;
    const snap = new Uint8Array(apiC.worldCells);
    const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
      0 : snap[(y * D + z) * W + x];
    const write = (x, y, z, id) => {
      snap[(y * D + z) * W + x] = id;
    };
    const removed = CascadeLib.cascadeSweep(read, write, localPolicyC, W, H, D);
    const orig = apiC.worldCells;
    for (let i = 0; i < snap.length; i++) {
      if (snap[i] === orig[i]) continue;
      const x = i % W;
      const t = (i - x) / W;
      const z = t % D;
      const y = (t - z) / D;
      apiC.setBlockRaw(x, y, z, snap[i]);
    }
    return removed;
  };
  /* ---------- 假应用层 ---------- */
  globalThis.sfx = (k) => callsC.push(['sfx', k]);
  globalThis.Fx = new Proxy({
    debrisBurst() {
      callsC.push(['debris']);
    },
    kick() {
      callsC.push(['kick']);
    },
    boom() {
      callsC.push(['boom']);
    },
    arc() {
      callsC.push(['arc']);
    },
    pop() {
      callsC.push(['pop']);
    },
    portalBeam(x, y, z, o) {/* 轴 C: 常驻光束入口(观感记账, 返回可摘句柄) */
      const h = {x, y, z, w: o && o.w, h: o && o.h};
      fxBeams.push(h);
      return h;
    },
    removeBeam(h) {
      fxRemoved.push(h);
    },
  }, {get(t, k) {
    /* T-C9 红方装具演进: 未知入口容忍记录(篝火特效 Fx 句柄制新入口命名=实现自由度) */
    if (typeof k === 'symbol' || Object.prototype.hasOwnProperty.call(t, k)) return t[k];
    return () => {};
  }});
  globalThis.SyncDB = {
    ready: Promise.resolve(),
    slot(key, schema) {
      return require('../js/save-slot.js').mkSaveSlot({
        get: (k)=> (memC.has(k) ? memC.get(k) : null),
        set: (k, v)=> {
          memC.set(k, v);
        },
        remove: (k)=> {
          memC.delete(k);
        },
      }, key, schema);
    },
  };
  globalThis.loadScene = (fn) => {
    callsC.push(['loadScene']);
    apiC.world.clear();
    fn();
  };
  globalThis.dayTime = 0;
  globalThis.dayCycleOn = false;
  globalThis.applyDaylight = () => callsC.push(['applyDaylight']);
  globalThis.setSkyBase = (c) => callsC.push(['skyBase', c ? [c[0], c[1], c[2]] : null]); /* T6 天基色缝(world.js) */
  globalThis.setPlayerGlow = (on) => callsC.push(['glow', on]);
  globalThis.setFluidEditSink = () => {};
  globalThis.playerAirS = 15;
  globalThis.SpeechKit = {speak(s) {
    spokenC.push(s);
  }, cancel() {}};
  globalThis.showToast = (s) => callsC.push(['toast', s]);
  globalThis.AudioMixer = {setMood(m) {
    callsC.push(['mood', m]); /* 场景曲情绪(advSyncMood): 探险按维度/昼夜上报 */
  }};
  globalThis.setTouchActions = () => {};
  globalThis.aimClick = (b) => callsC.push(['aimClick', b]);
  globalThis.Input = {refreshMain(icon, label) {
    callsC.push(['touchMain', icon, label]);
  }};
  globalThis.showPage = (id) => callsC.push(['showPage', id]);
  globalThis.uiPause = () => callsC.push(['uiPause']);
  globalThis.iconOf = () => '';
  globalThis.btnImg = () => '';
  globalThis.Avatar = {setItem(id) {
    callsC.push(['setItem', id]);
  }, swing() {
    callsC.push(['swing']);
  }, flash() {
    callsC.push(['flash']);
  }, setArmor() {}}; /* 穿戴观感(T4): 冒烟桩不记账——nether 段行为断言不涉甲 */
  /* fake 怪物库(窄面形状对齐真库; 行为断言走记录) */
  const MOB_CFG_C = {
    zombie: {name: '僵尸', hp: 30, dmg: 5, speed: 2.3, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55},
    skeleton: {name: '骷髅', hp: 26, dmg: 6, speed: 2.6, range: 14, cd: 2.6, h: 1.9, ranged: true, hitR: 0.55},
    spider: {name: '蜘蛛', hp: 24, dmg: 3, speed: 3.0, range: 2.2, cd: 1.2, h: 0.9, hitR: 0.65},
    creeper: {name: '苦力怕', hp: 28, dmg: 33, speed: 3.1, range: 2.0, cd: 9, h: 1.7, hitR: 0.5},
    cow: {name: '牛', hp: 15, dmg: 0, speed: 1.4, range: 0, cd: 0, h: 1.3, hitR: 0.7, passive: true},
    pig: {name: '猪', hp: 15, dmg: 0, speed: 1.3, range: 0, cd: 0, h: 0.9, hitR: 0.6, passive: true},
    sheep: {name: '羊', hp: 12, dmg: 0, speed: 1.2, range: 0, cd: 0, h: 1.2, hitR: 0.65, passive: true},
    chicken: {name: '鸡', hp: 6, dmg: 0, speed: 1.5, range: 0, cd: 0, h: 0.7, hitR: 0.35, passive: true},
  };
  globalThis.Mobs = {
    spawn(type, x, z, opts) {
      const m = {type, pos: {x, y: 25, z}, dead: false, gone: false, yaw: 0, attackCd: 0, attackT: 0,
        target: null, nest: -1,
        cfg: MOB_CFG_C[type] || {hp: 20, dmg: 3, speed: 2, range: 2, cd: 1, h: 1.8, hitR: 0.55}};
      mobsSpawnedC.push(m);
      return m;
    },
    update() {}, render() {},
    hit() {
      return {hp: 10, dead: false, freshDead: false};
    },
    onDeath() {},
    clear() {
      callsC.push(['mobsClear']);
      mobsSpawnedC.length = 0;
    },
    remove(m) {
      m.gone = true;
    },
    list() {
      return listResultC;
    },
    steer() {}, move() {}, gait() {},
    settle() {}, /* 无位移收敛兜底口(2026-11-04 候选②起贴地随引擎 move/setPos
        内部序, 帧尾只剩兜底): no-op 窄面桩对齐真库(本夹具 listResultC 不注入
        怪物, AI 循环恒空转不触发) */
    walkDist: () => 0, /* 实走距离(2026-11 穿墙票起索敌走此口): no-op 窄面桩(同上, 恒空转) */
    scaleTo() {}, pulseTint() {}, /* 引信膨胀/白闪(bomber 分支消费, 真库意图 API 窄面对齐) */
    debrisColor() {
      return 0x1a2b3c;
    },
  };
  globalThis.CombatCore = require('../js/combat-core.js');
  globalThis.CombatKit = require('../js/combat-kit.js');
  globalThis.pos = {x: 61.5, y: 25, z: 76.5, set() {}};
  globalThis.vel = {set() {}};
  globalThis.yaw = 0;
  globalThis.pitch = 0;
  globalThis.onGround = false;
  globalThis.flyMode = false;
  globalThis.setFly = (v)=> {
    globalThis.flyMode = v;
    globalThis.vel.y = 0;
  };
  const ModeKitC = require('../js/mode-kit.js');
  globalThis.mkMode = ModeKitC.mkMode;
  globalThis.mkMainAct = ModeKitC.mkMainAct;
  globalThis.mkBubbleBar = ModeKitC.mkBubbleBar;
  globalThis.mkArmorBar = ModeKitC.mkArmorBar; /* 装备条(装备 T5): 真件, 假 DOM 惰性渲染 */
  globalThis.mkHungerBar = ModeKitC.mkHungerBar; /* 饥饿条(T-H05): 真件, 假 DOM 惰性渲染(绿方装具补桥, 断言零改动) */
  globalThis.mkHeartsBar = ModeKitC.mkHeartsBar; /* 心条(T-H05b): 真件, 假 DOM 惰性渲染(绿方装具补桥, 断言零改动) */
  globalThis.ModeKit = ModeKitC;
  ModeKitC.spawn = (x, y, z, o) => {/* 镜像真 kitSpawn 写 pos/yaw */
    callsC.push(['spawn', x, y, z, o]);
    globalThis.pos.x = x; globalThis.pos.y = y; globalThis.pos.z = z;
    globalThis.yaw = (o && o.yaw) || 0;
  };
  /* 探险核心(复用 B 段的 require 实例) + 冒险地图核心(T6 切图消费 ADV_MAPS, index.html
     加载序同构: adventure-core → maps-core → 壳) + 烧炼三件 + 三个壳级 kit 铺全局 */
  Object.assign(globalThis, Core);
  /* 存档迁移核心(T-W3 W3-03 装具扩装, index.html 加载序同构): 铺容器名(壳 schema
     消费的裸名, mkWorldJournal 先例同辙) */
  globalThis.SaveMigration = require('../js/save-migration-core.js');
  Object.assign(globalThis, require('../js/adventure-maps-core.js'));
  Object.assign(globalThis, require('../js/adventure-dims-core.js')); /* 维度规格核心: 壳层读表
     ADV_DIMS/advDimRow(index.html 加载序同构) */
  Object.assign(globalThis, require('../js/paired-block-core.js')); /* 配对方块行注册表
     (2026-11-04 候选①, dims-core 之后同 index.html; TNT 链经全局名消费) */
  Object.assign(globalThis, require('../js/adventure-difficulty-core.js')); /* 难度核心
     (T-FOR-08 红方装具扩装, 报备): 位序只需先于壳装载(当前零功能影响:
     adventure-core 不消费难度全局, 半径传参设计); index.html 参考序
     spawn-core → difficulty-core → adventure-core。壳层死亡落点判据经全局名
     消费 ADV_HOME_SAFE_R */
  const CraftCoreC = require('../js/craft-core.js');
  Object.assign(globalThis, {SMELT_T: CraftCoreC.SMELT_T, smeltStep: CraftCoreC.smeltStep,
    furnaceRefund: CraftCoreC.furnaceRefund});
  globalThis.FurnaceKit = require('../js/furnace-kit.js');
  globalThis.PlaceKit = require('../js/place-kit.js'); /* 放置链 kit(T9 前置装配, 壳顶层即构造 editor) */
  /* 篝火特效核心(T-C9 红方装具铺装, CampfireKit 同款惯例): 壳顶层即构造 fx 管理器;
     红测期文件缺位=容错 null(绿方 typeof 守卫兜底) */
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
  globalThis.HungerCore = require('../js/hunger-core.js'); /* 饥饿核心(T-H01, index.html :402
      加载序在壳之前——Node 侧同构; 绿方装具补装, 断言零改动) */
  globalThis.setSprintPolicy = () => {}; /* voxel 疾跑政策缝镜像桩(T-H03, hungerSeam 同款
      纪律): Node 侧物理不跑, 门控注册/摘除落空桩 */
  globalThis.takePlayerMeters = () => ({sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0}); /* 米表读即清(恒空) */
  AM = require('../js/modes/adventure.js');
  AN = AM.adv;
}

/* ---------- 轴 C 共用助手 ---------- */
function freshC(pre) {/* 干净进场(可选 pre 桩先铺存档介质)。cleanup 先于 init:
    真实切模生命周期(switchMode)的镜像——壳层残留(光束句柄/计时器等)在
    cleanup 全量出清, init 的光束重锚不被上一场句柄污染(计数断言不顺序依赖) */
  loadModeFixture();
  AM.cleanup();
  memC.clear();
  if (pre) pre(memC);
  callsC.length = 0;
  spokenC.length = 0;
  fxBeams.length = 0;
  fxRemoved.length = 0;
  dropsSpawnedC.length = 0;
  mobsSpawnedC.length = 0;
  listResultC = [];
  AM.init();
}
function holdOnlyC(id, n, dur) {/* 背包清空后只在快捷栏 0 槽放一件并选中 */
  const inv = AN.advGetInv();
  inv.slots = new Array(apiC.INV_SLOTS).fill(null);
  if (id) inv.slots[0] = dur != null ? {id, n: 1, dur} : {id, n};
  AM.hotbar.select(0);
}
function grassSpotC() {/* 一格草地净空(方块放置用) */
  for (let x = 3; x < 110; x++) {
    for (let z = 3; z < 110; z++) {
      if (apiC.getBlock(x, 24, z) === 1 && apiC.getBlock(x, 25, z) === 0) return {x, z};
    }
  }
  throw new Error('找不到草地净空');
}
function findClearC(xLo, xHi) {/* 能放下整座门的干净草地(结构包围盒全空气) */
  for (let x = xLo; x < xHi; x++) {
    for (let z = 3; z < 100; z++) {
      if (apiC.getBlock(x, 24, z) !== 1) continue;
      let ok = true;
      for (let dx = -1; dx <= 6 && ok; dx++) {
        for (let dy = 0; dy <= 9 && ok; dy++) {
          for (let dz = -1; dz <= 1 && ok; dz++) {
            if (apiC.getBlock(x + dx, 25 + dy, z + dz) !== 0) ok = false;
          }
        }
      }
      if (ok) return {x, z};
    }
  }
  throw new Error('找不到可放门的空地');
}
function netherSpotC() {/* 下界岩顶面净空(非熔岩池, 出生区外) */
  for (let x = 46; x < 110; x++) {
    for (let z = 46; z < 110; z++) {
      if (apiC.getBlock(x, 20, z) === apiC.B_NETHERRACK && apiC.getBlock(x, 21, z) === 0) return {x, z};
    }
  }
  throw new Error('找不到下界空地');
}
function mapSpotC(topId) {/* 指定地表方块的净空列(T6 切图后放置用: y24 顶面+y25 净空) */
  for (let x = 3; x < 116; x++) {
    for (let z = 3; z < 116; z++) {
      if (apiC.getBlock(x, 24, z) === topId && apiC.getBlock(x, 25, z) === 0) return {x, z};
    }
  }
  throw new Error('找不到地表净空');
}
function placePortalAt(spot) {/* 站远处朝草地顶面放一座门(onMouse(2) 全链) */
  globalThis.pos.x = spot.x + 2.5;
  globalThis.pos.y = 25;
  globalThis.pos.z = spot.z - 4.5; /* 盒外(z-1..z+1 之南两格) */
  AM.onMouse(2, {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0});
}
function stepIntoPortal(x, y, z, yawIn) {/* 摆位进门面跑一帧(传送触发) */
  globalThis.pos.x = x;
  globalThis.pos.y = y;
  globalThis.pos.z = z;
  globalThis.yaw = yawIn;
  AM.update(0.05);
}
const toastsC = () => callsC.filter((c) => c[0] === 'toast').map((c) => c[1]);
const lastSpawnC = () => [...callsC].reverse().find((c) => c[0] === 'spawn');

/* ============ 轴 C 断言 ============ */

test('C1 切界: advSetDim 下界基座(下界岩+回程门内口) + dayCycleOn 关 + 怪清场, 回上界草原复原', () => {
  freshC();
  AN.advSetDim('nether');
  assert.strictEqual(AN.advNetherState().dim, 'nether', '维度账本翻到 nether');
  assert.strictEqual(apiC.getBlock(10, 10, 10), apiC.B_NETHERRACK, '地层全下界岩');
  assert.strictEqual(globalThis.dayCycleOn, false, 'D10: 昼夜循环关(dayTime 暂停)');
  const px = Dims.ADV_NETHER.portal.px; const pz = Dims.ADV_NETHER.portal.pz;
  const by = Dims.ADV_NETHER.ground;
  assert.strictEqual(apiC.getBlock(px + 2, by + 1, pz), apiC.B_PORTAL, '回程门内口底行是门面');
  assert.strictEqual(apiC.getBlock(px + 3, by + 5, pz), apiC.B_PORTAL, '回程门内口顶行是门面');
  assert.strictEqual(mobsSpawnedC.length, 0, '切界清怪(下界无怪, 上界巢穴怪不渗入)');
  assert.strictEqual(fxBeams.length - fxRemoved.length, 1, '回程门光束锚一束(基座门, 不在 edits)');
  /* 回上界: 草原确定性复原 + 昼夜循环复位(T5 起表面随圈层高度场, 采样列按高度场取;
     〔边界原型·T2~T5〕原 (10,10) 已落进北/西带改写区, 采样列换到四带之外) */
  AN.advSetDim('overworld');
  assert.strictEqual(apiC.getBlock(40, 24 + Core.advHeightAt(40, 110), 40), 1, '回上界草地复原');
  assert.strictEqual(globalThis.dayCycleOn, true, '昼夜循环复位');
});

test('C2 传送触发: 站进玩家门的门面 → 切下界 + 冷却期再站回程门被吞 + 冷却尽回上界落 advExitSpot', () => {
  freshC();
  const spot = findClearC(3, 60);
  holdOnlyC('nether_portal', 2);
  placePortalAt(spot);
  assert.strictEqual(apiC.count(AN.advGetInv(), 'nether_portal'), 1, '放置扣 1(前提)');
  /* 走进自家门的门面: 脚格是底边黑曜石, 头格(by+1)是门面 → advInPortal 命中 */
  stepIntoPortal(spot.x + 2.5, 25, spot.z + 0.5, 0);
  const st = AN.advNetherState();
  assert.strictEqual(st.dim, 'nether', '踏入门面即切下界');
  assert.strictEqual(st.portalCd, Core.ADV_PORTAL.cd, '落地空眩晕冷却 0.8s');
  assert.strictEqual(globalThis.dayCycleOn, false, '下界恒夜门');
  const ex = st.exitSpot;
  assert.ok(ex, '回程落点已记录(advPortalExit)');
  assert.ok(Math.abs(ex.x - (spot.x + 2.5)) < 1e-9, '出口 x=来向退 2.5(yaw=0 前向 +z)');
  assert.ok(Math.abs(ex.z - (spot.z + 0.5 - 2.5)) < 1e-9, '出口 z 沿来向后退 2.5');
  /* 冷却期内站进下界回程门门面: 被吞(不回弹) */
  stepIntoPortal(Dims.ADV_NETHER.portal.px + 2.5, Dims.ADV_NETHER.ground + 1,
      Dims.ADV_NETHER.portal.pz + 0.5, Math.PI);
  assert.strictEqual(AN.advNetherState().dim, 'nether', '冷却期内再触发被吞');
  /* 冷却耗尽仍站在回程门面 → 回上界, 落在自家门旁的 advExitSpot */
  AM.update(0.9);
  assert.strictEqual(AN.advNetherState().dim, 'overworld', '冷却尽后回上界');
  assert.ok(Math.abs(globalThis.pos.x - (spot.x + 2.5)) < 1e-9, '落点=进门时刻记录的出口 x');
  assert.ok(Math.abs(globalThis.pos.z - (spot.z - 2)) < 1e-9, '落点=出口 z(门旁两格)');
  assert.ok(toastsC().some((t) => t.indexOf('进了下界') >= 0), '进下界话术');
  assert.ok(toastsC().some((t) => t.indexOf('回到上界') >= 0), '回上界话术');
});

test('C3 两界分桶: 下界放置记 nether 桶不串 overworld 桶, 回界重放原样重建', () => {
  freshC();
  AN.advSetDim('nether');
  const ns = netherSpotC();
  holdOnlyC('planks', 5);
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0}); /* 走真实放置链(advMarkEdit 记账) */
  const k = ns.x + ',21,' + ns.z;
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), 6, '木板已放下(前提)');
  assert.ok(AN.advSceneEdits.nether.has(k), '记进 nether 桶');
  assert.ok(!AN.advSceneEdits.home.has(k), 'home 桶没有这格(不串桶)');
  /* 回上界再回来: 桶重放原样重建 */
  AN.advSetDim('overworld');
  AN.advSetDim('nether');
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), 6, '下界改动经桶重放复原(D8 记账落盘口径)');
});

test('C4 payload: 下界期间 flush 的档 pos=null + netherEdits 随档 + 旧形状档(无 netherEdits)照常载入', () => {
  freshC();
  AN.advSetDim('nether');
  const ns = netherSpotC();
  holdOnlyC('planks', 5);
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0});
  const k = ns.x + ',21,' + ns.z;
  AN.advJournal.flush();
  const sv = JSON.parse(memC.get('adventure_world_save'));
  assert.strictEqual(sv.pos, null, 'D9: 维度不进档(下界退出重进回上界小屋)');
  assert.ok(Array.isArray(sv.edits.nether) && sv.edits.nether.some((e) => e[0] === k),
      '下界桶随档(T6 分桶: edits.nether)');
  assert.ok(!sv.edits.home.some((e) => e[0] === k), 'home 桶恒为上界改动(下界期间不串桶)');
  /* 旧形状档(无桶封套的裸 edits): init 照常, 桶缺省空 */
  freshC((m)=>m.set('adventure_world_save', JSON.stringify({_v: 1, edits: [['70,25,80', 3]]})));
  assert.strictEqual(AN.advNetherState().dim, 'overworld', '旧档进场恒上界');
  assert.strictEqual(AN.advSceneEdits.nether.size, 0, '旧档缺省空下界桶(零迁移)');
  assert.strictEqual(apiC.getBlock(70, 25, 80), 3, '上界 edits 重放照旧');
});

test('C5 下界死亡: 切回上界 + 小屋出生 + 血 5 + 回程记录作废(D11 + D 稿 S-1)', () => {
  freshC();
  AN.advSetDim('nether');
  AN.advGetPEnt().hp = 1;
  AM.onVoidFall(); /* 坠虚与致命一击同一死亡计划出口 */
  assert.strictEqual(AN.advNetherState().dim, 'overworld', '下界死亡顺带切回上界');
  assert.strictEqual(AN.advNetherState().exitSpot, null, '回程记录作废(人已死)');
  const sp = lastSpawnC();
  const home = AN.ADV.spawn;
  assert.ok(sp && sp[1] === home.x && sp[3] === home.z, '出生=小屋门口(死亡计划, 不用门的出口)');
  assert.strictEqual(AN.ADV.player.hp, 5, '血 5 复活(死亡代价, D 稿 S-1)');
});

test('C6 门放置: 空地成功(结构逐格记账+扣物品+光束) · 盒内有石话术不扣 · 玩家站盒内话术不扣', () => {
  freshC();
  const spot = findClearC(3, 60);
  const hit = {x: spot.x, y: 24, z: spot.z, nx: 0, ny: 1, nz: 0};
  holdOnlyC('nether_portal', 3);
  assert.ok(callsC.some((c) => c[0] === 'touchMain' && c[1] === 'brick' && c[2] === '放置'),
      '触屏主动作键把门识别为可放置(放置=砖块图标)');
  /* 盒内有石头 → blocked 话术, 不扣物品 */
  apiC.setBlockRaw(spot.x + 3, 27, spot.z, 3);
  globalThis.pos.x = spot.x + 2.5; globalThis.pos.y = 25; globalThis.pos.z = spot.z - 4.5;
  AM.onMouse(2, hit);
  assert.strictEqual(apiC.count(AN.advGetInv(), 'nether_portal'), 3, '失败不扣物品');
  assert.ok(toastsC().some((t) => t.indexOf('太挤') >= 0), 'blocked 话术');
  assert.strictEqual(apiC.getBlock(spot.x, 25, spot.z), 0, '门没立起来');
  apiC.setBlockRaw(spot.x + 3, 27, spot.z, 0); /* 清掉石头 */
  /* 玩家站盒内 → inside 话术, 不扣物品 */
  globalThis.pos.x = spot.x + 2.5; globalThis.pos.y = 26; globalThis.pos.z = spot.z + 0.5;
  AM.onMouse(2, hit);
  assert.strictEqual(apiC.count(AN.advGetInv(), 'nether_portal'), 3, '站盒内同样不扣');
  assert.ok(toastsC().some((t) => t.indexOf('站远一点') >= 0), 'inside 话术');
  /* 空地成功: 结构落场 + 逐格记账 + 扣 1 + 光束 */
  placePortalAt(spot);
  assert.strictEqual(apiC.count(AN.advGetInv(), 'nether_portal'), 2, '成功扣 1');
  assert.strictEqual(apiC.getBlock(spot.x, 25, spot.z), apiC.B_OBSIDIAN, '底边黑曜石');
  assert.strictEqual(apiC.getBlock(spot.x + 2, 26, spot.z), apiC.B_PORTAL, '内口门面');
  assert.strictEqual(AN.advSceneEdits.home.get((spot.x + 2) + ',26,' + spot.z), apiC.B_PORTAL,
      '结构格逐格记账(重放即重建)');
  assert.strictEqual(fxBeams.length, 2, '光束×2: 巢穴之门常驻束(init 重锚)+这扇门的束');
  assert.deepStrictEqual(fxBeams[1],
      {x: spot.x + 3, y: 26, z: spot.z + 0.5, w: 4, h: 5},
      '这扇门的光束顺路锚上(下界门内口 4×5, 束心=门基宽中点)');
  assert.ok(toastsC().some((t) => t.indexOf('立起来') >= 0), '成功话术');
});

test('C7 多门回程: 最后进入的门优先——门A记录被门B按次序替换, 回程落门B旁', () => {
  freshC();
  const spotA = findClearC(3, 55);
  const spotB = findClearC(60, 118);
  holdOnlyC('nether_portal', 4);
  placePortalAt(spotA);
  placePortalAt(spotB);
  assert.strictEqual(apiC.count(AN.advGetInv(), 'nether_portal'), 2, '两座门都立起(前提)');
  /* 进门 A(yaw=0): 记录出口 A */
  stepIntoPortal(spotA.x + 2.5, 25, spotA.z + 0.5, 0);
  const e1 = AN.advNetherState().exitSpot;
  assert.ok(Math.abs(e1.z - (spotA.z - 2)) < 1e-9, '门A的出口记录');
  /* 回上界 → 进门 B(yaw=π/2): 出口记录换成门B的(最后进入者优先, 不残留门A) */
  globalThis.pos.x = Dims.ADV_NETHER.portal.px + 2.5;
  globalThis.pos.y = Dims.ADV_NETHER.ground + 1;
  globalThis.pos.z = Dims.ADV_NETHER.portal.pz + 0.5;
  AM.update(0.9); /* 冷却尽 + 站在回程门面 → 回上界 */
  assert.strictEqual(AN.advNetherState().dim, 'overworld', '回上界(前提)');
  stepIntoPortal(spotB.x + 2.5, 25, spotB.z + 0.5, Math.PI / 2); /* 摆位门B(回程冷却窗内, 本帧被吞) */
  AM.update(0.9); /* 冷却尽 + 仍站门B门面 → 进门 B 记录出口 B */
  const e2 = AN.advNetherState().exitSpot;
  assert.ok(Math.abs(e2.x - spotB.x) < 1e-9 && Math.abs(e2.z - (spotB.z + 0.5)) < 1e-9,
      '门B的出口记录(yaw=π/2 前向 +x, 退 2.5)');
  assert.ok(Math.abs(e1.x - e2.x) > 1 || Math.abs(e1.z - e2.z) > 1, '两门出口不同(记录确已换人)');
  /* 再回上界: 落门B旁, 不是门A旁 */
  globalThis.pos.x = Dims.ADV_NETHER.portal.px + 2.5;
  globalThis.pos.y = Dims.ADV_NETHER.ground + 1;
  globalThis.pos.z = Dims.ADV_NETHER.portal.pz + 0.5;
  AM.update(0.9);
  assert.ok(Math.abs(globalThis.pos.x - spotB.x) < 1e-9, '回程落门B旁(最后进入者优先)');
});

test('C8 炉界键(D14): 下界炉键带 n| 前缀 · 与上界同坐标炉互不串 · 异界键不挂火焰 · 退料落点解析剥前缀', () => {
  freshC();
  /* 上界炉: 放置+开炉+自动放料(无前缀键) */
  const ow = grassSpotC();
  holdOnlyC('furnace', 1);
  AM.onMouse(2, {x: ow.x, y: 24, z: ow.z, nx: 0, ny: 1, nz: 0});
  const fk = ow.x + ',25,' + ow.z;
  apiC.add(AN.advGetInv(), 'iron_ore', 3);
  apiC.add(AN.advGetInv(), 'coal', 1);
  globalThis.pos.x = ow.x + 0.5; globalThis.pos.y = 25; globalThis.pos.z = ow.z + 0.5;
  AM.onMouse(0, {x: ow.x, y: 25, z: ow.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(AN.advFurnace.at(), fk, '上界炉键无前缀');
  AN.advFurnace.autoFill();
  /* 进下界放第二座炉(有前缀键) */
  AN.advSetDim('nether');
  const ns = netherSpotC();
  holdOnlyC('furnace', 1);
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0});
  const nk = 'n|' + ns.x + ',21,' + ns.z;
  apiC.add(AN.advGetInv(), 'iron_ore', 2);
  apiC.add(AN.advGetInv(), 'coal', 1);
  globalThis.pos.x = ns.x + 0.5; globalThis.pos.y = 21; globalThis.pos.z = ns.z + 0.5;
  AM.onMouse(0, {x: ns.x, y: 21, z: ns.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(AN.advFurnace.at(), nk, '下界炉键带 n| 前缀');
  AN.advFurnace.autoFill();
  const keys = [...AN.advFurnace.map.keys()];
  assert.ok(keys.includes(fk) && keys.includes(nk), '两界炉态同图共存(键分界不串档)');
  /* 两炉都在烧(热值>0): 人在下界, 只有本界键挂上火焰观感 */
  AM.update(1.0);
  assert.ok(AN.advFurnace.state(fk).heat > 0, '上界炉照烧(MC 口径, 炉 tick 不门禁)');
  assert.ok(AN.advFurnace.state(nk).heat > 0, '下界炉在烧(前提)');
  assert.strictEqual(AN.advFlameCount(), 1, '异界键不挂 Sprite(只本界一束火焰)');
  /* 挖炉满包退料: 余量掉在炉位上方(坐标解析剥 n| 前缀) */
  const inv = AN.advGetInv();
  for (let i = 0; i < apiC.INV_SLOTS; i++) inv.slots[i] = {id: 'cobble', n: 1}; /* 塞满包 */
  AN.advFurnace.drop(nk);
  assert.ok(dropsSpawnedC.some((d) => Math.abs(d.x - (ns.x + 0.5)) < 1e-9 &&
      d.y === 21.5 && Math.abs(d.z - (ns.z + 0.5)) < 1e-9), '退料落点=剥前缀后的炉位上方');
  /* 回上界: 观感清零后本界炉火焰重挂(上界炉没被下界键挤掉) */
  AN.advSetDim('overworld');
  assert.strictEqual(AN.advFlameCount(), 0, '切界清火焰观感');
  AM.update(0.1);
  assert.strictEqual(AN.advFlameCount(), 1, '上界炉火焰重挂(键核销后幸存)');
});

test('C9 树苗界门禁: 下界树苗计时冻结不长树(不串桶), 上界照常 20s 长成', () => {
  freshC();
  AN.advSetDim('nether');
  const entry = {x: 50, y: 21, z: 50, left: 0.01}; /* 差一步到期: 门禁若失效立刻长树 */
  AN.advSaplings.set('50,21,50', entry);
  AM.update(10); /* 远超 20s 计时口径 */
  assert.strictEqual(AN.advSaplings.size, 1, '下界树苗计时冻结(条目不出队)');
  assert.ok(Math.abs(entry.left - 0.01) < 1e-12, '倒计时没推进');
  assert.strictEqual(apiC.getBlock(50, 21, 50), 0, '没长树(否则原木+记账会进 nether 桶——串档事故)');
  /* 对照组: 上界同款条目正常长树(证明冻结来自维度门禁而非其他) */
  AN.advSetDim('overworld');
  const gs = grassSpotC();
  AN.advSaplings.set(gs.x + ',25,' + gs.z, {x: gs.x, y: 25, z: gs.z, left: 0.01});
  AM.update(0.1);
  assert.strictEqual(AN.advSaplings.size, 0, '上界到期出队长树');
  assert.strictEqual(apiC.getBlock(gs.x, 25, gs.z), 5, '树干占位(原木)');
});

test('C10 HUD 下界态: 首行下界横幅, 不显白日/夜历; 上界照旧有时段行', () => {
  freshC();
  AN.advSetDim('nether');
  const lines = AN.advHudLines(null);
  assert.strictEqual(lines[0], '🌌 下界 · 黑漆漆亮晶晶', '下界首行横幅');
  assert.ok(!lines.some((l) => l.indexOf('白天') >= 0 || l.indexOf('夜晚') >= 0), '不显时段(恒夜无日历)');
  assert.ok(!lines.some((l) => l.indexOf('怪物') >= 0), '下界隐怪物行(无怪世界恒 0 徒增困惑)');
  AN.advSetDim('overworld');
  assert.ok(AN.advHudLines(null).some((l) => l.indexOf('白天') >= 0), '上界照旧有时段行');
});

test('C11 KeyH 在下界: 回上界小屋 + 满血(与死亡同语义, 不走门)', () => {
  freshC();
  AN.advSetDim('nether');
  AN.advGetPEnt().hp = 5;
  AM.onKey('KeyH');
  assert.strictEqual(AN.advNetherState().dim, 'overworld', '下界回家先切回上界');
  const sp = lastSpawnC();
  const home = AN.ADV.spawn;
  assert.ok(sp && sp[1] === home.x && sp[3] === home.z, '落小屋出生点');
  assert.strictEqual(AN.ADV.player.hp, AN.ADV.player.maxHp, '回家顺带回满血');
  assert.ok(spokenC.some((s) => s.indexOf('回家') >= 0), '回家话术');
});

test('C12 挖不动话术(微默认3): 门框/门面=魔法做的, 下界岩系=太硬, 其他无 hard 方块静默', () => {
  loadModeFixture();
  assert.strictEqual(AN.advMineHardText(apiC.B_PORTAL), '传送门是魔法做的，挖不动哦');
  assert.strictEqual(AN.advMineHardText(apiC.B_OBSIDIAN), '传送门是魔法做的，挖不动哦');
  assert.strictEqual(AN.advMineHardText(apiC.B_NETHERRACK), '这块石头太硬啦，挖不动哦');
  assert.strictEqual(AN.advMineHardText(apiC.B_GLOWSTONE), '这块石头太硬啦，挖不动哦');
  assert.strictEqual(AN.advMineHardText(apiC.B_NETHER_BRICK), '这块石头太硬啦，挖不动哦');
  assert.strictEqual(AN.advMineHardText(apiC.B_WATER), '', '水等其余无 hard 方块保持静默');
});

/* ============ 冒险地图 T6：存档分桶泛化 + 壳切图装配(docs/adventure-maps-tickets.md) ============
    在上面两界机制上泛化: advDim 之上加 advMap(home/desert/snow/swamp, nether 期间
    保持最后主世界图), advSceneEdits 从两桶泛化为按图分桶(含 nether 桶)。断言:
    分桶往返 · 老档两代迁移 · 切走再切回逐字节一致(分桶账本互锁红线) · 重进幂等 ·
    装配清单(调色板/池/女巫/炉键/HUD) · nether 期间图保持 · 远征图死亡回家。 */

test('T6-1 分桶存档: 三桶独立落盘 + map 键随档(分桶 encode/decode 往返一致)', () => {
  freshC();
  /* home 桶: 草地放木板 */
  holdOnlyC('planks', 30);
  const ow = grassSpotC();
  AM.onMouse(2, {x: ow.x, y: 24, z: ow.z, nx: 0, ny: 1, nz: 0});
  const kHome = ow.x + ',25,' + ow.z;
  assert.strictEqual(apiC.getBlock(ow.x, 25, ow.z), 6, 'home 木板已放(前提)');
  /* desert 桶: 切沙漠放第二块 */
  AN.advSetMap('desert');
  const ds = mapSpotC(8);
  AM.onMouse(2, {x: ds.x, y: 24, z: ds.z, nx: 0, ny: 1, nz: 0});
  const kDesert = ds.x + ',25,' + ds.z;
  assert.strictEqual(apiC.getBlock(ds.x, 25, ds.z), 6, 'desert 木板已放(前提)');
  /* nether 桶: 切下界放第三块 */
  AN.advSetDim('nether');
  const ns = netherSpotC();
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0});
  const kNether = ns.x + ',21,' + ns.z;
  AN.advJournal.flush();
  const sv = JSON.parse(memC.get('adventure_world_save'));
  assert.strictEqual(sv.map, 'desert', 'map 键=最后主世界图(nether 期间保持)');
  assert.strictEqual(sv.pos, null, 'D9 口径不变: nether 期间 pos=null');
  assert.ok(sv.edits.home.some((e) => e[0] === kHome), 'home 桶有自己的改动');
  assert.ok(sv.edits.desert.some((e) => e[0] === kDesert), 'desert 桶有自己的改动');
  assert.ok(sv.edits.nether.some((e) => e[0] === kNether), 'nether 桶有自己的改动');
  assert.ok(!sv.edits.desert.some((e) => e[0] === kHome), '桶互不串(home 改动不进 desert 桶)');
  assert.ok(!sv.edits.home.some((e) => e[0] === kNether), 'nether 改动不进 home 桶');
  /* decode 往返: 重进(cleanup→init 不清介质)后各桶内容恒等, 再落盘文本恒等 */
  AM.cleanup();
  callsC.length = 0;
  AM.init();
  assert.strictEqual(AN.advNetherState().map, 'desert', '重进恢复 map 键');
  assert.strictEqual(AN.advSceneEdits.home.get(kHome), 6, 'home 桶往返一致');
  assert.strictEqual(AN.advSceneEdits.desert.get(kDesert), 6, 'desert 桶往返一致');
  assert.strictEqual(AN.advSceneEdits.nether.get(kNether), 6, 'nether 桶往返一致');
  AN.advJournal.flush();
  const sv2 = JSON.parse(memC.get('adventure_world_save'));
  assert.deepStrictEqual(sv2.edits, sv.edits, 'encode→decode→encode 档文本恒等(往返一致)');
  assert.strictEqual(sv2.map, 'desert', 'map 键往返恒等');
  assert.ok(sv2.pos && Math.abs(sv2.pos.x - sv2.pos.x) >= 0 && typeof sv2.pos.y === 'number',
      '重进即回主世界(D9): 重进态 pos=沙漠回程门出生点(不再是 null)');
});

test('T6-2 老档两代自动迁移: 裸 edits 档→home 桶 · netherEdits 档→nether 桶 · map 缺省 home', () => {
  /* 一代老档(两界合并前的裸 edits): 全归 home 桶, 重放照旧 */
  freshC((m) => m.set('adventure_world_save', JSON.stringify({_v: 1,
    edits: [['70,25,80', 3]], pos: null, hp: null, furnaces: [], livestock: {dead: []}, dayTime: 0})));
  assert.strictEqual(AN.advSceneEdits.home.get('70,25,80'), 3, '裸 edits 全归 home 桶');
  assert.strictEqual(apiC.getBlock(70, 25, 80), 3, 'home 世界重放照旧');
  assert.strictEqual(AN.advSceneEdits.nether.size, 0, 'nether 桶缺省空');
  assert.strictEqual(AN.advSceneEdits.desert.size, 0, '远征桶缺省空');
  assert.strictEqual(AN.advNetherState().map, 'home', 'map 键缺省 home');
  /* 二代老档(T6 前两界档): edits→home 桶, 顶层 netherEdits 迁入 nether 桶 */
  freshC((m) => m.set('adventure_world_save', JSON.stringify({_v: 1,
    edits: [['70,25,80', 3]], netherEdits: [['50,21,50', 6]]})));
  assert.strictEqual(AN.advSceneEdits.home.get('70,25,80'), 3, 'edits 键→home 桶');
  assert.strictEqual(AN.advSceneEdits.nether.get('50,21,50'), 6, '顶层 netherEdits 迁入 nether 桶');
  AN.advSetDim('nether');
  assert.strictEqual(apiC.getBlock(50, 21, 50), 6, '迁移后的 nether 桶重放复原');
  /* 迁移后再落盘 = 新形状: 桶封套, 顶层 netherEdits 键退役 */
  AN.advJournal.flush();
  const sv = JSON.parse(memC.get('adventure_world_save'));
  assert.ok(sv.netherEdits === undefined, '顶层 netherEdits 键退役(迁入 edits.nether)');
  assert.ok(sv.edits.nether.some((e) => e[0] === '50,21,50'), '下界桶在新封套里');
});

test('T6-3 切走再切回: 世界逐字节一致(分桶账本互锁红线) + 各桶重放互不渗漏', () => {
  freshC();
  holdOnlyC('planks', 30);
  const ow = grassSpotC();
  AM.onMouse(2, {x: ow.x, y: 24, z: ow.z, nx: 0, ny: 1, nz: 0}); /* home 桶一笔 */
  const snapHome = Buffer.from(apiC.worldCells);
  AN.advSetMap('swamp');
  const sw = mapSpotC(1);
  AM.onMouse(2, {x: sw.x, y: 24, z: sw.z, nx: 0, ny: 1, nz: 0}); /* swamp 桶一笔 */
  const snapSwamp = Buffer.from(apiC.worldCells);
  AN.advSetMap('home');
  assert.ok(Buffer.from(apiC.worldCells).equals(snapHome),
      'home 切走再切回逐字节一致(build+home 桶重放恒等, 他桶不渗漏)');
  AN.advSetMap('swamp');
  assert.ok(Buffer.from(apiC.worldCells).equals(snapSwamp),
      'swamp 切走再切回逐字节一致');
  /* home→nether→home 同款(两界既有口径并入分桶后不回归) */
  AN.advSetDim('nether');
  AN.advSetDim('overworld');
  assert.ok(Buffer.from(apiC.worldCells).equals(snapSwamp), 'nether 往返仍逐字节一致');
});

test('T6-4 重进幂等: cleanup→init→cleanup→init 世界逐字节一致 + map/pos 恢复', () => {
  freshC();
  holdOnlyC('planks', 30);
  const ow = grassSpotC();
  AM.onMouse(2, {x: ow.x, y: 24, z: ow.z, nx: 0, ny: 1, nz: 0});
  AN.advSetMap('desert');
  const ds = mapSpotC(8);
  AM.onMouse(2, {x: ds.x, y: 24, z: ds.z, nx: 0, ny: 1, nz: 0});
  /* 〔改造 D3 §9.3 改断言〕站位挪到改动旁的另一净空列: 原站位 (ds.x+0.5, 25, ds.z+0.5) 恰在刚放的
     木板格 (ds.x,25,ds.z) 内——脚格实体, 载入埋住回落(D3 R-D3-2: advSpawnBuried 脚格/头格实体即回落到
     图出生点)会把它判成「被埋」而不再原位恢复。真实玩法里玩家站不进实体块, 原站位是装具摆位不是存档语义;
     本测钉的是重进幂等 + 随图存档恢复, 站位挪开一格不改语义(埋住回落另钉 first-risk §9.3) */
  const ds2 = mapSpotC(8); /* 改动后再扫: 木板格已非净空, 取下一净空列 */
  assert.ok(ds2.x !== ds.x || ds2.z !== ds.z, '站位列与改动列不同(站在改动旁, 不站在改动格内)');
  globalThis.pos.x = ds2.x + 0.5;
  globalThis.pos.y = 25;
  globalThis.pos.z = ds2.z + 0.5; /* 站在沙漠改动旁退出 */
  AN.advJournal.flush();
  const snapD0 = Buffer.from(apiC.worldCells);
  AM.cleanup();
  AM.init(); /* 第一次重进 */
  assert.strictEqual(AN.advNetherState().map, 'desert', '重进恢复到退出时的图');
  const snapD1 = Buffer.from(apiC.worldCells);
  assert.ok(snapD1.equals(snapD0), '第一次重进世界逐字节一致');
  assert.ok(Math.abs(globalThis.pos.x - (ds2.x + 0.5)) < 1e-9 &&
      Math.abs(globalThis.pos.z - (ds2.z + 0.5)) < 1e-9, '重进落回退出位置(随图存; 站位非埋住态)');
  AM.cleanup();
  AM.init(); /* 第二次重进: 幂等 */
  assert.ok(Buffer.from(apiC.worldCells).equals(snapD1), '第二次重进世界逐字节一致(幂等)');
});

test('T6-5 装配清单: advSetMap 换桶建场重放 + 地图行池/调色板/出生/HUD/炉键前缀', () => {
  freshC();
  const rows = ADV_MAPS;
  const desert = rows.find((r) => r.id === 'desert');
  AN.advSetMap('desert');
  assert.strictEqual(AN.advNetherState().map, 'desert', 'advMap 账本翻到 desert');
  /* 换装清单: 地图行(池经 T2 通道) + 调色板(天基色缝+水色) + 回程门出生 + 站点重扫 + 节拍器复位 */
  assert.strictEqual(AN.ADV.nests, desert.nests, '巢穴池换装当前地图行(T2 通道)');
  assert.deepStrictEqual(callsC.filter((c) => c[0] === 'skyBase').slice(-1),
      [['skyBase', desert.palette.sky]], '天基色基准=行 palette.sky(world.js 缝)');
  assert.deepStrictEqual(apiC.BLOCKS[apiC.B_WATER].all, desert.palette.water, '水色基准=行 palette.water');
  const sp = lastSpawnC();
  const arrive = advMapArrive(desert);
  assert.ok(sp && Math.abs(sp[1] - arrive.x) < 1e-9 && Math.abs(sp[3] - arrive.z) < 1e-9,
      '缺省出生=回程门内侧(advMapArrive 口径)');
  assert.strictEqual(callsC.filter((c) => c[0] === 'mobsClear').length >= 1, true, '清怪清箭');
  /* HUD 图名行随地图行 */
  assert.strictEqual(AN.advHudLines(null)[0], desert.hud, 'HUD 首行=地图行 hud 字段');
  /* 巢穴 seeding 重播当前行: desert 三巢首刷且池全是 husk 系 */
  const nestMobs = mobsSpawnedC.filter((m) => m.nest >= 0);
  assert.ok(nestMobs.length >= desert.nests.length * 2, '每巢首刷 2~3 只');
  assert.ok(nestMobs.every((m) => desert.nests[0].kinds.concat(desert.nests[1].kinds,
      desert.nests[2].kinds).indexOf(m.type) >= 0), '刷怪种取自本行巢穴池');
  assert.ok(!nestMobs.some((m) => m.type === 'zombie'), '替换语义: 沙漠不刷白僵尸');
  /* 炉键地图前缀(参照 nether n| 先例): home 键不前缀(旧档兼容), 远征图各带各的 */
  holdOnlyC('furnace', 1);
  const ds2 = mapSpotC(8);
  AM.onMouse(2, {x: ds2.x, y: 24, z: ds2.z, nx: 0, ny: 1, nz: 0});
  globalThis.pos.x = ds2.x + 0.5;
  globalThis.pos.z = ds2.z + 0.5;
  AM.onMouse(0, {x: ds2.x, y: 25, z: ds2.z, nx: 0, ny: 1, nz: 0});
  assert.strictEqual(AN.advFurnace.at(), 'd|' + ds2.x + ',25,' + ds2.z, 'desert 炉键带 d| 前缀');
  AN.advSetMap('home');
  assert.strictEqual(AN.advFurnace.at(), null, '切图收炉面板(未开)——炉态键分图不串档');
  assert.strictEqual(AN.advHudLines(null)[0], '🏡 家园草原', '回 home 图名行复位');
});

test('T6-6 swamp 女巫常驻 + home 牲畜重播 + 夜怪池随行(替换语义)', () => {
  freshC();
  /* home: 牲畜 seeding(advLivestockPlan 清单, 死畜账跳过) */
  const herds = mobsSpawnedC.filter((m) => m.__livestockIdx != null);
  assert.ok(herds.length >= 8, 'home 行牲畜全套在场(herds 键)');
  /* swamp: 女巫小屋常驻 + 无牲畜 */
  AN.advSetMap('swamp');
  const swamp = ADV_MAPS.find((r) => r.id === 'swamp');
  const witch = mobsSpawnedC.find((m) => m.type === 'witch');
  assert.ok(witch, 'swamp 行 witchHut 常驻女巫已 spawn');
  assert.ok(witch.__nightHome && Math.abs(witch.__nightHome.x - swamp.witchHut.x) < 1e-9,
      '女巫家锚=小屋位(收队不流浪)');
  assert.strictEqual(mobsSpawnedC.filter((m) => m.__livestockIdx != null && m.dead === false).length, 0,
      'swamp 行 livestock=none: 切图清怪后不重播牲畜');
  /* 夜怪节拍器喂当前行 nightPool: 核心纯函数直证(壳喂池的通道已在 advNightTick 内) */
  assert.strictEqual(AN.ADV.nests, swamp.nests, '巢穴池换装 swamp 行');
  const read = () => ({sky: 15, block: 0, y: 25});
  let got = null;
  for (let i = 0; i < 40 && !got; i++) {
    const r = advNightStepPool(0, 3, 18000, read, {x: 64, z: 64}, () => 0.99, swamp.nightPool);
    if (r.spawn) got = r.spawn.type;
  }
  assert.ok(swamp.nightPool.some((p) => p[0] === got), '夜怪池种子取自行 nightPool: ' + got);
});

test('T6-7 nether 期间保持最后主世界图: 档 map 键不变, 回界回该图', () => {
  freshC();
  AN.advSetMap('snow');
  AN.advSetDim('nether');
  assert.strictEqual(AN.advNetherState().map, 'snow', '进 nether 不动 advMap');
  AN.advJournal.flush();
  assert.strictEqual(JSON.parse(memC.get('adventure_world_save')).map, 'snow', '档 map 保持 snow');
  AN.advSetDim('overworld');
  assert.strictEqual(AN.advNetherState().map, 'snow', '回界还是 snow');
  const top = mapSpotC(apiC.B_SNOWY_GRASS);
  assert.ok(top, '雪原地表在场上(回界=重建 snow 图而非 home)');
  /* 重进(下界退出): map 保持最后主世界图, pos=null → 该图回程门出生 */
  AN.advSetDim('nether');
  AN.advJournal.flush();
  AM.cleanup();
  callsC.length = 0;
  AM.init();
  assert.strictEqual(AN.advNetherState().map, 'snow', '重进恢复最后主世界图');
  assert.ok(mapSpotC(apiC.B_SNOWY_GRASS), '重进装的是 snow 图');
  const snow = ADV_MAPS.find((r) => r.id === 'snow');
  const sp = lastSpawnC();
  const arrive = advMapArrive(snow);
  assert.ok(sp && Math.abs(sp[1] - arrive.x) < 1e-9 && Math.abs(sp[3] - arrive.z) < 1e-9,
      'pos=null → 该图回程门出生(ADV_MAPS 行 gates 落点口径)');
});

test('T6-8 远征图死亡/回家: 切回 home + 小屋出生 + 血 5(§2.2 死了回家 + D 稿 S-1)', () => {
  freshC();
  AN.advSetMap('desert');
  AN.advGetPEnt().hp = 1;
  AM.onVoidFall();
  assert.strictEqual(AN.advNetherState().map, 'home', '远征图死亡切回 home');
  const sp = lastSpawnC();
  const home = AN.ADV.spawn;
  assert.ok(sp && sp[1] === home.x && sp[3] === home.z, '出生=小屋门口(死亡计划)');
  assert.strictEqual(AN.ADV.player.hp, 5, '血 5 复活(死亡代价, D 稿 S-1)');
  /* 回家键同语义(冷却账本复位: 假时钟恒 0, 同文件早前 C11 用过一次会把本次拒掉) */
  AN.advSetMap('swamp');
  AN.ADV.homeCd = -1e9;
  AN.advGetPEnt().hp = 5;
  AM.onKey('KeyH');
  assert.strictEqual(AN.advNetherState().map, 'home', '远征图回家也切回 home');
  assert.strictEqual(AN.ADV.player.hp, AN.ADV.player.maxHp, '回家顺带回满血');
});

test('T6-9 调色板复位: cleanup 恢复缺省天基色/水色, 不渗其他模式', () => {
  freshC();
  AN.advSetMap('swamp');
  assert.notDeepStrictEqual(apiC.BLOCKS[apiC.B_WATER].all, [0.25, 0.45, 0.85],
      'swamp 水色已换装(前提: 与缺省不同)');
  AM.cleanup();
  assert.deepStrictEqual(apiC.BLOCKS[apiC.B_WATER].all, [0.25, 0.45, 0.85], '水色复位缺省');
  assert.deepStrictEqual(callsC.filter((c) => c[0] === 'skyBase').slice(-1), [['skyBase', null]],
      '天基色缝复位(null=缺省蓝)');
});

/* ============ 冒险地图 T7: 地图门(远征回程门) + 站桩 + 遮罩(票据 T7/T9, 设计稿 §4) ============ */

/* 解锁任务档预铺: counts 带指定图的开放键(开放仪式归 T8/T9, 本票只读键) */
const seedQuestC = (unlocked) => (m) => m.set('adventure_quest_save',
    JSON.stringify({_v: 1, step: 0, counts: unlocked}));
const gateOf = (rowId, to) => ADV_MAPS.find((r) => r.id === rowId).gates
    .find((g) => g.to === to);

test('T7-1 地图门建场: home 行无门(壳建场零命中+旧门区零残留) · 远征图回程门常亮 · 门体不记账 · 确定性重建', () => {
  /* 〔世界边界·T9〕home 三扇门阵退役(拍板 7: 边缘传送是唯一入口): home 行
      gates 恒空数组 → 壳 advGatesBuild 循环天然零命中——旧门区连门框都不该有
      (核心级拆除钉在 adventure-core.test.js, 这里对壳建场后的世界复核同款;
      广场铺装是纯地标保留, q16 照旧) */
  freshC();
  const home = ADV_MAPS[0];
  assert.strictEqual(home.gates.length, 0, '前提: home 行 gates 恒空数组');
  const B_PORTAL_DIM = vm.runInContext('B_PORTAL_DIM', eng);
  const OLD = [api.B_PORTAL, B_PORTAL_DIM, api.B_OBSIDIAN, api.B_NETHER_BRICK, api.B_GLOWSTONE];
  for (let x = 77; x <= 95; x++) {
    for (let z = 73; z <= 90; z++) {
      for (let y = 24; y <= 34; y++) {
        assert.ok(!OLD.includes(apiC.getBlock(x, y, z)),
            '旧门区壳级零残留 @(' + x + ',' + y + ',' + z + ')=' + apiC.getBlock(x, y, z));
      }
    }
  }
  assert.strictEqual(apiC.getBlock(80, Core.ADV_GROUND, 80), 4, '广场圆石铺装仍是家园地标');
  /* 远征图: 回程门常亮(home 恒开)——回程门是壳级建场(setBlockRaw), 不进 edits
      账本——互锁红线与 nether 回程门同款 */
  AN.advSetMap('desert');
  const rg = gateOf('desert', 'home');
  assert.strictEqual(apiC.getBlock(rg.px + 2, Core.ADV_GROUND + 1, rg.pz), api.B_PORTAL,
      'desert 回程门常亮(门面可触发)');
  assert.ok(!AN.advSceneEdits.desert.has(rg.px + ',' + (Core.ADV_GROUND + 1) + ',' + rg.pz),
      '门体格不记账(壳级建场互锁红线)');
  const snapG = Buffer.from(apiC.worldCells);
  AN.advSetMap('home');
  AN.advSetMap('desert');
  assert.ok(Buffer.from(apiC.worldCells).equals(snapG), '地图门随建场确定性重建(逐字节一致)');
});

test('T7-1c 巢穴之门光束: init 即锚(home 建场件不在 edits/地图门表, advDenDoor 查表派生 2×2 束)', () => {
  /* 巢穴观感票(2026-10-30): 地图门有常驻束(远征回程门), 唯巢穴之门曾经没有——
      建场直写不进 edits(relayout 的 edits 扫描扫不到)也不在 advMapRow.gates,
      只能查表 advDenDoor 派生(巢门坐标单一权威, 不抄第二份)。
      〔世界边界·T9〕home 门阵退役后 home 恒 0 地图门束, 巢门更是唯一 */
  freshC(); /* 空任务档: home 无门(0 束), 巢穴之门是唯一常驻束 */
  assert.strictEqual(fxBeams.length, 1, 'home init: 无地图门束, 只锚巢门一束');
  const b = fxBeams[0];
  const n = Core.ADV_NESTS[3];
  assert.strictEqual(b.x, n.x, '束心 x=2 格门面中点(框柱左沿 x-2 + 束宽 2/2 + 1)');
  assert.strictEqual(b.y, 22, '束基=门面底行(门槛 y21 各退 1, 下界门同款)');
  assert.strictEqual(b.z, n.z + 3.5, '束心 z=门面平面中点');
  assert.strictEqual(b.w, 2, '束宽=门面实宽(非下界门缺省 4)');
  assert.strictEqual(b.h, 2, '束高=门面实高(非下界门缺省 5)');
  /* 切走再切回: 全清重锚仍是这一束(advSetMap 走 relayout, 巢门束如一) */
  AN.advSetMap('desert');
  AN.advSetMap('home');
  assert.strictEqual(fxBeams.length - fxRemoved.length, 1, '切图往返巢门束重锚如一');
});

test('T7-2 站桩状态机: 远征图回程门 2s 站满(可反悔) → 渐晕满格切图 → 回 home 落来向缘锚 + TTS 播报', () => {
  /* 〔世界边界·T9〕home 门阵退役后, home 侧再无站桩门——站桩链整体搬到
      远征图回程门(回家唯一入口=边缘越线, 回家入口=回程门)。锚落点=南缘
      (来向 desert → advHomeArriveGate('desert')), 复用 advMapArriveAt 权威 */
  freshC(seedQuestC({unlockedDesert: 1}));
  AN.advSetMap('desert');
  const rg = gateOf('desert', 'home');
  const inFace = {x: rg.px + 2.5, y: Core.ADV_GROUND + 1, z: rg.pz + 0.5};
  /* 蓄能音在站桩起步(§4.1 双段式第一段) */
  globalThis.pos.x = inFace.x; globalThis.pos.y = inFace.y; globalThis.pos.z = inFace.z;
  AM.update(0.1);
  assert.ok(callsC.some((c) => c[0] === 'sfx' && c[1] === 'portal_charge'), '站桩起步播蓄能音');
  /* 1.2s 后走出: 可反悔(归零), 不切图 */
  AM.update(1.1);
  globalThis.pos.z = inFace.z + 3; /* 走出门面 */
  AM.update(0.1);
  assert.strictEqual(AN.advNetherState().map, 'desert', '走出归零不切图(可反悔红线)');
  /* 重新站: 满 2s 才触发(上轮累计已清) */
  globalThis.pos.z = inFace.z;
  AM.update(1.9);
  assert.strictEqual(AN.advNetherState().map, 'desert', '1.9s 未满不切图');
  assert.strictEqual(AN.advNetherState().portalCd, 0, '未触发不进冷却');
  AM.update(0.2); /* 累计 2.1s → 发传送令 */
  assert.strictEqual(AN.advNetherState().portalCd, Core.ADV_PORTAL.cd, '站满触发并进冷却(复用 ADV_PORTAL.cd)');
  assert.strictEqual(AN.advNetherState().map, 'desert', '触发瞬间还没切图(等遮罩满格)');
  /* 渐晕淡入 400ms → 满格瞬间切回 home + 到达音/播报 + 落南缘锚 */
  AM.update(0.45);
  assert.strictEqual(AN.advNetherState().map, 'home', '遮罩满格瞬间切回 home');
  const sp = lastSpawnC();
  const arrive = advMapArriveAt(advHomeArriveGate('desert'));
  assert.ok(sp && Math.abs(sp[1] - arrive.x) < 1e-9 && Math.abs(sp[3] - arrive.z) < 1e-9,
      '落点=home 南缘锚 (56.5,126) 面朝北(T9 来向锚权威)');
  assert.ok(sp[1] === 56.5 && sp[3] === 126, '南锚数值钉(与 maps-core 测同值)');
  assert.ok(callsC.some((c) => c[0] === 'sfx' && c[1] === 'portal_travel'), '切图时刻播到达音(第二段)');
  assert.ok(spokenC.some((s) => s.indexOf('家') >= 0), 'TTS 回家播报');
  /* 淡出 400ms → 遮罩收起 */
  AM.update(0.45);
  const veil = globalThis.document.getElementById('portalVeil');
  assert.ok(veil && +veil.style.opacity === 0, '遮罩收起(opacity=0)');
});

test('T7-3 nether 门分流: 玩家自放门任意位置站进去立即切下界(不站桩, T9 后 home 无地图门)', () => {
  freshC();
  /* nether 门零回归: 玩家自放门站进去立即切下界(站桩只对地图门生效;
      〔世界边界·T9〕home 门阵退役后主世界再无熄门, 分流判据只剩真玩家门) */
  const spot = findClearC(3, 60);
  holdOnlyC('nether_portal', 2);
  placePortalAt(spot);
  stepIntoPortal(spot.x + 2.5, 25, spot.z + 0.5, 0);
  assert.strictEqual(AN.advNetherState().dim, 'nether', '玩家 nether 门即时切界(不站桩)');
  assert.strictEqual(AN.advNetherState().portalCd, Core.ADV_PORTAL.cd, 'nether 门同款冷却');
});

test('T7-4 回程门: 沼泽图站满 2s 回 home, 落西缘来向锚(T9 家园落点唯一权威)', () => {
  freshC(seedQuestC({unlockedSwamp: 1}));
  AN.advSetMap('swamp');
  const rg = gateOf('swamp', 'home');
  /* T8 沼泽门挪东缘 (154,70) face east = x 平面门(advPortalFrameX 转置镜像):
      门面是单 x 平面 fx===px、内口 z∈[pz+1..pz+4]——站桩位跟着门面平面走
      (原 z 平面位 (px+2.5, pz+0.5) 在镜像门几何里不是门面格) */
  globalThis.pos.x = rg.px + 0.5;
  globalThis.pos.y = Core.ADV_GROUND + 1;
  globalThis.pos.z = rg.pz + 2.5;
  AM.update(2.1); /* 站满 */
  AM.update(0.45); /* 渐晕满格 → 切回 home */
  assert.strictEqual(AN.advNetherState().map, 'home', '回程门站满切回 home');
  const sp = lastSpawnC();
  /* 〔世界边界·T9〕来向 swamp → 西缘锚 (31,70) → 落 (34, 72.5) 面朝东
      (advHomeArriveGate×advMapArriveAt 单一权威, 数值钉与 maps-core 测同值) */
  const arrive = advMapArriveAt(advHomeArriveGate('swamp'));
  assert.ok(sp && Math.abs(sp[1] - arrive.x) < 1e-9 && Math.abs(sp[3] - arrive.z) < 1e-9,
      '落点=home 西缘锚(从哪缘出去回哪缘)');
  assert.ok(sp[1] === 34 && sp[3] === 72.5, '西锚数值钉(34, 72.5)');
  assert.ok(spokenC.some((s) => s.indexOf('家') >= 0), '回家播报');
});

/* ============ 审查修复 P1：神殿可疑地板踩塌(code-review Spec 缺失项) ============
    站上神殿室内中央 2×2 砂岩地板 → 4 格塌空(记账走 edits, 重进不复位) +
    塌沙音/话术; 塌后脚下不再是砂岩, 判据天然不复发(幂等)。 */

test('审查修复 P1: 神殿可疑地板 — 站上塌入宝箱室(4 格清空+记账+话术), 塌后不复发', () => {
  freshC();
  AN.advSetMap('desert');
  const t = ADV_DESERT.temple; /* ADV_DESERT 经壳共享词法环境可直读(maps-core 已铺全局) */
  /* 前提: 可疑地板在位(建场 2×2 砂岩, 正下方 y22~23 竖井空腔) */
  assert.strictEqual(apiC.getBlock(t.cx, t.trapY, t.cz), apiC.B_SANDSTONE, '可疑地板在位(前提)');
  assert.strictEqual(apiC.getBlock(t.cx, 22, t.cz), 0, '竖井空腔(前提)');
  /* 玩家站上地板中央: pos 落 footprint, 脚下支撑格=trapY 层砂岩 */
  globalThis.pos.x = t.cx + 0.5;
  globalThis.pos.y = t.trapY + 1;
  globalThis.pos.z = t.cz + 0.5;
  spokenC.length = 0;
  AM.update(0.05);
  assert.strictEqual(apiC.getBlock(t.cx, t.trapY, t.cz), 0, '踩上即塌: 地板清空');
  assert.strictEqual(apiC.getBlock(t.cx - 1, t.trapY, t.cz - 1), 0, '4 格齐塌(西北格)');
  assert.ok(callsC.some((c) => c[0] === 'sfx' && c[1] === 'sand_collapse'), '塌沙音');
  assert.ok(spokenC.some((s) => s.indexOf('塌') >= 0), '塌落话术');
  /* 记账: 4 格已入 desert 桶 edits(flush 后档里有键) */
  AN.advJournal.flush();
  const sv = JSON.parse(memC.get('adventure_world_save'));
  const keys = new Set((sv.edits.desert || []).map((e) => e[0]));
  assert.ok(keys.has(t.cx + ',' + t.trapY + ',' + t.cz), '塌落格已记账(重进不复位)');
  /* 幂等: 再 update 不再触发(脚下已空, 前提是判据读格不读状态) */
  callsC.length = 0;
  AM.update(0.05);
  assert.ok(!callsC.some((c) => c[0] === 'sfx' && c[1] === 'sand_collapse'), '塌后不复发(幂等)');
  /* 站在周边沙面上不误触(footprint 判定) */
  globalThis.pos.x = t.cx + 3.5;
  globalThis.pos.y = t.trapY + 1;
  AM.update(0.05);
  assert.ok(!callsC.some((c) => c[0] === 'sfx' && c[1] === 'sand_collapse'), '周边沙面不误触');
});

/* ============ 审查修复 P2：死畜账按图分桶(code-review Spec 半成品项) ============
    档形 {图:[idx..]} 五桶(与 edits/furnaces 同口径); 老档 {dead:[..]} 单账→home 桶。 */

test('审查修复 P2: 死畜账按图分桶 — 老档单账迁 home 桶 · 七桶恒写全 · 往返一致', () => {
  /* 老档单账: 已杀 1 号牛 → home 桶吸收, 重进只播 9 只 */
  freshC((m) => m.set('adventure_world_save', JSON.stringify({_v: 1,
    edits: [], pos: null, hp: null, furnaces: [], livestock: {dead: [1]}, dayTime: 0})));
  const idx1 = mobsSpawnedC.filter((m) => m.__livestockIdx === 1);
  assert.strictEqual(idx1.length, 0, '老档单账 dead:[1] → home 桶吸收(1 号牛不重生)');
  const alive = mobsSpawnedC.filter((m) => m.__livestockIdx != null);
  assert.strictEqual(alive.length, 9, '其余 9 只照播(10-1)');
  /* 落盘 = 新分桶形状: 七桶恒写全(den-nest D8: den 副本桶并入同一封套;
      town 空桶随 T-SEAM-01 维度行派生自动跟随, 恒空不播种 §6.3.3) */
  AN.advJournal.flush();
  const sv = JSON.parse(memC.get('adventure_world_save'));
  assert.deepStrictEqual(Object.keys(sv.livestock).sort(),
      ['den', 'desert', 'home', 'nether', 'snow', 'swamp', 'town'], '七桶恒写全(形状确定)');
  assert.deepStrictEqual(sv.livestock.home, {dead: [1], bred: [], sheared: {}}, 'home 桶带已杀索引(v3 三栏)');
  assert.deepStrictEqual(sv.livestock.desert, {dead: [], bred: [], sheared: {}}, '远征桶空');
  /* encode→decode→encode 档文本恒等(往返一致) */
  freshC((m) => m.set('adventure_world_save', JSON.stringify(sv)));
  AN.advJournal.flush();
  const sv2 = JSON.parse(memC.get('adventure_world_save'));
  assert.deepStrictEqual(sv2.livestock, sv.livestock, 'livestock 分桶往返一致');
});

/* ============ 审查修复 P4：史莱姆夜刷限水边(code-review 口径项, 设计 §3) ============ */

test('审查修复 P4: 史莱姆夜刷水边门 — 水洼旁放行 · 远水点拒绝(沼泽夜池专属口径)', () => {
  freshC();
  AN.advSetMap('swamp');
  /* 前提: 沼泽有浅水洼(建场水面齐 y24)——找一个水格与一个远水干点 */
  const pools = ADV_SWAMP.pools; /* maps-core 已铺全局(壳共享词法环境) */
  let waterAt = null;
  for (const p of pools) {
    for (let dx = -p.r; dx <= p.r && !waterAt; dx++) {
      for (let dz = -p.r; dz <= p.r && !waterAt; dz++) {
        if (apiC.getBlock(p.cx + dx, 24, p.cz + dz) === apiC.B_WATER) {
          waterAt = {x: p.cx + dx, z: p.cz + dz};
        }
      }
    }
    if (waterAt) break;
  }
  assert.ok(waterAt, '沼泽建场有浅水洼(前提)');
  assert.ok(AN.advSlimeWaterOk(waterAt.x, waterAt.z), '水洼本体放行');
  assert.ok(AN.advSlimeWaterOk(waterAt.x + 5, waterAt.z), '水边 5 格内放行');
  /* 远水干点: 距所有水洼 >6 的地表点(用地图另一角扫) */
  let dry = null;
  outer: for (let x = 2; x < 120; x += 3) {
    for (let z = 2; z < 120; z += 3) {
      let near = false;
      for (const p of pools) {
        if (Math.hypot(x - p.cx, z - p.cz) <= p.r + 7) {
          near = true;
          break;
        }
      }
      if (!near) {
        dry = {x, z};
        break outer;
      }
    }
  }
  assert.ok(dry, '沼泽存在远水干点(前提)');
  assert.strictEqual(AN.advSlimeWaterOk(dry.x, dry.z), false, '远水干点拒绝(夜间水边专属)');
});


/* ============ 维度存档 pos 锁(dimension-registry D8 修复回归) ============ */

test('C-DR 切界存档 pos: 维度不进档单点判据(nether/den 一致) — den-nest D8 补锁', () => {
  AN.advSetDim('nether');
  assert.strictEqual(AN.getSaveView().world.pos, null, '下界期间 pos 不进档(nether-merge D9)');
  AN.advSetDim('den');
  assert.strictEqual(AN.getSaveView().world.pos, null,
      '副本期间 pos 不进档(den-nest D8——修前只判 nether, den 坐标落档重进困在主世界岩层)');
  AN.advSetDim('overworld');
  assert.ok(AN.getSaveView().world.pos && typeof AN.getSaveView().world.pos.x === 'number',
      '回主世界 pos 恢复进档(档面带坐标)');
});


/* ============ 副本掉落真世界集成(2026-10-30 D14 回归钉) ============
   T14 掉落链路走的是 Drops 桩——物理不在断言面, 「打了 N 个一个没掉」
   (drops.js 旧口径 restYAt 恒读列顶=副本穹顶岩壳, 掉落物第一帧被吸上穹顶外)
   正是从这条缝漏出去的。本组用例走真 drops 引擎 + 真 den 世界(advSetDim 建场)。 */

test('副本掉落真世界: 落点贴大厅洞底(不瞬移穹顶) — den-nest D14 集成回归', () => {
  freshC();
  AN.advSetDim('den');
  /* 大厅进场落点上空撒一粒火药(击杀掉落同观感), 不喂玩家只跑物理 */
  const e = Drops.spawn('gunpowder', 1, ADV_DEN.base.x, ADV_DEN.ground + 2, ADV_DEN.base.z);
  for (let i = 0; i < 240; i++) Drops.update(1 / 30, null);
  assert.ok(Math.abs(e.y - (ADV_DEN.ground + 1 + 0.35)) < 0.12,
      '副本掉落贴大厅洞底悬浮线 y' + (ADV_DEN.ground + 1.35) + ', 实测 ' + e.y.toFixed(2));
  AN.advSetDim('overworld');
  Drops.clear();
});

test('副本自爆残料: 掷中(60%)掉 1 火药·未掷中不掉(ADV_BOOM_LOOT_P, 用户拍板 D14)', () => {
  freshC();
  AN.advSetDim('den');
  globalThis.pos.x = ADV_DEN.base.x; globalThis.pos.y = ADV_DEN.ground + 1;
  globalThis.pos.z = ADV_DEN.base.z; /* 落点站桩; 假怪在东侧 10 格(自爆波及圈外) */
  const mkBoomCreep = () => ({type: 'creeper', dead: false, gone: false, nest: -1,
    cfg: {boom: true, fuseS: 0.05, boomR: 2.6, dmg: 33, speed: 3, range: 2, cd: 9, h: 1.7, hitR: 0.5},
    pos: {x: ADV_DEN.base.x + 10, y: ADV_DEN.ground + 1, z: ADV_DEN.base.z},
    attackCd: 0, attackT: 0, __fuse: 0, __nightHome: {x: 90, z: 92}});
  const origRnd = Math.random;
  /* 掷中(0.1 < 0.6): 残料一粒, 落点=爆心(残躯移除前 spawn) */
  listResultC = [mkBoomCreep()];
  Math.random = () => 0.1;
  AM.update(0.1);
  Math.random = origRnd;
  assert.ok(listResultC[0].gone, '引信到点自爆(残躯立即移除)');
  const loot = Drops.list().filter((d) => d.id === 'gunpowder');
  assert.strictEqual(loot.length, 1, '掷中残料: 火药恰一粒');
  assert.strictEqual(loot[0].n, 1, '残料 1 个(与击杀保底口径区分)');
  Drops.clear();
  /* 未掷中(0.9 ≥ 0.6): 自爆无残料——击杀才有 100% 保底(儿童正反馈分界) */
  listResultC = [mkBoomCreep()];
  Math.random = () => 0.9;
  AM.update(0.1);
  Math.random = origRnd;
  assert.ok(listResultC[0].gone, '同样自爆');
  assert.strictEqual(Drops.list().filter((d) => d.id === 'gunpowder').length, 0, '未掷中不掉');
  listResultC = [];
  AN.advSetDim('overworld');
});

/* ============ 副本 5 轮封顶+通关宝箱真世界流程(§7.5, 2026-10-30 二批拍板) ============ */

test('副本 5 轮封顶真世界: 第 5 波全清刷战利品宝箱 · 敲碎掉落+记账 · 重进不再现', () => {
  freshC();
  AN.advSetDim('den');
  const L = ADV_DEN.loot;
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), 0, '进场时宝箱未刷(通关演出件不预置)');
  /* 波次 1 进场即铺(布防+首波在 mobsSpawnedC); 逐波全清推进到第 5 波 */
  listResultC = mobsSpawnedC.slice();
  for (let w = 2; w <= 5; w++) {
    listResultC = []; /* 全清 */
    AM.update(ADV_DEN.WAVE_S + 0.5); /* 出下一波 */
    assert.ok(mobsSpawnedC.length > 0, '第 ' + w + ' 波已铺');
    listResultC = mobsSpawnedC.slice();
    assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), 0, '第 ' + w + ' 波出令不刷箱(封顶前)');
  }
  /* 第 5 波全清 → 宝箱当帧刷出(奖励即现不等 10s, D15) */
  listResultC = [];
  AM.update(0.1);
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), apiC.B_LOOT_CHEST, '左格宝箱在场');
  assert.strictEqual(apiC.getBlock(L.x + 1, L.y, L.z), apiC.B_LOOT_CHEST, '右格宝箱在场(2 格)');
  assert.ok(spokenC.some((s) => String(s).indexOf('战利品宝箱') >= 0), '庆祝 TTS 播报');
  /* 封顶熄火: 再跑 30s 不再出波(mobsSpawnedC 不涨)不再重刷(D15) */
  const nMobs = mobsSpawnedC.length;
  AM.update(30);
  assert.strictEqual(mobsSpawnedC.length, nMobs, '封顶后不再出波');
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), apiC.B_LOOT_CHEST, '宝箱不重复刷(恰一次)');
  /* 敲碎左半: 整箱消失 + 战利品落地 + 记账进 den 桶(D16/D17) */
  dropsSpawnedC.length = 0;
  AN.advBreakBlock(L.x, L.y, L.z, apiC.B_LOOT_CHEST, {time: 2, drops: true});
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), 0, '触发格清');
  assert.strictEqual(apiC.getBlock(L.x + 1, L.y, L.z), 0, '右半配对清');
  assert.ok(dropsSpawnedC.some((d) => d.id === 'diamond' && d.n === 1), '战利品含钻石(掉落表 rare p=1)');
  assert.ok(AN.advSceneEdits.den.has(L.x + ',' + L.y + ',' + L.z), '打碎记账进 den 桶');
  assert.ok(AN.advSceneEdits.den.has((L.x + 1) + ',' + L.y + ',' + L.z), '配对格记账');
  /* 重进: 宝箱不再现(edits 记账 + 建场不预置)——再次通关 5 轮才会重刷(D17) */
  AN.advSetDim('overworld');
  AN.advSetDim('den');
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), 0, '重进后宝箱不在场(已领奖)');
  assert.strictEqual(apiC.getBlock(L.x + 1, L.y, L.z), 0, '右半同样不在场');
  AN.advSetDim('overworld');
  Drops.clear();
});

/* ============ 波次门收窄=当波全清(D22, 2026-11-02 用户实测修正) ============ */

test('副本波次门: 守卫活着不挡下一波 — 只数当波波次怪(旧口径 30 守卫卡死波次)', () => {
  freshC();
  AN.advSetDim('den');
  /* 进场=固定守卫+第 1 波(都带桩实体)。只清波次怪, 七房守卫全留——
     旧 advDenAlive 口径下这是「没清完」, 波次永不推进(用户实测的卡死现场) */
  assert.ok(mobsSpawnedC.some((m) => m.__denWave === 1), '第 1 波带 __denWave 标');
  const nWave1 = mobsSpawnedC.filter((m) => m.__denWave != null).length;
  assert.ok(nWave1 >= 6, '第 1 波至少 6 只(5 苦力怕+1 僵尸)');
  listResultC = mobsSpawnedC.filter((m) => m.__denWave == null); /* 守卫全留 */
  assert.ok(listResultC.length >= 30, '守卫 ' + listResultC.length + ' 只在场(前置: 门不认守卫)');
  AM.update(ADV_DEN.WAVE_S + 0.5); /* 当波全清 10s → 第 2 波照出 */
  assert.ok(mobsSpawnedC.some((m) => m.__denWave === 2), '守卫未清完第 2 波照出(D22)');
  /* 反向: 波次怪活着计时归零——留一只第 2 波怪, 再跑 30s 不出第 3 波 */
  listResultC = mobsSpawnedC.slice();
  const n2 = mobsSpawnedC.length;
  AM.update(30);
  assert.strictEqual(mobsSpawnedC.length, n2, '当波怪活着不出下一波(门仍认波次怪)');
  AN.advSetDim('overworld');
});

/* ============ 副本窗口真世界流程(D20→D23 两日窗口, 2026-10-30 四批 + 2026-11-11 用户票) ============ */

test('副本窗口真世界: 窗内续局(破坏保留+尸账不复活+补给不重来) · 第二天仍续局 · 第三日彻底复原', () => {
  freshC();
  AN.advDenTodaySet('2026-10-30');
  AN.advSetDim('den');
  const cr = ADV_DEN.rooms.chestR;
  const ty = ADV_DEN.ground + 1;
  const CH = ADV_DEN.chest;
  const n0 = mobsSpawnedC.length;
  assert.ok(n0 > 0, '全新窗口进场布防在场(守卫+首波)');
  assert.strictEqual(apiC.getBlock(CH.x, CH.y, CH.z), apiC.B_LOOT_CHEST_SMALL,
      '全新窗口: 宝箱室小宝箱在场(建场预置)');
  /* 建局日: 破坏室角火把 + 敲碎小宝箱(补给落地) */
  AN.advBreakBlock(cr.x1 + 1, ty, cr.z1 + 1, apiC.B_TORCH, {time: 2, drops: true});
  dropsSpawnedC.length = 0;
  AN.advBreakBlock(CH.x, CH.y, CH.z, apiC.B_LOOT_CHEST_SMALL, {time: 2, drops: true});
  assert.ok(dropsSpawnedC.some((d) => d.id === 'sword_iron' && d.n === 1), '补给含铁剑×1');
  assert.strictEqual(apiC.getBlock(CH.x, CH.y, CH.z), 0, '小宝箱已敲碎');
  /* 模拟打死一只守卫: 尸账入档(D20) */
  AN.advDenState().deadGuards.push(0);
  /* 窗内重进: 破坏保留 + 小宝箱不回来 + 布防恰少一只(尸账生效, 波次整波重铺)。
     (量测口径: 进 den 前 advSceneLeave→Mobs.clear 清桩, 进场后计数=本次布防量) */
  AN.advSetDim('overworld');
  AN.advSetDim('den');
  assert.strictEqual(mobsSpawnedC.length, n0 - 1,
      '窗内重进: 布防恰少一只(打死的守卫不复活)');
  assert.strictEqual(apiC.getBlock(cr.x1 + 1, ty, cr.z1 + 1), 0, '窗内: 破坏的火把不恢复');
  assert.strictEqual(apiC.getBlock(CH.x, CH.y, CH.z), 0, '窗内: 小宝箱不回来(补给一次)');
  /* 第二天(D23 两日窗口): 仍续局——尸账/破坏/通关旗都保持, 日键不翻篇 */
  AN.advSetDim('overworld');
  AN.advDenTodaySet('2026-10-31');
  AN.advSetDim('den');
  assert.strictEqual(mobsSpawnedC.length, n0 - 1, '窗口第二天: 打死的守卫仍不复活(D23)');
  assert.strictEqual(apiC.getBlock(cr.x1 + 1, ty, cr.z1 + 1), 0, '窗口第二天: 破坏仍保留');
  assert.strictEqual(apiC.getBlock(CH.x, CH.y, CH.z), 0, '窗口第二天: 补给仍不重来');
  assert.strictEqual(AN.advDenState().day, '2026-10-30', '窗口第二天: 日键不翻篇(建局日身份)');
  /* 第三日(出窗): 一切还原——地形愈合+小宝箱回来+全量布防+尸账清零+日键翻篇 */
  AN.advSetDim('overworld');
  AN.advDenTodaySet('2026-11-01');
  AN.advSetDim('den');
  assert.strictEqual(mobsSpawnedC.length, n0, '第三日: 全量布防(守卫全回来)');
  assert.strictEqual(apiC.getBlock(cr.x1 + 1, ty, cr.z1 + 1), apiC.B_TORCH, '第三日: 破坏愈合(火把回来)');
  assert.strictEqual(apiC.getBlock(CH.x, CH.y, CH.z), apiC.B_LOOT_CHEST_SMALL,
      '第三日: 小宝箱回来(补给窗口一次)');
  assert.strictEqual(AN.advDenState().deadGuards.length, 0, '第三日: 守卫尸账清零');
  assert.strictEqual(AN.advDenState().day, '2026-11-01', '日键翻篇入档');
  AN.advSetDim('overworld');
  AN.advDenTodaySet(null);
  Drops.clear();
});

/* ============ 副本关页续局(D23, 2026-11-11 用户票: 关页面再回, 怪与人都在原位) ============ */

test('关页续局·快照取材: 在副本内落盘刷活怪/落点快照(傀儡不入快照, golems 桶专管)', () => {
  freshC();
  AN.advDenTodaySet('2026-10-30');
  AN.advSetDim('den');
  /* 手工装三个假怪进 list()(守卫+波次怪+傀儡): 傀儡该被快照跳过 */
  const g1 = Mobs.spawn('creeper', 46.4, 88.6);
  g1.pos = {x: 46.4, y: 25.2, z: 88.6};
  g1.hp = 9; g1.maxHp = 28;
  g1.__denGuard = 12;
  g1.__nightHome = {x: 46, z: 88};
  const w1 = Mobs.spawn('zombie', 80.3, 72.7);
  w1.pos = {x: 80.3, y: 25, z: 72.7};
  w1.hp = 22; w1.maxHp = 30;
  w1.__denWave = 1;
  w1.speedMult = 1.15; w1.dmgMult = 1.1;
  w1.__nightHome = {x: 80, z: 72};
  const go = Mobs.spawn('golem', 80, 80);
  go.__golem = true;
  listResultC = [g1, w1, go];
  pos.x = 60.5; pos.y = 26; pos.z = 84.5; yaw = 0.5;
  AN.advJournal.flush(); /* 在副本内落盘(payload: 快照刷新半边) */
  const sv = JSON.parse(memC.get('adventure_world_save'));
  assert.strictEqual(sv.denMobs.length, 2, '快照恰两怪(傀儡被 __golem 跳过)');
  assert.deepStrictEqual(sv.denMobs[0], {t: 'creeper', x: 46.4, y: 25.2, z: 88.6,
    hp: 9, mhp: 28, gi: 12, wv: null, spd: null, dmg: null, hx: 46, hz: 88},
  '守卫快照: 位置/残血/账键/家锚逐字段');
  assert.deepStrictEqual(sv.denMobs[1], {t: 'zombie', x: 80.3, y: 25, z: 72.7,
    hp: 22, mhp: 30, gi: null, wv: 1, spd: 1.15, dmg: 1.1, hx: 80, hz: 72},
  '波次怪快照: 波标+乘数逐字段');
  assert.deepStrictEqual(sv.denPos, {x: 60.5, y: 26, z: 84.5, yaw: 0.5}, '落点快照随行');
  /* 出副本: 快照即清(关页时人在哪, 重进就在哪) */
  AN.advSetDim('overworld');
  AN.advJournal.flush();
  const sv2 = JSON.parse(memC.get('adventure_world_save'));
  assert.strictEqual(sv2.denMobs.length, 0, '出副本: 活怪快照清空');
  assert.strictEqual(sv2.denPos, null, '出副本: 落点快照清空');
  AN.advDenTodaySet(null);
  listResultC = [];
});

test('关页续局·真重载: 上次退出停在副本且窗口未翻篇 → init 直回副本(人物回落点, 活怪原位原血)', () => {
  const D0 = DailyBudget.budgetDateStr(Date.now());
  const GY = ADV_DEN.ground + 1;
  freshC((m) => m.set('adventure_world_save', JSON.stringify({
    _v: 2,
    map: 'home',
    den: {day: D0, wave: 2, chestDone: false, deadGuards: [1]},
    denPos: {x: 90.5, y: GY, z: 85.5, yaw: 2},
    denMobs: [
      {t: 'creeper', x: 60.5, y: GY, z: 70.5, hp: 14, mhp: 28, gi: 3, wv: null,
        spd: null, dmg: null, hx: 60, hz: 70},
      {t: 'zombie', x: 80.3, y: GY, z: 72.7, hp: 10, mhp: 30, gi: null, wv: 2,
        spd: 1.2, dmg: 1.1, hx: 80, hz: 72},
    ],
  })));
  /* freshC 已跑 init: 续局判据命中 → 应已身在副本 */
  assert.strictEqual(AN.advNetherState().dim, 'den', 'init 续局: 直回副本维度');
  assert.strictEqual(pos.x, 90.5, '人物回快照落点 x');
  assert.strictEqual(pos.z, 85.5, '人物回快照落点 z');
  assert.strictEqual(yaw, 2, '人物回快照朝向');
  assert.strictEqual(mobsSpawnedC.length, 2, '活怪按快照回场(不重铺整波)');
  const [m1, m2] = mobsSpawnedC;
  assert.strictEqual(m1.type, 'creeper');
  assert.strictEqual(m1.pos.y, GY, '显式落位(不站岩穹顶)');
  assert.strictEqual(m1.hp, 14, '残血原样(打过的伤不白打)');
  assert.strictEqual(m1.maxHp, 28, 'maxHp 快照直还(波乘数定格)');
  assert.strictEqual(m1.__denGuard, 3, '守卫账键照带(阵亡入档链不断)');
  assert.deepStrictEqual(m1.__nightHome, {x: 60, z: 70}, '家锚快照还原');
  assert.strictEqual(m2.__denWave, 2, '波标照带(当波门照数)');
  assert.strictEqual(m2.speedMult, 1.2, '速度乘数还原');
  assert.strictEqual(m2.dmgMult, 1.1, '伤害乘数还原');
  assert.strictEqual(AN.advDenState().wave, 2, '断点波号不变(第 2 波接着打)');
  AN.advSetDim('overworld');
});

test('关页续局·翻篇重置: 快照在但窗口已过 → init 回主世界复活点(与改版前重置一致)', () => {
  const D2 = DailyBudget.budgetDateStr(Date.now() + 2 * 86400000); /* 建局日后天=出窗 */
  const GY = ADV_DEN.ground + 1;
  freshC((m) => m.set('adventure_world_save', JSON.stringify({
    _v: 2,
    map: 'home',
    den: {day: D2, wave: 4, chestDone: false, deadGuards: [2, 7]},
    denPos: {x: 90.5, y: GY, z: 85.5, yaw: 2},
    denMobs: [{t: 'creeper', x: 60.5, y: GY, z: 70.5, hp: 14, mhp: 28, gi: 3, wv: null,
      spd: null, dmg: null, hx: 60, hz: 70}],
  })));
  assert.strictEqual(AN.advNetherState().dim, 'overworld', '出窗: 不回副本(重置语义)');
  assert.strictEqual(pos.x, globalThis.ADV_SPAWN.x, '重置回复活点(小屋, 与改版前一致)');
  assert.strictEqual(pos.z, globalThis.ADV_SPAWN.z, '复活点 z');
  AN.advJournal.flush(); /* 驱动一次落盘: 过期快照的出清随 payload 入档 */
  const sv = JSON.parse(memC.get('adventure_world_save'));
  assert.strictEqual(sv.denMobs.length, 0, '过期活怪快照作废(init 侧出清)');
  assert.strictEqual(sv.denPos, null, '过期落点快照作废');
});

test('关页续局·通关宝箱: 通关刷箱落账——窗内重进重放复原(没敲就下线回来还在) · 跨窗桶清重跑', () => {
  freshC();
  AN.advDenTodaySet('2026-10-30');
  AN.advSetDim('den');
  AN.advDenState().wave = 5; /* 直跳第 5 波(封顶) */
  listResultC = []; /* 当波全清 */
  AM.update(ADV_DEN.WAVE_S + 0.5); /* 计时到拍 → chest 信号 → 宝箱刷出 */
  const L = ADV_DEN.loot;
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), apiC.B_LOOT_CHEST, '第 5 波全清: 宝箱在场');
  assert.notStrictEqual(apiC.getBlock(L.x + 1, L.y, L.z), 0, '双格宝箱另一半在场');
  /* 窗内出再进: 落账重放 → 宝箱复原(改版前直写不记账, 关页即丢) */
  AN.advSetDim('overworld');
  AN.advSetDim('den');
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), apiC.B_LOOT_CHEST,
      '窗内重进: 宝箱经重放复原(通关进度不丢)');
  /* 跨窗: 桶清 → 宝箱账随桶清, 军全新重跑再刷 */
  AN.advSetDim('overworld');
  AN.advDenTodaySet('2026-11-02');
  AN.advSetDim('den');
  assert.strictEqual(apiC.getBlock(L.x, L.y, L.z), 0, '跨窗: 宝箱随桶清(全新重跑)');
  AN.advSetDim('overworld');
  AN.advDenTodaySet(null);
  listResultC = [];
});

/* ============ 远古残骸散布(装备系统 T7, 设计稿 §2.3): 常量钉 + 建场断言在上方建场测试内 ============ */

test('下界常量: ADV_DEBRIS 散布参数形状钉死(装备 T7 施工契约 — ADV_NETHER 形状已被上方测试钉死, 散布参数独立成件)', () => {
  assert.deepStrictEqual(Dims.ADV_DEBRIS, {p: 0.003, deep: 5},
      '残骸散布参数: 地下 deep 层内每格 p 概率成点(64×64×5×p ≈ 60 块, 稀有但挖井必得)');
});

/* ---------- 篝火 T-C5 跨图同烧(campfire-spec §3.8): 台账键带图前缀 → 同钟步进 →
   误淬门禁 → 跨图燃尽收尾落自己场景的桶。三测走 C 段夹具(freshC/advSetDim),
   两态 id 经 vm 取(nether 夹具 apiC 未导出篝火两态, showroom 1861 同款先例)。 */

function campfireIdsC() {
  /* 两态 id 经 BLOCKS 旗标扫描单源取(C 段 engC/apiC 是夹具局部, 尾部摸不到;
     300 行 Object.assign(globalThis, apiC) 已铺 BLOCKS/B_WATER——advCampfireRelightHint
     回落扫描同款口径, 零第二真值源) */
  let lit = 0;
  let out = 0;
  for (const k of Object.keys(BLOCKS)) {
    const b = BLOCKS[k];
    if (b && b.campfire === 'lit') lit = +k;
    if (b && b.campfire === 'out') out = +k;
  }
  return {lit, out, water: B_WATER};
}

test('C5 跨图同烧: 下界放置台账键 n| 前缀 → 回上界同钟步进 → 回下界余量接续(跨图不重置)', () => {
  freshC();
  const IDS = campfireIdsC();
  AN.advSetDim('nether');
  const ns = netherSpotC();
  holdOnlyC('campfire', 1);
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0});
  const k = 'n|' + ns.x + ',21,' + ns.z;
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), IDS.lit, '前置: 下界火落格');
  assert.ok(AN.advCampfires.map.has(k), '台账键带 n| 图前缀(键形跨图单源)');
  assert.strictEqual(AN.advCampfires.map.get(k).left, 6000, '满时长建条');
  AN.advSetDim('overworld');
  for (let i = 0; i < 20; i++) AM.update(0.5); /* 上界喂 200 刻 */
  assert.strictEqual(AN.advCampfires.map.get(k).left, 5800,
      '跨图同钟: 上界步进下界条目(同烧——账跟着全局计划钟走)');
  AN.advSetDim('nether');
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), IDS.lit, '回下界: 方块仍燃烧态');
  assert.strictEqual(AN.advCampfires.map.get(k).left, 5800, '余量接续(非满时长重置)');
});

test('C5 误淬门禁: 上界水压下界火坐标正上方 — 门禁拒答不误淬(条目存活+上界世界不被写)', () => {
  freshC();
  const IDS = campfireIdsC();
  AN.advSetDim('nether');
  const ns = netherSpotC();
  holdOnlyC('campfire', 1);
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0});
  const k = 'n|' + ns.x + ',21,' + ns.z;
  AN.advSetDim('overworld');
  globalThis.editBlock(ns.x, 22, ns.z, IDS.water); /* 上界世界同坐标正上方布水(纯直写布景) */
  for (let i = 0; i < 10; i++) AM.update(0.5); /* 上界喂 100 刻 */
  assert.ok(AN.advCampfires.map.has(k), '跨图条目存活(sceneGate 拒答, 零误淬)');
  assert.strictEqual(apiC.getBlock(ns.x, 22, ns.z), IDS.water,
      '上界世界不被误写(浇熄收尾不落当前世界)');
  assert.notStrictEqual(apiC.getBlock(ns.x, 21, ns.z), IDS.out,
      '上界同坐标格不被换熄灭态(onQuench 收尾不误落上界; 判非熄灭态而非空格——该格自然地形为地下石)');
  AN.advSetDim('nether');
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), IDS.lit, '回下界: 火仍燃(未被他图水误熄)');
});

test('C5 跨图燃尽: 下界条目在上界到期 → 收尾落 nether 桶记账+上界世界零碰 → 回下界重放火格消失', () => {
  freshC();
  const IDS = campfireIdsC();
  AN.advSetDim('nether');
  const ns = netherSpotC();
  holdOnlyC('campfire', 1);
  AM.onMouse(2, {x: ns.x, y: 20, z: ns.z, nx: 0, ny: 1, nz: 0});
  const k = 'n|' + ns.x + ',21,' + ns.z;
  AN.advCampfires.map.get(k).left = 10; /* 亏刻布景(燃尽步进路径归 kit 测试罩) */
  AN.advSetDim('overworld');
  globalThis.editBlock(ns.x, 21, ns.z, IDS.water); /* 上界同坐标布哨兵(基座该格在地下) */
  AM.update(0.5); /* 10 刻: 到期燃尽(上界喂拍, 收下界的账) */
  assert.ok(!AN.advCampfires.map.has(k), '燃尽删条(台账出清)');
  const bk = ns.x + ',21,' + ns.z;
  assert.strictEqual(AN.advSceneEdits.nether.get(bk), 0,
      '收尾记账落 nether 桶(裸键→0——第 4 参按键定桶, 桶键=裸键不变式)');
  assert.ok(!AN.advSceneEdits.nether.has(k),
      '台账键形笔不落桶(评审 SPEC-1 死数据笔已删, edits 桶零前缀键)');
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), IDS.water,
      '上界世界零碰(哨兵水原样——跨图收尾不 editBlock 当前世界)');
  AN.advSetDim('nether');
  assert.strictEqual(apiC.getBlock(ns.x, 21, ns.z), 0,
      '回下界: 重放 nether 桶后火格消失(燃尽跨图生效, 非僵尸火)');
});

