import fs from 'node:fs';
import path from 'node:path';

export const ANIM_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../.cache/bedrock-samples/resource_pack/animations');

export const HOSTILE_FILES = [
  'zombie', 'drowned', 'skeleton', 'creeper', 'spider', 'enderman', 'witch', 'phantom', 'creaking',
];
export const HUMANOID_FILES = ['humanoid'];
export const FOCUS_FILES = ['zombie', 'creeper', 'humanoid'];

export function stripJsonComments(src) {
  let out = '';
  let i = 0;
  let inStr = false;
  while (i < src.length) {
    const ch = src[i];
    if (inStr) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inStr = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? src.length : end + 2;
      for (let j = i; j < stop; j += 1) {
        if (src[j] === '\n') out += '\n';
      }
      i = stop;
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      let j = i;
      while (j < src.length && src[j] !== '\n') j += 1;
      i = j;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

export function loadAnimationFile(file) {
  const full = path.isAbsolute(file) ? file : path.join(ANIM_DIR, file);
  try {
    const raw = fs.readFileSync(full, 'utf8');
    return { ok: true, file: path.basename(full), data: JSON.parse(stripJsonComments(raw)) };
  } catch (e) {
    return { ok: false, file: path.basename(full), error: `${e.message}` };
  }
}

export function listAnimationFiles() {
  return fs.readdirSync(ANIM_DIR).filter((f) => /\.json$/i.test(f)).sort();
}

export const TRANSFORM_PROPS = new Set(['rotation', 'position', 'scale']);

export function* iterExpressions(data) {
  const anims = data.animations || {};
  for (const [animName, anim] of Object.entries(anims)) {
    const bones = anim.bones || {};
    for (const [bone, bd] of Object.entries(bones)) {
      for (const [prop, raw] of Object.entries(bd)) {
        if (!TRANSFORM_PROPS.has(prop)) continue;
        yield* iterProp(animName, bone, prop, raw);
      }
    }
  }
}

function* iterProp(animName, bone, prop, raw) {
  if (typeof raw === 'string') { yield { animation: animName, bone, prop, key: 0, expr: raw }; return; }
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 1) {
      if (typeof raw[i] === 'string') yield* yieldScalar(animName, bone, prop, i, raw[i]);
    }
    return;
  }
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      if (!/^\s*-?\d*\.?\d+\s*$/.test(k)) yield { animation: animName, bone, prop, key: '@time', expr: k, isTime: true };
      yield* yieldScalar(animName, bone, prop, k, v);
    }
  }
}

function* yieldScalar(animName, bone, prop, key, v) {
  if (typeof v === 'string') { yield { animation: animName, bone, prop, key, expr: v }; return; }
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i += 1) {
      if (typeof v[i] === 'string') yield { animation: animName, bone, prop, key: `${key}[${i}]`, expr: v[i] };
    }
  }
}

const NAME_RE = /\b(query|variable|context|q|v|c)\.([A-Za-z_]\w*)/g;
const FN_RE = /\bmath\.([A-Za-z_]\w*)\s*\(/g;
const MATH_CONST_RE = /\bmath\.(pi)\b/g;
const MOLANG_RE = /\b(query|variable|context|math|q|v|c)\s*\.|\bthis\b|\breturn\b/;

export function isMolangText(s) {
  return typeof s === 'string' && MOLANG_RE.test(s);
}

export function censusText(expr, counts) {
  const c = counts;
  c.exprs += 1;
  for (const m of expr.matchAll(NAME_RE)) {
    const ns = { q: 'query', v: 'variable', c: 'context' }[m[1]] || m[1];
    const k = `${ns}.${m[2]}`;
    c.names[k] = (c.names[k] || 0) + 1;
  }
  for (const m of expr.matchAll(FN_RE)) c.fns[`math.${m[1]}`] = (c.fns[`math.${m[1]}`] || 0) + 1;
  for (const m of expr.matchAll(MATH_CONST_RE)) c.fns['math.pi'] = (c.fns['math.pi'] || 0) + 1;
  const count = (re) => (expr.match(re) || []).length;
  c.ops['^'] += count(/\^/g);
  c.ops['%'] += count(/%/g);
  c.ops['<='] += count(/<=/g);
  c.ops['>='] += count(/>=/g);
  c.ops['=='] += count(/==/g);
  c.ops['!='] += count(/!=/g);
  c.ops['<'] += count(/<(?!=)/g);
  c.ops['>'] += count(/(?<![!=])>(?!=)/g);
  c.ops['&&'] += count(/&&/g);
  c.ops['||'] += count(/\|\|/g);
  c.ops['?:'] += count(/\?/g);
  c.ops[';'] += count(/;/g);
  c.ops['='] += count(/\bvariable\.\w+\s*=(?!=)/g);
  c.ops['this'] += count(/\bthis\b/g);
  c.ops['!'] += count(/!(?!=)/g);
}

export function emptyCounts() {
  return { files: 0, parseFail: [], animations: 0, exprs: 0, molangExprs: 0, names: {}, fns: {}, ops: {}, preAnimation: 0, returnKw: 0, loops: 0 };
}

const OPS = ['^', '%', '<=', '>=', '==', '!=', '<', '>', '&&', '||', '?:', ';', '=', 'this', '!'];

function newCounts() {
  const c = emptyCounts();
  for (const k of OPS) c.ops[k] = 0;
  return c;
}

export function censusFiles(files) {
  const c = newCounts();
  const exprs = [];
  for (const f of files) {
    const r = loadAnimationFile(f);
    if (!r.ok) { c.parseFail.push(`${r.file}: ${r.error}`); continue; }
    c.files += 1;
    const src = JSON.stringify(r.data);
    c.preAnimation += (src.match(/"pre_animation"/g) || []).length;
    for (const [animName, anim] of Object.entries(r.data.animations || {})) {
      c.animations += 1;
      if (anim.loop !== undefined && anim.loop !== true && anim.loop !== false) c.loops += 1;
    }
    for (const e of iterExpressions(r.data)) {
      if (!isMolangText(e.expr)) continue;
      c.molangExprs += 1;
      censusText(e.expr, c);
      exprs.push({ file: r.file, ...e });
    }
  }
  return { counts: c, exprs };
}

export function topEntries(obj, n = 40) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}
