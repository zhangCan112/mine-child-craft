'use strict';
/* 时间预算结构缺陷复现脚本（诊断证据件，非产线测试；勿移入 test/ —— test/ 全绿纪律）
   运行: node .scratch/time-budget-audit/hazard-repro.js
   语义: 每个用例【断言通过 = 缺陷当前存在】。P2(单调守卫)/P3(跨午夜补 flush) 落地后
   对应用例会转 AssertionError，届时把本脚本改为对新行为的断言并归档。
   只依赖 js/daily-budget.js(零 DOM 纯核心) —— sync.js 是浏览器脚本, 其 init 镜像段
   以逐字节同款逻辑内联在 case2(源锚 sync.js 63-72 + main.js 68 注释的装配序)。 */
const D = require('../../js/daily-budget.js');

function memStorage() {
  const m = new Map();
  return {get: (k)=> m.has(k) ? m.get(k) : null, set: (k, v)=> m.set(k, v), remove: (k)=> m.delete(k)};
}
function mkBudgets(storage, now) {
  return D.mkDailyBudgets({now, storage,
    defs: {play: {capMs: 15 * 60 * 1000}}}); /* 默认档 15 分钟, 与 PLAY_LIMIT_DEFAULT_MIN 同 */
}
const MIN = 60 * 1000;
let ok = 0;

/* ---------- case1: 镜像回滚 —— 服务端旧 blob 覆盖本地新鲜账本(sync.js init 镜像段) ---------- */
(function case1() {
  const storage = memStorage();
  const t0 = Date.parse('2026-12-01T10:00:00');
  /* 第一步: 孩子玩了 20 分钟, 账本落本地(5s flush 节奏) */
  let clock = t0;
  const b1 = mkBudgets(storage, ()=>clock);
  b1.play.accrue(20 * MIN); b1.play.flush();
  const fresh = JSON.parse(storage.get('daily_budget_save'));
  console.log('[case1] 本地账本(孩子已玩20分钟):', JSON.stringify(fresh));

  /* 第二步: 服务端还躺着一小时前的旧镜像(推送静默失败/服务器重启的窗口期留下的 3 分钟版) */
  const staleServerBlob = {date: '2026-12-1', budgets: {play: {ms: 3 * MIN, played: 0}}};

  /* 第三步: 页面重载, SyncDB.init 的镜像回填逐字节同款: dirty 为空 → 服务端值覆盖 localStorage
     (源锚 sync.js 63-72: for(const k in blob){ if(!this.dirty.has(k)){ cache[k]=blob[k]; localStorage.setItem(k, blob[k]) } }) */
  const dirty = new Set(); /* boot 时刻恒为空 */
  const blob = {'daily_budget_save': JSON.stringify(staleServerBlob)};
  for (const k in blob) {
    if (!dirty.has(k)) storage.set(k, blob[k]); /* localStorage.setItem 同位 */
  }
  /* 第四步: setupBudgets 在 SyncDB.ready 之后才建预算(main.js 68 的防旧值序), 读到的是被回滚的账 */
  clock = t0 + 60 * 1000; /* 一分钟后孩子回来接着玩 */
  const b2 = mkBudgets(storage, ()=>clock);
  const after = b2.play.spentMs();
  console.log('[case1] 重载后孩子账本:', after / MIN, '分钟 (应为20, 实际被回滚成3 → 孩子白得17分钟)');
  if (after === 20 * MIN) throw new Error('case1 未复现: 镜像未回滚?');
  if (after !== 3 * MIN) throw new Error('case1 读到意外值: ' + after);
  ok++;
})();

/* ---------- case2: 跨午夜陈旧串 —— 午夜后不 flush, 落盘串仍停在昨天(date 不翻) ---------- */
(function case2() {
  const storage = memStorage();
  const t0 = Date.parse('2026-12-01T23:50:00');
  let clock = t0;
  const b = mkBudgets(storage, ()=>clock);
  b.play.accrue(5 * MIN); b.play.flush(); /* 23:55 最后一次 flush */
  const before = JSON.parse(storage.get('daily_budget_save'));
  /* 此后页面长活, 孩子不再进计费模式(菜单/训练营界面),
     但别的键(背包/营地档)照常 set → sync.js schedule(800ms) → push 整份 cache:
     cache 里的 daily_budget_save 串就是下面这个 12-1 的串 —— 服务端文件会被写成昨天的账
     (实证: data/progress-dv-mv0t04c0wzcinu.json 12-02 19:11 推的仍是 date:2026-12-1) */
  clock = Date.parse('2026-12-02T19:11:36'); /* 次日傍晚, 无任何预算键 flush */
  const persisted = JSON.parse(storage.get('daily_budget_save')); /* = 将被整份推上服务端的串 */
  console.log('[case2] 午夜后落盘串(将被整份上推):', JSON.stringify(persisted));
  b.play.accrue(0); /* 下次计费时 load() 才在内存里翻转(落盘串不受影响, 除非补 flush) */
  console.log('[case2] 内存真值(翻转后):', b.play.spentMs() / MIN, '分钟 · 内存日期已翻但落盘串仍是', persisted.date);
  if (persisted.date === '2026-12-2') throw new Error('case2 未复现: 落盘串已翻转?');
  if (before.date !== '2026-12-1') throw new Error('case2 意外日期: ' + before.date);
  ok++;
})();

/* ---------- case3: 按设备碎片化 —— 两本独立账互不可见(设计使然, 非缺陷复现, 只留读数) ---------- */
(function case3() {
  const kid = memStorage(), parent = memStorage();
  const clock = Date.parse('2026-12-01T20:00:00');
  const bk = mkBudgets(kid, ()=>clock), bp = mkBudgets(parent, ()=>clock);
  bk.play.accrue(25 * MIN); /* 孩子设备玩满 25 分钟 → 该设备锁定 */
  console.log('[case3] 孩子设备 blocked=', bk.play.blocked(),
      '| 家长设备同日账本=', bp.play.spentMs() / MIN, '分钟, blocked=', bp.play.blocked(),
      '→ 家长查询自己的屏永远看到 0/3 分钟');
  ok++;
})();

console.log('全部', ok, '个缺陷复现通过: 当前代码行为 = 报告 R1/R4 所述(断言通过即缺陷实锤)。');
