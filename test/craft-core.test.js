'use strict';
/* 合成核心 (js/craft-core.js) 单测 — node --test (零依赖)
   运行: node --test test/craft-core.test.js
   加载器: 同一 vm context 依次执行 items-core.js + inventory-core.js +
   craft-core.js — 镜像浏览器 <script defer> 共享词法环境(craft-core 的
   背包操作经 inventory-core 的 count/take/add 接口)。craft-core 顶层从
   ITEMS 派生 FUEL 择优序, 加载序「items-core 之后」由此测试守护;
   不加载 config.js — breakTime 收 blockDef 纯数据, 交叉验证单列一节。
   九宫格改造(crafting-grid 设计稿): shape 图案数据防错网 + matchGrid
   匹配引擎(平移/镜像/候选/无序) + gridCraft/fillGrid 编排, 与旧
   cost 计费自动合成(craft 已退役)的对照语义全部翻到摆放口径。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCraft() {
  const ctx = vm.createContext({console});
  for (const f of ['items-core.js', 'inventory-core.js', 'craft-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__c = {
      RECIPES: typeof RECIPES === 'undefined' ? undefined : RECIPES,
      SMELTS: typeof SMELTS === 'undefined' ? undefined : SMELTS,
      FUEL: typeof FUEL === 'undefined' ? undefined : FUEL,
      shapeCost: typeof shapeCost === 'undefined' ? undefined : shapeCost,
      canCraft: typeof canCraft === 'undefined' ? undefined : canCraft,
      matchGrid: typeof matchGrid === 'undefined' ? undefined : matchGrid,
      gridCraft: typeof gridCraft === 'undefined' ? undefined : gridCraft,
      fillGrid: typeof fillGrid === 'undefined' ? undefined : fillGrid,
      craft: typeof craft === 'undefined' ? undefined : craft,
      fuelUnits: typeof fuelUnits === 'undefined' ? undefined : fuelUnits,
      smeltOf: typeof smeltOf === 'undefined' ? undefined : smeltOf,
      SMELT_T: typeof SMELT_T === 'undefined' ? undefined : SMELT_T,
      smeltStep: typeof smeltStep === 'undefined' ? undefined : smeltStep,
      furnaceRefund: typeof furnaceRefund === 'undefined' ? undefined : furnaceRefund,
      breakTime: typeof breakTime === 'undefined' ? undefined : breakTime,
      ITEMS: typeof ITEMS === 'undefined' ? undefined : ITEMS,
      mkStack: typeof mkStack === 'undefined' ? undefined : mkStack,
      mkInventory: typeof mkInventory === 'undefined' ? undefined : mkInventory,
      add: typeof add === 'undefined' ? undefined : add,
      count: typeof count === 'undefined' ? undefined : count,
      canAfford: typeof canAfford === 'undefined' ? undefined : canAfford,
    };`, ctx);
  return ctx.__c;
}

/* 造背包并填料: mkInventory + add(背包核心真实入包路径, add 并堆优先) */
function invWith(h, fills) {
  const inv = h.mkInventory();
  for (const [id, n] of fills) h.add(inv, id, n);
  return inv;
}

/* 造摆放: 9 格(3×3 台)槽堆数组, [[下标, id, n], ...] 占位 */
function cellsWith(entries) {
  const cells = new Array(9).fill(null);
  for (const [i, id, n] of entries) cells[i] = {id, n: n || 1};
  return cells;
}

/* 配方图案 → 顶格摆放在 3×3 台的槽堆(候选取首位 id); 两两不同构测试用 */
function cellsOfRecipe(r) {
  const cells = new Array(9).fill(null);
  const one = (spec) => ({id: Array.isArray(spec) ? spec[0] : spec, n: 1});
  if (r.shape.any) r.shape.any.forEach((spec, i) => (cells[i] = one(spec)));
  else {
    r.shape.rows.forEach((row, ri) => row.forEach((spec, ci) => {
      if (spec != null) cells[ri * 3 + ci] = one(spec);
    }));
  }
  return cells;
}

/* 图案最小包围盒 [宽, 高](无序按材料数粗判: >4 必然 3×3 才放得下) */
function bboxOf(r) {
  if (r.shape.any) return r.shape.any.length > 4 ? [3, 3] : [2, 2];
  const rows = r.shape.rows;
  return [Math.max(...rows.map((row) => row.length)), rows.length];
}

/* ============ 加载: 共享词法环境的顶层接口 ============ */

test('加载: 顶层暴露三张表 + 九宫格纯函数组(FUEL 从 ITEMS 派生), 旧 craft 已退役', () => {
  const h = loadCraft();
  assert.strictEqual(typeof h.RECIPES, 'object');
  assert.strictEqual(typeof h.SMELTS, 'object');
  assert.strictEqual(Array.isArray(h.FUEL), true);
  for (const f of ['shapeCost', 'canCraft', 'matchGrid', 'gridCraft', 'fillGrid']) {
    assert.strictEqual(typeof h[f], 'function', f + ' 应为顶层函数');
  }
  assert.strictEqual(h.craft, undefined, 'cost 计费自动合成 craft() 已随九宫格改造退役(gridCraft 接棒)');
});

/* ============ 配方表防错网: 以后加配方漏字段/漏注册当场红 ============ */

test('配方全量: 随身 13 + 工作台级 70 共 83 条, id 唯一(基线 76 + 滑翔翼 T-G01 + 篝火 T-C1 各 1 条 + 细件 T-W6b 五条)', () => {
  const {RECIPES} = loadCraft();
  const ids = RECIPES.map((r) => r.id);
  assert.strictEqual(new Set(ids).size, ids.length, '配方 id 应唯一');
  assert.strictEqual(RECIPES.length, 83,
      '全表 83 条(基线 76 + 滑翔翼 T-G01 + 篝火 T-C1 各 1 条 + 细件 T-W6b 五条, U1 定稿 §7.5), 实际 ' + RECIPES.length);
  // 随身级(拍板①②: Wiki 点名 4 例 + 迁回 4 条 + 铁粒 + 雪块 T9 + 补链 D1 砂岩/羊毛 + 怪物合成 T1 拆包)
  for (const id of ['planks', 'stick', 'craft_table', 'torch', 'stone_bricks', 'bricks', 'shears',
    'bone_meal', 'iron_nuggets', 'snow', 'sandstone', 'wool', 'iron_ingots']) {
    const r = RECIPES.find((x) => x.id === id);
    assert.ok(r, '随身配方 ' + id + ' 应存在');
    assert.strictEqual(r.station, 'hand', id + ' 应为 hand 级');
  }
  // 工作台级: 工具 24(6 阶) + 盔甲 24 + 站点件 8 + 门/玻璃板 + 铁粒回炉 + 大背包
  //   + 金银阶工具 8 + 下界升级 8(id=产物 id, 下界装备唯一来路) + 合金锭
  const tableIds = ['pick_wood', 'pick_stone', 'pick_iron', 'pick_diamond',
    'axe_wood', 'axe_stone', 'axe_iron', 'axe_diamond',
    'sword_wood', 'sword_stone', 'sword_iron', 'sword_diamond',
    'shovel_wood', 'shovel_stone', 'shovel_iron', 'shovel_diamond',
    'pick_gold', 'axe_gold', 'sword_gold', 'shovel_gold',
    'pick_netherite', 'axe_netherite', 'sword_netherite', 'shovel_netherite',
    'helmet_leather', 'helmet_chain', 'helmet_iron', 'helmet_gold', 'helmet_diamond', 'helmet_netherite',
    'chestplate_leather', 'chestplate_chain', 'chestplate_iron',
    'chestplate_gold', 'chestplate_diamond', 'chestplate_netherite',
    'leggings_leather', 'leggings_chain', 'leggings_iron', 'leggings_gold', 'leggings_diamond', 'leggings_netherite',
    'boots_leather', 'boots_chain', 'boots_iron', 'boots_gold', 'boots_diamond', 'boots_netherite',
    'furnace', 'chest', 'bed', 'lantern', 'golden_apple', 'tnt', 'bow_item', 'bread',
    'door', 'glass_pane', 'iron_ingot', 'iron_block', 'bag_upgrade', 'netherite_ingot', 'glider',
    'campfire']; /* 篝火(T-C1, campfire-spec §3.2): 台级 3×3 */
  for (const id of tableIds) {
    const r = RECIPES.find((x) => x.id === id);
    assert.ok(r, '工作台级配方 ' + id + ' 应存在');
    assert.strictEqual(r.station, 'table', id + ' 应为 table 级');
  }
});

test('条目形状: out{n≥1}·shape 合法(rows/any 二选一, 规约=id|候选数组且全在 ITEMS)', () => {
  const {RECIPES, ITEMS} = loadCraft();
  for (const r of RECIPES) {
    assert.strictEqual(typeof r.id, 'string', 'id 应为字符串');
    assert.ok(r.out && typeof r.out.item === 'string', r.id + ' out.item');
    assert.ok(Number.isInteger(r.out.n) && r.out.n >= 1, r.id + ' out.n 应为 ≥1 整数');
    assert.ok(ITEMS[r.out.item], r.id + ' 产物 ' + r.out.item + ' 应在 ITEMS 注册(防改表漏注册)');
    assert.ok(r.shape, r.id + ' 应带 shape 图案(crafting-grid §3)');
    const specs = [];
    if (r.shape.rows) {
      assert.ok(Array.isArray(r.shape.rows) && r.shape.rows.length >= 1, r.id + ' rows 应为非空行数组');
      for (const row of r.shape.rows) {
        assert.ok(Array.isArray(row), r.id + ' rows 行应为数组');
        for (const spec of row) {
          if (spec != null) specs.push(spec);
        }
      }
    } else if (r.shape.any) {
      assert.ok(Array.isArray(r.shape.any) && r.shape.any.length >= 1, r.id + ' any 应为非空数组');
      r.shape.any.forEach((spec) => specs.push(spec));
    } else {
      assert.fail(r.id + ' shape 应为 {rows} 或 {any} 之一');
    }
    for (const spec of specs) {
      if (typeof spec === 'string') {
        assert.ok(ITEMS[spec], r.id + ' 材料 ' + spec + ' 应在 ITEMS 注册');
      } else {
        assert.ok(Array.isArray(spec) && spec.length >= 2, r.id + ' 候选规约应为 ≥2 的 id 数组');
        for (const c of spec) assert.ok(ITEMS[c], r.id + ' 候选 ' + c + ' 应在 ITEMS 注册');
      }
    }
  }
});

test('正典归属不变式: station hand ⇔ 图案 ≤2×2(随身格放得下), table ⇔ 越界(研究稿 §1; 下界升级件例外登记)', () => {
  const {RECIPES} = loadCraft();
  /* 下界升级 8 件刻意台级(设计稿 equipment-design §2.1 拍板: 终局重铸仪式
     不进随身格——台级双格 shapeless, 图案 2 格本放得下 2×2)——shears 豁免
     先例同款显式登记 */
  const UPGRADE_TABLE = new Set(['pick_netherite', 'axe_netherite', 'sword_netherite',
    'shovel_netherite', 'helmet_netherite', 'chestplate_netherite',
    'leggings_netherite', 'boots_netherite']);
  for (const r of RECIPES) {
    const [w, hh] = bboxOf(r);
    if (r.station === 'hand') {
      assert.ok(w <= 2 && hh <= 2, r.id + ' hand 级图案应 ≤2×2, 实际 ' + w + '×' + hh);
    } else {
      assert.ok(w > 2 || hh > 2 || UPGRADE_TABLE.has(r.id),
          r.id + ' table 级图案应 >2×2(否则随身可做, 迁 hand; 升级件除外)');
    }
  }
});

test('两两不同构: 任一配方的顶格摆放不误中其它配方(同摆多配兜底的防错网, §2.6)', () => {
  const {RECIPES, matchGrid} = loadCraft();
  for (const a of RECIPES) {
    const cells = cellsOfRecipe(a);
    assert.strictEqual(matchGrid(cells, a), true, a.id + ' 自身图案应命中自身');
    for (const b of RECIPES) {
      if (b !== a) {
        assert.strictEqual(matchGrid(cells, b), false,
            a.id + ' 的摆放不应误中 ' + b.id + '(图案同构或包含, 需改图案或登记例外)');
      }
    }
  }
});

test('shapeCost 派生: 图案→计费表与正典材料量逐条一致(候选组=任选形状)', () => {
  const h = loadCraft();
  const {RECIPES, shapeCost} = h;
  const by = {};
  for (const r of RECIPES) by[r.id] = r;
  /* vm context 对象跨 realm 原型不同, deepStrictEqual 会误判(items-core.test.js 先例):
     cost 展开回宿主 realm 再比; 任选值嵌套数组一并展开 */
  const cost = (id) => {
    const o = {};
    for (const [k, v] of Object.entries(shapeCost(by[id]))) o[k] = Array.isArray(v) ? [[...v[0]], v[1]] : v;
    return o;
  };
  // 随身级(§3.2 + 拍板②迁移 + 拍板⑤铁粒)
  assert.deepStrictEqual(cost('planks'), {log: 1});
  assert.deepStrictEqual(cost('stick'), {planks: 2});
  assert.deepStrictEqual(cost('craft_table'), {planks: 4});
  assert.deepStrictEqual(cost('torch'), {'stick': 1, 'charcoal|coal': [['coal', 'charcoal'], 1]}); // 煤/木炭任选
  assert.deepStrictEqual(cost('stone_bricks'), {stone: 4});
  assert.deepStrictEqual(cost('bricks'), {brick: 4});
  assert.deepStrictEqual(cost('shears'), {iron_ingot: 2});
  assert.deepStrictEqual(cost('bone_meal'), {bone: 1}); // 无序单材料
  assert.deepStrictEqual(cost('iron_nuggets'), {iron_ingot: 1}); // 1 铁锭→9 铁粒
  assert.deepStrictEqual(cost('snow'), {snowball: 4}); // 4 雪球→雪块(挖雪块返 4 球的合成反向, T9)
  // 站点件(§3.5 口径不变 + 灯笼回正典)
  assert.deepStrictEqual(cost('furnace'), {cobble: 8});
  assert.deepStrictEqual(cost('chest'), {planks: 8});
  assert.deepStrictEqual(cost('bed'), {wool: 3, planks: 3});
  assert.deepStrictEqual(cost('lantern'), {iron_nugget: 8, torch: 1}); // 拍板⑤回正典(旧 2 铁锭折算闭环)
  assert.deepStrictEqual(cost('golden_apple'), {gold_ingot: 8, apple: 1});
  assert.deepStrictEqual(cost('tnt'), {gunpowder: 5, sand: 4});
  assert.deepStrictEqual(cost('bow_item'), {stick: 3, string: 3});
  assert.deepStrictEqual(cost('bread'), {wheat: 3});
});

test('图案抽查: 工具四模板 × 镐 3×3 十字 · 斧 2×3 缺角 · 剑/锹 1×3 竖排(研究稿 §3.2)', () => {
  const {RECIPES} = loadCraft();
  const by = {};
  for (const r of RECIPES) by[r.id] = r;
  const rows = (id) => JSON.parse(JSON.stringify(by[id].shape.rows)); // 跨 realm 深拷回宿主再比
  assert.deepStrictEqual(rows('pick_wood'),
      [['planks', 'planks', 'planks'], [null, 'stick', null], [null, 'stick', null]]);
  assert.deepStrictEqual(rows('axe_iron'), [['iron_ingot', 'iron_ingot'], ['iron_ingot', 'stick'], [null, 'stick']]);
  assert.deepStrictEqual(rows('sword_diamond'), [['diamond'], ['diamond'], ['stick']]);
  assert.deepStrictEqual(rows('shovel_stone'), [['cobble'], ['stick'], ['stick']]);
  // 站点件图案要点(研究稿 §3.3)
  assert.deepStrictEqual(rows('shears'), [[null, 'iron_ingot'], ['iron_ingot', null]], '剪刀=对角两铁锭');
  assert.deepStrictEqual(rows('bed'), [['wool', 'wool', 'wool'], ['planks', 'planks', 'planks']], '床=羊毛上排+木板下排');
  assert.deepStrictEqual(rows('lantern')[1], ['iron_nugget', 'torch', 'iron_nugget'], '灯笼=8 铁粒环形+中心火把');
  assert.deepStrictEqual(rows('bread'), [['wheat', 'wheat', 'wheat']], '面包=3 小麦一横排');
  assert.deepStrictEqual(rows('bow_item')[1], ['stick', null, 'string'], '弓=棍蛇形+线列');
});

test('雪球→雪块(T9): 4 雪球 2×2 → 1 雪块 — canCraft 预检 + 2×2 随身格 gridCraft', () => {
  const h = loadCraft();
  const {RECIPES, canCraft, matchGrid, gridCraft} = h;
  const r = RECIPES.find((x) => x.id === 'snow');
  assert.ok(r, '配方 id=snow 应入 RECIPES(4 雪球→雪块, 雪仗弹药↔建材的正反向)');
  assert.strictEqual(r.station, 'hand', '2×2 满格图案随身格放得下(MC 正典 shapeless 同档)');
  /* canCraft 预检: 3 球缺 1 → missing 报 {snowball, need 4, have 3}; 4 球 ok */
  const short = invWith(h, [['snowball', 3]]);
  const miss = normMissing(canCraft(short, r, false).missing);
  assert.deepStrictEqual(miss, [{id: 'snowball', need: 4, have: 3}], '缺 1 球报缺料');
  const full = invWith(h, [['snowball', 4]]);
  const ok = canCraft(full, r, false);
  assert.strictEqual(ok.ok, true, '4 球预检过(hand 级不吃站点门禁)');
  assert.deepStrictEqual(normMissing(ok.missing), [], '无缺料');
  /* 2×2 随身格(cells 长度 4 → gridNorm 按 2×2)摆放合成: 每格扣 1 产 1 雪块 */
  const cells4 = new Array(4).fill(null).map(() => ({id: 'snowball', n: 1}));
  assert.strictEqual(matchGrid(cells4, r), true, '2×2 满格四球匹配');
  const out = gridCraft(cells4, full, false);
  assert.strictEqual(out.ok, true, 'gridCraft ok');
  assert.strictEqual(out.out.item, 'snow', '产物=雪块');
  assert.strictEqual(out.out.n, 1, '产出 1 块');
  assert.strictEqual(out.leftover, 0, '无余量');
  assert.deepStrictEqual(cells4, [null, null, null, null], '每占用格扣 1 件(扣空清 null)');
  assert.strictEqual(h.count(full, 'snow'), 1, '雪块入包');
  assert.strictEqual(h.count(full, 'snowball'), 4, '背包另一摞不动(料从摆放格扣, MC 口径)');
});

test('工具 20 条: 4 模板 × 5 直合成材质阶(金阶随装备 T2; 下界无直配方=升级唯一来路), 材料计费随阶替换(shapeCost 派生)', () => {
  const {RECIPES, shapeCost} = loadCraft();
  const by = {};
  for (const r of RECIPES) by[r.id] = r;
  const mats = {wood: 'planks', stone: 'cobble', iron: 'iron_ingot', diamond: 'diamond',
    gold: 'gold_ingot'};
  const cnt = {pick: [3, 2], axe: [3, 2], sword: [2, 1], shovel: [1, 2]}; // §5.4 材+棍
  for (const [mat, itemId] of Object.entries(mats)) {
    for (const [kind, [m, s]] of Object.entries(cnt)) {
      const r = by[kind + '_' + mat];
      assert.ok(r, kind + '_' + mat + ' 配方应存在');
      assert.deepStrictEqual({...r.out}, {item: kind + '_' + mat, n: 1}, '工具产物 1 件(不可堆叠)');
      const c = {};
      for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
      assert.deepStrictEqual(c, {[itemId]: m, stick: s}, kind + '_' + mat + ' 材料计费');
    }
  }
});

test('烧炼表: 十一条映射与任务合同逐条一致(铁/金粗矿·木炭·石→圆石循环·玻璃·红砖·F4 四条·远古残骸→碎片 T2)', () => {
  const {SMELTS} = loadCraft();
  assert.deepStrictEqual({...SMELTS}, {
    iron_ore: 'iron_ingot',
    gold_ore: 'gold_ingot',
    log: 'charcoal',
    cobble: 'stone',
    sand: 'glass',
    clay_ball: 'brick',
    raw_beef: 'cooked_beef',
    raw_porkchop: 'cooked_porkchop',
    raw_chicken: 'cooked_chicken',
    raw_mutton: 'cooked_mutton',
    ancient_debris: 'netherite_scrap', // 装备系统 T2: 正典熔炉/高炉同产物, 本仓单炉同套时长
  });
});

test('燃料择优序: 读 ITEMS fuel 字段按热值降序(烈焰棒 12→煤→木炭→原木→木板→木棍→树苗; 烈焰棒 2026-11-01 转正即燃料王)', () => {
  const {FUEL} = loadCraft();
  /* 树苗半件 MC 正典补链 D1——注册表序在木棍后同值稳定排序 */
  assert.deepStrictEqual([...FUEL], ['blaze_rod', 'coal', 'charcoal', 'log', 'planks', 'stick', 'sapling']);
});

/* ============ 热值与烧炼查询 ============ */

test('fuelUnits: 煤/木炭 8 件 · 木质 1.5 · 木棍 0.5 · 非燃料与未注册 0', () => {
  const {fuelUnits} = loadCraft();
  assert.strictEqual(fuelUnits('coal'), 8);
  assert.strictEqual(fuelUnits('charcoal'), 8);
  assert.strictEqual(fuelUnits('blaze_rod'), 12, '烈焰棒正典 12 件(2026-11-01 转正, 燃料新王)');
  assert.strictEqual(fuelUnits('log'), 1.5);
  assert.strictEqual(fuelUnits('planks'), 1.5);
  assert.strictEqual(fuelUnits('stick'), 0.5);
  assert.strictEqual(fuelUnits('iron_ingot'), 0, '非燃料应为 0');
  assert.strictEqual(fuelUnits('not_registered'), 0, '未注册不炸, 返回 0');
});

test('smeltOf: 十条烧炼映射逐条命中, 未登记原料返回 null', () => {
  const {smeltOf} = loadCraft();
  assert.strictEqual(smeltOf('iron_ore'), 'iron_ingot');
  assert.strictEqual(smeltOf('gold_ore'), 'gold_ingot');
  assert.strictEqual(smeltOf('log'), 'charcoal');
  assert.strictEqual(smeltOf('cobble'), 'stone');
  assert.strictEqual(smeltOf('sand'), 'glass');
  assert.strictEqual(smeltOf('clay_ball'), 'brick');
  /* F4 生→熟肉四条(二期设计稿 §4.6): 烧炼时长/燃料与矿物同套 */
  assert.strictEqual(smeltOf('raw_beef'), 'cooked_beef');
  assert.strictEqual(smeltOf('raw_porkchop'), 'cooked_porkchop');
  assert.strictEqual(smeltOf('raw_chicken'), 'cooked_chicken');
  assert.strictEqual(smeltOf('raw_mutton'), 'cooked_mutton');
  assert.strictEqual(smeltOf('ancient_debris'), 'netherite_scrap', '装备 T2: 残骸→碎片(下界链第二环)');
  assert.strictEqual(smeltOf('cooked_beef'), null, '熟肉不可再烧');
  assert.strictEqual(smeltOf('bread'), null, '食物不可烧');
  assert.strictEqual(smeltOf('not_registered'), null);
});

/* ============ 烧炼步进与退炉政策(2026-10 自 adventure-core 迁入, 直测随迁) ============ */

test('smeltStep: 2.5s 产一件 · 煤热值 8 件烧 1 件余 7(政策与表同居)', () => {
  const h = loadCraft();
  assert.strictEqual(h.SMELT_T, 2.5, '每件烧炼秒数常量(D8: MC 10s → 儿童缩短)');
  const s = h.smeltStep({input: {id: 'iron_ore', n: 1}, fuel: {id: 'coal', n: 1},
    out: null, heat: 0, prog: 0}, 2.5);
  /* 产自 vm 语境的对象先展开进宿主再比对(数组/原型与宿主不同, gridCraft 同款) */
  assert.deepStrictEqual({...s.out}, {id: 'iron_ingot', n: 1}, '2.5s 产一件');
  assert.strictEqual(s.heat, 7, '煤热值 8 件, 烧 1 件余 7');
});

test('furnaceRefund: 炉内三笔全额退包(零惩罚口径)', () => {
  const h = loadCraft();
  const inv = h.mkInventory();
  assert.deepStrictEqual([...h.furnaceRefund(inv,
      {input: {id: 'iron_ore', n: 3}, fuel: null, out: null, heat: 0, prog: 0})], [], '三笔全退');
  assert.strictEqual(h.count(inv, 'iron_ore'), 3, '退包入账');
});

/* ============ matchGrid: 摆放→配方匹配(口径全正典, 研究稿 §2) ============ */

test('matchGrid 有序: 顶格命中 · 图案可在格内平移(Wiki 面包任意一行的例)', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const by = (id) => RECIPES.find((r) => r.id === id);
  // 木镐顶格
  const pickTop = cellsWith([[0, 'planks'], [1, 'planks'], [2, 'planks'], [4, 'stick'], [7, 'stick']]);
  assert.strictEqual(matchGrid(pickTop, by('pick_wood')), true);
  // 面包 3×1: 上/中/下三行皆可(平移语义)
  const row = (r) => cellsWith([[r * 3, 'wheat'], [r * 3 + 1, 'wheat'], [r * 3 + 2, 'wheat']]);
  assert.strictEqual(matchGrid(row(0), by('bread')), true);
  assert.strictEqual(matchGrid(row(1), by('bread')), true);
  assert.strictEqual(matchGrid(row(2), by('bread')), true);
  // 木板 1×1: 任意一格
  assert.strictEqual(matchGrid(cellsWith([[8, 'log']]), by('planks')), true);
});

test('matchGrid 镜像: 水平翻转自动重试(斧/弓/剪刀左右手版), 垂直翻转不中', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const by = (id) => RECIPES.find((r) => r.id === id);
  // 铁斧原向(M M / M S / · S)与镜像(每行逆序 = 左撇子版)
  const axeA = cellsWith([[0, 'iron_ingot'], [1, 'iron_ingot'], [3, 'iron_ingot'], [4, 'stick'], [7, 'stick']]);
  assert.strictEqual(matchGrid(axeA, by('axe_iron')), true);
  const axeM = cellsWith([[1, 'iron_ingot'], [2, 'iron_ingot'], [4, 'stick'], [5, 'iron_ingot'], [7, 'stick']]);
  assert.strictEqual(matchGrid(axeM, by('axe_iron')), true, '斧镜像(左撇子版, 平移到右两列)');
  // 剪刀对角两方向
  assert.strictEqual(matchGrid(cellsWith([[1, 'iron_ingot'], [3, 'iron_ingot']]), by('shears')), true);
  assert.strictEqual(matchGrid(cellsWith([[0, 'iron_ingot'], [2, 'iron_ingot']]), by('shears')), false, '上下对角≠水平镜像');
  const fourCorners = cellsWith([[0, 'iron_ingot'], [2, 'iron_ingot'], [6, 'iron_ingot'], [8, 'iron_ingot']]);
  assert.strictEqual(matchGrid(fourCorners, by('shears')), false, '四角更不中');
  // 剑倒摆 = 垂直翻转 → 不中
  assert.strictEqual(matchGrid(cellsWith([[0, 'stick'], [3, 'planks'], [6, 'planks']]), by('sword_wood')), false);
});

test('matchGrid 候选规约: 火把煤/木炭任一(MC tag 口径), 混摆亦中', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const torch = RECIPES.find((r) => r.id === 'torch');
  assert.strictEqual(matchGrid(cellsWith([[0, 'coal'], [3, 'stick']]), torch), true);
  assert.strictEqual(matchGrid(cellsWith([[0, 'charcoal'], [3, 'stick']]), torch), true);
  assert.strictEqual(matchGrid(cellsWith([[2, 'charcoal'], [5, 'stick']]), torch), true, '右列竖排(平移+候选)');
  assert.strictEqual(matchGrid(cellsWith([[0, 'iron_ingot'], [3, 'stick']]), torch), false, '异种不中');
});

test('matchGrid 大背包: 线提手+皮革包身环形(原版 1.17 bundle 图案, 中格空)', () => {
  const {RECIPES, matchGrid, shapeCost} = loadCraft();
  const by = (id) => RECIPES.find((r) => r.id === id);
  // 正图案: 顶行两角线 + 两整行皮革(中格空)
  const bag = cellsWith([[0, 'string'], [2, 'string'], [3, 'leather'], [4, 'leather'], [5, 'leather'],
    [6, 'leather'], [7, 'leather'], [8, 'leather']]);
  assert.strictEqual(matchGrid(bag, by('bag_upgrade')), true);
  // 提手/包身颠倒(皮革角+线行)= 异图案不中
  assert.strictEqual(matchGrid(cellsWith([[0, 'leather'], [2, 'leather'], [3, 'string'], [4, 'string'],
    [5, 'string'], [6, 'string'], [7, 'string'], [8, 'string']]), by('bag_upgrade')), false, '上下颠倒不中');
  // 派生计费: 2 线 + 6 皮革(shapeCost 单一数据源; 跨 realm 产物用宽松 deepEqual,
  // drops.test.js 先例)
  assert.deepEqual(shapeCost(by('bag_upgrade')), {string: 2, leather: 6});
});

test('matchGrid 无序: 骨粉任意格, 多一件不中, 空格随意', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const bone = RECIPES.find((r) => r.id === 'bone_meal');
  assert.strictEqual(matchGrid(cellsWith([[3, 'bone']]), bone), true, '2×2 随身格中任意格');
  assert.strictEqual(matchGrid(cellsWith([[8, 'bone']]), bone), true);
  assert.strictEqual(matchGrid(cellsWith([[0, 'bone'], [4, 'stone']]), bone), false, '多一件不中');
  assert.strictEqual(matchGrid(new Array(9).fill(null), bone), false, '全空不中');
});

test('matchGrid 负例: 图案外多余物 · 3 宽图案进 2×2 台 · 空格数组', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const by = (id) => RECIPES.find((r) => r.id === id);
  assert.strictEqual(matchGrid(cellsWith([[0, 'coal'], [3, 'stick'], [6, 'stone']]), by('torch')), false, '图案外多余物品');
  const pickTop = cellsWith([[0, 'planks'], [1, 'planks'], [2, 'planks'], [4, 'stick'], [7, 'stick']]);
  assert.strictEqual(matchGrid(pickTop, by('pick_wood')), true);
  // 3×3 台图案进 2×2: 用 4 格数组摆不下镐(宽 3)
  const four = cellsWith([[0, 'planks'], [1, 'planks'], [2, 'planks'], [3, 'stick']]);
  assert.strictEqual(matchGrid(four, by('pick_wood')), false, '长 9 判 3×3, 4 格数组按 2×2 规格: 宽 3 放不下');
  assert.strictEqual(matchGrid(null, by('planks')), false, '防御: cells 空');
  assert.strictEqual(matchGrid(new Array(9).fill(null), null), false, '防御: recipe 空');
});

/* ============ gridCraft: 摆放台合成执行(每占用格扣 1 + 产栈入包) ============ */

test('gridCraft: 木镐一发 — 每占用格扣 1(扣空清格) + 产物带满耐久入包', () => {
  const h = loadCraft();
  const {gridCraft, count} = h;
  const inv = h.mkInventory();
  const cells = cellsWith([[0, 'planks', 2], [1, 'planks'], [2, 'planks'], [4, 'stick', 2], [7, 'stick']]);
  const res = gridCraft(cells, inv, true);
  assert.strictEqual(res.ok, true);
  assert.deepStrictEqual({...res.out}, {item: 'pick_wood', n: 1});
  assert.strictEqual(res.leftover, 0);
  assert.strictEqual(cells[0].n, 1, '占用格各扣 1');
  assert.strictEqual(cells[1], null, '单件格扣空清位');
  assert.strictEqual(cells[4].n, 1);
  assert.strictEqual(count(inv, 'pick_wood'), 1);
  const made = inv.slots.find((s) => s && s.id === 'pick_wood');
  assert.strictEqual(made.dur, 120, '产物工具带满耐久(add 经 mkStack)');
});

test('gridCraft: 连做两发(格内备两套) → 第三发料尽 nomatch 不动包', () => {
  const h = loadCraft();
  const {gridCraft} = h;
  const inv = h.mkInventory();
  const cells = cellsWith([[0, 'planks', 2], [1, 'planks', 2], [2, 'planks', 2], [4, 'stick', 2], [7, 'stick', 2]]);
  assert.strictEqual(gridCraft(cells, inv, true).ok, true);
  assert.strictEqual(gridCraft(cells, inv, true).ok, true);
  const snap = inv.slots.map((s) => (s ? {...s} : null));
  const res = gridCraft(cells, inv, true);
  assert.deepStrictEqual([res.ok, res.reason], [false, 'nomatch']);
  inv.slots.forEach((s, i) => assert.deepStrictEqual(s ? {...s} : s, snap[i], '槽 ' + i + ' 不动'));
  assert.strictEqual(cells.filter(Boolean).length, 0, '两套扣完格全空');
});

test('gridCraft: 站点门禁 — table 级图案 stationOk=false 拒绝(面板侧由锁定格保证, 此为防线)', () => {
  const h = loadCraft();
  const {gridCraft} = h;
  const ring = [0, 1, 2, 3, 5, 6, 7, 8]; // 8 圆石环形(中心空)
  const cells = cellsWith(ring.map((i) => [i, 'cobble']));
  const res = gridCraft(cells, h.mkInventory(), false);
  assert.deepStrictEqual([res.ok, res.reason], [false, 'station']);
  assert.strictEqual(cells[0].n, 1, '拒绝时格内材料不动');
  assert.strictEqual(gridCraft(cells, h.mkInventory(), true).out.item, 'furnace');
});

test('gridCraft: 满背包余量 leftover 返回(零惩罚: 模式层掉地上)', () => {
  const h = loadCraft();
  const {gridCraft, mkStack} = h;
  const inv = h.mkInventory();
  for (let i = 0; i < 27; i++) inv.slots[i] = mkStack('planks', 64); // 全满
  const cells = cellsWith([[0, 'log']]);
  const res = gridCraft(cells, inv, true);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.leftover, 4, '产物 4 个全放不下');
  assert.strictEqual(cells[0], null, '材料照扣');
});

/* ============ fillGrid: BE 口径一键摆入(拍板③) ============ */

test('fillGrid: 一套装入(逐规约格取 1) · 重复调用=再备一套(连做备料)', () => {
  const h = loadCraft();
  const {fillGrid, RECIPES} = h;
  const pick = RECIPES.find((r) => r.id === 'pick_wood');
  const inv = invWith(h, [['planks', 6], ['stick', 4]]);
  const cells = new Array(9).fill(null);
  const f1 = fillGrid(inv, pick, cells);
  assert.deepStrictEqual([...f1.placed], ['planks', 'planks', 'planks', 'stick', 'stick']);
  assert.deepStrictEqual([...f1.missing], []);
  assert.strictEqual(cells[0].n, 1, '图案顶格摆入');
  assert.strictEqual(cells[4].id, 'stick');
  const f2 = fillGrid(inv, pick, cells); // 再点一张卡: 备第二套
  assert.strictEqual(cells[0].n, 2, '并堆+1');
  assert.strictEqual(cells[7].n, 2);
  assert.strictEqual(h.count(inv, 'planks'), 0, '6 板两套刚好用完');
  assert.strictEqual(h.count(inv, 'stick'), 0);
  assert.deepStrictEqual([...f2.missing], []);
});

test('fillGrid: 缺料留空(部分摆入) + missing 报缺什么(候选报首位)', () => {
  const h = loadCraft();
  const {fillGrid, RECIPES} = h;
  const torch = RECIPES.find((r) => r.id === 'torch');
  const inv = invWith(h, [['coal', 1]]); // 只有煤, 缺棍
  const cells = new Array(9).fill(null);
  const f = fillGrid(inv, torch, cells);
  assert.deepStrictEqual([...f.placed], ['coal']);
  assert.deepStrictEqual([...f.missing], ['stick']);
  assert.strictEqual(cells[0].id, 'coal');
  assert.strictEqual(cells[3], null, '缺料格留空');
});

test('fillGrid: 异物清扫 — 格内非本配方材料整摞退包(含图案空位上的), 再摆入', () => {
  const h = loadCraft();
  const {fillGrid, RECIPES} = h;
  const shears = RECIPES.find((r) => r.id === 'shears');
  const inv = invWith(h, [['iron_ingot', 2]]);
  const cells = cellsWith([[0, 'stone', 2], [1, 'wool']]); // 两格异物(含剪刀图案空位 0)
  const f = fillGrid(inv, shears, cells);
  assert.deepStrictEqual([...f.placed], ['iron_ingot', 'iron_ingot']);
  assert.strictEqual(cells[0], null, '图案空位(0,0)的石头被清走');
  assert.strictEqual(cells[1].id, 'iron_ingot', '对角位收铁锭');
  assert.strictEqual(cells[3].id, 'iron_ingot');
  assert.strictEqual(h.count(inv, 'stone'), 2, '石头退回背包');
  assert.strictEqual(h.count(inv, 'wool'), 1);
});

test('fillGrid: hand 配方在 2×2 站点摆位天然落在激活区(索引 r*3+c, 行列 <2)', () => {
  const h = loadCraft();
  const {fillGrid, RECIPES} = h;
  const torch = RECIPES.find((r) => r.id === 'torch');
  const inv = invWith(h, [['charcoal', 1], ['stick', 1]]);
  const cells = new Array(9).fill(null); // 面板恒 9 格, 2×2 站点锁外圈
  fillGrid(inv, torch, cells);
  assert.strictEqual(cells[0].id, 'charcoal', '火把竖排落在 (0,0)');
  assert.strictEqual(cells[3].id, 'stick', '木棍落在 (1,0) — 2×2 激活区(0/1/3/4)内');
});

/* missing 数组规范化: Array.from 收口跨 realm 数组(map 沿 receiver 的 realm
   构造, 直接 deepStrictEqual 会因原型不同误判 — items-core.test.js 同坑) */
const normMissing = (arr) => Array.from(arr, (m) => {
  const o = {...m};
  if (o.any) o.any = [...o.any];
  return o;
});

/* ============ canCraft: 缺失清单驱动配方卡亮灰(D8) ============ */

test('canCraft: 材料齐的手搓配方 ok, 缺什么 missing 报什么(含已有量)', () => {
  const h = loadCraft();
  const {canCraft, RECIPES} = h;
  const planks = RECIPES.find((r) => r.id === 'planks');
  let r = canCraft(invWith(h, [['log', 3]]), planks, false);
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual([...r.missing], []);
  r = canCraft(h.mkInventory(), planks, false); // 空背包
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(normMissing(r.missing), [{id: 'log', need: 1, have: 0}]);
  // 木镐需 planks3+stick2, 只缺 planks(有 1): missing 单条且不误报 stick
  const pick = RECIPES.find((x) => x.id === 'pick_wood');
  r = canCraft(invWith(h, [['planks', 1], ['stick', 2]]), pick, true);
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(normMissing(r.missing), [{id: 'planks', need: 3, have: 1}]);
  // 双缺 → missing 两条齐报
  r = canCraft(invWith(h, [['planks', 1]]), pick, true);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.missing.length, 2, 'planks 与 stick 都缺, 应各报一条');
});

test('canCraft: table 级配方受站点开关约束, hand 级不受(D8 放置解锁)', () => {
  const h = loadCraft();
  const {canCraft, RECIPES} = h;
  const pick = RECIPES.find((r) => r.id === 'pick_wood');
  const mats = invWith(h, [['planks', 3], ['stick', 2]]);
  let r = canCraft(mats, pick, true);
  assert.strictEqual(r.ok, true, '材料齐 + 工作台解锁 → ok');
  r = canCraft(mats, pick, false);
  assert.strictEqual(r.ok, false, '没走近工作台 → 不 ok');
  assert.deepStrictEqual(normMissing(r.missing), [{station: 'table'}]);
  // 站点与材料双缺: 两者都进 missing
  r = canCraft(h.mkInventory(), pick, false);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.missing.length, 3, 'station + planks + stick');
  assert.ok(r.missing.some((m) => m.station === 'table'), 'missing 应含站点条目');
  // hand 级配方与站点无关
  const table = RECIPES.find((x) => x.id === 'craft_table');
  r = canCraft(invWith(h, [['planks', 4]]), table, false);
  assert.strictEqual(r.ok, true, '手搓级配方 stationOk=false 也能做');
});

test('canCraft: 任选材料煤/木炭两键可互换, 全缺报 any 候选组', () => {
  const h = loadCraft();
  const {canCraft, RECIPES} = h;
  const torch = RECIPES.find((r) => r.id === 'torch');
  // 只有木炭 → 可做(与煤等效, §3.1)
  let r = canCraft(invWith(h, [['charcoal', 1], ['stick', 1]]), torch, false);
  assert.strictEqual(r.ok, true, '任选材料: 有木炭无煤也算齐');
  // 只有煤 1 个, 刚好够
  r = canCraft(invWith(h, [['coal', 1], ['stick', 1]]), torch, false);
  assert.strictEqual(r.ok, true);
  // 两键都没有 → missing 一条 any 组
  r = canCraft(invWith(h, [['stick', 1]]), torch, false);
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(normMissing(r.missing), [{any: ['coal', 'charcoal'], need: 1}]);
  // 两键都有当然也行
  r = canCraft(invWith(h, [['coal', 1], ['charcoal', 1], ['stick', 1]]), torch, false);
  assert.strictEqual(r.ok, true);
});

test('canCraft: 任选判定与 canAfford 同口径(候选合计), 不留语义裂缝', () => {
  const h = loadCraft();
  const {canCraft, canAfford, shapeCost} = h;
  // 手造图案: 无序 2 煤/炭候选 + 7 木棍(=9 格上限内)
  const recipe = {id: 'probe', out: {item: 'torch', n: 1}, station: 'hand',
    shape: {any: [['coal', 'charcoal'], ['coal', 'charcoal'],
      'stick', 'stick', 'stick', 'stick', 'stick', 'stick', 'stick']}};
  const cost = shapeCost(recipe);
  const inv = invWith(h, [['coal', 1], ['charcoal', 1], ['stick', 7]]);
  assert.strictEqual(canAfford(inv, cost), true, '背包核心: 候选合计 1+1 ≥ 2');
  assert.strictEqual(canCraft(inv, recipe, true).ok, true, '合成核心口径应与之一致');
  const invShort = invWith(h, [['coal', 1], ['stick', 7]]);
  assert.strictEqual(canAfford(invShort, cost), false);
  assert.strictEqual(canCraft(invShort, recipe, true).ok, false);
});

/* ============ breakTime: 破坏时间公式(挖掘硬度修正 D1, JE 正交口径) ============ */
/* 品类对(不看等级) → 速度乘数生效; canHarvest(tier 0, 或品类对且等级够) →
   ×1.5/×5 系数与掉落门禁。t = hard × (canHarvest ? 1.5 : 5) / 速度乘数,
   封顶 8s 下限 0.15s; tier 不足 → 可挖慢速但 drops:false(掉落不触发)。
   blockDef 手写, 字段形状对齐 config.js BLOCKS 的 hard/tool/tier/drop(T2 落地)。 */

const stone = {name: '石头', hard: 1.5, tool: 'pick', tier: 1, drop: [['cobble', 1, 0]]};
const ironOre = {name: '铁矿', hard: 3.0, tool: 'pick', tier: 2, drop: [['iron_ore', 1, 0]]};
const dirt = {name: '泥土', hard: 0.6, tool: 'shovel', tier: 0, drop: [['dirt', 1, 0]]};
const leaves = {name: '树叶', hard: 0.2, tool: null, tier: 0, drop: []};
const tuft = {name: '草丛', hard: 0, tool: null, tier: 0, drop: [['wheat_seeds', 0, 0.5]]};
/* 树叶桩用 tool:null 代表「无品类」方块(玻璃/草丛同族); 真树叶 BLOCKS[7] 已改
   'shears' 品类(D2), 其剪刀匹配在下方交叉测试 + blocks-fields/drops 单测覆盖 */

test('breakTime: 徒手石头 7.5s 且不掉落(MC 口径: 教做镐, 研究稿)', () => {
  const {breakTime} = loadCraft();
  const r = breakTime(stone, null);
  assert.strictEqual(r.time, 7.5, '1.5 × 5 = 7.5');
  assert.strictEqual(r.drops, false, 'tier 1 需镐: 徒手可挖慢速但不掉落');
});

test('breakTime: 徒手矿石 15s 封顶 8s(儿童封顶去绝望感, 附录 B)', () => {
  const {breakTime} = loadCraft();
  assert.strictEqual(breakTime(ironOre, null).time, 8, '3.0 × 5 = 15 → 封顶 8');
  const diamondOre = {name: '钻石矿', hard: 3.0, tool: 'pick', tier: 3};
  assert.strictEqual(breakTime(diamondOre, null).time, 8);
  assert.strictEqual(breakTime(diamondOre, null).drops, false);
});

test('breakTime: 匹配工具加速 — 木镐石头 1.125s · 钻镐 0.28125s', () => {
  const {breakTime, mkStack} = loadCraft();
  const r = breakTime(stone, mkStack('pick_wood'));
  assert.strictEqual(r.time, 1.125, '1.5 × 1.5/2');
  assert.strictEqual(r.drops, true, 'tier 1 ≥ 1: 掉圆石');
  assert.strictEqual(breakTime(stone, mkStack('pick_diamond')).time, 0.28125, '1.5 × 1.5/8');
  assert.strictEqual(breakTime(stone, mkStack('pick_diamond')).drops, true);
});

test('breakTime: tier 门槛 — 木镐挖铁矿慢速 7.5s 不掉, 石镐 1.125s 掉(需更硬的镐子)', () => {
  const {breakTime, mkStack} = loadCraft();
  const wood = breakTime(ironOre, mkStack('pick_wood'));
  assert.strictEqual(wood.time, 7.5, '品类对 tier 1 < 2 → 3×5/2 = 7.5(JE 保留工具速度, D1)');
  assert.strictEqual(wood.drops, false, '掉落不触发');
  const rock = breakTime(ironOre, mkStack('pick_stone'));
  assert.strictEqual(rock.time, 1.125, 'tier 2 ≥ 2 → 3.0 × 1.5/4');
  assert.strictEqual(rock.drops, true);
  const gold = {name: '金矿', hard: 3.0, tool: 'pick', tier: 3};
  const stoneOnGold = breakTime(gold, mkStack('pick_stone'));
  assert.strictEqual(stoneOnGold.time, 3.75, '品类对 tier 2 < 3 → 3×5/4 = 3.75(现状曾封顶 8)');
  assert.strictEqual(stoneOnGold.drops, false);
});

test('breakTime: 品类不匹配 = 无加成无惩罚 — 斧头砍石头 7.5s 不掉, 镐挖泥土 0.9s 仍掉(D1)', () => {
  const {breakTime, mkStack} = loadCraft();
  const axeOnStone = breakTime(stone, mkStack('axe_diamond'));
  assert.strictEqual(axeOnStone.time, 7.5, '非镐挖石: 速度 1 + 采集失败 → 1.5×5');
  assert.strictEqual(axeOnStone.drops, false, '石头只认镐');
  const pickOnDirt = breakTime(dirt, mkStack('pick_diamond'));
  assert.strictEqual(pickOnDirt.time, 0.9, '0.6 × 1.5/1(品类不符不吃速度, 无门槛不挨 ×5; 现状曾 3s)');
  assert.strictEqual(pickOnDirt.drops, true, '泥土 tier 0: 任何方式都掉');
  assert.strictEqual(breakTime(dirt, null).time, 0.9, '徒手挖泥土同 0.9s(MC 口径)');
  assert.strictEqual(breakTime(dirt, null).drops, true);
});

test('breakTime: 开局链回 MC 口径(D1 偏差 B) — 徒手原木 3s/工作台 3.75s, 木斧原木 1.5s', () => {
  const {breakTime, mkStack} = loadCraft();
  const log = {name: '原木', hard: 2.0, tool: 'axe', tier: 0, drop: [['log', 1, 0]]};
  const table = {name: '工作台', hard: 2.5, tool: 'axe', tier: 0, drop: []};
  assert.strictEqual(breakTime(log, null).time, 3, '2.0 × 1.5(无门槛徒手不挨 ×5, 现状曾 10s 封顶 8)');
  assert.strictEqual(breakTime(log, null).drops, true, '木头徒手也掉');
  assert.strictEqual(breakTime(table, null).time, 3.75, '2.5 × 1.5(现状曾 12.5s 封顶 8)');
  assert.strictEqual(breakTime(log, mkStack('axe_wood')).time, 1.5, '品类对: 2.0 × 1.5/2');
});

test('breakTime: 无工具要求(tool:null)吃 1.5 系数且任何工具无加成 — 树叶类徒手 0.3s; hard 0 触下限 0.15s', () => {
  const {breakTime, mkStack} = loadCraft();
  const r = breakTime(leaves, null);
  assert.strictEqual(r.time, 0.3, '0.2 × 1.5/1(徒手速度视为 1)');
  assert.strictEqual(r.drops, true);
  assert.strictEqual(breakTime(tuft, null).time, 0.15, 'hard 0 → 0 触发下限');
  assert.strictEqual(breakTime(leaves, mkStack('sword_diamond')).time, 0.3,
      'tool:null 任何工具不吃速度(D1 差异 C 修正: 现状曾除以剑速度 8 → 0.15s)');
});

test('breakTime: 手持非工具物品视为徒手(null 同口径)', () => {
  const {breakTime, mkStack} = loadCraft();
  const r = breakTime(stone, mkStack('log')); // 手里拿原木
  assert.strictEqual(r.time, 7.5);
  assert.strictEqual(r.drops, false);
});

/* ============ 交叉验证: 与 config.js 真实方块表对表(防字段改名炸公式) ============ */

function loadCraftWithConfig() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'items-core.js', 'craft-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__x = { BLOCKS, breakTime, mkStack };', ctx);
  return ctx.__x;
}

test('交叉: config.js BLOCKS 实表驱动 — 石头 7.5 · 铁矿封顶 8 · 树叶 0.3 · 剪刀树叶 0.15 · TNT 0.15', () => {
  const {BLOCKS, breakTime, mkStack} = loadCraftWithConfig();
  assert.strictEqual(breakTime(BLOCKS[3], null).time, 7.5, '存量方块: 石头(3)');
  assert.strictEqual(breakTime(BLOCKS[37], null).time, 8, '新方块: 铁矿 B_IRON_ORE(37) 封顶');
  assert.strictEqual(breakTime(BLOCKS[37], null).drops, false);
  assert.strictEqual(breakTime(BLOCKS[7], null).time, 0.3, '树叶(7) 徒手无加成 0.3s');
  assert.strictEqual(breakTime(BLOCKS[7], mkStack('shears')).time, 0.15, '剪刀品类匹配: 0.2×1.5/5 触下限(D2)');
  assert.strictEqual(breakTime(BLOCKS[7], mkStack('sword_diamond')).time, 0.3, '非剪刀持树叶不吃速度');
  assert.strictEqual(breakTime(BLOCKS[1], null).drops, true, '草地(1) tier 0 徒手掉泥土');
  assert.strictEqual(breakTime(BLOCKS[18], mkStack('sword_diamond')).time, 0.45, '玻璃 tool:null: 任何工具 0.45s');
  assert.strictEqual(breakTime(BLOCKS[20], null).time, 0.15, 'TNT hard 0 可挖走回收(D3)');
  assert.strictEqual(breakTime(BLOCKS[20], null).drops, true, 'TNT 掉自身');
});

/* ============ 下界传送门(下界并入探险设计稿 §3.1/D3/D5): 配方压轴 + 声明式不可破坏 ============ */

test('下界传送门配方: RECIPES 最末压轴 — station table · shapeCost 派生 8 金锭+1 钻石(D3)', () => {
  const h = loadCraft();
  const {RECIPES, shapeCost} = h;
  const r = RECIPES[RECIPES.length - 1];
  assert.strictEqual(r.id, 'nether_portal', '契约 §3.1: 追加在 RECIPES 最末(配方书压轴)');
  assert.strictEqual(r.station, 'table');
  assert.deepStrictEqual({...r.out}, {item: 'nether_portal', n: 1});
  /* cost 展开回宿主 realm 再比(shapeCost 测试同款, 无候选组全为纯数值) */
  const c = {};
  for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
  assert.deepStrictEqual(c, {gold_ingot: 8, diamond: 1}, '全表最贵: 8 金锭环形 + 中心 1 钻石');
});

/* ============ 门与玻璃板(docs/door-window-design.md §2.4): 正典配方 ============ */

test('门配方: 6 木板 2 列×3 行 → 3 扇(MC 正典 oak_door.json) — 平移可摆 · 横摆不命中', () => {
  const {RECIPES, matchGrid, shapeCost} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'door');
  assert.ok(r, '门配方应存在');
  assert.strictEqual(r.station, 'table', '需 3 行 → 台级');
  assert.deepStrictEqual({...r.out}, {item: 'door', n: 3}, '一次 3 扇');
  const c = {};
  for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
  assert.deepStrictEqual(c, {planks: 6}, '6 木板(shapeCost 从图案派生)');
  assert.strictEqual(matchGrid(cellsWith([[0, 'planks'], [3, 'planks'], [6, 'planks'],
    [1, 'planks'], [4, 'planks'], [7, 'planks']]), r), true, '左两竖列命中');
  assert.strictEqual(matchGrid(cellsWith([[1, 'planks'], [4, 'planks'], [7, 'planks'],
    [2, 'planks'], [5, 'planks'], [8, 'planks']]), r), true, '右两竖列命中(平移)');
  assert.strictEqual(matchGrid(cellsWith([[0, 'planks'], [1, 'planks'], [2, 'planks'],
    [3, 'planks'], [4, 'planks'], [5, 'planks']]), r), false, '横两行不命中(转置≠镜像)');
});

test('玻璃板配方: 6 玻璃 3 列×2 行 → 16 块(MC 正典 glass_pane.json) — 上下平移皆可', () => {
  const {RECIPES, matchGrid, shapeCost} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'glass_pane');
  assert.ok(r, '玻璃板配方应存在');
  assert.strictEqual(r.station, 'table', '需 3 列 → 台级');
  assert.deepStrictEqual({...r.out}, {item: 'glass_pane', n: 16}, '一次 16 块(窗比墙省料的教学点)');
  const c = {};
  for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
  assert.deepStrictEqual(c, {glass: 6}, '6 玻璃(烧沙→玻璃链, SMELTS 现成)');
  assert.strictEqual(matchGrid(cellsWith([[0, 'glass'], [1, 'glass'], [2, 'glass'],
    [3, 'glass'], [4, 'glass'], [5, 'glass']]), r), true, '上两横行命中');
  assert.strictEqual(matchGrid(cellsWith([[3, 'glass'], [4, 'glass'], [5, 'glass'],
    [6, 'glass'], [7, 'glass'], [8, 'glass']]), r), true, '下两横行命中(平移)');
});

test('breakTime: 无 hard = 声明式不可破坏 — time Infinity · drops false(D5, 替代旧 NaN 意外)', () => {
  const {breakTime, mkStack} = loadCraft();
  /* 纯数据对齐 config.js BLOCKS[B_OBSIDIAN] 形状(name/all, 无 hard/tool/tier/drop);
     craft-core 不依赖 config(模块头契约), 测试手写同形 */
  const obsidian = {name: '黑曜石', all: [0.10, 0.08, 0.16]};
  assert.deepStrictEqual({...breakTime(obsidian, null)}, {time: Infinity, drops: false}, '徒手: 挖不动且不掉');
  assert.strictEqual(breakTime(obsidian, mkStack('pick_diamond')).time, Infinity, '钻镐同样挖不动(声明式, 与工具无关)');
  assert.strictEqual(breakTime(obsidian, mkStack('pick_diamond')).drops, false);
  assert.strictEqual(breakTime({name: '传送门面', portal: true}, null).time, Infinity, 'hard 字段缺失同判(== null)');
  assert.strictEqual(breakTime({name: '显式空', hard: null}, null).drops, false, 'hard:null 显式声明同口径');
});

test('breakTime: 有 hard 的可挖方块行为不变(声明式改造零回归)', () => {
  const {breakTime, mkStack} = loadCraft();
  assert.strictEqual(breakTime(stone, null).time, 7.5, '石头徒手 7.5s(既有口径)');
  assert.strictEqual(breakTime(stone, null).drops, false, 'tier 1 徒手不掉');
  assert.strictEqual(breakTime(stone, mkStack('pick_wood')).time, 1.125, '木镐石头加速');
  assert.strictEqual(breakTime(dirt, null).time, 0.9, '泥土徒手 0.9s');
  assert.strictEqual(breakTime(tuft, null).time, 0.15, 'hard 0 触下限');
  assert.strictEqual(breakTime(stone, mkStack('pick_diamond')).drops, true, '钻镐石头掉圆石');
});

/* ============ 装备系统 T2 合成链(设计稿 equipment-design §2): 盔甲 24 + 升级 8 + 合金锭 ============ */

test('盔甲 20 条: 4 正典图案模板 × 5 直合成材质(下界 4 件唯一来路=升级, 正典口径) — station 全 table · 产物 1 件', () => {
  const {RECIPES, shapeCost} = loadCraft();
  const by = {};
  for (const r of RECIPES) by[r.id] = r;
  /* 材质映射(设计稿 §2.1): 铁链=铁粒(D4 同款口径); 下界合金盔甲只升级不直合
     (正典锻造口径, 配方全量测试 74 条口径同源) */
  const mats = {leather: 'leather', chain: 'iron_nugget', iron: 'iron_ingot',
    gold: 'gold_ingot', diamond: 'diamond'};
  /* 正典图案逐格(minecraft.wiki Crafting/Armor): 头盔桥形 5 材 · 胸甲环形缺
     中上 8 材 · 护腿顶排+双侧柱 7 材 · 靴子双侧柱对 4 材(3 宽 2 高) */
  const shapes = {
    helmet: [['X', 'X', 'X'], ['X', null, 'X']],
    chestplate: [['X', null, 'X'], ['X', 'X', 'X'], ['X', 'X', 'X']],
    leggings: [['X', 'X', 'X'], ['X', null, 'X'], ['X', null, 'X']],
    boots: [['X', null, 'X'], ['X', null, 'X']],
  };
  const matCost = {helmet: 5, chestplate: 8, leggings: 7, boots: 4};
  for (const [mat, ingot] of Object.entries(mats)) {
    for (const slot of Object.keys(shapes)) {
      const id = slot + '_' + mat;
      const r = by[id];
      assert.ok(r, id + ' 配方应存在');
      assert.strictEqual(r.station, 'table', id + ' 台级(全盔甲 station=table)');
      assert.deepStrictEqual({...r.out}, {item: id, n: 1}, id + ' 产物 1 件');
      const want = shapes[slot].map((row) => row.map((c) => (c === 'X' ? ingot : null)));
      assert.deepStrictEqual(JSON.parse(JSON.stringify(r.shape.rows)), want,
          id + ' 图案=正典模板 × ' + mat);
      const c = {};
      for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
      assert.deepStrictEqual(c, {[ingot]: matCost[slot]}, id + ' 计费=正典材料量(shapeCost 派生)');
    }
  }
});

test('盔甲合成端到端: 铁帽 5 铁锭桥形 — matchGrid 平移镜像 · gridCraft 产栈满耐久 330', () => {
  const h = loadCraft();
  const {RECIPES, matchGrid, gridCraft} = h;
  const r = RECIPES.find((x) => x.id === 'helmet_iron');
  assert.ok(r, 'helmet_iron 配方应存在');
  // 桥形顶格: 上行三锭 + 中行两侧
  assert.strictEqual(matchGrid(cellsWith([[0, 'iron_ingot'], [1, 'iron_ingot'], [2, 'iron_ingot'],
    [3, 'iron_ingot'], [5, 'iron_ingot']]), r), true, '桥形顶格命中');
  // 平移到右下(图案 3×2 在 3×3 台内下移一行)
  assert.strictEqual(matchGrid(cellsWith([[3, 'iron_ingot'], [4, 'iron_ingot'], [5, 'iron_ingot'],
    [6, 'iron_ingot'], [8, 'iron_ingot']]), r), true, '平移一行命中');
  // 镜像对桥形对称图案本就同构(逐行逆序=自身); 底排 3 锭的倒摆不中(垂直翻转)
  assert.strictEqual(matchGrid(cellsWith([[6, 'iron_ingot'], [7, 'iron_ingot'], [8, 'iron_ingot'],
    [3, 'iron_ingot'], [5, 'iron_ingot']]), r), false, '垂直翻转(倒戴)不中');
  // 端到端: 材料在包, 台级摆入 → helmet_iron 满耐久 330 入包
  const inv = invWith(h, [['iron_ingot', 5]]);
  const cells = cellsWith([[0, 'iron_ingot'], [1, 'iron_ingot'], [2, 'iron_ingot'],
    [3, 'iron_ingot'], [5, 'iron_ingot']]);
  const out = gridCraft(cells, inv, true);
  assert.strictEqual(out.ok, true, 'gridCraft ok');
  assert.deepStrictEqual({...out.out}, {item: 'helmet_iron', n: 1});
  const made = inv.slots.find((s) => s && s.id === 'helmet_iron');
  assert.strictEqual(made.dur, 330, '盔甲产物满耐久(mkStack 经 armor.dur, T1 管线自动)');
});

test('下界合金升级 8 条: 台级 any 双格(钻石件+锭) — 重铸满耐久新件(设计稿 §2.1 拍板, 耐久不继承)', () => {
  const h = loadCraft();
  const {RECIPES, shapeCost, matchGrid, gridCraft} = h;
  const eight = ['pick_diamond', 'axe_diamond', 'sword_diamond', 'shovel_diamond',
    'helmet_diamond', 'chestplate_diamond', 'leggings_diamond', 'boots_diamond'];
  for (const from of eight) {
    const to = from.replace('_diamond', '_netherite');
    const r = RECIPES.find((x) => x.id === to);
    assert.ok(r, to + ' 升级配方应存在(id=产物 id, 下界装备唯一来路=升级)');
    assert.strictEqual(r.station, 'table', to + ' 台级重铸仪式(不变式测试例外登记)');
    assert.deepStrictEqual({...r.out}, {item: to, n: 1}, to + ' 产物 1 件');
    assert.deepStrictEqual([...r.shape.any], [from, 'netherite_ingot'], to + ' 双格 shapeless');
    const c = {};
    for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
    assert.deepStrictEqual(c, {[from]: 1, netherite_ingot: 1}, to + ' 计费=旧件 1+锭 1');
  }
  // 匹配语义: any 双格平移任意两格皆中; 错料/多件不中
  const pick = RECIPES.find((x) => x.id === 'pick_netherite');
  assert.strictEqual(matchGrid(cellsWith([[4, 'pick_diamond'], [8, 'netherite_ingot']]), pick),
      true, '平移不顶格也中(shapeless)');
  assert.strictEqual(matchGrid(cellsWith([[0, 'pick_diamond'], [1, 'netherite_scrap']]), pick),
      false, '碎片≠锭(烧炼在前, 升级在后)');
  assert.strictEqual(matchGrid(cellsWith([[0, 'pick_diamond'], [1, 'netherite_ingot'],
    [2, 'netherite_ingot']]), pick), false, '多一件不中(多重集恰好相等)');
  // 端到端: 台级摆入 → 产栈满耐久 2000(重铸=崭新下界合金, 附录 B #2)
  const inv = invWith(h, [['pick_diamond', 1], ['netherite_ingot', 1]]);
  const cells = cellsWith([[0, 'pick_diamond'], [1, 'netherite_ingot']]);
  const out = gridCraft(cells, inv, true);
  assert.strictEqual(out.ok, true, '升级 gridCraft ok');
  assert.deepStrictEqual({...out.out}, {item: 'pick_netherite', n: 1});
  const made = inv.slots.find((s) => s && s.id === 'pick_netherite');
  assert.strictEqual(made.dur, 2000, '重铸满耐久 2000(durOf 单一权威, 不继承旧件余量)');
});

test('合金锭: 4 碎片+4 金锭 any 八格台级(正典 shapeless) — 下界链第三环闭环', () => {
  const {RECIPES, shapeCost, matchGrid} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'netherite_ingot');
  assert.ok(r, '合金锭配方应存在(id=产物 id)');
  assert.strictEqual(r.station, 'table', '8 格需 3×3 台级');
  assert.deepStrictEqual({...r.out}, {item: 'netherite_ingot', n: 1});
  assert.deepStrictEqual([...r.shape.any].sort(),
      ['gold_ingot', 'gold_ingot', 'gold_ingot', 'gold_ingot',
        'netherite_scrap', 'netherite_scrap', 'netherite_scrap', 'netherite_scrap'],
      '正典 4 碎片+4 金锭 shapeless');
  const c = {};
  for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
  assert.deepStrictEqual(c, {netherite_scrap: 4, gold_ingot: 4}, '计费 4+4(shapeCost 派生)');
  // 多重集恰好相等: 3 碎片缺一不中 · 4+4 平移中
  assert.strictEqual(matchGrid(cellsWith([[0, 'netherite_scrap'], [1, 'netherite_scrap'],
    [2, 'netherite_scrap'], [3, 'gold_ingot'], [4, 'gold_ingot'], [5, 'gold_ingot'],
    [6, 'gold_ingot']]), r), false, '缺一碎片不中');
  assert.strictEqual(matchGrid(cellsWith([[0, 'netherite_scrap'], [1, 'netherite_scrap'],
    [3, 'netherite_scrap'], [4, 'netherite_scrap'], [5, 'gold_ingot'], [6, 'gold_ingot'],
    [7, 'gold_ingot'], [8, 'gold_ingot']]), r), true, '4+4 平移命中');
});

/* ============ 滑翔翼配方(T-G01, glider-spec §3.2 + ADR 0015): 工作台级 3×3, 插于压轴传送门之前 ============ */

test('滑翔翼配方行: station table · 产物 1 件 · 正典图案逐格(金骨外扬/革膜金脊/线绳鞍座, U-05 定稿)', () => {
  const {RECIPES} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'glider');
  assert.ok(r, 'glider 配方应存在(glider-spec §3.2, ADR 0015 甲案)');
  assert.strictEqual(r.station, 'table', '工作台级 3×3(与盔甲 20 条同口径, R2-02)');
  assert.deepStrictEqual({...r.out}, {item: 'glider', n: 1}, '产物 glider×1');
  /* 图案跨 realm 拷回宿主再比(rows 是 vm 数组, 盔甲正典测试同款) */
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.shape.rows)),
      [['gold_ingot', null, 'gold_ingot'],
        ['leather', 'gold_ingot', 'leather'],
        ['string', 'gold_ingot', 'string']],
      '正典图案 U-05: 翼尖骨外扬/膜面两片+中央金脊/伞绳双系+底部金鞍座');
});

test('滑翔翼计费: shapeCost 派生 金锭 4+皮革 2+线 2(单一数据源不另存计费表, 数量 PO 终版 2026-11-15)', () => {
  const {RECIPES, shapeCost} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'glider');
  assert.ok(r, 'glider 配方应存在');
  const c = {};
  for (const [k, v] of Object.entries(shapeCost(r))) c[k] = v;
  assert.deepStrictEqual(c, {gold_ingot: 4, leather: 2, string: 2},
      '材料合计 8 = 4 金锭 + 2 皮革 + 2 线(cost 从图案派生)');
});

test('滑翔翼摆放: 正摆与镜像皆中(左右对称, 6 岁怎么摆都不吃亏) · 倒摆不中 · 2×2 摆不出', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'glider');
  assert.ok(r, 'glider 配方应存在');
  // 正摆顶格: 8 材料 7 格(中央行2空格留白=天空)
  const top = cellsWith([[0, 'gold_ingot'], [2, 'gold_ingot'],
    [3, 'leather'], [4, 'gold_ingot'], [5, 'leather'],
    [6, 'string'], [7, 'gold_ingot'], [8, 'string']]);
  assert.strictEqual(matchGrid(top, r), true, '正摆顶格命中');
  // 镜像: 图案每行逆序=自身, 镜像摆放与正摆同形(spec 验收条目「左右翻转同样命中」;
  // 镜像重试路径本身由铁斧非对称图案守护, 此处守护对称图案不被重试误伤)
  assert.strictEqual(matchGrid(cellsWith([[2, 'gold_ingot'], [0, 'gold_ingot'],
    [5, 'leather'], [4, 'gold_ingot'], [3, 'leather'],
    [8, 'string'], [7, 'gold_ingot'], [6, 'string']]), r), true, '镜像摆放命中(对称图案)');
  // 倒摆(垂直翻转, 伞绳行到顶): 图案不同构且镜像重试不救行序 → 不中
  assert.strictEqual(matchGrid(cellsWith([[0, 'string'], [2, 'string'],
    [3, 'leather'], [4, 'gold_ingot'], [5, 'leather'],
    [6, 'gold_ingot'], [8, 'gold_ingot']]), r), false, '倒摆不中(垂直翻转不匹配)');
  // 错料: 中央金脊换成皮革 → 不中
  assert.strictEqual(matchGrid(cellsWith([[0, 'gold_ingot'], [2, 'gold_ingot'],
    [3, 'leather'], [4, 'leather'], [5, 'leather'],
    [6, 'string'], [7, 'gold_ingot'], [8, 'string']]), r), false, '中央金脊≠皮革');
  // 2×2 随身格: 图案 3 宽放不下(随身 2×2 摆不出, §3.2 验收第 2 条; 4 格数组按 2×2 判)
  const four = cellsWith([[0, 'gold_ingot'], [2, 'gold_ingot'], [3, 'leather'], [4, 'gold_ingot']]);
  assert.strictEqual(matchGrid(four, r), false, '宽 3 图案进 2×2 摆不出');
});

test('滑翔翼合成执行: canCraft 站点门禁+缺料清单 · gridCraft 端到端产 glider 满耐久入包', () => {
  const h = loadCraft();
  const {RECIPES, canCraft, gridCraft, fillGrid} = h;
  const r = RECIPES.find((x) => x.id === 'glider');
  assert.ok(r, 'glider 配方应存在');
  // 材料齐但没走近工作台: missing 单条 station(table 级门禁, §3.2 验收)
  const mats = invWith(h, [['gold_ingot', 4], ['string', 2], ['leather', 2]]);
  let res = canCraft(mats, r, false);
  assert.strictEqual(res.ok, false);
  assert.deepStrictEqual(normMissing(res.missing), [{station: 'table'}], '站点门禁生效');
  // 空背包+台可用: 缺料三条齐报(材料不足时产出槽不亮; 顺序=shapeCost 键序=图案遍历序)
  res = canCraft(h.mkInventory(), r, true);
  assert.strictEqual(res.ok, false);
  assert.deepStrictEqual(normMissing(res.missing),
      [{id: 'gold_ingot', need: 4, have: 0}, {id: 'leather', need: 2, have: 0},
        {id: 'string', need: 2, have: 0}], '缺料清单逐条报');
  // 端到端: 材料在包+台级摆入 → glider×1 入包(dur=1: ITEMS.glider 永久件, ADR 0012)
  const inv = invWith(h, [['gold_ingot', 4], ['string', 2], ['leather', 2]]);
  const cells = cellsWith([[0, 'gold_ingot'], [2, 'gold_ingot'],
    [3, 'leather'], [4, 'gold_ingot'], [5, 'leather'],
    [6, 'string'], [7, 'gold_ingot'], [8, 'string']]);
  const out = gridCraft(cells, inv, true);
  assert.strictEqual(out.ok, true, 'gridCraft ok');
  assert.deepStrictEqual({...out.out}, {item: 'glider', n: 1}, '产物 glider×1');
  const made = inv.slots.find((s) => s && s.id === 'glider');
  assert.ok(made, 'glider 入包');
  assert.strictEqual(made.dur, 1, '产物满耐久 dur=1(ITEMS.glider dur 单一权威)');
  /* 材料扣减正确(评审 R1 补, spec §3.2 验收): fillGrid 从背包备料入格 →
     gridCraft 每占用格扣 1 → 背包材料三键清零, 只剩产物 */
  const inv2 = invWith(h, [['gold_ingot', 4], ['string', 2], ['leather', 2]]);
  const cells2 = new Array(9).fill(null);
  const f = fillGrid(inv2, r, cells2);
  assert.deepStrictEqual([...f.missing], [], '一键备料无缺料(材料恰好 4+2+2)');
  assert.strictEqual(gridCraft(cells2, inv2, true).ok, true, '备料后合成 ok');
  assert.strictEqual(h.count(inv2, 'gold_ingot'), 0, '金锭 4/4 扣尽(材料扣减正确)');
  assert.strictEqual(h.count(inv2, 'string'), 0, '线 2/2 扣尽');
  assert.strictEqual(h.count(inv2, 'leather'), 0, '皮革 2/2 扣尽');
  assert.strictEqual(h.count(inv2, 'glider'), 1, '背包只剩产物 glider×1');
});

/* ---------- 篝火配方(campfire 票据 T-C1, spec §3.2 定稿图案): 3×3 台级,
   材料=棍 3/原木 3/煤或木炭 1(候选数组格子=火把先例), 产 campfire×2 ---------- */

test('篝火摆放: 正摆命中 · 木炭替煤炭命中(候选数组) · 镜像与正摆同形(对称图案) · 倒摆/错料/2×2 不中', () => {
  const {RECIPES, matchGrid} = loadCraft();
  const r = RECIPES.find((x) => x.id === 'campfire');
  assert.ok(r, 'campfire 配方应存在');
  assert.strictEqual(r.station, 'table', '台级配方(spec §3.2: 3×3 图案)');
  assert.deepStrictEqual({...r.out}, {item: 'campfire', n: 2}, '产 campfire×2');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.shape.rows)),
      [['stick', ['coal', 'charcoal'], 'stick'], [null, 'stick', null], ['log', 'log', 'log']],
      '图案=spec §3.2 定稿(棍/煤/棍 + 中棍 + 三原木, 候选数组格子)');
  /* 正摆(煤炭): 棍 0/2/4 + 煤 1 + 原木 6/7/8 */
  const top = cellsWith([[0, 'stick'], [1, 'coal'], [2, 'stick'],
    [4, 'stick'], [6, 'log'], [7, 'log'], [8, 'log']]);
  assert.strictEqual(matchGrid(top, r), true, '正摆命中(煤炭)');
  /* 木炭替煤炭(⭐验收: 木炭替煤炭均命中——烧原木得炭, 新手没挖矿也能点火) */
  assert.strictEqual(matchGrid(cellsWith([[0, 'stick'], [1, 'charcoal'], [2, 'stick'],
    [4, 'stick'], [6, 'log'], [7, 'log'], [8, 'log']]), r), true, '木炭替煤炭命中');
  /* 镜像: 图案三行各自左右对称(棍..棍/中棍/三原木), 镜像摆放=正形同构
     (滑翔翼先例口径: 对称图案镜像重试不误伤) */
  assert.strictEqual(matchGrid(cellsWith([[2, 'stick'], [1, 'coal'], [0, 'stick'],
    [4, 'stick'], [8, 'log'], [7, 'log'], [6, 'log']]), r), true, '镜像摆放命中(对称图案)');
  /* 倒摆(垂直翻转: 三原木行到顶): 图案不同构且镜像重试不救行序 → 不中 */
  assert.strictEqual(matchGrid(cellsWith([[0, 'log'], [1, 'log'], [2, 'log'],
    [4, 'stick'], [6, 'stick'], [7, 'coal'], [8, 'stick']]), r), false, '倒摆不中(垂直翻转)');
  /* 错料: 煤位换棍 → 不中(材料多重集不匹配) */
  assert.strictEqual(matchGrid(cellsWith([[0, 'stick'], [1, 'stick'], [2, 'stick'],
    [4, 'stick'], [6, 'log'], [7, 'log'], [8, 'log']]), r), false, '煤位≠棍');
  /* 图案外多余物 → 不中 */
  assert.strictEqual(matchGrid(cellsWith([[0, 'stick'], [1, 'coal'], [2, 'stick'],
    [4, 'stick'], [6, 'log'], [7, 'log'], [8, 'log'], [5, 'stone']]), r), false, '图案外多余物不中');
  /* 2×2 随身格摆不出(验收第 1 条: 随身 2×2 摆不出; 4 格数组按 2×2 判, 宽 3 放不下) */
  const four = cellsWith([[0, 'stick'], [1, 'coal'], [2, 'stick'], [4, 'stick']]);
  assert.strictEqual(matchGrid(four, r), false, '2×2 摆不出(spec §3.2 判据)');
});

test('篝火合成执行: canCraft 站点门禁+缺料清单 · gridCraft 端到端产 campfire×2 · 材料扣减正确(棍 3/原木 3/煤 1)', () => {
  const h = loadCraft();
  const {RECIPES, canCraft, gridCraft, fillGrid} = h;
  const r = RECIPES.find((x) => x.id === 'campfire');
  assert.ok(r, 'campfire 配方应存在');
  /* 材料齐但没走近工作台: station 门禁(table 级) */
  const mats = invWith(h, [['stick', 3], ['coal', 1], ['log', 3]]);
  let res = canCraft(mats, r, false);
  assert.strictEqual(res.ok, false);
  assert.deepStrictEqual(normMissing(res.missing), [{station: 'table'}], '站点门禁生效');
  /* 空背包+台可用: 缺料三条齐报(候选条目=any 形态, 火把先例同款) */
  res = canCraft(h.mkInventory(), r, true);
  assert.strictEqual(res.ok, false);
  assert.deepStrictEqual(normMissing(res.missing),
      [{id: 'stick', need: 3, have: 0}, {any: ['coal', 'charcoal'], need: 1},
        {id: 'log', need: 3, have: 0}], '缺料清单逐条报(候选合并一条)');
  /* 端到端: 台级摆入 → campfire×2 入包 */
  const inv = invWith(h, [['stick', 3], ['coal', 1], ['log', 3]]);
  const cells = cellsWith([[0, 'stick'], [1, 'coal'], [2, 'stick'],
    [4, 'stick'], [6, 'log'], [7, 'log'], [8, 'log']]);
  const out = gridCraft(cells, inv, true);
  assert.strictEqual(out.ok, true, 'gridCraft ok');
  assert.deepStrictEqual({...out.out}, {item: 'campfire', n: 2}, '产物 campfire×2');
  const made = inv.slots.find((s) => s && s.id === 'campfire');
  assert.ok(made, 'campfire 入包');
  assert.strictEqual(made.n, 2, '一炉两件(可堆叠消耗品)');
  assert.strictEqual(made.dur, undefined, '产物无 dur(燃烧账在方块侧)');
  /* 一键备料端到端(fillGrid 路径, 滑翔翼同款): 候选格备煤, 合成 ok */
  const inv2 = invWith(h, [['stick', 3], ['coal', 1], ['log', 3]]);
  const cells2 = new Array(9).fill(null);
  const f = fillGrid(inv2, r, cells2);
  assert.deepStrictEqual([...f.missing], [], '一键备料无缺料');
  assert.strictEqual(gridCraft(cells2, inv2, true).ok, true, '备料后合成 ok');
  /* 材料扣减正确(验收第 1 条, 断言挂 fillGrid 管线段=滑翔翼先例 1050 口径):
     fillGrid 备料即从背包扣包 → gridCraft 消耗格内料(格账), 合成后材料三键扣尽 */
  assert.strictEqual(h.count(inv2, 'stick'), 0, '棍 3/3 扣尽');
  assert.strictEqual(h.count(inv2, 'log'), 0, '原木 3/3 扣尽');
  assert.strictEqual(h.count(inv2, 'coal'), 0, '煤 1/1 扣尽');
});

test('篝火配方公开在册: KIT_HIDDEN_RECIPES(mode-kit)不含 campfire(配方卡常显, 源码扫描=滑翔翼 T-G01 R1 先例)', () => {
  const mkSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'mode-kit.js'), 'utf8');
  const m = mkSrc.match(/const KIT_HIDDEN_RECIPES = (\[[^\]]*\]);/);
  assert.ok(m, 'KIT_HIDDEN_RECIPES 字面量可解析(源码扫描前提)');
  const hidden = JSON.parse(m[1].replace(/'/g, '"'));
  assert.strictEqual(hidden.includes('campfire'), false, '公开配方不进隐藏表(spec §3.2: 任务/合成双来路零隐藏)');
});

/* ============ 格内细件配方(T-W6b · U1 定稿 §7.5): 三族五条 ============ */

/* 三族配方合同(§7.5 图案, '#'=母方块 '='=木棍): 半砖一横排→6 · 楼梯 L 形
   (左高原图案)→4 · 栅栏 #=# 两行→3; 全部 3 列 ⇒ station 'table'(合成台)。
   材料=母方块(木板/圆石)与木棍, 产量 6/4/3 在合成卡上读得出(DB-I10)。 */
const DB_RECIPES = {
  slab_planks: {out: 6, rows: [['planks', 'planks', 'planks']]},
  slab_cobble: {out: 6, rows: [['cobble', 'cobble', 'cobble']]},
  stairs_planks: {out: 4, rows: [
    ['planks', null, null], ['planks', 'planks', null], ['planks', 'planks', 'planks']]},
  stairs_cobble: {out: 4, rows: [
    ['cobble', null, null], ['cobble', 'cobble', null], ['cobble', 'cobble', 'cobble']]},
  fence_planks: {out: 3, rows: [
    ['planks', 'stick', 'planks'], ['planks', 'stick', 'planks']]},
};
const findDbRecipe = (h, id) => h.RECIPES.find((r) => r.id === id);

test('细件配方注册(T-W6b): 三族五条在表, station=合成台, 产量 6/6/4/4/3(DB-I10)', () => {
  const h = loadCraft();
  for (const [id, spec] of Object.entries(DB_RECIPES)) {
    const r = findDbRecipe(h, id);
    assert.ok(r, 'RECIPES 应有 ' + id + '(三族: 半砖/楼梯/栅栏, T-W6b)');
    assert.strictEqual(r.station, 'table', id + ' 需 3 列 ⇒ 合成台(§7.5)');
    assert.strictEqual(r.out.item, id, id + ' 产物=自身物品');
    assert.strictEqual(r.out.n, spec.out, id + ' 产量 ' + spec.out + '(§7.5/DB-I10 卡面读得出)');
  }
});

test('细件配方图案(T-W6b): shape=§7.5 图案逐格; shapeCost 派生计费 3/6/4+2(读得出投入)', () => {
  const h = loadCraft();
  for (const [id, spec] of Object.entries(DB_RECIPES)) {
    const r = findDbRecipe(h, id);
    assert.ok(r, '前置: ' + id + ' 在表');
    const shape = JSON.parse(JSON.stringify(r.shape)); /* vm 域数据摊平: 宿主侧 JSON 往返(§7.1 铁律 1/4) */
    assert.deepStrictEqual(shape, {rows: spec.rows}, id + ' 图案逐格=§7.5');
  }
  const cost = (id) => h.shapeCost(findDbRecipe(h, id));
  assert.strictEqual(cost('slab_planks').planks, 3, '木板半砖=3 木板');
  assert.strictEqual(cost('slab_cobble').cobble, 3, '圆石半砖=3 圆石');
  assert.strictEqual(cost('stairs_planks').planks, 6, '木板楼梯=6 木板');
  assert.strictEqual(cost('stairs_cobble').cobble, 6, '圆石楼梯=6 圆石');
  assert.strictEqual(cost('fence_planks').planks, 4, '栅栏=4 木板');
  assert.strictEqual(cost('fence_planks').stick, 2, '栅栏=2 木棍');
});

test('细件摆放识别(T-W6b DB-I10): 台级 3×3 平移可辨; 楼梯左右两摆法都认(镜像)', () => {
  const h = loadCraft();
  const cells = (entries) => {
    const c = new Array(9).fill(null);
    for (const [i, id, n] of entries) c[i] = {id, n: n || 1};
    return c;
  };
  /* 半砖一横排: 平移到底行(下标 6..8)仍认(裁剪外圈=平移语义, 面包 Wiki 平移例同款) */
  assert.ok(h.matchGrid(cells([[6, 'planks'], [7, 'planks'], [8, 'planks']]),
      findDbRecipe(h, 'slab_planks')), '底行横排木板 → 木板半砖配方');
  /* 楼梯左高(§7.5 原图案顶格摆)与右高(逐行逆序=水平镜像, 斧/弓/剪刀同款机制)都认 */
  assert.ok(h.matchGrid(cells([
        [0, 'planks'], [3, 'planks'], [4, 'planks'], [6, 'planks'], [7, 'planks'], [8, 'planks']]),
      findDbRecipe(h, 'stairs_planks')), '左高 L 形 → 木板楼梯配方');
  assert.ok(h.matchGrid(cells([
        [2, 'cobble'], [4, 'cobble'], [5, 'cobble'], [6, 'cobble'], [7, 'cobble'], [8, 'cobble']]),
      findDbRecipe(h, 'stairs_cobble')), '右高 L 形(镜像) → 圆石楼梯配方也认(DB-I10 两摆法)');
  /* 栅栏 #=# 两行: 顶两行摆(平移到底两行同形) */
  assert.ok(h.matchGrid(cells([
        [0, 'planks'], [1, 'stick'], [2, 'planks'], [3, 'planks'], [4, 'stick'], [5, 'planks']]),
      findDbRecipe(h, 'fence_planks')), '#=# ×2 两行 → 栅栏配方');
  /* 负例: 楼梯角格错摆木棍不认(包围盒对不上, 防乱匹配) */
  assert.ok(!h.matchGrid(cells([
        [0, 'stick'], [3, 'planks'], [4, 'planks'], [6, 'planks'], [7, 'planks'], [8, 'planks']]),
      findDbRecipe(h, 'stairs_planks')), '角格错摆木棍 → 楼梯配方不认');
  /* 负例: 半砖两行木板不认(产量合同防多摆) */
  assert.ok(!h.matchGrid(cells([
        [0, 'planks'], [1, 'planks'], [2, 'planks'], [3, 'planks'], [4, 'planks'], [5, 'planks']]),
      findDbRecipe(h, 'slab_planks')), '两行木板 ≠ 半砖配方(图案外多余物品)');
});

test('细件合成执行(T-W6b DB-I10): gridCraft 台级全链出栈 6/4/3, 材料每格扣 1 入包可见', () => {
  const h = loadCraft();
  /* 半砖: 三木板横排 → 6 木板半砖; 占用格扣空, 产栈入包 */
  const invSlab = h.mkInventory();
  h.add(invSlab, 'planks', 9);
  const cellsSlab = new Array(9).fill(null);
  cellsSlab[0] = {id: 'planks', n: 2};
  cellsSlab[1] = {id: 'planks', n: 2};
  cellsSlab[2] = {id: 'planks', n: 2};
  const resSlab = h.gridCraft(cellsSlab, invSlab, true);
  assert.ok(resSlab.ok, '三木板横排合成成功');
  assert.strictEqual(resSlab.out.item, 'slab_planks');
  assert.strictEqual(resSlab.out.n, 6, '半砖产量 6(§7.5)');
  assert.strictEqual(h.count(invSlab, 'slab_planks'), 6, '产栈入包 6');
  assert.strictEqual(cellsSlab[0], null, '占用格扣空(每格扣 1, 2-1-1 归零)');
  /* 楼梯(镜像摆): 右高 L 圆石 → 4 圆石楼梯 */
  const invStairs = h.mkInventory();
  h.add(invStairs, 'cobble', 9);
  const cellsStairs = new Array(9).fill(null);
  for (const i of [2, 4, 5, 6, 7, 8]) cellsStairs[i] = {id: 'cobble', n: 1};
  const resStairs = h.gridCraft(cellsStairs, invStairs, true);
  assert.ok(resStairs.ok, '右高 L 圆石合成成功(镜像摆认)');
  assert.strictEqual(resStairs.out.item, 'stairs_cobble');
  assert.strictEqual(resStairs.out.n, 4, '楼梯产量 4(§7.5)');
  assert.strictEqual(h.count(invStairs, 'stairs_cobble'), 4, '产栈入包 4');
  /* 栅栏: #=# 两行 → 3 木板栅栏 */
  const invFence = h.mkInventory();
  h.add(invFence, 'planks', 9);
  h.add(invFence, 'stick', 4);
  const cellsFence = new Array(9).fill(null);
  cellsFence[0] = {id: 'planks', n: 1};
  cellsFence[1] = {id: 'stick', n: 1};
  cellsFence[2] = {id: 'planks', n: 1};
  cellsFence[3] = {id: 'planks', n: 1};
  cellsFence[4] = {id: 'stick', n: 1};
  cellsFence[5] = {id: 'planks', n: 1};
  const resFence = h.gridCraft(cellsFence, invFence, true);
  assert.ok(resFence.ok, '#=# 两行合成成功');
  assert.strictEqual(resFence.out.item, 'fence_planks');
  assert.strictEqual(resFence.out.n, 3, '栅栏产量 3(§7.5)');
  assert.strictEqual(h.count(invFence, 'fence_planks'), 3, '产栈入包 3');
  /* 站点门禁: 随身 2×2 摆不出(3 列图案), 台级 stationOk=false 拒合成 */
  const invGate = h.mkInventory();
  h.add(invGate, 'planks', 3);
  const resGate = h.gridCraft(
      [{id: 'planks', n: 1}, {id: 'planks', n: 1}, {id: 'planks', n: 1},
        null, null, null, null, null, null], invGate, false);
  assert.strictEqual(resGate.ok, false, '未靠合成台不产(站点门禁)');
});
