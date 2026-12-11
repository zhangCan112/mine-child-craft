'use strict';
/* 饥饿核心 (js/hunger-core.test.js 对 js/hunger-core.js) 同名单测 — node --test (零依赖)
   运行: node --test test/hunger-core.test.js
   红测(T-H01, 红先行纪律): 行为权威 .scratch/hunger/spec.md §3.1–§3.6(行为规则)/
   §4.1(HUNGER 参数表)/§5.1(interface 草案), 数值出处 docs/mc-hunger-research.md
   (断言注释引节号, 下称 research)。核心零依赖纯函数直测——参数全注入(H 表与
   rnd 全由测试供给, 核心不读 config; 注入换表换行为有专测)。本核心零 DOM,
   无需 mkEl 装具; vm 仅用于孤立装载探针与 config 键集检查(conventions §7.1
   ——桥接只取原始值面, 无 realm 产物断言)。
   断言组: ①mkState/reset 基线 ②settle 三值结算(4.0 边界/减4保溢出/sat 优先/
   域钳) ③accrue 速率换算 ④tick 回血双节拍+饿伤+节拍数学 ⑤canSprint ⑥eatPolicy
   五分支 ⑦norm 钳域与量化 ⑧推进语义(帧量化/暂停/确定性) ⑨参数全注入证明
   ⑩装配守门(interface 完整/源码卫生/config 键集/index.html 序)。
   红因纪律(conventions §7.4): 装具炸≠断言红——被测文件缺位一律转旗标, 各测试
   收干净断言红(updraft-core.test.js 容错装载先例)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

/* ---------- 被测核心容错装载(红测期文件缺位=旗标, 不炸整文件) ---------- */
let HungerCore = null;
try {
  HungerCore = require('../js/hunger-core.js');
} catch {
  HungerCore = null;
}
const coreReady = () => {
  assert.ok(HungerCore && typeof HungerCore.mkState === 'function',
      'js/hunger-core.js 在册且暴露 HungerCore.mkState(新建文件, 票面要求 1)');
};

/* ---------- 测试用 H 参数表: spec §4.1 数值表照抄(数值权威 research, 行尾引节号)。
   核心参数全注入——本表是测试供给, 不 require config; config 键集另有一测。 ---------- */
const H = {
  max: 20, // research §1
  initHunger: 20, initSat: 5, initExh: 0, // research §1 初始/重生值
  exhMax: 4.0, // research §1(D1: 减 4 保溢出)
  regenMin: 18, // research §3(D2 单判据, 否「或饱和非零」口径)
  regenBeatS: 4, // research §3(80 ticks)
  regenHp: 1, // research §3
  regenExh: 6.0, // research §2 表
  fastBeatS: 0.5, // research §3 Saturation boost(D3)
  fastSatCost: 1.5, // research §3(D3)
  starveBeatS: 4, // research §4(80 ticks)
  starveHp: 1, // research §4
  starveFloorHp: 10, // research §4 简单难度(P3)
  sprintMin: 7, // research §5(hunger >6 即 ≥7)
  eatS: 1.6, // research §6(32 刻; 本核心不消费, 表内备齐)
  sickExh: 3.0, // research §2 表(D6 折算一次性入账)
  runExh: 0.1, swimExh: 0.01, jumpExh: 0.05, sprintJumpExh: 0.2, // research §2 表
  attackExh: 0.1, hurtExh: 0.1, breakExh: 0.005, // research §2 表(D7/D8 口径)
};

/* mkState + 手工改值快捷(测试直写三值: 读档/中局状态是模式层合法输入, spec §6 decode) */
function mkSt(over) {
  coreReady();
  return Object.assign(HungerCore.mkState(), over || {});
}

/* spec §4.3 食物行字面量(核心测试注入用, 不读 ITEMS——items 数值改写归 T-H04,
   红线 spec §9-8: 那是另一张票的语义变更, 本测试自持正典数值) */
const FOOD = {
  bread: {food: 5, sat: 6}, // research §7
  steak: {food: 8, sat: 12.8}, // research §7
  golden: {food: 4, sat: 9.6, heal: 10}, // research §7 + D5 设计值
  rotten: {food: 4, sat: 0.8, sick: 0.8}, // research §7 参照值行 + D6
};

/* ============ ① mkState / reset 基线(spec §3.1 验收判据) ============ */

test('mkState 缺省 20/5/0 + 三节拍累加器零(spec §3.1, research §1 初始/重生值)', () => {
  coreReady();
  const st = HungerCore.mkState();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st)),
      {hunger: 20, sat: 5, exh: 0, regenAcc: 0, fastAcc: 0, starveAcc: 0},
      'mkState = hunger 20 / sat 5 / exh 0 + regenAcc/fastAcc/starveAcc 零');
});

test('reset 回 20/5/0 且节拍累加器同步清零(重生口径, spec §3.1 验收判据)', () => {
  coreReady();
  const st = mkSt({hunger: 3, sat: 0, exh: 3.9, regenAcc: 3.7, fastAcc: 0.49, starveAcc: 2.5});
  HungerCore.reset(st);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st)),
      {hunger: 20, sat: 5, exh: 0, regenAcc: 0, fastAcc: 0, starveAcc: 0},
      'reset = 重生 20/5/0(research §1), 节拍累加器同步清零');
});

/* ============ ② settle 三值结算(spec §3.1, research §1) ============ */

test('settle: exh 恰 4.0 即结算 — sat>0 先扣饱和(耗竭先扣饱和度后扣饥饿, research §1)', () => {
  coreReady();
  const st = mkSt({sat: 5, exh: 4.0});
  HungerCore.settle(st, H);
  assert.strictEqual(st.exh, 0, '恰 4.0: 减 4 归 0');
  assert.strictEqual(st.sat, 4, 'sat>0 → sat−1(先饱和)');
  assert.strictEqual(st.hunger, 20, '饥饿不动');
});

test('settle: 减 4 保溢出(D1) — 单次跨阈 +6.0 只结算一次余 2.0(spec §3.1 验收判据)', () => {
  coreReady();
  const st = mkSt({});
  HungerCore.accrue(st, {extra: 6.0}, H);
  assert.strictEqual(st.exh, 2.0, '6.0−4.0=2.0 溢出保留(非清零口径, research §1 internal variables)');
  assert.strictEqual(st.sat, 4, '只结算一次: sat 5→4');
  assert.strictEqual(st.hunger, 20, '饥饿未动');
});

test('settle: sat=0 改扣饥饿(顺序钉死: 先饱和后饥饿, research §1) — 饱和尽后 40m 疾跑掉半格', () => {
  coreReady();
  const st = mkSt({sat: 0, exh: 4.0});
  HungerCore.settle(st, H);
  assert.strictEqual(st.hunger, 19, 'sat 0 → 饥饿−1(半格, research §2 换算附记)');
  assert.strictEqual(st.exh, 0, '耗竭清账');
});

test('settle: 连环结算 — exh 8.0 两拍: 第一拍扣 sat 第二拍扣饥饿(sat 耗尽即转饥饿)', () => {
  coreReady();
  const st = mkSt({sat: 1});
  HungerCore.accrue(st, {extra: 8.0}, H);
  assert.strictEqual(st.sat, 0, '第一拍扣光饱和');
  assert.strictEqual(st.hunger, 19, '第二拍落到饥饿(半格)');
  assert.strictEqual(st.exh, 0, '8.0−4−4=0 清账(减 4 保溢出语义)');
});

test('settle: 三值域钳制 — hunger 触底 0 不再负, 结算循环终止, exh 保持 [0,4)(spec §3.1 数值域)', () => {
  coreReady();
  const st = mkSt({hunger: 1, sat: 0});
  HungerCore.accrue(st, {extra: 100}, H);
  assert.strictEqual(st.hunger, 0, 'hunger ∈ [0,20] 下界钳制(饿不死为负)');
  assert.strictEqual(st.sat, 0, 'sat ∈ [0,20] 下界');
  assert.ok(st.exh >= 0 && st.exh < H.exhMax, 'exh ∈ [0,4) 回域(循环终止不悬挂)');
  assert.ok(st.sat <= st.hunger, 'sat ≤ hunger 不变式恒成立(spec §9-6)');
});

/* ============ ③ accrue 耗竭入账速率换算(spec §3.2, research §2 表) ============ */

test('accrue: 40m 疾跑=4.0 耗竭 — 饱和尽掉半格饥饿/饱和未尽只扣饱和(spec §3.2 验收判据, research §2)', () => {
  coreReady();
  const dry = mkSt({hunger: 20, sat: 0});
  HungerCore.accrue(dry, {sprintM: 40}, H);
  assert.strictEqual(dry.hunger, 19, '饱和尽: 0.1/m×40m → 半格(research §2 换算附记/§5 佐证)');
  assert.strictEqual(dry.exh, 0, '恰 4.0 清账');
  const wet = mkSt({hunger: 20, sat: 5});
  HungerCore.accrue(wet, {sprintM: 40}, H);
  assert.strictEqual(wet.sat, 4, '饱和优先: 5→4');
  assert.strictEqual(wet.hunger, 20, '饥饿不动');
});

test('accrue: 速率表逐键换算(research §2 表) — 阈下零结算', () => {
  coreReady();
  const cases = [
    [{sprintM: 10}, 1.0, '疾跑 0.1/m×10'],
    [{swimM: 100}, 1.0, '游泳 0.01/m×100'],
    [{jumps: 20}, 1.0, '跳跃 0.05×20'],
    [{sprintJumps: 5}, 1.0, '疾跑跳 0.2×5'],
    [{attacks: 10}, 1.0, '近战命中 0.1×10(D7 近战口径)'],
    [{hurts: 10}, 1.0, '受击(过甲) 0.1×10(D7 战斗漏斗)'],
    [{breaks: 200}, 1.0, '破坏 0.005×200(D8 玩家直接破坏)'],
  ];
  for (const [acts, exh, tag] of cases) {
    const st = mkSt({});
    HungerCore.accrue(st, acts, H);
    assert.strictEqual(Math.round(st.exh * 1000) / 1000, exh, tag + ' → exh=' + exh);
    assert.strictEqual(st.sat, 5, tag + ' 阈下(1.0<4.0)零结算');
  }
});

test('accrue: 入账后内部跑 settle(每次入账后检查, spec §3.1) — 多动作合并跨阈立即落账', () => {
  coreReady();
  const st = mkSt({sat: 5});
  HungerCore.accrue(st, {sprintM: 40, swimM: 100, jumps: 20, sprintJumps: 5, attacks: 10, hurts: 10, breaks: 200}, H);
  assert.strictEqual(st.exh, 2.0, '10.0 两拍保溢出余 2.0');
  assert.strictEqual(st.sat, 3, '两拍各扣饱和 1: 5→3');
  assert.strictEqual(st.hunger, 20, '饥饿未动');
});

test('accrue: 空 acts/零值米表零入账 — 行走/潜行/滑翔/飞行零耗竭(D11: 引擎不产米表即无耗竭)', () => {
  coreReady();
  const st = mkSt({});
  HungerCore.accrue(st, {}, H);
  assert.strictEqual(st.exh, 0, '空 acts 零耗竭');
  HungerCore.accrue(st, {sprintM: 0, swimM: 0, jumps: 0, sprintJumps: 0, attacks: 0, hurts: 0, breaks: 0}, H);
  assert.strictEqual(st.exh, 0, '零值米表零耗竭');
});

/* ============ ④ tick: 回血双节拍 + 饿伤(spec §3.3/§3.4) ============ */

test('tick: hunger 17 不回血 — sat>0 也救不了(D2 单判据 ≥18, 否「或饱和非零」口径, research §3)', () => {
  coreReady();
  const st = mkSt({hunger: 17, sat: 10});
  const it = HungerCore.tick(st, 8, H, {hp: 20, maxHp: 30});
  assert.deepStrictEqual(JSON.parse(JSON.stringify(it)), {regen: 0, fast: 0, starve: 0},
      '17(< 18): 零意图(意图面恰 {regen, fast, starve} 三键)');
  assert.strictEqual(st.hunger, 17, '三值不动');
});

test('tick 自然回血: hunger 18 每 4s 吐 1 拍 — 回血 exh+6.0 内部入账, sat 0 时结算反噬饥饿 18→17(链自停)', () => {
  coreReady();
  const st = mkSt({hunger: 18, sat: 0});
  const it = HungerCore.tick(st, 4, H, {hp: 25, maxHp: 30});
  assert.strictEqual(it.regen, 1, '4s 拍出 1 回血意图(HP 写账归模式层, spec §3.3)');
  assert.strictEqual(st.hunger, 17, '回血 exh+6.0 → 结算: sat 0 → 饥饿−1(research §2/§3)');
  assert.strictEqual(st.exh, 2.0, '6.0 减 4 保溢出余 2.0(D1)');
});

test('tick 自然回血: 连拍先耗饱和 — hunger 18 sat 5 两拍后 sat 2 饥饿不动(research §3)', () => {
  coreReady();
  const st = mkSt({hunger: 18, sat: 5});
  let it = HungerCore.tick(st, 4, H, {hp: 25, maxHp: 30});
  assert.strictEqual(it.regen, 1, '第一拍');
  assert.strictEqual(st.sat, 4, '结算扣饱和 5→4(sat>0 饥饿不动)');
  it = HungerCore.tick(st, 4, H, {hp: 25, maxHp: 30});
  assert.strictEqual(it.regen, 1, '第二拍');
  assert.strictEqual(st.sat, 2, '第二拍入账 2.0+6.0=8.0 → 两轮结算 4→2');
  assert.strictEqual(st.exh, 0, '8.0 清账');
  assert.strictEqual(st.hunger, 18, 'sat>0 全程饥饿不动');
});

test('tick 节拍数学: 亚拍余量回账(advCampfireBurnStep 同款, spec §3.3) — 3.9s 零拍 + 0.1s 补拍', () => {
  coreReady();
  const st = mkSt({hunger: 18, sat: 0});
  let it = HungerCore.tick(st, 3.9, H, {hp: 25, maxHp: 30});
  assert.strictEqual(it.regen, 0, '未满 4s 零拍');
  it = HungerCore.tick(st, 0.1, H, {hp: 25, maxHp: 30});
  assert.strictEqual(it.regen, 1, '余量回账: 3.9+0.1 满拍不丢');
});

test('tick 节拍数学: 大 dt 循环追平不丢拍(spec §3.3) — 12s 出 3 拍且耗竭跨拍连续入账', () => {
  coreReady();
  const st = mkSt({hunger: 19, sat: 15});
  const it = HungerCore.tick(st, 12, H, {hp: 25, maxHp: 30});
  assert.strictEqual(it.regen, 3, '12s/4s = 3 拍(19≥18 走普通拍)');
  assert.strictEqual(st.sat, 11, '拍1 扣1(15→14)+拍2 扣2(14→12, 8.0 两轮)+拍3 扣1(12→11)');
  assert.strictEqual(st.exh, 2.0, '末拍余 2.0 保溢出');
  assert.strictEqual(st.hunger, 19, 'sat>0 饥饿不动');
});

test('tick 快速回血: hunger 20 + sat>0 → 0.5s 拍、sat −1.5、零耗竭, 且替代普通拍(D3, research §3)', () => {
  coreReady();
  const st = mkSt({hunger: 20, sat: 6});
  const it = HungerCore.tick(st, 1, H, {hp: 28, maxHp: 30});
  assert.strictEqual(it.fast, 2, '1s 出 2 拍(0.5s 节拍)');
  assert.strictEqual(it.regen, 0, '快速拍替代普通拍(hunger 20 不再走 4s 拍——回落语义, D3)');
  assert.strictEqual(st.sat, 3, '两拍各耗 1.5: 6→3');
  assert.strictEqual(st.exh, 0, '快速回血不加耗竭(D3: 饱和直接消耗即代价)');
  assert.strictEqual(st.hunger, 20, '饥饿不动');
});

test('tick 快速回落: sat 归零即回落普通 4s 拍(D3 任一失效回落, spec §3.3 验收判据)', () => {
  coreReady();
  const st = mkSt({hunger: 20, sat: 6});
  const it1 = HungerCore.tick(st, 2, H, {hp: 28, maxHp: 30});
  assert.strictEqual(it1.fast, 4, '2s 四拍耗尽饱和(4×1.5=6)');
  assert.strictEqual(st.sat, 0, '饱和归零');
  const it2 = HungerCore.tick(st, 0.5, H, {hp: 28, maxHp: 30});
  assert.strictEqual(it2.fast, 0, 'sat 0: 快速拍停');
  assert.strictEqual(it2.regen, 0, '0.5s 不满 4s 普通拍');
  const it3 = HungerCore.tick(st, 3.5, H, {hp: 28, maxHp: 30});
  assert.strictEqual(it3.regen, 1, '回落累计满 4s 普通拍(hunger 20 ≥18)');
  assert.strictEqual(st.hunger, 19, 'sat 0: 回血结算反噬饥饿 20→19');
});

test('tick 饿伤: hunger 0 且 hp>10 每 4s 吐 1 拍意图(HP 结算归模式层 advEnvHurt, spec §3.4)', () => {
  coreReady();
  const st = mkSt({hunger: 0, sat: 0});
  let it = HungerCore.tick(st, 4, H, {hp: 15, maxHp: 30});
  assert.strictEqual(it.starve, 1, '饿伤拍意图(模式层折 1HP)');
  assert.strictEqual(it.regen, 0, 'hunger 0 无回血');
  it = HungerCore.tick(st, 4, H, {hp: 14, maxHp: 30});
  assert.strictEqual(it.starve, 1, '每 4s 一拍(持续饿)');
});

test('tick 饿伤下限: hp ≤10 拍跳过结算零意图、回升后无积债爆发(简单难度 10HP 停, P3/research §4)', () => {
  coreReady();
  const st = mkSt({hunger: 0, sat: 0});
  let it = HungerCore.tick(st, 40, H, {hp: 10, maxHp: 30});
  assert.strictEqual(it.starve, 0, 'hp=10 恰在下限: 零意图(§3.4 下限判定先于扣血, 绝对值 10)');
  it = HungerCore.tick(st, 40, H, {hp: 8, maxHp: 30});
  assert.strictEqual(it.starve, 0, 'hp=8<10: 零意图(不饿死人)');
  it = HungerCore.tick(st, 3.9, H, {hp: 15, maxHp: 30});
  assert.strictEqual(it.starve, 0, '回升后重起计拍: 3.9s 零拍(跳过的拍不留债——无 0 伤害观感噪声)');
  it = HungerCore.tick(st, 0.1, H, {hp: 15, maxHp: 30});
  assert.strictEqual(it.starve, 1, '满 4s 恢复饿伤');
});

test('tick 饿伤止: hunger 回升即停(spec §3.4 验收判据)', () => {
  coreReady();
  const st = mkSt({hunger: 0, sat: 0});
  const it1 = HungerCore.tick(st, 4, H, {hp: 15, maxHp: 30});
  assert.strictEqual(it1.starve, 1, '前: 饿伤进行中');
  st.hunger = 5; // 进食回升(模式层落账后的状态, spec §3.6)
  const it2 = HungerCore.tick(st, 8, H, {hp: 15, maxHp: 30});
  assert.deepStrictEqual(JSON.parse(JSON.stringify(it2)), {regen: 0, fast: 0, starve: 0},
      'hunger 5: 零饿伤(>0)零回血(<18)');
});

test('tick 回血意图含钳 maxHp 语义输入: hp 已满仍吐意图(钳制写账归模式层双账本, spec §3.3/§5.1)', () => {
  coreReady();
  const st = mkSt({hunger: 18, sat: 0});
  const it = HungerCore.tick(st, 4, H, {hp: 30, maxHp: 30});
  assert.strictEqual(it.regen, 1, '意图照吐(核心纯数据; maxHp 钳制在模式层写 HP 时执行)');
});

/* ============ ⑤ canSprint 疾跑门槛(spec §3.5, research §5) ============ */

test('canSprint: hunger ≥7 可疾跑、≤6 失去(>6 口径, research §5) — 恰 7 是恢复点', () => {
  coreReady();
  assert.strictEqual(HungerCore.canSprint(mkSt({hunger: 20}), H), true, '20 满');
  assert.strictEqual(HungerCore.canSprint(mkSt({hunger: 7}), H), true, '恰 7 = >6 边界(H.sprintMin)');
  assert.strictEqual(HungerCore.canSprint(mkSt({hunger: 6}), H), false, '6 失去疾跑(3 整鸡腿)');
  assert.strictEqual(HungerCore.canSprint(mkSt({hunger: 0}), H), false, '0 不可');
});

/* ============ ⑥ eatPolicy 进食结算(spec §3.6/§4.3, D5/D6/D10) ============ */

test('eatPolicy 正常食物: hunger+sat 落账 + sat=min(sat+食物sat, hunger)(上限规则, spec §3.6/§4.3)', () => {
  coreReady();
  const st = mkSt({hunger: 10, sat: 2});
  const res = HungerCore.eatPolicy(st, FOOD.bread, {rnd: () => 0.9});
  assert.strictEqual(res.canEat, true, '可以吃');
  assert.strictEqual(res.hunger, 15, 'min(10+5, 20)=15');
  assert.strictEqual(res.sat, 8, 'min(2+6, 15)=8');
  assert.ok(!res.heal, '普通食物零 heal(P4: 进食不再直接回 HP)');
  assert.ok(!res.sickExh, '零恶心');
  assert.strictEqual(st.hunger, 15, '状态已落账');
  assert.strictEqual(st.sat, 8, '状态已落账');
});

test('eatPolicy 钳制: hunger 钳 20 + sat 钳 ≤ hunger(低饥饿吃高饱和浪费, research §1/§7)', () => {
  coreReady();
  const st = mkSt({hunger: 18, sat: 3});
  const res = HungerCore.eatPolicy(st, FOOD.steak, {});
  assert.strictEqual(res.hunger, 20, 'min(18+8, 20)=20');
  assert.strictEqual(res.sat, 15.8, 'min(3+12.8, 20)=15.8');
  const st2 = mkSt({hunger: 2, sat: 1.9});
  const res2 = HungerCore.eatPolicy(st2, FOOD.bread, {});
  assert.strictEqual(res2.hunger, 7, '2+5=7');
  assert.strictEqual(res2.sat, 7, 'min(1.9+6, 7)=7(0.9 浪费——上限规则)');
});

test('eatPolicy 饱腹禁食: hunger 20 拒吃(canEat=false 零消耗, spec §3.6)', () => {
  coreReady();
  const st = mkSt({hunger: 20, sat: 5});
  const res = HungerCore.eatPolicy(st, FOOD.bread, {});
  assert.strictEqual(res.canEat, false, '满腹拒吃(恒算 attempt 不进蓄力归模式层)');
  assert.strictEqual(st.hunger, 20, '零消耗: 状态原样');
  assert.strictEqual(st.sat, 5, '零消耗');
});

test('eatPolicy heal 例外: 金苹果满腹可吃(D5, research §6) + heal 10 一次性直回', () => {
  coreReady();
  const st = mkSt({hunger: 20, sat: 5});
  const res = HungerCore.eatPolicy(st, FOOD.golden, {});
  assert.strictEqual(res.canEat, true, 'heal 食物饱腹例外(任何时候可吃)');
  assert.strictEqual(res.heal, 10, '一次性直回 HP 10(D5 设计值)');
  assert.strictEqual(res.hunger, 20, 'min(20+4, 20)=20');
  assert.strictEqual(res.sat, 14.6, 'min(5+9.6, 20)=14.6');
  assert.strictEqual(st.sat, 14.6, '状态已落账');
});

test('eatPolicy 腐肉 sick 掷骰: 注入 rnd 断言两分支(D6 — 命中一次性 exh+3.0, research §2 折算)', () => {
  coreReady();
  const hit = mkSt({hunger: 10, sat: 2});
  const rHit = HungerCore.eatPolicy(hit, FOOD.rotten, {rnd: () => 0.5, sickExh: H.sickExh});
  assert.strictEqual(rHit.canEat, true, '命中分支: 可吃');
  assert.strictEqual(rHit.sickExh, 3.0, '命中: 恶心折算耗竭 3.0(sick 概率 0.8 > 0.5)');
  assert.strictEqual(hit.exh, 3.0, '耗竭入账 3.0(< 4.0 不触发结算)');
  const miss = mkSt({hunger: 10, sat: 2});
  const rMiss = HungerCore.eatPolicy(miss, FOOD.rotten, {rnd: () => 0.9, sickExh: H.sickExh});
  assert.strictEqual(rMiss.canEat, true, '逃过分支: 照样可吃');
  assert.ok(!rMiss.sickExh, '逃过: 零恶心(rnd 0.9 ≥ 0.8)');
  assert.strictEqual(miss.exh, 0, '零耗竭入账');
});

test('eatPolicy bypassFull: 体验馆饱腹豁免(D10) — 满腹照吃、吃了回三值无后续拦截', () => {
  coreReady();
  const st = mkSt({hunger: 20, sat: 5});
  const res = HungerCore.eatPolicy(st, FOOD.bread, {bypassFull: true});
  assert.strictEqual(res.canEat, true, '豁免: 满腹可吃(类比创造口径)');
  assert.strictEqual(res.hunger, 20, 'min(20+5, 20)=20');
  assert.strictEqual(res.sat, 11, 'min(5+6, 20)=11');
});

test('eatPolicy rnd 缺省回落 Math.random(不传不炸, spec §5.1 RandCore 同款缺省口径)', () => {
  coreReady();
  const st = mkSt({hunger: 10, sat: 2});
  const res = HungerCore.eatPolicy(st, FOOD.rotten, {sickExh: H.sickExh});
  assert.strictEqual(res.canEat, true, '缺省掷骰不炸');
  assert.ok(st.exh === 0 || st.exh === 3.0, '缺省 rnd 两分支皆合法(确定性由注入面专测)');
});

/* ============ ⑦ norm 档归一钳域与量化(spec §5.1 norm 行注释, D12) ============ */

test('norm 钳域: 越界收边、域内原样(spec §5.1 decode 用)', () => {
  coreReady();
  assert.strictEqual(HungerCore.norm(25, 0, 20), 20, '上越界收 20');
  assert.strictEqual(HungerCore.norm(-1, 0, 20), 0, '下越界收 0');
  assert.strictEqual(HungerCore.norm(7.3, 0, 20), 7.3, '域内原样(钳域不改值)');
});

test('norm 量化档: hunger 取整 / sat·exh 千分位(D12 Math.round(x*1000)/1000, spec §5.1/§6)', () => {
  coreReady();
  assert.strictEqual(HungerCore.norm(19.6, 0, 20, 1), 20, 'hunger 档: 取整并受域钳');
  assert.strictEqual(HungerCore.norm(7.6, 0, 20, 1), 8, 'hunger 档: 四舍五入取整');
  assert.strictEqual(HungerCore.norm(10.43219, 0, 20, 0.001), 10.432, 'sat/exh 档: 千分位量化');
  assert.strictEqual(HungerCore.norm(-0.02, 0, 4, 0.001), 0, '量化后仍受下域钳');
});

/* ============ ⑧ tick 推进语义: 帧量化 / 暂停 / 确定性(spec §9-5/§9-9 红线) ============ */

test('tick 帧 dt 量化: 16×0.25s 与单次 4s 同终态同拍数(逐帧喂先例口径, spec §3.3 节拍数学)', () => {
  coreReady();
  const runChunk = () => {
    const st = mkSt({hunger: 19, sat: 15});
    const log = [];
    for (let i = 0; i < 16; i++) log.push(HungerCore.tick(st, 0.25, H, {hp: 25, maxHp: 30}));
    return {st: JSON.parse(JSON.stringify(st)), log: JSON.parse(JSON.stringify(log))};
  };
  const runBig = () => {
    const st = mkSt({hunger: 19, sat: 15});
    const log = [HungerCore.tick(st, 4, H, {hp: 25, maxHp: 30})];
    return {st: JSON.parse(JSON.stringify(st)), log: JSON.parse(JSON.stringify(log))};
  };
  const a = runChunk();
  const b = runBig();
  const sum = (log, k) => log.reduce((n, it) => n + it[k], 0);
  assert.strictEqual(sum(a.log, 'regen'), 1, '16 帧累计恰 1 拍');
  assert.strictEqual(sum(a.log, 'regen'), sum(b.log, 'regen'), '拍数一致');
  assert.deepStrictEqual(a.st, b.st, '同终态: 三值+累加器逐键一致');
});

test('tick 暂停零推进: dt=0 零意图零状态变化(暂停=主循环大门不喂 dt 即冻结, spec §3.8/§9-5)', () => {
  coreReady();
  const st = mkSt({hunger: 19, sat: 15, exh: 2.0});
  const before = JSON.parse(JSON.stringify(st));
  const it = HungerCore.tick(st, 0, H, {hp: 25, maxHp: 30});
  assert.deepStrictEqual(JSON.parse(JSON.stringify(it)), {regen: 0, fast: 0, starve: 0}, '零意图');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st)), before, '状态逐键不变(不开墙钟)');
});

test('确定性: 同输入序跑两遍终态与轨迹逐键一致(spec §9-9 红线 — 含注入 rnd 掷骰)', () => {
  coreReady();
  const run = () => {
    const st = mkSt({hunger: 12, sat: 3});
    const trace = [];
    HungerCore.accrue(st, {sprintM: 41, jumps: 3}, H); // 4.25 → 结算 sat 2 余 0.25
    trace.push(HungerCore.tick(st, 4, H, {hp: 20, maxHp: 30})); // hunger 12: 全零
    trace.push(HungerCore.eatPolicy(st, FOOD.golden, {rnd: () => 0.1})); // heal 例外不掷骰
    trace.push(HungerCore.eatPolicy(st, FOOD.rotten, {rnd: () => 0.79, sickExh: H.sickExh})); // 0.79<0.8 命中
    trace.push(HungerCore.tick(st, 4, H, {hp: 20, maxHp: 30})); // hunger 20: fast 1 拍
    trace.push(HungerCore.norm(10.43219, 0, 20, 0.001));
    HungerCore.reset(st);
    return {st: JSON.parse(JSON.stringify(st)), trace: JSON.parse(JSON.stringify(trace))};
  };
  const a = run();
  const b = run();
  assert.deepStrictEqual(a, b, '同输入序同终态同轨迹(掷骰/量化/重置全链)');
});

/* ============ ⑨ 参数全注入证明(spec §5.1: fluid-core 纪律, core 不直读 config) ============ */

test('参数全注入: 换表换行为 — 阈值/门槛/节拍全随注入 H 走(核心零 config 耦合)', () => {
  coreReady();
  const H2 = Object.assign({}, H, {exhMax: 8.0, sprintMin: 10, regenBeatS: 1});
  const st = mkSt({sat: 5});
  HungerCore.accrue(st, {extra: 6.0}, H2);
  assert.strictEqual(st.exh, 6.0, 'exhMax 8.0 注入: 6.0 不结算(缺省表会结算)');
  assert.strictEqual(st.sat, 5, '零结算');
  assert.strictEqual(HungerCore.canSprint(mkSt({hunger: 9}), H2), false, 'sprintMin 10 注入生效');
  const st2 = mkSt({hunger: 19, sat: 0});
  const it = HungerCore.tick(st2, 1, H2, {hp: 20, maxHp: 30});
  assert.strictEqual(it.regen, 1, 'regenBeatS 1 注入生效(1s 即拍)');
});

/* ============ ⑩ 装配守门: interface / 源码卫生 / config 键集 / index.html 序 ============ */

test('interface 完整: spec §5.1 八入口全在册(mkState/reset/accrue/settle/tick/canSprint/eatPolicy/norm)', () => {
  coreReady();
  for (const k of ['mkState', 'reset', 'accrue', 'settle', 'tick', 'canSprint', 'eatPolicy', 'norm']) {
    assert.strictEqual(typeof HungerCore[k], 'function', 'HungerCore.' + k + ' 为函数(spec §5.1 草案)');
  }
});

test('装配面: hunger-core.js 零墙钟零引擎零 DOM(源码 grep, campfire-fx-core §9/updraft 先例)', () => {
  coreReady();
  const src = fs.readFileSync(path.join(ROOT, 'js', 'hunger-core.js'), 'utf8');
  for (const [tag, re] of [
    ['零 Date.now', /Date\.now/], ['零 performance.now', /performance\.now/],
    ['零 THREE', /THREE\s*\./], ['零 document', /document\s*\./], ['零 window', /window\s*\./],
  ]) {
    assert.ok(!re.test(src), tag + '(纯核心: dt 全注入, spec §5.1)');
  }
  const rndDefaults = src.split('Math.random').length - 1;
  assert.ok(rndDefaults <= 1, 'Math.random 至多 1 处(仅 rnd 缺省回落位, spec §5.1; 零裸随机 §9-9)');
});

test('装配面: 孤立装载零炸(不引用其他模块全局 — 零依赖纯核心, updraft-core 先例)', () => {
  coreReady();
  const p = path.join(ROOT, 'js', 'hunger-core.js');
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}}});
  assert.doesNotThrow(() => {
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: 'hunger-core.js'});
  }, '孤立词法环境装载零炸(零全局依赖)');
  assert.strictEqual(vm.runInContext('typeof HungerCore', ctx), 'object', 'HungerCore 孤立可用');
});

test('config HUNGER 参数表: spec §4.1 全键在册且全为数值(键先行, 票面要求 3; 数值可调只断键集)', () => {
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}}});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8'), ctx, {filename: 'config.js'});
  const e = vm.runInContext('({HUNGER: typeof HUNGER === "undefined" ? null : HUNGER})', ctx);
  assert.ok(e.HUNGER, 'HUNGER 表在册(CAMPFIRE 之后 TANK 之前键先行, spec §5.2)');
  const KEYS = ['max', 'initHunger', 'initSat', 'initExh', 'exhMax', 'regenMin', 'regenBeatS',
    'regenHp', 'regenExh', 'fastBeatS', 'fastSatCost', 'starveBeatS', 'starveHp', 'starveFloorHp',
    'sprintMin', 'eatS', 'sickExh', 'runExh', 'swimExh', 'jumpExh', 'sprintJumpExh',
    'attackExh', 'hurtExh', 'breakExh'];
  for (const k of KEYS) {
    assert.strictEqual(typeof e.HUNGER[k], 'number', 'HUNGER.' + k + ' 在册且为数值(spec §4.1)');
  }
});

test('index.html script 行: hunger-core.js 在册且居 campfire-fx-core 之后 adventure 之前(spec §5.5)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const iCore = html.indexOf('js/hunger-core.js');
  const iFx = html.indexOf('js/campfire-fx-core.js');
  const iAdv = html.indexOf('js/modes/adventure.js');
  assert.ok(iCore >= 0, 'script 行在册(票面要求 4; 不同步行 boot 冒烟探不到——文件计数双向)');
  assert.ok(iFx >= 0 && iAdv >= 0, '锚: 既有行在册(装具自检)');
  assert.ok(iCore > iFx && iCore < iAdv, '加载序: campfire-fx-core → hunger-core → adventure(-core 家族相邻)');
});

/* ============ 死亡救护口径(T-FOR-08, D 稿 S-2): HungerCore.rescue ============
   规格权威 docs/design/death-rescue-transition-visual-spec.md v1.0.2 表 SETTLE:
   饥饿 = 死亡前 ÷ 2 向下取整(J-2)、饱和清零(J-3)、耗竭清零(派生默认案);
   三节拍累加器同时清零。模型常量与 MAX 同列、不读 config(参数全注入纪律——
   rescue 只吃 st)。reset(20/5/0)保留给新档/读档缺键与体验馆 inPlace 路径。 */

/* rescue 在册守卫(红因纪律 conventions §7.4: 方法缺位先落断言红, 不让 TypeError
   混进装具炸计数——coreReady 同款口径收窄到新入口) */
function rescueReady() {
  assert.ok(HungerCore && typeof HungerCore.rescue === 'function',
      'HungerCore.rescue 在册(死亡救护口径新纯函数, D 稿 S-2)');
}

test('rescue 减半: 偶数/奇数/0/20 → floor(h/2)(表 SETTLE「死亡前 ÷ 2, 向下取整」)', () => {
  rescueReady();
  for (const [h, want] of [[20, 10], [19, 9], [7, 3], [2, 1], [1, 0], [0, 0]]) {
    const st = HungerCore.mkState();
    st.hunger = h;
    HungerCore.rescue(st);
    assert.strictEqual(st.hunger, want, 'hunger ' + h + ' → ' + want + '(floor(h/2))');
  }
});

test('rescue 清零: 饱和/耗竭/三节拍累加器就地清零; sat≤hunger 不变式与值域 [0,20] 不动', () => {
  rescueReady();
  const st = HungerCore.mkState();
  st.hunger = 15; st.sat = 4.5; st.exh = 3.9;
  st.regenAcc = 1.25; st.fastAcc = 0.4; st.starveAcc = 2;
  HungerCore.rescue(st);
  assert.strictEqual(st.sat, 0, '饱和清零(裁决 J-3: 看不见的储备垫不留)');
  assert.strictEqual(st.exh, 0, '耗竭清零(派生口径默认案: 干净起步)');
  assert.strictEqual(st.regenAcc, 0, '自然回血累加器清零(三节拍累加器同时清零)');
  assert.strictEqual(st.fastAcc, 0, '快速回血累加器清零');
  assert.strictEqual(st.starveAcc, 0, '饿伤累加器清零');
  assert.ok(st.hunger >= 0 && st.hunger <= 20, '值域不动 [0,20]');
  assert.ok(st.sat <= st.hunger, 'sat ≤ hunger 不变式(spec §9-6)');
});

test('rescue 形状: 只吃 st 零参数注入(不读 config——模型常量同 MAX 列); 就地改账返回同引用', () => {
  rescueReady();
  assert.strictEqual(HungerCore.rescue.length, 1, '签名 rescue(st)——零 H 表注入面(不读 config)');
  const st = HungerCore.mkState();
  st.hunger = 9;
  assert.strictEqual(HungerCore.rescue(st), st, '就地改账并返回同引用(reset 同款惯例)');
  assert.strictEqual(st.hunger, 4, '9 → 4(floor(9/2))');
});

test('跨表不漂移: js/items-core.js 全部食物条目营养字段合法且 eatPolicy 端到端通过', () => {
  coreReady();
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}}});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'items-core.js'), 'utf8'),
      ctx, {filename: 'items-core.js'});
  const items = JSON.parse(vm.runInContext('JSON.stringify(ITEMS)', ctx));
  const foods = Object.entries(items).filter(([, it]) => 'food' in it);
  assert.ok(foods.length >= 10, 'ITEMS 应含 ≥10 种食物条目');
  for (const [id, it] of foods) {
    assert.ok(typeof it.food === 'number' && it.food > 0, id + ' food 应为正数');
    assert.ok(typeof it.sat === 'number' && it.sat >= 0, id + ' sat 应为非负数');
    assert.ok(!('full' in it), id + ' 不应保留已退役的 full 旗标');
    const st = mkSt({hunger: 8, sat: 1});
    const r = HungerCore.eatPolicy(st, it, {rnd: () => 0.99, sickExh: H.sickExh});
    assert.strictEqual(r.canEat, true, id + ' 饥饿态可吃');
    assert.strictEqual(st.hunger, Math.min(20, 8 + it.food), id + ' hunger 入账准确');
    assert.ok(Math.abs(st.sat - Math.min(1 + it.sat, st.hunger)) < 1e-9, id + ' sat 入账与上限钳制准确');
    const stFull = mkSt({hunger: 20, sat: 5});
    const rFull = HungerCore.eatPolicy(stFull, it, {rnd: () => 0.99, sickExh: H.sickExh});
    assert.strictEqual(rFull.canEat, !!it.heal, id + ' 满腹语义: 仅 heal 食物可吃');
  }
});
