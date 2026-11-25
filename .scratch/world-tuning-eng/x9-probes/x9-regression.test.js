'use strict';
/* x9-regression.test.js — 建议并入 test/voxel.test.js「自动跳」段的回归测试草稿(诊断件, 未并入产线、未提交)。
   装具口径与 test/voxel.test.js 的 loadVoxel 同款: 同一 vm context 依次执行 config.js + voxel.js,
   输入直写 touchMove / touchSprint(= js/input.js joyMove 的输出面)。
   跑法(基线 62a1fff: 前三条应红、第四条应绿):
     node --test .scratch/world-tuning-eng/x9-probes/x9-regression.test.js
   跑法(内存补丁 E: 四条应全绿):
     $env:X9_FIX='E'; node --require ./.scratch/world-tuning-eng/x9-probes/fix-preload.cjs --test .scratch/world-tuning-eng/x9-probes/x9-regression.test.js
   「起跳」信号: physics(dt) 返回后 vel.y === PLAYER.jump(未按 Space ⇒ 只能来自自动跳分支)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const DT = 1 / 60;

function loadVoxel() {
  const ctx = vm.createContext({console});
  for (const f of ['config.js', 'voxel.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext('var keys = {}; var touchMove = {x:0, y:0}; var touchSprint = false;', ctx);
  vm.runInContext(`
    globalThis.__v = {
      world, getBlock, setBlockRaw, isSolid, pos, vel, collides, physics, collidesAtPlayer, worldEvents,
      setFly, keys, touchMove, touchSprint,
      get onGround(){ return onGround; }, set onGround(v){ onGround = v; },
      get yaw(){ return yaw; }, set yaw(v){ yaw = v; },
      get flyMode(){ return flyMode; }, set flyMode(v){ flyMode = v; },
      PLAYER, WORLD_W, WORLD_D, WORLD_H, BLOCKS,
    };
  `, ctx);
  return ctx.__v;
}
function fill(v, x0, y0, z0, x1, y1, z1, id) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) v.setBlockRaw(x, y, z, id);
}
/* 驱动一段: 落稳一帧后按住摇杆 (tx, ty) 跑 frames 帧; 返回起跳帧数 / 最高脚底 / 最高贴地脚底 / 终点 */
function drive(v, x, y, z, yawV, tx, ty, frames) {
  v.pos.set(x, y, z); v.vel.set(0, 0, 0); v.onGround = true; v.flyMode = false; v.yaw = yawV;
  v.touchMove.x = 0; v.touchMove.y = 0; v.touchSprint = false;
  v.physics(DT);
  v.touchMove.x = tx; v.touchMove.y = ty;
  let jumps = 0; let maxY = v.pos.y; let maxGroundY = v.pos.y;
  for (let i = 0; i < frames; i++) {
    v.physics(DT);
    if (v.vel.y === v.PLAYER.jump) jumps++;
    if (v.pos.y > maxY) maxY = v.pos.y;
    if (v.onGround && v.pos.y > maxGroundY) maxGroundY = v.pos.y;
  }
  v.touchMove.x = 0; v.touchMove.y = 0;
  return {jumps, maxY, maxGroundY, end: {x: v.pos.x, y: v.pos.y, z: v.pos.z}};
}
const RAD = Math.PI / 180;

test('physics: autoJump 门洞误跳回归(触屏 X9)——肩擦门框斜穿 2 格高门洞, 全程不起跳、脚底不抬高', () => {
  const v = loadVoxel();
  v.PLAYER.autoJump = true;
  fill(v, 40, 10, 40, 54, 10, 54, 3); /* 地板 y=10(门墙两侧都铺到) */
  fill(v, 40, 11, 50, 54, 13, 50, 3); /* 门墙 z=50 层, y11..13(1 格厚) */
  v.setBlockRaw(47, 11, 50, 0); v.setBlockRaw(47, 12, 50, 0); /* 1 宽 × 2 高门洞 x=47; y13 门楣 */
  const hx = v.PLAYER.hx;
  /* 人物在门墙层内、肩(东)贴门框 x=48 列; 摇杆推幅 0.6、偏 30°(面北, 右偏 = 朝东门框) */
  const r = drive(v, 48 - hx, 11, 50.5, 0, 0.6 * Math.sin(30 * RAD), -0.6 * Math.cos(30 * RAD), 90);
  assert.strictEqual(r.jumps, 0, '门洞里不得自动起跳: jumps=' + r.jumps + ' maxY=' + r.maxY + ' end=' + JSON.stringify(r.end));
  assert.strictEqual(r.maxY, 11, '脚底不得被抬高');
  assert.ok(r.end.z + hx < 50, '应已穿过门洞');
});

test('physics: autoJump 前探距离不随摇杆推幅变大——轻推(推幅 0.2)直撞 2 格高墙不跳', () => {
  const v = loadVoxel();
  v.PLAYER.autoJump = true;
  fill(v, 40, 10, 36, 50, 10, 44, 3); /* 地板 */
  fill(v, 40, 11, 40, 50, 12, 40, 3); /* 2 格高墙 z=40 层(1 格厚), 墙后(北侧 z<40)是空的 */
  const r = drive(v, 45.5, 11, 43.5, 0, 0, -0.2, 240); /* 面北轻推直走 4 秒 */
  assert.strictEqual(r.jumps, 0, '2 格高墙前不得自动起跳(更不得连跳): jumps=' + r.jumps + ' maxY=' + r.maxY);
  assert.strictEqual(r.maxY, 11, '脚底不得被抬高');
});

test('physics: autoJump 墙端误跳回归——贴 3 格高墙斜走向墙的自由端, 不起跳', () => {
  const v = loadVoxel();
  v.PLAYER.autoJump = true;
  fill(v, 40, 10, 36, 54, 10, 46, 3); /* 地板 */
  fill(v, 40, 11, 40, 46, 13, 40, 3); /* 3 格高墙 z=40 层, x40..46; 自由端 x=47 */
  const hx = v.PLAYER.hx;
  /* 面东(+x)贴墙南面, 摇杆推幅 0.6、向墙(左)偏 30°, 走到越过墙端 */
  const r = drive(v, 44.5, 11, 41 + hx, -Math.PI / 2, -0.6 * Math.sin(30 * RAD), -0.6 * Math.cos(30 * RAD), 60);
  assert.strictEqual(r.jumps, 0, '墙端不得自动起跳: jumps=' + r.jumps + ' maxY=' + r.maxY + ' end=' + JSON.stringify(r.end));
  assert.ok(r.end.x - hx > 47, '应已越过墙端');
  assert.strictEqual(r.maxY, 11, '脚底不得被抬高');
});

test('physics: autoJump 仍能爬 1 格台阶(阳性守卫)——轻推 0.2 / 斜 45° 推幅 0.6 / 头顶 3 格净空', () => {
  const v = loadVoxel();
  v.PLAYER.autoJump = true;
  fill(v, 40, 10, 30, 54, 10, 46, 3); /* 地板 */
  fill(v, 40, 10, 30, 54, 10, 40, 3); fill(v, 40, 11, 30, 54, 11, 40, 3); /* 台阶顶面 y=12(11 格深) */
  fill(v, 40, 14, 30, 54, 14, 46, 3); /* 顶: 低处净空 3, 台阶上净空 2 */
  const hz = v.PLAYER.hz;
  const a = drive(v, 47.5, 11, 41 + hz, 0, 0, -0.2, 90); /* 轻推直走 */
  assert.ok(a.jumps >= 1 && a.maxGroundY >= 12 - 1e-6, '轻推 0.2 应自动跳上台阶: ' + JSON.stringify(a));
  const b = drive(v, 44.5, 11, 41 + hz, 0, 0.6 * Math.sin(45 * RAD), -0.6 * Math.cos(45 * RAD), 120); /* 斜 45° 贴面滑 */
  assert.ok(b.jumps >= 1 && b.maxGroundY >= 12 - 1e-6, '斜 45° 应自动跳上台阶: ' + JSON.stringify(b));
});
