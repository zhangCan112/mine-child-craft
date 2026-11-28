'use strict';
/* demo 存档隔离钉测 — node --test (零依赖)
   运行: node --test test/demo-host-isolation.test.js
   判据(蓝本 §4.6 第一形态 + §4.3): 同一个内存 localStorage 对象贯穿两个
   vm 会话 — 会话一(无参数)全链装载、等 SyncDB.ready、记下键集与每个键的
   值(夹具先预置哨兵键); 会话二(?wtDemo=1)带同一个 localStorage 与录制型
   fetch 全链装载 → 触发宿主 onload 进 demo → 挂内联自测提供方 → 一次即时型
   切换、算一次重载型 URL(不真重载)→ 触发 pagehide。断言四件: 键集相同、
   每个键的值逐字节相同、fetch 调用清单零 /id 零 /progress、写入落
   WT_DEV_STORE(阳性对照)。**不以 SYNC_KEYS.length === 0 为判据**(全链装载
   下隔离开时是 3 个直调键 — daily-budget 与 camp-rotation 的顶层直调注册,
   无消费方, 蓝本 §4.3)。
   有牙自证: 把 js/sync.js 源串里判定行的「|| WT_DEMO」析取项删掉再装一遍
   (codeOverrides 换源), 同样的操作会让写入落进真 localStorage、会让 /id
   被请求 — 证明断言不是空转; 且宿主的响亮失败核拒绝建 chrome。
   红绿形态: 红 → 绿。改前的红因: 第一条断言不依赖宿主(装载到 js/sync.js
   即看 fetch 记录), W2-02 改前 ?wtDemo=1 下 /id 被请求 — AssertionError。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const {mkBoot} = require('./helpers/demo-boot.js');

const ROOT = path.join(__dirname, '..');

/* Node 域直读内存 localStorage: 排序后的「(键, 值)」对列表 — 逐字节口径 */
function snapshot(mem) {
  const keys = [...mem.keys()].sort();
  return keys.map((k) => [k, mem.get(k)]);
}
/* microtask 排空(SyncDB.ready 之后的回填等 then 链) */
async function drain() {
  for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
}

/* 内联自测提供方(蓝本 §3.8 的测试文件内联份): 即时切一次 + 重载算一次 URL */
const SELFTEST_SRC = `
DemoHost.registerProvider('ratio', {
  tiers: [{id: 't1', label: '甲'}, {id: 't2', label: '乙'}],
  baseline: 't1', protocol: 'instant', apply: function() {},
});
DemoHost.registerProvider('lod', {
  tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}],
  baseline: 'near', protocol: 'reload', apply: function() {},
  captureState: function() { return 'iso-token'; }, restoreState: function() {},
});
DemoHost.requestTier('ratio', 't2');
DemoHost.requestTier('lod', 'far');
`;

test('T3 隔离: demo 会话前后真实存档键逐字节不变; 零 /id 零 /progress; 写入落 WT_DEV_STORE(阳性对照)', async () => {
  const mem = new Map();
  mem.set('sentinel_keep', 'keep-me-bytes'); /* 哨兵键: 「前」永远非空集 */
  /* 会话一: 无参数全链装载, 等 SyncDB.ready, 记「前」 */
  const s1 = mkBoot({localStorage: mem});
  s1.load();
  assert.ok(s1.fetches.some((f) => f.url.indexOf('/id') === 0), '无参数会话发 /id(基线行为仍在)');
  await vmReady(s1);
  await drain();
  const before = snapshot(mem);
  assert.ok(before.length >= 1, '「前」快照非空(哨兵在)');

  /* 会话二: 同一个 mem, ?wtDemo=1 — 装载期就判隔离(fetch 记录看 js/sync.js 的 init) */
  const s2 = mkBoot({search: '?wtDemo=1&wtItem=ratio&foo=bar', localStorage: mem});
  s2.load();
  assert.strictEqual(s2.fetches.filter((f) => f.url.indexOf('/id') === 0).length, 0,
      'demo 会话零 /id(SyncDB.init 装载期旁路)');
  assert.strictEqual(s2.fetches.filter((f) => f.url.indexOf('/progress') === 0).length, 0,
      'demo 会话零 /progress');
  s2.deliver(s2.injected[0]);
  s2.deliver(s2.injected[1]);
  s2.deliver(s2.injected[2]);
  s2.injected[2].onload();
  assert.strictEqual(s2.probe('MODES.cur ? MODES.cur.id : null'), 'demo', '进 demo');
  s2.run('selftest.js', SELFTEST_SRC); /* 即时切一次 + 重载算一次 URL(录制, 不真跳) */
  assert.strictEqual(s2.replaces.length, 1, '重载型恰一次 replace(不真重载)');
  s2.fire('pagehide'); /* 关页兜底存档路径 */
  await drain();
  assert.strictEqual(s2.probe('WT_DEV_SYNC'), true, '隔离判定为真');
  /* 阳性对照: 写入确实发生且落在内存表, 没进 localStorage */
  s2.run('write-probe.js', 'SyncDB.set("iso_probe_key", "iso-probe-value");');
  assert.strictEqual(mem.has('iso_probe_key'), false, '写入没进真 localStorage');
  assert.strictEqual(s2.probe('WT_DEV_STORE["iso_probe_key"]'), 'iso-probe-value',
      '写入落在 WT_DEV_STORE(阳性对照 — 隔离不是「没写」, 是「写别处」)');
  /* 判据核心: 键集与每个键的值逐字节不变 */
  const after = snapshot(mem);
  assert.deepStrictEqual(after, before,
      'demo 会话前后真实存档键逐字节不变(键集 + 每键值)');
  assert.strictEqual(s2.fetches.filter((f) => f.url.indexOf('/progress') === 0).length, 0,
      '全程(含 pagehide 的 push)零 /progress');
});

/* vm 域等待 SyncDB.ready(Node 侧 await vm 域 Promise) */
async function vmReady(b) {
  await vm.runInContext('SyncDB.ready', b.ctx);
}

test('T3 自证(有牙): 删掉判定行的 || WT_DEMO 析取项后, 同样操作写进真 localStorage 且 /id 被请求; 宿主响亮失败拒建 chrome', async () => {
  const syncSrc = fs.readFileSync(path.join(ROOT, 'js/sync.js'), 'utf8');
  /* W4-00 变异串脱钩(拆解 §2.3): 判定行第一项常量化(WT_SIZE !== WT_PROD_SIZE)后,
     整行匹配会落空——变异只认析取项「 || WT_DEMO」, 对常量化前后两态判定行都生效 */
  const mutated = syncSrc.replace(' || WT_DEMO', '');
  assert.notStrictEqual(mutated, syncSrc, '变异应实际生效(析取项确实存在)');
  const mem = new Map();
  mem.set('sentinel_keep', 'keep-me-bytes');
  const s = mkBoot({search: '?wtDemo=1', localStorage: mem,
    codeOverrides: {'js/sync.js': mutated}});
  s.load();
  assert.ok(s.fetches.some((f) => f.url.indexOf('/id') === 0),
      '变异后 /id 被请求(判定面被改坏在装载期就暴露)');
  s.deliver(s.injected[0]);
  s.deliver(s.injected[1]);
  s.deliver(s.injected[2]);
  s.injected[2].onload();
  /* 响亮失败: WT_DEV_SYNC !== true → 不建 chrome、不进子项, 退回正常启动 */
  const chromeExists = s.probe(
      '(function(){ var kids = document.body.children; for (var i = 0; i < kids.length; i++) ' +
      '{ if (kids[i].id === "demoChrome") return true; } return false; })()');
  assert.strictEqual(chromeExists, false, '响亮失败不建 chrome');
  const blockedShown = s.probe(
      '(function(){ var kids = document.body.children; for (var i = 0; i < kids.length; i++) ' +
      '{ if (kids[i].id === "demoBlocked") return true; } return false; })()');
  assert.strictEqual(blockedShown, true, '响亮失败的报红元素可见');
  assert.strictEqual(s.probe('MODES.cur ? MODES.cur.id : null'), 'arena',
      '响亮失败退回正常启动(竞技场背景 + 主菜单, 不落无模式空页)');
  /* 写面破防: set 直写真 localStorage(变异下隔离失效) */
  s.run('write-probe.js', 'SyncDB.set("iso_probe_key", "iso-probe-value");');
  assert.strictEqual(mem.get('iso_probe_key'), 'iso-probe-value',
      '变异下写入落进真 localStorage — 判据(逐字节不变)不是空转');
});
