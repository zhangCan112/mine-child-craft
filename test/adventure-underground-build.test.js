'use strict';
/* 地下批 A 建场专题(T-FOR-10, P0-11/R-U03) — 不对应单一模块(命名偏差登记,
   先例 test/size-tiers.test.js / test/adventure-loot-build.test.js): 跨
   js/adventure-underground-core.js(批 A 掏洞实体化+advBuildShaft 标准件)
   的建场面, 同名单测不重复(cell-exact 单元面在那)。
   票面验收(impl-plan §B.3 :269-271 + 建场共同验收四件 + §C E-8):
   建场四件 ① 160² 快照随票重定基线附差分比对——git show 基线 90dd9b2(T-FOR-17/18
     已并的集成 tip, 合并解后口径)旧 underground-core(恒等骨架)装第二个 vm 建场,
     断言新旧差异格非空(恒等退役=本票掏洞生效)且 ⊆ 申报足迹(15 件,
     test/helpers/underground-pieces.js), 全部「固体→空气」;
   ② 越界写哨兵零命中(160²/240²/480² 新旧各跑);
   ③ advBuildWorld 480² 耗时 ≤ 基线 1.5x + 100ms(先例 T-FOR-09 宽限口径),
     另加 FR-U-BUILD-TIME-U: U 批 A 段占 480² 建场 ≤25%(impl-plan §E 注记二);
   ④ 树叶件过真清扫器 CascadeCore.cascadeSweep 零移除(批 A 只掏不加件,
     不引入任何悬空件; 快照桥接同 adventure-mode.test.js 口径)。
   专项: 叠置留厚与坑下留守探针(E4 表=煤坑正下方沉到站位 10 是两规则的
     交点); E-8 小档裁剪逐件(160² 生成 8 件裁 7 件/240² 全 15 件; 西厅
     TN-I 落西带深水足迹是 E-8 原例); 任何 U 空气格不在带足迹列之下
     (屏障列 ⊆ 带足迹, 同一探针覆盖); U 空气顶 ≤19; ADV_U_KEEPOUT 零
     违反(坑两行按 I.2 行语义=坑下留守规则, 非全域禁入——I.2 原文
     「坑盘内按 B.13 坑下留守」, 其余六行全域禁入)。
   装具: test/helpers/sized-world.js({size} 显式钉档; 旧世界 = 缺省清单 +
   git show 基线覆盖 js/adventure-underground-core.js 单文件——本票只动
   该 js 文件, 其余装载面与基线逐字同源); 申报几何表
   test/helpers/underground-pieces.js(内容坐标 = 480 世界系减 160)。
   快照重定基线: W1-00 SNAP_160.home 已随实体化票重登记(adventure-core.test.js,
   沿革链 7238a52d 本票单票态 → 43bad3a5 三票合并态实跑 → fe8696d8 四票+15
   合并态); 本测 oldWorld.hash 交叉核对 = 68ebf271(混合态装配方实跑:
   90dd9b2 的 underground-core 骨架 × 工作树其余文件——T-FOR-15 并入后
   其余文件含路网实体化, 原值 5357f953=90dd9b2 全量同源态, 15 前有效;
   本锁守装配方漂移: 装具清单或 git show 覆盖面一变此值必变即红)。
   各档新旧世界按档记忆化(每档至多建两次)。 */
const test = require('node:test');
const assert = require('node:assert');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const CascadeCore = require('../js/cascade-core.js');
const P = require('./helpers/underground-pieces.js');
const t12 = require('./helpers/t12-spec-tables.js'); /* T-FOR-12 道具段(乙类
    适配 2026-12-01: 差分足迹并集扩展 + 道具 id 域, 单源表) */
/* T12 道具 id 域与桩格判据(同 dress-build 口径, 两文件各持一份本地副本) */
const T12_PROP_IDS = [4, 5, 6, 14, 19, 31, 34, 36, 37, 46, 47, 48, 64, 65, 70, 72,
  82, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 100];
function t12PropCell(x, y, z, id) {
  return y >= 2 && y <= 24 && t12.inT12Fp(x, z) && T12_PROP_IDS.indexOf(id) >= 0;
}
function t12PropId(id) {
  return T12_PROP_IDS.indexOf(id) >= 0;
}

const ROOT = require('node:path').join(__dirname, '..');
/* 差分基线(合并解后口径): 90dd9b2 = T-FOR-17/18 已并、批 A 掏洞未并的集成
   tip——旧世界 = 该态(缺省清单 + git show 覆盖 js/adventure-underground-core.js
   单文件为 09 骨架), 差异格恰为本票掏洞(17/18 的格已在基线内, 不入本票差分) */
const BASE = '90dd9b28c37b808138c1a0aec4218a483ab3026b';
/* 锁值随并前滚(票 CHANGED 面演化=移锁, 515b3f6 先例, 实跑取值不凭记忆):
   旧世界 = 90dd9b2 underground-core 骨架 × 工作树其余文件——15 路网/13 家区/
   11 p 回填都落在「其余文件」面, 任一入工作树即移此值(沿革: 5357f953 =
   p 回填前 90dd9b2 全量同源态; 68ebf271 = 15 并入混合态; cbfd751f = 11
   单票态; eab3de95 = 13 家区并入态; f7ea4002 = 15+13+11 合并态实跑, 合并
   commit 留证)。差分本体不受影响(新旧世界共享 core/k-core 家区面,
   不入差分)。 */
const BASE_HASH_160 = 'd41189a24f525f31b3ef060c4b6586fcc6490d9109dcdbe5ecf7a22e93b25f95';
/* 〔T-FOR-14 修测批二 2026-12-01〕沿革续登: f7ea4002(15+13+11 合并态) →
   d41189a2(14 并入态实跑: 14 动 adventure-core/k-core 即移此混合态锁值,
   同 15/13/11 先例; 差分本体不受影响——新旧世界共享 underground-core 面)。 */
const U_CORE = 'js/adventure-underground-core.js'; /* 本票唯一动的 js 文件 */

function oldSources() {
  const src = {};
  src[U_CORE] = execSync('git show ' + BASE + ':' + U_CORE,
      {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
  return src;
}

/* 各档新旧世界记忆化(每档至多各建一次; node --test 同文件顺序执行) */
const WORLD_CACHE = new Map();
function worldOf(size, old) {
  const k = size + (old ? 'o' : 'n');
  if (!WORLD_CACHE.has(k)) {
    const w = old ? mkSizedWorld({size, sources: oldSources()}) : mkSizedWorld({size});
    const t0 = Date.now();
    w.build('home');
    WORLD_CACHE.set(k, {w, ms: Date.now() - t0});
  }
  return WORLD_CACHE.get(k);
}
const oldW = (size) => worldOf(size, true).w;
const newW = (size) => worldOf(size, false).w;
const buildMs = (size, old) => worldOf(size, old).ms;

/* 世界格快照读格(宿主域 Buffer 解码, 免逐格 vm 往返) */
function snapGrid(w) {
  const buf = w.cells();
  return (x, y, z) => buf[(y * w.D + z) * w.W + x];
}
/* 差异格坐标清单(两 Buffer 逐字节; 同 test/adventure-core.test.js 口径) */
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
function inAnyFp(cx, cz) {
  return P.ADV_U_PIECES.some((p) => P.advU10InFp(cx, cz, p.fp));
}
/* 掏空列图(世界坐标): Map "wx,wz" → {yLo, yHi}, 从新旧差分集派生。
   注意: ADV_U_KEEPOUT/ADV_PITS 等经 vm 读出的表都是装载期 advShiftAll
   平移后的世界坐标——探针直接用世界坐标对表, 不再减 o。 */
function carveCols(w, diff) {
  const cols = new Map();
  for (const [x, y, z] of diff) {
    if (w.cell(x, y, z) !== 0) continue;
    const k = x + ',' + z;
    const cur = cols.get(k);
    if (!cur) cols.set(k, {yLo: y, yHi: y});
    else {
      if (y < cur.yLo) cur.yLo = y;
      if (y > cur.yHi) cur.yHi = y;
    }
  }
  return cols;
}

/* ============ 建场① 差分比对(160² 随票重定基线的依据) ============ */

test('建场① 差分 160²: 基线恒等骨架 vs 本票, 差异非空且 ⊆ 申报足迹, 全部固体→空气', () => {
  const ow = oldW(160);
  assert.strictEqual(ow.hash(), BASE_HASH_160,
      '旧世界哈希 = 基线 90dd9b2 骨架实跑值(差分锚, 哈希字面以 BASE_HASH_160 为唯一权威; ' +
      ':52 基线注释同源; 订正批 2026-12-01 · T-FOR-10 重派评审登记②, 陈旧字样 efcafb2 清退)');
  const nw = newW(160);
  const a = ow.cells();
  const b = nw.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(nw, a, b);
  assert.ok(diff.length > 0, '批 A 掏洞必须改 160² 世界(恒等退役=本票生效)');
  const outside = [];
  const notAir = [];
  /* T-FOR-11 批 B 申报足迹(随票展基, 与 test/adventure-underground-dress-build.test.js
     T11_FP 同表语义): 旧基线 = 90dd9b2 骨架(批 A/B 均未实体化), 本测差分现含
     批 A+批 B 全量; 批 B 落矿格(保底矿/富脉/金腔, 新值 ∈ 四矿)不属「掏空」,
     判据扩为「新空气(掏) ∪ 石头→四矿(落矿) ∪ T12 道具段合法落位(乙类适配
     2026-12-01: 域内道具 id 域)」 */
  const T11_FP = {
    aditCoal: [105, 51, 123, 54], aditIron: [8, 48, 25, 51],
    tnv: [59, 33, 63, 38], gold: [66, 32, 71, 37],
    veinU01: [109, 36, 126, 51], veinU02: [0, 40, 17, 47],
  };
  const ORE_IDS_11 = [36, 37, 38, 39];
  for (const [x, y, z] of diff) {
    const cx = x - 0;
    const cz = z - 0; /* 160² o=0, 世界=内容书写值 */
    const in10 = inAnyFp(cx, cz);
    const in11 = Object.keys(T11_FP).some((k) => {
      const f = T11_FP[k];
      return cx >= f[0] && cx <= f[2] && cz >= f[1] && cz <= f[3];
    });
    const i = (y * nw.D + z) * nw.W + x;
    const oreFill = ORE_IDS_11.indexOf(b[i]) >= 0 && (a[i] === 3 || ORE_IDS_11.indexOf(a[i]) >= 0);
    const in12 = y >= 2 && y <= 24 && t12.inT12Fp(cx, cz) && t12PropId(b[i]);
    if (!in10 && !in11 && !in12) outside.push(x + ',' + y + ',' + z);
    if (b[i] !== 0 && !oreFill && !in12) notAir.push('新非空气:' + x + ',' + y + ',' + z);
    /* 旧值只要求「固体」: 本入口在 advScatterOres 之前掏(建场序①), 全量
       世界里旧基座这些格可能已被散布矿镶成矿块——先掏后散矿 = 矿在本票
       世界消失(旧=矿, 新=空气), 与石头→空气同票申报; 批 B 落矿格(旧=石头,
       新=矿)由 oreFill 分支放行 */
    if (a[i] === 0 && !oreFill && !in12) notAir.push('旧非固体:' + x + ',' + y + ',' + z);
  }
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改): Node 24 的
      deepStrictEqual(大数组, 空数组字面量) 失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB) */
  assert.strictEqual(outside.length, 0,
      '新旧差异格 ⊆ 申报足迹(批 A 15 件 ∪ T-FOR-11 批 B 六域): 足迹外漂移=' + outside.slice(0, 8).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  assert.strictEqual(notAir.length, 0,
      '差异全部「固体→空气(掏)」或「石头→矿(T-FOR-11 落矿, advTryOre)」: ' + notAir.slice(0, 8).join(' '));
});

test('建场① 差分 480²: 差异非空且 ⊆ 申报足迹(480 全 15 件生成)', () => {
  const ow = oldW(480);
  const nw = newW(480);
  const diff = diffCells(nw, ow.cells(), nw.cells());
  assert.ok(diff.length > 0, '480² 批 A 掏洞必须生效');
  const o = nw.run('ADV_O');
  /* T-FOR-11 批 B 足迹世界像 + 落矿放行(160² 建场① 同口径随票展基; 裁决修测 I:
     z 忘 +160, 实测 TN-V 系 219,2,193 足迹外) */
  const T11_FP480 = {
    aditCoal: [265, 211, 283, 214], aditIron: [168, 208, 185, 211],
    tnv: [219, 193, 223, 198], gold: [226, 192, 231, 197],
    veinU01: [269, 196, 286, 211], veinU02: [160, 200, 177, 207],
  };
  const ORE_IDS_11 = [36, 37, 38, 39];
  const a480 = ow.cells();
  const b480 = nw.cells();
  const outside = [];
  for (const [x, y, z] of diff) {
    const in10 = inAnyFp(x - o.x, z - o.z);
    const in11 = Object.keys(T11_FP480).some((k) => {
      const f = T11_FP480[k];
      return x >= f[0] && x <= f[2] && z >= f[1] && z <= f[3];
    });
    const i = (y * nw.D + z) * nw.W + x;
    const oreFill = ORE_IDS_11.indexOf(b480[i]) >= 0 &&
        (a480[i] === 3 || ORE_IDS_11.indexOf(a480[i]) >= 0);
    /* T-FOR-12 乙类适配(2026-12-01): 道具段差异 = T12_FP 十二域世界像内道具落位 */
    const in12 = y >= 2 && y <= 24 && t12.inT12Fp(x - o.x, z - o.z) && t12PropId(b480[i]);
    if (!in10 && !in11 && !oreFill && !in12) outside.push(x + ',' + y + ',' + z);
  }
  assert.strictEqual(outside.length, 0,
      '480² 差异格 ⊆ 申报足迹(批 A ∪ T-FOR-11 批 B ∪ 落矿格 ∪ T12 道具段): 足迹外=' + outside.slice(0, 8).join(' '));
});

/* ============ 建场② 哨兵 + 建场③ 耗时 + FR-U-BUILD-TIME-U ============ */

test('建场② 哨兵: 160²/240²/480² 新旧世界越界写零命中', () => {
  for (const size of [160, 240, 480]) {
    assert.strictEqual(oldW(size).oob().length, 0, size + '² 旧世界越界写哨兵零命中');
    assert.strictEqual(newW(size).oob().length, 0, size + '² 新世界越界写哨兵零命中');
  }
});

test('建场③ 耗时 480²: 新 ≤ 旧×1.5+100ms; FR-U-BUILD-TIME-U: U 批 A 段占比 ≤25%', () => {
  const tOld = buildMs(480, true);
  const tNew = buildMs(480, false);
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + tOld + 'ms new=' + tNew + 'ms');
  /* FR-U-BUILD-TIME-U(impl-plan §E 注记二): U 批 A 段占现网 480² 建场 ≤25%。
     用一次性世界清场后单测 carve 段耗时(排除其它建场件; 不动缓存世界——
     world.clear 会把记忆化的 480² 新世界清成全零, 污染后续读数) */
  const tmp = mkSizedWorld({size: 480});
  tmp.build('home');
  tmp.run('world.clear()');
  const tc = Date.now();
  tmp.run('advBuildUndergroundCarve()');
  const tCarve = Date.now() - tc;
  assert.ok(tCarve <= tNew * 0.25,
      'FR-U-BUILD-TIME-U: U 批 A 掏洞 ' + tCarve + 'ms 超现网 480² 建场 ' +
      tNew + 'ms 的 25%');
});

/* ============ 建场④ 清扫器(批 A 只掏不加件, 零悬空件引入) ============ */

test('建场④ 清扫器: 160² 本票世界过真 CascadeCore.cascadeSweep 零移除', () => {
  const w = newW(160);
  const blocks = {};
  for (const k of Object.keys(w.run('BLOCKS'))) {
    const b = w.run('BLOCKS[' + k + ']');
    const nb = {};
    if (b.fell) nb.fell = true;
    if (b.thin != null) nb.thin = b.thin;
    if (b.fall) nb.fall = true;
    if (b.solid === false) nb.solid = false;
    if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
    blocks[+k] = nb;
  }
  const policy = CascadeCore.mkPolicy(blocks);
  const W = w.W;
  const H = w.H;
  const D = w.D;
  const snap = Buffer.from(w.cells());
  const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
    0 : snap[(y * D + z) * W + x];
  const write = (x, y, z, id) => {
    snap[(y * D + z) * W + x] = id;
  };
  const removed = CascadeCore.cascadeSweep(read, write, policy, W, H, D);
  assert.strictEqual(removed.length, 0,
      '批 A 只掏不加件: 真清扫器零移除(基线实跑同为 0, 掏洞不得引入悬空件)');
});

/* ============ E-8 小档裁剪(§C E-8 几何判据) ============ */

const SKIP_160 = ['lampIron', 'carTN_I', 'slopeW', 'faceW', 'E1', 'E2', 'toolRoom'];

test('E-8 160²: 生成 8 件 cell-exact(轴对齐面) + 裁剪 7 件自报格保持实心', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  assert.deepStrictEqual(o, {x: 0, z: 0}, '160² 钉档 o=0(世界=内容书写值)');
  const missing = [];
  for (const [x, y, z, id] of P.advU10AirCells()) {
    if (SKIP_160.indexOf(id) >= 0) continue; /* 裁剪件不进 160² 生成面(E-8) */
    /* 12 道具段后: 生成件空气格=空气或道具段合法落位(乙类适配 2026-12-01) */
    const v = g(x, y, z);
    if (v !== 0 && !t12PropCell(x, y, z, v)) missing.push(id + '@' + x + ',' + y + ',' + z);
  }
  for (const r of P.advU10E4Air()) {
    for (let z = r.z1; z <= r.z2; z++) {
      for (let y = r.y0; y <= r.y1; y++) {
        const v = g(r.x1, y, z);
        if (v !== 0 && !t12PropCell(r.x1, y, z, v)) missing.push('E4@' + r.x1 + ',' + y + ',' + z);
      }
    }
  }
  assert.ok(missing.length === 0,
      'E-8 160² 生成件 cell-exact(8 件全表, 12 起含道具段合法落位): ' + missing.slice(0, 10).join(' '));
  /* 裁剪 7 件: 各自代表格保持实心(西厅 TN-I = E-8 原例) */
  const leaked = [];
  const sampleOf = {
    lampIron: [9, 12, 52], carTN_I: [11, 11, 43], slopeW: [4, 10, 42],
    faceW: [1, 9, 43], E1: [58, 3, 35], E2: [16, 11, 44], toolRoom: [128, 11, 46],
  };
  for (const id of SKIP_160) {
    const [x, y, z] = sampleOf[id];
    if (g(x, y, z) === 0) leaked.push(id + '@' + x + ',' + y + ',' + z);
  }
  assert.ok(leaked.length === 0,
      'E-8 160² 裁剪件不得生成: ' + leaked.join(' '));
});

test('E-8 240²: 全 15 件生成(西厅/铁灯房/E1/E2 在空地=比 I.3 示意清单多, §C E-8 定则)', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  assert.deepStrictEqual(o, {x: 40, z: 40}, '240² o=40');
  const sample = [
    ['lampIron', 9, 12, 52], ['carTN_I', 11, 11, 43], ['slopeW', 4, 10, 42],
    ['faceW', 1, 9, 43], ['E1', 58, 3, 35], ['E2', 16, 11, 44],
    ['toolRoom', 128, 11, 46], ['lampCoal', 122, 13, 55], ['carTN_C', 116, 13, 47],
    ['E4', 100, 10, 52], ['J2', 80, 13, 52],
  ];
  const missing = [];
  for (const [id, cx, cy, cz] of sample) {
    /* 12 道具段后: 抽样格=空气或道具段合法落位(乙类适配 2026-12-01;
       lampCoal 样点 (122,13,55)=灯房灯块 / carTN 系样点=轨道中线) */
    const v = g(cx + o.x, cy, cz + o.z);
    if (v !== 0 && !t12PropCell(cx, cy, cz, v)) missing.push(id + '@内容' + cx + ',' + cy + ',' + cz);
  }
  assert.ok(missing.length === 0,
      'E-8 240² 生成面(含 160² 裁的 7 件, 12 起含道具段合法落位): ' + missing.join(' '));
});

test('E-8 全局判据: 任何 U 空气格不在带足迹列之下(160²/240²/480²; 屏障列 ⊆ 带足迹)', () => {
  for (const size of [160, 240, 480]) {
    const ow = oldW(size);
    const nw = newW(size);
    const geom = nw.run('ADV_EDGE_GEOM');
    const rects = [geom.north.rect, geom.south.rect, geom.west.rect, geom.east.rect];
    const bad = [];
    for (const [x, y, z] of diffCells(nw, ow.cells(), nw.cells())) {
      if (nw.cell(x, y, z) !== 0) continue;
      for (const r of rects) {
        if (x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2) {
          bad.push(size + '²@' + x + ',' + y + ',' + z + ' 落带足迹列');
        }
      }
    }
    assert.ok(bad.length === 0,
        size + '² U 空气格全部避开带足迹列(E-8/屏障列): ' + bad.slice(0, 6).join(' '));
  }
});

test('U 空气顶 ≤19: 160²/480² 差异空气格逐格 y≤19(U稿 B.13 叠置节)', () => {
  /* T-FOR-11 裁决修测 J: 硐道敞槽+下坡过渡段豁免(B.13 :587 坑盘内两剖面之
     「敞槽」及其沿坑盘边缘的自然延伸——B.1 :170 削平切口无盖天光直射, 坡道
     前段在坑碗内本来露天; 站位表 B.1 :184/:197 逐字给足空气带)。豁免域 =
     两条硐道申报足迹; 覆盖式洞体(x114 起顶 ≤19)与其他 U 件照旧逐格执法,
     硐道自身空气带由同名单测 cell-exact 站位表钉死 */
  const T11_ADIR = [
    {x1: 105, x2: 123, z1: 51, z2: 54}, /* 煤硐(含两壁) */
    {x1: 8, x2: 25, z1: 48, z2: 51}, /* 铁硐(含两壁) */
  ];
  const inAdir = (x, z, o) => T11_ADIR.some((r) =>
    x - o.x >= r.x1 && x - o.x <= r.x2 && z - o.z >= r.z1 && z - o.z <= r.z2);
  for (const size of [160, 480]) {
    const ow = oldW(size);
    const nw = newW(size);
    const o = nw.run('ADV_O');
    const bad = diffCells(nw, ow.cells(), nw.cells())
        .filter(([x, y, z]) => nw.cell(x, y, z) === 0 && y > 19 && !inAdir(x, z, o))
        .map(([x, y, z]) => size + '²@' + x + ',' + y + ',' + z);
    assert.strictEqual(bad.length, 0, size + '² 覆盖式 U 空气顶全部 ≤19(硐道口过渡段豁免): ' + bad.slice(0, 6).join(' '));
  }
});

/* ============ ADV_U_KEEPOUT 零违反(坑两行按 I.2 行语义=坑下留守) ============ */

test('交界表 ADV_U_KEEPOUT 零违反: 六非坑行全域禁入(160²/480² 掏洞格逐格)', () => {
  for (const size of [160, 480]) {
    const ow = oldW(size);
    const nw = newW(size);
    const rows = nw.run('ADV_U_KEEPOUT'); /* 世界坐标(装载期已平移) */
    const bad = [];
    for (const [x, y, z] of diffCells(nw, ow.cells(), nw.cells())) {
      if (nw.cell(x, y, z) !== 0) continue;
      for (const r of rows) {
        if (r.id === 'COAL-PIT' || r.id === 'IRON-PIT') continue; /* 坑两行走留守探针 */
        /* K-10 行 = I.2 规格上限 r≤14 的 +2 缓冲(16), 非足迹本体: U稿 B.2
           :234 已请「K-10 地下实际半径 ≤13」, 且 I.2 行自身申报 E4/E2 最近
           16.0 格、北环巷西壁 15.0 格「在 r14 足迹外、缓冲内」——E4/北环巷
           是设计已对表的在缓冲内先例, 本探针按足迹上限 r14 执法, 缓冲圈
           (14<d≤16)留作交界表票对后批件的禁入面 */
        const effR = r.id === 'K-10' ? r.r - 2 : r.r;
        let inside = false;
        if (r.shape === 'disc') {
          inside = Math.hypot(x - r.cx, z - r.cz) <= effR;
        } else {
          inside = x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2;
        }
        const yLo = r.yLo === undefined ? 0 : r.yLo;
        const yHi = r.yHi === undefined ? 47 : r.yHi;
        if (inside && y >= yLo && y <= yHi) bad.push(r.id + '@' + x + ',' + y + ',' + z);
      }
    }
    assert.ok(bad.length === 0,
        size + '² ADV_U_KEEPOUT 零违反(K-09/K-11/A-DEN/CAVE/K-19 全行 + K-10 足迹上限 r14): ' +
        bad.slice(0, 6).join(' '));
  }
});

test('坑下留守: 坑盘 d≤r 列空气顶 ≤ 坑石面−2, 坑心 2 格内 ≤ 最低石面−2(煤 12/铁 11)', () => {
  /* T-FOR-11 裁决修测 K(与 J 同根): 硐道口段豁免——硐道在坑盘内的段落是
     B.13 :587 两剖面之「敞槽」的延伸(坑碗内露天, B.1 :184/:197 站位表逐字),
     「留守 ≥2 盖」管的是带盖洞体; 公式本身修掉内层 −2(双扣使恰 2 格盖的
     合规列误红, E4 深段此前未暴露该病), 修正后恰执行「盖 ≥2」原义 */
  const T11_ADIR = [
    {x1: 105, x2: 123, z1: 51, z2: 54}, /* 煤硐(含两壁) */
    {x1: 8, x2: 25, z1: 48, z2: 51}, /* 铁硐(含两壁) */
  ];
  for (const size of [160, 480]) {
    const ow = oldW(size);
    const nw = newW(size);
    const cols = carveCols(nw, diffCells(nw, ow.cells(), nw.cells()));
    const ground = nw.run('ADV_GROUND');
    const pits = nw.run('ADV_PITS'); /* 世界坐标(装载期已平移) */
    const o = nw.run('ADV_O');
    const bad = [];
    for (const p of pits) {
      const minStone = Math.max(p.floor, ground - p.r) - 2; /* 坑石最低面(煤14/铁13) */
      for (const [k, col] of cols) {
        const [wx, wz] = k.split(',').map(Number);
        const cx = wx - o.x;
        const cz = wz - o.z;
        if (T11_ADIR.some((r) => cx >= r.x1 && cx <= r.x2 && cz >= r.z1 && cz <= r.z2)) continue;
        const d = Math.hypot(wx - p.cx, wz - p.cz);
        if (d <= 2) {
          /* 坑心 2 格内: U 空气顶 ≤ 最低石面 − 2(U稿 B.13 坑下留守节) */
          if (col.yHi > minStone - 2) bad.push('坑心2格@' + k + ' 顶' + col.yHi);
        } else if (d <= p.r) {
          /* 坑盘内: 留守 ≥2 格实心盖(该列坑石面 = max(floor, G−floor(r−d)),
             空气顶须 ≤ 坑石面 − 2) */
          const stoneTop = Math.max(p.floor, ground - Math.floor(p.r - d));
          if (col.yHi > stoneTop - 2) bad.push('坑盘@' + k + ' 顶' + col.yHi);
        }
      }
    }
    assert.ok(bad.length === 0,
        size + '² 坑下留守(煤坑心空气顶≤12/铁≤11; 硐道口敞槽延伸豁免): ' + bad.slice(0, 6).join(' '));
  }
});

/* ============ 叠置留厚(E4 与新手煤硐 x∈[265,271] 上下叠置的下侧钉死) ============ */

test('叠置留厚: E4 在煤硐叠置段(x105..111)空气顶 ≤15 且上方 y16/17 实心; 穴室南壁缓冲除 TN-V 口面外实心', () => {
  const g = snapGrid(newW(160));
  const bad = [];
  for (let x = 105; x <= 111; x++) {
    const top = P.advU10E4StandY(x) + 2;
    if (top > 15) bad.push('E4@' + x + ' 空气顶 ' + top + '>15');
    for (let z = 51; z <= 53; z++) {
      if (g(x, 16, z) === 0 || g(x, 17, z) === 0) {
        bad.push('E4@' + x + ',' + z + ' 上方 y16/17 未留实心');
      }
    }
  }
  /* 并行壁厚(480² 真探针): E1/E3 端与既有穴室之间 z33..34 实心——T-FOR-11
     批 B 起 TN-V 接口厅按 U稿 B.4 :284-285 合法占用 z33 全行(空气 2~4,
     = A-CAVE-END 站位行)与 z34..38(空气 3~5), 穴室南壁缓冲语义由接口厅
     口面接管; 缓冲语义保留面 = 厅体列(x59..63)之外: x58/x64 两列 z33..34
     保持实心(E1/E3 端点在 z35..36, 不得越北), 且厅体不越 z38 以南、
     不进 z≤32(穴室) */
  const big = newW(480);
  const gb = snapGrid(big);
  const ob = big.run('ADV_O');
  for (const x of [58, 64]) {
    for (let y = 2; y <= 5; y++) {
      for (const z of [33, 34]) {
        if (gb(x + ob.x, y, z + ob.z) === 0) {
          bad.push('穴室南壁缓冲列 x' + x + ' 被掏@' + x + ',' + y + ',' + z + '(480²)');
        }
      }
    }
  }
  /* TN-V 厅体南界: z39 行保持实心(厅不越 z38 以南) */
  for (let x = 59; x <= 63; x++) {
    for (let y = 3; y <= 5; y++) {
      if (gb(x + ob.x, y, 39 + ob.z) === 0) {
        bad.push('厅体越 z38 以南@' + x + ',' + y + ',39(480²)');
      }
    }
  }
  assert.ok(bad.length === 0, '叠置留厚/并行壁厚(TN-V 口面接管): ' + bad.slice(0, 8).join(' '));
});

/* ============ 480² 抽样 cell-exact 与走通(四档同构锚随 ADV_O 平移不漂) ============ */

test('480² 抽样 cell-exact: E4 表/灯房/车场/J2 随 o=160 平移逐格落位', () => {
  const w = newW(480);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  assert.deepStrictEqual(o, {x: 160, z: 160}, '480² o=160');
  const bad = [];
  for (const [cx, cy, cz] of [[100, 10, 52], [100, 12, 52], [107, 13, 52],
    [122, 13, 55], [116, 13, 47], [80, 13, 52], [58, 3, 35], [9, 12, 52]]) {
    /* 12 道具段后: 抽样格=空气或道具段合法落位(乙类适配 2026-12-01) */
    const v = g(cx + o.x, cy, cz + o.z);
    if (v !== 0 && !t12PropCell(cx, cy, cz, v)) bad.push(cx + ',' + cy + ',' + cz);
  }
  assert.ok(bad.length === 0,
      '480² 抽样(E4 坑底段/灯房coal/车场/J2/E1西门/灯房iron, 12 起含道具段合法落位): ' + bad.join(' '));
  const solid = [];
  for (const [cx, cy, cz] of [[122, 13, 51], [9, 12, 48]]) {
    /* 门洞 12 起装门扇(64/65, S-U16): 掏空气或门扇均合规(乙类适配) */
    const v = g(cx + o.x, cy, cz + o.z);
    if (v !== 0 && v !== 64 && v !== 65) solid.push(cx + ',' + cy + ',' + cz + ' v=' + v);
  }
  assert.ok(solid.length === 0,
      '支架门口翻面(T-FOR-11 批 B 掏门洞; 12 起门扇合法落位): ' + solid.join(' '));
});

test('480² 走通抽样: TN-C 经 E4 到 J2 与北环巷环路(真世界差分列 BFS)', () => {
  const o = newW(480).run('ADV_O');
  const world = carveCols(newW(480), diffCells(newW(480), oldW(480).cells(), newW(480).cells()));
  const cols = new Map(); /* 换内容坐标喂给申报表 BFS */
  for (const [k, col] of world) {
    const [wx, wz] = k.split(',').map(Number);
    cols.set((wx - o.x) + ',' + (wz - o.z), col);
  }
  const e4 = P.advU10Walkable(cols, [[110, 51], [110, 52], [110, 53]], [[84, 51], [84, 53]],
      (x, z) => P.advU10InFp(x, z, [83, 51, 111, 53]));
  assert.ok(e4.ok, '480² E4 走通(真世界差分列): ' + e4.why);
  const ring = P.advU10Walkable(cols, [[112, 37]], [[123, 37]],
      (x, z) => x >= 112 && x <= 123 && z >= 37 && z <= 43);
  assert.ok(ring.ok, '480² 北环巷环路走通(真世界差分列): ' + ring.why);
});
