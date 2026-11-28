'use strict';
/* ============================================================
   DemoLodCore — 应用层(demo ③ 远处简化: 纯核心, 零 THREE 零 DOM)
   一句话职责: demo ③ 的驻留策略与回放判定面 — 启用阈值、滞回阈值、
   连续距离、常驻上界、驻留纯函数(升/降档清单)、每帧翻转预算切片、
   三个失败基线动作的回放帧序列、滞回状态机帧模拟、探针帧 diff、
   第 2 行四条文案 — 装配侧(js/demo-lod.js)消费, 判定规则只此一份。
   interface: demoLodEnabled(mapSize, enableSize) → 尺寸阈值判定(图边长
     ≥ 阈值才启用 — spec §5.4「160² 上任何环都放不下」) ·
     demoLodThresholds(params{ringR,hysteresis}) → {tUp,tDown}(外挂滞回:
     T↑ = R×16 格、T↓ = T↑ + B×16 格 — W1-2 §4.1/§5.4 表) ·
     demoLodChunkDist(px, pz, cx, cz) → 玩家格坐标到区块中心的连续距离
     (格; T13 病根疫苗: 跨区块边界不整块跳变 — W1-2 §4.2 配套三条) ·
     demoLodCeiling(params) → ⌊π(R+B)²⌋ 常驻全细节上界盘(需求线
     2026-11-25 裁定口径; W1-2 §5.4 表 201/314) ·
     demoLodResidency(input) → {upgrade, downgrade}(票文要求 4 interface
     契约: 输入 {player, full, simple, bounds, params, settle} → 输出按
     距离升序的升/降档清单; 带内保持原态, settle='band' = 传送后带内
     一律判简化 — WA-8) · demoLodBudget(ups, downs, budget) → {ups, downs}
     (升先降后切 budget 片 — W1-2 §4.2; 降档不被饿死) ·
     demoLodScript(kind, params) → {kind, fps, frames}(走1/走2/走3 回放
     帧序列, 对准 T13 探针 v5 三失败基线动作; 帧坐标 = L5/L6/L7 站位
     世界系绝对坐标 — W1-2 §7.3 回放档) ·
     demoLodSimulate(script, params, opts) → 滞回状态机帧模拟(闸1/闸2 的
     vm 判定面): 第 0 帧进场按目标形态铺 = 零事件(W1-2 §4.4 进场零翻转;
     toggleFrom='off' = 第 0 帧按关铺全图全细节), 此后每帧
     residency → budget 切片 → 执行即记事件(计数记在可见切换那帧 —
     §5.2); 首趟静默滑入(「就位、切换完成后起算」— §5.2 一趟表), 计数
     趟 = 第二趟; teleportAt 帧用带内简化直接结算(WA-8, 传送不计);
     opts.enabled=false 关态恒零(关 = 与现状逐帧一致); 返回 {events,
     perChunk, maxBatch, total, maxFull, frames, finalFull} ·
     demoLodProbeDiff(prev, curr) → {ups, downs, total}(探针帧 diff:
     形态消失 = 升档在途不计, 出现为新形态才计 — W1-2 §5.2 读数口径) ·
     demoLodNote(tier, params) / demoLodSwitchNote(n) / demoLodSmallNote()
     → 第 2 行四条文案(W1-2 §6.1 逐字; 格数 = R×16 现算不写死)
   依赖: config.js 的 CHUNK/FLUID(renderDiv; 本文件未用, 注销口径在
     mesh-core) · demo-lod-registry.js 的 DEMO_LOD_CONST(walk1LegMeters/
     oscAmp — 回放档参数随槽走); 均经全局名, 装载序 config → registry →
     本文件(与 demo-size-core 同款)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-lod-core.test.js;
     vm 按依赖序装载 config.js → demo-lod-registry.js → 本文件)
   ============================================================ */
/* 契约: spec docs/world-tuning-spec.md §2.3.2 常驻模型 / §2.3.3 验收口径 /
   §5.4 参数槽; 视觉权威 W1-2 定稿 §4(切换观感)/§5(量化门槛)/§7.3(动作
   脚本)。坐标系口径: 玩家/回放帧 = 世界系格坐标(x,z 连续); 区块键 =
   'cx,cz'(cx = floor(x/16)); 距离 = 玩家格坐标到区块中心((cx+0.5)×16,
   (cz+0.5)×16)的欧氏距离(格)。顶层名一律 demo 前缀(不变量 I9)。 */

/* ---------- 启用尺寸阈值(spec §5.4: 160² 上任何环都放不下) ---------- */

function demoLodEnabled(mapSize, enableSize) {
  return mapSize >= enableSize;
}

/* ---------- 外挂滞回阈值(W1-2 §4.1: T↑ = R、T↓ = R + B; §5.4 表
   走查主配置 96/128 格锚): 阈值以格计 = chunk × CHUNK。 ---------- */

function demoLodThresholds(params) {
  const tUp = params.ringR * CHUNK;
  return {tUp: tUp, tDown: tUp + params.hysteresis * CHUNK};
}

/* ---------- 连续距离(格; W1-2 §4.2 配套三条 #1 — 距离度量必须是
   连续量, T13 的「按区块整块跳变的度量」是批量翻转病根) ---------- */

function demoLodChunkDist(px, pz, cx, cz) {
  return Math.hypot((cx + 0.5) * CHUNK - px, (cz + 0.5) * CHUNK - pz);
}

/* ---------- 常驻上界盘 ⌊π(R+B)²⌋(需求线 2026-11-25 裁定: 滞回外挂下
   常驻全细节的硬上限 = 滞回外缘覆盖盘; W1-2 §5.4 表 201/314) ---------- */

function demoLodCeiling(params) {
  const r = params.ringR + params.hysteresis;
  return Math.floor(Math.PI * r * r);
}

/* ---------- 驻留策略纯函数(票文要求 4 的 interface 契约):
   环内(dist < T↑)缺失即升档、带外(dist > T↓)滞留 full 即降档、
   带内(T↑..T↓)保持原态; settle='band' = 传送结算 — 带内一律判简化
   (WA-8: 同一书签两次就位画面一致)。输出按距离升序(近距优先 —
   spec §2.3.2); 只对调用方给出的形态键判定(全图扫描是装配/模拟侧的面)。 */

function demoLodResidency(input) {
  const t = demoLodThresholds(input.params);
  const bandSettle = input.settle === 'band';
  const fullSet = new Set(input.full);
  const seen = new Set();
  const ups = [];
  const downs = [];
  const consider = (keys, isFull) => {
    for (const k of keys) {
      if (seen.has(k)) continue;
      seen.add(k);
      const c = k.split(',');
      const d = demoLodChunkDist(input.player.x, input.player.z, +c[0], +c[1]);
      if (d < t.tUp) {
        if (!isFull) ups.push({k: k, d: d});
      } else if (d > t.tDown) {
        if (isFull) downs.push({k: k, d: d});
      } else if (bandSettle && isFull) {
        downs.push({k: k, d: d});
      }
    }
  };
  consider(input.full, true);
  consider(input.simple, false);
  ups.sort((a, b) => a.d - b.d);
  downs.sort((a, b) => a.d - b.d);
  return {upgrade: ups, downgrade: downs};
}

/* ---------- 每帧翻转预算切片(W1-2 §4.2: 升先降后 — 玩家正走近的先
   清晰; 余量给降档; 降档不被升档饿死 — 否则常驻量上界失守) ---------- */

function demoLodBudget(ups, downs, budget) {
  const pickUps = ups.slice(0, budget);
  const pickDowns = downs.slice(0, Math.max(0, budget - pickUps.length));
  return {ups: pickUps, downs: pickDowns};
}

/* ---------- 回放帧序列(W1-2 §7.3 回放档; 帧坐标 = 世界系绝对坐标,
   站位锚 = §7.2 书签 L5/L6/L7)。60fps, 每帧步长 = speed/60(匀速直线)。
   走1 = L5 站位静立 2 秒 → 东行 64 格 → 折返 → 回位静立; 走2/走3 = 站位
   为心东西向三角波 ±oscAmp × 20 来回(走3 站位正踩区块边界)。 ---------- */

const DEMO_LOD_FPS = 60;
const DEMO_LOD_LAP_CYCLES = 20; /* T13 探针 v5 的「晃动 20 次」同款 */

function demoLodScript(kind, params) {
  const speed = (params && params.walkSpeed) || DEMO_LOD_CONST.walkSpeed;
  const step = speed / DEMO_LOD_FPS;
  const frames = [];
  if (kind === 'walk1') {
    const leg = DEMO_LOD_CONST.walk1LegMeters;
    const n = Math.round(leg / step); /* 单程帧数(64 格 ≈ 890 帧 @4.317) */
    for (let i = 0; i < DEMO_LOD_SWITCH_STILL; i++) frames.push({x: 156, z: 124});
    for (let i = 1; i <= n; i++) frames.push({x: Math.min(156 + i * step, 156 + leg), z: 124});
    for (let i = 1; i <= n; i++) frames.push({x: Math.max(156 + leg - i * step, 156), z: 124});
    for (let i = 0; i < DEMO_LOD_SWITCH_STILL; i++) frames.push({x: 156, z: 124});
  } else {
    /* 走2/走3: 站位为心的对称三角波(峰峰值 = 2×oscAmp = 16 格 — WA-11;
       帧数取整的半程 = 振幅不整除步长的收敛面, 幅差 < 1 格); 走3 站位
       192 正踩区块边界(W1-2 §7.2 L7)。首帧 = 站位本身(边界判定面:
       L7 站位 x = 192 = 16 的整数倍); 波形 = 站位 → +峰 → −峰 → … →
       站位(20 个来回), 每个 ±峰都是折返点 */
    const amp = (params && params.oscAmp) || DEMO_LOD_CONST.oscAmp;
    const half = Math.round(amp / step);
    const cx0 = kind === 'walk3' ? 192 : 184; /* L6 晃动 / L7 跨界 */
    const peak = half * step;
    frames.push({x: cx0, z: 124});
    const leg = (targetX) => {
      const from = frames[frames.length - 1].x;
      const span = targetX - from;
      const n = Math.round(Math.abs(span) / step);
      for (let i = 1; i <= n; i++) {
        frames.push({x: from + span * (i / n), z: 124});
      }
    };
    leg(cx0 + peak);
    for (let c = 0; c < DEMO_LOD_LAP_CYCLES * 2; c++) {
      leg(cx0 + (c % 2 === 0 ? -peak : peak));
    }
    leg(cx0);
  }
  return {kind: kind, fps: DEMO_LOD_FPS, frames: frames};
}

/* 静立 2 秒(W1-2 §5.2 一趟表: 走1 出发前静立 2 秒后起算) */
const DEMO_LOD_SWITCH_STILL = 2 * DEMO_LOD_FPS;

/* ---------- 滞回状态机帧模拟(闸1/闸2 的 vm 判定面)。语义(红方契约):
   第 0 帧进场按目标形态铺 = 零事件(环内 full、其余 simple — W1-2 §4.4
   进场零翻转「铺满直接按目标形态建」; toggleFrom='off' = 第 0 帧按「关」
   铺全图全细节, 第 1 帧起切「开」结算); 此后每帧 residency(keep) →
   budget 切片 → 执行即记事件(计数记在可见切换那帧 — §5.2)。
   「一趟」口径(§5.2 一趟表: 走查动作「就位、切换完成后」起算): 首趟
   整段回放静默滑入(不记 events/total/maxBatch/perChunk — 就位期的
   环缘初始翻转不属于本趟), 计数趟 = 第二趟; toggleFrom 会话无静默趟
   (开⇄关切换本身就是被测动作 — §5.2「一次关→开加一次开→关」)。
   teleportAt 帧 = 书签传送: 带内一律按简化直接结算(WA-8), 传送帧不计
   翻转(§5.2 一趟表「书签传送不计」)。opts.enabled=false = 关态对照:
   全图全细节常驻、零事件(关 = 与现状逐帧一致)。 ---------- */

function demoLodSimulate(script, params, opts) {
  const frames = script.frames;
  const bounds = opts.bounds;
  const t = demoLodThresholds({ringR: params.ringR, hysteresis: params.hysteresis});
  const enabled = opts.enabled !== false;
  const start = opts.start || frames[0];
  const fullSet = new Set();
  const events = [];
  const perChunk = {};
  let maxBatch = 0;
  let maxFull = 0;
  let total = 0;
  const noteFull = () => {
    if (fullSet.size > maxFull) maxFull = fullSet.size;
  };
  /* 全图形态铺底(进场零翻转: 直接按目标形态建 — W1-2 §4.4) */
  for (let cx = 0; cx < bounds.ncx; cx++) {
    for (let cz = 0; cz < bounds.ncz; cz++) {
      const k = cx + ',' + cz;
      if (!enabled || opts.toggleFrom === 'off' ||
          demoLodChunkDist(start.x, start.z, cx, cz) < t.tUp) {
        fullSet.add(k);
      }
    }
  }
  noteFull();
  /* 玩家位置游标跨趟保留: 计数趟重入 = 趟间回跳(绝对帧回放第二趟
     首帧瞬移回起点), 跳变检测必须覆盖趟间 — 只在趟内重置会漏检 */
  let prevPx = null;
  let prevPz = null;
  const runPass = (count) => {
    let batch = 0;
    for (let i = 0; i < frames.length; i++) {
      const px = frames[i].x;
      const pz = frames[i].z;
      if (!enabled) {
        noteFull();
        continue;
      }
      /* 趟间回跳的帧序列(绝对坐标回放第二趟重入)或显式 teleportAt:
         都是书签传送同族 — 带内一律简化直接结算, 不计翻转(§5.2) */
      const isJump = prevPx !== null &&
        Math.hypot(px - prevPx, pz - prevPz) > CHUNK;
      prevPx = px;
      prevPz = pz;
      if (opts.teleportAt === i || isJump) {
        /* 传送结算(WA-8): 带内一律简化 — 直接按目标形态重铺, 不计翻转 */
        fullSet.clear();
        for (let cx = 0; cx < bounds.ncx; cx++) {
          for (let cz = 0; cz < bounds.ncz; cz++) {
            if (demoLodChunkDist(px, pz, cx, cz) < t.tUp) fullSet.add(cx + ',' + cz);
          }
        }
      } else if (i > 0) {
        /* 帧驻留(带内保持原态) → 预算切片 → 执行即记事件(§5.2) */
        const ups = [];
        const downs = [];
        for (let cx = 0; cx < bounds.ncx; cx++) {
          for (let cz = 0; cz < bounds.ncz; cz++) {
            const k = cx + ',' + cz;
            const d = demoLodChunkDist(px, pz, cx, cz);
            if (fullSet.has(k)) {
              if (d > t.tDown) downs.push({k: k, d: d});
            } else if (d < t.tUp) {
              ups.push({k: k, d: d});
            }
          }
        }
        ups.sort((a, b) => a.d - b.d);
        downs.sort((a, b) => a.d - b.d);
        const pick = demoLodBudget(ups, downs, params.flipBudget);
        for (const e of pick.ups) {
          fullSet.add(e.k);
          if (count) {
            events.push({frame: i, k: e.k, dir: 'up'});
            if (!perChunk[e.k]) perChunk[e.k] = {up: 0, down: 0};
            perChunk[e.k].up++;
            total++;
          }
        }
        for (const e of pick.downs) {
          fullSet.delete(e.k);
          if (count) {
            events.push({frame: i, k: e.k, dir: 'down'});
            if (!perChunk[e.k]) perChunk[e.k] = {up: 0, down: 0};
            perChunk[e.k].down++;
            total++;
          }
        }
        if (count && pick.ups.length + pick.downs.length > batch) {
          batch = pick.ups.length + pick.downs.length;
        }
      }
      noteFull();
    }
    return batch;
  };
  if (enabled && !opts.toggleFrom) runPass(false); /* 就位趟: 静默滑入 */
  maxBatch = runPass(true); /* 计数趟(§5.2「就位、切换完成后」起算) */
  return {
    events: events,
    perChunk: perChunk,
    maxBatch: maxBatch,
    total: total,
    maxFull: maxFull,
    frames: frames.length,
    finalFull: Array.from(fullSet),
  };
}

/* ---------- 探针帧 diff(W1-2 §5.2 三个读数口径的纯函数核):
   升档 = simple→full 或 null→full(在途完成挂载帧计升); 降档 =
   full→simple; 形态消失(null) = 升档在途不计。 ---------- */

function demoLodProbeDiff(prev, curr) {
  let ups = 0;
  let downs = 0;
  const keys = new Set(Object.keys(prev || {}));
  for (const k of Object.keys(curr || {})) keys.add(k);
  for (const k of keys) {
    const a = prev[k] || null;
    const b = curr[k] || null;
    if (a === b) continue;
    if (b === 'full') ups++;
    else if (b === 'simple') downs++;
  }
  return {ups: ups, downs: downs, total: ups + downs};
}

/* ---------- 第 2 行四条文案(W1-2 §6.1 逐字, 全角标点; 开态格数 =
   R×16 换算值随槽走不写死)。不可信档名回空串(trap #2 防御)。 ---------- */

function demoLodNote(tier, params) {
  const r = (params && params.ringR) || 0;
  if (tier === 'off') return '远处简化：关——全图全细节（现状）。';
  if (tier === 'on') {
    return '远处简化：开——身边约 ' + (r * CHUNK) + ' 格内全细节，更远是粗块。';
  }
  return '';
}

function demoLodSwitchNote(n) {
  return '远处简化：切换中……（还剩 ' + n + ' 块）';
}

function demoLodSmallNote() {
  return '小图不启用远处简化——全图全细节常驻。';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {demoLodEnabled, demoLodThresholds, demoLodChunkDist,
    demoLodCeiling, demoLodResidency, demoLodBudget, demoLodScript,
    demoLodSimulate, demoLodProbeDiff, demoLodNote, demoLodSwitchNote,
    demoLodSmallNote};
}
