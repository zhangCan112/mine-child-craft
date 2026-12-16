'use strict';
/* 建造模式怪物栏核心 (js/build-mob-core.js) 单测 — node --test
   覆盖: 全怪物库 49 种/12 族分组 · 游荡框 · 落点解析 · 玩家占位 ·
   视线拾取(圆柱/遮挡/身高) · 存档行归一与分场景桶。 */
const test = require('node:test');
const assert = require('node:assert');
const {MOB_TYPES, FAMILIES} = require('../js/mob-registry.js');
const Core = require('../js/build-mob-core.js');

test('分组: 全怪物库 49 种按主族归 12 族(含农场动物 4 只, 排除 mix)', () => {
  const groups = Core.groups(MOB_TYPES, FAMILIES);
  assert.strictEqual(groups.length, 12, '12 个族');
  const total = groups.reduce((n, g) => n + g.members.length, 0);
  assert.strictEqual(total, 49, '45 战斗怪 + 4 农场动物 = 49');
  assert.strictEqual(groups[0].key, 'zombie_line', '首族按 order: 僵尸一家');
  const farm = groups[groups.length - 1];
  assert.strictEqual(farm.key, 'farm_line', '末族按 order: 农场一家');
  assert.deepStrictEqual(farm.members.slice().sort(), ['chicken', 'cow', 'pig', 'sheep']);
  const max = Math.max(...groups.map((g) => g.members.length));
  assert.strictEqual(max, 7, '最大族 = 骷髅一家 7 只(一排上限)');
  const sk = groups.find((g) => g.key === 'skeleton_line');
  assert.strictEqual(sk.members.length, 7);
  assert.ok(groups.every((g) => g.members.every((k) => k !== 'mix' && MOB_TYPES[k])),
      '每组只含真实怪物键');
  assert.strictEqual(groups.find((g) => g.key === 'dragon').members[0], 'dragon');
  assert.strictEqual(groups.find((g) => g.key === 'sea').members[0], 'shulker');
  /* 数据权威: 并集 = MOB_TYPES 除 mix 的全部键(无漏无重) */
  const all = new Set(groups.flatMap((g) => g.members));
  assert.strictEqual(all.size, 49, '无重复键');
  for (const k of Object.keys(MOB_TYPES)) {
    if (k === 'mix') continue;
    assert.ok(all.has(k), '漏怪: ' + k);
  }
});

test('游荡框: 以落点为中心 ±r; 贴边夹回世界内且恒含落点', () => {
  assert.deepStrictEqual(Core.wander(10, 20, 5, 100, 100), {x0: 5, x1: 15, z0: 15, z1: 25});
  /* 缺省半径 = WANDER_R */
  assert.deepStrictEqual(Core.wander(10, 20, undefined, 100, 100),
      {x0: 10 - Core.WANDER_R, x1: 10 + Core.WANDER_R, z0: 20 - Core.WANDER_R, z1: 20 + Core.WANDER_R});
  const left = Core.wander(2, 3, 5, 100, 100);
  assert.deepStrictEqual(left, {x0: 0, x1: 7, z0: 0, z1: 8});
  const right = Core.wander(98.5, 1, 5, 100, 100);
  assert.ok(right.x0 <= 98.5 && right.x1 >= 98.5 && right.x1 <= 99, '右缘含落点且不出界');
  assert.ok(right.z0 <= 1 && right.z1 >= 1 && right.z0 >= 0, '下缘同理');
  /* 极端贴边: 落点 0.5(最左格心) 与 9.5(最右格心), 世界宽 10 */
  const edge = Core.wander(0.5, 9.5, 5, 10, 10);
  assert.ok(edge.x0 >= 0 && edge.x0 <= 0.5 && edge.x1 >= 0.5 && edge.x1 <= 9.5, edge);
  assert.ok(edge.z0 >= 0 && edge.z0 <= 9.5 && edge.z1 >= 9.5 && edge.z1 <= 9.5, edge);
  const corner = Core.wander(9.5, 0.5, 5, 10, 10);
  assert.ok(corner.x0 <= 9.5 && corner.x1 >= 9.5 && corner.x1 <= 9.5, corner);
  assert.ok(corner.z0 >= 0 && corner.z0 <= 0.5 && corner.z1 >= 0.5, corner);
});

test('落点解析: 顶面/侧面/可覆盖块; 实心目标/越界/基岩层拒绝', () => {
  const blocks = {0: {name: '空气'}, 1: {name: '草方块'}, 9: {name: '花', replaceable: true}};
  const world = (map) => (x, y, z) => (map[x + ',' + y + ',' + z] || 0);
  const dims = {w: 32, d: 32, h: 40};
  const getA = world({'10,20,12': 1});
  /* 点草方块顶面 → 目标格一格之上, 落点 = 格心, y=脚底 */
  assert.deepStrictEqual(
      Core.target({x: 10, y: 20, z: 12, nx: 0, ny: 1, nz: 0}, getA, blocks, dims),
      {tx: 10, ty: 21, tz: 12, x: 10.5, y: 21, z: 12.5});
  /* 点侧面(空气侧) → 相邻格, 脚底 = 该空格底 */
  assert.deepStrictEqual(
      Core.target({x: 10, y: 20, z: 12, nx: 0, ny: 0, nz: 1}, getA, blocks, dims),
      {tx: 10, ty: 20, tz: 13, x: 10.5, y: 20, z: 13.5});
  /* 目标格是实心块 → 拒 */
  assert.strictEqual(Core.target({x: 10, y: 20, z: 12, nx: 0, ny: 1, nz: 0}, getA, blocks,
      {w: 32, d: 32, h: 21}), null, 'y 越上界(ty=21 >= h=21)拒');
  const getB = world({'10,20,12': 1, '10,21,12': 1});
  assert.strictEqual(Core.target({x: 10, y: 20, z: 12, nx: 0, ny: 1, nz: 0}, getB, blocks, dims),
      null, '目标格被实心块占住拒');
  /* 命中可覆盖块(花): 目标 = 被点格自身, 站在花所在格底(脚底 = 花格 y) */
  const getC = world({'11,21,12': 9, '11,20,12': 1});
  assert.deepStrictEqual(
      Core.target({x: 11, y: 21, z: 12, nx: 0, ny: 1, nz: 0}, getC, blocks, dims),
      {tx: 11, ty: 21, tz: 12, x: 11.5, y: 21, z: 12.5});
  /* 目标格是另一朵花 → 允许(可覆盖) */
  const getD = world({'10,21,13': 9});
  assert.deepStrictEqual(
      Core.target({x: 10, y: 21, z: 12, nx: 0, ny: 0, nz: 1}, getD, blocks, dims),
      {tx: 10, ty: 21, tz: 13, x: 10.5, y: 21, z: 13.5});
  /* 越界 / 基岩层(y<1) / 空命中 / 缺参 */
  assert.strictEqual(Core.target({x: 0, y: 20, z: 5, nx: -1, ny: 0, nz: 0}, getA, blocks, dims), null);
  assert.strictEqual(Core.target({x: 5, y: 1, z: 5, nx: 0, ny: -1, nz: 0}, world({}), blocks, dims), null,
      '目标 ty=0 拒(基岩层不站怪)');
  assert.strictEqual(Core.target(null, getA, blocks, dims), null);
  assert.strictEqual(Core.target({x: 10, y: 20, z: 12, nx: 0, ny: 1, nz: 0}, null, blocks, dims), null);
  assert.strictEqual(Core.target({x: NaN, y: 20, z: 12, nx: 0, ny: 1, nz: 0}, getA, blocks, dims), null);
});

test('玩家占位: 落点与主角身体盒相交才拒(同格/贴脸/垂直分离)', () => {
  const p = {hx: 0.3, hz: 0.3, height: 1.8};
  const player = {x: 10.5, y: 21, z: 10.5};
  const zombie = {hitR: 0.55, h: 1.9};
  assert.strictEqual(Core.blockedByPlayer({x: 10.5, y: 21, z: 10.5}, zombie, player, p), true,
      '同格站主角身上拒');
  assert.strictEqual(Core.blockedByPlayer({x: 11.5, y: 21, z: 10.5}, zombie, player, p), false,
      '相邻格(水平距 1.0 > 阈值)允许');
  assert.strictEqual(Core.blockedByPlayer({x: 10.5, y: 23, z: 10.5}, zombie, player, p), false,
      '站在主角头顶之上允许');
  assert.strictEqual(Core.blockedByPlayer({x: 10.5, y: 19, z: 10.5}, zombie, player, p), false,
      '在主角脚下一层允许(不重叠)');
  assert.strictEqual(Core.blockedByPlayer({x: 10.5, y: 22, z: 10.5}, {hitR: 0.55, h: 0.3},
      {x: 10.5, y: 22, z: 10.5}, p), true, '小怪落在主角身体所在层也拒');
  assert.strictEqual(Core.blockedByPlayer({x: 10.5, y: 21, z: 10.5}, zombie, player, p), true,
      '默认 hitR/h 缺失也按兜底尺寸拒');
  assert.strictEqual(Core.blockedByPlayer(null, zombie, player, p), false);
});

test('视线拾取: 命中最近目标 · 射程/遮挡/高度过滤 · 圆柱粗判', () => {
  const targets = [
    {name: 'near', x: 0, y: 0, z: -4, r: 0.6, h: 1.9},
    {name: 'far', x: 0, y: 0, z: -8, r: 0.6, h: 1.9},
    {name: 'tall', x: 2, y: 0, z: -5, r: 0.9, h: 3.5},
  ];
  const o = {x: 0, y: 1.5, z: 0};
  const d = {x: 0, y: 0, z: -1};
  assert.strictEqual(Core.pickRay(o, d, targets, 10).name, 'near', '同一方向取最近');
  assert.strictEqual(Core.pickRay(o, d, targets.slice(1), 10).name, 'far', '移除近的命中远的');
  assert.strictEqual(Core.pickRay(o, d, targets, 3), null, '超出 reach 不命中');
  assert.strictEqual(Core.pickRay(o, d, targets, 10, 2), null, '方块遮挡(blockT=2 < 目标距离 4)不命中');
  assert.strictEqual(Core.pickRay(o, d, targets, 10, 4.5).name, 'near', '方块在目标之后仍命中');
  /* 偏斜瞄准: 射线穿过/绕过 near 圆柱边缘(距离≈4, r=0.6: 临界角 asin(0.6/4)≈0.15) */
  const diagMiss = {x: Math.sin(0.2), y: 0, z: -Math.cos(0.2)};
  assert.strictEqual(Core.pickRay(o, diagMiss, [targets[0]], 10), null, '偏离超过半径不命中');
  const diagIn = {x: Math.sin(0.05), y: 0, z: -Math.cos(0.05)};
  assert.strictEqual(Core.pickRay(o, diagIn, [targets[0]], 10).name, 'near', '轻微偏斜仍在圆柱内');
  /* 高度: 仰射过高不命中(1.9 高怪, 脚 0 → 顶 1.9+0.35); 俯射在身体高度内命中 */
  const up = {x: 0, y: 0.8, z: -0.6};
  assert.strictEqual(Core.pickRay({x: 0, y: 1.5, z: 0}, up, [targets[0]], 10), null, '从头顶飞过');
  const high = {name: 'high', x: 0, y: 0, z: -4, r: 0.6, h: 1.9};
  const oHigh = {x: 0, y: 5, z: 0};
  assert.strictEqual(Core.pickRay(oHigh, d, [high], 10), null, '站高处平视射不到矮怪');
  /* 起点在圆柱内 → 仍命中(t 取正根) */
  const inside = {name: 'in', x: 0, y: 0, z: -0.1, r: 0.8, h: 1.9};
  assert.strictEqual(Core.pickRay(o, d, [inside], 10).name, 'in', '近身(起点已在体积内)命中');
  /* 俯视命中: 从上方斜看, 射线落在目标身体高度内 */
  const downDir = {x: 0, y: -0.5, z: -0.866};
  assert.strictEqual(Core.pickRay({x: 0, y: 3, z: 0}, downDir, [targets[0]], 10).name, 'near',
      '斜向下射线在身体高度内命中');
  /* 零水平分量(纯垂直射线)与空表安全 */
  assert.strictEqual(Core.pickRay(o, {x: 0, y: -1, z: 0}, targets, 10), null);
  assert.strictEqual(Core.pickRay(o, d, [], 10), null);
});

test('存档行归一: 丢弃坏类型/坏坐标/越界, 缺省 yaw=0, 不改入参; 分场景桶', () => {
  const dims = {w: 32, d: 32, h: 40};
  const raw = [
    {type: 'zombie', x: 10.5, y: 21, z: 12.5, yaw: 0.5},
    {type: 'cow', x: 0.5, y: 21, z: 31.5}, /* 动物(passive)合法, yaw 缺省 0 */
    {type: 'mix', x: 1, y: 21, z: 1}, /* 伪类型拒 */
    {type: 'nope', x: 1, y: 21, z: 1}, /* 未知类型拒 */
    {type: 'zombie', x: NaN, y: 21, z: 1}, /* 坏坐标拒 */
    {type: 'zombie', x: 32, y: 21, z: 1}, /* 越界(x>=w)拒 */
    {type: 'zombie', x: 1, y: 0, z: 1}, /* y<1 拒 */
    {type: 'zombie', x: 1, y: 40, z: 1}, /* y>=h 拒 */
    null, 'x', {type: 'dragon', x: 5, y: 30, z: 5, yaw: 'bad'}, /* 坏 yaw → 0 */
  ];
  const rawCopy = JSON.stringify(raw);
  const out = Core.rows(raw, MOB_TYPES, dims);
  assert.strictEqual(out.length, 3, '仅 3 条合法(含动物与末条 dragon)');
  assert.deepStrictEqual(out[0], {type: 'zombie', x: 10.5, y: 21, z: 12.5, yaw: 0.5});
  assert.deepStrictEqual(out[1], {type: 'cow', x: 0.5, y: 21, z: 31.5, yaw: 0});
  assert.deepStrictEqual(out[2], {type: 'dragon', x: 5, y: 30, z: 5, yaw: 0});
  assert.strictEqual(JSON.stringify(raw), rawCopy, '不改入参');
  assert.strictEqual(Core.rows('bad', MOB_TYPES, dims).length, 0);
  assert.strictEqual(Core.rows([{type: 'zombie', x: 1, y: 2, z: 3}], MOB_TYPES).length, 1,
      'dims 缺省不判越界');
  /* 分场景桶 */
  const by = Core.rowsByScene({house: out, basement: 'bad', empty: []}, MOB_TYPES, dims);
  assert.deepStrictEqual(Object.keys(by), ['house']);
  assert.strictEqual(by.house.length, 3);
  assert.deepStrictEqual(Core.rowsByScene(null, MOB_TYPES, dims), {});
  assert.deepStrictEqual(Core.rowsByScene([1, 2], MOB_TYPES, dims), {});
});

test('常量: WANDER_R=5 / FLY_LIFT=3.5(文档与实现同源钉)', () => {
  assert.strictEqual(Core.WANDER_R, 5);
  assert.strictEqual(Core.FLY_LIFT, 3.5);
});
