'use strict';
/* ============================================================
   巢位核心 (AdventureNestCore) — 应用层·纯核心
   ------------------------------------------------------------
   巢穴机制的 schema 单源与四道纯决策: 行平移/刷怪三门/落位掷点/
   卸载滞回/巢心光照读数。机制不携政策: 距离·光照·王座三门只做
   判定, 读数缝(read/lit)与随机源(rnd)全注入, 零状态·零全局写。
   schema 单源(A.4-1, 权威在头注与单测; 行上出现清单之外的键即红):
   · x,z,kinds 必填(巢位锚/守卫池, 既有)
   · y 缺省 = 地表站位(Mobs.spawn 取列顶); 显式 y = 巢守站位层
   · near 缺省 = 进场即刷(不吃距离门); 卸载半径恒 = near + 16(滞回带)
   · vis 缺省 false; true = 地表可见锚位, near 缺省取 96(雾内首刷)
   · lord 与 cx,cy,cz = 巢主怪种与王座箱格(重生门: 箱在才刷)
   · ring 缺省 [1.5,4.5](出生环带); ax,az 缺省 = x,z(守卫家锚)
   · custom/only480 缺省 false(通用丘跳过/仅生产默认档); den = 黑巢
   六邻读法缘由(A.7-2): B_SPAWNER(config :545, light 5 无 solid:false)
   按缺省实体判挡光, 巢心格自身方块光恒 5, 规格的「巢心格方块光」
   字面读法永不触发平息门; 工程读法 = 巢心六邻格方块光最大值,
   巢心自身不入读。
   interface: ADV_NEST_SCHEMA(行键权威清单, 16 键) · ADV_NEST_NEAR_R=48
     · ADV_NEST_VIS_NEAR_R=96 · ADV_NEST_HYST=16 · ADV_NEST_LIT=8
     · ADV_NEST_RETRY=3 · ADV_NEST_RING=[1.5,4.5]
     · advNestRows(raw)→[行](schema 校验 + ADV_O 平移, 缺席字段跳过
       不写 NaN, 返回新对象) · advNestGate(nest, tier, ctx)→{spawn,
       reason}(门序 far→lit→throne; tier 纯核心不消费) · advNestSpot(
       nest, rnd, read)→{x,y,z}|null(掷环心自取 ax/az 家锚缺省回落 x/z(K 稿
       B.4 守卫家锚); y 缺省单掷返 y:null 零校验;
       显式 y 校验站格空气+脚下方实心, 至多三掷不过本拍作废) ·
       advNestUnload(nest, px, pz)→bool(near+16 滞回带外才卸; 无 near
       恒 false) · advNestCoreLit(read, nest)→0..15(巢心六邻方块光
       最大值, read 是方块光读数器)
   依赖(均经全局名, 调用期解析): ADV_O(adventure-core 装载期常量,
     本模块装载序在其之前, 函数体内才许引用) · advRingSpot
     (adventure-spawn-core, 环带掷点单一权威不誊第二份);
     index.html 加载序: 本文件 → adventure-core → 壳
   可测性: 零 THREE·零 DOM·有单测(test/adventure-nest-core.test.js)
   设计出处: docs/design/world-forest-redesign-spec.md §3.5 · R-G1/R-G7;
     .scratch/world-forest-redesign/architect/impl-plan.md §A.4-1/§A.7-2
   ============================================================ */

/* ---------- schema 与规格常量(主稿 §7.4 / A.4-1, 单测逐值锁定) ---------- */

/* 行键权威清单: ADV_NESTS 行上出现此清单之外的键即红(装载期 fail-fast);
   键集是契约, 列序不是 */
const ADV_NEST_SCHEMA = ['x', 'z', 'y', 'kinds', 'near', 'vis', 'lord',
  'cx', 'cy', 'cz', 'ring', 'ax', 'az', 'custom', 'only480', 'den'];

const ADV_NEST_NEAR_R = 48; /* 近场首刷半径(FR-NEST-NEAR-R, R-G1) */
const ADV_NEST_VIS_NEAR_R = 96; /* 地表可见锚位首刷半径(fogNear 90 以内) */
const ADV_NEST_HYST = 16; /* 滞回带宽: 卸载半径 = near + 16, 防边界抖动 */
const ADV_NEST_LIT = 8; /* 巢心平息光照门(六邻读数 >= 8 不首刷不再刷) */
const ADV_NEST_RETRY = 3; /* 显式 y 落位重掷上限, 三掷不过本拍作废 */
const ADV_NEST_RING = [1.5, 4.5]; /* 现状出生环带(洞口附近不贴脸) */

/* ---------- advNestRows: schema 驱动平移器 ---------- */

const NEST_X_FIELDS = ['x', 'ax', 'cx']; /* 坐标族: 平移加 ADV_O.x */
const NEST_Z_FIELDS = ['z', 'az', 'cz']; /* 坐标族: 平移加 ADV_O.z */

/* 行平移器: 逐行 schema 校验(外键必红/缺必填必红, 报错含键名)后逐字段
   平移在场坐标键——缺席字段跳过不写 NaN(现行 advShift 对缺席字段写 NaN
   的回归面, A.4-1); 坐标族 x/ax/cx 加 ADV_O.x、z/az/cz 加 ADV_O.z,
   y/cy 与非坐标字段原值直写; vis 行 near 缺席补 VIS_NEAR_R(显式 near
   优先); 返回新对象, 不改入参 */
function advNestRows(raw) {
  return raw.map((row) => {
    for (const k of Object.keys(row)) {
      if (!ADV_NEST_SCHEMA.includes(k)) {
        throw new Error('巢位行出现 schema 之外的键: ' + k +
          '(权威清单 ADV_NEST_SCHEMA, A.4-1)');
      }
    }
    for (const req of ['x', 'z', 'kinds']) {
      if (!(req in row)) throw new Error('巢位行缺必填字段: ' + req);
    }
    const out = {};
    for (const k of Object.keys(row)) {
      if (NEST_X_FIELDS.includes(k)) out[k] = row[k] + ADV_O.x;
      else if (NEST_Z_FIELDS.includes(k)) out[k] = row[k] + ADV_O.z;
      else out[k] = row[k];
    }
    if (out.vis && !('near' in out)) out.near = ADV_NEST_VIS_NEAR_R;
    return out;
  });
}

/* ---------- advNestGate: 近场首刷/光照平息/王座箱三门 ---------- */

/* 三门顺判, 任一门不过即拒(far→lit→throne: 位置门廉价先判, reason 确定
   可断言); 全过 → {spawn:true, reason:'ok'}。
   · far 门: 有 near 行才吃距离门(无 near = 进场即刷, 现状四巢/黑巢),
     恰等于 near 仍在带内(> 才拒);
   · lit 门: ctx.lit >= ADV_NEST_LIT 平息; 缺席/null 不拦(未接线 = 现状
     不看光照);
   · throne 门: 行有王座格(cx 在场)且 ctx.lord 真时, ctx.throne !== true
     即拒(箱碎主不刷; 守卫 lord 假与无 cx 行不受门)。
   tier(难度档)按票文签名收下, 纯核心不消费 */
function advNestGate(nest, tier, ctx) {
  if (nest.near != null) {
    const d = Math.hypot(ctx.px - nest.x, ctx.pz - nest.z);
    if (d > nest.near) return {spawn: false, reason: 'far'};
  }
  if (ctx.lit != null && ctx.lit >= ADV_NEST_LIT) {
    return {spawn: false, reason: 'lit'};
  }
  if ('cx' in nest && ctx.lord && ctx.throne !== true) {
    return {spawn: false, reason: 'throne'};
  }
  return {spawn: true, reason: 'ok'};
}

/* ---------- advNestSpot: 显式 y 环带掷点 + 落位校验重掷 ---------- */

/* 环带落位: y 缺省行维持现状——单掷返回 {x, y:null, z}, y 由壳走列顶,
   零 read 调用(不校验); 显式 y 行至多 ADV_NEST_RETRY 掷, 每掷一对
   (角度/半径, advRingSpot 消费序), 落位校验 = 站格(floor(x), y,
   floor(z))读数 0(空气)且脚下方 (·, y-1, ·) 读数非 0(实心), 悬空/
   嵌墙都是废掷照样消费一对; 首个有效掷返回 {x(环带浮点), y, z},
   三掷全废返 null(本拍作废, 不结转)。
   掷环心自取家锚(R-10/K 稿 B.4 守卫家锚语义): 两分支环心 = (ax,az)——
   守卫出生环绕守卫家锚掷点(黑巢行 ax/az 回写见 adventure-core), 缺 ax 行
   回落 (x,z) 现状(三普通巢落位逐字节不变) */
function advNestSpot(nest, rnd, read) {
  const ring = nest.ring || ADV_NEST_RING;
  const cx = nest.ax != null ? nest.ax : nest.x; /* 掷环心自取家锚(K 稿 B.4 守卫出生环绕锚; 缺 ax 回落 x 现状) */
  const cz = nest.az != null ? nest.az : nest.z; /* 掷环心自取家锚(K 稿 B.4 守卫出生环绕锚; 缺 az 回落 z 现状) */
  if (nest.y == null) {
    const s = advRingSpot(cx, cz, ring[0], ring[1], rnd);
    return {x: s.x, y: null, z: s.z};
  }
  for (let i = 0; i < ADV_NEST_RETRY; i++) {
    const s = advRingSpot(cx, cz, ring[0], ring[1], rnd);
    const bx = Math.floor(s.x); const bz = Math.floor(s.z);
    if (read(bx, nest.y, bz) === 0 && read(bx, nest.y - 1, bz) !== 0) {
      return {x: s.x, y: nest.y, z: s.z};
    }
  }
  return null;
}

/* ---------- advNestUnload: 远场卸载滞回带 ---------- */

/* 卸载判定: 与首刷同一条滞回带——无 near 行恒 false(R-G1 例外: 黑巢
   地上守卫按现状常驻); 否则距离 > near + ADV_NEST_HYST 才卸
   (恰等于卸载半径不卸), 实体卸载不掉落不计击杀由壳执行 */
function advNestUnload(nest, px, pz) {
  if (nest.near == null) return false;
  return Math.hypot(px - nest.x, pz - nest.z) > nest.near + ADV_NEST_HYST;
}

/* ---------- advNestCoreLit: 巢心六邻方块光最大值 ---------- */

/* 巢心平息门读数: y 缺省行返 0(无巢心格, 门永不触发 = 现状); 否则巢心
   格 = (floor(nest.x), nest.y, floor(nest.z)), 返回六邻格 read 读数的
   最大值, 巢心自身不入读。为什么读六邻而不是巢心本身(impl-plan §A.7-2):
   B_SPAWNER 是挡光光源(light 5 无 solid:false), 巢心自身方块光恒 5,
   读自身永不 >= 8, 平息门形同虚设; 六邻最大值才反映巢心周围的真实照亮
   程度。read 是「方块光读数器」(x,y,z)→光值, 不是方块 id 读数器 */
function advNestCoreLit(read, nest) {
  if (nest.y == null) return 0;
  const cx = Math.floor(nest.x); const cy = nest.y; const cz = Math.floor(nest.z);
  const six = [
    [cx - 1, cy, cz], [cx + 1, cy, cz],
    [cx, cy, cz - 1], [cx, cy, cz + 1],
    [cx, cy + 1, cz], [cx, cy - 1, cz],
  ];
  let max = 0;
  for (const p of six) {
    const v = read(p[0], p[1], p[2]);
    if (v > max) max = v;
  }
  return max;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {ADV_NEST_SCHEMA, ADV_NEST_NEAR_R, ADV_NEST_VIS_NEAR_R,
    ADV_NEST_HYST, ADV_NEST_LIT, ADV_NEST_RETRY, ADV_NEST_RING,
    advNestRows, advNestGate, advNestSpot, advNestUnload, advNestCoreLit};
}
