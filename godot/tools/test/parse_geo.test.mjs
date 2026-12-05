// ==== parse_geo.test.mjs ====
// 名称: parse_geo_test
// 职责: W7-01 验收 6——parse-geo 盒式 UV 展开四组 + parse-animation
//       （Molang 跳过计数 / 线性插值中点 / loop 环绕插值）
// 用法: node --test godot/tools/test/parse_geo.test.mjs
// 边界: Node 内建 test runner，零 npm 依赖；不跑 Godot
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGeo } from '../parse-geo.mjs';
import { parseAnimation } from '../parse-animation.mjs';

// ---- 盒式 UV 展开四组（真实数据：zombie 头 / 体，creeper 腿，spider 腿）----
test('盒式 UV 展开四组', () => {
  const zombie = parseGeo(JSON.parse(
    JSON.stringify({
      'geometry.zombie.v1.8': {
        texturewidth: 64, textureheight: 32,
        bones: [
          { name: 'head', pivot: [0, 24, 0], cubes: [{ origin: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0] }] },
          { name: 'body', pivot: [0, 24, 0], cubes: [{ origin: [-4, 12, -2], size: [8, 12, 4], uv: [16, 16] }] },
        ],
      },
    })), 'zombie');
  // ① zombie 头：box = [u, v, sx, sy, sz]
  assert.deepEqual(zombie.bones[0].cubes[0].uv.box, [0, 0, 8, 8, 8]);
  // ② zombie 体：非方形尺寸也按原 size 展开
  assert.deepEqual(zombie.bones[1].cubes[0].uv.box, [16, 16, 8, 12, 4]);
  const creeper = parseGeo(JSON.parse(
    JSON.stringify({
      'geometry.creeper.v1.8': {
        texturewidth: 64, textureheight: 32,
        bones: [{ name: 'leg0', pivot: [0, 6, 0], cubes: [{ origin: [-4, 0, 2], size: [4, 6, 4], uv: [0, 16] }] }],
      },
    })), 'creeper');
  // ③ creeper 腿
  assert.deepEqual(creeper.bones[0].cubes[0].uv.box, [0, 16, 4, 6, 4]);
  const spider = parseGeo(JSON.parse(
    JSON.stringify({
      'geometry.spider.v1.8': {
        texturewidth: 64, textureheight: 32,
        bones: [{ name: 'leg0', pivot: [0, 8, 0], cubes: [{ origin: [-19, 8, 1], size: [16, 2, 2], uv: [18, 0] }] }],
      },
    })), 'spider');
  // ④ spider 腿（16×2×2 扁长体）
  assert.deepEqual(spider.bones[0].cubes[0].uv.box, [18, 0, 16, 2, 2]);
});

test('per-face UV 原样保留；mirror_uv 保留', () => {
  const out = parseGeo(JSON.parse(JSON.stringify({
    'geometry.x.v1.8': {
      bones: [{
        name: 'b', pivot: [0, 0, 0],
        cubes: [{
          origin: [0, 0, 0], size: [1, 1, 1], mirror: true,
          uv: { north: [0, 0, 1, 1], south: [2, 0, 1, 1] },
        }],
      }],
    },
  }), 'x'));
  assert.deepEqual(out.bones[0].cubes[0].uv.faces, { north: [0, 0, 1, 1], south: [2, 0, 1, 1] });
  assert.equal(out.bones[0].cubes[0].mirror_uv, true);
});

test('neverRender 辅助骨过滤（zombie 10 → 6 口径）', () => {
  const out = parseGeo(JSON.parse(JSON.stringify({
    'geometry.z.v1.8': {
      bones: [
        { name: 'head', pivot: [0, 24, 0] },
        { name: 'hat', pivot: [0, 24, 0], neverRender: true },
        { name: 'waist', pivot: [0, 12, 0], neverRender: true },
      ],
    },
  }), 'z'));
  assert.deepEqual(out.bones.map((b) => b.name), ['head']);
  assert.deepEqual(out.filtered_never_render, ['hat', 'waist']);
});

// ---- Molang 轨道跳过计数 ----
test('Molang 轨道整条跳过并计数', () => {
  const out = parseAnimation({
    animations: {
      'animation.m.walk': {
        loop: true, animation_length: 1,
        bones: {
          leftLeg: { rotation: { '0.0': [0, 0, 0], '0.5': ['math.sin(query.anim_time * 90)', 0, 0] } },
          body: { rotation: { '0.0': ['query.life_time', 0, 0] } },
          head: { rotation: { '0.0': [1, 2, 3], '1.0': [4, 5, 6] } },
        },
      },
    },
  }, 'm');
  assert.equal(out.skipped_molang.walk, 2); // leftLeg / body 两轨跳过
  assert.equal(Object.keys(out.animations.walk.tracks).length, 1); // 只剩 head
  assert.ok(out.animations.walk.tracks.head.rot);
});

// ---- 线性插值中点 ----
test('线性插值中点值', () => {
  const out = parseAnimation({
    animations: {
      'animation.m.a': {
        loop: false, animation_length: 1,
        bones: { head: { rotation: { '0.0': [0, 0, 0], '1.0': [10, 20, 30] } } },
      },
    },
  }, 'm');
  const frames = out.animations.a.tracks.head.rot; // 21 帧（1 s × 20 Hz）
  assert.equal(frames.length, 21);
  assert.deepEqual(frames[10], [5, 10, 15]); // t=0.5 中点
  assert.deepEqual(frames[0], [0, 0, 0]);
  assert.deepEqual(frames[20], [10, 20, 30]);
});

// ---- loop 环绕插值 ----
test('loop 环绕插值', () => {
  const out = parseAnimation({
    animations: {
      'animation.m.l': {
        loop: true, animation_length: 1,
        bones: { head: { rotation: { '0.0': [0, 0, 0], '0.5': [10, 0, 0] } } },
      },
    },
  }, 'm');
  const frames = out.animations.l.tracks.head.rot; // 末帧环绕回首帧
  assert.equal(frames.length, 21);
  assert.deepEqual(frames[20], [0, 0, 0]); // t=1.0 环回首帧 [0,0,0]
  assert.deepEqual(frames[10], [10, 0, 0]); // t=0.5 = 关键帧
  assert.deepEqual(frames[15], [5, 0, 0]); // t=0.75 → 末帧与首帧环绕中点
});
