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
   同层导出 rayBox(origin,dir,min,max) — AABB 射线求交单函数(T-W6a C7
      形状感知射线用): 命中 {t, face:[nx,ny,nz]} / 未命中 null, 鸭类型
      {x,y,z} 只读, 不读 BLOCKS 与 mkPolicy 无关(纯几何)
   同层导出 resolvePlace(hit,heldId,yaw,get,opts) — 放置解析纯函数(T-W6a
      C9, 拆解件 §8.1): 命中面+手持细件基准 id → 落点与最终 id
      ({x,y,z,id}) / null(拒放); blocks/world 经 opts、读格经 get 注入,
      两条放置 adapter(mode-kit.editHit / place-kit.tryPlace)共用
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

  /* ---------- AABB 射线求交(T-W6a C7, 拆解件 §4.3 射线形状感知) ----------
     slab 法单函数: origin/dir/min/max 鸭类型 {x,y,z}(与 voxel 射线/
     THREE.Vector3 同读法)。命中返回 {t, face}(t=进入距离, face=进入
     面法线 [nx,ny,nz] 单位轴), 未命中/盒在射线身后返回 null; 起点在
     盒内(含恰在盒面上)按即时命中 t=0·face 全零——与整格 DDA「起步格
     命中 t=0·法线全零」语义同源。平行轴按闭区间判(起点恰在板界不算
     板外): 面平掠(graze)算命中, 格界命中=盒面为格界时与整格 DDA 同值
     (I-9)。t 区间倒挂(斜穿擦肩)与 t<0(盒整体在身后)都不解命中; 角点
     退化取先到轴(x 先于 y 先于 z, 与格轴序一致)。 */
  const rayBox = (origin, dir, min, max) => {
    let tNear = -Infinity;
    let tFar = Infinity;
    let axis = -1;
    let sign = 0;
    let inside = true;
    for (let i = 0; i < 3; i++) {
      const a = 'xyz'[i];
      const o = origin[a];
      const d = dir[a];
      const lo = min[a];
      const hi = max[a];
      if (o < lo || o > hi) inside = false; // 闭区间含界: 恰在面上仍算在带内
      if (d === 0) {
        if (o < lo || o > hi) return null; // 平行该轴且在板外: 恒不相交
        continue; // 平行且在板带内: 本轴不约束 t 区间(掠面算命中)
      }
      const t0 = (lo - o) / d;
      const t1 = (hi - o) / d;
      if (t0 <= t1) {
        if (t0 > tNear) {
          tNear = t0;
          axis = i;
          sign = -1;
        }
        if (t1 < tFar) tFar = t1;
      } else {
        if (t1 > tNear) {
          tNear = t1;
          axis = i;
          sign = 1;
        }
        if (t0 < tFar) tFar = t0;
      }
    }
    if (inside) return {t: 0, face: [0, 0, 0]}; // 起点在盒内(含盒面): 即时命中
    if (tNear > tFar || tNear < 0) return null; // 擦肩而过 / 盒在射线身后
    const face = [0, 0, 0];
    face[axis] = sign;
    return {t: tNear, face};
  };

  /* ---------- 放置解析(C9, 拆解件 §8.1; 纯函数零全局读) ----------
     hit 鸭类型 {x,y,z, nx,ny,nz, px,py,pz}(C7 形状感知射线产物),
     get(x,y,z)=注入的读格, opts={blocks, world?:{w,h,d}, playerPos?, touch?}。
     规则(手持整块/贴地小件不走此路, 命中面+法线旧口径在 adapter):
       replaceable 命中 → 落被点格本身盖掉(覆盖放置), id 仍按半位/朝向解析;
       同材质补半是唯一非空目标例外(DB-I2): 命中同族下半砖顶面+手持同族
         下半砖 → 本格叠成整块(parent 成员中无 shape 行: 木板 85/圆石 88)
         ——纯解析不建模遮挡(§8.1 例外无「上格空气」条款, 上格被占仍补半;
         遮挡是射线的事, 被遮挡的顶面探不到即天然防伪命中);
       半格判法一统: 顶面⇒下半(落上一格) 底面⇒上半(落下一格) 侧面⇒
         frac(py−格y)≥.5 取上半; 异材质零特判(§8.3 MC 裁决): 落上一格,
         id=手持基准 parent 内对应半位变体(83↔84 / 86↔87);
       楼梯落格恒整格恒正置(侧面不改半格, id=朝向变体 id: 前向
         (−sin yaw, −cos yaw) 四向取整(yaw 0 朝北; 89..92 木/93..96 圆石,
         基准=手持 id 按自带 facing 回退); 触屏(touch 且人物离命中点水平
         距离>2 格)取向=人物→命中点水平方向四向取整(卡面字面, §8.1);
       栅栏等其余细件 id 恒手持基准;
       拒放: 目标非空(除补半/覆盖, 水亦拒)/落点越界(world 给出时)/
         手持非细件(adapter 不该走到, 防御拒)。 */
  /* parent 成员扫描(注册表数字升序): 符合 parent 且谓词命中的首个 id */
  const memberOf = (blocks, parent, pred) => {
    if (parent == null) return null;
    const keys = Object.keys(blocks);
    for (let i = 0; i < keys.length; i++) {
      const b = blocks[keys[i]];
      if (b && b.parent === parent && pred(b)) return keys[i] | 0;
    }
    return null;
  };
  /* 半格判法一统: 顶面⇒下半(落上一格) 底面⇒上半(落下一格) 侧面⇒命中分数 */
  const upperHalf = (hit) => {
    const ny = hit.ny | 0;
    if (ny === 1) return false;
    if (ny === -1) return true;
    return hit.py - hit.y >= 0.5;
  };
  /* 手持半砖的半位变体 id: 目标半位=手持自带半位→手持 id; 否则 parent
     成员内按 shape 查(缺行回落手持 id, 防御不炸) */
  const slabHalfId = (blocks, heldId, held, upper) => {
    if (upper === (held.shape === 'slabTop')) return heldId;
    const v = memberOf(blocks, held.parent,
        (b) => b.shape === (upper ? 'slabTop' : 'slab'));
    return v == null ? heldId : v;
  };
  /* 朝向四向取整(0北(−z) 1东(+x) 2南(+z) 3西(−x), 与 STAIR_TOP facing
     序同构): 桌面=前向 (−sin yaw, −cos yaw); 触屏且人物→命中点水平距离
     >2 格时取向=人物→命中点方向(红方裁决 2026-11-28 翻正: 卡面字面
     「人物→命中点」, 非「命中点→人物」) */
  const facingIdx = (hit, yaw, o) => {
    let dx = -Math.sin(yaw || 0);
    let dz = -Math.cos(yaw || 0);
    if (o.touch && o.playerPos) {
      const hx = (hit.px != null) ? hit.px : hit.x + 0.5;
      const hz = (hit.pz != null) ? hit.pz : hit.z + 0.5;
      const vx = hx - o.playerPos.x; /* 人物→命中点 */
      const vz = hz - o.playerPos.z;
      if (vx * vx + vz * vz > 4) {
        dx = vx;
        dz = vz;
      }
    }
    if (Math.abs(dx) >= Math.abs(dz)) return dx > 0 ? 1 : 3;
    return dz > 0 ? 2 : 0;
  };
  /* 半位/朝向 → 最终 id: 楼梯=基准变体+朝向序号; 半砖=半位变体; 其余恒手持 */
  const placedId = (blocks, heldId, held, hit, yaw, o) => {
    if (held.shape === 'stairs') {
      return heldId - (held.facing | 0) + facingIdx(hit, yaw, o);
    }
    if (held.shape === 'slab' || held.shape === 'slabTop') {
      return slabHalfId(blocks, heldId, held, upperHalf(hit));
    }
    return heldId;
  };
  const resolvePlace = (hit, heldId, yaw, get, opts) => {
    const o = opts || {};
    const blocks = o.blocks || {};
    const held = blocks[heldId];
    if (!held || !held.shape) return null; /* 手持非细件: 防御拒 */
    const hitId = get(hit.x, hit.y, hit.z) || 0;
    const hitDef = hitId ? (blocks[hitId] || null) : null;
    /* 同材质补半特例(DB-I2): 判据=命中块 slab 且顶面且手持同族 slab——
       纯解析不建模遮挡(§8.1 例外无「上格空气」条款, 上格被占仍补半,
       红方裁决 2026-11-28 撤前提); 合成结果=被点格整块化 */
    if (hitDef && held.parent != null && hitDef.parent === held.parent &&
        hitDef.shape === 'slab' && (hit.ny | 0) === 1 && held.shape === 'slab') {
      const full = memberOf(blocks, held.parent, (b) => !b.shape);
      return full == null ? null : {x: hit.x, y: hit.y, z: hit.z, id: full};
    }
    let tx; let ty; let tz;
    if (hitDef && hitDef.replaceable) {
      tx = hit.x; ty = hit.y; tz = hit.z; /* 覆盖: 落被点格本身 */
    } else {
      tx = hit.x + hit.nx;
      ty = hit.y + hit.ny;
      tz = hit.z + hit.nz;
      const w = o.world;
      if (w && (tx < 0 || ty < 0 || tz < 0 || tx >= w.w || ty >= w.h || tz >= w.d)) {
        return null; /* 落点越界 */
      }
      if (get(tx, ty, tz)) return null; /* 目标格须空气(含实心皆拒, 水亦拒) */
    }
    const id = placedId(blocks, heldId, held, hit, yaw, o);
    return id == null ? null : {x: tx, y: ty, z: tz, id};
  };

  return {mkPolicy, rayBox, resolvePlace};
})();

/* Node 单测域导出(零副作用装载, 不需 config): 被测 kit(mode-kit/
   place-kit)经 require 装载时形状核心不在其共享词法域, 经此桥读同一份
   实现防两份漂移; 浏览器/vm 走共享词法全局, 不经此行。 */
if (typeof module !== 'undefined' && module.exports) module.exports = ShapeCore;
