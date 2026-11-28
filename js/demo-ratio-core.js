'use strict';
/* ============================================================
   DemoRatioCore — 应用层(demo ① 三档比例: 覆盖层与坐标换算纯核心)
   一句话职责: 分类表驱动的 PLAYER/CAM 缩放覆盖层与 home ↔ 细格坐标
   换算 — 调用方给基线表与档号, 拿缩放产物与换算坐标, 不必知道 K/O/T。
   interface: DEMO_CELL_UNIT(player/unscaled/cam 三分类清单) ·
     demoRatioOverlay(basePlayer, baseCam, k) → {player, cam} 缩放新表 ·
     DemoRatioCore.toWorld(p, k) / fromWorld(p, k) / clipBox(k) /
     tierK(tierId)
   依赖(均经全局名, 调用期解析): DEMO_RATIO_CONST(js/demo-ratio-registry.js;
     装载序 registry 先于本文件, K/O/T/裁片盒只住清单)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-ratio-core.test.js)
   ============================================================ */

/* 分类表(方案 §2.3): 同乘 K 的 player 十四数值字段 + 不带单位两项 +
   cam 六长度字段。完备守门测试锁 keys(PLAYER) 恰等于 player ∪ unscaled、
   keys(CAM) 恰等于 cam(trap #25) — 主线给 PLAYER 加字段时把新字段登记
   到这里, 不是改断言。 */
const DEMO_CELL_UNIT = Object.freeze({
  player: Object.freeze(['hx', 'hz', 'height', 'eye', 'modelScale', 'speed', 'sprint',
    'jump', 'gravity', 'flyVert', 'fallCap', 'substep', 'voidY', 'reach', 'stepHeight']),
  unscaled: Object.freeze(['heldItem', 'autoJump']),
  cam: Object.freeze(['dist', 'shoulder', 'lift', 'minDist', 'margin', 'hideDist']),
});

/* 纯函数: 不改入参, 返回缩放后的两张新表; k = 1 时逐字段相等。
   只遍历分类表字段 — unscaled 两键不进产物(装配只把缩放产物
   Object.assign 回写, heldItem/autoJump 不动)。 */
function demoRatioOverlay(basePlayer, baseCam, k) {
  const scale = (src, fields) => {
    const out = {};
    for (const f of fields) out[f] = src[f] * k;
    return out;
  };
  return {
    player: scale(basePlayer, DEMO_CELL_UNIT.player),
    cam: scale(baseCam, DEMO_CELL_UNIT.cam),
  };
}

/* 换算(方案 §4.3): k = 1 恒等; k > 1 = O + (p − O)·k + T, 平移对一切
   经本式的坐标一律施加(六条件); 逆运算同式回除, 逐分量可逆。
   平移只走这里两个函数, 别处出现第二个 origin/shift 式子即破六条件
   第 2/3 条(trap #26, 源文本守门会红)。 */
const DemoRatioCore = {
  /* p 是 home 坐标 [x, y, z]; k = 1 原样返回; k > 1 → O + (p − O)·k + T */
  toWorld(p, k) {
    if (k === 1) return [p[0], p[1], p[2]];
    const O = DEMO_RATIO_CONST.origin;
    const T = DEMO_RATIO_CONST.shift;
    return [
      O[0] + (p[0] - O[0]) * k + T[0],
      O[1] + (p[1] - O[1]) * k + T[1],
      O[2] + (p[2] - O[2]) * k + T[2],
    ];
  },
  /* 逆运算: fromWorld(toWorld(p, k), k) 逐分量 === p */
  fromWorld(w, k) {
    if (k === 1) return [w[0], w[1], w[2]];
    const O = DEMO_RATIO_CONST.origin;
    const T = DEMO_RATIO_CONST.shift;
    return [
      O[0] + (w[0] - T[0] - O[0]) / k,
      O[1] + (w[1] - T[1] - O[1]) / k,
      O[2] + (w[2] - T[2] - O[2]) / k,
    ];
  },
  /* 止步线盒: k = 1 = home 裁片盒; k > 1 = 换算后的细格盒
     (盒角两点现算, 三档同位按米)。 */
  clipBox(k) {
    const c = DEMO_RATIO_CONST.clip;
    const sw = DemoRatioCore.toWorld([c.x0, 24, c.z0], k);
    const ne = DemoRatioCore.toWorld([c.x1, 24, c.z1], k);
    return {x0: sw[0], x1: ne[0], z0: sw[2], z1: ne[2]};
  },
  /* 档号 → 缩放倍率: now/fine = 1, small = 清单的 K; 其余一律按基线档 1
     (trap #2: ctx.tier 是不可信输入, 空串垃圾值缺席都回 1)。 */
  tierK(tierId) {
    if (tierId === 'small') return DEMO_RATIO_CONST.k;
    return 1;
  },
};
