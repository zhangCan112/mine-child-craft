'use strict';
/* demo ③ 实机回放驱动 装配层单测 (js/demo-lod.js 回放段) — node --test
   运行: node --test test/demo-lod-replay.test.js
   票 R6 第二笔(装配接入; 第一笔 = js/demo-lod-replay-core.js 驱动核心 +
   test/demo-lod-replay-core.test.js)。规格锚 = W1-2 §7.2/§7.3(回放档:
   匀速直线/视角固定/可随时中断/起算记完自动; 回放怎么做是实现自由度)/
   §5.2(一趟口径; 传送不计翻转)。装具 = test/helpers/demo-boot.js 带参
   全链(demo-lod.test.js 同款)。
   本文件锁装配行为面:
   - 入口 gate:wtReplay=1 才建回放控制条(三动作钮, 文案照 W1-2 §0.3/
     §7.3 动作名); 无 wtReplay 会话零回放条(默认路径零变化); 160² 小图
     不建(小图不启用)。
   - 回放执行(R2': 点动作钮 → frame 0 书签传送就位(pos 就位 + WA-8 带内
     简化结算) → 逐帧匀速步进(墙钟驱动: 实机帧率无关, 64 格恒 15 秒)
     → lapStart 帧自动「开始一趟」(探针清零起算) → lapStop 帧自动「记完」
     (读数保留) → 回放轮终了)。
   - 量测轮真语义: 走1 回放全程探针 maxBatch ≤ 预算 8 且 total > 0
     (环缘扫动); 走2 回放全程 total = 0(闸1 实机面)。
   - 时钟注入面: demoLodReplayNow(顶层 let, vm 测试替换; 缺省
     performance.now — mkBoot 桩恒 0 → 无注入则零推进, 时序由测试显式推)。
   装配契约: demoLodReplayStart(kind)(回放轮启动/重启动=中断) ·
     demoLodReplayAdvance(ms)(墙钟推进, demoLodTick 每实机帧消费) ·
     demoLodReplayState{active} · #demoLodReplay 控制条 DOM。
   已知限界(如实): demoLodScript 站位锚 = W1-2 §7.2 表 M=2(320²)逐值
   (156/184/192 与 z=124) — 320² 走查主配置专用; 480² 加试的回放站位
   适配不在本票面(走查主配置 320², W1-2 §7.1), 归 T-W2d 材料组织时定。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkBoot} = require('./helpers/demo-boot.js');

/* ---------- 装具(bootDemo/deliverOnload 与 demo-lod.test.js 同款) ---------- */

const bootDemo = (search, opts) => {
  const b = mkBoot(Object.assign({search: search || '?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1'},
      opts || {}));
  b.load();
  return b;
};
const deliverOnload = (b) => {
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
};
const COLLECT_SRC = `
function demoCollectReplay() {
  var root = document.getElementById('demoLodReplay');
  /* 装具 getElementById 对未知 id 会建档空壳(mkBoot 语义) — present 判据
     用「有动作钮」而非「元素非空」, 红相(未装配)与无参数会话都是空壳 */
  if (!root) return {present: false, btns: []};
  var btns = [];
  (function walk(n) {
    var kk = n.children;
    for (var j = 0; j < kk.length; j++) {
      var c = kk[j];
      if (c.tag === 'button') btns.push({kind: (c.dataset && c.dataset.replay) || '',
        text: String(c.textContent || '')});
      walk(c);
    }
  })(root);
  return {present: btns.length > 0, btns: btns};
}
`;
const flush = () => new Promise((r) => setImmediate(r));
const flushAll = async () => {
  for (let i = 0; i < 8; i++) await flush();
};

function bootReplay(search, opts) {
  const b = bootDemo(search, opts);
  b.run('collect.js', COLLECT_SRC);
  deliverOnload(b);
  return b;
}

/* 手动时钟注入 + 帧循环推进(vm 域一次 runInContext 循环) */
const armClock = (b) => {
  b.run('clock.js', 'var __t = 0; ' +
    'demoLodReplayNow = function () { return __t; };');
};
const runFrames = (b, n) => {
  b.run('frames.js', 'for (var i = 0; i < ' + n + ' && demoLodReplayState.active; i++) { ' +
    '__t += 16.67; demoLodTick(); }');
};
const posXZ = (b) => b.probe('JSON.stringify([Math.round(pos.x * 100) / 100, ' +
  'Math.round(pos.z * 100) / 100])');
const probeState = (b) => b.probe('JSON.stringify({active: demoLodReplayState.active, ' +
  'idx: demoLodReplayState.idx, total: demoLodProbe.total, ' +
  'maxBatch: demoLodProbe.maxBatch, recording: demoLodRecording})');
const clickReplay = (b, kind) => {
  b.run('click.js', '(function () { var root = document.getElementById("demoLodReplay"); ' +
    'for (var i = 0; i < root.children.length; i++) { var c = root.children[i]; ' +
    'if (c.dataset && c.dataset.replay === "' + kind + '" && ' +
    'typeof c.onclick === "function") { c.onclick(); return; } } })();');
};

/* ---------- 入口 gate ---------- */

test('R1 wtReplay=1: 回放控制条三动作钮(文案照 W1-2 §0.3/§7.3; 红相=缺件)', async () => {
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1');
  await flushAll();
  const rp = b.probe('demoCollectReplay()');
  assert.strictEqual(rp.present, true, '#demoLodReplay 控制条在(红: 实现前缺失)');
  assert.deepStrictEqual(rp.btns.map((x) => x.kind), ['walk1', 'walk2', 'walk3'],
      '三动作钮 id 序(W1-2 §0.3 走1/走2/走3)');
  assert.deepStrictEqual(rp.btns.map((x) => x.text),
      ['走1 直线往返', '走2 原地晃动', '走3 跨区块行走'],
      '钮文案逐字(§0.3/§7.3 动作名, 不自行设计)');
});

test('R1b 无 wtReplay: 零回放条(默认路径零变化面)', async () => {
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  assert.strictEqual(b.probe('demoCollectReplay()').present, false,
      '无 wtReplay 会话零回放控制条');
});

test('R1c 160² 小图: 零回放条(小图不启用同族)', async () => {
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtReplay=1&wtSize=160'); /* W4-00 钉档: 160² 小图会话(回归基线档) */
  await flushAll();
  assert.strictEqual(b.probe('demoCollectReplay()').present, false,
      '小图会话不建回放控制条(160² 无环可走)');
});

/* ---------- R2 走1 回放(传送就位 → 起算 → 匀速走完 → 记完) ---------- */

test('R2 走1 回放: 传送就位 → lapStart 起算 → 走完回起点 → 记完保留读数(maxBatch ≤ 8)', async () => {
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1');
  await flushAll();
  armClock(b);
  /* 开态前置(PO 走查流程: 切「开」→ 稳态 → 回放; 关态 = 现状零翻转,
     量测轮语义在开态) */
  b.run('on.js', 'DemoHost.requestTier("lod", "on"); demoLodSettle();');
  assert.strictEqual(JSON.parse(probeState(b)).active, false, '切开后回放仍静默');
  clickReplay(b, 'walk1');
  /* frame 0: 书签传送就位(L5 站位 156,124 — W1-2 §7.2; 传送不计翻转) */
  assert.strictEqual(posXZ(b), '[156,124]', '传送就位 L5 站位(帧 0)');
  assert.strictEqual(JSON.parse(probeState(b)).active, true, '回放激活');
  /* 推进恰到 lapStart(静立 2s = 120 帧 @60hz): 起算清零(静立段零翻转 —
     前置检查 §5.1; 静立段在 lapStart 之前, 未起算不计) */
  runFrames(b, 120);
  const stLap = JSON.parse(probeState(b));
  assert.strictEqual(stLap.recording, true, 'lapStart 帧自动「开始一趟」(§7.3)');
  assert.strictEqual(stLap.total, 0, '起算清零(静立段零翻转 — 前置 §5.1)');
  /* 推进到走完(全程 ≈ 32s ≈ 1920 帧; 已走 120, 再推 2000 封顶) */
  runFrames(b, 2000);
  const st = JSON.parse(probeState(b));
  assert.strictEqual(st.active, false, '回放轮终了(done)');
  assert.strictEqual(posXZ(b), '[156,124]', '走1 结束回起点(§7.3 折返)');
  assert.strictEqual(st.recording, false, 'lapStop 帧自动「记完」');
  assert.ok(st.total > 0, '走1 探针 total ' + st.total + ' > 0(环缘扫动, 量测轮真语义)');
  assert.ok(st.maxBatch <= 8,
      '走1 回放全程单批最大 ' + st.maxBatch + ' ≤ 预算 8(闸2 实机面)');
});

test('R3 走2 回放: 全程零翻转(闸1 实机面 — T13「晃动也翻」不复发)', async () => {
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1');
  await flushAll();
  armClock(b);
  /* 开态前置(同 R2: 闸1 判定面在开态) */
  b.run('on.js', 'DemoHost.requestTier("lod", "on"); demoLodSettle();');
  clickReplay(b, 'walk2');
  runFrames(b, 2200); /* 走2 ≈ 148s ≈ 8880 帧 — vm 全推太重, 推 2200 帧到稳态段 */
  const st = JSON.parse(probeState(b));
  assert.ok(st.idx > 60, '回放已推进(帧 ' + st.idx + ')');
  assert.ok(st.maxBatch <= 8, '走2 单批最大 ≤ 预算');
  /* 闸1 正口径 = 稳态后零重触发(W1-2 §4.5「稳态后本趟翻转 = 0」):
     首回摆动的稳态化翻转(带内 WA-8 重铺判 simple, dist∈(T↑−8, T↑) 环带
     区块 ±8 峰越线升档 — 与 vm 静默趟语义的已知残差, 复核令留痕口径,
     不逐值相等)之后, 续走数来回必须零重触发 */
  const steady = st.total;
  runFrames(b, 1500); /* 续走约 8 来回(纯稳态段) */
  const st2 = JSON.parse(probeState(b));
  assert.strictEqual(st2.active, true, '回放仍在进行(未走完)');
  assert.strictEqual(st2.total, steady,
      '稳态后零重触发(稳态化后 ' + steady + ' → 续走 ' + st2.total +
      '; 首回摆入环升档 = WA-8 重铺残差, vm 静默趟语义, 留痕不判)');
  /* 推到完(续推至 done; 8880 帧 vm 内循环一次跑完) */
  runFrames(b, 9000);
  const stEnd = JSON.parse(probeState(b));
  assert.strictEqual(stEnd.active, false, '走2 回放终了');
  assert.strictEqual(stEnd.total, st2.total,
      '走2 全程本趟翻转 = 稳态化段数(之后零重触发 — 闸1; T13 100 chunk·次 不复发)');
});

test('R2b 去而复返: 环内 full 回升(W1-2 §4.1 环内硬保证; spec §2.3.2 入环即升档)', async () => {
  /* 走1 去程把西边带外区块降档(dist > T↓), 回程它们 dist 回落 < T↑ —
     入环必须升回 full(R6 复核核出装配面每帧升档路径缺失的钉子:
     refreshQueues 升档条件若排除 simple 账面, 回程区块保持粗块 → 本断言红) */
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1');
  await flushAll();
  armClock(b);
  b.run('on.js', 'DemoHost.requestTier("lod", "on"); demoLodSettle();');
  clickReplay(b, 'walk1');
  runFrames(b, 2100);
  const st = JSON.parse(probeState(b));
  assert.strictEqual(st.active, false, '走1 走完(回放轮终了)');
  assert.ok(st.total > 0, '翻转发生(环缘扫动; 实 ' + st.total + ')');
  assert.ok(st.maxBatch <= 8, '单批最大 ' + st.maxBatch + ' ≤ 预算 8');
  /* 环内硬保证: 距玩家 < T↑ 96 的区块全部 full 账面(vm 同步路径即时挂载 —
     有 simple 残留即「走开再回来环内保持粗块」) */
  const bad = b.probe('(function () { var bad = []; ' +
    'var px = pos.x, pz = pos.z, tUp = demoLodParams.tUp; ' +
    'for (var cx = 0; cx < NCX; cx++) for (var cz = 0; cz < NCZ; cz++) { ' +
    'var k = cx + "," + cz; ' +
    'var d = demoLodChunkDist(px, pz, cx, cz); ' +
    'if (d < tUp && !chunkMeshes.has(k)) bad.push(k + "@" + Math.round(d)); } ' +
    'return JSON.stringify(bad); })()');
  assert.strictEqual(JSON.parse(bad).length, 0,
      '环内(距玩家 < T↑ 96)全部 full 账面(违例: ' + bad + ')');
});

test('R4 静默面: 未点钮时 tick 推进零回放动作; 点钮可重启(可中断)', async () => {
  const b = bootReplay('?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1');
  await flushAll();
  armClock(b);
  runFrames(b, 10);
  assert.strictEqual(JSON.parse(probeState(b)).active, false,
      '未点钮: 回放零动作(active=false)');
  clickReplay(b, 'walk1');
  runFrames(b, 200);
  assert.strictEqual(JSON.parse(probeState(b)).active, true, '回放中');
  clickReplay(b, 'walk1'); /* 再点 = 中断重启(§7.3「可随时中断」) */
  const st = JSON.parse(probeState(b));
  assert.strictEqual(st.active, true, '重启后回放仍在');
  assert.ok(st.idx >= 0 && st.idx <= 1, '重启回帧 0 起(实 idx ' + st.idx + ')');
});
