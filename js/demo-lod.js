'use strict';
/* ============================================================
   DemoLodItem — 应用层(demo ③ 远处简化: 装配, 开发专属)
   一句话职责: 把远处简化开关装进宿主 — 即时型两段子项(provider 协议面
   apply('on'/'off')→Promise)、丢弃式降档机制(降档 = world.js 既有
   unloadChunk 弃全分辨率网格 + demo 账面 demoLodMeshes 挂同源粗块;
   升档 = 摘账面 + serveChunkKey 复用重建入口)、每帧预算分帧
   (demoLodTick: residency → budget 切片 → 执行 → 探针 diff)、翻转读数条
   (第 4 行 #demoLodMeter, W1-2 §6.3)、书签条八枚 L0–L7 落位与传送结算。
   interface: DemoLodItem{slot:'lod', provider{tiers,baseline:'off',
     protocol:'instant',note,apply(tier)→Promise}, fixedTiers:{ratio:'now'},
     enter(ctx)→Promise(排空), bookmarks[{id,label,apply}], tick} ·
     demoLodTick()(推一帧) · demoLodSettle()(排空至稳态, 装具面) ·
     demoLodProbe{total,maxBatch,pending}(读数条数据源, §5.2 计数记在
     可见切换那帧) · demoLodMeshes(Map: 简化网格账面, key='cx,cz') ·
     demoLodStartLap()(清零并起算) / demoLodStopLap()(停止保留读数) ·
     DemoLodItemSmall(小图空壳: 不注册 provider, 借宿主进场时序改写
     第 3 槽占位「小图不启用」) · R6 实机回放驱动(wtReplay=1 门控):
      demoLodReplayStart(kind)(回放轮启动/重启=中断) ·
      demoLodReplayAdvance(ms)(墙钟推进, tick 每实机帧消费) ·
      demoLodReplayState{active,plan,idx,elapsed} · demoLodReplayNow
      (时钟缝顶层 let, vm 测试注入; 缺省 performance.now) ·
      #demoLodReplay 控制条(三动作钮, 文案照 W1-2 §0.3/§7.3)
   依赖(均经全局名, 调用期解析): js/demo-lod-registry.js 的
     DEMO_LOD_TIERS/DEMO_LOD_CONST/DEMO_LOD_BOOKMARKS · js/demo-lod-core.js
     的 demoLodEnabled/demoLodThresholds/demoLodChunkDist/demoLodBudget/
     demoLodProbeDiff/demoLodNote/demoLodSwitchNote/demoLodSmallNote/
      demoLodScript(R6 回放脚本产物源) · js/demo-lod-replay-core.js 的
      demoLodReplayPlan/demoLodReplayStep(R6 第一笔; 不改 core) ·
     js/demo-lod-mesh-core.js 的 demoLodMeshChunk · js/config.js 的
     WT_SIZE/NCX/NCZ/ADV_GROUND(经由 adventure-core)/CAM_TANK ·
     js/adventure-core.js 的 advContentOffset/advHeightAt/
     advSetEdgeBarriersHidden · js/modes/adventure.js 的 AdventureMode ·
     js/world.js 的 dayTime/dayCycleOn/applyDaylight/chunkMeshes/
     unloadChunk/serveChunkKey/packChunkData/fillQueue/remeshQueue/
     inFlight/pumpRemesh/scene/makeGeo/makeTexGeo/addSceneMesh/blockMat/
     glassMat/atlasMat/ATLAS_LAYOUT/meshWorker · js/voxel.js 的 pos/hashRand ·
     js/mode-kit.js 的 ModeKit.spawn · js/camera-rig.js 的 CameraRig ·
     js/demo-host.js 的 DemoHost/demoItems/demoSlotEls/demoStarted/
     demoCurrentItem
   装载序: registry → core → mesh-core → 本文件(由 js/demo-host.js 的
     子项装载清单按 wtItem=lod 注入, 四脚本保序)
   可测性声明: THREE/DOM 装配, 由 test/demo-lod.test.js 经 test/helpers/
     demo-boot.js(vm 全链引导; Worker 桩缺 → 升档同步路径即时挂载)覆盖;
     不进 index.html 默认装载序
   ============================================================ */
/* 契约: 视觉权威 W1-2 定稿 §4(切换观感: 即时型不重载/分帧/由近及远)、
   §6(呈现与挂载: 第 3 槽两段三态/第 2 行四条文案/第 4 行读数条)、
   §7.2 书签落位、WA-8 传送结算; spec §2.3.2 常驻模型(降档即弃网格、
   体素数据全图常驻、环半径硬上限)。红线: 丢弃式 — 主线默认路径零改动,
   降/升档只走 world.js 既有释放入口(unloadChunk)与重建入口
   (serveChunkKey), 不新增主线注入点; 关 = 与现状逐帧一致(关态零触碰)。
   坐标口径: registry 的 at = 内容系, 本文件落位 = 世界系(世界 = 内容 +
   o, o 经 advContentOffset 现算, 禁抄表值 — demo-size 同款疫苗)。
   顶层名一律 demo 前缀(不变量 I9, Z2 执法)。 */

/* ---------- 会话账(顶层 let/const — 本文件唯一写面; 经典脚本惯例) ---------- */

const demoLodMeshes = new Map(); /* 简化网格账面: 'cx,cz' → [Mesh...] */
const demoLodPendingUps = []; /* 升档队列 [{k, d}](距离升序) */
const demoLodPendingDowns = []; /* 降档队列 [{k, d}](距离升序) */
const demoLodQueued = new Set(); /* 在队去重 */
const demoLodInflight = new Set(); /* 升档在途(Worker 异步上挂未落) */
const demoLodProbe = {total: 0, maxBatch: 0, pending: 0}; /* §5.2 探针 */
let demoLodTier = 'off'; /* 会话内当前档(即时型不写 URL) */
let demoLodPrevSnap = null; /* 探针上一帧形态快照({'cx,cz' → full|simple}) */
let demoLodOnDone = null; /* apply('on') 的兑现回调(队列清空) */
let demoLodOffDone = null; /* apply('off') 的兑现回调 */
let demoLodRecording = true; /* 一趟起算面: 开始一趟清零并起算, 记完停 */
let demoLodParams = null; /* {tUp, tDown} 阈值缓存(enter 现算) */
let demoLodEnabledFlag = false; /* 尺寸阈值判定(WT_SIZE ≥ enableSize) */
let demoLodMeterEls = null; /* 读数条 DOM {root, total, batch} */
let demoLodBaseTank = null; /* 自由相机前的 CAM_TANK 基线快照(还原用) */
let demoLodTeleportHush = false; /* 传送直接结算的 Worker 异步静默面 */

/* 俯瞰两站观察机位高度(站位上方 48 格 — W1-2 §7.2) */
const DEMO_LOD_CAM_HEIGHT = 48;

/* ---------- 小写口 ---------- */

function demoLodThresholdsNow() {
  return demoLodThresholds({
    ringR: DEMO_LOD_CONST.ringR,
    hysteresis: DEMO_LOD_CONST.hysteresis,
  });
}

function demoLodCaption(text) {
  const cap = document.getElementById('demoCaption');
  if (cap) cap.textContent = text;
}

/* 第 2 行随态切换(W1-2 §6.1 四条: 切换中 → 档位文案) */
function demoLodCaptionSync() {
  if (demoLodProbe.pending > 0) {
    demoLodCaption(demoLodSwitchNote(demoLodProbe.pending));
  } else {
    demoLodCaption(demoLodNote(demoLodTier, {ringR: DEMO_LOD_CONST.ringR}));
  }
}

/* 量距中心 = 玩家格坐标(demo 会话不开载具, 只读 pos) */
function demoLodPlayerPos() {
  return {x: pos.x, z: pos.z};
}

/* 形态快照(探针 diff 面): chunkMeshes = 全细节(空数组也是已服务),
   demoLodMeshes = 简化; 每区块恰一态 */
function demoLodSnapshot() {
  const snap = {};
  for (const k of chunkMeshes.keys()) snap[k] = 'full';
  for (const k of demoLodMeshes.keys()) snap[k] = 'simple';
  return snap;
}

/* ---------- 降档/升档执行(丢弃式: 只走 world.js 既有入口) ---------- */

function demoLodSimpleBuild(k) {
  const c = k.split(',');
  const pack = packChunkData(+c[0], +c[1], 1);
  const geo = demoLodMeshChunk(pack, {
    hashRand: hashRand,
    atlas: (typeof ATLAS_LAYOUT !== 'undefined') ? ATLAS_LAYOUT : null,
    n: DEMO_LOD_CONST.downsample,
  });
  const arr = [];
  if (geo.solid) arr.push(addSceneMesh(makeGeo(geo.solid), blockMat));
  if (geo.glass) arr.push(addSceneMesh(makeGeo(geo.glass), glassMat));
  if (geo.atlas) arr.push(addSceneMesh(makeTexGeo(geo.atlas), atlasMat));
  demoLodMeshes.set(k, arr);
}

function demoLodSimpleDispose(k) {
  const arr = demoLodMeshes.get(k);
  if (arr) {
    for (const m of arr) {
      scene.remove(m);
      m.geometry.dispose();
    }
  }
  demoLodMeshes.delete(k);
}

/* 降档 = 弃全分辨率网格(unloadChunk, 唯一释放入口) + 挂同源粗块 */
function demoLodExecDown(k) {
  unloadChunk(k);
  demoLodSimpleBuild(k);
}

/* 升档 = 摘简化账面 + 复用重建入口 serveChunkKey(Worker 异步上挂;
   vm 桩同步路径即时挂载) */
function demoLodExecUp(k) {
  demoLodSimpleDispose(k);
  serveChunkKey(k);
  demoLodInflight.add(k);
}

/* ---------- 驻留刷新(tier=on 每帧): 环内缺失即升、带外滞留即降、
   带内保持(滞回 — W1-2 §4.1); 距离升序近距优先(spec §2.3.2) ---------- */

function demoLodRefreshQueues() {
  const p = demoLodPlayerPos();
  const t = demoLodParams;
  for (let cx = 0; cx < NCX; cx++) {
    for (let cz = 0; cz < NCZ; cz++) {
      const k = cx + ',' + cz;
      const d = demoLodChunkDist(p.x, p.z, cx, cz);
      if (d < t.tUp) {
        /* 环内 full 缺失即升档(含已降档 simple 账面 — 入环即升档重建,
           spec §2.3.2 / W1-2 §4.1「环内保证全细节」; demoLodExecUp 的
           simple→full 路径 = dispose + serve 复用重建入口; 未在队列/在途) */
        if (!chunkMeshes.has(k) && !demoLodQueued.has(k) &&
            !demoLodInflight.has(k)) {
          demoLodQueued.add(k);
          demoLodPendingUps.push({k: k, d: d});
        }
      } else if (d > t.tDown) {
        /* 带外滞留 full 即降档 */
        if (chunkMeshes.has(k) && !demoLodQueued.has(k)) {
          demoLodQueued.add(k);
          demoLodPendingDowns.push({k: k, d: d});
        }
      }
    }
  }
  demoLodPendingUps.sort((a, b) => a.d - b.d);
  demoLodPendingDowns.sort((a, b) => a.d - b.d);
}

/* ---------- 每帧推进(residency → budget 切片 → 执行 → 探针 diff)。
   关态零触碰: 关 = 与现状逐帧一致 — 不刷新驻留、不动账面、探针恒零;
   只排空关→开残留的升档队列(开→关切换的分帧尾)。 ---------- */

function demoLodTick() {
  if (!demoLodEnabledFlag) {
    /* 小图会话: 零动作 + 占位文案维持(幂等) */
    demoLodSmallMaintain();
    return;
  }
  if (!demoLodPrevSnap) demoLodPrevSnap = demoLodSnapshot();
  if (demoLodTier === 'on') demoLodRefreshQueues();
  const pick = demoLodBudget(demoLodPendingUps, demoLodPendingDowns,
      DEMO_LOD_CONST.flipBudget);
  for (let i = 0; i < pick.ups.length; i++) {
    const e = demoLodPendingUps.shift();
    demoLodExecUp(e.k);
    demoLodQueued.delete(e.k);
  }
  for (let i = 0; i < pick.downs.length; i++) {
    const e = demoLodPendingDowns.shift();
    demoLodExecDown(e.k);
    demoLodQueued.delete(e.k);
  }
  /* 在途清账: 挂载完成的升档出在途账(Worker 路径下一帧; vm 同帧) */
  for (const k of Array.from(demoLodInflight)) {
    if (chunkMeshes.has(k)) demoLodInflight.delete(k);
  }
  /* 探针 diff(计数记在可见切换那帧 — W1-2 §5.2); 传送静默期不计数 */
  if (demoLodTeleportHush) {
    if (demoLodInflight.size === 0) {
      demoLodTeleportHush = false;
      demoLodPrevSnap = demoLodSnapshot();
    }
  } else {
    const snap = demoLodSnapshot();
    const d = demoLodProbeDiff(demoLodPrevSnap, snap);
    if (demoLodRecording && d.total > 0) {
      demoLodProbe.total += d.total;
      if (d.total > demoLodProbe.maxBatch) demoLodProbe.maxBatch = d.total;
    }
    demoLodPrevSnap = snap;
  }
  demoLodProbe.pending = demoLodPendingUps.length + demoLodPendingDowns.length;
  demoLodMeterRender();
  demoLodCaptionSync();
  /* 实机回放驱动(R6): 墙钟差推进(每实机帧一拍; 时钟缝可注入) */
  if (demoLodReplayState.active) {
    const t = demoLodReplayNow();
    demoLodReplayAdvance(t - demoLodReplayState.lastMs);
    demoLodReplayState.lastMs = t;
  }
  /* 队列清空 → 兑现切换 Promise(宿主 finish: 解冻/高亮/文案) */
  if (demoLodProbe.pending === 0) {
    if (demoLodOnDone) {
      const r = demoLodOnDone;
      demoLodOnDone = null;
      r();
    }
    if (demoLodOffDone) {
      const r = demoLodOffDone;
      demoLodOffDone = null;
      r();
    }
  }
}

/* 排空至稳态(一次调用直达; 装具/排空用) */
function demoLodSettle() {
  while (demoLodProbe.pending > 0) demoLodTick();
}

/* ---------- 开关协议(即时型; W1-2 §6.2: 不重载, 分帧完成) ---------- */

function demoLodApplyOn() {
  return new Promise((res) => {
    demoLodTier = 'on';
    demoLodParams = demoLodThresholdsNow();
    /* 切换结算(WA-8 同族: 带内一律按简化结算 — 环外含滞回带全降,
       环内保持全细节; 由近及远走预算分帧) */
    const p = demoLodPlayerPos();
    const t = demoLodParams;
    for (let cx = 0; cx < NCX; cx++) {
      for (let cz = 0; cz < NCZ; cz++) {
        const k = cx + ',' + cz;
        const d = demoLodChunkDist(p.x, p.z, cx, cz);
        if (d >= t.tUp && chunkMeshes.has(k) && !demoLodQueued.has(k)) {
          demoLodQueued.add(k);
          demoLodPendingDowns.push({k: k, d: d});
        }
      }
    }
    demoLodPendingDowns.sort((a, b) => a.d - b.d);
    demoLodProbe.pending = demoLodPendingUps.length + demoLodPendingDowns.length;
    demoLodOnDone = res;
  });
}

function demoLodApplyOff() {
  return new Promise((res) => {
    demoLodTier = 'off';
    /* 全部简化区块升档回现状(关 = 与现状逐帧一致), 走同一预算分帧 */
    const p = demoLodPlayerPos();
    const ups = [];
    for (const k of Array.from(demoLodMeshes.keys())) {
      const c = k.split(',');
      ups.push({k: k, d: demoLodChunkDist(p.x, p.z, +c[0], +c[1])});
      demoLodQueued.add(k);
    }
    ups.sort((a, b) => a.d - b.d);
    for (const e of ups) demoLodPendingUps.push(e);
    demoLodProbe.pending = demoLodPendingUps.length + demoLodPendingDowns.length;
    demoLodOffDone = res;
  });
}

function demoLodApply(tierId) {
  return tierId === 'on' ? demoLodApplyOn() : demoLodApplyOff();
}

/* ---------- 读数条(W1-2 §6.3: 第 4 行两读数 + 开始一趟) ---------- */

function demoLodStartLap() {
  demoLodProbe.total = 0;
  demoLodProbe.maxBatch = 0;
  demoLodRecording = true;
  demoLodMeterRender();
}

function demoLodStopLap() {
  demoLodRecording = false; /* 停止并保留读数(抄表用) */
}

/* ---------- 实机回放驱动(R6 第二笔装配; wtReplay=1 门控) ----------
   消费 js/demo-lod-replay-core.js 的 plan/step(第一笔; 不改 core)。
   时钟缝 demoLodReplayNow(顶层 let, vm 测试注入; 缺省 performance.now —
   mkBoot 桩恒 0 → 无注入零推进, 时序由测试显式推)。墙钟驱动: 回放步进
   按 elapsed 累积对齐 plan 帧轴(64 格恒 15 秒, 实机帧率无关 — 匀速直线
   §7.3 按世界时间); 事件帧对接既有面: frame0 传送 = spawn +
   demoLodTeleportSettle(WA-8 带内简化结算, §5.2 传送不计翻转)/
   lapStart = demoLodStartLap(探针清零起算)/lapStop = demoLodStopLap
   (读数保留)。控制条挂 demo-aux 行(读数条旁, demo 家族 chrome 内),
   wtReplay=1 且大图才建 — 无参数路径零变化; 钮文案照 W1-2 §0.3/§7.3
   动作名。已知限界: demoLodScript 站位锚 = §7.2 表 M=2(320²)逐值,
   320² 走查主配置专用; 480² 加试的站位适配不在本票面。 ---------- */

let demoLodReplayNow = () => performance.now(); /* 时钟缝(vm 测试注入) */
const demoLodReplayState = {active: false, plan: null, idx: -1, elapsed: 0};
let demoLodReplayEls = null; /* 控制条 DOM {root, btns[]} */
const DEMO_LOD_REPLAY_KINDS = [['walk1', '走1 直线往返'],
  ['walk2', '走2 原地晃动'], ['walk3', '走3 跨区块行走']];

function demoLodReplayEnabled() {
  return typeof DemoUrl !== 'undefined' &&
    DemoUrl.get(location.search, 'wtReplay') === '1';
}

function demoLodReplayMount() {
  if (!demoLodReplayEnabled() || !demoLodEnabledFlag || demoLodReplayEls) return;
  const chrome = document.getElementById('demoChrome');
  if (!chrome) return;
  let aux = null;
  for (let i = 0; i < chrome.children.length; i++) {
    if (String(chrome.children[i].className || '').indexOf('demo-aux') >= 0) {
      aux = chrome.children[i];
    }
  }
  if (!aux) return;
  const root = document.createElement('div');
  root.id = 'demoLodReplay';
  const btns = [];
  for (const d of DEMO_LOD_REPLAY_KINDS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.replay = d[0];
    btn.textContent = d[1];
    btn.onclick = () => demoLodReplayStart(d[0]);
    root.appendChild(btn);
    btns.push(btn);
  }
  aux.appendChild(root);
  demoLodReplayEls = {root: root, btns: btns};
}

/* 书签朝向锚(walk1/2/3 → L5/L6/L7 的 yaw/pitch — registry 既有账,
   §7.2 表; 回放「视角固定」用就位朝向, 不转头) */
function demoLodReplayPose(kind) {
  const bmId = kind === 'walk1' ? 'L5' : (kind === 'walk2' ? 'L6' : 'L7');
  const bm = DEMO_LOD_BOOKMARKS.filter((b) => b.id === bmId)[0];
  return bm ? {yaw: bm.yaw, pitch: bm.pitch} : {yaw: 0, pitch: 0};
}

function demoLodReplayGroundY(x, z) {/* 贴地 y 现算(demo-size 同款) */
  return (typeof advHeightAt === 'function') ?
    ADV_GROUND + advHeightAt(Math.floor(x), Math.floor(z)) + 1 : ADV_GROUND + 1;
}

function demoLodReplayStart(kind) {
  /* 可随时中断(§7.3): 回放中再点 = 停旧起新(重启回帧 0) */
  const script = demoLodScript(kind, {walkSpeed: DEMO_LOD_CONST.walkSpeed});
  const plan = demoLodReplayPlan(script, {hz: 60});
  demoLodReplayState.active = true;
  demoLodReplayState.plan = plan;
  demoLodReplayState.idx = -1;
  demoLodReplayState.elapsed = 0;
  demoLodReplayState.lastMs = demoLodReplayNow();
  demoLodReplayPoseCache = demoLodReplayPose(kind);
  demoLodReplayStepTo(0); /* frame 0 = 书签传送就位 */
}

let demoLodReplayPoseCache = {yaw: 0, pitch: 0};

function demoLodReplayStepTo(i) {
  const plan = demoLodReplayState.plan;
  const st = demoLodReplayStep(plan, i);
  demoLodReplayState.idx = i;
  ModeKit.spawn(st.x, demoLodReplayGroundY(st.x, st.z), st.z,
      {yaw: demoLodReplayPoseCache.yaw, pitch: demoLodReplayPoseCache.pitch});
  if (st.teleport) demoLodTeleportSettle(); /* 传送帧: WA-8 带内简化结算 */
  if (st.startLap) demoLodStartLap(); /* 自动「开始一趟」(§7.3) */
  if (st.stopLap) demoLodStopLap(); /* 自动「记完」(读数保留) */
}

function demoLodReplayAdvance(ms) {
  if (!demoLodReplayState.active || !(ms > 0)) return;
  const plan = demoLodReplayState.plan;
  demoLodReplayState.elapsed += ms;
  const target = Math.min(plan.totalFrames - 1,
      Math.floor(demoLodReplayState.elapsed / 1000 * plan.hz));
  while (demoLodReplayState.idx < target) {
    demoLodReplayStepTo(demoLodReplayState.idx + 1);
  }
  if (demoLodReplayState.idx >= plan.totalFrames - 1) {
    demoLodReplayState.active = false; /* 回放轮终了 */
  }
}

function demoLodMeterMount() {
  if (demoLodMeterEls) return;
  const chrome = document.getElementById('demoChrome');
  if (!chrome) return;
  let row = null;
  for (let i = 0; i < chrome.children.length; i++) {
    if (String(chrome.children[i].className || '').indexOf('demo-aux') >= 0) {
      row = chrome.children[i];
      break;
    }
  }
  if (!row) row = chrome;
  const root = document.createElement('div');
  root.id = 'demoLodMeter';
  /* 标签文本先设后挂(双域安全顺序): fake-dom 的 textContent 是普通存储
     属性(读取不拼子节点、赋值不清子节点), 真 DOM 读取恒拼子节点 —
     先赋值两个域的读取都含「本趟翻转/单批最大」; 真 DOM 赋值留下的裸
     文本节点在挂载完成后摘除(childNodes 是标准 Node 面, 假装具无此面
     走条件短路), 页面不出重复标签 */
  root.textContent = '本趟翻转 单批最大 ';
  root.style.display = 'flex';
  root.style.alignItems = 'center';
  root.style.gap = '8px';
  root.style.margin = '4px auto 0';
  root.style.width = 'fit-content';
  root.style.height = '38px';
  root.style.padding = '0 8px';
  root.style.background = 'rgb(0 0 0 / 32%)';
  root.style.border = '2px solid rgb(255 255 255 / 35%)';
  root.style.borderRadius = '12px';
  const label = (text) => {
    const s = document.createElement('span');
    s.textContent = text;
    s.style.color = '#fff';
    s.style.fontSize = '15px';
    return s;
  };
  root.appendChild(label('本趟翻转 '));
  const total = document.createElement('span');
  total.dataset.read = 'total';
  total.textContent = '0';
  total.style.color = '#fff';
  total.style.fontFamily = 'monospace';
  total.style.minWidth = '27px';
  total.style.textAlign = 'right';
  root.appendChild(total);
  root.appendChild(label('单批最大 '));
  const batch = document.createElement('span');
  batch.dataset.read = 'batch';
  batch.textContent = '0';
  batch.style.color = '#fff';
  batch.style.fontFamily = 'monospace';
  batch.style.minWidth = '27px';
  batch.style.textAlign = 'right';
  root.appendChild(batch);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '开始一趟';
  btn.style.minWidth = '72px';
  btn.style.height = '30px';
  btn.style.fontSize = '15px';
  btn.style.color = '#fff';
  btn.style.background = 'rgb(0 0 0 / 32%)';
  btn.style.border = '2px solid rgb(255 255 255 / 35%)';
  btn.style.borderRadius = '12px';
  btn.style.cursor = 'pointer';
  btn.onclick = () => demoLodStartLap();
  root.appendChild(btn);
  row.appendChild(root);
  /* 真 DOM 收尾: 摘掉 textContent 赋值留下的裸文本节点(nodeType 3),
     显示面只剩子件(标签/读数/按钮), 不出重复标签 */
  if (root.childNodes && root.childNodes.length &&
    root.childNodes[0].nodeType === 3) {
    root.removeChild(root.childNodes[0]);
  }
  demoLodMeterEls = {root: root, total: total, batch: batch};
}

function demoLodMeterRender() {
  if (!demoLodMeterEls) return;
  demoLodMeterEls.total.textContent = String(demoLodProbe.total);
  demoLodMeterEls.batch.textContent = String(demoLodProbe.maxBatch);
  /* 数字超过翻转预算转琥珀色(提示不报警 — W1-2 §6.3/L-U4) */
  demoLodMeterEls.batch.style.color =
    demoLodProbe.maxBatch > DEMO_LOD_CONST.flipBudget ? '#ffe27a' : '#fff';
}

/* ---------- 建场排空(enter 尾; 先例 demoSizeDrained) ---------- */

function demoLodDrained() {
  return new Promise((res) => {
    const tick = () => {
      while (fillQueue.length || remeshQueue.length) pumpRemesh(1e9);
      if (inFlight.size === 0 && !fillQueue.length && !remeshQueue.length) res();
      else requestAnimationFrame(tick);
    };
    tick();
  });
}

/* ---------- 书签落位(L0–L7; 世界 = 内容 + o, o 现算) ---------- */

function demoLodBmLanding(b) {
  if (typeof advContentOffset !== 'function') return null;
  const o = advContentOffset(WORLD_W, WORLD_D);
  const wx = b.at.x + o.x;
  const wz = b.at.z + o.z;
  const y = (typeof advHeightAt === 'function') ?
    ADV_GROUND + advHeightAt(Math.floor(wx), Math.floor(wz)) + 1 : ADV_GROUND + 1;
  return {x: wx, y: y, z: wz};
}

/* 自由相机还原(俯瞰两站的出态; CAM_TANK 写回基线快照 — demoObserveExit 先例) */
function demoLodCamRestore() {
  if (typeof CameraRig !== 'undefined' && CameraRig) CameraRig.mount(null);
  if (demoLodBaseTank) {
    Object.assign(CAM_TANK, demoLodBaseTank);
    demoLodBaseTank = null;
  }
}

function demoLodGotoBm(b) {
  const s = demoLodBmLanding(b);
  if (!s) return;
  if (b.cam && typeof CameraRig !== 'undefined' && CameraRig) {
    /* 俯瞰两站(L3/L4): 自由相机 = 站位上方 48 格(W1-2 §7.2) */
    if (!demoLodBaseTank) {
      demoLodBaseTank = {dist: CAM_TANK.dist, lift: CAM_TANK.lift, eye: CAM_TANK.eye};
    }
    CameraRig.mount(() => ({x: s.x, y: s.y + DEMO_LOD_CAM_HEIGHT, z: s.z}));
    CAM_TANK.dist = 0.01;
    CAM_TANK.lift = 0;
  } else {
    demoLodCamRestore();
  }
  ModeKit.spawn(s.x, s.y, s.z, {yaw: b.yaw, pitch: b.pitch});
  demoLodTeleportSettle();
}

/* 传送结算(WA-8): 带内一律按简化 — 直接按目标形态重铺账面, 不经预算、
   不计翻转(§5.2 一趟表「书签传送不计」); 关态/未开态零动作 */
function demoLodTeleportSettle() {
  if (!demoLodEnabledFlag || demoLodTier !== 'on') return;
  const p = demoLodPlayerPos();
  const t = demoLodThresholdsNow();
  for (let cx = 0; cx < NCX; cx++) {
    for (let cz = 0; cz < NCZ; cz++) {
      const k = cx + ',' + cz;
      const wantFull = demoLodChunkDist(p.x, p.z, cx, cz) < t.tUp;
      if (wantFull && !chunkMeshes.has(k)) {
        demoLodSimpleDispose(k);
        demoLodQueued.delete(k);
        serveChunkKey(k);
        if (meshWorker) demoLodInflight.add(k);
      } else if (!wantFull && chunkMeshes.has(k)) {
        unloadChunk(k);
        demoLodSimpleBuild(k);
      }
    }
  }
  demoLodPendingUps.length = 0;
  demoLodPendingDowns.length = 0;
  demoLodQueued.clear();
  demoLodProbe.pending = 0;
  /* Worker 路径的直接结算上挂是异步的: 静默到在途清零再重置快照 */
  demoLodTeleportHush = demoLodInflight.size > 0;
  demoLodPrevSnap = demoLodSnapshot();
  demoLodMeterRender();
}

/* ---------- 小图占位(160²: 整槽占位态 — W1-2 §6.1 三态表第三态) ---------- */

const DEMO_LOD_SMALL_LABEL = '小图不启用';

function demoLodSmallRewrite() {
  const slotEl = demoSlotEls.lod;
  if (!slotEl) return;
  while (slotEl.children.length) slotEl.removeChild(slotEl.children[0]);
  slotEl.classList.add('demo-slot-off');
  slotEl.textContent = DEMO_LOD_SMALL_LABEL;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.disabled = true;
  btn.textContent = DEMO_LOD_SMALL_LABEL;
  btn.style.display = 'none'; /* 文案归槽, 按钮埋底(宿主占位同款) */
  slotEl.appendChild(btn);
}

function demoLodSmallMaintain() {
  demoLodSmallRewrite();
  demoLodCaption(demoLodSmallNote());
}

/* ---------- 子项对象 ---------- */

const DemoLodItem = {
  slot: 'lod',
  provider: {
    tiers: DEMO_LOD_TIERS.map((t) => ({id: t.id, label: t.label})),
    baseline: DEMO_LOD_CONST.baseline, /* 基线 = 关(表 CV-L) */
    protocol: 'instant', /* 即时型: 不重载, 分帧完成(W1-2 §6.2) */
    note(tierId) {
      return demoLodNote(tierId, {ringR: DEMO_LOD_CONST.ringR});
    },
    apply(tierId) {
      return demoLodApply(tierId);
    },
  },
  fixedTiers: {ratio: 'now'}, /* 比例观感停现状档(WA-1 同款声明面) */
  enter() {
    /* ① 探险机制入场(demo-size 同款三步) ② 边缘解锁 ③ 时刻冻结清晨 */
    if (typeof AdventureMode !== 'undefined' &&
        typeof AdventureMode.init === 'function') {
      AdventureMode.init();
    }
    if (typeof advSetEdgeBarriersHidden === 'function') {
      advSetEdgeBarriersHidden(true);
    }
    dayTime = 0;
    dayCycleOn = false;
    applyDaylight();
    demoLodParams = demoLodThresholdsNow();
    demoLodMeterMount();
    demoLodReplayMount(); /* R6: wtReplay=1 且大图才建(无参数零变化) */
    demoLodCaptionSync();
    /* ④ 排空返回 Promise(建场队列泵空) */
    return demoLodDrained();
  },
  tick: demoLodTick, /* 宿主 DemoMode.update 的子项每帧钩子消费 */
  bookmarks: DEMO_LOD_BOOKMARKS.map((b) => {
    if (!demoLodBmLanding(b)) return {id: b.id, label: b.label, disabled: true};
    return {id: b.id, label: b.label, apply: () => demoLodGotoBm(b)};
  }),
};

/* 小图空壳(160²): 不注册 provider — 档位条整槽占位、快捷键翻不动
   (plan unconnected); 借宿主子项登记面接进场时序改写占位文案 */
const DemoLodItemSmall = {
  slot: 'lod',
  provider: {},
  enter() {
    demoLodSmallMaintain();
  },
  tick() {
    demoLodSmallMaintain();
  },
};

/* ---------- 挂载闸(时机先例 demo ① ②): 宿主启动前执行到此处时
   mountItem 只登记, enter 由宿主 demoBoot 启动尾补跑; 启动后挂载的走
   mountItem 的立即 enter, 两种时序各恰一次。小图(160²)不注册 provider —
   空壳借宿主子项登记面(demoItems)接 boot 尾进场时序改写占位; 真机时序
   (demo-lod 晚于 boot 求值)在此直接补跑一次 enter。 ---------- */
if (typeof DEMO_LOD_TIERS !== 'undefined' && typeof DemoHost !== 'undefined') {
  demoLodEnabledFlag = demoLodEnabled(WT_SIZE, DEMO_LOD_CONST.enableSize);
  if (demoLodEnabledFlag) {
    DemoHost.mountItem(DemoLodItem);
  } else {
    demoItems.lod = DemoLodItemSmall;
    if (demoStarted && demoCurrentItem === 'lod') DemoLodItemSmall.enter();
  }
}
