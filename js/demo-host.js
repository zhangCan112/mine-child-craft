'use strict';
/* ============================================================
   DemoHost — 应用层(原型 demo 宿主的 THREE/DOM 装配, 开发专属)
   一句话职责: 接管启动(经 main.js 的 bootOverride)并装配 demo 家族的
   通用 chrome — 档位条三槽、「未接入」占位、第 2 行一句话、状态行、
   机位书签条(G3: 渲染当前子项的 item.bookmarks, 点按就位归子项);
   执行纯核心(DemoTiers.plan)的切换决策: 即时型原地换(异步切换期间冻结
   触屏仿真 — 蓝本 §3.5: 发起即经 demoSetTouchPlaying 关 main.js loop 的
   locked || touchPlaying 仿真门, 成功解冻/失败复原都恢复切换前实读值;
   超过 DEMO_SWITCH_LABEL_MS 才出「切换中…」; 异步发起放一次指针锁不弹
   面板; 同步 apply 不冻不锁; 失败回滚), 重载型带档与站位重载(URL 是
   唯一载体; wtPose 越界整条
   不恢复; 重载会话进场 enter 完成后调 provider.restoreState(wtState
   令牌)恢复子项私有状态 — 蓝本 §3.5 时序第 4 步末环), 跨子项一律
   重载(WA-D3); 提供「把一个子项挂进来」与
   「单挂档位提供方」两个接法。判定规则全在 js/demo-host-core.js,
   本文件只执行不决策。子项装载清单(W2a-05)另在文件尾: wtItem=ratio 注入
   ratio 一组五脚本(§9.1 依赖序, 末项 onload 触发 init)、wtItem=size 注入
   size 一组三脚本(T-W2b, 同款形态)。
   interface: DemoHost{mountItem(item), registerProvider(slotId, provider,
     fixedTiers?), requestTier(slotId, tierId), exit(), setRound(round),
     setPerfHud(on)} · DemoMode(mkMode
     门面, id='demo', chrome.score='none', touch=[]) · demoBoot(启动接管,
     赋给 main.js 的 bootOverride) · DEMO_SWITCH_LABEL_MS(「切换中…」阈值,
     1000, U9 §7.4) · 两轮制(裁定 ⑤): setRound 按轮次置 main.js 的
     dprAdaptFrozen(判读=锁定/量测=自适应)并在状态行显示锁定值 ·
     PerfKit 登记态接显示面(setPerfHud 置 demoPerfHud 并即时刷新面板钮
     文案; demoBuildPanel 钮初值从登记态读, §5.4) ·
     量测读数条(perf 轮常显: 建场/切档计时 performance.now 墙钟差 + 内存
     代理句, demoRenderMeter) · CSV 模板导出(demoExportCsv: 走查/PERF/拍板
     三段, Blob + createObjectURL + 临时 a[download], 零存储) · 内部:
     demoRenderTiers/demoRenderCaption/demoRenderBookmarks/demoSetStatus/
     demoBuildChrome/demoBuildPanel/demoSetPanel/demoStepTier/
     demoSetTouchPlaying/demoRunInstant/demoRunReload/demoDprText/
     demoRenderMeter/demoExportCsv/demoEnterItem(子项进场执行, 两时序共用)
   依赖(均经全局名, 调用期解析; 本文件由 main.js 装载器按清单末项注入,
     执行时 js/demo-host-core.js 与 js/demo-record-registry.js 已先求值,
     main.js 已就绪): js/demo-host-core.js 的 DEMO_SLOTS/DemoTiers/DemoUrl ·
     js/demo-record-registry.js 的 DEMO_RECORD_COLUMNS/DEMO_PERF_COLUMNS/
     DEMO_DECISION_COLUMNS/demoToCsv(模板导出) · js/config.js 的
     WT_DEV_SYNC(响亮失败核) · js/main.js 的 bootOverride/overlay/init/
     renderer(getPixelRatio 读 DPR)/dprAdaptFrozen(唯一写面, 跨文件 let) ·
     js/mode-kit.js 的 mkMode/ModeKit.spawn(重载站位恢复) · js/world.js 的
     loadScene · js/audio.js 的 AudioMixer · js/input.js 的
     touchPlaying(写面收在 demoSetTouchPlaying 单一 setter, 不变量 I11;
      异步切换的冻结与恢复也一律经 setter, 不直写)
   可测性声明: THREE/DOM 装配, 由 test/demo-host.test.js 经 test/helpers/
     demo-boot.js(vm 全链引导)覆盖; 不进 index.html 默认装载序
   ============================================================ */
/* 契约: 蓝本 .scratch/world-tuning-eng/arch-tw2-demo-host.md §2/§3(名字与
   签名冻结); 槽名与占位文案逐字对 U9 定稿 §7.5 G1。红线: 本文件不写任何
   持久存储、零存档网络面 — 隔离判据面只在 js/sync.js 的 WT_DEV_SYNC。
   顶层名一律 demo 前缀(经典脚本共享词法环境, 前缀即命名空间 — 不变量 I9,
   由 test/demo-entry.test.js 的 Z2 执法)。 */

/* ---------- 宿主会话状态(顶层 let — 本文件是唯一写面; 经典脚本惯例) ---------- */

const demoTiersRegistry = DemoTiers.mk(); /* 登记簿单例(纯核心的运行期形态) */
const demoItems = Object.create(null); /* slotId → item(mountItem 登记) */
const demoSlotEls = Object.create(null); /* slotId → 槽 DOM(建 chrome 时存引用) */
const demoInstantTier = Object.create(null); /* slotId → 会话内即时型切换后的当前档 —
  即时型不重载不改 URL, 当前档的会话内覆盖(重载会话天然重置); 判档统一走
  demoEffectiveParams(URL 参数叠覆盖), 与 plan 的 state.params 同源 */
let demoStarted = false; /* demoBoot 已跑(mountItem 时序无关性的第二形态判据) */
let demoBusy = false; /* 切换进行中(不变量 I7; 与 I11 的触屏面在 W2-03 汇) */
let demoCurrentItem = ''; /* 当前主变量(wtItem 缺省 = 空壳, WA-D4) */
let demoBookmarkRow = null; /* 第 3 行书签条 DOM(demoBuildChrome 建时存引用 —
   行只有类名没有 id, getElementById 够不着; 装具 querySelector 是空面) */
let demoRound = 'judge'; /* 轮次(demoBoot 按 wtRound 置, 缺省判读 — 裁定 ⑤;
   经 DemoHost.setRound 单一写口) */
let demoPerfHud = false; /* PerfKit 常驻会话登记(perf-kit.js 装载期自己读
   perf=1, 宿主不改它 — 蓝本 §5.4 两开关独立; setPerfHud 置位并即时刷新
   面板钮文案 — 登记态供显示面用) */
let demoMeterEl = null; /* 量测读数条 DOM(demoBuildChrome 建时存引用) */
let demoPerfBtnEl = null; /* 面板 PerfKit 开关钮 DOM(demoBuildPanel 建时存
   引用; setPerfHud 运行期即时刷新钮文案 — 登记态接显示面, 蓝本 §5.4) */
let demoBuildS = 0; /* 建场时长(秒): 进场 enter 发起到完成(墙钟差, 含
   Promise 等待; 渐进铺满尾巴不计 — 蓝本 §5.5 计时口径) */
let demoSwitchS = 0; /* 最近一次切档时长(秒): requestTier 发起到解冻 */

/* 「切换中…」的出现阈值(U9 §7.4: 切换耗时超过 1 秒才出; 真机时机归
   W2-06 人腿, vm 定时器是记录型桩不触发) */
const DEMO_SWITCH_LABEL_MS = 1000;

/* 判档与归一的统一参数面: 入口参数叠上会话内即时型覆盖 */
function demoEffectiveParams() {
  const p = DemoUrl.parse(location.search);
  for (const slot of DEMO_SLOTS) {
    if (slot.id in demoInstantTier) p[slot.param] = demoInstantTier[slot.id];
  }
  return p;
}

/* ---------- 渲染 ---------- */

function demoSetStatus(text) {
  const el = document.getElementById('demoStatus');
  if (el) el.textContent = text;
}

/* DPR 读数文本(renderer.getPixelRatio; vm 桩弱数值 → '-' 防御, 真机归 W2-06) */
function demoDprText() {
  const v = renderer.getPixelRatio();
  return (typeof v === 'number' && isFinite(v)) ? v.toFixed(2) : '-';
}

/* 量测读数条(W2-05, 蓝本 §5.5): 量测轮常显, 格式
   「建场 X.XX s · 切档 X.XX s · DPR x.xx」+ 内存代理句逐字(U9 §7.8);
   PerfKit 已有读数不重复显示。判读轮不显示(空文本 + display none —
   读数条节点在 judge 轮不可见)。perf-kit HUD 在左下角, 本条在 chrome 内 */
function demoRenderMeter() {
  if (!demoMeterEl) return;
  if (demoRound !== 'perf') {
    demoMeterEl.style.display = 'none';
    demoMeterEl.textContent = '';
    return;
  }
  demoMeterEl.style.display = 'block';
  demoMeterEl.textContent = '建场 ' + demoBuildS.toFixed(2) + ' s · 切档 ' +
      demoSwitchS.toFixed(2) + ' s · DPR ' + demoDprText() +
      ' · 内存以 kills / ctxLost 为代理,终判是全程未被系统杀进程';
}

function demoRenderCaption(slotId) {
  const cap = document.getElementById('demoCaption');
  if (!cap) return;
  const target = slotId || demoCurrentItem;
  const p = target ? demoTiersRegistry.get(target) : null;
  if (!p) {
    cap.textContent = '';
    return;
  }
  const cur = demoTiersRegistry.current(target, demoEffectiveParams());
  cap.textContent = (cur && typeof p.note === 'function') ? String(p.note(cur)) : '';
}

function demoRenderTiers() {
  const params = demoEffectiveParams();
  for (const slot of DEMO_SLOTS) {
    const slotEl = demoSlotEls[slot.id];
    if (!slotEl) continue;
    while (slotEl.children.length) slotEl.removeChild(slotEl.children[0]); /* 清空重建, 不用 innerHTML */
    slotEl.textContent = ''; /* 槽文案复位(真 DOM: 连占位文本节点一起清掉) */
    const p = demoTiersRegistry.get(slot.id);
    if (!p) {
      /* 「未接入」占位: 整槽虚线框灰字不可点, 不参与 [ ] 快捷键(蓝本 §3.4
         「整槽显示文案」— 文案落在槽自身, 占位按钮 disabled 埋底供契约面,
         槽 textContent 在真 DOM 与测试装具下都读得到「未接入」) */
      slotEl.classList.add('demo-slot-off');
      slotEl.textContent = '未接入';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = true;
      btn.textContent = '未接入';
      btn.style.display = 'none'; /* 文案归槽, 按钮埋底(真 DOM 免重复文案) */
      slotEl.appendChild(btn);
      continue;
    }
    slotEl.classList.remove('demo-slot-off');
    /* 当前档: URL 参数(叠会话内即时覆盖); URL 无值时回落基线档(G10:
       非主变量槽停基线; 首次注册同样停在基线) */
    const cur = demoTiersRegistry.current(slot.id, params) || p.baseline;
    for (const t of demoTiersRegistry.tiers(slot.id)) {
      const seg = document.createElement('button');
      seg.type = 'button';
      seg.dataset.tier = t.id;
      seg.textContent = t.label;
      if (t.id === cur) seg.classList.add('demo-seg-cur');
      seg.onclick = () => DemoHost.requestTier(slot.id, t.id);
      slotEl.appendChild(seg);
    }
  }
}

/* ---------- 机位书签条(G3, 蓝本 §5.1): 渲染当前子项的 item.bookmarks —
   每书签一枚 button.demo-bm[data-bm], 文案 = label, 序 = bookmarks 序;
   点书签 = apply() 就位(机制归子项) + 当前站高亮迁移(.demo-bm-cur),
   初始(未点过)无高亮; 子项切换经 mountItem 重建书签面 ---------- */

function demoRenderBookmarks() {
  if (!demoBookmarkRow) return;
  /* 清空重建, 不用 innerHTML(蓝本 §11.3 DOM 纪律) */
  while (demoBookmarkRow.children.length) {
    demoBookmarkRow.removeChild(demoBookmarkRow.children[0]);
  }
  const item = demoItems[demoCurrentItem];
  if (!item || !Array.isArray(item.bookmarks)) return;
  for (const bm of item.bookmarks) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'demo-bm';
    btn.dataset.bm = bm.id;
    btn.textContent = bm.label;
    if (bm.disabled === true) {
      /* 占位态(T-W2b spec §8.4「视觉同未接入」): 虚线框灰字不可点, 不挂
         onclick(点了没反应 — disabled 书签是子项清单声明的, demo ① 书签
         无此键走 else 分支, 行为零变化) */
      btn.disabled = true;
      btn.classList.add('demo-bm-off');
    } else {
      btn.onclick = () => {
        if (typeof bm.apply === 'function') bm.apply(); /* 就位机制归子项(G3) */
        for (const el of demoBookmarkRow.children) {
          el.classList.remove('demo-bm-cur');
        }
        btn.classList.add('demo-bm-cur'); /* 当前站高亮迁移 */
      };
    }
    demoBookmarkRow.appendChild(btn);
  }
}

function demoBuildChrome() {
  const root = document.createElement('div');
  root.id = 'demoChrome';
  const rowTiers = document.createElement('div');
  rowTiers.className = 'demo-row demo-tiers';
  for (const slot of DEMO_SLOTS) {
    const slotEl = document.createElement('div');
    slotEl.className = 'demo-slot';
    slotEl.dataset.slot = slot.id;
    rowTiers.appendChild(slotEl);
    demoSlotEls[slot.id] = slotEl;
  }
  const caption = document.createElement('div');
  caption.id = 'demoCaption';
  /* 机位书签条行(W2-04 起: 内容 = 当前子项的 item.bookmarks, 由
     demoRenderBookmarks 渲染; 本函数只建行并存引用) */
  const bookmarks = document.createElement('div');
  bookmarks.className = 'demo-row demo-bookmarks';
  demoBookmarkRow = bookmarks;
  const status = document.createElement('div');
  status.id = 'demoStatus';
  /* 量测读数条(W2-05): 状态行之后的兄弟节点 — 判读轮 display none 不显示,
     量测轮由 demoRenderMeter 填充; 本函数只建节点并存引用 */
  const meter = document.createElement('div');
  meter.id = 'demoMeter';
  meter.style.display = 'none'; /* 判读轮(缺省)不显示 — 量测轮专属(蓝本 §5.5) */
  demoMeterEl = meter;
  /* 第 4 行挂载点: 缩略条归 T-W2a(裁定 ⑥), 宿主只留位不渲染不调度 */
  const aux = document.createElement('div');
  aux.className = 'demo-aux';
  root.appendChild(rowTiers);
  root.appendChild(caption);
  root.appendChild(bookmarks);
  root.appendChild(status);
  root.appendChild(meter);
  root.appendChild(aux);
  document.body.appendChild(root);
  demoRenderTiers();
}

/* ---------- 站位(重载型往返; 只读六绑定, 写面走 ModeKit.spawn — 不变量 I12) ---------- */

function demoCurrentPose() {
  return [pos.x, pos.y, pos.z, yaw, pitch].join(',');
}

function demoRestorePose(search) {
  const pose = DemoUrl.get(search, 'wtPose');
  if (!pose) return;
  const p = pose.split(',').map(Number);
  if (p.length !== 5 || p.some((n) => isNaN(n))) return;
  /* 越界整条不落(W2-04): 世界坐标界 x 0..WORLD_W / y 0..WORLD_H /
     z 0..WORLD_D(js/config.js 顶层 const, 经典脚本共享词法环境直读);
     任一出界连朝向也不恢复, 停子项默认位; 界内照常经 ModeKit.spawn
     恢复(不变量 I12: 零直写六绑定) */
  const outside = p[0] < 0 || p[0] > WORLD_W ||
      p[1] < 0 || p[1] > WORLD_H ||
      p[2] < 0 || p[2] > WORLD_D;
  if (outside) return;
  ModeKit.spawn(p[0], p[1], p[2], {yaw: p[3], pitch: p[4]});
}

/* ---------- 切换执行(plan 的三种结果, 蓝本 §3.5) ---------- */

function demoRunInstant(slotId, provider, decision) {
  demoBusy = true;
  demoSetStatus('');
  const t0 = performance.now(); /* 切档计时起点(requestTier 发起 ≈ apply 调用) */
  const from = decision.from;
  const prevTier = (slotId in demoInstantTier) ? demoInstantTier[slotId] : null;
  /* 触屏仿真冻结(蓝本 §3.5「异步切换期间冻结触屏仿真」, W2-05c): 只在
     异步分支发起时实读并置位; 同步 apply 单任务完成不冻, finish/fail 的
     恢复守卫也不触发 — 触屏会话同步切换全程可动, 桌面会话零波动 */
  let prevTouch = false; /* 切换前实读值(桌面会话本就 false, 恢复不能硬编码) */
  let touchFrozen = false; /* 本次切换是否冻住了仿真门(仅异步分支置位) */
  let switchTimer = null; /* 「切换中…」延时旗标(仅异步切换挂; 同步完成不出) */
  const clearSwitchTimer = () => {
    if (switchTimer !== null) {
      clearTimeout(switchTimer);
      switchTimer = null;
    }
  };
  const stopSwitchMeter = () => {
    /* 量测轮: 切档时长 = requestTier 发起到解冻(成功解冻/失败复原都算耗时;
       判读轮不计 — 读数条是量测轮专属, 蓝本 §5.5) */
    if (demoRound === 'perf') {
      demoSwitchS = (performance.now() - t0) / 1000;
      demoRenderMeter();
    }
  };
  const finish = () => {
    demoBusy = false;
    clearSwitchTimer();
    if (touchFrozen) demoSetTouchPlaying(prevTouch); /* 解冻: 恢复切换前可动态(I11 经 setter) */
    demoSetStatus(''); /* 「切换中…」撤下, 状态行回正常(U9 §7.4) */
    demoInstantTier[slotId] = decision.to; /* 会话内当前档覆盖(即时型不写 URL) */
    demoRenderTiers();
    demoRenderCaption(slotId);
    stopSwitchMeter();
  };
  const fail = () => {
    /* 不变量 I8: 状态行报「切换失败」、高亮回到切换前、尝试 apply(from)
       复原一次, 不重试 — 提供方的任何异常不使宿主失效 */
    demoBusy = false;
    clearSwitchTimer();
    if (touchFrozen) demoSetTouchPlaying(prevTouch); /* 失败复原后同样解冻 — 不能把人冻死在冻结态(I8 状态行照常报) */
    if (prevTier === null) delete demoInstantTier[slotId];
    else demoInstantTier[slotId] = prevTier; /* 覆盖回滚到切换前 */
    demoSetStatus('切换失败');
    try {
      provider.apply(from);
    } catch (e) {/* 复原也失败: 高亮与状态行已如实, 不再重试 */}
    demoRenderTiers();
    demoRenderCaption(slotId);
    stopSwitchMeter();
  };
  let r = null;
  try {
    r = provider.apply(decision.to);
  } catch (e) {
    fail();
    return;
  }
  if (r && typeof r.then === 'function') {
    /* 异步切换发起(蓝本 §2.6): 放一次指针锁, 切完停在光标态; 不弹面板
       (区别于 Esc 的 onMenu 路径), 解冻/复原不重复放锁; 同步 apply 单
       任务完成不放锁。U9 §7.4: 超过 DEMO_SWITCH_LABEL_MS 仍 busy 才出
       「切换中…」(挂一次, 完成/失败即撤)。
       触屏仿真冻结(蓝本 §3.5, 与放锁同拍): 实读切换前值后经单一 setter
       关仿真门 — main.js loop 的 locked || touchPlaying 不再推进, 等待
       期指针态不被触屏仿真推走; finish/fail 两路都恢复(I11 不直写) */
    prevTouch = touchPlaying;
    touchFrozen = true;
    demoSetTouchPlaying(false);
    document.exitPointerLock();
    switchTimer = setTimeout(() => demoSetStatus('切换中…'), DEMO_SWITCH_LABEL_MS);
    r.then(finish, fail);
  } else finish();
}

function demoRunReload(slotId, provider, decision) {
  /* 重载型: URL 是状态的唯一载体 — 目标档(wtSize/wtRatio/wtLod)、主变量
     (wtItem)、站位(wtPose)、子项令牌(wtState)全部进参数; 宿主零存储读写 */
  const next = decision.next;
  next.wtPose = demoCurrentPose();
  if (typeof provider.captureState === 'function') {
    const token = provider.captureState();
    if (token !== null && token !== undefined) next.wtState = token;
  }
  /* 可见过程(T-W2b spec §8.2): 点分段 → 第 2 行立刻换成子项给的「切换中」
     文案(旧画面留到重载); 字符串才写 — demo ① 的 provider 无 reloadNote
     字段(typeof 非 string), 行为零变化 */
  if (typeof provider.reloadNote === 'string') {
    const cap = document.getElementById('demoCaption');
    if (cap) cap.textContent = provider.reloadNote;
  }
  location.replace('index.html' + DemoUrl.serialize(next));
}

/* ---------- CSV 模板导出(蓝本 §5.5, 裁定 ⑧): 面板「导出记录表模板」生成
   一份三段 CSV(UTF-8 带 BOM, 表格软件直开) — 走查(DEMO_RECORD_COLUMNS +
   预填一行) → 量测 PERF(DEMO_PERF_COLUMNS + 预填建场时长) → 拍板
   (DEMO_DECISION_COLUMNS); 转义与 BOM 走 registry 的 demoToCsv/demoToCsvRow
   (纯函数权威); 下载 = Blob + URL.createObjectURL + 临时 a[download](挂
   #demoChrome 点一次, 浏览器接管下载); 零存储 — 不写任何持久存储 ---------- */

function demoExportCsv() {
  const now = new Date();
  const date = now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0');
  const slot = DEMO_SLOTS.find((s) => s.id === demoCurrentItem) || null;
  const itemName = slot ? slot.label : demoCurrentItem;
  const curTier = demoCurrentItem ?
      (demoTiersRegistry.current(demoCurrentItem, demoEffectiveParams()) || '') : '';
  const item = demoItems[demoCurrentItem];
  const cols = item && item.columns ? item.columns : null;
  /* 走查段列头: 专用读数两列换注记版「专用读数①(子项给的列头)」,
     没挂子项(或子项没给列头)括号留空; 其余 14 列与 registry 逐字一致 */
  const recCols = DEMO_RECORD_COLUMNS.slice();
  recCols[12] = '专用读数①(' + (cols && cols.read1 ? cols.read1 : '') + ')';
  recCols[13] = '专用读数②(' + (cols && cols.read2 ? cols.read2 : '') + ')';
  /* 预填: 日期/轮次/DPR/子项/档位由当前状态填, 机型·端与系统·浏览器留给人填 */
  const recRow = [date, '', '', demoRound, demoDprText(), itemName, curTier,
    '', '', '', '', '', '', '', '', ''];
  const perfRow = [date, '', '', demoDprText(), itemName, curTier,
    demoBuildS.toFixed(2), '', '', '', '', '', '', '', ''];
  const csv = demoToCsv([recCols, recRow, DEMO_PERF_COLUMNS.slice(), perfRow,
    DEMO_DECISION_COLUMNS.slice()]);
  const blob = new Blob([csv], {type: 'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'demo-记录表模板.csv';
  document.getElementById('demoChrome').appendChild(a); /* 临时 a 挂 chrome — 点击后保留, 下载由浏览器接管 */
  a.click();
}

/* ---------- 暂停面板(蓝本 §5.6: 底部居中, 占快捷栏位 — demo 无快捷栏;
   不落左下角 PerfKit HUD 区, 不寄生全屏遮罩 #overlay)。钮族与焦点序
   (DOM 序即焦点序): 继续 → 轮次(量测/判读双钮) → PerfKit → 导出 → 退出。
   轮次与 PerfKit 都是重载型(WA-D2): location.replace 且其余参数原样保留
   (DemoUrl.with 的 null = 删参), vm 不真跳所以面板仍开 ---------- */

function demoSetPanel(open) {
  const panel = document.getElementById('demoPanel');
  if (panel) panel.style.display = open ? 'flex' : 'none';
}

function demoBuildPanel() {
  const panel = document.createElement('div');
  panel.id = 'demoPanel';
  const title = document.createElement('div');
  title.className = 'demo-panel-title';
  const slot = DEMO_SLOTS.find((s) => s.id === demoCurrentItem) || null;
  title.textContent = '原型 demo' + (slot ? ' · ' + slot.label : '');
  const btnResume = document.createElement('button');
  btnResume.type = 'button';
  btnResume.textContent = '继续';
  btnResume.onclick = () => {
    demoSetPanel(false);
    requestLock(); /* 全局函数(input.js), 调用期解析 */
  };
  /* 轮次双钮(裁定 ⑤: 与 PerfKit 独立; 双钮让「量测/判读」字样同在场,
     点哪枚去哪轮 — 不做单钮双态, 避免点击语义含糊) */
  const btnRoundPerf = document.createElement('button');
  btnRoundPerf.type = 'button';
  btnRoundPerf.textContent = '量测轮(性能取数)';
  btnRoundPerf.onclick = () => {
    location.replace('index.html' + DemoUrl.with(location.search, {wtRound: 'perf'}));
  };
  const btnRoundJudge = document.createElement('button');
  btnRoundJudge.type = 'button';
  btnRoundJudge.textContent = '判读轮(观感拍板)';
  btnRoundJudge.onclick = () => {
    /* 判读是缺省轮: URL 去掉 wtRound(DemoUrl.with null = 删除该参数) */
    location.replace('index.html' + DemoUrl.with(location.search, {wtRound: null}));
  };
  /* 钮文案从 PerfKit 登记态读(demoBoot 已在建面板前登记 — 不重复解析
     URL); 存引用供 setPerfHud 运行期即时刷新(登记态接显示面, §5.4) */
  const perfOn = demoPerfHud;
  const btnPerfHud = document.createElement('button');
  btnPerfHud.type = 'button';
  btnPerfHud.textContent = perfOn ? 'PerfKit 常驻:开' : 'PerfKit 常驻:关';
  btnPerfHud.onclick = () => {
    location.replace('index.html' + DemoUrl.with(location.search, {perf: perfOn ? null : '1'}));
  };
  demoPerfBtnEl = btnPerfHud;
  const btnExport = document.createElement('button');
  btnExport.type = 'button';
  btnExport.textContent = '导出记录表模板';
  btnExport.onclick = () => demoExportCsv();
  const btnExit = document.createElement('button');
  btnExit.type = 'button';
  btnExit.textContent = '退出 demo';
  btnExit.onclick = () => DemoHost.exit();
  panel.appendChild(title);
  panel.appendChild(btnResume);
  panel.appendChild(btnRoundPerf);
  panel.appendChild(btnRoundJudge);
  panel.appendChild(btnPerfHud);
  panel.appendChild(btnExport);
  panel.appendChild(btnExit);
  panel.style.display = 'none'; /* 初始藏; 开 = flex(demoSetPanel 单一开关口) */
  document.body.appendChild(panel);
}

/* ---------- 触屏姿态(不变量 I11: 唯一 setter, 本文件内写点恰一处) ---------- */

function demoSetTouchPlaying(v) {
  touchPlaying = v; /* 唯一写点(input.js 顶层 let; 经典脚本跨文件写面) */
}

/* ---------- 快捷键 [ ](蓝本 §2.6: 作用于当前主变量槽的上一/下一档;
   无主变量、槽未接入、越界(已是首/末档)都不动 — 与档位条点按同走
   DemoHost.requestTier, 不碰数字键与 Tab) ---------- */

function demoStepTier(dir) {
  const slotId = demoCurrentItem;
  if (!slotId) return;
  const p = demoTiersRegistry.get(slotId);
  if (!p) return;
  const tiers = demoTiersRegistry.tiers(slotId);
  if (!tiers.length) return;
  const cur = demoTiersRegistry.current(slotId, demoEffectiveParams()) || p.baseline;
  const idx = tiers.findIndex((t) => t.id === cur);
  if (idx < 0) return;
  const nextIdx = Math.min(tiers.length - 1, Math.max(0, idx + dir));
  if (tiers[nextIdx].id === cur) return;
  DemoHost.requestTier(slotId, tiers[nextIdx].id);
}

/* ---------- 启动接管(蓝本 §2.5 时序; main.js 的 init() 经 bootOverride 调它) ---------- */

function demoBoot() {
  /* 响亮失败核: 挡不住装载期已发的存档网络面(SyncDB.init 在 js/sync.js
     装载期就跑), 不是防线 — 只让「判定行被人改坏」在第一屏可见;
     真正的防线是两会话逐字节钉测(test/demo-host-isolation.test.js)。 */
  if (WT_DEV_SYNC !== true) {
    /* 响亮失败: 判定面被改坏 — 报红可见 + 退回正常启动(不建 chrome、不进
       任何子项、不落无模式空页) */
    const blocked = document.createElement('div');
    blocked.id = 'demoBlocked';
    blocked.textContent = 'demo 判定面异常(WT_DEV_SYNC !== true), 已拒绝进入 demo';
    document.body.appendChild(blocked);
    switchMode('arena');
    showPage('main');
    return;
  }
  /* 样式表注入(只由本函数注入 — index.html 不引用, Z3/Z4 守门) */
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'css/demo-host.css';
  document.head.appendChild(link);
  /* chrome DOM 建在样式表之后; 暂停面板随 chrome 一起就位 */
  demoBuildChrome();
  /* PerfKit 登记在建面板前置(纯登记, 此刻 demoPerfBtnEl 尚为 null 无 DOM
     副作用): 面板钮初值从登记态读, 不再重复解析 URL — 蓝本 §5.4「宿主
     提供开关/登记供显示面用」的时序前提 */
  DemoHost.setPerfHud(DemoUrl.get(location.search, 'perf') === '1');
  demoBuildPanel();
  /* 访客式直落: 不进 MODES 映射与注册表(boot 冒烟键集等价断言不许加键) */
  MODES.cur = DemoMode;
  MODES.cur.init();
  AudioMixer.setMood('none');
  overlay.style.display = 'none'; /* #overlay 是全屏渐变遮罩, 藏回(体验馆同款) */
  if (IS_TOUCH) demoSetTouchPlaying(true); /* 触屏进场即真化(体验馆同款); 桌面分支不置 */
  demoCurrentItem = DemoUrl.get(location.search, 'wtItem');
  /* 两轮制(裁定 ⑤): 按 wtRound 置轮次 — 缺省判读(锁 DPR), 量测解锁自适应
     (状态行/读数条副作用依赖 chrome 已建; PerfKit 常驻是另一开关, 已在
     建面板前置登记) */
  DemoHost.setRound(DemoUrl.get(location.search, 'wtRound') || 'judge');
  demoRestorePose(location.search);
  /* 书签面重建(时序无关性: 子项在宿主启动前已 mountItem 登记的, 主变量
     此刻才定 — 启动后按 item.bookmarks 渲染; 启动后挂载的走 mountItem) */
  demoRenderBookmarks();
  demoStarted = true;
  /* 启动前已登记的当前子项在此补进场(W2a-05: 子项脚本在宿主 onload 之前
     mountItem 只登记 — enter 由本处补跑; 启动后挂载的走 mountItem 的
     立即 enter, 两种时序各恰一次) */
  const bootItem = demoItems[demoCurrentItem];
  if (bootItem) demoEnterItem(bootItem);
}

/* ---------- 子项进场执行(W2a-05 抽取: mountItem 已启动立即 enter 与
   demoBoot 启动尾补 enter 两个时序共用同一段; 行为与抽取前逐字一致) ----------
   判读轮不计时/量测轮建场计时(蓝本 §5.5); 带令牌且 provider 有
   restoreState 时, enter 决议(成功或失败)后调恰一次(蓝本 §3.5 时序
   第 4 步末环)。 */
function demoEnterItem(item) {
  const ctx = {tier: demoTiersRegistry.current(item.slot, DemoUrl.parse(location.search))};
  let r = null; /* enter 的返回值(判读轮也接住 — restore 调度要看它) */
  if (typeof item.enter === 'function') {
    if (demoRound !== 'perf') {
      r = item.enter(ctx); /* 判读轮不计时(建场读数是量测轮专属, 蓝本 §5.5) */
    } else {
      /* 建场计时: enter 发起到完成, performance.now 墙钟差含 Promise
         等待(渐进铺满尾巴不计 — 除非子项在 enter 里自己等排空) */
      const t0 = performance.now();
      r = item.enter(ctx);
      const stopBuildMeter = () => {
        demoBuildS = (performance.now() - t0) / 1000;
        demoRenderMeter();
      };
      if (r && typeof r.then === 'function') r.then(stopBuildMeter, stopBuildMeter);
      else stopBuildMeter();
    }
  }
  const restoreToken = DemoUrl.get(location.search, 'wtState');
  if (restoreToken && typeof item.provider.restoreState === 'function') {
    const doRestore = () => item.provider.restoreState(restoreToken);
    if (r && typeof r.then === 'function') r.then(doRestore, doRestore);
    else doRestore();
  }
  /* 进场缺省句(T-W2b spec §8.1「进 demo 缺省显示主变量槽的文案」):
     restore 在异步会话里后跑覆盖为提示, 同步会话就是档位文案; demo ① 的
     provider 无 note → 写入空串(caption 本就空), 零影响 */
  demoRenderCaption(item.slot);
}

/* ---------- 公开接口(蓝本 §3.9 冻结名) ---------- */

const DemoHost = {
  /* 把一个子项挂进来(§3.3): 登记 + 槽原位变分段; 时序无关性 — 宿主未
     启动时只登记, 已启动且 wtItem 正是它则立即 enter(两种顺序都成立) */
  mountItem(item) {
    demoTiersRegistry.register(item.slot, item.provider, item.fixedTiers);
    demoItems[item.slot] = item;
    demoRenderTiers();
    /* 书签面随子项重建(G3): 挂的就是当前主变量才重画 — 非当前子项的
       挂载不动书签条(重载会话里新主变量的 mountItem 自然接手) */
    if (item.slot === demoCurrentItem) demoRenderBookmarks();
    if (demoStarted && demoCurrentItem === item.slot) demoEnterItem(item);
  },
  /* 单挂档位提供方(§3.1: 只接槽不带场 — 测试内联提供方走这里) */
  registerProvider(slotId, provider, fixedTiers) {
    demoTiersRegistry.register(slotId, provider, fixedTiers);
    demoRenderTiers();
  },
  /* 发起一次切换: 档位条点按与 [ ] 快捷键都走这里(W2-03 接快捷键) */
  requestTier(slotId, tierId) {
    const params = demoEffectiveParams();
    /* 判档缺省回落基线(G10: URL 无值的接入槽停基线 — 与渲染同一语义,
       保证即时型 from/失败回滚的 from 都是真实档而不是空串)。跨子项的
       目标槽不回落(WA-D3): 回落会让「点另一子项的基线档」被 plan 的 same
       短路成 none, 而跨子项必须走重载(蓝本 §3.5 判型第二型条件; 目标槽
       参数在 nextParams 里按 tierId 覆写, 摘回落不影响重载 URL) */
    for (const slot of DEMO_SLOTS) {
      const p = demoTiersRegistry.get(slot.id);
      if (!p || params[slot.param]) continue;
      if (slot.id === slotId && slot.id !== demoCurrentItem) continue;
      params[slot.param] = p.baseline;
    }
    const decision = demoTiersRegistry.plan(slotId, tierId,
        {item: demoCurrentItem, busy: demoBusy, params});
    if (decision.kind === 'none') return decision;
    const provider = demoTiersRegistry.get(slotId);
    if (decision.kind === 'instant') demoRunInstant(slotId, provider, decision);
    else demoRunReload(slotId, provider, decision);
    return decision;
  },
  /* 退出 demo: 去掉全部 wt* 参数(含 wtSize), 其余保留(蓝本 §3.6) */
  exit() {
    location.replace(DemoUrl.exitHref(location.href));
  },
  /* 置轮次(两轮制, 裁定 ⑤; demoBoot 启动时按 wtRound 调): 判读(缺省)锁
     DPR(main.js 的 dprAdaptFrozen — 本文件唯一写点, 蓝本 §5.4)、状态行
     显示锁定值; 量测解锁自适应并显示读数条。未知值按缺省判读处理 */
  setRound(round) {
    demoRound = round === 'perf' ? 'perf' : 'judge';
    dprAdaptFrozen = demoRound !== 'perf'; /* 判读轮锁 DPR(唯一写点) */
    demoSetStatus(demoRound === 'perf' ? '' : 'DPR 锁定 ' + demoDprText());
    demoRenderMeter();
  },
  /* 登记 PerfKit 常驻会话状态(perf=1 由 js/perf-kit.js 装载期自读, 宿主
     不改它 — 蓝本 §5.4 两开关独立): 登记态接显示面 — 面板已建则即时刷新
     钮文案; 未建(boot 前置登记)则跳过, 建面板时从登记态取初值 */
  setPerfHud(on) {
    demoPerfHud = !!on;
    if (demoPerfBtnEl) {
      demoPerfBtnEl.textContent = 'PerfKit 常驻:' + (demoPerfHud ? '开' : '关');
    }
  },
};

/* ---------- 模式壳(访客: 直落 MODES.cur, 不进注册表与 MODES 映射) ---------- */

const DemoMode = mkMode({
  id: 'demo',
  chrome: {score: 'none'}, /* 顶部居中 #score 不显示(票面要求 11; 走 mkMode 的 chrome, 不写主线 css) */
  touch: [], /* 不是 null: null 会把整个触控件(#touchUI)藏掉(蓝本 §11.3) */
  init() {
    /* 空壳场: 清场后零建筑 — 子项挂载时各自 loadScene 建自己的场 */
    loadScene(function() {});
  },
  update() {
    /* 子项每帧钩子(T-W2c): 当前子项的 tick 推进(lod 的翻转预算分帧;
       无 tick 字段的子项零影响) */
    const cur = demoItems[demoCurrentItem];
    if (cur && typeof cur.tick === 'function') cur.tick();
    /* 恢复走动(锁内第一拍)面板收 — 单一收口(蓝本 §5.6); locked 是
       input.js 顶层 let, 经典脚本共享词法环境跨文件读 */
    if (locked) demoSetPanel(false);
  },
  onKey(code) {
    /* 快捷键 [ ]: 当前主变量槽上一/下一档(蓝本 §2.6; KeyB 由 mkMode
       默认 uiPause 接管, 数字键与 Tab 不碰 — U9 §7.7 键盘与焦点) */
    if (code === 'BracketLeft') demoStepTier(-1);
    else if (code === 'BracketRight') demoStepTier(+1);
  },
  onMenu() {
    /* 第一件事把 #overlay 藏回 — 它是全屏渐变遮罩, 面板不可寄生在它里面
       (蓝本 §5.6); 面板本体是独立的 #demoPanel(底部居中, z 18) */
    overlay.style.display = 'none';
    demoSetPanel(true);
  },
});

bootOverride = demoBoot; /* 唯一写 main.js 顶层缝的地方(依赖方向单向) */

/* ---------- 子项装载清单(W2a-05): 各主变量按 wtItem 注入本子项一组脚本
   (序 = 依赖序; config.js 的 WT_DEMO_SRC 零改动, 清单只此一处加组) ----------
   ratio 一组(arch-tw2a-demo-ratio.md §9.1 五脚本)/ size 一组(T-W2b 三
   脚本: registry → core → 装配); 末项 onload 触发 init(): 真实浏览器 init
   已随 WT_DEMO_SRC 末项(demo-host.js)的 onload 先跑, 此处双触发由
   initDone 守卫兜住; 测试装具 deliverOnload 只 fire 最后一条注入的
   onload — 收口必须挂在本清单末项上。 */
if (WT_DEMO_SRC && DemoUrl.get(location.search, 'wtItem') === 'ratio') {
  const demoRatioSrcs = ['js/demo-ratio-registry.js', 'js/demo-ratio-core.js',
    'js/demo-ratio-layout-core.js', 'js/demo-ratio-mesh-core.js', 'js/demo-ratio.js'];
  for (const src of demoRatioSrcs) {
    const s = document.createElement('script');
    s.src = src;
    s.async = false; /* 保序: 同批按插入序执行(依赖序) */
    if (src === demoRatioSrcs[demoRatioSrcs.length - 1]) s.onload = () => init();
    document.head.appendChild(s);
  }
}
if (WT_DEMO_SRC && DemoUrl.get(location.search, 'wtItem') === 'size') {
  const demoSizeSrcs = ['js/demo-size-registry.js', 'js/demo-size-core.js',
    'js/demo-size.js'];
  for (const src of demoSizeSrcs) {
    const s = document.createElement('script');
    s.src = src;
    s.async = false; /* 保序: 同批按插入序执行(依赖序) */
    if (src === demoSizeSrcs[demoSizeSrcs.length - 1]) s.onload = () => init();
    document.head.appendChild(s);
  }
}
if (WT_DEMO_SRC && DemoUrl.get(location.search, 'wtItem') === 'lod') {
  /* lod 一组(T-W2c 五脚本: registry → core → mesh-core → replay-core(R6
     实机回放驱动核心) → 装配), 同款形态 */
  const demoLodSrcs = ['js/demo-lod-registry.js', 'js/demo-lod-core.js',
    'js/demo-lod-mesh-core.js', 'js/demo-lod-replay-core.js', 'js/demo-lod.js'];
  for (const src of demoLodSrcs) {
    const s = document.createElement('script');
    s.src = src;
    s.async = false; /* 保序: 同批按插入序执行(依赖序) */
    if (src === demoLodSrcs[demoLodSrcs.length - 1]) s.onload = () => init();
    document.head.appendChild(s);
  }
}
