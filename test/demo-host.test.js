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
  const b = bootDemo('?wtDemo=1&foo=bar&wtSize=160'); /* W4-00 钉档 */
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
  const b = bootDemo('?wtDemo=1&wtItem=ratio&wtSize=160'); /* W4-00 钉档 */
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
  const b2 = bootDemo(q + '&wtSize=160'); /* W4-00 钉档: 重载会话显式回归基线档(URL 已随首会话带同值, 幂等) */
  deliverOnload(b2);
  b2.run('mount-lod-again.js', `
var enterCalls = 0;
DemoHost.mountItem({slot: 'lod', title: '乙子项',
  provider: {tiers: [{id: 'x', label: 'X'}], baseline: 'x', protocol: 'instant', apply: function() {}},
  enter: function() { enterCalls++; }, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
`);
  assert.strictEqual(b2.probe('enterCalls'), 1, '重载后新会话 wtItem=lod 命中 → 立即 enter(跨子项往返闭合)');
});

/* ---------- W2-05 两轮制与量测面(蓝本 §5.4/§5.5/§5.6, §6.3 T7) ---------- */

/* 面板按钮点击助手: 按文案找 button 并触发(装具 mkEl 无 querySelectorAll);
   调用前测试必先 probe 收集断言按钮存在(红因 AssertionError, 不靠这里 throw) */
const CLICK_PANEL_BTN_SRC = `
function demoClickPanelBtn(title) {
  var p = document.getElementById('demoPanel');
  var hit = null;
  (function walk(n) { var k = n.children; for (var i = 0; i < k.length; i++) {
    if (k[i].tag === 'button' && String(k[i].textContent || '').indexOf(title) >= 0) hit = k[i];
    walk(k[i]); } })(p);
  if (!hit) throw new Error('面板无按钮: ' + title);
  hit.onclick();
}
`;
const COLLECT_PANEL_BTN_EXPR = '(function(){ var p = document.getElementById("demoPanel"); var out = []; ' +
    '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
    'if (k[i].tag === "button") out.push(String(k[i].textContent || "")); walk(k[i]); } })(p); return out; })()';
const COLLECT_CHROME_TEXT_EXPR = '(function(){ var r = document.getElementById("demoChrome"); var out = []; ' +
    '(function walk(n){ var t = String(n.textContent || ""); if (t && out.indexOf(t) < 0) out.push(t); ' +
    'var k = n.children; for (var i = 0; i < k.length; i++) walk(k[i]); })(r); return out; })()';

test('W2-05 T7 轮次×DPR 冻结: 缺省与 judge → dprAdaptFrozen=true, perf → false, 无参数 false(零变化); main.js 冻结早退在 LPM 之后', () => {
  /* 守成探法: 接口缺席时 typeof 非 boolean → AssertionError 红(不冒充行为红, 蓝本 §6.3 红因纪律)。
     各 demo 会话必须 deliverOnload 后再探 — demoBoot 的置位依赖装具代执行注入脚本(§2.3 注入式装载) */
  const frozenOf = (b2) => {
    const t = b2.probe('typeof dprAdaptFrozen');
    if (t !== 'boolean') return assert.fail('dprAdaptFrozen 缺席(期望顶层 let boolean), typeof = ' + t);
    return b2.probe('dprAdaptFrozen');
  };
  const bDflt = bootDemo('?wtDemo=1');
  deliverOnload(bDflt);
  assert.strictEqual(frozenOf(bDflt), true,
      '缺省(wtRound 缺省 judge) → 冻结(判读轮锁 DPR)');
  const bJudge = bootDemo('?wtDemo=1&wtRound=judge');
  deliverOnload(bJudge);
  assert.strictEqual(frozenOf(bJudge), true, '显式 judge → 冻结');
  const bPerf = bootDemo('?wtDemo=1&wtRound=perf');
  deliverOnload(bPerf);
  assert.strictEqual(frozenOf(bPerf), false, 'perf → 不冻结(量测轮自适应)');
  /* 无参数: 零注入(T1 锁死), init() 在 load 内已同步跑完 — 不做 injected[-1] 的空数组取值 */
  const plain = mkBoot({});
  plain.load();
  assert.strictEqual(frozenOf(plain), false, '无参数正常启动 → false(零变化)');
  const src = fs.readFileSync(path.join(ROOT, 'js', 'main.js'), 'utf8');
  assert.ok(/let\s+dprAdaptFrozen\s*=\s*false/.test(src), 'main.js 顶层 let dprAdaptFrozen 缺省 false');
  assert.ok(/if\s*\(lpmOn\)\s*return;[\s\S]{0,160}?if\s*\(dprAdaptFrozen\)\s*return;/.test(src),
      'adaptDpr 的冻结早退在 LPM 早退之后(蓝本 §5.4 施工位)');
  assert.ok(!/dprAdaptFrozen\s*=[^=]/.test(src.replace(/let\s+dprAdaptFrozen\s*=\s*false/, '')),
      'main.js 内无其它写点(写面收在 demo 宿主)');
  /* §5.4 效果列: judge 轮状态行显示锁定值(DPR 字样; vm 桩弱数值不可证归人腿) */
  const jStatus = bDflt.probe('String(document.getElementById("demoStatus").textContent || "")');
  assert.ok(jStatus.indexOf('DPR') >= 0, 'judge 轮状态行显示 DPR 锁定值: ' + JSON.stringify(jStatus));
  const pStatus = bPerf.probe('String(document.getElementById("demoStatus").textContent || "")');
  assert.ok(pStatus.indexOf('锁定') === -1, 'perf 轮状态行不显示锁定值: ' + JSON.stringify(pStatus));
});

test('W2-05 面板轮次切换(重载型): 点量测轮 → replace URL 带 wtRound=perf 且其余参数不变; 点判读轮 → 不再指 perf', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('open-panel.js', 'Input.onLockChange(false);');
  const btnTexts = b.probe(COLLECT_PANEL_BTN_EXPR);
  assert.ok(btnTexts.some((t) => t.indexOf('量测') >= 0), '面板含量测轮钮: ' + JSON.stringify(btnTexts));
  b.run('setup-click.js', CLICK_PANEL_BTN_SRC);
  b.run('click-perf.js', 'demoClickPanelBtn("量测");');
  assert.strictEqual(b.replaces.length, 1, '切轮次走重载(location.replace)');
  const url = b.replaces[0];
  assert.ok(url.indexOf('wtRound=perf') >= 0, 'URL 带 wtRound=perf: ' + url);
  assert.ok(url.indexOf('wtItem=ratio') >= 0, '其余参数不变(wtItem 保留)');
  assert.ok(url.indexOf('wtDemo=1') >= 0, 'wtDemo=1 保留');
  /* 同会话切回判读(vm 不真跳转, 面板仍开): replace 不再指 perf */
  b.run('click-judge.js', 'demoClickPanelBtn("判读");');
  assert.strictEqual(b.replaces.length, 2, '切回判读同样走重载');
  assert.ok(b.replaces[1].indexOf('wtRound=perf') === -1,
      '判读轮 URL 不带 wtRound=perf: ' + b.replaces[1]);
});

test('W2-05 面板 PerfKit 开关(重载型, 与轮次独立): 关→点→replace 带 perf=1 其余不变; 开(&perf=1)→点→不再带 perf=1', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('open-panel.js', 'Input.onLockChange(false);');
  const btnTexts = b.probe(COLLECT_PANEL_BTN_EXPR);
  assert.ok(btnTexts.some((t) => t.indexOf('PerfKit') >= 0), '面板含 PerfKit 开关钮: ' + JSON.stringify(btnTexts));
  b.run('setup-click.js', CLICK_PANEL_BTN_SRC);
  b.run('click-perfkit.js', 'demoClickPanelBtn("PerfKit");');
  assert.strictEqual(b.replaces.length, 1, 'PerfKit 开关走重载(perf-kit.js 装载期读参, 只能重载)');
  const url = b.replaces[0];
  assert.ok(url.indexOf('perf=1') >= 0, 'URL 带 perf=1: ' + url);
  assert.ok(url.indexOf('wtItem=ratio') >= 0, '其余参数不变(wtItem 保留)');
  /* 已开(&perf=1)会话点开关 → URL 不再带 perf=1 */
  const b2 = bootDemo('?wtDemo=1&perf=1&wtItem=ratio');
  deliverOnload(b2);
  b2.run('open-panel2.js', 'Input.onLockChange(false);');
  const btnTexts2 = b2.probe(COLLECT_PANEL_BTN_EXPR);
  assert.ok(btnTexts2.some((t) => t.indexOf('PerfKit') >= 0), 'perf=1 会话面板同样含开关钮');
  b2.run('setup-click2.js', CLICK_PANEL_BTN_SRC);
  b2.run('click-perfkit2.js', 'demoClickPanelBtn("PerfKit");');
  assert.strictEqual(b2.replaces.length, 1, '关闭同样走重载');
  assert.ok(b2.replaces[0].indexOf('perf=1') === -1,
      '关闭后 URL 不带 perf=1: ' + b2.replaces[0]);
  assert.ok(b2.replaces[0].indexOf('wtItem=ratio') >= 0, '其余参数不变');
});

test('W2-05 量测读数条: perf 轮有「建场 X.XX s · 切档 X.XX s · DPR x.xx」与内存代理句(逐字); judge 轮无读数条; 切档后读数仍在', () => {
  const b = bootDemo('?wtDemo=1&wtRound=perf&wtItem=ratio');
  deliverOnload(b);
  b.run('mount-m.js', `
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function() {},
});
`);
  const texts = b.probe(COLLECT_CHROME_TEXT_EXPR);
  const meter = texts.filter((t) => t.indexOf('建场') >= 0);
  assert.strictEqual(meter.length, 1, '读数条恰一处(状态行右侧): ' + JSON.stringify(texts));
  assert.ok(/\d+\.\d{2}\s*s/.test(meter[0]), '建场读数格式 X.XX s: ' + meter[0]);
  assert.ok(meter[0].indexOf('切档') >= 0, '含切档段: ' + meter[0]);
  assert.ok(meter[0].indexOf('DPR') >= 0,
      '含 DPR 段(数值格式 vm 桩弱 renderer.getPixelRatio 不可证, 归 W2-06 人腿): ' + meter[0]);
  assert.ok(meter[0].indexOf('内存以 kills / ctxLost 为代理') >= 0 &&
      meter[0].indexOf('终判是全程未被系统杀进程') >= 0, '内存代理句逐字(蓝本 §5.5): ' + meter[0]);
  /* 切档(instant 解冻)后读数条仍在(切档时长已计) */
  b.run('req.js', 'DemoHost.requestTier("ratio", "b");');
  const texts2 = b.probe(COLLECT_CHROME_TEXT_EXPR);
  const meter2 = texts2.filter((t) => t.indexOf('建场') >= 0);
  assert.strictEqual(meter2.length, 1, '切档后读数条仍在');
  assert.ok(meter2[0].indexOf('切档') >= 0, '切档段仍在(时长=performance.now 差, vm 恒 0.00)');
  /* judge 轮无读数条(可见面口径: 文本不存在) */
  const b3 = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b3);
  b3.run('mount-m3.js', `
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}], baseline: 'a', protocol: 'instant', apply: function() {},
});
`);
  const texts3 = b3.probe(COLLECT_CHROME_TEXT_EXPR);
  assert.ok(!texts3.some((t) => t.indexOf('建场') >= 0), 'judge 轮不显示读数条: ' + JSON.stringify(texts3));
});

test('W2-05 CSV 模板导出: 面板导出钮 → Blob(UTF-8 BOM, 三段列头按 走查→PERF→拍板 序, 含预填数值) 经 createObjectURL 与 a[download], 零存储', () => {
  const b = bootDemo('?wtDemo=1&wtRound=perf&wtItem=ratio');
  deliverOnload(b);
  b.run('open-panel.js', 'Input.onLockChange(false);');
  const btnTexts = b.probe(COLLECT_PANEL_BTN_EXPR);
  assert.ok(btnTexts.some((t) => t.indexOf('导出') >= 0), '面板含导出记录表模板钮: ' + JSON.stringify(btnTexts));
  b.run('setup-click.js', CLICK_PANEL_BTN_SRC);
  b.run('click-export.js', 'demoClickPanelBtn("导出");');
  assert.strictEqual(b.blobs.length, 1, '恰一次 Blob 生成(记录桩)');
  const csv = b.blobs[0].text;
  assert.strictEqual(csv.charCodeAt(0), 0xFEFF, 'UTF-8 带 BOM(表格软件直开)');
  /* 段序锚 = 各段独有列头(各表首列同名「日期」会同位相撞; 专用读数①②列头实现可注记改写,
     蓝本 §5.5 授权, 不锁逐字) */
  assert.ok(csv.indexOf('命中混淆项') >= 0, '走查段在 CSV(独有列头锚)');
  assert.ok(csv.indexOf('calls / tris') >= 0, '量测 PERF 段在 CSV(独有列头锚)');
  assert.ok(csv.indexOf('PO 原话或签署') >= 0, '拍板段在 CSV(独有列头锚)');
  const iRec = csv.indexOf('命中混淆项');
  const iPerf = csv.indexOf('calls / tris');
  const iDec = csv.indexOf('PO 原话或签署');
  assert.ok(iRec < iPerf && iPerf < iDec, '段序 = 走查 → PERF → 拍板(蓝本 §5.5 三段)');
  assert.ok(/\d+\.\d{2}/.test(csv.slice(iPerf)), 'PERF 段含预填数值(建场时长, vm 计时恒 0.00)');
  assert.strictEqual(b.objectUrls.length, 1, '经 URL.createObjectURL(临时地址)');
  const dl = b.probe('(function(){ var out = null; ' +
      '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
      'if (k[i].tag === "a" && k[i].download) out = {dl: String(k[i].download), href: String(k[i].href || "")}; ' +
      'walk(k[i]); } })(document.getElementById("demoChrome")); return out; })()');
  assert.ok(dl && dl.dl.indexOf('.csv') >= 0, '临时 a[download] 文件名含 .csv: ' + JSON.stringify(dl));
  assert.ok(dl.href.indexOf('blob:demo-boot-fake') === 0, 'a.href = createObjectURL 结果');
});

test('W2-05 面板钮族与焦点序: 继续 → 轮次(判读/量测) → PerfKit → 导出 → 退出 demo(DOM 序=焦点序), 全 button type=button', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('open-panel.js', 'Input.onLockChange(false);');
  const btns = b.probe('(function(){ var p = document.getElementById("demoPanel"); var out = []; ' +
      '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
      'if (k[i].tag === "button") out.push({t: String(k[i].textContent || ""), type: String(k[i].type || "")}); ' +
      'walk(k[i]); } })(p); return out; })()');
  assert.ok(btns.length >= 5, '面板五钮(继续/轮次/PerfKit/导出/退出): ' + JSON.stringify(btns));
  const titles = btns.map((x) => x.t);
  const iCont = titles.findIndex((t) => t.indexOf('继续') >= 0);
  const iRound = titles.findIndex((t) => t.indexOf('判读') >= 0 || t.indexOf('量测') >= 0);
  const iPerf = titles.findIndex((t) => t.indexOf('PerfKit') >= 0);
  const iExp = titles.findIndex((t) => t.indexOf('导出') >= 0);
  const iExit = titles.findIndex((t) => t.indexOf('退出') >= 0);
  assert.ok(iCont >= 0, '含继续钮');
  assert.ok(iRound >= 0, '含轮次钮(判读/量测字样)');
  assert.ok(iPerf >= 0 && iExp >= 0 && iExit >= 0, '含 PerfKit/导出/退出钮');
  assert.ok(iCont < iRound && iRound < iPerf && iPerf < iExp && iExp < iExit,
      '焦点序 = DOM 序 = 继续 → 轮次 → PerfKit → 导出 → 退出(蓝本 §5.6): ' + JSON.stringify(titles));
  for (const x of btns) assert.strictEqual(x.type, 'button', '全钮 type=button(焦点可达)');
});

/* ---------- W2-05c 即时型切换的触屏仿真冻结(经理裁定增补卡: 蓝本 §3.5「切换期间仿真冻结」;
   机制 = 异步发起时经 demoSetTouchPlaying 单一 setter 关仿真门(main.js loop 的
   locked || touchPlaying), 结束/失败复原恢复 — 既有接缝, 不新增引擎入口) ---------- */

test('W2-05c 触屏冻结(成功路径): 触屏会话进场可动, 异步切换发起即冻结(touchPlaying=false), 解冻恢复可动(true)', async () => {
  const b = bootDemo('?wtDemo=1&touch=1&wtItem=ratio'); /* touch=1 = IS_TOUCH 强制预览口(config) */
  deliverOnload(b);
  assert.strictEqual(b.probe('touchPlaying'), true, '触屏进场真化(W2-03)前置');
  b.run('mount-async.js', `
var resolveApply = null;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function() { return new Promise(function(res) { resolveApply = res; }); },
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.strictEqual(b.probe('touchPlaying'), false,
      '异步切换发起即冻结(仿真门关: main.js loop 的 locked || touchPlaying 不推进 physics)');
  b.run('resolve.js', 'resolveApply();');
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(b.probe('touchPlaying'), true, '解冻恢复可动(成功路径)');
});

test('W2-05c 触屏冻结(失败回滚路径): reject 复原后同样恢复可动, I8 状态行照常报「切换失败」', async () => {
  const b = bootDemo('?wtDemo=1&touch=1&wtItem=ratio');
  deliverOnload(b);
  assert.strictEqual(b.probe('touchPlaying'), true, '进场可动前置');
  b.run('mount-reject.js', `
var rejectApply = null;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function(t) {
    if (t === 'b') return new Promise(function(res, rej) { rejectApply = rej; });
    return undefined;
  },
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.strictEqual(b.probe('touchPlaying'), false, '发起即冻结');
  b.run('do-reject.js', 'rejectApply(new Error("net down"));');
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(b.probe('touchPlaying'), true, '失败复原后恢复可动(不能把人冻死在光标态)');
  const status = b.probe('String(document.getElementById("demoStatus").textContent || "")');
  assert.ok(status.indexOf('切换失败') >= 0, 'I8 状态行照常: ' + JSON.stringify(status));
});

test('W2-05c 同步 apply 不冻结; 桌面会话切换全程 touchPlaying=false(放锁已有光标态, 无需触屏冻结)', async () => {
  /* 同步 apply 单任务完成, 无等待期可冻(与放锁同口径: 同步不放锁不冻结) */
  const b = bootDemo('?wtDemo=1&touch=1&wtItem=ratio');
  deliverOnload(b);
  b.run('mount-sync.js', `
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function() {},
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.strictEqual(b.probe('touchPlaying'), true, '同步 apply 单任务完成, 不关门(无异步等待期)');
  /* 桌面会话(无 touch=1): touchPlaying 全程 false — 冻结逻辑不得把它错误置 true */
  const b2 = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b2);
  b2.run('mount-async2.js', `
var resolveApply = null;
DemoHost.registerProvider('ratio', {
  tiers: [{id: 'a', label: 'A'}, {id: 'b', label: 'B'}], baseline: 'a', protocol: 'instant',
  apply: function() { return new Promise(function(res) { resolveApply = res; }); },
});
DemoHost.requestTier('ratio', 'b');
`);
  assert.strictEqual(b2.probe('touchPlaying'), false, '桌面切换发起: touchPlaying 保持 false(不变动)');
  assert.strictEqual(b2.exitLocks.length, 1, '桌面放锁既有行为不变(W2-04)');
  b2.run('resolve2.js', 'resolveApply();');
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(b2.probe('touchPlaying'), false, '桌面解冻后仍 false(不得置 true)');
  /* 无参数路径零变化 */
  const plain = mkBoot({});
  plain.load();
  assert.strictEqual(plain.probe('touchPlaying'), false, '无参数正常启动 touchPlaying=false(零变化)');
});

/* ---------- W2-05d 重载型 enter 之后调 provider.restoreState(token)(经理裁定增补卡:
   蓝本 §3.5 重载时序第 4 步「enter 之后宿主调 provider.restoreState(token)」——
   现状全文件只有 captureState 调用, restoreState 无调用点, 照契约写提供方的子票会踩空) ---------- */

const MOUNT_RESTORE_PROBE_SRC = `
var demoSeqLog = [];
DemoHost.mountItem({slot: 'lod', title: '自测远处简化',
  provider: {tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near',
    protocol: 'reload', apply: function() {}, captureState: function() { return null; },
    restoreState: function(tok) { demoSeqLog.push('restore:' + String(tok)); }},
  enter: function(ctx) { demoSeqLog.push('enter:' + String(ctx.tier)); }, exit: function() {},
  bookmarks: [], columns: {}});
`;

test('W2-05d 带令牌重载进入: enter 完成后 provider.restoreState 被调恰一次, 参数 = URL 的 wtState 令牌, 序 = enter 先 restore 后', () => {
  const b = bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtState=tok123&wtSize=160'); /* W4-00 钉档 */
  deliverOnload(b);
  assert.strictEqual(b.probe('DemoUrl.get(location.search, "wtState")'), 'tok123',
      '前置: URL 携带令牌 wtState=tok123');
  b.run('mount-restore.js', MOUNT_RESTORE_PROBE_SRC);
  const log = b.probe('demoSeqLog');
  assert.deepStrictEqual(log, ['enter:far', 'restore:tok123'],
      '序 = enter(命中档) 先, restoreState(令牌) 后, 各恰一次: ' + JSON.stringify(log));
});

test('W2-05d 无令牌不调 restoreState(enter 照常); instant 型提供方带 wtState 也不触发调用不报错', () => {
  /* 无 wtState: restoreState 不得被调(无令牌无从恢复), enter 照常命中 */
  const b = bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtSize=160'); /* W4-00 钉档 */
  deliverOnload(b);
  b.run('mount-restore2.js', MOUNT_RESTORE_PROBE_SRC);
  assert.deepStrictEqual(b.probe('demoSeqLog'), ['enter:far'],
      '无令牌: 只有 enter, restoreState 不被调: ' + JSON.stringify(b.probe('demoSeqLog')));
  /* instant 型提供方(无 captureState/restoreState — 既有成对校验只约束 reload 型)即使
     URL 带着遗留 wtState 也不触发调用、不报错, enter 照常 */
  const b2 = bootDemo('?wtDemo=1&wtItem=lod&wtState=tokX&wtSize=160'); /* W4-00 钉档 */
  deliverOnload(b2);
  b2.run('mount-instant.js', `
var enterCalls2 = 0;
DemoHost.mountItem({slot: 'lod', title: '自测远处简化',
  provider: {tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near',
    protocol: 'instant', apply: function() {}},
  enter: function() { enterCalls2++; }, exit: function() {},
  bookmarks: [], columns: {}});
`);
  assert.strictEqual(b2.probe('enterCalls2'), 1,
      'instant 型提供方: enter 照常恰一次(带遗留 wtState 也不报错不触发恢复)');
  /* reload 型 captureState/restoreState 成对校验照旧(W2-01 既有响亮失败, 不因本卡改变) */
  const b3 = bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtState=tokY&wtSize=160'); /* W4-00 钉档 */
  deliverOnload(b3);
  let threw = null;
  try {
    b3.run('mount-broken.js', `
DemoHost.mountItem({slot: 'lod', title: '坏例',
  provider: {tiers: [{id: 'near', label: '近'}], baseline: 'near',
    protocol: 'reload', apply: function() {}, captureState: function() { return 't'; }},
  enter: function() {}, exit: function() {}, bookmarks: [], columns: {}});
`);
  } catch (e) {
    threw = e;
  }
  assert.ok(threw && String(threw).indexOf('须成对') >= 0,
      '自证: reload 型缺 restoreState 的成对校验照旧响亮失败(W2-01 既有契约): ' + String(threw));
});

/* ---------- W2-05e PerfKit 登记态接显示面(票级评审第 10 条: demoPerfHud 写而不读的死状态;
   接上显示面, 不删蓝本 §3.9 接口 setPerfHud) ---------- */

const COLLECT_PANEL_BTN_TEXTS = '(function(){ var p = document.getElementById("demoPanel"); var out = []; ' +
    '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
    'if (k[i].tag === "button") out.push(String(k[i].textContent || "")); walk(k[i]); } })(p); return out; })()';

test('W2-05e PerfKit 登记态接显示面: 运行期 setPerfHud(true) 反映到面板钮文案(死状态接线); boot 期 perf=1 钮初值「开」为回归锁', () => {
  /* 红: 无 perf 会话开面板(钮=关), 运行期调 setPerfHud(true) — 登记态应反映到钮文案
     (现实现 demoPerfHud 写而不读、钮文案建时定 → 预期红) */
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  deliverOnload(b);
  b.run('open-panel.js', 'Input.onLockChange(false);');
  const before = b.probe(COLLECT_PANEL_BTN_TEXTS);
  assert.ok(before.some((t) => t.indexOf('PerfKit 常驻:关') >= 0),
      '无 perf 会话初始钮文案为「关」: ' + JSON.stringify(before));
  b.run('set-hud.js', 'DemoHost.setPerfHud(true);');
  const after = b.probe(COLLECT_PANEL_BTN_TEXTS);
  assert.ok(after.some((t) => t.indexOf('PerfKit 常驻:开') >= 0),
      '运行期 setPerfHud(true) 应反映到面板钮文案(登记态接显示面): ' + JSON.stringify(after));
  /* 回归锁: boot 期 perf=1 → 钮初值「开」(重构改读登记态后保持) */
  const b2 = bootDemo('?wtDemo=1&perf=1&wtItem=ratio');
  deliverOnload(b2);
  b2.run('open-panel2.js', 'Input.onLockChange(false);');
  const bootPerf = b2.probe(COLLECT_PANEL_BTN_TEXTS);
  assert.ok(bootPerf.some((t) => t.indexOf('PerfKit 常驻:开') >= 0),
      'boot 期 perf=1 钮初值「开」(回归锁): ' + JSON.stringify(bootPerf));
});

/* ---------- W2-07 撤除与收口(原子卡, 蓝本 §7: 绿 → 绿, 删边与装载清单行同一提交) ---------- */

test('W2-07 撤除边: wtSelftest=1 不再注入自测件(注入清单零 demo-selftest), 三槽保持「未接入」', () => {
  const b = bootDemo('?wtDemo=1&wtSelftest=1');
  deliverOnload(b);
  /* 删除边: 宿主装载清单不再按 wtSelftest 注入 js/demo-selftest-item.js */
  const selftestInj = b.injected.filter(
      (el) => String(el.src || '').indexOf('demo-selftest-item') >= 0);
  assert.strictEqual(selftestInj.length, 0,
      '撤除后注入清单零自测件: ' + JSON.stringify(b.injected.map((el) => el.src)));
  /* 回到三槽「未接入」(W2-02 验收原文口径): 全槽 demo-slot-off + 未接入文案 + 按钮 disabled */
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  assert.strictEqual(chrome.slots.length, 3, '三槽在场');
  assert.deepStrictEqual(chrome.slots.map((s) => s.slot), ['size', 'ratio', 'lod'], '槽序不变');
  for (const slot of chrome.slots) {
    assert.ok(slot.off, '槽 ' + slot.slot + ' 带 demo-slot-off(未接入占位)');
    assert.ok(slot.text.indexOf('未接入') >= 0,
        '槽 ' + slot.slot + ' 仍「未接入」(自测件不再挂载): ' + JSON.stringify(slot.text));
    for (const btn of slot.btns) assert.ok(btn.disabled, '槽 ' + slot.slot + ' 按钮 disabled');
  }
});
