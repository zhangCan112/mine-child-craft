'use strict';
/* 探险核心 (js/adventure-core.js) 单测 — node --test (零依赖)
   运行: node --test test/adventure-core.test.js
   S1 剥核后的同名单测(conventions §1.2 守门): 纯核心只装真引擎件
   (config/voxel/scene-kit/四纯核心/掉落库, 与 test/adventure-mode.test.js
   同一套 vm 惯例)直测——地形确定性必须对着真散布函数断言, 纯函数段
   逐条钉口径; 深交互链(TTS/toast/掉落实体)仍在 adventure-mode.test.js
   经壳行为断言, 两份互不重复。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* ---------- 真引擎件: config + mob-registry + voxel + scene-kit + 四纯核心/库, 共享一个 vm 词法环境 ---------- */
const ROOT = path.join(__dirname, '..');
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', /* 蓝图件库(P0): advEdgeWestHut/advSwampHut 薄壳调用期解析消费 */
  'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js',
  'js/cascade-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const api = vm.runInContext(`({
  getBlock, setBlockRaw, blockKey, isOpaque, SceneKit, PrefabKit, Daylight,
  groundTop, /* 〔世界边界·T8〕组 8/9 建场: AMC 建场族(Node 域 require)消费真 groundTop */
  BLOCKS, PLAYER, WORLD_W, WORLD_D, WORLD_H,
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, B_CLAY, B_WATER, B_CRAFT, B_FURNACE,
  B_SAPLING, B_TORCH, B_TNT, B_GRASS_TUFT, B_BED, B_BED_FOOT, Daylight, DAYLIGHT,
  B_FARMLAND, B_WHEAT_3, B_FLOWER_Y, B_FLOWER_W, B_CACTUS,
  B_WHEAT_0, B_WHEAT_1, B_WHEAT_2,
  B_SNOW, B_ICE, B_SANDSTONE, B_GLOWSTONE, B_CHEST, /* 扩容主题五件建场件消费(望塔灯/箱, 松林/花田/南池) */
  B_LOOT_CHEST, B_LOOT_CHEST_SMALL, /* 真宝箱两件(T-FOR-06 起 advBuildTower 顶角换 72) */
  B_SNOWY_GRASS, B_DEAD_BUSH, B_ORCHID, /* 边界带建场件消费(〔边界原型·T2~T5〕: 雪覆草/枯灌木/兰花) */
  B_SNOWY_LEAVES, /* 覆雪树叶(〔世界边界·T12〕: 北带落雪杉冠盖件, 级联随冠消散) */
  B_IRON_BLOCK, B_PUMPKIN, B_CARVED_PUMPKIN, /* 怪物合成材料件(mob-crafting T1/T2) */
  CascadeCore, /* 方块级联核心(T12 行为断言: 镜像 world.js editBlock 装配直调破坏链) */
  B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, B_GLASS_PANE,
  B_SLAB_PLANKS, B_SLAB_PLANKS_TOP, B_FENCE_PLANKS, /* C11 产线落位消费(檐板/窗台/畜栏) */
  B_SPAWNER, B_OBSIDIAN, B_PORTAL, B_NETHER_BRICK, /* 黑巢/巢穴副本建场件消费(den-nest: 巢之心/祭坛柱/洞口紫门) */
  ITEMS, isTool, toolOf, breakTime, stackMax, durOf,
  mkInventory, add, count, remove, damageTool, serialize, deserialize, INV_SLOTS,
  rollBlockDrop, rollDrops, FUEL, fuelUnits, smeltOf, SMELT_T,
})`, eng);
Object.assign(globalThis, api); /* 纯核心经全局名消费真件(经典 script 词法环境) */
/* 刷怪核心(候选 2 归一, 加载序先于 adventure-core): advNestStep/advNightStepPool
   薄壳与组装经全局名消费 advSpawnPulse/advWeightedPick/advRingSpot */
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
/* 真宝箱分档(T-FOR-06, 镜像 index.html 装载行): loot-core 在 spawn-core 之后
   adventure-core 之前(建场期 advBuildTower 的 advLootRegister 调用期解析前须
   在册); loot-registry 在 adventure-core 之后(顶层 advShiftAll 平移) */
Object.assign(globalThis, require('../js/adventure-loot-core.js'));

const Core = require('../js/adventure-core.js');
/* 〔世界边界·T8〕上一层共享词法: AC 建场链(advEdgeOpenDir)调用期解析消费
   AMC 的 advEdgeDirUnlocked/ADV_EDGE_DIR_MAP——挂全局须在 AC 之后(AMC 装载
   期读 advBuildWorld, maps-core.test.js 同款先例) */
Object.assign(globalThis, Core);
Object.assign(globalThis, require('../js/adventure-loot-registry.js'));
/* T-FOR-09 建场骨架(镜像 index.html 装载行): junction-registry 在 loot-registry
   之后(顶层 advShiftAll 平移), paths-core 紧随; 分区四件紧随 maps-core 之后
   (advBuildWorld 新序调用期解析, 全局名须在册) */
Object.assign(globalThis, require('../js/adventure-junction-registry.js'));
Object.assign(globalThis, require('../js/adventure-paths-core.js'));
const Maps8 = require('../js/adventure-maps-core.js'); /* 〔世界边界·T8〕组 8/9 建场与图常量消费 */
Object.assign(globalThis, Maps8);
Object.assign(globalThis, require('../js/adventure-underground-core.js'));
Object.assign(globalThis, require('../js/adventure-north-core.js'));
Object.assign(globalThis, require('../js/adventure-south-core.js'));
Object.assign(globalThis, require('../js/adventure-k-core.js'));

/* ---------- 世界快照与统计助手(对真 worldCells 断言) ---------- */
const W = api.WORLD_W;
const D = api.WORLD_D;
const H = api.WORLD_H;
const cell = (x, y, z) => vm.runInContext('worldCells', eng)[(y * D + z) * W + x];
const snapshot = () => Buffer.from(vm.runInContext('worldCells', eng)); /* 逐字节复现比对 */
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

/* ============ 地形生成 ============ */

test('核心地形: advBuildWorld 全图确定性(两次生成逐字节一致) + 小屋/湖形状', () => {
  Core.advBuildWorld();
  const a = snapshot();
  const hut = Core.ADV_HUT;
  assert.strictEqual(cell(hut.x1, 25, hut.z1), 5, '小屋角柱原木');
  assert.strictEqual(cell(61, 25, hut.z1), 0, '北墙正中门洞');
  const lake = Core.ADV_LAKE;
  assert.ok(countId(api.B_CLAY, (x, y, z) => Math.hypot(x - lake.cx, z - lake.cz) <= lake.r) >= 150,
      '湖底黏土层(红砖链源头)');
  /* 地层随高度场的采样断言在「T5 地形接入」测试(表面=24+advHeightAt 处草皮) */
  /* 清场重建: 逐字节复现(SceneKit.rand/hashRand 确定性, 零 Math.random) */
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  const b = snapshot();
  assert.deepStrictEqual(a, b, '两次建场 worldCells 逐块一致');
});

test('核心地形: 巢穴位点常量与矿带不越界(地图常量表是壳与单测的共同权威)', () => {
  assert.strictEqual(Core.ADV_NESTS.length, 4, '四巢穴(三普通巢 + 黑巢主巢, den-nest §2)');
  Core.ADV_NESTS.forEach((n, i) => {
    assert.ok(n.x >= 2 && n.x < W - 2 && n.z >= 2 && n.z < D - 2, '巢 ' + i + ' 在界内');
    assert.ok(Array.isArray(n.kinds) && n.kinds.length >= 2, '巢 ' + i + ' 刷怪池');
  });
  let ok = true;
  for (let y = 0; y < H && ok; y++) {
    for (let z = 0; z < D && ok; z++) {
      for (let x = 0; x < W && ok; x++) {
        const id = cell(x, y, z);
        if (id === api.B_COAL_ORE && (y < 12 || y > 20)) ok = false;
        if (id === api.B_DIAMOND_ORE && (y < 0 || y > 5)) ok = false;
      }
    }
  }
  assert.ok(ok, '矿种不越深度带(煤 y12~20 · 钻 y0~5)');
});

test('T5 坐标迁移: 湖/两坑/山洞/三巢钉死设计稿 §2.4 圈层表, 小屋与出生点不动(老档红线)', () => {
  assert.deepStrictEqual([Core.ADV_LAKE.cx, Core.ADV_LAKE.cz, Core.ADV_LAKE.r], [36, 58, 7],
      '湖挪近资源圈 (36,58)——黏土教学链步行 30 秒内可达');
  assert.deepStrictEqual([Core.ADV_PITS[0].cx, Core.ADV_PITS[0].cz], [100, 52], '煤坑 (100,52) 矿业圈东');
  assert.deepStrictEqual([Core.ADV_PITS[1].cx, Core.ADV_PITS[1].cz], [24, 44], '铁坑 (24,44) 矿业圈西');
  assert.deepStrictEqual([Core.ADV_CAVE.x1, Core.ADV_CAVE.x2, Core.ADV_CAVE.zStart, Core.ADV_CAVE.zEnd],
      [61, 62, 10, 30], '山洞口北缘 (62,10), 隧道向南深潜到穴室 z30');
  assert.ok(Core.ADV_CAVE.zEnd > Core.ADV_CAVE.zStart, '方向反转: 原隧道向北(zStart72→zEnd52), 现向南');
  assert.deepStrictEqual(Core.ADV_NESTS.map((n) => [n.x, n.z]), [[44, 60], [96, 36], [20, 16], [26, 72]],
      '四巢落位: 近僵尸(44,60) / 中蜘蛛(96,36) / 远苦力怕(20,16) / 黑巢主巢(26,72)——黑巢 2026-11-06 走查修订迁驻西带沼泽门(原北带东段 (100,8))');
  assert.deepStrictEqual(Core.ADV_NESTS.map((n) => n.kinds[0]), ['zombie', 'spider', 'creeper', 'creeper'],
      '巢穴主打种随难度递进(僵尸一家→虫虫族→草木族苦力怕→黑巢苦力怕); 黑巢主打随 R-10 地上布点重排换苦力怕x2' +
      '(cave_spider 降 x1 保留, den-nest D7 血统; 授权同步同 test/adventure-den.test.js)');
  assert.ok(Core.ADV_NESTS[3].den === true, '黑巢行带 den 旗标(建场分派 advBuildDenNest)');
  /* 小屋与出生点红线: 圈层重排一律不碰(老档的出生点/床边/站立位零悬空风险) */
  assert.deepStrictEqual(Core.ADV_HUT, {x1: 58, x2: 64, z1: 78, z2: 84}, '小屋坐标不动');
  assert.deepStrictEqual([Core.ADV_SPAWN.x, Core.ADV_SPAWN.y, Core.ADV_SPAWN.z], [61.5, 25, 76.5],
      '出生点坐标与压平 y24 不动');
});

test('T5 圈层断言: 三普通巢距小屋距离单调递增(风险-距离梯度); 黑巢改驻沼泽门(走查修订 2026-11-06)', () => {
  const cx = (Core.ADV_HUT.x1 + Core.ADV_HUT.x2) / 2;
  const cz = (Core.ADV_HUT.z1 + Core.ADV_HUT.z2) / 2;
  const ds = Core.ADV_NESTS.map((n) => Math.hypot(n.x - cx, n.z - cz));
  assert.ok(ds[0] < ds[1] && ds[1] < ds[2],
      '三普通巢距小屋单调递增: ' + ds.slice(0, 3).map((d) => d.toFixed(1)).join(' < '));
  /* 黑巢副本难度不再由距离梯度承担(迁驻西带后必然近于远巢): 沼泽=解锁链
     末环(home→desert→snow→swamp), 「最后解锁的门后蹲着最终副本」即难度叙事;
     距离只保下限(不贴家), 详细落位/避让断言在西带走查修订测试块 */
  assert.ok(ds[3] >= 25, '黑巢离小屋有基本威胁距离: ' + ds[3].toFixed(1));
  assert.ok(ds[0] >= 25 && ds[0] <= 45, '近巢落在资源圈 25~45: ' + ds[0].toFixed(1));
  assert.ok(ds[1] >= 40 && ds[1] <= 60, '中巢落在矿业圈 40~60: ' + ds[1].toFixed(1));
  assert.ok(ds[2] > 60, '远巢落在深险圈 >60: ' + ds[2].toFixed(1));
});

test('T5 迁移形状: 新坐标的湖心/坑底/洞口/穴室逐格断言(对真生成世界)', () => {
  Core.advBuildWorld();
  assert.strictEqual(cell(36, 24, 58), api.B_WATER, '湖心 (36,58) 水面齐草地');
  assert.strictEqual(cell(36, 23, 58), 8, '湖心沙底');
  assert.strictEqual(cell(100, 22, 52), 0, '煤坑 (100,52) 中心被挖开(漏斗见底)');
  assert.strictEqual(cell(24, 22, 44), 0, '铁坑 (24,44) 中心被挖开');
  assert.strictEqual(cell(62, 28, 8), 2, '山洞口小丘 (62,8) 泥皮穹顶 h4');
  assert.strictEqual(cell(61, 23, 10), 0, '隧道北端 (61,23,10) 敞口(台阶起点)');
  assert.strictEqual(cell(61, 3, 30), 0, '穴室最深处 (61,3,30) 掏空');
  assert.strictEqual(cell(61, 1, 30), api.B_DIAMOND_ORE, '穴室底板保底钻石(任务第 15 步目的地)');
});

test('T5 高度场: 圈层幅度分环 — 核心圈(≤18)恒 0 · 深险圈(>60)丘体起伏 · 幅度界 ±3', () => {
  const cx = (Core.ADV_HUT.x1 + Core.ADV_HUT.x2) / 2;
  const cz = (Core.ADV_HUT.z1 + Core.ADV_HUT.z2) / 2;
  let lo = 1; let hi = -1;
  for (let x = 2; x < 126; x++) {
    for (let z = 2; z < 126; z++) {
      const h = Core.advHeightAt(x, z);
      assert.ok(h >= -3 && h <= 3, '幅度界 ±3: (' + x + ',' + z + ')=' + h);
      const d = Math.hypot(x - cx, z - cz);
      if (d <= 18) assert.strictEqual(h, 0, '家园核心圈恒 0(' + x + ',' + z + ')');
      if (d > 60) {
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      }
    }
  }
  assert.ok(lo < 0 && hi > 0, '深险圈丘体有起有伏: [' + lo + ',' + hi + ']');
  assert.ok(hi - lo >= 3, '深险圈起伏到位(圈层越远丘越高): 跨度 ' + (hi - lo));
});

test('T5 高度场: 坡度红线 — 全图相邻格高差 ≤1(儿童可登可下, heightAt 结构保证建场侧不破坏)', () => {
  for (let x = 0; x < 127; x++) {
    for (let z = 0; z < 127; z++) {
      const h = Core.advHeightAt(x, z);
      assert.ok(Math.abs(Core.advHeightAt(x + 1, z) - h) <= 1, 'x 向相邻高差 ≤1: (' + x + ',' + z + ')');
      assert.ok(Math.abs(Core.advHeightAt(x, z + 1) - h) <= 1, 'z 向相邻高差 ≤1: (' + x + ',' + z + ')');
    }
  }
});

test('T5 高度场: 既有结构压平区归 0 — 小屋/湖盆/两坑口/山洞口/三巢丘足印(ADV_FLATS 对齐)', () => {
  const pts = [];
  const rect = (x1, z1, x2, z2) => {
    for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) pts.push([x, z]);
  };
  const circ = (cx, cz, r) => {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      for (let z = Math.floor(cz - r); z <= cz + r; z++) {
        if (Math.hypot(x - cx, z - cz) <= r) pts.push([x, z]);
      }
    }
  };
  const h = Core.ADV_HUT;
  rect(h.x1 - 2, h.z1 - 2, h.x2 + 2, h.z2 + 2); /* 小屋(含出生位外扩) */
  circ(Core.ADV_LAKE.cx, Core.ADV_LAKE.cz, Core.ADV_LAKE.r + 1); /* 湖盆 */
  for (const p of Core.ADV_PITS) circ(p.cx, p.cz, p.r + 1); /* 两坑口漏斗 */
  const c = Core.ADV_CAVE;
  rect(c.x1 - 3, c.zStart - 6, c.x2 + 3, c.zStart + 4); /* 山洞口小丘+敞廊 */
  for (const n of Core.ADV_NESTS) circ(n.x, n.z, 3); /* 三巢丘 */
  for (const [x, z] of pts) {
    assert.strictEqual(Core.advHeightAt(x, z), 0, '结构足印回落 y24: (' + x + ',' + z + ')');
  }
});

test('T5 地形接入: 地层随高度场 — 表面=24+advHeightAt 处草皮, 下 4 层泥再下石; 树随丘扎根不悬空', () => {
  Core.advBuildWorld();
  const surf = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  /* 深险圈采样列: 表面贴高度场, 层序随之
     (〔边界原型·T2~T5〕原 (10,10)/(5,80)/(80,5) 已落进北/西带改写区,
     采样列换到四带之外, 继续钉「层序贴高度场」的语义;
     T-FOR-17 再挪: 原 (35,80) 落进黑巢前庭苔石斑申报带(内容 x[33,36]xz[73,83]
     按列 top-n, test/adventure-forecourt-build.test.js F1), 换 (36,72) 同款平地) */
  for (const [x, z] of [[40, 110], [120, 120], [36, 72], [80, 30]]) {
    const sy = surf(x, z);
    assert.strictEqual(cell(x, sy, z), 1, '(' + x + ',' + z + ') 表面草皮贴高度场 y' + sy);
    assert.strictEqual(cell(x, sy - 1, z), 2, '(' + x + ',' + z + ') 表面下泥层');
    assert.strictEqual(cell(x, sy - 4, z), 2, '(' + x + ',' + z + ') 泥层共 4 层(sy-4 仍是泥)');
    assert.strictEqual(cell(x, sy - 5, z), 3, '(' + x + ',' + z + ') 泥层下石头');
  }
  /* 核心圈平地照旧 y24 草皮 */
  assert.strictEqual(cell(61, 24, 66), 1, '核心圈平地 (61,66) 表面仍 y24 草');
  /* 树贴地: 每棵树干脚下恰是本地草皮表面(丘上树不悬空、坑边树不埋干) */
  for (const s of Core.advTreeSpots()) {
    const sy = surf(s.x, s.z);
    assert.strictEqual(cell(s.x, sy, s.z), 1, '树脚下是草皮表面 (' + s.x + ',' + s.z + ')');
    assert.strictEqual(cell(s.x, sy + 1, s.z), 5, '树干基部贴表面');
  }
});

test('T5 家园广场: 屋东 15×15 圆石满铺(〔世界边界·T9〕纯地标, 三门退役后广场保留)', () => {
  const p = Core.ADV_GATE_PLAZA;
  assert.deepStrictEqual([p.x1, p.x2, p.z1, p.z2], [78, 92, 74, 88],
      '屋东 x78-92 z74-88(§2.4 核心圈; 2026-10-27 用户拍板东移离小屋远点)');
  assert.strictEqual(p.gates, undefined, '门位登记已随 T9 门阵退役(gates 字段整体摘除)');
  Core.advBuildWorld();
  for (let x = p.x1; x <= p.x2; x++) {
    for (let z = p.z1; z <= p.z2; z++) {
      assert.strictEqual(cell(x, 24, z), 4, '广场圆石满铺 (' + x + ',' + z + ')');
    }
  }
});

test('〔世界边界·T9〕home 门阵拆除钉: 旧门区零残留 + 广场铺装保留 + 三锚回家落点安全', () => {
  /* 旧三扇门包围盒外扩(北两扇 z76 塔楼 x94 / 南扇 z88 步道 z89, 外扩到
     x77..95 z73..90 y24..34 一网打尽门框/门面/塔楼/冠带/灯柱/步道) */
  Core.advBuildWorld();
  const B_PORTAL_DIM = vm.runInContext('B_PORTAL_DIM', eng);
  const OLD = [api.B_PORTAL, B_PORTAL_DIM, api.B_OBSIDIAN, api.B_NETHER_BRICK, api.B_GLOWSTONE];
  for (let x = 77; x <= 95; x++) {
    for (let z = 73; z <= 90; z++) {
      for (let y = 24; y <= 34; y++) {
        assert.ok(!OLD.includes(cell(x, y, z)),
            '旧门区零残留 @(' + x + ',' + y + ',' + z + ')=' + cell(x, y, z) +
            '(门体是壳级建场件, home 行 gates 恒空后连壳 advGatesBuild 也零命中——双保险)');
      }
    }
  }
  /* 广场铺装仍是家园地标(T9 拍板: 保留, q16 visit_plaza 触发矩形照旧消费) */
  assert.strictEqual(cell(80, 24, 80), 4, '广场圆石铺装仍在(80,80)');
  /* 三锚回家落点安全钉: 实底草皮 y24 顶 + 脚/头格空气 + 远离越线触发口袋
     (north z<1 / south z≥159 / west x<1 各 ≥2 行——落脚不「一步再传送」) */
  const anchors = [ /* [落点 x, 落点 z, 名称] — advHomeArriveGate×advMapArriveAt 数值钉在 maps-core 测 */
    [56.5, 126, '南缘锚(沙漠回家)'], [60.5, 26, '北缘锚(雪原回家)'], [34, 72.5, '西缘锚(沼泽回家)']];
  for (const [ax, az, nm] of anchors) {
    for (const cx of [...new Set([Math.floor(ax - PLAYER.hx), Math.floor(ax + PLAYER.hx)])]) {
      /* 落点脚箱覆盖格(窗=PLAYER 现值, 引表同源; 旧 straddle 两格窗在半宽 0.3 下错位漏格) */
      for (const cz of [...new Set([Math.floor(az - PLAYER.hz), Math.floor(az + PLAYER.hz)])]) {
        assert.strictEqual(cell(cx, 24, cz), 1, nm + ' 落点实底草皮 @(' + cx + ',' + cz + ')');
        assert.strictEqual(cell(cx, 25, cz), 0, nm + ' 落点脚格空气 @(' + cx + ',' + cz + ')');
        assert.strictEqual(cell(cx, 26, cz), 0, nm + ' 落点头格空气 @(' + cx + ',' + cz + ')');
      }
    }
    assert.ok(Math.floor(az) >= 3 && Math.floor(az) <= 157, nm + ' 远离南北触发线口袋');
    assert.ok(Math.floor(ax) >= 3, nm + ' 远离西触发线口袋');
  }
});

test('T5 初始农田: 屋南 4×3 耕地+熟麦 + 西缘水路(种子→小麦→面包教学第一环)', () => {
  const f = Core.ADV_FARM;
  assert.deepStrictEqual([f.x1, f.x2, f.z1, f.z2], [59, 62, 86, 88], '屋南 4×3');
  Core.advBuildWorld();
  for (let x = f.x1; x <= f.x2; x++) {
    for (let z = f.z1; z <= f.z2; z++) {
      assert.strictEqual(cell(x, 24, z), api.B_FARMLAND, '耕地 (' + x + ',' + z + ')');
      assert.strictEqual(cell(x, 25, z), api.B_WHEAT_3, '熟麦已长成 (' + x + ',' + z + ')');
    }
  }
  for (let z = f.z1; z <= f.z2; z++) {
    assert.strictEqual(cell(f.x1 - 1, 24, z), api.B_WATER, '西缘水路(从简) z=' + z);
  }
});

test('T5 畜牧围栏(C11 计划内改写): 原木角柱两层 + 栅栏一圈透空(y25) + 栏内草地 + 东侧踏石(踩得上·透空栏, 牲畜留栏真保障 DB-S5)', () => {
  const pen = Core.ADV_PEN;
  assert.deepStrictEqual([pen.x1, pen.x2, pen.z1, pen.z2], [40, 54, 74, 90], '屋西 x40-54 z74-90');
  Core.advBuildWorld();
  /* 四角原木柱(y25~26)不变 */
  for (const [cx, cz] of [[pen.x1, pen.z1], [pen.x2, pen.z1], [pen.x1, pen.z2], [pen.x2, pen.z2]]) {
    assert.strictEqual(cell(cx, 25, cz), 5, '角柱原木 (' + cx + ',' + cz + ')');
    assert.strictEqual(cell(cx, 26, cz), 5, '角柱两高');
  }
  /* 透空栅栏一圈: 非角位 y25 是栅栏(碰撞顶 格+1.75 > 台阶门 1.05, 牲畜翻不出),
     y26 一圈全空; 周界 y25/y26 的木板都不在(旧 2 高木板栏退役) */
  for (let x = pen.x1; x <= pen.x2; x++) {
    for (const z of [pen.z1, pen.z2]) {
      if (x === pen.x1 || x === pen.x2) continue; /* 角位已单独断 */
      assert.strictEqual(cell(x, 25, z), B_FENCE_PLANKS, '南北栏线栅栏 (' + x + ',' + z + ')');
      assert.strictEqual(cell(x, 26, z), 0, '栏线上层空 (' + x + ',' + z + ')');
    }
  }
  for (let z = pen.z1 + 1; z < pen.z2; z++) {
    for (const x of [pen.x1, pen.x2]) {
      assert.strictEqual(cell(x, 25, z), B_FENCE_PLANKS, '东西栏线栅栏 (' + x + ',' + z + ')');
      assert.strictEqual(cell(x, 26, z), 0, '栏线上层空 (' + x + ',' + z + ')');
    }
  }
  assert.strictEqual(cell(47, 25, pen.z1), B_FENCE_PLANKS, '栏中段是栅栏(柱只在角)');
  /* 栏内地面留草 */
  assert.strictEqual(cell(47, 24, 82), 1, '栏内草地');
  assert.strictEqual(cell(47, 25, 82), 0, '栏内净空');
  /* 东侧踏石: 孩子两级翻越(地面→踏石→栏顶); 栅栏化后栏顶=碰撞顶 25.75,
     踏石到栏碰撞顶差 0.75 孩子步高 0.6+跳可越; 动物侧由
     advHerdClamp 栏内钳制兜底(见下), 踏石保留给孩子 */
  assert.strictEqual(cell(pen.x2 + 1, 25, 82), 4, '踏石圆石在栏外东侧');
});

test('栏内钳制(2026-10-27 出栏修复): advHerdClamp 四边内缩 1.1 · 栏内不动 · 角上同收 · 散布环带不出带', () => {
  const p = Core.ADV_PEN;
  assert.deepStrictEqual(Core.advHerdClamp(47.5, 82.5), {x: 47.5, z: 82.5}, '栏内位置原样返回');
  assert.strictEqual(Core.advHerdClamp(40.2, 82).x, p.x1 + Core.ADV_HERD_PAD, '西出栏钳回西带');
  assert.strictEqual(Core.advHerdClamp(54.8, 82).x, p.x2 + 1 - Core.ADV_HERD_PAD, '东出栏(踏石侧)钳回东带');
  assert.strictEqual(Core.advHerdClamp(47, 73.5).z, p.z1 + Core.ADV_HERD_PAD, '北出栏钳回北带');
  assert.strictEqual(Core.advHerdClamp(47, 90.6).z, p.z2 + 1 - Core.ADV_HERD_PAD, '南出栏钳回南带');
  const corner = Core.advHerdClamp(39.9, 90.9);
  assert.strictEqual(corner.x, p.x1 + Core.ADV_HERD_PAD, '角上 x 同收');
  assert.strictEqual(corner.z, p.z2 + 1 - Core.ADV_HERD_PAD, '角上 z 同收');
  for (const e of Core.advLivestockPlan()) {/* 重生散布环带全部在钳制带内(进场无瞬移) */
    const k = Core.advHerdClamp(e.x, e.z);
    assert.ok(Math.abs(k.x - e.x) < 1e-9 && Math.abs(k.z - e.z) < 1e-9,
        '散布条目在带内: idx=' + e.idx);
  }
});

test('石阵夜晚彩蛋(2026-10-27): 灯坛命中坐标+id 双重 · 昼夜分支裁决 · 夜长昼短 · 首赠礼是注册物品', () => {
  const s = Core.ADV_STONES;
  assert.strictEqual(Core.advStoneAltarHit(s.cx, 26, s.cz, 19), true, '灯坛命中(坐标+灯块 id)');
  assert.strictEqual(Core.advStoneAltarHit(s.cx, 26, s.cz, api.B_GLOWSTONE), false, '同坐标非灯块 id 不触发');
  assert.strictEqual(Core.advStoneAltarHit(s.cx + 1, 26, s.cz, 19), false, '同 id 邻格不触发');
  assert.strictEqual(Core.advStoneAltarHit(s.cx, 25, s.cz, 19), false, '基座层不触发');
  assert.strictEqual(Core.advStoneEggPick(0, true), 'egg', '到窗+夜晚 → 全彩蛋');
  assert.strictEqual(Core.advStoneEggPick(0, false), 'hint', '到窗+白天 → 只提示');
  assert.strictEqual(Core.advStoneEggPick(2, true), null, '节流窗内 → 静默');
  assert.ok(Core.ADV_STONE_EGG_CD > Core.ADV_STONE_HINT_CD, '夜长昼短(彩蛋重播慢于提示)');
  assert.strictEqual(api.ITEMS[Core.ADV_STONE_EGG_GIFT].name, '灯笼', '首赠礼是注册物品(灯笼)');
});

test('T5 圆石小径: 门口↔广场↔农田 2 宽间断铺装((x+z) 偶数格), 五段连通', () => {
  assert.strictEqual(Core.ADV_PATH.length, 5, '五段走廊(核心圈三段 + 扩容延伸东/南两段)');
  Core.advBuildWorld();
  let paved = 0;
  for (const r of Core.ADV_PATH) {
    for (let x = r.x1; x <= r.x2; x++) {
      for (let z = r.z1; z <= r.z2; z++) {
        if ((x + z) % 2 === 0) {
          assert.strictEqual(cell(x, 24 + Core.advHeightAt(x, z), z), 4,
              '偶数格铺圆石贴本地表面 (' + x + ',' + z + ')');
          paved++;
        }
      }
    }
  }
  assert.ok(paved >= 20, '间断铺装有料: ' + paved + ' 格');
  /* 连通性: 门口段东端(x77)贴广场西缘(x78); 南下段(x65-66)接门口段(z77/78 相邻);
     西折段(x63)贴农田东缘(x62); 东段起于广场东缘(x93); 南段起于农田南缘(z89)
     ——取样取偶数格(奇数格是间断留白) */
  assert.strictEqual(cell(77, 24, 77), 4, '门口段东端接广场');
  assert.strictEqual(cell(66, 24, 78), 4, '南下段起于门口段南侧');
  assert.strictEqual(cell(63, 24, 87), 4, '西折段西端接农田');
  assert.strictEqual(cell(93, 24 + Core.advHeightAt(93, 75), 75), 4, '东段起于广场东缘(贴本地表面)');
  assert.strictEqual(cell(61, 24, 89), 4, '南段起于农田南缘');
});

test('T5 花丛草场: 蒲公英黄/雏菊白核心圈确定性散布(~2%), 贴草皮不占围栏/铺装', () => {
  Core.advBuildWorld();
  const c = {x: 61, z: 81};
  const m = Core.ADV_MEADOW;
  let n = 0; let meadowN = 0; let bandN = 0; const kinds = new Set();
  for (let y = 0; y < H; y++) {
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const id = cell(x, y, z);
        if (id !== api.B_FLOWER_Y && id !== api.B_FLOWER_W) continue;
        if (Math.hypot(x - m.cx, z - m.cz) <= m.r + 1) {
          meadowN++; /* 花田密铺区单算(扩容主题五件, 自己的验收在下一题) */
          continue;
        }
        if (x >= 128) {
          bandN++; /* 〔边界原型·T2~T5〕东带花丛普查(x≥128 口径): 花田 10+
            镇界墙头花 5(v2 §4.1, x157 yb+3)=票内 15; F4 花带 8 并线后集成值归调度线裁 */
          continue;
        }
        n++;
        kinds.add(id);
        assert.ok(Math.hypot(x - c.x, z - c.z) <= 18, '花只长核心圈草场 (' + x + ',' + z + ')');
        assert.strictEqual(cell(x, y - 1, z), 1, '花脚下直接是草皮');
        assert.strictEqual(y, Core.ADV_GROUND + Core.advHeightAt(x, z) + 1, '花在本地表面上一层');
        assert.ok(!Core.advInRect(x, z, Core.ADV_PEN), '不占畜牧围栏');
      }
    }
  }
  assert.ok(n >= 6 && n <= 90, '密度 ~2% 可发现不铺满: ' + n + ' 丛');
  assert.strictEqual(kinds.size, 2, '黄白两款都有');
  assert.strictEqual(bandN, 23, '东带花丛合计恰 23 丛(花田 10=主径两侧各 5, 引道花带 8=v2 §5 件 P, 镇界墙头花 5=v2 §4.1 件 W; 带内无树候选不覆写)');
  assert.ok(meadowN >= 100, '花田密铺单算不混入核心圈口径(实测 ' + meadowN + ' 丛)');
});

test('T5 避让联动: 树/群位避新增建场件 — 广场/农田/围栏/小径无树, 群位避广场/农田/小径', () => {
  Core.advBuildWorld();
  for (const s of Core.advTreeSpots()) {
    assert.ok(!Core.advInRect(s.x, s.z, Core.ADV_GATE_PLAZA), '广场无树');
    assert.ok(!Core.advInRect(s.x, s.z, Core.ADV_FARM), '农田无树');
    assert.ok(!Core.advInRect(s.x, s.z, Core.ADV_PEN), '围栏无树');
    for (const r of Core.ADV_PATH) assert.ok(!Core.advInRect(s.x, s.z, r), '小径无树');
  }
  /* 群位约束谓词: 广场心/农田心/小径格全拒 */
  assert.strictEqual(Core.advLivestockHerdOk(85, 81, Core.advTreeSpots()), false, '广场心拒');
  assert.strictEqual(Core.advLivestockHerdOk(60, 87, Core.advTreeSpots()), false, '农田心拒');
  assert.strictEqual(Core.advLivestockHerdOk(65, 82, Core.advTreeSpots()), false, '小径格拒');
});

test('T5 畜牧群位进围栏: 两群位落栏内草地(四畜在场内), 显式坐标满足全部群位约束', () => {
  Core.advBuildWorld();
  const spots = Core.advLivestockSpots();
  assert.strictEqual(spots.length, 2, '两个群位');
  const pen = Core.ADV_PEN;
  const trees = Core.advTreeSpots();
  for (const s of spots) {
    assert.ok(s.x >= pen.x1 + 3 && s.x <= pen.x2 - 3 && s.z >= pen.z1 + 3 && s.z <= pen.z2 - 3,
        '群位在栏内且距墙 ≥3 (' + s.x + ',' + s.z + ')');
    assert.strictEqual(Core.advLivestockHerdOk(s.x, s.z, trees), true,
        '显式群位通过全部约束谓词(离出生 ≥15·避湖/坑/巢/洞/广场/农田/小径·避树)');
    assert.strictEqual(cell(s.x, 24, s.z), 1, '群位脚下栏内草地');
    assert.strictEqual(cell(s.x, 25, s.z), 0, '群位上方净空');
  }
  assert.ok(Math.hypot(spots[0].x - spots[1].x, spots[0].z - spots[1].z) >= Core.ADV_LIVESTOCK_HERD_R,
      '两群彼此 ≥10(不叠群)');
  const plan = Core.advLivestockPlan();
  assert.strictEqual(plan.length, 10, '2 群共 10 只(清单构成不回归)');
  for (const e of plan) {
    assert.ok(e.x > pen.x1 + 1 && e.x < pen.x2 + 1 && e.z > pen.z1 + 1 && e.z < pen.z2 + 1,
        '条目散布在栏内: (' + e.x.toFixed(1) + ',' + e.z.toFixed(1) + ')');
  }
});

test('T5 压平扩容: 广场/农田/围栏足印归 0(ADV_FLATS 与建场件对齐)', () => {
  const inR = (x, z, r, m) => x >= r.x1 - m && x <= r.x2 + m && z >= r.z1 - m && z <= r.z2 + m;
  const inC = (x, z, c, r) => Math.hypot(x - c.cx, z - c.cz) <= r;
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      if (inR(x, z, Core.ADV_GATE_PLAZA, 1) || inR(x, z, Core.ADV_FARM, 1) ||
          inR(x, z, Core.ADV_PEN, 0) ||
          inC(x, z, Core.ADV_TOWER, 5) || /* 望塔基座(含楼梯带, flats r9 内圈取样) */
          inC(x, z, Core.ADV_STONES, Core.ADV_STONES.r + 2) ||
          inC(x, z, Core.ADV_POND, Core.ADV_POND.r + 1)) {
        assert.strictEqual(Core.advHeightAt(x, z), 0, '新件足印回落 y24 (' + x + ',' + z + ')');
      }
    }
  }
  assert.strictEqual(Core.ADV_FLATS.length, 14,
      '压平清单与建场件一一对应(湖1+坑2+洞1+巢4+广场1+农田1+围栏1+望塔1+石阵1+南池1)');
});

test('扩容主题五件: 松林/望塔/石阵/花田/南池建场落位(确定性总装内的结构可读)', () => {
  Core.advBuildWorld();
  /* 南池: 洼心水+沙底, 池外一圈仍是草皮(压平区边缘回归草地) */
  const p = Core.ADV_POND;
  assert.strictEqual(cell(p.cx, 24, p.cz), api.B_WATER, '南池洼心水面 y24');
  assert.strictEqual(cell(p.cx, 23, p.cz), 8, '南池沙底');
  /* 〔边界原型·T2~T5〕池南环被南带 b11 沙化(查表权威)——沙漠过渡带吞到池南岸
     =绿洲观感; 北环仍在带外保草(压平区边缘回归草地的原判据保留在北环) */
  assert.strictEqual(cell(p.cx, 24, p.cz + p.r + 2), 8, '池外南环=南带沙(b11)');
  assert.strictEqual(cell(p.cx, 24, p.cz - p.r - 2), 1, '池外北环仍草皮(带外)');
  /* 望塔: 基座/环墙/门洞/平台灯砖/宝箱/垛口 + 内旋楼梯逐级(7×7 外沿,
    2026-10-27 重构: 内旋梯收掉旧版「塔底死屋+外挂折返梯」的可发现性缺陷;
    2026-10-28 用户拍板: 楼梯改红蓝羊毛逐级交替——石梯在石砖墙里不显眼) */
  const t = Core.ADV_TOWER;
  assert.strictEqual(cell(t.x, 25, t.z), 4, '塔底基座圆石');
  assert.strictEqual(cell(t.x - 3, 29, t.z), 13, '塔身石砖环墙(7×7 外沿)');
  assert.strictEqual(cell(t.x, 26, t.z + 3), 0, '南门洞坎层净空');
  assert.strictEqual(cell(t.x, 27, t.z + 3), 0, '南门洞墙层净空');
  assert.strictEqual(cell(t.x, 28, t.z + 3), 13, '门洞上方石砖门楣(门高恰 2)');
  assert.strictEqual(cell(t.x, 33, t.z), api.B_GLOWSTONE, '平台心灯砖');
  assert.strictEqual(cell(t.x + 2, 34, t.z + 2), api.B_LOOT_CHEST_SMALL,
      '顶角真宝箱(楼梯口对角; T-FOR-06 K-13-C1 换型 51→72, PO 第 7 点场景宝箱一律真宝箱)');
  assert.strictEqual(cell(t.x - 3, 34, t.z - 3), 4, '垛口满圈(防失足)');
  /* 内旋楼梯 8 级逐级: 内圈东南角起步沿东墙向北折西半圈, 每级恰 +1 且
    实心落地(列内 26..25+k 无空洞; 8 级柱顶由平台木板盖板同判);
    红蓝羊毛逐级交替(奇数级红 16/偶数级蓝 15, 整柱同色) */
  let spiral = 0;
  let alt = 0;
  for (let k = 1; k <= 8; k++) {
    const sx = k <= 5 ? t.x + 2 : t.x + 2 - (k - 5);
    const sz = k <= 5 ? t.z + 2 - (k - 1) : t.z - 2;
    let solid = 0;
    for (let y = 26; y <= 25 + k; y++) if (cell(sx, y, sz) !== 0) solid++;
    if (solid === k) spiral++;
    if (cell(sx, 26, sz) === (k % 2 ? 16 : 15)) alt++; /* 柱基即整柱色 */
  }
  assert.strictEqual(spiral, 8, '内旋楼梯 8 级逐级实心落地(实测=' + spiral + ')');
  assert.strictEqual(alt, 8, '红蓝羊毛逐级交替(16 红/15 蓝, 实测=' + alt + ')');
  assert.strictEqual(cell(t.x + 2, 26, t.z + 2), 16, '首级红羊毛贴门洞右前内角(进屋即见)');
  /* 楼梯口: 6~7 级格平台开天井(平台板会挡 32~33 脚位头顶净空),
    8 级柱顶由平台铺装原位盖板(无缝出梯), 5 级上方平台封闭(净空恰 2) */
  assert.strictEqual(cell(t.x + 1, 33, t.z - 2), 0, '楼梯口 6 级格开天井');
  assert.strictEqual(cell(t.x, 33, t.z - 2), 0, '楼梯口 7 级格开天井');
  assert.strictEqual(cell(t.x - 1, 33, t.z - 2), 6, '8 级柱顶平台盖板(无缝出梯)');
  assert.strictEqual(cell(t.x + 2, 33, t.z - 2), 6, '5 级上方平台封闭(净空恰 2)');
  /* 石阵: 8 柱环(苔石) + 中心基座灯块 */
  const s = Core.ADV_STONES;
  assert.strictEqual(cell(s.cx, 25, s.cz), 14, '石阵中心基座苔石');
  assert.strictEqual(cell(s.cx, 26, s.cz), 19, '石阵中心灯块');
  let pillars = 0;
  for (let x = s.cx - s.r - 1; x <= s.cx + s.r + 1; x++) {
    for (let z = s.cz - s.r - 1; z <= s.cz + s.r + 1; z++) {
      if (cell(x, 25, z) === 14 && Math.round(Math.hypot(x - s.cx, z - s.cz)) === s.r) pillars++;
    }
  }
  assert.strictEqual(pillars, s.n, '列柱数 = n(环上等分)');
  /* 松林: 圈内松干成规模(干基贴草皮), 橡树落位清单不进圈 */
  let pines = 0;
  for (let x = Core.ADV_PINE.cx - Core.ADV_PINE.r; x <= Core.ADV_PINE.cx + Core.ADV_PINE.r; x++) {
    for (let z = Core.ADV_PINE.cz - Core.ADV_PINE.r; z <= Core.ADV_PINE.cz + Core.ADV_PINE.r; z++) {
      if (Math.hypot(x - Core.ADV_PINE.cx, z - Core.ADV_PINE.cz) > Core.ADV_PINE.r) continue;
      for (let y = 21; y <= 29; y++) {/* 干基随高度场 21~28 浮动(深险圈丘/谷), 逐列扫窗 */
        if (cell(x, y, z) === 5 && cell(x, y - 1, z) === 1) {
          pines++;
          break;
        }
      }
    }
  }
  assert.ok(pines >= 12, '松林规模(实测 ' + pines + '/' + Core.ADV_PINE.n + ')');
  for (const sp of Core.advTreeSpots()) {
    assert.ok(Math.hypot(sp.x - Core.ADV_PINE.cx, sp.z - Core.ADV_PINE.cz) > Core.ADV_PINE.r,
        '橡树不进松林圈 (' + sp.x + ',' + sp.z + ')');
  }
  /* 花田: 密铺花海(>100 丛, 核心圈散布密度的 20 倍以上), 脚下草皮 */
  let meadow = 0;
  for (let x = Core.ADV_MEADOW.cx - Core.ADV_MEADOW.r - 1;
    x <= Core.ADV_MEADOW.cx + Core.ADV_MEADOW.r + 1; x++) {
    for (let z = Core.ADV_MEADOW.cz - Core.ADV_MEADOW.r - 1;
      z <= Core.ADV_MEADOW.cz + Core.ADV_MEADOW.r + 1; z++) {
      if (Math.hypot(x - Core.ADV_MEADOW.cx, z - Core.ADV_MEADOW.cz) > Core.ADV_MEADOW.r + 1) continue;
      for (let y = 24; y <= 29; y++) {
        const id = cell(x, y, z);
        if ((id === api.B_FLOWER_Y || id === api.B_FLOWER_W) && cell(x, y - 1, z) === 1) meadow++;
      }
    }
  }
  assert.ok(meadow >= 100, '花田密铺规模(实测 ' + meadow + ' 丛)');
});

/* ============ 边界带(〔边界原型·T2~T5〕观感走查用, T7 转正收编) ============
   四方向过渡带纯核心段: 天/雾锚点混合是纯函数(直调), 建场落位对真 worldCells
   断言(advBuildWorld 总装内建, 树/草丛链的确定性覆写按首跑观测钉死口径)。 */

test('边界天/雾: advEdgeSkyAt 锚点 lerp+主导边+clamp(纯函数逐条钉口径)', () => {
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const rgbIs = (m, hex, label) => {
    const e = Core.advEdgeRgb(hex);
    assert.ok(near(m[0], e[0]) && near(m[1], e[1]) && near(m[2], e[2]),
        label + ' (实测 ' + m.map((v) => v.toFixed(4)).join(',') + ')');
  };
  /* 腹地: 四方向进度 t 均 ≤0 → home 全量(纯天 #8FC7FF 端点/纯雾) */
  const home = Core.advEdgeSkyAt(80, 80);
  assert.strictEqual(home.dir, null, '腹地无主导边');
  assert.deepStrictEqual(home.sky, [0.56, 0.78, 1], '腹地天色=home 端点');
  assert.strictEqual(home.fog, 0, '腹地零雾');
  assert.deepStrictEqual(home.fogC, [0.56, 0.78, 1], '腹地雾色随天色');
  /* 北 z12: 恰落 0xa7d0fb→0xc0d9f7 段的 b 端(t=0)→锚点值原样(北 spec §3) */
  const n12 = Core.advEdgeSkyAt(80, 12);
  assert.strictEqual(n12.dir, 'north');
  rgbIs(n12.sky, 0xc0d9f7, '北 z12 天色锚点 #C0D9F7');
  assert.strictEqual(n12.fog, 0.35, '北 z12 雾浓度锚点档');
  rgbIs(n12.fogC, 0xc0d9f7, '北雾色缺省随天色(null→sky)');
  /* 北 z3: 尾段(0.55→1)半程 → 天色同色恒 #CCDEF5, 雾 0.775 */
  const n3 = Core.advEdgeSkyAt(80, 3);
  assert.strictEqual(n3.dir, 'north');
  rgbIs(n3.sky, 0xccdef5, '北尾段天色恒 #CCDEF5');
  assert.ok(near(n3.fog, 0.775), '北 z3 雾浓度半程 0.775');
  /* 北 z0: 末锚点 clamp → 全雾 */
  assert.strictEqual(Core.advEdgeSkyAt(80, 0).fog, 1, '北 z0 clamp 全雾');
  /* 南 z143: b16 锚点(0xbaccce, 0.25)(南 spec §3) */
  const s143 = Core.advEdgeSkyAt(80, 143);
  assert.strictEqual(s143.dir, 'south');
  rgbIs(s143.sky, 0xbaccce, '南 z143 天色锚点 #BACCCE');
  assert.strictEqual(s143.fog, 0.25, '南 z143 雾浓度锚点档');
  /* 西 x15: 恰落 0.88 浓度档, 雾色独立锚点 #BCC5BF(不随天色, 西 spec §3) */
  const w15 = Core.advEdgeSkyAt(15, 80);
  assert.strictEqual(w15.dir, 'west');
  rgbIs(w15.sky, 0x9ea8a3, '西 x15 天色锚点 #9EA8A3');
  assert.strictEqual(w15.fog, 0.88, '西 x15 雾浓度锚点档');
  rgbIs(w15.fogC, 0xbcc5bf, '西向雾色独立锚点 #BCC5BF(fogC 分槽)');
  /* 东 x150: 天色全程 home 不渐变(东 spec §4 拍板), 只雾随距线性起 */
  const e150 = Core.advEdgeSkyAt(150, 80);
  assert.strictEqual(e150.dir, 'east');
  rgbIs(e150.sky, 0x8fc7ff, '东带天色恒 home #8FC7FF');
  assert.ok(near(e150.fog, (27 / 28) * 0.2), '东 x150 雾随距线性(27/28 档)');
  /* 角部混合口径(保守裁定, 登记 T7 复核): 主导边=四方向进度 t 最大者
     ——西北角 (3,3) 西 t=65/66 > 北 t=33/36 → 落西;
     同分按北/南/西/东先检序: (24,12) 北 t=西 t=2/3 → 取北 */
  assert.strictEqual(Core.advEdgeSkyAt(3, 3).dir, 'west', '西北角进度比较落西');
  assert.strictEqual(Core.advEdgeSkyAt(24, 12).dir, 'north', '同分检序北优先');
});

test('边界带建场: 四方向落位抽查+屏障在场+清场重建逐字节一致', () => {
  /* 先清场再建: 守卫式写入(冠层只落空气/装饰顶上无物才落)只保证
     「清场重建」语义, 覆着已建世界的连建不在此列(与文件首测同口径) */
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  const a = snapshot();
  const top = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  /* 北带: p5(z5) 纯雪段(采样列避洞穴口丘 x58~66); z0 整行冰湖镜带, 冰面下垫水 */
  for (const x of [10, 40, 90, 150]) {
    assert.strictEqual(cell(x, top(x, 5), 5), api.B_SNOW, '北 p5 纯雪 x' + x);
  }
  let iceRow = 0;
  for (let x = 0; x < W; x++) if (cell(x, top(x, 0), 0) === api.B_ICE) iceRow++;
  assert.strictEqual(iceRow, W, '北 z0 整行冰湖镜带(160 列)');
  assert.strictEqual(cell(80, top(80, 0) - 1, 0), api.B_WATER, '冰面下垫水(雪原湖先例)');
  /* 北屏障=巍峨高山脊(走查反馈修订 2026-11-06, 原雪崩堆矮丘被读成「墙」):
     山体列计——x≤147 峰高全带 ≥10(屏障级高墙, 远巢丘体/洞口小丘段地表守卫
     天然豁免; 黑巢 2026-11-06 已迁西带, 北带此段无巢丘); x144 起东端收势
     让位东带栅栏/小镇天际线, 收势段不计数 */
  let ridgeCols = 0;
  for (let x = 0; x <= 156; x++) {
    let hMax = 0;
    for (let z = 1; z <= 23; z++) {
      const t = top(x, z);
      for (let y = t + 1; y <= t + 20; y++) {
        const id = cell(x, y, z);
        if (id === 3 || id === api.B_SNOW || id === api.B_ICE) hMax = Math.max(hMax, y - t);
      }
    }
    if (hMax >= 10) ridgeCols++;
  }
  assert.ok(ridgeCols > 140, '高山脊横贯规模(实测 ' + ridgeCols + '/157 列, 东端收势段不计)');
  /* 南带: b16(z144) 沙; 屏障=连绵大沙丘(走查反馈修订 2026-11-06, 原沙暴墙柱阵被
     读成「墙」): 脊线 z144..147 全 x 横贯且沿 x 起伏(4..10, 丘非墙), 迎风坡脚
     级差 ≥2 + 陡升段级差 ≥2 = 跳跃 1.42 格翻不过(屏障语义不变); apron z139..143
     裸沙不落件(防垫脚/搭桥, b13 草残点随之改沙); 砂岩只做脊顶零星露头;
     花田豁免圈保草: (72,138) 圈内 b10 虽查表为 S 仍保草, 圈外同行沙化 */
  assert.strictEqual(cell(80, top(80, 144), 144), 8, '南 b16 沙面');
  const duneH = (x, z) => {
    const t = top(x, z); let h = 0;
    while (h < 12 && cell(x, t + 1 + h, z) !== 0) h++;
    return h;
  };
  let crestLo = 99; let crestHi = 0; let footLo = 99; let riseLo = 99; let bare = 0;
  for (let x = 0; x < W; x++) {
    crestLo = Math.min(crestLo, duneH(x, 146));
    crestHi = Math.max(crestHi, duneH(x, 146));
    footLo = Math.min(footLo, duneH(x, 144));
    riseLo = Math.min(riseLo, duneH(x, 145) - duneH(x, 144));
    if (x < 32 || x > 156) continue; /* bare 只采样南带自件领土(邻带穿越件见下) */
    let clean = true;
    for (let z = 139; z <= 143; z++) if (cell(x, top(x, z) + 1, z) !== 0) clean = false;
    if (clean) bare++;
  }
  assert.ok(crestLo >= 4 && crestHi <= 10, '脊顶高度落在 4..10(实测 ' + crestLo + '..' + crestHi + ')');
  assert.ok(crestHi - crestLo >= 3, '脊线沿 x 起伏(实测 ' + crestLo + '..' + crestHi + ', 丘非墙)');
  assert.ok(footLo >= 2, '迎风坡脚全 x 级差 ≥2(实测 min ' + footLo + ', 跳跃翻不过)');
  assert.ok(riseLo >= 2, '陡升段全 x 级差 ≥2(实测 min ' + riseLo + ', 垫脚石也止步)');
  assert.strictEqual(bare, 125, 'apron z139..143 南带自件不落(实测 ' + bare + '/125 列;' +
      ' 采样 x32..156: x19..31 西带兰花 ramp 与 x157 东栅栏是邻带走查件穿越不在此口径;' +
      ' 坡脚→陡升恒 2 级差保证其垫脚也止步)');
  let crestRock = 0;
  for (let x = 0; x < W; x++) {
    const t = top(x, 146);
    for (let y = t + 1; y <= t + 11; y++) {
      if (cell(x, y, 146) === api.B_SANDSTONE) {
        crestRock++;
        break;
      }
    }
  }
  assert.strictEqual(crestRock, 12, '脊顶砂岩零星露头恰 12 列(p>0.93 首跑观测钉死, 非柱芯节奏)');
  assert.strictEqual(cell(72, top(72, 138), 138), 1, '花田豁免圈 b10 保草');
  assert.strictEqual(cell(60, top(60, 138), 138), 8, '豁免圈外同行沙化');
  /* 南绿洲: b26..27(z154..155) 水面+沙底 */
  assert.strictEqual(cell(20, top(20, 154), 154), api.B_WATER, '绿洲水面');
  assert.strictEqual(cell(20, top(20, 154) - 1, 154), 8, '绿洲沙底');
  /* 南带植被过渡(走查反馈修订 2): 入口(b0..b3)草丛花密 → 带内沙斑渐稀 →
     远端沙海洼地零星——消长发生在带内; 低矮耐旱树=沙面矮干(5)+扁小冠(7),
     干顶叶下相邻且总高 ≤4(与 home 高树剖面区分, 探测锚: 沙面上 5 上叠 7) */
  const tuftRows = (z1, z2) => {
    let n = 0;
    for (let z = z1; z <= z2; z++) {
      for (let x = 0; x < W; x++) if (cell(x, top(x, z) + 1, z) === api.B_GRASS_TUFT) n++;
    }
    return n;
  };
  const entryTuft = tuftRows(128, 131); const midTuft = tuftRows(132, 138); const farTuft = tuftRows(148, 159);
  assert.ok(entryTuft > midTuft, '入口草丛密于带内(实测 ' + entryTuft + '>' + midTuft + ', 植被过渡)');
  assert.ok(midTuft >= 30, '带内沙斑零星草丛成规模(实测 ' + midTuft + ')');
  assert.strictEqual(farTuft, 5, '远端沙海洼地零星草丛恰 5 丛(洼地守卫; 计数钉死)');
  let scrub = 0;
  for (let z = 132; z <= 157; z++) {
    for (let x = 0; x < W; x++) {
      if (cell(x, top(x, z), z) !== 8) continue; /* 只数沙面上的(home 高树草面排除) */
      for (let y = top(x, z) + 1; y <= top(x, z) + 6; y++) {
        if (cell(x, y, z) === 5 && cell(x, y + 1, z) === 7) {
          scrub++;
          break;
        }
      }
    }
  }
  assert.strictEqual(scrub, 8, '低矮耐旱树恰 8 棵(矮干+扁小冠; 首跑观测钉死整段规模)');
  /* 西带: 迷雾深水带 x13..18(泥底) + 苔石冒头点睛 + 高脚木屋(远景件) */
  for (const [x, z] of [[13, 30], [15, 80], [18, 110]]) {
    assert.strictEqual(cell(x, top(x, z), z), api.B_WATER, '西深水带 (' + x + ',' + z + ')');
    assert.strictEqual(cell(x, top(x, z) - 1, z), 2, '西水洼泥底 (' + x + ',' + z + ')');
  }
  assert.strictEqual(cell(15, top(15, 48) + 1, 48), 14, '深水带苔石冒头 (15,48)');
  assert.strictEqual(cell(16, top(16, 104) + 1, 104), 14, '深水带苔石冒头 (16,104)');
  assert.strictEqual(cell(2, Core.ADV_GROUND + 4, 24), 6, '高脚木屋地板 y28');
  assert.strictEqual(cell(0, Core.ADV_GROUND + 8, 23), api.B_TORCH, '木屋暖窗火把(顶沿, 脚下实心)');
  /* 东带: 主径石板 + 镇门楼(v2 野心版 spec §3 件 G: 石砌城楼式——门洞 3 格高
     净空 z74/75 yb+1..+3 禁填=穿行契约, 侧柱 5 高石砖嵌壁灯, 横梁上悬门额
     牌 ×2(镇徽=钟塔图案), 柱头石英收边, 檐口/屋面/屋脊三级出挑=「有屋顶」的
     建筑语言) + 木栅栏 x157(桩 z%3==0 两高原木,
     缝格 1 高横杆——缝口留空是设计本体; 门口开间 z74~75 让位, 桩让至两侧
     邻格 z73/76=T-SEAM-02) + 前街 x158~159(v2 件 F: 钟塔+房×4 门脸化+迎宾灯柱) + 门前石板
     x158~159×z74/75(件 D 材质升级: 表面土面改石砖 13, 路穿门铺到塔脚)。
     野树候选确定性穿杆(树干无条件覆写、树叶只落空气格): 首跑观测全数在场,
     计数钉死整段规模(候选若变, 这里最先报警) */
  assert.strictEqual(cell(154, top(154, 74), 74), 13, '东主径石板(石板引道段, 与门前石板同语言; 走查修正 G1a)');
  const yb = top(156, 74);
  /* 门楼侧柱 5 高(z73/76 yb+1..+5 石砖), 壁灯 yb+3 嵌柱替换该格(昼夜迎宾) */
  assert.strictEqual(cell(156, yb + 1, 73), 13, '门楼侧柱下格(z73 石砖, 体量感来源)');
  assert.strictEqual(cell(156, yb + 1, 76), 13, '门楼侧柱下格(z76)');
  assert.strictEqual(cell(156, yb + 5, 73), 13, '门楼侧柱顶格(z73, 5 高收于柱头下)');
  assert.strictEqual(cell(156, yb + 5, 76), 13, '门楼侧柱顶格(z76)');
  assert.strictEqual(cell(156, yb + 3, 73), 19, '门楼壁灯(z73 嵌柱, 灯块 light 15 两面透光)');
  assert.strictEqual(cell(156, yb + 3, 76), 19, '门楼壁灯(z76)');
  /* 门洞横梁(净空上缘)+门额牌面(镇徽双徽对称) */
  assert.strictEqual(cell(156, yb + 4, 74), 13, '门洞横梁(z74 石砖, 净空上缘)');
  assert.strictEqual(cell(156, yb + 4, 75), 13, '门洞横梁(z75)');
  assert.strictEqual(cell(156, yb + 5, 74), 80, '门额牌面(z74 门额牌块=镇徽钟塔图)');
  assert.strictEqual(cell(156, yb + 5, 75), 80, '门额牌面(z75, 双徽各贴同图)');
  /* 门洞净空 3 格(z74/75 yb+1..+3 空气=穿行契约, v1 净空 2 格升 3 格) */
  for (const z of [74, 75]) {
    for (let dy = 1; dy <= 3; dy++) {
      assert.strictEqual(cell(156, yb + dy, z), 0, '门洞净空(z' + z + ' yb+' + dy + ' 禁填)');
    }
  }
  /* 柱头+檐口+屋面+屋脊: 白檐一线 6 格出挑, 陶瓦两级阶梯收分(脊不出 z72/77) */
  assert.strictEqual(cell(156, yb + 6, 73), 17, '柱头(z73 石英收边提亮)');
  assert.strictEqual(cell(156, yb + 6, 76), 17, '柱头(z76)');
  assert.strictEqual(cell(156, yb + 6, 74), 0, '门额上方让空(z74, 牌与檐之间的门额带)');
  for (let z = 72; z <= 77; z++) {
    assert.strictEqual(cell(156, yb + 7, z), 17, '檐口一线(z' + z + ' 石英, 宽出墙身一圈)');
  }
  for (let z = 72; z <= 77; z++) {
    assert.strictEqual(cell(156, yb + 8, z), 79, '屋面瓦檐一级(z' + z + ' 陶橙瓦)');
  }
  for (let z = 73; z <= 76; z++) {
    assert.strictEqual(cell(156, yb + 9, z), 79, '屋脊收分二级(z' + z + ' 陶橙瓦)');
  }
  assert.strictEqual(cell(156, yb + 9, 72), 0, '屋脊收分(z72 不出脊=阶梯坡顶轮廓)');
  assert.strictEqual(cell(156, yb + 9, 77), 0, '屋脊收分(z77 不出脊)');
  /* 镇界分段计数(v2 spec §4.1 件 W): 中段 z66..90 石砖矮墙(开间 z74/75 净空+
     门框柱 z73/76 换装), 远段 z≤65 ∪ z≥91 木栅栏现状全维持——桩 z%3 两高+
     缝格横杆 1 高原式(四角楔全落远段=楔载体零触碰)。候选若变, 这里最先报警 */
  let posts = 0; let rails = 0;
  for (let z = 0; z < D; z++) {
    if (z >= 66 && z <= 90) continue; /* 中段矮墙分段: 墙件/门框柱专测另钉 */
    const y = top(157, z) + 1;
    if (z % 3 === 0) {
      if (cell(157, y, z) === 5 && cell(157, y + 1, z) === 5) posts++;
    } else {
      if (cell(157, y, z) === 6) rails++;
    }
  }
  assert.strictEqual(posts, 45,
      '远段常规桩全数在场(z0..65 计 22 + z91..159 计 23; 实测 ' + posts + ')');
  assert.strictEqual(rails, 90,
      '远段横杆全数在场(z0..65 计 44 + z91..159 计 46; 实测 ' + rails + ')');
  const tt = top(158, 74); /* 钟塔锚 yb(z74 列表面); v2 §4.2 件 F 前街重排 */
  /* 陶橙瓦块行(S1): 纯色 #D97A4A 零贴图; 无 hard(U2 已裁=声明式不可破坏)零 drop */
  assert.ok(api.BLOCKS[79], '块 id79 陶橙瓦应注册(S1 主案必需, id78 后顺号)');
  assert.strictEqual(api.BLOCKS[79].name, '陶橙瓦', '陶橙瓦行名');
  assert.deepStrictEqual(Array.from(api.BLOCKS[79].all), [0.851, 0.478, 0.290],
      '陶橙瓦纯色 #D97A4A(镇色板 屋顶-陶橙; Array.from 摊平防跨域假红, conventions §7.1)');
  assert.ok(!('hard' in api.BLOCKS[79]) && !('drop' in api.BLOCKS[79]),
      '陶橙瓦无 hard 无 drop(粉羊毛 id78 先例同构, 零物品注册面)');
  /* 钟塔: 石砖塔身 8 高(footprint 2×3)+西面龛门火把+石英钟面竖排+白檐檐灯+
     陶橙阶梯瓦顶, 总高 yb+11 全场最高(塔最高原则) */
  assert.strictEqual(cell(158, tt + 1, 73), 13, '钟塔塔身石砖(yb+1, z73..75 加宽正面)');
  assert.strictEqual(cell(159, tt + 1, 74), 13, '钟塔塔身石砖(龛后壁 x159)');
  assert.strictEqual(cell(158, tt + 8, 73), 13, '钟塔塔身顶格 yb+8(檐下一级)');
  assert.strictEqual(cell(158, tt + 1, 74), api.B_TORCH, '塔门龛灯(西面龛内火把, 贴 x159 后壁)');
  assert.strictEqual(cell(158, tt + 2, 74), 0, '塔门龛净空 yb+2(空气龛=有门的塔)');
  assert.strictEqual(cell(158, tt + 6, 74), 17, '钟面石英下格(yb+6..+7 竖排, 西面)');
  assert.strictEqual(cell(158, tt + 7, 74), 17, '钟面石英上格');
  assert.strictEqual(cell(158, tt + 9, 73), 17, '塔檐石英(z73, 白檐与门楼檐口同语言)');
  assert.strictEqual(cell(159, tt + 9, 76), 17, '塔檐石英远角(z76 出挑, 檐 10 格在场)');
  assert.strictEqual(cell(158, tt + 9, 74), 19, '塔檐灯(檐心灯块, 夜间灯火链成员)');
  assert.strictEqual(cell(158, tt + 10, 74), 79, '瓦顶一级 yb+10(陶橙, z73..75 全宽)');
  assert.strictEqual(cell(158, tt + 11, 74), 79, '瓦顶二级=塔尖 yb+11(阶梯收分, 全场最高)');
  assert.strictEqual(cell(159, tt + 11, 74), 79, '瓦顶二级 x159 列');
  assert.strictEqual(cell(158, tt + 12, 74), 0, '塔尖上方净空(总高恰 yb+11, 塔最高原则)');
  /* 房×4 门脸化: 木墙+西面门(6)窗(18)+陶橙平瓦盖+窗灯落瓦顶上(4 屋窗灯全亮,
     v1「首屋留白凑 3+1」退役); 细部抽 z56 屋(h5)钉, 窗灯 4 屋全数钉 */
  assert.strictEqual(cell(158, top(158, 24) + 1, 24), 6, '首屋门木板(v1 剪影石墙 id3 退役)');
  const hTop = top(158, 56);
  assert.strictEqual(cell(158, hTop + 1, 56), 6, '房门木板(西面 yb+1)');
  assert.strictEqual(cell(158, hTop + 2, 56), 18, '房窗玻璃(西面 yb+2)');
  assert.strictEqual(cell(158, hTop + 4, 56), 5, '房墙木头(窗上净墙, 暖木墙)');
  assert.strictEqual(cell(159, hTop + 5, 56), 5, '房墙顶格 x159(后墙满高)');
  assert.strictEqual(cell(158, hTop + 6, 56), 79, '房瓦顶(平瓦盖 top+h+1)');
  for (const [hz, hh] of [[24, 3], [56, 5], [88, 4], [120, 3]]) {
    assert.strictEqual(cell(158, top(158, hz) + hh + 2, hz), api.B_TORCH,
        '窗灯火把落瓦顶上(z' + hz + ', 4 屋窗灯全亮)');
  }
  assert.strictEqual(countId(79, (x) => x >= 158 && x <= 159), 24,
      '陶橙瓦前街带恰 24 格(塔 8=瓦顶 6+脊 2; 房×4 各 4=2×2 平瓦盖)');
  /* 门前石板(件 D 材质升级): 表面 id2→13 石砖, 几何零改动, 石板直铺塔脚 */
  assert.strictEqual(cell(158, tt, 74), 13, '门前石板(x158/z74 表面, 土面改石砖)');
  assert.strictEqual(cell(159, top(159, 75), 75), 13, '门前石板(x159/z75, 铺到塔脚)');
  assert.strictEqual(cell(159, top(159, 74), 74), 13, '门前石板(x159/z74, 2×2 全幅)');
  assert.strictEqual(cell(158, top(158, 75), 75), 13, '门前石板(x158/z75, 2×2 全幅)');
  /* 迎宾灯柱×2(跨门槛两侧 z72/77): 石英柱身两高+灯块顶=「镇给你点灯」 */
  for (const wz of [72, 77]) {
    const wt = top(158, wz);
    assert.strictEqual(cell(158, wt + 1, wz), 17, '迎宾灯柱身下(z' + wz + ', 石英)');
    assert.strictEqual(cell(158, wt + 2, wz), 17, '迎宾灯柱身上(z' + wz + ')');
    assert.strictEqual(cell(158, wt + 3, wz), 19, '迎宾灯顶灯块(z' + wz + ', light15 恒亮)');
  }
  /* 中段矮墙抽样 z68/80/88: 13 石砖 yb+1..+2 两格(U1 已裁 2 格高) */
  for (const z of [68, 80, 88]) {
    const y = top(157, z) + 1;
    assert.strictEqual(cell(157, y, z), 13, '中段矮墙下格石砖(z' + z + ')');
    assert.strictEqual(cell(157, y + 1, z), 13, '中段矮墙上格石砖(z' + z + ', U1 已裁 2 格高)');
  }
  /* 墙头花 5 丛(z68/72/78/82/86 落 yb+3, 黄 61/白 62 盐 8404 交替)+端帽 2(z66/z90 石英) */
  let wallFlowers = 0;
  for (let z = 66; z <= 90; z++) {
    const id = cell(157, top(157, z) + 3, z);
    if (id === api.B_FLOWER_Y || id === api.B_FLOWER_W) wallFlowers++;
  }
  assert.strictEqual(wallFlowers, 5, '中段墙头花恰 5 丛(全落 yb+3 层, 黄白二色)');
  for (const z of [68, 72, 78, 82, 86]) {
    const id = cell(157, top(157, z) + 3, z);
    assert.ok(id === api.B_FLOWER_Y || id === api.B_FLOWER_W,
        '墙头花丛位 z' + z + ' 在场(yb+3, 黄/白)');
  }
  assert.strictEqual(cell(157, top(157, 66) + 3, 66), 17, '矮墙端头柱帽石英(z66, yb+3)');
  assert.strictEqual(cell(157, top(157, 90) + 3, 90), 17, '矮墙端头柱帽石英(z90, yb+3)');
  /* 门框柱 z73/76 换装: 13 石砖两高 + 17 石英柱头 yb+3(原两高原木桩退役, spec §4.1) */
  for (const z of [73, 76]) {
    const y = top(157, z) + 1;
    assert.strictEqual(cell(157, y, z), 13, '门框柱石砖下格(z' + z + ')');
    assert.strictEqual(cell(157, y + 1, z), 13, '门框柱石砖上格(z' + z + ')');
    assert.strictEqual(cell(157, y + 2, z), 17, '门框柱石英柱头(z' + z + ', yb+3)');
  }

  /* 清场重建: 带改写+植被覆写全链逐字节复现(SceneKit.rand 确定性, 零 Math.random) */
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  assert.deepStrictEqual(snapshot(), a, '两次建场 worldCells 逐块一致(含边界带)');
});

test('东带引道花径+灯柱(F4, v2 spec §5): 主径延长至花田东缘 + 花带 8 丛对角交错 + 灯柱 3 对', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  const top = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  /* 主径石板引道(走查修正 G1a, 2026-11-16): x148..156 × z74/75 表面 dirt→
     13 石砖——「草土(x128~147)→石板引道(x148~156)→石砌门楼(x156)→石板
     前街(x158~159)」材质递进接通连续石面; 西界 x147 仍是草面=石板段不噬
     花田区(x144~146)的边界见证(v2 §5 件 P+走查修正附录) */
  for (const z of [74, 75]) {
    for (let x = 148; x <= 156; x++) {
      assert.strictEqual(cell(x, top(x, z), z), 13, '主径连续段石板(' + x + ',' + z + ')');
    }
    assert.strictEqual(cell(147, top(147, z), z), 1, '主径西界草面(z' + z + ' 行, 与花田区零重叠)');
  }
  /* 花带 8 丛: 北列 z73 x148/150/152/154 + 南列 z76 x149/151/153/155(对角交错);
     花色黄 61/白 62 由显式盐 8404 决定(确定性; 逐丛色彩不在此断言, 两次建场
     一致已由上一测覆盖); 脚下按「实感地面」口径断言——N1: 南列 z76 两丛
     (x149/151) 落 v1 土斑 patch(x148..151×z76..79)面上, 写「脚下草皮」会假红 */
  const petals = [[148, 73], [150, 73], [152, 73], [154, 73],
    [149, 76], [151, 76], [153, 76], [155, 76]];
  for (const [fx, fz] of petals) {
    const fid = cell(fx, top(fx, fz) + 1, fz);
    assert.ok(fid === api.B_FLOWER_Y || fid === api.B_FLOWER_W,
        '花带丛位(' + fx + ',' + fz + ')黄/白花在表面上(advEdgeDecorate 判据口径)');
    const sid = cell(fx, top(fx, fz), fz);
    assert.ok(sid !== 0 && sid !== api.B_WATER,
        '花带脚下实感地面(' + fx + ',' + fz + ' 实测 id ' + sid + ', N1 口径不写草皮)');
  }
  let bandPetals = 0;
  for (let x = 147; x <= 156; x++) {
    for (const z of [72, 73, 74, 75, 76, 77]) {
      const id = cell(x, top(x, z) + 1, z);
      if (id === api.B_FLOWER_Y || id === api.B_FLOWER_W) bandPetals++;
    }
  }
  assert.strictEqual(bandPetals, 8, '引道窗(x147..156 × z72..77)花带恰 8 丛(花田区不在窗内, 无散布混入)');
  /* 引道灯柱 3 对: (148,72)/(148,77)·(151,72)/(151,77)·(154,72)/(154,77),
     17 石英柱身 yb+1..+2 + 19 灯块柱顶 yb+3(light 15 恒亮); yb 同源锚=本地
     表面(柱基落 v1 土斑 patch 的 (148,77)/(151,77) 与草面柱同式, 票外发现
     已登记: spec「柱基草面」措辞对该两柱不成立); 与花带丛位(z73/76)错行零重叠 */
  const lampPosts = [[148, 72], [148, 77], [151, 72], [151, 77], [154, 72], [154, 77]];
  for (const [px, pz] of lampPosts) {
    const yb = top(px, pz);
    assert.strictEqual(cell(px, yb + 1, pz), 17, '灯柱柱身下格石英(' + px + ',' + pz + ')');
    assert.strictEqual(cell(px, yb + 2, pz), 17, '灯柱柱身上格石英(' + px + ',' + pz + ')');
    assert.strictEqual(cell(px, yb + 3, pz), 19, '灯柱顶灯块(' + px + ',' + pz + ')');
  }
});

test('东带门墩门槛石化(G1b, 走查修正附录 2026-11-16): (154,74)/(154,75) 垫墩 dirt 改 13 石砖仅换材质, 垫高格几何零改动', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  const top = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  /* 材质面(观感票本体): 回程门槛石读法——石板路上一块 dirt 是「土包/堵路」,
     石砖门墩在石板路上是「门槛石」(回家跨过门槛, 定稿 G1b)。仅换材质:
     垫高格 y=top+1 与顶面高度零改动, 回程锚 (154.5,75) 落点 y24 压平功能
     行为面锁定在 adventure-mode.test.js T-SEAM-03 建场探针(y24 实垫+y25/26
     净空, 材质无关), 此处不重复锁, 只以「上方净空」作几何零改动的本地见证 */
  for (const z of [74, 75]) {
    assert.strictEqual(cell(154, top(154, z) + 1, z), 13,
        '门墩门槛石(z' + z + ' 列垫高格, 材质 13 石砖)');
    assert.strictEqual(cell(154, top(154, z) + 2, z), 0,
        '门墩上方净空(z' + z + ' 列, 垫高格几何零改动见证)');
  }
});

test('北带走查修订(2026-11-06): 巍峨高山脊剖面 + 落雪寒带杉 + 植物过渡', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  const top = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  const isRock = (id) => id === 3 || id === api.B_SNOW || id === api.B_ICE;
  /* 山脊剖面(南→北, 采样列避洞口小丘 x59~65): 起步 1~2 格缓阶(看得见脚点=
     「爬的欲望」)→ 随即 ≥3 格级差陡壁(本游戏跳跃约 1 格, 翻不过, 屏障语义
     不变); 峰高 ≥12(巍峨, 替换 3~4 高矮丘); 峰顶雪盖 + 雪下石身/冻壁 */
  for (const x of [6, 34, 70, 118, 138]) {
    const prof = [];
    for (let z = 23; z >= 1; z--) {
      const t = top(x, z);
      let h = 0;
      /* 自地表向上「连续」石/雪才算山体: 山体是实心柱; 落雪杉的冠雪/远景冰崖
         下方是干叶或空气, 连续性断开, 天然不计入 */
      while (h < 22 && isRock(cell(x, t + 1 + h, z))) h++;
      prof.push(h);
    }
    const peak = Math.max(...prof);
    assert.ok(peak >= 12, '山体巍峨(x=' + x + ' 峰高 ' + peak + ' ≥12, 非矮丘)');
    const solid = prof.filter((h) => h > 0);
    assert.ok(solid.length >= 3 && solid[0] <= 2,
        '南麓起步缓阶可望(x=' + x + ' 首阶 ' + solid[0] + ' ≤2)');
    let wall = 0;
    for (let i = 1; i < prof.length; i++) wall = Math.max(wall, prof[i - 1] - prof[i]);
    assert.ok(wall >= 3, '山势陡壁级差(x=' + x + ' 最大级差 ' + wall + ' ≥3, 跳跃 1 格翻不过)');
    const pz = 23 - prof.indexOf(peak);
    const pt = top(x, pz);
    assert.strictEqual(cell(x, pt + peak, pz), api.B_SNOW, '峰顶雪盖(x=' + x + ')');
    assert.ok(isRock(cell(x, pt + Math.max(1, peak - 3), pz)), '雪下石身/冻壁(x=' + x + ')');
  }
  /* 落雪寒带杉: 原木干→叶冠→冠顶帽覆雪叶的三连剖面(5→7→B_SNOWY_LEAVES)逐列清点——
     山根孤杉+坡麓云杉(命中山体足迹的落位由守卫跳过)+远景3+远排5, 落雪率
     全数(绿杉绝迹); 下限留跳过余量, 规模由三连剖面口径钉住
     (T12: 冠顶帽原盖 B_SNOW 无级联性质树倒残留, 换覆雪树叶 74) */
  let snowySpruce = 0;
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < 24; z++) {
      for (let y = 21; y <= 44; y++) {
        if (cell(x, y, z) === 5 && cell(x, y + 1, z) === 7 && cell(x, y + 2, z) === api.B_SNOWY_LEAVES) {
          snowySpruce++;
          break;
        }
      }
    }
  }
  assert.ok(snowySpruce >= 20, '落雪寒带杉成林(实测 ' + snowySpruce + '/≥20 株, 绿杉绝迹)');
  /* 植物过渡: 草丛(home 植物, 「脚下草皮」判据)入口段密→山前带稀——消长发生在
     带内; 山前坡地寒带件(雪堆/裸石/坡裙)成规模接管 */
  const tuftRows = (z1, z2) => {
    let n = 0;
    for (let z = z1; z <= z2; z++) {
      for (let x = 0; x < W; x++) if (cell(x, top(x, z) + 1, z) === api.B_GRASS_TUFT) n++;
    }
    return n;
  };
  const entryTuft = tuftRows(20, 23); const midTuft = tuftRows(16, 19);
  assert.ok(entryTuft > midTuft, '入口草丛密于山前带(实测 ' + entryTuft + '>' + midTuft + ', 植物过渡)');
  assert.ok(entryTuft >= 6, '入口段草丛仍成规模(实测 ' + entryTuft + ')');
  let coldDress = 0;
  for (let z = 15; z <= 21; z++) {
    for (let x = 0; x < W; x++) {
      const id = cell(x, top(x, z) + 1, z);
      if (id === api.B_SNOW || id === 3) coldDress++;
    }
  }
  assert.ok(coldDress >= 12, '山前坡地寒带件成规模(实测 ' + coldDress + ', 雪堆/裸石/坡裙)');
});

/* ============ 北带覆雪级联(T12, G2 实机走查用户反馈): 树倒冠雪随冠消散 ============ */

test('北带覆雪级联(T12): 砍落雪杉树干→干柱+树冠+覆雪冠盖全部清零(无悬浮残雪)', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  /* 找树: 三连剖面口径(5→7→B_SNOWY_LEAVES, 与上测同式); 取邻树 4 格外的独株
     ——邻树冠缘正交位互进扫描盒会让「残雪清零」混入他树格, 独株口径排除 */
  const trunks = [];
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < 24; z++) {
      for (let y = 21; y <= 44; y++) {
        if (cell(x, y, z) === 5 && cell(x, y + 1, z) === 7 && cell(x, y + 2, z) === api.B_SNOWY_LEAVES) {
          trunks.push({x, y, z});
          break;
        }
      }
    }
  }
  assert.ok(trunks.length >= 20, '落雪杉成林可测(实测 ' + trunks.length + ' 株)');
  const isolated = trunks.filter((t) => !trunks.some((o) => o !== t &&
      Math.abs(o.x - t.x) <= 4 && Math.abs(o.z - t.z) <= 4) &&
      t.x >= 3 && t.x <= 156); /* 盒扫描留边界余量: dx±2 不越界(越界读回卷数据误红) */
  assert.ok(isolated.length > 0, '存在无邻树干扰的独株(带内 ~28 株, 散布稀疏必有)');
  const tree = isolated[0];
  /* 建场几何钉死(与 advEdgeNorthSpruce 冠盖三处一一对应): 顶帽(crown+1)+冠顶/
     冠肩两层正交位 = 覆雪冠盖; 冠顶中心叶 = 树叶(角叶留绿口径) */
  const snowyCells = [{x: tree.x, y: tree.y + 2, z: tree.z}];
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    snowyCells.push({x: tree.x + dx, y: tree.y, z: tree.z + dz});
    snowyCells.push({x: tree.x + dx, y: tree.y + 1, z: tree.z + dz});
  }
  for (const g of snowyCells) {
    assert.strictEqual(cell(g.x, g.y, g.z), api.B_SNOWY_LEAVES,
        '建场覆雪冠盖在场 (' + g.x + ',' + g.y + ',' + g.z + ')');
  }
  assert.strictEqual(cell(tree.x, tree.y + 1, tree.z), 7, '冠顶中心叶仍是树叶(只覆正交位与顶帽)');
  let baseY = tree.y;
  while (cell(tree.x, baseY - 1, tree.z) === 5) baseY--;
  const trunkLen = tree.y - baseY + 1;
  assert.ok(trunkLen >= 4, '干柱成规模(实测 ' + trunkLen + ' 节)');
  /* 破坏链直调(镜像 world.js editBlock 装配: 触发格清 0 + cascadeRemove,
     place-kit.test 同惯例; 砍任何一节=整树倒, 就砍三连剖面命中的干顶节) */
  const removed = vm.runInContext(
      'CascadeCore.cascadeRemove(getBlock, setBlockRaw, ' + tree.x + ', ' + tree.y + ', ' +
      tree.z + ', 5, CascadeCore.mkPolicy(BLOCKS))', eng);
  /* 本票核心断言: 干柱 + 树冠包围盒(dx/dz ±2, 冠底 y-4~冠上 y+3)无任何残叶残雪
     ——旧 bug 是冠盖 B_SNOW 无级联性质悬空残留; 覆雪树叶 need 同口径随冠清零 */
  for (let y = baseY; y <= tree.y; y++) {
    assert.strictEqual(cell(tree.x, y, tree.z), 0, '干柱清零 y=' + y);
  }
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      for (let y = tree.y - 4; y <= tree.y + 3; y++) {
        const id = cell(tree.x + dx, y, tree.z + dz);
        assert.ok(id !== 7 && id !== api.B_SNOWY_LEAVES,
            '无悬浮残叶残雪 (' + (tree.x + dx) + ',' + y + ',' + (tree.z + dz) + ') 实测 id=' + id);
      }
    }
  }
  /* 雪根座不被连带(非 fell 非 need): 只清树体不啃地表雪 */
  assert.strictEqual(cell(tree.x, baseY - 1, tree.z), api.B_SNOW, '雪根座保留(级联口径不越界)');
  /* 清单完备: removed 覆盖干柱+树冠+覆雪冠盖(数量级守门, 消费方掉落/任务按清单走) */
  assert.ok(removed.length >= trunkLen + snowyCells.length,
      '级联清单覆盖全树(实测 ' + removed.length + ' ≥ 干' + trunkLen + '+覆雪' + snowyCells.length + ')');
});

test('西带走查修订(2026-11-06): 黑巢副本迁驻沼泽门——落位避让/涌出锚随迁/带改写不噬副本件', () => {
  const den = Core.ADV_NESTS[3];
  /* 落位: 丘体 r5 全在西带且裙边离深水带(k13~18=x13..18)两格外; 压平圈 r9
     避开北带改写区(z<24)与南带; 避铁坑压平圈(24,44 r13)不叠盘; 高脚木屋
     (x0~4,z22~26)在西带极北, 与丘体相距远大于圈距(x 向 ≥17) */
  assert.ok(den.x - 5 >= 19 && den.x + 5 <= 31,
      '丘体 r5 全在西带内(x>18 不咬深水带, x<=31 不出带): ' + den.x);
  assert.ok(den.z - 9 >= 24 && den.z + 9 <= 119,
      '压平圈 r9 避开北/南带改写区: z=' + den.z);
  assert.ok(Math.hypot(den.x - 24, den.z - 44) > 22, '避铁坑压平圈(24,44): 两盘不叠');
  /* 洞口涌出锚=巢行派生(单一权威): 副本搬家锚自动跟走, 不存在第二份坐标 */
  assert.strictEqual(Core.ADV_DEN_NEST_DOOR.x, den.x + 0.5, '涌出锚 x=巢心+0.5(派生自表)');
  assert.strictEqual(Core.ADV_DEN_NEST_DOOR.z, den.z + 7.5, '涌出锚 z=巢心+7.5(敞廊南缘外 2 格)');
  Core.advBuildWorld();
  /* 带改写不噬副本件: 建场序=巢丘先、带改写后, 而带改写只换「草皮顶块」——
     门楣(地表位 y24)是发光岩、敞廊口是净空、台阶顶是石, 天然不在改写靶上;
     水洼/兰花带 r9 守卫, 洞口前坪不被淹不长花 */
  assert.strictEqual(cell(den.x, 24, den.z + 3), api.B_GLOWSTONE, '巢穴之门门楣(地表位)在场');
  assert.strictEqual(cell(den.x - 1, 21, den.z + 3), api.B_OBSIDIAN, '巢穴之门黑曜石门槛在场');
  assert.strictEqual(cell(den.x, 23, den.z + 7), 3, '南口台阶顶块(涌出点列)在场');
  assert.strictEqual(cell(den.x - 1, 24, den.z + 5), 0, '敞廊口净空(带改写不回填)');
  let apronWater = 0;
  for (let dz = 6; dz <= 9; dz++) {
    for (const dx of [-1, 0]) {
      if (cell(den.x + dx, 24, den.z + dz) === api.B_WATER) apronWater++;
    }
  }
  assert.strictEqual(apronWater, 0, '洞口前坪 z+6..z+9 双列全程无水洼(r9 守卫)');
  let apronOrchid = 0;
  for (let dx = -9; dx <= 9; dx++) {
    for (let dz = -9; dz <= 9; dz++) {
      if (dx * dx + dz * dz > 81) continue;
      if (cell(den.x + dx, 25, den.z + dz) === api.B_ORCHID) apronOrchid++;
    }
  }
  assert.strictEqual(apronOrchid, 0, '黑巢 r9 圈内无兰花(装饰守卫跟迁)');
  /* 带内地表换装照常吃前坪草皮(泥面整合=「黑巢蹲在沼泽里」): 涌出走廊钉泥,
     入口剖面列不被草丛/水洼顶高(与 adventure-den stands 断言同口径) */
  const stands = (x, dz) => {
    for (let y = H - 1; y >= 0; y--) {
      if (cell(x, y, den.z + dz) !== 0) return y + 1;
    }
    return 0;
  };
  assert.deepStrictEqual([stands(den.x - 1, 5), stands(den.x - 1, 6), stands(den.x - 1, 7), stands(den.x - 1, 8)],
      [23, 23, 24, 25], '西面黑巢南口剖面 1 格级(洞口步/回填/回填/泥坪)');
  assert.deepStrictEqual([stands(den.x, 5), stands(den.x, 6), stands(den.x, 7), stands(den.x, 8)],
      [23, 23, 24, 25], '涌出点列剖面 1 格级(走廊钉泥, 草丛不上门脸)');
  for (const dz of [8, 9]) {
    assert.strictEqual(cell(den.x, 24, den.z + dz), 2, '涌出走廊钉泥 (' + den.x + ',' + (den.z + dz) + ')');
  }
});

test('西带植被过渡(走查修订 2026-11-06): 入口草皮份额东→西递减 + 兰花入口 ramp 西向渐密', () => {
  Core.advBuildWorld();
  const top = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  /* home 植物消长: 草丛只长草皮(advScatterTufts 判据), 而带内草皮份额按 patch
     递减(①75% → ②25% → ③全泥)——草丛密度随草皮份额自然衰减, 消长在带内完成 */
  const grassRate = (x1, x2) => {
    let g = 0; let n = 0;
    for (let x = x1; x <= x2; x++) {
      for (let z = 0; z < D; z++) {
        n++;
        if (cell(x, top(x, z), z) === 1) g++;
      }
    }
    return g / n;
  };
  const rIn = grassRate(28, 31); const rMid = grassRate(24, 27); const rDeep = grassRate(19, 23);
  assert.ok(rIn > rMid && rMid > rDeep,
      '草皮份额入口→带内递减(home 草丛随之渐稀): ' +
      [rIn, rMid, rDeep].map((v) => v.toFixed(2)).join(' > '));
  assert.strictEqual(rDeep, 0, '全泥段无草皮(home 植物清零)');
  /* 沼泽植物渐密: 兰花入口 ramp(①段 0.3% → ②段 0.5% → ③段 0.8%)西向递增 */
  const orchids = (x1, x2) => {
    let c = 0;
    for (let x = x1; x <= x2; x++) {
      for (let z = 0; z < D; z++) {
        if (cell(x, top(x, z) + 1, z) === api.B_ORCHID) c++;
      }
    }
    return c;
  };
  const oIn = orchids(28, 31); const oMid = orchids(24, 27); const oDeep = orchids(19, 23);
  assert.ok(oIn <= oMid && oMid <= oDeep,
      '入口兰花西向渐密(实测 ' + oIn + '/' + oMid + '/' + oDeep + ')');
  assert.ok(oDeep >= 3, '③段兰花 ramp 在场(实测 ' + oDeep + ')');
  /* 水洼同节奏渐密: ②段(x24..27)密度低于③段(x19..23)——同为 0.0125 档的
     ③段保持原观感, ②段降档 0.008(入口水洼稀) */
  const pools = (x1, x2) => {
    let c = 0;
    for (let x = x1; x <= x2; x++) {
      for (let z = 0; z < D; z++) {
        if (cell(x, top(x, z), z) === api.B_WATER) c++;
      }
    }
    return c;
  };
  const pIn = pools(24, 27); const pDeep = pools(19, 23);
  assert.ok(pIn > 0 && pDeep > 0 && pIn < pDeep,
      '水洼入口段稀于带内段(实测 ' + pIn + ' vs ' + pDeep + ')');
});

test('四角交接(第 5 员工 2026-11-06): NW 冻沼渐变/NE 融雪楔/SW 沙洲入沼/SE 栈桩+草甸南侵', () => {
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  const top = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z);
  const topId = (x, z) => cell(x, top(x, z), z);
  /* NW 角(x0..31×z0..23) 冻沼渐变: 西带泥水只活在草皮行(z16..23), 与北带纯雪
     在 z16 一刀切——post-pass 把水面冻成浮冰(越北越密, 接 z15 纯雪)、泥面融成
     雪覆草(越北越融)。首跑观测钉死(浮冰列受散列摆动, 泥列单调即梯度本体) */
  const rowId = (z, id) => {
    let n = 0;
    for (let x = 0; x <= 31; x++) if (topId(x, z) === id) n++;
    return n;
  };
  assert.deepStrictEqual([16, 17, 18, 19].map((z) => rowId(z, 2)), [3, 5, 6, 8],
      'NW 泥面向北渐融(雪覆草向北渐密=消长梯度, 首跑钉死)');
  const iceSum = [16, 17, 18, 19].reduce((s, z) => s + rowId(z, api.B_ICE), 0);
  assert.ok(iceSum >= 2 && rowId(16, api.B_ICE) >= rowId(19, api.B_ICE),
      'NW 水面结冰向北增厚(浮冰渐冻, 接 z15 纯雪)');
  assert.strictEqual(rowId(15, api.B_WATER) + rowId(15, 2), 0,
      'NW z15 纯雪带不受角区 blend 侵染(北带定稿行原样)');
  assert.strictEqual(rowId(0, api.B_ICE), 32, 'NW z0 冰湖镜带整行冰(兰花脚下换泥不碰冰面)');
  /* NE 角(x128..159×z0..23) 融雪楔: x146..156 雪面→雪覆草, 草线绕栅栏北端回勾;
     山体足迹格(顶上有石)天然跳过; 楔外(x128..140)是 p2 patch 自己的草雪混铺 */
  const wed = (z, id) => {
    let n = 0;
    for (let x = 146; x <= 156; x++) if (topId(x, z) === id) n++;
    return n;
  };
  assert.deepStrictEqual([12, 13, 14, 15].map((z) => wed(z, api.B_SNOWY_GRASS)), [5, 5, 4, 4],
      'NE 镇郊融雪楔成规模(雪覆草楔, 首跑钉死)');
  assert.strictEqual(wed(11, api.B_SNOWY_GRASS), 0, 'NE 楔止步 z11(p3 纯雪段不侵染)');
  /* SW 角(x0..31×z128..159) 沙洲没入沼泽: 角区西半沙面→泥/草斑(草斑限 x≤18,
     x19..23 全泥段是西带单测钉死的 rDeep===0 列带), 深水带 x13..18 潮尾向南
     渐稀归零; 脊线 z144..147 与 apron 净空寸步不碰 */
  assert.deepStrictEqual([rowId(132, 8), rowId(132, 2), rowId(132, 1)], [22, 7, 3],
      'SW 沙行 z132 被泥/草斑咬掉 10 格(条纹马赛克→渐变, 首跑钉死)');
  let tide = 0;
  for (let z = 138; z <= 142; z++) for (let x = 13; x <= 18; x++) if (topId(x, z) === api.B_WATER) tide++;
  assert.ok(tide >= 2 && tide <= 6, 'SW 深水带潮尾在场且渐稀(实测 ' + tide + '/30 格, 沙面不一刀切)');
  let swCrest = 0;
  for (let z = 144; z <= 147; z++) for (let x = 0; x <= 31; x++) if (topId(x, z) !== 8) swCrest++;
  assert.strictEqual(swCrest, 0, 'SW 脊线 x0..31 z144..147 全沙顶(南沙丘主体剖面冻结)');
  /* SE 角(x128..159×z128..159) 栈桩+草甸南侵: 绿洲水行 z153/154 与南缘水 z159
     的栅栏桩/杆脚下是水(建场序: 南带先、东栅栏后写)——原木栈桩落在栅栏件
     正下方的水面格支起(不写栅栏坐标); 草甸南侵楔只吃 z≤138 平沙, apron
     z139..143 净空与脊线剖面冻结 */
  for (const z of [153, 154, 159]) {
    assert.strictEqual(topId(157, z), 5, 'SE 栈桩支起水上栅栏件 (157,z' + z + ')');
    assert.strictEqual(cell(157, top(157, z) + 1, z) !== 0, true, 'SE 水上栅栏件在场 (157,z' + z + ')');
  }
  assert.strictEqual(cell(157, top(157, 144) + 1, 144), 5,
      'SE 栅栏桩本体原样(z144 迎风面嵌木=流沙半埋读法, 东带冻结)');
  assert.strictEqual(cell(157, top(157, 145) + 1, 145), 6,
      'SE 栅栏横杆本体原样(z145, 东带冻结)');
  assert.strictEqual(cell(157, top(157, 146) + 1, 146), 6, 'SE 栅栏横杆本体原样(z146, 东带冻结)');
  let wedge = 0;
  for (const z of [132, 135, 136, 138]) {
    for (let x = 144; x <= 157; x++) if (topId(x, z) === 1) wedge++;
  }
  assert.strictEqual(wedge, 15, 'SE 草甸南侵楔恰 15 格(沙行转草, 草丛随散布归乡; 首跑钉死)');
  let apron = 0;
  for (let z = 139; z <= 143; z++) for (let x = 32; x <= 143; x++) if (topId(x, z) !== 8) apron++;
  assert.strictEqual(apron, 0, 'SE apron z139..143 x32..143 净空(防垫脚翻丘, 南带修订 1 不破)');
  let seCrest = 0;
  for (let z = 144; z <= 147; z++) for (let x = 128; x <= 159; x++) if (topId(x, z) === 1) seCrest++;
  assert.strictEqual(seCrest, 0, 'SE 脊线全带无草顶(草楔止步 z138, 丘体冻结)');
  /* 四角收尾安检: 植物件(草丛/枯灌木/兰花/花)脚下是水的悬空株=零(泥洲垫脚) */
  let floatPlants = 0;
  for (const [x1, x2, z1, z2] of [[0, 31, 0, 23], [128, 159, 0, 23], [0, 31, 128, 159], [128, 159, 128, 159]]) {
    for (let z = z1; z <= z2; z++) {
      for (let x = x1; x <= x2; x++) {
        const pid = cell(x, top(x, z) + 1, z);
        if ((pid === api.B_GRASS_TUFT || pid === api.B_DEAD_BUSH || pid === api.B_ORCHID ||
            pid === api.B_FLOWER_Y || pid === api.B_FLOWER_W) && topId(x, z) === api.B_WATER) floatPlants++;
      }
    }
  }
  assert.strictEqual(floatPlants, 0, '四角悬空植物=零(零悬空红线)');
  /* 与邻带单测的交互口径: 草皮份额 rDeep 全泥段钉 0、兰花 ramp 西向渐密——
     本段改动(草斑限列/兰花沙面换枯灌木)不得破这两条 */
  let rDeepG = 0;
  for (let x = 19; x <= 23; x++) for (let z = 0; z < D; z++) if (topId(x, z) === 1) rDeepG++;
  assert.strictEqual(rDeepG, 0, '交互守门: x19..23 全 z 无草皮(西带植被过渡 rDeep===0)');
  let oDeep = 0;
  for (let x = 19; x <= 23; x++) for (let z = 0; z < D; z++) if (cell(x, top(x, z) + 1, z) === api.B_ORCHID) oDeep++;
  assert.ok(oDeep >= 3, '交互守门: 西带兰花 ramp ③段在场(实测 ' + oDeep + ' ≥3)');
});

/* ============ T7 转正·波次二(P2 判据逐坐标/开关门控/P3 禁放柱/P4 edits 重放/P5 旁路) ============
   政策层判据=坐标纯函数(波次一落地), 这里逐条钉口径; 坐标锚点对 2026-11-06 建场
   实测(北山列 (0,7) h2/南脊 z144..147 面高24/西带 x13..18 面24 水体/东栅栏 z81
   桩基 y23/告示牌 yb=23)。判据只读高度场与山体函数, 不读 worldCells——不建场直测。 */
const edgeTop = (x, z) => Core.ADV_GROUND + Core.advHeightAt(x, z); /* 列地形面(本块局部 helper) */

test('T7 转正 P2: advEdgeProtectedAt 逐坐标 — 三向屏障体/东栅栏栈桩告示牌 true, 地下/上界/普通带格/x158 false', () => {
  /* 北山体列: 用建场权威函数现算找列(不抄坐标死值), 面以上整列在保 */
  let nCol = null;
  for (let x = 0; x < 40 && !nCol; x++) {
    for (let z = 0; z < 24 && !nCol; z++) {
      if (Core.advEdgeNorthMountainH(x, z) >= 2) nCol = {x, z, h: Core.advEdgeNorthMountainH(x, z)};
    }
  }
  assert.ok(nCol, '北带存在 h≥2 山体列(权威函数现算)');
  const nTop = edgeTop(nCol.x, nCol.z);
  assert.ok(Core.advEdgeProtectedAt(nCol.x, nTop, nCol.z), '北山体面格 true');
  assert.ok(Core.advEdgeProtectedAt(nCol.x, nTop + 1, nCol.z), '北山体面+1 true');
  assert.ok(Core.advEdgeProtectedAt(nCol.x, nTop + nCol.h, nCol.z), '北山体顶格 true(整列 y≥top)');
  assert.strictEqual(Core.advEdgeProtectedAt(nCol.x, nTop - 1, nCol.z), false, '北山体地下格 false(y≥top 下界钉死)');
  /* 南·沙丘脊列 z144..147: 面上整段在保, 出脊/地下 false */
  for (const z of [144, 145, 146, 147]) {
    assert.ok(Core.advEdgeProtectedAt(80, edgeTop(80, z), z), '南脊格 z' + z + ' true');
    assert.ok(Core.advEdgeProtectedAt(80, edgeTop(80, z) + 3, z), '南脊上空 z' + z + ' true');
  }
  assert.strictEqual(Core.advEdgeProtectedAt(80, edgeTop(80, 148), 148), false, '南出脊 z148 false');
  assert.strictEqual(Core.advEdgeProtectedAt(80, edgeTop(80, 145) - 1, 145), false, '南脊地下格 false');
  /* 西·迷雾深水带列 x13..18: y∈[面-1, 面+1] 水体/泥底/苔石带在保, 越界 false */
  for (const x of [13, 15, 18]) {
    assert.ok(Core.advEdgeProtectedAt(x, edgeTop(x, 80) - 1, 80), '西泥底 x' + x + ' true');
    assert.ok(Core.advEdgeProtectedAt(x, edgeTop(x, 80), 80), '西水面 x' + x + ' true');
    assert.ok(Core.advEdgeProtectedAt(x, edgeTop(x, 80) + 1, 80), '西水面+1 x' + x + ' true');
    assert.strictEqual(Core.advEdgeProtectedAt(x, edgeTop(x, 80) + 2, 80), false, '西带上界外 x' + x + ' false');
  }
  assert.strictEqual(Core.advEdgeProtectedAt(12, edgeTop(12, 80), 80), false, '西出带 x12 false');
  assert.strictEqual(Core.advEdgeProtectedAt(19, edgeTop(19, 80), 80), false, '西出带 x19 false');
  /* 东·镇界分段线 x157(v2 spec §8.1): 中段 z∈[66,90] 矮墙全高 y0/y0+1 在保
     (U1 已裁 2 格), 墙头花/端帽层 y0+2 不在保(N2: 带内可挖可放维持);
     门框柱 z73/76 y0..y0+2 在保(含石英柱头); 远段(z≤65 ∪ z≥91)原式维持
     ——桩基恒保/桩顶只 z%3===0/缝格上方可站(z%3 桩顶判据中段不适用);
     栈桩 z153/154/159 见下段(远段维持, 断言照旧) */
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 70) + 1, 70), '东矮墙基 z70 true');
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 70) + 2, 70), '东矮墙上格 z70 true(中段全高在保)');
  assert.strictEqual(Core.advEdgeProtectedAt(157, edgeTop(157, 70) + 3, 70), false,
      '东矮墙 y0+2 层 z70 false(N2: 墙头花/端帽层不在保)');
  for (const z of [73, 76]) {
    assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, z) + 3, z),
        '东门框柱柱头 z' + z + ' true(y0+2 含石英柱头在保)');
  }
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 81) + 1, 81), '东矮墙基 z81 true(中段, 断言值延续)');
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 81) + 2, 81), '东矮墙上格 z81 true(中段全高, 旧桩顶断言值延续)');
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 78) + 1, 78), '东矮墙基 z78 true');
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 80) + 2, 80),
      '东矮墙上格 z80 true(中段全高, 旧缝格上方断言随分段判据同步为在保)');
  /* 远段原式维持(spec §8.2 采样笔误更正: 原采样 z81/z80 实落中段 z∈[66,90],
     远段逐坐标采样移 z93 桩/z95 缝) */
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 93) + 1, 93), '远段桩基 z93 true');
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 93) + 2, 93), '远段桩顶 z93 true(93%3===0, z%3 判据远段适用)');
  assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, 95) + 1, 95), '远段横杆 z95 true');
  assert.strictEqual(Core.advEdgeProtectedAt(157, edgeTop(157, 95) + 2, 95), false,
      '远段缝格上方 z95 false(可站跳缝, 原式维持)');
  /* 东·栈桩 z153/154/159(SE 角 post-pass 桩脚)与镇门楼 x156 */
  for (const z of [153, 154, 159]) {
    assert.ok(Core.advEdgeProtectedAt(157, edgeTop(157, z), z), '栈桩格 z' + z + ' true');
    assert.strictEqual(Core.advEdgeProtectedAt(157, edgeTop(157, z) - 1, z), false, '栈桩下方土格 z' + z + ' false');
  }
  /* 镇门楼(v2 spec §8.1 x156 分支): 侧柱列 z73/76 yb+1..+9 全列在保(柱+壁灯+
     柱头+檐/瓦/脊同列格); 檐角列 z72/77 只 yb+7..+9(檐/瓦出挑格, 脊虽不建也在保);
     门额带 z74/75 yb+4..+9(横梁+门额牌+檐/瓦/脊中段); 门洞净空 z74/75 yb+1..+3
     恒 false(穿行契约, v1 2 格扩 3 格=「门高大」) */
  const yb = Core.ADV_GROUND + Core.advHeightAt(156, 74);
  for (const z of [73, 76]) {
    for (let dy = 1; dy <= 9; dy++) {
      assert.ok(Core.advEdgeProtectedAt(156, yb + dy, z), '门楼柱列在保(z' + z + ' yb+' + dy + ', 含壁灯格)');
    }
  }
  for (const z of [74, 75]) {
    for (let dy = 1; dy <= 3; dy++) {
      assert.strictEqual(Core.advEdgeProtectedAt(156, yb + dy, z), false, '门洞净空让保护(z' + z + ' yb+' + dy + ')');
    }
    for (let dy = 4; dy <= 9; dy++) {
      assert.ok(Core.advEdgeProtectedAt(156, yb + dy, z), '门额带在保(z' + z + ' yb+' + dy + ')');
    }
  }
  for (const z of [72, 77]) {
    for (let dy = 7; dy <= 9; dy++) {
      assert.ok(Core.advEdgeProtectedAt(156, yb + dy, z), '檐角在保(z' + z + ' yb+' + dy + ' 出挑格)');
    }
    assert.strictEqual(Core.advEdgeProtectedAt(156, yb + 6, z), false, '檐角下方不在保(z' + z + ' yb+6)');
  }
  assert.strictEqual(Core.advEdgeProtectedAt(156, yb + 10, 74), false, '屋脊上空不在保(yb+10)');
  assert.strictEqual(Core.advEdgeProtectedAt(156, yb + 1, 71), false, '檐外邻列不在保(z71)');
  /* 东·回家门墩 x154(PO 裁决 2026-11-16, 加保护): 门墩=回程功能件(T-SEAM-03
     垫高锚落点), 与 U2 镇界不可挖/U4 防坠墙不可挖同族「牢固镇界设施群」
     保护语义。保护范围=仅门墩垫高格(建场权威=advEdgeEastArrivePad 同式
     top(154,z)+1, G1b 实测垫高格 y24); 表面主径石面(G1a 范围)与上方净空
     y25/26 维持不在保(N2 带内可挖口径维持, 与 G1b 专测「上方净空」几何
     见证对齐) */
  for (const z of [74, 75]) {
    assert.ok(Core.advEdgeProtectedAt(154, edgeTop(154, z) + 1, z), '门墩垫高格 z' + z + ' true(回程门槛石在保)');
    assert.strictEqual(Core.advEdgeProtectedAt(154, edgeTop(154, z), z), false,
        '门墩下主径石面 y23 z' + z + ' false(G1a 表面层不在保, 带内可挖口径维持)');
    assert.strictEqual(Core.advEdgeProtectedAt(154, edgeTop(154, z) + 2, z), false,
        '门墩上方净空 y25 z' + z + ' false(净空层不保, N2 对称)');
    assert.strictEqual(Core.advEdgeProtectedAt(154, edgeTop(154, z) + 3, z), false,
        '门墩上方净空 y26 z' + z + ' false(禁填空气格维持不在保)');
  }
  /* 普通带内格与隔离带: 判据全 false(带内可挖可建=放开语义) */
  assert.strictEqual(Core.advEdgeProtectedAt(30, edgeTop(30, 2), 2), false, '北带普通雪格 false');
  assert.strictEqual(Core.advEdgeProtectedAt(80, edgeTop(80, 100), 100), false, '南带普通沙格 false');
  assert.strictEqual(Core.advEdgeProtectedAt(158, edgeTop(158, 80) + 1, 80), false, 'x158 隔离带剪影件可挖 false(登记口径)');
});

test('T7 转正·开关门控: advSetEdgeBarriersHidden(true) 三向放行/东向恒保护, 复位还原(先采后断+即复位防渗漏)', () => {
  /* 找北山体列(判据现算), 采样全部判据值 → 置 hidden → 再采 → 立即复位 → 断言 */
  let nCol = null;
  for (let x = 0; x < 40 && !nCol; x++) {
    for (let z = 0; z < 24 && !nCol; z++) {
      if (Core.advEdgeNorthMountainH(x, z) >= 2) nCol = {x, z};
    }
  }
  const nY = edgeTop(nCol.x, nCol.z);
  const sample = () => ({
    n: Core.advEdgeProtectedAt(nCol.x, nY, nCol.z),
    s: Core.advEdgeProtectedAt(80, edgeTop(80, 145), 145),
    w: Core.advEdgeProtectedAt(15, edgeTop(15, 80), 80),
    ePost: Core.advEdgeProtectedAt(157, edgeTop(157, 81) + 1, 81),
    eSign: Core.advEdgeProtectedAt(156, Core.ADV_GROUND + Core.advHeightAt(156, 74) + 5, 74),
    zoneN: Core.advEdgeProtectedZone(nCol.x, nCol.z),
    zoneW: Core.advEdgeProtectedZone(15, 80),
  });
  const before = sample();
  Core.advSetEdgeBarriersHidden(true);
  const gated = sample();
  Core.advSetEdgeBarriersHidden(false); /* 采样完立即复位——断言再抛也不渗漏后续测试 */
  const after = sample();
  /* 解锁态: 三向判据整体放行(屏障件未建=无件可保, R6), 东向无解锁语义恒保 */
  assert.strictEqual(gated.n, false, '隐藏后北判据放行');
  assert.strictEqual(gated.s, false, '隐藏后南判据放行');
  assert.strictEqual(gated.w, false, '隐藏后西判据放行');
  assert.strictEqual(gated.zoneN, false, '隐藏后北禁放柱放行');
  assert.strictEqual(gated.zoneW, false, '隐藏后西禁放柱放行');
  assert.ok(gated.ePost, '东桩基恒保护(隐藏不豁免)');
  assert.ok(gated.eSign, '东镇门楼恒保护(门额格采样)');
  /* 复位还原 + 与解锁前逐值一致(单一开关往返无损) */
  assert.deepStrictEqual(after, before, '复位后全部判据还原(与解锁前逐值一致)');
  assert.ok(before.n && before.s && before.w && before.zoneN && before.zoneW, '解锁前三向判据在保(前提自检)');
});

test('T7 转正 P3: advEdgeProtectedZone 禁放柱 — 三向足迹列 true, 东向/普通格/x158 false(翻栅栏彩蛋口径)', () => {
  let nCol = null;
  for (let x = 0; x < 40 && !nCol; x++) {
    for (let z = 0; z < 24 && !nCol; z++) {
      if (Core.advEdgeNorthMountainH(x, z) >= 2) nCol = {x, z};
    }
  }
  assert.ok(Core.advEdgeProtectedZone(nCol.x, nCol.z), '北山体足迹列禁放 true');
  for (const z of [144, 145, 146, 147]) assert.ok(Core.advEdgeProtectedZone(80, z), '南脊列 z' + z + ' 禁放 true');
  for (const x of [13, 15, 18]) assert.ok(Core.advEdgeProtectedZone(x, 80), '西深水带列 x' + x + ' 禁放 true');
  assert.strictEqual(Core.advEdgeProtectedZone(157, 81), false, '东栅栏列禁放 false(翻越=彩蛋, 拍板语义)');
  assert.strictEqual(Core.advEdgeProtectedZone(80, 80), false, '腹地普通格禁放 false');
  assert.strictEqual(Core.advEdgeProtectedZone(158, 80), false, 'x158 隔离带禁放 false');
  assert.strictEqual(Core.advEdgeProtectedZone(80, 143), false, '南出脊 z143 禁放 false');
  assert.strictEqual(Core.advEdgeProtectedZone(12, 80), false, '西出带 x12 禁放 false');
});

test('T7 转正 P4: 老档 edits 重放 — 玩家块赢过带面/四角 post-pass, 禁放列旧件重放保留(口径③)', () => {
  /* 走真实账本语义: mark("x,y,z"→id) → 清场重建(带建场覆写) → journal.replay
     ({block: setBlockRaw}) 赢回。机制=advBuildWorld→replay 既有序(P4 口径),
     零新机制, 断言钉「玩家赢」不被未来改动漂移。 */
  const {mkWorldJournal} = require('../js/world-journal-core.js');
  const J = mkWorldJournal({load: () => null, save: () => {}});
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  /* 三格: ①北带普通雪面 ②SW 角 post-pass 泥格(重建必改写它) ③西禁放列水面+1 */
  let nCell = null;
  for (let x = 30; x < 50 && !nCell; x++) {
    for (let z = 2; z < 21 && !nCell; z++) {
      if (!Core.advEdgeProtectedZone(x, z) && cell(x, edgeTop(x, z), z) === api.B_SNOW) nCell = [x, edgeTop(x, z), z];
    }
  }
  let pCell = null;
  for (let x = 0; x < 32 && !pCell; x++) {
    if (cell(x, edgeTop(x, 132), 132) === 2) pCell = [x, edgeTop(x, 132), 132];
  }
  const wCell = [15, edgeTop(15, 60) + 1, 60];
  assert.ok(nCell, '北带普通雪面格在册(前提)');
  assert.ok(pCell, 'SW 角 post-pass 泥格在册(前提)');
  assert.ok(Core.advEdgeProtectedZone(15, 60), '旧件格在禁放列(口径③前提)');
  /* 玩家改动: 三格各放一块木板(账本裸值), 再清场重建 → 全被带建场覆写 */
  for (const [x, y, z] of [nCell, pCell, wCell]) {
    setBlockRaw(x, y, z, 6);
    J.mark(x + ',' + y + ',' + z, 6);
  }
  vm.runInContext('worldCells.fill(0)', eng);
  Core.advBuildWorld();
  assert.strictEqual(cell(nCell[0], nCell[1], nCell[2]), api.B_SNOW, '重建后雪格还原(玩家块被覆写=前提成立)');
  assert.strictEqual(cell(pCell[0], pCell[1], pCell[2]), 2, '重建后 post-pass 泥格还原(覆写发生)');
  assert.strictEqual(cell(wCell[0], wCell[1], wCell[2]), 0, '重建后禁放列旧件格为空(带面不建该格)');
  /* 账本重放 → 玩家块全部赢回(重放不受放置守卫拦=禁放只拦新放置) */
  J.replay({block: (x, y, z, id) => setBlockRaw(x, y, z, id), fluid: () => {}});
  assert.strictEqual(cell(nCell[0], nCell[1], nCell[2]), 6, '重放赢过带面(雪格复原玩家块)');
  assert.strictEqual(cell(pCell[0], pCell[1], pCell[2]), 6, '重放赢过四角 post-pass(泥格复原玩家块)');
  assert.strictEqual(cell(wCell[0], wCell[1], wCell[2]), 6, '禁放列旧档重放保留(口径③)');
});

test('T7 转正 P5①: 腹地快速旁路 — 四缘均 >68 返共享常量(原引用相等), 锚距边界值走全量路径且值等价', () => {
  const h1 = Core.advEdgeSkyAt(80, 80);
  const h2 = Core.advEdgeSkyAt(90, 90);
  assert.strictEqual(h1, h2, '腹地两次调用返回同一共享常量对象(零分配)');
  assert.strictEqual(h1.dir, null, '腹地 dir:null');
  assert.strictEqual(h1.sky, Core.ADV_EDGE_HOME_SKY, '腹地 sky 即 home 常量表(原引用)');
  assert.strictEqual(h1.fog, 0, '腹地 fog:0');
  assert.deepStrictEqual(h1.fogC, [0.56, 0.78, 1], '腹地 fogC=home 天色');
  /* 边界值: x=68(west 首锚恰等)与 x=91(east 距 68 恰等)不触发旁路(条件为严格 >),
     但全量路径对全向 ≤0 本就返 home 档 → 与旁路返回逐字段相同(行为等价钉死) */
  const wEdge = Core.advEdgeSkyAt(68, 80);
  assert.notStrictEqual(wEdge, h1, 'west 锚距格走全量路径(新对象)');
  assert.deepStrictEqual(wEdge, {dir: null, sky: [0.56, 0.78, 1], fog: 0, fogC: [0.56, 0.78, 1]}, 'west 边界值与旁路逐字段相同');
  const eEdge = Core.advEdgeSkyAt(91, 91);
  assert.notStrictEqual(eEdge, h1, 'east 锚距格走全量路径(新对象)');
  assert.deepStrictEqual(eEdge, {dir: null, sky: [0.56, 0.78, 1], fog: 0, fogC: [0.56, 0.78, 1]}, 'east 边界值与旁路逐字段相同');
});

/* ============ 政策纯函数段(逐条钉口径) ============ */

test('核心政策: 死亡计划 — 血 5+回出生点+背包保留(救护代价口径, D 稿 S-1/T-FOR-08)', () => {
  const plan = Core.advDeathPlan({hp: 2, maxHp: 30}, Core.ADV_SPAWN);
  assert.deepStrictEqual(plan,
      {hp: 5, x: Core.ADV_SPAWN.x, y: Core.ADV_SPAWN.y, z: Core.ADV_SPAWN.z, yaw: Core.ADV_SPAWN.yaw,
        keepInv: true});
});

/* ============ 死亡代价机制(T-FOR-08): S-1 常量 / S-10 落点选择 / S-9 话术表 ============
   规格权威 docs/design/death-rescue-transition-visual-spec.md v1.0.2(P0 机制票):
   表 SETTLE 血 5(绝对值, 不是 5 颗心); 表 SAY-R 逐字照抄(代码常量行为面);
   J-4 落点改判: 床边只在近家安全圈内才用, 圈外回落小屋门口 ADV_SPAWN。
   半径由壳层传参(单一权威 ADV_HOME_SAFE_R 在 difficulty-core, 本核心不读它)。 */

test('死亡计划常量: ADV_DEATH_HP = 5 在册(S-1, PO 原话「血保留 5 点」; SLOT-R 不回填)', () => {
  assert.strictEqual(Core.ADV_DEATH_HP, 5, 'ADV_DEATH_HP 常量在册且为 5');
});

test('落点选择(S-10/J-4): advDeathSpawn — 账本在近家安全圈内(闭圆)返回账本本身, 圈外回落 ADV_SPAWN', () => {
  assert.strictEqual(typeof Core.advDeathSpawn, 'function', 'advDeathSpawn 在册(S-10 新政策纯函数)');
  const c = Core.ADV_HUT_C;
  const ledger = {x: c.x + 9, y: 25, z: c.z + 12, yaw: 2.5}; /* 水平距 hypot(9,12)=15 < 24 */
  assert.deepStrictEqual(Core.advDeathSpawn(ledger, c.x, c.z, 24), ledger,
      '圈内: 原样返回账本落点(x/y/z/yaw 一个不动)');
  const far = {x: c.x + 9, y: 25, z: c.z + 112, yaw: 1}; /* 水平距 112 > 24 */
  assert.deepStrictEqual(Core.advDeathSpawn(far, c.x, c.z, 24), Core.ADV_SPAWN,
      '圈外: 回落小屋门口出生点 ADV_SPAWN(门口两步, 面朝旷野)');
  const edge = {x: c.x + 24, y: 25, z: c.z, yaw: 0}; /* 恰在圆上 d=r */
  assert.deepStrictEqual(Core.advDeathSpawn(edge, c.x, c.z, 24), edge,
      '闭圆口径: 恰 d=r 算圈内(J-4「水平距离 ≤ r」)');
  const justOut = {x: c.x + 24.5, y: 25, z: c.z, yaw: 0};
  assert.deepStrictEqual(Core.advDeathSpawn(justOut, c.x, c.z, 24), Core.ADV_SPAWN,
      '圈外 0.5 格即回落(边界归圈内侧)');
  const high = {x: c.x + 9, y: 90, z: c.z + 12, yaw: 0}; /* y 抬高不改水平距 */
  assert.deepStrictEqual(Core.advDeathSpawn(high, c.x, c.z, 24), high,
      '水平距离口径: y 不参与判距(§2.2 位置行「水平距离」)');
});

test('话术表(S-9): ADV_RESCUE_SAY 结构与表 SAY-R 逐字一致(盖上 3 句 + 揭幕 2 句, 照抄不另造)', () => {
  const say = Core.ADV_RESCUE_SAY;
  assert.ok(say && Array.isArray(say.arrive) && Array.isArray(say.home), '结构 {arrive:[], home:[]}(S-9)');
  assert.strictEqual(say.arrive.length, 3, '盖上组 3 句(表 SAY-R 轮换)');
  assert.strictEqual(say.home.length, 2, '揭幕组 2 句(表 SAY-R 轮换)');
  assert.ok(say.arrive.includes('不怕不怕，救护小狗来接你回家啦。'), '盖上① 逐字');
  assert.ok(say.arrive.includes('别担心，小狗医生抬你回家休息。'), '盖上② 逐字');
  assert.ok(say.arrive.includes('没事的，救护队来啦，我们回家。'), '盖上③ 逐字');
  assert.ok(say.home.includes('到家啦！你一直在努力，先吃点东西吧。'), '揭幕① 逐字');
  assert.ok(say.home.includes('到家啦，背包里的宝贝都在。吃点东西，再去冒险！'), '揭幕② 逐字');
});

test('话术表(S-9/Q1/C11): 零禁词(死/失败/笨)零 emoji——被照顾, 不是失败', () => {
  const say = Core.ADV_RESCUE_SAY;
  assert.ok(say && Array.isArray(say.arrive) && Array.isArray(say.home),
      'ADV_RESCUE_SAY 在册(在册守卫先行, 红因纪律 conventions §7.4)');
  const all = say.arrive.concat(say.home).join('|');
  for (const bad of ['死', '失败', '笨', '💀']) {
    assert.ok(!all.includes(bad), '话术零「' + bad + '」(Q1/§3.5 不说的话)');
  }
});

test('核心政策: 巢穴节拍/刷怪数/挥击伤害/怪物伤害封顶/掉落清单/播报文案', () => {
  assert.strictEqual(Core.advNestCount(() => 0), Core.ADV_NEST_MIN, '数量下限');
  assert.strictEqual(Core.advNestCount(() => 0.999), Core.ADV_NEST_MAX, '数量上限');
  assert.strictEqual(Core.advNestStep(1, 59, 1).t, 0, '有活怪计时归零');
  assert.strictEqual(Core.advNestStep(0, 59.9, 0.05).spawn, false, '60s 内不刷');
  assert.strictEqual(Core.advNestStep(0, 59.9, 0.2).spawn, true, '到 60s 发刷怪令');
  assert.strictEqual(Core.advSwingDmg('sword_wood'), 7, '木剑 7(D9)');
  assert.strictEqual(Core.advSwingDmg(''), Core.ADV_FIST_DMG, '空手 3');
  assert.strictEqual(Core.advMobDmg({cfg: {dmg: 33}}), Core.ADV_DMG_CAP, '苦力怕 33 封顶 10');
  const drops = Core.advDeathDrops({type: 'zombie', pos: {x: 1, y: 25, z: 2}}, () => 0.5);
  assert.deepStrictEqual(drops, [{id: 'rotten_flesh', n: 1, x: 1, y: 25.8, z: 2}], '保底腐肉, 落点 y+0.8');
  assert.strictEqual(Core.advPickupText(new Map([['coal', 2], ['bone', 1]])),
      '捡到 2 个煤炭、1 个骨头！', '合并播报(进账序)');
});

test('核心政策: 蓄力步进/放置合法性/食物/树苗计时', () => {
  const bt = {time: 1, drops: true};
  let m = Core.advMineStep({t: 0, key: '', need: 0, drops: true}, '5,24,5', bt, 0.4);
  assert.strictEqual(m.t, 0.4, '首帧累计');
  m = Core.advMineStep(m, '5,24,5', bt, 0.7);
  assert.strictEqual(m.done, true, '累计到点');
  assert.strictEqual(m.t, 1, 't 钳在 need');
  assert.strictEqual(Core.advMineStep(m, '9,24,9', {time: 2, drops: false}, 0.3).t, 0.3, '换目标清零');
  assert.strictEqual(Core.advMineStep(m, '', bt, 0.3).t, 0, '指空清零');
  assert.strictEqual(Core.advPlaceCheck({x: 5, y: 24, z: 5, nx: 0, ny: 1, nz: 0}, 2, 1, 0).ok, true,
      '实心块贴顶面 ok');
  assert.strictEqual(Core.advPlaceCheck({x: 5, y: 24, z: 5, nx: 1, ny: 0, nz: 0}, api.B_TORCH, 1, 0).ok,
      true, '墙火把: wall 薄块贴实心侧面 ok');
  /* T-H04(P4): advEatPolicy 回复钳制/满血不吃两断言随语义退役移除——
     进食政策单源迁 HungerCore.eatPolicy(js/hunger-core.js, 行为权威 test/hunger-core.test.js) */
  const map = new Map([['1,25,1', {x: 1, y: 25, z: 1, left: 0.5}], ['2,25,2', {x: 2, y: 25, z: 2, left: 3}]]);
  assert.strictEqual(Core.advSapDue(map, 1).length, 1, '到期出清单');
  assert.ok(!map.has('1,25,1') && map.has('2,25,2'), '到期移出, 未到期留队');
});

test('T-H04 advEatPolicy 退役: 语义宿主迁 HungerCore.eatPolicy(js/hunger-core.js, T-H01 已绿)' +
    ' — 旧满血/full 口径断言随 P4 改写(spec §0.1-P4/§9-3/§9-8)', () => {
  /* 不可逆决策(P4/ADR 0029 候选): advEatPolicy 删除, 调用点改 HungerCore.eatPolicy——
     饱腹禁食/heal 例外/sick 掷骰/bypassFull 的行为权威单源 test/hunger-core.test.js;
     本断言红=退役未发生(函数仍在), 绿=函数移除且不留双语义过渡(spec §9-3) */
  assert.strictEqual(typeof Core.advEatPolicy, 'undefined',
      'advEatPolicy 已退役删除(进食政策单源 HungerCore.eatPolicy, 模式层只做接线不做第二实现, spec §9-10 同族纪律)');
});

test('核心政策: 站点判定/TNT 掷骰与衰减', () => {
  const sts = [{x: 10, y: 25, z: 10, id: api.B_CRAFT}];
  assert.strictEqual(Core.advNearStation(sts, 14.5, 10.5, 4, api.B_CRAFT), true, '恰 4 格解锁(含等号)');
  assert.strictEqual(Core.advNearStation(sts, 14.6, 10.5, 4, api.B_CRAFT), false, '4.1 格不解锁');
  /* 烧炼单步 smeltStep/退炉 furnaceRefund 已迁 craft-core, 直测随迁
     test/craft-core.test.js(节拍常量 SMELT_T 同批迁入) */
  assert.strictEqual(Core.advTntRoll(3, () => 0.69).length, 1, '中签掉落');
  assert.strictEqual(Core.advTntRoll(3, () => 0.7).length, 0, '恰 0.7 不中签');
  assert.strictEqual(Core.advTntDmg(0), Core.ADV_TNT_DMG_HI, '爆心 30');
  assert.strictEqual(Core.advTntDmg(9), Core.ADV_TNT_DMG_LO, '越界钳边缘 12');
});

test('站点隔墙修复(2026-10-28): advLosBlocked 段采样 + advNearStation losOk 视线缝', () => {
  /* 假世界: Map 邻接表, read/opaque 全注入(纯函数零全局); 测试口径=非空即墙 */
  const mk = (walls) => {
    const m = new Map(walls.map(([x, y, z]) => [x + ',' + y + ',' + z, 1]));
    return {
      read: (x, y, z) => m.get(x + ',' + y + ',' + z) || 0,
      opaque: (id) => id !== 0,
    };
  };
  const w = mk([]);
  assert.strictEqual(Core.advLosBlocked(w.read, w.opaque, 0.5, 10.5, 0.5, 4.5, 10.5, 0.5), false,
      '空旷通视: 中间无格不算墙');
  const wWall = mk([[2, 10, 0]]);
  assert.strictEqual(Core.advLosBlocked(wWall.read, wWall.opaque,
      0.5, 10.5, 0.5, 4.5, 10.5, 0.5), true, '中间一堵实心墙: 隔墙不可用');
  const wDiag = mk([[2, 10, 2]]);
  assert.strictEqual(Core.advLosBlocked(wDiag.read, wDiag.opaque,
      0.5, 10.5, 0.5, 3.5, 10.5, 3.5), true, '斜向穿墙同样拦下(采样步长 0.25 不漏对角)');
  const wEnds = mk([[0, 10, 0], [4, 10, 0]]);
  assert.strictEqual(Core.advLosBlocked(wEnds.read, wEnds.opaque,
      0.5, 10.5, 0.5, 4.5, 10.5, 0.5), false,
  '两端点格跳过: 站点实心不挡自己, 人眼格不挡人');
  /* 真判据抽查: isOpaque(玻璃板/开门不挡, 关门挡)——「看得见即可用」与光照挡光同源 */
  assert.strictEqual(api.isOpaque(api.B_DOOR), true, '关门=实心挡');
  assert.strictEqual(api.isOpaque(api.B_DOOR_OPEN), false, '开门=可穿行不挡');
  assert.strictEqual(api.isOpaque(api.B_GLASS_PANE), false, '玻璃板=透明不挡');
  assert.strictEqual(Core.advLosBlocked(
      (x, y, z) => (x === 2 && y === 10 && z === 0) ? api.B_GLASS_PANE : 0,
      api.isOpaque, 0.5, 10.5, 0.5, 4.5, 10.5, 0.5), false,
  '隔窗(玻璃板)可用的完整链: read 真 id + isOpaque 真判据');
  /* advNearStation losOk 缝: 距离命中后逐站点问视线, 不命中继续找下一个 */
  const near = {x: 10, y: 25, z: 10, id: api.B_CRAFT};
  const far = {x: 10, y: 25, z: 13, id: api.B_CRAFT};
  assert.strictEqual(Core.advNearStation([near, far], 10.5, 10.5, 4, api.B_CRAFT,
      (st) => st !== near), true, '被挡站点不算数: 继续找下一个通视站点');
  assert.strictEqual(Core.advNearStation([near], 10.5, 10.5, 4, api.B_CRAFT, () => false), false,
      '全部被挡: 不解锁');
  assert.strictEqual(Core.advNearStation([near], 10.5, 10.5, 4, api.B_CRAFT), true,
      '不传 losOk=既有纯距离口径(缺省零变化)');
});

test('核心任务表: 16 条主线形状齐 + 谓词口径抽样(全量逐条在 adventure-mode.test.js)', () => {
  assert.strictEqual(Core.ADV_QUESTS[15].finale, true, '第 16 条是终章(远征章追加其后, 老档 step 不回退)');
  Core.ADV_QUESTS.forEach((q, i) => {
    assert.ok(q.id && q.icon && q.goal && q.hint && q.praise, '步 ' + i + ' 文案五件套');
    assert.strictEqual(typeof q.prog, 'function', '步 ' + i + ' prog 谓词');
    assert.strictEqual(typeof q.check, 'function', '步 ' + i + ' check 谓词');
  });
  assert.strictEqual(Core.ADV_QUESTS[0].check({collect_log: 5}), true, '步1 最低满足(v2 提到 5 根: 箱子步的原木预算)');
  assert.strictEqual(Core.ADV_QUESTS[0].check({collect_log: 4}), false, '步1 差一不满足');
  assert.strictEqual(Core.ADV_QUESTS[3].id, 'q4_chest', '步4 = 箱子步(工作台后, 用户拍板)');
  assert.strictEqual(Core.ADV_QUESTS[3].check({craft_chest: 1, place_chest: 1, open_chest: 1}), true,
      '箱子步三条件齐: 合成+放置+打开');
  assert.strictEqual(Core.ADV_QUESTS[3].check({craft_chest: 1, place_chest: 1}), false,
      '箱子步只合成放置没打开: 不满足(收纳闭环要教到交互)');
  assert.strictEqual(Core.ADV_QUESTS[4].id, 'q5_sapling', '步5 = 种树苗步(生态闭环)');
  assert.strictEqual(Core.ADV_QUESTS[13].id, 'q14_fight', '步14 = 战斗教学步(铁镐后钻石前)');
  assert.strictEqual(Core.ADV_MINE_TALLY[3], 'mine_cobble', '石头也计圆石(步7 口径)');
});

test('远征章(T8): 追加在终章之后 — 11 条(引导 1 + 每图 3 + 巢穴宝箱 1) + 滑翔翼 q27, 前 16 条序不变(老档 step 不回退)', () => {
  assert.strictEqual(Core.ADV_QUESTS.length, 28,
      '主线 16 + 远征章 11(den-nest D12 追加巢穴宝箱条) + 滑翔翼 q27(T-G01/glider-spec §3.7, 链尾追加)');
  assert.strictEqual(Core.ADV_QUESTS[16].id, 'q16_plaza', '第 17 条 = home 家园广场引导(远征章首条)');
  assert.strictEqual(Core.ADV_QUESTS[16].unlock, 'desert', '广场引导完成点亮沙漠门(线性链第一环)');
  assert.strictEqual(Core.ADV_QUESTS[19].id, 'q19_temple', '第 20 条 = 沙漠神殿宝箱(远征章链尾)');
  assert.strictEqual(Core.ADV_QUESTS[19].unlock, 'snow', '神殿宝箱完成点亮雪原门(线性链第二环)');
  assert.strictEqual(Core.ADV_QUESTS[22].id, 'q22_igloo', '第 23 条 = 雪屋宝箱(雪原链尾)');
  assert.strictEqual(Core.ADV_QUESTS[22].unlock, 'swamp', '雪屋宝箱完成点亮沼泽门(线性链第三环)');
  assert.strictEqual(Core.ADV_QUESTS[25].id, 'q25_witch_chest', '第 26 条 = 女巫小屋宝箱(沼泽链尾, 无 unlock)');
  assert.strictEqual(Core.ADV_QUESTS[26].id, 'q26_den_chest', '第 27 条 = 巢穴副本宝箱(den-nest D12, 自由探险目标)');
  assert.strictEqual(Core.ADV_QUESTS[27].id, 'q27_glider',
      '末条 = 滑翔翼(T-G01 链尾追加: 不插队不移老档 step 下标, 老档顺位接棒)');
  /* unlock 只许挂在三环链尾: 别处冒出 unlock 会破坏「一任务一点亮」的仪式稀缺感 */
  const unlocks = Core.ADV_QUESTS.filter((q) => q.unlock).map((q) => q.id + '→' + q.unlock);
  assert.deepStrictEqual(unlocks, ['q16_plaza→desert', 'q19_temple→snow', 'q22_igloo→swamp'],
      '解锁绑定恰三环: home→desert→snow→swamp 线性(设计稿 §2.3)');
  /* 解锁链反查(锁门话术与点亮仪式共用): 目标图 → 挂 unlock 的那条任务 */
  assert.strictEqual(Core.advUnlockQuest('desert').id, 'q16_plaza', '反查: 沙漠门 ← 广场引导');
  assert.strictEqual(Core.advUnlockQuest('snow').id, 'q19_temple', '反查: 雪原门 ← 神殿宝箱');
  assert.strictEqual(Core.advUnlockQuest('swamp').id, 'q22_igloo', '反查: 沼泽门 ← 雪屋宝箱');
  assert.strictEqual(Core.advUnlockQuest('home'), null, 'home 恒开无解锁任务');
  assert.strictEqual(Core.advUnlockQuest('nonsense'), null, '未知图返 null 不炸');
});

test('远征章(T8): 谓词口径 — 发现型 visit_ / 收集型 mine_cactus / 探宝型 chest_ / 投掷型 throw_ / 击杀型 kill_', () => {
  const q17 = Core.ADV_QUESTS[17];
  assert.strictEqual(q17.check({visit_desert: 1}), true, '到达记账 1 次即完成(发现型轻谓词)');
  assert.strictEqual(q17.check({}), false, '未到达不完成');
  assert.strictEqual(Core.ADV_QUESTS[18].check({mine_cactus: 3}), true, '挖满 3 根仙人掌');
  assert.strictEqual(Core.ADV_QUESTS[18].check({mine_cactus: 2}), false, '差一根不满足');
  assert.strictEqual(Core.ADV_QUESTS[19].check({chest_temple: 1}), true, '神殿宝箱开箱记账(结构键, 玩家自放箱不算)');
  assert.strictEqual(Core.ADV_QUESTS[21].check({throw_snowball: 5}), true, '雪球掷出 5 颗(投掷记账)');
  assert.strictEqual(Core.ADV_QUESTS[21].check({throw_snowball: 4}), false, '差一颗不满足');
  assert.strictEqual(Core.ADV_QUESTS[22].check({chest_igloo: 1}), true, '雪屋宝箱开箱记账');
  assert.strictEqual(Core.ADV_QUESTS[24].check({kill_bogged: 2}), true, '打跑 2 只沼骸(按怪种击杀记账)');
  assert.strictEqual(Core.ADV_QUESTS[24].check({kill_mob: 5}), false, '杀别的不算沼骸步(按怪种分账)');
  assert.strictEqual(Core.ADV_QUESTS[25].check({chest_witch: 1}), true, '女巫小屋宝箱开箱记账');
  assert.strictEqual(Core.ADV_MINE_TALLY[B_CACTUS], 'mine_cactus', '仙人掌挖掘挂 mine_cactus 键(ADV_MINE_TALLY 既有通道)');
});


/* ============ 大宝箱政策(引导链 v2 纯函数段) ============ */

test('大宝箱阶梯: 9→18(8 圆石)→27(4 铁锭), 顶格 null, 材料取任务链产物', () => {
  assert.strictEqual(Core.ADV_CHEST_START, 9, '初始 9 格');
  assert.strictEqual(Core.ADV_CHEST_SLOTS, 27, '顶格 27 格(与背包同宽)');
  assert.deepStrictEqual(Core.advChestNext(9), {size: 18, cost: {cobble: 8}}, '第一档 8 圆石(第 7 步挖圆石即凑齐)');
  assert.deepStrictEqual(Core.advChestNext(18), {size: 27, cost: {iron_ingot: 4}}, '第二档 4 铁锭(第 12 步烧铁)');
  assert.strictEqual(Core.advChestNext(27), null, '顶格后无下一档');
  assert.strictEqual(Core.advChestNext(5).size, 18, '异常低档也指向第一档');
});

test('大宝箱两轨容量(ADR 0007): advChestCapacity 基础+每箱 9 · advCountChestEdits 跨桶数账本 B_CHEST', () => {
  assert.strictEqual(Core.ADV_CHEST_PER, 9, '每箱加 9 格');
  assert.strictEqual(Core.advChestCapacity(9, 0), 9, '没放箱子=基础档');
  assert.strictEqual(Core.advChestCapacity(9, 3), 36, '三箱 9+27=36(不设上限)');
  assert.strictEqual(Core.advChestCapacity(27, 5), 72, '顶格基础+五箱=72');
  assert.strictEqual(Core.advChestCapacity(9, -2), 9, '负数箱子数兜底 0(坏档不倒扣)');
  /* 账本计数: 只数值 === B_CHEST 的条目; 空气(0)/流体对象 {id,lv}/其他方块不计 */
  const buckets = {
    home: new Map([['1,24,1', B_CHEST], ['1,24,2', 0], ['1,24,3', {id: B_CHEST, lv: 0}], ['1,24,4', B_CHEST]]),
    desert: new Map([['2,24,2', B_CHEST]]),
    snow: new Map(),
    swamp: new Map([['3,24,3', 1]]),
    nether: new Map([['4,10,4', B_CHEST]]),
  };
  assert.strictEqual(Core.advCountChestEdits(buckets), 4, '跨桶求和(home 2+desert 1+nether 1); 流体对象形状不误中');
});

test('advChestPut: 并堆优先→空位→余量; 只认前 size 格; 工具连耐久整槽搬', () => {
  const mk = (size, slots) => ({size, slots: slots.slice()});
  /* 并堆: 已有 60 圆石, 再进 10 → 并满 64, 余 6 落空位 */
  let ch = mk(9, [{id: 'cobble', n: 60}, null, null]);
  let left = Core.advChestPut(ch, {id: 'cobble', n: 10});
  assert.strictEqual(left, 0, '全部收下');
  assert.strictEqual(ch.slots[0].n, 64, '并堆到 64 上限');
  assert.strictEqual(ch.slots[1].n, 6, '溢出 6 落首个空位');
  /* 档位上限: size=9 时第 10 格(下标 9)不可见也不可入 */
  ch = mk(9, Array(27).fill(null));
  ch.slots[9] = {id: 'cobble', n: 64}; /* 异常档直塞(防 expand 前可见) */
  left = Core.advChestPut(ch, {id: 'cobble', n: 70});
  assert.strictEqual(ch.slots[9].n, 64, '越档格(≥size)不被并堆');
  /* 满箱: 9 格各 64 圆石, 再进一件余量=1 */
  ch = mk(9, Array(9).fill({id: 'cobble', n: 64}));
  left = Core.advChestPut(ch, {id: 'cobble', n: 1});
  assert.strictEqual(left, 1, '满箱整批拒收返回余量(只拒不惩罚)');
  /* 工具: n=1 连 dur 原样搬, 不重铸满耐久 */
  ch = mk(9, Array(27).fill(null));
  left = Core.advChestPut(ch, {id: 'pick_iron', n: 1, dur: 200});
  assert.strictEqual(left, 0, '工具入箱成功');
  assert.deepStrictEqual(ch.slots[0], {id: 'pick_iron', n: 1, dur: 200}, '耐久 200 原样保留');
  /* 未注册物品整批拒收(stackMax=0 → mv=0, 余量原数) */
  left = Core.advChestPut(mk(9, []), {id: 'not_a_thing', n: 3});
  assert.strictEqual(left, 3, '未注册整批拒收');
});

/* ============ 提醒政策(S4 纯函数段) ============ */

test('S4① 低耐久预警纯函数: 首次 <0.25 提醒一次, 同命不重复, 重置后再提醒', () => {
  const warned = new Set();
  assert.strictEqual(Core.advWearWarn(warned, 'pick_wood', 1), false, '满耐久不提醒');
  assert.strictEqual(Core.advWearWarn(warned, 'pick_wood', 0.25), false, '恰 0.25 不提醒(严小于)');
  assert.strictEqual(Core.advWearWarn(warned, 'pick_wood', 0.249), true, '首次跌破 0.25 提醒');
  assert.strictEqual(Core.advWearWarn(warned, 'pick_wood', 0.1), false, '同命第二次不唠叨');
  assert.strictEqual(Core.advWearWarn(warned, 'axe_stone', 0.1), true, '别的工具各管各账');
  warned.delete('pick_wood'); /* 破板/消失重置(壳在破板分支 delete) */
  assert.strictEqual(Core.advWearWarn(warned, 'pick_wood', 0.2), true, '重置后(再做一把)再预警');
});

test('S4② 背包快满纯函数: ≥24/27 触发一次, 回落重新武装, 持续满格不重复', () => {
  let r = Core.advBagFullStep(23, true);
  assert.deepStrictEqual(r, {armed: true, fire: false}, '23 格未到线: 保持武装');
  r = Core.advBagFullStep(24, true);
  assert.deepStrictEqual(r, {armed: false, fire: true}, '到 24/27: 开火并缴械');
  r = Core.advBagFullStep(27, r.armed);
  assert.deepStrictEqual(r, {armed: false, fire: false}, '持续满格不重复轰炸');
  r = Core.advBagFullStep(20, r.armed);
  assert.deepStrictEqual(r, {armed: true, fire: false}, '回落(整理/合成腾格子): 重新武装');
  r = Core.advBagFullStep(24, r.armed);
  assert.deepStrictEqual(r, {armed: false, fire: true}, '再满再提醒(回落再满的上升沿口径)');
});

test('S4③ 工具坏话术纯函数: 安抚句 + 任务步 hint 并句(无 hint 不拼)', () => {
  const txt = Core.advBreakToolText('木镐', '打开背包，用原木合成木板吧！');
  assert.ok(txt.indexOf('不哭') >= 0 && txt.indexOf('木镐') >= 0, '安抚句含工具名');
  assert.ok(txt.indexOf('接下来：打开背包') >= 0, '并句当前任务步 hint');
  const done = Core.advBreakToolText('木镐', null);
  assert.ok(done.indexOf('接下来') < 0, '任务全部完成(hint 空)不拼引导');
});

/* ============ F1 每炉独立 + 持久化(furnace-plan 拍板①) ============ */

test('F1 炉状态纯函数: advFurnaceValid — 五元组形状校验, 非法整条拒收(decode 防错)', () => {
  assert.strictEqual(Core.advFurnaceValid(null), false, 'null 拒收');
  assert.strictEqual(Core.advFurnaceValid({}), false, '缺字段拒收');
  assert.strictEqual(Core.advFurnaceValid({input: null, fuel: null, out: null, heat: 0, prog: 0}),
      true, '空炉合法');
  assert.strictEqual(Core.advFurnaceValid(
      {input: {id: 'iron_ore', n: 3}, fuel: {id: 'coal', n: 1}, out: {id: 'iron_ingot', n: 2}, heat: 5, prog: 1.2}),
  true, '满炉合法');
  assert.strictEqual(Core.advFurnaceValid(
      {input: {id: 'nope_item', n: 1}, fuel: null, out: null, heat: 0, prog: 0}),
  false, '未注册物品拒收(交叉校验归 ITEMS)');
  assert.strictEqual(Core.advFurnaceValid(
      {input: {id: 'iron_ore', n: 0}, fuel: null, out: null, heat: 0, prog: 0}),
  false, '零数量槽拒收');
  assert.strictEqual(Core.advFurnaceValid({input: null, fuel: null, out: null, heat: -1, prog: 0}),
      false, '负热值拒收');
  assert.strictEqual(Core.advFurnaceValid({input: null, fuel: null, out: null, heat: 0, prog: 3}),
      false, '进度越界拒收(钳制界 SMELT_T——常量在 craft-core, 经全局名消费)');
  assert.strictEqual(Core.advFurnaceValid({input: 'iron_ore', fuel: null, out: null, heat: 0, prog: 0}),
      false, '槽形状必须是对象拒收');
});

test('F1 炉状态纯函数: advFurnaceClean — 空炉条目清扫(三槽全空且无余热), 有料条目保留', () => {
  const m = new Map([
    ['1,25,1', {input: null, fuel: null, out: null, heat: 0, prog: 0}], /* 空炉 → 清 */
    ['2,25,2', {input: {id: 'iron_ore', n: 2}, fuel: null, out: null, heat: 0, prog: 0}], /* 有料 → 留 */
    ['3,25,3', {input: null, fuel: {id: 'coal', n: 1}, out: null, heat: 0, prog: 0}], /* 有燃料 → 留 */
    ['4,25,4', {input: null, fuel: null, out: null, heat: 3, prog: 0}], /* 有余热 → 留(下批料免烧) */
    ['5,25,5', {input: null, fuel: null, out: {id: 'glass', n: 1}, heat: 0, prog: 0}], /* 有产物 → 留 */
  ]);
  const kept = Core.advFurnaceClean(m);
  assert.deepStrictEqual(kept.map(([k]) => k), ['2,25,2', '3,25,3', '4,25,4', '5,25,5'],
      '只清空炉, 存档不膨胀');
  assert.strictEqual(Core.advFurnaceClean(new Map()).length, 0, '空 Map 照跑');
});

/* ============ F4 牧场(二期设计稿 §4.4/§4.3): 散布清单 + 恐惧游荡决策 ============ */

test('F4 advLivestockPlan: 确定性 — 同种子同清单, 玩家改动不漂移(零世界读)', () => {
  Core.advBuildWorld();
  const a = Core.advLivestockPlan();
  assert.strictEqual(a.length, 10, '2 群共 10 只');
  assert.deepStrictEqual(Core.advLivestockPlan(), a, '两次生成逐字段一致(SceneKit.rand 同种子口径)');
  /* 挖掉群位草皮/放块: 清单不变(重进完全复现的前提——清单不读世界现状) */
  api.setBlockRaw(Math.floor(a[0].x), Core.ADV_GROUND, Math.floor(a[0].z), 0);
  api.setBlockRaw(Math.floor(a[5].x), Core.ADV_GROUND, Math.floor(a[5].z), 3);
  assert.deepStrictEqual(Core.advLivestockPlan(), a, '世界被玩家改动后清单原样');
});

test('F4 advLivestockSpots/Plan: 群位约束成立 — 离出生 ≥15 · 避湖/避坑/避巢 · 平地草地 · 两群 ≥10 · 10 只构成', () => {
  Core.advBuildWorld(); /* 对真生成世界断言(清单本身不读世界) */
  const spots = Core.advLivestockSpots();
  assert.strictEqual(spots.length, 2, '两个群位');
  const spawn = Core.ADV_SPAWN;
  const lake = Core.ADV_LAKE;
  for (const s of spots) {
    assert.ok(Math.hypot(s.x - spawn.x, s.z - spawn.z) >= Core.ADV_LIVESTOCK_SPAWN_R,
        '群位离出生点 ≥15: ' + Math.hypot(s.x - spawn.x, s.z - spawn.z).toFixed(1));
    assert.ok(Math.hypot(s.x - lake.cx, s.z - lake.cz) > lake.r + 4, '避湖(含外扩裕量)');
    for (const p of Core.ADV_PITS) {
      assert.ok(Math.hypot(s.x - p.cx, s.z - p.cz) > p.r + 4, '避矿坑漏斗');
    }
    for (const n of Core.ADV_NESTS) {
      assert.ok(Math.hypot(s.x - n.x, s.z - n.z) >= 6, '避巢穴(怪物窝边不放牧场)');
    }
    /* 平地贴地: 群位脚下是整块草地且上方净空(基础草原面在禁区外天然平坦) */
    assert.strictEqual(api.getBlock(s.x, Core.ADV_GROUND, s.z), 1, '脚下是草地');
    assert.strictEqual(api.getBlock(s.x, Core.ADV_GROUND + 1, s.z), 0, '上方净空(不撞树干)');
  }
  assert.ok(Math.hypot(spots[0].x - spots[1].x, spots[0].z - spots[1].z) >= Core.ADV_LIVESTOCK_HERD_R,
      '两群彼此 ≥10 格(不叠群)');
  /* 清单构成: idx 0..9 稳定 · 群 A 牛2羊2 + 群 B 猪3鸡3 · 条目在群位环带内贴地 */
  const plan = Core.advLivestockPlan();
  assert.deepStrictEqual(plan.map((e) => e.idx), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], '索引稳定(死畜账的对账键)');
  const byType = {};
  for (const e of plan) {
    byType[e.type] = (byType[e.type] || 0) + 1;
    const near = spots.find((s) => Math.hypot(e.x - s.x - 0.5, e.z - s.z - 0.5) <= Core.ADV_LIVESTOCK_RING_HI + 1e-9);
    assert.ok(near, '条目落在某群位环带内: ' + e.type);
    assert.strictEqual(e.y, Core.ADV_GROUND + 1, '贴地锚点 y=地表+1');
    assert.strictEqual(api.getBlock(Math.floor(e.x), Core.ADV_GROUND, Math.floor(e.z)), 1,
        '条目脚下是草地(平地贴地)');
    assert.strictEqual(api.getBlock(Math.floor(e.x), Core.ADV_GROUND + 1, Math.floor(e.z)), 0,
        '条目落位上方净空');
  }
  assert.deepStrictEqual(byType, {cow: 2, sheep: 2, pig: 3, chicken: 3}, '群 A 牛×2+羊×2 / 群 B 猪×3+鸡×3');
});

test('F4 advHerdStep: 逃窜优先(3s 递减 ×2.2) · 贴近让开(≤2.5 ×0.8) · 平静不动(设计稿 §4.3)', () => {
  assert.deepStrictEqual(Core.advHerdStep(1.0, 1.4, 3, 0.1), {fleeT: 2.9, speed: 1.4 * 2.2},
      '逃窜中: 计时递减, 速度 ×2.2');
  assert.deepStrictEqual(Core.advHerdStep(1.0, 1.4, 0.05, 0.1), {fleeT: 0, speed: 1.4 * 2.2},
      '到期帧仍按逃窜(下一帧回落)');
  assert.deepStrictEqual(Core.advHerdStep(5, 1.4, 0, 0.1), {fleeT: 0, speed: 0}, '逃窜结束且玩家不在圈内: 停');
  assert.deepStrictEqual(Core.advHerdStep(2.5, 1.4, 0, 1 / 60), {fleeT: 0, speed: 1.4 * 0.8},
      '恰 2.5 格让开(含等号, ×0.8 缓步)');
  assert.deepStrictEqual(Core.advHerdStep(2.51, 1.4, 0, 1 / 60), {fleeT: 0, speed: 0}, '2.51 格不动');
  assert.deepStrictEqual(Core.advHerdStep(8, 1.2, 0, 1), {fleeT: 0, speed: 0}, '远距平静(闲逛归壳层)');
  /* 逃窜优先于让开: 受击计时未到期时距离不影响速度档 */
  assert.strictEqual(Core.advHerdStep(8, 1.4, 2, 0.1).speed, 1.4 * 2.2, '逃窜中距离再远也是 ×2.2');
});

/* ============ 昼夜 D5 夜怪政策(mc-daylight-torch §6.1) ============ */

test('昼夜 D5 夜怪常数表: ADV_NIGHT 上限/环带/节拍/池(设计稿 §6.1 拍板④)', () => {
  assert.strictEqual(Core.ADV_NIGHT.CAP, 12, '夜怪上限 12(MC 70/200 → 儿童, 差异 #9)');
  assert.strictEqual(Core.ADV_NIGHT.RING_LO, 24, '出生环带内沿 24 格(MC 24 格内不刷)');
  assert.strictEqual(Core.ADV_NIGHT.RING_HI, 40, '出生环带外沿 40 格');
  assert.strictEqual(Core.ADV_NIGHT.TRY_MS, 2000, '每 2 秒一次刷怪尝试(夜间才跑)');
  assert.deepStrictEqual(Core.ADV_NIGHT.POOL, [['zombie', 2], ['creeper', 1], ['spider', 1]],
      '池 2:1:1, 无骷髅(夜间无远程, 差异 #8)');
});

test('昼夜 D5 advNightCanSpawn: 单表达式 = 方块光 0 且 internalSky≤7(MC 1.18+ 语义)', () => {
  const N = 18000; /* 午夜(skyDim 11) */
  assert.strictEqual(Core.advNightCanSpawn(15, 0, N), true, '夜地表: internal 15-11=4 ≤7 → 可刷');
  assert.strictEqual(Core.advNightCanSpawn(15, 1, N), false, '火把圈(方块光 ≥1)拒绝——防刷怪圈');
  assert.strictEqual(Core.advNightCanSpawn(15, 14, N), false, '火把本格(光 14)拒绝');
  assert.strictEqual(Core.advNightCanSpawn(15, 0, 6000), false, '白天地表: internal 15 >7 拒绝');
  assert.strictEqual(Core.advNightCanSpawn(0, 0, 6000), true, '白天洞穴(sky 0): 暗处可刷(MC 语义, 时间门在节拍器)');
  assert.strictEqual(Core.advNightCanSpawn(18, 0, N), true, '边界: internal 18-11=7 恰 ≤7 通过');
  assert.strictEqual(Core.advNightCanSpawn(19, 0, N), false, 'internal 8 >7 拒绝');
});

test('昼夜 D5 advNightStep: 节拍 2s 一拍 · 白天归零 · 环带落位 · 池权重 · 光照/界外拒绝', () => {
  const N = 18000; /* 午夜 */
  const P = {x: 61.5, z: 76.5};
  const dark = () => ({sky: 15, block: 0}); /* 夜地表可刷口径 */
  const seq = (arr) => {/* 脚本 rnd: 按序耗尽(角度/半径/池各吃一次) */
    let i = 0;
    return () => arr[i++];
  };
  /* 白天: 不刷且计时归零(advNestStep 同构——前置不满足即复位) */
  let r = Core.advNightStep(1.5, 0.6, 6000, dark, P, Math.random);
  assert.strictEqual(r.spawn, null, '白天不出单');
  assert.strictEqual(r.t, 0, '白天节拍器归零');
  /* 未到拍: 只累计不出单 */
  r = Core.advNightStep(1.5, 0.4, N, dark, P, Math.random);
  assert.strictEqual(r.spawn, null, '累计 1.9s 未到 2s 拍');
  assert.ok(Math.abs(r.t - 1.9) < 1e-9, '计时累计(秒)');
  /* 到拍: 出单 + 计时归零; rnd=[0, 0.5, 0] → 角度 0 · 半径 24+8=32 · 池首 zombie */
  r = Core.advNightStep(1.9, 0.2, N, dark, P, seq([0, 0.5, 0]));
  assert.strictEqual(r.t, 0, '到拍后计时归零(逐拍独立)');
  assert.ok(r.spawn, '到拍出刷怪令');
  assert.strictEqual(r.spawn.type, 'zombie', '池权重 2/4 首段: 掷 0 → zombie');
  const d = Math.hypot(r.spawn.x - P.x, r.spawn.z - P.z);
  assert.ok(Math.abs(d - (24 + 0.5 * 16)) < 1e-9, '落点恰在环带上(半径 32 ∈ [24,40]): ' + d.toFixed(2));
  /* 环带两端: rnd 半径 0 → 恰 24 · →1 → 恰 40(角度 90°) */
  r = Core.advNightStep(1.9, 0.2, N, dark, P, seq([0.25, 0, 0]));
  assert.ok(Math.abs(Math.hypot(r.spawn.x - P.x, r.spawn.z - P.z) - 24) < 1e-9, '内沿 24');
  r = Core.advNightStep(1.9, 0.2, N, dark, P, seq([0.25, 1 - 1e-12, 0]));
  assert.ok(Math.hypot(r.spawn.x - P.x, r.spawn.z - P.z) <= 40 + 1e-6, '外沿不越 40');
  /* 池权重: 第三掷 0.5(总 4) → creeper · 0.99 → spider */
  r = Core.advNightStep(1.9, 0.2, N, dark, P, seq([0, 0, 0.5]));
  assert.strictEqual(r.spawn.type, 'creeper', '掷 2/4 落 creeper(权重 1)');
  r = Core.advNightStep(1.9, 0.2, N, dark, P, seq([0, 0, 0.99]));
  assert.strictEqual(r.spawn.type, 'spider', '掷 3.96/4 落 spider(权重 1)');
  /* 光照拒绝: read 报火把格 → 本拍作废不出单(节拍照归零, 下一拍再掷) */
  r = Core.advNightStep(1.9, 0.2, N, () => ({sky: 15, block: 3}), P, Math.random);
  assert.strictEqual(r.spawn, null, '方块光 ≥1 的落点拒绝(防刷怪圈)');
  assert.strictEqual(r.t, 0, '被拒的拍也归零(2s 后再试)');
  /* 界外: read 返 null(壳层界外口径) → 不出单 */
  r = Core.advNightStep(1.9, 0.2, N, () => null, P, Math.random);
  assert.strictEqual(r.spawn, null, '界外/无效落点不出单');
});

test('T2 池参数化: ADV_HOME_ROW 缺省口径 + advNightStepPool 池注入(冒险地图票据 T2)', () => {
  const N = 18000; /* 午夜(与 advNightStep 测试同时刻口径) */
  const P = {x: 61.5, z: 76.5};
  const dark = () => ({sky: 15, block: 0}); /* 夜地表可刷口径 */
  const seq = (arr) => {
    let i = 0;
    return () => arr[i++];
  };
  /* home 地图行缺省数据 = 常量本体(同一引用): T4 地图行/T6 壳换装以行为池权威时,
     home 行为与既有常量逐字节一致(导出口径不变红线) */
  assert.strictEqual(Core.ADV_HOME_ROW.id, 'home', '行 id: home');
  assert.strictEqual(Core.ADV_HOME_ROW.nests, Core.ADV_NESTS, '巢穴池缺省 = ADV_NESTS 本体');
  assert.strictEqual(Core.ADV_HOME_ROW.nightPool, Core.ADV_NIGHT.POOL, '夜怪池缺省 = ADV_NIGHT.POOL 本体');
  /* 池经入参注入(T4 替换语义的可行性证明): 沙漠味池 2:1 → 掷 0 落首段 husk,
     节拍/环带/光照门口径与缺省池完全同构 */
  const desertPool = [['husk', 2], ['creeper', 1]];
  let r = Core.advNightStepPool(1.9, 0.2, N, dark, P, seq([0, 0.5, 0]), desertPool);
  assert.ok(r.spawn, '注入池同样到拍出单');
  assert.strictEqual(r.spawn.type, 'husk', '掷 0 → 注入池首段 husk(权重 2/3)');
  assert.strictEqual(r.t, 0, '计时口径同缺省版(到拍归零)');
  r = Core.advNightStepPool(1.9, 0.2, N, dark, P, seq([0, 0.5, 0.99]), desertPool);
  assert.strictEqual(r.spawn.type, 'creeper', '掷 2.97/3 → 注入池末段 creeper(浮点尽头兜底)');
  assert.ok(Math.abs(Math.hypot(r.spawn.x - P.x, r.spawn.z - P.z) - 32) < 1e-9,
      '落点仍在缺省环带(环带/节拍常量不随池换)');
  /* 池缺省回落: 不传第 7 参 = ADV_NIGHT.POOL 口径, 与 advNightStep 同 rnd 序输出逐字节一致
     (advNightStep 是签名冻结的缺省薄壳, 行为等价由本断言锚定) */
  const a = Core.advNightStep(1.9, 0.2, N, dark, P, seq([0, 0.5, 0.5]));
  const b = Core.advNightStepPool(1.9, 0.2, N, dark, P, seq([0, 0.5, 0.5]));
  assert.deepStrictEqual(b, a, '缺省池回落: 两版同 rnd 序输出逐字节一致');
  /* 注入池不影响光照门/白天归零(拒绝路径先于池选种, 池零消费) */
  assert.strictEqual(Core.advNightStepPool(1.9, 0.2, 6000, dark, P, Math.random, desertPool).spawn,
      null, '白天归零口径不随池变');
  assert.strictEqual(Core.advNightStepPool(1.9, 0.2, N, () => ({sky: 15, block: 3}), P,
      Math.random, desertPool).spawn, null, '火把格拒绝口径不随池变');
});

test('昼夜 D5 advDawnSweep: internalSky(15)≥12(= skyDim≤3) 黎明谓词(跨沿归壳层账本)', () => {
  assert.strictEqual(Core.advDawnSweep(0), true, '清晨: dim 0 → 天已亮');
  assert.strictEqual(Core.advDawnSweep(18000), false, '午夜: dim 11 → 夜怪还在');
  assert.strictEqual(Core.advDawnSweep(23000), false, 'isNight 出界(23000)但 dim≈6.5>3: 清场未到点');
  assert.strictEqual(Core.advDawnSweep(23400), false, 'dim≈3.8 仍 >3');
  assert.strictEqual(Core.advDawnSweep(23600), true, '日出折线下穿 3(≈23517): 清场时刻');
  assert.strictEqual(Core.advDawnSweep(12400), true, '黄昏早期 dim≤3 也为 true——跨沿取上升沿归壳层, 此处只给谓词');
});

/* ============ 昼夜 D6: 床·睡觉政策纯函数(设计稿 §7.2) ============ */

test('D6 睡觉政策(时钟改版): advSleepCheck 一条件制 — 床 8 格内无活怪(passive 不算怪); 夜窗已撤销', () => {
  /* 时钟改版(2026-10-28): 床点击开「时钟拨盘」自选醒来时刻, 白天也可拨 —
   * 原夜窗条件撤销(拨盘本身就是选时刻), 只剩床边无怪一条件 */
  assert.deepStrictEqual(Core.advSleepCheck([], 10.5, 20.5), {ok: true, why: ''},
      '无怪可睡(白天黑夜都一样——拨盘选时刻)');
  /* 床边无怪: 水平 8 格(MC 口径 research §1.6); 床坐标取格心 */
  const near = (mobs) => Core.advSleepCheck(mobs, 10.5, 20.5);
  assert.deepStrictEqual(near([{x: 13, z: 23}]), {ok: false, why: 'mob'},
      '3 格内有活怪(why=mob → toast「附近有怪物，睡不着」)');
  assert.deepStrictEqual(near([{x: 18.5, z: 20.5}]), {ok: false, why: 'mob'},
      '恰 8 格整也算「8 格内」(advNearStation 同含等号口径)');
  assert.deepStrictEqual(near([{x: 19.2, z: 20.5}]), {ok: true, why: ''},
      '8.7 格外的怪不拦');
  /* 尸体/已移除/牧场动物(passive)不拦(F4 口径: 动物不算怪) */
  assert.deepStrictEqual(near([{x: 11, z: 21, dead: true}]), {ok: true, why: ''}, '尸体不拦');
  assert.deepStrictEqual(near([{x: 11, z: 21, gone: true}]), {ok: true, why: ''}, '已移除不拦');
  assert.deepStrictEqual(near([{x: 11, z: 21, passive: true}]), {ok: true, why: ''},
      '牧场动物贴床也不拦(MC 口径: 动物不妨碍睡觉)');
  assert.strictEqual(Core.ADV_BED_MOB_R, 8, '床边无怪半径 = 8 格(常量表)');
});

/* ============ 两格床结构 (2026-10-29 两格床改版, 门结构同款缝) ============ */

test('两格床放置校验: advBedSiteOk — 两格空气+各自下方实心+玩家不入; 床头=正典形较小坐标端', () => {
  const air = () => 0;
  assert.deepStrictEqual(Core.advBedSiteOk(air, {x: 10.5, y: 13, z: 20.5}, 0, 12, 13, 20),
      {ok: false, reason: 'nosupport'}, '全空世界无支撑 → 拒(门同款 reason 口径)');
  /* 地板实心: yaw 0 朝北(−z) → 床头候选 = 目标格 z−1; 正典形床头在较小 z 端 */
  const floor = (x, y, z) => (y === 12 ? 3 : 0);
  assert.deepStrictEqual(Core.advBedSiteOk(floor, {x: 10.5, y: 13, z: 20.5}, 0, 12, 13, 20),
      {ok: true, cells: [{x: 12, y: 13, z: 19, id: 53}, {x: 12, y: 13, z: 20, id: 69}]},
      'yaw0: 床头(12,13,19)+床尾(12,13,20)');
  /* yaw π/2: fx=−1 朝西 → 床头候选 x−1, 正典形床头在较小 x 端 */
  assert.deepStrictEqual(Core.advBedSiteOk(floor, {x: 10.5, y: 13, z: 20.5}, Math.PI / 2, 12, 13, 20),
      {ok: true, cells: [{x: 11, y: 13, z: 20, id: 53}, {x: 12, y: 13, z: 20, id: 69}]},
      'yawπ/2: 床头(11,13,20)+床尾(12,13,20)');
  /* 床头候选格被占 → blocked */
  const occ = (x, y, z) => (y === 12 ? 3 : (x === 12 && z === 19 ? 3 : 0));
  assert.deepStrictEqual(Core.advBedSiteOk(occ, {x: 10.5, y: 13, z: 20.5}, 0, 12, 13, 20),
      {ok: false, reason: 'blocked'}, '床头候选格被占 → 拒');
  /* 玩家站床头候选格 → inside */
  assert.deepStrictEqual(Core.advBedSiteOk(floor, {x: 12.5, y: 13, z: 19.5}, 0, 12, 13, 20),
      {ok: false, reason: 'inside'}, '玩家在床头格 → 拒(advDoorPlayerIn 同款)');
});

/* 两格床配对破坏计划: 已迁 test/paired-block-core.test.js(配对方块行注册表,
   2026-11-04 架构评审候选①——advBedBreakPlan 随迁, 正典形/身份门在彼处) */

test('D6 睡觉转场: advSleepStep — 渐黑 1.5s → 停 2s(唤醒沿) → 渐亮 1.5s ≈ 5s(MC 101 tick 观感)', () => {
  const S = Core;
  /* 渐黑段: opacity 线性升, phase='out' */
  let s = S.advSleepStep(0, 0.75);
  assert.strictEqual(s.phase, 'out');
  assert.strictEqual(Math.round(s.opacity * 100) / 100, 0.5, '半程半黑');
  assert.strictEqual(s.wake, false);
  assert.strictEqual(s.t, 0.75);
  /* 停段: opacity=1, phase='hold' */
  s = S.advSleepStep(1.5, 1.0);
  assert.strictEqual(s.phase, 'hold');
  assert.strictEqual(s.opacity, 1, '全黑停留');
  assert.strictEqual(s.wake, false, '停段未到唤醒沿');
  /* 唤醒沿: 跨过 3.5s(1.5+2)恰一帧 wake=true — 渐亮起点 = 跳清晨+清场+设出生点 */
  s = S.advSleepStep(3.4, 0.2);
  assert.strictEqual(s.phase, 'in');
  assert.strictEqual(s.wake, true, '跨 3.5s 的这一步恰一次唤醒沿');
  assert.strictEqual(Math.round(s.opacity * 100) / 100, 0.93, '渐亮起点近全黑(3.6s → (5-3.6)/1.5)');
  s = S.advSleepStep(3.6, 0.1);
  assert.strictEqual(s.wake, false, '沿只发一次(后续帧不重发)');
  /* 大步跨沿也只发一次(后台标签页回来 dt 被主循环钳 0.05, 但状态机自身鲁棒) */
  s = S.advSleepStep(2.0, 2.0);
  assert.strictEqual(s.wake, true, '一步跨过 3.5s 也发沿');
  assert.strictEqual(s.phase, 'in');
  /* 收尾: 5s 到点 done, opacity 归 0 */
  s = S.advSleepStep(4.9, 0.2);
  assert.strictEqual(s.phase, 'done');
  assert.strictEqual(s.opacity, 0);
  assert.strictEqual(s.t, 5, 't 钳在总时长');
  /* 渐亮中点透明度对称 */
  s = S.advSleepStep(4.25, 0);
  assert.strictEqual(Math.round(s.opacity * 100) / 100, 0.5, '4.25s(渐亮中点)半透明');
  assert.strictEqual(S.ADV_SLEEP_TOTAL, 5, '总时长常量 ≈ MC 101 tick=5.05s(差异 #2 观感等价)');
});

/* ============ 昼夜 D7: 灯笼耗秒政策纯函数(设计稿 §8.2) ============ */

test('D7 灯笼常数表: ADV_LANTERN 物品 id 与耗秒节拍(设计稿 §8.2 拍板)', () => {
  assert.strictEqual(Core.ADV_LANTERN.ID, 'lantern', '物品键 = items-core 注册的 lantern');
  assert.strictEqual(Core.ADV_LANTERN.DRAIN_S, 1, '每持满 1 秒扣 1 耐久(dt 累计器)');
});

test('D7 advLanternStep: 三前置(选中灯笼·耐久>0·skyDim>0)才亮才耗 · 前置不满足累计器归零', () => {
  const L = Core;
  /* 白天(skyDim 0): 不亮不耗, 且累计器归零(advNightStep 白天同构) */
  let r = L.advLanternStep(0.9, 0.2, 'lantern', 300, 0);
  assert.strictEqual(r.glow, false, '白天不亮');
  assert.strictEqual(r.drain, false, '白天不耗(孩子不会白浪费)');
  assert.strictEqual(r.t, 0, '白天累计器归零');
  /* 手持别物/空手: 不亮不耗归零 */
  r = L.advLanternStep(0.9, 0.2, 'torch', 300, 11);
  assert.strictEqual(r.glow, false, '非灯笼不亮');
  assert.strictEqual(r.t, 0, '换下手累计器归零(半秒进度不白送也不白扣)');
  r = L.advLanternStep(0.9, 0.2, '', 300, 11);
  assert.strictEqual(r.glow, false, '空手不亮');
  /* 耐久归零: 不亮不耗(燃尽灯笼静默, 消失政策在壳层) */
  r = L.advLanternStep(0.9, 0.2, 'lantern', 0, 11);
  assert.strictEqual(r.glow, false, '燃尽不亮');
  assert.strictEqual(r.drain, false, '燃尽不耗');
  /* 黄昏沿(skyDim 恰 >0)即亮: 判据是 skyDim 而非 isNight(§8.2 字面口径) */
  r = L.advLanternStep(0, 0.2, 'lantern', 300, 0.5);
  assert.strictEqual(r.glow, true, '天微暗(skyDim 0.5>0)灯笼已亮');
});

test('D7 advLanternStep: 持满 1 秒出扣单 · 余时结转下一秒 · 未满只累计', () => {
  const L = Core;
  /* 未满 1 秒: 只累计不出扣单 */
  let r = L.advLanternStep(0, 0.6, 'lantern', 300, 11);
  assert.strictEqual(r.drain, false, '0.6s 未持满');
  assert.ok(Math.abs(r.t - 0.6) < 1e-9, '累计器推进');
  assert.strictEqual(r.glow, true, '点亮中');
  /* 跨过 1 秒: 出扣单, 余时结转(不整段清零) */
  r = L.advLanternStep(0.9, 0.3, 'lantern', 300, 11);
  assert.strictEqual(r.drain, true, '1.2s 持满出扣单(damageTool 扣 1)');
  assert.ok(Math.abs(r.t - 0.2) < 1e-9, '余时 0.2s 结转下一秒');
  /* 恰满 1 秒整: 出扣单 */
  r = L.advLanternStep(0.5, 0.5, 'lantern', 300, 11);
  assert.strictEqual(r.drain, true, '恰 1.0s 也算持满');
  assert.strictEqual(r.t, 0, '无余时');
  /* 低帧率大步: 钳 0.05 的 dt 单步最多跨一拍, 状态机自身仍按余时结转 */
  r = L.advLanternStep(0.99, 0.05, 'lantern', 300, 11);
  assert.strictEqual(r.drain, true, '大步跨沿也恰一扣单');
});

/* ============ 政策下沉包(评审候选 5, 2026-10) — 自壳迁入的八件政策直测 ============ */

test('下沉包① advHomeReady: 60s 冷却窗口(边界恰 60 算就绪)', () => {
  assert.strictEqual(Core.ADV_HOME_CD, 60, '冷却窗口常量 60s');
  assert.strictEqual(Core.advHomeReady(-1e9, 0), true, '从未用过: 立即可用');
  assert.strictEqual(Core.advHomeReady(0, 59.9), false, '冷却内拒绝');
  assert.strictEqual(Core.advHomeReady(0, 60), true, '边界 60s 恰就绪');
});

test('下沉包② advBedSpot: 床四邻取「两格净空+实心支承」首格, 全堵回落注入位', () => {
  /* 假世界经 getB 注入(seam 先例: advNightStep 的 read); 床占 (10,25,20), 邻取序 +x/−x/+z/−z */
  const w = new Map();
  const g = (x, y, z) => w.get(x + ',' + y + ',' + z) || 0;
  const fb = {x: 61.5, y: 25, z: 76.5, yaw: 2};
  const clear = (x, z) => {/* 站位两格净空 + 脚下泥支承 */
    w.set(x + ',25,' + z, 0); w.set(x + ',26,' + z, 0); w.set(x + ',24,' + z, 2);
  };
  clear(11, 20); /* 仅 +x 合格 */
  assert.deepStrictEqual(Core.advBedSpot(10, 25, 20, g, fb), {x: 11.5, y: 25, z: 20.5, yaw: 0},
      '+x 邻合格取首格(格心, yaw 归零)');
  w.set('11,26,20', 7); /* +x 头顶被叶堵 */
  clear(9, 20); /* −x 合格 */
  assert.deepStrictEqual(Core.advBedSpot(10, 25, 20, g, fb), {x: 9.5, y: 25, z: 20.5, yaw: 0},
      '+x 堵 → 按取序落 −x');
  w.set('9,24,20', api.B_TORCH); /* −x 支承是薄块(火把): 当不了支承 */
  clear(10, 21); /* +z 合格 */
  assert.deepStrictEqual(Core.advBedSpot(10, 25, 20, g, fb), {x: 10.5, y: 25, z: 21.5, yaw: 0},
      '薄块支承跳过 → +z');
  w.set('10,24,21', api.B_GRASS_TUFT); /* +z 支承 solid:false(草丛) */
  w.set('11,25,20', 0); w.set('11,26,20', 0); w.set('11,24,20', api.B_TORCH); /* +x 薄块支承 */
  w.set('9,25,20', 7); /* −x 堵死 */
  clear(10, 19); /* −z 合格 */
  assert.deepStrictEqual(Core.advBedSpot(10, 25, 20, g, fb), {x: 10.5, y: 25, z: 19.5, yaw: 0},
      '草丛支承(solid:false)跳过 → −z');
  w.set('10,24,19', api.B_TORCH); /* −z 支承也薄: 四邻全堵 */
  assert.strictEqual(Core.advBedSpot(10, 25, 20, g, fb), fb, '四邻全堵回落调用方位(原样引用)');
});

test('下沉包③ advTntTapStep: 短按点燃/按住转蓄力/面板期取消/无状态直过', () => {
  const st = (held) => ({x: 1, y: 2, z: 3, held});
  assert.deepStrictEqual(Core.advTntTapStep(null, false, false, 0.1), {state: null, act: null},
      '无状态直过');
  assert.deepStrictEqual(Core.advTntTapStep(st(0.1), false, true, 0.1), {state: null, act: null},
      '面板期取消不点燃(状态清)');
  let r = Core.advTntTapStep(st(0), true, false, 0.1);
  assert.ok(r.state && r.state.held === 0.1 && r.state.x === 1, '按住窗口内累计');
  assert.strictEqual(r.act, null, '窗口内无动作');
  r = Core.advTntTapStep(st(0.2), false, false, 0.01);
  assert.deepStrictEqual(r, {state: null, act: {ignite: true, x: 1, y: 2, z: 3}},
      '松手短按(累计 0.21 < 0.25)出点燃令(块在不在由壳验)');
  r = Core.advTntTapStep(st(0.25), false, false, 0.01);
  assert.strictEqual(r.act, null, '松手长按(0.26 ≥ 0.25)无令');
  assert.strictEqual(r.state, null, '状态照常消费');
  assert.strictEqual(Core.ADV_TNT_TAP_T, 0.25, '短按窗口常量 0.25s');
  r = Core.advTntTapStep(st(0.24), true, false, 0.02);
  assert.deepStrictEqual(r, {state: null, act: {mine: true}}, '按住跨 0.25s 转蓄力挖走回收');
});

test('下沉包④(红线) advCascadeLedger: 移动两格先原格后落格/移除链动作序/fell 与 quest 旗标', () => {
  const log = [];
  const sink = {
    mark: (x, y, z, id) => log.push(['mark', x, y, z, id]),
    sapling: (x, y, z) => log.push(['sap', x, y, z]),
    drop: (id, n) => log.push(['drop', id, n]),
    questMine: (id) => log.push(['quest', id]),
  };
  /* 移动项(落沙 D7): 记账两格且键序即契约——原格 0 在前, 落格 id 在后
     (确定性重放红线: 漏格/错序 → edits 逐格最后写赢口径下重进即错位) */
  let r = Core.advCascadeLedger([{x: 5, y: 20, z: 6, id: 8, to: {x: 5, y: 19, z: 6}}], false, sink);
  assert.deepStrictEqual(log, [['mark', 5, 20, 6, 0], ['mark', 5, 19, 6, 8]],
      '移动两格记账, 先原格后落格');
  assert.strictEqual(r.felled, false, '移动不置 fell(不掉落不喊话)');
  /* 移除项动作序: mark 0 → 树苗撤表 → 默认表掉落(保底) → quest 旗标门控 */
  log.length = 0;
  r = Core.advCascadeLedger([
    {x: 1, y: 25, z: 2, id: api.B_SAPLING},
    {x: 3, y: 25, z: 4, id: 5}, /* 原木(fell 旗标) */
    {x: 7, y: 25, z: 8, id: 2}, /* 泥土(保底掉泥土) */
  ], true, sink);
  assert.deepStrictEqual(log, [
    ['mark', 1, 25, 2, 0], ['sap', 1, 25, 2], ['drop', 'sapling', 1], ['quest', api.B_SAPLING],
    ['mark', 3, 25, 4, 0], ['drop', 'log', 1], ['quest', 5],
    ['mark', 7, 25, 8, 0], ['drop', 'dirt', 1], ['quest', 2],
  ], '同清单必同动作序(清单序驱动, 逐项 mark→撤表→掉落→任务)');
  assert.strictEqual(r.felled, true, '含原木(fell)置整树倒旗标(壳据此喊话)');
  /* quest=false(TNT 链): 任务挂点整段静默, 记账/掉落照走 */
  log.length = 0;
  Core.advCascadeLedger([{x: 3, y: 25, z: 4, id: 5}], false, sink);
  assert.deepStrictEqual(log, [['mark', 3, 25, 4, 0], ['drop', 'log', 1]],
      'TNT 链不进任务计数(P6: TNT 掀掉的不算)');
});

test('下沉包⑤(红线) advGrowMark: 足迹界限恰为 y..y+7 × ±2, 盒内非空才记', () => {
  const marks = [];
  const world = new Map();
  world.set('10,25,10', 5); /* 树干基(盒角 y 起点) */
  world.set('12,32,12', 7); /* 盒角(y+7, ±2) inclusive */
  world.set('13,25,10', 7); /* 越界 ±3 → 不扫 */
  world.set('10,33,10', 5); /* 越界 y+8 → 不扫 */
  Core.advGrowMark(10, 25, 10, (x, y, z) => world.get(x + ',' + y + ',' + z) || 0,
      (x, y, z, id) => marks.push([x, y, z, id]));
  assert.deepStrictEqual(marks, [[10, 25, 10, 5], [12, 32, 12, 7]],
      '盒内非空逐格记账, 界外不扫(y..y+7 / ±2 的粗扫界限=重进幂等关键)');
  /* 重进一致性: 记账键值即重放账本(同编辑序必同终态——树完整, 不复活半棵树) */
  const ledger = new Map(marks.map(([x, y, z, id]) => [x + ',' + y + ',' + z, id]));
  assert.strictEqual(ledger.get('10,25,10'), 5, '树干格入账');
  assert.ok(!ledger.has('13,25,10') && !ledger.has('10,33,10'), '界外格不入账(冗余记账只限盒内)');
});

test('下沉包⑥ advChestTake: 可堆叠 add 并堆/可耗损物整槽搬耐久不重铸/满包拒收箱格原样', () => {
  /* 可堆叠: 箱 40 煤取回并入包(20+40) */
  let chest = {size: 9, slots: Array(9).fill(null)};
  chest.slots[0] = {id: 'coal', n: 40};
  let inv = api.mkInventory();
  api.add(inv, 'coal', 20);
  assert.strictEqual(Core.advChestTake(chest, inv, 0), 'ok', '搬运成功');
  assert.strictEqual(api.count(inv, 'coal'), 60, '并堆入包');
  assert.strictEqual(chest.slots[0], null, '箱格清空');
  /* 可耗损物(工具): 连耐久整槽搬首个空位——不走 add(mkStack 会重铸满耐久) */
  chest = {size: 9, slots: Array(9).fill(null)};
  chest.slots[1] = {id: 'pick_iron', n: 1, dur: 111};
  inv = api.mkInventory();
  assert.strictEqual(Core.advChestTake(chest, inv, 1), 'ok');
  assert.deepStrictEqual({...inv.slots[0]}, {id: 'pick_iron', n: 1, dur: 111},
      '耐久原样 111(不重铸满 500)');
  assert.strictEqual(chest.slots[1], null, '箱格清空');
  /* 满包: 可堆叠物放不下 → 整摞留在箱里, 箱格原样 */
  chest = {size: 9, slots: Array(9).fill(null)};
  chest.slots[0] = {id: 'coal', n: 5};
  inv = api.mkInventory();
  for (let i = 0; i < api.INV_SLOTS; i++) inv.slots[i] = {id: 'stone', n: 64};
  assert.strictEqual(Core.advChestTake(chest, inv, 0), 'full', '满包拒收');
  assert.deepStrictEqual({...chest.slots[0]}, {id: 'coal', n: 5}, '箱格原样不动');
  /* 满包 + 可耗损物无空位: 同拒收 */
  chest.slots[0] = {id: 'shears', n: 1, dur: 30};
  assert.strictEqual(Core.advChestTake(chest, inv, 0), 'full', '无空位整槽搬也拒收');
  /* 空槽: 无动作 */
  assert.strictEqual(Core.advChestTake({size: 9, slots: Array(9).fill(null)}, api.mkInventory(), 3),
      'empty', '空槽返 empty(壳据此不 toast)');
});

test('下沉包⑦ advExplodeCells: 半径界/TNT 链式点燃不破坏/树苗撤表/掷骰 rand 注入', () => {
  const ignite = []; const edits = []; const saps = []; const drops = [];
  const sink = {
    ignite: (x, y, z) => ignite.push([x, y, z]),
    edit: (x, y, z) => edits.push([x, y, z]),
    sapling: (x, y, z) => saps.push([x, y, z]),
    drop: (id, n) => drops.push([id, n]),
  };
  /* 假世界(爆心 0,0,0, 半径 3.5): (3,1,1) 格心距 √(2.5²+0.5²+0.5²)≈2.6 界内;
     (3,3,3) 格心距 √(3×2.5²)≈4.33 越界——立方角天然出球 */
  const w = new Map();
  w.set('3,1,1', 3); /* 石头: 界内破坏 */
  w.set('3,3,3', 3); /* 立方角: 越界不进遍历 */
  w.set('2,0,0', api.B_TNT); /* 圈内 TNT: 只点燃不破坏 */
  w.set('1,0,0', api.B_SAPLING); /* 树苗: 破坏+撤表 */
  const read = (x, y, z) => w.get(x + ',' + y + ',' + z) || 0;
  Core.advExplodeCells(0, 0, 0, read, sink, () => 0); /* rand 恒 0: 70% 门槛必中签 */
  assert.deepStrictEqual(ignite, [[2, 0, 0]], '圈内 TNT 只链式点燃不走破坏链');
  assert.ok(edits.some((e) => e[0] === 1 && e[1] === 0 && e[2] === 0) &&
      edits.some((e) => e[0] === 3 && e[1] === 1 && e[2] === 1), '界内可采集格逐块破坏');
  assert.ok(!edits.some((e) => e[0] === 3 && e[1] === 3 && e[2] === 3), '立方角越界不破坏(球半径判据)');
  assert.ok(!edits.some((e) => e[0] === 2 && e[1] === 0 && e[2] === 0), 'TNT 格不进 edit');
  assert.deepStrictEqual(saps, [[1, 0, 0]], '掀掉的树苗撤计时');
  assert.ok(drops.some((d) => d[0] === 'sapling'), '掉落经 advTntRoll(rand 注入恒中签)');
  /* rand 恒 0.99: 门槛不中 → 只碎不掉 */
  drops.length = 0;
  Core.advExplodeCells(0, 0, 0, read, sink, () => 0.99);
  assert.strictEqual(drops.length, 0, '不中签只碎不掉(D4 掉落率 70%)');
  /* 同 read+sink+rand 重放: 动作序逐条一致(确定性重放红线) */
  const snap = () => JSON.stringify([ignite, edits, saps, drops]);
  ignite.length = 0; edits.length = 0; saps.length = 0; drops.length = 0;
  Core.advExplodeCells(0, 0, 0, read, sink, () => 0);
  const a = snap();
  ignite.length = 0; edits.length = 0; saps.length = 0; drops.length = 0;
  Core.advExplodeCells(0, 0, 0, read, sink, () => 0);
  assert.strictEqual(snap(), a, '同输入必同动作序(遍历序 dx→dy→dz 即契约)');
});

test('下沉包⑦b advTntWave: 水平半径+垂距过滤 · 线性衰减伤害与击退向量 · 尸体不计', () => {
  const mk = (x, y, z, extra) => Object.assign({pos: {x, y, z}, dead: false, gone: false}, extra || {});
  /* 爆心格 (0,0,0) → 心 (0.5,0.5,0.5) */
  const mobs = [
    mk(2.5, 0.5, 0.5), /* 距 2.0: 界内 */
    mk(4.4, 0.5, 0.5), /* 距 3.9: 界内边缘 */
    mk(6, 0.5, 0.5), /* 距 5.5: 越水平界 */
    mk(0.5, 5.5, 0.5), /* 垂距 5 > 3: 越垂直界 */
    mk(0.5, 0.5, 0.5, {dead: true}), /* 尸体不计 */
    mk(0.5, 0.5, 0.5, {gone: true}), /* 已移除不计 */
  ];
  const out = Core.advTntWave(mobs, 0, 0, 0);
  assert.strictEqual(out.length, 2, '只圈内存活怪入清单');
  assert.strictEqual(out[0].m, mobs[0], '实体引用原样带回(壳喂 Mobs.hit)');
  assert.strictEqual(out[0].dmg, Core.advTntDmg(2.0), '伤害 = 线性衰减(距 2.0)');
  assert.ok(Math.abs(out[0].kdx - 2) < 1e-9 && Math.abs(out[0].kdz) < 1e-9, '击退向量 = 爆心指向怪');
  assert.strictEqual(out[1].dmg, Core.advTntDmg(3.9), '边缘伤害 = 衰减到 12 档');
});

test('下沉包⑧ advAmbleStep: 递减续期不掷随机/到期三掷 dir→t→walk(次序锁)/在走概率严小于', () => {
  let n = 0;
  const rnd = () => {
    n++; return 0.5;
  };
  assert.deepStrictEqual(Core.advAmbleStep(2, 1.2, true, 0.1, rnd), {t: 1.9, dir: 1.2, walk: true},
      '未到期只递减, 方向/在走原样续期');
  assert.strictEqual(n, 0, '未到期不掷随机');
  assert.deepStrictEqual(Core.advAmbleStep(0.1, 0, false, 0.2, rnd),
      {t: 3.5, dir: 0.5 * Math.PI * 2, walk: true}, '到期重掷: dir=0.5·2π · t=2+0.5·3 · walk(0.5<0.6)');
  assert.strictEqual(n, 3, '恰三掷(方向/时长/在走)');
  assert.strictEqual(Core.ADV_HERD_AMBLE_WALK_P, 0.6, '在走概率常量(六成在走四成吃草)');
  const pick = (a) => {
    let i = 0;
    return () => a[i++];
  };
  assert.strictEqual(Core.advAmbleStep(0.05, 0, false, 0.05, pick([0, 0, 0.59])).walk, true,
      '第三掷 0.59 < 0.6 → 在走');
  assert.strictEqual(Core.advAmbleStep(0.05, 0, false, 0.05, pick([0, 0, 0.6])).walk, false,
      '恰 0.6 站着吃草(严小于口径)');
  assert.deepStrictEqual(Core.advAmbleStep(0.05, 0, false, 0.05, pick([0, 0.2, 0])).t, 2.6,
      '时长 = 2 + rnd·3(2~5s 窗口)');
});

/* ============ 自壳测副本迁入的纯函数簇(adventure-mode.test.js 删重复) ============ */

test('挥击伤害全表: 手持工具按 D9 表取值(剑镐斧锹四阶), 空手/非工具 3', () => {
  const D9 = {sword: [7, 9, 11, 13], pick: [3, 4, 6, 8], axe: [5, 6, 8, 10], shovel: [2, 3, 4, 5]};
  const tiers = ['wood', 'stone', 'iron', 'diamond'];
  for (const kind of Object.keys(D9)) {
    tiers.forEach((t, i) => assert.strictEqual(Core.advSwingDmg(kind + '_' + t), D9[kind][i],
        kind + ' ' + t + ' = ' + D9[kind][i] + '(设计稿 D9 表)'));
  }
  assert.strictEqual(Core.advSwingDmg(''), Core.ADV_FIST_DMG, '空手 3');
  assert.strictEqual(Core.advSwingDmg('coal'), Core.ADV_FIST_DMG, '非工具物品当空手 3');
});

test('击杀掉落清单变体: 加成与稀有都掷中/骷髅保底骨头/未收录怪种空清单', () => {
  const m = {type: 'zombie', pos: {x: 10, y: 25, z: 20}};
  const both = Core.advDeathDrops(m, () => 0.01);
  assert.strictEqual(both[0].id, 'rotten_flesh');
  assert.strictEqual(both[0].n, 2, '50% 加成 +1');
  assert.strictEqual(both[1].id, 'iron_ingot');
  assert.strictEqual(both[1].n, 1, '稀有 5% 铁锭 +1');
  assert.strictEqual(both[1].y, 25.8, '掉落点 = 尸体落点 y+0.8(碎块中蹦出)');
  const sk = Core.advDeathDrops({type: 'skeleton', pos: {x: 0, y: 24, z: 0}}, () => 0.99);
  assert.deepStrictEqual(sk.map((s) => [s.id, s.n]), [['bone', 1]], '骷髅保底骨头');
  /* 2026-11-01 按族补齐后 dragon 有掉落(金锭+必得钻石)——「真实键无条目」仅剩 mix 伪类型 */
  assert.deepStrictEqual(Core.advDeathDrops({type: 'mix', pos: {x: 0, y: 10, z: 0}}, () => 0.5), [],
      '掉落表没写就是没有(不抛错)');
});

test('放置合法性全簇: 实心贴面/thin 只放实心顶+墙火把贴墙/树苗限草地泥土/叠放与无效输入拒', () => {
  const chk = Core.advPlaceCheck;
  const side = chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, 2, 1, 0);
  assert.ok(side.ok, '泥土放草地顶面 ok');
  assert.deepStrictEqual([side.x, side.y, side.z], [10, 25, 10], '落点 = 命中格 + 面法线');
  assert.ok(chk({x: 10, y: 24, z: 10, nx: 1, ny: 0, nz: 0}, 2, 1, 0).ok, '实心块贴侧面也可');
  assert.strictEqual(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, 2, 1, 5).ok, false,
      '目标位已有方块 → 拒(叠放)');
  assert.ok(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, api.B_TORCH, 1, 0).ok, '火把放草地顶面 ok');
  assert.ok(chk({x: 10, y: 24, z: 10, nx: 1, ny: 0, nz: 0}, api.B_TORCH, 1, 0).ok,
      '墙火把: 火把贴实心侧面 ok(wall 旗标)');
  assert.strictEqual(chk({x: 10, y: 24, z: 10, nx: 0, ny: 0, nz: 1}, api.B_TORCH, api.B_GRASS_TUFT, 0).ok,
      false, '火把贴草丛侧面 → 拒(solid:false 当不了支承)');
  assert.strictEqual(chk({x: 10, y: 25, z: 10, nx: 0, ny: 1, nz: 0}, api.B_TORCH, api.B_GRASS_TUFT, 0).ok,
      false, '草丛(solid:false)顶上放火把 → 拒');
  assert.ok(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, api.B_SAPLING, 1, 0).ok, '树苗放草地 ok');
  assert.ok(chk({x: 10, y: 23, z: 10, nx: 0, ny: 1, nz: 0}, api.B_SAPLING, 2, 0).ok, '树苗放泥土 ok');
  assert.strictEqual(chk({x: 10, y: 22, z: 10, nx: 0, ny: 1, nz: 0}, api.B_SAPLING, 3, 0).ok, false,
      '树苗放石头上 → 拒');
  assert.strictEqual(chk({x: 10, y: 24, z: 10, nx: 0, ny: 0, nz: 1}, api.B_SAPLING, 1, 0).ok, false,
      '树苗贴侧面 → 拒');
  assert.strictEqual(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, 9999, 1, 0).ok, false,
      '未注册方块 id → 拒');
  assert.strictEqual(chk(null, 2, 1, 0).ok, false, '无命中 → 拒');
});

test('覆盖放置(用户拍板 2026-10-28): 命中 replaceable 薄块 → 落点=被点格本身盖掉; thin 新块支承认正下方', () => {
  const chk = Core.advPlaceCheck;
  /* 实心新块覆盖: 即便法线侧落点非空气也放(旧路径会拒/架半空) */
  const rep = chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, 2, api.B_GRASS_TUFT, 3);
  assert.ok(rep.ok, '泥土命中草丛: 覆盖 ok(法线侧叠放拒不适用于覆盖)');
  assert.deepStrictEqual([rep.x, rep.y, rep.z], [10, 24, 10], '覆盖落点 = 被点格本身');
  const wall = chk({x: 10, y: 24, z: 10, nx: 1, ny: 0, nz: 0}, 2, api.B_TORCH, 3);
  assert.ok(wall.ok, '泥土命中墙火把: 覆盖 ok(新块贴墙不悬空)');
  assert.deepStrictEqual([wall.x, wall.y, wall.z], [10, 24, 10], '火把覆盖落点 = 被点格本身');
  /* thin 新块覆盖(拿火把点花草): 支承=被覆盖格正下方(belowId), 面法线路径不适用 */
  assert.ok(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, api.B_TORCH, api.B_GRASS_TUFT, 0, 1).ok,
      '火把覆盖草丛: 正下方草地块(实心) ok');
  assert.strictEqual(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, api.B_TORCH, api.B_GRASS_TUFT, 0, 0).ok,
      false, '火把覆盖草丛: 正下方悬空 → 拒');
  assert.ok(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, api.B_SAPLING, api.B_GRASS_TUFT, 0, 1).ok,
      '树苗覆盖草丛: 正下方草地 ok');
  assert.strictEqual(chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, api.B_SAPLING, api.B_GRASS_TUFT, 0, 3).ok,
      false, '树苗覆盖草丛: 正下方石头 → 拒(限草地/泥土 D7)');
  /* 非覆盖族(thin 但无旗标): 走原路径——庄稼/家具防误盖 */
  const wheat = chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, 2, api.B_WHEAT_3, 0);
  assert.ok(wheat.ok, '泥土命中熟麦: 不覆盖(庄稼保护), 走原路径放法线侧');
  assert.deepStrictEqual([wheat.x, wheat.y, wheat.z], [10, 25, 10],
      '麦走原路径: 落点 = 命中格 + 面法线(旧行为)');
  const bedHit = chk({x: 10, y: 24, z: 10, nx: 0, ny: 1, nz: 0}, 2, api.B_BED, 3);
  assert.strictEqual(bedHit.ok, false, '泥土命中床: 不覆盖且法线侧非空气 → 拒(家具防误盖)');
});

test('T-H04 腐肉注册表改写: food 4/sat 0.8/sick 0.8(对齐正典, spec §4.3/D6) — 旧 food=2「无饥饿 debuff」口径退役', () => {
  assert.strictEqual(api.ITEMS.rotten_flesh.food, 4, '腐肉 food 4(2→4 对齐正典, 票面注)');
  assert.strictEqual(api.ITEMS.rotten_flesh.sat, 0.8, '腐肉 sat 0.8(research §7 参照值行)');
  assert.strictEqual(api.ITEMS.rotten_flesh.sick, 0.8, '腐肉 sick 0.8 概率(命中一次性 +HUNGER.sickExh, 掷骰 rnd 注入, D6)');
});

test('树苗计时第二轮: 到期逐轮出清单直至 Map 清空', () => {
  const map = new Map([
    ['10,25,10', {x: 10, y: 25, z: 10, left: 0.5}],
    ['20,25,20', {x: 20, y: 25, z: 20, left: 3}],
  ]);
  const out = Core.advSapDue(map, 1.0);
  assert.strictEqual(out.length, 1, '只有到期的进清单');
  assert.strictEqual(out[0].x, 10, '到期项坐标完整');
  assert.ok(!map.has('10,25,10'), '到期项移出计时 Map');
  assert.strictEqual(map.get('20,25,20').left, 2, '未到期递减留队');
  const out2 = Core.advSapDue(map, 2.0);
  assert.strictEqual(out2.length, 1, '第二轮到期出清单');
  assert.strictEqual(map.size, 0, 'Map 清空');
});

test('站点判定补充: 按 id 过滤/贴身/两站点并存/空缓存', () => {
  const near = Core.advNearStation;
  const sts = [{x: 10, y: 25, z: 10, id: api.B_CRAFT}, {x: 30, y: 25, z: 30, id: api.B_FURNACE}];
  assert.strictEqual(near(sts, 10.5, 10.5, 4, api.B_CRAFT), true, '贴身解锁');
  assert.strictEqual(near(sts, 10.5, 10.5, 4, api.B_FURNACE), false,
      '按 id 过滤: 工作台位点不点亮熔炉判定');
  assert.strictEqual(near(sts, 33.5, 30.5, 4, api.B_FURNACE), true, '熔炉位点命中(两种站点并存)');
  assert.strictEqual(near([], 10, 10, 4, api.B_CRAFT), false, '空缓存(一个站点都没放过)');
});

test('TNT 掷骰补充: 中签后掉落表原样掷(保底+概率)/tnt 旗标守卫恒空手', () => {
  const roll = (id, r) => [...Core.advTntRoll(id, r).map((d) => [d.id, d.n])];
  assert.deepStrictEqual(roll(7, () => 0).map((e) => e[0]), ['sapling', 'apple', 'stick'],
      '树叶中签后 rollBlockDrop 原样掷(rand 恒 0 → 三样概率全中, 无保底)');
  assert.strictEqual(roll(api.B_TNT, () => 0).length, 0,
      'tnt 旗标守卫恒空手(不自掉, D3 与 drop 字段解耦)');
});

test('TNT 衰减补充: 中途 24 与波及边缘 12(线性内插)', () => {
  assert.strictEqual(Core.advTntDmg(0), Core.ADV_TNT_DMG_HI, '爆心 30');
  assert.strictEqual(Core.advTntDmg(1.5), 24, '中途线性衰减 24');
  assert.strictEqual(Core.advTntDmg(4.5), Core.ADV_TNT_DMG_LO, '波及边缘 12');
  assert.strictEqual(Core.advTntDmg(9), Core.ADV_TNT_DMG_LO, '越界钳制(调用方已按半径过滤)');
});

/* ============ 门与玻璃板政策(docs/door-window-design.md §3, 全走注入 seam) ============ */

test('门身份: advIsDoor 认四态 id, 不认玻璃板/普通方块', () => {
  assert.strictEqual(Core.advIsDoor(api.B_DOOR), true);
  assert.strictEqual(Core.advIsDoor(api.B_DOOR_OPEN), true);
  assert.strictEqual(Core.advIsDoor(api.B_DOOR_TOP), true);
  assert.strictEqual(Core.advIsDoor(api.B_DOOR_TOP_OPEN), true);
  assert.strictEqual(Core.advIsDoor(api.B_GLASS_PANE), false, '玻璃板不是门(不进开关链)');
  assert.strictEqual(Core.advIsDoor(api.B_CRAFT), false);
});

test('advDoorSiteOk: 两格空气+下方实心 → 闭合态对; 空中/占用/玩家在门框 → 拒', () => {
  const world = {}; /* read 桩: key 'x,y,z' → id */
  const rd = (x, y, z) => (world[x + ',' + y + ',' + z] || 0);
  const P = {x: 10.5, y: 25, z: 10.5};
  world['20,24,20'] = 3; /* 泥土支撑(站点校验要求下方实心, 级联 isSupport 同判据) */
  const ok = Core.advDoorSiteOk(rd, P, 20, 25, 20);
  assert.deepStrictEqual(ok, {ok: true, cells: [{x: 20, y: 25, z: 20, id: api.B_DOOR},
    {x: 20, y: 26, z: 20, id: api.B_DOOR_TOP}]}, '空气+泥土支撑 → 闭合态对(63/64)');
  world['20,26,20'] = 3; /* 上格被石头占 */
  assert.deepStrictEqual(Core.advDoorSiteOk(rd, P, 20, 25, 20), {ok: false, reason: 'blocked'}, '上格非空气 → 拒');
  delete world['20,26,20'];
  world['20,24,20'] = 0; /* 下方挖空 */
  assert.deepStrictEqual(Core.advDoorSiteOk(rd, P, 20, 25, 20), {ok: false, reason: 'nosupport'}, '下方非实心 → 拒');
  world['20,24,20'] = 3; /* 恢复支撑(下一用例要走到玩家占位分支) */
  world['10,24,10'] = 3; /* 玩家脚下的门位也要有支撑, 才能走到 inside 分支 */
  assert.deepStrictEqual(Core.advDoorSiteOk(rd, P, 10, 25, 10), {ok: false, reason: 'inside'}, '玩家站门框 → 拒');
});

test('advDoorTogglePlan: 下/上半命中都定位下半 · 关↔开成对换 id · 玩家站门洞拒关不拒开', () => {
  const world = {};
  const rd = (x, y, z) => (world[x + ',' + y + ',' + z] || 0);
  const P = {x: 10.5, y: 25, z: 10.5}; /* 远处玩家(占位拒关用例另用 Pin) */
  world['40,25,40'] = api.B_DOOR; world['40,26,40'] = api.B_DOOR_TOP;
  const plan = Core.advDoorTogglePlan(rd, api.B_DOOR, P, 40, 25, 40);
  assert.strictEqual(plan.ok, true);
  assert.strictEqual(plan.open, true, '关门 → 开');
  assert.deepStrictEqual(plan.writes.map((w) => [w.x, w.y, w.z, w.id]),
      [[40, 25, 40, api.B_DOOR_OPEN], [40, 26, 40, api.B_DOOR_TOP_OPEN]], '两格成对 65/66');
  /* 点上半(命中格 y=26)同样定位下半 —— 桩世界翻到开态再点 */
  world['40,25,40'] = api.B_DOOR_OPEN; world['40,26,40'] = api.B_DOOR_TOP_OPEN;
  const plan2 = Core.advDoorTogglePlan(rd, api.B_DOOR_TOP_OPEN, P, 40, 26, 40);
  assert.strictEqual(plan2.open, false, '开门 → 关');
  assert.deepStrictEqual(plan2.writes.map((w) => w.id), [api.B_DOOR, api.B_DOOR_TOP], '开 → 关(点上半同款)');
  /* 玩家站门洞: 拒关不拒开 */
  const Pin = {x: 40.5, y: 25, z: 40.5};
  world['40,25,40'] = api.B_DOOR_OPEN; world['40,26,40'] = api.B_DOOR_TOP_OPEN;
  assert.deepStrictEqual(Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, Pin, 40, 25, 40),
      {ok: false, reason: 'occupied'}, '关门有人 → 拒');
  assert.strictEqual(Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, Pin, 40, 25, 40).reason, 'occupied');
  world['40,25,40'] = api.B_DOOR; world['40,26,40'] = api.B_DOOR_TOP;
  assert.strictEqual(Core.advDoorTogglePlan(rd, api.B_DOOR, Pin, 40, 25, 40).ok, true, '开门不查人');
  /* 半扇残门(上半在下半不在): 无从开关 */
  world['40,25,40'] = 0;
  assert.deepStrictEqual(Core.advDoorTogglePlan(rd, api.B_DOOR_TOP, P, 40, 26, 40),
      {ok: false, reason: 'half'}, '下半缺失 → half');
});

test('advDoorTogglePlan: 双开耦合(2026-10-28, 2026-11-04 四向修订) — x 向相邻门随动同开同关 · 随动列占位拒关 · 异态零冗余写入', () => {
  const world = {};
  const rd = (x, y, z) => (world[x + ',' + y + ',' + z] || 0);
  const P = {x: 10.5, y: 25, z: 10.5};
  /* 两扇并排(40/41 列)全关: 点左扇 → 两扇四格一起开 */
  world['40,25,40'] = api.B_DOOR; world['40,26,40'] = api.B_DOOR_TOP;
  world['41,25,40'] = api.B_DOOR; world['41,26,40'] = api.B_DOOR_TOP;
  const plan = Core.advDoorTogglePlan(rd, api.B_DOOR, P, 40, 25, 40);
  assert.strictEqual(plan.ok, true);
  assert.deepStrictEqual(plan.writes.map((w) => [w.x, w.y, w.z, w.id]), [
    [40, 25, 40, api.B_DOOR_OPEN], [40, 26, 40, api.B_DOOR_TOP_OPEN],
    [41, 25, 40, api.B_DOOR_OPEN], [41, 26, 40, api.B_DOOR_TOP_OPEN],
  ], '双开随动: 四格成对换开态(本列在前, 随动列在后)');
  /* 全开态点右扇 → 两扇一起关(随动列=西邻) */
  world['40,25,40'] = api.B_DOOR_OPEN; world['40,26,40'] = api.B_DOOR_TOP_OPEN;
  world['41,25,40'] = api.B_DOOR_OPEN; world['41,26,40'] = api.B_DOOR_TOP_OPEN;
  const plan2 = Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, P, 41, 25, 40);
  assert.strictEqual(plan2.open, false);
  assert.deepStrictEqual(plan2.writes.map((w) => [w.x, w.y, w.z, w.id]), [
    [41, 25, 40, api.B_DOOR], [41, 26, 40, api.B_DOOR_TOP],
    [40, 25, 40, api.B_DOOR], [40, 26, 40, api.B_DOOR_TOP],
  ], '双开随动: 四格成对换关态');
  /* 玩家站右扇门洞点左扇关门 → 拒(随动列占位同查) */
  const Pin = {x: 41.5, y: 25, z: 40.5};
  assert.strictEqual(
      Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, Pin, 40, 25, 40).reason, 'occupied',
      '随动列有人 → 拒关');
  /* 异态零写入: 左开右关, 点左扇关门——右扇已在目标态(净效果两扇同关, 一步同态) */
  world['40,25,40'] = api.B_DOOR_OPEN; world['40,26,40'] = api.B_DOOR_TOP_OPEN;
  world['41,25,40'] = api.B_DOOR; world['41,26,40'] = api.B_DOOR_TOP;
  const plan3 = Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, P, 40, 25, 40);
  assert.deepStrictEqual(plan3.writes.map((w) => w.x), [40, 40], '对侧已在目标态: 零冗余写入');
  /* 单扇无邻居: 只有两格(既有口径零变化) */
  world['41,25,40'] = 0; world['41,26,40'] = 0;
  const plan4 = Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, P, 40, 25, 40);
  assert.strictEqual(plan4.writes.length, 2, '单扇不耦合');
});

test('advDoorTogglePlan: 四向耦合(2026-11-04) — 沿 z 并排双门 z±1 随动同开同关 · 随动列占位拒关 · L 角两向都随动', () => {
  const world = {};
  const rd = (x, y, z) => (world[x + ',' + y + ',' + z] || 0);
  const P = {x: 10.5, y: 25, z: 10.5};
  /* 南北墙双门形态: 两扇沿 z 并排(40/41 行), 点北扇 → 两扇四格一起开
     (此前只扫 x±1, 沿 z 摆的双门各开各的 = 用户实测「门依然有问题」根因之一) */
  world['40,25,40'] = api.B_DOOR; world['40,26,40'] = api.B_DOOR_TOP;
  world['40,25,41'] = api.B_DOOR; world['40,26,41'] = api.B_DOOR_TOP;
  const plan = Core.advDoorTogglePlan(rd, api.B_DOOR, P, 40, 25, 40);
  assert.strictEqual(plan.ok, true);
  assert.deepStrictEqual(plan.writes.map((w) => [w.x, w.y, w.z, w.id]), [
    [40, 25, 40, api.B_DOOR_OPEN], [40, 26, 40, api.B_DOOR_TOP_OPEN],
    [40, 25, 41, api.B_DOOR_OPEN], [40, 26, 41, api.B_DOOR_TOP_OPEN],
  ], 'z 向随动: 南北墙双门四格成对换开态');
  /* 全开态点南扇上半(命中上半定位下半同款) → 一起关 */
  world['40,25,40'] = api.B_DOOR_OPEN; world['40,26,40'] = api.B_DOOR_TOP_OPEN;
  world['40,25,41'] = api.B_DOOR_OPEN; world['40,26,41'] = api.B_DOOR_TOP_OPEN;
  const plan2 = Core.advDoorTogglePlan(rd, api.B_DOOR_TOP_OPEN, P, 40, 26, 41);
  assert.strictEqual(plan2.open, false);
  assert.deepStrictEqual(plan2.writes.map((w) => w.z), [41, 41, 40, 40], 'z 向随动: 点南扇一起关');
  /* 玩家站南扇门洞点北扇关门 → 拒(z 向随动列占位同查) */
  const Pin = {x: 40.5, y: 25, z: 41.5};
  assert.strictEqual(Core.advDoorTogglePlan(rd, api.B_DOOR_OPEN, Pin, 40, 25, 40).reason,
      'occupied', 'z 向随动列有人 → 拒关');
  /* L 角: 东邻与北邻各一扇 → 两向随动列都写入(点角门三扇齐动) */
  world['40,25,41'] = 0; world['40,26,41'] = 0;
  world['40,25,40'] = api.B_DOOR; world['40,26,40'] = api.B_DOOR_TOP;
  world['41,25,40'] = api.B_DOOR; world['41,26,40'] = api.B_DOOR_TOP;
  world['40,25,39'] = api.B_DOOR; world['40,26,39'] = api.B_DOOR_TOP;
  const plan3 = Core.advDoorTogglePlan(rd, api.B_DOOR, P, 40, 25, 40);
  assert.strictEqual(plan3.writes.length, 6, 'x 向与 z 向随动列都写入');
});

/* 门配对破坏计划三态: 已迁 test/paired-block-core.test.js(配对方块行注册表,
   2026-11-04 架构评审候选①——advDoorBreakPlan 随迁, drops 统一形状在彼处) */

/* ============ 门号段存档迁移(2026-10-28 关门能穿/开门挡路根因修复) ============ */

test('advDoorIdsMigrate: 旧档(63 铁证)三代档形全移位 63~67→+1, 窗外 id 原样', () => {
  /* 一代老档: 裸 edits 数组(关门 63/64 + 开门 65/66 + 玻璃板 67 + 窗外对照) */
  const g1 = {edits: [['1,24,1', 63], ['2,24,2', 64], ['3,25,3', 65], ['4,25,4', 66],
    ['5,25,5', 67], ['6,25,6', 35], ['7,25,7', 0], ['8,25,8', {id: 24, lv: 2}]]};
  Core.advDoorIdsMigrate(g1);
  assert.deepStrictEqual(g1.edits.map((e) => e[1]),
      [64, 65, 66, 67, 68, 35, 0, {id: 24, lv: 2}], '门段 +1, 熄门/空气/流体不动');
  /* 现行分桶对象 + 二代顶层 netherEdits 同迁 */
  const g2 = {edits: {home: [['1,24,1', 63]], desert: [['9,24,9', 67]], nether: []},
    netherEdits: [['2,20,2', 63]]};
  Core.advDoorIdsMigrate(g2);
  assert.strictEqual(g2.edits.home[0][1], 64, 'home 桶移位');
  assert.strictEqual(g2.edits.desert[0][1], 68, '远征图桶移位');
  assert.strictEqual(g2.netherEdits[0][1], 64, '二代顶层 nether 账移位');
  /* 流体格 {id,lv} 形状窗口内兜底(窗口内本无流体, 形状对齐 fluidCell) */
  const g3 = {edits: [['1,24,1', {id: 63, lv: 2}]]};
  Core.advDoorIdsMigrate(g3);
  assert.deepStrictEqual(g3.edits[0][1], {id: 64, lv: 2}, '流体格形状同移');
});

test('advDoorIdsMigrate: 新档(64~68 合法在档, 无 63)不误移', () => {
  const fresh = {edits: {home: [['1,24,1', 64], ['2,24,2', 65], ['3,25,3', 66],
    ['4,25,4', 67], ['5,25,5', 68]]}};
  const before = JSON.stringify(fresh);
  Core.advDoorIdsMigrate(fresh);
  assert.strictEqual(JSON.stringify(fresh), before, '无 63 → 原样(盲移会把现行门 id 推错一段)');
});

test('advDoorIdsMigrate: 幂等 —— 移位后 63 清零, 二次调用不再触发', () => {
  const sv = {edits: [['1,24,1', 63], ['2,24,2', 66]]};
  Core.advDoorIdsMigrate(sv);
  assert.deepStrictEqual(sv.edits.map((e) => e[1]), [64, 67], '首次移位');
  const once = JSON.stringify(sv);
  Core.advDoorIdsMigrate(sv);
  assert.strictEqual(JSON.stringify(sv), once, '二次调用原样(落盘 _v:2 后同款不再进链; v3 起链只留门号段步, 蓝 ADR 0026)');
});

test('advDoorIdsStale: 63 出现任一账本即旧档; 异形/空档与开门-only 保守不触发', () => {
  assert.strictEqual(Core.advDoorIdsStale({edits: [['1,24,1', 63]]}), true, '一代裸数组');
  assert.strictEqual(Core.advDoorIdsStale({edits: {nether: [['1,20,1', 63]]}, netherEdits: []}), true, '分桶对象');
  assert.strictEqual(Core.advDoorIdsStale({edits: [['1,24,1', 65], ['2,24,2', 66]]}), false,
      '开门-only 旧档无 63: 宁漏移不误移(已知局限, 注释即契约)');
  assert.strictEqual(Core.advDoorIdsStale(null), false, '空档不抛');
  assert.strictEqual(Core.advDoorIdsStale({}), false, '半形档不抛');
});

test('迁移接线源文本守门: advWorldSlot schema version:3 + migrate 只留门号段步 + encode 写布局记录 + decode 首句对账(ADR 0026)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'modes', 'adventure.js'), 'utf8');
  const i = src.indexOf('SyncDB.slot(ADV_WORLD_KEY');
  assert.ok(i >= 0, '世界档槽在档');
  /* 窗口盖全槽(v3 加布局记录与对账后槽体加长约 5000 字符; 蓝 §6.4/陷阱 10:
     窗口改义必须核是否仍盖到 decode) */
  const head = src.slice(i, i + 6500);
  assert.ok(/version: 3/.test(head), 'schema version 3 漂移即红(布局记录代标锚点, ADR 0026)');
  assert.ok(/from === 1 \? advDoorIdsMigrate\(s\) : s/.test(head),
      'migrate 链只留门号段步(from === 1; 原 >= 1 在 v3 下会让 2→3 步重跑全账扫描)漂移即红');
  assert.ok(/layout: SaveMigration\.stamp\(/.test(head),
      'encode 末尾写布局记录(SaveMigration.stamp 唯一写档出口)漂移即红');
  assert.ok(/const s = SaveMigration\.adv\(sv, /.test(head),
      'decode 首句对账(SaveMigration.adv(sv, cur))漂移即红——对账只能住槽 schema(蓝 §4.4 陷阱 3)');
  /* decode 体零 sv. 直读(八坐标键必须全读对账产物 s, 漏改一处即漏迁一键);
     体界 = decode: 锚起、至槽收口(行首 }); 首现——decode 块体内对账首句收口
     与 return 段均无行首 }); 序列, 切界覆盖 return 15 键全段; 评审保留项 1
     修正: 原锚 indexOf('});', iDec) 首命中落在对账首句调用收口, return 体
     不在断言区间(消息声称与抓红面不符) */
  const iDec = src.indexOf('decode:', i);
  assert.ok(iDec > i, 'decode 锚在槽内');
  const iEnd = src.indexOf('\n});', iDec);
  assert.ok(iEnd > iDec, '槽收口锚在 decode 之后');
  const decBody = src.slice(iDec, iEnd);
  assert.ok(decBody.length < 6000, 'decode 体界取到(锚错位即红)');
  assert.ok(!/\bsv\./.test(decBody),
      'decode 体零 sv. 直读(对账产物 s 统一进键, 蓝 §4.4/陷阱 2)');
});

/* ============ 农田链判定与配方解锁(farm-and-recipe 设计稿 D2/D3) ============ */

test('农田四判定: 锄(草地/泥土+上方空)/种(耕地+上方空)/长(42→43→44→45→0)/催(0~2 阶)', () => {
  /* 锄地: 草地(1)/泥土(2)可垦, 上方有块不可(播种位), 耕地/石头不可再锄 */
  assert.strictEqual(Core.advHoeOk(1, 0), true, '草地可垦');
  assert.strictEqual(Core.advHoeOk(2, 0), true, '泥土可垦');
  assert.strictEqual(Core.advHoeOk(1, api.B_WHEAT_0), false, '上方有块不可垦(播种位被占)');
  assert.strictEqual(Core.advHoeOk(api.B_FARMLAND, 0), false, '耕地不可再锄');
  assert.strictEqual(Core.advHoeOk(3, 0), false, '石头不可垦');
  /* 播种: 只认耕地且上方空 */
  assert.strictEqual(Core.advPlantOk(api.B_FARMLAND, 0), true, '耕地可播');
  assert.strictEqual(Core.advPlantOk(api.B_FARMLAND, api.B_WHEAT_0), false, '已有苗不可再播');
  assert.strictEqual(Core.advPlantOk(1, 0), false, '草地不可直播(两步正典: 先锄后种)');
  /* 生长: 阶段线性推进, 成熟/非麦格无下一步 */
  assert.strictEqual(Core.advWheatNext(api.B_WHEAT_0), api.B_WHEAT_1, '麦苗0→1');
  assert.strictEqual(Core.advWheatNext(api.B_WHEAT_1), api.B_WHEAT_2, '麦苗1→2');
  assert.strictEqual(Core.advWheatNext(api.B_WHEAT_2), api.B_WHEAT_3, '麦苗2→熟');
  assert.strictEqual(Core.advWheatNext(api.B_WHEAT_3), 0, '成熟无下一步');
  assert.strictEqual(Core.advWheatNext(0), 0, '空气无下一步');
  /* 催熟: 未熟三阶可催, 成熟/空气不可 */
  assert.strictEqual(Core.advRipenOk(api.B_WHEAT_0), true, '0 阶可催');
  assert.strictEqual(Core.advRipenOk(api.B_WHEAT_2), true, '2 阶可催');
  assert.strictEqual(Core.advRipenOk(api.B_WHEAT_3), false, '成熟不可催');
  assert.strictEqual(Core.advRipenOk(0), false, '空气不可催');
  assert.strictEqual(Core.ADV_WHEAT_GROW, 20, '每阶段 20s(D7, 与树苗同拍)');
});

test('配方解锁表(D2): 三谓词读 counts 记账键, 键序稳定, 差集只报新鲜达成', () => {
  assert.deepStrictEqual(Core.advUnlockedRecipes({}), [], '零计数全锁');
  assert.deepStrictEqual(Core.advUnlockedRecipes({collect_wheat: 1}), ['bread'], '首收小麦解锁面包');
  assert.deepStrictEqual(Core.advUnlockedRecipes({kill_skeleton: 1}), ['bone_meal'], '首杀骷髅解锁骨粉');
  assert.deepStrictEqual(Core.advUnlockedRecipes({kill_spider: 2}), ['bow_item'], '杀蜘蛛(≥1)解锁弓');
  assert.deepStrictEqual(Core.advUnlockedRecipes({collect_wheat: 3, kill_skeleton: 1, kill_spider: 1}),
      ['bread', 'bone_meal', 'bow_item'], '全达成按表序全开(键序稳定)');
  /* 差集: now 有 prev 无才报; prev 全有报空(防重复播报) */
  assert.deepStrictEqual(Core.advRecipeUnlockedNew([], {collect_wheat: 1}), ['bread'], '无到有报新');
  assert.deepStrictEqual(
      Core.advRecipeUnlockedNew(['bread'], {collect_wheat: 1, kill_skeleton: 1}),
      ['bone_meal'], '增量只报未播过的');
  assert.deepStrictEqual(Core.advRecipeUnlockedNew(['bread', 'bone_meal', 'bow_item'],
      {collect_wheat: 1, kill_skeleton: 1, kill_spider: 1}), [], '已播过不再报');
});


/* ============ 生态恢复(docs/eco-recovery-design.md, ADR 0006) ============ */

test('生态恢复·矿位白名单: advBuildWorld 逐位记录 + 两次建场同清单 + 只收四矿', () => {
  Core.advOreSpotsReset();
  Core.advBuildWorld();
  const key = (s) => s.x + ',' + s.y + ',' + s.z + ':' + s.id;
  const a = Core.advOreSpots.map(key).sort().join('|');
  assert.ok(Core.advOreSpots.length > 100, '矿位应上千级(主矿带+坑壁+洞壁+固定钻)');
  for (const s of Core.advOreSpots) {
    assert.ok(Core.advIsOre(s.id), '白名单只收四矿');
  }
  Core.advOreSpotsReset();
  Core.advBuildWorld();
  const b = Core.advOreSpots.map(key).sort().join('|');
  assert.strictEqual(a, b, '同 seed 同清单(确定性零漂移)');
});

test('生态恢复·矿位账键: advOreKey/advOreParseKey 往返 + 坏键拒收', () => {
  const k = Core.advOreKey('home', 12, 34, 56);
  assert.strictEqual(k, 'home:12,34,56');
  assert.deepStrictEqual(Core.advOreParseKey(k), {scene: 'home', x: 12, y: 34, z: 56});
  assert.strictEqual(Core.advOreParseKey('nether:1,2,3').scene, 'nether', '界键同构');
  assert.strictEqual(Core.advOreParseKey('bad-key'), null, '无冒号拒收');
  assert.strictEqual(Core.advOreParseKey('home:1,2'), null, '段数不足拒收');
  assert.strictEqual(Core.advOreParseKey('home:a,b,c'), null, '非整数拒收');
});

test('生态恢复·矿位回填: 跨天到期 + 空气才回填(被占销账=玩家改建永久优先)', () => {
  assert.strictEqual(Core.advOreDue(5, 6), true, '昨日 < 今日 = 到期(序数比较)');
  assert.strictEqual(Core.advOreDue(6, 6), false, '当日不回填(跨天拍板)');
  assert.strictEqual(Core.advOreDue(7, 6), false, '未来序数不到期');
  const read = (x) => {
    if (x === 1) return 0; /* 空气 → 回填 */
    if (x === 2) return 6; /* 木板(玩家改建) → 销账 */
    return 3; /* 石头(未挖) → 销账 */
  };
  const plan = Core.advOreRefillPlan([
    {scene: 'home', x: 1, y: 2, z: 3},
    {scene: 'home', x: 2, y: 2, z: 3},
    {scene: 'home', x: 3, y: 2, z: 3},
  ], read);
  assert.deepStrictEqual(plan.fill, [{scene: 'home', x: 1, y: 2, z: 3}], '只回填空气位');
  assert.deepStrictEqual(plan.drop.map((e) => e.x).sort(), [2, 3], '被占位销账');
});

/* ============ 南瓜生长点(docs/mob-crafting-design.md D2, mob-crafting T2) ============ */

test('南瓜生长点清单: 3 处常量派生 — y 经高度场 · 避农田/水路/小径/围栏/广场 · 建场播撒在位', () => {
  Core.advBuildWorld(); /* 对真生成世界断言(清单本身零世界读) */
  const spots = Core.advPumpkinSpots();
  assert.strictEqual(spots.length, 3, '3 处(拍板②「生长几个」取下限)');
  assert.deepStrictEqual(spots.map((s) => s.i), [0, 1, 2], '索引稳定(采集账桶键)');
  for (const s of spots) {
    assert.strictEqual(s.y, Core.ADV_GROUND + Core.advHeightAt(s.x, s.z) + 1, 'y 与圈层高度场同源派生');
    assert.ok(!Core.advInRect(s.x, s.z, Core.ADV_FARM), '避农田');
    assert.ok(!Core.advInRect(s.x, s.z, Core.ADV_PEN), '避围栏');
    assert.ok(!Core.advInRect(s.x, s.z, Core.ADV_GATE_PLAZA), '避广场');
    for (const r of Core.ADV_PATH) {
      assert.ok(!Core.advInRect(s.x, s.z, r), '避小径: ' + s.x + ',' + s.z);
    }
    assert.ok(!(s.x === 58 && s.z >= 86 && s.z <= 88), '避农田西缘水路列');
    assert.strictEqual(api.getBlock(s.x, s.y - 1, s.z), 1, '脚下是草地(播撒基底)');
    assert.strictEqual(api.getBlock(s.x, s.y, s.z), api.B_PUMPKIN, '建场播撒在位(B_PUMPKIN, 树干占位即红)');
  }
});

test('南瓜拒绝式预检: advPumpkinSpotOpen — 位上空气+底下支撑才开放(占位/浮空两路拒绝)', () => {
  const read = (x, y) => (y === 24 ? 1 : (y === 25 && x === 66 ? 77 : 0)); /* 草皮层; x66 位上被占 */
  assert.strictEqual(Core.advPumpkinSpotOpen(64, 25, 90, read), true, '空气+草皮支撑=开放');
  assert.strictEqual(Core.advPumpkinSpotOpen(66, 25, 91, read), false, '位上被占(树干/玩家建筑)=拒绝');
  assert.strictEqual(Core.advPumpkinSpotOpen(68, 26, 92, read), false, '脚下无支撑(浮空位)=拒绝');
});

test('南瓜雕刻判据: advCarveOk — 只认 B_PUMPKIN(雕刻南瓜/空气/其他皆拒)', () => {
  assert.strictEqual(Core.advCarveOk(api.B_PUMPKIN), true, '南瓜可雕');
  assert.strictEqual(Core.advCarveOk(api.B_CARVED_PUMPKIN), false, '已雕的不再雕(幂等)');
  assert.strictEqual(Core.advCarveOk(0), false, '空气拒');
  assert.strictEqual(Core.advCarveOk(1), false, '草皮拒');
});

test('召唤结构判据: advGolemSiteOk — 正放直立 T 两轴向成立 · 缺件/四空气位/头身份负例', () => {
  const IRON = api.B_IRON_BLOCK;
  const HEAD = api.B_CARVED_PUMPKIN;
  const mk = (cells) => (x, y, z) => (cells.get(x + ',' + y + ',' + z) || 0);
  /* x 轴向正放 T: 头(5,27,9) 胸(5,26,9) 脚(5,25,9) 臂(4/6,26,9) */
  const tX = new Map([['5,27,9', HEAD], ['5,26,9', IRON], ['5,25,9', IRON],
    ['4,26,9', IRON], ['6,26,9', IRON]]);
  assert.deepStrictEqual(Core.advGolemSiteOk(5, 27, 9, mk(tX)), {axis: 'x'}, 'x 轴向成立');
  /* z 轴向正放 T: 臂(5,26,8/10) */
  const tZ = new Map([['5,27,9', HEAD], ['5,26,9', IRON], ['5,25,9', IRON],
    ['5,26,8', IRON], ['5,26,10', IRON]]);
  assert.deepStrictEqual(Core.advGolemSiteOk(5, 27, 9, mk(tZ)), {axis: 'z'}, 'z 轴向成立');
  /* 负例族 */
  const noFoot = new Map(tX); noFoot.delete('5,25,9');
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(noFoot)), null, '缺脚格拒');
  const oneArm = new Map(tX); oneArm.delete('6,26,9');
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(oneArm)), null, '单臂拒(双铁块才成)');
  const cross = new Map(tX); cross.set('5,26,8', IRON); /* 另一轴臂位被占=十字歧义 */
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(cross)), null, '另一轴臂位非空气拒(B4)');
  const shoulder = new Map(tX); shoulder.set('4,27,9', 3); /* 肩上位被石头占 */
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(shoulder)), null, '肩上位非空气拒(B4)');
  const rawHead = new Map(tX); rawHead.set('5,27,9', api.B_PUMPKIN); /* 普通南瓜当头 */
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(rawHead)), null, '头必须雕刻南瓜(普通南瓜拒)');
  const grass = new Map(tX); grass.set('5,26,8', api.B_GRASS_TUFT); /* 草丛占位(非空气即阻断) */
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(grass)), null, '草丛占另一轴臂位拒(判据=id 0)');
  assert.strictEqual(Core.advGolemSiteOk(5, 27, 9, mk(new Map())), null, '空世界拒');
});

test('傀儡三态机: advGolemStep — 锁定至死追击/射程内站桩出手/丢锁圈回落/最近锁定/归位/巡逻', () => {
  const enemy = (x, z, extra) => Object.assign(
      {pos: {x, y: 25, z}, dead: false, gone: false, cfg: {}}, extra || {});
  const mk = (px, pz, extra) => Object.assign({
    pos: {x: px, y: 25, z: pz}, cfg: {range: 3}, attackCd: 0,
    __golemHome: {x: 10, z: 10}, __golemTarget: null}, extra || {});
  const env = (cands) => ({dt: 1 / 60, rnd: () => 0.5, candidates: cands || []});
  /* chase: 视野内候选 → 锁回写+朝向+射程外移动不出手 */
  const gm = mk(10, 10);
  const t1 = enemy(14, 10);
  let s = Core.advGolemStep(gm, env([{m: t1, d: 4}]));
  assert.strictEqual(s.mode, 'chase', '追击态');
  assert.strictEqual(gm.__golemTarget, t1, '锁回写 gm.__golemTarget(单一目标, 正典口径)');
  assert.strictEqual(s.target, t1, '决策返 target(壳据此结算)');
  assert.strictEqual(s.ux, 1, '单位朝向 x');
  assert.strictEqual(s.uz, 0, '单位朝向 z');
  assert.strictEqual(s.move, true, '4 > range 3: 移动');
  assert.strictEqual(s.attack, false, '4 > 3.4: 攻击门未开');
  /* 站桩出手: 射程内+cd 好 → attack; cd 冷却中 → 只站桩 */
  gm.__golemTarget = null; /* 清上一步的锁(锁定至死: 不清会劫持本段候选) */
  const t2 = enemy(12.8, 10);
  s = Core.advGolemStep(gm, env([{m: t2, d: 2.8}]));
  assert.strictEqual(s.move, false, '2.8 ≤ range 3: 射程内停步站桩');
  assert.strictEqual(s.attack, true, '2.8 ≤ 3.4 且 cd 好: 出手');
  gm.attackCd = 1;
  s = Core.advGolemStep(gm, env([{m: t2, d: 2.8}]));
  assert.strictEqual(s.attack, false, 'cd 冷却中不出手(拍子门在决策)');
  /* 锁定至死: 既有锁优先于视野(候选空也追); 出 R_LOSE 16 即丢锁回落 */
  gm.attackCd = 0;
  const far = enemy(25, 10); /* 15 格: > R_SIGHT 12 但 < R_LOSE 16 */
  gm.__golemTarget = far;
  s = Core.advGolemStep(gm, env([]));
  assert.strictEqual(s.mode, 'chase', '锁定至死: 候选空仍追既有锁(正典单一目标口径)');
  gm.__golemTarget = enemy(27, 10); /* 17 格 > R_LOSE 16 */
  s = Core.advGolemStep(gm, env([]));
  assert.strictEqual(gm.__golemTarget, null, '追出丢锁圈即丢锁(不离锚太远, 拍板⑤)');
  assert.strictEqual(s.mode, 'patrol', '丢锁+在锚圈内 → 回巡逻');
  /* 已死目标即丢锁(目标死亡/回收两路同一判据) */
  gm.__golemTarget = enemy(12, 10, {dead: true});
  s = Core.advGolemStep(gm, env([]));
  assert.strictEqual(gm.__golemTarget, null, '目标已死丢锁');
  /* 无锁: 视野内最近者锁定 */
  const a = enemy(20, 10); const b = enemy(12, 10);
  s = Core.advGolemStep(gm, env([{m: a, d: 10}, {m: b, d: 2}]));
  assert.strictEqual(s.target, b, '最近候选优先');
  /* 归位: 离锚超巡逻半径 12 → 慢步走回(锚=格中心: 实体放半格点上, 朝向才正交) */
  s = Core.advGolemStep(mk(24.5, 10.5), env([]));
  assert.strictEqual(s.mode, 'return', '归位态');
  assert.strictEqual(s.speedMult, 0.6, '慢步(收队同款节拍)');
  assert.strictEqual(s.ux, -1, '朝锚点方向 x');
  assert.strictEqual(s.uz, 0, '朝锚点方向 z');
  assert.strictEqual(s.move, true, '归位在走');
  /* 巡逻: 锚圈内缓步游走(牧场同款节拍, amb 由壳回写 __golemAmb*) */
  gm.__golemTarget = null; /* 清最近锁定段留下的锁(同理) */
  s = Core.advGolemStep(gm, env([]));
  assert.strictEqual(s.mode, 'patrol', '锚圈内巡逻');
  assert.strictEqual(typeof s.amb.t, 'number', 'amb.t 节拍(壳回写 __golemAmbT)');
  assert.strictEqual(typeof s.amb.dir, 'number', 'amb.dir 朝向(壳回写 __golemAmbDir)');
  assert.strictEqual(typeof s.amb.walk, 'boolean', 'amb.walk 走停(壳回写 __golemAmbWalk)');
});

/* 巡逻软圈闭环回归(用户票「圈沿前后反复抖动」+ 二报「折返后圈沿仍有抖动」):
   决策→施加位移→节拍回写, 与壳 advGolemTick 施加序同(水平面)——rnd 恒 0=恒朝
   +z 外向节拍(2s 一掷, 恒在走)。初版无软圈: 6s 起被 patrol/return 逐帧换向钉死
   圈沿(探针 60s: 归位触发 607 次/0.5s 窗掉头 1213 次); 一报软圈「立即折向家」:
   归位归零, 但每次越圈=180° 单帧掉头(探针: 圈沿掉头 28 次/最大单帧转向 3.14rad);
   二报弧巡: 每帧朝家缓转 ω·dt——圈沿掉头 0/单帧转向限 ω·dt 量级 */
test('傀儡巡逻软圈: 圈沿不抖——越软圈朝外弧巡缓转向家(写回节拍), 巡逻永不触发归位', () => {
  const dt = 1 / 30;
  const gm = {pos: {x: 0.5, y: 25, z: 0.5}, cfg: {range: 3}, attackCd: 0,
    __golemHome: {x: 0, z: 0}, __golemTarget: null};
  let returns = 0; let prevMode = 'patrol';
  let prevUx = 0; let prevUz = 0; let burstFlips = 0; let lastFlipT = -9;
  let rimSnap = 0; let lastAmbT = -1;
  let t = 0;
  for (let i = 0; i < 30 * 30; i++) {/* 30s: 初版 6s 即开始圈沿抖振 */
    const step = Core.advGolemStep(gm, {dt, rnd: () => 0, candidates: []});
    if (step.mode === 'return' && prevMode !== 'return') returns++;
    prevMode = step.mode;
    const reroll = !!(step.amb && step.amb.t > lastAmbT + 1e-9); /* 节拍重掷帧(换向豁免) */
    if (step.amb) {/* 壳回写三件套(__golemAmb*) */
      lastAmbT = step.amb.t;
      gm.__golemAmbT = step.amb.t;
      gm.__golemAmbDir = step.amb.dir;
      gm.__golemAmbWalk = step.amb.walk;
    }
    const dh = Math.hypot(gm.pos.x - 0.5, gm.pos.z - 0.5);
    if (step.move) {
      const dot = Math.max(-1, Math.min(1, step.ux * prevUx + step.uz * prevUz));
      if (dot < 0) {
        if (t - lastFlipT < 0.5) burstFlips++;
        lastFlipT = t;
      }
      if (!reroll && dh > 9.5 && (prevUx || prevUz)) {
        rimSnap = Math.max(rimSnap, Math.acos(dot)); /* 圈沿单帧转向角 */
      }
      prevUx = step.ux; prevUz = step.uz;
      const sp = 2 * (step.speedMult || 1); /* 壳: cfg.speed(2)×speedMult */
      gm.pos.x += step.ux * sp * dt;
      gm.pos.z += step.uz * sp * dt;
    }
    t += dt;
  }
  assert.strictEqual(returns, 0, '巡逻不越硬圈: 归位零触发(初版圈沿逐帧抖振)');
  assert.strictEqual(burstFlips, 0, '无 0.5s 窗内掉头(拉锯签名)');
  assert.ok(rimSnap <= 0.5,
      `圈沿单帧转向 ≤0.5rad(一报折向=3.14rad 掉头, 弧巡限 ω·dt≈0.15), 实测 ${rimSnap.toFixed(2)}`);
  assert.ok(Math.hypot(gm.pos.x - 0.5, gm.pos.z - 0.5) <= 12, '活动半径收在巡逻圈内');
});

test('傀儡敌怪谓词与桶归一: advGolemEnemy(苦力怕在内, passive/友军/亡者除外) · advGolemsNorm(键白名单+hp 边界+异形丢弃)', () => {
  /* 敌怪谓词(advGolemStep 候选收集共用): 苦力怕在内(P1: 无视头号威胁读不出守护) */
  const base = {pos: {x: 0, y: 25, z: 0}, dead: false, gone: false};
  assert.strictEqual(Core.advGolemEnemy(Object.assign({}, base, {cfg: {}})), true, '近战夜怪=敌');
  assert.strictEqual(Core.advGolemEnemy(Object.assign({}, base, {cfg: {boom: true}})), true,
      '苦力怕在内(守护怪无视苦力怕读不出守护, P1 拍板)');
  assert.strictEqual(Core.advGolemEnemy(Object.assign({}, base, {cfg: {}, dead: true})), false, '已死非敌');
  assert.strictEqual(Core.advGolemEnemy(Object.assign({}, base, {cfg: {}, gone: true})), false, '已回收非敌');
  assert.strictEqual(Core.advGolemEnemy(Object.assign({}, base, {cfg: {}, __golem: true})), false,
      '友军傀儡非敌(傀儡互不打)');
  assert.strictEqual(Core.advGolemEnemy(Object.assign({}, base, {cfg: {passive: true}})), false,
      '牧场动物非敌(不追牛羊鸡)');
  /* 桶归一: advGolemsNorm 经 require 在 Node 域跑, typeof 解析 Node 全局——
     真键集派生自壳(ADV_MAPS+ADV_DIMS 拼接, adventure.js L82)并经 advGolemsLoad
     补全, 那条链在 adventure-mode 侧测; 这里注入固定键集钉白名单语义
     (node --test 每文件独立进程, globalThis 注入无跨文件污染) */
  globalThis.ADV_SCENE_KEYS = ['home', 'desert', 'den'];
  const empty = {home: [], desert: [], den: []};
  assert.deepStrictEqual(Core.advGolemsNorm(null), empty, '无档 → 全空桶');
  assert.deepStrictEqual(Core.advGolemsNorm(42), empty, '非对象坏桶 → 全空桶');
  assert.deepStrictEqual(Core.advGolemsNorm([{x: 1}]), empty, '数组坏桶 → 全空桶');
  assert.deepStrictEqual(
      Core.advGolemsNorm({home: [{x: 90, z: 90, hp: 110}], desert: 'x', den: [{x: 3, z: 4, hp: 1}]}),
      {home: [{x: 90, z: 90, hp: 110}], desert: [], den: [{x: 3, z: 4, hp: 1}]},
      '合法条目保留(含血量下界 1), 非数组键置空');
  assert.deepStrictEqual(Core.advGolemsNorm({home: [
    {x: 1.5, z: 2, hp: 5}, {x: 1, z: 2, hp: 0}, {x: 1, z: 2, hp: 111},
    {x: 1, z: 2}, {x: 1, z: 2, hp: 'x'}, 'x', null,
  ]}), empty, '异形条目整条丢弃(非整数坐标/血量越界(0,110]/缺 hp/非对象)');
  assert.strictEqual('junk' in Core.advGolemsNorm({junk: [{x: 1, z: 2, hp: 5}]}), false,
      '键集白名单: 未知键不透出(不扩散)');
});

test('生态恢复·树位占位预检: 拒绝式逐条 + 四角不算 + replaceable 放行', () => {
  const G = 10; /* 树位基面 y */
  const mkRead = (overrides) => (x, y, z) => {
    const k = x + ',' + y + ',' + z;
    if (overrides[k] !== undefined) return overrides[k];
    if (y === G - 1) return 1; /* 默认草地基底 */
    return 0; /* 默认空气 */
  };
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5, mkRead({})), true, '空旷草地可长');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5, mkRead({'5,9,5': 8})), false, '基底非草地/泥土拒');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5, mkRead({['5,' + (G + 2) + ',5']: 6})), false, '树干柱被木板挡拒');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5, mkRead({['7,' + (G + 3) + ',5']: 6})), false, '冠层主环被挡拒');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5, mkRead({['7,' + (G + 3) + ',7']: 6})),
      true, '主环四角不算(SceneKit.tree 同款)');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5, mkRead({['6,' + (G + 6) + ',5']: 6})), false, '冠层小环被挡拒');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5,
      mkRead({['5,' + (G + 1) + ',5']: api.B_GRASS_TUFT})), true, '草丛=replaceable 放行(树长过草丛)');
  assert.strictEqual(Core.advTreeSpotOpen(5, G, 5,
      mkRead({['5,' + (G + 1) + ',5']: api.B_SAPLING})), true, '树苗=replaceable 放行(补种同位不冲突)');
});

test('生态恢复·凋零树位派生: 基格无原木=凋零, 有原木=在位', () => {
  const spots = [{x: 3, z: 3}, {x: 7, z: 3}];
  const heightAt = () => 0;
  const read = (x, y) => (x === 3 && y === 11 ? 5 : 0); /* (3,11) 有原木(groundY10+1) */
  assert.deepStrictEqual(Core.advTreeRegenSpots(spots, 10, heightAt, read),
      [{x: 7, y: 11, z: 3}], '只有无原木的位进凋零清单');
});

test('生态恢复·牧场档形归一: 四代档形收敛 + 坏条目丢弃 + 剪毛账(v3)', () => {
  assert.deepStrictEqual(Core.advLivestockNormBucket([1, 2]), {dead: [1, 2], bred: [], sheared: {}},
      '二代索引数组');
  assert.deepStrictEqual(Core.advLivestockNormBucket({dead: [3], bred: [{k: 'cow', b: '2026-10-28'}]}),
      {dead: [3], bred: [{k: 'cow', b: '2026-10-28'}], sheared: {}}, 'v2 桶 → sheared 空');
  assert.deepStrictEqual(
      Core.advLivestockNormBucket({dead: [3], bred: [{k: 'cow', b: '2026-10-28', sheared: 5000}],
        sheared: {'2': 12000}}),
      {dead: [3], bred: [{k: 'cow', b: '2026-10-28', sheared: 5000}], sheared: {'2': 12000}},
      'v3 桶原样拷贝(初始畜+繁育畜剪毛时刻两处都收)');
  assert.deepStrictEqual(Core.advLivestockNormBucket({dead: [3], bred: [{k: 'cow'}, 'x', null, {k: 'pig', b: 5}]}),
      {dead: [3], bred: [], sheared: {}}, '异形 bred 条目整条丢弃');
  assert.deepStrictEqual(Core.advLivestockNormBucket(null), {dead: [], bred: [], sheared: {}}, '坏档兜底空');
  assert.deepStrictEqual(Core.advLivestockNormBucket(undefined), {dead: [], bred: [], sheared: {}}, '缺桶兜底空');
  /* 剪毛账归一: 只收数字索引键 × 有限数值, 异形键值整条丢 */
  assert.deepStrictEqual(Core.advShearedNorm({'2': 5000, '10': 0}), {'2': 5000, '10': 0}, '合法账拷贝');
  assert.deepStrictEqual(Core.advShearedNorm({'x': 1, '1.5': 2, '3': 'l', '4': NaN, '5': Infinity}),
      {}, '异形键值全丢(非数字键/非有限值)');
  assert.deepStrictEqual(Core.advShearedNorm(null), {}, '坏档兜底空');
  /* bred 条目 sheared 字段: 非有限数值剥除(回落有毛), 合法数值保留 */
  assert.deepStrictEqual(Core.advBredNorm([{k: 'sheep', b: '2026-10-28', sheared: 777}]),
      [{k: 'sheep', b: '2026-10-28', sheared: 777}], '合法剪毛字段保留');
  assert.deepStrictEqual(Core.advBredNorm([{k: 'sheep', b: '2026-10-28', sheared: 'x'}]),
      [{k: 'sheep', b: '2026-10-28'}], '坏剪毛字段剥除');
  assert.deepStrictEqual(Core.advBredNorm([{k: 'sheep', b: '2026-10-28'}]),
      [{k: 'sheep', b: '2026-10-28'}], '无剪毛字段形状不变(v2 兼容)');
});

test('生态恢复·繁育判据: 同种成年邻近, 冷却/幼崽/超距/异种拒绝', () => {
  const ok = {type: 'cow', baby: false, cd: 0};
  assert.strictEqual(Core.advBreedPairOk(ok, {type: 'cow', baby: false, cd: 0}, 3), true, '基准配对');
  assert.strictEqual(Core.advBreedPairOk(ok, {type: 'pig', baby: false, cd: 0}, 3), false, '异种拒');
  assert.strictEqual(Core.advBreedPairOk(ok, {type: 'cow', baby: true, cd: 0}, 3), false, '幼崽不配对');
  assert.strictEqual(Core.advBreedPairOk(ok, {type: 'cow', baby: false, cd: 5}, 3), false, '冷却中不配对');
  assert.strictEqual(Core.advBreedPairOk({type: 'cow', baby: false, cd: 9},
      {type: 'cow', baby: false, cd: 0}, 3), false, '己方冷却同拒');
  assert.strictEqual(Core.advBreedPairOk(ok, {type: 'cow', baby: false, cd: 0}, 4.1), false, '超距拒(≤4)');
});

test('生态恢复·幼崽成年判: 跨天成年(序数), 坏序数兜底成年', () => {
  assert.strictEqual(Core.advBabyAdult(20700, 20700), false, '当日=仍幼崽');
  assert.strictEqual(Core.advBabyAdult(20699, 20700), true, '昨日=成年');
  assert.strictEqual(Core.advBabyAdult(20701, 20700), true, '未来序数=成年兜底');
});

test('生态恢复·繁育归群: kind→群号(重播落位锚点)', () => {
  assert.strictEqual(Core.advBreedHerdOf('cow'), 0);
  assert.strictEqual(Core.advBreedHerdOf('sheep'), 0);
  assert.strictEqual(Core.advBreedHerdOf('pig'), 1);
  assert.strictEqual(Core.advBreedHerdOf('chicken'), 1);
  assert.strictEqual(Core.advBreedHerdOf('zombie'), 0, '查无回落 0');
});

/* ============ T7 性能钉测(P6·A9, env 门控; 施工方案 §3.1.3 口径) ============
   建场一次性耗时的回归钉测: vm 独立 context 同款装载真引擎件+adventure-core
   (不污染共享 eng 与 require 版 Core), 预热 2 次后全量/禁带各 5 次建场取中位;
   「禁带对照」=context 内把 advBuildEdgeBands 函数声明绑定覆盖为空函数再跑
   advBuildWorld(顶层函数声明绑定可写, 方案基线脚本已验证此法可行)。
   断言两道——基线登记(Node/Windows/2026-11-06, 含 T12 前口径):
   全量 median 655.2ms / 禁带 median 362.6ms(带建场增量倍率 0.807):
   ①倍率主口径(抗机器抖动): (全量中位−禁带中位)/禁带中位 ≤ 0.93
     = 基线 0.807×1.15 余量(实施噪音/判据纯函数增量各留口);
   ②防呆线: 全量中位 ≤ 1500ms(防真实回归——回归通常翻倍, 此线不误报正常波动)。
   超线先复核基线(换机/CI 口径漂移)再判回归, 不硬调阈值。 */

test('T7 性能钉测: 带建场增量倍率 ≤0.93 + 全量中位 ≤1500ms(env 门控 T7_PERF=1)', {skip: process.env.T7_PERF === '1' ? false :
  '性能钉测默认跳过(不拖慢 npm test); 设 T7_PERF=1 启用(施工方案 §3.1.3)'}, () => {
  /* 独立 context 装载: 引擎件清单与文件头共享 eng 完全一致, 追加
     adventure-spawn-core(刷怪三件, 加载序先于 adventure-core)与
     adventure-core 本体(全局名调用期解析, 建场读写同一 context 世界;
     两文件尾部均为防御式 module.exports, vm 装载安全) */
  const pEng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24});
  /* 〔世界边界·T8〕AMC 挂 context: AC 建场链 advEdgeOpenDir 调用期解析消费
     advEdgeDirUnlocked(清单加载序 AC 之后) */
  for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
    'js/scene-kit.js', 'js/prefab-kit.js', /* 蓝图件库(P0): advEdgeWestHut/advSwampHut 薄壳调用期解析消费 */
    'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js',
    'js/adventure-spawn-core.js', 'js/adventure-core.js',
    'js/adventure-maps-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), pEng, {filename: f});
  }
  const run = (src) => vm.runInContext(src, pEng);
  const timed = () => {/* 清场后建场一次, 返回 advBuildWorld 耗时 ms */
    const t0 = performance.now();
    run('advBuildWorld()');
    return performance.now() - t0;
  };
  const median = (xs) => xs.slice().sort((a, b) => a - b)[2]; /* 5 样本取中位(第 3 序) */
  /* 预热 2 次(JIT/初次装载热点, 不计入样本) */
  run('worldCells.fill(0)');
  timed();
  run('worldCells.fill(0)');
  timed();
  /* 全量 5 次(含带+四角 post-pass, 转正后完整口径) */
  const full = [];
  for (let i = 0; i < 5; i++) {
    run('worldCells.fill(0)');
    full.push(timed());
  }
  /* 禁带对照 5 次: 覆盖 context 副本内 advBuildEdgeBands 绑定为空函数——
     独立 context 隔离, 覆盖不渗漏共享 eng(本块即终点, 无需恢复) */
  run('advBuildEdgeBands = function() {};');
  const bare = [];
  for (let i = 0; i < 5; i++) {
    run('worldCells.fill(0)');
    bare.push(timed());
  }
  const medFull = median(full);
  const medBare = median(bare);
  const ratio = (medFull - medBare) / medBare; /* 带建场增量/禁带建场(倍率主口径) */
  assert.ok(ratio <= 0.93, '带建场增量倍率 ' + ratio.toFixed(3) + ' 超阈值 0.93' +
      '(基线 0.807, Node/Windows/2026-11-06; 超线先复核基线再判回归)');
  assert.ok(medFull <= 1500, '全量建场中位 ' + medFull.toFixed(1) + 'ms 超防呆线 1500ms(基线 655.2ms)');
});

/* ============ 〔世界边界·T8〕边缘传送判据层(波次一, world-edge-t8-plan §4 组 1/4/8/9) ============ */

test('T8 触发线(组 1): 贴钳制面最外行 · east 带式主径判据(T-SEAM-02 详测见专条) · 角区检序北→南→西 · 钳制域边界值', () => {
  const t = Core.advEdgeTransitDirAt;
  assert.strictEqual(t(80, 0.5), 'north', '(80,0.5) 北缘行');
  assert.strictEqual(t(80, 159.5), 'south', '(80,159.5) 南缘行');
  assert.strictEqual(t(0.5, 80), 'west', '(0.5,80) 西缘行');
  assert.strictEqual(t(159.5, 80), null, '东带带外(z80 出 [74,75])不触发(带式判据, 彩蛋落带外照旧)');
  assert.strictEqual(t(80, 80), null, '腹地不触发');
  assert.strictEqual(t(0.5, 0.5), 'north', 'NW 角区检序北先');
  assert.strictEqual(t(159.5, 0.5), 'north', 'NE 角区检序北先(南→西→东前取北)');
  assert.strictEqual(t(0.5, 159.5), 'south', 'SW 角区检序南先于西');
  assert.strictEqual(t(80, PLAYER.hz), 'north', 'z=PLAYER.hz 钳制可达域内(贴钳制面)可触发');
  assert.strictEqual(t(PLAYER.hx, 80), 'west', 'x=PLAYER.hx 钳制可达域内');
  assert.strictEqual(t(80, 1.0), null, 'z=1.0 已离开最外行不触发');
});

test('T-SEAM-02 east 带式触发线: 主径带逐点(x≥157 且 z∈[74,75]) · 带外不触发 · 角区检序不冲突 · 彩蛋落点天然分流', () => {
  const t = Core.advEdgeTransitDirAt;
  /* 主径带内: x≥157 且 z∈[74,75] → 'east'(轴向带式——「走到路尽头才触发」,
     与既有三向全缘行判据形状不同, town-map-design §6.3.1) */
  assert.strictEqual(t(157, 74), 'east', '(157,74) 栅栏线×主径轴线=门口开间南列');
  assert.strictEqual(t(157, 75), 'east', '(157,75) 栅栏线×主径轴线=门口开间北列');
  assert.strictEqual(t(158, 74), 'east', '(158,74) 隔离带 x158 带内行(判据 x≥157 无上界)');
  assert.strictEqual(t(159, 75), 'east', '(159,75) 世界硬缘 x159 带内行');
  /* 带外: 偏离主径的栅栏段/翻越彩蛋落点(z 出带)不触发 */
  assert.strictEqual(t(157, 73), null, '(157,73) z 出带=开间南邻不触发');
  assert.strictEqual(t(157, 76), null, '(157,76) z 出带=开间北邻不触发');
  assert.strictEqual(t(156, 74), null, '(156,74) x=156 栅栏内侧不触发(判据下界 x≥157)');
  assert.strictEqual(t(156, 75), null, '(156,75) 主径末格不触发');
  assert.strictEqual(t(157, 100), null, '(157,100) 偏离主径的栅栏段不触发');
  assert.strictEqual(t(158, 80), null, '(158,80) 彩蛋落隔离带(z 出带)不触发');
  assert.strictEqual(t(159, 24), null, '(159,24) 剪影屋列(z 出带)不触发');
  /* 角区检序不冲突(east 带居图中部, 三向角区取先照旧) */
  assert.strictEqual(t(157, 0), 'north', '(157,0) 北缘行照旧(east 带不入角区)');
  assert.strictEqual(t(157, 159), 'south', '(157,159) 南缘行照旧');
  assert.strictEqual(t(0, 74), 'west', '(0,74) 西缘行照旧');
});

test('T-SEAM-02 east 恒开放: advEdgeOpenDir(east) 无条件 true(不挂任务解锁键/无时段窗/无渐进解锁) · 三向派生照旧', () => {
  /* 红线口径(ADR-0011 决策 3): 无条件开放——counts 缺省(三向全锁态)/空
     counts/全键三态下 east 一律 true; 承接旧小镇卡「随时可去」语义 */
  Core.advSetEdgeUnlockCounts(null);
  assert.strictEqual(Core.advEdgeOpenDir('east'), true, 'counts 缺省(三向全锁态) east 恒开放');
  assert.strictEqual(Core.advEdgeOpenDir('north'), false, '同态 north 照锁(恒开放不外溢三向)');
  Core.advSetEdgeUnlockCounts({});
  assert.strictEqual(Core.advEdgeOpenDir('east'), true, '空 counts east 恒开放');
  Core.advSetEdgeUnlockCounts({unlockedDesert: 1, unlockedSnow: 1, unlockedSwamp: 1});
  assert.strictEqual(Core.advEdgeOpenDir('east'), true, '全键态 east 恒开放');
  Core.advSetEdgeUnlockCounts(null); /* 复位缺省口径(后续测试互不渗漏) */
  /* q16 解锁链不动: 广场任务 unlock 仍指 desert(east 不沾任务解锁, 引导链 v2 不动) */
  assert.strictEqual(Core.ADV_QUESTS.find((q) => q.id === 'q16_plaza').unlock, 'desert',
      'q16 解锁链不动(广场→desert, east 不进任务解锁)');
});

test('T-SEAM-02 近前引导区 east 恒 null 零改动: 主径近前全程无引导话术(引导话术层零改动, advEdgeHintAt 不动)', () => {
  const h = Core.advEdgeHintAt;
  assert.strictEqual(h(140, 74), null, '(140,74) 主径近前引导区候选格=恒 null');
  assert.strictEqual(h(150, 75), null, '(150,75) 同上');
  assert.strictEqual(h(156, 74), null, '(156,74) 门口贴脸格=恒 null');
});

test('T-SEAM-02 门口开间建场几何: z74~75 栅栏让位(开间内无栅栏件) · 桩位让至开间两侧邻格(z73/76) · 其余段形制与保护照旧', () => {
  Core.advBuildWorld();
  const y0 = (z) => Core.ADV_GROUND + Core.advHeightAt(157, z) + 1; /* 杆/桩基面(advEdgeEastFence 同式) */
  /* 开间内无栅栏件(主径自此穿栅栏而过) */
  for (const z of [74, 75]) {
    assert.strictEqual(cell(157, y0(z), z), 0, '(157,y0,' + z + ') 开间内无杆/桩');
    assert.strictEqual(cell(157, y0(z) + 1, z), 0, '(157,y0+1,' + z + ') 开间内无桩顶');
  }
  /* 桩位让至开间两侧邻格(v2 spec §4.1 门框柱换装): z73/z76 石砖两高+石英柱头
     yb+3(原两高原木桩退役; 建场计数段已断言, 这里开间几何口径同式钉一遍) */
  for (const z of [73, 76]) {
    assert.strictEqual(cell(157, y0(z), z), 13, '(157,y0,' + z + ') 门框柱身下格石砖');
    assert.strictEqual(cell(157, y0(z) + 1, z), 13, '(157,y0+1,' + z + ') 门框柱身上格石砖');
    assert.strictEqual(cell(157, y0(z) + 2, z), 17, '(157,y0+2,' + z + ') 门框柱石英柱头');
  }
  /* 远段形制照旧(v2 spec §4.1: z≤65 ∪ z≥91 木栅栏维持=四角楔载体; 原抽样
     z72/78/81/82 实落中段矮墙带已随形制换装, 远段抽样移 z51/z63/z93 桩与
     z65/z91 杆, 两翼各顾且贴墙端界) */
  for (const z of [51, 63, 93]) {
    assert.strictEqual(cell(157, y0(z), z), 5, '(z' + z + ') 远段桩基照旧');
    assert.strictEqual(cell(157, y0(z) + 1, z), 5, '(z' + z + ') 远段桩两高照旧');
  }
  for (const z of [65, 91]) {
    assert.strictEqual(cell(157, y0(z), z), 6, '(z' + z + ') 远段缝格横杆照旧');
    assert.strictEqual(cell(157, y0(z) + 1, z), 0, '(z' + z + ') 远段横杆单高照旧');
  }
  /* 远段不可挖保护照旧(东向恒保护): 桩基/桩顶/横杆在保; 门框柱身在保(柱身两格) */
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(63), 63), true, '(z63) 远段桩基在保');
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(63) + 1, 63), true, '(z63) 远段桩顶在保');
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(65), 65), true, '(z65) 远段横杆在保');
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(73), 73), true, '(z73) 门框柱身在保');
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(76) + 1, 76), true, '(z76) 门框柱顶在保');
  /* 开间让位同步让保护: 开间两格栅栏层不再报保护(「对其余段照旧」的对照面,
     门口自成通路——§6.3.1 门口开间条) */
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(74), 74), false, '(z74) 开间栅栏层保护让位');
  assert.strictEqual(Core.advEdgeProtectedAt(157, y0(75), 75), false, '(z75) 开间栅栏层保护让位');
  /* 镇门楼在保(v2 重建后收编抽样: 门额带 z74/75 yb+4..+9 在保, 净空 yb+1..+3 让保护) */
  assert.ok(Core.advEdgeProtectedAt(156, Core.ADV_GROUND + Core.advHeightAt(156, 74) + 5, 74),
      '门楼门额格在保(重建后形制)');
});

test('T8 引导区(组 1): 锁定向命中 · 解锁态静默 · 强制缝静默 · 东向恒 null · 角区检序', () => {
  const h = Core.advEdgeHintAt;
  assert.strictEqual(h(80, 10), 'north', '北山麓带内(z≤18)锁定=引导北(北 spec §2)');
  assert.strictEqual(h(80, 145), 'south', '南 apron 带(z≥140)锁定=引导南(south-spec §2)');
  assert.strictEqual(h(10, 80), 'west', '西深水带东缘外圈(x≤22)锁定=引导西(west-spec §4)');
  assert.strictEqual(h(159, 80), null, '东向恒 null(任何状态)');
  assert.strictEqual(h(80, 80), null, '腹地无引导');
  assert.strictEqual(h(5, 10), 'north', 'NW 角区检序北先');
  Core.advSetEdgeUnlockCounts({unlockedSnow: 1});
  assert.strictEqual(h(80, 10), null, '北解锁=静默(先判开放)');
  assert.strictEqual(h(10, 80), 'west', '他向解锁不串扰(分向门控)');
  Core.advSetEdgeUnlockCounts(null);
  Core.advSetEdgeBarriersHidden(true);
  assert.strictEqual(h(80, 10), null, '强制缝全开=静默(OR 缝降级为调试全开)');
  assert.strictEqual(Core.advEdgeOpenDir('south'), true, '强制缝下单一开放判据三向全 true');
  Core.advSetEdgeBarriersHidden(false);
  assert.strictEqual(Core.advEdgeOpenDir('south'), false, '缝复位回派生层(counts 缺省=锁)');
});

test('T8 FrameX 镜像(组 4): 转置格集逐格相等 · 内口 4×5 单平面 · 包盒 x±1 / z−1..+6', () => {
  const A = new Map(); const B = new Map();
  const put = (m) => (x, y, z, id) => m.set(((y * D + z) * W + x), id);
  const G = Core.ADV_GROUND; const bx = 100; const bz = 100;
  Core.advPortalFrame(put(A), G, 0, 0);
  Core.advPortalFrameX(put(B), G, bx, bz);
  /* 转置恒等: A(x,y,z) ↔ B(bx+z, y, bz+x) 逐格(含未写格=undefined 对)——
     遍历域 x∈[−1,6] z∈[−1,7] 盖满两门全包盒 */
  let written = 0;
  for (let y = G; y <= G + Core.ADV_PORTAL.h + 3; y++) {
    for (let z = -1; z <= 7; z++) {
      for (let x = -1; x <= 6; x++) {
        const a = A.get(((y * D + z) * W + x));
        const b = B.get(((y * D + (bz + x)) * W + (bx + z)));
        assert.strictEqual(b, a, '转置 (' + x + ',' + y + ',' + z + ')');
        if (a !== undefined) written++;
      }
    }
  }
  assert.strictEqual(written, A.size, '遍历域盖满 A 全部写入格(无遗漏)');
  /* 内口 4×5 门面在 x=px 单平面(转置后所有 z_local=0 元素落 x=px) */
  let face = 0;
  for (let y = G + 1; y <= G + 5; y++) {
    for (let z = bz + 1; z <= bz + 4; z++) {
      assert.strictEqual(B.get(((y * D + z) * W + bx)), B_PORTAL, '内口 (' + bx + ',' + y + ',' + z + ')');
      assert.notStrictEqual(B.get(((y * D + z) * W + bx - 1)), B_PORTAL, 'x=px−1 无门面(单平面)');
      assert.notStrictEqual(B.get(((y * D + z) * W + bx + 1)), B_PORTAL, 'x=px+1 无门面(单平面)');
      face++;
    }
  }
  assert.strictEqual(face, 20, '内口 4×5=20 格');
  /* 包盒: 全部写入格 x∈[px−1,px+1] · z∈[pz−1,pz+6](塔楼 (px,·,pz−1)/(px,·,pz+6)) */
  for (const [k] of B) {
    const x = k % W; const zr = Math.floor(k / W) % D;
    assert.ok(x >= bx - 1 && x <= bx + 1 && zr >= bz - 1 && zr <= bz + 6,
        '包盒 @x=' + x + ',z=' + zr);
  }
});

test('T8 回程门落位(组 8): 三图新位门框格集 · 旧位无门体 · 落点可站立 · advGateAt 镜像谓词契约', () => {
  const G = Core.ADV_GROUND;
  /* 壳 advGateAt 契约镜像(z 平面现契约 fz===g.pz && fx∈[px,px+w−1]; 波次二
     x 平面分支 fx===g.px && fz∈[pz,pz+w−1], 方案 §2 T8-C——组 8 用谓词互证门面格集) */
  const hitZ = (g, fx, fz) => fz === g.pz && fx >= g.px && fx <= g.px + Core.ADV_PORTAL.w - 1;
  const hitX = (g, fx, fz) => fx === g.px && fz >= g.pz && fz <= g.pz + Core.ADV_PORTAL.w - 1;
  const stand = (p, name) => {
    const xs = [...new Set([Math.floor(p.x - PLAYER.hx), Math.floor(p.x + PLAYER.hx)])];
    const zs = [...new Set([Math.floor(p.z - PLAYER.hz), Math.floor(p.z + PLAYER.hz)])];
    for (const fx of xs) {
      /* 落点脚箱覆盖格(窗=PLAYER 现值, 引表同源) */
      for (const fz of zs) {
        assert.ok(!isOpaque(cell(fx, p.y, fz)) && !isOpaque(cell(fx, p.y + 1, fz)),
            name + ' 落点脚/头格无实心 @(' + fx + ',' + fz + ')');
        assert.ok(isOpaque(cell(fx, p.y - 1, fz)), name + ' 落点脚下是实心地');
      }
    }
  };
  const noOldGate = (name) => {
    let n = 0;
    for (let y = G; y <= G + 9; y++) {
      for (let x = 56; x <= 65; x++) {
        const id = cell(x, y, 70);
        if (id === B_PORTAL || id === B_OBSIDIAN) n++;
      }
    }
    assert.strictEqual(n, 0, name + ' 旧位 (58,70) 无门体残留(门=建场件, 重进自然消失)');
  };

  /* desert (58,3) 北缘 · z 平面 */
  vm.runInContext('worldCells.fill(0)', eng);
  Maps8.advDesertBuild();
  Core.advPortalFrame(setBlockRaw, G, 58, 3);
  for (let y = G + 1; y <= G + 5; y++) {
    for (let x = 59; x <= 62; x++) {
      assert.strictEqual(cell(x, y, 3), B_PORTAL, 'desert 内口 @(' + x + ',' + y + ',3)');
      assert.ok(hitZ({px: 58, pz: 3}, x, 3), 'desert 内口命中 z 平面谓词');
    }
  }
  noOldGate('desert');
  const pd = Maps8.advMapArriveAt(Maps8.ADV_DESERT.gate);
  assert.strictEqual(pd.z, 6, 'desert 落点 z=3+3(北缘门内侧)');
  assert.strictEqual(pd.yaw, 0, 'desert face north yaw 0');
  stand(pd, 'desert');

  /* snow (58,155) 南缘 · z 平面 */
  vm.runInContext('worldCells.fill(0)', eng);
  Maps8.advSnowBuild();
  Core.advPortalFrame(setBlockRaw, G, 58, 155);
  for (let y = G + 1; y <= G + 5; y++) {
    for (let x = 59; x <= 62; x++) {
      assert.strictEqual(cell(x, y, 155), B_PORTAL, 'snow 内口 @(' + x + ',' + y + ',155)');
      assert.ok(hitZ({px: 58, pz: 155}, x, 155), 'snow 内口命中 z 平面谓词');
    }
  }
  noOldGate('snow');
  const ps = Maps8.advMapArriveAt(Maps8.ADV_SNOW.gate);
  assert.strictEqual(ps.z, 153, 'snow 落点 z=155−2(南缘门内侧)');
  stand(ps, 'snow');

  /* swamp (154,70) 东缘 · x 平面 */
  vm.runInContext('worldCells.fill(0)', eng);
  Maps8.advSwampBuild();
  Core.advPortalFrameX(setBlockRaw, G, 154, 70);
  for (let y = G + 1; y <= G + 5; y++) {
    for (let z = 71; z <= 74; z++) {
      assert.strictEqual(cell(154, y, z), B_PORTAL, 'swamp 内口 @(154,' + y + ',' + z + ')');
      assert.ok(hitX({px: 154, pz: 70}, 154, z), 'swamp 内口命中 x 平面谓词');
      assert.ok(cell(153, y, z) !== B_PORTAL && cell(155, y, z) !== B_PORTAL,
          'swamp 门面单 x 平面 @y=' + y + ',z=' + z);
    }
  }
  noOldGate('swamp');
  const pw = Maps8.advMapArriveAt(Maps8.ADV_SWAMP.gate);
  assert.strictEqual(pw.x, 152, 'swamp 落点 x=154−2(东缘门内侧)');
  stand(pw, 'swamp');
  assert.ok(!hitX({px: 154, pz: 70}, 154, 76), 'x 平面谓词偏出 z 跨度不命中(z=76 塔楼列外)');
  /* 注册表 face 随图常量单一权威派生(不复制) */
  const rowOf = (id) => Maps8.ADV_MAPS.find((r) => r.id === id);
  assert.strictEqual(rowOf('desert').gates[0].face, Maps8.ADV_DESERT.gate.face, 'desert face 派生');
  assert.strictEqual(rowOf('snow').gates[0].face, Maps8.ADV_SNOW.gate.face, 'snow face 派生');
  assert.strictEqual(rowOf('swamp').gates[0].face, Maps8.ADV_SWAMP.gate.face, 'swamp face 派生');
});

test('T8 西带两态建场(组 9): 锁定回归水带 · 解锁泥岸步道(恰 3 苔石恰 1 水洼) · 冒头让位 · 两态确定性 · 缺省=T7 现状 · 雾减半', () => {
  const G = Core.ADV_GROUND;
  const topOf = (x, z) => G + Core.advHeightAt(x, z); /* 列地形面(带内改写同款权威) */
  const rebuild = () => {/* 清场(fill 0)后全量重建: 解锁态换装以草皮守卫为前提,
     必须从空世界起建(壳层 rite/换图走 loadScene 清场链同构) */
    vm.runInContext('worldCells.fill(0)', eng);
    Core.advBuildWorld();
  };

  /* 锁定态(缺省全锁): 两次建场逐字节一致 + k13..18 列顶水(现状回归; 抽查行
     z64..106 避开铁坑西缘带 z38..50/NW 角融冰 z16..19/南带角区 z≥128——
     改写守卫「只换草皮」在这些区天然跳过, T7 现状同款) */
  rebuild();
  const lockA = snapshot();
  rebuild();
  assert.ok(lockA.equals(snapshot()), '锁定态两次建场逐字节一致');
  for (let z = 64; z <= 106; z += 6) {
    for (let x = 13; x <= 18; x++) {
      assert.strictEqual(cell(x, topOf(x, z), z), B_WATER, '锁定 (' + x + ',' + z + ') 列顶水');
    }
  }
  /* 冒头在位(锁定) */
  assert.strictEqual(cell(15, topOf(15, 48) + 1, 48), 14, '锁定冒头 (15,48)');
  assert.strictEqual(cell(16, topOf(16, 104) + 1, 104), 14, '锁定冒头 (16,104)');

  /* 解锁态: 两次建场逐字节一致 + 泥岸步道 + 冒头让位; 普查限定 z∈[24,127]
     (掷点域同款: 北避 NW 角角区换装, 南避南带绿洲水/沙的 SW 角区后写覆盖) */
  Core.advSetEdgeUnlockCounts({unlockedSwamp: 1});
  rebuild();
  const openA = snapshot();
  rebuild();
  assert.ok(openA.equals(snapshot()), '解锁态两次建场逐字节一致');
  let mossy = 0; let water = 0;
  for (let x = 13; x <= 18; x++) {
    for (let z = 24; z <= 127; z++) {
      const id = cell(x, topOf(x, z), z);
      if (id === 14) mossy++;
      if (id === B_WATER) water++;
    }
  }
  assert.strictEqual(mossy, 3, '解锁态深水带列顶恰 3 苔石垫脚(west-spec §4.3)');
  assert.strictEqual(water, 1, '解锁态深水带列顶恰 1 残留小水洼');
  assert.strictEqual(cell(13, topOf(13, 108), 108), 14, '苔石垫脚 (13,108)');
  assert.strictEqual(cell(14, topOf(14, 122), 122), 14, '苔石垫脚 (14,122)');
  assert.strictEqual(cell(15, topOf(15, 84), 84), 14, '苔石垫脚 (15,84)');
  assert.strictEqual(cell(16, topOf(16, 98), 98), B_WATER, '残留水洼 (16,98)');
  assert.strictEqual(cell(16, topOf(16, 98) - 1, 98), 2, '水洼泥底');
  assert.ok(cell(15, topOf(15, 48) + 1, 48) !== 14, '冒头 (15,48) 让位(解锁态该格无水体)');
  assert.ok(cell(16, topOf(16, 104) + 1, 104) !== 14, '冒头 (16,104) 让位');

  /* 复位 counts=null 重建 → 与缺省首建逐字节一致(缺省=T7 现状最强钉, 组 10 红线) */
  Core.advSetEdgeUnlockCounts(null);
  rebuild();
  assert.ok(snapshot().equals(lockA), 'counts 复位重建=缺省首建逐字节一致(老档零迁移)');

  /* 西带雾: 锁定锚 0.88/0.9/1 → 开放减半 0.44/0.45/0.5; sky/fogC/锚点距离不变 */
  const fogC = Core.advEdgeRgb(0xbcc5bf);
  for (const [x, fLock, fOpen] of [[15, 0.88, 0.44], [8, 0.9, 0.45], [2, 1, 0.5]]) {
    Core.advSetEdgeUnlockCounts(null);
    const lk = Core.advEdgeSkyAt(x, 80);
    assert.strictEqual(lk.dir, 'west', 'x=' + x + ' 主导边 west');
    assert.strictEqual(lk.fog, fLock, 'x=' + x + ' 锁定雾档(原表)');
    assert.deepStrictEqual(lk.fogC, fogC, 'x=' + x + ' 锁定雾色');
    Core.advSetEdgeUnlockCounts({unlockedSwamp: 1});
    const op = Core.advEdgeSkyAt(x, 80);
    assert.strictEqual(op.fog, fOpen, 'x=' + x + ' 开放雾减半档');
    assert.deepStrictEqual(op.sky, lk.sky, 'x=' + x + ' 天色不变');
    assert.deepStrictEqual(op.fogC, lk.fogC, 'x=' + x + ' 雾色不变');
    assert.strictEqual(op.dir, 'west', 'x=' + x + ' 主导边不变');
  }
  Core.advSetEdgeUnlockCounts(null);
  assert.strictEqual(Core.advEdgeSkyAt(15, 80).fog, 0.88, '复位后选表回锁定档(换表条件不触发)');
});

/* ============ 〔世界边界·T11〕过渡带主题夜怪判据(world-edge-tickets T11) ============ */

test('T11 主题判据: 四带落点→主题逐带钉 · 带缘边界值 · 腹地/东带=home 同池 · 角区检序', () => {
  const t = Core.advEdgeThemeAt;
  /* 逐带钉(带矩形与四带建场权威同源: 北 z0..23/南 z128..159/西 x0..31) */
  assert.strictEqual(t(80, 10), 'snow', '北带 (80,10) → snow 主题');
  assert.strictEqual(t(80, 145), 'desert', '南带 (80,145) → desert 主题');
  assert.strictEqual(t(10, 80), 'swamp', '西带 (10,80) → swamp 主题');
  assert.strictEqual(t(150, 80), null, '东带 (150,80) → null=home 同池(东向不设主题, 票面「东向维持」)');
  assert.strictEqual(t(80, 80), null, '腹地 (80,80) → null=home 同池');
  /* 带缘边界值(与建场矩形一字对齐: z<24 / z≥128 / x<32) */
  assert.strictEqual(t(80, 23.9), 'snow', 'z=23.9 仍在北带');
  assert.strictEqual(t(80, 24), null, 'z=24 已出北带(腹地行)');
  assert.strictEqual(t(80, 127.9), null, 'z=127.9 未进南带');
  assert.strictEqual(t(80, 128), 'desert', 'z=128 进南带');
  assert.strictEqual(t(31.9, 80), 'swamp', 'x=31.9 仍在西带');
  assert.strictEqual(t(32, 80), null, 'x=32 已出西带');
  /* 角区检序北→南→西取先(advEdgeTransitDirAt/advEdgeHintAt 同款裁定; 东向无主题不参序) */
  assert.strictEqual(t(10, 10), 'snow', 'NW 角区北先');
  assert.strictEqual(t(150, 10), 'snow', 'NE 角区北先于东');
  assert.strictEqual(t(10, 150), 'desert', 'SW 角区南先于西');
  assert.strictEqual(t(150, 150), 'desert', 'SE 角区南先于东');
});

test('T11 怪种配置表: 北 stray/南 husk/西 bogged 单种池 · 键集恰三 · 在册交叉 · CAP 不松动', () => {
  assert.deepStrictEqual(Core.ADV_EDGE_NIGHT_POOL.snow, [['stray', 1]], '北雪原带=流浪者(用户拍板既定)');
  assert.deepStrictEqual(Core.ADV_EDGE_NIGHT_POOL.desert, [['husk', 1]], '南沙漠带=尸壳(用户拍板既定)');
  assert.deepStrictEqual(Core.ADV_EDGE_NIGHT_POOL.swamp, [['bogged', 1]], '西沼泽带=沼骸(在册沼泽主题选型)');
  assert.deepStrictEqual(Object.keys(Core.ADV_EDGE_NIGHT_POOL).sort(), ['desert', 'snow', 'swamp'],
      '键集恰三: 东向/腹地不设键(home 同池走行池回落)');
  /* 与在册怪种交叉(数值表 mob-registry 唯一权威; 造型档案一怪一文件) */
  const types = vm.runInContext('MobRegistry.MOB_TYPES', eng);
  for (const t of ['stray', 'husk', 'bogged']) {
    assert.ok(types[t], '怪种在册 MOB_TYPES: ' + t);
    assert.ok(fs.existsSync(path.join(ROOT, 'js', 'mob-look', t + '.js')),
        '造型档案在册 mob-look/' + t + '.js');
  }
  /* 夜怪封顶红线不松动(儿童口径: 只换铺什么怪, 不换怎么铺) */
  assert.strictEqual(Core.ADV_NIGHT.CAP, 12, 'ADV_NIGHT.CAP 仍 12(T11 不松动)');
});

test('T11 池解析缝: 命中返共享池引用(零分配) · 未命中 null 回落 · 主题池经 advNightStepPool 出单', () => {
  assert.strictEqual(Core.advEdgeNightPoolAt(80, 10), Core.ADV_EDGE_NIGHT_POOL.snow, '北带返共享引用');
  assert.strictEqual(Core.advEdgeNightPoolAt(80, 145), Core.ADV_EDGE_NIGHT_POOL.desert, '南带返共享引用');
  assert.strictEqual(Core.advEdgeNightPoolAt(10, 80), Core.ADV_EDGE_NIGHT_POOL.swamp, '西带返共享引用');
  assert.strictEqual(Core.advEdgeNightPoolAt(150, 80), null, '东带 null=行池回落');
  assert.strictEqual(Core.advEdgeNightPoolAt(80, 80), null, '腹地 null=行池回落');
  /* 主题池与池注入通道(T2)同构: 到拍出单=主题怪(单种池任 rnd 必中主角) */
  const r = Core.advNightStepPool(1.9, 0.2, 18000, () => ({sky: 15, block: 0}),
      {x: 80, z: 10}, Math.random, Core.advEdgeNightPoolAt(80, 10));
  assert.strictEqual(r.spawn.type, 'stray', '北带主题池出单=流浪者');
  assert.strictEqual(r.spawn.x !== undefined && r.spawn.z !== undefined, true, '出单带环带落点(铺法路径不变)');
});

/* ---------- 篝火 T-C3 浇熄/重燃纯函数 (campfire-spec §3.4 两态互换) ---------- */

test('T-C3 浇熄几何: advCampfireQuenchHit — 四水平邻+正上有水=熄 · 正下/斜角不熄 · ' +
    '岩浆不熄 · 无水不熄', () => {
  assert.strictEqual(typeof Core.advCampfireQuenchHit, 'function',
      'advCampfireQuenchHit 在册(纯函数宿主, campfire-kit read 缝消费)');
  const IDS = vm.runInContext('({water: B_WATER, lava: B_LAVA})', eng);
  const cf = {x: 10, y: 20, z: 30};
  const mkRead = (cells) => {
    const set = new Set(cells);
    return (x, y, z) => (set.has(x + ',' + y + ',' + z) ? IDS.water : 0);
  };
  const hit = Core.advCampfireQuenchHit;
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['9,20,30'])), true, '西邻有水=熄');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['11,20,30'])), true, '东邻有水=熄');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['10,20,29'])), true, '北邻有水=熄');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['10,20,31'])), true, '南邻有水=熄');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['10,21,30'])), true, '正上有水=熄');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['10,19,30'])), false, '正下有水不熄(火在实体块顶, 底面不沾水)');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, mkRead(['9,20,29'])), false, '斜角不熄(十字面+顶, 非 3×3)');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, () => IDS.lava), false, '岩浆不熄(浇熄只认水)');
  assert.strictEqual(hit(cf.x, cf.y, cf.z, () => 0), false, '无水不熄');
});

test('T-C3 重燃话术: advCampfireRelightHint — 形状 {name,desc,tts} · desc 逐字定稿 · ' +
    'name=熄灭态方块名 · tts=desc 零第二文案源 · 禁词扫描', () => {
  const hint = Core.advCampfireRelightHint;
  assert.ok(hint && typeof hint === 'object', 'advCampfireRelightHint 在册(纯函数宿主)');
  const IDS = vm.runInContext('({out: B_CAMPFIRE_OUT})', eng);
  assert.strictEqual(hint.name, BLOCKS[IDS.out].name, '名字=熄灭态方块名(单源不誊写)');
  assert.strictEqual(hint.desc, '点一下，就能再点着的火堆', 'desc 逐字定稿(禁改写——逐字核对锚)');
  assert.strictEqual(hint.tts, hint.desc, 'tts=desc(同一句话零第二文案源)');
  for (const w of ['风', '升', '上升', '飞', '气流', '翅膀', '翼', '滑翔', '乘', '托', '任务', '倒计时']) {
    assert.ok(!hint.desc.includes(w) && !hint.name.includes(w),
        '禁词「' + w + '」零命中(⭐R2-3 不剧透红线, 与物品提示同词集)');
  }
});

/* ---------- 篝火烫伤纯函数双件 (篝火票据 T-C4, campfire-spec §3.6, ADR 0019) ----------
   支撑格采样判据(身份判据只读旗标, spec §6-6)与节拍累计(20tps 计划刻→秒, spec §4
   拍板案): 引擎计息器(voxel.js 支撑格采样, lavaAcc 同款)与模式层怪物结算
   (adventure.js)共用同一判据语义——判据单源=config campfire 旗标, 零第二份。
   不烫面(ADR 0019 例外边界): 熄灭态/燃尽后(空气)/物品与掉落形态(无采样)/
   气柱本身(支撑格非火格)一律 false; 起飞豁免=接触不满节拍零拍(无特殊豁免分支)。 */

test('T-C4 支撑格采样判据 advCampfireBurnHit: 燃烧态=烫 · 熄灭态/空气/其他方块不烫(不烫面, ADR 0019)', () => {
  assert.strictEqual(typeof Core.advCampfireBurnHit, 'function',
      'advCampfireBurnHit 在册(纯函数宿主, 引擎采样与模式怪物结算共用判据语义)');
  const IDS = vm.runInContext('({lit: B_CAMPFIRE, out: B_CAMPFIRE_OUT})', eng);
  assert.strictEqual(Core.advCampfireBurnHit(IDS.lit), true, '燃烧态篝火=烫(campfire 旗标 lit 单源)');
  assert.strictEqual(Core.advCampfireBurnHit(IDS.out), false, '熄灭态不烫(旗标 out, 同 id 族不同态)');
  assert.strictEqual(Core.advCampfireBurnHit(0), false, '空气不烫(燃尽后=方块消失, 支撑格无火)');
  assert.strictEqual(Core.advCampfireBurnHit(3), false, '普通方块(石头)不烫');
  assert.strictEqual(Core.advCampfireBurnHit(999), false, '未知 id 不烫(防御式, 表驱动判据)');
});

test('T-C4 节拍累计 advCampfireBurnStep: 每满 20 刻(1s)出 1 拍 · 0.9s 零拍 · 2.1s 恰 2 拍 · 余量回累积器', () => {
  assert.strictEqual(typeof Core.advCampfireBurnStep, 'function',
      'advCampfireBurnStep 在册(纯函数宿主, 模式层怪物节拍结算)');
  const step = Core.advCampfireBurnStep;
  const BEAT = vm.runInContext('CAMPFIRE.burnTick', eng); /* 20 刻=1s(spec §3.9, 参数单源) */
  let r = step(0, 0.9, BEAT);
  assert.strictEqual(r.fires, 0, '0.9s 不满一拍零拍(接触不足 1 秒不烫 — 起飞豁免机械面, ADR 0019)');
  assert.ok(Math.abs(r.acc - 0.9) < 1e-9, '余量 0.9s 回累积器(不丢账)');
  r = step(r.acc, 1.2, BEAT); /* 累计 2.1s */
  assert.strictEqual(r.fires, 2, '累计 2.1s 恰 2 拍(每满 1 秒 1 拍, 节拍边界可证)');
  assert.ok(Math.abs(r.acc - 0.1) < 1e-9, '余量 0.1s 回累积器');
  r = step(0, 2.5, BEAT); /* 大步进跨多拍(掉帧追平语义) */
  assert.strictEqual(r.fires, 2, '单步 2.5s 出 2 拍(大 dt 多拍不丢)');
  assert.ok(Math.abs(r.acc - 0.5) < 1e-9, '余量 0.5s 回累积器');
  r = step(0, 0, BEAT); /* 零帧空转 */
  assert.strictEqual(r.fires, 0, '零 dt 零拍(不喂即冻结同族口径)');
});

/* ---------- 篝火燃尽步进/档账清扫 (campfire T-C1, ADR 0018) ----------
   纯函数双件(advFurnaceClean 同居先例): 步进只管刻账(整刻入账, 单位=刻,
   spec §4 拍板案——20tps 累积器在 kit 侧量化, 这里见到的 ticks 已是整数),
   清扫只管存档形状([[posKey,{left}]], spec §3.8 campfires 档键同形)。
   台账条目形状 {x,y,z,left}: 与树苗 advSaplings 同款(到期回调要坐标做
   editBlock 收尾; 存档侧只挑 left——坐标可由 posKey 还原, 不双写)。 */

test('campfire 燃尽步进 advCampfiresStep: 整刻递减 · 到期出清单并删条 · 未到期留队 · 多条互不串', () => {
  assert.strictEqual(typeof Core.advCampfiresStep, 'function', 'advCampfiresStep 在册(纯函数宿主)');
  const map = new Map([
    ['10,20,30', {x: 10, y: 20, z: 30, left: 5}],
    ['11,20,30', {x: 11, y: 20, z: 30, left: 6000}],
    ['12,20,30', {x: 12, y: 20, z: 30, left: 1}],
  ]);
  const due = Core.advCampfiresStep(map, 1);
  /* 递减: 全员 −1(整刻入账, 零浮点) */
  assert.strictEqual(map.get('10,20,30').left, 4, '未到期 −1 留队');
  assert.strictEqual(map.get('11,20,30').left, 5999, '满时长条目同步 −1');
  /* 到期: 出清单(带坐标供燃尽收尾)+从台账删条 */
  assert.strictEqual(due.length, 1, '恰一条到期');
  assert.deepStrictEqual(due[0], {x: 12, y: 20, z: 30, left: 1}, '到期条目=递减后原对象(坐标在册)');
  assert.strictEqual(map.has('12,20,30'), false, '到期条目已删(侧账零残留)');
  /* 一步跨多刻: 大步一次到负也只出一条(整刻语义, 不产生重复回调) */
  const due2 = Core.advCampfiresStep(map, 100);
  assert.deepStrictEqual(due2, [{x: 10, y: 20, z: 30, left: -95}], '一步跨百刻: 大步条目出清单');
  assert.strictEqual(map.get('11,20,30').left, 5899, '其他条目同刻推进互不串');
  assert.strictEqual(map.size, 1, '台账只剩满时长条目');
  /* 空台账: 空清单零炸 */
  assert.deepStrictEqual(Core.advCampfiresStep(new Map(), 5), [], '空台账空清单');
});

test('campfire 档账清扫 advCampfiresClean: [[posKey,{left}]] 存档形状 · 零/负刻残账不进档 · 空台账空数组', () => {
  assert.strictEqual(typeof Core.advCampfiresClean, 'function', 'advCampfiresClean 在册(纯函数宿主)');
  const map = new Map([
    ['3,14,15', {x: 3, y: 14, z: 15, left: 2999}],
    ['4,14,15', {x: 4, y: 14, z: 15, left: 0}], /* 燃尽残账: 不进档(encode 防膨胀) */
    ['5,14,15', {x: 5, y: 14, z: 15, left: -7}], /* 负刻残账: 同不进 */
  ]);
  const out = Core.advCampfiresClean(map);
  assert.ok(Array.isArray(out), '返回数组(存档 campfires 字段形状)');
  assert.deepStrictEqual(out, [['3,14,15', {left: 2999}]],
      '条目=[posKey,{left}] 二元组: 只挑 left, 坐标不双写(§3.8 档键同形)');
  assert.deepStrictEqual(Core.advCampfiresClean(new Map()), [], '空台账空数组');
});

/* ---------- 篝火 T-C5: 档键解码与重放对账(campfire-spec §3.8/§4, ADR 0018) ----------
   decode: [[posKey,{left}]] → Map(posKey→{x,y,z,left})(mode 一行灌装对齐 furnaces
   先例); 非法整条拒收不抛(advFurnaceValid「非法整条拒收」口径)。reconcile: 纯
   查询三清单——lit=当前场景燃烧态 posKey 集(edits 全量权威), sceneOf(posKey)→
   是否属于当前场景(布尔, mode 层闭包), 跨图键不在三清单(跨图同烧保留)。 */

test('T-C5 档键解码 advCampfiresDecode: [[posKey,{left}]]→Map(posKey→{x,y,z,left}) — 坐标还原+缺键容忍', () => {
  assert.strictEqual(typeof Core.advCampfiresDecode, 'function', '解码纯函数在场(slot decode 灌装缝)');
  const m = Core.advCampfiresDecode([['1,2,3', {left: 100}], ['4,5,6', {left: 200}]]);
  assert.ok(m instanceof Map, '返回 Map(可直接灌台账)');
  assert.strictEqual(m.size, 2, '两条全收');
  assert.deepStrictEqual(m.get('1,2,3'), {x: 1, y: 2, z: 3, left: 100}, '条目=坐标还原+left(可直 set 台账)');
  assert.deepStrictEqual(m.get('4,5,6'), {x: 4, y: 5, z: 6, left: 200}, '第二条同形');
  assert.deepStrictEqual(Core.advCampfiresDecode([]), new Map(), '空档空 Map');
  assert.deepStrictEqual(Core.advCampfiresDecode(undefined), new Map(), '旧档缺键容忍(undefined→空 Map, 零迁移)');
});

test('T-C5 解码拒收(整条拒收不抛): 负刻/零刻/非整数/坏值/越界坐标/垃圾键/非数组对 — 合法零夹带', () => {
  assert.strictEqual(typeof Core.advCampfiresDecode, 'function', '解码纯函数在场(守卫: 缺席即干净红)');
  const bad = [
    ['1,2,3', {left: -1}], /* 负刻 */
    ['1,2,3', {left: 0}], /* 零刻(encode 清扫永不产 ≤0, 进档即坏) */
    ['1,2,3', {left: 2.5}], /* 非整数(§4 整刻域) */
    ['1,2,3', {left: 'abc'}], /* 字符串 */
    ['1,2,3', {left: null}], /* null */
    ['99999,2,3', {left: 10}], /* x 越界(世界外) */
    ['1,-2,3', {left: 10}], /* y 负 */
    ['1,2,99999', {left: 10}], /* z 越界 */
    ['1,2', {left: 10}], /* 缺段 */
    ['1,2,3,4', {left: 10}], /* 多段 */
    ['no-comma', {left: 10}], /* 无逗号 */
    [null, {left: 10}], /* 键 null */
    ['1,2,3', null], /* 值 null */
    ['1,2,3', 'x'], /* 值非对象 */
    ['1,2,3'], /* 非数组对(缺值) */
    'junk', /* 条目非数组 */
  ];
  const m = Core.advCampfiresDecode(bad);
  assert.strictEqual(m.size, 0, '全部整条拒收(不抛错零炸)');
  /* 混合批: 合法保留+非法拒收同批互不拖累 */
  const mixed = Core.advCampfiresDecode([['7,8,9', {left: 300}], ['bad', {left: 5}], ['2,3,4', {left: -1}]]);
  assert.strictEqual(mixed.size, 1, '混合批只收合法');
  assert.deepStrictEqual(mixed.get('7,8,9'), {x: 7, y: 8, z: 9, left: 300}, '合法条形状不变');
});

test('T-C5 重放对账 advCampfiresReconcile: 纯查询三清单 — keep/drop/plant + 跨图键不核销 + 台账零改动', () => {
  assert.strictEqual(typeof Core.advCampfiresReconcile, 'function', '对账纯函数在场(对账落点灌装缝)');
  const map = new Map([
    ['1,2,3', {x: 1, y: 2, z: 3, left: 5000}], /* lit 在 → keep */
    ['5,6,7', {x: 5, y: 6, z: 7, left: 6000}], /* lit 无 → drop(僵账) */
    ['n|8,9,10', {x: 8, y: 9, z: 10, left: 4000}], /* 跨图键 → 不核销(跨图同烧保留) */
  ]);
  const lit = new Set(['1,2,3', '9,9,9']);
  const sceneOf = (k) => k.indexOf('|') < 0; /* 布尔: 裸键=home 当前场景, 带前缀=跨图 */
  const before = [];
  for (const [k, e] of map) before.push([k, e.left]);
  const r = Core.advCampfiresReconcile(map, {lit, sceneOf});
  assert.deepStrictEqual(r.keep, ['1,2,3'], '在账在世=keep(刻数原样)');
  assert.deepStrictEqual(r.drop, ['5,6,7'], '在账无世=drop(僵账核销)');
  assert.deepStrictEqual(r.plant, [['9,9,9', {x: 9, y: 9, z: 9, left: 6000}]],
      '在世无账=plant(对偶形 [posKey,条目] 可直灌, 满时长 6000=spec §3.9)');
  assert.ok(!r.keep.includes('n|8,9,10') && !r.drop.includes('n|8,9,10'),
      '跨图键不入三清单(sceneOf≠当前, 他图条目留档跨图同烧)');
  const after = [];
  for (const [k, e] of map) after.push([k, e.left]);
  assert.deepStrictEqual(after, before, '纯查询: 台账零改动(灌装归消费方)');
});

/* ============ 〔world-tuning·T-W1〕W1-00 基线锁: 160² 七场景建场快照 ============
   sized-world 装具(test/helpers/sized-world.js, 独立 vm 源码装载——require 缓存
   一进程一尺寸, 装具注释说明)。零变化锁: 绿 → 绿, 不凑红; 有牙自证=翻转一格
   哈希必变 + NCX=15(240²) 建场必异于锁值。锁值取自基线 54e52dd 实跑
   (wt-w1-probe-baseline 探针, 仓外临时件), 不凭记忆。越界写哨兵
   (setBlockRaw 检查版, 记账不拦——审计 §1.3 回卷语义保留)随锁跑:
   160² 七场景必须零命中, 命中=现网潜伏越界写, 上报不静默修。 */

const {mkSizedWorld} = require('./helpers/sized-world.js');

const SNAP_160 = {
  /* T-FOR-10×18×17 三票合并重登记(2026-12-01): home 因三笔实体化共存漂移——
     T-FOR-17 黑巢地上前庭(K-04 地表段, 内容矩形 x[18,36]xz[64,84])、
     T-FOR-18 K-09 近巢地窖(掏腔+巢心件+地表读法+地盘标记环)与 T-FOR-10
     地下批 A 掏洞(advBuildUndergroundCarve 实体化, 160² E-8 生成 8 件:
     E4/J2/E3/金腔/灯房coal/车场/东坡/北环巷); 差分比对见
     test/adventure-k-core.test.js 建场①(T-FOR-18 FOOTPRINT 六矩形)、
     test/adventure-forecourt-build.test.js F4(T-FOR-17 足迹)、
     test/adventure-underground-build.test.js「建场① 差分」(T-FOR-10 十五件,
     全部固体→空气)与 test/adventure-loot-build.test.js 建场①(三票足迹
     并集面); 其余六场景逐字不变。沿革(实跑链): 6002770109443b63(T-FOR-06
     前) → d7e19ff5(T-FOR-06) → 79664dc8(T-FOR-17 前庭) → 6d3d007c(T-FOR-18
     地窖, 单票态) → 5357f953(17+18 合并态) → 7238a52d(T-FOR-10 单票态) →
     43bad3a5(三票合并态) → 2541aa0e(T-FOR-10-R3 金腔-E 层位共面修: 腔空气
     起 = E3 同列站位 4/5/5/6, 平接; 前值层位低 1 格评审 G1) → 32d049a8
     (T-FOR-11 批 B: 新手硐道口×2+TN-V 接口厅+保底矿/富脉/金腔落矿+
     ADV_ORES[].p 密度回填, 差分见 test/adventure-underground-dress-build.test.js
     建场① 与同名单测 T-FOR-11 段; 六场景仍逐字不变) */
  home: '32d049a89ea2c9a116fefa3ee1b0573350b763cc599919850633215057dea48c',
  desert: '77f1b211f75d4ff58b65dbb0d27ac0953841344743c17152e2535b07aea26750',
  snow: '2c888e9039acb1603223f91ce0e68f6dadc0e974fa71abbb55904359259da5c4',
  swamp: 'd675c3d85ebea79d8987ccb1bb1d616f116c9c8846e8eb6098c072a123586450',
  nether: 'de642e590ee4e83f54f8f2174325d2b8bece969862161d632bff303cb824cbf3',
  den: '7d177bd95a32df4a8394d5c92b7a868824a5e21e1a30f21d3dffe78366ee7b54',
  town: 'b0858b8a2b499e0d84356d8d64a37e4d9ba23afc15a71f666368ca5311d80168',
};

test('W1-00 160² 七场景建场快照锁: sha256(worldCells) 逐字节锁定 + 越界写哨兵零命中(零变化锁)', () => {
  for (const scene of Object.keys(SNAP_160)) {
    const w = mkSizedWorld({size: 160});
    w.build(scene);
    assert.strictEqual(w.hash(), SNAP_160[scene],
        scene + ' 160² 建场快照漂移(T-FOR-11 批 B 随票重定 2026-12-01, ' +
        '差分见 adventure-underground-dress-build/underground-build/forecourt-build/' +
        'k-core/loot-build 五专题; 红线: 默认尺寸逐值不变)');
    assert.deepStrictEqual(w.oob(), [], scene + ' 越界写哨兵零命中(命中=现网潜伏越界写, 上报不静默修)');
  }
});

test('W1-00 快照锁有牙自证: 翻转一格哈希必变 + 240²(NCX=15) 建场必异于 160² 锁值', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const before = w.hash();
  w.flip(80, 30, 80);
  assert.notStrictEqual(w.hash(), before, '翻转一格哈希必变(锁有牙, 非恒真断言)');
  const big = mkSizedWorld({size: 240});
  big.build('home');
  assert.notStrictEqual(big.hash(), SNAP_160.home, '240² home 建场必异于 160² 锁值(装具尺寸注入有牙)');
});

/* ============ 〔world-tuning·T-W1〕W1-01 o 权威与边缘几何纯函数 ============
   契约名冻结(架构 §6): advContentOffset / ADV_O / ADV_EDGE_BASE /
   advEdgeGeom(W, D, base?) / ADV_EDGE_GEOM——o 的唯一出入口与 (W, D) →
   世界坐标纯几何。回归锚=160² 字面夹具(验收允许面: 「权威表与 (160,160)
   回归锚夹具除外」); 派生锚=320²/480² 逐值(spec §2.2.3 重锚规则: 离边
   距离不变、沿边 +o)。本卡只加不接: 新符号尚无消费者, W1-02 才接线。
   字段契约(判据层 W1-02 与门表派生按此消费):
     o {x,z} · north {depth, rect, gate, hintZ, taperX} ·
     south {depth, rect, gate, hintZ, ridge{z1,z2}} ·
     west {depth, rect, gate, hintX, deep{x1,x2}} ·
     east {depth, rect, gate, fenceX, transitX, padX, signX, openZ[2], wall{lo,hi}} ·
     homeGates {north,south,west,east} 各 {px,pz,face} */

test('W1-01 advContentOffset 纯函数: 外扩居中 o=(S−160)/2 逐档锚 + 逐轴独立 + 无钳位', () => {
  const off = Core.advContentOffset;
  assert.deepStrictEqual(off(160, 160), {x: 0, z: 0}, '160² o=0(默认尺寸零偏移)');
  assert.deepStrictEqual(off(240, 240), {x: 40, z: 40}, '240² o=40');
  assert.deepStrictEqual(off(320, 320), {x: 80, z: 80}, '320² o=80');
  assert.deepStrictEqual(off(480, 480), {x: 160, z: 160}, '480² o=160');
  assert.deepStrictEqual(off(320, 160), {x: 80, z: 0}, '逐轴独立(W, D 各算)');
  assert.deepStrictEqual(off(100, 100), {x: -30, z: -30}, '无钳位(纯算术, 不读全局)');
});

test('W1-01 ADV_O 装载期常量: = advContentOffset(WORLD_W, WORLD_D), 本域(160²)为 {0,0}', () => {
  assert.deepStrictEqual(Core.ADV_O, Core.advContentOffset(api.WORLD_W, api.WORLD_D),
      '装载期派生(尺寸档是真源, o 永远是派生量)');
  assert.deepStrictEqual(Core.ADV_O, {x: 0, z: 0}, '本域 160² o=0');
});

test('W1-01 ADV_EDGE_BASE 是 advEdgeGeom 的缺省表', () => {
  assert.strictEqual(typeof Core.ADV_EDGE_BASE, 'object', '160 基准权威表在册');
  assert.deepStrictEqual(Core.advEdgeGeom(160, 160), Core.advEdgeGeom(160, 160, Core.ADV_EDGE_BASE),
      '缺省参数 g=ADV_EDGE_BASE(变异测试经显式表注入, 架构 §2.1 缝 1)');
});

test('W1-01 advEdgeGeom(160,160) 回归锚: 四门逐值=现网门表(字面夹具)', () => {
  const g = Core.advEdgeGeom(160, 160);
  assert.deepStrictEqual(g.homeGates, {
    north: {px: 58, pz: 23, face: 'north'},
    south: {px: 54, pz: 128, face: 'south'},
    west: {px: 31, pz: 70, face: 'west'},
    east: {px: 156.5, pz: 72.5, face: 'east'},
  }, '四门=ADV_HOME_EDGE_GATES 现网逐值(adventure-maps-core.js 门表)');
  assert.deepStrictEqual(g.south.gate, {px: 54, pz: 128, face: 'south'}, 'south 带门=南门(同一几何)');
  assert.deepStrictEqual(g.east.gate, {px: 156.5, pz: 72.5, face: 'east'}, 'east 带门=东门(同一几何)');
});

test('W1-01 advEdgeGeom(160,160) 回归锚: 四向带矩形逐值=现网建场矩形', () => {
  const g = Core.advEdgeGeom(160, 160);
  assert.deepStrictEqual(g.north.rect, {x1: 0, x2: 159, z1: 0, z2: 23}, '北带矩形(z∈[0,24) 全 x)');
  assert.deepStrictEqual(g.south.rect, {x1: 0, x2: 159, z1: 128, z2: 159}, '南带矩形(z∈[128,160) 全 x)');
  assert.deepStrictEqual(g.west.rect, {x1: 0, x2: 31, z1: 0, z2: 159}, '西带矩形(x∈[0,32) 全 z)');
  assert.deepStrictEqual(g.east.rect, {x1: 128, x2: 159, z1: 0, z2: 159}, '东带矩形(x∈[128,159] 全 z, 内缘=栅栏线−29)');
});

test('W1-01 advEdgeGeom(160,160) 回归锚: 触发线/引导区/保护判据抽样=现网逐值', () => {
  const g = Core.advEdgeGeom(160, 160);
  assert.strictEqual(g.east.fenceX, 157, '东栅栏线 x157');
  assert.strictEqual(g.east.transitX, 157, '东触发线=栅栏线(T-SEAM-02)');
  assert.deepStrictEqual(g.east.openZ, [74, 75], '门口开间 z74/75(ADV_TOWN_GATE_OPEN_Z 同值)');
  assert.deepStrictEqual(g.east.wall, {lo: 66, hi: 90}, '镇界矮墙中段 z66..90(ADV_TOWN_WALL_ZONE 同值)');
  assert.strictEqual(g.east.padX, 154, '回家门墩 x154(T-SEAM-03)');
  assert.strictEqual(g.east.signX, 156, '镇门楼 x156');
  assert.strictEqual(g.north.taperX, 144, '北山脊收势起点=栅栏线−13');
  assert.strictEqual(g.north.hintZ, 18, '北引导区 z≤18');
  assert.strictEqual(g.south.hintZ, 140, '南引导区 z≥140');
  assert.strictEqual(g.west.hintX, 22, '西引导区 x≤22');
  assert.deepStrictEqual(g.south.ridge, {z1: 144, z2: 147}, '南沙丘脊列 z144..147');
  assert.deepStrictEqual(g.west.deep, {x1: 13, x2: 18}, '西深水带 x13..18');
});

test('W1-01 advEdgeGeom(320,320) 派生锚: 门贴新边离边距离不变(重锚规则, spec §2.2.3 例逐值)', () => {
  const g = Core.advEdgeGeom(320, 320);
  assert.deepStrictEqual(g.o, {x: 80, z: 80}, 'o=80');
  assert.deepStrictEqual(g.homeGates, {
    north: {px: 138, pz: 23, face: 'north'},
    south: {px: 134, pz: 288, face: 'south'},
    west: {px: 31, pz: 150, face: 'west'},
    east: {px: 316.5, pz: 152.5, face: 'east'},
  }, '320² 四门: 离边距离不变、沿边 +o(南门 (134,288)=spec 例子逐值)');
  assert.deepStrictEqual(g.south.rect, {x1: 0, x2: 319, z1: 288, z2: 319}, '南带贴新南缘');
  assert.deepStrictEqual(g.east.rect, {x1: 288, x2: 319, z1: 0, z2: 319}, '东带贴新东缘');
  assert.strictEqual(g.east.fenceX, 317, '栅栏线跟随=317');
  assert.strictEqual(g.east.transitX, 317, '东触发线跟随');
  assert.deepStrictEqual(g.east.openZ, [154, 155], '开间沿边 +o');
  assert.deepStrictEqual(g.east.wall, {lo: 146, hi: 170}, '矮墙中段沿边 +o');
  assert.strictEqual(g.east.padX, 314, '门墩离边 d=5 不变');
  assert.strictEqual(g.east.signX, 316, '门楼离边 d=3 不变');
  assert.strictEqual(g.north.taperX, 304, '收势起点=栅栏线−13');
  assert.deepStrictEqual(g.south.ridge, {z1: 304, z2: 307}, '南脊列离边 d∈[12,15] 不变');
  assert.deepStrictEqual(g.west.deep, {x1: 13, x2: 18}, '西深水带 d∈[13,18] 不变');
  assert.strictEqual(g.south.hintZ, 300, '南引导区离边 d=19 不变');
  assert.strictEqual(g.north.hintZ, 18, '北引导区不变');
  assert.strictEqual(g.west.hintX, 22, '西引导区不变');
});

test('W1-01 advEdgeGeom(480,480) 抽样: 同法外推逐值', () => {
  const g = Core.advEdgeGeom(480, 480);
  assert.deepStrictEqual(g.o, {x: 160, z: 160}, 'o=160');
  assert.strictEqual(g.south.rect.z1, 448, '南带内缘 448');
  assert.strictEqual(g.homeGates.south.pz, 448, '南门 pz=448');
  assert.strictEqual(g.homeGates.south.px, 214, '南门 px=54+160');
  assert.strictEqual(g.east.fenceX, 477, '栅栏线 477');
  assert.strictEqual(g.east.gate.px, 476.5, '东门 476.5(半格值二进制精确)');
  assert.strictEqual(g.east.gate.pz, 232.5, '东门 pz=72.5+160');
  assert.deepStrictEqual(g.east.openZ, [234, 235], '开间 234/235');
  assert.strictEqual(g.north.taperX, 464, '收势 464');
});

test('W1-01 四向门离边距离不变性: 160/320/480 三档同值(重锚规则的不变量读法)', () => {
  for (const S of [160, 320, 480]) {
    const g = Core.advEdgeGeom(S, S);
    assert.strictEqual(g.homeGates.north.pz, 23, S + '² 北门离北缘 23');
    assert.strictEqual((S - 1) - g.homeGates.south.pz, 31, S + '² 南门离南缘 31');
    assert.strictEqual(g.homeGates.west.px, 31, S + '² 西门离西缘 31');
    assert.strictEqual((S - 1) - g.homeGates.east.px, 2.5, S + '² 东门离东缘 2.5');
  }
});

test('W1-01 ADV_EDGE_GEOM 装载期常量: = advEdgeGeom(WORLD_W, WORLD_D), 含 homeGates', () => {
  assert.deepStrictEqual(Core.ADV_EDGE_GEOM, Core.advEdgeGeom(api.WORLD_W, api.WORLD_D), '装载期一次求值');
  assert.ok(Core.ADV_EDGE_GEOM.homeGates && Core.ADV_EDGE_GEOM.homeGates.south, '含 homeGates(门表派生缝的供给端)');
});

/* ============ T-W6a C10: 放置合法性与门床落点的细件支承(§6.2) ============
   thin 新块支承判据从 solid 换 topFlat(顶面全高平坦): 下半砖顶/楼梯低踏面
   /栅栏碰撞顶不承火把引线(拒), 上半砖顶/楼梯高级顶/整块顶承(守); 覆盖
   放置 belowId 同判据; 门床下方同理。楼梯低踏面/高级顶用 hit.py(C7 命中
   点)区分——签名不动(§8.2), hit 对象多带一字段。 */

test('C10-2 advPlaceCheck 细件支承(红): 火把引线对下半砖顶/楼梯低踏面(py=格半)/栅栏碰撞顶(py=格+1.75) → 拒; ' +
    '对上半砖顶/楼梯高级顶(py=格顶)/整块顶 → 可(守); 覆盖 belowId 下半砖拒上半砖整块可(守)', () => {
  const bad = [];
  const chk = (name, got, want) => {
    if (got !== want) bad.push(name + ' 得 ' + got + '(want ' + want + ')');
  };
  const hitTop = (py) => ({x: 5, y: 24, z: 5, nx: 0, ny: 1, nz: 0, py});
  let r = Core.advPlaceCheck(hitTop(24.5), 48, 83, 0);
  chk('火把对下半砖顶', r.ok, false);
  r = Core.advPlaceCheck(hitTop(24.5), 21, 83, 0);
  chk('引线对下半砖顶', r.ok, false);
  r = Core.advPlaceCheck(hitTop(24.5), 48, 90, 0);
  chk('火把对楼梯低踏面', r.ok, false);
  r = Core.advPlaceCheck(hitTop(25), 48, 90, 0);
  chk('火把对楼梯高级顶', r.ok, true);
  r = Core.advPlaceCheck(hitTop(25.75), 48, 97, 0);
  chk('火把对栅栏碰撞顶', r.ok, false);
  r = Core.advPlaceCheck(hitTop(25), 48, 84, 0);
  chk('火把对上半砖顶', r.ok, true);
  r = Core.advPlaceCheck(hitTop(25), 48, 3, 0);
  chk('火把对整块顶', r.ok, true);
  const cov = (belowId) => Core.advPlaceCheck(hitTop(25), 48, 40, 0, belowId);
  chk('覆盖 belowId 下半砖', cov(83).ok, false);
  chk('覆盖 belowId 上半砖', cov(84).ok, true);
  chk('覆盖 belowId 整块', cov(3).ok, true);
  assert.deepStrictEqual(bad, [], 'advPlaceCheck 细件支承违例(红因: solidSup 只看 solid): ' +
      bad.join('; '));
});

test('C10-3 门床落点细件支承(红): 下方下半砖 → nosupport; 上半砖 → 可(守)', () => {
  const bad = [];
  const p = {x: 10.5, y: 13, z: 20.5};
  const below = (id) => (x, y, z) => (y === 12 ? id : 0);
  let r = Core.advDoorSiteOk(below(83), p, 12, 13, 20);
  if (!(r.ok === false && r.reason === 'nosupport')) {
    bad.push('门下方下半砖 得 ' + JSON.stringify(r) + '(want nosupport)');
  }
  r = Core.advDoorSiteOk(below(84), p, 12, 13, 20);
  if (r.ok !== true) bad.push('门下方上半砖 得 ' + JSON.stringify(r) + '(want ok)');
  r = Core.advBedSiteOk(below(83), p, 0, 12, 13, 20);
  if (!(r.ok === false && r.reason === 'nosupport')) {
    bad.push('床下方下半砖 得 ' + JSON.stringify(r) + '(want nosupport)');
  }
  r = Core.advBedSiteOk(below(84), p, 0, 12, 13, 20);
  if (r.ok !== true) bad.push('床下方上半砖 得 ' + JSON.stringify(r) + '(want ok)');
  assert.deepStrictEqual(bad, [], '门床落点违例(红因: 支承判 solid===false 只排非实心): ' +
      bad.join('; '));
});

/* ============ T-W6a C11 产线落位(tracer bullet: 小屋有薄檐与东窗、畜栏透空栅栏的机器可证面) ============ */

test('C11 小屋产线落位(红): 檐板外扩一圈 32 格下半砖(y28) + 东窗玻璃板 + 窗台上半砖; 屋顶/门洞/角柱/墙体/地板不变(DB-L1~L3)', () => {
  Core.advBuildWorld();
  const h = Core.ADV_HUT;
  /* 檐板: ADV_HUT 外扩一格的边框 32 格, y=28, 下半砖(DB-L1) */
  let ring = 0;
  for (let x = h.x1 - 1; x <= h.x2 + 1; x++) {
    for (let z = h.z1 - 1; z <= h.z2 + 1; z++) {
      const onRing = x === h.x1 - 1 || x === h.x2 + 1 ||
          z === h.z1 - 1 || z === h.z2 + 1;
      if (onRing) {
        assert.strictEqual(cell(x, 28, z), B_SLAB_PLANKS,
            '檐板下半砖 (' + x + ',' + z + ') 实 ' + cell(x, 28, z));
        ring++;
      }
    }
  }
  assert.strictEqual(ring, 32, '檐板边框恰 32 格(9×9 外圈)');
  /* 屋顶本体 7×7 仍是木板(DB-L1) */
  let roof = 0;
  for (let x = h.x1; x <= h.x2; x++) {
    for (let z = h.z1; z <= h.z2; z++) {
      assert.strictEqual(cell(x, 28, z), 6, '屋顶木板 (' + x + ',' + z + ')');
      roof++;
    }
  }
  assert.strictEqual(roof, 49, '屋顶本体恰 7×7');
  /* 东窗玻璃板 + 窗台上半砖(DB-L2) */
  assert.strictEqual(cell(h.x2, 26, h.z1 + 3), B_GLASS_PANE,
      '东窗玻璃板 实 ' + cell(h.x2, 26, h.z1 + 3));
  assert.strictEqual(cell(h.x2 + 1, 25, h.z1 + 3), B_SLAB_PLANKS_TOP,
      '窗台上半砖 实 ' + cell(h.x2 + 1, 25, h.z1 + 3));
  /* 既有结构不变(DB-L3): 门洞/角柱/墙体/地板 */
  const doorX = Math.floor((h.x1 + h.x2) / 2);
  assert.strictEqual(cell(doorX, 25, h.z1), 0, '门洞下不变');
  assert.strictEqual(cell(doorX, 26, h.z1), 0, '门洞上不变');
  assert.strictEqual(cell(h.x1, 25, h.z1), 5, '角柱原木不变');
  assert.strictEqual(cell(h.x1 + 1, 26, h.z1), 6, '北墙木板不变');
  assert.strictEqual(cell(h.x1 + 1, 24, h.z1 + 1), 6, '屋内地板不变');
});

test('C11 三档同位(红; DB-L7): 160/320/480 檐板/窗/窗台随内容核同位(§7.8 钉档)', () => {
  for (const size of [160, 320, 480]) {
    const w = mkSizedWorld({size});
    w.build('home');
    const [hx1, hx2, hz1, hz2] = w.run(
        '[ADV_HUT.x1, ADV_HUT.x2, ADV_HUT.z1, ADV_HUT.z2]'); /* 装具 run 自带 JSON 往返: 传数组字面量得数组(传 stringify 串会二次打包成字符串) */
    const cells = w.cells();
    const at = (x, y, z) => cells[(y * w.D + z) * w.W + x];
    /* 坐标随 o=(S−160)/2 平移, 相对小屋盒读数同(DB-L7 同位) */
    assert.strictEqual(at(hx1 - 1, 28, hz1 - 1), B_SLAB_PLANKS, size + '² 檐板西北角');
    assert.strictEqual(at(hx2 + 1, 28, hz2 + 1), B_SLAB_PLANKS, size + '² 檐板东南角');
    assert.strictEqual(at(hx1 - 1, 28, Math.floor((hz1 + hz2) / 2)), B_SLAB_PLANKS,
        size + '² 檐板西缘中段');
    assert.strictEqual(at(hx2 + 1, 28, hz1 + 3), B_SLAB_PLANKS, size + '² 檐板东缘窗位');
    assert.strictEqual(at(hx2, 26, hz1 + 3), B_GLASS_PANE, size + '² 东窗玻璃板');
    assert.strictEqual(at(hx2 + 1, 25, hz1 + 3), B_SLAB_PLANKS_TOP, size + '² 窗台上半砖');
  }
});

/* ============ T-FOR-09 建场骨架: 六新模块恒等接线 + 判据薄函数 + 总装新序 ============
   票面验收(impl-plan §B.3): 五个新入口是恒等函数——160² 快照不变是真断言;
   交界表对着消费端断言(见 adventure-junction-registry.test.js); 档位判据在
   160/240/320/480 四档各取点; boot 冒烟绿(六新行进 index.html 后由既有
   boot.test.js 全链兜底)。
   〔判据沿革(合并解, 经理裁)〕恒等差分「差异空集」已随实体化票展基为
   「差异 ⊆ 申报足迹并集」真执法: T-FOR-17(前庭矩形) → T-FOR-18(K-09 六矩形,
   判据改数值解析修字符串格空转缺陷) → T-FOR-10(批 A 15 件, fp 表自
   test/helpers/underground-pieces.js 引用单一权威)——并集外任何漂移仍红,
   守护面只扩不缩; 本段与各票 build 专题互补(专题守掏洞面自身语义与申报
   逐格几何, 本段守除三票足迹外零漂移的全量差分)。 */
const T09_BASE = '44aba2bfffad4991c4c59e6f5804fd595e9e38a7'; /* 集成 tip(本票施工基线) */
const {FILES: T09_FILES} = require('./helpers/sized-world.js');
const {execSync: t09ExecSync} = require('node:child_process');

/* 六新模块(09 新建; 装载序 = index.html 定序: junction-registry 在
   loot-registry 之后 paths-core 之前, 分区四件紧随 dims-core 之后) */
const T09_NEW = ['js/adventure-junction-registry.js', 'js/adventure-paths-core.js',
  'js/adventure-underground-core.js', 'js/adventure-north-core.js',
  'js/adventure-south-core.js', 'js/adventure-k-core.js'];

/* 差分硬清单: 缺省 FILES 先滤除六新件再按票定序直插(strip-then-insert,
   loot-build.test.js 先例口径)——缺省 FILES 纳管六新件后, 不滤除会与硬清单
   叠加重装载(顶层 const 重复声明 SyntaxError); 红期新件文件缺席 ENOENT 即红,
   红因指向缺席文件, 不做在册退化(T-FOR-08 盲区教训) */
function t09SkeletonFiles() {
  const bare = T09_FILES.filter((f) => T09_NEW.indexOf(f) < 0);
  const out = [];
  for (const f of bare) {
    if (f === 'js/adventure-loot-registry.js') {
      out.push(f, 'js/adventure-junction-registry.js', 'js/adventure-paths-core.js');
    } else if (f === 'js/town-npc-anchor-core.js') {
      out.push('js/adventure-underground-core.js', 'js/adventure-north-core.js',
          'js/adventure-south-core.js', 'js/adventure-k-core.js', f);
    } else {
      out.push(f);
    }
  }
  return out;
}

/* 差异格坐标清单(两 Buffer 逐字节; 同 test/adventure-loot-build.test.js 口径) */
function t09DiffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push(x + ',' + y + ',' + z);
    }
  }
  return out;
}

function t09OldCoreSources() {
  return {'js/adventure-core.js': t09ExecSync(
      'git show ' + T09_BASE + ':js/adventure-core.js',
      {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8')};
}

/* T-FOR-11 p 回填矿石域判据(T-FOR-11 随票展基, 三票足迹并集后继):
   差异格旧值与新值都 ∈ {石头3, 四矿 36..39} = 散布减簇的封闭转移(合法随票),
   其余(挖方/植被/水等)越各自票足迹仍红 */
function inOreDomainPair(va, vb) {
  const domain = [3, 36, 37, 38, 39];
  return domain.indexOf(va) >= 0 && domain.indexOf(vb) >= 0;
}

test('T-FOR-09 装载序: 六新模块在 index.html 的位序钉死(依赖方向 §A.2, 经典脚本顺序即依赖)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('<script src="js/' + f + '"');
  /* T09_NEW 带 js/ 路径前缀(差分清单用), 此处探针吃裸名——去前缀后同序断言 */
  for (const f of T09_NEW.map((p) => p.replace(/^js\//, '')).concat(['adventure-core.js',
    'adventure-loot-registry.js', 'adventure-dims-core.js'])) {
    assert.ok(at(f) >= 0, 'index.html 须有 ' + f + ' 装载行');
  }
  assert.ok(at('adventure-difficulty-core.js') > 0 && at('adventure-nest-core.js') > 0 &&
      at('adventure-loot-core.js') > 0, '机制三件行在册(02/04/06 已接线, 勿动)');
  /* 链序: core → loot-registry(06) → junction-registry → paths-core → maps-core
     → town-map-core → dims-core → underground → north → south → k */
  const seq = ['adventure-spawn-core.js', 'adventure-loot-core.js', 'adventure-core.js',
    'adventure-loot-registry.js', 'adventure-junction-registry.js', 'adventure-paths-core.js',
    'adventure-maps-core.js', 'town-map-core.js', 'adventure-dims-core.js',
    'adventure-underground-core.js', 'adventure-north-core.js', 'adventure-south-core.js',
    'adventure-k-core.js'];
  for (let i = 1; i < seq.length; i++) {
    assert.ok(at(seq[i - 1]) >= 0 && at(seq[i - 1]) < at(seq[i]),
        '装载序: ' + seq[i] + ' 必须晚于 ' + seq[i - 1] +
        '(§A.2 依赖方向: 分区核心消费 junction-registry/paths-core, 装载期以序兑现)');
  }
});

const U10_PIECES = require('./helpers/underground-pieces.js').ADV_U_PIECES; /* T-FOR-10
    批 A 15 件申报表(内容坐标 fp=[x1,z1,x2,z2], 掏洞全深 ≤19; 单一权威引用) */

test('T-FOR-09 恒等差分 160²: 接线差异 ⊆ T-FOR-17∪18∪10 申报足迹并集(k-core 实体化后继判据)', () => {
  const files = t09SkeletonFiles();
  const oldFiles = files.filter((f) => T09_NEW.indexOf(f) < 0);
  const oldW = mkSizedWorld({size: 160, files: oldFiles, sources: t09OldCoreSources()});
  oldW.build('home');
  const newW = mkSizedWorld({size: 160, files: files});
  newW.build('home');
  const a = oldW.cells();
  const b = newW.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = t09DiffCells(newW, a, b);
  /* k-core 已由 T-FOR-17(前庭)与 T-FOR-18(K-09 地窖)两票实体化共存, U 分区
     由 T-FOR-10 批 A 掏洞实体化——骨架票的「差异空集」语义展基为「差异 ⊆
     三票申报足迹并集」(impl-plan §B.3 ① 随票口径; 经理合并裁定=三票内容
     共存+足迹并集, 合并解 T-FOR-10 冲突案): 并集外任何漂移仍红, 守护面
     不缩水。footprint 判据吃数值解析(t09DiffCells 返回 "x,y,z" 串, 三票
     各自的申报表语义在此合一, 10 件 fp 与 test/helpers/underground-pieces.js
     同源引用) */
  const T17_FOOT = {x1: 18, x2: 36, z1: 64, z2: 84};
  const FP18 = [
    [44, 45, 56, 61, 20, 27], /* T-FOR-18 入口阶梯 + 丘南地窖口 */
    [43, 48, 53, 55, 18, 22], /* 入口厅 */
    [44, 45, 47, 52, 19, 26], /* 后阶梯露天槽 */
    [46, 46, 56, 57, 18, 22], /* 通道 */
    [47, 51, 58, 62, 18, 22], /* 巢心室 */
    [36, 52, 46, 68, 24, 26], /* 地盘标记环 + 地表件 + 后坡口路标石 */
  ];
  const U10_FP = U10_PIECES.map((p) => p.fp);
  /* T-FOR-11 申报足迹六域(T-FOR-11 批 B: 硐道×2/TN-V/金腔/富脉×2, 与
     test/adventure-underground-dress-build.test.js T11_FP 同表语义)+ p 回填
     矿石域判据(ADV_ORES[].p 密度回填的差异面 = 全图散布减簇, 不可能收进
     矩形足迹——差异格属矿石域封闭转移(旧值与新值 ∈ {石头3, 四矿 36..39})
     即随票合法, 任何挖方(空气)越六域仍红) */
  const T11_FP = {
    aditCoal: [105, 51, 123, 54], aditIron: [8, 48, 25, 51],
    tnv: [59, 33, 63, 38], gold: [66, 32, 71, 37],
    veinU01: [109, 36, 126, 51], veinU02: [0, 40, 17, 47],
  };
  const outside = diff.filter((c) => {
    const p = c.split(',').map(Number);
    const x = p[0];
    const y = p[1];
    const z = p[2];
    const in17 = x >= T17_FOOT.x1 && x <= T17_FOOT.x2 &&
        z >= T17_FOOT.z1 && z <= T17_FOOT.z2;
    const in18 = FP18.some((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3] &&
        y >= r[4] && y <= r[5]);
    const in10 = U10_FP.some((f) => x >= f[0] && x <= f[2] && z >= f[1] && z <= f[3]);
    const in11 = Object.keys(T11_FP).some((k) => {
      const f = T11_FP[k];
      return x >= f[0] && x <= f[2] && z >= f[1] && z <= f[3];
    });
    const i = (y * newW.D + z) * newW.W + x;
    const oreDom = inOreDomainPair(a[i], b[i]);
    return !in17 && !in18 && !in10 && !in11 && !oreDom;
  });
  assert.deepStrictEqual(outside, [],
      '新旧建场差异格 ⊆ T-FOR-17∪18∪10∪11 申报足迹并集 ∪ T-FOR-11 p 回填矿石域' +
      '(基线 ' + T09_BASE.slice(0, 7) + ' 旧源码第二 vm): 足迹外漂移=' +
      outside.slice(0, 8).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  assert.deepStrictEqual(newW.oob(), [], '新世界越界写哨兵零命中(建场②)');
  assert.deepStrictEqual(oldW.oob(), [], '旧世界越界写哨兵零命中(建场②)');
});

test('T-FOR-09 恒等差分 480² + 建场③ 耗时 1.5x 判据(差异 ⊆ T-FOR-17∪18∪10 足迹并集世界像, 耗时读数留基线)', () => {
  const files = t09SkeletonFiles();
  const oldFiles = files.filter((f) => T09_NEW.indexOf(f) < 0);
  const t0 = Date.now();
  const oldW = mkSizedWorld({size: 480, files: oldFiles, sources: t09OldCoreSources()});
  oldW.build('home');
  const tOld = Date.now() - t0;
  const t1 = Date.now();
  const newW = mkSizedWorld({size: 480, files: files});
  newW.build('home');
  const tNew = Date.now() - t1;
  /* 480² 差异上界 = 三票足迹的世界像并集: T-FOR-17 前庭矩形(+o, o=160) ∪
     T-FOR-18 K-09 六矩形(内容坐标→世界系平移) ∪ T-FOR-10 批 A 15 件
     (fp 内容坐标→世界系平移); 判据吃数值解析 */
  const T17_FOOT480 = {x1: 18 + 160, x2: 36 + 160, z1: 64 + 160, z2: 84 + 160};
  const FP480 = [
    [204, 205, 216, 221, 20, 27],
    [203, 208, 213, 215, 18, 22],
    [204, 205, 207, 212, 19, 26],
    [206, 206, 216, 217, 18, 22],
    [207, 211, 218, 222, 18, 22],
    [196, 212, 206, 228, 24, 26],
  ];
  const U10_FP480 = U10_PIECES.map((p) => p.fp);
  /* T-FOR-11 足迹世界像(内容 + o=160)与 p 回填矿石域(160² 同源判据);
     裁决修测 I2: z 同根忘 +160 */
  const T11_FP480 = {
    aditCoal: [265, 211, 283, 214], aditIron: [168, 208, 185, 211],
    tnv: [219, 193, 223, 198], gold: [226, 192, 231, 197],
    veinU01: [269, 196, 286, 211], veinU02: [160, 200, 177, 207],
  };
  const buf480 = newW.cells();
  const oldBuf480 = oldW.cells();
  const outside = t09DiffCells(newW, oldBuf480, buf480).filter((c) => {
    const p = c.split(',').map(Number);
    const x = p[0];
    const y = p[1];
    const z = p[2];
    const in17 = x >= T17_FOOT480.x1 && x <= T17_FOOT480.x2 &&
        z >= T17_FOOT480.z1 && z <= T17_FOOT480.z2;
    const in18 = FP480.some((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3] &&
        y >= r[4] && y <= r[5]);
    const in10 = U10_FP480.some((f) => x >= f[0] + 160 && x <= f[2] + 160 &&
        z >= f[1] + 160 && z <= f[3] + 160);
    const in11 = Object.keys(T11_FP480).some((k) => {
      const f = T11_FP480[k];
      return x >= f[0] && x <= f[2] && z >= f[1] && z <= f[3];
    });
    const i = (y * newW.D + z) * newW.W + x;
    return !in17 && !in18 && !in10 && !in11 && !inOreDomainPair(oldBuf480[i], buf480[i]);
  });
  assert.deepStrictEqual(outside, [],
      '480² 差异格 ⊆ T-FOR-17∪18∪10∪11 申报足迹并集 ∪ p 回填矿石域(世界系平移): 足迹外漂移=' +
      outside.slice(0, 8).join(' ') + (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  assert.deepStrictEqual(newW.oob(), [], '480² 越界写哨兵零命中(建场②)');
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③; FR-BUILD-TIME-MULT 红线一半判据): ' +
      'old=' + tOld + 'ms new=' + tNew + 'ms');
});

test('T-FOR-09 档位判据四档取点: advOnlyProdTier / advInKRect 在 160/240/320/480 各取点', () => {
  /* 取点表: o=(S−160)/2; K 矩形 = 内容坐标 [0,160)² 的世界像 [o, o+160)²;
     advOnlyProdTier = ADV_O.x >= 160 仅生产默认档(480)为真。
     320² 的 kOut 含主稿 §3.10 原例: K-19 近圈新巢 (311,284) 在 320² 的 K 矩形外。 */
  const POINTS = [
    {size: 160, onlyProd: false, kIn: [[0, 0], [159, 159]], kOut: [[160, 0], [-1, 0]]},
    {size: 240, onlyProd: false, kIn: [[40, 40], [199, 199]], kOut: [[200, 40], [39, 40], [0, 0]]},
    {size: 320, onlyProd: false, kIn: [[80, 80], [239, 239]], kOut: [[240, 80], [311, 284]]},
    {size: 480, onlyProd: true, kIn: [[160, 160], [319, 319], [236, 272], [311, 284]],
      kOut: [[320, 160], [159, 160]]},
  ];
  for (const p of POINTS) {
    const w = mkSizedWorld({size: p.size});
    assert.strictEqual(w.run('advOnlyProdTier()'), p.onlyProd,
        p.size + '² advOnlyProdTier() = ' + p.onlyProd + '(仅生产默认档判据)');
    for (const [x, z] of p.kIn) {
      assert.strictEqual(w.run('advInKRect(' + x + ', ' + z + ')'), true,
          p.size + '² advInKRect(' + x + ',' + z + ') = true(K 矩形内点)');
    }
    for (const [x, z] of p.kOut) {
      assert.strictEqual(w.run('advInKRect(' + x + ', ' + z + ')'), false,
          p.size + '² advInKRect(' + x + ',' + z + ') = false(K 矩形外点)');
    }
  }
});

test('T-FOR-09 advOnOpenLand: 160² 等价 advInCore 补集(矩形族对偶) + 480² 不压带足迹取点', () => {
  const w16 = mkSizedWorld({size: 160});
  /* 160² 对偶族: advOnOpenLand(闭区间矩形) ≡ 矩形全格 advInCore(票面等价判据) */
  const eqOk = w16.run(
      '[[40,30,50,40],[32,24,127,127],[10,10,20,20],[90,60,100,70],[0,0,159,20]].every(' +
      '(r) => advOnOpenLand(r[0], r[1], r[2], r[3]) === (() => { let all = true;' +
      ' for (let z = r[1]; z <= r[3]; z++) for (let x = r[0]; x <= r[2]; x++)' +
      ' if (!advInCore(x, z)) all = false; return all; })())');
  assert.strictEqual(eqOk, true, '160² advOnOpenLand ≡ advInCore 补集(矩形族五点对偶)');
  const w48 = mkSizedWorld({size: 480});
  assert.strictEqual(w48.run('advOnOpenLand(200, 200, 220, 220)'), true,
      '480² K 矩形内部(带外)为真');
  assert.strictEqual(w48.run('advOnOpenLand(160, 160, 319, 319)'), true,
      '480² 恰 K 矩形为真(带足迹在外缘, K 矩形不压带)');
  assert.strictEqual(w48.run('advOnOpenLand(0, 0, 100, 10)'), false,
      '480² 压北带足迹为假');
  assert.strictEqual(w48.run('advOnOpenLand(300, 300, 500, 500)'), false,
      '480² 越世界矩形为假(全在档内判据)');
});

test('T-FOR-09 advFlats: 四档逐项恒等 ADV_FLATS(现表零 only480 行) + 按档过滤逻辑有牙', () => {
  const w16 = mkSizedWorld({size: 160});
  assert.deepStrictEqual(w16.run('advFlats()'), w16.run('ADV_FLATS'),
      '160² advFlats() 逐项恒等 ADV_FLATS(过滤前基线)');
  w16.run('ADV_FLATS.push({cx: 5, cz: 5, r: 1, only480: true})');
  assert.strictEqual(w16.run('advFlats().length'), w16.run('ADV_FLATS.length') - 1,
      '160² only480 行被滤除(R-G4: 否则 320² 近圈被压出一串圆)');
  const w32 = mkSizedWorld({size: 320});
  w32.run('ADV_FLATS.push({cx: 5, cz: 5, r: 1, only480: true})');
  assert.strictEqual(w32.run('advFlats().length'), w32.run('ADV_FLATS.length') - 1,
      '320² only480 行被滤除');
  const w48 = mkSizedWorld({size: 480});
  assert.deepStrictEqual(w48.run('advFlats()'), w48.run('ADV_FLATS'),
      '480² advFlats() 逐项恒等 ADV_FLATS(生产默认档全保留)');
  w48.run('ADV_FLATS.push({cx: 5, cz: 5, r: 1, only480: true})');
  assert.strictEqual(w48.run('advFlats().length'), w48.run('ADV_FLATS.length'),
      '480² only480 行保留(仅生产默认档生成)');
});

test('T-FOR-09 巢位行分派: custom 行跳过通用丘(总装分派改), den 行仍走 advBuildDenNest', () => {
  const w = mkSizedWorld({size: 160});
  /* 追加一行 custom 巢位(§A.4-1 schema 字段)并桩掉两个丘建场函数计数——
     总装循环对 custom 行必须跳过通用丘(§A.7-3: 否则新行多建一座通用丘) */
  w.run('ADV_NESTS.push({x: 90, z: 90, kinds: ["zombie"], custom: true});' +
    ' globalThis.__t09NestCalls = 0; globalThis.__t09DenCalls = 0;' +
    ' advBuildNest = function() { __t09NestCalls++; };' +
    ' advBuildDenNest = function() { __t09DenCalls++; };');
  w.build('home');
  assert.strictEqual(w.run('__t09DenCalls'), 1, 'den 行(ADV_NESTS[3])仍走 advBuildDenNest');
  assert.strictEqual(w.run('__t09NestCalls'), 3,
      'custom 行跳过通用丘: 4 行里 3 普通 + 1 den, 追加 custom 行后普通丘恒 3 座' +
      '(现状分派会把 custom 行也建丘 = 4, 红基线)');
});

