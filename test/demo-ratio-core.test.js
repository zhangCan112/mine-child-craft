'use strict';
/* demo ① 覆盖层与坐标换算核心单测 (js/demo-ratio-core.js) — node --test (零依赖)
   运行: node --test test/demo-ratio-core.test.js
   票 T-W2a W2a-02(arch-tw2a-demo-ratio.md §2 / §4.3 / §12.1「覆盖层」「坐标」行)。
   本文件是 Q-A1 读法的成立条件载体(票面括注二): 「落在 js/config.js」读作
   「缩放作用于 PLAYER / CAM 表(单一权威), config.js 文件零改动」 — 读法成立的
   条件 = 逐字段守门测试在列, 测试缺则读法退回重裁。三条不变量(方案 §2.3):
   完备(keys(PLAYER) 恰等于 player ∪ unscaled; keys(CAM) 恰等于 cam — 主线将来
   给 PLAYER 加字段这条必红, 该做的是把新字段登记进 DEMO_CELL_UNIT, 不是改断言,
   trap #25)/ 纯(不改入参; k=1 逐字段 ===)/ 可逆(档三值 ÷ K 与基线逐字段 ===)。
   坐标换算锁: k=1 恒等; k=2 = O + (p−O)·K + T; fromWorld(toWorld(p,k),k) 逐分量
   ===; U9 式会出负坐标的角(home x=16)经平移后 ≥ 0(trap #1 回归); 平移六条件
   (相对几何不变 / 整数细格对齐 / 区块对齐 / 源文本守门 origin·shift 只住
   registry 与 core, 方案 §4.3)。
   加载器: vm 共享词法环境按依赖序装载 config.js → demo-ratio-registry.js →
   demo-ratio-core.js(§9.1 装载序); 数据 JSON 往返摊平, 函数直接桥接调用。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCore() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-ratio-registry.js', 'demo-ratio-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {
      PLAYER, CAM,
      unit: JSON.parse(JSON.stringify(DEMO_CELL_UNIT)),
      consts: JSON.parse(JSON.stringify(DEMO_RATIO_CONST)),
      overlay: demoRatioOverlay,
      core: DemoRatioCore,
    };
  `, ctx);
  return ctx.__v;
}

/* 桥接函数的返回产物是 vm 域对象 — 摊平进宿主域再断言(§7.1 铁律 #1) */
const flat = (o) => JSON.parse(JSON.stringify(o));

/* ---------- 分类表与完备不变量(Q-A1 读法的成立条件) ---------- */

test('DEMO_CELL_UNIT 完备: keys(PLAYER) 恰等于 player ∪ unscaled, keys(CAM) 恰等于 cam', () => {
  const v = loadCore();
  const {player, unscaled, cam} = v.unit;
  /* 分类表自身: 三张清单存在且无重复登记 */
  for (const [name, arr] of [['player', player], ['unscaled', unscaled], ['cam', cam]]) {
    assert.ok(Array.isArray(arr) && arr.length > 0, name + ' 分类清单非空');
    assert.strictEqual(new Set(arr).size, arr.length, name + ' 分类清单无重复字段');
  }
  /* 完备(不许删、不许放宽成「分类表是子集」的判断, 方案 §2.3): 双向恰等 */
  const playerKeys = Object.keys(v.PLAYER);
  const classified = [...player, ...unscaled];
  assert.strictEqual(classified.length, new Set(classified).size, 'player 与 unscaled 无交叠');
  assert.deepStrictEqual([...playerKeys].sort(), [...classified].sort(),
      'keys(PLAYER) 恰等于 player ∪ unscaled(14 数值字段 + 2 不带单位字段); ' +
      'PLAYER 新增字段时此断言必红 — 把新字段登记进 DEMO_CELL_UNIT, 不是改断言(trap #25)');
  assert.deepStrictEqual(Object.keys(v.CAM).sort(), [...cam].sort(),
      'keys(CAM) 恰等于 cam 六字段');
  /* 数值字段类别数(方案 §2.3 形状): player 14 + unscaled 2 + cam 6 */
  assert.strictEqual(player.length, 14, 'player 分类恰 14 个数值字段(同乘 K)');
  assert.strictEqual(unscaled.length, 2, 'unscaled 恰 heldItem/autoJump 两个字段');
  assert.strictEqual(cam.length, 6, 'cam 分类恰 6 个长度字段');
});

/* ---------- demoRatioOverlay: 纯 / k=1 恒等 / 可逆 / 档三派生值锚 ---------- */

test('demoRatioOverlay 纯: 不改入参; k=1 时返回与入参逐字段相等的新表', () => {
  const v = loadCore();
  const p0 = JSON.parse(JSON.stringify(v.PLAYER));
  const c0 = JSON.parse(JSON.stringify(v.CAM));
  const one = flat(v.overlay(v.PLAYER, v.CAM, 1));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(v.PLAYER)), p0, '基线 PLAYER 未被改(纯)');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(v.CAM)), c0, '基线 CAM 未被改(纯)');
  /* k=1 恒等的遍历面 = 分类表的缩放字段(14 player + 6 cam) — unscaled 两键
     不在产物里(装配只把缩放产物 Object.assign 回写, unscaled 不动) */
  for (const f of v.unit.player) {
    assert.strictEqual(one.player[f], v.PLAYER[f], 'k=1 时 player.' + f + ' 逐字段相等');
  }
  for (const f of v.unit.cam) {
    assert.strictEqual(one.cam[f], v.CAM[f], 'k=1 时 cam.' + f + ' 逐字段相等');
  }
  /* unscaled 字段不出现在 overlay 产物里(装配用 Object.assign 回写, unscaled 不动) */
  assert.strictEqual('heldItem' in one.player, false, 'heldItem 不进缩放产物');
  assert.strictEqual('autoJump' in one.player, false, 'autoJump 不进缩放产物');
  assert.notStrictEqual(v.overlay(v.PLAYER, v.CAM, 1).player, v.PLAYER,
      '返回新表, 不是基线表引用(纯函数不改入参的形状前提)');
});

test('demoRatioOverlay 可逆: k=2 时每字段 ×2 且 ÷2 与基线逐字段相等(乘除都精确)', () => {
  const v = loadCore();
  const two = flat(v.overlay(v.PLAYER, v.CAM, 2));
  const {player} = v.unit;
  for (const f of player) {
    assert.strictEqual(two.player[f], v.PLAYER[f] * 2, '档三 player.' + f + ' = 基线 ×K');
    assert.strictEqual(two.player[f] / 2, v.PLAYER[f], '档三 player.' + f + ' ÷K 可逆');
  }
  for (const f of v.unit.cam) {
    assert.strictEqual(two.cam[f], v.CAM[f] * 2, '档三 cam.' + f + ' = 基线 ×K');
    assert.strictEqual(two.cam[f] / 2, v.CAM[f], '档三 cam.' + f + ' ÷K 可逆');
  }
});

test('档三派生值锚: hx 0.6 / height 3.6 / eye 3.24 / speed 8.634 / sprint 11.224 / dist 6.4', () => {
  const v = loadCore();
  const two = flat(v.overlay(v.PLAYER, v.CAM, 2));
  /* U9 §6.2 派生值表 + 方案 §12.1(纸面对账的数值落点; 数值引 PLAYER 表现算,
     不抄数 — T-W1b 复验回退时这里与表一起跟随) */
  assert.strictEqual(two.player.hx, 0.6, '碰撞半宽 ×K');
  assert.strictEqual(two.player.height, 3.6, '顶高 1.875 米口径下的 PLAYER.height ×K');
  assert.strictEqual(two.player.eye, 3.24, '眼高 ×K');
  assert.strictEqual(two.player.speed, 8.634, '步速 ×K(细格/秒)');
  assert.strictEqual(two.player.sprint, 11.224, '疾跑 ×K');
  assert.strictEqual(two.cam.dist, 6.4, '相机轨道距 ×K(构图不变的距离面)');
});

/* ---------- 坐标换算: toWorld / fromWorld / clipBox / tierK ---------- */

/* 探针点集: 八书签的机位与站位(home), 加样例盒角点与 U9 玻璃板中心 */
const PROBE_PTS = [
  [75.5, 26.62, 74.5], [67.5, 25, 76.5], /* S0 机位/站位 */
  [61.5, 26.62, 72.5], [61.5, 25, 78.5], /* S1 */
  [69.5, 26.62, 74.5], [65.5, 25, 76.5], /* S2 */
  [61.5, 26.62, 74.5], [66.5, 25, 71.5], /* S3 */
  [63.5, 25, 70.5], /* S4 站位 */
  [72, 30, 92.25], /* S5 机位(眼高抬到 30) */
  [57.5, 26.62, 85.5], [55.5, 25, 81.5], /* S6 */
  [16, 12, 32], [112, 35, 128], /* 样例世界两角(含 U9 式会出负坐标的西角) */
  [48, 24, 64], /* O */
  [64.5, 26.5, 81.5], /* U9 §6.5 玻璃板中心(home) */
];

test('坐标换算: k=1 恒等; k=2 = O+(p−O)·K+T; 回程逐分量 ===; 负坐标回归角 ≥ 0', () => {
  const v = loadCore();
  const {toWorld, fromWorld} = v.core;
  for (const p of PROBE_PTS) {
    const w1 = flat(toWorld(p, 1));
    assert.deepStrictEqual(w1, p, 'k=1 原样返回: (' + p + ')');
    const w2 = flat(toWorld(p, 2));
    const back = flat(fromWorld(w2, 2));
    assert.deepStrictEqual(back, p, 'fromWorld(toWorld(p,2),2) 逐分量 === : (' + p + ')');
  }
  /* 锚点(方案 §4.3 换算表): K=2 时 x′=2x−16, y′=2y−24, z′=2z−48 */
  assert.deepStrictEqual(flat(toWorld([48, 24, 64], 2)), [80, 24, 80], 'O → (80,24,80)');
  assert.deepStrictEqual(flat(toWorld([67.5, 25, 76.5], 2)), [119, 26, 105],
      'S0 站位 → (119,26,105); 地面顶 y=25 → y′=26');
  const s0cam = flat(toWorld([75.5, 26.62, 74.5], 2));
  assert.strictEqual(s0cam[0], 135, 'S0 机位 x′ = 135');
  assert.ok(Math.abs(s0cam[1] - 29.24) < 1e-9, 'S0 机位 y′ ≈ 29.24(浮点容差 1e-9)');
  assert.strictEqual(s0cam[2], 101, 'S0 机位 z′ = 101');
  /* 回归(trap #1): U9 式按 96×96 米展开西角出负坐标(x′=−16), 平移后必须 ≥ 0 */
  const west = flat(toWorld([16, 12, 32], 2));
  assert.deepStrictEqual(west, [16, 0, 16], 'home 西南角 (16,12,32) → (16,0,16), 无负坐标');
  const east = flat(toWorld([112, 35, 128], 2));
  assert.deepStrictEqual(east, [208, 46, 208], '东北上角 → (208,46,208), 平面内(y′<48)');
});

test('平移六条件: 相对几何不变(两点差 = K·米制差); 换算落整数细格且区块对齐', () => {
  const v = loadCore();
  const {toWorld} = v.core;
  const K = v.consts.k;
  /* 相对几何不变(第 4 条): 书签表、止步线四角、对照台两端的点对 */
  const pairs = [
    [[75.5, 26.62, 74.5], [67.5, 25, 76.5]], /* S0 机位—站位 */
    [[61.5, 26.62, 72.5], [61.5, 25, 78.5]], /* S1 */
    [[61.5, 26.62, 74.5], [63.5, 25, 70.5]], /* S3 机位—S4 站位(同机位族) */
    [[48, 25, 64], [79, 25, 95]], /* 裁片对角(地面顶) */
    [[66, 25, 85], [77, 25, 85]], /* 对照台两端(U9 §4.2 B-3) */
  ];
  for (const [a, b] of pairs) {
    const wa = flat(toWorld(a, 2));
    const wb = flat(toWorld(b, 2));
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs((wa[i] - wb[i]) - K * (a[i] - b[i])) < 1e-9,
          '相对几何不变: (' + a + ')-(' + b + ') 第' + i + '分量差 = K·(a−b)');
    }
  }
  /* 整数细格对齐 + 区块对齐(第 5 条): 结构点集(站位/样例两角/O/玻璃板中心)
     换算后落整数细格; 样例起点 16 = 1 个区块(样例恰占第 1–12 号区块的 144 列,
     方案 §4.3)。机位的眼高/俯仰点是米制半值(26.62/92.25 — §4.3 换算表自己
     印着 y′=29.24), 不是格点结构, 不进整数对齐断言(相对几何与回程两条已覆盖) */
  const STRUCTURAL = [
    [67.5, 25, 76.5], [61.5, 25, 78.5], [65.5, 25, 76.5], /* 站位 S0/S1/S2 */
    [66.5, 25, 71.5], [63.5, 25, 70.5], [55.5, 25, 81.5], /* 站位 S3/S4/S6 */
    [16, 12, 32], [112, 35, 128],                          /* 样例两角 */
    [48, 24, 64], [64.5, 26.5, 81.5],                      /* O 与玻璃板中心 */
  ];
  for (const p of STRUCTURAL) {
    const w = flat(toWorld(p, 2));
    for (const c of w) assert.ok(Number.isInteger(c), '(' + p + ') 换算后各分量为整数细格');
  }
  const west = flat(toWorld([16, 12, 32], 2));
  assert.strictEqual(west[0] % 16, 0, '样例起点 x′=16 为区块对齐(16 = CHUNK 的整倍)');
  assert.strictEqual(west[2] % 16, 0, '样例起点 z′=16 为区块对齐');
});

test('clipBox: k=1 = home 裁片盒; k=2 = 换算后的细格裁片盒(80..144)', () => {
  const v = loadCore();
  assert.deepStrictEqual(flat(v.core.clipBox(1)), {x0: 48, x1: 80, z0: 64, z1: 96},
      'k=1 止步线 = U9 §4.1 裁片 x∈[48,80) z∈[64,96)');
  assert.deepStrictEqual(flat(v.core.clipBox(2)), {x0: 80, x1: 144, z0: 80, z1: 144},
      'k=2 止步线 = 方案 §4.3 表: x′∈[80,144) z′∈[80,144)(三档同位按米)');
});

test('tierK: now/fine = 1, small = K; 垃圾档 id 按基线档 1(ctx.tier 当不可信输入)', () => {
  const v = loadCore();
  assert.strictEqual(v.core.tierK('now'), 1, '档一 K=1');
  assert.strictEqual(v.core.tierK('fine'), 1, '档二格子不缩 K=1');
  assert.strictEqual(v.core.tierK('small'), v.consts.k, '档三 = 清单的 K');
  assert.strictEqual(v.core.tierK(''), 1, '空串 → 基线档(trap #2)');
  assert.strictEqual(v.core.tierK('garbage'), 1, '垃圾值 → 基线档');
  assert.strictEqual(v.core.tierK(undefined), 1, '缺席 → 基线档');
});

/* ---------- 源文本守门: origin / shift 字面量只住 registry 与 core ---------- */

test('源文本守门: js/demo-ratio*.js 里 origin/shift 只出现于 registry 与 core 两个文件', () => {
  const jsDir = path.join(__dirname, '..', 'js');
  const ratioFiles = fs.readdirSync(jsDir)
      .filter((n) => /^demo-ratio.*\.js$/.test(n));
  assert.ok(ratioFiles.includes('demo-ratio-registry.js'), 'registry 在册(守门对象非空)');
  assert.ok(ratioFiles.includes('demo-ratio-core.js'), 'core 在册');
  const exempt = new Set(['demo-ratio-registry.js', 'demo-ratio-core.js']);
  const re = /\b(origin|shift)\b/;
  for (const name of ratioFiles) {
    if (exempt.has(name)) continue;
    const src = fs.readFileSync(path.join(jsDir, name), 'utf8');
    assert.ok(!re.test(src), name + ' 出现 origin/shift 字面量 — 平移只走 toWorld/fromWorld' +
        '(六条件第 2/3 条; trap #26: 第二个式子 = 平移破了)');
  }
});
