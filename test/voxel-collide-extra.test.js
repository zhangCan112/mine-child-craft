'use strict';
/* 引擎缝 collideExtra (js/voxel.js) 单测 — node --test (零依赖)
   运行: node --test test/voxel-collide-extra.test.js
   票 T-W2a W2a-01(arch-tw2a-demo-ratio.md §3.4 / §12.2): js/voxel.js 两行缝 —
   顶层 let collideExtra = null; collides() 末行 return false 改为
   「collideExtra !== null && collideExtra(minX, minY, minZ, maxX, maxY, maxZ)」。
   契约(票面括注一 + 方案 §3.4):
   - 缺省 null = 行为与从前逐字相同(多一次判空, 结果不变) — 无参数路径零行为变化,
     这是「主线默认路径零变化(行为口径)」在缝上的落点;
   - 赋值后生效: 钩子只在方块扫描无命中时被咨询(扫描命中即短路返回, 不咨询);
   - 入参是 collides 圈出的格范围(含端点, 整数) — 把契约钉在整格上: 亚格实心在
     这个缝上表达不出来(档三亚格件的碰撞按引擎 solid 旗标整格换算, 方案 §4.6);
   - 清空(置回 null)后恢复原行为。
   加载器: 与 test/voxel.test.js 同款 vm 装具(config.js + voxel.js 共享词法环境);
   collideExtra 是顶层 let, 经 getter/setter 桥接保持绑定同步。
   红绿形态: 「缝的名字与缺省 null」「赋值后生效」「清空后恢复」三条在红阶段红
   (API 缺失 ReferenceError / 行为缺断言红); 「缺省行为逐点相同」一条前后都绿。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadVoxel() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'voxel.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  /* input.js 的占位(仅 physics 在调用期读取); 本文件不跑 physics, 占位只为装具同构 */
  vm.runInContext('var keys = {}; var touchMove = {x:0, y:0}; var touchSprint = false;', ctx);
  vm.runInContext(`
    globalThis.__v = {
      world, getBlock, setBlockRaw, isSolid, PLAYER, B_FUSE, B_WATER,
      collides,
      /* collideExtra 顶层 let 桥接: getter/setter 保持与词法绑定同步(红阶段
         绑定不存在, 读 = 干净的 API 缺失红(ReferenceError), voxel.test.js 先例) */
      get collideExtra(){ return collideExtra; }, set collideExtra(v){ collideExtra = v; },
    };
  `, ctx);
  return ctx.__v;
}

function fill(v, x0, y0, z0, x1, y1, z1, id) {
  for (let x=x0; x<=x1; x++) for (let y=y0; y<=y1; y++) for (let z=z0; z<=z1; z++) v.setBlockRaw(x, y, z, id);
}

/* 期望值的独立来源: 方案 §3.4 / voxel.js collides 的规格式 — 按 ε 收缩圈出
   AABB 格范围, 逐格 isSolid(getBlock)。测试本地独立实现, 不调 v.collides。 */
function expectedCollides(v, px, py, pz) {
  const EPS = 1e-4;
  const minX = Math.floor(px - PLAYER_HX + EPS); const maxX = Math.floor(px + PLAYER_HX - EPS);
  const minY = Math.floor(py + EPS); const maxY = Math.floor(py + PLAYER_HEIGHT - EPS);
  const minZ = Math.floor(pz - PLAYER_HZ + EPS); const maxZ = Math.floor(pz + PLAYER_HZ - EPS);
  for (let x=minX; x<=maxX; x++) {
    for (let y=minY; y<=maxY; y++) {
      for (let z=minZ; z<=maxZ; z++) {
        if (v.isSolid(v.getBlock(x, y, z))) return true;
      }
    }
  }
  return false;
}
/* PLAYER 尺寸常量: 从桥接表读一次作期望式的输入(值本身由 test/conventions 与
   config.js 守门, 这里只取数) */
let PLAYER_HX; let PLAYER_HZ; let PLAYER_HEIGHT;

/* 一组采样点: 空世界空中 / 贴地面顶 / 嵌入方块内部 / 方块边缘擦面(ε 收缩语义),
   每点期望值由 expectedCollides 独立给出 — 与实现逐点比对(缺省行为逐字相同) */
function samplePoints() {
  return [
    {x: 60.5, y: 40.5, z: 60.5}, /* 空中, 周围全空气 */
    {x: 60.5, y: 41.0, z: 60.5}, /* 恰站在 y=40 方块顶面(顶面 y=41, ε 收缩=不碰撞) */
    {x: 60.5, y: 40.2, z: 60.5}, /* 嵌入方块内部 */
    {x: 60.0 + PLAYER_HX - 1e-5, y: 41.0, z: 60.5}, /* 水平擦边: 仍未进格 */
    {x: 60.0 + PLAYER_HX + 1e-3, y: 41.0, z: 60.5}, /* 水平进格 1mm */
  ];
}

test('缝的名字与缺省: collideExtra 顶层存在且缺省 null', () => {
  const v = loadVoxel();
  PLAYER_HX = v.PLAYER.hx; PLAYER_HZ = v.PLAYER.hz; PLAYER_HEIGHT = v.PLAYER.height;
  assert.strictEqual(v.collideExtra, null, 'collideExtra 缺省 null(缺省 = 行为与从前逐字相同)');
});

test('缺省行为: collideExtra 为 null 时 collides 与规格式逐点相同 — 前后都绿', () => {
  const v = loadVoxel();
  PLAYER_HX = v.PLAYER.hx; PLAYER_HZ = v.PLAYER.hz; PLAYER_HEIGHT = v.PLAYER.height;
  /* 布景: 一层石地板 + 一根柱子, 采样点跨空中/贴面/嵌入/擦边 */
  fill(v, 58, 40, 58, 64, 40, 64, 3);
  fill(v, 62, 41, 62, 62, 43, 62, 3);
  const pts = samplePoints().concat([{x: 62.5, y: 42.0, z: 62.5}]);
  for (const p of pts) {
    assert.strictEqual(v.collides(p.x, p.y, p.z), expectedCollides(v, p.x, p.y, p.z),
        '点 (' + p.x + ', ' + p.y + ', ' + p.z + ') 缺省行为与规格式相同');
  }
  /* 已知锚(独立真值, 防期望式与实现同源漂移): 嵌石=真, 空中=假, 立于顶面=假 */
  assert.strictEqual(v.collides(62.5, 42.0, 62.5), true, '已知锚: 石柱内部=碰撞');
  assert.strictEqual(v.collides(55.5, 44.5, 55.5), false, '已知锚: 远处空中=不碰撞');
  assert.strictEqual(v.collides(60.5, 41.0, 60.5), false, '已知锚: 恰立顶面(ε 收缩)=不碰撞');
});

test('赋值后生效: 钩子被咨询且入参为含端点整数格范围; 方块命中时不咨询', () => {
  const v = loadVoxel();
  PLAYER_HX = v.PLAYER.hx; PLAYER_HZ = v.PLAYER.hz; PLAYER_HEIGHT = v.PLAYER.height;
  fill(v, 58, 40, 58, 64, 40, 64, 3); /* 地板: 顶面 y=41 */
  const calls = [];
  v.collideExtra = function(x0, y0, z0, x1, y1, z1) {
    calls.push([x0, y0, z0, x1, y1, z1]);
    return true;
  };
  /* (a) 空中点: 方块扫描无命中 → 钩子被咨询恰一次, collides 为真 */
  assert.strictEqual(v.collides(70.5, 44.5, 70.5), true, '钩子返回真 → collides 真');
  assert.strictEqual(calls.length, 1, '空中点恰咨询一次(实际 ' + calls.length + ' 次)');
  /* 入参 = ε 收缩后的整数格范围(含端点); 独立算期望范围比对 */
  const EPS = 1e-4; const P = v.PLAYER;
  const want = [
    Math.floor(70.5 - P.hx + EPS), Math.floor(44.5 + EPS), Math.floor(70.5 - P.hz + EPS),
    Math.floor(70.5 + P.hx - EPS), Math.floor(44.5 + P.height - EPS), Math.floor(70.5 + P.hz - EPS),
  ];
  assert.deepStrictEqual(calls[0], want, '入参=格范围(minX,minY,minZ,maxX,maxY,maxZ), 整数含端点');
  for (const n of calls[0]) assert.ok(Number.isInteger(n), '范围端点必须是整数(契约钉在整格上)');
  /* (b) 钩子返回假 → collides 假 */
  v.collideExtra = function() {
    calls.push('x'); return false;
  };
  calls.length = 0;
  assert.strictEqual(v.collides(70.5, 44.5, 70.5), false, '钩子返回假 → collides 假');
  assert.strictEqual(calls.length, 1, '钩子仍被咨询恰一次');
  /* (c) 方块扫描已命中 → 短路返回, 不咨询钩子 */
  calls.length = 0;
  v.collideExtra = function() {
    calls.push('hit'); return true;
  };
  assert.strictEqual(v.collides(60.5, 40.5, 60.5), true, '石内点照常真');
  assert.strictEqual(calls.length, 0, '方块命中短路, 钩子不被咨询');
});

test('清空后恢复: 置回 null 后行为与从前相同, 钩子不再被咨询', () => {
  const v = loadVoxel();
  PLAYER_HX = v.PLAYER.hx; PLAYER_HZ = v.PLAYER.hz; PLAYER_HEIGHT = v.PLAYER.height;
  fill(v, 58, 40, 58, 64, 40, 64, 3);
  assert.strictEqual(v.collideExtra, null, '前置: 缺省 null');
  let consulted = 0;
  v.collideExtra = function() {
    consulted++; return true;
  };
  assert.strictEqual(v.collides(70.5, 44.5, 70.5), true, '前置: 赋值后生效');
  v.collideExtra = null;
  consulted = 0;
  assert.strictEqual(v.collides(70.5, 44.5, 70.5), false, '清空后: 同一点回到不碰撞');
  assert.strictEqual(consulted, 0, '清空后钩子不再被咨询');
  for (const p of samplePoints()) {
    assert.strictEqual(v.collides(p.x, p.y, p.z), expectedCollides(v, p.x, p.y, p.z),
        '清空后行为与规格式逐点相同');
  }
});
