'use strict';
/* 数学冒险岛关卡库纯逻辑单测 — node --test (零依赖)
   运行: node --test test/math-levels.test.js
   覆盖: 六族元数据/变体表(3 常规+1~2 挑战, 挑战全带 rule) · mathParamsFor
   双轨曲线(数值轨带内微升永不越带 · 推理轨分段单调 · 定性跳变概率坡道 ·
   认知负荷红线 组块≤4/线索≤3/每关只动一个维度) · 120 关编排不变量
   (G4 扩容四带×30 · 配重 16/20/24 · 带内末次=挑战 · 带末 boss · 带首复习 ·
   情境关 12 · 数值轨关卡层红线: 逐关参数 ≤ 本带上限) ·
   通过门槛/三星(挑战挂钩与回溯) · 战利品池合法性/掷骰概率边界
   (池概率和=1 · 教学豁免 · 连对保底 · 同 seed 同输出) · 存档迁移幂等
   加载器: vm context 依次执行 rand-core.js + items-core.js + inventory-core.js +
   camp-core.js + math-levels.js, 镜像浏览器 <script defer> 共享词法环境(相对序同
   index.html); 图标/日期串以 stub 注入(focus-paradigms.test.js 同款) */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function loadMathLevels() {
  const sandbox = {
    console, Math, JSON, Object, Array, Date, Number,
    /* 依赖注入: MATH_META 图标构造期解析 mcIcon(focus-icons.js, 加载序在前);
       mathTodayStr 调用期解析 budgetDateStr(daily-budget.js 的唯一拼装点) */
    mcIcon: (n) => 'data:icon:' + n,
    budgetDateStr(t) {
      const d = new Date(t);
      return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  /* rand-core(掷骰 LCG)与 inventory-core(授予流语义)排在 math-levels 之前 — 与 index.html 相对序一致;
     camp-core(图章/日期/loot 机制基座)排在 math-levels 之前 — MathStampBook 构造期即用 */
  for (const f of ['rand-core.js', 'items-core.js', 'inventory-core.js', 'camp-core.js', 'math-levels.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__ml = { MATH_FAMILIES, MATH_META, MATH_VARIANTS, MATH_RANGES,
      MATH_CONTEXTS, mathParamsFor, MATH_NUM_KEYS, MATH_LEVELS, mathPassed, mathStars, mathLevelStars,
      mathFamChallengeDone, MATH_LOOT,
      rollMathLoot, grantMathLoot, MATH_LOG_KEEP_DAYS,
      mathTodayStr, mathDayIndex, trimMathLog,
      mathLogFamBand, mathPanelMatrix, mathPanelCsv, mathPanelTrend,
      MATH_STAMP_KINDS, MATH_STAMP_DAILY, MATH_STAMP_REWARDS, MATH_STAMP_REWARD_TEXT,
      MATH_STAMP_KEEP_DAYS, mathStampRecord, mathStampTrim, mathStampCount,
      mathStampMilestones, mathStampRewardsDue, mathStampRewardFor, mathStampNextLine,
      MATH_SAVE_DEFAULTS, migrateMathSave,
      add, mkInventory, count, INV_SLOTS, ITEMS, stackMax };
  `, ctx);
  return sandbox.__ml;
}

/* 浮点近似比较(曲线端点/档位概率来自设计稿字面值, 容 1e-9 舍入) */
function near(actual, want, msg) {
  assert.ok(Math.abs(actual - want) < 1e-9, (msg || '') + ' 期望 ' + want + ', 实为 ' + actual);
}
/* 某参数在 tier 1..19 上的整条曲线 */
function tierCurve(ml, family, key) {
  return Array.from({length: 19}, (_, k) => ml.mathParamsFor(family, k + 1)[key]);
}

/* ============ 120 关螺旋编排不变量(design §4.1 / plan §7 / G4 扩容) ============ */

test('MATH_LEVELS: 共 120 关 = 四带×30, 带 0 前六关教学(六族序), 带末 boss', () => {
  const ml = loadMathLevels();
  const L = ml.MATH_LEVELS;
  assert.strictEqual(L.length, 120, 'G4 扩容: 100→120(用户拍板)');
  for (let i = 0; i < 120; i++) {
    const band = Math.floor(i/30);
    assert.strictEqual(L[i].i, i, '关卡号连续');
    assert.strictEqual(L[i].band, band, '第 ' + (i+1) + ' 关属带 ' + band);
    assert.ok(ml.MATH_FAMILIES.includes(L[i].family), '每关归属六族之一');
    assert.ok(typeof L[i].variant === 'string', '每关带变体 id');
    assert.ok(L[i].params && typeof L[i].params === 'object', '每关带参数');
    assert.ok(L[i].tier >= 1 && L[i].tier <= 19, 'tier 顶格 19 截断');
  }
  for (let j = 0; j < 6; j++) {
    const lv = L[j];
    assert.strictEqual(lv.kind, 'tutorial', '带 0 第 ' + (j+1) + ' 关为教学');
    assert.strictEqual(lv.tier, 1);
    assert.strictEqual(lv.family, ml.MATH_FAMILIES[j], '教学关按六族顺序');
  }
  for (let b = 0; b < 4; b++) {
    const boss = L[b*30 + 29];
    assert.strictEqual(boss.kind, 'boss', '带 ' + b + ' 末关为 boss');
    assert.strictEqual(boss.band, b);
  }
});

test('MATH_LEVELS: 带 1~3 带首两关复习(kind=review, tier=上一带顶档), 带 0 无复习', () => {
  const ml = loadMathLevels();
  const L = ml.MATH_LEVELS;
  for (let j = 0; j < 2; j++) {
    assert.strictEqual(L[j].kind, 'tutorial', '带 0 无复习(教学开局)');
  }
  for (let b = 1; b < 4; b++) {
    for (let j = 0; j < 2; j++) {
      const rv = L[b*30 + j];
      assert.strictEqual(rv.kind, 'review', '带 ' + b + ' 第 ' + (j+1) + ' 关为复习');
      assert.strictEqual(rv.tier, b*4, '复习回访上一带顶档(tier=' + b*4 + ')');
      assert.ok(['craft', 'hop'].includes(rv.family), '复习落在数与运算主线族');
    }
  }
  /* 全表 kind 分布锁定(G4): plan/mirror 双挑战 → challenge 29 = 4 族×4 带
     单挑战 16 + mirror(1+2+2+2) 7 + plan(1+1+2+2) 6; 轮转 104 = 29+75 */
  const kinds = {};
  for (const lv of L) kinds[lv.kind] = (kinds[lv.kind] || 0) + 1;
  assert.strictEqual(kinds.review, 6);
  assert.strictEqual(kinds.tutorial, 6);
  assert.strictEqual(kinds.boss, 4);
  assert.strictEqual(kinds.challenge, 29, '六族×四带挑战关, mirror/plan 双挑战变体各占一');
  assert.strictEqual(kinds.normal, 75);
});

test('MATH_LEVELS: 六族配重 count/pattern=16, craft/hop=24, mirror/plan=20(G4 扩容拍板)', () => {
  const ml = loadMathLevels();
  const want = {count: 16, craft: 24, hop: 24, mirror: 20, plan: 20, pattern: 16};
  const got = {};
  for (const f of ml.MATH_FAMILIES) got[f] = 0;
  for (const lv of ml.MATH_LEVELS) got[lv.family]++;
  assert.deepStrictEqual(got, want,
      '配重口径: 教学/复习/挑战/boss 都计入族账(boss 记 sections 首族), 总和=120');
});

/* 该族该带出场的挑战变体序列(带内末 N 次轮转按序填, 旧挑战在前) */
function bandChallenges(ml, f, band) {
  return ml.MATH_VARIANTS[f]
      .filter((v) => v.kind === 'challenge' && (v.introBand || 0) <= band)
      .map((v) => v.id);
}

test('MATH_LEVELS: 每族带内末 N 次轮转=挑战序列(N=带内解锁挑战数), tier=band*4+k', () => {
  const ml = loadMathLevels();
  const L = ml.MATH_LEVELS;
  for (let b = 0; b < 4; b++) {
    for (const f of ml.MATH_FAMILIES) {
      /* 轮转流 = 教学关+normal+challenge(复习/boss 是带外加固, 不占轮转) */
      const occ = [];
      for (let j = 0; j < 30; j++) {
        const lv = L[b*30 + j];
        if (lv.family === f && lv.kind !== 'review' && lv.kind !== 'boss') occ.push(lv);
      }
      assert.ok(occ.length >= 3 && occ.length <= 5,
          f + ' 带 ' + b + ' 轮转出现 3~5 次, 实为 ' + occ.length);
      const chList = bandChallenges(ml, f, b);
      /* 末 N 次出现按序=挑战序列(旧挑战在前, 新变体殿后) */
      for (let n = 0; n < occ.length; n++) {
        const rem = occ.length - n; // 距末次的剩余出现数
        if (rem <= chList.length) {
          assert.strictEqual(occ[n].kind, 'challenge',
              f + ' 带 ' + b + ' 倒数第 ' + rem + ' 次出现=挑战');
          assert.strictEqual(occ[n].variant, chList[chList.length - rem],
              f + ' 带 ' + b + ' 挑战序列位: ' + occ[n].variant);
        } else {
          assert.ok(occ[n].kind === 'normal' || occ[n].kind === 'tutorial',
              f + ' 带 ' + b + ' 第 ' + (n+1) + ' 次出现为常规/教学');
        }
        assert.strictEqual(occ[n].tier, Math.min(19, b*4 + n + 1),
            f + ' 带 ' + b + ' 第 ' + (n+1) + ' 次出现 tier=band*4+k');
      }
    }
  }
});

test('MATH_LEVELS: 新挑战变体带位约束 — dualview 只在带 2+, bridge 带 1+', () => {
  const ml = loadMathLevels();
  for (const lv of ml.MATH_LEVELS) {
    if (lv.variant === 'dualview') {
      assert.ok(lv.band >= 2, 'dualview 带 ' + lv.band + ' < 2(二年级观察物体同频)');
      assert.strictEqual(lv.kind, 'challenge', 'dualview 只在挑战位');
    }
    if (lv.variant === 'bridge') {
      assert.ok(lv.band >= 1, 'bridge 带 ' + lv.band + ' < 1');
      assert.strictEqual(lv.kind, 'challenge', 'bridge 只在挑战位');
    }
  }
  const dv = ml.MATH_LEVELS.filter((lv) => lv.variant === 'dualview');
  const br = ml.MATH_LEVELS.filter((lv) => lv.variant === 'bridge');
  assert.ok(dv.length >= 2, 'dualview 有出场(带 2/3 各至少一次)');
  assert.ok(br.length >= 3, 'bridge 有出场(带 1~3 各至少一次)');
});

test('MATH_LEVELS: 轮转槽均匀交错 — 带内同族不相邻, 每带每族次数符合编排表', () => {
  const ml = loadMathLevels();
  const L = ml.MATH_LEVELS;
  /* 每带每族轮转次数(G4 编排表: 轮转 104 槽, 配重见上) */
  const want = [
    {count: 3, craft: 4, hop: 4, mirror: 4, plan: 4, pattern: 4}, // 带 0: 6 教学+23 轮转
    {count: 4, craft: 5, hop: 4, mirror: 5, plan: 5, pattern: 4}, // 带 1~3: 2 复习+27 轮转
    {count: 4, craft: 4, hop: 5, mirror: 5, plan: 5, pattern: 4},
    {count: 4, craft: 5, hop: 5, mirror: 5, plan: 5, pattern: 3},
  ];
  for (let b = 0; b < 4; b++) {
    const seq = [];
    const got = {};
    for (const f of ml.MATH_FAMILIES) got[f] = 0;
    for (let j = 0; j < 30; j++) {
      const lv = L[b*30 + j];
      if (lv.kind === 'review' || lv.kind === 'boss' || lv.kind === 'tutorial') continue;
      seq.push(lv.family);
      got[lv.family]++;
    }
    assert.deepStrictEqual(got, want[b], '带 ' + b + ' 每族轮转次数(编排表锁死)');
    for (let k = 1; k < seq.length; k++) {
      assert.ok(seq[k] !== seq[k-1],
          '带 ' + b + ' 轮转槽 ' + seq[k] + ' 与前槽同族相邻(交错练习+间隔复习)');
    }
    /* 带 0: 首个轮转槽不与末关教学同族(教学期先见基础玩法) */
    if (b === 0) {
      assert.notStrictEqual(seq[0], ml.MATH_FAMILIES[5], '带 0 首槽不接 pattern 教学关');
    }
  }
});

test('MATH_LEVELS: 常规关变体轮换 — 每族三个常规范型全部出场, 挑战变体只在挑战位', () => {
  const ml = loadMathLevels();
  for (const f of ml.MATH_FAMILIES) {
    const regular = ml.MATH_VARIANTS[f].filter((v) => v.kind !== 'challenge').map((v) => v.id);
    const seen = new Set();
    for (const lv of ml.MATH_LEVELS) {
      if (lv.family === f && (lv.kind === 'normal' || lv.kind === 'review')) seen.add(lv.variant);
    }
    for (const id of regular) {
      assert.ok(seen.has(id), f + ' 常规变体 ' + id + ' 有出场');
    }
    for (const ch of ml.MATH_VARIANTS[f].filter((v) => v.kind === 'challenge')) {
      const occ = ml.MATH_LEVELS.filter((lv) => lv.variant === ch.id);
      assert.ok(occ.every((lv) => lv.kind === 'challenge' || lv.kind === 'boss'),
          f + ' 挑战变体 ' + ch.id + ' 只出现在挑战位(挑战关/boss 节)');
    }
  }
});

test('MATH_LEVELS: boss 三族★★串联 sections(对齐 focus 大师关先例), 名义族=首节族', () => {
  const ml = loadMathLevels();
  /* 各节 = 该族该带挑战序列的末位变体(新变体殿后=boss 节取同档):
     带 2 偶带 mirror 节=bridge · 带 3 奇带 plan 节=dualview 自然落位 */
  const lastChallenge = (f, b) => bandChallenges(ml, f, b).pop();
  for (let b = 0; b < 4; b++) {
    const boss = ml.MATH_LEVELS[b*30 + 29];
    assert.ok(Array.isArray(boss.sections) && boss.sections.length === 3,
        '带 ' + b + ' boss 三段串联');
    const fams = boss.sections.map((s) => s.family);
    assert.strictEqual(new Set(fams).size, 3, '三节三族不重');
    assert.strictEqual(boss.family, fams[0], 'boss 记账在 sections 首族(配重口径)');
    assert.ok(['craft', 'hop'].includes(boss.family), 'boss 名义族在主线族(配重 24 的两个)');
    for (const sec of boss.sections) {
      assert.strictEqual(sec.variant, lastChallenge(sec.family, b),
          '各节=该族该带末次挑战变体: ' + sec.family + '/' + sec.variant);
      assert.ok(sec.params && typeof sec.params === 'object', '各节带参数');
      /* 节 tier = 该族该带末次挑战关的 tier(同带同难度口径) */
      const chals = ml.MATH_LEVELS.filter((lv) =>
        lv.band === b && lv.family === sec.family && lv.kind === 'challenge');
      assert.ok(chals.length >= 1, sec.family + ' 带 ' + b + ' 有挑战关(节参数取同档)');
      const lastChal = chals[chals.length - 1];
      assert.strictEqual(sec.variant, lastChal.variant, '节变体=带内末次挑战变体');
      assert.strictEqual(sec.tier, lastChal.tier);
    }
    /* 偶带/奇带轮换覆盖全部六族(两带一轮) */
  }
  const evenFams = ml.MATH_LEVELS[29].sections.map((s) => s.family).sort();
  const oddFams = ml.MATH_LEVELS[59].sections.map((s) => s.family).sort();
  assert.deepStrictEqual([...evenFams, ...oddFams].sort(), [...ml.MATH_FAMILIES].sort(),
      '带 0/带 1 的 boss 六族全覆盖(后续两带重复该组合)');
  /* G4: 带 2 boss 的 mirror 节走 bridge, 带 3 boss 的 plan 节走 dualview */
  assert.ok(ml.MATH_LEVELS[89].sections.some((s) => s.family === 'mirror' && s.variant === 'bridge'),
      '带 2 boss mirror 节=bridge(新变体接入 boss 串联)');
  assert.ok(ml.MATH_LEVELS[119].sections.some((s) => s.family === 'plan' && s.variant === 'dualview'),
      '带 3 boss plan 节=dualview');
});

test('MATH_LEVELS: 每关 params = 族曲线 → 变体级覆写 → 带钳制(单一权威派生)', () => {
  const ml = loadMathLevels();
  for (const lv of ml.MATH_LEVELS) {
    let p = ml.mathParamsFor(lv.family, lv.tier, lv.i);
    /* 变体级覆写(变体表单一权威)是第一段合法偏离: trials 压次(G2 先例) ·
        tune 曲线(G4 新变体推理档/候选/视图/预算) — 期望值按同一序应用 */
    const meta = (ml.MATH_VARIANTS[lv.family] || []).find((x) => x.id === lv.variant);
    const a = {...lv.params};
    if (meta && meta.tune) {
      p = meta.tune(p, lv.tier);
    }
    if (meta && meta.trials) {
      delete a.trials;
      delete p.trials;
    }
    /* 带钳制段(三段口径末段): 数值轴按关卡自身 band 钳回本带上限 —
        轮转流 k 可达 5, tier=band*4+k 溢到下一带区间时曲线按 tier
        派生带会取到下一带数值(推理档不钳, 保住 bridge band1=reverse
        等已钉口径) */
    for (const key of ml.MATH_NUM_KEYS[lv.family]) {
      p[key] = Math.min(p[key], ml.MATH_RANGES[lv.band]);
    }
    assert.deepStrictEqual(a, {...p},
        '第 ' + (lv.i+1) + ' 关参数 = 曲线+变体覆写+带钳制');
  }
});

/* ============ 通过门槛 / 三星(design §4.2, 挑战挂钩 plan D4) ============ */

test('mathPassed: 教学关恒过, 常规/复习 70% 门槛, 挑战 80%, boss 聚合按单关口径', () => {
  const ml = loadMathLevels();
  const tut = ml.MATH_LEVELS[0];
  assert.strictEqual(tut.kind, 'tutorial');
  assert.strictEqual(ml.mathPassed(tut, {acc: 0}), true, '教学关零分也过(零压力)');
  const norm = ml.MATH_LEVELS.find((lv) => lv.kind === 'normal');
  assert.strictEqual(ml.mathPassed(norm, {acc: 0.69}), false, '常规 69% 不通过');
  assert.strictEqual(ml.mathPassed(norm, {acc: 0.70}), true, '常规 70% 边界通过');
  const rev = ml.MATH_LEVELS.find((lv) => lv.kind === 'review');
  assert.strictEqual(ml.mathPassed(rev, {acc: 0.70}), true, '复习关同常规口径');
  const chal = ml.MATH_LEVELS.find((lv) => lv.kind === 'challenge');
  assert.strictEqual(ml.mathPassed(chal, {acc: 0.79}), false, '挑战 79% 不通过(附加题水平)');
  assert.strictEqual(ml.mathPassed(chal, {acc: 0.80}), true, '挑战 80% 边界通过');
  const boss = ml.MATH_LEVELS.find((lv) => lv.kind === 'boss');
  assert.strictEqual(ml.mathPassed(boss, {acc: 0.69}), false);
  assert.strictEqual(ml.mathPassed(boss, {acc: 0.70}), true, 'boss 聚合三段按单关 70% 口径');
});

test('mathPassed: 探索容错线 — balance 2/3 过·1/3 不过, bridge 1/2 过·0/2 不过, 常规挑战 6/7·5/7 维持 0.80', () => {
  const ml = loadMathLevels();
  const bal = ml.MATH_LEVELS.find((lv) => lv.kind === 'challenge' && lv.variant === 'balance');
  const brg = ml.MATH_LEVELS.find((lv) => lv.kind === 'challenge' && lv.variant === 'bridge');
  assert.ok(bal && brg, 'balance/bridge 挑战关在编排中(变体表显式 trials 覆写)');
  assert.strictEqual(ml.mathPassed(bal, {acc: 2 / 3, correct: 2, trials: 3}), true,
      'balance 2/3 过(容错线 correct ≥ trials−1, 搬动试错长交互)');
  assert.strictEqual(ml.mathPassed(bal, {acc: 1 / 3, correct: 1, trials: 3}), false,
      'balance 1/3 不过');
  assert.strictEqual(ml.mathPassed(brg, {acc: 0.5, correct: 1, trials: 2}), true, 'bridge 1/2 过');
  assert.strictEqual(ml.mathPassed(brg, {acc: 0, correct: 0, trials: 2}), false, 'bridge 0/2 不过');
  assert.strictEqual(
      ml.mathStars(bal, {acc: 2 / 3, correct: 2, trials: 3, maxStreakErr: 0}, false), 1,
      '容错过关 1 星(2 星仍看 85%, 容错线不动星线)');
  /* 常规挑战(无变体 trials 覆写)维持 acc≥0.80 */
  const reg = ml.MATH_LEVELS.find((lv) => lv.kind === 'challenge' &&
      !((ml.MATH_VARIANTS[lv.family] || []).find((x) => x.id === lv.variant) || {}).trials);
  assert.ok(reg, '有无覆写的常规挑战关');
  assert.strictEqual(ml.mathPassed(reg, {acc: 6 / 7, correct: 6, trials: 7}), true,
      '常规挑战 6/7 过(维持 0.80)');
  assert.strictEqual(ml.mathPassed(reg, {acc: 5 / 7, correct: 5, trials: 7}), false,
      '常规挑战 5/7 不过');
  /* st 异常(缺 correct/trials)回落 acc 线 — 老口径兜底不炸 */
  assert.strictEqual(ml.mathPassed(bal, {acc: 0.79}), false, '缺 correct 回落: 79% 不过');
  assert.strictEqual(ml.mathPassed(bal, {acc: 0.80}), true, '缺 correct 回落: 80% 过');
});

test('mathStars: 1星通过 / 2星 85% / 3星 95%且无连续3错且该族当带挑战已过(注入)', () => {
  const ml = loadMathLevels();
  const norm = ml.MATH_LEVELS.find((lv) => lv.kind === 'normal');
  const good = {acc: 0.96, maxStreakErr: 1};
  assert.strictEqual(ml.mathStars(norm, {acc: 0.69}, true), 0, '未通过=0 星(1星=通过)');
  assert.strictEqual(ml.mathStars(norm, {acc: 0.70}, false), 1);
  assert.strictEqual(ml.mathStars(norm, {acc: 0.85}, false), 2, '2星不看挑战挂钩');
  assert.strictEqual(ml.mathStars(norm, good, false), 2, '未过挑战封顶 2 星');
  assert.strictEqual(ml.mathStars(norm, good, true), 3, '挑战已过点亮第三星(回溯点亮)');
  assert.strictEqual(ml.mathStars(norm, {acc: 0.95, maxStreakErr: 3}, true), 2, '连续 3 错摘第三星');
  assert.strictEqual(ml.mathStars(norm, {acc: 0.94, maxStreakErr: 0}, true), 2, '95% 边界差一口');
  assert.strictEqual(ml.mathStars(ml.MATH_LEVELS[0], {acc: 1}, true), 0, '教学关不计星');
  /* 挑战/boss 关自身不受挂钩注入约束(过关即自成条件) */
  const chal = ml.MATH_LEVELS.find((lv) => lv.kind === 'challenge');
  assert.strictEqual(ml.mathStars(chal, {acc: 0.96, maxStreakErr: 0}, false), 3,
      '挑战关三星不要求 famChallengeDone(它就是那个条件)');
  const boss = ml.MATH_LEVELS.find((lv) => lv.kind === 'boss');
  assert.strictEqual(ml.mathStars(boss, {acc: 0.96, maxStreakErr: 0}, false), 3, 'boss 同');
});

/* ============ 三星回溯点亮(mathLevelStars, spec US35/D4) ============
    结算时素质线达标但挑战未过 → stars 封顶 2 星 + ready 记档;
    补过挑战后地图按 mathLevelStars 重算 → 第三星回溯点亮。 */
test('mathLevelStars: ready 记素质线达标, 补过挑战后回溯点亮第三星(stars 不回写)', () => {
  const ml = loadMathLevels();
  const lv = ml.MATH_LEVELS.find((x) => x.kind === 'normal');
  const save = () => JSON.parse(JSON.stringify(ml.MATH_SAVE_DEFAULTS));
  /* 素质线达标+挑战未过: 结算已存 2 星并记 ready — 地图仍显 2 星 */
  const s1 = save();
  s1.stars[lv.i] = 2;
  s1.ready[lv.i] = true;
  assert.strictEqual(ml.mathLevelStars(s1, lv), 2, '挑战未过: 封顶 2 星');
  /* 补过同族同带挑战: 重算 → 3 星(stars 表保持历史最高, 不回写) */
  s1.challenge[lv.family + ':' + lv.band] = true;
  assert.strictEqual(ml.mathLevelStars(s1, lv), 3, '补过挑战回溯点亮第三星');
  assert.strictEqual(s1.stars[lv.i], 2, 'stars 表不回写(历史最高口径)');
  /* 未达素质线(无 ready)补挑战: 星数不变 */
  const s2 = save();
  s2.stars[lv.i] = 2;
  s2.challenge[lv.family + ':' + lv.band] = true;
  assert.strictEqual(ml.mathLevelStars(s2, lv), 2, '无 ready 补挑战不涨星');
  /* 已存 3 星: 恒 3(挑战表再怎么变不降星) */
  const s3 = save();
  s3.stars[lv.i] = 3;
  assert.strictEqual(ml.mathLevelStars(s3, lv), 3, '历史最高保底');
  /* 教学关不计星; 空 save 防御 */
  assert.strictEqual(ml.mathLevelStars(save(), ml.MATH_LEVELS[0]), 0, '教学关 0 星');
  assert.strictEqual(ml.mathLevelStars(null, lv), 0, '空 save 防御');
});

/* ============ 战利品表与掷骰(design §5, ADR 0002 经济口径) ============ */

test('MATH_LOOT: 六族主题池概率和=1, id 全在 ITEMS 注册可入包, 稀有权重低', () => {
  const ml = loadMathLevels();
  assert.strictEqual(Object.keys(ml.MATH_LOOT).length, 6, '六族各一池');
  for (const f of ml.MATH_FAMILIES) {
    const loot = ml.MATH_LOOT[f];
    let sum = 0;
    for (const id of Object.keys(loot.pool)) {
      sum += loot.pool[id];
      assert.ok(ml.ITEMS[id], f + ' 池的 ' + id + ' 必须在 ITEMS 注册');
      assert.ok(ml.stackMax(id) > 0, id + ' 可入包堆叠');
    }
    assert.ok(Math.abs(sum - 1) < 1e-9, f + ' 池概率和=1, 实为 ' + sum);
    assert.ok(Object.keys(loot.pool).length >= 3, f + ' 池至少三件');
    assert.ok(loot.rare.length >= 1, f + ' 有稀有保底清单');
    for (const rid of loot.rare) {
      assert.ok(hasOwn(loot.pool, rid), f + ' 稀有件 ' + rid + ' 来自本族池');
      assert.ok(loot.pool[rid] <= 0.2, rid + ' 稀有权重低(≤0.2)');
    }
  }
});

/* LCG 首骰独立预言(与实现同常数 — 同 seed 同输出的对照源) */
function lootFirstRoll(seed) {
  let s = seed;
  s = (s*1103515245 + 12345) % 2147483648;
  return s/2147483648;
}

test('rollMathLoot: 教学关豁免 + 答错只奖不罚 — 恒无掉落', () => {
  const ml = loadMathLevels();
  const tut = ml.MATH_LEVELS[0];
  for (const seed of [1, 7, 42, 99, 12345]) {
    assert.strictEqual(ml.rollMathLoot(tut, {ok: true, streak: 99, seed}),
        null, '教学关连对保底也不掉(零压力), seed=' + seed);
    const norm = ml.MATH_LEVELS.find((lv) => lv.kind === 'normal');
    assert.strictEqual(ml.rollMathLoot(norm, {ok: false, streak: 99, seed}),
        null, '答错永不掉(只奖不罚), seed=' + seed);
  }
});

test('rollMathLoot: 正确试次 p=0.45 掷骰 — 首骰边界种子锁定, 产物在本族池', () => {
  const ml = loadMathLevels();
  const norm = ml.MATH_LEVELS.find((lv) => lv.kind === 'normal');
  const poolIds = Object.keys(ml.MATH_LOOT[norm.family].pool);
  let sawDrop = 0; let sawNull = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const got = ml.rollMathLoot(norm, {ok: true, streak: 1, seed}); // 非 3 倍走 p 掷骰
    if (lootFirstRoll(seed) < 0.45) {
      sawDrop++;
      assert.ok(poolIds.includes(got), '首骰<0.45 必掉且∈本族池: seed=' + seed + ' got=' + got);
    } else {
      sawNull++;
      assert.strictEqual(got, null, '首骰≥0.45 不掉: seed=' + seed);
    }
  }
  assert.ok(sawDrop >= 3 && sawNull >= 3, '两分支都有覆盖(掉 ' + sawDrop + ' / 不掉 ' + sawNull + ')');
});

test('rollMathLoot: 连对每满 3 保底稀有 — 跳过 p 掷骰必得稀有件, 同 seed 同输出', () => {
  const ml = loadMathLevels();
  const norm = ml.MATH_LEVELS.find((lv) => lv.kind === 'normal');
  const rare = ml.MATH_LOOT[norm.family].rare;
  for (const seed of [1, 7, 42, 99, 12345, 99991]) {
    for (const streak of [3, 6, 9]) {
      const got = ml.rollMathLoot(norm, {ok: true, streak, seed});
      assert.ok(rare.includes(got), 'streak=' + streak + ' 保底稀有: got=' + got);
      assert.strictEqual(got, ml.rollMathLoot(norm, {ok: true, streak, seed}),
          '同 seed 同输出: seed=' + seed);
    }
    /* 3 倍前一档走普通掷骰(不白给) */
    const near = ml.rollMathLoot(norm, {ok: true, streak: 2, seed});
    assert.ok(near === null || Object.keys(ml.MATH_LOOT[norm.family].pool).includes(near),
        'streak=2 无保底(掷骰口径)');
  }
});

test('rollMathLoot: seed 缺省回落 Math.random — 有掉有不掉且产物不恒定(NaN 回归)', () => {
  const ml = loadMathLevels();
  const norm = ml.MATH_LEVELS.find((lv) => lv.kind === 'normal');
  const poolIds = Object.keys(ml.MATH_LOOT[norm.family].pool);
  let sawDrop = 0; let sawNull = 0;
  const distinct = new Set();
  for (let i = 0; i < 200; i++) {
    // 不传 seed = 运行时真实路径(modes 层调用点); 缺省不回落则 LCG 产 NaN:
    // 掉率虚涨 100% 且取件恒掉池末一键(RandCore.mkRand 缺省回落同款回归)
    const got = ml.rollMathLoot(norm, {ok: true, streak: 1});
    if (got === null) sawNull++;
    else {
      sawDrop++;
      assert.ok(poolIds.includes(got), '缺省 seed 产物∈本族池: got=' + got);
      distinct.add(got);
    }
  }
  assert.ok(sawNull > 50, '200 掷必有大量未中(NaN 时 100% 掉): 不掉 ' + sawNull);
  assert.ok(sawDrop > 10, '200 掷必有命中(p=0.45): 掉 ' + sawDrop);
  assert.ok(distinct.size >= 2, '产物不恒为池末一键: ' + [...distinct].join(','));
});

test('grantMathLoot: 空包逐件入包(granted 全记); 满包余量>0 静默忽略并标 full', () => {
  const ml = loadMathLevels();
  const inv = ml.mkInventory();
  const r1 = ml.grantMathLoot(inv, ['coal', 'planks']);
  assert.deepStrictEqual({...r1, granted: [...r1.granted]}, {granted: ['coal', 'planks'], full: false});
  assert.strictEqual(ml.count(inv, 'coal'), 1, 'coal 已入包');
  assert.strictEqual(ml.count(inv, 'planks'), 1, 'planks 已入包');
  /* 塞满背包再授: 余量>0 的件静默忽略(不入 granted), 每关至多一次满包提示归模式层 */
  const full = ml.mkInventory();
  for (let s = 0; s < ml.INV_SLOTS; s++) ml.add(full, 'stone', 64);
  const r2 = ml.grantMathLoot(full, ['coal', 'dirt']);
  assert.deepStrictEqual({...r2, granted: [...r2.granted]}, {granted: [], full: true});
  assert.strictEqual(ml.count(full, 'coal'), 0, '满包件确实没进');
});

test('rollMathLoot: boss 小节最小 {family, kind} 对象照常掷骰(按小节族取池); null 关防御', () => {
  const ml = loadMathLevels();
  /* runMathBoss 的调用形状(T8 接线): 小节族各自主题化掉落 */
  const sec = {family: 'craft', kind: 'challenge'};
  const pool = Object.keys(ml.MATH_LOOT.craft.pool);
  let sawDrop = false;
  for (let seed = 1; seed < 60; seed++) {
    const got = ml.rollMathLoot(sec, {ok: true, streak: 0, seed});
    if (got) {
      sawDrop = true;
      assert.ok(pool.includes(got), 'boss 小节产物∈小节族池: got=' + got);
    }
  }
  assert.ok(sawDrop, '60 掷必有命中(p=0.45)');
  const mir = ml.rollMathLoot({family: 'mirror', kind: 'challenge'}, {ok: true, streak: 3, seed: 7});
  assert.strictEqual(mir, ml.MATH_LOOT.mirror.rare[0], '小节连对保底走小节族稀有件');
  assert.strictEqual(ml.rollMathLoot(null, {ok: true, streak: 3, seed: 1}), null, 'null 关防御性无掉落');
});

/* ============ 存档形状与迁移(design §4.3) ============ */

test('MATH_SAVE_DEFAULTS/migrateMathSave: 形状齐全(含版本位 v), 修形幂等', () => {
  const ml = loadMathLevels();
  for (const k of ['stars', 'challenge', 'ready', 'stamps', 'stampClaimed', 'stampKind', 'log', 'v']) {
    assert.ok(hasOwn(ml.MATH_SAVE_DEFAULTS, k), 'defaults 形状含 ' + k);
  }
  const dflt = ml.MATH_SAVE_DEFAULTS;
  assert.deepStrictEqual(Object.keys(dflt).sort(),
      ['challenge', 'log', 'ready', 'stampClaimed', 'stampKind', 'stamps', 'stars', 'v']);
  for (const k of ['stars', 'challenge', 'ready', 'stamps', 'log']) {
    assert.ok(dflt[k] && typeof dflt[k] === 'object', 'defaults.' + k + ' 为对象');
  }
  assert.ok(Array.isArray(dflt.stampClaimed), 'defaults.stampClaimed 为数组(集章已领线)');
  assert.strictEqual(dflt.stampKind, 'gem', '缺省宝石章');
  assert.strictEqual(dflt.v, 2, '存档版本位 v=2(G4: 关号语义 25/带→30/带)');
  const null1 = ml.migrateMathSave(null, 1);
  assert.ok(null1 && typeof null1 === 'object', '空档安全');
  assert.strictEqual(null1.v, 2, '空档直接产 v2 形状');
});

test('migrateMathSave v2 一次性迁移: 旧档(无 v)清空 stars/challenge/ready, 保留 stamps/log — 幂等', () => {
  const ml = loadMathLevels();
  /* G4 扩容改动关号语义(每带 25→30 关, 关 i 的族/变体/带全变):
     旧档的 stars(关号→星)/challenge(族:带)/ready(关号) 三表按新编排
     全部失真, 一次性清空(数学岛上线仅一天, 损失可忽略 — 用户拍板);
     stamps 图章与 log 家长日志按日期记账, 不受关号影响, 原样保留 */
  const old = {unlocked: 42, v: undefined, stars: {'3': 2, '99': 1},
    challenge: {'craft:1': true}, ready: {'7': true},
    stamps: {'2026-10-23': 3}, stampKind: 7, stampClaimed: [3],
    log: {'2026-10-23': {'count:0': {acc: 0.8, n: 2}}}};
  const once = ml.migrateMathSave(old, 1);
  assert.deepStrictEqual({...once.stars}, {}, '旧档 stars 清空(关号失真)');
  assert.deepStrictEqual({...once.challenge}, {}, '旧档 challenge 清空');
  assert.deepStrictEqual({...once.ready}, {}, '旧档 ready 清空');
  assert.strictEqual(once.stamps['2026-10-23'], 3, 'stamps 图章按日期保留');
  assert.strictEqual(once.log['2026-10-23']['count:0'].n, 2, 'log 家长日志按日期原样保留');
  assert.strictEqual(once.unlocked, 42, '无关号语义的杂字段原样保留');
  assert.strictEqual(once.v, 2, '迁移后打上 v=2');
  const twice = ml.migrateMathSave(once, 1);
  assert.deepStrictEqual(twice, once, 'v=2 再跑幂等(不再清空)');
  /* v2 档的新进度不会被再次迁移清掉 */
  const played = {...once, stars: {'0': 3}, challenge: {'count:0': true}};
  const thrice = ml.migrateMathSave(played, 1);
  assert.strictEqual(thrice.stars['0'], 3, 'v2 档星级保留');
  assert.strictEqual(thrice.challenge['count:0'], true, 'v2 档挑战表保留');
});

test('migrateMathSave: v2 形内修形照旧 — 损坏字段补空, stampKind 白名单, 存量保留', () => {
  const ml = loadMathLevels();
  const broken = {v: 2, stars: {'3': 2}, challenge: {'craft:1': true},
    stampKind: 7, log: 'broken', ready: 'broken'};
  const once = ml.migrateMathSave(broken, 1);
  assert.strictEqual(once.stars['3'], 2, 'v2 星级原样保留(只修形不清空)');
  assert.strictEqual(once.challenge['craft:1'], true, 'v2 挑战表原样保留');
  assert.deepStrictEqual({...once.ready}, {}, '损坏 ready 修形为空对象(三星回溯档)');
  assert.strictEqual(typeof once.stampKind, 'string', '损坏 stampKind 修形为字符串');
  assert.ok(Array.isArray(once.stampClaimed), 'v2 档缺 stampClaimed 幂等补 []');
  assert.deepStrictEqual({...once.log}, {}, '损坏 log 修形为空对象');
  const twice = ml.migrateMathSave(once, 1);
  assert.deepStrictEqual(twice, once, '连跑幂等(已是好形状再跑原样)');
  /* 数组值修形: typeof [] === 'object', 不拦会把数组长度当天数(mathStampCount) */
  const arr = {v: 2, stamps: ['2026-10-24'], stars: {'3': 2}};
  const fixed = ml.migrateMathSave(arr, 1);
  assert.deepStrictEqual({...fixed.stamps}, {}, '数组 stamps 修形为空对象');
  assert.strictEqual(fixed.stars['3'], 2, '数组修形只动 stamps, 星表原样保留');
});

test('存档日志滚动 90 天: mathDayIndex/trimMathLog 裁剪窗口与非法键', () => {
  const ml = loadMathLevels();
  assert.strictEqual(ml.MATH_LOG_KEEP_DAYS, 90);
  const idx = (y, m, d) => ml.mathDayIndex(y + '-' + m + '-' + d);
  assert.strictEqual(idx(2026, 10, 24) - idx(2026, 10, 1), 23, '同月日差');
  assert.strictEqual(idx(2026, 10, 1) - idx(2026, 9, 30), 1, '跨月连续');
  assert.strictEqual(idx(2027, 1, 1) - idx(2026, 12, 31), 1, '跨年连续');
  assert.ok(Number.isNaN(ml.mathDayIndex('broken')), '损坏串 NaN');
  const log = {};
  log['2026-10-24'] = {a: 1}; // 今天
  log['2026-10-1'] = {b: 2}; // 23 天前 — 保留
  log['2026-7-26'] = {c: 3}; // 90 天前 — 裁掉
  log['2026-7-27'] = {d: 4}; // 89 天前 — 保留
  log['not-a-date'] = {e: 5}; // 非法键 — 丢弃
  log['2026-12-1'] = {f: 6}; // 未来(时钟回拨) — 保留(零惩罚)
  const out = ml.trimMathLog(log, '2026-10-24', 90);
  assert.deepStrictEqual([...Object.keys(out)].sort(),
      ['2026-10-1', '2026-10-24', '2026-12-1', '2026-7-27']);
  assert.deepStrictEqual(log['2026-7-26'], {c: 3}, '不突变入参');
  assert.strictEqual([...Object.keys(ml.trimMathLog(null, '2026-10-24', 90))].length, 0, '空档安全');
  assert.strictEqual(ml.trimMathLog(log, 'broken', 90), log, 'today 非法原样返回(不清档)');
});

test('mathTodayStr: 委托 budgetDateStr 唯一拼装点, 注入时间戳且无前导零', () => {
  const ml = loadMathLevels();
  assert.strictEqual(ml.mathTodayStr(new Date(2026, 9, 5).getTime()), '2026-10-5');
  assert.strictEqual(ml.mathTodayStr(new Date(2030, 11, 31).getTime()), '2030-12-31');
});

/* ============ 图章一本(T8, 形态对齐 focus F7 但数据独立) ============ */

test('MATH_STAMP_*: 自选章图案三选一含缺省 gem, 达成线升序且奖励文案齐(观感奖励, 不解锁玩法)', () => {
  const ml = loadMathLevels();
  assert.ok(Array.isArray(ml.MATH_STAMP_KINDS) && ml.MATH_STAMP_KINDS.length === 3,
      '自选章图案三选一(与专注训练营的图章本独立)');
  assert.ok(ml.MATH_STAMP_KINDS.includes(ml.MATH_SAVE_DEFAULTS.stampKind),
      '缺省章图案在白名单内: ' + ml.MATH_SAVE_DEFAULTS.stampKind);
  assert.ok(ml.MATH_STAMP_DAILY.min === 1 && ml.MATH_STAMP_DAILY.big === 3,
      '当日 ≥1 关盖普通章, 满 3 关盖大章(与日限 6 关同量纲)');
  const lines = Object.keys(ml.MATH_STAMP_REWARDS).map(Number);
  assert.deepStrictEqual(lines, [...lines].sort((a, b) => a - b), '达成线升序');
  assert.strictEqual(Math.min(...lines), 3, '首条达成线 = 3 章(三选一图案奖励)');
  for (const rid of Object.values(ml.MATH_STAMP_REWARDS)) {
    assert.ok(typeof ml.MATH_STAMP_REWARD_TEXT[rid] === 'string' && ml.MATH_STAMP_REWARD_TEXT[rid],
        '奖励有人话文案: ' + rid);
    assert.ok(!/关卡|解锁|难度/.test(ml.MATH_STAMP_REWARD_TEXT[rid]),
        '奖励纯观感, 永不解锁关卡/难度(红线): ' + rid);
  }
});

test('mathStampRecord: 当日计数钳 1~6, 同日取 max 不叠章, 0/负/NaN 不落账, 不突变', () => {
  const ml = loadMathLevels();
  const s0 = {};
  const s1 = ml.mathStampRecord(s0, '2026-10-24', 2);
  assert.strictEqual(s1['2026-10-24'], 2, '当日 2 关落账');
  assert.deepStrictEqual(s0, {}, '不突变入参');
  assert.strictEqual(ml.mathStampRecord(s1, '2026-10-24', 1)['2026-10-24'], 2,
      '重放同日取 max(不回退不叠章)');
  assert.strictEqual(ml.mathStampRecord(s1, '2026-10-24', 9)['2026-10-24'], 6,
      '钳上限 = 日限 6 关');
  assert.strictEqual(ml.mathStampRecord(s1, '2026-10-25', 3)['2026-10-24'], 2,
      '别的日记账不动今天');
  for (const bad of [0, -1, NaN, undefined]) {
    assert.strictEqual(ml.mathStampRecord(s1, '2026-10-26', bad)['2026-10-26'], undefined,
        '无效关数不落账: ' + bad);
  }
});

test('mathStampTrim/mathStampCount: 90 天滚动窗口防膨胀, 集章数 = 有章天数(每天至多 1 枚)', () => {
  const ml = loadMathLevels();
  assert.strictEqual(ml.MATH_STAMP_KEEP_DAYS, 90, '与日志窗口同宽(防存档膨胀)');
  const stamps = {};
  stamps['2026-10-24'] = 3; // 今天
  stamps['2026-7-27'] = 1; // 89 天前 — 保留
  stamps['2026-7-26'] = 2; // 90 天前 — 裁掉
  stamps['bad'] = 1; // 非法键 — 丢弃
  const out = ml.mathStampTrim(stamps, '2026-10-24');
  assert.deepStrictEqual([...Object.keys(out)].sort(), ['2026-10-24', '2026-7-27'], '窗口内外分界');
  assert.strictEqual(ml.mathStampTrim(stamps, 'broken'), stamps, 'today 非法原样返回(不清档)');
  assert.strictEqual(ml.mathStampCount(out), 2, '按天计数(值是关数不是章数)');
  assert.strictEqual(ml.mathStampCount(null), 0, '空档安全');
});

test('mathStampMilestones/RewardsDue/RewardFor: 达成线差集幂等, 60/90…递进线沿用金图章', () => {
  const ml = loadMathLevels();
  assert.strictEqual(ml.mathStampMilestones(2).length, 0, '未到首线无达成');
  assert.deepStrictEqual(ml.mathStampMilestones(7), [3, 7], '表内线升序');
  assert.deepStrictEqual(ml.mathStampMilestones(65), [3, 7, 30, 60], '递进线 60/90…每 30 章');
  assert.deepStrictEqual(ml.mathStampRewardsDue(7, [3]), [7], '已领差集');
  assert.strictEqual(ml.mathStampRewardsDue(7, [3, 7]).length, 0, '全领后空集(幂等)');
  assert.strictEqual(ml.mathStampRewardFor(3), 'stamp_pattern', '3 章 = 三选一图案');
  assert.strictEqual(ml.mathStampRewardFor(60), 'gold_stamp', '递进线沿用金图章');
});

test('mathStampNextLine: 集章进度的下一目标(结算屏/日历头共用口径)', () => {
  const ml = loadMathLevels();
  assert.strictEqual(ml.mathStampNextLine(0), 3);
  assert.strictEqual(ml.mathStampNextLine(3), 7);
  assert.strictEqual(ml.mathStampNextLine(29), 30);
  assert.strictEqual(ml.mathStampNextLine(30), 60, '过 30 后下一目标 = 递进线');
  assert.strictEqual(ml.mathStampNextLine(61), 90);
});

/* ============ mathParamsFor 双轨曲线(design §4.1) ============ */

test('数值轨曲线: 全程单调不降 + 带 0 锚点(曲线层; 关卡层红线=下一测)', () => {
  const ml = loadMathLevels();
  for (const f of ml.MATH_FAMILIES) {
    /* 带内微升 + 跨带不回退: 数值轴全程单调不降(ramp 微升, 不许断崖) */
    for (let t = 1; t < 19; t++) {
      const a = ml.mathParamsFor(f, t)[ml.MATH_NUM_KEYS[f][0]];
      const b = ml.mathParamsFor(f, t+1)[ml.MATH_NUM_KEYS[f][0]];
      assert.ok(b >= a, f + ' ' + ml.MATH_NUM_KEYS[f][0] + ' 单调不降(tier ' + t + '→' + (t+1) + '): ' + a + '→' + b);
    }
  }
  /* 带 0 专项锚点: 一上永不出现 >20 的数(plan D3 数值严格跟带) */
  assert.strictEqual(ml.MATH_RANGES[0], 20);
  for (const f of ml.MATH_FAMILIES) {
    for (let t = 1; t <= 4; t++) {
      assert.ok(ml.mathParamsFor(f, t).max <= 20, f + ' 带 0(tier' + t + ') max ≤ 20');
    }
  }
});

test('数值轨红线(关卡层): 全 120 关逐关 — 每个数值参数 ≤ MATH_RANGES[level.band]', () => {
  const ml = loadMathLevels();
  /* 盲区修复: 按 tier 推带(Math.floor((tier-1)/4))看不见轮转流 k=5 的
     溢位档(tier=band*4+5 派生出下一带数值) — 红线权威断言按关卡自身
     band 字段逐关查(编排/推理档口径见上, 这里只管数值不越带) */
  for (const lv of ml.MATH_LEVELS) {
    assert.ok(lv.params && typeof lv.params === 'object', '第 ' + (lv.i+1) + ' 关带参数');
    for (const key of ml.MATH_NUM_KEYS[lv.family]) {
      const v = lv.params[key];
      assert.ok(typeof v === 'number' && v > 0,
          '第 ' + (lv.i+1) + ' 关 ' + lv.family + '/' + lv.variant + ' ' + key + ' 为正数');
      assert.ok(v <= ml.MATH_RANGES[lv.band],
          '第 ' + (lv.i+1) + ' 关 ' + lv.family + '/' + lv.variant + ' ' + key + '=' + v +
          ' 越本带上限 ' + ml.MATH_RANGES[lv.band] + '(band ' + lv.band + ')');
    }
    if (lv.kind !== 'boss') continue;
    for (const sec of lv.sections) { // boss 三节 params 同口径(chalTier 与 boss 同带)
      for (const key of ml.MATH_NUM_KEYS[sec.family]) {
        assert.ok(sec.params[key] <= ml.MATH_RANGES[lv.band],
            '带 ' + lv.band + ' boss ' + sec.family + ' 节 ' + key + '=' + sec.params[key] + ' 越本带上限');
      }
    }
  }
  /* 修复锚点(回归钉死): 带 0/带 2 的 hop/gaps 挑战关曾用下一带数值 30/200 */
  const g0 = ml.MATH_LEVELS.find((lv) => lv.band === 0 && lv.variant === 'gaps');
  const g2 = ml.MATH_LEVELS.find((lv) => lv.band === 2 && lv.variant === 'gaps');
  assert.ok(g0 && g2, 'hop/gaps 带 0/带 2 各有挑战关(溢位档所在)');
  assert.strictEqual(g0.params.max, 20, '带 0 hop/gaps max 钳回 20(曾 30)');
  assert.strictEqual(g2.params.max, 100, '带 2 hop/gaps max 钳回 100(曾 200)');
});

test('推理轨: single→two-step→reverse→multi-solve 随 tier 分段, 全族一致且单调', () => {
  const ml = loadMathLevels();
  const STAGES = ['single', 'two-step', 'reverse', 'multi-solve'];
  const seg = (t) => Math.min(3, Math.floor((t-1)/4)); // 1-4/5-8/9-12/13-19
  for (const f of ml.MATH_FAMILIES) {
    const curve = tierCurve(ml, f, 'reasoning');
    for (let t = 1; t <= 19; t++) {
      assert.strictEqual(curve[t-1], STAGES[seg(t)],
          f + ' tier' + t + ' 推理档=' + STAGES[seg(t)]);
    }
  }
});

test('概率坡道: 定性跳变引入档 0<值<1, 单调不降至封顶(台阶变坡道, focus 先例)', () => {
  const ml = loadMathLevels();
  const cases = [
    {family: 'count', key: 'mixRate', cap: 0.6}, // 相似干扰物混入
    {family: 'count', key: 'groupRate', cap: 1}, // 按群计数(2/5 个一数)
    {family: 'craft', key: 'bundleRate', cap: 1}, // 位值捆扎(10 根=1 捆)
    {family: 'hop', key: 'zigRate', cap: 0.5}, // 往返/非整十跳
    {family: 'mirror', key: 'layerRate', cap: 1}, // 多层立体图案
    {family: 'plan', key: 'hiddenRate', cap: 1}, // 隐藏块
    {family: 'pattern', key: 'dualRate', cap: 1}, // 双属性规律
  ];
  for (const c of cases) {
    const vals = tierCurve(ml, c.family, c.key);
    const first = vals.findIndex((v) => v > 0);
    assert.ok(first >= 1, c.key + ' 必须在某档引入(非 0 基)');
    for (let t = 0; t < first; t++) assert.strictEqual(vals[t], 0, c.key + ' 引入前(tier ' + (t+1) + ')必须为 0');
    assert.ok(vals[first] > 0 && vals[first] < 1, c.key + ' 引入档(tier ' + (first+1) + ')必须 0<值<1: ' + vals[first]);
    for (let t = first; t < 18; t++) {
      assert.ok(vals[t+1] >= vals[t], c.key + ' 单调不降(tier ' + (t+1) + '→' + (t+2) + '): ' + vals[t] + '→' + vals[t+1]);
    }
    near(vals[18], c.cap, c.key + ' 顶格封顶值');
  }
});

test('认知负荷红线: 一次呈现 ≤4 组块, 线索 ≤3 条(research §2.6 / plan §4)', () => {
  const ml = loadMathLevels();
  for (const f of ml.MATH_FAMILIES) {
    for (let t = 1; t <= 19; t++) {
      const p = ml.mathParamsFor(f, t);
      assert.ok(p.chunks >= 1 && p.chunks <= 4, f + ' tier' + t + ' 组块 ≤4: ' + p.chunks);
      if (p.clueCount !== undefined) {
        assert.ok(p.clueCount >= 1 && p.clueCount <= 3, f + ' tier' + t + ' 线索 ≤3');
      }
      if (p.unitLen !== undefined) {
        assert.ok(p.unitLen >= 2 && p.unitLen <= 4, 'pattern tier' + t + ' 单元长度 2→4(既是规律轴也是组块)');
      }
    }
  }
});

test('每关只动一个维度: 任一 tier 相邻档至多一个定性新事件(Davidson 2006)', () => {
  const ml = loadMathLevels();
  /* 定性事件 = 推理档变化 / 某概率参数首次>0 / 离散结构参数变值;
     数值轴连续微升不算事件(那是坡道本体)。逐族审计全曲线。 */
  const ramps = {count: ['mixRate', 'groupRate'], craft: ['bundleRate'],
    hop: ['zigRate'], mirror: ['layerRate'], plan: ['hiddenRate'],
    pattern: ['dualRate']};
  const discretes = {count: [], craft: [], hop: ['landmark'],
    mirror: [], plan: [], pattern: ['unitLen', 'clueCount']};
  for (const f of ml.MATH_FAMILIES) {
    for (let t = 2; t <= 19; t++) {
      const prev = ml.mathParamsFor(f, t-1);
      const cur = ml.mathParamsFor(f, t);
      const events = [];
      if (prev.reasoning !== cur.reasoning) events.push('reasoning');
      for (const key of ramps[f]) {
        if (!(prev[key] > 0) && cur[key] > 0) events.push(key);
      }
      for (const key of discretes[f]) {
        if (prev[key] !== cur[key]) events.push(key);
      }
      assert.ok(events.length <= 1,
          f + ' tier' + t + ' 同档引入多个定性变化: ' + events.join('+') + '(每关只动一个维度)');
    }
  }
});

/* ============ 六族元数据与变体表 ============ */

test('MATH_FAMILIES/MATH_META: 六族轮转序 A→F, 元数据齐全且话术可 TTS', () => {
  const ml = loadMathLevels();
  assert.deepStrictEqual([...ml.MATH_FAMILIES], ['count', 'craft', 'hop', 'mirror', 'plan', 'pattern'],
      '六族轮转序: 数一数/算一算/跳一跳/摆一摆/搭一搭/找一找');
  for (const f of ml.MATH_FAMILIES) {
    const m = ml.MATH_META[f];
    assert.ok(m && m.name && m.game, f + ' 有名称与游戏名');
    assert.ok(typeof m.icon === 'string' && m.icon.includes('data:icon'),
        f + ' 图标为 mcIcon 惰性字符串拼接(零 DOM)');
    assert.ok(typeof m.rule === 'string' && m.rule.length > 0, f + ' 规则话术非空');
    assert.ok(typeof m.tip === 'function', f + ' 提示话术为函数');
  }
});

test('MATH_META: 各族 tip 全档位有文案且不引用不存在参数', () => {
  const ml = loadMathLevels();
  for (const f of ml.MATH_FAMILIES) {
    for (let tier = 1; tier <= 19; tier++) {
      for (const li of [0, 1, 7, 8]) {
        const s = ml.MATH_META[f].tip(ml.mathParamsFor(f, tier, li));
        assert.ok(typeof s === 'string' && s.length > 0, f + ' tier' + tier + ' tip 有文案');
        assert.ok(!s.includes('undefined') && !s.includes('NaN'),
            f + ' tier' + tier + ' tip 疑似引用不存在的参数: ' + s);
      }
    }
  }
});

test('MATH_VARIANTS: 每族 3 常规 + 挑战(kind=challenge), 名称非空 — G4 起 plan/mirror 双挑战', () => {
  const ml = loadMathLevels();
  /* G4 扩容: plan/dualview(双视角推理) 与 mirror/bridge(最省桥) 入册,
     两族变 3 常规 + 2 挑战(带内末两次轮转各占一), 其余族保持 3+1 */
  const chalWanted = {count: 1, craft: 1, hop: 1, mirror: 2, plan: 2, pattern: 1};
  for (const f of ml.MATH_FAMILIES) {
    const vs = ml.MATH_VARIANTS[f];
    assert.strictEqual(vs.length, 3 + chalWanted[f], f + ' 变体数 = 3 常规 + ' + chalWanted[f] + ' 挑战');
    const regular = vs.filter((v) => v.kind !== 'challenge');
    const chal = vs.filter((v) => v.kind === 'challenge');
    assert.strictEqual(regular.length, 3, f + ' 三个常规范型');
    assert.strictEqual(chal.length, chalWanted[f], f + ' 思维挑战变体(★★) ' + chalWanted[f] + ' 个');
    assert.ok(chal.every((v) => v.kind === 'challenge'));
    for (const v of vs) {
      assert.ok(v.id && v.name, f + ' 变体有 id 与中文名');
    }
  }
  /* 新变体登记口径: dualview 只带 2+(二年级"观察物体"同频), bridge 带 1+ */
  const dv = ml.MATH_VARIANTS.plan.find((v) => v.id === 'dualview');
  const br = ml.MATH_VARIANTS.mirror.find((v) => v.id === 'bridge');
  assert.ok(dv && dv.kind === 'challenge', 'plan/dualview 在册且为挑战');
  assert.strictEqual(dv.introBand, 2, 'dualview 解锁带 2+(二年级观察物体)');
  assert.ok(br && br.kind === 'challenge', 'mirror/bridge 在册且为挑战');
  assert.strictEqual(br.introBand, 1, 'bridge 解锁带 1+');
});

test('MATH_VARIANTS: 挑战变体全部有 rule 话术 — 首遇不听旧族话术(常规走族 rule 是设计内)', () => {
  const ml = loadMathLevels();
  for (const f of ml.MATH_FAMILIES) {
    for (const v of ml.MATH_VARIANTS[f]) {
      if (v.kind !== 'challenge') continue; // 常规范型=族话术讲的原玩法, 回落是设计内
      const ok = (typeof v.rule === 'string' && v.rule.length > 0) ||
          typeof v.rule === 'function';
      assert.ok(ok, f + '/' + v.id + ' 缺 rule(首遇会听旧族话术)');
    }
  }
  /* 抽查五条新补话术讲的是本变体玩法(非族话术) */
  const checks = [
    ['craft', 'blank', '空格'], ['hop', 'gaps', '小旗'], ['mirror', 'tangram', '玻璃格子'],
    ['plan', 'countall', '藏起来'], ['pattern', 'cycle', '规律'],
  ];
  for (const [f, id, word] of checks) {
    const v = ml.MATH_VARIANTS[f].find((x) => x.id === id);
    assert.ok(v.rule.includes(word), f + '/' + id + ' 话术讲本变体玩法(含「' + word + '」): ' + v.rule);
  }
});

/* ============ G4 新变体曲线(变体级 tune 覆写, 数值跟带/推理档重爬) ============ */

test('plan/dualview 曲线: 推理档重置 single→two-step, 候选 2→4, 视图 1→2(正视→双视图)', () => {
  const ml = loadMathLevels();
  const dv = ml.MATH_VARIANTS.plan.find((v) => v.id === 'dualview');
  assert.strictEqual(typeof dv.tune, 'function', '变体级曲线 = 变体表 tune 字段(单一权威)');
  /* dualview 只出现在带 2+(tier 13/17 与 boss 节同档): 带 2 首遇 single,
     带 3 two-step — 推理档在变体内重爬(族默认此处已是 multi-solve) */
  const t13 = dv.tune(ml.mathParamsFor('plan', 13), 13);
  const t17 = dv.tune(ml.mathParamsFor('plan', 17), 17);
  assert.strictEqual(t13.reasoning, 'single', '带 2 首遇: 单步匹配(正视单视图)');
  assert.strictEqual(t13.dualCands, 2, '候选 2 座(≤4 组块红线)');
  assert.strictEqual(t13.dualViews, 1, '单视图谜面(只给正视图)');
  assert.strictEqual(t17.reasoning, 'two-step', '带 3: 两步推理(先正视筛再侧视锁)');
  assert.strictEqual(t17.dualCands, 4, '候选 4 座(恰 LIMITS.chunks)');
  assert.strictEqual(t17.dualViews, 2, '双视图谜面(正+侧)');
  /* tune 只覆写变体级键, 族数值轴(blocks/max)原样保留(数值跟带) */
  const raw = ml.mathParamsFor('plan', 13);
  assert.strictEqual(t13.blocks, raw.blocks, 'blocks 数值轴不动');
  assert.strictEqual(t13.max, raw.max, 'max 数值轴不动');
  /* 认知负荷红线: 候选 ≤4 全档成立 */
  for (let tier = 13; tier <= 19; tier++) {
    const p = dv.tune(ml.mathParamsFor('plan', tier), tier);
    assert.ok(p.dualCands >= 2 && p.dualCands <= 4, 'tier' + tier + ' 候选 2..4');
    assert.ok(p.dualViews >= 1 && p.dualViews <= 2, 'tier' + tier + ' 视图 1..2');
  }
});

test('mirror/bridge 曲线: 推理档沿族轨 reverse→multi-solve, 预算宽松→par(先能过后最省)', () => {
  const ml = loadMathLevels();
  const br = ml.MATH_VARIANTS.mirror.find((v) => v.id === 'bridge');
  assert.strictEqual(typeof br.tune, 'function', '变体级曲线 = 变体表 tune 字段');
  /* bridge 出现档: 带 1 末次(tier9)=reverse · 带 2/3 末次(tier13/17)=multi-solve
     —— 恰与族默认推理轨同段, tune 不覆写 reasoning, 只给预算宽松度 */
  const t9 = br.tune(ml.mathParamsFor('mirror', 9), 9);
  const t13 = br.tune(ml.mathParamsFor('mirror', 13), 13);
  assert.strictEqual(t9.reasoning, 'reverse', '带 1 首遇: 先"能过"(reverse 档)');
  assert.strictEqual(t9.budget, 3, 'reverse 档预算宽松: par+3(只提示不卡线)');
  assert.strictEqual(t13.reasoning, 'multi-solve', '带 2+: 后"最省"(multi-solve 档)');
  assert.strictEqual(t13.budget, 0, 'multi-solve 档预算收紧到 par(+0)');
  const raw = ml.mathParamsFor('mirror', 13);
  assert.strictEqual(t13.span, raw.span, 'span 数值轴不动');
  /* trials 覆写(摆桥一座试次长, balance 同款变体级覆写先例) */
  assert.ok(br.trials >= 2 && br.trials <= 3, 'bridge 每关 2~3 座桥');
});

/* ============ rule 函数形态 / 变体·情境 tip 覆写(G4 修订) ============ */

test('rule 函数形态: dualview 单/双视图两版, measure 无往返档不含「走过去再回来」', () => {
  const ml = loadMathLevels();
  const dv = ml.MATH_VARIANTS.plan.find((v) => v.id === 'dualview');
  assert.strictEqual(typeof dv.rule, 'function', 'dualview rule 为函数形态');
  const single = dv.rule(dv.tune(ml.mathParamsFor('plan', 13), 13)); // 带 2 首遇: dualViews=1
  const dual = dv.rule(dv.tune(ml.mathParamsFor('plan', 17), 17)); // 带 3: dualViews=2
  assert.ok(!single.includes('侧面'), '单视图版不承诺「侧面」句(首遇只有正面一块牌): ' + single);
  assert.ok(single.includes('正面'), '单视图版仍讲正面玩法');
  assert.ok(dual.includes('侧面'), '双视图版含「侧面」句');
  const ms = ml.MATH_CONTEXTS.measure;
  assert.strictEqual(typeof ms.rule, 'function', 'measure rule 为函数形态');
  /* 往返题只在 reverse/multi-solve 档(math-paradigms.js mCountMeasure 的
     round 分支), single/two-step 档不承诺往返 */
  assert.ok(!ms.rule({reasoning: 'single'}).includes('走过去再回来'), 'single 档无往返句');
  assert.ok(!ms.rule({reasoning: 'two-step'}).includes('走过去再回来'), 'two-step 档无往返句');
  assert.ok(ms.rule({reasoning: 'reverse'}).includes('走过去再回来'), 'reverse 档报往返');
  assert.ok(ms.rule({reasoning: 'multi-solve'}).includes('走过去再回来'), 'multi-solve 档报往返');
});

test('tip 覆写: position 报屏流呈现上限 cap 而非族曲线 max, measure tip 用同款 cap 公式', () => {
  const ml = loadMathLevels();
  const pos = ml.MATH_VARIANTS.hop.find((v) => v.id === 'position');
  assert.strictEqual(typeof pos.tip, 'function', 'position 有变体级 tip 覆写');
  const p17 = ml.mathParamsFor('hop', 17); // 带 3: 族 max 200+
  const hi = pos.tip(p17);
  assert.ok(hi.includes('到 100'), '带 3 报屏流 cap=100: ' + hi);
  assert.ok(!hi.includes(String(p17.max)), '不出现族曲线 max ' + p17.max + '(谎报): ' + hi);
  const p3 = ml.mathParamsFor('hop', 3);
  assert.ok(pos.tip(p3).includes('到 ' + p3.max), '带 0 cap=max 原样');
  const ms = ml.MATH_CONTEXTS.measure;
  const m17 = ms.tip(ml.mathParamsFor('count', 17)); // count 带 3 max 上千
  assert.ok(m17.includes('到 60 格'), 'measure 带 3 报呈现上限 60 格: ' + m17);
  const m3 = ml.mathParamsFor('count', 3);
  assert.ok(ms.tip(m3).includes('到 ' + m3.max + ' 格'), '带 0 cap=max 原样');
});

/* ============ 情境挂载(T7): 商店/钟表/测距 — 挂族不独立成族 ============ */

test('MATH_CONTEXTS: 商店/钟表/测距三情境在册, 挂族/名称/话术齐全可 TTS', () => {
  const ml = loadMathLevels();
  const ctx = ml.MATH_CONTEXTS;
  const want = {shop: 'craft', clock: 'hop', measure: 'count'};
  assert.deepStrictEqual([...Object.keys(ctx)].sort(), ['clock', 'measure', 'shop'],
      '三情境恰在册(多余/缺失都算漂移)');
  for (const id of Object.keys(want)) {
    assert.ok(ctx[id], '情境 ' + id + ' 在册');
    assert.strictEqual(ctx[id].family, want[id], id + ' 挂在 ' + want[id] + ' 族(不独立成族)');
    assert.ok(ctx[id].name, id + ' 有中文名');
    const rule = ctx[id].rule;
    assert.ok((typeof rule === 'string' && rule.length > 0) || typeof rule === 'function',
        id + ' 规则话术非空(string 或函数形态)');
    assert.ok(typeof ctx[id].tip === 'function', id + ' 提示话术为函数');
  }
  /* tip 全档位有文案且不引用不存在参数(与族 tip 同口径) */
  for (const id of Object.keys(want)) {
    for (let tier = 1; tier <= 19; tier++) {
      const s = ctx[id].tip(ml.mathParamsFor(want[id], tier));
      assert.ok(typeof s === 'string' && s.length > 0, id + ' tier' + tier + ' tip 有文案');
      assert.ok(!s.includes('undefined') && !s.includes('NaN'), id + ' tier' + tier + ' tip 疑似引用坏参数: ' + s);
    }
  }
});

test('MATH_LEVELS: 情境关 = 每情境族带内首个轮转位 ×4 带(带 0 落第 2 位), kind=normal', () => {
  const ml = loadMathLevels();
  const ctxOf = {};
  for (const id of Object.keys(ml.MATH_CONTEXTS)) ctxOf[ml.MATH_CONTEXTS[id].family] = id;
  const seen = {shop: [], clock: [], measure: []};
  for (const lv of ml.MATH_LEVELS) {
    const id = lv.variant;
    if (!ml.MATH_CONTEXTS[id]) continue;
    assert.strictEqual(ctxOf[lv.family], id, '情境变体挂在登记族上(配重/战利品/日志随族)');
    assert.strictEqual(lv.kind, 'normal', '情境关为常规关(不占挑战/boss/复习/教学位)');
    seen[id].push(lv);
  }
  for (const id of Object.keys(seen)) {
    assert.strictEqual(seen[id].length, 4, id + ' 四关(每带各一), 实为 ' + seen[id].length);
    assert.deepStrictEqual(seen[id].map((lv) => lv.band), [0, 1, 2, 3], id + ' 每带一关');
    for (const lv of seen[id]) {
      const firstK = lv.band === 0 ? 2 : 1; // 带 0 教学关占掉第 1 次出现
      assert.strictEqual(lv.tier, lv.band * 4 + firstK,
          id + ' 带 ' + lv.band + ' 首个轮转位(tier=' + (lv.band * 4 + firstK) + ')');
      assert.deepStrictEqual({...lv.params}, {...ml.mathParamsFor(lv.family, lv.tier, lv.i)},
          '情境关参数与族曲线同源(情境只换皮肤不动难度轴)');
    }
  }
  /* 带 0 的情境关排在六族教学关之后(教学期先见基础玩法) */
  for (const lv of seen.clock.concat(seen.shop, seen.measure)) {
    if (lv.band === 0) assert.ok(lv.i >= 6, '带 0 情境关在教学关之后: i=' + lv.i);
  }
});

/* ============ T9 家长面板聚合(矩阵按 n 加权 / 旧键兼容 / CSV 形状) ============ */

test('mathPanelMatrix: 六族×四带按 n 加权聚合, 挑战单列, 未触族空态', () => {
  const ml = loadMathLevels();
  const mx = ml.mathPanelMatrix({'2026-10-24': {
    'count:0': {acc: 0.5, n: 2}, 'count:2': {acc: 1, n: 2, chalN: 1, chalOk: 1},
  }});
  const count = mx.rows.find((r) => r.family === 'count');
  assert.strictEqual(count.n, 4);
  near(count.acc, 0.75, '族合计 = Σacc·n/Σn');
  near(count.cells[0].acc, 0.5); assert.strictEqual(count.cells[0].n, 2);
  near(count.cells[2].acc, 1); assert.strictEqual(count.cells[2].n, 2);
  assert.strictEqual(count.cells[1].n, 0); assert.strictEqual(count.cells[3].n, 0);
  assert.strictEqual(count.chalN, 1); assert.strictEqual(count.chalOk, 1);
  for (const r of mx.rows) { // 六行齐, 其余族全空态
    assert.strictEqual(typeof r.acc, 'number');
    if (r.family !== 'count') {
      assert.strictEqual(r.n, 0); assert.strictEqual(r.acc, 0);
      for (const c of r.cells) assert.strictEqual(c.n, 0);
    }
  }
  assert.strictEqual(mx.rows.length, ml.MATH_FAMILIES.length);
});

test('mathPanelMatrix: 无冒号旧键只入族合计不入带格, 损坏/未知键防御', () => {
  const ml = loadMathLevels();
  const mx = ml.mathPanelMatrix({'2026-9-5': {
    'hop': {acc: 0.8, n: 5, chalN: 2, chalOk: 1}, // 开发期旧形状(键=族名)
    'bogus:9': {acc: 1, n: 3}, // 未知族 → 整条丢弃
    'broken': null, // 损坏记录跳过
  }});
  const hop = mx.rows.find((r) => r.family === 'hop');
  assert.strictEqual(hop.n, 5); near(hop.acc, 0.8);
  assert.strictEqual(hop.chalN, 2); assert.strictEqual(hop.chalOk, 1);
  for (const c of hop.cells) assert.strictEqual(c.n, 0, '旧键不入学期带格');
  assert.strictEqual(mx.rows.some((r) => r.family === 'bogus'), false, '未知族不入行');
});

test('mathPanelCsv: 表头 26 列, 行按日升序(无前导零日期), 族列含带键聚合, 图章列', () => {
  const ml = loadMathLevels();
  const save = {
    log: {
      '2026-10-24': {'craft:1': {acc: 0.9, n: 4}},
      '2026-9-5': {'craft:1': {acc: 0.5, n: 2}, 'craft': {acc: 0.5, n: 2}},
      '坏日期': {'craft:0': {acc: 1, n: 1}},
    },
    stamps: {'2026-10-24': 6, '2026-9-5': 3},
  };
  const rows = ml.mathPanelCsv(save);
  assert.strictEqual(rows[0].length, 1 + 6 * 4 + 1, '日期 + 六族×4 列 + 图章');
  assert.strictEqual(rows.length, 3, '表头 + 两个合法日期(坏日期过滤)');
  assert.strictEqual(rows[1][0], '2026-9-5', '升序: 9-5 在 10-24 前(无前导零也正确)');
  assert.strictEqual(rows[2][0], '2026-10-24');
  const craftName = ml.MATH_META.craft.name;
  const iAcc = rows[0].indexOf(craftName + '正确率%');
  const iN = rows[0].indexOf(craftName + '次数');
  assert.notStrictEqual(iAcc, -1, '表头含族正确率列');
  assert.strictEqual(rows[1][iN], 4, '旧键+带键同族聚合: 2+2');
  assert.strictEqual(rows[1][iAcc], 50, '聚合正确率 = 50%');
  assert.strictEqual(rows[1][iN + 1], 0, '挑战遇到列');
  assert.strictEqual(rows[rows.length - 1][rows[0].length - 1], 6, '图章列=当日关数');
  const empty = ml.mathPanelCsv({});
  assert.strictEqual(empty.length, 1, '空档只有表头');
});

/* ============ 家长面板族趋势序列(US42 行尾迷你图数据源) ============ */

test('mathPanelTrend: 近 7 个有记录日的族 acc 序列(按日聚合 n 加权, 升序)', () => {
  const ml = loadMathLevels();
  /* 9 个有记录日 → 只回最近 7 个, 升序, 逐日 acc/n */
  const log = {};
  for (let d = 1; d <= 9; d++) log['2026-10-' + d] = {'craft:0': {acc: d / 10, n: 2}};
  const s = ml.mathPanelTrend(log, 'craft');
  assert.strictEqual(s.length, 7, '9 日记录只回最近 7 个有记录日');
  /* Array.from 拷回本 realm 再比(vm context 数组原型跨域, deepStrictEqual 不认) */
  assert.deepStrictEqual(Array.from(s).map((x) => x.day),
      ['2026-10-3', '2026-10-4', '2026-10-5', '2026-10-6', '2026-10-7', '2026-10-8', '2026-10-9'],
      '截最近 7 日且升序');
  assert.ok(Math.abs(s[6].acc - 0.9) < 1e-9, '末日 acc=0.9');
  assert.strictEqual(s[6].n, 2);
  /* 同日多带键按 n 加权(与 mathPanelCsv 族列同口径), 其他族/无记录日不入序列 */
  const log2 = {
    '2026-10-1': {'craft:0': {acc: 1, n: 3}, 'craft:2': {acc: 0.5, n: 1}, 'hop:0': {acc: 0, n: 9}},
    '2026-10-2': {'hop:0': {acc: 1, n: 1}}, // 该日 craft 无记录 → 不进序列
    '坏日期': {'craft:0': {acc: 1, n: 1}}, // 非法日期键过滤
  };
  const s2 = ml.mathPanelTrend(log2, 'craft');
  assert.strictEqual(s2.length, 1, '只有 2026-10-1 有 craft 记录');
  assert.ok(Math.abs(s2[0].acc - 0.875) < 1e-9, 'n 加权 (1×3+0.5×1)/4 = 0.875');
  assert.strictEqual(s2[0].n, 4);
  /* 空档/未知族 → 空序列 */
  assert.strictEqual(ml.mathPanelTrend({}, 'craft').length, 0);
  assert.strictEqual(ml.mathPanelTrend(null, 'craft').length, 0);
  assert.strictEqual(ml.mathPanelTrend(log2, 'pattern').length, 0);
});
