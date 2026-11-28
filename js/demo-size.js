'use strict';
/* ============================================================
   DemoSizeItem — 应用层(demo ② 地图大小三档: 装配, 开发专属)
   一句话职责: 把三档地图装进宿主 — 重载型尺寸槽子项(档随 URL wtSize,
   世界按 config.js 的 WT_SIZE 装载期已建, 进场只接线不重建): provider
   协议面(§8.2 切换协议: reloadNote/captureState/restoreState)、走查态
   强制(①X41 三向全解锁 ②探险机制入场〔存档走 WT_DEV_SYNC 内存隔离〕
   ③时刻冻结清晨〔表 CV-S-9〔WA-5〕〕)、同位规则三情形的恢复落位、
   书签条八枚 Z0–Z7 的落位组装(§8.3 现算权威 + §8.4 占位态)。
   interface: DemoSizeItem{slot:'size', provider{tiers,baseline:'160',
     protocol:'reload',note,reloadNote,apply,captureState,restoreState},
     fixedTiers:{ratio:'now'}(WA-1 比例停现状档的声明面), enter(ctx),
     bookmarks({id,label,apply}|{id,label,disabled})} · 文件尾挂载闸
     DemoHost.mountItem(DemoSizeItem) · 内部: demoSizeDrained/
     demoSizeBmLanding/demoSizeCaption/demoSizeGotoBm/demoSizeInBand/
     demoSizeWaterAt/demoSizeLastBm
   依赖(均经全局名, 调用期解析): js/demo-size-registry.js 的
     DEMO_SIZE_TIERS/DEMO_SIZE_CONST/DEMO_SIZE_BOOKMARKS ·
     js/demo-size-core.js 的 demoSizeNote/demoSizeSameSpot/demoSizeCanLand/
     demoSizeMissNote · js/config.js 的 ADV_O(经由 adventure-core.js 的
     advContentOffset 装载期一次求值)/ADV_GROUND/B_WATER/PLAYER/WT_SIZE/
     WORLD_W · js/adventure-core.js 的 advHeightAt/advNewlandRim/
     advSetEdgeBarriersHidden/advSetEdgeUnlockCounts/ADV_EDGE_GEOM ·
     js/adventure-maps-core.js 的 advHomeArriveGate/advMapArriveAt(回家
     落点单一权威, 世界系现算含贴地 y 与面朝图内 yawIn — 禁抄表值疫苗) ·
     js/modes/adventure.js 的 AdventureMode(探险机制入场) · js/world.js 的
     dayTime/dayCycleOn/applyDaylight/fillQueue/remeshQueue/inFlight/
     pumpRemesh · js/mode-kit.js 的 ModeKit.spawn(落位, 不变量 I12) ·
     js/demo-host.js 的 DemoHost/demoRenderCaption · js/voxel.js 的
     getBlock/pos/yaw/pitch(只读)
    装载序: registry → core → 本文件(由 js/demo-host.js 的子项装载清单
     按 wtItem=size 注入, 三脚本保序)
   可测性声明: THREE/DOM 装配, 由 test/demo-size.test.js 经 test/helpers/
     demo-boot.js(vm 全链引导)覆盖; 不进 index.html 默认装载序
   ============================================================ */
/* 契约: 规格 W1-3 定稿整份(docs/design/world-tuning-map-expansion-sample-
   visual-spec.md)§8.2 切换协议与同位规则 / §8.3 书签 Z0–Z7 / §8.4 占位态。
   红线: 本文件零持久存储直写(demo 会话存档走 sync.js 的 WT_DEV_SYNC 内存
   隔离面)、零自愈跳转 — 160 是合法缺省档, wtSize=240 备选档照常挂载不跳
   不改写(票面 §4.7-8: WT_SIZE 装载期一次分配, 任何 location.replace 出现
   在挂载闸都算违规)。坐标系口径(重核令疫苗): registry 的 at/home 字段 =
   内容系(世界 = 内容 + ADV_O), 本文件落位/落点 = 世界系 — 世界系真值
   一律调真实算式现算(advHomeArriveGate/advMapArriveAt/advContentOffset),
   禁抄任何文档表格数值。顶层名一律 demo 前缀(不变量 I9, Z2 执法)。 */

/* ---------- 排空(world.js 建场队列; 先例 demoRatioDrained): rAF 拍泵;
   同步兜底路径(file:// / 装具桩)第一拍 while 预算 1e9 一次建完即 res ——
   Worker 回落同步的在途列每拍重泵(world.js onerror 已回队), 不只第一拍 ---------- */

function demoSizeDrained() {
  return new Promise((res) => {
    const tick = () => {
      while (fillQueue.length || remeshQueue.length) pumpRemesh(1e9);
      if (inFlight.size === 0 && !fillQueue.length && !remeshQueue.length) res();
      else requestAnimationFrame(tick);
    };
    tick();
  });
}

/* ---------- 站内账(spec §8.2 同位规则第一情形的判定前提): 点书签时记录,
   captureState 按「最后点的书签且 pos 距其落点 ≤ 2 格」判站内 —— 不能纯
   距离判定: 出生点恰是 Z0 落点, 没点过书签的会话在出生点也须判自由走动
   (B2 口径: 未点书签 = 无 bm 键)。重载会话天然重置(顶层 let)。 ---------- */

let demoSizeLastBm = ''; /* 最后点的书签 id(空串 = 未点过); 装配侧唯一写面 */

/* ---------- 第 2 行写口(装配侧私有; 恢复提示与档位文案都经它落字) ---------- */

function demoSizeCaption(text) {
  const cap = document.getElementById('demoCaption');
  if (cap) cap.textContent = text;
}

/* ---------- 书签落点(世界系现算; 装载期组装书签条与恢复落位共用):
   Z0–Z3 = registry 内容系 at + ADV_O, y = 地面顶 + 1(与 ADV_SPAWN.y =
   ADV_GROUND + 1 同式, spec §8.3; advHeightAt typeof 守卫兜基准 + 1);
   Z3 分档表按档取专用站位, 160² 无专用站位 → null;
   Z2/Z3 看分带(spec §8.3): 该档无新区(内容偏移 o = 0 = 无外扩)→ 无
   落点 → 组装侧组装成占位态(§8.4 本项专属);
   Z4–Z7 = advHomeArriveGate/advMapArriveAt 真实算式现算(单一权威, 含
   贴地 y 与面朝图内 yawIn — 探针锚 480² Z4 = (220.5, 27, 26) yaw 0,
   Z7 = (474.5, 25, 235) yaw 3π/2; 缺引擎域回 null) ---------- */

function demoSizeBmLanding(b) {
  if (b.gate) {
    if (typeof advHomeArriveGate !== 'function' ||
        typeof advMapArriveAt !== 'function') {
      return null;
    }
    const p = advMapArriveAt(advHomeArriveGate(b.gate));
    return {x: p.x, y: p.y, z: p.z, yaw: p.yaw};
  }
  if ((b.id === 'Z2' || b.id === 'Z3') && ADV_O.x <= 0) return null;
  const at = (b.at && typeof b.at.x === 'number') ? b.at :
    (b.at ? b.at[String(WT_SIZE)] : null);
  if (!at) return null;
  const wx = at.x + ADV_O.x; /* 内容系 → 世界系(唯一换算口: + ADV_O) */
  const wz = at.z + ADV_O.z;
  const y = (typeof advHeightAt === 'function') ?
    ADV_GROUND + advHeightAt(Math.floor(wx), Math.floor(wz)) + 1 :
    ADV_GROUND + 1;
  return {x: wx, y, z: wz, yaw: b.yaw};
}

/* ---------- 落不到判据的引擎真值喂料(demoSizeCanLand 的 ctx 三布尔;
   typeof 守卫缺引擎域判合法 — 纯函数装载面不喂假拦截) ----------
   inBand = ADV_EDGE_GEOM 带矩形判定(advNewlandRim 同式: 命中四带矩形任
   一即带内); water = 地面层水格(湖面写 ADV_GROUND 层, B_WATER 引 config
   方块注册表常量)。 */
function demoSizeInBand(x, z) {
  if (typeof ADV_EDGE_GEOM === 'undefined') return false;
  const g = ADV_EDGE_GEOM;
  return z <= g.north.rect.z2 || z >= g.south.rect.z1 ||
    x <= g.west.rect.x2 || x >= g.east.rect.x1;
}

function demoSizeWaterAt(x, z) {
  if (typeof getBlock !== 'function' || typeof B_WATER === 'undefined') {
    return false;
  }
  return getBlock(Math.floor(x), ADV_GROUND, Math.floor(z)) === B_WATER;
}

/* ---------- 书签落位(点按面 apply; 也是恢复落位的落位机制):
   ModeKit.spawn 落位(不直写六绑定, 不变量 I12; 俯仰 0° = §8.3 平视) +
   记录站内账 + 第 2 行恢复档位文案(§8.2「下一次操作后恢复」— 点书签
   即本次操作, 残留提示被档位文案覆盖) ---------- */

function demoSizeGotoBm(b) {
  const spot = demoSizeBmLanding(b);
  if (!spot) return; /* 占位书签无落点, 双重防御 */
  ModeKit.spawn(spot.x, spot.y, spot.z, {yaw: spot.yaw, pitch: 0});
  demoSizeLastBm = b.id;
  demoRenderCaption('size');
}

/* ---------- 子项对象(§9.1 顶层名冻结) ---------- */

const DemoSizeItem = {
  slot: 'size',
  provider: {
    tiers: DEMO_SIZE_TIERS.map((t) => ({id: t.id, label: t.label})),
    baseline: '160', /* 现状档 = 合法缺省(G10: URL 无值停基线, 无自愈) */
    protocol: 'reload', /* 重载型(§8.2): 世界随档重建, URL 是唯一载体 */
    note(tierId) {
      return demoSizeNote(tierId, PLAYER.speed); /* 步速现值折算(§8.1) */
    },
    /* 展示态自报当前档(demo-host-core current 的预留口 L81): URL wtSize
       白名单三档内现值, 缺席/备选档(240)回基线 — 「240 处理只落在展示态,
       不落在改写面」(A3 口径); 判档语义与渲染回落(G10: URL 无值停基线)
       同一出处, F/A1b/A2 的缺省句与高亮都消费它。 */
    readTier() {
      const v = DemoUrl.get(location.search, 'wtSize');
      return DEMO_SIZE_TIERS.some((t) => t.id === v) ? v : '160';
    },
    reloadNote: DEMO_SIZE_CONST.reloadNote, /* 点分段第 2 行立刻换(§8.2;
       宿主 demoRunReload 消费 — 字符串才写, demo ① 无此字段零影响) */
    /* reload 型宿主不调 apply; demo-host-core 的 validate 必填函数 —
       防御空函数兜住直调面 */
    apply() {},
    /* 令牌面(spec §10.5 宿主线: 令牌带内容坐标)。站内判定 = 最后点的
       书签且 pos 距其落点 ≤ 2 格(spec §8.2【实现自由度】); 令牌 home =
       pos − o = 内容坐标(o = ADV_O 装载期常量)。 */
    captureState() {
      const o = ADV_O.x;
      const token = {
        v: 1,
        home: [pos.x - o, pos.y, pos.z - o],
        yaw: yaw, pitch: pitch,
      };
      if (demoSizeLastBm) {
        const bm = DEMO_SIZE_BOOKMARKS.filter((b) => b.id === demoSizeLastBm)[0];
        const spot = bm ? demoSizeBmLanding(bm) : null;
        if (spot && Math.hypot(pos.x - spot.x, pos.z - spot.z) <= 2) {
          token.bm = bm.id;
        }
      }
      return JSON.stringify(token);
    },
    /* 恢复面(§8.2 同位规则三情形): bm 分支 = 同一书签在该档的落点(朝向
       = 书签朝向; 无落点 → 回 Z0 + 提示逐字); 自由分支 = 内容坐标同位 +
       落不到判据(喂引擎真值; 落不到 → 回 Z0 + 「落不到」文案)。坏令牌
       不落(缺省已在出生点)。 */
    restoreState(token) {
      let snap = null;
      try {
        snap = JSON.parse(token);
      } catch (e) {
        snap = null;
      }
      const ok = !!snap && snap.v === 1 && Array.isArray(snap.home) &&
        snap.home.length === 3 &&
        snap.home.every((n) => typeof n === 'number' && isFinite(n));
      if (!ok) return;
      if (typeof snap.bm === 'string') {
        const bm = DEMO_SIZE_BOOKMARKS.filter((b) => b.id === snap.bm)[0];
        if (!bm) return;
        if (!demoSizeBmLanding(bm)) {
          /* 该档无落点(Z2/Z3 在 160²): 回 Z0 + 提示逐字(§8.2 同位表) */
          demoSizeGotoBm(DEMO_SIZE_BOOKMARKS[0]);
          demoSizeCaption(demoSizeMissNote(bm.label));
          return;
        }
        demoSizeGotoBm(bm);
        return;
      }
      /* 自由分支: 令牌 home 已是内容坐标(captureState 摊平口径, oFrom = 0),
         同位 = 内容 + 当前档 o(demoSizeSameSpot 语义复用, Δo = ADV_O.x) */
      const w = demoSizeSameSpot(snap.home, 0, ADV_O.x);
      const ctx = {
        S: WORLD_W, /* 新档世界界(config: WORLD_W = WT_SIZE 同源) */
        inBand: demoSizeInBand(w[0], w[2]),
        inRim: (typeof advNewlandRim === 'function') ?
          advNewlandRim(Math.floor(w[0]), Math.floor(w[2])) > 0 : false,
        water: demoSizeWaterAt(w[0], w[2]),
      };
      if (!demoSizeCanLand({x: w[0], z: w[2]}, ctx)) {
        /* 落不到(§8.2 第三情形): 回 Z0 + 「落不到」文案逐字 */
        demoSizeGotoBm(DEMO_SIZE_BOOKMARKS[0]);
        demoSizeCaption(DEMO_SIZE_CONST.missPrompt);
        return;
      }
      ModeKit.spawn(w[0], w[1], w[2], {yaw: snap.yaw, pitch: snap.pitch});
      demoSizeLastBm = ''; /* 恢复的是自由站位: 站内账清(站内前提 = 刚点了) */
    },
  },
  fixedTiers: {ratio: 'now'}, /* WA-1: 比例观感停现状档的声明面(ratio 未
     接入时 nextParams 跳过归一, URL 零 wtRatio — 表 CV-S-2/WA-1) */
  enter() {
    /* 重载型的档随 URL(wtSize 装载期已建世界), ctx.tier 不消费 */
    /* ① 探险机制入场(建场/门/传送触发/怪物; 存档走 WT_DEV_SYNC 内存
       隔离面 — demo 会话零真实存档读写)。先于 ②: init 进场按 URL
       edgeUnlocked 参数写屏障隐藏写面, 宿主走查态强制须在其后覆盖 */
    if (typeof AdventureMode !== 'undefined' &&
        typeof AdventureMode.init === 'function') {
      AdventureMode.init();
    }
    /* ② X41 三向全解锁(走查态, 宿主强制 — 后于 init 覆盖同写面) */
    if (typeof advSetEdgeBarriersHidden === 'function') {
      advSetEdgeBarriersHidden(true);
    }
    /* ③ 时刻冻结清晨(表 CV-S-9〔WA-5〕): init 置 dayCycleOn = true,
       翻回 — dayTime = 0 冻结在清晨(与 demo ① 的直写先例同款) */
    dayTime = 0;
    dayCycleOn = false;
    applyDaylight();
    /* ④ 排空返回 Promise(建场队列泵空; 宿主 restore 调度等它) */
    return demoSizeDrained();
  },
  /* 书签条组装(装载期按 WT_SIZE 一次): 落点现算(demoSizeBmLanding);
     无落点(Z2/Z3 在 160²)→ 占位态「本档无新区」(§8.4 本项专属, 宿主
     demoRenderBookmarks 按 disabled 渲染); 其余 {id, label, apply}。 */
  bookmarks: DEMO_SIZE_BOOKMARKS.map((b) => {
    if (!demoSizeBmLanding(b)) {
      return {id: b.id, label: DEMO_SIZE_CONST.placeholder, disabled: true};
    }
    return {id: b.id, label: b.label, apply: () => demoSizeGotoBm(b)};
  }),
};

/* ---------- 挂载闸(时机先例 demo ①): 宿主启动前执行到此处时 mountItem
   只登记, enter 由宿主 demoBoot 启动尾补跑; 启动后挂载的走 mountItem 的
   立即 enter, 两种时序各恰一次。registry 缺席(纯函数装载面)不挂。
   **无自愈跳转、无 WT_SIZE 运行期改写**(票面 §4.7-8 装载期一次分配口径):
   无 wtSize 参数 = 160² 合法缺省档照常进 demo; wtSize=240 备选档会话同
   挂载不跳不改写(A2/A3 平面闸钉测, 经理点名红线)。 ---------- */
if (typeof DEMO_SIZE_TIERS !== 'undefined') {
  DemoHost.mountItem(DemoSizeItem);
}
