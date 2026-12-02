'use strict';
/* 首险规则 3 三级判据 J1~J7 + 迁位存档处置 (森林改造 D3 §3 / §9 · D3-impl-2 J1 修订) — node --test (零依赖)
    运行: node --test test/adventure-first-risk.test.js
    票: 改造 D3 §3「第一次尝到危险分三级, 每一级都退得回」——brief 明令 J1~J7 做成测试不许只写注释;
    §9 存档兼容: 旧址 edits 遗弃(ADV_EDIT_SCRAP 两行) + 载入埋住回落(advSpawnBuried)。
    · J1 修订口径(design-lead 裁定 D3-impl-2: K-09 终址 = 方案 C 丘心 (304,206) d=90.1 落 R2 野林圈, 稿面
      (261,172) R1 外沿被 T15 内环W环8 路床正压): 「d ≤ 95 内恰 1 处有名字的巢(K-09, 困困僵尸档); d ≤ 40
      零巢零副本不变; R2 内其余巢(K-10 / K-11)均为精英档」。
    · J6 口径随裁定: 巢守档 = 玩家所在环带档(R-G10, 不做逐巢覆写)——K-09 落 R2 取 D2 行: 索敌 14 / 收队 20 /
      存量 4 / 再刷 90 秒 / 封顶 11(稿面 §3 ② 的 13 / 18 / 3 / 60 秒 / 10 是 R1 口径, 回执订正)。「退得回」的本体
      = 守卫最慢(困困僵尸 1.7 < 步行 4.317), 不随档位变。
    · J7 是截图判据(D3 §12.2 机位归 design-lead 复拍), 此处只钉块级代理: 出生点 r≤48 地表带(y≥ADV_GROUND)
      零巢心 / 零黑曜石 / 零发光岩(无黑丘无红光; 地下的 K-09 地窖巢心与 U-09 封井件首帧不可见不计), 黑巢
      守卫锚离出生点 ≥150(「西边有个大家伙」在远处)。
    装具: sized-world 建 480² 一次 + 160² 一次(开发档零效应); 难度核心 / 巢位核心经宿主
    require, 锚点(ADV_HUT_C)挂全局供调用期解析。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const Diff = require('../js/adventure-difficulty-core.js');
const Nest = require('../js/adventure-nest-core.js');

const WALK = 4.317; /* 步行速度(config PLAYER.speed 同值; 字面引用——首险规则的比较基准, D3 §3 表) */
const K09 = {x: 304, z: 206}; /* D3-impl-2 裁定方案 C 丘心(世界 480) */

/* ---------- 装具: 480² / 160² 两个世界(惰性建) ---------- */
const WORLD = {};
function world(size) {
  const key = String(size);
  if (WORLD[key]) return WORLD[key];
  const w = mkSizedWorld({size});
  w.build('home');
  w.size = size;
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
  if (size === 480) globalThis.ADV_HUT_C = w.hut; /* 难度核心 advTierAt / advHomeSafeAt 调用期解析锚(只挂 480:
     160 世界不抢锚, 其档位读数在 J6 显式换锚再复原) */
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

/* ============ J1 零巢圈(修订口径): d ≤ 40 零巢零副本 · d ≤ 95 恰 1 处有名字的巢(K-09 困困档) · R2 其余巢精英档 ============ */

test('J1 零巢圈(修订): 全部地面巢位锚 d > 40 · d ≤ 95 恰 1 处 = K-09 (304,206) 困困僵尸档 · K-10 / K-11 精英档 d > 95', () => {
  const w = world(480);
  const g = groundNests(w);
  assert.strictEqual(g.length, 4, '地面巢位行(非 custom)恰 4 = K-09 / K-10 / K-11 / 黑巢');
  const den = g.find((n) => n.den);
  assert.deepStrictEqual([den.x, den.z], [66, 262], '黑巢丘心 (66,262) 西野南麓(D3 §1.2)');
  assert.ok(den.dHut > 150 && den.ring === 'R3a', '黑巢 d=' + den.dHut.toFixed(1) + ' 落 R3a 边地圈(不再是家园圈里的口袋)');
  assert.ok(g.every((n) => n.dHut > 40), '全部地面巢位锚 d > 40(J1 主判据, 零巢零副本圈不变): ' +
      g.map((n) => n.i + ':' + n.dHut.toFixed(1)).join(' '));
  /* d ≤ 95 内恰 1 处有名字的巢 */
  const named = g.filter((n) => n.dHut <= 95);
  assert.strictEqual(named.length, 1, 'd ≤ 95 内恰 1 处巢: ' + named.map((n) => n.i + ':' + n.dHut.toFixed(1)).join(' '));
  const k = k09(w);
  assert.deepStrictEqual([k.x, k.z], [K09.x, K09.z], 'K-09 终址 = 方案 C 丘心 (304,206)(D3-impl-2 裁定)');
  assert.strictEqual(k.dHut.toFixed(1), '90.1', 'K-09 d=90.1');
  assert.strictEqual(k.ring, 'R2', 'K-09 落 R2 野林圈(稿面 R1 外沿口径作废)');
  assert.deepStrictEqual(k.kinds, ['sleepy_zombie', 'sleepy_zombie', 'zombie'], 'K-09 = 困困僵尸档(有名字的巢)');
  /* R2 内其余巢(K-10 / K-11)均为精英档: d > 95, 守卫池不含困困僵尸 */
  for (const i of [1, 2]) {
    const n = g.find((q) => q.i === i);
    assert.ok(n.dHut > 95 && n.dHut <= 150 && n.ring === 'R2',
        'ADV_NESTS[' + i + '] d=' + n.dHut.toFixed(1) + ' 在 R2 且 d > 95(与 K-09 不同档)');
    assert.ok(!n.kinds.includes('sleepy_zombie'), 'ADV_NESTS[' + i + '] 精英档守卫池 ' + n.kinds.join('/') + ' 不含困困僵尸');
  }
  /* 开发档零效应: 160² K-09 仍在内容旧址 (44,60), 增量零 */
  const dev = world(160);
  assert.deepStrictEqual([k09(dev).x, k09(dev).z], [44, 60], '160 档 K-09 旧址 (44,60)(480-only 迁位)');
  assert.deepStrictEqual(dev.run('advNestReloc(0)'), [0, 0], '160 档 K-09 增量恒 [0,0]');
});

/* ============ J2 家园圈内无巢心: 以 ADV_HUT_C 为心 r≤40 扫 B_SPAWNER(70) 与黑曜石 ============ */

test('J2 家园圈无巢心: r≤40 零巢心零黑曜石(全 y; 旧址 K-09 地窖巢心随迁撤走)', () => {
  const w = world(480);
  const sp = w.run('B_SPAWNER');
  const ob = w.run('B_OBSIDIAN');
  const n = scanDisc(w, w.hut.x, w.hut.z, 40, [ob], 0, w.H - 1);
  assert.strictEqual(n, 0, '家园圈 r≤40 零黑曜石(黑巢丘体已迁出; 全 y)');
  const s = scanDisc(w, w.hut.x, w.hut.z, 40, [sp], 0, w.H - 1);
  assert.strictEqual(s, 0, '家园圈 r≤40 零巢心块(全 y; 旧址 (209,19,220) 地窖巢心已撤)');
});

/* ============ J3 第一只日间敌对怪离出生点 ≥ 75 / J4 出场近场零巢守 ============ */

test('J3/J4: 最近日间锚(黑巢守卫锚 / 地面巢位锚)离出生点 ≥ 75 且 > 近场 48+16', () => {
  const w = world(480);
  const gd = Math.hypot(w.guard[0] - w.spawn.x, w.guard[1] - w.spawn.z);
  assert.ok(gd >= 150, '黑巢守卫锚离出生点 ' + gd.toFixed(1) + ' ≥ 150');
  const nearest = Math.min(...groundNests(w).map((n) => n.dSpawn));
  assert.ok(nearest >= 75, '最近巢位锚(K-09 新址)离出生点 ' + nearest.toFixed(1) + ' ≥ 75(J3)');
  assert.ok(nearest > Nest.ADV_NEST_NEAR_R + Nest.ADV_NEST_HYST,
      '最近巢位锚离出生点 > 48+16=64 → 出生点 64 格内无巢守首刷/常驻(J4)');
  assert.strictEqual(k09(w).dSpawn.toFixed(1), '88.0', 'K-09 丘心离出生点 88.0');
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
  const w = world(480);
  assert.strictEqual(Diff.advHomeSafeAt(w.hut.x, w.hut.z), true, '小屋中心在家圆内');
  assert.strictEqual(Diff.advHomeSafeAt(w.hut.x + 24, w.hut.z), true, 'd=24 恰在家圆(闭圆)');
  assert.strictEqual(Diff.advHomeSafeAt(w.hut.x + 24.5, w.hut.z), false, 'd=24.5 出家圆(进 D0)');
  assert.strictEqual(Diff.advHomeSafeAt(w.spawn.x, w.spawn.z), true, '出生点(小屋门口)在家圆内——被追两步就进灯环');
});

/* ============ J6 第一个有名字的巢退得回: K-09 守卫最慢 + 巢守档随环带 + 院外冷篝火 ============ */

test('J6 K-09 退得回: kinds = 困困僵尸 ×2 · 僵尸 ×1 两档同换; 首项 speed 1.7 < 步行 4.317; 巢守档随环带取 D2 行; 院外冷篝火在', () => {
  for (const size of [480, 160]) {
    const w = world(size);
    const k = k09(w);
    assert.deepStrictEqual(k.kinds, ['sleepy_zombie', 'sleepy_zombie', 'zombie'], size + ': K-09 守卫池(Q-1 两档同换)');
    const sz = w.run('({hp: MOB_TYPES.sleepy_zombie.hp, dmg: MOB_TYPES.sleepy_zombie.dmg, ' +
        'speed: MOB_TYPES.sleepy_zombie.speed})');
    assert.deepStrictEqual([sz.hp, sz.dmg, sz.speed], [20, 3, 1.7], '困困僵尸数值行(D3 §6.1)');
    assert.ok(sz.speed < WALK, '首项 speed ' + sz.speed + ' < 步行 ' + WALK + '(走开就甩掉)');
    assert.ok(sz.dmg < 15, '单击 3 < 半血 15(无甲十击才倒)');
    /* 巢守取档随巢位所在环带(R-G10): 480 档 K-09 (304,206) 落 R2 → D2 行 14 / 20; 160 档旧址 (44,60) 落 R0 → D0 行 */
    if (size === 160) globalThis.ADV_HUT_C = w.hut; /* 160 档旧址档位读数: 显式换锚(读完复原) */
    const tier = Diff.advTierAt(k.x, k.z);
    if (size === 160) globalThis.ADV_HUT_C = world(480).hut;
    assert.deepStrictEqual([tier.aggroR, tier.leashR], size === 480 ? [14, 20] : [12, 16],
        size + ': K-09 巢守档 ' + tier.id + ' 索敌 / 收队' +
        (size === 480 ? '(R2, D2 行; 稿面 13/18 是 R1 口径)' : '(旧址 R0, D0 行)'));
    if (size === 480) {
      assert.deepStrictEqual([tier.id, tier.nestMin, tier.nestMax, tier.respawnT, tier.dmgCap], ['D2', 4, 4, 90, 11],
          '480 档 K-09 巢守档 D2 行全读数(存量 4 / 再刷 90 秒 / 封顶 11; 回执订正用)');
    }
    /* 院外冷篝火(熄灭态 82)在地表上一层: 480 院布局丘心 + (2,3)(西南朝向, 随地表); 160 旧址原布局丘心 + (3,0) */
    const off = size === 480 ? [2, 3] : [3, 0];
    const cf = w.run('(() => { const x = ' + (k.x + off[0]) + '; const z = ' + (k.z + off[1]) + ';' +
        ' return getBlock(x, ADV_GROUND + advHeightAt(x, z) + 1, z); })()');
    assert.strictEqual(cf, 82, size + ': 院外冷篝火在丘心 + (' + off.join(',') + ')');
  }
});

/* ============ J7 块级代理: 出生点近场无丘无红光 + 大家伙在远处 ============ */

test('J7 块级代理: 出生点 r≤48 地表带(y≥ADV_GROUND)零巢心 / 零黑曜石 / 零发光岩(无丘无红光); 黑巢守卫锚离出生点 ≥150(截图半边归 §12.2)', () => {
  const w = world(480);
  const ids = [w.run('B_SPAWNER'), w.run('B_OBSIDIAN'), w.run('B_GLOWSTONE')];
  /* 只看地表带: 地下的 K-09 地窖巢心(y19)与 U-09 封井件(y4~6)首帧不可见, 不属「丘 / 红光」 */
  assert.strictEqual(scanDisc(w, w.spawn.x, w.spawn.z, 48, ids, w.ground, w.H - 1), 0, '出生点 r≤48 地表带无巢心 / 黑曜石 / 发光岩');
  const gd = Math.hypot(w.guard[0] - w.spawn.x, w.guard[1] - w.spawn.z);
  assert.ok(gd >= 150, '黑巢守卫锚离出生点 ' + gd.toFixed(1) + ' ≥ 150: 「西边有个大家伙」在远处');
});

/* ============ §9.2 旧址 edits 遗弃(ADV_EDIT_SCRAP) ============ */

test('D3 §9.2 旧址 edits 遗弃: 两行矩形字面 · 生产档两行皆生效 · 非空气孤儿块删 / 空气与地下保留 · 160 零效应', () => {
  const w = world(480);
  const rows = w.run('ADV_EDIT_SCRAP');
  assert.deepStrictEqual(rows, [
    {nest: 3, x1: 181, x2: 191, z1: 227, z2: 237, y1: 25, y2: 39},
    {nest: 0, x1: 201, x2: 207, z1: 217, z2: 223, y1: 25, y2: 26},
  ], 'D3 §9.2 表第 1 行两体积(世界 480 闭矩形 × 巢位行)');
  assert.strictEqual(w.run('advEditScrapRows().length'), 2, '生产档两行皆生效(K-09 / 黑巢增量皆非零)');
  /* 桶账本探针: 旧黑巢丘体上的火把(孤儿)删 · 丘内空气 edits 留 · 地下洞道的火把留(平息态留在旧地窖) ·
     旧 K-09 丘体上的块删 · 体积外的块留 · 流体格按 id 判 */
  const res = w.run(`(() => {
    const b = new Map([
      ['186,30,232', 48],            /* 旧黑巢丘体上的火把 → 孤儿, 删 */
      ['186,26,232', 0],             /* 挖过丘(空气) → 无害, 留 */
      ['185,20,242', 48],            /* 旧洞道地下火把 → 嵌实心, 留 */
      ['190,39,236', 64],            /* 矩形上界角含界 → 删 */
      ['181,25,227', {id: 24, lv: 0}], /* 流体格(水)按 id 判 → 删(下界角含界) */
      ['192,30,232', 48],            /* 体积外一格 → 留 */
      ['180,30,232', 48],            /* 体积外一格(西) → 留 */
      ['204,25,220', 72],            /* 旧 K-09 丘体上的箱 → 孤儿, 删 */
      ['204,19,220', 48],            /* 旧 K-09 地窖地下 → 留 */
    ]);
    const n = advEditScrapIn(b, advEditScrapRows());
    return {n, keys: [...b.keys()].sort()};
  })()`);
  assert.strictEqual(res.n, 4, '丢弃条数');
  const mustDrop = ['181,25,227', '186,30,232', '190,39,236', '204,25,220'];
  const mustKeep = ['180,30,232', '185,20,242', '186,26,232', '192,30,232', '204,19,220'];
  for (const k of mustDrop) assert.ok(!res.keys.includes(k), '孤儿块 ' + k + ' 已删');
  for (const k of mustKeep) assert.ok(res.keys.includes(k), '保留块 ' + k + ' 不动');
  /* 开发档零效应: 160 档 advEditScrapRows 恒空, 桶原样 */
  const dev = world(160);
  assert.strictEqual(dev.run('advEditScrapRows().length'), 0, '160 档零遗弃行(条目按 480 世界坐标设计)');
  const devBucket = dev.run(`(() => { const b = new Map([['186,30,232', 48]]);
    return advEditScrapIn(b, advEditScrapRows()) + b.size; })()`);
  assert.strictEqual(devBucket, 1, '160 档桶原样(丢 0 条, 余 1)');
});

/* ============ §9.3 载入埋住回落(advSpawnBuried) ============ */

test('D3 §9.3 载入埋住判据: 脚格/头格实心 → true; 空气 / 可穿行件(草丛) → false; 旧址洞道坐标确为实心', () => {
  const w = world(480);
  const buried = (x, y, z) => w.run('advSpawnBuried({x: ' + x + ', y: ' + y + ', z: ' + z + '}, getBlock, BLOCKS)');
  /* 小屋门口出生点: 站得住 */
  assert.strictEqual(buried(w.spawn.x, w.spawn.y, w.spawn.z), false, 'ADV_SPAWN 不算埋');
  /* 旧黑巢洞道 / 巢厅坐标(D3 §1.7 旧址体积, 480 世界): 迁后回实心 → 埋 */
  assert.strictEqual(buried(185.5, 22, 240), true, '旧址洞道 (185.5,22,240) 脚格实心 → 埋');
  assert.strictEqual(buried(186.5, 8, 251), true, '旧址巢厅 (186.5,8,251) 脚格实心 → 埋');
  /* 旧 K-09 地窖入口厅(D.1 入口厅 (43~48,19~21,53~55) 的世界像, 旧址坐标): 迁后回实心 → 埋 */
  assert.strictEqual(buried(205.5, 19, 214), true, '旧 K-09 入口厅 (205.5,19,214) 脚格实心 → 埋');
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
