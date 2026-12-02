'use strict';
/* ============================================================
   路网与引导物建场件 (AdventurePaths, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   ------------------------------------------------------------
   T-FOR-09 建骨架(恒等空壳), T-FOR-15 实体化(impl-plan §B.3): 本文件是
   paths-core 的模块契约面——接口在册、五建场件形状(灯柱/家向石/路标石/
   冷篝火/起飞坪, 地表随写 terrain-following)、通廊判据 advPathCorridorAt
   (R-G11: path band0/band1 · ring ±2 · landing 落点走廊)、让树表
   ADV_TREE_YIELDS(13 稿面 + 4 探针增补, 内容坐标书写 + advShiftAll 派生)、
   盐纪律(零 Math.random; 盐若用必 91xx 且不与 9101 撞、一盐一用途)。
   建场面集成(路床逐格/引导物落位/E-6/E-1/建场四件)在
   test/adventure-paths-build.test.js(装真引擎件)。
   红方裁决留痕: T-FOR-09 的「恒等空壳裸调用零返回」契约随实体化退役
   ——实体 advBuildPaths 消费建场期全局(setBlockRaw 等), 裸 require 不再
   裸调用; 本文件只测纯面与形状, 建场端到端归 build 测试。
   mini-vm 装具: 本文件自建最小 context(只桩 paths-core 消费的全局名),
   不经 test/helpers/sized-world.js(那要装真引擎件, 归 build 测试)。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'js/adventure-paths-core.js'), 'utf8');

/* ---------- 模块在册(红基线首断言沿用 T-FOR-09 形态) ---------- */
let P = null;
let loadErr = null;
try {
  P = require('../js/adventure-paths-core.js');
} catch (e) {
  loadErr = e;
}

test('模块在册: js/adventure-paths-core.js 可装载', () => {
  assert.ok(P, 'js/adventure-paths-core.js 缺席: ' + (loadErr && loadErr.message));
});

test('实体化接口面在册: 建场总入口 + 通廊判据 + 五建场件 + 让树表 + 落点安全区 + 路床格判定(T-FOR-15)', () => {
  assert.ok(P, '模块缺席, 本测依赖它在册');
  for (const k of ['advBuildPaths', 'advPathCorridorAt', 'advLandingZoneAt', 'advLampPost',
    'advHomeWayStone', 'advSignStone', 'advColdFire', 'advTakeoffPad',
    'advPathsRoadCells', 'advPathsRoadCellAt', 'advPathsRoadInCrown']) {
    assert.strictEqual(typeof P[k], 'function', k + ' 须为函数(impl-plan §A.3 paths-core 行)');
  }
  assert.ok(Array.isArray(P.ADV_TREE_YIELDS) && P.ADV_TREE_YIELDS.length === 17,
      'ADV_TREE_YIELDS 须为 17 行让树表(K 稿 G.5 十三 + E-6 探针增补四), 实到 ' +
      (P.ADV_TREE_YIELDS && P.ADV_TREE_YIELDS.length));
});

test('加载零副作用: 裸 require 即导出面完整, 装载期不建场不读引擎件', () => {
  assert.ok(P, '模块缺席');
  /* 裸 require(本文件没装任何引擎件): 装载若读了 setBlockRaw/ADV_GROUND 等
     建场全局会当场 ReferenceError——「顶层只声明」纪律直证(T-FOR-09 形态) */
  assert.ok(P.advBuildPaths && P.advPathCorridorAt, '导出面在册');
});

/* ---------- mini-vm 装具(只桩 paths-core 消费的全局名) ---------- */
function mkMini(extra) {
  const ctx = vm.createContext(Object.assign({
    WORLD_W: 160, WORLD_D: 160, WORLD_H: 48,
    ADV_GROUND: 24,
    advHeightAt: (x, z) => ((x + z) % 3) - 1, /* 变高桩: 证明件随地表写 */
    ADV_O: {x: 160, z: 160}, /* 480 档内容偏移(通廊判据世界坐标入参换内容) */
    ADV_HUT: {x1: 218, x2: 224, z1: 238, z2: 244}, /* 家锚派生用(源码现值) */
    ADV_EDGE_GEOM: {homeGates: {
      north: {px: 218, pz: 23}, south: {px: 214, pz: 416},
      west: {px: 31, pz: 232.5}, east: {px: 476.5, pz: 232.5},
    }}, /* 480 档门锚现值(落点安全区自派几何的消费锚; 不依赖 difficulty-core
      ——sized-world 装具不装它, 自派是装具域可活的唯一形) */
    advShiftAll: (list, xs, zs) => list.map((r) => {
      const o = Object.assign({}, r);
      for (const f of xs) o[f] = r[f] + 160;
      for (const f of zs) o[f] = r[f] + 160;
      return o;
    }),
  }, extra));
  vm.runInContext(SRC, ctx, {filename: 'js/adventure-paths-core.js'});
  return ctx;
}

/* 记账 setBlockRaw 桩(世界坐标直记) */
function mkRec() {
  const cells = new Map();
  return {cells, fn: (x, y, z, id) => cells.set(x + ',' + y + ',' + z, id)};
}

test('advLampPost: 2 高圆石柱随地表写, 顶上空着(§0.4 #4)', () => {
  const c = mkMini(); const rec = mkRec();
  c.setBlockRaw = rec.fn;
  vm.runInContext('advLampPost(10, 20)', c);
  const s = 24 + ((10 + 20) % 3) - 1; /* 桩高度场: (x+z)%3-1 */
  assert.strictEqual(rec.cells.get('10,' + (s + 1) + ',20'), 4, '柱脚圆石@s+1');
  assert.strictEqual(rec.cells.get('10,' + (s + 2) + ',20'), 4, '柱身圆石@s+2');
  assert.strictEqual(rec.cells.size, 2, '只写 2 格(顶上空着=不写火把), 实写 ' + rec.cells.size);
});

test('advHomeWayStone: 嵌平 V 五块圆石, 尖头指向家(§0.4 #3)', () => {
  const c = mkMini(); const rec = mkRec();
  c.setBlockRaw = rec.fn;
  /* 显式方向: 尖指西 => 两臂向东张开 (+1,±1)/(+2,±2); 臂格 y 随各格自身
     地表(「嵌平件随地表写」逐格适用——红方裁决修测 2026-12-01, 原锚高平推
     与落点安全区逐格扫描在同格上互撞) */
  vm.runInContext('advHomeWayStone(30, 40, "W")', c);
  const h = (x, z) => 24 + ((x + z) % 3) - 1;
  const want = [['30', h(30, 40) + 1, '40'], ['31', h(31, 39) + 1, '39'], ['32', h(32, 38) + 1, '38'],
    ['31', h(31, 41) + 1, '41'], ['32', h(32, 42) + 1, '42']];
  for (const [x, y, z] of want) {
    assert.strictEqual(rec.cells.get(x + ',' + y + ',' + z), 4, 'V 臂/尖 (' + x + ',' + y + ',' + z + ') 圆石');
  }
  assert.strictEqual(rec.cells.size, 5, '恰 5 块(尖 1 + 两臂各 2), 实写 ' + rec.cells.size);
  /* 派生方向: 家锚 ADV_HUT 心 (221,241), I-1 (196,228) → 东向占优(稿面「尖指东」) */
  const rec2 = mkRec(); c.setBlockRaw = rec2.fn;
  vm.runInContext('advHomeWayStone(196, 228)', c);
  const got = [...rec2.cells.keys()].map((k) => k.split(',').map(Number));
  const apex = got.find(([x, , z]) => x === 196 && z === 228);
  assert.ok(apex, '派生方向模式下尖格在锚位');
  const arms = got.filter(([x]) => x < 196);
  assert.strictEqual(arms.length, 4, '尖指东 => 四臂全在西侧(x<196), 实 ' + arms.length);
});

test('advSignStone: 叠垛随地表写, 顶块主题(K 稿 G.2 主题表)', () => {
  const c = mkMini(); const rec = mkRec();
  c.setBlockRaw = rec.fn;
  vm.runInContext('advSignStone(50, 60, 9, 2)', c); /* 2 格: 圆石 + 顶红砖 */
  let s = 24 + ((50 + 60) % 3) - 1;
  assert.strictEqual(rec.cells.get('50,' + (s + 1) + ',60'), 4, '垛脚圆石');
  assert.strictEqual(rec.cells.get('50,' + (s + 2) + ',60'), 9, '顶块红砖 9');
  assert.strictEqual(rec.cells.size, 2, '2 格件恰写 2 格');
  vm.runInContext('advSignStone(52, 60, 36, 3)', c); /* 3 格: 两圆石 + 顶煤矿 */
  s = 24 + ((52 + 60) % 3) - 1;
  assert.strictEqual(rec.cells.get('52,' + (s + 1) + ',60'), 4, '3 格件垛脚');
  assert.strictEqual(rec.cells.get('52,' + (s + 2) + ',60'), 4, '3 格件垛身');
  assert.strictEqual(rec.cells.get('52,' + (s + 3) + ',60'), 36, '3 格件顶块煤矿 36');
  assert.strictEqual(rec.cells.size, 5, '两次合计 5 格');
});

test('advColdFire: 熄灭态篝火单格(B_CAMPFIRE_OUT=82)', () => {
  const c = mkMini(); const rec = mkRec();
  c.setBlockRaw = rec.fn;
  vm.runInContext('advColdFire(70, 80)', c);
  const s = 24 + ((70 + 80) % 3) - 1;
  assert.strictEqual(rec.cells.get('70,' + (s + 1) + ',80'), 82, '冷篝火 82@s+1');
  assert.strictEqual(rec.cells.size, 1, '单格件');
});

test('advTakeoffPad: 3x3 圆石圈中空一格(§0.4 #8)', () => {
  const c = mkMini(); const rec = mkRec();
  c.setBlockRaw = rec.fn;
  vm.runInContext('advTakeoffPad(90, 100)', c);
  const s = 24 + ((90 + 100) % 3) - 1;
  assert.strictEqual(rec.cells.size, 8, '环 8 格(心空), 实写 ' + rec.cells.size);
  assert.strictEqual(rec.cells.get('90,' + (s + 1) + ',100'), undefined, '中心格不写(放篝火位)');
  for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
    assert.strictEqual(rec.cells.get((90 + dx) + ',' + (s + 1) + ',' + (100 + dz)), 4,
        '环格 (' + (90 + dx) + ',' + (100 + dz) + ') 圆石');
  }
});

/* ---------- advPathCorridorAt: R-G11 通廊判据 ---------- */
/* 口径: 世界坐标入参; 距离 = 到轴格的整格距; 四径 band0=±3 / band1=4..8;
   外环 ±2 无 band1; 落点走廊 landing(优先级最高, 无家具豁免)。
   轴范围 = 主稿 §3.8.1 四径表全长 + 外环 K 段(J5→J6 线段)。 */
test('advPathCorridorAt: 四径 band0/band1 边界(§3.8.3 整格距口径)', () => {
  const c = mkMini();
  /* 跨 vm 域产物 JSON 往返(conventions §7.1-1: 跨域对象 prototype 异 realm,
     deepStrictEqual 对宿主字面量必败——红方裁决修测 2026-12-01) */
  const at = (x, z) => JSON.parse(JSON.stringify(
      vm.runInContext('advPathCorridorAt(' + x + ',' + z + ')', c)));
  /* 东径轴 z∈{234,235}, x∈[253,477] */
  assert.deepStrictEqual(at(300, 234), {kind: 'path', band: 0}, '轴上 band0');
  assert.deepStrictEqual(at(300, 231), {kind: 'path', band: 0}, '距 3 band0');
  assert.deepStrictEqual(at(300, 230), {kind: 'path', band: 1}, '距 4 band1');
  assert.deepStrictEqual(at(300, 243), {kind: 'path', band: 1}, '距 8 band1');
  assert.strictEqual(at(300, 244), null, '距 9 出通廊');
  assert.strictEqual(at(300, 225), null, '距 9 出通廊(北侧)');
  assert.strictEqual(at(250, 234), null, '轴 x 范围外(253 起)');
  /* 北径轴 x∈{218,219}, z∈[26,236] */
  assert.deepStrictEqual(at(218, 180), {kind: 'path', band: 0}, '北径轴上');
  assert.deepStrictEqual(at(215, 180), {kind: 'path', band: 0}, '北径距 3');
  assert.deepStrictEqual(at(214, 180), {kind: 'path', band: 1}, '北径距 4');
  assert.deepStrictEqual(at(210, 180), {kind: 'path', band: 1}, '北径距 8');
  assert.strictEqual(at(209, 180), null, '北径距 9 出');
  assert.strictEqual(at(218, 240), null, '北径 z 范围外(236 止)');
  /* 西径轴 z∈{232,233}, x∈[33,199] */
  assert.deepStrictEqual(at(100, 232), {kind: 'path', band: 0}, '西径轴上');
  assert.strictEqual(at(100, 223), null, '西径距 9 出');
  assert.strictEqual(at(30, 232), null, '西径 x 范围外(199 止于 K/N 交界西段)');
  /* 南径三段: 既有 [220,221]x[249,270] + 续 [221,222]x[271,300] + 西折 [216,217]x[310,320] */
  assert.deepStrictEqual(at(221, 260), {kind: 'path', band: 0}, '南径既有段(并入段也算廊)');
  assert.deepStrictEqual(at(219, 285), {kind: 'path', band: 0}, '南径续段距 2');
  assert.deepStrictEqual(at(216, 315), {kind: 'path', band: 0}, '南径西折段轴上');
  assert.strictEqual(at(216, 305), null, '断点行(gap)不属廊(逐段矩形口径)');
});

test('advPathCorridorAt: 外环 K 段 ±2(J5 306,152 到 J6 320,184 线段, 无 band1)', () => {
  const c = mkMini();
  const at = (x, z) => JSON.parse(JSON.stringify(
      vm.runInContext('advPathCorridorAt(' + x + ',' + z + ')', c)));
  assert.deepStrictEqual(at(313, 168), {kind: 'ring', band: 0}, '线中点轴上');
  assert.deepStrictEqual(at(311, 168), {kind: 'ring', band: 0}, '距 2');
  assert.strictEqual(at(310, 168), null, '距 3 出(外环无 band1)');
  assert.strictEqual(at(303, 140), null, '线段外(北端 J5 之前)');
  assert.strictEqual(at(318, 190), null, '线段外(南端 J6 之后)');
  assert.deepStrictEqual(at(309, 162), {kind: 'ring', band: 0}, '让树 #11 位在廊内(K 稿 G.5)');
});

test('advPathCorridorAt/advLandingZoneAt: 落点安全区自派几何(三门 9 圆+走廊矩形, 南矩形 S 稿自带)', () => {
  const c = mkMini();
  const at = (x, z) => JSON.parse(JSON.stringify(
      vm.runInContext('advPathCorridorAt(' + x + ',' + z + ')', c)));
  const zone = (x, z) => vm.runInContext('advLandingZoneAt(' + x + ',' + z + ')', c);
  assert.strictEqual(zone(218, 30), true, '北门圈内(自派 r9 圆, 门 (218,23))');
  assert.strictEqual(zone(214, 30), true, '北走廊矩形 [px-4,px+4]x[pz+2,pz+17]');
  assert.strictEqual(zone(218, 44), false, '北走廊纵深外(17 止)');
  assert.strictEqual(zone(216, 440), true, '南走廊矩形(S 稿 G.4 世界 x∈[210,218] z∈[432,447])');
  assert.strictEqual(zone(216, 425), false, '南走廊外');
  assert.strictEqual(zone(150, 150), false, '旷野非安全区');
  assert.deepStrictEqual(at(218, 30), {kind: 'landing'}, '北门圈内=landing(压过 path)');
  assert.deepStrictEqual(at(216, 440), {kind: 'landing'}, '南走廊=landing');
  assert.strictEqual(at(150, 150), null, '旷野 null');
});

test('advLandingZoneAt: 裸装具退化——ADV_EDGE_GEOM 缺席不炸, 南矩形仍在(维度门红线)', () => {
  const c = mkMini({ADV_EDGE_GEOM: undefined});
  const zone = (x, z) => vm.runInContext('advLandingZoneAt(' + x + ',' + z + ')', c);
  const at = (x, z) => JSON.parse(JSON.stringify(
      vm.runInContext('advPathCorridorAt(' + x + ',' + z + ')', c)));
  assert.strictEqual(zone(216, 440), true, '南矩形只吃 ADV_O, 门锚缺席照常');
  assert.strictEqual(zone(218, 30), false,
      '门锚判据随 ADV_EDGE_GEOM 缺席退化: 北圈不误报(typeof 守卫, 不抛错)');
  assert.deepStrictEqual(at(216, 440), {kind: 'landing'}, '通廊判据南矩形照常');
  assert.deepStrictEqual(at(218, 180), {kind: 'path', band: 0}, '四径判据不依赖门锚, 照常');
});

/* ---------- 让树表: K 稿 G.5 十三处 + E-6 探针增补四处 ---------- */
test('ADV_TREE_YIELDS: 16 行内容坐标逐值钉死 + why 在册', () => {
  const rows = P.ADV_TREE_YIELDS;
  /* 内容坐标书写(= 480 世界 − 160), 与 junction-registry 同口径 */
  const WANT = [
    [53, 20, 'K稿#1 北径通廊4~8'], [73, 15, 'K稿#2 W环8通廊'],
    [147, 81, 'K稿#3 E-6 东径通廊外带'], [152, 79, 'K稿#4 E-6 东径通廊外带'],
    [13, 77, 'K稿#5 西径南下段'], [26, 90, 'K稿#6 西径 z254~255 段'],
    [20, 75, 'K稿#7 黑巢前庭中环'], [142, 58, 'K稿#8 K21 院禁树圈'],
    [136, 52, 'K稿#9 K21 院禁树圈'], [99, 139, 'K稿#10 南池支径'],
    [149, 2, 'K稿#11 外环K段两侧2'], [53, 146, 'K稿#12 南径通廊'],
    [151, 125, 'K稿#13 K19 丘足印'],
    [160, 69, 'E6增补 (320,229) 轴线通廊'], [188, 76, 'E6增补 (348,236) 轴线通廊'],
    [189, 68, 'E6增补 (349,228) 轴线通廊'], [268, 72, 'E6增补 (428,232) 轴线通廊'],
  ];
  assert.strictEqual(rows.length, WANT.length, '17 行(红方裁决 2026-12-01: 13+4=17, 首版 16 为算术笔误)');
  for (const [x, z] of WANT) {
    const hit = rows.find((r) => r.x === x && r.z === z);
    assert.ok(hit, '让树位 (' + x + ',' + z + ') 在表');
    assert.ok(hit.why && typeof hit.why === 'string', '(' + x + ',' + z + ') 带 why');
  }
  /* 让树不触碰 town v2 件: 全表世界 x < 448(E-6 硬约束) */
  for (const r of rows) assert.ok(r.x + 160 < 448, '(' + r.x + ',' + r.z + ') 世界 x=' + (r.x + 160) + ' < 448');
});

test('ADV_TREE_YIELDS: 世界坐标派生 = 内容 + o(480 档对表; junction-registry 同缝)', () => {
  /* mini-vm 的 advShiftAll 桩加 160: 导出面若是世界坐标表应逐行 +160 */
  const c = mkMini();
  /* 跨 vm 域产物 JSON 往返(conventions §7.1-1; 红方裁决修测 2026-12-01) */
  const jround = (v) => JSON.parse(JSON.stringify(v));
  const world = jround(vm.runInContext('ADV_TREE_YIELDS', c));
  assert.strictEqual(world.length, 17, '派生表 17 行');
  assert.strictEqual(world[0].x, P.ADV_TREE_YIELDS[0].x + 160, '首行 x 平移(+160)');
  assert.strictEqual(world[5].z, P.ADV_TREE_YIELDS[5].z + 160, '第 6 行 z 平移');
  /* 裸装载回落(无 advShiftAll): 恒等克隆 */
  const c2 = mkMini({advShiftAll: undefined});
  const bare = jround(vm.runInContext('ADV_TREE_YIELDS', c2));
  assert.deepStrictEqual(bare, jround(P.ADV_TREE_YIELDS), '裸装载恒等回落(junction 同款)');
});

/* ---------- T15 路床格判定(D3-impl-2 裁定①: 「路床永远无树」禁区链接线面) ---------- */
test('advPathsRoadCells / advPathsRoadCellAt / advPathsRoadInCrown: 与建场写者落床格同集 + 冠足印 5×5 缺角', () => {
  /* 写者门全开的生产档 mini-vm(记账 setBlockRaw): 先跑写者 advPathsRoads 取「实际落床格」 */
  const rec = mkRec();
  const c = mkMini({WORLD_W: 480, WORLD_D: 480, setBlockRaw: rec.fn, getBlock: () => 1, advInKRect: () => true,
    advLandingZoneAt: () => false, advOnlyProdTier: () => true});
  vm.runInContext('advPathsRoads()', c);
  const written = new Set();
  for (const k of rec.cells.keys()) {
    const [x, , z] = k.split(',');
    written.add(x + ',' + z);
  }
  const cells = JSON.parse(JSON.stringify(vm.runInContext('[...advPathsRoadCells()]', c)));
  const set = new Set(cells);
  assert.ok(cells.length > 1000, '路床格集非空(实 ' + cells.length + ')');
  /* 写者落床格 ⊆ 判定集(消费面按判定集禁树, 不得漏掉任何真床格) */
  const missing = [...written].filter((k) => !set.has(k));
  assert.strictEqual(missing.length, 0, '写者落床格须全在判定集内(缺 ' + missing.length + '): ' + missing.slice(0, 6).join(' '));
  /* 判定集内未落床的格只许是圆石直段奇格(间断铺「奇格零写」的草地棋盘格——正是漏项所在) */
  const roads = JSON.parse(JSON.stringify(vm.runInContext('ADV_ROADS', c)));
  const inCobbleRun = (x, z) => roads.some((r) => r.lang === 'cobble' &&
    r.runs.some(([x1, x2, z1, z2]) => x >= x1 + 160 && x <= x2 + 160 && z >= z1 + 160 && z <= z2 + 160));
  const extra = cells.filter((k) => !written.has(k)).filter((k) => {
    const [x, z] = k.split(',').map(Number);
    return !inCobbleRun(x, z);
  });
  assert.strictEqual(extra.length, 0, '判定集内非落床格只许是圆石直段奇格: ' + extra.slice(0, 6).join(' '));
  /* advPathsRoadCellAt 与集合同源 */
  assert.strictEqual(vm.runInContext('advPathsRoadCellAt(' + cells[0].replace(',', ',') + ')', c), true, '集内格为真');
  assert.strictEqual(vm.runInContext('advPathsRoadCellAt(-1,-1)', c), false, '集外格为假');
  /* 冠足印: 床格桩在 (300,300)——5×5 缺角内任一格为真, 四角与 3 格外为假(SceneKit.tree/pine rad2 层削角) */
  c.advPathsRoadCellAt = (x, z) => x === 300 && z === 300;
  const inCrown = (x, z) => vm.runInContext('advPathsRoadInCrown(' + x + ',' + z + ')', c);
  assert.strictEqual(inCrown(300, 300), true, '干立床格');
  assert.strictEqual(inCrown(302, 300), true, '东 2 格: 足印内');
  assert.strictEqual(inCrown(302, 301), true, '(2,1): 足印内(缺角只缺四角)');
  assert.strictEqual(inCrown(298, 302), false, '角 (2,2): rad2 层削角, 足印外');
  assert.strictEqual(inCrown(303, 300), false, '东 3 格: 足印外');
  assert.strictEqual(inCrown(301, 303), false, '(1,3): 足印外');
});

/* ---------- 盐纪律与确定性(主稿 §5.3 + 建场零 Math.random 红线) ---------- */
test('paths-core 源面: 零 Math.random; 盐若用必 91xx 且不撞 9101、一盐一用途', () => {
  assert.ok(!/Math\.random/.test(SRC), '建场零 Math.random(硬红线)');
  const salts = [...SRC.matchAll(/(?:SceneKit\.rand|advContentRand)\s*\([^)]*?,\s*(\d+)\s*\)/g)]
      .map((m) => +m[1]);
  for (const s of salts) {
    assert.ok(s >= 9100 && s <= 9199, '盐 ' + s + ' 须在 K 段 91xx(主稿 §5.3 分段)');
    assert.notStrictEqual(s, 9101, '盐 ' + s + ' 撞既有 9101(core/带内草丛老盐)');
  }
  const dup = salts.filter((s, i) => salts.indexOf(s) !== i);
  assert.strictEqual(dup.length, 0, '同一盐不跨用途(出现即重复)');
});
