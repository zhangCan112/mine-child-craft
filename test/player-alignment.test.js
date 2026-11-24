'use strict';
/* PLAYER 数值对齐钉测 (spec §5.5.1 / §5.7 锚名) — node --test (零依赖)
   运行: node --test test/player-alignment.test.js
   T-W1b(实现子边): 已裁四项(hx/hz、modelScale、speed、sprint)钉到 spec §5.5.1
   对齐值(锚名 WT-PLAYER-WIDTH / WT-PLAYER-MODELSCALE / WT-PLAYER-SPEED /
   WT-PLAYER-SPRINT, spec §5.7); 疾跑/步行比钉 MC 档 1.30(spec §2.4.4,
   断言比值不抄绝对值——两绝对值各自独立钉, 比值是设计档位锚)。
   偏离三项与重力缺口维持现仓值是 PO 定案(spec §5.5.2): jump/gravity/
   flyVert/fallCap 与 GLIDE.deployHeight 自洽锚(config.js GLIDE 表)取改前实跑值
   逐字钉死——回退规则(spec §2.4.3)动四项时这组钉保证四偏离项不被连带。
   装载: vm context 单装 config.js(IS_TOUCH 为其内部 IIFE, Node 下走
   catch 分支), 数值表纯数据零引擎依赖。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({console});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8'),
    ctx, {filename: 'config.js'});
const PLAYER = vm.runInContext('PLAYER', ctx);
const GLIDE = vm.runInContext('GLIDE', ctx);

test('WT-PLAYER-WIDTH: 碰撞宽对齐 MC 0.6 格(hx/hz 半宽 0.3, spec §5.5.1)', () => {
  assert.strictEqual(PLAYER.hx, 0.3);
  assert.strictEqual(PLAYER.hz, 0.3);
  assert.strictEqual(PLAYER.hx + PLAYER.hz, 0.6, '整体碰撞宽 = WT-PLAYER-WIDTH');
});

test('WT-PLAYER-MODELSCALE: 模型缩放对齐双版一手 0.9375(spec §5.5.1, mc-alignment-research §2)', () => {
  assert.strictEqual(PLAYER.modelScale, 0.9375);
});

test('WT-PLAYER-SPEED: 步行对齐 MC 4.317 格/秒(spec §5.5.1)', () => {
  assert.strictEqual(PLAYER.speed, 4.317);
});

test('WT-PLAYER-SPRINT: 疾跑对齐 MC 5.612 格/秒(spec §5.5.1)', () => {
  assert.strictEqual(PLAYER.sprint, 5.612);
});

test('疾跑/步行比落 MC 档 1.30(spec §2.4.4: 由 1.70 变 1.30, 断言比值不抄绝对值)', () => {
  const ratio = PLAYER.sprint / PLAYER.speed;
  assert.ok(Math.abs(ratio - 1.30) < 1e-3,
      '疾跑/步行比 ' + ratio.toFixed(4) + ' 应为 MC 档 1.30');
});

test('偏离三项与重力缺口维持现仓值(PO 定案, spec §5.5.2): 改前实跑值逐字钉', () => {
  assert.strictEqual(PLAYER.jump, 8.6, 'jump 跳高初速不动(GLIDE deployHeight 自洽锚)');
  assert.strictEqual(PLAYER.gravity, 26.0, 'gravity 不动(MC 无一手, 缺口 G1)');
  assert.strictEqual(PLAYER.flyVert, 7.0, 'flyVert 不动(口径不齐, 缺口 G2)');
  assert.strictEqual(PLAYER.fallCap, -30, 'fallCap 不动(防高坠穿薄板)');
});

test('滑翔自洽锚不动(spec §2.4.4): deployHeight=2 整格比较, 跳高维持则随之不动', () => {
  assert.strictEqual(GLIDE.deployHeight, 2);
});

test('尺寸探针同源守门(world-tuning 补丁): 落点/脚箱探针窗引 PLAYER 现值, 零字面量窗回归', () => {
  /* 源文本守门(镜像本仓源码切片惯例): 玩家改宽(半宽 0.3)后, 测试侧凡以
     玩家足印取覆盖格的探针必须引 PLAYER.hx/hz, 禁字面量窗漂移(旧 ±0.2 与
     straddle 两格窗在 0.3 下比真实足印窄/错位)。改回字面量即在此红。 */
  const mode = fs.readFileSync(path.join(__dirname, 'adventure-mode.test.js'), 'utf8');
  const core = fs.readFileSync(path.join(__dirname, 'adventure-core.test.js'), 'utf8');
  assert.ok(mode.includes('Math.floor(a.x - PLAYER.hx)'),
      'T-SEAM-03 east 锚脚箱探针引 PLAYER.hx(adventure-mode.test.js T-SEAM-03)');
  assert.ok(!mode.includes('a.x - 0.2'), 'T-SEAM-03 零字面量 0.2 窗回归(adventure-mode.test.js T-SEAM-03)');
  assert.ok(core.includes('Math.floor(ax - PLAYER.hx)'), '三锚回家落点窗引 PLAYER.hx(adventure-core.test.js 三锚安全钉)');
  assert.ok(core.includes('Math.floor(p.x - PLAYER.hx)'), 'T8 回程门落点探针引 PLAYER.hx(adventure-core.test.js 组 8 stand)');
  assert.ok(!/Math\.floor\(ax\), Math\.floor\(ax\) \+ 1/.test(core), '三锚零旧 straddle 字面窗回归');
});
