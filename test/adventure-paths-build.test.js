'use strict';
/* ============================================================
   T-FOR-15 路网与引导物 + 到达体验 · 建场集成面 — node --test (零依赖)
   ------------------------------------------------------------
   票面: impl-plan §B.3 T-FOR-15(路床四径/外环/内环 K 段, 东径零变化;
   K 段引导物 G.2/G.1; advPathCorridorAt 通廊判据; 让树 13+4; 三落点)。
   规格权威: 主稿 §3.8.1/§3.8.3/R-G11/§5.3; K 稿 G.1~G.5; N 稿 G.1/G.6;
   S 稿 G.1/G.4。坐标书写 = 内容坐标(世界 480 − 160), 随档 +o 派生
   (junction-registry 同缝); 建场件 y = 地表随写(ADV_GROUND+advHeightAt+1)。
   建场四件(§B.3 共同验收): ① 160² 快照重定基线(SNAP_160.home 随绿方重登记)
   + 差分 ⊆ 申报足迹; ② 越界哨兵零命中(四档); ③ 480 耗时 ≤1.5×;
   ④ 真清扫器零移除。专项: E-6 轴线通廊零树(16 处让树全撤)、东径床行
   逐字节零变化、落点走廊无高于 1 格件、160² 四落点逐字节不变(E-1)。
   红因: 本文件全部断言对未实体化的恒等空壳为红(路床/引导物/让树/落点
   全部缺席)。
   口径裁决(红方, 探针实测 2026-12-01, 基线 efcafb2):
   · E-6 零树矩形实扫 6 干: 稿面 #3#4 + 稿外 (320,229)/(348,236)/(349,228)/
     (428,232) —— 让树表 16 行钉死, 后四行是断言所迫的增补(登记 §8.3 口径)。
   · 通廊断言取「新增件」口径(对旧 vm 比对): 带内有稿外树与既有结构
     (山洞口小丘/望塔核心橡树 (275,232)/湖东 (284,239) 保留树/南径 band0
     核心橡树 (222,254)) —— K 稿 G.5「现网 37 棵核心橡树逐棵不动」优先,
     全廊绝对零树只钉 E-6 矩形(票面原文)。
   · 建场件 y 随地表写(terrain-following): K 稿五处字面 y 与现地表不符
     (I-9 灯柱/家向 h=-1、西断家向 h=+2、北断家向/环8断路标 h=+1)——
     浮件会被清扫器移除(建场④), K 稿 G.1 自注「嵌平件随地表写」为准。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');

const ROOT = path.join(__dirname, '..');
const T15_BASE = 'efcafb221caea60b207e0867e6f4a94cb1bf3939'; /* 集成 tip(施工基线) */
const ADV_GROUND = 24;

/* ============ 规格表(内容坐标; 世界 = 内容 + o) ============ */

/* K 段路床(K 稿 G.1): lang cobble=圆石间断铺((x+z)偶@s, 奇格不写) |
   dirt=踩出的道(草皮换泥土, 只换顶块草); runs 全含界; gaps=断点空盒;
   diag=斜段端点对(属性断言: 端点在床 + 包络不越 + 理想线 2x2 有床) */
const ROADS = [
  {name: '北径W北', lang: 'cobble', runs: [[58, 59, -8, 43], [58, 59, 55, 76]],
    gaps: [[58, 59, 44, 54]], diags: [[61, 76, 59, 74]], box: [58, 61, -8, 76]},
  {name: '南径W南', lang: 'cobble', runs: [[61, 62, 111, 140], [56, 57, 150, 160]],
    gaps: [[56, 62, 140, 149]], diags: [], box: [56, 62, 111, 160]},
  {name: '西径W西', lang: 'cobble',
    runs: [[0, 12, 72, 73], [12, 13, 73, 93], [12, 17, 94, 95], [28, 37, 94, 95],
      [37, 38, 82, 93], [37, 39, 82, 83]],
    gaps: [[18, 27, 94, 95]], diags: [], box: [0, 39, 72, 95]},
  {name: '渡口支径K段', lang: 'cobble',
    runs: [[4, 17, 94, 95], [28, 37, 94, 95]],
    gaps: [[18, 27, 94, 95]], diags: [[0, 88, 4, 94], [37, 95, 38, 92]], box: [0, 38, 88, 95]},
  {name: '内环W环1', lang: 'cobble', runs: [[116, 117, 70, 94], [117, 126, 97, 98]],
    gaps: [], diags: [], box: [116, 126, 70, 98]},
  {name: '内环W环2', lang: 'cobble', runs: [[117, 118, 98, 116]],
    gaps: [], diags: [[117, 116, 102, 125]], box: [102, 118, 97, 125]},
  {name: '内环W环3', lang: 'cobble', runs: [[72, 100, 126, 128]],
    gaps: [], diags: [], box: [72, 100, 126, 128]},
  {name: '内环W环4', lang: 'cobble', runs: [[63, 64, 90, 122]],
    gaps: [], diags: [[72, 126, 64, 122]], box: [63, 72, 90, 126]},
  {name: '内环W环5', lang: 'cobble', runs: [[38, 63, 91, 92], [37, 38, 68, 91]],
    gaps: [], diags: [], box: [37, 63, 68, 92]},
  {name: '内环W环6', lang: 'cobble',
    runs: [[33, 36, 66, 67], [27, 28, 54, 66], [29, 30, 52, 53], [32, 34, 49, 50]],
    gaps: [[29, 33, 54, 55]], diags: [], box: [27, 36, 49, 67]},
  {name: '内环W环7', lang: 'cobble',
    runs: [[33, 34, 35, 48], [34, 56, 34, 35], [57, 58, 12, 34]],
    gaps: [], diags: [], box: [33, 58, 12, 48]},
  {name: '内环W环8', lang: 'cobble', runs: [[58, 90, 10, 11], [101, 102, 10, 11]],
    gaps: [[91, 100, 10, 11]], diags: [[102, 12, 110, 30], [110, 30, 116, 40]],
    box: [58, 116, 10, 40]},
  {name: '内环W环9', lang: 'cobble', runs: [[119, 120, 43, 68]],
    gaps: [], diags: [[116, 40, 119, 43], [120, 68, 116, 70]], box: [116, 120, 40, 70]},
  {name: '内环W环10', lang: 'cobble', runs: [[94, 114, 70, 71]],
    gaps: [], diags: [[114, 71, 113, 73]], box: [93, 114, 70, 73]},
  {name: '外环K段', lang: 'dirt', runs: [], gaps: [],
    diags: [[146, -8, 160, 24]], box: [144, 160, -8, 24]}, /* J5(306,152)到J6(320,184) 线, K矩形裁 x<160 */
  {name: '石阵支径', lang: 'cobble', runs: [], gaps: [],
    diags: [[132, 106, 160, 112]], box: [132, 160, 106, 112]},
  {name: '南池支径', lang: 'cobble', runs: [[98, 99, 137, 160]],
    gaps: [], diags: [], box: [98, 99, 137, 160]},
  {name: '风车支径', lang: 'cobble', runs: [], gaps: [],
    diags: [[77, 88, 72, 98]], box: [72, 77, 88, 98]},
  {name: '油棚支径', lang: 'cobble', runs: [[140, 141, 59, 73]],
    gaps: [], diags: [], box: [140, 141, 59, 73]},
  {name: '煤坑支径', lang: 'cobble', runs: [[102, 103, 62, 76]],
    gaps: [], diags: [], box: [102, 103, 62, 76]},
  {name: '铁坑支径', lang: 'dirt', runs: [[16, 34, 48, 49], [15, 16, 30, 35], [15, 16, 44, 48]],
    gaps: [[15, 16, 36, 43]], diags: [], box: [15, 34, 30, 49]},
  /* 落点垭口段三床(N 稿 G.6 / S 稿 G.4): 踩出的道, 只在世界 480 档在域 */
  {name: '北落点床', lang: 'dirt', runs: [[58, 59, -133, -119]], gaps: [], diags: [], box: [58, 59, -133, -119]},
  {name: '西落点床', lang: 'dirt', runs: [[-125, -112, 72, 73]], gaps: [], diags: [], box: [-125, -112, 72, 73]},
  {name: '南落点床', lang: 'dirt', runs: [[56, 57, 272, 285]], gaps: [], diags: [], box: [56, 57, 272, 285]},
];

/* K 段引导物(K 稿 G.2 节点表 + G.1 断点件), 内容坐标; kind:
   fire=冷篝火82 · lamp=灭灯柱(2高圆石) · sign=[x,z,top,h] · way=[x,z,dir?] */
const FIRES = [[34, 67], [34, 48], [60, 13], [87, 77], [116, 70], [128, 98], [101, 126], [73, 127]];
const LAMPS = [[38, 67], [32, 48], [62, 13], [115, 45], [112, 77], [124, 97], [99, 126], [71, 127], [62, 56]];
const SIGNS = [
  [33, 70, 9, 2], [34, 46, 37, 2], [63, 15, 36, 3], [115, 43, 54, 2], [91, 77, 79, 2],
  [110, 77, 36, 2], [129, 97, 17, 2], [100, 125, 8, 2], [74, 129, 60, 2],
  [64, 90, 4, 2], [38, 84, 4, 2], [97, 138, 8, 2], [27, 66, 37, 2], [101, 10, 54, 2],
  [59, 151, 8, 2], [28, 96, 60, 2], [15, 48, 37, 3], [18, 28, 17, 2],
];
const WAYS = [
  [36, 68, 'E'], [36, 49, ''], [58, 14, ''], [121, 41, ''], [85, 77, 'W'], [119, 72, ''],
  [126, 97, ''], [102, 127, ''], [70, 125, ''], [99, 138, ''], [58, 42, ''], [90, 10, ''],
  [64, 140, ''], [17, 96, ''], [60, -130, 'S'], [-122, 72, 'E'], [56, 285, 'N'],
];
/* 落点家向石三件(N 稿 G.6 北/西 + S 稿 G.4 南; 东向 town v2 零新增) */
const LAND_STONES = [[60, -130], [-122, 72], [56, 285]];
/* G.2 口径: I-4 冷篝火归 K-12(不另放), I-5 灭灯柱不设(广场已点灯柱归 13) */
const GUIDE_ABSENT = [
  {at: [115, 43], kind: 'fire', why: 'I-4 冷篝火=K-12 守林人营地件(不另放)'},
  {at: [85, 77], kind: 'lamp', why: 'I-5 广场内是已点灯柱 P1/P2(T-FOR-13)'},
].map((r) => ({at: r.at, kind: r.kind, why: r.why}));

/* 让树表 16 行(内容): K 稿 G.5 十三 + E-6 探针增补四 */
const YIELDS = [
  [53, 20], [73, 15], [147, 81], [152, 79], [13, 77], [26, 90], [20, 75],
  [142, 58], [136, 52], [99, 139], [149, 2], [53, 146], [151, 125],
  [160, 69], [188, 76], [189, 68], [268, 72],
];

/* ============ 世界缓存(同文件顺序执行, 惰性建一次) ============ */
const WORLDS = {};
function worldFor(size, old) {
  const key = size + (old ? 'o' : 'n');
  if (!WORLDS[key]) {
    const opts = {size};
    if (old) {
      opts.sources = {
        'js/adventure-core.js': execSync('git show ' + T15_BASE + ':js/adventure-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
        'js/adventure-paths-core.js': execSync('git show ' + T15_BASE + ':js/adventure-paths-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
      };
    }
    const w = mkSizedWorld(opts);
    const t0 = Date.now();
    w.build('home');
    w.ms = Date.now() - t0;
    WORLDS[key] = w;
  }
  return WORLDS[key];
}
function diffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push([x, y, z]);
    }
  }
  return out;
}

/* 落点安全区查询(装具域可能缺 advLandingZoneAt——红期退化 false, 不炸) */
function zoneAt(w, x, z) {
  return w.run('typeof advLandingZoneAt === "function" ? !!advLandingZoneAt(' + x + ',' + z + ') : false');
}

/* 申报足迹矩形(世界坐标, 随档 o 派生; y 统一 [20,42]: 高度场 ±3 + 件高 + 让树冠) */
function footprintRects(w) {
  const o = w.run('ADV_O');
  const rects = [];
  const push = (x1, x2, z1, z2) => rects.push(
      [x1 + o.x, x2 + o.x, z1 + o.z, z2 + o.z]);
  for (const r of ROADS) push(r.box[0], r.box[1], r.box[2], r.box[3]);
  for (const [x, z] of FIRES.concat(LAMPS)) push(x - 1, x + 1, z - 1, z + 1);
  for (const [x, z] of SIGNS) push(x - 1, x + 1, z - 1, z + 1);
  for (const [x, z] of WAYS) push(x - 2, x + 2, z - 2, z + 2);
  for (const [x, z] of YIELDS) push(x - 2, x + 2, z - 2, z + 2); /* 让树冠包络 */
  return rects;
}
function inRects(rects, x, y, z) {
  if (y < 20 || y > 42) return false;
  for (const [x1, x2, z1, z2] of rects) {
    if (x >= x1 && x <= x2 && z >= z1 && z <= z2) return true;
  }
  return false;
}

/* 落点安全区格集(paths-core 自派 advLandingZoneAt: 三门 9 圆+走廊矩形+南矩形;
   全 y 列) */
function landingZoneCols(w) {
  const cols = w.run('(function(){ const out = [];' +
      ' for (let x = 0; x < WORLD_W; x++) for (let z = 0; z < WORLD_D; z++) {' +
      ' if (typeof advLandingZoneAt === "function" && advLandingZoneAt(x, z)) out.push([x, z]); }' +
      ' return out; })()');
  return cols;
}

/* ============ 建场② 哨兵(四档) ============ */
test('T-FOR-15 建场②: 160/240/320/480 建场越界写哨兵零命中(内容负坐标落点/外环裁剪不越界)', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = worldFor(size, false);
    assert.deepStrictEqual(w.oob(), [], size + '² 越界写哨兵零命中');
  }
});

/* ============ 建场① 差分 + E-1(160²) ============ */
test('T-FOR-15 建场① E-1: 160² 四落点安全区逐列逐字节不变(到达朝向面零触碰)', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const cols = landingZoneCols(newW);
  assert.ok(cols.length > 200, '落点安全区格集非空(有牙; 缺 advLandingZoneAt 即红): ' + cols.length + ' 列');
  const a = oldW.cells();
  const b = newW.cells();
  const strideZ = newW.W;
  const strideY = newW.W * newW.D;
  let bad = 0; const sample = [];
  for (const [x, z] of cols) {
    for (let y = 0; y < newW.H; y++) {
      const i = y * strideY + z * strideZ + x;
      if (a[i] !== b[i]) {
        bad++;
        if (sample.length < 6) sample.push(x + ',' + y + ',' + z + ':' + a[i] + '->' + b[i]);
      }
    }
  }
  assert.strictEqual(bad, 0,
      '160² 四落点安全区(9 圆+走廊+南门圆)必须逐字节不变(E-1 不改朝向): ' +
      sample.join(' | ') + (bad > 6 ? ' 等 ' + bad + ' 格' : ''));
});

test('T-FOR-15 建场①: 160² 差分格 ⊆ 申报足迹(路床/引导物/落点件/让树冠包络)', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const rects = footprintRects(newW);
  const diff = diffCells(newW, oldW.cells(), newW.cells());
  const out = diff.filter(([x, y, z]) => !inRects(rects, x, y, z));
  assert.deepStrictEqual(out, [],
      '160² 差异格必须全部落在申报足迹内(实差 ' + diff.length + ' 格, 足迹外 ' +
      out.slice(0, 8).map((c) => c.join(',')).join(' ') + (out.length > 8 ? ' 等 ' + out.length : '') + ')');
  assert.ok(diff.length > 50, '160² 快照确有移动(路床落 160 档 K 区, 差分有牙): ' + diff.length + ' 格');
});

/* ============ 建场① 差分 480 + 建场③ 耗时 ============ */
test('T-FOR-15 建场①③: 480² 差分 ⊆ 申报足迹 + 耗时 ≤1.5x(读数进回执)', () => {
  const oldW = worldFor(480, true);
  const newW = worldFor(480, false);
  assert.deepStrictEqual(newW.oob(), [], '480 越界写哨兵零命中(建场②复钉)');
  const rects = footprintRects(newW);
  const diff = diffCells(newW, oldW.cells(), newW.cells());
  const out = diff.filter(([x, y, z]) => !inRects(rects, x, y, z));
  assert.deepStrictEqual(out, [],
      '480² 差异格必须全部落在申报足迹内(实差 ' + diff.length + ' 格, 足迹外 ' +
      out.slice(0, 8).map((c) => c.join(',')).join(' ') + (out.length > 8 ? ' 等 ' + out.length : '') + ')');
  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + oldW.ms + 'ms new=' + newW.ms + 'ms');
});

/* ============ 480 路床逐格(K 稿 G.1) ============ */
test('T-FOR-15 480 路床: K 段直段逐格(间断铺 parity/踩出的道换皮) + 断点空盒 + 斜段属性', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x, y, z);
  const ocell = (x, y, z) => oldW.cell(x, y, z);
  const o = w.run('ADV_O');
  /* K 段门: K 矩形内且不在落点安全区(160² 北门列被守卫抑制的形态);
     落点三床是安全区的合法住民(只在 480 在域), 不吃 K 门 */
  const isLanding = (seg) => seg.name.indexOf('落点') >= 0;
  const gates = (seg, x, z) => {
    if (x < 0 || z < 0 || x >= w.W || z >= w.D) return false;
    if (isLanding(seg)) return true;
    return w.run('advInKRect(' + x + ',' + z + ')') && !zoneAt(w, x, z);
  };
  const s = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  let checked = 0;
  for (const seg of ROADS) {
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let x = x1 + o.x; x <= x2 + o.x; x++) {
        for (let z = z1 + o.z; z <= z2 + o.z; z++) {
          if (!gates(seg, x, z)) continue;
          const top = s(x, z);
          checked++;
          if (seg.lang === 'cobble') {
            if ((x + z) % 2 === 0) {
              assert.strictEqual(cell(x, top, z), 4,
                  seg.name + ' 间断铺 (' + x + ',' + z + ') 偶格须圆石@地表, 实 ' + cell(x, top, z));
            } else {
              assert.strictEqual(cell(x, top, z), ocell(x, top, z),
                  seg.name + ' 奇格不得由本票改写 (' + x + ',' + z + ')');
            }
          } else {
            if (ocell(x, top, z) === 1) {
              assert.strictEqual(cell(x, top, z), 2,
                  seg.name + ' 踩出的道 (' + x + ',' + z + ') 草皮须换泥土, 实 ' + cell(x, top, z));
            } else {
              assert.strictEqual(cell(x, top, z), ocell(x, top, z),
                  seg.name + ' 非草皮格不得改写 (' + x + ',' + z + ') 实 ' + cell(x, top, z));
            }
          }
        }
      }
    }
    for (const [gx1, gx2, gz1, gz2] of seg.gaps) {
      for (let x = gx1 + o.x; x <= gx2 + o.x; x++) {
        for (let z = gz1 + o.z; z <= gz2 + o.z; z++) {
          if (!gates(seg, x, z)) continue;
          const top = s(x, z);
          assert.strictEqual(cell(x, top, z), ocell(x, top, z),
              seg.name + ' 断点 (' + x + ',' + z + ') 路消失(格不得改写)');
        }
      }
    }
    for (const [dx1, dz1, dx2, dz2] of seg.diags) {
      const ax = dx1 + o.x; const az = dz1 + o.z;
      const bx = dx2 + o.x; const bz = dz2 + o.z;
      const hasBedNear = (x, z) => {
        for (let ix = x - 1; ix <= x + 1; ix++) {
          for (let iz = z - 1; iz <= z + 1; iz++) {
            if (ix < 0 || iz < 0 || ix >= w.W || iz >= w.D) continue;
            const t = s(ix, iz);
            if (seg.lang === 'cobble' ? cell(ix, t, iz) === 4 : cell(ix, t, iz) === 2) return true;
            if (seg.lang === 'dirt' && ocell(ix, t, iz) !== 1 && cell(ix, t, iz) === ocell(ix, t, iz) &&
                ocell(ix, t, iz) !== 0) return true; /* 非草皮格原样也算床邻 */
          }
        }
        return false;
      };
      assert.ok(hasBedNear(ax, az), seg.name + ' 斜段起点 (' + ax + ',' + az + ') 有床');
      assert.ok(hasBedNear(bx, bz), seg.name + ' 斜段终点 (' + bx + ',' + bz + ') 有床');
      const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
      let miss = 0; const firstMiss = [];
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const px = Math.round(ax + (bx - ax) * t);
        const pz = Math.round(az + (bz - az) * t);
        if (!hasBedNear(px, pz)) {
          miss++;
          if (firstMiss.length < 3) firstMiss.push(px + ',' + pz);
        }
      }
      assert.ok(miss === 0, seg.name + ' 斜段理想线断档 ' + miss + ' 处: ' + firstMiss.join(' '));
    }
  }
  assert.ok(checked > 800, '直段断言面有牙(实查 ' + checked + ' 格)');
});

/* ============ 480 引导物逐件(K 稿 G.2 + G.1 断点件) ============ */
test('T-FOR-15 480 引导物: 冷篝火/灭灯柱/路标石/家向石逐件落位 + 顶上空着 + 不占路床', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x, y, z);
  const ocell = (x, y, z) => oldW.cell(x, y, z);
  const o = w.run('ADV_O');
  const s = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  /* 路床格集(家具不得占) */
  const beds = new Set();
  for (const seg of ROADS) {
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) beds.add((x + o.x) + ',' + (z + o.z));
    }
  }
  for (const [x, z] of FIRES) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    assert.strictEqual(cell(wx, top + 1, wz), 82, '冷篝火 (' + wx + ',' + wz + ') =82@s+1');
    assert.strictEqual(cell(wx, top + 2, wz), ocell(wx, top + 2, wz), '冷篝火上方不得有件');
    assert.ok(!beds.has(wx + ',' + wz), '冷篝火 (' + wx + ',' + wz + ') 不占路床');
  }
  for (const [x, z] of LAMPS) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    assert.strictEqual(cell(wx, top + 1, wz), 4, '灭灯柱 (' + wx + ',' + wz + ') 柱脚圆石');
    assert.strictEqual(cell(wx, top + 2, wz), 4, '灭灯柱柱身圆石');
    assert.strictEqual(cell(wx, top + 3, wz), ocell(wx, top + 3, wz), '灯柱顶上空着(不写火把)');
    assert.ok(!beds.has(wx + ',' + wz), '灯柱 (' + wx + ',' + wz + ') 不占路床');
  }
  for (const [x, z, topId, h] of SIGNS) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    for (let i = 1; i < h; i++) {
      assert.strictEqual(cell(wx, top + i, wz), 4, '路标石 (' + wx + ',' + wz + ') 垛层 +' + i);
    }
    assert.strictEqual(cell(wx, top + h, wz), topId,
        '路标石 (' + wx + ',' + wz + ') 顶块主题 id=' + topId);
    assert.ok(!beds.has(wx + ',' + wz), '路标石 (' + wx + ',' + wz + ') 不占路床');
  }
  /* 家向石: 尖格 + 四臂, 指向家(ADV_HUT 心 221,241 世界); 显式方向注记逐条核对 */
  const hutC = w.run('[(ADV_HUT.x1 + ADV_HUT.x2) / 2, (ADV_HUT.z1 + ADV_HUT.z2) / 2]');
  const dirOf = (wx, wz) => {
    const dx = hutC[0] - wx; const dz = hutC[1] - wz;
    if (Math.abs(dx) >= Math.abs(dz)) return dx >= 0 ? 'E' : 'W';
    return dz >= 0 ? 'S' : 'N';
  };
  const armOff = {E: [[-1, -1], [-2, -2], [-1, 1], [-2, 2]], W: [[1, -1], [2, -2], [1, 1], [2, 2]],
    S: [[-1, -1], [-2, -2], [1, -1], [2, -2]], N: [[-1, 1], [-2, 2], [1, 1], [2, 2]]};
  for (const [x, z, explicit] of WAYS) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    const dir = explicit || dirOf(wx, wz);
    assert.strictEqual(cell(wx, top + 1, wz), 4, '家向石 (' + wx + ',' + wz + ') 尖格');
    for (const [ax, az] of armOff[dir]) {
      assert.strictEqual(cell(wx + ax, top + 1, wz + az), 4,
          '家向石 (' + wx + ',' + wz + ') 臂格偏移 ' + ax + ',' + az + '(向 ' + dir + ')');
    }
    assert.ok(!beds.has(wx + ',' + wz), '家向石 (' + wx + ',' + wz + ') 不占路床');
  }
  /* 显式方向注记与家锚派生一致(K 稿: I-1 尖指东 / I-5 尖指西 / N 稿北S西E / S 稿南N) */
  assert.strictEqual(dirOf(196, 228), 'E', 'I-1 尖指东(稿面注记)');
  assert.strictEqual(dirOf(245, 237), 'W', 'I-5 尖指西');
  assert.strictEqual(dirOf(220, 30), 'S', '北落点尖指南(N 稿 G.6)');
  assert.strictEqual(dirOf(38, 232), 'E', '西落点尖指东');
  assert.strictEqual(dirOf(216, 445), 'N', '南落点尖指北(S 稿 G.4)');
  /* G.2 不放件口径 + 沿线家具离床 ≥2(K 稿 G.3: L9 离床 3/I-6 对离床 2/南断床东第 2 格) */
  for (const {at, kind, why} of GUIDE_ABSENT) {
    const wx = at[0] + o.x; const wz = at[1] + o.z; const top = s(wx, wz);
    if (kind === 'fire') {
      assert.notStrictEqual(cell(wx, top + 1, wz), 82, why + ' (' + wx + ',' + wz + ')');
    } else {
      assert.strictEqual(cell(wx, top + 1, wz), ocell(wx, top + 1, wz),
          why + ' (' + wx + ',' + wz + ') 保持原样');
    }
  }
  const chebToBed = (wx, wz) => {
    let m = 1e9;
    for (const k of beds) {
      const [bx, bz] = k.split(',').map(Number);
      m = Math.min(m, Math.max(Math.abs(wx - bx), Math.abs(wz - bz)));
    }
    return m;
  };
  assert.ok(chebToBed(222, 216) >= 3, 'L9 离北径床 3 格(K 稿 G.3), 实 ' + chebToBed(222, 216));
  assert.ok(chebToBed(272, 237) >= 2 && chebToBed(270, 237) >= 2, 'I-6 灯柱/路标石离东径床 2 格');
  assert.ok(chebToBed(219, 311) >= 2, '南断路标石床东第 2 格');
  /* 南断路标石紧邻一格留空(床东第 1 格 = 218 不写) */
  const t218 = s(218, 311);
  assert.strictEqual(cell(218, t218, 311), ocell(218, t218, 311), '南断紧邻一格留空(218,311)');
});

/* ============ 落点: 三石三床 + 走廊无高于 1 格件 + 9 圈无新增件 ============ */
test('T-FOR-15 480 落点: 家向石三件 + 垭口三床 + 安全区内高于地表 1 格零新增(R-G11)', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const cols = landingZoneCols(w);
  const strideZ = w.W;
  const strideY = w.W * w.D;
  const o = w.run('ADV_O');
  const stones = new Set(LAND_STONES.map(([x, z]) => (x + o.x) + ',' + (z + o.z)));
  const surf = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  let violations = 0; const sample = [];
  for (const [x, z] of cols) {
    const top = surf(x, z);
    for (let y = top + 2; y < top + 12 && y < w.H; y++) {
      const i = y * strideY + z * strideZ + x;
      if (a[i] !== b[i]) {
        violations++;
        if (sample.length < 6) sample.push(x + ',' + y + ',' + z + ':' + a[i] + '->' + b[i]);
      }
    }
  }
  assert.strictEqual(violations, 0,
      '落点安全区内高于地表 1 格的格不得有任何新增(家具也不例外): ' + sample.join(' | '));
  /* 三块家向石在册(安全区内唯一的 +1 格新增件) */
  for (const k of stones) {
    const [wx, wz] = k.split(',').map(Number);
    const top = surf(wx, wz);
    assert.strictEqual(w.cell(wx, top + 1, wz), 4, '落点家向石 (' + wx + ',' + wz + ') 尖格在册');
  }
});

/* ============ E-6: 让树 16 处 + 轴线通廊零树 + 新地树身份 ============ */
test('T-FOR-15 E-6: 轴线通廊(x∈[304,468) |z-234.5|<=8)零树干 + 中央行零树叶', () => {
  const w = worldFor(480, false);
  const trunks = [];
  for (let x = 304; x < 468; x++) {
    for (let z = 227; z <= 242; z++) {
      for (let y = 20; y < 44; y++) {
        if (w.cell(x, y, z) === 5) {
          trunks.push(x + ',' + z);
          break;
        }
      }
    }
  }
  assert.deepStrictEqual(trunks, [], 'E-6 矩形必须零树干(基线实扫 6 干全让): ' + trunks.join(' '));
  const leaves = [];
  for (let x = 304; x < 468; x++) {
    for (let z = 231; z <= 238; z++) {
      for (let y = 20; y < 44; y++) {
        if (w.cell(x, y, z) === 7) {
          leaves.push(x + ',' + z);
          break;
        }
      }
    }
  }
  assert.deepStrictEqual(leaves, [], '轴线中央行(z 231~238)零树叶(主径轴线一眼看穿门到塔): ' + leaves.join(' '));
});

test('T-FOR-15 E-6: 让树 16 处不复存 + 全为新地树(非核区) + 核区 37 棵逐棵不动', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  for (const [cx, cz] of YIELDS) {
    const wx = cx + o.x; const wz = cz + o.z;
    let trunk = false;
    for (let y = 20; y < 44; y++) {
      if (w.cell(wx, y, wz) === 5) {
        trunk = true;
        break;
      }
    }
    assert.ok(!trunk, '让树位世界 (' + wx + ',' + wz + ') 不得再有树干');
    assert.strictEqual(w.run('advInCore(' + wx + ',' + wz + ')'), false,
        '(' + wx + ',' + wz + ') 须为新地树域(非核区, K 稿 G.5 只让新地树)');
  }
  /* 稿面两点的身份对表: 不在 480 核区树清单(清单树=37 不动) */
  const inList = w.run('advTreeSpots().some(function(s){return (s.x===307&&s.z===241)||(s.x===312&&s.z===239);})');
  assert.strictEqual(inList, false, '(307,241)/(312,239) 不在 advTreeSpots 核区清单(确为新地树)');
  const nSpots = w.run('advTreeSpots().length');
  assert.strictEqual(nSpots, 37, '核区树清单 37 棵不动(K 稿 G.5), 实 ' + nSpots);
  /* 核区窗树层(原木 5/树叶 7)格集新旧全等: 让树零误伤核心橡树 */
  const treeSet = (w2) => w2.run('(function(){ const out = [];' +
      ' for (let x = 192; x < 288; x++) for (let z = 184; z < 288; z++)' +
      ' for (let y = 25; y < 42; y++) { const b = worldCells[(y * WORLD_D + z) * WORLD_W + x];' +
      ' if (b === 5 || b === 7) out.push(x + "," + y + "," + z + "," + b); } return out; })()');
  assert.deepStrictEqual(treeSet(w), treeSet(oldW), '480 核区窗树层逐格全等(核心橡树零误伤)');
});

/* ============ 东径零变化(E-6 前置: town v2 对表) ============ */
test('T-FOR-15 东径零变化: 床行 z∈[234,235] x∈[253,479] 逐字节同旧(既有东径断言零改动)', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const strideY = w.W * w.D;
  const bad = [];
  for (let x = 253; x <= 479; x++) {
    for (const z of [234, 235]) {
      for (let y = 0; y < w.H; y++) {
        const i = y * strideY + z * w.W + x;
        if (a[i] !== b[i]) bad.push(x + ',' + y + ',' + z);
      }
    }
  }
  assert.deepStrictEqual(bad, [], '东径床行零变化(零几何变化): ' + bad.slice(0, 8).join(' '));
});

/* ============ 通廊新增件扫描(R-G11/§3.8.3, 新增件口径) ============ */
test('T-FOR-15 通廊: band0 高于地表 1 格零新增非家具; band1 高于 4 格零新增; 外环 ±2 同', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const FURN = new Set([4, 14, 82, 8, 9, 17, 19, 36, 37, 54, 60, 79]); /* 圆石/苔石/冷篝火/主题顶 */
  const surf = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  /* 四径 band0/band1 矩形(世界 480; 逐段轴) */
  const bands = [
    {name: '北径', kind: 'x', axis: [218, 219], z1: 26, z2: 236},
    {name: '南径r1', kind: 'x', axis: [220, 221], z1: 249, z2: 282},
    {name: '南径r2', kind: 'x', axis: [221, 222], z1: 282, z2: 300},
    {name: '南径r3', kind: 'x', axis: [216, 217], z1: 310, z2: 320},
    {name: '西径r1', kind: 'z', axis: [232, 233], x1: 160, x2: 172},
    {name: '西径r2', kind: 'x', axis: [172, 173], z1: 233, z2: 253},
    {name: '西径r3', kind: 'z', axis: [254, 255], x1: 172, x2: 197},
    {name: '西径r4', kind: 'x', axis: [197, 198], z1: 242, z2: 253},
    {name: '西径r5', kind: 'z', axis: [242, 243], x1: 197, x2: 199},
    {name: '东径', kind: 'z', axis: [234, 235], x1: 253, x2: 470},
    {name: '外环K', kind: 'line', x1: 306, z1: 152, x2: 320, z2: 184, ring: true},
  ];
  const bad0 = []; const bad1 = [];
  for (const bnd of bands) {
    const xLo = Math.min(bnd.x1 !== undefined ? bnd.x1 : bnd.axis[0], bnd.x2 !== undefined ? bnd.x2 : bnd.axis[1]);
    const xHi = Math.max(bnd.x1 !== undefined ? bnd.x1 : bnd.axis[0], bnd.x2 !== undefined ? bnd.x2 : bnd.axis[1]);
    const zLo = Math.min(bnd.z1 !== undefined ? bnd.z1 : bnd.axis[0], bnd.z2 !== undefined ? bnd.z2 : bnd.axis[1]);
    const zHi = Math.max(bnd.z1 !== undefined ? bnd.z1 : bnd.axis[0], bnd.z2 !== undefined ? bnd.z2 : bnd.axis[1]);
    for (let x = xLo - 8; x <= xHi + 8; x++) {
      for (let z = zLo - 8; z <= zHi + 8; z++) {
        if (x < 0 || z < 0 || x >= w.W || z >= w.D) continue;
        let d;
        if (bnd.kind === 'x') d = Math.min(Math.abs(x - bnd.axis[0]), Math.abs(x - bnd.axis[1]));
        else if (bnd.kind === 'z') d = Math.min(Math.abs(z - bnd.axis[0]), Math.abs(z - bnd.axis[1]));
        else {
          const L2 = (bnd.x2 - bnd.x1) * (bnd.x2 - bnd.x1) + (bnd.z2 - bnd.z1) * (bnd.z2 - bnd.z1);
          let t = ((x - bnd.x1) * (bnd.x2 - bnd.x1) + (z - bnd.z1) * (bnd.z2 - bnd.z1)) / L2;
          t = Math.max(0, Math.min(1, t));
          d = Math.hypot(x - (bnd.x1 + (bnd.x2 - bnd.x1) * t), z - (bnd.z1 + (bnd.z2 - bnd.z1) * t));
        }
        const band = bnd.ring ? (d <= 2.01 ? 0 : 99) : (d <= 3.01 ? 0 : (d <= 8.01 ? 1 : 99));
        if (band > 1) continue;
        const top = surf(x, z);
        const yLo = band === 0 ? top + 2 : top + 5;
        for (let y = yLo; y < top + 12 && y < w.H; y++) {
          const i = y * w.W * w.D + z * w.W + x;
          if (a[i] === b[i]) continue;
          if (band === 0) {
            if (!FURN.has(b[i]) && b[i] !== 0) {
              bad0.push(bnd.name + ' ' + x + ',' + y + ',' + z + '=' + b[i]);
            }
          } else if (b[i] !== 0) {
            bad1.push(bnd.name + ' ' + x + ',' + y + ',' + z + '=' + b[i]);
          }
        }
      }
    }
  }
  assert.deepStrictEqual(bad0, [],
      '四径/外环 band0 通廊: 高于地表 1 格的格只许新增路径家具或让树清空: ' + bad0.slice(0, 8).join(' | '));
  assert.deepStrictEqual(bad1, [],
      '四径 band1(4~8 格): 高于 4 格的格只许让树清空: ' + bad1.slice(0, 8).join(' | '));
});

/* ============ 建场④ 真清扫器 ============ */
test('T-FOR-15 建场④: 160²/480 建场过 CascadeCore.cascadeSweep 零移除(主稿 §10.7 #30)', () => {
  for (const size of [160, 480]) {
    const w = worldFor(size, false);
    const removed = w.run('(function(){ const localBlocks = {};' +
        ' for (const k of Object.keys(BLOCKS)) { const b = BLOCKS[k]; const nb = {};' +
        ' if (b.fell) nb.fell = true; if (b.thin != null) nb.thin = b.thin;' +
        ' if (b.fall) nb.fall = true; if (b.solid === false) nb.solid = false;' +
        ' if (b.need) nb.need = {id: b.need.id, dist: b.need.dist}; localBlocks[+k] = nb; }' +
        ' const policy = CascadeCore.mkPolicy(localBlocks);' +
        ' const W = WORLD_W, H = WORLD_H, D = WORLD_D;' +
        ' const snap = new Uint8Array(worldCells);' +
        ' const read = (x, y, z) => (x < 0 || y < 0 || z < 0 ||' +
        '   x >= W || y >= H || z >= D) ? 0 : snap[(y * D + z) * W + x];' +
        ' const write = (x, y, z, id) => { snap[(y * D + z) * W + x] = id; };' +
        ' return CascadeCore.cascadeSweep(read, write, policy, W, H, D); })()');
    assert.deepStrictEqual(removed, [], size + '² 建场后清扫器零移除(无浮件/无断支撑), 实移 ' +
        (Array.isArray(removed) ? removed.length : removed));
  }
});

/* ============ 让树接线: advTreeSpots 消费与裸装具退化(维度门红线) ============ */
test('T-FOR-15 让树接线: advTreeSpots 消费删除清单(typeof 守卫两态) + 裸装载不炸', () => {
  const vm = require('node:vm');
  const mkBare = (withPaths) => {
    const ctx = vm.createContext({
      WORLD_W: 160, WORLD_D: 160, WORLD_H: 48, performance,
      console: {log() {}, warn() {}, error() {}},
      /* 单点 rand 桩: 仅让树样本位 (53,20) 过 0.995 掷点——候选唯一, 断言面免受
         ADV_TREES 截断影响(top-level const 不可覆写) */
      SceneKit: {rand: (x, z) => (x === 53 && z === 20) ? 0.9996 : 0.1},
    });
    /* config.js 先行: adventure-core 顶层常量消费 B_* 方块 id 与 WORLD_W(无
       location = 产线路径降级, 与 sized-world prod 形同) */
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'),
        ctx, {filename: 'js/config.js'});
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/adventure-core.js'), 'utf8'),
        ctx, {filename: 'js/adventure-core.js'});
    if (withPaths) {
      vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/adventure-paths-core.js'), 'utf8'),
          ctx, {filename: 'js/adventure-paths-core.js'});
    }
    /* 强开候选域: 覆写函数声明全局(裸装具语境, 非产线路径) */
    vm.runInContext('advTreeBlocked = function() { return false; };' +
        'advInCore = function() { return true; };', ctx);
    return ctx;
  };
  /* 清单存世界坐标: 样本位断言走 内容+ADV_O 派生(裸 vm 吃 config 产线档 o=160) */
  const hasSpot = (ctx0) => vm.runInContext(
      'advTreeSpots().some(function(s){return s.x===53+ADV_O.x&&s.z===20+ADV_O.z;})', ctx0);
  /* 态一: 裸 adventure-core(无 paths-core)——typeof 守卫退化, 不 ReferenceError */
  assert.strictEqual(hasSpot(mkBare(false)), true,
      '裸装载(无清单在册)让树位照旧在候选(退化语义, typeof 守卫生效)');
  /* 态二: adventure-core + paths-core——删除清单生效, 让树位被滤除 */
  assert.strictEqual(hasSpot(mkBare(true)), false,
      'paths-core 在册时让树位从 advTreeSpots 滤除(删除清单生效)');
});

/* ============ 160² 路床在册样本(快照重定基线的实体读数面) ============ */
test('T-FOR-15 160² 路床在册: 西径/北径/内环样本格(K 区落位, 非落点安全区)', () => {
  const w = worldFor(160, false);
  const s = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  for (const [x, z] of [[5, 72], [8, 73], [58, 50], [59, 60], [116, 80], [117, 90]]) {
    if ((x + z) % 2 !== 0) continue;
    assert.strictEqual(w.cell(x, s(x, z), z), 4,
        '160² 路床样本 (' + x + ',' + z + ') 偶格圆石@地表, 实 ' + w.cell(x, s(x, z), z));
  }
});
