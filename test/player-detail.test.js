'use strict';
/* T-W9 人物细节增强 D5-a（SK-1 新造型贴图 1× + MD-1 立体件 + 帽件骨/头盔隐藏 + WA-3 袖长）
   — node --test 运行: node --test test/player-detail.test.js
   规格权威: docs/design/world-tuning-player-detail-visual-spec.md（D5 定稿 v1.0）§4.0/§4.1/
   §4.2/§5/§6(PD-N1·PD-M·PD-S1–S3·PD-S6); 字符画数据权威 = 素材岗交付包
   .scratch/world-tuning/asset-artist/d5-skin/（maps-1x.txt 逐面 + palette.md 36 字母,
   design-lead 批(二-k) 裁入, 与 d5-proto/out/maps.txt FINAL 段逐字节同源）。
   断言面(vm 可观察): 贴图元素布局(逐面字母图, 噪点容差最近调色板归类) · 立体件三盒
   几何与骨挂(rig/regions 纯数据) · 材质单份(闪红同变) · 戴头盔整件隐藏(armor-overlay
   单一入口 → Avatar.setArmor 与纸娃娃两处一致) · 帽件随头俯仰(Avatar.update 出口) ·
   第一人称袖长 8/12(HandView.bareArm 观察缝) · PD-N1 肖像合规(代码/测试/CSS 无照片痕迹)。
   被测模块: js/mob-look/player.js · js/armor-overlay.js · js/avatar.js · js/hand-view.js。
   装具纪律: conventions §7.1(桩挂宿主 global 共享实例) + §7.2(假元素 mkEl 单一来源)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const MobLookKit = require('../js/mob-look-kit.js');

/* 玩家档声明进真 kit(主域 require 装载: 档案声明数据(bones cubes 数组)须落宿主域,
   供 deepStrictEqual 直比——vm 域装载产物原型异域必假红, conventions §7.1 铁律 1;
   立票时此块走 vm 装载, 验收裁决改主域(绿方打回①, 红方裁定修测试)) */
(function declarePlayer() {
  global.MobLookKit = MobLookKit;
  require(path.join(ROOT, 'js', 'mob-look', 'player.js'));
})();

/* ---- 调色板(素材包 palette.md §1/§3, 表 PD-PAL 同值; 现状六原值未改) ---- */
const PAL = {
  S: [240, 194, 151], s: [214, 168, 128], L: [250, 220, 188],
  H: [40, 34, 32], h: [26, 22, 22], i: [74, 64, 60],
  U: [98, 130, 216], u: [70, 100, 184], p: [236, 238, 246],
  F: [86, 198, 236], D: [40, 34, 36], G: [104, 100, 108],
  T: [79, 143, 221], t: [58, 108, 176], y: [116, 170, 238],
  O: [236, 232, 224], Q: [78, 76, 74],
  P: [46, 74, 143], d: [32, 54, 106], q: [72, 104, 180],
  E: [47, 50, 56], e: [30, 32, 36], m: [112, 116, 126],
  K: [245, 160, 140], M: [176, 86, 80],
  R: [138, 50, 50], B: [217, 79, 79], b: [176, 57, 57], c: [240, 126, 120],
  W: [246, 244, 240],
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* 逐面字母图断言: tex 像素(噪点 3~5%)按 rect 内最近调色板色归类为期望字母。
   '.' = 不落笔(噪底, 噪底色由 base 给出); 压暗底面用 mulTol 放宽。 */
function expectFace(label, tex, rect, art, opts) {
  const o = opts || {};
  const mulTol = o.mulTol || 25;
  const base = o.base || 'T';
  assert.strictEqual(art.length, rect[3], label + ' 字母图行数=矩形高');
  for (let y = 0; y < rect[3]; y++) {
    const row = art[y];
    assert.strictEqual(row.length, rect[2], label + ' 行' + y + ' 字母图列数=矩形宽');
    for (let x = 0; x < rect[2]; x++) {
      const want = row[x];
      const off = ((rect[1] + y) * tex.w + rect[0] + x) * 4;
      const px = [tex.buf[off], tex.buf[off + 1], tex.buf[off + 2]];
      assert.strictEqual(tex.buf[off + 3], 255, label + ' (' + x + ',' + y + ') 未涂(黑洞)');
      const key = want === '.' ? base : want;
      assert.ok(PAL[key], label + ' 未知字母 ' + want);
      assert.ok(dist(px, PAL[key]) <= mulTol,
          label + ' (' + x + ',' + y + ') 期望 ' + want + '(' + key + ' ' +
        PAL[key] + ') 实得 ' + JSON.stringify(px));
    }
  }
}

/* ============ A. 立体件三盒: 几何 + 骨挂 + UV 落位(spec §4.1 表 MD-1, 1× 口径) ============ */

test('T-W9 立体件: 帽件独立骨 hat 两盒(帽冠+帽檐环) — 官方像素几何与 uv 落位照 §4.1', () => {
  const S = MobLookKit.rig('player').slots;
  assert.ok(S.hat, '玩家档应有独立帽骨 hat(戴头盔整件隐藏的前提, §4.1/§5)');
  assert.deepStrictEqual(S.hat.joint, [0, 24 / 16, 0], '帽骨枢轴=头骨枢轴 [0,24,0]px(随头俯仰同点)');
  assert.strictEqual(S.hat.cubes.length, 2, '帽骨恰两盒: 帽冠+帽檐环(同骨整件显隐, §4.1)');
  const crown = S.hat.cubes[0];
  assert.deepStrictEqual(crown.origin, [-5, 29.5, -5], '帽冠 origin 1× = [−5,29.5,−5]');
  assert.deepStrictEqual(crown.size, [10, 3, 10], '帽冠 size 1× = [10,3,10]');
  assert.deepStrictEqual(crown.uv, [64, 0], '帽冠 uv 起点 1× = [64,0](2× [128,0] 之半)');
  const brim = S.hat.cubes[1];
  assert.deepStrictEqual(brim.origin, [-6, 29, -6], '帽檐环 origin 1× = [−6,29,−6]');
  assert.deepStrictEqual(brim.size, [12, 1, 12], '帽檐环 size 1× = [12,1,12](y29..30 实心薄板)');
  assert.deepStrictEqual(brim.uv, [64, 16], '帽檐环 uv 起点 1× = [64,16](2× [128,32] 之半)');
});

test('T-W9 立体件: 背包盒并进躯干骨 — 后背外凸 3 模型像素, uv [0,64]', () => {
  const S = MobLookKit.rig('player').slots;
  assert.strictEqual(S.root.cubes.length, 2, '躯干骨两盒: 本体+背包(合体 Mesh 不加绘制调用)');
  const pack = S.root.cubes[1];
  assert.deepStrictEqual(pack.origin, [-3, 13, 2], '背包 origin 1× = [−3,13,2]');
  assert.deepStrictEqual(pack.size, [6, 8, 3], '背包 size 1× = [6,8,3]');
  assert.deepStrictEqual(pack.uv, [0, 64], '背包 uv 起点 1× = [0,64](2× [0,128] 之半)');
  assert.deepStrictEqual(S.root.cubes[0].size, [8, 12, 4], '躯干本体盒不动(官方 8×12×4)');
  assert.strictEqual(S.root.cubes[0].uv.join(','), '16,16', '躯干本体 uv 区不动(官方布局)');
});

test('T-W9 立体件: 几何判据 — 帽冠盖顶四面宽 1px·顶高 1.904 格<门洞·帽檐环出头盒 2px·背包与翼零相交', () => {
  const S = MobLookKit.rig('player').slots;
  const head = S.head.cubes[0];
  const crown = S.hat.cubes[0];
  const brim = S.hat.cubes[1];
  /* 帽冠比头盒四面各宽 1 模型像素、顶高出 0.5(§4.1; 10 宽对 8 宽=每边 1px) */
  assert.ok(Math.abs((crown.size[0] - head.size[0]) / 2 - 1) < 1e-9,
      '帽冠 x 向比头盒每边宽 1px');
  assert.ok(Math.abs(crown.origin[2] - head.origin[2] + 1) < 1e-9 &&
      Math.abs(crown.size[2] - head.size[2] - 2) < 1e-9,
  '帽冠 z 向同样四面各宽 1px');
  const crownTop = crown.origin[1] + crown.size[1];
  assert.ok(Math.abs(crownTop - 32.5) < 1e-9, '帽冠顶 = 32.5 模型像素(比头盒顶 32 高 0.5)');
  /* 顶高换算(PD-M6): 32.5px × PX × 模型缩放 0.9375(feat 分支口径) < 2 格门洞 */
  const topBlocks = crownTop * MobLookKit.PX * 0.9375;
  assert.ok(topBlocks < 2, '帽冠顶 ' + topBlocks.toFixed(4) + ' 格 < 2 格门洞(PD-M6)');
  assert.ok(topBlocks > 1.875, '帽冠顶高于现状 1.875 格(立体件有增量)');
  /* 帽檐环四面各伸出头盒 2 模型像素(观感判据) */
  assert.ok(Math.abs(brim.origin[0] - (-6)) < 1e-9 && Math.abs(brim.size[0] - 12) < 1e-9,
      '帽檐环 x 跨 [−6,6] = 头盒 [−4,4] 每边出 2px');
  /* 背包后背外凸 3px, 与翼骨杆零体积相交(PD-M5) */
  const pack = S.root.cubes[1];
  assert.ok(Math.abs(pack.origin[2] + pack.size[2] - 5) < 1e-9,
      '背包后缘 z=5(躯干背平面 z=2 外凸 3px)');
  const rod = S.wingL.cubes[0]; /* 翼骨杆 x [3,4] */
  assert.ok(pack.origin[0] + pack.size[0] <= rod.origin[0] + 1e-9,
      '背包 xMax ' + (pack.origin[0] + pack.size[0]) + ' ≤ 翼骨杆 xMin ' + rod.origin[0] +
    '(面贴面零体积相交, PD-M5)');
  /* PD-M4 胸甲共存: 背包在最外层(§5 胸甲行)——胸甲主盒=对应骨盒各向+1px(F15):
     深度 4+1=5px 绕身盒 z 心居中 ⇒ 甲后脸 z=+2.5; 背包后缘 z=5 ⇒ 后 2.5px 露在甲外。
     关系由两侧已钉常量(pack 盒本测组已锁/躯干盒 F1 已锁/+1px 规则 F15)算术导出 */
  const torso = S.root.cubes[0];
  const bodyZC = torso.origin[2] + torso.size[2] / 2; /* 身盒 z 心 = 0 */
  const chestZMax = bodyZC + (torso.size[2] + 1) / 2; /* 甲后脸 = +2.5 */
  const packZMax = pack.origin[2] + pack.size[2]; /* 背包后缘 = +5 */
  assert.ok(Math.abs(packZMax - chestZMax - 2.5) < 1e-9,
      '背包后缘超出胸甲后脸 2.5 模型像素(露甲外, PD-M4 vm 关系断言)');
});

test('T-W9 立体件: regions 命名按序号 — hat/hat2/root2 三区落位照素材包 rect, 既有区与翼区不动', () => {
  const R = MobLookKit.regions('player');
  assert.deepStrictEqual(R.hat, {
    front: [74, 10, 10, 3], back: [94, 10, 10, 3], left: [64, 10, 10, 3],
    right: [84, 10, 10, 3], top: [74, 0, 10, 10], bottom: [84, 0, 10, 10],
  }, '帽冠六面区(占 x64..104, y0..13)');
  assert.deepStrictEqual(R.hat2, {
    front: [76, 28, 12, 1], back: [100, 28, 12, 1], left: [64, 28, 12, 1],
    right: [88, 28, 12, 1], top: [76, 16, 12, 12], bottom: [88, 16, 12, 12],
  }, '帽檐环六面区(占 x64..112, y16..29)');
  assert.deepStrictEqual(R.root2, {
    front: [3, 67, 6, 8], back: [12, 67, 6, 8], left: [0, 67, 3, 8],
    right: [9, 67, 3, 8], top: [3, 64, 6, 3], bottom: [9, 64, 6, 3],
  }, '背包六面区(占 x0..18, y64..75)');
  /* 红线: 人形 64×64 官方布局与翼区不动(F18①/翼 1× 维持现状区) */
  assert.deepStrictEqual(R.head.front, [8, 8, 8, 8], '头正面官方布局不动');
  assert.deepStrictEqual(R.wingL.front, [69, 69, 1, 12], '翼骨杆区不动(1× 回退档翼维持现状)');
  assert.deepStrictEqual(R.wingL2.left, [76, 78, 10, 12], '翼膜主面区不动');
  const tex = MobLookKit.textureBuffer('player');
  assert.ok(tex.w === 128 && tex.h === 128,
      '画布维持 128² 方形档(SK-1 同密度; 256 档归 T-W10)');
});

/* ============ B. 贴图元素布局(SK-1 1×, 素材包 maps-1x.txt 逐面字母图) ============ */

test('T-W9 贴图: 头四面换装 — 墨镜/镜腿/发亮/露肤带逐面字母图(spec §4.2 元素表)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  expectFace('head.front', tex, R.head.front, [
    'UUUUUUUU',
    'uuuuuuuu',
    'HHHHHHHH',
    'HSSSSSSH',
    'FDDFFDDF',
    'sDDssDDs',
    'sKSMMSKs',
    'sSSSSSSs',
  ]);
  expectFace('head.left', tex, R.head.left, [
    'UUUUUUUU',
    'uuuuuuuu',
    'HHHHHHHH',
    'iHHHHHHH',
    'FhHHHHHh',
    'SsHHHHHh',
    'SSSSSSSS',
    'sSSSSSSs',
  ]);
  expectFace('head.right', tex, R.head.right, [
    'UUUUUUUU',
    'uuuuuuuu',
    'HHHHHHHH',
    'HHHHHHHi',
    'hHHHHHhF',
    'hHHHHHsS',
    'SSSSSSSS',
    'sSSSSSSs',
  ]);
  expectFace('head.back', tex, R.head.back, [
    'UUUUUUUU',
    'uuuuuuuu',
    'HHHHHHHH',
    'HHiHHHHH',
    'hHHHHHHh',
    'hHHHHHHh',
    'SsSSSSsS',
    'sSSSSSSs',
  ]);
  expectFace('head.top', tex, R.head.top, [
    'HHHHHHHH', 'HHHHHHHH', 'HHHHHHHH', 'HHHHHHHH',
    'HHHHHHHH', 'HHHHHHHH', 'HHHHHHHH', 'HHHHHHHH',
  ]);
  expectFace('head.bottom', tex, R.head.bottom, [
    'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS',
    'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS',
  ], {base: 'S', mulTol: 80});
});

test('T-W9 贴图: 身三面换装 — 领口/肩襟肩扣(画面左=高列号)/大象印图/背带/罗纹(spec §4.2·§4.0)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  expectFace('root.front', tex, R.root.front, [
    'TtSSSStT',
    'TTTTTtQT',
    'TTTTTttT',
    'TTTTTTTT',
    '.QQQQQ.T',
    'QOGGOOQT',
    'QOGGOQQT',
    '.OOOOQQT',
    '.Q.Q.Q.T',
    'TTTTTTTT',
    'TTTTTTTT',
    'yyyyyyyy',
  ], {base: 'T'});
  expectFace('root.back', tex, R.root.back, [
    'RRRRRRRR',
    'RTTTTTTR',
    'RTTTTTTR',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'TTTTTTTT',
    'yyyyyyyy',
  ]);
  expectFace('root.left', tex, R.root.left, [
    'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT',
    'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'yyyy',
  ]);
  expectFace('root.right', tex, R.root.right, [
    'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT',
    'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'yyyy',
  ]);
  expectFace('root.top', tex, R.root.top, [
    'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT', 'TTTTTTTT',
  ]); /* 矩形 8×4(faceRects w×d); 素材包 v1.0.1 同步轮已裁 4 行(批(二-l)) */
  expectFace('root.bottom', tex, R.root.bottom, [
    'PPPPPPPP', 'PPPPPPPP', 'PPPPPPPP', 'PPPPPPPP',
  ], {base: 'P', mulTol: 80});
});

test('T-W9 贴图: 大象印图要素 — 行4..8 带 7 宽·米白象身/中灰耳/深灰轮廓齐·印图右界保持衫底', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  const r = R.root.front;
  const at = (x, y) => {
    const o = ((r[1] + y) * tex.w + r[0] + x) * 4;
    return [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]];
  };
  /* §4.2 元素表: 行 4–8 大象印图 7×5 —— 带内逐像素 ∈ {衫底, 轮廓, 象身, 耳} */
  const band = {T: 0, Q: 0, O: 0, G: 0};
  for (let y = 4; y <= 8; y++) {
    for (let x = 0; x < 7; x++) {
      const px = at(x, y);
      const best = Object.keys(band).map((k) => [k, dist(px, PAL[k])])
          .sort((a, b) => a[1] - b[1])[0];
      assert.ok(best[1] <= 25, '大象带 (' + x + ',' + y + ') 实得 ' +
        JSON.stringify(px) + ' 不属印图色族');
      band[best[0]]++;
    }
  }
  assert.ok(band.O >= 6, '米白象身可见(O ≥ 6, 实得 ' + band.O + ')');
  assert.ok(band.G >= 4, '中灰大耳(G ≥ 4, 实得 ' + band.G + ')');
  assert.ok(band.Q >= 12, '深灰轮廓/腿(Q ≥ 12, 实得 ' + band.Q + ')');
  /* 元素表: 大象印图 7×5 —— 第 8 列(高列号端)保持衫色 */
  for (let y = 4; y <= 8; y++) {
    assert.ok(dist(at(7, y), PAL.T) <= 25, '印图右界列 7 应为衫底(行 ' + y + ')');
  }
});

/* 垂鼻左右锚(v1.0.1 裁决转正): design-lead 裁「文言为准, 修数据不修文言」——重生成数据
   (74e5adb maps-1x, 批(二-l) 入库)把垂笔落高列号端(观察者左, §4.0 口径), 测试期望唯一
   来源=入库版印图块段(本文件身三面行 7 已对齐); 本锚=防回退钉(旧 col0 朝向回归即红)。 */
test('T-W9 贴图: 大象垂鼻在画面左(高列号锚, v1.0.1 转正)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const r = MobLookKit.regions('player').root.front;
  const px = (x, y) => {
    const o = ((r[1] + y) * tex.w + r[0] + x) * 4;
    return [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]];
  };
  assert.ok(dist(px(6, 5), PAL.Q) <= 25 && dist(px(6, 6), PAL.Q) <= 25,
      '垂鼻(垂笔)应在高列号端 col6(观察者左)');
});

test('T-W9 贴图: 臂四面同份 — 袖 8 行+罗纹 1 行+露肤 3 行(外暗内亮列), 左右臂不镜像(素材包口径)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  const ART = [
    'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT', 'TTTT',
    'tttt', 'LSSs', 'SSSs', 'ssss',
  ];
  for (const arm of ['armR', 'armL']) {
    for (const f of ['front', 'back', 'left', 'right']) {
      expectFace(arm + '.' + f, tex, R[arm][f], ART);
    }
    expectFace(arm + '.top', tex, R[arm].top,
        ['TTTT', 'TTTT', 'TTTT', 'TTTT']);
    expectFace(arm + '.bottom', tex, R[arm].bottom,
        ['SSSS', 'SSSS', 'SSSS', 'SSSS'], {base: 'S', mulTol: 80});
  }
});

test('T-W9 贴图: 腿四面 — 外侧裤影列(骨名映射: kit legR←素材 legL)/缝线 1 粒/裤脚收口/鞋分段(PD-S3)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  /* kit legR(盒 x −4..0, 前脸 col0 = 外侧) ← 素材包 legL(镜像份, 影列落外侧) */
  expectFace('legR.front', tex, R.legR.front, [
    'dPPP', 'dPPP', 'dPqP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
    'dddd', 'eEEE', 'eEEm', 'mmmm',
  ]);
  expectFace('legR.back', tex, R.legR.back, [
    'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
    'dPPP', 'eEEE', 'eEEE', 'mmmm',
  ]);
  expectFace('legR.left', tex, R.legR.left, [
    'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
    'dPPP', 'eEEm', 'eEEE', 'mmmm',
  ]);
  expectFace('legR.right', tex, R.legR.right, [
    'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP', 'dPPP',
    'dPPP', 'eEEm', 'eEEE', 'mmmm',
  ]);
  /* kit legL(盒 x 0..4, 前脸 col3 = 外侧) ← 素材包 legR(原样份) */
  expectFace('legL.front', tex, R.legL.front, [
    'PPPd', 'PPPd', 'PqPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
    'dddd', 'EEEe', 'mEEe', 'mmmm',
  ]);
  expectFace('legL.back', tex, R.legL.back, [
    'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
    'PPPd', 'EEEe', 'EEEe', 'mmmm',
  ]);
  expectFace('legL.left', tex, R.legL.left, [
    'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
    'PPPd', 'mEEe', 'EEEe', 'mmmm',
  ]);
  expectFace('legL.right', tex, R.legL.right, [
    'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd', 'PPPd',
    'PPPd', 'mEEe', 'EEEe', 'mmmm',
  ]);
  for (const leg of ['legR', 'legL']) {
    expectFace(leg + '.top', tex, R[leg].top, ['PPPP', 'PPPP', 'PPPP', 'PPPP']);
    expectFace(leg + '.bottom', tex, R[leg].bottom, ['eeee', 'eeee', 'eeee', 'eeee'],
        {base: 'e'});
  }
});

test('T-W9 贴图: 帽冠/帽檐环画布 — 侧面白点照 (x+y)mod5 公式·下 1/3 帽影带·檐底帽影(§4.1/A3b 1× 档)', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  const SIDE = ['pUUUUpUUUU', 'UUUUpUUUUp', 'uuuuuuuuuu'];
  for (const f of ['front', 'back', 'left', 'right']) {
    expectFace('hat.' + f, tex, R.hat[f], SIDE);
  }
  const topRows = ['pUUUUpUUUU', 'UUUUpUUUUp', 'UUUpUUUUpU', 'UUpUUUUpUU', 'UpUUUUpUUU'];
  expectFace('hat.top', tex, R.hat.top, topRows.concat(topRows));
  expectFace('hat.bottom', tex, R.hat.bottom, [
    'uuuuuuuuuu', 'uuuuuuuuuu', 'uuuuuuuuuu', 'uuuuuuuuuu', 'uuuuuuuuuu',
    'uuuuuuuuuu', 'uuuuuuuuuu', 'uuuuuuuuuu', 'uuuuuuuuuu', 'uuuuuuuuuu',
  ]);
  for (const f of ['front', 'back', 'left', 'right']) {
    expectFace('hat2.' + f, tex, R.hat2[f], ['pUUUUpUUUUpU']);
  }
  const t2 = ['pUUUUpUUUUpU', 'UUUUpUUUUpUU', 'UUUpUUUUpUUU', 'UUpUUUUpUUUU',
    'UpUUUUpUUUUp'];
  expectFace('hat2.top', tex, R.hat2.top, t2.concat(t2, t2.slice(0, 2)));
  expectFace('hat2.bottom', tex, R.hat2.bottom, [
    'uuuuuuuuuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu',
    'uuuuuuuuuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu',
    'uuuuuuuuuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu', 'uuuuuuuuuuuu',
  ]);
});

test('T-W9 贴图: 背包画布 — 盖线+双扣+右侧压暗/顶面提亮·基线 6 列(缺列补噪底 B 已裁)·底面影色', () => {
  const tex = MobLookKit.textureBuffer('player');
  const R = MobLookKit.regions('player');
  expectFace('pack.back', tex, R.root2.back, [
    'cBBBBB',
    'BBBBbb',
    'bbbbbb',
    'BBBBbb',
    'BWBBWb',
    'BBBBbb',
    'BBBBbb',
    'bbbbbb',
  ]);
  expectFace('pack.front', tex, R.root2.front, [
    'BBbBBB', 'BBbBBB', 'bbbBBB', 'BBbBBB',
    'BWbBBB', 'BBbBBB', 'BBbBBB', 'bbbBBB',
  ]);
  expectFace('pack.left', tex, R.root2.left,
      ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb']);
  expectFace('pack.right', tex, R.root2.right,
      ['BBb', 'BBb', 'bbb', 'BBb', 'BWb', 'BBb', 'BBb', 'bbb']);
  expectFace('pack.top', tex, R.root2.top, ['cBBBBB', 'cBBBBb', 'BBBBbb']);
  expectFace('pack.bottom', tex, R.root2.bottom, ['bbbbbb', 'bbbbbb', 'bbbbbb']);
});

/* ============ C 通用桩: 几何段同 mob-look.test 形状 + 节点面 position/rotation/visible/add/remove ============ */
function stubThree() {
  const rotX = (x, y, z, a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  const rotY = (x, y, z, a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
  const rotZ = (x, y, z, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a), z];
  class BoxGeometry {
    constructor(w, h, d) {
      const pos = []; const nor = []; const idx = [];
      const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      let n = 0;
      for (const [fnx, fny, fnz] of faces) {
        const t1 = fnx !== 0 ? [0, 1, 0] : [1, 0, 0];
        const t2 = [fny * t1[2] - fnz * t1[1], fnz * t1[0] - fnx * t1[2], fnx * t1[1] - fny * t1[0]];
        const g1 = [t1[0] * w / 2, t1[1] * h / 2, t1[2] * d / 2];
        const g2 = [t2[0] * w / 2, t2[1] * h / 2, t2[2] * d / 2];
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          pos.push(fnx * w / 2 + a * g1[0] + b * g2[0],
              fny * h / 2 + a * g1[1] + b * g2[1],
              fnz * d / 2 + a * g1[2] + b * g2[2]);
          nor.push(fnx, fny, fnz);
        }
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
        n += 4;
      }
      this._pos = pos; this._nor = nor;
      this.index = {count: idx.length, getX: (i) => idx[i]};
      this._bind();
    }
    _bind() {
      const pos = this._pos; const nor = this._nor;
      this.attributes = {
        position: {count: pos.length / 3, getX: (i) => pos[i * 3],
          getY: (i) => pos[i * 3 + 1], getZ: (i) => pos[i * 3 + 2]},
        normal: {count: nor.length / 3, getX: (i) => nor[i * 3],
          getY: (i) => nor[i * 3 + 1], getZ: (i) => nor[i * 3 + 2]},
      };
    }
    rotateX(a) {
      this._map((x, y, z) => rotX(x, y, z, a)); return this;
    }
    rotateY(a) {
      this._map((x, y, z) => rotY(x, y, z, a)); return this;
    }
    rotateZ(a) {
      this._map((x, y, z) => rotZ(x, y, z, a)); return this;
    }
    translate(tx, ty, tz) {
      this._map((x, y, z) => [x + tx, y + ty, z + tz]); return this;
    }
    _map(fn) {
      const p = []; const q = [];
      for (let i = 0; i < this._pos.length / 3; i++) {
        const r = fn(this._pos[i * 3], this._pos[i * 3 + 1], this._pos[i * 3 + 2]);
        p.push(r[0], r[1], r[2]); q.push(this._nor[i * 3], this._nor[i * 3 + 1], this._nor[i * 3 + 2]);
      }
      this._pos = p; this._nor = q; this._bind();
    }
    dispose() {}
  }
  class BufferGeometry {
    setAttribute(k, v) {
      this[k] = v;
    }
    setIndex(i) {
      this.index = i;
    }
  }
  const mkNode = () => ({
    children: [], visible: true, rotation: {x: 0, y: 0, z: 0, set(x, y, z) {
      this.x = x; this.y = y; this.z = z;
    }},
    position: {x: 0, y: 0, z: 0, fromArray() {}, set(x, y, z) {
      this.x = x; this.y = y; this.z = z;
    }},
    scale: {setScalar() {}, x: 1, y: 1, z: 1},
    add(o) {
      this.children.push(o);
    },
    remove(o) {
      const i = this.children.indexOf(o);
      if (i >= 0) this.children.splice(i, 1);
    },
  });
  return {
    BoxGeometry, BufferGeometry, Float32BufferAttribute: Float32Array,
    Group: class {
      constructor() {
        Object.assign(this, mkNode());
      }
    },
    Mesh: class {
      constructor(geo, mat) {
        this.geometry = geo; this.material = mat; Object.assign(this, mkNode());
      }
    },
    MeshLambertMaterial: class {
      constructor(o) {
        this.o = o || {};
        this.color = {clone: () => ({copy() {}, lerp() {}}), copy() {}, lerp() {}};
      } dispose() {}
    },
    CanvasTexture: class {},
    Color: class {
      copy() {
        return this;
      } lerp() {
        return this;
      } clone() {
        return this;
      }
    },
    Scene: class {
      constructor() {
        Object.assign(this, mkNode());
      }
    },
    AmbientLight: class {},
    DirectionalLight: class {
      constructor() {
        Object.assign(this, mkNode());
      }
    },
    PerspectiveCamera: class {
      constructor() {
        this.position = mkNode().position; this.lookAtLog = [];
      } lookAt(...a) {
        this.lookAtLog.push(a);
      }
    },
    WebGLRenderer: class {
      constructor() {
        this.renderCount = 0; this.domElement = mkNode();
      }
      setPixelRatio() {} setSize() {} render() {
        this.renderCount++;
      } dispose() {}
      forceContextLoss() {}
    },
  };
}
const CANVAS_STUB = {createElement: () => ({width: 0, height: 0, getContext: () => ({
  createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
  putImageData() {}, fillRect() {}, clearRect() {},
})})};

test('T-W9 材质: 立体件与本体同一份材质 — 帽/背包骨网格共用 player 材质(受击闪红一起变色, §4.1/PD-M4)', () => {
  const prevThree = global.THREE;
  const prevDoc = global.document;
  global.THREE = stubThree();
  global.document = CANVAS_STUB;
  try {
    const p = MobLookKit.puppet('player');
    assert.ok(p.bones.hat, '傀儡应有 hat 骨(消费者面: Avatar/纸娃娃/穿戴层)');
    for (const [name, key] of [['帽骨 hat', 'hat'], ['躯干骨 body', 'body']]) {
      const mesh = p.bones[key].children.find((c) => c.material !== undefined);
      assert.ok(mesh, name + ' 应有合体网格');
      assert.strictEqual(mesh.material, p.material,
          name + ' 网格材质 === 傀儡共用材质(闪红单材质插值全件同步)');
    }
  } finally {
    global.THREE = prevThree;
    global.document = prevDoc;
  }
});

/* ============ D. 戴头盔整件隐藏 + 随头俯仰(§5; 穿戴层单一入口两处一致) ============ */

/* ---- 真傀儡 + 真 mkArmorOverlay(宿主 global 桩, §7.1 铁律 3) ---- */
function withHostStubs(fn) {
  const prev = {THREE: global.THREE, document: global.document,
    HeldItems: global.HeldItems, armorOf: global.armorOf, EQUIP_SLOTS: global.EQUIP_SLOTS,
    mkArmorOverlayHost: global.mkArmorOverlayHost};
  global.THREE = stubThree();
  global.document = CANVAS_STUB;
  global.HeldItems = {ARMOR_TIER_COLORS: {iron: 0xb8b8b8, gold: 0xf6d33a}};
  const itemsCore = require('../js/items-core.js');
  global.armorOf = itemsCore.armorOf || ((id) => ({tier: 'iron'}));
  global.EQUIP_SLOTS = require('../js/equipment-core.js').EQUIP_SLOTS;
  const ovPath = require.resolve('../js/armor-overlay.js');
  delete require.cache[ovPath];
  const {mkArmorOverlay} = require('../js/armor-overlay.js');
  global.mkArmorOverlayHost = mkArmorOverlay;
  try {
    fn(mkArmorOverlay);
  } finally {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete global[k]; else global[k] = prev[k];
    }
    delete require.cache[ovPath];
  }
}

const WORN_HELMET = {helmet: {id: 'helmet_iron', dur: 300}, chestplate: null,
  leggings: null, boots: null, glider: null};
const WORN_CHEST = {helmet: null, chestplate: {id: 'helmet_iron', dur: 300},
  leggings: null, boots: null, glider: null};
const WORN_NONE = {helmet: null, chestplate: null, leggings: null, boots: null, glider: null};

test('T-W9 头盔隐藏: 穿戴层单一入口 — 戴盔帽件整件隐藏·卸盔恢复·胸甲不隐藏帽件(§5/PD-M3)', () => {
  withHostStubs((mkArmorOverlay) => {
    const puppet = MobLookKit.puppet('player');
    assert.ok(puppet.bones.hat && puppet.bones.hat.visible,
        '前置: 帽骨缺省可见(不戴盔=渔夫帽示人)');
    const overlay = mkArmorOverlay(puppet);
    overlay.apply(WORN_NONE);
    assert.strictEqual(puppet.bones.hat.visible, true, '空穿: 帽件可见');
    overlay.apply(WORN_HELMET);
    assert.strictEqual(puppet.bones.hat.visible, false,
        '戴头盔: 帽冠+帽檐环整件隐藏(同骨整件显隐, §5)');
    overlay.apply(WORN_HELMET); /* 同目标幂等再申请 */
    assert.strictEqual(puppet.bones.hat.visible, false, '幂等复申请不复活帽件');
    overlay.apply(WORN_CHEST);
    assert.strictEqual(puppet.bones.hat.visible, true,
        '只穿胸甲: 帽件可见(背包不因穿甲消失, §5 胸甲行)');
    overlay.apply(null);
    assert.strictEqual(puppet.bones.hat.visible, true, '卸甲(null): 帽件恢复');
    overlay.apply(WORN_HELMET);
    overlay.dispose();
    assert.strictEqual(puppet.bones.hat.visible, true,
        'dispose 卸全部 overlay 后帽件恢复可见(傀儡复用口径)');
  });
});

/* ---- Avatar 面: vm 装载 js/avatar.js(真 kit spy + 真穿戴层), 断言帽骨显隐与随头俯仰 ---- */
function loadAvatarWithRealOverlay() {
  const realKit = require('../js/mob-look-kit.js');
  const ctxLook = vm.createContext({MobLookKit: realKit});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/mob-look/player.js'), 'utf8'),
      ctxLook, {filename: 'player.js'});
  let playerPuppet = null;
  const spyKit = {...realKit, puppet: (t) => {
    const p = realKit.puppet(t);
    if (t === 'player') playerPuppet = p;
    return p;
  }};
  const ctx = vm.createContext({
    MobLookKit: spyKit,
    scene: {add() {}},
    THREE: global.THREE, document: global.document,
    PLAYER: {speed: 4, modelScale: 1},
    CAM: {hideDist: 0.2},
    HeldItems: {equipHalf: 0.14, defFor: () => null, swap: () => null,
      bare: {swing: {dur: 0.3}, sway: {idle: 0.05}},
      swingPose: () => ({x: 0, z: 0})},
    HandView: {setItem() {}, swing() {}},
    mkArmorOverlay: global.mkArmorOverlayHost,
    pos: {x: 0, y: 0, z: 0}, vel: {x: 0, y: 0, z: 0},
    yaw: 0, pitch: 0, onGround: true, flyMode: false,
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/avatar.js'), 'utf8'),
      ctx, {filename: 'js/avatar.js'});
  return {Avatar: vm.runInContext('Avatar', ctx), puppet: () => playerPuppet, ctx};
}

test('T-W9 头盔隐藏: Avatar.setArmor 联动 — 现成交互面穿盔藏帽/卸盔复现(PD-M3 场景侧)', () => {
  withHostStubs(() => {
    const {Avatar, puppet} = loadAvatarWithRealOverlay();
    const hat = () => puppet().bones.hat;
    Avatar.update(0.016, 5);
    assert.strictEqual(hat().visible, true, '缺省(未戴盔): 帽件可见');
    Avatar.setArmor(WORN_HELMET);
    Avatar.update(0.016, 5);
    assert.strictEqual(hat().visible, false, 'setArmor 戴盔: 帽件整件隐藏');
    Avatar.setArmor(null);
    Avatar.update(0.016, 5);
    assert.strictEqual(hat().visible, true, 'setArmor(null) 卸盔: 帽件恢复');
    Avatar.setArmor(WORN_CHEST);
    Avatar.update(0.016, 5);
    assert.strictEqual(hat().visible, true, '胸甲不触发隐藏(背包在甲外共存)');
  });
});

test('T-W9 帽件随头俯仰: Avatar.update 同步帽骨俯仰角(§4.1 独立骨随头, 出口可观察)', () => {
  withHostStubs(() => {
    const {Avatar, puppet, ctx} = loadAvatarWithRealOverlay();
    const hat = () => puppet().bones.hat;
    const head = () => puppet().bones.head;
    ctx.pitch = 0.3;
    Avatar.update(0.016, 5);
    assert.ok(Math.abs(head().rotation.x - 0.3) < 1e-9, '前置: 头随视线俯仰');
    assert.strictEqual(hat().rotation.x, head().rotation.x,
        '帽骨俯仰角与头骨同步(随头俯仰, 不低头穿帽)');
    ctx.pitch = -0.5;
    Avatar.update(0.016, 5);
    assert.strictEqual(hat().rotation.x, head().rotation.x, '负俯仰同样同步');
    ctx.pitch = 0;
    Avatar.update(0.016, 5);
    assert.strictEqual(hat().rotation.x, 0, '回正归零');
  });
});

/* ---- 纸娃娃面: 共享造型档案 + 同一穿戴入口, 戴盔两处一致(PD-M3/§5 纸娃娃行) ---- */
function loadDollWithRealOverlay() {
  const realKit = require('../js/mob-look-kit.js');
  const ctxLook = vm.createContext({MobLookKit: realKit});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/mob-look/player.js'), 'utf8'),
      ctxLook, {filename: 'player.js'});
  let playerPuppet = null;
  const spyKit = {...realKit, puppet: (t) => {
    const p = realKit.puppet(t);
    if (t === 'player') playerPuppet = p;
    return p;
  }};
  const saves = {};
  for (const k of ['THREE', 'document', 'MobLookKit', 'mkArmorOverlay', 'EQUIP_SLOTS']) {
    saves[k] = global[k];
  }
  global.THREE = stubThree();
  global.document = CANVAS_STUB;
  global.MobLookKit = spyKit;
  global.mkArmorOverlay = global.mkArmorOverlayHost;
  global.EQUIP_SLOTS = require('../js/equipment-core.js').EQUIP_SLOTS;
  const {mkEl} = require('./helpers/fake-dom.js');
  const dollPath = require.resolve('../js/paper-doll.js');
  delete require.cache[dollPath];
  const {mkPaperDoll} = require('../js/paper-doll.js');
  return {
    mkPaperDoll, puppet: () => playerPuppet,
    mkDoll() {
      return mkPaperDoll({doc: {createElement: () => mkEl()}});
    },
    restore() {
      for (const k of Object.keys(saves)) {
        if (saves[k] === undefined) delete global[k]; else global[k] = saves[k];
      }
      delete require.cache[dollPath];
    },
  };
}

test('T-W9 头盔隐藏: 纸娃娃同一入口两处一致 — 戴盔帽件隐藏·翼恒隐藏不破(共享面)', () => {
  withHostStubs(() => {
    const d = loadDollWithRealOverlay();
    try {
      const doll = d.mkDoll();
      doll.paint(WORN_NONE);
      assert.strictEqual(d.puppet().bones.hat.visible, true, '纸娃娃空穿: 帽件可见(渔夫帽示人)');
      doll.paint(WORN_HELMET);
      assert.strictEqual(d.puppet().bones.hat.visible, false,
          '纸娃娃戴盔: 帽件整件隐藏(与场景玩家同一穿戴入口, §5)');
      doll.paint(WORN_NONE);
      assert.strictEqual(d.puppet().bones.hat.visible, true, '卸盔恢复(往复一致)');
      assert.strictEqual(d.puppet().bones.wingL.visible, false, '翼恒隐藏(共享面既有行为不破)');
      assert.strictEqual(d.puppet().bones.wingR.visible, false, '右翼恒隐藏(同上)');
    } finally {
      d.restore();
    }
  });
});

/* ============ E. WA-3 第一人称袖长 8/12(条件项; 袖色不变) ============ */

function loadHandView() {
  const prev = {THREE: global.THREE, HeldItems: global.HeldItems,
    CameraRig: global.CameraRig, vel: global.vel, onGround: global.onGround,
    yaw: global.yaw, pitch: global.pitch, PLAYER: global.PLAYER};
  global.THREE = stubThree();
  global.HeldItems = {equipHalf: 0.14};
  global.CameraRig = {mode: 0, mounted: false};
  global.vel = {x: 0, z: 0};
  global.onGround = true;
  global.yaw = 0;
  global.pitch = 0;
  global.PLAYER = {speed: 4};
  const hvPath = require.resolve('../js/hand-view.js');
  delete require.cache[hvPath];
  const ctx = vm.createContext({
    THREE: global.THREE, HeldItems: global.HeldItems, CameraRig: global.CameraRig,
    vel: global.vel, onGround: global.onGround, yaw: global.yaw, pitch: global.pitch,
    PLAYER: global.PLAYER,
  });
  let HandView;
  try {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/hand-view.js'), 'utf8'),
        ctx, {filename: 'js/hand-view.js'});
    HandView = vm.runInContext('HandView', ctx);
  } finally {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete global[k]; else global[k] = prev[k];
    }
    delete require.cache[hvPath];
  }
  return HandView;
}

test('T-W9 WA-3: 第一人称裸臂袖长 5/12 → 8/12 — 袖色/肤锚不变(HandView.bareArm 观察缝)', () => {
  const HandView = loadHandView();
  const v = HandView.bareArm;
  assert.ok(v, 'HandView 应暴露 bareArm 观察缝(袖长占比与双色锚, PD-S6 可核面)');
  assert.ok(Math.abs(v.sleeveRatio - 8 / 12) < 1e-9,
      '袖长占比 = 8/12(WA-3 采纳值, 留 4/12 肤), 实得 ' + v.sleeveRatio);
  assert.strictEqual(v.sleeveColor, 0x4f8fdd, '袖色=衫蓝 [79,143,221] 不变(PD-S6)');
  assert.strictEqual(v.skinColor, 0xf0c297, '肤锚 [240,194,151] 不变');
});

/* ============ F. PD-N1 肖像合规: 代码/测试/CSS 工件面无照片痕迹 ============ */

test('T-W9 PD-N1: 参考照片不入库 — js/test/css 无图片文件且无照片路径痕迹', () => {
  /* 扫描面 = 本票施工工件目录(js/test/css); docs 的拍板记录逐字引用归设计线口径
     (PD-N1 照片本体不入库由设计线自检, CHECKS.md ✔), 本岗不代裁。 */
  const dirs = ['js', 'test', 'css'];
  const IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i;
  const walk = (dir, out) => {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name === '.code-review-graph') continue;
        walk(p, out);
      } else out.push(p);
    }
    return out;
  };
  for (const d of dirs) {
    const files = walk(path.join(ROOT, d), []);
    for (const f of files) {
      assert.ok(!IMG_EXT.test(f), '仓库工件目录不应有图片文件: ' + f +
        '(贴图全程序生成; PD-N1 照片不入库)');
      const buf = fs.readFileSync(f);
      /* 检索针拼装成串(避免扫描器自引用命中本文件源码) */
      const needle = '微信' + '图片';
      assert.ok(!buf.includes(needle), '文件含参考照片文件名痕迹: ' + f + '(PD-N1)');
    }
  }
});
