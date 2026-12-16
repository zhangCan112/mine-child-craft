'use strict';
/* ============================================================
   存档迁移核心 (SaveMigration) — 应用层纯核心
   ------------------------------------------------------------
   世界档随尺寸档换布局时的坐标迁移唯一权威: 档内 layout {w, d} 记
   录自身尺寸档, 每次读档对账 Δ = o(当前) − o(记录), 八个坐标键纯平
   移(x′=x+Δx, z′=z+Δz, y 不动, K=1 无换算), 其余键同引用带过, Δ=0
   返回入参本身; 全函数式, 任何 JSON 值不抛, 解析不了的条目原样保
   留不删数据(ADR 0026, 布局记录驱动的纯平移)。
   interface: SaveMigration{stamp(cur) · adv(sv, cur) · build(sv, cur)
     · ADV_KEYS} — stamp 产布局记录 {w, d}(encode 侧写档唯一出口,
     不记偏移不记比例); adv/build 是 payload → payload 纯函数(Δ≠0
     产物自带 layout = stamp(cur), 可直接落盘); ADV_KEYS 是探险档逐
     键分类表 {shift: 8 坐标键, keep: 10 非坐标键}(漂移哨兵对照面;
     keep 含饥饿三值 hunger/sat/exh——hunger-system 线并入, 2026-11-29);
     建造档只迁 edits 分桶, 无分类表
   依赖(均经全局名, 调用期解析): js/adventure-core.js 的
     advContentOffset(o 单一权威, Δ 两端都走它)/advOreKey/advOreParseKey
     (oreRegen 键形单份) — index.html 装载序: 本件在 adventure-core
     之后、两模式槽 schema 之前
   可测性: 零 THREE · 零 DOM · 加载零副作用, 有同名单测
     test/save-migration-core.test.js(160 上下文, 目标布局走参数)
   ============================================================ */

/* ---------- 对账(蓝本 §4.2): 布局记录读取与 Δ 派生 ---------- */

function layoutRec(sv) {/* 档内 layout: 合法 {w, d} 正整数 → 记录; 无/坏 → null(读作史前) */
  const r = (sv && typeof sv === 'object' && !Array.isArray(sv)) ? sv.layout : null;
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  if (!Number.isInteger(r.w) || r.w <= 0 || !Number.isInteger(r.d) || r.d <= 0) return null;
  return {w: r.w, d: r.d};
}

function offsetOf(rec) {/* o 派生(0023 决策 1, 单一权威 advContentOffset): 史前/坏记录 o=0 */
  return rec ? advContentOffset(rec.w, rec.d) : {x: 0, z: 0};
}

function migrate(sv, cur, shift) {/* 对账主体: 只认 layout 不读 _v(陷阱 4); Δ=0 返回入参本身 */
  if (sv == null || typeof sv !== 'object' || Array.isArray(sv)) return sv;
  const from = offsetOf(layoutRec(sv)); /* 档内记录 → o; 无/坏记录读作史前 o=0 */
  const to = advContentOffset(cur.w, cur.d); /* cur 是布局两数, 直派 o(o 单一权威) */
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (dx === 0 && dz === 0) return sv; /* 浸泡期零变化(R1) / 幂等(R2) */
  const out = {};
  for (const k of Object.keys(sv)) out[k] = sv[k]; /* 其余全部键同引用带过(含未知键) */
  shift(out, dx, dz);
  out.layout = {w: cur.w, d: cur.d}; /* 产物带当前布局记录(R6: 可直接落盘) */
  return out;
}

/* ---------- 逐键平移(蓝本 §4.5 表; 解析失败该条原样, 不删数据) ---------- */

function shiftPairKey(k, dx, dz) {/* 'x,y,z' → 平移键; 非整数三元组 → null(条目原样) */
  const parts = String(k).split(',');
  if (parts.length !== 3) return null;
  const x = +parts[0];
  const y = +parts[1];
  const z = +parts[2];
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return null;
  return (x + dx) + ',' + y + ',' + (z + dz);
}

function shiftEntry(e, dx, dz) {/* edits 条目 [键,值] → [平移键,值](值同引用); 坏条原样 */
  if (!Array.isArray(e) || e.length !== 2) return e;
  const nk = shiftPairKey(e[0], dx, dz);
  return nk === null ? e : [nk, e[1]];
}

function shiftEditList(list, dx, dz) {/* 一代裸数组 / 分桶内条目表 */
  return Array.isArray(list) ? list.map((e) => shiftEntry(e, dx, dz)) : list;
}

function shiftEdits(edits, dx, dz) {/* edits 三代档形: 分桶对象 | 一代裸数组(归一仍交 decode) */
  if (Array.isArray(edits)) return shiftEditList(edits, dx, dz);
  if (!edits || typeof edits !== 'object') return edits;
  const out = {};
  for (const k of Object.keys(edits)) out[k] = shiftEditList(edits[k], dx, dz);
  return out;
}

function shiftPos(p, dx, dz) {/* pos/denPos: 对象且 x、z 有限数 → 新对象加 Δ; y/yaw 不动 */
  if (!p || typeof p !== 'object') return p;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return p;
  const out = Object.assign({}, p);
  out.x = p.x + dx;
  out.z = p.z + dz;
  return out;
}

function shiftPfxKey(k, dx, dz) {/* '[前缀]x,y,z': 最后一个竖线之后是坐标段(与
  advCampfiresDecode 同形); home/town 前缀是空串 */
  if (typeof k !== 'string') return null;
  const cut = k.lastIndexOf('|') + 1;
  const nk = shiftPairKey(k.slice(cut), dx, dz);
  return nk === null ? null : k.slice(0, cut) + nk;
}

function shiftPfxList(list, dx, dz) {/* furnaces/campfires: 条目是数组 → [平移键, 值](值同引用) */
  if (!Array.isArray(list)) return list;
  return list.map((e) => {
    if (!Array.isArray(e) || e.length !== 2) return e;
    const nk = shiftPfxKey(e[0], dx, dz);
    return nk === null ? e : [nk, e[1]];
  });
}

function shiftDenMob(m, dx, dz) {/* 条目 x/z 与家锚 hx/hz 各自独立判定有限数才加 Δ; null 保持 */
  if (!m || typeof m !== 'object' || Array.isArray(m)) return m;
  const out = Object.assign({}, m); /* gi/wv/y 等索引与其余字段不动(陷阱 7) */
  if (Number.isFinite(m.x)) out.x = m.x + dx;
  if (Number.isFinite(m.z)) out.z = m.z + dz;
  if (Number.isFinite(m.hx)) out.hx = m.hx + dx;
  if (Number.isFinite(m.hz)) out.hz = m.hz + dz;
  return out;
}

function shiftDenMobs(list, dx, dz) {
  return Array.isArray(list) ? list.map((m) => shiftDenMob(m, dx, dz)) : list;
}

function shiftOreRegen(reg, dx, dz) {/* 键经 advOreParseKey 解析 → 新键 advOreKey; 值同引用 */
  if (!reg || typeof reg !== 'object' || Array.isArray(reg)) return reg;
  const out = {};
  for (const k of Object.keys(reg)) {
    const p = advOreParseKey(k); /* 全局名调用期解析: 'home:NaN-NaN-NaN' 等解析失败原样带过 */
    out[p ? advOreKey(p.scene, p.x + dx, p.y, p.z + dz) : k] = reg[k];
  }
  return out;
}

function shiftGolem(e, dx, dz) {/* 条目 x、z 是整数 → 新条目加 Δ(hp 不动, 无 y 字段) */
  if (!e || typeof e !== 'object' || Array.isArray(e)) return e;
  if (!Number.isInteger(e.x) || !Number.isInteger(e.z)) return e;
  const out = Object.assign({}, e);
  out.x = e.x + dx;
  out.z = e.z + dz;
  return out;
}

function shiftGolems(g, dx, dz) {/* {场景: [{x, z, hp}]}: 桶是数组才迁, 坏桶原样 */
  if (!g || typeof g !== 'object' || Array.isArray(g)) return g;
  const out = {};
  for (const k of Object.keys(g)) {
    const v = g[k];
    out[k] = Array.isArray(v) ? v.map((e) => shiftGolem(e, dx, dz)) : v;
  }
  return out;
}

/* 建造怪物行 {type,x,y,z,yaw}: x/z 有限数各自加 Δ, y/yaw/type 原样;
   坏条目原样带过(与 shiftDenMob 同口径)。 */
function shiftBuildMob(e, dx, dz) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return e;
  const out = Object.assign({}, e);
  if (Number.isFinite(e.x)) out.x = e.x + dx;
  if (Number.isFinite(e.z)) out.z = e.z + dz;
  return out;
}

function shiftBuildMobs(mobs, dx, dz) {/* {场景: [{type,x,y,z,yaw}]}: 桶是数组才迁, 坏桶原样 */
  if (!mobs || typeof mobs !== 'object' || Array.isArray(mobs)) return mobs;
  const out = {};
  for (const k of Object.keys(mobs)) {
    const v = mobs[k];
    out[k] = Array.isArray(v) ? v.map((e) => shiftBuildMob(e, dx, dz)) : v;
  }
  return out;
}

const SaveMigration = {
  /* encode 侧写档唯一出口: 当前布局 → 布局记录 {w, d}(不记偏移 0023 决策 1,
     不设比例字段 K=1 是决定常量 0026) */
  stamp(cur) {
    return {w: cur.w, d: cur.d};
  },
  /* 探险档: 八坐标键平移 + 史前顶层 netherEdits; 十非坐标键(map/hp/den/armor/
     dayTime/livestock/pumpkinRegen + 饥饿三值 hunger/sat/exh〔hunger-system 线
     并入, 2026-11-29〕, 后两个索引型)与未知键同引用带过 */
  adv(sv, cur) {
    return migrate(sv, cur, (out, dx, dz) => {
      out.edits = shiftEdits(sv.edits, dx, dz);
      out.pos = shiftPos(sv.pos, dx, dz);
      out.denPos = shiftPos(sv.denPos, dx, dz);
      out.furnaces = shiftPfxList(sv.furnaces, dx, dz);
      out.campfires = shiftPfxList(sv.campfires, dx, dz);
      out.denMobs = shiftDenMobs(sv.denMobs, dx, dz);
      out.oreRegen = shiftOreRegen(sv.oreRegen, dx, dz);
      out.golems = shiftGolems(sv.golems, dx, dz);
      if (Array.isArray(sv.netherEdits)) out.netherEdits = shiftEditList(sv.netherEdits, dx, dz);
    });
  },
  /* 建造档: 只迁 edits 分桶与 mobs 行(建造档不存玩家位置), scene 原样 */
  build(sv, cur) {
    return migrate(sv, cur, (out, dx, dz) => {
      out.edits = shiftEdits(sv.edits, dx, dz);
      if (sv.mobs !== undefined) out.mobs = shiftBuildMobs(sv.mobs, dx, dz);
    });
  },
  /* 探险档逐键分类表(漂移哨兵对照面, 蓝本 §2.1 逐键盘点; hunger 三键为
     hunger-system 线并入的非坐标键, 两线键并集见 ADR 0026/0030) */
  ADV_KEYS: {
    shift: ['edits', 'pos', 'furnaces', 'campfires', 'denPos', 'denMobs', 'golems', 'oreRegen'],
    keep: ['map', 'hp', 'den', 'armor', 'livestock', 'pumpkinRegen', 'dayTime',
      'hunger', 'sat', 'exh'],
  },
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SaveMigration;
}
