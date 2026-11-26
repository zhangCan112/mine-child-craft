'use strict';
/* demo ② 尺寸档纯核心单测 (js/demo-size-core.js) — node --test (零依赖)
   运行: node --test test/demo-size-core.test.js
   票 T-W2b(docs/world-tuning-tickets.md L613-647); 规格 = W1-3 定稿整份
   (docs/design/world-tuning-map-expansion-sample-visual-spec.md)。
   本文件锁 demo ② 的三件纯函数面(装配 js/demo-size.js 消费):
   - demoSizeNote(tierId, speed): 第 2 行当前档一句话(spec §8.1 文案表;
     「秒数与倍数随槽值走、不写死」——秒数 = 出生点到西缘的距离 (61.5 + o)
     ÷ 步速, 倍数 = (S ÷ 160)²; 步速回退 5.0 时 320² 自动变约 28 秒 = spec
     原文锚)。不可信档名(240 备选 / 垃圾值)回 ''(trap #2 同款防御)。
   - demoSizeSameSpot(from, oFrom, oTo): 同位规则第二情形的内容坐标换算
     (spec §8.2「自由走动中 → 内容坐标同位: 世界坐标 + (Δo, Δo)」;
     spec §10.5 宿主线: captureState / restoreState 须带内容坐标重新就位)。
     锚 = 表 LAYOUT: 出生点内容 (61.5, 76.5), 320² 世界 (141.5, 156.5),
     480² 世界 (221.5, 236.5)(探针 .scratch/tw2b/probe-size-values.cjs
     ADV_SPAWN 三档真值逐值一致)。
   - demoSizeCanLand(spot, ctx): 同位规则第三情形「落不到」的判据面
     (spec §8.2: 切到更小的档而站位在新区、屏障或水里 → 落不到回 Z0;
     判据 = 出新档世界界 ∨ 带矩形内 ∨ 屏障格 ∨ 水格, 四布尔由装配侧喂
     引擎真值(ADV_EDGE_GEOM 带矩形 / advNewlandRim / getBlock), 本函数
     只锁组合逻辑)。锚样例: 480² Z3 站位内容 (−55.5, 86.5)(spec §8.3)
     切 160² → 新世界 x = −55.5 出界 = 落不到; Z2 内容 (32.5, 86.5) 切
     160² → 世界 (32.5, 86.5) 核区内 = 可落。
   - demoSizeMissNote(label): 书签无落点的提示文案(spec §8.2 同位表
     「这一档没有『核界』, 已回到出生点。」(Z3 同理); label = 书签名)。
   加载器: vm 共享词法环境按依赖序装载 config.js → demo-size-registry.js
   → demo-size-core.js(与 demo-ratio-core.test.js 同款); 数据 JSON 往返
   摊平, 函数直接桥接调用(conventions §7.1 铁律 #1)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCore() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-size-registry.js', 'demo-size-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'),
        ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {
      tiers: (typeof DEMO_SIZE_TIERS !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_SIZE_TIERS)) : null,
      consts: (typeof DEMO_SIZE_CONST !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_SIZE_CONST)) : null,
      note: (typeof demoSizeNote === 'function') ? demoSizeNote : null,
      sameSpot: (typeof demoSizeSameSpot === 'function') ? demoSizeSameSpot : null,
      canLand: (typeof demoSizeCanLand === 'function') ? demoSizeCanLand : null,
      missNote: (typeof demoSizeMissNote === 'function') ? demoSizeMissNote : null,
    };
  `, ctx);
  return ctx.__v;
}

const flat = (o) => JSON.parse(JSON.stringify(o));
const WALK = 4.317; /* PLAYER.speed 对齐值(config.js:121; 探针真值) */
const WALK_FALLBACK = 5.0; /* T1b 复验回退口径(spec §8.1「约 28 秒」锚) */

/* ---------- demoSizeNote: 第 2 行当前档一句话(spec §8.1 文案表逐字) ---------- */

test('demoSizeNote: 三档文案逐字 = spec §8.1 文案表(步速 4.317 现值)', () => {
  const v = loadCore();
  assert.equal(typeof v.note, 'function', 'demoSizeNote 是函数(红: 空壳无函数)');
  assert.strictEqual(v.note('160', WALK),
      '地图 160²——现状：边长 160 格，出生点走西缘约 14 秒。',
      '160² 文案逐字(秒数 = round(61.5 ÷ 4.317) = 14, 探针 walkWest 14.246)');
  assert.strictEqual(v.note('320', WALK),
      '地图 320²——边长 320 格，面积是现状的 4 倍；出生点走西缘约 33 秒。',
      '320² 文案逐字(秒数 = round(141.5 ÷ 4.317) = 33, 探针 32.777)');
  assert.strictEqual(v.note('480', WALK),
      '地图 480²——边长 480 格，面积是现状的 9 倍；出生点走西缘约 51 秒。',
      '480² 文案逐字(秒数 = round(221.5 ÷ 4.317) = 51, 探针 51.309)');
});

test('demoSizeNote: 秒数随步速走不写死(回退 5.0 → 320² 约 28 秒, spec §8.1 原文锚)', () => {
  const v = loadCore();
  assert.strictEqual(v.note('320', WALK_FALLBACK),
      '地图 320²——边长 320 格，面积是现状的 4 倍；出生点走西缘约 28 秒。',
      '步速回退 5.0: round(141.5 ÷ 5.0) = 28(spec 「320² 一句会自动变成约 28 秒」)');
  assert.strictEqual(v.note('160', WALK_FALLBACK),
      '地图 160²——现状：边长 160 格，出生点走西缘约 12 秒。',
      '160² 回退口径: round(61.5 ÷ 5.0) = 12');
});

test('demoSizeNote: 不可信档名回空串(240 备选档不进 demo, 垃圾值防御 trap #2)', () => {
  const v = loadCore();
  assert.strictEqual(v.note('240', WALK), '', '240 是备选档不进 demo 三段(spec §5.7)');
  assert.strictEqual(v.note('garbage', WALK), '', '垃圾档名回空串');
  assert.strictEqual(v.note('', WALK), '', '空档名回空串');
});

/* ---------- demoSizeSameSpot: 同位规则的内容坐标换算(spec §8.2) ---------- */

test('demoSizeSameSpot: 内容坐标同位(表 LAYOUT 出生点三档锚)', () => {
  const v = loadCore();
  assert.equal(typeof v.sameSpot, 'function', 'demoSizeSameSpot 是函数(红: 空壳无函数)');
  /* 480² 出生 (221.5, 25, 236.5) 切 320²(o 160→80): 同一内容点的 320² 世界坐标 */
  assert.deepStrictEqual(flat(v.sameSpot([221.5, 25, 236.5], 160, 80)),
      [141.5, 25, 156.5], '480 出生 → 320 同位 = 表 LAYOUT 320² 出生点 (141.5, 156.5)');
  /* 160² 出生 (61.5, 25, 76.5) 切 480²(o 0→160): ADV_SPAWN 三档真值(探针) */
  assert.deepStrictEqual(flat(v.sameSpot([61.5, 25, 76.5], 0, 160)),
      [221.5, 25, 236.5], '160 出生 → 480 同位 = 表 LAYOUT 480² 出生点 (221.5, 236.5)');
  /* o 不变(同档重载): 恒等 */
  assert.deepStrictEqual(flat(v.sameSpot([112.5, 25, 166.5], 80, 80)),
      [112.5, 25, 166.5], 'Δo = 0 恒等');
  /* y 不随平移(advShift 同款: 平移只动 x/z) */
  const out = flat(v.sameSpot([100, 30, 100], 0, 160));
  assert.strictEqual(out[1], 30, 'y 原样(高度不随内容平移)');
});

/* ---------- demoSizeCanLand: 落不到判据面(spec §8.2 第三情形) ---------- */

test('demoSizeCanLand: 出界/带内/屏障/水 = 落不到, 合法格 = 可落', () => {
  const v = loadCore();
  assert.equal(typeof v.canLand, 'function', 'demoSizeCanLand 是函数(红: 空壳无函数)');
  const ok = {S: 160, inBand: false, inRim: false, water: false};
  assert.strictEqual(v.canLand({x: 32.5, z: 86.5}, ok), true,
      '核区格(160² Z2 内容同位)可落');
  assert.strictEqual(v.canLand({x: -55.5, z: 86.5}, ok), false,
      '出新档世界界(x < 0)= 落不到(480² Z3 内容站位切 160² 的锚样例)');
  assert.strictEqual(v.canLand({x: 165, z: 86.5}, ok), false,
      'x ≥ S 出界 = 落不到');
  assert.strictEqual(v.canLand({x: 80, z: 2}, Object.assign({}, ok, {inBand: true})),
      false, '带矩形内 = 落不到(新区站位切小档落进带)');
  assert.strictEqual(v.canLand({x: 80, z: 40}, Object.assign({}, ok, {inRim: true})),
      false, '屏障格 = 落不到');
  assert.strictEqual(v.canLand({x: 80, z: 40}, Object.assign({}, ok, {water: true})),
      false, '水格 = 落不到');
  /* 扩容方向(160 → 480)同位点恒可落: 出界判定只对新档 S */
  assert.strictEqual(v.canLand({x: 32.5, z: 86.5}, {S: 480, inBand: false, inRim: false, water: false}),
      true, '小档内容坐标在大档核区内 = 可落(同位规则: 切大档不落不到)');
});

/* ---------- demoSizeMissNote: 书签无落点提示(spec §8.2 同位表) ---------- */

test('demoSizeMissNote: Z2/Z3 在 160² 无落点的提示逐字(「(Z3 同理)」)', () => {
  const v = loadCore();
  assert.equal(typeof v.missNote, 'function', 'demoSizeMissNote 是函数(红: 空壳无函数)');
  assert.strictEqual(v.missNote('核界'), '这一档没有『核界』，已回到出生点。',
      'Z2 提示逐字(spec §8.2 同位表)');
  assert.strictEqual(v.missNote('远圈'), '这一档没有『远圈』，已回到出生点。',
      'Z3 同理(spec 括注原文)');
});

/* ---------- registry 清单面断言在 test/demo-size-registry.test.js
   (conventions 守门: -registry 后缀必配同名单测; -core 同名亦然) ---------- */
