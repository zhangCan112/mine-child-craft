'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const PACK = path.join(ROOT, 'godot', 'packs', 'vanilla');
const SOUNDS = path.join(PACK, 'sounds');
const SOUNDS_JSON = path.join(SOUNDS, 'sounds.json');
const SOUNDS_PREFIX = 'sounds/';
const RES_PREFIX = 'res://packs/vanilla/';
const MIN_EVENTS = 200;
const AUDIO_EXTENSIONS = new Set(['.wav', '.ogg']);
const IMPORT_TYPES = {'.wav': 'AudioStreamWAV', '.ogg': 'AudioStreamOggVorbis'};
const MATERIALS = ['stone', 'deepslate', 'nether', 'wood', 'bamboo', 'grass', 'gravel', 'sand', 'snow',
  'glass', 'metal', 'anvil', 'slime', 'honey', 'wool'];
const BLOCK_KINDS = ['step', 'dig', 'place', 'hit'];
const MOODS = ['day', 'night', 'calm', 'battle', 'nether'];
const VALID_WAV_RATES = new Set([32000, 44100]);
const FULL_SCALE = 32767;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function absOf(rel) {
  return path.join(PACK, ...rel.split('/'));
}

function pathsOf(spec, event) {
  const list = Array.isArray(spec) ? spec : [spec];
  assert.ok(list.length > 0, `${event} 的音轨列表为空`);
  for (const item of list) {
    assert.strictEqual(typeof item, 'string', `${event} 的音轨路径须为字符串`);
    assert.ok(item.startsWith(SOUNDS_PREFIX), `${event} 的音轨 ${item} 须位于 ${SOUNDS_PREFIX} 下`);
    assert.ok(!item.includes('..') && !path.isAbsolute(item), `${event} 的音轨 ${item} 含越界路径`);
    assert.ok(AUDIO_EXTENSIONS.has(path.extname(item)), `${event} 的音轨 ${item} 不是 wav / ogg`);
  }
  return list;
}

function loadSounds() {
  const sounds = readJson(SOUNDS_JSON);
  assert.strictEqual(typeof sounds, 'object', 'sounds.json 须为对象');
  const events = Object.keys(sounds);
  assert.ok(events.length >= MIN_EVENTS, `sounds.json 事件数 ${events.length} < ${MIN_EVENTS}`);
  return sounds;
}

function referencedFiles() {
  const files = new Map();
  for (const [event, spec] of Object.entries(loadSounds())) {
    for (const rel of pathsOf(spec, event)) files.set(rel, (files.get(rel) ?? []).concat(event));
  }
  return files;
}

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

function wavProblems(buf) {
  if (buf.length < 12 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') {
    return ['不是 RIFF/WAVE'];
  }
  let format = null;
  let data = null;
  for (let offset = 12; offset + 8 <= buf.length;) {
    const id = buf.toString('latin1', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ') {
      format = {codec: buf.readUInt16LE(body), channels: buf.readUInt16LE(body + 2),
        rate: buf.readUInt32LE(body + 4), bits: buf.readUInt16LE(body + 14)};
    } else if (id === 'data') {
      data = {start: body, size};
    }
    offset = body + size + (size % 2);
  }
  if (!format || !data) return ['缺 fmt / data 块'];
  const problems = [];
  if (format.codec !== 1) problems.push(`须为 PCM（实为格式 ${format.codec}）`);
  if (format.channels !== 1) problems.push(`须为单声道（实为 ${format.channels} 声道）`);
  if (!VALID_WAV_RATES.has(format.rate)) problems.push(`采样率 ${format.rate} 不在 32000 / 44100 之内`);
  if (format.bits !== 16) problems.push(`须为 16 位（实为 ${format.bits} 位）`);
  let fullScale = 0;
  const end = Math.min(data.start + data.size, buf.length);
  for (let i = data.start; i + 1 < end; i += 2) {
    if (Math.abs(buf.readInt16LE(i)) >= FULL_SCALE) fullScale++;
  }
  if (fullScale > 0) problems.push(`有 ${fullScale} 个满刻度采样（源削波；给烘焙条目加 gainDb 留余量）`);
  return problems;
}

function buildWav(samples, overrides = {}) {
  const format = {codec: 1, channels: 1, rate: 32000, bits: 16, ...overrides};
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((sample, i) => data.writeInt16LE(sample, i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8, 'latin1');
  head.write('fmt ', 12, 'latin1');
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(format.codec, 20);
  head.writeUInt16LE(format.channels, 22);
  head.writeUInt32LE(format.rate, 24);
  head.writeUInt32LE((format.rate * format.channels * format.bits) / 8, 28);
  head.writeUInt16LE((format.channels * format.bits) / 8, 32);
  head.writeUInt16LE(format.bits, 34);
  head.write('data', 36, 'latin1');
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

test('vanilla sounds 清单结构、引用文件与 .import 配对', () => {
  const files = referencedFiles();
  for (const [rel, events] of files) {
    assert.ok(fs.existsSync(absOf(rel)), `${rel} 被引用但文件缺失（${events.join(', ')}）`);
    const importFile = `${absOf(rel)}.import`;
    const importText = fs.existsSync(importFile) ? fs.readFileSync(importFile, 'utf8') : '';
    assert.ok(importText !== '', `${rel} 缺 .import（跑 Godot --headless --path godot --import）`);
    const type = IMPORT_TYPES[path.extname(rel)];
    assert.ok(importText.includes(`type="${type}"`), `${rel}.import 的类型不是 ${type}`);
    assert.ok(importText.includes(`source_file="${RES_PREFIX}${rel}"`),
      `${rel}.import 的 source_file 不是 ${RES_PREFIX}${rel}`);
  }
});

test('vanilla sounds 无游离音频与孤儿 .import', () => {
  const files = referencedFiles();
  for (const abs of walk(SOUNDS, [])) {
    const rel = path.relative(PACK, abs).split(path.sep).join('/');
    const audio = rel.endsWith('.import') ? rel.slice(0, -'.import'.length) : rel;
    if (!AUDIO_EXTENSIONS.has(path.extname(audio))) continue;
    assert.ok(files.has(audio), `游离文件未被任何事件引用：${rel}（重跑 bake-vanilla-sounds.mjs）`);
  }
});

test('vanilla 方块 sound_group 均有 step / dig / place / hit 音效族', () => {
  const sounds = loadSounds();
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
  visit(readJson(path.join(PACK, 'blocks', 'vanilla_blocks.json')));
  assert.ok(groups.size > 0, 'vanilla_blocks.json 没有 sound_group');
  for (const group of groups) {
    assert.ok(MATERIALS.includes(group), `方块 sound_group「${group}」不在 ${MATERIALS.length} 种材质内`);
  }
  for (const material of MATERIALS) {
    for (const kind of BLOCK_KINDS) {
      assert.ok(Object.hasOwn(sounds, `${kind}.${material}`), `材质 ${material} 缺 ${kind} 音效`);
    }
  }
});

test('vanilla manifest.sounds 指向 sounds.json，BGM 情绪歌单齐全', () => {
  const sounds = loadSounds();
  assert.strictEqual(readJson(path.join(PACK, 'manifest.json')).sounds, `${SOUNDS_PREFIX}sounds.json`,
    'manifest.json 的 sounds 字段未指向 sounds/sounds.json');
  for (const mood of MOODS) {
    const event = `music.${mood}`;
    assert.ok(Object.hasOwn(sounds, event), `缺 BGM 情绪 ${event}`);
    for (const rel of pathsOf(sounds[event], event)) {
      assert.strictEqual(path.extname(rel), '.ogg', `${event} 的曲目 ${rel} 须为 ogg`);
    }
  }
});

test('vanilla sounds 的 WAV 源为 PCM16 单声道且无满刻度采样', () => {
  for (const rel of referencedFiles().keys()) {
    if (!rel.endsWith('.wav')) continue;
    const problems = wavProblems(fs.readFileSync(absOf(rel))).map((problem) => `${rel} ${problem}`);
    assert.deepStrictEqual(problems, [], problems.join('\n'));
  }
});

test('WAV 检查对满刻度采样与非 PCM16 单声道报红（自检）', () => {
  assert.deepStrictEqual(wavProblems(buildWav([0, 12000, -12000, 32766])), []);
  assert.match(wavProblems(buildWav([0, 32767, -100])).join(';'), /满刻度/);
  assert.match(wavProblems(buildWav([0, 100, -32768])).join(';'), /满刻度/);
  assert.match(wavProblems(buildWav([0, 100], {channels: 2})).join(';'), /单声道/);
  assert.match(wavProblems(buildWav([0, 100], {rate: 48000})).join(';'), /采样率/);
  assert.deepStrictEqual(wavProblems(Buffer.from('OggS')), ['不是 RIFF/WAVE']);
});
