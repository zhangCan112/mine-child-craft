'use strict';
/* 尺寸档专题测试(world-tuning · T-W1c) — 不对应单一模块(命名偏差登记,
   先例 test/edge-geometry.test.js): 跨 js/config.js(尺寸档开关, W1c-01 起)、
   js/sync.js(开发档存档隔离, W1c-01 起)与各固定坐标场地/建场面, 本文件是
   不变量 I0–I10(蓝本 §4.13)的家。
   W1c-00 基线锁扩面(零变化锁: 绿 → 绿, 不凑红): 160² 新建场入口快照
   (建造两场景 + 坦克场 + 体验馆账本条目清单——七冒险场景由
   test/adventure-core.test.js「W1-00」锁, 不重复)逐字节锁定 + 结构锚点
   字面夹具(固定坐标场地 / 镇 op 流 / 维度锚 / 回程门)——后续各卡(02a..08c)
   改这些锚时先红后绿、随卡更新夹具, 不在本文件预写未来值。
   锁值取自基线 feat/world-tuning 6f0a7df 实跑探针(仓外临时件), 不凭记忆。
   有牙自证: 翻转一格哈希必变。专注训练营无场地概念, 不锁。
   装具: test/helpers/sized-world.js(require 缓存一进程一尺寸, 装具注释
   说明 W1c-00 的装载链扩面与 vm 桩); 跨 vm 域产物 JSON 往返。 */

const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkSizedWorld} = require('./helpers/sized-world.js');

const ROOT = path.join(__dirname, '..');

/* ============ 段 A: 160² 新建场入口快照锁(W1c-00 扩面; 零变化锁) ============ */

const SNAP_160_EXT = {
  basement: '893539e1e9d911b802b75553771f43c16cbb1ffec3a905b5a643baf13c00c6d1',
  house: '2212740a9648cd1cc6174912232ecba5bbda2849ad42da2921c80696201946f0',
  tank: 'ecf4c95dcd91b769af79a1418bffb24283c04fbcec578083054b6c92724a4abd',
};

test('W1c-00 160² 建造两场景与坦克场快照锁: sha256(worldCells) 逐字节 + 越界哨兵零命中(零变化锁)', () => {
  for (const scene of Object.keys(SNAP_160_EXT)) {
    const w = mkSizedWorld({size: 160});
    w.build(scene);
    assert.strictEqual(w.hash(), SNAP_160_EXT[scene],
        scene + ' 160² 建场快照漂移(基线 6f0a7df; 红线: 默认尺寸逐值不变)');
    assert.deepStrictEqual(w.oob(), [], scene + ' 越界写哨兵零命中(记账不拦截, 显式断言兜)');
  }
});

test('W1c-00 160² 体验馆展馆账本条目清单快照锁: 条目数 + 逐条目串 sha256(零变化锁)', () => {
  const w = mkSizedWorld({size: 160});
  const entries = w.run('showroomWorldEditsCompute()');
  assert.strictEqual(entries.length, 7746, '展馆账本条目数(基线 6f0a7df)');
  const h = crypto.createHash('sha256')
      .update(entries.map((e) => e[0] + '=' + e[1]).join(';')).digest('hex');
  assert.strictEqual(h, '6021b0a188398a4583028831f0ad5193787b2b4c6c72501fe3a0bab56d72ba10',
      '展馆账本逐条目("x,y,z"=id 串)快照漂移(仿真 diff 派生: 家营建场 ×2 + 整地圈逐格)');
  assert.deepStrictEqual(w.oob(), [], '账本派生(含两次建场仿真)越界写哨兵零命中');
});

test('W1c-00 快照锁有牙自证: 翻转一格哈希必变(扩面锁非恒真断言)', () => {
  const w = mkSizedWorld({size: 160});
  w.build('house');
  const before = w.hash();
  w.flip(64, 21, 64);
  assert.notStrictEqual(w.hash(), before, '翻转一格哈希必变(锁有牙)');
});

/* ============ 段 B: 结构锚点字面夹具(160² 基线; 各卡改造先红后绿) ============ */

test('W1c-00 TANK_RANGE 结构锚: 96×96 场地(16..112) + 地平/坦克/出生(固定坐标基线)', () => {
  const w = mkSizedWorld({size: 160});
  const R = w.run('TANK_RANGE');
  assert.deepStrictEqual([R.x0, R.z0, R.x1, R.z1], [16, 16, 112, 112], '围栏内 96×96');
  assert.strictEqual(R.groundY, 12, '草地顶层 y=12');
  assert.deepStrictEqual(R.tank, {x: 56, z: 94, yaw: 0}, '坦克初始位(南区)');
  assert.deepStrictEqual(R.spawn, {x: 59.5, z: 98, yaw: 0}, '玩家出生(坦克侧后)');
});

test('W1c-00 MATH_WORLD 结构锚: 32×32 平台(48..79) 源文本夹具(固定坐标基线)', () => {
  /* math-build-world.js 装载期消费 mkHotbar(mode-kit), vm 直载需全套数学链;
     本夹具锁声明字面量本身(W1c-08a 平移该表时此夹具先红, 派生断言归 08a) */
  const src = fs.readFileSync(path.join(ROOT, 'js/math-build-world.js'), 'utf8');
  assert.ok(src.indexOf('x0: 48, z0: 48, x1: 79, z1: 79,') >= 0,
      'MATH_WORLD 平台 32×32(48..79) 声明在位');
  assert.ok(src.indexOf('groundY: 20,') >= 0, 'MATH_WORLD 平台顶层 y=20 声明在位');
});

test('W1c-00 SHOWROOM 结构锚: 展厅 32×32(48..79 × 44..75) + 房内出生/门/地下室(固定坐标基线)', () => {
  const w = mkSizedWorld({size: 160});
  const L = w.run('({spawn: SHOWROOM.spawn, house: SHOWROOM.house, door: SHOWROOM.door,' +
      ' basement: SHOWROOM.basement, stairs: SHOWROOM.stairs,' +
      ' crateX: SHOWROOM.crateX, crateZ0: SHOWROOM.crateZ0})');
  assert.deepStrictEqual(L.house, {x1: 48, z1: 44, x2: 79, z2: 75}, '木构展厅 footprint');
  assert.deepStrictEqual(L.spawn, {x: 64.5, z: 60.5, yaw: 0}, '房内中央出生');
  assert.deepStrictEqual(L.door, {x: 63, z: 75}, '南门');
  assert.deepStrictEqual(L.basement, {x1: 50, z1: 46, x2: 77, z2: 73}, '地下室石壳');
  assert.deepStrictEqual(L.stairs, {x1: 75, x2: 76, z1: 67, z2: 71}, '楼梯间');
  assert.deepStrictEqual([L.crateX, L.crateZ0], [50, 50], '西墙仓库箱排锚位');
});

test('W1c-00 跳一跳路界结构锚: tier 1/5/10 首末格(以 (64,64) 为心的基线)', () => {
  /* vm 链镜像 test/hop-world-core.test.js loadHopCore 先例(rand-core → camp-core →
     math-puzzles-core → math-levels → hop-world-core; mcIcon stub 注入) */
  const sandbox = {
    console, Math, JSON, Object, Array, Date, Number, Set,
    mcIcon: (n) => 'data:icon:' + n,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const f of ['rand-core.js', 'camp-core.js', 'math-puzzles-core.js',
    'math-levels.js', 'hop-world-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__hw = {HopWorld, mathParamsFor};', ctx);
  const hw = sandbox.__hw;
  /* vm 域摊平门面(conventions §7.1-1): plan.at() 产物在 vm 域, 原型不同域,
     宿主 deepStrictEqual 必假红——先 JSON 往返落宿主域再断言 */
  const planOf = (tier) => JSON.parse(JSON.stringify(
      (() => {
        const p = hw.HopWorld.hopPathPlan(hw.mathParamsFor('hop', tier));
        return {last: p.last, first: p.at(0), lastCell: p.at(p.last)};
      })()));
  const WANT = {
    1: {last: 10, first: {x: 59, z: 64}, lastCell: {x: 69, z: 64}},
    5: {last: 30, first: {x: 60, z: 66}, lastCell: {x: 69, z: 60}},
    10: {last: 100, first: {x: 60, z: 66}, lastCell: {x: 60, z: 46}},
  };
  for (const tier of [1, 5, 10]) {
    const plan = planOf(tier);
    const want = WANT[tier];
    assert.strictEqual(plan.last, want.last, 'tier' + tier + ' 路长');
    assert.deepStrictEqual(plan.first, want.first, 'tier' + tier + ' 首格');
    assert.deepStrictEqual(plan.lastCell, want.lastCell, 'tier' + tier + ' 末格');
  }
});

test('W1c-00 指挥官原点表达式结构锚: x0/z0 以 64 为心 源文本夹具(固定坐标基线)', () => {
  /* robot-world.js require 直载需 RobotCore 链桩; 本夹具锁原点公式声明行
     (W1c-08a 改读 PHASE1_CENTER 时此夹具先红, 派生断言归 08a) */
  const src = fs.readFileSync(path.join(ROOT, 'js/robot-world.js'), 'utf8');
  assert.ok(src.indexOf('const x0 = 64 - Math.floor(board.w / 2);') >= 0,
      '棋盘原点 x0 公式(64 为心)声明在位');
  assert.ok(src.indexOf('const z0 = 64 - Math.floor(board.h / 2);') >= 0,
      '棋盘原点 z0 公式(64 为心)声明在位');
});

test('W1c-00 竞技场中心结构锚: ARENA.cx/cz = 图心(160² 为 80,80; 加载期派生)', () => {
  /* vm mini 手法同 test/arena-core.test.js loadWithSize 先例(注入 WORLD_W/D
     独立求值, 证明中心是派生而非硬编码) */
  const sandbox = {WORLD_W: 160, WORLD_D: 160, module: {exports: {}}};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/arena-core.js'), 'utf8'),
      sandbox, {filename: 'js/arena-core.js'});
  const A = sandbox.module.exports.ARENA;
  assert.strictEqual(A.cx, 80, '160² 竞技场中心 cx=图心');
  assert.strictEqual(A.cz, 80, '160² 竞技场中心 cz=图心');
});

test('W1c-00 镇 op 流结构锚: townAssemblyOps 前 6 条逐字段夹具 + 派生确定性(基线)', () => {
  const w = mkSizedWorld({size: 160});
  const head1 = w.run('townAssemblyOps(townBuildSteps())').slice(0, 6);
  const WANT = [
    {op: 'fill', x1: 32, y1: 0, z1: 32, x2: 127, y2: 20, z2: 127, id: 3},
    {op: 'fill', x1: 32, y1: 21, z1: 32, x2: 127, y2: 23, z2: 127, id: 2},
    {op: 'fill', x1: 32, y1: 24, z1: 32, x2: 127, y2: 24, z2: 127, id: 1},
    {op: 'fill', x1: 66, y1: 24, z1: 66, x2: 93, y2: 24, z2: 93, id: 17},
    {op: 'fill', x1: 66, y1: 24, z1: 44, x2: 75, y2: 24, z2: 56, id: 41},
    {op: 'fill', x1: 66, y1: 24, z1: 44, x2: 75, y2: 24, z2: 44, id: 58},
  ];
  assert.deepStrictEqual(head1, WANT,
      '镇 op 流前 6 条(基底三层 + 广场 + 北农田两条)逐字段');
  const w2 = mkSizedWorld({size: 160});
  const head2 = w2.run('townAssemblyOps(townBuildSteps())').slice(0, 6);
  assert.deepStrictEqual(head2, head1, 'op 流派生确定性(两次独立装载同值)');
});

test('W1c-00 镇出生意图与回程线结构锚: townSpawnIntent {79,25,112} + ADV_TOWN_RETURN_Z 132', () => {
  const w = mkSizedWorld({size: 160});
  const s = w.run('townSpawnIntent()');
  assert.deepStrictEqual(s, {x: 79, y: 25, z: 112, yaw: 0}, '镇出生意图(钟楼旁基线)');
  /* modes/adventure.js 不在装具装载链(UI/mobs 面太重); 回程线锁声明字面量
     (W1c-06b 平移时此夹具先红, 派生断言归 06b) */
  const src = fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');
  assert.ok(src.indexOf('const ADV_TOWN_RETURN_Z = 132;') >= 0,
      '镇回程触发线 z=132 声明在位(基线)');
});

test('W1c-00 维度锚点结构锚: ADV_NETHER(地平/门框/基点) + ADV_DEN(基点/六房间)(基线)', () => {
  const w = mkSizedWorld({size: 160});
  const N = w.run('ADV_NETHER');
  assert.strictEqual(N.ground, 20, '下界地平');
  assert.deepStrictEqual(N.portal, {px: 24, pz: 24}, '下界门框');
  assert.deepStrictEqual(N.base, {x: 25.5, z: 30.5}, '下界基地');
  const D = w.run('({base: ADV_DEN.base, rooms: ADV_DEN.rooms})');
  assert.deepStrictEqual(D.base, {x: 80.5, z: 92.5}, '副本基点');
  const R = D.rooms;
  assert.deepStrictEqual([R.nestA, R.bossR], [
    {x1: 42, z1: 84, x2: 50, z2: 92, h: 5},
    {x1: 72, z1: 34, x2: 92, z2: 50, h: 8},
  ], '副本房间采样(巢 A + Boss 厅)');
});

test('W1c-00 远征三图回程门结构锚: (58,3,N) / (58,155,S) / (154,70,E) 逐值(基线)', () => {
  const w = mkSizedWorld({size: 160});
  assert.deepStrictEqual(w.run('ADV_DESERT.gate'), {px: 58, pz: 3, face: 'north'},
      '沙漠回程门(北缘)');
  assert.deepStrictEqual(w.run('ADV_SNOW.gate'), {px: 58, pz: 155, face: 'south'},
      '雪原回程门(南缘)');
  assert.deepStrictEqual(w.run('ADV_SWAMP.gate'), {px: 154, pz: 70, face: 'east'},
      '沼泽回程门(东缘)');
});

/* ============ 段 C: 尺寸档开发开关 + 存档隔离 + 中心常量(W1c-01; 原子卡) ============
   I9 开关: ?wtSize= 白名单选档、重载生效、无参数路径零变化(蓝本 §4.3)。
   I1 恒等钉测: PHASE1_CENTER − 64 === ADV_O 四档(恒等式右边是「图心 − 16」,
   四个固定坐标场地在 160² 的中心是 (64,64), 竞技场才是图心——蓝本 §4.7 勘误)。
   I10 隔离: 开发档(WT_SIZE !== 160)下 SyncDB 一个缝全部隔离(蓝本 §4.4)——
   init 不发 fetch 不写镜像键、slot 不注册、get/set/remove 分流内存表;
   SyncDB.set 本身就直写 localStorage(sync.js set 段), 只换 slot 的 storage
   不够, 必须连 init 一起旁路。原子理由: 开关先落隔离后落的中间态会把
   非 160² 坐标的 edits 写进真实存档。
   红因口径: C1/C3/C4 的 WT_SIZE / PHASE1_CENTER 断言在实现前是 ReferenceError
   (装具炸, 非断言红, 如实标注); C2 是 AssertionError(解析器缺失, 世界仍 160);
   C5 是 AssertionError(假 fetch/假 localStorage 记账非空 + 注册键在册)。 */

test('W1c-01 尺寸档开关缺省路径: WT_SIZES 白名单 + WT_SIZE=160 + NCX 派生(I9; 无参数零变化)', () => {
  const w = mkSizedWorld({size: 160});
  assert.deepStrictEqual(w.run('WT_SIZES'), [160, 240, 320, 480],
      '白名单(240 备选档进矩阵, demo 三档 160/320/480 = WT-M-DEMO)');
  assert.strictEqual(w.run('WT_SIZE'), 160, '无参数取默认档(行为零变化)');
  assert.strictEqual(w.run('NCX'), 10, '160² NCX=10(派生自 WT_SIZE/CHUNK)');
  assert.strictEqual(w.run('NCZ'), 10, '160² NCZ=10');
});

test('W1c-01 入口参数选档: ?wtSize=320 时 WT_SIZE=320 + WORLD_W=320 + NCX=20(重载生效)', () => {
  const w = mkSizedWorld({size: 320});
  assert.strictEqual(w.run('WT_SIZE'), 320, '入口参数选档(config 装载期解析)');
  assert.strictEqual(w.W, 320, 'WORLD_W 随档(四平面装载期一次分配, 重载生效)');
  assert.strictEqual(w.D, 320, 'WORLD_D 随档');
  assert.strictEqual(w.run('NCX'), 20, 'NCX = WT_SIZE / CHUNK');
});

test('W1c-01 非白名单回默认: ?wtSize=200 取 160(白名单外不生效, I9)', () => {
  const w = mkSizedWorld({size: 200});
  assert.strictEqual(w.run('WT_SIZE'), 160, '白名单外回默认档(不炸不猜)');
  assert.strictEqual(w.W, 160, '世界仍是 160²');
});

test('W1c-01 PHASE1_CENTER 恒等钉测: 中心−64 === ADV_O 四档 + 竞技场中心=图心(I1)', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = mkSizedWorld({size});
    const pc = w.run('PHASE1_CENTER'); /* 实现前 ReferenceError(新接口, 装具炸) */
    const o = w.run('ADV_O');
    assert.strictEqual(pc.x - 64, o.x, size + '² 恒等式 x: PHASE1_CENTER ≡ 64 + o');
    assert.strictEqual(pc.z - 64, o.z, size + '² 恒等式 z: PHASE1_CENTER ≡ 64 + o');
  }
  /* 竞技场是真图心(蓝本 §4.7 勘误的对照面); vm mini 手法同段 B(现状绿, 随钉收编) */
  for (const [wd, want] of [[160, 80], [240, 120], [320, 160], [480, 240]]) {
    const sandbox = {WORLD_W: wd, WORLD_D: wd, module: {exports: {}}};
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/arena-core.js'), 'utf8'),
        sandbox, {filename: 'js/arena-core.js'});
    assert.strictEqual(sandbox.module.exports.ARENA.cx, want, wd + '² 竞技场中心 cx=图心');
    assert.strictEqual(sandbox.module.exports.ARENA.cz, want, wd + '² 竞技场中心 cz=图心');
  }
});

test('W1c-01 开发档存档隔离: 假 fetch 零调用 + 假 localStorage 零写 + slot 不注册 + 内存槽往返(I10)', async () => {
  const w = mkSizedWorld({size: 320});
  /* 镜像回填是 fetch resolve 后的 microtask 链; 留出让链走完的窗(实现前才有内容) */
  await new Promise((r) => setTimeout(r, 25));
  assert.deepStrictEqual(w.fetchLog(), [],
      '开发档 SyncDB.init 不发 fetch(镜像获取旁路; 实现前记账含 /id 与 /progress)');
  assert.deepStrictEqual(w.lsLog().filter((e) => e[0] === 'set'), [],
      '假 localStorage 零写入(init 不把服务端镜像的每一个键写进 localStorage)');
  assert.ok(!w.run('SYNC_KEYS').includes('build_world_save'),
      '开发档 slot 不注册进同步键册(build.js 装载期注册被隔离)');
  const round = w.run('(() => { const s = SyncDB.slot("wt_probe", {defaults: {n: 0}});' +
      ' s.save({n: 7}); return {reg: SYNC_KEYS.indexOf("wt_probe") >= 0, load: s.load().n,' +
      ' got: SyncDB.get("wt_probe")}; })()');
  assert.strictEqual(round.reg, false, '探针槽同样不注册(一个缝隔离全部槽)');
  assert.strictEqual(round.load, 7, '内存槽会话内可重放(load=save 往返)');
  assert.notStrictEqual(round.got, null, 'SyncDB.get 分流可达内存表(开发档 miss 语义 = null, 命中内存值; undefined 恒不可能, 防恒真)');
  assert.deepStrictEqual(w.lsLog().filter((e) => e[0] !== 'get'), [],
      '全程(含探针槽 save)假 localStorage 零写入(SyncDB.set 直写面被分流)');
});

test('W1c-01 默认档注册制零变化: 160² 下 build_world_save 照常注册(零变化锁)', () => {
  const w = mkSizedWorld({size: 160});
  assert.ok(w.run('SYNC_KEYS').includes('build_world_save'),
      '默认档 slot 注册制原样(build.js 装载期注册不被波及)');
});

test('W1c-01 装具口径: 160² vm 域无 location(无参数路径同 boot 冒烟环境)', () => {
  const w = mkSizedWorld({size: 160});
  assert.strictEqual(w.run('typeof location'), 'undefined',
      '160² 不注入 location(config 的解析器必须 typeof 守卫)');
  assert.strictEqual(w.run('typeof localStorage'), 'undefined',
      '默认档不注入假存档(孩子路径环境同旧)');
});

/* ============ 段 D: 家园核平移等价(W1c-02a/02b; 不变量 I2, 蓝本 §4.5(e)) ============
   核区平移等价 (A): 内容坐标域 [35, 125) × [27, 125) 内逐块逐 y,
   世界_S(x + o.x, z + o.z) === 世界_160(x, z)。域取法: 内容核 = 内容窗
   [0,160)² 减 160² 四带足印 = [32,128) × [24,128), 向内收 3 格(带内云杉
   与树冠半径 2 可越带内缘); 四角矩形自然在域外(角区无跨尺寸精确 oracle,
   蓝本 §2.8)。02a 锁地表段(只 advBaseTerrain)与矿段(advScatterOres);
   02b 转全量 advBuildWorld。实现前红因 = AssertionError(地形现状吃世界
   坐标, 大图域内地形形状不同)。 */

function coreShiftPairAssert(bigSize, label) {
  const o = (bigSize - 160) / 2;
  const small = mkSizedWorld({size: 160});
  small.run('advBaseTerrain(); advScatterOres();');
  const big = mkSizedWorld({size: bigSize});
  big.run('advBaseTerrain(); advScatterOres();');
  const c160 = small.cells();
  const cBig = big.cells();
  const D1 = 160; const W1 = 160;
  const DB = bigSize; const WB = bigSize;
  let bad = 0; let first = null;
  for (let x = 35; x < 125; x++) {
    for (let z = 27; z < 125; z++) {
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * D1 + z) * W1 + x];
        const b2 = cBig[(y * DB + z + o) * WB + x + o];
        if (b1 !== b2) {
          bad++;
          if (!first) first = {x, z, y, b160: b1, bBig: b2};
        }
      }
    }
  }
  assert.strictEqual(bad, 0, label + ' 核区平移等价失配 ' + bad + ' 格(首失配 内容(' +
      (first ? first.x : '-') + ',' + (first ? first.z : '-') + ') y=' + (first ? first.y : '-') +
      ' 160²=' + (first ? first.b160 : '-') + ' ' + bigSize + '²=' + (first ? first.bBig : '-') +
      ')——地层高度场与矿散布随内容平移协变(蓝本 §4.5(b)(c))');
  assert.deepStrictEqual(big.oob(), [], bigSize + '² 核区建场越界写哨兵零命中(记账不拦截, 显式断言)');
}

test('W1c-02a 家园核地表平移等价: advBaseTerrain 后核区 [35,125)×[27,125) 逐块逐 y, 320² === 160² 平移 o(I2 地表段)', () => {
  /* 只比地表: 矿散布一起跑会把矿差异混进地表段——本条单跑 advBaseTerrain */
  const o = 80;
  const small = mkSizedWorld({size: 160});
  small.run('advBaseTerrain()');
  const big = mkSizedWorld({size: 320});
  big.run('advBaseTerrain()');
  const c160 = small.cells(); const cBig = big.cells();
  let bad = 0; let first = null;
  for (let x = 35; x < 125; x++) {
    for (let z = 27; z < 125; z++) {
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * 160 + z) * 160 + x];
        const b2 = cBig[(y * 320 + z + o) * 320 + x + o];
        if (b1 !== b2) {
          bad++;
          if (!first) first = {x, z, y, b160: b1, b320: b2};
        }
      }
    }
  }
  assert.strictEqual(bad, 0, '家园核地表平移等价失配 ' + bad + ' 格(首失配 内容(' +
      (first ? first.x : '-') + ',' + (first ? first.z : '-') + ') y=' + (first ? first.y : '-') +
      ' 160²=' + (first ? first.b160 : '-') + ' 320²=' + (first ? first.b320 : '-') +
      ')——高度场噪声与压平圆须随内容平移协变(蓝本 §4.5(c): 噪声吃内容坐标, 压平圆锚世界坐标)');
  assert.deepStrictEqual(big.oob(), [], '320² 地表建场越界写哨兵零命中');
});

test('W1c-02a 矿散布平移等价: advBaseTerrain + advScatterOres 后核区 y 全高, 320² === 160² 平移 o(矿散列内容坐标化)', () => {
  coreShiftPairAssert(320, '矿散布(320²)');
});

test('W1c-02a 矿散布平移等价(240² 非对齐偏移): 240² === 160² 平移 o=40(非 16 对齐专打夹紧)', () => {
  coreShiftPairAssert(240, '矿散布(240²)');
});

/* ============ 段 E: 家园核全量平移等价(W1c-02b; 不变量 I2 全量, 蓝本 §4.13) ============
   advBuildWorld 全量(地层+矿+结构段+植被+巢+牧场+主路)后, 核区平移等价
   (A) 域逐块逐 y。02b 的实现面: 核区其余坐标散列(草丛 9101/花田 7901 系/
   花丛 9201 系/石阵 7801 系/牧场环带 74xx/75xx/巢穴丘掷点 5101/5102)改
   advContentRand; 树家族(advPlantTrees 的 tree、advBuildPineGrove 的 pine)
   传 org=ADV_O; advTreeSpots 分治(非核格排除出全局排序); prefab-kit mound
   行可选 v.org。结构段(广场/农田/围栏/塔/小屋/主路)吃平移后的坐标表,
   02a 已自动跟随——本段红主要兜植被与掷点, 外加游离坐标字面量。
   红因口径: AssertionError(失配计数 + 首失配坐标)。 */

function coreFullPairAssert(bigSize, label, step) {
  const o = (bigSize - 160) / 2;
  const small = mkSizedWorld({size: 160});
  small.build('home');
  const big = mkSizedWorld({size: bigSize});
  big.build('home');
  const c160 = small.cells();
  const cBig = big.cells();
  let bad = 0; let first = null;
  for (let x = 35; x < 125; x += step) {
    for (let z = 27; z < 125; z += step) {
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * 160 + z) * 160 + x];
        const b2 = cBig[(y * bigSize + z + o) * bigSize + x + o];
        if (b1 !== b2) {
          bad++;
          if (!first) first = {x, z, y, b160: b1, bBig: b2};
        }
      }
    }
  }
  assert.strictEqual(bad, 0, label + ' 家园核全量平移等价失配 ' + bad + ' 格(首失配 内容(' +
      (first ? first.x : '-') + ',' + (first ? first.z : '-') + ') y=' + (first ? first.y : '-') +
      ' 160²=' + (first ? first.b160 : '-') + ' ' + bigSize + '²=' + (first ? first.bBig : '-') +
      ')——植被/树/巢丘掷点随内容平移协变(蓝本 §4.5(b)(d))');
  assert.deepStrictEqual(big.oob(), [], bigSize + '² 全量建场越界写哨兵零命中');
}

test('W1c-02b 家园核全量平移等价: advBuildWorld 后核区 [35,125)×[27,125) 逐块逐 y, 320² === 160²(I2 全量)', () => {
  coreFullPairAssert(320, '全量(320²)', 1);
});

test('W1c-02b 家园核全量平移等价(240² 非对齐偏移): 240² === 160² 平移 o=40(I2 全量)', () => {
  coreFullPairAssert(240, '全量(240²)', 1);
});

test('W1c-02b 家园核全量平移等价(480² 抽样): 步长 7 网格 === 160² 平移 o=160(I2 抽样)', () => {
  coreFullPairAssert(480, '全量(480² 抽样)', 7);
});
