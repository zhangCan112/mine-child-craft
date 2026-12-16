'use strict';
/* ============================================================
   建造模式 · 怪物栏核心 (BuildMobCore) — 应用层·纯核心
   ------------------------------------------------------------
   建造模式「怪物栏」的纯逻辑: 全怪物库分组 / 落点解析 / 玩家占位 /
   游荡框 / 视线拾取 / 存档行归一。零 THREE·零 DOM·零全局读, 数据
   与读数全注入 (MOB_TYPES/FAMILIES/BLOCKS/getBlock 由壳传入), Node 可直测。
   interface: WANDER_R · FLY_LIFT · groups(mobTypes, familyMeta) ·
     wander(x, z, r, w, d) · target(hit, getBlock, blocks, dims) ·
     blockedByPlayer(spot, cfg, player, pDims) ·
     pickRay(origin, dir, targets, reach, blockT) ·
     rows(raw, mobTypes, dims) · rowsByScene(raw, mobTypes, dims)
   依赖: 零 (纯核心; 装载序任意)
   可测性: 有单测 test/build-mob-core.test.js
   ============================================================ */
const BuildMobCore = (() => {
  const WANDER_R = 5; /* 落点为家的游荡半径(格): 小范围散步 */
  const FLY_LIFT = 3.5; /* 飞行怪在落点上方盘旋高度(格): 低空可见不贴地 */

  /* 全怪物库(49 键 = 45 战斗怪 + 4 农场动物; 排除 mix 伪类型)按主族归组:
     与 Mobs.families() 同法 — 主族 = family 首位, 按 familyMeta.order 排序;
     不排除 passive(农场一家也要能摆)。返回新数组, 不改入参。 */
  function groups(mobTypes, familyMeta) {
    const buckets = {};
    const order = [];
    for (const k of Object.keys(mobTypes || {})) {
      if (k === 'mix') continue;
      const def = mobTypes[k] || {};
      const fam = (def.family || [])[0] || 'other';
      if (!buckets[fam]) {
        buckets[fam] = [];
        order.push(fam);
      }
      buckets[fam].push(k);
    }
    const meta = (f) => (familyMeta && familyMeta[f]) || {name: f, order: 99};
    return order
        .map((f) => ({key: f, name: meta(f).name || f, members: buckets[f]}))
        .sort((a, b) => (meta(a.key).order || 99) - (meta(b.key).order || 99));
  }

  /* 游荡框: 以落点为家、半径 r、恒含落点且夹在世界范围 [0, w-1]/[0, d-1] 内。
     夹紧后 x0/x1 仍永远包住落点(贴边放置不会因落点出框而原地卡死)。 */
  function wander(x, z, r, w, d) {
    const rr = r == null ? WANDER_R : r;
    let x0 = Math.max(0, x - rr);
    let x1 = Math.min(w - 1, x + rr);
    if (x0 > x) x0 = x;
    if (x1 < x) x1 = x;
    let z0 = Math.max(0, z - rr);
    let z1 = Math.min(d - 1, z + rr);
    if (z0 > z) z0 = z;
    if (z1 < z) z1 = z;
    return {x0, x1, z0, z1};
  }

  /* 落点解析: 与放方块同口径 — 目标格 = 命中格 + 面法线; 命中可覆盖薄块
     (花草等 replaceable)时目标格 = 被点格自身。目标格须为空气或可覆盖块;
     y<1 拒绝(基岩层不站怪), 出界拒绝。返回格坐标与格心浮点落点(x/y/z, y=脚底)。 */
  function target(hit, getBlock, blocks, dims) {
    if (!hit || !getBlock || !blocks || !dims) return null;
    if (!Number.isFinite(hit.x) || !Number.isFinite(hit.y) || !Number.isFinite(hit.z)) return null;
    const hitId = getBlock(hit.x, hit.y, hit.z);
    const rep = hitId !== 0 && !!(blocks[hitId] && blocks[hitId].replaceable);
    const nx = rep ? 0 : (hit.nx || 0);
    const ny = rep ? 0 : (hit.ny || 0);
    const nz = rep ? 0 : (hit.nz || 0);
    const tx = hit.x + nx;
    const ty = hit.y + ny;
    const tz = hit.z + nz;
    if (tx < 0 || tx >= dims.w || tz < 0 || tz >= dims.d) return null;
    if (ty < 1 || ty >= dims.h) return null;
    const id = getBlock(tx, ty, tz);
    if (id !== 0 && !(blocks[id] && blocks[id].replaceable)) return null;
    return {tx, ty, tz, x: tx + 0.5, y: ty, z: tz + 0.5};
  }

  /* 玩家占位: 落点怪物的身体盒与主角身体盒是否相交(避免把怪放进主角身体里)。
     player = {x, y, z}; pDims = PLAYER(hx/hz/height)。 */
  function blockedByPlayer(spot, cfg, player, pDims) {
    if (!spot || !player || !pDims) return false;
    const hw = Math.max(pDims.hx || 0.3, pDims.hz || 0.3);
    const r = ((cfg && cfg.hitR) || 0.55) + hw + 0.08;
    if (Math.abs(spot.x - player.x) >= r || Math.abs(spot.z - player.z) >= r) return false;
    const h = (cfg && cfg.h) || 1.9;
    return spot.y < player.y + (pDims.height || 1.8) + 0.03 && spot.y + h > player.y - 0.03;
  }

  /* 视线拾取(收回工具): 竖直圆柱近似怪物身体 — 射线 o+t·d 与水平半径 r 的
     圆柱求交, 命中高度须落在 [y-0.3, y+h+0.35]; 取最近且在 reach 内、且未被
     方块挡住(t <= blockT)的目标。targets 元素为 {x,y,z,r,h,...}, 原样返回命中的
     元素({...ref} 由壳自行映射回怪物)。blockT 缺省/非法 = 无方块遮挡。 */
  function pickRay(origin, dir, targets, reach, blockT) {
    if (!origin || !dir || !targets) return null;
    const lim = Number.isFinite(blockT) && blockT > 0 ? Math.min(reach, blockT) : reach;
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a < 1e-9) return null;
    let best = null;
    let bestT = lim;
    for (const t of targets) {
      const ox = origin.x - t.x;
      const oz = origin.z - t.z;
      const b = 2 * (ox * dir.x + oz * dir.z);
      const c = ox * ox + oz * oz - t.r * t.r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const sq = Math.sqrt(disc);
      let tt = (-b - sq) / (2 * a);
      if (tt < 0) tt = (-b + sq) / (2 * a);
      if (tt < 0 || tt >= bestT) continue;
      const hy = origin.y + dir.y * tt;
      if (hy < t.y - 0.3 || hy > t.y + t.h + 0.35) continue;
      best = t;
      bestT = tt;
    }
    return best;
  }

  /* 存档行归一(单场景): 未知/伪类型、非有限坐标、越界(dims 给出时)一律丢弃;
     yaw 非有限归 0; 只产出 {type, x, y, z, yaw} 新对象, 不改入参。 */
  function rows(raw, mobTypes, dims) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const r of raw) {
      if (!r || typeof r !== 'object') continue;
      const type = r.type;
      if (typeof type !== 'string' || type === 'mix' || !mobTypes || !mobTypes[type]) continue;
      const x = +r.x;
      const y = +r.y;
      const z = +r.z;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      if (dims) {
        if (x < 0 || x >= dims.w || z < 0 || z >= dims.d) continue;
        if (y < 1 || y >= dims.h) continue;
      }
      const yaw = Number.isFinite(+r.yaw) ? +r.yaw : 0;
      out.push({type, x, y, z, yaw});
    }
    return out;
  }

  /* 存档行归一(分场景桶): {sceneId: [行]} → 合法桶(空桶省略); 坏桶/坏行静默丢弃。 */
  function rowsByScene(raw, mobTypes, dims) {
    const out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const k of Object.keys(raw)) {
      const list = rows(raw[k], mobTypes, dims);
      if (list.length) out[k] = list;
    }
    return out;
  }

  return {WANDER_R, FLY_LIFT, groups, wander, target, blockedByPlayer, pickRay, rows, rowsByScene};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = BuildMobCore;
