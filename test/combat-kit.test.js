'use strict';
/* 玩家战斗 kit(js/combat-kit.js, CombatKit)单测 — node --test(零依赖)
   运行: node --test test/combat-kit.test.js
   覆盖: 六件套契约 — mkFighter(字段面+政策注入) · mkHurtAlarm(五要素
   +3s 话术节流) · mkMelee(准星锥门槛/冷却自持/swingOnMiss 口径/磨损与
   击杀回调) · mkArrows(发射→leadAim→stepShot 步进→命中政策回调,
   无 THREE 时无 mesh 纯数据跑) · killBurst(碎块+计数 toast+尾回调) ·
   resetFighter(复活五字段不变量); mkHpBar 断言随 C6-T3 迁件后入册。
   行为面由 test/adventure-mode 既有断言兜底(interface 即
   测试面, C6-T3 切换后零改动即安全网); 判定/步进在 combat-core(另有单测)。
   加载器: vm context 执行 combat-core.js + combat-kit.js, 战斗观感以
   记录桩注入(math-paradigms.test.js 同款分层口径) */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCombatKit() {
  const log = {sfx: [], spoken: [], flashes: 0, swings: 0, kicks: 0, debris: 0,
    debrisTypes: [], toasts: [], hits: []};
  let mobs = [];
  let mobHitRes = {freshDead: false};
  const sandbox = {
    console: {warn() {}, log() {}, error() {}},
    Math, JSON, Object, Array, Set, Number, Date, String,
    PLAYER: {height: 1.8, speed: 5.2, heldItem: null},
    pos: {x: 0, y: 10, z: 0, set() {}},
    vel: {x: 0, y: 0, z: 0, set() {}},
    yaw: 0, /* 面朝 -z(fx=0, fz=-1) — 准星锥判定的口径锚 */
    Mobs: {
      list: () => mobs,
      hit: (t, dmg, dx, dz, kpow) => {
        log.hits.push({t, dmg, kpow});
        return mobHitRes;
      },
      debrisColor: (t) => {
        log.debrisTypes.push(t);
        return [1, 0, 0];
      },
    },
    Avatar: {
      flash() {
        log.flashes++;
      },
      swing() {
        log.swings++;
      },
      setItem() {},
    },
    Fx: {
      kick() {
        log.kicks++;
      },
      debrisBurst() {
        log.debris++;
      },
    },
    SpeechKit: {speak: (s) => log.spoken.push(s), cancel() {}},
    sfx: (n) => log.sfx.push(n),
    showToast: (s) => log.toasts.push(s),
    getBlock: () => 0,
    CameraRig: {aim: () => ({origin: {x: 0, y: 2, z: 0}, dir: {x: 0, y: 0, z: -1}})},
    camera: {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const f of ['combat-core.js', 'combat-kit.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('globalThis.__ck = CombatKit;', ctx);
  return {ck: sandbox.__ck, log,
    setMobs: (list) => {
      mobs = list;
    },
    setMobHitRes: (r) => {
      mobHitRes = r;
    }};
}

const mobAt = (x, z, o) => Object.assign({type: 'zombie', dead: false, gone: false,
  pos: {x, y: 10, z}, cfg: {h: 1.8, hitR: 0.55}}, o || {});
/* 玩家弹专用: 出生高度跟准星(y≈2) */
const mobAtEye = (x, z) => mobAt(x, z, {pos: {x, y: 2, z}});

/* ============ mkFighter ============ */

test('mkFighter: MobCore 字段面齐全, 政策数值注入', () => {
  const d = loadCombatKit();
  const e = d.ck.mkFighter({hp: 30, maxHp: 30, dmg: 16, range: 3.0});
  assert.strictEqual(e.hp, 30);
  assert.strictEqual(e.cfg.dmg, 16, 'cfg.dmg 政策注入(下界剑 16)');
  assert.strictEqual(e.cfg.range, 3.0);
  assert.strictEqual(e.cfg.hitR, 0.55, '盒判定半径与两模式现行同款');
  assert.strictEqual(e.cfg.speed, 5.2, 'PLAYER.speed 基座');
  assert.deepStrictEqual([...e.tintBase], [1, 1, 1]);
  assert.strictEqual(e.dead, false);
  const def = d.ck.mkFighter();
  assert.strictEqual(def.cfg.dmg, 3, '缺省伤害 3(探险空手口径)');
});

/* ============ mkHurtAlarm ============ */

test('mkHurtAlarm: 账本同步+音+闪红+震屏, 话术 3 秒节流', () => {
  const d = loadCombatKit();
  const hpLedger = {hp: 30};
  const alarm = d.ck.mkHurtAlarm({setHp: (v) => {
    hpLedger.hp = v;
  }});
  alarm.hit({hp: 22});
  assert.strictEqual(hpLedger.hp, 22, '账本同步回调');
  assert.strictEqual(d.log.sfx[d.log.sfx.length - 1], 'hurt', '受击专属音');
  assert.strictEqual(d.log.flashes, 1, '身体闪红(主提醒)');
  assert.strictEqual(d.log.kicks, 1, '轻震屏');
  assert.strictEqual(d.log.spoken.length, 1, '受击话术开口');
  alarm.hit({hp: 15});
  assert.strictEqual(d.log.spoken.length, 1, '同窗口第二击只播一句(3s 节流)');
  alarm.tick(3);
  alarm.hit({hp: 8});
  assert.strictEqual(d.log.spoken.length, 2, '窗口过后再开口');
});

/* ============ mkMelee ============ */

test('mkMelee: 准星锥门槛只打面前的怪, 身后不选', () => {
  const d = loadCombatKit();
  d.setMobs([mobAt(0, -2), mobAt(0, 2)]); /* 面前 -z 与身后 +z 各一只 */
  const m = d.ck.mkMelee({aimCos: 0.5, dmg: 7, cooldown: 0.38});
  const p = {pos: {x: 0, y: 10, z: 0}};
  const front = m.aim(p);
  assert.ok(front && front.pos.z === -2, '锥判定选面前的怪(yaw=0 面朝 -z)');
  d.setMobs([mobAt(0, 2)]);
  assert.strictEqual(m.aim(p), null, '只有身后的怪 → 锥内无目标');
});

test('mkMelee: 命中链(伤害函数/磨损/击杀)与冷却自持; swingOnMiss 口径二分', () => {
  const d = loadCombatKit();
  d.setMobs([mobAt(0, -1.5)]);
  d.setMobHitRes({freshDead: true});
  const worn = [];
  const kills = [];
  const m = d.ck.mkMelee({dmg: () => 11, cooldown: 0.38,
    onWear: () => worn.push(1), onKill: (t) => kills.push(t)});
  const p = {pos: {x: 0, y: 10, z: 0}};
  assert.strictEqual(m.swing(p), true, '命中出手');
  assert.strictEqual(d.log.hits[0].dmg, 11, '伤害函数注入(D9 工具表口径)');
  assert.strictEqual(d.log.sfx[d.log.sfx.length - 1], 'hit');
  assert.strictEqual(worn.length, 1, '命中才扣耐久');
  assert.strictEqual(kills.length, 1, 'freshDead → 击杀回调');
  assert.strictEqual(m.swing(p), false, '冷却内不出手');
  m.tick(0.38);
  d.setMobs([]);
  assert.strictEqual(m.swing(p), false, '无目标(探险口径): 不出手不占冷却');
  assert.strictEqual(d.log.swings, 1, '无目标不播挥臂');
  const nether = d.ck.mkMelee({dmg: 16, cooldown: 0.38, swingOnMiss: true});
  nether.swing(p);
  assert.strictEqual(d.log.swings, 2, '下界口径: 无目标也出手观感');
  nether.tick(0.38);
  assert.strictEqual(nether.swing(p), false, '且已占冷却');
});

/* ============ mkArrows ============ */

test('mkArrows: 怪弹发射→步进→命中玩家回调; clear 收场; 无 THREE 纯数据跑', () => {
  const d = loadCombatKit();
  const playerResults = [];
  const arr = d.ck.mkArrows({player: () => ({pos: {x: 0, y: 10, z: -6}, cfg: {h: 1.8, hitR: 0.55},
    dead: false}), onHitPlayer: (res) => playerResults.push(res)});
  const shooter = {pos: {x: 0, y: 10, z: 0}, vel: {x: 0, z: 0}, cfg: {h: 1.8}};
  arr.shootFromMob(shooter, {pos: {x: 0, y: 10, z: -6}, vel: {x: 0, z: 0}, cfg: {h: 1.8}},
      {speed: 20, dmg: 6, kpow: 0.6, g: 0, life: 5});
  assert.strictEqual(arr.count(), 1, '发射入列(无 THREE 无 mesh, 纯数据)');
  assert.strictEqual(d.log.sfx[d.log.sfx.length - 1], 'shoot');
  for (let i = 0; i < 40 && arr.count() && !playerResults.length; i++) arr.update(0.05);
  assert.strictEqual(playerResults.length, 1, '飞到玩家触发命中回调(leadAim 直指)');
  assert.strictEqual(playerResults[0].freshDead, false, 'Mobs.hit 结果透传给政策回调');
  arr.shootFromMob(shooter, {pos: {x: 0, y: 10, z: -6}, vel: {x: 0, z: 0}, cfg: {h: 1.8}},
      {speed: 20, g: 0, life: 0.2});
  for (let i = 0; i < 40 && arr.count(); i++) arr.update(0.05);
  assert.strictEqual(arr.count(), 0, '寿命尽自动移除(不触发政策)');
  arr.shootFromMob(shooter, {pos: {x: 0, y: 10, z: -6}, vel: {x: 0, z: 0}, cfg: {h: 1.8}},
      {speed: 20, g: 0});
  arr.clear();
  assert.strictEqual(arr.count(), 0, 'clear 收全部在场弹(进场/清场纪律)');
});

test('mkArrows: 玩家弹沿准星发射, 打怪分支回调 onHitMob', () => {
  const d = loadCombatKit();
  const mobHits = [];
  d.setMobs([mobAtEye(0, -3)]);
  const arr = d.ck.mkArrows({onHitMob: (m, res) => mobHits.push({m, res})});
  arr.shootFromAim({speed: 20, dmg: 10, kpow: 0.35, g: 0, life: 5});
  assert.strictEqual(arr.count(), 1, '沿 CameraRig.aim 方向入列(fromPlayer)');
  for (let i = 0; i < 40 && arr.count() && !mobHits.length; i++) arr.update(0.05);
  assert.strictEqual(mobHits.length, 1, '玩家弹命中怪 → onHitMob');
  assert.strictEqual(d.log.sfx[d.log.sfx.length - 1], 'hit', '命中音(政策回调前后同拍)');
});

test('mkArrows 第二实例(雪球弹种, T9): 零伤害+击退政策经 spec 注入, muteSfx 抑制内置音效', () => {
  const d = loadCombatKit();
  const mobHits = [];
  d.setMobs([mobAtEye(0, -2)]); /* 贴脸怪: 高重力(g14)下 2 格内弹道仍在身体高度段 */
  /* 雪球实例口径: sphere 白球·不 lookAt·音效归壳(muteSfx — 壳层字面量播
     snow_throw/snow_hit, sfx() 字面量守门口径), 命中政策回调与弓同款注入 */
  const balls = d.ck.mkArrows({mesh: 'sphere', color: 0xffffff, lookAt: false,
    muteSfx: true, onHitMob: (m, res) => mobHits.push({m, res})});
  const sfxBefore = d.log.sfx.length;
  balls.shootFromAim({speed: 12, dmg: 0, kpow: 1.1, g: 14, life: 1.6}); /* 低初速高重力 */
  assert.strictEqual(balls.count(), 1, '雪球入列(一实例一弹种: 与箭实例互不干扰)');
  assert.strictEqual(d.log.sfx.length, sfxBefore, 'muteSfx 抑制内置 shoot 音(投掷音归壳层)');
  for (let i = 0; i < 40 && balls.count() && !mobHits.length; i++) balls.update(0.05);
  assert.strictEqual(mobHits.length, 1, '命中怪 → onHitMob(观感/音效挂点)');
  assert.strictEqual(d.log.hits[d.log.hits.length - 1].dmg, 0, '零伤害红线: 雪球永不扣血');
  assert.strictEqual(d.log.hits[d.log.hits.length - 1].kpow, 1.1, '击退政策经 spec 注入(打雪仗的主反馈)');
  assert.strictEqual(d.log.sfx.length, sfxBefore, 'muteSfx 抑制内置 hit 音(命中音归壳层)');
  assert.strictEqual(balls.count(), 0, '命中即移除');
});

test('mkArrows 起点注入(修: 第三人称箭从相机出膛=人物背后飞出, 2026-10-28): origin 实例从人物位出膛, 方向重指相机射线远点', () => {
  const d = loadCombatKit();
  const mobHits = [];
  /* 桩相机在人物后上方(origin (0,2,0), dir (0,0,-1)); 人物弓位 (0,1.3,3)——
     旧轨迹(相机直射 y≈2)上的怪 vs 新轨迹(弓位→相机射线 40 格远点)旁的怪 */
  const near = mobAt(0, -3, {pos: {x: 0, y: 2, z: -3}}); /* 相机直射才命中 */
  const far = mobAt(0, -39, {pos: {x: 0, y: 1.8, z: -39}}); /* 新轨迹远点旁 */
  d.setMobs([near, far]);
  const arr = d.ck.mkArrows({origin: () => ({x: 0, y: 1.3, z: 3}),
    onHitMob: (m, res) => mobHits.push({m, res})});
  arr.shootFromAim({speed: 20, dmg: 10, kpow: 0.35, g: 0, life: 5});
  assert.strictEqual(arr.count(), 1, '入列');
  for (let i = 0; i < 60 && arr.count() && !mobHits.length; i++) arr.update(0.05);
  assert.strictEqual(mobHits.length, 1, '命中一条轨迹');
  assert.strictEqual(mobHits[0].m, far, '打中新轨迹(人物位→远点方向)上的怪');
  assert.notStrictEqual(mobHits[0].m, near, '相机直射轨迹上的怪不被带出——箭不再从相机出膛');
});

/* ============ killBurst / resetFighter / mkHpBar ============ */

test('killBurst: 碎块 + 计数 toast(动词可注入) + 尾回调', () => {
  const d = loadCombatKit();
  let after = 0;
  d.ck.killBurst(mobAt(3, 4), 5, {verb: '击杀', after: () => {
    after++;
  }});
  assert.strictEqual(d.log.debris, 1, '碎块观感');
  assert.strictEqual(d.log.toasts[d.log.toasts.length - 1], '👾 击杀 5', '计数 toast(探险动词)');
  d.ck.killBurst(mobAt(3, 4), 2);
  assert.strictEqual(d.log.toasts[d.log.toasts.length - 1], '👾 消灭 2', '缺省动词「消灭」(下界/演习场)');
  assert.strictEqual(after, 1, '尾回调挂模式政策(波次/任务/清场)');
});

test('killBurst: 碎块色读 m.look(造型变体, T-FOR-07) — 无 look 回落 m.type(缺省路径零变化)', () => {
  const d = loadCombatKit();
  const v = mobAt(3, 4, {look: 'zombie-rogue'});
  d.ck.killBurst(v, 1);
  assert.strictEqual(d.log.debrisTypes[0], 'zombie-rogue',
      '碎块色查询按变体键(消费点传 m.look || m.type, 变体档案 debris 唯一权威)');
  d.ck.killBurst(mobAt(3, 4), 1);
  assert.strictEqual(d.log.debrisTypes[1], 'zombie', '无 look 字段回落 m.type(既有怪零影响)');
});

test('resetFighter: 复活五字段不变量(阵亡去向政策留模式)', () => {
  const d = loadCombatKit();
  const e = d.ck.mkFighter({hp: 30, maxHp: 30});
  e.dead = true; e.deadT = 0.4; e.flashT = 0.3; e.staggerT = 0.2; e.tintBase = [1, 0.2, 0.2];
  d.ck.resetFighter(e);
  assert.strictEqual(e.dead, false);
  assert.strictEqual(e.deadT, 0);
  assert.strictEqual(e.flashT, 0);
  assert.strictEqual(e.staggerT, 0);
  assert.deepStrictEqual([...e.tintBase], [1, 1, 1]);
});

test('mkHpBar: 头顶血条深接口 — 形状齐全 + 无 THREE/DOM 渲染环境静默待命(S2, 自 mode-kit 迁入)', () => {
  const d = loadCombatKit();
  assert.strictEqual(typeof d.ck.mkHpBar, 'function', '挂在 CombatKit 导出');
  const bar = d.ck.mkHpBar();
  assert.strictEqual(typeof bar.update, 'function', 'update 入口');
  assert.strictEqual(typeof bar.dispose, 'function', 'dispose 入口');
  /* Node 单测无 THREE/scene: 惰性创建不炸、不参与行为断言(观感归浏览器) */
  assert.doesNotThrow(() => bar.update(30, 30, 1.5, 27.2, 3.5), '无渲染环境 update 安全');
  assert.doesNotThrow(() => bar.dispose(), '无渲染环境 dispose 安全');
  const vis = d.ck.mkHpBar({visible: () => false});
  assert.doesNotThrow(() => vis.update(10, 30, 0, 0, 0), 'visible 回调口径同安全');
  assert.doesNotThrow(() => vis.dispose());
});

/* ============ skip 豁免(生态恢复: 幼崽免伤, ADR 0006) ============ */

test('mkMelee: skip 豁免不被选为目标(探险幼崽免伤), 成年目标不受影响', () => {
  const d = loadCombatKit();
  d.setMobs([mobAt(0, -2, {__baby: true})]);
  const p = {pos: {x: 0, y: 10, z: 0}};
  const guarded = d.ck.mkMelee({aimCos: 0.5, dmg: 7, skip: (m) => !!m.__baby});
  assert.strictEqual(guarded.aim(p), null, '幼崽被豁免 → 锥内无目标');
  assert.strictEqual(guarded.swing(p), false, '落空=不出手不占冷却(点击自然落挖掘/放置)');
  assert.strictEqual(d.log.hits.length, 0, '幼崽永不进伤害结算');
  assert.strictEqual(d.log.sfx.length, 0, '零观感(静默保护)');
  d.setMobs([mobAt(0, -2)]);
  assert.ok(guarded.aim(p), '成年目标不受豁免影响');
});

/* ============ hurtPlayer 变换缝(装备系统 T6) ============ */

test('mkArrows hurtPlayer 缝: 怪弹命中玩家前 dmg/kpow 可经政策变换(kit 不知盔甲)', () => {
  const d = loadCombatKit();
  const arr = d.ck.mkArrows({
    player: () => ({pos: {x: 0, y: 10, z: -6}, cfg: {h: 1.8, hitR: 0.55}, dead: false}),
    onHitPlayer: () => {},
    /* 探险侧将注入「盔甲减伤 + 击退抗性」合一函数; 此处字面量证缝通用 */
    hurtPlayer: (dmg, kpow) => ({dmg: dmg - 2, kpow: kpow * 0.5})});
  const shooter = {pos: {x: 0, y: 10, z: 0}, vel: {x: 0, z: 0}, cfg: {h: 1.8}};
  arr.shootFromMob(shooter, {pos: {x: 0, y: 10, z: -6}, vel: {x: 0, z: 0}, cfg: {h: 1.8}},
      {speed: 20, dmg: 6, kpow: 0.6, g: 0, life: 5});
  for (let i = 0; i < 40 && arr.count(); i++) arr.update(0.05);
  assert.strictEqual(d.log.hits.length, 1, '命中玩家恰好一次');
  assert.strictEqual(d.log.hits[0].dmg, 4, '6−2=4: 伤害经变换后进 Mobs.hit');
  assert.strictEqual(d.log.hits[0].kpow, 0.3, '击退同样过缝(0.6×0.5)');
});

test('mkArrows hurtPlayer 缝缺省=原样透传(向后兼容, 雪球等既有实例零改动)', () => {
  const d = loadCombatKit();
  const arr = d.ck.mkArrows({player: () => ({pos: {x: 0, y: 10, z: -6}, cfg: {h: 1.8, hitR: 0.55},
    dead: false}), onHitPlayer: () => {}});
  const shooter = {pos: {x: 0, y: 10, z: 0}, vel: {x: 0, z: 0}, cfg: {h: 1.8}};
  arr.shootFromMob(shooter, {pos: {x: 0, y: 10, z: -6}, vel: {x: 0, z: 0}, cfg: {h: 1.8}},
      {speed: 20, dmg: 6, kpow: 0.6, g: 0, life: 5});
  for (let i = 0; i < 40 && arr.count(); i++) arr.update(0.05);
  assert.strictEqual(d.log.hits[0].dmg, 6, '未注入缝=原始伤害');
  assert.strictEqual(d.log.hits[0].kpow, 0.6, '未注入缝=原始击退');
});

test('mkArrows: skip 豁免玩家弹直接穿过(不命中不消耗不结算)', () => {
  const d = loadCombatKit();
  d.setMobs([mobAt(0, -3, {pos: {x: 0, y: 2, z: -3}, __baby: true})]);
  const hits = [];
  const arr = d.ck.mkArrows({skip: (m) => !!m.__baby, onHitMob: (m) => hits.push(m)});
  arr.shootFromAim({speed: 20, dmg: 10, kpow: 0.35, g: 0, life: 5});
  for (let i = 0; i < 120 && arr.count(); i++) arr.update(0.05);
  assert.strictEqual(hits.length, 0, '幼崽不被命中');
  assert.strictEqual(d.log.hits.length, 0, '伤害结算零触达');
  assert.strictEqual(arr.count(), 0, '弹自然飞尽(寿命/撞块), 不因豁免滞留');
});
