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
for (const f of ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/cascade-core.js', 'js/adventure-spawn-core.js', 'js/adventure-core.js']) {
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
    furnaces: [
      [key(63, 25, 79), {input: {id: 3, n: 1}, fuel: null, out: null, heat: 40, prog: 0}],
      ['d|' + key(5, 25, 6), {input: null, fuel: {id: 4, n: 2}, out: null, heat: 0, prog: 10}],
    ],
    campfires: [['s|' + key(40, 26, 50), {left: 30}], ['w|' + key(8, 25, 90), {left: 7}]],
    den: {day: '2026-11-26', wave: 2, chestDone: true, deadGuards: [0, 3, 4]},
    denMobs: [
      {t: 'guard', x: 90.5, y: 26, z: 70.25, hp: 40, mhp: 40, gi: 2, wv: 1, spd: 2, dmg: 5,
        hx: 88.5, hz: 68.5},
      {t: 'guard', x: 1.5, y: 26, z: 2.5, hp: 40, mhp: 40, gi: 0, hx: null, hz: null},
    ],
    denPos: {x: 10.5, y: 26, z: 12.25, yaw: 0},
    armor: {helmet: null, chestplate: null, leggings: null, boots: null, glider: null},
    livestock: {home: {dead: [1, 4], bred: [{k: 'cow', b: 3}], sheared: {2: 100}}},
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

test('A ADV_KEYS 分类面: shift 8 坐标键 + keep 7 非坐标键(蓝本 §2.1 逐键盘点)', () => {
  const SM = loadMigrationCore();
  /* 集合断言(排序后深等于)——钉分类成员, 不钉书写顺序 */
  assert.deepStrictEqual([...SM.ADV_KEYS.shift].sort(),
      ['campfires', 'denMobs', 'denPos', 'edits', 'furnaces', 'golems', 'oreRegen', 'pos'],
      '八个坐标键(蓝本 §2.1: edits/pos/furnaces/campfires/denPos/denMobs/golems/oreRegen)');
  assert.deepStrictEqual([...SM.ADV_KEYS.keep].sort(),
      ['armor', 'dayTime', 'den', 'hp', 'livestock', 'map', 'pumpkinRegen'],
      '七个非坐标键(map/hp/den/armor/dayTime + 索引型 livestock/pumpkinRegen)');
});

/* ============ B 逐键平移(目标布局走参数) ============ */

test('B 探险全 15 键夹具 → 480²: 八坐标键落位、值与前缀不动', () => {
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
  assert.strictEqual(m0.t, 'guard', 'denMobs.t 不动');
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

test('B 七非坐标键: 同引用带过(JSON 逐字节相等, 含 _v 未知键)', () => {
  const SM = loadMigrationCore();
  const input = mkAdvFix();
  const out = SM.adv(input, CUR480);
  for (const k of SM.ADV_KEYS.keep) {
    assert.strictEqual(out[k], input[k], k + ' 必须同引用带过(七非坐标键)');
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
