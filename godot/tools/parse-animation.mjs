// ==== parse-animation.mjs ====
// 名称: parse-animation
// 职责: bedrock animations/*.animation.json → 20 Hz 采样 JSON；Molang 轨道不再整条跳过，经 R1-01
//       求值器（molang/sampler）+ 输入表（molang/anim-inputs.json）按 20 Hz 逐帧烘成常量关键帧；
//       抛 Unsupported / 未登记输入 / NaN ⇒ 仍整轨跳过 + skipped_molang 计数 + unsupported 原因（不猜值）
// 用法: import { parseAnimation } from './parse-animation.mjs'
//       或 node godot/tools/parse-animation.mjs <in.animation.json> <out.json> [--id <id>]
// 边界: 零依赖(Node >= 20)；常量轨道本地线性插值不变；Molang 轨道关键帧时间戳间对「关键帧求值结果」
//       线性插值（bedrock 口径，R1-02 票契约 2）；env = {time: t, vars:{}, inputs, prev}——帧 t = k/20
//       ≤ length，契约的 loop 取模 / min 钳在此范围内恒等于 t（与 R1-01 sampler 口径一致）
// 采样: 帧 k 时间 k/20；相邻关键帧线性插值；loop 真首尾环绕、非 loop 钳到末帧；
//       animation_length 缺省 = 最大关键帧时间（常量轨口径不变，偏差记票尾）；
//       rotation 单位度、position 单位像素——只采样不换算（W7-03 换算）
// 过滤: 只取 animation.<id>.<name> 前缀动画，<name> 作键（animation.zombie.walk → walk）；
//       无输入表调用（opts.table 缺省）时 Molang 轨道整条跳过（W7-01 兼容口径，parse_geo 单测锁此行为）
import fs from 'node:fs';
import { sampleTrack } from './molang/sampler.mjs';
import { resolveAnimationInputs } from './molang/inputs.mjs';

const SAMPLE_RATE = 20;
const MOLANG = /\b(?:query|variable|math|context)\s*\.|\bthis\b/;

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

// 轨道原始值 → {frames: [[t,[x,y,z]],…]}（纯常量轨）| {molang: true}（含 Molang，走 R1-01 采样器）
// | null（不可采样：非数值时间 / 非法结构 / 非有限数）
function extractKeyframes(raw) {
  const frames = [];
  if (typeof raw === 'number') return { frames: [[0, [raw, raw, raw]]] }; // 标量轨（big_head scale: 1.4）
  if (typeof raw === 'string') return { molang: true };
  if (Array.isArray(raw) && raw.length === 3) {
    // 无时间键的三轴数组 = t=0 单帧；任一轴 Molang → 采样器
    if (raw.some(isMolang)) return { molang: true };
    const v = raw.map(Number);
    if (v.some((n) => !Number.isFinite(n))) return null;
    frames.push([0, v]);
    return { frames };
  }
  if (!raw || typeof raw !== 'object') return null;
  for (const [tKey, val] of Object.entries(raw)) {
    const t = typeof tKey === 'number' ? tKey : Number(tKey);
    if (!Number.isFinite(t)) return null; // 非数值时间（一般不会出现）→ 视为不可采样
    let v = kfValue(val);
    if (!v) {
      // 对象形 pre/post：Molang 交给采样器（其对 pre/post 有原生处理）
      if (val && typeof val === 'object' && !Array.isArray(val)
        && [val.post, val.pre].flat().some(isMolang)) return { molang: true };
      return null;
    }
    if (v.some((c) => typeof c === 'string')) {
      if (v.some(isMolang)) return { molang: true };
      v = v.map(Number);
    }
    if (!v.every((n) => Number.isFinite(n))) return null;
    frames.push([t, v]);
  }
  frames.sort((a, b) => a[0] - b[0]);
  return { frames };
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

// R1-02：Molang 轨道采样（输入表按 animation.<pid>.<short> 解析覆盖）。
// unsupported / NaN ⇒ 整轨跳过：计 skipped_molang[short] + unsupported 原因串（票 BAKE_MANIFEST.molang.unsupported[]）
function sampleMolangTrack(raw, pid, short, bone, kind, length, loop, table, agg) {
  const full = 'animation.' + pid + '.' + short;
  const { inputs, registered, sources } = resolveAnimationInputs(table, full);
  const r = sampleTrack(raw, { fps: SAMPLE_RATE, length, loop, inputs, registered });
  agg.expr += 1;
  const used = {};
  for (const k of Object.keys(sources)) used[k] = inputs[k];
  if (Object.keys(used).length) agg.inputsUsed[short] = { ...(agg.inputsUsed[short] || {}), ...used };
  if (r.status !== 'ok') {
    agg.skipped += 1;
    agg.skippedMap[short] = (agg.skippedMap[short] || 0) + 1;
    const why = `${full}.${bone}.${kind}: ${r.reasons.join(' | ')}`;
    if (!agg.unsupported.includes(why)) agg.unsupported.push(why);
    return null;
  }
  return r.constant ? [r.constant.slice()] : r.frames; // 常量轨存单帧（model_builder 同样处理）
}

const KIND_KEY = { rotation: 'rot', position: 'pos', scale: 'scale' };

export function parseAnimation(json, id, opts = {}) {
  const table = opts.table;
  const all = json.animations || {};
  const animations = {};
  const skipped = {};
  const agg = { expr: 0, skipped: 0, unsupported: [], skippedMap: skipped, inputsUsed: {} };
  for (const [name, anim] of Object.entries(all)) {
    // 按 id 过滤前缀：animation.<id>.<其余整体>（bob.v1.0 这类带版本尾也完整保留）
    const m = name.match(/^animation\.([A-Za-z0-9_]+)\.(.+)$/);
    if (!m || m[1] !== id) continue;
    const short = m[2];
    const loop = anim.loop === true;
    const bones = anim.bones || {};
    // 动画长度：缺省 = 最大关键帧时间；无任何关键帧（纯 Molang 动画）⇒ 1.0 s（票 R1-02 契约 2 / bedrock 缺省）
    let maxT = 0;
    const rawTracks = {};
    const molangTracks = [];
    for (const [bone, chans] of Object.entries(bones)) {
      for (const [kind, raw] of Object.entries(chans)) {
        if (!KIND_KEY[kind]) continue;
        const ex = extractKeyframes(raw);
        if (ex === null) {
          skipped[short] = (skipped[short] || 0) + 1;
          agg.skipped += 1;
          const why = `animation.${id}.${short}.${bone}.${kind}: unparseable keyframes (非数值时间 / 非法结构 / 非有限数)`;
          if (!agg.unsupported.includes(why)) agg.unsupported.push(why);
          continue; // 不可采样结构 → 整轨跳过
        }
        if (ex.molang) {
          molangTracks.push([bone, kind, raw]);
          continue; // 第二阶段：长度定后经采样器烘
        }
        rawTracks[bone + '|' + kind] = ex.frames;
        for (const [t] of ex.frames) if (t > maxT) maxT = t;
      }
    }
    const length = anim.animation_length !== undefined ? Number(anim.animation_length) : (maxT > 0 ? maxT : 1.0);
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
    if (table) {
      for (const [bone, kind, raw] of molangTracks) {
        const frames = sampleMolangTrack(raw, id, short, bone, kind, length, loop, table, agg);
        if (frames === null) continue;
        tracks[bone] = tracks[bone] || {};
        tracks[bone][KIND_KEY[kind]] = frames;
      }
    } else {
      // 无输入表（兼容口径）：Molang 轨道整条跳过并计数
      for (const [bone, kind] of molangTracks) {
        agg.expr += 1;
        agg.skipped += 1;
        skipped[short] = (skipped[short] || 0) + 1;
        const why = `animation.${id}.${short}.${bone}.${kind}: no inputs table (legacy skip)`;
        if (!agg.unsupported.includes(why)) agg.unsupported.push(why);
      }
    }
    animations[short] = { length, loop, tracks };
  }
  return {
    id,
    sample_rate: SAMPLE_RATE,
    animations,
    skipped_molang: skipped,
    molang: { expr_tracks: agg.expr, skipped: agg.skipped, unsupported: agg.unsupported },
    inputs_used: agg.inputsUsed,
  };
}

// CLI
if (process.argv[1] && process.argv[1].endsWith('parse-animation.mjs')) {
  const [,, inFile, outFile] = process.argv;
  let id = 'entity';
  for (let i = 0; i < process.argv.length; i++) if (process.argv[i] === '--id') id = process.argv[i + 1];
  if (!inFile || !outFile) {
    console.error('用法: node parse-animation.mjs <in.animation.json> <out.json> [--id <id>]');
    process.exit(1);
  }
  const json = JSON.parse(fs.readFileSync(inFile, 'utf8'));
  if (id === 'entity') {
    // 缺省从文件名推：zombie.animation.json → zombie
    id = inFile.split(/[\\/]/).pop().replace(/\.animation\.json$/, '');
  }
  let table;
  try { table = (await import('./molang/inputs.mjs')).loadInputs(); } catch { table = undefined; }
  const out = parseAnimation(json, id, { table });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');
  const total = Object.values(out.animations).reduce((s, a) => s + Object.keys(a.tracks).length, 0);
  console.log(JSON.stringify({ ok: true, id, anims: Object.keys(out.animations), tracks: total, skipped_molang: out.skipped_molang, molang: out.molang }));
}
