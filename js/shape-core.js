'use strict';
/* ============================================================
   形状核心 (ShapeCore, 术语见 GLOSSARY.md「形状核心」) — 引擎层纯核心
   ------------------------------------------------------------
   方块 id → 格内盒的几何唯一权威(T-W6a 拆解件 §2, ADR 0028 D2):
   格内细件的碰撞盒(格单位 AABB 列, 物理/射线/实体贴地读)与视觉部件
   (px/16, 渲染读)两套盒加形状谓词(列顶高/顶面齐格/整面遮挡/栅栏连接)
   都只在这里, 调用方只需知道「给 id, 还你盒(或谓词)」——朝向旋正
   (楼梯 facing)、栅栏连接拼装(连接现算零存储)、px↔格换算全藏在后面。
   形状身份只读 BLOCKS 行的 shape/facing/parent 字段; 非细件(无 shape
   行, 含叠成整块 85/88)一律缺省整格, 渲染/碰撞/遮挡零特判。
   interface: mkPolicy(BLOCKS) → 七谓词闭包
     · isDetail(id)          行带 shape 字段(未知 id/缺行安全 false)
     · boxesOf(id)           碰撞盒格单位 AABB 列(非细件缺省整盒)
     · partsOf(id, links)    视觉部件 px 盒列: 楼梯=[低部件,上部件]
                             按 facing 旋正; 栅栏=柱+每连接向上下两档,
                             links={n,e,s,w} 布尔对象(缺省孤柱单盒)
     · topOf(id)             列碰撞顶高(格单位, 取碰撞盒最高顶)
     · topFlat(id)           顶面齐格顶(支承判据, 拆解件 §7.2)
     · occludesUnitFace(id)  整面遮挡单位面=不透明整块(剔面判据)
     · connectTo(id)         栅栏连接对象=栅栏或不透明整块(§4.1 定稿句)
   依赖(config.js, 仅经 mkPolicy 参数注入——本文件零全局读, 浏览器/
     vm/Worker 三域可装载; 几何字面值来源=拆解件表 GEO-D, 红测逐值锁)
   可测性: 零 THREE·零 DOM·加载零副作用·有单测(test/shape-core.test.js)
   ============================================================ */
const ShapeCore = (() => {
  /* ---------- 几何表(px, 1/16 格; 表 GEO-D 字面值) ---------- */
  const SLAB_LOW = [0, 0, 0, 16, 8, 16]; /* 下半砖: y 占下半 */
  const SLAB_TOP = [0, 8, 0, 16, 16, 16]; /* 上半砖: y 占上半 */
  const FENCE_POST = [6, 0, 6, 10, 16, 10]; /* 栅栏柱: 4px 见方居中, 全高 */
  /* 楼梯上部件(高台阶所在侧)按 facing 旋正: 0北(−Z) 1东(+X) 2南(+Z) 3西(−X);
     低部件恒 SLAB_LOW 全幅半高(基准形=高台阶朝东, 四向=绕竖轴转 90° 整数倍) */
  const STAIR_TOP = [
    [0, 8, 0, 16, 16, 8], /* 北: 高台阶占 z0..8 */
    [8, 8, 0, 16, 16, 16], /* 东: 高台阶占 x8..16 */
    [0, 8, 8, 16, 16, 16], /* 南: 高台阶占 z8..16 */
    [0, 8, 0, 8, 16, 16], /* 西: 高台阶占 x0..8 */
  ];
  /* 栅栏横档每连接向两档(上档 y12..15 / 下档 y6..9, 2px 厚, 从柱伸到格边);
     连接现算零存储(拆解件 §4.1): links={n,e,s,w}, 缺省孤柱单盒 */
  const FENCE_RAILS = {
    n: [[7, 12, 0, 9, 15, 9], [7, 6, 0, 9, 9, 9]],
    e: [[7, 12, 7, 16, 15, 9], [7, 6, 7, 16, 9, 9]],
    s: [[7, 12, 7, 9, 15, 16], [7, 6, 7, 9, 9, 16]],
    w: [[0, 12, 7, 9, 15, 9], [0, 6, 7, 9, 9, 9]],
  };
  const RAIL_DIRS = ['n', 'e', 's', 'w'];
  /* 缺省件: 非细件视觉=整格单部件; 非细件碰撞=整格盒 */
  const FULL_PART = [0, 0, 0, 16, 16, 16];
  const FULL_BOX = [0, 0, 0, 1, 1, 1];

  function mkPolicy(BLOCKS) {
    const rowOf = (id) => BLOCKS[id] || null;
    /* px → 格单位: 16 等分全为二进制精确值(8/16=0.5), 浮点零漂 */
    const unit = (box) => box.map((v) => v / 16);

    /* 细件身份: 行带 shape 即细件(拆解件 §1.3); 未知 id/缺行安全 false。
       叠成整块(85/88)不带 shape, 故不会误判成细件(§17 第 9 项) */
    const isDetail = (id) => {
      const b = rowOf(id);
      return !!(b && b.shape);
    };

    /* 视觉部件(px): 查几何表拼装; 非细件=整格单部件 */
    const partsOf = (id, links) => {
      const b = rowOf(id);
      if (!b || !b.shape) return [FULL_PART.slice()];
      if (b.shape === 'slab') return [SLAB_LOW.slice()];
      if (b.shape === 'slabTop') return [SLAB_TOP.slice()];
      if (b.shape === 'stairs') {
        return [SLAB_LOW.slice(), STAIR_TOP[b.facing | 0].slice()];
      }
      /* fence: 柱 + 每连接向上下两档, 盒数=1+2×连接数(孤柱1..十字9) */
      const parts = [FENCE_POST.slice()];
      for (const d of RAIL_DIRS) {
        if (links && links[d]) {
          parts.push(FENCE_RAILS[d][0].slice(), FENCE_RAILS[d][1].slice());
        }
      }
      return parts;
    };

    /* 碰撞盒(格单位): 楼梯=两视觉部件换算(px÷16, 顺序同 partsOf);
       下半砖/上半砖=视觉盒换算(上半砖=顶半盒, 拆解件 §12.2 C1 红相 3
       「碰撞盒=各自视觉盒」; 站立面=盒顶仍在 y+1, topOf/topFlat 派生不变);
       栅栏=满格脚印×高 1.75(裁决⑨定稿面, 越格件高出本格 0.75);
       非细件(含叠整块/80~82/未知行)缺省整盒 */
    const boxesOf = (id) => {
      const b = rowOf(id);
      if (!b || !b.shape) return [FULL_BOX.slice()];
      if (b.shape === 'slab') return [[0, 0, 0, 1, 0.5, 1]];
      if (b.shape === 'slabTop') return [[0, 0.5, 0, 1, 1, 1]];
      if (b.shape === 'stairs') return partsOf(id).map(unit);
      if (b.shape === 'fence') return [[0, 0, 0, 1, 1.75, 1]];
      return [FULL_BOX.slice()];
    };

    /* 列碰撞顶高: 取碰撞盒最高顶(列顶模型——栅栏 1.75 越格、下半砖 0.5,
       其余恒 1; 全为二进制精确值, strict 相等成立) */
    const topOf = (id) => boxesOf(id).reduce((m, bx) => Math.max(m, bx[4]), 0);

    /* 顶面齐格顶: 上半砖/楼梯 true, 下半砖/栅栏 false; 非细件(整块,
       含缺省非细件)恒 true——贴地小件支承判据(拆解件 §7.2) */
    const topFlat = (id) => {
      const b = rowOf(id);
      if (!b || !b.shape) return true;
      return b.shape === 'slabTop' || b.shape === 'stairs';
    };

    /* 整面遮挡单位面=不透明整块(剔面判据): 细件恒 false; 玻璃/薄块/
       薄板(pane)/thin 件 false; 缺行(空气/界外)false */
    const occludesUnitFace = (id) => {
      const b = rowOf(id);
      if (!b || b.shape) return false;
      return b.solid !== false && !b.glass && !b.thin && !b.pane;
    };

    /* 栅栏连接对象(§4.1 定稿句): 栅栏与不透明整块 true; 玻璃板/门/
       花草/半砖/楼梯 false(门=pane 竖板, 走 pane 排除) */
    const connectTo = (id) => {
      const b = rowOf(id);
      return !!(b && b.shape === 'fence') || occludesUnitFace(id);
    };

    return {isDetail, boxesOf, partsOf, topOf, topFlat, occludesUnitFace, connectTo};
  }

  /* resolvePlace(放置解析)/rayBox(射线对格内盒)归 C7/C9 消费卡随卡扩入
     (拆解件 §12.2 各卡表), 本卡只交付 mkPolicy 装配缝。 */
  return {mkPolicy};
})();
