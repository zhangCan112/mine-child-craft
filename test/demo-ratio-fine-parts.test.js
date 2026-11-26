'use strict';
/* demo ① 档二细件单测 (registry 盒表 + demo-ratio.js 私有网格/实心集) — node --test
   运行: node --test test/demo-ratio-fine-parts.test.js
   票 T-W2a W2a-06(arch-tw2a-demo-ratio.md §11「W2a-06 档二细件」行 / §4.5 / §5.6):
   细件 = demo 私有网格 ＋ 细件格引擎留空气 ＋ 整格进细件实心集(方案 Q5/L442:
   collideExtra 谓词第三条「范围里有格在细件实心集里 → true」, Set 键 cellIdx)。
   盒表唯一来源 = DEMO_RATIO_FINE_PARTS(registry, 1/16 格 px 数组), 数值誊抄
   U9 §5.2 细件几何表(视觉规格 v1.0.4 稳定锚名「§5.2 细件几何」; MC 1.21.4 方块
   模型取证); 楼梯四向/栅栏连接旋转是【实现自由度】(U9 §5.2「验收只看朝向与
   尺寸」), demo 只用朝北楼梯(L459 设计定稿)与南北向栅栏(links 探针真值)。
   本测试即规格的 demo 侧契约(红方命名): 顶层恒在 demoFineMeshes(数组, 元素
   {x,y,z,kind}) 与 demoFineSolids(Set, 数值 cellIdx = (y*D+z)*W+x); 档一/三为空。
   排空纪律(方案 §5.6): 清自己的(私有网格+实心集)先于 loadScene; apply 往返幂等。
   红相: 盒表与私有面缺席 = 断言红(null-safe, 不让 TypeError 顶掉断言红)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkBoot} = require('./helpers/demo-boot.js');

/* registry 纯数据面: 4 文件浏览器序装载(§9.1); JSON 往返在宿主域完成
   (conventions §7.1 铁律 #1 — vm 域产物挂 vm 原型, 宿主 deepStrictEqual 假红;
   03 卡裁定③同款, 红方 06 红测首版再犯, 绿方打回成立) */
function loadRegistry() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-ratio-registry.js', 'demo-ratio-core.js',
    'demo-ratio-layout-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {parts: null, fine: []};
    if (typeof DEMO_RATIO_FINE_PARTS !== 'undefined') __v.parts = DEMO_RATIO_FINE_PARTS;
    DemoRatioLayout.build('fine', (x, y, z, id, part, meta) => {
      if (part === 'fine') __v.fine.push({x, y, z, kind: meta && meta.kind});
    });
  `, ctx);
  const toHost = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)));
  return {parts: toHost(ctx.__v.parts), fine: toHost(ctx.__v.fine)};
}

/* boot 缺省带 wtRatio=fine(档二) — 无 wtRatio 进场是档一(05 绿测锁定的宿主链:
   demoEnterItem → ctx.tier='' → apply('now')), 档二断言面必须显式指档 */
function bootTier(search) {
  const b = mkBoot({search: search || '?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=fine'});
  b.load();
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
  return b;
}
const flush = () => new Promise((r) => setImmediate(r));

/* ---------- 盒表守门(U9 §5.2 誊抄) ---------- */

test('W2a-06 盒表: DEMO_RATIO_FINE_PARTS 在册, 七族基准形 px 值逐键 = §5.2 誊抄', () => {
  const v = loadRegistry();
  assert.ok(v.parts, 'DEMO_RATIO_FINE_PARTS 在册(registry 数据面)');
  /* U9 §5.2 表(L451-457)逐行誊抄, px = 1/16 格, [x0,y0,z0,x1,y1,z1] */
  const want = {
    slab: [0, 0, 0, 16, 8, 16], /* 下半砖: 高 0.5 格占下半 */
    slabTop: [0, 8, 0, 16, 16, 16], /* 上半砖: 高 0.5 格占上半 */
    stairsLower: [0, 0, 0, 16, 8, 16], /* 楼梯下部件 = 同下半砖 */
    stairsUpperBase: [8, 8, 0, 16, 16, 16], /* 楼梯上部件, 基准形高台阶朝东(东半边上半高) */
    fencePost: [6, 0, 6, 10, 16, 10], /* 栅栏柱 4×16×4 px = 1/4 格粗 */
    fenceRailUpBase: [7, 12, 0, 9, 15, 9], /* 横档上档基准(朝北): 截面 2×3, 从格边伸到柱边 */
    fenceRailDownBase: [7, 6, 0, 9, 9, 9], /* 横档下档基准(朝北) */
  };
  assert.deepStrictEqual(v.parts, want, '七族基准形 px 盒逐键 = §5.2 誊抄(实得 ' +
      JSON.stringify(v.parts) + ')');
});

/* ---------- fine 槽 × 盒表 join(探针真值: 60 槽 kind 分布) ---------- */

test('W2a-06 join: 60 槽 kind 分布(探针真值)每族在盒表有部件映射, 无孤儿 kind', () => {
  const v = loadRegistry();
  assert.ok(v.parts, '前置: 盒表在册');
  /* kind → 部件键映射(红方规格; 旋转在实现侧现算, 基准形在此表) */
  const kindToParts = {
    slab: ['slab'], slabTop: ['slabTop'], stairs: ['stairsLower', 'stairsUpperBase'],
    fence: ['fencePost', 'fenceRailUpBase', 'fenceRailDownBase'], post: ['fencePost'],
  };
  const recs = v.fine;
  assert.strictEqual(recs.length, 60, 'fine 槽恰 60(03 卡锁定的同源数)');
  const byKind = {};
  for (const r of recs) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
  /* 探针真值(.scratch/tw2a-w06-preprobe.js, 2026-11-26): 檐板32+形一3=slab35,
     窗台1, 楼梯6, 栅栏15, 形三3=post */
  assert.deepStrictEqual(byKind, {slab: 35, slabTop: 1, stairs: 6, fence: 15, post: 3},
      'kind 分布 = 探针真值');
  for (const [kind, parts] of Object.entries(kindToParts)) {
    for (const p of parts) {
      assert.ok(Array.isArray(v.parts[p]), 'kind ' + kind + ' 的部件 ' + p + ' 在盒表在册');
    }
  }
});

/* ---------- 档二私有面: 私有网格清单 + 细件实心集 ---------- */

test('W2a-06 档二私有面: demoFineMeshes 60 实例(kind 分布同源), demoFineSolids 60 键', async () => {
  const b = bootTier('?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=fine');
  await flush();
  const meshes = b.probe('demoFineMeshes');
  assert.ok(Array.isArray(meshes), 'demoFineMeshes 恒在(数组; 实得 ' + typeof meshes + ')');
  assert.strictEqual(meshes.length, 60, '私有网格实例 = fine 槽数 60(实现前 0 = 真断言红)');
  const byKind = {};
  for (const m of meshes) byKind[m.kind] = (byKind[m.kind] || 0) + 1;
  assert.deepStrictEqual(byKind, {slab: 35, slabTop: 1, stairs: 6, fence: 15, post: 3},
      '私有面 kind 分布与发射槽同源');
  const size = b.probe('demoFineSolids.size');
  assert.strictEqual(size, 60, '细件实心集 = 60 键(整格进集, 方案 L442)');
  /* 样本键: 楼梯格 (61,27,66) 与窗台格 (65,25,81) 的 cellIdx 必须在集里 */
  const W = b.probe('WORLD_W');
  const D = b.probe('WORLD_D');
  const idx = (x, y, z) => (y * D + z) * W + x;
  const has = (x, y, z) => b.probe('demoFineSolids.has(' + idx(x, y, z) + ')');
  assert.strictEqual(has(61, 27, 66), true, '楼梯格实心键在册');
  assert.strictEqual(has(65, 25, 81), true, '窗台格实心键在册');
  assert.strictEqual(has(57, 28, 77), true, '檐板格实心键在册(出挑圈西角)');
  assert.strictEqual(has(66, 26, 85), false, '非槽格(形一下半砖上方空气列)不进集');
});

/* ---------- 碰撞面: collideExtra 谓词第三条(方案 L442) ---------- */

test('W2a-06 碰撞: 细件格整格实心(楼梯/窗台/檐板真), 门洞对照假, 实现前全假 = 红', async () => {
  const b = bootTier('?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=fine');
  await flush();
  /* 楼梯格 (61,27,66): AABB y∈[27.5,29.3] floor 27..29, 命中实心集键 → true */
  assert.strictEqual(b.probe('collides(61.5, 27.5, 66.5)'), true,
      '楼梯格整格实心(站坡道悬空半格 = 观感陈列 WA-9 的物理面)');
  assert.strictEqual(b.probe('collides(65.5, 25.5, 81.5)'), true, '窗台格整格实心');
  assert.strictEqual(b.probe('collides(57.5, 28.5, 77.5)'), true, '檐板格整格实心');
  /* 对照: 门洞两格空气(03 卡锁 y25/26)且不在集 → false; AABB y∈[25.0,26.8]
     floor 25..26 全空气(首版 25.5 的 AABB 27..29 撞 (61,27,78) 门楣, 恒真) */
  assert.strictEqual(b.probe('collides(61.5, 25.0, 78.5)'), false, '门洞对照假(细件面零污染)');
});

/* ---------- 排空幂等(方案 §5.6: 清自己的先于 loadScene; apply 往返) ---------- */

test('W2a-06 排空幂等: fine→now→fine 往返, 私有面清零重建计数不变; now/档一恒空', async () => {
  const b = bootTier('?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=fine');
  await flush();
  const first = b.probe('[demoFineMeshes.length, demoFineSolids.size]');
  assert.deepStrictEqual(first, [60, 60], '档二首轮 60/60');
  b.run('req-now.js', 'DemoHost.requestTier("ratio", "now");');
  await flush();
  assert.deepStrictEqual(b.probe('[demoFineMeshes.length, demoFineSolids.size]'), [0, 0],
      'now(档一)排空: 私有网格与实心集清零(档一无细件)');
  b.run('req-fine.js', 'DemoHost.requestTier("ratio", "fine");');
  await flush();
  assert.deepStrictEqual(b.probe('[demoFineMeshes.length, demoFineSolids.size]'), [60, 60],
      '再进档二重建 60/60(无累积 = 幂等可重入)');
  const meshA = b.probe('JSON.stringify(demoFineMeshes)');
  b.run('req-fine2.js', 'DemoHost.requestTier("ratio", "now");');
  await flush();
  b.run('req-fine3.js', 'DemoHost.requestTier("ratio", "fine");');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify(demoFineMeshes)'), meshA,
      '两轮往返后私有网格清单逐字节相同(确定性重放红线)');
  assert.deepStrictEqual(b.probe('[demoFineMeshes.length, demoFineSolids.size]'), [60, 60],
      '第三轮仍 60/60(场景普查无孤儿)');
});
