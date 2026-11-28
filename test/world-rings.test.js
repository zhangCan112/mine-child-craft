'use strict';
/* 全图常驻 + 编辑管线集成测试 (js/world.js) — node --test (零依赖)
   运行: node --test test/world-rings.test.js
   手法与 boot.test.js 相同: THREE/DOM 以全放行桩代之, 驱动真实的
   pumpRemesh 管线(Worker 构造在桩环境抛错 → 正好覆盖同步兜底路径)。
   距离环 LOD 层 2026-11-07 退役(T14 用户拍板), 本文件从「距离环形态机」
   语义改写为「全图全细节常驻」语义: 建场渐进铺满(近块/远块全进全细节
   表) · 玩家移动不触发卸载/降级 · 编辑优先消费 · 环参数退役防复活钉。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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

function loadWorld(env) { // env: 沙盒键覆盖(低核档用例注入触屏+2核 navigator)
  const sandbox = {
    console: {log() {}, warn() {}, error() {}},
    performance: {now: () => 0},
    requestAnimationFrame() {},
    THREE: mkAny(), document: mkAny(), navigator: {maxTouchPoints: 0},
    location: {search: '?wtSize=160', protocol: 'file:'}, // W4-00 钉回归基线档(file:// Worker 兜底路径本测试的被测对象, 不变)
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener() {},
  };
  Object.assign(sandbox, env || {});
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const f of ['config.js', 'shape-core.js', 'daylight-core.js', 'light-core.js', 'voxel.js', 'cascade-core.js',
    'fluid-core.js', 'mesh-core.js', 'texture-atlas.js', 'world.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  /* 桥: 全图常驻的公开可观察状态(词法名 → 外部访问) */
  vm.runInContext(`
    globalThis.__w = {
      clearWorld, rebuildAll, pumpRemesh, pos, setBlockRaw, markDirty, flushDirty,
      get full(){ return chunkMeshes; },
      get fillQueueLen(){ return fillQueue.length; },
      /* 铺满队列观察面(T-W13 红测试钉面): 未派发次序/键集 + 在途/编辑面;
         重排函数缺席时 undefined(实现前 red 的正因) */
      reorderFillQueue: (typeof reorderFillQueue === 'function') ? reorderFillQueue : undefined,
      fillQueueKeys: () => fillQueue.map((it) => it.k),
      fillQueuedKeys: () => Array.from(fillQueued),
      inFlightKeys: () => Array.from(inFlight.keys()),
      remeshKeys: () => Array.from(remeshQueue),
      VIEW, NCX, NCZ,
      ringMounted: (typeof ringMounted === 'function') ? ringMounted : null, /* W4-05 L-13
        红相容差(报备): 引擎脚下圈只读查询缺位=null(红因 AssertionError), 落位后即真函数
        ——不裸铺名, 既有测试在红相不受装具炸牵连(conventions §7.4 口径) */
    };
  `, ctx);
  /* 跨域数组产物在宿主侧 JSON 往返(conventions §7.1-1): 桥箭头活在 vm 域,
     就地 JSON.parse 产物仍是 vm-realm 数组 — deepStrictEqual 比原型,
     跨 realm 内容全同也红, 往返必须在宿主侧做(sized-world run() 先例) */
  const w = ctx.__w;
  for (const f of ['fillQueueKeys', 'fillQueuedKeys', 'inFlightKeys', 'remeshKeys']) {
    const vmFn = w[f];
    w[f] = () => JSON.parse(JSON.stringify(vmFn()));
  }
  return w;
}

/* 排空队列: pump 每帧预算 8, 跑到铺满队列空(渐进构建的"数帧内铺满") */
function drain(w, frames) {
  for (let i=0; i<frames; i++) w.pumpRemesh(8);
}

test('全图常驻: 建场渐进铺满 — 近块远块全细节, 全图 100 区块驻留(含空气区块空记账)', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8); // 玩家在区块(0,0)中心附近
  w.setBlockRaw(8, 5, 8, 3); // 近处: 区块(0,0)
  w.setBlockRaw(120, 5, 120, 3); // 远处: 区块(7,7) — 旧距离环语义会降 LOD, 现在全细节
  w.rebuildAll();
  drain(w, 20);
  assert.ok(w.full.has('0,0'), '近块进全细节表');
  assert.ok(w.full.has('7,7'), '远块也进全细节表(不再降 LOD)');
  assert.strictEqual(w.full.size, w.NCX * w.NCZ, '全图区块全驻留(空气区块记空数组)');
  assert.strictEqual(w.fillQueueLen, 0, '铺满队列应排空');
});

test('全图常驻: 玩家走远 — 不卸载不降级, 零形态翻转', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.setBlockRaw(8, 5, 8, 3);
  w.setBlockRaw(120, 5, 120, 3);
  w.rebuildAll();
  drain(w, 20);
  const sizeBefore = w.full.size;
  w.pos.set(120, 10, 120); // 走到对角
  drain(w, 20);
  assert.ok(w.full.has('0,0') && w.full.has('7,7'), '两地区块都保持全细节驻留');
  assert.strictEqual(w.full.size, sizeBefore, '驻留数不变(无卸载)');
  assert.strictEqual(w.fillQueueLen, 0, '移动不产生新缺口(无形态切换队列)');
});

test('编辑管线: markDirty 的区块下帧被消费(同步兜底路径)', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.setBlockRaw(8, 5, 8, 3);
  w.rebuildAll();
  drain(w, 20);
  assert.ok(w.full.has('0,0'));
  w.setBlockRaw(9, 6, 9, 4); // 编辑近块
  w.markDirty(9, 9);
  w.pumpRemesh(2); // 一帧内消费(编辑优先)
  assert.ok(w.full.has('0,0'), '重建后仍在全细节表');
});

test('全图常驻·退役钉: VIEW 不再有距离环参数, 低核档不再分档环半径', () => {
  const desk = loadWorld(); // 缺省沙盒: 桌面
  assert.strictEqual(desk.VIEW.fullChunks, undefined, 'fullChunks 已退役');
  assert.strictEqual(desk.VIEW.lodChunks, undefined, 'lodChunks 已退役');
  assert.strictEqual(desk.VIEW.lodStep, undefined, 'lodStep 已退役');
  const low = loadWorld({navigator: {maxTouchPoints: 5, hardwareConcurrency: 2}}); // 低核触屏
  assert.deepStrictEqual(Object.keys(low.VIEW), Object.keys(desk.VIEW), '低核档与桌面档 VIEW 键集一致(环半径分档退役)');
  assert.strictEqual(low.VIEW.fogNear, desk.VIEW.fogNear, '雾观感边界不受档位影响');
});

/* ============ W4-05 L-13: 脚下圈只读查询 ringMounted(cx, cz, r) ============
   js/world.js 新增引擎函数(U6 稿 C4/拆解 §3.3 W4-05「改动面」): 只读 chunkMeshes,
   以 (cx, cz) 为心、切比雪夫距离 ≤ r 的区块(越界的不计)全部已服务才真;
   空区块(记账空数组)算已服务——与铺满账面同一凭据; 不改队列/预算/任何状态。
   装配层经 typeof 守卫调用期解析(world.js 不在过渡页装具宿主域), 引擎函数不认玩家。
   红因: 实现前 ringMounted === null → AssertionError「world.js 须导出 ringMounted」
   (桥接红相容差口径见 loadWorld 注)。 */
test('W4-05 L-13 脚下圈读数: 全服务真 / 缺一假 / 空区块算已服务(r=1 恰 3×3, 越界不计)', () => {
  const w = loadWorld();
  assert.strictEqual(typeof w.ringMounted, 'function',
      'world.js 须导出 ringMounted 只读查询(实现前桥接为 null)');
  /* 全服务真: 建场渐进铺满后, 玩家所在区块(0,0)的 r=1 脚下圈 3×3 全已服务 */
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.setBlockRaw(8, 5, 8, 3);
  w.rebuildAll();
  drain(w, 20);
  assert.strictEqual(w.fillQueueLen, 0, '铺满排空(前置)');
  assert.strictEqual(w.ringMounted(0, 0, 1), true, '全服务 → 真');
  /* 缺一假: 脚下圈任一区块未服务即假(揭幕闸等它) */
  w.full.delete('1,0');
  assert.strictEqual(w.ringMounted(0, 0, 1), false, '脚下圈缺一 → 假');
  /* 空区块算已服务: 记账空数组 = 已服务(与铺满账面同一凭据), 补回空数组即真 */
  w.full.set('1,0', []);
  assert.strictEqual(w.ringMounted(0, 0, 1), true, '空区块(空数组记账)算已服务 → 真');
  /* 只读: 调用前后账面逐键同形(不改任何状态) */
  const keysBefore = [...w.full.keys()].sort();
  w.ringMounted(0, 0, 1);
  assert.deepStrictEqual([...w.full.keys()].sort(), keysBefore, '只读: 键集不变');
});

test('W4-05 L-13 越界不计: 环越出世界网格的区块不参与判定, 界内缺一照假', () => {
  const w = loadWorld();
  assert.strictEqual(typeof w.ringMounted, 'function',
      'world.js 须导出 ringMounted 只读查询(实现前桥接为 null)');
  w.clearWorld();
  /* 角块 (0,0) 的 r=1 环含 8 邻, 其中 5 邻越界(负坐标)——只服务界内 4 块即真 */
  for (const k of ['0,0', '1,0', '0,1', '1,1']) w.full.set(k, []);
  assert.strictEqual(w.ringMounted(0, 0, 1), true,
      '越界邻居不计: 界内 3×3 全服务即真(角块环)');
  w.full.delete('1,1');
  assert.strictEqual(w.ringMounted(0, 0, 1), false, '界内缺一照假(越界豁免不扩到界内)');
});

test('W4-05 L-13 r=1 恰 3×3: r 是区块单位, 距 2 的区块不进判定(r=2 才要)', () => {
  const w = loadWorld();
  assert.strictEqual(typeof w.ringMounted, 'function',
      'world.js 须导出 ringMounted 只读查询(实现前桥接为 null)');
  w.clearWorld();
  for (let cx = 3; cx <= 5; cx++) {
    for (let cz = 3; cz <= 5; cz++) w.full.set(cx + ',' + cz, []);
  }
  assert.strictEqual(w.ringMounted(4, 4, 1), true, 'r=1: 3×3 环全服务 → 真');
  assert.strictEqual(w.ringMounted(4, 4, 2), false,
      'r=2 语义对照: (6,4) 未服务 → 假(钉 r 单位=区块, 3×3 非 5×5)');
  /* 引擎函数不认玩家: pos 在远处不影响判定 */
  w.pos.set(120, 10, 120);
  assert.strictEqual(w.ringMounted(4, 4, 1), true, '读数与玩家位置无关(装配层算区块心)');
});

/* ============ T-W13 铺块排序修正: 脚下圈先行(缺陷票, 红→绿钉) ============
   缺陷(真浏览器探针 tw4-fill-order-probe · out-fwt-83d5de0-480): rebuildAll
   在 loadScene 末尾按「当时 pos」排序, 越线/回程门传送都先建场后 advTeleport
   — 到达点区块在未派发队列名次落到 321–674/900, 脚下圈(±1 的 3×3, 揭幕闸
   等的那个圈)挂好拖到 1.4–3.0s。应然: 出生/传送(pos 唯一写面 = ModeKit.spawn,
   不变量 I12)之后未派发队列按新位重排, 脚下圈位列队首区。
   核心不变量: 只动次序 — 结果集合不变(不增删跳过任何铺块任务, 在途与
   编辑队列不染指), worldCells 内容零影响(确定性快照是另一面, 已有测试锁)。 */

test('铺块排序: 传送之后脚下圈先行 — 到达区块 ±1 环位列队首区(越线/回程门同型)', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8); // 旧位: 区块(0,0) 附近
  w.rebuildAll(); // 建场收尾: 按旧位升序(缺陷现场: 量距中心定格在旧位)
  const far = '8,8'; // 传送到达区块(对角内侧, 3×3 环完整不触边)
  w.pos.set(136, 10, 136); // 传送(pos 写面): 到达区块(8,8)
  assert.ok(w.fillQueueKeys().indexOf(far) >= 90,
      '重排前到达点区块在旧位序的队尾区(现网名次 321–674/900 的 vm 同型)');
  w.reorderFillQueue(); // ← T-W13 新引擎面: 未派发队列按当前位置重排(接线钉在 mode-kit.test)
  const keys = w.fillQueueKeys();
  assert.strictEqual(keys[0], far, '到达区块位列队首');
  const ring = [];
  for (let cx = 7; cx <= 9; cx++) for (let cz = 7; cz <= 9; cz++) ring.push(cx + ',' + cz);
  assert.deepStrictEqual(keys.slice(0, 9).slice().sort(), ring.sort(),
      '脚下圈 3×3 占满队首九席(揭幕闸等的那个圈)');
});

test('铺块排序·核心不变量: 只动次序 — 未派发键集合恒等, fillQueued 随行', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.rebuildAll();
  w.pos.set(136, 10, 136);
  const orderBefore = w.fillQueueKeys();
  const multisetBefore = orderBefore.slice().sort();
  const queuedBefore = w.fillQueuedKeys().slice().sort();
  w.reorderFillQueue();
  assert.deepStrictEqual(w.fillQueueKeys().slice().sort(), multisetBefore,
      '不丢不重不增: 未派发键多重集守恒');
  assert.deepStrictEqual(w.fillQueuedKeys().slice().sort(), queuedBefore,
      'fillQueued 与队列随行一致');
  assert.notDeepStrictEqual(w.fillQueueKeys(), orderBefore,
      '次序确实变了(重排非空操作 — 防空转假修)');
});

test('铺块排序·边界: 幂等; 编辑队列不受扰; 空队列不抛', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.rebuildAll();
  w.pos.set(136, 10, 136);
  w.markDirty(9, 9); // 编辑面先在队(铺块排序不得染指)
  w.flushDirty();
  const remesh0 = w.remeshKeys();
  w.reorderFillQueue();
  const once = w.fillQueueKeys();
  assert.deepStrictEqual(w.remeshKeys(), remesh0, '编辑队列原样(重排只理铺满队列)');
  w.reorderFillQueue();
  assert.deepStrictEqual(w.fillQueueKeys(), once, '幂等: 二次重排次序不变');
  w.clearWorld();
  w.reorderFillQueue(); // 空队列: 不抛
});

test('铺块排序·在途面: 已派发不回退, 重排只理未派发段(Worker 派发路径)', () => {
  const w = loadWorld({
    /* Worker 构造成功即走 Worker 派发路径; onmessage 不回 → 派发后恒在途 */
    Worker: class {
      postMessage(m) {}
    },
  });
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.rebuildAll();
  w.pumpRemesh(0); // Worker 在场: 帧预算 = VIEW.dispatch(8), 派发 8 个进在途
  const inFlight0 = w.inFlightKeys().slice().sort();
  assert.strictEqual(inFlight0.length, 8, 'Worker 路径就位: 一帧派发 8 个进在途');
  w.pos.set(136, 10, 136);
  w.reorderFillQueue();
  assert.deepStrictEqual(w.inFlightKeys().slice().sort(), inFlight0,
      '在途集合原样(不回退不重复派发 — 切图传送落在同步段, 同步段外传送同款纪律)');
  const undelivered = w.fillQueueKeys();
  assert.strictEqual(undelivered.length + inFlight0.length, w.NCX * w.NCZ,
      '任务账守恒: 在途 + 未派发 = 全图区块数');
  assert.strictEqual(undelivered[0], '8,8', '未派发段队首 = 到达区块(脚下圈先行)');
  assert.deepStrictEqual(w.fillQueuedKeys().slice().sort(), undelivered.slice().sort(),
      'fillQueued 恰为未派发段(派发即出账)');
});

test('铺块排序·终态: 中途传送加重排仍铺完全图 — 全驻留零缺口(结果集合不变)', () => {
  const w = loadWorld();
  w.clearWorld();
  w.pos.set(8, 10, 8);
  w.setBlockRaw(8, 5, 8, 3); // 旧位近块(区块(0,0))
  w.setBlockRaw(120, 5, 120, 3); // 旧位远块(区块(7,7))
  w.rebuildAll();
  drain(w, 3); // 先铺一部分(旧位序前段, 同步兜底路径每帧 8)
  w.pos.set(136, 10, 136); // 中途传送(死亡/睡醒类同步段外传送同型)
  w.reorderFillQueue();
  drain(w, 40);
  assert.strictEqual(w.full.size, w.NCX * w.NCZ, '全图区块全驻留: 重排不产生缺口');
  assert.strictEqual(w.fillQueueLen, 0, '队列排空: 不丢任何铺块任务');
  assert.ok(w.full.has('0,0') && w.full.has('9,9'),
      '旧位近块与到达点区块终态都在(集合不变, 内容面由十场景确定性快照锁)');
});
