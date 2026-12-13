import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGeo } from '../parse-geo.mjs';
import { parseAnimation } from '../parse-animation.mjs';
import { stripJsonComments } from '../molang/census.mjs';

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
  })), 'x');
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
  })), 'z');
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

test('非循环动画首帧前钳位（frog tongue 外推修复）', () => {
  const out = parseAnimation({
    animations: {
      'animation.f.tongue': {
        loop: false, animation_length: 1,
        bones: { tongue: { scale: { '0.4': [1, 1, 1], '0.8': [-1, -1, -1] } } },
      },
    },
  }, 'f');
  const frames = out.animations.tongue.tracks.tongue.scale;
  assert.deepEqual(frames[0], [1, 1, 1]);
  assert.deepEqual(frames[4], [1, 1, 1]);
  assert.deepEqual(frames[12], [0, 0, 0]);
  assert.deepEqual(frames[16], [-1, -1, -1]);
  assert.deepEqual(frames[20], [-1, -1, -1]);
});

test('cube 级 pivot/rotation 保留', () => {
  const out = parseGeo(JSON.parse(JSON.stringify({
    'geometry.c.v1.8': {
      bones: [{
        name: 'b', pivot: [0, 0, 0],
        cubes: [{ origin: [0, 0, 0], size: [1, 1, 1], pivot: [0.5, 0.5, 0.5], rotation: [0, 45, 0], uv: [0, 0] }],
      }],
    },
  })), 'c');
  assert.deepEqual(out.bones[0].cubes[0].pivot, [0.5, 0.5, 0.5]);
  assert.deepEqual(out.bones[0].cubes[0].rotation, [0, 45, 0]);
});

test('骨级 mirror 继承与骨级 inflate 下传', () => {
  const out = parseGeo(JSON.parse(JSON.stringify({
    'geometry.m.v1.8': {
      bones: [{
        name: 'a', pivot: [0, 0, 0], mirror: true, inflate: 0.25,
        cubes: [
          { origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0] },
          { origin: [1, 0, 0], size: [1, 1, 1], uv: [0, 0], mirror: false, inflate: 0.5 },
        ],
      }, {
        name: 'b', pivot: [0, 0, 0],
        cubes: [{ origin: [0, 0, 0], size: [1, 1, 1], uv: [0, 0] }],
      }],
    },
  })), 'm');
  assert.equal(out.bones[0].cubes[0].mirror_uv, true);
  assert.equal(out.bones[0].cubes[0].inflate, 0.25);
  assert.equal(out.bones[0].cubes[1].mirror_uv, undefined);
  assert.equal(out.bones[0].cubes[1].inflate, 0.5);
  assert.equal(out.bones[1].cubes[0].mirror_uv, undefined);
  assert.equal(out.bones[1].cubes[0].inflate, undefined);
});

test('bind_pose_rotation / hidden / translucent 保留', () => {
  const out = parseGeo(JSON.parse(JSON.stringify({
    'geometry.p.v1.8': {
      bones: [
        { name: 'body', pivot: [0, 19, 2], bind_pose_rotation: [90, 0, 0], translucent: true, cubes: [{ origin: [-4, 13, -5], size: [8, 16, 6], uv: [28, 8] }] },
        { name: 'cap', pivot: [0, 0, 0], hidden: true },
      ],
    },
  })), 'p');
  assert.deepEqual(out.bones[0].bind_pose_rotation, [90, 0, 0]);
  assert.equal(out.bones[0].translucent, true);
  assert.equal(out.bones[1].hidden, true);
});

test(':parent 继承合并（witch 同名合并 cubes + hat 追加）', () => {
  const parentJson = {
    'geometry.base.v1.8': {
      bones: [
        { name: 'head', pivot: [0, 24, 0], cubes: [{ origin: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0] }] },
        { name: 'nose', parent: 'head', pivot: [0, 26, 0], cubes: [{ origin: [-1, 23, -6], size: [2, 4, 2], uv: [24, 0] }] },
      ],
    },
  };
  const childJson = {
    'geometry.witch.v1.8:geometry.base.v1.8': {
      texturewidth: 64, textureheight: 128,
      bones: [
        { name: 'nose', parent: 'head', cubes: [{ origin: [0, 25, -6.75], size: [1, 1, 1], uv: [0, 0], inflate: -0.25 }] },
        { name: 'hat', parent: 'head', pivot: [-5, 32, -5], cubes: [{ origin: [-5, 32, -5], size: [10, 2, 10], uv: [0, 64] }] },
      ],
    },
  };
  const out = parseGeo(childJson, 'witch', { resolveParent: () => parentJson });
  assert.deepEqual(out.texture, [64, 128]);
  assert.deepEqual(out.bones.map((b) => b.name), ['head', 'nose', 'hat']);
  const nose = out.bones.find((b) => b.name === 'nose');
  assert.equal(nose.cubes.length, 2);
  assert.deepEqual(nose.pivot, [0, 26, 0]);
  assert.deepEqual(nose.cubes[1].inflate, -0.25);
});

test(':parent 继承 childBonePrefix（羊毛层挂裸骨）', () => {
  const json = {
    'geometry.sheared.v1.8': {
      bones: [
        { name: 'body', pivot: [0, 19, 2], bind_pose_rotation: [90, 0, 0], cubes: [{ origin: [-4, 13, -5], size: [8, 16, 6], uv: [28, 8] }] },
        { name: 'leg0', parent: 'body', pivot: [-3, 12, 7], cubes: [{ origin: [-5, 0, 5], size: [4, 12, 4], uv: [0, 16] }] },
      ],
    },
    'geometry.woolly.v1.8:geometry.sheared.v1.8': {
      bones: [
        { name: 'body', pivot: [0, 19, 2], bind_pose_rotation: [90, 0, 0], cubes: [{ origin: [-4, 13, -5], size: [8, 16, 6], uv: [28, 40], inflate: 1.75 }] },
        { name: 'leg0', parent: 'body', pivot: [-3, 12, 7], cubes: [{ origin: [-5, 6, 5], size: [4, 6, 4], uv: [0, 48], inflate: 0.5 }] },
      ],
    },
  };
  const out = parseGeo(json, 'geometry.woolly.v1.8:geometry.sheared.v1.8', { childBonePrefix: 'wool_' });
  assert.deepEqual(out.bones.map((b) => b.name), ['body', 'leg0', 'wool_body', 'wool_leg0']);
  const wb = out.bones.find((b) => b.name === 'wool_body');
  assert.equal(wb.parent, 'body');
  assert.deepEqual(wb.bind_pose_rotation, [90, 0, 0]);
  assert.deepEqual(wb.cubes[0].uv.box, [28, 40, 8, 16, 6]);
  const wl = out.bones.find((b) => b.name === 'wool_leg0');
  assert.equal(wl.parent, 'leg0');
  assert.equal(wl.cubes[0].inflate, 0.5);
});

test('stripJsonComments 剥离行尾与块注释且保留字符串内容', () => {
  const src = '{\n  "a": 1, // 行尾注释\n  "b": "http://x/*保留*/", /* 块\n注释 */\n  "c": [2]\n}';
  const out = JSON.parse(stripJsonComments(src));
  assert.equal(out.a, 1);
  assert.equal(out.b, 'http://x/*保留*/');
  assert.deepEqual(out.c, [2]);
  assert.equal(stripJsonComments('a/*x*/b'), 'ab');
  assert.equal(stripJsonComments('a//x\nb'), 'a\nb');
});
