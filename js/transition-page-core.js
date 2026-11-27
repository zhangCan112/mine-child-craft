'use strict';
/* ============================================================
   过渡页纯核心 (TransitionPageCore) — 应用层
   ------------------------------------------------------------
   进图过渡页(U6 稿)的规格表与挂点状态机: SKIN/TILE/COPY/MOTION/WT_LOAD 五张
   表是唯一权威(那句话只在 COPY, 参数槽锚 WT-LOAD-* 在 WT_LOAD), dress 纯查表
   定「这一入口长什么样」, mk 出的实例逐帧步进分流(快进快出/揭幕闸)与前导规则
   (R4/R5)。本件不碰任何元素: 落 DOM 归 transition-page.js 装配层。
   interface: SKIN · TILE · COPY · MOTION · WT_LOAD(槽锚 WT-LOAD-BLOCK-FAST /
     WT-LOAD-GATE-HOLD(硬上限 600ms) / WT-LOAD-GATE-R) · dress(entry) →
     {skin, tile, text}(entry 两形: 挂点甲 {mount: 'card'}, 挂点乙 {kind, to},
     kind = map/den/edge/rite) · mk() → {arm, markPainted, willBuild, release,
     begin, step, reset}; step(dtMs) 返回 'hold'(闸等待) / 'tiles'(恰一次) /
     'reveal'(格片段) / 'done'(恰一次) / 'idle'(未激活)
   依赖(均经全局名, 调用期解析): 无 — 零 THREE · 零 DOM · 零全局可变依赖;
     时钟全靠 step(dtMs) 注入(产线由装配层喂主循环 dt, 测试可控时钟逐帧步进)。
   可测性声明: 纯核心, Node 直测 (test/transition-page-core.test.js)。
   ============================================================ */

/* ---------- 表 SKIN(U6 稿 §2.3): 同一套版式、三种底色; bg 供装配层给格片逐像素切片 ---------- */
const SKIN = {
  night: {cls: 'tp-night', use: 'E2 模式进入(五张重入口卡)',
    bg: 'linear-gradient(#2b3856 0%, #1b2438 58%, #141b2b 100%)'},
  purple: {cls: 'tp-purple', use: 'E3 地图门(回程门回家)· E3 巢穴之门',
    bg: 'radial-gradient(ellipse at center, #eadcff 0%, #c9a6f5 48%, #a06ef2 100%)'},
  warmwhite: {cls: 'tp-warmwhite', use: 'E3 越线传送(三向+东门)· E4 白闪重建',
    bg: 'radial-gradient(ellipse at center, #fffaf0 0%, #fff4d6 48%, #ffefd0 100%)'},
};

/* ---------- 表 TILE(U6 稿 §2.3): 主角块 = 目的地地表块 ---------- */
const TILE = {
  card: 'grass_side', /* E2 五张重入口卡: 草方块侧面(与开机画面 logo 同一块) */
  home: 'grass_side', /* 回家(地图门/维度/小镇/越线回家) */
  den: 'coal_ore',
  snow: 'snow',
  desert: 'sand',
  swamp: 'grass_side',
  town: 'planks',
};

/* ---------- 表 COPY(U6 稿 §2.3): 那句话, 全仓唯一文案源(其余 js 文件零誊写, C8) ---------- */
const COPY = {
  card: '正在铺方块…',
  home: '正在回家…',
  den: '正在去巢穴…',
  snow: '正在去雪原…',
  desert: '正在去沙漠…',
  swamp: '正在去沼泽…',
  town: '正在去小镇…',
  rite: '大地正在让开…',
};

/* ---------- 表 MOTION(U6 稿 §2.5): 全部毫秒 ---------- */
const MOTION = {
  fadeIn: 80, /* 盖上·按下入口: 80ms 线性淡入(合成器, CSS 侧消费) */
  outCard: 350, /* 快进快出·挂点甲全程(A5) */
  outVeil: 400, /* 快进快出·挂点乙全程(与现状淡出同长, Q21) */
  contentFast: 150, /* 快出: 内容层淡出 */
  contentGate: 250, /* 闸期间: 内容层淡出 */
  tileFade: 300, /* 格片: 单片淡出 */
  tiles: 750, /* 格片: 揭幕段全程(done 沿) */
  tileSpread: 450, /* 格片: 延迟跨度(中心先清、边缘最后) */
};

/* ---------- 表 SLOT-L 缺省值(U6 稿 §6): 三个判据槽; iPad 实测值由需求线回填 ---------- */
const WT_LOAD = {
  blockFast: 200, /* WT-LOAD-BLOCK-FAST: 同步段短于此 → 快进快出(不等不揭) */
  gateHold: 250, /* WT-LOAD-GATE-HOLD: 揭幕闸封顶(硬上限 600ms, C7) */
  gateR: 1, /* WT-LOAD-GATE-R: 脚下圈半径(区块单位, 1 = 3×3) */
};

/* ---------- dress: 纯查表(Q22: COPY 是字面设计文案, 独立于地图行 name) ---------- */
function dress(entry) {
  if (entry && entry.mount === 'card') {
    return {skin: 'night', tile: TILE.card, text: COPY.card};
  }
  const kind = entry && entry.kind;
  const to = (entry && entry.to) || 'home';
  if (kind === 'rite') {
    return {skin: 'warmwhite', tile: TILE[to] || TILE.home, text: COPY.rite};
  }
  const skin = (kind === 'map' || kind === 'den') ? 'purple' : 'warmwhite';
  const text = kind === 'den' ? COPY.den : (to === 'home' ? COPY.home : (COPY[to] || COPY.home));
  return {skin, tile: TILE[to] || TILE.home, text};
}

/* ---------- mk: 一挂点一实例的状态机(时钟注入式, 逐帧步进) ----------
   前导规则(R4/R5): willBuild ⇔ arm 后至少一次 markPainted 且尚未 release;
   分流: blockMs < 槽 → 快进快出; 读数缺席 → 恒快进快出(比稿的「当作已铺好」
   强一档); 在 → 揭幕闸(读数首次为真或到封顶先到者开揭) → 格片段 → done。 */
function mk() {
  let armed = false; /* arm 后真: 本按存在(重复 arm 幂等, 不清 painted) */
  let painted = false; /* 至少提交过一帧(R5 的「按下时记一帧标志」) */
  let phase = 'idle'; /* idle | fast | gate | tiles */
  let entry = null; /* 挂点形(定快出时长: 甲 350 / 乙 400) */
  let probe = null; /* 脚下圈读数(注入; 缺席恒快进快出) */
  let fastMs = 0;
  let gateMs = 0;
  let tilesMs = 0;

  const step = (dtMs) => {
    if (phase === 'fast') {
      fastMs += dtMs;
      /* 快出时长按挂点分: 甲 350(A5) / 乙 400(与现状淡出同长)。挂点判据=
         夜空皮 — 表 SKIN 用项里 night 只用于 E2 模式卡(挂点甲), 紫/暖白均
         为挂点乙(dress 返回形钉死 {skin, tile, text}, mount 不在其中) */
      const total = (entry && entry.skin === 'night') ? MOTION.outCard : MOTION.outVeil;
      if (fastMs >= total) {
        phase = 'idle';
        return 'done';
      }
      return 'fast';
    }
    if (phase === 'gate') {
      gateMs += dtMs;
      const ready = probe ? probe() === true : false;
      if (ready || gateMs >= WT_LOAD.gateHold) {
        phase = 'tiles';
        tilesMs = 0;
        return 'tiles'; /* 恰一次: 开揭那一帧 */
      }
      return 'hold';
    }
    if (phase === 'tiles') {
      tilesMs += dtMs;
      if (tilesMs >= MOTION.tiles) {
        phase = 'idle';
        return 'done';
      }
      return 'reveal';
    }
    return 'idle';
  };

  return {
    arm(d) {
      entry = d || null;
      armed = true; /* 重复 arm 幂等: 状态不重置为未提交(L-6) */
    },
    markPainted() {
      painted = true;
    },
    willBuild() {
      return armed && painted;
    },
    release() {
      armed = false;
      painted = false;
      phase = 'idle';
    },
    /* 分流: blockMs 进核(同步段墙钟, 装配层量); footProbe 缺席 → 快进快出 */
    begin(blockMs, footProbe) {
      probe = footProbe || null;
      if (blockMs < WT_LOAD.blockFast || !probe) {
        phase = 'fast';
        fastMs = 0;
        return;
      }
      phase = 'gate';
      gateMs = 0;
    },
    step,
    reset() {
      armed = false;
      painted = false;
      phase = 'idle';
      entry = null;
      probe = null;
      fastMs = 0;
      gateMs = 0;
      tilesMs = 0;
    },
  };
}

/* ---------- CommonJS 导出守卫(Node 单测直 require; 浏览器经典脚本零副作用) ---------- */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {SKIN, TILE, COPY, MOTION, WT_LOAD, dress, mk};
}
