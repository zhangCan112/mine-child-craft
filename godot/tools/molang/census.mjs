/* ==== census.mjs ====
 * 名称: molang_census
 * 职责: R1-01 Molang 语法普查——扫 bedrock-samples animations/*.json（先剥块注释与行注释再 JSON.parse），
 *       按 {query|variable|context}.name / math.<fn> / 运算符计数；分「14 敌对 + 人形」与「全部」两列；
 *       并导出每条表达式（供 118 回放与采样器）
 * 用法: import { stripJsonComments, loadAnimationFile, iterExpressions, censusText } from './census.mjs';
 * 边界: 纯 Node、零依赖、只读；解析失败文件只记录不中断
 */
import fs from 'node:fs';
import path from 'node:path';

export const ANIM_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../.cache/bedrock-samples/resource_pack/animations');

// 14 敌对（W7-01 名单）→ 动画文件名（族共用：zombie_villager/husk → zombie；stray/bogged → skeleton；slime 无独立动画文件）
export const HOSTILE_FILES = [
  'zombie', 'drowned', 'skeleton', 'creeper', 'spider', 'enderman', 'witch', 'phantom', 'creaking',
];
export const HUMANOID_FILES = ['humanoid'];
export const FOCUS_FILES = ['zombie', 'creeper', 'humanoid'];

/** 剥块注释与行注释（bedrock 动画文件含行注释，直接 JSON.parse 必失败） */
export function stripJsonComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/**
 * 装载一个动画文件。
 * @returns {{ok:true, file:string, data:object}|{ok:false, file:string, error:string}}
 */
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

/**
 * 遍历动画里所有「表达式位置」字符串值（只看 rotation / position / scale；relative_to 等结构键不是轨道）。
 * yields {animation, bone, prop, key, expr}；key = 数组下标（常量数组 / 关键帧值的分量）或对象键（关键帧时间戳）
 */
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
      // 关键帧时间戳本身可为表达式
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

/** 单条表达式文本计数（增量累加到 counts） */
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

/** 扫一组文件 → 汇总计数 + 表达式清单 */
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
