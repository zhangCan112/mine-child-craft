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
const t15 = require('./helpers/t15-spec-tables.js'); /* T-FOR-15 规格单源(落点三石/让树位; 红方修测 2026-12-01) */
const t16 = require('./helpers/t16-spec-tables.js'); /* T-FOR-16 规格单源(簇盘域统计豁免与西门账沿革, 返工适配 2026-12-01) */

const ROOT = path.join(__dirname, '..');

/* ============ 段 A: 160² 新建场入口快照锁(W1c-00 扩面; 零变化锁) ============ */

const SNAP_160_EXT = {
  /* T-W12 重登记(2026-11-27): basement/house 因野树回归漂移(修点①,
     判据走 SceneKit.rand 盐 65; 漂移面核查 = tank 场建场无本票受害点,
     其 sha 逐字不变 — 漂移仅来自野树, 无意外漂移); tank 原值保留 */
  basement: '5ace3f50645a595c2a96d5077bb8628ad8539236e7cce7040488bb79215ab396',
  house: '1e05c2262cb74d5b322fd63cb7945f53dab3f6f67ff135fccac2ede1fa6c0ea1',
  tank: 'ecf4c95dcd91b769af79a1418bffb24283c04fbcec578083054b6c92724a4abd',
};

test('W1c-00 160² 建造两场景与坦克场快照锁: sha256(worldCells) 逐字节 + 越界哨兵零命中(T-W12 修后重登记)', () => {
  for (const scene of Object.keys(SNAP_160_EXT)) {
    const w = mkSizedWorld({size: 160});
    w.build(scene);
    assert.strictEqual(w.hash(), SNAP_160_EXT[scene],
        scene + ' 160² 建场快照漂移(T-W12 重登记基线; 红线: 本票 8 处修点之外逐值不变)');
    assert.strictEqual(w.oob().length, 0, scene + ' 越界写哨兵零命中(记账不拦截, 显式断言兜)');
  }
});

test('W1c-00 160² 体验馆展馆账本条目清单快照锁: 条目数 + 逐条目串 sha256(零变化锁)', () => {
  const w = mkSizedWorld({size: 160});
  const entries = w.run('showroomWorldEditsCompute()');
  /* T-W6a C12 重登记(2026-11-28): 格内细件五物品入 ITEMS(各带 block 基准 id)
     后展馆派生合法增长——展台按 ITEMS.block 派生展品 +5, 仓库箱「方块·功能箱」
     桶跨 27 格边界多出一口续箱 +1, 合计 +6(7746→7752, 探针实跑取值不凭记忆);
     T-W6a C11 再登记(2026-11-28): home 建场小屋檐板/东窗/窗台 + 畜栏栅栏化
     (§13 快照族随卡更新留痕)——整地圈逐格 diff 净 −4(7745→7741 区间净账,
     栏线清空 −6 + 房足印段代偿 +2), 探针实跑取值;
     T-FOR-18 再登记(2026-11-30, 集成线): advBuildK 实体化 K-09 近巢地窖,
     巢心室 x51 列掏空与整地圈气平消账 −9, 标记环/冷篝火/栅栏入圈增账 +6,
     净 −3(7748→7745, 探针实跑取值不凭记忆; §13 快照族随卡更新留痕);
     T-FOR-15 重登记(2026-12-01, 15 分支线, 其基线账本 7748): 展馆圈基座随
     路网实体化 +1(7748→7749, 探针实跑取值; G11 裁决: 登记推迟到南瓜搬迁
     落定后取实值, 绿方已实证南瓜格不在账本 diff 面、搬迁前后同值, +1 为
     建场面连带非南瓜);
     经理合并解(2026-12-01): 两线分叉账本于此合流——18 的 −3 与 15 的 +1
     漂移面不相交(K-09 足迹∩整地圈段 ≠ T15 路网/引导物建场面), 合并态
     预期 7745+1=7746, 本值实跑回填不凭推算; 漂移面核查 = 派生只经 ITEMS
     字段规则与 home 建场面, K-09 足迹∩整地圈 x∈[46,52] 段与 T15 建场面为
     全部漂移源(k-core 建场① 差分足迹判据在册);
     T-FOR-13 重登记(2026-12-01, 家区建场): 7746→7752 净 +6——灯柱
     L8 (215,217)/L9 (222,216)/L10 (234,219) 三根柱体与顶格火把入整
     地圈账(旧世界 L9 为 T15 灭灯柱矮账、L8/L10 为草皮空账); 漂移面
     核查 = 家区其余新件(东畦/风车/广场件/屋西小径/食盒/稻草人/鸡窝)
     均不在整地圈窗内零入账, 新旧账本差集恰 6 格实跑核对(added 6 无
     removed 无 changed), §13 快照族随卡更新留痕 */
  assert.strictEqual(entries.length, 7752, '展馆账本条目数(T-FOR-13 家区件入整地圈 +6 重登记基线)');
  const h = crypto.createHash('sha256')
      .update(entries.map((e) => e[0] + '=' + e[1]).join(';')).digest('hex');
  assert.strictEqual(h, 'e711185af207c95291cf5c8bb1eeabe9b920d894764d91d3ae69d964f698cb00',
      '展馆账本逐条目("x,y,z"=id 串)快照漂移(仿真 diff 派生: 家营建场 ×2 + 整地圈逐格)');
  assert.strictEqual(w.oob().length, 0, '账本派生(含两次建场仿真)越界写哨兵零命中');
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
  /* modes/adventure.js 不在装具装载链(UI/mobs 面太重); 回程线锁声明形态。
     〔W1c-06b 红方迁移〕基线原锁字面量「= 132;」, 本卡按段头预告迁移为
     锁派生形态(132 + o 表达式, 具体守卫写法由实现侧自选)——本夹具在实现
     前红(现状字面量滞留), 转绿即 06b 回程线缝证据, 属预告内迁移非改测试 */
  const src = fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');
  assert.ok(/const ADV_TOWN_RETURN_Z = 132 \+ \S/.test(src),
      '镇回程触发线 z=132 须随核平移派生(132 + o 表达式), 现状字面量滞留');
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

test('W1c-01 尺寸档开关产线路径: WT_SIZES 白名单 + WT_SIZE=WT_PROD_SIZE + NCX 派生(I9; W4-00 改义: 无参数即产线, 断言值引常量)', () => {
  const w = mkSizedWorld({prod: true}); /* 产线上下文(W4-00 钉档约定) */
  const P = w.run('WT_PROD_SIZE');
  assert.deepStrictEqual(w.run('WT_SIZES'), [160, 240, 320, 480],
      '白名单(160 回归基线档/240 备选档/320 demo 对照档, 都留着)');
  assert.strictEqual(w.run('WT_SIZE'), P, '无参数取产线默认档(唯一权威 WT_PROD_SIZE, 翻值自适应)');
  assert.strictEqual(w.run('NCX'), P / w.run('CHUNK'), 'NCX = WT_SIZE / CHUNK');
  assert.strictEqual(w.run('NCZ'), P / w.run('CHUNK'), 'NCZ 同式');
});

test('W1c-01 入口参数选档: ?wtSize=320 时 WT_SIZE=320 + WORLD_W=320 + NCX=20(重载生效)', () => {
  const w = mkSizedWorld({size: 320});
  assert.strictEqual(w.run('WT_SIZE'), 320, '入口参数选档(config 装载期解析)');
  assert.strictEqual(w.W, 320, 'WORLD_W 随档(四平面装载期一次分配, 重载生效)');
  assert.strictEqual(w.D, 320, 'WORLD_D 随档');
  assert.strictEqual(w.run('NCX'), 20, 'NCX = WT_SIZE / CHUNK');
});

test('W1c-01 非白名单回产线默认档: ?wtSize=200 取 WT_PROD_SIZE(白名单外不生效, I9; W4-00 改义)', () => {
  const w = mkSizedWorld({size: 200});
  const P = w.run('WT_PROD_SIZE');
  assert.strictEqual(w.run('WT_SIZE'), P, '白名单外回产线默认档(不炸不猜; 翻值自适应)');
  assert.strictEqual(w.W, P, '世界 = 产线默认档边长');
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
  assert.strictEqual(w.fetchLog().length, 0,
      '开发档 SyncDB.init 不发 fetch(镜像获取旁路; 实现前记账含 /id 与 /progress)');
  assert.strictEqual(w.lsLog().filter((e) => e[0] === 'set').length, 0,
      '假 localStorage 零写入(init 不把服务端镜像的每一个键写进 localStorage)');
  assert.ok(!w.run('SYNC_KEYS').includes('build_world_save'),
      '开发档 slot 不注册进同步键册(build.js 装载期注册被隔离)');
  const round = w.run('(() => { const s = SyncDB.slot("wt_probe", {defaults: {n: 0}});' +
      ' s.save({n: 7}); return {reg: SYNC_KEYS.indexOf("wt_probe") >= 0, load: s.load().n,' +
      ' got: SyncDB.get("wt_probe")}; })()');
  assert.strictEqual(round.reg, false, '探针槽同样不注册(一个缝隔离全部槽)');
  assert.strictEqual(round.load, 7, '内存槽会话内可重放(load=save 往返)');
  assert.notStrictEqual(round.got, null, 'SyncDB.get 分流可达内存表(开发档 miss 语义 = null, 命中内存值; undefined 恒不可能, 防恒真)');
  assert.strictEqual(w.lsLog().filter((e) => e[0] !== 'get').length, 0,
      '全程(含探针槽 save)假 localStorage 零写入(SyncDB.set 直写面被分流)');
});

test('W1c-01 产线档注册制: 产线上下文 build_world_save 照常注册(W4-00 改义: 产线路径注册制, 翻值后仍产线)', () => {
  const w = mkSizedWorld({prod: true});
  assert.ok(w.run('SYNC_KEYS').includes('build_world_save'),
      '产线档 slot 注册制原样(build.js 装载期注册不被波及)');
});

test('W1c-01 装具口径: 产线上下文无 location + 钉档上下文带 search(W4-00 改义: 钉档约定两态)', () => {
  const prod = mkSizedWorld({prod: true});
  assert.strictEqual(prod.run('typeof location'), 'undefined',
      '产线上下文不注入 location(同 boot 冒烟/孩子路径环境)');
  assert.strictEqual(prod.run('typeof localStorage'), 'undefined',
      '产线上下文不注入假存档(孩子路径环境同旧)');
  const pinned = mkSizedWorld({size: 160});
  assert.strictEqual(pinned.run('typeof location.search'), 'string',
      '钉档上下文注入 location(真解析器读 ?wtSize=)');
  assert.strictEqual(pinned.run('location.search'), '?wtSize=160',
      '钉档 = ?wtSize=160 回归基线档(走真解析器, 不源串替换)');
  assert.strictEqual(pinned.run('WT_SIZE'), 160, '钉档上下文 WT_SIZE=160');
});

/* ============ W4-01 切产线默认档红批(原子卡, 拆解 §3.3 W4-01) ============
   红因口径(conventions §7.4): 以下断言钉的是「翻值后形态」, 翻值前现网红点
   如实逐条标注; WT_DEV_SYNC=false 护栏(无参数)翻值前后都绿, 是防判定面漏改
   倒置的负例护栏(漏改时翻值后变 true 而红), 不凑红。 */

test('W4-01 四会话矩阵(探针 A1 四行): 无参数 480 不隔离 o(160,160) 中心(224,224); ' +
    '160 与 240 隔离; 200 回落 480', () => {
  {
    const w = mkSizedWorld({prod: true}); /* 产线上下文(无 location = 无参数浏览器同形) */
    assert.strictEqual(w.run('WT_SIZE'), 480,
        '无参数 = 480(产线默认档, PO 诉求兑现点; 翻值前现值 160 即红)');
    assert.strictEqual(w.run('WORLD_W'), 480, 'WORLD_W=480(四体素平面装载期一次分配; 翻值前红)');
    assert.strictEqual(w.run('NCX'), 30, 'NCX=30(480/16)');
    assert.strictEqual(w.run('WT_DEV_SYNC'), false,
        '产线档不隔离(护栏: 判定面漏改引常量则翻值后 true 而红; 翻值前后同绿)');
    const pc = w.run('PHASE1_CENTER');
    assert.deepStrictEqual([pc.x, pc.z], [224, 224],
        '一期中心 (224,224)(480 图心 240 减 16; 翻值前 (64,64) 红)');
    const o = w.run('ADV_O');
    assert.deepStrictEqual([o.x, o.z], [160, 160],
        '内容偏移 o=(160,160)(160² 回归基线档的平移量; 翻值前 (0,0) 红)');
  }
  {
    const w = mkSizedWorld({size: 160});
    assert.strictEqual(w.run('WT_SIZE'), 160, '回归基线档显式钉档仍 160(翻值前后同绿)');
    assert.strictEqual(w.run('WT_DEV_SYNC'), true,
        '160 坐标与 480 产线档不相容 → 隔离(翻值前 160 即产线档 false, 现网红)');
    assert.strictEqual(w.run('WORLD_W'), 160, '钉档世界 160');
  }
  {
    const w = mkSizedWorld({size: 240});
    assert.strictEqual(w.run('WT_SIZE'), 240, '备选档 240(翻值前后同绿)');
    assert.strictEqual(w.run('WT_DEV_SYNC'), true, '240 隔离(翻值前后同绿)');
  }
  {
    const w = mkSizedWorld({size: 200});
    assert.strictEqual(w.run('WT_SIZE'), 480,
        '非白名单 200 回落产线默认档 480(翻值前回落 160, 现网红)');
    assert.strictEqual(w.run('WT_DEV_SYNC'), false, '回落即产线档, 不隔离');
  }
});

test('W4-01 H4 落点: 解析器零设备信号读取(源文本守门) + 两种触屏环境下 WT_SIZE 相同(行为断言) ' +
    '+ WT_PROD_SIZE 在白名单内', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8');
  const i0 = src.indexOf('const WT_SIZE = (()=>{');
  assert.ok(i0 >= 0, 'WT_SIZE 解析器段在位');
  const i1 = src.indexOf('})();', i0);
  const body = src.slice(i0, i1);
  assert.ok(!/IS_TOUCH|IS_LOWCORE_TOUCH|navigator/.test(body),
      '解析器只读 URL 与 WT_PROD_SIZE, 零 IS_TOUCH/IS_LOWCORE_TOUCH/navigator 字样' +
      '(H4「全设备同一张地图」的结构保证)');
  const prod = parseInt(src.match(/const WT_PROD_SIZE = (\d+);/)[1], 10);
  const sizes = src.match(/const WT_SIZES = \[([^\]]+)\]/)[1].split(',').map((x) => parseInt(x.trim(), 10));
  assert.ok(sizes.indexOf(prod) >= 0, 'WT_PROD_SIZE(' + prod + ') ∈ WT_SIZES(白名单含产线默认档)');
  /* 行为断言: 触屏/桌面两信号各建真解析上下文, WT_SIZE 逐值相同 */
  const mk = (touch) => {
    const sandbox = {location: {search: '', protocol: 'file:'}};
    if (touch) sandbox.navigator = {maxTouchPoints: 5, hardwareConcurrency: 2};
    sandbox.window = sandbox;
    const ctx = vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'), ctx,
        {filename: 'js/config.js'});
    return vm.runInContext('WT_SIZE', ctx);
  };
  const desktop = mk(false);
  const lowcoreTouch = mk(true);
  assert.strictEqual(lowcoreTouch, desktop,
      '触屏(低核样本)与桌面信号下 WT_SIZE 相同(设备信号不进选档)');
  assert.strictEqual(desktop, 480, '无参数读数 = 产线默认档 480(翻值前 160 红)');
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
  assert.strictEqual(big.oob().length, 0, bigSize + '² 核区建场越界写哨兵零命中(记账不拦截, 显式断言)');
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
  assert.strictEqual(big.oob().length, 0, '320² 地表建场越界写哨兵零命中');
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

/* E1/E2 申报足迹(内容坐标, 与 test/helpers/underground-pieces.js 申报表同源;
   值面独立声明避免测试件互相 require——改表时两处同改, grep 互检) */
const E12_FP = [[16, 35, 59, 43], [16, 44, 77, 53]];

/* 〔改造 D3-impl-2〕D3 迁位豁免(D3 §1.8 旧址回自然地面 / §2.3 新址压平圈; 从 big 域单一权威派生——
   advNestReloc 增量非零才有面, 开发档(160/240/320)增量零 → 豁免恒 false):
   · 旧址建场足印(内容坐标): 普通巢压平圆 r8(丘体/苔石环/院件撤走, 地面与迁位前逐格相同)
     ∪ K-09(下标 0, 地窖型巢)后阶梯隧道 + 后坡口路标石矩形 [锚−1, 锚+7] × [锚−14, 锚+2]
     (k-core advBuildK09 开发档拓扑: 掏腔 x∈[43,51]×z∈[48,62] · 路标石 (43,46), 锚 (44,60));
   · 新址压平圈影响圈(世界坐标): 圆心 ADV_NESTS[i] 现址, 半径 = ADV_FLATS 行 r + 40(D1 地形件影响域
     同口径; 高度场实际影响 r+32 = 控制格 16 渐变带 × 双线性邻域)——只豁免「两档 advHeightAt 在该格
     确有差」的列(高度场差 = 渐变带所致, 坡地件随地表写), 高度同值的列照旧逐块等价。
   返回 {exempt(x, z), old, cir, st}: exempt 只在调用方已判定该列确有失配后调用(逐格相等的列不豁免不计数),
   st 记 [旧址足印列数, 新址高度差列数] 供调用方打读数(防空转/防过宽)。 */
function d3RelocExempt(big, small) {
  const nests = big.run('ADV_NESTS.slice(0, 4).map((n) => [n.x, n.z])');
  const reloc = big.run('[0, 1, 2, 3].map((i) => advNestReloc(i))');
  const flats = big.run('ADV_FLATS.map((f) => [f.cx, f.cz, f.r])');
  const o = big.run('ADV_O');
  const old = []; const cir = [];
  for (let i = 0; i < 4; i++) {
    if (!reloc[i][0] && !reloc[i][1]) continue;
    const fr = flats.find((f) => f[0] === nests[i][0] && f[1] === nests[i][1]);
    const oldRow = {x: nests[i][0] - reloc[i][0] - o.x, z: nests[i][1] - reloc[i][1] - o.z, cellar: i === 0};
    old.push(oldRow); /* 旧址足印与有无巢丘压平行无关 */
    if (!fr) continue; /* 无巢丘压平行的迁位行(如黑巢): 不派生新址影响圈 */
    cir.push({x: nests[i][0], z: nests[i][1], r: fr[2] + 40});
  }
  const st = {oldN: 0, newN: 0};
  return {
    old,
    cir,
    st,
    exempt(x, z) {
      for (const s of old) {
        const dx = x - s.x; const dz = z - s.z;
        if (Math.hypot(dx, dz) <= 8 || (s.cellar && dx >= -1 && dx <= 7 && dz >= -14 && dz <= 2)) {
          st.oldN++;
          return true;
        }
      }
      const wx = x + o.x; const wz = z + o.z;
      if (!cir.some((c) => Math.hypot(wx - c.x, wz - c.z) < c.r)) return false;
      if (big.run('advHeightAt(' + wx + ',' + wz + ')') === small.run('advHeightAt(' + x + ',' + z + ')')) return false;
      st.newN++;
      return true;
    },
  };
}

function coreFullPairAssert(bigSize, label, step) {
  const o = (bigSize - 160) / 2;
  const small = mkSizedWorld({size: 160});
  small.build('home');
  const big = mkSizedWorld({size: bigSize});
  big.build('home');
  const c160 = small.cells();
  const cBig = big.cells();
  const d3 = d3RelocExempt(big, small);
  let bad = 0; let first = null;
  for (let x = 35; x < 125; x += step) {
    for (let z = 27; z < 125; z += step) {
      /* 链接走廊豁免(W1c-04 红方裁定): 内容 z ∈ [71, 78] × x ∈ [106, 125)
         = 主路两行(74/75, 链接段铺装与非默认档树禁区)+ 树冠缓冲(±3)。
         该语义面在非默认档按当档语义生成(链接段填断口、走廊不堵树),
         不参与平移等价——如实反映「链接走廊与树禁区」的语义交叠,
         先例 = T-W1 带等价排除集(§2.8)。域内其余格继续逐块等价。 */
      if (z >= 71 && z < 79 && x >= 106 && x < 125) continue;
      /* 落点门区漂移豁免(G12 红方裁决修测 2026-12-01): 三道门锚与落点安全
         区是世界缘锚定(北门 pz=23 / 南门 pz=size−64 固定不随 o 平移),
         160² 时门走廊矩形恰好压在核区内容坐标上(北 [54,62]×[25,40] ·
         西门圈 [35,41)×[61,80) · 东 [110,125)×[66,74)), 本票写者门按档
         如实抑制——160² 四落点逐字节不变是 E-1 红测要件, 抑制必留; 高档
         门区贴世界缘, 同一内容格不受抑制。两档各自合设计, 档间差异是
         门区几何的必然(非协变破洞)。实测失配 42 格(320² 全量)/ 3 格
         (480² 步 7 抽样)全部落在下列三矩形内(静态豁免, 先例=W1c-04):
         北径段床/家向石臂/灯柱 · 西径 I-1 件与 W环5/6 床 · W环1/10 床与
         W环9 斜段/I-2 冷篝火/W-环-5 路标臂。 */
      if (x >= 54 && x < 63 && z >= 25 && z < 41) continue; /* 北门走廊+圈 */
      if (x >= 35 && x < 41 && z >= 61 && z < 80) continue; /* 西门圈(G12 原判矩形) */
      if (x >= 109 && x < 125 && z >= 66 && z < 74) continue; /* 东门走廊 */
      let colBad = 0; let colFirst = null;
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * 160 + z) * 160 + x];
        const b2 = cBig[(y * bigSize + z + o) * bigSize + x + o];
        if (b1 !== b2) {
          /* E-8 档位裁剪豁免(T-FOR-10 红方裁定, impl-plan §C E-8): 160² 按开阔地
             判据裁 E1/E2(两足迹跨核心窗西缘, 160² 压西带足迹不生成), 大档全生成
             ——差异格限「大档=空气(0) 且 160²=固体 且 内容 ∈ E1/E2 申报足迹」
             (值与 test/helpers/underground-pieces.js 申报表同源), 其余仍逐块等价;
             I.3 开发档口径「小档只生成部分 U 件」的锁面兑现(豁免后失配仍计零)。 */
          const inE12 = b2 === 0 && b1 !== 0 &&
              E12_FP.some(([x1, z1, x2, z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2);
          if (!inE12) {
            colBad++;
            if (!colFirst) colFirst = {x, z, y, b160: b1, bBig: b2};
          }
        }
      }
      /* 〔改造 D3-impl-2〕迁位豁免只作用于「确有失配」的列(见 d3RelocExempt 注): 逐格相等的列不计数、
         不豁免——豁免列数 = 归因到迁位的失配列数, 多 = 豁免过宽, 少 = 豁免空转 */
      if (colBad && d3.exempt(x, z)) continue;
      bad += colBad;
      if (!first) first = colFirst;
    }
  }
  assert.strictEqual(bad, 0, label + ' 家园核全量平移等价失配 ' + bad + ' 格(首失配 内容(' +
      (first ? first.x : '-') + ',' + (first ? first.z : '-') + ') y=' + (first ? first.y : '-') +
      ' 160²=' + (first ? first.b160 : '-') + ' ' + bigSize + '²=' + (first ? first.bBig : '-') +
      ')——植被/树/巢丘掷点随内容平移协变(链接走廊豁免 · 门区漂移豁免 · E-8 档位裁剪豁免 · D3 迁位豁免除外, 蓝本 §4.5(b)(d))');
  assert.strictEqual(big.oob().length, 0, bigSize + '² 全量建场越界写哨兵零命中');
  /* 〔改造 D3-impl-2〕迁位豁免读数(防空转/防过宽): 开发档增量零恒 [0,0]; 480² 抽样网格上确有失配且归址的列 =
     旧址足印恰 2 列((49,55) 旧址苔石环 → 草地 · (49,62) 地窖腔回填) + 新址影响圈内高度场确有差恰 2 列
     ((119,27)(119,34): 新 K-09 压平圈渐变带把环 9 西侧地表抬 1) */
  const d3Expect = bigSize === 480 ? [2, 2] : [0, 0];
  assert.deepStrictEqual([d3.st.oldN, d3.st.newN], d3Expect,
      label + ' D3 迁位豁免列数 [旧址足印, 新址影响圈高度差] = ' + [d3.st.oldN, d3.st.newN] +
      '(期望 ' + d3Expect + '; 多 = 豁免过宽, 少 = 豁免空转)');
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

/* ============ 段 F: 分带最小生成 + 参数槽 + 地形屏障(W1c-03; 原子卡; I7) ============
   新区 = 内容核与新边缘带之间的一切(旧带足印平移后并入新区整段落近圈,
   需求线 2026-11-24 裁定)。近圈(距核矩形 ≤ nearW)保现有密度、远圈稀疏,
   最外地形屏障(山脊形, 家园图)。参数槽 ADV_NEWLAND 集中一处带默认值
   (W1-3 定稿已回填落定, 定稿值有 491 号夹具锁漂移; 再回填仍只改槽值)。
   密度比断言的期望值从槽值现读
   (run('ADV_NEWLAND.tree.near') 等), 不抄数——回填后测试自适应。
   统计口径(320²): 统计区 = 世界 [40,280)² 减内容核矩形([112,208)×[104,208))
   减四新带(北 z<24 / 南 z≥288 / 西 x<32 / 东 x≥288)与角; 格距核矩形的格
   距离 d ≤ ADV_NEWLAND.nearW → 近圈, 否则远圈。树 = 列顶原木; 草丛/花按
   方块 id 计数; 密度 = 计数/区面积。160² 无新区(屏障恒 0, 快照锁兜)。
   红因口径: 键集与屏障条 ReferenceError(新接口); 密度条 AssertionError
   (新区树数 0 / 近远同密度比值 ≈ 1)。 */

function newlandZones(big) {/* 统计区与近/远圈分类(320²; 与 advNewlandBand 同口径) */
  const o = 80; const N = big.run('ADV_NEWLAND');
  const nearW = N.nearW;
  const cells = big.cells(); const W = 320; const D = 320;
  const zones = {near: {area: 0, tree: 0, tuft: 0, flower: 0},
    far: {area: 0, tree: 0, tuft: 0, flower: 0}};
  const TUFT = big.run('B_GRASS_TUFT'); const FY = big.run('B_FLOWER_Y');
  const FW = big.run('B_FLOWER_W');
  const coreX1 = 32 + o; const coreX2 = 128 + o; const coreZ1 = 24 + o; const coreZ2 = 128 + o;
  for (let x = 40; x < 280; x++) {
    for (let z = 40; z < 280; z++) {
      if (z < 24 || z >= 288 || x < 32 || x >= 288) continue; /* 四新带 */
      if (x >= coreX1 && x < coreX2 && z >= coreZ1 && z < coreZ2) continue; /* 内容核 */
      /* 到核矩形的格距离(同 advNewlandBand 口径) */
      const dx = Math.max(coreX1 - x, x - (coreX2 - 1), 0);
      const dz = Math.max(coreZ1 - z, z - (coreZ2 - 1), 0);
      const d = Math.max(dx, dz);
      const band = d <= nearW ? zones.near : zones.far;
      band.area++;
      /* 列内扫描: 装饰(草丛/花)本身就是列最高块(列顶口径); 树干所在列
         含原木(冠盖不住干列)——两种代理都比「列顶原木」稳健 */
      let hasLog = false; let topId = 0;
      for (let y = 47; y >= 0; y--) {
        const b = cells[(y * D + z) * W + x];
        if (!b) continue;
        if (topId === 0) topId = b;
        if (b === 5) hasLog = true;
      }
      if (hasLog) band.tree++;
      if (topId === TUFT) band.tuft++;
      if (topId === FY || topId === FW) band.flower++;
    }
  }
  return zones;
}

function assertBandRatio(zones, slotPath, key, labelZh) {
  const w = mkSizedWorld({size: 320});
  const slot = w.run(slotPath); /* 槽值现读, 不抄数——W1-3 回填后自适应 */
  const nearD = zones.near[key] / zones.near.area;
  const farD = zones.far[key] / zones.far.area;
  const want = slot.near / slot.far;
  assert.ok(nearD > 0, '新区近圈' + labelZh + '数 > 0(分带生成生效; 实测 ' + zones.near[key] + ')');
  assert.ok(farD > 0, '新区远圈' + labelZh + '数 > 0(分带生成生效; 实测 ' + zones.far[key] + ')');
  assert.ok(nearD / farD >= want * 0.6 && nearD / farD <= want * 1.7,
      labelZh + ' 近圈/远圈密度比 ' + (nearD / farD).toFixed(3) +
      ' 须与槽值比 ' + want.toFixed(3) + ' 一致(容差 ±40/70%, 统计涨落)');
}

test('W1c-03 分带参数槽: ADV_NEWLAND 键集与定稿值夹具(W1-3 回填落定; W4-03 增屏障三新槽; 再回填仍只改槽值)', () => {
  const w = mkSizedWorld({size: 320});
  const N = w.run('ADV_NEWLAND'); /* 实现前 ReferenceError(新接口, 装具炸) */
  assert.deepStrictEqual(Object.keys(N),
      ['nearW', 'rimW', 'rimH', 'rimGap', 'rimPass', 'rimEnd', 'rimFoot', 'tree', 'tuft', 'flower'],
      '槽键集(近圈进深/屏障宽高/门洞半宽/垭口升坡/端头收坡/坡脚补平/树/草丛/花; W4-03 表 SLOT-F)');
  assert.deepStrictEqual(Object.keys(N.tree), ['near', 'far'], '树槽两档');
  assert.deepStrictEqual(Object.keys(N.tuft), ['near', 'far'], '草丛槽两档');
  assert.deepStrictEqual(Object.keys(N.flower), ['near', 'far'], '花槽两档');
  assert.strictEqual(typeof N.nearW, 'number', 'nearW 进深(格)');
  assert.strictEqual(typeof N.rimW, 'number', 'rimW 屏障宽(格)');
  assert.strictEqual(typeof N.rimH, 'number', 'rimH 屏障高(格)');
  assert.strictEqual(typeof N.rimGap, 'number', 'rimGap 门洞走廊半宽(格)');
  /* W1-3 定稿回填牙(定稿 §WA-2): 防槽值漂移; 再回填仍只改此处期望。
     far 0.0008 → 0.0004 随 T-FOR-16 回填(主稿 §7.1 #16/E-3 远圈密度降半 +
     成簇野林取代, 旧规格表 DENS-F 已加后继指针), 本期望同批转。 */
  assert.deepStrictEqual(N.tree, {near: 0.0044, far: 0.0004}, '树槽定稿值(WA-2; far 随 T-FOR-16 回填)');
  assert.deepStrictEqual(N.tuft, {near: 0.045, far: 0.012}, '草丛槽定稿值(工程现值即定稿)');
  assert.deepStrictEqual(N.flower, {near: 0.005, far: 0.001}, '花槽定稿值(WA-2)');
  /* W4-03 屏障三新槽(U3+U4 合稿 §6 表 SLOT-F; 值钉设计定稿) */
  assert.strictEqual(N.rimPass, 4, 'rimPass 垭口沿边升坡格数(表 SLOT-F 定稿 4; 约束 ≥ rimH)');
  assert.strictEqual(N.rimEnd, 8, 'rimEnd 环带端头收坡格数(表 SLOT-F 定稿 8; 约束 ≥ rimH)');
  assert.strictEqual(N.rimFoot, 1, 'rimFoot 坡脚补平开(1)/关(0 = 降级开关, 表 RIM-F R4)');
});

test('W1c-03 槽值集中守门: 新区密度消费点一律引槽, 不散落数值字面量(源文本 grep)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/adventure-core.js'), 'utf8');
  /* 消费点引用形态守门: 新区三个密度分支一律 ADV_NEWLAND.xxx[band] 取值
     (实现前引用缺失即红; W1-3 回填只改 ADV_NEWLAND 声明处的槽值) */
  assert.ok(src.indexOf('ADV_NEWLAND.tree[') >= 0, '橡树新区分支引槽(ADV_NEWLAND.tree[band])');
  assert.ok(src.indexOf('ADV_NEWLAND.tuft[') >= 0, '草丛新区分支引槽');
  assert.ok(src.indexOf('ADV_NEWLAND.flower[') >= 0, '花新区分支引槽');
  /* 含槽引用的行内不得再写数值字面量(防「引槽 + 抄数」双写漂移) */
  for (const line of src.split('\n')) {
    if (line.indexOf('ADV_NEWLAND.tree[') >= 0 || line.indexOf('ADV_NEWLAND.tuft[') >= 0 ||
        line.indexOf('ADV_NEWLAND.flower[') >= 0) {
      assert.ok(!/\b0\.\d+\b/.test(line), '槽消费行混入密度字面量: ' + line.trim());
    }
  }
});

test('W1c-03 新区橡树分带(320²): 树数>0 且近圈/远圈密度比与槽值一致(I7)', () => {
  const big = mkSizedWorld({size: 320});
  big.build('home');
  assert.strictEqual(big.oob().length, 0, '320² 全量建场越界写哨兵零命中');
  assertBandRatio(newlandZones(big), 'ADV_NEWLAND.tree', 'tree', '树');
});

test('W1c-03 新区草丛与花分带(320²): 草丛比值贴槽(I7); 花成分断言(槽撒 + 花田常数, W1c-10 后定稿口径)', () => {
  const big = mkSizedWorld({size: 320});
  big.build('home');
  const zones = newlandZones(big);
  assertBandRatio(zones, 'ADV_NEWLAND.tuft', 'tuft', '草丛');
  /* 花条成分断言(打回修正 2026-11-26): 近圈统计含花田溢出常数项(~70 朵, 定稿
     §花行「164 = 70(花田) + 槽撒」口径)——比值判准在常数项下失义(槽 0.02 时
     占比小侥幸绿, 定稿 0.005 后必红), 改直接密度: 远圈纯槽贴 ±40%(主牙);
     近圈 = 槽×格 + 70 ± 25%(花田只加不减); 槽值本身由 491 号定稿牙防守。 */
  const slotF = big.run('ADV_NEWLAND.flower');
  const farWant = slotF.far * zones.far.area;
  assert.ok(Math.abs(zones.far.flower - farWant) <= farWant * 0.4,
      '远圈花密度贴槽: 实测 ' + zones.far.flower + ' vs 期望 ' + farWant.toFixed(1) + '(±40%)');
  const nearWant = slotF.near * zones.near.area + 70;
  assert.ok(Math.abs(zones.near.flower - nearWant) <= nearWant * 0.25,
      '近圈花 = 槽撒 + 花田常数 70(定稿口径): 实测 ' + zones.near.flower +
      ' vs 期望 ' + nearWant.toFixed(1) + '(±25%)');
});

/* ============ W4-02 补缺(Q18 自动化 + 拆解 §3.3 W4-02「补缺」): 对表卡, 产线零改动 ============ */

test('W4-02 补缺(WA-14, Q18 自动化归本卡): 近圈树账在环带表加权期望 ±15% 内(320²/480², ' +
    'SceneKit.tree+pine 拦账口径)', (t) => {
  /* 口径(W4-02 取数 2026-11-28): 树落位 = SceneKit.tree / pine 调用(视觉件不进体素——体素原木
     列统计恒 0 不可用, 取数实证); 近圈 = 非核非带非簇、到核矩形切比雪夫距 ≤ nearW; 树账按让树位
     回加(T-FOR-15 回加口径: 让树是设计强制, 让树位在期望里也是满密度格, 两边同计)。
     〔D1-impl-2 改断言, design-lead 口径(D1 §6.2)〕原判据「近圈密度/核区密度 ∈ [0.8, 1.2]」D1 后读数
     2.356(近账 139/15917 vs 核账 37)——近圈槽 0.0044 → 环带 R1 0.010 是设计(§2.6 环带表), 核区 37 棵
     是受保护清单, 不再是被比对象。新判据 = 近圈树账 / 环带表加权期望 Σ advForestDensity(x,z,'tree')
     (近圈逐格求和; 开发档回落 ADV_NEWLAND 两档槽, 产线档读环带表 + 林带加成) ∈ [0.85, 1.15]。
     读数(2026-12-02): 320² 75/70.0 = 1.071(新区 56 + 地标松 7 + 让树 12); 480² 175/193.4 = 0.905
     (新区橡桦 127 + 新区松 29 + 地标松 7 + 让树 12; 低于 1 的差额 = 让树位/近门/R0~R1 band 1 跳过/
     冠净空等种植端静态门, 期望不扣)。拦账须 tree + pine 双包: 松走 pine 入口, 单包 tree 漏松。
     不逐环带钉: 近圈只盖 R1/R2/R3a, 逐环期望各几十棵, 泊松噪声已超 ±15%。 */
  const probe = (size) => {
    const w = mkSizedWorld({size});
    /* 建场前包装 SceneKit.tree / pine 记账(vm 域独立, 包装不跨域) */
    w.run('(globalThis.__treeLog = []);' +
      ' for (const n of ["tree", "pine"]) { const rt = SceneKit[n].bind(SceneKit);' +
      ' SceneKit[n] = function(x, y, z) { globalThis.__treeLog.push([x, z]); return rt(x, y, z); }; }');
    w.build('home');
    /* 近圈面积 / 期望 / 树账一遍算完(JSON 安全值)。簇盘判据引 t16 单源 GROVES(T-FOR-16
       返工适配: 簇树是显式建场件, 不入散布密度账), 世界坐标 = 内容 + o。
       〔改造 D3 改断言〕保留区(ADV_FOREST_KEEPOUT, D3 §7 巢保留区 25 条)同簇盘口径不入期望: 植树端
       advPlantNewlandTrees 在掷点前对 tree 域保留区格 continue(480² 让树实测 185 棵, 近圈内 ≈39 棵),
       原期望 193.4 把这些格当满密度候选 → 136/193.4 = 0.703 假红; 期望改按「非保留区格」求和, 判据 ±15%
       不动(D3 §8 订正 ⑮: D1 树数推导没减巢保留区, 须重算)。开发档保留区门不生效, 320² 读数不变 */
    return JSON.parse(w.run('JSON.stringify((function(){' +
      ' const o = ADV_O; const nearW = ADV_NEWLAND.nearW; const g = ADV_EDGE_GEOM;' +
      ' const coreX1 = 32 + o.x, coreX2 = 128 + o.x, coreZ1 = 24 + o.z, coreZ2 = 128 + o.z;' +
      ' const inCore = (x, z) => x >= coreX1 && x < coreX2 && z >= coreZ1 && z < coreZ2;' +
      ' const inBand = (x, z) => z <= g.north.rect.z2 || z >= g.south.rect.z1 ||' +
      '   x <= g.west.rect.x2 || x >= g.east.rect.x1;' +
      ' const groves = ' + JSON.stringify(t16.GROVES.map((gr) => [gr.cx, gr.cz, gr.r])) + ';' +
      ' const inGrove = (x, z) => groves.some((s) => Math.hypot(x - (s[0] + o.x), z - (s[1] + o.z)) <= s[2]);' +
      ' const inKO = (x, z) => typeof advKeepoutHit === "function" && !!advKeepoutHit(x, z, "tree", "newland");' +
      ' const nearD = (x, z) => Math.max(Math.max(coreX1 - x, x - (coreX2 - 1), 0),' +
      '   Math.max(coreZ1 - z, z - (coreZ2 - 1), 0));' +
      ' const inNear = (x, z) => !inCore(x, z) && !inBand(x, z) && !inGrove(x, z) && nearD(x, z) <= nearW;' +
      ' let area = 0; let exp = 0; let koN = 0;' +
      ' for (let x = 40; x < WORLD_W - 40; x++) for (let z = 40; z < WORLD_D - 40; z++) {' +
      '   if (!inNear(x, z)) continue; if (inKO(x, z)) { koN++; continue; }' +
      '   area++; exp += advForestDensity(x, z, "tree"); }' +
      ' let coreN = 0; let nearN = 0;' +
      ' for (const p of globalThis.__treeLog) {' +
      '   const x = Math.floor(p[0]); const z = Math.floor(p[1]);' +
      '   if (inCore(x, z)) { coreN++; continue; } if (inNear(x, z)) nearN++; }' +
      ' for (const y of ' + JSON.stringify(t15.YIELDS) + ') {' +
      '   const x = y[0] + o.x; const z = y[1] + o.z;' +
      '   if (inCore(x, z)) { coreN++; continue; } if (inNear(x, z)) nearN++; }' +
      ' return {area: area, exp: exp, coreN: coreN, nearN: nearN, koN: koN}; })())'));
  };
  for (const size of [320, 480]) {
    const r = probe(size);
    assert.ok(r.coreN > 0 && r.nearN > 0,
        size + '² 核区/近圈树账非空(核 ' + r.coreN + ' 近 ' + r.nearN + ')');
    assert.ok(r.area > 10000 && r.exp > 0,
        size + '² 近圈面积 ' + r.area + ' 格 / 期望 ' + r.exp.toFixed(1) + ' 棵非空');
    const ratio = r.nearN / r.exp;
    t.diagnostic(size + '² 近圈树账/环带表加权期望 = ' + ratio.toFixed(3) + ' (近账 ' + r.nearN +
        ' / 期望 ' + r.exp.toFixed(1) + ' = Σ advForestDensity × ' + r.area + ' 格; 保留区格 ' + r.koN + ' 不入期望)');
    assert.ok(ratio >= 0.85 && ratio <= 1.15,
        size + '² 近圈树账/环带表加权期望 ' + ratio.toFixed(3) + ' 在 ±15% 内(D1 §6.2; 近账 ' +
        r.nearN + ' / 期望 ' + r.exp.toFixed(1) + ' = Σ advForestDensity × ' + r.area +
        ' 格; 保留区格 ' + r.koN + ' 不入期望)');
  }
});

test('W4-02 补缺: 480² 三扇回程门派生逐值(镜像 W1c-05 320² 形态; 重锚规则 = 离边距离不变、' +
    '沿边方向随内容平移 §2.2.2)', () => {
  const w = mkSizedWorld({size: 480});
  const G = JSON.parse(w.run('JSON.stringify(ADV_EDGE_GEOM.expeditionGates)'));
  assert.deepStrictEqual(G.desert, {px: 218, pz: 3, face: 'north'},
      '沙漠回程门(北缘): px = 58 + o480(218), 离边 pz=3 不变');
  assert.deepStrictEqual(G.snow, {px: 218, pz: 475, face: 'south'},
      '雪原回程门(南缘): pz = 155 + (480−160)(475), 离南缘 3 格不变——480² 派生此前无直接断言(拆解 §3.3 W4-02 补缺点)');
  assert.deepStrictEqual(G.swamp, {px: 474, pz: 230, face: 'east'},
      '沼泽回程门(东缘): x = 154 + (480−160)(474), 沿边 z = 70 + o(230)');
});

test('W1c-03 地形屏障(320²): advNewlandRim 脊峰=rimH / 带内缘与 rimW 处归零 / 门洞走廊归零 / core 与带内恒零 + 地表坡度 ≤1 行为锁', () => {
  const big = mkSizedWorld({size: 320});
  const rim = (x, z) => big.run('advNewlandRim(' + x + ',' + z + ')'); /* 实现前 ReferenceError */
  const N = big.run('ADV_NEWLAND');
  /* 北向脊形: 带内缘 z=24, e = z−24 ∈ (0, rimW]; 脊峰 e = rimW/2 */
  assert.strictEqual(rim(160, 24 + N.rimW / 2), N.rimH, '脊峰(环中部)高度 = rimH');
  assert.strictEqual(rim(160, 24 + 1), 0, '带内缘处归零(e→0)');
  assert.strictEqual(rim(160, 24 + N.rimW), 0, 'rimW 处归零(两侧可走, 不在带边界造断崖)');
  /* 门洞走廊: 四向门沿边 ± rimGap 内归零(homeGates 派生) */
  const gates = big.run('ADV_HOME_EDGE_GATES');
  assert.strictEqual(rim(gates.north.px, 24 + 1), 0, '北门走廊内归零');
  assert.strictEqual(rim(gates.north.px + N.rimGap, 24 + 1), 0, '北门走廊外缘仍归零');
  /* core 与带内恒零 */
  assert.strictEqual(rim(160, 160), 0, 'core 内恒零(160² 无新区逐字节不变的结构面)');
  assert.strictEqual(rim(160, 10), 0, '新带内恒零(带建场件 top 不受屏障影响)');
  /* 坡度红线钉(rim 自身序列, 蓝本 §4.6 原意): rim 沿采样线相邻差 ≤ 1
     ——条件 rimW ≥ 2·rimH 锁在 rim 公式层。丘体与 rim 的叠加值允许局部
     2 格差(两层各自的相邻差各 ≤1, 同向叠加即 2); 观感调优归 W1-3 回填。 */
  let maxStep = 0;
  for (let z = 25; z < 104; z++) {
    const r1 = rim(160, z);
    const r2 = rim(160, z + 1);
    maxStep = Math.max(maxStep, Math.abs(r2 - r1));
  }
  assert.ok(maxStep <= 1, 'rim 自身序列最大相邻差 ' + maxStep + ' > 1(坡度红线钉 rimW ≥ 2·rimH)');
});

/* ============ 段 F2: 屏障完整形态(W4-03; U3+U4 合稿 §2.5 表 RIM-F R1–R6) ============
   红测试面(拆解 §3.3 W4-03): A 组先红后绿——F-1 垭口升坡 / F-2 端头收坡 /
   F-3 坡脚平顺(全图四邻, 新区内部) / F-4 端头贴带(屏障带与带/核邻对) /
   F-5 补平项性质与 rimFoot=0 对照 / F-6 160² 零变化; E 组守门扩两条(源文本)。
   D 组护栏(现网已绿, 不为凑红去改): R1 480² 中段纯剖面 · R5 落点态同表 LAND-F
   (判法=落点盒盖住列地面顶, 三步判) · R6 落点两条线(判法照设计线
   probe-u3u4-corridor.cjs: 地面顶=自落点地面顶+1 向下找实心, 树冠单列不算地面)。
   断言钉性质不钉字面串(稿 §2.5 公式是参考, 实现自由; 字面剖面只在注释作夹具注记)。
   vm 纪律(conventions §7.1): 全图断言一律 vm 内一遍算完、只回计数与前几处样本
   (480² 全图逐格 23 万次跨域往返禁); 红因分类 §7.4——装具炸(ReferenceError)
   ≠断言红(AssertionError)。读 advHeightAt/advNewlandRim 高度权威, 不读方块。 */

function vmNewlandScan() {/* 全图邻对普查(vm 内一遍算完, JSON 安全值): badNew = 新区内部
   相邻高差>1 邻对(F-3/R4); badEdge = 屏障带内格与相邻带/核格高差>1 邻对(F-4/R3
   可观察面)。邻对 = 四邻, 每对数一次(+x 与 +z 两向)。 */
  const W = WORLD_W; const D = WORLD_D; const w = ADV_NEWLAND.rimW;
  const g = ADV_EDGE_GEOM;
  const inBand = (x, z) => z <= g.north.rect.z2 || z >= g.south.rect.z1 ||
      x <= g.west.rect.x2 || x >= g.east.rect.x1;
  const inNew = (x, z) => !advInCore(x, z) && !inBand(x, z);
  const rimZone = (x, z) => {
    const eN = z - (g.north.rect.z2 + 1); const eS = g.south.rect.z1 - z;
    const eW = x - (g.west.rect.x2 + 1); const eE = g.east.rect.x1 - x;
    return (eN > 0 && eN <= w) || (eS > 0 && eS <= w) ||
        (eW > 0 && eW <= w) || (eE > 0 && eE <= w);
  };
  const memo = Object.create(null);
  const h = (x, z) => {
    const k = x + ',' + z; return k in memo ? memo[k] : (memo[k] = advHeightAt(x, z));
  };
  let badNew = 0; let badEdge = 0;
  const s3 = []; const s4 = [];
  const note = (list, x, z, x2, z2) => {
    if (list.length < 5) list.push(x + ':' + z + '>' + x2 + ':' + z2);
  };
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      if (x + 1 < W && Math.abs(h(x, z) - h(x + 1, z)) > 1) {
        if (inNew(x, z) && inNew(x + 1, z)) {
          badNew++; note(s3, x, z, x + 1, z);
        } else if ((inNew(x, z) && rimZone(x, z) && !inNew(x + 1, z)) ||
            (inNew(x + 1, z) && rimZone(x + 1, z) && !inNew(x, z))) {
          badEdge++; note(s4, x, z, x + 1, z);
        }
      }
      if (z + 1 < D && Math.abs(h(x, z) - h(x, z + 1)) > 1) {
        if (inNew(x, z) && inNew(x, z + 1)) {
          badNew++; note(s3, x, z, x, z + 1);
        } else if ((inNew(x, z) && rimZone(x, z) && !inNew(x, z + 1)) ||
            (inNew(x, z + 1) && rimZone(x, z + 1) && !inNew(x, z))) {
          badEdge++; note(s4, x, z, x, z + 1);
        }
      }
    }
  }
  return {badNew: badNew, badEdge: badEdge, s3: s3, s4: s4};
}

function vmFootScan() {/* advNewlandFoot 全图普查: 值域 {m1:-1 格数, p1:+1 格数};
   bad = 值域外或落在补平域外(非新区/非屏障带/垭口格=走廊与东向主路两行)的非零格
   (F-5 的恒 0 界)。 */
  const W = WORLD_W; const D = WORLD_D; const w = ADV_NEWLAND.rimW; const gap = ADV_NEWLAND.rimGap;
  const g = ADV_EDGE_GEOM;
  const out = {m1: 0, p1: 0, bad: 0, samples: []};
  const inBand = (x, z) => z <= g.north.rect.z2 || z >= g.south.rect.z1 ||
      x <= g.west.rect.x2 || x >= g.east.rect.x1;
  const inNew = (x, z) => !advInCore(x, z) && !inBand(x, z);
  const rimZone = (x, z) => {
    const eN = z - (g.north.rect.z2 + 1); const eS = g.south.rect.z1 - z;
    const eW = x - (g.west.rect.x2 + 1); const eE = g.east.rect.x1 - x;
    return (eN > 0 && eN <= w) || (eS > 0 && eS <= w) ||
        (eW > 0 && eW <= w) || (eE > 0 && eE <= w);
  };
  const allowed = (x, z) => {
    if (!inNew(x, z) || !rimZone(x, z)) return false;
    const gt = g.homeGates; const o = g.east.openZ;
    if (z > g.north.rect.z2 && z <= g.north.rect.z2 + w && Math.abs(x - gt.north.px) <= gap) return false;
    if (z >= g.south.rect.z1 - w && z < g.south.rect.z1 && Math.abs(x - gt.south.px) <= gap) return false;
    if (x > g.west.rect.x2 && x <= g.west.rect.x2 + w && Math.abs(z - gt.west.pz) <= gap) return false;
    if (x >= g.east.rect.x1 && x < g.east.rect.x1 + w &&
        (Math.abs(z - gt.east.pz) <= gap || z === o[0] || z === o[1])) return false;
    return true;
  };
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const f = advNewlandFoot(x, z);
      if (f === -1) out.m1++; else if (f === 1) out.p1++; else if (f !== 0) {
        out.bad++; if (out.samples.length < 5) out.samples.push('range:' + x + ':' + z + '=' + f);
      }
      if (f !== 0 && !allowed(x, z)) {
        out.bad++; if (out.samples.length < 5) out.samples.push('domain:' + x + ':' + z + '=' + f);
      }
    }
  }
  return out;
}

function vmCorridorWalk(hx, hz) {/* 落点两条线(判法照设计线 probe-u3u4-corridor.cjs,
   稿 §3.5 第 5/6 条): 真实算式取落点, 落点盒盖住的每一列, 朝图内 15 格
   (k=0..14)与朝带 2 格; 地面顶 = 自落点地面顶+1 向下找第一块实心(树冠不算地面);
   返回每列线的相邻高差最大值与脚/头实心或水违例。 */
  const via = {north: 'snow', south: 'desert', west: 'swamp', east: 'town'};
  const out = {};
  const EPS = 1e-4;
  const solid = (id) => !!id && BLOCKS[id].solid !== false;
  const fluid = (id) => {
    const b = BLOCKS[id]; return !!id && !!b && b.fluid !== undefined && b.fluid !== false;
  };
  const cell = (x, z, g0) => {
    let gt = g0 + 1; while (gt > g0 - 6 && !solid(getBlock(x, gt, z))) gt--;
    const f1 = getBlock(x, gt + 1, z); const f2 = getBlock(x, gt + 2, z);
    return {dy: gt - g0, bad: (solid(f1) || solid(f2) || fluid(getBlock(x, gt, z)) || fluid(f1))};
  };
  for (const d of Object.keys(via)) {
    const p = advMapArriveAt(advHomeArriveGate(via[d]));
    const inx = d === 'east' ? -1 : (d === 'west' ? 1 : 0);
    const inz = d === 'north' ? 1 : (d === 'south' ? -1 : 0);
    const g0 = p.y - 1;
    const cols = [];
    for (let cx = Math.floor(p.x - hx + EPS); cx <= Math.floor(p.x + hx - EPS); cx++) {
      for (let cz = Math.floor(p.z - hz + EPS); cz <= Math.floor(p.z + hz - EPS); cz++) cols.push([cx, cz]);
    }
    const lines = [];
    for (let ci = 0; ci < cols.length; ci++) {
      const sx = cols[ci][0]; const sz = cols[ci][1];
      const inland = [];
      let maxStep = 0; let prev = null;
      const bad = [];
      for (let k = 0; k <= 14; k++) {
        const c = cell(sx + inx * k, sz + inz * k, g0);
        if (prev !== null && Math.abs(c.dy - prev) > maxStep) maxStep = Math.abs(c.dy - prev);
        prev = c.dy; inland.push(c.dy);
        if (c.bad) bad.push(k);
      }
      let bandStep = 0;
      const bandBad = []; const tops = [];
      for (let k2 = 1; k2 <= 2; k2++) {
        const c2 = cell(sx - inx * k2, sz - inz * k2, g0);
        tops.push(g0 + c2.dy);
        if (Math.abs(c2.dy) > bandStep) bandStep = Math.abs(c2.dy);
        if (c2.bad) bandBad.push(k2);
      }
      lines.push({col: [sx, sz], top0: g0 + inland[0], inland: inland, maxStep: maxStep,
        bad: bad, bandStep: bandStep, bandBad: bandBad, bandTops: tops});
    }
    out[d] = {land: [p.x, p.y, p.z], lines: lines};
  }
  return out;
}

test('W4-03 屏障三新槽守门(源文本): adventure-core 引 rimPass/rimEnd/rimFoot 各至少一处, maps-core 零引用', () => {
  const core = fs.readFileSync(path.join(ROOT, 'js/adventure-core.js'), 'utf8');
  const maps = fs.readFileSync(path.join(ROOT, 'js/adventure-maps-core.js'), 'utf8');
  for (const k of ['rimPass', 'rimEnd', 'rimFoot']) {
    assert.ok(core.indexOf('ADV_NEWLAND.' + k) >= 0,
        'js/adventure-core.js 须引槽 ADV_NEWLAND.' + k + '(参数从槽取, 不散落写死)');
  }
  for (const k of ['rimPass', 'rimEnd', 'rimFoot']) {
    assert.ok(maps.indexOf(k) < 0,
        'js/adventure-maps-core.js 零引用 ' + k + '(U3+U4 合稿 §2.7: 远征三图不接密度分带, 斜坡屏障只跟 rimW/rimH)');
  }
});

test('W4-03 D 组护栏 R1(480²): 屏障中段纯剖面逐格 = 0 1 1 2 2 2 3 3 3 2 2 2 1 1 0 0(表 RIM-F R1, 现网已绿锁)', () => {
  const big = mkSizedWorld({size: 480});
  const N = big.run('ADV_NEWLAND');
  const g = big.run('ADV_EDGE_GEOM');
  const px = g.homeGates.north.px;
  const mx = Math.min(px + 40, g.east.rect.x1 - 9); /* 中段: 离门轴与两端头都远 */
  const want = [0, 1, 1, 2, 2, 2, 3, 3, 3, 2, 2, 2, 1, 1, 0, 0];
  const got = [];
  for (let e = 1; e <= N.rimW; e++) got.push(big.run('advNewlandRim(' + mx + ',' + (g.north.rect.z2 + 1 + e) + ')'));
  assert.deepStrictEqual(got, want,
      '480² 北带中段纯剖面(e=1..16)须逐格 = 脊高 3 脊顶宽 3 的定稿剖面, 实测 ' + got.join(' '));
});

test('W4-03 D 组护栏 R5(320²/480²): 四向真实落点态同表 LAND-F + 记账线(地面顶 ≤ y26)', () => {
  /* 表 LAND-F(稿 §3.4): 320² 北/南/西 低 1(地面顶 y23)· 东平(门墩顶 y24);
     480² 北/南 高 2(地面顶 y26, 垭口走廊内)· 西 低 1 · 东平。判法三步:
     落点盒盖住的每一列取地面顶, 同态逐列核; 高 2 的前提 = 落点在走廊内(rim 0)。 */
  const want = {
    320: {north: 23, south: 23, west: 23, east: 24},
    480: {north: 26, south: 26, west: 23, east: 24},
  };
  /* G13b 红方裁决修测(2026-12-01): 480² 南落点家向石(S 稿 G.4 尖 (216,445)
     尖指北)骑在落点盒盖上, 石柱顶 27 对表 LAND-F 26——正是 U4「≥27 顶须
     回报设计线」的应报场景: 实测 27 在册, 设计线回报随 T-FOR-15 回执;
     石格列例外登记(其余列仍逐列核 26), 登记即视同已回报。 */
  const stoneTopExc = {480: {south: {'216,445': 27}}};
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    w.build('home');
    const hx = w.run('PLAYER.hx'); const hz = w.run('PLAYER.hz');
    const R = w.run('(' + vmCorridorWalk.toString() + ')(' + hx + ',' + hz + ')');
    for (const face of Object.keys(R)) {
      for (const l of R[face].lines) {
        const exc = stoneTopExc[size] && stoneTopExc[size][face] &&
            stoneTopExc[size][face][l.col[0] + ',' + l.col[1]];
        const wantTop = exc !== undefined ? exc : want[size][face];
        assert.strictEqual(l.top0, wantTop,
            size + '² ' + face + ' 落点盒盖柱 (' + l.col + ') 地面顶 ' + l.top0 +
            ' ≠ 表 LAND-F 态值 ' + wantTop + (exc !== undefined ? '(G13b 石格例外在册)' : ''));
        assert.ok(l.top0 <= (exc !== undefined ? 27 : 26),
            size + '² ' + face + ' 记账线: 地面顶 ' + l.top0 +
            ' ≥ y27 顶须回报设计线(U4)' + (exc !== undefined ? '(已登记=已回报 G13b)' : ''));
      }
      if (want[size][face] === 26) {
        const rimCell = R[face].lines.map((l) => w.run('advNewlandRim(' + l.col[0] + ',' + l.col[1] + ')'));
        for (const r of rimCell) {
          assert.strictEqual(r, 0, size + '² ' + face + ' 高 2 落点须在垭口走廊内(WA-15 前提), rim=' + r);
        }
      }
    }
  }
});

test('W4-03 D 组护栏 R6(320²/480²): 落点两条线——朝图内 15 格相邻高差≤1 无实心无水, 朝带 2 格可达(现网已绿锁)', () => {
  /* G13b/R-G11 红方裁决修测(2026-12-01): 三落点家向石(S 稿 G.4 南 (56,285)
     / N 稿 G.6 北 (60,-130) / W 稿西 (-122,72), t15 单源显式方向注记)是
     设计件, 尖+四臂恰落在到达线上——R-G11 路径家具口径同族(灯柱/路标石
     不受通廊约束): 石格脚/头实心豁免; 高差判据保留(实测尖格 dy=+1 合标,
     北尖 (220,30) k=4/5 即此格)。320² 落点床在世界外, 石格集出域零作用。 */
  const ARM_OFF = {E: [[-1, -1], [-2, -2], [-1, 1], [-2, 2]], W: [[1, -1], [2, -2], [1, 1], [2, 2]],
    S: [[-1, -1], [-2, -2], [1, -1], [2, -2]], N: [[-1, 1], [-2, 2], [1, 1], [2, 2]]};
  const DIRV = {north: [0, 1], south: [0, -1], west: [1, 0], east: [-1, 0]};
  for (const size of [320, 480]) {
    const o = (size - 160) / 2;
    const stoneCells = new Set();
    for (const [x, z, dir] of t15.WAYS) {
      if (!dir) continue; /* 三落点家向石 = 显式方向注记的三条 */
      stoneCells.add((x + o) + ',' + (z + o));
      for (const [ax, az] of ARM_OFF[dir]) stoneCells.add((x + ax + o) + ',' + (z + az + o));
    }
    const w = mkSizedWorld({size});
    w.build('home');
    const hx = w.run('PLAYER.hx'); const hz = w.run('PLAYER.hz');
    const R = w.run('(' + vmCorridorWalk.toString() + ')(' + hx + ',' + hz + ')');
    for (const face of Object.keys(R)) {
      for (const l of R[face].lines) {
        assert.ok(l.maxStep <= 1, size + '² ' + face + ' 落点盒盖柱 (' + l.col + ') 朝图内相邻高差 ' +
            l.maxStep + ' > 1(稿 §3.5 第 5 条); dy 序列 ' + l.inland.join(' '));
        const badLeft = l.bad.filter((k) => {
          const cx = l.col[0] + DIRV[face][0] * k; const cz = l.col[1] + DIRV[face][1] * k;
          return !stoneCells.has(cx + ',' + cz);
        });
        assert.strictEqual(badLeft.length, 0, size + '² ' + face +
            ' 朝图内脚/头两格有实心或水(第 5 条; 家向石格豁免 G13b/R-G11): k=' + badLeft.join(','));
        assert.ok(l.bandStep <= 1 && l.bandBad.length === 0,
            size + '² ' + face + ' 朝带 2 格相邻高差 ' + l.bandStep + ' 或有阻挡 ' + l.bandBad + '(第 6 条)');
      }
    }
  }
});

test('W4-03 F-1 垭口升坡(R2): 四向脊顶行沿边序列——走廊 0、走廊边外首格 ≤1、rimPass 格内单调升逐格差≤1、升到满高; 走廊宽 9(东 8)', () => {
  /* 参考算法字面注记(不作断言): 北向脊顶行自门轴 +9 → −9 = 3 3 2 2 1 0 0 0 0 0 0 0 0 0 1 2 2 3 3;
     东向(.5 门轴)自 +6 → −6 半格 = 1 0 0 0 0 0 0 0 0 0 0 1 2。钉性质: 走廊格 0;
     走廊边外第 1 格 ≤ 1(现网直切 = rimH 即红); 自走廊边起 rimPass 格内单调不降、
     逐格差 ≤ 1、至 rimPass 格 = rimH(升到满高)。 */
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    const N = w.run('ADV_NEWLAND');
    const g = w.run('ADV_EDGE_GEOM');
    const gt = g.homeGates;
    const rim = (x, z) => w.run('advNewlandRim(' + x + ',' + z + ')');
    const defs = {
      north: {axis: g.north.rect.z2 + 1 + (N.rimW >> 1), center: gt.north.px,
        at: (s, ax) => [Math.round(ax.center) + s, ax.axis], fixed: 'z'},
      south: {axis: g.south.rect.z1 - 1 - (N.rimW >> 1), center: gt.south.px,
        at: (s, ax) => [Math.round(ax.center) + s, ax.axis], fixed: 'z'},
      west: {axis: g.west.rect.x2 + 1 + (N.rimW >> 1), center: gt.west.pz,
        at: (s, ax) => [ax.axis, Math.round(ax.center) + s], fixed: 'x'},
      east: {axis: g.east.rect.x1 - 1 - (N.rimW >> 1), center: gt.east.pz,
        at: (s, ax) => [ax.axis, Math.round(ax.center) + s], fixed: 'x'},
    };
    for (const face of Object.keys(defs)) {
      const ax = defs[face];
      const val = (s) => {
        const [x, z] = ax.at(s, ax); return rim(x, z);
      };
      const center = Math.round(ax.center);
      /* 走廊格 0 + 走廊宽度(整数行计数) */
      let width = 0;
      for (let s = -N.rimGap - 1; s <= N.rimGap + 1; s++) {
        const dist = Math.abs(center + s - ax.center);
        if (dist <= N.rimGap) {
          width++; assert.strictEqual(val(s), 0,
              size + '² ' + face + ' 走廊格 s=' + s + ' 加高须 0(垭口不动物理落点区), 实测 ' + val(s));
        }
      }
      assert.strictEqual(width, face === 'east' ? 8 : 9,
          size + '² ' + face + ' 走廊宽度 ' + width + ' ≠ ' + (face === 'east' ? 8 : 9) + '(东 8 系 .5 门轴)');
      /* 升坡段: 自走廊边起 rimPass 格 */
      for (const side of [-1, 1]) {
        const seq = [];
        for (let k = 1; k <= N.rimPass; k++) seq.push(val(side * (N.rimGap + k)));
        assert.ok(seq[0] <= 1, size + '² ' + face + ' 走廊边外第 1 格加高 ' + seq[0] +
            ' > 1(现网路堑直切; R2 要贴着走廊边齐地渐进升坡)');
        for (let k = 1; k < seq.length; k++) {
          assert.ok(seq[k] - seq[k - 1] >= 0 && seq[k] - seq[k - 1] <= 1,
              size + '² ' + face + ' 垭口升坡序列 s=' + (side < 0 ? '-' : '+') + ' k=' + k +
              ' 处违反单调不降/逐格差≤1: ' + seq.join(' '));
        }
        assert.strictEqual(seq[seq.length - 1], N.rimH,
            size + '² ' + face + ' 自走廊边 rimPass 格内须升到满高 rimH, 序列 ' + seq.join(' '));
      }
    }
  }
});

test('W4-03 F-2 端头收坡(R3): 8 处环带端头——端头格 0、rimEnd 格内单调升逐格差≤1、升到满高', () => {
  /* 参考算法字面注记(不作断言): 自端头起 0..12 = 0 0 1 1 2 2 2 3 3 3 3 3 3。 */
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    const N = w.run('ADV_NEWLAND');
    const g = w.run('ADV_EDGE_GEOM');
    const rim = (x, z) => w.run('advNewlandRim(' + x + ',' + z + ')');
    const ends = [
      {face: '北带西端', ridge: g.north.rect.z2 + 1 + (N.rimW >> 1), from: g.west.rect.x2 + 1, dir: 1, fixed: 'z'},
      {face: '北带东端', ridge: g.north.rect.z2 + 1 + (N.rimW >> 1), from: g.east.rect.x1 - 1, dir: -1, fixed: 'z'},
      {face: '南带西端', ridge: g.south.rect.z1 - 1 - (N.rimW >> 1), from: g.west.rect.x2 + 1, dir: 1, fixed: 'z'},
      {face: '南带东端', ridge: g.south.rect.z1 - 1 - (N.rimW >> 1), from: g.east.rect.x1 - 1, dir: -1, fixed: 'z'},
      {face: '西带北端', ridge: g.west.rect.x2 + 1 + (N.rimW >> 1), from: g.north.rect.z2 + 1, dir: 1, fixed: 'x'},
      {face: '西带南端', ridge: g.west.rect.x2 + 1 + (N.rimW >> 1), from: g.south.rect.z1 - 1, dir: -1, fixed: 'x'},
      {face: '东带北端', ridge: g.east.rect.x1 - 1 - (N.rimW >> 1), from: g.north.rect.z2 + 1, dir: 1, fixed: 'x'},
      {face: '东带南端', ridge: g.east.rect.x1 - 1 - (N.rimW >> 1), from: g.south.rect.z1 - 1, dir: -1, fixed: 'x'},
    ];
    for (const e of ends) {
      const val = (k) => e.fixed === 'z' ? rim(e.from + e.dir * k, e.ridge) : rim(e.ridge, e.from + e.dir * k);
      assert.strictEqual(val(0), 0, size + '² ' + e.face + ' 端头格加高须 0(岭脚没入带), 实测 ' + val(0));
      const seq = [];
      for (let k = 1; k <= N.rimEnd; k++) seq.push(val(k));
      for (let k = 1; k < seq.length; k++) {
        assert.ok(seq[k] - seq[k - 1] >= 0 && seq[k] - seq[k - 1] <= 1,
            size + '² ' + e.face + ' 端头收坡 k=' + k + ' 违反单调不降/逐格差≤1: ' + seq.join(' '));
      }
      assert.strictEqual(seq[seq.length - 1], N.rimH,
          size + '² ' + e.face + ' 自端头 rimEnd 格内须升到满高, 序列 ' + seq.join(' '));
    }
  }
});

test('W4-03 F-3 坡脚平顺(R4, 320²/480²): 全图逐格四邻——两个格都在新区的邻对高差>1 = 0(读 advHeightAt)', () => {
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    const r = w.run('(' + vmNewlandScan.toString() + ')()');
    assert.strictEqual(r.badNew, 0, size + '² 新区内部相邻高差>1 邻对 ' + r.badNew +
        ' ≠ 0(现网直切 ' + (size === 320 ? 367 : 558) + ' 对; R4 要 1 格 1 格的台阶): 样本 ' + r.s3.join(' | '));
  }
});

test('W4-03 F-4 端头贴带(R3 可观察面, 320²/480²): 屏障带内格与相邻带/核格高差>1 的邻对 = 0', () => {
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    const r = w.run('(' + vmNewlandScan.toString() + ')()');
    assert.strictEqual(r.badEdge, 0, size + '² 屏障带与带/核相邻高差>1 邻对 ' + r.badEdge +
        ' ≠ 0(现网端头直面 ' + (size === 320 ? 71 : 72) + ' 对): 样本 ' + r.s4.join(' | '));
  }
});

test('W4-03 F-5 补平项性质: 值域 {1,0,1} + 补平域外恒 0 + 两询问序同值 + rimFoot=0 新上下文全图恒 0 且新区对数回升坡-only 读数 304', () => {
  /* 两种询问序各开一个上下文(顺序依赖在一个上下文里测不出, 拆解 §11);
     rimFoot=0 对照同样开新上下文再置(置在已建表的上下文里读到的是旧表)。 */
  const scanA = (() => {
    const w = mkSizedWorld({size: 320}); const f = w.run('advNewlandFoot(40, 32)'); /* 先问表内格 */
    return {first: f, foot: w.run('(' + vmFootScan.toString() + ')()')};
  })();
  const scanB = (() => {
    const w = mkSizedWorld({size: 320}); return {foot: w.run('(' + vmFootScan.toString() + ')()')};
  })();
  for (const [tag, r] of [['先问表内序', scanA.foot], ['直接整图序', scanB.foot]]) {
    assert.strictEqual(r.bad, 0, tag + ' 补平项违例(值域外或补平域外非零): ' + r.samples.join(' | '));
    assert.ok(r.m1 > 0 || r.p1 > 0, tag + ' 补平项全零(320² 须有升降动作, 参考做法动格约 311)');
  }
  assert.deepStrictEqual(scanA.foot, scanB.foot, '两种询问序的补平结果须逐值相同(确定性, 与询问先后无关)');
  /* rimFoot=0 降级开关: 全图恒 0 + F-3 回「只加两处升坡」读数(附录 C1: 304)+ F-4 仍 0 */
  const off = mkSizedWorld({size: 320});
  off.run('ADV_NEWLAND.rimFoot = 0');
  const footOff = off.run('(' + vmFootScan.toString() + ')()');
  assert.deepStrictEqual(footOff, {m1: 0, p1: 0, bad: 0, samples: []},
      'rimFoot=0 时补平项须全图恒 0(降级开关), 实测 ' + JSON.stringify(footOff));
  const scanOff = off.run('(' + vmNewlandScan.toString() + ')()');
  assert.strictEqual(scanOff.badNew, 304, 'rimFoot=0 时 320² 新区对数须回「只加两处升坡」读数 304(垭口边 16+坡脚 288), 实测 ' + scanOff.badNew);
  assert.strictEqual(scanOff.badEdge, 0, 'rimFoot=0 时端头贴带对仍须 0(R3 照留), 实测 ' + scanOff.badEdge);
});

test('W4-03 F-6 160² 零变化: advNewlandFoot 全图恒 0(屏障带为空, 不触发建表)', () => {
  const w = mkSizedWorld({size: 160});
  const r = w.run('(' + vmFootScan.toString() + ')()');
  assert.deepStrictEqual(r, {m1: 0, p1: 0, bad: 0, samples: []},
      '160² 补平项须全图恒 0(快照零漂移的结构面), 实测 ' + JSON.stringify(r));
});

/* ============ 段 G: 东向主路接东门(W1c-04; 跨区连接件) ============
   蓝本 §4.8: 链接段行装载期追加进 ADV_PATH 本身(仅 ADV_O.x > 0 时, 且在
   ADV_EDGE_GEOM 求值之后), 位置 = {x1: 东段行.x2 + 1 + o.x, x2:
   ADV_EDGE_GEOM.east.rect.x1 − 1, z1: 东段行.z1 + o.z, z2: 东段行.z2 + o.z}
   ——东段行 = ADV_PATH 里内容 {x1: 93, x2: 108, z1: 74, z2: 75} 那行。
   三个消费者零改动: advBuildPath(偶数格圆石贴地)、advTreeBlocked(禁区)、
   advLivestockHerdOk(避让)。需求线裁定(派令第三节): 默认档逐值不变——
   现存 46 格缺口(x 109..131 × z 74..75 两行)是现网既有状态, 记录不修;
   非默认档生成完整主路接东门。东带内由门前路接管(石砖, 非本卡口径)。
   红因口径: G1/G3/G4 AssertionError(现状链接段缺失); G2 现状绿(零变化锁)。 */

test('W1c-04 主路连续性(320²): 主路两行 z∈{74+o,75+o} x∈[109+o, east.rect.x1) 每列至少一格圆石', () => {
  const o = 80;
  const big = mkSizedWorld({size: 320});
  big.build('home');
  assert.strictEqual(big.oob().length, 0, '320² 全量建场越界写哨兵零命中');
  const x1 = 109 + o;
  const x2 = big.run('ADV_EDGE_GEOM.east.rect.x1') - 1; /* 链接段右端(蓝本公式) */
  const cells = big.cells(); const W = 320; const D = 320;
  const colHasCobble = (x, z) => {
    for (let y = 0; y < 48; y++) {
      if (cells[(y * D + z) * W + x] === 4) return true;
    }
    return false;
  };
  const gaps = [];
  for (let x = x1; x <= x2; x++) {
    if (!colHasCobble(x, 74 + o) && !colHasCobble(x, 75 + o)) gaps.push(x);
  }
  assert.strictEqual(gaps.length, 0,
      '主路链接段断口 ' + gaps.length + ' 列' + (gaps.length ? '(首 ' + gaps[0] + ' 末 ' + gaps[gaps.length - 1] + ')' : '') +
      '——跨区线性内容在平移与重锚后须延伸重接(蓝本 §4.8)');
});

test('W1c-04 160² 缺口回归锚: x∈[109,131] 主路两行无圆石(46 格现网既有状态, 记录不修; 零变化锁)', () => {
  const small = mkSizedWorld({size: 160});
  small.build('home');
  const cells = small.cells(); const W = 160; const D = 160;
  const cobbleCols = [];
  for (let x = 109; x <= 131; x++) {
    for (let z = 74; z <= 75; z++) {
      for (let y = 0; y < 48; y++) {
        if (cells[(y * D + z) * W + x] === 4) {
          cobbleCols.push(x + ',' + z);
          break;
        }
      }
    }
  }
  assert.strictEqual(cobbleCols.length, 0,
      '160² 缺口被填(默认档逐值不变红线; 东带门前路铺石砖 13 不属圆石 4)');
});

test('W1c-04 链接段结构锁(320²): ADV_PATH 追加行 {189, 287, 154, 155} 逐字段 + 160² 行数不变', () => {
  const big = mkSizedWorld({size: 320});
  const path = big.run('ADV_PATH');
  const o = 80;
  const link = path.filter((r) => r.z1 === 74 + o && r.z2 === 75 + o &&
      r.x1 === 109 + o && r.x2 === big.run('ADV_EDGE_GEOM.east.rect.x1') - 1);
  assert.strictEqual(link.length, 1,
      '链接段行恰一条(装载期追加进 ADV_PATH 本身, 消费者零改动)');
  const small = mkSizedWorld({size: 160});
  const path160 = small.run('ADV_PATH');
  assert.strictEqual(path160.filter((r) => r.z1 === 74 && r.z2 === 75 && r.x1 === 109).length, 0,
      '160² 无链接段行(o=0 不追加, 缺口原样)');
});

test('W1c-04 链接段树禁区行为(320²): advTreeBlocked 链接段抽样 === true(消费者零改动自动生效)', () => {
  const big = mkSizedWorld({size: 320});
  const samples = [[189, 154], [220, 154], [250, 155], [287, 155]];
  const got = samples.map(([x, z]) =>
    big.run('advTreeBlocked(' + x + ',' + z + ')'));
  assert.deepStrictEqual(got, [true, true, true, true],
      '链接段进树禁区(ADV_PATH 消费者 advTreeBlocked 零改动自动覆盖)');
});

/* ============ 段 H: 远征三图(W1c-05; 原子卡) ============
   蓝本 §4.9: 回程门进边缘几何权威(ADV_EDGE_BASE 加 expedition 一节,
   advEdgeGeom 输出 expeditionGates——清表 tw1-p2 已并入集成分支, 前置满足);
   三图内容表派生(temple/oasis/hut/lakes/pools/nests, advShift 系);
   gate 改派生(离边距离不变、沿边 + o, 规则与 home 门同一条);
   散列改 advContentRand + heightAt 传 org + mound 传 v.org + 沼泽树传 org;
   新区屏障用斜坡形(到世界缘距离 e < rimW: round(rimH × (1 − e/rimW)),
   门区压平圆内归零——须 ADV_O > 0 守卫, 160² 快照锁兜)。
   门位基准(160², 只许权威表与回归锚夹具): 沙漠 (58, 3, north) ·
   雪原 (58, 155, south) · 沼泽 (154, 70, east)。
   红因口径: H1/H2/H3/H6 AssertionError(现状门与表不随尺寸、散列吃世界
   坐标); H5 现状绿(160² 回归锚)。 */

test('W1c-05 expeditionGates 进边缘几何权威(320²): 三扇回程门派生逐值', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80; const D = 320; const W = 320;
  const G = big.run('ADV_EDGE_GEOM.expeditionGates'); /* 实现前 undefined */
  assert.deepStrictEqual(G.desert, {px: 58 + o, pz: 3, face: 'north'},
      '沙漠门(北缘 d3 along58): 离边距离不变、沿边 + o');
  assert.deepStrictEqual(G.snow, {px: 58 + o, pz: D - 5, face: 'south'},
      '雪原门(南缘 d4 along58)');
  assert.deepStrictEqual(G.swamp, {px: W - 6, pz: 70 + o, face: 'east'},
      '沼泽门(东缘 d5 along70)');
});

test('W1c-05 三图 gate 改派生(320²): gate 字段随尺寸走(现状字面量滞留 160 基准)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80; const D = 320; const W = 320;
  assert.deepStrictEqual(big.run('ADV_DESERT.gate'), {px: 58 + o, pz: 3, face: 'north'},
      '沙漠 gate 派生');
  assert.deepStrictEqual(big.run('ADV_SNOW.gate'), {px: 58 + o, pz: D - 5, face: 'south'},
      '雪原 gate 派生');
  assert.deepStrictEqual(big.run('ADV_SWAMP.gate'), {px: W - 6, pz: 70 + o, face: 'east'},
      '沼泽 gate 派生');
});

test('W1c-05 三图内容表派生(320²): POI 锚点随内容平移(现状字面量滞留)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  assert.strictEqual(big.run('ADV_DESERT.temple.cx'), 64 + o, '沙漠神殿 cx');
  assert.strictEqual(big.run('ADV_DESERT.temple.cz'), 40 + o, '沙漠神殿 cz');
  assert.strictEqual(big.run('ADV_DESERT.oasis[0].cx'), 28 + o, '绿洲 cx');
  assert.strictEqual(big.run('ADV_DESERT.nests[2].x'), 44 + o, '沙漠巢 x');
  assert.strictEqual(big.run('ADV_SNOW.hut.cx'), 40 + o, '雪屋 cx');
  assert.strictEqual(big.run('ADV_SNOW.lakes[1].cz'), 100 + o, '冰湖 cz');
  assert.strictEqual(big.run('ADV_SWAMP.hut.x'), 90 + o, '女巫小屋 x');
  assert.strictEqual(big.run('ADV_SWAMP.pools[3].cx'), 102 + o, '水洼 cx');
});

test('W1c-05 POI 采样列平移等价(320² vs 160²): 三图建场后采样列逐 y(散列与噪声内容坐标化)', () => {
  const spots = {
    desert: [[64, 40], [98, 96], [44, 108]],
    snow: [[40, 40], [92, 28]],
    swamp: [[90, 42], [102, 96]],
  };
  for (const scene of Object.keys(spots)) {
    const small = mkSizedWorld({size: 160});
    small.build(scene);
    const big = mkSizedWorld({size: 320});
    big.build(scene);
    const c160 = small.cells(); const cBig = big.cells();
    const o = 80;
    for (const [x, z] of spots[scene]) {
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * 160 + z) * 160 + x];
        const b2 = cBig[(y * 320 + z + o) * 320 + x + o];
        assert.strictEqual(b2, b1, scene + ' POI (' + x + ',' + z + ') y=' + y +
            ': 160²=' + b1 + ' 320²=' + b2 + '(散列/噪声须随内容平移协变)');
      }
    }
    assert.strictEqual(big.oob().length, 0, scene + ' 320² 建场越界写哨兵零命中');
  }
});

test('W1c-05 160² 三扇回程门回归锚: (58,3,N) / (58,155,S) / (154,70,E) 逐值(派生后仍同值; 零变化锁)', () => {
  const small = mkSizedWorld({size: 160});
  assert.deepStrictEqual(small.run('ADV_DESERT.gate'), {px: 58, pz: 3, face: 'north'},
      '沙漠门 160² 基准(权威表 expedition 节派生 = 旧字面量)');
  assert.deepStrictEqual(small.run('ADV_SNOW.gate'), {px: 58, pz: 155, face: 'south'},
      '雪原门 160² 基准');
  assert.deepStrictEqual(small.run('ADV_SWAMP.gate'), {px: 154, pz: 70, face: 'east'},
      '沼泽门 160² 基准');
  /* 段 B 的远征门锚(160² 字面夹具)与此条双保险, 不删 */
});

test('W1c-05 斜坡形屏障(320² 沙漠东缘): 缘区列顶中位抬升 ≥ 1(9 采样线中位, 门区走廊外)', () => {
  const big = mkSizedWorld({size: 320});
  big.build('desert');
  const rimW = big.run('ADV_NEWLAND.rimW');
  const rimH = big.run('ADV_NEWLAND.rimH');
  const W = 320; const D = 320;
  const cells = big.cells();
  const top = (x, z) => {
    for (let y = 47; y >= 0; y--) {
      if (cells[(y * D + z) * W + x]) return y;
    }
    return 0;
  };
  const diffs = [];
  for (let k = 0; k < 9; k++) {
    const z = 30 + k * 30; /* 9 线避开沙漠门区(北缘)与角区 */
    const nearEdge = top(W - 3, z); /* e = 2 */
    const inner = top(W - 4 - rimW, z); /* e = rimW + 3 */
    diffs.push(nearEdge - inner);
  }
  diffs.sort((a, b) => a - b);
  const median = diffs[4];
  assert.ok(median >= rimH - 2,
      '东缘 9 线列顶中位抬升 ' + median + ' < ' + (rimH - 2) +
      '(斜坡形屏障未生效; 各线读数 ' + diffs.join('/') + ')');
});

/* ============ 段 I: 下界 + 副本(W1c-06a; 原子卡) ============
   蓝本 §5 卡 06a + §4(下界/副本随核平移裁定): ADV_NETHER / ADV_DEN
   锚点平移(嵌套结构逐字段显式), 折线隧道与守卫布防随平移; 散列改
   advContentRand(下界熔岩/残骸、副本房散布/矿腔); advNetherBuild 出生
   区豁免阈值(160 基准 x,z<44, 回程门与落点区不铺熔岩)是世界坐标判据,
   须随 o 平移否则 320² 门区铺熔岩; ADV_DIMS 两行 spawn 已是权威表
   装载期派生(T-SEAM-05 迁入), 权威表平移后自动跟随——测试钉跟随链。
   门框几何(advPortalFrame z 平面门): 内口 (px+1, by+1, pz) = 紫色门面
   B_PORTAL, by = ground + 1。
   红因口径: I1..I6 AssertionError(锚点字面量滞留 / 散列吃世界坐标 /
   建场不随平移); I7 AssertionError(源文本 grep 命中 = 散列直调未退役)。 */

test('W1c-06a 下界锚点逐字段 + o(320²): portal/base 平移, ground 不动(现状字面量滞留)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  assert.strictEqual(big.run('ADV_NETHER.portal.px'), 24 + o, '回程门框 px');
  assert.strictEqual(big.run('ADV_NETHER.portal.pz'), 24 + o, '回程门框 pz');
  assert.strictEqual(big.run('ADV_NETHER.base.x'), 25.5 + o, '下界落点 x');
  assert.strictEqual(big.run('ADV_NETHER.base.z'), 30.5 + o, '下界落点 z');
  assert.strictEqual(big.run('ADV_NETHER.ground'), 20, '地面 y 不随平移(高度不是平移面)');
});

test('W1c-06a 副本锚点逐字段 + o(320²): 嵌套结构全平移, r/h/y 与数值参数不动(现状字面量滞留)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  assert.strictEqual(big.run('ADV_DEN.hall.cx'), 80 + o, '大厅 cx');
  assert.strictEqual(big.run('ADV_DEN.hall.cz'), 80 + o, '大厅 cz');
  assert.strictEqual(big.run('ADV_DEN.hall.r'), 14, '大厅半径不动');
  assert.strictEqual(big.run('ADV_DEN.gate.px'), 76 + o, '回程裂隙门 px');
  assert.strictEqual(big.run('ADV_DEN.gate.pz'), 69 + o, '回程裂隙门 pz');
  assert.strictEqual(big.run('ADV_DEN.chest.x'), 116 + o, '宝箱室箱 x');
  assert.strictEqual(big.run('ADV_DEN.chest.y'), 8, '宝箱室箱 y 不动');
  assert.strictEqual(big.run('ADV_DEN.chest.z'), 80 + o, '宝箱室箱 z');
  assert.strictEqual(big.run('ADV_DEN.base.x'), 80.5 + o, '进场落点 x');
  assert.strictEqual(big.run('ADV_DEN.base.z'), 92.5 + o, '进场落点 z');
  assert.strictEqual(big.run('ADV_DEN.altar.x'), 63 + o, '刷怪祭坛 x');
  assert.strictEqual(big.run('ADV_DEN.altar.z'), 28 + o, '刷怪祭坛 z');
  assert.strictEqual(big.run('ADV_DEN.boss.x'), 82 + o, '苦力怕王王座 x');
  assert.strictEqual(big.run('ADV_DEN.boss.z'), 37 + o, '苦力怕王王座 z');
  assert.strictEqual(big.run('ADV_DEN.loot.x'), 62 + o, '战利品箱 x');
  assert.strictEqual(big.run('ADV_DEN.loot.y'), 7, '战利品箱 y 不动');
  assert.strictEqual(big.run('ADV_DEN.loot.z'), 22 + o, '战利品箱 z');
  const rooms = big.run('ADV_DEN.rooms');
  const base = {
    nestA: {x1: 42, z1: 84, x2: 50, z2: 92, h: 5},
    nestB: {x1: 42, z1: 66, x2: 50, z2: 74, h: 5},
    mineA: {x1: 100, z1: 70, x2: 108, z2: 76, h: 5},
    mineB: {x1: 100, z1: 84, x2: 108, z2: 90, h: 5},
    chestR: {x1: 112, z1: 77, x2: 118, z2: 83, h: 4},
    bossR: {x1: 72, z1: 34, x2: 92, z2: 50, h: 8},
    altarR: {x1: 56, z1: 22, x2: 70, z2: 34, h: 5},
  };
  for (const key of Object.keys(base)) {
    const b = base[key]; const r = rooms[key];
    assert.ok(r, key + ' 行存在');
    assert.strictEqual(r.x1, b.x1 + o, key + ' x1');
    assert.strictEqual(r.z1, b.z1 + o, key + ' z1');
    assert.strictEqual(r.x2, b.x2 + o, key + ' x2');
    assert.strictEqual(r.z2, b.z2 + o, key + ' z2');
    assert.strictEqual(r.h, b.h, key + ' 房高不动');
  }
});

test('W1c-06a 隧道折线 + 守卫布防 + o(320²): 全点全条双域对比, type/y 不动(现状字面量滞留)', () => {
  const small = mkSizedWorld({size: 160});
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const t1 = small.run('ADV_DEN_TUNNELS'); const t2 = big.run('ADV_DEN_TUNNELS');
  assert.strictEqual(t2.length, 7, '七条折线');
  t1.forEach((line, i) => {
    assert.strictEqual(t2[i].length, line.length, '折线 ' + i + ' 点数一致');
    line.forEach((p, j) => {
      assert.deepStrictEqual(t2[i][j], [p[0] + o, p[1] + o],
          '折线 ' + i + ' 点 ' + j + ': 须 [x+o, z+o]');
    });
  });
  const g1 = small.run('ADV_DEN_GUARDS'); const g2 = big.run('ADV_DEN_GUARDS');
  assert.strictEqual(g2.length, g1.length, '守卫条数一致');
  g1.forEach((g, i) => {
    assert.strictEqual(g2[i].type, g.type, '守卫 ' + i + ' type 不动');
    assert.strictEqual(g2[i].x, g.x + o, '守卫 ' + i + ' x');
    assert.strictEqual(g2[i].z, g.z + o, '守卫 ' + i + ' z');
    assert.strictEqual(g2[i].hx, g.hx + o, '守卫 ' + i + ' 家锚 hx');
    assert.strictEqual(g2[i].hz, g.hz + o, '守卫 ' + i + ' 家锚 hz');
    assert.strictEqual(g2[i].y, g.y, '守卫 ' + i + ' y 不动');
  });
});

test('W1c-06a ADV_DIMS 两行 spawn 派生跟随(320²): 权威表平移后 spawn 自动 + o(现状权威表滞留)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const ns = big.run('ADV_DIMS.find((r) => r.id === "nether").spawn');
  assert.strictEqual(ns.x, 25.5 + o, '下界 spawn.x(派生自 ADV_NETHER.base)');
  assert.strictEqual(ns.z, 30.5 + o, '下界 spawn.z');
  assert.strictEqual(ns.y, 21, '下界 spawn.y = ground+1 不动');
  const ds = big.run('ADV_DIMS.find((r) => r.id === "den").spawn');
  assert.strictEqual(ds.x, 80.5 + o, '副本 spawn.x(派生自 ADV_DEN.base)');
  assert.strictEqual(ds.z, 92.5 + o, '副本 spawn.z');
  assert.strictEqual(ds.y, 7, '副本 spawn.y = ground+1 不动');
});

test('W1c-06a 下界建场跟随(320²): 新锚有门体旧锚无门 + 出生区豁免随 o(现状门滞留 24,24)', () => {
  const big = mkSizedWorld({size: 320});
  big.build('nether');
  const o = 80; const by = 21; /* ground+1 */
  const BP = big.run('B_PORTAL');
  const cells = big.cells(); const W = 320; const D = 320;
  const at = (x, y, z) => cells[(y * D + z) * W + x];
  assert.strictEqual(at(24 + o + 1, by, 24 + o), BP,
      '新锚内口 (25+o, 21, 24+o) 须为紫色门面(门框随 portal 平移)');
  assert.strictEqual(at(25, by, 24), 0, '旧锚 (25, 21, 24) 空气(门已随 o 平移)');
  assert.strictEqual(at(24, by, 24), 0, '旧锚 (24, 21, 24) 空气');
  assert.strictEqual(big.oob().length, 0, '320² 下界建场越界写哨兵零命中');
});

test('W1c-06a 两维建场内容采样等价(320² vs 160²): 熔岩/残骸/矿腔/掏空逐 y(散列内容坐标化)', () => {
  const spots = {
    nether: [[60, 60], [100, 20], [20, 100], [50, 50], [90, 110]],
    den: [[104, 73], [104, 87], [80, 80], [46, 88], [63, 28]],
  };
  for (const scene of Object.keys(spots)) {
    const small = mkSizedWorld({size: 160});
    small.build(scene);
    const big = mkSizedWorld({size: 320});
    big.build(scene);
    const c160 = small.cells(); const cBig = big.cells();
    const o = 80;
    for (const [x, z] of spots[scene]) {
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * 160 + z) * 160 + x];
        const b2 = cBig[(y * 320 + z + o) * 320 + x + o];
        assert.strictEqual(b2, b1, scene + ' (' + x + ',' + z + ') y=' + y +
            ': 160²=' + b1 + ' 320²=' + b2 + '(散列与掏空须随内容平移协变)');
      }
    }
    assert.strictEqual(big.oob().length, 0, scene + ' 320² 建场越界写哨兵零命中');
  }
});

test('W1c-06a 建场散列直调退役(源文本): 建场函数体零 SceneKit.rand( 直调(改 advContentRand)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/adventure-dims-core.js'), 'utf8');
  const hits = [];
  src.split('\n').forEach((l, i) => {
    const t = l.trim();
    if (t.startsWith('/*') || t.startsWith('*') || t.startsWith('//')) return;
    if (!/^[a-z_]/.test(t)) return; /* 语句行首=小写关键字/标识符; 块注释中段行(如「(SceneKit.rand... 同 advDenMineRoom 口径」)以标点开头, 排除 */
    if (/SceneKit\.rand\(/.test(l)) hits.push('L' + (i + 1) + ': ' + t);
  });
  assert.strictEqual(hits.length, 0,
      '建场散列须改 advContentRand(直调吃世界坐标不平移): ' + hits.join(' | '));
});

/* ============ 段 J: 小镇(W1c-06b; 原子卡) ============
   蓝本 §4.9 五缝(同一提交): ① op 执行器帧——townConsumeOp 入口给 op 的
   x/z 加 o(fill/recolor: x1/z1/x2/z2; tree/scrub/place/spinner: x/z;
   spinnerOf 同步; tree/scrub 传 org), TOWN_MAP/townBuildSteps/
   townAssemblyOps 零改动 → op 流源保持内容坐标(49 号零变化锁), 平移
   证据取建场块分布端到端等价(50 号; 蓝本红文「捕获 townConsumeOp 入参」
   在装具下不可重绑定函数声明, 以源数据零变化 + 建场平移双断言覆盖该
   口径——若平移误落在源, 49 号红; 若漏平移, 50 号红); ② 出生——
   townSpawnIntent + o, 镇行 spawn 自动; ③ 保护判据——townProtectedAt
   入口世界坐标换内容坐标, ADV_O typeof 守卫(town-map-core 保持零依赖,
   town-map 同名单测装具不装 adventure-core); ④ NPC 站位——
   TOWN_NPC_ANCHORS 装载期平移(该文件排 adventure-core 之后; 装具本卡
   扩面载入, 双域读表断言); ⑤ 回程线——ADV_TOWN_RETURN_Z = 132 + o
   (modes/adventure.js 不在装具链, 断言取源文本派生形态, 段 B 基线夹具
   按段头预告同步迁移)。
   红因口径: 49 号现状绿(零变化锁); 50..54 与段 B 迁移条 AssertionError
   (执行器不平移 / 出生字面滞留 / 保护判据不平移 / 锚表滞留 / 回程线
   字面滞留)。 */

test('W1c-06b op 流源零变化锁(320²): townAssemblyOps 前 6 条仍内容坐标(平移在执行器不在源)', () => {
  const big = mkSizedWorld({size: 320});
  const head = big.run('townAssemblyOps(townBuildSteps())').slice(0, 6);
  assert.deepStrictEqual(head, [
    {op: 'fill', x1: 32, y1: 0, z1: 32, x2: 127, y2: 20, z2: 127, id: 3},
    {op: 'fill', x1: 32, y1: 21, z1: 32, x2: 127, y2: 23, z2: 127, id: 2},
    {op: 'fill', x1: 32, y1: 24, z1: 32, x2: 127, y2: 24, z2: 127, id: 1},
    {op: 'fill', x1: 66, y1: 24, z1: 66, x2: 93, y2: 24, z2: 93, id: 17},
    {op: 'fill', x1: 66, y1: 24, z1: 44, x2: 75, y2: 24, z2: 56, id: 41},
    {op: 'fill', x1: 66, y1: 24, z1: 44, x2: 75, y2: 24, z2: 44, id: 58},
  ], 'op 流源保持 TOWN_MAP 内容坐标(布局权威零改动; 平移发生在 townConsumeOp 入口帧)');
});

test('W1c-06b 镇建场平移等价(320² vs 160²): core 域采样网格逐 y(执行器帧平移端到端)', () => {
  const small = mkSizedWorld({size: 160});
  small.build('town');
  const big = mkSizedWorld({size: 320});
  big.build('town');
  const c160 = small.cells(); const cBig = big.cells();
  const o = 80;
  for (let x = 32; x <= 127; x += 11) {
    for (let z = 32; z <= 127; z += 11) {
      for (let y = 0; y < 48; y++) {
        const b1 = c160[(y * 160 + z) * 160 + x];
        const b2 = cBig[(y * 320 + z + o) * 320 + x + o];
        assert.strictEqual(b2, b1,
            'town (' + x + ',' + z + ') y=' + y + ': 160²=' + b1 + ' 320²=' + b2 +
            '(执行器帧须给 op 的 x/z 加 o)');
      }
    }
  }
  assert.strictEqual(big.oob().length, 0, '320² 镇建场越界写哨兵零命中');
});

test('W1c-06b 出生意图 + 镇行 spawn + o(320²): spawn 锚随核平移(现状字面滞留)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const s = big.run('townSpawnIntent()');
  assert.strictEqual(s.x, 79 + o, '出生意图 x');
  assert.strictEqual(s.z, 112 + o, '出生意图 z');
  assert.strictEqual(s.y, 25, '出生意图 y = 锚 y+1 不动');
  assert.strictEqual(s.yaw, 0, '出生意图 yaw 不动');
  const ts = big.run('ADV_DIMS.find((r) => r.id === "town").spawn');
  assert.strictEqual(ts.x, 79 + o, '镇行 spawn.x');
  assert.strictEqual(ts.z, 112 + o, '镇行 spawn.z');
  assert.strictEqual(ts.y, big.run('TOWN_MAP.core.groundY') + 1, '镇行 spawn.y = core.groundY+1 不动');
});

test('W1c-06b 保护判据平移等价(320² vs 160²): townProtectedAt(x+o,y,z+o) 采样网格(入口换内容坐标)', () => {
  const small = mkSizedWorld({size: 160});
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const gy = small.run('TOWN_MAP.core.groundY');
  const pts = [];
  for (let x = 30; x <= 129; x += 7) {
    for (let z = 30; z <= 129; z += 7) pts.push([x, z]);
  }
  for (const y of [gy, gy + 1]) {
    /* run 只渡数据不渡函数(JSON 往返), 批量表达式一次求值整张采样网格 */
    const e1 = '[' + pts.map(([x, z]) => 'townProtectedAt(' + x + ',' + y + ',' + z + ')').join(',') + ']';
    const e2 = '[' + pts.map(([x, z]) => 'townProtectedAt(' + (x + o) + ',' + y + ',' + (z + o) + ')').join(',') + ']';
    const r1 = small.run(e1); const r2 = big.run(e2);
    pts.forEach(([x, z], i) => {
      assert.strictEqual(r2[i], r1[i],
          'protectedAt (' + x + ',' + y + ',' + z + '): 160²=' + r1[i] +
          ' 320²(x+o,z+o)=' + r2[i] + '(入口须换内容坐标后走原字面量)');
    });
  }
});

test('W1c-06b NPC 站位 + o(320² vs 160²): TOWN_NPC_ANCHORS 装载期平移(逐行逐航点)', () => {
  const small = mkSizedWorld({size: 160});
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const a1 = small.run('TOWN_NPC_ANCHORS'); const a2 = big.run('TOWN_NPC_ANCHORS');
  assert.strictEqual(a2.length, a1.length, '锚行数一致');
  a1.forEach((row, i) => {
    const r2 = a2[i];
    assert.strictEqual(r2.id, row.id, '锚 ' + row.id + ' id 不动');
    assert.strictEqual(r2.npcId, row.npcId, '锚 ' + row.id + ' npcId 不动');
    assert.strictEqual(r2.waypoints.length, row.waypoints.length, '锚 ' + row.id + ' 航点数一致');
    row.waypoints.forEach((w, j) => {
      assert.strictEqual(r2.waypoints[j].x, w.x + o, '锚 ' + row.id + ' 航点 ' + j + ' x');
      assert.strictEqual(r2.waypoints[j].z, w.z + o, '锚 ' + row.id + ' 航点 ' + j + ' z');
      assert.strictEqual(r2.waypoints[j].y, w.y, '锚 ' + row.id + ' 航点 ' + j + ' y 不动');
      assert.strictEqual(r2.waypoints[j].face, w.face, '锚 ' + row.id + ' 航点 ' + j + ' face 不动');
    });
  });
});

test('W1c-06b 回程线随核平移(源文本): ADV_TOWN_RETURN_Z 声明 132 + 派生(modes/adventure.js 不在装具链)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');
  const line = src.split('\n').find((l) => l.indexOf('const ADV_TOWN_RETURN_Z') >= 0);
  assert.ok(line, 'ADV_TOWN_RETURN_Z 声明在位');
  assert.ok(/const ADV_TOWN_RETURN_Z = 132 \+ \S/.test(line),
      '回程线须 132 + o 派生, 现状字面量: ' + line.trim());
});

/* ============ 段 K: 建造模式(W1c-07; 原子卡) ============
   蓝本 §4.11 垫片帧(换原语名不换字面量): build.js 加模块级 bfX/bfZ 偏移与
   bFill/bPut 垫片(场景函数与 prop 助手内 SceneKit.fill/setBlockRaw 机械改名),
   buildLoadScene/buildResetScene 进 loadScene 回调前设 bfX/bfZ = PHASE1_CENTER
   −64(320² = 80 = o; 160² 恒 0 逐字节同旧); 野树判据 hashRand(x+53, z+91)
   与保护矩形判断改内容坐标、SceneKit.tree 传 org; 出生 buildSpawnAt 加偏移;
   replay 前复位偏移(重放的是存档世界坐标; 开发档内存档自洽)。
   红因口径: 三条全 AssertionError(场景字面量滞留世界坐标 / 出生无偏移 /
   野树判据吃世界坐标)。160² 零变化锁由段 A 两场景 sha256 延续, 不重。 */

test('W1c-07 两场景结构锚点采样等价(320² vs 160²): 门洞/屋顶/楼梯/烟囱 8 锚格逐格同 id', () => {
  const o = 80;
  const anchors = {
    house: [[62, 22, 69], [66, 26, 63], [57, 36, 60], [57, 25, 60]],
    basement: [[63, 25, 84], [60, 28, 35], [54, 18, 74], [61, 18, 67]],
  };
  for (const scene of Object.keys(anchors)) {
    const small = mkSizedWorld({size: 160});
    small.build(scene);
    const big = mkSizedWorld({size: 320});
    big.build(scene);
    const c160 = small.cells(); const cBig = big.cells();
    for (const [x, y, z] of anchors[scene]) {
      const b1 = c160[(y * 160 + z) * 160 + x];
      const b2 = cBig[(y * 320 + z + o) * 320 + x + o];
      assert.strictEqual(b2, b1, scene + ' 锚 (' + x + ',' + y + ',' + z + '): 160²=' + b1 +
          ' 320²(x+o,z+o)=' + b2 + '(场景字面量须经垫片随核平移)');
    }
    assert.strictEqual(big.oob().length, 0, scene + ' 320² 建场越界写哨兵零命中');
  }
});

test('W1c-07 场景出生点 + o(320²): buildSpawnAt 落位随核平移(现状无偏移)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  big.build('house');
  big.run('buildSpawnAt(BUILD_SCENES.find((s) => s.id === "house"))');
  const s = JSON.parse(big.run('JSON.stringify({x: pos.x, y: pos.y, z: pos.z})'));
  assert.strictEqual(s.x, 63.5 + o, '出生 x = 63.5 + o');
  assert.strictEqual(s.z, 66.5 + o, '出生 z = 66.5 + o');
  assert.strictEqual(s.y, 21, '出生 y 不动');
});

test('W1c-07 野树平移等价(320² vs 160²): 内容核重叠区逐棵平移等价, 环带树仅在新区(T-W12 修后语义)', () => {
  /* T-W12 裁决: 旧断言全集 deepEqual 只在旧恒假(两尺寸空集)时空洞绿;
     野树回归后 320² 集合 = 内容核平移树 ∪ 环带新区树(W1c-07「新区复用
     现有生成规则」合法有树, 密度同判据 1.2%)。平移等价的真意图 = 判据
     吃内容坐标 → 重叠内容区 [0,160)² 折算后逐棵一致, 且判据若漂回世界
     坐标则子集关系破坏 — 以「160² 全集 ⊆ 320² 折算集 + 核区外条目全在
     环带」双断言锁之。 */
  const LOG = 5; /* SceneKit.tree 干材 id(scene-kit tree 干基 setBlockRaw id5, 干基 y=grassY+1) */
  const collect = (w, size, ox) => {
    const cells = w.cells(); const out = [];
    for (let x = 0; x < size; x++) {
      for (let z = 0; z < size; z++) {
        if (cells[(21 * size + z) * size + x] === LOG) out.push((x - ox) + ',' + (z - ox));
      }
    }
    return out.sort();
  };
  const small = mkSizedWorld({size: 160});
  small.build('house');
  const big = mkSizedWorld({size: 320});
  big.build('house');
  const s1 = collect(small, 160, 0);
  const s2 = collect(big, 320, 80);
  const s2set = new Set(s2);
  const inCore = (key) => {
    const [cx, cz] = key.split(',').map(Number);
    return cx >= 0 && cx < 160 && cz >= 0 && cz < 160;
  };
  const missing = s1.filter((k) => !s2set.has(k));
  assert.strictEqual(missing.length, 0,
      '160² 野树全集须逐棵平移出现在 320²(判据吃内容坐标; 失配首棵 ' +
      (missing[0] || '无') + '; 160² ' + s1.length + ' 棵)');
  const outCore = s2.filter((k) => !inCore(k));
  assert.strictEqual(s2.length, s1.length + outCore.length,
      '320² 集合 = 核平移树 + 环带树, 无第三类(核区 ' + (s2.length - outCore.length) +
      ' vs 160² ' + s1.length + ')');
  assert.ok(outCore.length > 0,
      '环带新区应有野树(新区复用生成规则, 修后实测 ' + outCore.length + ' 棵)');
});

/* ============ 段 L: W1c-10 回家落点贴地(补卡; 票面 T-W1c 补卡节, 需求线 2026-11-26) ============
   **真算式口径(2026-11-26 函数归属急核订正)**: 回家落点权威 = advMapArriveAt
   (js/adventure-maps-core.js, ADV_GATE_FACE 查表 + 门心内推 2.5 + y 恒
   ADV_GROUND+1), 回家链 = advHomeArriveGate(来向图) 复用之(maps-core L646,
   壳层 L3088「进界唯一出口」); advPortalExit 是下界往返出口记账(js/adventure-core.js,
   壳 L3161/L2757), **不是**回家落点算式——本段早期版本误钉后者, 全部重写。
   来向映射(ADV_EDGE_DIR_MAP 反查): snow→north / desert→south / swamp→west /
   town→east; 真落点 320²: (140.5,25,26)/(136.5,25,286)/(34,25,152.5)/(314.5,25,155)。
   修法 = 落点算出后重新贴地/向上找最近合法位(脚头两格空); 不改水平逻辑;
   不碰分带生成参数、不碰兜底弹出段。
   红因口径: 58/60/63 AssertionError(480² 北/南真落点 (220.5,25,26)/(216.5,25,446)
   脚头四格实心 id2/1 + physics 一帧兜底弹 +2 + 质量层态值非表达标);
   59/61/62 现状绿(零变化锁: 320² 四门全合法恒等、西门沿边地形统计不变、
   五态绝对账 5/49·8/49 与票面一致——两口径下地形统计皆不变)。
   质量层条四终版(需求线 + WA-15): 八落点盖格较差 ∈ {平, 低1, 高1} 或走廊内
   高2+, 埋/水/低2− 为零; 预期 320² [低1,低1,低1,平]、480² [高2走廊内,高2走廊内,
   低1,平]。 */

test('W1c-10 八落点矩阵可站立(真算式 advMapArriveAt, 四门×两尺寸, 盒较差判准): 零埋零水(现状 480² 北/南埋 2)', () => {
  const via = {north: 'snow', south: 'desert', west: 'swamp', east: 'town'}; /* 来向图(ADV_EDGE_DIR_MAP 反查) */
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    w.build('home');
    const hx = w.run('PLAYER.hx'); const hz = w.run('PLAYER.hz');
    for (const face of ['north', 'south', 'west', 'east']) {
      const ex = JSON.parse(w.run('JSON.stringify(advMapArriveAt(advHomeArriveGate("' +
          via[face] + '")))'));
      const cells = w.cells(); const fy = Math.floor(ex.y);
      const at = (gx, y, gz) => cells[(y * size + gz) * size + gx];
      const bad = [];
      for (let gx = Math.floor(ex.x - hx); gx <= Math.floor(ex.x + hx); gx++) {
        for (let gz = Math.floor(ex.z - hz); gz <= Math.floor(ex.z + hz); gz++) {
          if (at(gx, fy, gz) !== 0 || at(gx, fy + 1, gz) !== 0) {
            bad.push('(' + gx + ',' + fy + '/' + (fy + 1) + ',' + gz + ')=' +
                at(gx, fy, gz) + '/' + at(gx, fy + 1, gz));
          }
        }
      }
      assert.strictEqual(bad.length, 0, size + '² ' + face + ' 真落点 (' + ex.x + ',' + ex.y + ',' + ex.z +
          ') 盒盖格有埋/水(较差一格判准): ' + bad.join(' | '));
    }
  }
});

test('W1c-10 320² 四门落点恒等(真算式基线): y 恒 25 + 水平逐字节(四门全合法, 贴地须恒等)', () => {
  const via = {north: 'snow', south: 'desert', west: 'swamp', east: 'town'};
  const w = mkSizedWorld({size: 320});
  w.build('home');
  const base = {
    north: [140.5, 25, 26], south: [136.5, 25, 286],
    west: [34, 25, 152.5], east: [314.5, 25, 155],
  };
  for (const face of Object.keys(base)) {
    const ex = JSON.parse(w.run('JSON.stringify(advMapArriveAt(advHomeArriveGate("' +
        via[face] + '")))'));
    const [bx, by, bz] = base[face];
    assert.strictEqual(ex.x, bx, face + ' 落点 x 恒等(基线 ' + bx + ', 水平查表不得变化)');
    assert.strictEqual(ex.y, by, face + ' 落点 y 恒等(已合法落点贴地须为恒等操作)');
    assert.strictEqual(ex.z, bz, face + ' 落点 z 恒等(基线 ' + bz + ')');
  }
});

test('W1c-10 落点不依赖兜底弹出(480² 北/南真算式): physics 三帧 y 稳定(现状一帧弹 +2)', () => {
  const via = {north: 'snow', south: 'desert'};
  const w = mkSizedWorld({size: 480});
  w.build('home');
  for (const face of ['north', 'south']) {
    const ex = JSON.parse(w.run('JSON.stringify(advMapArriveAt(advHomeArriveGate("' +
        via[face] + '")))'));
    w.run('(pos.x = ' + ex.x + ', pos.y = ' + ex.y + ', pos.z = ' + ex.z +
        ', vel.x = 0, vel.y = 0, vel.z = 0, flyMode = false, onGround = false, yaw = 0, "set")');
    for (let f = 0; f < 3; f++) {
      w.run('(typeof keys === "undefined" && (keys = {}), ' +
          'typeof touchMove === "undefined" && (touchMove = {x: 0, y: 0}), ' +
          'typeof touchSprint === "undefined" && (touchSprint = false), physics(0.016))');
    }
    const y3 = w.run('pos.y');
    assert.strictEqual(y3, ex.y, face + ' 真落点 physics 三帧后 y=' + y3 + ' ≠ 落点 y ' + ex.y +
        '(依赖兜底弹出段 = 落点本身不可站立)');
  }
});

test('W1c-10 西门沿边落点盒较差序列基线不变(320²/480² ±24, 真算式盒): 修补不得改变地形统计', () => {
  /* 基线留痕(红方重取 2026-11-28, W4-03 屏障完整形态): 320² 基线自 W4-03 起含
     垭口沿边升坡——走廊边外第 1 格(dz=+3, pos 27)的 x34 列顶由 25(埋级)降至 24,
     该位 99 → 23, 恰一位变化; 480² 逐位不变。旧值(路堑直切)该位为 99。
     判法一字未动; 变化原因 = 设计上要改地形(U3+U4 合稿 §2.5 R2), 非事故。
     〔T-FOR-16 面演化回填(返工适配 2026-12-01)〕480² dz=+2/+3 两位 99→24:
     x34 列(34,234)/(34,235) 列顶原 30 = 远圈带散布树冠叶(y29..30, 根干柱
     (36,235) advNewlandBand==='far' 实证), 经 ADV_NEWLAND.tree.far
     0.0008→0.0004 密度槽整棵回撤——粗 top() 不分树柱/地形, 撤树后列顶落地
     表 24 读作「平」; 世界字节差分仅 7>0 叶格, 地形零变化(本测「修补不得
     改变地形统计」本义未破, 属密度槽合法效应面溢入, fbadc47 同款回填)。
     320² 逐位不变。
     〔D1-impl-2 重定基线(2026-12-02, D1 林相)〕480² 序列 dz=−21..−17 五位 22 → 99: 该五行
     x=33/34 两列粗 top() 由地形顶 22/23:1 变成桦叶 29/30:99——D1 §4.1 ① 白桦出现(橡 100% →
     橡 70 / 桦 30), 西缘远圈一棵散布桦树(R3 西向表桦 0.4)的冠盖住了列顶, 粗 top() 读作埋级。
     地形账(剥掉树叶再取顶)新旧逐位相等 {低2 28, 埋 21}, 窗内零地形件(邻近平盘/flats 全空)
     ——不是地形件压窗, 本测「修补不得改变地形统计」本义未破; 320² 逐位不变。 */
  const base = {
    320: [22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22,
      22, 22, 23, 23, 23, 23, 23, 23, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
      99, 99, 99, 99, 99, 99, 99, 99, 99],
    480: [22, 22, 22, 99, 99, 99, 99, 99, 23, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 23,
      23, 23, 23, 23, 23, 24, 24, 24, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
      99, 99, 99, 99, 99, 99, 99, 99, 99],
  };
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    w.build('home');
    const g = w.run('ADV_EDGE_GEOM.homeGates.west');
    const cells = w.cells();
    const top = (x, z) => {
      for (let y = 47; y >= 0; y--) {
        if (cells[(y * size + z) * size + x]) return y;
      }
      return 0;
    };
    const seq = [];
    for (let dz = -24; dz <= 24; dz++) {
      const z = g.pz + 2.5 + dz;
      let bad = 0;
      for (let gx = 33; gx <= 34; gx++) {
        for (let gz = Math.floor(z - 0.3); gz <= Math.floor(z + 0.3); gz++) {
          bad = Math.max(bad, top(gx, gz) >= 25 ? 99 : 24 - top(gx, gz));
        }
      }
      seq.push(bad === 99 ? 99 : 24 - bad);
    }
    assert.deepStrictEqual(seq, base[size],
        size + '² 西门沿边真落点盒较差序列须与修补前基线逐位一致(地形统计零变化)');
  }
});

test('W1c-10 西门沿边五态绝对账(权威口径: 盒较差一格, ±24 窗以现锚为中心): 320² 达标 6/49 · 480² 达标 8/49', () => {
  /* design-lead §7.2/LANDING 权威判准(真算式落点盒重测 2026-11-26): 每沿边位
     落点盒 = advMapArriveAt 内推位(x 盖 px+2/px+3 两列, z 单列)较差定态;
     劣度 平(顶24)=0 < 低1(23) < 低2(22) < …, 顶 ≥ 25 = 埋级; 达标 = 较差 ∈
     {平, 低 1}。现状绿 = 零变化锁: 修补只改落点选取, 五态账是地形统计。
     实测(红方主, 真算式盒, 2026-11-26): 320² {低1:5, 低2:22, 埋:22} = 5/49 达标;
     480² {平:1, 低1:7, 低2:18, 埋:23} = 8/49 达标——达标数与票面一致
     (低2/埋分布较旧单列口径微移, 票面背景账句已按需求线订正)。
     **基线重取(红方, 2026-11-28, W4-03 屏障完整形态)**: 垭口沿边升坡让开路堑壁,
     dz=+3 位 x34 列顶 25 → 24, 320² {平0, 低1 6, 低2 22, 埋 21} = 6/49; 480² 不变。
     票面 T-W1c 补卡验收条五的对表值「320² 西 5/49」此后读作 6/49(Q14 指针)。
      〔T-FOR-16 面演化回填(返工适配 2026-12-01)〕480² {平3, 低1 7, 低2 18, 埋 21}
      = 8/49 达标数不变: dz=+2/+3 两位埋→平, 源 = 远圈带散布树冠(根干柱
      (36,235) band 为 far 实证)经 ADV_NEWLAND.tree.far 0.0008→0.0004 密度槽
      整棵回撤, 粗 top() 撤树后读作地表「平」——地形字节零变化, 密度槽合法
      效应面溢入(fbadc47 同款回填); 320² 不变。
      〔D1-impl-2 重定基线(2026-12-02, D1 林相)〕480² {平3, 低1 7, 低2 13, 埋 26} = 达标数
      不变: dz=−21..−17 五位低2 → 埋, 源 = 西缘远圈散布桦树的冠叶(id 99, y29/30)盖住
      x=33/34 列顶, 粗 top() 读作埋级——D1 §4.1 ① 白桦出现的林相效应面溢入, 与上枚序列钉
      同源; 地形账新旧相等、窗内零地形件; 320² 不变。 */
  const want = {
    320: {ping: 0, di1: 6, di2: 22, mai: 21},
    480: {ping: 3, di1: 7, di2: 13, mai: 26},
  };
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    w.build('home');
    const g = w.run('ADV_EDGE_GEOM.homeGates.west');
    const cells = w.cells();
    const top = (x, z) => {
      for (let y = 47; y >= 0; y--) {
        if (cells[(y * size + z) * size + x]) return y;
      }
      return 999;
    };
    const acc = {ping: 0, di1: 0, di2: 0, mai: 0};
    for (let dz = -24; dz <= 24; dz++) {
      const z = g.pz + 2.5 + dz;
      let bad = 0;
      for (let gx = 33; gx <= 34; gx++) {
        for (let gz = Math.floor(z - 0.3); gz <= Math.floor(z + 0.3); gz++) {
          bad = Math.max(bad, top(gx, gz) >= 25 ? 99 : 24 - top(gx, gz));
        }
      }
      acc[bad === 99 ? 'mai' : bad === 0 ? 'ping' : 'di' + Math.min(bad, 2)]++;
    }
    assert.deepStrictEqual(acc, want[size],
        size + '² 西门沿边五态账(权威较差一格判准): ' + JSON.stringify(acc));
  }
});

test('W1c-10 质量层终版(WA-15): 八落点盒较差为七态表达标(平/低1/高1 或走廊内高2), 埋/水/低2− 为零', () => {
  /* 需求线终版口径: 预期 320² [低1, 低1, 低1, 平]; 480² [高2(走廊内), 高2(走廊内),
     低1, 平]——高 2+ 限门洞走廊内(落点距门锚切比 ≤ 4, 门面内侧缓冲几何尺度)。
     七态劣度编码: 顶 24=0(平) 23=1(低1) 22=2(低2) 21=3(低3)…; 25=−1(高1)
     26=−2(高2) 27+=−3 起(高3+, 违规级)——劣度门槛 27(高 1/高 2 为合法表达标,
     早期版本误折 ≥25 为埋级, 打回修正 2026-11-26)。 */
  for (const size of [320, 480]) {
    const w = mkSizedWorld({size});
    w.build('home');
    const cells = w.cells();
    const top = (x, z) => {
      for (let y = 47; y >= 0; y--) {
        if (cells[(y * size + z) * size + x]) return y;
      }
      return 0;
    };
    for (const face of ['north', 'south', 'west', 'east']) {
      const g = w.run('ADV_EDGE_GEOM.homeGates.' + face);
      const f = w.run('ADV_GATE_FACE.' + face);
      const p = {x: g.px + f.cx + f.inx * 2.5, z: g.pz + f.cz + f.inz * 2.5};
      /* G13b 红方裁决修测(2026-12-01): 南落点家向石尖 (216,445)(S 稿 G.4)
         恰在质量层取样点上——石块是家具非地形, 该格质量层取石下地表
         (盒盖 26, LAND-F 480 南)计, 家具不入地形账(劣度按 −2 表达标);
         U4 应报(柱顶 27)随 T-FOR-15 回执回报设计线。 */
      const pieceCell = (size === 480 && face === 'south') ? '216,445' : null;
      let bad = 0;
      for (let gx = Math.floor(p.x - 0.3); gx <= Math.floor(p.x + 0.3); gx++) {
        for (let gz = Math.floor(p.z - 0.3); gz <= Math.floor(p.z + 0.3); gz++) {
          let t = top(gx, gz);
          if (pieceCell !== null && pieceCell === gx + ',' + gz) t = 26; /* 石下地表=盒盖 */
          bad = Math.max(bad, t >= 27 ? 99 : 24 - t);
        }
      }
      if (size === 320) {
        const want = {north: 1, south: 1, west: 1, east: 0};
        assert.strictEqual(bad, want[face],
            '320² ' + face + ' 质量层态(劣度 ' + bad + ')须为表达标(预期 ' +
            want[face] + '; 零变化锁)');
      } else {
        const cheb = Math.max(Math.abs(p.x - g.px), Math.abs(p.z - g.pz));
        assert.ok(bad === -2 || bad === -1 || bad === 0 || bad === 1,
            '480² ' + face + ' 质量层态(劣度 ' + bad + ')非表达标: 埋/水/低2− 不得出现(修补后须贴地至表达标)');
        if (bad <= -2) {
          assert.ok(cheb <= 4, '480² ' + face + ' 高 2+ 限门洞走廊内(切比 ' + cheb + ' > 4)');
        }
      }
    }
  }
});

/* ============ 段 L2: W4-04 门落点定案重验(稿 §3.4 表 LAND-F + §3.5 转正口径) ============
   定案 = 四向门锚全部沿用(along 北 58 / 南 54 / 西 70 / 东 72.5, 东门 openAlong
   [74,75] / wallAlong {66..90}), 不补垫墩不挑新锚位, **产线预期零改动**。
   重验 = 真实算式 advMapArriveAt(advHomeArriveGate(来向)) 取落点, 盖住的格按
   PLAYER.hx/hz 算(不得抄表值/不得取门轴格), 态逐格同表 LAND-F; 零埋零水零低 2,
   零次被顶出(physics 三帧 y 稳); 记账线(U4): 实际地面顶 ≥ y27 顶须回报设计线。
   解锁态/新开局态: arrive 算式纯几何零状态读取(结构面由源文本守卫钉),
   自动面按两态同形跑; 24 次的 PO 手玩 tally 归走查记录(W4-08 签收面)。
   落点周边(第 5/6 条, 320²/480²)复用段 F2 的 D-R6 护栏(不重复立测试);
   160² 是零变化基线, 第 5/6 条不判(稿 §3.5 现状核对: 西向 x=33 既有件)。 */

test('W4-04 定案夹具: ADV_EDGE_BASE 四向 along 与东门 openAlong/wallAlong 逐值(定案沿用现锚, 零改动)', () => {
  const w = mkSizedWorld({size: 160});
  const base = w.run('ADV_EDGE_BASE');
  assert.strictEqual(base.north.gate.along, 58, '北门 along=58(表 LAND-F 定案)');
  assert.strictEqual(base.south.gate.along, 54, '南门 along=54');
  assert.strictEqual(base.west.gate.along, 70, '西门 along=70');
  assert.strictEqual(base.east.gate.along, 72.5, '东门 along=72.5(栅栏线 −0.5)');
  assert.deepStrictEqual(base.east.openAlong, [74, 75], '东门开间 openAlong(主路两行同源)');
  assert.strictEqual(base.east.wallAlong.lo, 66, '镇界矮墙 wallAlong lo=66');
  assert.strictEqual(base.east.wallAlong.hi, 90, '镇界矮墙 wallAlong hi=90');
  /* 门位不进存档、只进 along 字段(ADR 0023 决策 2)——日后要挪只进本权威表;
     回归锚夹具/同源变异测试/160² 快照零更新(照绿: test/edge-geometry.test.js
     与段 B 结构锚原样绿即证)。 */
});

test('W4-04 落点重验(三档 × 四向 × 两态形, 真实算式): 态逐格同表 LAND-F + 零埋零水零低2 + 记账线 + physics 三帧零被顶出', () => {
  /* 表 LAND-F(稿 §3.4): 160² 四向平(地面顶 y24); 320² 北/南/西 低 1(y23)东平(门墩);
     480² 北/南 高 2(y26, 垭口走廊内, 落点 y27)西低 1 东平。 */
  const want = {
    160: {north: {top: 24, py: 25}, south: {top: 24, py: 25}, west: {top: 24, py: 25}, east: {top: 24, py: 25}},
    320: {north: {top: 23, py: 25}, south: {top: 23, py: 25}, west: {top: 23, py: 25}, east: {top: 24, py: 25}},
    480: {north: {top: 26, py: 27}, south: {top: 26, py: 27}, west: {top: 23, py: 25}, east: {top: 24, py: 25}},
  };
  /* G13b 红方裁决修测(2026-12-01): 480² 南落点家向石尖 (216,445)(S 稿 G.4)
     把到达 py 从 27 顶到 28(出生立于石尖, 稿件同格的几何必然)、盖格石柱
     顶 27——LAND-F 表值 26/27 是石件落地前登记; 石格例外在册 + U4 应报
     (回报随 T-FOR-15 回执), 其余盖格仍逐格核 ≤26。 */
  const pyExc = {480: {south: 28}};
  const topExc = {480: {south: new Set(['216,445'])}};
  const via = {north: 'snow', south: 'desert', west: 'swamp', east: 'town'};
  for (const size of [160, 320, 480]) {
    for (const mode of ['new-start', 'unlocked']) {
      const w = mkSizedWorld({size});
      w.build('home');
      if (mode === 'unlocked') {
        /* 解锁态形: 三图解锁键显式置位(存档槽语义; arrive 算式不读它们,
           此步证明重验读数与解锁态无关——两态逐字节同值即证) */
        w.run('unlockedDesert = true; unlockedSnow = true; unlockedSwamp = true; "set"');
      }
      const hx = w.run('PLAYER.hx'); const hz = w.run('PLAYER.hz');
      const cells = w.cells();
      const at = (x, y, z) => cells[(y * size + z) * size + x];
      const top = (x, z) => {
        for (let y = 47; y >= 0; y--) {
          if (at(x, y, z)) return y;
        }
        return 0;
      };
      for (const face of Object.keys(via)) {
        const ex = JSON.parse(w.run('JSON.stringify(advMapArriveAt(advHomeArriveGate("' +
            via[face] + '")))'));
        assert.strictEqual(ex.y, (pyExc[size] && pyExc[size][face]) || want[size][face].py,
            size + '² ' + face + ' ' + mode + ' 落点 y ' + ex.y + ' ≠ 表 LAND-F ' +
            ((pyExc[size] && pyExc[size][face]) || want[size][face].py) +
            ((pyExc[size] && pyExc[size][face]) ? '(G13b 石尖例外在册)' : ''));
        let cnt = 0;
        const topsSeen = [];
        for (let gx = Math.floor(ex.x - hx); gx <= Math.floor(ex.x + hx); gx++) {
          for (let gz = Math.floor(ex.z - hz); gz <= Math.floor(ex.z + hz); gz++) {
            cnt++;
            const t = top(gx, gz);
            const tMax = (topExc[size] && topExc[size][face] && topExc[size][face].has(gx + ',' + gz)) ?
                27 : 26;
            topsSeen.push(t);
            assert.ok(t >= 23, size + '² ' + face + ' 盖格顶 ' + t + ' 低 2−(七态不达标)');
            assert.ok(t <= tMax, size + '² ' + face + ' 记账线: 地面顶 ' + t + ' ≥ y27 须回报设计线(U4)' +
                (tMax === 27 ? '(G13b 石格已登记=已回报)' : ''));
            assert.ok(at(gx, ex.y, gz) === 0 && at(gx, ex.y + 1, gz) === 0,
                size + '² ' + face + ' 盖格 (' + gx + ',' + gz + ') 脚/头有实心或水(埋级)');
          }
        }
        assert.strictEqual(cnt, 2, size + '² ' + face + ' 落点盒盖住 ' + cnt + ' 格 ≠ 2(盒宽 0.6)');
        /* 判法三步(稿 §3.5 沿袭): 盖住的几格不一样时取最差的一态——
           min(地面顶) 须逐值同表 LAND-F 的态值 */
        const worst = Math.min.apply(null, topsSeen);
        assert.strictEqual(worst, want[size][face].top,
            size + '² ' + face + ' ' + mode + ' 盖格最差态(顶 ' + worst + ', 各格 ' +
            topsSeen.join('/') + ') ≠ 表 LAND-F ' + want[size][face].top);
        /* 零次被顶出: physics 三帧内 y 永不上溢落点(向上弹 = 兜底弹出病),
           亦不穿地(下界 = 地面顶+1); 低 1 态的缓降 1 格是设计本义(重验步骤
           记「有没有掉落」, 掉 = 上界/下界内缓降, 不计失败)。 */
        w.run('(pos.x = ' + ex.x + ', pos.y = ' + ex.y + ', pos.z = ' + ex.z +
            ', vel.x = 0, vel.y = 0, vel.z = 0, flyMode = false, onGround = false, yaw = 0, "set")');
        const groundY = want[size][face].top + 1;
        for (let f = 0; f < 3; f++) {
          w.run('(typeof keys === "undefined" && (keys = {}), ' +
              'typeof touchMove === "undefined" && (touchMove = {x: 0, y: 0}), ' +
              'typeof touchSprint === "undefined" && (touchSprint = false), physics(0.016))');
          const yf = w.run('pos.y');
          assert.ok(yf <= ex.y + 1e-9, size + '² ' + face + ' ' + mode + ' 帧 ' + f +
              ' y=' + yf + ' > 落点 ' + ex.y + '(被顶出)');
          assert.ok(yf >= groundY - 1e-6, size + '² ' + face + ' ' + mode + ' 帧 ' + f +
              ' y=' + yf + ' < 地面顶+1 ' + groundY + '(穿地/掉出)');
        }
      }
    }
  }
});

test('W4-04 结构面守卫(源文本): arrive 算式零解锁态读取——定案读数与解锁/新开局态无关', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/adventure-maps-core.js'), 'utf8');
  for (const fn of ['function advMapArriveAt(g) {', 'function advHomeArriveGate(fromMapId) {']) {
    const i0 = src.indexOf(fn);
    assert.ok(i0 >= 0, 'arrive 算式在位: ' + fn);
    const i1 = src.indexOf('\n}\n', i0);
    const body = src.slice(i0, i1);
    assert.ok(!/unlock/i.test(body),
        'arrive 算式体不得读解锁态(unlock 字样零出现; 定案几何与解锁/新开局态无关的结构保证)');
  }
});

/* ============ 段 M: W1c-08a 数学岛 + 跳一跳 + 指挥官 ============
   蓝本 §5 卡 08a: math-build-world.js MATH_WORLD 表平移(消费点原点表达式
   自动跟随)· hop-world-core.js hopPathPlan 加 org 参(math-world.js 消费侧
   传 org; y=ADV_GROUND+2 出生随 plan 自动)· robot-world.js 指挥官棋盘
   原点公式随核(「x0 + floor(w/2) === 64 + o」, 恒等式 §4.7)。
   装载手法: math-build-world/robot-world 重 UI 依赖走 mini vm 桩
   (setBlockRaw 记账抓包围盒), hop-world-core 纯核 CJS require 直调;
   arena-core 的 ARENA 已是加载期派生(W1c-00 段 B 锚), 不在修补面。
   红因口径: 三条全 AssertionError(MATH_WORLD 四角字面滞留 48 / hop 无
   org 参第二参被忽略 / 棋盘包围盒滞留 64 区)。 */

test('W1c-08a MATH_WORLD 平移(320²): 四角 + o, 尺寸 31 与非坐标字段不动(现状字面滞留)', () => {
  const o = 80;
  const sandbox = {
    ADV_O: {x: o, z: o},
    PHASE1_CENTER: {x: 64 + o, z: 64 + o},
    mkHotbar: () => ({}),
    setTimeout: () => 0, clearTimeout: () => {},
    document: {createElement: () => ({getContext: () => null,
      addEventListener: () => {}, style: {}, appendChild: () => {}})},
  };
  const src = fs.readFileSync(path.join(ROOT, 'js/math-build-world.js'), 'utf8');
  const M = JSON.parse(vm.runInNewContext(src + '\n;JSON.stringify(MATH_WORLD)', sandbox,
      {filename: 'js/math-build-world.js'})); /* JSON 往返: 裸 vm 返回域对象,
      deepStrictEqual 跨 realm 假红(conventions §7.1-1 门面, W1c-08a 打回修正) */
  assert.strictEqual(M.x0, 48 + o, 'MATH_WORLD.x0 随核平移(现状 48 滞留)');
  assert.strictEqual(M.z0, 48 + o, 'MATH_WORLD.z0 随核平移');
  assert.strictEqual(M.x1, 79 + o, 'MATH_WORLD.x1 随核平移');
  assert.strictEqual(M.z1, 79 + o, 'MATH_WORLD.z1 随核平移');
  assert.strictEqual(M.x1 - M.x0, 31, '平台尺寸 31 不变(平移不改形状)');
  assert.strictEqual(M.groundY, 20, 'groundY 不动(高度不是平移面)');
  assert.deepStrictEqual(M.colBlock, {1: 16, 2: 15, 3: 19}, '非坐标字段不动');
});

test('W1c-08a hopPathPlan 加 org(320²): 路界整体平移, 非坐标字段不动; 160² 缺省零变化锁', () => {
  const H = require(path.join(ROOT, 'js/hop-world-core.js'));
  const org = {x: 80, z: 80};
  for (const line of [true, false]) {
    const p = {last: 3, line};
    const a0 = H.hopPathPlan(p);
    const a1 = H.hopPathPlan(p, org);
    assert.strictEqual(a1.x0, a0.x0 + org.x, 'line=' + line + ' x0 平移');
    assert.strictEqual(a1.z0, a0.z0 + org.z, 'line=' + line + ' z0 平移');
    assert.deepStrictEqual(a1.bounds,
        {x1: a0.bounds.x1 + org.x, z1: a0.bounds.z1 + org.z,
          x2: a0.bounds.x2 + org.x, z2: a0.bounds.z2 + org.z},
        'line=' + line + ' 路界包围盒整体平移(给定 org)');
    assert.strictEqual(a1.unit, a0.unit, 'line=' + line + ' unit 不动');
    assert.strictEqual(a1.rows, a0.rows, 'line=' + line + ' rows 不动');
  }
  assert.deepStrictEqual(H.hopPathPlan({last: 3, line: true}),
      H.hopPathPlan({last: 3, line: true}), '160² 缺省零偏移(既有单测口径不动; 零变化锁)');
});

test('W1c-08a 指挥官棋盘原点随核(320²): build 包围盒随 org 平移(现状 org 被忽略)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/robot-world.js'), 'utf8');
  const placedOf = (org) => {
    const placed = [];
    const sandbox = {
      module: {exports: {}},
      ADV_O: {x: org ? org.x : 0, z: org ? org.z : 0},
      ARENA: {cx: 64 + (org ? org.x : 0), cz: 64 + (org ? org.z : 0)},
      PHASE1_CENTER: {x: 64 + (org ? org.x : 0), z: 64 + (org ? org.z : 0)},
      setBlockRaw: (x, y, z) => placed.push(x),
      getBlock: () => 0,
      setTimeout: () => 0, clearTimeout: () => {},
      document: {createElement: () => ({getContext: () => null,
        addEventListener: () => {}, style: {}, appendChild: () => {}})},
      ModeKit: {spawn: () => {}},
      sfx: () => {},
      SceneKit: new Proxy({}, {get: () => () => 0}),
      Fx: new Proxy({}, {get: () => () => 0}),
      mathArt: new Proxy({}, {get: () => () => 0}),
      mkBoardUnique: () => ({w: 20, h: 20, cells: new Array(400).fill(0),
        start: {x: 0, z: 0, dir: 'east'}, goal: {x: 5, z: 5}}),
      RobotCore: new Proxy({DIRS: [{dx: 0, dz: 1}, {dx: 1, dz: 0}, {dx: 0, dz: -1}, {dx: -1, dz: 0}],
        CELL: {HARD: 1, SOFT: 2, WATER: 3, GOAL: 4, LEDGE: 5}},
      {get: (t, k) => (k in t ? t[k] : () => 0)}),
      ROBOT_BLOCKS: {ground: 1, start: 6, hard: 5, soft: 2, water: 8, goal: 4, ledge: 5},
      ROBOT_TROPHY: {y: 4},
      CameraRig: {mount: () => {}},
      Mobs: {spawn: () => ({}), scaleTo: () => {}},
      relayHandover: () => null,
      boardSeed: () => 0,
      boardOpts: () => ({}),
      paramsFor: () => ({pack: []}),
      ROBOT_PACKS: [],
      loadScene: (fn) => fn(),
      editBlock: () => {},
      collidesAtPlayer: () => false,
      advTryOre: () => false,
      Daylight: {isNight: () => false},
      WORLD_H: 48, WORLD_W: 320, WORLD_D: 320,
      PLAYER: {hx: 0.3, hz: 0.3, height: 1.8},
    };
    vm.runInNewContext(src, sandbox, {filename: 'js/robot-world.js'});
    const RW = sandbox.module.exports;
    (RW && RW.build ? RW.build : sandbox.build)(1, 0, org);
    if (placed.length === 0) throw new Error('robot build 桩记账为空(桩面缺口, 非产线红因)');
    return Math.min.apply(null, placed);
  };
  const base = placedOf(undefined);
  const shifted = placedOf({x: 80, z: 80});
  assert.strictEqual(shifted, base + 80,
      '320² 棋盘包围盒左缘 ' + shifted + ' 须 = 160 基线 ' + base + ' + o(指挥官原点公式随核)');
});

/* ============ 段 N: W1c-08b 坦克(原子) ============
   蓝本 §5 卡 08b: TANK_RANGE 由 PHASE1_CENTER 派生(160² PHASE1_CENTER=64
   → 现值 16..112 不变, 「一期 128 区居中」即 64 居中——恒等式自洽); buildRange
   走垫片帧(场内结构字面 128 区全部随核); 草海非默认档满铺(现状硬域 0..127,
   320² groundY 层空气 = 102400 − 128² = 86016 → 满铺后 0); 160² 快照不变
   (草海东/南各 32 格缺口原样 = groundY 层空气 9216, 段 A tank sha256 并行)。
   红因口径: 67/68 AssertionError(草海硬域 + 表字面滞留); 69 现状绿(零变化锁)。 */

test('W1c-08b 坦克草海满铺(320²): groundY 层空气格 0(现状硬域 0..127 缺口 86016)', () => {
  const big = mkSizedWorld({size: 320});
  big.build('tank');
  const cells = big.cells(); const G = 12; const size = 320;
  let air = 0;
  for (let x = 0; x < size; x++) {
    for (let z = 0; z < size; z++) {
      if (!cells[(G * size + z) * size + x]) air++;
    }
  }
  assert.strictEqual(air, 0,
      '320² groundY 层空气格 ' + air + ' ≠ 0(草海须满铺全域; 现状硬域 0..127 缺口 86016)');
  assert.strictEqual(big.oob().length, 0, '320² 坦克建场越界写哨兵零命中');
});

test('W1c-08b TANK_RANGE 派生(320²): 场地 96×96 中心 64+o, 坦克与出生位随核(现状字面滞留)', () => {
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const R = big.run('JSON.stringify(TANK_RANGE)');
  const r = JSON.parse(R);
  assert.strictEqual(r.x1 - r.x0, 96, '场地尺寸 96 不变');
  assert.strictEqual(r.x0, 16 + o, 'x0 = 16 + o(PHASE1_CENTER 派生: 场心 = 64 + o)');
  assert.strictEqual(r.z0, 16 + o, 'z0 = 16 + o');
  assert.strictEqual((r.x0 + r.x1) / 2, 64 + o, '场地中心 = 64 + o(恒等式 §4.7)');
  assert.strictEqual(r.tank.x, 56 + o, '坦克初始位随场平移');
  assert.strictEqual(r.spawn.x, 59.5 + o, '玩家出生位随场平移');
  assert.strictEqual(r.groundY, 12, 'groundY 不动(高度不是平移面)');
});

test('W1c-08b 160² 零变化锁: TANK_RANGE 16..112 原值 + 草海缺口 9216(段 A sha256 并行)', () => {
  const small = mkSizedWorld({size: 160});
  const r = JSON.parse(small.run('JSON.stringify(TANK_RANGE)'));
  assert.deepStrictEqual([r.x0, r.z0, r.x1, r.z1], [16, 16, 112, 112],
      '160² 场地原值(快照不变; PHASE1_CENTER=64 居中即现值)');
  small.build('tank');
  const cells = small.cells();
  let air = 0;
  for (let x = 0; x < 160; x++) {
    for (let z = 0; z < 160; z++) {
      if (!cells[(12 * 160 + z) * 160 + x]) air++;
    }
  }
  assert.strictEqual(air, 9216,
      '160² 草海缺口形态原样(东/南各 32 格, groundY 层空气 25600 − 128² = 9216)');
});

/* ============ 段 O: W1c-08c 体验馆(原子) ============
   蓝本 §5 卡 08c + §4.12: SHOWROOM 装载期平移(字段清单 spawn/house/door/
   spawnFurnace/kitchen[]/craftTables[]/bed/crateX·crateZ0/tables[][]/
   basement/stairs/nightMobs[]; 非坐标 groundY/crateStep/crateMax/flatPad/
   yaw/type 不动); 奖励箱定点(modes/showroom.js showroomLootChest 三格散落
   字面)入表(lootChest 字段, 消费改读表); 展馆账本(showroomWorldEditsCompute:
   home 建场基座 vs 展馆绘制目标态逐格 diff)随表与家营平移——账本条目 320² =
   160² 逐条 (x,z)+o、id 不变。依赖 02b(家营先平移, 账本仿真在当档家营上)。
   红因口径: 70/72 AssertionError(表字面滞留 64 区→账本坐标不随核);
   71 AssertionError(lootChest 字段不存在)。160² 对照(原值)并入 70。 */

test('W1c-08c SHOWROOM 平移(320²): 坐标字段全 + o, 非坐标字段不动; 160² 原值对照(现状字面滞留)', () => {
  const o = 80;
  const big = mkSizedWorld({size: 320});
  const M = big.run('SHOWROOM');
  assert.strictEqual(M.spawn.x, 64.5 + o, 'spawn.x 随核');
  assert.strictEqual(M.spawn.z, 60.5 + o, 'spawn.z 随核');
  assert.deepStrictEqual([M.house.x1, M.house.z1, M.house.x2, M.house.z2],
      [48 + o, 44 + o, 79 + o, 75 + o], '展厅四角随核');
  assert.deepStrictEqual([M.door.x, M.door.z], [63 + o, 75 + o], '南门随核');
  assert.deepStrictEqual([M.spawnFurnace.x, M.spawnFurnace.z], [64 + o, 62 + o], 'spawnFurnace 随核');
  assert.deepStrictEqual(M.kitchen[0], {x: 72 + o, z: 46 + o}, 'kitchen[0] 随核');
  assert.deepStrictEqual(M.craftTables[1], {x: 54 + o, z: 46 + o}, 'craftTables[1] 随核');
  assert.deepStrictEqual([M.bed.x, M.bed.z], [77 + o, 73 + o], '床随核');
  assert.strictEqual(M.crateX, 50 + o, 'crateX 随核');
  assert.strictEqual(M.crateZ0, 50 + o, 'crateZ0 随核');
  assert.deepStrictEqual(M.tables[7], [69 + o, 70 + o], 'tables[7] 随核');
  assert.deepStrictEqual([M.basement.x1, M.basement.z1, M.basement.x2, M.basement.z2],
      [50 + o, 46 + o, 77 + o, 73 + o], '地下室壳四角随核');
  assert.deepStrictEqual([M.stairs.x1, M.stairs.x2, M.stairs.z1, M.stairs.z2],
      [75 + o, 76 + o, 67 + o, 71 + o], '楼梯井随核');
  assert.deepStrictEqual([M.nightMobs[2].x, M.nightMobs[2].z], [40 + o, 60 + o],
      '夜怪铺点随核(type 不动)');
  assert.strictEqual(M.nightMobs[2].type, 'creeper', '夜怪 type 不动');
  assert.strictEqual(M.groundY, 12, 'groundY 不动(高度不是平移面)');
  assert.deepStrictEqual(M.flatPad, {n: 2, w: 2, e: 2, s: 0}, 'flatPad 整地幅度不动(非坐标)');
  assert.strictEqual(M.crateStep, 2, 'crateStep 不动');
  const small = mkSizedWorld({size: 160});
  const S = small.run('SHOWROOM');
  assert.strictEqual(S.spawn.x, 64.5, '160² spawn 原值(零变化锁)');
  assert.deepStrictEqual([S.house.x1, S.house.z2], [48, 75], '160² 展厅原值(零变化锁)');
});

test('W1c-08c 奖励箱定点入表(320²): SHOWROOM.lootChest 三格 + o, 壳层消费改读表(源文本)', () => {
  const o = 80;
  const big = mkSizedWorld({size: 320});
  const L = big.run('SHOWROOM.lootChest');
  assert.ok(L, 'lootChest 字段在表(奖励箱定点入表; 现状字段不存在)');
  const rows = L.cells || L; /* 形状绿方裁量(扁平数组或 .cells 包一层); 坐标随核是规格 */
  assert.ok(Array.isArray(rows) && rows.length === 3,
      '奖励箱恰三格入表(现状散落 modes/showroom.js 三字面 66,62/67,62/66,60)');
  const pts = rows.map((r) => Array.isArray(r) ? [r[0], r[1]] : [r.x, r.z])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  assert.deepStrictEqual(pts, [[66 + o, 60 + o], [66 + o, 62 + o], [67 + o, 62 + o]],
      '三格定点随核平移(大箱 66,62/67,62 + 小箱 66,60)');
  const small = mkSizedWorld({size: 160});
  const S = small.run('SHOWROOM.lootChest');
  assert.ok(S, '160² lootChest 字段在表(零变化锁)');
  const sp = (S.cells || S).map((r) => Array.isArray(r) ? [r[0], r[1]] : [r.x, r.z])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  assert.deepStrictEqual(sp, [[66, 60], [66, 62], [67, 62]], '160² 三格原值(零变化锁)');
  const src = fs.readFileSync(path.join(ROOT, 'js/modes/showroom.js'), 'utf8');
  assert.ok(/SHOWROOM\.lootChest/.test(src),
      'modes/showroom.js showroomLootChest 须改读表(消费点不再抄字面)');
});

test('W1c-08c 展馆账本平移等价(320² vs 160²): 条目逐条 (x,z)+o、id 不变(现状表滞留两账同值)', () => {
  const small = mkSizedWorld({size: 160});
  const big = mkSizedWorld({size: 320});
  const o = 80;
  const e1 = small.run('showroomWorldEditsCompute()');
  const e2 = big.run('showroomWorldEditsCompute()');
  assert.strictEqual(e2.length, e1.length,
      '账本条目数一致(160² ' + e1.length + ' vs 320² ' + e2.length + ')');
  const mism = [];
  for (let i = 0; i < e1.length; i++) {
    const [k1, id1] = e1[i]; const [k2, id2] = e2[i];
    const [x1, y1, z1] = k1.split(',').map(Number);
    const [x2, y2, z2] = k2.split(',').map(Number);
    if (x2 !== x1 + o || z2 !== z1 + o || y2 !== y1 || id2 !== id1) {
      mism.push('#' + i + ': 160²(' + k1 + '=' + id1 + ') 320²(' + k2 + '=' + id2 + ')');
      if (mism.length >= 5) break;
    }
  }
  assert.strictEqual(mism.length, 0,
      '账本条目须逐条随核平移(前 5 失配: ' + mism.join(' | ') + ')');
});

/* ============ 段 P: W1c-08c 附 deployMobs 随核小笔(需求线 2026-11-26 裁定) ==
   票外遗留(08b 绿方申报、需求线裁定「机制参数未随核」归 08 系): 坦克撒怪域
   24+rand·80 与游荡栅栏 wander {18..110} 是 128 区字面——320² 下怪物撒在
   场地西侧围栏外草海(场 [96,208], 撒怪域滞留 [24,104])。修法规格 = 引用
   TR_O 场地偏移(08b 既有通道)同乘 o, 不写死新字面。deployMobs 依赖
   Mobs/SpeechKit/showToast 不在装具链——单条 run 内联桩(var 声明挂 context
   全局, deployMobs 运行时解析可达)记账抓落点; 先 build('tank') 再撒(贴产线
   序, 净空判据走真世界)。红因口径: 73/74 AssertionError(撒怪域滞留 64 区 /
   wander 栅栏滞留); 160² 对照(原值)并入各条。 */
const MOB_RUN = 'var __mobs = []; var Mobs = {clear() {}, types: {},' +
  ' spawn(t, x, z, opts) { __mobs.push({x: x, z: z, o: opts}); }};' +
  ' var SpeechKit = {speak() {}}; var showToast = () => {};' +
  ' deployMobs(); JSON.stringify(__mobs)';

test('W1c-08c附 撒怪域随核(320²): deployMobs 落点在场内撒怪域 [24,104]+o(现状滞留 64 区)', () => {
  const o = 80;
  const big = mkSizedWorld({size: 320});
  big.build('tank');
  const logs = JSON.parse(big.run(MOB_RUN));
  assert.ok(logs.length >= 1, '320² 至少撒出 1 只(极端拥挤提前放弃有播报兜底)');
  for (const m of logs) {
    const x = m.x - 0.5; const z = m.z - 0.5; /* spawn 记 x+0.5/z+0.5, 还原格坐标 */
    assert.ok(x >= 24 + o && x <= 104 + o && z >= 24 + o && z <= 104 + o,
        '撒怪落点 (' + x + ',' + z + ') 须在撒怪域 [24,104]+' + o +
        '(现状字面滞留 64 区: 320² 场地西界 x=' + (16 + o) + ', 怪撒围栏外)');
  }
  const small = mkSizedWorld({size: 160});
  small.build('tank');
  const logs1 = JSON.parse(small.run(MOB_RUN));
  assert.ok(logs1.length >= 1, '160² 至少撒出 1 只');
  for (const m of logs1) {
    const x = m.x - 0.5; const z = m.z - 0.5;
    assert.ok(x >= 24 && x <= 104 && z >= 24 && z <= 104,
        '160² 撒怪落点 (' + x + ',' + z + ') 须在原值域 [24,104](零变化锁)');
  }
});

test('W1c-08c附 wander 栅栏随核(320²): 游荡栅栏 {18,110} 随 o 平移(现状滞留 64 区)', () => {
  const o = 80;
  const big = mkSizedWorld({size: 320});
  big.build('tank');
  const logs = JSON.parse(big.run(MOB_RUN));
  assert.ok(logs.length >= 1, '320² 至少撒出 1 只');
  for (const m of logs) {
    assert.deepStrictEqual(m.o.wander, {x0: 18 + o, x1: 110 + o, z0: 18 + o, z1: 110 + o},
        '游荡栅栏须随核平移(现状字面 {18,110} 滞留 64 区: 320² 下栅栏圈住场外草地)');
  }
  const small = mkSizedWorld({size: 160});
  small.build('tank');
  const logs1 = JSON.parse(small.run(MOB_RUN));
  assert.ok(logs1.length >= 1, '160² 至少撒出 1 只');
  for (const m of logs1) {
    assert.deepStrictEqual(m.o.wander, {x0: 18, x1: 110, z0: 18, z1: 110},
        '160² wander 原值(零变化锁)');
  }
});

