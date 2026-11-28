'use strict';
/* ============================================================
   I-1 金样锁装具 (T-W6a C4, 拆解件 §12.3 表 E) — 测试侧共享装具
   ------------------------------------------------------------
   全整块世界 14 场景 × 3 帧长的逐帧物理读数采集器: 每帧 8 读数
   (x/y/z/vx/vy/贴地/落地事件/落差读数)按 1e-4 量化后 FNV-1a 32 位哈希,
   每场景每帧长一条。基线由红方对改前现码跑出后落成字面量(拆解件 §12.2
   C4 红相 1)——金样一经落定, T-W6a 本票任何卡不得改, 改=I-1 破
   (盒级碰撞+步高对没有细件的世界与今日逐帧零偏差, 方案保险丝)。
   装载链与 voxel.test.js 同惯例(vm 共享词法环境), 含 shape-core.js
   (T-W6a C2 装具清单 gate: 凡装载 voxel.js 必同列 shape-core.js)。
   场景表 SCENES_E=拆解件 §12.3 表 E 逐行誊抄(布景/起步/输入/时长/自动跳),
   自检锚(表 E 末列)由测试文件断言, 本装具只负责驱动的单一权威。
   确定性口径: 零 Math.random(全整块场景无随机源), 同输入必同哈希。
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/* 引擎装载: config → shape-core → voxel(vm 镜像浏览器 <script defer> 序) */
function loadEngine() {
  const ctx = vm.createContext({console,
    location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
  for (const f of ['config.js', 'shape-core.js', 'voxel.js']) {
    vm.runInContext(
        fs.readFileSync(path.join(__dirname, '..', '..', 'js', f), 'utf8'),
        ctx, {filename: f});
  }
  /* input.js 占位(physics 调用期读取; voxel.test.js 同款) */
  vm.runInContext('var keys = {}; var touchMove = {x:0, y:0}; var touchSprint = false;', ctx);
  vm.runInContext(`
    globalThis.__v = {
      world, getBlock, setBlockRaw, isSolid, pos, vel, physics, collides,
      keys, PLAYER, worldEvents, GLIDE, WORLD_H,
      get onGround(){ return onGround; }, set onGround(v){ onGround = v; },
      get yaw(){ return yaw; }, set yaw(v){ yaw = v; },
      get flyMode(){ return flyMode; }, set flyMode(v){ flyMode = v; },
    };
  `, ctx);
  return ctx.__v;
}

function fill(v, x0, y0, z0, x1, y1, z1, id) {
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) v.setBlockRaw(x, y, z, id);
    }
  }
}

/* 标准世界(§12.0): x 0..47 × z 14..27 地板 y0..10 石头, 走廊 z=20..21
   中线 z=20.5, 地表站立面 y=11 */
function baseGround(v) {
  fill(v, 0, 0, 14, 47, 10, 27, 3);
}

/* FNV-1a 32 位: 逐字节吸积(量化十进制串逐字符) */
function fnv1a(h, str) {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
const q4 = (x) => String(Math.round(x * 10000)); /* 1e-4 量化 */

/* ---------- 表 E: 14 个全整块场景(拆解件 §12.3 逐行誊抄) ----------
   yaw: 东 −π/2 · 西 π/2 · 北 0 · 南 π(§12.0); input:
   walk=按住 KeyW · jump=只有第 1 帧按 Space · walkjump=走+首帧跳 ·
   none=无; extraKey=E13/E14 的横移键 */
const SCENES_E = [
  {key: 'E1', build: (v) => {
    baseGround(v);
  }, start: [10, 11, 20.5], yaw: -Math.PI / 2,
  input: 'walk', dur: 2.5, auto: false},
  {key: 'E2', build: (v) => {
    baseGround(v);
  }, start: [12.5, 11, 20.5], yaw: 0,
  input: 'jump', dur: 1.5, auto: false},
  {key: 'E3', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 20, 12, 11, 21, 3);
  }, start: [10, 11, 20.5], yaw: -Math.PI / 2, input: 'walk', dur: 2, auto: false},
  {key: 'E4', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 20, 12, 11, 21, 3);
  }, start: [10, 11, 20.5], yaw: -Math.PI / 2, input: 'walk', dur: 2, auto: true},
  {key: 'E5', build: (v) => {
    baseGround(v);
  }, start: [12.5, 15, 20.5], yaw: 0,
  input: 'none', dur: 2, auto: false, air: true},
  {key: 'E6', build: (v) => {
    baseGround(v);
    fill(v, 13, 13, 20, 13, 13, 21, 3);
  }, start: [13.5, 11, 20.5], yaw: 0, input: 'jump', dur: 1, auto: false},
  {key: 'E7', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 20, 12, 11, 21, 6);
    fill(v, 12, 12, 20, 12, 12, 21, 6);
    fill(v, 13, 11, 20, 13, 11, 21, 3);
  }, start: [13.8, 12, 20.5], yaw: Math.PI / 2, input: 'walkjump', dur: 2.5, auto: false},
  {key: 'E8', build: (v) => {
    baseGround(v);
    fill(v, 0, 11, 20, 12, 11, 21, 3);
  }, start: [10, 12, 20.5], yaw: -Math.PI / 2, input: 'walk', dur: 2, auto: false},
  {key: 'E9', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 20, 12, 11, 21, 3);
    fill(v, 13, 11, 20, 13, 12, 21, 3);
    fill(v, 14, 11, 20, 14, 13, 21, 3);
  }, start: [10, 11, 20.5], yaw: -Math.PI / 2, input: 'walk', dur: 3.5, auto: true},
  {key: 'E10', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 19, 16, 11, 19, 3);
    fill(v, 12, 11, 22, 16, 11, 22, 3);
  }, start: [10, 11, 20.2], yaw: -Math.PI / 2 + 0.35, input: 'walk', dur: 1.5, auto: false},
  {key: 'E11', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 20, 12, 11, 21, 3);
  }, start: [12.5, 11, 20.5], yaw: 0, input: 'none', dur: 1, auto: false},
  {key: 'E12', build: (v) => {
    baseGround(v);
  }, start: [0.5, 11, 20.5], yaw: Math.PI / 2,
  input: 'walk', dur: 1, auto: false},
  {key: 'E13', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 14, 12, 11, 19, 3);
  }, start: [10, 11, 18.5], yaw: -Math.PI / 2, input: 'walk', extraKey: 'KeyA',
  dur: 1.5, auto: false},
  {key: 'E14', build: (v) => {
    baseGround(v);
    fill(v, 12, 11, 14, 12, 11, 19, 3);
  }, start: [10, 11, 18.2], yaw: -Math.PI / 2, input: 'walk', extraKey: 'KeyD',
  dur: 1.5, auto: false},
];

/* 驱动一个场景: 建 → 置起步 → 按输入跑满 dur → 逐帧 8 读数吸积哈希。
   返回 {hash(16 进制), maxY(期间最高脚高), jumpFrames(自动跳帧),
   landCount(落地事件帧数), end:[x,y,z](终位)}。
   帧读数口径(§12.0): 帧前清 land/landFall; 帧后记 8 读数。
   自动跳帧=本帧未按 Space ∧ 帧首 |vy|≤0.01 ∧ 帧末 vel.y===PLAYER.jump。 */
function runScene(v, scene, dt) {
  v.world.clear();
  scene.build(v);
  v.pos.set(scene.start[0], scene.start[1], scene.start[2]);
  v.vel.set(0, 0, 0);
  /* 起步贴地态(§12.0 起步口径): 站立起步=贴地(Space 跳门 Space∧onGround
     才能开), 空中起步(E5 高处落下)标 air → onGround=false */
  v.onGround = !scene.air;
  v.yaw = scene.yaw;
  for (const k of Object.keys(v.keys)) delete v.keys[k];
  v.keys[scene.extraKey || '_none_'] = false; /* extraKey 槽位占位(帧循环内按需置真) */
  v.PLAYER.autoJump = scene.auto;
  let h = 0x811c9dc5;
  let maxY = scene.start[1];
  let jumpFrames = 0;
  let landCount = 0;
  let stepFrames = 0;
  const frames = Math.round(scene.dur / dt);
  for (let i = 0; i < frames; i++) {
    v.keys['KeyW'] = scene.input.indexOf('walk') === 0;
    v.keys['Space'] = scene.input.indexOf('jump') >= 0 ? i === 0 : false;
    if (scene.extraKey) v.keys[scene.extraKey] = true;
    v.worldEvents.land = false;
    v.worldEvents.landFall = 0;
    const vy0 = v.vel.y;
    const y0 = v.pos.y;
    const pressJump = v.keys['Space'];
    v.physics(dt);
    h = fnv1a(h, q4(v.pos.x)); h = fnv1a(h, q4(v.pos.y)); h = fnv1a(h, q4(v.pos.z));
    h = fnv1a(h, q4(v.vel.x)); h = fnv1a(h, q4(v.vel.y));
    h = fnv1a(h, v.onGround ? '1' : '0');
    h = fnv1a(h, v.worldEvents.land ? '1' : '0');
    h = fnv1a(h, q4(v.worldEvents.land ? v.worldEvents.landFall : 0));
    if (v.pos.y > maxY) maxY = v.pos.y;
    if (v.worldEvents.land) landCount++;
    if (!pressJump && Math.abs(vy0) <= 0.01 && v.vel.y === v.PLAYER.jump) jumpFrames++;
    /* 步高帧(§12.0 口径): 帧末贴地 ∧ 本帧 Δy ≥ 0.25 ∧ 帧首帧末 |vy| ≤ 0.01
       (贴地抬升、没起跳、也不是挤压弹起——C4 态恒 0, C5 绿后细件低沿生效) */
    if (v.onGround && v.pos.y - y0 >= 0.25 &&
        Math.abs(vy0) <= 0.01 && Math.abs(v.vel.y) <= 0.01) stepFrames++;
  }
  v.keys['KeyW'] = false; v.keys['Space'] = false;
  if (scene.extraKey) v.keys[scene.extraKey] = false;
  return {hash: h.toString(16), maxY, jumpFrames, landCount, stepFrames,
    end: [v.pos.x, v.pos.y, v.pos.z]};
}

/* 三档帧长键(§12.0): 1/60 · 1/30 · 0.05 */
const DT_KEYS = [['d60', 1 / 60], ['d30', 1 / 30], ['d50', 0.05]];

/* 全量采集: {E1: {d60: {...}, d30: {...}, d50: {...}}, ...}(每场景独立引擎) */
function captureAll() {
  const out = {};
  for (const scene of SCENES_E) {
    out[scene.key] = {};
    for (const [k, dt] of DT_KEYS) {
      out[scene.key][k] = runScene(loadEngine(), scene, dt);
    }
  }
  return out;
}

module.exports = {loadEngine, runScene, captureAll, SCENES_E, DT_KEYS, fill, baseGround};
