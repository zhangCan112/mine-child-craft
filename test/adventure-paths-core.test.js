'use strict';
/* 路网与引导物建场件 (AdventurePaths, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-paths-core.test.js
   T-FOR-09(impl-plan §B.3 / §A.3): 本票只建模块与恒等入口(advBuildPaths 空壳),
   实体化(路床四径/外环/内环 + 灯柱/家向石/路标石/冷篝火/起飞坪 + advPathCorridorAt)
   在 T-FOR-15。K / N / S 三分区共用的建场件仓——装载位在 junction-registry 之后、
   分区核心之前(index.html 相对序, 依赖方向 §A.2)。
   断言面: 模块在册; 恒等入口在册且直接调用零副作用零返回(空函数体不读全局——
   require 无需任何引擎件在场, 调用期解析纪律的直证); 加载零副作用。
   恒等的真断言(接线前后建场逐字节一致)在 test/adventure-core.test.js 的
   T-FOR-09 恒等差分(160²/480² 新旧 vm 差异空集)。 */
const test = require('node:test');
const assert = require('node:assert');

/* 模块在册(红基线首断言: 缺席即红, 消息指向缺席文件) */
let P = null;
let loadErr = null;
try {
  P = require('../js/adventure-paths-core.js');
} catch (e) {
  loadErr = e;
}

test('模块在册: js/adventure-paths-core.js 可装载(T-FOR-09 红基线)', () => {
  assert.ok(P, 'js/adventure-paths-core.js 缺席(T-FOR-09 红基线): ' + (loadErr && loadErr.message));
});

test('恒等入口 advBuildPaths 在册且是函数(T-FOR-15 实体化的接线锚)', () => {
  assert.ok(P, '模块缺席, 本测依赖它在册');
  assert.strictEqual(typeof P.advBuildPaths, 'function', 'advBuildPaths 是函数');
});

test('恒等空壳: 直接调用零副作用零返回(裸 require 无引擎件在场, 调用期解析纪律直证)', () => {
  assert.ok(P, '模块缺席, 本测依赖它在册');
  /* 裸 require(本文件没装任何引擎件): 空壳调用若实现里读了世界面/引擎全局
     (setBlockRaw 等)会当场 ReferenceError——恒等空壳的调用期零依赖直证 */
  assert.strictEqual(P.advBuildPaths(), undefined,
      'advBuildPaths() 调用零返回(恒等空壳; 若写了方块必因 setBlockRaw 未定义而炸)');
});
