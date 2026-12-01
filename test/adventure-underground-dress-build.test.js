'use strict';
/* U 地下批 B 建场专题(T-FOR-11, P0-6/R-U01/R-U05/R-U11) — 不对应单一模块
   (命名偏差登记, 先例 test/adventure-underground-build.test.js /
   test/adventure-loot-build.test.js): 跨 js/adventure-underground-core.js
   (批 B 实体化: advBuildUndergroundDress 总装+advBuildAdit 标准平硐件×2+
   advGuaranteeOre/advVein)与 js/adventure-core.js(ADV_ORES[].p 密度回填)
   的真实世界面; 桩世界单元面在同名单测(test/adventure-underground-core.test.js
   T-FOR-11 段), 两面不重复。
   票面验收(impl-plan §B.3 :273-277 + 建场共同验收四件 + §C E-9/E-10):
   建场四件 ① 160² 快照随票重定基线附差分比对——git show 基线 4129e0e(集成
     tip, 含 09 骨架+10 掏洞+17/18/05/08 全部成果)旧源码(本票动的两 js 文件)
     装第二个 vm 建场, 断言新旧差异格非空且 ⊆(本票申报足迹 ∪ p 回填矿石域)——
     p 回填(0.012/0.0035/0.0035/0.002 → 0.005/0.0016/0.0012/0.0006)的差异面是
     全图散布矿减簇(主稿 §3.2.1 新口径), 不可能收进矩形足迹, 判据 = 差异格
     属「矿石域封闭转移」(旧值与新值 ∈ {石头3, 四矿 36..39})且四矿总数严格
     递减; 足迹矩形 = T11_FP 六域(硐道×2/TN-V/金腔/富脉×2, 单一同源表)。
   ② 越界写哨兵零命中(160²/240²/480² 新旧各跑);
   ③ advBuildWorld 480² 耗时 ≤ 基线 1.5x+100ms(先例口径), FR-U 占比单列 =
     FR-U-DRESS-TIME: U 批 B 段占 480² 建场 ≤25%(T-FOR-10 FR-U-BUILD-TIME-U
     同款口径, 读数进回执);
   ④ 树叶件过真清扫器 CascadeCore.cascadeSweep 零移除(本票只掏不加道具件,
     落矿全经 advTryOre 镶石头, 地板补石实心——零悬空件引入)。
   专项: 保底矿探针 FR-ORE-GUARANTEE-COAL/IRON = 12/8(U稿 B.1 :163/:204 显式
     候选表); 富脉探针 FR-U-VEIN-COAL ≥40 / FR-U-VEIN-IRON ≥30(U稿 B.15
     表 2); 金腔-E 金 6~10(B.4 :272); q9/q11/q15 任务链 160² 可完成探针;
     E-9 钻种子 y 带 [0,5] 不改 + 读数进回执; E-10 零变化基线在
     test/adventure-mode.test.js(壳缝); 支架门口×2 与 TN-V keep 翻面;
     E-8 小档裁剪(160² 铁硐与 U-02 富脉域落西带足迹=不生成, 240² 起全量);
     loot 占位行坐标系校准(U-01-C1/U-02-C1, 06 登记+09 junction-registry
     头注提示的对表义务在本票兑现)。
   装具: test/helpers/sized-world.js({size} 显式钉档; 旧世界 = 缺省清单 +
   git show 基线覆盖本票动的两 js 文件——loot-registry 校准零建场效果不进
   差分覆盖)。快照重定基线: W1-00 SNAP_160.home 随票重登记
   (test/adventure-core.test.js, 沿革链在彼处续); 本测 oldWorld.hash 交叉
   核对 = 43bad3a5(三票合并态=本票施工基线实跑值)。各档新旧世界按档
   记忆化(每档至多建两次)。 */
const test = require('node:test');
const assert = require('node:assert');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const CascadeCore = require('../js/cascade-core.js');

const ROOT = require('node:path').join(__dirname, '..');
const t15 = require('./helpers/t15-spec-tables.js'); /* T-FOR-15 路网面豁免(合并态
    旧世界其余文件含 paths-core 实体, 路网面入差分, fbadc47 同款单源) */
const t13 = require('./helpers/t13-spec-tables.js'); /* T-FOR-13 家区包络(同上,
    旧世界其余文件含 k-core 家区件, fbadc47 单源) */
const t14 = require('./helpers/t14-spec-tables.js'); /* 〔T-FOR-14 修测批二〕差分并集扩 T14 支 */

const t16 = require('./helpers/t16-spec-tables.js'); /* T-FOR-16 簇足迹单源(480 差分
    面支与远圈回撤豁免, 返工适配 2026-12-01) */
const t12 = require('./helpers/t12-spec-tables.js'); /* T-FOR-12 道具段(乙类
    适配 2026-12-01: 差分足迹并集扩展 + 道具 id 域, 单源表; 二轮合并支并支
    纯加法, 14/16 支与 12 支各 y 门独立不混) */
/* T12 道具 id 域(T-FOR-12 乙类适配): 差分判据「固体→空气/矿石」扩
   「→道具段合法落位」(域内 y[2,24]); 单源 = t12-spec-tables.js */
const T12_PROP_IDS = [4, 5, 6, 14, 19, 31, 34, 36, 37, 46, 47, 48, 64, 65, 70, 72,
  82, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 100];
function t12PropCell(x, y, z, id) {
  return y >= 2 && y <= 24 && t12.inT12Fp(x, z) && T12_PROP_IDS.indexOf(id) >= 0;
}
function t12PropId(id) {
  return T12_PROP_IDS.indexOf(id) >= 0;
}
/* 差分基线: 2ba9b01 = 集成 tip(T-FOR-10-R3 金腔层位修复已并; 09 骨架+10 掏洞+
   17/18/05/08 全部成果; 批 B 未实体化、p 未回填)——旧世界 = 该态覆盖本票动的
   两 js 文件, 差异格恰为本票(R3 的金腔层位格已在基线内, 不入本票差分)。
   经理追令: 本票开工时 git merge feat/forest-redesign 纳入 G1 修复, 基座随
   之上移(金腔壁矿段按 [4,6] 系新层位落位)。 */
const BASE = '2ba9b0112014d864ae15bacbdcc91a9edab1f339';
/* 交叉核对锁随并前滚(票 CHANGED 面演化=移锁, 515b3f6 先例, 实跑取值):
   旧世界 = 2ba9b01 覆盖 core/underground-core × 工作树其余——11 面全在被覆盖
   两文件(不入旧世界), 15 路网与 13 家区在「其余文件」面(入旧世界)。沿革:
   2541aa0e = R3 单票基线态; a5cd29c6 = 15+13 并入混合态实跑(合并 commit 留证);
   de0c824e = 14 并入混合态实跑(修测批二 2026-12-01: 14 动 adventure-core
   即移此混合态锁值, 同 15/13/11 先例; 差分本体不受影响——新旧世界共享
   underground-core 面, T14 支已并差分判据); 16 并入二轮 merge 复核同值
   (2026-12-01: far 槽仅 480 档武装、grove 面 480 专项, 16 零 160² 面故
   旧世界 160² 混合态锁值不变, 实跑确认)。
   差异判据同步并 t15 路网面 + t13 家区包络支 + t14 六矩形支 + t16 簇足迹
   与远圈回撤支(480 段)。 */
const BASE_HASH_160 = 'de0c824e98cf73d6c4f8f88ef880761c85ea1ae114e1f53c1678b59845828503';
const CHANGED = ['js/adventure-core.js', 'js/adventure-underground-core.js'];

function oldSources() {
  const src = {};
  for (const f of CHANGED) {
    src[f] = execSync('git show ' + BASE + ':' + f,
        {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
  }
  return src;
}

/* 本票申报足迹(内容坐标 = 480 世界系减 160; 与同名单测 T11_FP 同表语义):
   硐道件含两壁保底矿带, 金腔含腔壁一圈, 富脉域 = 矿场壁面带(U稿 B.15 表 2) */
const T11_FP = {
  aditCoal: [105, 51, 123, 54], /* U稿 B.1 :183-186 敞槽+下坡 z52..53 + 两壁 z51/z54 */
  aditIron: [8, 48, 25, 51], /* U稿 B.1 :196-200 敞槽+下坡 z49..50 + 两壁 z48/z51 */
  tnv: [59, 33, 63, 38], /* U稿 B.4 :284 x[219,223]z[193,198] 减 160 */
  gold: [66, 32, 71, 37], /* U稿 B.4 :288 金腔-E + 开口行 + 壁一圈 */
  veinU01: [109, 36, 126, 51], /* U稿 B.2 :213/:216 车场/北环巷/东坡壁面带 */
  veinU02: [0, 40, 17, 47], /* U稿 B.3 :243/:246 车场/两坡/西掌子面壁面带 */
};
function inT11Fp(cx, cz) {
  for (const k of Object.keys(T11_FP)) {
    const f = T11_FP[k];
    if (cx >= f[0] && cx <= f[2] && cz >= f[1] && cz <= f[3]) return k;
  }
  return null;
}
/* p 回填矿石域: 差异格旧值与新值都 ∈ {石头, 四矿} = 散布减簇的封闭转移 */
const STONE = 3;
const ORE_IDS = [36, 37, 38, 39]; /* B_COAL/IRON/GOLD/DIAMOND_ORE(config.js :432) */
const ORE_SET = [STONE].concat(ORE_IDS);
const inOreDomain = (a, b) => ORE_SET.indexOf(a) >= 0 && ORE_SET.indexOf(b) >= 0;

/* T-FOR-16 远圈密度回撤豁免(判据思路同 adventure-grove-build 的
   makeRetractJudge, 红方修测 2026-12-01 根干柱带归属): 差异格旧值 ∈ {5,7}
   且新值出 {5,7}, 且 ±2 邻域存在旧世界原木干柱、该柱列 advNewlandBand ===
   far——远圈散布树整棵回撤(ADV_NEWLAND.tree.far 0.0008→0.0004 密度槽)的
   合法效应; 柱列判据带缓存(每列一次 vm 往返) */
function makeFarRetractJudge(oldWorld) {
  const a = oldWorld.cells();
  const W = oldWorld.W;
  const D = oldWorld.D;
  const at = (x, y, z) => a[(y * D + z) * W + x];
  const colCache = {};
  return function isFarRetract(x, y, z, oc, nc) {
    if (!((oc === 5 || oc === 7) && nc !== 5 && nc !== 7)) return false;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const cx = x + dx;
        const cz = z + dz;
        const key = cx + ',' + cz;
        if (!(key in colCache)) {
          let band = null;
          for (let yy = 20; yy <= 45; yy++) {
            if (at(cx, yy, cz) === 5) {
              band = oldWorld.run('advNewlandBand(' + cx + ',' + cz + ')');
              break;
            }
          }
          colCache[key] = band;
        }
        if (colCache[key] === 'far') return true;
      }
    }
    return false;
  };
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

/* 世界格快照读格(宿主域 Buffer 解码) */
function snapGrid(w) {
  const buf = w.cells();
  return (x, y, z) => buf[(y * w.D + z) * w.W + x];
}
/* 差异格坐标清单(两 Buffer 逐字节) */
function diffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push([x, y, z, a[i], b[i]]);
    }
  }
  return out;
}
function oreCounts(buf) {
  const c = {36: 0, 37: 0, 38: 0, 39: 0};
  for (let i = 0; i < buf.length; i++) if (c[buf[i]] !== undefined) c[buf[i]]++;
  return c;
}
/* 可见矿: 矿石格且六邻至少一格「通视」(壁面可见口径, U稿 B.1 标准平硐件 2)。
   红方修测(2026-12-01, T-FOR-12 乙类): 邻格为非遮挡件(thin 贴地薄块/
   solid:false/pane——12 起硐道轨道/火把等)不遮挡眼高壁矿的可见面, 仍算
   可见; 遮挡判据走 BLOCKS 字段缓存, 探针保真度修正不改判据阈值 */
const T12_OCCLUDES = new Map();
function occludesAt(w, id) {
  if (id === 0) return false;
  if (T12_OCCLUDES.has(id)) return T12_OCCLUDES.get(id);
  const b = w.run('BLOCKS[' + id + ']') || {};
  const v = !(b.thin != null || b.solid === false || b.pane === true);
  T12_OCCLUDES.set(id, v);
  return v;
}
function visibleCount(w, g, id, fp, yLo, yHi) {
  const o = w.run('ADV_O');
  let n = 0;
  for (let cx = fp[0]; cx <= fp[2]; cx++) {
    for (let cz = fp[1]; cz <= fp[3]; cz++) {
      for (let y = yLo; y <= yHi; y++) {
        const x = cx + o.x;
        const z = cz + o.z;
        if (g(x, y, z) !== id) continue;
        const air = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
          !occludesAt(w, g(x + dx, y, z + dz))) ||
          !occludesAt(w, g(x, y + 1, z)) || !occludesAt(w, g(x, y - 1, z));
        if (air) n++;
      }
    }
  }
  return n;
}
/* 域内矿石白名单覆盖(advTryOre 唯一写方块口 → advOreSpots 全收录) */
function whitelistSet(w) {
  return new Set(w.run('advOreSpots').map((s) => s.x + ',' + s.y + ',' + s.z));
}

/* ============ 建场① 差分比对(160² 随票重定基线的依据) ============ */

test('建场① 差分 160²: 基线 vs 本票, 差异 ⊆(申报足迹 ∪ p 回填矿石域 ∪ T15 路网面 ∪ T13 家区包络)且四矿严格递减', () => {
  const ow = oldW(160);
  assert.strictEqual(ow.hash(), BASE_HASH_160,
      '旧世界哈希 = 2ba9b01 覆盖两文件 × 工作树其余(15+13 并入混合态)实跑值(差分锚)');
  const nw = newW(160);
  const a = ow.cells();
  const b = nw.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(nw, a, b);
  assert.ok(diff.length > 0, '批 B 实体化+p 回填必须改 160² 世界');
  /* 合并态其余文件面: 15 路网与 13 家区在旧世界与新世界落地形态不同源
     (旧 core=2ba9b01 无 15/13 挂点, 挂点面整体入差分), fbadc47 同款单源豁免 */
  const rects15 = t15.footprintRects({x: 0, z: 0});
  const rects13 = t13.footprintRects(nw.run('ADV_O'));
  const rects14 = t14.footprintRects({x: 0, z: 0}); /* 〔T-FOR-14 修测批二〕T14 支 */
  const outside = [];
  const offDomain = [];
  for (const [x, y, z, va, vb] of diff) {
    /* T-FOR-12 乙类适配(2026-12-01): 道具段差异格 = T12_FP 十二域内道具落位
       (160² 钉档 o=0, 世界=内容书写值; 二轮合并支并支: 14 支并加不混 12 支) */
    const inT12 = y >= 2 && y <= 24 && t12.inT12Fp(x, z) && t12PropId(vb);
    const inFp = inT11Fp(x, z) !== null || inT12;
    const inOther = t15.inRects(rects15, x, y, z) || t13.inRects(rects13, x, y, z) ||
        t14.inRects(rects14, x, y, z);
    if (!inFp && !inOreDomain(va, vb) && !inOther) outside.push(x + ',' + y + ',' + z);
    /* 足迹内差异(掏段 stone→air 等)随票申报; 足迹外只许矿石域封闭转移(裁决修测 A:
       原收集漏足迹过滤, 掏段格必入榜与消息自相矛盾) */
    if (!inFp && !inOreDomain(va, vb) && !inOther) {
      offDomain.push(x + ',' + y + ',' + z + ':' + va + '->' + vb);
    }
  }
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改): Node 24 的
      deepStrictEqual(大数组, []) 失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB) */
  assert.strictEqual(outside.length, 0,
      '差异格 ⊆(T11_FP 六域 ∪ 矿石域 ∪ T15 路网面 ∪ T13 家区包络 ∪ T14 六矩形 ∪ T12 十二域道具落位): 足迹外=' +
      outside.slice(0, 8).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  assert.strictEqual(offDomain.length, 0,
      '足迹外差异全部矿石域封闭转移(挖方 0 不得出现在足迹外): ' +
      offDomain.slice(0, 8).join(' '));
  const ca = oreCounts(a);
  const cb = oreCounts(b);
  const names = {36: '煤', 37: '铁', 38: '金', 39: '钻'};
  for (const id of ORE_IDS) {
    assert.ok(cb[id] < ca[id],
        'p 回填方向: ' + names[id] + ' 严格递减 ' + ca[id] + '→' + cb[id] +
        '(主稿 §3.2.1 新口径)');
  }
  /* 差分零触穴室: CAVE 禁入矩形(内容 [59,8,64,32])内零「掏方/落矿」差异格——
     p 回填的散布减簇全图可达(含洞穴体内, 裁决修测: 矿石域封闭转移放行),
     掏方(新空气)与落矿(新矿石)仍零触穴室 */
  const caveHits = diff.filter(([x, y, z, va, vb]) =>
    x >= 59 && x <= 64 && z >= 8 && z <= 32 && !inOreDomain(va, vb));
  assert.strictEqual(caveHits.length, 0,
      'TN-V 不进穴室(z≤32 零掏零矿): ' + caveHits.slice(0, 6).join(' '));
});

test('建场① 差分 480²: 差异 ⊆(足迹世界像 ∪ 矿石域 ∪ T15 路网面 ∪ T13 家区包络)且四矿严格递减(480 全域生成)', () => {
  const ow = oldW(480);
  const nw = newW(480);
  const a = ow.cells();
  const b = nw.cells();
  const diff = diffCells(nw, a, b);
  assert.ok(diff.length > 0, '480² 批 B 必须生效(铁硐/U-02 富脉域 240² 起生成)');
  const o = nw.run('ADV_O');
  const rects15 = t15.footprintRects(o);
  const rects13 = t13.footprintRects(o);
  const rects14 = t14.footprintRects(o); /* 〔T-FOR-14 修测批二〕T14 支 */

  /* T-FOR-16 面支(返工适配 2026-12-01, fbadc47「六支并存」同先例): 簇足迹
     (t16 单源, 世界坐标随 o 派生) ∪ 远圈密度回撤域(簇建场与 tree.far
     0.0004 只在 480 生产档武装; 面溢入=判据加豁免支, 非基线前滚) */
  const rects16 = t16.footprintRects(o);
  const isFarRetract16 = makeFarRetractJudge(ow);
  const outside = [];
  for (const [x, y, z, va, vb] of diff) {
    /* T-FOR-12 乙类适配(2026-12-01): 道具段差异格 = T12_FP 十二域世界像内道具落位
       (二轮合并支并支: 14 六矩形+16 簇足迹+远圈回撤与 12 支各 y 门独立不混) */
    const inT12 = y >= 2 && y <= 24 && t12.inT12Fp(x - o.x, z - o.z) && t12PropId(vb);
    if (!inT11Fp(x - o.x, z - o.z) && !inT12 && !inOreDomain(va, vb) &&
        !t15.inRects(rects15, x, y, z) && !t13.inRects(rects13, x, y, z) &&
        !t14.inRects(rects14, x, y, z) &&
        !t16.inRects(rects16, x, y, z) && !isFarRetract16(x, y, z, va, vb)) {
      outside.push(x + ',' + y + ',' + z + ':' + va + '->' + vb);
    }
  }
  assert.strictEqual(outside.length, 0,
      '480² 差异格 ⊆(足迹世界像 ∪ 矿石域 ∪ T15 路网面 ∪ T13 家区包络 ∪ T14 六矩形 ∪ T16 簇足迹 ∪ 远圈回撤域 ∪ T12 十二域道具落位): 足迹外=' +
      outside.slice(0, 8).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  const ca = oreCounts(a);
  const cb = oreCounts(b);
  for (const id of ORE_IDS) {
    assert.ok(cb[id] < ca[id],
        'p 回填方向 480²: ' + id + ' 号矿 ' + ca[id] + '→' + cb[id]);
  }
});

/* ============ 建场② 哨兵 + 建场③ 耗时 + FR-U-DRESS-TIME ============ */

test('建场② 哨兵: 160²/240²/480² 新旧世界越界写零命中', () => {
  for (const size of [160, 240, 480]) {
    assert.strictEqual(oldW(size).oob().length, 0, size + '² 旧世界越界写哨兵零命中');
    assert.strictEqual(newW(size).oob().length, 0, size + '² 新世界越界写哨兵零命中');
  }
});

test('建场③ 耗时 480²: 新 ≤ 旧×1.5+100ms; FR-U-DRESS-TIME: 批 B 段占比 ≤25%(读数进回执)', () => {
  const tOld = buildMs(480, true);
  const tNew = buildMs(480, false);
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + tOld + 'ms new=' + tNew + 'ms');
  const tmp = mkSizedWorld({size: 480});
  tmp.build('home');
  tmp.run('world.clear()');
  const tc = Date.now();
  tmp.run('advBuildUndergroundDress()');
  const tDress = Date.now() - tc;
  assert.ok(tDress <= tNew * 0.25,
      'FR-U-DRESS-TIME: U 批 B 段 ' + tDress + 'ms 超现网 480² 建场 ' +
      tNew + 'ms 的 25%');
});

/* ============ 建场④ 清扫器 ============ */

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
      '批 B 只掏不加道具件+矿镶石头+地板补石: 真清扫器零移除');
});

/* ============ E-8 小档裁剪(§C E-8: 铁硐与 U-02 富脉域落西带足迹) ============ */

test('E-8 160²: 铁硐与 U-02 富脉域落西带足迹不生成(整件门), 240² 起全量生成', () => {
  const g160 = snapGrid(newW(160));
  const o160 = newW(160).run('ADV_O');
  assert.deepStrictEqual(o160, {x: 0, z: 0}, '160² 钉档 o=0');
  assert.notStrictEqual(g160(16 + o160.x, 15, 49 + o160.z), 0,
      '铁硐下坡段 (16,15,49)content 不掏(160² 西带裁)');
  assert.notStrictEqual(g160(9 + o160.x, 12, 48 + o160.z), 0,
      '铁硐支架门洞 (9,12,48) 不掏(160²)');
  /* 12 道具段后: 放行照掏格=掏空气或道具段合法落位(乙类适配 2026-12-01) */
  const v110 = g160(110, 19, 52);
  assert.ok(v110 === 0 || t12PropCell(110, 19, 52, v110),
      '煤硐放行照掏: (110,19,52)content=' + v110);
  assert.strictEqual(g160(61, 3, 36), 0, 'TN-V 放行照掏: (61,3,36)content');
  const g240 = snapGrid(newW(240));
  const o240 = newW(240).run('ADV_O');
  assert.deepStrictEqual(o240, {x: 40, z: 40}, '240² o=40');
  for (const [cx, cy, cz, tag] of [[16, 15, 49, '铁硐下坡'], [9, 12, 48, '铁硐门洞'],
    [10, 12, 49, '铁硐下坡西端'], [61, 3, 36, 'TN-V'], [68, 5, 34, '金腔(R3 层位 [5,6])']]) {
    /* 铁硐门洞 12 起装门扇(64/65, S-U16): 掏空气或门扇均合规(乙类适配) */
    const v = g240(cx + o240.x, cy, cz + o240.z);
    const doorOk = tag === '铁硐门洞' && (v === 64 || v === 65);
    assert.ok(v === 0 || doorOk || t12PropCell(cx, cy, cz, v),
        tag + ' 240² 生成: (' + cx + ',' + cy + ',' + cz + ')content v=' + v);
  }
});

/* ============ keep 翻面(世界级; 桩级在同名单测) ============ */

test('keep 翻面: 支架门口×2/TN-V 样点/北口行随档翻空气, 非本票钉恒实心', () => {
  const g160 = snapGrid(newW(160));
  const o0 = newW(160).run('ADV_O'); /* {0,0} */
  /* 160²: 煤硐门洞+TN-V 两钉翻面; 铁硐门洞被 E-8 裁(240² 翻)——12 道具段
     实体化后: 门洞内门扇(64/65)与 TN-V 家向石尖格合法落位(乙类适配 2026-12-01) */
  for (const y of [13, 14]) {
    const v = g160(122 + o0.x, y, 51 + o0.z);
    assert.ok(v === 0 || v === 64 || v === 65, '支架门煤翻面/装门 (122,' + y + ',51) v=' + v);
  }
  for (const y of [3, 4, 5]) {
    const v = g160(61 + o0.x, y, 34 + o0.z);
    assert.ok(v === 0 || t12PropCell(61, y, 34, v), 'TN-V 样点翻面 (61,' + y + ',34) v=' + v);
  }
  for (let x = 60; x <= 62; x++) {
    for (let y = 2; y <= 4; y++) {
      assert.strictEqual(g160(x + o0.x, y, 33 + o0.z), 0, 'TN-V 北口行翻面 (' + x + ',' + y + ',33)');
    }
  }
  assert.notStrictEqual(g160(9 + o0.x, 12, 48 + o0.z), 0,
      '支架门铁 160² 不翻(E-8 裁, keep 守住)');
  const g240 = snapGrid(newW(240));
  const o4 = newW(240).run('ADV_O');
  for (const y of [12, 13]) {
    const v = g240(9 + o4.x, y, 48 + o4.z);
    assert.ok(v === 0 || v === 64 || v === 65, '支架门铁翻面/装门 240² (9,' + y + ',48) v=' + v);
  }
  /* 非本票 keep: 西南角西径口(P1)/P2 北径预留口(12 封墙)/车场南墙行 */
  for (const [size, g, o] of [[160, g160, o0], [240, g240, o4]]) {
    for (const [cx, cy, cz, tag] of [[6, 11, 47, '西南角西径口'], [116, 10, 35, 'P2 北径预留口'],
      [112, 13, 51, '车场南墙行西端'], [121, 15, 51, '车场南墙行东端']]) {
      assert.notStrictEqual(g(cx + o.x, cy, cz + o.z), 0,
          size + '² 非本票钉保持实心: ' + tag);
    }
  }
});

/* ============ 保底矿与富脉探针(FR-ORE-GUARANTEE-* / FR-U-VEIN-*) ============ */

test('FR-ORE-GUARANTEE-COAL: 160²/480² 煤硐两壁可见煤 ≥12(U稿 B.1 :163)', () => {
  for (const size of [160, 480]) {
    const w = newW(size);
    const n = visibleCount(w, snapGrid(w), 36, T11_FP.aditCoal, 12, 20);
    assert.ok(n >= 12, size + '² FR-ORE-GUARANTEE-COAL ≥12: 实 ' + n);
  }
});

test('FR-ORE-GUARANTEE-IRON: 240²/480² 铁硐两壁可见铁 ≥8(U稿 B.1 :163/:204)', () => {
  for (const size of [240, 480]) {
    const w = newW(size);
    const n = visibleCount(w, snapGrid(w), 37, T11_FP.aditIron, 6, 16);
    assert.ok(n >= 8, size + '² FR-ORE-GUARANTEE-IRON ≥8: 实 ' + n);
  }
});

test('FR-U-VEIN-COAL: 160²/480² U-01 车场·北环巷·东坡壁面可见煤 ≥40, y12~15(U稿 B.15 表 2)', () => {
  for (const size of [160, 480]) {
    const w = newW(size);
    const g = snapGrid(w);
    const n = visibleCount(w, g, 36, T11_FP.veinU01, 12, 15);
    assert.ok(n >= 40, size + '² FR-U-VEIN-COAL ≥40: 实 ' + n);
    /* 带红线: 富脉煤不越煤带(全图 y 带锁在本域复核) */
    const o = w.run('ADV_O');
    let off = 0;
    for (let cx = T11_FP.veinU01[0]; cx <= T11_FP.veinU01[2]; cx++) {
      for (let cz = T11_FP.veinU01[1]; cz <= T11_FP.veinU01[3]; cz++) {
        for (let y = 0; y < w.H; y++) {
          if (g(cx + o.x, y, cz + o.z) === 36 && (y < 12 || y > 20)) off++;
        }
      }
    }
    assert.strictEqual(off, 0, '域内煤全部在煤带 y12~20');
  }
});

test('FR-U-VEIN-IRON: 240²/480² U-02 车场·两坡·西掌子面壁面可见铁 ≥30, y9~13', () => {
  for (const size of [240, 480]) {
    const w = newW(size);
    const n = visibleCount(w, snapGrid(w), 37, T11_FP.veinU02, 9, 13);
    assert.ok(n >= 30, size + '² FR-U-VEIN-IRON ≥30: 实 ' + n);
  }
});

test('金腔-E: 160²/480² 腔壁金 6~10 且全邻腔空气(U稿 B.4 :272)', () => {
  for (const size of [160, 480]) {
    const w = newW(size);
    const g = snapGrid(w);
    const o = w.run('ADV_O');
    /* 层位按 T-FOR-10-R3 修复后规格(U稿 B.4 :288 与 E3 路面共面): 腔空气
       [FLOORS[i], FLOORS[i]+1], FLOORS=[4,5,5,6]; R3 并入前本测红(经理追令
       口径: 期望按规格写) */
    const FLOORS = [4, 5, 5, 6];
    const gold = [];
    const seen = new Set();
    for (let i = 0; i < 4; i++) {
      const cx = 67 + i;
      for (let cz = 33; cz <= 36; cz++) {
        for (const [wx, wz] of [[cx - 1, cz], [cx + 1, cz], [cx, cz - 1], [cx, cz + 1]]) {
          for (let y = FLOORS[i]; y <= FLOORS[i] + 1; y++) {
            const key = wx + ',' + y + ',' + wz;
            if (seen.has(key)) continue;
            if (g(wx + o.x, y, wz + o.z) === 38) {
              seen.add(key);
              gold.push([wx, y, wz]);
            }
          }
        }
      }
    }
    assert.ok(gold.length >= 6 && gold.length <= 10,
        size + '² 金腔-E 腔壁金 6~10: 实 ' + gold.length);
    const air = (x, y, z) => g(x + o.x, y, z + o.z) === 0;
    for (const [cx, y, cz] of gold) {
      const touching = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
        air(cx + dx, y, cz + dz)) || air(cx, y + 1, cz) || air(cx, y - 1, cz);
      assert.ok(touching, '金块邻腔空气 @' + cx + ',' + y + ',' + cz + '(' + size + '²)');
    }
  }
});

test('advTryOre 唯一写口: 本票六域内全部矿格都在 advOreSpots 白名单(生态恢复 C 通道)', () => {
  for (const size of [160, 480]) {
    const w = newW(size);
    const g = snapGrid(w);
    const o = w.run('ADV_O');
    const spots = whitelistSet(w);
    /* 〔T-FOR-15 合并态豁免〕路碑顶格矿块(15 指路设计: SIGNS topId ∈ 四矿,
       结构件直写不记账, 与下界基座同款互锁红线)落在铁硐域内 (15,48)——
       不属矿藏不入生态恢复账, 按碑位内容坐标豁免(合并态实跑恰 1 格) */
    const signOreCells = new Set(t15.SIGNS.filter((s) => s[2] >= 36 && s[2] <= 39)
        .map((s) => (s[0] + o.x) + ',' + (s[1] + o.z)));
    const missing = [];
    for (const k of Object.keys(T11_FP)) {
      const f = T11_FP[k];
      for (let cx = f[0]; cx <= f[2]; cx++) {
        for (let cz = f[1]; cz <= f[3]; cz++) {
          for (let y = 0; y < w.H; y++) {
            if (g(cx + o.x, y, cz + o.z) >= 36 && g(cx + o.x, y, cz + o.z) <= 39) {
              const key = (cx + o.x) + ',' + y + ',' + (cz + o.z);
              if (!spots.has(key) && !signOreCells.has((cx + o.x) + ',' + (cz + o.z))) {
                missing.push(k + '@' + key);
              }
            }
          }
        }
      }
    }
    assert.ok(missing.length === 0,
        size + '² 域内矿格全在白名单(含散布矿: 散布亦经 advTryOre; T15 路碑矿顶格豁免): ' +
        missing.slice(0, 8).join(' '));
  }
});

/* ============ E-9 读数 + ADV_ORES 回填逐值 ============ */

test('E-9 读数: 160²/480² 钻块总数与 y0 占比(回执用), y 带 [0,5] 不改', () => {
  const readDia = (size) => {
    const w = newW(size);
    const buf = w.cells();
    let total = 0;
    let y0 = 0;
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] === 39) {
        total++;
        const x = i % w.W;
        const t = (i - x) / w.W;
        const z = t % w.D;
        const y = (t - z) / w.D;
        if (y === 0) y0++;
        if (y > 5) assert.fail('钻越带 @' + x + ',' + y + ',' + z + '(' + size + '²)');
      }
    }
    return {total, y0};
  };
  const r160 = readDia(160);
  const r480 = readDia(480);
  assert.ok(r160.total > 0 && r480.total > 0, '钻存在(读数锚)');
  /* 读数留痕(回执引用本断言消息) */
  assert.ok(true, 'E-9 读数: 160² 钻 ' + r160.total + ' 块(y0 ' + r160.y0 +
      ' 占 ' + (r160.y0 / r160.total * 100).toFixed(1) + '%); 480² 钻 ' + r480.total +
      ' 块(y0 ' + r480.y0 + ' 占 ' + (r480.y0 / r480.total * 100).toFixed(1) + '%)');
});

test('ADV_ORES 回填逐值: p 四档=0.005/0.0016/0.0012/0.0006, y 带与簇体量一字不改(E-9)', () => {
  const ores = newW(160).run('ADV_ORES');
  assert.deepStrictEqual(ores.map((o) => o.p), [0.005, 0.0016, 0.0012, 0.0006],
      '四矿 p 回填(主稿 §3.2.1)');
  assert.deepStrictEqual(ores.map((o) => [o.yLo, o.yHi]),
      [[12, 20], [6, 16], [2, 10], [0, 5]],
      'y 带一字不改(E-9: 改 yLo 会让四档矿分布与快照全漂移)');
  assert.deepStrictEqual(ores.map((o) => [o.sizeLo, o.sizeHi]),
      [[4, 8], [3, 5], [2, 3], [1, 2]], '簇体量不改');
});

/* ============ q9/q11/q15 任务链 160² 可完成(票面验收专项) ============ */

test('q15 探针: 穴室保底 3 钻在位(160²/480²; TN-V 掏厅不得伤穴室)', () => {
  for (const size of [160, 480]) {
    const w = newW(size);
    const g = snapGrid(w);
    const o = w.run('ADV_O');
    let n = 0;
    for (let x = 57; x <= 65; x++) {
      for (let z = 28; z <= 32; z++) {
        for (let y = 0; y <= 6; y++) {
          if (g(x + o.x, y, z + o.z) === 39) n++;
        }
      }
    }
    assert.ok(n >= 3, size + '² q15 穴室保底钻 ≥3: 实 ' + n);
  }
});

test('q11 探针: 160² 铁坑壁裸露铁 ≥5(硐道被 E-8 裁时任务链经坑); q9 由 FR-COAL 探针承继', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const pits = w.run('ADV_PITS');
  assert.strictEqual(pits.length, 2, '两坑在册');
  let n = 0;
  for (const p of pits) {
    for (let dx = -p.r; dx <= p.r; dx++) {
      for (let dz = -p.r; dz <= p.r; dz++) {
        if (Math.hypot(dx, dz) > p.r) continue;
        for (let y = 0; y < w.H; y++) {
          if (g(p.cx + dx, y, p.cz + dz) === 37) n++;
        }
      }
    }
  }
  assert.ok(n >= 5, '160² 坑盘铁 ≥5(q11 铁×5 可完成): 实 ' + n);
});

/* ============ TN-V 口面与 A-CAVE-END 源码真值 ============ */

test('A-CAVE-END 源码真值: junction x2 = ADV_CAVE.x2+1(世界 223), TN-V 东缘不越源码东界', () => {
  const w = newW(160);
  const o160 = w.run('ADV_O');
  const row = w.run('ADV_JUNCTIONS.find((r) => r.id === "A-CAVE-END")');
  const cave = w.run('ADV_CAVE');
  assert.strictEqual(row.x2, cave.x2 + 1,
      '穴室东界以源码 223 为准(I.1 :1099 原注): ' + row.x2 + ' vs ' + (cave.x2 + 1));
  /* 世界值随档: 160² content 63 + o=0; 480² 世界 223(源码口径)——裁决修测 B:
     原断言把 480 世界字面钉在 160² 档上, 与上一行数学互斥 */
  assert.strictEqual(row.x2, 63 + o160.x, '160² 世界值 = 内容 63 + o');
  const big = newW(480);
  const ob480 = big.run('ADV_O');
  const row480 = big.run('ADV_JUNCTIONS.find((r) => r.id === "A-CAVE-END")');
  assert.strictEqual(row480.x2, 223, '480² 世界值 = 223(源码 ADV_CAVE.x2+1)');
  assert.strictEqual(63 + ob480.x, 223, '480² 档 o=160 复核 63+160=223');
  /* TN-V 厅东缘 content x63 = 源码东界: 厅体不越界进 x64——x64 列在 z33/34/38
     (y3..5)须保持实心; z35..37 是批 A E3 门洞行与走道带(64,36..37 为 E3A
     2 宽带体素化), 非本票面, 不在守卫内(裁决修测: 原守卫把批 A 带格误计入) */
  const g = snapGrid(w);
  for (const z of [33, 34, 38]) {
    for (let y = 3; y <= 5; y++) {
      assert.notStrictEqual(g(64, y, z), 0,
          'TN-V 东缘越源码东界 @64,' + y + ',' + z);
    }
  }
});

/* ============ 叠置留厚(E4×煤硐)与敞槽削平 ============ */

test('叠置留厚与敞槽: E4×煤硐叠置段实心 ≥2, 敞槽削平地板实心, 铁敞槽 240² 同构', () => {
  const g160 = snapGrid(newW(160));
  const bad = [];
  /* E4 与煤硐叠置段 x105..111: E4 空气顶 ≤15 与硐道空气底 ≥18 之间 y16..17 实心 */
  for (let x = 105; x <= 111; x++) {
    for (let z = 52; z <= 53; z++) {
      if (g160(x, 16, z) === 0 || g160(x, 17, z) === 0) {
        bad.push('叠置留厚@' + x + ',' + z + ' y16/17 未留实心');
      }
    }
  }
  /* 煤敞槽削平段: 空气 21~23 + 地板 y20 实心(削平: 坑石 y21~23 全去, 地板补石) */
  for (let x = 105; x <= 107; x++) {
    for (let z = 52; z <= 53; z++) {
      for (let y = 21; y <= 23; y++) {
        if (g160(x, y, z) !== 0) bad.push('敞槽缺掏@' + x + ',' + y + ',' + z);
      }
      if (g160(x, 20, z) === 0) bad.push('敞槽地板未补石@' + x + ',20,' + z);
    }
  }
  /* 铁敞槽 240² 同构: 空气 20~22 + 地板 y19 实心 */
  const w240 = newW(240);
  const g240 = snapGrid(w240);
  const o4 = w240.run('ADV_O');
  for (let x = 24; x <= 25; x++) {
    for (let z = 49; z <= 50; z++) {
      for (let y = 20; y <= 22; y++) {
        if (g240(x + o4.x, y, z + o4.z) !== 0) bad.push('铁敞槽缺掏@' + x + ',' + y + ',' + z);
      }
      if (g240(x + o4.x, 19, z + o4.z) === 0) bad.push('铁敞槽地板未补石@' + x + ',19,' + z);
    }
  }
  assert.ok(bad.length === 0, '叠置留厚/敞槽削平: ' + bad.slice(0, 10).join(' '));
});

/* ============ loot 占位行坐标系校准(06 登记+09 junction-registry 头注义务) ============ */

test('loot 校准: U-01-C1/U-02-C1 行改内容坐标书写(随 o 平移), 其余 U 行保持占位', () => {
  for (const size of [160, 240, 480]) {
    const w = newW(size);
    const o = w.run('ADV_O');
    const c1 = w.run('ADV_LOOT_CHESTS.find((r) => r.id === "U-01-C1")');
    const c2 = w.run('ADV_LOOT_CHESTS.find((r) => r.id === "U-02-C1")');
    assert.deepStrictEqual([c1.x, c1.y, c1.z], [124 + o.x, 13, 56 + o.z],
        size + '² U-01-C1 煤硐灯房(世界 284,13,216 减 160 = 124,13,56 + o)');
    assert.deepStrictEqual([c2.x, c2.y, c2.z], [8 + o.x, 12, 53 + o.z],
        size + '² U-02-C1 铁硐灯房(世界 168,12,213 减 160 = 8,12,53 + o)');
    assert.strictEqual(c1.type, 72, '箱型 72 不改');
    assert.strictEqual(c1.tier, 'T1', '档 T1 不改');
  }
});
