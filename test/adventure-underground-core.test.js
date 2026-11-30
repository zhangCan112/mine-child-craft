'use strict';
/* 地下分区建场 (AdventureUnderground, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-underground-core.test.js
   T-FOR-09(impl-plan §B.3 / §A.3): 两批入口(advBuildUndergroundCarve = U 批 A
   只掏不加件, 插湖后散矿前; advBuildUndergroundDress = U 批 B, 插两坑与山洞
   之后巢穴建场之前; U 稿 B.13 建场序两批)+五标准件(advBuildAdit / advBuildMine /
   advBuildCaveNet / advBuildShaft / advBuildSink) Seven 入口在册。
   T-FOR-10(impl-plan §B.3 :269-271) 起本单测分两面:
   【恒等面】advBuildUndergroundDress / advBuildAdit / advBuildMine /
     advBuildCaveNet / advBuildSink 五入口仍恒等空壳(实体化在 11/12/P1)——
     裸 require 调用零副作用零返回。
   【实体面】advBuildUndergroundCarve(U 批 A)+advBuildShaft(3×3 中心柱螺旋
     标准件)已实体化, 行为断言在本文件 T-FOR-10 段; 建场四件与真实世界
     探针(160²/240²/480²)在 test/adventure-underground-build.test.js,
     160² 快照差分 ⊆ 申报足迹同在那(建场①)。
   装具(test/ 仓内最小桩世界): 本段不装引擎件, 以 globalThis 桩供给 carve
   的允许依赖面——setBlockRaw/getBlock(记录器), SceneKit.fill(展开语义与
   js/scene-kit.js :57-63 逐字同构), advOnOpenLand(可换桩的 E-8 门),
   ADV_O/ADV_GROUND/ADV_PITS/ADV_CAVE(内容坐标常量), ADV_U_KEEPOUT(真行,
   junction-registry 裸装载恒等回落 = 内容书写值)。SceneKit.rand 一律抛
   (批 A 只掏不加件, 螺旋/环巷几何全确定性——U稿 B.13 盐值节「保底矿与
   富脉按显式坐标表落位, 不掷点」, 掏洞阶段无任何掷点)。
   维度门义务注记(T-FOR-03 F1 红线): 凡消费行旗标/档位的入口必须带 advDim
   门——建场级隔离由七场景快照锁兑现(home 变, den/nether/town/desert/
   snow/swamp 逐字不变, test/adventure-core.test.js W1-00)。
   断言面: 模块在册; 七入口在册且是函数; 恒等面五入口零副作用; carve 非
   恒等(桩世界记录到成批掏空气)、只掏不加件(全部写 0)、cell-exact 逐件
   申报几何、keep 负面探针、E-8 逐件门(全裁/单件选择)、advBuildShaft
   螺旋几何契约、确定性(两次全量跑逐格相同)。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILE = 'js/adventure-underground-core.js';
const P = require('./helpers/underground-pieces.js');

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
/* 恒等面(T-FOR-10 后仍恒等; carve/shaft 已实体化, 恒等断言对它们退役) */
const ENTRIES_IDENTITY = [
  'advBuildUndergroundDress', 'advBuildAdit', 'advBuildMine',
  'advBuildCaveNet', 'advBuildSink',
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

test('恒等面五入口: 直接调用零副作用零返回(裸 require 调用期零依赖直证; T-FOR-10 收窄)', () => {
  assert.ok(U, '模块缺席, 本测依赖它在册');
  /* 裸 require(本文件没装任何引擎件): 空壳调用若实现里写了方块/读了世界面
     (setBlockRaw 等)会当场 ReferenceError——恒等空壳的调用期零依赖直证。
     T-FOR-09 版对七入口全断恒等; T-FOR-10 实体化 carve/shaft 后收窄为
     五入口(Dress=11/12 批 B, Adit=11, Mine=12, CaveNet/Sink=P1), 恒等
     断言对 carve/shaft 退役, 行为断言见本文件 T-FOR-10 段。 */
  for (const name of ENTRIES_IDENTITY) {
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

/* ---------- T-FOR-10 段: 桩世界装具 ---------- */

/* 桩世界: 记录器 + E-8 门可换桩 + SceneKit.rand 抛(掏洞零掷点)。
   返回 {cells: Map "x,y,z"→id, records: Array [x,y,z,id], setGate}。 */
function t10StubWorld() {
  const cells = new Map();
  const records = [];
  globalThis.WORLD_W = 160;
  globalThis.WORLD_D = 160;
  globalThis.ADV_O = {x: 0, z: 0}; /* 160² 钉档: 世界 = 内容书写值 */
  globalThis.ADV_GROUND = 24;
  globalThis.ADV_PITS = [
    {cx: 100, cz: 52, r: 8, floor: 12}, /* 煤坑(内容坐标 = ADV_PITS 世界值 − o) */
    {cx: 24, cz: 44, r: 9, floor: 10}, /* 铁坑 */
  ];
  globalThis.ADV_CAVE = {x1: 61, x2: 62, zStart: 10, steps: 20, y0: 23, zEnd: 30};
  const J = require('../js/adventure-junction-registry.js'); /* 裸装载恒等回落=内容值 */
  globalThis.ADV_U_KEEPOUT = J.ADV_U_KEEPOUT;
  globalThis.getBlock = (x, y, z) => (cells.get(x + ',' + y + ',' + z) || 3);
  globalThis.setBlockRaw = (x, y, z, id) => {
    cells.set(x + ',' + y + ',' + z, id);
    records.push([x, y, z, id]);
  };
  globalThis.SceneKit = {
    fill(x1, y1, z1, x2, y2, z2, id) {/* 与 js/scene-kit.js :57-63 逐字同构 */
      for (let x = x1; x <= x2; x++) {
        for (let y = y1; y <= y2; y++) {
          for (let z = z1; z <= z2; z++) setBlockRaw(x, y, z, id);
        }
      }
    },
    rand() {
      throw new Error('批 A 只掏不加件: 掏洞阶段零掷点(U稿 B.13 盐值节)');
    },
  };
  const setGate = (fn) => {
    globalThis.advOnOpenLand = fn;
  };
  setGate(() => true);
  return {cells, records, setGate};
}
function t10ResetWorld() {/* 复位成未掏的实心石头面(供确定性双跑) */
  for (const k of ['WORLD_W', 'WORLD_D', 'ADV_O', 'ADV_GROUND', 'ADV_PITS', 'ADV_CAVE',
    'ADV_U_KEEPOUT', 'getBlock', 'setBlockRaw', 'SceneKit', 'advOnOpenLand']) {
    delete globalThis[k];
  }
  return t10StubWorld();
}

test('T-FOR-10 carve 非恒等: 桩世界全量跑记录成批掏空, 且全部只写空气(只掏不加件)', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  assert.ok(h.records.length >= 500,
      'carve 必须记录到成批掏空(恒等空壳返回即红): 实记 ' + h.records.length + ' 格');
  for (const r of h.records) {
    assert.strictEqual(r[3], 0,
        '批 A 只掏不加件: 全部写空气 0, 写了 ' + r[3] + ' @ ' + r[0] + ',' + r[1] + ',' + r[2]);
  }
  /* 申报足迹约束: 全部掏空格 ⊆ 15 件申报足迹(并集) */
  const outside = [];
  for (const [x, y, z] of h.records) {
    let inside = false;
    for (const p of P.ADV_U_PIECES) {
      if (P.advU10InFp(x, z, p.fp)) {
        inside = true; break;
      }
    }
    if (!inside) outside.push(x + ',' + y + ',' + z);
  }
  assert.deepStrictEqual(outside, [],
      '掏空格全部 ⊆ 申报足迹(15 件): 足迹外=' + outside.slice(0, 8).join(' '));
  assert.ok(h.records.every((r) => r[1] <= 19),
      'U 空气顶 ≤19(U稿 B.13): 记录含 y>19 写入');
});

test('T-FOR-10 carve cell-exact: 轴对齐件逐格申报几何(空气=掏到, 全域逐格)', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const missing = [];
  for (const [x, y, z, id] of P.advU10AirCells()) {
    if (h.cells.get(x + ',' + y + ',' + z) !== 0) missing.push(id + '@' + x + ',' + y + ',' + z);
  }
  assert.ok(missing.length === 0,
      '轴对齐件逐格申报几何: 缺掏 ' + missing.length + ' 格: ' + missing.slice(0, 10).join(' '));
});

test('T-FOR-10 carve cell-exact: E4 站位表逐列(坑下留守的深度是 U稿 :291 逐字)', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const missing = [];
  for (const r of P.advU10E4Air()) {
    for (let z = r.z1; z <= r.z2; z++) {
      for (let y = r.y0; y <= r.y1; y++) {
        if (h.cells.get(r.x1 + ',' + y + ',' + z) !== 0) {
          missing.push('E4@' + r.x1 + ',' + y + ',' + z + ' (期望空气 ' + r.y0 + '..' + r.y1 + ')');
        }
      }
      if (h.cells.get(r.x1 + ',' + (r.y0 - 1) + ',' + z) === 0) {
        missing.push('E4@' + r.x1 + ',' + (r.y0 - 1) + ',' + z + ' 地板被掏穿(空气超申报)');
      }
    }
  }
  assert.ok(missing.length === 0,
      'E4 逐列站位表: ' + missing.slice(0, 10).join(' '));
});

test('T-FOR-10 carve cell-exact: 金腔-E 与 E3 路面共面(地板=所在段路面石头层, 站位 4~6, 平接)', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  /* E3 坡面参考: 从已掏格取 x∈[67,70] 的走道列(在 E3 足迹内的最低空气层) */
  const cols = P.advU10ColumnMap(h.records.filter((r) => r[3] === 0).map(
      (r) => [r[0], r[1], r[2]]));
  const bad = [];
  for (let x = 67; x <= 70; x++) {
    for (let z = 33; z <= 36; z++) {
      const col = cols.get(x + ',' + z);
      if (!col) {
        bad.push('金腔未掏 @' + x + ',' + z); continue;
      }
      if (col.yHi - col.yLo !== 1) bad.push('金腔净空须 2 高 @' + x + ',' + z);
      /* 站位 4~6(U稿 B.4 :288): 空气首层 = E3 同列走道站位 */
      if (col.yLo < 4 || col.yLo > 6) bad.push('金腔站位越 4~6 @' + x + ',' + z);
    }
    /* 开口行 z37 两列 2 宽 */
    const mouth = cols.get(x + ',' + 37);
    if ((x === 68 || x === 69) && (!mouth || mouth.yHi - mouth.yLo < 1)) {
      bad.push('金腔开口(68..69,z37)未掏或净空不足 @' + x);
    }
    /* 地板与 E3 路面石头层共面: 参考列只扫 E3 strip 独占行 z38..40(金腔 fp
       z33..36 与开口行 z37 不入窗——旧窗 z35..38 与金腔自身列重叠, 首个
       命中恒为金腔自身 → 断言自指空转, 评审 S1 同根已修) */
    let e3Floor = null;
    for (let z = 38; z <= 40; z++) {
      const c = cols.get(x + ',' + z);
      if (c && P.advU10InFp(x, z, P.ADV_U_PIECES.find((p) => p.id === 'E3').fp)) {
        e3Floor = c.yLo - 1;
        break;
      }
    }
    if (e3Floor === null) bad.push('E3 走道参考列缺席 @' + x);
    for (let z = 33; z <= 36; z++) {
      const c = cols.get(x + ',' + z);
      if (c && e3Floor !== null && c.yLo - 1 !== e3Floor) {
        bad.push('金腔地板须=E3 路面石头层 @' + x + ',' + z + ': ' + (c.yLo - 1) + '≠' + e3Floor);
      }
    }
  }
  assert.ok(bad.length === 0, '金腔-E 盲龛: ' + bad.slice(0, 8).join(' '));
});

test('T-FOR-10 carve 负面探针: 批 A 不掏的格保持实心(支架门口/TN-V/西径口/P2 预留口)', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const carved = [];
  for (const [x, y, z, id] of P.advU10KeepCells()) {
    if (h.cells.get(x + ',' + y + ',' + z) === 0) carved.push(id + '@' + x + ',' + y + ',' + z);
  }
  assert.ok(carved.length === 0,
      '批 A 只掏票内件, 以下 keep 格被掏(越票): ' + carved.slice(0, 8).join(' '));
});

test('T-FOR-10 carve 走通: 斜边门到门 1 格级可走 + 折点/路点成排空气(B.13 U2)', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const cols = P.advU10ColumnMap(h.records.filter((r) => r[3] === 0).map(
      (r) => [r[0], r[1], r[2]]));
  const bad = [];
  for (const id of Object.keys(P.ADV_U_DIAG)) {
    const d = P.ADV_U_DIAG[id];
    const piece = P.ADV_U_PIECES.find((p) => p.id === id);
    const walk = P.advU10Walkable(cols, d.from, d.to, (x, z) => P.advU10InFp(x, z, piece.fp));
    if (!walk.ok) bad.push(id + ' 门到门走通失败: ' + walk.why);
    for (const [x, z] of d.via.concat([d.bend])) {
      const col = cols.get(x + ',' + z);
      if (!col || col.yHi - col.yLo < 2) {
        bad.push(id + ' 路点/折点 (' + x + ',' + z + ') 须成排空气(净空≥3 格)');
      }
    }
  }
  assert.ok(bad.length === 0, '斜边走通: ' + bad.slice(0, 8).join(' '));
});

test('T-FOR-10 carve 走通: 北环巷环路回到车场(单向循环) + E4 沟通 J2 与 TN-C', () => {
  const h = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const cols = P.advU10ColumnMap(h.records.filter((r) => r[3] === 0).map(
      (r) => [r[0], r[1], r[2]]));
  /* 环路: 从西腿北端 (112..113, z37) 绕到东腿北端 (122..123, z37),
     节点限 z≤43(排除车场 z44 行的捷径), 中央柱不是节点(未掏)= 环的物理依据 */
  const ring = P.advU10Walkable(cols, [[112, 37], [113, 37]], [[122, 37], [123, 37]],
      (x, z) => z >= 37 && z <= 43);
  assert.ok(ring.ok, '北环巷环路走通(经北腿, 绕中央柱): ' + ring.why);
  /* E4: 南门列(110..111, z51..53) 到 J2 东门列(84, z51..53), 限 E4 足迹 */
  const e4 = P.advU10Walkable(cols, [[110, 51], [110, 52], [110, 53], [111, 51], [111, 53]],
      [[84, 51], [84, 52], [84, 53]], (x, z) => P.advU10InFp(x, z, [83, 51, 111, 53]));
  assert.ok(e4.ok, 'E4 沟通 TN-C 南门与 J2 东门: ' + e4.why);
  /* 金腔开口接 E3 走道 */
  const gold = P.advU10Walkable(cols, [[68, 37], [69, 37]], [[68, 33], [69, 33]],
      (x, z) => P.advU10InFp(x, z, [67, 33, 70, 37]));
  assert.ok(gold.ok, '金腔-E 盲龛开口接 E3 走道: ' + gold.why);
});

test('T-FOR-10 carve E-8 门有牙: 全裁桩=零掏; 单件放行桩=只掏该件(逐件门非整体门)', () => {
  const hAll = t10ResetWorld();
  hAll.setGate(() => false); /* 足迹全压带: 一件不掏 */
  U.advBuildUndergroundCarve();
  assert.strictEqual(hAll.records.length, 0,
      'E-8 全裁: 足迹全在带内时零掏, 实记 ' + hAll.records.length);
  /* 只放行 E3 与金腔(两足迹互不相交的判据桩): 其余 13 件不得落一格 */
  const hE3 = t10ResetWorld();
  hE3.setGate((x0, z0, x1, z1) => {
    const hits = P.advU10RectsHit(x0, z0, x1, z1, P.ADV_U_PIECES);
    return hits.length > 0 && hits.every((id) => id === 'E3' || id === 'goldE');
  });
  U.advBuildUndergroundCarve();
  assert.ok(hE3.records.length > 0, '单件放行: E3/goldE 必须掏到');
  const outside = [];
  for (const [x, y, z] of hE3.records) {
    const hits = [];
    for (const p of P.ADV_U_PIECES) {
      if (P.advU10InFp(x, z, p.fp) && p.id !== 'E3' && p.id !== 'goldE') hits.push(p.id);
    }
    if (hits.length) outside.push(hits[0] + '@' + x + ',' + y + ',' + z);
  }
  assert.ok(outside.length === 0,
      'E-8 逐件门: 只放行 E3/goldE 时其余件零掏, 越件=' + outside.slice(0, 6).join(' '));
});

test('T-FOR-10 确定性: 同桩世界两次全量跑逐格相同(零 Math.random 面的结构证明)', () => {
  const a = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const ra = JSON.stringify(a.records);
  const b = t10ResetWorld();
  U.advBuildUndergroundCarve();
  const rb = JSON.stringify(b.records);
  assert.strictEqual(ra, rb,
      '两次全量跑记录逐格相同(SceneKit.rand 在桩里抛, 掷点即炸); 格数 ' +
      a.records.length + ' vs ' + b.records.length);
});

test('T-FOR-10 advBuildShaft 契约: 签名(cx, cz, yLo, yHi) 3×3 中心柱螺旋只掏面', () => {
  const h = t10ResetWorld();
  /* 参数序契约: x, z, 井底地板 y, 井顶空气顶 y(含)。
     yLo=5, yHi=13: 螺旋位 i(0..7) 的列掏空气 [yLo+i+1, yHi], 中心柱不掏。
     环位序 = N,NE,E,SE,S,SW,W,NW(顺时针, 起点北)。 */
  U.advBuildShaft(10, 10, 5, 13);
  const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const bad = [];
  let total = 0;
  for (let i = 0; i < 8; i++) {
    const x = 10 + ring[i][0];
    const z = 10 + ring[i][1];
    const lo = 5 + i + 1;
    for (let y = lo; y <= 13; y++) {
      total++;
      if (h.cells.get(x + ',' + y + ',' + z) !== 0) bad.push('缺掏@' + x + ',' + y + ',' + z);
    }
    if (h.cells.get(x + ',' + (lo - 1) + ',' + z) === 0) {
      bad.push('踏面被掏穿@' + x + ',' + (lo - 1) + ',' + z);
    }
  }
  if (h.records.length !== total) {
    bad.push('只许掏 3×3 环位: 实记 ' + h.records.length + ' 格, 期望 ' + total);
  }
  for (let y = 1; y <= 20; y++) {
    if (h.cells.get('10,' + y + ',10') === 0) bad.push('中心柱被掏@10,' + y + ',10');
  }
  /* 1 格级: 螺旋相邻位的地板差恰 1(环位 i 地板 = yLo+i) */
  for (let i = 0; i < 8; i++) {
    const cur = h.cells.get((10 + ring[i][0]) + ',' + (5 + i + 1) + ',' + (10 + ring[i][1]));
    if (cur !== 0) bad.push('螺旋位 ' + i + ' 首踏空气缺席');
  }
  assert.ok(bad.length === 0,
      'advBuildShaft 3×3 中心柱螺旋: ' + bad.slice(0, 8).join(' '));
});

test('T-FOR-10 advBuildShaft 确定性与越界无写: 同参双跑逐格相同', () => {
  const a = t10ResetWorld();
  U.advBuildShaft(20, 30, 3, 12);
  const ra = JSON.stringify(a.records);
  const b = t10ResetWorld();
  U.advBuildShaft(20, 30, 3, 12);
  const rb = JSON.stringify(b.records);
  assert.strictEqual(ra, rb, '同参双跑记录逐格相同');
  assert.ok(a.records.every((r) => r[3] === 0), '井筒只掏不加件: 全部写空气');
  const within = a.records.every((r) =>
    r[0] >= 19 && r[0] <= 21 && r[2] >= 29 && r[2] <= 31);
  assert.ok(within, '井筒足迹恰 3×3(19..21 × 29..31)');
});
