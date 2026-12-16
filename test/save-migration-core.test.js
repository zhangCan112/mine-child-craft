'use strict';
/* 存档迁移核心 (js/save-migration-core.js) 单测 — node --test (零依赖)
   运行: node --test test/save-migration-core.test.js
   票: T-W3 存档迁移 A(W3-02 迁移纯核心); 决策 ADR 0026(布局记录驱动的纯平移 K=1);
   蓝本 .scratch/world-tuning-eng/arch-tw3-save-migration.md §4(设计)/§6.2(W3-02 红清单);
   interface 契约锁死(GLOSSARY「存档迁移核心」): SaveMigration{stamp(cur) · adv(sv, cur) ·
   build(sv, cur) · ADV_KEYS}。
   分组: A 契约与拍板值 / B 逐键平移(全 15 键夹具+史前两形) / C 布局记录对账 /
   D 全函数式 / E 建造档 / 装载序守门。
   写法约定(蓝本 §6.3): 160 上下文 vm(纯核心测试), 目标布局走参数 cur——160 上下文
   跑全「→480」矩阵, 不需要 480 上下文; 拍板值唯一字面锚 advContentOffset(480, 480)
   (spec §5.8 行 10), 其余期望值一律相对式现算; 浮点位置同式现算 strictEqual;
   vm 域产物逐字段摊平断言(conventions §7.1-1); 红因纪律(conventions §7.4):
   新核心件落地前全件红因=装具哨兵 AssertionError, 落地后才是真实断言面。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkBoot} = require('./helpers/demo-boot.js'); /* 探险真槽全链装具(蓝 §6.3) */
const {mkSizedWorld} = require('./helpers/sized-world.js'); /* 建造真槽与重放装具(蓝 §6.3) */

const ROOT = path.join(__dirname, '..');

/* ---------- 160 上下文 vm 装具(蓝本 §6.3, 装载序照 test/adventure-core.test.js 头部) ----------
   advContentOffset / advOreKey / advOreParseKey 不走 module.exports——它们只在经典
   script 词法环境(顶层声明)可见, 故 adventure-core.js 必须在 vm context 里装载后提取;
   config.js 的 typeof location 守卫吃 ?wtSize=160 → WORLD_W=160(纯核心测试的 160 上下文)。 */
const eng = vm.createContext({
  console: {log() {}, warn() {}, error() {}},
  groundTop: () => 24,
  location: {search: '?wtSize=160', protocol: 'file:'},
});
for (const f of ['js/config.js', 'js/shape-core.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/cascade-core.js',
  /* T-FOR-06 起镜像 index.html 相对序补两件(480 建场 advBuildTower 的
     advLootRegister 调用期解析前须在册) */
  'js/adventure-spawn-core.js', 'js/adventure-loot-core.js', 'js/adventure-core.js',
  'js/adventure-loot-registry.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), eng, {filename: f});
}
/* vm 域产物逐字段摊平进宿主域(conventions §7.1-1; 数值面 strictEqual 不涉原型) */
const O480 = vm.runInContext('advContentOffset(480, 480)', eng); /* 拍板值锚(相对式期望值的唯一来源) */
const Core160 = vm.runInContext(
    '({advOreKey, advOreParseKey, WORLD_W, WORLD_D})', eng);
const advOreKey = Core160.advOreKey;
const advOreParseKey = Core160.advOreParseKey;
/* 依赖铺 Node globalThis(蓝本 §6.3「Object.assign(globalThis, …) 铺 advContentOffset 等」;
   核心件 require 于独立模块域, 裸名解析链 = 模块作用域 → globalThis, 顶层 const 不可达) */
Object.assign(globalThis,
    {advContentOffset: vm.runInContext('advContentOffset', eng), advOreKey, advOreParseKey});
assert.strictEqual(Core160.WORLD_W, 160, '装具自检: 纯核心测试必须跑在 160 上下文');
assert.strictEqual(Core160.WORLD_D, 160, '装具自检: 纯核心测试必须跑在 160 上下文');

/* 红装具哨兵(conventions §7.4): 新核心件落地前, 全件红因统一 AssertionError */
const CORE_PATH = path.join(ROOT, 'js', 'save-migration-core.js');
function loadMigrationCore() {
  assert.ok(fs.existsSync(CORE_PATH),
      '红(装具哨兵): js/save-migration-core.js 尚不存在 — W3-02 绿方落地后本件转真实断言');
  delete require.cache[require.resolve(CORE_PATH)];
  return require(CORE_PATH);
}

/* ---------- 夹具 ---------- */
const key = (x, y, z) => x + ',' + y + ',' + z;
const shKey = (x, y, z) => key(x + O480.x, y, z + O480.z); /* 期望键相对式现算 */
const CUR480 = {w: 480, d: 480};
const CUR160 = {w: 160, d: 160};

/* 全 15 键探险夹具(档形照蓝本 §2.1 逐键实读 + 真实档结构 §1.2) */
function mkAdvFix() {
  return {
    _v: 2, /* 史前版本号: 对账只认 layout, _v 同引用带过 */
    edits: {
      home: [[key(12, 25, 34), 5], [key(77, 30, 100), {id: 9, lv: 3}]],
      desert: [[key(3, 25, 8), 4]],
    },
    map: 'snow',
    pos: {x: 113.66, y: 34, z: 65.69, yaw: 1.2},
    hp: 17.5,
    hunger: 14, sat: 3.5, exh: 2.25, /* 饥饿三值非坐标键(hunger-system 并入, 同引用带过面) */
    furnaces: [
      [key(63, 25, 79), {input: {id: 'coal', n: 1}, fuel: null, out: null, heat: 40, prog: 0}],
      ['d|' + key(5, 25, 6), {input: null, fuel: {id: 'coal', n: 2}, out: null, heat: 0, prog: 10}],
    ],
    campfires: [['s|' + key(40, 26, 50), {left: 30}], ['w|' + key(8, 25, 90), {left: 7}]],
    den: {day: '2026-11-26', wave: 2, chestDone: true, deadGuards: [0, 3, 4]},
    denMobs: [
      {t: 'zombie', x: 90.5, y: 26, z: 70.25, hp: 40, mhp: 40, gi: 2, wv: 1, spd: 2, dmg: 5,
        hx: 88.5, hz: 68.5},
      {t: 'zombie', x: 1.5, y: 26, z: 2.5, hp: 40, mhp: 40, gi: 0, hx: null, hz: null},
    ],
    denPos: {x: 10.5, y: 26, z: 12.25, yaw: 0},
    armor: {helmet: null, chestplate: null, leggings: null, boots: null, glider: null},
    /* 七桶全形(advLivestockDecode 归一恒补全桶集; bred b 须日期串, advBredNorm) */
    livestock: {home: {dead: [1, 4], bred: [{k: 'cow', b: '2026-11-20'}], sheared: {2: 100}},
      desert: {dead: [], bred: [], sheared: {}}, snow: {dead: [], bred: [], sheared: {}},
      swamp: {dead: [], bred: [], sheared: {}}, nether: {dead: [], bred: [], sheared: {}},
      den: {dead: [], bred: [], sheared: {}}, town: {dead: [], bred: [], sheared: {}}},
    oreRegen: {[advOreKey('home', 7, 12, 33)]: '2026-11-01', [advOreKey('snow', 2, 9, 3)]: '2026-10-02'},
    pumpkinRegen: {'0': 500, '2': 900},
    golems: {home: [{x: 77, z: 63, hp: 110}], den: [{x: 1, z: 2, hp: 50}]},
    dayTime: 12345,
  };
}

/* ============ A 契约与拍板值 ============ */

test('A interface 契约: SaveMigration{stamp · adv · build · ADV_KEYS} 四键齐(GLOSSARY 锁死)', () => {
  const SM = loadMigrationCore();
  assert.strictEqual(typeof SM.stamp, 'function', 'SaveMigration.stamp 必须是函数');
  assert.strictEqual(typeof SM.adv, 'function', 'SaveMigration.adv 必须是函数');
  assert.strictEqual(typeof SM.build, 'function', 'SaveMigration.build 必须是函数');
  assert.ok(SM.ADV_KEYS && typeof SM.ADV_KEYS === 'object', 'SaveMigration.ADV_KEYS 必须是分类表');
  assert.ok(Array.isArray(SM.ADV_KEYS.shift) && Array.isArray(SM.ADV_KEYS.keep),
      'ADV_KEYS 形状必须是 {shift: [...], keep: [...]}(漂移哨兵的对照面)');
});

test('A 拍板值锚(全文件唯一字面, spec §5.8 行 10): o(480²) = {160, 160}', () => {
  /* vm 域函数产物逐字段摊平(conventions §7.1-1) */
  assert.strictEqual(O480.x, 160, 'o(480,480).x 必须是 160(拍板 D1 路线 a + D2 产线 480²)');
  assert.strictEqual(O480.z, 160, 'o(480,480).z 必须是 160');
});

test('A stamp: cur {w, d} → 布局记录 {w, d}(encode 侧写档唯一出口)', () => {
  const SM = loadMigrationCore();
  assert.deepStrictEqual(SM.stamp(CUR480), {w: 480, d: 480}, 'stamp 透传布局两数');
});

test('A ADV_KEYS 分类面: shift 8 坐标键 + keep 10 非坐标键(蓝本 §2.1 逐键盘点; hunger 三值并入)', () => {
  const SM = loadMigrationCore();
  /* 集合断言(排序后深等于)——钉分类成员, 不钉书写顺序 */
  assert.deepStrictEqual([...SM.ADV_KEYS.shift].sort(),
      ['campfires', 'denMobs', 'denPos', 'edits', 'furnaces', 'golems', 'oreRegen', 'pos'],
      '八个坐标键(蓝本 §2.1: edits/pos/furnaces/campfires/denPos/denMobs/golems/oreRegen)');
  assert.deepStrictEqual([...SM.ADV_KEYS.keep].sort(),
      ['armor', 'dayTime', 'den', 'exh', 'hp', 'hunger', 'livestock', 'map', 'pumpkinRegen', 'sat'],
      '十个非坐标键(map/hp/den/armor/dayTime + 索引型 livestock/pumpkinRegen + 饥饿三值 hunger/sat/exh——hunger-system 线并入的键并集)');
});

/* ============ B 逐键平移(目标布局走参数) ============ */

test('B 探险全 18 键夹具 → 480²: 八坐标键落位、值与前缀不动', () => {
  const SM = loadMigrationCore();
  const input = mkAdvFix();
  const out = SM.adv(input, CUR480);
  /* edits 分桶: 键平移, 值同引用(含流体格 {id, lv}) */
  assert.strictEqual(out.edits.home[0][0], shKey(12, 25, 34), 'edits home 键 x/z 各加 Δ');
  assert.strictEqual(out.edits.home[0][1], input.edits.home[0][1], 'edits 值同引用带过');
  assert.strictEqual(out.edits.home[1][0], shKey(77, 30, 100), 'edits 第二条键平移');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(out.edits.home[1][1])), {id: 9, lv: 3},
      'edits 流体格值不动');
  assert.strictEqual(out.edits.desert[0][0], shKey(3, 25, 8), '七场景共用同一 Δ(desert 桶)');
  /* pos: 世界米制浮点, 同式现算 strictEqual(蓝本 §6.3 浮点约定) */
  assert.strictEqual(out.pos.x, input.pos.x + O480.x, 'pos.x 加 Δ(同式现算)');
  assert.strictEqual(out.pos.z, input.pos.z + O480.z, 'pos.z 加 Δ');
  assert.strictEqual(out.pos.y, input.pos.y, 'pos.y 不动');
  assert.strictEqual(out.pos.yaw, input.pos.yaw, 'pos.yaw 不动');
  /* furnaces/campfires: 键带场景前缀, 「最后一个竖线之后是坐标段」 */
  assert.strictEqual(out.furnaces[0][0], shKey(63, 25, 79), 'home 炉键(空前缀)平移');
  assert.strictEqual(out.furnaces[1][0], 'd|' + shKey(5, 25, 6), 'desert 炉键前缀保留');
  assert.strictEqual(out.furnaces[0][1], input.furnaces[0][1], '炉态同引用不动');
  assert.strictEqual(out.campfires[0][0], 's|' + shKey(40, 26, 50), 'snow 篝火键平移, 前缀保留');
  assert.strictEqual(out.campfires[1][0], 'w|' + shKey(8, 25, 90), 'swamp 篝火键平移');
  assert.strictEqual(out.campfires[0][1], input.campfires[0][1], '篝火态 {left} 同引用');
  /* denPos: 对象且 x、z 有限数 → 加 Δ, y/yaw 不动 */
  assert.strictEqual(out.denPos.x, input.denPos.x + O480.x, 'denPos.x 加 Δ');
  assert.strictEqual(out.denPos.z, input.denPos.z + O480.z, 'denPos.z 加 Δ');
  assert.strictEqual(out.denPos.y, input.denPos.y, 'denPos.y 不动');
  assert.strictEqual(out.denPos.yaw, input.denPos.yaw, 'denPos.yaw 不动');
  /* denMobs: x/z 与家锚 hx/hz 各加 Δ; y 与其余字段不动 */
  const m0 = out.denMobs[0];
  assert.strictEqual(m0.x, input.denMobs[0].x + O480.x, 'denMobs.x 加 Δ');
  assert.strictEqual(m0.z, input.denMobs[0].z + O480.z, 'denMobs.z 加 Δ');
  assert.strictEqual(m0.hx, input.denMobs[0].hx + O480.x, 'denMobs 家锚 hx 加 Δ');
  assert.strictEqual(m0.hz, input.denMobs[0].hz + O480.z, 'denMobs 家锚 hz 加 Δ');
  assert.strictEqual(m0.y, input.denMobs[0].y, 'denMobs.y 不动');
  assert.strictEqual(m0.gi, 2, 'denMobs.gi 索引不动(陷阱 7)');
  assert.strictEqual(m0.t, 'zombie', 'denMobs.t 不动');
  const m1 = out.denMobs[1];
  assert.strictEqual(m1.x, input.denMobs[1].x + O480.x, '第二条 denMobs.x 加 Δ');
  assert.strictEqual(m1.hx, null, '家锚 hx null 保持 null(陷阱 8)');
  assert.strictEqual(m1.hz, null, '家锚 hz null 保持 null');
  /* golems: x/z 整数格加 Δ, hp 不动, 无 y 字段 */
  const g0 = out.golems.home[0];
  assert.strictEqual(g0.x, input.golems.home[0].x + O480.x, 'golems.x 加 Δ');
  assert.strictEqual(g0.z, input.golems.home[0].z + O480.z, 'golems.z 加 Δ');
  assert.strictEqual(g0.hp, 110, 'golems.hp 不动');
  const g1 = out.golems.den[0];
  assert.strictEqual(g1.x, input.golems.den[0].x + O480.x, 'den 桶 golems.x 加 Δ');
  /* oreRegen: 键经 advOreKey 现算(场景:x+Δ,y,z+Δ), 日期值不动 */
  assert.strictEqual(out.oreRegen[advOreKey('home', 7 + O480.x, 12, 33 + O480.z)], '2026-11-01',
      'oreRegen 键平移');
  assert.strictEqual(out.oreRegen[advOreKey('snow', 2 + O480.x, 9, 3 + O480.z)], '2026-10-02',
      'oreRegen 第二键平移');
  assert.strictEqual(Object.keys(out.oreRegen).length, 2, 'oreRegen 键数守恒');
  /* layout 记录: Δ≠0 的产物自带当前布局记录(R6: 产物可直接落盘) */
  assert.deepStrictEqual(out.layout, {w: 480, d: 480}, '平移产物带 layout=stamp(cur)');
});

test('B 十非坐标键: 同引用带过(JSON 逐字节相等, 含 _v 未知键)', () => {
  const SM = loadMigrationCore();
  const input = mkAdvFix();
  const out = SM.adv(input, CUR480);
  for (const k of SM.ADV_KEYS.keep) {
    assert.strictEqual(out[k], input[k], k + ' 必须同引用带过(十非坐标键)');
    assert.strictEqual(JSON.stringify(out[k]), JSON.stringify(input[k]),
        k + ' JSON 逐字节相等');
  }
  assert.strictEqual(out._v, input._v, '未知键(_v)同引用带过');
});

test('B 史前两形: 一代裸数组 edits / 二代顶层 netherEdits 原形平移(归一仍交 decode)', () => {
  const SM = loadMigrationCore();
  const gen1 = {edits: [[key(12, 25, 34), 5], [key(77, 30, 100), {id: 9, lv: 3}]]};
  const out1 = SM.adv(gen1, CUR480);
  assert.strictEqual(out1.edits[0][0], shKey(12, 25, 34), '一代裸数组键平移');
  assert.strictEqual(out1.edits[1][0], shKey(77, 30, 100), '一代裸数组第二键平移');
  assert.strictEqual(out1.edits[1][1], gen1.edits[1][1], '一代值同引用');
  assert.strictEqual(out1.edits.length, 2, '一代条数守恒');
  const gen2 = {edits: {home: [[key(3, 25, 8), 4]]}, netherEdits: [[key(1, 9, 2), 7]]};
  const out2 = SM.adv(gen2, CUR480);
  assert.strictEqual(out2.edits.home[0][0], shKey(3, 25, 8), '二代分桶键平移');
  assert.strictEqual(out2.netherEdits[0][0], shKey(1, 9, 2), '史前顶层 netherEdits 平移');
  assert.strictEqual(out2.netherEdits[0][1], gen2.netherEdits[0][1], 'netherEdits 值同引用');
});

test('B 通用约束: 迁移不改入参(调用前后 JSON 相等)', () => {
  const SM = loadMigrationCore();
  const input = mkAdvFix();
  const before = JSON.stringify(input);
  SM.adv(input, CUR480);
  assert.strictEqual(JSON.stringify(input), before, 'adv 不得改动入参');
  const bIn = {scene: 'house', edits: {house: [[key(1, 2, 3), 5]]}};
  const bBefore = JSON.stringify(bIn);
  SM.build(bIn, CUR480);
  assert.strictEqual(JSON.stringify(bIn), bBefore, 'build 不得改动入参');
});

/* ============ C 布局记录对账(§4.2 四条路径) ============ */

test('C 无记录读作史前(o=0); 记录 {160,160} → 当前 {480,480} 得 +Δ', () => {
  const SM = loadMigrationCore();
  const pre = {edits: [[key(10, 25, 20), 5]], pos: {x: 5.5, y: 30, z: 6.25, yaw: 0}};
  const outPre = SM.adv(pre, CUR480);
  assert.strictEqual(outPre.edits[0][0], shKey(10, 25, 20), '无记录按史前 o=0 起点平移');
  assert.strictEqual(outPre.pos.x, pre.pos.x + O480.x, '史前 pos 同规则平移');
  const rec160 = {edits: [[key(10, 25, 20), 5]], layout: {w: 160, d: 160}};
  const out160 = SM.adv(rec160, CUR480);
  assert.strictEqual(out160.edits[0][0], shKey(10, 25, 20), '记录 {160,160} → {480,480} 得 +Δ');
  assert.deepStrictEqual(out160.layout, {w: 480, d: 480}, '产物记录改写为当前布局');
});

test('C 浸泡期 R1: 无记录 + 产线 160 → Δ=0 返回入参本身(坐标零变化)', () => {
  const SM = loadMigrationCore();
  const input = mkAdvFix();
  const out = SM.adv(input, CUR160);
  assert.strictEqual(out, input, 'Δ=0 必须返回入参本身(strictEqual, R1 浸泡期零变化)');
});

test('C 幂等 R2: 记录=当前布局 → 同一引用; 旧版本号不触发误迁移(陷阱 4)', () => {
  const SM = loadMigrationCore();
  const migrated = {edits: [[key(170, 25, 180), 5]], layout: {w: 480, d: 480}, _v: 2};
  const out = SM.adv(migrated, CUR480);
  assert.strictEqual(out, migrated, '记录=当前 → 返回入参本身(幂等)');
  /* 对账只认 layout: mkSaveSlot 在 decode 前已 delete _v, 对账看不到版本号;
     已迁移档把 _v 改回 2 再读, 记录仍是当前布局, 不得再平移 */
  assert.strictEqual(out.edits[0][0], key(170, 25, 180), '坐标未被二次平移');
});

test('C 反向平移: 记录 {480,480} → 当前 {160,160} 得 −Δ(回退面)', () => {
  const SM = loadMigrationCore();
  const rec480 = {edits: [[key(170, 25, 180), 5]], pos: {x: 273.66, y: 34, z: 225.69, yaw: 1},
    layout: {w: 480, d: 480}};
  const back = SM.adv(rec480, CUR160);
  assert.strictEqual(back.edits[0][0], key(170 - O480.x, 25, 180 - O480.z), 'edits 键 −Δ');
  assert.strictEqual(back.pos.x, rec480.pos.x - O480.x, 'pos.x −Δ(同式现算)');
  assert.deepStrictEqual(back.layout, {w: 160, d: 160}, '反向产物记录当前布局');
});

test('C 坏记录读作史前: 字符串 / 负数 / 缺字段 → o=0 起点', () => {
  const SM = loadMigrationCore();
  const bads = ['x', {w: -160, d: -160}, {w: 160}, {w: 'a', d: 'b'}, null, 42];
  for (const bad of bads) {
    const sv = {edits: [[key(10, 25, 20), 5]], layout: bad};
    const out = SM.adv(sv, CUR480);
    assert.strictEqual(out.edits[0][0], shKey(10, 25, 20),
        '坏 layout(' + JSON.stringify(bad) + ') 必须按史前 o=0 平移');
  }
});

/* ============ D 全函数式(§4.6: 任何 JSON 值不抛) ============ */

test('D 整档级坏值不抛且原样返回: null / undefined / 数值 / 字符串 / 数组', () => {
  const SM = loadMigrationCore();
  for (const bad of [null, undefined, 42, 'str', [], ['x']]) {
    let out;
    assert.doesNotThrow(() => {
      out = SM.adv(bad, CUR480);
    }, 'adv(整档 ' + JSON.stringify(bad) + ') 不得抛');
    assert.strictEqual(JSON.stringify(out), JSON.stringify(bad),
        'adv 整档坏值原样返回(不删数据)');
    assert.doesNotThrow(() => {
      out = SM.build(bad, CUR480);
    }, 'build(整档 ' + JSON.stringify(bad) + ') 不得抛');
    assert.strictEqual(JSON.stringify(out), JSON.stringify(bad),
        'build 整档坏值原样返回');
  }
});

test('D 逐键类型错不抛, 能解析的照迁、不能的原样保留(混合批)', () => {
  const SM = loadMigrationCore();
  const st = {left: 5};
  const sv = {
    edits: 42, /* 非对象非数组 → 原样 */
    netherEdits: 'x', /* 非数组 → 原样 */
    pos: 'gone', /* 非对象 → 原样 */
    denPos: {x: 'bad', y: 1, z: 2, yaw: 0}, /* x 非有限数 → 原样 */
    furnaces: 'x', /* 非数组 → 原样 */
    campfires: [42, ['bad-key', st], [key(1, 2, 3), st]], /* 非数组条目/坏键条目原样, 好条目迁 */
    oreRegen: ['arr'], /* 非对象 → 原样 */
    golems: {home: 'x', den: [{x: 1.5, z: 2, hp: 1}, {x: 'a', z: 2, hp: 5}]}, /* 坏桶/非整数条目原样 */
    denMobs: 42, /* 非数组 → 原样 */
  };
  let out;
  assert.doesNotThrow(() => {
    out = SM.adv(sv, CUR480);
  }, '逐键类型错不得抛');
  assert.strictEqual(out.edits, 42, 'edits 非对象形原样');
  assert.strictEqual(out.netherEdits, 'x', 'netherEdits 非数组原样');
  assert.strictEqual(out.pos, 'gone', 'pos 非对象原样');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(out.denPos)),
      JSON.parse(JSON.stringify(sv.denPos)), 'denPos x 无效整体原样(条件不满足不迁)');
  assert.strictEqual(out.furnaces, 'x', 'furnaces 非数组原样');
  assert.strictEqual(out.campfires[0], 42, 'campfires 非数组条目原样');
  assert.deepStrictEqual(out.campfires[1], ['bad-key', st], 'campfires 坏键条目原样');
  assert.strictEqual(out.campfires[2][0], shKey(1, 2, 3), 'campfires 好条目照迁(混合批)');
  assert.strictEqual(out.oreRegen, sv.oreRegen, 'oreRegen 非对象原样');
  assert.strictEqual(out.golems.home, 'x', 'golems 坏桶原样');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(out.golems.den[0])),
      {x: 1.5, z: 2, hp: 1}, 'golems 非整数 x 条目原样');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(out.golems.den[1])),
      {x: 'a', z: 2, hp: 5}, 'golems 非数 x 条目原样');
  assert.strictEqual(out.denMobs, 42, 'denMobs 非数组原样');
});

test('D denMobs 逐字段独立判定: 各自是有限数才加 Δ(null 保持)', () => {
  const SM = loadMigrationCore();
  const sv = {denMobs: [
    {t: 'g', x: 'bad', y: 26, z: 70.25, hp: 40, mhp: 40, hx: 88.5, hz: null},
    {t: 'g', x: 1.5, y: 26, z: 2.5, hp: 40, mhp: 40, hx: null, hz: 68.5},
  ]};
  const out = SM.adv(sv, CUR480);
  const o0 = out.denMobs[0];
  assert.strictEqual(o0.x, 'bad', 'x 无效 → x 不加(字段独立判定)');
  assert.strictEqual(o0.z, sv.denMobs[0].z + O480.z, 'z 有限 → z 加 Δ');
  assert.strictEqual(o0.hx, sv.denMobs[0].hx + O480.x, 'hx 有限 → hx 加 Δ');
  assert.strictEqual(o0.hz, null, 'hz null 保持 null');
  const o1 = out.denMobs[1];
  assert.strictEqual(o1.x, sv.denMobs[1].x + O480.x, 'x 有限 → x 加 Δ');
  assert.strictEqual(o1.hx, null, 'hx null 保持 null');
  assert.strictEqual(o1.hz, sv.denMobs[1].hz + O480.z, 'hz 有限 → hz 加 Δ');
});

test('D edits 混合批: 坏键条目原样、好键条目平移、条数守恒', () => {
  const SM = loadMigrationCore();
  const sv = {edits: {home: [['bad-key', 5], [key(12, 25, 34), 7], [key(1, 2), 9],
    ['1,2,3.5', 11], [key(77, 30, 100), {id: 9, lv: 3}]]}};
  const out = SM.adv(sv, CUR480);
  const bucket = out.edits.home;
  assert.strictEqual(bucket.length, 5, '条数守恒(不删数据)');
  assert.deepStrictEqual(bucket[0], ['bad-key', 5], '非整数三元组键原样');
  assert.strictEqual(bucket[1][0], shKey(12, 25, 34), '好键平移');
  assert.deepStrictEqual(bucket[2], [key(1, 2), 9], '两段键原样');
  assert.deepStrictEqual(bucket[3], ['1,2,3.5', 11], '非整数段键原样');
  assert.strictEqual(bucket[4][0], shKey(77, 30, 100), '流体格好键平移');
  assert.strictEqual(bucket[4][1], sv.edits.home[4][1], '值同引用');
});

test('D oreRegen 解析失败键原样带过: 非法键形/NaN 段照留(真实档 Q-H 形)', () => {
  const SM = loadMigrationCore();
  const sv = {oreRegen: {'junk-key': '2026-01-01', 'home:NaN-NaN-NaN': '2026-02-02',
    [advOreKey('home', 7, 12, 33)]: '2026-03-03'}};
  const out = SM.adv(sv, CUR480);
  assert.strictEqual(out.oreRegen['junk-key'], '2026-01-01', '无冒号键经 advOreParseKey 得 null → 原样');
  assert.strictEqual(out.oreRegen['home:NaN-NaN-NaN'], '2026-02-02', 'NaN 段解析失败 → 原样');
  assert.strictEqual(Object.keys(out.oreRegen).length, 3, '键数守恒');
  assert.strictEqual(out.oreRegen[advOreKey('home', 7 + O480.x, 12, 33 + O480.z)], '2026-03-03',
      '合法键照迁');
});

/* ============ E 建造档 ============ */

test('E 建造史前 → 480²: 两桶键平移、值(含 {id,lv})不动、scene 同引用', () => {
  const SM = loadMigrationCore();
  const sv = {
    scene: 'basement',
    edits: {
      basement: [[key(10, 20, 30), 5], [key(40, 20, 60), {id: 9, lv: 2}]],
      house: [[key(1, 20, 1), 3]],
    },
  };
  const out = SM.build(sv, CUR480);
  assert.strictEqual(out.edits.basement[0][0], shKey(10, 20, 30), 'basement 桶键平移');
  assert.strictEqual(out.edits.basement[1][0], shKey(40, 20, 60), 'basement 第二键平移');
  assert.strictEqual(out.edits.basement[1][1], sv.edits.basement[1][1], '{id,lv} 值同引用');
  assert.strictEqual(out.edits.house[0][0], shKey(1, 20, 1), 'house 桶同 Δ');
  assert.strictEqual(out.scene, sv.scene, 'scene 同引用');
  assert.deepStrictEqual(out.layout, {w: 480, d: 480}, '产物带 layout');
});

test('E 建造坏桶原样、Δ=0 返回入参本身', () => {
  const SM = loadMigrationCore();
  const bad = {scene: null, edits: {house: 'x', basement: [[key(1, 2, 3), 5]]}};
  const outBad = SM.build(bad, CUR480);
  assert.strictEqual(outBad.edits.house, 'x', '坏桶原样(不删数据)');
  assert.strictEqual(outBad.edits.basement[0][0], shKey(1, 2, 3), '好桶照迁(混合)');
  const sv = {scene: 'house', edits: {house: [[key(1, 2, 3), 5]]}};
  assert.strictEqual(SM.build(sv, CUR160), sv, 'Δ=0 建造返回入参本身');
});

test('E 建造怪物行迁移: mobs 分桶行 x/z 随 Δ 平移, y/yaw/type 不动, 坏条目/坏桶原样', () => {
  const SM = loadMigrationCore();
  const row = {type: 'zombie', x: 10.5, y: 21, z: 20.5, yaw: 0.75};
  const bad = {type: 'cow', x: 'x', y: 21, z: 5, yaw: 0};
  const sv = {scene: 'house', edits: {house: []}, mobs: {house: [row, bad], junk: 'x'}};
  const before = JSON.stringify(sv);
  const out = SM.build(sv, CUR480);
  assert.notStrictEqual(out.mobs, sv.mobs, '不再与外层 mobs 同引用(产物独立)');
  assert.strictEqual(out.mobs.house[0].x, row.x + O480.x, 'mobs 行 x 加 Δ');
  assert.strictEqual(out.mobs.house[0].z, row.z + O480.z, 'mobs 行 z 加 Δ');
  assert.strictEqual(out.mobs.house[0].y, 21, 'y 不动');
  assert.strictEqual(out.mobs.house[0].yaw, 0.75, 'yaw 不动');
  assert.strictEqual(out.mobs.house[0].type, 'zombie', 'type 不动');
  assert.notStrictEqual(out.mobs.house[0], row, '行是新对象');
  assert.strictEqual(out.mobs.house[1].x, 'x', '坏 x 原样');
  assert.strictEqual(out.mobs.house[1].z, 5 + O480.z, '有限 z 仍逐字段平移');
  assert.strictEqual(out.mobs.junk, 'x', '坏桶原样');
  assert.strictEqual(JSON.stringify(sv), before, '不改入参');
  /* 旧档无 mobs 字段: 不凭空加键 */
  const old = {scene: 'house', edits: {house: []}};
  const outOld = SM.build(old, CUR480);
  assert.ok(!('mobs' in outOld), '旧档无 mobs 不新增键');
  /* Δ=0: 返回入参本身(幂等同引用) */
  const same = {scene: 'house', edits: {}, mobs: {house: [row]}, layout: {w: 480, d: 480}};
  assert.strictEqual(SM.build(same, CUR480), same, 'Δ=0 同引用');
});

/* ============ 装载序守门(蓝本 §4.4: 新核心在 world-journal-core 之后、两模式之前) ============ */

test('装载序守门: save-migration-core 在 world-journal-core 之后、modes/build.js 与 modes/adventure.js 之前', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const at = (f) => html.indexOf('src="js/' + f + '"');
  assert.ok(at('save-migration-core.js') > 0,
      'index.html 缺 script: js/save-migration-core.js(W3-02 绿方一行)');
  assert.ok(at('save-migration-core.js') > at('world-journal-core.js'),
      '新核心必须在 js/world-journal-core.js 之后(与存档三件套相邻)');
  assert.ok(at('save-migration-core.js') < at('modes/build.js'),
      '新核心必须先于 js/modes/build.js 装载(槽 schema 调用期解析消费)');
  assert.ok(at('save-migration-core.js') < at('modes/adventure.js'),
      '新核心必须先于 js/modes/adventure.js 装载');
});

/* ============ W3-03 两档接线 + 夹具迁移重放 + 幂等(蓝 §6.2 F~K 组) ============ */

/* 跨 realm 投影(conventions §7.1-1): slot.load() 产物含 Map(edits 每桶与
   furnaces/campfires 皆是), 在 vm 域把 Map 摊成 entries 再 JSON.stringify;
   15 键全投影——G 组八坐标键各一断言靠它 */
const ADV_PROJ = `(() => { const s = advWorldSlot.load(); const buckets = {};
  for (const k of Object.keys(s.edits)) { const b = s.edits[k];
    buckets[k] = (b && typeof b.entries === 'function') ? [...b.entries()] : b; }
  return JSON.stringify({edits: buckets, map: s.map, pos: s.pos, hp: s.hp,
  hunger: s.hunger, sat: s.sat, exh: s.exh, /* 饥饿三值非坐标键投影(hunger-system 并入) */
  furnaces: [...s.furnaces.entries()], campfires: [...s.campfires.entries()],
  den: s.den, denMobs: s.denMobs, denPos: s.denPos, armor: s.armor,
  livestock: s.livestock, oreRegen: s.oreRegen, pumpkinRegen: s.pumpkinRegen,
  golems: s.golems, dayTime: s.dayTime}); })()`;
const BUILD_PROJ = `(() => { const s = buildSlot.load(); return JSON.stringify({
  scene: s.scene, edits: Object.keys(s.edits).map((k) => [k, [...s.edits[k].entries()]])}); })()`;

test('F 探险隔离槽 160: 史前档两次 load 零变化, 存回 _v:3 带 layout(W4-01 切档后 160=开发档, ' +
    '预灌/存回走内存表; R1 浸泡语义保留)', () => {
  const mem = new Map();
  const b = mkBoot({search: '?wtSize=160', protocol: 'http:', localStorage: mem});
  b.load();
  /* 通道前提: 切档(W4-01)后 ?wtSize=160 是开发档 → WT_DEV_SYNC 隔离, 槽账走内存表
     (G 组同款预灌通道); 翻值前 160=产线档走 localStorage 假体, 内存表空 → 下方
     存回断言红(W4-01 计划内红; 本用例为 T-W3 后新增, 拆解预演时点不存在, 红方
     裁决改义记录见卡账) */
  assert.strictEqual(b.probe('WT_DEV_SYNC'), true, '切档后 160 是隔离域(翻值前 false, 现网红)');
  const pre = mkAdvFix();
  b.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(JSON.stringify(pre))}); 1`);
  const p1 = b.probe(ADV_PROJ);
  const p2 = b.probe(ADV_PROJ);
  assert.strictEqual(p2, p1, '两次 load 投影逐字节相同(幂等读)');
  const s1 = JSON.parse(p1);
  assert.strictEqual(s1.edits.home[0][0], key(12, 25, 34), 'edits 键零变化(Δ=0 原样)');
  assert.strictEqual(s1.pos.x, pre.pos.x, 'pos 零变化');
  assert.strictEqual(s1.map, 'snow', '非坐标键原样');
  /* 经真槽存回(encode → 注 _v → 写存储) */
  b.probe('(() => { advWorldSlot.save(advWorldSlot.load()); return 1; })()');
  const saved = JSON.parse(b.probe('WT_DEV_STORE[\'adventure_world_save\'] || \'\'') || '""');
  assert.ok(saved && saved._v, '存回落内存表(隔离域通道; 翻值前产线路径写 localStorage 假体, 现网红)');
  assert.strictEqual(saved._v, 3, '存回 _v:3(版本号只作格式代标)');
  assert.deepStrictEqual(saved.layout, {w: 160, d: 160}, '存回布局记录 {160,160}');
  assert.strictEqual(saved.edits.home[0][0], key(12, 25, 34), '存回坐标零变化(160 浸泡期)');
  assert.strictEqual(saved.pos.x, pre.pos.x, '存回 pos 零变化');
});

test('G 探险真槽 480: 史前档八坐标键逐一平移(防 decode 漏改 sv.), 非坐标键零变化', () => {
  const b = mkBoot({search: '?wtSize=480', protocol: 'http:'});
  b.load();
  const pre = mkAdvFix();
  /* 预灌走开发档内存表: SyncDB.set(key, 文本)(蓝 §6.3; 480 = WT_DEV_SYNC 隔离) */
  b.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(JSON.stringify(pre))}); 1`);
  const s = JSON.parse(b.probe(ADV_PROJ));
  /* 八坐标键各一断言(蓝 §6.2 G 组: 纯核心绿不代表接线绿, 漏改一处 sv. 即红) */
  assert.strictEqual(s.edits.home[0][0], shKey(12, 25, 34), 'G1 edits 键平移');
  assert.strictEqual(s.pos.x, pre.pos.x + O480.x, 'G2 pos.x 平移');
  assert.strictEqual(s.furnaces[0][0], shKey(63, 25, 79), 'G3 furnaces 键平移');
  assert.strictEqual(s.campfires[0][0], 's|' + shKey(40, 26, 50), 'G4 campfires 键平移');
  assert.strictEqual(s.denPos.x, pre.denPos.x + O480.x, 'G5 denPos.x 平移');
  assert.strictEqual(s.denMobs[0].x, pre.denMobs[0].x + O480.x, 'G6 denMobs.x 平移');
  assert.strictEqual(s.denMobs[0].hx, pre.denMobs[0].hx + O480.x, 'G6b denMobs 家锚 hx 平移');
  assert.strictEqual(s.golems.home[0].x, pre.golems.home[0].x + O480.x, 'G7 golems.x 平移');
  assert.strictEqual(s.oreRegen[advOreKey('home', 7 + O480.x, 12, 33 + O480.z)], '2026-11-01',
      'G8 oreRegen 键平移');
  /* 非坐标键逐字节不变 */
  for (const k of loadMigrationCore().ADV_KEYS.keep) {
    assert.deepStrictEqual(s[k], JSON.parse(JSON.stringify(pre[k])), 'G 非坐标键 ' + k + ' 零变化');
  }
  /* 存回再读不再平移 + 记录改写(R2 幂等) */
  b.probe('(() => { advWorldSlot.save(advWorldSlot.load()); return 1; })()');
  const saved = JSON.parse(b.probe(`SyncDB.get('adventure_world_save')`));
  assert.strictEqual(saved._v, 3, '存回 _v:3');
  assert.deepStrictEqual(saved.layout, {w: 480, d: 480}, '存回布局记录 {480,480}');
  b.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(JSON.stringify(saved))}); 1`);
  const s2 = JSON.parse(b.probe(ADV_PROJ));
  assert.strictEqual(s2.edits.home[0][0], shKey(12, 25, 34), '存回再读不再平移(只平移一次)');
  /* 存回档 _v 改回 2 再读, 仍不平移(陷阱 4: 对账只认 layout 不读版本号) */
  const tampered = Object.assign({}, saved, {_v: 2});
  b.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(JSON.stringify(tampered))}); 1`);
  const s3 = JSON.parse(b.probe(ADV_PROJ));
  assert.strictEqual(s3.edits.home[0][0], shKey(12, 25, 34), '旧版本号读新档不误迁移');
});

test('H 建造真槽 480: 史前与真实夹具两桶键平移, 存回 _v:2 带 layout, 再读不动', () => {
  const w = mkSizedWorld({size: 480});
  /* 史前夹具(160 内容坐标帧分桶) */
  const pre = {scene: 'basement', edits: {
    basement: [[key(10, 20, 30), 5], [key(40, 20, 60), {id: 9, lv: 2}]],
    house: [[key(1, 20, 1), 3]]}};
  w.run(`SyncDB.set('build_world_save', ${JSON.stringify(JSON.stringify(pre))}); 1`);
  const out = JSON.parse(w.run(BUILD_PROJ));
  const basement = Object.fromEntries(out.edits);
  assert.strictEqual(basement.basement[0][0], shKey(10, 20, 30), 'basement 桶键平移');
  assert.deepStrictEqual(basement.basement[1][1], {id: 9, lv: 2}, '值({id,lv})不动');
  assert.strictEqual(basement.house[0][0], shKey(1, 20, 1), 'house 桶同 Δ');
  assert.strictEqual(out.scene, 'basement', 'scene 原样');
  /* 真实夹具(仓内 progress-device-a/b 的 build_world_save——镜像 dump 原文本,
     预灌原样走真路径; 无 _v = 版本 0 = 史前) */
  for (const dev of ['a', 'b']) {
    const raw = JSON.parse(fs.readFileSync(
        path.join(ROOT, 'test', 'fixtures', 'progress-device-' + dev + '.json'), 'utf8')).build_world_save;
    const fix = typeof raw === 'string' ? JSON.parse(raw) : raw;
    w.run(`SyncDB.set('build_world_save', ${JSON.stringify(raw)}); 1`);
    const o2 = Object.fromEntries(JSON.parse(w.run(BUILD_PROJ)).edits);
    for (const bucket of Object.keys(fix.edits)) {
      assert.strictEqual(o2[bucket].length, fix.edits[bucket].length,
          'device-' + dev + ' ' + bucket + ' 桶条数守恒');
      if (fix.edits[bucket].length) {
        const e0 = fix.edits[bucket][0];
        assert.strictEqual(o2[bucket][0][0], shKey(+e0[0].split(',')[0], +e0[0].split(',')[1],
            +e0[0].split(',')[2]), 'device-' + dev + ' ' + bucket + ' 首键平移');
      }
    }
  }
  /* 存回段(重灌合成夹具自洽对照): _v:2 + layout; 再读不动 */
  w.run(`SyncDB.set('build_world_save', ${JSON.stringify(JSON.stringify(pre))}); 1`);
  w.run('(() => { buildSlot.save(buildSlot.load()); return 1; })()');
  const saved = JSON.parse(w.run(`SyncDB.get('build_world_save')`));
  assert.strictEqual(saved._v, 2, '建造存回 _v:2');
  assert.deepStrictEqual(saved.layout, {w: 480, d: 480}, '建造存回布局记录');
  assert.strictEqual(saved.edits.basement[0][0], shKey(10, 20, 30), '存回键已是平移形');
  w.run(`SyncDB.set('build_world_save', ${JSON.stringify(JSON.stringify(saved))}); 1`);
  const out2 = Object.fromEntries(JSON.parse(w.run(BUILD_PROJ)).edits);
  assert.strictEqual(out2.basement[0][0], shKey(10, 20, 30), '再读不再平移(幂等)');
});

test('I 探险迁移重放 480: 合成夹具经真 journal 重放落 cell, 旧带内改动随核平移, oob 空', () => {
  const w160 = mkSizedWorld({size: 160}); /* 只装载读 ADV_SPAWN 基准(不建场) */
  const w480 = mkSizedWorld({size: 480});
  const sp160 = w160.run('({x: ADV_SPAWN.x, z: ADV_SPAWN.z})');
  w480.build('home'); /* 480 建场只此一次(陷阱 6) */
  const sp480 = w480.run('({x: ADV_SPAWN.x, z: ADV_SPAWN.z})');
  /* 合成史前夹具: 小屋格/农田格/旷野放置/流体格 + 旧南带 z∈[128,159] 与旧东带
     x∈[132,159] 各一处 + 下界/副本/远征桶各一条(蓝 §6.2 I 组) */
  const pre = {_v: 2, edits: {
    home: [[key(60, 25, 80), 3], [key(30, 24, 40), 4], [key(90, 25, 90), 5],
      [key(100, 26, 100), {id: 9, lv: 3}], [key(140, 25, 150), 6], [key(150, 25, 60), 7]],
    nether: [[key(20, 25, 30), 8]],
    den: [[key(10, 25, 20), 9]],
    town: [[key(15, 25, 25), 10]]}};
  const m = JSON.parse(w480.run(
      `JSON.stringify(SaveMigration.adv(${JSON.stringify(pre)}, {w: WORLD_W, d: WORLD_D}))`));
  /* home 桶经真 mkWorldJournal 重放(零全局依赖: 槽桩+手动装桶) */
  w480.run(`(() => { const j = mkWorldJournal({load: () => null}, {});
    j.edits = new Map(${JSON.stringify(m.edits.home)});
    j.replay({block: setBlockRaw, fluid: setFluidLv}); })()`);
  assert.strictEqual(w480.cell(60 + O480.x, 25, 80 + O480.z), 3, '小屋格重放落位');
  assert.strictEqual(w480.cell(30 + O480.x, 24, 40 + O480.z), 4, '农田格重放落位');
  assert.strictEqual(w480.cell(90 + O480.x, 25, 90 + O480.z), 5, '旷野放置落位');
  assert.strictEqual(w480.cell(100 + O480.x, 26, 100 + O480.z), 9, '流体格双通道方块半边落位');
  /* 旧带内改动相对出生点位置跨布局守恒(验收 6 抽检) */
  assert.strictEqual((140 + O480.x) - sp480.x, 140 - sp160.x, '南带改动相对出生点 x 守恒');
  assert.strictEqual((150 + O480.z) - sp480.z, 150 - sp160.z, '南带改动相对出生点 z 守恒');
  assert.strictEqual((150 + O480.x) - sp480.x, 150 - sp160.x, '东带改动相对出生点 x 守恒');
  assert.strictEqual((60 + O480.z) - sp480.z, 60 - sp160.z, '腹地改动相对出生点 z 守恒');
  /* 下界/副本/远征桶各建场重放一条(每场景一次 build) */
  const dimCase = [['nether', 'nether', 20, 25, 30, 8], ['den', 'den', 10, 25, 20, 9],
    ['town', 'town', 15, 25, 25, 10]];
  for (const [scene, bucket, x, y, z, id] of dimCase) {
    w480.build(scene);
    w480.run(`(() => { const j = mkWorldJournal({load: () => null}, {});
      j.edits = new Map(${JSON.stringify(m.edits[bucket])});
      j.replay({block: setBlockRaw, fluid: setFluidLv}); })()`);
    assert.strictEqual(w480.cell(x + O480.x, y, z + O480.z), id, bucket + ' 桶重放落位');
  }
  assert.strictEqual(w480.oob().length, 0, '重放零越界写(平移后全部在 480² 界内)');
});

test('I 建造迁移重放 480: 两场景迁移桶经真 journal 重放落 cell(改动覆盖生成物)', () => {
  const w = mkSizedWorld({size: 480});
  const pre = {scene: 'basement', edits: {
    basement: [[key(63, 25, 84), 3], [key(60, 18, 35), 4]],
    house: [[key(62, 25, 69), 5]]}}; /* 锚格借 size-tiers W1c-07 两场景结构锚位 */
  const m = JSON.parse(w.run(
      `JSON.stringify(SaveMigration.build(${JSON.stringify(pre)}, {w: WORLD_W, d: WORLD_D}))`));
  const buckets = m.edits; /* build 产物已是分桶对象(纯核心 shiftEdits 形) */
  /* 每场景断言自己的锚格(锚位借 size-tiers W1c-07 两场景结构锚) */
  const cases = [
    ['basement', [[63, 25, 84, 3], [60, 18, 35, 4]]],
    ['house', [[62, 25, 69, 5]]],
  ];
  for (const [scene, cells] of cases) {
    w.build(scene);
    w.run(`(() => { const j = mkWorldJournal({load: () => null}, {});
      j.edits = new Map(${JSON.stringify(buckets[scene])});
      j.replay({block: setBlockRaw, fluid: setFluidLv}); })()`);
    for (const [x, y, z, id] of cells) {
      assert.strictEqual(w.cell(x + O480.x, y, z + O480.z), id,
          scene + ' 键 (' + x + ',' + y + ',' + z + ') 重放落位(改动覆盖生成物)');
    }
  }
  assert.strictEqual(w.oob().length, 0, '建造重放零越界写');
});

test('J 索引键前提: 牧场初始清单与南瓜点表跨档同长同序(守卫表序引用 W1c-06a 不复写)', () => {
  const w160 = mkSizedWorld({size: 160});
  const w480 = mkSizedWorld({size: 480});
  const k160 = w160.run('JSON.stringify(ADV_LIVESTOCK_HERDS.map((h) => h.kinds))');
  const k480 = w480.run('JSON.stringify(ADV_LIVESTOCK_HERDS.map((h) => h.kinds))');
  assert.strictEqual(k480, k160, '牧场初始清单按畜种同长同序(livestock 索引键前提)');
  const p160 = w160.run('advPumpkinSpots().length');
  const p480 = w480.run('advPumpkinSpots().length');
  assert.strictEqual(p480, p160, '南瓜点表跨档同长(pumpkinRegen 索引键前提)');
});

test('K 漂移哨兵: 真 encode 产物顶层键集 ⊆ 分类表 ∪ {layout}(验收 1 清单外键机械抓)', () => {
  const SM = loadMigrationCore();
  /* 探险(480 真槽存回文本) */
  const b = mkBoot({search: '?wtSize=480', protocol: 'http:'});
  b.load();
  b.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(JSON.stringify(mkAdvFix()))}); 1`);
  b.probe('(() => { advWorldSlot.save(advWorldSlot.load()); return 1; })()');
  const advKeys = Object.keys(JSON.parse(b.probe(`SyncDB.get('adventure_world_save')`)));
  const advAllowed = new Set([...SM.ADV_KEYS.shift, ...SM.ADV_KEYS.keep, 'layout', '_v']);
  for (const k of advKeys) {
    assert.ok(advAllowed.has(k), '探险档顶层键 ' + k + ' 在逐键分类表外(漂移即红)');
  }
  assert.ok(advKeys.indexOf('layout') >= 0, 'encode 产物必须带 layout 记录');
  /* 建造(480 真槽存回文本) */
  const w = mkSizedWorld({size: 480});
  w.run(`SyncDB.set('build_world_save', ${JSON.stringify(JSON.stringify(
      {scene: 'house', edits: {house: [[key(1, 2, 3), 5]]}}))}); 1`);
  w.run('(() => { buildSlot.save(buildSlot.load()); return 1; })()');
  const bKeys = Object.keys(JSON.parse(w.run(`SyncDB.get('build_world_save')`)));
  const bAllowed = new Set(['scene', 'edits', 'mobs', 'layout', '_v']);
  for (const k of bKeys) {
    assert.ok(bAllowed.has(k), '建造档顶层键 ' + k + ' 在键集外(漂移即红)');
  }
  assert.ok(bKeys.indexOf('layout') >= 0, '建造 encode 产物必须带 layout 记录');
});

/* ============ W3-04 失败不丢档 + 重放界检查 R5(蓝 §6.2 L/N 组, §4.6) ============ */

test('L 全链失败面 480: 损坏 JSON/非对象/越界键异常档 init 不抛, 原档逐字节保留', () => {
  /* 读档永不写存储(§4.6 第 2 条既有语义, 本卡钉成验收项): init 全链走完后
     存储里仍是种入文本的逐字节原样 */
  const seeds = [
    ['损坏 JSON', '{"_v":3, "edits":'],
    ['非对象档', '[1,2,3]'],
    ['越界键异常档', JSON.stringify({_v: 2, edits: {
      home: [['9999,25,9999', 6], [key(10, 25, 20), 5]]}})],
  ];
  for (const [name, text] of seeds) {
    const b = mkBoot({search: '?wtSize=480', protocol: 'http:'});
    b.load();
    b.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(text)}); 1`);
    assert.doesNotThrow(() => {
      b.probe('(() => { MODES.adventure.init(); return 1; })()');
    }, name + ': MODES.adventure.init() 不得抛');
    const after = b.probe(`SyncDB.get('adventure_world_save')`);
    assert.strictEqual(after, text, name + ': init 之后原档在存储里逐字节不变');
  }
});

test('N 真重放入口 480: 异常档经真槽真 journal 重放, oob 空+计数 1+界内照落+账本不丢', () => {
  const w = mkSizedWorld({size: 480});
  w.build('basement'); /* 建场一次(陷阱 6) */
  const seed = {_v: 1, edits: {basement: [
    ['9999,25,9999', 6], [key(10, 20, 30), 5]]}}; /* 史前帧纯内容坐标(蓝 L 组字面), decode 平移后越界 */
  w.run(`SyncDB.set('build_world_save', ${JSON.stringify(JSON.stringify(seed))}); 1`);
  /* 真槽 decode(对账平移)→ 真重放入口换装(buildLoadScene 同款)→ 真 replay */
  w.run(`(() => {
    const s = buildSlot.load();
    buildJournal.edits = s.edits.basement;
    globalThis.__r5 = buildJournal.replay({block: setBlockRaw, fluid: setFluidLv});
  })()`);
  assert.strictEqual(w.run('globalThis.__r5'), 1, '重放返回被拒计数 = 1(界外键)');
  assert.strictEqual(w.oob().length, 0, '界外键没到 setBlockRaw(越界哨兵零命中)');
  assert.strictEqual(w.cell(10 + O480.x, 20, 30 + O480.z), 5, '界内格照落(平移后位置)');
  const ledger = w.run('[...buildJournal.edits.entries()]');
  assert.deepStrictEqual(ledger,
      [[(9999 + O480.x) + ',25,' + (9999 + O480.z), 6], [shKey(10, 20, 30), 5]],
      '界外键留在账本里照常写回, 不丢(插入序=decode 产物序)');
});
