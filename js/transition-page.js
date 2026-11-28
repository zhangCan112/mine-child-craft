'use strict';
/* ============================================================
   过渡页 DOM 装配 (TransitionPage) — 应用层
   ------------------------------------------------------------
   把过渡页纯核心的动作落到元素: 两挂点一套 class(#transCard 35 层 / #portalVeil
   16 层沿用)的建/换装/拆 + 揭幕层 12×9 格片 + 元素惰性建、复用。装配层不存业务
   状态(全在核心实例), 顶层零副作用(Node 可安全加载)。九缝即全部入口。
   interface: 挂点甲(main.js): cardArm(dress) · cardWillBuild() · cardRelease() ·
     cardDone(blockMs) · tick(dt)(主循环逐帧推进卡挂点状态机); 挂点乙
     (modes/adventure.js): veilShow(gate) · veilArrived(blockMs) · veilStep(dtMs) ·
     veilClear()。veilStep 返回值透传核心 step('hold'/'tiles'/'reveal'/'done'/'idle');
     推进缝(tick/veilStep)内部兜底: 任何异常 → 收盖吞掉不外抛(呈现层 bug 最坏
     =没盖住, 不是卡死)。
   依赖(均经全局名, 调用期解析): transition-page-core(SKIN/MOTION/WT_LOAD/dress/
     mk, index.html 装载序恒先于本件, 全裸名消费零 require) · world.js 的
     ringMounted 脚下圈读数(typeof 调用期解析, setSkyBase 同款守卫; world.js
     不在的装具读数缺席=恒快进快出) · voxel.js 的 pos(玩家所在区块由此算,
     引擎读数不认玩家) · config.js 的 CHUNK · texture-atlas.js 的 TextureAtlas
     (typeof 守卫, 缺席回落纯色)。document/matchMedia 全调用期守卫。
   可测性声明: 零 THREE; DOM 惰性创建, 顶层零副作用, Node 测试可安全加载
     (test/transition-page.test.js 假 DOM 直测)。
   ============================================================ */

/* ---------- 模块态: 两挂点各一核心实例(互不打架, 会话复位只清渐晕侧) ---------- */
let cardCore = null;
let veilCore = null;
let cardDress = null;
let veilDress = null;
let cardEl = null;
let tilesEl = null;
let cardPressOpen = false; /* 按下未消费: cardRelease 只在本按未被 click 消费时收盖 */

/* ---------- 脚下圈读数探针: 玩家所在区块由装配层从 pos 算, 引擎函数不认玩家 ----------
   typeof 调用期解析(setSkyBase 同款先例): world.js 不在的装具读数缺席 → null
   → 核心恒快进快出(拆解取舍 2), 既有装具零改动。 */
function mkFootProbe() {
  if (typeof ringMounted !== 'function') return null;
  return () => {
    /* config.js 的 CHUNK(区块边 16)不在部分装具的桥接清单, 缺席回落同值 16 */
    const chunk = (typeof CHUNK === 'number' && CHUNK > 0) ? CHUNK : 16;
    const x = (typeof pos !== 'undefined' && pos) ? pos.x : 0;
    const z = (typeof pos !== 'undefined' && pos) ? pos.z : 0;
    return ringMounted(Math.floor(x / chunk), Math.floor(z / chunk), WT_LOAD.gateR);
  };
}

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ---------- 图集切片(C12: 格号一律经 TextureAtlas.layout.tiles 取, 不手抄) ----------
   TextureAtlas 缺席的装具回落纯色; 失败同样回落, 不让观感件炸功能。 */
let atlasUrl = '';
function atlasSlice(blockId, face) {
  try {
    if (typeof TextureAtlas === 'undefined' || !TextureAtlas || !TextureAtlas.layout) return null;
    if (!atlasUrl) atlasUrl = TextureAtlas.makeCanvas(document).toDataURL();
    const t = TextureAtlas.layout.tiles[blockId];
    const idx = (t && typeof t === 'object') ? t[face || 'side'] : t;
    if (typeof idx !== 'number') return null;
    const cols = TextureAtlas.layout.cols;
    const rows = TextureAtlas.layout.rows;
    return {url: atlasUrl, c: idx % cols, r: Math.floor(idx / cols), cols, rows};
  } catch {
    return null;
  }
}

/* 贴图按 cellPx 取整格(box ≤ cell 时恰显一格); 背景缺图回落纯色 */
function applyAtlasBg(el, blockId, face, fallbackColor, cellPx) {
  const s = atlasSlice(blockId, face);
  if (s) {
    el.style.backgroundImage = 'url(' + s.url + ')';
    el.style.backgroundSize = (s.cols * cellPx) + 'px ' + (s.rows * cellPx) + 'px';
    el.style.backgroundPosition = (-s.c * cellPx) + 'px ' + (-s.r * cellPx) + 'px';
  } else {
    el.style.background = fallbackColor || '#5abf5a';
  }
  el.style.imageRendering = 'pixelated';
}

/* 目的地地表块 → 方块 id(与 TextureAtlas.layout.tiles 同键; config.js 的 B_*
   常量即 36/54, 装具 require 装配层时引擎桥未就绪, 故按 config.js 同款字面量) */
const TILE_BLOCK_ID = {grass_side: 1, planks: 6, sand: 8, coal_ore: 36, snow: 54};
const TILE_FALLBACK = {grass_side: '#5abf5a', planks: '#a8845c', sand: '#dbcc8d',
  coal_ore: '#4a4a4f', snow: '#eef6f8'};

/* ---------- 内容层: 主角块 + 13 飘块 + 那句话(U6 稿 §2.3, B 款方块往上飘) ---------- */
function mkHeroEl(tileName) {
  const el = document.createElement('div');
  el.className = 'tp-hero';
  applyAtlasBg(el, TILE_BLOCK_ID[tileName], 'side', TILE_FALLBACK[tileName], 128);
  return el;
}

function mkFloaterEl(i) {
  const el = document.createElement('div');
  el.className = 'tp-floater';
  /* 确定散布(无 Math.random): 左右交替只落两侧, 中央 31%–68% 留空给主角块 */
  const left = i % 2 === 0 ? 3 + (i * 7) % 27 : 69 + (i * 5) % 24;
  const size = 30 + (i * 11) % 35;
  const depths = [0.92, 0.7, 0.48];
  applyAtlasBg(el, [1, 2, 3, 4, 8, 6, 7][i % 7], 'side', '#866043', 64);
  el.style.left = left + '%';
  el.style.width = size + 'px';
  el.style.height = size + 'px';
  el.style.opacity = String(depths[i % 3]);
  el.style.animationDuration = (5 + (i * 13) % 29 / 10) + 's';
  el.style.animationDelay = '-' + ((i * 17) % 78) / 10 + 's'; /* 负延迟: 一盖上已在半路 */
  return el;
}

function mkContentEl(d) {
  const c = document.createElement('div');
  c.className = 'tp-content';
  /* 那句话直挂内容层(文本节点): 真实 DOM 经匿名 flex 项居中; 唯一权威=核心 COPY */
  c.textContent = d.text;
  c.appendChild(mkHeroEl(d.tile));
  for (let i = 0; i < 13; i++) c.appendChild(mkFloaterEl(i));
  return c;
}

/* ---------- 公共元素操作 ---------- */
function clearKids(el) {
  while (el.children.length) el.removeChild(el.children[0]);
}

function dropContentKids(el) {
  for (const k of Array.from(el.children)) {
    if (k.classList && k.classList.contains('tp-content')) el.removeChild(k);
  }
}

/* ---------- 揭幕层: 12 列 × 9 行 = 108 片, 建片序中心先(children[0] 延迟 0ms) ----------
   格片是皮的分片: 每片背景 = 同一皮渐变按片的视口偏移切片, 揭幕开始那一帧
   整屏颜色与皮逐像素相同(U6 稿 §2.5); 减弱动效改整层 250ms 同拍淡出。 */
function mountTiles(hostEl, d) {
  if (!hostEl) return;
  if (!tilesEl) tilesEl = document.createElement('div');
  tilesEl.id = 'transTiles';
  tilesEl.className = 'tp-tiles';
  clearKids(tilesEl);
  const reduced = reducedMotion();
  const cells = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 12; c++) cells.push([c, r, 0]);
  }
  let maxD = 0;
  for (const cell of cells) {
    cell[2] = Math.hypot(cell[0] - 5.5, cell[1] - 4); /* 到网格中心的距离 */
    if (cell[2] > maxD) maxD = cell[2];
  }
  cells.sort((a, b) => a[2] - b[2]);
  const minD = cells[0][2];
  const skinBg = SKIN[d ? d.skin : 'night'].bg;
  for (const cell of cells) {
    const t = document.createElement('div');
    t.className = 'tp-tile';
    t.style.backgroundImage = skinBg;
    t.style.backgroundSize = '100vw 100vh';
    t.style.backgroundPosition = (-cell[0] * (100 / 12)) + 'vw ' + (-cell[1] * (100 / 9)) + 'vh';
    const delay = reduced ? 0 : Math.round(MOTION.tileSpread * (cell[2] - minD) / (maxD - minD));
    t.style.transitionDelay = delay + 'ms';
    t.style.transitionDuration = (reduced ? 250 : MOTION.tileFade) + 'ms';
    t.style.opacity = '1';
    tilesEl.appendChild(t);
  }
  if (!tilesEl.parentNode && hostEl.appendChild) hostEl.appendChild(tilesEl);
  /* 强制重排让过渡起点落在本帧样式计算(真 DOM 才有 offsetWidth; 之后整层转淡) */
  if (tilesEl.offsetWidth) void tilesEl.offsetWidth;
  for (const t of Array.from(tilesEl.children)) t.style.opacity = '0';
}

function detachTiles() {
  if (tilesEl && tilesEl.parentNode) tilesEl.parentNode.removeChild(tilesEl);
}

/* ---------- 挂点甲(main.js): 按下即盖 ---------- */
function ensureCardEl() {
  if (!cardEl) cardEl = document.createElement('div');
  cardEl.id = 'transCard';
  cardEl.className = 'tp' + (cardDress ? ' tp-' + cardDress.skin : '');
  clearKids(cardEl);
  if (cardDress) cardEl.appendChild(mkContentEl(cardDress));
  if (!cardEl.parentNode && document.body) document.body.appendChild(cardEl);
  return cardEl;
}

function collapseCard() {
  if (cardCore) cardCore.reset();
  if (cardEl && cardEl.parentNode) cardEl.parentNode.removeChild(cardEl);
  detachTiles();
}

function cardArm(d) {
  if (typeof document === 'undefined') return;
  if (!cardCore) cardCore = mk();
  cardDress = d || dress({mount: 'card'});
  cardCore.arm(cardDress);
  cardPressOpen = true;
  const el = ensureCardEl();
  el.style.pointerEvents = 'none'; /* R3: 按下阶段不抢输入 */
  const core = cardCore;
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => core.markPainted()); /* 「提交过一帧」= 渲染回调一帧 */
  }
}

function cardWillBuild() {
  return cardCore ? cardCore.willBuild() : false;
}

function cardRelease() {
  if (!cardCore || !cardPressOpen) return; /* 已被 click 消费(闸进行中): 不动 */
  cardPressOpen = false;
  cardCore.release();
  collapseCard(); /* R4: 拖出卡外/pointercancel/失焦, 下一帧前收盖 */
}

function cardDone(blockMs) {
  if (!cardCore) return; /* 没盖着: 空操作 */
  cardPressOpen = false;
  const probe = mkFootProbe();
  /* R5/分流: 没提交过一帧立即撤; 快进快出(短同步段或读数缺席)同步收盖
     (A5 判据=快出全程 ≤350ms, 即收即走在线内); 揭幕闸才交核心逐帧推进 */
  if (!cardCore.willBuild() || blockMs < WT_LOAD.blockFast || !probe) {
    collapseCard();
    return;
  }
  cardCore.begin(blockMs, probe);
  cardEl.style.pointerEvents = 'auto'; /* click 后吞掉阻塞期攒下的点按(§2.7) */
}

function tick(dt) {
  try {
    if (!cardCore) return;
    const s = cardCore.step(Math.max(dt, 25)); /* 名义帧下限 25ms(见头注可测性) */
    if (s === 'tiles') mountTiles(cardEl, cardDress);
    else if (s === 'done') collapseCard();
  } catch {
    collapseCard(); /* 推进异常 → 收盖吞掉, 不向主循环逃逸 */
  }
}

/* ---------- 挂点乙(modes/adventure.js): 渐晕链换装与揭幕闸 ---------- */
function veilShow(gate) {
  if (typeof document === 'undefined') return;
  const el = (document.getElementById) ? document.getElementById('portalVeil') : null;
  if (!el) return; /* 缺席静默(既有桩同款) */
  if (!veilCore) veilCore = mk();
  veilDress = dress(gate || {});
  veilCore.arm(veilDress);
  el.classList.add('tp');
  el.classList.remove('tp-night', 'tp-purple', 'tp-warmwhite');
  el.classList.add('tp-' + veilDress.skin); /* 皮按 kind 换装(白闪变体 class 仍归渐晕链, C9) */
  dropContentKids(el);
  el.appendChild(mkContentEl(veilDress));
}

function veilArrived(blockMs) {
  if (!veilCore) return;
  const probe = mkFootProbe();
  /* 分流: 短同步段或读数缺席 → 核心不入闸, 渐晕现状淡出原样(既有测试零改动) */
  if (blockMs < WT_LOAD.blockFast || !probe) {
    veilCore.reset();
    return;
  }
  veilCore.begin(blockMs, probe);
}

function veilStep(dt) {
  try {
    if (!veilCore) return 'idle';
    const s = veilCore.step(dt);
    if (s === 'tiles') {
      const el = document.getElementById('portalVeil');
      mountTiles(el, veilDress);
    }
    return s; /* 'done' 的收场归渐晕链复位(veilClear) */
  } catch {
    /* 推进异常: 紧急收场 — 回 done 让渐晕链走复位(皮收+内容清+格片撤) */
    try {
      veilCore.reset();
    } catch {/* 二次异常也吞 */}
    return 'done';
  }
}

function veilClear() {
  if (veilCore) veilCore.reset();
  if (typeof document === 'undefined') return;
  const el = (document.getElementById) ? document.getElementById('portalVeil') : null;
  if (!el) return;
  dropContentKids(el);
  detachTiles();
}

/* ---------- CommonJS 导出守卫(Node 装具按名直取; 浏览器经典脚本裸名互见) ---------- */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {veilShow, veilArrived, veilStep, veilClear,
    cardArm, cardRelease, cardDone, cardWillBuild, tick};
}
