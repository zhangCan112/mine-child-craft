'use strict';
/* demo 宿主装配测试 — node --test (零依赖)
   运行: node --test test/demo-host.test.js
   对应模块: js/demo-host.js(THREE/DOM 装配, 蓝本 §2.5 访客启动时序)。
   装具: test/helpers/demo-boot.js(带参全链引导, vm 上下文每用例新建;
   「脚本什么时候到」由测试显式推进 — 装载 main.js 看注入记录, 代浏览器
   执行 js/demo-host.js, 手动触发 onload/onerror)。
   覆盖面(蓝本 §6.3):
   T1 进入 — ?wtDemo=1 装到 js/main.js: 注入恰一个 <script>(src =
     js/demo-host.js, async = false), 此刻 MODES.cur 是 null(竞技场没建);
     对照组(同装具无参数): 零注入、init() 同步跑完、MODES.cur.id === 'arena'。
   T2 接管与退回 — 装具代浏览器执行 js/demo-host.js 后 typeof bootOverride ===
     'function'; 触发 onload → init() → MODES.cur.id === 'demo'; switchMode
     零调用(竞技场不是「建了再被盖掉」); #overlay 与 #score 的 display 为
     none; Input.setActions 收到 []。另一会话触发 onerror → init() 被调、
     MODES.cur.id === 'arena'(退回正常启动)。
   T4 三槽占位 — #demoChrome 下 [data-slot] 恰 3 个、序 = size/ratio/lod;
     每槽文案含「未接入」、按钮全部 disabled、带 .demo-slot-off(蓝本 §3.4)。
   T5 注册可切 — 内联自测提供方经真实装配: registerProvider 后该槽段数 =
     tiers.length、不再 disabled(不变量 I2); 即时型 requestTier → apply 的
     实参序列、.demo-seg-cur 跟着走、第 2 行文案变; 重载型 → location.replace
     收到的 URL 解析回 wtItem/wtLod/wtPose、未知参数字节不变(不变量 I5);
     拿该 URL 新开一个 vm → 落到所选档、站位恢复(不变量 I6); apply 抛错 →
     状态行「切换失败」、高亮回滚(不变量 I8); 切换中再请求 → busy(不变量
     I7); exit() → URL 零 wt*(含 wtSize)、其余参数原样(蓝本 §3.6)。
   红绿形态: 红 → 绿。红基线: 宿主文件缺席 — 注入记录存在但 deliver 执行
   不到文件(readFileSync 抛 ENOENT 属装具炸, 如实标), 行为断言一律先
   assert.ok / assert.equal(typeof …) 保持 AssertionError 形态。 */
const test = require('node:test');
const assert = require('node:assert');

const {mkBoot} = require('./helpers/demo-boot.js');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');

/* 布好观察桩再接管: 竞技场 init 计数(switchMode 零调用的判据)、
   Input.setActions 实参记录 — 只包计数不换实现, 装配路径原样 */
const SPY_SRC = `
var arenaInitCalls = 0;
var origArenaInit = MODES.arena.init;
MODES.arena.init = function() { arenaInitCalls++; origArenaInit.call(MODES.arena); };
var lastActions = 'unset';
var origSetActions = Input.setActions.bind(Input);
Input.setActions = function(list) { lastActions = list; origSetActions(list); };
`;

/* DOM 收集(装具的 mkEl 无 querySelectorAll): 从根走 children 收集
   [data-slot] 槽与其内按钮的纯数据快照 — 只走标准 DOM 面(children/
   dataset/classList/disabled/textContent) */
const COLLECT_SRC = `
function demoCollectChrome(rootId) {
  var out = {root: null, slots: []};
  var root = document.getElementById(rootId);
  if (!root) return out;
  out.root = {id: root.id, kids: root.children.length};
  (function walk(el) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.dataset && c.dataset.slot) {
        var btns = [];
        (function walkBtn(n) {
          var kk = n.children;
          for (var j = 0; j < kk.length; j++) {
            var b = kk[j];
            if (b.tag === 'button') {
              btns.push({tier: (b.dataset && b.dataset.tier) || '',
                text: String(b.textContent || ''), disabled: !!b.disabled,
                cls: String(b.className || '')});
            }
            walkBtn(b);
          }
        })(c);
        out.slots.push({slot: c.dataset.slot,
          off: c.classList.contains('demo-slot-off'),
          text: String(c.textContent || ''), btns: btns});
      }
      walk(c);
    }
  })(root);
  return out;
}
function demoSeg(rootId, slot, tier) {
  var root = document.getElementById(rootId);
  if (!root) return null;
  var hit = null;
  (function walk(el) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.dataset && c.dataset.slot === slot && c.dataset && c.dataset.slot) {
        (function walkSeg(n) {
          var kk = n.children;
          for (var j = 0; j < kk.length; j++) {
            var b = kk[j];
            if (b.dataset && b.dataset.tier === tier) hit = {cls: String(b.className || ''), disabled: !!b.disabled};
            walkSeg(b);
          }
        })(c);
      }
      walk(c);
    }
  })(root);
  return hit;
}
`;

function bootDemo(search, opts) {
  const b = mkBoot(Object.assign({search: search || '?wtDemo=1'}, opts || {}));
  b.load();
  b.run('spy-setup.js', SPY_SRC);
  b.run('collect-setup.js', COLLECT_SRC);
  return b;
}
/* 装具代浏览器: 按清单序执行三条注入脚本(core → registry → 入口), 入口
   onload 触发 init() — main.js 的 onload 挂在末项 */
function deliverOnload(b) {
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
}

/* ---------- T1 进入 ---------- */

test('T1 进入: ?wtDemo=1 注入恰三条宿主脚本(清单序 core/registry/host, 末项 async=false)且竞技场未建; 对照组无参数零注入进竞技场', () => {
  const b = mkBoot({search: '?wtDemo=1'});
  b.load();
  assert.strictEqual(b.injected.length, 3, '注入恰三条(清单): 实得 ' + b.injected.length);
  assert.deepStrictEqual(b.injected.map((el) => el.src),
      ['js/demo-host-core.js', 'js/demo-record-registry.js', 'js/demo-host.js'],
      '清单序 = 纯核心 → 记录表清单 → 入口(装载序即依赖序)');
  assert.strictEqual(b.injected[2].async, false, '末项(入口)async=false: 同批按插入序执行');
  assert.strictEqual(b.probe('typeof MODES !== "undefined" && MODES.cur ? MODES.cur.id : null'), null,
      '此刻 MODES.cur 是 null(竞技场没建)');
  /* 对照组: 同装具、无参数 — 零注入、init 同步跑完 */
  const plain = mkBoot({});
  plain.load();
  assert.strictEqual(plain.injected.length, 0, '无参数路径零注入');
  assert.strictEqual(plain.probe('MODES.cur ? MODES.cur.id : null'), 'arena',
      '无参数 init() 同步跑完进竞技场(路径与从前逐字相同)');
});

/* ---------- T2 接管与退回 ---------- */

test('T2 接管: onload → init 走 bootOverride 进 demo; 竞技场零建; #overlay/#score 隐藏; setActions([])', () => {
  const b = bootDemo();
  deliverOnload(b);
  assert.strictEqual(b.probe('MODES.cur ? MODES.cur.id : null'), 'demo', '接管启动进 demo');
  assert.strictEqual(b.probe('arenaInitCalls'), 0, 'switchMode 零调用(竞技场不是建了再被盖掉)');
  const actions = b.probe('Array.isArray(lastActions) ? lastActions.length : lastActions');
  assert.strictEqual(actions, 0, 'Input.setActions 收到 [](不是 null — null 会藏掉整个触控件)');
  assert.strictEqual(b.probe('document.getElementById("overlay").style.display'), 'none',
      '#overlay 藏回(全屏遮罩不可寄生)');
  assert.strictEqual(b.probe('document.getElementById("score").style.display'), 'none',
      '#score 不显示(宿主 chrome 取 score none, 票面要求 11)');
});

test('T2 前半: 宿主脚本顶层写 bootOverride(装具代浏览器按序执行三条后, onload 之前)', () => {
  const b = bootDemo();
  for (const el of b.injected) b.deliver(el);
  assert.strictEqual(b.probe('typeof bootOverride'), 'function',
      'demo-host.js 顶层把 demoBoot 赋给 bootOverride');
  assert.strictEqual(b.probe('MODES.cur ? MODES.cur.id : null'), null,
      'onload 之前 init 未跑');
});

test('T2 退回: 入口装载失败(onerror)→ init() 被调, 退回正常启动进竞技场(不卡加载屏)', () => {
  const b = bootDemo();
  /* 装载失败 = 入口脚本没执行(bootOverride 未被赋值): 只 deliver 前两项,
     入口不执行直接 onerror — 退回后必须是无参的正常启动 */
  b.deliver(b.injected[0]);
  b.deliver(b.injected[1]);
  assert.strictEqual(b.probe('bootOverride'), null,
      '入口未执行, bootOverride 仍是缺省 null');
  b.injected[2].onerror();
  assert.strictEqual(b.probe('MODES.cur ? MODES.cur.id : null'), 'arena',
      'onerror 退回 init(): 竞技场照常建, 游戏照常可玩');
});

/* ---------- T4 三槽占位 ---------- */

test('T4 三槽占位: [data-slot] 恰 3 个序 size/ratio/lod, 每槽「未接入」且按钮 disabled 带 demo-slot-off', () => {
  const b = bootDemo();
  deliverOnload(b);
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  assert.ok(chrome.root, '进入 demo 后 #demoChrome 在位');
  assert.strictEqual(chrome.slots.length, 3, '[data-slot] 恰 3 个: 实得 ' + chrome.slots.length);
  assert.deepStrictEqual(chrome.slots.map((s) => s.slot), ['size', 'ratio', 'lod'],
      '槽序 = 尺寸/比例/远处简化(不变量 I1, U9 §7.5 G1)');
  for (const s of chrome.slots) {
    assert.strictEqual(s.btns.length, 1, '槽 ' + s.slot + ' 占位态恰一个按钮');
    assert.ok(s.btns[0].text.indexOf('未接入') >= 0, '槽 ' + s.slot + ' 文案含「未接入」');
    assert.strictEqual(s.btns[0].disabled, true, '槽 ' + s.slot + ' 按钮不可点');
    assert.strictEqual(s.off, true, '槽 ' + s.slot + ' 带 demo-slot-off(虚线占位态)');
  }
});

/* ---------- T5 注册可切 ---------- */

/* 内联自测提供方(蓝本 §3.8 的「测试文件内联(永久)」那一份):
   比例槽即时型 + 远处简化槽重载型, 记录调用序列供断言 */
const MOUNT_PROVIDERS_SRC = `
var inlineApplyCalls = [];
var inlineNoteCalls = 0;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 't1', label: '甲档'}, {id: 't2', label: '乙档'}],
  baseline: 't1',
  protocol: 'instant',
  apply: function(tierId) { inlineApplyCalls.push(tierId); },
  note: function(tierId) { inlineNoteCalls++; return 'inline note ' + tierId; },
});
DemoHost.registerProvider('lod', {
  tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}],
  baseline: 'near',
  protocol: 'reload',
  apply: function() {},
  captureState: function() { return 'token-1'; },
  restoreState: function() {},
});
`;

test('T5 注册: 槽由占位变分段 — 段数 = tiers.length、不再 disabled、不再 demo-slot-off(不变量 I2)', () => {
  const b = bootDemo();
  deliverOnload(b);
  b.run('mount-providers.js', MOUNT_PROVIDERS_SRC);
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const ratio = chrome.slots.find((s) => s.slot === 'ratio');
  const lod = chrome.slots.find((s) => s.slot === 'lod');
  assert.ok(ratio, '比例槽在位');
  assert.strictEqual(ratio.btns.length, 2, '段数 = tiers.length');
  assert.strictEqual(ratio.off, false, '不再带 demo-slot-off(原位转换, 不是刷新后才有)');
  assert.strictEqual(ratio.btns[0].disabled, false, '分段可点');
  assert.ok(ratio.btns[0].cls.indexOf('demo-seg-cur') >= 0, '当前档(基线 t1)高亮');
  assert.ok(lod, '远处简化槽在位');
  assert.strictEqual(lod.btns.length, 2, '重载型槽同样变分段');
});

test('T5 即时型: requestTier → apply 实参序列、.demo-seg-cur 跟走、第 2 行文案随 note 变', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio'); /* 主变量是 ratio — 即时型只在主变量槽原地换 */
  deliverOnload(b);
  b.run('mount-providers.js', MOUNT_PROVIDERS_SRC);
  b.run('request.js', 'DemoHost.requestTier("ratio", "t2");');
  assert.deepStrictEqual(b.probe('inlineApplyCalls'), ['t2'], 'apply 收到目标档');
  const seg = b.probe('demoSeg("demoChrome", "ratio", "t2")');
  assert.ok(seg, '目标段在位');
  assert.ok(seg.cls.indexOf('demo-seg-cur') >= 0, '高亮跟到 t2');
  const caption = b.probe('String(document.getElementById("demoCaption").textContent || "")');
  assert.strictEqual(caption, 'inline note t2', '第 2 行文案随 note 变');
  /* same 档不动 */
  b.run('request-same.js', 'DemoHost.requestTier("ratio", "t2");');
  assert.deepStrictEqual(b.probe('inlineApplyCalls'), ['t2'], '已是该档 → none/same, apply 不再调');
});

test('T5 重载型: location.replace 的 URL 解析回 wtItem/wtLod/wtState 与 wtPose 站位, 未知参数字节不变', () => {
  const b = bootDemo('?wtDemo=1&foo=bar');
  deliverOnload(b);
  b.run('set-pose.js', 'pos.x = 12.5; pos.y = 25; pos.z = 30.5; yaw = 85; pitch = 5;');
  b.run('mount-providers.js', MOUNT_PROVIDERS_SRC);
  b.run('request-lod.js', 'DemoHost.requestTier("lod", "far");');
  assert.strictEqual(b.replaces.length, 1, '重载型恰一次 location.replace');
  const url = b.replaces[0];
  assert.ok(url.indexOf('wtItem=lod') >= 0, 'URL 带 wtItem=lod: ' + url);
  assert.ok(url.indexOf('wtLod=far') >= 0, 'URL 带 wtLod=far');
  assert.ok(url.indexOf('wtPose=12.5,25,30.5,85,5') >= 0, 'URL 带 wtPose 站位');
  assert.ok(url.indexOf('wtState=token-1') >= 0, 'URL 带 wtState 令牌(captureState 的产物)');
  assert.ok(url.indexOf('foo=bar') >= 0, '未知参数字节不变(不变量 I5)');
  assert.ok(url.indexOf('wtRatio=t1') >= 0,
      '其它已接入槽按 G10 归一(比例槽回基线 t1 — 单一主变量, 不变量 I4)');
});

test('T5 模拟重载: 拿该 URL 新开会话 → 落到所选档、站位恢复、wtItem 命中的子项被进场(不变量 I6)', () => {
  const b = bootDemo('?wtDemo=1&foo=bar');
  deliverOnload(b);
  b.run('set-pose.js', 'pos.x = 12.5; pos.y = 25; pos.z = 30.5; yaw = 85; pitch = 5;');
  b.run('mount-providers.js', MOUNT_PROVIDERS_SRC);
  b.run('request-lod.js', 'DemoHost.requestTier("lod", "far");');
  const q = b.replaces[0].slice(b.replaces[0].indexOf('?'));
  /* 新会话: 同一 URL 重载; 用 mountItem 挂真实子项(带 enter 计数) */
  const b2 = bootDemo(q);
  deliverOnload(b2);
  b2.run('mount-item.js', `
var enterCalls = 0;
var enterTier = null;
DemoHost.mountItem({slot: 'lod', title: '自测远处简化',
  provider: {tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near',
    protocol: 'reload', apply: function() {}, captureState: function() { return null; }, restoreState: function() {}},
  enter: function(ctx) { enterCalls++; enterTier = ctx.tier; }, exit: function() {},
  bookmarks: [], columns: {}});
`);
  assert.strictEqual(b2.probe('enterCalls'), 1, 'wtItem=lod 命中 → 立即 enter(时序无关性)');
  assert.strictEqual(b2.probe('enterTier'), 'far', 'enter 的 ctx.tier = 所选档');
  const seg = b2.probe('demoSeg("demoChrome", "lod", "far")');
  assert.ok(seg && seg.cls.indexOf('demo-seg-cur') >= 0, '落到所选档(高亮)');
  const pose = b2.probe('[pos.x, pos.y, pos.z, yaw, pitch]');
  assert.deepStrictEqual(pose, [12.5, 25, 30.5, 85, 5], '站位经 wtPose + ModeKit.spawn 恢复');
  assert.strictEqual(b2.probe('MODES.cur ? MODES.cur.id : null'), 'demo', '新会话同样进 demo');
});

test('T5 busy(不变量 I7): 切换进行中再请求 → none/busy, apply 不重复调', async () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio'); /* 主变量是 ratio — 即时型切换前提 */
  deliverOnload(b);
  b.run('mount-async.js', `
var applyCalls = [];
var resolveApply = null;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}],
  baseline: 'a', protocol: 'instant',
  apply: function(t) { applyCalls.push(t); return new Promise(function(res) { resolveApply = res; }); },
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.deepStrictEqual(b.probe('applyCalls'), ['b'], '第一次请求 apply 已发起(Promise 未决)');
  b.run('request-again.js', 'DemoHost.requestTier("ratio", "a");');
  assert.deepStrictEqual(b.probe('applyCalls'), ['b'], '切换中再请求被 busy 拒, apply 不重复');
  b.run('resolve.js', 'resolveApply();');
  await new Promise((r) => setImmediate(r)); /* 解冻回调是 microtask, 排空后再发下次请求 */
  b.run('request-after.js', 'DemoHost.requestTier("ratio", "a");');
  assert.deepStrictEqual(b.probe('applyCalls'), ['b', 'a'], '解冻后可再切');
});

test('T5 失败回滚(不变量 I8): apply 抛错 → 状态行「切换失败」、高亮回滚、apply(from) 复原一次、不重试', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio'); /* 主变量是 ratio — 即时型切换前提 */
  deliverOnload(b);
  b.run('mount-fail.js', `
var failCalls = [];
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}],
  baseline: 'a', protocol: 'instant',
  apply: function(t) { failCalls.push(t); if (t === 'b') throw new Error('boom'); },
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.deepStrictEqual(b.probe('failCalls'), ['b', 'a'],
      'apply(b) 抛错后宿主尝试 apply(from=a) 复原, 恰一次不重试');
  const status = b.probe('String(document.getElementById("demoStatus").textContent || "")');
  assert.ok(status.indexOf('切换失败') >= 0, '状态行报「切换失败」: ' + JSON.stringify(status));
  const seg = b.probe('demoSeg("demoChrome", "ratio", "a")');
  assert.ok(seg && seg.cls.indexOf('demo-seg-cur') >= 0, '高亮回到切换前(a)');
  const segB = b.probe('demoSeg("demoChrome", "ratio", "b")');
  assert.ok(segB && segB.cls.indexOf('demo-seg-cur') < 0, 'b 不再高亮');
  /* 失败后 busy 已释放: 可再次发起(请求非当前档 b → apply(b) 又失败又复原一次) */
  b.run('request-retry.js', 'DemoHost.requestTier("ratio", "b");');
  assert.deepStrictEqual(b.probe('failCalls'), ['b', 'a', 'b', 'a'],
      'busy 已释放, 再请求照常发起; 每次失败都恰复原一次、不重试');
});

test('T5 exit: URL 去掉全部 wt* 参数(含 wtSize), 其余参数原样保留', () => {
  const b = bootDemo('?wtDemo=1&wtSize=320&foo=bar&wtItem=ratio');
  deliverOnload(b);
  assert.strictEqual(b.replaces.length, 0, '进入与挂载不触发 replace');
  b.run('exit.js', 'DemoHost.exit();');
  assert.strictEqual(b.replaces.length, 1, 'exit 恰一次 location.replace');
  const url = b.replaces[0];
  assert.strictEqual(url.indexOf('wt'), -1, 'URL 零 wt*(含 wtSize — 不带走会让孩子路径跑非默认尺寸): ' + url);
  assert.ok(url.indexOf('foo=bar') >= 0, '其余参数原样保留');
});

/* ---------- W2-04 加厚(切换协议完备, 蓝本 §7 卡表) ---------- */

/* 书签条(item.bookmarks, 蓝本 §5.1 G3: 点书签观察机位与人物站位一起就位 —
   就位机制归子项, 宿主渲染 button.demo-bm[data-bm] 与当前站高亮 .demo-bm-cur) */

const MOUNT_BOOKMARK_ITEM_SRC = `
var bmApplyCalls = [];
DemoHost.mountItem({slot: 'ratio', title: '书签自测',
  provider: {tiers: [{id: 't1', label: '甲'}, {id: 't2', label: '乙'}], baseline: 't1',
    protocol: 'instant', apply: function() {}},
  enter: function() {}, exit: function() {},
  bookmarks: [
    {id: 'bm1', label: '全景', apply: function() { bmApplyCalls.push('bm1'); }},
    {id: 'bm2', label: '门洞', apply: function() { bmApplyCalls.push('bm2'); }},
  ],
  columns: {read1: '', read2: ''}});
`;

test('W2-04 书签条: bookmarks 渲染 button.demo-bm[data-bm], 点按 apply 就位且当前站高亮迁移(G3)', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('mount-bm.js', MOUNT_BOOKMARK_ITEM_SRC);
  const collectBm = '(function(){ var out = []; ' +
      '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
      'if (k[i].dataset && k[i].dataset.bm) out.push({bm: k[i].dataset.bm, ' +
      'text: String(k[i].textContent || ""), cur: k[i].classList.contains("demo-bm-cur"), ' +
      'btn: k[i].tag === "button"}); walk(k[i]); } })(document.getElementById("demoChrome")); return out; })()';
  const bms = b.probe(collectBm);
  assert.deepStrictEqual(bms.map((x) => x.bm), ['bm1', 'bm2'], '书签序 = item.bookmarks 序');
  assert.strictEqual(bms[0].text, '全景', '书签文案 = label');
  for (const x of bms) assert.ok(x.btn, '书签是 <button>(焦点可达)');
  /* 点 bm2: apply 就位 + 高亮迁移 */
  b.run('click-bm2.js', '(function(){ var out = []; ' +
      '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
      'if (k[i].dataset && k[i].dataset.bm === "bm2") out.push(k[i]); walk(k[i]); } })' +
      '(document.getElementById("demoChrome")); out[0].onclick(); })()');
  assert.deepStrictEqual(b.probe('bmApplyCalls'), ['bm2'], '点书签 → apply 被调(就位机制归子项)');
  const after = b.probe(collectBm);
  assert.strictEqual(after[1].cur, true, '当前站 bm2 高亮');
  assert.strictEqual(after[0].cur, false, 'bm1 不再高亮');
  /* 点回 bm1: 高亮迁移回来 */
  b.run('click-bm1.js', '(function(){ var out = []; ' +
      '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
      'if (k[i].dataset && k[i].dataset.bm === "bm1") out.push(k[i]); walk(k[i]); } })' +
      '(document.getElementById("demoChrome")); out[0].onclick(); })()');
  const back = b.probe(collectBm);
  assert.strictEqual(back[0].cur, true, '高亮迁回 bm1');
  assert.deepStrictEqual(b.probe('bmApplyCalls'), ['bm2', 'bm1'], '两次点按各就位一次');
});

test('W2-04 桌面放锁: 异步即时型发起时 exitPointerLock 恰一次(不弹面板); 同步 apply 不放锁(蓝本 §2.6)', async () => {
  /* 自证哨兵先行: 装具记录面有牙 — vm 里手动放锁, 记录面必 +1(排除「记录面坏了导致恒红」) */
  const b3 = bootDemo('?wtDemo=1');
  deliverOnload(b3);
  b3.run('probe-exit-lock.js', 'document.exitPointerLock();');
  assert.strictEqual(b3.exitLocks.length, 1, '自证: 装具 exitPointerLock 记录面有牙');
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('mount-async.js', `
var resolveApply = null;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function() { return new Promise(function(res) { resolveApply = res; }); },
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.strictEqual(b.exitLocks.length, 1, '异步切换发起时放锁恰一次(切完停在光标态)');
  b.run('resolve.js', 'resolveApply();');
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(b.exitLocks.length, 1, '解冻不重复放锁');
  assert.strictEqual(b.probe('String(document.getElementById("demoPanel").style.display)'), 'none',
      '放锁不弹面板(区别于 Esc)');
  /* 对照: 同步 apply 不放锁 */
  const b2 = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b2);
  b2.run('mount-sync.js', `
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function() {},
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.strictEqual(b2.exitLocks.length, 0, '同步 apply 单任务完成, 不放锁');
});

test('W2-04 切换中文案与阈值: 状态行含「切换中…」文案与 DEMO_SWITCH_LABEL_MS=1000(源文本级; 真机时机归 W2-06 人腿)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'demo-host.js'), 'utf8');
  assert.ok(src.includes('切换中…'), '实现含「切换中…」状态文案(U9 §7.4: 超过 1 秒才出)');
  assert.ok(/DEMO_SWITCH_LABEL_MS\s*=\s*1000/.test(src),
      '出现阈值常量 DEMO_SWITCH_LABEL_MS = 1000(U9 §7.4)');
  assert.ok(!src.includes('localStorage') && !src.includes('fetch('),
      '源文本卫生复查(I10 随卡重扫)');
});

test('W2-04 重载型越界不恢复: wtPose 出世界坐标界 → 不落 ModeKit.spawn(停在默认位)', () => {
  /* 对照会话: 同 URL 不带 wtPose 的默认位(不硬编码装具初值, 对照判据) */
  const bD = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(bD);
  const dflt = bD.probe('[pos.x, pos.y, pos.z, yaw, pitch]');
  /* x = -5 出左界(世界坐标 0..WORLD_W); 越界则整条不恢复(连带朝向), 停默认位 */
  const b = bootDemo('?wtDemo=1&wtItem=ratio&wtPose=-5,25,30.5,85,5');
  deliverOnload(b);
  const pose = b.probe('[pos.x, pos.y, pos.z, yaw, pitch]');
  assert.notDeepStrictEqual(pose, [-5, 25, 30.5, 85, 5], '越界 wtPose 整条不落');
  assert.deepStrictEqual(pose, dflt, '越界时停子项默认位(与无 wtPose 会话一致)');
  /* 对照: 界内 wtPose 正常恢复(W2-02 T5 已断言; 这里在 wtItem 会话再钉一次) */
  const b2 = bootDemo('?wtDemo=1&wtItem=ratio&wtPose=12.5,25,30.5,85,5');
  deliverOnload(b2);
  const pose2 = b2.probe('[pos.x, pos.y, pos.z, yaw, pitch]');
  assert.deepStrictEqual(pose2, [12.5, 25, 30.5, 85, 5], '界内 wtPose 照常恢复');
});

test('W2-04 失败回滚加厚(I8 异步面): apply reject → 状态行「切换失败」、高亮回滚、apply(from) 复原恰一次、不重试', async () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio'); /* 主变量是 ratio — 即时型切换前提 */
  deliverOnload(b);
  b.run('mount-reject.js', `
var applyCalls = [];
var rejectApply = null;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}],
  baseline: 'a', protocol: 'instant',
  apply: function(t) { applyCalls.push(t);
    if (t === 'b') return new Promise(function(res, rej) { rejectApply = rej; });
    return undefined; },
});
DemoHost.requestTier('ratio', 'b');
`);
  await new Promise((r) => setImmediate(r)); /* 放行 busy 期(apply(b) 的 Promise 未决) */
  b.run('do-reject.js', 'rejectApply(new Error("net down"));');
  await new Promise((r) => setImmediate(r)); /* 放行 reject 续延(回滚 + 复原) */
  assert.deepStrictEqual(b.probe('applyCalls'), ['b', 'a'],
      'reject 后宿主尝试 apply(from=a) 复原, 恰一次不重试(I8 与同步 throw 同路)');
  const status = b.probe('String(document.getElementById("demoStatus").textContent || "")');
  assert.ok(status.indexOf('切换失败') >= 0, '状态行报「切换失败」: ' + JSON.stringify(status));
  const seg = b.probe('demoSeg("demoChrome", "ratio", "a")');
  assert.ok(seg && seg.cls.indexOf('demo-seg-cur') >= 0, '高亮回到切换前(a)');
  const segB = b.probe('demoSeg("demoChrome", "ratio", "b")');
  assert.ok(segB && segB.cls.indexOf('demo-seg-cur') < 0, 'b 不再高亮');
  /* 失败后 busy 已释放: 可再次发起 */
  b.run('request-retry.js', 'DemoHost.requestTier("ratio", "b");');
  assert.deepStrictEqual(b.probe('applyCalls'), ['b', 'a', 'b'],
      'busy 已释放, 再请求照常发起');
});

test('W2-04 跨子项一律重载(WA-D3): 点另一子项的槽 → location.replace(不论目标槽自身是即时型), URL 命中新子项', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('mount-two-items.js', `
function mkInstant(tiers) {
  return {tiers: tiers, baseline: tiers[0].id, protocol: 'instant', apply: function() {}};
}
DemoHost.mountItem({slot: 'ratio', title: '甲子项',
  provider: mkInstant([{id: 'a', label: 'A'}, {id: 'b', label: 'B'}]),
  enter: function() {}, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
DemoHost.mountItem({slot: 'lod', title: '乙子项',
  provider: mkInstant([{id: 'x', label: 'X'}]),
  enter: function() {}, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
`);
  assert.strictEqual(b.replaces.length, 0, '挂载两子项不触发 replace');
  /* 目标槽 lod 的 provider 是即时型, 但它是另一个子项 → 判型必须是 reload(WA-D3) */
  b.run('cross-item.js', 'DemoHost.requestTier("lod", "x");');
  assert.strictEqual(b.replaces.length, 1, '跨子项切换走重载(location.replace), 不做同页即时切换');
  const url = b.replaces[0];
  assert.ok(url.indexOf('wtItem=lod') >= 0, 'URL 命中新子项 wtItem=lod: ' + url);
  const q = url.slice(url.indexOf('?'));
  const b2 = bootDemo(q);
  deliverOnload(b2);
  b2.run('mount-lod-again.js', `
var enterCalls = 0;
DemoHost.mountItem({slot: 'lod', title: '乙子项',
  provider: {tiers: [{id: 'x', label: 'X'}], baseline: 'x', protocol: 'instant', apply: function() {}},
  enter: function() { enterCalls++; }, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
`);
  assert.strictEqual(b2.probe('enterCalls'), 1, '重载后新会话 wtItem=lod 命中 → 立即 enter(跨子项往返闭合)');
});
