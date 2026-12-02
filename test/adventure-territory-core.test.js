'use strict';
/* 地盘标记核心 (js/adventure-territory-core.js) 单测 — node --test (零依赖)
    运行: node --test test/adventure-territory-core.test.js
    票: 改造 D3 §10.1 #6 地盘标记生成器(纯核心 + 同名单测, conventions 质量门)。
    · 常量锁: 巢类四行环半径 / 覆盖率(§5.1 环带半径 · §5.0-3 覆盖率硬指标) · K 四行巢类 ·
      K 五处盐 9140~9144(§5.2)。
    · advTerrRing: 三环边界内外各取一点 + 环外 + 未知巢类回落普通。
    · advTerrKindOf: 下标表优先于行旗标; 其余按 den / lord 旗标; 缺省普通。
    · advTerrHit: 覆盖率门——环外恒 false 且零掷点; cover 0 环(黑巢丘裙)恒 false 零掷点;
      散列 < p 严格(恰等 p 不中); 散列吃入参 (x,z) 与盐原样(零 Math.random)。
    · advTerrPieces: 五巢件数对账 + 「丘心 + 偏移 = 稿面世界坐标」逐件核对(§1.4 / §5.2)。
    · 480 P8 钉(D3 §12.1 P8, sized-world 建 480² 一次): ADV_FOREST_KEEPOUT 25 条——tuft 域
      零草丛花; tree 域零树干(列内 ≥2 连续原木 = 树干; 单格原木 = 茧 / 木垛件料不计);
      'newland' 层(K09-s-door 一形, 自丘心 (304,206) 朝西南伸出)内只许核区清单橡; 规格几何缺口形
      (K10-s-door 压 K-12 松林盘, 两建场件都不查保留区——施工线申报 design-lead)按「入侵树 ⊆ 外部件盘 +
      恰数」钉, 任何新增入侵即红; K11-s-door 通视锥按 D3-impl-2 裁定裁短(bz 20→13), 胶囊与簇 G-K1 盘
      几何不相交、盘内让树归零(读数钉)。第二次建场(保留区清空)证让树计数 > 0 = 钉有牙。
    消费方行为(K-04 苔石环 / K-09 环)归 adventure-k-core / forecourt-build 票测试, 此处不重复。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkSizedWorld} = require('./helpers/sized-world.js');

const Terr = require('../js/adventure-territory-core.js');

/* ---------- 掷点桩: 记录入参 + 可编程序列(adventure-nest-core.test.js seq 同款) ---------- */
function seq(arr) {
  let i = 0;
  const rnd = (x, z, salt) => {
    rnd.calls.push([x, z, salt]);
    return arr[Math.min(i++, arr.length - 1)];
  };
  rnd.calls = [];
  return rnd;
}

/* ============ 常量锁 ============ */

test('常量锁: 巢类四行环半径与覆盖率 = D3 §5.1 / §5.0-3 规格值; K 四行巢类; K 五处盐 9140~9144', () => {
  assert.deepStrictEqual(Terr.ADV_TERR_KINDS.normal, {rings: [4, 6, 8], cover: [0.35, 0.18, 0.06]},
      '普通巢 r 4~8(内 ≤4 · 中 4~6 · 外 6~8), 覆盖率 ≥35% → ≥18% → ≥6%');
  assert.deepStrictEqual(Terr.ADV_TERR_KINDS.elite, {rings: [4, 7, 10], cover: [0.35, 0.18, 0.06]},
      '精英巢 r 4~10(内 ≤4 · 中 4~7 · 外 7~10)');
  assert.deepStrictEqual(Terr.ADV_TERR_KINDS.den, {rings: [5, 8, 12], cover: [0, 0.18, 0.06]},
      '黑巢 r 5~12(内 = 丘裙 ≤5 不铺 cover 0 · 中 5~8 · 外 8~12)');
  const lord = Terr.ADV_TERR_KINDS.lord;
  assert.strictEqual(lord.rings[0], 12, '区域之主前庭环内缘 12(§5.1「前庭 r 12~16」)');
  assert.strictEqual(lord.rings[2], 16, '区域之主前庭环外缘 16');
  assert.strictEqual(lord.cover[0], 0, '前庭内 ≤12 不铺(同黑巢丘裙读法)');
  assert.deepStrictEqual(Object.keys(Terr.ADV_TERR_KINDS).sort(), ['den', 'elite', 'lord', 'normal'],
      '巢类恰四种(§5.1 环带半径行四类)');
  assert.deepStrictEqual(Terr.ADV_TERR_KIND_K, {0: 'normal', 1: 'elite', 2: 'elite', 3: 'den'},
      'K 四行下标 → 巢类: K-09 普通 · K-10 精英 · K-11 精英 · K-04 黑巢(§2.2 逐巢表等级列)');
  assert.deepStrictEqual(Terr.ADV_TERR_SALTS, {3: 9140, 0: 9141, 1: 9142, 2: 9143, k19: 9144},
      'K 五处地盘标记盐(§5.2): K-04 9140 · K-09 9141 · K-10 9142 · K-11 9143 · K-19 9144');
});

/* ============ advTerrRing ============ */

test('advTerrRing: 三环边界含上缘——r 恰等环外缘归该环, 越一档进下一环, 越外环返 -1', () => {
  const K = Terr.ADV_TERR_KINDS;
  for (const kind of Object.keys(K)) {
    const [a, b, c] = K[kind].rings;
    assert.strictEqual(Terr.advTerrRing(0, kind), 0, kind + ' 丘心 = 内环');
    assert.strictEqual(Terr.advTerrRing(a, kind), 0, kind + ' r=' + a + ' 内环外缘(含)归内环');
    assert.strictEqual(Terr.advTerrRing(a + 0.01, kind), 1, kind + ' r=' + a + '+ε 进中环');
    assert.strictEqual(Terr.advTerrRing(b, kind), 1, kind + ' r=' + b + ' 中环外缘(含)归中环');
    assert.strictEqual(Terr.advTerrRing(b + 0.01, kind), 2, kind + ' r=' + b + '+ε 进外环');
    assert.strictEqual(Terr.advTerrRing(c, kind), 2, kind + ' r=' + c + ' 外环外缘(含)归外环');
    assert.strictEqual(Terr.advTerrRing(c + 0.01, kind), -1, kind + ' r=' + c + '+ε 环外');
  }
  /* 未知巢类回落普通(不抛) */
  assert.deepStrictEqual(
      [0, 4.5, 7, 9].map((r) => Terr.advTerrRing(r, 'no-such-kind')), [0, 1, 2, -1],
      '未知巢类按普通巢 4/6/8 判环');
});

/* ============ advTerrKindOf ============ */

test('advTerrKindOf: K 四行按下标表且下标优先于行旗标; 其余行按 den / lord 旗标; 缺省普通', () => {
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}, 0), 'normal', '[0] K-09 普通');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}, 1), 'elite', '[1] K-10 精英');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}, 2), 'elite', '[2] K-11 精英');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}, 3), 'den', '[3] K-04 黑巢');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0, den: true}, 0), 'normal',
      '下标在表内即按下标表(行旗标不覆盖)');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}, 4), 'normal', '下标不在表内(矿场守卫 custom 行)缺省普通');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0, den: true}), 'den', '无下标: den 旗标 → 黑巢');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0, lord: 'zombie'}), 'lord', '无下标: lord 旗标 → 区域之主前庭环');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}), 'normal', '无下标无旗标 → 普通');
  assert.strictEqual(Terr.advTerrKindOf({x: 0, z: 0}, undefined), 'normal', 'idx 显式 undefined 同无下标');
  assert.strictEqual(Terr.advTerrKindOf(null), 'normal', 'nest 缺席不抛, 缺省普通');
});

/* ============ advTerrHit ============ */

test('advTerrHit: 环外恒 false 且零掷点; cover 0 环(黑巢丘裙)恒 false 零掷点', () => {
  const rnd = seq([0]); /* 恒 0 = 最易命中的散列, 环外仍不得中 */
  globalThis.advContentRand = rnd;
  const nest = {x: 100, z: 100};
  assert.strictEqual(Terr.advTerrHit(108.01, 100, nest, 9141, 0), false, '普通巢 r=8.01 环外');
  assert.strictEqual(Terr.advTerrHit(100, 100, {x: 100, z: 100, den: true}, 9140, 3), false,
      '黑巢丘心(r=0, 内环 cover 0)');
  assert.strictEqual(Terr.advTerrHit(105, 100, {x: 100, z: 100, den: true}, 9140, 3), false,
      '黑巢 r=5 丘裙外缘(内环 cover 0)');
  assert.strictEqual(rnd.calls.length, 0, '环外 / cover 0 环一次都不掷点');
});

test('advTerrHit: 覆盖率门 散列 < p 严格——普通巢三环 0.35 / 0.18 / 0.06 边界内外各一点', () => {
  const nest = {x: 100, z: 100};
  const at = (r, v) => {
    const rnd = seq([v]);
    globalThis.advContentRand = rnd;
    const hit = Terr.advTerrHit(100 + r, 100, nest, 9141, 0);
    assert.deepStrictEqual(rnd.calls, [[100 + r, 100, 9141]], '散列吃入参 (x,z) 与盐原样');
    return hit;
  };
  assert.strictEqual(at(2, 0.3499), true, '内环 r=2: 0.3499 < 0.35 中');
  assert.strictEqual(at(2, 0.35), false, '内环 r=2: 恰 0.35 不中(严格 <)');
  assert.strictEqual(at(5, 0.1799), true, '中环 r=5: 0.1799 < 0.18 中');
  assert.strictEqual(at(5, 0.18), false, '中环 r=5: 恰 0.18 不中');
  assert.strictEqual(at(7.5, 0.0599), true, '外环 r=7.5: 0.0599 < 0.06 中');
  assert.strictEqual(at(7.5, 0.06), false, '外环 r=7.5: 恰 0.06 不中');
  /* 精英巢外环更宽: r=9 在普通巢环外(false), 在精英巢外环(按 cover 0.06 门) */
  globalThis.advContentRand = seq([0.05]);
  assert.strictEqual(Terr.advTerrHit(109, 100, nest, 9142, 1), true, '精英巢 r=9 外环 0.05 < 0.06 中');
  /* 黑巢中环 5~8 铺 0.18 */
  globalThis.advContentRand = seq([0.17]);
  assert.strictEqual(Terr.advTerrHit(107, 100, nest, 9140, 3), true, '黑巢 r=7 中环 0.17 < 0.18 中');
  delete globalThis.advContentRand;
});

/* ============ advTerrPieces ============ */

/* 稿面世界坐标誊抄(丘心 480 世界: K-04 (66,262) · K-09 (304,206)(D3-impl-2 裁定方案 C, 取代稿面 (261,172))
   · K-10 (288,158) · K-11 (168,160) · K-19 (311,284)): 件位表每件「丘心 + 偏移」须恰等于此处世界坐标 */
const DEN = {x: 66, z: 262};
const K09 = {x: 304, z: 206};
const K10 = {x: 288, z: 158};
const K11 = {x: 168, z: 160};
const K19 = {x: 311, z: 284};
const countKind = (arr, kind) => arr.filter((p) => p.kind === kind).length;

test('advTerrPieces: K-04 黑巢件数对账(§1.4: 翻倒灯柱 2 · 弹坑 4 · 茧 2 · 路标石 2 · 家向石 3 · 灭灯柱 1)', () => {
  const ps = Terr.advTerrPieces(3);
  assert.strictEqual(ps.length, 14, 'K-04 一米件位 14 处');
  assert.deepStrictEqual(
      ['lamp', 'crater', 'cocoon', 'sign', 'waystone', 'deadlamp'].map((k) => countKind(ps, k)),
      [2, 4, 2, 2, 3, 1],
      '件数对账: 翻倒灯柱 2 · 弹坑 4 · 茧 2 · 路标石 2(稿面对账行写 3 但 §1.4 表内只给路口 (66,240) 与北坡 (76,262) 两垛, 按表) · 家向石 3 · 灭灯柱 1');
  const world = ps.map((p) => [DEN.x + p.dx, DEN.z + p.dz, p.kind]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  assert.deepStrictEqual(world, [
    [56, 258, 'waystone'], [58, 254, 'deadlamp'], [59, 258, 'crater'], [60, 271, 'crater'],
    [61, 268, 'lamp'], [66, 240, 'sign'], [68, 240, 'waystone'], [70, 271, 'crater'],
    [72, 258, 'crater'], [71, 259, 'cocoon'], [72, 267, 'cocoon'], [73, 264, 'lamp'],
    [76, 262, 'sign'], [78, 256, 'waystone'],
  ].sort((a, b) => a[0] - b[0] || a[1] - b[1]), 'K-04 丘心 + 偏移 = §1.4 表世界坐标逐件');
});

test('advTerrPieces: K-09 / K-10 / K-11 / K-19 件位 = §5.2 格级世界坐标(★ 新增件在内)', () => {
  /* K-09 480 院布局 11 件(D3-impl-2 裁定方案 C 西南朝向, 格级坐标回执落 D3 稿 §5.2); 与 k-core
     K9_LAYOUT_480 的逐件交叉核对在 test/adventure-k-core.test.js「K-09 迁位落地」 */
  const k09 = Terr.advTerrPieces(0).map((p) => [K09.x + p.dx, K09.z + p.dz, p.kind]).sort();
  assert.deepStrictEqual(k09, [
    [282, 214, 'sign'], [297, 209, 'lamp'], [299, 206, 'fence'], [301, 211, 'fence'], [303, 192, 'sign'],
    [305, 212, 'fence'], [306, 209, 'fire'], [306, 212, 'farmland'], [306, 213, 'farmland'],
    [307, 212, 'farmland'], [307, 213, 'farmland'],
  ].sort(), 'K-09: ★ 翻倒灯柱 (297,209) · 翻倒栅栏 ×3 (299,206)(301,211)(305,212) · 院外冷篝火 (306,209) · ' +
      '荒废耕地 2×2 (306~307,212~213) · 后坡口路标石 (303,192) · ★ 路边路标石 (282,214)');
  const k10 = Terr.advTerrPieces(1).map((p) => [K10.x + p.dx, K10.z + p.dz, p.kind]).sort();
  assert.deepStrictEqual(k10, [
    [282, 158, 'cocoon'], [283, 162, 'fire'], [284, 154, 'flag'], [287, 164, 'cocoon'],
    [294, 159, 'cocoon'], [305, 156, 'sign'],
  ].sort(), 'K-10: 旗标 (284,154) · 茧 ×3 (282,158)(294,159)(287,164) · 院外冷篝火 (283,162) · ★ 路边路标石 (305,156)');
  const k11 = Terr.advTerrPieces(2).map((p) => [K11.x + p.dx, K11.z + p.dz, p.kind]).sort();
  assert.deepStrictEqual(k11, [
    [163, 155, 'fire'], [163, 163, 'crater'], [164, 158, 'fence'], [165, 156, 'crater'],
    [171, 165, 'fence'], [172, 156, 'flag'], [173, 163, 'fence'], [174, 161, 'crater'],
    [176, 172, 'lamp'], [191, 204, 'sign'],
  ].sort(), 'K-11: 旗标 (172,156) · 弹坑 ×3 · 翻倒栅栏 ×3 · 院外冷篝火 (163,155) · ★ 环缘翻倒灯柱 (176,172) · ★ 节点路标石 (191,204)');
  const k19 = Terr.advTerrPieces('k19').map((p) => [K19.x + p.dx, K19.z + p.dz, p.kind]).sort();
  assert.deepStrictEqual(k19, [[309, 277, 'fire'], [313, 272, 'sign']].sort(),
      'K-19(附录一 D.4 原样): 院外冷篝火 (309,277) · 后坡口路标石 (313,272)');
  assert.strictEqual(Terr.advTerrPieces(4).length, 0, '下标不在表内 → 空清单');
  assert.deepStrictEqual(Terr.advTerrPieces(3).length, 14, '重复调用稳定(每次新数组)');
});

test('advTerrPieces: 返回新数组——改返回值不污染位表单源', () => {
  const a = Terr.advTerrPieces(3);
  a[0].kind = 'mutated';
  a.push({dx: 0, dz: 0, kind: 'fake'});
  assert.notStrictEqual(Terr.advTerrPieces(3)[0].kind, 'mutated', '件对象是副本');
  assert.strictEqual(Terr.advTerrPieces(3).length, 14, '位表长度不被改写');
});

/* ============ 480 P8 钉: 保留区让树 / 让草丛花(D3 §12.1 P8) ============ */

/* 规格几何缺口(adventure-core ADV_FOREST_KEEPOUT 头注同口径): 入侵树落在两处「不查保留区」的既有
   建场件盘内——K-12 松林(T5 advBuildPineGrove (282,188) r15) · D1 簇 G-K1 (advBuildGrove (172,186) r7)。
   按「入侵树 ⊆ 外部件盘 + 恰数」钉: 新增入侵即红; design-lead 裁定挪件后同步改此表。
   〔D3-impl-2〕K-09 随址迁入 (304,206) 后 K09-yard 院盘脱离松林盘(盘内零松, 旧址那一棵 T5 松不再在
   任何保留区形内)——形内读数落表, 按缺省 0 钉; K11-s-door 通视锥裁短后簇 G-K1 盘让树归零, 落表。 */
const EXT_DISCS = [
  {id: 'K-12 松林', cx: 282, cz: 188, r: 15},
  {id: 'D1 簇 G-K1', cx: 172, cz: 186, r: 7},
];
const CONFLICT = {'K10-s-door': 2}; /* 现读数: 松 2 */
/* 在 vm 域跑扫描(480² × 世界高, 宿主只收 JSON 读数): 每条保留区 → {tree: [[x,z,spot]...], tuft: n, core: n}
   树干判据 = 列内 ≥2 格连续原木(5 橡/松/巨树干 · 98 桦干); 单格原木 = 茧 / 木垛件料不计 */
const SCAN_SRC = `((keepoutOn) => {
  const O = ADV_O; const H = WORLD_H; const W = WORLD_W; const D = WORLD_D;
  const LOGS = new Set([5, B_BIRCH_LOG]);
  const TUFT = new Set([B_GRASS_TUFT, B_ORCHID, B_FLOWER_Y, B_FLOWER_W]);
  const spots = new Set(advTreeSpots().map((s) => s.x + ',' + s.z));
  const colTrunk = (x, z) => {
    let run = 0; let best = 0;
    for (let y = 20; y < H; y++) {
      if (LOGS.has(worldCells[(y * D + z) * W + x])) { run++; if (run > best) best = run; } else run = 0;
    }
    return best >= 2;
  };
  const colTuft = (x, z) => {
    for (let y = 20; y < H; y++) if (TUFT.has(worldCells[(y * D + z) * W + x])) return true;
    return false;
  };
  const out = [];
  for (const k of keepoutOn) {
    let x1; let x2; let z1; let z2;
    if (k.shape === 'disc') { x1 = k.cx - k.r; x2 = k.cx + k.r; z1 = k.cz - k.r; z2 = k.cz + k.r; }
    else {
      x1 = Math.min(k.ax, k.bx) - k.halfW; x2 = Math.max(k.ax, k.bx) + k.halfW;
      z1 = Math.min(k.az, k.bz) - k.halfW; z2 = Math.max(k.az, k.bz) + k.halfW;
    }
    const hit = (x, z) => {
      const cx = x - O.x; const cz = z - O.z;
      if (k.shape === 'disc') return Math.hypot(cx - k.cx, cz - k.cz) <= k.r;
      return advGroveDistToPolyline([[k.ax, k.az], [k.bx, k.bz]], x, z) <= k.halfW;
    };
    const tree = []; let tuft = 0; let core = 0;
    for (let x = Math.floor(x1) + O.x; x <= Math.floor(x2) + O.x; x++) {
      for (let z = Math.floor(z1) + O.z; z <= Math.floor(z2) + O.z; z++) {
        if (x < 0 || z < 0 || x >= W || z >= D || !hit(x, z)) continue;
        if (advInCore(x, z)) core++;
        if (k.scope === 'tree' && colTrunk(x, z)) tree.push([x, z, spots.has(x + ',' + z) ? 1 : 0]);
        if (k.scope === 'tuft' && colTuft(x, z)) tuft++;
      }
    }
    out.push({id: k.id, scope: k.scope, layer: k.layer || 'all', core, tree, tuft});
  }
  return out;
})`;

const W480 = {};
function world480(key, emptyKeepout) {/* 同文件惰性建一次(480² 建场 ~3s) */
  if (!W480[key]) {
    const w = mkSizedWorld({size: 480});
    /* 条目快照(清空前取; 跨域 JSON 拷贝): 清空世界与在册世界扫同一张表 */
    w.table = w.run('JSON.parse(JSON.stringify(ADV_FOREST_KEEPOUT))');
    if (emptyKeepout) w.run('ADV_FOREST_KEEPOUT.splice(0)');
    w.build('home');
    W480[key] = w;
  }
  return W480[key];
}
/* 扫描桥: 表以 JSON 字面嵌进表达式(run 只回 JSON 安全值, 函数不可跨域) */
const scan480 = (w, table) => w.run('(' + SCAN_SRC + ')(' + JSON.stringify(table) + ')');

test('改造 D3 P8: ADV_FOREST_KEEPOUT 恰 25 条(§7 代码块) · tree 20 / tuft 5 · owner 全 D3 · 开发档零效应', () => {
  const w = world480('on', false);
  const t = w.table;
  assert.strictEqual(t.length, 25, '§7 代码块 25 条(稿面 prose 计「24 行」与代码块差一, 以代码块为准)');
  assert.strictEqual(t.filter((k) => k.scope === 'tree').length, 20, 'tree 域 20 条');
  assert.strictEqual(t.filter((k) => k.scope === 'tuft').length, 5, 'tuft 域 5 条(K 五处地盘环)');
  assert.ok(t.every((k) => k.owner === 'D3' && typeof k.why === 'string' && k.why.length > 0),
      'owner 全 D3 且 why 齐备(D1 §2.7 格式)');
  const nl = t.filter((k) => k.layer === 'newland').map((k) => k.id).sort();
  assert.deepStrictEqual(nl, ['K09-s-door'], '仅 K09-s-door 通视锥挂 newland 层(自 (304,206) 朝西南伸出, 西端探进核心域东缘)');
  assert.ok(t.filter((k) => k.layer === undefined).length === 24,
      '其余 24 条取缺省 all(K09-yard 院盘随址迁入后全在核心域外, 西缘恰切 x=288)');
  /* 开发档零效应: 保留区门 = advOnlyProdTier(条目按 480 世界坐标设计) */
  const dev = mkSizedWorld({size: 160});
  assert.strictEqual(dev.run('advKeepoutHit(66, 262, "tree", "core")'), null, '160 档 K-04 院盘心不命中(开发档零效应)');
  assert.strictEqual(dev.run('ADV_FOREST_KEEPOUT.length'), 25, '160 档表照常在册(只是门不生效)');
});

test('改造 D3 P8: tuft 域 5 条(地盘环)内零草丛花; 缺省 all 层 24 条全在核心域外', () => {
  const w = world480('on', false);
  const res = scan480(w, w.table);
  for (const r of res) {
    if (r.scope === 'tuft') {
      assert.strictEqual(r.tuft, 0, r.id + ' 地盘环内草丛/花 = 0(实 ' + r.tuft + ')');
    } else if (r.layer === 'all') {
      assert.strictEqual(r.core, 0, r.id + ' tree 域 all 层条目须全在核心域外(否则会吃受保护的核心橡树清单)');
    }
  }
});

test('改造 D3 P8: tree 域零树干——19 条恰零; newland 一形内只许核区清单橡; 规格几何缺口形(K10-s-door)入侵树 ⊆ 外部件盘且恰数', (t) => {
  const w = world480('on', false);
  const res = scan480(w, w.table);
  const inExt = (x, z) => EXT_DISCS.filter((d) => Math.hypot(x - d.cx, z - d.cz) <= d.r).map((d) => d.id);
  /* newland 层裁决的实证读数(D3-impl-2 方案 C): 通视锥自 (303,207) 朝西南伸到 (288,217) 半宽 6, 锥体
     西端探进核心域东缘但锥内零清单橡(核区 37 橡全在锥外)——挂 newland 是「几何上探进核心域」的口径
     裁决(adventure-core 头注), 不因读数为零改回 all; 锥内出现清单橡即红 */
  const SPOT_PIN = {'K09-s-door': []};
  let zero = 0; let conflict = 0;
  for (const r of res) {
    if (r.scope !== 'tree') continue;
    const spot = r.tree.filter((q) => q[2] === 1).map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const nonSpot = r.tree.filter((q) => q[2] === 0);
    const expect = CONFLICT[r.id] || 0;
    expect === 0 ? zero++ : conflict++;
    if (r.layer === 'all') {
      assert.strictEqual(spot.length, 0, r.id + ' all 层条目不含核区清单橡(几何上在核心域外)');
    } else {
      assert.deepStrictEqual(spot, SPOT_PIN[r.id], r.id + ' newland 层: 核区清单橡逐棵原样保留(只拦新区散布)');
    }
    t.diagnostic(r.id + ': 清单橡 ' + spot.length + ' · 非清单树干 ' + nonSpot.length + (nonSpot.length ? ' [' +
        nonSpot.map((q) => q[0] + ',' + q[1] + '←' + inExt(q[0], q[1]).join('/')).join(' ') + ']' : ''));
    assert.strictEqual(nonSpot.length, expect,
        r.id + ' 非清单树干 ' + nonSpot.length + ' 棵(期望 ' + expect + (expect ? ', 规格几何缺口现读数' : '') + '): ' +
        nonSpot.map((q) => q.join(',')).join(' '));
    for (const [x, z] of nonSpot) {
      assert.ok(inExt(x, z).length >= 1,
          r.id + ' 入侵树 (' + x + ',' + z + ') 须落在不查保留区的外部建场件盘内(' + EXT_DISCS.map((d) => d.id).join(' / ') + ')');
    }
  }
  assert.deepStrictEqual([zero, conflict], [19, 1],
      'tree 域 20 条 = 19 条恰零 + 1 条规格几何缺口形(' + Object.keys(CONFLICT).join(' / ') + ')');
  /* 〔D3-impl-2 裁定〕K11-s-door 通视锥裁短读数钉: 表行 (8,2)→(8,13) 半宽 6(稿面 bz 20 裁到 13, 锥长 18→11);
     几何 = 胶囊与簇 G-K1 盘 (172,186) r7 不相交——簇心到线段距离 ≥ r + 半宽 = 13(实 13.60, 余 0.60);
     世界直读 = 锥体采样格内落簇盘的格数恰零(与上方树读数互证: 盘内让树归零) */
  const k11 = w.table.find((k) => k.id === 'K11-s-door');
  assert.deepStrictEqual([k11.ax, k11.az, k11.bx, k11.bz, k11.halfW], [8, 2, 8, 13, 6], 'K11-s-door 表行 = 裁短后几何');
  const o = w.run('ADV_O');
  const seg = '[[' + k11.ax + ',' + k11.az + '],[' + k11.bx + ',' + k11.bz + ']]';
  const dist = (x, z) => w.run('advGroveDistToPolyline(' + seg + ', ' + x + ', ' + z + ')');
  const segDist = dist(172, 186);
  assert.ok(segDist >= 7 + k11.halfW, 'K11-s-door 胶囊不进簇 G-K1 盘: 簇心到锥轴线段距离 ' + segDist.toFixed(2) +
      ' ≥ r7 + 半宽' + k11.halfW);
  let inDisc = 0; let coneCells = 0;
  for (let x = k11.ax - 7 + o.x; x <= k11.bx + 7 + o.x; x++) {
    for (let z = k11.az - 7 + o.z; z <= k11.bz + 7 + o.z; z++) {
      if (dist(x, z) > k11.halfW) continue;
      coneCells++;
      if (Math.hypot(x - 172, z - 186) <= 7) inDisc++;
    }
  }
  assert.strictEqual(inDisc, 0, 'K11-s-door 锥体 ' + coneCells +
      ' 采样格内落簇 G-K1 盘的格数恰零(裁短前稿面 bz 20 时探进簇盘余 5 棵簇橡)');
  t.diagnostic('K11-s-door 裁短: 锥体 ' + coneCells + ' 格 · 簇心距 ' + segDist.toFixed(2) + ' · 盘内格 ' + inDisc);
  /* 院盘(*-yard)零 D1 簇入侵: 稿面 §7 末条「任一 *-yard 圆与 D1 18 簇盘缘 ≥12」这一条成立。
     〔D3-impl-2〕K09-yard 随址迁入 (304,206) 后全部 *-yard 形(K 五院盘 + 矿场十院盘)内非清单树全零
     (旧址那一棵 T5 松不再在任何形内), 下方循环现为空转守卫: 日后任一院盘再压进树, 只许是 K-12 松林、
     绝不许是 D1 簇 */
  const kYards = res.filter((r) => r.scope === 'tree' && r.id.startsWith('K') && r.id.endsWith('-yard'));
  assert.deepStrictEqual(kYards.map((r) => r.id),
      ['K04-den-yard', 'K09-yard', 'K10-yard', 'K11-yard', 'K19-yard'], 'K 五院盘在册');
  for (const r of res) {
    if (r.scope !== 'tree' || !r.id.endsWith('-yard')) continue;
    for (const [x, z, s] of r.tree) {
      if (s === 1) continue;
      assert.deepStrictEqual(inExt(x, z), ['K-12 松林'], r.id + ' 院盘内非清单树 (' + x + ',' + z + ') 只许是 K-12 松林(非 D1 簇)');
    }
  }
});

test('改造 D3 P8 牙: 保留区确实让树——清空 ADV_FOREST_KEEPOUT 后同形内多出新地树(计数 > 0)', (t) => {
  const onW = world480('on', false);
  const offW = world480('off', true);
  const on = scan480(onW, onW.table);
  const off = scan480(offW, offW.table);
  let yielded = 0;
  const per = [];
  for (let i = 0; i < on.length; i++) {
    if (on[i].scope !== 'tree') continue;
    const nOn = on[i].tree.filter((q) => q[2] === 0).length;
    const nOff = off[i].tree.filter((q) => q[2] === 0).length;
    if (nOff > nOn) per.push(on[i].id + '+' + (nOff - nOn));
    yielded += Math.max(0, nOff - nOn);
  }
  t.diagnostic('保留区让树计数 = ' + yielded + ' 棵(逐形 ' + per.join(' ') + ')');
  assert.ok(yielded >= 1, '保留区让树计数须 > 0(否则 P8 零树干钉空转): 各形 ' + per.join(' '));
});
