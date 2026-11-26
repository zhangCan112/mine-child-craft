'use strict';
/* ============================================================
   DemoLodRegistry — 应用层(demo ③ 远处简化: 清单唯一权威, 纯数据)
   一句话职责: 收拢 demo ③ 的全部清单数据 — 两段档位、走查主配置槽值、
   八枚机位书签(L0–L7) — 数据只此一份, 纯核心(js/demo-lod-core.js)与
   装配侧(js/demo-lod.js)照名取用, 改版只动这里。
   interface: DEMO_LOD_TIERS(两段 id/label: off「关」/on「开」, 基线 = 关 —
     W1-2 §6.1 三态表的关/开两段) · DEMO_LOD_CONST(走查主配置槽值锚:
     ringR/hysteresis/downsample/flipBudget/enableSize/fadeSec/walkSpeed/
     oscAmp/walk1LegMeters/wallMinHeight/wallMinArea/baseline — W1-2 §7.1
     走查主配置表 + §9.1 表 SLOT 起步值) · DEMO_LOD_BOOKMARKS(八枚 L0–L7:
     at = 内容系坐标(W1-2 §7.2 表 M=2 坐标 − 80, 禁抄世界坐标 — 世界 = 内容
     + o, o 由装配侧调 advContentOffset 现算); yaw/pitch 存弧度(trap #28
     家族口径: 0 = 北、90° = 西 = π/2); cam = 俯瞰机位旗(L3/L4 站位上方
     48 格由装配侧现算); look = 「看什么」一句)
   依赖: 无(纯数据, 加载零副作用; 文件尾带 CommonJS 导出守卫供单测)
   可测性声明: 零 THREE·零 DOM·配套单测 test/demo-lod-registry.test.js
     (规范守门 -registry 同名单测要求; 对消费端断言同家族先例)
   ============================================================ */
/* 契约: 视觉权威 W1-2 定稿整份(docs/design/world-tuning-lod-visual-spec.md)
   §3 简化形态 / §4 切换观感 / §6 呈现 / §7.2 书签 L0–L7 / §9.1 表 SLOT。
   顶层名一律 demo 前缀(经典脚本共享词法环境, 前缀即命名空间 — 不变量 I9,
   由 test/demo-entry.test.js 的 Z2 执法)。 */

/* 两段 = W1-2 §6.1: 文案逐字「关」「开」, 基线 = 关(表 CV-L 自变量:
   关/开)。档 id 进宿主 DEMO_TIER_ID_RE 白名单(^ [a-z0-9] 可容)。 */
const DEMO_LOD_TIERS = Object.freeze([
  Object.freeze({id: 'off', label: '关'}),
  Object.freeze({id: 'on', label: '开'}),
]);

/* 走查主配置槽值(W1-2 §7.1 走查主配置表 + §9.1 表 SLOT 起步值; 全部是
   槽 — 数值随实测回填 D3, 本表只是 demo 缺省): ringR = R 6 chunk(WA-1
   两端同 6, 槽 WT-LOD-R) · hysteresis = B 2 chunk(WA-2 起步, 槽
   DEMO_LOD_HYSTERESIS) · downsample = N 2(WA-3 起步, 槽
   DEMO_LOD_DOWNSAMPLE) · flipBudget = 8/帧(既有派发上限 config.js
   VIEW.dispatch, 槽 DEMO_LOD_FLIP_BUDGET) · enableSize = 320² 起启用
   (160² 上任何环都放不下 — spec §5.4, 槽 DEMO_LOD_ENABLE_SIZE) ·
   fadeSec = 0 瞬切起步(WA-6, 槽 DEMO_LOD_FADE) · walkSpeed = 4.317
   对齐步速(spec §2.4.3) · oscAmp = ±8 格(WA-11 峰峰值 16) ·
   walk1LegMeters = 64 格(W1-2 §7.3「为什么走1 的单程取 64 格」) ·
   wallMinHeight/wallMinArea = 纯色大墙判据 高 ≥ 4 格 且 面积 ≥ 32 格²
   (W1-2 §3.4, 槽 DEMO_LOD_WALL) · baseline = 关。 */
const DEMO_LOD_CONST = Object.freeze({
  ringR: 6,
  hysteresis: 2,
  downsample: 2,
  flipBudget: 8,
  enableSize: 320,
  fadeSec: 0,
  walkSpeed: 4.317,
  oscAmp: 8,
  walk1LegMeters: 64,
  wallMinHeight: 4,
  wallMinArea: 32,
  baseline: 'off',
});

/* 八机位书签 = W1-2 §7.2 稳定锚名「书签 L0–L7」(站位 = at 内容系坐标 +
   yaw/pitch 朝向; 俯瞰两站 L3/L4 走自由相机, 装配侧按 cam 旗把观察机位
   抬到站位上方 48 格 — §7.2「俯瞰两站的相机在人物上方 48 格」; 平视站
   机位 = 游戏常态第三人称)。at 一律内容系(世界 = 内容 + o, o 现算禁抄)。
   look = G3 的「看什么判据」, 取该站一句。 */
const DEMO_LOD_BOOKMARKS = Object.freeze([
  Object.freeze({
    id: 'L0', label: '林缘',
    at: Object.freeze({x: 112, z: 132}), /* (192,212) − 80 */
    yaw: 355 * Math.PI / 180, pitch: 4 * Math.PI / 180,
    look: '松林近缘全细节/远缘粗块; 冠悬空冠下透空; 眨眼对比零变平板',
  }),
  Object.freeze({
    id: 'L1', label: '雪带',
    at: Object.freeze({x: 62, z: 48}), /* (142,128) − 80 */
    yaw: 0, pitch: 3 * Math.PI / 180,
    look: '雪地还是白的不是斑; 覆雪树冠悬空带贴图; 台地立面有纹样',
  }),
  Object.freeze({
    id: 'L2', label: '门楼',
    at: Object.freeze({x: 80, z: 74.5}), /* (160,154.5) − 80 */
    yaw: 270 * Math.PI / 180, pitch: 2 * Math.PI / 180,
    look: '望塔全细节参照; 东向主路不断线; 门楼轮廓与颜色对得上',
  }),
  Object.freeze({
    id: 'L3', label: '雪眺',
    at: Object.freeze({x: 62, z: 48}), /* 同 L1 站位 */
    yaw: 0, pitch: -14 * Math.PI / 180, cam: true, /* 俯瞰: 上方 48 格 */
    look: '环缘 96 格内外粗细分界; 台阶对齐粗格; 雪盖整片白分界齐粗格',
  }),
  Object.freeze({
    id: 'L4', label: '水眺',
    at: Object.freeze({x: 36, z: 58}), /* (116,138) − 80 */
    yaw: 220 * Math.PI / 180, pitch: -14 * Math.PI / 180, cam: true,
    look: '南池岸线走向不变; 水还是透的; 水面高度不变不漫岸',
  }),
  Object.freeze({
    id: 'L5', label: '往返',
    at: Object.freeze({x: 76, z: 44}), /* (156,124) − 80 */
    yaw: 0, pitch: 3 * Math.PI / 180,
    look: '走1 回放: 一小片一小片地换; 单批最大不超过预算',
  }),
  Object.freeze({
    id: 'L6', label: '晃动',
    at: Object.freeze({x: 104, z: 44}), /* (184,124) − 80 */
    yaw: 0, pitch: 3 * Math.PI / 180,
    look: '走2 回放: 原地晃动远处纹丝不动; 本趟翻转 0',
  }),
  Object.freeze({
    id: 'L7', label: '跨界',
    at: Object.freeze({x: 112, z: 44}), /* (192,124) − 80 */
    yaw: 0, pitch: 3 * Math.PI / 180,
    look: '走3 回放: 跨区块边界不整排跳; 与 L6 读数一致',
  }),
]);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {DEMO_LOD_TIERS, DEMO_LOD_CONST, DEMO_LOD_BOOKMARKS};
}
