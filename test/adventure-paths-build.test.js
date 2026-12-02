'use strict';
/* ============================================================
   T-FOR-15 路网与引导物 + 到达体验 · 建场集成面 — node --test (零依赖)
   ------------------------------------------------------------
   票面: impl-plan §B.3 T-FOR-15(路床四径/外环/内环 K 段, 东径零变化;
   K 段引导物 G.2/G.1; advPathCorridorAt 通廊判据; 让树 13+4; 三落点)。
   规格权威: 主稿 §3.8.1/§3.8.3/R-G11/§5.3; K 稿 G.1~G.5; N 稿 G.1/G.6;
   S 稿 G.1/G.4。坐标书写 = 内容坐标(世界 480 − 160), 随档 +o 派生
   (junction-registry 同缝); 建场件 y = 地表随写(ADV_GROUND+advHeightAt+1)。
   建场四件(§B.3 共同验收): ① 160² 快照重定基线(SNAP_160.home 随绿方重登记)
   + 差分 ⊆ 申报足迹; ② 越界哨兵零命中(四档); ③ 480 耗时 ≤1.5×;
   ④ 真清扫器零移除。专项: E-6 轴线通廊零树(16 处让树全撤)、东径床行
   逐字节零变化、落点走廊无高于 1 格件、160² 四落点逐字节不变(E-1)。
   红因: 本文件全部断言对未实体化的恒等空壳为红(路床/引导物/让树/落点
   全部缺席)。
   口径裁决(红方, 探针实测 2026-12-01, 施工基线 efcafb2; 经理合并解前滚
   2ba9b01, 见 T15_BASE 注):
   · E-6 零树矩形实扫 6 干: 稿面 #3#4 + 稿外 (320,229)/(348,236)/(349,228)/
     (428,232) —— 让树表 16 行钉死, 后四行是断言所迫的增补(登记 §8.3 口径)。
   · 通廊断言取「新增件」口径(对旧 vm 比对): 带内有稿外树与既有结构
     (山洞口小丘/望塔核心橡树 (275,232)/湖东 (284,239) 保留树/南径 band0
     核心橡树 (222,254)) —— K 稿 G.5「现网 37 棵核心橡树逐棵不动」优先,
     全廊绝对零树只钉 E-6 矩形(票面原文)。
   · 建场件 y 随地表写(terrain-following): K 稿五处字面 y 与现地表不符
     (I-9 灯柱/家向 h=-1、西断家向 h=+2、北断家向/环8断路标 h=+1)——
     浮件会被清扫器移除(建场④), K 稿 G.1 自注「嵌平件随地表写」为准。
   ============================================================ */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require('./helpers/sized-world.js');
const t13 = require('./helpers/t13-spec-tables.js'); /* T-FOR-13 规格单源(差分足迹
   并集与基线前滚, 红方修测批 2026-12-01) */
/* 〔D1-impl-2 重定基线〕原 t16 簇足迹面支(480² 差分并 T16 簇足迹)随锚前滚退役(建场①③ 改零变化锁) */

const ROOT = path.join(__dirname, '..');
const T15_BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e'; /* 集成 tip(T-FOR-13
   红方裁决随票前滚 2026-12-01: 本票施工基线; 前值链 efcafb2(15 施工基线)→
   2ba9b01(经理合并解前滚=T-FOR-10 批 A 掏洞与 G1 金腔修复实体化后的合并态
   现网), 差异面随基线逐票收窄为纯最新票面) */
/* 〔D1-impl-2 一次性重定基线(2026-12-02, 主稿 §7.1 #17 口径)〕480² 建场① 差分锚由 T15_BASE(515b3f6) 前滚到
   本票提交 d10a3f1(步骤 4 松叶接线, D1 代码与测试全在): 本票重定 = D1 林相 + 地形 + 松叶,
   足迹 = 全图(新区密度全域变; design-lead probe-diffsize 体量 182,221 格 = 树 101,836 / 草丛花 ~38k /
   地形件 ~41k / 矿石域随地形转移 ~10k); 票面「差分 ⊆ 申报足迹」判据在 D1 后失准, 重定前 T15_BASE 实差 183,700 格 / 足迹外 139,876 格,
   足迹矩形豁免不可达——差分归零 = 零变化锁, 后续票以 D1-impl-2 落地后的世界为新基线。
    票前锚 T15_BASE 仍供 160² 差分钉、E-1、E-6 / 东径 / 通廊的新旧对比与建场③ 耗时基线(皆绿, 不动)。 */
/* 〔改造 D3 推进(2026-12-02, D3-impl 步骤5b)〕零变化锁锚由 T15_BASE_D1(d10a3f1) 前滚到 D3 迁巢提交 82b55c4
    (步骤 5a 旧址压平圆保留, 源改终态): D3 重定 = 黑巢迁西野南麓 (66,262) + K-10/K-11 迁位 + 前庭 480 布局 +
    保留区 25 条让树 185 棵 + K-09 换池; 重定前对 d10a3f1 实差 22,129 格。判据不动(差分为空);
    票前锚 T15_BASE 的 160² 差分钉 / E-6 / 东径 / 通廊 / 耗时基线照旧。 */
/* 〔D3-impl-2 推进(2026-12-02)〕锚由 D3 迁巢提交 82b55c4 前滚到 K-09 迁位落地源改终态 863ad46(K-09 终址方案 C 丘心
   (304,206) + 西南朝向院布局 + K09-yard / 锥随址迁移 + K11-s-door 裁短 + T15 路床格新区禁树(裁决①, 生产档));
   重定前对 82b55c4 实差 2716 格(① 落地前七文件同读) / 2623 格(① 落地后 paths-build 实读, 余六文件同机制同量级)。判据不动
   (差分为空); E-6 / 东径(按裁决② 增新址影响圈内随地表竖移豁免) / 通廊 / 耗时基线照旧。 */
const T15_BASE_D3 = '863ad468c352c9a0bb33414c7418213ae463e5c9';
/* K-09 迁位前的 D3 锚(D3-impl 步骤5b 的 D3 锚, 固定不前滚): 只供裁决②「T15 路料零改写」对比——该钉量的是
   本票对路床的净效应(油棚支径下沉 13 列 ⊆ K-09 新址影响圈), 基线必须是迁位前世界, 不能跟着零变化锁走 */
const T15_BASE_PRE_K09 = '82b55c4c5a52e58eb0396a47671ea07af68a174b';
const ADV_GROUND = 24;

/* ============ 规格表(单源: test/helpers/t15-spec-tables.js; 内容坐标, 世界 = 内容 + o) ============ */
const {ROADS, FIRES, LAMPS, SIGNS, WAYS, LAND_STONES, YIELDS} = require('./helpers/t15-spec-tables.js');
const t14 = require('./helpers/t14-spec-tables.js'); /* 〔T-FOR-14 修测批二〕差分足迹并集扩 T14 支 */

/* G.2 不放件口径: I-4 冷篝火归 K-12(不另放), I-5 灭灯柱不设(广场内是已点
   灯柱 P1 (239,236) · P2 (251,236), T-FOR-13 在册, 本票不碰) */
const GUIDE_ABSENT = [
  {at: [115, 43], kind: 'fire', why: 'I-4 冷篝火=K-12 守林人营地件(不另放)'},
  {at: [79, 76], kind: 'keep', why: 'I-5 灭灯柱不设: 广场已点灯柱 P1 (239,236) 原样(G.2)'},
  {at: [91, 76], kind: 'keep', why: 'I-5 灭灯柱不设: 广场已点灯柱 P2 (251,236) 原样(G.2)'},
];

/* ============ 世界缓存(同文件顺序执行, 惰性建一次) ============ */
const WORLDS = {};
function worldFor(size, old) {/* old: true = 票前锚 | 锚 hash 串(D3 锚) */
  const base = typeof old === 'string' ? old : T15_BASE;
  const key = size + (old ? 'o' + base.slice(0, 7) : 'n');
  if (!WORLDS[key]) {
    const opts = {size};
    if (old) {
      opts.sources = {
        'js/adventure-core.js': execSync('git show ' + base + ':js/adventure-core.js',
            {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8'),
        'js/adventure-paths-core.js': execSync('git show ' + base + ':js/adventure-paths-core.js',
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

/* 落点安全区查询(装具域可能缺 advLandingZoneAt——红期退化 false, 不炸) */
function zoneAt(w, x, z) {
  return w.run('typeof advLandingZoneAt === "function" ? !!advLandingZoneAt(' + x + ',' + z + ') : false');
}

/* T-FOR-16 远圈密度回撤豁免(判据思路同 adventure-grove-build 的
   makeRetractJudge, 红方修测 2026-12-01 根干柱带归属): 差异格旧值 ∈ {5,7}
   且新值出 {5,7}, 且 ±2 邻域存在旧世界原木干柱、该柱列 advNewlandBand ===
   far——远圈散布树整棵回撤(ADV_NEWLAND.tree.far 0.0008→0.0004 密度槽)的
   合法效应, 非地形/结构改动; 柱列判据带缓存(每列一次 vm 往返) */
function makeFarRetractJudge(oldW) {
  const a = oldW.cells();
  const W = oldW.W;
  const D = oldW.D;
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
              band = oldW.run('advNewlandBand(' + cx + ',' + cz + ')');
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

/* 件锚格集(G.2 节点件): runs/gaps 断言在件锚格让位——节点件与床起点/床行
   的重叠是稿面内在(I-2 火=W-环-7 起点、I-9 火=W-环-3 中行、I-1 火贴 W-环-6
   端), 件坐标权威(R-G11 沿线纪律由 Chebyshev 断言与通廊高度扫描承担;
   红方裁决修测 2026-12-01) */
function pieceAnchorSet(o) {
  return new Set(FIRES.concat(LAMPS, SIGNS.map((r) => [r[0], r[1]]), WAYS.map((r) => [r[0], r[1]]))
      .map(([x, z]) => (x + o.x) + ',' + (z + o.z)));
}

/* 申报足迹矩形(世界坐标, 随档 o 派生; y 统一 [20,42]: 高度场 ±3 + 件高 + 让树冠)
   + 〔T-FOR-13 红方修测批 2026-12-01〕基线前滚后差异面 = 纯 T-FOR-13 家区面,
   足迹并集并入 t13 家区包络(t13.footprintRects 单源; 建场票足迹并集惯例)
   〔T-FOR-14 修测批二 2026-12-01〕T14 支走 inT14Foot 单独过滤(t14 自带
   y 门 [16,36] 与本地门 [20,42] 不同域, 不 concat 混门; 带档门语义反转后
   旧世界组合态 T14 组零写, 差分面 = 正常 T14 支) */
function footprintRects(w) {
  const o = w.run('ADV_O');
  const rects = [];
  const push = (x1, x2, z1, z2) => rects.push(
      [x1 + o.x, x2 + o.x, z1 + o.z, z2 + o.z]);
  for (const r of ROADS) push(r.box[0], r.box[1], r.box[2], r.box[3]);
  for (const [x, z] of FIRES.concat(LAMPS)) push(x - 1, x + 1, z - 1, z + 1);
  for (const [x, z] of SIGNS) push(x - 1, x + 1, z - 1, z + 1);
  for (const [x, z] of WAYS) push(x - 2, x + 2, z - 2, z + 2);
  for (const [x, z] of YIELDS) push(x - 2, x + 2, z - 2, z + 2); /* 让树冠包络 */
  return rects.concat(t13.footprintRects(o));
}
function inRects(rects, x, y, z) {
  if (y < 20 || y > 42) return false;
  for (const [x1, x2, z1, z2] of rects) {
    if (x >= x1 && x <= x2 && z >= z1 && z <= z2) return true;
  }
  return false;
}
/* 〔T-FOR-14 修测批二〕T14 支过滤(t14 自带 y 门 [16,36]: 坑底篝火 y18 ~
   望塔护沿 y35, 与 t15/t13 的 [20,42] 门不同域, 不混用全局门) */
function inT14Foot(x, y, z, o) {
  return t14.inRects(t14.footprintRects(o), x, y, z);
}

/* 落点安全区格集(paths-core 自派 advLandingZoneAt: 三门 9 圆+走廊矩形+南矩形;
   全 y 列) */
function landingZoneCols(w) {
  const cols = w.run('(function(){ const out = [];' +
      ' for (let x = 0; x < WORLD_W; x++) for (let z = 0; z < WORLD_D; z++) {' +
      ' if (typeof advLandingZoneAt === "function" && advLandingZoneAt(x, z)) out.push([x, z]); }' +
      ' return out; })()');
  return cols;
}

/* ============ 建场② 哨兵(四档) ============ */
test('T-FOR-15 建场②: 160/240/320/480 建场越界写哨兵零命中(内容负坐标落点/外环裁剪不越界)', () => {
  for (const size of [160, 240, 320, 480]) {
    const w = worldFor(size, false);
    assert.strictEqual(w.oob().length, 0, size + '² 越界写哨兵零命中');
  }
});

/* T-FOR-11 合并态面(随票展基, fbadc47 支并支纯加法): 基线 515b3f6 不含 11——
   批 B 六域(硐道×2/TN-V/金腔/富脉×2, 与 dress-build T11_FP 同表语义)+ p 回填
   矿石域(ADV_ORES[].p 密度回填差异面 = 全图散布减簇, 不可能收进矩形足迹;
   差异格新旧值 ∈ {石头3, 四矿 36..39} 封闭转移即随票合法) */
const ORE_DOMAIN_11 = [3, 36, 37, 38, 39];
const T11_FP_11 = [
  [105, 123, 51, 54], [8, 25, 48, 51], [59, 63, 33, 38],
  [66, 71, 32, 37], [109, 126, 36, 51], [0, 17, 40, 47],
];
function inT11Foot(x, z, o) {
  for (const [x1, x2, z1, z2] of T11_FP_11) {
    if (x >= x1 + o.x && x <= x2 + o.x && z >= z1 + o.z && z <= z2 + o.z) return true;
  }
  return false;
}
function inOreDomain(va, vb) {
  return ORE_DOMAIN_11.indexOf(va) >= 0 && ORE_DOMAIN_11.indexOf(vb) >= 0;
}

/* ============ 建场① 差分 + E-1(160²) ============ */
test('T-FOR-15 建场① E-1: 160² 四落点安全区逐列逐字节不变(到达朝向面零触碰)', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const cols = landingZoneCols(newW);
  assert.ok(cols.length > 200, '落点安全区格集非空(有牙; 缺 advLandingZoneAt 即红): ' + cols.length + ' 列');
  const a = oldW.cells();
  const b = newW.cells();
  const strideZ = newW.W;
  const strideY = newW.W * newW.D;
  let bad = 0; const sample = [];
  const o = newW.run('ADV_O');
  for (const [x, z] of cols) {
    for (let y = 0; y < newW.H; y++) {
      const i = y * strideY + z * strideZ + x;
      if (a[i] !== b[i]) {
        /* 〔T-FOR-11 合并态豁免〕p 回填重排安全区内矿格(矿石域封闭转移),
           结构面(挖方/植被/水等)仍零容忍 */
        if (inOreDomain(a[i], b[i])) continue;
        /* 〔T-FOR-14 修测批二〕望塔护沿列豁免(R-G12/#31 失足防护件, 塔体
           垂直包络内非落区地面障碍; 塔体既有件本在安全区窗内, 护沿是其
           塔顶延续): 足迹外零容忍语义不变, T14 申报足迹内且为规格件 */
        if (inT14Foot(x, y, z, o)) continue;
        bad++;
        if (sample.length < 6) sample.push(x + ',' + y + ',' + z + ':' + a[i] + '->' + b[i]);
      }
    }
  }
  assert.strictEqual(bad, 0,
      '160² 四落点安全区(9 圆+走廊+南门圆)必须逐字节不变(矿石域封闭转移豁免, E-1 不改朝向): ' +
      sample.join(' | ') + (bad > 6 ? ' 等 ' + bad + ' 格' : ''));
});

test('T-FOR-15 建场①: 160² 差分格 ⊆ 申报足迹(路床/引导物/落点件/让树冠包络) ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域', () => {
  const oldW = worldFor(160, true);
  const newW = worldFor(160, false);
  const rects = footprintRects(newW);
  const o = newW.run('ADV_O');
  const bufA = oldW.cells();
  const bufB = newW.cells();
  const diff = diffCells(newW, bufA, bufB);
  const out = diff.filter(([x, y, z]) => {
    if (inRects(rects, x, y, z) || inT11Foot(x, z, o) || inT14Foot(x, y, z, o)) return false;
    const i = (y * newW.D + z) * newW.W + x;
    return !inOreDomain(bufA[i], bufB[i]);
  });
  /* 〔D1-impl-2 防爆〕差分清单只断长度: Node 24 的 deepStrictEqual(大数组, 空数组字面量) 失败路径
      按元素拼消息会吃光整机内存(13.9 万元素实测 90GB), 样本与总数已在消息里 */
  assert.strictEqual(out.length, 0,
      '160² 差异格必须全部落在申报足迹 ∪ T11 六域 ∪ 矿石域 ∪ T14 支内(实差 ' + diff.length +
      ' 格, 足迹外 ' +
      out.slice(0, 8).map((c) => c.join(',')).join(' ') + (out.length > 8 ? ' 等 ' + out.length : '') + ')');
  assert.ok(diff.length > 50, '160² 快照确有移动(路床落 160 档 K 区, 差分有牙): ' + diff.length + ' 格');
});

/* ============ 建场① 差分 480 + 建场③ 耗时 ============ */
test('T-FOR-15 建场①③: 480² 对 D3 锚差分为空〔锁〕+ 耗时 ≤1.5x(读数进回执)', () => {
  /* 〔D1-impl-2 一次性重定基线〕原「480² 差分 ⊆ 申报足迹 ∪ T11 六域 ∪ 矿石域 ∪ T14 支 ∪ T16 簇足迹 ∪
     远圈回撤域」对 T15_BASE 的差分在 D1 后实差 183,700 格 / 足迹外 139,876 格(林相/地形/松叶全域面,
     足迹矩形豁免不可达)——差分改对专用锚归零 = 零变化锁, 票面足迹判据随锚前滚退役(本测只用过);
     〔改造 D3 推进〕锚由 d10a3f1 前滚到 82b55c4(迁巢 + 保留区让树, 重定前实差 22,129 格), 判据不动。
     建场③ 耗时仍对票前锚 T15_BASE。E-6 / 东径 / 通廊的新旧对比钉不走本锚(见 T15_BASE_D3 注)。 */
  const oldW = worldFor(480, true);
  const baseW = worldFor(480, T15_BASE_D3);
  const newW = worldFor(480, false);
  assert.strictEqual(newW.oob().length, 0, '480 越界写哨兵零命中(建场②复钉)');
  const diff = diffCells(newW, baseW.cells(), newW.cells());
  /* 〔D1-impl-2 防爆〕差分清单只断长度(同建场① 160² 注) */
  assert.strictEqual(diff.length, 0,
      '480² 对 D3 锚(' + T15_BASE_D3.slice(0, 7) + ')差分为空(零变化锁): ' +
      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));
  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,
      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③, 基线 = 票前锚 T15_BASE): old=' + oldW.ms +
      'ms new=' + newW.ms + 'ms');
});

/* ============ 480 路床逐格(K 稿 G.1) ============ */
test('T-FOR-15 480 路床: K 段直段逐格(间断铺 parity/踩出的道换皮) + 断点空盒 + 斜段属性', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x, y, z);
  const ocell = (x, y, z) => oldW.cell(x, y, z);
  const o = w.run('ADV_O');
  /* K 段门: K 矩形内且不在落点安全区(160² 北门列被守卫抑制的形态);
     落点三床是安全区的合法住民(只在 480 在域), 不吃 K 门 */
  const isLanding = (seg) => seg.name.indexOf('落点') >= 0;
  const pieceAnchors = pieceAnchorSet(o);
  const gates = (seg, x, z) => {
    if (x < 0 || z < 0 || x >= w.W || z >= w.D) return false;
    if (isLanding(seg)) return true;
    return w.run('advInKRect(' + x + ',' + z + ')') && !zoneAt(w, x, z);
  };
  const s = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  /* 〔改造 D3 改断言〕旧世界自身地表顶: 黑巢旧址 r9 压平圆随迁撤走 → 西径 K 段 x∈[165,185] 地表 -1
     (自然起伏; D3 §1.8 旧址回自然, 申报 D2 I-1)——新旧同 y 比对会读到旧世界地面下一格而假红,
     「T15 不写此格」语义改按各世界自己的地表顶比块值(本测三处同 y 比对同改) */
  const os = (x, z) => ADV_GROUND + oldW.run('advHeightAt(' + x + ',' + z + ')');
  /* 斜段理想线格集(世界坐标, 圆整采样与下方斜段断言同式): 斜段按稿面写床
     不问直段 parity(K 稿 G.1 斜段=端点连线), 北径 diag 端点 (59,74) 恰为
     奇格且落在北径 run2 内——直段「奇格不得改写」对斜段线格不适用, 口径
     重叠处以斜段为准、直段断言让位(红方裁决修测 2026-12-01) */
  const diagCells = new Set();
  for (const seg of ROADS) {
    for (const [dx1, dz1, dx2, dz2] of seg.diags) {
      const ax = dx1 + o.x; const az = dz1 + o.z;
      const bx = dx2 + o.x; const bz = dz2 + o.z;
      const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        diagCells.add(Math.round(ax + (bx - ax) * t) + ',' + Math.round(az + (bz - az) * t));
      }
    }
  }
  /* 多段共格(口径重叠): 异质(lang 不同)重叠格的铺面归属是写序细节、稿面
     未定——直段逐格断言让位(内环W环6 [32,34,49,50] 与铁坑支径 dirt 段
     [16,34,48,49] 共 x∈[32,34],z=49 行; 红方裁决修测 2026-12-01)。
     同质重叠(西径W西与渡口支径共 [28,37,94,95] 段, 同 lang 同期望)不豁免,
     断言面不缩 */
  const claim = new Map(); /* 'x,z' -> Set(lang) */
  for (const seg of ROADS) {
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let x = x1 + o.x; x <= x2 + o.x; x++) {
        for (let z = z1 + o.z; z <= z2 + o.z; z++) {
          const k = x + ',' + z;
          if (!claim.has(k)) claim.set(k, new Set());
          claim.get(k).add(seg.lang);
        }
      }
    }
  }
  const mixedCells = new Set();
  for (const [k, langs] of claim) {
    if (langs.size > 1) mixedCells.add(k);
  }
  let checked = 0;
  for (const seg of ROADS) {
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let x = x1 + o.x; x <= x2 + o.x; x++) {
        for (let z = z1 + o.z; z <= z2 + o.z; z++) {
          if (!gates(seg, x, z)) continue;
          if (pieceAnchors.has(x + ',' + z)) continue; /* 件锚格让位(见上注) */
          if (mixedCells.has(x + ',' + z)) continue; /* 异质共格让位(见上注) */
          /* 〔T-FOR-14 修测批二〕B.8 东侧阶掏空格让位: 环8 断点链 (223,171)
             (内容 (63,11)) 与 K 稿 B.8 东侧阶掏空格共格, advCavePostPaths 按
             T13 advBuildHomeMill 共格后写先例重申 B.8 终态(掏空)——两规格
             字面冲突, B.8 为 T-FOR-14 票面权威后写胜出, 路床该格断链归规格
             订正收口批裁定 */
          if (x === 223 && z === 171) continue;
          /* 〔T-FOR-14 修测批二〕B.7 东柱基格让位: 铁坑支径 (186,209)
             (内容 (26,49)) 与 K 稿 B.7 木框东柱 (186,22~24,209) 共格——柱
             接地立在漏斗阶面(y22..24), dirt 床断言吃高度场面(挖方不反映)
             旧值空气; B.7 为 T-FOR-14 票面权威, 床格断链归规格订正收口批 */
          if (x === 186 && z === 209) continue;
          const top = s(x, z);
          checked++;
          if (seg.lang === 'cobble') {
            if (diagCells.has(x + ',' + z)) continue; /* 斜段线格: 斜段口径管辖(下方专断言) */
            if ((x + z) % 2 === 0) {
              assert.strictEqual(cell(x, top, z), 4,
                  seg.name + ' 间断铺 (' + x + ',' + z + ') 偶格须圆石@地表, 实 ' + cell(x, top, z));
            } else {
              /* 〔改造 D3 改断言〕奇格「不得改写」= 两世界各自地表面上同为自然面块(原同 y 比对撞上黑巢旧址
                 压平圈撤走后的地表 -1, 见 os 注)。「T15 不写奇格」语义不变 */
              assert.strictEqual(cell(x, top, z), ocell(x, os(x, z), z),
                  seg.name + ' 奇格不得由本票改写 (' + x + ',' + z + '; 新地表 y' + top + ' / 旧 y' + os(x, z) + ')');
            }
          } else {
            if (ocell(x, os(x, z), z) === 1) {
              assert.strictEqual(cell(x, top, z), 2,
                  seg.name + ' 踩出的道 (' + x + ',' + z + ') 草皮须换泥土, 实 ' + cell(x, top, z));
            } else {
              assert.strictEqual(cell(x, top, z), ocell(x, os(x, z), z),
                  seg.name + ' 非草皮格不得改写 (' + x + ',' + z + ') 实 ' + cell(x, top, z));
            }
          }
        }
      }
    }
    for (const [gx1, gx2, gz1, gz2] of seg.gaps) {
      for (let x = gx1 + o.x; x <= gx2 + o.x; x++) {
        for (let z = gz1 + o.z; z <= gz2 + o.z; z++) {
          if (!gates(seg, x, z)) continue;
          if (pieceAnchors.has(x + ',' + z)) continue;
          const top = s(x, z);
          assert.strictEqual(cell(x, top, z), ocell(x, os(x, z), z),
              seg.name + ' 断点 (' + x + ',' + z + ') 路消失(格不得改写; 各世界自身地表顶)');
        }
      }
    }
    /* 床邻判据(斜段用): 本体床(圆石/泥土)或非草皮格原样都算有床 */
    const hasBedNear = (x, z) => {
      for (let ix = x - 1; ix <= x + 1; ix++) {
        for (let iz = z - 1; iz <= z + 1; iz++) {
          if (ix < 0 || iz < 0 || ix >= w.W || iz >= w.D) continue;
          const t = s(ix, iz);
          if (seg.lang === 'cobble' ? cell(ix, t, iz) === 4 : cell(ix, t, iz) === 2) return true;
          if (seg.lang === 'dirt' && ocell(ix, t, iz) !== 1 && cell(ix, t, iz) === ocell(ix, t, iz) &&
              ocell(ix, t, iz) !== 0) return true; /* 非草皮格原样也算床邻 */
        }
      }
      return false;
    };
    for (const [dx1, dz1, dx2, dz2] of seg.diags) {
      const ax = dx1 + o.x; const az = dz1 + o.z;
      const bx = dx2 + o.x; const bz = dz2 + o.z;
      /* 斜段断言只钉本票可写域(写者门同式 gates(): 世界内 && K 矩形 &&
         非落点安全区; 落点床全域)——外环K段 J5(306,152)/J6(320,184) 端点
         都在 K 矩形界外, 域外段床归外环泳道后票, 本票零义务(红方裁决
         修测 2026-12-01) */
      if (gates(seg, ax, az)) {
        assert.ok(hasBedNear(ax, az), seg.name + ' 斜段起点 (' + ax + ',' + az + ') 有床');
      }
      if (gates(seg, bx, bz)) {
        assert.ok(hasBedNear(bx, bz), seg.name + ' 斜段终点 (' + bx + ',' + bz + ') 有床');
      }
      const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
      /* 〔T-FOR-13 红方裁决修测 2026-12-01〕风车塔基足迹内线格豁免: K-03 塔基
         6×6 石砖整板后写(advBuildHomeMill 挂 advBuildPaths 后, 塔基与风车支径
         床共格=规格内在——支径通到塔基门前), 支径 diag 理想线点 (234,255)/
         (233,256) 落塔基内被石砖覆写, 3×3 邻域无圆石——床格让位与塔基整板
         不可兼得, 申报件足迹内样本豁免(与 pieceAnchors 件锚让位同款惯例) */
      const millFoot = t13.WINDMILL.base;
      const inMill = (px, pz) => px >= millFoot.x1 + o.x && px <= millFoot.x2 + o.x &&
          pz >= millFoot.z1 + o.z && pz <= millFoot.z2 + o.z;
      let miss = 0; const firstMiss = [];
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const px = Math.round(ax + (bx - ax) * t);
        const pz = Math.round(az + (bz - az) * t);
        if (!gates(seg, px, pz)) continue; /* 域外样本不钉(写者门外零义务) */
        if (inMill(px, pz)) continue; /* T-FOR-13 塔基足迹内样本豁免(见上注) */
        if (!hasBedNear(px, pz)) {
          miss++;
          if (firstMiss.length < 3) firstMiss.push(px + ',' + pz);
        }
      }
      assert.ok(miss === 0, seg.name + ' 斜段理想线断档 ' + miss + ' 处: ' + firstMiss.join(' '));
    }
  }
  assert.ok(checked > 800, '直段断言面有牙(实查 ' + checked + ' 格)');
});

/* ============ 480 引导物逐件(K 稿 G.2 + G.1 断点件) ============ */
test('T-FOR-15 480 引导物: 冷篝火/灭灯柱/路标石/家向石逐件落位 + 顶上空着 + 不占路床', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const cell = (x, y, z) => w.cell(x, y, z);
  const ocell = (x, y, z) => oldW.cell(x, y, z);
  const o = w.run('ADV_O');
  const s = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  /* 路床实际写入格集(家具不得占): cobble 只在 (x+z) 偶格写, dirt 满铺——
     按「实际会写的格」建模(红方裁决修测 2026-12-01: 原矩形全格口径把
     断续铺的奇格空位也算床, 与 G.2 节点件(I-1 冷篝火 (194,227) 奇格)假冲突) */
  /* 件锚格集: G.2 节点件与床起点/床行的重叠是稿面内在(I-2 火=W-环-7 起点、
     I-9 火=W-环-3 中行、I-1 火贴 W-环-6 端)——件坐标权威, runs/gaps 断言在
     件锚格让位(红方裁决修测 2026-12-01; R-G11 沿线纪律由 Chebyshev 断言与
     通廊高度扫描承担) */
  /* 路床实际写入格集(语言建模: cobble 只在 (x+z) 偶格写, dirt 满铺) */
  const beds = new Set();
  for (const seg of ROADS) {
    for (const [x1, x2, z1, z2] of seg.runs) {
      for (let x = x1; x <= x2; x++) {
        for (let z = z1; z <= z2; z++) {
          if (seg.lang === 'cobble' && (x + z) % 2 !== 0) continue;
          beds.add((x + o.x) + ',' + (z + o.z));
        }
      }
    }
  }
  for (const [x, z] of FIRES) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    assert.strictEqual(cell(wx, top + 1, wz), 82, '冷篝火 (' + wx + ',' + wz + ') =82@s+1');
    assert.strictEqual(cell(wx, top + 2, wz), ocell(wx, top + 2, wz), '冷篝火上方不得有件');
  }
  for (const [x, z] of LAMPS) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    assert.strictEqual(cell(wx, top + 1, wz), 4, '灭灯柱 (' + wx + ',' + wz + ') 柱脚圆石');
    assert.strictEqual(cell(wx, top + 2, wz), 4, '灭灯柱柱身圆石');
    assert.strictEqual(cell(wx, top + 3, wz), ocell(wx, top + 3, wz), '灯柱顶上空着(不写火把)');
  }
  for (const [x, z, topId, h] of SIGNS) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    for (let i = 1; i < h; i++) {
      assert.strictEqual(cell(wx, top + i, wz), 4, '路标石 (' + wx + ',' + wz + ') 垛层 +' + i);
    }
    assert.strictEqual(cell(wx, top + h, wz), topId,
        '路标石 (' + wx + ',' + wz + ') 顶块主题 id=' + topId);
  }
  /* 家向石: 尖格 + 四臂, 指向家(ADV_HUT 心 221,241 世界); 显式方向注记逐条核对 */
  const hutC = w.run('[(ADV_HUT.x1 + ADV_HUT.x2) / 2, (ADV_HUT.z1 + ADV_HUT.z2) / 2]');
  const dirOf = (wx, wz) => {
    const dx = hutC[0] - wx; const dz = hutC[1] - wz;
    if (Math.abs(dx) >= Math.abs(dz)) return dx >= 0 ? 'E' : 'W';
    return dz >= 0 ? 'S' : 'N';
  };
  const armOff = {E: [[-1, -1], [-2, -2], [-1, 1], [-2, 2]], W: [[1, -1], [2, -2], [1, 1], [2, 2]],
    S: [[-1, -1], [-2, -2], [1, -1], [2, -2]], N: [[-1, 1], [-2, 2], [1, 1], [2, 2]]};
  for (const [x, z, explicit] of WAYS) {
    const wx = x + o.x; const wz = z + o.z; const top = s(wx, wz);
    const dir = explicit || dirOf(wx, wz);
    assert.strictEqual(cell(wx, top + 1, wz), 4, '家向石 (' + wx + ',' + wz + ') 尖格');
    for (const [ax, az] of armOff[dir]) {
      const at = s(wx + ax, wz + az); /* 臂格随各格自身地表(嵌平件随地表写) */
      assert.strictEqual(cell(wx + ax, at + 1, wz + az), 4,
          '家向石 (' + wx + ',' + wz + ') 臂格偏移 ' + ax + ',' + az + '(向 ' + dir + ', 逐格地表)');
    }
  }
  /* 显式方向注记与家锚派生一致(K 稿: I-1 尖指东 / I-5 尖指西 / N 稿北S西E / S 稿南N) */
  assert.strictEqual(dirOf(196, 228), 'E', 'I-1 尖指东(稿面注记)');
  assert.strictEqual(dirOf(245, 237), 'W', 'I-5 尖指西');
  assert.strictEqual(dirOf(220, 30), 'S', '北落点尖指南(N 稿 G.6)');
  assert.strictEqual(dirOf(38, 232), 'E', '西落点尖指东');
  assert.strictEqual(dirOf(216, 445), 'N', '南落点尖指北(S 稿 G.4)');
  /* G.2 不放件口径 + 沿线家具离床 ≥2(K 稿 G.3: L9 离床 3/I-6 对离床 2/南断床东第 2 格) */
  for (const {at, kind, why} of GUIDE_ABSENT) {
    const wx = at[0] + o.x; const wz = at[1] + o.z; const top = s(wx, wz);
    if (kind === 'fire') {
      assert.notStrictEqual(cell(wx, top + 1, wz), 82, why + ' (' + wx + ',' + wz + ')');
    } else {
      assert.strictEqual(cell(wx, top + 1, wz), ocell(wx, top + 1, wz),
          why + ' (' + wx + ',' + wz + ') 保持原样');
    }
  }
  const chebToBed = (wx, wz) => {
    let m = 1e9;
    for (const k of beds) {
      const [bx, bz] = k.split(',').map(Number);
      m = Math.min(m, Math.max(Math.abs(wx - bx), Math.abs(wz - bz)));
    }
    return m;
  };
  assert.ok(chebToBed(222, 216) >= 3, 'L9 离北径床 3 格(K 稿 G.3), 实 ' + chebToBed(222, 216));
  assert.ok(chebToBed(272, 237) >= 2 && chebToBed(270, 237) >= 2, 'I-6 灯柱/路标石离东径床 2 格');
  assert.ok(chebToBed(219, 311) >= 2, '南断路标石床东第 2 格');
  /* 南断路标石紧邻一格留空(床东第 1 格 = 218 不写) */
  const t218 = s(218, 311);
  assert.strictEqual(cell(218, t218, 311), ocell(218, t218, 311), '南断紧邻一格留空(218,311)');
});

/* ============ 落点: 三石三床 + 走廊无高于 1 格件 + 9 圈无新增件 ============ */
test('T-FOR-15 480 落点: 家向石三件 + 垭口三床 + 安全区内高于地表 1 格零新增(R-G11)', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const cols = landingZoneCols(w);
  const strideZ = w.W;
  const strideY = w.W * w.D;
  const o = w.run('ADV_O');
  /* T-FOR-16 返工适配(2026-12-01): 远圈密度回撤豁免——tree.far 0.0008→0.0004
     撤掉的远圈散布树冠可溢进安全区列(实证 (36,235) 干柱 band=far, 冠叶
     34,29,234 等 7>0), 回撤是减法不添障碍, 不算违例 */
  const isFarRetract = makeFarRetractJudge(oldW);
  const stones = new Set(LAND_STONES.map(([x, z]) => (x + o.x) + ',' + (z + o.z)));
  const surf = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  let violations = 0; const sample = [];
  for (const [x, z] of cols) {
    const top = surf(x, z);
    for (let y = top + 2; y < top + 12 && y < w.H; y++) {
      const i = y * strideY + z * strideZ + x;
      if (a[i] !== b[i]) {
        if (isFarRetract(x, y, z, a[i], b[i])) continue;
        violations++;
        if (sample.length < 6) sample.push(x + ',' + y + ',' + z + ':' + a[i] + '->' + b[i]);
      }
    }
  }
  assert.strictEqual(violations, 0,
      '落点安全区内高于地表 1 格的格不得有任何新增(家具也不例外): ' + sample.join(' | '));
  /* 三块家向石在册(安全区内唯一的 +1 格新增件) */
  for (const k of stones) {
    const [wx, wz] = k.split(',').map(Number);
    const top = surf(wx, wz);
    assert.strictEqual(w.cell(wx, top + 1, wz), 4, '落点家向石 (' + wx + ',' + wz + ') 尖格在册');
  }
});

/* ============ E-6: 让树 16 处 + 轴线通廊零树 + 新地树身份 ============ */
test('T-FOR-15 E-6: 轴线通廊(x∈[304,468) |z-234.5|<=8) R0~R1 段零树干零树叶; R2~R3 段 band 0 零树干 + 中心 ±2 净空两格无树方块', () => {
  const w = worldFor(480, false);
  const TREE = treeIdSet(w);
  const denseAt = forestDenseFn(w);
  /* 〔D1-impl-2 改断言, design-lead 口径〕D1 §8 ① 缺省 A 密林: R2~R3 段(到小屋心距 > R1.dMax)路两侧
     4~8 格允许树——原「±8 全带零树干」红榜(323,230 / 328,228 / 344,230 / 372,240 … 全在 band 1、x ≥ 323)
     是设计本身。分段钉: R0~R1 段(规则 2 通视)±8 零树干 + band 0(z 231~238)零树叶不变; R2~R3 段 band 0
     (规则 1)零树干 + 中心 ±2(|z−234.5| ≤ 2, 床行两侧各 1 行)地表 +1/+2 净空两格无树方块(走路不被树叶
     挡头; 草丛/花按规则 1 照常, 不算)。分段按 advForestRing 同式取环带, 不按 x 阈值(到心距随 z 微变) */
  const AZ = 234.5; /* 东径轴 z 心(轴表 a1/a2 = 内容 74/75 + o 160) */
  const trunks = []; const blocked = []; const leavesOpen = [];
  let denseCells = 0; let openCells = 0;
  for (let x = 304; x < 468; x++) {
    for (let z = 227; z <= 242; z++) {
      const dz = Math.abs(z - AZ);
      const dense = denseAt(x, z);
      if (dense) denseCells++; else openCells++;
      const top = ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
      let trunk = false; let lowTree = false; let leafBand0 = false;
      for (let y = 20; y < 44; y++) {
        const b = w.cell(x, y, z);
        if (b === 5 || b === 98) trunk = true;
        if (!TREE.has(b)) continue;
        if (dense) {
          if (dz <= 2 && y <= top + 2) lowTree = true;
        } else if (dz <= 3) leafBand0 = true;
      }
      const at = x + ',' + z;
      if (trunk && !(dense && dz > 3)) trunks.push(at + (dense ? '(密林段 band0)' : '(疏林段 ±8)'));
      if (lowTree) blocked.push(at);
      if (leafBand0) leavesOpen.push(at);
    }
  }
  assert.ok(denseCells > 100 && openCells > 0,
      '两段都有牙: 密林段 ' + denseCells + ' 格 / 疏林段 ' + openCells + ' 格');
  assert.strictEqual(trunks.length, 0,
      'E-6: R0~R1 段 ±8 零树干(基线实扫 6 干全让), R2~R3 段 band 0 零树干: ' + trunks.slice(0, 12).join(' '));
  assert.strictEqual(blocked.length, 0,
      'E-6 R2~R3 段中心 ±2 净空两格(地表 +1/+2)无树方块: ' + blocked.slice(0, 12).join(' '));
  assert.strictEqual(leavesOpen.length, 0,
      'E-6 R0~R1 段轴线中央行(z 231~238)零树叶(主径轴线一眼看穿门到塔): ' + leavesOpen.slice(0, 12).join(' '));
});

test('T-FOR-15 E-6: 让树 16 处不复存 + 全为新地树(非核区) + 核区 37 棵橡树逐棵(干 + 叶)逐格不动', (t) => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const o = w.run('ADV_O');
  const TREE = treeIdSet(w); /* 〔D1-impl-2〕树干口径含桦干 98(D1 §4.1 ① 白桦出现) */
  for (const [cx, cz] of YIELDS) {
    const wx = cx + o.x; const wz = cz + o.z;
    let trunk = false;
    for (let y = 20; y < 44; y++) {
      const b = w.cell(wx, y, wz);
      if (b === 5 || b === 98) {
        trunk = true;
        break;
      }
    }
    assert.ok(!trunk, '让树位世界 (' + wx + ',' + wz + ') 不得再有树干');
    assert.strictEqual(w.run('advInCore(' + wx + ',' + wz + ')'), false,
        '(' + wx + ',' + wz + ') 须为新地树域(非核区, K 稿 G.5 只让新地树)');
  }
  /* 稿面两点的身份对表: 不在 480 核区树清单(清单树=37 不动) */
  const inList = w.run('advTreeSpots().some(function(s){return (s.x===307&&s.z===241)||(s.x===312&&s.z===239);})');
  assert.strictEqual(inList, false, '(307,241)/(312,239) 不在 advTreeSpots 核区清单(确为新地树)');
  const nSpots = w.run('advTreeSpots().length');
  assert.strictEqual(nSpots, 37, '核区树清单 37 棵不动(K 稿 G.5), 实 ' + nSpots);
  /* 〔D1-impl-2 改断言〕核区窗树层(原木 5/树叶 7, 窗 x∈[192,288) z∈[184,288) y∈[25,42)):
     〔T-FOR-13 红方裁决修测 2026-12-01〕语义精化 =「旧树格零缺失(让树零误伤的真正语义) + 新增格 ⊆
     t13 申报包络」——全等断言在 T13 落地后失准: 风车箍带原木(trim id 5)与料堆树叶(id 7)是申报件料
     非树木, id 扫描无法区分。D1 后原「旧树格零缺失」再红: 缺失 12 格全在窗缘(x=192 列 / z=184 行,
     y27/28 两层, 旧 7 → 新 0)——那是 D1 密度/树种变更撤掉的核外新区散布橡树的冠边, 不是核心橡树。
     拆成三枚钉(design-lead 口径): ① 37 棵逐棵(干 + 叶)逐格不动——清单新旧全等, 每棵以干锚为心 5×5
     冠包络内旧 5/7 格新世界仍是同值(探针 37/37; 包络内其它差异只能是申报件新增, 如 T13 风车轮毂原木
     (234,27,257), 归 ③); ② 窗树层「树格」口径放宽为任一树方块(5/7/98/99/松叶), 旧树格缺失只许在窗缘
     2 格(核外新区树冠溢进窗内的格, D1 面); ③ 新增格 ⊆ T-FOR-13 申报包络 ∪ 窗缘 2 格 */
  const spotsOld = JSON.stringify(oldW.run('advTreeSpots()'));
  const spots = w.run('advTreeSpots()');
  assert.strictEqual(JSON.stringify(spots), spotsOld, '核区树清单 advTreeSpots 新旧逐棵全等(37 棵核心橡树)');
  const bufA = oldW.cells(); const bufB = w.cells();
  const at = (buf, x, y, z) => buf[(y * w.D + z) * w.W + x];
  /* 〔改造 D3 改断言〕D3 §10.1 #3 前庭两套布局 + §2.3 黑巢迁位: 旧世界(票前 adventure-core 黑巢仍在旧址
     (186,232) + 工作树现态 k-core)在旧址按 K4_LAYOUT_480 建了前庭, 新世界黑巢迁西野南麓 (66,262) 后旧址件
     随迁撤走——茧B 横躺原木 (193,25,237) 落清单橡 (195,239) 的 5×5 冠包络内, 是申报件料不是橡树格
     (与 T13 风车轮毂原木同族, 见上注)。包络判据把「旧址前庭茧件料格」(茧原木 + 茧顶叶; 坐标由旧世界
     K4_LAYOUT_480 × 旧址丘心派生, 不抄字面量) 从「旧 5/7 格」里剔除后, 37 棵自身干叶仍逐格全等。 */
  const oldDen = oldW.run('JSON.parse(JSON.stringify(ADV_NESTS[3]))');
  const oldK4 = oldW.run('JSON.parse(JSON.stringify(K4_LAYOUT_480))');
  const d3OldForecourt = new Set();
  for (const c of oldK4.cocoons) {
    const lx = oldDen.x + c.log[0]; const lz = oldDen.z + c.log[1];
    const wx = oldDen.x + c.wool[0]; const wz = oldDen.z + c.wool[1];
    d3OldForecourt.add(lx + ',' + (ADV_GROUND + oldW.run('advHeightAt(' + lx + ',' + lz + ')') + 1) + ',' + lz);
    d3OldForecourt.add(wx + ',' + (ADV_GROUND + oldW.run('advHeightAt(' + wx + ',' + wz + ')') + 2) + ',' + wz);
  }
  const hurt = [];
  let oakCells = 0;
  let d3PieceCells = 0;
  for (const s of spots) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let y = 25; y < 42; y++) {
          const oa = at(bufA, s.x + dx, y, s.z + dz);
          if (oa !== 5 && oa !== 7) continue;
          if (d3OldForecourt.has((s.x + dx) + ',' + y + ',' + (s.z + dz)) && at(bufB, s.x + dx, y, s.z + dz) !== oa) {
            d3PieceCells++;
            continue;
          }
          oakCells++;
          const nb = at(bufB, s.x + dx, y, s.z + dz);
          if (nb !== oa) {
            hurt.push('树 (' + s.x + ',' + s.z + ') 包络 ' + (s.x + dx) + ',' + y + ',' + (s.z + dz) +
                ':' + oa + '>' + nb);
          }
        }
      }
    }
  }
  assert.strictEqual(hurt.length, 0, '核区 37 棵橡树逐棵(干 + 叶)逐格不动(旧 ' + oakCells + ' 格零缺失, 零改值; 另剔除 D3 旧址前庭茧件料 ' +
      d3PieceCells + ' 格): ' + hurt.slice(0, 8).join(' | '));
  assert.ok(d3PieceCells >= 1 && d3PieceCells <= 4,
      'D3 旧址前庭茧件料格在冠包络内应为小量(实测 1: 茧B 原木 (193,25,237) 落橡 (195,239) 包络), 实 ' + d3PieceCells);
  const treeSet = (buf) => {
    const out = new Set();
    for (let x = 192; x < 288; x++) {
      for (let z = 184; z < 288; z++) {
        for (let y = 25; y < 42; y++) {
          if (TREE.has(at(buf, x, y, z))) out.add(x + ',' + y + ',' + z);
        }
      }
    }
    return out;
  };
  const oldTrees = treeSet(bufA);
  const newTrees = treeSet(bufB);
  /* 窗缘 2 格: 核外新区散布树(干在窗外)的冠(rad 2)溢进窗内的格 */
  const nearEdge = (x, z) => x < 192 + 2 || x > 287 - 2 || z < 184 + 2 || z > 287 - 2;
  /* 〔改造 D3 改断言〕D3 新址影响圈: 迁位巢新址压平圆 r+40(高度场实际影响 r+32, 与 D1 地形件影响域同
     口径)。K-12 松林盘(T5 件 advBuildPineGrove (282,188) r15)北缘离新 K-10 (288,158) 31 格, 松 (287,189)
     随渐变带地表 -2→-1 抬 1 格(坡地件随地表写), 旧冠底叶层 3 格 (285,25,188..190) 随之上移——是申报件料
     随地表, 不是核心橡树缺失; 圈内缺失/新增按 D3 足迹放行, 圈外判据不动。 */
  const d3Nests = w.run('JSON.parse(JSON.stringify(ADV_NESTS.slice(0, 4).map((n, i) => [n.x, n.z, advNestReloc(i)])))');
  const d3Flats = w.run('JSON.parse(JSON.stringify(ADV_FLATS.map((f) => [f.cx, f.cz, f.r])))');
  const d3News = [];
  for (const [nx, nz, rel] of d3Nests) {
    if (!rel[0] && !rel[1]) continue; /* 未迁位行(K-09 暂缓)无新址 */
    const fr = d3Flats.find((f) => f[0] === nx && f[1] === nz);
    assert.ok(fr, 'D3 新址压平圆在册(ADV_FLATS 行心 = ADV_NESTS 现址): r 取表值');
    d3News.push([nx, nz, fr[2] + 40]);
  }
  const inD3New = (x, z) => d3News.some(([nx, nz, r]) => Math.hypot(x - nx, z - nz) < r);
  const lostFar = [...oldTrees].filter((k) => !newTrees.has(k)).map((k) => k.split(',').map(Number))
      .filter(([x, , z]) => !nearEdge(x, z) && !inD3New(x, z));
  assert.strictEqual(lostFar.length, 0,
      '窗树层旧树格缺失只许在窗缘 2 格(核外新区树冠溢, D1 密度/树种面)∪ D3 新址影响圈(K-12 松随地表抬升); ' +
      '窗内 = 核心橡树域零缺失: ' + lostFar.slice(0, 6).map((c) => c.join(',')).join(' '));
  const d3Lost = [...oldTrees].filter((k) => !newTrees.has(k)).map((k) => k.split(',').map(Number))
      .filter(([x, , z]) => !nearEdge(x, z) && inD3New(x, z));
  t.diagnostic('窗树层 D3 新址影响圈内缺失 ' + d3Lost.length + ' 格: ' + d3Lost.map((c) => c.join(',')).join(' '));
  assert.ok(d3Lost.length >= 1 && d3Lost.length <= 12,
      'D3 新址影响圈内缺失应为 K-12 松 (287,189) 冠底叶层小量格数(实测 3), 实 ' + d3Lost.length);
  const rects13 = t13.footprintRects({x: 160, z: 160});
  const stray = [...newTrees].filter((k) => !oldTrees.has(k)).map((k) => k.split(',').map(Number))
      .filter(([x, y, z]) => !t13.inRects(rects13, x, y, z) && !nearEdge(x, z) && !inD3New(x, z));
  assert.strictEqual(stray.length, 0,
      '窗树层新增格 ⊆ T-FOR-13 申报包络(件料非树, 新增有主) ∪ 窗缘 2 格(核外新区树冠溢, D1) ∪ D3 新址影响圈: ' +
      stray.slice(0, 6).map((c) => c.join(',')).join(' '));
});

/* ============ 东径零变化(E-6 前置: town v2 对表) ============ */
test('T-FOR-15 东径零变化: 床行 z∈[234,235] x∈[253,479] 床层逐字节同旧(豁免草丛/花: D1 规则 1 照常)', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const strideY = w.W * w.D;
  /* 床层 = y∈[20,26](地表 ±1 与床面层): 「零几何变化」保护的是路床几何;
     让树冠撤除发生在 y29+(E-6 设计目的即冠不遮通廊), 不属床行变化。
     豁免一格 (281,25,234) = I-6 家向石西臂第二格(稿面点位 (279,232) 与
     尖指家派生的内在张力, 登记规格偏离请设计线追认——红方裁决 2026-12-01)
     〔D1-impl-2 诊断①〕D1 后 3 格差分全为草丛(id 40)落在床行地表 +1(309,24,234 /
     372,25,235 / 385,25,234): 地形高度新旧同值、附近零地形件——不是地形件压路床, 是
     D1 §2.2 规则 1「路床永远无树(草丛 / 花照常)」的密度效应(R2 草丛 0.012 → 0.065)。
     排除草丛会抹掉已验收机位 D1-R2-grass-closeup(轴心脚下 12 丛), 故不改排除, 改断言:
     床层差异只许「旧空气 → 新草丛/花」且恰在地表 +1(十字片非固体可穿行), 其余逐字节同旧。
     〔D3-impl-2 裁定②〕K-09 迁位 (304,206) 的巢丘压平圈渐变带(实际影响 r+32)把东径 x∈[298,300]
     床下地表压低 1 格(离丘心 28~29 格), 床面随之下沉——路随 advHeightAt 走是 D1 §3.5 既定口径
     (L1~L5 压路床 / 油棚支径下沉同款), design-lead 裁定接受: 增一类豁免「随地表竖移」= 两档地表高差
     恰 1 + 各自地表顶块路料同 id(东径 = 圆石间断铺, 棋盘草地格同属路料) + 该格 ⊆ K-09 新址影响圈
     (ADV_FLATS 巢丘行 r + 40);
     读数钉: 竖移列恰 3 (298,235)(299,234)(300,234), 多一列即红(未申报世界面)。 */
  const PLANT = new Set(w.run('[B_GRASS_TUFT, B_FLOWER_Y, B_FLOWER_W]'));
  /* K-09 新址影响圈: 圆心 ADV_NESTS[0], 半径 = ADV_FLATS 巢丘行 r + 40(D1 地形件影响域同口径) */
  const k9 = w.run('[ADV_NESTS[0].x, ADV_NESTS[0].z, ' +
      'ADV_FLATS.find((f) => f.cx === ADV_NESTS[0].x && f.cz === ADV_NESTS[0].z).r + 40]');
  const shifted = [];
  const bad = [];
  let plants = 0;
  for (let x = 253; x <= 479; x++) {
    for (const z of [234, 235]) {
      const top = ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
      const topOld = ADV_GROUND + oldW.run('advHeightAt(' + x + ',' + z + ')');
      /* 随地表竖移豁免(先判整列, 再逐 y 归类): 东径 = 圆石间断铺, 棋盘草地格与圆石格同属路料 */
      const shiftCol = top !== topOld && Math.abs(top - topOld) === 1 &&
          w.cell(x, top, z) === oldW.cell(x, topOld, z) &&
          Math.hypot(x - k9[0], z - k9[1]) < k9[2];
      for (let y = 20; y <= 26; y++) {
        if (x === 281 && y === 25 && z === 234) continue;
        const i = y * strideY + z * w.W + x;
        if (a[i] === b[i]) continue;
        if (a[i] === 0 && y === top + 1 && PLANT.has(b[i])) {
          plants++;
          continue;
        }
        if (shiftCol) {
          if (shifted.indexOf(x + ',' + z) < 0) shifted.push(x + ',' + z);
          continue;
        }
        bad.push(x + ',' + y + ',' + z);
      }
    }
  }
  shifted.sort();
  assert.deepStrictEqual(shifted, ['298,235', '299,234', '300,234'],
      '东径随地表竖移列恰 3(新址压平圈渐变带压低 1 格; 多 = 未申报世界面)');
  assert.strictEqual(bad.length, 0, '东径床层零变化(零几何变化, 草丛/花豁免 ' + plants +
      ' 格 + D3 新址影响圈内随地表竖移 ' + shifted.length + ' 列): ' + bad.slice(0, 8).join(' '));
});

/* ============ 〔D3-impl-2 裁定②〕T15 路料零改写: 路随 advHeightAt 走(D1 §3.5 既定口径) ============
   K-09 迁位 (304,206) 的巢丘压平圈 r8 经 16 格控制格渐变带 × 双线性邻域(实际影响 r+32)把新址南侧
   油棚支径 (300~301, 219~233) 一带地表压低 1 格, 圆石床面随之下沉(y25→24 / y24→23); 家向石 (281,201)
   周边地表抬 1(节点件, 不在本钉)。design-lead 裁定接受, 派令稿「路床 0 改写」放宽为「路料 0 改写」——
   断言 = 480² T15 路床格(paths-core advPathsRoadCells, 建场写者同集)对 K-09 迁位前的 D3 锚(T15_BASE_PRE_K09 =
   82b55c4, 本票改动前的世界; 不用 T15_BASE——D1 地形件与 D3 另三巢迁位的路面变化不属本票; 也不跟随零变化锁
   前滚——锁一推进就成了自己比自己)逐格:
   ① 路料不变(各自地表顶块: 圆石/泥土/草皮棋盘逐格同 id) ② 床面连续(相邻路床格高差 ≤1)
   ③ 高度变化格 ⊆ K-09 新址影响圈(ADV_FLATS 巢丘行 r + 40, D1 地形件影响域同口径);
   读数钉: 高度变化列恰 13, 全在油棚支径(多一列即红 = 未申报世界面)。 */
test('D3-impl-2 裁定②: 480² T15 路料零改写(对迁位前 D3 锚) + 床面连续 + 高度变化格 ⊆ K-09 新址影响圈', (t) => {
  const oldW = worldFor(480, T15_BASE_PRE_K09);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  const keys = w.run('[...advPathsRoadCells()]');
  const at = (buf, x, y, z) => buf[(y * 480 + z) * 480 + x];
  const hNew = w.run('JSON.parse(JSON.stringify([...advPathsRoadCells()].map((k) => {' +
      ' const p = k.split(",").map(Number); return advHeightAt(p[0], p[1]); })))');
  const hOld = oldW.run('JSON.parse(JSON.stringify((' + JSON.stringify(keys) + ').map((k) => {' +
      ' const p = k.split(",").map(Number); return advHeightAt(p[0], p[1]); })))');
  const k9 = w.run('[ADV_NESTS[0].x, ADV_NESTS[0].z, ' +
      'ADV_FLATS.find((f) => f.cx === ADV_NESTS[0].x && f.cz === ADV_NESTS[0].z).r + 40]');
  const pos = new Map(keys.map((k, i) => [k, i]));
  const materialBad = []; const contBad = []; const moved = [];
  for (let i = 0; i < keys.length; i++) {
    const [x, z] = keys[i].split(',').map(Number);
    const mA = at(a, x, ADV_GROUND + hOld[i], z);
    const mB = at(b, x, ADV_GROUND + hNew[i], z);
    if (mA !== mB) materialBad.push(keys[i] + ':' + mA + '>' + mB);
    if (hOld[i] !== hNew[i]) {
      moved.push(keys[i]);
      assert.ok(Math.abs(hOld[i] - hNew[i]) === 1 && Math.hypot(x - k9[0], z - k9[1]) < k9[2],
          '路床格 ' + keys[i] + ' 高度 ' + hOld[i] + '→' + hNew[i] + ' 须恰差 1 且在 K-09 新址影响圈 (r' + k9[2] + ')内');
    }
    /* 相邻路床格(东/南各查一次, 不重复) */
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const j = pos.get((x + dx) + ',' + (z + dz));
      if (j === undefined) continue;
      if (Math.abs(hNew[i] - hNew[j]) > 1) contBad.push(keys[i] + '|' + keys[j] + ':' + hNew[i] + '/' + hNew[j]);
    }
  }
  assert.strictEqual(materialBad.length, 0, 'T15 路床格路料逐格不变(各自地表顶块同 id): ' + materialBad.slice(0, 8).join(' '));
  assert.strictEqual(contBad.length, 0, 'T15 床面连续(相邻路床格高差 ≤1): ' + contBad.slice(0, 8).join(' '));
  const oil = moved.filter((k) => {
    const [x, z] = k.split(',').map(Number);
    return x >= 300 && x <= 301 && z >= 219 && z <= 233;
  });
  t.diagnostic('T15 路床格 ' + keys.length + ' · 高度变化 ' + moved.length + ' 列(油棚支径 ' + oil.length + '): ' +
      moved.join(' '));
  assert.strictEqual(moved.length, 13, 'T15 路床格高度变化恰 13 列(油棚支径下沉): ' + moved.join(' '));
  assert.strictEqual(oil.length, 13, '高度变化列全在油棚支径 (300~301, 219~233)');
});

/* ============ 通廊新增件扫描(R-G11/§3.8.3, 新增件口径) ============ */
/* 环带分段(宿主域算, 与 advForestRing 同式: 到小屋心欧氏距 ≤ R1.dMax 为 R0~R1 疏林段, 其余
   R2~R3 密林段——D1 §2.2 规则 2 / §8 ① 缺省 A 密林) */
function forestDenseFn(w) {
  const hutC = w.run('[ADV_HUT_C.x, ADV_HUT_C.z]');
  const r1Max = w.run('ADV_FOREST.rings.filter(function(r) { return r.id === "R1"; })[0].dMax');
  return (x, z) => Math.hypot(x - hutC[0], z - hutC[1]) > r1Max;
}
/* 树方块 id 集(干 5/98 + 叶 7/99 + 松叶): B_PINE_LEAVES 接线前缺席即不入集(typeof 探针) */
function treeIdSet(w) {
  return new Set([5, 7, 98, 99].concat(w.run('(typeof B_PINE_LEAVES === "number") ? [B_PINE_LEAVES] : []')));
}

test('T-FOR-15 通廊: 四径/外环 band0 地表 +1/+2 零新增树方块; R0~R1 段 band0 只许家具/清空 + band1 零新树干(林缘豁免)', () => {
  const oldW = worldFor(480, true);
  const w = worldFor(480, false);
  const a = oldW.cells();
  const b = w.cells();
  /* 〔T-FOR-13 红方裁决修测 2026-12-01〕白名单扩: 48 火把(N-K01 已点灯柱顶格——
     T15 灭灯柱时代柱顶空, K 稿 B.2 家环灯位表 16+2 根已点, 规格权威)与
     65 门上叶(K 稿 G.1 西径终点=畜栏西门, K-01 门件)。t13 申报包络格另行
     豁免(下方循环内), 覆盖风车叶盘 band1 格等地标建筑 */
  const FURN = new Set([4, 14, 82, 8, 9, 17, 19, 36, 37, 54, 60, 79, 48, 65]); /* 圆石/苔石/冷篝火/主题顶+火把+门叶 */
  const PLANT = new Set(w.run('[B_GRASS_TUFT, B_FLOWER_Y, B_FLOWER_W]')); /* 草丛/花: D1 规则 1 照常 */
  const surf = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  const denseAt = forestDenseFn(w);
  /* 〔D1-impl-2 诊断②〕D1 后 band 0 原判据红榜(北径 215,26,78=7 等)归因: 215 离北径轴 3 格 =
     band 0 边行, 叶来自 band 1(d=4)新树冠(rad 2)的 up 3/4 两层——「band 1 树冠探进 band 0」, 按
     design-lead 口径改断言「中心 ±2 净空两格必须空」。实扫另抓到 (401,25,237)/(402,25,237) up=2
     头高两格(干 (401,239) 在坡下, 排除函数只看干不看冠)——修排除(advForestCrownClear: 冠足印内
     band 0 格净空两格), 本测按整 band 0 钉 +1/+2 零新增树方块(比中心 ±2 严一列, 与修法同宽)。
     草丛/花按规则 1 照常: +1 允许; +2(头高)只许家具或空气; R2~R3 段 up ≥ 3 允许冠叶(林间道);
     R0~R1 段维持原口径(规则 2 通视: band 0 高于地表 1 格起只许家具/清空); R0~R1 段 band 1 改钉
     「带内零新树干(design-lead E-6 口径 ±8 零树干)+ 高于 4 格零新增, 林缘格豁免」——林缘格 = 5×5
     邻域含通廊外格的最外两行/段端末两行, 带外(d ≥ 9 或段端外)新树的冠(rad 2)探入(R1 密度 0.0044 →
     0.010 后贴着走廊外沿), 规则 2 禁的是带内立树; R2~R3 段 band 1 允许树(密林优先), 不钉 */
  /* 四径 band0/band1 矩形(世界 480; 逐段轴) */
  const bands = [
    {name: '北径', kind: 'x', axis: [218, 219], z1: 26, z2: 236},
    {name: '南径r1', kind: 'x', axis: [220, 221], z1: 249, z2: 282},
    {name: '南径r2', kind: 'x', axis: [221, 222], z1: 282, z2: 300},
    {name: '南径r3', kind: 'x', axis: [216, 217], z1: 310, z2: 320},
    {name: '西径r1', kind: 'z', axis: [232, 233], x1: 160, x2: 172},
    {name: '西径r2', kind: 'x', axis: [172, 173], z1: 233, z2: 253},
    {name: '西径r3', kind: 'z', axis: [254, 255], x1: 172, x2: 197},
    {name: '西径r4', kind: 'x', axis: [197, 198], z1: 242, z2: 253},
    {name: '西径r5', kind: 'z', axis: [242, 243], x1: 197, x2: 199},
    {name: '东径', kind: 'z', axis: [234, 235], x1: 253, x2: 470},
    {name: '外环K', kind: 'line', x1: 306, z1: 152, x2: 320, z2: 184, ring: true},
  ];
  const bad0 = []; const bad1 = [];
  let denseCells = 0; let openCells = 0;
  /* 通廊分类走轴表判据本体 advPathCorridorAt(paths-core 单一权威): 原矩形模型把段端外 ±8 的格
     也算进通廊(轴表对超出 lo..hi 的格不算通廊), D1 密度上来后段端外的树被误判——轴表口径不一致, 修 */
  const bandAt = (x, z) => w.run('(function(){ const c = advPathCorridorAt(' + x + ',' + z + ');' +
      ' if (!c) return 99; if (c.kind === "landing") return 98; return c.band; })()');
  /* 林缘格: 5×5 邻域内存在通廊外格(advPathCorridorAt 为 null)——带外/段端外新树的冠(rad 2)
     可达的最外两行, 冠叶探入是森林边缘的固有形态, R0~R1 band1 的「高于 4 格」判据在此豁免 */
  const nearOutside = (x, z) => {
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        if (bandAt(x + dx, z + dz) === 99) return true;
      }
    }
    return false;
  };
  for (const bnd of bands) {
    const xLo = Math.min(bnd.x1 !== undefined ? bnd.x1 : bnd.axis[0], bnd.x2 !== undefined ? bnd.x2 : bnd.axis[1]);
    const xHi = Math.max(bnd.x1 !== undefined ? bnd.x1 : bnd.axis[0], bnd.x2 !== undefined ? bnd.x2 : bnd.axis[1]);
    const zLo = Math.min(bnd.z1 !== undefined ? bnd.z1 : bnd.axis[0], bnd.z2 !== undefined ? bnd.z2 : bnd.axis[1]);
    const zHi = Math.max(bnd.z1 !== undefined ? bnd.z1 : bnd.axis[0], bnd.z2 !== undefined ? bnd.z2 : bnd.axis[1]);
    for (let x = xLo - 8; x <= xHi + 8; x++) {
      for (let z = zLo - 8; z <= zHi + 8; z++) {
        if (x < 0 || z < 0 || x >= w.W || z >= w.D) continue;
        const band = bandAt(x, z);
        if (band > 1) continue;
        const dense = denseAt(x, z);
        if (band === 1 && dense) continue; /* 密林段 band 1: 允许树, 不钉 */
        if (dense) denseCells++; else openCells++;
        const top = surf(x, z);
        /* R0~R1 band1: 带内零新树干(全高) + d≤6 行自 +5 起到 +12 只许家具/清空(d 7/8 行是带外树冠
           探入的林缘行, 不钉); R0~R1 band0 自 +1 起到 +12; R2~R3 只扫 band0 的 +1/+2 两格 */
        const yLo = band === 1 ? top + 1 : top + 1;
        const yEnd = (band === 0 && dense) ? top + 3 : top + 12;
        for (let y = yLo; y < yEnd && y < w.H; y++) {
          const i = y * w.W * w.D + z * w.W + x;
          const FURN13 = t13.inRects(
              t13.footprintRects({x: 160, z: 160}), x, y, z);
          if (FURN13) continue; /* 〔T-FOR-13 红方裁决修测〕申报包络内格豁免: 已点
              灯柱火把/风车叶盘/门上叶等本票申报件(K 稿规格权威落位), 新增有主 */
          /* 〔T-FOR-14 修测批二〕望塔护沿/起飞坪豁免(#31 R-G12 塔顶结构面:
              塔体既有件本在东径 band1 窗内, 护沿/起飞坪是其塔顶延续, 非路径
              家具; T14 申报足迹内规格件, 差分口径见建场① T14 支) */
          if (t14.inRects(t14.footprintRects({x: 160, z: 160}), x, y, z)) continue;
          if (a[i] === b[i]) continue;
          const nb = b[i];
          const up = y - top;
          const isFurn = nb === 0 || FURN.has(nb);
          if (band === 0) {
            const ok = isFurn || (up === 1 && PLANT.has(nb));
            if (!ok) {
              bad0.push(bnd.name + ' ' + x + ',' + y + ',' + z + '=' + nb + '(up' + up +
                  (dense ? ',密林段' : ',疏林段') + ')');
            }
          } else if (nb === 5 || nb === 98) {
            bad1.push(bnd.name + ' 新树干 ' + x + ',' + y + ',' + z + '=' + nb);
          } else if (!isFurn && up >= 5 && !nearOutside(x, z)) {
            bad1.push(bnd.name + ' ' + x + ',' + y + ',' + z + '=' + nb + '(up' + up + ')');
          }
        }
      }
    }
  }
  assert.ok(denseCells > 0 && openCells > 0,
      '两段都有牙(密林段 ' + denseCells + ' 格 / 疏林段 ' + openCells + ' 格)');
  assert.strictEqual(bad0.length, 0,
      '四径/外环 band0 通廊: 地表 +1/+2 零新增树方块(草丛/花照常), R0~R1 段高于地表 1 格起只许家具或让树清空: ' +
      bad0.slice(0, 8).join(' | '));
  assert.strictEqual(bad1.length, 0,
      'R0~R1 段 band1(4~8 格): 带内零新树干, 内三行(4~6)高于 4 格只许让树清空(规则 2 通视): ' + bad1.slice(0, 8).join(' | '));
});

/* ============ 建场④ 真清扫器 ============ */
test('T-FOR-15 建场④: 160²/480 建场过 CascadeCore.cascadeSweep 零移除(主稿 §10.7 #30)', () => {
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
    assert.strictEqual(removed.length, 0, size + '² 建场后清扫器零移除(无浮件/无断支撑), 实移 ' +
        (Array.isArray(removed) ? removed.length : removed));
  }
});

/* ============ 让树接线: advTreeSpots 消费与裸装具退化(维度门红线) ============ */
test('T-FOR-15 让树接线: advTreeSpots 消费删除清单(typeof 守卫两态) + 裸装载不炸', () => {
  const vm = require('node:vm');
  const mkBare = (withPaths) => {
    const ctx = vm.createContext({
      WORLD_W: 160, WORLD_D: 160, WORLD_H: 48, performance,
      console: {log() {}, warn() {}, error() {}},
      /* 单点 rand 桩: 仅让树样本位 (53,20) 过 0.995 掷点——候选唯一, 断言面免受
         ADV_TREES 截断影响(top-level const 不可覆写) */
      SceneKit: {rand: (x, z) => (x === 53 && z === 20) ? 0.9996 : 0.1},
    });
    /* config.js 先行: adventure-core 顶层常量消费 B_* 方块 id 与 WORLD_W(无
       location = 产线路径降级, 与 sized-world prod 形同) */
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8'),
        ctx, {filename: 'js/config.js'});
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/adventure-core.js'), 'utf8'),
        ctx, {filename: 'js/adventure-core.js'});
    if (withPaths) {
      vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/adventure-paths-core.js'), 'utf8'),
          ctx, {filename: 'js/adventure-paths-core.js'});
    }
    /* 强开候选域: 覆写函数声明全局(裸装具语境, 非产线路径) */
    vm.runInContext('advTreeBlocked = function() { return false; };' +
        'advInCore = function() { return true; };', ctx);
    return ctx;
  };
  /* 清单存世界坐标: 样本位断言走 内容+ADV_O 派生(裸 vm 吃 config 产线档 o=160) */
  const hasSpot = (ctx0) => vm.runInContext(
      'advTreeSpots().some(function(s){return s.x===53+ADV_O.x&&s.z===20+ADV_O.z;})', ctx0);
  /* 态一: 裸 adventure-core(无 paths-core)——typeof 守卫退化, 不 ReferenceError */
  assert.strictEqual(hasSpot(mkBare(false)), true,
      '裸装载(无清单在册)让树位照旧在候选(退化语义, typeof 守卫生效)');
  /* 态二: adventure-core + paths-core——删除清单生效, 让树位被滤除 */
  assert.strictEqual(hasSpot(mkBare(true)), false,
      'paths-core 在册时让树位从 advTreeSpots 滤除(删除清单生效)');
});

/* ============ 160² 路床在册样本(快照重定基线的实体读数面) ============ */
test('T-FOR-15 160² 路床在册: 西径/北径/内环样本格(K 区落位, 非落点安全区)', () => {
  const w = worldFor(160, false);
  const s = (x, z) => ADV_GROUND + w.run('advHeightAt(' + x + ',' + z + ')');
  for (const [x, z] of [[5, 72], [8, 73], [58, 50], [59, 60], [116, 80], [117, 90]]) {
    if ((x + z) % 2 !== 0) continue;
    assert.strictEqual(w.cell(x, s(x, z), z), 4,
        '160² 路床样本 (' + x + ',' + z + ') 偶格圆石@地表, 实 ' + w.cell(x, s(x, z), z));
  }
});
