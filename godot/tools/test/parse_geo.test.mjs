import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGeo } from '../parse-geo.mjs';
import { parseAnimation } from '../parse-animation.mjs';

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
  assert.deepEqual(zombie.bones[0].cubes[0].uv.box, [0, 0, 8, 8, 8]);
  assert.deepEqual(zombie.bones[1].cubes[0].uv.box, [16, 16, 8, 12, 4]);
  const creeper = parseGeo(JSON.parse(
    JSON.stringify({
      'geometry.creeper.v1.8': {
        texturewidth: 64, textureheight: 32,
        bones: [{ name: 'leg0', pivot: [0, 6, 0], cubes: [{ origin: [-4, 0, 2], size: [4, 6, 4], uv: [0, 16] }] }],
      },
    })), 'creeper');
  assert.deepEqual(creeper.bones[0].cubes[0].uv.box, [0, 16, 4, 6, 4]);
  const spider = parseGeo(JSON.parse(
    JSON.stringify({
      'geometry.spider.v1.8': {
        texturewidth: 64, textureheight: 32,
        bones: [{ name: 'leg0', pivot: [0, 8, 0], cubes: [{ origin: [-19, 8, 1], size: [16, 2, 2], uv: [18, 0] }] }],
      },
    })), 'spider');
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
  assert.equal(out.skipped_molang.walk, 2);
  assert.equal(Object.keys(out.animations.walk.tracks).length, 1);
  assert.ok(out.animations.walk.tracks.head.rot);
});

test('线性插值中点值', () => {
  const out = parseAnimation({
    animations: {
      'animation.m.a': {
        loop: false, animation_length: 1,
        bones: { head: { rotation: { '0.0': [0, 0, 0], '1.0': [10, 20, 30] } } },
      },
    },
  }, 'm');
  const frames = out.animations.a.tracks.head.rot;
  assert.equal(frames.length, 21);
  assert.deepEqual(frames[10], [5, 10, 15]);
  assert.deepEqual(frames[0], [0, 0, 0]);
  assert.deepEqual(frames[20], [10, 20, 30]);
});

test('loop 环绕插值', () => {
  const out = parseAnimation({
    animations: {
      'animation.m.l': {
        loop: true, animation_length: 1,
        bones: { head: { rotation: { '0.0': [0, 0, 0], '0.5': [10, 0, 0] } } },
      },
    },
  }, 'm');
  const frames = out.animations.l.tracks.head.rot;
  assert.equal(frames.length, 21);
  assert.deepEqual(frames[20], [0, 0, 0]);
  assert.deepEqual(frames[10], [10, 0, 0]);
  assert.deepEqual(frames[15], [5, 0, 0]);
});
