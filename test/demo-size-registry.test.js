'use strict';
/* demo ② 尺寸档清单唯一权威单测 (js/demo-size-registry.js) — node --test (零依赖)
   运行: node --test test/demo-size-registry.test.js
   票 T-W2b; 规格 = W1-3 定稿整份(docs/design/world-tuning-map-expansion-
   sample-visual-spec.md)。-registry 契约(conventions §1): 清单唯一权威,
   数据只此一份 — 本文件锁清单面:
   - DEMO_SIZE_TIERS: 三段 id/label(spec §8.1 「文案 = 边长 160²/320²/480²,
     不另起别名」); 档 id 进 URL(宿主 DEMO_TIER_ID_RE 白名单)。
   - DEMO_SIZE_CONST: 五条界面文案逐字(「切换中」「落不到」= §8.1 文案表;
     Z2/Z3 占位文案变体「本档无新区」= §8.4 本项专属)。
   - DEMO_SIZE_BOOKMARKS: 八枚 Z0–Z7(spec §8.3 稳定锚名); Z0/Z1/Z2 用内容
     坐标(各档世界坐标 = 内容 + o, spec §1.4), Z3 分档给站(320² (−15.5, 86.5)
     / 480² (−55.5, 86.5), spec §8.3 表行), Z4–Z7 用回家落点来向键(消费
     advHomeArriveGate/advMapArriveAt 单一权威, 不抄坐标 — spec §7.2);
     朝向存弧度(trap #28 家族口径, 0 = 北、90° = 西 = π/2)。
   加载器: vm 单文件直载(纯数据零依赖; 与 demo-ratio-registry.test.js 同款)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadRegistry() {
  const ctx = vm.createContext({console});
  vm.runInContext(
      fs.readFileSync(path.join(__dirname, '..', 'js', 'demo-size-registry.js'), 'utf8'),
      ctx, {filename: 'demo-size-registry.js'});
  vm.runInContext(`
    globalThis.__v = {
      tiers: (typeof DEMO_SIZE_TIERS !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_SIZE_TIERS)) : null,
      consts: (typeof DEMO_SIZE_CONST !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_SIZE_CONST)) : null,
      bookmarks: (typeof DEMO_SIZE_BOOKMARKS !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_SIZE_BOOKMARKS)) : null,
    };
  `, ctx);
  /* 宿主域再摊平一次: vm 域 JSON.parse 产物仍是 vm Realm 的数组/对象,
     跨域 deepStrictEqual 被原型拦截(值全等也红) — 家族先例
     demo-ratio-registry.test.js 同款纪律(conventions §7.1 铁律 #1) */
  return JSON.parse(JSON.stringify(ctx.__v));
}

const flat = (o) => JSON.parse(JSON.stringify(o));

test('DEMO_SIZE_TIERS: 三段 id/label = 160²/320²/480²(§8.1 「不另起别名」)', () => {
  const v = loadRegistry();
  assert.ok(Array.isArray(v.tiers) && v.tiers.length === 3,
      '三段清单在(红: 空壳导出空对象)');
  assert.deepStrictEqual(v.tiers.map((t) => t.id), ['160', '320', '480'],
      '档 id = 边长(档位条 data-tier; 宿主 DEMO_TIER_ID_RE 白名单 ^[a-z0-9] 可容)');
  assert.deepStrictEqual(v.tiers.map((t) => t.label), ['160²', '320²', '480²'],
      '段文案 = 边长逐字(§8.1 「文案 = 边长, 不另起别名」)');
});

test('DEMO_SIZE_CONST: 界面文案逐字(§8.1 切换中/落不到 + §8.4 占位)', () => {
  const v = loadRegistry();
  assert.ok(v.consts && typeof v.consts === 'object', '常量清单在(红: 空壳)');
  assert.strictEqual(v.consts.reloadNote, '地图切换中……（重新生成世界）',
      '「切换中」文案逐字(spec §8.1 文案表)');
  assert.strictEqual(v.consts.missPrompt, '这一档没有你刚才站的位置，已回到出生点。',
      '「落不到」文案逐字(spec §8.1 文案表)');
  assert.strictEqual(v.consts.placeholder, '本档无新区',
      'Z2/Z3 占位文案变体(spec §8.4 「本项专属」)');
});

test('DEMO_SIZE_BOOKMARKS: 八枚 Z0–Z7, 站位锚对表(spec §8.3 表行)', () => {
  const v = loadRegistry();
  assert.ok(Array.isArray(v.bookmarks) && v.bookmarks.length === 8,
      '八枚书签(红: 空壳)');
  assert.deepStrictEqual(v.bookmarks.map((b) => b.id),
      ['Z0', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7'], '书签名 Z0..Z7(spec §0.3 编号对照)');
  const at = (id) => flat(v.bookmarks.filter((b) => b.id === id)[0]);
  /* 站位锚 = 内容系(160 基准, 世界 = 内容 + o — spec §1.4; 系别疫苗:
     design-lead 2026-11-26 三驳同病, 坐标系写进断言注释) */
  assert.deepStrictEqual(at('Z0').at, {x: 61.5, z: 76.5},
      'Z0 出生 = 内容 (61.5, 76.5)(160² 世界同值; 320² 世界 (141.5, 156.5) — 表 LAYOUT)');
  assert.deepStrictEqual(at('Z1').at, {x: 80, z: 80},
      'Z1 图心 = 内容 (80, 80) = (S/2, S/2)(各档世界 (80+o, 80+o))');
  assert.deepStrictEqual(at('Z2').at, {x: 32.5, z: 86.5},
      'Z2 核界 = 内容 (32.5, 86.5)(320² 世界 (112.5, 166.5))');
  assert.deepStrictEqual(at('Z3').at, {160: null, 320: {x: -15.5, z: 86.5}, 480: {x: -55.5, z: 86.5}},
      'Z3 远圈分档给站(内容系, spec §8.3 表行: 320²/480² 内容坐标不同; ' +
      '320² 世界 (64.5, 166.5) / 480² 世界 (104.5, 246.5))');
  /* Z4–Z7 = 回家落点(来向键, 消费 advHomeArriveGate/advMapArriveAt 单一权威,
     不抄坐标 — 挑新落点归 T-W4, 抄数必然滞后; 落点本身是世界系, 由权威现算:
     东向每档 +160 而非 +80 — spec §4.1 表两列笔误的教训, design-lead 2026-11-26) */
  for (const [id, gate] of [['Z4', 'snow'], ['Z5', 'desert'], ['Z6', 'swamp'], ['Z7', 'town']]) {
    assert.strictEqual(at(id).gate, gate, id + ' 带回家落点来向键 ' + gate);
    assert.strictEqual('at' in at(id), false, id + ' 不抄落点坐标(权威现算)');
  }
  /* 朝向存弧度(trap #28): Z0 朝西 = π/2, Z1 朝北 = 0, Z4 面朝图内由落点权威给 */
  assert.strictEqual(at('Z0').yaw, Math.PI / 2, 'Z0 朝 90°(西)存弧度');
  assert.strictEqual(at('Z1').yaw, 0, 'Z1 朝 0°(北)');
  assert.strictEqual(at('Z2').yaw, Math.PI / 2, 'Z2 朝 90°(西)');
});
