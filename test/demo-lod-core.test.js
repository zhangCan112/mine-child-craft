'use strict';
/* demo ③ 远处简化 纯核心单测 (js/demo-lod-core.js) — node --test (零依赖)
   运行: node --test test/demo-lod-core.test.js
   票 T-W2c(docs/world-tuning-tickets.md「T-W2c demo ③ 远处简化原型(丢弃式)」节);
   视觉权威 = W1-2 定稿(docs/design/world-tuning-lod-visual-spec.md);
   spec 契约 = docs/world-tuning-spec.md §2.3.2/§2.3.3/§5.4。
   本文件锁 demo ③ 的驻留策略纯函数面(装配 js/demo-lod.js 消费):
   - demoLodEnabled(mapSize): 启用尺寸阈值(槽 DEMO_LOD_ENABLE_SIZE, W1-2 §9.1
     demo 缺省 320² 起; 160² 上任何环都放不下 — spec §5.4)。
   - demoLodThresholds(params): 滞回阈值(外挂, WA-2: T↑ = R×16 格、
     T↓ = T↑ + B×16 格; 走查主配置锚 = W1-2 §5.4 表 T↑ 96 / T↓ 128)。
   - demoLodChunkDist(px, pz, cx, cz): 连续距离(格) — 距离度量必须是连续量
     (W1-2 §4.2 配套三条; T13 病根 = 按区块整块跳变的度量)。
   - demoLodCeiling(params): 常驻全细节上界盘 ⌊π(R+B)²⌋ chunk(需求线
     2026-11-25 裁定: 上界按 π(R+B)² 计; 锚 = W1-2 §5.4 表 201 / 314)。
   - demoLodResidency(input): 驻留策略纯函数(票文要求 4 的 interface 契约:
     输入 {玩家格坐标, 图尺寸, 档位参数, 上次状态} → 输出 {应挂载, 应降档};
     滞回带内保持原态; upgrade 按距离升序近距优先 — spec §2.3.2)。
   - demoLodBudget(ups, downs, budget): 每帧翻转预算切片(槽
     DEMO_LOD_FLIP_BUDGET ≤ 8/帧; 升先降后 — W1-2 §4.2; 降档不得饿死)。
   - demoLodScript(kind, params): 三个失败基线动作的回放帧序列(走1/走2/走3
     对准 T13 探针 v5; 振幅 ±8 格 = WA-11; 步速 4.317 对齐值现算)。
   - demoLodSimulate(script, params, opts): 滞回状态机帧模拟(闸1/闸2 的
     vm 判定面; 进场零翻转 — W1-2 §4.4; 计数记在可见切换那帧 — §5.2;
     settle='band' = 传送后带内一律简化结算 — WA-8; enabled=false 关态对照)。
   - demoLodProbeDiff(prev, curr): 探针帧 diff(ups/downs/total — W1-2 §5.2
     三个读数口径的纯函数核)。
   - demoLodNote/demoLodSwitchNote/demoLodSmallNote: 第 2 行四条文案
     (W1-2 §6.1 逐字; 格数 = R×16 现算不写死)。
   坐标系口径(断言注释同款): 玩家/位置 = 世界系格坐标(x,z 连续);
   区块键 = 'cx,cz'(cx = floor(x/16)); 距离 = 玩家格坐标到区块中心
   ((cx+0.5)×16, (cz+0.5)×16) 的欧氏距离(格)。
   加载器: vm 共享词法环境按依赖序装载 config.js → demo-lod-registry.js →
   demo-lod-core.js(与 demo-size-core.test.js 同款); 数据 JSON 往返摊平,
   函数直接桥接调用(conventions §7.1 铁律 #1)。
   探针锚: .scratch/world-tuning-eng/probe-lod-values.cjs(CHUNK 16 /
   VIEW.dispatch 8 / PLAYER.speed 4.317 / WT_SIZE 160 缺省)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCore() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'demo-lod-registry.js', 'demo-lod-core.js']) {
    const p = path.join(__dirname, '..', 'js', f);
    if (!fs.existsSync(p)) continue; /* 红相纪律: 缺实现不炸装具, 断言自身红 */
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: f});
  }
  /* 数据面: vm 域内 stringify 成字符串(primitive 跨域无损), 宿主域 parse —
     产物带宿主 Array 原型, deepStrictEqual 不被域原型差假红(conventions
     §7.1 铁律 #1 的正确姿势; vm 域内 JSON.parse 的产物仍是 vm 域原型) */
  vm.runInContext(`
    globalThis.__vData = JSON.stringify({
      consts: (typeof DEMO_LOD_CONST !== 'undefined') ? DEMO_LOD_CONST : null,
      tiers: (typeof DEMO_LOD_TIERS !== 'undefined') ? DEMO_LOD_TIERS : null,
    });
    globalThis.__v = {
      enabled: (typeof demoLodEnabled === 'function') ? demoLodEnabled : null,
      thresholds: (typeof demoLodThresholds === 'function') ? demoLodThresholds : null,
      chunkDist: (typeof demoLodChunkDist === 'function') ? demoLodChunkDist : null,
      ceiling: (typeof demoLodCeiling === 'function') ? demoLodCeiling : null,
      residency: (typeof demoLodResidency === 'function') ? demoLodResidency : null,
      budget: (typeof demoLodBudget === 'function') ? demoLodBudget : null,
      script: (typeof demoLodScript === 'function') ? demoLodScript : null,
      simulate: (typeof demoLodSimulate === 'function') ? demoLodSimulate : null,
      probeDiff: (typeof demoLodProbeDiff === 'function') ? demoLodProbeDiff : null,
      note: (typeof demoLodNote === 'function') ? demoLodNote : null,
      switchNote: (typeof demoLodSwitchNote === 'function') ? demoLodSwitchNote : null,
      smallNote: (typeof demoLodSmallNote === 'function') ? demoLodSmallNote : null,
    };
  `, ctx);
  return Object.assign(JSON.parse(ctx.__vData), ctx.__v);
}

const flat = (o) => JSON.parse(JSON.stringify(o));
/* 实现缺失守卫: 断言红而非 TypeError 炸(T-W2a 红相纪律) */
const need = (fn, name) => {
  if (typeof fn !== 'function') assert.fail('demo ③ 实现未落: v.' + name);
  return fn;
};
const v = loadCore();
const C = v.consts || {};

/* 槽值锚(探针前置): 全部从 registry 真值读, 断言引用锚值不散写魔法数。
   锚出处: W1-2 §7.1 走查主配置表 + §9.1 表 SLOT。 */
const R = C.ringR; /* 6 chunk(WA-1 两端同 6; 槽 WT-LOD-R) */
const BH = C.hysteresis; /* 2 chunk(WA-2 起步; 槽 DEMO_LOD_HYSTERESIS) */
const BUDGET = C.flipBudget; /* 8/帧(槽 DEMO_LOD_FLIP_BUDGET = VIEW.dispatch 锚) */
const SPEED = C.walkSpeed; /* 4.317(对齐步速; spec §2.4.3) */

test('registry 锚: 走查主配置槽值逐项对 W1-2 §7.1 表(探针前置)', () => {
  if (!v.consts) {
    assert.fail('demo ③ 实现未落: ' + 'v.consts'); return;
  }
  assert.strictEqual(R, 6, '环半径 R = 6 chunk(WA-1 两端同 6, 槽 WT-LOD-R)');
  assert.strictEqual(BH, 2, '滞回带宽 B = 2 chunk(WA-2 起步)');
  assert.strictEqual(BUDGET, 8, '翻转预算 = 8/帧(= VIEW.dispatch 既有派发上限, 探针 8)');
  assert.strictEqual(C.downsample, 2, '降采样倍率 N = 2(WA-3 起步; 槽 DEMO_LOD_DOWNSAMPLE)');
  assert.strictEqual(C.enableSize, 320, '启用尺寸阈值 demo 缺省 320²(槽 DEMO_LOD_ENABLE_SIZE)');
  assert.strictEqual(C.fadeSec, 0, '层间过渡 0 = 瞬切起步(WA-6; 槽 DEMO_LOD_FADE)');
  assert.strictEqual(SPEED, 4.317, '回放步速 = 对齐步速(探针 PLAYER.speed 真值)');
  assert.strictEqual(C.oscAmp, 8, '设计振荡幅度 ±8 格(WA-11 峰峰值 16)');
  assert.strictEqual(C.wallMinHeight, 4, '纯色大墙判据 高≥4 格(槽 DEMO_LOD_WALL)');
  assert.strictEqual(C.wallMinArea, 32, '纯色大墙判据 面积≥32 格²(槽 DEMO_LOD_WALL)');
});

test('三段档位: 两段「关」「开」, id off/on, 基线 = 关(W1-2 §6.1)', () => {
  if (!v.tiers) {
    assert.fail('demo ③ 实现未落: ' + 'v.tiers'); return;
  }
  assert.deepStrictEqual(v.tiers.map((t) => t.id), ['off', 'on'], '两段 id 序 off/on');
  assert.deepStrictEqual(v.tiers.map((t) => t.label), ['关', '开'], '两段文案逐字「关」「开」');
  assert.strictEqual(C.baseline, 'off', '基线 = 关(表 CV-L 自变量: 关/开)');
});

/* ---------- demoLodEnabled: 启用尺寸阈值(spec §5.4: 160² 上任何环都放不下) ---------- */

test('demoLodEnabled: 160 不启用 / 320 与 480 启用(只在 320²/480² 呈现)', () => {
  if (!v.enabled) {
    assert.fail('demo ③ 实现未落: ' + 'v.enabled'); return;
  }
  assert.strictEqual(need(v.enabled, 'enabled')(160, C.enableSize), false, '160² 不启用(100 区块 < 环盘 201)');
  assert.strictEqual(need(v.enabled, 'enabled')(320, C.enableSize), true, '320² 启用(400 区块)');
  assert.strictEqual(need(v.enabled, 'enabled')(480, C.enableSize), true, '480² 启用(900 区块)');
  /* 主走查档 320², 480² 加试(WA-7) — 阈值语义 = 图边长 ≥ 阈值才启用 */
  assert.strictEqual(need(v.enabled, 'enabled')(240, 320), false, '240² 备选档不启用(边长 < 阈值 320)');
});

/* ---------- demoLodThresholds: 外挂滞回(WA-2), 锚 W1-2 §5.4 表 ---------- */

test('demoLodThresholds: 外挂 T↑ = R×16 / T↓ = T↑+B×16(走查主配置 96/128 锚)', () => {
  if (!v.thresholds) {
    assert.fail('demo ③ 实现未落: ' + 'v.thresholds'); return;
  }
  const t = flat(need(v.thresholds, 'thresholds')({ringR: R, hysteresis: BH}));
  assert.deepStrictEqual(t, {tUp: 96, tDown: 128},
      '走查主配置锚 = W1-2 §5.4 表: T↑ 96 格(雾 4%) / T↓ 128 格(雾 27%)');
  const t8 = flat(need(v.thresholds, 'thresholds')({ringR: 8, hysteresis: 2}));
  assert.deepStrictEqual(t8, {tUp: 128, tDown: 160},
      '桌面候选值锚(R=8, W1-2 §5.4 加试行): T↑ 128 / T↓ 160');
  /* 外挂语义: T↑ 恰等于环半径格数(W1-2 §4.1「滞回带挂在环的外侧」) */
  assert.strictEqual(t.tUp, R * 16, 'T↑ = R×16(外挂; 「半径 R 以内一定是全细节」硬保证)');
  assert.strictEqual(t.tDown - t.tUp, BH * 16, '带宽 = B×16 格(整个带宽 B, 需求线 δ 换算口径)');
});

/* ---------- demoLodChunkDist: 连续量(W1-2 §4.2 配套三条 #1) ---------- */

test('demoLodChunkDist: 连续距离(格) — 跨区块边界不跳变(T13 病根疫苗)', () => {
  if (!v.chunkDist) {
    assert.fail('demo ③ 实现未落: ' + 'v.chunkDist'); return;
  }
  /* 区块 (12,7) 的中心 = (200, 120)(格): (12+0.5)*16=200, (7+0.5)*16=120 */
  const d1 = need(v.chunkDist, 'chunkDist')(200, 120, 12, 7);
  assert.ok(Math.abs(d1) < 1e-9, '玩家恰在区块中心 → 距离 0');
  /* 距离连续性: 玩家跨过区块边界 x=192(W1-2 走3 站位)前后, 到同一区块的
     距离连续变化不整块跳 — 两个相差 0.5 格的站位, 距离差恰 1 格(每格线性;
     「差 < 1」与「恰差 1」数学互斥, 连续性由「恰差 1 格」表达) */
  const a = need(v.chunkDist, 'chunkDist')(191.5, 120, 12, 7);
  const b = need(v.chunkDist, 'chunkDist')(192.5, 120, 12, 7);
  assert.ok(Math.abs(Math.abs(a - b) - 1) < 1e-9,
      '边界两侧距离差恰 1 格(连续量, 每 0.5 格站位差贡献 0.5; 非 0/全跳)');
});

/* ---------- demoLodCeiling: 上界盘 ⌊π(R+B)²⌋(需求线 2026-11-25 裁定) ---------- */

test('demoLodCeiling: 走查主配置 201 / 桌面候选 314(W1-2 §5.4 表逐值)', () => {
  if (!v.ceiling) {
    assert.fail('demo ③ 实现未落: ' + 'v.ceiling'); return;
  }
  assert.strictEqual(need(v.ceiling, 'ceiling')({ringR: 6, hysteresis: 2}), 201,
      'π(6+2)² = 201.06 → 201(W1-2 §5.4 走查主配置行)');
  assert.strictEqual(need(v.ceiling, 'ceiling')({ringR: 8, hysteresis: 2}), 314,
      'π(8+2)² = 314.16 → 314(W1-2 §5.4 桌面候选值行)');
  /* 上界与图尺寸无关(几何硬上界, spec §2.3.2「与玩家走过多少地方无关」) */
  assert.strictEqual(need(v.ceiling, 'ceiling')({ringR: 6, hysteresis: 2}),
      need(v.ceiling, 'ceiling')({ringR: 6, hysteresis: 2}), '同一参数恒同一上界(纯函数)');
});

/* ---------- demoLodResidency: 驻留策略纯函数(票文要求 4 interface 契约) ---------- */

/* 场景小工厂: 320² 图(ncx=ncz=20), 玩家在图心 (160,160) 格 */
const mk320 = () => ({ncx: 20, ncz: 20});
const keysOf = (arr) => flat(arr).map((e) => e.k);

test('demoLodResidency: 环内缺失即升档、环外滞留即降档(带内保持原态)', () => {
  if (!v.residency) {
    assert.fail('demo ③ 实现未落: ' + 'v.residency'); return;
  }
  /* 玩家在图心 (160,160); 区块 (9,9) 中心 (152,152) 距离 ≈ 11.3 格 < T↑ 96 → 应全细节 */
  const r = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: [], simple: ['9,9'],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.deepStrictEqual(keysOf(r.upgrade), ['9,9'], '环内缺失 → 升档(应挂载面)');
  assert.strictEqual(r.downgrade.length, 0, '无滞留 → 零降档');
  /* 区块 (16,9) 中心 (264,152) 距图心 ≈ 104.5 格 ∈ [96,128] 滞回带 → 带内保持:
     已是 simple → 不动(不升不降) */
  const r2 = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: [], simple: ['16,9'],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.strictEqual(r2.upgrade.length, 0, '带内 simple 不升(滞回带保持原态 — W1-2 §4.1)');
  assert.strictEqual(r2.downgrade.length, 0, '带内 simple 不降');
  /* 同一带内区块若是 full → 保持 full(两种初始态都零动作) */
  const r3 = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: ['16,9'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.strictEqual(r3.upgrade.length, 0, '带内 full 不升');
  assert.strictEqual(r3.downgrade.length, 0, '带内 full 不降(滞回带零动作)');
  /* 区块 (18,9) 中心 (296,152) 距图心 ≈ 136.5 格 > T↓ 128 → 已是 full 则降 */
  const r4 = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: ['18,9'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.deepStrictEqual(keysOf(r4.downgrade), ['18,9'], '带外滞留 → 降档(应降档/弃网格面)');
  assert.strictEqual(r4.upgrade.length, 0, '带外 simple 不升');
});

test('demoLodResidency: 近距优先(upgrade/downgrade 均按距离升序 — spec §2.3.2)', () => {
  /* 玩家 (160,160); 缺失的环内区块: (9,9) 中心(152,152) 距 ≈ 11.3;
     (5,9) 中心(88,152) 距 ≈ 72.6; (2,9) 中心(40,152) 距 ≈ 120.1(带内, 不升) —
     换 (6,9) 中心(104,152) 距 ≈ 56.6。升档序应近的在前 */
  const r = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: [], simple: ['9,9', '6,9', '5,9'],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  const ups = keysOf(r.upgrade);
  assert.strictEqual(ups.length, 3, '三个环内缺失区块都应升');
  assert.ok(r.upgrade[0].d <= r.upgrade[1].d && r.upgrade[1].d <= r.upgrade[2].d,
      'upgrade 按距离升序(近距优先)');
  assert.strictEqual(ups[0], '9,9', '最近的 (9,9) 距 11.3 格排第一');
  /* 降档序同样近的在前(W1-2 §4.2 配套: 同类里近的先做) */
  const r2 = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: ['19,9', '18,9'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.strictEqual(r2.downgrade.length, 2, '两个带外滞留区块都应降');
  assert.ok(r2.downgrade[0].d <= r2.downgrade[1].d, 'downgrade 按距离升序');
  assert.strictEqual(r2.downgrade[0].k, '18,9', '较近的 (18,9) 距 136.5 先降');
});

test('demoLodResidency: settle=band 传送结算 — 带内一律判简化(WA-8)', () => {
  /* 传送后带内区块 (16,9)(距新站位 104.5 ∈ [96,128])原为 full:
     keep 保持(零动作); band → 判降(传送结算: 同一书签两次就位画面一致) */
  const keep = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: ['16,9'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH}, settle: 'keep',
  }));
  assert.strictEqual(keep.downgrade.length, 0, 'settle=keep: 带内保持(缺省)');
  const band = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: ['16,9'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH}, settle: 'band',
  }));
  assert.deepStrictEqual(keysOf(band.downgrade), ['16,9'],
      'settle=band: 带内 full → 降档(WA-8 传送后带内一律按简化结算)');
  /* 带外仍照常(两口径一致) */
  const band2 = flat(need(v.residency, 'residency')({
    player: {x: 160, z: 160},
    full: ['18,9'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH}, settle: 'band',
  }));
  assert.deepStrictEqual(keysOf(band2.downgrade), ['18,9'], '带外滞留照常降');
});

test('demoLodResidency: 边界值 — 恰在 T↑ 上不算升、恰在 T↓ 上不算降(带宽语义)', () => {
  /* 到区块 (0,0) 中心 (8,8): 玩家 (8, 8+96) = (8,104) → 距离恰 96 = T↑:
     「小于 T↑ 升档」→ 恰等不升(滞回带下缘归带); 已是 full → 不降(dist < T↓) */
  const r = flat(need(v.residency, 'residency')({
    player: {x: 8, z: 104},
    full: [], simple: ['0,0'],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.strictEqual(r.upgrade.length, 0, '距离恰 = T↑ 不升(小于才升)');
  /* 玩家 (8, 8+128+0.5) → 距 128.5 > T↓ 128: 已是 full → 降 */
  const r2 = flat(need(v.residency, 'residency')({
    player: {x: 8, z: 136.5},
    full: ['0,0'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.deepStrictEqual(keysOf(r2.downgrade), ['0,0'], '距离 > T↓ 降档');
  /* 恰 = T↓: 「大于 T↓ 降档」→ 恰等不降(带上缘归带) */
  const r3 = flat(need(v.residency, 'residency')({
    player: {x: 8, z: 136},
    full: ['0,0'], simple: [],
    bounds: mk320(), params: {ringR: R, hysteresis: BH},
  }));
  assert.strictEqual(r3.downgrade.length, 0, '距离恰 = T↓ 不降(大于才降)');
});

/* ---------- demoLodBudget: 每帧翻转预算(W1-2 §4.2 升先降后, 降不饿死) ---------- */

test('demoLodBudget: 预算切片 ≤ budget, 升档优先, 降档不被饿死', () => {
  if (!v.budget) {
    assert.fail('demo ③ 实现未落: ' + 'v.budget'); return;
  }
  const ups = [{k: 'u1', d: 1}, {k: 'u2', d: 2}, {k: 'u3', d: 3}, {k: 'u4', d: 4}, {k: 'u5', d: 5}];
  const downs = [{k: 'd1', d: 1}, {k: 'd2', d: 2}, {k: 'd3', d: 3}, {k: 'd4', d: 4},
    {k: 'd5', d: 5}, {k: 'd6', d: 6}, {k: 'd7', d: 7}, {k: 'd8', d: 8}, {k: 'd9', d: 9},
    {k: 'd10', d: 10}];
  const pick = flat(need(v.budget, 'budget')(ups, downs, BUDGET));
  assert.strictEqual(pick.ups.length + pick.downs.length, BUDGET,
      '单帧切片总和 ≤ 预算 8(闸2 结构性保证)');
  assert.deepStrictEqual(pick.ups.map((e) => e.k), ['u1', 'u2', 'u3', 'u4', 'u5'],
      '升档 5 个全做(升先降后)');
  assert.deepStrictEqual(pick.downs.map((e) => e.k), ['d1', 'd2', 'd3'],
      '余量 3 给降档(近的先做)');
  /* 升档挤满预算时降档等下一帧 — 多帧连续切片后降档最终全做完(饿死疫苗) */
  let restUps = Array.from({length: 10}, (_, i) => ({k: 'u' + i, d: i}));
  let restDowns = Array.from({length: 24}, (_, i) => ({k: 'd' + i, d: i}));
  let downsDone = 0;
  for (let frame = 0; frame < 20 && (restUps.length || restDowns.length); frame++) {
    const p = flat(need(v.budget, 'budget')(restUps, restDowns, BUDGET));
    assert.ok(p.ups.length + p.downs.length <= BUDGET, '每帧 ≤ 预算(帧 ' + frame + ')');
    restUps = restUps.slice(p.ups.length);
    restDowns = restDowns.slice(p.downs.length);
    downsDone += p.downs.length;
  }
  assert.strictEqual(downsDone, 24, '降档 24 个全经切片执行(累计口径核对)');
  assert.strictEqual(restDowns.length, 0, '降档 24 个在后续帧全部做完(不被升档饿死)');
  assert.strictEqual(restUps.length, 0, '升档也清空');
});

/* ---------- demoLodScript: 三个失败基线动作的帧序列(W1-2 §7.3 回放档) ---------- */

test('demoLodScript: walk1 直线往返 — 静立 2s + 64 格去 + 折返(单程约 15 秒锚)', () => {
  if (!v.script) {
    assert.fail('demo ③ 实现未落: ' + 'v.script'); return;
  }
  const s = flat(need(v.script, 'script')('walk1', {walkSpeed: SPEED}));
  assert.ok(s.frames && s.frames.length > 0, '帧序列非空');
  /* 出发前静立 2 秒(W1-2 §5.2 一趟表): 前 120 帧(60fps)原地不动 */
  const f0 = s.frames[0];
  const standStill = s.frames.slice(0, 120).every((f) => f.x === f0.x && f.z === f0.z);
  assert.ok(standStill, '出发前静立 2 秒(120 帧 @60fps 原地)');
  /* 单程 64 格(4 区块宽 — W1-2 §7.3「为什么走1 的单程取 64 格」) */
  const leg1 = s.frames.slice(120, 120 + 890).map((f) => f.x);
  const travel = Math.max(...leg1) - Math.min(...leg1);
  assert.ok(Math.abs(travel - 64) < 1.0, '单程行程 ≈ 64 格(实走 ' + travel.toFixed(2) + ')');
  /* 折返: 结束回到起点(W1-2 §4.5 走1 判据「回到起点静立」) */
  const last = s.frames[s.frames.length - 1];
  assert.ok(Math.abs(last.x - f0.x) < 0.2 && last.z === f0.z,
      '一趟结束回到起点(回放档往返)');
  /* 步速锚: 每帧步长 = speed/60(匀速直线 — §7.3 回放要求) */
  const mid = s.frames[300];
  const next = s.frames[301];
  const step = Math.hypot(next.x - mid.x, next.z - mid.z);
  assert.ok(Math.abs(step - SPEED / 60) < 1e-6,
      '步长 = 4.317/60 格/帧(匀速; 探针真值步速)');
});

test('demoLodScript: walk2 原地晃动 — 振幅 ±8 格 × 20 来回(WA-11)', () => {
  const s = flat(need(v.script, 'script')('walk2', {walkSpeed: SPEED, oscAmp: C.oscAmp}));
  const xs = s.frames.map((f) => f.x);
  const amp = (Math.max(...xs) - Math.min(...xs)) / 2;
  assert.ok(Math.abs(amp - 8) < 0.2, '振幅 = ±8 格(峰峰值 16 = 一个区块宽; 实测 ' + amp.toFixed(2) + ')');
  /* 20 个来回: 轨迹极值交替次数 = 40(每半程一个极值) */
  let turns = 0;
  for (let i = 1; i < xs.length - 1; i++) {
    if ((xs[i] - xs[i - 1]) * (xs[i + 1] - xs[i]) < 0) turns++;
  }
  assert.ok(turns >= 39, '往返折返 ≥ 39 次(20 个来回; 实测 ' + turns + ')');
  assert.ok(Math.abs(xs[xs.length - 1] - xs[0]) < 0.2, '结束回到起点');
});

test('demoLodScript: walk3 跨区块行走 — 站位正踩区块边界(每来回都跨过)', () => {
  const s = flat(need(v.script, 'script')('walk3', {walkSpeed: SPEED, oscAmp: C.oscAmp}));
  /* 站位 x = 192(W1-2 §7.2 L7: 正踩区块边界 x = 192, 即 M=2 图坐标;
     区块宽 16, 192 = 12×16 整数 → 每次来回跨边界 40 次) */
  const x0 = s.frames[0].x;
  assert.ok(Math.abs(x0 / 16 - Math.round(x0 / 16)) < 1e-9,
      '起点站在区块边界上(x = ' + x0 + ' = 16 的整数倍)');
  const xs = s.frames.map((f) => f.x);
  let crosses = 0;
  for (let i = 1; i < xs.length; i++) {
    if (Math.floor(xs[i - 1] / 16) !== Math.floor(xs[i] / 16)) crosses++;
  }
  assert.ok(crosses >= 39, '跨边界 ≥ 39 次(W1-2 §7.3: ±8×20 = 跨边界 40 次量级; 实测 ' + crosses + ')');
});

/* ---------- demoLodSimulate: 滞回状态机帧模拟(闸1/闸2 vm 判定面) ---------- */

/* 模拟器语义(契约): 第 0 帧进场结算 = 环内 dist<T↑ 全细节、其余简化,
   零事件(W1-2 §4.4 进场零翻转: 铺满直接按目标形态建); 此后每帧
   residency(keep) → budget 切片 → 执行即记事件(计数记在可见切换那帧 — §5.2)。
   返回 {events:[{frame,k,dir}], perChunk:{k:{up,down}}, maxBatch, total,
   maxFull, frames}(maxFull = 全程 max(全细节数), 上界验证面);
   opts.enabled=false → 关态对照: 零事件、maxFull = 全图区块数。 */

test('闸1(走2 原地晃动): 稳态后本趟翻转 = 0(T13 失败签名「晃动也翻」不复发)', () => {
  if (!v.simulate) {
    assert.fail('demo ③ 实现未落: ' + 'v.simulate'); return;
  }
  const script = flat(need(v.script, 'script')('walk2', {walkSpeed: SPEED, oscAmp: C.oscAmp}));
  const sim = flat(need(v.simulate, 'simulate')(script, {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 184 + 0, z: 124}}));
  /* W1-2 §7.2 L6 站位 (184,124)(M=2 图坐标; 区块 176–192 正中) */
  assert.strictEqual(sim.total, 0,
      '原地 ±8×20: 本趟翻转 = 0(带宽 2 chunk > 峰峰值 1 chunk → 零重触发; ' +
      'T13 基线 = 100 chunk·次)');
  assert.strictEqual(sim.maxBatch, 0, '单批最大 = 0');
});

test('闸1(走3 跨区块行走): 零翻转 — 距离度量连续, 跨边界不引发批量翻转', () => {
  const script = flat(need(v.script, 'script')('walk3', {walkSpeed: SPEED, oscAmp: C.oscAmp}));
  const sim = flat(need(v.simulate, 'simulate')(script, {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 192, z: 124}}));
  /* W1-2 §7.2 L7 站位 (192,124) 正踩边界; 与走2 同振幅只差半个区块 → 读数一致 */
  assert.strictEqual(sim.total, 0,
      '跨区块 ±8×20(跨边界 40 次): 本趟翻转 = 0(T13「每跨边界批量翻转」不复发)');
  /* 与走2 一致性(W1-2 §4.5: 走3 与走2 读数一致 — 度量连续的验收动作) */
  const sim2 = flat(need(v.simulate, 'simulate')(
      flat(need(v.script, 'script')('walk2', {walkSpeed: SPEED, oscAmp: C.oscAmp})),
      {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 184, z: 124}}));
  assert.strictEqual(sim.total, sim2.total, '走3 与走2 同振幅读数一致(站位差半区块零差别)');
});

test('闸2(走1 直线往返): 单批最大 ≤ 预算; 每区块单趟至多降 1 升 1', () => {
  const script = flat(need(v.script, 'script')('walk1', {walkSpeed: SPEED}));
  const sim = flat(need(v.simulate, 'simulate')(script, {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 156, z: 124}}));
  /* W1-2 §7.2 L5 站位 (156,124), 沿 z=124 东西 64 格 */
  assert.ok(sim.total > 0, '往返一趟确有环缘扫动(几何决定, 只记录不设线 — §5.4)');
  assert.ok(sim.maxBatch <= BUDGET,
      '单批最大 ' + sim.maxBatch + ' ≤ 预算 8(T13「一次翻一整图 100」不复发)');
  for (const k of Object.keys(sim.perChunk)) {
    const pc = sim.perChunk[k];
    assert.ok(pc.down <= 1 && pc.up <= 1,
        '区块 ' + k + ' 单趟至多降 1 升 1(实降 ' + pc.down + ' 升 ' + pc.up + ' — 闸2 附记判据)');
  }
  /* 全程常驻上界: maxFull ≤ ⌊π(R+B)²⌋ = 201(验收项「常驻全细节网格数有上界」) */
  assert.ok(sim.maxFull <= 201,
      '全程全细节峰值 ' + sim.maxFull + ' ≤ 上界盘 201(π(R+B)², 需求线裁定口径)');
});

test('闸2(开⇄关切换): 单批最大 ≤ 预算, 分帧不整批翻转(关→开 ≈199 个分帧完成)', () => {
  /* toggle 脚本(契约 kind): 静立帧 + 一次形态切换的结算 — 切换也受预算约束
     (W1-2 §6.2「开⇄关同样受翻转预算约束 — 闸2 的测项之一」) */
  const script = {frames: Array.from({length: 10}, (_, i) => ({x: 160 + i * 0.01, z: 160}))};
  const sim = flat(need(v.simulate, 'simulate')(script, {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 160, z: 160}, toggleFrom: 'off'}));
  /* toggleFrom='off': 第 0 帧按「关」铺(全图全细节), 第 1 帧起切「开」结算 —
     环外 ≈ 400-113 = 287…实际降档数 = dist>T↓ 的滞留 full 数(≈199 量级) */
  assert.ok(sim.total > 0, '关→开确有降档发生(环外转简化)');
  assert.ok(sim.maxBatch <= BUDGET,
      '切换单批最大 ' + sim.maxBatch + ' ≤ 预算 8(不整批翻转)');
  /* 分帧: 翻转分布在 ≥ ⌈total/8⌉ 个不同帧上 */
  const framesWithFlips = new Set(sim.events.map((e) => e.frame)).size;
  assert.ok(framesWithFlips >= Math.ceil(sim.total / BUDGET),
      '翻转分帧摊开(' + framesWithFlips + ' 帧 ≥ ' + Math.ceil(sim.total / BUDGET) +
      ' 帧) — 降/升档走分帧执行, 不整批翻转(票文三要素③)');
});

test('常驻上界: 走1 全程 + 图心→东缘直线上界恒 ≤ 201(走遍后仍成立)', () => {
  /* 玩家走遍全图后上界仍成立 — 几何上界与位置无关(spec §2.3.2);
     用「图心→东缘」长直线(160 格 ≈ 2220 帧)验证 */
  const stepLen = SPEED / 60;
  const frames = [];
  for (let d = 0; d <= 160; d += stepLen) frames.push({x: 80 + d, z: 160});
  const sim = flat(need(v.simulate, 'simulate')({frames}, {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 80, z: 160}}));
  assert.ok(sim.maxFull <= 201,
      '图心→东缘全程全细节峰值 ' + sim.maxFull + ' ≤ 201(上界盘, 与足迹无关)');
  assert.ok(sim.maxBatch <= BUDGET, '长直线单批最大 ' + sim.maxBatch + ' ≤ 8');
});

test('关态对照: enabled=false 同脚本读数恒 0/0(关 = 与现状逐帧一致)', () => {
  const script = flat(need(v.script, 'script')('walk1', {walkSpeed: SPEED}));
  const sim = flat(need(v.simulate, 'simulate')(script, {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 156, z: 124}, enabled: false}));
  assert.strictEqual(sim.total, 0, '关态翻转总数 = 0');
  assert.strictEqual(sim.maxBatch, 0, '关态单批最大 = 0');
  assert.strictEqual(sim.maxFull, 400, '关态全图 400 区块全细节常驻(= 现状, T14 模型)');
});

test('传送结算: settle=band 后带内按简化 — 同一书签两次就位画面一致(WA-8)', () => {
  /* 先在 A(160,160) 稳态, 传送到 B(192,212)(L0 林缘); 传送帧用 band 结算 */
  const sim = flat(need(v.simulate, 'simulate')(
      {frames: [{x: 160, z: 160}, {x: 192, z: 212}]},
      {ringR: R, hysteresis: BH, flipBudget: BUDGET},
      {bounds: mk320(), start: {x: 160, z: 160}, teleportAt: 1}));
  /* 传送帧不计翻转(W1-2 §5.2 一趟表「书签传送不计」), 但结算后带内区块
     必须是 simple — 检查末帧全细节集合: 距 B < T↑ 96 的才允许在 full */
  const tUp = 96;
  const B = sim.finalFull; /* 契约: 末帧全细节键数组 */
  assert.ok(Array.isArray(B), 'simulate 返回 finalFull(末帧形态集, 装配侧对账用)');
  for (const k of B) {
    const [cx, cz] = k.split(',').map(Number);
    const d = Math.hypot((cx + 0.5) * 16 - 192, (cz + 0.5) * 16 - 212);
    assert.ok(d < tUp,
        '末帧全细节 ' + k + ' 距站位 ' + d.toFixed(1) + ' < T↑ 96(带内不滞留 full — band 结算)');
  }
});

/* ---------- demoLodProbeDiff: 探针帧 diff(W1-2 §5.2 读数口径) ---------- */

test('demoLodProbeDiff: 每帧可见翻转计数(up/down/total) — 记在换掉的那一帧', () => {
  if (!v.probeDiff) {
    assert.fail('demo ③ 实现未落: ' + 'v.probeDiff'); return;
  }
  const prev = {'9,9': 'simple', '10,9': 'full', '18,9': 'full', '5,5': 'full'};
  const curr = {'9,9': 'full', '10,9': 'full', '18,9': 'simple', '5,5': 'simple'};
  const d = flat(need(v.probeDiff, 'probeDiff')(prev, curr));
  assert.deepStrictEqual(d, {ups: 1, downs: 2, total: 3},
      '9,9 升 1; 18,9 与 5,5 降 2; 合计 3');
  const same = flat(need(v.probeDiff, 'probeDiff')(prev, prev));
  assert.deepStrictEqual(same, {ups: 0, downs: 0, total: 0}, '静止帧零翻转');
  /* 在途区块(两态都无)不算可见翻转(契约: 消失不计, 出现为新形态才计) */
  const inFlight = flat(need(v.probeDiff, 'probeDiff')({'9,9': 'full'}, {'9,9': null}));
  assert.strictEqual(inFlight.total, 0, '形态消失(升档在途)不计可见翻转');
  const done = flat(need(v.probeDiff, 'probeDiff')({'9,9': null}, {'9,9': 'full'}));
  assert.deepStrictEqual(done, {ups: 1, downs: 0, total: 1}, '在途完成挂载帧计升 1');
});

/* ---------- 第 2 行文案(W1-2 §6.1 四条逐字) ---------- */

test('demoLodNote: 关/开两条逐字, 格数 = R×16 现算不写死', () => {
  if (!v.note) {
    assert.fail('demo ③ 实现未落: ' + 'v.note'); return;
  }
  assert.strictEqual(need(v.note, 'note')('off', {ringR: R}),
      '远处简化：关——全图全细节（现状）。', '关态文案逐字(W1-2 §6.1 表)');
  assert.strictEqual(need(v.note, 'note')('on', {ringR: R}),
      '远处简化：开——身边约 96 格内全细节，更远是粗块。',
      '开态文案逐字; 96 = R×16 换算值随槽走');
  /* R 变 8 → 文案格数随走(「随〔槽:WT-LOD-R〕走, 不写死」) */
  assert.ok(need(v.note, 'note')('on', {ringR: 8}).indexOf('128') >= 0,
      'R=8 → 文案变 128 格(现算, 非写死)');
});

test('demoLodSwitchNote/demoLodSmallNote: 切换中与小图文案逐字(W1-2 §6.1)', () => {
  if (!v.switchNote) {
    assert.fail('demo ③ 实现未落: ' + 'v.switchNote'); return;
  }
  assert.strictEqual(need(v.switchNote, 'switchNote')(42),
      '远处简化：切换中……（还剩 42 块）', '切换中文案逐字, N 块现算');
  if (!v.smallNote) {
    assert.fail('demo ③ 实现未落: ' + 'v.smallNote'); return;
  }
  assert.strictEqual(need(v.smallNote, 'smallNote')(),
      '小图不启用远处简化——全图全细节常驻。', '小图占位文案逐字(§6.1 四条文案之四)');
});
