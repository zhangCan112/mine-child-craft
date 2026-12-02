'use strict';
/* ============================================================
   T-FOR-16 成簇野林 + 桦树 · 建场集成面 — node --test (零依赖)
   ------------------------------------------------------------
   票面: impl-plan §B.3 T-FOR-16(9 簇簇清单带盐值与建场, K-20 排除;
   ADV_NEWLAND.tree.far 0.0008 到 0.0004; advTreeBlocked 接簇;
   SceneKit.tree 可选 ids; config 两行; 图集 3 格; E-3 文档一行)。
   规格权威: 主稿 R-15/§3.2/§3.7.1/§3.7.2/§5.3/E-3/E-14;
   N 稿 N-M03/F.1/F.2; S 稿 G.2; GLOSSARY 树家族词条。
   坐标书写 = 内容坐标(世界 480 = 内容 + o), 规格表单源
   test/helpers/t16-spec-tables.js。
   建场四件(§B.3 共同验收): ① 差分 ⊆ 本票申报足迹(160 零影响锁 +
   240/320/480 回撤域判据 + 480 簇足迹); ② 越界写哨兵零命中(四档);
   ③ 480² 耗时 ≤1.5x; ④ 真清扫器 CascadeCore.cascadeSweep 零移除。
   红因: 本文件主体断言对实体化缺席为红(ERR_ASSERTION, 零
   ReferenceError — 对缺席符号一律 typeof 探针先行); 少数零影响锁
   (160 差分空/再生接口/K-20 排除)绿前即绿, 头注逐条标明〔锁〕。
   门 armed 注记(T-FOR-08 教训): 簇建场与 advTreeBlocked 接簇的门
   = 480 生产档(advOnlyProdTier); 门 armed 面 = 480 簇内判据 true +
   簇盘内散布橡树让位(散布先跑被域拒); 门未武装面 = 240/320 差分
   收紧判据「回撤格不得落簇域(簇域按该档平移坐标计)」, 档位误
   armed 即红; 160 全域零影响锁兜底。
   口径裁决(红方, 施工基线 = 集成 tip 515b3f6, 2026-12-01):
   · 9 簇收窄 8 簇: 票面验收项明文「K 稿 K-20 巨橡是 P1, 不进本票」
     — K-20 簇(心世界 (184,298))不进清单不建场, K20_DEFERRED 锚
     零树干锁面防扩票; 主稿 P0-9「9 簇建场」与 K-20 P1 行的出入
     列完工回执请示项。
   · S 簇盐: S 稿 F.5 盐表(9301~9334)未给簇盐, 按主稿 §5.3 S 段
     顺延定 9341~9344; N 簇盐 9221~9224 是 N 稿 F.1 规格明文。
   · 树线(桦线/松线纬度散布带)是 N-M03 的 P1 段(树线密度回填),
     票面未列, 不进本票(N 稿 F.1 下半节)。
   · 「advTreeSpots 对簇内格返回真」按布尔判据面落 = advTreeBlocked
     接簇(簇域返回真); 簇格不入 advTreeSpots 核区清单(再生接口留
     T-FOR-27/R-08, 砍后不回长是设计明文)。
   · 巨树几何按主稿 §3.7.1/§3.7.2 + N/S 稿组合钉: 2x2 干/三层冠/
     冠顶块 <=37(站位 <=38)/巨橡与巨桦 1 格级绕干螺旋台阶+冠顶
     平台/巨松三层锥冠无台阶/K-20 蓝图数字(N-K14 114 片)不适用。
   · 巨树护沿: 主稿 J.3 #29 木栅栏护沿是 K-20 专条(P1); N/S 巨树
     规格无护沿行, 本票不建不钉(N/S 冠顶落差约 13 格的 R-G12 口径
     列完工回执请示项)。
   · 簇建场序位: 植被段内新区散布(advPlantNewlandTrees)之前 —
     簇先立, 散布经接簇判据让位盘内(advBuildPineGrove「圈内橡树
     已被避让判据排除」同法); 480 差分的回撤面只有密度槽效应。
   红方修测(2026-12-01, 绿方打回六条裁决后; 裁决记录随完工回执):
   · 修: 建场①回撤判据改「根干柱带归属」(±2 邻域旧世界干柱列
     band=far, 冠 rad2 溢进近带格按柱带归属 — 原逐格 band 判据把
     冠溢格误标 bad); K-20 排除锚改「域内干锚新旧全等」(原「零树干」
     隐含清除既有近圈树, 违反核区与近圈不动红线); 接簇盘外对照改
     「与旧世界基线同值」(原固定 false 撞既有禁区); E-14 帽叶断言
     对齐单列扫描面(恰 1); 簇约束 helpers 世界坐标表直比(原 +o
     系统性单位错, S-06 界恒假/其余恒真假混布)。
   · 驳回: 巨树台阶链长 chain>=gt.h 不可满足之说 — 冠窗无叶两层
     (T-2/T-3)在干段, 台阶叶可放, 链窗 gt.h+1 层可全有步(台阶叶
     即叶, leafAt 认), 几何自由度充足; 台阶铺满是实现裁量点。
   红方复裁(2026-12-01, 绿方返工二轮打回): 上条驳回作废 — 绿方
     层账证明成立, 驳回时的冠窗边界核算有误(原冠窗扫 crownTop..
     crownTop-4 共 5 层, 「干顶-2/-3」恰在窗界内, 与链窗重叠,
     台阶叶进窗即破「恰 3 层」, 两断言数学互斥; 绿方两轮证明均对,
     修法施工实证链绿后红位移冠断言)。复裁: 冠窗收窄为干顶上方
     连续三层(crownTop..crownTop-2), 台阶叶在窗界外不计冠叶层,
     三层冠语义由冠窗全叶+冠顶平台+台阶链+清扫器 need 四件共证。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const t16 = require('./helpers/t16-spec-tables.js');

const ROOT = path.join(__dirname, '..');
/* 差分基线: 〔改造 D1 · 一次性重定基线〕锚由 T-FOR-16 的 ae02bef 前滚到 D1 施工前的
   0fa93cf(A1 入库态 = 集成 tip): 新世界 = 该锚 + D1 实现面, 差分归纯 D1(主稿 §7.1 #17
   口径: 本批设计变更覆盖旧基线, 后续票以 D1 落地后的世界为新基线)。钉死静态 hash —
   红方修测 2026-12-01: 原动态 rev-parse(feat/forest-redesign) 是活锚, 建场泳道多票合并期
   集成 tip 演进会让旧世界源码跨进程漂移, 教训 = 红测差分锚一律静态钉死(T15_BASE
   先例); 锚随票前滚取「本票 merge 的集成侧父」, 合并时由经理按合并态统一前滚。 */
const T16_BASE = '0fa93cfad7fe7948f544da5fbccdae7825fea4c4';
/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕D3 零变化锁专用锚 = D3 迁巢提交 82b55c4(步骤 5a 旧址压平圆
    保留, 源改终态): D3 重定 = 黑巢迁西野南麓 (66,262) + K-10/K-11 迁位 + 前庭 480 布局 + 保留区 25 条让树
    185 棵 + K-09 换池。T16_BASE 不动(不整文件换锚): 160/240/320² 为空锁、480²「差分 ⊆ D1 足迹 ∪ D3 旧址盘」
    足迹判据、37 橡逐棵 / 带内零树干 / 建场③ 耗时照旧对 T16_BASE; 另立 480² 对 T16_BASE_D3 零变化锁。 */
/* 〔D3-impl-2 推进(2026-12-02)〕锚由 D3 迁巢提交 82b55c4 前滚到 K-09 迁位落地源改终态 863ad46(K-09 终址方案 C 丘心
   (304,206) + 西南朝向院布局 + K09-yard / 锥随址迁移 + K11-s-door 裁短 + T15 路床格新区禁树(裁决①, 生产档));
   重定前对 82b55c4 实差 2716 格(① 落地前七文件同读) / 2623 格(① 落地后 paths-build 实读, 余六文件同机制同量级)。判据不动
   (差分为空); T16_BASE 不整文件换锚: 160/240/320² 空锁 · 37 橡逐棵 / 带内零树干 / 建场③ 耗时照旧。 */
const T16_BASE_D3 = '863ad468c352c9a0bb33414c7418213ae463e5c9';
const ADV_GROUND = 24;

/* ============ 世界缓存(同文件顺序执行, 惰性建一次) ============ */
const WORLDS = {};
function worldFor(size, old) {/* old: true = 票前锚 T16_BASE | 锚 hash 串(D3 锚) */
  const base = typeof old === 'string' ? old : T16_BASE;
  const key = size + (old ? 'o' + base.slice(0, 7) : 'n');
  if (!WORLDS[key]) {
    const opts = {size};
    if (old) {
      opts.sources = {
        'js/adventure-core.js': execSync('git show ' + base + ':js/adventure-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
        'js/config.js': execSync('git show ' + base + ':js/config.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
        'js/scene-kit.js': execSync('git show ' + base + ':js/scene-kit.js',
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
      out.push([x, y, z, a[i], b[i]]);
    }
  }
  return out;
}

/* 〔改造 D1 · 重定基线〕原「远圈密度回撤判据」(groveDomainAt/makeRetractJudge)与
   「盒域干锚清单」(trunkColsInBox)随基线前滚退役: 差分锚 = D1 施工前, 240/320 差分
   为空、480 差分归 D1 足迹(见建场① 四件); 回撤语义不再是本文件的判据面。 */

/* ============ config 两行(N 稿 F.2 B-N01/B-N02) ============ */
test('T-FOR-16 config: B_BIRCH_LOG=98 与 B_BIRCH_LEAVES=99 逐字段 + 树叶 7 行零改动', () => {
  const w = worldFor(160, false);
  const ids = w.run('(function(){ return {' +
      'logId: (typeof B_BIRCH_LOG === "number") ? B_BIRCH_LOG : null,' +
      'leafId: (typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : null}; })()');
  assert.strictEqual(ids.logId, 98, 'B_BIRCH_LOG 常量在册且 = 98(号段 97 后顺延, N 稿 F.2)');
  assert.strictEqual(ids.leafId, 99, 'B_BIRCH_LEAVES 常量在册且 = 99');
  const rows = w.run('(function(){ return {' +
      'log: (typeof B_BIRCH_LOG === "number") ? JSON.parse(JSON.stringify(BLOCKS[B_BIRCH_LOG])) : null,' +
      'leaf: (typeof B_BIRCH_LEAVES === "number") ? JSON.parse(JSON.stringify(BLOCKS[B_BIRCH_LEAVES])) : null,' +
      'leaf7: JSON.parse(JSON.stringify(BLOCKS[7]))}; })()');
  assert.ok(rows.log, '白桦木行在册(实体化缺席即红)');
  assert.strictEqual(rows.log.name, '白桦木', '白桦木 name(N 稿 F.2)');
  assert.deepStrictEqual(rows.log.top, [0.91, 0.87, 0.74], '白桦木 top 浅黄白(内里 #E8DEBD)');
  assert.deepStrictEqual(rows.log.bottom, [0.91, 0.87, 0.74], '白桦木 bottom 同 top');
  assert.deepStrictEqual(rows.log.side, [0.851, 0.835, 0.788], '白桦木 side 贴图底色锚定(皮底 #D9D5C9)');
  assert.strictEqual(rows.log.hard, 2.0, '白桦木 hard 2.0(与木头 5 逐字段同口径)');
  assert.strictEqual(rows.log.tool, 'axe', '白桦木 tool axe');
  assert.strictEqual(rows.log.tier, 0, '白桦木 tier 0');
  assert.deepStrictEqual(rows.log.drop, [['log', 1, 0]], '白桦木 drop=log 零新物品');
  assert.ok(rows.leaf, '白桦叶行在册(实体化缺席即红)');
  assert.strictEqual(rows.leaf.name, '白桦叶', '白桦叶 name(N 稿 F.2)');
  assert.deepStrictEqual(rows.leaf.all, [0.416, 0.639, 0.227], '白桦叶 all 桦叶格底色 #6AA33A');
  assert.strictEqual(rows.leaf.hard, 0.2, '白桦叶 hard 0.2(对齐树叶 7)');
  assert.strictEqual(rows.leaf.tool, 'shears', '白桦叶 tool shears');
  assert.strictEqual(rows.leaf.tier, 0, '白桦叶 tier 0');
  assert.deepStrictEqual(rows.leaf.drop, rows.leaf7.drop, '白桦叶 drop 同树叶 7 表');
  assert.deepStrictEqual(rows.leaf.shearDrop, rows.leaf7.shearDrop, '白桦叶 shearDrop 同树叶 7 表');
  assert.deepStrictEqual(rows.leaf.need, {id: 98, dist: 4},
      '白桦叶 need {id: B_BIRCH_LOG, dist: 4}(树倒随冠消散, F.2 核心字段)');
  assert.strictEqual(rows.leaf7.need.id, 5, '树叶 7 行零改动(need 不变)');
  assert.deepStrictEqual(rows.leaf7.drop,
      [['sapling', 0, 0.12], ['apple', 0, 0.04], ['stick', 0, 0.08]], '树叶 7 drop 表零改动');
});

/* ============ 图集 layout 接线(A1 只供格不接线, 接线归本票) ============ */
test('T-FOR-16 图集接线: layout 98=桦侧/桦顶 99=桦叶格 + count 85(A1 四格+A1 续水面三格+A3 松叶格在册, 本票零新格)', () => {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'shape-core.js', 'texture-atlas.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
  }
  const t = vm.runInContext('(function(){ return {' +
      'tiles: TextureAtlas.layout.tiles,' +
      'count: TextureAtlas.count,' +
      'logId: (typeof B_BIRCH_LOG === "number") ? B_BIRCH_LOG : null,' +
      'leafId: (typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : null,' +
      'paintW: 0}; })()', ctx);
  assert.strictEqual(t.logId, 98, 'config 白桦木在册(接线前置, 实体化缺席即红)');
  assert.strictEqual(t.leafId, 99, 'config 白桦叶在册');
  const e98 = t.tiles[98];
  assert.ok(e98, 'layout[98] 白桦木接线在册(A1 格 77/78 只供不接, 本票接)');
  assert.deepStrictEqual([e98.top, e98.side, e98.bottom], [78, 77, 78],
      '白桦木面映射: top/bottom=格 78(T-N02 桦木顶) side=格 77(T-N01 桦木侧)');
  assert.strictEqual(t.tiles[99], 79, 'layout[99] 白桦叶整格同图=格 79(T-N03)');
  assert.strictEqual(t.count, 85, 'count 85(A1 四格 77~80 + A1 续水面候选 81~83 + A3 松叶格 84 在册, 本票零新格)');
  const all = vm.runInContext('TextureAtlas.paintAll()', ctx);
  assert.strictEqual(all.pixels.length, 256 * 256 * 4, 'paintAll 全图像素缓冲照常(接线不破像素面)');
});

/* ============ 引擎牙 E-14: SceneKit.tree 第 6 参可选 ids ============ */
test('T-FOR-16 引擎牙 E-14: tree ids 注入干/叶换皮(几何逐格同构) + 缺省路径零改', () => {
  const ctx = vm.createContext({WORLD_W: 160, WORLD_D: 160, WORLD_H: 48,
    performance, console: {log() {}, warn() {}, error() {}}});
  for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'scene-kit.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
  }
  /* A = 缺省橡树(盐 7), B = ids 注入桦树(同盐同位基): B 与 A 逐格同构,
     仅 5 映射 98、7 映射 99(E-14: 引擎层只加几何, 换皮不换形) */
  const grab = (x, z) => vm.runInContext('(function(){ const out = [];' +
      ' for (let y = 20; y < 44; y++) { const b = getBlock(' + x + ', y, ' + z + ');' +
      ' if (b) out.push(y + ":" + b); } return out; })()', ctx);
  ctx.__probe = null;
  vm.runInContext('SceneKit.tree(80, 24, 80, 7);', ctx);
  const oak = grab(80, 80);
  vm.runInContext('(typeof SceneKit.tree === "function") &&' +
      ' SceneKit.tree(90, 24, 80, 7, undefined, {log: 98, leaf: 99});', ctx);
  const birch = grab(90, 80);
  const birchLogCells = birch.filter((s) => s.endsWith(':98'));
  const birchLeafCells = birch.filter((s) => s.endsWith(':99'));
  assert.ok(birchLogCells.length >= 4,
      'ids 注入桦树干 = 98(实体化缺席即红: 第 6 参被忽略则干为 5), 实 ' +
      birchLogCells.length + ' 格');
  /* 干列帽叶恰 1 格(单列扫描面; SceneKit.tree 同列唯一冠顶帽), 换皮生效
     的最小证 — 换皮不换形由下方 mapped 同构主牙承担(红方修测 2026-12-01:
     原阈值 5 与单列扫描面错配) */
  assert.strictEqual(birchLeafCells.length, 1,
      'ids 注入桦树干列帽叶 = 99, 实 ' + birchLeafCells.length + ' 格');
  const mapped = birch.map((s) => s.replace(':98', ':5').replace(':99', ':7'));
  assert.deepStrictEqual(mapped, oak,
      '换皮不换形: 桦树格面 98/99 回映射后与同盐橡树逐格全等(E-14 引擎只加几何)');
  /* 缺省路径逐字节不变: 与 BASE 版 scene-kit 同盐同位缺省树逐格全等
     (旧版源码独立 vm; 红方修测 2026-12-01: 原形用不同坐标两棵树互比,
     缺省 hashRand 干高 5 与 6 不同位不同形, 是红测自错) */
  const baseCtx = vm.createContext({WORLD_W: 160, WORLD_D: 160, WORLD_H: 48,
    performance, console: {log() {}, warn() {}, error() {}}});
  for (const f of ['config.js', 'shape-core.js', 'voxel.js',
    'scene-kit.js']) {
    const src = f === 'scene-kit.js' ?
        execSync('git show ' + T16_BASE + ':js/scene-kit.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8') :
        fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
    vm.runInContext(src, baseCtx, {filename: f});
  }
  vm.runInContext('SceneKit.tree(80, 24, 80, 7);', baseCtx);
  const legacy = JSON.parse(JSON.stringify(vm.runInContext(
      '(function(){ const out = []; for (let y = 20; y < 44; y++) {' +
      ' const b = getBlock(80, y, 80); if (b) out.push(y + ":" + b); }' +
      ' return out; })()', baseCtx)));
  /* 跨 vm 域产物 JSON 往返(conventions §7.1-1): 两域 Array 原型不同,
     deepStrictEqual 直比会误红 — 红方修测 2026-12-01 */
  assert.deepStrictEqual(JSON.parse(JSON.stringify(oak)), legacy,
      '缺省调用与 BASE 版 scene-kit 同盐同位逐格全等(缺省路径逐字节不变)');
});

/* ============ 簇清单(R-15: 簇清单带盐值) ============ */
test('T-FOR-16 簇清单: 18 行对规格单源逐字段(心/半径/盐/构成; K-20 排除; D1 +10 行)', () => {
  const w = worldFor(480, false);
  const rows = w.run('(function(){' +
      ' if (typeof ADV_GROVES === "undefined") return null;' +
      ' return JSON.parse(JSON.stringify(ADV_GROVES)); })()');
  assert.ok(Array.isArray(rows), '簇清单 ADV_GROVES 在册(实体化缺席即红)');
  assert.strictEqual(rows.length, 18,
      '18 簇在册(原 8 簇 + 改造 D1 §2.3 K 两翼与内部 10 簇; K-20 是 P1 不进本票)');
  for (let i = 0; i < t16.GROVES.length; i++) {
    const want = t16.GROVES[i];
    const got = rows[i];
    assert.ok(got, '簇 ' + want.id + ' 行在册');
    assert.strictEqual(got.id, want.id, '簇 ' + want.id + ' id');
    assert.strictEqual(got.part, want.part, '簇 ' + want.id + ' 分区');
    assert.strictEqual(got.cx, want.cx, '簇 ' + want.id + ' 心内容 x(世界 ' + (want.cx + 160) + ')');
    assert.strictEqual(got.cz, want.cz, '簇 ' + want.id + ' 心内容 z(世界 ' + (want.cz + 160) + ')');
    assert.strictEqual(got.r, want.r, '簇 ' + want.id + ' 半径');
    assert.strictEqual(got.salt, want.salt, '簇 ' + want.id + ' 盐(N 稿明文/S 段顺延/D1 9231~9234、9345~9347、9121~9123)');
    assert.deepStrictEqual(got.quota, want.quota, '簇 ' + want.id + ' 构成配额');
    /* 〔改造 D1 §2.3〕配额按行读: 含 giant* 的簇合计 32(含 1 棵巨树); r ≤7 小簇 14~20 无巨树 */
    const total = t16.quotaTotal(want.quota);
    if (t16.hasGiant(want.quota)) {
      assert.strictEqual(total, 32,
          '簇 ' + want.id + ' 合计 32 棵(FR-GROVE-TREES 含 1 棵巨树)');
    } else {
      assert.ok(total >= 14 && total <= 20,
          '簇 ' + want.id + ' 无巨树小簇合计 14~20 棵(D1 §7 ⑧), 实 ' + total);
      assert.ok(want.r <= 7, '簇 ' + want.id + ' 无巨树小簇半径 ≤7, 实 ' + want.r);
    }
  }
  /* 盐唯一性: 18 簇盐互不相撞, 且不撞既有 7001/7002 与 D1 树种盐 */
  const salts = rows.map((r) => r.salt);
  assert.strictEqual(new Set(salts).size, salts.length, '18 簇盐互不相撞');
});

/* ============ 密度槽回填(R-15: ADV_NEWLAND.tree.far) ============ */
test('T-FOR-16 密度槽回填: ADV_NEWLAND.tree.far = 0.0004(FR-TREE-FAR-P, 近圈不动)', () => {
  const w = worldFor(480, false);
  const slot = w.run('ADV_NEWLAND.tree');
  assert.ok(slot, '密度槽在册');
  assert.strictEqual(slot.far, 0.0004, '远圈橡树散布密度 0.0008 回填 0.0004(主稿 #16/DENS-F)');
  assert.strictEqual(slot.near, 0.0044, '近圈密度不动(WA-2 定稿) ');
});

/* ============ 接簇判据(advTreeBlocked 接簇; 门 armed=480) ============ */
test('T-FOR-16 接簇 armed(门注记: 门 armed = 480 生产档): 簇内判据真 + 盘外近邻与基线同值', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  let armed = 0;
  for (const g of t16.GROVES) {
    /* 盘内三点样本(心/东缘内/西南内), 世界坐标 */
    const samples = [[g.cx, g.cz], [g.cx + g.r - 1, g.cz], [g.cx - 2, g.cz + g.r - 2]];
    for (const [cx, cz] of samples) {
      const wx = cx + o.x;
      const wz = cz + o.z;
      const v = w.run('advTreeBlocked(' + wx + ',' + wz + ')');
      assert.strictEqual(v, true,
          g.id + ' 簇内样本 (' + wx + ',' + wz + ') 接簇判据必须为真' +
          '(门 armed=480; 接簇缺席即红)');
      armed++;
    }
    /* 盘外近邻对照(r+4 正北): 与旧世界基线同值(接簇不改变域外判据;
       基线可为 true — 既有禁区(南池等)格照旧, 误伤扩域才是红;
       红方修测 2026-12-01: 原固定 false 对照撞既有禁区)。
       〔改造 D3 推进〕D3 §7 保留区条目(owner 'D3')是新登记的既有禁区, 与接簇无关: G-K1 对照格
       (172,175) 落 K11-yard 圆 ((168,160) r18, 距 15.5), 基线 false → 现 true 属保留区让树,
       不是簇盘误伤扩域——新值为真且命中 D3 条目即放行, 其余差分照旧红。 */
    const ox = g.cx + o.x;
    const oz = g.cz - g.r - 4 + o.z;
    if (oz > 24 && oz < w.D - 24 && ox > 24 && ox < w.W - 24) {
      const base = oldW.run('advTreeBlocked(' + ox + ',' + oz + ')');
      const v = w.run('advTreeBlocked(' + ox + ',' + oz + ')');
      const d3Keep = v && !base ?
          w.run('(() => { const k = advKeepoutHit(' + ox + ',' + oz + ', "tree", "core");' +
              ' return k ? k.owner : null; })()') : null;
      assert.ok(v === base || d3Keep === 'D3',
          g.id + ' 盘外近邻 (' + ox + ',' + oz + ') 判据须与基线同值(' +
          '基线 ' + base + ', 现 ' + v + (d3Keep ? ', 命中 D3 保留区 ' + d3Keep : '') +
          '; 申报域=盘 r, 不得误伤扩域)');
    }
  }
  assert.ok(armed >= 24, 'armed 断言面有牙(实查 ' + armed + ' 样本)');
});

/* ============ 建场① 差分 ============ */
/* 〔改造 D1 · 一次性重定基线〕差分锚由 T-FOR-16 的 ae02bef 前滚到 D1 施工前的
   0fa93cf(A1 入库态): 新世界 = 该锚 + D1 实现面, 差分归纯 D1(主稿 §7.1 #17 口径:
   本批设计变更覆盖旧基线, 后续票以 D1 落地后的世界为新基线)。
   D1 足迹(480²): 新区(非核非带) ±2 格冠溢包络 ∪ 地形件影响域(16 圆 r+40:
   16 格渐变带 + 控制格对角邻域 16√2 取整); 核区树清单 37 棵逐棵不动; 带内零树干差分。 */
/* D1 足迹判据(宿主域闭包; vm 域产物经 run 只回 JSON 值, 函数面不可跨域):
   新区(非核非带, 建场循环域 [2, W−2)²) ±2 格冠溢包络 ∪ 地形件影响域(16 圆 r+40) */
function d1FootprintFn(w, o) {
  const lf = w.run('JSON.parse(JSON.stringify(ADV_FLATS.filter((f) => f.only480 && f.base !== undefined)))');
  const g = w.run('ADV_EDGE_GEOM');
  const W = w.W; const D = w.D;
  const newland = (x, z) => x >= 2 && x < W - 2 && z >= 2 && z < D - 2 &&
      !(x >= 32 + o.x && x < 128 + o.x && z >= 24 + o.z && z < 128 + o.z) &&
      !(z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1);
  return function inD1(x, z) {
    for (const f of lf) if (Math.hypot(x - f.cx, z - f.cz) < f.r + 40) return true;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) if (newland(x + dx, z + dz)) return true;
    }
    return false;
  };
}
/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕D3 足迹判据(照 D1 同法; 中心随 advNestReloc 单一权威派生,
    半径全是规格已登记几何, 不另发明系数)。巢穴迁位(D3 §2.3 新址 / §1.8 旧址 / §7 保留区)落进 D1 足迹外
    的两面(重定前足迹外 30 格 + 核区树干差分 4 格, 全部归因见下):
    · 旧址盘 inD3Old: 迁位巢旧址 = ADV_NESTS[i] 现址 − ADV_NEST_RELOC480[i](与 adventure-core
      advNestOldSites 同源; 增量零的行无旧址)。普通巢 r8 = 步骤 5a 保留
      的旧址压平圆(地面留、丘体撤 → K-10 旧址 (256,196) 丘体 23 格差分: 土/苔石 21 格 → 空气, 丘脚 2 格
      草丛 40 露出/新生; K-11 旧址 (180,176) 落 D1 新区包络内, 无足迹外格); 黑巢 r20 = D3 §7 K04-den-yard
      同款(丘 r5 + 前庭 r12 + pad; §1.8 旧址回自然地面 + 旧前庭件随迁撤走 → 路标石 2 格(圆石 4 + 石英 17)
      + 弹坑/灯柱圆石 5 格 + 茧横躺原木 2 格)。
      〔D3-impl-2〕K-09 旧址 (204,220) 是地窖型巢: 压平圆 r8 ∪ 后阶梯隧道 + 后坡口路标石矩形
      [锚−1,锚+7] × [锚−14,锚+2](k-core advBuildK09 开发档拓扑; 苔石环 + 院件 + 隧道 + 巢心腔全撤,
      约 220 格; 与 size-tiers W1c-02b 迁位豁免同口径)。
    · 新址影响圈 inD3New: 迁位巢新址压平圆 r+40(与 D1 地形件影响域同口径; 高度场实际影响 r+32)
      ——K-12 松 (287,189) 离新 K-10 (288,158) 31 格, 被渐变带抬 1 格(坡地件随地表写), 属申报面;
      〔D3-impl-2〕K-12 松 (288,191) 离新 K-09 (304,206) 22 格, 同款抬 1 格(基座 y23→24, 裁定登记接受)。
    480² 差分判据改「⊆ D1 足迹 ∪ D3 旧址盘」; 核区树干差分豁免加 D3 旧址盘 ∪ 新址影响圈。 */
const D3_DEN_ROW = 3; /* ADV_NESTS 行下标: 0..2 普通巢(近/中/远) · 3 黑巢(D3 RELOC480 增量表同行下标) */
function d3FootprintFn(w) {
  const nests = w.run('JSON.parse(JSON.stringify(ADV_NESTS.slice(0, 4).map((n) => [n.x, n.z])))');
  const reloc = w.run('JSON.parse(JSON.stringify([0, 1, 2, 3].map((i) => advNestReloc(i))))');
  const flats = w.run('JSON.parse(JSON.stringify(ADV_FLATS.map((f) => [f.cx, f.cz, f.r])))');
  const old = [];
  const news = [];
  for (let i = 0; i < 4; i++) {
    if (!reloc[i][0] && !reloc[i][1]) continue; /* 增量零的行(开发档四行皆零)无旧址无新址 */
    const fr = flats.find((f) => f[0] === nests[i][0] && f[1] === nests[i][1]);
    assert.ok(fr, 'D3 新址压平圆在册(ADV_FLATS 行心 = ADV_NESTS[' + i + '] 现址): r 取表值, 不另给');
    old.push({x: nests[i][0] - reloc[i][0], z: nests[i][1] - reloc[i][1], r: i === D3_DEN_ROW ? 20 : 8,
      /* 〔D3-impl-2〕K-09(下标 0)是地窖型巢: 旧址足印另有后阶梯隧道 + 后坡口路标石矩形(世界坐标,
         k-core advBuildK09 开发档拓扑 掏腔 x∈[锚−1,锚+7]×z∈[锚−14,锚+2]; 与 size-tiers W1c-02b 迁位豁免同口径) */
      rect: i === 0 ? [nests[i][0] - reloc[i][0] - 1, nests[i][0] - reloc[i][0] + 7,
        nests[i][1] - reloc[i][1] - 14, nests[i][1] - reloc[i][1] + 2] : null});
    news.push({x: nests[i][0], z: nests[i][1], r: fr[2] + 40});
  }
  return {
    old,
    news,
    inOld: (x, z) => old.some((s) => Math.hypot(x - s.x, z - s.z) <= s.r ||
        (s.rect && x >= s.rect[0] && x <= s.rect[1] && z >= s.rect[2] && z <= s.rect[3])),
    inNew: (x, z) => news.some((s) => Math.hypot(x - s.x, z - s.z) < s.r),
  };
}
function inGroveRect(o, x, z, pad) {
  return t16.GROVES.some((g) => Math.hypot(x - (g.cx + o.x), z - (g.cz + o.z)) <= g.r + (pad || 0));
}

test('T-FOR-16 建场①〔锁〕: 160² 差分为空(D1 全部改动 160² 零效应: 簇/地形件 only480, 新区无格)', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const diff = diffCells(newW, oldW.cells(), newW.cells());
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件各 deepStrictEqual(清单, 空数组字面量) 同改):
      Node 24 的失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB), 样本与总数已在消息里 */
  assert.strictEqual(diff.length, 0,
      '160² 建场逐字节不变(D1 重定基线后锚 = D1 前, 差分须为空; SNAP_160 七场景锁同义): ' +
      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
});

test('T-FOR-16 建场①〔锁〕: 320² 差分为空(开发档逐字节不变是 D1 红线: 环带表/树种/林带只武装生产档)', () => {
  const oldW = worldFor(320, true);
  const newW = worldFor(320, false);
  const diff = diffCells(newW, oldW.cells(), newW.cells());
  assert.strictEqual(diff.length, 0,
      '320² 建场逐字节不变(D1 重定基线后锚 = D1 前; 原「远圈回撤域」判据随基线前滚退役): ' +
      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
});

test('T-FOR-16 建场①〔锁〕: 240² 差分为空(非对齐偏移档同判据, 开发档逐字节不变)', () => {
  const oldW = worldFor(240, true);
  const newW = worldFor(240, false);
  const diff = diffCells(newW, oldW.cells(), newW.cells());
  assert.strictEqual(diff.length, 0,
      '240² 建场逐字节不变(D1 重定基线后锚 = D1 前): ' +
      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
});

test('T-FOR-16 建场①: 480² 差分 ⊆ D1 足迹 ∪ D3 旧址盘 + 核区 37 棵逐棵不动 + 带内零树干差分 + 核区树干差分只许落簇盘/D3 足迹 + 新簇足迹新增有牙', (t) => {
  const oldW = worldFor(480, true);
  const newW = worldFor(480, false);
  const o = newW.run('ADV_O');
  const rects = t16.footprintRects(o);
  const inD1 = d1FootprintFn(newW, o);
  /* 〔改造 D3 推进〕D3 足迹(旧址盘 + 新址影响圈, 判据与归因见 d3FootprintFn 注) */
  const d3 = d3FootprintFn(newW);
  const g = newW.run('ADV_EDGE_GEOM');
  const bufA = oldW.cells();
  const bufB = newW.cells();
  const diff = diffCells(newW, bufA, bufB);
  const at = (buf, x, y, z) => buf[(y * newW.D + z) * newW.W + x];
  /* 新簇足迹新增有牙: 原 8 簇之外的 10 簇盘包络内 0 → 非空 */
  const addedNew = diff.filter(([x, y, z]) => {
    if (!inGroveRect(o, x, z, 2) || !t16.inRects(rects, x, y, z)) return false;
    if (['G-N1', 'G-N2', 'G-N3', 'G-N4', 'G-S1', 'G-S2', 'G-S3', 'G-S4'].some((id) => {
      const gr = t16.GROVES.find((r) => r.id === id);
      return Math.hypot(x - (gr.cx + o.x), z - (gr.cz + o.z)) <= gr.r + 2;
    })) return false;
    return at(bufA, x, y, z) === 0 && at(bufB, x, y, z) !== 0;
  });
  assert.ok(addedNew.length > 1500,
      '480² 新增 10 簇足迹新增有牙(约 328 棵普通树 + 枯木 + 巨树), 实 ' + addedNew.length + ' 格');
  /* 足迹外零差分: D1 足迹 ∪ D3 旧址盘。D3 新址压平圆(ADV_FLATS 巢丘行无 only480/base)不进 D1
     地形件口径, 但新址本身落 D1 新区包络内; 其影响圈伸进核区矩形的面上差分仍按本段判(实测零格,
     只有 K-12 松随地表抬升——落在核矩形东缘 ±2 新区包络内, 并在下方树干段按新址影响圈记账) */
  const bad = [];
  let d3OldCells = 0;
  for (const [x, y, z] of diff) {
    if (inD1(x, z)) {
      continue;
    }
    if (d3.inOld(x, z)) {
      d3OldCells++;
      continue;
    }
    bad.push(x + ',' + y + ',' + z);
  }
  assert.strictEqual(bad.length, 0,
      '480² 差异格必须全部落在 D1 足迹(新区 ±2 冠溢 ∪ 地形件影响域)∪ D3 旧址盘内: ' +
      bad.slice(0, 8).join(' ') + (bad.length > 8 ? ' 等 ' + bad.length + ' 格' : ''));
  /* D3 旧址盘豁免有牙且不空转: 足迹外差分全部归址盘——K-10 旧址丘体 23 + 黑巢旧址前庭件 7 + 〔D3-impl-2〕
     K-09 旧址(地窖型巢: 苔石环 + 院件 + 后阶梯隧道 + 巢心腔回填, 实测约 220) = 250 量级; 250 以上即新增未申报面 */
  t.diagnostic('480² D3 旧址盘内差分 ' + d3OldCells + ' 格(K-10 丘体 23 + 黑巢前庭件 7 + K-09 地窖旧址 约 220)');
  assert.ok(d3OldCells > 0 && d3OldCells <= 260,
      'D3 旧址盘内差分应为丘体撤走 + 旧前庭件随迁撤走 + K-09 地窖旧址撤走的小量格数(实测 250 量级), 实 ' + d3OldCells);
  /* 核区树清单 37 棵逐棵不动(advTreeSpots 新旧全等) */
  const spotsOld = JSON.stringify(oldW.run('advTreeSpots()'));
  const spotsNew = JSON.stringify(newW.run('advTreeSpots()'));
  assert.strictEqual(spotsNew, spotsOld, '480² 核区树清单 advTreeSpots 新旧逐棵全等(核心橡树 37 棵不动)');
  assert.strictEqual(JSON.parse(spotsNew).length, 37, '核区活树 37 棵');
  /* 带内零树干差分; 核区矩形内树干差分只许落在簇盘(G-K2 盘缘与核矩形东缘交 2 列)
     〔改造 D3 推进〕或 D3 足迹: 旧址盘(黑巢旧址茧横躺原木 2 格撤走)/ 新址影响圈(K-12 松随新 K-10
     压平圈渐变带抬 1 格) */
  const isTrunk = (v) => v === 5 || v === 98;
  const bandTrunk = [];
  const coreTrunk = [];
  let coreTrunkD3 = 0;
  for (const [x, y, z] of diff) {
    const a = at(bufA, x, y, z); const b = at(bufB, x, y, z);
    if (!isTrunk(a) && !isTrunk(b)) continue;
    const inBand = z <= g.north.rect.z2 || z >= g.south.rect.z1 || x <= g.west.rect.x2 || x >= g.east.rect.x1;
    const inCore = newW.run('advInCore(' + x + ',' + z + ')');
    if (inBand) bandTrunk.push(x + ',' + y + ',' + z + ':' + a + '>' + b);
    else if (inCore && !inGroveRect(o, x, z, 0)) {
      if (d3.inOld(x, z) || d3.inNew(x, z)) coreTrunkD3++;
      else coreTrunk.push(x + ',' + y + ',' + z + ':' + a + '>' + b);
    }
  }
  assert.strictEqual(bandTrunk.length, 0, '480² 四带矩形内零树干差分(带内树由带建场件自管, D1 不碰): ' + bandTrunk.slice(0, 6).join(' '));
  assert.strictEqual(coreTrunk.length, 0, '480² 核区矩形内树干差分只许落在簇盘 / D3 足迹(核心橡树不动): ' + coreTrunk.slice(0, 6).join(' '));
  t.diagnostic('480² 核区 D3 足迹内树干差分 ' + coreTrunkD3 + ' 格(重定前 4 格: 茧原木 2 + K-12 松抬升 2)');
  assert.ok(coreTrunkD3 > 0 && coreTrunkD3 <= 8,
      'D3 足迹内核区树干差分应为茧原木撤走 + K-12 松抬升的小量格数(实测 4 量级), 实 ' + coreTrunkD3);
});

/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕D3 零变化锁: 480² 对 T16_BASE_D3(D3 迁巢提交 82b55c4)
    差分为空——后续票以 D3 落地后的世界为新基线(D1 续作 5692d14 六文件专用锚同口径); 旧世界覆盖面
    与 worldFor 同(adventure-core / config / scene-kit 三件取锚版, 其余件工作树现态 = 锚态)。 */
test('T-FOR-16 建场①〔锁〕: 480² 对 D3 锚差分为空(零变化锁)', () => {
  const baseW = worldFor(480, T16_BASE_D3);
  const newW = worldFor(480, false);
  const diff = diffCells(newW, baseW.cells(), newW.cells());
  assert.strictEqual(diff.length, 0,
      '480² 对 D3 锚(' + T16_BASE_D3.slice(0, 7) + ')差分为空(零变化锁): ' +
      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
});

/* ============ 簇锚扫描(配额/构成/枯木) ============ */
/* 盘内干锚: 干底格(id 5 或 98, 下方非干) + 向上连续干列; 返回
   {x, z, y, id, h}(世界坐标, h = 干列高; y 全域扫描 — 地表随高度场起伏,
   干底 = 地表顶 +1 不定) */
function trunkAnchors(w, g, o) {
  const out = [];
  const x1 = g.cx + o.x - g.r;
  const x2 = g.cx + o.x + g.r;
  const z1 = g.cz + o.z - g.r;
  const z2 = g.cz + o.z + g.r;
  for (let x = x1; x <= x2; x++) {
    for (let z = z1; z <= z2; z++) {
      if (Math.hypot(x - (g.cx + o.x), z - (g.cz + o.z)) > g.r) continue;
      for (let y = 20; y <= 45; y++) {
        const b = w.cell(x, y, z);
        const below = w.cell(x, y - 1, z);
        if ((b === 5 || b === 98) && below !== 5 && below !== 98) {
          let h = 0;
          while (w.cell(x, y + h, z) === b) h++;
          out.push({x, z, y, id: b, h});
        }
      }
    }
  }
  return out;
}

test('T-FOR-16 建场配额: 每簇 32 棵构成(N 桦/松/橡与 S 橡+枯木) + 枯木 3~5 高无冠', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const BIRCH_LEAF = w.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  /* 〔D1-impl-2 松叶接线〕树叶口径 = 橡 7 / 桦 99 / 松 B_PINE_LEAVES(松顶帽不再是 7) */
  const PINE_LEAF = w.run('(typeof B_PINE_LEAVES === "number") ? B_PINE_LEAVES : 101');
  const LEAF = new Set([7, BIRCH_LEAF, PINE_LEAF]);
  for (const g of t16.GROVES) {
    const anchors = trunkAnchors(w, g, o);
    const giants = anchors.filter((a) => a.h >= 10);
    const giantCols = new Set(giants);
    const oak = anchors.filter((a) => a.id === 5 && !giantCols.has(a));
    const birch = anchors.filter((a) => a.id === 98 && !giantCols.has(a));
    /* 枯木识别: 原木列高 3~5 且列顶(干顶上一格)无冠帽 — 橡/松的冠顶帽
       恰落在干顶上一格(SceneKit.tree 顶帽/pine 冠层), 枯木无冠即空 */
    const dead = oak.filter((a) => {
      const topY = a.y + a.h;
      return a.h >= 3 && a.h <= 5 && !LEAF.has(w.cell(a.x, topY, a.z));
    });
    const liveOak = oak.filter((a) => !dead.includes(a));
    assert.strictEqual(birch.length, (g.quota.birch || 0),
        g.id + ' 桦干锚数(干 id 98): 期望 ' + (g.quota.birch || 0) + ' 实 ' + birch.length);
    assert.strictEqual(liveOak.length, (g.quota.oak || 0) + (g.quota.pine || 0),
        g.id + ' 原木(5)普通树锚数(橡/松, 枯木与巨树列另计): 期望 ' +
        ((g.quota.oak || 0) + (g.quota.pine || 0)) + ' 实 ' + liveOak.length);
    assert.strictEqual(dead.length, (g.quota.deadwood || 0),
        g.id + ' 枯木锚数(干高 3~5 且干顶无冠): 期望 ' + (g.quota.deadwood || 0) +
        ' 实 ' + dead.length);
    assert.strictEqual(giants.length, t16.hasGiant(g.quota) ? 1 : 0,
        g.id + ' 巨树恰 ' + (t16.hasGiant(g.quota) ? 1 : 0) + ' 棵(干列高 >=10; D1 无巨树小簇 0): 实 ' + giants.length);
    /* G-N3 双树种种类面: 桦叶与松叶同在 */
    if (g.quota.birch && g.quota.pine) {
      let hasBirchLeaf = false;
      let hasOakLeaf = false;
      const x1 = g.cx + o.x - g.r;
      const x2 = g.cx + o.x + g.r;
      const z1 = g.cz + o.z - g.r;
      const z2 = g.cz + o.z + g.r;
      for (let x = x1; x <= x2 && !(hasBirchLeaf && hasOakLeaf); x++) {
        for (let z = z1; z <= z2; z++) {
          for (let y = ADV_GROUND + 4; y <= ADV_GROUND + 20; y++) {
            const b = w.cell(x, y, z);
            if (b === BIRCH_LEAF) hasBirchLeaf = true;
            if (b === 7 || b === PINE_LEAF) hasOakLeaf = true;
          }
        }
      }
      assert.ok(hasBirchLeaf, g.id + ' 混交簇桦叶在册(冠 id ' + BIRCH_LEAF + ')');
      assert.ok(hasOakLeaf, g.id + ' 混交簇松/橡叶(7 / 松叶 ' + PINE_LEAF + ')在册');
    }
  }
});

/* ============ 巨树牙(2x2 干/三层冠/冠顶 <=37/台阶与平台) ============ */
function giantOf(w, g, o) {
  const anchors = trunkAnchors(w, g, o);
  const tall = anchors.filter((a) => a.h >= 10);
  for (const a of tall) {
    const h = a.h;
    const is2x2 = w.cell(a.x + 1, a.y, a.z) === a.id && w.cell(a.x, a.y, a.z + 1) === a.id &&
        w.cell(a.x + 1, a.y, a.z + 1) === a.id &&
        w.cell(a.x + 1, a.y + h - 1, a.z) === a.id;
    if (is2x2) return {...a, id: a.id};
  }
  return null;
}

test('T-FOR-16 巨树牙: 每簇 2x2 干三层冠冠顶 <=37; 巨桦皮 98/99 巨橡 5/7 巨松 5/松叶; 台阶连冠顶平台', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const BIRCH_LEAF = w.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const PINE_LEAF = w.run('(typeof B_PINE_LEAVES === "number") ? B_PINE_LEAVES : 101'); /* 〔D1-impl-2〕 */
  const LEAF = new Set([7, BIRCH_LEAF, PINE_LEAF]);
  const BIRCH_LOG = w.run('(typeof B_BIRCH_LOG === "number") ? B_BIRCH_LOG : 98');
  let giantRows = 0;
  for (const g of t16.GROVES) {
    if (!t16.hasGiant(g.quota)) continue; /* 〔改造 D1〕巨树牙只对 quota 含 giant* 的行 */
    giantRows++;
    const gt = giantOf(w, g, o);
    assert.ok(gt, g.id + ' 巨树在册(2x2 干列高 >=10; 实体化缺席即红)');
    const wantSkin = g.quota.giantBirch ? [BIRCH_LOG, BIRCH_LEAF] :
        (g.quota.giantPine ? [5, PINE_LEAF] : [5, 7]); /* 巨松皮 = 原木 5 + 松叶(§6.1 #9) */
    assert.strictEqual(gt.id, wantSkin[0],
        g.id + ' 巨树干皮(巨桦=白桦木 ' + wantSkin[0] + '), 实 ' + gt.id);
    /* 冠顶高度门移至冠体段(maxLeafY <= 37, 站位 <=38 — 行为语义锚定) */
    /* 冠体与台阶链(行为语义共证, 红方复裁二稿 2026-12-01): 不锚干顶
       推导位, 锚实测最高叶层 — 三层冠 = maxLeafY..maxLeafY-2 连续有叶
       (冠体贴平台); 平台 = maxLeafY 层干轴 2x2 全叶(可站, 站位
       maxLeafY+1 <= 38); 台阶链 = 干底+1 起每层有绕干步(cd 1..3),
       相邻层步格切比 <=1, 顶阶入平台层 — 四件共证「三层冠+树干螺旋
       台阶上冠顶平台」(主稿 §3.7.1/§3.7.2 + S 稿 G.2)。冠窗绝对位
       两版操作化均与实现锚定错位(五层窗与台阶链互斥/三层干顶推导窗
       与实测冠形错位), 以行为语义定版。 */
    const ax = gt.x;
    const az = gt.z;
    const leafAt = (x, y, z) => {
      const b = w.cell(x, y, z);
      return LEAF.has(b);
    };
    /* 全树最高叶层(冠顶层, 盘域内扫描) */
    let maxLeafY = 0;
    for (let dx = -6; dx <= 6; dx++) {
      for (let dz = -6; dz <= 6; dz++) {
        for (let y = 20; y <= 42; y++) {
          if (leafAt(ax + dx, y, az + dz) && y > maxLeafY) maxLeafY = y;
        }
      }
    }
    assert.ok(maxLeafY >= gt.y + 3, g.id + ' 冠叶在册(最高叶层 y=' + maxLeafY + ')');
    assert.ok(maxLeafY <= 37,
        g.id + ' 冠顶块 y=' + maxLeafY + ' 必须 <= 37(冠顶站位 <=38)');
    /* 三层冠: 最高叶层起向下连续 3 层有叶 */
    let layers = 0;
    const crownIds = new Set();
    for (let y = maxLeafY; y >= maxLeafY - 2; y--) {
      let any = false;
      for (let dx = -4; dx <= 4; dx++) {
        for (let dz = -4; dz <= 4; dz++) {
          if (leafAt(ax + dx, y, az + dz)) {
            any = true;
            crownIds.add(w.cell(ax + dx, y, az + dz));
          }
        }
      }
      if (any) layers++;
    }
    assert.strictEqual(layers, 3,
        g.id + ' 巨树冠体三层连续(最高叶层起向下 3 层, 冠体贴平台), 实 ' + layers);
    for (const id of crownIds) {
      assert.ok(LEAF.has(id),
          g.id + ' 冠叶 id 合法(7 / ' + BIRCH_LEAF + ' / 松叶 ' + PINE_LEAF + '), 实 ' + id);
    }
    if (g.quota.giantPine) {
      /* 巨松锥冠收敛: 顶层 rad1(顶帽), 干 2x2, 无平台义务 */
      assert.ok(leafAt(ax, maxLeafY, az), g.id + ' 巨松顶层顶帽在册');
      assert.ok(crownIds.has(PINE_LEAF),
          g.id + ' 巨松冠叶 = 松叶皮 ' + PINE_LEAF + '(§6.1 #9 接线), 实 ' + [...crownIds].join('/'));
      continue;
    }
    /* 冠顶平台: 最高叶层干轴 2x2 全叶(实心可站, 站位 = maxLeafY+1) */
    assert.ok(leafAt(ax, maxLeafY, az) && leafAt(ax + 1, maxLeafY, az) &&
        leafAt(ax, maxLeafY, az + 1) && leafAt(ax + 1, maxLeafY, az + 1),
    g.id + ' 巨树冠顶平台: 最高叶层干轴 2x2 全叶(S 稿 G.2 树干螺旋台阶上冠顶平台)');
    /* 螺旋台阶: 干底到冠顶层每个 y 层存在绕干叶阶(切比雪夫距干轴 1..3),
       相邻层阶格水平相邻(1 格级), 链断即重计; 顶阶入平台层。
       〔改造 D1〕密林基质下盘缘巨树旁 1~3 格可有邻树冠叶同层同环带(邻树冠在
       巨树干段低层): 链长改「逐层动态规划取最长 1 格级连贯链」(存在性判据,
       链语义不变)——原按扫描序取首格会把邻树叶当首阶、在其冠顶处假断链 */
    let maxChain = 0;
    let prevLayer = [];
    for (let y = gt.y + 1; y <= maxLeafY; y++) {
      const layer = [];
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
          const cd = Math.max(Math.abs(dx + 0.5), Math.abs(dz + 0.5));
          if (cd < 1 || cd > 3) continue;
          if (!leafAt(ax + dx, y, az + dz)) continue;
          let len = 1;
          for (const p of prevLayer) {
            if (Math.abs(p[0] - dx) <= 1 && Math.abs(p[1] - dz) <= 1 && p[2] + 1 > len) len = p[2] + 1;
          }
          layer.push([dx, dz, len]);
          if (len > maxChain) maxChain = len;
        }
      }
      prevLayer = layer;
    }
    assert.ok(maxChain >= gt.h,
        g.id + ' 巨树螺旋台阶 1 格级连贯通(主稿 §3.7.2): 最长链 ' + maxChain +
        ' 须 >= 干高 ' + gt.h);
    assert.ok(prevLayer.length > 0, g.id + ' 台阶顶达冠顶层(平台连通)');
  }
  assert.strictEqual(giantRows, 15, '巨树牙覆盖 15 簇(18 簇减 3 个无巨树小簇; D1 §2.3)');
});

/* ============ 树只长在草上 + 簇内自管(散布让位, 门 armed 行为面) ============ */
test('T-FOR-16 簇内自管: 锚格地表顶块草皮 + 盘内零散布杂树(接簇让位行为面)', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  for (const g of t16.GROVES) {
    const anchors = trunkAnchors(w, g, o);
    assert.ok(anchors.length >= t16.anchorExpect(g.quota),
        g.id + ' 盘内锚有牙(期望 ' + t16.anchorExpect(g.quota) + ', D1 小簇 14~20; 配额测试主钉, 此处防串扰)');
    /* 只长草上: 干底下方顶块 = 草地 1(S 稿 G.2: 泥斑沙斑路床天然不长树) */
    for (const a of anchors) {
      assert.strictEqual(w.cell(a.x, a.y - 1, a.z), 1,
          g.id + ' 锚 (' + a.x + ',' + a.z + ') 地表顶块须草皮(树只长在草上)');
    }
    /* 盘内零散布杂树: 全部干锚与簇锚集对齐(散布橡树让位;
       巨树 2x2 四列与普通树/枯木列全在锚集内, 无第四来源:
       上限 = 普通 31/25+16 或 25+15+枯 6 + 巨树 4 列 = 35)。
       〔改造 D1〕锚数按行精确等于期望(trunkAnchors 口径 = quotaTotal: 巨树 5 锚):
       多 1 = 散布杂树漏让位, 少 1 = 配额未铺满 */
    assert.strictEqual(anchors.length, t16.anchorExpect(g.quota),
        g.id + ' 盘内干锚数须等于配额期望 ' + t16.anchorExpect(g.quota) +
        '(散布杂树漏让位或配额未铺满; 接簇让位行为面, 门 armed=480)');
  }
});

/* ============ 簇几何约束(规格数字牙, 对 480 建场锚落点) ============ */
test('T-FOR-16 簇约束: N 簇 K 北界/离岭/落点走廊 >=40; S 簇地标足印与路 keep-out 逐锚', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const gates = w.run('ADV_EDGE_GEOM.homeGates');
  for (const g of t16.GROVES) {
    const wx = g.cx + o.x;
    const wz = g.cz + o.z;
    if (g.part === 'N') {
      assert.ok(wz - g.r >= 52,
          g.id + ' 盘北缘 z=' + (wz - g.r) + ' >= 52(离北岭 z=40 >=12, N 稿 F.1)');
      assert.ok(wz + g.r <= t16.N_LIMITS.kNorthBorderZ,
          g.id + ' 盘南缘 z=' + (wz + g.r) + ' <= 148(K 北界以北, G-N3 南缘口径)');
      /* 落点走廊 >=40(簇心读法, N 稿 G.6 三矩形; helpers 表是世界 480 坐标直比) */
      let dMin = Infinity;
      for (const r of t16.N_LIMITS.landingCorridors) {
        dMin = Math.min(dMin, t16.distToRect(r, wx, wz));
      }
      assert.ok(dMin >= t16.N_LIMITS.minLandingDist,
          g.id + ' 心到落点走廊 ' + (dMin === Infinity ? 'Infinity' : dMin.toFixed(1)) +
          ' 须 >= 40(簇心读法; 盘缘读法与 N 稿 J.4 自核矛盾, 红方裁决见头注)');
      /* 伴随牙: 心到三门锚(homeGates 权威派生) >= 9+40 */
      let gMin = Infinity;
      for (const dir of ['north', 'west', 'east']) {
        const gate = gates[dir];
        if (gate) gMin = Math.min(gMin, Math.hypot(wx - gate.px, wz - gate.pz));
      }
      assert.ok(gMin >= t16.N_LIMITS.gateMinDist,
          g.id + ' 心到三门锚 ' + (gMin === Infinity ? 'Infinity' : gMin.toFixed(1)) +
          ' 须 >= 49(落点 9 圈 + 40)');
    } else if (g.part === 'K') {
      /* 〔改造 D1 §2.3〕K 两翼与内部的簇: N 分区「盘南缘 <= 148 / 离北岭」规则不适用
         (它们在 K 的两翼与内部, 不是北野); 行为面 = part 'K' 两道门——盘内每个干锚
         都不在路床通廊 band 0 与落点安全区内(门本体有牙在 test/adventure-forest-build);
         环带读法对 D1 §2.3 表(t16.RINGS) */
      const anchors = trunkAnchors(w, g, o);
      assert.ok(anchors.length >= t16.anchorExpect(g.quota),
          g.id + ' K 簇锚有牙(期望 ' + t16.anchorExpect(g.quota) + ')');
      for (const a of anchors) {
        const c = w.run('advPathCorridorAt(' + a.x + ',' + a.z + ')');
        assert.ok(!(c && c.band === 0),
            g.id + ' 锚 (' + a.x + ',' + a.z + ') 不得在路床通廊 band 0(K 两道门)');
        assert.strictEqual(w.run('advLandingZoneAt(' + a.x + ',' + a.z + ')'), false,
            g.id + ' 锚 (' + a.x + ',' + a.z + ') 不得在落点安全区(K 两道门)');
      }
      assert.strictEqual(w.run('advForestRing(' + wx + ',' + wz + ').id'), t16.RINGS[g.id],
          g.id + ' 簇心所在环带(D1 §2.3 表读法)');
    } else {
      const L = t16.S_KEEPOUT;
      /* 直界: 不进 S-12 场地/S-06 河床/S-07 前庭/南屏障(盘缘数字;
         helpers 表是世界 480 坐标, 直比不加 o — 红方修测 2026-12-01:
         原式 +o 是单位错一重, 480 档恒假恒真混布) */
      if (g.id === 'G-S1') {
        assert.ok(wz + g.r < L.s12SouthZ,
            'G-S1 盘南缘 ' + (wz + g.r) + ' < S-12 场地界 ' + L.s12SouthZ);
      }
      if (g.id === 'G-S2') {
        assert.ok(wz - g.r > L.s06BedZ,
            'G-S2 盘北缘 ' + (wz - g.r) + ' > S-06 河床界 ' + L.s06BedZ);
      }
      if (g.id === 'G-S3') {
        assert.ok(wx + g.r < L.s07CourtX,
            'G-S3 盘东缘 ' + (wx + g.r) + ' < S-07 前庭界 ' + L.s07CourtX);
      }
      if (g.id === 'G-S4') {
        assert.ok(wz + g.r < L.southBarrierZ,
            'G-S4 盘南缘 ' + (wz + g.r) + ' < 南屏障界 ' + L.southBarrierZ);
      }
      /* 足迹距离: 盘缘到 S-03/S-04 足迹包络 >= 8, S-08 泻湖 >= 6 */
      const fpD = (rect, want) => {
        const d = Math.max(
            Math.max(rect[0] - (wx + g.r), 0, wx - g.r - rect[2]),
            Math.max(rect[1] - (wz + g.r), 0, wz - g.r - rect[3]));
        assert.ok(d >= want, g.id + ' 盘缘到足迹包络 ' + d + ' 格须 >= ' + want);
      };
      /* 〔改造 D1〕足迹距离三约束是 S 稿 G.2 对原四簇的专条; D1 新增 S 侧三簇
         (G-S5/S6/S7)按 D1 §2.3 落位, 只吃通用 keep-out(下方外环折线/南径列带) */
      if (t16.S_ORIGIN4.indexOf(g.id) >= 0) {
        fpD([L.s04Footprint[0] + o.x, L.s04Footprint[1] + o.z,
          L.s04Footprint[2] + o.x, L.s04Footprint[3] + o.z], 8);
        fpD([L.s03Footprint[0] + o.x, L.s03Footprint[1] + o.z,
          L.s03Footprint[2] + o.x, L.s03Footprint[3] + o.z], 8);
        fpD([L.s08Lagoon[0] + o.x, L.s08Lagoon[1] + o.z,
          L.s08Lagoon[2] + o.x, L.s08Lagoon[3] + o.z], 6);
      }
      /* 路 keep-out(逐锚, 树点位口径): 干锚距外环 S 段折线/南径中轴列 >= 3
         (中心线 2 格 keep-out); G-S1 另加南池支径 x=258 中心线
         (折线/列全为世界 480 坐标, 直比不加 o) */
      const anchors = trunkAnchors(w, g, o);
      assert.ok(anchors.length >= 30, g.id + ' 锚有牙(配额测试主钉, 此处防串扰)');
      const ringWorld = L.outerRingS;
      const colBand = [L.southPathCols[0], L.southPathCols[1],
        L.southPathCols[2], L.southPathCols[3]];
      for (const a of anchors) {
        const dRing = t16.distToPolyline(ringWorld, a.x, a.z);
        assert.ok(dRing >= 3,
            g.id + ' 锚 (' + a.x + ',' + a.z + ') 距外环 S 段 ' + dRing.toFixed(1) +
            ' 须 >= 3(中心线 2 格 keep-out, S 稿 G.2)');
        const dCol = t16.distToColBand(colBand, a.x, a.z);
        assert.ok(dCol >= 3,
            g.id + ' 锚 (' + a.x + ',' + a.z + ') 距南径中轴列 ' + dCol.toFixed(1) +
            ' 须 >= 3(中心线 2 格 keep-out)');
        if (g.id === 'G-S1') {
          const dG1 = Math.abs(a.x - L.g1PathColX);
          assert.ok(dG1 >= 3,
              'G-S1 锚 (' + a.x + ',' + a.z + ') 距南池支径中心线 x=' +
              L.g1PathColX + ' 仅 ' + dG1 + ' 格须 >= 3(2 格 keep-out)');
        }
      }
    }
  }
});

/* ============ 建场② 越界写哨兵(四档) ============ */
test('T-FOR-16 建场②: 160/240/320/480 建场越界写哨兵零命中(负内容坐标簇心不越界)', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = worldFor(size, false);
    assert.strictEqual(w.oob().length, 0, size + '² 越界写哨兵零命中');
  }
});

/* ============ 建场③ 耗时 ============ */
test('T-FOR-16 建场③: 480² 耗时 <= 基线 1.5x(读数进回执)', () => {
  const oldW = worldFor(480, true);
  const newW = worldFor(480, false);
  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + oldW.ms +
      'ms new=' + newW.ms + 'ms');
});

/* ============ 建场④ 真清扫器 ============ */
test('T-FOR-16 建场④: 160²/480² 建场过 CascadeCore.cascadeSweep 零移除(桦叶 need 几何自洽)', () => {
  /* 有牙前置: 480 盘内桦叶在册(缺席即红, 防清扫器测试对缺席空转) */
  const w480 = worldFor(480, false);
  const o = w480.run('ADV_O');
  const BIRCH_LEAF = w480.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const n1 = t16.GROVES[0];
  let birchLeafCount = 0;
  for (let x = n1.cx + o.x - n1.r - 2; x <= n1.cx + o.x + n1.r + 2; x++) {
    for (let z = n1.cz + o.z - n1.r - 2; z <= n1.cz + o.z + n1.r + 2; z++) {
      for (let y = ADV_GROUND; y <= ADV_GROUND + 20; y++) {
        if (w480.cell(x, y, z) === BIRCH_LEAF) birchLeafCount++;
      }
    }
  }
  assert.ok(birchLeafCount > 300,
      'G-N1 盘内桦叶在册(有牙; 实体化缺席即红): 实 ' + birchLeafCount + ' 格');
  for (const size of [160, 480]) {
    const w = worldFor(size, false);
    const removed = w.run('(function(){ const localBlocks = {};' +
        ' for (const k of Object.keys(BLOCKS)) { const b = BLOCKS[k]; const nb = {};' +
        ' if (b.fell) nb.fell = true; if (b.thin != null) nb.thin = b.thin;' +
        ' if (b.fall) nb.fall = true; if (b.solid === false) nb.solid = false;' +
        ' if (b.need) nb.need = {id: b.need.id, dist: b.need.dist}; localBlocks[+k] = nb; }' +
        ' const policy = CascadeCore.mkPolicy(localBlocks);' +
        ' const W = WORLD_W, H = WORLD_H, D = WORLD_D;' +
        ' const snap = new Uint8Array(worldCells);' +
        ' const read = (x, y, z) => (x < 0 || y < 0 || z < 0 ||' +
        '   x >= W || y >= H || z >= D) ? 0 : snap[(y * D + z) * W + x];' +
        ' const write = (x, y, z, id) => { snap[(y * D + z) * W + x] = id; };' +
        ' return CascadeCore.cascadeSweep(read, write, policy, W, H, D); })()');
    assert.strictEqual(removed.length, 0, size + '² 建场后清扫器零移除(无浮件/桦冠距干 <=4), 实移 ' +
        (Array.isArray(removed) ? removed.length : removed));
  }
});

/* ============ 再生接口与 K-20 排除〔锁〕 ============ */
test('T-FOR-16〔锁〕再生接口留 T-FOR-27: 簇格不入 advTreeSpots 核区清单 + K-20 锚零新增零清除', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  /* 簇格不在核区树清单(清单语义=核区树 W1c-02b 分治; 簇树再生归 R-08) */
  const spotsInGroves = w.run('(function(){' +
      ' const groves = (typeof ADV_GROVES === "undefined") ? [] : JSON.parse(JSON.stringify(ADV_GROVES));' +
      ' const spots = advTreeSpots(); let hit = 0;' +
      ' for (const s of spots) for (const g of groves) {' +
      '  if (Math.hypot(s.x - (g.cx + ADV_O.x), s.z - (g.cz + ADV_O.z)) <= g.r) hit++; }' +
      ' return hit; })()');
  assert.strictEqual(spotsInGroves, 0,
      '簇盘格不得进 advTreeSpots 清单(砍后不回长是设计明文, R-08 接线归 T-FOR-27)');
  /* K-20 排除锚(P1 归 T-FOR-24, 本票不建不扩): 域内干锚格集新旧全等 —
     不新增簇树、也不清既有近圈散布树(核区与近圈不动是规格红线;
     红方修测 2026-12-01: 原「零树干」锁面隐含清除既有树, 过度) */
  const kx = t16.K20_DEFERRED.cx + o.x;
  const kz = t16.K20_DEFERRED.cz + o.z;
  /* 〔改造 D1 · 重定基线〕原「域内干锚新旧全等」随密度变更退役: D1 §7 ⑦ K-20 盘域
     (184,298) r12 内基质按 R1 0.010 正常散布(≈5 棵), T-FOR-24 施工时自清。P1 不进
     本票的锁面改为三条: 核区树清单逐棵不动 / 域内零巨树(干列高 >=10) / 盘心不在
     任何簇盘 12 格内(K-20 巨橡簇未建、未借簇建场件扩票) */
  const spotsOld = JSON.stringify(oldW.run('advTreeSpots()'));
  const spotsNew = JSON.stringify(w.run('advTreeSpots()'));
  assert.strictEqual(spotsNew, spotsOld,
      'K-20 域所在 480²: 核区树清单 advTreeSpots 新旧逐棵全等');
  const x1 = kx - 12; const x2 = kx + 12; const z1 = kz - 12; const z2 = kz + 12;
  const giants = w.run('(function(){ let n = 0; const W = WORLD_W, D = WORLD_D;' +
      ' const at = (x, y, z) => worldCells[(y * D + z) * W + x];' +
      ' for (let x = ' + x1 + '; x <= ' + x2 + '; x++) for (let z = ' + z1 + '; z <= ' + z2 + '; z++) {' +
      '  for (let y = 20; y <= 45; y++) { const b = at(x, y, z); const bl = at(x, y - 1, z);' +
      '   if ((b === 5 || b === 98) && bl !== 5 && bl !== 98) {' +
      '    let h = 0; while (at(x, y + h, z) === b) h++; if (h >= 10) n++; break; } } } return n; })()');
  assert.strictEqual(giants, 0,
      'K-20 排除锚域 (184,298) ±12 零巨树(P1 巨橡簇不进本票: 干列高 >=10 实 ' + giants + ')');
  const nearGrove = t16.GROVES.filter((gr) =>
    Math.hypot(kx - (gr.cx + o.x), kz - (gr.cz + o.z)) <= gr.r + 12).map((gr) => gr.id);
  assert.strictEqual(nearGrove.length, 0,
      'K-20 盘心 (184,298) 不在任何簇盘 12 格内(K-20 巨橡簇未借簇建场件建起; D1 新增 3 个 R1 小簇离它 ≥ 21 格)');
});

/* ============ E-3: 旧规格表 DENS-F 后继指针(文档一行, 随本票) ============ */
test('T-FOR-16 E-3: 旧规格表 DENS-F 节内后继指针在册(指向 world-forest-redesign-spec 0.0004)', () => {
  const src = fs.readFileSync(path.join(ROOT,
      'docs/design/world-tuning-expansion-full-visual-spec.md'), 'utf8');
  const i = src.indexOf('### 2.3');
  assert.ok(i >= 0, '旧规格 2.3 节(表 DENS-F)在册');
  const seg = src.slice(i, i + 3000);
  const hasPointer = seg.includes('world-forest-redesign-spec') &&
      (seg.includes('0.0004') || seg.includes('.0004'));
  assert.ok(hasPointer,
      '表 DENS-F 节内须有后继指针行(home 远圈橡树 0.0004 取代关系指向世界森林重制稿, 主稿 §7.1 #16/E-3)');
});
