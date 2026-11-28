'use strict';
/* demo ① 档三覆盖层单测 (js/demo-ratio.js 覆盖层施加/还原 + 亚格现状件 + 等价探针)
   运行: node --test test/demo-ratio-overlay.test.js
   票 T-W2a W2a-07(arch-tw2a-demo-ratio.md §11「W2a-07 档三细格与覆盖层」行):
   覆盖层装配 = §2.3 三步(挂载存基线 / setK(k) = Object.assign(PLAYER, overlay) /
   k=1 还原) ＋ §2.5 时机(apply('small') = setK(1)→loadScene→setK(2)→站位换算,
   四步同一调用; 切回/回滚/退出 setK(1)); §12.3 切档行: apply('small') 后
   PLAYER.height === 3.6、VIEW.fogNear === 36(雾 18/28 随格长 ×2, 米制不变),
   apply('now') 后 PLAYER/CAM 与基线 deepStrictEqual。
   亚格现状件(§4.6): 档三花草 = 私有 crosses(51 实例)+引擎空气; 窗玻璃 = 私有
   pane+玻璃板所在 2×2×2 细格进实心集(§5.6); 档二细件面(06)在档三排空。
   碰撞等价探针(§12.3 CV-6「按米制三档同值」): 米制采样表三档逐点相同; 做精
   差异格(细件位)豁免——档一现状/档二整格实心/档三细格本来就不一样(WA-9);
   窗不算例外——贴玻璃板内外两侧三档皆真; 花草格心三档皆假。
   真实人物缩放(§2.7): 场景遍历自检 = 纯函数面(红方规格契约 demoRatioFindAvatarRoot:
   输入纯对象 children 树, 恰一根返回之, 零根/多根返回 null 且不缩放)。
   本测试即规格的 demo 侧契约(红方命名): demoCrossMeshes(档三花草 51 实例)。
   探针真值: .scratch/tw2a-w07-preprobe2.js(2026-11-26, boot 三档格锚矩阵) —
   窗 now=6/fine=68/small=0×8; 楼梯 small 下半 4 上半 0; 花草 small 全 0。
   红相: 全部断言红(覆盖层/亚格件/遍历函数缺席), 零装具炸。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkBoot} = require('./helpers/demo-boot.js');

const flush = () => new Promise((r) => setImmediate(r));

function bootTier(tier) {
  const b = mkBoot({search: '?wtDemo=1&wtItem=ratio&wtSize=240&wtRatio=' + tier});
  b.load();
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
  return b;
}

/* ---------- 覆盖层施加 / 还原(§2.3 §2.5 §12.3 切档行) ---------- */

test('W2a-07 覆盖层: apply(small) 后 PLAYER.height=3.6 且 fogNear=36, 切回 now 全表还原', async () => {
  const b = bootTier('now');
  await flush();
  const baseline = b.probe('JSON.stringify([PLAYER, CAM])');
  assert.strictEqual(b.probe('PLAYER.height'), 1.8, '档一基线 height=1.8(config 原值)');
  b.run('req-small.js', 'DemoHost.requestTier("ratio", "small");');
  await flush();
  assert.strictEqual(b.probe('PLAYER.height'), 3.6,
      '档三覆盖: height 1.8×2=3.6(§12.3 切档行原文; 实得 ' + b.probe('PLAYER.height') + ')');
  assert.strictEqual(b.probe('VIEW.fogNear'), 36, '雾随格长 ×2: 18→36(米制 9 格不变)');
  assert.strictEqual(b.probe('VIEW.fogFar'), 56, 'fogFar 28→56');
  const smallP = b.probe('JSON.stringify(PLAYER)');
  b.run('req-now2.js', 'DemoHost.requestTier("ratio", "now");');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify([PLAYER, CAM])'), baseline,
      '切回 now: PLAYER/CAM 与基线逐字段相等(§2.3 可逆; 实现前仍是覆盖值 = 红)');
  /* 覆盖是「整表替换不是叠加污染」: small→now→small 两轮逐字节同 */
  b.run('req-small2.js', 'DemoHost.requestTier("ratio", "small");');
  await flush();
  assert.strictEqual(b.probe('JSON.stringify(PLAYER)'), smallP,
      '覆盖可重入: 两轮 small 的 PLAYER 逐字节相同(幂等, 无二次乘 K)');
});

/* ---------- 档三亚格现状件: 花草私有 crosses + 玻璃板实心集(§4.6 §5.6) ---------- */

test('W2a-07 档三亚格件: 花草 51 私有实例+引擎空气; 玻璃板细格 8 键进实心集; 档二面排空', async () => {
  const b = bootTier('small');
  await flush();
  const crosses = b.probe('demoCrossMeshes');
  assert.ok(Array.isArray(crosses), 'demoCrossMeshes 恒在(数组; 实得 ' + typeof crosses + ')');
  assert.strictEqual(crosses.length, 51, '花草私有实例 = 51(与三档同源十字数一致)');
  const wheat = b.probe('worldCells[((30*WORLD_D)+124)*WORLD_W+102]');
  assert.strictEqual(wheat, 0, '花草格 (59,25,86)→细格 (102,30,124) 引擎空气(私有面不进格)');
  const W = b.probe('WORLD_W');
  const D = b.probe('WORLD_D');
  const idx = (x, y, z) => (y * D + z) * W + x;
  /* 窗洞 (64,26,81) 的 2×2×2 细格 (112,28,114) 起点 8 键全进实心集(§5.6 玻璃板条款) */
  let paneKeys = 0;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      for (let kk = 0; kk < 2; kk++) {
        if (b.probe('demoFineSolids.has(' + idx(112 + i, 28 + j, 114 + kk) + ')')) paneKeys++;
      }
    }
  }
  assert.strictEqual(paneKeys, 8, '玻璃板 8 细格全进实心集(实得 ' + paneKeys + ')');
  assert.strictEqual(b.probe('demoFineMeshes.length'), 0, '档二细件面在档三排空(06 契约的档三态)');
});

/* ---------- 碰撞等价探针(§12.3 CV-6): 米制采样表三档逐点相同 ---------- */

test('W2a-07 等价探针: 米制采样表三档逐点相同(豁免=细件做精格), 锚点绝对值成立', async () => {
  /* 米制采样点(home 坐标): [名, x, y, z, 期望] — 期望为三档共同值(设计推导 +
     探针 v3 实心面矩阵); 豁免点(细件做精位)不进表(§12.3「本来就不一样」) */
  const PTS = [
    ['door-lower', 61.5, 25.0, 78.5, false], /* 门洞下格: 三档空气 */
    ['hut-inside', 61.5, 25.0, 79.5, false], /* 屋内净空 */
    ['north-wall', 60.5, 25.5, 78.5, true], /* 北墙格 (60,25,78) 格心: 三档实心(探针 v3 ids=[6]; 首版 77.5 是屋外旷野格心, AABB 触不到墙) */
    ['wheat-heart', 59.5, 25.5, 86.5, false], /* 花草格心: 十字/私有皆不碰撞 */
    ['win-inner', 63.75, 26.5, 81.5, true], /* 贴玻璃板内侧: now 墙/fine 板/small 实心集 */
    ['win-outer', 65.25, 26.5, 81.5, true], /* 贴玻璃板外侧 */
    ['water', 58.5, 24.5, 87.5, false], /* 水路: fluid 非实心 */
    ['stopline-in', 79.4, 26.5, 80.5, false], /* 止步线内(谓词三档同条款) */
    ['stopline-out', 79.9, 26.5, 80.5, true], /* 止步线外: 整列实心 */
    ['form2-cell', 70.5, 25.5, 85.5, true], /* 形二展品(不削, 三档同) */
  ];
  const perTier = {};
  for (const tier of ['now', 'fine', 'small']) {
    const b = bootTier(tier);
    await flush();
    const k = tier === 'small' ? 2 : 1;
    const hits = [];
    for (const [, mx, my, mz] of PTS) {
      const w = b.probe('DemoRatioCore.toWorld([' + mx + ', ' + my + ', ' + mz + '], ' + k + ')');
      hits.push(b.probe('collides(' + w[0] + ', ' + w[1] + ', ' + w[2] + ')'));
    }
    perTier[tier] = hits;
  }
  /* 逐点三档相同(CV-6); 实现前 small 口径缺席 → 必红 */
  assert.deepStrictEqual(perTier.fine, perTier.now, 'fine ≡ now 逐点');
  assert.deepStrictEqual(perTier.small, perTier.now,
      'small ≡ now 逐点(米制等价: AABB 半径/高随格长 ×K — 实现面)');
  /* 绝对锚(防止「三档全真/全假」的假等价过闸) */
  const byName = Object.fromEntries(PTS.map((p, i) => [p[0], perTier.now[i]]));
  assert.strictEqual(byName['door-lower'], false, '锚: 门洞假');
  assert.strictEqual(byName['wheat-heart'], false, '锚: 花草心假(三档皆假 §12.3)');
  assert.strictEqual(byName['win-inner'], true, '锚: 贴板内侧真(三档皆真 §12.3)');
  assert.strictEqual(byName['win-outer'], true, '锚: 贴板外侧真');
  assert.strictEqual(byName['north-wall'], true, '锚: 墙真');
  assert.strictEqual(byName['stopline-out'], true, '锚: 止步线外真');
  assert.strictEqual(byName['water'], false, '锚: 水假');
});

/* ---------- 真实人物缩放: 场景遍历自检纯函数面(§2.7 §12.3) ---------- */

test('W2a-07 人物根遍历: demoRatioFindAvatarRoot 恰一根返回之, 零根/多根 null 且不缩放', () => {
  const v = loadDemo();
  assert.strictEqual(typeof v.findRoot, 'function',
      'demoRatioFindAvatarRoot 在(demo 顶层; 红方规格契约)');
  /* 纯对象树(不走 THREE): avatar 根 = Group 且子节点 ≥4 个「各含一个 Mesh 的 Group」 */
  const meshGroup = () => ({type: 'Group', children: [{type: 'Mesh', children: []}]});
  const avatarRoot = {type: 'Group', children: [
    meshGroup(), meshGroup(), meshGroup(), meshGroup(), meshGroup()]};
  const sceneKids = [{type: 'Light', children: []}, avatarRoot,
    {type: 'Group', children: []}];
  assert.strictEqual(v.findRoot(sceneKids), avatarRoot, '恰一根: 返回根引用');
  assert.strictEqual(v.findRoot([{type: 'Light', children: []}]), null,
      '零根: 返回 null(不缩放, 报状态是 demo 侧行为)');
  const twin = JSON.parse(JSON.stringify(avatarRoot));
  assert.strictEqual(v.findRoot([avatarRoot, twin]), null,
      '多根(人为同形结构): 返回 null 不缩放(§12.3「不缩放并报状态」)');
});

/* demo 顶层函数面装载(demo-ratio.js 单文件, config 前置) */
function loadDemo() {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const ctx = vm.createContext({console});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8'),
      ctx, {filename: 'config.js'});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'demo-ratio.js'), 'utf8'),
      ctx, {filename: 'demo-ratio.js'});
  return {
    findRoot: ctx.demoRatioFindAvatarRoot,
  };
}
