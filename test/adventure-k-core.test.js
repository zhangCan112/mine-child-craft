'use strict';
/* ============================================================
   核心分区建场 (AdventureK, 术语见 GLOSSARY.md) 同名单测 — node --test (零依赖)
   运行: node --test test/adventure-k-core.test.js
   ------------------------------------------------------------
   T-FOR-18 近巢地窖(impl-plan §B.3 + K 稿 D.1): advBuildK 实体化首个建场件
   ——K-09 掏腔(入口阶梯/入口厅/后阶梯/巢心室) + 地盘标记环 + 真宝箱 K-09-C1。
   断言面: ①掏腔几何逐格(K 稿 D.1 原文坐标, 内容坐标 160² = 书写值);
   ②地盘标记环与地表件; ③真宝箱登记链(建场期登记→按位置取表→回落不变);
   ④巢心六邻方块光建场断言(A.7-2 六邻读法, 真 light-core 探针);
   ⑤建场四件(§B.3): 160² 差分(基线 efcafb2 旧源码第二 vm, 差异 ⊆ 申报足迹) ·
   越界哨兵零命中 · 480² 耗时 1.5x · 真清扫器零移除。
   T-FOR-09 的恒等空壳断言随实体化退役(恒等契约由差分足迹判据承继;
   订正批 2026-12-01 · T-FOR-17 重派评审登记①: 头注按实体化口径收口,
   函数现为 K-04/K-09/家区/T14 四段建场器, 断言仍绿由裸域退化缝兜住)。
   坐标系: 内容坐标(= K 稿 480² 世界系减 o=(160,160)), 160² 钉档恒等书写值。
   红期口径(票已绿, 留档): 标「红」用例在实体化前曾须失败(失败原因=几何/
   件缺席, 非 ReferenceError——空壳调用不炸=裸域退化缝, 差异格断言空集
   即红); 标「钉」用例红绿都须绿(红线守卫: den 零变化/回落不变/哨兵)。
   可测性: 零 THREE · 零 DOM · sized-world 装具 + 真 light-core 探针。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const t13 = require('./helpers/t13-spec-tables.js'); /* T-FOR-13 规格单源(差分足迹
   并集登记, 红方修测批 2026-12-01) */
const t14 = require('./helpers/t14-spec-tables.js'); /* 〔T-FOR-14 修测批二〕差分并集扩 T14 支 */

const ROOT = path.join(__dirname, '..');

/* ---------- 模块在册(T-FOR-09 装载断言保留; 实体化后语义=建场器可装载,
   裸域退化缝兜底, 订正批 2026-12-01 · T-FOR-17 重派评审登记①) ---------- */
let K = null;
let loadErr = null;
try {
  K = require('../js/adventure-k-core.js');
} catch (e) {
  loadErr = e;
}

test('模块在册: js/adventure-k-core.js 可装载', () => {
  assert.ok(K, 'js/adventure-k-core.js 缺席: ' + (loadErr && loadErr.message));
});

test('入口 advBuildK 在册且是函数', () => {
  assert.ok(K, '模块缺席, 本测依赖它在册');
  assert.strictEqual(typeof K.advBuildK, 'function', 'advBuildK 是函数');
});

/* ---------- K-09 内容坐标账(K 稿 D.1 原文, 唯一誊抄处; 断言逐值对表) ----------
   丘锚 (44,60) = ADV_NESTS[0](地表丘心, 丘不动盐 5101); 巢心室 x∈[47,51]×z∈[58,62]
   站位 y19(空气 y19~21, 地板 y18); 刷怪笼 (49,19,60); 箱 K-09-C1 (48,19,54)。 */
const ANCHOR = {x: 44, z: 60};
const SPAWNER_AT = {x: 49, y: 19, z: 60};
const CHEST_480 = '308,19,200'; /* 480² 世界系 = 内容 (48,19,54) + o(160,160) + RELOC480[0](100,-14)
    (改造 D3 §10.1 #2 + D3-impl-2 裁定方案 C: K-09 迁位 (304,206), 箱 K-09-C1 (308,19,200)) */
/* 入口阶梯(2 宽 x∈[44,45], 自丘南口向北直下): 每级站位 s(空气 s..s+1, 地板 s-1) */
const FRONT_STAIRS = [
  {z: 61, s: 25}, {z: 60, s: 24}, {z: 59, s: 23},
  {z: 58, s: 22}, {z: 57, s: 21}, {z: 56, s: 20},
];
/* 后阶梯(2 宽 x∈[44,45], 厅北向地表上升): 末三级(z49..47)露天坡 */
const BACK_STAIRS = [
  {z: 52, s: 20, open: false}, {z: 51, s: 21, open: false}, {z: 50, s: 22, open: false},
  {z: 49, s: 23, open: true}, {z: 48, s: 24, open: true}, {z: 47, s: 25, open: true},
];
/* 方块 id(config 数值表): 草1 泥2 石3 圆石4 原木5 树叶7 苔石14 耕地41 火把48 巢心70 小箱72
   冷篝火82 木栅栏97 白桦木98 白桦叶99 松叶101 草丛40 —— 字面引用(宿主域无 config 具名常量, loot-build 同款口径) */
const ID = {grass: 1, dirt: 2, stone: 3, cobble: 4, log: 5, leaf: 7, mossy: 14, farmland: 41,
  torch: 48, spawner: 70, chestSmall: 72, campfireOut: 82, fence: 97, birchLog: 98, birchLeaf: 99,
  pineLeaf: 101, tuft: 40};

/* 申报足迹(建场① 差分判据, 唯一权威清单; test/adventure-core.test.js 的
   T-FOR-09 恒等差分改判据引用同表语义——两处测试各自自足, 不共享模块) */
const FOOTPRINT = [
  {x1: 44, x2: 45, z1: 56, z2: 61, y1: 20, y2: 27}, /* 入口阶梯 + 丘南地窖口(含凿穿的丘体) */
  {x1: 43, x2: 48, z1: 53, z2: 55, y1: 18, y2: 22}, /* 入口厅 */
  {x1: 44, x2: 45, z1: 47, z2: 52, y1: 19, y2: 26}, /* 后阶梯露天槽 */
  {x1: 46, x2: 46, z1: 56, z2: 57, y1: 18, y2: 22}, /* 通道 */
  {x1: 47, x2: 51, z1: 58, z2: 62, y1: 18, y2: 22}, /* 巢心室 */
  {x1: 36, x2: 52, z1: 46, z2: 68, y1: 24, y2: 26}, /* 地盘标记环 r4~8 + 地表件 + 后坡口路标石 */
];
function inFootprint(x, y, z) {
  return FOOTPRINT.some((r) =>
    x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2 && y >= r.y1 && y <= r.y2);
}
/* 差异格坐标清单(两 Buffer 逐字节; loot-build 同款口径) */
function diffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push(x + ',' + y + ',' + z);
    }
  }
  return out;
}
/* 本票动的两个 vm 装载件取基线旧源码(§B.3 ① 口径; k-core 在基线 efcafb2
   已在册(恒等空壳), 旧源码经 sources 覆盖装入, 装载清单新旧同构) */
const T18_BASE = 'efcafb2'; /* 集成 tip(T-FOR-18 票面施工基线, git show 接受短
   哈希; 经理合并解 2026-12-01: T-FOR-15 并入后其路网面经 core 总装漂移进
   本差分, 以 T15 申报足迹豁免(见 inT15Foot), 不前滚基线[前滚=本票差异
   消失, 测空转失牙]) */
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
const CHANGED = ['js/adventure-core.js', 'js/adventure-k-core.js'];
function oldSources() {
  const src = {};
  for (const f of CHANGED) {
    src[f] = execSync('git show ' + T18_BASE + ':' + f,
        {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
  }
  return src;
}

/* ---------- ① 掏腔几何(K 稿 D.1 内部拓扑逐格) ---------- */

test('T-FOR-18 红: K-09 掏腔几何 — 丘南地窖口/入口阶梯/入口厅/通道/巢心室逐格(空壳建场=全数缺席即红)', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const at = (x, y, z) => w.cell(x, y, z);
  /* 丘南面 2 宽地窖口 (44~45, y25~26, 61) — 丘体南缘两格高的那排 */
  for (const x of [44, 45]) {
    for (const y of [25, 26]) {
      assert.strictEqual(at(x, y, 61), 0, '地窖口 (' + x + ',' + y + ',61) 须空气');
    }
    assert.strictEqual(at(x, 24, 61) !== 0, true, '地窖口踩面 (' + x + ',24,61) 须实心(自然地面)');
  }
  /* 入口阶梯: 站位格与头顶格为空(2 高净空), 地板实心 */
  for (const st of FRONT_STAIRS) {
    for (const x of [44, 45]) {
      assert.strictEqual(at(x, st.s, st.z), 0,
          '阶梯站位 (' + x + ',' + st.s + ',' + st.z + ') 须空气(s' + st.s + ')');
      assert.strictEqual(at(x, st.s + 1, st.z), 0,
          '阶梯头顶 (' + x + ',' + (st.s + 1) + ',' + st.z + ') 须空气(净空 2 高)');
      assert.strictEqual(at(x, st.s - 1, st.z) !== 0, true,
          '阶梯地板 (' + x + ',' + (st.s - 1) + ',' + st.z + ') 须实心');
    }
  }
  /* 阶梯顶板 ≥1 格: 丘体段(60/59)留丘体, 出丘段(58..56)留自然层 */
  assert.strictEqual(at(44, 26, 60) !== 0 && at(44, 27, 60) !== 0, true,
      '(44,26..27,60) 丘体顶板须实心(丘体本身 2 格)');
  assert.strictEqual(at(44, 25, 59) !== 0, true, '(44,25,59) 丘体顶板须实心');
  assert.strictEqual(at(44, 24, 58) !== 0, true, '(44,24,58) 自然顶板须实心(≥1 格)');
  assert.strictEqual(at(44, 23, 57) !== 0, true, '(44,23,57) 顶板须实心');
  assert.strictEqual(at(44, 22, 56) !== 0, true, '(44,22,56) 顶板须实心');
  /* 入口厅 x∈[43,48] z∈[53,55]: 空气 y19~21(厅室 3 高), 地板 y18, 顶板 y22;
     (48,19,54) 是 K-09-C1 宝箱格(入口厅东端地上, K 稿 E 节), 豁免空气断言 */
  for (let x = 43; x <= 48; x++) {
    for (let z = 53; z <= 55; z++) {
      for (let y = 19; y <= 21; y++) {
        if (x === 48 && z === 54 && y === 19) continue; /* 宝箱自身格 */
        assert.strictEqual(at(x, y, z), 0, '入口厅 (' + x + ',' + y + ',' + z + ') 须空气');
      }
      assert.strictEqual(at(x, 18, z) !== 0, true, '厅地板 (' + x + ',18,' + z + ') 须实心');
      assert.strictEqual(at(x, 22, z) !== 0, true, '厅顶板 (' + x + ',22,' + z + ') 须实心');
    }
  }
  /* 通道 (46, 56~57): 空气 y19~21, 地板 y18 */
  for (const z of [56, 57]) {
    for (let y = 19; y <= 21; y++) {
      assert.strictEqual(at(46, y, z), 0, '通道 (46,' + y + ',' + z + ') 须空气');
    }
    assert.strictEqual(at(46, 18, z) !== 0, true, '通道地板 (46,18,' + z + ') 须实心');
  }
  /* 巢心室 x∈[47,51] z∈[58,62]: 空气 y19~21, 地板 y18, 顶板 y22 */
  for (let x = 47; x <= 51; x++) {
    for (let z = 58; z <= 62; z++) {
      for (let y = 19; y <= 21; y++) {
        if (x === SPAWNER_AT.x && z === SPAWNER_AT.z && y === SPAWNER_AT.y) continue;
        assert.strictEqual(at(x, y, z), 0, '巢心室 (' + x + ',' + y + ',' + z + ') 须空气');
      }
      assert.strictEqual(at(x, 18, z) !== 0, true, '室地板 (' + x + ',18,' + z + ') 须实心');
      assert.strictEqual(at(x, 22, z) !== 0, true, '室顶板 (' + x + ',22,' + z + ') 须实心');
    }
  }
  /* 刷怪笼(巢心) (49,19,60): 巢心室正中, 踩在地板上 */
  assert.strictEqual(at(SPAWNER_AT.x, SPAWNER_AT.y, SPAWNER_AT.z), ID.spawner,
      '巢心刷怪笼 (49,19,60) 须 B_SPAWNER=70(D.1 巢心与平息)');
  assert.strictEqual(at(49, 20, 60), 0, '巢心上方 y20 须空气');
  assert.strictEqual(at(49, 21, 60), 0, '巢心上方 y21 须空气');
});

test('T-FOR-18 红: 后阶梯逐格 — 1 格级双向可走 + 末三级露天坡 + 地表 runout 自然', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const at = (x, y, z) => w.cell(x, y, z);
  for (const st of BACK_STAIRS) {
    for (const x of [44, 45]) {
      assert.strictEqual(at(x, st.s, st.z), 0,
          '后阶梯站位 (' + x + ',' + st.s + ',' + st.z + ') 须空气(s' + st.s + ')');
      assert.strictEqual(at(x, st.s + 1, st.z), 0,
          '后阶梯头顶 (' + x + ',' + (st.s + 1) + ',' + st.z + ') 须空气(净空 2 高)');
      assert.strictEqual(at(x, st.s - 1, st.z) !== 0, true,
          '后阶梯地板 (' + x + ',' + (st.s - 1) + ',' + st.z + ') 须实心');
      if (st.open) {
        /* 露天坡: 草皮掏掉、不设顶——站层以上直通天空 */
        for (let y = st.s + 2; y <= st.s + 4; y++) {
          assert.strictEqual(at(x, y, st.z), 0,
              '露天坡 (' + x + ',' + y + ',' + st.z + ') 须空气(不设顶)');
        }
      } else {
        assert.strictEqual(at(x, st.s + 2, st.z) !== 0, true,
            '地下段顶板 (' + x + ',' + (st.s + 2) + ',' + st.z + ') 须实心');
      }
    }
  }
  /* 1 格级: 相邻级站面高差恰 1(双向可走 = 差分对称, 上下行同梯) */
  const levels = [19].concat(BACK_STAIRS.map((st) => st.s)); /* 厅 19 → 地表 25 */
  for (let i = 1; i < levels.length; i++) {
    assert.strictEqual(Math.abs(levels[i] - levels[i - 1]), 1,
        '后阶梯第 ' + (i - 1) + '→' + i + ' 级高差须恰 1(1 格级, got ' +
        (levels[i] - levels[i - 1]) + ')');
  }
  /* 入口阶梯同为 1 格级(D.1 净空行: 全部 1 格级、双向可走) */
  const frontLevels = FRONT_STAIRS.map((st) => st.s);
  for (let i = 1; i < frontLevels.length; i++) {
    assert.strictEqual(Math.abs(frontLevels[i] - frontLevels[i - 1]), 1,
        '入口阶梯第 ' + (i - 1) + '→' + i + ' 级高差须恰 1');
  }
  assert.strictEqual(levels[0], 19, '厅站面 19 与阶梯首级 20 高差 1');
  /* 地表 runout (44..45,46): 自然 y24 草皮不掏(露天坡止于 z47) */
  for (const x of [44, 45]) {
    assert.strictEqual(at(x, 24, 46), ID.grass,
        '后坡口外 (' + x + ',24,46) 须自然草皮(D.1 地表 runout 自然 y24)');
  }
  /* 厅↔阶梯衔接: 厅北缘 (44,53) 站 19 → 后阶梯首级 (44,52) 站 20; 厅南缘 (44,55)
     站 19 → 入口阶梯末级 (44,56) 站 20 —— 双向各 1 格级 */
  assert.strictEqual(at(44, 19, 53), 0, '厅北缘 (44,19,53) 须空气');
  assert.strictEqual(at(44, 20, 52), 0, '后阶梯首级 (44,20,52) 须空气');
});

/* ---------- ② 地盘标记环与地表件(K 稿 D.1 地表读法) ---------- */

test('T-FOR-18 红: 地盘标记环 — 苔石斑嵌平 y24(盐 9110, 由疏到密) + 栅栏/耕地/冷篝火/路标石', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const at = (x, y, z) => w.cell(x, y, z);
  /* 苔石斑: 收集 K-09 邻域 x∈[36,52] z∈[46,68] 的 y24 苔石格 */
  const spots = [];
  for (let x = 36; x <= 52; x++) {
    for (let z = 46; z <= 68; z++) {
      if (at(x, 24, z) === ID.mossy) spots.push({x, z});
    }
  }
  assert.ok(spots.length >= 6,
      '苔石斑须成环可读(≥6 格; 票面无计数, 取环语义下限; got ' + spots.length + ')');
  let inner = 0;
  let outer = 0;
  for (const s of spots) {
    const d = Math.hypot(s.x - ANCHOR.x, s.z - ANCHOR.z);
    assert.ok(d >= 4 && d <= 8,
        '苔石斑 (' + s.x + ',24,' + s.z + ') 须在地盘标记环 r4~8 内(d=' + d.toFixed(2) + ')');
    assert.strictEqual(at(s.x, 23, s.z) !== 0, true, '苔石斑 (' + s.x + ',24,' + s.z + ') 脚下须实心(嵌平)');
    assert.strictEqual(at(s.x, 25, s.z), 0, '苔石斑 (' + s.x + ',24,' + s.z + ') 上方须空气(嵌平可走)');
    if (d < 6) inner++;
    else outer++;
  }
  /* 由疏到密(设计口径: 越靠巢越密——家的边界斑带 L188 同向): 内带面密度 ≥ 外带 */
  const areaIn = Math.PI * (36 - 16);
  const areaOut = Math.PI * (64 - 36);
  assert.ok(inner / areaIn >= outer / areaOut,
      '苔石斑由疏到密: 内带密度 ' + (inner / areaIn).toFixed(4) +
      ' 须 ≥ 外带 ' + (outer / areaOut).toFixed(4) + '(inner=' + inner + ' outer=' + outer + ')');
  /* 翻倒的木板栅栏 97 ×3 */
  for (const [fx, fz] of [[41, 65], [42, 66], [47, 62]]) {
    assert.strictEqual(at(fx, 25, fz), ID.fence, '翻倒栅栏 (' + fx + ',25,' + fz + ') 须 97');
    assert.strictEqual(at(fx, 24, fz) !== 0, true, '栅栏脚下 (' + fx + ',24,' + fz + ') 须实心');
  }
  /* 荒废耕地 41 2×2: x∈[50,51] z∈[61,62] */
  for (let x = 50; x <= 51; x++) {
    for (let z = 61; z <= 62; z++) {
      assert.strictEqual(at(x, 24, z), ID.farmland, '荒废耕地 (' + x + ',24,' + z + ') 须 41');
    }
  }
  /* 冷篝火 (47,25,60) = 熄灭态 82 */
  assert.strictEqual(at(47, 25, 60), ID.campfireOut, '冷篝火 (47,25,60) 须 B_CAMPFIRE_OUT=82');
  /* 后坡口路标石 (43, 25~26, 46): 圆石底 · 苔石顶(叠 2) */
  assert.strictEqual(at(43, 25, 46), ID.cobble, '路标石底 (43,25,46) 须圆石 4');
  assert.strictEqual(at(43, 26, 46), ID.mossy, '路标石顶 (43,26,46) 须苔石 14');
});

/* ---------- ③ 真宝箱 K-09-C1: 落位 + 登记链(破坏计划按位置取表) ---------- */

test('T-FOR-18 红: K-09-C1 落位入口厅东端 + 建场期登记按位置取 T1 + 未登记坐标回落不变', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const buf = w.cells();
  const cellOf = (x, y, z) => buf[(y * w.D + z) * w.W + x];
  assert.strictEqual(cellOf(48, 19, 54), ID.chestSmall,
      'K-09-C1 (48,19,54) 须 B_LOOT_CHEST_SMALL=72(入口厅东端地上, K 稿 E 节)');
  assert.strictEqual(cellOf(48, 18, 54) !== 0, true, '箱脚下 (48,18,54) 须实心(厅地板)');
  /* 建场期登记: 坐标→档 按位置命中 T1(本体同一性钉) */
  const hit = w.run('advLootTableAt(48, 19, 54, true)');
  const t1 = w.run('ADV_LOOT_TIERS.T1');
  assert.deepStrictEqual(hit, t1, '(48,19,54) 建场后按位置取表须命中 T1(登记链)');
  /* 未登记坐标回落现网两表(副本/体验馆零变化面) */
  const fallSmall = w.run('advLootTableAt(10, 25, 10, true)');
  const fallBig = w.run('advLootTableAt(10, 25, 10, false)');
  const denSmall = w.run('ADV_DEN_LOOT_SMALL');
  const denBig = w.run('ADV_DEN_LOOT');
  assert.deepStrictEqual(fallSmall, denSmall, '未登记 72 回落 ADV_DEN_LOOT_SMALL(本体不变)');
  assert.deepStrictEqual(fallBig, denBig, '未登记 71 回落 ADV_DEN_LOOT(本体不变)');
});

/* ---------- ④ 巢心六邻方块光建场断言(A.7-2 六邻读法, 真 light-core) ---------- */

/* 光照探针: 从建场世界抽 K-09 邻域盒, 真 config BLOCKS + 真 light-core computeAll
   (nest-core.test.js 装具同范式); sky 全零——断言面是方块光(地下腔天光本 0) */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}},
  location: {search: '?wtSize=160', protocol: 'file:'}});
for (const f of ['js/config.js', 'js/light-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const probeCompute = vm.runInContext(
    '(function (read, W, D, H, sky, block) {\n' +
    '  LightCore.computeAll(read, W, D, H, LightCore.mkPolicy(BLOCKS), sky, block);\n' +
    '})', eng);
/* 盒: x∈[40,54] y∈[16,24] z∈[50,64](腔体含壁全在盒内, 边缘 ≥2 格实心) */
const BOX = {x0: 40, y0: 16, z0: 50, w: 15, h: 9, d: 15};
function boxLit(world, places) {
  const buf = world.cells();
  const vox = new Uint8Array(BOX.w * BOX.h * BOX.d);
  const idx = (x, y, z) =>
    ((y - BOX.y0) * BOX.d + (z - BOX.z0)) * BOX.w + (x - BOX.x0);
  for (let x = 0; x < BOX.w; x++) {
    for (let y = 0; y < BOX.h; y++) {
      for (let z = 0; z < BOX.d; z++) {
        const wx = BOX.x0 + x;
        const wy = BOX.y0 + y;
        const wz = BOX.z0 + z;
        vox[idx(wx, wy, wz)] = buf[(wy * world.D + wz) * world.W + wx];
      }
    }
  }
  for (const p of places) vox[idx(p[0], p[1], p[2])] = p[3];
  /* computeAll 以盒局部坐标(0 基)扫调 read——回调按局部判界, 再平移到世界
     坐标取 vox; 盒外恒实心 3(腔体离盒缘 ≥2 格, 不产生假开口) */
  const read = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= BOX.w || y >= BOX.h || z >= BOX.d) {
      return 3;
    }
    return vox[idx(BOX.x0 + x, BOX.y0 + y, BOX.z0 + z)];
  };
  const sky = new Uint8Array(vox.length);
  const block = new Uint8Array(vox.length);
  /* computeAll(read, W, D, H): 第二三参 = 深度/高度(BOX.h 是 y 向层数, BOX.d 是
     z 向格数; nest-core.test.js 探针同序)——传错即扫描域对调, 光场恒 0 */
  probeCompute(read, BOX.w, BOX.d, BOX.h, sky, block);
  return (x, y, z) => {
    const lx = x - BOX.x0;
    const ly = y - BOX.y0;
    const lz = z - BOX.z0;
    if (lx < 0 || ly < 0 || lz < 0 || lx >= BOX.w || ly >= BOX.h || lz >= BOX.d) {
      return 0;
    }
    return block[idx(x, y, z)];
  };
}

test('T-FOR-18 红: 巢心六邻方块光建场断言 — 真光场 <8(A.7-2 六邻读法), 平息位火把即达 ≥8', () => {
  const w = mkSizedWorld({size: 160});
  w.build('home');
  const Nest = require('../js/adventure-nest-core.js');
  /* 建场后: 巢心六邻最大方块光 <8(巢心自身 glow 4 入邻, 不得有其他光源) */
  const litRead = boxLit(w, []);
  const lit = Nest.advNestCoreLit(litRead, {x: SPAWNER_AT.x, y: SPAWNER_AT.y, z: SPAWNER_AT.z});
  assert.ok(lit < 8, '建场后巢心 (49,19,60) 六邻最大方块光须 <8(未平息基线, A.7-2): got ' + lit);
  assert.strictEqual(lit, 4, '六邻读数恰 4(巢心 glow 5 衰减 1, 无多余光源): got ' + lit);
  /* 票面字面形: advNestCoreLit 消费巢位行({x:44,y:19,z:60} 锚系)——读数留档 */
  const litAnchor = Nest.advNestCoreLit(litRead, {x: ANCHOR.x, y: 19, z: ANCHOR.z});
  assert.ok(litAnchor < 8, '锚系巢心读数 (44,19,60) 六邻 <8(实岩读数留档): got ' + litAnchor);
  /* 平息可达(D.1 平息位): 巢心旁 (49,19,59) 放火把 → 六邻最大 ≥8 */
  const litTorch = boxLit(w, [[49, 19, 59, ID.torch]]);
  const lit2 = Nest.advNestCoreLit(litTorch, {x: SPAWNER_AT.x, y: SPAWNER_AT.y, z: SPAWNER_AT.z});
  assert.ok(lit2 >= 8, '平息位火把后巢心六邻最大须 ≥8(平息门可达): got ' + lit2);
});

/* ---------- ⑤ 建场四件(§B.3): ①差分 ②哨兵 ③耗时 ④清扫器 ---------- */

test('T-FOR-18 建场① 红: 160² 差分 — 基线 efcafb2 旧源码第二 vm, 差异格 ⊆ 申报足迹并集(含 T-FOR-15 路网面豁免)', () => {
  const oldW = mkSizedWorld({size: 160, sources: oldSources()});
  oldW.build('home');
  const newW = mkSizedWorld({size: 160});
  newW.build('home');
  const a = oldW.cells();
  const b = newW.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(newW, a, b);
  assert.ok(diff.length >= 1, '差异非空(K-09 掏腔落地, 重定基线有据)');
  /* 合并态: T-FOR-17 前庭与本票共存(k-core 两段), 差异判据 = 申报足迹并集
     (经理合并裁定; T17 前庭矩形与 test/adventure-forecourt-build.test.js F4
     同表语义) + 〔T-FOR-13 红方修测批 2026-12-01〕T-FOR-15 南瓜搬迁两点
     (G9 裁决, 登记缺漏与 forecourt F4 同因同修, t13.PUMPKIN_YIELD_CELLS
     单源) ∪ T-FOR-13 家区包络(t13.footprintRects, 建场票足迹并集惯例) */
  const FP17 = {x1: 18, x2: 36, z1: 64, z2: 84};
  /* T-FOR-11 p 回填矿石域(随票展基): 密度回填差异面 = 全图散布减簇, 差异格
     新旧值都 ∈ {石头3, 四矿 36..39} 即随票合法(impl-plan §B.3 ①) */
  const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
  const outside = diff.filter((c) => {
    const p = c.split(',').map(Number);
    const x = p[0];
    const y = p[1];
    const z = p[2];
    const in17 = x >= FP17.x1 && x <= FP17.x2 && z >= FP17.z1 && z <= FP17.z2;
    const in18 = inFootprint(x, y, z);
    /* 合并解(2026-12-01): 经理 842ffdd 的 T15 路网面豁免(inT15Foot)、本票
       红方修测批的南瓜两点+T13 家区包络(fbadc47 四支并存)与 T-FOR-11 p
       回填矿石域支(二轮经理口径: 支并支纯加法融合)并存——足迹并集六支 */
    const i = (y * newW.D + z) * newW.W + x;
    const oreDom = ORE_DOMAIN_11.indexOf(a[i]) >= 0 && ORE_DOMAIN_11.indexOf(b[i]) >= 0;
    const inYield = t13.PUMPKIN_YIELD_CELLS.some(([px, pz]) => x === px && z === pz);
    const in13 = t13.inRects(t13.footprintRects({x: 0, z: 0}), x, y, z);
    /* 〔T-FOR-14 修测批二 2026-12-01〕T14 六矩形支(t14 自带 y 门 [16,36];
       本票 k-core 实体化 T14 段差分 = 湖/煤坑组 160² 面, 七支并存) */
    const in14 = t14.inRects(t14.footprintRects({x: 0, z: 0}), x, y, z);
    return !in17 && !in18 && !oreDom && !inYield && !in13 && !in14 &&
        !inT15Foot(x, y, z);
  });
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/added 同改): Node 24 的
      deepStrictEqual(大数组, 空数组字面量) 失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB) */
  assert.strictEqual(outside.length, 0,
      '新旧差异格 ⊆ 申报足迹并集(T17 前庭 ∪ FOOTPRINT 六矩形 ∪ T-FOR-11 p 回填矿石域' +
      ' ∪ T15 路网面与南瓜两点 ∪ T13 家区包络 ∪ T14 六矩形): 足迹外漂移=' + outside.slice(0, 8).join(' '));
  assert.strictEqual(newW.oob().length, 0, '新世界越界写哨兵零命中(建场②)');
  assert.strictEqual(oldW.oob().length, 0, '旧世界越界写哨兵零命中(建场②)');
});

test('T-FOR-18 建场③④ 钉: 480² 耗时 1.5x 判据 + K-09-C1 随平移命中 + 真清扫器零移除 + den 场景零变化', () => {
  const t0 = Date.now();
  const oldW = mkSizedWorld({size: 480, sources: oldSources()});
  oldW.build('home');
  const tOld = Date.now() - t0;
  const t1 = Date.now();
  const newW = mkSizedWorld({size: 480});
  newW.build('home');
  const tNew = Date.now() - t1;
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③; FR-BUILD-TIME-MULT 红线一半判据): ' +
      'old=' + tOld + 'ms new=' + tNew + 'ms');
  /* 480² 平移链: 箱与登记随 o=(160,160) + 重定位增量命中——〔改造 D3 §10.1 #2 · D3-impl-2 方案 C〕
      生产档 K-09 随 ADV_NEST_RELOC480[0]=(+100,-14) 迁到 (304,206): 旧址 (208,19,214) 零残留(下段逐格钉) */
  const bigBuf = newW.cells();
  const bigCell = (x, y, z) => bigBuf[(y * newW.D + z) * newW.W + x];
  const at480 = CHEST_480.split(',').map(Number);
  assert.strictEqual(bigCell(at480[0], at480[1], at480[2]), ID.chestSmall,
      '480² K-09-C1 落 (' + at480.join(',') + ')(D3-impl-2 新址)');
  assert.deepStrictEqual(newW.run('advLootTableAt(' + at480.join(', ') + ', true)'), w480T1(newW),
      '480² 登记坐标与建场落位同源(三表同量: 箱位与巢位行同读一张增量表)');
  const k09nest = newW.run('[ADV_NESTS[0].x, ADV_NESTS[0].z]');
  assert.deepStrictEqual([at480[0] - k09nest[0], at480[2] - k09nest[1]], [4, -6],
      '箱相对巢位锚偏移 (4,-6)(三表同量: 箱位与巢位行一起走)');
  assert.strictEqual(newW.run('ADV_LOOT_CHESTS.find((c) => c.id === "K-09-C1").x'), at480[0],
      '登记表 K-09-C1.x 与建场落位同源');
  assert.strictEqual(newW.oob().length, 0, '480² 越界写哨兵零命中(建场②)');
  /* 建场④ 真清扫器: 新旧世界各扫一遍, 新增可扫除物须零(K-09 无树叶件;
     栅栏/篝火/路标石/苔石斑全部不可扫——既有基线移除集之外零新增) */
  const sweepSrc = '(() => { const r = CascadeCore.cascadeSweep(getBlock, setBlockRaw, ' +
      'CascadeCore.mkPolicy(BLOCKS), WORLD_W, WORLD_D, WORLD_H);' +
      ' return r.map((e) => e.x + "," + e.y + "," + e.z + "=" + e.id); })()';
  const oldSweep = oldW.run(sweepSrc).sort();
  const newSweep = newW.run(sweepSrc).sort();
  const added = newSweep.filter((e) => oldSweep.indexOf(e) < 0);
  assert.strictEqual(added.length, 0,
      '真清扫器零新增移除(K-09 件全不可扫; 主稿 §10.7 #30): ' + added.slice(0, 8).join(' '));
  /* 维度门红线: den 副本场景建场逐字节不变(hash 锁值承 SNAP_160.den) */
  const denW = mkSizedWorld({size: 160});
  denW.build('den');
  assert.strictEqual(denW.hash(),
      '7d177bd95a32df4a8394d5c92b7a868824a5e21e1a30f21d3dffe78366ee7b54',
      'den 副本场景零变化(维度门红线; K-09 是主世界件不涉副本)');
});
/* 480² 域的 T1 表本体(JSON 往返同形断言) */
function w480T1(w) {
  return w.run('ADV_LOOT_TIERS.T1');
}

/* ============ 〔改造 D3 §10.1 #2/#4 · D3-impl-2 裁定方案 C〕K-09 迁位落地 ============
    K-09 终址 = 丘心 (304,206) d=90.1(design-lead 裁定方案 C; 稿面 (261,172) 被 T15 内环W环8 路床正压,
    施工线打回后改址), 院内件位西南朝向(读序机位 = 环 9 东路口 (279,222))。本段钉: ① 增量表 + 三表同量
    (巢位行/箱/交叉登记同读 advNestReloc(0)) ② 旧址 (204,220) 零残留(丘体/件/巢心/箱全撤, 压平圆留)
    ③ 掏腔拓扑刚体平移 ④ 480 院布局逐件(与 ADV_TERR_PIECES 位表交叉核对) ⑤ 开发档零效应
    ⑥ 〔裁定①〕480² 全部 T15 路床格: 新区来源零树干零冠叶 + 受保护树残留逐棵恰数(申报待裁定)。 */
const K09C = {x: 304, z: 206}; /* 方案 C 丘心(世界 480) = 内容 (44,60) + o + 增量 (100,-14) */
function k09World(size) {
  const w = mkSizedWorld({size});
  w.build('home');
  w.buf = w.cells();
  w.at = (x, y, z) => w.buf[(y * w.D + z) * w.W + x];
  w.top = (x, z) => 24 + w.run('advHeightAt(' + x + ',' + z + ')');
  return w;
}

test('改造 D3 / D3-impl-2: K-09 迁位落地 — 增量表 + 三表同量 + 旧址零残留 + 掏腔拓扑随迁(480²)', () => {
  const w = k09World(480);
  assert.deepStrictEqual(w.run('ADV_NEST_RELOC480[0]'), [100, -14], '增量表行 = 方案 C(内容 (44,60) → (144,46))');
  assert.deepStrictEqual(w.run('advNestReloc(0)'), [100, -14], '生产默认档增量生效');
  assert.deepStrictEqual([w.run('ADV_NESTS[0].x'), w.run('ADV_NESTS[0].z')], [K09C.x, K09C.z], 'K-09 丘心 (304,206)');
  assert.strictEqual(w.run('Math.hypot(ADV_NESTS[0].x - ADV_HUT_C.x, ADV_NESTS[0].z - ADV_HUT_C.z).toFixed(1)'), '90.1',
      'K-09 d=90.1(R2 东丘心)');
  /* 三表同量: 箱 / 交叉登记圆 / 建场落位同读一张增量表 */
  assert.strictEqual(w.at(308, 19, 200), ID.chestSmall, 'K-09-C1 新址 (308,19,200) = 内容 (48,19,54) + o + 增量');
  assert.deepStrictEqual(w.run('advLootTableAt(308, 19, 200, true)'), w480T1(w), '新址箱建场期登记取 T1');
  const disc = w.run('ADV_U_KEEPOUT.find((r) => r.id === "K-09")');
  assert.deepStrictEqual([disc.cx, disc.cz], [K09C.x, K09C.z], '交叉登记 K-09 圆随迁 (304,206)');
  /* 旧址 (204,220) 零残留(D3 §12.1 P4): 丘体 / 件位 / 巢心 / 箱全撤——旧 K-09 足迹 x∈[201,212]×z∈[205,223]
     内 y∈[25,26] 零丘体泥 / 苔石 / 耕地 / 栅栏 / 圆石 / 篝火, 全 y 零巢心零箱; 压平圆与丘锚禁树圈照留 */
  const OLD = [2, 4, 14, 17, 41, 82, 97];
  let oldResidue = 0;
  let oldHeart = 0;
  for (let x = 201; x <= 212; x++) {
    for (let z = 205; z <= 223; z++) {
      for (let y = 25; y <= 26; y++) if (OLD.includes(w.at(x, y, z))) oldResidue++;
      for (let y = 18; y <= 27; y++) if (w.at(x, y, z) === ID.spawner || w.at(x, y, z) === ID.chestSmall) oldHeart++;
    }
  }
  assert.strictEqual(oldResidue, 0, '旧址地表零残留(丘体/苔石斑/耕地/栅栏/路标石/篝火 全撤)');
  assert.strictEqual(oldHeart, 0, '旧址零巢心零箱(巢心 (209,19,220) / 箱 (208,19,214) 回自然实心)');
  assert.notStrictEqual(w.at(209, 19, 220), 0, '旧址巢心格回实心(地窖腔随迁撤走, 不留洞)');
  assert.deepStrictEqual(w.run('advNestOldSites().map((s) => [s.x, s.z])'), [[204, 220], [256, 196], [180, 176]],
      '三处迁位普通巢旧址锚全派生(K-09 / K-10 / K-11)');
  assert.strictEqual(w.run('ADV_FLATS.some((f) => f.cx === 204 && f.cz === 220 && f.r === 8)'), true,
      '旧 K-09 压平圆 r8 照留(地面与迁位前逐格相同, 核区 37 橡钉所系)');
  /* 掏腔拓扑随迁(内容坐标 + o + 增量): 入口阶梯 / 入口厅 / 通道 / 巢心室 / 后阶梯 = 160 几何的刚体平移 */
  const FRONT = [[207, 25], [206, 24], [205, 23], [204, 22], [203, 21], [202, 20]];
  for (const [z, s] of FRONT) {/* 站位 s..s+1 空气, 地板 s-1 实心 */
    for (const x of [304, 305]) {
      assert.strictEqual(w.at(x, s, z), 0, '入口阶梯站位 (' + x + ',' + s + ',' + z + ') 空气');
      assert.strictEqual(w.at(x, s + 1, z), 0, '入口阶梯头顶 (' + x + ',' + (s + 1) + ',' + z + ') 空气');
      assert.notStrictEqual(w.at(x, s - 1, z), 0, '阶梯地板 (' + x + ',' + (s - 1) + ',' + z + ') 实心');
    }
  }
  for (const [z, s] of [[198, 20], [197, 21], [196, 22], [195, 23], [194, 24], [193, 25]]) {
    for (const x of [304, 305]) {
      assert.strictEqual(w.at(x, s, z), 0, '后阶梯站位 (' + x + ',' + s + ',' + z + ') 空气');
      assert.strictEqual(w.at(x, s + 1, z), 0, '后阶梯头顶 (' + x + ',' + (s + 1) + ',' + z + ') 空气');
    }
  }
  for (let x = 303; x <= 308; x++) {/* 入口厅 内容 x[43,48] z[53,55] → 世界 x[303,308] z[199,201] */
    for (let z = 199; z <= 201; z++) {
      for (let y = 19; y <= 21; y++) {
        if (x === 308 && z === 200 && y === 19) continue; /* K-09-C1 箱自身格 */
        assert.strictEqual(w.at(x, y, z), 0, '入口厅 (' + x + ',' + y + ',' + z + ') 空气');
      }
    }
  }
  for (let z = 202; z <= 203; z++) {/* 通道 内容 (46, 56~57) → 世界 (306, 202~203) */
    for (let y = 19; y <= 21; y++) assert.strictEqual(w.at(306, y, z), 0, '通道 (306,' + y + ',' + z + ') 空气');
  }
  for (let x = 307; x <= 311; x++) {/* 巢心室 内容 x[47,51] z[58,62] → 世界 x[307,311] z[204,208] */
    for (let z = 204; z <= 208; z++) {
      for (let y = 19; y <= 21; y++) {
        if (x === 309 && z === 206 && y === 19) continue; /* 刷怪笼自身格 */
        assert.strictEqual(w.at(x, y, z), 0, '巢心室 (' + x + ',' + y + ',' + z + ') 空气');
      }
    }
  }
  assert.strictEqual(w.at(309, 19, 206), ID.spawner, '新址巢心 (309,19,206) = 内容 (49,19,60) 平移像');
  assert.strictEqual(w.at(309, 20, 206), 0, '巢心上方 y20 空气');
  assert.strictEqual(w.at(309, 21, 206), 0, '巢心上方 y21 空气');
});

test('改造 D3 / D3-impl-2: K-09 480 院布局(西南朝向)逐件落地 = ADV_TERR_PIECES 位表(交叉核对) · 路床零改写 · 开发档零效应', () => {
  const w = k09World(480);
  const k = w.run('ADV_NESTS[0].x + "," + ADV_NESTS[0].z');
  assert.strictEqual(k, K09C.x + ',' + K09C.z, '院布局丘心 = ADV_NESTS[0]');
  /* 位表(adventure-territory-core 登记副本)× 建场写法(k-core K9_LAYOUT_480 单源)逐件核对:
     每件「丘心 + 偏移」在地表上一层(耕地在地面)恰是其方块; 灯柱东邻横躺圆石一并核 */
  const pieces = w.run('advTerrPieces(0)');
  const KIND_ID = {lamp: ID.cobble, fence: ID.fence, fire: ID.campfireOut, farmland: ID.farmland, sign: ID.cobble};
  const world = pieces.map((p) => [K09C.x + p.dx, K09C.z + p.dz, p.kind])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1));
  assert.deepStrictEqual(world, [
    [282, 214, 'sign'], [297, 209, 'lamp'], [299, 206, 'fence'], [301, 211, 'fence'], [303, 192, 'sign'],
    [305, 212, 'fence'], [306, 209, 'fire'], [306, 212, 'farmland'], [306, 213, 'farmland'],
    [307, 212, 'farmland'], [307, 213, 'farmland'],
  ], 'K-09 480 院布局 11 件位 = 裁定方案 C 西南朝向格级坐标(回执落 D3 稿 §5.2)');
  for (const p of pieces) {
    const x = K09C.x + p.dx; const z = K09C.z + p.dz;
    const y = p.kind === 'farmland' ? w.top(x, z) : w.top(x, z) + 1;
    assert.strictEqual(w.at(x, y, z), KIND_ID[p.kind], '件 ' + p.kind + ' (' + x + ',' + z + ') 地表' +
        (p.kind === 'farmland' ? '面' : '+1') + ' y' + y + ' 落地(随地表写)');
  }
  /* 件顶: 后坡口路标石苔石顶 (303,192) · ★ 路边路标石石英顶 (282,214) · ★ 灯柱东邻横躺 (298,209) */
  assert.strictEqual(w.at(303, w.top(303, 192) + 2, 192), ID.mossy, '后坡口路标石苔石顶 (303,192)(朝北看 K-10 旗标)');
  assert.strictEqual(w.at(282, w.top(282, 214) + 2, 214), 17, '★ 路边路标石石英顶 (282,214)(环 9 路床 x=279~280 东 2 格)');
  assert.strictEqual(w.at(298, w.top(298, 209) + 1, 209), ID.cobble, '★ 翻倒灯柱东邻横躺 (298,209)');
  /* 读序机位 (279,222) 朝丘: ★ 灯柱比丘近(沿视轴 22.3 vs 丘心 29.8)——纯几何钉(方位 u = 丘→机位) */
  const dx = 279 - K09C.x; const dz = 222 - K09C.z;
  const len = Math.hypot(dx, dz); const ux = dx / len; const uz = dz / len;
  const along = (x, z) => (x - K09C.x) * ux + (z - K09C.z) * uz;
  assert.ok(along(297, 209) > 6 && along(297, 209) < len - 6, '★ 灯柱在丘与机位之间(比丘近 ≥6 格, 比机位远 ≥6 格)');
  assert.ok(along(303, 192) < 0, '后坡口路标石在丘背侧(沿视轴 ' + along(303, 192).toFixed(1) + ' < 0, 朝北看 K-10 旗标, 不在西南读序面上)');
  /* 苔石斑: 盐 9141 经地盘标记核心覆盖率门(advTerrHit 普通巢三环), r4~8 内苔石 > 0 且外带疏于内带 */
  let mossIn = 0; let mossOut = 0; let cellsIn = 0; let cellsOut = 0;
  for (let x = K09C.x - 8; x <= K09C.x + 8; x++) {
    for (let z = K09C.z - 8; z <= K09C.z + 8; z++) {
      const d = Math.hypot(x - K09C.x, z - K09C.z);
      if (d < 4 || d > 8) continue;
      if (d < 6) cellsIn++; else cellsOut++;
      if (w.at(x, w.top(x, z), z) !== ID.mossy) continue;
      const area = d < 6 ? 1 : 2;
      const density = w.run('advTerrHit(' + x + ',' + z + ', ADV_NESTS[0], 9141, 0)');
      assert.strictEqual(density, true, '苔石格 (' + x + ',' + z + ') 命中覆盖率门(盐 9141, 零 Math.random)');
      if (area === 1) mossIn++; else mossOut++;
    }
  }
  assert.ok(mossIn > 0 && mossOut > 0, '苔石斑 r4~8 内外两带都有(内 ' + mossIn + ' / 外 ' + mossOut + ')');
  assert.ok(mossIn / cellsIn >= mossOut / cellsOut, '内带面密度 ≥ 外带(由密到疏; 内带 ' + mossIn + '/' + cellsIn +
      ' 格 · 外带 ' + mossOut + '/' + cellsOut + ' 格)');
  /* 〔D3-impl-2 裁定①〕T15 路床永远无树(D1 §2.2 规则 1 漏项补接线; 替换原「环 9 路床零改写」弱代理):
     480² 全部 T15 路床格(paths-core advPathsRoadCells, 与建场写者 advPathsRoads 落床格同集, 生产档不含
     断点)上——(a) 新区散布来源零树干零树冠叶(advPlantNewlandTrees 禁区链: 干不落床 + 冠足印 5×5 缺角
     内不含床格; 票前新区树立床 (166,255) 与悬床 (262,174)(266,183) 一并清零);
     (b) 受保护树残留逐棵恰数——核区清单橡(advTreeSpots, 37 橡逐棵不动钉所系)/ D1 簇树(t16 GROVES)/
     T5 松林盘 (282,188) r15 不吃本判据, 全是票前既有(T15 铺路时即在): 37 橡 6 棵 + G-K1 3 棵 + G-S1 1 棵 +
     T5 松 1 棵 = 11 棵, 其中清单橡 (212,195) 干立环 7 床格, 余 10 棵冠叶悬床; 已申报 design-lead 待裁定。
     树判据 = 列内 ≥2 连续原木且列内有树叶(风车塔柱 4 根/单格件料不计); 草丛/花照常不在此钉。 */
  const roadKeys = w.run('[...advPathsRoadCells()]');
  assert.strictEqual(roadKeys.length, 1355, 'T15 路床格集规模(建场写者同集)');
  const TRUNK = new Set([ID.log, ID.birchLog]);
  const LEAF = new Set([ID.leaf, ID.birchLeaf, ID.pineLeaf]);
  const treeAt = (x, z) => {
    let run = 0; let best = 0; let leaf = false;
    for (let y = 18; y < w.H; y++) {
      const v = w.at(x, y, z);
      if (TRUNK.has(v)) {
        run++;
        if (run > best) best = run;
      } else run = 0;
      if (LEAF.has(v)) leaf = true;
    }
    return best >= 2 && leaf;
  };
  const spots = new Set(w.run('advTreeSpots().map((s) => s.x + "," + s.z)'));
  const t16t = require('./helpers/t16-spec-tables.js');
  const oW = w.run('ADV_O');
  const protectedAt = (x, z) => spots.has(x + ',' + z) ||
      t16t.GROVES.some((g) => Math.hypot(x - (g.cx + oW.x), z - (g.cz + oW.z)) <= g.r) ||
      Math.hypot(x - 282, z - 188) <= 15;
  const newland = []; const residue = new Set(); let trunkOnRoad = 0;
  for (const k of roadKeys) {
    const [x, z] = k.split(',').map(Number);
    let leafy = treeAt(x, z);
    for (let y = 18; y < w.H && !leafy; y++) if (LEAF.has(w.at(x, y, z))) leafy = true;
    if (!leafy) continue;
    if (treeAt(x, z)) trunkOnRoad++;
    /* 回溯源树: 该格 2 格内(冠半径)的全部树; 任一非受保护即新区违例, 无源树亦违例 */
    const srcs = [];
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) if (treeAt(x + dx, z + dz)) srcs.push([x + dx, z + dz]);
    }
    if (srcs.length && srcs.every((s) => protectedAt(s[0], s[1]))) {
      for (const s of srcs) residue.add(s.join(','));
    } else newland.push(k + (srcs.length ? '<-' + srcs.map((s) => s.join(',')).join('|') : '<-?'));
  }
  assert.strictEqual(newland.length, 0,
      'T15 路床格上新区来源零树干零树冠叶(实 ' + newland.length + '): ' + newland.slice(0, 8).join(' '));
  assert.deepStrictEqual([...residue].sort(), ['174,191', '175,188', '177,188', '195,239', '212,195', '222,254',
    '237,251', '257,284', '261,309', '273,194', '275,232'],
  '受保护树悬床残留逐棵恰数 11 棵(37 橡 6 · G-K1 3 · G-S1 1 · T5 松 1; 票前既有, 待 design-lead 裁定)');
  assert.strictEqual(trunkOnRoad, 1, '床格上立干的只剩清单橡 (212,195) 一棵(环 7 直段, 票前既有)');
  /* 开发档零效应: 160² K-09 旧址原布局, 增量零, 无 480 件 */
  const dev = k09World(160);
  assert.deepStrictEqual(dev.run('advNestReloc(0)'), [0, 0], '160 档增量恒 [0,0]');
  assert.deepStrictEqual([dev.run('ADV_NESTS[0].x'), dev.run('ADV_NESTS[0].z')], [44, 60], '160 档 K-09 旧址 (44,60)');
  assert.strictEqual(dev.at(47, 25, 60), ID.campfireOut, '160 档旧址院外冷篝火 (47,25,60) 原样');
  assert.strictEqual(dev.at(41, 25, 65), ID.fence, '160 档旧址翻倒栅栏 (41,25,65) 原样');
  assert.strictEqual(dev.at(38, 25, 56), 0, '160 档无 ★ 翻倒灯柱(旧址锚系 (38,25,56) 空气)');
  assert.strictEqual(dev.at(26, 25, 66), 0, '160 档无 ★ 路边路标石(旧址锚系 (26,25,66) 空气)');
});
