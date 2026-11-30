'use strict';
/* 北分区建场 (AdventureNorth, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-north-core.test.js
   T-FOR-09(impl-plan §B.3 / §A.3): 本票恒等空壳——advBuildNorth 恒等空函数,
   N 分区实体化(N 稿 B/F 节各件)随 N 线建场票。分区之间零依赖, 交界几何只经
   junction-registry(A-N-MINE 井口心等锚点表); 装载位紧随 adventure-dims-core
   之后(index.html 相对序)。
   断言面: 模块在册; 恒等入口在册且直接调用零副作用零返回(裸 require 调用期
   零依赖直证)。恒等的真断言(接线前后建场逐字节一致)在 test/adventure-core
   .test.js 的 T-FOR-09 恒等差分(160²/480² 新旧 vm 差异空集)。 */
const test = require('node:test');
const assert = require('node:assert');

/* 模块在册(红基线首断言: 缺席即红, 消息指向缺席文件) */
let N = null;
let loadErr = null;
try {
  N = require('../js/adventure-north-core.js');
} catch (e) {
  loadErr = e;
}

test('模块在册: js/adventure-north-core.js 可装载(T-FOR-09 红基线)', () => {
  assert.ok(N, 'js/adventure-north-core.js 缺席(T-FOR-09 红基线): ' + (loadErr && loadErr.message));
});

test('恒等入口 advBuildNorth 在册且是函数(N 线实体化票的接线锚)', () => {
  assert.ok(N, '模块缺席, 本测依赖它在册');
  assert.strictEqual(typeof N.advBuildNorth, 'function', 'advBuildNorth 是函数');
});

test('恒等空壳: 直接调用零副作用零返回(裸 require 无引擎件在场, 调用期解析纪律直证)', () => {
  assert.ok(N, '模块缺席, 本测依赖它在册');
  /* 裸 require(本文件没装任何引擎件): 空壳调用若实现里写了方块/读了世界面
     (setBlockRaw 等)会当场 ReferenceError——恒等空壳的调用期零依赖直证 */
  assert.strictEqual(N.advBuildNorth(), undefined,
      'advBuildNorth() 调用零返回(恒等空壳; 若写了方块必因 setBlockRaw 未定义而炸)');
});
