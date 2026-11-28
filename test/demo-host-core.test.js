'use strict';
/* demo 宿主纯核心单测 — node --test (零依赖)
   运行: node --test test/demo-host-core.test.js
   对应模块: js/demo-host-core.js(-core 契约: 零 THREE 零 DOM, 宿主域 require)。
   覆盖面(蓝本 arch-tw2-demo-host.md §3 / §6.7):
   ① DEMO_SLOTS 三槽家族常量(槽序 = 尺寸/比例/远处简化, U9 §7.5 G1);
   ② register 校验九条各一测(不合法即抛 [demo-host] 开头的 Error);
   ③ plan 三型逐 reason 一测(none: unconnected/unknown-tier/same/busy;
      instant: 本槽即时型且是当前主变量; reload: 重载型或跨子项含空壳首进),
      reload 的 next 归一(G10: 其它已接入槽回基线, fixedTiers 覆盖, 未接入槽
      与未知参数原样, wtPose/wtState 由宿主重写故 plan 清除);
      plan 纯函数(同输入同输出, 永不抛错)。
   ④ DemoUrl 五个入口: get/with/parse/serialize/exitHref — serialize(parse(s))
      幂等(不变量 I5), 未知参数字节不变, exitHref 去掉全部 wt* 参数含 wtSize
      而保留其余(§3.6 退出语义)。
   红绿形态: 红 → 绿。红基线: 模块缺席时 require 抛 MODULE_NOT_FOUND —
   属装具炸, 如实标(规范 §7.4), 不冒充断言红; 接口就位后每条都是
   AssertionError 形态的行为断言, 绿后做变异自证。 */
const test = require('node:test');
const assert = require('node:assert');

const core = require('../js/demo-host-core.js');
const {DEMO_SLOTS, DemoTiers, DemoUrl} = core;

/* ---------- 造提供方的最小工厂 ---------- */

function mkProvider(over) {
  return Object.assign({
    tiers: [{id: 'now', label: '现状'}, {id: 'new', label: '新档'}],
    baseline: 'now',
    protocol: 'instant',
    apply() {},
  }, over);
}
function mkState(over) {
  return Object.assign({item: '', busy: false, params: {}}, over);
}

/* ---------- ① DEMO_SLOTS ---------- */

test('DEMO_SLOTS: 三槽家族常量, 槽序与槽名与参数名固定(U9 G1 + §3.9 契约名冻结)', () => {
  assert.deepStrictEqual([...DEMO_SLOTS], [
    {id: 'size', label: '尺寸', param: 'wtSize'},
    {id: 'ratio', label: '比例', param: 'wtRatio'},
    {id: 'lod', label: '远处简化', param: 'wtLod'},
  ], '槽序 = 尺寸/比例/远处简化; 槽名逐字(U9 §7.5 G1); 参数名 = wtSize/wtRatio/wtLod(§3.6)');
});

/* ---------- ② register 校验(§3.2, 逐条一测) ---------- */

function assertRejectsRegister(fn, why) {
  assert.throws(fn, (e) => e instanceof Error && e.message.startsWith('[demo-host]'),
      'register 校验应抛 [demo-host] 开头的 Error: ' + why);
}

test('register 校验: 槽 id 必须是 DEMO_SLOTS 成员', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('nosuch', mkProvider()), '未知槽 id');
});

test('register 校验: 一槽至多一个提供方(重复挂即抛)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider());
  assertRejectsRegister(() => t.register('ratio', mkProvider()), '同槽重复注册(I1)');
});

test('register 校验: tiers 非空数组', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('ratio', mkProvider({tiers: []})), '空 tiers');
  assertRejectsRegister(() => t.register('ratio', mkProvider({tiers: 'now'})), 'tiers 不是数组');
});

test('register 校验: tier id 唯一', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('ratio',
      mkProvider({tiers: [{id: 'a', label: 'A'}, {id: 'a', label: 'A2'}]})), '重名档');
});

test('register 校验: tier id 匹配入口参数安全正则', () => {
  const t = DemoTiers.mk();
  for (const bad of ['Big', 'has space', 'a/b', '', '-lead', 'a+b']) {
    assertRejectsRegister(() => t.register('ratio',
        mkProvider({tiers: [{id: bad, label: 'x'}], baseline: bad})), '非法档 id: ' + JSON.stringify(bad));
  }
  const ok = DemoTiers.mk();
  assert.doesNotThrow(() => ok.register('ratio',
      mkProvider({tiers: [{id: 'v1.2-b_x', label: 'x'}], baseline: 'v1.2-b_x'})),
  '合法档 id(字母开头, 含数字点下划线连字符)应通过');
});

test('register 校验: baseline 必属 tiers', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('ratio',
      mkProvider({baseline: 'ghost'})), 'baseline 不在 tiers');
});

test('register 校验: protocol 是两型之一', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('ratio', mkProvider({protocol: 'reload?'})), '未知协议');
  assertRejectsRegister(() => t.register('ratio', mkProvider({protocol: undefined})), '协议缺席');
});

test('register 校验: apply 是函数', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('ratio', mkProvider({apply: null})), 'apply 缺席');
  assertRejectsRegister(() => t.register('ratio', mkProvider({apply: 'x'})), 'apply 非函数');
});

test('register 校验: captureState 与 restoreState 成对(有其一必须有另一个)', () => {
  const t = DemoTiers.mk();
  assertRejectsRegister(() => t.register('ratio', mkProvider({captureState() {
    return null;
  }})), '只有 capture');
  assertRejectsRegister(() => t.register('ratio',
      mkProvider({restoreState() {}})), '只有 restore');
  const ok = DemoTiers.mk();
  assert.doesNotThrow(() => ok.register('ratio', mkProvider({captureState() {
    return null;
  }, restoreState() {}})),
  '成对出现应通过');
});

/* ---------- ③ plan 三型(§3.5, 逐 reason 一测) ---------- */

test('plan: 槽未接入 → none/unconnected(未接入的槽不可点, I2)', () => {
  const t = DemoTiers.mk();
  assert.deepStrictEqual(t.plan('ratio', 'now', mkState()),
      {kind: 'none', reason: 'unconnected'});
});

test('plan: 档不在清单 → none/unknown-tier', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider());
  assert.deepStrictEqual(t.plan('ratio', 'ghost', mkState()),
      {kind: 'none', reason: 'unknown-tier'});
});

test('plan: 已是该档 → none/same(当前档缺省读该槽入口参数, readTier 可覆盖)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider());
  assert.deepStrictEqual(t.plan('ratio', 'now', mkState({item: 'ratio', params: {wtRatio: 'now'}})),
      {kind: 'none', reason: 'same'}, '缺省读入口参数: wtRatio=now 即当前档');
  const t2 = DemoTiers.mk();
  t2.register('ratio', mkProvider({readTier() {
    return 'new';
  }}));
  assert.deepStrictEqual(t2.plan('ratio', 'new', mkState({item: 'ratio'})),
      {kind: 'none', reason: 'same'}, 'readTier 缺省覆盖: 声明当前档 new');
});

test('plan: 切换进行中 → none/busy(busy 判定先于其它 reason, I7)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider());
  assert.deepStrictEqual(t.plan('ratio', 'new', mkState({item: 'ratio', busy: true})),
      {kind: 'none', reason: 'busy'});
  assert.deepStrictEqual(t.plan('ratio', 'ghost', mkState({item: 'ratio', busy: true})),
      {kind: 'none', reason: 'busy'}, 'busy 优先于 unknown-tier');
});

test('plan: 本槽即时型且是主变量 → instant(带着 from/to)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider({protocol: 'instant'}));
  assert.deepStrictEqual(t.plan('ratio', 'new', mkState({item: 'ratio', params: {wtRatio: 'now'}})),
      {kind: 'instant', from: 'now', to: 'new'});
});

test('plan: 本槽重载型 → reload(不论它是不是主变量)', () => {
  const t = DemoTiers.mk();
  t.register('lod', mkProvider({protocol: 'reload',
    tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near'}));
  assert.deepStrictEqual(t.plan('lod', 'far', mkState({item: 'lod'})).kind, 'reload',
      '主变量自身的重载型');
  assert.deepStrictEqual(t.plan('lod', 'far', mkState()).kind, 'reload',
      '空壳首进重载型同样 reload');
});

test('plan: 跨子项 → reload(即时型也重载 — 跨子项世界不相容, WA-D3)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider({protocol: 'instant'}));
  t.register('lod', mkProvider({protocol: 'instant',
    tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near'}));
  assert.deepStrictEqual(t.plan('lod', 'far', mkState({item: 'ratio'})).kind, 'reload',
      '当前主变量是 ratio, 点即时型的 lod 槽仍判 reload');
});

test('plan: 空壳首进 → reload(wtItem 缺省空壳, 点槽即以重载进该子项, WA-D4)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider({protocol: 'instant'}));
  assert.deepStrictEqual(t.plan('ratio', 'new', mkState()).kind, 'reload',
      '空壳时点即时型槽也判 reload(没有已进场的子项, 即时切换无从谈起)');
});

/* ---------- ③′ reload 的 next 归一(G10 + §3.5 时序 2) ---------- */

test('plan reload: next 写目标槽参数与 wtItem, 其它已接入槽按基线归一(G10)', () => {
  const t = DemoTiers.mk();
  t.register('size', mkProvider({protocol: 'reload', baseline: 'now',
    tiers: [{id: 'now', label: '现状'}, {id: 'big', label: '大'}]}));
  t.register('ratio', mkProvider({protocol: 'instant'}));
  t.register('lod', mkProvider({protocol: 'reload',
    tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near'}));
  const r = t.plan('lod', 'far', mkState({
    item: 'ratio',
    params: {wtDemo: '1', wtRatio: 'new', wtSize: '480', wtLod: 'near', foo: 'bar'},
  }));
  assert.strictEqual(r.kind, 'reload');
  assert.strictEqual(r.next.wtLod, 'far', '目标槽参数 = 目标档');
  assert.strictEqual(r.next.wtItem, 'lod', 'wtItem = 发起槽');
  assert.strictEqual(r.next.wtRatio, 'now', '其它已接入槽回基线(G10: 其余槽停在基线档)');
  assert.strictEqual(r.next.wtSize, 'now', '已接入的尺寸槽同样归一');
  assert.strictEqual(r.next.wtDemo, '1', '非槽参数原样保留');
  assert.strictEqual(r.next.foo, 'bar', '未知参数原样保留(I5)');
  assert.ok(!('wtPose' in r.next), 'wtPose 由宿主在重载前重写, plan 在 next 里清除旧值');
  assert.ok(!('wtState' in r.next), 'wtState 同上');
});

test('plan reload: 发起子项的 fixedTiers 覆盖基线(裁定 ③: T-W2c 可声明 size=320)', () => {
  const mk = (lodFixedTiers) => {
    const t = DemoTiers.mk();
    t.register('size', mkProvider({protocol: 'reload', baseline: 'now',
      tiers: [{id: 'now', label: '现状'}, {id: '320', label: '320'}]}));
    t.register('lod', mkProvider({protocol: 'reload',
      tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near'}),
    lodFixedTiers); /* register 可选第三参 = item.fixedTiers 转记 */
    return t;
  };
  const t = mk();
  const t2 = mk({size: '320'});
  const plain = t.plan('lod', 'far', mkState({params: {wtSize: '480'}}));
  assert.strictEqual(plain.next.wtSize, 'now', '未声明 fixedTiers 时回基线');
  const fixed = t2.plan('lod', 'far', mkState({params: {wtSize: '480'}}));
  assert.strictEqual(fixed.next.wtSize, '320', 'fixedTiers 声明覆盖基线');
});

test('plan reload: 未接入槽的参数原样保留(归一只动已接入槽)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider({protocol: 'instant'}));
  const r = t.plan('ratio', 'new', mkState({
    item: 'ratio',
    params: {wtRatio: 'now', wtSize: '480', wtLod: 'near'},
  }));
  assert.strictEqual(r.kind, 'instant', '本槽即时型是主变量 → instant, 不是 reload');
  const t2 = DemoTiers.mk();
  t2.register('ratio', mkProvider({protocol: 'instant'}));
  t2.register('lod', mkProvider({protocol: 'reload',
    tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}], baseline: 'near'}));
  const r2 = t2.plan('lod', 'far', mkState({
    item: 'ratio',
    params: {wtRatio: 'new', wtSize: '480', wtLod: 'near'},
  }));
  assert.strictEqual(r2.next.wtSize, '480', '尺寸槽未接入: 参数原样保留不归一');
});

test('plan: 纯函数 — 同一(登记簿, state, 请求)恒得同一决策, 喂垃圾输入不抛错(I3)', () => {
  const t = DemoTiers.mk();
  t.register('ratio', mkProvider());
  const s = mkState({item: 'ratio', params: {wtRatio: 'now'}});
  assert.deepStrictEqual(t.plan('ratio', 'new', s), t.plan('ratio', 'new', s),
      '两次调用同一结果');
  for (const junk of [null, undefined, 42, 'x']) {
    assert.doesNotThrow(() => t.plan(junk, junk, junk), '垃圾输入不抛: ' + JSON.stringify(junk));
    assert.strictEqual(t.plan(junk, junk, junk).kind, 'none', '垃圾输入判 none');
  }
});

/* ---------- ④ DemoUrl ---------- */

test('DemoUrl.get: 正则解析单值, 缺参空串(vm 无 URLSearchParams, 蓝本 §3.6)', () => {
  assert.strictEqual(DemoUrl.get('?wtDemo=1&wtSize=320&x=2', 'wtSize'), '320');
  assert.strictEqual(DemoUrl.get('?wtDemo=1&wtSize=320', 'wtDemo'), '1');
  assert.strictEqual(DemoUrl.get('?wtDemo=1', 'wtSize'), '');
  assert.strictEqual(DemoUrl.get('', 'wtDemo'), '');
  assert.strictEqual(DemoUrl.get('?a=1&wtLod=near&#hash', 'wtLod'), 'near', '锚前参数可读');
});

test('DemoUrl.with: 写值替换 / 置 null 删除 / 其余保序', () => {
  assert.strictEqual(DemoUrl.with('?a=1&b=2', {b: '3'}), '?a=1&b=3', '已有参数替换');
  assert.strictEqual(DemoUrl.with('?a=1', {b: '2'}), '?a=1&b=2', '新参数追加');
  assert.strictEqual(DemoUrl.with('?a=1&b=2&c=3', {b: null}), '?a=1&c=3', '置 null 删除且保序');
  assert.strictEqual(DemoUrl.with('', {wtDemo: '1'}), '?wtDemo=1', '空串起步');
});

test('DemoUrl: serialize(parse(s)) 幂等(不变量 I5)', () => {
  const s = '?wtDemo=1&wtSize=320&foo=bar&wtLod=near&zz=1';
  const once = DemoUrl.serialize(DemoUrl.parse(s));
  const twice = DemoUrl.serialize(DemoUrl.parse(once));
  assert.strictEqual(twice, once, '二次往返字节不变');
  assert.ok(once.startsWith('?'), '归一产物仍是合法 query(带前导 ?)');
});

test('DemoUrl: 未知参数字节不变(I5)', () => {
  const s = '?wtDemo=1&foo=bar&weird=+%&=x&wtItem=lod';
  const out = DemoUrl.serialize(DemoUrl.parse(s));
  assert.strictEqual(DemoUrl.get(out, 'foo'), 'bar');
  assert.strictEqual(DemoUrl.get(out, 'weird'), '+%', '未知名与值的字节保真(不做 encode 往返)');
  assert.strictEqual(DemoUrl.get(out, 'wtItem'), 'lod');
});

test('DemoUrl.exitHref: 去掉全部 wt* 参数(wtSize 也在内), 其余原样(§3.6 退出语义)', () => {
  const href = 'index.html?wtDemo=1&wtSize=320&wtItem=lod&wtPose=1,2,3,0,0&perf=1&foo=bar';
  const out = DemoUrl.exitHref(href);
  assert.strictEqual(out, 'index.html?perf=1&foo=bar',
      '全部 wt* 参数去除(含 wtSize/wtPose), 其余原样保序');
  assert.strictEqual(DemoUrl.exitHref('index.html?foo=1'), 'index.html?foo=1', '无 wt* 时原样');
  assert.strictEqual(DemoUrl.exitHref('index.html?wtDemo=1'), 'index.html', '只剩 wt* 时清成裸路径');
});
