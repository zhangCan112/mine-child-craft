'use strict';
/* ============================================================
   T-FOR-16-R1 成簇野林巨树护沿 · 建场集成面 — node --test (零依赖)
   ------------------------------------------------------------
   票面: SM 裁定开立(PO 追认第 10 件)。6 棵可登巨树冠顶补护沿:
   G-N1 / G-N3 / G-N4 / G-S1 / G-S2 / G-S4。规格 = K-20 J.3 #29
   先例: 冠顶层外沿立木栅栏 97(立在外沿格叶面上), 碰撞 1.75,
   触屏自动跳不过, 不是树叶(不受 BLOCKS[7].need 约束)。
   不在票面: G-N2(巨松无台阶不可步行登, R-G12 不适用),
   G-S3(确定 R3 豁免, 订正批登记落差 13 与摔伤 10)。
   验收硬门: 1 自动跳不过(本文件 test 4 探针 + test 1 布设);
   2 冠顶坠落路径走查(台阶口必留, 起飞口无配置不设, 逐棵探针);
   3 建场四件照跑(差分 ⊆ t16 簇足迹 / 哨兵 / 1.5x / 清扫器)。
   规格表单源: test/helpers/t16-spec-tables.js(簇清单 8 行)。
   差分基线: 静态钉死全 hash(纪律 6, 禁动态 rev-parse); 一轮锚
   ce9c8c4, 二轮 merge 前滚 e927357(守候义务, 见 R1_BASE 注);
   新世界 = 该锚 + 本票护沿面, 差分归纯本票。
   口径裁决(红方, 施工基线 = 集成 tip ce9c8c4, 2026-12-01):
   · 护沿数 ×10 每棵 是 K-20 蓝图数字(其冠顶 22 格外沿 14), 对
     本票巨树冠顶 8 格几何不可满足 — 与 t16 头注「K-20 蓝图数字
     不适用」同原则, 按先例规则派生: 冠顶外沿致死漏格行全数立栅栏,
     减设计留口 — 实测每棵恰 6 格, 6 棵共 36; 列完工回执请示。
   · 致死漏格行 = 冠顶格 4 邻非冠顶格且其列 crownTop 减 2 无叶踏面
     (落差 13 摔伤面); 安降格 = crownTop 减 2 有叶踏面(2 格落差
     无伤, 即台阶衔接面)。零漏格恰 2: 内圈 (1,1) 与东阶口 (2,0)
     (安降踏面 mid (3,0)/(2,-1) 在册) — 台阶口必留 = (2,0) 不立
     栅栏(唯一合法开口: 其余任一外沿格开口都有封不住的致死漏格),
     内圈不立栅栏(无漏格)。
   · 栅栏格 y = crownTop + 1(立在外沿格叶面上, 站位格即栅栏格,
     K-20 同语义: 被栅栏格外沿不可站); crownTop 逐棵实测(33 至 37
     随地形), 判据锚实测最高叶层(t16 行为语义锚同款)。
   红因: 本文件主体断言对缺席为红(ERR_ASSERTION, 零 ReferenceError);
   〔锁〕标面绿前即绿(160/240/320 差分空 / 哨兵 / 门 1 引擎探针 /
   票外零护沿 / 清扫器 / 耗时), 头注与测试名逐条标明。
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
/* 差分锚: 二轮 merge 前滚(纪律 6, t16 先例「锚随票前滚取本票 merge 的
   集成侧父」): ce9c8c4 → e927357(守候期并入 T-FOR-14 与 T-FOR-12 两层,
   经理叫号令)。新世界 = 该锚 + 本票护沿面, 差分归纯本票。旧世界
   override 七件 = git diff ce9c8c4..e927357 的全部 js 变更件(sized-world
   装载单内): 三件套对 12/14 动过的 mesh-core/texture-atlas/k-core/
   underground-core 过期会炸(新件配旧 config), 逐件钉死同源。 */
const R1_BASE = 'e927357e484638b03ab37498afc1b0a555c95a26';
/* 〔D1-impl-2 一次性重定基线(2026-12-02, 主稿 §7.1 #17 口径)〕480² 建场① 差分锚由 R1_BASE 前滚到
   本票提交 d10a3f1(步骤 4 松叶接线, D1 代码与测试全在): 本票重定 = D1 林相 + 地形 + 松叶,
   足迹 = 全图(新区密度全域变; design-lead probe-diffsize 体量 182,221 格 = 树 101,836 / 草丛花 ~38k /
   地形件 ~41k / 矿石域随地形转移 ~10k); 票面「差分 ⊆ 申报足迹」判据在 D1 后失准, 重定前 R1_BASE 实差 166,583 格, 远超 36 格护沿面,
   足迹矩形豁免不可达——差分归零 = 零变化锁, 后续票以 D1-impl-2 落地后的世界为新基线。
    R1_BASE 仍供 160/240/320² 为空锁与建场③ 耗时基线(两枚皆绿, 不动)。 */
/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕零变化锁锚由 R1_BASE_D1(d10a3f1) 前滚到 D3 迁巢提交 82b55c4
    (步骤 5a 旧址压平圆保留, 源改终态): D3 重定 = 黑巢迁西野南麓 (66,262) + K-10/K-11 迁位 + 前庭 480 布局 +
    保留区 25 条让树 185 棵 + K-09 换池; 重定前对 d10a3f1 实差 22,120 格。判据不动(差分为空);
    票前锚 R1_BASE 的 160/240/320² 为空锁 / 建场③ 耗时基线照旧。 */
/* 〔D3-impl-2 推进(2026-12-02)〕锚由 D3 迁巢提交 82b55c4 前滚到 K-09 迁位落地源改终态 863ad46(K-09 终址方案 C 丘心
   (304,206) + 西南朝向院布局 + K09-yard / 锥随址迁移 + K11-s-door 裁短 + T15 路床格新区禁树(裁决①, 生产档));
   重定前对 82b55c4 实差 2716 格(① 落地前七文件同读) / 2623 格(① 落地后 paths-build 实读, 余六文件同机制同量级)。判据不动
   (差分为空); 36 格护沿逐棵对账 / 环带计数照旧。 */
const R1_BASE_D3 = '863ad468c352c9a0bb33414c7418213ae463e5c9';
const ADV_GROUND = 24;
/* 票面 6 棵(巨桦 1 + 巨橡 5, 全带 1 格级螺旋台阶的可登巨树) */
const RAIL_TREES = ['G-N1', 'G-N3', 'G-N4', 'G-S1', 'G-S2', 'G-S4'];
/* 不在票面(锁零护沿防扩票) */
const NO_RAIL_TREES = ['G-N2', 'G-S3'];
const FENCE_ID = 97; /* B_FENCE_PLANKS 木板栅栏(碰撞 1.75) */

/* ============ 世界缓存(同文件顺序执行, 惰性建一次) ============ */
const WORLDS = {};
function worldFor(size, old) {/* old: true = 票前锚 | 锚 hash 串(D3 锚) */
  const base = typeof old === 'string' ? old : R1_BASE;
  const key = size + (old ? 'o' + base.slice(0, 7) : 'n');
  if (!WORLDS[key]) {
    const opts = {size};
    if (old) {
      opts.sources = {};
      for (const f of ['js/adventure-core.js', 'js/adventure-k-core.js',
        'js/adventure-loot-registry.js', 'js/adventure-underground-core.js',
        'js/config.js', 'js/mesh-core.js', 'js/texture-atlas.js']) {
        opts.sources[f] = execSync('git show ' + base + ':' + f,
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
      }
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

/* ============ 巨树定位与冠顶几何派生(装具函数, 非 js 模块) ============ */
/* 盘内干锚(t16 trunkAnchors 同口径) */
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

/* 巨树定位(t16 giantOf 同口径: 2x2 干列高 >=10) */
function giantOf(w, g, o) {
  const anchors = trunkAnchors(w, g, o);
  const tall = anchors.filter((a) => a.h >= 10);
  for (const a of tall) {
    const h = a.h;
    const is2x2 = w.cell(a.x + 1, a.y, a.z) === a.id &&
        w.cell(a.x, a.y, a.z + 1) === a.id &&
        w.cell(a.x + 1, a.y, a.z + 1) === a.id &&
        w.cell(a.x + 1, a.y + h - 1, a.z) === a.id;
    if (is2x2) return a;
  }
  return null;
}

/* 冠顶几何派生(行为语义锚实测最高叶层, t16 同款扫描面):
   S = 冠顶格集合; F = 致死漏格行(外沿护沿义务格);
   safe = 安降格(冠顶 减 2 有叶踏面, 台阶衔接面); open = 台阶口
   (零漏格且至少一侧安降 — 唯一合法开口); inner = 内圈(零漏格
   零安降 — 冠顶平台芯)。 */
function crownScan(w, gt, birchLeaf, pineLeaf) {
  /* 〔D1-impl-2 松叶接线〕叶口径含松叶: 巨松 G-N2 冠顶靠它找到, 否则票外锁空转无牙 */
  const isLeaf = (b) => b === 7 || b === birchLeaf || b === pineLeaf;
  let crownTop = 0;
  for (let dx = -6; dx <= 6; dx++) {
    for (let dz = -6; dz <= 6; dz++) {
      for (let y = 20; y <= 42; y++) {
        if (isLeaf(w.cell(gt.x + dx, y, gt.z + dz)) && y > crownTop) crownTop = y;
      }
    }
  }
  const S = [];
  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -4; dz <= 4; dz++) {
      if (isLeaf(w.cell(gt.x + dx, crownTop, gt.z + dz))) S.push([dx, dz]);
    }
  }
  const inS = (dx, dz) => S.some(([a, b]) => a === dx && b === dz);
  const F = [];
  const open = [];
  const inner = [];
  for (const [dx, dz] of S) {
    const leaks = [];
    const safes = [];
    for (const [nx, nz] of [[dx - 1, dz], [dx + 1, dz], [dx, dz - 1], [dx, dz + 1]]) {
      if (inS(nx, nz)) continue;
      if (isLeaf(w.cell(gt.x + nx, crownTop - 2, gt.z + nz))) safes.push([nx, nz]);
      else leaks.push([nx, nz]);
    }
    if (leaks.length > 0) F.push({dx, dz, leaks});
    else if (safes.length > 0) open.push({dx, dz, safes});
    else inner.push({dx, dz});
  }
  return {crownTop, S, F, open, inner};
}

/* ============ 门1+门2 布设与走查(主体红面) ============ */
test('T-FOR-16-R1 护沿布设: 6 棵可登巨树冠顶外沿致死漏格行逐格木栅栏 97 ' +
    '(K-20 J.3 #29 同款: 脚下冠顶叶 头顶空 台阶口与内圈不立)', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const birchLeaf = w.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const pineLeaf = w.run('(typeof B_PINE_LEAVES === "number") ? B_PINE_LEAVES : 101'); /* 〔D1-impl-2〕 */
  assert.ok(birchLeaf === 99, 'B_BIRCH_LEAVES 探针在册(装具前置)');
  for (const id of RAIL_TREES) {
    const g = t16.GROVES.find((r) => r.id === id);
    const gt = giantOf(w, g, o);
    assert.ok(gt, id + ' 巨树在册(2x2 干列高 >=10; 缺席即红)');
    const c = crownScan(w, gt, birchLeaf, pineLeaf);
    assert.ok(c.crownTop >= gt.y + 3 && c.crownTop <= 37,
        id + ' 实测冠顶 y=' + c.crownTop + ' 在册且 <= 37(站位 <= 38)');
    assert.strictEqual(c.S.length, 8,
        id + ' 冠顶格 8(2x2 平台 + 东向外沿 4; 实 ' + c.S.length + ')');
    assert.strictEqual(c.F.length, 6,
        id + ' 致死漏格行 6(外沿护沿义务格; 实 ' + c.F.length + ')');
    assert.strictEqual(c.open.length, 1,
        id + ' 唯一合法开口(台阶口) 1(实 ' + c.open.length + ')');
    assert.strictEqual(c.inner.length, 1,
        id + ' 内圈 1(冠顶平台芯, 实 ' + c.inner.length + ')');
    /* 外沿护沿义务格逐格: 栅栏 97 立在冠顶叶面上(K-20 探针同款:
       格值 97 / 脚下冠顶叶 / 头顶空) */
    for (const f of c.F) {
      const x = gt.x + f.dx;
      const z = gt.z + f.dz;
      assert.strictEqual(w.cell(x, c.crownTop + 1, z), FENCE_ID,
          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 冠顶上一层 y=' +
          (c.crownTop + 1) + ' 须木栅栏 97(实体化缺席即红), 实 ' +
          w.cell(x, c.crownTop + 1, z));
      assert.ok(w.cell(x, c.crownTop, z) === 7 || w.cell(x, c.crownTop, z) === birchLeaf,
          id + ' 栅栏格 (' + f.dx + ',' + f.dz + ') 脚下是冠顶层叶(K-20 探针)');
      assert.strictEqual(w.cell(x, c.crownTop + 2, z), 0,
          id + ' 栅栏格 (' + f.dx + ',' + f.dz + ') 头顶为空(K-20 探针)');
    }
    /* 台阶口必留: 不立栅栏 + 冠顶叶在册 + 安降踏面在册(台阶衔接) */
    const op = c.open[0];
    assert.ok(c.crownTop > 0 && op, id + ' 台阶口派生有牙(前置)');
    assert.strictEqual(w.cell(gt.x + op.dx, c.crownTop + 1, gt.z + op.dz), 0,
        id + ' 台阶口 (' + op.dx + ',' + op.dz + ') 不立栅栏(设计留口必留), 实 ' +
        w.cell(gt.x + op.dx, c.crownTop + 1, gt.z + op.dz));
    assert.ok(w.cell(gt.x + op.dx, c.crownTop, gt.z + op.dz) === 7 ||
        w.cell(gt.x + op.dx, c.crownTop, gt.z + op.dz) === birchLeaf,
    id + ' 台阶口脚下冠顶叶在册(可站)');
    for (const [sx, sz] of op.safes) {
      assert.ok(w.cell(gt.x + sx, c.crownTop - 2, gt.z + sz) === 7 ||
          w.cell(gt.x + sx, c.crownTop - 2, gt.z + sz) === birchLeaf,
      id + ' 台阶口安降踏面 (' + sx + ',' + sz + ') 冠顶减 2 叶在册(2 格落差无伤)');
    }
    /* 内圈不立栅栏(无漏格, 冠顶平台芯可站) */
    const inn = c.inner[0];
    assert.strictEqual(w.cell(gt.x + inn.dx, c.crownTop + 1, gt.z + inn.dz), 0,
        id + ' 内圈 (' + inn.dx + ',' + inn.dz + ') 不立栅栏(零漏格), 实 ' +
        w.cell(gt.x + inn.dx, c.crownTop + 1, gt.z + inn.dz));
    /* 冠顶邻域栅栏总数恰 6(锁过量布设: 只许外沿义务格) */
    let fences = 0;
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (w.cell(gt.x + dx, c.crownTop + 1, gt.z + dz) === FENCE_ID) fences++;
      }
    }
    assert.strictEqual(fences, 6,
        id + ' 冠顶邻域栅栏恰 6(外沿义务格全数, 不许过量或欠缺; 实 ' + fences + ')');
  }
});

test('T-FOR-16-R1 坠落路径走查: 冠顶可站立格到外沿路径护沿连续 ' +
    '(逐棵探针, 可站立格集合栅栏占位语义)', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const birchLeaf = w.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const pineLeaf = w.run('(typeof B_PINE_LEAVES === "number") ? B_PINE_LEAVES : 101'); /* 〔D1-impl-2〕 */
  for (const id of RAIL_TREES) {
    const g = t16.GROVES.find((r) => r.id === id);
    const gt = giantOf(w, g, o);
    assert.ok(gt, id + ' 巨树在册(缺席即红)');
    const c = crownScan(w, gt, birchLeaf, pineLeaf);
    /* 可站立格集合 = 冠顶格中上一层为空(未被栅栏占位)的格;
       走查 = 从每个可站立格出发, 4 邻出口只能是: 另一冠顶格 /
       栅栏占位格(挡人) / 安降格(冠顶减 2 有叶踏面, 2 格落差无伤)。
       通到致死漏格(封不住的跌落出口)即违例 — R-G12 失足不可能。 */
    const inS = (dx, dz) => c.S.some(([a, b]) => a === dx && b === dz);
    const fenced = (dx, dz) =>
      w.cell(gt.x + dx, c.crownTop + 1, gt.z + dz) === FENCE_ID;
    const standable = c.S.filter(([dx, dz]) => !fenced(dx, dz));
    assert.ok(standable.length >= 2,
        id + ' 冠顶可站立格有牙(台阶口 + 内圈; 实 ' + standable.length + ')');
    const bad = [];
    for (const [dx, dz] of standable) {
      for (const [nx, nz] of [[dx - 1, dz], [dx + 1, dz], [dx, dz - 1], [dx, dz + 1]]) {
        if (inS(nx, nz) || fenced(nx, nz)) continue;
        const support = w.cell(gt.x + nx, c.crownTop - 2, gt.z + nz);
        if (support === 7 || support === birchLeaf) continue;
        bad.push('(' + dx + ',' + dz + ')至(' + nx + ',' + nz + ')');
      }
    }
    assert.strictEqual(bad.length, 0,
        id + ' 冠顶坠落路径走查零违例(护沿连续封住致死漏格; 台阶口安降面豁免), 实 ' +
        bad.length + ' 条: ' + bad.slice(0, 6).join(' '));
  }
});

/* ============ 票外锁(不扩票) ============ */
test('T-FOR-16-R1〔锁〕票外零护沿: G-N2 巨松与 G-S3 豁免簇冠顶零木栅栏', () => {
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const birchLeaf = w.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const pineLeaf = w.run('(typeof B_PINE_LEAVES === "number") ? B_PINE_LEAVES : 101'); /* 〔D1-impl-2〕 */
  for (const id of NO_RAIL_TREES) {
    const g = t16.GROVES.find((r) => r.id === id);
    const gt = giantOf(w, g, o);
    assert.ok(gt, id + ' 巨树在册(缺席即红)');
    const c = crownScan(w, gt, birchLeaf, pineLeaf);
    let fences = 0;
    for (let dx = -4; dx <= 4; dx++) {
      for (let dz = -4; dz <= 4; dz++) {
        if (w.cell(gt.x + dx, c.crownTop + 1, gt.z + dz) === FENCE_ID) fences++;
      }
    }
    assert.strictEqual(fences, 0,
        id + ' 冠顶邻域零木栅栏(票面外: G-N2 巨松无台阶不可步行登, ' +
        'G-S3 确定 R3 豁免; 实 ' + fences + ')');
  }
});

/* ============ 门1 自动跳探针〔锁〕(引擎面绿前即绿, 布设红面在上测) ============ */
test('T-FOR-16-R1〔锁〕门1 自动跳: 栅栏 97 碰撞 1.75, 触屏 autoJump ' +
    '净空探针越不过(实碰撞函数三态对照: 空气与整块台阶与栅栏)', () => {
  /* W4-00 显式钉档(URL 形, config 真解析器; 本测试只读常量与碰撞函数) */
  const ctx = vm.createContext({console,
    location: {search: '?wtSize=160', protocol: 'file:'}});
  for (const f of ['config.js', 'shape-core.js', 'voxel.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('var keys = {}; var touchMove = {x: 0, y: 0}; var touchSprint = false;', ctx);
  const r = JSON.parse(vm.runInContext('(function(){' +
    /* 天空试验场: 平台板 y40, 试验格 (62,41,63); 玩家贴墙位姿 = 走向墙被
       stepMove 贴齐后的位置(autoJump 受阻复核的真实前置, voxel.js 玩家段注)。
       Node 域 IS_TOUCH=false, gate 判别临时强制 autoJump=true(触屏语义 =
       票面判据对象); config 耦合(autoJump === IS_TOUCH)另独立断言。 */
    ' for (let x = 60; x <= 64; x++) for (let z = 60; z <= 64; z++) setBlockRaw(x, 40, z, 2);' +
    ' const P = {x: 62.5, y: 41, z: 63 - PLAYER.hz - 1e-4};' +
    ' const gate = function() {' +
    '   const saved = PLAYER.autoJump; PLAYER.autoJump = true;' +
    '   const v = collides(P.x, P.y, P.z + 0.05) &&' +
    '     !collides(P.x, P.y + 1.05, P.z + 0.45);' +
    '   PLAYER.autoJump = saved; return v; };' +
    ' const trial = function(id) {' +
    '   setBlockRaw(62, 41, 63, id);' +
    '   const out = {stuck: collides(P.x, P.y, P.z + 0.05),' +
    '     clear: collides(P.x, P.y + 1.05, P.z + 0.45), gate: gate()};' +
    '   setBlockRaw(62, 41, 63, 0); return out; };' +
    ' return JSON.stringify({' +
    '   air: trial(0), step: trial(2), fence: trial(' + FENCE_ID + '),' +
    '   top97: SHAPE_POLICY.topOf(' + FENCE_ID + '),' +
    '   boxes97: SHAPE_POLICY.boxesOf(' + FENCE_ID + '),' +
    '   detail97: SHAPE_POLICY.isDetail(' + FENCE_ID + '),' +
    '   autoJump: PLAYER.autoJump, isTouch: IS_TOUCH}); })()', ctx));
  /* 碰撞 1.75(J.3 #29 字面): 盒表与列顶双探 */
  assert.strictEqual(r.top97, 1.75, '栅栏 97 列碰撞顶 1.75(J.3 #29)');
  assert.deepStrictEqual(r.boxes97, [[0, 0, 0, 1, 1.75, 1]],
      '栅栏 97 碰撞盒 满格脚印 高 1.75(越格件高出本格 0.75)');
  assert.strictEqual(r.detail97, true, '栅栏 97 是细件(格内形状感知面)');
  /* autoJump 语义 = 触屏默认开(config 玩家段字面) */
  assert.strictEqual(r.autoJump, r.isTouch,
      'PLAYER.autoJump === IS_TOUCH(触屏默认开, 自动跳越判据的语义前提)');
  /* 三态对照(同一探针位姿): 空气不受阻不跳; 整块台阶受阻且上方净空
     成立 = autoJump 放行(判别器有牙); 栅栏受阻且 +1.05 净空探针命中
     1.75 盒顶 = autoJump 抑制(触屏自动跳越不过)。 */
  assert.strictEqual(r.air.stuck, false, '空气态不受阻(对照)');
  assert.strictEqual(r.step.stuck, true, '整块台阶态受阻(对照)');
  assert.strictEqual(r.step.clear, false, '整块台阶态 +1.05 净空成立(对照)');
  assert.strictEqual(r.step.gate, true,
      '整块台阶 autoJump 门放行(1 格台阶可自动攀, 判别器有牙)');
  assert.strictEqual(r.fence.stuck, true, '栅栏态受阻(贴墙复核命中)');
  assert.strictEqual(r.fence.clear, true,
      '栅栏态 +1.05 净空探针命中 1.75 盒顶(净空不成立)');
  assert.strictEqual(r.fence.gate, false,
      '栅栏 autoJump 门抑制(触屏自动跳越不过, R-G12 判据)');
});

/* ============ 建场四件(照跑, 判据零改动实跑核) ============ */
test('T-FOR-16-R1 建场①〔锁〕: 480² 对 D3 锚差分为空 + 36 格护沿逐棵对账(世界直读, 票前世界为空气)', () => {
  /* 〔D1-impl-2 一次性重定基线〕原「差分 = 36 格护沿新增(全 0 到 97 且 ⊆ t16 簇足迹)」对 R1_BASE 的差分
     在 D1 后为 166,583 格(林相/地形/松叶全域面), 判据失准——差分改对 R1_BASE_D3 归零(零变化锁);
     〔改造 D3 推进〕锚由 d10a3f1 前滚到 82b55c4(迁巢 + 保留区让树, 重定前实差 22,120 格), 判据不动。
     「每棵 6 格外沿护沿 = 票前空气 → 97 且在簇足迹内」改世界直读(护沿布设测同源派生), 牙不丢。 */
  const baseW = worldFor(480, R1_BASE_D3);
  const preW = worldFor(480, true);
  const newW = worldFor(480, false);
  const o = newW.run('ADV_O');
  const diff = diffCells(newW, baseW.cells(), newW.cells());
  assert.strictEqual(diff.length, 0,
      '480² 对 D3 锚差分为空(零变化锁): ' +
      diff.slice(0, 8).map((c) => c.slice(0, 3).join(',')).join(' ') +
      (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
  const rects = t16.footprintRects(o);
  const birchLeaf = newW.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const pineLeaf = newW.run('(typeof B_PINE_LEAVES === "number") ? B_PINE_LEAVES : 101');
  let seen = 0;
  for (const id of RAIL_TREES) {
    const g = t16.GROVES.find((r) => r.id === id);
    const gt = giantOf(newW, g, o);
    assert.ok(gt, id + ' 巨树在册(缺席即红)');
    const c = crownScan(newW, gt, birchLeaf, pineLeaf);
    for (const f of c.F) {
      const x = gt.x + f.dx;
      const z = gt.z + f.dz;
      assert.strictEqual(newW.cell(x, c.crownTop + 1, z), FENCE_ID,
          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 冠顶上一层 = 木栅栏 97(护沿在册)');
      assert.strictEqual(preW.cell(x, c.crownTop + 1, z), 0,
          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 票前世界(R1_BASE)为空气(新增有据)');
      assert.ok(t16.inRects(rects, x, c.crownTop + 1, z),
          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 在簇足迹内(护沿不越申报包络)');
      seen++;
    }
  }
  assert.strictEqual(seen, 36, '逐棵对账 36 格(6 棵每棵 6 格)');
});

test('T-FOR-16-R1 建场①〔锁〕: 160 与 240 与 320² 差分为空' +
    '(护沿只随 480 簇建场, SNAP_160.home 零接触)', () => {
  for (const size of [160, 240, 320]) {
    const oldW = worldFor(size, true);
    const newW = worldFor(size, false);
    const diff = diffCells(newW, oldW.cells(), newW.cells());
    /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改): Node 24 的
        deepStrictEqual(大数组, 空数组字面量) 失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB) */
    assert.strictEqual(diff.length, 0,
        size + '² 建场逐字节不变(簇与护沿只在 480 生产档): ' +
        diff.slice(0, 8).map((c) => c.slice(0, 3).join(',')).join(' ') +
        (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
  }
});

test('T-FOR-16-R1 建场②〔锁〕: 160/240/320/480 建场越界写哨兵零命中', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = worldFor(size, false);
    assert.strictEqual(w.oob().length, 0, size + '² 越界写哨兵零命中');
  }
});

test('T-FOR-16-R1 建场③: 480² 耗时 <= 基线 1.5x(读数进回执)', () => {
  const oldW = worldFor(480, true);
  const newW = worldFor(480, false);
  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + oldW.ms +
      'ms new=' + newW.ms + 'ms');
});

test('T-FOR-16-R1 建场④〔锁〕: 160 与 480² 建场过 CascadeCore.cascadeSweep ' +
    '零移除(护沿不是树叶不入 need 账, 立叶面不破冠叶距干几何)', () => {
  /* 有牙前置: 480 盘内桦叶在册(缺席即红, 防清扫器测试对缺席空转) */
  const w480 = worldFor(480, false);
  const o = w480.run('ADV_O');
  const birchLeaf = w480.run('(typeof B_BIRCH_LEAVES === "number") ? B_BIRCH_LEAVES : 99');
  const n1 = t16.GROVES[0];
  let birchLeafCount = 0;
  for (let x = n1.cx + o.x - n1.r - 2; x <= n1.cx + o.x + n1.r + 2; x++) {
    for (let z = n1.cz + o.z - n1.r - 2; z <= n1.cz + o.z + n1.r + 2; z++) {
      for (let y = ADV_GROUND; y <= ADV_GROUND + 20; y++) {
        if (w480.cell(x, y, z) === birchLeaf) birchLeafCount++;
      }
    }
  }
  assert.ok(birchLeafCount > 300,
      'G-N1 盘内桦叶在册(有牙; 实 ' + birchLeafCount + ' 格)');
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
    assert.strictEqual(removed.length, 0, size + '² 建场后清扫器零移除' +
        '(护沿立叶面: 栅栏无 need 不入扫除账, 冠叶距干 <= 4 保持), 实移 ' +
        (Array.isArray(removed) ? removed.length : removed));
  }
});
