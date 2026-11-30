'use strict';
/* 真宝箱分档建场专题(T-FOR-06, R-01) — 不对应单一模块(命名偏差登记, 先例
   test/size-tiers.test.js): 跨 js/adventure-core.js(advBuildTower 望塔顶角箱
   51→72 换型 + advLootRegister 首个消费)与 js/adventure-loot-core /
   adventure-loot-registry(登记/取表/掷骰)的建场面, 三模块各同名单测不重复。
   建场工单共同验收(impl-plan §B.3, 本票动 160² 世界适用 ①②③):
   ① 160² 快照随票重定基线附差分比对——git show 基线 88ada82 旧源码装第二个
     vm 建场, 断言新旧差异格 ⊆ 申报足迹(望塔顶角一格, 内容坐标 (116,34,68));
   ② 越界写哨兵零命中(新旧两世界与 480² 各自跑);
   ③ advBuildWorld 480² 耗时新旧同装具对比, 1.5x 判据(开发机读数进回执,
     红线 FR-BUILD-TIME-MULT 2.0 的一半即停口径)。
   另载验收原文: 480² 建场后零 B_CHEST(51) 场景箱; 建场期登记→按位置取表→
   破坏计划全链; 未登记坐标回落现网两表(副本/体验馆零变化)。
   装具: test/helpers/sized-world.js(T-FOR-06 扩 opts.files/opts.sources 差分
   缝; 本文件显式清单带两新件, 红期模块未落地自动退化); 160²/480² 均 W4-00
   钉档走真解析器。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld, FILES} = require('./helpers/sized-world.js');

const ROOT = path.join(__dirname, '..');
const BASE = '88ada82f8a8d6f801d6983fdfd324c78ef79c392'; /* 集成 tip(票面基线) */
/* 申报足迹(唯格): 望塔顶角箱内容坐标 = ADV_TOWER(114,66) 东南角 (x2-1,z2-1)
   顶平台层 ADV_GROUND+10; 即 K 稿 E 节 480² 世界系 (276,34,228) 减 o=(160,160) */
const CHEST_AT = '116,34,68';
const SIG_T2 = ['bone:3', 'bow_item:1', 'iron_ingot:2']; /* T2 @rnd=0.999 支路 */
const SIG_LEGACY_SMALL = ['apple:10', 'sword_iron:1']; /* 旧小箱表(全保底) */
const SIG_LEGACY_BIG = ['apple:2', 'diamond:1', 'gold_ingot:1', 'gunpowder:3', 'iron_ingot:2'];
/* 旧大箱表 @rnd=0.999: 加成全不中 + diamond rare p=1 恒得 */

/* 本票装载清单: 缺省清单按 index.html 相对位插三件(loot-core 先于
   adventure-core, loot-registry 后于 adventure-core; paired-block-core 后于
   dims——破坏计划行表在本测件 vm 域登记链探针消费); 新件存在才装——红期
   自动退化为旧清单, 绿后自动纳管(差分旧世界恒用排除版清单)。 */
function lootInserted(f) {
  if (f === 'js/adventure-core.js') {
    return ['js/adventure-loot-core.js', f, 'js/adventure-loot-registry.js'];
  }
  if (f === 'js/adventure-dims-core.js') {
    return [f, 'js/paired-block-core.js'];
  }
  return [f];
}
const LOOT_FILES = FILES.filter((f) => f.indexOf('adventure-loot') < 0)
    .flatMap(lootInserted)
    .filter((f) => f.indexOf('adventure-loot') < 0 || fs.existsSync(path.join(ROOT, f)));
const OLD_FILES = FILES.filter((f) => f.indexOf('adventure-loot') < 0);

/* 差分覆盖: 本票动的三个 vm 装载件取基线旧源码(impl-plan §B.3 ① 口径) */
const CHANGED = ['js/adventure-core.js', 'js/adventure-dims-core.js', 'js/paired-block-core.js'];
function oldSources() {
  const src = {};
  for (const f of CHANGED) {
    src[f] = execSync('git show ' + BASE + ':' + f,
        {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
  }
  return src;
}

function countId(w, buf, id) {
  let n = 0;
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] === id) n++;
  }
  return n;
}
function cellOf(w, buf, x, y, z) {
  return buf[(y * w.D + z) * w.W + x];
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
      out.push(x + ',' + y + ',' + z);
    }
  }
  return out;
}
/* vm 域表达式: 小箱破坏计划经行注册表调用(透传缝的真实消费形); 大箱计划
   探针先 setBlockRaw 摆一对 71——D16 孤儿格 null 门(防 TNT 同拍双掷双掉)
   是产线正确语义, 探针位必须真有配对半才掷骰(裁定记录, 绿方回执 D3)。 */
const smallPlanSrc = (x, y, z) => '(() => { const read = (x, y, z) => ' +
  'worldCells[(y * WORLD_D + z) * WORLD_W + x];' +
  ' const p = advPairedBlockRows[0].plan(read, ' + x + ', ' + y + ', ' + z + ', ' +
  '{id: 72, rnd: () => 0.999});' +
  ' return p ? p.drops.map((d) => d.id + ":" + d.n).sort() : null; })()';
const bigPlanSrc = (x1, x2, y, z) => '(() => { const read = (x, y, z) => ' +
  'worldCells[(y * WORLD_D + z) * WORLD_W + x];' +
  ' setBlockRaw(' + x1 + ', ' + y + ', ' + z + ', 71); setBlockRaw(' + x2 + ', ' + y + ', ' + z + ', 71);' +
  ' const p = advPairedBlockRows[1].plan(read, ' + x1 + ', ' + y + ', ' + z + ', ' +
  '{id: 71, rnd: () => 0.999});' +
  ' return p ? p.drops.map((d) => d.id + ":" + d.n).sort() : null; })()';
const t2At = (x, y, z) => 'advLootRoll(() => 0.999, advLootTableAt(' + x + ', ' + y + ', ' + z +
  ', true)).map((d) => d.id + ":" + d.n).sort()';

/* ============ 换型与零违例(160² = 本票动的快照世界) ============ */

test('望塔顶角箱 51→72(K-13-C1): 160² 建场后顶角格=72, 全场零 B_CHEST(51), 越界哨兵零命中', () => {
  const w = mkSizedWorld({size: 160, files: LOOT_FILES});
  w.build('home');
  const buf = w.cells();
  assert.strictEqual(cellOf(w, buf, 116, 34, 68), 72,
      '顶角箱须换成 B_LOOT_CHEST_SMALL=72(K 稿 K-13-C1; PO 第 7 点禁储物箱作场景战利品)');
  assert.strictEqual(countId(w, buf, 51), 0, '建场后零 B_CHEST(51) 场景箱(现网唯一违例=望塔顶角)');
  assert.deepStrictEqual(w.oob(), [], '越界写哨兵零命中(建场②)');
});

/* ============ 建场期登记 → 按位置取表 → 破坏计划全链 ============ */

test('建场登记链: 顶角格取表=T2, 小/大箱破坏计划按位置掷档表, 未登记坐标回落旧表', () => {
  const w = mkSizedWorld({size: 160, files: LOOT_FILES});
  w.build('home');
  assert.deepStrictEqual(w.run(t2At(116, 34, 68)), SIG_T2,
      '建场后 (116,34,68) 命中 K-13-C1 取 T2(rnd 0.999 支路; 旧表是 sword_iron+apple)');
  assert.deepStrictEqual(w.run(smallPlanSrc(116, 34, 68)), SIG_T2,
      '小箱行表 plan 透传位置后按登记档掷(票: paired-block-core:79 一行透传)');
  /* K-10-C2 尚无建场件(随件后批落)——探针摆真 71 对后按 id 登记走大箱行表证明按位置取表 */
  assert.deepStrictEqual(w.run(
      'advLootRegister("K-10-C2"); ' + bigPlanSrc(97, 98, 19, 25)),
  ['bone_meal:6', 'boots_iron:1', 'diamond:1', 'gold_ingot:3'],
  '大箱行表 plan 按登记坐标掷 T3(双格箱触发半 (97,19,25); T3@0.999 支路)');
  assert.deepStrictEqual(w.run(smallPlanSrc(10, 25, 10)), SIG_LEGACY_SMALL,
      '未登记 72 回落 ADV_DEN_LOOT_SMALL(副本/体验馆零变化)');
  assert.deepStrictEqual(w.run(bigPlanSrc(10, 11, 25, 10)), SIG_LEGACY_BIG,
      '未登记 71 回落 ADV_DEN_LOOT(旧表逐值: diamond rare p=1 恒得)');
});

/* ============ 建场① 差分比对(160² 随票重定基线的依据) ============ */

const U10_PIECES = require('./helpers/underground-pieces.js').ADV_U_PIECES; /* T-FOR-10
    批 A 15 件申报表(内容坐标 fp=[x1,z1,x2,z2]; 单一权威引用) */

test('建场① 差分: 基线 88ada82 旧源码 vm 建场 vs 现网, 差异格 ⊆ 申报足迹并集(顶角格 ∪ 17 前庭 ∪ 18 K-09 六矩形 ∪ 10 批 A 十五件)且顶角格 51→72', () => {
  const oldW = mkSizedWorld({size: 160, files: OLD_FILES, sources: oldSources()});
  oldW.build('home');
  const newW = mkSizedWorld({size: 160, files: LOOT_FILES});
  newW.build('home');
  const a = oldW.cells();
  const b = newW.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(newW, a, b);
  /* 建场① 随票口径(impl-plan §B.3 ①): 后续建场票实体化后在此并入其申报足迹,
     足迹并集外漂移恒零。T-FOR-06 = 望塔顶角一格; T-FOR-17 = 黑巢前庭内容矩形
     x[18,36] x z[64,84] 全 y(K 稿 B.4, test/adventure-forecourt-build.test.js F4);
     T-FOR-18 = K-09 近巢地窖六矩形(K 稿 D.1, test/adventure-k-core.test.js
     FOOTPRINT 同表语义; 经理合并裁定=两票内容共存+足迹并集);
     T-FOR-10 = 地下批 A 掏洞十五件(经理合并解 T-FOR-10 冲突案=三票足迹
     并集同解, fp 与 test/helpers/underground-pieces.js 同源引用) */
  const FP18 = [
    [44, 45, 56, 61, 20, 27],
    [43, 48, 53, 55, 18, 22],
    [44, 45, 47, 52, 19, 26],
    [46, 46, 56, 57, 18, 22],
    [47, 51, 58, 62, 18, 22],
    [36, 52, 46, 68, 24, 26],
  ];
  const U10_FP = U10_PIECES.map((p) => p.fp);
  /* T-FOR-11 p 回填矿石域(随票展基): ADV_ORES[].p 密度回填(0.012/0.0035/
     0.0035/0.002 → 0.005/0.0016/0.0012/0.0006)的差异面 = 全图散布减簇,
     不可能收进矩形足迹——本票旧 adventure-core(88ada82, 旧 p)对现网新 p,
     差异格属矿石域封闭转移(旧值与新值 ∈ {石头3, 四矿 36..39})即随票合法;
     任何挖方(空气)/植被越上述足迹仍红 */
  const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
  const outside = diff.filter((c) => {
    if (c === CHEST_AT) return false;
    const p = c.split(',').map(Number);
    const x = p[0];
    const y = p[1];
    const z = p[2];
    const in17 = x >= 18 && x <= 36 && z >= 64 && z <= 84;
    const in18 = FP18.some((r) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3] &&
        y >= r[4] && y <= r[5]);
    const in10 = U10_FP.some((f) => x >= f[0] && x <= f[2] && z >= f[1] && z <= f[3]);
    /* T-FOR-11 批 B 六域(裁决修测 F 漏适配: 旧世界 88ada82 core 尚无 carve/dress
       调用点, 差分含批 A+批 B 全量——与 dress-build T11_FP 同表语义) */
    const in11 = x >= 105 && x <= 123 && z >= 51 && z <= 54 ? true :
        x >= 8 && x <= 25 && z >= 48 && z <= 51 ? true :
        x >= 59 && x <= 63 && z >= 33 && z <= 38 ? true :
        x >= 66 && x <= 71 && z >= 32 && z <= 37 ? true :
        x >= 109 && x <= 126 && z >= 36 && z <= 51 ? true :
        x >= 0 && x <= 17 && z >= 40 && z <= 47;
    const i = (y * newW.D + z) * newW.W + x;
    const oreDom = ORE_DOMAIN_11.indexOf(a[i]) >= 0 && ORE_DOMAIN_11.indexOf(b[i]) >= 0;
    return !in17 && !in18 && !in10 && !in11 && !oreDom;
  });
  assert.deepStrictEqual(outside, [],
      '新旧差异格 ⊆ 申报足迹并集{T-FOR-06 顶角格 ∪ T-FOR-17 前庭 ∪ T-FOR-18 六矩形' +
      ' ∪ T-FOR-10 批 A 十五件 ∪ T-FOR-11 批 B 六域} ∪ p 回填矿石域: 足迹外漂移=' +
      outside.slice(0, 8).join(' ') + (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  assert.ok(diff.length >= 1, '差异非空(重定基线有据, 快照锁有牙)');
  assert.strictEqual(cellOf(oldW, a, 116, 34, 68), 51, '旧世界顶角=B_CHEST(基线违例在场)');
  assert.strictEqual(cellOf(newW, b, 116, 34, 68), 72, '新世界顶角=72(换型落地)');
  assert.deepStrictEqual(oldW.oob(), [], '旧世界越界哨兵零命中(建场②)');
  assert.deepStrictEqual(newW.oob(), [], '新世界越界哨兵零命中(建场②)');
});

/* ============ 480² 建场(验收原文 + 建场③ 耗时判据) ============ */

test('480² 建场: 零 B_CHEST(51), 顶角 72 落 K 稿世界系 (276,34,228), 登记随平移命中, 耗时 1.5x 判据', () => {
  const t0 = Date.now();
  const oldW = mkSizedWorld({size: 480, files: OLD_FILES, sources: oldSources()});
  oldW.build('home');
  const tOld = Date.now() - t0;
  const t1 = Date.now();
  const newW = mkSizedWorld({size: 480, files: LOOT_FILES});
  newW.build('home');
  const tNew = Date.now() - t1;
  const buf = newW.cells();
  assert.strictEqual(countId(newW, buf, 51), 0, '480² 建场后零 B_CHEST(51) 场景箱(验收原文)');
  assert.strictEqual(cellOf(newW, buf, 276, 34, 228), 72,
      '480²(o=160) 顶角箱落 K 稿 E 节世界系坐标 (276,34,228)(advShiftAll 平移锚)');
  assert.deepStrictEqual(newW.run(t2At(276, 34, 228)), SIG_T2,
      '480² 登记坐标随平移命中 K-13-C1 取 T2');
  assert.deepStrictEqual(newW.oob(), [], '480² 越界写哨兵零命中(建场②)');
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③; FR-BUILD-TIME-MULT 红线一半判据): ' +
      'old=' + tOld + 'ms new=' + tNew + 'ms');
});
