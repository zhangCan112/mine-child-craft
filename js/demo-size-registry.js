'use strict';
/* ============================================================
   DemoSizeRegistry — 应用层(demo ② 地图大小三档: 清单唯一权威, 纯数据)
   一句话职责: 收拢 demo ② 的全部清单数据 — 三档档名、界面文案、八机位
   书签(Z0–Z7) — 数据只此一份, 装配侧(js/demo-size.js)照名取用, 改版只
   动这里。坐标锚疫苗(重核令 2026-11-26): 本清单的 at/home = **内容系**
   (各档世界坐标 = 内容 + ADV_O, spec §1.4; 落位/落点归装配侧世界系);
   回家落点(Z4–Z7)只存来向键 gate 不抄任何坐标数值 — 世界系真值一律
   装配侧调 advHomeArriveGate/advMapArriveAt 真实算式现算(spec §4.1 表
   存在笔误先例, 禁抄表值)。
   interface: DEMO_SIZE_TIERS(三档 id/label, §8.1「不另起别名」) ·
     DEMO_SIZE_CONST(界面文案逐字: 切换中/落不到 = §8.1 文案表, 占位变体
     = §8.4 本项专属) · DEMO_SIZE_BOOKMARKS(八枚 Z0–Z7: Z0–Z2 内容系
     坐标 + Z3 分档内容系站位 + Z4–Z7 回家落点来向键, 朝向存弧度
     trap #28 家族口径, §8.3)
   依赖: 无(纯数据, 加载零副作用; 文件尾带 CommonJS 导出守卫供单测)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-size-registry.test.js)
   ============================================================ */
/* 契约: 规格 W1-3 定稿整份(docs/design/world-tuning-map-expansion-sample-
   visual-spec.md)§8.1 档位条 / §8.3 书签 Z0–Z7 / §8.4 占位态。顶层名一律
   demo 前缀(经典脚本共享词法环境, 前缀即命名空间 — 不变量 I9, 由
   test/demo-entry.test.js 的 Z2 执法)。 */

/* 三档 = spec §8.1: 文案 = 边长「160²」「320²」「480²」, 不另起别名。
   档 id 进 URL(宿主 DEMO_TIER_ID_RE 白名单 ^[a-z0-9] 可容)。 */
const DEMO_SIZE_TIERS = Object.freeze([
  Object.freeze({id: '160', label: '160²'}),
  Object.freeze({id: '320', label: '320²'}),
  Object.freeze({id: '480', label: '480²'}),
]);

/* 界面文案逐字 = spec §8.1 文案表 + §8.4 本项专属(占位变体)。 */
const DEMO_SIZE_CONST = Object.freeze({
  reloadNote: '地图切换中……（重新生成世界）', /* §8.1 文案表「切换中」行 */
  missPrompt: '这一档没有你刚才站的位置，已回到出生点。', /* §8.1 文案表「落不到」行 */
  placeholder: '本档无新区', /* §8.4 本项专属: Z2/Z3 无新区档的占位变体 */
});

/* 八机位书签 = spec §8.3 稳定锚名「书签 Z0–Z7」(状态集: 人物站位 + 人物
   朝向 + 一句看什么; 观察机位 = 人物的眼睛, 第一人称 — 落位 y 是脚底,
   眼高由引擎相机自算)。Z0–Z2 的 at = 内容系坐标(各档世界坐标 = 内容 +
   ADV_O); Z3 的 at = 分档内容系站位表(320²/480² 内容坐标不同, spec §8.3
   表行; 160² 无新区无站位); Z4–Z7 只带 gate 来向键, 落点(含贴地 y 与
   面朝图内的 yawIn)由装配侧经 advHomeArriveGate/advMapArriveAt 现算,
   不抄坐标。朝向存弧度(trap #28: 0 = 北、90 = 西 = π/2); Z4–Z7 朝向
   随落点权威 yawIn, 不另存。look = G3 的「看什么判据」, 取该站一句。 */
const DEMO_SIZE_BOOKMARKS = Object.freeze([
  Object.freeze({
    id: 'Z0', label: '出生',
    at: Object.freeze({x: 61.5, z: 76.5}), /* 内容系出生点(= ADV_SPAWN 内容锚) */
    yaw: Math.PI / 2, /* 朝 90°(西) */
    look: '近处三档相同; 远处的边望得到/发蒙/看不到(表 SIGHT 的三档结论)',
  }),
  Object.freeze({
    id: 'Z1', label: '图心',
    at: Object.freeze({x: 80, z: 80}), /* 内容系 = (S/2, S/2), 图心总在核里 */
    yaw: 0, /* 朝 0°(北) */
    look: '近处三档相同; 四周看得到边/半隐半现/四面是雾(先朝北再转身)',
  }),
  Object.freeze({
    id: 'Z2', label: '核界',
    at: Object.freeze({x: 32.5, z: 86.5}), /* 内容系核西界最外一圈, 与 Z3 同一条西向线 */
    yaw: Math.PI / 2, /* 朝 90°(西) */
    look: '近圈草地草丛与核区同密; 花是零星的点缀不成片; 前 12 格无高遮挡',
  }),
  Object.freeze({
    id: 'Z3', label: '远圈',
    at: Object.freeze({/* 分档内容系站位(spec §8.3 表行; 160² 无新区) */
      160: null,
      320: Object.freeze({x: -15.5, z: 86.5}),
      480: Object.freeze({x: -55.5, z: 86.5}),
    }),
    yaw: Math.PI / 2, /* 朝 90°(西) */
    look: '四周比 Z2 空草丛更稀; 朝西 24.5/64.5 格外是屏障脊线(清晰但矮远)',
  }),
  Object.freeze({
    id: 'Z4', label: '北带', gate: 'snow', /* 北缘回家落点来向键 */
    look: '9 格宽的草坡夹道直通图内; 天色偏雪原的灰蓝; 脚下平/低 1/高 2',
  }),
  Object.freeze({
    id: 'Z5', label: '南带', gate: 'desert', /* 南缘回家落点来向键 */
    look: '同 Z4 四条判据(南北镜像): 夹道直通图内、家的方向看得到/看不到',
  }),
  Object.freeze({
    id: 'Z6', label: '西带', gate: 'swamp', /* 西缘回家落点来向键 */
    look: '同 Z4 四条判据(脚下: 平/低 1/低 1); 天色偏沼泽的灰绿',
  }),
  Object.freeze({
    id: 'Z7', label: '东带', gate: 'town', /* 东缘回家落点来向键 */
    look: '脚下是门墩石砖; 朝西是东带的草与土斑; 雾比别处浓(带表收窄雾程)',
  }),
]);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {DEMO_SIZE_TIERS, DEMO_SIZE_CONST, DEMO_SIZE_BOOKMARKS};
}
