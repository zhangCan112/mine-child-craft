'use strict';
/* ============================================================
   T-FOR-14 两坑口/山洞口/湖/望塔 建场(K-05/K-06/K-07/K-08/K-13)
   · 建场集成面 — node --test (零依赖)
   ------------------------------------------------------------
   票面: impl-plan §B.3 T-FOR-14(两坑保留漏斗+矿井头架/安全栅栏/冷篝火/
   路标石, 硐口正前方 3 格不放高于踩面的件 U 稿 I.1; 山洞口东侧阶;
   湖的码头与垂柳; 望塔起飞坪+垛口上木栅栏护沿 x20 主稿 §10.7 #31)。
   前置: T-FOR-11 硐口几何已并入集成(本票施工基线)。依赖交界表
   (js/adventure-junction-registry.js, 段 0 对表断言)。
   规格权威: K 稿 B.5/B.6/B.7/B.8/B.10 + U 稿 I.1 + 主稿 §3.11 R-G12/
   §10.7 #31/#32; 规格单源 test/helpers/t14-spec-tables.js(内容坐标 =
   480 世界 − 160, 160² o={0,0} 恒等书写值)。
   建场四件(§B.3 共同验收): ① 160² 快照重定基线(SNAP_160.home 随绿方
   实跑回填, 沿革链续登) + 差分 ⊆ 申报足迹(t14 六矩形); ② 越界哨兵
   零命中(四档); ③ 480² 耗时 ≤1.5x(读数进回执); ④ 真清扫器零移除
   (垂柳叶)。另加票面专项: 望塔护沿探针(20 格原空气/垛口基座圆石/
   真清扫器移除 0/不碰楼梯口与顶角箱) + R-G12 逐处排查结论(#32)钉测。
   红因: 本文件全部「红」标用例对未实体化的本票建场为红(ERR_ASSERTION
   实体化缺席; 零 ReferenceError——消费缝 paths-core 五件/交界表/
   登记表行全部在册, 段 0 钉自证)。
   档位口径(红方裁决 2026-12-01, E-8 同族): 铁坑组/山洞口地表组足迹在
   160² 落带矩形(西带 x<=31/北带 z<=21), U 侧硐道掏面 160² 已按 E-8
   不生成、T15 引导物 160² 被 band 门拦下——同族同裁: 压带档整组不
   生成(带档哨兵格钉证), 非带档(240²+)照建; 湖/煤坑/望塔四档同建。
   规格绝对格共格注记(红方登记, 归收口批): 铁坑西柱列 (23,49) 与西栅
   (23,50) 同列是 T11 下坡段掏面行——非带档柱基 y22=硐顶格(该列硐道
   净空收 2 高可走)、西栅浮置硐顶上 1 格; K 稿括注「踩面 y21」是掏面
   前自然地形, 坐标以稿为准。煤坑篝火格 (101,18,51) 现值矿化煤面 36
   (坑壁矿化所致), 篝火嵌平换掉它, 属本票足迹内换装。
   快照族连坐预告(修测批随绿后红方执行, 实跑回填): SNAP_160.home
   (adventure-core.test.js/size-tiers.test.js)、underground-build
   BASE_HASH_160、home/k-core/paths/loot/forecourt 五差分足迹并集
   扩 T14 支; 本票零压平区行、零 GLOSSARY 计数面、零展馆账本面
   (showroom 不建 home 场)。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const t14 = require('./helpers/t14-spec-tables.js');
/* 〔D1-impl-2 重定基线〕原 t16 合并态面支(480² 差分并 T16 簇足迹)随锚前滚退役(建场①③ 改零变化锁) */
const CascadeLib = require('../js/cascade-core.js');

const ROOT = path.join(__dirname, '..');
/* 差分锚(经理令 2026-12-01): 静态钉死全 hash, 禁动态 rev-parse——锚取
   「本票 merge 的集成侧父」= ae02bef(T-FOR-11 二轮合并解, 含 13/15) */
const T14_BASE = 'ae02befc7a138c89debd5da1859715f59119ca12';
/* 〔D1-impl-2 一次性重定基线(2026-12-02, 主稿 §7.1 #17 口径)〕480² 建场① 差分锚由 T14_BASE(ae02bef) 前滚到
   本票提交 d10a3f1(步骤 4 松叶接线, D1 代码与测试全在): 本票重定 = D1 林相 + 地形 + 松叶,
   足迹 = 全图(新区密度全域变; design-lead probe-diffsize 体量 182,221 格 = 树 101,836 / 草丛花 ~38k /
   地形件 ~41k / 矿石域随地形转移 ~10k); 票面「差分 ⊆ 申报足迹」判据在 D1 后失准, 重定前 T14_BASE 实差 172,675 格 / 足迹外 143,926 格,
   足迹矩形豁免不可达——差分归零 = 零变化锁, 后续票以 D1-impl-2 落地后的世界为新基线。
    票前锚 T14_BASE 仍供 160² 差分钉、480² 差异非空与建场③ 耗时基线(皆绿, 不动)。 */
/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕零变化锁锚由 T14_BASE_D1(d10a3f1) 前滚到 D3 迁巢提交 82b55c4
    (步骤 5a 旧址压平圆保留, 源改终态): D3 重定 = 黑巢迁西野南麓 (66,262) + K-10/K-11 迁位 + 前庭 480 布局 +
    保留区 25 条让树 185 棵 + K-09 换池; 重定前对 d10a3f1 实差 22,120 格。判据不动(差分为空);
    票前锚 T14_BASE 的 160² 差分钉 / 480² 差异非空 / 耗时基线照旧。 */
/* 〔D3-impl-2 推进(2026-12-02)〕锚由 D3 迁巢提交 82b55c4 前滚到 K-09 迁位落地源改终态 863ad46(K-09 终址方案 C 丘心
   (304,206) + 西南朝向院布局 + K09-yard / 锥随址迁移 + K11-s-door 裁短 + T15 路床格新区禁树(裁决①, 生产档));
   重定前对 82b55c4 实差 2716 格(① 落地前七文件同读) / 2623 格(① 落地后 paths-build 实读, 余六文件同机制同量级)。判据不动
   (差分为空); T14_BASE 的 160² 差分钉 / 建场③ 耗时照旧。 */
const T14_BASE_D3 = '863ad468c352c9a0bb33414c7418213ae463e5c9';

/* 方块 id(字面引用——宿主域无 config 具名常量, k-core/loot-build 同款) */
const ID = {
  air: 0, grass: 1, dirt: 2, stone: 3, cobble: 4, log: 5, planks: 6,
  leaves: 7, brickRed: 9, mossy: 14, water: 24, coalOre: 36,
  ironOre: 37, glowstone: 34, torch: 48, chestSmall: 72, fence: 97,
  campfireOut: 82,
};

/* ============ 差分装具(同文件顺序执行, 惰性建一次) ============ */
const WORLDS = {};
function worldFor(size, old) {/* old: true = 票前锚 | 锚 hash 串(D3 锚) */
  const base = typeof old === 'string' ? old : T14_BASE;
  const key = size + (old ? 'o' + base.slice(0, 7) : 'n');
  if (!WORLDS[key]) {
    const opts = {size};
    if (old) {
      opts.sources = {
        'js/adventure-core.js': execSync('git show ' + base + ':js/adventure-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
        'js/adventure-k-core.js': execSync('git show ' + base + ':js/adventure-k-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
      };
    }
    const w = mkSizedWorld(opts);
    const t0 = Date.now();
    w.build('home');
    w.ms = Date.now() - t0;
    WORLDS[key] = w;
  }
  return WORLDS[key];
}
function diffCells(w, a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      const x = i % w.W;
      const t = (i - x) / w.W;
      const z = t % w.D;
      const y = (t - z) / w.D;
      out.push([x, y, z]);
    }
  }
  return out;
}
const O160 = {x: 0, z: 0};
/* 〔D1-impl-2 重定基线〕原 O480(480² 差分足迹派生偏移)随建场①③ 改零变化锁退役(160² 钉只用 O160) */

/* ============ 段 0 缝钉(交界表对表 + T15 在场 + T06 换型防回退) ============ */

test('T-FOR-14 钉 a: 交界表锚点与本票规格表对表(消费端一致, 零第二份)', () => {
  const w = worldFor(160, false);
  const j = (id) => w.run('ADV_JUNCTIONS.find((r) => r.id === "' + id + '")');
  const coal = j('A-COAL-ADIT');
  /* 木框柱 z = 锚 z−1 / z2+1; 梁 z 跨锚双格; 梁 y = 站位 y+3(净空 y..y+2 之上 1 格) */
  assert.deepStrictEqual([coal.x, coal.y, coal.z, coal.z2], [105, 21, 52, 53],
      'A-COAL-ADIT 锚值(内容=世界@160²)');
  for (const p of t14.COAL_FRAME.posts) {
    assert.ok(p[2] === coal.z - 1 || p[2] === coal.z2 + 1,
        '煤木框柱 z=' + p[2] + ' 贴锚口两侧(' + (coal.z - 1) + '/' + (coal.z2 + 1) + ')');
    assert.strictEqual(p[0], coal.x, '煤木框柱 x=锚 x(105)');
  }
  for (const b of t14.COAL_FRAME.beams) {
    assert.ok(b[2] === coal.z || b[2] === coal.z2, '煤横梁跨锚双格');
    assert.strictEqual(b[1], coal.y + 3, '煤横梁 y=净空顶+1');
  }
  const iron = j('A-IRON-ADIT');
  assert.deepStrictEqual([iron.x, iron.y, iron.z, iron.x2], [24, 20, 49, 25],
      'A-IRON-ADIT 锚值');
  for (const p of t14.IRON_FRAME.posts) {
    assert.ok(p[0] === iron.x - 1 || p[0] === iron.x2 + 1,
        '铁木框柱 x=锚口两侧(' + (iron.x - 1) + '/' + (iron.x2 + 1) + ')');
    assert.strictEqual(p[2], iron.z, '铁木框柱 z=锚 z(49)');
  }
  for (const b of t14.IRON_FRAME.beams) {
    assert.ok(b[0] === iron.x || b[0] === iron.x2, '铁横梁跨锚双格');
    assert.strictEqual(b[1], iron.y + 3, '铁横梁 y=净空顶+1');
  }
  const mouth = j('A-CAVE-MOUTH');
  assert.deepStrictEqual([mouth.x, mouth.z, mouth.x2], [61, 10, 62],
      'A-CAVE-MOUTH 锚值');
  for (const c of t14.CAVE_STEPS.cobble) {
    assert.strictEqual(c[0], mouth.x2 + 1, '东侧阶 x=锚东界+1(63)');
    assert.ok(c[2] === mouth.z + 1 || c[2] === mouth.z + 2, '东侧阶 z=锚口南侧 1..2 格');
  }
});

test('T-FOR-14 钉 b: T-FOR-15 节点件 480² 在场钉(本票纯消费不收编; 160² 档差属 T15)', () => {
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x + 160, y, z + 160);
  assert.strictEqual(cell(t14.I1_T15.fire[0], 25, t14.I1_T15.fire[1]), ID.campfireOut,
      'I-1 冷篝火 480 在场(T15)');
  assert.strictEqual(cell(t14.I1_T15.lamp[0], 25, t14.I1_T15.lamp[1]), ID.cobble,
      'I-1 灭灯柱 480 在场(T15)');
  assert.strictEqual(cell(t14.I1_T15.sign[0], 26, t14.I1_T15.sign[1]), ID.brickRed,
      'I-1 路标石红砖顶 480 在场(T15)');
  assert.strictEqual(cell(t14.IRON_T15_SIGN.x, 27, t14.IRON_T15_SIGN.z), ID.ironOre,
      '铁坑下坑点路标石铁顶 480 在场(T15)');
  assert.strictEqual(cell(t14.I3_T15.sign[0], 27, t14.I3_T15.sign[1]), ID.coalOre,
      'I-3 路标石煤顶 480 在场(T15)');
  assert.strictEqual(cell(t14.I6_T15.fire[0], 25, t14.I6_T15.fire[1]), ID.campfireOut,
      'I-6 冷篝火 480 在场(T15)');
});

test('T-FOR-14 钉 c: 望塔顶角箱 K-13-C1 换型已在册(T-FOR-06 已落, 防回退)', () => {
  const w = worldFor(160, false);
  assert.strictEqual(w.cell(t14.TOWER_CHEST.x, t14.TOWER_CHEST.y, t14.TOWER_CHEST.z),
      ID.chestSmall, '顶角箱 (116,34,68)=72(T-FOR-06 K-13-C1)');
  const hit = w.run('advLootTableAt(116, 34, 68) === advLootTableAt(116, 34, 68, true)');
  assert.strictEqual(hit, true, '顶角箱登记命中(T2 档表替换缺省回落)');
});

/* ============ 段 1 K-05 湖(K 稿 B.5, 160², 红) ============ */

test('T-FOR-14 红 K05-a: 栈桥 5 格木板嵌平水面 y24(160² x=36 z∈[60,64])', () => {
  const w = worldFor(160, false);
  for (let z = t14.BRIDGE.z1; z <= t14.BRIDGE.z2; z++) {
    assert.strictEqual(w.cell(t14.BRIDGE.x, t14.BRIDGE.y, z), t14.BRIDGE.id,
        '栈桥 (' + t14.BRIDGE.x + ',' + t14.BRIDGE.y + ',' + z + ')=6 木板(K 稿 B.5)');
  }
});

test('T-FOR-14 红 K05-b: 桥头灭灯柱立在栈桥北端(2 高圆石 y25/y26)', () => {
  const w = worldFor(160, false);
  const l = t14.BRIDGE_LAMP;
  assert.strictEqual(w.cell(l.x, l.y1, l.z), l.id, '桥头灭灯柱柱基 (' + l.x + ',' + l.y1 + ',' + l.z + ')=4');
  assert.strictEqual(w.cell(l.x, l.y2, l.z), l.id, '桥头灭灯柱柱身 (' + l.x + ',' + l.y2 + ',' + l.z + ')=4');
  assert.strictEqual(w.cell(l.x, t14.BRIDGE.y, l.z), t14.BRIDGE.id,
      '柱基脚下=栈桥北端板(写序: 板先柱后)');
});

test('T-FOR-14 红 K05-c: 桥头垂柳 x2——原木立柱在岸沙上+各挑 3 格树叶悬桥侧', () => {
  const w = worldFor(160, false);
  for (const wl of t14.WILLOWS) {
    assert.strictEqual(w.cell(wl.log[0], wl.log[1], wl.log[2]), t14.LOG_ID,
        '垂柳立柱 (' + wl.log.join(',') + ')=5(K 稿 B.5)');
    assert.strictEqual(w.cell(wl.log[0], wl.log[1] - 1, wl.log[2]), 8,
        '垂柳立柱立在湖岸沙上(y24=8)');
    for (const leaf of wl.leaves) {
      assert.strictEqual(w.cell(leaf[0], leaf[1], leaf[2]), t14.LEAF_ID,
          '垂柳叶 (' + leaf.join(',') + ')=7(悬桥两侧水面上)');
      const d = Math.abs(leaf[0] - wl.log[0]) + Math.abs(leaf[1] - wl.log[1]) +
          Math.abs(leaf[2] - wl.log[2]);
      assert.ok(d <= 2, '叶距立柱菱形 ' + d + ' <=2(K 稿 B.5 清扫不移除前提)');
    }
  }
});

/* ============ 段 2 K-06 煤坑(K 稿 B.6, 160², 红) ============ */

test('T-FOR-14 红 K06-a: 硐口木框——原木柱 3 高 x2 立踩面+木板横梁 y2', () => {
  const w = worldFor(160, false);
  for (const p of t14.COAL_FRAME.posts) {
    assert.strictEqual(w.cell(p[0], p[1], p[2]), ID.log,
        '煤硐口木框柱 (' + p.join(',') + ')=5');
  }
  assert.strictEqual(w.cell(105, 22, 51), ID.stone, '柱基踩面块 y22 实心(立在踩面上不挖)');
  assert.strictEqual(w.cell(105, 22, 54), ID.stone, '柱基踩面块 y22 实心(南柱)');
  for (const b of t14.COAL_FRAME.beams) {
    assert.strictEqual(w.cell(b[0], b[1], b[2]), ID.planks, '煤横梁 (' + b.join(',') + ')=6');
  }
  assert.strictEqual(w.cell(105, 23, 52), ID.air, '硐口净空 y21~23 保持(U 掏面不动)');
  assert.strictEqual(w.cell(105, 21, 52), ID.air, '硐口站位格净空(T11 已掏)');
});

test('T-FOR-14 红 K06-b: 坑沿矿井头架——柱 3 高 x2+木板梁+梁下木栅栏吊桶', () => {
  const w = worldFor(160, false);
  for (const p of t14.COAL_HEADFRAME.posts) {
    assert.strictEqual(w.cell(p[0], p[1], p[2]), ID.log, '煤头架柱 (' + p.join(',') + ')=5');
  }
  for (const b of t14.COAL_HEADFRAME.beams) {
    assert.strictEqual(w.cell(b[0], b[1], b[2]), ID.planks, '煤头架梁 (' + b.join(',') + ')=6');
  }
  const k = t14.COAL_HEADFRAME.bucket;
  assert.strictEqual(w.cell(k[0], k[1], k[2]), ID.fence, '煤吊桶栅栏 (' + k.join(',') + ')=97');
  assert.strictEqual(w.cell(k[0], k[1] + 1, k[2]), ID.planks, '吊桶悬在梁下一格');
});

test('T-FOR-14 红 K06-c: 坑底冷篝火+路标石 3 叠(圆石/苔石/煤顶)', () => {
  const w = worldFor(160, false);
  const f = t14.COAL_FIRE;
  assert.strictEqual(w.cell(f[0], f[1], f[2]), ID.campfireOut,
      '坑底冷篝火 (' + f.join(',') + ')=82 熄灭态');
  assert.notStrictEqual(w.cell(f[0], f[1] - 1, f[2]), ID.air, '篝火脚下实心(坑底)');
  for (const [y, id] of t14.COAL_SIGN.stack) {
    assert.strictEqual(w.cell(t14.COAL_SIGN.x, y, t14.COAL_SIGN.z), id,
        '坑底路标石 y' + y + '=' + id + '(顶=煤 36, 稿 B.6 圆石·苔石·煤矿石)');
  }
});

test('T-FOR-14 红 K06-d: 安全栅栏 x6 围敞槽北南东三面(基下实心, 进槽面不设)', () => {
  const w = worldFor(160, false);
  assert.strictEqual(t14.COAL_FENCES.length, 6, '煤组栅栏 6 行(稿 B.6 ④)');
  for (const c of t14.COAL_FENCES) {
    assert.strictEqual(w.cell(c[0], c[1], c[2]), ID.fence, '煤安全栅栏 (' + c.join(',') + ')=97');
    assert.notStrictEqual(w.cell(c[0], c[1] - 1, c[2]), ID.air,
        '栅栏立在所在阶踩面上(基下实心): (' + c.join(',') + ')');
  }
});

test('T-FOR-14 红 K06-e: T1 箱 K-06-C1 头架南柱脚下=72+登记命中', () => {
  const w = worldFor(160, false);
  const c = t14.COAL_CHEST;
  assert.strictEqual(w.cell(c.x, c.y, c.z), c.id, 'K-06-C1 (' + [c.x, c.y, c.z].join(',') + ')=72');
  const hit = w.run('advLootTableAt(' + c.x + ', ' + c.y + ', ' + c.z +
      ') === advLootTableAt(' + c.x + ', ' + c.y + ', ' + c.z + ', true)');
  assert.strictEqual(hit, true, 'K-06-C1 登记命中(建场期 advLootRegister)');
});

test('T-FOR-14 红 K06-f: 南沿灭灯柱+家向石全件 V(尖格+四臂, 支径终点旁)', () => {
  const w = worldFor(160, false);
  const l = t14.COAL_LAMP;
  assert.strictEqual(w.cell(l.x, l.y1, l.z), l.id, '煤南沿灭灯柱柱基 (' + l.x + ',' + l.y1 + ',' + l.z + ')=4');
  assert.strictEqual(w.cell(l.x, l.y2, l.z), l.id, '煤南沿灭灯柱柱身 (' + l.x + ',' + l.y2 + ',' + l.z + ')=4');
  assert.strictEqual(w.cell(l.x, 24, l.z), ID.cobble, '柱基脚下=煤坑支径床圆石(T15 已铺)');
  const way = t14.COAL_WAY;
  assert.strictEqual(w.cell(way.x, way.y, way.z), ID.cobble, '煤家向石尖格 (' + way.x + ',' + way.y + ',' + way.z + ')=4');
  for (const a of t14.WAY_ARMS.coal) {
    assert.strictEqual(w.cell(a[0], 25, a[1]), ID.cobble,
        '煤家向石臂 (' + a.join(',') + ',25)=4(随地表, 列顶 y24 草)');
  }
});

test('T-FOR-14 红 K06-g: 硐口正前方 3 格禁建(U 稿 I.1)——申报写格与禁建矩形零交+世界零高件', () => {
  const kp = t14.COAL_KEEPOUT;
  for (const [x, y, z] of t14.declaredCells()) {
    const inCoal = x >= kp.x1 && x <= kp.x2 && z >= kp.z1 && z <= kp.z2;
    assert.ok(!inCoal, '申报格 (' + [x, y, z].join(',') + ') 不得落煤硐口禁建矩形');
  }
  const w = worldFor(160, false);
  /* 禁建矩形内世界现状=漏斗阶面(踩面 18~21), 本票写后仍零高于踩面+1 的件:
     逐格断言「列顶块 y ∈ 基线集合」(基线探针: top 18~21, 无新增立件) */
  const tops = w.run('(function(){ const out = []; ' +
      'for (let x = ' + kp.x1 + '; x <= ' + kp.x2 + '; x++) { ' +
      'for (let z = ' + kp.z1 + '; z <= ' + kp.z2 + '; z++) { ' +
      'let t = 0; for (let y = WORLD_H - 1; y >= 0; y--) { ' +
      'if (worldCells[(y * WORLD_D + z) * WORLD_W + x]) { t = y; break; } } ' +
      'out.push(t); } } return out; })()');
  for (const t of tops) {
    assert.ok(t <= 21, '煤硐口禁建矩形列顶 y=' + t + ' <=21(不放高于踩面的件)');
  }
});

/* ============ 段 3 K-07 铁坑(K 稿 B.7, 480² 主证 + 带档门, 红) ============ */

test('T-FOR-14 红 K07-a: 硐口木框+头架+吊桶(480² 全组生成; 西柱让位钉)', () => {
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x + 160, y, z + 160);
  for (const p of t14.IRON_FRAME.posts) {
    assert.strictEqual(cell(p[0], p[1], p[2]), ID.log, '铁硐口木框柱 (' + p.join(',') + ')=5');
  }
  /* 西柱让位钉(红方裁决修测): 稿行西柱 (23,22..24,49) 落 T11 下坡段掏面列,
     原木 fell 建场即被清扫器实移——按源码为准让位, 该列保持掏面态 */
  for (const c of t14.IRON_FRAME.westPostYielded) {
    assert.strictEqual(cell(c[0], c[1], c[2]), ID.air,
        '西柱让位: (' + c.join(',') + ') 保持掏面态(规格×T11 掏面冲突归收口批)');
  }
  for (const b of t14.IRON_FRAME.beams) {
    assert.strictEqual(cell(b[0], b[1], b[2]), ID.planks, '铁横梁 (' + b.join(',') + ')=6');
  }
  for (const p of t14.IRON_HEADFRAME.posts) {
    assert.strictEqual(cell(p[0], p[1], p[2]), ID.log, '铁头架柱 (' + p.join(',') + ')=5');
  }
  for (const b of t14.IRON_HEADFRAME.beams) {
    assert.strictEqual(cell(b[0], b[1], b[2]), ID.planks, '铁头架梁 (' + b.join(',') + ')=6');
  }
  const k = t14.IRON_HEADFRAME.bucket;
  assert.strictEqual(cell(k[0], k[1], k[2]), ID.fence, '铁吊桶栅栏 (' + k.join(',') + ')=97');
});

test('T-FOR-14 红 K07-b: 坑底冷篝火+路标石(顶=铁)+安全栅栏 x4+南沿柱石(480²)', () => {
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x + 160, y, z + 160);
  const f = t14.IRON_FIRE;
  assert.strictEqual(cell(f[0], f[1], f[2]), ID.campfireOut, '铁坑底冷篝火=82');
  for (const [y, id] of t14.IRON_SIGN.stack) {
    assert.strictEqual(cell(t14.IRON_SIGN.x, y, t14.IRON_SIGN.z), id,
        '铁坑底路标石 y' + y + '=' + id + '(顶=铁 37, 石镐门禁由方块自己说)');
  }
  for (const c of t14.IRON_FENCES) {
    assert.strictEqual(cell(c[0], c[1], c[2]), ID.fence, '铁安全栅栏 (' + c.join(',') + ')=97');
  }
  const l = t14.IRON_LAMP;
  assert.strictEqual(cell(l.x, l.y1, l.z), l.id, '铁南沿灭灯柱柱基=4');
  assert.strictEqual(cell(l.x, l.y2, l.z), l.id, '铁南沿灭灯柱柱身=4');
  const way = t14.IRON_WAY;
  assert.strictEqual(cell(way.x, way.y, way.z), ID.cobble, '铁家向石尖格=4');
  for (const a of t14.WAY_ARMS.iron) {
    assert.strictEqual(cell(a[0], 25, a[1]), ID.cobble, '铁家向石臂 (' + a.join(',') + ',25)=4');
  }
});

test('T-FOR-14 红 K07-c: 铁坑组带档门(160² 整组不生成, 哨兵格保持基线)', () => {
  const w = worldFor(160, false);
  for (const s of t14.BAND_GATE_SENTINELS) {
    if (s.group !== 'iron') continue;
    assert.strictEqual(w.cell(s.cell[0], s.cell[1], s.cell[2]), s.base,
        '铁坑组 160² 带档门: (' + s.cell.join(',') + ') 保持基线值 ' + s.base +
        '(E-8 同族: 足迹压西带矩形整组不生成)');
  }
});

test('T-FOR-14 红 K07-d: 非带档(240²)铁坑组照建(抽核柱/石/栅栏; 西柱让位同钉)', () => {
  const w = worldFor(240, false);
  const cell = (x, y, z) => w.cell(x + 40, y, z + 40);
  assert.strictEqual(cell(26, 22, 49), ID.log, '240² 铁木框东柱基=5(带外照建)');
  assert.strictEqual(cell(23, 22, 49), ID.air, '240² 西柱让位同钉(掏面态保持)');
  assert.strictEqual(cell(26, 19, 46), ID.cobble, '240² 铁路标石基=4');
  assert.strictEqual(cell(24, 23, 51), ID.fence, '240² 铁安全栅栏=97');
});

test('T-FOR-14 红 K07-e: 铁坑禁建矩形(x[21,28] z[47,48])零申报写格', () => {
  const kp = t14.IRON_KEEPOUT;
  for (const [x, y, z] of t14.declaredCells()) {
    const inIron = x >= kp.x1 && x <= kp.x2 && z >= kp.z1 && z <= kp.z2;
    assert.ok(!inIron, '申报格 (' + [x, y, z].join(',') + ') 不得落铁坑禁建矩形(U 稿 I.1)');
  }
});

/* ============ 段 4 K-08 山洞口(K 稿 B.8, 480² 主证 + 带档门, 红) ============ */

test('T-FOR-14 红 K08-a: 东侧阶 2 格——掏空+圆石, 1 格级站位链 25→24→23→22(480²)', () => {
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x + 160, y, z + 160);
  assert.strictEqual(cell(63, 24, 12), ID.air, '(63,24,12) 掏空(K 稿 B.8 ①)');
  assert.strictEqual(cell(63, 23, 12), ID.cobble, '(63,23,12) 换圆石(站 24)');
  assert.strictEqual(cell(63, 24, 11), ID.air, '(63,24,11) 掏空');
  assert.strictEqual(cell(63, 23, 11), ID.air, '(63,23,11) 掏空');
  assert.strictEqual(cell(63, 22, 11), ID.cobble, '(63,22,11) 换圆石(站 23)');
  /* 站位链: (63,13) 站 25 → (63,12) 站 24 → (63,11) 站 23 → 西折 (62,11) 站 22 */
  const stand = (x, z) => {
    for (let y = w.H - 1; y >= 0; y--) {
      if (cell(x, y, z)) return y + 1;
    }
    return 0;
  };
  assert.strictEqual(stand(63, 13), 25, '(63,13) 自然地面站 25');
  assert.strictEqual(stand(63, 12), 24, '(63,12) 圆石面站 24');
  assert.strictEqual(stand(63, 11), 23, '(63,11) 圆石面站 23');
  assert.strictEqual(stand(62, 11), 22, '(62,11) 敞廊槽站 22(西折一步)');
});

test('T-FOR-14 红 K08-b: 削 1 格泥皮 (59,25,8)+T1 箱 K-08-C1=72+登记(480²)', () => {
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x + 160, y, z + 160);
  const m = t14.CAVE_MOUND_CUT;
  assert.strictEqual(cell(m[0], m[1], m[2]), ID.air, '小丘西缘泥皮 (' + m.join(',') + ') 去掉(2 宽北径贴丘而过)');
  const c = t14.CAVE_CHEST;
  assert.strictEqual(cell(c.x, c.y, c.z), c.id, 'K-08-C1 (' + [c.x, c.y, c.z].join(',') + ')=72');
  const hit = w.run('advLootTableAt(' + (c.x + 160) + ', ' + c.y + ', ' + (c.z + 160) +
      ') === advLootTableAt(' + (c.x + 160) + ', ' + c.y + ', ' + (c.z + 160) + ', true)');
  assert.strictEqual(hit, true, 'K-08-C1 登记命中(480² 世界坐标)');
});

test('T-FOR-14 红 K08-c: 山洞口组带档门(160² 整组不生成, 哨兵格保持基线)+登记同门', () => {
  const w = worldFor(160, false);
  for (const s of t14.BAND_GATE_SENTINELS) {
    if (s.group !== 'cave') continue;
    assert.strictEqual(w.cell(s.cell[0], s.cell[1], s.cell[2]), s.base,
        '山洞口组 160² 带档门: (' + s.cell.join(',') + ') 保持基线值 ' + s.base +
        '(E-8 同族: 足迹压北带矩形整组不生成)');
  }
  const c = t14.CAVE_CHEST;
  const hit = w.run('advLootTableAt(' + c.x + ', ' + c.y + ', ' + c.z +
      ') === advLootTableAt(' + c.x + ', ' + c.y + ', ' + c.z + ', true)');
  assert.strictEqual(hit, false, '160² K-08-C1 不登记(箱不落场, 登记随组同门)');
});

test('T-FOR-14 红 K08-d: 非带档(240²)山洞口组照建(抽核阶/泥皮/箱)', () => {
  const w = worldFor(240, false);
  const cell = (x, y, z) => w.cell(x + 40, y, z + 40);
  assert.strictEqual(cell(63, 24, 12), ID.air, '240² 东侧阶掏空');
  assert.strictEqual(cell(63, 23, 12), ID.cobble, '240² 东侧阶圆石');
  assert.strictEqual(cell(59, 25, 8), ID.air, '240² 削泥皮');
  assert.strictEqual(cell(64, 25, 11), ID.chestSmall, '240² K-08-C1=72');
});

/* ============ 段 5 K-13 望塔(K 稿 B.10, 160², 红) ============ */

test('T-FOR-14 红 K13-a: 顶台起飞坪 8 格木板换圆石(中心心灯砖不动)', () => {
  const w = worldFor(160, false);
  const p = t14.TOWER_PAD;
  for (let x = p.x1; x <= p.x2; x++) {
    for (let z = p.z1; z <= p.z2; z++) {
      if (x === p.center[0] && z === p.center[1]) {
        assert.strictEqual(w.cell(x, p.y, z), ID.glowstone,
            '坪心 (' + x + ',' + p.y + ',' + z + ')=34 心灯砖保留(亮着, 放篝火格)');
        continue;
      }
      assert.strictEqual(w.cell(x, p.y, z), p.id,
          '起飞坪圈 (' + x + ',' + p.y + ',' + z + ')=4 圆石(K 稿 B.10)');
    }
  }
  assert.strictEqual(w.cell(114, 34, 66), ID.air, '坪上方到垛口无遮挡(净空乘流)');
});

test('T-FOR-14 红 K13-b: 顶台护沿 x20——垛口上 y35 木栅栏, 四角原木柱位不立', () => {
  const w = worldFor(160, false);
  const r = t14.TOWER_RAIL;
  let n = 0;
  /* 修测批改界(红方裁决 2026-12-01): 首版循环 x∈[x1,x2] 含四角格, 与角柱
     原木断言互斥(绿方打回实证)——南北两行取 x∈(x1,x2) 开区间去角 */
  for (let x = r.x1 + 1; x <= r.x2 - 1; x++) {
    for (const z of [r.z1, r.z2]) {
      assert.strictEqual(w.cell(x, r.y, z), r.id, '护沿 (' + x + ',' + r.y + ',' + z + ')=97');
      assert.strictEqual(w.cell(x, r.y - 1, z), ID.cobble, '垛口基座 (' + x + ',' + (r.y - 1) + ',' + z + ')=4 圆石');
      n++;
    }
  }
  for (let z = r.z1 + 1; z <= r.z2 - 1; z++) {
    for (const x of [r.x1, r.x2]) {
      assert.strictEqual(w.cell(x, r.y, z), r.id, '护沿 (' + x + ',' + r.y + ',' + z + ')=97');
      assert.strictEqual(w.cell(x, r.y - 1, z), ID.cobble, '垛口基座 (' + x + ',' + (r.y - 1) + ',' + z + ')=4 圆石');
      n++;
    }
  }
  assert.strictEqual(n, 20, '护沿恰 20 格(周圈 24 去四角)');
  for (const [cx, cz] of [[r.x1, r.z1], [r.x2, r.z1], [r.x1, r.z2], [r.x2, r.z2]]) {
    assert.strictEqual(w.cell(cx, r.y, cz), ID.log, '四角原木柱 (' + cx + ',' + r.y + ',' + cz + ')=5 不立栅栏');
    assert.strictEqual(w.cell(cx, r.y + 1, cz), ID.torch, '四角火把 y36 保留');
  }
});

test('T-FOR-14 红 K13-c: 护沿不碰楼梯口与顶角箱(#31 探针行)', () => {
  const w = worldFor(160, false);
  /* 楼梯口 (114|115,33,64) 开天井保持; 顶角箱 (116,34,68) 保持; 心灯砖上方净空 */
  assert.strictEqual(w.cell(114, 33, 64), ID.air, '楼梯口 (114,33,64) 开天井保持');
  assert.strictEqual(w.cell(115, 33, 64), ID.air, '楼梯口 (115,33,64) 开天井保持');
  assert.strictEqual(w.cell(116, 34, 68), ID.chestSmall, '顶角箱保持(护沿外不碰)');
  assert.strictEqual(w.cell(114, 34, 66), ID.air, '起飞坪心上方净空(乘流通道)');
});

/* ============ 段 6 R-G12 逐处排查(#31/#32) ============ */

test('T-FOR-14 红 R-G12: 望塔顶台失足防护(高台顶 2.75 组合沿)与 #32 逐处排查钉', () => {
  const w = worldFor(160, false);
  const r = t14.TOWER_RAIL;
  /* #31: 顶台离地 9 格(站位 y34), 垛口 1 高 + 木栅栏 = 组合沿 2.75, 自动跳跳不过 */
  assert.strictEqual(w.cell(114, 33, 66), ID.glowstone, '顶台步行可达(内旋楼梯), 站位 y34');
  for (let x = r.x1 + 1; x <= r.x2 - 1; x++) {
    assert.strictEqual(w.cell(x, r.y - 1, r.z1), ID.cobble, '垛口 y34(1 高)');
    assert.strictEqual(w.cell(x, r.y, r.z1), ID.fence, '护沿 y35(碰撞 1.75)');
  }
  /* #32 ③ 两坑矿井头架: 立柱 1x1、柱脚邻格踩面 y24 → 柱顶落差 3 <4 不适用 */
  for (const px of [t14.COAL_HEADFRAME.posts[0], t14.IRON_HEADFRAME.posts[0]]) {
    const w2 = px[0] === 109 ? worldFor(160, false) : worldFor(480, false);
    const off = px[0] === 109 ? 0 : 160;
    assert.strictEqual(w2.cell(px[0] + off, 27, px[2] + off), ID.log, '头架柱顶 y27');
    const beside = w2.cell(px[0] - 1 + off, 24, px[2] + off) !== ID.air ||
        w2.cell(px[0] + 1 + off, 24, px[2] + off) !== ID.air;
    assert.ok(beside, '头架柱脚邻格踩面 y24(落差 3, R-G12 不适用)');
  }
  /* #32 ① 黑巢丘: 三层台阶式(稿: 缘 y25/中环 y26/丘顶 y27, 落差 3 且逐级 1 格,
     既有 den 建场 PO 不动件)。〔修测批二 2026-12-01〕丘心列被苦力怕王半身像
     (既有件)压住, 列顶探针不可用(y37 像冠); 改钉西侧剖面 24→26→27
     (总落差 3 <4, R-G12 不适用)。 */
  const rim = w.run('(function(){ const cells = [[20, 72], [22, 72], [23, 72]]; ' +
      'const out = []; for (const c of cells) { let t = 0; ' +
      'for (let y = WORLD_H - 1; y >= 0; y--) { ' +
      'if (worldCells[(y * WORLD_D + c[1]) * WORLD_W + c[0]]) { t = y; break; } } ' +
      'out.push(t); } return out; })()');
  assert.deepStrictEqual(rim, [24, 26, 27],
      '黑巢丘西侧剖面 地面24/中环26/丘顶环27(总落差 3 且逐级 <=2, R-G12 不适用)');
  /* #32 ②④⑤: 小屋顶/风车灯油棚 kernel 无楼梯写笔与教学岛(P1 未实体化)
     = 登记面结论, 世界断言归 T09 恒等与 T13 既有钉, 此处不重复 */
});

/* ============ 段 7 建场四件(§B.3 共同验收) ============ */

test('T-FOR-14 建场① 红: 160² 差分 ⊆ 本票申报足迹(六矩形)且差异非空', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const rects = t14.footprintRects(O160);
  const diff = diffCells(newW, oldW.cells(), newW.cells());
  const outside = diff.filter(([x, y, z]) => !t14.inRects(rects, x, y, z));
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob 同改): Node 24 的 deepStrictEqual(大数组, 空数组字面量)
      失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB), 样本与总数已在消息里 */
  assert.strictEqual(outside.length, 0,
      '160² 差异格 ⊆ 申报足迹: 足迹外=' + outside.slice(0, 8).map((c) => c.join(',')).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length : '') + '(实差 ' + diff.length + ' 格)');
  assert.ok(diff.length >= 1, '差异非空(本票实体化落地, 重定基线有据, 快照锁有牙)');
});

test('T-FOR-14 建场①③: 480² 对 D3 锚差分为空〔锁〕+ 对票前锚差异非空 + 耗时 ≤1.5x(读数进回执)', () => {
  /* 〔D1-impl-2 一次性重定基线〕原「480² 差分 ⊆ 申报足迹 ∪ T16 簇足迹 ∪ 远圈回撤形态」对 T14_BASE 的
     差分在 D1 后实差 172,675 格 / 足迹外 143,926 格(林相/地形/松叶全域面)——差分改对 T14_BASE_D3
     归零 = 零变化锁; 「差异非空」(全组含带档两组生成)与建场③ 耗时仍对票前锚 T14_BASE。
     〔改造 D3 推进〕锚由 d10a3f1 前滚到 82b55c4(迁巢 + 保留区让树, 重定前实差 22,120 格), 判据不动。 */
  const oldW = worldFor(480, true);
  const baseW = worldFor(480, T14_BASE_D3);
  const newW = worldFor(480, false);
  const diff = diffCells(newW, baseW.cells(), newW.cells());
  assert.strictEqual(diff.length, 0,
      '480² 对 D3 锚(' + T14_BASE_D3.slice(0, 7) + ')差分为空(零变化锁): ' +
      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
  assert.ok(diffCells(newW, oldW.cells(), newW.cells()).length >= 1,
      '480² 对票前锚(T14_BASE)差异非空(全组含带档两组生成)');
  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③, 基线 = 票前锚 T14_BASE): old=' + oldW.ms +
      'ms new=' + newW.ms + 'ms');
});

test('T-FOR-14 建场②: 160/240/320/480 四档建场越界写哨兵零命中', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = worldFor(size, false);
    assert.strictEqual(w.oob().length, 0, size + '² 越界写哨兵零命中');
  }
});

test('T-FOR-14 建场④: 湖垂柳世界过真清扫器 CascadeCore.cascadeSweep 零移除', () => {
  const w = worldFor(160, false);
  const blocks = {};
  for (const k of Object.keys(w.run('BLOCKS'))) {
    const b = w.run('BLOCKS[' + k + ']');
    const nb = {};
    if (b.fell) nb.fell = true;
    if (b.thin != null) nb.thin = b.thin;
    if (b.fall) nb.fall = true;
    if (b.solid === false) nb.solid = false;
    if (b.need) nb.need = {id: b.need.id, dist: b.need.dist};
    blocks[+k] = nb;
  }
  const policy = CascadeLib.mkPolicy(blocks);
  const W = w.W;
  const H = w.H;
  const D = w.D;
  const snap = Buffer.from(w.cells());
  const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
    0 : snap[(y * D + z) * W + x];
  const write = (x, y, z, id) => {
    snap[(y * D + z) * W + x] = id;
  };
  const removed = CascadeLib.cascadeSweep(read, write, policy, W, H, D);
  assert.strictEqual(removed.length, 0,
      '真清扫器零移除(垂柳叶距立柱 <=2 有依; 本票全部树叶件过扫; 建场④)');
});
test('T-FOR-14 钉 d: 本票建场确定性(两次 160² 建场哈希逐字一致)', () => {
  const a = mkSizedWorld({size: 160});
  a.build('home');
  const b = mkSizedWorld({size: 160});
  b.build('home');
  assert.strictEqual(a.hash(), b.hash(), '两次 160² 建场 sha256 一致(零随机红线)');
});
