'use strict';
/* ============================================================
   DemoLodReplayCore — 应用层(demo ③ 实机回放驱动核心, 纯逻辑, 零 THREE 零 DOM)
   一句话职责: 把 demoLodScript 的秒制帧序列重采样到实机节拍(hz)并产出可
   步进的回放计划 — 装配面(js/demo-lod.js, R6 第二笔)按 plan 逐帧挪玩家、
   在 teleport/lapStartFrame/lapStopFrame 帧对接传送结算与探针起算/记完。
   interface: demoLodReplayPlan(script, opts{hz}) → {kind, fps(源), hz(实机),
     frames(逐帧 {x, z} 格坐标, 匀速线性插值), teleports([{frame:0, x, z}]
     书签传送就位事件), lapStartFrame(自动「开始一趟」帧), lapStopFrame
     (自动「记完」帧), totalFrames} · demoLodReplayStep(plan, i) → {x, z,
     teleport, startLap, stopLap, done}(单帧步进, 越界 done=true)
   依赖(均经全局名, 调用期解析): 无强制(纯函数; script 产物来自
     js/demo-lod-core.js 的 demoLodScript — 消费既有导出产物, 不改 core;
     静立段帧数读 core 的 DEMO_LOD_SWITCH_STILL 顶层锚, 缺席回退 2s×hz
     — §5.2 走1「出发前静立 2 秒后起算」原文锚)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-lod-replay-core.test.js;
     文件尾带 CommonJS 导出守卫供单测; vm 按依赖序装载 config.js →
     demo-lod-registry.js → demo-lod-core.js → 本文件)
   ============================================================ */
/* 契约: 规格 W1-2 定稿 §7.2(书签 L5/L6/L7 站位)/§7.3(动作脚本: 匀速直线/
   视角固定/可随时中断/开始与结束自动「开始一趟/记完」— 回放怎么做是
   【实现自由度】, 本文件只做节拍重采样与帧事件标注, 不自行设计观感)/
   §5.2(一趟口径: 走1 出发前静立 2 秒后起算, 走2/走3 就位切换完成后起算;
   书签传送不计翻转)/ T13 探针 v5 动作清单。数值纪律: 路径/振幅/次数/静立
   全部来自 script 产物与 DEMO_LOD_CONST 槽锚, 本文件不写死任何走查数值;
   hz 由装配侧喂(实机节拍 — iPad 五代 30fps / 桌面 60fps, 【实现自由度】)。
   顶层名一律 demo 前缀(不变量 I9, Z2 执法); 丢弃式三点同款(不进默认装载/
   不改主线默认路径/拍板后随 demo 删除 — 删除边由 tw2c-acceptance.md 承载,
   本文件按 demo- 前缀识别归入同一边)。 */

/* 起算秒(§5.2 一趟表): 走1 = 静立 2 秒后(源静立段帧数 ÷ 源 fps);
   走2/走3 = 就位、切换完成后(源首走动帧 = 1/fps 秒)。 */
function demoLodReplayLapStartSec(script) {
  if (script.kind === 'walk1') {
    const still = (typeof DEMO_LOD_SWITCH_STILL !== 'undefined') ?
      DEMO_LOD_SWITCH_STILL : 2 * (script.fps || 60);
    return still / (script.fps || 60);
  }
  return 1 / (script.fps || 60); /* 首走动帧 */
}

/* ---------- 回放计划(重采样 + 帧事件标注) ----------
   同节拍(hz = 源 fps)时零损透传; 异节拍线性插值(匀速直线 §7.3 —
   源路径本就匀速, 插值不破坏匀速; 上采不产生新极值、下采极值守恒
   ±1 — 此处「极值」是【位置值口径】: 玩家坐标序列的极值(折返点)不因
   下采越出源序列 ±1 格, 不是翻转计数口径(计数闸线见 demo-lod-core
   demoLodBudget/预算 8 与每区块 1|1, 两面同线); 折返点在源帧轴上有
   显式帧, 线性插值逐段单调, 故位置极值守恒)。 */
function demoLodReplayPlan(script, opts) {
  const srcFps = script.fps || 60;
  const hz = (opts && opts.hz) || srcFps;
  const src = script.frames;
  const srcSec = (src.length - 1) / srcFps;
  const outN = Math.max(1, Math.round(srcSec * hz) + 1);
  const frames = [];
  for (let j = 0; j < outN; j++) {
    const si = (j / hz) * srcFps; /* 目标时间轴 → 源帧轴(浮点) */
    const i0 = Math.min(src.length - 1, Math.floor(si));
    const i1 = Math.min(src.length - 1, i0 + 1);
    const f = si - i0;
    frames.push({
      x: src[i0].x + (src[i1].x - src[i0].x) * f,
      z: src[i0].z + (src[i1].z - src[i0].z) * f,
    });
  }
  /* 帧事件(重采样映射, 取整到实机帧轴):
     frame 0 = 书签传送就位(§5.2 一趟表「书签传送不计翻转」; 装配侧在
     该帧走 WA-8 带内简化结算面); lapStart/lapStop = 自动起算/记完(§7.3)。 */
  const lapStart = Math.max(1, Math.round(demoLodReplayLapStartSec(script) * hz));
  return {
    kind: script.kind,
    fps: srcFps,
    hz: hz,
    frames: frames,
    teleports: [{frame: 0, x: frames[0].x, z: frames[0].z}],
    lapStartFrame: lapStart,
    lapStopFrame: outN - 1,
    totalFrames: outN,
  };
}

/* ---------- 单帧步进(装配 tick 单口): 每帧取坐标 + 三旗; 越界 done ---------- */
function demoLodReplayStep(plan, i) {
  const idx = Math.max(0, Math.min(plan.totalFrames - 1, i));
  return {
    x: plan.frames[idx].x,
    z: plan.frames[idx].z,
    teleport: i === 0,
    startLap: i === plan.lapStartFrame,
    stopLap: i === plan.lapStopFrame,
    done: i >= plan.totalFrames,
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {demoLodReplayPlan, demoLodReplayStep};
}
