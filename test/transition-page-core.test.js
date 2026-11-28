'use strict';
/* 过渡页纯核心(js/transition-page-core.js)单测 — node --test (零依赖)
   运行: node --test test/transition-page-core.test.js
   W4-05 红测试面 L-1..L-6(拆解 §3.3 W4-05): 规格表五张(SKIN/TILE/COPY/MOTION/
   WT_LOAD)、dress 纯查表、mk 挂点状态机(前导规则/分流/揭幕闸/快进快出)。
   核心契约: 零 THREE · 零 DOM · 零全局可变依赖 · 加载零副作用(Node 直 require);
   时钟全靠 step(dtMs) 注入(拆解取舍 5), 测试用可控 dt 逐帧步进。
   判据出处: docs/design/world-tuning-loading-visual-spec.md 表 SKIN/TILE/COPY/
   MOTION/SLOT-L; Q21 裁定(渐晕入口快出与内容层并行, 全程 ≤400ms); Q22 裁定
   (COPY 是字面设计文案, 独立于地图行 name)。
   红因口径(conventions §7.4): 实现前 require 抛 MODULE_NOT_FOUND(装具炸),
   与断言红分开表述。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
let Core = null;
try {
  Core = require('../js/transition-page-core.js');
} catch {/* 红相: MODULE_NOT_FOUND → L-0 断言红 */}

test('W4-05 L-0 核心模块在位且加载零副作用: require 得五表 + dress + mk', () => {
  assert.ok(Core, 'js/transition-page-core.js 须存在且可 require(实现前 MODULE_NOT_FOUND)');
  for (const k of ['SKIN', 'TILE', 'COPY', 'MOTION', 'WT_LOAD', 'dress', 'mk']) {
    assert.ok(Core[k] !== undefined, '核心导出 ' + k + ' 在位');
  }
});

test('W4-05 L-3 槽表: WT_LOAD 三槽键集夹具(blockFast 200 / gateHold 250 硬上限 600 / gateR 1)', () => {
  assert.ok(Core, '核心未在位(装具炸)');
  assert.deepStrictEqual(Object.keys(Core.WT_LOAD), ['blockFast', 'gateHold', 'gateR'],
      'WT-LOAD-* 三槽键集(表 SLOT-L)');
  assert.strictEqual(Core.WT_LOAD.blockFast, 200, 'WT-LOAD-BLOCK-FAST=200ms(A5/A6 分界)');
  assert.strictEqual(Core.WT_LOAD.gateHold, 250, 'WT-LOAD-GATE-HOLD=250ms(揭幕闸封顶)');
  assert.strictEqual(Core.WT_LOAD.gateR, 1, 'WT-LOAD-GATE-R=1 区块(脚下圈 3×3)');
  assert.ok(Core.WT_LOAD.gateHold <= 600, 'C7 硬上限: gateHold ≤ 600ms');
  assert.ok(Core.MOTION.tiles + Core.WT_LOAD.gateHold <= 1000, 'A6: 揭幕全程 ≤ 1 秒(闸+格片)');
});

test('W4-05 L-1 dress 全入口逐条: 皮/主角块/那句话照表 SKIN·TILE·COPY(字面文案, Q22)', () => {
  assert.ok(Core, '核心未在位(装具炸)');
  /* 表 SKIN 三键 */
  assert.deepStrictEqual(Object.keys(Core.SKIN), ['night', 'purple', 'warmwhite'],
      '三种皮键(夜空/紫/暖白; 表 SKIN)');
  /* E2 模式进入(挂点甲五张卡): 夜空 · 草侧面 · 正在铺方块… */
  assert.deepStrictEqual(Core.dress({mount: 'card'}),
      {skin: 'night', tile: 'grass_side', text: '正在铺方块…'}, 'E2 模式卡');
  /* E3 回程门回家(map to=home): 紫 · 草侧面 · 正在回家… */
  assert.deepStrictEqual(Core.dress({kind: 'map', to: 'home'}),
      {skin: 'purple', tile: 'grass_side', text: '正在回家…'}, 'E3 回程门回家');
  /* E3 巢穴之门(den): 紫 · 煤矿 · 正在去巢穴… */
  assert.deepStrictEqual(Core.dress({kind: 'den', to: 'den'}),
      {skin: 'purple', tile: 'coal_ore', text: '正在去巢穴…'}, 'E3 巢穴之门');
  /* E3 越线三向 + 东门(edge): 暖白 · 目的地地表块 · 正在去<地名>… */
  assert.deepStrictEqual(Core.dress({kind: 'edge', to: 'snow'}),
      {skin: 'warmwhite', tile: 'snow', text: '正在去雪原…'}, 'E3 越线北→雪原');
  assert.deepStrictEqual(Core.dress({kind: 'edge', to: 'desert'}),
      {skin: 'warmwhite', tile: 'sand', text: '正在去沙漠…'}, 'E3 越线南→沙漠');
  assert.deepStrictEqual(Core.dress({kind: 'edge', to: 'swamp'}),
      {skin: 'warmwhite', tile: 'grass_side', text: '正在去沼泽…'}, 'E3 越线西→沼泽');
  assert.deepStrictEqual(Core.dress({kind: 'edge', to: 'town'}),
      {skin: 'warmwhite', tile: 'planks', text: '正在去小镇…'}, 'E3 越线东→小镇');
  /* 从维度 / 小镇回家(edge to=home): 暖白 · 草侧面 · 正在回家… */
  assert.deepStrictEqual(Core.dress({kind: 'edge', to: 'home'}),
      {skin: 'warmwhite', tile: 'grass_side', text: '正在回家…'}, 'E3 维度/小镇回家');
  /* E4 白闪重建(rite): 暖白 · 目的地地表块 · 大地正在让开… */
  assert.deepStrictEqual(Core.dress({kind: 'rite', to: 'snow'}),
      {skin: 'warmwhite', tile: 'snow', text: '大地正在让开…'}, 'E4 白闪重建(目的地雪原)');
  assert.deepStrictEqual(Core.dress({kind: 'rite', to: 'swamp'}),
      {skin: 'warmwhite', tile: 'grass_side', text: '大地正在让开…'}, 'E4 白闪重建(目的地沼泽)');
});

test('W4-05 L-2 文案守门(C8): 全角单字符省略号 + 全表零「马上就好」 + 那几句话在 js/ 其它文件零出现', () => {
  assert.ok(Core, '核心未在位(装具炸)');
  for (const [k, v] of Object.entries(Core.COPY)) {
    assert.ok(/…$/.test(v), 'COPY.' + k + ' 以全角省略号收尾: ' + v);
    assert.ok(!/\.\.\./.test(v), 'COPY.' + k + ' 不得用三个半角点: ' + v);
    assert.ok(!v.includes('马上就好'), 'COPY.' + k + ' 不得含「马上就好」(PO 问五): ' + v);
    assert.strictEqual([...v].filter((c) => c === '…').length, 1,
        'COPY.' + k + ' 省略号恰一个全角单字符: ' + v);
  }
  /* 文案唯一权威: 那几句话只在 transition-page-core.js 出现(js/ 其它文件零出现) */
  const sentences = ['正在铺方块', '正在回家', '正在去巢穴', '正在去雪原', '正在去沙漠',
    '正在去沼泽', '正在去小镇', '大地正在让开'];
  const own = fs.readFileSync(path.join(ROOT, 'js/transition-page-core.js'), 'utf8');
  const jsDir = fs.readdirSync(path.join(ROOT, 'js'), {withFileTypes: true});
  for (const e of jsDir) {
    if (!e.isFile() || !e.name.endsWith('.js') || e.name === 'transition-page-core.js') continue;
    const src = fs.readFileSync(path.join(ROOT, 'js', e.name), 'utf8');
    for (const s of sentences) {
      assert.ok(!src.includes(s), 'js/' + e.name + ' 不得誊写过渡页文案「' + s + '」(唯一权威 = 核心 COPY 表)');
    }
  }
  assert.ok(own.includes('正在铺方块'), '自检: 核心表含文案(扫描面非空)');
});

test('W4-05 L-4 分流: < 槽快进快出; ≥ 槽且有读数 → 揭幕闸; 读数缺席恒快进快出(同步段再长也是)', () => {
  assert.ok(Core, '核心未在位(装具炸)');
  const dt = 50;
  /* 挂点甲(卡): 快出全程 350 */
  {
    const c = Core.mk();
    c.arm(Core.dress({mount: 'card'}));
    c.begin(150, null); /* 同步段 150 < 200 → 快进快出 */
    let doneAt = -1;
    for (let i = 1; i <= 20; i++) {
      const s = c.step(dt);
      if (s === 'done') {
        doneAt = i * dt; break;
      }
    }
    assert.ok(doneAt > 0, '快进快出须走到 done');
    assert.ok(doneAt <= 350, '挂点甲快出须 ≤ 350ms, 实测 ' + doneAt);
  }
  /* 挂点乙(渐晕): 快出全程 400(Q21: 与现状淡出同长; 内容层 150 并行) */
  {
    const c = Core.mk();
    c.arm(Core.dress({kind: 'map', to: 'home'}));
    c.begin(100, null);
    let doneAt = -1;
    for (let i = 1; i <= 20; i++) {
      const s = c.step(dt);
      if (s === 'done') {
        doneAt = i * dt; break;
      }
    }
    assert.ok(doneAt > 0, '渐晕快出须走到 done');
    assert.ok(doneAt <= 400, '挂点乙快出须 ≤ 400ms, 实测 ' + doneAt);
    assert.ok(doneAt > 350, '挂点乙快出与现状淡出同长(400), 不与甲 350 混');
  }
  /* 读数缺席: 同步段再长也是快进快出(拆解取舍 2, 比稿的「当作已铺好」强一档) */
  {
    const c = Core.mk();
    c.arm(Core.dress({mount: 'card'}));
    c.begin(5000, null); /* ≥ 槽但 footProbe 缺席 */
    let tiles = 0; let doneAt = -1;
    for (let i = 1; i <= 30; i++) {
      const s = c.step(dt);
      if (s === 'tiles') tiles++;
      if (s === 'done') {
        doneAt = i * dt; break;
      }
    }
    assert.strictEqual(tiles, 0, '读数缺席不得走揭幕闸');
    assert.ok(doneAt > 0 && doneAt <= 350, '读数缺席恒快进快出(≤350), 实测 ' + doneAt);
  }
  /* ≥ 槽 + 有读数 → 揭幕闸(此处只分流到 hold, 闸行为在 L-5) */
  {
    const c = Core.mk();
    c.arm(Core.dress({mount: 'card'}));
    c.begin(1000, () => false);
    const s = c.step(dt);
    assert.strictEqual(s, 'hold', '同步段 ≥ 槽且读数在 → 揭幕闸(保持盖)');
  }
});

test('W4-05 L-5 揭幕闸: 脚下圈先好 → 立即揭(不到封顶); 一直不好 → 封顶才揭; 揭完恰 750 → 收; 全程 ≤ 1000', () => {
  assert.ok(Core, '核心未在位(装具炸)');
  const dt = 50;
  /* 闸立即开: 首步读数即真 */
  {
    const c = Core.mk();
    c.arm(Core.dress({mount: 'card'}));
    c.begin(1000, () => true);
    assert.strictEqual(c.step(dt), 'tiles', '读数就绪首步即揭(不到封顶)');
    let doneAt = 0;
    for (let i = 1; i <= 30; i++) {
      if (c.step(dt) === 'done') {
        doneAt = i * dt; break;
      }
    }
    assert.ok(doneAt > 0, '揭幕须走到 done');
    assert.ok(doneAt >= 700 && doneAt <= 800, '揭完恰 750ms(格片时长), 实测 ' + doneAt);
  }
  /* 闸等满封顶: 读数恒假 → 恰在 gateHold 开揭; tiles 恰一次 */
  {
    const c = Core.mk();
    c.arm(Core.dress({mount: 'card'}));
    c.begin(1000, () => false);
    const tilesAt = []; let total = 0; let done = false;
    for (let i = 1; i <= 40; i++) {
      const s = c.step(dt);
      total = i * dt;
      if (s === 'tiles') tilesAt.push(i * dt);
      if (s === 'done') {
        done = true; break;
      }
    }
    assert.deepStrictEqual(tilesAt, [250], '读数恒假时恰在封顶 250ms 揭(恰一次), 实测 ' + JSON.stringify(tilesAt));
    assert.ok(done, '揭幕须走到 done');
    assert.ok(total <= 1000, '全程 ≤ 1000(闸 250 + 格片 750), 实测 ' + total);
  }
});

test('W4-05 L-6 前导规则(R4/R5): willBuild ⇔ arm 后至少一次 markPainted 且未 release; release 回空闲; 重复 arm 幂等; reset 不抛', () => {
  assert.ok(Core, '核心未在位(装具炸)');
  const c = Core.mk();
  assert.strictEqual(c.willBuild(), false, '未 arm 时 willBuild 假');
  c.arm(Core.dress({mount: 'card'}));
  assert.strictEqual(c.willBuild(), false, 'arm 后未提交一帧, willBuild 仍假(R5: 没有前导就不盖)');
  c.markPainted();
  assert.strictEqual(c.willBuild(), true, '提交过一帧 → 真(R4)');
  c.release();
  assert.strictEqual(c.willBuild(), false, 'release 后假(回空闲)');
  /* 重复 arm 幂等 + reset 全态不抛 */
  c.arm(Core.dress({mount: 'card'}));
  c.markPainted();
  c.arm(Core.dress({kind: 'map', to: 'home'}));
  assert.strictEqual(c.willBuild(), true, '重复 arm 幂等(状态不重置为未提交)');
  c.begin(1000, () => false);
  c.step(50);
  c.reset();
  assert.strictEqual(c.willBuild(), false, 'reset 后回空闲');
  assert.doesNotThrow(() => c.reset(), '任何状态 reset 不抛');
  const s = c.step(50);
  assert.notStrictEqual(s, 'tiles', 'reset 后 step 不再推进闸');
});
