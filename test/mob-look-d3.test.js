'use strict';
/* D3 新怪造型档案 (js/mob-look/sleepy_zombie.js · thornling.js) 逐像素单测 — node --test
   运行: node --test test/mob-look-d3.test.js
   票面: docs/design/world-forest-redesign-rework-spec-mobs.md §6.1/§6.2 造型要点 + §6.4
   M-D3-01/02 — 缩放 0.85 / 睡帽三色 / 闭眼两横线 / 短横嘴 / 灰蓝睡衣 / 条纹裤 /
   橡叶圆身 ≈1.2 格 / 白点眼 + 笑嘴 / 短枝不上举 / 叶脚。儿童适性以像素证:
   困困僵尸脸区零眼窝块(深线恰 8 px) · 两只怪全图零红色像素(无血/无红眼) ·
   荆棘仔脸区白色恰两眼 8 px(零尖牙)。
   装具: 真 kit + 造型声明(vm 共享词法环境复刻, mob-look-miner.test 同款);
   index.html 挂载行只读源文本断言(不装载 config.js)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const MobLookKit = require('../js/mob-look-kit.js');
const {MOB_TYPES} = require('../js/mob-registry.js');
const LOOK_DIR = path.join(ROOT, 'js', 'mob-look');
const ctx = vm.createContext({MobLookKit});
for (const f of fs.readdirSync(LOOK_DIR).filter((x) => x.endsWith('.js')).sort()) {
  vm.runInContext(fs.readFileSync(path.join(LOOK_DIR, f), 'utf8'), ctx, {filename: f});
}

/* ---------- 色板(测试持独立真值, 防档案与断言两处漂移) ---------- */
const SKIN = [94, 148, 64]; const DARK = [28, 43, 22];
const CAP = [150, 184, 224]; const YELLOW = [240, 196, 72]; const POM = [246, 246, 240];
const SHIRT = [112, 132, 156]; const PANTS = [82, 96, 120]; const STRIPE = [142, 158, 182];
const LEAF = [51, 128, 56]; const WHITE = [245, 250, 240]; const SMILE = [22, 54, 28];
const BARK = [104, 82, 58]; const CUT = [186, 158, 112];

function pxOf(tex, x, y) {
  const o = (y * tex.w + x) * 4;
  return [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]];
}
function rectPx(tex, r) {
  const out = [];
  for (let y = 0; y < r[3]; y++) {
    for (let x = 0; x < r[2]; x++) out.push(pxOf(tex, r[0] + x, r[1] + y));
  }
  return out;
}
function near(c, p, tol) {
  return Math.abs(c[0] - p[0]) <= tol && Math.abs(c[1] - p[1]) <= tol && Math.abs(c[2] - p[2]) <= tol;
}
/* 红色判据: 亮红且明显压过绿蓝(血红/红眼读法; 黄/橙/木色不在此列) */
const isRed = (c) => c[0] > 150 && c[0] - c[1] > 60 && c[0] - c[2] > 60;
function redPixels(tex) {
  const out = [];
  for (let y = 0; y < tex.h; y++) {
    for (let x = 0; x < tex.w; x++) {
      const c = pxOf(tex, x, y);
      if (tex.buf[(y * tex.w + x) * 4 + 3] === 255 && isRed(c)) out.push([x, y]);
    }
  }
  return out;
}
/* 槽内某盒的世界 y 顶/底(未旋转盒; scale 已含在 rig 换算里) */
const topOf = (rig, slot, i) => {
  const b = rig.slots[slot].boxes[i];
  return rig.slots[slot].joint[1] + b.y + b.h / 2;
};
const bottomOf = (rig, slot, i) => {
  const b = rig.slots[slot].boxes[i];
  return rig.slots[slot].joint[1] + b.y - b.h / 2;
};

/* ============ 结构 ============ */

test('D3 结构: 两档案在册 · 键 ∈ MOB_TYPES · index.html 挂载 · 面板头像可裁', () => {
  for (const k of ['sleepy_zombie', 'thornling']) {
    assert.ok(MobLookKit.has(k), 'js/mob-look/' + k + '.js 应声明与文件名同键的造型');
    assert.ok(MOB_TYPES[k], k + ' 应在 MOB_TYPES(造型档案不是私生怪)');
    assert.ok(fs.existsSync(path.join(LOOK_DIR, k + '.js')), '一怪一文件 ' + k + '.js');
    assert.ok(MobLookKit.facePixels(k), k + ' head 首盒正面可裁 16×16 头像(面板不落问号兜底)');
    assert.ok(MobLookKit.debrisOf(k) !== null, k + ' 声明碎块色');
  }
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const k of ['sleepy_zombie', 'thornling']) {
    assert.ok(html.includes('<script src="js/mob-look/' + k + '.js" defer></script>'),
        k + ' 档案装载形态照既有怪: index.html 挂 script(boot 链可载)');
  }
  assert.ok(html.indexOf('js/mob-look-kit.js') < html.indexOf('js/mob-look/sleepy_zombie.js'),
      'kit 先于档案装载(声明期依赖)');
});

test('D3 结构 · 困困僵尸: 人形基座 ×0.85 · 裸身 1.7 格 · 夜帽四盒挂头骨不越名牌线 · 步态垂手', () => {
  const rig = MobLookKit.rig('sleepy_zombie');
  const def = MobLookKit.defOf('sleepy_zombie');
  assert.deepStrictEqual(Array.from(def.base), ['humanoid'], '人形基座(僵尸 kit)');
  assert.ok(Math.abs(def.scale - 0.85) < 1e-9, '缩放 0.85(§6.1)');
  assert.ok(Math.abs(rig.slots.head.joint[1] - 24 * 0.85 / 16) < 1e-9, '头枢轴 24px×0.85');
  assert.strictEqual(rig.armStyle, undefined,
      '步态垂手: 不声明 armStyle(读作睡迷糊的小朋友, 不沿僵尸一家前伸臂; design-lead 裁定)');
  assert.ok(Math.abs(bottomOf(rig, 'legL', 0)) < 1e-9, '脚底贴地 y=0');
  assert.ok(Math.abs(topOf(rig, 'head', 0) - 1.7) < 1e-9, '裸身视觉高 = 32px×0.85 = 1.7 格');
  assert.strictEqual(rig.slots.head.cubes.length, 5, '头骨 = 基座头 + 夜帽四盒(帽身/二级/帽尖/绒球)');
  assert.ok(topOf(rig, 'head', 1) > topOf(rig, 'head', 0), '帽身高出头顶');
  const tip = rig.slots.head.cubes[3]; const pom = rig.slots.head.cubes[4];
  assert.ok(tip.rz < -0.9, '帽尖 rz 倾斜件向一侧耷拉(倾角 > 52°)');
  assert.ok(pom.size.every((v) => v === 3) && rig.slots.head.boxes[4].x > rig.slots.head.boxes[3].x,
      '白绒球坠在帽尖外侧末端');
  assert.ok(topOf(rig, 'head', 4) < MOB_TYPES.sleepy_zombie.h + 0.55,
      '绒球顶低于名牌线 h+0.55(帽不压名牌)');
  assert.strictEqual(rig.slots.head.boxes[2].w, 6 * 0.85 / 16, '二级帽身 6px 收窄');
});

test('D3 结构 · 荆棘仔: 圆身五盒 + 短枝同骨(无 armL/armR = 步态不摆臂、攻击不抡臂) · 视觉高 ≈1.2 · 叶脚随腿', () => {
  const rig = MobLookKit.rig('thornling');
  assert.ok(!rig.slots.armL && !rig.slots.armR, '不设臂槽(两根短枝不上举不握物: 步态/攻击姿态都不动臂)');
  assert.ok(rig.slots.head && rig.slots.legL && rig.slots.legR, 'head(圆身)+ 双叶脚三槽');
  assert.strictEqual(rig.slots.head.cubes.length, 7, 'head = 核盒(首, 头像裁其正面) + 四阶身 + 两短枝');
  assert.deepStrictEqual(Array.from(rig.slots.head.cubes[0].size), [12, 6, 12], '首盒=核盒(脸)');
  assert.ok(Math.abs(topOf(rig, 'head', 2) - 1.1875) < 1e-9 &&
      topOf(rig, 'head', 2) >= 1.15 && topOf(rig, 'head', 2) <= 1.25, '视觉高 19px ≈ 1.2 格(§6.2)');
  assert.ok(Math.abs(bottomOf(rig, 'legL', 1)) < 1e-9 && Math.abs(bottomOf(rig, 'legR', 1)) < 1e-9,
      '两片叶脚贴地 y=0');
  const twL = rig.slots.head.cubes[5]; const twR = rig.slots.head.cubes[6];
  assert.ok(rig.slots.head.boxes[5].x > 0 && twL.rz < 0, '左短枝在 +x 侧, rz<0 = 外端下垂(不上举)');
  assert.ok(rig.slots.head.boxes[6].x < 0 && twR.rz > 0, '右短枝在 −x 侧, rz>0 = 外端下垂');
  assert.ok(Math.abs(twL.rz) < 0.6 && Math.abs(twR.rz) < 0.6, '短枝近水平微垂(读作手臂不读作刺)');
  assert.ok(twL.size[1] === 2 && twL.size[2] === 2 && twL.size[0] === 4, '短枝 4×2×2 短粗(非尖细)');
  assert.strictEqual(MobLookKit.facePixels('thornling').length, 256, '头像 16×16 网');
});

/* ============ 困困僵尸逐像素 ============ */

test('D3 逐像素 · 困困僵尸的脸: 闭眼两条横线 + 一短横嘴, 脸区深色恰 8px(无眼窝块无鼻影)', () => {
  const tex = MobLookKit.textureBuffer('sleepy_zombie');
  const R = MobLookKit.regions('sleepy_zombie');
  const F = R.head.front; /* [8,8,8,8] */
  assert.deepStrictEqual(Array.from(F), [8, 8, 8, 8], '头正面区同僵尸(头像裁切位不变)');
  const at = (x, y) => pxOf(tex, F[0] + x, F[1] + y);
  /* 闭眼: 第 4 行两条 3 宽横线(取代僵尸 2×2 眼窝) */
  for (const x of [0, 1, 2, 5, 6, 7]) assert.ok(near(at(x, 4), DARK, 6), '闭眼横线 (' + x + ',4) 应为深线');
  for (const x of [3, 4]) assert.ok(near(at(x, 4), SKIN, 22), '两眼之间露肤 (' + x + ',4)');
  /* 嘴: 第 6 行一短横线 2 宽 */
  for (const x of [3, 4]) assert.ok(near(at(x, 6), DARK, 6), '短横嘴 (' + x + ',6)');
  /* 脸区深色像素总数恰 8 = 6(眼)+2(嘴): 僵尸的 2×2 眼窝(8px)与 4 宽嘴不再存在 */
  let dark = 0;
  for (const c of rectPx(tex, F)) if (near(c, DARK, 6)) dark++;
  assert.strictEqual(dark, 8, '脸区深色恰 8px(闭眼 6 + 嘴 2), 实得 ' + dark);
  /* 其余露肤行全是僵尸绿 */
  for (const y of [2, 3, 5, 7]) {
    for (let x = 0; x < 8; x++) assert.ok(near(at(x, y), SKIN, 22), '露肤 (' + x + ',' + y + ')');
  }
  /* 头像网(面板): 8×8 头面居中落 16×16 网(偏移 +4,+4) — 闭眼与嘴在头像里同样读得出 */
  const fp = MobLookKit.facePixels('sleepy_zombie');
  assert.ok(near(fp[(4 + 4) * 16 + 4 + 1], DARK, 6) && near(fp[(4 + 6) * 16 + 4 + 3], DARK, 6),
      '面板头像含闭眼与嘴');
  assert.ok(near(fp[(4 + 0) * 16 + 4], CAP, 14) && near(fp[(4 + 1) * 16 + 4], YELLOW, 14),
      '面板头像跟帽(首行帽身/第 1 行帽边)');
});

test('D3 逐像素 · 困困僵尸的睡帽: 帽边一道黄 · 帽身淡蓝 · 绒球白 · 帽尖纯色(旋转件)', () => {
  const tex = MobLookKit.textureBuffer('sleepy_zombie');
  const R = MobLookKit.regions('sleepy_zombie');
  /* 帽边(画进头贴图): 四面第 0 行淡蓝帽身, 第 1 行黄道 */
  for (const f of ['front', 'back', 'left', 'right']) {
    const r = R.head[f];
    for (let x = 0; x < r[2]; x++) {
      assert.ok(near(pxOf(tex, r[0] + x, r[1]), CAP, 14), '头 ' + f + ' 首行应淡蓝帽身');
      assert.ok(near(pxOf(tex, r[0] + x, r[1] + 1), YELLOW, 14), '头 ' + f + ' 第 1 行应黄帽边');
      assert.ok(!near(pxOf(tex, r[0] + x, r[1] + 2), YELLOW, 14), '帽边只一道: 第 2 行露肤非黄');
    }
  }
  for (const c of rectPx(tex, R.head.top)) assert.ok(near(c, CAP, 14), '头顶面淡蓝(帽底)');
  /* 帽身两盒(head2/head3)淡蓝(底沿 ×0.85 压暗, 顶面 ×1.08 提亮); 帽尖(head4)纯色淡蓝;
     绒球(head5)纯色白 */
  for (const part of [R.head2, R.head3]) {
    for (const face of Object.keys(part)) {
      for (const c of rectPx(tex, part[face])) {
        assert.ok(near(c, CAP, face === 'bottom' || face === 'top' ? 44 : 20), '帽身 ' + face + ' 淡蓝');
      }
    }
  }
  for (const face of Object.keys(R.head4)) {
    for (const c of rectPx(tex, R.head4[face])) assert.deepStrictEqual(c, CAP, '帽尖 ' + face + ' 纯色(旋转件免钳边串色)');
  }
  for (const face of Object.keys(R.head5)) {
    for (const c of rectPx(tex, R.head5[face])) assert.ok(near(c, POM, 30), '绒球 ' + face + ' 白');
  }
  /* 贴图只占 64×64 方形档(存量口径), 帽四盒区全落人形布局留白带(y 32..48 / 左下角) */
  assert.strictEqual(tex.w, 64); assert.strictEqual(tex.h, 64);
  for (const part of [R.head2, R.head3, R.head4, R.head5]) {
    for (const face of Object.keys(part)) {
      const r = part[face];
      assert.ok(r[1] >= 32, '帽区 ' + face + ' 落 y≥32 留白带(不与人形布局争位)');
    }
  }
});

test('D3 逐像素 · 困困僵尸的睡衣: 身灰蓝 · 长袖下 2 行露手 · 睡裤隔列亮纹 · 肤色沿僵尸绿', () => {
  const tex = MobLookKit.textureBuffer('sleepy_zombie');
  const R = MobLookKit.regions('sleepy_zombie');
  const isGrayBlue = (c) => c[2] > c[1] && c[1] > c[0] && c[2] - c[0] < 80;
  const body = rectPx(tex, R.root.front);
  assert.ok(body.every((c) => near(c, SHIRT, 12)), '身前面灰蓝睡衣');
  assert.ok(body.every(isGrayBlue), '灰蓝读法: b > g > r 且不饱和');
  assert.ok(rectPx(tex, R.root.back).every((c) => near(c, SHIRT, 12)), '身后面灰蓝');
  for (const arm of [R.armR, R.armL]) {
    const r = arm.front; /* 4×12 */
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 4; x++) assert.ok(near(pxOf(tex, r[0] + x, r[1] + y), SHIRT, 12), '袖 ' + y);
    }
    for (let y = 10; y < 12; y++) {
      for (let x = 0; x < 4; x++) assert.ok(near(pxOf(tex, r[0] + x, r[1] + y), SKIN, 22), '手 ' + y);
    }
    const hand = rectPx(tex, arm.bottom);
    assert.ok(hand.every((c) => near(c, SKIN, 34) && c[1] > c[0] && c[1] > c[2]),
        '臂端面=手(绿, ×0.85 压暗)');
  }
  for (const leg of [R.legR, R.legL]) {
    for (const f of ['front', 'back', 'left', 'right']) {
      const r = leg[f]; /* 4×12 */
      for (let y = 0; y < r[3]; y++) {
        assert.ok(near(pxOf(tex, r[0], r[1] + y), STRIPE, 10) && near(pxOf(tex, r[0] + 2, r[1] + y), STRIPE, 10),
            '腿 ' + f + ' 第 0/2 列亮纹');
        assert.ok(near(pxOf(tex, r[0] + 1, r[1] + y), PANTS, 10) && near(pxOf(tex, r[0] + 3, r[1] + y), PANTS, 10),
            '腿 ' + f + ' 第 1/3 列裤底');
      }
    }
  }
  assert.ok(STRIPE[0] + STRIPE[1] + STRIPE[2] > PANTS[0] + PANTS[1] + PANTS[2], '亮纹比裤底亮(条纹读得出)');
});

/* ============ 荆棘仔逐像素 ============ */

test('D3 逐像素 · 荆棘仔的脸: 两只白点眼 2×2 + 弯弯笑嘴(两角上一行), 白色恰 8px(零尖牙)', () => {
  const tex = MobLookKit.textureBuffer('thornling');
  const R = MobLookKit.regions('thornling');
  const F = R.head.front; /* 核盒正面 12×6 */
  assert.deepStrictEqual(Array.from(F), [12, 12, 12, 6]);
  const at = (x, y) => pxOf(tex, F[0] + x, F[1] + y);
  for (const x0 of [2, 8]) {
    for (let y = 1; y <= 2; y++) {
      for (let x = x0; x < x0 + 2; x++) assert.ok(near(at(x, y), WHITE, 6), '白点眼 (' + x + ',' + y + ')');
    }
  }
  assert.ok(near(at(3, 3), SMILE, 6) && near(at(8, 3), SMILE, 6), '笑嘴两角(上一行)');
  for (let x = 4; x <= 7; x++) assert.ok(near(at(x, 4), SMILE, 6), '笑嘴底边 (' + x + ',4)');
  let white = 0; let smile = 0;
  for (const c of rectPx(tex, F)) {
    if (near(c, WHITE, 6)) white++;
    if (near(c, SMILE, 6)) smile++;
  }
  assert.strictEqual(white, 8, '脸区白色恰两眼 8px(无白牙/无第二对眼), 实得 ' + white);
  assert.strictEqual(smile, 6, '笑嘴恰 6px(两角 + 4 宽底边), 实得 ' + smile);
  /* 面板头像: 眼与嘴读得出(核盒 12×6 居中落 16×16 网: 偏移 x+2 y+5) */
  const fp = MobLookKit.facePixels('thornling');
  assert.ok(near(fp[(5 + 1) * 16 + 2 + 2], WHITE, 6) && near(fp[(5 + 4) * 16 + 2 + 5], SMILE, 6),
      '面板头像含白眼与笑嘴');
});

test('D3 逐像素 · 荆棘仔的身子: 橡叶色(= 图集 T_LEAVES 底色) · 自下而上由暗到亮 · 短枝钝口 · 叶脚带叶脉', () => {
  const tex = MobLookKit.textureBuffer('thornling');
  const R = MobLookKit.regions('thornling');
  const isOakLeaf = (c) => near(c, LEAF, 34) || near(c, [34, 96, 40], 20);
  const face = R.head.front;
  const coreSide = rectPx(tex, R.head.left).concat(rectPx(tex, R.head.back));
  assert.ok(coreSide.every(isOakLeaf), '核盒侧面/背面橡叶色(噪 0.08 + 深斑)');
  let leafy = 0;
  for (const c of rectPx(tex, face)) if (isOakLeaf(c)) leafy++;
  assert.strictEqual(leafy, 72 - 8 - 6, '脸区除眼嘴外全是橡叶色, 实得 ' + leafy);
  const lum = (pxs) => pxs.reduce((s, c) => s + c[0] + c[1] + c[2], 0) / pxs.length;
  const lBottom = lum(rectPx(tex, R.head5.front)); const lCore = lum(rectPx(tex, R.head.left));
  const lTop = lum(rectPx(tex, R.head3.front));
  assert.ok(lBottom < lCore && lCore < lTop, '球体感: 底 < 核 < 顶簇亮度 (' +
      lBottom.toFixed(0) + ' < ' + lCore.toFixed(0) + ' < ' + lTop.toFixed(0) + ')');
  /* 短枝: 六面树皮棕, 左右端面浅木色钝口 */
  for (const t of [R.head6, R.head7]) {
    for (const f of ['front', 'back', 'top', 'bottom']) {
      assert.ok(rectPx(tex, t[f]).every((c) => near(c, BARK, 2)), '短枝 ' + f + ' 树皮棕');
    }
    for (const f of ['left', 'right']) {
      assert.ok(rectPx(tex, t[f]).every((c) => near(c, CUT, 2)), '短枝端面 ' + f + ' 钝口浅木色');
    }
  }
  assert.ok(lum([CUT]) > lum([BARK]), '钝口比树皮亮(读作折枝不读作刺尖)');
  /* 叶脚: 茎深绿; 叶片橡叶族; 顶面一道亮叶脉 */
  for (const [stem, blade] of [[R.legL, R.legL2], [R.legR, R.legR2]]) {
    for (const f of Object.keys(stem)) {
      assert.ok(rectPx(tex, stem[f]).every((c) => c[1] > c[0] && c[1] > c[2]), '茎深绿 ' + f);
    }
    const vein = rectPx(tex, [blade.top[0] + 1, blade.top[1], 2, blade.top[3]]);
    assert.ok(vein.length === 10 && vein.every((c) => c[1] > 150 && c[1] > c[0] + 50), '叶脉亮绿 2×5');
    assert.ok(rectPx(tex, blade.front).every(isOakLeaf), '叶片前面橡叶族');
  }
});

/* ============ 儿童适性像素证 ============ */

test('D3 儿童适性: 两只怪全图零红色像素(无血/无红眼) · 困困僵尸脸无眼窝块 · 荆棘仔无尖牙(白色恰眼)', () => {
  for (const k of ['sleepy_zombie', 'thornling']) {
    const reds = redPixels(MobLookKit.textureBuffer(k));
    assert.strictEqual(reds.length, 0, k + ' 全图不得有红色像素(血腥/红眼), 实得 ' + reds.length);
  }
  const zt = MobLookKit.textureBuffer('sleepy_zombie');
  const zf = MobLookKit.regions('sleepy_zombie').head.front;
  /* 僵尸的 2×2 眼窝是 2 行深色; 困困僵尸深色只有 1 行高的线 → 任一列深色像素不连续 2 行 */
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 7; y++) {
      const a = pxOf(zt, zf[0] + x, zf[1] + y); const b = pxOf(zt, zf[0] + x, zf[1] + y + 1);
      assert.ok(!(near(a, DARK, 6) && near(b, DARK, 6)), '脸区 (' + x + ',' + y + ') 不得出现 2 行高眼窝块');
    }
  }
  const tt = MobLookKit.textureBuffer('thornling');
  const tf = MobLookKit.regions('thornling').head.front;
  let white = 0;
  for (const c of rectPx(tt, tf)) if (near(c, WHITE, 6)) white++;
  assert.strictEqual(white, 8, '荆棘仔脸区白色恰两眼(尖牙/獠牙会是嘴内白色块), 实得 ' + white);
  /* 数值侧同口径: 单击 < 半血 15(注册表行), 守门在 mob-registry.test; 此处只对档案所属怪复核 */
  assert.ok(MOB_TYPES.sleepy_zombie.dmg < 15 && MOB_TYPES.thornling.dmg < 15);
});
