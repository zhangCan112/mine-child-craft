'use strict';
/* 造型变体机制 (T-FOR-07) 单测 — node --test (零依赖)
   运行: node --test test/mob-variant.test.js
   票面: MobLookKit 惰性派生(变体档案记「基于谁+补丁」, 首次 rig() 求值,
   声明期零依赖不破) × Mobs.spawn opts.look → m.look × 骨架消费点
   render/gait(+碎块色) 读 m.look || m.type × 批次按 rig 分(变体自带材质
   批次, 现有怪零影响) × instanceColor 乘性 tint 的像素断言(黄眼→青眼:
   实例级换色不可行 · 档案级可行) × 既有全部造型档案贴图缓冲逐字节不变。
   装具: 真 kit+全部造型声明(vm 共享词法环境, 与浏览器同构); render 批次
   段以最小 THREE 桩+2d 画布桩直测(mob-look.test.js 先例), 名牌 Sprite/
   CanvasTexture 全部 no-op, 断言不依赖其语义; 隔离 kit(模块缓存换新)
   用于声明序与缺基座, 不污染共享 kit。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

/* ---- 真 kit + 全部造型声明(共享词法环境复刻) ---- */
const MobLookKit = require('../js/mob-look-kit.js');
{
  const lookDir = path.join(ROOT, 'js', 'mob-look');
  const ctx = vm.createContext({MobLookKit});
  for (const f of fs.readdirSync(lookDir).filter((x) => x.endsWith('.js')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(lookDir, f), 'utf8'), ctx, {filename: f});
  }
}

/* 隔离 kit(模块缓存换新, mob-look.test.js 确定性测试同款手法) */
function freshKit() {
  delete require.cache[require.resolve('../js/mob-look-kit.js')];
  return require('../js/mob-look-kit.js');
}
/* 按名单向隔离 kit 声明真实档案(共享词法环境) */
function declareAll(kit, names) {
  const ctx = vm.createContext({MobLookKit: kit});
  for (const n of names) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'mob-look', n + '.js'), 'utf8'),
        ctx, {filename: n + '.js'});
  }
}

/* ---- 共享 kit 的测试变体(真实档案之上): 覆写型与纯补丁型各一 ---- */
MobLookKit.declare('zombie-rogue', {
  from: 'zombie',
  scale: 1.15,
  armStyle: 'archer',
  debris: 0xabcdef,
  tex: {
    patch(g, R) {
      g.fill(R.head.front, [255, 0, 96]);
    },
  },
});
MobLookKit.declare('zombie-calm', {
  from: 'zombie',
  tex: {
    patch(g, R) {
      g.px(R.head.front[0], R.head.front[1], [255, 0, 96]);
    },
  },
});

/* 缓冲像素差异(像素下标: 四字节任一不同即差; 字节级差异=像素差×3, 因为
   alpha 恒 255)与像素落矩形判 */
function pxDiffPositions(a, b) {
  const out = [];
  for (let o = 0; o < a.length; o += 4) {
    if (a[o] !== b[o] || a[o + 1] !== b[o + 1] || a[o + 2] !== b[o + 2] ||
        a[o + 3] !== b[o + 3]) {
      out.push(o);
    }
  }
  return out;
}
function inRect(px, w, r) {
  const x = px % w; const y = Math.floor(px / w);
  return x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
}

/* ============ kit 机制 ============ */

test('变体机制: 惰性派生 — 变体先于基座声明, 首次消费才解析(声明期零依赖不破)', () => {
  const kit = freshKit();
  kit.declare('zombie-rogue', {
    from: 'zombie',
    tex: {
      patch(g, R) {
        g.fill(R.head.front, [255, 0, 96]);
      },
    },
  });
  assert.strictEqual(kit.has('zombie-rogue'), true, '变体声明即入册(不解析 from)');
  assert.strictEqual(kit.defOf('zombie-rogue').from, 'zombie',
      'defOf 露原始声明(from 是「基于谁」的唯一权威)');
  /* 变体先落册, 基座后到 —— 声明期急解析这里就断 */
  declareAll(kit, ['zombie']);
  const rig = kit.rig('zombie-rogue');
  assert.ok(rig, '变体 rig 可求值');
  assert.strictEqual(rig.look, 'zombie-rogue', 'rig.look 保持变体键(批次/材质按变体分)');
  assert.ok(rig.slots.head, '变体继承基座骨架(头槽在)');
  assert.deepStrictEqual(rig.slots.head.joint, [0, 1.5, 0], '头枢轴 24px = 1.5 格(继承基座)');
  assert.strictEqual(kit.textureBuffer('zombie-rogue').w, kit.textureBuffer('zombie').w,
      '画布尺寸继承基座');
});

test('变体机制: 继承与覆写 — 未声明字段逐项落基座, 已声明字段生效', () => {
  /* 覆写型: scale/armStyle/debris 生效, 骨架仍继承 */
  const rig = MobLookKit.rig('zombie-rogue');
  const j = rig.slots.head.joint;
  assert.ok(Math.abs(j[1] - 1.5 * 1.15) < 1e-9, 'scale 覆写生效(头枢轴 1.5 × 1.15)');
  assert.strictEqual(rig.armStyle, 'archer', 'armStyle 覆写生效(gait 消费面)');
  assert.ok(rig.slots.legL, '骨架继承(覆写只换声明字段, 不丢基座骨)');
  assert.strictEqual(MobLookKit.debrisOf('zombie-rogue'), 0xabcdef, 'debris 覆写生效');
  /* 纯补丁型: 全部字段继承 */
  const calm = MobLookKit.rig('zombie-calm');
  assert.deepStrictEqual(calm.slots, MobLookKit.rig('zombie').slots,
      '无覆写变体骨架与基座逐字段一致');
  assert.strictEqual(calm.armStyle, 'zombie', 'armStyle 继承基座');
  assert.strictEqual(MobLookKit.debrisOf('zombie-calm'), 0x5e9440, 'debris 继承基座(未覆写)');
  /* dens 继承: player 档案 tex.dens=2(SK-2), 变体 UV 区不回 1(几何/UV 同系) */
  MobLookKit.declare('player-calm', {
    from: 'player',
    tex: {
      patch(g, R) {
        g.px(R.head.front[0], R.head.front[1], [255, 0, 96]);
      },
    },
  });
  assert.deepStrictEqual(MobLookKit.regions('player-calm'), MobLookKit.regions('player'),
      'dens 继承(player ×2 布局原样, dens 解析走基座)');
});

test('变体机制: 贴图补丁 — 基座缓冲副本上补, 未补像素逐字节=基座, 基座缓存不被污染', () => {
  const base = MobLookKit.textureBuffer('zombie');
  const before = new Uint8ClampedArray(base.buf);
  const rose = MobLookKit.textureBuffer('zombie-rogue'); /* 头正面整面涂 [255,0,96] */
  assert.notStrictEqual(rose, base, '变体缓冲是独立对象(副本上补, 非原地)');
  const R = MobLookKit.regions('zombie-rogue').head.front;
  const F = MobLookKit.regions('zombie').head.front;
  assert.deepStrictEqual(Array.from(R), Array.from(F), '补丁坐标系与基座一致(同骨架同 UV)');
  const diff = pxDiffPositions(before, rose.buf);
  assert.ok(diff.length > 0, '补丁确实落墨');
  assert.ok(diff.every((o) => inRect(o / 4, rose.w, R)),
      '未补区逐字节=基座(差异全在补丁矩形内)');
  for (const o of diff) {
    assert.deepStrictEqual(
        [rose.buf[o], rose.buf[o + 1], rose.buf[o + 2], rose.buf[o + 3]], [255, 0, 96, 255],
        '补丁区像素=补丁色(不透明)');
  }
  assert.strictEqual(diff.length, R[2] * R[3], '补丁矩形整面落墨(恰矩形像素数, alpha 恒等不差)');
  assert.deepStrictEqual(Array.from(MobLookKit.textureBuffer('zombie').buf), Array.from(before),
      '基座缓存不被补丁污染(逐字节)');
  assert.strictEqual(MobLookKit.textureBuffer('zombie-rogue'), rose, '变体缓冲缓存(同对象)');
  /* 头像裁切读变体缓冲 */
  const fp = MobLookKit.facePixels('zombie-rogue');
  assert.strictEqual(fp.length, 256, '16×16 头像网');
  assert.ok(fp.every((p) => !p || (p[0] === 255 && p[1] === 0 && p[2] === 96)),
      '头像裁切反映补丁(head 正面=补丁色)');
});

test('变体机制: 缺基座即红 — 消费期报错并点名变体与基座', () => {
  const kit = freshKit();
  kit.declare('zombie-orphan', {from: 'ghost_missing', tex: {patch() {}}});
  assert.throws(() => kit.rig('zombie-orphan'),
      (e) => e.message.includes('zombie-orphan') && e.message.includes('ghost_missing'),
      'rig 消费缺基座变体必须抛(报错点名两键, 不静默空骨架)');
  assert.throws(() => kit.textureBuffer('zombie-orphan'),
      (e) => e.message.includes('zombie-orphan') && e.message.includes('ghost_missing'),
      '贴图消费同判(任一消费面都是解析口)');
});

test('变体机制: 像素证明 — instanceColor 乘性 tint 黄眼换不了青(实例级不可行), 档案补丁可行(M-U01 前提)', () => {
  const CYAN = [70, 200, 194]; /* M-U01 钻石矿斑青 #46C8C2(高光 #9EF4F0 不入本证) */
  const base = MobLookKit.textureBuffer('ravager');
  /* 前提钉: 金眼 [216,176,40](#D8B028)与牙列 [230,226,214] 都是平涂, 缓冲里找得到 */
  const eyePos = [];
  const toothPos = [];
  for (let o = 0; o < base.buf.length; o += 4) {
    if (base.buf[o] === 216 && base.buf[o + 1] === 176 && base.buf[o + 2] === 40) eyePos.push(o);
    if (base.buf[o] === 230 && base.buf[o + 1] === 226 && base.buf[o + 2] === 214) toothPos.push(o);
  }
  assert.ok(eyePos.length >= 18, '金眼像素在场(两枚 3×3), 实得 ' + eyePos.length);
  assert.ok(toothPos.length >= 20, '牙列像素在场(上 4×2×2+下 4), 实得 ' + toothPos.length);
  const eye = [base.buf[eyePos[0]], base.buf[eyePos[0] + 1], base.buf[eyePos[0] + 2]];
  const tooth = [base.buf[toothPos[0]], base.buf[toothPos[0] + 1], base.buf[toothPos[0] + 2]];
  /* instanceColor 语义(js/mobs.js:127 setColorAt): 每实例一个 RGB 向量,
     与该实例整张贴图逐像素相乘——同一向量抹平面孔。变体要求「眼换青,
     牙/角/鞍毯/护甲不动」。 */
  /* 方向一: 保牙逐字节不动 ⇒ 每通道乘子=1 ⇒ tint 恒等 ⇒ 眼仍是黄 */
  for (let c = 0; c < 3; c++) {
    assert.ok(tooth[c] > 0, '牙色通道非零(乘子可解)');
    assert.notStrictEqual(CYAN[c], eye[c], '青与金逐通道全异(换色非缩放)');
  }
  /* 方向二: 眼换青所需乘子施加到牙 ⇒ 牙三通道全漂(同一向量抹不平面孔) */
  const t = [0, 1, 2].map((c) => CYAN[c] / eye[c]);
  for (let c = 0; c < 3; c++) {
    assert.notStrictEqual(tooth[c] * t[c], tooth[c], '方向二通道 ' + c + ': 眼乘子必漂牙色');
  }
  /* 档案级可行: 变体档案补丁把两枚 3×3 金眼涂青, 其余逐字节=基座 */
  MobLookKit.declare('ravager-warden-probe', {
    from: 'ravager',
    tex: {
      patch(g, RG) {
        const F = RG.head.front;
        g.fill([F[0] + 2, F[1] + 5, 3, 3], CYAN); /* 与 ravager.js 金眼同位 */
        g.fill([F[0] + 11, F[1] + 5, 3, 3], CYAN);
      },
    },
  });
  const vb = MobLookKit.textureBuffer('ravager-warden-probe');
  const cyanPos = [];
  const diffPos = [];
  for (let o = 0; o < vb.buf.length; o += 4) {
    if (vb.buf[o] === CYAN[0] && vb.buf[o + 1] === CYAN[1] && vb.buf[o + 2] === CYAN[2]) {
      cyanPos.push(o);
    }
    if (vb.buf[o] !== base.buf[o] || vb.buf[o + 1] !== base.buf[o + 1] ||
        vb.buf[o + 2] !== base.buf[o + 2] || vb.buf[o + 3] !== base.buf[o + 3]) {
      diffPos.push(o);
    }
  }
  assert.deepStrictEqual(cyanPos, eyePos, '青像素恰落在金眼原位(两枚 3×3 原位换色)');
  assert.deepStrictEqual(diffPos, eyePos, '除眼外逐字节=基座(牙/角/鞍毯/护甲不动)');
});

test('变体机制: 既有全部造型档案贴图缓冲逐字节不变 — 变体声明+消费前后快照比对(测试钉)', () => {
  const keys = MobLookKit.keys();
  const before = {};
  for (const k of keys) before[k] = new Uint8ClampedArray(MobLookKit.textureBuffer(k).buf);
  MobLookKit.declare('husk-probe', {
    from: 'husk',
    tex: {
      patch(g, R) {
        g.px(R.head.front[0], R.head.front[1], [255, 0, 96]);
      },
    },
  });
  assert.ok(MobLookKit.textureBuffer('husk-probe') && MobLookKit.rig('husk-probe'), '变体可消费');
  assert.strictEqual(MobLookKit.keys().length, keys.length + 1, '新增恰一变体键');
  for (const k of keys) {
    assert.deepStrictEqual(Array.from(MobLookKit.textureBuffer(k).buf), Array.from(before[k]),
        '既有档案 ' + k + ' 贴图缓冲逐字节不变');
  }
});

/* ============ mobs 消费面装具: 真 kit+变体 × mobs.js, THREE/2d 全桩 ============ */
const meshLog = [];
function mkChain() {
  return {set() {
    return this;
  }, compose() {
    return this;
  }, multiplyMatrices() {
    return this;
  }, setFromEuler() {
    return this;
  }, setFromAxisAngle() {
    return this;
  }, fromArray() {
    return this;
  }, setRGB() {}, setScalar() {
    return this;
  }};
}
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
class InstancedMesh {
  constructor(geo, material, cap) {
    this.geometry = geo; this.material = material; this.cap = cap;
    this.instanceMatrix = {setUsage() {}, needsUpdate: false};
    this.instanceColor = null; this.count = 0; this.frustumCulled = true;
    this.setMatrixAt = () => {};
    this.setColorAt = () => {
      this.instanceColor = {needsUpdate: false};
    };
    this.dispose = () => {};
    meshLog.push(this);
  }
}
const mkCtx2d = () => ({
  createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), putImageData() {},
  clearRect() {}, fillRect() {}, fillText() {}, measureText: () => ({width: 0}),
});
globalThis.MobLookKit = MobLookKit;
globalThis.THREE = {
  Matrix4: function() {
    return mkChain();
  }, Quaternion: function() {
    return mkChain();
  },
  Euler: function() {
    return mkChain();
  }, Color: function() {
    return mkChain();
  },
  Vector3: function(x, y, z) {
    this.x = x || 0; this.y = y || 0; this.z = z || 0;
    /* render 共享矩阵路径要 set/fromArray(mobs.js _wp.set/_ws.set/_jp.fromArray) */
    this.set = (sx, sy, sz) => {
      this.x = sx; this.y = sy; this.z = sz;
      return this;
    };
    this.fromArray = (a) => {
      this.x = a[0]; this.y = a[1]; this.z = a[2];
      return this;
    };
  },
  BoxGeometry, BufferGeometry, Float32BufferAttribute: Float32Array,
  CanvasTexture: function() {
    this.needsUpdate = false; this.dispose = () => {};
  },
  NearestFilter: 1, DynamicDrawUsage: 1,
  MeshLambertMaterial: function(o) {
    Object.assign(this, o || {});
  },
  InstancedMesh,
  Sprite: function(material) {
    this.material = material; this.position = {set() {}};
    this.scale = {set() {}, setScalar() {}};
    this.visible = true;
  },
  SpriteMaterial: function(o) {
    Object.assign(this, o || {}); this.dispose = () => {};
  },
};
globalThis.document = {createElement: () => ({getContext: () => mkCtx2d(), width: 0, height: 0})};
globalThis.scene = {add() {}, remove() {}};
globalThis.camera = {position: {x: 0, y: 0, z: 0}};
globalThis.sfx = () => {};
globalThis.groundTop = () => 11; /* 平地: 出生 y=12 */
globalThis.getBlock = () => 0;
globalThis.isSolid = () => false;
globalThis.WORLD_H = 64;
globalThis.MOB_TYPES = {
  zombie: {name: '僵尸', hp: 30, dmg: 5, speed: 2.3, range: 2.1, cd: 1.1, h: 1.9, hitR: 0.55},
  mix: {name: '混合编队', hp: 0, dmg: 0, speed: 0, range: 0, cd: 0, h: 2},
};
globalThis.MobCore = require('../js/mob-core.js');
const Mobs = require('../js/mobs.js');

test('变体机制 × 怪物库: render/gait 读 m.look — 变体自带材质批次, 现有怪批次零影响, 缺省路径零变化', () => {
  Mobs.clear(); meshLog.length = 0;
  const z1 = Mobs.spawn('zombie', 10, 10, {});
  assert.strictEqual(z1.look, null, '缺省 spawn: m.look=null(零变化钉)');
  Mobs.spawn('zombie', 12, 12, {});
  Mobs.render();
  assert.ok(meshLog.length > 0, '基座批次已建');
  const zombieMeshes = meshLog.slice();
  for (const b of zombieMeshes) assert.strictEqual(b.count, 2, '两只僵尸并入同批(每型一份材质)');
  /* 缺省路径: 第三只无 look 的僵尸并入既有批次(不新增) */
  Mobs.spawn('zombie', 14, 14, {});
  Mobs.render();
  assert.strictEqual(meshLog.length, zombieMeshes.length,
      '无 opts.look 并入既有批次(缺省路径零变化)');
  /* 变体怪: 自带每槽批次与材质 */
  const v = Mobs.spawn('zombie', 16, 16, {look: 'zombie-rogue'});
  assert.strictEqual(v.look, 'zombie-rogue', 'opts.look 落 m.look');
  assert.strictEqual(v.type, 'zombie', '变体不是新怪种: m.type 不变');
  Mobs.render();
  const variantMeshes = meshLog.slice(zombieMeshes.length);
  assert.strictEqual(variantMeshes.length, zombieMeshes.length, '变体怪自带每槽批次(槽数一致)');
  assert.ok(variantMeshes.every((m) => !zombieMeshes.includes(m)), '批次按 rig 分(变体批与基座批分离)');
  assert.ok(variantMeshes.every((m, i) => m.material !== zombieMeshes[i].material),
      '变体自带材质(每型一份)');
  for (const b of zombieMeshes) assert.strictEqual(b.count, 3, '现有怪批次照常收实例(零影响)');
  for (const b of variantMeshes) assert.strictEqual(b.count, 1, '变体实例入变体批');
  /* gait 消费点: 变体覆写 armStyle 生效 */
  const wp0 = v.walkPhase;
  Mobs.gait(v, 0.016, 2.0, 1.0);
  const sw = Math.sin(wp0 + 2.0 * 0.016 * 3.4) * 0.5 * Math.min(1, 2.0 / 2.2);
  assert.ok(Math.abs(v.pose.armL - (-0.15 + sw * 0.3)) < 1e-9,
      'gait 读 m.look 的 rig(armStyle 覆写生效, 弓手式摆臂)');
  const z4 = Mobs.spawn('zombie', 18, 18, {});
  Mobs.gait(z4, 0.016, 2.0, 1.0);
  assert.strictEqual(z4.pose.armL, -1.45, '缺省 gait 行为零变化(zombie 双臂前伸)');
  /* 间接消费面: 骨架查询与碎块色走变体键 */
  assert.ok(Mobs.hasSlot('zombie-rogue', 'head'), 'hasSlot 经 rigOf 解析变体(继承基座槽)');
  assert.strictEqual(Mobs.debrisColor('zombie-rogue'), 0xabcdef, '碎块色读变体档案(覆写)');
  assert.strictEqual(Mobs.debrisColor('zombie-calm'), 0x5e9440, '碎块色继承基座(未覆写)');
  Mobs.clear();
  meshLog.length = 0;
});
