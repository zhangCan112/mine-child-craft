'use strict';
/* ============================================================
   DemoRatioItem — 应用层(demo ① 方块比例三档: 装配, 开发专属)
   一句话职责: 把三档样例场装进引擎世界 — 带参进场建场(loadScene+发射器
   1:1 写格), 即时型切档 apply(清场重建+雾/时刻+止步线/细件实心谓词+排空),
   档二细件私有网格装配(自持清单+实心集, 光场就绪后装配), 平面自愈
   (wtSize 不对补参重载, replace 排微任务), 书签条渲染面(就位机制归
   W2a-08)。
   interface: DemoRatioItem{slot, provider{tiers,baseline:'now',
     protocol:'instant',apply}, fixedTiers, enter(ctx), bookmarks} ·
     文件尾 DemoHost.mountItem(DemoRatioItem) · 内部: demoRatioDrained/
     demoRatioEmit/demoRatioApply/demoFineTeardown/demoFineAssemble/
     demoFineSolidHit · 自持面(红方契约名): demoFineMeshes(细件槽清单,
     元素 {x,y,z,kind}) · demoFineSolids(细件实心集, 数值 cellIdx)
   依赖(均经全局名, 调用期解析): js/demo-ratio-registry.js 的
     DEMO_RATIO_CONST/DEMO_RATIO_TIERS/DEMO_RATIO_BOOKMARKS/
     DEMO_RATIO_FINE_PARTS · js/demo-ratio-core.js 的 DemoRatioCore(
     tierK/clipBox) · js/demo-ratio-layout-core.js 的 DemoRatioLayout.build ·
     js/demo-ratio-mesh-core.js 的 DemoRatioMesh.boxes · js/world.js 的
     ATLAS_LAYOUT/atlasMat/makeTexGeo/scene · js/voxel.js 的 cellIdx/
     isOpaque/getBlock/lightSkyAt/lightBlockAt/collideExtra(缝, W2a-01) ·
     js/demo-host-core.js 的 DemoUrl · js/demo-host.js 的 DemoHost ·
     js/config.js 的 WT_SIZE · js/main.js 的 init ·
     装载序: registry → core → layout-core → mesh-core → 本文件(由
     js/demo-host.js 的子项装载清单按 wtItem=ratio 注入, §9.1 五脚本)
   可测性声明: THREE/DOM 装配, 由 test/demo-ratio.test.js 与
     test/demo-ratio-fine-parts.test.js 经 test/helpers/demo-boot.js
     (vm 全链引导)覆盖; 细件渲染面在装具下不可观察(THREE=全放行桩),
     断言面只锁自持清单/实心集/碰撞谓词; 不进 index.html 默认装载序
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
   是引擎玻璃板块(id 68 引擎原生)。part='fine' 细件槽引擎留空气, 槽记入
   pending(⑤ 由 demoFineAssemble 装配私有网格+实心集)。K=2(档三):
   实心/树冠/展品已由发射器按 2×2×2 细格展开, 1:1 写; 亚格现状件
   (cross/pane)不进引擎格(引擎格留空气, 私有网格归 W2a-07, 方案 §4.6
   裁定)。 */

function demoRatioEmit(k, pending, x, y, z, id, part, meta) {
  if (k !== DEMO_RATIO_CONST.k) {
    if (part === 'fine') {/* 档二细件槽: 引擎留空气, 槽进 pending */
      pending.push({x, y, z, id, kind: (meta && meta.kind) || '',
        meta: meta || null});
      return;
    }
    setBlockRaw(x, y, z, id);
    return;
  }
  if (part === 'cross' || part === 'pane') return; /* 档三亚格现状件: 留空气 */
  setBlockRaw(x, y, z, id);
}

/* ---------- 档二细件(W2a-06): 私有网格 + 细件实心集 ----------
   细件格在引擎世界里是空气(光场照常把它当空气算), 碰撞走「额外整格实心」
   (方案 Q5/L442: collideExtra 谓词第三条「范围里有格在细件实心集里 →
   true」, Set 键 cellIdx)。盒表唯一来源 = DEMO_RATIO_FINE_PARTS(registry,
   U9 §5.2 七族基准形 px); 旋转/连接态是【实现自由度】(U9 §5.2「验收只看
   朝向与尺寸」) — demo 只用朝北楼梯(§5.2 设计定稿)与南北向栅栏(links
   探针真值), 由基准形现算, 不设第二张盒表。零新 id 零新图集格: 母格瓦片
   读引擎 tiles 映射(木板 T_PLANKS=8 / 圆石 T_COBBLE=4), 材质 atlasMat。
   渲染面在 node 装具不可观察(THREE=全放行桩), 可测面 = 自持清单与实心集
   + collideExtra 谓词。 */

/* 顶层自持面(红方契约名): 每次切档整体重建(排空纪律, 方案 §5.6) */
let demoFineMeshes = []; /* 细件私有面清单: 每槽一条 {x, y, z, kind} */
let demoFineSolids = new Set(); /* 细件实心集: 整格进集, 键 = cellIdx */
let demoFineSceneMesh = null; /* 场景里的细件合成网格(全部细件一个 mesh) */

/* 绕竖轴 90° 旋转(px 坐标, 格心 (8,8), y 不变): 东→北 = (x, z) →
   (z, 16−x) — 楼梯上部件基准形高台阶朝东, 旋后落北半边 z 0..8;
   南向 = 北向盒再镜像(z → 16−z), 栅栏横档朝南。 */
function demoFineRotNorth(b) {
  return [b[2], b[1], 16 - b[3], b[5], b[4], 16 - b[0]];
}
function demoFineMirrorSouth(b) {
  return [b[0], b[1], 16 - b[5], b[3], b[4], 16 - b[2]];
}
const demoFineFrac = (b) => b.map((v) => v / 16); /* px → 格内分数坐标 */

/* kind → 该槽的部件盒列(格内分数坐标)。楼梯两部件(下部件 + 朝北上
   部件); 栅栏柱恒在 + 横档每连接方向一份(U9 §5.2, 探针真值 links 只含
   n/s); 单件 kind 直取基准形。 */
function demoFinePartBoxes(rec) {
  const P = DEMO_RATIO_FINE_PARTS;
  if (rec.kind === 'stairs') {
    return [demoFineFrac(P.stairsLower),
      demoFineFrac(demoFineRotNorth(P.stairsUpperBase))];
  }
  if (rec.kind === 'fence') {
    const boxes = [demoFineFrac(P.fencePost)];
    const links = (rec.meta && rec.meta.links) || {};
    if (links.n) {
      boxes.push(demoFineFrac(P.fenceRailUpBase),
          demoFineFrac(P.fenceRailDownBase));
    }
    if (links.s) {
      boxes.push(demoFineFrac(demoFineMirrorSouth(P.fenceRailUpBase)),
          demoFineFrac(demoFineMirrorSouth(P.fenceRailDownBase)));
    }
    return boxes;
  }
  const key = {slab: 'slab', slabTop: 'slabTop', post: 'fencePost'}[rec.kind];
  return [demoFineFrac(P[key])];
}

/* 母格瓦片号(零新图集格): 细件母方块 id → 引擎图集 tiles 映射直读 —
   木板 id 6 → T_PLANKS=8, 圆石 id 4 → T_COBBLE=4; 分面条目取 side 兜底 */
function demoFineTile(id) {
  const t = ATLAS_LAYOUT.tiles[id];
  return typeof t === 'number' ? t : t.side;
}

/* 清自己的(方案 §5.4 三类拥有者: 私有网格/实心集归子项, 先于 loadScene;
   §5.6 排空纪律 — apply 幂等可重入的另一半)。 */
function demoFineTeardown() {
  if (demoFineSceneMesh) {
    scene.remove(demoFineSceneMesh);
    demoFineSceneMesh = null;
  }
  demoFineMeshes = [];
  demoFineSolids = new Set();
}

/* 装配(方案 §5.3 ⑤): loadScene 之后 — 私有网格取光依赖光场, loadScene
   内部才算光场(方案 §3.3)。全部细件合成一个网格(一次 draw call);
   剔面/取光/像素窗/索引照抄 mesh-core 规则(DemoRatioMesh.boxes)。 */
function demoFineAssemble(pending, k) {
  if (!pending.length) return; /* 档一/档三恒空: 清单已由 teardown 清零 */
  const ctx = {
    k,
    light: (x, y, z) => ({sky: lightSkyAt(x, y, z), block: lightBlockAt(x, y, z)}),
    opaque: (x, y, z) => isOpaque(getBlock(x, y, z)),
    cols: ATLAS_LAYOUT.cols,
    rows: ATLAS_LAYOUT.rows,
  };
  const meshes = [];
  const solids = new Set();
  const boxes = [];
  for (const rec of pending) {
    meshes.push({x: rec.x, y: rec.y, z: rec.z, kind: rec.kind});
    solids.add(cellIdx(rec.x, rec.y, rec.z)); /* 整格进实心集(方案 L442) */
    const tile = demoFineTile(rec.id);
    for (const box of demoFinePartBoxes(rec)) {
      boxes.push({x: rec.x, y: rec.y, z: rec.z, tile, box});
    }
  }
  demoFineMeshes = meshes;
  demoFineSolids = solids;
  demoFineSceneMesh = new THREE.Mesh(
      makeTexGeo(DemoRatioMesh.boxes(boxes, ctx)), atlasMat);
  scene.add(demoFineSceneMesh);
}

/* 细件实心命中(方案 L442 第三条): collides 圈出的格范围里有格在细件
   实心集里 → true(整格口径)。与止步线前两条款只扩不换(W2a-05 不动)。 */
function demoFineSolidHit(x0, y0, z0, x1, y1, z1) {
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        if (demoFineSolids.has(cellIdx(x, y, z))) return true;
      }
    }
  }
  return false;
}

/* ---------- 切档 apply(方案 §5.3 时序; 覆盖层与站位换算归 W2a-07/08,
   本卡 = 清场重建 + 雾/时刻 + 止步线 + 排空; ②-⑤ 同一调用内跑完不让出,
   ⑦ 才异步 — 下一步物理面对的世界/站位/参数永远一致, 宿主冻结与失败
   回滚都不依赖中间让出) ---------- */

function demoRatioApply(tierId) {
  collideExtra = null; /* 先摘缝谓词再重建(重建期间零误拦) */
  demoFineTeardown(); /* ② 清自己的: 私有网格+实心集, 先于 loadScene(§5.6) */
  const k = DemoRatioCore.tierK(tierId); /* 不可信档名回 1(trap #2) */
  const pending = []; /* 本轮细件槽(③ 发射收, ⑤ 装配用) */
  /* 同步: 清场 → 发射器写格 → 流体 → 光场全量 → 全列入队 */
  loadScene(() => {
    DemoRatioLayout.build(tierId,
        (x, y, z, id, part, meta) =>
          demoRatioEmit(k, pending, x, y, z, id, part, meta));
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
  demoFineAssemble(pending, k); /* ⑤ 私有网格装配(光场已就绪, §5.3) */
  /* 缝谓词(方案 §3.4): 止步线两条款(W2a-05 落地, 不动) + 细件实心第三条
     (L442, 范围里有格在细件实心集里 → true); 盒按档换算(k=1 裁片
     48..80/64..96, k=2 细格同位 80..144) */
  const box = DemoRatioCore.clipBox(k);
  collideExtra = (x0, y0, z0, x1, y1, z1) =>
    x0 < box.x0 || x1 >= box.x1 || z0 < box.z0 || z1 >= box.z1 ||
    demoFineSolidHit(x0, y0, z0, x1, y1, z1);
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
