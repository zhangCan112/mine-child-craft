'use strict';
/* 造型档案 (js/mob-look-kit.js + js/mob-look/*.js) 单测 — node --test
   运行: node --test test/mob-look.test.js
   纯逻辑面直测(界面即测试面): 注册表键集(文件名=声明键=白名单) ·
   基座→槽位换算(官方 px → 世界单位, z 镜像成 +Z) · UV 区域公式 ·
   贴图布局合法性(不出界/无部分重叠) · 贴图全覆盖(用到的区域必画) ·
   几何 UV 落点(逐顶点采样必涂, 模型黑缝回归) ·
   同 type 两次绘制逐字节一致 · 头像裁切。渲染段经 boot 冒烟
   (UV 落点以最小 THREE 桩在 Node 直测, 其余渲染行为不在此面)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const LOOK_DIR = path.join(ROOT, 'js', 'mob-look');
const MobLookKit = require('../js/mob-look-kit.js');
const {MOB_TYPES} = require('../js/mob-registry.js');

/* 经典脚本复刻: look 文件在共享词法环境里对 MobLookKit 声明(与浏览器同构) */
const lookFiles = fs.readdirSync(LOOK_DIR).filter((f) => f.endsWith('.js')).sort();
function declareAll(kit) {
  const ctx = vm.createContext({MobLookKit: kit});
  for (const f of lookFiles) {
    vm.runInContext(fs.readFileSync(path.join(LOOK_DIR, f), 'utf8'), ctx, {filename: f});
  }
}
declareAll(MobLookKit);

/* T-NPC-01 白名单改源: 键集口径从「等式」放宽为「超集 + 前缀域」——
   存量键集(= MOB_TYPES 全怪除 mix 伪类型 + player) ⊆ keys(注册表加怪
   漏档案仍红); 非 MOB_TYPES 键必 town_ 前缀(氛围 NPC 走 mob-look 共享
   管线但不入战斗注册表, 防私生怪)。T-NPC-03 白名单改源收口: town 键
   ∈ 镇民注册表键集(消费端断言, conventions §1.2 -registry; 注册表
   缺席=红期明确中文错) */
const MIGRATED = Object.keys(MOB_TYPES).filter((k) => k !== 'mix')
    .concat(['player']).sort();

const REG_REL = 'js/town-npc-registry.js';

/* T-FOR-07 白名单扩规则: 变体键 <base>-<variant>(首个 '-' 前为名内基座,
   基座 ∈ MOB_TYPES)放行, 但声明必须带 from 且与名内基座一致——变体不是
   新怪种(m.type/cfg/掉落/AI 不变, 造型归变体档案的「基于谁+补丁」)。
   基座不在 MOB_TYPES 的连字符键不走变体放行, 仍按 town_ 规则拒私生怪。 */
function variantBaseOf(k, mobTypes) {
  const i = k.indexOf('-');
  if (i <= 0) return null;
  const base = k.slice(0, i);
  return base in mobTypes ? base : null;
}

/* 白名单判据单源: 返回中文缺陷文案, 合法返 null(主循环与隔离 kit 哨兵共用) */
function lookKeyDefect(k, kit, mobTypes, townKeys) {
  if (k === 'player' || k in mobTypes) return null;
  const base = variantBaseOf(k, mobTypes);
  if (base) {
    const def = kit.defOf(k);
    if (!def) return '变体键 ' + k + ' 无声明档案';
    if (def.from !== base) {
      return '变体键 ' + k + ' 必须声明 from: \'' + base + '\'(T-FOR-07: 变体档案记「基于谁+补丁」)';
    }
    return null;
  }
  if (!k.startsWith('town_')) {
    return '造型键 ' + k + ' 不在 MOB_TYPES 且无 town_ 前缀(拼错/私生怪)';
  }
  if (!townKeys.includes(k)) {
    return 'town 造型键 ' + k + ' 不在 TOWN_NPCS 注册表键集(T-NPC-03 白名单改源: 私生 look 即红)';
  }
  return null;
}

/* 隔离 kit(模块缓存换新, 确定性测试同款手法): 白名单哨兵不污染共享 kit */
function freshKit() {
  delete require.cache[require.resolve('../js/mob-look-kit.js')];
  return require('../js/mob-look-kit.js');
}

/* T-NPC-03 消费端供源: 注册表键集从 js/town-npc-registry.js 读(唯一权威),
   本测试只消费不复制——私生 town look(有档案无注册行)在此即红。
   TOWN_NPCS 是纯数据, 裸沙盒装载即可读(校验在 townNpcRegistry 调用期)。 */
function regTownKeys() {
  const regPath = path.join(ROOT, REG_REL);
  if (!fs.existsSync(regPath)) {
    throw new Error('装载链缺少 ' + REG_REL + '(T-NPC-03 红期: 注册表未落实现)');
  }
  const ctx = vm.createContext({console: {log() {}, warn() {}, error() {}}});
  vm.runInContext(fs.readFileSync(regPath, 'utf8'), ctx, {filename: REG_REL});
  return vm.runInContext('TOWN_NPCS.map((r) => r.key)', ctx);
}

/* ============ 测试 ============ */

test('造型档案: 注册表 — 文件名=声明键 · 存量键集 ⊆ keys · town 键 ∈ 镇民注册表键集 · 变体键放行须声明 from(T-FOR-07)', () => {
  const townRegKeys = regTownKeys();
  for (const f of lookFiles) {
    const key = path.basename(f, '.js');
    assert.ok(MobLookKit.has(key), f + ' 应声明与文件名同键的造型');
    const base = variantBaseOf(key, MOB_TYPES);
    if (base) {
      const def = MobLookKit.defOf(key);
      assert.ok(def && def.from === base,
          f + ' 是变体档案名(<base>-<variant>), 必须声明 from: \'' + base + '\'(T-FOR-07)');
    }
  }
  const keys = MobLookKit.keys();
  for (const need of MIGRATED) {
    assert.ok(keys.includes(need), '存量造型键缺档案: ' + need + '(注册表加怪必须配 look 文件)');
  }
  for (const k of keys) {
    const look = MobLookKit.textureBuffer(k) && k; /* 顺带触发下面覆盖测试的入口 */
    assert.ok(look, k + ' 应可绘制');
    const defect = lookKeyDefect(k, MobLookKit, MOB_TYPES, townRegKeys);
    assert.strictEqual(defect, null, k + ' ' + defect);
  }
  /* T-FOR-07 变体键规则哨兵(隔离 kit, 共享 kit 不受扰): 放行与强制两态 */
  const kit2 = freshKit();
  const mkPatch = () => ({
    patch(g, R) {
      g.px(R.head.front[0], R.head.front[1], [255, 0, 96]);
    },
  });
  kit2.declare('zombie-rogue', {from: 'zombie', tex: mkPatch()});
  assert.strictEqual(lookKeyDefect('zombie-rogue', kit2, MOB_TYPES, townRegKeys), null,
      '变体键 <base>-<variant> 且声明 from 应放行(T-FOR-07), 实得缺陷: ' +
      lookKeyDefect('zombie-rogue', kit2, MOB_TYPES, townRegKeys));
  kit2.declare('zombie-liar', {tex: mkPatch()});
  assert.ok(lookKeyDefect('zombie-liar', kit2, MOB_TYPES, townRegKeys),
      '变体键缺 from 声明必红(T-FOR-07: 变体档案必须记「基于谁」)');
  kit2.declare('zombie-fake', {from: 'husk', tex: mkPatch()});
  assert.ok(lookKeyDefect('zombie-fake', kit2, MOB_TYPES, townRegKeys),
      '变体键 from 与名内基座不符必红(T-FOR-07)');
  assert.ok(lookKeyDefect('nope-rogue', kit2, MOB_TYPES, townRegKeys),
      '基座不在 MOB_TYPES 的连字符键不走变体放行(仍按 town_ 规则拒私生怪)');
});

test('造型档案: 人形基座换算 — 官方 px → 世界单位(+Z 镜像), 官方等比尺寸', () => {
  const rig = MobLookKit.rig('zombie');
  assert.deepStrictEqual(rig.slots.head.joint, [0, 1.5, 0], '头枢轴 24px = 1.5 格');
  assert.deepStrictEqual(rig.slots.armR.joint, [-5/16, 22/16, 0], '右肩枢轴官方 [−5,22,0]px');
  const arm = rig.slots.armR.boxes[0];
  assert.ok(Math.abs(arm.w - 0.25) < 1e-9 && Math.abs(arm.h - 0.75) < 1e-9,
      '官方臂 4×12×4px = 0.25×0.75×0.25 格');
  const headBox = rig.slots.head.boxes[0];
  assert.ok(Math.abs(headBox.w - 0.5) < 1e-9 && Math.abs(headBox.h - 0.5) < 1e-9,
      '官方头 8×8×8px = 0.5 格(脸画在贴图正面, 不再拼眼嘴盒)');
  assert.strictEqual(rig.armStyle, 'zombie', 'armStyle 透传(gait 僵尸式双臂前伸)');
  assert.strictEqual(rig.slots.legL.cubes.length, 1, '人形基座每槽一盒');
});

test('造型档案: 细骨基座 — 四肢 2×12×2 · 追加骨(骷髅弓)进 armL 第二盒', () => {
  const rig = MobLookKit.rig('skeleton');
  const arm = rig.slots.armR.boxes[0];
  assert.ok(Math.abs(arm.w - 2/16) < 1e-9, '细骨臂宽 2px');
  assert.strictEqual(rig.slots.armL.cubes.length, 2, 'armL = 基座臂 + 追加弓');
  assert.strictEqual(rig.weaponArm, 'armL', '挥击手=持械手(弓在左臂)');
  assert.strictEqual(rig.armStyle, 'archer', '弓手步态');
});

test('造型档案: 自有骨架 — 苦力怕无臂四腿 · 蜘蛛八腿独立骨两段折线与前置头', () => {
  const cr = MobLookKit.rig('creeper');
  assert.ok(!cr.slots.armL && !cr.slots.armR, '苦力怕无臂(官方)');
  assert.strictEqual(cr.slots.legL.cubes.length, 2, '对角腿成对进 legL');
  const leg = cr.slots.legL.boxes[0];
  assert.ok(Math.abs(leg.h - 6/16) < 1e-9, '官方短腿 6px');
  const sp = MobLookKit.rig('spider');
  for (const i of [1, 2, 3, 4]) {
    assert.strictEqual(sp.slots['legL' + i].cubes.length, 2, '蜘蛛左' + i + '腿两段(股+胫)');
    assert.strictEqual(sp.slots['legR' + i].cubes.length, 2, '蜘蛛右' + i + '腿两段');
  }
  const femur = sp.slots.legL1.boxes[0];
  assert.ok(Math.abs(femur.w - 8/16) < 1e-9 && Math.abs(femur.h - 2/16) < 1e-9,
      '官方腿截面 2px, 段长 8px(16 长杆拆两段折线)');
  assert.ok(femur.rz > 0 && sp.slots.legR1.boxes[0].rz < 0,
      '左腿 rz 下斜 · 右腿反号(折线左右镜像)');
  assert.ok(femur.ry < 0 && sp.slots.legL4.boxes[0].ry > 0 &&
      sp.slots.legR1.boxes[0].ry > 0,
  '放射分布: 后腿朝后外 · 前腿朝前外 · 右腿反号(官方 Java 版扇形, 镜像后符号)');
  assert.ok(Math.abs(sp.slots.legL2.boxes[0].ry) < Math.abs(femur.ry),
      '中腿放射角小于前后腿(扇形过渡)');
  const zs = [1, 2, 3, 4].map((i) => sp.slots['legL' + i].joint[2]);
  assert.strictEqual(new Set(zs).size, 4, '四腿 pivot z 扇形交错(官方 2/1/0/−1)');
  assert.ok(sp.slots.head.boxes[0].z > 0, '头在 +Z 前侧(官方 −11px 前置镜像)');
});

test('造型档案: 票②基座扩展 — 灾厄基座 · 宽头参数 · 翼槽 axis · scale 变体', () => {
  const vd = MobLookKit.rig('vindicator');
  const head = vd.slots.head.boxes[0];
  assert.ok(Math.abs(head.h - 10/16) < 1e-9, '灾厄头高官方 10px');
  assert.strictEqual(vd.slots.head.cubes.length, 2, '头+鼻追加骨(官方立体鼻)');
  assert.strictEqual(vd.slots.root.cubes.length, 2, '身+长袍 overlay(inflate 0.5)');
  const pg = MobLookKit.rig('piglin');
  assert.ok(Math.abs(pg.slots.head.boxes[0].w - 10/16) < 1e-9, '猪灵宽头 10px(headW 参数)');
  const ch = MobLookKit.rig('chicken');
  assert.strictEqual(ch.slots.wingL.axis, 'z', '自有翼骨 axis 透传(扇翅)');
  assert.strictEqual(ch.slots.wingL.cubes.length, 1, '翼骨一盒');
  const ws = MobLookKit.rig('wither_skeleton');
  const wsArm = ws.slots.armR.boxes[0];
  assert.ok(Math.abs(wsArm.h - 12*1.2/16) < 1e-9, '凋灵骷髅 scale 1.2(官方 2×12×2×1.2)');
  const cs = MobLookKit.rig('cave_spider');
  assert.ok(Math.abs(cs.slots.legL1.boxes[0].w - 8*0.7/16) < 1e-9, '洞穴蜘蛛 scale 0.7(蜘蛛骨×0.7)');
});

test('造型档案: UV 区域公式 — 玩家布局(官方 64×64 ×2 落位, T-W10 重锚) · 羊毛独立骨', () => {
  const R = MobLookKit.regions('player');
  assert.deepStrictEqual(R.head.front, [16, 16, 16, 16],
      '头正面官方布局 ×2(SK-2 交付密度; 1× 官方 [8,8] 之倍, T-W10 布局断言随改)');
  assert.deepStrictEqual(R.armL.front, [72, 104, 8, 24],
      '左臂独立区 [32,48] 布局 ×2(T-W10 重锚)');
  const S = MobLookKit.regions('sheep');
  assert.ok(S.woolBody && S.woolHead, '羊毛独立骨 = 身/头各一盒(woolBody/woolHead, 剪毛可整骨隐藏)');
  assert.deepStrictEqual(S.woolBody.front, [16, 56, 8, 6], '羊毛身区(自配布局)');
});

test('造型档案: 贴图布局合法性 — 六面矩形不出界 · 不同盒无部分重叠(共区合法)', () => {
  for (const type of MobLookKit.keys()) {
    const tex = MobLookKit.textureBuffer(type);
    const R = MobLookKit.regions(type);
    const rects = [];
    for (const part of Object.keys(R)) {
      for (const face of Object.keys(R[part])) rects.push([type, part, face, R[part][face]]);
    }
    for (const [type2, part, face, r] of rects) {
      /* T-NPC-02 票面授权改源: 出界判据按 texDims 的 w/h(原 tex.size=w 兼容读,
         v 轴按 64 对 64×80 的 town_g01 假红); 方形造型 w==h==size 行为零漂移 */
      assert.ok(r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= tex.w && r[1] + r[3] <= tex.h,
          type2 + ' ' + part + '.' + face + ' 出界: ' + JSON.stringify(r));
    }
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i][3]; const b = rects[j][3];
        const same = a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
        if (same) continue; /* 整份共区(蜘蛛八腿段)是声明过的共享, 合法 */
        const ox = Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]));
        const oy = Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
        assert.ok(ox === 0 || oy === 0,
            rects[i][0] + ' ' + rects[i][1] + '.' + rects[i][2] +
            ' 与 ' + rects[j][1] + '.' + rects[j][2] + ' 部分重叠');
      }
    }
  }
});

test('造型档案: 贴图全覆盖 — 用到的六面区域逐像素必画(alpha=255)', () => {
  for (const type of MobLookKit.keys()) {
    const tex = MobLookKit.textureBuffer(type);
    const R = MobLookKit.regions(type);
    for (const part of Object.keys(R)) {
      for (const face of Object.keys(R[part])) {
        const r = R[part][face];
        for (let y = 0; y < r[3]; y++) {
          for (let x = 0; x < r[2]; x++) {
            /* T-NPC-02 票面授权改源: 缓冲行距按 w(原 tex.size 兼容读) */
            const o = ((r[1] + y) * tex.w + (r[0] + x)) * 4;
            assert.strictEqual(tex.buf[o + 3], 255,
                type + ' ' + part + '.' + face + ' 有未画像素(贴图缺角=模型黑洞)');
          }
        }
      }
    }
  }
});

test('造型档案: 头像裁切 — 16×16 网居中 · 中心像素非空且对色', () => {
  const z = MobLookKit.facePixels('zombie');
  assert.strictEqual(z.length, 256, '16×16 网');
  const c = z[8 * 16 + 8];
  assert.ok(c && c[1] > c[0] && c[1] > c[2], '僵尸脸中心应为绿系(g 通道最大)');
  const s = MobLookKit.facePixels('sheep');
  const sc = s[8 * 16 + 8];
  assert.ok(sc, '羊脸中心非空(6×6 头区居中放置)');
  assert.strictEqual(MobLookKit.facePixels('mix'), null, 'mix 伪类型无档案返 null(face 走手绘兜底)');
});

test('造型档案: 碎块色声明 — mobs.js debrisColor 的唯一权威', () => {
  assert.strictEqual(MobLookKit.debrisOf('zombie'), 0x5e9440, '僵尸碎块色(配色锚延续)');
  assert.strictEqual(MobLookKit.debrisOf('golem'), 0xcdd0d8, '铁傀儡碎块色(配色锚延续)');
  assert.strictEqual(MobLookKit.debrisOf('mix'), null, 'mix 伪类型无声明返 null(回落内联表)');
});

test('造型档案: 确定性 — 同 type 两次声明+绘制逐字节一致(种子化)', () => {
  const first = MobLookKit.textureBuffer('creeper').buf.slice();
  delete require.cache[require.resolve('../js/mob-look-kit.js')];
  const kit2 = require('../js/mob-look-kit.js');
  const ctx2 = vm.createContext({MobLookKit: kit2});
  for (const f of lookFiles) {
    vm.runInContext(fs.readFileSync(path.join(LOOK_DIR, f), 'utf8'), ctx2, {filename: f});
  }
  assert.deepStrictEqual(Array.from(kit2.textureBuffer('creeper').buf), Array.from(first),
      '重进世界观感逐像素一致(程序生成存档口径)');
});

test('造型档案: 贴图缓冲返回形状 — 键集恰 {w,h,buf}(size=w 兼容字段退役 T-NPC-06 F3)', () => {
  /* 红→绿: textureBuffer 曾带 size:w 兼容读法, 对 64×80 的 town_g01 它是
     错误行距(w 冒充整幅宽, 未来读者信它是坑); T-NPC-02 三循环已全改
     w/h 读法(改源即证零读者), 兼容字段退役, 返回形状收口恰三键。
     样本覆盖方形存量(zombie/player)、非方形(town_g01 64×80)、小画布(town_a03)。 */
  for (const type of ['zombie', 'player', 'town_g01', 'town_a03']) {
    assert.deepStrictEqual(Object.keys(MobLookKit.textureBuffer(type)).sort(),
        ['buf', 'h', 'w'],
        type + ' textureBuffer 返回键集恰 {w,h,buf}(size 字段对非方形画布是错误行距)');
  }
});

/* ---- 几何 UV 桩: 只到 slotGeo/puppet 需要的形状(真渲染由 boot 冒烟) ----
   黑缝回归背景: UV 曾用枢轴系坐标且端点压矩形外缘, 顶点采到未涂间隙
   → 模型部件整片纯黑(玩家胳膊/头/左脚案); 覆盖测试只保证矩形涂满,
   本测试保证几何 UV 真的落在涂过的纹素上 */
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
  return {
    BoxGeometry, BufferGeometry, Float32BufferAttribute: Float32Array,
    Group: class {
      constructor() {
        this.children = []; this.position = {fromArray() {}};
      } add(o) {
        this.children.push(o);
      }
    },
    Mesh: class {
      constructor(geo) {
        this.geometry = geo;
      }
    },
    CanvasTexture: class {}, MeshLambertMaterial: class {},
  };
}

test('造型档案: 几何 UV 落点 — 逐顶点采样已涂纹素(模型黑缝回归)', () => {
  const prevThree = global.THREE; const prevDoc = global.document;
  global.THREE = stubThree();
  global.document = {createElement: () => ({getContext: () => ({
    createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), putImageData() {},
  })})};
  try {
    const check = (label, geo, tex, cubes) => {
      const uvs = geo.uv;
      assert.ok(uvs && uvs.length, label + ' 应产 UV');
      /* 退化面豁免: 平面装饰件(d/w/h=0)的零面积面从不栅格化, 贴图侧
         本就无纹素可采; 只查会真正上屏的面。面序 = 桩的 +X,-X,+Y,-Y,+Z,-Z */
      for (let i = 0; i < uvs.length / 2; i++) {
        const c = cubes[Math.floor(i / 24)]; const face = Math.floor((i % 24) / 4);
        const degFace = (face < 2 && (c.size[2] === 0 || c.size[1] === 0)) ||
            (face >= 2 && face < 4 && (c.size[0] === 0 || c.size[2] === 0)) ||
            (face >= 4 && (c.size[0] === 0 || c.size[1] === 0));
        if (degFace) continue;
        /* NearestFilter 语义: texel = floor(uv * dims), 两轴各自越界即黑缝。
           T-NPC-02 票面授权改源: 按 texDims 的 w/h 读(原 floor(v*size) 对
           64×80 采样读错纹素假绿); 方形造型 w==h==size 行为零漂移 */
        const x = Math.floor(uvs[i * 2] * tex.w);
        const y = Math.floor((1 - uvs[i * 2 + 1]) * tex.h);
        assert.ok(x >= 0 && y >= 0 && x < tex.w && y < tex.h,
            label + ' UV 出贴图: (' + uvs[i * 2] + ',' + uvs[i * 2 + 1] + ')');
        assert.strictEqual(tex.buf[(y * tex.w + x) * 4 + 3], 255,
            label + ' 顶点#' + i + ' 采到未涂纹素(' + x + ',' + y + ') = 模型黑缝');
      }
    };
    for (const type of MobLookKit.keys()) {
      const tex = MobLookKit.textureBuffer(type);
      if (type === 'player') continue; /* 玩家走下方傀儡路径(−Z) */
      const rig = MobLookKit.rig(type);
      for (const name of Object.keys(rig.slots)) {
        check(type + '.' + name, MobLookKit.slotGeoOf(type, rig.slots[name]), tex,
            rig.slots[name].cubes);
      }
    }
    const p = MobLookKit.puppet('player'); /* 傀儡 −Z 原生路径 */
    const ptex = MobLookKit.textureBuffer('player');
    for (const [name, g] of Object.entries(p.bones)) {
      if (name === 'root') continue; /* 傀儡根组非网格 */
      if (g.geometry) {
        check('player.' + name, g.geometry, ptex,
            MobLookKit.rig('player').slots[name === 'body' ? 'root' : name].cubes);
      }
    }
  } finally {
    global.THREE = prevThree; global.document = prevDoc;
  }
});

/* ============ 玩家翼骨(T-G03 形象层, UI spec §6.1 甲案/§6.2 几何表/§6.3 贴图) ============ */

test('造型档案: 玩家翼骨甲案 — wingL/wingR 语义翼槽·官方 pivot·三盒规格·双翼共区', () => {
  const S = MobLookKit.rig('player').slots;
  assert.ok(S.wingL && S.wingR,
      '玩家档应加 wingL/wingR 两骨(甲案: 档案加骨=Avatar+纸娃娃双端免费, UI spec §6.1)');
  for (const [k, sx] of [['wingL', 3], ['wingR', -3]]) {
    const j = S[k].joint;
    assert.ok(Math.abs(j[0] - sx / 16) < 1e-9,
        k + ' 枢轴 x=±3px(体宽 8px 的 ±3, 肩胛位; UI spec §6.2)');
    assert.ok(Math.abs(j[1] - 26 / 16) < 1e-9, k + ' 枢轴 y=26px(肩胛上后方)');
    assert.ok(Math.abs(Math.abs(j[2]) - 3 / 16) < 1e-9,
        k + ' 枢轴 |z|=3px(背平面 z=2 外留 1px 转轴隙; rig 镜像 z 取负属口径)');
    assert.strictEqual(S[k].axis, 'z',
        k + ' 语义翼槽 axis z(dragon/phantom/vex/chicken 四怪同款)');
    assert.strictEqual(S[k].cubes.length, 3,
        k + ' 恰三盒: 骨杆+膜+翼尖(单层, 不做叠影/双翼)');
    const dims = S[k].cubes.map((c) => c.size.slice().sort((a, b) => a - b).join(',')).sort();
    assert.deepStrictEqual(dims, ['1,1,1', '1,1,12', '1,10,12'],
        k + ' 盒规格: 骨杆 1×12×1 · 膜平面盒 12×10×1 · 翼尖粒 1×1×1' +
        '(排序比: 轴向排布/收拢摆位归实现, 尺寸照 §6.2 几何表)');
  }
  /* 双翼共区镜像: wingR 与 wingL 共用同一 UV 区(dragon wingR 共区先例, §6.3) */
  const uvOf = (s) => s.cubes.map((c) => c.uv.join(',')).sort();
  assert.deepStrictEqual(uvOf(S.wingR), uvOf(S.wingL), '双翼共区(贴图单份, 镜像渲染)');
  /* 收拢烘焙=过渡姿态(UI spec v1.2 §6.2, 2026-11-16): neutral(rotation 0)
     仅作 0.25s 展/收过渡的起止姿态, 静止不可见——v1.1 外张预角 ry=±18°
     已随 v1.2 撤销(静止不可见后无观感收益); 三盒零 ry 字段=刚体无基偏,
     过渡首/末帧即收拢竖板(凸出 ≈12px 只在过渡帧短暂存在, 不设走查判据) */
  for (const k of ['wingL', 'wingR']) {
    assert.ok(S[k].cubes.every((c) => !c.ry),
        k + ' 三盒零 ry(v1.2 预角撤销——过渡姿态无基偏, 显隐调度归 Avatar 四态机)');
  }
});

test('造型档案: 玩家翼贴图 — 五色同源色族·金辐条/膜主/暗折线俱现·翼尖金粒·方形存量档(64/128/256)', () => {
  const tex = MobLookKit.textureBuffer('player');
  assert.ok(tex.w === tex.h && (tex.w === 64 || tex.w === 128 || tex.w === 256),
      '翼区落既有方形画布留白带(64×64 优先; 放不下升 128 档, 五档先例; §6.1;' +
      ' T-W10 SK-2 密度 ×2 升 256 档, 翼区 A4 同密度重排)');
  const R = MobLookKit.regions('player');
  const wingParts = Object.keys(R).filter((k) => k.startsWith('wing'));
  assert.ok(wingParts.length >= 2, '翼骨六面区应入 regions(wingL/wingR 系)');
  /* UI spec §5.1/§6.3 色板(测试持独立真值, 防两处实现漂移):
     金骨主/金高光/膜亮缘/膜主/暗折线 —— 翼贴图不引第二色源 */
  const PAL = [[0xe9, 0xb1, 0x15], [0xfd, 0xff, 0x76], [0xd0, 0x8a, 0x5a],
    [0xb0, 0x55, 0x3a], [0x8a, 0x40, 0x28]];
  const near = (c, p) =>
    Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) <= 32;
  const pxOf = (part) => {
    const out = [];
    for (const face of Object.values(R[part])) {
      for (let y = 0; y < face[3]; y++) {
        for (let x = 0; x < face[2]; x++) {
          const o = ((face[1] + y) * tex.w + face[0] + x) * 4;
          out.push([tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]]);
        }
      }
    }
    return out;
  };
  const all = [];
  for (const part of wingParts) all.push(...pxOf(part));
  assert.ok(all.every((c) => PAL.some((p) => near(c, p))),
      '翼区全部像素 ∈ 五色邻域(噪底 0.04~0.05 + 明暗派生容差; 不引第二色源)');
  assert.ok(all.some((c) => near(c, PAL[0])), '金骨主色族出现(骨杆/辐条/前缘描边)');
  assert.ok(all.some((c) => near(c, PAL[3])), '膜主色族出现(暖红棕膜身)');
  assert.ok(all.some((c) => near(c, PAL[4])), '暗折线色族出现(近后缘收拢褶皱暗示)');
  /* 膜面图案: 膜盒(排序尺寸 1,10,12)自身区里金辐条与膜身同现(§6.3 扇形辐条) */
  const S = MobLookKit.rig('player').slots;
  const memIdx = S.wingL.cubes.findIndex((c) =>
    c.size.slice().sort((a, b) => a - b).join(',') === '1,10,12');
  assert.ok(memIdx >= 0, '应能按尺寸认出膜盒');
  const mem = pxOf('wingL' + (memIdx ? memIdx + 1 : ''));
  assert.ok(mem.some((c) => near(c, PAL[0])), '膜面有金辐条/前缘描边(金主色)');
  assert.ok(mem.some((c) => near(c, PAL[3])), '膜面有暖红棕膜身');
  /* 翼尖粒: 1×1×1 盒六面区 ≈ 金高光 #fdff76(§6.2 翼尖金粒) */
  const tipIdx = S.wingL.cubes.findIndex((c) => c.size.every((v) => v === 1));
  assert.ok(tipIdx >= 0, '应有 1×1×1 翼尖粒');
  const tip = pxOf('wingL' + (tipIdx ? tipIdx + 1 : ''));
  assert.ok(tip.every((c) => near(c, PAL[1])),
      '翼尖粒=金高光 #fdff76 点缀, 实得 ' + JSON.stringify(tip[0]));
});
