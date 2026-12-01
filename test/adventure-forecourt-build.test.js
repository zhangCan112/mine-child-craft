'use strict';
/* 黑巢地上前庭建场专题 (T-FOR-17, R-10/K 稿 B.4) — node --test (零依赖)
   运行: node --test test/adventure-forecourt-build.test.js
   票: 黑巢地上前庭(前庭件: 翻倒灯柱 x3 / 浅弹坑 x4 / 苔石斑中环+家的边界 /
   白羊毛茧 x2), 建场入口 advBuildK(js/adventure-k-core.js, T-FOR-09 恒等壳
   在本票实体化)。规格: docs/design/world-forest-redesign-spec.md §3.1.3 与
   §10.7 #22; .scratch/world-forest-redesign/ui-design/10-core.md B.4(K 稿
   逐格坐标 480 世界系, 内容坐标 = 480 减 o; o=ADV_O, 160² 恒 0)。
   建场工单共同验收(impl-plan §B.3, 本票动 160² 世界适用 ①②③④):
   ① 160² 快照随票重定基线附差分比对: git show 基线 efcafb2 旧源码装第二个
     vm 建场, 断言新旧差异格 ⊆ 申报足迹(内容矩形 x[18,36] x z[64,84] 全 y);
   ② 越界写哨兵零命中(新旧两世界与 480² 各自跑);
   ③ advBuildWorld 480² 耗时新旧同装具对比, 1.5x 判据(读数进回执);
   ④ 树叶件过真清扫器 CascadeCore.cascadeSweep 零移除(茧叶菱形 2 格内有原木)。
   前庭件落位口径(K 稿 B.4 示意位逐格申报, 建场零 Math.random, 盐值 K 91xx):
   苔石斑中环 = 丘心 (26,72) 环带 5<dist<=8 候选(表面草/泥 + 顶上无物 + 避
   涌出台阶走廊带 x[24,28]x z[76,80] + 避申报件 ±1)按 advContentRand(9110)
   < 0.18 落 13 格; 家的边界带 = 内容 x[33,36] x z[73,83] 候选(同守卫)按列
   取 advContentRand(9111) 最小的 n(x) 格(n: x33=3 x34=2 x35=2 x36=1, 共 7
   格, 取用率 100/67/40/9% 即「由疏到密」); 弹坑/灯柱/茧 = 定点直写。
   红期口径: 标「红」的用例在实现落地前必须失败(红因=断言红, 前庭格现状
   为空气/草皮, 非 ReferenceError); 标「钉」的用例接线前后都须绿。 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld, FILES} = require('./helpers/sized-world.js');
const CascadeLib = require('../js/cascade-core.js');
const t13 = require('./helpers/t13-spec-tables.js'); /* T-FOR-13 规格单源(差分足迹
   并集登记, 红方修测批 2026-12-01) */
const t14 = require('./helpers/t14-spec-tables.js'); /* 〔T-FOR-14 修测批二〕inFoot 扩 T14 支 */

const ROOT = path.join(__dirname, '..');
const BASE = 'efcafb221caea60b207e0867e6f4a94cb1bf3939'; /* 集成 tip(T-FOR-17 票面
   基线, 本票并入前时点——保差异非空有牙; 经理合并解 2026-12-01: T-FOR-15
   并入后其路网面经 core 总装漂移进本差分, 以 T15 申报足迹豁免(见
   inT15Foot), 不前滚基线[前滚=本票差异消失, 测空转失牙]) */
const T15T = require('./helpers/t15-spec-tables.js');
/* T-FOR-15 申报足迹豁免(160² 内容坐标; 口径与 test/adventure-paths-build
   footprintRects 同径: ROADS.box + 件锚包络, y∈[20,42]) */
function inT15Foot(x, y, z) {
  if (y < 20 || y > 42) return false;
  const rects = [];
  for (const r of T15T.ROADS) rects.push([r.box[0], r.box[1], r.box[2], r.box[3]]);
  for (const [px, pz] of T15T.FIRES.concat(T15T.LAMPS, T15T.SIGNS)) {
    rects.push([px - 1, px + 1, pz - 1, pz + 1]);
  }
  for (const [px, pz] of T15T.WAYS.concat(T15T.YIELDS)) {
    rects.push([px - 2, px + 2, pz - 2, pz + 2]);
  }
  return rects.some(([x1, x2, z1, z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2);
}

/* ---------- 方块 id(config.js 在册) ---------- */
const COBBLE = 4; /* 圆石(翻倒灯柱柱基/横躺) */
const DIRT = 2;
const MOSS = 14; /* 苔石(K 稿 `14` 嵌平地面) */
const LOG = 5;
const LEAVES = 7;
const WOOL = 52; /* B_WOOL 白羊毛 */
const FENCE = 97; /* B_FENCE_PLANKS 木栅栏 */

/* ---------- 申报件格(内容坐标 = K 稿 480 世界系减 o; y 缺省地表件在 ADV_GROUND+1=y25) ---------- */
/* 翻倒灯柱 x3: 圆石柱基 1 格立着 + 东邻格 1 格圆石横躺(K 稿 B.4 中环/家的边界) */
const LAMPS = [
  {base: [33, 83], lie: [34, 83], at480: [193, 243]}, /* 家的边界第一根 (193,243) */
  {base: [21, 78], lie: [22, 78], at480: [181, 238]}, /* 中环 (181,238) */
  {base: [33, 74], lie: [34, 74], at480: [193, 234]}, /* 中环 (193,234) */
];
/* 浅弹坑 x4: 每处去掉表面草/土 3~5 格(K 稿: 露出 y23 泥土, 1 深可走进走出) */
const CRATERS = [
  {cells: [[32, 68], [33, 68], [32, 67]], at480: [192, 228]},
  {cells: [[30, 81], [29, 81], [30, 82], [31, 81]], at480: [190, 241]},
  {cells: [[20, 81], [19, 81], [20, 82]], at480: [180, 241]},
  {cells: [[19, 68], [19, 67], [20, 68]], at480: [179, 228]},
];
/* 白羊毛茧 x2: 羊毛+旁横躺原木+顶上一格树叶(菱形 2 格内有原木, 清扫不移除)+邻格木栅栏 */
const COCOONS = [
  {wool: [31, 69], log: [32, 69], leaf: [31, 26, 69], fence: [31, 70], tag: '茧A'},
  {wool: [32, 77], log: [33, 77], leaf: [32, 26, 77], fence: [32, 78], tag: '茧B'},
];
/* 苔石斑(申报 exact set, 由头注申报规则确定性导出; 探针实跑取值):
   中环 13 格(盐 9110, p<0.18) + 家的边界 7 格(盐 9111, 按列 top-n) */
const MOSS_ANNULUS = [
  [19, 73], [19, 74], [19, 75], [20, 70], [21, 70], [21, 71],
  [23, 67], [25, 66], [26, 66], [28, 67], [30, 76], [30, 77], [29, 77],
];
const MOSS_STRIP = [
  [33, 80], [33, 81], [34, 80], [34, 81], [35, 80], [35, 81], [36, 73],
];
const MOSS_ALL = MOSS_ANNULUS.concat(MOSS_STRIP);
/* 申报足迹(唯矩形, 内容坐标全 y): 差分比对的上界(建场①) */
const FOOT = {x1: 18, x2: 36, z1: 64, z2: 84};

const cellOf = (w, buf, x, y, z) => buf[(y * w.D + z) * w.W + x];
function diffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push({x, y, z, va: a[i], vb: b[i]});
    }
  }
  return out;
}
/* 差分覆盖: 本票动的三个 vm 装载件取基线旧源码(impl-plan §B.3 ① 口径;
   nest-core 不进 sized FILES, 其 advNestSpot 掷环心改动不触建场) */
const CHANGED = ['js/adventure-core.js', 'js/adventure-dims-core.js', 'js/adventure-k-core.js'];
function oldSources() {
  const src = {};
  for (const f of CHANGED) {
    src[f] = execSync('git show ' + BASE + ':' + f,
        {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
  }
  return src;
}
/* 差分足迹并集(经理合并裁定: 两票内容共存+足迹并集): T-FOR-17 前庭矩形 ∪
   T-FOR-18 K-09 六矩形(K 稿 D.1, test/adventure-k-core.test.js FOOTPRINT 同表
   语义; 160² o=0 恒等内容坐标, 全 y 开口由各矩形 y 界约束)
   + 〔T-FOR-13 红方修测批 2026-12-01〕T-FOR-15 南瓜搬迁两点(G9 裁决, 15 并入
   集成时的登记缺漏——基线 efcafb2 早于搬迁, 旧 vm 南瓜表首点 (64,90) 被路碑
   占位不播, 新 vm (66,90) 在册播南瓜, 差分 (66,25,90) 在原足迹外;
   t13.PUMPKIN_YIELD_CELLS 单源) ∪ T-FOR-13 家区包络(t13.footprintRects,
   建场票足迹并集惯例, 经理合并解按实跑收窄) */
const FOOT18 = [
  {x1: 44, x2: 45, z1: 56, z2: 61, y1: 20, y2: 27}, /* 入口阶梯 + 丘南地窖口 */
  {x1: 43, x2: 48, z1: 53, z2: 55, y1: 18, y2: 22}, /* 入口厅 */
  {x1: 44, x2: 45, z1: 47, z2: 52, y1: 19, y2: 26}, /* 后阶梯露天槽 */
  {x1: 46, x2: 46, z1: 56, z2: 57, y1: 18, y2: 22}, /* 通道 */
  {x1: 47, x2: 51, z1: 58, z2: 62, y1: 18, y2: 22}, /* 巢心室 */
  {x1: 36, x2: 52, z1: 46, z2: 68, y1: 24, y2: 26}, /* 标记环 + 地表件 + 路标石 */
];
/* inFoot 判据(数值解析, 修字符串格空转先例): 本票足迹 ∪ T-FOR-18 六矩形 ∪
   T-FOR-11 p 回填矿石域(随票展基: 密度回填差异面 = 全图散布减簇, 差异格新旧
   值都 ∈ {石头3, 四矿 36..39} 即随票合法, 挖方/植被越足迹仍红) ∪ T-FOR-13
   南瓜两点+家区包络(fbadc47 四支先例, 二轮支并支纯加法并矿石域=五支) ∪
   T-FOR-14 六矩形(修测批二 2026-12-01: t14 自带 y 门 [16,36], 六支并存) */
const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
const inFoot = (c) => (c.x >= FOOT.x1 && c.x <= FOOT.x2 && c.z >= FOOT.z1 && c.z <= FOOT.z2) ||
    FOOT18.some((r) => c.x >= r.x1 && c.x <= r.x2 && c.z >= r.z1 && c.z <= r.z2 &&
        c.y >= r.y1 && c.y <= r.y2) ||
    (ORE_DOMAIN_11.indexOf(c.va) >= 0 && ORE_DOMAIN_11.indexOf(c.vb) >= 0) ||
    t13.PUMPKIN_YIELD_CELLS.some(([px, pz]) => c.x === px && c.z === pz) ||
    t13.inRects(t13.footprintRects({x: 0, z: 0}), c.x, c.y, c.z) ||
    t14.inRects(t14.footprintRects({x: 0, z: 0}), c.x, c.y, c.z);
const fmt = (cs) => cs.map((c) => c.x + ',' + c.y + ',' + c.z).slice(0, 8).join(' ');

/* ============ 前庭件 160²(内容坐标 = 本票动的快照世界) ============ */

test('T-FOR-17 F1 红: 160² 前庭件逐格落地(灯柱/弹坑/苔石斑/羊毛茧), 越界哨兵零命中', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const buf = w.cells();
  /* 翻倒灯柱 x3: 柱基 + 横躺都是圆石, 立在地表上一层(y25) */
  for (const l of LAMPS) {
    assert.strictEqual(cellOf(w, buf, l.base[0], 25, l.base[1]), COBBLE,
        '灯柱柱基圆石 (480 ' + l.at480.join(',') + ')');
    assert.strictEqual(cellOf(w, buf, l.lie[0], 25, l.lie[1]), COBBLE,
        '灯柱横躺圆石 (480 ' + l.at480.join(',') + ' 东邻)');
  }
  /* 浅弹坑 x4: 表面格去草成空气, 露出 y23 泥土(1 深, 可走进走出) */
  for (const c of CRATERS) {
    for (const [x, z] of c.cells) {
      assert.strictEqual(cellOf(w, buf, x, 24, z), 0,
          '弹坑表面已去草 (480 ' + c.at480.join(',') + ' 组内 ' + x + ',' + z + ')');
      assert.strictEqual(cellOf(w, buf, x, 23, z), DIRT,
          '弹坑底露 y23 泥土 (' + x + ',' + z + ')');
    }
  }
  /* 白羊毛茧 x2: 羊毛 52 + 横躺原木 5 + 顶上树叶 7 + 邻格木栅栏 97 */
  for (const c of COCOONS) {
    assert.strictEqual(cellOf(w, buf, c.wool[0], 25, c.wool[1]), WOOL, c.tag + ' 白羊毛');
    assert.strictEqual(cellOf(w, buf, c.log[0], 25, c.log[1]), LOG, c.tag + ' 横躺原木');
    assert.strictEqual(cellOf(w, buf, c.leaf[0], 26, c.leaf[2]), LEAVES, c.tag + ' 顶叶');
    assert.strictEqual(cellOf(w, buf, c.fence[0], 25, c.fence[1]), FENCE, c.tag + ' 木栅栏');
  }
  /* 苔石斑: 足迹矩形内 y24=14 的格恰为申报 20 格(环带 13 + 边界带 7)。
     探针核过本矩形基线零既有 y24 苔石, 故精确集断言成立 */
  const moss = w.run(`(() => { const out = [];
      for (let x = ${FOOT.x1}; x <= ${FOOT.x2}; x++) {
        for (let z = ${FOOT.z1}; z <= ${FOOT.z2}; z++) {
          if (worldCells[(24 * WORLD_D + z) * WORLD_W + x] === ${MOSS}) out.push(x + ',' + z);
        }
      } return out.sort(); })()`);
  assert.deepStrictEqual(moss, MOSS_ALL.map((p) => p.join(',')).sort(),
      '苔石斑 20 格恰为申报集(中环 13 盐 9110 p<0.18 + 家的边界 7 盐 9111 按列 top-n)');
  for (const [x, z] of MOSS_ALL) {
    assert.strictEqual(cellOf(w, buf, x, 25, z), 0, '苔石嵌平地面, 顶上无物 (' + x + ',' + z + ')');
  }
  /* 苔石斑不越界: 畜栏西栅 3 格正常草地(内容 x>=37 零苔石, K 稿 B.4 家的边界) */
  const east = w.run(`(() => { const out = [];
      for (let x = 37; x <= 40; x++) {
        for (let z = ${FOOT.z1}; z <= ${FOOT.z2}; z++) {
          if (worldCells[(24 * WORLD_D + z) * WORLD_W + x] === ${MOSS}) out.push(x + ',' + z);
        }
      } return out; })()`);
  assert.deepStrictEqual(east, [], '靠畜栏西栅 3 格(x>=37 内容)正常草地零苔石');
  assert.strictEqual(w.oob().length, 0, '越界写哨兵零命中(建场②)');
});

test('T-FOR-17 F2 钉: 前庭建场确定性(两次建场哈希逐字一致, 建场零 Math.random)', () => {
  const a = mkSizedWorld({size: 160});
  a.build('home');
  const b = mkSizedWorld({size: 160});
  b.build('home');
  assert.strictEqual(a.hash(), b.hash(), '两次 160² 建场 sha256 一致(盐值散列确定性)');
});

/* ============ 建场④ 真清扫器(主稿 §10.7 #30) ============ */

test('T-FOR-17 F3 钉: 树叶件过真清扫器 CascadeCore.cascadeSweep 零移除(茧叶菱形 2 格内有原木)', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  /* 茧叶依赖自查: 每片茧叶菱形 4 格内必有申报原木(BLOCKS[7].need 口径) */
  for (const c of COCOONS) {
    const d = Math.abs(c.leaf[0] - c.log[0]) + Math.abs(c.leaf[2] - c.log[1]);
    assert.ok(d <= 4, c.tag + ' 叶距原木菱形 ' + d + ' <= 4(cascade need id5 dist4)');
  }
  const localBlocks = w.run(`(() => { const out = {};
      for (const k of Object.keys(BLOCKS)) {
        const b = BLOCKS[k];
        const nb = {};
        if (b.fell) nb.fell = true;
        if (b.thin != null) nb.thin = b.thin;
        if (b.fall) nb.fall = true;
        if (b.solid === false) nb.solid = false;
        if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
        out[+k] = nb;
      } return out; })()`);
  const localPolicy = CascadeLib.mkPolicy(localBlocks);
  const W = w.W;
  const H = w.H;
  const D = w.D;
  const snap = new Uint8Array(w.cells());
  const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
    0 : snap[(y * D + z) * W + x];
  const write = (x, y, z, id) => {
    snap[(y * D + z) * W + x] = id;
  };
  const removed = CascadeLib.cascadeSweep(read, write, localPolicy, W, H, D);
  assert.strictEqual(removed.length, 0, '真清扫器零移除(茧叶有依, 全部树叶件过扫)');
});

/* ============ 建场① 差分比对(160² 随票重定基线的依据) ============ */

test('T-FOR-17 F4 红: 基线 efcafb2 旧源码 vm 建场 vs 本票, 差异格 ⊆ 申报足迹并集(T-FOR-17 前庭 ∪ T-FOR-18 K-09 ∪ T-FOR-15 路网面豁免)且非空', () => {
  const oldW = mkSizedWorld({size: 160, files: FILES.slice(), sources: oldSources()});
  oldW.build('home');
  const newW = mkSizedWorld({size: 160});
  newW.build('home');
  const a = oldW.cells();
  const b = newW.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(newW, a, b);
  const outside = diff.filter((c) => {
    if (inFoot(c)) return false;
    return !inT15Foot(c.x, c.y, c.z);
  });
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改): Node 24 的
      deepStrictEqual(大数组, []) 失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB) */
  assert.strictEqual(outside.length, 0,
      '新旧差异格 ⊆ 申报足迹并集(T-FOR-17 前庭矩形 ∪ T-FOR-18 K-09 六矩形 ∪ T-FOR-11 p 回填矿石域 ∪ T-FOR-15 路网面豁免): 足迹外漂移=' + fmt(outside));
  assert.ok(diff.length >= 1, '差异非空(重定基线有据, 快照锁有牙)');
  /* 地标对照: 灯柱基与弹坑面在基线世界的旧值 */
  assert.strictEqual(cellOf(oldW, a, 33, 25, 83), 0, '基线世界灯柱基位=空气');
  assert.strictEqual(cellOf(oldW, a, 32, 24, 68), 1, '基线世界弹坑面=草皮');
  assert.strictEqual(oldW.oob().length, 0, '旧世界越界哨兵零命中(建场②)');
  assert.strictEqual(newW.oob().length, 0, '新世界越界哨兵零命中(建场②)');
});

/* ============ 480² 建场(建场②③ + K 稿世界系坐标) ============ */

test('T-FOR-17 F5 红: 480² 前庭件落 K 稿世界系(o=160), 越界哨兵零命中, 耗时 1.5x 判据', () => {
  const t0 = Date.now();
  const oldW = mkSizedWorld({size: 480, files: FILES.slice(), sources: oldSources()});
  oldW.build('home');
  const tOld = Date.now() - t0;
  const t1 = Date.now();
  const newW = mkSizedWorld({size: 480});
  newW.build('home');
  const tNew = Date.now() - t1;
  const buf = newW.cells();
  /* 灯柱/茧: 480 世界系坐标 = 内容 + 160(advShiftAll 平移锚) */
  for (const l of LAMPS) {
    const wx = l.base[0] + 160;
    const wz = l.base[1] + 160;
    assert.strictEqual(cellOf(newW, buf, wx, 25, wz), COBBLE,
        '480² 灯柱柱基 (480 ' + l.at480.join(',') + ')');
    assert.strictEqual(cellOf(newW, buf, wx + 1, 25, wz), COBBLE,
        '480² 灯柱横躺东邻 (' + wx + ',' + wz + ')');
  }
  for (const c of COCOONS) {
    assert.strictEqual(cellOf(newW, buf, c.wool[0] + 160, 25, c.wool[1] + 160), WOOL,
        c.tag + ' 白羊毛 (480)');
    assert.strictEqual(cellOf(newW, buf, c.leaf[0] + 160, 26, c.leaf[2] + 160), LEAVES,
        c.tag + ' 顶叶 (480)');
  }
  for (const c of CRATERS) {
    const [cx480, cz480] = c.cells[0].map((v) => v + 160);
    assert.strictEqual(cellOf(newW, buf, cx480, 24, cz480), 0,
        '480² 弹坑面去草 (' + cx480 + ',' + cz480 + ')');
  }
  const mossN = newW.run(`(() => { let n = 0;
      for (let x = ${FOOT.x1 + 160}; x <= ${FOOT.x2 + 160}; x++) {
        for (let z = ${FOOT.z1 + 160}; z <= ${FOOT.z2 + 160}; z++) {
          if (worldCells[(24 * WORLD_D + z) * WORLD_W + x] === ${MOSS}) n++;
        }
      } return n; })()`);
  assert.strictEqual(mossN, MOSS_ALL.length,
      '480² 苔石斑随内容散列平移等数(20 格; advContentRand 内容坐标散列档位无关)');
  assert.strictEqual(newW.oob().length, 0, '480² 越界写哨兵零命中(建场②)');
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③; FR-BUILD-TIME-MULT 红线一半判据): ' +
      'old=' + tOld + 'ms new=' + tNew + 'ms');
});
