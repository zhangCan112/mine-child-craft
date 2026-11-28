'use strict';
/* diag-walk3-trace.cjs — 走3 区块 17,10 轨迹诊断: d 值/账面/玩家 pos 逐帧 */
const path = require('node:path');
const {mkBoot} = require(path.join(__dirname, '..', '..', 'test', 'helpers', 'demo-boot.js'));

const flush = () => new Promise((r) => setImmediate(r));
const flushAll = async () => { for (let i = 0; i < 8; i++) await flush(); };

const main = async () => {
  const b = mkBoot({search: '?wtDemo=1&wtItem=lod&wtSize=320&wtReplay=1'});
  b.load();
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
  await flushAll();

  b.run('clock.js', 'var __t = 0; var __frame = 0; var __trace = []; ' +
    'var __evLog = []; ' +
    'demoLodReplayNow = function () { return __t; }; ' +
    '(function () { var od = demoLodExecDown, ou = demoLodExecUp; ' +
    'demoLodExecDown = function (k) { __evLog.push({f: __frame, dir: "down", k: k}); return od(k); }; ' +
    'demoLodExecUp = function (k) { __evLog.push({f: __frame, dir: "up", k: k}); return ou(k); }; })();');
  b.run('on.js', 'DemoHost.requestTier("lod", "on"); demoLodSettle();');

  b.run('click.js', '(function () { var root = document.getElementById("demoLodReplay"); ' +
    'for (var i = 0; i < root.children.length; i++) { var c = root.children[i]; ' +
    'if (c.dataset && c.dataset.replay === "walk3" && ' +
    'typeof c.onclick === "function") { c.onclick(); return; } } })();');

  /* 逐帧采样: 玩家 pos / 17,10 的 d 与账面 / idx */
  b.run('sample.js', 'window.__sample = function () { ' +
    'var p = demoLodPlayerPos(); ' +
    'var d172 = demoLodChunkDist(p.x, p.z, 17, 10); ' +
    '__trace.push({f: __frame, px: Math.round(p.x * 1000) / 1000, ' +
    'pz: Math.round(p.z * 1000) / 1000, d: Math.round(d172 * 1000) / 1000, ' +
    'full: chunkMeshes.has("17,10"), simple: demoLodMeshes.has("17,10"), ' +
    'idx: demoLodReplayState.idx, rec: demoLodRecording}); };');

  const runN = (n) => {
    b.run('frames.js', 'for (var i = 0; i < ' + n + ' && demoLodReplayState.active; i++) { ' +
      '__t += 16.67; __frame++; demoLodTick(); __sample(); }');
  };

  runN(130);
  const t1 = JSON.parse(b.probe('JSON.stringify(__trace.slice(0, 6))'));
  console.log('== 前 6 帧(传送/起算段) ==');
  for (const s of t1) console.log(JSON.stringify(s));
  const t39 = JSON.parse(b.probe('JSON.stringify(__trace.slice(35, 44))'));
  console.log('== f35..f43(up@f39 前后) ==');
  for (const s of t39) console.log(JSON.stringify(s));
  const ev1 = JSON.parse(b.probe('JSON.stringify(__evLog)'));
  console.log('== 事件(至 f130) ==');
  for (const e of ev1) console.log(JSON.stringify(e));

  runN(1000);
  const ev2 = JSON.parse(b.probe('JSON.stringify(__evLog)'));
  console.log('== 事件(至 f1130) ==');
  for (const e of ev2) console.log(JSON.stringify(e));
  const st = JSON.parse(b.probe('JSON.stringify({total: demoLodProbe.total, ' +
    'rec: demoLodRecording, idx: demoLodReplayState.idx})'));
  console.log('状态: ' + JSON.stringify(st));
  /* plan 帧位置 vs spawn 位置对照(f38/f39/f40) */
  const cmp = JSON.parse(b.probe('JSON.stringify((function () { ' +
    'var out = []; var plan = demoLodReplayState.plan; ' +
    'for (var i = 37; i <= 41; i++) { out.push({i: i, ' +
    'plan: plan.frames[i], px: __trace[i] ? __trace[i].px : null}); } ' +
    'return out; })())'));
  console.log('== plan 帧 vs 采样 pos(f37..41) ==');
  for (const s of cmp) console.log(JSON.stringify(s));
  /* walk3 脚本轴核对: 判定面同脚本 frames[38..40] */
  console.log('注意: __trace[i] 的 i = __frame - 1(先 tick 后采样), 对齐差 1 帧');
};
main().catch((e) => { console.error(e); process.exitCode = 1; });
