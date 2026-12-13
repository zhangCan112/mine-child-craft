import fs from 'node:fs';
import { sampleTrack } from './molang/sampler.mjs';
import { resolveAnimationInputs } from './molang/inputs.mjs';

const SAMPLE_RATE = 20;
const MOLANG = /\b(?:query|variable|math|context)\s*\.|\bthis\b/;

function isMolang(v) {
  return typeof v === 'string' && MOLANG.test(v);
}

function kfValue(v) {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    if (v.post !== undefined) return Array.isArray(v.post) ? v.post : [v.post];
    return null;
  }
  if (typeof v === 'number') return [v, v, v];
  return null;
}

function extractKeyframes(raw) {
  const frames = [];
  if (typeof raw === 'number') return { frames: [[0, [raw, raw, raw]]] };
  if (typeof raw === 'string') return { molang: true };
  if (Array.isArray(raw) && raw.length === 3) {
    if (raw.some(isMolang)) return { molang: true };
    const v = raw.map(Number);
    if (v.some((n) => !Number.isFinite(n))) return null;
    frames.push([0, v]);
    return { frames };
  }
  if (!raw || typeof raw !== 'object') return null;
  for (const [tKey, val] of Object.entries(raw)) {
    const t = typeof tKey === 'number' ? tKey : Number(tKey);
    if (!Number.isFinite(t)) return null;
    let v = kfValue(val);
    if (!v) {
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

function sampleAt(frames, t, length, loop) {
  const n = frames.length;
  if (n === 1) return frames[0][1];
  if (!loop && t <= frames[0][0]) return frames[0][1];
  if (loop) {
    const span = length > 0 ? length : frames[n - 1][0];
    t = ((t % span) + span) % span;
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
  return r.constant ? [r.constant.slice()] : r.frames;
}

const KIND_KEY = { rotation: 'rot', position: 'pos', scale: 'scale' };

export function parseAnimation(json, id, opts = {}) {
  const table = opts.table;
  const all = json.animations || {};
  const animations = {};
  const skipped = {};
  const agg = { expr: 0, skipped: 0, unsupported: [], skippedMap: skipped, inputsUsed: {} };
  for (const [name, anim] of Object.entries(all)) {
    const m = name.match(/^animation\.([A-Za-z0-9_]+)\.(.+)$/);
    if (!m || m[1] !== id) continue;
    const short = m[2];
    const loop = anim.loop === true;
    const bones = anim.bones || {};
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
          continue;
        }
        if (ex.molang) {
          molangTracks.push([bone, kind, raw]);
          continue;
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
    id = inFile.split(/[\\/]/).pop().replace(/\.animation\.json$/, '');
  }
  let table;
  try { table = (await import('./molang/inputs.mjs')).loadInputs(); } catch { table = undefined; }
  const out = parseAnimation(json, id, { table });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');
  const total = Object.values(out.animations).reduce((s, a) => s + Object.keys(a.tracks).length, 0);
  console.log(JSON.stringify({ ok: true, id, anims: Object.keys(out.animations), tracks: total, skipped_molang: out.skipped_molang, molang: out.molang }));
}
