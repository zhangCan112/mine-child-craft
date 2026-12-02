'use strict';
/* 首险规则 3 三级判据 J1~J7 + 迁位存档处置 (森林改造 D3 §3 / §9) — node --test (零依赖)
    运行: node --test test/adventure-first-risk.test.js
    票: 改造 D3 §3「第一次尝到危险分三级, 每一级都退得回」——brief 明令 J1~J7 做成测试不许只写注释;
    §9 存档兼容: 旧址 edits 遗弃(ADV_EDIT_SCRAP 两行) + 载入埋住回落(advSpawnBuried)。
    · 两态口径(与 adventure-nest-core / k-core 的 K-09 暂缓测试同款): K-09 迁位暂缓开关
      ADV_NEST_RELOC480_K09_ON=false 时 K-09 仍在旧址(d=27 落 R0), J1~J4 / J6 的 K-09 半边不可能成立——
      本文件对「现网态」钉暂缓读数、对「翻门态」(源码覆盖把开关翻 true 建第二个 480² 世界)钉全套判据,
      D2 改线翻门后现网态断言自动接管, 两态都有牙。
    · J7 是截图判据(D3 §12.2 机位归 design-lead 复拍), 此处只钉块级代理: 出生点 r≤48 地表带(y≥ADV_GROUND)
      零巢心 / 零黑曜石 / 零发光岩(无黑丘无红光; 地下的 K-09 地窖巢心与 U-09 封井件首帧不可见不计), 黑巢
      守卫锚离出生点 ≥150(「西边有个大家伙」在远处)。
    装具: sized-world 建 480² 两次(现网态 + 翻门态) + 160² 一次(开发档零效应); 难度核心 / 巢位核心经宿主
    require, 锚点(ADV_HUT_C)挂全局供调用期解析。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const Diff = require('../js/adventure-difficulty-core.js');
const Nest = require('../js/adventure-nest-core.js');

const ROOT = path.join(__dirname, '..');
const WALK = 4.317; /* 步行速度(config PLAYER.speed 同值; 字面引用——首险规则的比较基准, D3 §3 表) */

/* ---------- 装具: 现网态 / 翻门态 两个 480² 世界(惰性建) ---------- */
const WORLD = {};
function world(key) {
  if (WORLD[key]) return WORLD[key];
  let opts = {size: 480};
  if (key === 'on') {/* 源码覆盖翻门: 精确锚 adventure-core 的开关声明行(k-core 翻门测试同款) */
    const f = 'js/adventure-core.js';
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const anchor = 'const ADV_NEST_RELOC480_K09_ON = false;';
    assert.ok(src.includes(anchor), '翻门锚行在场(声明被改名即本装具失效, 须同步)');
    opts = {size: 480, sources: {[f]: src.replace(anchor, 'const ADV_NEST_RELOC480_K09_ON = true;')}};
  }
  const w = mkSizedWorld(opts);
  w.build('home');
  w.k09On = w.run('ADV_NEST_RELOC480_K09_ON');
  w.hut = w.run('ADV_HUT_C');
  w.spawn = w.run('ADV_SPAWN');
  w.ground = w.run('ADV_GROUND');
  /* 地面巢位行(非 custom)读数: 世界坐标 + 距小屋 / 距出生点 + 环带 id */
  w.nests = w.run(`(() => { const C = ADV_HUT_C; const S = ADV_SPAWN;
    return ADV_NESTS.map((n, i) => ({i, x: n.x, z: n.z, custom: !!n.custom, den: !!n.den, kinds: n.kinds,
      dHut: Math.hypot(n.x - C.x, n.z - C.z), dSpawn: Math.hypot(n.x - S.x, n.z - S.z),
      ring: advForestRing(n.x, n.z).id})); })()`);
  w.guard = w.run('[ADV_DEN_GUARD_ANCHOR.x, ADV_DEN_GUARD_ANCHOR.z]');
  w.door = w.run('[ADV_DEN_NEST_DOOR.x, ADV_DEN_NEST_DOOR.z]');
  globalThis.ADV_HUT_C = w.hut; /* 难度核心 advTierAt / advHomeSafeAt 调用期解析锚 */
  WORLD[key] = w;
  return w;
}
const groundNests = (w) => w.nests.filter((n) => !n.custom);
const k09 = (w) => w.nests[0];

/* ---------- 圈内方块扫描(世界坐标圆, y ∈ [y1, y2]): 指定 id 集计数 ---------- */
function scanDisc(w, cx, cz, r, ids, y1, y2) {
  return w.run(`(() => { const ids = ${JSON.stringify(ids)}; let n = 0;
    for (let x = ${Math.floor(cx - r)}; x <= ${Math.ceil(cx + r)}; x++) {
      for (let z = ${Math.floor(cz - r)}; z <= ${Math.ceil(cz + r)}; z++) {
        if (Math.hypot(x - ${cx}, z - ${cz}) > ${r}) continue;
        for (let y = ${y1}; y <= ${y2}; y++) if (ids.includes(worldCells[(y * WORLD_D + z) * WORLD_W + x])) n++;
      } } return n; })()`);
}

/* ============ J1 零巢圈: 全部地面巢位锚 d > 40; R1 内恰 1 处且 d ≥ 75 ============ */

test('J1 零巢圈: 现网态(K-09 暂缓)其余三巢全出 R0 且 R1 零巢 · 翻门态全部 d > 40 且 R1 恰 1 处 d ≥ 75', () => {
  for (const key of ['off', 'on']) {
    const w = world(key);
    const g = groundNests(w);
    assert.strictEqual(g.length, 4, key + ': 地面巢位行(非 custom)恰 4 = K-09 / K-10 / K-11 / 黑巢');
    const den = g.find((n) => n.den);
    assert.deepStrictEqual([den.x, den.z], [66, 262], key + ': 黑巢丘心 (66,262) 西野南麓(D3 §1.2)');
    assert.ok(den.dHut > 150 && den.ring === 'R3a', key + ': 黑巢 d=' + den.dHut.toFixed(1) + ' 落 R3a 边地圈(不再是家园圈里的口袋)');
    /* K-10 / K-11 精英巢在 R2 野林圈 */
    for (const i of [1, 2]) {
      assert.ok(g.find((n) => n.i === i).dHut > 85 && g.find((n) => n.i === i).dHut <= 150,
          key + ': ADV_NESTS[' + i + '] d=' + g.find((n) => n.i === i).dHut.toFixed(1) + ' 在 R2');
    }
    const r1 = g.filter((n) => n.dHut > 40 && n.dHut <= 85);
    if (w.k09On) {
      assert.ok(g.every((n) => n.dHut > 40), key + ': 全部地面巢位锚 d > 40(J1 主判据): ' +
          g.map((n) => n.i + ':' + n.dHut.toFixed(1)).join(' '));
      assert.strictEqual(r1.length, 1, key + ': R1 田园圈内恰 1 处');
      assert.ok(r1[0].dHut >= 75, key + ': R1 内那一处(K-09)d=' + r1[0].dHut.toFixed(1) + ' ≥ 75(外沿)');
      assert.deepStrictEqual([r1[0].x, r1[0].z], [261, 172], 'K-09 新址 (261,172) d=79.8');
    } else {/* 暂缓态: 显式钉住已知缺口, 翻门后本分支不再进入 */
      const k = k09(w);
      assert.deepStrictEqual([k.x, k.z, k.ring], [204, 220, 'R0'], '现网态: K-09 仍在旧址 (204,220) 落 R0(迁位暂缓, 施工线已打回)');
      assert.strictEqual(k.dHut.toFixed(1), '27.0', '现网态 K-09 d=27.0(旧址)');
      assert.strictEqual(r1.length, 0, '现网态: R1 内零巢(K-09 在 R0, 不在 R1)');
      assert.ok(g.filter((n) => n.i !== 0).every((n) => n.dHut > 40), '现网态: 其余三巢 d > 40');
    }
  }
});

/* ============ J2 家园圈内无巢心: 以 ADV_HUT_C 为心 r≤40 扫 B_SPAWNER(70) 与黑曜石 ============ */

test('J2 家园圈无巢心: 翻门态 r≤40 零巢心零黑曜石 · 现网态零黑曜石 + 恰 1 巢心(K-09 旧址地窖, 暂缓)', () => {
  const sp = world('off').run('B_SPAWNER');
  const ob = world('off').run('B_OBSIDIAN');
  for (const key of ['off', 'on']) {
    const w = world(key);
    const n = scanDisc(w, w.hut.x, w.hut.z, 40, [ob], 0, w.H - 1);
    assert.strictEqual(n, 0, key + ': 家园圈 r≤40 零黑曜石(黑巢丘体已迁出; 全 y)');
    const s = scanDisc(w, w.hut.x, w.hut.z, 40, [sp], 0, w.H - 1);
    assert.strictEqual(s, w.k09On ? 0 : 1, key + ': 家园圈 r≤40 巢心块数(全 y; 现网态 = K-09 旧址地窖巢心 (209,19,220))');
  }
});

/* ============ J3 第一只日间敌对怪离出生点 ≥ 75 / J4 出场近场零巢守 ============ */

test('J3/J4: 翻门态最近日间锚(黑巢守卫锚 / 地面巢位锚)离出生点 ≥ 75 且 > 近场 48+16 · 现网态钉暂缓读数', () => {
  for (const key of ['off', 'on']) {
    const w = world(key);
    const gd = Math.hypot(w.guard[0] - w.spawn.x, w.guard[1] - w.spawn.z);
    assert.ok(gd >= 150, key + ': 黑巢守卫锚离出生点 ' + gd.toFixed(1) + ' ≥ 150');
    const nearest = Math.min(...groundNests(w).map((n) => n.dSpawn));
    if (w.k09On) {
      assert.ok(nearest >= 75, key + ': 最近巢位锚(K-09 新址)离出生点 ' + nearest.toFixed(1) + ' ≥ 75(J3)');
      assert.ok(nearest > Nest.ADV_NEST_NEAR_R + Nest.ADV_NEST_HYST,
          key + ': 最近巢位锚离出生点 > 48+16=64 → 出生点 64 格内无巢守首刷/常驻(J4)');
      assert.ok(gd >= 75, '黑巢守卫锚(第一只日间敌对怪之一)离出生点 ≥ 75(J3)');
    } else {
      assert.strictEqual(nearest.toFixed(1), '24.1', '现网态: 最近巢位锚 = K-09 旧址离出生点 24.1(迁位暂缓, J3/J4 的 K-09 半边未达)');
      assert.ok(gd >= 75, '黑巢守卫锚(第一只日间敌对怪之一)离出生点 ≥ 75(J3 黑巢半边已成立)');
    }
  }
});

/* ============ J5 夜课仍在: D0 行逐值 + 家环不索敌 + 家圆判据 ============ */

test('J5 夜课仍在: ADV_TIERS D0 封顶 12 / 伤害 4 / 池 僵尸2·蜘蛛1·苦力怕1; HOME 行零怪零索敌; advHomeSafeAt 家圆 ≤24', () => {
  const d0 = Diff.ADV_TIERS.find((t) => t.id === 'D0');
  assert.deepStrictEqual([d0.nightCap, d0.dmgCap, d0.aggroR, d0.leashR], [12, 4, 12, 16],
      'D0 行: 夜池封顶 12 · 伤害 4 · 索敌 12 · 收队 16(现状钉)');
  assert.deepStrictEqual(d0.pool, [['zombie', 2], ['spider', 1], ['creeper', 1]], 'D0 夜池 = 僵尸 / 蜘蛛 / 苦力怕(孩子的第一只怪)');
  assert.deepStrictEqual([d0.dLo, d0.dHi], [24, 40], 'D0 = R0 家园圈外带 24 < d ≤ 40(夜课的场)');
  const home = Diff.ADV_TIERS.find((t) => t.id === 'HOME');
  assert.deepStrictEqual([home.nightCap, home.dmgCap, home.aggroR, home.leashR], [0, 0, 0, 0], 'HOME 行: 家环 ≤24 无怪不索敌');
  const w = world('off');
  assert.strictEqual(Diff.advHomeSafeAt(w.hut.x, w.hut.z), true, '小屋中心在家圆内');
  assert.strictEqual(Diff.advHomeSafeAt(w.hut.x + 24, w.hut.z), true, 'd=24 恰在家圆(闭圆)');
  assert.strictEqual(Diff.advHomeSafeAt(w.hut.x + 24.5, w.hut.z), false, 'd=24.5 出家圆(进 D0)');
  assert.strictEqual(Diff.advHomeSafeAt(w.spawn.x, w.spawn.z), true, '出生点(小屋门口)在家圆内——被追两步就进灯环');
});

/* ============ J6 第一个有名字的巢退得回: K-09 守卫最慢 + 索敌 13 / 收队 18 + 院外冷篝火 ============ */

test('J6 K-09 退得回: kinds = 困困僵尸 ×2 · 僵尸 ×1 两档同换; 首项 speed 1.7 < 步行 4.317; 索敌/收队随环带; 院外冷篝火在', () => {
  for (const key of ['off', 'on']) {
    const w = world(key);
    const k = k09(w);
    assert.deepStrictEqual(k.kinds, ['sleepy_zombie', 'sleepy_zombie', 'zombie'], key + ': K-09 守卫池(Q-1 两档同换)');
    const sz = w.run('({hp: MOB_TYPES.sleepy_zombie.hp, dmg: MOB_TYPES.sleepy_zombie.dmg, ' +
        'speed: MOB_TYPES.sleepy_zombie.speed})');
    assert.deepStrictEqual([sz.hp, sz.dmg, sz.speed], [20, 3, 1.7], '困困僵尸数值行(D3 §6.1)');
    assert.ok(sz.speed < WALK, '首项 speed ' + sz.speed + ' < 步行 ' + WALK + '(走开就甩掉)');
    assert.ok(sz.dmg < 15, '单击 3 < 半血 15(无甲十击才倒)');
    /* 巢守取档随巢位所在环带(D3 §3 ②: R1 → 索敌 13 / 收队 18); 现网态 K-09 在 R0 → D0 行 */
    const tier = Diff.advTierAt(k.x, k.z);
    assert.deepStrictEqual([tier.aggroR, tier.leashR], w.k09On ? [13, 18] : [12, 16],
        key + ': K-09 巢守档 ' + tier.id + ' 索敌 / 收队' + (w.k09On ? '(R1 外沿, D1 行)' : '(现网态旧址 R0, D0 行)'));
    /* 院外冷篝火(熄灭态 82)在巢位锚 + (3, 0) 地表上一层: 随旧址 / 新址跟走(advBuildK09 相对坐标) */
    const cf = w.run('getBlock(' + (k.x + 3) + ', ' + (w.ground + 1) + ', ' + k.z + ')');
    assert.strictEqual(cf, 82, key + ': 院外冷篝火在 (' + (k.x + 3) + ',' + (w.ground + 1) + ',' + k.z + ')');
  }
  /* 160 开发档同样换池(Q-1) */
  const dev = mkSizedWorld({size: 160});
  assert.deepStrictEqual(dev.run('ADV_NESTS[0].kinds'), ['sleepy_zombie', 'sleepy_zombie', 'zombie'],
      '160 档 K-09 kinds 同换');
});

/* ============ J7 块级代理: 出生点近场无丘无红光 + 大家伙在远处 ============ */

test('J7 块级代理: 出生点 r≤48 地表带(y≥ADV_GROUND)零巢心 / 零黑曜石 / 零发光岩(无丘无红光); 黑巢守卫锚离出生点 ≥150(截图半边归 §12.2)', () => {
  const w = world('off');
  const ids = [w.run('B_SPAWNER'), w.run('B_OBSIDIAN'), w.run('B_GLOWSTONE')];
  /* 只看地表带: 地下的 K-09 地窖巢心(y19)与 U-09 封井件(y4~6)首帧不可见, 不属「丘 / 红光」;
     旧 K-09 草丘(暂缓期仍在出生点 24 格内)是草皮件, 块级扫不出, 归截图判据 */
  assert.strictEqual(scanDisc(w, w.spawn.x, w.spawn.z, 48, ids, w.ground, w.H - 1), 0, '出生点 r≤48 地表带无巢心 / 黑曜石 / 发光岩');
  const gd = Math.hypot(w.guard[0] - w.spawn.x, w.guard[1] - w.spawn.z);
  assert.ok(gd >= 150, '黑巢守卫锚离出生点 ' + gd.toFixed(1) + ' ≥ 150: 「西边有个大家伙」在远处');
});

/* ============ §9.2 旧址 edits 遗弃(ADV_EDIT_SCRAP) ============ */

test('D3 §9.2 旧址 edits 遗弃: 两行矩形字面 · 现网态只生效黑巢行(K-09 暂缓) · 非空气孤儿块删 / 空气与地下保留 · 160 零效应', () => {
  const w = world('off');
  const rows = w.run('ADV_EDIT_SCRAP');
  assert.deepStrictEqual(rows, [
    {nest: 3, x1: 181, x2: 191, z1: 227, z2: 237, y1: 25, y2: 39},
    {nest: 0, x1: 201, x2: 207, z1: 217, z2: 223, y1: 25, y2: 26},
  ], 'D3 §9.2 表第 1 行两体积(世界 480 闭矩形 × 巢位行)');
  const active = w.run('advEditScrapRows().length');
  assert.strictEqual(active, w.k09On ? 2 : 1, '生效行数随 K-09 开关(现网态 1 = 黑巢行)');
  /* 桶账本探针: 旧黑巢丘体上的火把(孤儿)删 · 丘内空气 edits 留 · 地下洞道的火把留(平息态留在旧地窖) ·
     旧 K-09 丘体上的块按开关 · 体积外的块留 · 流体格按 id 判 */
  const res = w.run(`(() => {
    const b = new Map([
      ['186,30,232', 48],            /* 旧黑巢丘体上的火把 → 孤儿, 删 */
      ['186,26,232', 0],             /* 挖过丘(空气) → 无害, 留 */
      ['185,20,242', 48],            /* 旧洞道地下火把 → 嵌实心, 留 */
      ['190,39,236', 64],            /* 矩形上界角含界 → 删 */
      ['181,25,227', {id: 24, lv: 0}], /* 流体格(水)按 id 判 → 删(下界角含界) */
      ['192,30,232', 48],            /* 体积外一格 → 留 */
      ['180,30,232', 48],            /* 体积外一格(西) → 留 */
      ['204,25,220', 72],            /* 旧 K-09 丘体上的箱 → 随开关 */
      ['204,19,220', 48],            /* 旧 K-09 地窖地下 → 留 */
    ]);
    const n = advEditScrapIn(b, advEditScrapRows());
    return {n, keys: [...b.keys()].sort()};
  })()`);
  assert.strictEqual(res.n, w.k09On ? 4 : 3, '丢弃条数');
  const mustDrop = ['181,25,227', '186,30,232', '190,39,236'];
  const mustKeep = ['180,30,232', '185,20,242', '186,26,232', '192,30,232', '204,19,220'];
  for (const k of mustDrop) assert.ok(!res.keys.includes(k), '孤儿块 ' + k + ' 已删');
  for (const k of mustKeep) assert.ok(res.keys.includes(k), '保留块 ' + k + ' 不动');
  assert.strictEqual(res.keys.includes('204,25,220'), !w.k09On, '旧 K-09 丘体上的块: 现网态留(丘还在) / 翻门态删');
  /* 开发档零效应: 160 档 advEditScrapRows 恒空, 桶原样 */
  const dev = mkSizedWorld({size: 160});
  assert.strictEqual(dev.run('advEditScrapRows()').length, 0, '160 档零遗弃行(条目按 480 世界坐标设计)');
  const devBucket = dev.run(`(() => { const b = new Map([['186,30,232', 48]]);
    return advEditScrapIn(b, advEditScrapRows()) + b.size; })()`);
  assert.strictEqual(devBucket, 1, '160 档桶原样(丢 0 条, 余 1)');
});

/* ============ §9.3 载入埋住回落(advSpawnBuried) ============ */

test('D3 §9.3 载入埋住判据: 脚格/头格实心 → true; 空气 / 可穿行件(草丛) → false; 旧址洞道坐标现网态确为实心', () => {
  const w = world('off');
  const buried = (x, y, z) => w.run('advSpawnBuried({x: ' + x + ', y: ' + y + ', z: ' + z + '}, getBlock, BLOCKS)');
  /* 小屋门口出生点: 站得住 */
  assert.strictEqual(buried(w.spawn.x, w.spawn.y, w.spawn.z), false, 'ADV_SPAWN 不算埋');
  /* 旧黑巢洞道 / 巢厅坐标(D3 §1.7 旧址体积, 480 世界): 迁后回实心 → 埋 */
  assert.strictEqual(buried(185.5, 22, 240), true, '旧址洞道 (185.5,22,240) 脚格实心 → 埋');
  assert.strictEqual(buried(186.5, 8, 251), true, '旧址巢厅 (186.5,8,251) 脚格实心 → 埋');
  /* 脚格实心即埋(头格不问) */
  assert.strictEqual(buried(185.5, 21, 240), true, '旧址洞道 (185,21,240) 脚格实心 → 埋');
  /* 可穿行件不算埋: 找一格草丛(40)在草皮上, 玩家可站入 */
  const tuft = w.run(`(() => { const T = B_GRASS_TUFT; const S = ADV_SPAWN;
    for (let x = Math.floor(S.x - 20); x <= Math.ceil(S.x + 20); x++) {
      for (let z = Math.floor(S.z - 20); z <= Math.ceil(S.z + 20); z++) {
        const t = ADV_GROUND + advHeightAt(x, z);
        if (getBlock(x, t + 1, z) === T && getBlock(x, t + 2, z) === 0) return [x, t + 1, z];
      } } return null; })()`);
  assert.ok(tuft, '出生点附近找到一格草丛(探针)');
  assert.strictEqual(buried(tuft[0] + 0.5, tuft[1], tuft[2] + 0.5), false, '站在草丛格里不算埋(BLOCKS[40].solid=false)');
  /* 纯函数自证(vm 内注入 read / blocks): 脚格实心 · 头格实心(脚格空气) · 可穿行件不算 · 全空气不埋 */
  const pure = w.run(`(() => {
    const read = (x, y, z) => (y === 10 ? 1 : (y === 11 ? 0 : 1));
    const S = {1: {solid: true}};
    return [
      advSpawnBuried({x: 3.2, y: 10, z: 4.7}, read, S),            /* 脚格实心 → 1 */
      advSpawnBuried({x: 3, y: 9, z: 4}, read, S),                 /* 脚格空气头格实心 → 1 */
      advSpawnBuried({x: 3, y: 10, z: 4}, (a, y2) => (y2 === 10 ? 40 : 0), {40: {solid: false}}), /* 可穿行件 → 0 */
      advSpawnBuried({x: 3, y: 10, z: 4}, () => 0, {}),            /* 全空气 → 0 */
    ].map((v) => (v ? 1 : 0));
  })()`);
  assert.deepStrictEqual(pure, [1, 1, 0, 0], 'advSpawnBuried 四种读数(小数坐标向下取整)');
});
