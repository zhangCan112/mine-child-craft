'use strict';
/* U 地下道具层(矿场件)建场专题(T-FOR-12, impl-plan §B.3 :279-282) — 不对应
   单一模块(命名偏差登记, 先例 adventure-underground-dress-build.test.js):
   跨 js/adventure-underground-core.js(advBuildMine 实体化+Dress 道具段+
   advBuildAdit 道具段)、js/adventure-core.js(ADV_NESTS 尾部追加三守卫行)、
   js/config.js(B_RAIL_OLD 行, R-11)、js/texture-atlas.js(tiles 接线 T-U01)
   的真实世界面; 轨道薄块平铺与取向派生(R-U12)的渲染面在 mesh 单测
   (test/mesh-core.test.js T-FOR-12 段); 桩世界单元面在同名单测
   (test/adventure-underground-core.test.js T-FOR-12 段), 三面不重复。
   票面验收(impl-plan §B.3 :279-282 + 建场共同验收四件):
   差分覆盖面注(A2 闭包口径): 本票动 mesh 件(R-U12 轨道平铺/取向派生),
   其装载闭包 = js/config.js 与 js/shape-core.js——两件本票零改动且已在
   装具 FILES(旧新两世界同源零差分), 旧源码覆盖清单(CHANGED)只列本票
   实改的五件。
   建场① 160² 差分比对——git show 基线旧源码(本票动的五 js 文件)装第二个
     vm 建场, 断言差异格 ⊆ 本票申报足迹(单一权威表 = test/helpers/
     t12-spec-tables.js, 支架/家向石嵌壁包络已含); 差分锚纪律(经理 2026-12-01):
     T12_BASE 静态钉死全 hash, 禁动态 rev-parse。
   ② 越界写哨兵零命中(160²/240²/480² 新旧各跑);
   ③ advBuildWorld 480² 耗时 ≤ 旧×1.5+100ms(先例口径); 道具段占比读数进回执;
   ④ 树叶件过真清扫器 CascadeCore.cascadeSweep 零移除(本票道具全为
     结构件直写: 支架/轨道/灯/门/箱/导视, 零树叶件)。
   专项: 支架门×2(S-U16 门扇+门楣+门框柱+石壁保持+门内侧顶灯)、场景火把×2、
   灯房灯块×2、U P0 真宝箱×4(advLootRegister 只报编号)、巢心+圆石台×2(160²
   工具房 E-8 裁, 240² 起)、家向石×5(G.2 表 A; 煤硐两枚按「最近的地面口」
   语义尖指西——G.2 表 B 行「东」与表 A 矛盾, 规格订正归收口批)、灯房路标石
   主题顶×2、TN-V 导视五件(11 契约移交)、轨道五域(车场中线+支岔+硐道中线,
   敞槽段不设)、支架 cadence(敞槽不设/巢心室密支架 heavy 斜撑)、空灯柱
   3+2、工作台+熔炉、冷篝火×2(G.3 钉格)、落石堆 2 处、三守卫巢位行
   (D.3: 带 y 显式落位/near=48 近场首刷/custom 跳丘/尾部追加保下标)、
   R-U10 安全区探针(FR-U-GUARD-DOOR-LEAK 单测面: 可走硐道逐列+门格+
   硐口外 1 格全在 advSafeZoneAt 内)、D.4 光距核算(本票自放常亮光源对
   三巢心菱形格距 ≥8, R-G7)、结构件直写不记账红线(直写格不进矿/白名单账:
   advOreSpots 账面 = T11 态零增量, T15 路碑先例)。
   规格留白件(位自由度, 红测只锁计数/足迹/不变式): 工作台+熔炉位、空灯柱位、
   落石堆位、硐道支架站距、灯房路标石垛位、车场家向石尖向(G.2「东南」在
   V 四向词汇外)。规格张力请示项(红测不锁): D.3 存量 2/3/3 与主稿 §3.4.2
   L2 行巢守存量 4(机制按已并档表走, 行级存量域不在本票)。
   装具: test/helpers/sized-world.js({size} 显式钉档, W4-00)+t12-spec-tables.js
   单一权威申报表。快照重定基线: SNAP_160.home 随票重登记(adventure-core.test.js,
   沿革链在彼处续); size-tiers 展馆账本同票核。本测差分基线 = ae02bef
   (集成 tip, 六票合并态=本票施工基线; 经理纪律: 静态全 hash 钉死)。 */
const test = require('node:test');
const assert = require('node:assert');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const CascadeCore = require('../js/cascade-core.js');
const t12 = require('./helpers/t12-spec-tables.js');
const {T12_FP, inT12Fp, T12_ID, T12_DOORS, T12_TORCHES, T12_LAMPS,
  T12_CHESTS, T12_CORES, T12_WAY_ARMS, T12_WAYS, T12_SIGNS, T12_TNV,
  T12_RAILS, T12_NESTS, T12_LIGHTS, T12_COLD_FIRES, T12_RUBBLE,
  T12_LAMPPOSTS, T12_BENCH, T12_ADIT_WALK, T12_ZONE} = t12;

const ROOT = require('node:path').join(__dirname, '..');
/* 纯核两件按需入 vm(装具 FILES=建场最小闭包, nest/difficulty 两纯核不在
   其列; 钉档已由装具兑现 W4-00; 两件装载零副作用, 顶层只有常量与函数) */
function runPureCore(w, f) {
  w.run(require('node:fs').readFileSync(require('node:path').join(ROOT, f), 'utf8'));
}
/* 差分锚: 静态钉死全 hash(经理纪律 2026-12-01, T-FOR-16 实证: 动态锚在
   多票合并期跨进程漂移)。ae02bef = 集成 tip(六票合并态), 本票 merge 的
   集成侧父。 */
const T12_BASE = 'ae02befc7a138c89debd5da1859715f59119ca12';
/* 〔D1-impl-2 一次性重定基线(2026-12-02, 主稿 §7.1 #17 口径)〕480² 建场① 差分锚由 T12_BASE(ae02bef) 前滚到
   本票提交 d10a3f1(步骤 4 松叶接线, D1 代码与测试全在): 本票重定 = D1 林相 + 地形 + 松叶,
   足迹 = 全图(新区密度全域变; design-lead probe-diffsize 体量 182,221 格 = 树 101,836 / 草丛花 ~38k /
   地形件 ~41k / 矿石域随地形转移 ~10k); 票面「差分 ⊆ 申报足迹」判据在 D1 后失准, 重定前 T12_BASE 实差 172,922 格 / 足迹外 142,632 格,
   足迹矩形豁免不可达——差分归零 = 零变化锁, 后续票以 D1-impl-2 落地后的世界为新基线。
    票前锚 T12_BASE 仍供 160² 差分钉(含旧世界哈希锁)、480² 差异非空与建场③ 耗时基线(皆绿, 不动)。 */
/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕零变化锁锚由 T12_BASE_D1(d10a3f1) 前滚到 D3 迁巢提交 82b55c4
    (步骤 5a 旧址压平圆保留, 源改终态): D3 重定 = 黑巢迁西野南麓 (66,262) + K-10/K-11 迁位 + 前庭 480 布局 +
    保留区 25 条让树 185 棵 + K-09 换池; 重定前对 d10a3f1 实差 22,129 格。判据不动(差分为空);
    票前锚 T12_BASE 的 160² 差分钉 / 480² 差异非空 / 四矿严格递减 / 耗时基线照旧。 */
/* 〔D3-impl-2 推进(2026-12-02)〕锚由 D3 迁巢提交 82b55c4 前滚到 K-09 迁位落地源改终态 863ad46(K-09 终址方案 C 丘心
   (304,206) + 西南朝向院布局 + K09-yard / 锥随址迁移 + K11-s-door 裁短 + T15 路床格新区禁树(裁决①, 生产档));
   重定前对 82b55c4 实差 2716 格(① 落地前七文件同读) / 2623 格(① 落地后 paths-build 实读, 余六文件同机制同量级)。判据不动
   (差分为空); T12_BASE 的四矿严格递减 / 建场③ 耗时照旧。 */
const T12_BASE_D3 = '863ad468c352c9a0bb33414c7418213ae463e5c9';
/* 本票动的 vm 装载件(旧世界取基线源码, 其余文件工作树现态=基线态零漂移)。
   A2 闭包声明: mesh 件(R-U12)的装载闭包 = js/shape-core.js(与 js/config.js,
   已在 CHANGED 与装具 FILES)——两件本票零改动, 不进旧源码覆盖面, 在列只为
   装载闭包声明, 非差分覆盖。 */
const CLOSURE_PRESENT = ['js/shape-core.js'];
const CHANGED = ['js/adventure-underground-core.js', 'js/adventure-core.js',
  'js/config.js', 'js/texture-atlas.js', 'js/mesh-core.js'];
/* 二轮合并(991167b)锚定口径(沿 dress-build BASE_HASH_160=de0c824e 先例):
   旧世界=基线源码覆盖本票五件+其余 FILES 文件工作树现态(含 14/16 面)——
   旧世界哈希随并前滚为合并态实跑值, 差分=本票 12 面净差。不扩 CHANGED:
   14 的湖/地形面差是全域连续面, 足迹矩形豁免不可达, 锚前滚是唯一合法面。 */

function oldSources(anchor) {/* anchor 缺省 = T12_BASE; D3 锚传 T12_BASE_D3 */
  const b = anchor || T12_BASE;
  const src = {};
  for (const f of CHANGED) {
    src[f] = execSync('git show ' + b + ':' + f,
        {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
  }
  /* A2 闭包自检: 闭包件本票必须零改动(动则并入 CHANGED 差分覆盖面随票申报) */
  for (const f of CLOSURE_PRESENT) {
    const base = execSync('git show ' + b + ':' + f,
        {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
    const now = require('node:fs').readFileSync(
        require('node:path').join(ROOT, f), 'utf8');
    assert.strictEqual(now, base, '闭包件 ' + f + ' 本票零改动');
  }
  return src;
}

/* 各档新旧世界记忆化(每档至多各建一次; node --test 同文件顺序执行) */
const WORLD_CACHE = new Map();
function worldOf(size, old, anchor) {
  const b = anchor || T12_BASE;
  const k = size + (old ? 'o' + b.slice(0, 7) : 'n');
  if (!WORLD_CACHE.has(k)) {
    const w = old ? mkSizedWorld({size, sources: oldSources(b)}) : mkSizedWorld({size});
    const t0 = Date.now();
    w.build('home');
    WORLD_CACHE.set(k, {w, ms: Date.now() - t0});
  }
  return WORLD_CACHE.get(k);
}
const oldW = (size, anchor) => worldOf(size, true, anchor).w;
const newW = (size) => worldOf(size, false).w;
const buildMs = (size, old) => worldOf(size, old).ms;

/* 世界格快照读格(宿主域 Buffer 解码) */
function snapGrid(w) {
  const buf = w.cells();
  return (x, y, z) => buf[(y * w.D + z) * w.W + x];
}
function countId(w, buf, id) {
  let n = 0;
  for (let i = 0; i < buf.length; i++) if (buf[i] === id) n++;
  return n;
}
/* 差异格坐标清单(两 Buffer 逐字节) */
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
/* 差异格足迹判据。160²:T12 十二域单域(160² 无 16 簇、14 铁组带档门关,
   差异=本票净差, 实证)。480²:支并支三支豁免(dress-build 480² 同构判据
   实证绿): T14 面矩形+T16 簇矩形(单源各自申报表)+farRetract(16 远圈
   回撤: 旧世界列带 log/叶 5/7 且 newlandBand='far' 的移树类, 判据照抄
   dress-build 同款; 12 写入器全在 T12 域 y2..24, 三支只为让过集成面)。
   沿革: 二轮合并 991167b(14 湖/山洞口地形面+16 八簇树冠面入 480² 差分)。 */
const t14m = require('./helpers/t14-spec-tables.js');
const t16m = require('./helpers/t16-spec-tables.js');
function makeFarRetractJudge(oldWorld) {
  const a = oldWorld.cells();
  const W = oldWorld.W;
  const D = oldWorld.D;
  const at = (x, y, z) => a[(y * D + z) * W + x];
  const colCache = {};
  return function isFarRetract(x, y, z, oc, nc) {
    if (!((oc === 5 || oc === 7) && nc !== 5 && nc !== 7)) return false;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const cx = x + dx;
        const cz = z + dz;
        const key = cx + ',' + cz;
        if (!(key in colCache)) {
          let band = null;
          for (let yy = 20; yy <= 45; yy++) {
            if (at(cx, yy, cz) === 5) {
              band = oldWorld.run('advNewlandBand(' + cx + ',' + cz + ')');
              break;
            }
          }
          colCache[key] = band;
        }
        if (colCache[key] === 'far') return true;
      }
    }
    return false;
  };
}
function outsideFp(diff, o, oldWorld) {
  const rects14 = t14m.footprintRects(o);
  const rects16 = t16m.footprintRects(o);
  const far = oldWorld ? makeFarRetractJudge(oldWorld) : null;
  const out = [];
  for (const [x, y, z, va, vb] of diff) {
    if (y < 2 || y > 40) {
      out.push(x + ',' + y + ',' + z + ':y出窗');
      continue;
    }
    if (inT12Fp(x - o.x, z - o.z)) continue;
    if (oldWorld &&
        (t14m.inRects(rects14, x, y, z) || t16m.inRects(rects16, x, y, z) ||
         far(x, y, z, va, vb))) {
      continue;
    }
    out.push(x + ',' + y + ',' + z);
  }
  return out;
}

/* ============ 建场① 差分比对 ============ */

test('建场① 差分 160²: 基线 vs 本票, 差异非空且 ⊆ 申报足迹(t12-spec-tables 单源)', () => {
  const ow = oldW(160);
  const nw = newW(160);
  const a = ow.cells();
  const b = nw.cells();
  assert.strictEqual(a.length, b.length, '同档世界字节数一致(160²)');
  const diff = diffCells(nw, a, b);
  assert.ok(diff.length > 0, '矿场道具段必须改 160² 世界(U-01 侧 E-8 放行)');
  assert.strictEqual(ow.hash(),
      'fc5143f3891c150b82f897c1a989b7e76556196bf7472c6a4cee3df1a3812a19',
      '旧世界哈希=二轮合并态实跑值(五件覆盖+其余 FILES 现态含 14/16 面; ' +
      '沿革 562e5b70=ae02bef 六票态, 991167b 随并前滚, dress-build ' +
      'BASE_HASH_160=de0c824e 同款口径)');
  const o = nw.run('ADV_O');
  assert.deepStrictEqual(o, {x: 0, z: 0}, '160² 钉档 o=0');
  const outside = outsideFp(diff, o, ow);
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改): Node 24 的
      deepStrictEqual(大数组, 空数组字面量) 失败路径按元素拼消息会吃光整机内存(13.9 万元素实测 90GB) */
  assert.strictEqual(outside.length, 0,
      '差异格 ⊆ T12_FP 十二域: 足迹外=' + outside.slice(0, 8).join(' ') +
      (outside.length > 8 ? ' 等 ' + outside.length + ' 格' : ''));
});

test('建场① 差分 480²: 对 D3 锚差分为空〔锁〕+ 对票前锚差异非空(全域生成)', () => {
  /* 〔D1-impl-2 一次性重定基线〕原「差异 ⊆ 足迹世界像(T12_FP 十二域 ∪ T14 六矩形 ∪ T16 簇足迹 ∪ 远圈回撤)」
     对 T12_BASE 的差分在 D1 后实差 172,922 格 / 足迹外 142,632 格(林相/地形/松叶全域面)——差分改对
     T12_BASE_D3 归零 = 零变化锁, 足迹判据随锚前滚退役(outsideFp 仍服务 160² 钉); 「差异非空」(道具段
     生效)仍对票前锚 T12_BASE。
     〔改造 D3 推进〕锚由 d10a3f1 前滚到 82b55c4(迁巢 + 保留区让树, 重定前实差 22,129 格), 判据不动。 */
  const ow = oldW(480);
  const nw = newW(480);
  assert.ok(diffCells(nw, ow.cells(), nw.cells()).length > 0, '480² 道具段必须生效(铁侧/工具房全量)');
  const diff = diffCells(nw, oldW(480, T12_BASE_D3).cells(), nw.cells());
  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改) */
  assert.strictEqual(diff.length, 0,
      '480² 对 D3 锚差分为空(零变化锁): ' +
      diff.slice(0, 8).map((c) => c.slice(0, 3).join(',')).join(' ') +
      (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
});

/* ============ 建场② 哨兵 + 建场③ 耗时 + 建场④ 清扫器 ============ */

test('建场② 哨兵: 160²/240²/480² 新旧世界越界写零命中', () => {
  for (const size of [160, 240, 480]) {
    assert.strictEqual(oldW(size).oob().length, 0, size + '² 旧世界越界写哨兵零命中');
    assert.strictEqual(newW(size).oob().length, 0, size + '² 新世界越界写哨兵零命中');
  }
});

test('建场③ 耗时 480²: 新 ≤ 旧×1.5+100ms; 道具段读数进回执', () => {
  const tOld = buildMs(480, true);
  const tNew = buildMs(480, false);
  assert.ok(tNew <= tOld * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③): old=' + tOld + 'ms new=' + tNew + 'ms');
});

test('建场④ 清扫器: 160²/240² 本票世界过真 CascadeCore.cascadeSweep 零移除', () => {
  for (const size of [160, 240]) {
    const w = newW(size);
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
    const policy = CascadeCore.mkPolicy(blocks);
    const W = w.W;
    const H = w.H;
    const D = w.D;
    const snap = Buffer.from(w.cells());
    const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ?
      0 : snap[(y * D + z) * W + x];
    const write = (x, y, z, id) => {
      snap[(y * D + z) * W + x] = id;
    };
    const removed = CascadeCore.cascadeSweep(read, write, policy, W, H, D);
    assert.strictEqual(removed.length, 0,
        size + '² 道具件零树叶面: 真清扫器零移除');
  }
});

/* ============ R-11 配置行 + 图集接线(本票不再动 count) ============ */

test('R-11 B_RAIL_OLD=100(二轮合并撞号让位, 原 98): 贴地薄块字段(F.3)+tiles 接线 T-U01=80, count 81 保持', () => {
  const w = newW(160);
  const blk = w.run('BLOCKS[100]') || {};
  assert.strictEqual(blk.thin, 0.08, 'F.3 thin 贴地薄块 0.08');
  assert.strictEqual(blk.solid, false, 'F.3 solid:false 无碰撞');
  assert.strictEqual(blk.hard, 0.6, 'F.3 hard 0.6(任意工具同速)');
  assert.strictEqual(blk.tool, null, 'F.3 tool null');
  assert.strictEqual(blk.drop, undefined, 'F.3 无掉落');
  assert.strictEqual(blk.rail, true, 'F.3 旗标 rail:true(取向不存档从邻块派生)');
  /* atlas 依赖 config B_* 全局(裸 require 即 ReferenceError, 红方修测
     2026-12-01): vm 预载 config+atlas 两件取 layout(mesh 单测 loadMeshCore
     同款顺序装载; 尾导出守卫形态, TextureAtlas 全局 const) */
  const atlas = (() => {
    const vmm = require('node:vm');
    const ctx = vmm.createContext({console});
    for (const f of ['js/config.js', 'js/texture-atlas.js']) {
      vmm.runInContext(require('node:fs').readFileSync(
          require('node:path').join(ROOT, f), 'utf8'), ctx, {filename: f});
    }
    vmm.runInContext('globalThis.__atlas = TextureAtlas;', ctx);
    return ctx.__atlas;
  })();
  assert.strictEqual(atlas.layout.tiles[100], 80, 'tiles 接线: B_RAIL_OLD 到 T-U01(80)');
  assert.strictEqual(atlas.count, 85, 'texture-atlas count: A1 四格→81, A1 续水面候选三格→84, A3 松叶格→85, 本票不再动');
});

/* ============ 三处守卫巢位行(D.3) ============ */

test('D.3 巢位行×3: 尾部追加保下标, 行字段=锚y/near/custom/kinds', () => {
  const w = newW(160);
  runPureCore(w, 'js/adventure-nest-core.js'); /* schema 权威按需入 vm */
  const rows = JSON.parse(w.run('JSON.stringify(ADV_NESTS)'));
  assert.strictEqual(rows.length, 4 + T12_NESTS.length,
      'ADV_NESTS 尾部追加三行(0..3 下标稳定, §B.7)');
  const o = w.run('ADV_O');
  T12_NESTS.forEach((n, i) => {
    const row = rows[4 + i];
    assert.ok(row, '行 ' + (4 + i) + ' 在册(' + n.mine + ')');
    assert.strictEqual(row.x, n.anchor[0] + o.x, n.mine + ' 锚 x(随档平移)');
    assert.strictEqual(row.z, n.anchor[1] + o.z, n.mine + ' 锚 z(随档平移)');
    assert.strictEqual(row.y, n.y, n.mine + ' 显式 y(巢守站位层, D.3)');
    assert.strictEqual(row.near, n.near, n.mine + ' 近场首刷 near=48(R-G1)');
    assert.strictEqual(row.custom, true, n.mine + ' custom(通用丘跳过, §A.7-3)');
    assert.deepStrictEqual(row.kinds, n.kinds, n.mine + ' 守卫池(D.3 守卫列)');
    for (const k of Object.keys(row)) {
      assert.ok(JSON.parse(w.run('JSON.stringify(ADV_NEST_SCHEMA)')).indexOf(k) >= 0,
          n.mine + ' 行键 ' + k + ' 在 schema 内(A.4-1)');
    }
  });
  /* 四旧行逐字段不动(黑巢/三普通巢/近巢地窖, 老档红线; 〔改造 D3 §10.1 第 9 行 / Q-1〕K-09 守卫池两档
     同换 困困僵尸 ×2 · 僵尸 ×1——只换池不改坐标 / y / den 旗标) */
  assert.deepStrictEqual(rows.slice(0, 4).map((r) =>
    [r.x, r.z, r.y == null ? null : r.y, r.kinds, !!r.den]),
  [[44, 60, 19, ['sleepy_zombie', 'sleepy_zombie', 'zombie'], false],
    [96, 36, null, ['spider', 'spider', 'zombie'], false],
    [20, 16, null, ['creeper', 'creeper', 'spider'], false],
    [26, 72, null, ['creeper', 'creeper', 'cave_spider'], true]],
  '前四行字段(160² 钉档; K-09 池 = D3 困困僵尸一家)');
});

test('D.3 custom 跳丘: 巢心块总数=黑巢+K-09 地窖(+240² 起两矿场巢心, U-04 行先落不落块)', () => {
  /* 巢心块(B_SPAWNER)盘点: 三座通用丘走 'mound' 蓝图不落巢心块(首刷归壳层
     T14 播怪, 建场面只有洞)——建场期巢心块只有黑巢主巢+K-09 地窖两处(红方
     修测 2026-12-01: 原期望 5/7 错认存量丘带巢心); 本票+东工具房与西掌子面
     两处矿场巢心(160² E-8 裁), U-04 守卫房行先落、腔体 P1 不落块 */
  const c160 = countId(newW(160), newW(160).cells(), T12_ID.SPAWNER);
  assert.strictEqual(c160, 2, '160² 巢心=黑巢+K-09 地窖(两矿场巢心 E-8 裁)');
  const w240 = newW(240);
  const c240 = countId(w240, w240.cells(), T12_ID.SPAWNER);
  assert.strictEqual(c240, 4,
      '240² +U-01 工具房与 U-02 西掌子面两巢心(U-04 腔体 P1 不建, 行先落)');
  const w480 = newW(480);
  assert.strictEqual(countId(w480, w480.cells(), T12_ID.SPAWNER), 4,
      '480² 同 240²(U-04 巢心随腔体 P1 落, 本票不落)');
});

/* ============ 支架门 ×2(S-U16) ============ */

test('S-U16 支架门煤: 门扇 64/65 关着+门楣木板+门框柱原木+(283)石壁保持+门内侧顶灯', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const d = T12_DOORS.coal;
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  assert.strictEqual(at(d.leaf[0]), T12_ID.DOOR, '门扇下 (282,13,211)=B_DOOR(关着)');
  assert.strictEqual(at(d.leaf[1]), T12_ID.DOOR_TOP, '门扇上 (282,14,211)=B_DOOR_TOP');
  assert.strictEqual(at(d.lintel), T12_ID.PLANKS, '门楣 y15 木板 (282,15,211)');
  for (const c of d.jamb) {
    assert.strictEqual(at(c), T12_ID.LOG, '门框柱原木 (281,' + c[1] + ',211)');
  }
  for (const c of d.keepStone) {
    /* 「保持石壁」语义 = 不掏不加(红方修测 2026-12-01: (283,14,211) 等格
       可能已是 T11 保底煤/富脉煤的含矿壁——壁面含矿仍合规, 禁的是掏空/
       门框柱/灯具) */
    assert.ok([T12_ID.AIR, T12_ID.LOG, T12_ID.LAMP, T12_ID.DOOR, T12_ID.DOOR_TOP]
        .indexOf(at(c)) < 0, '(283,' + c[1] + ',211) 保持壁面(不掏不柱不灯)');
  }
  assert.strictEqual(at(d.shedLamp), T12_ID.LAMP, '门内侧顶灯 灯块 (282,16,210)');
  const doorBlk = w.run('BLOCKS[64]') || {};
  assert.notStrictEqual(doorBlk.solid, false, '关门实心挡人挡光(B.1 平硐件 7)');
});

test('S-U16 支架门铁(240² 起, 160² E-8 裁): 同构五件', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const d = T12_DOORS.iron;
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  assert.strictEqual(at(d.leaf[0]), T12_ID.DOOR, '门扇下 (169,12,208)');
  assert.strictEqual(at(d.leaf[1]), T12_ID.DOOR_TOP, '门扇上 (169,13,208)');
  assert.strictEqual(at(d.lintel), T12_ID.PLANKS, '门楣 y14 (169,14,208)');
  for (const c of d.jamb) {
    assert.strictEqual(at(c), T12_ID.LOG, '门框柱原木 (168,' + c[1] + ',208)');
  }
  for (const c of d.keepStone) {
    /* 同煤侧: (170,·,208) 含矿壁合规((170,14,208) 恰为 B.1 :202 保底铁候选
       第 7 眼——D.3 门框与候选表自身相邻, 「保持」=不掏不动) */
    assert.ok([T12_ID.AIR, T12_ID.LOG, T12_ID.LAMP, T12_ID.DOOR, T12_ID.DOOR_TOP]
        .indexOf(at(c)) < 0, '(170,' + c[1] + ',208) 保持壁面(不掏不柱不灯)');
  }
  assert.strictEqual(at(d.shedLamp), T12_ID.LAMP, '门内侧顶灯 灯块 (169,14,206)');
});

/* ============ 硐道道具: 火把/灯块/箱/家向石/路标石/支架/轨道 ============ */

test('B.1 硐道道具煤: 场景火把+灯房灯块+U-01-C1(T1)+灯房家向石(尖西)+路标石(煤矿石顶)', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  assert.strictEqual(at(T12_TORCHES.coal), T12_ID.TORCH, '场景火把 (276,17,212)');
  assert.strictEqual(at(T12_LAMPS.lampCoal), T12_ID.LAMP, '灯房顶灯块 (282,16,215)');
  const chest = T12_CHESTS[0];
  assert.strictEqual(at(chest.c), T12_ID.CHEST_SMALL, 'U-01-C1 (284,13,216)=72');
  const tbl = w.run('advLootTableAt(' + (chest.c[0] + o.x) + ',' + chest.c[1] + ',' +
      (chest.c[2] + o.z) + ', true)');
  assert.deepStrictEqual(tbl, JSON.parse(w.run('JSON.stringify(ADV_LOOT_TIERS.T1)')),
      'U-01-C1 登记=T1 档表(只报编号不抄第二份)');
  const way = T12_WAYS[0]; /* 煤硐灯房 尖西 */
  assert.strictEqual(at(way.tip), T12_ID.COBBLE, '灯房家向石尖格 (281,13,215)');
  for (const [ax, az] of T12_WAY_ARMS.W) {
    assert.strictEqual(at([way.tip[0] + ax, way.tip[1], way.tip[2] + az]), T12_ID.COBBLE,
        '灯房家向石西臂 (+' + ax + ',+' + az + ')');
  }
  /* 路标石: 垛位自由度, 主题顶钉(煤硐=煤矿石顶 36) */
  const sign = T12_SIGNS[0];
  let hit = 0;
  for (const k of ['aditCoal', 'lampCoal']) {
    const f = T12_FP[k];
    for (let x = f[0]; x <= f[2]; x++) {
      for (let z = f[1]; z <= f[3]; z++) {
        for (let y = 13; y <= 17; y++) {
          if (g(x + o.x, y, z + o.z) === sign.top &&
              g(x + o.x, y - 1, z + o.z) !== 0 &&
              g(x + o.x, y + 1, z + o.z) === 0) hit++;
        }
      }
    }
  }
  assert.ok(hit >= 1, '煤硐灯房路标石垛顶=煤矿石(垛位自由度, 顶块钉): 命中' + hit);
});

test('B.1 硐道道具铁(240² 起): 火把+灯块+U-02-C1(T1)+灯房家向石(尖东)+路标石(铁矿石顶)', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  assert.strictEqual(at(T12_TORCHES.iron), T12_ID.TORCH, '场景火把 (177,17,209)');
  assert.strictEqual(at(T12_LAMPS.lampIron), T12_ID.LAMP, '灯房顶灯块 (169,15,212)');
  const chest = T12_CHESTS[2];
  assert.strictEqual(at(chest.c), T12_ID.CHEST_SMALL, 'U-02-C1 (168,12,213)=72');
  const tbl = w.run('advLootTableAt(' + (chest.c[0] + o.x) + ',' + chest.c[1] + ',' +
      (chest.c[2] + o.z) + ', true)');
  assert.deepStrictEqual(tbl, JSON.parse(w.run('JSON.stringify(ADV_LOOT_TIERS.T1)')),
      'U-02-C1 登记=T1 档表');
  const way = T12_WAYS[1]; /* 铁硐灯房 尖东 */
  assert.strictEqual(at(way.tip), T12_ID.COBBLE, '灯房家向石尖格 (170,12,212)');
  for (const [ax, az] of T12_WAY_ARMS.E) {
    assert.strictEqual(at([way.tip[0] + ax, way.tip[1], way.tip[2] + az]), T12_ID.COBBLE,
        '灯房家向石东臂 (+' + ax + ',+' + az + ')');
  }
  const sign = T12_SIGNS[1];
  let hit = 0;
  for (const k of ['aditIron', 'lampIron']) {
    const f = T12_FP[k];
    for (let x = f[0]; x <= f[2]; x++) {
      for (let z = f[1]; z <= f[3]; z++) {
        for (let y = 12; y <= 16; y++) {
          if (g(x + o.x, y, z + o.z) === sign.top &&
              g(x + o.x, y - 1, z + o.z) !== 0 &&
              g(x + o.x, y + 1, z + o.z) === 0) hit++;
        }
      }
    }
  }
  assert.ok(hit >= 1, '铁硐灯房路标石垛顶=铁矿石: 命中' + hit);
});

test('B.1 灯房支架柱材质锁: 圆石柱(T-FOR-12 绿二轮裁决: F.5 post 词汇内弃木板, 与 S-U16 原木门框柱观感区分)', () => {
  /* 几何(PrefabKit mine-support): 柱 dy0..1 两根+顶梁 dy2 全宽; 煤 span2
     face south(orient 恒等)锚 content (123,13,55) → 柱 x=122/124;
     铁 span3 face west((dx,dz)→(-dz,dx))锚 content (9,12,52) → 柱
     z=50/53 @x=9。柱脚层=锚 y。红方补锁(绿二轮 (c) 落实时灯房段无
     专测, 绿后特征锁防回退, 沿革: 绿 commit b9afada)。煤段 160²
     ADV_O={0,0} 恒等直读(实探), 铁段 240² 走换算见下。 */
  const g1 = snapGrid(newW(160));
  for (const px of [122, 124]) {
    assert.strictEqual(g1(px, 13, 55), T12_ID.COBBLE, '煤灯房柱脚 (' + px + ',13,55)');
    assert.strictEqual(g1(px, 14, 55), T12_ID.COBBLE, '煤灯房柱顶 (' + px + ',14,55)');
  }
  assert.strictEqual(g1(123, 15, 55), T12_ID.PLANKS, '煤灯房顶梁中点 (123,15,55)=木板梁6(梁不随柱改)');
  /* 240² 档 ADV_O={40,40} 非恒等, 铁段断言一律走 content+ADV_O 换算
     (实探: 柱世界 (49,12..13,90)/(49,12..13,93)=圆石, 梁 (49,14,90..93)=6) */
  const w2 = newW(240);
  const g2 = snapGrid(w2);
  const o2 = w2.run('ADV_O');
  const at2 = (c) => g2(c[0] + o2.x, c[1], c[2] + o2.z);
  for (const pz of [50, 53]) {
    assert.strictEqual(at2([9, 12, pz]), T12_ID.COBBLE, '铁灯房柱脚 (9,12,' + pz + ')');
    assert.strictEqual(at2([9, 13, pz]), T12_ID.COBBLE, '铁灯房柱顶 (9,13,' + pz + ')');
  }
  assert.strictEqual(at2([9, 14, 51]), T12_ID.PLANKS, '铁灯房顶梁 (9,14,51)=木板梁6(梁不随柱改)');
});

test('B.1 平硐件 3/4: 硐道支架 cadence(敞槽不设)+硐道轨道(第 4 格起, 敞槽零轨)', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  /* 煤硐 */
  let coalLogs = 0;
  const coalStations = new Set();
  const cf = T12_FP.aditCoal;
  for (let x = cf[0]; x <= cf[2]; x++) {
    for (let z = cf[1]; z <= cf[3]; z++) {
      for (let y = 12; y <= 21; y++) {
        if (g(x + o.x, y, z + o.z) === T12_ID.LOG) {
          coalLogs++;
          coalStations.add(x);
        }
      }
    }
  }
  for (const x of T12_ZONE.coal.open) {
    let openLogs = 0;
    for (let z = 51; z <= 54; z++) {
      /* y 窗 19..22(二轮合并支并支收窗 23 剪除: 14 望塔腿柱 (105,23..25,51/54)
         集成态在册, k-core :418 写入与本票敞槽带 x105 相邻落格; 12 写入器
         全在 y16 及以下, 收窗不减本票零写入语义) */
      for (let y = 19; y <= 22; y++) {
        if (g(x + o.x, y, z + o.z) === T12_ID.LOG) openLogs++;
      }
    }
    assert.strictEqual(openLogs, 0, '敞槽段不设支架 x=' + (x + 160));
  }
  assert.ok(coalLogs >= 8, '煤硐下坡段支架(每 4 格一副, 柱 2 高): 原木格数=' + coalLogs);
  const xs = [...coalStations].sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) {
    assert.ok(xs[i] - xs[i - 1] >= 3,
        '支架站距 ≥3(每 4 格一副): ' + xs[i - 1] + '→' + xs[i]);
  }
  let coalRails = 0;
  const rail = T12_RAILS.coalAdit;
  const standY = (x) => w.run('advT11CoalStandY(' + x + ')');
  for (let x = rail.x1; x <= rail.x2; x++) {
    const y = standY(x);
    for (const z of [rail.z1, rail.z2]) {
      if (g(x + o.x, y, z + o.z) === T12_ID.RAIL) coalRails++;
    }
  }
  assert.ok(coalRails >= rail.min, '煤硐轨道(中线每格, ' + rail.src + '): 数=' + coalRails);
  for (const x of T12_ZONE.coal.open) {
    for (const z of [52, 53]) {
      assert.notStrictEqual(g(x + o.x, 21, z + o.z), T12_ID.RAIL,
          '敞槽段零轨 x=' + (x + 160) + ' z=' + (z + 160));
    }
  }
});

test('B.1 平硐件 3/4 铁侧(240²): 敞槽不设+轨道向西到灯房', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  let ironLogs = 0;
  const ifp = T12_FP.aditIron;
  for (let x = ifp[0]; x <= ifp[2]; x++) {
    for (let z = ifp[1]; z <= ifp[3]; z++) {
      for (let y = 11; y <= 20; y++) {
        if (g(x + o.x, y, z + o.z) === T12_ID.LOG) ironLogs++;
      }
    }
  }
  for (const x of T12_ZONE.iron.open) {
    let openLogs = 0;
    for (let z = 48; z <= 51; z++) {
      for (let y = 18; y <= 22; y++) {
        if (g(x + o.x, y, z + o.z) === T12_ID.LOG) openLogs++;
      }
    }
    assert.strictEqual(openLogs, 0, '铁硐敞槽不设支架 x=' + (x + 160));
  }
  assert.ok(ironLogs >= 6, '铁硐下坡段支架: 原木格数=' + ironLogs);
  let ironRails = 0;
  const rail = T12_RAILS.ironAdit;
  const standY = (x) => w.run('advT11IronStandY(' + x + ')');
  for (let x = rail.x1; x <= rail.x2; x++) {
    const y = standY(x);
    for (const z of [rail.z1, rail.z2]) {
      if (g(x + o.x, y, z + o.z) === T12_ID.RAIL) ironRails++;
    }
  }
  assert.ok(ironRails >= rail.min, '铁硐轨道: 数=' + ironRails);
  for (const x of T12_ZONE.iron.open) {
    for (const z of [49, 50]) {
      assert.notStrictEqual(g(x + o.x, 20, z + o.z), T12_ID.RAIL,
          '铁硐敞槽零轨 x=' + (x + 160));
    }
  }
});

/* ============ U-01 煤矿场道具(B.2) ============ */

test('B.2 车场 TN-C: 轨道中线 z=207(x271..282 逐格)+支岔向支架门+门内侧冷篝火', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  const r = T12_RAILS.coalShed;
  for (let x = r.x1; x <= r.x2; x++) {
    assert.strictEqual(g(x + o.x, r.y, r.z + o.z), T12_ID.RAIL,
        '车场轨道中线 (' + (x + 160) + ',13,207)=B_RAIL_OLD');
  }
  const br = T12_RAILS.coalShedBranch;
  let branch = 0;
  for (let z = br.z1; z <= br.z2; z++) {
    if (g(br.x + o.x, br.y, z + o.z) === T12_ID.RAIL) branch++;
  }
  assert.ok(branch >= br.min, '一支岔向支架门: 岔轨数=' + branch);
  assert.strictEqual(at(T12_COLD_FIRES[0].c), T12_ID.CAMPFIRE_OUT,
      '冷篝火 门内侧 (281,13,209)=熄灭态 82');
});

test('B.2 车场道具面: 支架沿两长边每 4 格一副+空灯柱×3(顶空)+工作台熔炉+落石堆 2 处', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const f = T12_FP.carTN_C;
  let logs = 0;
  let z44 = 0;
  let z50 = 0;
  let planks = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = f[1]; z <= f[3]; z++) {
      for (let y = 13; y <= 16; y++) {
        const id = g(x + o.x, y, z + o.z);
        if (id === T12_ID.LOG) {
          logs++;
          if (z === 44) z44++;
          if (z === 50) z50++;
        }
        if (id === T12_ID.PLANKS) planks++;
      }
    }
  }
  assert.ok(logs >= 12, '车场支架(两长边每 4 格一副): 原木格数=' + logs);
  assert.ok(z44 >= 2, '长边 z=204 侧有柱: ' + z44);
  assert.ok(z50 >= 2, '长边 z=210 侧有柱: ' + z50);
  assert.ok(planks >= 4, '支架顶梁木板格数=' + planks);
  const lp = T12_LAMPPOSTS[0];
  let posts = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = 44; z <= 50; z++) {
      if (g(x + o.x, lp.y, z + o.z) === T12_ID.FENCE &&
          g(x + o.x, lp.y + 1, z + o.z) === T12_ID.AIR) posts++;
    }
  }
  assert.ok(posts >= lp.min, '空灯柱×3(B_FENCE_PLANKS 顶上空着): ' + posts);
  const bench = T12_BENCH[0];
  let craft = 0;
  let furnace = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = 44; z <= 50; z++) {
      if (g(x + o.x, bench.y, z + o.z) === T12_ID.CRAFT) craft++;
      if (g(x + o.x, bench.y, z + o.z) === T12_ID.FURNACE) furnace++;
    }
  }
  assert.ok(craft >= 1, '矿工的工作台×1: ' + craft);
  assert.ok(furnace >= 1, '熔炉×1: ' + furnace);
  const rb = T12_RUBBLE;
  let slabs = 0;
  let stairs = 0;
  for (const k of rb.fp) {
    const rf = T12_FP[k];
    for (let x = rf[0]; x <= rf[2]; x++) {
      for (let z = rf[1]; z <= rf[3]; z++) {
        for (let y = 13; y <= 16; y++) {
          const id = g(x + o.x, y, z + o.z);
          if (rb.slabs.indexOf(id) >= 0) slabs++;
          if (rb.stairs.indexOf(id) >= 0) stairs++;
        }
      }
    }
  }
  assert.ok(slabs >= rb.minEach, '落石堆圆石半砖 ≥' + rb.minEach + ': ' + slabs);
  assert.ok(stairs >= rb.minEach, '落石堆圆石楼梯 ≥' + rb.minEach + ': ' + stairs);
});

test('G.2 表 A: U-01 车场家向石 (278,13,208) V 五块在场(尖向东南在四向词汇外, 只断形)', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const way = T12_WAYS[2];
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  assert.strictEqual(at(way.tip), T12_ID.COBBLE, '车场家向石尖格 (278,13,208)');
  let arms = 0;
  for (const dir of Object.keys(T12_WAY_ARMS)) {
    for (const [ax, az] of T12_WAY_ARMS[dir]) {
      if (at([way.tip[0] + ax, way.tip[1], way.tip[2] + az]) === T12_ID.COBBLE) arms++;
    }
  }
  assert.ok(arms >= 3, 'V 臂块(方向词汇自由度, 只断 5 块形): 臂=' + arms);
});

test('B.2 东工具房(240² 起): 圆石台+巢心+U-01-C2(T2)+密支架 heavy 斜撑', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  const core = T12_CORES[0];
  assert.strictEqual(at(core.pedestal), T12_ID.COBBLE, '圆石台 (289,11,208)');
  assert.strictEqual(at(core.core), T12_ID.SPAWNER, '巢心 B_SPAWNER (289,12,208)');
  const chest = T12_CHESTS[1];
  assert.strictEqual(at(chest.c), T12_ID.CHEST_SMALL, 'U-01-C2 (291,11,210)=72');
  const tbl = w.run('advLootTableAt(' + (chest.c[0] + o.x) + ',' + chest.c[1] + ',' +
      (chest.c[2] + o.z) + ', true)');
  assert.deepStrictEqual(tbl, JSON.parse(w.run('JSON.stringify(ADV_LOOT_TIERS.T2)')),
      'U-01-C2 登记=T2 档表');
  const f = T12_FP.toolRoom;
  let logs = 0;
  let braces = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = f[1]; z <= f[3]; z++) {
      for (let y = 11; y <= 14; y++) {
        const id = g(x + o.x, y, z + o.z);
        if (id === T12_ID.LOG) logs++;
        if (id >= 89 && id <= 92) braces++;
      }
    }
  }
  assert.ok(logs >= 6, '东工具房密支架: 原木格数=' + logs);
  assert.ok(braces >= 1, '密支架 heavy 斜撑(木板楼梯): ' + braces);
});

/* ============ U-02 铁矿场道具(B.3, 240² 起; 160² E-8 全裁) ============ */

test('B.3 车场 TN-I(240²): 轨道 z=203~204 之间+空灯柱×2+工作台熔炉+冷篝火+家向石(尖南)', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  const r = T12_RAILS.ironShed;
  let rails = 0;
  for (let x = r.x1; x <= r.x2; x++) {
    for (let z = r.z1; z <= r.z2; z++) {
      if (g(x + o.x, r.y, z + o.z) === T12_ID.RAIL) rails++;
    }
  }
  assert.ok(rails >= r.min, '车场轨道(中线 z=203~204 之间): 数=' + rails);
  for (let x = 0; x <= 3; x++) {
    for (let z = 41; z <= 46; z++) {
      assert.notStrictEqual(g(x + o.x, 11, z + o.z), T12_ID.RAIL,
          '断轨叙事: 轨不铺进西掌子面 x=' + x);
    }
  }
  assert.strictEqual(at(T12_COLD_FIRES[1].c), T12_ID.CAMPFIRE_OUT,
      '冷篝火 门内侧 (168,11,206)=熄灭态 82');
  const lp = T12_LAMPPOSTS[1];
  const f = T12_FP.carTN_I;
  let posts = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = 41; z <= 46; z++) {
      if (g(x + o.x, lp.y, z + o.z) === T12_ID.FENCE &&
          g(x + o.x, lp.y + 1, z + o.z) === T12_ID.AIR) posts++;
    }
  }
  assert.ok(posts >= lp.min, '空灯柱×2: ' + posts);
  const bench = T12_BENCH[1];
  let craft = 0;
  let furnace = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = 41; z <= 46; z++) {
      if (g(x + o.x, bench.y, z + o.z) === T12_ID.CRAFT) craft++;
      if (g(x + o.x, bench.y, z + o.z) === T12_ID.FURNACE) furnace++;
    }
  }
  assert.ok(craft >= 1, '工作台×1: ' + craft);
  assert.ok(furnace >= 1, '熔炉×1: ' + furnace);
  let logs = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = f[1]; z <= f[3]; z++) {
      for (let y = 11; y <= 14; y++) {
        if (g(x + o.x, y, z + o.z) === T12_ID.LOG) logs++;
      }
    }
  }
  assert.ok(logs >= 4, '车场支架稀一些: 原木格数=' + logs);
  const way = T12_WAYS[3]; /* U-02 车场 尖南 */
  assert.strictEqual(at(way.tip), T12_ID.COBBLE, '车场家向石尖格 (172,11,205)');
  for (const [ax, az] of T12_WAY_ARMS.S) {
    assert.strictEqual(at([way.tip[0] + ax, way.tip[1], way.tip[2] + az]), T12_ID.COBBLE,
        '车场家向石南臂 (+' + ax + ',+' + az + ')');
  }
});

test('B.3 西掌子面(240²): 圆石台+巢心+U-02-C2(T2)+密支架巢心室', () => {
  const w = newW(240);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  const core = T12_CORES[1];
  assert.strictEqual(at(core.pedestal), T12_ID.COBBLE, '圆石台 (161,9,203)');
  assert.strictEqual(at(core.core), T12_ID.SPAWNER, '巢心 B_SPAWNER (161,10,203)');
  const chest = T12_CHESTS[3];
  assert.strictEqual(at(chest.c), T12_ID.CHEST_SMALL, 'U-02-C2 (160,9,205)=72');
  const tbl = w.run('advLootTableAt(' + (chest.c[0] + o.x) + ',' + chest.c[1] + ',' +
      (chest.c[2] + o.z) + ', true)');
  assert.deepStrictEqual(tbl, JSON.parse(w.run('JSON.stringify(ADV_LOOT_TIERS.T2)')),
      'U-02-C2 登记=T2 档表');
  const f = T12_FP.faceW;
  let logs = 0;
  let braces = 0;
  for (let x = f[0]; x <= f[2]; x++) {
    for (let z = f[1]; z <= f[3]; z++) {
      for (let y = 9; y <= 12; y++) {
        const id = g(x + o.x, y, z + o.z);
        if (id === T12_ID.LOG) logs++;
        if (id >= 89 && id <= 92) braces++;
      }
    }
  }
  assert.ok(logs >= 6, '西掌子面密支架: 原木格数=' + logs);
  assert.ok(braces >= 1, '密支架 heavy 斜撑: ' + braces);
});

test('E-8 小档裁剪: 160² 铁侧与工具房道具零落位(腔体亦未掏, 240² 起全量)', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  for (const [c, id, tag] of [
    [T12_DOORS.iron.leaf[0], T12_ID.DOOR, '铁门扇'],
    [T12_TORCHES.iron, T12_ID.TORCH, '铁火把'],
    [T12_LAMPS.lampIron, T12_ID.LAMP, '铁灯房灯块'],
    [T12_CHESTS[2].c, T12_ID.CHEST_SMALL, 'U-02-C1'],
    [T12_CHESTS[3].c, T12_ID.CHEST_SMALL, 'U-02-C2'],
    [T12_CORES[1].core, T12_ID.SPAWNER, 'U-02 巢心'],
    [T12_CHESTS[1].c, T12_ID.CHEST_SMALL, 'U-01-C2(工具房)'],
    [T12_CORES[0].core, T12_ID.SPAWNER, 'U-01 巢心(工具房)'],
  ]) {
    assert.notStrictEqual(at(c), id, '160² E-8 裁(整件门): ' + tag);
    assert.strictEqual(at(c), T12_ID.STONE, '160² 未掏实心石(整件不掏): ' + tag);
  }
});

/* ============ TN-V 导视五件(B.4 :293, 11 契约移交; 160² 放行) ============ */

test('B.4 TN-V 导视: 幽光+家向石(尖北 V 五块)+三垛路标石主题顶+冷篝火', () => {
  const w = newW(160);
  const g = snapGrid(w);
  const o = w.run('ADV_O');
  const at = (c) => g(c[0] + o.x, c[1], c[2] + o.z);
  assert.strictEqual(at(T12_TNV.glow), T12_ID.GLOWSTONE, '幽光 (221,6,196)=发光岩');
  const way = T12_WAYS[4]; /* TN-V 尖北 */
  assert.strictEqual(at(way.tip), T12_ID.COBBLE, '家向石 V 尖 (221,·,194)');
  for (const [ax, az] of T12_WAY_ARMS.N) {
    assert.strictEqual(at([way.tip[0] + ax, way.tip[1], way.tip[2] + az]), T12_ID.COBBLE,
        '家向石北臂 (+' + ax + ',+' + az + ')');
  }
  for (const s of T12_TNV.signs) {
    let hit = false;
    for (let y = s.c[1]; y <= s.c[1] + 2; y++) {
      if (at([s.c[0], y, s.c[2]]) === s.top) hit = true;
    }
    assert.ok(hit, '路标石主题顶 ' + s.top + ' 在 (' + s.c.join(',') + ') 垛上');
    assert.notStrictEqual(at(s.c), 0, '路标石垛身在场 (' + s.c.join(',') + ')');
  }
  assert.strictEqual(at(T12_TNV.fire), T12_ID.CAMPFIRE_OUT, '冷篝火 (222,3,197)');
});

/* ============ 路段家向石(G.2 表 B) ============ */

test('G.2 表 B: 硐道中段路段家向石×2(尖指最近地面口: 煤西铁东)', () => {
  const w = newW(160);
  const g160 = snapGrid(w);
  const o160 = w.run('ADV_O');
  /* 煤 (274,17,212) 尖西(语义: 敞槽天光口在西端; G.2 表 B「东」与表 A 矛盾,
     本测按 G.2 头行语义, 规格订正归收口批) */
  const coalTip = [114, 17, 52];
  assert.strictEqual(g160(coalTip[0] + o160.x, coalTip[1], coalTip[2] + o160.z),
      T12_ID.COBBLE, '煤硐路段家向石尖格 (274,17,212)');
  let coalArms = 0;
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (dx === 0 && dz === 0) continue;
      if (g160(coalTip[0] + dx + o160.x, coalTip[1], coalTip[2] + dz + o160.z) ===
          T12_ID.COBBLE) coalArms++;
    }
  }
  assert.ok(coalArms >= 2, '煤硐路段石 V 臂(2 宽巷道嵌平自由度): ' + coalArms);
  /* 铁 (177,16,209) 尖东: 240² */
  const w240 = newW(240);
  const g240 = snapGrid(w240);
  const o240 = w240.run('ADV_O');
  const ironTip = [17, 16, 49];
  assert.strictEqual(g240(ironTip[0] + o240.x, ironTip[1], ironTip[2] + o240.z),
      T12_ID.COBBLE, '铁硐路段家向石尖格 (177,16,209)');
  let ironArms = 0;
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if (dx === 0 && dz === 0) continue;
      if (g240(ironTip[0] + dx + o240.x, ironTip[1], ironTip[2] + dz + o240.z) ===
          T12_ID.COBBLE) ironArms++;
    }
  }
  assert.ok(ironArms >= 2, '铁硐路段石 V 臂: ' + ironArms);
});

/* ============ R-U10 安全区探针(FR-U-GUARD-DOOR-LEAK 单测面) ============ */

test('R-U10 安全区: 可走硐道逐列+支架门格+灯房+硐口外 1 格全在 advSafeZoneAt 内', () => {
  const w = newW(240); /* 双硐道全量档 */
  runPureCore(w, 'js/adventure-difficulty-core.js'); /* 判据权威按需入 vm */
  const o = w.run('ADV_O');
  const safe = (c) => w.run('advSafeZoneAt(' + (c[0] + o.x + 0.5) + ',' + c[1] + ',' +
      (c[2] + o.z + 0.5) + ')');
  /* 煤硐: 下坡段逐列双行 */
  const cz = T12_ADIT_WALK.coal.z;
  for (let x = T12_ADIT_WALK.coal.x1; x <= T12_ADIT_WALK.coal.x2; x++) {
    const y = w.run('advT11CoalStandY(' + x + ')');
    for (const z of cz) {
      assert.ok(safe([x, y, z]), '煤硐可走格 (' + (x + 160) + ',' + y + ',' + (z + 160) + ') 安全区');
    }
  }
  /* 铁硐 */
  const iz = T12_ADIT_WALK.iron.z;
  for (let x = T12_ADIT_WALK.iron.x1; x <= T12_ADIT_WALK.iron.x2; x++) {
    const y = w.run('advT11IronStandY(' + x + ')');
    for (const z of iz) {
      assert.ok(safe([x, y, z]), '铁硐可走格 (' + (x + 160) + ',' + y + ',' + (z + 160) + ') 安全区');
    }
  }
  /* 支架门格(门洞双行)与硐口外 1 格坑底 */
  assert.ok(safe([122, 13, 51]), '支架门煤格 (282,13,211) 安全区');
  assert.ok(safe([9, 12, 48]), '支架门铁格 (169,12,208) 安全区');
  assert.ok(safe([104, 21, 52]), '煤硐口外 1 格坑底 (264,21,212) 安全区');
  assert.ok(safe([25, 20, 49]), '铁硐口外 1 格坑底 (185,20,209) 安全区');
  /* 门开着守卫不索敌的规则值=0: 安全区矩形覆盖 D.3 门内 13/12 格(硬保证), 抽门内最深处 */
  assert.ok(safe([110, 13, 52]), '煤硐门内最深处 (270,13,212) 安全区(D.3 门内 13 格)');
  assert.ok(safe([10, 12, 49]), '铁硐门内最深处 (170,12,209) 安全区(D.3 门内 12 格)');
});

/* ============ D.4 光距核算(R-G7) ============ */

test('D.4 光距: 本票常亮光源对三巢心菱形格距 ≥8(240² 两核+480² U-04 行无核)', () => {
  const w = newW(240);
  const o = w.run('ADV_O');
  const cores240 = [T12_CORES[0].core, T12_CORES[1].core];
  for (const src of T12_LIGHTS) {
    const [lx, ly, lz] = src.c;
    for (const c of cores240) {
      const d = Math.abs(lx - c[0]) + Math.abs(ly - c[1]) + Math.abs(lz - c[2]);
      assert.ok(d >= 8, src.src + ' 对 ' + (c === cores240[0] ? 'U-01' : 'U-02') +
        ' 巢心菱形格距 ' + d + ' ≥8(R-G7)');
    }
  }
  /* 全域扫描: 任何发光格(含既有灯)对两核 ≥8(巢心自身格除外, A.7-2 六邻读法) */
  const buf = w.cells();
  for (let i = 0; i < buf.length; i++) {
    const id = buf[i];
    if (id === 0) continue;
    const x = i % w.W;
    const t = (i - x) / w.W;
    const z = t % w.D;
    const y = (t - z) / w.D;
    const blk = w.run('BLOCKS[' + id + ']') || {};
    if (!blk.light) continue;
    for (const c0 of cores240) {
      const c = [c0[0] + o.x, c0[1], c0[2] + o.z];
      if (x === c[0] && y === c[1] && z === c[2]) continue;
      const d = Math.abs(x - c[0]) + Math.abs(y - c[1]) + Math.abs(z - c[2]);
      assert.ok(d >= 8, '发光格 ' + id + ' @(' + x + ',' + y + ',' + z + ') 对巢心距 ' + d);
    }
  }
  /* U-04 行先落: 480² 巢位锚无巢心无核(P1 腔体, D.3 行先落语义) */
  const w480 = newW(480);
  const o480 = w480.run('ADV_O');
  const u04 = T12_CORES[2];
  assert.notStrictEqual(
      snapGrid(w480)(u04.core[0] + o480.x, u04.core[1], u04.core[2] + o480.z),
      T12_ID.SPAWNER, 'U-04 巢心不落(P1 腔体未建, B.12/T-FOR-26)');
});

/* ============ 结构件直写不记账红线(T15 路碑先例) ============ */

test('结构件直写不记账: 本票道具格零进 advOreSpots 白名单(账面=T11 态零增量)', () => {
  const oldWset = oldW(160);
  const newWset = newW(160);
  const a = oldWset.run('advOreSpots').map((s) => s.x + ',' + s.y + ',' + s.z).sort();
  const b = newWset.run('advOreSpots').map((s) => s.x + ',' + s.y + ',' + s.z).sort();
  assert.deepStrictEqual(b, a,
      '道具段唯一写口=setBlockRaw 直写(不经 advTryOre): 白名单账零增量(T15 先例)');
});
