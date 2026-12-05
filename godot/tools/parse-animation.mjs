// ==== parse-animation.mjs ====
// 名称: parse-animation
// 职责: bedrock animations/*.animation.json → 20 Hz 采样 JSON；Molang 轨道整条跳过并计数
// 用法: import { parseAnimation } from './parse-animation.mjs'
//       或 node godot/tools/parse-animation.mjs <in.animation.json> <out.json> [--id <id>]
// 边界: 零依赖(Node >= 20)；只采样常量关键帧 + 线性插值；不实现 Molang 求值（W9 评估，R1）
// 采样: 帧 k 时间 k/20；相邻关键帧线性插值；loop 真首尾环绕、非 loop 钳到末帧；
//       animation_length 缺省 = 最大关键帧时间；loop 缺省 false；
//       rotation 单位度、position 单位像素——只插值不换算（W7-03 换算）
// 过滤: 只取 animation.<id>.<name> 前缀动画，<name> 作键（animation.zombie.walk → walk）；
//       轨道任一关键帧含 query./variable./math./context. → 整条轨道跳过，skipped_molang[<name>] += 1
import fs from 'node:fs';

const SAMPLE_RATE = 20;
const MOLANG = /\b(query|variable|math|context)\s*\./;

function isMolang(v) {
  return typeof v === 'string' && MOLANG.test(v);
}

// 关键帧值 → [x,y,z]；数组形（三轴表达式数组）视为 t=0 单帧；对象形取 post
function kfValue(v) {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if (v.post !== undefined) return Array.isArray(v.post) ? v.post : [v.post];
    return null;
  }
  if (typeof v === 'number') return [v, v, v];
  return null;
}

// 轨道原始值 → 关键帧表 [[t, [x,y,z]],…]；含 Molang → null（整轨跳过）
function extractKeyframes(raw) {
  const frames = [];
  if (Array.isArray(raw) && raw.length === 3) {
    // 无时间键的三轴数组 = t=0 单帧；任一轴 Molang → 跳过
    if (raw.some(isMolang)) return null;
    const v = raw.map(Number);
    if (v.some((n) => !Number.isFinite(n))) return null;
    frames.push([0, v]);
    return frames;
  }
  if (!raw || typeof raw !== 'object') return null;
  for (const [tKey, val] of Object.entries(raw)) {
    const t = typeof tKey === 'number' ? tKey : Number(tKey);
    if (!Number.isFinite(t)) return null; // 非数值时间（一般不会出现）→ 视为不可采样
    let v = kfValue(val);
    if (!v) return null;
    if (v.some((c) => typeof c === 'string')) {
      if (v.some(isMolang)) return null;
      v = v.map(Number);
    }
    if (!v.every((n) => Number.isFinite(n))) return null;
    frames.push([t, v]);
  }
  frames.sort((a, b) => a[0] - b[0]);
  return frames;
}

// 帧时刻 t 插值：frames 升序；loop 真首尾环绕（首帧 p0 末帧 p1，跨段按环绕插）
function sampleAt(frames, t, length, loop) {
  const n = frames.length;
  if (n === 1) return frames[0][1];
  if (loop) {
    const span = length > 0 ? length : frames[n - 1][0];
    t = ((t % span) + span) % span;
    // 末帧与首帧之间按环绕插（末帧时间视作 span）
    if (t >= frames[n - 1][0]) {
      const t0 = frames[n - 1][0];
      const t1 = span;
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      const a = frames[n - 1][1], b = frames[0][1];
      return a.map((x, i) => x + (b[i] - x) * f);
    }
  } else if (t >= frames[n - 1][0]) {
    return frames[n - 1][1];
  }
  for (let i = 0; i < n - 1; i++) {
    const [t0, a] = frames[i];
    const [t1, b] = frames[i + 1];
    if (t <= t1) {
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      return a.map((x, j) => x + (b[j] - x) * f);
    }
  }
  return frames[n - 1][1];
}

const KIND_KEY = { rotation: 'rot', position: 'pos', scale: 'scale' };

export function parseAnimation(json, id) {
  const all = json.animations || {};
  const animations = {};
  const skipped = {};
  for (const [name, anim] of Object.entries(all)) {
    // 按 id 过滤前缀：animation.<id>.<其余整体>（bob.v1.0 这类带版本尾也完整保留）
    const m = name.match(/^animation\.([A-Za-z0-9_]+)\.(.+)$/);
    if (!m || m[1] !== id) continue;
    const short = m[2];
    const loop = anim.loop === true;
    const bones = anim.bones || {};
    // 动画长度：缺省 = 最大关键帧时间
    let maxT = 0;
    const rawTracks = {};
    for (const [bone, chans] of Object.entries(bones)) {
      for (const [kind, raw] of Object.entries(chans)) {
        if (!KIND_KEY[kind]) continue;
        const frames = extractKeyframes(raw);
        if (frames === null) {
          skipped[short] = (skipped[short] || 0) + 1;
          continue; // Molang / 不可采样 → 整轨跳过
        }
        rawTracks[bone + '|' + kind] = frames;
        for (const [t] of frames) if (t > maxT) maxT = t;
      }
    }
    const length = anim.animation_length !== undefined ? Number(anim.animation_length) : maxT;
    const frameCount = length <= 0 ? 1 : Math.round(length * SAMPLE_RATE) + 1;
    const tracks = {};
    for (const [key, frames] of Object.entries(rawTracks)) {
      const [bone, kind] = key.split('|');
      const out = [];
      for (let k = 0; k < frameCount; k++) {
        out.push(sampleAt(frames, k / SAMPLE_RATE, length, loop).map((n) => Math.round(n * 1e6) / 1e6));
      }
      tracks[bone] = tracks[bone] || {};
      tracks[bone][KIND_KEY[kind]] = out;
    }
    animations[short] = { length, loop, tracks };
  }
  return { id, sample_rate: SAMPLE_RATE, animations, skipped_molang: skipped };
}

// CLI
if (process.argv[1] && process.argv[1].endsWith('parse-animation.mjs')) {
  const [,, inFile, outFile, idArg, idVal] = process.argv;
  let id = 'entity';
  for (let i = 0; i < process.argv.length; i++) if (process.argv[i] === '--id') id = process.argv[i + 1];
  if (idArg === '--id') { /* 已取 */ }
  if (!inFile || !outFile) {
    console.error('用法: node parse-animation.mjs <in.animation.json> <out.json> [--id <id>]');
    process.exit(1);
  }
  const json = JSON.parse(fs.readFileSync(inFile, 'utf8'));
  if (id === 'entity') {
    // 缺省从文件名推：zombie.animation.json → zombie
    id = inFile.split(/[\\/]/).pop().replace(/\.animation\.json$/, '');
  }
  const out = parseAnimation(json, id);
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');
  const total = Object.values(out.animations).reduce((s, a) => s + Object.keys(a.tracks).length, 0);
  console.log(JSON.stringify({ ok: true, id, anims: Object.keys(out.animations), tracks: total, skipped_molang: out.skipped_molang }));
}
