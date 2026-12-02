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
const t15 = require('./helpers/t15-spec-tables.js');
const t13 = require('./helpers/t13-spec-tables.js'); /* T-FOR-13 规格单源(差分足迹
   并集与基线前滚, 红方裁决 2026-12-01) */
const t14 = require('./helpers/t14-spec-tables.js'); /* 〔T-FOR-14 修测批二〕差分足迹并集扩 T14 支 */

const ROOT = path.join(__dirname, '..');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e'; /* 集成 tip(T-FOR-13 红方
   裁决随票前滚 2026-12-01: 本票施工基线, 前值 2ba9b01=经理合并解前滚(T-FOR-10
   批 A 掏洞与 G1 金腔修复), 再前值 efcafb2(T-FOR-15 红方裁决)、88ada82=
   T-FOR-06 票面基线, 见建场① 头注沿革链) */
/* 快照锁存证格(唯格): 望塔顶角箱内容坐标 = ADV_TOWER(114,66) 东南角 (x2-1,z2-1)
   顶平台层 ADV_GROUND+10; 即 K 稿 E 节 480² 世界系 (276,34,228) 减 o=(160,160)。
   差分足迹自 T-FOR-15 起为本票申报足迹(t15.footprintRects 单源), 见建场① 头注 */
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
/* 基线 2ba9b01 起 loot 两件已在集成线(T-FOR-06 已合并), 旧世界全清单装载——
   基线 adventure-core 直呼 advLootRegister(无 typeof 守卫), 排除即
   ReferenceError; loot 三件(loot-core/loot-registry/paired-block-core)本票
   零改动, 工作树版本 = 基线版本, 旧世界装载无漂移(红方裁决修测 2026-12-01) */
const OLD_FILES = FILES.slice();

/* 差分覆盖: 本票动的四个 vm 装载件取基线旧源码(impl-plan §B.3 ① 口径;
   T-FOR-15 += adventure-paths-core 实体化; T-FOR-13 红方修测批 +=
   adventure-k-core(本票动其家区段, 旧 vm 须装旧 k-core 防新旧世界
   家区面互相抵消吞差分)) */
const CHANGED = ['js/adventure-core.js', 'js/adventure-dims-core.js', 'js/paired-block-core.js',
  'js/adventure-paths-core.js', 'js/adventure-k-core.js'];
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
  assert.strictEqual(w.oob().length, 0, '越界写哨兵零命中(建场②)');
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

/* T-FOR-15 红方裁决重登记(2026-12-01): 差分基线由 88ada82(T-FOR-06)前滚至
   efcafb2(本票施工基线), 经理合并解再前滚至 2ba9b01(集成侧 T-FOR-10 批 A
   掏洞与 G1 金腔修复已实体化的合并态现网)。
   T-FOR-13 红方裁决随票前滚(2026-12-01): 基线再前滚至 515b3f6(本票施工
   基线, 经理合并点验证修正后), 差异格 ⊆ 申报足迹并集(t15 申报足迹
   ∪ t13 家区包络, test/helpers/t13-spec-tables.js 单源)——差分主牙在
   test/adventure-paths-build.test.js(160² 与 480² 双档)与
   test/adventure-home-build.test.js(本票家区面主消费), 本测保留 160² 面与
   顶角连续性作账。顶角 (116,34,68) 在基线内已为 72(T-FOR-06 换型随基线),
   51 时代断言随基线退役。T-FOR-11 并入融合(经理合并解口径: t15/t13 单源
   + T11 六域 + 矿石域支): 基线不含 11 批 B, 差异面另含 T11 六域与 p 回填
   矿石域(判据内支, 旧世界基线 core 尚无 carve/dress 调用点)。 */
test('建场① 差分: 基线 515b3f6 旧源码 vm 建场 vs 现网, 差异格 ⊆ T-FOR-15∪T-FOR-13 申报足迹 ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域', () => {
  const oldW = mkSizedWorld({size: 160, files: OLD_FILES, sources: oldSources()});
  oldW.build('home');
  const newW = mkSizedWorld({size: 160, files: LOOT_FILES});
  newW.build('home');
  const a = oldW.cells();
  const b = newW.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(newW, a, b);
  /* T-FOR-11 p 回填矿石域(随票展基, 与 dress-build 同判): ADV_ORES[].p 密度
     回填(0.012/0.0035/0.0035/0.002 → 0.005/0.0016/0.0012/0.0006)的差异面 =
     全图散布减簇, 不可能收进矩形足迹——本票旧 adventure-core(515b3f6, 旧 p)
     对现网新 p, 差异格属矿石域封闭转移(旧值与新值 ∈ {石头3, 四矿 36..39})
     即随票合法; T-FOR-11 批 B 六域 = 硐道×2/TN-V/金腔/富脉×2(与
     test/adventure-underground-dress-build.test.js T11_FP 同表语义); 任何
     挖方(空气)/植被越上述足迹仍红 */
  const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
  const rects = t15.footprintRects({x: 0, z: 0}).concat(t13.footprintRects({x: 0, z: 0}));
  const t14o = {x: 0, z: 0};
  const outside = diff.filter((c) => {
    if (c === CHEST_AT) return false;
    const [x, y, z] = c.split(',').map(Number);
    if (t15.inRects(rects, x, y, z)) return false;
    /* 〔T-FOR-14 修测批二〕T14 支(t14 自带 y 门 [16,36]) */
    if (t14.inRects(t14.footprintRects(t14o), x, y, z)) return false;
    /* T-FOR-11 批 B 六域(裁决修测 F 漏适配: 旧世界基线 core 尚无 carve/dress
       调用点, 差分含批 A+批 B 全量——与 dress-build T11_FP 同表语义) */
    const in11 = x >= 105 && x <= 123 && z >= 51 && z <= 54 ? true :
        x >= 8 && x <= 25 && z >= 48 && z <= 51 ? true :
        x >= 59 && x <= 63 && z >= 33 && z <= 38 ? true :
        x >= 66 && x <= 71 && z >= 32 && z <= 37 ? true :
        x >= 109 && x <= 126 && z >= 36 && z <= 51 ? true :
        x >= 0 && x <= 17 && z >= 40 && z <= 47;
    if (in11) return false;
    const i = (y * newW.D + z) * newW.W + x;
    return ORE_DOMAIN_11.indexOf(a[i]) < 0 || ORE_DOMAIN_11.indexOf(b[i]) < 0;
  });
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob 同改): Node 24 的 deepStrictEqual(大数组, 空数组字面量)
      失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB), 样本与总数已在消息里 */
  assert.strictEqual(outside.length, 0,
      '新旧差异格 ⊆ T-FOR-15∪T-FOR-13 申报足迹 ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域(顶角格豁免): 足迹外漂移=' + outside.slice(0, 8).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
  assert.ok(diff.length >= 1, '差异非空(重定基线有据, 快照锁有牙)');
  assert.strictEqual(cellOf(oldW, a, 116, 34, 68), 72, '基线顶角=72(T-FOR-06 换型已随基线)');
  assert.strictEqual(cellOf(newW, b, 116, 34, 68), 72, '顶角 72 保持(零回归)');
  assert.strictEqual(oldW.oob().length, 0, '旧世界越界哨兵零命中(建场②)');
  assert.strictEqual(newW.oob().length, 0, '新世界越界哨兵零命中(建场②)');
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
  assert.strictEqual(newW.oob().length, 0, '480² 越界写哨兵零命中(建场②)');
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③; FR-BUILD-TIME-MULT 红线一半判据): ' +
      'old=' + tOld + 'ms new=' + tNew + 'ms');
});
