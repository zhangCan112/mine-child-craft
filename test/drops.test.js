'use strict';
/* 掉落物实体库 (js/drops.js) 单测 — node --test (零依赖)
   运行: node --test test/drops.test.js
   加载器: 同一 vm context 依次执行 config.js + mob-registry.js + items-core.js + held-item.js + drops.js —
   精确镜像浏览器 <script defer> 的共享词法环境(drops.js 顶层纯函数段零 THREE 零 DOM,
   壳段 THREE/DOM 惰性创建, 无桩时 spawn 不建 Sprite、实体逻辑照跑, 见其文件头)。
   groundTop 以平地桩注入(恒 11, 与 test/mobs.test.js 同口径 → 悬浮线 = 12.35)。
   本文件另承担三张注册表的交叉断言(工单 T7 核心价值, 防改表漏改注册):
   MOB_DROPS/BLOCKS.drop 引用的物品 id ⊆ ITEMS · ITEMS 工具(除 shears)⊆ HeldItems.defs ·
   MOB_DROPS 键 ⊆ MOB_TYPES。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadDrops(extra) {
  const ctx = vm.createContext(Object.assign({console, groundTop: () => 11}, extra));
  for (const f of ['config.js', 'mob-registry.js', 'items-core.js', 'held-item.js', 'drops.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__d = {Drops, rollDrops, rollBlockDrop, pickupCheck, resolveIcon,' +
      ' ITEMS, MOB_DROPS, MOB_TYPES, BLOCKS, HeldItems};', ctx);
  return ctx.__d;
}

/* 顺序掷骰桩: 依次吐出给定序列(种子化断言依赖「rolls 先保底后加成、再 rare」的取数顺序) */
const seqRand = (seq) => () => seq.shift();

/* ============ 加载: 共享词法环境的顶层接口 ============ */

test('加载: 顶层暴露四个纯函数 + Drops 壳(spawn/update/render/clear/list/onCollect)', () => {
  const h = loadDrops();
  ['rollDrops', 'rollBlockDrop', 'pickupCheck', 'resolveIcon'].forEach(
      (f) => assert.strictEqual(typeof h[f], 'function', f));
  ['spawn', 'update', 'render', 'clear', 'list', 'onCollect',
    'rollDrops', 'rollBlockDrop', 'pickupCheck', 'resolveIcon'].forEach(
      (f) => assert.strictEqual(typeof h.Drops[f], 'function', 'Drops.' + f));
});

test('加载: drops.js 不定义全局 iconOf(T8 的 icons.js 将提供, 引擎只消费不收口)', () => {
  const ctx = vm.createContext({console, groundTop: () => 11});
  for (const f of ['config.js', 'items-core.js', 'drops.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  assert.strictEqual(vm.runInContext('typeof iconOf', ctx), 'undefined');
});

/* ============ rollDrops: MOB_DROPS 掷骰(保底必得 · 50% 加成 · rare 独立) ============ */

/* 掷骰结果断言用宽松 deepEqual: 对象/数组产自 vm context, deepStrictEqual 会因
   跨 realm 原型不同而误判(test/blocks-fields.test.js 先例) */
const eq = assert.deepEqual;

test('rollDrops 保底必得: 加成与稀有全不中时仍有保底 1(儿童配平的底线)', () => {
  const h = loadDrops();
  eq(h.rollDrops('zombie', seqRand([0.99, 0.99])),
      [{id: 'rotten_flesh', n: 1}]);
  eq(h.rollDrops('skeleton', seqRand([0.99])), [{id: 'bone', n: 1}]);
  eq(h.rollDrops('slime', seqRand([0.5])),
      [{id: 'slimeball', n: 1}], '加成掷边界: rand 恰 0.5 不算中(< 0.5 才加成)');
});

test('rollDrops 50% 加成掷: 掷中 +1 · rand=0 必中 · 五怪全表掷骰形状', () => {
  const h = loadDrops();
  eq(h.rollDrops('zombie', seqRand([0.4, 0.99])),
      [{id: 'rotten_flesh', n: 2}], '加成掷中一次 → 保底 1 + 1');
  eq(h.rollDrops('creeper', seqRand([0.0])),
      [{id: 'gunpowder', n: 2}], 'rand=0 是加成掷的下界(必中)');
  eq(h.rollDrops('spider', seqRand([0.9])), [{id: 'string', n: 1}]);
  eq(h.rollDrops('slime', seqRand([0.3])), [{id: 'slimeball', n: 2}]);
});

test('rollDrops rare 独立掷骰: 与加成掷互不相干(两个方向都验)', () => {
  const h = loadDrops();
  eq(h.rollDrops('zombie', seqRand([0.9, 0.04])),
      [{id: 'rotten_flesh', n: 1}, {id: 'iron_ingot', n: 1}],
      '加成不中但稀有中(0.04 < 0.05) → 额外铁锭 1');
  eq(h.rollDrops('zombie', seqRand([0.4, 0.05])),
      [{id: 'rotten_flesh', n: 2}],
      '加成中但稀有不中(0.05 不小于 0.05) → 无铁锭');
});

test('rollDrops 未注册怪种返回空数组(掉落表未收录 = 不掉落, 不抛错)', () => {
  /* 2026-11-01 按族补齐后 43 战斗怪全覆盖(反向守门在 mob-registry.test.js),
     「真实键无条目」仅剩 mix 伪类型——它不是怪, 不掉落; no_such_mob 兜未注册键 */
  const {rollDrops} = loadDrops();
  eq(rollDrops('mix', seqRand([])), []);
  eq(rollDrops('no_such_mob', seqRand([])), []);
});

test('rollDrops F4 农场四怪: 牛/羊双条目按序掷, 猪/鸡单肉+副产物(设计稿 §4.5)', () => {
  const h = loadDrops();
  /* 牛: 生牛肉保底+加成中, 皮革保底不中加成 */
  eq(h.rollDrops('cow', seqRand([0.3, 0.9])),
      [{id: 'raw_beef', n: 2}, {id: 'leather', n: 1}], '牛肉 1+1 · 皮革保底 1');
  /* 羊: 羊毛与生羊肉双保底, 加成全不中 */
  eq(h.rollDrops('sheep', seqRand([0.9, 0.9])),
      [{id: 'wool', n: 1}, {id: 'raw_mutton', n: 1}]);
  /* 猪/鸡: 单条肉 + 副产物(鸡) */
  eq(h.rollDrops('pig', seqRand([0.9])), [{id: 'raw_porkchop', n: 1}]);
  eq(h.rollDrops('chicken', seqRand([0.1, 0.1])),
      [{id: 'raw_chicken', n: 2}, {id: 'feather', n: 2}], '双条目各保底 1+加成 1');
});

/* ============ rollBlockDrop: BLOCKS.drop 三元组(保底 + 概率额外 +1) ============ */

test('rollBlockDrop 保底: 概率 0 的条组(rand=0 下界也不加成) · 黏土一次掉 4', () => {
  const h = loadDrops();
  eq(h.rollBlockDrop(h.BLOCKS[3], seqRand([0.0])),
      [{id: 'cobble', n: 1}], '石头: 概率 0 → rand=0 也不加成');
  eq(h.rollBlockDrop(h.BLOCKS[49], seqRand([0.0])),
      [{id: 'clay_ball', n: 4}], '黏土: 保底 4 一次到位');
});

test('rollBlockDrop 概率边界: 草丛保底 0 — 恰 0.5 不掉 · 0.49 掉 1 个种子', () => {
  const h = loadDrops();
  const tuft = h.BLOCKS[40];
  eq(h.rollBlockDrop(tuft, seqRand([0.5])), [],
      '保底 0 + 概率不中 → 空手(条目不出现)');
  eq(h.rollBlockDrop(tuft, seqRand([0.49])), [{id: 'wheat_seeds', n: 1}]);
});

test('rollBlockDrop 多条目混合: 树叶三件各自独立掷(无保底) · 熟麦 1 小麦 + 1~2 种子', () => {
  const h = loadDrops();
  eq(h.rollBlockDrop(h.BLOCKS[7], seqRand([0.11, 0.11, 0.11])),
      [{id: 'sapling', n: 1}],
      '只有树苗掷中(0.11<0.12), 苹果/木棍未中且无保底(设计稿 D7 口径)');
  eq(h.rollBlockDrop(h.BLOCKS[7], seqRand([0.03, 0.03, 0.05])),
      [{id: 'sapling', n: 1}, {id: 'apple', n: 1}, {id: 'stick', n: 1}],
      '三件全中: 各 1 个');
  eq(h.rollBlockDrop(h.BLOCKS[45], seqRand([0.9, 0.49])),
      [{id: 'wheat', n: 1}, {id: 'wheat_seeds', n: 2}]);
});

test('rollBlockDrop 无掉落字段/空表 → 空数组(创造专属方块与防错网)', () => {
  const h = loadDrops();
  eq(h.rollBlockDrop(h.BLOCKS[10], seqRand([])), []);
  eq(h.rollBlockDrop({name: '裸定义'}, seqRand([])), []);
  eq(h.rollBlockDrop(null, seqRand([])), []);
});

test('rollBlockDrop 第三参: 剪刀 × shearDrop 掷专属表(D2) · 不传/非剪刀回落默认表', () => {
  const h = loadDrops();
  eq(h.rollBlockDrop(h.BLOCKS[7], seqRand([0.0]), {id: 'shears'}),
      [{id: 'leaves', n: 1}],
      '剪刀剪树叶 → 掉树叶方块本身(专属表保底 1)');
  eq(h.rollBlockDrop(h.BLOCKS[7], seqRand([0.11, 0.11, 0.11]), {id: 'shovel_diamond'}),
      [{id: 'sapling', n: 1}],
      '非剪刀持具走默认概率表(爆炸/错工具同口径)');
  eq(h.rollBlockDrop(h.BLOCKS[7], seqRand([0.11, 0.11, 0.11])),
      [{id: 'sapling', n: 1}],
      '不传工具(TNT 爆炸路径) → 默认表');
  eq(h.rollBlockDrop(h.BLOCKS[3], seqRand([0.0]), {id: 'shears'}),
      [{id: 'cobble', n: 1}],
      '无 shearDrop 的方块持剪刀 → 照默认表');
  eq(h.rollBlockDrop(null, seqRand([]), {id: 'shears'}), [], '裸定义/null 持剪刀也不炸');
});

/* ============ pickupCheck: 2.5 格真空吸附 / 0.6 格收集(三维距离) ============ */

test('pickupCheck 距离边界: 恰 0.6 收集 · 0.6+ 吸附 · 恰 2.5 吸附 · 2.5+ 不理睬', () => {
  const {pickupCheck} = loadDrops();
  const at = (x, y, z) => ({x, y, z});
  const origin = at(0, 0, 0);
  assert.strictEqual(pickupCheck(origin, at(0.6, 0, 0)), 'collect', '<=0.6 收集(含等号)');
  assert.strictEqual(pickupCheck(origin, at(0, 0.6, 0)), 'collect', 'y 轴同样计入三维距离');
  assert.strictEqual(pickupCheck(origin, at(0.61, 0, 0)), 'attract');
  assert.strictEqual(pickupCheck(origin, at(2.5, 0, 0)), 'attract', '<=2.5 吸附(含等号)');
  assert.strictEqual(pickupCheck(origin, at(0, 2.4, 0.7)), 'attract', '斜向三维距离 hypot(2.4,0.7)=2.5');
  assert.strictEqual(pickupCheck(origin, at(2.51, 0, 0)), 'far');
  assert.strictEqual(pickupCheck(origin, at(0, 3, 0)), 'far', '脚下隔着 3 格高差也吸不到');
});

/* ============ resolveIcon: 图标出口延迟绑定(iconOf 可选, emoji 兜底) ============ */

test('resolveIcon: 无全局 iconOf 时读 ITEMS.icon 兜底 · 未注册物品给 ❓', () => {
  const {resolveIcon} = loadDrops();
  eq(resolveIcon('coal'), {emoji: '⚫'});
  eq(resolveIcon('no_such_item'), {emoji: '❓'});
});

test('resolveIcon: 运行时存在全局 iconOf(T8)则优先, 返回像素图 dataURL', () => {
  const h = loadDrops({iconOf: (id) => 'data:image/png;base64,' + id});
  eq(h.resolveIcon('coal'), {url: 'data:image/png;base64,coal'});
});

/* ============ 壳段: 实体生命周期(vm 无 THREE/DOM, 纯实体逻辑直测) ============ */

test('壳: spawn 入队并返回实体引用 · 无 THREE/DOM 环境不建 Sprite 也不炸', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  const e = Drops.spawn('coal', 2, 10, 16, 10);
  assert.strictEqual(Drops.list().length, 1);
  assert.strictEqual(Drops.list()[0], e, '返回实体即内部引用(list 只读约定)');
  assert.strictEqual(e.id, 'coal');
  assert.strictEqual(e.n, 2);
  assert.strictEqual(e.sprite, null, '无 THREE/DOM 时不建 Sprite');
  assert.strictEqual(e.gone, false);
  Drops.clear();
});

test('壳: 落地弹跳恰一次 → 贴地悬浮(y 在悬浮线上下摆动)', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  const e = Drops.spawn('bone', 1, 10, 16, 10);
  let bounceFrames = 0; let settled = false;
  for (let i = 0; i < 240 && !settled; i++) {
    Drops.update(1 / 30, null);
    if (Math.abs(e.y - 12.35) < 1e-9 && e.vy > 0) bounceFrames++; // 触地瞬间被弹起
    if (e.grounded) settled = true;
  }
  for (let i = 0; i < 30; i++) Drops.update(1 / 30, null); // 静置后再观察 1 秒
  assert.ok(settled, '应已触地静止');
  assert.strictEqual(bounceFrames, 1, '落地弹跳恰一次');
  assert.ok(e.grounded && e.bounced);
  assert.ok(Math.abs(e.y - 12.35) <= 0.06 + 1e-9, '悬浮在 12.35 附近 ±0.06 摆动, 实际 ' + e.y);
  assert.strictEqual(e.vy, 0, '静止后垂直速度归零');
  Drops.clear();
});

test('壳: 2.5 格真空吸附加速飞向玩家 · 玩家走远后停止并复位吸附速度', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  const e = Drops.spawn('coal', 1, 10, 16, 10);
  for (let i = 0; i < 240; i++) Drops.update(1 / 30, null); // 先落地静置(出生散布会挪动落点)
  // 玩家摆在实际落点旁 2.4 格(吸附圈内、收集圈外) — 断言不依赖随机散布
  const player = {x: e.x, y: e.y, z: e.z + 2.4};
  const dist = () => Math.hypot(e.x - player.x, e.y - player.y, e.z - player.z);
  const d0 = dist();
  for (let i = 0; i < 3; i++) Drops.update(1 / 30, player);
  const d1 = dist();
  assert.ok(d1 < d0, '吸附中距离递减(' + d0.toFixed(3) + ' → ' + d1.toFixed(3) + ')');
  assert.ok(e.pullV > 0, '吸附速度在累积(加速飞向玩家)');
  player.z = e.z + 40; // 玩家走远
  const xLeft = e.x;
  for (let i = 0; i < 5; i++) Drops.update(1 / 30, player);
  assert.strictEqual(e.x, xLeft, '出圈后水平位置不再变化');
  assert.strictEqual(e.pullV, 0, '出圈后吸附速度复位');
  Drops.clear();
});

test('壳: 0.6 格收集 — onCollect(itemId, n) 恰一次 · 多回调都收到 · 实体离场', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let gotA = null; let gotB = null;
  Drops.onCollect((id, n) => {
    gotA = [id, n];
  });
  Drops.onCollect((id, n) => {
    gotB = [id, n];
  });
  const e = Drops.spawn('iron_ingot', 2, 10, 16, 10);
  for (let i = 0; i < 240; i++) Drops.update(1 / 30, null); // 落地静置
  Drops.update(1 / 30, {x: e.x, y: e.y, z: e.z}); // 玩家踩在掉落物上
  Drops.update(1 / 30, {x: e.x, y: e.y, z: e.z}); // 再喂一帧确认不重复
  assert.deepStrictEqual(gotA, ['iron_ingot', 2]);
  assert.deepStrictEqual(gotB, ['iron_ingot', 2]);
  assert.strictEqual(Drops.list().length, 0, '收集后实体离场');
  Drops.clear();
});

test('壳: 回调返回 false = 拒收(背包满) — 掉落物停在地上, 冷却结束后再试', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let calls = 0; let accept = false;
  Drops.onCollect((id, n) => {
    calls++; return accept;
  });
  const e = Drops.spawn('gunpowder', 1, 10, 16, 10);
  for (let i = 0; i < 240; i++) Drops.update(1 / 30, null);
  const on = {x: e.x, y: e.y, z: e.z};
  Drops.update(1 / 30, on);
  assert.strictEqual(calls, 1, '触发过一次拒收');
  assert.strictEqual(Drops.list().length, 1, '拒收后掉落物留在场上');
  assert.ok(e.rejectT > 0, '进入拒收冷却');
  for (let i = 0; i < 30; i++) Drops.update(1 / 30, on); // 冷却 1.2s 内不吸附不收集
  assert.strictEqual(calls, 1, '冷却期内不再重试');
  accept = true;
  for (let i = 0; i < 30; i++) Drops.update(1 / 30, on); // 冷却结束 → 重试收集
  assert.strictEqual(calls, 2, '冷却结束重试');
  assert.strictEqual(Drops.list().length, 0, '这次收下了');
  Drops.clear();
});

test('壳: 3 分钟到期静默消失(不触发收集回调)', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let calls = 0;
  Drops.onCollect(() => {
    calls++;
  });
  Drops.spawn('string', 1, 10, 16, 10);
  // 玩家在场但远在吸附圈外(3 格+): 验证的是「不收集也会到期」, 而非玩家不在场
  for (let i = 0; i < 1806; i++) Drops.update(0.1, {x: 20, y: 12, z: 20}); // 180.6s
  assert.strictEqual(Drops.list().length, 0, '超时实体消失');
  assert.strictEqual(calls, 0, '到期消失不是收集');
  Drops.clear();
});

test('壳: clear 清空实体并解除收集回调(与 Mobs.clear 同口径, 切模式不残留闭包)', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let calls = 0;
  Drops.onCollect(() => {
    calls++;
  });
  const e = Drops.spawn('slimeball', 1, 10, 16, 10);
  Drops.clear();
  assert.strictEqual(Drops.list().length, 0);
  Drops.update(1 / 30, {x: e.x, y: e.y, z: e.z});
  assert.strictEqual(calls, 0, 'clear 后回调已解除');
});

/* ============ 丢弃件 opts(2026-10, docs/bag-and-drop-design.md §1) ============ */

test('壳: stillT 静默秒 — 玩家踩在身上也不收集, 到期后照常收', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let calls = 0;
  Drops.onCollect(() => {
    calls++;
  });
  const e = Drops.spawn('leather', 1, 10, 16, 10, {stillT: 5});
  for (let i = 0; i < 60; i++) Drops.update(1 / 30, null); // 落地静置(2s, 静默窗同步流逝)
  const on = {x: e.x, y: e.y, z: e.z};
  for (let i = 0; i < 60; i++) Drops.update(1 / 30, on); // 累计 4s < 5s: 静默期内
  assert.strictEqual(calls, 0, '静默期内不收集(扔出不秒吃回)');
  for (let i = 0; i < 40; i++) Drops.update(1 / 30, on); // 越过 5s
  assert.strictEqual(calls, 1, '静默结束照常收集');
  Drops.clear();
});

test('壳: holdFar — 站在身边不理睬, 离开过吸附圈一次才解锁, 回来即收', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let calls = 0;
  Drops.onCollect(() => {
    calls++;
  });
  const e = Drops.spawn('leather', 1, 10, 16, 10, {holdFar: true});
  for (let i = 0; i < 240; i++) Drops.update(1 / 30, null); // 落地静置
  const on = {x: e.x, y: e.y, z: e.z};
  for (let i = 0; i < 120; i++) Drops.update(1 / 30, on); // 站 4s: 不吃回
  assert.strictEqual(calls, 0, '站着不动不收集(holdFar 门未开)');
  for (let i = 0; i < 120; i++) Drops.update(1 / 30, {x: e.x + 5, y: e.y, z: e.z}); // 走远 5 格
  assert.strictEqual(e.holdFar, false, '观察到一次「远」即解锁');
  for (let i = 0; i < 60; i++) Drops.update(1 / 30, on); // 回到身上
  assert.strictEqual(calls, 1, '回来后被收集(下次靠近自动拾取)');
  Drops.clear();
});

test('壳: life 覆盖 — 丢弃件 10 分钟存留不受 3 分钟默认到期影响', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  Drops.spawn('leather', 1, 10, 16, 10, {life: 600});
  for (let i = 0; i < 1806; i++) Drops.update(0.1, {x: 20, y: 12, z: 20}); // 180.6s: 默认寿命已尽
  assert.strictEqual(Drops.list().length, 1, '10 分钟存留件此刻还活着');
  for (let i = 0; i < 4200; i++) Drops.update(0.1, {x: 20, y: 12, z: 20}); // 再走 420s
  assert.strictEqual(Drops.list().length, 0, '到 600s 照样到期');
  Drops.clear();
});

test('壳: dur 随件 + 定向初速 — 收集回调第三参带回耐久, vx/vz 覆盖随机散布', () => {
  const {Drops} = loadDrops();
  Drops.clear();
  let got = null;
  Drops.onCollect((id, n, dur) => {
    got = [id, n, dur];
  });
  const e = Drops.spawn('pick_iron', 1, 10, 16, 10, {vx: 2, vz: 0, dur: 123, stillT: 2, holdFar: true});
  assert.strictEqual(e.vx, 2, '定向初速生效(不被随机散布覆盖)');
  assert.strictEqual(e.vz, 0);
  for (let i = 0; i < 240; i++) Drops.update(1 / 30, null); // 落地
  e.holdFar = false; // 测试直开门(解锁路径已单测)
  e.rejectT = 0;
  Drops.update(1 / 30, {x: e.x, y: e.y, z: e.z});
  assert.deepStrictEqual(got, ['pick_iron', 1, 123], '耐久原样回带(模式层据此不重铸)');
  Drops.clear();
});

/* ============ 交叉断言(工单核心价值): 三张注册表互查 ============ */

test('交叉: MOB_DROPS 与 BLOCKS.drop 引用的全部物品 id ⊆ ITEMS(防改表漏改注册)', () => {
  const h = loadDrops();
  const missing = [];
  for (const [type, tbl] of Object.entries(h.MOB_DROPS)) {
    for (const entry of (tbl.rolls || [])) {
      if (!h.ITEMS[entry[0]]) missing.push('MOB_DROPS.' + type + '.rolls → ' + entry[0]);
    }
    for (const entry of (tbl.rare || [])) {
      if (!h.ITEMS[entry[0]]) missing.push('MOB_DROPS.' + type + '.rare → ' + entry[0]);
    }
  }
  for (const [bid, def] of Object.entries(h.BLOCKS)) {
    for (const entry of (def.drop || [])) {
      if (!h.ITEMS[entry[0]]) missing.push('BLOCKS[' + bid + '].drop → ' + entry[0]);
    }
  }
  assert.strictEqual(missing.length, 0, '掉落表引用了未注册物品: ' + missing.join(', ') + ' 实 ' + missing.length);
});

test('交叉: ITEMS 工具 id ⊆ HeldItems.defs(Avatar.setItem 直用; shears 观感已补齐)', () => {
  const h = loadDrops();
  /* shears 曾因无手持观感豁免(白色板状口径)——2026-10-28 剪刀像素薄片
     def 落地(held-item shears 条目), 豁免集清空、断言全额收紧 */
  /* 金/下界合金 8 工具豁免(装备 T1 时序登记)——T3 mkToolDef 扩两阶落地
     (gold/netherite 生成 8 条 def), 豁免集清空、断言全额收紧 */
  const exempt = new Set([]);
  const kinds = new Set(['pick', 'axe', 'sword', 'shovel', 'hoe']);
  const missing = Object.entries(h.ITEMS)
      .filter(([id, it]) => it.tool && kinds.has(it.tool.kind) && !exempt.has(id))
      .map(([id]) => id)
      .filter((id) => !h.HeldItems.defs[id]);
  assert.strictEqual(missing.length, 0, '工具物品缺手持物 def: ' + missing.join(', ') + ' 实 ' + missing.length);
});

test('交叉: MOB_DROPS 键 ⊆ MOB_TYPES(掉落表引用的怪种必须真实存在)', () => {
  const h = loadDrops();
  for (const k of Object.keys(h.MOB_DROPS)) {
    assert.ok(h.MOB_TYPES[k], 'MOB_TYPES 应注册 ' + k);
  }
});

/* ============ 地下空间感知(2026-10-30 副本掉落回归修复, mobs.js groundUnderAt 同款) ============
   副本巨洞是从岩体里掏的: 列顶 groundTop=穹顶岩壳——旧口径 restYAt 恒读列顶,
   掉落物第一帧被吸上穹顶外(击杀掉落/丢弃物瞬移失踪, 用户实测「打了 N 个一个没掉」)。
   修后列顶远高于掉落物时从脚位向下扫描, 贴脚下洞底; 地表语义(平地桩)不回归。 */

test('壳: 地下空间感知 — 列顶远高于掉落物时贴脚下洞底(副本瞬移穹顶回归钉)', () => {
  /* 副本地貌桩: 列顶恒 40(穹顶岩壳), y≤6 实心岩体、y7 起腔内全空 */
  const h = loadDrops({groundTop: () => 40, getBlock: (x, y, z) => (y <= 6 ? 3 : 0)});
  const e = h.Drops.spawn('gunpowder', 1, 10, 8, 10);
  for (let i = 0; i < 240; i++) h.Drops.update(1 / 30, null);
  assert.ok(Math.abs(e.y - 7.35) < 0.12,
      '贴脚下洞底悬浮线 7.35(洞底顶+1+HOVER), 实测 ' + e.y.toFixed(2));
  assert.ok(e.y < 20, '不瞬移穹顶(修前 restYAt=列顶+1 → 41.35), 实测 ' + e.y.toFixed(2));
  /* 地表语义不回归: 平地桩(groundTop 11 ≤ 脚+1.5)悬浮线仍 12.35 */
  const h2 = loadDrops({getBlock: () => 0});
  const e2 = h2.Drops.spawn('gunpowder', 1, 10, 16, 10);
  for (let i = 0; i < 240; i++) h2.Drops.update(1 / 30, null);
  assert.ok(Math.abs(e2.y - 12.35) < 0.1, '地表悬浮线 12.35 不变, 实测 ' + e2.y.toFixed(2));
});

/* ============ 格内细件掉落与硬度(T-W6a C12) ============ */

test('格内细件掉落(T-W6a C12 钉): 半砖/楼梯/栅栏各掉对应物品 1; 叠成整块掉对应半砖物品 2(雪块×4 同构)', () => {
  /* 钉非红: C1 已把 drop 行落进 BLOCKS(结构即 id), rollBlockDrop 消费同表
     ——本测作用是防后续卡改坏(回归钉), 红方如实归档不充红(§12.0 纪律) */
  const h = loadDrops();
  const one = (bid, item, msg) => eq(h.rollBlockDrop(h.BLOCKS[bid], seqRand([0.0])),
      [{id: item, n: 1}], msg);
  one(83, 'slab_planks', '木板下半砖掉 slab_planks×1');
  one(84, 'slab_planks', '木板上半砖掉 slab_planks×1');
  one(86, 'slab_cobble', '圆石下半砖');
  one(87, 'slab_cobble', '圆石上半砖');
  for (const [bid, item] of [[89, 'stairs_planks'], [90, 'stairs_planks'],
    [91, 'stairs_planks'], [92, 'stairs_planks'], [93, 'stairs_cobble'],
    [94, 'stairs_cobble'], [95, 'stairs_cobble'], [96, 'stairs_cobble'],
    [97, 'fence_planks']]) {
    one(bid, item, '细件 ' + bid + ' 掉 ' + item + '×1');
  }
  eq(h.rollBlockDrop(h.BLOCKS[85], seqRand([0.0])), [{id: 'slab_planks', n: 2}],
      '木板叠成整块挖掉掉 2 块半砖(WAD-13, 雪块×4 同构)');
  eq(h.rollBlockDrop(h.BLOCKS[88], seqRand([0.0])), [{id: 'slab_cobble', n: 2}],
      '圆石叠成整块掉 2');
});

test('格内细件硬度与工具=母方块(T-W6a C12 守): 同一工具下 breakTime(细件) 与母方块相等(C1 已抄平 hard/tool/tier)', () => {
  /* 独立 vm 链(config → items-core → inventory-core → craft-core), 不动共享 loadDrops */
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'items-core.js', 'inventory-core.js', 'craft-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  const g = vm.runInContext('({breakTime, mkStack, BLOCKS})', ctx);
  const pairs = [[83, 6], [84, 6], [85, 6], [89, 6], [90, 6], [91, 6], [92, 6], [97, 6],
    [86, 4], [87, 4], [88, 4], [93, 4], [94, 4], [95, 4], [96, 4]];
  for (const [did, pid] of pairs) {
    assert.strictEqual(g.breakTime(g.BLOCKS[did], null).time,
        g.breakTime(g.BLOCKS[pid], null).time,
        '徒手: 细件 ' + did + ' 与母方块 ' + pid + ' breakTime 相等');
    assert.strictEqual(g.breakTime(g.BLOCKS[did], null).drops,
        g.breakTime(g.BLOCKS[pid], null).drops, '徒手掉落门禁一致');
  }
  assert.strictEqual(g.breakTime(g.BLOCKS[83], g.mkStack('axe_wood')).time,
      g.breakTime(g.BLOCKS[6], g.mkStack('axe_wood')).time, '木斧下木板半砖与木板相等');
  assert.strictEqual(g.breakTime(g.BLOCKS[86], g.mkStack('pick_stone')).time,
      g.breakTime(g.BLOCKS[4], g.mkStack('pick_stone')).time, '石镐下圆石半砖与圆石相等');
});

/* ============ C8 地面高查询(G4): 细件支撑悬浮线 ============ */

test('掉落物: C8 细件支撑悬浮线 — 下半砖上 11.85(红) / 栅栏上 12.35(守 格顶封顶)', () => {
  /* 装具: 平地桩 groundTop 11(格索引口径, 稳态 12.35 同既有钉); 细件经
     getBlock 落在 (10,11,10); 出生 {vx:0,vz:0} 压散布, 直落细件格。
     下半砖顶面 11.5 → 悬浮线 11.5+HOVER 0.35 = 11.85
     (红因: 现码只认列顶 11 → 12.35, 离砖顶 0.85 悬空);
     栅栏不作支撑, 以格顶封顶 → 12.35(守, 与平地同读数)。 */
  const settleY = (partId) => {
    const {Drops} = loadDrops({
      getBlock: (x, y, z) => (x === 10 && y === 11 && z === 10 ? partId : 0),
    });
    Drops.clear();
    const e = Drops.spawn('coal', 1, 10.5, 16, 10.5, {vx: 0, vz: 0});
    let grounded = false;
    for (let i = 0; i < 240 && !grounded; i++) {
      Drops.update(1 / 30, null);
      grounded = e.grounded;
    }
    for (let i = 0; i < 30; i++) Drops.update(1 / 30, null); /* 静置 1s 过波谷 */
    assert.ok(grounded, '应已触地静止(partId ' + partId + ')');
    const y = e.y;
    Drops.clear();
    return y;
  };
  const brickY = settleY(83);
  assert.ok(Math.abs(brickY - 11.85) <= 0.06 + 1e-9,
      '下半砖上悬浮线 11.85(砖顶+HOVER ±0.06 摆动), 实际 ' + brickY);
  const fenceY = settleY(97);
  assert.ok(Math.abs(fenceY - 12.35) <= 0.06 + 1e-9,
      '栅栏上悬浮线 12.35(格顶封顶 ±0.06 摆动), 实际 ' + fenceY);
});

/* ============ T-W6b 顺手改(评审 advisory 路由): drops 侧格参考查询改名 ============
   drops.js 私有函数与 Mobs.groundHeightUnder(站立高语义)同名异义——drops 版
   返回「格参考值」(半高件=件顶 top-0.5, +1 留在 restYAt 外置), 改名
   groundRefUnder 消同名异义(reviewer 观察项 1)。行为零变化: 支撑/封顶/
   地下扫描全语义不动(上方 C8 细件支撑测试守), 本条是源码切片守门
   (conventions.test.js 源码切片同款形态), 防同名异义回潮。 */
test('T-W6b 改名守门: js/drops.js 零 groundHeightUnder 残留(格参考查询已改名 groundRefUnder)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'drops.js'), 'utf8');
  assert.ok(!src.includes('groundHeightUnder'),
      'drops.js 不应再有 groundHeightUnder(与 Mobs.groundHeightUnder 站立高语义同名异义; ' +
      '格参考查询已改名 groundRefUnder, 头注同步)');
});
