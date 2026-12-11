'use strict';
/* 浏览器引导链冒烟测试 — node --test (零依赖)
   运行: node --test test/boot.test.js
   为什么存在: 经典 <script> 共享同一个全局词法环境, 两个模式文件
   各自顶层 const 同名(如 mobs)会让后者解析即炸, 页面卡在加载页 —
   Node 单测按 CommonJS 模块作用域加载永远发现不了。
   本测试按 index.html 的真实顺序在共享 vm context 里执行全部脚本
   (lib/ 除外: 真 THREE 需要 WebGL, 以全放行桩代之), 任何解析/顶层
   执行错误在这里原样复现。
   覆盖面: ① 全脚本依序加载无错 ② MODES 影子清单上锁 — 键集与模式
   注册表等价 / 每键是对象且 init 可调 / 训练营(focus/math)预算契约 /
   switchMode 全 id 不抛且 MODES.cur 落位 / ③ 竞技场开战部署冒烟 —
   mix 编队 startBattle → 泵帧 → 部署队列清空+场上怪种全注册(2026-10-31
   「混编开战不刷怪」事故的消费端防线: 桶不变量在 test/arena-core.test.js,
   这里守真实加载序下的全链)。注册表加行漏改 main.js 手写
   的 MODES, 在②当场红, 而不是等孩子点新卡炸 undefined.init()(boot 只
   默认进 arena, 探测不到其余六键)。源文本静态防线在
   test/mode-registry.test.js — 双道防线, 任一被误删另一道仍守。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ModeRegistry = require('../js/mode-registry.js'); /* 纯数据文件, Node 可直载 */

/* 全放行桩: 任意属性/调用/构造都返回自身, 只让"真错误"(重名/未声明/
   逻辑抛错)浮出来, 不被缺 DOM/THREE 噪声淹没 */
function mkAny() {
  const f = function() {
    return any;
  };
  const any = new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '{}';
      if (k === Symbol.iterator) {
        return function() {
          return {next: () => ({done: true, value: any})};
        };
      }
      return any;
    },
    set() {
      return true;
    },
    apply() {
      return any;
    },
    construct() {
      return any;
    },
    has() {
      return true;
    },
  });
  return any;
}

/* 引导一次, 全部 test 共享同一 vm context(经典脚本共享词法环境的忠实
   复刻; 同文件内 test 按声明序同步执行, 有状态探针放最后一个 test,
   重建战场后不再恢复现场 — test 进程即退出) */
let CACHED_CTX = null;
function boot() {
  if (CACHED_CTX) return CACHED_CTX;
  const ROOT = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)]
      .map((m) => m[1]).filter((s) => !s.startsWith('lib/'));

  /* localStorage 最小真件(内存): sync.js 双写与 daily-budget 迁移都走它;
     缺了这个全局, sync.js 里 try/catch 会把 ReferenceError 静默吞成
     "离线降级", 探针测不到真实链路 — 修桩不修断言 */
  const mem = new Map();
  const sandbox = {
    console: {log() {}, warn() {}, error() {}}, /* 静默桩噪声, 保留真错误 */
    performance: {now: () => 0},
    requestAnimationFrame() {}, fetch: () => Promise.resolve({ok: true, json: () => Promise.resolve({})}),
    setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    },
    THREE: mkAny(), document: mkAny(), navigator: {maxTouchPoints: 0},
    location: {protocol: 'file:'}, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener() {},
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);

  assert.ok(srcs.length >= 20, '脚本清单解析正常: ' + srcs.length + ' 个');
  for (const src of srcs) {
    const full = path.join(ROOT, src);
    const code = fs.readFileSync(full, 'utf8');
    assert.doesNotThrow(()=>{
      vm.runInContext(code, ctx, {filename: src});
    }, '脚本应可加载: ' + src + '(顶层重名/未声明引用都会在此暴露)');
  }
  CACHED_CTX = ctx;
  return ctx;
}

test('引导链: index.html 全部脚本在共享词法环境依序加载无错', () => {
  const ctx = boot();
  /* 引导完成探针: 组合根的 MODES 应已注册坦克模式(共享词法可跨脚本读取) */
  const probe = vm.runInContext('typeof MODES !== "undefined" && MODES.tank ? "ok" : "missing"', ctx);
  assert.strictEqual(probe, 'ok', 'main.js 组合根应注册 tank 模式');
  /* T1 接线骨架: 数学冒险岛(MathMode)与专注训练营同款走组合根注册 */
  const probeMath = vm.runInContext('typeof MODES !== "undefined" && MODES.math ? "ok" : "missing"', ctx);
  assert.strictEqual(probeMath, 'ok', 'main.js 组合根应注册 math 模式(数学冒险岛)');
});

test('MODES 影子清单: 键集与模式注册表等价, 每键是对象且 init 可调', () => {
  const ctx = boot();
  /* main.js 手写 const MODES 是注册表外仅存的影子清单(d6fa3c0 合一因
     技术限制保留: 模式对象是经典 script 顶层 const, 纯数据 registry
     反射不到)。漏一行动作链: 本探针之前无任何断言能红 → 用户点新卡 →
     main.js switchMode 里 undefined.init() TypeError — 这里把"漏行"从
     孩子点卡时提前到 CI */
  const vmKeys = vm.runInContext(
      'Object.keys(MODES).filter((k) => k !== "cur").sort()', ctx);
  const regIds = ModeRegistry.all.map((m) => m.id).sort();
  /* 跨 realm 数组先展开再 deepStrictEqual(vm 数组原型属 vm realm) */
  assert.deepStrictEqual([...vmKeys], [...regIds],
      'MODES 键集应与注册表 id 集一致(漏键=点卡 TypeError, 多键=影子滋生)');
  const broken = vm.runInContext(
      'Object.keys(MODES).filter((k) => k !== "cur")' +
      '.filter((k) => !(MODES[k] && typeof MODES[k] === "object" &&' +
      ' typeof MODES[k].init === "function"))', ctx);
  assert.strictEqual([...broken].length, 0,
      'MODES 每键须为对象且 init 可调(switchMode 对全 id 都会调 init)');
});

test('训练营预算契约: 注册表 !gated 的每个 id 在 Budgets 有可入账/落账/判满的预算', () => {
  const ctx = boot();
  /* focus/math 的每日预算靠 main.js setupBudgets 手写 defs, 漏写一条
     不会报错: camp-kit 的 ticker 拿到 null 静默不入账、入口锁永假
     (不限量) — 静默降级。按真实消费面(camp-kit 壳的 accrue/flush/
     blocked)断言最小充分集。vm 里 SyncDB.ready 的 then 挂在微任务,
     同步探针不等它, 自己建账(幂等, 之后微任务再建一次无害)。
     dev 行(体验馆)不入此契约: 调试不吃孩子的账(spec 用户故事 15),
     不建预算账本 — 组合口径 gated:false + dev:true = 只借「不进儿童
     时限」的调试模式(区别于训练营类, 见 mode-registry.js 头注释),
     训练营清单以 !m.dev 剔除 dev 行 */
  assert.doesNotThrow(() => vm.runInContext('setupBudgets()', ctx),
      'setupBudgets 应可在桩环境完整建账');
  const camps = ModeRegistry.all.filter((m) => !m.gated && !m.dev).map((m) => m.id);
  assert.ok(camps.length > 0, '注册表应含训练营类模式(!gated)');
  const bad = vm.runInContext(
      '(' + JSON.stringify(camps) + ').filter((id) => {' +
      ' const b = Budgets && Budgets[id];' +
      ' return !b || ["accrue", "flush", "blocked"]' +
      '   .some((f) => typeof b[f] !== "function");' +
      '})', ctx);
  assert.strictEqual([...bad].length, 0,
      '训练营预算漏写只会静默降级(不入账+不限量), 这里必须红');
});

test('关页兜底存档接线: main.js pagehide 分发 + mkMode 白名单透传可达', () => {
  const ctx = boot();
  /* 2026-10 探险树苗丢档修复的接线防线: 世界档 5s 节流窗口内直接关页,
     最后几秒的世界改动(树苗/挖掘/水位)靠 pagehide 同步落盘兜底。
     双道断言: 源文本静态(main.js 真挂了监听且分发给当前模式——addEventListener
     是空桩收不到事件, 只能静态扫) + 行为(mkMode 白名单透传后 adventure/build
     两模式的钩子在组合根真实可达——漏登记 mode-kit 白名单时此处红) */
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'js/main.js'), 'utf8');
  assert.ok(/addEventListener\('pagehide'/.test(mainSrc), 'main.js 应挂 pagehide 兜底监听');
  assert.ok(mainSrc.indexOf('MODES.cur.onPageHide') >= 0, 'pagehide 应分发给 MODES.cur.onPageHide');
  assert.strictEqual(vm.runInContext('typeof MODES.adventure.onPageHide', ctx), 'function',
      'adventure 的 onPageHide 经 mkMode 白名单透传可达');
  assert.strictEqual(vm.runInContext('typeof MODES.build.onPageHide', ctx), 'function',
      'build 的 onPageHide 经 mkMode 白名单透传可达(build 同为 5s 节流世界档)');
});

test('switchMode 全 id 不抛: 注册表每个模式可切换且 MODES.cur 落位(尾探针, 不恢复现场)', () => {
  const ctx = boot();
  /* 全链: 离场落账(Budgets.play.flush, 上一个 test 已建账) →
     cur.cleanup() → Fx.clear() → clearWorld() → 新模式 init() →
     AudioMixer.setMood()。boot 顶层只自然跑过 switchMode('arena'),
     其余六模式的 init 与 arena 的 cleanup 全链只有这里走到; 桩环境若
     缺囗, 修桩(本文件 sandbox)不修断言。放最后一个 test: init 会重建
     战场/重挂 UI, 之后 test 进程即退出, 不必恢复现场 */
  for (const id of ModeRegistry.all.map((m) => m.id)) {
    assert.doesNotThrow(
        () => vm.runInContext('switchMode(' + JSON.stringify(id) + ')', ctx),
        'switchMode(' + id + ') 全链应不抛');
    assert.strictEqual(vm.runInContext('MODES.cur && MODES.cur.id', ctx), id,
        id + ' 切换后 MODES.cur 应落位');
  }
});

test('开战部署冒烟: mix 编队 startBattle → 泵帧 → 队列清空+怪种全注册(状态探针, 不恢复现场)', () => {
  const ctx = boot();
  vm.runInContext('switchMode("arena")', ctx);
  assert.strictEqual(vm.runInContext('MODES.cur && MODES.cur.id', ctx), 'arena');
  /* 2026-10-31「混编开战不刷怪」事故的消费端防线: mixBuckets 预置空 lone
     桶时 pickMix 抽中返回 undefined 怪种, deploySpawnQueue 逐帧卡死同一坏
     条目(update 抛错且主循环当帧渲染后全跳过) — 桶不变量已由
     test/arena-core.test.js 锁死, 这里守真实加载序下的部署全链。
     performance.now 桩恒 0: 部署每帧预算判定恒真, 一帧全出, 泵 60 帧足够 */
  assert.doesNotThrow(
      () => vm.runInContext('cfgA.type = "mix"; cfgB.type = "mix"; startBattle()', ctx),
      'mix 编队开战应不抛');
  assert.ok(vm.runInContext('spawnQueue.length', ctx) > 0, '开战后部署队列应有待部署怪');
  for (let i = 0; i < 60; i++) {
    assert.doesNotThrow(() => vm.runInContext('MODES.cur.update(0.016)', ctx),
        '开战后泵帧应不抛(部署炸错=逐帧卡死, 即「开战不刷怪」症状本体)');
  }
  const r = JSON.parse(vm.runInContext(`
    (() => {
      let alive = 0; let badType = 0;
      for (const m of Mobs.list()) {
        if (!MOB_TYPES[m.type]) badType++;
        if (!m.dead && !m.gone) alive++;
      }
      return JSON.stringify({queue: spawnQueue.length, alive, badType, state: battleState});
    })()
  `, ctx));
  assert.strictEqual(r.state, 'fighting', '开战后应进入战斗态');
  assert.strictEqual(r.queue, 0, '部署队列应清空(怪全部入场)');
  assert.strictEqual(r.badType, 0, '每只已部署怪的 type 都应是 MOB_TYPES 注册种(undefined 怪种在此现形)');
  assert.ok(r.alive > 0, '场上应有存活怪物(开战刷新)');
});

/* ============ 装备 T4: Avatar.setArmor 穿戴层冒烟(THREE 段执行链) ============ */

test('装备 T4 冒烟: setArmor 单穿/全穿/换件/卸空 + update 泵帧不炸(THREE 桩全放行罩执行链)', () => {
  const ctx = boot();
  assert.doesNotThrow(() => vm.runInContext(`
    /* T1 管线造 worn: 手工栈形经 wornPut 穿入(equipment-core 全局已加载) */
    const w = mkWorn();
    Avatar.setArmor(w); /* 空穿声明(幂等起点, 卸甲路径) */
    w.helmet = {id: 'helmet_iron', dur: 330};
    Avatar.setArmor(w); /* 单穿头盔 */
    w.chestplate = {id: 'chestplate_netherite', dur: 1184};
    w.leggings = {id: 'leggings_gold', dur: 210};
    w.boots = {id: 'boots_diamond', dur: 858};
    Avatar.setArmor(w); /* 四件盔甲全穿(glider 槽空, 签名五槽) */
    w.helmet = {id: 'helmet_diamond', dur: 726}; /* 换件(同槽异件) */
    Avatar.setArmor(w);
    w.helmet.dur = 3; /* 磨损只变 dur: 同目标幂等, 不重建 */
    Avatar.setArmor(w);
    Avatar.update(1 / 30, 10); /* 泵帧: overlay 层与动画链共存 */
    Avatar.setArmor(mkWorn()); /* 全卸(退场/死亡卸甲路径) */
    Avatar.update(1 / 30, 10);
  `, ctx), 'setArmor 全路径应在桩环境完整跑通(结构逻辑归 held-item 工厂直测)');
});

/* ============ 竞技场战场特效账本收口: 残留龙息弹/毒云重开即拆 ============ */

test('竞技场 FX 收口: 残留龙息弹/毒云在重开(startBattle→resetBattleFx)即拆, 独自材质按到期路径 dispose', () => {
  const ctx = boot();
  /* 造两笔活账: 一颗飞行中的龙息弹(共享几何/材质, 只摘网格) +
     一朵毒云(独自 disc 材质 + 六朵 puff + 独自 puffMat, 按到期路径拆) */
  vm.runInContext(`
    globalThis.__fxDispose = 0;
    breathBalls.push({mesh: {}});
    clouds.push({disc: {material: {dispose() { globalThis.__fxDispose++; }}},
      puffs: [{}, {}, {}, {}, {}, {}],
      puffMat: {dispose() { globalThis.__fxDispose++; }}});
    startBattle(); /* 与按 R 同一条重开路(退场 cleanup 也走 resetBattleFx) */
  `, ctx);
  assert.strictEqual(vm.runInContext('breathBalls.length', ctx), 0, '龙息弹账本清空');
  assert.strictEqual(vm.runInContext('clouds.length', ctx), 0, '毒云账本清空');
  assert.strictEqual(vm.runInContext('globalThis.__fxDispose', ctx), 2, '独自材质两份都 dispose(不泄漏 GPU 资源)');
});

/* ============ T-NPC-10 接线: 镇民链挂载覆盖 + 进镇摆 14 实体 ============ */

/* 备忘③: boot 冒烟覆盖债——js/town-npc.js 与 14 个 look 文件波次一不挂
   index.html 冒烟探不到, 本票挂载后此债清。本测双面: ①静态面——boot()
   同款解析清单必须含镇民链文件(漏挂=冒烟静默跳过, 此处红); ②行为面——
   真实装载序下链上符号在位+look 全注册+注册快照 20 条(挂载序错=调用期
   解析不到, 此处红)。链序静态断言另守于 test/conventions.test.js 装载序
   门(hand-view 先例同款分工)。 */
test('T-NPC-10 挂载覆盖: boot 冒烟扫到镇民链 19 文件 · 链上符号在位 · look 全注册 · 真实装载序下注册快照 20 条', () => {
  const ctx = boot();
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1].replace(/^js\//, ''));
  /* T-NPC-13 扩列(数据跟随): behavior-core 入挂载覆盖清单(conventions gate 链序同源枚举, 两清单同步防漂移) */
  const townFiles = ['mob-look/town_a01.js', 'mob-look/town_a02.js', 'mob-look/town_a03.js',
    'mob-look/town_g01.js', 'mob-look/town_v01.js', 'mob-look/town_v02.js',
    'mob-look/town_v03.js', 'mob-look/town_v04.js', 'mob-look/town_v05.js',
    'mob-look/town_v06.js', 'mob-look/town_v07.js', 'mob-look/town_v08.js',
    'mob-look/town_v09.js', 'mob-look/town_v10.js',
    'town-interact-core.js', 'town-npc-anchor-core.js', 'town-npc-behavior-core.js',
    'town-npc-registry.js', 'town-npc.js'];
  for (const f of townFiles) {
    assert.ok(srcs.includes(f), 'boot 扫描清单缺 ' + f + '(备忘③: 挂载后冒烟必须覆盖新挂载文件)');
  }
  /* 行为面: 装载期 declare 全注册(look 缺一件注册表校验即炸的同源面) */
  const keys = [...vm.runInContext('MobLookKit.keys()', ctx)];
  const TOWN_KEYS = ['town_a01', 'town_a02', 'town_a03', 'town_g01', 'town_v01',
    'town_v02', 'town_v03', 'town_v04', 'town_v05', 'town_v06', 'town_v07',
    'town_v08', 'town_v09', 'town_v10'];
  for (const k of TOWN_KEYS) {
    assert.ok(keys.includes(k), 'look 档案 ' + k + ' 未注册(装载期 declare 缺席)');
  }
  for (const sym of ['TOWN_NPC_ANCHORS', 'TOWN_NPCS', 'anchorOf', 'townPatrolState',
    'townNpcRegistry', 'mkTownNpcPuppet', 'placeTownNpc']) {
    assert.notStrictEqual(vm.runInContext('typeof ' + sym, ctx), 'undefined',
        '镇民链符号 ' + sym + ' 未装载(挂载序/漏挂, 真实加载序下必须可达)');
  }
  assert.strictEqual(vm.runInContext('townInteractRegistry().length', ctx), 20,
      '真实装载序下注册快照 20 条(9 既有 + 11 npc, T-NPC-10)');
});

test('T-NPC-10 进镇摆放 14 实体(状态探针, 不恢复现场): advSetDim(town) 同步摆傀儡 — 快照对账注册表+anchorOf · 镇内幂等不翻倍 · 离镇清场', () => {
  const ctx = boot();
  vm.runInContext('switchMode("adventure")', ctx);
  assert.strictEqual(vm.runInContext('MODES.cur && MODES.cur.id', ctx), 'adventure');
  vm.runInContext('AdventureMode.adv.advSetDim("town")', ctx);
  assert.strictEqual(vm.runInContext('AdventureMode.adv.advNetherState().dim', ctx), 'town');
  /* 观测缝: A.advTownState() 扩 puppets 只读快照(T-SEAM-04 挂点先例扩形;
     快照=纯标量 {id, look, x, y, z, yaw}, JSON 往返可测, 不含 THREE 对象) */
  const hasPuppets = vm.runInContext('(() => { const s = AdventureMode.adv.advTownState();' +
    ' return !!(s && Array.isArray(s.puppets)); })()', ctx);
  assert.ok(hasPuppets, 'A.advTownState().puppets 挂点透出(T-NPC-10 摆放未接线=红本体)');
  const st = JSON.parse(vm.runInContext(
      'JSON.stringify(AdventureMode.adv.advTownState().puppets)', ctx));
  assert.strictEqual(st.length, 14, '恰 14 实体(10 村民 + G01 + 3 动物, 动物随注册表 category 一并摆放)');
  /* 逐实体对账: id/look 单源注册表, 坐标=anchorOf 站位 + 站立面 y+1 */
  const rows = JSON.parse(vm.runInContext(
      'JSON.stringify(TOWN_NPCS.map((r) => ({id: r.id, key: r.key, anchorId: r.anchorId})))', ctx));
  const rowById = {};
  for (const r of rows) rowById[r.id] = r;
  for (const p of st) {
    const row = rowById[p.id];
    assert.ok(row, '摆放实体「' + p.id + '」在注册表(零私生 id)');
    assert.strictEqual(p.look, row.key, '「' + p.id + '」look=注册表 key(id→key 单源派生)');
    const w = JSON.parse(vm.runInContext(
        'JSON.stringify(anchorOf(' + JSON.stringify(row.anchorId) + '))', ctx));
    assert.deepStrictEqual([p.x, p.y, p.z], [w.x, w.y + 1, w.z],
        '「' + p.id + '」站位=(' + w.x + ',' + (w.y + 1) + ',' + w.z + ')(anchorOf 派生, 站立面 y+1)');
    assert.strictEqual(typeof p.yaw, 'number', '「' + p.id + '」yaw 在快照(face→yaw 消费面)');
  }
  /* 镇内重复进镇: 幂等不翻倍(dim===advDim 首行守卫同源) */
  vm.runInContext('AdventureMode.adv.advSetDim("town")', ctx);
  assert.strictEqual(vm.runInContext('AdventureMode.adv.advTownState().puppets.length', ctx), 14,
      '镇内重复进镇不重摆不翻倍(幂等)');
  /* 离镇清场: 出镇后快照回空(下次进场新摆, 与建机/弃机同节拍) */
  vm.runInContext('AdventureMode.adv.advSetDim("overworld")', ctx);
  const off = vm.runInContext('(() => { const s = AdventureMode.adv.advTownState();' +
    ' return Array.isArray(s.puppets) ? s.puppets.length : -1; })()', ctx);
  assert.strictEqual(off, 0, '离镇清场: puppets 快照回空(弃机半边同款)');
});

test('经典脚本防静默覆盖: focus paramsFor 与 robot robotParamsFor 互不覆盖', () => {
  const ctx = boot();
  const res = JSON.parse(vm.runInContext(`
    JSON.stringify({
      focusIsCpt: typeof paramsFor === 'function' && paramsFor('cpt', 2).isi > 0,
      robotHasSlots: typeof robotParamsFor === 'function' && robotParamsFor(ROBOT_LEVELS[0]).slots >= 1,
    })
  `, ctx));
  assert.strictEqual(res.focusIsCpt, true, 'focus-levels 的 paramsFor 不应被后续脚本静默覆盖');
  assert.strictEqual(res.robotHasSlots, true, 'robot-levels 应暴露独立全局名 robotParamsFor');
});
