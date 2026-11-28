'use strict';
/* 过渡页装配层 (js/transition-page.js) 单测 + 渐晕链端到端 + D 组源守卫 — node --test (零依赖)
   运行: node --test test/transition-page.test.js
   W4-05 红测试面 L-7..L-12/L-14 与 D 组护栏(拆解 §3.3 W4-05):
   - L-7 挂点甲端到端: 按下即盖 → 提交一帧 → onclick(≥槽同步段, 读数未就绪) →
     逐帧 tick: 闸保持 ≤250 → 格片 108 片 → 750 → 元素移除(装配, 可控 rAF/时钟/读数桩);
   - L-8 超快点按: 没提交一帧就 onclick → 走原体、无元素残留(R5);
   - L-9 抛错不留死页(A9/C5): onclick 内抛错 → 过渡页收、异常照抛;
   - L-10 挂点乙(真链): advVeilFire 后 #portalVeil 按 kind 换装; 满格后读数就绪 →
     立即揭, 未就绪 → 封顶; advVeilReset 清内容层与格片(渐晕链端到端);
   - L-11 会话复位不打架: 挂点甲盖着时走一场渐晕复位 → 挂点甲的元素仍在;
   - L-12 推进不逃逸: 步骤里抛错 → 收盖、不向外抛(卡与 veilStep 两面);
   - L-14 切图抛错(事实 g): advVeilArrive 抛错 → 相位进 out、渐晕淡出到空闲;
   - D 组: switchMode/advGoHome 不进异步回调(C2/A4) · advVeilArrive 恰一处且入 try、
     四处 loadScene 调用点到 advTeleport 先后序不变(C1/A3) · 重入口卡清单守门 ·
     E1 兜底定时器在 bootOverride()/switchMode('arena') 之后起表且在 finally 内。
   装具: test/helpers/veil-harness.js(宿主域桥接 + 可控时钟/rAF/读数桩 + loadScene
   可控桩), 头注记三处与既有装具的刻意差异。
   红因口径(conventions §7.4): 两新件缺位 → require 容错为 null → 各测试首断言红
   (AssertionError「js/transition-page(-core).js 须存在」); L-14 红因 = AssertionError
   (现网相位卡 'in', 后续帧每帧重抛, opacity 恒 '1')。假 DOM 一律 mkEl(§7.2)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const H = require('./helpers/veil-harness.js');

const DT = 1000 / 60; /* 帧 dt(ms): 产线主循环节拍 */
const mainSrc = () => fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
const advSrc = () => fs.readFileSync(path.join(ROOT, 'js/modes/adventure.js'), 'utf8');

/* ---------- 挂点甲驱动助手(镜像 main.js 接线契约的调用形) ---------- */
/* wrappedClick = main.js 的 try { 原体 } finally { cardDone(耗时) } 包装形 */
function wrappedClick(opts) {
  const t0 = H.now();
  try {
    H.advance(opts.ms); /* onclick 原体内的同步建场段(时长=测试注入) */
    if (opts.throwErr) throw opts.throwErr;
  } finally {
    H.TP.cardDone(H.now() - t0);
  }
}
function cardEl() {
  return H.elById('transCard');
}
function elChild(el, cls) {
  return Array.from(el.children).filter((c) => c.classList.contains(cls));
}

/* ---------- 段 A: 装配直测(L-7/L-8/L-9/L-12) ---------- */

test('W4-05 L-7a 装配九缝在位: veilShow/veilArrived/veilStep/veilClear/cardArm/cardRelease/' +
    'cardDone/cardWillBuild/tick 全为函数(缺件=装具容错 null 即红)', () => {
  assert.ok(H.TP, 'js/transition-page.js 须存在且可 require(实现前 MODULE_NOT_FOUND)');
  for (const k of ['veilShow', 'veilArrived', 'veilStep', 'veilClear', 'cardArm',
    'cardRelease', 'cardDone', 'cardWillBuild', 'tick']) {
    assert.strictEqual(typeof H.TP[k], 'function', '装配层缝 ' + k + ' 在位');
  }
});

test('W4-05 L-7 挂点甲端到端: 按下即盖+不抢输入+换装 → 一帧 → onclick(≥槽, 读数未就绪)' +
    ' → 逐帧 tick: 闸保持 ≤250 → 格片 108 片首片 0ms → 750 → 元素移除', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  H.probe.set(() => false); /* 读数未就绪(可控读数桩) */
  /* pointerdown 预判会建场 → cardArm(挂点甲接线契约的调用形) */
  H.TP.cardArm(H.Core.dress({mount: 'card'}));
  const el = cardEl();
  assert.ok(el && el.parentNode !== null, '按下即盖: #transCard 元素在 DOM');
  assert.ok(el.classList.contains('tp') && el.classList.contains('tp-night'),
      '皮: class tp + 夜空皮色类(表 SKIN, 一套 class 两挂点共用)');
  const contents = elChild(el, 'tp-content');
  assert.strictEqual(contents.length, 1, '内容层 .tp-content 恰一层');
  assert.strictEqual(contents[0].textContent, '正在铺方块…', '那句话照表 COPY(C8 字面)');
  assert.strictEqual(el.style.pointerEvents, 'none', '按下阶段不抢输入(pointerEvents none)');
  /* 一帧: rAF 回调 → markPainted(「提交过一帧」检测, 可控 rAF 手动放帧) */
  H.flushRaf();
  assert.strictEqual(H.TP.cardWillBuild(), true, '提交过一帧 → willBuild 真(R4)');
  /* onclick: ≥槽同步段(250), 读数未就绪 → 揭幕闸 */
  wrappedClick({ms: 250});
  for (let i = 0; i < 9; i++) H.TP.tick(DT); /* 225ms < 250 */
  assert.ok(el.parentNode !== null, '闸内保持盖(≤250ms 不揭)');
  const tilesPre = H.elById('transTiles');
  assert.ok(!tilesPre || tilesPre.parentNode === null, '闸内格片层不挂 DOM');
  H.TP.tick(DT); /* 第 250ms → 封顶开揭 */
  const tiles = H.elById('transTiles');
  assert.ok(tiles && tiles.parentNode !== null, '封顶 250 开揭(揭幕层挂 DOM)');
  assert.strictEqual(tiles.children.length, 108, '揭幕层 12×9=108 片');
  assert.strictEqual(tiles.children[0].style.transitionDelay, '0ms',
      '首片 0ms 延迟(中心先清, 表 MOTION)');
  for (let i = 0; i < 31; i++) H.TP.tick(DT); /* 750ms 揭完 + 收 */
  assert.strictEqual(el.parentNode, null, '揭完收: #transCard 元素移除');
  const tilesPost = H.elById('transTiles');
  assert.ok(!tilesPost || tilesPost.parentNode === null, '格片层随收撤');
});

test('W4-05 L-8 超快点按: 没提交一帧就 onclick → 走原体、无元素残留(R5 立即撤)', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  H.probe.set(() => false);
  H.TP.cardArm(H.Core.dress({mount: 'card'}));
  const el = cardEl();
  assert.ok(el && el.parentNode !== null, '按下即盖(元素在)');
  assert.strictEqual(H.TP.cardWillBuild(), false, '未放帧: 没提交过一帧(R5)');
  let bodyRan = false;
  const t0 = H.now();
  try {
    H.advance(80); /* onclick 原体(快速点按的短同步段) */
    bodyRan = true;
  } finally {
    H.TP.cardDone(H.now() - t0);
  }
  assert.ok(bodyRan, '原体照走(盖不盖都不拦切换)');
  assert.strictEqual(el.parentNode, null, '无元素残留(盖着但没提交过一帧 → 立即撤)');
  assert.strictEqual(H.TP.cardWillBuild(), false, '回空闲');
  assert.doesNotThrow(() => {
    for (let i = 0; i < 5; i++) H.TP.tick(DT);
  }, '收盖后 tick 不炸不复活');
  assert.strictEqual(el.parentNode, null, 'tick 不复活元素');
});

test('W4-05 L-9 抛错不留死页(A9/C5): onclick 内抛错 → 过渡页收(finally)、异常照抛', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  H.probe.set(() => false);
  H.TP.cardArm(H.Core.dress({mount: 'card'}));
  H.flushRaf(); /* 已提交一帧(盖着走 onclick) */
  const el = cardEl();
  assert.ok(el.parentNode !== null, '盖着');
  assert.throws(() => wrappedClick({ms: 30, throwErr: new Error('建场炸')}),
      /建场炸/, '异常照抛(cardDone 在 finally, 不吞不拦)');
  assert.strictEqual(el.parentNode, null, '过渡页收: 抛错路径同样收盖');
});

test('W4-05 L-12 推进不逃逸: 步骤里抛错 → 收盖、不向外抛(卡 tick 面 + veilStep 真链面)', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  /* 卡面: 闸等待期读数桩抛错 → tick 不外抛 + 收盖 */
  H.probe.set(() => false);
  H.TP.cardArm(H.Core.dress({mount: 'card'}));
  H.flushRaf();
  wrappedClick({ms: 300}); /* ≥槽 + 读数在 → 揭幕闸 */
  H.probe.set(() => {
    throw new Error('读数炸');
  });
  assert.doesNotThrow(() => {
    for (let i = 0; i < 8; i++) H.TP.tick(DT);
  }, 'tick 内部异常不向主循环逃逸(呈现层 bug 最坏=没盖住, 不是卡死)');
  const el = cardEl();
  assert.ok(!el || el.parentNode === null, '收盖吞错');
  /* veil 面: 真链一场, 满格后读数桩抛错 → update 帧不外抛 + 渐晕仍收 */
  H.fresh(); /* 会话入口(L-12 先于段 B 跑, 此处首启会话) */
  H.unlockSouth(); /* 南缘越线解锁前置 */
  H.veilCtl.loadSceneThrow = null;
  H.veilCtl.loadSceneMs = 300;
  H.pos.x = 40.5; H.pos.y = 25; H.pos.z = (H.api.WORLD_D - 1) + 0.5;
  const step = () => {
    H.advance(DT);
    H.AdventureMode.update(DT / 1000);
  };
  step(); /* 首帧: 越线瞬间 advVeilFire(kind edge) */
  let full = false;
  for (let i = 0; i < 40 && !full; i++) {
    full = H.seamLog.some((r) => r[0] === 'veilArrived');
    if (!full) step();
  }
  assert.ok(full, '满格到达(veilArrived 缝)');
  H.probe.set(() => {
    throw new Error('读数炸');
  });
  assert.doesNotThrow(() => {
    for (let i = 0; i < 80; i++) step();
  }, 'veilStep 内部异常不向模式 update 逃逸');
  assert.strictEqual(String(H.pv().style.opacity), '0', '渐晕仍收(不卡死页)');
  const pvContent = elChild(H.pv(), 'tp-content');
  assert.strictEqual(pvContent.length, 0, '内容层随收清');
});

/* ---------- 段 B: 渐晕链端到端(L-10/L-11/L-14) ---------- */

/* 真链驱动: 南缘越线发令(镜像既有装具 T8 组5 配方: 首帧 update 即 fire, 无站桩)。
   步进与可控时钟对齐(seamLog 时戳 = 帧累计), 满格/揭幕/收起用缝记账探测,
   不硬数帧(浮点累计 24 帧 = 0.4s 满格沿)。 */
function veilSession() {
  H.fresh(); /* 会话入口(每场独立 init: 会话复位表跑表, 渐晕/冷却归净) */
  if (H.A.advNetherState().map !== 'home') H.A.advSetMap('home'); /* 发令图强制归位:
      越线触发线 home 图专属(advEdgeTick advMap!=='home' 早退), 上一场 arrive 可能
      切在远征图——不靠存档节流的侥幸 */
  H.unlockSouth(); /* 南缘越线解锁前置(装具剧本, 见 harness 注) */
  const step = () => {
    H.advance(DT);
    H.AdventureMode.update(DT / 1000);
  };
  H.pos.x = 40.5; H.pos.y = 25; H.pos.z = (H.api.WORLD_D - 1) + 0.5;
  const log = {
    fireAt: -1, arrivedAt: -1, arrivedMs: 0, tilesAt: -1, clearedAt: -1,
  };
  step(); /* 发令帧 */
  const show = H.seamLog.find((r) => r[0] === 'veilShow');
  assert.ok(show, 'advVeilFire 末尾接线 veilShow(挂点乙)');
  log.fireAt = show[1];
  /* 换装快照(发令帧): 全场跑完 veilClear 会清内容层——换装/文案断言用此刻快照,
     收尾断言(内容层清)用全场后的实况, 两面不混(裁决修订 2026-11-28) */
  const pvSnap = H.pv();
  log.skinCls = String(pvSnap.className || '');
  log.contentTexts = elChild(pvSnap, 'tp-content').map((c) => c.textContent);
  for (let i = 0; i < 40 && log.arrivedAt < 0; i++) {
    const a = H.seamLog.find((r) => r[0] === 'veilArrived');
    if (a) {
      log.arrivedAt = a[1];
      log.arrivedMs = a[2];
    } else step();
  }
  assert.ok(log.arrivedAt > 0, '满格到达(veilArrived 缝被调)');
  for (let i = 0; i < 60 && log.tilesAt < 0; i++) {
    const t = H.seamLog.find((r) => r[0] === 'veilStep' && r[2] === 'tiles');
    if (t) log.tilesAt = t[1];
    else step();
  }
  for (let i = 0; i < 60 && log.clearedAt < 0; i++) {
    const c = H.seamLog.find((r) => r[0] === 'veilClear' && r[1] > log.fireAt); /* 只认本场:
        fresh()/init 的会话复位也走 advVeilReset→veilClear, 那条在发令前 */
    if (c) log.clearedAt = c[1];
    else step();
  }
  return log;
}

test('W4-05 L-10 挂点乙(真链): advVeilFire 后 #portalVeil 按 kind 换装; 满格读数就绪' +
    ' → 立即揭 / 未就绪 → 封顶 250; advVeilReset 清内容层与格片', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  H.veilCtl.loadSceneThrow = null;
  H.veilCtl.loadSceneMs = 300; /* 同步段 300ms ≥ 槽 200 → 分流到揭幕闸 */
  /* 场 A: 读数就绪 → 立即揭 */
  H.seamLog.length = 0;
  H.probe.set(() => true);
  const sa = veilSession();
  const showA = H.seamLog.find((r) => r[0] === 'veilShow');
  assert.strictEqual(showA[2], 'edge', 'gate.kind 透传(edge)');
  assert.strictEqual(showA[3], 'desert', 'gate.to 透传(南缘→沙漠)');
  assert.ok(sa.skinCls.includes('tp-warmwhite'), '按 kind 换装: 暖白皮(edge, 表 SKIN)');
  assert.ok(!sa.skinCls.includes('tp-purple') && !sa.skinCls.includes('tp-night'),
      '不串皮(紫/夜空不挂)');
  assert.ok(sa.contentTexts.length >= 1, '渐晕内容层在(发令帧快照)');
  assert.ok(sa.contentTexts.some((t) => t === '正在去沙漠…'),
      '那句话照表 COPY(edge→desert)');
  assert.ok(sa.arrivedMs >= 200, '同步段读数进核(blockMs ' + sa.arrivedMs + ' ≥ 槽 200)');
  const relA = sa.tilesAt - sa.arrivedAt;
  assert.ok(relA >= 0 && relA <= 20,
      '读数就绪 → 立即揭(满格后 ' + relA.toFixed(1) + 'ms 内开揭, 不到封顶)');
  assert.ok(sa.clearedAt > 0, '会话收尾接线 veilClear(advVeilReset 内)');
  const pvEl = H.pv(); /* 全场后实况(换装快照见 sa.skinCls/contentTexts) */
  assert.strictEqual(String(pvEl.style.opacity), '0', '渐晕淡出收起(既有退场段原样)');
  /* 场 A 收尾面: 内容层与格片清空(advVeilReset 清内容层与格片) */
  assert.strictEqual(elChild(pvEl, 'tp-content').length, 0, '内容层清');
  const tilesA = H.elById('transTiles');
  assert.ok(!tilesA || tilesA.parentNode === null, '格片清');
  /* 场 B: 读数未就绪 → 恰封顶揭 */
  H.seamLog.length = 0;
  H.probe.set(() => false);
  const sb = veilSession();
  const relB = sb.tilesAt - sb.arrivedAt;
  assert.ok(relB >= 245 && relB <= 272,
      '读数未就绪 → 恰封顶揭(满格后 ' + relB.toFixed(1) + 'ms ≈ 250, C7 槽值; ' +
      '窗含 16.7ms 帧粒度的浮点边界一帧)');
  assert.ok(sb.clearedAt > 0 && String(H.pv().style.opacity) === '0', '未就绪场同样走到收起');
});

test('W4-05 L-11 会话复位不打架: 挂点甲盖着时走一场渐晕(到 advVeilReset) → 挂点甲的元素仍在', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  H.veilCtl.loadSceneThrow = null;
  H.veilCtl.loadSceneMs = 300;
  H.probe.set(() => false);
  /* 挂点甲先盖: 按下 + 提交一帧(尚未 onclick) */
  H.TP.cardArm(H.Core.dress({mount: 'card'}));
  H.flushRaf();
  const el = cardEl();
  assert.ok(el && el.parentNode !== null, '挂点甲盖着');
  assert.strictEqual(H.TP.cardWillBuild(), true, '提交过一帧(盖着待 onclick)');
  /* 真链渐晕一场(veilSession 自带 fresh + 发令图归位 home: 南缘越线去沙漠) */
  H.seamLog.length = 0;
  const slog = veilSession();
  assert.ok(slog.clearedAt > 0, '渐晕会话走到复位(veilClear)');
  assert.ok(el.parentNode !== null, '会话复位不打架: 挂点甲的元素仍在');
  assert.strictEqual(H.TP.cardWillBuild(), true, '挂点甲状态未被渐晕复位清掉');
  assert.ok(elChild(H.pv(), 'tp-content').length === 0, '渐晕侧确实清了内容层');
  /* 收尾: 释放卡(测试间隔离) */
  H.TP.cardRelease();
  assert.strictEqual(el.parentNode, null, 'cardRelease 收盖(回空闲)');
});

test('W4-05 L-14 切图抛错(事实 g): advVeilArrive 抛错 → 相位进 out、渐晕淡出到空闲' +
    '(现网红因: 相位卡 in, 后续帧每帧重抛, opacity 恒 1)', () => {
  assert.ok(H.TP && H.Core, '两新件在位(实现前 MODULE_NOT_FOUND)');
  H.resetVeilState();
  if (H.A.advNetherState().map !== 'home') H.A.advSetMap('home'); /* 发令图强制归位
      (越线 home 图专属; 此刻 loadSceneThrow 未注入, 归位走真链无扰) */
  H.unlockSouth(); /* 南缘越线解锁前置(L-14 不走 veilSession, 手动驱动面) */
  H.probe.set(() => true);
  H.veilCtl.loadSceneMs = 300;
  H.veilCtl.loadSceneThrow = new Error('L14 建场炸'); /* 切图抛错注入(真链: advSetMap→loadScene) */
  const step = () => {
    H.advance(DT);
    H.AdventureMode.update(DT / 1000);
  };
  H.pos.x = 40.5; H.pos.y = 25; H.pos.z = (H.api.WORLD_D - 1) + 0.5;
  step(); /* 发令帧 */
  const errs = [];
  let full = false;
  for (let i = 0; i < 40 && !full; i++) {
    try {
      step();
    } catch (e) {
      errs.push(e);
      full = true; /* 满格帧: arrive 内切图炸出(try 无 catch, 异常照抛) */
    }
  }
  assert.strictEqual(errs.length, 1, '满格帧切图抛错穿出(异常照抛, 不吞)');
  assert.ok(/L14 建场炸/.test(String(errs[0])), '抛的是建场错(真链可达 loadScene)');
  /* finally 相位已进 out: 后续帧不再抛 + 渐晕淡出到空闲 */
  let late = 0;
  for (let i = 0; i < 40; i++) {
    try {
      step();
    } catch {
      late++; /* 现网: 卡 in 每帧重抛 → late 40 → 断言红; 绿: finally 进 out → 0 */
    }
  }
  assert.strictEqual(late, 0, '相位已进 out: 后续帧零抛(现网红因: 卡 in 每帧重抛)');
  assert.strictEqual(String(H.pv().style.opacity), '0', '渐晕淡出收起(死页收掉, 事实 g)');
  H.veilCtl.loadSceneThrow = null; /* 清场(测试间隔离) */
});

/* ---------- 段 C: D 组护栏与源文本守门(现网已绿的不凑红, 钉住红线) ---------- */

test('W4-05 D-G1 异步回调接线守门(C2/A4): switchMode 与 advGoHome 的调用不在任何' +
    ' setTimeout / requestAnimationFrame 回调里', () => {
  /* 平衡括号扫定时器/rAF 调用 span, 目标调用点落在 span 内即红。
     点击仍是同步切(A4): 时序锚是一字不改的设计红线。 */
  const timerHeads = ['setTimeout(', 'requestAnimationFrame('];
  const scan = (src, label) => {
    for (const head of timerHeads) {
      let from = 0;
      for (;;) {
        const i0 = src.indexOf(head, from);
        if (i0 < 0) break;
        from = i0 + head.length;
        let depth = 1;
        let i = from;
        for (; i < src.length && depth > 0; i++) {
          if (src[i] === '(') depth++;
          if (src[i] === ')') depth--;
        }
        const span = src.slice(from, i);
        assert.ok(!/switchMode\(/.test(span),
            label + ': switchMode 不得进 ' + head + ' 回调(C2 同步切)');
        assert.ok(!/advGoHome\(/.test(span),
            label + ': advGoHome 不得进 ' + head + ' 回调(C2 同步切)');
      }
    }
  };
  scan(mainSrc(), 'js/main.js');
  scan(advSrc(), 'js/modes/adventure.js');
});

test('W4-05 D-G2 advVeilArrive 恰一处且入 try(C1); loadScene 建场到 advTeleport 落位' +
    '先后序不变(A3)', () => {
  const src = advSrc();
  /* 恰一处调用(+一处定义): try/finally 接线不许再加旁路调用点 */
  const nDef = src.split('function advVeilArrive').length - 1;
  assert.strictEqual(nDef, 1, 'advVeilArrive 定义恰一');
  const nCall = (src.match(/advVeilArrive\(\)/g) || []).length - nDef; /* 定义形参()同形, 扣掉 */
  assert.strictEqual(nCall, 1, 'advVeilArrive 调用点恰一处(现值含定义 ' +
      (nCall + nDef) + ' 处 advVeilArrive() 字样)');
  /* 调用点入 try 块且 finally 在其后(满格分支 try { arrive } finally { 相位 out }) */
  const i0 = src.indexOf('function advVeilTick');
  assert.ok(i0 >= 0, 'advVeilTick 在位');
  const i1 = src.indexOf('\nfunction ', i0);
  const body = src.slice(i0, i1 > 0 ? i1 : src.length);
  const iTry = body.indexOf('try {');
  const iCall = body.indexOf('advVeilArrive()');
  const iFin = body.indexOf('finally');
  assert.ok(iTry >= 0, '满格分支入 try 块(抛错也进 out, 事实 g)');
  assert.ok(iTry < iCall && iCall >= 0, 'advVeilArrive 调用落在 try 内');
  assert.ok(iFin > iCall, 'finally 跟随其后(相位置 out/veilArrived 不因抛错跳过)');
  /* 建场→落位序(注释剥离后扫描——序注/文档注释是文档, 不是调用, 不喂扫描器)。
     块结构实况(裁决修订 2026-11-28): 四处 loadScene 调用点分属两类块——
     三块「建场+落位」同块(advSetDim / advSetMap / 模式 init 尾段), 块内
     loadScene 恒先于 advTeleport(切图先建场后落位, T-W13 序不变红线);
     一块纯重建(advOverworldReload, 只建场零落位, 落位由调用方直喂——
     钉「零 advTeleport」防落位塞回重建块)。 */
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
  const heads = [...src.matchAll(/\nfunction /g)].map((m) => m.index);
  const blocks = heads.map((h, k) => src.slice(h, k + 1 < heads.length ? heads[k + 1] : src.length));
  let seq = 0;
  let rebuild = 0;
  for (const raw of blocks) {
    const b = strip(raw);
    const li = b.indexOf('loadScene(');
    if (li < 0) continue;
    const ti = b.indexOf('advTeleport(');
    if (ti < 0) {
      rebuild++;
      continue;
    }
    seq++;
    assert.ok(ti > li, '块内 loadScene 建场先于 advTeleport 落位(序不变红线)');
  }
  assert.strictEqual(seq, 3, '建场+落位同块恰三(实见 ' + seq + ')');
  assert.strictEqual(rebuild, 1, '纯重建块恰一(advOverworldReload: 只建场零落位, 实见 ' +
      rebuild + ')');
  const total = (strip(src).match(/loadScene\(/g) || []).length;
  assert.strictEqual(total, 4, 'loadScene 调用点恰四处(实见 ' + total + ')');
});

test('W4-05 D-G3 重入口卡清单守门: main.js 五张卡清单(竞技场/建造/坦克/探险/体验馆), ' +
    '注册表其余行恰是 gated:false 且非 dev 的训练营三行', () => {
  const m = mainSrc();
  const FIVE = ['arena', 'build', 'tank', 'adventure', 'showroom'];
  for (const id of FIVE) {
    assert.ok(m.includes('\'' + id + '\''),
        'main.js 缺重入口卡 id \'' + id + '\'(按下前导只挂五张重入口卡, 清单须显式)');
  }
  /* 注册表每张卡非此即彼: 不在清单里的恰是训练营类三行(gated:false 且非 dev) */
  const reg = fs.readFileSync(path.join(ROOT, 'js/mode-registry.js'), 'utf8');
  const rows = [...reg.matchAll(/\{id: '([a-z]+)'([^}]*)\}/g)].map((x) => ({
    id: x[1],
    rest: x[2],
  }));
  assert.ok(rows.length >= 8, '注册表行全见(实解析 ' + rows.length + ' 行)');
  for (const r of rows) {
    const inList = FIVE.includes(r.id);
    const trainee = /gated: false/.test(r.rest) && !/dev: true/.test(r.rest);
    assert.ok(inList !== trainee,
        '注册表卡 ' + r.id + ' 非此即彼: 在清单 XOR 训练营类(gated:false 且非 dev)');
  }
});

test('W4-05 D-G5 E1 兜底定时器位次: sp.remove() 定时器在 bootOverride()/switchMode(\'arena\')' +
    ' 之后起表(源文本序), 且在 finally 内', () => {
  const src = mainSrc();
  const i0 = src.indexOf('function init() {');
  assert.ok(i0 >= 0, 'init 在位');
  const i1 = src.indexOf('\nfunction ', i0);
  const body = src.slice(i0, i1 > 0 ? i1 : src.length);
  const iTimer = body.indexOf('setTimeout(() => sp.remove(), 600)');
  assert.ok(iTimer >= 0, '兜底定时器在位(600ms remove)');
  const iBoot = body.indexOf('bootOverride()');
  const iSwitch = body.indexOf('switchMode(\'arena\')');
  assert.ok(iBoot > 0 && iSwitch > 0, '启动两分支在位');
  assert.ok(iTimer > iBoot && iTimer > iSwitch,
      '定时器须在 bootOverride()/switchMode(\'arena\') 之后起表(现网红因: 定时器在前, ' +
      '600ms 从挂 .done 起表吃掉首屏真缺口)');
  const iFin = body.indexOf('finally');
  assert.ok(iFin >= 0 && iTimer > iFin, '定时器挪进 finally(启动异常也兜底移除)');
});
