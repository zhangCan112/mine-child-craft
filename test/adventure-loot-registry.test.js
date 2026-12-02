'use strict';
/* js/adventure-loot-registry.js 单测 — node --test (零依赖)
   运行: node --test test/adventure-loot-registry.test.js
   票 T-FOR-06(真宝箱分档, R-01; 总纲 §3.3.2/§3.3.3 + 四附录 E 节): 静态
   清单唯一权威的数据面——ADV_LOOT_CHESTS 74 行(内容坐标书写, advShiftAll
   装载期平移; 160² 钉档下世界=内容恒等)与 ADV_LOOT_TIERS T1~T4 四张表。
   不必建场断言: 档位合计 28/27/13/6 与分区配额 K 8/6/2/0 · N 7/8/4/2 ·
   S 7/8/4/2 · U 6/5/3/2(§A.4-3); K 段 16 行逐行精确(K 稿 E 节锚); 四表
   逐线(两种扩形词汇下排序比对不耦合行序); 四表物品 id 全部存在于 ITEMS;
   等权候选与材料包分布注入常值 rnd 逐支路。一眼分档(单格=T1/T2, 双格=
   T3/T4)全表执法。机制面在 test/adventure-loot-core.test.js, 建场面在
   test/adventure-loot-build.test.js。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}});
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js',
  'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js',
  'js/cascade-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const api = vm.runInContext(`({
  ITEMS, BLOCKS, WORLD_W, WORLD_D, WORLD_H,
  B_CHEST, B_LOOT_CHEST, B_LOOT_CHEST_SMALL,
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE, /* adventure-core 顶层 ADV_PITS/ADV_ORES 引用 */
})`, eng);
Object.assign(globalThis, api);

Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
const Loot = require('../js/adventure-loot-core.js');
Object.assign(globalThis, Loot);
const Core = require('../js/adventure-core.js');
Object.assign(globalThis, Core);
const Reg = require('../js/adventure-loot-registry.js');
Object.assign(globalThis, Reg);
const Dims = require('../js/adventure-dims-core.js'); /* advDenLootRoll 在册(裁决裁定: advLootRoll 委托既有掷骰, 本测域须提供) */
Object.assign(globalThis, Dims);

const rndConst = (v) => () => v;
const dropsSig = (drops) => drops.map((d) => d.id + ':' + d.n).sort();

/* ---------- 表线归一视图(扩形词汇的排序多集; 行序是实现自由度不耦合) ----------
   rolls 条目: [id,保底,加成掷数] 标准 | {any:[[候选…]]} 等权(候选同标准形)。
   rare 条目: [id,p] 标准 | {p, items:[子清单]} 材料包(子清单条目=标准或 any 组)。
   序列化比对要求键序恒定: 归一视图键序 kind,id,min,bonus / kind,cands /
   kind,p,items——期望字面量按同序书写。 */
function normLine(e) {
  if (Array.isArray(e)) return {kind: 'std', id: e[0], min: e[1], bonus: e[2]};
  if (e && e.any) return {kind: 'any', cands: e.any.map((c) => [c[0], c[1], c[2]])};
  throw new Error('非法 rolls 条目(扩形词汇外): ' + JSON.stringify(e));
}
function normRare(e) {
  if (Array.isArray(e)) return {kind: 'std', id: e[0], p: e[1]};
  if (e && e.items) return {kind: 'pack', p: e.p, items: e.items.map(normLine)};
  throw new Error('非法 rare 条目(扩形词汇外): ' + JSON.stringify(e));
}
function sigTable(t) {
  return {
    rolls: t.rolls.map(normLine).map((l) => JSON.stringify(l)).sort(),
    rare: t.rare.map(normRare).map((l) => JSON.stringify(l)).sort(),
  };
}

/* 四档规格逐线(总纲 §3.3.2 表逐格; 物品 id 用 ITEMS kind_tier 真名):
   T1 低档补给箱: 食物 1 条(apple 2~3 或 bread 2~3) + 照明/燃料 1 条(torch 4~8
   或 coal 3~6) + 50% 小材料(stick 4~8 或 sapling 2)=材料包驮 any 组; rare
   lantern p=.10。T2 进阶箱: iron_ingot 2~4 + 铁工具五选一 + 杂项三选一;
   rare 金锭 1~2 p=.5(材料包驮标准条)· bag_upgrade .08 · golden_apple .05。
   T3 稀有箱: diamond 1~2 + gold_ingot 3~5 + 铁装四选一 + bone_meal 6;
   rare golden_apple .5 · bag_upgrade .15。T4 传说箱: diamond 3~4 + 钻装四选一
   (不出钻石工具) + golden_apple 2; rare 滑翔材料包(gold 4+string 2+leather 2)
   p=.5 · bag_upgrade .3。 */
const EXPECT_TIERS = {
  T1: {
    rolls: [
      {kind: 'any', cands: [['apple', 2, 1], ['bread', 2, 1]]},
      {kind: 'any', cands: [['torch', 4, 4], ['coal', 3, 3]]},
    ],
    rare: [
      {kind: 'std', id: 'lantern', p: 0.1},
      {kind: 'pack', p: 0.5, items: [{kind: 'any', cands: [['stick', 4, 4], ['sapling', 2, 0]]}]},
    ],
  },
  T2: {
    rolls: [
      {kind: 'std', id: 'iron_ingot', min: 2, bonus: 2},
      {kind: 'any', cands: [['pick_iron', 1, 0], ['axe_iron', 1, 0], ['sword_iron', 1, 0],
        ['shears', 1, 0], ['bow_item', 1, 0]]},
      {kind: 'any', cands: [['leather', 2, 2], ['string', 2, 2], ['bone', 3, 3]]},
    ],
    rare: [
      {kind: 'pack', p: 0.5, items: [{kind: 'std', id: 'gold_ingot', min: 1, bonus: 1}]},
      {kind: 'std', id: 'bag_upgrade', p: 0.08},
      {kind: 'std', id: 'golden_apple', p: 0.05},
    ],
  },
  T3: {
    rolls: [
      {kind: 'std', id: 'diamond', min: 1, bonus: 1},
      {kind: 'std', id: 'gold_ingot', min: 3, bonus: 2},
      {kind: 'any', cands: [['helmet_iron', 1, 0], ['chestplate_iron', 1, 0],
        ['leggings_iron', 1, 0], ['boots_iron', 1, 0]]},
      {kind: 'std', id: 'bone_meal', min: 6, bonus: 0},
    ],
    rare: [
      {kind: 'std', id: 'golden_apple', p: 0.5},
      {kind: 'std', id: 'bag_upgrade', p: 0.15},
    ],
  },
  T4: {
    rolls: [
      {kind: 'std', id: 'diamond', min: 3, bonus: 1},
      {kind: 'any', cands: [['helmet_diamond', 1, 0], ['chestplate_diamond', 1, 0],
        ['leggings_diamond', 1, 0], ['boots_diamond', 1, 0]]},
      {kind: 'std', id: 'golden_apple', min: 2, bonus: 0},
    ],
    rare: [
      {kind: 'pack', p: 0.5, items: [{kind: 'std', id: 'gold_ingot', min: 4, bonus: 0},
        {kind: 'std', id: 'string', min: 2, bonus: 0}, {kind: 'std', id: 'leather', min: 2, bonus: 0}]},
      {kind: 'std', id: 'bag_upgrade', p: 0.3},
    ],
  },
};

/* ---------- 74 行静态清单(数据测试不必建场, §A.4-3) ---------- */

const PART_QUOTA = {
  K: {T1: 8, T2: 6, T3: 2, T4: 0},
  N: {T1: 7, T2: 8, T3: 4, T4: 2},
  S: {T1: 7, T2: 8, T3: 4, T4: 2},
  U: {T1: 6, T2: 5, T3: 3, T4: 2},
};

test('ADV_LOOT_CHESTS 74 行全表: 档位合计 28/27/13/6 与分区配额(总纲 §3.3.3; 一眼分档执法)', () => {
  const rows = Reg.ADV_LOOT_CHESTS;
  assert.strictEqual(rows.length, 74, '74 只箱静态唯一权威(§3.3.3 合计)');
  const ids = new Set();
  const tierTotals = {T1: 0, T2: 0, T3: 0, T4: 0};
  const per = {
    K: {T1: 0, T2: 0, T3: 0, T4: 0},
    N: {T1: 0, T2: 0, T3: 0, T4: 0},
    S: {T1: 0, T2: 0, T3: 0, T4: 0},
    U: {T1: 0, T2: 0, T3: 0, T4: 0},
  };
  for (const r of rows) {
    assert.ok(!ids.has(r.id), '编号唯一: ' + r.id);
    ids.add(r.id);
    const part = r.id[0];
    assert.ok(per[part], '分区前缀非法(只许 K/N/S/U): ' + r.id);
    assert.ok(per[part][r.tier] !== undefined, '档名非法(只许 T1~T4): ' + r.id + ' ' + r.tier);
    assert.ok(r.type === 71 || r.type === 72, '箱型只许 71/72(禁 51): ' + r.id);
    assert.ok((r.tier === 'T1' || r.tier === 'T2') ? r.type === 72 : r.type === 71,
        '一眼分档(单格=T1/T2 双格=T3/T4, §3.3.2): ' + r.id);
    for (const k of ['x', 'y', 'z']) {
      assert.ok(Number.isFinite(r[k]), '坐标缺失: ' + r.id + '.' + k);
    }
    per[part][r.tier]++;
    tierTotals[r.tier]++;
  }
  assert.deepStrictEqual(tierTotals, {T1: 28, T2: 27, T3: 13, T4: 6},
      '档位合计(§3.3.2 全图配额列)');
  assert.deepStrictEqual(per, PART_QUOTA, '分区配额(§3.3.3 表逐格)');
});

/* K 段 16 行精确(K 稿 world-forest-redesign-spec-core.md E 节逐行; 坐标为
   内容坐标 = K 稿 480² 世界系减 o=(160,160)——望塔 ADV_TOWER 内容 (114,66)
   与 K 稿 (274,226) 对账即此换算; 160² 钉档下 advShiftAll 恒等)。 */
const K_ROWS = [
  ['K-02-C1', 60, 25, 77, 72, 'T1'],
  ['K-03-C1', 71, 25, 98, 72, 'T1'],
  ['K-06-C1', 109, 25, 56, 72, 'T1'],
  ['K-08-C1', 64, 25, 11, 72, 'T1'],
  ['K-09-C1', 48, 19, 54, 72, 'T1'],
  ['K-19-C1', 153, 20, 119, 72, 'T1'],
  ['K-21-C1', 140, 25, 58, 72, 'T1'],
  ['K-22-C1', 14, 27, 108, 72, 'T1'],
  ['K-13-C1', 116, 34, 68, 72, 'T2'],
  ['K-10-C1', 104, 18, 32, 72, 'T2'],
  ['K-11-C1', 12, 18, 12, 72, 'T2'],
  ['K-18-C1', 142, 34, 94, 72, 'T2'],
  ['K-19-C2', 145, 20, 126, 72, 'T2'],
  ['K-20-C1', 24, 38, 138, 72, 'T2'],
  ['K-10-C2', 97, 19, 25, 71, 'T3'],
  ['K-11-C2', 17, 19, 5, 71, 'T3'],
];

test('K 段 16 行精确(K 稿 E 节落点表锚): id/坐标/箱型/档逐行对账', () => {
  const rows = Reg.ADV_LOOT_CHESTS;
  for (const [id, x, y, z, type, tier] of K_ROWS) {
    const r = rows.find((w) => w.id === id);
    assert.ok(r, '缺 K 行: ' + id);
    assert.deepStrictEqual({x: r.x, y: r.y, z: r.z, type: r.type, tier: r.tier},
        {x, y, z, type, tier}, 'K 行漂移: ' + id + '(K 稿 E 节锚)');
  }
  assert.strictEqual(rows.filter((w) => w.id[0] === 'K').length, 16, 'K 段恰 16 行');
});

test('行锚两枚: K-02-C1 带 table 覆盖(食物专表), K-13-C1=72/T2(望塔顶角换型锚)', () => {
  const k02 = Reg.ADV_LOOT_CHESTS.find((r) => r.id === 'K-02-C1');
  assert.ok(k02, '缺 K-02-C1');
  assert.ok(k02.table, 'K-02-C1 须带 table 覆盖缺省档表(K 稿 B.2/E 节: T1 食物专表)');
  const k13 = Reg.ADV_LOOT_CHESTS.find((r) => r.id === 'K-13-C1');
  assert.ok(k13, '缺 K-13-C1');
  assert.strictEqual(k13.type, 72, 'K-13-C1 箱型 72(原 51 换, 票面首个消费者)');
  assert.strictEqual(k13.tier, 'T2', 'K-13-C1 档 T2');
});

/* 〔改造 D3 §10.1 #2 三表同量〕K-09-C1 与 ADV_NESTS[0] 同读 advNestReloc(0) 一张增量表:
   生产档 480 箱随巢迁到新址地窖 (265,19,166)(D3 稿 §2.3 关键格); 240 开发档增量零生效
   (内容 + o); 其余 K 行四档只随 o 平移(增量表只收巢位行下标 0..3, 箱只 K-09-C1 挂 [0]) */
test('改造 D3: K-09-C1 生产档 480 随巢迁位 (265,19,166), 240 档恒等平移, 其余 K 行不挂增量', () => {
  const {mkSizedWorld} = require('./helpers/sized-world.js');
  const w480 = mkSizedWorld({size: 480});
  const k09On = w480.run('ADV_NEST_RELOC480_K09_ON'); /* K-09 迁位暂缓开关(adventure-core 常量注) */
  const k09 = w480.run('ADV_LOOT_CHESTS.find((c) => c.id === "K-09-C1")');
  const K09_AT = k09On ? [265, 19, 166] : [208, 19, 214]; /* 新址(D3 §2.3 关键格) / 旧址(内容 + o) */
  assert.deepStrictEqual([k09.x, k09.y, k09.z], K09_AT,
      '480² K-09-C1 = ' + (k09On ? '内容 (48,19,54) + o + RELOC480[0](57,-48)' : '内容 (48,19,54) + o(迁位暂缓)'));
  const nest = w480.run('[ADV_NESTS[0].x, ADV_NESTS[0].z]');
  assert.deepStrictEqual([k09.x - nest[0], k09.z - nest[1]], [4, -6],
      '箱相对巢位锚偏移 (4,-6) 档位与暂缓开关无关(三表同量: 箱位与巢位行一起走)');
  for (const [id, x, z] of [['K-02-C1', 60, 77], ['K-10-C1', 104, 32], ['K-11-C2', 17, 5]]) {
    const r = w480.run('ADV_LOOT_CHESTS.find((c) => c.id === "' + id + '")');
    assert.deepStrictEqual([r.x, r.z], [x + 160, z + 160], id + ' 480² 只随 o 平移(P1 件不挂增量)');
  }
  const w240 = mkSizedWorld({size: 240});
  const k09d = w240.run('ADV_LOOT_CHESTS.find((c) => c.id === "K-09-C1")');
  assert.deepStrictEqual([k09d.x, k09d.y, k09d.z], [48 + 40, 19, 54 + 40],
      '240 档 K-09-C1 = 内容 + o(40,40), RELOC480 不生效');
});

/* ---------- ADV_LOOT_TIERS 四张表 ---------- */

test('ADV_LOOT_TIERS 四表逐线(总纲 §3.3.2): 扩形词汇下线多集(排序比对不耦合行序)', () => {
  for (const tier of ['T1', 'T2', 'T3', 'T4']) {
    assert.ok(Reg.ADV_LOOT_TIERS[tier], '缺档表: ' + tier);
    assert.deepStrictEqual(sigTable(Reg.ADV_LOOT_TIERS[tier]), {
      rolls: EXPECT_TIERS[tier].rolls.map((l) => JSON.stringify(l)).sort(),
      rare: EXPECT_TIERS[tier].rare.map((l) => JSON.stringify(l)).sort(),
    }, tier + ' 表线多集漂移(§3.3.2 逐格)');
  }
});

test('四张表物品 id 全部存在于 ITEMS(验收原文)', () => {
  const ids = new Set();
  const walk = (l) => {
    if (l.kind === 'std') ids.add(l.id);
    else for (const c of l.cands) ids.add(c[0]);
  };
  for (const tier of ['T1', 'T2', 'T3', 'T4']) {
    for (const e of Reg.ADV_LOOT_TIERS[tier].rolls) walk(normLine(e));
    for (const e of Reg.ADV_LOOT_TIERS[tier].rare) {
      if (Array.isArray(e)) ids.add(e[0]);
      else for (const it of e.items) walk(normLine(it));
    }
  }
  const keys = new Set(Object.keys(ITEMS));
  const missing = [...ids].filter((id) => !keys.has(id));
  assert.strictEqual(missing.length, 0, '四表未知物品 id(验收: 全部存在于 ITEMS)' + ' 实 ' + missing.length);
});

/* ---------- 等权候选与材料包分布: 注入常值 rnd 逐支路(验收原文) ----------
   常值 rnd 与消费顺序解耦: 挑桶 idx=floor(v*k)、加成 v<0.5、概率门 v<p 在
   同值 rnd 下全部确定。期望值按各表逐线手算(保底+加成全中/全不中两极端
   与中段桶各取点)。 */

test('T1 分布逐支路: 候选两端/加成全中/50% 小材料门/rare 门(注入 rnd)', () => {
  const roll = (v) => dropsSig(Loot.advLootRoll(rndConst(v), Reg.ADV_LOOT_TIERS.T1));
  assert.deepStrictEqual(roll(0.001), ['apple:3', 'lantern:1', 'stick:8', 'torch:8'],
      'v=0.001: 全桶首支+加成全中+小材料门开(stick 4+4)+lantern 门开');
  assert.deepStrictEqual(roll(0.25), ['apple:3', 'stick:8', 'torch:8'],
      'v=0.25: lantern 门关(0.25 不小于 0.10)其余同上');
  assert.deepStrictEqual(roll(0.999), ['bread:2', 'coal:3'],
      'v=0.999: 候选次支+加成全不中+小材料门关(0.5)+lantern 关');
});

test('T2 分布逐支路: 五工具与三杂项每支可达 + 材料包金锭 1~2 + 两档 rare 门', () => {
  const roll = (v) => dropsSig(Loot.advLootRoll(rndConst(v), Reg.ADV_LOOT_TIERS.T2));
  assert.deepStrictEqual(roll(0.001),
      ['bag_upgrade:1', 'gold_ingot:2', 'golden_apple:1', 'iron_ingot:4', 'leather:4', 'pick_iron:1'],
      'v=0.001: pick_iron 支+leather 支+全 rare 开(金锭 1+1 加成, golden_apple n=1)');
  assert.deepStrictEqual(roll(0.06),
      ['bag_upgrade:1', 'gold_ingot:2', 'iron_ingot:4', 'leather:4', 'pick_iron:1'],
      'v=0.06: bag_upgrade 门开(0.06<0.08)而 golden_apple 门关(0.06 不小于 0.05)');
  assert.deepStrictEqual(roll(0.3),
      ['axe_iron:1', 'gold_ingot:2', 'iron_ingot:4', 'leather:4'],
      'v=0.3: axe_iron 支+金锭包开 bag/apple 关');
  assert.deepStrictEqual(roll(0.5),
      ['iron_ingot:2', 'string:2', 'sword_iron:1'],
      'v=0.5: sword_iron 支+string 支+加成全不中+金锭包关(0.5 不小于 0.5)');
  assert.deepStrictEqual(roll(0.7),
      ['bone:3', 'iron_ingot:2', 'shears:1'],
      'v=0.7: shears 支(桶 idx=3)+bone 支');
  assert.deepStrictEqual(roll(0.999),
      ['bone:3', 'bow_item:1', 'iron_ingot:2'],
      'v=0.999: bow_item 支+bone 支+全 rare 关');
});

test('T3 分布逐支路: 铁装四支逐支可达 + 两 rare 门(注入 rnd)', () => {
  const roll = (v) => dropsSig(Loot.advLootRoll(rndConst(v), Reg.ADV_LOOT_TIERS.T3));
  assert.deepStrictEqual(roll(0.001),
      ['bag_upgrade:1', 'bone_meal:6', 'diamond:2', 'gold_ingot:5', 'golden_apple:1', 'helmet_iron:1'],
      'v=0.001: helmet_iron 支+加成全中+全 rare 开');
  assert.deepStrictEqual(roll(0.4),
      ['bone_meal:6', 'chestplate_iron:1', 'diamond:2', 'gold_ingot:5', 'golden_apple:1'],
      'v=0.4: chestplate_iron 支+bag_upgrade 关(0.4 不小于 0.15)');
  assert.deepStrictEqual(roll(0.6),
      ['bone_meal:6', 'diamond:1', 'gold_ingot:3', 'leggings_iron:1'],
      'v=0.6: leggings_iron 支+加成全不中+全 rare 关');
  assert.deepStrictEqual(roll(0.999),
      ['bone_meal:6', 'boots_iron:1', 'diamond:1', 'gold_ingot:3'],
      'v=0.999: boots_iron 支');
});

test('T4 分布逐支路: 钻装四支逐支可达 + 滑翔材料包单门全给/全不给(注入 rnd)', () => {
  const roll = (v) => dropsSig(Loot.advLootRoll(rndConst(v), Reg.ADV_LOOT_TIERS.T4));
  assert.deepStrictEqual(roll(0.001),
      ['bag_upgrade:1', 'diamond:4', 'gold_ingot:4', 'golden_apple:2', 'helmet_diamond:1',
        'leather:2', 'string:2'],
      'v=0.001: helmet_diamond 支+加成全中+滑翔包开(gold 4/string 2/leather 2 同一次掷)+bag 开');
  assert.deepStrictEqual(roll(0.4),
      ['chestplate_diamond:1', 'diamond:4', 'gold_ingot:4', 'golden_apple:2', 'leather:2', 'string:2'],
      'v=0.4: chestplate_diamond 支+滑翔包开+bag_upgrade 关(0.4 不小于 0.3)');
  assert.deepStrictEqual(roll(0.6),
      ['diamond:3', 'golden_apple:2', 'leggings_diamond:1'],
      'v=0.6: leggings_diamond 支+滑翔包关+加成全不中');
  assert.deepStrictEqual(roll(0.999),
      ['boots_diamond:1', 'diamond:3', 'golden_apple:2'],
      'v=0.999: boots_diamond 支');
});
