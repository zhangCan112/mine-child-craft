'use strict';
/* 地下分区建场 (AdventureUnderground, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-underground-core.test.js
   T-FOR-09(impl-plan §B.3 / §A.3): 本票恒等空壳——两批入口(advBuildUndergroundCarve
   = U 批 A 只掏不加件, 插湖后散矿前; advBuildUndergroundDress = U 批 B, 插两坑与
   山洞之后巢穴建场之前; U 稿 B.13 建场序两批)+五标准件(advBuildAdit / advBuildMine /
   advBuildCaveNet / advBuildShaft / advBuildSink)全部恒等空函数; 实体化在
   T-FOR-10(批 A)/ T-FOR-11(硐道接口厅)/ T-FOR-12(道具层)。
   断言面: 模块在册; 七入口在册且是函数; 恒等空壳直接调用零副作用零返回(裸
   require 调用期零依赖直证); 维度门义务注记(T-FOR-03 F1 红线: 实体化时凡消费
   行旗标/档位的入口必须带 advDim 门——头注写明义务, 防实体化票漏门)。
   恒等的真断言(接线前后建场逐字节一致)在 test/adventure-core.test.js 的
   T-FOR-09 恒等差分(160²/480² 新旧 vm 差异空集)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILE = 'js/adventure-underground-core.js';

/* 模块在册(红基线首断言: 缺席即红, 消息指向缺席文件) */
let U = null;
let loadErr = null;
try {
  U = require('../' + FILE);
} catch (e) {
  loadErr = e;
}

const ENTRIES = [
  'advBuildUndergroundCarve', /* U 批 A: 只掏不加件(湖后散矿前) */
  'advBuildUndergroundDress', /* U 批 B: 硐道口+接口厅+保底矿+液体+道具(两坑山洞后) */
  'advBuildAdit', /* 标准件: 硐道+灯房+支架门+保底矿 */
  'advBuildMine', /* 标准件: 矿场(车场/环巷/支架/轨道) */
  'advBuildCaveNet', /* 标准件: 洞穴网(折线隧道+岔口厅+盲龛) */
  'advBuildShaft', /* 标准件: 3×3 中心柱螺旋井筒 */
  'advBuildSink', /* 标准件: 落水洞(干井口+水垫+浅阶) */
];

test('模块在册: js/adventure-underground-core.js 可装载(T-FOR-09 红基线)', () => {
  assert.ok(U, FILE + ' 缺席(T-FOR-09 红基线): ' + (loadErr && loadErr.message));
});

test('七入口在册且是函数: 两批入口 + 五标准件(T-FOR-10/11/12 的接线锚)', () => {
  assert.ok(U, '模块缺席, 本测依赖它在册');
  for (const name of ENTRIES) {
    assert.strictEqual(typeof U[name], 'function', name + ' 是函数(接线锚在册)');
  }
});

test('恒等空壳: 七入口逐个直接调用零副作用零返回(裸 require 调用期零依赖直证)', () => {
  assert.ok(U, '模块缺席, 本测依赖它在册');
  /* 裸 require(本文件没装任何引擎件): 空壳调用若实现里写了方块/读了世界面
     (setBlockRaw 等)会当场 ReferenceError——恒等空壳的调用期零依赖直证 */
  for (const name of ENTRIES) {
    assert.strictEqual(U[name](), undefined,
        name + '() 调用零返回(恒等空壳; 若写了方块必因 setBlockRaw 未定义而炸)');
  }
});

test('维度门义务注记: 头注写明实体化时须带维度门(T-FOR-03 F1 红线防漏门)', () => {
  assert.ok(U, '模块缺席, 本测依赖它在册');
  const src = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
  assert.ok(src.indexOf('维度门') >= 0,
      '头注须注记「实体化时凡消费行旗标/档位须带 advDim 门」的义务(T-FOR-03 F1)');
  assert.ok(src.indexOf('B.13') >= 0,
      '头注写明两批插入位出处(U 稿 B.13 建场序: 批 A 湖后散矿前, 批 B 两坑山洞后)');
});
