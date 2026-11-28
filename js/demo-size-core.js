'use strict';
/* ============================================================
   DemoSizeCore — 应用层(demo ② 地图大小三档: 纯核心, 零 THREE 零 DOM)
   一句话职责: demo ② 的四件纯函数面 — 第 2 行档位一句话折算、同位规则
   的内容坐标换算、落不到判据、书签无落点提示 — 装配侧(js/demo-size.js)
   消费, 判定规则只此一份。
   interface: demoSizeNote(tierId, speed) → 档位一句话(§8.1 文案表; 秒数
     = (61.5 + o) ÷ speed 现算、倍数 = (S ÷ 160)² 现算, 随槽值走不写死;
     不可信档名含 '240' 备选档回 '' — trap #2 同款防御) ·
     demoSizeSameSpot(from, oFrom, oTo) → 同位规则第二情形的内容坐标换算
     (§8.2「世界坐标 + (Δo, Δo)」, y 不随平移) ·
     demoSizeCanLand(spot, ctx) → 同位规则第三情形「落不到」组合判据
     (出界 ∨ 带矩形 ∨ 屏障格 ∨ 水格 → false; 四布尔由装配侧喂引擎真值,
     本函数只锁组合逻辑) · demoSizeMissNote(label) → 书签无落点提示
     (§8.2 同位表逐字)
   依赖: 无(纯函数, 加载零副作用; 文件尾带 CommonJS 导出守卫供单测)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-size-core.test.js;
     vm 按依赖序装载 config.js → demo-size-registry.js → 本文件)
   ============================================================ */
/* 契约: 规格 W1-3 定稿整份(docs/design/world-tuning-map-expansion-sample-
   visual-spec.md)§8.1 文案表 / §8.2 同位规则。坐标口径(重核令疫苗): 函数
   输入输出的坐标一律**内容系**(世界 = 内容 + ADV_O, o 由装配侧喂);
   61.5 = 出生点到西缘的内容距离(spec §8.1「秒数 = (61.5 + o) ÷ 步速」,
   内容系直线算术, 口径同 spec §5.3)。顶层名一律 demo 前缀(不变量 I9)。 */

/* 档一句话折算(§8.1 文案表逐字): tierId 只认 '160'/'320'/'480', 其它值
   (含 240 备选档、垃圾值)回空串 — 不可信档名防御(trap #2)。秒数与倍数
   随槽值现算不写死: 步速回退 5.0 时 320² 自动变约 28 秒(spec §8.1 原文
   锚, T1b 复验回退口径)。 */
function demoSizeNote(tierId, speed) {
  const s = ({'160': 160, '320': 320, '480': 480})[tierId];
  if (!s) return '';
  const o = (s - 160) / 2; /* 内容偏移(内容系): o = (S − 160) / 2 */
  const sec = Math.round((61.5 + o) / speed);
  const mult = Math.round((s / 160) * (s / 160)); /* 面积倍数 = (S ÷ 160)² */
  if (s === 160) {
    return '地图 160²——现状：边长 160 格，出生点走西缘约 ' + sec + ' 秒。';
  }
  return '地图 ' + s + '²——边长 ' + s + ' 格，面积是现状的 ' + mult +
    ' 倍；出生点走西缘约 ' + sec + ' 秒。';
}

/* 同位规则第二情形(§8.2「自由走动中 → 内容坐标同位」): 内容坐标恒定,
   世界坐标 = 内容 + o — 换档即 + (Δo, Δo); y 不随平移(高度不动)。 */
function demoSizeSameSpot(from, oFrom, oTo) {
  const d = oTo - oFrom;
  return [from[0] + d, from[1], from[2] + d];
}

/* 同位规则第三情形「落不到」组合判据(§8.2): 切到更小的档而站位在新区、
   屏障或水里 → 落不到回 Z0。判据 = 出新档世界界 ∨ 带矩形内 ∨ 屏障格 ∨
   水格; spot = {x, z}(内容系), ctx = {S(新档边长), inBand, inRim, water}
   四布尔由装配侧喂引擎真值(ADV_EDGE_GEOM 带矩形 / advNewlandRim /
   getBlock), 本函数只锁组合逻辑(扩容方向恒可落: 出界只对新档 S 判)。 */
function demoSizeCanLand(spot, ctx) {
  if (spot.x < 0 || spot.x >= ctx.S || spot.z < 0 || spot.z >= ctx.S) {
    return false;
  }
  return !(ctx.inBand || ctx.inRim || ctx.water);
}

/* 书签无落点提示(§8.2 同位表逐字: Z2/Z3 在 160² 没有落点 → 回 Z0 并提示;
   label = 书签名, 「(Z3 同理)」同式)。 */
function demoSizeMissNote(label) {
  return '这一档没有『' + label + '』，已回到出生点。';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {demoSizeNote, demoSizeSameSpot, demoSizeCanLand,
    demoSizeMissNote};
}
