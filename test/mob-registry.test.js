'use strict';
/* 怪物注册表 (js/mob-registry.js) 单测 — node --test (零依赖)
   运行: node --test test/mob-registry.test.js
   沿革: 由 test/mob-taxonomy.test.js 随 mob-registry.js 落地(2026-10 候选 8 T1)
   git mv 改名收编 — 四表自 config.js 拆出后测试同名(-registry 契约, §1.9 偏差消名)。
   在共享 vm 词法环境里按浏览器顺序加载 mob-registry.js + mobs.js(镜像 boot.test 的
   加载方式与 mobs.test 的 THREE 桩), 对注册表数据做完整性/语义钉:
   · 完整性: 每个可部署怪 proto 合法 · family 键全注册 · 每怪必归种族(无兜底族)
   · 语义钉: 僵尸猪灵/僵尸疣猪兽主族=猪猪一家带僵尸血统(一身两族) · 草木族/守卫组归组
   · 分组查询: Mobs.families() 11 种族 · 45 怪各归一桶 · 顺序按 FAMILIES.order
   · 掉落表: MOB_DROPS 结构/逐格 + 战斗怪全覆盖反向守门(随迁自 test/blocks-fields.test.js 的怪物段)
   · 恒等锚: Mobs.types === 注册表 MOB_TYPES(壳经共享词法环境直读, 无影子拷贝) */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* ---- 最小 THREE 桩(加载期不触发, 保守提供 — 镜像 mobs.test) ---- */
function mk() {
  return {set() {
    return this;
  }, compose() {
    return this;
  }, multiplyMatrices() {
    return this;
  },
  setFromEuler() {
    return this;
  }, setFromAxisAngle() {
    return this;
  }, fromArray() {
    return this;
  },
  setRGB() {}, setScalar() {
    return this;
  }};
}
const sandbox = {
  console: {log() {}, warn() {}, error() {}},
  THREE: {
    Matrix4: function() {
      return mk();
    }, Quaternion: function() {
      return mk();
    },
    Euler: function() {
      return mk();
    },
    Vector3: function(x, y, z) {
      this.x = x || 0; this.y = y || 0; this.z = z || 0;
    },
    Color: function() {
      return mk();
    },
    MeshLambertMaterial: function() {}, DynamicDrawUsage: 1,
    InstancedMesh: function() {
      this.instanceMatrix = {setUsage() {}, needsUpdate: false};
      this.instanceColor = null; this.count = 0; this.frustumCulled = true;
      this.setMatrixAt = () => {}; this.setColorAt = () => {
        this.instanceColor = {needsUpdate: false};
      };
      this.dispose = () => {};
    },
  },
  scene: {add() {}, remove() {}},
  sfx() {}, performance: {now: () => 0},
  MobCore: require('../js/mob-core.js'),
  MobLookKit: require('../js/mob-look-kit.js'),
  groundTop: () => 11, getBlock: () => 0, isSolid: () => false,
};
sandbox.window = sandbox;
const ctx = vm.createContext(sandbox);
const ROOT = path.join(__dirname, '..');
/* 造型档案声明(票③起 mobs.js 硬依赖): 先于 mobs.js 装载(镜像 index.html 序) */
const lookDir = path.join(ROOT, 'js', 'mob-look');
for (const f of fs.readdirSync(lookDir).filter((x) => x.endsWith('.js')).sort()) {
  vm.runInContext(fs.readFileSync(path.join(lookDir, f), 'utf8'), ctx, {filename: 'js/mob-look/' + f});
}
for (const f of ['js/mob-registry.js', 'js/mobs.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
}
const MOB_TYPES = vm.runInContext('MOB_TYPES', ctx);
const FAMILIES = vm.runInContext('FAMILIES', ctx);
const PROTOS = vm.runInContext('PROTOS', ctx);
const MOB_DROPS = vm.runInContext('MOB_DROPS', ctx);
const Mobs = vm.runInContext('Mobs', ctx);
const famKeys = Object.keys(FAMILIES); /* 全部注册键(无兜底伪族) */

test('恒等锚: Mobs.types 与注册表 MOB_TYPES 是同一对象(壳直读注册表, 无影子拷贝)', () => {
  assert.strictEqual(Mobs.types, MOB_TYPES, 'mobs.js 的 types 出口应恒等 mob-registry.js 的表');
});

test('谱系完整性: 每个可部署怪 proto 合法 · family 键全注册 · 每怪必归种族(无兜底族)', () => {
  for (const k of Mobs.spawnable()) {
    const def = MOB_TYPES[k];
    assert.ok(PROTOS.includes(def.proto), k + ' 的 proto 应是合法模板, 实为 ' + def.proto);
    assert.ok(Array.isArray(def.family) && def.family.length > 0,
        k + ' 必须归种族(独行侠已撤, 单员族合法)');
    for (const f of def.family) {
      assert.ok(famKeys.includes(f), k + ' 引用了未注册族 ' + f);
    }
  }
});

test('谱系完整性: mix 伪类型不带谱系(它只是编队按钮, 不是怪)', () => {
  const m = MOB_TYPES.mix;
  assert.ok(!m.family || m.family.length === 0, 'mix 不应带 family');
  assert.ok(!m.proto, 'mix 不应带 proto');
});

test('谱系语义钉: 僵尸猪灵/僵尸疣猪兽主族=猪猪一家且带僵尸血统(一身两族 — 物种×物种)', () => {
  const zp = MOB_TYPES.zombified_piglin.family;
  assert.equal(zp[0], 'pig_line');
  assert.ok(zp.includes('zombie_line'), '僵尸猪灵应带僵尸血统副族');
  const zog = MOB_TYPES.zoglin.family;
  assert.equal(zog[0], 'pig_line', '僵尸疣猪兽主族=猪猪一家(疣猪归猪族)');
  assert.ok(zog.includes('zombie_line'), '僵尸疣猪兽应带僵尸血统副族');
});

test('谱系语义钉: 苦力怕/突变巨型苦力怕/嘎枝归草木族; 铁傀儡归守卫组(职责组)', () => {
  assert.deepEqual(MOB_TYPES.creeper.family, ['plant'], '苦力怕=草木族(植物身子)');
  assert.deepEqual(MOB_TYPES.mutant_creeper.family, ['plant'], '突变巨型苦力怕=草木族(苦力怕谱系小 boss)');
  assert.deepEqual(MOB_TYPES.creaking.family, ['plant'], '嘎枝=草木族(木头身子)');
  assert.deepEqual(MOB_TYPES.golem.family, ['guard'], '铁傀儡=守卫组(与监守者同守卫)');
});

/* ============ F4 农场一家(二期设计稿 §4.1/§4.2): 被动牧场动物入册口径 ============ */

test('F4 谱系入册: 农场四怪必归种族 farm_line + PROTOS 含 grazer + 数值表逐格', () => {
  /* 每怪必归种族: 全 MOB_TYPES 口径(含 passive——spawnable 收窄后它们不在可部署清单,
     谱系完整性仍要守住) */
  for (const k of Object.keys(MOB_TYPES)) {
    if (k === 'mix') continue;
    const def = MOB_TYPES[k];
    assert.ok(Array.isArray(def.family) && def.family.length > 0,
        k + ' 必须归种族(含被动动物, 每怪必归种族)');
    for (const f of def.family) assert.ok(famKeys.includes(f), k + ' 引用了未注册族 ' + f);
  }
  assert.ok(famKeys.includes('farm_line'), 'FAMILIES 应注册 farm_line');
  assert.deepEqual(MOB_TYPES.cow.family, ['farm_line']);
  assert.deepEqual(MOB_TYPES.pig.family, ['farm_line']);
  assert.deepEqual(MOB_TYPES.sheep.family, ['farm_line']);
  assert.deepEqual(MOB_TYPES.chicken.family, ['farm_line']);
  assert.ok(PROTOS.includes('grazer'), 'PROTOS 应含 grazer(无战斗原型占位)');
  for (const k of ['cow', 'pig', 'sheep', 'chicken']) {
    const d = MOB_TYPES[k];
    assert.strictEqual(d.proto, 'grazer', k + ' proto=grazer');
    assert.strictEqual(d.passive, true, k + ' passive 旗标');
    assert.strictEqual(d.dmg, 0, k + ' 不攻击(dmg 0)');
    assert.strictEqual(d.range, 0, k + ' range 0');
    assert.strictEqual(d.cd, 0, k + ' cd 0');
    assert.ok(!d.ranged && !d.fly && !d.boss && !d.boom, k + ' 无战斗旗标');
  }
  /* 数值表逐格(设计稿 §4.1: hp≈MC 生命×1.5 折算惯例) */
  assert.deepEqual(
      [MOB_TYPES.cow.hp, MOB_TYPES.cow.speed, MOB_TYPES.cow.h, MOB_TYPES.cow.hitR], [15, 1.4, 1.3, 0.7]);
  assert.deepEqual(
      [MOB_TYPES.pig.hp, MOB_TYPES.pig.speed, MOB_TYPES.pig.h, MOB_TYPES.pig.hitR], [15, 1.3, 0.9, 0.6]);
  assert.deepEqual(
      [MOB_TYPES.sheep.hp, MOB_TYPES.sheep.speed, MOB_TYPES.sheep.h, MOB_TYPES.sheep.hitR], [12, 1.2, 1.2, 0.65]);
  assert.deepEqual(
      [MOB_TYPES.chicken.hp, MOB_TYPES.chicken.speed, MOB_TYPES.chicken.h, MOB_TYPES.chicken.hitR],
      [6, 1.5, 0.7, 0.35]);
});

test('F4 spawnable 收窄: 可部署=可战斗部署 — 排除 passive 四键, 战斗怪清单不增不减', () => {
  const dep = Mobs.spawnable();
  for (const k of ['cow', 'pig', 'sheep', 'chicken']) {
    assert.ok(!dep.includes(k), '农场动物 ' + k + ' 不进可战斗部署清单');
  }
  /* 既有 37 战斗怪一只不少 + 苦力怕王(§7 副本关底) + 突变巨型苦力怕(§7 小 boss)
     + 蜘蛛骑士三家(2026-10-31) + 幻术师(2026-10-31) + D3 困困僵尸/荆棘仔(2026-12-01) → 45 */
  assert.strictEqual(dep.length, 45, '战斗部署清单 45 怪(37+苦力怕王+突变巨型苦力怕+蜘蛛骑士三家+幻术师+困困僵尸+荆棘仔)');
  for (const k of ['zombie', 'skeleton', 'creeper', 'mutant_creeper', 'creeper_king', 'spider', 'slime',
    'shulker', 'dragon']) {
    assert.ok(dep.includes(k), '战斗怪 ' + k + ' 仍在清单');
  }
  assert.ok(!dep.includes('mix'), 'mix 伪类型照旧排除');
});

test('F4 families 无农场桶: 被动动物不进展示分组(面板归组走 spawnable 同源)', () => {
  const groups = Mobs.families();
  assert.ok(!groups.find((g) => g.key === 'farm_line'), '农场一家无展示桶(不进竞技场/演习场面板)');
  const seen = groups.flatMap((g) => g.members);
  for (const k of ['cow', 'pig', 'sheep', 'chicken']) {
    assert.ok(!seen.includes(k), k + ' 不落任何展示桶');
  }
  assert.strictEqual(groups.length, 11, '展示分组仍是 11 个战斗种族');
});

test('families(): 11 种族各归一桶 · 45 怪全覆盖 · 无兜底桶 · 顺序按 FAMILIES.order', () => {
  const groups = Mobs.families();
  assert.equal(groups.length, 11, '展示分组 = 11 个种族, 实为 ' + groups.length);
  const seen = [];
  for (const g of groups) {
    assert.ok(g.members.length > 0, '空族应跳过: ' + g.key);
    assert.ok(FAMILIES[g.key], '分桶应已注册: ' + g.key);
    for (const k of g.members) seen.push(k);
  }
  assert.equal(seen.length, 45);
  assert.equal(new Set(seen).size, 45, '每怪只归一桶(主族归组)');
  assert.deepEqual([...new Set(seen)].sort(), [...Mobs.spawnable()].sort());
  assert.ok(!groups.find((g) => g.key === 'lone' || g.key === 'other'), '独行侠兜底桶已撤');
  const pig = groups.find((g) => g.key === 'pig_line');
  assert.deepEqual([...pig.members].sort(),
      ['hoglin', 'piglin', 'piglin_brute', 'zoglin', 'zombified_piglin'],
      '猪猪一家 = 人形猪+野兽猪共 5 只');
  const ghost = groups.find((g) => g.key === 'ghost');
  assert.deepEqual([...ghost.members].sort(),
      ['blaze', 'enderman', 'ghast', 'phantom', 'vex', 'wither'],
      '鬼一族 = 恶魂/幻翼/烈焰人/凋灵/末影人/恼鬼');
  const guard = groups.find((g) => g.key === 'guard');
  assert.deepEqual([...guard.members].sort(),
      ['elder_guardian', 'golem', 'guardian', 'warden'],
      '守卫组(职责组) = 铁傀儡/监守者/守卫者/远古守卫者');
  assert.deepEqual(groups.find((g) => g.key === 'plant').members.sort(),
      ['creaking', 'creeper', 'creeper_king', 'mutant_creeper', 'thornling'],
      '草木族 = 苦力怕+嘎枝+苦力怕王+突变巨型苦力怕(§7 小 boss 归主族)+荆棘仔(D3 新怪)');
  assert.deepEqual(groups.find((g) => g.key === 'dragon').members, ['dragon'], '龙族 = 末影龙(单员族)');
  assert.deepEqual(groups.find((g) => g.key === 'sea').members, ['shulker'], '海族 = 潜影贝(单员族)');
  const orders = groups.map((g) => FAMILIES[g.key].order);
  for (let i = 1; i < orders.length; i++) {
    assert.ok(orders[i] > orders[i-1], '分组顺序应按 FAMILIES.order 递增');
  }
});

/* ============ MOB_DROPS(设计稿 §3.3: 保底 1 + 50% 加成 1) — 随迁自 test/blocks-fields.test.js ============ */

test('MOB_DROPS 反向守门: 每只可战斗部署怪必有掉落条目(2026-11-01 按族补齐, 稀疏表退役)', () => {
  /* 与 arena-core 战力完整性反向守门同款: 正向键集⊆MOB_TYPES 防死键(下方),
     反向 spawnable⊆MOB_DROPS 防漏键——加怪五处同步之一, 漏了这里就红 */
  const missing = Mobs.spawnable().filter((k) => !MOB_DROPS[k]);
  assert.strictEqual(missing.length, 0,
      '战斗怪缺 MOB_DROPS 条目(见 mob-registry.js 头注「新怪入谱清单」): ' + missing.join(', '));
});

test('MOB_DROPS: 一期怪物齐全且键都是 MOB_TYPES 里的真实怪', () => {
  for (const m of ['zombie', 'skeleton', 'creeper', 'spider', 'slime']) {
    assert.ok(MOB_DROPS[m], 'MOB_DROPS 缺 ' + m);
    assert.ok(MOB_TYPES[m], 'MOB_DROPS.' + m + ' 必须对应 MOB_TYPES 里的怪');
  }
});

test('MOB_DROPS F4 农场四条: 生肉+副产物逐条与设计稿 §4.5 一致(儿童配平「保底1+50%+1」沿用)', () => {
  const expectRolls = {
    cow: [['raw_beef', 1, 1], ['leather', 1, 1]],
    pig: [['raw_porkchop', 1, 1]],
    chicken: [['raw_chicken', 1, 1], ['feather', 1, 1]],
    sheep: [['wool', 1, 1], ['raw_mutton', 1, 1]],
  };
  for (const [m, rolls] of Object.entries(expectRolls)) {
    const d = MOB_DROPS[m];
    assert.ok(d, 'MOB_DROPS 缺农场怪 ' + m);
    assert.deepEqual(d.rolls, rolls, m + ' rolls 照设计稿 §4.5 表'); /* 宽松比较: vm 跨 realm */
    assert.ok(MOB_TYPES[m] && MOB_TYPES[m].passive, m + ' 应是 MOB_TYPES 里的被动牧场动物');
  }
});

test('MOB_DROPS 结构: rolls=[itemId,保底,加成次数], rare=[itemId,概率]; 僵尸 5% 稀有铁锭', () => {
  const expectRolls = {zombie: [['rotten_flesh', 1, 1]], skeleton: [['bone', 1, 1]],
    creeper: [['gunpowder', 1, 1]], spider: [['string', 1, 1]], slime: [['slimeball', 1, 1]]};
  for (const [m, rolls] of Object.entries(expectRolls)) {
    const d = MOB_DROPS[m];
    assert.deepEqual(d.rolls, rolls, m + ' rolls 应为保底 1 + 50% 加成 1'); /* 宽松比较: vm 跨 realm */
    assert.ok(Array.isArray(d.rolls) && d.rolls.length > 0, m + ' rolls 非空');
  }
  for (const d of Object.values(MOB_DROPS)) {
    for (const e of d.rolls) {
      assert.strictEqual(typeof e[0], 'string');
      assert.ok(e[0].length > 0, '掉落物 id 应非空');
      assert.ok(Number.isInteger(e[1]) && e[1] >= 1, '保底至少 1(儿童配平: 不空手)');
      assert.ok(Number.isInteger(e[2]) && e[2] >= 0, '加成掷骰次数应为非负整数');
    }
    if (d.rare) {
      for (const e of d.rare) {
        assert.strictEqual(typeof e[0], 'string');
        assert.ok(e[0].length > 0, '稀有掉落物 id 应非空');
        assert.ok(typeof e[1] === 'number' && e[1] > 0 && e[1] <= 1, '稀有概率应在 0~1');
      }
    }
  }
  assert.deepEqual(MOB_DROPS.zombie.rare, [['iron_ingot', 0.05]],
      '僵尸稀有铁锭: MC 0.83% → 5%(设计稿 §3.3)');
  /* 苦力怕王战利品(§7 用户拍板): 10 火药整付 + 必得钻石剑 */
  const ck = MOB_DROPS.creeper_king;
  assert.ok(ck, 'MOB_DROPS 有苦力怕王');
  assert.deepEqual(ck.rolls, [['gunpowder', 10, 0]], '王掉 10 火药(无加成掷骰——整数口径)');
  assert.deepEqual(ck.rare, [['sword_diamond', 1]], '王必掉钻石剑(概率 1)');
  assert.ok(MOB_TYPES.creeper_king.boss && MOB_TYPES.creeper_king.boom,
      '王行带 boss+boom 旗标(bomber 原型, 引信自爆)');
  assert.ok(MOB_TYPES.creeper_king.hp > MOB_TYPES.creeper.hp * 3,
      '王血量 ≥3×常款(关底体格)');
  /* 引信时长(用户拍板 2026-10-30 二次调整: 加长反应窗): 常款 3s / 王 2s 更果断 */
  assert.strictEqual(MOB_TYPES.creeper.fuseS, 3, '苦力怕引信 3 秒(儿童反应窗)');
  assert.strictEqual(MOB_TYPES.creeper_king.fuseS, 2, '王引信 2 秒(比常款果断——王不犹豫)');
  assert.ok(MOB_TYPES.creeper_king.fuseS < MOB_TYPES.creeper.fuseS, '王引信短于常款');
  /* 突变巨型苦力怕(2026-10-30 第六批拍板): 小 boss 数值阶梯全部居中——
     血量/引信/自爆半径都在常款与王之间; boss 旗标=不进竞技场混合编队池 */
  const mc = MOB_TYPES.mutant_creeper;
  const ckT = MOB_TYPES.creeper_king;
  assert.ok(mc.boss && mc.boom, '突变小 boss 行带 boss+boom 旗标(bomber 原型)');
  assert.ok(mc.hp > MOB_TYPES.creeper.hp && mc.hp < ckT.hp,
      '小 boss 血量介于常款(28)与王(120)之间: ' + mc.hp);
  assert.ok(MOB_TYPES.creeper.fuseS > mc.fuseS && mc.fuseS > ckT.fuseS,
      '引信阶梯: 常款 3s > 突变 2.5s > 王 2s(越强越果断)');
  assert.strictEqual(mc.boomR, 2.9, '小 boss 自爆半径显式值(介于常款缺省 2.6 与王 3.4)');
  assert.strictEqual(ckT.boomR, 3.4, '王自爆半径 3.4 不变(关底体格)');
  /* 突变巨型苦力怕战利品(2026-10-30 第六批): 掉落阶梯居中——保底 4 火药+50%×2 掷
     (4~6, 高于常款 1~2, 低于王 10); 25% 稀有铁锭是小 boss 甜头, 王的必得钻石剑仍唯一 */
  const mcd = MOB_DROPS.mutant_creeper;
  assert.ok(mcd, 'MOB_DROPS 有突变巨型苦力怕');
  assert.deepEqual(mcd.rolls, [['gunpowder', 4, 2]], '小 boss 保底 4 火药+50%×2 掷(4~6)');
  assert.ok(mcd.rolls[0][1] > MOB_DROPS.creeper.rolls[0][1] && mcd.rolls[0][1] < ck.rolls[0][1],
      '火药保底阶梯: 常款(1) < 突变小 boss(4) < 王(10)');
  assert.deepEqual(mcd.rare, [['iron_ingot', 0.25]], '小 boss 稀有铁锭 25%');
});

test('MOB_DROPS 代位转正逐格钉(2026-11-01 拍板, 正典取证 docs/mc-mob-drops-research.md)', () => {
  /* 正典纯净拍板: 凋灵必得下界之星(boss 整数口径同苦力怕王, 骨×4/钻石奖杯退役);
     末影人珍珠换铁+钻(5% 钻石退役) */
  assert.deepEqual(MOB_DROPS.wither.rolls, [['nether_star', 1, 0]], '凋灵必得下界之星 1');
  assert.strictEqual(MOB_DROPS.wither.rare, undefined, '凋灵稀有钻石退役(正典纯净)');
  assert.deepEqual(MOB_DROPS.enderman.rolls, [['ender_pearl', 1, 1]], '末影人掉珍珠(保底1+加成1)');
  assert.strictEqual(MOB_DROPS.enderman.rare, undefined, '末影人 5% 钻石退役(正典纯净)');
  /* 0-1·50% 型照拍板③: 保底 1 + 50% 加成 1(正典可能空手 → 儿童必得) */
  assert.deepEqual(MOB_DROPS.blaze.rolls, [['blaze_rod', 1, 1]], '烈焰棒转正');
  assert.deepEqual(MOB_DROPS.phantom.rolls, [['phantom_membrane', 1, 1]], '幻翼膜转正');
  assert.deepEqual(MOB_DROPS.magma_cube.rolls, [['magma_cream', 1, 1]], '岩浆膏转正');
  assert.deepEqual(MOB_DROPS.shulker.rolls, [['shulker_shell', 1, 1]], '潜影壳转正');
  /* 海晶双件: 守卫者碎片 1~2; 远古小 boss 阶梯 2~3(沿用既有 2:1 阶梯口径) */
  assert.deepEqual(MOB_DROPS.guardian.rolls,
      [['prismarine_shard', 1, 1], ['prismarine_crystals', 1, 1]], '守卫者海晶双件');
  assert.deepEqual(MOB_DROPS.elder_guardian.rolls,
      [['prismarine_shard', 2, 1], ['prismarine_crystals', 1, 1]], '远古守卫者小 boss 阶梯');
  /* 附加件拍板: 恶魂之泪/蜘蛛眼在正典主掉落之外加掉(保底1+加成1); 稀有槽照正典稀有语义
     (铜锭 11% 直录; 僵尸猪灵金锭 2.5%→5% 同僵尸铁先例, 金粒转正为常规保底) */
  assert.deepEqual(MOB_DROPS.ghast.rolls, [['gunpowder', 1, 1], ['ghast_tear', 1, 1]],
      '恶魂火药+泪双掉(泪转正加掉)');
  assert.deepEqual(MOB_DROPS.cave_spider.rolls, [['string', 1, 1], ['spider_eye', 1, 1]],
      '洞穴蜘蛛线+蜘蛛眼双掉(眼转正加掉)');
  assert.deepEqual(MOB_DROPS.drowned.rare, [['copper_ingot', 0.11]], '溺尸稀有铜锭 11% 直录');
  assert.deepEqual(MOB_DROPS.zombified_piglin.rolls,
      [['rotten_flesh', 1, 1], ['gold_nugget', 1, 1]], '僵尸猪灵腐肉+金粒双掉(金粒转正)');
  assert.deepEqual(MOB_DROPS.zombified_piglin.rare, [['gold_ingot', 0.05]],
      '僵尸猪灵稀有金锭 2.5%→5% 不变');
});

/* ============ D3 新怪入谱(2026-12-01, docs/design/world-forest-redesign-rework-spec-mobs.md §6) ============ */

test('D3 新怪入谱: 困困僵尸/荆棘仔 数值行逐格照 §6.1/§6.2 · 零新族 · 族内最低档 · 单击 < 半血 15', () => {
  const sz = MOB_TYPES.sleepy_zombie; const th = MOB_TYPES.thornling;
  assert.ok(sz && th, '两只 D3 新怪在册 MOB_TYPES(入谱第 ① 处)');
  assert.strictEqual(sz.name, '困困僵尸'); assert.strictEqual(th.name, '荆棘仔');
  assert.deepEqual([sz.hp, sz.dmg, sz.speed, sz.range, sz.cd, sz.h, sz.hitR],
      [20, 3, 1.7, 2.1, 1.4, 1.6, 0.5], '困困僵尸数值行照 §6.1');
  assert.deepEqual([th.hp, th.dmg, th.speed, th.range, th.cd, th.h, th.hitR],
      [20, 4, 2.2, 2.0, 1.3, 1.2, 0.45], '荆棘仔数值行照 §6.2');
  assert.strictEqual(sz.proto, 'charger'); assert.deepEqual(sz.family, ['zombie_line']);
  assert.strictEqual(th.proto, 'charger'); assert.deepEqual(th.family, ['plant']);
  for (const d of [sz, th]) {
    assert.ok(!d.ranged && !d.boom && !d.fly && !d.boss, '近战零旗标(零 AI 扩展)');
    assert.ok(d.dmg < 15, '单击 < 半血 15(儿童适性)');
  }
  /* 族内最低档: 困困僵尸 ≤ 僵尸一家每口(hp/dmg/speed), 速度 < 步行 4.317 的 40%(走开就甩掉);
     荆棘仔比嘎枝慢而弱 */
  const zl = Object.keys(MOB_TYPES).filter((k) => MOB_TYPES[k].family && MOB_TYPES[k].family[0] === 'zombie_line');
  assert.strictEqual(zl.length, 4, '僵尸一家 = 三口成年体 + 困困僵尸');
  for (const k of zl) {
    assert.ok(sz.hp <= MOB_TYPES[k].hp && sz.dmg <= MOB_TYPES[k].dmg && sz.speed <= MOB_TYPES[k].speed,
        '困困僵尸 ≤ 族内 ' + k + '(hp/dmg/speed)');
  }
  assert.ok(sz.speed < 4.317 * 0.4, '困困僵尸速度 < 步行 4.317 的 40%');
  assert.ok(th.speed < MOB_TYPES.creaking.speed && th.hp < MOB_TYPES.creaking.hp && th.dmg < MOB_TYPES.creaking.dmg,
      '荆棘仔比嘎枝慢而弱');
  /* 族已存在: 不补 FAMILIES 行(仍 12 族), 分桶各归主族 */
  assert.strictEqual(famKeys.length, 12, 'FAMILIES 仍 12 族(D3 零新族)');
  const groups = Mobs.families();
  assert.deepEqual([...groups.find((g) => g.key === 'zombie_line').members].sort(),
      ['drowned', 'husk', 'sleepy_zombie', 'zombie'], '困困僵尸归僵尸一家桶');
  assert.ok(groups.find((g) => g.key === 'plant').members.includes('thornling'), '荆棘仔归草木族桶');
  /* 掉落照族口径(入谱第 ② 处, §6.1/§6.2 逐字) */
  assert.deepEqual(MOB_DROPS.sleepy_zombie.rolls, [['rotten_flesh', 1, 1]], '困困僵尸腐肉保底 1+加成 1');
  assert.deepEqual(MOB_DROPS.sleepy_zombie.rare, [['iron_ingot', 0.05]], '困困僵尸稀有铁锭 5%(僵尸口径)');
  assert.deepEqual(MOB_DROPS.thornling.rolls, [['stick', 1, 2]], '荆棘仔木棍保底 1+加成 2 次(嘎枝口径)');
  assert.strictEqual(MOB_DROPS.thornling.rare, undefined, '荆棘仔无稀有槽');
});
