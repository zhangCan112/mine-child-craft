'use strict';
/* js/adventure-loot-core.js 单测 — node --test (零依赖)
   运行: node --test test/adventure-loot-core.test.js
   票 T-FOR-06(真宝箱分档, R-01; impl-plan §B.2/§A.4-3): 运行期索引与归一
   掷骰的机制面——advLootReset / advLootRegister / advLootTableAt / advLootRoll
   四件行为契约。归一语义(票面原文): advLootRoll(rnd, table) 先把等权候选
   any 与材料包 rare 子清单归一成标准 rolls, 再交既有 advDenLootRoll——
   掷骰本体零改(等价断言钉死)。扩形词汇只有两个: rolls 条目 [id,保底,加成]
   标准 | {any:[候选…]} 等权; rare 条目 [id,p] 标准 | {p, items:[子清单]}
   材料包(子清单条目可为标准或 any 组——T1 的 50% 小材料 = 材料包驮一个
   any 候选组, 两扩形组合不添第三形)。查不到回落现网两表(副本/体验馆零
   变化); 登记表与 advOreSpots 同拍清空(源文本钉两拍点)。
   表数据权威面(四表内容/74 行配额/K 段锚)在 test/adventure-loot-registry.test.js,
   建场面(望塔 51→72/差分/480)在 test/adventure-loot-build.test.js, 三文件
   同票互不重复。装载行(票面): spawn-core → loot-core → adventure-core →
   loot-registry → dims-core; require 域全链直测, W4-00 钉 ?wtSize=160。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* ---------- 真引擎件 vm 装载(同 test/adventure-core.test.js 惯例) ---------- */
const ROOT = path.join(__dirname, '..');
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}}, groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js',
  'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js', 'js/drops.js',
  'js/cascade-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
const api = vm.runInContext(`({
  ITEMS, BLOCKS, WORLD_W, WORLD_D, WORLD_H,
  B_CHEST, B_LOOT_CHEST, B_LOOT_CHEST_SMALL,
  /* 矿石四件: adventure-core 顶层 ADV_PITS/ADV_ORES 引用(同 adventure-core.test.js 惯例) */
  B_COAL_ORE, B_IRON_ORE, B_GOLD_ORE, B_DIAMOND_ORE,
})`, eng);
Object.assign(globalThis, api); /* 纯核心经全局名消费真件(经典 script 词法环境) */

/* 装载行即依赖序(票面): loot-core 在 spawn-core 之后、adventure-core 之前;
   loot-registry 在 adventure-core 之后(顶层 advShiftAll 平移); dims-core 收尾
   (回落两表的权威所在)。 */
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));
const Loot = require('../js/adventure-loot-core.js');
Object.assign(globalThis, Loot);
const Core = require('../js/adventure-core.js');
Object.assign(globalThis, Core);
const Reg = require('../js/adventure-loot-registry.js');
Object.assign(globalThis, Reg);
const Dims = require('../js/adventure-dims-core.js');
Object.assign(globalThis, Dims);

/* ---------- 确定性装具 ----------
   常值 rnd: 所有决策同值——均匀挑桶 idx=floor(v*k) 与概率门 r()<p 在同值
   下逐支路稳定, 与归一化的 rnd 消费顺序解耦(不耦合实现内调用次序)。
   序列 rnd: 仅用于「单门」证明(表无 rolls, 首掷必是那一次门)。 */
const rndConst = (v) => () => v;
const rndSeq = (first, rest) => {
  let i = 0;
  return () => (i++ === 0 ? first : rest);
};
/* LCG 工厂: 每次调用产独立同种子实例, 等价断言两侧喂同一序列 */
const rndLcg = () => {
  let s = 7;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
};
/* 产物归一: 排序串多集——不耦合输出数组顺序(归一化的 push 序是实现自由度) */
const dropsSig = (drops) => drops.map((d) => d.id + ':' + d.n).sort();

/* ============ advLootRoll: 归一进, advDenLootRoll 出, 本体零改 ============ */

test('advLootRoll 与 advDenLootRoll 等价: 无扩形标准表逐 rnd 脚本同产物(掷骰本体零改)', () => {
  for (const table of [Dims.ADV_DEN_LOOT, Dims.ADV_DEN_LOOT_SMALL]) {
    for (const mk of [() => rndConst(0.3), rndLcg, () => rndConst(0.9), () => rndConst(0.001)]) {
      assert.deepStrictEqual(Loot.advLootRoll(mk(), table), Dims.advDenLootRoll(mk(), table),
          '标准表经 advLootRoll 必须与旧掷骰逐值一致(归一只对扩形, 不碰标准路径)');
    }
  }
});

test('advLootRoll 归一·等权候选 any: 均匀挑一支按标准条目掷(注入 rnd 逐支路)', () => {
  const t = {rolls: [{any: [['apple', 1, 0], ['bread', 2, 0]]}], rare: []};
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(rndConst(0.2), t)), ['apple:1'],
      'v=0.2 落首桶(idx=floor(0.2*2)=0): apple 按保底 1');
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(rndConst(0.7), t)), ['bread:2'],
      'v=0.7 落次桶(idx=1): bread 保底 2');
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(rndConst(0.5), t)), ['bread:2'],
      'v=0.5 落次桶(次桶含 0.5): bread 保底 2');
});

test('advLootRoll 归一·材料包子清单驮 any 组(T1 小材料形): p 门开掷支、门关空手', () => {
  const t = {rolls: [], rare: [{p: 0.5, items: [{any: [['stick', 4, 4], ['sapling', 2, 0]]}]}]};
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(rndConst(0.25), t)), ['stick:8'],
      '门开(0.25<0.5)挑首支 stick: 保底 4 + 四发加成全中(0.25<0.5)=8');
  assert.strictEqual(dropsSig(Loot.advLootRoll(rndConst(0.75), t)).length, 0,
      '门关(0.75 大于 0.5): 整组空手');
  const single = {rolls: [], rare: [{p: 0.5, items: [{any: [['sapling', 2, 0]]}]}]};
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(rndConst(0.25), single)), ['sapling:2'],
      '单候选组: 门开后零掷得 sapling 2(any 组在包内的归一路径)');
});

test('advLootRoll 归一·材料包 rare(T4 滑翔包形): 子清单同一次掷骰(单门全给或全不给)', () => {
  const t = {rolls: [], rare: [{p: 0.5, items: [['gold_ingot', 4, 0], ['string', 2, 0]]}]};
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(rndSeq(0.1, 0.9), t)), ['gold_ingot:4', 'string:2'],
      '首掷进门: 两件全给(若逐件重掷门, 第二件吃 0.9 会被吞——单门语义可证)');
  assert.strictEqual(dropsSig(Loot.advLootRoll(rndConst(0.9), t)).length, 0, '门关全不给');
});

test('advLootRoll 收口 advDenLootRoll(票面 §A.4-3 设计: 归一后交既有掷骰, 本体零改)', () => {
  const orig = globalThis.advDenLootRoll;
  const seen = [];
  let calls = 0;
  globalThis.advDenLootRoll = (rnd, table) => {
    calls++;
    seen.push({rnd, table});
    return orig(rnd, table);
  };
  try {
    const rnd = rndConst(0.3);
    const out = Loot.advLootRoll(rnd, Dims.ADV_DEN_LOOT);
    assert.strictEqual(calls, 1, '标准表直通: 恰一次交 advDenLootRoll(不自含掷骰循环)');
    assert.strictEqual(seen[0].table, Dims.ADV_DEN_LOOT, '原表对象透传(零复制)');
    assert.strictEqual(seen[0].rnd, rnd, 'rnd 实例透传');
    assert.deepStrictEqual(out, orig(rndConst(0.3), Dims.ADV_DEN_LOOT), '产物与本体一致');
  } finally {
    globalThis.advDenLootRoll = orig; /* 恢复共享域, 不污染后续用例 */
  }
});

/* ============ 运行期索引: advLootRegister / advLootTableAt / advLootReset ============ */

test('advLootRegister 按 id 查清单登记(坐标与档不抄第二份), advLootTableAt 命中取档表本体', () => {
  Loot.advLootReset();
  Loot.advLootRegister('K-13-C1');
  assert.strictEqual(Loot.advLootTableAt(116, 34, 68, true), Reg.ADV_LOOT_TIERS.T2,
      '登记坐标 (116,34,68)(内容坐标 160² 恒等)取 T2 表——权威表本体不复制');
  assert.strictEqual(Loot.advLootTableAt(116, 34, 68, false), Reg.ADV_LOOT_TIERS.T2,
      '大小两问法同取登记档(箱型身份门在破坏计划, 取表只认坐标)');
});

test('advLootRegister 双格箱两格同登记: K-10-C2 王座箱 (97,19,25)+(98,19,25) 同取 T3', () => {
  Loot.advLootReset();
  Loot.advLootRegister('K-10-C2');
  assert.strictEqual(Loot.advLootTableAt(97, 19, 25, false), Reg.ADV_LOOT_TIERS.T3,
      '双格半 A(触发格可以是任一半)');
  assert.strictEqual(Loot.advLootTableAt(98, 19, 25, false), Reg.ADV_LOOT_TIERS.T3,
      '双格半 B 同登记(挖任一半整箱消失, 取表不偏半)');
});

test('advLootReset 清空登记(与 advOreSpots 同拍语义的单元面), 未登记坐标回落现网两表', () => {
  Loot.advLootReset();
  Loot.advLootRegister('K-13-C1');
  Loot.advLootReset();
  assert.strictEqual(Loot.advLootTableAt(116, 34, 68, true), Dims.ADV_DEN_LOOT_SMALL,
      '清空后同坐标回落旧小箱表(副本/体验馆零变化的取表面)');
  assert.strictEqual(Loot.advLootTableAt(116, 34, 68, false), Dims.ADV_DEN_LOOT,
      '清空后回落旧大箱表');
  assert.strictEqual(Loot.advLootTableAt(3, 3, 3, true), Dims.ADV_DEN_LOOT_SMALL,
      '从未登记坐标回落旧小箱表');
  assert.strictEqual(Loot.advLootTableAt(3, 3, 3, false), Dims.ADV_DEN_LOOT,
      '从未登记坐标回落旧大箱表');
});

test('K-02-C1 食物专表覆盖缺省 T1: 面包 3 + 苹果 4 零掷骗(Math.random 注入亦定)', () => {
  Loot.advLootReset();
  Loot.advLootRegister('K-02-C1');
  const row = Reg.ADV_LOOT_CHESTS.find((r) => r.id === 'K-02-C1');
  const t = Loot.advLootTableAt(60, 25, 77, true);
  assert.strictEqual(t, row.table, '行 table 覆盖缺省档表(K 稿 B.2/E 节: 应急食盒专表)');
  assert.deepStrictEqual(dropsSig(Loot.advLootRoll(Math.random, t)), ['apple:4', 'bread:3'],
      '零掷骗: rnd 用 Math.random 也逐值定(全保底零加成零 rare)');
});

/* ============ 装载行与同拍清空(源文本钉; 先例 conventions.test.js 序断言口径) ============ */

test('装载行: loot-core 在 spawn-core 之后 adventure-core 之前; loot-registry 在 adventure-core 之后', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('src="js/' + f + '"');
  for (const f of ['adventure-spawn-core.js', 'adventure-loot-core.js', 'adventure-core.js',
    'adventure-loot-registry.js']) {
    assert.ok(at(f) > 0, 'index.html 缺 script: js/' + f);
  }
  assert.ok(at('adventure-spawn-core.js') < at('adventure-loot-core.js'),
      'loot-core 须晚于 spawn-core 装载(票面装载行)');
  assert.ok(at('adventure-loot-core.js') < at('adventure-core.js'),
      'loot-core 须早于 adventure-core 装载(建场期 advLootRegister 调用期解析前须在册)');
  assert.ok(at('adventure-core.js') < at('adventure-loot-registry.js'),
      'loot-registry 须晚于 adventure-core(顶层 advShiftAll 平移)');
});

test('登记表与 advOreSpots 同拍清空: 两文件的每个 advOreSpotsReset 拍点旁必有 advLootReset(源文本钉)', () => {
  for (const f of ['js/modes/adventure.js', 'js/adventure-dims-core.js']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    let i = -1;
    let beats = 0;
    while ((i = src.indexOf('advOreSpotsReset(', i + 1)) >= 0) {
      beats++;
      let j = -1;
      let near = false;
      while ((j = src.indexOf('advLootReset(', j + 1)) >= 0) {
        if (Math.abs(j - i) <= 300) {
          near = true;
          break;
        }
      }
      assert.ok(near, f + ' advOreSpotsReset 第 ' + beats + ' 拍旁 300 字内无 advLootReset(同拍清空失守)');
    }
    assert.ok(beats >= 1, f + ' 找不到 advOreSpotsReset 拍点(扫描失效哨兵)');
  }
});
