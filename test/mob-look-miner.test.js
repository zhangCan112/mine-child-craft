'use strict';
/* 造型变体档案 M-U02 皮帽矿工(zombie-miner)直测 — node --test (零依赖)
   运行: node --test test/mob-look-miner.test.js
   票: T-FOR-A3 · 像素规格权威: docs/design/world-forest-redesign-spec-underground.md
   F.6(M-U02 行)逐像素照抄。测试只对票文负责:
   · 结构 — 档案文件在册(文件名=声明键) · from: 'zombie'(变体不是新怪种,
     T-FOR-07 白名单放行面) · 骨架/UV/步态/碎块色全继承(票面未列 = 不动) ·
     装载形态照既有怪(index.html 挂 script, boot 链可载)
   · 补丁矩形 — 与基座缓冲的全部像素差异恰落 F.6 三补丁区并集(帽顶/帽帮/
     帽檐/煤灰斑/矿灯 = 144px), 区外逐字节=基座(肤色衣色不动的像素证明)
   · 关键色 — 帽 #8B5A2B · 帽檐 #613F1E(皮革×0.7) · 煤灰斑 #2B2B2B ·
     灭灯 #7A7D82 · 灯面左上压暗 ×0.64=#4E5053, 实测逐位对照
   · 锚点 — 露肤行(第 3 行)/眼窝(4~5 行)/宽嘴(第 7 行)/青衫/紫裤逐字节=基座
   · 基座零污染 — zombie 缓冲消费变体前后逐字节不变 · 面板头像反映帽与煤灰
   装具: 真 kit + 全部造型声明(vm 共享词法环境, test/mob-variant.test.js 同款)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const MobLookKit = require('../js/mob-look-kit.js');
{
  const lookDir = path.join(ROOT, 'js', 'mob-look');
  const ctx = vm.createContext({MobLookKit});
  for (const f of fs.readdirSync(lookDir).filter((x) => x.endsWith('.js')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(lookDir, f), 'utf8'), ctx, {filename: f});
  }
}

/* ---- F.6 M-U02 关键色(hex 逐位换算, 实测对照) ---- */
const HAT = [139, 90, 43]; /* #8B5A2B 皮革色矿工帽 */
const BRIM = [97, 63, 30]; /* #613F1E = 皮革×0.7 帽檐暗边 */
const COAL = [43, 43, 43]; /* #2B2B2B 脸颊煤灰斑 */
const LAMP = [122, 125, 130]; /* #7A7D82 灭掉的小矿灯(不发光) */
const LAMP_DIM = [78, 80, 83]; /* #4E5053 = 灯灰×0.64 灯面左上压暗 */

/* F.6 三补丁区 → 贴图像素矩形(语义取自票文, 坐标经 kit regions 落地):
   帽顶 = 头顶面整面(8×8) · 帽帮 = 头前/后/左/右面的上 2 行(第 0~1 行) ·
   帽檐 = 头前面第 2 行整行 8 像素 · 煤灰斑 = 头前面第 6 行左颊第 0~1 列与
   右颊第 6~7 列(各 2×1) · 矿灯 = 身前面第 5~6 列、第 8~9 行(2×2) */
function f6Rects(R) {
  const F = R.head.front;
  const B = R.root.front;
  const hatBand = ['front', 'back', 'left', 'right'].map((f) =>
    [R.head[f][0], R.head[f][1], R.head[f][2], 2]);
  return {
    hatTop: R.head.top.slice(),
    hatBand,
    brim: [F[0], F[1] + 2, F[2], 1],
    coalL: [F[0], F[1] + 6, 2, 1],
    coalR: [F[0] + 6, F[1] + 6, 2, 1],
    lamp: [B[0] + 5, B[1] + 8, 2, 2],
  };
}
function inRect(px, w, r) {
  const x = px % w; const y = Math.floor(px / w);
  return x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
}
function pxOf(tex, x, y) {
  const o = (y * tex.w + x) * 4;
  return [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2], tex.buf[o + 3]];
}
function rectPx(tex, r) {
  const out = [];
  for (let y = 0; y < r[3]; y++) {
    for (let x = 0; x < r[2]; x++) out.push(pxOf(tex, r[0] + x, r[1] + y));
  }
  return out;
}

/* ============ 测试 ============ */

test('M-U02 结构: 档案在册 · from=zombie(变体不是新怪种) · 骨架/UV/步态/碎块色全继承 · index.html 挂载', () => {
  assert.ok(MobLookKit.has('zombie-miner'),
      'js/mob-look/zombie-miner.js 应声明与文件名同键的造型(T-FOR-A3 档案落库)');
  assert.strictEqual(MobLookKit.defOf('zombie-miner').from, 'zombie',
      'F.6: 基于既有档案 zombie 改(from 是「基于谁」唯一权威, 白名单放行面)');
  const rig = MobLookKit.rig('zombie-miner');
  assert.strictEqual(rig.look, 'zombie-miner', 'rig.look 保持变体键(批次/材质按变体分, T-FOR-07)');
  assert.strictEqual(rig.armStyle, 'zombie', '步态继承基座(F.6 未列步态改动: zombie 双臂前伸)');
  assert.strictEqual(MobLookKit.debrisOf('zombie-miner'), 0x5e9440,
      '碎块色继承基座(F.6 未列 debris 改动)');
  assert.deepStrictEqual(MobLookKit.regions('zombie-miner'), MobLookKit.regions('zombie'),
      '骨架/UV 全继承(F.6 零骨架改动: 三处改动全在贴图补丁)');
  assert.strictEqual(MobLookKit.textureBuffer('zombie-miner').w,
      MobLookKit.textureBuffer('zombie').w, '画布尺寸继承基座');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('<script src="js/mob-look/zombie-miner.js" defer></script>'),
      '档案装载形态照既有怪: index.html 挂 script(boot 链可载)');
});

test('M-U02 逐像素: 差异恰落 F.6 三补丁区并集(144px 整面落墨), 区外逐字节=基座', () => {
  const base = MobLookKit.textureBuffer('zombie');
  const vb = MobLookKit.textureBuffer('zombie-miner');
  const rects = f6Rects(MobLookKit.regions('zombie-miner'));
  const all = [rects.hatTop].concat(rects.hatBand,
      [rects.brim, rects.coalL, rects.coalR, rects.lamp]);
  const totalPx = all.reduce((s, r) => s + r[2] * r[3], 0);
  assert.strictEqual(totalPx, 144, 'F.6 补丁面积钉: 64+64+8+2+2+4=144(矩形互不重叠)');
  const diff = [];
  for (let o = 0; o < vb.buf.length; o += 4) {
    if (vb.buf[o] !== base.buf[o] || vb.buf[o + 1] !== base.buf[o + 1] ||
        vb.buf[o + 2] !== base.buf[o + 2] || vb.buf[o + 3] !== base.buf[o + 3]) {
      diff.push(o / 4);
    }
  }
  assert.ok(diff.length > 0, '补丁确实落墨');
  assert.ok(diff.every((px) => all.some((r) => inRect(px, vb.w, r))),
      '差异全在 F.6 补丁矩形内(区外逐字节=基座 = 肤色衣色不动的像素证明)');
  assert.strictEqual(diff.length, totalPx,
      '补丁矩形整面落墨(恰 F.6 面积, 不多涂一行一列不少一像素)');
});

test('M-U02 关键色: 帽/帽檐/煤灰/灭灯/灯面压暗逐位对 F.6', () => {
  const vb = MobLookKit.textureBuffer('zombie-miner');
  const rects = f6Rects(MobLookKit.regions('zombie-miner'));
  const eq = (got, want, what) => assert.deepStrictEqual(got, want.concat(255),
      what + ' 实得 ' + JSON.stringify(got) + ' 应 ' + JSON.stringify(want.concat(255)));
  for (const px of rectPx(vb, rects.hatTop)) eq(px, HAT, '帽顶(头顶面整面)');
  for (const r of rects.hatBand) {
    for (const px of rectPx(vb, r)) eq(px, HAT, '帽帮(前/后/左/右面上 2 行)');
  }
  for (const px of rectPx(vb, rects.brim)) eq(px, BRIM, '帽檐(头前面第 2 行, 皮革×0.7)');
  for (const r of [rects.coalL, rects.coalR]) {
    for (const px of rectPx(vb, r)) eq(px, COAL, '煤灰斑(第 6 行两颊 2×1)');
  }
  const lampPx = rectPx(vb, rects.lamp);
  eq(lampPx[0], LAMP_DIM, '灯面左上 1 像素压暗(×0.64)');
  for (const px of lampPx.slice(1)) eq(px, LAMP, '灭灯灰(不发光, 余三像素平涂)');
});

test('M-U02 肤衣不动锚点: 露肤行/眼窝/宽嘴/青衫/紫裤逐字节=基座(F.6 明列)', () => {
  const base = MobLookKit.textureBuffer('zombie');
  const vb = MobLookKit.textureBuffer('zombie-miner');
  const R = MobLookKit.regions('zombie-miner');
  const F = R.head.front;
  const B = R.root.front;
  const row = (tex, x, y, n) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push(pxOf(tex, x + i, y));
    return out;
  };
  assert.deepStrictEqual(row(vb, F[0], F[1] + 3, 8), row(base, F[0], F[1] + 3, 8),
      '帽下露肤: 头前面第 3 行整行逐字节=基座(F.6 第 3 行露 1 行肤)');
  assert.deepStrictEqual(row(vb, F[0], F[1] + 4, 8), row(base, F[0], F[1] + 4, 8),
      '眼窝第 4 行逐字节=基座(深眼窝不动)');
  assert.deepStrictEqual(row(vb, F[0], F[1] + 5, 8), row(base, F[0], F[1] + 5, 8),
      '眼窝/鼻影第 5 行逐字节=基座');
  assert.deepStrictEqual(row(vb, F[0], F[1] + 7, 8), row(base, F[0], F[1] + 7, 8),
      '宽嘴第 7 行逐字节=基座');
  assert.deepStrictEqual(pxOf(vb, B[0] + 5, B[1] + 7), pxOf(base, B[0] + 5, B[1] + 7),
      '矿灯上方青衫锚点逐字节=基座');
  assert.deepStrictEqual(pxOf(vb, B[0] + 5, B[1] + 10), pxOf(base, B[0] + 5, B[1] + 10),
      '矿灯下方青衫锚点逐字节=基座');
  const leg = R.legR.front;
  assert.deepStrictEqual(pxOf(vb, leg[0], leg[1]), pxOf(base, leg[0], leg[1]),
      '紫裤锚点(腿前角)逐字节=基座');
});

test('M-U02 基座零污染: zombie 缓冲消费变体前后逐字节不变', () => {
  const before = new Uint8ClampedArray(MobLookKit.textureBuffer('zombie').buf);
  assert.ok(MobLookKit.rig('zombie-miner'), '变体 rig 可消费');
  assert.ok(MobLookKit.textureBuffer('zombie-miner'), '变体贴图可消费');
  assert.ok(MobLookKit.facePixels('zombie-miner'), '变体头像可裁切');
  assert.deepStrictEqual(Array.from(MobLookKit.textureBuffer('zombie').buf),
      Array.from(before), '基座 zombie 缓存不被变体补丁污染(逐字节)');
});

test('M-U02 面板头像: facePixels 反映帽帮/帽檐/煤灰斑, 其余=基座裁切', () => {
  const fz = MobLookKit.facePixels('zombie');
  const fm = MobLookKit.facePixels('zombie-miner');
  assert.strictEqual(fm.length, 256, '16×16 头像网');
  /* 头前面 8×8 居中裁进 16 网: 偏移 (4,4); F.6 头部补丁 → 网格差集:
     帽帮第 0~1 行(网行 4~5) · 帽檐第 2 行(网行 6) · 煤灰斑第 6 行
     左 0~1 列右 6~7 列(网行 10, 网 4~5/10~11 列), 其余逐位=基座 */
  const ox = 4; const oy = 4;
  const expect = {};
  for (let x = 0; x < 8; x++) {
    expect[(oy + 0) * 16 + ox + x] = HAT;
    expect[(oy + 1) * 16 + ox + x] = HAT;
    expect[(oy + 2) * 16 + ox + x] = BRIM;
  }
  for (const x of [0, 1, 6, 7]) expect[(oy + 6) * 16 + ox + x] = COAL;
  for (let i = 0; i < 256; i++) {
    if (expect[i]) {
      assert.deepStrictEqual(fm[i], expect[i],
          '头像网 ' + i + ' 反映补丁色(实得 ' + JSON.stringify(fm[i]) + ')');
    } else {
      assert.deepStrictEqual(fm[i], fz[i], '头像网 ' + i + ' 其余逐位=基座裁切');
    }
  }
});
