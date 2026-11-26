'use strict';
/* ============================================================
   DemoRatioItem — 应用层(demo ① 方块比例三档: 装配, 开发专属)
   一句话职责: 把三档样例场装进引擎世界 — 带参进场建场(loadScene+发射器
   1:1 写格), 即时型切档 apply(§5.3 七步: 清场重建+覆盖层施加/还原+雾×k+
   止步线/细件与玻璃板实心谓词+站位换算+排空), 档二细件与档三亚格件
   (crosses/pane)私有网格装配(自持清单+实心集, 光场就绪后装配), 真实
   人物缩放(场景遍历自检), 平面自愈(wtSize 不对补参重载, replace 排微
   任务), 书签条渲染面 + 书签观察态(W2a-08 §6.3-§6.5: 点书签 → 机位
   锚源挂载(CameraRig.mount 载具锚源口) + 静态小人 + CAM_TANK 载具偏移
   覆盖; 移动输入转自由态三件还原、朝向取相机当前朝向; 切换在途不转
   态、回零后再推; S5 无站位例外), 令牌往返(§8 provider 协议面
   captureState/restoreState, 按令牌串幂等)。
   interface: DemoRatioItem{slot, provider{tiers,baseline:'now',
     protocol:'instant',apply,captureState,restoreState}, fixedTiers,
     enter(ctx), bookmarks(元素 {id,label,apply} — registry 纯数据零
     函数, apply 由本文件挂载时组装)} ·
     文件尾 DemoHost.mountItem(DemoRatioItem) · 红方规格契约面:
     demoPuppetState(观察态静态小人纯数据快照 {id,x,z,yaw}|null, 随
     小人建撤同步写; THREE 面装具下不可观察, 自持纯数据面供探) ·
     纯函数面(红方规格契约, config 单文件可装载): demoRatioFindAvatarRoot(场景直接子节点表 →
     恰一根返回之, 零根/多根 null) · 内部: demoRatioDrained/demoRatioEmit/
     demoRatioApply/demoRatioSaveBase/demoRatioSetK/demoRatioScaleAvatar/
     demoFineTeardown/demoFineAssemble/demoSubAssemble/demoFineSolidHit/
     demoObserveEnter/demoObserveExit/demoObserveNotify/
     demoObserveReapply/demoPuppetMake/demoPuppetTeardown/
     demoRatioRestore/demoRatioStandY ·
     自持面(红方契约名): demoFineMeshes(细件槽清单, 元素 {x,y,z,kind}) ·
     demoFineSolids(细件+玻璃板实心集, 数值 cellIdx; 档三玻璃板细格进
     同一 Set) · demoCrossMeshes(档三花草/熟麦私有十字清单, 元素
     {x,y,z,id})
   依赖(均经全局名, 调用期解析): js/demo-ratio-registry.js 的
     DEMO_RATIO_CONST/DEMO_RATIO_TIERS/DEMO_RATIO_BOOKMARKS/
     DEMO_RATIO_FINE_PARTS(typeof 守卫: 纯函数装载面可缺装, 先例
     mode-kit 对 hint-registry 的守卫) · js/demo-ratio-core.js 的
     demoRatioOverlay/DemoRatioCore(tierK/clipBox/toWorld) ·
     js/demo-ratio-layout-core.js 的 DemoRatioLayout.build ·
     js/demo-ratio-mesh-core.js 的 DemoRatioMesh.boxes/crosses/pane ·
     js/world.js 的 ATLAS_LAYOUT/atlasMat/makeTexGeo/scene · js/voxel.js 的
     cellIdx/isOpaque/getBlock/lightSkyAt/lightBlockAt/collideExtra(缝,
     W2a-01)/pos/yaw/pitch(只读) · js/mode-kit.js 的 ModeKit.spawn(落位,
     不变量 I12) · js/demo-host-core.js 的 DemoUrl · js/demo-host.js 的
     DemoHost/demoSetStatus(状态行, §2.7 自检报红) · js/config.js 的
     WT_SIZE/PLAYER/CAM/VIEW(PLAYER/CAM 是覆盖层作用对象, config.js 零
     改动) · js/main.js 的 init · js/BLOCKS(config.js) ·
     装载序: registry → core → layout-core → mesh-core → 本文件(由
     js/demo-host.js 的子项装载清单按 wtItem=ratio 注入, §9.1 五脚本)
   可测性声明: THREE/DOM 装配, 由 test/demo-ratio.test.js ·
     test/demo-ratio-fine-parts.test.js · test/demo-ratio-overlay.test.js
     经 test/helpers/demo-boot.js(vm 全链引导)覆盖; 私有网格渲染面在装具
     下不可观察(THREE=全放行桩), 断言面只锁自持清单/实心集/碰撞谓词/
     覆盖层表值; 不进 index.html 默认装载序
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
   sink.fine(⑤ 由 demoFineAssemble 装配私有网格+实心集)。K=2(档三):
   实心/树冠/展品已由发射器按 2×2×2 细格展开, 1:1 写; 亚格现状件
   (cross/pane)按米不取整(方案 §4.6 家族规则) — 引擎格留空气, 宿主 home
   格记入 sink.sub(⑤ 由 demoSubAssemble 装配私有网格+玻璃板实心集)。 */

function demoRatioEmit(k, sink, x, y, z, id, part, meta) {
  if (k !== DEMO_RATIO_CONST.k) {
    if (part === 'fine') {/* 档二细件槽: 引擎留空气, 槽进 sink.fine */
      sink.fine.push({x, y, z, id, kind: (meta && meta.kind) || '',
        meta: meta || null});
      return;
    }
    setBlockRaw(x, y, z, id);
    return;
  }
  if (part === 'cross' || part === 'pane') {
    /* 档三亚格现状件: 宿主格留空气, 件记 sink.sub(§4.6; 只发宿主格一次,
       不取整到细格 — trap #21) */
    sink.sub.push({x, y, z, id, part});
    return;
  }
  setBlockRaw(x, y, z, id);
}

/* ---------- 覆盖层装配(方案 §2.3 三步 + §2.7 真实人物缩放) ----------
   挂载存基线(Object.assign({}, PLAYER/CAM) — config 表原值快照);
   setK(k) = Object.assign(PLAYER, demoRatioOverlay(base, k).player),
   CAM 同款 — 整表替换不是叠加污染(只写分类表字段, heldItem/autoJump
   不在产物里不动); k = 1 即还原(×1 逐字段精确, IEEE 恒等)。
   数值只引 config 表不抄数(Q-A1 读法: 覆盖层作用对象是 PLAYER/CAM 表,
   config.js 零改动; T-W1b 复验回退三档自动跟随)。每次 setK 后对真实
   人物根节点 root.scale.setScalar(PLAYER.modelScale)(读覆盖后的表, 与
   avatar.js L57 同式 — avatar.js 只读参照不改文件); 自检不过不缩放并
   报状态行(§2.7 宁可报红不要静默半高)。 */
let demoRatioBasePlayer = null;
let demoRatioBaseCam = null;
let demoRatioBaseTank = null; /* CAM_TANK 基线快照(观察态转出还原用) */
let demoRatioK = 1; /* 当前档号(站位换算的旧档; 进场前恒基线 1) */

/* 场景遍历自检纯函数面(红方规格契约): 输入纯对象 children 树(真实调用
   喂 scene.children), avatar 根判据 = Group 且直接子节点里 ≥4 个「各含
   一个 Mesh 的 Group」(MobLookKit.puppet 骨架形态: 人形逐骨 Group+Mesh);
   恰一根返回根引用, 零根/多根返回 null(多根 = 自检不过, 调用方不缩放)。
   手持物挂在臂骨内部(骨 Group 变 2 子) — 根判据只数根的直接子节点,
   臂骨缺席仍余五骨 ≥4, 谓词不受影响。 */
function demoRatioFindAvatarRoot(nodes) {
  const meshArm = (c) => !!c && c.type === 'Group' && Array.isArray(c.children) &&
    c.children.length === 1 && !!c.children[0] && c.children[0].type === 'Mesh';
  const isAvatar = (n) => !!n && n.type === 'Group' && Array.isArray(n.children) &&
    n.children.filter(meshArm).length >= 4;
  const hits = Array.isArray(nodes) ? nodes.filter(isAvatar) : [];
  return hits.length === 1 ? hits[0] : null;
}

function demoRatioSaveBase() {
  demoRatioBasePlayer = Object.assign({}, PLAYER);
  demoRatioBaseCam = Object.assign({}, CAM);
  demoRatioBaseTank = Object.assign({}, CAM_TANK); /* 载具参数原值(转出还原) */
}

function demoRatioSetK(k) {
  if (!demoRatioBasePlayer) demoRatioSaveBase(); /* 挂载前调用的防御兜底 */
  const ov = demoRatioOverlay(demoRatioBasePlayer, demoRatioBaseCam, k);
  Object.assign(PLAYER, ov.player);
  Object.assign(CAM, ov.cam);
  demoRatioK = k;
  demoRatioScaleAvatar();
}

function demoRatioScaleAvatar() {
  const root = demoRatioFindAvatarRoot(scene.children);
  if (!root) {
    demoSetStatus('人物模型缩放未生效'); /* 状态行报红(§2.7), 不缩放 */
    return;
  }
  root.scale.setScalar(PLAYER.modelScale);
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
let demoFineSolids = new Set(); /* 细件实心集: 整格进集, 键 = cellIdx;
   档三玻璃板所在 2×2×2 细格进同一 Set(06 契约的档三延伸, 方案 §4.6) */
let demoFineSceneMesh = null; /* 场景里的细件合成网格(全部细件一个 mesh) */
let demoCrossMeshes = []; /* 档三花草/熟麦私有十字清单: 每件一条 {x, y, z, id} */
let demoSubSceneMesh = null; /* 场景里的档三亚格件合成网格(crosses+pane) */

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
  if (demoSubSceneMesh) {
    scene.remove(demoSubSceneMesh);
    demoSubSceneMesh = null;
  }
  demoFineMeshes = [];
  demoFineSolids = new Set();
  demoCrossMeshes = [];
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

/* ---------- 档三亚格现状件装配(方案 §4.5/§4.6): 花草私有 crosses +
   窗玻璃私有 pane, 合成一个网格(一次 draw call, 材质同引擎图集通道
   atlasMat — 十字片镂空与玻璃板真透明都吃 alphaTest)。
   家族规则(设计线裁定 Q-A5 ③): 相对宿主格的位置/朝向/尺寸按米不变,
   不取整到细格 — 几何由 DemoRatioMesh.crosses/pane 按 home 宿主格给出,
   经 ctx.k=2 换算落细格世界。
   碰撞照引擎格粒度口径(§4.6 对账表同一条规则): 十字片 solid:false 三档
   都不碰撞(宿主格留空气即达成, 不进实心集); 玻璃板无 solid 旗标 = 整格
   挡人 → 宿主格 2×2×2 细格整格进实心集(demoFineSolids 同一 Set, 06
   契约延伸)。link 判据逐字抄引擎 pushPane 玻璃分支(mesh-core: 邻格
   pane∧glass 或 solid∧非 pane), 在细格世界现算(零存储)。
   取光格坐标: 件清单记宿主 home 格, 光场在细格坐标 — 查询一律经
   toWorld 换算(§4.3 条件 3: 换算只走 core 两函数, 本文件无第二份式)。 */
function demoSubAssemble(sub, k) {
  if (!sub.length) return; /* 档一/档二恒空: 清单已由 teardown 清零 */
  const ctx = {
    k,
    light: (x, y, z) => {
      const w = DemoRatioCore.toWorld([x, y, z], k);
      return {sky: lightSkyAt(w[0], w[1], w[2]), block: lightBlockAt(w[0], w[1], w[2])};
    },
    opaque: (x, y, z) => isOpaque(getBlock(x, y, z)),
    cols: ATLAS_LAYOUT.cols,
    rows: ATLAS_LAYOUT.rows,
  };
  const crossesList = [];
  const paneQuads = [];
  for (const rec of sub) {
    if (rec.part === 'cross') {
      crossesList.push({x: rec.x, y: rec.y, z: rec.z, tile: demoFineTile(rec.id)});
      demoCrossMeshes.push({x: rec.x, y: rec.y, z: rec.z, id: rec.id});
      continue;
    }
    const wp = DemoRatioCore.toWorld([rec.x, rec.y, rec.z], k);
    const linkAt = (dx, dz) => {
      const nid = getBlock(wp[0] + dx, wp[1], wp[2] + dz);
      const nb = nid !== 0 ? BLOCKS[nid] : null;
      return !!(nb && ((nb.pane && nb.glass) || (nb.solid !== false && !nb.pane)));
    };
    for (let j = 0; j < k; j++) {
      for (let q = 0; q < k; q++) {
        for (let i = 0; i < k; i++) {
          demoFineSolids.add(cellIdx(wp[0] + i, wp[1] + j, wp[2] + q));
        }
      }
    }
    const links = {n: linkAt(0, -1), e: linkAt(1, 0), s: linkAt(0, 1), w: linkAt(-1, 0)};
    for (const quad of DemoRatioMesh.pane(rec.x, rec.y, rec.z, links)) {
      paneQuads.push(quad);
    }
  }
  /* 两族几何并一份缓冲(索引按顶点基址平移), 一个 mesh 挂场景 —
     positions/normals 是 3n、uvs 是 2n、sky/block 是 1n, 各按自家长度并 */
  const parts = [];
  if (crossesList.length) parts.push(DemoRatioMesh.crosses(crossesList, ctx));
  if (paneQuads.length) parts.push(DemoRatioMesh.quads(paneQuads, ctx));
  const buf = {positions: [], normals: [], uvs: [], sky: [], block: [], indices: []};
  let base = 0;
  for (const g of parts) {
    for (const idx of g.indices) buf.indices.push(idx + base);
    buf.positions.push(...g.positions);
    buf.normals.push(...g.normals);
    buf.uvs.push(...g.uvs);
    buf.sky.push(...g.sky);
    buf.block.push(...g.block);
    base += g.n;
  }
  demoSubSceneMesh = new THREE.Mesh(makeTexGeo(buf), atlasMat);
  scene.add(demoSubSceneMesh);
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

/* ---------- 切档 apply(方案 §5.3 时序七步; ①-⑥ 同一调用内跑完不让出,
   ⑦ 才异步 — 下一步物理面对的世界/站位/参数永远一致, 宿主冻结与失败
   回滚都不依赖中间让出) ----------
   站位换算(§2.6): 逻辑站位永远按 home 坐标记 — 世界重建前实读当前世界
   坐标按旧档(demoRatioK)回换 home, 重建落位后按新档 toWorld 经
   ModeKit.spawn 落位(清速度保朝向, 不变量 I12 零直写六绑定); yaw/pitch
   无量纲原样带。 */

function demoRatioApply(tierId, poseHome) {
  demoObserveBusy = true; /* 子项在途旗标(§6.4: 切换在途的移动输入不转态) */
  const oldK = demoRatioK; /* 站位换算的旧档(上一轮 apply 落定的档号) */
  let home = poseHome || DemoRatioCore.fromWorld([pos.x, pos.y, pos.z], oldK);
  /* 裸 boot 缺省(07 交接②): 未落位(引擎原点)回 S0 站 — (0,0,0) 不坠虚 */
  if (home[0] === 0 && home[1] === 0 && home[2] === 0) {
    const s0 = DEMO_RATIO_BOOKMARKS[0].stand;
    home = [s0.x, demoRatioStandY(s0.x, s0.z), s0.z];
  }
  const yaw0 = yaw;
  const pitch0 = pitch;
  const k = DemoRatioCore.tierK(tierId); /* 不可信档名回 1(trap #2) */
  /* ① 覆盖层回基线(失败回滚天然正确: 宿主重调 apply(from) 第一步又是它) */
  demoRatioSetK(1);
  /* ② 清自己的: 私有网格/实心集/十字清单, 先于 loadScene(§5.6); 缝谓词
     先摘再重建(重建期间零误拦) */
  collideExtra = null;
  demoFineTeardown();
  const sink = {fine: [], sub: []}; /* 本轮私有件槽(③ 发射收, ⑤ 装配用) */
  /* ③ 同步: 清场 → 发射器写格 → 流体 → 光场全量 → 全列入队 */
  loadScene(() => {
    DemoRatioLayout.build(tierId,
        (x, y, z, id, part, meta) =>
          demoRatioEmit(k, sink, x, y, z, id, part, meta));
  });
  /* ④ 覆盖层施加 setK(k); 雾随格长 ×k(表 CV-4: 18k/28k, 米制 9 格不变;
     scene.fog 同步写是真浏览器出水还原面 — node 装具的 THREE 是全放行桩,
     写入不可观察, 红测裁定不在 vm 断言, 归浏览器走查清单); 时刻三档同值
     tick 0(表 CV-3) */
  demoRatioSetK(k);
  VIEW.fogNear = DEMO_RATIO_CONST.fogNear * k;
  VIEW.fogFar = DEMO_RATIO_CONST.fogFar * k;
  dayTime = DEMO_RATIO_CONST.dayTick;
  if (scene.fog) {
    scene.fog.near = VIEW.fogNear;
    scene.fog.far = VIEW.fogFar;
  }
  /* ⑤ 装配私有网格(光场已就绪, §5.3): 档二细件 / 档三亚格件(crosses/pane) */
  demoFineAssemble(sink.fine, k);
  demoSubAssemble(sink.sub, k);
  /* 缝谓词(方案 §3.4): 止步线两条款(W2a-05 落地, 不动) + 细件实心第三条
     (L442, 范围里有格在细件实心集里 → true; 档三玻璃板细格在集合内, 档二
     细件格同集 — 谓词只扩不换); 盒按档换算(k=1 裁片 48..80/64..96, k=2
     细格同位 80..144) */
  const box = DemoRatioCore.clipBox(k);
  collideExtra = (x0, y0, z0, x1, y1, z1) =>
    x0 < box.x0 || x1 >= box.x1 || z0 < box.z0 || z1 >= box.z1 ||
    demoFineSolidHit(x0, y0, z0, x1, y1, z1);
  /* ⑥ 站位换算落位(§2.6): home → 新档世界坐标, 经 ModeKit.spawn(清速度
     落朝向); k = 1 时 toWorld 恒等, 切回档一/档二站位按米还原 */
  const wp = DemoRatioCore.toWorld(home, k);
  ModeKit.spawn(wp[0], wp[1], wp[2], {yaw: yaw0, pitch: pitch0});
  demoObserveReapply(); /* 观察态挂着: 小人按新档撤建(§6.4 切档行, 站位换算) */
  /* ⑦ 异步等的只是画面; 排空回调收在途旗标 — 排空期间压着的移动输入
     吃掉(§6.4: 要等它回零后再推一次), 回零态不动 */
  return demoRatioDrained().then(() => {
    demoObserveBusy = false;
    if (demoObserve &&
        DEMO_OBSERVE_MOVE_KEYS.some((kk) => demoKeysShadow[kk])) {
      demoObserveEaten = true;
    }
  });
}

/* ---------- 书签观察态(W2a-08, 方案 §6.3-§6.5/§8/§12.3) ----------
   观察态进(书签点按, 宿主 L194 调 bm.apply): CameraRig.mount 载具锚源
   (机位坐标, fn 闭包读 demoRatioK — 切档自动按 toWorld 换算, §6.4 切档
   行) + CAM_TANK 载具偏移覆盖(dist 0.01/lift 0, 防锚源身后 6.5 格的防
   穿墙射线把相机拉走; 转出写回基线快照 — §6.3 临时覆盖 + §12.3 三件
   全还原, 裁定 0deca8c) + ModeKit.spawn 落机位朝向(不直写 yaw/pitch, 不
   变量 I12) + 站位静态小人(MobLookKit.puppet('player'), root.rotation.y
   = stand.yaw 与 avatar.js L244 同式, 缩放读覆盖后 PLAYER.modelScale;
   S5 无站位不建小人)。挂载期间 CameraRig.apply 恒返回 0 → 真实人物按
   既有契约隐藏, 观察画面里只有小人。
   转自由态(§6.4): 观察态下移动输入且无切换在途 → 三件还原(mount 卸/
   CAM_TANK 写回基线/小人撤), ModeKit.spawn 回站位、朝向 = 相机当前朝向
   (yaw/pitch 绑定现值直通, 不存旧值 — §16.3(b) 回填句)。
   转态触发: 只在无切换在途时判定; 在途期间压下的推吃掉(eaten), 输入
   回零重置后再推才转 — iPad 四连切档静看时另一只手搭在摇杆上不把人带
   走(U9 v1.0.4 §7.6 追认)。S5 例外: 无站位, 移动输入不转态, 机位保持
   悬停(Q-A6 自决)。当前站高亮不熄 = 宿主点击驱动已落(W2-04), 子项零
   动作不加轮询口(H5 不做)。
   判定的确定面(keys 属性拦截): 移动键(KeyW/A/S/D, voxel.js 物理水平
   读键)在 keys 对象上装 accessor — get/set 走 shadow 槽(值语义透明,
   keydown/keyup/blur 清零/物理读全走同一 accessor, 行为与非拦截一致),
   setter 同步通知判定器。红方契约「keys 置位」(键盘方向键路)即此面;
   拦截代码住本文件(demo 会话专属), 非 demo 会话 keys 纯净。
   令牌(§12.3 令牌行, provider 协议面): captureState 快照 {v,tier,home,
   yaw,pitch}(home = fromWorld 现读); restoreState: 档随令牌(不同则切),
   站位经 toWorld 换算落位; 外来令牌 → 缺省站位(S0 站, 与 07 交接②同
   锚); 按令牌串幂等 — 同令牌再 restore 恰一次 spawn 重落令牌位(幂等
   收敛, 与人物中间走动无关)。 */

/* 移动键集(voxel.js 物理水平读键 L279-282; 红测确定面 KeyW 在集内) */
const DEMO_OBSERVE_MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const demoKeysShadow = Object.create(null); /* 拦截键真值槽 */
let demoObserve = null; /* 观察态: {id, stand, tankBase} | null = 自由态 */
let demoObserveBusy = false; /* 子项 apply 在途(排空未完) */
let demoObserveEaten = false; /* 在途期间压下的推已吃; 回零重置 */
let demoPuppetState; /* 红方契约: 纯数据快照 {id,x,z,yaw}|null — 空值面
   用 undefined(probe typeof 守卫走 null 分支, 可观察面 = 真 null) */
let demoPuppetRoot = null; /* 场景里的小人根(THREE 面, 装具不可观察) */
let demoRestoreToken = null; /* 令牌幂等: 最后处理的令牌串 */
let demoRestoreStand = null; /* 最后处理令牌的落位点(home 三元组) */

/* keys 属性拦截(demo 会话装载期一次): 移动键 accessor + 同步判定通知。
   typeof 守卫(先例 mode-kit 对 hint-registry): 纯函数装载面(config 单
   文件)无 input.js, keys 缺席 → 跳过拦截(拦截只在 demo 全链会话有意
   义), 装载不炸。 */
(function demoKeysWatch() {
  if (typeof keys === 'undefined') return;
  for (const k of DEMO_OBSERVE_MOVE_KEYS) {
    demoKeysShadow[k] = !!keys[k];
    Object.defineProperty(keys, k, {
      enumerable: true, /* blur 清零走 Object.keys(keys) 遍历, 必须可枚举 */
      configurable: true,
      get() {
        return demoKeysShadow[k];
      },
      set(v) {
        demoKeysShadow[k] = !!v;
        demoObserveNotify();
      },
    });
  }
})();

/* 站位地表 y(home 坐标系): 草地顶层 y24 之上 = 25, 加草坡抬升(layout
   同款函数; 站位全在裁片内, 地面基高一致 — 与 apply ⑥ 的 y 换算同源) */
function demoRatioStandY(x, z) {
  return 25 + demoLayoutGroundUp(Math.floor(x), Math.floor(z));
}

/* URL wtPose 收口(07 交接①): wtPose 的坐标语义 = URL 档(wtRatio)的
   世界坐标 — 按 URL 档 fromWorld 回换 home, 换算路径统一走 core 两函数
   (消除「手工 wtPose+wtRatio=small」双换算缺口)。越界/坏值 → null(照
   demoRestorePose 的世界界口径, 落缺省站位)。 */
function demoRatioPoseHome() {
  const poseRaw = DemoUrl.get(location.search, 'wtPose');
  if (!poseRaw) return null;
  const p = poseRaw.split(',').map(Number);
  if (p.length !== 5 || p.some((n) => isNaN(n))) return null;
  if (p[0] < 0 || p[0] > WORLD_W ||
      p[1] < 0 || p[1] > WORLD_H ||
      p[2] < 0 || p[2] > WORLD_D) {
    return null;
  }
  const k = DemoRatioCore.tierK(
      DemoUrl.get(location.search, 'wtRatio') || 'now');
  return DemoRatioCore.fromWorld([p[0], p[1], p[2]], k);
}

/* 静态小人建(站位 home → 世界坐标; 快照同步写 — 红方契约面) */
function demoPuppetMake(bm) {
  const s = bm.stand;
  const w = DemoRatioCore.toWorld(
      [s.x, demoRatioStandY(s.x, s.z), s.z], demoRatioK);
  const p = MobLookKit.puppet('player');
  p.root.position.set(w[0], w[1], w[2]);
  p.root.rotation.y = s.yaw; /* 与 avatar.js L244 同式(§6.5 落地条 2) */
  p.root.scale.setScalar(PLAYER.modelScale); /* 覆盖后的表, 单一来源 */
  scene.add(p.root);
  demoPuppetRoot = p.root;
  demoPuppetState = {id: bm.id, x: s.x, z: s.z, yaw: s.yaw};
}

/* 静态小人撤(快照同步写 null) */
function demoPuppetTeardown() {
  if (demoPuppetRoot) {
    scene.remove(demoPuppetRoot);
    demoPuppetRoot = null;
  }
  demoPuppetState = undefined;
}

/* 观察态进(书签点按面; 重入安全 — 点另一书签撤旧小人, 覆盖基线不嵌套) */
function demoObserveEnter(bm) {
  if (!bm || !bm.cam) return; /* S7 无机位: 不进观察态 */
  demoPuppetTeardown();
  CameraRig.mount(() => {
    const w = DemoRatioCore.toWorld(
        [bm.cam.x, bm.cam.y, bm.cam.z], demoRatioK);
    return {x: w[0], y: w[1], z: w[2]};
  });
  CAM_TANK.dist = 0.01;
  CAM_TANK.lift = 0;
  ModeKit.spawn(pos.x, pos.y, pos.z, {yaw: bm.cam.yaw, pitch: bm.cam.pitch});
  if (bm.stand) demoPuppetMake(bm);
  demoObserve = {id: bm.id, stand: bm.stand};
  demoObserveEaten = false;
}

/* 观察态出(三件还原 + 站位回落, 朝向 = 相机当前朝向) */
function demoObserveExit() {
  const ob = demoObserve;
  CameraRig.mount(null);
  /* CAM_TANK 写回基线快照(§6.3 临时覆盖 + §12.3 三件全还原, 裁定 0deca8c):
     恢复引擎基线 6.5/1.6/1.8 — 载具系统在自由态读 dist 不吃残留覆盖值;
     快照取挂载时 saveBase 的 config 原值(切档不碰 CAM_TANK, 跨档有效) */
  if (demoRatioBaseTank) {
    Object.assign(CAM_TANK, demoRatioBaseTank);
  }
  demoPuppetTeardown();
  if (ob.stand) {
    const w = DemoRatioCore.toWorld(
        [ob.stand.x, demoRatioStandY(ob.stand.x, ob.stand.z), ob.stand.z],
        demoRatioK);
    ModeKit.spawn(w[0], w[1], w[2], {yaw: yaw, pitch: pitch});
  }
  demoObserve = null;
}

/* 转态判定通知(keys 拦截 setter 同步调): §6.4 规则表 */
function demoObserveNotify() {
  if (!demoObserve) return; /* 自由态: 判定器不活跃 */
  const anyDown = DEMO_OBSERVE_MOVE_KEYS.some((k) => demoKeysShadow[k]);
  if (!anyDown) {
    demoObserveEaten = false; /* 输入回零: 重置吃推, 下一推才有效 */
    return;
  }
  if (demoObserveBusy) {
    demoObserveEaten = true; /* 切换在途: 这推被吃, 回零后再推才转 */
    return;
  }
  if (demoObserveEaten) return;
  if (!demoObserve.stand) return; /* S5 例外: 无站位不转态(Q-A6) */
  demoObserveExit();
}

/* 切档保持观察态(§6.4 切档行): 机位锚源闭包读 demoRatioK 已自动换算、
   朝向由 apply ⑥ 现值直通保持; 只有小人要按新档站位换算撤建 */
function demoObserveReapply() {
  if (!demoObserve) return;
  const bm = DEMO_RATIO_BOOKMARKS.filter((b) => b.id === demoObserve.id)[0];
  demoPuppetTeardown();
  if (bm && bm.stand) demoPuppetMake(bm);
}

/* 令牌恢复(§12.3 令牌行): 档随令牌 + 站位换算 + 外来缺省 + 按令牌串幂等 */
function demoRatioRestore(token) {
  if (typeof token !== 'string') return;
  if (demoRestoreToken === token) {
    /* 按令牌串幂等: 已处理的令牌 → 恰一次 spawn 重落令牌位(幂等收敛 —
       桩计数 1; 人物走开再 restore 也回到令牌位, 与中间状态无关) */
    if (!demoRestoreStand) return;
    const w = DemoRatioCore.toWorld(demoRestoreStand, demoRatioK);
    ModeKit.spawn(w[0], w[1], w[2], {yaw: yaw, pitch: pitch});
    return;
  }
  demoRestoreToken = token;
  let snap = null;
  try {
    snap = JSON.parse(token);
  } catch (e) {
    snap = null;
  }
  const ok = !!snap && typeof snap.tier === 'string' &&
    Array.isArray(snap.home) && snap.home.length === 3 &&
    snap.home.every((n) => typeof n === 'number' && isFinite(n));
  if (!ok) {
    /* 外来令牌: 缺省站位(S0 站安全锚, 与裸 boot 缺省同款), 档不动 */
    const s0 = DEMO_RATIO_BOOKMARKS[0].stand;
    demoRestoreStand = [s0.x, demoRatioStandY(s0.x, s0.z), s0.z];
    const w = DemoRatioCore.toWorld(demoRestoreStand, demoRatioK);
    ModeKit.spawn(w[0], w[1], w[2], {yaw: yaw, pitch: pitch});
    return;
  }
  /* 档随令牌: 与当前档不同 → 切档(覆盖层随之施加, 同步段一拍完成) */
  if (DemoRatioCore.tierK(snap.tier) !== demoRatioK) {
    demoRatioApply(snap.tier);
  }
  demoRestoreStand = [snap.home[0], snap.home[1], snap.home[2]];
  const w = DemoRatioCore.toWorld(demoRestoreStand, demoRatioK);
  ModeKit.spawn(w[0], w[1], w[2], {yaw: snap.yaw, pitch: snap.pitch});
}

/* ---------- 子项对象(§9.1 顶层名冻结) ---------- */

const DemoRatioItem = {
  slot: 'ratio',
  provider: {
    /* registry 清单面 typeof 守卫: 纯函数装载面(config 单文件前置)可缺装 —
       缺装回空表(纯函数面不断言 provider 字段), 先例 mode-kit 对
       hint-registry 的 typeof 守卫 */
    tiers: (typeof DEMO_RATIO_TIERS !== 'undefined') ?
      DEMO_RATIO_TIERS.map((t) => ({id: t.id, label: t.label})) : [],
    baseline: 'now',
    protocol: 'instant', /* 即时型: apply 同步段一拍完成(§5.3) */
    apply: demoRatioApply,
    /* 令牌面(§12.3 令牌行, provider 协议): 宿主 W2-05d 调用点未落不阻塞
       (子项先行, 方案 §16.2); 按令牌串幂等在 demoRatioRestore 内 */
    captureState() {
      const tier = DEMO_RATIO_TIERS.filter((t) =>
        DemoRatioCore.tierK(t.id) === demoRatioK)[0];
      const home = DemoRatioCore.fromWorld([pos.x, pos.y, pos.z], demoRatioK);
      return JSON.stringify(
          {v: 1, tier: (tier && tier.id) || 'now', home,
            yaw: yaw, pitch: pitch});
    },
    restoreState(token) {
      demoRatioRestore(token);
    },
  },
  /* 令牌面顶层别名(红方契约 DemoRatioItem.captureState/.restoreState;
     与 provider 内同源 — 宿主 W2-05d 走 provider.restoreState) */
  captureState() {
    return DemoRatioItem.provider.captureState();
  },
  restoreState(token) {
    DemoRatioItem.provider.restoreState(token);
  },
  fixedTiers: {size: '240'}, /* 尺寸槽固定(§4.4 三重保证之二: 重载归一写参) */
  enter(ctx) {
    /* ctx.tier 不可信(trap #2): 缺席/垃圾值 → tierK/build 双双回基线档;
       进场与切档走同一条路径(§2.5) */
    return demoRatioApply(ctx && typeof ctx.tier === 'string' && ctx.tier !== '' ?
      ctx.tier : 'now', demoRatioPoseHome());
  },
  /* 书签条渲染面(G3) + 点按就位(W2a-08 §6.3): registry 纯数据零函数,
     apply 由本文件组装挂上(宿主 L194 调 bm.apply, 缺席有 typeof 守卫);
     S7 无机位无站位 → apply 缺席, 点按只迁高亮 */
  bookmarks: (typeof DEMO_RATIO_BOOKMARKS !== 'undefined') ?
    DEMO_RATIO_BOOKMARKS.map((b) => ({
      id: b.id,
      label: b.label,
      apply: b.cam ? () => demoObserveEnter(b) : null,
    })) : [],
};

/* ---------- 挂载与平面闸(§4.4 三重保证之三; 时机裁定 2026-11-26) ----------
   240²: 挂载 — 宿主启动前执行到此处时 mountItem 只登记, enter 由宿主
   demoBoot 启动尾补跑; 启动后挂载的走 mountItem 的立即 enter, 两种时序
   各恰一次。挂载前存覆盖层基线(§2.3 第一步: 此刻 PLAYER/CAM 还是 config
   原值)。registry 缺席(纯函数装载面)不挂不闸 — typeof 守卫同上。
   非 240²: 本轮不挂不建场, 自愈补参重载排「微任务」。replace 排微任务不排
   同步是绿面时序裁定(红方台账已记): 冻结绿测同 URL 会话的 boot 同步段全程
   无 await, 微任务在其断言点不可见(replaces 同步面恒 0); 行为契约不变 —
   没带参/带错参都收敛到 240², 恰一次, trap #11 防循环(重载会话 URL 已带
   wtSize=240, 走挂载分支不再排)。 */
if (typeof DEMO_RATIO_CONST !== 'undefined') {
  if (WT_SIZE === DEMO_RATIO_CONST.planeSize) {
    demoRatioSaveBase();
    DemoHost.mountItem(DemoRatioItem);
  } else {
    Promise.resolve().then(() => {
      location.replace('index.html' +
          DemoUrl.with(location.search, {wtSize: String(DEMO_RATIO_CONST.planeSize)}));
    });
  }
}
