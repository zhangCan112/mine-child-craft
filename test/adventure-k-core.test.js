'use strict';
/* 核心分区建场 (AdventureK, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-k-core.test.js
   T-FOR-09(impl-plan §B.3 / §A.3): 本票恒等空壳——advBuildK 恒等空函数,
   K 分区「新件」入口(K 稿 B 节各件); **存量件的原地升级留在 adventure-core
   原函数**(望塔/广场/农田等不动窝)——advBuildK 只接新件, 这是模块边界的
   钉死语义。装载位紧随 adventure-dims-core 之后(index.html 相对序, 分区四件
   的最后一件)。
   断言面: 模块在册; 恒等入口在册且直接调用零副作用零返回(裸 require 调用期
   零依赖直证)。恒等的真断言(接线前后建场逐字节一致)在 test/adventure-core
   .test.js 的 T-FOR-09 恒等差分(160²/480² 新旧 vm 差异空集)。 */
const test = require('node:test');
const assert = require('node:assert');

/* 模块在册(红基线首断言: 缺席即红, 消息指向缺席文件) */
let K = null;
let loadErr = null;
try {
  K = require('../js/adventure-k-core.js');
} catch (e) {
  loadErr = e;
}

test('模块在册: js/adventure-k-core.js 可装载(T-FOR-09 红基线)', () => {
  assert.ok(K, 'js/adventure-k-core.js 缺席(T-FOR-09 红基线): ' + (loadErr && loadErr.message));
});

test('恒等入口 advBuildK 在册且是函数(K 线新件实体化票的接线锚)', () => {
  assert.ok(K, '模块缺席, 本测依赖它在册');
  assert.strictEqual(typeof K.advBuildK, 'function', 'advBuildK 是函数');
});

test('恒等空壳: 直接调用零副作用零返回(裸 require 无引擎件在场, 调用期解析纪律直证)', () => {
  assert.ok(K, '模块缺席, 本测依赖它在册');
  /* 裸 require(本文件没装任何引擎件): 空壳调用若实现里写了方块/读了世界面
     (setBlockRaw 等)会当场 ReferenceError——恒等空壳的调用期零依赖直证 */
  assert.strictEqual(K.advBuildK(), undefined,
      'advBuildK() 调用零返回(恒等空壳; 若写了方块必因 setBlockRaw 未定义而炸)');
});
