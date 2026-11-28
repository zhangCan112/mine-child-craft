'use strict';
/* T-W10 人物细节增强 D5-b: 贴图密度 ×2 重排(SK-2 半像素细节层 + A3b 帽面白纹
   + A4 翼同密度重排) — node --test test/player-density.test.js
   规格权威: docs/design/world-tuning-player-detail-visual-spec.md §3.2(密度 ×2
   不变量)/§4.1(帽面白纹公式)/§4.2(半像素层画法)/§6 PD-S4·PD-S5/§9.3 A2·A3b·A4;
   数据权威 = 素材岗交付包 .scratch/world-tuning/asset-artist/d5-skin/
   (maps-2x.txt + maps-glider-2x.txt; CHECKS.md 自验五关=与 fin-*.png 出样图同源,
   数据级比对即出样对照; 批(二-k) 入库, gen-maps.js 可重出)。
   断言面(vm 可观察): 画布 256²(WA-11 方形档) · regions 全集 72 rect=数据包段头
   逐位(经消费映射 pack→root2 / 解剖学腿名交叉 / 翼段去括号注) · 全区两两不重叠
   (F18②③) · 54+18 面逐纹素机械比对(数据包↔实现, 层段按 §4.2 画法组合, 噪容差
   归类) · 帽面白纹公式独立复算(§4.1 tri 波浪, 与数据行互为独立真值) · A5 微光
   附着点恰 2 枚(avatar.js 反光扫描的前提) · 密度乘子不外溢他档(全 look 画布
   清点, PD-S4 世界方块颗粒不变面)。
   实现路: 规格 §3.2 路 A(kit 密度乘子, 乘子只作用于 faceRects/画布, 几何/
   枢轴/档案数据不动——player-detail.test.js 几何段的 1× uv 钉即路 A 之锚)。
   装具: test/helpers/d5-skin-maps.js(数据包解析+机械比对)。
   边界: avatar-polish.test.js(D5-c 快照隔离)全绿不动; player-detail.test.js
   几何/材质/头盔段不动。 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const MobLookKit = require('../js/mob-look-kit.js');
const MAPS = require('./helpers/d5-skin-maps.js');

(function declarePlayer() {
  global.MobLookKit = MobLookKit;
  require(path.join(__dirname, '..', 'js', 'mob-look', 'player.js'));
  require(path.join(__dirname, '..', 'js', 'mob-look', 'zombie.js')); /* 乘子不外溢钉的第二档案 */
})();

const MAPS2X = MAPS.load2x();
const MAPS1X = MAPS.load1x();
const GLIDER2X = MAPS.loadGlider2x();
const TRI = [0, 1, 2, 3, 2, 1]; /* §4.1 tri(x mod 6) */

/* ============ A. 画布与区域布局(路 A 密度乘子的可观察面) ============ */

test('T-W10 画布: player 贴图升 256² 方形档(SK-2 交付密度; WA-11)', () => {
  const tex = MobLookKit.textureBuffer('player');
  assert.strictEqual(tex.w, 256, '画布宽 256(SK-2 = 每模型像素 2×2 纹素)');
  assert.strictEqual(tex.h, 256, '画布高 256(方形档, WA-11 设计线默认)');
});

test('T-W10 regions: 72 面区=数据包段头矩形逐位(人形 ×2/立体件 §4.1/翼 A4)', () => {
  const R = MobLookKit.regions('player');
  assert.strictEqual(MAPS2X.size, MAPS.SEG_COUNT_2X, '2× 段计数(无段被静默跳过)');
  assert.strictEqual(GLIDER2X.size, MAPS.SEG_COUNT_GLIDER, '翼段计数');
  const seen = new Set();
  for (const seg of MAPS2X.values()) {
    const rname = MAPS.regionOf(seg.name);
    assert.ok(R[rname] && R[rname][seg.face],
        '段 ' + seg.name + ' 应映到 kit 区 ' + rname + '.' + seg.face);
    assert.deepStrictEqual(R[rname][seg.face], seg.rect,
        '区 ' + rname + '.' + seg.face + ' 矩形应=数据包段头(消费映射正确)');
    seen.add(rname + '.' + seg.face);
  }
  for (const seg of GLIDER2X.values()) {
    const rname = MAPS.regionOf(seg.name);
    assert.deepStrictEqual(R[rname][seg.face], seg.rect,
        '翼区 ' + rname + '.' + seg.face + ' 矩形应=A4 段头(等比 ×2 重排落位)');
    seen.add(rname + '.' + seg.face);
  }
  /* 双翼共区: wingR 六面区=wingL 同区(dragon 先例, 贴图单份) */
  assert.deepStrictEqual(R.wingR, R.wingL, 'wingR 与 wingL 共区(×2 重排后仍共区)');
  /* 立体件锚(spec §4.1 原文数值, 数据包段头之外的独立真值) */
  assert.deepStrictEqual(R.hat.top, [148, 0, 20, 20], '帽冠顶区(§4.1 uv[128,0] 六面区)');
  assert.deepStrictEqual(R.hat2.front, [152, 56, 24, 2], '帽檐环侧区(§4.1 uv[128,32], 2 纹素高)');
  assert.deepStrictEqual(R.root2.front, [6, 134, 12, 16], '背包前区(§4.1 uv[0,128] 盒 12×16×6)');
});

test('T-W10 regions: 全部面区两两不重叠且不出画布(F18②③@256²; 双翼共区豁免)', () => {
  const R = MobLookKit.regions('player');
  assert.deepStrictEqual(R.wingR, R.wingL,
      '双翼共区恒等(wingR 六面区=wingL 同区, 贴图单份; 重叠检查豁免侧)');
  const rects = [];
  for (const [bone, faces] of Object.entries(R)) {
    if (/^wingR/.test(bone)) continue; /* 共区: 与 wingL 系逐位同矩形, 非重叠事故 */
    for (const [face, r] of Object.entries(faces)) {
      rects.push({key: bone + '.' + face, r});
      assert.ok(r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= 256 && r[1] + r[3] <= 256,
          bone + '.' + face + ' 出 256² 画布: ' + JSON.stringify(r));
    }
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r; const b = rects[j].r;
      const overlap = a[0] < b[0] + b[2] && b[0] < a[0] + a[2] &&
          a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
      assert.ok(!overlap, '面区重叠: ' + rects[i].key + ' × ' + rects[j].key);
    }
  }
  assert.ok(rects.length >= 72, '玩家档 12 区组 ×6 面应齐(wingR 共区豁免, 实得 ' +
      rects.length + ')');
});

/* ============ B. 逐纹素机械比对(数据包 ↔ 实现, 三源同源 @2×) ============ */

test('T-W10 机械比对: 2× 全部 54 面 — 层段组合/噪底因子/檐侧两行界内(§4.2/附录 B)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  for (const seg of MAPS2X.values()) {
    MAPS.expectSegment(tex, R, seg, MAPS1X);
  }
});

test('T-W10 机械比对: 翼 18 面 — A4 同密度重排逐纹素(五色族, PD-S5)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  for (const seg of GLIDER2X.values()) {
    MAPS.expectSegment(tex, R, seg, MAPS1X, {tol: 32, pal: MAPS.WING_PAL});
  }
});

test('T-W10 帽面白纹: §4.1 公式独立复算 — 波浪 y−tri(x mod 6)≡0 (mod 6)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  const tri = (x) => TRI[x % 6];
  /* 白纹面全集: 帽冠四侧+顶, 帽檐环四侧(界内 2 行)+顶; 逐枚 p 分类后验公式,
     期望数=公式直出数(公式与数据行互为独立真值, 防两边同错) */
  const faces = [
    ['hat.front', 6], ['hat.back', 6], ['hat.left', 6], ['hat.right', 6],
    ['hat.top', 20],
    ['hat2.front', 2], ['hat2.back', 2], ['hat2.left', 2], ['hat2.right', 2],
    ['hat2.top', 24],
  ];
  for (const [name, h] of faces) {
    const [bone, face] = name.split('.');
    const r = R[bone][face];
    const at = (x, y) => {
      const o = ((r[1] + y) * tex.w + r[0] + x) * 4;
      return [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]];
    };
    let pCount = 0;
    let formulaCount = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < r[2]; x++) {
        const onFormula = (y - tri(x)) % 6 === 0;
        if (onFormula) formulaCount++;
        const isP = Math.hypot(at(x, y)[0] - MAPS.PAL.p[0],
            at(x, y)[1] - MAPS.PAL.p[1], at(x, y)[2] - MAPS.PAL.p[2]) <= 25;
        if (isP) {
          pCount++;
          assert.ok(onFormula,
              name + ' (' + x + ',' + y + ') 白纹偏离公式 y−tri(x mod 6)≡0 (mod 6)');
        }
      }
    }
    assert.strictEqual(pCount, formulaCount,
        name + ' 白纹枚数 ' + pCount + ' 应=公式直出 ' + formulaCount +
        '(连续细线纹无断点, PD-S4/R2-10)');
  }
  /* 帽墙 4 纹素行里恰一条完整波浪: 峰在第 0 行 x≡0 (mod 6), 谷在第 3 行 x≡3 */
  const r = R.hat.front;
  const rowP = (y) => {
    const out = [];
    for (let x = 0; x < r[2]; x++) {
      const o = ((r[1] + y) * tex.w + r[0] + x) * 4;
      if (Math.hypot(tex.buf[o] - MAPS.PAL.p[0], tex.buf[o + 1] - MAPS.PAL.p[1],
          tex.buf[o + 2] - MAPS.PAL.p[2]) <= 25) out.push(x);
    }
    return out;
  };
  assert.deepStrictEqual(rowP(0).filter((x) => x % 6 === 0), rowP(0),
      '帽墙峰行(0)白纹全落 x≡0 (mod 6)');
  assert.deepStrictEqual(rowP(3).filter((x) => x % 6 === 3), rowP(3),
      '帽墙谷行(3)白纹全落 x≡3 (mod 6)');
  assert.ok(rowP(0).length >= 4 && rowP(3).length >= 3,
      '帽墙 4 行波浪完整(峰 ' + rowP(0).length + ' 谷 ' + rowP(3).length + ')');
  /* 帽冠侧面下 1/3 = 帽影带(4 行白纹波浪 + 2 行 u 帽影, §4.1) */
  for (const f of ['front', 'back', 'left', 'right']) {
    const s = R.hat[f];
    const o0 = ((s[1] + 4) * tex.w + s[0]) * 4;
    const px = [tex.buf[o0], tex.buf[o0 + 1], tex.buf[o0 + 2]];
    assert.ok(Math.hypot(px[0] - MAPS.PAL.u[0], px[1] - MAPS.PAL.u[1],
        px[2] - MAPS.PAL.u[2]) <= 25, '帽冠侧面行 4 应入帽影带(下 1/3, ' + f + ')');
  }
});

test('T-W10 A5 附着点: 头正面微光纹素恰 2 枚 — 镜片同侧靠观察者右上(层行 4)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  const r = R.head.front;
  const G = MAPS.PAL.G;
  const hits = [];
  for (let y = 0; y < r[3]; y++) {
    for (let x = 0; x < r[2]; x++) {
      const o = ((r[1] + y) * tex.w + r[0] + x) * 4;
      const px = [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]];
      if (Math.hypot(px[0] - G[0], px[1] - G[1], px[2] - G[2]) <= 25) hits.push([x, y]);
    }
  }
  /* 两片镜片各 1 枚微光(G 一色两用: 象耳在同区外——头正面 rect 界内恰 2 枚
     = avatar.js 反光扫描(界=头正面)每片恰提白一枚的前提)。
     列位=层 art 口径 [3,10](两镜片各自 lens-local col 1, 同侧对称; A5 说明段
     prose 的 x=11 与两层 art 自身矛盾, 系笔误——art 为准, 勘误上行素材岗) */
  assert.deepStrictEqual(hits.sort((a, b) => a[0] - b[0]),
      [[3, 8], [10, 8]],
      '微光应=层行 4 的 x=3/x=10 两枚(rect 内坐标; 两片同侧靠观察者右上)');
});

/* ============ C. 不变量与边界(§3.2 密度 ×2 的不变量面) ============ */

test('T-W10 乘子不外溢: 全 look 画布清点 — 唯 player 256², 他档 32/64/128 不变(PD-S4)', () => {
  for (const type of MobLookKit.keys()) {
    const tex = MobLookKit.textureBuffer(type);
    if (type === 'player') continue;
    assert.ok(tex.w === tex.h && [32, 64, 128].includes(tex.w),
        'look ' + type + ' 画布应维持存量档, 实得 ' + tex.w + '²(乘子只落 player)');
  }
  const z = MobLookKit.regions('zombie');
  assert.deepStrictEqual(z.head.front, [8, 8, 8, 8],
      '人形基座他档区域不动(zombie head.front 仍 1× 官方布局)');
});
