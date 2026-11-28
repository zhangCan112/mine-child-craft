'use strict';
/* demo ③ 实机回放驱动核心单测 (js/demo-lod-replay-core.js) — node --test
   运行: node --test test/demo-lod-replay-core.test.js
   票 R6(需求线裁定: 实机回放驱动器归工程线补; T-W2d iPad 5 实机量测 +
   PO 走查的可复现走查动作采样)。规格锚 = W1-2 定稿 §7.2(书签 L5/L6/L7
   站位) / §7.3(动作脚本: 匀速直线/视角固定/可中断/起算记完自动) /
   §5.2(一趟口径: 走1 出发前静立 2 秒后起算, 走2/走3 就位切换完成后起算)
   + T13 探针 v5 动作清单(world-edge-tickets.md)。
   本文件锁驱动核心纯函数面(装配 js/demo-lod.js 第二笔接入):
   - demoLodReplayPlan(script, opts): 回放计划 — 消费 demoLodScript 既有
     导出产物({kind, fps, frames}, 本笔不改 demo-lod-core), 把秒制帧序列
     重采样到实机节拍 opts.hz(iPad 五代 30fps 与桌面 60fps 的节拍适配;
     帧率是【实现自由度】W1-2 §7.3「回放怎么做是实现自由度」, 不写死);
     输出 {kind, fps(源), hz(实机), frames(逐帧格坐标, 匀速线性插值),
     teleports(frame 0 书签传送就位事件 — §5.2「书签传送不计翻转」,
     WA-8 传送帧带内简化结算), lapStartFrame(自动「开始一趟」帧),
     lapStopFrame(自动「记完」帧 — §7.3「开始与结束自动起算/记完」),
     totalFrames}。
   - demoLodReplayStep(plan, i): 单帧步进面(装配 tick 消费) — {x, z,
     teleport, startLap, stopLap, done}。
   数值纪律: 脚本路径/振幅/次数/静立全部来自 demoLodScript 产物与
   DEMO_LOD_CONST 槽锚(引锚名不写死); hz 由装配侧喂(实机节拍)。
   装载序: config.js → demo-lod-registry.js → demo-lod-core.js(既有产物
   源) → demo-lod-replay-core.js; 数据 JSON 往返摊平(conventions §7.1
   铁律 #1: vm 域 stringify 字符串 → 宿主域 parse)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCore() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-lod-registry.js', 'demo-lod-core.js',
    'demo-lod-replay-core.js']) {
    const p = path.join(__dirname, '..', 'js', f);
    if (!fs.existsSync(p)) continue; /* 红相纪律: 缺实现不炸装具, 断言自身红 */
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: f});
  }
  /* 数据面: vm 域 stringify 字符串 → 宿主域 parse(宿主原型, 铁律 #1);
     函数面直接桥接 */
  vm.runInContext(`
    globalThis.__vData = JSON.stringify({
      consts: (typeof DEMO_LOD_CONST !== 'undefined') ? DEMO_LOD_CONST : null,
    });
    globalThis.__v = {
      script: (typeof demoLodScript === 'function') ? demoLodScript : null,
      plan: (typeof demoLodReplayPlan === 'function') ? demoLodReplayPlan : null,
      step: (typeof demoLodReplayStep === 'function') ? demoLodReplayStep : null,
      stillFrames: (typeof DEMO_LOD_SWITCH_STILL !== 'undefined') ?
        DEMO_LOD_SWITCH_STILL : null,
    };
  `, ctx);
  return Object.assign(JSON.parse(ctx.__vData), ctx.__v);
}

const flat = (o) => JSON.parse(JSON.stringify(o));
/* 实现缺失守卫: 断言红而非 TypeError 炸(T-W2a 红相纪律) */
const need = (fn, name) => {
  if (typeof fn !== 'function') assert.fail('R6 实现未落: v.' + name);
  return fn;
};
const v = loadCore();
const SPEED = v.consts ? v.consts.walkSpeed : 4.317;

/* 源脚本(消费既有导出名 demoLodScript — 不改 demo-lod-core) */
const src1 = () => flat(need(v.script, 'script')('walk1', {walkSpeed: SPEED}));
const src2 = () => flat(need(v.script, 'script')('walk2', {walkSpeed: SPEED}));

/* ---------- demoLodReplayPlan: 同节拍(hz = 源 fps)零损透传 ---------- */

test('plan 同节拍: hz 缺省 = 源 fps, 帧序列逐帧一致, 传送/起算/记完帧就位', () => {
  const s = src1();
  const p = flat(need(v.plan, 'plan')(s, {}));
  assert.strictEqual(p.kind, 'walk1', 'kind 透传');
  assert.strictEqual(p.hz, s.fps, 'hz 缺省 = 源 fps(同节拍零损)');
  assert.strictEqual(p.totalFrames, s.frames.length, '同节拍帧数守恒');
  assert.deepStrictEqual(p.frames, s.frames, '同节拍坐标逐帧一致(零损透传)');
  assert.deepStrictEqual(p.teleports, [{frame: 0, x: 156, z: 124}],
      'frame 0 书签传送就位事件(L5 站位 156,124 — W1-2 §7.2; 传送不计翻转 §5.2)');
  /* 走1 起算 = 出发前静立 2 秒后(§5.2 一趟表); 静立段 = 源前 120 帧 */
  assert.strictEqual(v.stillFrames, 120, '源静立段 120 帧(2s @60fps)探针');
  assert.strictEqual(p.lapStartFrame, 120, 'lapStart = 静立结束帧(走1 §5.2)');
  assert.strictEqual(p.lapStopFrame, p.totalFrames - 1, 'lapStop = 末帧(自动记完)');
});

test('plan walk2: 起算 = 就位切换完成后首走动帧(§5.2 走2/走3 口径)', () => {
  const s = src2();
  const p = flat(need(v.plan, 'plan')(s, {}));
  assert.strictEqual(p.kind, 'walk2', 'kind 透传');
  assert.strictEqual(p.lapStartFrame, 1,
      '走2 lapStart = 1(就位切换完成后起算 — §5.2 一趟表)');
  assert.strictEqual(p.lapStopFrame, p.totalFrames - 1, 'lapStop = 末帧');
  assert.deepStrictEqual(p.teleports[0], {frame: 0, x: 184, z: 124},
      'L6 站位传送事件(184,124 — W1-2 §7.2)');
});

/* ---------- 重采样: 实机节拍适配(30fps iPad 五代 / 60fps 桌面) ---------- */

test('plan 重采样 30fps: 帧数折半, 时长守恒, 匀速步长翻倍(线性插值)', () => {
  const s = src1();
  const p = flat(need(v.plan, 'plan')(s, {hz: 30}));
  /* 帧数: 同一时长(秒)按 30hz 采样 → 约半(±1 取整) */
  const srcSec = (s.frames.length - 1) / s.fps;
  assert.ok(Math.abs(p.totalFrames - 1 - srcSec * 30) <= 1,
      '总帧数 = 时长 × 实机hz(±1 取整; 实 ' + p.totalFrames + ' vs 期望 ≈' +
      Math.round(srcSec * 30 + 1) + ')');
  /* 时长守恒: 末帧秒数与源末帧秒数差 ≤ 1/hz */
  const outSec = (p.totalFrames - 1) / p.hz;
  assert.ok(Math.abs(outSec - srcSec) <= 1 / 30 + 1e-9,
      '回放时长守恒(实 ' + outSec.toFixed(3) + 's vs 源 ' + srcSec.toFixed(3) + 's)');
  /* 匀速: 出发段相邻帧步长 = speed/hz(直线往返的东行段) */
  const lapStart = p.lapStartFrame;
  const a = p.frames[lapStart];
  const b = p.frames[lapStart + 1];
  const stepLen = Math.hypot(b.x - a.x, b.z - a.z);
  assert.ok(Math.abs(stepLen - SPEED / 30) < 0.02,
      '30hz 步长 = 4.317/30(匀速直线 §7.3; 实 ' + stepLen.toFixed(4) + ')');
  /* 起算帧随节拍映射: 静立 2s → round(2 × 30) = 60 */
  assert.strictEqual(p.lapStartFrame, 60, 'lapStart = round(2s × 30hz)');
  assert.strictEqual(p.lapStopFrame, p.totalFrames - 1, 'lapStop = 末帧');
  assert.deepStrictEqual(p.teleports[0], {frame: 0, x: 156, z: 124},
      '传送事件坐标不随重采样漂移(首帧 = 站位)');
});

test('plan 重采样 120fps 上采: 波形保形(走2 折返极值数不丢)', () => {
  const s = src2();
  const p = flat(need(v.plan, 'plan')(s, {hz: 120}));
  /* 折返点数: 源 20 来回三角波 = 41 个极值(含两端); 上采后极值数守恒
     (线性插值不产生新极值、不吞旧极值) */
  const turns = (frames) => {
    let n = 0;
    for (let i = 1; i < frames.length - 1; i++) {
      if ((frames[i].x - frames[i - 1].x) * (frames[i + 1].x - frames[i].x) < 0) n++;
    }
    return n;
  };
  const srcTurns = turns(s.frames);
  const outTurns = turns(p.frames);
  assert.ok(Math.abs(outTurns - srcTurns) <= 1,
      '上采 120hz 折返极值守恒(源 ' + srcTurns + ' / 实 ' + outTurns + ')');
  assert.ok(p.totalFrames > s.frames.length, '上采帧数增(120 > 60)');
});

/* ---------- demoLodReplayStep: 单帧步进面(装配 tick 消费) ---------- */

test('step: 传送帧/起算帧/记完帧三旗 + 越界 done(装配 tick 单口)', () => {
  const s = src1();
  const p = flat(need(v.plan, 'plan')(s, {}));
  const st0 = flat(need(v.step, 'step')(p, 0));
  assert.deepStrictEqual(
      {x: st0.x, z: st0.z, teleport: st0.teleport, startLap: st0.startLap,
        stopLap: st0.stopLap, done: st0.done},
      {x: 156, z: 124, teleport: true, startLap: false, stopLap: false,
        done: false},
      '帧 0 = 传送帧(就位), 三旗其余全否');
  const stLap = flat(need(v.step, 'step')(p, p.lapStartFrame));
  assert.deepStrictEqual(
      {startLap: stLap.startLap, teleport: stLap.teleport, stopLap: stLap.stopLap},
      {startLap: true, teleport: false, stopLap: false},
      '起算帧恰在 lapStart(自动「开始一趟」§7.3)');
  const stStop = flat(need(v.step, 'step')(p, p.lapStopFrame));
  assert.deepStrictEqual(
      {stopLap: stStop.stopLap, startLap: stStop.startLap, done: stStop.done},
      {stopLap: true, startLap: false, done: false},
      '记完帧恰在 lapStop(自动「记完」§7.3)');
  const stMid = flat(need(v.step, 'step')(p, 60));
  assert.strictEqual(stMid.teleport || stMid.startLap || stMid.stopLap, false,
      '中间帧三旗全否(纯坐标步进)');
  assert.ok(Math.abs(stMid.x - 156) < SPEED / 60 + 1e-9 && stMid.z === 124,
      '中间帧坐标在静立段(≈站位)');
  const stDone = flat(need(v.step, 'step')(p, p.totalFrames + 5));
  assert.strictEqual(stDone.done, true, '越界帧 done=true(回放轮终了)');
  assert.strictEqual(stDone.stopLap, false, '越界帧不重复触发记完旗');
});
