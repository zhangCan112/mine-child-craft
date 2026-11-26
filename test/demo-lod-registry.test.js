'use strict';
/* demo ③ 远处简化清单配套单测 (js/demo-lod-registry.js) — node --test (零依赖)
   运行: node --test test/demo-lod-registry.test.js
   规范守门(conventions.test.js)的 -registry 同名单测要求 — 对消费端断言
   (家族先例 test/demo-size-registry.test.js 同款): 清单数据对着消费者
   (js/demo-lod-core.js 纯函数与 js/demo-lod.js 装配)的取用方式逐条断言,
   防清单与消费方两处漂移。注意: 本文件是 T-W2c 施工线补建的规范配套件,
   不在派令暂存白名单原清单内 — 随票提交时需需求线追认(回执已登记)。
   覆盖面: 档位两段与基线(装配 provider.tiers/baseline 的数据源) ·
   槽值常量齐全且与 spec/W1-2 锚一致(core 的阈值/上界/预算切片直接读) ·
   书签 L0–L7 结构(id 序/两字名/内容系坐标范围/朝向弧度/俯瞰旗) —
   装配 bookmarks 的落位输入面。装载器: vm 共享词法环境按依赖序装载
   config.js → demo-lod-registry.js(数据 JSON 往返摊平, conventions §7.1)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadRegistry() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-lod-registry.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'),
      ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {
      tiers: (typeof DEMO_LOD_TIERS !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_LOD_TIERS)) : null,
      consts: (typeof DEMO_LOD_CONST !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_LOD_CONST)) : null,
      bms: (typeof DEMO_LOD_BOOKMARKS !== 'undefined') ?
        JSON.parse(JSON.stringify(DEMO_LOD_BOOKMARKS)) : null,
      chunk: (typeof CHUNK !== 'undefined') ? CHUNK : null,
    };
  `, ctx);
  return ctx.__v;
}

const v = loadRegistry();

test('registry 两段: id off/on、文案「关」「开」、基线 = 关(装配 provider 数据源)', () => {
  assert.ok(v.tiers, 'DEMO_LOD_TIERS 已定义(装配 provider.tiers 的唯一数据源)');
  assert.deepStrictEqual(v.tiers.map((t) => t.id), ['off', 'on'], '两段 id 序 off/on');
  assert.deepStrictEqual(v.tiers.map((t) => t.label), ['关', '开'], '两段文案逐字');
  assert.strictEqual(v.consts.baseline, 'off', '基线 = 关(装配 provider.baseline)');
});

test('registry 槽值: core 阈值/上界/预算的输入锚齐全且对 W1-2 §5.4 表', () => {
  assert.ok(v.consts, 'DEMO_LOD_CONST 已定义');
  /* 阈值锚(消费方 demoLodThresholds 读 ringR/hysteresis) */
  const tUp = v.consts.ringR * v.chunk;
  assert.strictEqual(tUp, 96, 'T↑ = R×16 = 96 格(W1-2 §5.4 走查主配置行)');
  assert.strictEqual(tUp + v.consts.hysteresis * v.chunk, 128,
      'T↓ = T↑ + B×16 = 128 格(外挂滞回)');
  /* 上界锚(消费方 demoLodCeiling) */
  const r = v.consts.ringR + v.consts.hysteresis;
  assert.strictEqual(Math.floor(Math.PI * r * r), 201,
      '上界盘 ⌊π(R+B)²⌋ = 201(需求线裁定口径)');
  /* 预算锚(装配每帧切片读 flipBudget)与启用阈值(挂载闸读 enableSize) */
  assert.strictEqual(v.consts.flipBudget, 8, '翻转预算 8/帧(= VIEW.dispatch)');
  assert.strictEqual(v.consts.enableSize, 320, '启用尺寸阈值 320² 起');
  assert.strictEqual(v.consts.downsample, 2, '降采样倍率 N = 2(粗格边长)');
  assert.strictEqual(v.consts.wallMinHeight, 4, '大墙判据 高 ≥ 4');
  assert.strictEqual(v.consts.wallMinArea, 32, '大墙判据 面积 ≥ 32 格²');
});

test('registry 书签: L0–L7 序与两字名(W1-2 §7.2), 坐标/朝向面可落位', () => {
  assert.ok(v.bms && v.bms.length === 8, '八枚书签');
  assert.deepStrictEqual(v.bms.map((b) => b.id),
      ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7'], 'id 序 L0–L7');
  assert.deepStrictEqual(v.bms.map((b) => b.label),
      ['林缘', '雪带', '门楼', '雪眺', '水眺', '往返', '晃动', '跨界'],
      '两字名逐字(W1-2 §7.2)');
  for (const b of v.bms) {
    /* at = 内容系坐标(M2 − 80): 全部落在 160 内容核内且为有限值 */
    assert.ok(Number.isFinite(b.at.x) && b.at.x >= 0 && b.at.x < 160,
        b.id + ' at.x 内容系在核内(实 ' + b.at.x + ')');
    assert.ok(Number.isFinite(b.at.z) && b.at.z >= 0 && b.at.z < 160,
        b.id + ' at.z 内容系在核内(实 ' + b.at.z + ')');
    /* 朝向存弧度(trap #28): |yaw| ≤ 2π 且有限 */
    assert.ok(Number.isFinite(b.yaw) && Math.abs(b.yaw) <= Math.PI * 2 + 1e-9,
        b.id + ' yaw 是弧度(实 ' + b.yaw + ')');
    assert.ok(Number.isFinite(b.pitch), b.id + ' pitch 已给(弧度)');
    assert.ok(typeof b.look === 'string' && b.look.length > 0,
        b.id + ' look 看什么一句在');
  }
  /* 俯瞰两站带 cam 旗(装配抬相机 48 格), 平视站不带 */
  assert.deepStrictEqual(v.bms.filter((b) => b.cam).map((b) => b.id), ['L3', 'L4'],
      '俯瞰旗恰 L3/L4(雪眺/水眺)');
  /* 走3 站位正踩区块边界(内容系 x = 112 → 世界 = 112 + o; 边界性由
     M2 坐标 192 = 12×16 传递 — 内容 + o 后 o 为 16 的倍数仍边界) */
  const l7 = v.bms.filter((b) => b.id === 'L7')[0];
  assert.strictEqual(l7.at.x, 112, 'L7 内容系 x = 112(M2 192 − 80)');
});
