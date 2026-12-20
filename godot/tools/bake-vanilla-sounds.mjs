#!/usr/bin/env node
'use strict';

import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';

const GODOT_DIR = path.resolve(import.meta.dirname, '..');
const REPO_DIR = path.resolve(GODOT_DIR, '..');
const PACK_DIR = path.join(GODOT_DIR, 'packs', 'vanilla');
const SOUNDS_DIR = path.join(PACK_DIR, 'sounds');
const BLOCKS_TABLE_PATH = path.join(PACK_DIR, 'blocks', 'vanilla_blocks.json');
const BAKE_MANIFEST_PATH = path.join(PACK_DIR, 'bake-manifest.json');
const FINGERPRINTS = ['sounds/sounds.json', 'sounds/CREDITS.md'];
const ENTITIES_DIR = path.join(PACK_DIR, 'entities');
const CC0_SOURCE_DIR = path.join(REPO_DIR, 'assets', 'audio');
const TOOL_ID = 'tools/bake-vanilla-sounds.mjs';
const SYNTH_RATE = 32000;
const PCM_RATE = 44100;
const MASTER_SEED = 0x6d73766e;
const TAU = Math.PI * 2;
const LEAD_IN_MS = 5;
const TAIL_MS = 14;
const LEAD_IN = Math.round((LEAD_IN_MS * SYNTH_RATE) / 1000);
const TAIL = Math.round((TAIL_MS * SYNTH_RATE) / 1000);
const RAIN_CROSSFADE_MS = 500;
const RAIN_CUT_SEARCH_MS = 1000;
const LONG_CC0_SECONDS = 4;
const AUDIO_EXTENSIONS = new Set(['.wav', '.ogg']);
const VALID_WAV_RATES = new Set([SYNTH_RATE, PCM_RATE]);
const KNOWN_ARGUMENTS = new Set(['--verify', '--synth-only', '--help', '-h']);
const ARGUMENTS = process.argv.slice(2);
const VERIFY_MODE = ARGUMENTS.includes('--verify');
const SYNTH_ONLY_MODE = ARGUMENTS.includes('--synth-only');

const USAGE = [
  '用法: node godot/tools/bake-vanilla-sounds.mjs [--verify] [--synth-only]',
  '  (无参)        重新生成 godot/packs/vanilla/sounds/ 全部音频 + sounds.json + CREDITS.md',
  '  --verify      校验磁盘产物与当前配方一致（文本逐字节、音频头、无游离文件），退出码 0/1',
  '  --synth-only  只生成纯 Node 合成产物，跳过 CC0/BGM 转码并从 sounds.json 省略相关事件',
].join('\n');

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const lerp = (a, b, t) => a + (b - a) * t;
const dbToGain = (db) => Math.exp((db * Math.LN10) / 20);
const gainToDb = (gain) => (20 * Math.log(gain)) / Math.LN10;
const msToSamples = (ms) => Math.round((ms * SYNTH_RATE) / 1000);
const samplesToMs = (n) => (n * 1000) / SYNTH_RATE;
const toPosix = (p) => p.split(path.sep).join('/');
const formatBytes = (n) => n.toLocaleString('en-US');
const fixed = (x, digits = 1) => (Number.isFinite(x) ? x.toFixed(digits) : 'n/a');
const ratioText = (x) => (x < 0.01 ? x.toExponential(1) : x.toFixed(3));
const seamText = (seam) => `|x[0]-x[N-1]| = ${fixed(seam.seamDb, 1)} dBFS（RMS 的 ${ratioText(seam.seamOverRms)} 倍；常规相邻差均值 ${fixed(seam.adjacentOverRms, 3)} 倍 RMS；切点取 ${msToSamples(RAIN_CUT_SEARCH_MS) + 1} 个候选中跳变最小者）`;
const codeUnitOrder = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function seedOf(relPath) {
  return (fnv1a(`vanilla-sounds:${relPath}`) ^ MASTER_SEED) >>> 0;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function zeros(n) {
  return new Float64Array(n);
}

function addInto(dst, src, offset = 0, gain = 1) {
  if (!Number.isFinite(offset) || !Number.isFinite(gain)) throw new Error(`addInto 收到非有限偏移/增益：${offset} / ${gain}`);
  const start = Math.max(0, offset);
  const end = Math.min(dst.length, offset + src.length);
  for (let i = start; i < end; i++) dst[i] += src[i - offset] * gain;
}

function multiply(dst, factor) {
  const end = Math.min(dst.length, factor.length);
  for (let i = 0; i < end; i++) dst[i] *= factor[i];
}

function peakOf(x) {
  let p = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > p) p = a;
  }
  return p;
}

function rmsOf(x) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, x.length));
}

function meanOf(x) {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i];
  return s / Math.max(1, x.length);
}

function hasNotFinite(x) {
  for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i])) return true;
  return false;
}

function normalizePeak(x, target) {
  const p = peakOf(x);
  if (p > 0) {
    const g = target / p;
    for (let i = 0; i < x.length; i++) x[i] *= g;
  }
  return x;
}

function normalizeRms(x, target) {
  const r = rmsOf(x);
  if (r > 0) {
    const g = target / r;
    for (let i = 0; i < x.length; i++) x[i] *= g;
  }
  return x;
}

function addLayer(dst, layer, amp, offset = 0) {
  normalizePeak(layer, amp);
  addInto(dst, layer, offset);
}

function offsetInto(n, layer, offset) {
  const out = zeros(n);
  addInto(out, layer, offset);
  return out;
}

function interpContour(points, t) {
  if (t <= points[0][0]) return points[0][1];
  for (let k = 1; k < points.length; k++) {
    if (t <= points[k][0]) {
      const [t0, v0] = points[k - 1];
      const [t1, v1] = points[k];
      return lerp(v0, v1, (t - t0) / Math.max(1e-9, t1 - t0));
    }
  }
  return points[points.length - 1][1];
}

function scaledContour(contour, ratio) {
  return contour.map(([t, hz]) => [t, hz * ratio]);
}

function whiteNoise(rand, n) {
  const out = zeros(n);
  for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  return out;
}

function pinkNoise(rand, n) {
  const out = zeros(n);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

function brownNoise(rand, n) {
  const out = zeros(n);
  let last = 0;
  for (let i = 0; i < n; i++) {
    last = (last + 0.02 * (rand() * 2 - 1)) / 1.02;
    out[i] = last * 3.5;
  }
  return out;
}

function onePoleCoeff(cutoffHz) {
  return 1 - Math.exp((-TAU * cutoffHz) / SYNTH_RATE);
}

function lowpass(input, cutoffHz, stages = 1) {
  let out = input;
  for (let stage = 0; stage < stages; stage++) {
    const a = onePoleCoeff(cutoffHz);
    const next = zeros(out.length);
    let y = 0;
    for (let i = 0; i < out.length; i++) {
      y += a * (out[i] - y);
      next[i] = y;
    }
    out = next;
  }
  return out;
}

function highpass(input, cutoffHz, stages = 1) {
  let out = input;
  for (let stage = 0; stage < stages; stage++) {
    const a = onePoleCoeff(cutoffHz);
    const next = zeros(out.length);
    let y = 0;
    for (let i = 0; i < out.length; i++) {
      const x = out[i];
      y += a * (x - y);
      next[i] = x - y;
    }
    out = next;
  }
  return out;
}

function smoothNoise(rand, n, cutoffHz) {
  const a = onePoleCoeff(cutoffHz);
  const out = zeros(n);
  let y = 0;
  for (let i = 0; i < n; i++) {
    y += a * (rand() * 2 - 1 - y);
    out[i] = y;
  }
  const g = Math.sqrt((2 - a) / a);
  for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}

class StateVariableBand {
  constructor() {
    this.ic1 = 0;
    this.ic2 = 0;
    this.a1 = 0;
    this.a2 = 0;
    this.a3 = 0;
  }

  tune(centerHz, q) {
    const g = Math.tan((Math.PI * centerHz) / SYNTH_RATE);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    this.a1 = a1;
    this.a2 = g * a1;
    this.a3 = g * this.a2;
  }

  band(x) {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    return v1;
  }
}

function bandpass(input, startHz, endHz = startHz, q = 1) {
  const out = zeros(input.length);
  const svf = new StateVariableBand();
  const sweeping = endHz !== startHz;
  const nt = Math.max(1, input.length - 1);
  svf.tune(startHz, q);
  for (let i = 0; i < input.length; i++) {
    if (sweeping) svf.tune(lerp(startHz, endHz, i / nt), q);
    out[i] = svf.band(input[i]);
  }
  return out;
}

function envPerc(n, attackSec, tauSec) {
  const out = zeros(n);
  const na = clamp(Math.round(attackSec * SYNTH_RATE), 1, n);
  const nt = Math.max(1, tauSec * SYNTH_RATE);
  for (let i = 0; i < n; i++) out[i] = i < na ? (i + 1) / na : Math.exp((na - i) / nt);
  return out;
}

function envArc(n, peakFrac, squared = false) {
  const out = zeros(n);
  const peak = clamp(peakFrac, 0.02, 0.98);
  const nt = Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const f = i / nt;
    const v = f < peak ? 0.5 * (1 - Math.cos((Math.PI * f) / peak)) : 0.5 * (1 + Math.cos((Math.PI * (f - peak)) / (1 - peak)));
    out[i] = squared ? v * v : v;
  }
  return out;
}

function envAdsr(n, attackSec, decaySec, sustain, releaseSec) {
  const out = zeros(n);
  const na = clamp(Math.round(attackSec * SYNTH_RATE), 1, n);
  const nd = clamp(Math.round(decaySec * SYNTH_RATE), 1, n - na);
  const nr = clamp(Math.round(releaseSec * SYNTH_RATE), 1, n);
  for (let i = 0; i < n; i++) {
    let v;
    if (i < na) v = (i + 1) / na;
    else if (i < na + nd) v = sustain + (1 - sustain) * ((na + nd - i) / nd);
    else v = sustain;
    if (i >= n - nr) v *= 0.5 * (1 + Math.cos((Math.PI * (i - (n - nr))) / nr));
    out[i] = v;
  }
  return out;
}

function bumpEnvelope(n, bumps) {
  const out = zeros(n);
  const totalMs = samplesToMs(n);
  for (const [startFrac, endFrac, amp] of bumps) {
    const s = msToSamples(startFrac * totalMs);
    const e = Math.min(n, msToSamples(endFrac * totalMs));
    const span = Math.max(1, e - s);
    for (let i = s; i < e; i++) out[i] += amp * 0.5 * (1 - Math.cos((TAU * (i - s)) / span));
  }
  return out;
}

function applyRoughness(x, rand, amount, cutoffHz) {
  const s = smoothNoise(rand, x.length, cutoffHz);
  for (let i = 0; i < x.length; i++) x[i] *= 1 - amount * clamp(0.5 + 0.45 * s[i], 0, 1);
  return x;
}

function harmonicTone(n, spec) {
  const out = zeros(n);
  const partials = spec.partials ?? [[1, 1]];
  const vibratoHz = spec.vibratoHz ?? 0;
  const vibratoDepth = spec.vibratoDepth ?? 0;
  const vibratoPhase = spec.vibratoPhase ?? 0;
  const glideSamples = Math.max(1, Math.round((spec.glideSec ?? 0) * SYNTH_RATE));
  const fromHz = spec.fromHz;
  const toHz = spec.toHz ?? fromHz;
  const logRatio = Math.log(toHz / fromHz);
  const nt = Math.max(1, n - 1);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    let hz;
    if (spec.contour) hz = interpContour(spec.contour, i / nt);
    else hz = glideSamples > 1 && i < glideSamples ? fromHz * Math.exp((logRatio * i) / glideSamples) : toHz;
    if (vibratoHz > 0) hz *= 1 + vibratoDepth * Math.sin((TAU * vibratoHz * i) / SYNTH_RATE + vibratoPhase);
    phase += (TAU * hz) / SYNTH_RATE;
    if (phase >= TAU) phase -= TAU * Math.floor(phase / TAU);
    let v = 0;
    for (const [ratio, amp] of partials) v += amp * Math.sin(ratio * phase);
    out[i] = v;
  }
  return out;
}

function percussiveTone(n, spec) {
  const tone = harmonicTone(n, spec);
  multiply(tone, envPerc(n, spec.attackSec ?? 0.0005, spec.tauSec));
  return tone;
}

function noiseBurst(n, rand, hz, q, attackSec, tauSec, pink = false, lowpassHz = 0) {
  let shaped = bandpass(pink ? pinkNoise(rand, n) : whiteNoise(rand, n), hz, hz, q);
  if (lowpassHz > 0) shaped = lowpass(shaped, lowpassHz);
  multiply(shaped, envPerc(n, attackSec, tauSec));
  return shaped;
}

function grainBursts(n, rand, spec) {
  const out = zeros(n);
  for (let k = 0; k < spec.count; k++) {
    const slot = (k + rand() * (spec.jitter ?? 0.9)) / spec.count;
    const atMs = lerp(spec.startMs, spec.endMs, slot) + (spec.jitterMs ?? 0) * (rand() * 2 - 1);
    const hz = lerp(spec.minHz, spec.maxHz, rand()) * (spec.pitch ?? 1);
    const tauMs = lerp(spec.minTauMs, spec.maxTauMs, rand());
    const amp = (1 - (spec.decay ?? 0) * (k / spec.count)) * (0.65 + 0.35 * rand());
    const length = msToSamples(tauMs * 5 + 2);
    const grain = spec.noise
      ? noiseBurst(length, rand, hz, spec.q ?? 3, 0.0003, tauMs / 1000, false, spec.lowpassHz ?? 0)
      : percussiveTone(length, {fromHz: hz, toHz: hz * (spec.glideTo ?? 1), glideSec: (tauMs / 1000) * 0.8, tauSec: tauMs / 1000, attackSec: 0.0004});
    addLayer(out, grain, amp, msToSamples(Math.max(0, atMs)));
  }
  return out;
}

function stickSlipCreak(n, rand, spec) {
  const impulses = zeros(n);
  const nt = Math.max(1, n - 1);
  let t = rand() * (SYNTH_RATE / spec.rate[0]) * 0.6;
  while (t < n - 1) {
    const rateHz = lerp(spec.rate[0], spec.rate[1], t / nt);
    impulses[Math.floor(t)] += 1 - spec.ampJitter * rand();
    t += Math.max(2, (SYNTH_RATE / rateHz) * (1 + spec.jitter * (rand() * 2 - 1)));
  }
  const out = zeros(n);
  const svf = new StateVariableBand();
  for (let i = 0; i < n; i++) {
    const f = i / nt;
    const wobble = spec.wobble ? spec.wobble * Math.sin((TAU * spec.wobbleHz * i) / SYNTH_RATE + 1.3) : 0;
    svf.tune(lerp(spec.resonance[0], spec.resonance[1], f) + wobble, spec.q);
    out[i] = svf.band(impulses[i]);
  }
  const seconds = n / SYNTH_RATE;
  const [a, d, s, r] = spec.env;
  multiply(out, envAdsr(n, a * seconds, d * seconds, s, r * seconds));
  if (spec.roughness) applyRoughness(out, rand, spec.roughness, spec.roughnessHz ?? 9);
  return out;
}

function scaledFormants(formants, ratio) {
  return formants.map((f) => {
    const hasGlide = f.length === 4;
    const start = f[0] * ratio;
    const end = (hasGlide ? f[1] : f[0]) * ratio;
    const bandwidth = (hasGlide ? f[2] : f[1]) * ratio;
    return [start, end, bandwidth, hasGlide ? f[3] : f[2]];
  });
}

function formantVoice(n, rand, spec) {
  const source = zeros(n);
  const jitter = spec.jitter ? smoothNoise(rand, n, spec.jitterHz ?? 30) : null;
  const vibratoPhase = rand() * TAU;
  const harmonics = spec.harmonics ?? 16;
  const rolloff = spec.rolloff ?? 0.9;
  const nt = Math.max(1, n - 1);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    let hz = interpContour(spec.contour, i / nt);
    if (spec.vibratoHz) hz *= 1 + spec.vibratoDepth * Math.sin((TAU * spec.vibratoHz * i) / SYNTH_RATE + vibratoPhase);
    if (jitter) hz *= 1 + spec.jitter * jitter[i];
    phase += (TAU * hz) / SYNTH_RATE;
    if (phase >= TAU) phase -= TAU * Math.floor(phase / TAU);
    let v = 0;
    let weight = 1;
    for (let k = 1; k <= harmonics; k++) {
      v += (weight / k) * Math.sin(k * phase);
      weight *= rolloff;
    }
    source[i] = v;
  }
  const out = zeros(n);
  for (const [startHz, endHz, bandwidth, gain] of spec.formants) {
    addLayer(out, bandpass(source, startHz, endHz, startHz / bandwidth), gain);
  }
  if (spec.breath) {
    const [hz, bandwidth, gain, flavor] = spec.breath;
    addLayer(out, bandpass(flavor === 'white' ? whiteNoise(rand, n) : pinkNoise(rand, n), hz, hz, hz / bandwidth), gain);
  }
  const seconds = n / SYNTH_RATE;
  const [a, d, s, r] = spec.env;
  multiply(out, envAdsr(n, a * seconds, d * seconds, s, r * seconds));
  if (spec.roughness) applyRoughness(out, rand, spec.roughness, spec.roughnessHz ?? 45);
  return out;
}

function sweptNoise(n, rand, fromHz, toHz, q, peakFrac, pink = false) {
  const out = bandpass(pink ? pinkNoise(rand, n) : whiteNoise(rand, n), fromHz, toHz, q);
  multiply(out, envArc(n, peakFrac));
  return out;
}

function finalizeSynth(raw, spec) {
  const x = Float64Array.from(raw);
  const n = x.length;
  const mean = meanOf(x);
  for (let i = 0; i < n; i++) x[i] -= mean;
  if (spec.highpassHz) x.set(highpass(x, spec.highpassHz, spec.highpassStages ?? 1));
  const attack = msToSamples(spec.attackMs);
  for (let i = 0; i < attack && i < n; i++) x[i] *= i / attack;
  const release = Math.min(msToSamples(spec.releaseMs), n);
  for (let i = 0; i < release; i++) x[n - 1 - i] *= i / release;
  normalizePeak(x, dbToGain(spec.peakDb));
  if (spec.rmsCeilingDb !== undefined) {
    const ceiling = dbToGain(spec.rmsCeilingDb);
    const rms = rmsOf(x);
    if (rms > ceiling) normalizePeak(x, (peakOf(x) * ceiling) / rms);
  }
  return x;
}

function encodeWavPcm16(x, rate) {
  const n = x.length;
  const buffer = Buffer.alloc(44 + n * 2);
  buffer.write('RIFF', 0, 'latin1');
  buffer.writeUInt32LE(36 + n * 2, 4);
  buffer.write('WAVE', 8, 'latin1');
  buffer.write('fmt ', 12, 'latin1');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36, 'latin1');
  buffer.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buffer.writeInt16LE(clamp(Math.round(x[i] * 32767), -32768, 32767), 44 + i * 2);
  return buffer;
}

function inspectWav(buffer) {
  const fail = (reason) => ({ok: false, reason});
  if (buffer.length < 44) return fail('文件过短');
  if (buffer.toString('latin1', 0, 4) !== 'RIFF' || buffer.toString('latin1', 8, 12) !== 'WAVE') return fail('RIFF/WAVE 魔数不符');
  let format = null;
  let dataBytes = 0;
  let pos = 12;
  while (pos + 8 <= buffer.length) {
    const id = buffer.toString('latin1', pos, pos + 4);
    const size = buffer.readUInt32LE(pos + 4);
    if (id === 'fmt ' && size >= 16) {
      format = {
        tag: buffer.readUInt16LE(pos + 8),
        channels: buffer.readUInt16LE(pos + 10),
        rate: buffer.readUInt32LE(pos + 12),
        bits: buffer.readUInt16LE(pos + 22),
      };
    } else if (id === 'data') {
      dataBytes = Math.min(size, buffer.length - pos - 8);
    }
    pos += 8 + size + (size % 2);
  }
  if (!format) return fail('缺 fmt 块');
  if (format.tag !== 1) return fail(`非 PCM（format tag ${format.tag}）`);
  if (format.channels !== 1) return fail(`声道数 ${format.channels}`);
  if (format.bits !== 16) return fail(`位深 ${format.bits}`);
  if (!VALID_WAV_RATES.has(format.rate)) return fail(`采样率 ${format.rate}`);
  if (dataBytes <= 0) return fail('data 块为空');
  return {ok: true, rate: format.rate, dataBytes};
}

function inspectAudioFile(absPath, expectedOggSerial) {
  const ext = path.extname(absPath).toLowerCase();
  const buffer = fs.readFileSync(absPath);
  if (buffer.length === 0) return {ok: false, reason: '空文件'};
  if (ext === '.wav') return inspectWav(buffer);
  if (ext === '.ogg') return inspectOgg(buffer, expectedOggSerial);
  return {ok: false, reason: `未知扩展名 ${ext}`};
}

const OGG_CRC_TABLE = Uint32Array.from({length: 256}, (_, index) => {
  let reg = index << 24;
  for (let bit = 0; bit < 8; bit++) reg = reg & 0x80000000 ? (reg << 1) ^ 0x04c11db7 : reg << 1;
  return reg >>> 0;
});

function oggCrc(bytes, start, end) {
  let crc = 0;
  for (let i = start; i < end; i++) crc = ((crc << 8) ^ OGG_CRC_TABLE[((crc >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
  return crc;
}

function oggSerialOf(relPath) {
  return (fnv1a(`ogg-serial:${relPath}`) | 1) >>> 0;
}

function walkOggPages(buffer, visit) {
  let pos = 0;
  let pages = 0;
  while (pos < buffer.length) {
    if (pos + 27 > buffer.length || buffer.toString('latin1', pos, pos + 4) !== 'OggS') throw new Error(`ogg 页头无效（偏移 ${pos}）`);
    const segments = buffer[pos + 26];
    let bodyBytes = 0;
    for (let i = 0; i < segments; i++) bodyBytes += buffer[pos + 27 + i];
    const end = pos + 27 + segments + bodyBytes;
    if (end > buffer.length) throw new Error(`ogg 页越界（偏移 ${pos}）`);
    visit(pos, end);
    pos = end;
    pages++;
  }
  return pages;
}

function oggPageCrc(buffer, start, end) {
  const stored = buffer.readUInt32LE(start + 22);
  buffer.writeUInt32LE(0, start + 22);
  const actual = oggCrc(buffer, start, end);
  buffer.writeUInt32LE(stored, start + 22);
  return {stored, actual};
}

function normalizeOggSerial(absPath, serial) {
  const buffer = fs.readFileSync(absPath);
  const pages = walkOggPages(buffer, (start, end) => {
    const {stored, actual} = oggPageCrc(buffer, start, end);
    if (stored !== actual) throw new Error(`${toPosix(path.relative(SOUNDS_DIR, absPath))}: ogg 页 CRC 不符（偏移 ${start}）`);
    buffer.writeUInt32LE(serial, start + 14);
    buffer.writeUInt32LE(0, start + 22);
    buffer.writeUInt32LE(oggCrc(buffer, start, end), start + 22);
  });
  fs.writeFileSync(absPath, buffer);
  return pages;
}

function inspectOgg(buffer, expectedSerial) {
  if (buffer.subarray(0, 4).toString('latin1') !== 'OggS') return {ok: false, reason: '缺 OggS 魔数'};
  try {
    let pages = 0;
    let foreignSerial = 0;
    walkOggPages(buffer, (start, end) => {
      const {stored, actual} = oggPageCrc(buffer, start, end);
      if (stored !== actual) throw new Error(`页 CRC 不符（偏移 ${start}）`);
      if (buffer.readUInt32LE(start + 14) !== expectedSerial) foreignSerial++;
      pages++;
    });
    if (foreignSerial > 0) return {ok: false, reason: `流序列号未归一化（${foreignSerial}/${pages} 页），请用本工具重烘`};
    return {ok: true, pages};
  } catch (error) {
    return {ok: false, reason: error.message};
  }
}

const CC0_PACKS = {
  impact: {
    author: 'Kenney Vleugels（kenney.nl）',
    url: 'https://kenney.nl/assets/impact-sounds',
    license: 'CC0 1.0 Universal（https://creativecommons.org/publicdomain/zero/1.0/）',
  },
  rpg: {
    author: 'Kenney Vleugels（kenney.nl）',
    url: 'https://kenney.nl/assets/rpg-audio',
    license: 'CC0 1.0 Universal（https://creativecommons.org/publicdomain/zero/1.0/）',
  },
  jingles: {
    author: 'Kenney Vleugels（kenney.nl）',
    url: 'https://kenney.nl/assets/music-jingles',
    license: 'CC0 1.0 Universal（https://creativecommons.org/publicdomain/zero/1.0/）',
  },
  birds: {
    author: 'syncopika',
    url: 'https://opengameart.org/content/bird-chirping-sounds',
    license: 'CC0（页面明示）',
  },
  market: {
    author: 'randommind',
    url: 'https://opengameart.org/content/medieval-market-day',
    license: 'CC0（页面明示）',
  },
};

const CC0_SFX = [
  {src: 'metalclick.m4a', out: 'metalclick.wav', original: 'metalClick', pack: 'rpg'},
  {src: 'jingles-hit00.m4a', out: 'jingles_hit00.wav', original: 'jingles_HIT00', pack: 'jingles'},
  {src: 'impactsoft-heavy-000.m4a', out: 'impactsoft_heavy.wav', original: 'impactSoft_heavy_000', pack: 'impact', gainDb: -1.2},
  {src: 'impactbell-heavy-000.m4a', out: 'impactbell_heavy.wav', original: 'impactBell_heavy_000', pack: 'impact'},
  {src: 'impactpunch-medium-000.m4a', out: 'impactpunch_medium.wav', original: 'impactPunch_medium_000', pack: 'impact'},
  {src: 'impactplate-heavy-000.m4a', out: 'impactplate_heavy.wav', original: 'impactPlate_heavy_000', pack: 'impact'},
  {src: 'impactsoft-medium-000.m4a', out: 'impactsoft_medium.wav', original: 'impactSoft_medium_000', pack: 'impact'},
  {src: 'handlecoins.m4a', out: 'handlecoins.wav', original: 'handleCoins', pack: 'rpg'},
  {src: 'knifeslice.m4a', out: 'knifeslice.wav', original: 'knifeSlice', pack: 'rpg'},
  {src: 'birds-chirp.m4a', out: 'birds_chirp.wav', original: 'birdchirping071414_0.mp3', pack: 'birds'},
  {src: 'market-ambience.m4a', out: 'market_ambience.ogg', original: 'Market_Day.wav', pack: 'market'},
];

const BGM_TRACKS = [
  {src: 'bgm-infinite-world.m4a', out: 'infinite-world.ogg', title: 'Infinite World', author: 'Umplix', url: 'https://opengameart.org/content/infinite-world', license: 'CC0（页面明示）'},
  {src: 'bgm-calm-piano.m4a', out: 'calm-piano.ogg', title: 'Calm Piano 1 (Vaporware)', author: 'cynicmusic（The Cynic Project）', url: 'https://opengameart.org/content/calm-piano-1-vaporware', license: 'CC0（页面明示）'},
  {src: 'bgm-flowerbed-fields.m4a', out: 'flowerbed-fields.ogg', title: 'Flowerbed Fields', author: 'Zane Little Music', url: 'https://opengameart.org/content/flowerbed-fields-loop', license: 'CC0（页面明示）'},
  {src: 'bgm-going-up.m4a', out: 'going-up.ogg', title: 'Going Up', author: 'ansimuz（Luis Zuno）', url: 'https://opengameart.org/content/going-up-adventure-chiptune', license: 'CC0（页面明示）'},
  {src: 'bgm-morning-sky.m4a', out: 'morning-sky.ogg', title: 'Morning Sky (piano)', author: 'Centurion_of_war', url: 'https://opengameart.org/content/morning-sky', license: 'CC0（页面明示）'},
  {src: 'bgm-seeing-pool.m4a', out: 'seeing-pool.ogg', title: 'The Seeing Pool', author: 'Umplix', url: 'https://opengameart.org/content/the-seeing-pool', license: 'CC0（页面明示）'},
  {src: 'bgm-8bit-battle.m4a', out: '8bit-battle.ogg', title: '8-Bit Battle Loop', author: 'Wolfgang_', url: 'https://opengameart.org/content/8-bit-battle-loop', license: 'CC0（页面明示）'},
  {src: 'bgm-rpg-battle.m4a', out: 'rpg-battle.ogg', title: 'RPG Battle Loop', author: 'iamoneabe', url: 'https://opengameart.org/content/rpg-battle-loop', license: 'CC0（页面明示「CC Zero, as always」）'},
];

const MUSIC_PLAYLISTS = {
  calm: ['infinite-world', 'calm-piano'],
  day: ['calm-piano', 'infinite-world', 'flowerbed-fields', 'going-up'],
  night: ['morning-sky'],
  nether: ['seeing-pool'],
  battle: ['8bit-battle', 'rpg-battle'],
};

const PARROT_MOBS = ['parrot'];

const NON_MOB_ENTITY_IDS = ['arrow', 'llama_spit', 'splash_potion', 'falling_block', 'tnt', 'lightning', 'squid'];

const BLOCK_MATERIALS = ['stone', 'deepslate', 'nether', 'wood', 'bamboo', 'grass', 'gravel', 'sand', 'snow', 'glass', 'metal', 'anvil', 'slime', 'honey', 'wool'];

const BLOCK_DURATION_MS = {
  stone: {step: 85, dig: 210, hit: 70},
  deepslate: {step: 110, dig: 260, hit: 95},
  nether: {step: 100, dig: 220, hit: 85},
  wood: {step: 95, dig: 180, hit: 80},
  bamboo: {step: 80, dig: 160, hit: 65},
  grass: {step: 130, dig: 190, hit: 90},
  gravel: {step: 120, dig: 240, hit: 95},
  sand: {step: 140, dig: 200, hit: 100},
  snow: {step: 130, dig: 210, hit: 95},
  glass: {step: 90, dig: 170, hit: 105},
  metal: {step: 150, dig: 320, hit: 110},
  anvil: {step: 170, dig: 320, hit: 110},
  slime: {step: 140, dig: 220, hit: 85},
  honey: {step: 150, dig: 260, hit: 100},
  wool: {step: 110, dig: 150, hit: 75},
};

const BLOCK_KIND_TUNING = {
  step: {clickAmp: 0.6, tau: 0.85, grain: 0.6, ring: 0.6, peakDb: -12},
  hit: {clickAmp: 1, tau: 1, grain: 0.8, ring: 1, peakDb: -9},
  dig: {clickAmp: 1, tau: 1.1, grain: 1.8, ring: 1.2, peakDb: -4},
};

const BLOCK_VARIANT_PITCH = [1, 0.94, 1.06];

const BLOCK_TIMBRE = {
  stone: {
    click: [2000, 1.1, 7, 0.9], body: [900, 0.8, 18, 1], thump: [180, 90, 22, 0.35], partials: [], digHits: 3,
  },
  deepslate: {
    click: [1500, 1.2, 8, 0.7], body: [600, 0.8, 24, 1], thump: [130, 70, 30, 0.5], partials: [], digHits: 3,
  },
  nether: {
    click: [1900, 1, 6, 0.6], body: [800, 0.9, 18, 0.9], thump: [150, 80, 24, 0.35], partials: [[420, 22, 0.35]],
    grains: {count: 5, minHz: 1500, maxHz: 3600, minTauMs: 4, maxTauMs: 7, amp: 0.45}, digHits: 3,
  },
  wood: {
    click: [1800, 1, 5, 0.3], body: [700, 0.7, 14, 0.4], thump: [170, 100, 26, 0.4],
    partials: [[190, 32, 0.6], [410, 26, 0.4], [980, 18, 0.28]], digHits: 2,
  },
  bamboo: {
    click: [2600, 1.2, 4, 0.35], body: [1200, 0.8, 10, 0.3], thump: [260, 150, 18, 0.28],
    partials: [[640, 28, 0.6], [1480, 22, 0.35], [2650, 14, 0.2]], digHits: 2,
  },
  grass: {
    click: [2400, 0.6, 9, 0.6], body: [1700, 0.5, 16, 1], thump: [140, 80, 18, 0.18],
    swish: {hz: 1200, q: 0.5, tauMs: 30, amp: 0.7, pink: true}, bodyLowpassHz: 4500, bodyHighpassHz: 500, digHits: 2,
  },
  gravel: {
    click: [2000, 0.8, 5, 0.4], body: [1400, 0.6, 14, 0.5], thump: [160, 90, 16, 0.15],
    grains: {count: 9, minHz: 1200, maxHz: 3200, minTauMs: 4, maxTauMs: 8, noise: true, q: 2.5, amp: 0.8}, digHits: 3,
  },
  sand: {
    body: [3400, 0.5, 20, 1], swish: {hz: 2800, q: 0.4, tauMs: 28, amp: 0.8, pink: true},
    bodyLowpassHz: 6500, bodyHighpassHz: 1200, digHits: 2,
  },
  snow: {
    click: [3000, 0.6, 6, 0.3], body: [2600, 0.5, 16, 0.8], thump: [150, 90, 14, 0.15],
    grains: {count: 7, minHz: 1800, maxHz: 4000, minTauMs: 6, maxTauMs: 10, noise: true, q: 1.5, lowpassHz: 5500, amp: 0.7},
    bodyLowpassHz: 5500, digHits: 2,
  },
  glass: {
    click: [4500, 1.4, 5, 0.9], body: [6500, 1, 14, 0.5], thump: [300, 180, 12, 0.08],
    partials: [[2450, 22, 0.4], [3900, 18, 0.25], [5300, 12, 0.2]], digHits: 2,
  },
  metal: {
    click: [3200, 1.2, 5, 0.5], body: [2400, 0.8, 12, 0.4], thump: [180, 100, 20, 0.2],
    partials: [[520, 45, 0.5], [1435, 36, 0.4], [2808, 28, 0.3], [4643, 20, 0.2]], digHits: 2,
  },
  anvil: {
    click: [2400, 1.2, 5, 0.5], body: [1500, 0.8, 14, 0.4], thump: [140, 80, 30, 0.4],
    partials: [[310, 60, 0.6], [856, 46, 0.45], [1674, 34, 0.35], [2770, 24, 0.25]], digHits: 2,
  },
  slime: {
    body: [900, 0.9, 20, 0.6], thump: [300, 130, 28, 0.6], partials: [[260, 20, 0.3]],
    wobbleHz: 18, wobbleDepth: 0.12,
    bubbles: {count: 3, minHz: 600, maxHz: 900, minTauMs: 12, maxTauMs: 16, glideTo: 1.8, amp: 0.3}, digHits: 2,
  },
  honey: {
    click: [1200, 0.6, 8, 0.4], body: [600, 1.2, 30, 0.9], thump: [160, 90, 30, 0.4],
    swish: {hz: 900, q: 0.6, tauMs: 40, amp: 0.5, pink: true}, bodyLowpassHz: 2500, digHits: 2,
  },
  wool: {
    body: [900, 0.6, 22, 1], thump: [120, 60, 30, 0.4], bodyLowpassHz: 1600, digHits: 2,
  },
};

const DOOR_DURATION_MS = {
  wood: {open: 380, close: 260},
  metal: {open: 340, close: 300},
  stone: {open: 320, close: 280},
  glass: {open: 200, close: 180},
};

const WINDOWS_MS = {
  step: [60, 170], dig: [120, 320], hit: [50, 110], door: [150, 450], chest: [200, 350], screen: [120, 200],
  levelup: [550, 650], orb: [80, 150], splash: [400, 700], swim: [200, 300], rain: [8000, 8000], thunder: [2500, 4000],
  critHit: [150, 300], itemBreak: [150, 250], bowDraw: [380, 420], shieldBlock: [200, 300], burp: [330, 370],
  bite: [90, 140], drink: [180, 260], mobAmbient: [150, 800], mobHurt: [100, 350], note: [110, 1000],
};

function usableMs(c) {
  return Math.max(8, c.ms - LEAD_IN_MS - TAIL_MS);
}

function usableLength(c) {
  return c.n - LEAD_IN - TAIL;
}

function tauFittingRoom(roomMs, wantedMs) {
  return Math.min(wantedMs, roomMs / 4.6);
}

function addBlockImpact(out, rand, timbre, pitch, tuning, offset, amp, roomMs) {
  if (timbre.click) {
    const [hz, q, tauMs, clickAmp] = timbre.click;
    const tau = tauFittingRoom(roomMs, tauMs * tuning.tau);
    addLayer(out, noiseBurst(msToSamples(tau * 5 + 2), rand, hz * pitch, q, 0.0004, tau / 1000), clickAmp * tuning.clickAmp * amp, offset);
  }
  if (timbre.body) {
    const [hz, q, tauMs, bodyAmp] = timbre.body;
    const tau = tauFittingRoom(roomMs, tauMs * tuning.tau);
    let burst = noiseBurst(msToSamples(tau * 5 + 2), rand, hz * pitch, q, 0.0008, tau / 1000);
    if (timbre.bodyLowpassHz) burst = lowpass(burst, timbre.bodyLowpassHz);
    if (timbre.bodyHighpassHz) burst = highpass(burst, timbre.bodyHighpassHz);
    addLayer(out, burst, bodyAmp * amp, offset);
  }
  if (timbre.thump) {
    const [fromHz, toHz, tauMs, thumpAmp] = timbre.thump;
    const tau = tauFittingRoom(roomMs, tauMs * tuning.tau);
    addLayer(out, percussiveTone(msToSamples(tau * 5 + 4), {
      fromHz: fromHz * pitch, toHz: toHz * pitch, glideSec: 0.018, tauSec: tau / 1000,
      vibratoHz: timbre.wobbleHz ?? 0, vibratoDepth: timbre.wobbleDepth ?? 0,
    }), thumpAmp * amp, offset);
  }
  for (const [hz, tauMs, partialAmp] of timbre.partials ?? []) {
    const tau = tauFittingRoom(roomMs, tauMs * tuning.ring);
    addLayer(out, percussiveTone(msToSamples(tau * 5 + 2), {fromHz: hz * pitch, tauSec: tau / 1000}), partialAmp * amp, offset);
  }
}

function buildBlockSound(c, material, kind, variant) {
  const timbre = BLOCK_TIMBRE[material];
  const tuning = BLOCK_KIND_TUNING[kind];
  const pitch = BLOCK_VARIANT_PITCH[variant] * c.pitch;
  const out = zeros(c.n);
  const roomMs = usableMs(c);
  const hits = kind === 'dig' ? timbre.digHits ?? 2 : 1;
  const spanMs = hits > 1 ? roomMs * 0.4 : 0;
  for (let h = 0; h < hits; h++) {
    const amp = hits > 1 ? 1 - (h * 0.45) / (hits - 1) : 1;
    const offset = LEAD_IN + msToSamples(hits > 1 ? (spanMs * h) / (hits - 1) : 0);
    addBlockImpact(out, c.rand, timbre, pitch, tuning, offset, amp, roomMs - spanMs);
  }
  if (timbre.grains) {
    const g = timbre.grains;
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: Math.max(3, Math.round(g.count * tuning.grain)), startMs: 1, endMs: roomMs * 0.78,
      minHz: g.minHz, maxHz: g.maxHz, minTauMs: g.minTauMs, maxTauMs: g.maxTauMs,
      q: g.q, noise: g.noise, lowpassHz: g.lowpassHz, decay: 0.6, pitch,
    }), g.amp, LEAD_IN);
  }
  if (timbre.swish) {
    const s = timbre.swish;
    const tau = tauFittingRoom(roomMs, s.tauMs * tuning.tau);
    addLayer(out, noiseBurst(msToSamples(tau * 5 + 2), c.rand, s.hz * pitch, s.q, 0.002, tau / 1000, s.pink), s.amp, LEAD_IN);
  }
  if (timbre.bubbles) {
    const b = timbre.bubbles;
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: b.count, startMs: 10, endMs: roomMs * 0.6,
      minHz: b.minHz, maxHz: b.maxHz, minTauMs: b.minTauMs, maxTauMs: b.maxTauMs, glideTo: b.glideTo, noise: false, decay: 0.2, pitch,
    }), b.amp, LEAD_IN);
  }
  return out;
}

function buildDoor(c, material, action) {
  const out = zeros(c.n);
  const len = (ms) => msToSamples(ms);
  const at = (frac) => LEAD_IN + msToSamples(c.ms * frac);
  const p = c.pitch;
  if (action === 'open') {
    if (material === 'wood') {
      addLayer(out, stickSlipCreak(len(c.ms * 0.78), c.rand, {
        rate: [55, 95], resonance: [1000, 1500], q: 14, jitter: 0.35, ampJitter: 0.4, wobble: 120, wobbleHz: 3.1,
        env: [0.15, 0.2, 0.8, 0.3], roughness: 0.35, roughnessHz: 9,
      }), 0.8, LEAD_IN);
      addLayer(out, noiseBurst(len(45), c.rand, 2200 * p, 1.5, 0.0004, 0.008), 0.45, LEAD_IN);
      addLayer(out, percussiveTone(len(170), {fromHz: 210 * p, toHz: 170 * p, glideSec: 0.03, tauSec: 0.06}), 0.3, LEAD_IN);
    } else if (material === 'metal') {
      addLayer(out, stickSlipCreak(len(c.ms * 0.7), c.rand, {
        rate: [90, 150], resonance: [2400, 3200], q: 22, jitter: 0.3, ampJitter: 0.35, wobble: 200, wobbleHz: 5,
        env: [0.1, 0.2, 0.8, 0.3], roughness: 0.3, roughnessHz: 12,
      }), 0.6, LEAD_IN);
      addLayer(out, percussiveTone(len(200), {fromHz: 3100 * p, toHz: 3600 * p, glideSec: 0.12, tauSec: 0.08, vibratoHz: 6, vibratoDepth: 0.02}), 0.35, at(0.06));
      addLayer(out, noiseBurst(len(40), c.rand, 3600 * p, 1.2, 0.0004, 0.006), 0.5, LEAD_IN);
      for (const [hz, tauMs, amp] of [[1435, 110, 0.3], [2808, 80, 0.18]]) {
        addLayer(out, percussiveTone(len(300), {fromHz: hz * p, tauSec: tauMs / 1000}), amp, at(0.55));
      }
    } else if (material === 'stone') {
      const grind = lowpass(pinkNoise(c.rand, len(c.ms * 0.85)), 1400);
      multiply(grind, bumpEnvelope(grind.length, [[0, 0.45, 1], [0.3, 0.85, 0.8]]));
      applyRoughness(grind, c.rand, 0.5, 18);
      addLayer(out, grind, 0.9, LEAD_IN);
      addLayer(out, grainBursts(usableLength(c), c.rand, {
        count: 6, startMs: 15, endMs: c.ms * 0.75, minHz: 1500 * p, maxHz: 3500 * p,
        minTauMs: 4, maxTauMs: 8, noise: true, q: 2.5, decay: 0.4,
      }), 0.3, LEAD_IN);
    } else {
      const slide = lowpass(highpass(whiteNoise(c.rand, len(c.ms * 0.8)), 1800 * p), 4800, 2);
      multiply(slide, envArc(slide.length, 0.6));
      addLayer(out, slide, 0.7, LEAD_IN);
      for (const [hz, tauMs, amp] of [[2450, 60, 0.35], [3900, 45, 0.2]]) {
        addLayer(out, percussiveTone(len(200), {fromHz: hz * p, tauSec: tauMs / 1000}), amp, at(0.7));
      }
    }
    return out;
  }
  if (material === 'wood') {
    addLayer(out, noiseBurst(len(40), c.rand, 2100 * p, 1.4, 0.0004, 0.007), 0.6, at(0.1));
    addLayer(out, percussiveTone(len(110), {fromHz: 150 * p, toHz: 80 * p, glideSec: 0.02, tauSec: 0.045}), 0.9, at(0.12));
    for (const [hz, tauMs, amp] of [[190, 32, 0.45], [420, 24, 0.3], [980, 16, 0.18]]) {
      addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz * p, tauSec: tauMs / 1000}), amp, at(0.12));
    }
    addLayer(out, stickSlipCreak(len(c.ms * 0.3), c.rand, {
      rate: [80, 60], resonance: [1200, 900], q: 12, jitter: 0.4, ampJitter: 0.5, env: [0.2, 0.2, 0.7, 0.4],
    }), 0.22, at(0.14));
  } else if (material === 'metal') {
    addLayer(out, noiseBurst(len(35), c.rand, 3800 * p, 1.2, 0.0004, 0.005), 0.6, at(0.08));
    addLayer(out, percussiveTone(len(120), {fromHz: 150 * p, toHz: 80 * p, glideSec: 0.02, tauSec: 0.04}), 0.6, at(0.1));
    for (const [hz, tauMs, amp] of [[310, 90, 0.5], [856, 70, 0.4], [1674, 55, 0.3], [2770, 40, 0.2]]) {
      addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz * p, tauSec: tauMs / 1000}), amp, at(0.1));
    }
  } else if (material === 'stone') {
    addLayer(out, percussiveTone(len(160), {fromHz: 95 * p, toHz: 55 * p, glideSec: 0.03, tauSec: 0.06}), 0.9, at(0.08));
    addLayer(out, lowpass(noiseBurst(len(130), c.rand, 700 * p, 0.7, 0.002, 0.05), 1200), 0.7, at(0.08));
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: 7, startMs: c.ms * 0.16, endMs: c.ms * 0.8, minHz: 1500 * p, maxHz: 3500 * p,
      minTauMs: 4, maxTauMs: 8, noise: true, q: 2.5, decay: 0.6,
    }), 0.28, LEAD_IN);
  } else {
    addLayer(out, noiseBurst(len(25), c.rand, 4500 * p, 1.4, 0.0003, 0.004), 0.5, at(0.12));
    for (const [frac, scale] of [[0.12, 1], [0.45, 0.4]]) {
      for (const [hz, tauMs, amp] of [[2450, 70, 0.5], [3900, 55, 0.3], [5300, 40, 0.2]]) {
        addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz * p, tauSec: tauMs / 1000}), amp * scale, at(frac));
      }
    }
  }
  return out;
}

function buildChest(c, action) {
  const out = zeros(c.n);
  const len = (ms) => msToSamples(ms);
  if (action === 'open') {
    addLayer(out, stickSlipCreak(len(c.ms * 0.7), c.rand, {
      rate: [60, 110], resonance: [900, 1300], q: 12, jitter: 0.4, ampJitter: 0.4, wobble: 90, wobbleHz: 2.7,
      env: [0.2, 0.2, 0.8, 0.3], roughness: 0.35, roughnessHz: 9,
    }), 0.75, LEAD_IN);
    addLayer(out, noiseBurst(len(40), c.rand, 2300, 1.4, 0.0004, 0.007), 0.55, LEAD_IN);
    addLayer(out, percussiveTone(len(80), {fromHz: 190, toHz: 160, glideSec: 0.02, tauSec: 0.03}), 0.35, LEAD_IN + msToSamples(c.ms * 0.6));
  } else {
    const at = LEAD_IN + msToSamples(c.ms * 0.1);
    addLayer(out, noiseBurst(len(40), c.rand, 2100, 1.4, 0.0004, 0.007), 0.6, at);
    addLayer(out, percussiveTone(len(110), {fromHz: 150, toHz: 80, glideSec: 0.02, tauSec: 0.045}), 0.9, at);
    for (const [hz, tauMs, amp] of [[190, 32, 0.45], [420, 24, 0.3], [980, 16, 0.18]]) {
      addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz, tauSec: tauMs / 1000}), amp, at);
    }
  }
  return out;
}

function buildScreen(c, action) {
  const out = zeros(c.n);
  const rising = action === 'open';
  addLayer(out, sweptNoise(usableLength(c), c.rand, rising ? 500 : 2200, rising ? 2200 : 500, 1.2, rising ? 0.55 : 0.35, true), 1, LEAD_IN);
  addLayer(out, noiseBurst(msToSamples(35), c.rand, 2600, 1, 0.0004, 0.006, false, 4000), 0.35, LEAD_IN);
  return out;
}

const LEVELUP_NOTES_HZ = [523.25, 659.26, 783.99, 1046.5];
const LEVELUP_NOTE_GAIN = [1, 0.9, 0.9, 1];

function buildLevelUp(c) {
  const out = zeros(c.n);
  LEVELUP_NOTES_HZ.forEach((hz, k) => {
    const start = LEAD_IN + msToSamples(k * 120);
    const length = c.n - start - TAIL;
    const tone = harmonicTone(length, {fromHz: hz, partials: [[1, 1], [2, 0.35], [3, 0.12]]});
    multiply(tone, envPerc(length, 0.004, k === 3 ? 0.16 : 0.1));
    multiply(tone, envAdsr(length, 0.004, 0.01, 1, (length / SYNTH_RATE) * 0.35));
    addLayer(out, tone, LEVELUP_NOTE_GAIN[k], start);
  });
  return out;
}

const NOTE_FSHARP_HZ = 369.99;
const NOTE_INSTRUMENTS = {
  harp: {ms: 650, octave: 0, peakDb: -8, partials: [[1, 1], [2, 0.5], [3, 0.25], [4, 0.12]], tauSec: 0.18},
  pling: {ms: 650, octave: 0, peakDb: -8, partials: [[1, 1], [2, 0.4], [3, 0.1]], tauSec: 0.32},
  banjo: {ms: 420, octave: 0, peakDb: -8, partials: [[1, 1], [2, 0.7], [3, 0.5], [4, 0.3], [5, 0.15]], tauSec: 0.12},
  bass: {ms: 560, octave: -2, peakDb: -7, partials: [[1, 1], [2, 0.4]], tauSec: 0.26},
  guitar: {ms: 620, octave: -1, peakDb: -8, partials: [[1, 1], [2, 0.6], [3, 0.3]], tauSec: 0.3},
  flute: {ms: 600, octave: 1, peakDb: -9, partials: [[1, 1], [2, 0.15], [3, 0.05]], tauSec: 0.3},
  bell: {ms: 900, octave: 2, peakDb: -9, partials: [[1, 1], [2, 0.3], [2.76, 0.4], [5.4, 0.2]], tauSec: 0.42},
  iron_xylophone: {ms: 640, octave: 0, peakDb: -9, partials: [[1, 1], [4, 0.2], [10, 0.05]], tauSec: 0.34},
  cow_bell: {ms: 620, octave: 1, peakDb: -9, partials: [[1, 1], [1.48, 0.8], [2.1, 0.3]], tauSec: 0.2},
  snare: {ms: 220, octave: 0, peakDb: -8, partials: [[1, 0.6], [1.6, 0.4]], tauSec: 0.06},
  hat: {ms: 140, octave: 0, peakDb: -12, partials: [[1, 1]], tauSec: 0.04},
  basedrum: {ms: 300, octave: -2, peakDb: -7, partials: [[1, 1]], tauSec: 0.16},
  didgeridoo: {ms: 720, octave: -2, peakDb: -8, partials: [[1, 1], [2, 0.8], [3, 0.6], [4, 0.4], [5, 0.3], [6, 0.2]],
    tauSec: 0.4},
};

function buildNote(c, instrument) {
  const spec = NOTE_INSTRUMENTS[instrument];
  const hz = NOTE_FSHARP_HZ * 2 ** spec.octave;
  const out = zeros(c.n);
  const usable = usableLength(c);
  const sustainSec = usable / SYNTH_RATE;
  if (instrument === 'snare') {
    const body = percussiveTone(usable, {fromHz: hz * 2, toHz: hz * 1.6, glideSec: 0.03, partials: spec.partials,
      attackSec: 0.0005, tauSec: spec.tauSec});
    addLayer(out, body, 0.7, LEAD_IN);
    addLayer(out, noiseBurst(usable, c.rand, 1900, 1.1, 0.0005, 0.07), 0.9, LEAD_IN);
    return out;
  }
  if (instrument === 'hat') {
    const hit = noiseBurst(usable, c.rand, 7200, 0.8, 0.0003, spec.tauSec, false, 0);
    addLayer(out, highpass(hit, 5200, 2), 1, LEAD_IN);
    return out;
  }
  if (instrument === 'basedrum') {
    const thump = percussiveTone(usable, {fromHz: hz * 2.4, toHz: hz, glideSec: 0.045, partials: spec.partials,
      attackSec: 0.0008, tauSec: spec.tauSec});
    addLayer(out, lowpass(thump, 420), 1, LEAD_IN);
    return out;
  }
  if (instrument === 'flute' || instrument === 'didgeridoo') {
    const drone = instrument === 'didgeridoo';
    const breath = harmonicTone(usable, {fromHz: hz, partials: spec.partials, vibratoHz: drone ? 5 : 6, vibratoDepth: 0.008});
    multiply(breath, envAdsr(usable, drone ? 0.06 : 0.04, 0.05, 0.85, sustainSec * 0.3));
    addLayer(out, drone ? lowpass(breath, 900) : breath, 1, LEAD_IN);
    addLayer(out, noiseBurst(usable, c.rand, drone ? 300 : 2400, 1.2, 0.03, sustainSec * 0.5, true, drone ? 700 : 0), 0.18, LEAD_IN);
    return out;
  }
  if (instrument === 'cow_bell') {
    const ring = percussiveTone(usable, {fromHz: hz, partials: spec.partials, attackSec: 0.0006, tauSec: spec.tauSec});
    addLayer(out, lowpass(ring, 5200), 1, LEAD_IN);
    addLayer(out, noiseBurst(usable, c.rand, 3200, 1.5, 0.0004, 0.03), 0.5, LEAD_IN);
    return out;
  }
  if (instrument === 'iron_xylophone') {
    const ring = percussiveTone(usable, {fromHz: hz, partials: spec.partials, attackSec: 0.0006, tauSec: spec.tauSec,
      vibratoHz: 6, vibratoDepth: 0.006});
    addLayer(out, ring, 1, LEAD_IN);
    return out;
  }
  const pluck = percussiveTone(usable, {fromHz: hz, partials: spec.partials, attackSec: 0.0006, tauSec: spec.tauSec});
  addLayer(out, pluck, 1, LEAD_IN);
  return out;
}

const ORB_PENTATONIC_HZ = [1046.5, 1174.66, 1318.51, 1567.98, 1760];

function orbBaseHz(variant) {
  const first = Math.floor(mulberry32(seedOf('synth/ui/orb_a.wav'))() * ORB_PENTATONIC_HZ.length);
  if (variant === 'a') return ORB_PENTATONIC_HZ[first];
  const step = 1 + Math.floor(mulberry32(seedOf('synth/ui/orb_b.wav'))() * (ORB_PENTATONIC_HZ.length - 1));
  return ORB_PENTATONIC_HZ[(first + step) % ORB_PENTATONIC_HZ.length];
}

function buildOrb(c, variant) {
  const out = zeros(c.n);
  const baseHz = orbBaseHz(variant);
  const tone = harmonicTone(usableLength(c), {fromHz: baseHz, toHz: baseHz * 1.05, glideSec: 0.015, partials: [[1, 1], [2, 0.3], [3, 0.12]]});
  multiply(tone, envPerc(tone.length, 0.002, 0.035));
  addLayer(out, tone, 1, LEAD_IN);
  return out;
}

function buildSplash(c) {
  const out = zeros(c.n);
  const len = usableLength(c);
  addLayer(out, lowpass(noiseBurst(len, c.rand, 900, 0.6, 0.008, 0.09), 6000), 1, LEAD_IN);
  addLayer(out, highpass(noiseBurst(len, c.rand, 3000, 0.6, 0.015, 0.07), 2500), 0.5, LEAD_IN);
  addLayer(out, lowpass(noiseBurst(len, c.rand, 350, 0.6, 0.01, 0.08), 350), 0.6, LEAD_IN);
  addLayer(out, percussiveTone(msToSamples(240), {fromHz: 380, toHz: 180, glideSec: 0.05, tauSec: 0.04}), 0.4, LEAD_IN + msToSamples(c.ms * 0.1));
  addLayer(out, grainBursts(usableLength(c), c.rand, {
    count: 8, startMs: c.ms * 0.2, endMs: c.ms * 0.85, minHz: 700, maxHz: 900,
    minTauMs: 10, maxTauMs: 14, glideTo: 0.55, noise: false, decay: 0.5,
  }), 0.2, LEAD_IN);
  return out;
}

function buildSwim(c) {
  const out = zeros(c.n);
  const len = usableLength(c);
  const swish = lowpass(whiteNoise(c.rand, len), 1400, 3);
  multiply(swish, envArc(len, 0.45));
  addLayer(out, swish, 1, LEAD_IN);
  addLayer(out, sweptNoise(len, c.rand, 500, 1200, 0.7, 0.5, false), 0.45, LEAD_IN);
  addLayer(out, grainBursts(usableLength(c), c.rand, {
    count: 3, startMs: 15, endMs: c.ms * 0.7, minHz: 700, maxHz: 1100,
    minTauMs: 10, maxTauMs: 14, glideTo: 1.6, noise: false, decay: 0.3,
  }), 0.12, LEAD_IN);
  return out;
}

function buildCritHit(c) {
  const out = zeros(c.n);
  const len = (ms) => msToSamples(ms);
  addLayer(out, percussiveTone(len(230), {fromHz: 130, toHz: 60, glideSec: 0.02, tauSec: 0.045}), 0.9, LEAD_IN);
  addLayer(out, noiseBurst(len(130), c.rand, 1200, 0.8, 0.001, 0.025), 0.7, LEAD_IN);
  for (const [hz, tauMs, amp] of [[3170, 90, 0.5], [4750, 60, 0.3], [6340, 40, 0.15]]) {
    addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz, tauSec: tauMs / 1000}), amp, LEAD_IN + 8);
  }
  return out;
}

function buildItemBreak(c) {
  const out = zeros(c.n);
  addLayer(out, noiseBurst(msToSamples(35), c.rand, 2600, 2, 0.0003, 0.006), 1, LEAD_IN);
  addLayer(out, grainBursts(usableLength(c), c.rand, {
    count: 14, startMs: 4, endMs: c.ms * 0.8, minHz: 1500, maxHz: 4500,
    minTauMs: 3, maxTauMs: 8, noise: true, q: 2, decay: 0.6,
  }), 0.6, LEAD_IN);
  addLayer(out, noiseBurst(msToSamples(260), c.rand, 700, 0.7, 0.002, 0.05, false, 700), 0.5, LEAD_IN);
  return out;
}

function buildBowDraw(c) {
  const len = usableLength(c);
  const out = zeros(c.n);
  addLayer(out, stickSlipCreak(len, c.rand, {
    rate: [70, 150], resonance: [800, 1700], q: 10, jitter: 0.4, ampJitter: 0.4, wobble: 80, wobbleHz: 2.2,
    env: [0.75, 0.05, 1, 0.2], roughness: 0.3, roughnessHz: 14,
  }), 0.9, LEAD_IN);
  const tension = lowpass(highpass(whiteNoise(c.rand, len), 1200), 2600);
  multiply(tension, envArc(len, 0.8));
  addLayer(out, tension, 0.18, LEAD_IN);
  return out;
}

function buildShieldBlock(c) {
  const out = zeros(c.n);
  const len = (ms) => msToSamples(ms);
  addLayer(out, percussiveTone(len(150), {fromHz: 160, toHz: 90, glideSec: 0.02, tauSec: 0.03}), 0.6, LEAD_IN);
  addLayer(out, noiseBurst(len(30), c.rand, 1800, 1.2, 0.0003, 0.005), 0.5, LEAD_IN);
  for (const [hz, tauMs, amp] of [[190, 25, 0.6], [420, 20, 0.4], [980, 14, 0.25]]) {
    addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz, tauSec: tauMs / 1000}), amp, LEAD_IN);
  }
  for (const [hz, tauMs, amp] of [[1435, 110, 0.35], [2808, 90, 0.22], [4643, 60, 0.12]]) {
    addLayer(out, percussiveTone(len(tauMs * 5 + 2), {fromHz: hz, tauSec: tauMs / 1000}), amp, LEAD_IN + 4);
  }
  return out;
}

function buildBurp(c) {
  const voice = formantVoice(usableLength(c), c.rand, {
    contour: [[0, 105], [0.15, 96], [0.7, 84], [1, 72]],
    vibratoHz: 24, vibratoDepth: 0.14, harmonics: 14, rolloff: 0.85,
    formants: scaledFormants([[420, 110, 1], [1300, 260, 0.6], [2400, 400, 0.25]], 1),
    breath: [900, 900, 0.12, 'white'], roughness: 0.4, roughnessHz: 60,
    env: [0.06, 0.1, 0.85, 0.25],
  });
  return offsetInto(c.n, voice, LEAD_IN);
}

function buildBite(c) {
  const out = zeros(c.n);
  addLayer(out, grainBursts(usableLength(c), c.rand, {
    count: 9, startMs: 0, endMs: c.ms * 0.6, minHz: 1200, maxHz: 4200,
    minTauMs: 3, maxTauMs: 7, noise: true, q: 2, decay: 0.5,
  }), 1, LEAD_IN);
  addLayer(out, noiseBurst(msToSamples(130), c.rand, 1800, 0.7, 0.001, 0.025, false, 1800), 0.6, LEAD_IN);
  return out;
}

function buildDrink(c) {
  const out = zeros(c.n);
  for (const frac of [0, 0.45]) {
    const at = LEAD_IN + msToSamples(c.ms * frac);
    addLayer(out, percussiveTone(msToSamples(230), {fromHz: 330, toHz: 170, glideSec: 0.05, tauSec: 0.045}), 1, at);
    addLayer(out, noiseBurst(msToSamples(150), c.rand, 700, 1, 0.003, 0.03), 0.35, at);
    addLayer(out, percussiveTone(msToSamples(60), {fromHz: 900, toHz: 1400, glideSec: 0.03, tauSec: 0.012}), 0.2, at + msToSamples(20));
  }
  return out;
}

function buildRain(c) {
  const loopSamples = c.n;
  const fadeSamples = Math.min(msToSamples(RAIN_CROSSFADE_MS), Math.floor(c.n / 2));
  const searchSamples = msToSamples(RAIN_CUT_SEARCH_MS);
  const total = loopSamples + fadeSamples + searchSamples;
  const rand = c.rand;
  const hiss = lowpass(highpass(whiteNoise(rand, total), 400), 6800, 2);
  const sway = smoothNoise(rand, total, 0.4);
  for (let i = 0; i < total; i++) hiss[i] *= 1 + 0.12 * sway[i];
  const droplets = zeros(total);
  const candidates = Math.round((total / SYNTH_RATE) * 1100);
  const intensityPhase = rand() * TAU;
  for (let k = 0; k < candidates; k++) {
    const at = Math.floor(rand() * (total - 400));
    const wave = Math.sin((Math.PI * at) / (SYNTH_RATE * 2.05) + intensityPhase);
    if (rand() > 0.6 + 0.4 * wave * wave) continue;
    const hz = 1500 + 4200 * rand() * rand();
    const tauMs = 2 + 5 * rand();
    const amp = 0.12 + 0.88 * rand() * rand() * rand();
    addInto(droplets, percussiveTone(msToSamples(tauMs * 5 + 2), {fromHz: hz, tauSec: tauMs / 1000, attackSec: 0.0003}), at, amp);
  }
  const body = lowpass(brownNoise(rand, total), 260);
  normalizeRms(hiss, 1);
  normalizeRms(droplets, 1);
  normalizeRms(body, 1);
  const texture = zeros(total);
  for (let i = 0; i < total; i++) texture[i] = 0.5 * hiss[i] + 0.5 * droplets[i] + 0.3 * body[i];
  let cut = 0;
  let bestJump = Infinity;
  for (let candidate = 0; candidate <= searchSamples; candidate++) {
    const jump = Math.abs(texture[loopSamples + candidate] - texture[loopSamples + candidate - 1]);
    if (jump < bestJump) {
      bestJump = jump;
      cut = candidate;
    }
  }
  const out = zeros(loopSamples);
  for (let i = 0; i < fadeSamples; i++) {
    const theta = (Math.PI / 2) * (i / fadeSamples);
    out[i] = texture[cut + loopSamples + i] * Math.cos(theta) + texture[cut + i] * Math.sin(theta);
  }
  out.set(texture.subarray(cut + fadeSamples, cut + loopSamples), fadeSamples);
  return out;
}

function buildThunder(c, variant) {
  const n = c.n;
  const rand = c.rand;
  const isFirst = variant === 'a';
  const rumble = lowpass(brownNoise(rand, n), isFirst ? 170 : 140);
  const flutter = zeros(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    phase += (TAU * lerp(isFirst ? 3.2 : 2.6, isFirst ? 6 : 4.6, i / n)) / SYNTH_RATE;
    flutter[i] = 1 + 0.55 * Math.sin(phase);
  }
  multiply(rumble, flutter);
  multiply(rumble, bumpEnvelope(n, isFirst ? [[0, 0.5, 1], [0.35, 0.95, 0.75], [0.7, 1, 0.45]] : [[0, 0.6, 1], [0.45, 1, 0.85]]));
  const out = zeros(n);
  addLayer(out, rumble, 1);
  const mid = lowpass(pinkNoise(rand, n), 720, 2);
  multiply(mid, bumpEnvelope(n, [[0, 0.7, 1], [0.5, 1, 0.6]]));
  addLayer(out, mid, 0.8);
  addLayer(out, noiseBurst(msToSamples(isFirst ? 700 : 900), rand, 750, 0.7, 0.045, 0.14, false, 1700), 0.8, LEAD_IN);
  addLayer(out, noiseBurst(msToSamples(600), rand, 220, 0.6, 0.07, 0.12, true), 0.7, LEAD_IN);
  const onsetSamples = msToSamples(isFirst ? 160 : 200);
  for (let i = 0; i < onsetSamples && i < n; i++) out[i] *= 0.5 * (1 - Math.cos((Math.PI * i) / onsetSamples));
  return out;
}

const MOB_AMBIENT_PEAK_DB = -6;
const MOB_HURT_PITCH = 1.25;
const MOB_HIGH_PASS_HZ = 85;
const MOB_RMS_CEILING_DB = -18;

function sawPartials(count) {
  return Array.from({length: count}, (_, k) => [k + 1, 1 / (k + 1)]);
}

function mobVoice(c, spec) {
  const formantScale = 1 + (c.pitch - 1) * 0.5;
  const env = spec.env.slice();
  env[0] *= 1 - 0.6 * c.punch;
  env[2] *= 1 - 0.15 * c.punch;
  const voice = formantVoice(usableLength(c), c.rand, {
    ...spec,
    contour: scaledContour(spec.contour, c.pitch),
    formants: scaledFormants(spec.formants, formantScale),
    breath: spec.breath ? [spec.breath[0] * formantScale, spec.breath[1] * formantScale, spec.breath[2], spec.breath[3]] : null,
    env,
  });
  return offsetInto(c.n, voice, LEAD_IN);
}

function buildMobSound(c, recipe) {
  const out = recipe.build(c);
  if (c.punch > 0) {
    addLayer(out, percussiveTone(msToSamples(240), {fromHz: 170, toHz: 70, glideSec: 0.02, tauSec: 0.04}), 0.35 * c.punch, LEAD_IN);
    addLayer(out, noiseBurst(msToSamples(50), c.rand, 900, 0.8, 0.0005, 0.009), 0.25 * c.punch, LEAD_IN);
  }
  return out;
}

const MOB_RECIPES = {
  zombie: {ms: 700, build: (c) => mobVoice(c, {
    contour: [[0, 96], [0.35, 104], [0.75, 86], [1, 78]], vibratoHz: 5, vibratoDepth: 0.05, jitter: 0.03,
    harmonics: 16, rolloff: 0.9, formants: [[520, 90, 1], [980, 140, 0.7], [2450, 260, 0.3]],
    breath: [1400, 900, 0.16, 'white'], roughness: 0.5, roughnessHz: 45, env: [0.14, 0.2, 0.75, 0.3],
  })},
  skeleton: {ms: 450, build: (c) => {
    const out = zeros(c.n);
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: 6, startMs: 1, endMs: c.ms * 0.82, minHz: 1100, maxHz: 2700,
      minTauMs: 7, maxTauMs: 12, noise: false, decay: 0.35, pitch: c.pitch, jitterMs: c.ms * 0.06,
    }), 1, LEAD_IN);
    for (const frac of [0.05, 0.52]) {
      addLayer(out, percussiveTone(msToSamples(90), {fromHz: 520 * c.pitch, toHz: 470 * c.pitch, glideSec: 0.02, tauSec: 0.02}), 0.35, LEAD_IN + msToSamples(c.ms * frac));
    }
    addLayer(out, noiseBurst(msToSamples(60), c.rand, 1500, 0.8, 0.001, 0.012, false, 4000), 0.2, LEAD_IN);
    return out;
  }},
  creeper: {ms: 400, build: (c) => {
    const len = usableLength(c);
    const hiss = lowpass(highpass(whiteNoise(c.rand, len), 1500 * c.pitch, 1), 4200, 3);
    multiply(hiss, envArc(len, 0.45));
    const out = zeros(c.n);
    addLayer(out, hiss, 1, LEAD_IN);
    const body = lowpass(bandpass(pinkNoise(c.rand, len), 900, 900, 1.2), 2500, 2);
    multiply(body, envArc(len, 0.4));
    addLayer(out, body, 0.35, LEAD_IN);
    return out;
  }},
  spider: {ms: 400, build: (c) => {
    const out = zeros(c.n);
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: 7, startMs: 1, endMs: c.ms * 0.8, minHz: 2500, maxHz: 4000,
      minTauMs: 5, maxTauMs: 8, q: 2, noise: true, decay: 0.2, pitch: c.pitch, jitterMs: c.ms * 0.05,
    }), 1, LEAD_IN);
    const scuff = bandpass(pinkNoise(c.rand, usableLength(c)), 1500, 1500, 0.8);
    multiply(scuff, envArc(scuff.length, 0.3));
    addLayer(out, scuff, 0.3, LEAD_IN);
    return out;
  }},
  enderman: {ms: 350, build: (c) => {
    const len = usableLength(c);
    const tone = harmonicTone(len, {
      contour: scaledContour([[0, 220], [0.45, 640], [1, 260]], c.pitch), vibratoHz: 9, vibratoDepth: 0.03, partials: [[1, 1], [2, 0.5], [3, 0.25]],
    });
    const shaped = zeros(len);
    addLayer(shaped, bandpass(tone, 800 * c.pitch, 800 * c.pitch, 3), 1);
    addLayer(shaped, bandpass(tone, 1700 * c.pitch, 1700 * c.pitch, 3), 0.6);
    const whoosh = bandpass(whiteNoise(c.rand, len), 1200, 1200, 2);
    multiply(whoosh, envArc(len, 0.4));
    addLayer(shaped, whoosh, 0.22);
    multiply(shaped, envAdsr(len, 0.02, 0.03, 0.85, (len / SYNTH_RATE) * 0.35));
    return offsetInto(c.n, shaped, LEAD_IN);
  }},
  slime: {ms: 300, build: (c) => {
    const out = zeros(c.n);
    addLayer(out, percussiveTone(msToSamples(200), {
      contour: scaledContour([[0, 300], [1, 140]], c.pitch), tauSec: 0.06, vibratoHz: 20, vibratoDepth: 0.12,
    }), 0.7, LEAD_IN);
    addLayer(out, noiseBurst(msToSamples(200), c.rand, 800, 0.8, 0.002, 0.045), 0.8, LEAD_IN);
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: 3, startMs: 10, endMs: c.ms * 0.6, minHz: 600, maxHz: 900,
      minTauMs: 12, maxTauMs: 16, glideTo: 1.8, noise: false, decay: 0.2, pitch: c.pitch,
    }), 0.3, LEAD_IN);
    return out;
  }},
  phantom: {ms: 600, build: (c) => {
    const out = zeros(c.n);
    for (const frac of [0, 0.35]) {
      const flapLen = msToSamples(c.ms * 0.28);
      const flap = lowpass(pinkNoise(c.rand, flapLen), 520, 2);
      multiply(flap, envArc(flapLen, 0.4));
      addLayer(out, flap, 1 - frac * 0.8, LEAD_IN + msToSamples(c.ms * frac));
    }
    const cryLen = msToSamples(c.ms * 0.45);
    const cry = bandpass(harmonicTone(cryLen, {
      contour: scaledContour([[0, 900], [0.5, 1350], [1, 1000]], c.pitch), vibratoHz: 14, vibratoDepth: 0.05, partials: [[1, 1], [2, 0.4], [3, 0.2]],
    }), 2000, 2000, 2);
    multiply(cry, envArc(cryLen, 0.45));
    addLayer(out, cry, 0.35, LEAD_IN + msToSamples(c.ms * 0.3));
    return out;
  }},
  witch: {ms: 550, build: (c) => {
    const out = zeros(c.n);
    const noteLen = msToSamples(c.ms * 0.32);
    for (let k = 0; k < 3; k++) {
      const note = formantVoice(noteLen, c.rand, {
        contour: scaledContour([[0, 330], [1, 280]], c.pitch), vibratoHz: 6, vibratoDepth: 0.02, harmonics: 14, rolloff: 0.86,
        formants: scaledFormants([[600, 110, 1], [1900, 250, 0.6], [2600, 350, 0.25]], c.pitch),
        breath: [2000 * c.pitch, 1600 * c.pitch, 0.2, 'white'], env: [0.12, 0.25, 0.5, 0.3],
      });
      addLayer(out, note, 1 - k * 0.12, LEAD_IN + msToSamples(c.ms * 0.3 * k));
    }
    return out;
  }},
  pillager: {ms: 300, build: (c) => mobVoice(c, {
    contour: [[0, 150], [0.3, 156], [1, 110]], jitter: 0.02, harmonics: 16, rolloff: 0.9,
    formants: [[560, 110, 1], [1200, 180, 0.6], [2400, 300, 0.3]], breath: [1200, 1000, 0.14, 'pink'],
    roughness: 0.45, roughnessHz: 40, env: [0.08, 0.25, 0.7, 0.3],
  })},
  creaking: {ms: 1200, windowMs: [1000, 1400], build: (c) => offsetInto(c.n, stickSlipCreak(usableLength(c), c.rand, {
    rate: [45, 80], resonance: [900, 1500], q: 16, jitter: 0.35, ampJitter: 0.4, wobble: 150, wobbleHz: 2.3,
    env: [0.15, 0.15, 0.85, 0.3], roughness: 0.5, roughnessHz: 6,
  }), LEAD_IN)},
  cow: {ms: 700, build: (c) => mobVoice(c, {
    contour: [[0, 125], [0.25, 120], [0.7, 108], [1, 96]], vibratoHz: 5.5, vibratoDepth: 0.03, harmonics: 18, rolloff: 0.9,
    formants: [[380, 820, 90, 1], [850, 1000, 150, 0.75], [2350, 2350, 300, 0.25]], breath: [1000, 1200, 0.08, 'pink'],
    env: [0.18, 0.15, 0.85, 0.3],
  })},
  pig: {ms: 420, build: (c) => {
    const out = zeros(c.n);
    const noteLen = msToSamples(c.ms * 0.46);
    for (let k = 0; k < 2; k++) {
      const note = formantVoice(noteLen, c.rand, {
        contour: scaledContour([[0, 165], [0.35, 190], [1, 130]], c.pitch), jitter: 0.02, harmonics: 16, rolloff: 0.9,
        formants: scaledFormants([[520, 110, 1], [1500, 220, 0.7], [2600, 350, 0.3]], c.pitch),
        breath: [1400 * c.pitch, 1000 * c.pitch, 0.12, 'white'], roughness: 0.35, roughnessHz: 48, env: [0.08, 0.2, 0.7, 0.3],
      });
      addLayer(out, note, 1 - k * 0.1, LEAD_IN + msToSamples(c.ms * 0.48 * k));
    }
    return out;
  }},
  sheep: {ms: 600, build: (c) => mobVoice(c, {
    contour: [[0, 240], [0.2, 262], [0.8, 245], [1, 215]], vibratoHz: 7.5, vibratoDepth: 0.08, harmonics: 14, rolloff: 0.9,
    formants: [[760, 120, 1], [1300, 200, 0.7], [2500, 350, 0.3]], breath: [1500, 1200, 0.22, 'white'], env: [0.12, 0.2, 0.8, 0.3],
  })},
  chicken: {ms: 300, build: (c) => {
    const out = zeros(c.n);
    for (const frac of [0, 0.45]) {
      const at = LEAD_IN + msToSamples(c.ms * frac);
      addLayer(out, percussiveTone(msToSamples(110), {fromHz: 1350 * c.pitch, toHz: 900 * c.pitch, glideSec: 0.012, tauSec: 0.018}), 0.7, at);
      addLayer(out, noiseBurst(msToSamples(55), c.rand, 2500 * c.pitch, 1.2, 0.0004, 0.009), 0.45, at);
    }
    return out;
  }},
  wolf: {ms: 200, build: (c) => mobVoice(c, {
    contour: [[0, 250], [0.3, 290], [1, 170]], jitter: 0.02, harmonics: 18, rolloff: 0.9,
    formants: [[700, 130, 1], [1400, 220, 0.65], [2600, 400, 0.3]], breath: [1600, 1400, 0.12, 'white'],
    roughness: 0.3, roughnessHz: 55, env: [0.04, 0.2, 0.6, 0.35],
  })},
  cat: {ms: 550, build: (c) => mobVoice(c, {
    contour: [[0, 430], [0.3, 620], [0.65, 540], [1, 330]], vibratoHz: 6, vibratoDepth: 0.035, harmonics: 12, rolloff: 0.9,
    formants: [[380, 460, 110, 1], [2100, 950, 350, 0.6], [3100, 2600, 500, 0.3]], breath: [2400, 2000, 0.08, 'white'],
    env: [0.1, 0.15, 0.85, 0.3],
  })},
  fox: {ms: 220, build: (c) => mobVoice(c, {
    contour: [[0, 620], [0.35, 940], [1, 520]], jitter: 0.02, harmonics: 8, rolloff: 0.9,
    formants: [[900, 140, 1], [2000, 300, 0.6], [3200, 500, 0.35]], breath: [2500, 2000, 0.25, 'white'], env: [0.05, 0.15, 0.7, 0.3],
  })},
  panda: {ms: 400, build: (c) => {
    const out = zeros(c.n);
    for (const frac of [0, 0.5]) {
      const at = LEAD_IN + msToSamples(c.ms * frac);
      const puffLen = msToSamples(c.ms * 0.3);
      const puff = lowpass(whiteNoise(c.rand, puffLen), 850, 3);
      multiply(puff, envArc(puffLen, 0.4));
      addLayer(out, puff, 1, at);
      addLayer(out, percussiveTone(msToSamples(140), {fromHz: 130 * c.pitch, toHz: 100 * c.pitch, glideSec: 0.06, tauSec: 0.05}), 0.5, at);
    }
    return out;
  }},
  rabbit: {ms: 160, build: (c) => {
    const len = usableLength(c);
    const squeak = harmonicTone(len, {
      contour: scaledContour([[0, 1900], [0.6, 2700], [1, 2500]], c.pitch), vibratoHz: 15, vibratoDepth: 0.02, partials: [[1, 1], [2, 0.3]],
    });
    multiply(squeak, envAdsr(len, 0.012, 0.01, 0.8, (len / SYNTH_RATE) * 0.35));
    return offsetInto(c.n, squeak, LEAD_IN);
  }},
  goat: {ms: 500, build: (c) => mobVoice(c, {
    contour: [[0, 270], [0.5, 275], [1, 240]], vibratoHz: 13, vibratoDepth: 0.16, harmonics: 14, rolloff: 0.9,
    formants: [[620, 120, 1], [1750, 260, 0.7], [2700, 400, 0.3]], breath: [1800, 1400, 0.15, 'white'], env: [0.1, 0.15, 0.85, 0.3],
  })},
  llama: {ms: 600, build: (c) => mobVoice(c, {
    contour: [[0, 215], [0.4, 232], [1, 200]], vibratoHz: 5, vibratoDepth: 0.03, harmonics: 18, rolloff: 0.86,
    formants: [[290, 80, 1], [820, 140, 0.5], [2250, 300, 0.18]], breath: [900, 800, 0.06, 'pink'], env: [0.2, 0.2, 0.85, 0.35],
  })},
  horse: {ms: 750, build: (c) => mobVoice(c, {
    contour: [[0, 230], [0.2, 330], [0.55, 290], [1, 195]], vibratoHz: 8.5, vibratoDepth: 0.11, jitter: 0.03, harmonics: 12, rolloff: 0.9,
    formants: [[420, 110, 1], [2000, 320, 0.55], [3000, 500, 0.3]], breath: [2600, 1800, 0.2, 'white'], env: [0.08, 0.15, 0.8, 0.3],
  })},
  bee: {ms: 500, build: (c) => {
    const len = usableLength(c);
    const buzz = lowpass(harmonicTone(len, {
      contour: scaledContour([[0, 190], [0.4, 215], [1, 185]], c.pitch), vibratoHz: 3, vibratoDepth: 0.04, partials: sawPartials(14),
    }), 3200);
    multiply(buzz, envAdsr(len, 0.05, 0.05, 0.9, (len / SYNTH_RATE) * 0.25));
    applyRoughness(buzz, c.rand, 0.25, 9);
    return offsetInto(c.n, buzz, LEAD_IN);
  }},
  bat: {ms: 220, build: (c) => {
    const out = zeros(c.n);
    for (const frac of [0, 0.5]) {
      addLayer(out, percussiveTone(msToSamples(90), {fromHz: 4800 * c.pitch, toHz: 6800 * c.pitch, glideSec: 0.035, tauSec: 0.012}), 1 - frac, LEAD_IN + msToSamples(c.ms * frac));
    }
    return out;
  }},
  frog: {ms: 350, build: (c) => {
    const len = usableLength(c);
    const pulses = zeros(len);
    const contour = scaledContour([[0, 115], [1, 80]], c.pitch);
    let pulsePhase = 0;
    for (let i = 0; i < len; i++) {
      pulsePhase += interpContour(contour, i / (len - 1)) / SYNTH_RATE;
      if (pulsePhase >= 1) {
        pulsePhase -= 1;
        pulses[i] = 1;
      }
    }
    const croak = bandpass(pulses, 480 * c.pitch, 760 * c.pitch, 5);
    multiply(croak, envAdsr(len, 0.02, 0.03, 0.8, 0.06));
    applyRoughness(croak, c.rand, 0.4, 20);
    const out = zeros(len);
    addLayer(out, croak, 1);
    addLayer(out, noiseBurst(len, c.rand, 900 * c.pitch, 1, 0.03, 0.1, false, 2500), 0.12);
    return offsetInto(c.n, out, LEAD_IN);
  }},
  dolphin: {ms: 350, build: (c) => {
    const out = zeros(c.n);
    for (let k = 0; k < 4; k++) {
      addLayer(out, noiseBurst(msToSamples(14), c.rand, 3500 * c.pitch, 1.2, 0.0002, 0.0025), 0.8, LEAD_IN + msToSamples(k * c.ms * 0.06));
    }
    const chirpLen = msToSamples(c.ms * 0.5);
    addLayer(out, percussiveTone(chirpLen, {
      fromHz: 3200 * c.pitch, toHz: 6200 * c.pitch, glideSec: chirpLen / SYNTH_RATE, tauSec: 0.09, partials: [[1, 1], [2, 0.15]],
    }), 0.6, LEAD_IN + msToSamples(c.ms * 0.3));
    return out;
  }},
  cod: {ms: 250, build: (c) => {
    const out = zeros(c.n);
    addLayer(out, noiseBurst(msToSamples(220), c.rand, 900, 0.7, 0.003, 0.045, false, 1200), 1, LEAD_IN);
    addLayer(out, percussiveTone(msToSamples(220), {fromHz: 110 * c.pitch, toHz: 60 * c.pitch, glideSec: 0.03, tauSec: 0.04}), 0.6, LEAD_IN);
    addLayer(out, noiseBurst(msToSamples(90), c.rand, 2200, 1, 0.002, 0.02), 0.4, LEAD_IN);
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: 3, startMs: 15, endMs: c.ms * 0.7, minHz: 900, maxHz: 1000,
      minTauMs: 8, maxTauMs: 12, glideTo: 0.5, noise: false, decay: 0.3, pitch: c.pitch,
    }), 0.2, LEAD_IN);
    return out;
  }},
  axolotl: {ms: 200, build: (c) => {
    const len = usableLength(c);
    const squeak = harmonicTone(len, {
      fromHz: 950 * c.pitch, toHz: 1500 * c.pitch, glideSec: (len / SYNTH_RATE) * 0.6, vibratoHz: 12, vibratoDepth: 0.02, partials: [[1, 1], [2, 0.2]],
    });
    multiply(squeak, envAdsr(len, 0.015, 0.01, 0.85, (len / SYNTH_RATE) * 0.35));
    multiply(squeak, envArc(len, 0.3));
    const out = zeros(len);
    addLayer(out, squeak, 1);
    const breath = bandpass(whiteNoise(c.rand, len), 1400, 1400, 1);
    multiply(breath, envArc(len, 0.3, true));
    addLayer(out, breath, 0.12);
    return offsetInto(c.n, out, LEAD_IN);
  }},
  turtle: {ms: 250, build: (c) => mobVoice(c, {
    contour: [[0, 140], [1, 112]], harmonics: 16, rolloff: 0.88,
    formants: [[420, 130, 1], [900, 190, 0.5], [2200, 350, 0.12]], breath: [700, 600, 0.05, 'pink'], env: [0.12, 0.2, 0.75, 0.3],
  })},
  villager: {ms: 300, build: (c) => mobVoice(c, {
    contour: [[0, 255], [0.5, 232], [1, 185]], jitter: 0.015, harmonics: 16, rolloff: 0.9,
    formants: [[420, 100, 1], [1250, 180, 0.5], [2350, 340, 0.14]], breath: [900, 800, 0.04, 'pink'], env: [0.1, 0.15, 0.8, 0.3],
  })},
  iron_golem: {ms: 800, build: (c) => {
    const out = mobVoice(c, {
      contour: [[0, 92], [0.3, 88], [1, 72]], vibratoHz: 4, vibratoDepth: 0.03, jitter: 0.02, harmonics: 20, rolloff: 0.9,
      formants: [[420, 100, 1], [820, 150, 0.6], [1900, 300, 0.25]], breath: [700, 700, 0.08, 'pink'],
      roughness: 0.4, roughnessHz: 30, env: [0.2, 0.2, 0.85, 0.3],
    });
    for (const [hz, tauSec, amp] of [[523, 0.3, 0.36], [1440, 0.24, 0.22], [2810, 0.18, 0.12]]) {
      const ring = percussiveTone(usableLength(c), {fromHz: hz, tauSec});
      applyRoughness(ring, c.rand, 0.5, 4);
      addLayer(out, ring, amp, LEAD_IN);
    }
    return out;
  }},
  polar_bear: {ms: 600, build: (c) => mobVoice(c, {
    contour: [[0, 118], [0.5, 112], [1, 100]], vibratoHz: 4, vibratoDepth: 0.04, jitter: 0.03, harmonics: 18, rolloff: 0.9,
    formants: [[520, 120, 1], [1150, 200, 0.6], [2400, 350, 0.25]], breath: [900, 900, 0.25, 'white'],
    roughness: 0.7, roughnessHz: 32, env: [0.15, 0.2, 0.85, 0.3],
  })},
  armadillo: {ms: 400, build: (c) => {
    const out = zeros(c.n);
    for (const frac of [0, 0.33, 0.66]) {
      const sniffLen = msToSamples(c.ms * 0.22);
      const sniff = bandpass(whiteNoise(c.rand, sniffLen), 1300 * c.pitch, 1300 * c.pitch, 1);
      multiply(sniff, envArc(sniffLen, 0.4));
      addLayer(out, sniff, 1, LEAD_IN + msToSamples(c.ms * frac));
    }
    addLayer(out, grainBursts(usableLength(c), c.rand, {
      count: 10, startMs: 0, endMs: c.ms * 0.9, minHz: 3000, maxHz: 6000,
      minTauMs: 2, maxTauMs: 5, q: 2, noise: true, decay: 0.2, pitch: c.pitch,
    }), 0.2, LEAD_IN);
    return out;
  }},
};

const MOB_ARCHETYPES = {
  zombie: ['zombie', 'zombie_villager', 'husk', 'drowned'],
  skeleton: ['skeleton', 'stray', 'bogged'],
  creeper: ['creeper'],
  spider: ['spider'],
  enderman: ['enderman'],
  slime: ['slime', 'slime_medium', 'slime_small'],
  phantom: ['phantom'],
  witch: ['witch'],
  pillager: ['pillager'],
  creaking: ['creaking'],
  cow: ['cow', 'mooshroom'],
  pig: ['pig'],
  sheep: ['sheep'],
  chicken: ['chicken'],
  wolf: ['wolf'],
  cat: ['cat', 'ocelot'],
  fox: ['fox'],
  panda: ['panda'],
  rabbit: ['rabbit'],
  goat: ['goat'],
  llama: ['llama'],
  horse: ['horse', 'donkey'],
  bee: ['bee'],
  bat: ['bat'],
  frog: ['frog'],
  dolphin: ['dolphin'],
  cod: ['cod', 'salmon', 'tropical_fish', 'pufferfish'],
  axolotl: ['axolotl'],
  turtle: ['turtle'],
  villager: ['villager', 'wandering_trader'],
  iron_golem: ['iron_golem'],
  polar_bear: ['polar_bear'],
  armadillo: ['armadillo'],
};

const SYNTH_SPECS = [];

function addSynth(file, ms, peakDb, family, build, options = {}) {
  const [minMs, maxMs] = options.windowMs ?? WINDOWS_MS[family];
  SYNTH_SPECS.push({
    file,
    ms,
    peakDb,
    family,
    build,
    minMs,
    maxMs,
    attackMs: options.attackMs ?? 4,
    releaseMs: options.releaseMs ?? 16,
    highpassHz: options.highpassHz ?? 0,
    highpassStages: options.highpassStages ?? 1,
    rmsCeilingDb: options.rmsCeilingDb,
    encode: options.encode ?? 'wav',
    seam: options.seam ?? false,
  });
}

function registerSynthSpecs() {
  for (const material of BLOCK_MATERIALS) {
    const durations = BLOCK_DURATION_MS[material];
    ['a', 'b', 'c'].forEach((suffix, variant) => {
      addSynth(`synth/blocks/${material}_step_${suffix}.wav`, durations.step, BLOCK_KIND_TUNING.step.peakDb, 'step', (c) => buildBlockSound(c, material, 'step', variant));
    });
    ['a', 'b'].forEach((suffix, variant) => {
      addSynth(`synth/blocks/${material}_dig_${suffix}.wav`, durations.dig, BLOCK_KIND_TUNING.dig.peakDb, 'dig', (c) => buildBlockSound(c, material, 'dig', variant));
    });
    addSynth(`synth/blocks/${material}_hit.wav`, durations.hit, BLOCK_KIND_TUNING.hit.peakDb, 'hit', (c) => buildBlockSound(c, material, 'hit', 0));
  }
  for (const [material, durations] of Object.entries(DOOR_DURATION_MS)) {
    addSynth(`synth/doors/${material}_open.wav`, durations.open, -6, 'door', (c) => buildDoor(c, material, 'open'));
    addSynth(`synth/doors/${material}_close.wav`, durations.close, -6, 'door', (c) => buildDoor(c, material, 'close'));
  }
  addSynth('synth/ui/chest_open.wav', 300, -8, 'chest', (c) => buildChest(c, 'open'));
  addSynth('synth/ui/chest_close.wav', 250, -8, 'chest', (c) => buildChest(c, 'close'));
  addSynth('synth/ui/screen_open.wav', 160, -14, 'screen', (c) => buildScreen(c, 'open'));
  addSynth('synth/ui/screen_close.wav', 150, -14, 'screen', (c) => buildScreen(c, 'close'));
  addSynth('synth/ui/levelup.wav', 600, -6, 'levelup', buildLevelUp);
  addSynth('synth/ui/orb_a.wav', 120, -10, 'orb', (c) => buildOrb(c, 'a'));
  addSynth('synth/ui/orb_b.wav', 100, -10, 'orb', (c) => buildOrb(c, 'b'));
  addSynth('synth/water/splash_a.wav', 550, -5, 'splash', buildSplash);
  addSynth('synth/water/splash_b.wav', 480, -5, 'splash', buildSplash);
  addSynth('synth/water/swim_a.wav', 260, -14, 'swim', buildSwim);
  addSynth('synth/water/swim_b.wav', 230, -14, 'swim', buildSwim);
  addSynth('synth/combat/crit_hit.wav', 220, -4, 'critHit', buildCritHit);
  addSynth('synth/combat/item_break.wav', 200, -6, 'itemBreak', buildItemBreak);
  addSynth('synth/combat/bow_draw.wav', 400, -10, 'bowDraw', buildBowDraw);
  addSynth('synth/combat/shield_block.wav', 260, -5, 'shieldBlock', buildShieldBlock);
  addSynth('synth/eat/burp.wav', 350, -6, 'burp', buildBurp);
  addSynth('synth/eat/bite_a.wav', 120, -8, 'bite', buildBite);
  addSynth('synth/eat/drink_a.wav', 240, -7, 'drink', buildDrink);
  addSynth('synth/eat/drink_b.wav', 220, -7, 'drink', buildDrink);
  for (const [instrument, spec] of Object.entries(NOTE_INSTRUMENTS)) {
    addSynth(`synth/notes/${instrument}.wav`, spec.ms, spec.peakDb, 'note', (c) => buildNote(c, instrument));
  }
  const ogg = {encode: 'ogg'};
  addSynth('ambience/rain.ogg', 8000, -6, 'rain', buildRain, {...ogg, attackMs: 0, releaseMs: 0, seam: true});
  addSynth('ambience/thunder_a.ogg', 3000, -3, 'thunder', (c) => buildThunder(c, 'a'), {...ogg, attackMs: 5, releaseMs: 400, highpassHz: 28});
  addSynth('ambience/thunder_b.ogg', 3800, -3, 'thunder', (c) => buildThunder(c, 'b'), {...ogg, attackMs: 5, releaseMs: 400, highpassHz: 28});
  const [hurtMinMs, hurtMaxMs] = WINDOWS_MS.mobHurt;
  for (const [archetype, recipe] of Object.entries(MOB_RECIPES)) {
    const mobOptions = {highpassHz: MOB_HIGH_PASS_HZ, highpassStages: 2, rmsCeilingDb: MOB_RMS_CEILING_DB};
    addSynth(`synth/mobs/${archetype}_ambient.wav`, recipe.ms, MOB_AMBIENT_PEAK_DB, 'mobAmbient', (c) => buildMobSound(c, recipe), {...mobOptions, windowMs: recipe.windowMs});
    addSynth(`synth/mobs/${archetype}_hurt.wav`, clamp(Math.round(recipe.ms * 0.5), hurtMinMs, hurtMaxMs), MOB_AMBIENT_PEAK_DB, 'mobHurt',
      (c) => buildMobSound({...c, pitch: MOB_HURT_PITCH, punch: 1}, recipe), mobOptions);
  }
}

registerSynthSpecs();

const SYNTH_WAV_FILES = new Set(SYNTH_SPECS.filter((spec) => spec.encode === 'wav').map((spec) => spec.file));
const SYNTH_OGG_FILES = new Set(SYNTH_SPECS.filter((spec) => spec.encode === 'ogg').map((spec) => spec.file));

function createEventDefinitions() {
  const events = [];
  const add = (name, ...rels) => events.push([name, rels]);
  for (const g of BLOCK_MATERIALS) {
    const base = `synth/blocks/${g}`;
    add(`step.${g}`, `${base}_step_a.wav`, `${base}_step_b.wav`, `${base}_step_c.wav`);
    add(`dig.${g}`, `${base}_dig_a.wav`, `${base}_dig_b.wav`);
    add(`place.${g}`, `${base}_dig_a.wav`, `${base}_dig_b.wav`);
    add(`hit.${g}`, `${base}_hit.wav`);
  }
  for (const t of Object.keys(DOOR_DURATION_MS)) {
    add(`open.${t}`, `synth/doors/${t}_open.wav`);
    add(`close.${t}`, `synth/doors/${t}_close.wav`);
  }
  add('ui.chest.open', 'synth/ui/chest_open.wav');
  add('ui.chest.close', 'synth/ui/chest_close.wav');
  add('ui.generic.open', 'synth/ui/screen_open.wav');
  add('ui.generic.close', 'synth/ui/screen_close.wav');
  add('ui.click', 'cc0/metalclick.wav');
  add('ui.advancement', 'cc0/jingles_hit00.wav');
  add('entity.player.levelup', 'synth/ui/levelup.wav');
  add('entity.experience_orb.pickup', 'synth/ui/orb_a.wav', 'synth/ui/orb_b.wav');
  add('entity.player.splash', 'synth/water/splash_a.wav', 'synth/water/splash_b.wav');
  add('entity.generic.splash', 'synth/water/splash_a.wav');
  add('entity.player.swim', 'synth/water/swim_a.wav', 'synth/water/swim_b.wav');
  add('weather.rain', 'ambience/rain.ogg');
  add('weather.thunder', 'ambience/thunder_a.ogg', 'ambience/thunder_b.ogg');
  add('entity.player.hurt', 'cc0/impactsoft_heavy.wav');
  add('entity.player.death', 'cc0/impactbell_heavy.wav');
  add('entity.player.attack', 'cc0/impactpunch_medium.wav');
  add('entity.player.attack_crit', 'synth/combat/crit_hit.wav');
  add('entity.player.burp', 'synth/eat/burp.wav');
  add('entity.generic.hurt', 'cc0/impactsoft_heavy.wav');
  add('entity.generic.death', 'cc0/impactbell_heavy.wav');
  add('entity.generic.explode', 'cc0/impactplate_heavy.wav');
  add('entity.item.pickup', 'cc0/handlecoins.wav');
  add('entity.item.break', 'synth/combat/item_break.wav');
  add('item.bow.draw', 'synth/combat/bow_draw.wav');
  add('entity.arrow.shoot', 'cc0/knifeslice.wav');
  add('item.shield.block', 'synth/combat/shield_block.wav');
  for (const instrument of Object.keys(NOTE_INSTRUMENTS)) add(`note.${instrument}`, `synth/notes/${instrument}.wav`);
  add('entity.generic.eat', 'cc0/impactsoft_medium.wav', 'synth/eat/bite_a.wav');
  add('entity.generic.drink', 'synth/eat/drink_a.wav', 'synth/eat/drink_b.wav');
  for (const [mood, tracks] of Object.entries(MUSIC_PLAYLISTS)) add(`music.${mood}`, ...tracks.map((track) => `bgm/${track}.ogg`));
  add('ambience.birds', 'cc0/birds_chirp.wav');
  add('ambience.village', 'cc0/market_ambience.ogg');
  for (const [archetype, mobs] of Object.entries(MOB_ARCHETYPES)) {
    for (const mob of mobs) {
      add(`entity.${mob}.ambient`, `synth/mobs/${archetype}_ambient.wav`);
      add(`entity.${mob}.hurt`, `synth/mobs/${archetype}_hurt.wav`);
      add(`entity.${mob}.death`, `synth/mobs/${archetype}_hurt.wav`);
    }
  }
  for (const mob of PARROT_MOBS) {
    add(`entity.${mob}.ambient`, 'cc0/birds_chirp.wav');
    add(`entity.${mob}.hurt`, 'cc0/birds_chirp.wav');
    add(`entity.${mob}.death`, 'cc0/birds_chirp.wav');
  }
  return events;
}

const EVENT_DEFINITIONS = createEventDefinitions();

function createRecipe({synthOnly, withEncoder}) {
  const available = (rel) => {
    if (SYNTH_WAV_FILES.has(rel)) return true;
    if (!withEncoder) return false;
    return !synthOnly || SYNTH_OGG_FILES.has(rel);
  };
  const events = EVENT_DEFINITIONS
    .map(([name, rels]) => [name, rels.filter(available)])
    .filter(([, rels]) => rels.length > 0);
  const referenced = new Set(events.flatMap(([, rels]) => rels));
  const files = new Map();
  for (const spec of SYNTH_SPECS) files.set(spec.file, {rel: spec.file, kind: spec.encode === 'ogg' ? 'synth-ogg' : 'synth-wav', synth: spec});
  for (const entry of CC0_SFX) files.set(`cc0/${entry.out}`, {rel: `cc0/${entry.out}`, kind: 'cc0', cc0: entry});
  for (const entry of BGM_TRACKS) files.set(`bgm/${entry.out}`, {rel: `bgm/${entry.out}`, kind: 'bgm', bgm: entry});
  return {events, referenced, files, synthOnly, withEncoder};
}

function renderSoundsJson(events) {
  const sorted = [...events].sort((a, b) => codeUnitOrder(a[0], b[0]));
  const out = {};
  for (const [name, rels] of sorted) out[name] = rels.length === 1 ? `sounds/${rels[0]}` : rels.map((rel) => `sounds/${rel}`);
  return `${JSON.stringify(out, null, 2)}\n`;
}

function creditRow(recipe, rel) {
  const file = recipe.files.get(rel);
  const cell = `| \`sounds/${rel}\` | `;
  if (file.kind === 'cc0') {
    const entry = file.cc0;
    const pack = CC0_PACKS[entry.pack];
    const gain = entry.gainDb ? `，转码增益 ${entry.gainDb} dB` : '';
    return `${cell}CC0 | \`assets/audio/${entry.src}\`（原名 ${entry.original}） | ${pack.author} | <${pack.url}> | ${pack.license}${gain} |`;
  }
  if (file.kind === 'bgm') {
    const entry = file.bgm;
    return `${cell}CC0 | \`assets/audio/${entry.src}\`（${entry.title}） | ${entry.author} | <${entry.url}> | ${entry.license} |`;
  }
  const seed = `0x${seedOf(rel).toString(16).padStart(8, '0')}`;
  const chain = file.kind === 'synth-ogg' ? `纯 Node 合成 → ffmpeg libvorbis -q:a 3 编码为 ${SYNTH_RATE} Hz 单声道 ogg` : `纯 Node 合成，PCM s16le 单声道 ${SYNTH_RATE} Hz`;
  return `${cell}procedural | \`${TOOL_ID}\`（${chain}） | — | — | 确定性种子 \`${seed}\` |`;
}

function renderCredits(recipe) {
  const lines = [
    '# sounds/ 素材溯源（CREDITS）',
    '',
    `> 由 \`${TOOL_ID}\` 生成，请勿手改（\`--verify\` 逐字节比对；重跑 \`node godot/${TOOL_ID}\` 再生）。`,
    '> 全部素材为 CC0 公有领域或程序合成，不含 Minecraft / C418 原声任何内容。',
    '> CC0 条目的作者 / 源地址 / 许可逐条抄自仓库根 `assets/audio/CREDITS.md`；文件路径相对包根 `godot/packs/vanilla/`。',
    '',
  ];
  const rows = [...recipe.referenced].sort(codeUnitOrder).map((rel) => creditRow(recipe, rel));
  lines.push(`## 1. 文件清单（${rows.length} 个）`);
  lines.push('');
  lines.push('| 文件 | 类型 | 源文件 / 生成器 | 作者 | 源地址 | 许可 / 种子 |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  lines.push(...rows);
  lines.push('');
  lines.push(`## 2. 事件表（${recipe.events.length} 个事件；完整机器可读版见 \`sounds.json\`）`);
  lines.push('');
  lines.push('| 事件 | 文件 |');
  lines.push('| --- | --- |');
  for (const [name, rels] of [...recipe.events].sort((a, b) => codeUnitOrder(a[0], b[0]))) {
    lines.push(`| \`${name}\` | ${rels.map((rel) => `\`sounds/${rel}\``).join(' · ')} |`);
  }
  lines.push('');
  lines.push('## 3. 转码 / 合成口径');
  lines.push('');
  lines.push(`- BGM：\`ffmpeg -y -i <源> -vn -c:a libvorbis -q:a 3 -ar ${PCM_RATE} -ac 1 <出>\``);
  lines.push(`- CC0 短音效：\`-c:a pcm_s16le -ar ${PCM_RATE} -ac 1\`；超过 ${LONG_CC0_SECONDS} s 的长音效（\`market_ambience.ogg\`）：\`-c:a libvorbis -q:a 3 -ar ${PCM_RATE} -ac 1\``);
  lines.push(`- 程序合成：PCM s16le 单声道 ${SYNTH_RATE} Hz；雨 / 雷先合成 WAV 再 \`-c:a libvorbis -q:a 3 -ar ${SYNTH_RATE} -ac 1\``);
  lines.push('- ogg 可复现：ffmpeg 的 ogg 复用器默认写随机流序列号，编码后由本工具改写为由文件名派生的固定序列号并重算每页 CRC（音频负载不变，重复烘焙逐字节一致）');
  lines.push(`- 雨声循环：${WINDOWS_MS.rain[0] / 1000} s，尾部 ${RAIN_CROSSFADE_MS} ms 等功率交叉淡化进头部；循环切点在 ${RAIN_CUT_SEARCH_MS} ms 搜索窗内取相邻采样跳变最小处，循环点无缝`);
  lines.push('');
  return lines.join('\n');
}

function createSynthContext(spec) {
  const seed = seedOf(spec.file);
  return {seed, file: spec.file, ms: spec.ms, n: msToSamples(spec.ms), rand: mulberry32(seed), pitch: 1, punch: 0};
}

function seamMetrics(samples) {
  const n = samples.length;
  const rms = rmsOf(samples);
  const seam = Math.abs(samples[0] - samples[n - 1]);
  let adjacentTotal = 0;
  let exceeding = 0;
  for (let i = 1; i < n; i++) {
    const d = Math.abs(samples[i] - samples[i - 1]);
    adjacentTotal += d;
    if (d >= seam) exceeding++;
  }
  return {
    seamDb: gainToDb(seam),
    seamOverRms: seam / rms,
    adjacentOverRms: adjacentTotal / (n - 1) / rms,
    ordinaryJumpShare: exceeding / (n - 1),
  };
}

function renderSynthWav(spec) {
  const c = createSynthContext(spec);
  const raw = spec.build(c);
  if (raw.length !== c.n) throw new Error(`${spec.file}: 合成长度 ${raw.length} 与期望 ${c.n} 不符`);
  const samples = finalizeSynth(raw, spec);
  const stats = {
    ms: spec.ms,
    peakDb: gainToDb(peakOf(samples)),
    rmsDb: gainToDb(rmsOf(samples)),
    notFinite: hasNotFinite(samples),
    clipping: peakOf(samples) >= 0.99,
  };
  if (spec.seam) stats.seam = seamMetrics(samples);
  return {buffer: encodeWavPcm16(samples, SYNTH_RATE), samples, stats};
}

function synthProblems(spec, stats) {
  const problems = [];
  const tag = `${spec.file} (${spec.family}, ${stats.ms} ms)`;
  if (stats.notFinite) problems.push(`${tag}: 含 NaN/Infinity`);
  if (stats.clipping) problems.push(`${tag}: 峰值 ≥ 0.99 削波`);
  if (stats.peakDb < -20 || stats.peakDb > -0.5) problems.push(`${tag}: 峰值 ${fixed(stats.peakDb, 2)} dBFS 越界 [-20, -0.5]`);
  const peakTolerance = spec.rmsCeilingDb === undefined ? 1 : 20;
  if (stats.peakDb - spec.peakDb > 1 || spec.peakDb - stats.peakDb > peakTolerance) problems.push(`${tag}: 峰值 ${fixed(stats.peakDb, 2)} dBFS 偏离目标 ${spec.peakDb} dBFS`);
  if (stats.rmsDb >= stats.peakDb) problems.push(`${tag}: RMS ${fixed(stats.rmsDb, 2)} ≥ 峰值`);
  if (stats.ms < spec.minMs || stats.ms > spec.maxMs) problems.push(`${tag}: 时长越界 [${spec.minMs}, ${spec.maxMs}] ms`);
  if (stats.seam && stats.seam.ordinaryJumpShare < 0.001) problems.push(`${tag}: 循环点跳变 ${fixed(stats.seam.seamDb, 1)} dBFS 大于 99.9% 的常规相邻采样差`);
  return problems;
}

function listFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(abs));
    else out.push(abs);
  }
  return out;
}

function probeFfmpegVersion(candidate) {
  const result = spawnSync(candidate, ['-hide_banner', '-version'], {encoding: 'utf8', windowsHide: true});
  if (result.error || result.status !== 0) return null;
  const match = (result.stdout || '').match(/ffmpeg version (\S+)/);
  return match ? match[1] : 'unknown';
}

function discoverFfmpeg() {
  const notes = [];
  const envPath = process.env.FFMPEG;
  if (envPath) {
    const version = probeFfmpegVersion(envPath);
    if (version) return {path: path.resolve(envPath), via: 'FFMPEG 环境变量', version, notes};
    notes.push(`FFMPEG 环境变量指向的 ${envPath} 无法运行，继续向下探测`);
  }
  try {
    const staticPath = createRequire(import.meta.url)('ffmpeg-static');
    if (typeof staticPath === 'string') {
      const version = probeFfmpegVersion(staticPath);
      if (version) return {path: staticPath, via: 'node_modules/ffmpeg-static', version, notes};
      notes.push(`ffmpeg-static 解析到 ${staticPath} 但无法运行，继续向下探测`);
    }
  } catch {}
  for (const name of process.platform === 'win32' ? ['ffmpeg.exe', 'ffmpeg'] : ['ffmpeg']) {
    const version = probeFfmpegVersion(name);
    if (version) return {path: name, via: 'PATH', version, notes};
  }
  return {path: null, via: null, version: null, notes};
}

function hasVorbisEncoder(ffmpegPath) {
  const result = spawnSync(ffmpegPath, ['-hide_banner', '-encoders'], {encoding: 'utf8', windowsHide: true});
  return !result.error && result.status === 0 && /^\s*A\S*\s+libvorbis\s/m.test(result.stdout || '');
}

function runFfmpeg(ffmpegPath, args, label) {
  const result = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-nostdin', ...args], {encoding: 'utf8', windowsHide: true});
  if (result.error || result.status !== 0) {
    const detail = result.error ? result.error.message : (result.stderr || `退出码 ${result.status}`).trim();
    throw new Error(`ffmpeg 失败（${label}）：${detail}`);
  }
}

function probeDurationSeconds(ffmpegPath, file) {
  const result = spawnSync(ffmpegPath, ['-hide_banner', '-nostdin', '-i', file], {encoding: 'utf8', windowsHide: true});
  const match = (result.stderr || '').match(/Duration: (\d+):(\d+):(\d+\.?\d*)/);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function transcodeArgs(flavor, input, output, gainDb = 0) {
  const vorbis = ['-c:a', 'libvorbis', '-q:a', '3', '-ar', String(PCM_RATE), '-ac', '1'];
  const pcm = ['-c:a', 'pcm_s16le', '-ar', String(PCM_RATE), '-ac', '1'];
  const synthOgg = ['-c:a', 'libvorbis', '-q:a', '3', '-ar', String(SYNTH_RATE), '-ac', '1'];
  const codec = flavor === 'bgm' || flavor === 'cc0' && output.endsWith('.ogg') ? vorbis : flavor === 'cc0' ? pcm : synthOgg;
  const filters = gainDb ? ['-af', `volume=${gainDb}dB`] : [];
  return ['-y', '-i', input, '-vn', ...filters, ...codec, output];
}

function countFullScaleSamples(wavBuffer) {
  let pos = 12;
  while (pos + 8 <= wavBuffer.length) {
    const id = wavBuffer.toString('latin1', pos, pos + 4);
    const size = wavBuffer.readUInt32LE(pos + 4);
    if (id === 'data') {
      let count = 0;
      const end = Math.min(wavBuffer.length, pos + 8 + size);
      for (let i = pos + 8; i + 1 < end; i += 2) {
        const value = wavBuffer.readInt16LE(i);
        if (value === 32767 || value === -32768) count++;
      }
      return count;
    }
    pos += 8 + size + (size % 2);
  }
  return 0;
}

function sourcePathOf(file) {
  return path.join(CC0_SOURCE_DIR, file.kind === 'bgm' ? file.bgm.src : file.cc0.src);
}

function writeTextFile(absPath, text) {
  fs.mkdirSync(path.dirname(absPath), {recursive: true});
  fs.writeFileSync(absPath, text, 'utf8');
}

function removeStaleAudio(knownRelPaths) {
  const keep = new Set([...knownRelPaths].map((rel) => path.join(SOUNDS_DIR, rel)));
  const removed = [];
  for (const abs of listFiles(SOUNDS_DIR)) {
    const name = path.basename(abs);
    const audioName = name.endsWith('.import') ? name.slice(0, -'.import'.length) : name;
    if (!AUDIO_EXTENSIONS.has(path.extname(audioName))) continue;
    if (keep.has(path.join(path.dirname(abs), audioName))) continue;
    fs.rmSync(abs);
    removed.push(toPosix(path.relative(SOUNDS_DIR, abs)));
  }
  return removed;
}

function directorySummary() {
  const rows = new Map();
  let totalFiles = 0;
  let totalBytes = 0;
  for (const abs of listFiles(SOUNDS_DIR)) {
    if (!AUDIO_EXTENSIONS.has(path.extname(abs))) continue;
    const dir = toPosix(path.relative(SOUNDS_DIR, path.dirname(abs)));
    const bytes = fs.statSync(abs).size;
    const row = rows.get(dir) ?? {files: 0, bytes: 0};
    row.files++;
    row.bytes += bytes;
    rows.set(dir, row);
    totalFiles++;
    totalBytes += bytes;
  }
  return {rows: [...rows].sort((a, b) => codeUnitOrder(a[0], b[0])), totalFiles, totalBytes};
}

function printSummary(ffmpeg, recipe, rendered) {
  const summary = directorySummary();
  console.log(`[bake] ffmpeg: ${ffmpeg.path ? `${ffmpeg.path}（${ffmpeg.via}，version ${ffmpeg.version}）` : '未使用（--synth-only 且未找到 ffmpeg）'}`);
  const familyCounts = {};
  for (const [rel, result] of rendered) familyCounts[result.spec.family] = (familyCounts[result.spec.family] ?? 0) + 1;
  console.log(`[bake] 合成: ${rendered.size} 个（${Object.entries(familyCounts).map(([k, v]) => `${k} ${v}`).join(' · ')}）`);
  const rain = rendered.get('ambience/rain.ogg');
  if (rain && rain.stats.seam) {
    const seam = rain.stats.seam;
    console.log(`[bake] rain 循环点: ${seamText(seam)}`);
  }
  console.log(`[bake] 事件 ${recipe.events.length} 个 · 引用文件 ${recipe.referenced.size} 个${recipe.synthOnly ? '（--synth-only：已省略 CC0/BGM 事件）' : ''}`);
  const nameWidth = Math.max(...summary.rows.map(([dir]) => dir.length), 4);
  for (const [dir, row] of summary.rows) console.log(`  ${dir.padEnd(nameWidth)}  ${String(row.files).padStart(4)} 个  ${formatBytes(row.bytes).padStart(12)} B`);
  console.log(`  ${'合计'.padEnd(nameWidth)}  ${String(summary.totalFiles).padStart(4)} 个  ${formatBytes(summary.totalBytes).padStart(12)} B`);
}

function bake(recipe, ffmpeg) {
  if (recipe.withEncoder && !hasVorbisEncoder(ffmpeg.path)) {
    throw new Error(`ffmpeg（${ffmpeg.path}）缺少 libvorbis 编码器，无法产出 ogg`);
  }
  const referenced = [...recipe.files.values()].filter((file) => recipe.referenced.has(file.rel));
  const missingSources = referenced
    .filter((file) => file.kind === 'cc0' || file.kind === 'bgm')
    .filter((file) => !fs.existsSync(sourcePathOf(file)))
    .map((file) => sourcePathOf(file));
  if (missingSources.length > 0) throw new Error(`CC0 源文件缺失:\n  ${missingSources.join('\n  ')}`);
  const rendered = new Map();
  const problems = [];
  for (const spec of SYNTH_SPECS) {
    if (!recipe.referenced.has(spec.file)) continue;
    const result = {...renderSynthWav(spec), spec};
    problems.push(...synthProblems(spec, result.stats));
    rendered.set(spec.file, result);
  }
  if (problems.length > 0) throw new Error(`合成校验失败:\n  ${problems.join('\n  ')}`);
  for (const [rel, result] of rendered) {
    if (result.spec.encode !== 'wav') continue;
    writeBytes(path.join(SOUNDS_DIR, rel), result.buffer);
  }
  const warnings = [];
  if (recipe.withEncoder) {
    const scratchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-vanilla-sounds-'));
    try {
      for (const [rel, result] of rendered) {
        if (result.spec.encode !== 'ogg') continue;
        const scratchWav = path.join(scratchDir, path.basename(rel, '.ogg') + '.wav');
        const target = path.join(SOUNDS_DIR, rel);
        fs.writeFileSync(scratchWav, result.buffer);
        fs.mkdirSync(path.dirname(target), {recursive: true});
        runFfmpeg(ffmpeg.path, transcodeArgs('synth', scratchWav, target), rel);
        normalizeOggSerial(target, oggSerialOf(rel));
      }
    } finally {
      fs.rmSync(scratchDir, {recursive: true, force: true});
    }
    for (const file of referenced) {
      if (file.kind !== 'cc0' && file.kind !== 'bgm') continue;
      const target = path.join(SOUNDS_DIR, file.rel);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      runFfmpeg(ffmpeg.path, transcodeArgs(file.kind, sourcePathOf(file), target, file.kind === 'cc0' ? file.cc0.gainDb ?? 0 : 0), file.rel);
      if (file.rel.endsWith('.ogg')) normalizeOggSerial(target, oggSerialOf(file.rel));
      const fullScale = file.rel.endsWith('.wav') ? countFullScaleSamples(fs.readFileSync(target)) : 0;
      if (fullScale > 0) {
        warnings.push(`${file.rel}: ${fullScale} 个采样触顶（源 AAC 解码峰值超过 0 dBFS，PCM s16le 硬削）；可给该 CC0_SFX 条目加 gainDb 负值留出余量`);
      }
      const seconds = probeDurationSeconds(ffmpeg.path, sourcePathOf(file));
      const isOgg = file.rel.endsWith('.ogg');
      if (seconds !== null && file.kind === 'cc0' && isOgg !== seconds > LONG_CC0_SECONDS) {
        warnings.push(`${file.rel}: 源时长 ${fixed(seconds, 2)} s 与容器（${isOgg ? 'ogg' : 'wav'}）口径不符（> ${LONG_CC0_SECONDS} s 应为 ogg）`);
      }
    }
  } else {
    warnings.push('未找到 ffmpeg：已跳过 CC0/BGM 与雨/雷 ogg，sounds.json 省略了这些事件');
  }
  const removed = removeStaleAudio(recipe.files.keys());
  writeTextFile(path.join(SOUNDS_DIR, 'sounds.json'), renderSoundsJson(recipe.events));
  writeTextFile(path.join(SOUNDS_DIR, 'CREDITS.md'), renderCredits(recipe));
  fingerprintOutputs();
  for (const warning of warnings) console.warn(`[bake] 警告: ${warning}`);
  if (removed.length > 0) console.log(`[bake] 删除游离旧文件 ${removed.length} 个: ${removed.join(', ')}`);
  printSummary(ffmpeg, recipe, rendered);
  console.log(`[bake] 已写入 sounds.json（${recipe.events.length} 个事件）与 CREDITS.md，并把两者的 sha1 登记进 bake-manifest.json`);
  return 0;
}

function sha1(absPath) {
  return createHash('sha1').update(fs.readFileSync(absPath)).digest('hex');
}

function fingerprintOutputs() {
  const mf = fs.existsSync(BAKE_MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(BAKE_MANIFEST_PATH, 'utf8'))
    : {generated_at: '', note: '', files: {}};
  mf.generated_at = new Date().toISOString();
  for (const rel of FINGERPRINTS) mf.files[rel] = sha1(path.join(PACK_DIR, rel));
  fs.writeFileSync(BAKE_MANIFEST_PATH, JSON.stringify(mf, null, 2) + '\n');
}

function fingerprintProblems() {
  if (!fs.existsSync(BAKE_MANIFEST_PATH)) return ['bake-manifest.json 不存在（先跑 bake-vanilla-blocks.mjs）'];
  const mf = JSON.parse(fs.readFileSync(BAKE_MANIFEST_PATH, 'utf8'));
  const problems = [];
  for (const rel of FINGERPRINTS) {
    const abs = path.join(PACK_DIR, rel);
    if (fs.existsSync(abs) && mf.files[rel] !== sha1(abs)) {
      problems.push(`${rel}: bake-manifest.json 无记录或 sha1 与磁盘不一致（重跑烘焙）`);
    }
  }
  return problems;
}

function writeBytes(absPath, buffer) {
  fs.mkdirSync(path.dirname(absPath), {recursive: true});
  fs.writeFileSync(absPath, buffer);
}

function collectSoundGroups() {
  if (!fs.existsSync(BLOCKS_TABLE_PATH)) return null;
  const groups = new Set();
  const visit = (node) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        if (key === 'sound_group' && typeof value === 'string') groups.add(value);
        else visit(value);
      }
    }
  };
  visit(JSON.parse(fs.readFileSync(BLOCKS_TABLE_PATH, 'utf8')));
  return [...groups].sort(codeUnitOrder);
}

function entityIdsWithoutSounds(eventNames) {
  if (!fs.existsSync(ENTITIES_DIR)) return [];
  const names = new Set(eventNames);
  return fs.readdirSync(ENTITIES_DIR)
    .filter((name) => name.endsWith('.tres'))
    .map((name) => name.slice(0, -'.tres'.length))
    .filter((id) => !NON_MOB_ENTITY_IDS.includes(id))
    .filter((id) => !['ambient', 'hurt', 'death'].every((kind) => names.has(`entity.${id}.${kind}`)))
    .sort(codeUnitOrder);
}

function verify(recipe) {
  const problems = [];
  const jsonPath = path.join(SOUNDS_DIR, 'sounds.json');
  const creditsPath = path.join(SOUNDS_DIR, 'CREDITS.md');
  const expectedJson = renderSoundsJson(recipe.events);
  const expectedCredits = renderCredits(recipe);
  if (!fs.existsSync(jsonPath)) problems.push('sounds.json 缺失');
  else if (fs.readFileSync(jsonPath, 'utf8') !== expectedJson) problems.push('sounds.json 与当前配方生成的结果不一致（重跑 bake）');
  if (!fs.existsSync(creditsPath)) problems.push('CREDITS.md 缺失');
  else if (fs.readFileSync(creditsPath, 'utf8') !== expectedCredits) problems.push('CREDITS.md 与当前配方生成的结果不一致（重跑 bake）');
  const referencedAbs = new Set();
  const counts = {};
  for (const rel of [...recipe.referenced].sort(codeUnitOrder)) {
    const file = recipe.files.get(rel);
    const abs = path.join(SOUNDS_DIR, rel);
    referencedAbs.add(abs);
    counts[file.kind] = (counts[file.kind] ?? 0) + 1;
    if (!fs.existsSync(abs)) {
      problems.push(`${rel} 缺失`);
      continue;
    }
    const info = inspectAudioFile(abs, oggSerialOf(rel));
    if (!info.ok) problems.push(`${rel} 音频头无效：${info.reason}`);
    if (file.kind !== 'synth-wav') continue;
    if (!fs.readFileSync(abs).equals(renderSynthWav(file.synth).buffer)) problems.push(`${rel} 与当前合成结果不一致（重跑 bake）`);
  }
  for (const abs of listFiles(SOUNDS_DIR)) {
    const name = path.basename(abs);
    const audioName = name.endsWith('.import') ? name.slice(0, -'.import'.length) : name;
    if (!AUDIO_EXTENSIONS.has(path.extname(audioName))) continue;
    if (!referencedAbs.has(path.join(path.dirname(abs), audioName))) problems.push(`游离文件未被任何事件引用：${toPosix(path.relative(SOUNDS_DIR, abs))}`);
  }
  const groups = collectSoundGroups();
  let groupText = 'vanilla_blocks.json 不存在，跳过 sound_group 校验';
  if (groups) {
    const unknown = groups.filter((group) => !BLOCK_MATERIALS.includes(group));
    groupText = `sound_group ${groups.length} 组 [${groups.join(', ')}]${unknown.length === 0 ? ' 均在 15 种材质内' : ` 含未知材质 ${unknown.join(', ')}`}`;
    if (unknown.length > 0) problems.push(`sound_group 不在 15 种材质内：${unknown.join(', ')}`);
  }
  problems.push(...fingerprintProblems());
  const rainSpec = SYNTH_SPECS.find((spec) => spec.seam);
  const rainStats = recipe.referenced.has(rainSpec.file) && fs.existsSync(path.join(SOUNDS_DIR, rainSpec.file)) ? renderSynthWav(rainSpec).stats.seam : null;
  const countText = Object.entries(counts).map(([kind, count]) => `${kind} ${count}`).join(' · ');
  if (problems.length > 0) {
    console.error(`verify FAIL（${problems.length} 项）:\n  ${problems.join('\n  ')}`);
    return false;
  }
  console.log(`verify OK: ${recipe.referenced.size} 个音频文件（${countText}），${recipe.events.length} 个事件，sounds.json / CREDITS.md 与配方逐字节一致，无游离文件；${groupText}`);
  const silent = entityIdsWithoutSounds(recipe.events.map(([name]) => name));
  if (silent.length > 0) console.log(`verify 提示: entities/ 下尚无音效键的生物 id：${silent.join(', ')}（squid 等静音 / 非生物 id 不计）`);
  if (rainStats) {
    console.log(`verify 提示: rain 循环点 ${seamText(rainStats)}`);
  }
  return true;
}

function main() {
  const unknown = ARGUMENTS.filter((arg) => !KNOWN_ARGUMENTS.has(arg));
  if (unknown.length > 0) {
    console.error(`未知参数：${unknown.join(' ')}\n${USAGE}`);
    return 1;
  }
  if (ARGUMENTS.includes('--help') || ARGUMENTS.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  const ffmpeg = discoverFfmpeg();
  for (const note of ffmpeg.notes) console.warn(`[bake] 警告: ${note}`);
  if (VERIFY_MODE) {
    const recipe = createRecipe({synthOnly: SYNTH_ONLY_MODE, withEncoder: !SYNTH_ONLY_MODE || ffmpeg.path !== null});
    return verify(recipe) ? 0 : 1;
  }
  if (ffmpeg.path === null && !SYNTH_ONLY_MODE) {
    console.error('[bake] 未找到 ffmpeg（探测顺序：FFMPEG 环境变量 → node_modules/ffmpeg-static → PATH 上的 ffmpeg）。CC0/BGM 转码需要带 libvorbis 的 ffmpeg；无 ffmpeg 时可加 --synth-only 只生成合成音。');
    return 1;
  }
  const withEncoder = ffmpeg.path !== null && (hasVorbisEncoder(ffmpeg.path) || !SYNTH_ONLY_MODE);
  if (ffmpeg.path !== null && !withEncoder) console.warn('[bake] 警告: ffmpeg 缺少 libvorbis，--synth-only 下降级为仅 WAV');
  try {
    return bake(createRecipe({synthOnly: SYNTH_ONLY_MODE, withEncoder}), ffmpeg);
  } catch (error) {
    console.error(`[bake] 失败: ${error.message}`);
    return 1;
  }
}

process.exitCode = main();
