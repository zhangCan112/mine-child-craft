'use strict';
/* ============================================================
   DemoHostCore — 应用层(纯逻辑核心, 零 THREE 零 DOM)
   一句话职责: demo 宿主的切换决策与入口参数编解码 — 登记簿(DemoTiers)把一次
   档位点按判成 none/instant/reload 三型并算出重载后的目标 URL 状态(G10 归一),
   DemoUrl 做参数读写与退出清理; 藏住全部判定规则, 装配层(js/demo-host.js)只执行。
   interface: DEMO_SLOTS(三槽家族常量 {id,label,param}, 槽序 = 尺寸/比例/远处简化,
     U9 §7.5 G1) · DemoTiers.mk() → 登记簿{register(slotId, provider[, fixedTiers]),
     get(slotId), tiers(slotId), current(slotId, params), plan(slotId, tierId, state)} ·
     DemoUrl{get(search, name), with(search, patch), parse(search), serialize(params),
     exitHref(href)}
   依赖(均经全局名, 调用期解析): 无(纯逻辑, 零 DOM 零存储, 加载零副作用;
     经典脚本共享词法环境下以顶层 const 暴露, 文件尾带 CommonJS 导出守卫供单测)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-host-core.test.js)
   ============================================================
   契约来源: 蓝本 .scratch/world-tuning-eng/arch-tw2-demo-host.md §3(名字与签名
   在此冻结); 槽名与占位文案逐字对 U9 定稿 §7.5 G1。state 形状:
   {item: 当前主变量槽 id 或 '', busy: 切换进行中, params: DemoUrl.parse 的产物};
   plan 永不抛错、同一输入恒得同一输出(不变量 I3), reload 的 next 由装配层补写
   wtPose/wtState 后交给 DemoUrl.serialize — 故 plan 在 next 里清掉这两个参数。 */

/* 三槽家族常量: 槽序与槽名固定(不变量 I1); param 是该槽在 URL 上的参数名。 */
const DEMO_SLOTS = [
  {id: 'size', label: '尺寸', param: 'wtSize'},
  {id: 'ratio', label: '比例', param: 'wtRatio'},
  {id: 'lod', label: '远处简化', param: 'wtLod'},
];

/* 档 id 必须入口参数安全(§3.2: 进 URL 的值); 两型协议清单(§3.5)。 */
const DEMO_TIER_ID_RE = /^[a-z0-9][a-z0-9._-]*$/;
const DEMO_PROTOCOLS = ['instant', 'reload'];

const DemoTiers = {
  mk() {
    const providers = Object.create(null); /* slotId → provider */
    const fixed = Object.create(null); /* slotId → item.fixedTiers(其它槽固定档, 裁定 ③) */
    const slotOf = (slotId) => DEMO_SLOTS.find((s) => s.id === slotId) || null;

    function validate(slotId, provider, fixedTiers) {
      if (!slotOf(slotId)) {
        throw new Error('[demo-host] 未知槽 id: ' + slotId);
      }
      if (providers[slotId]) {
        throw new Error('[demo-host] 槽已接入, 一槽至多一个提供方: ' + slotId);
      }
      if (!Array.isArray(provider.tiers) || provider.tiers.length < 1) {
        throw new Error('[demo-host] tiers 须为非空数组: ' + slotId);
      }
      const seen = Object.create(null);
      for (const t of provider.tiers) {
        if (!t || !DEMO_TIER_ID_RE.test(t.id)) {
          throw new Error('[demo-host] 档 id 不合法(须匹配 ^[a-z0-9][a-z0-9._-]*$): ' + slotId);
        }
        if (seen[t.id]) {
          throw new Error('[demo-host] 档 id 重复: ' + slotId + ' / ' + t.id);
        }
        seen[t.id] = true;
      }
      if (!seen[provider.baseline]) {
        throw new Error('[demo-host] baseline 必属 tiers: ' + slotId + ' / ' + provider.baseline);
      }
      if (DEMO_PROTOCOLS.indexOf(provider.protocol) < 0) {
        throw new Error('[demo-host] protocol 须为 instant|reload: ' + slotId);
      }
      if (typeof provider.apply !== 'function') {
        throw new Error('[demo-host] apply 须为函数: ' + slotId);
      }
      const hasCapture = typeof provider.captureState === 'function';
      const hasRestore = typeof provider.restoreState === 'function';
      if (hasCapture !== hasRestore) {
        throw new Error('[demo-host] captureState 与 restoreState 须成对: ' + slotId);
      }
      if (fixedTiers != null && typeof fixedTiers !== 'object') {
        throw new Error('[demo-host] fixedTiers 须为对象或缺省: ' + slotId);
      }
    }

    function current(slotId, params) {
      const p = providers[slotId];
      if (!p) return '';
      if (typeof p.readTier === 'function') return p.readTier();
      const slot = slotOf(slotId);
      const v = params ? params[slot.param] : '';
      return typeof v === 'string' ? v : '';
    }

    /* 重载型目标 URL 状态(§3.5 时序 2): 目标槽写目标档; wtItem 指向发起槽;
       其它已接入槽按发起子项的 fixedTiers 或各自基线归一(G10, 不变量 I4);
       未接入槽与非槽参数原样保留; wtPose/wtState 由宿主重写故在此清除。 */
    function nextParams(slotId, tierId, state) {
      const next = Object.assign({}, (state && state.params) || {});
      const slot = slotOf(slotId);
      next[slot.param] = tierId;
      next.wtItem = slotId;
      delete next.wtPose;
      delete next.wtState;
      const ft = fixed[slotId] || Object.create(null);
      for (const other of DEMO_SLOTS) {
        if (other.id === slotId) continue;
        const op = providers[other.id];
        if (!op) continue; /* 未接入槽不归一, 参数原样 */
        next[other.param] = ft[other.id] !== undefined ? ft[other.id] : op.baseline;
      }
      return next;
    }

    return {
      /* 注册一个档位提供方(§3.2): 不合法即抛 [demo-host] 开头的 Error;
         第三参 fixedTiers 可选 = 子项(item)声明的其它槽固定档, mountItem 转记。 */
      register(slotId, provider, fixedTiers) {
        validate(slotId, provider, fixedTiers);
        providers[slotId] = provider;
        fixed[slotId] = (fixedTiers && typeof fixedTiers === 'object') ? fixedTiers : null;
      },
      get(slotId) {
        return providers[slotId] || null;
      },
      tiers(slotId) {
        const p = providers[slotId];
        return p ? p.tiers.slice() : [];
      },
      current,
      /* 切换决策(§3.5): 纯函数, 同一(登记簿, state, 请求)恒得同一决策(不变量 I3);
         喂垃圾输入判 none, 永不抛错。busy 判定先于档校验(切换进行中的任何请求
         都不动, 不变量 I7); 跨子项(含空壳首进)一律 reload — ①②③ 世界彼此
         不相容(WA-D3), 即时型只在「本槽是当前主变量」时原地换。 */
      plan(slotId, tierId, state) {
        const s = state && typeof state === 'object' ? state : {};
        if (!slotOf(slotId) || typeof slotId !== 'string') {
          return {kind: 'none', reason: 'unconnected'};
        }
        const p = providers[slotId];
        if (!p) return {kind: 'none', reason: 'unconnected'};
        if (s.busy) return {kind: 'none', reason: 'busy'};
        const tierIds = p.tiers.map((t) => t.id);
        if (typeof tierId !== 'string' || tierIds.indexOf(tierId) < 0) {
          return {kind: 'none', reason: 'unknown-tier'};
        }
        const cur = current(slotId, s.params);
        if (cur === tierId) return {kind: 'none', reason: 'same'};
        if (slotId === s.item && p.protocol === 'instant') {
          return {kind: 'instant', from: cur, to: tierId};
        }
        return {kind: 'reload', next: nextParams(slotId, tierId, s)};
      },
    };
  },
};

/* ---------- DemoUrl: 入口参数编解码(全纯函数, §3.6) ----------
   解析用正则不用 URLSearchParams(vm 上下文无该全局); 全程字符串级操作,
   不做 encode/decode 往返 — 未知参数字节保真(不变量 I5)。 */

function demoSplitQuery(s) {
  const raw = (s || '').replace(/^\?/, '');
  const out = [];
  if (!raw) return out;
  for (const part of raw.split('&')) {
    const i = part.indexOf('=');
    out.push(i < 0 ? {k: part, v: null} : {k: part.slice(0, i), v: part.slice(i + 1)});
  }
  return out;
}

function demoJoinQuery(parts) {
  if (!parts.length) return '';
  return '?' + parts.map((p) => (p.v === null ? p.k : p.k + '=' + p.v)).join('&');
}

const DemoUrl = {
  get(search, name) {
    const m = new RegExp('(?:^|[?&])' + name + '=([^&#]*)').exec(search || '');
    return m ? m[1] : '';
  },
  /* patch: 值 null/undefined = 删除; 否则替换首处或追加(其余保序)。 */
  with(search, patch) {
    const parts = demoSplitQuery(search);
    for (const name of Object.keys(patch)) {
      const v = patch[name];
      if (v === null || v === undefined) {
        const i = parts.findIndex((p) => p.k === name);
        if (i >= 0) parts.splice(i, 1);
        continue;
      }
      const hit = parts.find((p) => p.k === name);
      if (hit) hit.v = String(v);
      else parts.push({k: name, v: String(v)});
    }
    return demoJoinQuery(parts);
  },
  parse(search) {
    const obj = {};
    for (const p of demoSplitQuery(search)) {
      if (!(p.k in obj)) obj[p.k] = p.v === null ? '' : p.v;
    }
    return obj;
  },
  serialize(params) {
    const keys = Object.keys(params || {});
    if (!keys.length) return '';
    return '?' + keys.map((k) => k + '=' + params[k]).join('&');
  },
  /* 退出 demo: 去掉全部 wt* 参数(含 wtSize — 不带走会让孩子路径跑在非默认
     尺寸上), 其余参数原样保序(§3.6)。 */
  exitHref(href) {
    const h = href || '';
    const i = h.indexOf('?');
    if (i < 0) return h;
    const rest = demoSplitQuery(h.slice(i)).filter((p) => !/^wt/.test(p.k));
    return h.slice(0, i) + demoJoinQuery(rest);
  },
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {DEMO_SLOTS, DemoTiers, DemoUrl};
}
