import { evaluate, Unsupported } from './evaluator.mjs';
import { parse, collectReferences } from './parser.mjs';
import { resolveAnimationInputs, missingInputs } from './inputs.mjs';
import { isMolangText, TRANSFORM_PROPS } from './census.mjs';

export const SAMPLE_FPS = 20;
const DEFAULT_LENGTH = 1.0;

function asUnsupported(e) {
  if (e instanceof Unsupported || (e && e.name === 'Unsupported')) return { ok: false, reason: `unsupported: ${e.message}` };
  throw e;
}

function evalScalar(v, env, registered) {
  if (typeof v === 'number') return Number.isFinite(v) ? { ok: true, value: v } : { ok: false, reason: `non-finite: ${v}` };
  if (typeof v !== 'string') return { ok: false, reason: `bad value type: ${typeof v}` };
  try {
    const refs = collectReferences(parse(v));
    const miss = missingInputs(refs, registered);
    if (miss.length) return { ok: false, reason: `unregistered: ${miss.join(', ')}` };
    const x = evaluate(v, env);
    if (!Number.isFinite(x)) return { ok: false, reason: `non-finite: ${x} (${v.slice(0, 40)})` };
    return { ok: true, value: x };
  } catch (e) {
    return asUnsupported(e);
  }
}

function toComps(v) {
  if (Array.isArray(v)) return [v[0], v[1], v[2]];
  if (typeof v === 'number' || typeof v === 'string') return [v, v, v];
  return [undefined, undefined, undefined];
}

function lerp(a, b, f) { return a + (b - a) * f; }

export function sampleTrack(raw, ctx) {
  const { fps, length, loop, inputs, registered } = ctx;
  const n = Math.max(1, Math.round(length * fps));
  const count = loop ? n : n + 1;
  const times = Array.from({ length: count }, (_, i) => i / fps);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const comps = toComps(raw);
    const hasExpr = comps.some((c) => isMolangText(c));
    const frames = [];
    for (const t of times) {
      const env = { time: t, length, vars: {}, inputs, prev: 0 };
      const out = [];
      for (const c of comps) {
        const r = evalScalar(c, env, registered);
        if (!r.ok) return { status: 'skipped', reasons: [r.reason], hasExpr };
        out.push(r.value);
      }
      frames.push(out);
    }
    return finish(frames, hasExpr);
  }
  let keys = [];
  let hasExpr = false;
  const env0 = { time: 0, length, vars: {}, inputs, prev: 0 };
  for (const [tk, tv] of Object.entries(raw)) {
    let t;
    if (/^\s*-?\d*\.?\d+\s*$/.test(tk)) t = Number(tk);
    else {
      hasExpr = true;
      const r = evalScalar(tk, env0, registered);
      if (!r.ok) return { status: 'skipped', reasons: [`time ${tk}: ${r.reason}`], hasExpr: true };
      t = r.value;
    }
    let post = tv; let pre = tv;
    if (tv && typeof tv === 'object' && !Array.isArray(tv)) { post = tv.post; pre = tv.pre; }
    const postC = toComps(post); const preC = toComps(pre);
    if (postC.some((c) => isMolangText(c)) || preC.some((c) => isMolangText(c))) hasExpr = true;
    keys.push({ t, post: postC, pre: preC });
  }
  keys.sort((a, b) => a.t - b.t);
  const prevPost = [0, 0, 0]; const prevPre = [0, 0, 0];
  for (const k of keys) {
    const envPost = { time: k.t, length, vars: {}, inputs, prev: 0 };
    const envPre = { time: k.t, length, vars: {}, inputs, prev: 0 };
    const postV = []; const preV = [];
    for (let i = 0; i < 3; i += 1) {
      envPost.prev = prevPost[i]; envPre.prev = prevPre[i];
      const rp = evalScalar(k.post[i], envPost, registered);
      if (!rp.ok) return { status: 'skipped', reasons: [rp.reason], hasExpr };
      const rq = evalScalar(k.pre[i], envPre, registered);
      if (!rq.ok) return { status: 'skipped', reasons: [rq.reason], hasExpr };
      postV.push(rp.value); preV.push(rq.value);
    }
    k.postV = postV; k.preV = preV;
    for (let i = 0; i < 3; i += 1) { prevPost[i] = postV[i]; prevPre[i] = preV[i]; }
  }
  const frames = [];
  const nk = keys.length;
  for (const t of times) {
    if (nk === 1) { frames.push(keys[0].postV.slice()); continue; }
    const exact = keys.find((k) => k.t === t);
    if (exact) { frames.push(exact.postV.slice()); continue; }
    let j = -1;
    for (let i = 0; i < nk - 1; i += 1) if (t >= keys[i].t && t <= keys[i + 1].t) { j = i; break; }
    if (j < 0) {
      if (loop && t >= keys[nk - 1].t) {
        const a = keys[nk - 1]; const b = keys[0];
        const span = (length - a.t) + b.t;
        const f = span > 0 ? (t - a.t) / span : 0;
        frames.push([lerp(a.postV[0], b.preV[0], f), lerp(a.postV[1], b.preV[1], f), lerp(a.postV[2], b.preV[2], f)]);
        continue;
      }
      frames.push(t < keys[0].t ? keys[0].preV.slice() : keys[nk - 1].postV.slice());
      continue;
    }
    const a = keys[j]; const b = keys[j + 1];
    const span = b.t - a.t;
    const f = span > 0 ? (t - a.t) / span : 0;
    frames.push([lerp(a.postV[0], b.preV[0], f), lerp(a.postV[1], b.preV[1], f), lerp(a.postV[2], b.preV[2], f)]);
  }
  return finish(frames, hasExpr);
}

function finish(frames, hasExpr) {
  for (const f of frames) for (let i = 0; i < 3; i += 1) f[i] = Number.isFinite(f[i]) ? Math.round(f[i] * 1e4) / 1e4 : f[i];
  const first = frames[0];
  const allSame = frames.every((f) => f[0] === first[0] && f[1] === first[1] && f[2] === first[2]);
  return allSame ? { status: 'ok', constant: first, hasExpr } : { status: 'ok', frames, hasExpr };
}

export function sampleAnimation(anim, animName, table, opts = {}) {
  const fps = opts.fps ?? SAMPLE_FPS;
  const loop = anim.loop === true;
  const length = typeof anim.animation_length === 'number' ? anim.animation_length : DEFAULT_LENGTH;
  const { inputs, registered, sources } = resolveAnimationInputs(table, animName);
  const ctx = { fps, length, loop, inputs, registered };
  const bones = {};
  const stats = { tracks: 0, exprTracks: 0, skipped: 0, reasons: {} };
  for (const [bone, bd] of Object.entries(anim.bones || {})) {
    bones[bone] = {};
    for (const [prop, raw] of Object.entries(bd)) {
      if (!TRANSFORM_PROPS.has(prop)) continue;
      const r = sampleTrack(raw, ctx);
      stats.tracks += 1;
      if (r.hasExpr) stats.exprTracks += 1;
      if (r.status === 'skipped') {
        stats.skipped += 1;
        stats.reasons[`${bone}.${prop}`] = r.reasons;
        bones[bone][prop] = { status: 'skipped', reasons: r.reasons };
      } else {
        bones[bone][prop] = r.hasExpr ? { status: 'ok', hasExpr: true, ...(r.constant ? { constant: r.constant } : { frames: r.frames }) } : { status: 'ok', constant: r.constant };
      }
    }
  }
  return { name: animName, loop, length, fps, frameCount: loop ? Math.round(length * fps) : Math.round(length * fps) + 1, inputs: Object.keys(sources), bones, stats };
}
