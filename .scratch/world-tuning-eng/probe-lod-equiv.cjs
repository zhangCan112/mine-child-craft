'use strict';
/* probe-lod-equiv.cjs — T-W2c R6 打回修复 等值对照探针(装配全链回放 vs 判定面)
   跑法: node .scratch/world-tuning-eng/probe-lod-equiv.cjs
   目的: 证明「升档条件摘除 demoLodMeshes.has 排除项」修复后, 装配面(真
   demo-lod.js 装配链 vm 回放: tick/预算切片/serve 挂载/探针 diff)与判定面
   (demo-lod-core.js demoLodSimulate 纯函数)在同一走查脚本下闸判据一致:
   - 闸0 预算: 单批最大 ≤ 8(两面同线)
   - 闸2 口径: 每区块单趟至多降 1 升 1(装配面 = Exec 切片执行面包装计数,
     与判定面 pick 执行面同口径)
   - 闸1 口径: 走2 零翻转 — 判定面全程 total===0; 装配面稳态后零重触发
     (首回摆动稳态化 = WA-8 重铺残差, 复核令留痕口径, 两面各自闸线达标即等值)
   - 常驻上界: 三走全程 chunkMeshes.size ≤ 201 锚(装配面帧采样; 判定面
     maxFull 同脚本)
   读数残差(逐值 total)按 WA-8 语义留痕不判等, 归因(诊断 diag-walk3-trace
   实证): 判定面 simulate = 「第二趟语义」— runPass(false) 就位趟静默滑入
   走完全程建账, 计数趟账面已就位; 装配面回放 = 「单趟语义」— PO 点钮传送
   就位只铺起点环内(WA-8), 走的这一趟里区块距从滞回带 (tUp,tDown) 穿过
   tUp 线触发的入环升档是真实合法翻转(spec §2.3.2 入环即升档, 每区块恰
   1 次、预算内)。两面记账点亦不同(可见切换帧 diff vs 预算切片帧)。 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkBoot} = require(path.join(__dirname, '..', '..', 'test', 'helpers', 'demo-boot.js'));

const ROOT = path.join(__dirname, '..', '..');
const rows = [];
const row = (o) => rows.push(o);
const flat = (o) => JSON.parse(JSON.stringify(o));
const flush = () => new Promise((r) => setImmediate(r));
const flushAll = async () => { for (let i = 0; i < 8; i++) await flush(); };

/* ===== 面 A: 判定面(probe-lod-gate 同款 vm 装载; 走查主配置 320²) ===== */
const ctxA = vm.createContext({console});
for (const f of ['config.js', 'voxel.js', 'texture-atlas.js',
  'demo-lod-registry.js', 'demo-lod-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctxA, {filename: f});
}
const A = vm.runInContext(`({
  script: demoLodScript, simulate: demoLodSimulate,
  C: JSON.parse(JSON.stringify(DEMO_LOD_CONST)),
})`, ctxA);
const PARAMS = {ringR: A.C.ringR, hysteresis: A.C.hysteresis,
  flipBudget: A.C.flipBudget, walkSpeed: A.C.walkSpeed};
const BOUNDS = {ncx: 20, ncz: 20}; /* 320²(M=2)→ 20×20 区块(W1-2 §7.1) */

const faceA = (kind) => {
  const script = flat(A.script(kind, {walkSpeed: A.C.walkSpeed}));
  const sim = flat(A.simulate(script, PARAMS, {bounds: BOUNDS}));
  let maxDown = 0;
  let maxUp = 0;
  for (const k of Object.keys(sim.perChunk)) {
    maxDown = Math.max(maxDown, sim.perChunk[k].down);
    maxUp = Math.max(maxUp, sim.perChunk[k].up);
  }
  return {total: sim.total, maxBatch: sim.maxBatch,
    maxDown: maxDown, maxUp: maxUp, maxFull: sim.maxFull};
};

/* ===== 面 B: 装配全链回放(demo-lod-replay.test.js 同款装具) ===== */

const bootAsm = async () => {
  const b = mkBoot({search: '?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1'});
  b.load();
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
  await flushAll();
  /* 时钟缝 + per-chunk 包装计数(共享词法环境 function 重绑定 — 观测面,
     不改判定逻辑; Exec = tick 预算切片执行点, 与判定面 pick 同口径) */
  b.run('clock.js', 'var __t = 0; var __downCount = {}; var __upCount = {}; ' +
    'var __maxFull = 0; ' +
    'demoLodReplayNow = function () { return __t; }; ' +
    '(function () { var od = demoLodExecDown, ou = demoLodExecUp; ' +
    'demoLodExecDown = function (k) { __downCount[k] = (__downCount[k] || 0) + 1; return od(k); }; ' +
    'demoLodExecUp = function (k) { __upCount[k] = (__upCount[k] || 0) + 1; return ou(k); }; })();');
  /* PO 走查流程前置: 切「开」→ settle(切档翻转属切换账, 不属本趟) */
  b.run('on.js', 'DemoHost.requestTier("lod", "on"); demoLodSettle();');
  return b;
};
const clickReplay = (b, kind) => {
  b.run('click.js', '(function () { var root = document.getElementById("demoLodReplay"); ' +
    'for (var i = 0; i < root.children.length; i++) { var c = root.children[i]; ' +
    'if (c.dataset && c.dataset.replay === "' + kind + '" && ' +
    'typeof c.onclick === "function") { c.onclick(); return; } } })();');
};
/* 帧推进 + 常驻 full 采样(每帧后取 chunkMeshes.size 极值) */
const runAsm = (b, n) => {
  b.run('frames.js', 'for (var i = 0; i < ' + n + ' && demoLodReplayState.active; i++) { ' +
    '__t += 16.67; demoLodTick(); ' +
    'if (chunkMeshes.size > __maxFull) __maxFull = chunkMeshes.size; }');
};
const readAsm = (b) => JSON.parse(b.probe('JSON.stringify(' +
  '{active: demoLodReplayState.active, total: demoLodProbe.total, ' +
  'maxBatch: demoLodProbe.maxBatch, downs: __downCount, ups: __upCount, ' +
  'maxFull: __maxFull})'));
const resetCounts = (b) => {
  b.run('reset.js', '__downCount = {}; __upCount = {};');
};
/* lapStart 起算点后重置包装账 — 对齐「本趟」口径(判定面计数趟 = 就位趟后) */
const perMax = (r) => {
  let maxDown = 0;
  let maxUp = 0;
  for (const k of Object.keys(r.downs)) maxDown = Math.max(maxDown, r.downs[k]);
  for (const k of Object.keys(r.ups)) maxUp = Math.max(maxUp, r.ups[k]);
  return {maxDown: maxDown, maxUp: maxUp};
};

/* 装配面走查(回放轮一次全程; 走1/走3 推到 done 封顶, 走2 分稳态/续走/终了) */
const faceB = async (kind) => {
  const b = await bootAsm();
  clickReplay(b, kind);
  if (kind === 'walk2') {
    /* 走2 ≈ 148s ≈ 8880 帧(vm 全推太重 — 测试 R3 同切法): 2200 到稳态段 */
    runAsm(b, 2200);
    const steady = readAsm(b);
    resetCounts(b); /* 稳态段起算 — 稳态后零重触发口径(闸1 装配面) */
    runAsm(b, 1500); /* 续走约 8 来回(纯稳态段) */
    const st2 = readAsm(b);
    runAsm(b, 9000); /* 推到 done */
    const end = readAsm(b);
    const pm2 = perMax(st2);
    const pmE = perMax(end);
    return {kind: kind, steady: steady, steadyPost: st2, end: end,
      steadyZero: st2.total === steady.total && pm2.maxDown === 0 && pm2.maxUp === 0,
      endZero: end.total === st2.total && pmE.maxDown === 0 && pmE.maxUp === 0,
      maxBatch: Math.max(steady.maxBatch, st2.maxBatch, end.maxBatch),
      maxFull: Math.max(steady.maxFull, st2.maxFull, end.maxFull),
      active: {mid: st2.active, end: end.active}};
  }
  /* 走1/走3: 推 120(lapStart 起算帧; frame0 传送就位在首帧)→ 重置本趟账
     → 循环推到 done(active 守卫; 走3 plan 长于 walk1, 2000/轮封顶 8 轮) */
  runAsm(b, 120);
  resetCounts(b);
  let guard = 0;
  runAsm(b, 2000);
  while (readAsm(b).active && guard++ < 8) runAsm(b, 2000);
  const end = readAsm(b);
  const pm = perMax(end);
  return {kind: kind, end: end, done: !end.active,
    maxBatch: end.maxBatch, maxFull: end.maxFull,
    maxDown: pm.maxDown, maxUp: pm.maxUp};
};

/* ===== 对照主流程 ===== */

const C = A.C;
const main = async () => {
  /* 前置对照: 静立零翻转 — 判定面 L5 静立 10s */
  {
    const frames = Array.from({length: 10 * 60}, () => ({x: 156, z: 124}));
    const sim = flat(A.simulate({frames}, PARAMS, {bounds: BOUNDS}));
    row({gate: '前置', act: '静立10s@L5(判定面)', total: sim.total,
      batch: sim.maxBatch, ok: sim.total === 0 && sim.maxBatch === 0,
      note: '两面同线: 静立段零翻转'});
  }

  /* 三走等值对照(闸线 = 单批 ≤8 / 每区块 1|1 / 上界 ≤201; 走2 附加零线) */
  for (const kind of ['walk1', 'walk2', 'walk3']) {
    const a = faceA(kind);
    const b = await faceB(kind);
    const label = {walk1: '走1 直线往返(L5, 64格往返)',
      walk2: '走2 原地晃动(L6 ±8×20)',
      walk3: '走3 跨区块行走(L7 ±8×20)'}[kind];
    if (kind === 'walk2') {
      /* 闸1: 判定面全程零翻转(第二趟账面已就位); 装配面稳态后零重触发 */
      const okA = a.total === 0 && a.maxBatch === 0;
      const okB = b.steadyZero && b.endZero && b.active.mid === true &&
        b.active.end === false && b.maxBatch <= C.flipBudget;
      row({gate: '闸1 等值', act: label + ' — 判定面', total: a.total,
        batch: a.maxBatch, perMax: a.maxDown + '|' + a.maxUp,
        maxFull: a.maxFull, ok: okA && a.maxFull <= 201,
        note: '全程 total===0(闸1 判定面口径; 第二趟语义账面已就位)'});
      row({gate: '闸1 等值', act: label + ' — 装配面', total: b.end.total +
          '(稳态化 ' + b.steady.total + ')', batch: b.maxBatch,
        perMax: b.maxDown === undefined ? '—' : '0|0(稳态后)',
        maxFull: b.maxFull, ok: okB && b.maxFull <= 201,
        note: '稳态后零重触发(装配面口径); 首回稳态化 ' + b.steady.total +
          ' 次 = WA-8 重铺残差留痕'});
    } else {
      /* 走1/走3: 闸线等值 = 两面各自 maxBatch ≤8 + 1|1 + 上界 201;
         total 差异 = 单趟(真实路径穿越升档) vs 第二趟(账面已就位)语义
         残差, 留痕归因不判等 */
      const okA = a.maxBatch <= C.flipBudget && a.maxDown <= 1 && a.maxUp <= 1 &&
        a.maxFull <= 201;
      const okB = b.done && b.maxBatch <= C.flipBudget &&
        b.maxDown <= 1 && b.maxUp <= 1 && b.maxFull <= 201;
      row({gate: '闸0/闸2 等值', act: label + ' — 判定面', total: a.total,
        batch: a.maxBatch, perMax: a.maxDown + '|' + a.maxUp,
        maxFull: a.maxFull, ok: okA,
        note: '第二趟语义(就位趟已建账); 闸线达标'});
      row({gate: '闸0/闸2 等值', act: label + ' — 装配面', total: b.end.total,
        batch: b.maxBatch, perMax: b.maxDown + '|' + b.maxUp,
        maxFull: b.maxFull, ok: okB,
        note: '单趟语义: 入环升档 = 真实合法翻转(每区块恰 1 次 — 诊断留痕); ' +
          '与判定面读数差 = 单趟 vs 第二趟语义残差, WA-8 口径留痕不判等'});
    }
  }

  /* 输出 */
  let allOk = true;
  console.log('== 等值对照: 装配全链回放(vm) vs 判定面 demoLodSimulate ==');
  console.log('| 闸 | 动作 | 本趟翻转 | 单批最大 | 每区块最大(降|升) | maxFull | 判定 | 备注 |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    allOk = allOk && r.ok;
    console.log('| ' + r.gate + ' | ' + r.act + ' | ' + (r.total !== undefined ? r.total : '—') +
      ' | ' + (r.batch !== undefined ? r.batch : '—') +
      ' | ' + (r.perMax || '—') +
      ' | ' + (r.maxFull !== undefined ? r.maxFull : '—') +
      ' | ' + (r.ok ? '一致' : '**不一致**') + ' | ' + (r.note || '') + ' |');
  }
  console.log('\n配置: R=' + C.ringR + ' B=' + C.hysteresis + ' N=' + C.downsample +
    ' 预算=' + C.flipBudget + '/帧 步速=' + A.C.walkSpeed +
    '格/s 站位锚 L5(156,124)/L6(184,124)/L7(192,124) 图 320²(20×20 区块)');
  console.log('总判定: ' + (allOk
    ? '装配面与判定面闸判据等值(≤8 / 1|1 / 走2 零·稳态零 / 上界 201)'
    : '存在不一致行'));
  process.exitCode = allOk ? 0 : 1;
};

main().catch((e) => { console.error(e); process.exitCode = 1; });
