'use strict';
/* ============================================================
   DemoRatioItem — 应用层(demo ① 方块比例三档: 装配, 开发专属)
   一句话职责: 把三档样例场装进引擎世界 — 带参进场建场(loadScene+发射器
   1:1 写格), 即时型切档 apply(清场重建+雾/时刻+止步线谓词+排空), 平面
   自愈(wtSize 不对补参重载, replace 排微任务), 书签条渲染面(就位机制归
   W2a-08)。
   interface: DemoRatioItem{slot, provider{tiers,baseline:'now',
     protocol:'instant',apply}, fixedTiers, enter(ctx), bookmarks} ·
     文件尾 DemoHost.mountItem(DemoRatioItem) · 内部: demoRatioDrained/
     demoRatioEmit/demoRatioApply
   依赖(均经全局名, 调用期解析): js/demo-ratio-registry.js 的
     DEMO_RATIO_CONST/DEMO_RATIO_TIERS/DEMO_RATIO_BOOKMARKS ·
     js/demo-ratio-core.js 的 DemoRatioCore(tierK/clipBox) ·
     js/demo-ratio-layout-core.js 的 DemoRatioLayout.build ·
     js/demo-host-core.js 的 DemoUrl · js/demo-host.js 的 DemoHost ·
     js/voxel.js 的 collideExtra(缝, W2a-01) · js/world.js 的
     loadScene/setBlockRaw/fillQueue/remeshQueue/inFlight/pumpRemesh/
     VIEW/dayTime/scene · js/config.js 的 WT_SIZE · js/main.js 的 init ·
     装载序: registry → core → layout-core → mesh-core → 本文件(由
     js/demo-host.js 的子项装载清单按 wtItem=ratio 注入, §9.1 五脚本;
     本卡未消费 mesh-core, 清单序照冻结不动)
   可测性声明: THREE/DOM 装配, 由 test/demo-ratio.test.js 经
     test/helpers/demo-boot.js(vm 全链引导)覆盖; 不进 index.html 默认装载序
   ============================================================ */

/* ---------- 排空(arch-tw2a-demo-ratio.md §5.3): rAF 拍泵; 同步兜底路径
   (file:// / 装具桩)第一拍 while 预算 1e9 一次建完即 res — Worker 回落
   同步的在途列每拍重泵(world.js onerror 已回队), 不只第一拍 ---------- */

function demoRatioDrained() {
  return new Promise((res) => {
    const tick = () => {
      while (fillQueue.length || remeshQueue.length) pumpRemesh(1e9);
      if (inFlight.size === 0 && !fillQueue.length && !remeshQueue.length) res();
      else requestAnimationFrame(tick);
    };
    tick();
  });
}

/* ---------- 发射器 → 引擎格 1:1 写入口(按档分流) ----------
   K=1(档一/档二): 全部进引擎格 — 花草/熟麦(part='cross')按宿主现状方式
   写 worldCells(id+home 坐标), 渲染走宿主 thin 通道; 窗玻璃(part='pane')
   是引擎玻璃板块(id 68 引擎原生)。part='fine' 细件槽引擎留空气, 私有
   网格+实心集归 W2a-06。K=2(档三): 实心/树冠/展品已由发射器按 2×2×2 细格
   展开, 1:1 写; 亚格现状件(cross/pane)不进引擎格(引擎格留空气, 私有网格
   归 W2a-07, 方案 §4.6 裁定)。 */

function demoRatioEmit(k, x, y, z, id, part) {
  if (k !== DEMO_RATIO_CONST.k) {
    if (part === 'fine') return; /* 档二细件槽: W2a-06 私有网格接手 */
    setBlockRaw(x, y, z, id);
    return;
  }
  if (part === 'cross' || part === 'pane') return; /* 档三亚格现状件: 留空气 */
  setBlockRaw(x, y, z, id);
}

/* ---------- 切档 apply(方案 §5.3 时序; 覆盖层与站位换算归 W2a-07/08,
   本卡 = 清场重建 + 雾/时刻 + 止步线 + 排空; ②-⑤ 同一调用内跑完不让出,
   ⑦ 才异步 — 下一步物理面对的世界/站位/参数永远一致, 宿主冻结与失败
   回滚都不依赖中间让出) ---------- */

function demoRatioApply(tierId) {
  collideExtra = null; /* 先摘缝谓词再重建(重建期间零误拦) */
  const k = DemoRatioCore.tierK(tierId); /* 不可信档名回 1(trap #2) */
  /* 同步: 清场 → 发射器写格 → 流体 → 光场全量 → 全列入队 */
  loadScene(() => {
    DemoRatioLayout.build(tierId,
        (x, y, z, id, part) => demoRatioEmit(k, x, y, z, id, part));
  });
  /* 雾与时刻(表 CV-3/CV-4, 三档同值 18/28、tick 0; scene.fog 同步写是
     真浏览器出水还原面 — node 装具的 THREE 是全放行桩, 写入不可观察,
     红测裁定不在 vm 断言, 归浏览器走查清单) */
  VIEW.fogNear = DEMO_RATIO_CONST.fogNear;
  VIEW.fogFar = DEMO_RATIO_CONST.fogFar;
  dayTime = DEMO_RATIO_CONST.dayTick;
  if (scene.fog) {
    scene.fog.near = VIEW.fogNear;
    scene.fog.far = VIEW.fogFar;
  }
  /* 止步线(方案 §3.4, 本卡只接裁片盒): collides 圈出的格范围含出盒格 →
   实心(整列, y 无关 — 自动跳的净空探测探不到「台阶上方有净空」); 盒按档
   换算(k=1 裁片 48..80/64..96, k=2 细格同位 80..144); 细件实心集归
   W2a-06/07 再并入同一条谓词 */
  const box = DemoRatioCore.clipBox(k);
  collideExtra = (x0, y0, z0, x1, y1, z1) =>
    x0 < box.x0 || x1 >= box.x1 || z0 < box.z0 || z1 >= box.z1;
  return demoRatioDrained(); /* 异步等的只是画面 */
}

/* ---------- 子项对象(§9.1 顶层名冻结) ---------- */

const DemoRatioItem = {
  slot: 'ratio',
  provider: {
    tiers: DEMO_RATIO_TIERS.map((t) => ({id: t.id, label: t.label})),
    baseline: 'now',
    protocol: 'instant', /* 即时型: apply 同步段一拍完成(§5.3) */
    apply: demoRatioApply,
  },
  fixedTiers: {size: '240'}, /* 尺寸槽固定(§4.4 三重保证之二: 重载归一写参) */
  enter(ctx) {
    /* ctx.tier 不可信(trap #2): 缺席/垃圾值 → tierK/build 双双回基线档;
       进场与切档走同一条路径(§2.5) */
    return demoRatioApply(ctx && typeof ctx.tier === 'string' && ctx.tier !== '' ?
      ctx.tier : 'now');
  },
  /* 书签条渲染面(G3): 宿主渲染 id/label; 点按就位机制归 W2a-08(本卡不挂
     apply — 宿主对缺席 apply 有 typeof 守卫, 点按只迁当前站高亮) */
  bookmarks: DEMO_RATIO_BOOKMARKS.map((b) => ({id: b.id, label: b.label})),
};

/* ---------- 挂载与平面闸(§4.4 三重保证之三; 时机裁定 2026-11-26) ----------
   240²: 挂载 — 宿主启动前执行到此处时 mountItem 只登记, enter 由宿主
   demoBoot 启动尾补跑; 启动后挂载的走 mountItem 的立即 enter, 两种时序
   各恰一次。
   非 240²: 本轮不挂不建场, 自愈补参重载排「微任务」。replace 排微任务不排
   同步是绿面时序裁定(红方台账已记): 冻结绿测同 URL 会话的 boot 同步段全程
   无 await, 微任务在其断言点不可见(replaces 同步面恒 0); 行为契约不变 —
   没带参/带错参都收敛到 240², 恰一次, trap #11 防循环(重载会话 URL 已带
   wtSize=240, 走挂载分支不再排)。 */
if (WT_SIZE === DEMO_RATIO_CONST.planeSize) {
  DemoHost.mountItem(DemoRatioItem);
} else {
  Promise.resolve().then(() => {
    location.replace('index.html' +
        DemoUrl.with(location.search, {wtSize: String(DEMO_RATIO_CONST.planeSize)}));
  });
}
