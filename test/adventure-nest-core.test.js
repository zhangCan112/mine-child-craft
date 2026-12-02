'use strict';
/* 巢位核心 (js/adventure-nest-core.js) 单测 — node --test (零依赖)
   运行: node --test test/adventure-nest-core.test.js
   票 T-FOR-04 红测: 巢位机制 schema 单源与四道纯决策逐条钉口径。
   · advNestRows: 缺省字段跳过不写 NaN(现行 advShift 对缺席字段写 NaN 的
     回归钉, impl-plan §A.4-1) + schema 外的键必红 + vis 行 near 缺省取 96。
   · advNestGate / advNestUnload: 三门(近场首刷/光照平息/王座箱)与 16 格
     滞回带(R-G1: 48 首刷/64 卸载; vis 行 96/112)边界内外各取一点。
   · advNestSpot: 显式 y 落位校验(脚下方实心 + 站格非实心)三掷不过本拍
     作废(FR-K-NEST-SPAWN-RETRY=3); y 缺省行不校验维持现状列顶。
   · advNestCoreLit: 光照门探针用真实 light-core(真 config BLOCKS 装配
     policy, vm 同一上下文跑 computeAll)产方块光场后以读数器注入——巢心格
     自身是挡光光源(B_SPAWNER light 5, 按缺省实体判挡光), 读自身恒 5 永不
     触发平息门, 工程读法 = 巢心六邻格方块光最大值(impl-plan §A.7-2):
     火把相邻读 14 命中 · 灯块距巢心 8 格读 8 命中 · 9 格读 7 不命中
     (R-G7 分材质: 光 15 每步 -1, 距 7 处仍 8 = 门, 故灯块/发光岩需 >=9)。
   消费方行为(壳层接线/建场断言)归各自票测试, 此处不重复。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const Nest = require('../js/adventure-nest-core.js');

/* 平移偏移注入: advNestRows 调用期解析全局 ADV_O(adventure-core 装载期
   常量, 经典脚本共享词法, Node 侧即宿主 global)。以非零值注入——160 档
   o={0,0} 下平移是恒等退化路径, 非零注入才证得出「真加偏移」 */
globalThis.ADV_O = {x: 7, z: 9};

/* 环带掷点真件: advNestSpot 消费 adventure-spawn-core 的 advRingSpot
   (掷点单一权威不誊第二份), 挂全局供调用期解析 */
Object.assign(globalThis, require('../js/adventure-spawn-core.js'));

/* 顺序 rnd 注入器: 按序消费, 尽头重复末值(adventure-spawn-core.test.js
   同款); count() 供「恰消费几掷」的断言 */
function seq(arr) {
  let i = 0;
  const rnd = () => arr[Math.min(i++, arr.length - 1)];
  rnd.count = () => i;
  return rnd;
}

/* ---------- 光照探针装具: 真 config BLOCKS + 真 light-core, 同一 vm 上下文 ---------- */
const eng = vm.createContext({console: {log() {}, warn() {}, error() {}},
  location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉档守门: 显式定档 */
for (const f of ['js/config.js', 'js/light-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
/* 方块 id 桥(数值跨域安全): 火把 48(light 14, thin 不挡光) · 巢心 70
   (light 5 挡光) · 灯块 id 19 无具名常量(config 数值表段), 字面引用 */
const IDS = vm.runInContext('({torch: B_TORCH, spawner: B_SPAWNER})', eng);
const B_LAMP = 19;
/* 探针执行桥: 在 vm 同一上下文跑真 computeAll(policy 由真 BLOCKS 装配) */
const probeCompute = vm.runInContext(
    '(function (read, W, D, H, sky, block) {\n' +
    '  LightCore.computeAll(read, W, D, H, LightCore.mkPolicy(BLOCKS), sky, block);\n' +
    '})', eng);

/* 小世界光照探针: 巢心格 (8,5,8) 放 B_SPAWNER, places 追加探针光源,
   computeAll 产方块光场, 交 advNestCoreLit 以「巢心六邻最大」口径读数 */
function probeLit(places) {
  const W = 17; const D = 19; const H = 12;
  const vox = new Uint8Array(W * D * H);
  const idx = (x, y, z) => (y * D + z) * W + x;
  vox[idx(8, 5, 8)] = IDS.spawner;
  for (const p of places) vox[idx(p[0], p[1], p[2])] = p[3];
  const sky = new Uint8Array(W * D * H);
  const block = new Uint8Array(W * D * H);
  const read = (x, y, z) =>
    (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ? 0 : vox[idx(x, y, z)];
  probeCompute(read, W, D, H, sky, block);
  const litRead = (x, y, z) =>
    (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ? 0 : block[idx(x, y, z)];
  return Nest.advNestCoreLit(litRead, {x: 8, y: 5, z: 8, kinds: ['zombie']});
}

/* ---------- 落位探针装具: 手搭小世界 id 读数器 ---------- */
const SPOT_W = 80; const SPOT_D = 80; const SPOT_H = 32;
function mkSpotWorld(solidCells) {
  const vox = new Uint8Array(SPOT_W * SPOT_D * SPOT_H);
  let reads = 0;
  for (const c of solidCells) vox[(c[1] * SPOT_D + c[2]) * SPOT_W + c[0]] = 1;
  const read = (x, y, z) => {
    reads++;
    if (x < 0 || y < 0 || z < 0 || x >= SPOT_W || y >= SPOT_H || z >= SPOT_D) return 0;
    return vox[(y * SPOT_D + z) * SPOT_W + x];
  };
  read.count = () => reads;
  return read;
}

/* ============ 常量锁: 规格钉死值(FR-NEST-*, 主稿 §7.4)与 schema 单源 ============ */

test('常量锁: 滞回带/光照门/重掷/环带缺省等于规格值, schema 键集恰 16 键', () => {
  assert.strictEqual(Nest.ADV_NEST_NEAR_R, 48, 'FR-NEST-NEAR-R');
  assert.strictEqual(Nest.ADV_NEST_VIS_NEAR_R, 96, 'FR-NEST-VIS-NEAR-R(雾内, fogNear 90)');
  assert.strictEqual(Nest.ADV_NEST_HYST, 16, '同一条 16 格滞回带(卸载 = near + 16)');
  assert.strictEqual(Nest.ADV_NEST_LIT, 8, 'FR-NEST-LIT 巢心平息光照门');
  assert.strictEqual(Nest.ADV_NEST_RETRY, 3, 'FR-K-NEST-SPAWN-RETRY 三掷不过本拍作废');
  assert.deepStrictEqual(Nest.ADV_NEST_RING, [1.5, 4.5], '现状出生环带(洞口附近不贴脸)');
  /* schema 单源: 行键权威清单(A.4-1 表)。键集是契约, 列序不是——两侧排序后比对 */
  assert.deepStrictEqual([...Nest.ADV_NEST_SCHEMA].sort(),
      ['ax', 'az', 'custom', 'cx', 'cy', 'cz', 'den', 'kinds', 'lord',
        'near', 'only480', 'ring', 'vis', 'x', 'y', 'z'],
      'schema 键集恰 16 键(行上出现此清单之外的键必红)');
});

/* ============ advNestRows: schema 驱动平移器 ============ */

test('advNestRows: 坐标族按 ADV_O 平移, y/cy 与非坐标字段逐字段不动', () => {
  const raw = {x: 44, z: 60, y: 19, kinds: ['zombie'], near: 48, vis: false,
    lord: 'zombie', cx: 46, cy: 17, cz: 62, ring: [1.5, 2.5], ax: 40, az: 55,
    custom: true, only480: true, den: false};
  const before = JSON.parse(JSON.stringify(raw));
  const out = Nest.advNestRows([raw])[0];
  assert.deepStrictEqual(out, {x: 51, z: 69, y: 19, kinds: ['zombie'], near: 48,
    vis: false, lord: 'zombie', cx: 53, cy: 17, cz: 71, ring: [1.5, 2.5],
    ax: 47, az: 64, custom: true, only480: true, den: false},
  'x/ax/cx 加 o.x, z/az/cz 加 o.z, y/cy 与其余字段不动(逐字段显式)');
  assert.deepStrictEqual(raw, before, '入参行不被原地改写(返回新对象)');
});

test('advNestRows: 缺省字段跳过不写 NaN(现行 advShift 缺席字段写 NaN 的回归钉)', () => {
  const out = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie']}])[0];
  assert.deepStrictEqual(out, {x: 51, z: 69, kinds: ['zombie']},
      '输出恰为在场的三个字段——缺席的 y/near/ax 等一个都不写(NaN 即破坏 deepStrictEqual)');
  assert.deepStrictEqual(Object.keys(out).sort(), ['kinds', 'x', 'z'], '键集恰等于输入键集');
});

test('advNestRows: vis 行 near 缺省取 96, 显式 near 优先, 非 vis 行不造 near', () => {
  const vis = Nest.advNestRows([{x: 1, z: 1, kinds: ['skeleton'], vis: true}])[0];
  assert.strictEqual(vis.near, Nest.ADV_NEST_VIS_NEAR_R, '地表可见锚位缺省 96(雾内首刷)');
  const both = Nest.advNestRows([{x: 1, z: 1, kinds: ['skeleton'], vis: true, near: 50}])[0];
  assert.strictEqual(both.near, 50, '显式 near 优先于 vis 缺省');
  const plain = Nest.advNestRows([{x: 1, z: 1, kinds: ['zombie']}])[0];
  assert.ok(!('near' in plain), '非 vis 行不造 near(无 near = 进场即刷, A.4-1)');
});

test('advNestRows: schema 外的键必红 + 必填键缺席必红(报错含键名)', () => {
  assert.throws(() => Nest.advNestRows([{x: 1, z: 2, kinds: ['zombie'], hp: 3}]),
      (e) => e.message.includes('hp'), 'schema 外的键 hp 必须抛错(A.4-1: 行上出现 schema 之外的键即红)');
  assert.throws(() => Nest.advNestRows([{x: 1, z: 2}]),
      (e) => e.message.includes('kinds'), '缺必填 kinds 抛错');
  assert.throws(() => Nest.advNestRows([{z: 2, kinds: ['zombie']}]),
      (e) => e.message.includes('x'), '缺必填 x 抛错');
  assert.throws(() => Nest.advNestRows([{x: 1, kinds: ['zombie']}]),
      (e) => e.message.includes('z'), '缺必填 z 抛错');
});

test('advNestRows: 现行 ADV_NESTS 四行形状(三普通 + den 黑巢)过门且尾部索引稳定', () => {
  const rows = Nest.advNestRows([
    {x: 44, z: 60, kinds: ['zombie', 'zombie', 'skeleton']},
    {x: 96, z: 36, kinds: ['spider', 'spider', 'zombie']},
    {x: 20, z: 16, kinds: ['creeper', 'creeper', 'spider']},
    {x: 26, z: 72, den: true, kinds: ['cave_spider', 'zombie', 'skeleton']},
  ]);
  assert.strictEqual(rows.length, 4, '一行一锚, 行数不变');
  assert.deepStrictEqual(rows[3], {x: 33, z: 81, den: true,
    kinds: ['cave_spider', 'zombie', 'skeleton']}, 'den 行过门, 索引不动');
});

/* ============ advNestGate: 近场首刷/光照平息/王座箱三门 ============ */

test('advNestGate: 近场首刷门 48 边界内外各一点, 无 near 行进场即刷不吃距离门', () => {
  const row = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie'], near: Nest.ADV_NEST_NEAR_R}])[0];
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 98.5, pz: 69}),
      {spawn: true, reason: 'ok'}, '带内 47.5 刷');
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 99, pz: 69}),
      {spawn: true, reason: 'ok'}, '恰 48 含边界刷(R-G1 进入以内)');
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 99.5, pz: 69}),
      {spawn: false, reason: 'far'}, '48.5 带外不刷');
  const noNear = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie']}])[0];
  assert.deepStrictEqual(Nest.advNestGate(noNear, {}, {px: 500, pz: 500}),
      {spawn: true, reason: 'ok'}, '无 near 行进场即刷, 距离不设门(现状四巢/黑巢)');
});

test('advNestGate: 光照门 FR-NEST-LIT=8 边界——lit 7 刷, lit 8 平息不刷, 未接不误拦', () => {
  const row = {x: 8, y: 5, z: 8, kinds: ['zombie']};
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 8, pz: 8, lit: 7}),
      {spawn: true, reason: 'ok'}, 'lit 7 < 8 照常刷');
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 8, pz: 8, lit: 8}),
      {spawn: false, reason: 'lit'}, 'lit 8 >= FR-NEST-LIT 平息不首刷不再刷');
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 8, pz: 8}),
      {spawn: true, reason: 'ok'}, 'lit 缺席不误拦(未接线 = 现状不看光照)');
});

test('advNestGate: 王座箱门只门巢主——箱碎主不刷, 守卫与无王座格行不受门', () => {
  const lordRow = Nest.advNestRows(
      [{x: 40, z: 60, y: 18, kinds: ['zombie'], lord: 'zombie', cx: 40, cy: 17, cz: 60}])[0];
  assert.deepStrictEqual(Nest.advNestGate(lordRow, {}, {px: 47, pz: 69, lord: true, throne: true}),
      {spawn: true, reason: 'ok'}, '王座箱在原位, 巢主随再刷回来(§3.5.3)');
  assert.deepStrictEqual(Nest.advNestGate(lordRow, {}, {px: 47, pz: 69, lord: true, throne: false}),
      {spawn: false, reason: 'throne'}, '王座箱被打碎, 主不再刷');
  assert.deepStrictEqual(Nest.advNestGate(lordRow, {}, {px: 47, pz: 69, lord: true}),
      {spawn: false, reason: 'throne'}, '箱态未读不刷(读格是硬要求, 缺席不视作在)');
  assert.deepStrictEqual(
      Nest.advNestGate(lordRow, {}, {px: 47, pz: 69, lord: false, throne: false}),
      {spawn: true, reason: 'ok'}, '守卫存量不吃王座门(重生门只对巢主成立)');
  assert.deepStrictEqual(
      Nest.advNestGate({x: 51, z: 69, kinds: ['zombie'], lord: 'zombie'}, {},
          {px: 47, pz: 69, lord: true, throne: false}),
      {spawn: true, reason: 'ok'}, '行无王座格(cx 缺席)不吃门(现状行无此件)');
});

test('advNestGate: 门序 far 先于 lit 先于 throne(同拍多门并_fail 时 reason 确定可断言)', () => {
  const row = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie'], near: 48,
    lord: 'zombie', cx: 44, cy: 17, cz: 60}])[0];
  assert.strictEqual(Nest.advNestGate(row, {}, {px: 500, pz: 500, lit: 15, lord: true, throne: false}).reason,
      'far', '远场最先(位置门廉价先判)');
  assert.strictEqual(Nest.advNestGate(row, {}, {px: 51, pz: 69, lit: 15, lord: true, throne: false}).reason,
      'lit', '平息次之');
  assert.strictEqual(Nest.advNestGate(row, {}, {px: 51, pz: 69, lit: 0, lord: true, throne: false}).reason,
      'throne', '王座末位');
});

/* ============ advNestUnload: 远场卸载滞回带(卸载半径 = near + 16) ============ */

test('advNestUnload: 48/64 滞回带边界内外各一点——恰 64 不卸, 64.5 卸', () => {
  const row = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie'], near: 48}])[0];
  assert.strictEqual(Nest.advNestUnload(row, 51 + 63.5, 69), false, '63.5 带内不卸');
  assert.strictEqual(Nest.advNestUnload(row, 51 + 64, 69), false,
      '恰 64 不卸(卸载半径 = near + ADV_NEST_HYST, 超过才卸)');
  assert.strictEqual(Nest.advNestUnload(row, 51 + 64.5, 69), true, '64.5 越带卸载');
});

test('advNestUnload: vis 行 96/112 放大同带(经 advNestRows 归一), 近场门同步 96', () => {
  const row = Nest.advNestRows([{x: 44, z: 60, kinds: ['skeleton'], vis: true}])[0];
  assert.strictEqual(Nest.advNestUnload(row, 51 + 111.5, 69), false, '111.5 带内不卸');
  assert.strictEqual(Nest.advNestUnload(row, 51 + 112, 69), false, '恰 112 不卸');
  assert.strictEqual(Nest.advNestUnload(row, 51 + 112.5, 69), true, '112.5 越带卸载');
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 51 + 96, pz: 69}),
      {spawn: true, reason: 'ok'}, 'vis 行近场门恰 96 含边界刷');
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {px: 51 + 96.5, pz: 69}),
      {spawn: false, reason: 'far'}, 'vis 行 96.5 不刷(与卸载同一条滞回带)');
});

test('advNestUnload: 无 near 行常驻不卸(R-G1 例外: 黑巢地上守卫按现状常驻)', () => {
  const row = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie']}])[0];
  assert.strictEqual(Nest.advNestUnload(row, 500, 500), false, '任远距离都不卸');
});

/* ============ advNestSpot: 显式 y 环带掷点 + 落位校验重掷 ============ */

test('advNestSpot: 显式 y 落位首掷有效即返回, rnd 恰消费一对(角度先半径后)', () => {
  const row = Nest.advNestRows([{x: 40, z: 60, kinds: ['zombie'], y: 19, ring: [1.5, 2.5]}])[0];
  /* 锚平移到 (47,69)。a=0/r=0 → 环带内径 1.5 → 掷点 (48.5, 69), 心格 (48,19,69):
     脚下 (48,18,69) 实心、站格空气 = 有效 */
  const read = mkSpotWorld([[48, 18, 69]]);
  const rnd = seq([0, 0]);
  assert.deepStrictEqual(Nest.advNestSpot(row, rnd, read), {x: 48.5, y: 19, z: 69},
      '显式 y 直写 spot.y(advDenLay 先例口径), 落位 x/z 为环带浮点');
  assert.strictEqual(rnd.count(), 2, '首掷有效恰消费角度/半径一对');
});

test('advNestSpot: 站格实心嵌墙掷废重掷, 第二掷落位, rnd 恰消费两对', () => {
  const row = Nest.advNestRows([{x: 40, z: 60, kinds: ['zombie'], y: 19, ring: [1.5, 2.5]}])[0];
  /* 首掷 (48.5,69): 站格 (48,19,69) 实心 = 嵌墙废; 次掷 a=0/r=0.5 → r=2 →
     (49, 69): 站格空气、脚下 (49,18,69) 实心 = 有效 */
  const read = mkSpotWorld([[48, 19, 69], [48, 18, 69], [49, 18, 69]]);
  const rnd = seq([0, 0, 0, 0.5]);
  assert.deepStrictEqual(Nest.advNestSpot(row, rnd, read), {x: 49, y: 19, z: 69},
      '首掷嵌墙作废, 第二掷落位');
  assert.strictEqual(rnd.count(), 4, '废掷照样消费一对(重掷 = 再掷一对)');
});

test('advNestSpot: 三掷不过本拍作废返 null, rnd 恰消费三对(FR-K-NEST-SPAWN-RETRY=3)', () => {
  const row = Nest.advNestRows([{x: 40, z: 60, kinds: ['zombie'], y: 19, ring: [1.5, 2.5]}])[0];
  const read = mkSpotWorld([[48, 19, 69], [48, 18, 69]]); /* 唯一探针位嵌墙, 三掷全废 */
  const rnd = seq([0, 0]);
  assert.strictEqual(Nest.advNestSpot(row, rnd, read), null, '三掷不过返 null(本拍作废)');
  assert.strictEqual(rnd.count(), 6, '恰三对耗尽(A.6: 3 次不过本拍作废)');
});

test('advNestSpot: 脚下无实心同样废掷(悬空不算落位); y 缺省行不校验单掷返回 y null', () => {
  const under = Nest.advNestRows([{x: 40, z: 60, kinds: ['zombie'], y: 19, ring: [1.5, 2.5]}])[0];
  /* 站格 (48,19,69) 空气但脚下 (48,18,69) 空 = 悬空, 废; 次掷 r=2 → (49,69) 有效 */
  const read = mkSpotWorld([[49, 18, 69]]);
  const rnd = seq([0, 0, 0, 0.5]);
  assert.deepStrictEqual(Nest.advNestSpot(under, rnd, read), {x: 49, y: 19, z: 69},
      '脚下方非实心不算站得住, 重掷落位');
  const plain = Nest.advNestRows([{x: 44, z: 60, kinds: ['zombie']}])[0];
  const noRead = mkSpotWorld([]);
  const rnd2 = seq([0, 0.5]);
  assert.deepStrictEqual(Nest.advNestSpot(plain, rnd2, noRead), {x: 54, y: null, z: 69},
      'y 缺省行维持现状: 缺省环带 1.5~4.5(r=0.5 取 3.0), y null 由壳走列顶');
  assert.strictEqual(noRead.count(), 0, '现状行零校验(read 一次都不读)');
  assert.strictEqual(rnd2.count(), 2, '现状行单掷一对');
});

/* ============ advNestCoreLit: 巢心六邻方块光最大值(真实 light-core 探针) ============ */

test('advNestCoreLit: 无源世界读 4——巢心自光 5 六邻衰减 1, 自身不入读(读自身恒 5)', () => {
  assert.strictEqual(probeLit([]), 4,
      'B_SPAWNER 挡光光源自亮 5, 六邻各 4; 若误读巢心自身得 5, 当场红(A.7-2 读法红线)');
});

test('advNestCoreLit: 火把相邻命中——巢心六邻最大 14, 光照门判平息不刷', () => {
  const lit = probeLit([[9, 5, 8, IDS.torch]]);
  assert.strictEqual(lit, 14, '火把光 14, 其自占格即巢心六邻之一(相邻空气格 13)');
  const row = {x: 8, y: 5, z: 8, kinds: ['zombie']};
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {lit: lit, lord: false}),
      {spawn: false, reason: 'lit'}, 'lit 14 >= 8 平息: 不首刷不再刷(§3.5.3 放火把照亮炉子)');
});

test('advNestCoreLit: 灯块距巢心 8 格命中——六邻读恰 8(光 15 每步减 1, 距 7 处仍 8)', () => {
  const lit = probeLit([[8, 5, 16, B_LAMP]]);
  assert.strictEqual(lit, 8, '灯块在 z=16, 巢心邻格 (8,5,9) 距源 7 步 = 8 = FR-NEST-LIT');
  const row = {x: 8, y: 5, z: 8, kinds: ['zombie']};
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {lit: lit, lord: false}),
      {spawn: false, reason: 'lit'}, '恰门限命中(R-G7 分材质: 灯块/发光岩安全距 >=9 的读法根源)');
});

test('advNestCoreLit: 灯块距巢心 9 格不命中——六邻读 7 < 8, 照常刷', () => {
  const lit = probeLit([[8, 5, 17, B_LAMP]]);
  assert.strictEqual(lit, 7, '巢心邻格 (8,5,9) 距源 8 步 = 7, 巢心挡光截断更远路径');
  const row = {x: 8, y: 5, z: 8, kinds: ['zombie']};
  assert.deepStrictEqual(Nest.advNestGate(row, {}, {lit: lit, lord: false}),
      {spawn: true, reason: 'ok'}, '7 < 8 门不触发');
});

test('advNestCoreLit: y 缺省行返 0——现状行无巢心, 光照门不适用(无则维持现状)', () => {
  assert.strictEqual(Nest.advNestCoreLit(() => 15, {x: 8, z: 8, kinds: ['zombie']}), 0,
      '无 y 无从定巢心格: 返 0 = 门永不触发 = 现状行为');
});

/* ============ 改造 D3 §10.1 #1: ADV_NEST_RELOC480 只在生产默认档生效 ============
   增量表住 adventure-core(装载期常量面), 本处经 sized-world 钉档 vm 装载全链读表
   (零建场, 四档各装一次); 240/320 开发档 o=(40,40)/(80,80) 而 ADV_NESTS 逐行恰为
   「内容书写值 + o」= 增量零生效; 160 档 o=0 恒等书写值; 仅 480 档加增量。 */
test('改造 D3: ADV_NEST_RELOC480 四增量在 240/320 档不生效(行值 = 内容 + o), 160 恒等, 480 生效', () => {
  const {mkSizedWorld} = require('./helpers/sized-world.js');
  const RAW = [[44, 60], [96, 36], [20, 16], [26, 72]]; /* 内容书写值(160 基准字面量) */
  const RELOC = [[57, -48], [32, -38], [-12, -16], [-120, 30]]; /* D3 稿 §2.3 三处迁位增量 + 黑巢 */
  for (const size of [160, 240, 320, 480]) {
    const w = mkSizedWorld({size});
    const o = w.run('ADV_O');
    const k09On = w.run('ADV_NEST_RELOC480_K09_ON'); /* K-09 暂缓开关(见 adventure-core 常量注) */
    const rows = w.run('ADV_NESTS.map((n) => [n.x, n.z])');
    assert.deepStrictEqual(w.run('ADV_NEST_RELOC480'),
        {0: RELOC[0], 1: RELOC[1], 2: RELOC[2], 3: RELOC[3]}, size + ' 档: 增量表四行在册(单一权威)');
    for (let i = 0; i < 4; i++) {
      const on = (size === 480 && (i !== 0 || k09On)) ? RELOC[i] : [0, 0]; /* 仅生产默认档生效; K-09 另吃暂缓 */
      assert.deepStrictEqual(rows[i], [RAW[i][0] + o.x + on[0], RAW[i][1] + o.z + on[1]],
          size + ' 档 ADV_NESTS[' + i + '] = 内容 ' + RAW[i] + ' + o + 增量 ' + on);
      assert.deepStrictEqual(w.run('advNestReloc(' + i + ')'), on, size + ' 档 advNestReloc(' + i + ')');
    }
    /* 尾三行矿场守卫(custom, 下标不在增量表内)四档零变化 */
    for (let i = 4; i < 7; i++) {
      assert.deepStrictEqual(w.run('advNestReloc(' + i + ')'), [0, 0], size + ' 档 custom 行 ' + i + ' 增量恒 [0,0]');
    }
    assert.strictEqual(rows.length, 7, size + ' 档七巢行数不动(下标 0..6 稳定)');
  }
  /* 480 档新址距小屋读数(D3 §12.1 P1): 黑巢 156.4 · K-10 106.7 · K-11 96.8 恒成立; K-09 读数随暂缓开关
     (false = 旧址 27.0 / true = 新址 79.8), 两态都在此钉住——翻门时本测即报出 R1 外沿是否达标 */
  const w480 = mkSizedWorld({size: 480});
  const hut = w480.run('ADV_HUT_C');
  const d = w480.run('ADV_NESTS.slice(0, 4).map((n) => ' +
      'Math.hypot(n.x - ' + hut.x + ', n.z - ' + hut.z + ').toFixed(1))');
  const k09On = w480.run('ADV_NEST_RELOC480_K09_ON');
  assert.deepStrictEqual(d, [k09On ? '79.8' : '27.0', '106.7', '96.8', '156.4'],
      'P1 探针: K-09 ' + (k09On ? '79.8(新址 R1 外沿)' : '27.0(旧址 R0, 迁位暂缓)') + ' · K-10 106.7 · K-11 96.8 · 黑巢 156.4');
});
