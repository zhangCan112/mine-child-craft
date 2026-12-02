'use strict';
/* demo ① 布局纯核心单测 (js/demo-ratio-layout-core.js) — node --test (零依赖)
   运行: node --test test/demo-ratio-layout-core.test.js
   票 T-W2a W2a-03(arch-tw2a-demo-ratio.md §4.5 / §7.2 / §12.1「布局」行)。
   契约(本测试即规格): DemoRatioLayout.build(tier, emit) — tier ∈ 'now'|'fine'|'small';
   emit(x, y, z, id, part[, meta]) 每格一次; part ∈ {solid, canopy, cross, pane, fine, exhibit}
   (方案 §7.2); tier='now'|'fine' 时 emit 全部是 home 整数坐标(引擎格), 'fine' 额外产出
   细件槽(part='fine', 引擎格留空气)与窗玻璃(part='pane', 引擎玻璃板块); tier='small' 时
   实心/树冠按 2×2×2 细格展开 — emit 用档三世界坐标(toWorld 收平移后的整数细格),
   十字片与玻璃板仍按宿主 home 格发射(私有网格, 不进引擎格); meta 可选: 楼梯
   {kind:'stairs', facing}, 栅栏 {kind:'fence', links:{n,e,s,w}}, 半砖 {kind:'slab'|'slabTop'}。
   布局唯一来源 = DEMO_RATIO_LAYOUT.cells 快照(U9 §4.2 探针誊抄, 登记表测试守门);
   清件 18 件(U9 §4.2 C-4)、树随新高度场重新扎根(C-5: A +1 / B +3 / C 不变)、
   样例专属件四件(草坡/坡道/对照台/延展带, §4.2 B)照表派生。
   真值探针: .scratch/tw2a-w03-probe.js(2026-11-25, sized-world 实跑 home 裁片) —
   本文件的锚点字面量全部来自它, 不是 U9 行文转述。
   红相: 文件缺席 = MODULE_NOT_FOUND(装具炸); 转绿后逐条变异自证。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadLayout() {
  const ctx = vm.createContext({console});
  /* 装载序 = 浏览器序(§9.1: 清单 → 核心 → 布局核心) — 布局核心的世界坐标
     一律经 DemoRatioCore.toWorld(§4.3 平移六条件第 3 条), 装具必须把 core
     一并装进来, 不给「第二份式子」留口 */
  for (const f of ['config.js', 'demo-ratio-registry.js', 'demo-ratio-core.js',
    'demo-ratio-layout-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__v = {
      consts: JSON.parse(JSON.stringify(DEMO_RATIO_CONST)),
      layout: JSON.parse(JSON.stringify(DEMO_RATIO_LAYOUT)),
      build: DemoRatioLayout.build,
      roundLayerFn: (typeof DemoRatioLayout.roundLayer === 'function') ? DemoRatioLayout.roundLayer : null,
    };
  `, ctx);
  return ctx.__v;
}

/* 发射记录器: parts 收 emit 全量; home/world 两张键图按坐标域分流 */
function record(build, tier) {
  const recs = [];
  build(tier, (x, y, z, id, part, meta) => recs.push({x, y, z, id, part, meta: meta || null}));
  return recs;
}
const key = (r) => r.x + ',' + r.y + ',' + r.z;
function byKey(recs) {
  const m = new Map();
  for (const r of recs) m.set(key(r), r);
  return m;
}
const VOCAB = ['solid', 'canopy', 'cross', 'pane', 'fine', 'exhibit'];
/* 方块 id(探针真值; 名字见 js/config.js BLOCKS) */
const B = {GRASS: 1, DIRT: 2, LOG: 5, PLANK: 6, LEAF: 7, COBBLE: 4, WHEAT: 45,
  BUSH: 40, DANDELION: 61, DAISY: 62, PUMPKIN: 76, PANE: 68};

/* ---------- 三档派生与 part 词表 ---------- */

test('W2a-03 一个发射器派生三档: part 词表, 数量面(51/54/0), pane 计数', () => {
  const v = loadLayout();
  const t1 = record(v.build, 'now');
  const t2 = record(v.build, 'fine');
  const t3 = record(v.build, 'small');
  assert.ok(t1.length > 10000 && t2.length > 10000 && t3.length > 10000, '三档发射量级合理');
  for (const [name, recs] of [['now', t1], ['fine', t2], ['small', t3]]) {
    const bad = recs.filter((r) => !VOCAB.includes(r.part)).map((r) => r.part);
    assert.strictEqual([...new Set(bad)].length, 0, name + ' 发射的 part 全在词表内');
  }
  const cnt = (recs, part) => recs.filter((r) => r.part === part).length;
  assert.strictEqual(cnt(t1, 'cross'), 51, '档一十字片 = 51(快照 69 − 清件 18)');
  assert.strictEqual(cnt(t2, 'cross'), 51, '档二十字片同源 = 51');
  assert.strictEqual(cnt(t3, 'cross'), 51, '档三十字片同源 = 51');
  assert.strictEqual(cnt(t1, 'fine'), 0, '档一零细件');
  assert.strictEqual(cnt(t2, 'fine'), 60, '档二细件槽 = 60(檐板32 + 窗台1 + 楼梯6 + 栅栏15 + 形一3 + 形三3)');
  assert.strictEqual(cnt(t3, 'fine'), 0, '档三不产出 fine(U9 §6.2 第4条: 不含细格内的细件)');
  assert.strictEqual(cnt(t1, 'pane'), 0, '档一无窗(U9 表 REF)');
  assert.strictEqual(cnt(t2, 'pane'), 1, '档二窗玻璃恰一块');
  assert.strictEqual(cnt(t3, 'pane'), 1, '档三窗玻璃恰一块(私有网格)');
});

test('W2a-03 发射坐标域: now/fine 落 home 域, small 实心落档三世界域且 y′ ∈ [0,48)', () => {
  const v = loadLayout();
  const inBox = (r, x0, x1, z0, z1) => r.x >= x0 && r.x < x1 && r.z >= z0 && r.z < z1;
  for (const tier of ['now', 'fine']) {
    const recs = record(v.build, tier);
    for (const r of recs) {
      assert.ok(inBox(r, 16, 112, 32, 128), tier + ' 发射 (' + r.x + ',' + r.z + ') 在样例世界 home 域 [16,112)×[32,128)');
      assert.ok(r.y >= 12 && r.y < 36, tier + ' 发射 y=' + r.y + ' 落 [12,36)(trap #14 上下界)');
    }
  }
  const t3 = record(v.build, 'small');
  for (const r of t3) {
    if (r.part === 'solid' || r.part === 'canopy' || r.part === 'exhibit') {
      assert.ok(r.x >= 0 && r.x < v.consts.planeSize && r.z >= 0 && r.z < v.consts.planeSize,
          'small 实心发射 x′/z′ 在平面 [0,240)');
      assert.ok(r.y >= 0 && r.y < 48, 'small 实心发射 y′=' + r.y + ' 在 [0,48)(档三上下界)');
      assert.ok(Number.isInteger(r.x) && Number.isInteger(r.y) && Number.isInteger(r.z),
          'small 实心发射是整数细格坐标');
    } else {
      assert.ok(r.x >= 16 && r.x < 112 && r.z >= 32 && r.z < 128,
          'small 的 ' + r.part + ' 按宿主 home 格发射(私有网格)');
    }
  }
});

/* ---------- 档一布局 = 快照 − 清件18 + 样例专属件 ---------- */

test('W2a-03 档一: 实景件在册(小屋/围栏/农田/水路/石带/踏石), 清件 18 生效', () => {
  const v = loadLayout();
  const m = byKey(record(v.build, 'now'));
  const g = (x, y, z) => m.get(x + ',' + y + ',' + z);
  /* 小屋(U9 §4.2 A; 探针真值): 墙/角柱/顶/地, 门洞空气 */
  assert.strictEqual(g(60, 25, 78).id, B.PLANK, '北墙 = 木板');
  assert.strictEqual(g(58, 25, 78).id, B.LOG, '西北角柱 = 木头');
  assert.strictEqual(g(58, 28, 81).id, B.PLANK, '屋顶 y28 = 木板');
  assert.strictEqual(g(60, 24, 81).id, B.PLANK, '屋内地板 y24 = 木板');
  assert.strictEqual(g(61, 25, 78), undefined, '门洞下格空气');
  assert.strictEqual(g(61, 26, 78), undefined, '门洞上格空气');
  /* 围栏东栏(tier1 现状: 2 高木板墙 + 两端 2 高木头柱, 探针真值) */
  assert.strictEqual(g(54, 25, 75).id, B.PLANK, '栏面板材 y25');
  assert.strictEqual(g(54, 26, 82).id, B.PLANK, '栏面板材 y26(2 高)');
  assert.strictEqual(g(54, 25, 74).id, B.LOG, '北端柱木头');
  assert.strictEqual(g(54, 26, 90).id, B.LOG, '南端柱木头 2 高');
  /* 农田与水路(探针: 耕地 y24, 麦 y25, 水 y24) */
  assert.strictEqual(g(59, 24, 86).id, 41, '耕地 y24');
  assert.strictEqual(g(59, 25, 86).part, 'cross', '熟麦是十字片件');
  assert.strictEqual(g(59, 25, 86).id, B.WHEAT, '熟麦 id 45');
  assert.strictEqual(g(58, 24, 87).id, 24, '水路 y24(农田水路三格)');
  /* 石带与踏石(探针: 石带在 y24, 踏石 y25) */
  assert.strictEqual(g(78, 24, 80).id, B.COBBLE, '广场西缘石带 y24 圆石');
  assert.strictEqual(g(55, 25, 82).id, B.COBBLE, '畜栏东侧踏石 圆石');
  /* 清件 18(U9 §4.2 C-4): 草坡带 z64..71 全部十字片清空 + (61,74) + (74,85) */
  const bandCross = record(v.build, 'now').filter((r) => r.part === 'cross' && r.z >= 64 && r.z < 72);
  assert.strictEqual(bandCross.length, 0, '草坡带(z64..71)十字片清空(16 件)');
  assert.strictEqual(g(61, 25, 74), undefined, '小径延伸段内草丛 (61,74) 清掉');
  /* (74,85) 蒲公英的清件由上面形二第三件展品断言覆盖(植物被展品替代) */
  /* 南瓜 3 只保留(实心, 非十字片) */
  const pumpkins = record(v.build, 'now').filter((r) => r.id === B.PUMPKIN);
  assert.strictEqual(pumpkins.length, 3, '南瓜 3 只在册');
});

test('W2a-03 档一: 树随新高度场重新扎根(A +1 / B +3 / C 不变), 树形与 home 逐格同形', () => {
  const v = loadLayout();
  const m = byKey(record(v.build, 'now'));
  const g = (x, y, z) => m.get(x + ',' + y + ',' + z);
  /* 树 A (65,70): 干高 4(探针), 原干底 25 → +1 台地 → 干底 26(U9 §4.2 C-5) */
  assert.strictEqual(g(65, 26, 70).id, B.LOG, '树A 干底 y26');
  assert.strictEqual(g(65, 29, 70).id, B.LOG, '树A 干顶 y29(干高4, top=30)');
  assert.strictEqual(g(64, 29, 68).id, B.LEAF, '树A 冠层 5×5 在 y29(ly=top+dy−1, dy=0)');
  assert.strictEqual(g(63, 29, 68), undefined, '树A 冠层削角: (±2,±2) 缺(与 home 树同形)');
  assert.strictEqual(g(65, 30, 70).id, B.LEAF, '树A 顶帽 y30(=top)');
  assert.strictEqual(g(64, 30, 69).id, B.LEAF, '树A 3×3 顶层 y30(ly=top, dy=1; scene-kit.js:75)');
  assert.strictEqual(g(63, 31, 68), undefined, '树A y31 无冠层(层数与 home 同构)');
  /* 树 B (51,65): +3 台地 → 干底 28; 树 C (77,91): 平地干底 25(不变) */
  assert.strictEqual(g(51, 28, 65).id, B.LOG, '树B 干底 y28');
  assert.strictEqual(g(51, 31, 65).id, B.LOG, '树B 干顶 y31(干高4)');
  assert.strictEqual(g(77, 25, 91).id, B.LOG, '树C 干底 y25(平地不变)');
  assert.strictEqual(g(77, 29, 91).id, B.LOG, '树C 干顶 y29(干高5, 探针)');
});

test('W2a-03 档一: 样例专属件四件(草坡高度表/坡道/对照台/延展带)照 U9 §4.2 B', () => {
  const v = loadLayout();
  const recs = record(v.build, 'now');
  const m = byKey(recs);
  const g = (x, y, z) => m.get(x + ',' + y + ',' + z);
  const topAt = (x, z) => {
    let top = null;
    for (const r of recs) if (r.x === x && r.z === z && (top === null || r.y > top.y)) top = r;
    return top;
  };
  /* 草坡高度表逐行(U9 §4.2 B-1): z=71→0; z=70,69→+1; z=68,67→+2; z=66,65,64→+3 */
  assert.strictEqual(topAt(60, 71).y, 24, 'z=71 相对高度 0(草地顶 y24)');
  assert.strictEqual(topAt(60, 70).y, 25, 'z=70 → +1');
  assert.strictEqual(topAt(60, 69).y, 25, 'z=69 → +1');
  assert.strictEqual(topAt(60, 68).y, 26, 'z=68 → +2');
  assert.strictEqual(topAt(60, 67).y, 26, 'z=67 → +2');
  assert.strictEqual(topAt(60, 66).y, 27, 'z=66 → +3');
  assert.strictEqual(topAt(60, 65).y, 27, 'z=65 → +3');
  assert.strictEqual(topAt(60, 64).y, 27, 'z=64 → +3');
  assert.strictEqual(topAt(60, 70).id, B.GRASS, '草坡草地顶');
  assert.strictEqual(topAt(60, 72).y, 24, '坡脚以南平地(y24)');
  /* 坡道圆石小径(B-2): x61..62, z64..75, 表面圆石; 档一楼梯位 = 整块圆石 */
  for (const x of [61, 62]) {
    for (let z = 64; z <= 75; z++) {
      const t = topAt(x, z);
      assert.strictEqual(t.id, B.COBBLE, '坡道 (' + x + ',' + z + ') 顶面圆石');
    }
  }
  /* 同形对照台(B-3): 台面 z=85 x66..77 圆石与地面同高(y24); 九件展品(木板)
     立在台面上(y25, 形二到 y26) — 展品列的 topAt 在 y25+, 故台面用直查 y24 */
  for (let x = 66; x <= 77; x++) {
    assert.strictEqual(g(x, 24, 85).id, B.COBBLE, '台面格 x' + x + ' 与地面同高(y24 圆石)');
  }
  assert.strictEqual(g(66, 25, 85).part, 'exhibit', '形一档一 = 整块木板展品');
  assert.strictEqual(g(66, 25, 85).id, B.PLANK, '形一档一 木板');
  assert.strictEqual(g(69, 25, 85).part, 'exhibit', '形二档一 2×2×2 木板柱');
  assert.strictEqual(g(69, 26, 85).id, B.PLANK, '形二档一 2 格高');
  assert.strictEqual(g(71, 25, 85).part, 'exhibit', '形二第二件 x71-72');
  assert.strictEqual(g(73, 26, 85).id, B.PLANK, '形二第三件 x73-74');
  assert.strictEqual(g(75, 25, 85).part, 'exhibit', '形三档一 1 格粗柱');
  assert.strictEqual(g(77, 25, 85).part, 'exhibit', '形三第三件 x77');
  assert.strictEqual(g(78, 25, 85), undefined, '对照台恰十二格(x66..77)');
  /* 清件 (74,85) 蒲公英: 被 形二第三件 占位替代 — 植物不在、展品在 */
  assert.ok(g(74, 25, 85) && g(74, 25, 85).part === 'exhibit',
      '清件蒲公英 (74,85) 已被形二第三件展品替代(植物不在=清件生效; 实得 ' +
      (g(74, 25, 85) ? g(74, 25, 85).part : '空格') + ')');
  /* 素地形延展带(B-4): 北带 +3 台地, 其余平地 */
  assert.strictEqual(topAt(30, 50).y, 27, '北带 +3 台地(与坡顶同高)');
  assert.strictEqual(topAt(30, 50).id, B.GRASS, '北带台地草地顶');
  assert.strictEqual(topAt(30, 90).y, 24, '南带平地');
  assert.strictEqual(topAt(85, 70).y, 24, '东带平地');
  assert.strictEqual(topAt(30, 70).y, 24, '西带平地');
});

/* ---------- 档二 − 档一 = 显式差异清单(U9 §5.6 + §4.2 D) ---------- */

test('W2a-03 档二: 引擎格差异恰为显式清单(窗/端柱/栅栏上半/形一形三), 清单外逐格相同', () => {
  const v = loadLayout();
  /* 引擎格视图: 剔除 part='fine' 的细件槽记录(它们不是世界格; 槽集在下一测试
     恰等断言) — 否则檐板 32/窗台 1/栅栏 15 等槽会混进「引擎格差异」 */
  const engine = (recs) => byKey(recs.filter((r) => r.part !== 'fine'));
  const m1 = engine(record(v.build, 'now'));
  const m2 = engine(record(v.build, 'fine'));
  const m2all = byKey(record(v.build, 'fine')); /* 全量图(含 fine 槽): 查「该键唯一记录是细件槽」 */
  const diffs = [];
  for (const [k, r1] of m1) {
    const r2 = m2.get(k);
    if (!r2 || r2.id !== r1.id) diffs.push(k);
  }
  for (const [k] of m2) if (!m1.has(k)) diffs.push(k);
  /* 期望差异键恰集: 窗 1 + 栏 y26 17 + 形一 3 + 形三 3 + 栅栏段 y25 15 +
     楼梯位 6 = 45。凡档一有引擎块、档二被槽化成引擎空气的格都是 t1-only 差异
     (檐板/窗台档一原本是空气 → 槽化不产生引擎差异; 形一/形三/栅栏/楼梯档一
     有块 → 进差异。楼梯槽坐标已由下一测试钉死, 此处只借其键, 不硬编码 y) */
  const want = new Set(['64,26,81']);
  for (let z = 74; z <= 90; z++) want.add('54,26,' + z);
  for (let x = 66; x <= 68; x++) want.add(x + ',25,85');
  for (let x = 75; x <= 77; x++) want.add(x + ',25,85');
  for (let z = 75; z <= 89; z++) want.add('54,25,' + z);
  const fineAll = record(v.build, 'fine').filter((r) => r.part === 'fine');
  for (const s of fineAll.filter((r) => r.meta && r.meta.kind === 'stairs')) {
    want.add(key(s));
  }
  assert.deepStrictEqual(diffs.sort(), [...want].sort(),
      '档二引擎格差异恰为清单(清单外逐格相同, CV-1): 实差 ' + diffs.length + ' 处');
  assert.strictEqual(m2.get('64,26,81').id, B.PANE, '窗: 东墙挖空嵌现状玻璃板(引擎板块)');
  assert.strictEqual(m2.get('64,26,81').part, 'pane', '窗玻璃 part=pane');
  assert.strictEqual(m2.get('54,26,74'), undefined, '北端柱改 1 格高(y26 移除)');
  assert.strictEqual(m2.get('54,25,74').id, B.LOG, '北端柱 y25 木头保留');
  assert.strictEqual(m2.get('54,26,85'), undefined, '栅栏段 y26 移除(视觉高 1 格)');
  assert.strictEqual(m2.get('54,25,85'), undefined, '栅栏段 y25 引擎留空气');
  assert.strictEqual(m2all.has('54,25,85') && m2all.get('54,25,85').part, 'fine',
      '栅栏段 y25 = 细件槽(全量图唯一记录)');
  assert.strictEqual(m2.get('66,25,85'), undefined, '形一档二引擎留空气');
  assert.strictEqual(m2all.has('66,25,85') && m2all.get('66,25,85').part, 'fine',
      '形一档二 = 下半砖槽');
  assert.strictEqual(m2.get('75,25,85'), undefined, '形三档二引擎留空气');
  assert.strictEqual(m2all.has('75,25,85') && m2all.get('75,25,85').part, 'fine',
      '形三档二 = 栅栏柱槽');
  assert.strictEqual(m2.get('69,26,85').id, B.PLANK, '形二档二 = 不削(与档一同)');
});

test('W2a-03 档二细件槽: 檐板 32 格环形位精确; 窗台 1; 楼梯 6 枚高台阶朝北; 栅栏 15 连接态', () => {
  const v = loadLayout();
  const t2 = record(v.build, 'fine');
  const fine = t2.filter((r) => r.part === 'fine');
  /* 檐板(表 REF 1): y=28 沿屋顶外圈 32 格 = 盒 [57..65]×[77..85] 的外圈 */
  const eaves = fine.filter((r) => r.y === 28);
  const wantEaves = new Set();
  for (let x = 57; x <= 65; x++) {
    wantEaves.add(x + ',28,77');
    wantEaves.add(x + ',28,85');
  }
  for (let z = 78; z <= 84; z++) {
    wantEaves.add('57,28,' + z);
    wantEaves.add('65,28,' + z);
  }
  assert.deepStrictEqual(eaves.map(key).sort(), [...wantEaves].sort(),
      '檐板恰 32 格: [57..65]×[77..85] 外圈(出挑 1 格)');
  for (const r of eaves) {
    assert.strictEqual(r.id, B.PLANK, '檐板母方块 = 木板');
    assert.strictEqual(r.meta.kind, 'slab', '檐板 = 下半砖');
  }
  /* 窗台(表 REF 2): 窗洞正下方外侧格 (65,25,81) 上半砖(y 限定 — 不与檐板 (65,28,81) 相混) */
  const sill = fine.filter((r) => r.x === 65 && r.z === 81 && r.y === 25);
  assert.strictEqual(sill.length, 1, '窗台恰 1 格');
  assert.strictEqual(sill[0].y, 25, '窗台 y25');
  assert.strictEqual(sill[0].meta.kind, 'slabTop', '窗台 = 上半砖');
  /* 楼梯(表 REF 3): 6 枚 = 档一坡道表面整块圆石的槽位, 高台阶朝北 */
  const stairs = fine.filter((r) => r.meta && r.meta.kind === 'stairs');
  assert.strictEqual(stairs.length, 6, '楼梯恰 6 枚');
  const m1 = byKey(record(v.build, 'now'));
  for (const s of stairs) {
    assert.ok(s.x === 61 || s.x === 62, '楼梯在坡道两列 x61..62');
    assert.ok([66, 68, 70].includes(s.z), '楼梯位 z=66/68/70');
    const t1 = m1.get(key(s));
    assert.ok(t1 && t1.id === B.COBBLE, '楼梯槽 = 档一整块圆石的同一格(表 REF: 整块→两级)');
    assert.strictEqual(s.meta.facing, 'north', '高台阶朝北(上坡方向)');
  }
  /* 栅栏(表 REF 4): 15 格 z75..89, 直线段两道横档连接, 端头单侧连 */
  const fence = fine.filter((r) => r.meta && r.meta.kind === 'fence');
  assert.strictEqual(fence.length, 15, '栅栏恰 15 格');
  for (const f of fence) {
    assert.strictEqual(f.x, 54, '栅栏 x=54');
    assert.strictEqual(f.y, 25, '栅栏视觉高 1 格(y25)');
    assert.strictEqual(f.meta.links.e, false, '东西向零连接(直线段南北向)');
    assert.strictEqual(f.meta.links.w, false, '东西向零连接');
    const nConn = (f.meta.links.n ? 1 : 0) + (f.meta.links.s ? 1 : 0);
    if (f.z === 75 || f.z === 89) assert.strictEqual(nConn, 1, '端头单侧连(z=' + f.z + ')');
    else assert.strictEqual(nConn, 2, '直线段双侧连(z=' + f.z + ')');
  }
});

/* ---------- 档三: 保形上采样 / 圆化 / 亚格件 / 降采样 ≈ 档一 ---------- */

test('W2a-03 档三: 整块保形上采样(1 格 → 2×2×2 同材质), 窗洞整格挖空', () => {
  const v = loadLayout();
  const t1 = byKey(record(v.build, 'now'));
  const t3 = byKey(record(v.build, 'small'));
  const toW = (x, y, z, i, j, k) => (2 * x - 16 + i) + ',' + (2 * y - 24 + j) + ',' + (2 * z - 48 + k);
  const anchors = ['60,25,78', '58,25,78', '58,28,81', '60,24,81', '65,26,70', '54,25,80',
    '60,24,71', '66,24,85'];
  /* 注意: 十字片(花草/熟麦)不进保形上采样锚 — 它们是亚格件, 档三引擎留空气
     (§4.6: solid:false → 三档都不碰撞, 2×2×2 细格留空气; 渲染走私有 crosses) */
  for (const k of anchors) {
    const r1 = t1.get(k);
    assert.ok(r1, '档一锚 ' + k + ' 在册');
    const [x, y, z] = k.split(',').map(Number);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        for (let kk = 0; kk < 2; kk++) {
          const r3 = t3.get(toW(x, y, z, i, j, kk));
          assert.ok(r3, '保形上采样: ' + k + ' 细格 (i,j,k)=(' + i + ',' + j + ',' + kk + ') 在册');
          assert.strictEqual(r3.id, r1.id, '保形上采样同材质');
          assert.strictEqual(r3.part, 'solid', '整块 → 细格全方块 part=solid');
        }
      }
    }
  }
  /* 窗洞(U9 §6.2 第3条): (64,26,81) 的 2×2×2 细格全挖空, 玻璃板走私有 */
  const [wx, wy, wz] = [64, 26, 81];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      for (let kk = 0; kk < 2; kk++) {
        assert.strictEqual(t3.get(toW(wx, wy, wz, i, j, kk)), undefined,
            '窗洞细格全空气(引擎格里无方块)');
      }
    }
  }
  assert.strictEqual(t3.get('64,26,81').part, 'pane', '窗玻璃板按宿主格发射(私有网格)');
  /* 亚格件空气规则(§4.6): 档三在全部 51 个十字片宿主格不产出任何引擎格
     (solid/canopy/exhibit) — 花草渲染走私有 crosses, 细格留空气, 不取整到细格 */
  const t1cross = record(v.build, 'now').filter((r) => r.part === 'cross');
  assert.strictEqual(t1cross.length, 51, '前置: 档一十字片 51');
  const airViolations = [];
  for (const cr of t1cross) {
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        for (let kk = 0; kk < 2; kk++) {
          const wk = toW(cr.x, cr.y, cr.z, i, j, kk);
          if (t3.has(wk)) airViolations.push(wk);
        }
      }
    }
  }
  assert.strictEqual(airViolations.slice(0, 8).length, 0,
      '档三十字片宿主格引擎留空气(违例 ' + airViolations.length + ' 处: ' +
      airViolations.slice(0, 5).join(',') + ')');
});

test('W2a-03 档三: 树冠圆化(凸角削凹角补, 包围盒不变, 层数不变), 树干 1 米粗', () => {
  const v = loadLayout();
  const t1 = record(v.build, 'now').filter((r) => r.part === 'canopy');
  const t3 = record(v.build, 'small').filter((r) => r.part === 'canopy');
  /* 树A 家域: home x63..67, z68..72 → 世界 x′110..119, z′88..97(z′=2z−48,
     与本测试 toWKey 同式 — 旧稿 112..121 是把 y 偏移误抄进 z, 已订正) */
  const inTreeA = (r, scale) => scale === 1 ?
    (r.x >= 63 && r.x <= 67 && r.z >= 68 && r.z <= 72) :
    (r.x >= 110 && r.x <= 119 && r.z >= 88 && r.z <= 97);
  const a1 = t1.filter((r) => inTreeA(r, 1));
  const a3 = t3.filter((r) => inTreeA(r, 2));
  assert.ok(a1.length >= 20, '树A 档一冠格在册(' + a1.length + ')');
  /* naive 2× 展开(无圆化)对照集: 世界细格键 */
  const naive = new Set();
  for (const r of a1) {
    const wx = 2 * r.x - 16;
    const wy = 2 * r.y - 24;
    const wz = 2 * r.z - 48;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        for (let kk = 0; kk < 2; kk++) {
          naive.add((wx + i) + ',' + (wy + j) + ',' + (wz + kk));
        }
      }
    }
  }
  const a3keys = new Set(a3.map(key));
  const removed = [...naive].filter((k) => !a3keys.has(k));
  const added = [...a3keys].filter((k) => !naive.has(k));
  assert.ok(removed.length > 0, '圆化发生: 有细格被削(凸角, ' + removed.length + ' 格)');
  assert.ok(added.length > 0, '圆化发生: 有细格被补(凹角, ' + added.length + ' 格)');
  /* 包围盒不变(§6.2 第3条): 展开后的包围盒 = naive 包围盒 */
  const bbox = (keys) => {
    const xs = keys.map((k) => Number(k.split(',')[0]));
    const ys = keys.map((k) => Number(k.split(',')[1]));
    const zs = keys.map((k) => Number(k.split(',')[2]));
    return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys),
      Math.min(...zs), Math.max(...zs)];
  };
  assert.deepStrictEqual(bbox([...a3keys]), bbox([...naive]), '树A 冠包围盒不变');
  /* 层数不变: 家域内非空 y′ 层数 = naive 的层数 */
  const layers = (keys) => new Set(keys.map((k) => Number(k.split(',')[1]))).size;
  assert.strictEqual(layers([...a3keys]), layers([...naive]), '树A 冠层数不变');
  /* 树干 1 米粗(2×2 细格): 干心格 (65,26,70) → 4 细格(顶部两层让位树冠) */
  const t3all = byKey(record(v.build, 'small'));
  const trunkCells = ['65,26,70', '65,27,70'].flatMap((k) => {
    const [x, y, z] = k.split(',').map(Number);
    const out = [];
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        for (let kk = 0; kk < 2; kk++) {
          out.push(toWKey(x, y, z, i, j, kk));
        }
      }
    }
    return out;
  });
  function toWKey(x, y, z, i, j, kk) {
    return (2 * x - 16 + i) + ',' + (2 * y - 24 + j) + ',' + (2 * z - 48 + kk);
  }
  for (const k of trunkCells) {
    const r = t3all.get(k);
    assert.ok(r && r.id === B.LOG, '树干 1 米粗: ' + k + ' = 木头细格');
  }
});

test('W2a-03 档三降采样 ≈ 档一: 51 重做项恰等 + 圆化凹角补 confined 树冠家域', () => {
  const v = loadLayout();
  const t1 = byKey(record(v.build, 'now'));
  const t3recs = record(v.build, 'small')
      .filter((r) => r.part === 'solid' || r.part === 'canopy' || r.part === 'exhibit');
  /* 降采样(每 2×2×2 取「最上非空」的 id — 顶面材质即表面材质, 确定性) */
  const t3ds = new Map();
  for (const r of t3recs) {
    const hx = Math.floor((r.x + 16) / 2);
    const hy = Math.floor((r.y + 24) / 2);
    const hz = Math.floor((r.z + 48) / 2);
    const k = hx + ',' + hy + ',' + hz;
    const cur = t3ds.get(k);
    if (!cur || r.y > cur.y) t3ds.set(k, r);
  }
  const diffs = [];
  for (const [k, r1] of t1) {
    if (r1.part === 'cross') continue; /* 十字片档三走私有网格+引擎空气(§4.6),
      不进 id 图比对 — 坐标已由数量面测试锁定, 三档等价由 W2a-07 碰撞探针锁 */
    const r3 = t3ds.get(k);
    if (!r3) diffs.push({k, dir: 't1-only', id: r1.id});
    else if (r3.id !== r1.id) diffs.push({k, dir: 'id', id: r1.id + '->' + r3.id});
  }
  for (const [k, r3] of t3ds) if (!t1.has(k)) diffs.push({k, dir: 't3-only', id: r3.id});
  /* 期望差异(重做项, §6.2): 檐板环 32(档三新出) + 窗台 1(档三新出) +
     围栏 y26 17 格(档一独有, 视觉高 1 格) + 窗洞 1(档一墙 → 档三洞+私有玻璃) */
  const want = new Map();
  for (let x = 57; x <= 65; x++) {
    want.set(x + ',28,77', 't3-only:6');
    want.set(x + ',28,85', 't3-only:6');
  }
  for (let z = 78; z <= 84; z++) {
    want.set('57,28,' + z, 't3-only:6');
    want.set('65,28,' + z, 't3-only:6');
  }
  want.set('65,25,81', 't3-only:6');
  for (let z = 74; z <= 90; z++) want.set('54,26,' + z, 't1-only:' + (z === 74 || z === 90 ? '5' : '6'));
  want.set('64,26,81', 't1-only:6');
  const got = new Map(diffs.map((d) => [d.k, d.dir + ':' + d.id]));
  const extra = [...got].filter(([k, v]) => !want.has(k) || want.get(k) !== v);
  const missed = [...want].filter(([k, v]) => !got.has(k) || got.get(k) !== v);
  /* 余量差异 = 圆化的「凹角补」(§6.2 第3条): 补的细格落在冠层削角 home 格 —
     档一那里是空气, 降采样后成 t3-only 树叶格。这是圆化的正当副作用, 不进
     恰等集, 但必须全部: t3-only · id=7(树叶) · 落在三棵树的冠层家域内 ·
     总数有界(每树每削角层至多 4 凹角 ×2 层 ×3 树 = 24, 放宽到 32) */
  const inCanopyZone = (k) => {
    const [x, y, z] = k.split(',').map(Number);
    const zone = (x0, x1, y0, y1, z0, z1) =>
      x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
    return zone(63, 67, 28, 31, 68, 72) || zone(49, 53, 30, 33, 63, 67) ||
        zone(75, 79, 27, 31, 89, 93);
  };
  const wild = extra.filter(([k, v]) => !(v === 't3-only:7' && inCanopyZone(k)));
  assert.strictEqual(wild.slice(0, 8).length, 0,
      '降采样差异 = 51 重做项 + 树冠家域内的凹角补树叶格(越界差异 ' + wild.length +
      ' 处: ' + wild.slice(0, 5).map((e) => e.join('=')).join(';') + ')');
  const fillCount = extra.length;
  assert.ok(fillCount <= 32, '凹角补格数有界: 实得 ' + fillCount + ' ≤ 32');
  assert.strictEqual(missed.slice(0, 10).length, 0,
      '51 重做项逐键命中(缺 ' + missed.length + ' 处)');
});

test('W2a-03 树冠圆化纯函数 roundLayer: 尺寸×2, 包围盒不变, 确定性, 双向圆化', () => {
  const v = loadLayout();
  const round = v.roundLayerFn;
  assert.ok(typeof round === 'function', 'DemoRatioLayout.roundLayer 在(方案 §9.1)');
  /* 树A 冠层真掩码(探针): 5×5 削角 */
  const layer5 = [
    [0, 1, 1, 1, 0],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
  ];
  const out = round(layer5);
  assert.strictEqual(out.length, 10, '5×5 → 10×10');
  assert.strictEqual(out[0].length, 10, '输出列数 ×2');
  const bboxOf = (m) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (m[y][x]) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
    }
    return [x0, x1, y0, y1];
  };
  assert.deepStrictEqual(bboxOf(out), [0, 9, 0, 9], '包围盒不变(§6.2 第3条)');
  const out2 = round(layer5);
  assert.deepStrictEqual(out, out2, '确定性: 同一输入恒得同一输出');
  /* 双向圆化: 与朴素 2× 展开比, 有削有补 */
  const naiveGrid = [];
  for (let y = 0; y < 5; y++) {
    for (let dup = 0; dup < 2; dup++) {
      const row = [];
      for (let x = 0; x < 5; x++) {
        row.push(layer5[y][x], layer5[y][x]);
      }
      naiveGrid.push(row);
    }
  }
  let cut = 0;
  let fill = 0;
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 10; x++) {
      if (naiveGrid[y][x] && !out[y][x]) cut++;
      if (!naiveGrid[y][x] && out[y][x]) fill++;
    }
  }
  assert.ok(cut > 0, '凸角削 1 细格发生(' + cut + ' 格)');
  assert.ok(fill > 0, '凹角补 1 细格发生(' + fill + ' 格)');
  /* 3×3 顶层 → 6×6 */
  const layer3 = [
    [0, 1, 0],
    [1, 1, 1],
    [0, 1, 0],
  ];
  const out3 = round(layer3);
  assert.strictEqual(out3.length, 6, '3×3 → 6×6');
  assert.deepStrictEqual(bboxOf(out3), [0, 5, 0, 5], '3×3 顶层包围盒不变');
});
