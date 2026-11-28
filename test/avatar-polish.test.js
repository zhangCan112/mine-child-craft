'use strict';
/* Avatar 动作轻润饰单测(T-W11, D5-c AN-1) — node --test
   运行: node --test test/avatar-polish.test.js
   规格: docs/design/world-tuning-player-detail-visual-spec.md D5 定稿 v1.0
   §4.3 六条 · §5 纸娃娃共存规则 · §6 PD-A1–PD-A5 · 表 SLOT PD_* 十一槽 · §9.3 A5。
   红相结构: 槽值块(config PD_ANIM) + 六条润饰行为红(①起伏②前倾③步幅④落地
   缓冲⑤张望+镜片反光⑥官方摆幅比) + 快照隔离红(WA-9/PD-A4) + PD-A5 不变项
   守卫(腾空姿态/飞行摆腿/步频公式/挥击/装备下沉/受击闪红——与现状逐式一致,
   基线即绿, 润饰不得破坏)。
   镜片反光纹素的播种口径: 基线皮肤是旧造型(T-W9 重画未并, 无墨镜)——测试在
   载入形象层【之前】向 kit 贴图缓冲播种微光色 G=[104,100,108](模拟 T-W9 落地
   后的 D5 2× 脸区常态, 差异纹素坐标权威 = d5-skin/maps-2x.txt「常态层 x=3 与
   x=11, 层内行 4」), 并在头正面 rect 之外(身正面/象耳区)播种对照一枚——反光
   扫描越出脸区即踩中对照枚。播种先于载入 = 快照语义(形象层载入时刻拍快照)。
   装具: conventions §7.1(THREE/document 桩挂宿主 global 共享实例, 真 MobLookKit
   闭包经宿主解析; yaw/pitch/onGround/flyMode 经 accessor 全局透传宿主可变句柄)
   ——document 桩只产 canvas 录制体(putImageData 记账), 非 DOM 元素工厂(§7.2
   扫描面不涉)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

/* ---- 微光色与反光终色(§9.3 A5 / d5-skin palette.md G→W) ---- */
const GLINT_G = [104, 100, 108]; // 常态微光点
const GLINT_W = [246, 244, 240]; // 反光态提白

/* ---- THREE 桩: 与 avatar.test.js stubThree 同形(§7.1 铁律 3), 两处增强:
   ① MeshLambertMaterial.color 的 copy/lerp 计数(_colorOps)——受击闪红的
   观察面(谁的颜色被改=隔离断言的落点); ② CanvasTexture 记住宿主画布。 */
function stubThree() {
  const rotX = (x, y, z, a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  const rotY = (x, y, z, a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
  const rotZ = (x, y, z, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a), z];
  const mkNode = () => ({
    children: [], visible: true, rotation: {x: 0, y: 0, z: 0},
    position: {x: 0, y: 0, z: 0, fromArray() {}, set() {}},
    scale: {setScalar() {}},
    add(o) {
      this.children.push(o);
    },
    remove(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) this.children.splice(i, 1);
    },
  });
  return {
    BoxGeometry: class {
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
                fnz * w / 2 + a * g1[2] + b * g2[2]);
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
    },
    BufferGeometry: class {
      setAttribute(k, v) {
        this[k] = v;
      }
      setIndex(i) {
        this.index = i;
      }
    },
    Float32BufferAttribute: Float32Array,
    Group: class extends Object {
      constructor() {
        super();
        Object.assign(this, mkNode());
      }
    },
    Mesh: class {
      constructor(geo, mat) {
        this.geometry = geo; this.material = mat;
        Object.assign(this, mkNode());
      }
    },
    MeshLambertMaterial: class {
      constructor(o) {
        this.o = o || {};
        this._colorOps = 0;
        const self = this;
        this.color = {
          clone: () => ({copy() {}, lerp() {}}), // base 快照不计操作
          copy() {
            self._colorOps += 1;
            return self.color;
          },
          lerp() {
            self._colorOps += 1;
            return self.color;
          },
        };
      }
      dispose() {}
    },
    CanvasTexture: class {
      constructor(cv) {
        this.canvas = cv;
        this.needsUpdate = false;
      }
    },
    Color: class {
      copy() {
        return this;
      }
      lerp() {
        return this;
      }
      clone() {
        return this;
      }
    },
  };
}

/* ---- document 桩: canvas 录制体(putImageData 记账到 __puts, 宿主域直读) ----
   kit material() 与形象层私有快照画布都走 document.createElement('canvas') +
   createImageData/putImageData——录制体让测试在宿主域逐像素核对两份画布的
   镜位纹素(隔离断言的观察面), 不 reach 生产内部状态。 */
function stubDocument(canvases) {
  return {
    createElement: (tag) => {
      const puts = [];
      const canvas = {
        tag, width: 0, height: 0,
        getContext: () => ({
          createImageData: (w, h) => ({width: w, height: h,
            data: new Uint8ClampedArray(w * h * 4)}),
          putImageData: (img) => {
            puts.push(img);
          },
        }),
        __puts: puts, // 测试观察面: 每次 putImageData 的 ImageData 引用
      };
      canvases.push(canvas);
      return canvas;
    },
  };
}

/* ---- 环境与装载 ---- */
function withStubs(fn) {
  const prev = {THREE: global.THREE, document: global.document};
  const canvases = [];
  global.THREE = stubThree();
  global.document = stubDocument(canvases);
  try {
    fn(canvases);
  } finally {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete global[k]; else global[k] = prev[k];
    }
  }
}

/* 槽值真值(测试自持的独立源 = 规格 §4.3/表 SLOT 出样值, 非 config 透读——
   行为断言与常量声明两处独立互证) */
const SLOTS = {
  bobWalk: 0.03125, bobSprint: 0.05,
  leanWalk: 0.025, leanSprint: 0.10,
  strideLeg: 1.15, strideArm: 1.30, strideSpread: 0.10,
  landDip: 0.0625, landTime: 0.26, landArm: 0.30, landLeg: 0.25,
  idleDelay: 2.5, lookYaw: 0.17, lookPitch: 0.07,
  lookGapMin: 2.5, lookGapMax: 5,
  blinkGapMin: 2.5, blinkGapMax: 6, blinkDur: 0.13,
};
const mkPdAnimBlock = () => ({
  PD_BOB_WALK: SLOTS.bobWalk, PD_BOB_SPRINT: SLOTS.bobSprint,
  PD_LEAN_WALK: SLOTS.leanWalk, PD_LEAN_SPRINT: SLOTS.leanSprint,
  PD_SPRINT_STRIDE: {leg: SLOTS.strideLeg, arm: SLOTS.strideArm,
    spread: SLOTS.strideSpread},
  PD_LAND_DIP: SLOTS.landDip, PD_LAND_TIME: SLOTS.landTime,
  PD_LAND_ARM: SLOTS.landArm, PD_LAND_LEG: SLOTS.landLeg,
  PD_IDLE_DELAY: SLOTS.idleDelay,
  PD_LOOK_YAW: SLOTS.lookYaw, PD_LOOK_PITCH: SLOTS.lookPitch,
  PD_LOOK_GAP: {min: SLOTS.lookGapMin, max: SLOTS.lookGapMax},
  PD_BLINK: {gapMin: SLOTS.blinkGapMin, gapMax: SLOTS.blinkGapMax,
    dur: SLOTS.blinkDur},
});

function loadAvatar(opts) {
  const o = opts || {};
  /* kit 单例逐测重置: bufCache/matCache 是模块级缓存, 跨测共享会把上一测的
     播种/画布记账带进下一测——清缓存重取, 档案贴图确定性重画(种子化)内容不变 */
  const kitPath = require.resolve('../js/mob-look-kit.js');
  delete require.cache[kitPath];
  const realKit = require(kitPath);
  const ctxLook = vm.createContext({MobLookKit: realKit});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/mob-look/player.js'), 'utf8'),
      ctxLook, {filename: 'player.js'});
  if (o.beforeLoad) o.beforeLoad(realKit); // 播种等前置(先于形象层快照)
  let playerPuppet = null;
  const spyKit = {...realKit, puppet: (t) => {
    const p = realKit.puppet(t);
    if (t === 'player') playerPuppet = p;
    return p;
  }};
  /* 可变状态句柄(宿主逐帧改写; 原始值全局经 accessor 透传——vm contextify
     对原始值按值拷贝, 直传会读不到宿主改写) */
  const state = {
    pos: {x: 0, y: 0, z: 0}, vel: {x: 0, y: 0, z: 0},
    yaw: 0, pitch: 0, onGround: true, flyMode: false,
  };
  const PLAYER = {
    speed: 4.317, sprint: 5.612, modelScale: 1,
    jump: 8.6, // 落速归一锚(§4.3④ min(1, 落速÷8.6); 与 PLAYER.jump 同值)
  };
  if (o.officialArmRatio !== undefined) PLAYER.officialArmRatio = o.officialArmRatio;
  const sandbox = {
    MobLookKit: spyKit,
    scene: {add() {}},
    THREE: global.THREE, document: global.document,
    PLAYER, PD_ANIM: mkPdAnimBlock(),
    RandCore: require('../js/rand-core.js'),
    CAM: {hideDist: 0.2},
    HeldItems: {equipHalf: 0.14, defFor: () => null, swap: () => null,
      bare: {swing: {dur: 0.3}, sway: {idle: 0.05}},
      swingPose: o.swingPose || (() => ({x: 0, z: 0}))},
    HandView: {setItem() {}, swing() {}},
    mkArmorOverlay: () => ({apply() {}, dispose() {}}),
    pos: state.pos, vel: state.vel,
  };
  for (const k of ['yaw', 'pitch', 'onGround', 'flyMode']) {
    Object.defineProperty(sandbox, k, {
      get: () => state[k],
      set: (v) => {
        state[k] = v;
      },
    });
  }
  const ctx = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/avatar.js'), 'utf8'),
      ctx, {filename: 'js/avatar.js'});
  const Avatar = vm.runInContext('Avatar', ctx);
  const puppet = () => playerPuppet;
  /* 骨架名↔解剖学左右: avatar.js 装配处按解剖学交换(玩家傀儡 −Z 原生,
     解剖学右手在 +X=骨架名 armL, 腿同理)——测试读角走同一映射,
     断言对象=解剖学骨(与 avatar.js 变量同名同义) */
  const ANATOMY = {legL: 'legR', legR: 'legL', armL: 'armR', armR: 'armL'};
  const bone = (name) => puppet().bones[ANATOMY[name] || name];
  return {Avatar, puppet, bone, state, kit: realKit};
}

/* ---- 播种镜位微光纹素(模拟 T-W9 落地后的 D5 脸区常态) ----
   必须经 loadAvatar 的 beforeLoad 调用(先于形象层快照)。返回镜位坐标。 */
function seedGlintTexels(kit) {
  const tex = kit.textureBuffer('player'); // {w,h,buf} 128×128
  const reg = kit.regions('player');
  const hf = reg.head.front; // [x,y,w,h]
  const rf = reg.root.front;
  const put = (gx, gy) => {
    const idx = (gy * tex.w + gx) * 4;
    tex.buf[idx] = GLINT_G[0]; tex.buf[idx + 1] = GLINT_G[1];
    tex.buf[idx + 2] = GLINT_G[2]; tex.buf[idx + 3] = 255;
    return [gx, gy];
  };
  /* 两枚镜位在头正面内(仿 D5 2× 常态层 x=3/x=11 同行), 对照一枚在身正面
     (象耳区)——反光扫描越出脸区即踩中对照枚=假阳性红 */
  const seed = {
    g1: put(hf[0] + 1, hf[1] + 4),
    g2: put(hf[0] + 5, hf[1] + 4),
    ctrl: put(rf[0] + 2, rf[1] + 3),
    texW: tex.w, buf: tex.buf,
  };
  const at = (p) => px(tex.buf, tex.w, p);
  assert.deepStrictEqual(at(seed.g1), GLINT_G, '装具自检: 镜位 g1 已播微光色');
  assert.deepStrictEqual(at(seed.g2), GLINT_G, '装具自检: 镜位 g2 已播微光色');
  assert.deepStrictEqual(at(seed.ctrl), GLINT_G, '装具自检: 对照枚(脸区外)已播微光色');
  return seed;
}

function px(buf, w, p) {
  const idx = (p[1] * w + p[0]) * 4;
  return [buf[idx], buf[idx + 1], buf[idx + 2]];
}

/* ---- 私有快照画布定位: 载入后最后创建的画布=形象层私有(基线红=不存在)。
   kit 画布是载入链第一块(只 put 一次=创世), 私有画布是其后新建的。 */
function privateCanvasOf(canvases) {
  assert.ok(canvases.length >= 2,
      '形象层应有私有快照画布(WA-9 快照隔离: 与 kit 共享画布分离)');
  return canvases[canvases.length - 1];
}
function kitCanvasOf(canvases) {
  return canvases[0];
}
function lastPut(cv) {
  assert.ok(cv.__puts.length > 0, '画布应已有 putImageData 记账');
  return cv.__puts[cv.__puts.length - 1];
}

/* 皮肤面材质普查(只收 Mesh——骨骼组无 material): 返回 {shared, privates}
   shared=kit 共享材质, privates=非共享的皮肤材质族(基线红=空) */
function censusSkinMats(puppet) {
  const mats = new Set();
  for (const k of Object.keys(puppet().bones)) {
    for (const m of puppet().bones[k].children) {
      if (m.material) mats.add(m.material);
    }
  }
  const shared = puppet().material;
  return {shared, privates: [...mats].filter((m) => m !== shared)};
}

/* ---- 时间驱动 ---- */
function step(Avatar, state, dt) {
  Avatar.update(dt, 5); // camDist=5 > hideDist=可见
}
function advance(Avatar, state, seconds, dt) {
  const h = dt || 0.05;
  for (let t = 0; t < seconds - 1e-9; t += h) step(Avatar, state, h);
}

/* 把一个行走周期(2π/(2+hs·1.6))逐帧采样: 根高/左腿摆/左臂摆/左臂外张 */
function sampleCycle(Avatar, state, bone, hs, dt) {
  const h = dt || 1 / 240;
  state.vel.x = hs; state.vel.z = 0; state.vel.y = 0;
  state.onGround = true; state.flyMode = false;
  const period = 2 * Math.PI / (2 + hs * 1.6);
  const rows = [];
  for (let t = 0; t < period - 1e-9; t += h) {
    step(Avatar, state, h);
    rows.push({
      rootY: bone('root').position.y,
      legL: bone('legL').rotation.x,
      armL: bone('armL').rotation.x,
      armLz: bone('armL').rotation.z,
    });
  }
  return rows;
}

/* ============ 槽值块: config PD_ANIM(表 SLOT 出样值落码) ============ */

test('槽值块: config.js 应有 PD_ANIM 参数块 — 出样值与表 SLOT 一致(T-W11 回填缝)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8');
  /* W4-00 钉档口径: 装载 config.js 须显式定尺寸档——PD_ANIM 常量与档无关,
     仍钉 160 回归基线档走真解析器(合并集成分支时守门揭穿的补注, 2026-11-28) */
  const ctx = vm.createContext({location: {search: '?wtSize=160'}});
  vm.runInContext(src, ctx, {filename: 'js/config.js'});
  const pd = vm.runInContext('typeof PD_ANIM !== "undefined" ? PD_ANIM : undefined', ctx);
  assert.ok(pd, 'config.js 应声明 PD_ANIM 参数块(GLIDE 块先例; 表 SLOT 回填唯一落点)');
  assert.strictEqual(pd.PD_BOB_WALK, 0.03125, '表 SLOT: PD_BOB_WALK 出样值');
  assert.strictEqual(pd.PD_BOB_SPRINT, 0.05, '表 SLOT: PD_BOB_SPRINT 出样值');
  assert.strictEqual(pd.PD_LEAN_WALK, 0.025, '表 SLOT: PD_LEAN_WALK 出样值');
  assert.strictEqual(pd.PD_LEAN_SPRINT, 0.10, '表 SLOT: PD_LEAN_SPRINT 出样值');
  assert.strictEqual(pd.PD_SPRINT_STRIDE.leg, 1.15, '表 SLOT: 疾跑步幅腿倍率');
  assert.strictEqual(pd.PD_SPRINT_STRIDE.arm, 1.30, '表 SLOT: 疾跑步幅臂倍率');
  assert.strictEqual(pd.PD_SPRINT_STRIDE.spread, 0.10, '表 SLOT: 双臂外张角');
  assert.strictEqual(pd.PD_LAND_DIP, 0.0625, '表 SLOT: PD_LAND_DIP 出样值');
  assert.strictEqual(pd.PD_LAND_TIME, 0.26, '表 SLOT: PD_LAND_TIME 出样值');
  assert.strictEqual(pd.PD_IDLE_DELAY, 2.5, '表 SLOT: PD_IDLE_DELAY 出样值');
  assert.strictEqual(pd.PD_LOOK_YAW, 0.17, '表 SLOT: PD_LOOK_YAW 出样值');
  assert.strictEqual(pd.PD_LOOK_PITCH, 0.07, '表 SLOT: PD_LOOK_PITCH 出样值');
  assert.strictEqual(pd.PD_BLINK.gapMin, 2.5, '表 SLOT: PD_BLINK 间隔下限');
  assert.strictEqual(pd.PD_BLINK.gapMax, 6, '表 SLOT: PD_BLINK 间隔上限');
  assert.strictEqual(pd.PD_BLINK.dur, 0.13, '表 SLOT: PD_BLINK 每次时长');
  assert.strictEqual(pd.PD_LAND_ARM, 0.30, '§4.3④: 落地双臂微张角');
  assert.strictEqual(pd.PD_LAND_LEG, 0.25, '§4.3④: 落地两腿错开角');
});

/* ============ §4.3 ① 走路起伏(PD-A1) ============ */

test('走路起伏: 步行峰值=PD_BOB_WALK 双腿并拢时最高 只升不探(禁蹦跳)', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    const rows = sampleCycle(Avatar, state, bone, 4.317); // 步行速
    let peak = -Infinity; let peakLegL = 0; let trough = Infinity;
    for (const r of rows) {
      const bob = r.rootY - state.pos.y;
      if (bob > peak) {
        peak = bob;
        peakLegL = r.legL;
      }
      if (bob < trough) trough = bob;
    }
    assert.ok(Math.abs(peak - SLOTS.bobWalk) < 0.002,
        '步行起伏峰值应为 0.03125 格(表 SLOT PD_BOB_WALK), 实得 ' + peak);
    assert.ok(Math.abs(peakLegL) < 0.05,
        '起伏最高点应落在双腿并拢相(§4.3①), 峰相左腿摆角 ' + peakLegL);
    assert.ok(trough > -1e-9, '起伏只向上不向下探(禁止观感: 蹦跳), 最低 ' + trough);
  });
});

test('走路起伏: 疾跑峰值=PD_BOB_SPRINT 静止为零 腾空根高=pos.y 精确', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    let peak = -Infinity;
    for (const r of sampleCycle(Avatar, state, bone, 5.612)) { // 疾跑速
      peak = Math.max(peak, r.rootY - state.pos.y);
    }
    assert.ok(Math.abs(peak - SLOTS.bobSprint) < 0.002,
        '疾跑起伏峰值应为 0.05 格(表 SLOT PD_BOB_SPRINT), 实得 ' + peak);
    /* 静止: 无起伏 */
    state.vel.x = 0; state.vel.z = 0; state.onGround = true;
    advance(Avatar, state, 0.3, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y,
        '静止时根节点不得漂浮(起伏只在步频驱动下存在)');
    /* 腾空: 根高=pos.y 精确(腾空姿态逐式一致 PD-A5) */
    state.onGround = false;
    step(Avatar, state, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y,
        '腾空时根高=pos.y 精确——起伏与落地缓冲都不得在空中出现');
  });
});

/* ============ §4.3 ② 疾跑前倾(PD-A1) ============ */

test('疾跑前倾: 步行 0.025 rad 疾跑 0.10 rad 静止/腾空为零 方向=向面前倒(负角)', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    const rootRotX = () => bone('root').rotation.x;
    /* 人物面向 −Z; 绕 +X 右手正角把 +Y 转向 +Z(身后)——前倾=头顶探向
       面前(−Z)=负角。符号在此钉死, 走查 PD-A1 实机复核观感。 */
    state.onGround = true;
    state.vel.x = 4.317; // 步行
    advance(Avatar, state, 0.25, 0.016);
    assert.ok(Math.abs(rootRotX() + SLOTS.leanWalk) < 0.002,
        '步行前倾应为 −0.025 rad(表 SLOT PD_LEAN_WALK), 实得 ' + rootRotX());
    state.vel.x = 5.612; // 疾跑
    advance(Avatar, state, 0.25, 0.016);
    assert.ok(Math.abs(rootRotX() + SLOTS.leanSprint) < 0.002,
        '疾跑前倾应为 −0.10 rad(表 SLOT PD_LEAN_SPRINT), 实得 ' + rootRotX());
    /* 静止回零 */
    state.vel.x = 0;
    advance(Avatar, state, 0.1, 0.016);
    assert.strictEqual(rootRotX(), 0, '静止不得残留前倾');
    /* 腾空为零(腾空姿态逐式一致) */
    state.onGround = false;
    step(Avatar, state, 0.016);
    assert.strictEqual(rootRotX(), 0, '腾空不得带前倾(腾空姿态逐式一致)');
  });
});

/* ============ §4.3 ③ 疾跑步幅 + ⑥ 官方摆幅比(PD-A1 一眼可分) ============ */

function measureSwing(Avatar, state, bone, hs) {
  const rows = sampleCycle(Avatar, state, bone, hs);
  let leg = 0; let arm = 0; let spread = 0;
  for (const r of rows) {
    leg = Math.max(leg, Math.abs(r.legL));
    arm = Math.max(arm, Math.abs(r.armL));
    spread = Math.max(spread, Math.abs(r.armLz));
  }
  return {leg, arm, spread};
}

test('摆幅: 步行腿 0.6/臂=腿÷1.4(官方比⑥)/外张 0.05 — 疾跑腿×1.15 臂×1.30 外张+0.10', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    const walk = measureSwing(Avatar, state, bone, 4.317);
    assert.ok(Math.abs(walk.leg - 0.6) < 0.005,
        '步行腿摆幅应保持 0.6 rad(现状逐式一致), 实得 ' + walk.leg);
    assert.ok(Math.abs(walk.leg / walk.arm - 1.4) < 0.02,
        '步行臂摆幅=腿÷1.4(§4.3⑥ 官方口径, 0.51→0.43), 比值实得 ' + (walk.leg / walk.arm));
    assert.ok(Math.abs(walk.spread - 0.05) < 0.005,
        '步行臂外张维持 0.05 rad(现状), 实得 ' + walk.spread);
    const sprint = measureSwing(Avatar, state, bone, 5.612);
    assert.ok(Math.abs(sprint.leg - 0.6 * SLOTS.strideLeg) < 0.005,
        '疾跑腿摆幅×1.15=0.69 rad(§4.3③), 实得 ' + sprint.leg);
    assert.ok(Math.abs(sprint.leg / sprint.arm - 1.4 / SLOTS.strideArm) < 0.02,
        '疾跑臂按官方比再×1.30(§4.3③), 腿臂比应 1.4/1.3, 实得 ' + (sprint.leg / sprint.arm));
    assert.ok(Math.abs(sprint.spread - (0.05 + SLOTS.strideSpread)) < 0.005,
        '疾跑双臂外张 +0.10=0.15 rad(§4.3③), 实得 ' + sprint.spread);
  });
});

test('官方摆幅比可单独关(WA-8): 关闭后步行臂幅回到现状比 0.85(摆幅 0.51)', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar({officialArmRatio: false});
    const walk = measureSwing(Avatar, state, bone, 4.317);
    assert.ok(Math.abs(walk.leg - 0.6) < 0.005, '关闭⑥腿摆幅不受影响, 实得 ' + walk.leg);
    assert.ok(Math.abs(walk.leg / walk.arm - 1 / 0.85) < 0.02,
        '关闭⑥臂幅回到现状比 0.85(摆幅 0.51, WA-8 单独关), 腿臂比实得 ' + (walk.leg / walk.arm));
  });
});

/* ============ §4.3 ④ 落地缓冲(PD-A2) ============ */

test('落地缓冲: 触地瞬间下沉=PD_LAND_DIP×min(1,落速÷8.6) 二次缓出 PD_LAND_TIME 内精确回正', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    /* 空中末帧带落速(voxel.js 落地帧 vel.y 已清零——形象层取上一离地帧末速) */
    state.onGround = false; state.vel.y = -10;
    step(Avatar, state, 0.016);
    state.onGround = true; state.vel.y = 0; // 触地帧
    step(Avatar, state, 0.0001); // t≈0: 触地瞬间
    let dip = state.pos.y - bone('root').position.y;
    assert.ok(Math.abs(dip - SLOTS.landDip) < 0.002,
        '高落速触地下沉峰值应为 0.0625 格(封顶 min(1,10÷8.6)=1), 实得 ' + dip);
    /* 双臂微张 0.30 / 两腿前后错开 0.25(触地瞬间满幅; 静止基线腿 0 臂 z ±0.05) */
    const armZ = bone('armL').rotation.z;
    const legLx = bone('legL').rotation.x;
    const legRx = bone('legR').rotation.x;
    assert.ok(Math.abs(armZ - (0.05 + SLOTS.landArm)) < 0.005,
        '触地瞬间左臂外张应叠加 0.30 rad(§4.3④), 实得 ' + armZ);
    assert.ok(Math.abs(Math.abs(legLx) - SLOTS.landLeg) < 0.005,
        '触地瞬间单腿错开 0.25 rad(§4.3④), 实得 ' + legLx);
    assert.ok(Math.abs(legLx + legRx) < 1e-6,
        '两腿前后错开必为反对称(错开方向为实现自由度), 和实得 ' + (legLx + legRx));
    /* 二次缓出: 半程剩余 ≈(1−1/2)²=0.25 峰值 */
    advance(Avatar, state, SLOTS.landTime / 2, 0.016);
    dip = state.pos.y - bone('root').position.y;
    assert.ok(Math.abs(dip - SLOTS.landDip * 0.25) < 0.004,
        '二次缓出半程应剩 25% 峰值(§4.3④), 实得 ' + dip);
    /* 时长内精确回正, 之后无残留(累计漂移=禁止观感) */
    advance(Avatar, state, SLOTS.landTime, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y,
        'PD_LAND_TIME 内必须精确回到原高(回正无漂移)');
    const armZ2 = bone('armL').rotation.z;
    assert.ok(Math.abs(armZ2 - 0.05) < 1e-6, '臂外张随同一条曲线回正, 实得 ' + armZ2);
    advance(Avatar, state, 0.2, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y,
        '回正后不得再有位移(无残留)');
  });
});

test('落地缓冲: 小落速按比例更轻 初载不触发 贴地行走全程不触发(只在着地跃迁沿)', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    /* 初载(初始即贴地)首帧不得触发 */
    step(Avatar, state, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y,
        '初载不得触发落地缓冲(只在着地跃迁沿触发)');
    /* 小落速线性折算 */
    state.onGround = false; state.vel.y = -4;
    step(Avatar, state, 0.016);
    state.onGround = true; state.vel.y = 0;
    step(Avatar, state, 0.0001);
    const dip = state.pos.y - bone('root').position.y;
    const want = SLOTS.landDip * (4 / 8.6);
    assert.ok(Math.abs(dip - want) < 0.002,
        '落速 4 的下沉应=0.0625×4÷8.6≈' + want.toFixed(4) + '(平地小跳更轻), 实得 ' + dip);
    advance(Avatar, state, SLOTS.landTime + 0.05, 0.016);
    /* 贴地行走全程不触发(根高不下探) */
    state.vel.x = 4.317;
    for (let t = 0; t < 2; t += 0.016) {
      step(Avatar, state, 0.016);
      assert.ok(bone('root').position.y >= state.pos.y - 1e-9,
          '贴地行走不得触发落地缓冲(只在着地后触发)');
    }
  });
});

test('落地缓冲: 连续小跳不叠加不残留 — 中途再落地按新落速重算峰值(替换不累加)', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    /* 第一跳: 高落速满峰 */
    state.onGround = false; state.vel.y = -8.6;
    step(Avatar, state, 0.016);
    state.onGround = true; state.vel.y = 0;
    step(Avatar, state, 0.0001);
    assert.ok(Math.abs(state.pos.y - bone('root').position.y - SLOTS.landDip) < 0.002,
        '前置: 第一跳满峰');
    advance(Avatar, state, 0.1, 0.016); // 缓冲进行中
    /* 中途腾空再落地(小落速) */
    state.onGround = false; state.vel.y = -4;
    step(Avatar, state, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y,
        '腾空帧根高=pos.y 精确(缓冲不带入空中)');
    state.onGround = true; state.vel.y = 0;
    step(Avatar, state, 0.0001);
    const dip = state.pos.y - bone('root').position.y;
    const want = SLOTS.landDip * (4 / 8.6);
    assert.ok(Math.abs(dip - want) < 0.002,
        '再落地按新落速重算峰值(不叠加): 应≈' + want.toFixed(4) + ', 实得 ' + dip);
    assert.ok(dip < SLOTS.landDip, '叠加会超单峰上限——实得 ' + dip);
    advance(Avatar, state, SLOTS.landTime + 0.05, 0.016);
    assert.strictEqual(bone('root').position.y, state.pos.y, '最终精确回正无残留');
  });
});

/* ============ §4.3 ⑤ 待机张望(PD-A3) ============ */

test('待机张望: 静止满起等门后头随机小角度张望 幅度钳 PD_LOOK_YAW/PITCH 行走中不张望', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    /* 起等门前(2.4s < 起等 2.5+间隔下限 2.5)必须零张望 */
    advance(Avatar, state, 2.4, 0.05);
    assert.strictEqual(bone('head').rotation.y, 0,
        '静止 2.4s 内不得张望(起等 2.5 秒+间隔下限 = 最早 5.0s)');
    /* 长静止: 8s 内必有张望(2.5 起等 + 间隔上限 5 = 最迟 7.5s) */
    let sawLook = false; let maxYaw = 0; let maxPitchOff = 0;
    for (let t = 0; t < 8; t += 0.02) {
      step(Avatar, state, 0.02);
      const hy = bone('head').rotation.y;
      if (hy !== 0) sawLook = true;
      maxYaw = Math.max(maxYaw, Math.abs(hy));
      maxPitchOff = Math.max(maxPitchOff, Math.abs(bone('head').rotation.x)); // pitch=0
    }
    assert.ok(sawLook, '静止 8s 内头应发生随机张望(§4.3⑤: 站着的时候是活的)');
    assert.ok(maxYaw <= SLOTS.lookYaw + 1e-6,
        '张望偏航应钳 ±0.17 rad(表 SLOT PD_LOOK_YAW), 实测峰 ' + maxYaw);
    assert.ok(maxPitchOff <= SLOTS.lookPitch + 1e-6,
        '张望俯仰应钳 ±0.07 rad(表 SLOT PD_LOOK_PITCH), 实测峰 ' + maxPitchOff);
    /* 行走全程不再张望 */
    state.vel.x = 4.317;
    for (let t = 0; t < 1; t += 0.02) {
      step(Avatar, state, 0.02);
      assert.strictEqual(bone('head').rotation.y, 0, '行走中不得张望(张望只在静止)');
    }
  });
});

test('张望回正: 转动视角/起步都立即回正 — 回正同帧头俯仰恢复随视线', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    /* 先张望起来 */
    advance(Avatar, state, 8, 0.05);
    assert.notStrictEqual(bone('head').rotation.y, 0, '前置: 已在张望');
    /* 转动视角 → 同帧回正 */
    state.yaw += 0.6;
    step(Avatar, state, 0.016);
    assert.strictEqual(bone('head').rotation.y, 0,
        '转动视角必须立即回正(禁止观感: 转视角后头仍偏着)');
    assert.strictEqual(bone('head').rotation.x, 0, '回正后头俯仰恢复随视线(pitch=0)');
    /* 再张望, 起步回正 */
    advance(Avatar, state, 8, 0.05);
    assert.notStrictEqual(bone('head').rotation.y, 0, '前置: 再次张望');
    state.vel.x = 4.317;
    step(Avatar, state, 0.016);
    assert.strictEqual(bone('head').rotation.y, 0, '起步必须立即回正(§4.3⑤)');
    /* 视线俯仰跟随保持(现状逐式一致) */
    state.pitch = 0.4;
    step(Avatar, state, 0.016);
    assert.ok(Math.abs(bone('head').rotation.x - 0.4) < 1e-6,
        '头随视线俯仰现状公式保持(clamp ±1.1 内恒等)');
  });
});

test('帽骨随张望偏航(组合裁决线): head.rotation.y 有偏移时 hat.rotation.y 同值跟随 回正同归零', () => {
  withStubs(() => {
    const {Avatar, state, bone, puppet} = loadAvatar();
    /* 前置: 组合态档案有 hat 帽件骨(tw9 D5 立体件) */
    assert.ok(puppet().bones.hat, '前置: 玩家傀儡应有 hat 帽件骨(tw9 D5 立体件)');
    /* 先张望起来 */
    advance(Avatar, state, 8, 0.05);
    assert.notStrictEqual(bone('head').rotation.y, 0, '前置: 已在张望');
    assert.strictEqual(bone('hat').rotation.y, bone('head').rotation.y,
        '张望偏航时帽骨 rotation.y 跟随头(帽刚接于头, 随头全旋转系防盒间错位)');
    /* 转视角回正: 帽同帧归零无残留 */
    state.yaw += 0.6;
    step(Avatar, state, 0.016);
    assert.strictEqual(bone('head').rotation.y, 0, '前置: 回正');
    assert.strictEqual(bone('hat').rotation.y, 0, '回正同帧帽骨偏航归零(无残留)');
  });
});

/* ============ §9.3 A5 镜片反光(代眨眼) + WA-9/PD-A4 快照隔离 ============ */

test('镜片反光: 形象层持私有快照材质 — 皮肤网格换私有材质 kit 共享材质/缓冲原样', () => {
  withStubs(() => {
    let seed = null;
    const {puppet} = loadAvatar({beforeLoad: (k) => {
      seed = seedGlintTexels(k);
    }});
    const {shared, privates} = censusSkinMats(puppet);
    assert.ok(privates.length >= 1,
        '傀儡皮肤网格应持私有材质(WA-9 快照隔离: 纸娃娃恒常态的前提)');
    assert.strictEqual(privates.length, 1,
        '皮肤面只应有私有与共享两族材质(穿戴层 overlay 自有材质不受影响)');
    void shared;
    /* kit 共享缓冲(纸娃娃权威)原样: 镜位仍是常态微光色 */
    assert.deepStrictEqual(px(seed.buf, seed.texW, seed.g1), GLINT_G,
        'kit 共享缓冲镜位应保持常态微光色(纸娃娃恒常态 PD-A4)');
  });
});

test('镜片反光: 静止时间窗内镜位提白 G→W 每次 0.13 秒还原 — 脸区外对照枚不被波及', () => {
  withStubs((canvases) => {
    let seed = null;
    const {Avatar, state} = loadAvatar({beforeLoad: (k) => {
      seed = seedGlintTexels(k);
    }});
    const own = privateCanvasOf(canvases);
    const kitCv = kitCanvasOf(canvases);
    const ownPx = (p) => px(lastPut(own).data, seed.texW, p);
    /* 静止到首个反光窗(起等 2.5 + 间隔下限 2.5 = 5.0s 前不出现) */
    let lit = null;
    for (let t = 0; t < 10 && lit === null; t += 0.02) {
      step(Avatar, state, 0.02);
      if (ownPx(seed.g1)[0] === GLINT_W[0] && ownPx(seed.g2)[0] === GLINT_W[0]) lit = t;
    }
    assert.ok(lit !== null, '静止 10s 内应出现镜片反光(§4.3⑤: 同一个时间窗提白)');
    assert.ok(lit >= SLOTS.idleDelay + SLOTS.blinkGapMin - 0.05,
        '首个反光不得早于 起等+间隔下限(≈5.0s), 实得 ' + lit);
    /* 两枚镜位都提白; 对照枚(脸区外)绝不提白 */
    assert.deepStrictEqual(ownPx(seed.g1), GLINT_W, '镜位一反光=提白 W');
    assert.deepStrictEqual(ownPx(seed.g2), GLINT_W, '镜位二反光=提白 W(每片镜片各自微光点)');
    assert.deepStrictEqual(ownPx(seed.ctrl), GLINT_G,
        '脸区外对照枚不得被反光波及(扫描只许在头正面)');
    /* 0.13 秒内还原(时长=PD_BLINK.dur) */
    let unlit = null;
    for (let t = lit + 0.02; t < lit + 1 && unlit === null; t += 0.02) {
      step(Avatar, state, 0.02);
      if (ownPx(seed.g1)[0] === GLINT_G[0]) unlit = t;
    }
    assert.ok(unlit !== null, '反光必须还原');
    assert.ok(Math.abs((unlit - lit) - SLOTS.blinkDur) < 0.04,
        '反光时长应≈0.13 秒(表 SLOT PD_BLINK), 实得 ' + (unlit - lit).toFixed(3));
    assert.deepStrictEqual(ownPx(seed.g1), GLINT_G, '还原后镜位回常态微光色(端点精确还原)');
    /* kit 画布自始至终只 put 一次(创世)——形象层绝不重画共享画布 */
    assert.strictEqual(kitCv.__puts.length, 1,
        'kit 共享画布只许创世一次 put(纸娃娃恒常态的画布面隔离)');
  });
});

test('镜片反光: 纸娃娃面恒常态 — kit 缓冲整幅逐字节不变(闪红/反光/张望全程)', () => {
  withStubs(() => {
    let seed = null;
    const {Avatar, state, kit} = loadAvatar({beforeLoad: (k) => {
      seed = seedGlintTexels(k);
    }});
    const before = Array.from(seed.buf);
    /* 闪红 + 反光窗 + 张望混合驱动 */
    Avatar.flash(0.3);
    advance(Avatar, state, 3, 0.033);
    state.onGround = false; state.vel.y = -9;
    step(Avatar, state, 0.016);
    state.onGround = true; state.vel.y = 0;
    advance(Avatar, state, 6, 0.033);
    assert.strictEqual(kit.textureBuffer('player').buf, seed.buf,
        'kit 贴图缓冲引用必须不变(缓冲对象即纸娃娃权威, 不得被换出)');
    assert.deepStrictEqual(Array.from(kit.textureBuffer('player').buf), before,
        'kit 贴图缓冲必须逐字节不变(快照隔离的镜像断言: 纸娃娃权威面恒常态)');
  });
});

/* ============ PD-A4 隔离: 受击闪红不再经共享材质波及纸娃娃 ============ */

test('受击闪红隔离: flash 只改私有材质颜色 — kit 共享材质零 color 操作(恢复端点精确)', () => {
  withStubs(() => {
    const {Avatar, state, puppet} = loadAvatar();
    const {shared, privates} = censusSkinMats(puppet);
    assert.ok(privates.length >= 1, '前置: 存在私有材质(快照隔离)');
    const priv = privates[0];
    const sharedOps0 = shared._colorOps;
    Avatar.flash(0.3);
    step(Avatar, state, 0.016);
    assert.strictEqual(shared._colorOps, sharedOps0,
        '闪红不得触碰 kit 共享材质(纸娃娃重画将烘焙红染=定格污染)');
    assert.ok(priv._colorOps > 0, '闪红照常作用于私有材质(受击闪红观感不变 PD-A5)');
    /* 恢复: 0.3s 后不再有新 color 操作 */
    advance(Avatar, state, 0.35, 0.016);
    const opsAfter = priv._colorOps;
    advance(Avatar, state, 0.1, 0.016);
    assert.strictEqual(priv._colorOps, opsAfter,
        '闪红恢复后颜色操作应停止(淡出端点精确还原)');
  });
});

/* ============ PD-A5 不变项守卫(基线即绿 — 润饰不得破坏) ============ */

test('PD-A5 腾空姿态逐式一致: 腿/臂/外张精确公式 飞行摆腿漂移公式保持', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    state.onGround = false; state.flyMode = false; state.vel.x = 0;
    /* 现状公式: 腿=腾空姿态精确值; 臂=腾空值+待机双臂浮动 b(地面/空中一致,
       sway 加在 x 上)——臂期望按完整现状公式算(b 只加 x, z 不受影响) */
    const h = 0.016;
    let walkT = 0;
    step(Avatar, state, h);
    walkT += h * 2; // hs=0: walkT 步进 2·dt
    const sway = Math.sin(walkT * 0.55) * 0.05; // d.sway.idle=0.05, w=0
    assert.strictEqual(bone('legL').rotation.x, 0.35, '腾空左腿 0.35(现状公式)');
    assert.strictEqual(bone('legR').rotation.x, -0.20, '腾空右腿 −0.20(现状公式)');
    assert.ok(Math.abs(bone('armL').rotation.x - (-0.45 + sway)) < 1e-6,
        '腾空左臂 = −0.45+待机浮动(现状公式), 实得 ' + bone('armL').rotation.x);
    assert.ok(Math.abs(bone('armR').rotation.x - (-0.45 + sway)) < 1e-6,
        '腾空右臂 = −0.45+待机浮动(现状公式), 实得 ' + bone('armR').rotation.x);
    assert.strictEqual(bone('armL').rotation.z, 0.50, '腾空左臂外张 0.50(现状公式)');
    assert.strictEqual(bone('armR').rotation.z, -0.50, '腾空右臂外张 −0.50(现状公式)');
    /* 飞行摆腿漂移: flyMode 分支 legL=0.35+sin(walkT·0.7)·0.12, walkT=2t(hs=0) */
    state.vel.x = 0; state.flyMode = true;
    const dt = 0.01;
    let wt = walkT;
    for (let i = 0; i < 30; i++) {
      step(Avatar, state, dt);
      wt += dt * 2;
    }
    const want = 0.35 + Math.sin(wt * 0.7) * 0.12;
    assert.ok(Math.abs(bone('legL').rotation.x - want) < 1e-6,
        '飞行摆腿漂移公式逐式一致: 应 ' + want + ', 实得 ' + bone('legL').rotation.x);
  });
});

test('PD-A5 步频公式逐式一致: walkT 步进=(2+hs·1.6)·dt 摆腿幅度=0.6·w 现状公式', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    const hs = 1;
    state.vel.x = hs; state.onGround = true;
    const h = 0.01;
    let walkT = 0; let amp = 0;
    const w = Math.min(1, hs / 4.317);
    for (let i = 0; i < 300; i++) {
      step(Avatar, state, h);
      walkT += h * (2 + hs * 1.6);
      const want = Math.sin(walkT) * 0.6 * w;
      const actual = bone('legL').rotation.x;
      assert.ok(Math.abs(actual - want) < 1e-6,
          '步频公式逐式一致(摆腿=sin(walkT)·0.6·w, walkT=(2+hs·1.6)t): 步 ' + i +
          ' 应 ' + want + ', 实得 ' + actual);
      amp = Math.max(amp, Math.abs(actual));
    }
    assert.ok(Math.abs(amp - 0.6 * w) < 0.005,
        '摆腿幅度=0.6·w 现状公式, 应 ' + (0.6 * w) + ', 实得 ' + amp);
  });
});

test('PD-A5 挥击叠加逐式一致: swing 在摆臂上加法叠加 端点归零双臂差分还原为零', () => {
  withStubs(() => {
    const pose = {x: 0.9, z: 0.2};
    const {Avatar, state, bone} = loadAvatar({swingPose: () => pose});
    /* 静息基线: 双臂同含待机浮动公共项——差分 armR−armL 恰为挥击叠加量 */
    state.vel.x = 0; state.onGround = true;
    step(Avatar, state, 0.05);
    const diff0 = bone('armR').rotation.x - bone('armL').rotation.x;
    Avatar.swing();
    step(Avatar, state, 0.05); // 挥击中段
    const diff1 = bone('armR').rotation.x - bone('armL').rotation.x;
    assert.ok(Math.abs((diff1 - diff0) - pose.x) < 1e-6,
        '挥击=摆臂上加法叠加(差分增量=pose.x): 应 ' + pose.x + ', 实得 ' + (diff1 - diff0));
    advance(Avatar, state, 0.3, 0.016); // 挥完(dur=0.3)
    const diff2 = bone('armR').rotation.x - bone('armL').rotation.x;
    assert.ok(Math.abs(diff2 - diff0) < 1e-6,
        '挥击端点归零: 差分还原到挥前水平, 实得 ' + (diff2 - diff0));
  });
});

test('PD-A5 装备下沉逐式一致: setItem 走下沉-换-抬起 臂基高精确归位', () => {
  withStubs(() => {
    const {Avatar, state, bone} = loadAvatar();
    state.vel.x = 0; state.onGround = true;
    step(Avatar, state, 0.016);
    const armY0 = bone('armR').position.y;
    Avatar.setItem('hoe');
    advance(Avatar, state, 0.07, 0.016); // 下沉中段(equipHalf=0.14)
    const midY = bone('armR').position.y;
    assert.ok(midY < armY0, '装备下沉进行中臂位应低于基高, 实得 ' + midY);
    advance(Avatar, state, 0.3, 0.016); // 抬起完成
    assert.strictEqual(bone('armR').position.y, armY0,
        '装备动画结束臂基高精确归位(现状逐式一致)');
  });
});
