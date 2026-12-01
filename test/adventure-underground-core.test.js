'use strict';
/* 地下分区建场 (AdventureUnderground, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-underground-core.test.js
   T-FOR-09(impl-plan §B.3 / §A.3): 两批入口(advBuildUndergroundCarve = U 批 A
   只掏不加件, 插湖后散矿前; advBuildUndergroundDress = U 批 B, 插两坑与山洞
   之后巢穴建场之前; U 稿 B.13 建场序两批)+五标准件(advBuildAdit / advBuildMine /
   advBuildCaveNet / advBuildShaft / advBuildSink) Seven 入口在册。
   T-FOR-10(impl-plan §B.3 :269-271) 起本单测分两面:
   【恒等面】advBuildMine / advBuildCaveNet / advBuildSink 三入口仍恒等空壳
     (实体化在 12/P1)——裸 require 调用零副作用零返回。Dress/Adit 两入口
     的恒等断言随 T-FOR-11 实体化退役(判据由其行为断言与差分足迹承继)。
   【实体面】advBuildUndergroundCarve(U 批 A)+advBuildShaft(3×3 中心柱螺旋
     标准件)已实体化, 行为断言在本文件 T-FOR-10 段; 建场四件与真实世界
     探针(160²/240²/480²)在 test/adventure-underground-build.test.js,
     160² 快照差分 ⊆ 申报足迹同在那(建场①)。
   T-FOR-11(impl-plan §B.3 :273-277) 段: U 批 B 实体化——advBuildUndergroundDress
     总装(硐道口+接口厅+保底矿+富脉+金腔, 分段契约见尾注)+advBuildAdit
     (标准平硐件×2)+advGuaranteeOre/advVein 两矿位新口; 恒等面收窄为三入口。
     建场四件/保底矿探针/FR-U-VEIN/E-9 读数/E-10 基线在
     test/adventure-underground-dress-build.test.js(批 B 建场专题)。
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
/* 恒等面(T-FOR-12 后再收窄; carve/shaft/Dress/Adit/Mine 已实体化,
   advBuildMine 恒等断言随 T-FOR-12 道具段退役——行为断言见本文件
   T-FOR-12 段与 test/adventure-mine-build.test.js 建场专题) */
const ENTRIES_IDENTITY = [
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

test('恒等面三入口: 直接调用零副作用零返回(裸 require 调用期零依赖直证; T-FOR-11 收窄)', () => {
  assert.ok(U, '模块缺席, 本测依赖它在册');
  /* 裸 require(本文件没装任何引擎件): 空壳调用若实现里写了方块/读了世界面
     (setBlockRaw 等)会当场 ReferenceError——恒等空壳的调用期零依赖直证。
     T-FOR-09 版对七入口全断恒等; T-FOR-10 实体化 carve/shaft 后收窄为
     五入口; T-FOR-11 实体化 Dress/Adit(批 B)后再收窄为三入口(Mine=12,
     CaveNet/Sink=P1), 恒等断言对 Dress/Adit 退役, 行为断言见本文件
     T-FOR-11 段。 */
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
  globalThis.getBlock = (x, y, z) => {
    const v = cells.get(x + ',' + y + ',' + z);
    return v === undefined ? 3 : v; /* 未写=实心石头; 显式空气 0 不得读成石头
       (T-FOR-11 裁决修测: 原 `|| 3` 把空气塌成石头, advTryOre 石头门在桩上失效) */
  };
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
  assert.strictEqual(outside.length, 0,
      '掏空格全部 ⊆ 申报足迹(15 件): 足迹外=' + outside.slice(0, 8).join(' ') + ' 实 ' + outside.length);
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

/* ============ T-FOR-11 段: U 批 B 实体化(硐道口+接口厅+保底矿+富脉+金腔) ============
   票面(impl-plan §B.3 :273-277 + U稿 B.1 标准平硐件/B.4 :284-285 TN-V/B.13
   批 B 内序/B.15 盐值): advBuildUndergroundDress 总装 + advBuildAdit 标准平硐
   件×2 + advGuaranteeOre/advVein 两矿位新口(唯一写方块口 = advTryOre)。
   分段契约(Dress 入口本票先立, T-FOR-12 往里追加道具段): 本票段 = 掏(两条
   新手硐道口+TN-V 接口厅)→落矿(保底矿/富脉/金腔, 全经 advTryOre); 12 的段 =
   支架/轨道/灯/门扇门框/箱/引导物(U稿 B.13 批 B 道具行)。
   桩世界(t11): 在 t10 允许依赖面上补 advTryOre(石头门+记账桩, 与
   adventure-core :727-733 同构)/advContentRand(:182-184 同构)/SceneKit.rand
   确定性散列桩(盐值断言读调用记录); 建场序 = carve()(批 A)→dress()(批 B)
   同真序。坐标口径: 内容坐标书写, 运行期经 ADV_O 平移(t10 装具同款)。 */
function t11StubWorld(opt) {
  const h = t10StubWorld();
  const randCalls = [];
  const spots = [];
  h.randCalls = randCalls;
  h.spots = spots;
  globalThis.SceneKit = {
    fill(x1, y1, z1, x2, y2, z2, id) {
      for (let x = x1; x <= x2; x++) {
        for (let y = y1; y <= y2; y++) {
          for (let z = z1; z <= z2; z++) setBlockRaw(x, y, z, id);
        }
      }
    },
    rand(x, z, salt) {/* 确定性散列桩: 单测只锚「同入同出 + 盐值可见」, 不锚真件 */
      randCalls.push([x, z, salt]);
      let u = Math.imul(x + 0x9e37, 0x85eb) ^ Math.imul(z + 0x27d4, 0xc2b2) ^
          Math.imul(salt + 0x1656, 0x27d4);
      u = Math.imul(u ^ (u >>> 15), 0x2545);
      u ^= u >>> 13;
      return ((u >>> 0) % 10000) / 10000;
    },
  };
  globalThis.advTryOre = (x, y, z, id) => {/* 与 js/adventure-core.js :727-733 同构 */
    if (globalThis.getBlock(x, y, z) !== 3) return false;
    globalThis.setBlockRaw(x, y, z, id);
    spots.push({x, y, z, id});
    return true;
  };
  globalThis.advContentRand = (x, z, salt) =>
    globalThis.SceneKit.rand(x - globalThis.ADV_O.x, z - globalThis.ADV_O.z, salt);
  if (opt && opt.o) globalThis.ADV_O = opt.o;
  return h;
}
function t11ResetWorld(opt) {
  for (const k of ['WORLD_W', 'WORLD_D', 'ADV_O', 'ADV_GROUND', 'ADV_PITS', 'ADV_CAVE',
    'ADV_U_KEEPOUT', 'getBlock', 'setBlockRaw', 'SceneKit', 'advOnOpenLand',
    'advTryOre', 'advContentRand']) {
    delete globalThis[k];
  }
  return t11StubWorld(opt);
}
/* 站位表(U稿 B.1 :184/:197 逐字, 内容坐标):
   煤硐敞槽 x105..107(地板20/站位21) 下坡 x108..123 逐 2 格降 1;
   铁硐敞槽 x24..25(地板19/站位20) 下坡 x9..23 向西逐段降 */
function t11CoalStand(x) {
  if (x <= 107) return 21;
  if (x <= 109) return 20;
  if (x <= 111) return 19;
  if (x <= 113) return 18;
  if (x <= 115) return 17;
  if (x <= 117) return 16;
  if (x <= 119) return 15;
  if (x <= 121) return 14;
  return 13;
}
function t11IronStand(x) {
  if (x >= 22) return 20;
  if (x === 21) return 19;
  if (x === 20) return 18;
  if (x === 19) return 17;
  if (x >= 17) return 16;
  if (x >= 15) return 15;
  if (x >= 13) return 14;
  if (x >= 11) return 13;
  return 12;
}
/* 本票申报足迹(内容坐标, 闭矩形; 差分判据与批 B 建场专题同表语义):
   硐道件含两壁保底矿带(壁在隧道外侧 1 格), 金腔含腔壁一圈, 富脉域 = 矿场
   壁面带(U稿 B.15 表 2 落位域)。 */
const T11_FP = {
  aditCoal: [105, 51, 123, 54], /* U稿 B.1 :183-186 敞槽+下坡 z52..53 + 两壁 z51/z54 */
  aditIron: [8, 48, 25, 51], /* U稿 B.1 :196-200 敞槽+下坡 z49..50 + 两壁 z48/z51 */
  tnv: [59, 33, 63, 38], /* U稿 B.4 :284 x[219,223]z[193,198] 减 160 */
  gold: [66, 32, 71, 37], /* U稿 B.4 :288 金腔-E x[227,230]z[193,196]+开口 z197 + 壁一圈 */
  veinU01: [109, 36, 126, 51], /* U稿 B.2 :213/:216 车场/北环巷/东坡壁面带 */
  veinU02: [0, 40, 17, 47], /* U稿 B.3 :243/:246 车场/两坡/西掌子面壁面带 */
};
function t11InFp(x, z) {
  for (const k of Object.keys(T11_FP)) {
    if (P.advU10InFp(x, z, T11_FP[k])) return k;
  }
  return null;
}

test('T-FOR-11 新接口在册: advGuaranteeOre/advVein 出口在册且是函数(矿位两新口)', () => {
  assert.ok(U, '模块缺席, 本测依赖它在册');
  assert.strictEqual(typeof U.advGuaranteeOre, 'function',
      'advGuaranteeOre(candidates, id, min) 在册(保底矿口, impl-plan §B.3)');
  assert.strictEqual(typeof U.advVein, 'function',
      'advVein(candidates, id, quota, salt) 在册(富脉口, 唯一写方块口=advTryOre)');
});

/* T12 道具段桩世界合法写入判据(乙类适配 2026-12-01, 红方裁): T11 桩段
   断言面原「只掏不加件」, 12 道具段实体化后桩世界合法新增 = T12_FP 十二域
   内(y[2,24]) × 道具 id 域——判据单源 test/helpers/t12-spec-tables.js,
   域外或 id 域外仍按 T11 原判执法 */
const T12_PROP_IDS = [4, 5, 6, 14, 19, 31, 34, 36, 37, 46, 47, 48, 64, 65, 70, 72,
  82, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 100];
function t12PropCell(x, y, z, id) {
  return y >= 2 && y <= 24 && t12.inT12Fp(x, z) && T12_PROP_IDS.indexOf(id) >= 0;
}

test('T-FOR-11 Dress 非恒等: 批 B 总装在桩世界记录成批掏+矿(恒等退役)', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve(); /* 批 A 先行(真建场序) */
  U.advBuildUndergroundDress();
  assert.ok(h.records.length >= 100,
      'Dress 必须记录成批写格(恒等空壳返回即红): 实记 ' + h.records.length + ' 格');
  const zeros = h.records.filter((r) => r[3] === 0).length;
  const ores = h.records.filter((r) => r[3] >= 36 && r[3] <= 39).length;
  assert.ok(zeros > 0, '批 B 掏段生效(硐道口+接口厅): 掏 ' + zeros + ' 格');
  assert.ok(ores > 0, '批 B 落矿段生效(保底矿/富脉/金腔): 矿 ' + ores + ' 格');
  for (const r of h.records) {
    if (r[3] !== 0 && (r[3] < 36 || r[3] > 39) && !t12PropCell(r[0], r[1], r[2], r[3])) {
      assert.fail('批 B 只写空气/四矿/T12 道具段合法域: 写了 ' + r[3] + ' @ ' +
          r[0] + ',' + r[1] + ',' + r[2]);
    }
  }
});

test('T-FOR-11 煤硐 cell-exact: 敞槽削平段+下坡段站位表+地板实心+支架门洞(U稿 B.1 :183-186)', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  const bad = [];
  for (let x = 105; x <= 123; x++) {
    const s = t11CoalStand(x);
    const yLo = x <= 107 ? 21 : s; /* 敞槽段空气 21~23; 下坡段空气 [站位, 站位+2] */
    for (let z = 52; z <= 53; z++) {
      for (let y = yLo; y <= yLo + 2; y++) {
        const v = h.cells.get(x + ',' + y + ',' + z);
        if (v !== 0 && !t12PropCell(x, y, z, v)) {
          bad.push('缺掏@' + x + ',' + y + ',' + z + '(v=' + v + ')');
        }
      }
      if (h.cells.get(x + ',' + (yLo - 1) + ',' + z) === 0) {
        bad.push('地板被掏穿@' + x + ',' + (yLo - 1) + ',' + z);
      }
    }
  }
  /* 支架门洞 (282,13~14,211) 减 160 = (122,13..14,51): 1 宽×2 高——12 起
     洞内装门扇(B_DOOR 64/B_DOOR_TOP 65), 掏空或门扇均合规(乙类适配) */
  for (const y of [13, 14]) {
    const v = h.cells.get('122,' + y + ',51');
    if (v !== 0 && v !== 64 && v !== 65) bad.push('门洞未掏/未装门@122,' + y + ',51(v=' + v + ')');
  }
  /* 门框柱位与门楣位保持石壁(加件归 12, 本票不掏不加): (281/283,·,211) 与门楣 y15 */
  for (const x of [121, 123]) {
    for (const y of [13, 14]) {
      if (h.cells.get(x + ',' + y + ',51') === 0) bad.push('门框壁被掏@' + x + ',' + y + ',51');
    }
  }
  if (h.cells.get('122,15,51') === 0) bad.push('门楣位被掏@122,15,51');
  assert.ok(bad.length === 0, '煤硐申报几何: ' + bad.slice(0, 10).join(' '));
});

test('T-FOR-11 铁硐 cell-exact: 敞槽段+下坡段(向西)+门洞+(170,·,208)保持石壁(U稿 B.1 :196-200)', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  const bad = [];
  for (let x = 9; x <= 25; x++) {
    const s = t11IronStand(x);
    const yLo = x >= 24 ? 20 : s; /* 敞槽段空气 20~22; 下坡段空气 [站位, 站位+2] */
    for (let z = 49; z <= 50; z++) {
      for (let y = yLo; y <= yLo + 2; y++) {
        const v = h.cells.get(x + ',' + y + ',' + z);
        if (v !== 0 && !t12PropCell(x, y, z, v)) {
          bad.push('缺掏@' + x + ',' + y + ',' + z + '(v=' + v + ')');
        }
      }
      if (h.cells.get(x + ',' + (yLo - 1) + ',' + z) === 0) {
        bad.push('地板被掏穿@' + x + ',' + (yLo - 1) + ',' + z);
      }
    }
  }
  /* 支架门洞 (169,12~13,208) 减 160 = (9,12..13,48)——12 起装门扇(乙类适配) */
  for (const y of [12, 13]) {
    const v = h.cells.get('9,' + y + ',48');
    if (v !== 0 && v !== 64 && v !== 65) bad.push('门洞未掏/未装门@9,' + y + ',48(v=' + v + ')');
  }
  /* (170,·,208) 保持石壁(U稿 :200 原文) + 门框柱位 (168,·,208) 不掏 */
  for (const x of [8, 10]) {
    for (const y of [12, 13]) {
      if (h.cells.get(x + ',' + y + ',48') === 0) bad.push('石壁被掏@' + x + ',' + y + ',48');
    }
  }
  assert.ok(bad.length === 0, '铁硐申报几何: ' + bad.slice(0, 10).join(' '));
});

test('T-FOR-11 TN-V 接口厅 cell-exact: z33 行 y2..4 / z34..38 行 y3..5+地板实心+北口行(U稿 B.4 :284-285)', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve();
  const dressStart = h.records.length; /* 厅壁判据只查批 B 段: 批 A 的 E1/E3 端点
     行(58/64, z35..36)合法掏壁, 不得计入 dress 罪状(裁决修测 C) */
  U.advBuildUndergroundDress();
  const bad = [];
  for (let x = 59; x <= 63; x++) {
    /* z=193(内容33) 一行: 地板 1 / 站位 2 / 空气 2~4 (= A-CAVE-END)——12 起
        导视件合法落位(家向石臂/路标石, 乙类适配) */
    for (let y = 2; y <= 4; y++) {
      const v = h.cells.get(x + ',' + y + ',33');
      if (v !== 0 && !t12PropCell(x, y, 33, v)) bad.push('厅行缺掏@' + x + ',' + y + ',33');
    }
    if (h.cells.get(x + ',1,33') === 0) bad.push('厅地板被掏穿@' + x + ',1,33');
    /* z≥194(内容34..38): 地板 2 / 站位 3 / 空气 3~5——同上导视合法落位 */
    for (let z = 34; z <= 38; z++) {
      for (let y = 3; y <= 5; y++) {
        const v = h.cells.get(x + ',' + y + ',' + z);
        if (v !== 0 && !t12PropCell(x, y, z, v)) bad.push('厅缺掏@' + x + ',' + y + ',' + z);
      }
      if (h.cells.get(x + ',2,' + z) === 0) bad.push('厅地板被掏穿@' + x + ',2,' + z);
    }
  }
  /* 北口 (220..222, 2~4, z=193): 穴室侧(z=192)归 advBuildCave, 本票不进 */
  for (let x = 60; x <= 62; x++) {
    for (let y = 2; y <= 4; y++) {
      if (h.cells.get(x + ',' + y + ',33') !== 0) bad.push('北口未掏@' + x + ',' + y + ',33');
    }
  }
  /* 厅西/东壁 x58/x64 不掏(西门 E1 与东门 E3 的穿壁行归批 A 的 E1/E3 件) */
  for (const x of [58, 64]) {
    for (let z = 33; z <= 38; z++) {
      for (let y = 3; y <= 5; y++) {
        if (h.cells.get(x + ',' + y + ',' + z) === 0 && h.records.some((r, idx) =>
          idx >= dressStart && r[0] === x && r[1] === y && r[2] === z && r[3] === 0)) {
          bad.push('厅壁被掏@' + x + ',' + y + ',' + z);
        }
      }
    }
  }
  assert.ok(bad.length === 0, 'TN-V 接口厅: ' + bad.slice(0, 10).join(' '));
});

test('T-FOR-11 U 在 z≤192 不放任何块: Dress 全记录零 z≤32 写入(A-CAVE-END 北界, I.1 :1099)', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  const hits = h.records.filter((r) => r[2] <= 32);
  assert.strictEqual(hits.length, 0,
      '接口厅不进穴室(U稿 B.4 :298): z≤32(世界 z≤192)零写入: ' +
      hits.slice(0, 6).map((r) => r[0] + ',' + r[1] + ',' + r[2]).join(' ') + ' 实 ' + hits.length);
});

test('T-FOR-11 keep 翻面: 四枚未掏钉翻空气(门口×2/TN-V 样点/北口行), 三枚非本票钉保持实心', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  const unflipped = [];
  for (const [x, y, z, id] of P.advU10KeepCells()) {
    const mine = id.indexOf('T-FOR-11') >= 0 || id.indexOf('归 11') >= 0 ||
        id.indexOf('支架门') === 0 || id.indexOf('TN-V') === 0;
    if (!mine) continue;
    if (z <= 32) continue; /* 北口行的穴室侧半行归 advBuildCave(上一测已钉零写入) */
    /* 12 道具段实体化: 门洞内门扇(64/65)与 TN-V 家向石尖格(圆石)合法落位,
       「翻面」判据改为翻空气或道具段合法落位(乙类适配 2026-12-01) */
    const v = h.cells.get(x + ',' + y + ',' + z);
    if (v !== 0 && !t12PropCell(x, y, z, v)) {
      unflipped.push(id + '@' + x + ',' + y + ',' + z + '(v=' + v + ')');
    }
  }
  assert.strictEqual(unflipped.length, 0,
      '本票四枚 keep 探针须翻面(已掏钉): ' + unflipped.slice(0, 8).join(' ') + ' 实 ' + unflipped.length);
  /* 非本票 keep: 西南角西径口(P1)/P2 北径预留口(12 封墙)/车场南墙行(z51 实心墙) */
  const violated = [];
  for (const [x, y, z, id] of P.advU10KeepCells()) {
    const mine = id.indexOf('支架门') === 0 || id.indexOf('TN-V') === 0;
    if (mine || id.indexOf('车场南墙行') >= 0) continue;
    if (h.cells.get(x + ',' + y + ',' + z) === 0) violated.push(id + '@' + x + ',' + y + ',' + z);
  }
  const southWall = [];
  for (const [x, y, z, id] of P.advU10KeepCells()) {
    if (id.indexOf('车场南墙行') < 0) continue;
    if (globalThis.getBlock(x, y, z) === 0) southWall.push(x + ',' + y + ',' + z);
  }
  assert.strictEqual(violated.concat(southWall).length, 0,
      '非本票 keep 与车场南墙行保持实心(矿可镶不可掏): ' +
      violated.concat(southWall).slice(0, 8).join(' '));
});

test('T-FOR-11 保底矿契约 advGuaranteeOre: 表序补足到 min/只镶石头/越过失败候选/零掷点', () => {
  const h = t11ResetWorld();
  const cand = [[140, 10, 60], [141, 10, 60], [142, 10, 60], [143, 10, 60], [144, 10, 60], [145, 10, 60]];
  globalThis.setBlockRaw(141, 10, 60, 36); /* 已是煤矿 */
  globalThis.setBlockRaw(142, 10, 60, 0); /* 空气 */
  globalThis.setBlockRaw(143, 10, 60, 5); /* 木板 */
  const bgStart = h.records.length; /* 落位判据只看本口调用段(裁决修测 D: 快照须在布景后) */
  U.advGuaranteeOre(cand, 36, 3);
  const placed = h.records.slice(bgStart).filter(
      (r) => r[3] === 36 && r[2] === 60 && r[1] === 10 && r[0] >= 140);
  /* min=3: c0 镶(1) + c1 既有煤计入(2) + c4 镶(3)=达标即停, c5 不动 */
  assert.deepStrictEqual(placed.map((r) => r[0]), [140, 144],
      '表序补足: c0 镶, c1 既有计入, c2/c3 失败跳过, c4 补足到 min=3: 实录 ' +
      placed.map((r) => r[0]).join(','));
  assert.strictEqual(h.randCalls.length, 0,
      '保底矿按显式坐标表落位零掷点(U稿 B.13 盐值节): rand 调用 ' + h.randCalls.length + ' 次');
  assert.strictEqual(h.spots.length, 2, '每次成功经 advTryOre 记账(白名单)');
});

test('T-FOR-11 advGuaranteeOre 不够补: viable < min 时尽力补不炸(数量 = viable)', () => {
  const h = t11ResetWorld();
  const cand = [[150, 10, 60], [151, 10, 60]];
  globalThis.setBlockRaw(151, 10, 60, 0); /* 一个候选是空气 */
  U.advGuaranteeOre(cand, 37, 5);
  const placed = h.records.filter((r) => r[3] === 37);
  assert.strictEqual(placed.length, 1, 'viable 1 < min 5: 尽力补 1 块不炸');
});

test('T-FOR-11 富脉契约 advVein: 只经 advTryOre/盐 9401/配额恰达/候选域内/确定性', () => {
  const h = t11ResetWorld();
  const cand = [];
  for (let i = 0; i < 10; i++) cand.push([70 + i, 13, 46]);
  globalThis.setBlockRaw(72, 13, 46, 36); /* 已是煤: 不可镶 */
  const bgStart = h.records.length; /* 落位判据只看本口调用段(裁决修测 E: 快照须在布景后) */
  U.advVein(cand, 36, 4, 9401);
  const placed = h.records.slice(bgStart).filter(
      (r) => r[3] === 36 && r[1] === 13 && r[2] === 46 && r[0] >= 70 && r[0] <= 79);
  assert.strictEqual(placed.length, 4, '配额恰达 4( viable 9 ≥ 4 ): 实 ' + placed.length);
  const inCand = placed.every((r) => cand.some((c) => c[0] === r[0] && c[1] === r[1] && c[2] === r[2]));
  assert.ok(inCand, '全部落位 ⊆ 候选表(显式坐标表)');
  assert.strictEqual(h.spots.length, 4, '全部经 advTryOre 记账(唯一写方块口)');
  assert.ok(h.randCalls.length > 0, '富脉散斑掷点(盐 9401 散斑: 哪一块壁格镶矿)');
  for (const c of h.randCalls) {
    assert.strictEqual(c[2], 9401, '盐值 9401(U稿 B.13 盐值表): 见 ' + c.join(','));
  }
  const h2 = t11ResetWorld();
  const cand2 = [];
  for (let i = 0; i < 10; i++) cand2.push([70 + i, 13, 46]);
  globalThis.setBlockRaw(72, 13, 46, 36);
  U.advVein(cand2, 36, 4, 9401);
  assert.strictEqual(JSON.stringify(h.records), JSON.stringify(h2.records),
      '双跑逐格相同(确定性: 掷点只决定候选位里取哪些补足)');
});

test('T-FOR-11 金腔-E: 6~10 金经 advTryOre 落腔壁(六邻腔空气), 全部在申报域内', () => {
  const h = t11ResetWorld();
  U.advBuildUndergroundCarve(); /* 批 A 已掏腔体(真建场序) */
  U.advBuildUndergroundDress();
  /* 层位按 T-FOR-10-R3 修复后规格(U稿 B.4 :288 与 E3 路面共面): 腔空气
     [FLOORS[i], FLOORS[i]+1], FLOORS=[4,5,5,6]; R3 并入前本测红(10 现状
     分支低 1 格), 经理 T-FOR-10-R3 追令口径 */
  const FLOORS = [4, 5, 5, 6];
  const gold = [];
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const x = 67 + i;
    for (let z = 33; z <= 36; z++) {
      /* 腔壁环 = 腔列的四水平邻格(壁上眼高 = 腔空气带同层) */
      for (const [wx, wz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        for (let y = FLOORS[i]; y <= FLOORS[i] + 1; y++) {
          const k = wx + ',' + y + ',' + wz;
          if (seen.has(k)) continue;
          if (h.cells.get(k) === 38) {
            seen.add(k);
            gold.push([wx, y, wz]);
          }
        }
      }
    }
  }
  assert.ok(gold.length >= 6 && gold.length <= 10,
      '金腔-E 金 6~10(U稿 B.4 :272/B.15 表 2): 实 ' + gold.length);
  const touching = (x, y, z) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
      .some((d) => h.cells.get((x + d[0]) + ',' + (y + d[1]) + ',' + (z + d[2])) === 0);
  for (const [x, y, z] of gold) {
    assert.ok(touching(x, y, z), '金块须邻腔空气(壁面可见) @' + x + ',' + y + ',' + z);
    assert.ok(t11InFp(x, z) === 'gold', '金块在申报域 @' + x + ',' + y + ',' + z);
  }
});

test('T-FOR-11 确定性: 同桩双跑批 B 全量逐格相同(零 Math.random 面的结构证明)', () => {
  const a = t11ResetWorld();
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  const b = t11ResetWorld();
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  assert.strictEqual(JSON.stringify(a.records), JSON.stringify(b.records),
      '两次全量跑记录逐格相同');
});

test('T-FOR-11 坐标协变: ADV_O=(40,40) 桩下批 B 全记录平移 +40(W1c-02b 全量平移等价的实现面)', () => {
  const h = t11ResetWorld({o: {x: 40, z: 40}});
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  assert.ok(h.records.length >= 100, '批 B 在 240² 档生效');
  /* 煤硐敞槽首格 (105,21,52)content → 世界 (145,21,92); TN-V 北口 (60,2,33) → (100,2,73) */
  const at = (x, y, z) => h.cells.get(x + ',' + y + ',' + z);
  for (let z = 92; z <= 93; z++) {
    for (let x = 145; x <= 147; x++) {
      if (at(x, 21, z) !== 0) assert.fail('敞槽未随 o 平移 @' + x + ',21,' + z);
    }
  }
  for (let x = 100; x <= 102; x++) {
    for (let y = 2; y <= 4; y++) {
      if (at(x, y, 73) !== 0) assert.fail('北口行未随 o 平移 @' + x + ',' + y + ',73');
    }
  }
  const outside = h.records.filter((r) => r[0] < 40 || r[2] < 40);
  assert.strictEqual(outside.length, 0, '全部写入在世界像内(内容表唯一权威)' + ' 实 ' + outside.length);
});

test('T-FOR-11 E-8 逐件门: 160² 门桩(西带裁铁硐与 U-02 富脉域)只掏放行件', () => {
  const h = t11ResetWorld();
  /* 160² 带足迹门桩: 西带 x[0,31] / 东带 x[128,159] / 北带 z[0,23] / 南带 z[128,159] */
  const hits = (x0, z0, x1, z1, r) => x0 <= r.x2 && x1 >= r.x1 && z0 <= r.z2 && z1 >= r.z1;
  h.setGate((x0, z0, x1, z1) =>
    !hits(x0, z0, x1, z1, {x1: 0, x2: 31, z1: 0, z2: 159}) &&
    !hits(x0, z0, x1, z1, {x1: 128, x2: 159, z1: 0, z2: 159}) &&
    !hits(x0, z0, x1, z1, {x1: 0, x2: 159, z1: 0, z2: 23}) &&
    !hits(x0, z0, x1, z1, {x1: 0, x2: 159, z1: 128, z2: 159}));
  U.advBuildUndergroundCarve();
  U.advBuildUndergroundDress();
  const at = (x, y, z) => h.cells.get(x + ',' + y + ',' + z);
  assert.strictEqual(at(16, 15, 49), undefined,
      '铁硐下坡段被 160² 西带裁掉(不掏): (16,15,49)');
  assert.strictEqual(at(9, 12, 48), undefined, '铁硐门洞同裁: (9,12,48)');
  const ironPlaced = h.spots.filter((s) =>
    s.id === 37 && P.advU10InFp(s.x, s.z, T11_FP.aditIron)).length;
  assert.strictEqual(ironPlaced, 0, '铁硐保底矿同门不落(160²)');
  const ironVein = h.spots.filter((s) =>
    s.id === 37 && P.advU10InFp(s.x, s.z, T11_FP.veinU02)).length;
  assert.strictEqual(ironVein, 0, 'U-02 富脉域同门不落(160²)');
  const v110 = at(110, 19, 52);
  assert.ok(v110 === 0 || t12PropCell(110, 19, 52, v110),
      '煤硐放行照掏(12 起含道具段合法落位): (110,19,52)=' + v110);
  assert.strictEqual(at(61, 3, 36), 0, 'TN-V 放行照掏: (61,3,36)');
});

test('T-FOR-11 分段契约: 头注写明 12 追加段与分段内序 + 全文件零 Math.random', () => {
  const src = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
  assert.ok(src.indexOf('T-FOR-12') >= 0, '头注写明 12 追加段锚');
  for (const w of ['支架', '轨道', '灯', '门', '箱', '引导物']) {
    assert.ok(src.indexOf(w) >= 0, '分段契约列明道具面词汇: ' + w);
  }
  assert.strictEqual(src.indexOf('Math.random'), -1,
      '建场零 Math.random(U稿 B.13 盐值节): 掷点只走 SceneKit.rand/advContentRand');
});

/* ============ T-FOR-12 段: 地下道具层(矿场件) ============
   impl-plan §B.3 :279-282: advBuildMine 道具段(支架 P-U01 经 PrefabKit/
   轨道 B_RAIL_OLD/灯/支架门/箱 advLootRegister/引导物)+硐道道具段
   (11 契约移交: 门框柱门楣门扇+灯房三件套)+TN-V 导视(11 契约移交)。
   建场四件与真实世界探针在 test/adventure-mine-build.test.js(建场专题),
   本段=桩世界单元面(两面不重复, T-FOR-11 体例)。
   装具: t11 桩世界(真 advTryOre/advContentRand 桩, SceneKit.rand 抛错=
   零掷点执法)+真 PrefabKit 源码进全局(经典 script 无导出, new Function
   封装取件, mine-support 蓝图几何单源不破; pfCell 上界读 WORLD_H, 桩
   世界补全)。规格表单一权威 = test/helpers/t12-spec-tables.js。 */
const t12 = require('./helpers/t12-spec-tables.js');

function t12PrefabKitGlobal() {
  if (globalThis.PrefabKit) return globalThis.PrefabKit;
  const src = fs.readFileSync(path.join(ROOT, 'js', 'prefab-kit.js'), 'utf8');
  globalThis.PrefabKit = new Function(src + '\nreturn PrefabKit;')();
  return globalThis.PrefabKit;
}
function t12ResetWorld() {
  const h = t11ResetWorld();
  globalThis.WORLD_H = 48; /* pfCell 上界(t10/t11 桩未设, 本票补全) */
  t12PrefabKitGlobal();
  return h;
}
/* T12_FP 嵌壁包络已含柱/臂自由度; y 窗 [2,24](TN-V V 尖 y3 ~ 火把 y17+梁) */
function t12OutsideFp(records) {
  const out = [];
  for (const [x, y, z] of records) {
    if (y < 2 || y > 24 || !t12.inT12Fp(x, z)) out.push(x + ',' + y + ',' + z);
  }
  return out;
}

test('T-FOR-12 advBuildMine 非恒等: 道具段成批写格, 全部 ⊆ T12_FP 且 id 在图例域, 双跑逐格相同', () => {
  const h = t12ResetWorld();
  U.advBuildMine();
  assert.ok(h.records.length >= 60,
      '道具段必须成批落位(恒等空壳返回即红): 实记 ' + h.records.length + ' 格');
  const outside = t12OutsideFp(h.records);
  assert.strictEqual(outside.length, 0,
      '道具格 ⊆ T12_FP 十二域(y 窗 [2,24]): 足迹外=' + outside.slice(0, 8).join(' ') + ' 实 ' + outside.length);
  const okIds = [0, 3, 4, 5, 6, 14, 19, 31, 34, 36, 37, 46, 47, 48, 64, 65, 70,
    72, 82, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 100];
  const bad = h.records.filter((r) => okIds.indexOf(r[3]) < 0);
  assert.strictEqual(bad.length, 0,
      '道具 id 全在图例域(雷区: 51 旧箱/71 双格不属本票面): ' +
      bad.slice(0, 6).map((r) => r.join(',')).join(' ') + ' 实 ' + bad.length);
  /* 确定性双跑: 全清重跑逐格相同(零掷点, 桩 rand 抛错即执法) */
  const first = h.records.slice();
  const h2 = t12ResetWorld();
  U.advBuildMine();
  assert.deepStrictEqual(h2.records, first, '两次道具段逐格相同(确定性红线)');
});

test('T-FOR-12 E-8 逐件门: 铁侧三件+工具房足迹被裁时零落位, 煤车场照落', () => {
  const h = t12ResetWorld();
  const cut = [t12.T12_FP.faceW, t12.T12_FP.carTN_I, t12.T12_FP.slopeW,
    t12.T12_FP.toolRoom];
  const hits = (x0, z0, x1, z1) => cut.some((f) =>
    x0 <= f[2] && x1 >= f[0] && z0 <= f[3] && z1 >= f[1]);
  h.setGate((x0, z0, x1, z1) => !hits(x0, z0, x1, z1));
  U.advBuildMine();
  const inCut = h.records.filter((r) =>
    cut.some((f) => P.advU10InFp(r[0], r[2], f)));
  assert.strictEqual(inCut.length, 0,
      '被裁足迹零道具格(整件门): ' + inCut.slice(0, 6).map((r) => r.join(',')).join(' ') + ' 实 ' + inCut.length);
  const inCar = h.records.filter((r) => P.advU10InFp(r[0], r[2], t12.T12_FP.carTN_C));
  assert.ok(inCar.length >= 12,
      '煤车场 E-8 放行照落(160² 场景): ' + inCar.length);
});

test('T-FOR-12 分段契约: Dress 道具段在落矿段之后(记录序 矿种写 < 箱写), 灯房箱落位', () => {
  const h = t12ResetWorld();
  U.advBuildUndergroundDress();
  const oreIdx = h.records.map((r, i) => [36, 37, 38].indexOf(r[3]) >= 0 ? i : -1)
      .filter((i) => i >= 0);
  const chestIdx = h.records.map((r, i) =>
    (r[3] === 72 && r[0] === 124 && r[1] === 13 && r[2] === 56) ? i : -1)
      .filter((i) => i >= 0);
  assert.ok(chestIdx.length >= 1, '灯房箱 U-01-C1 (124,13,56)=72 落位(Dress 段内)');
  assert.ok(oreIdx.length >= 1, '落矿段先走(B.13 批 B 内序)');
  assert.ok(Math.max.apply(null, chestIdx) > Math.max.apply(null, oreIdx),
      '道具段在落矿段之后(建场序: 保底矿富脉金腔 道具)');
});
