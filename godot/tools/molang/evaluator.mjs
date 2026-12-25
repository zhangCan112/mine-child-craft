import { parse } from './parser.mjs';
import { Unsupported } from './lexer.mjs';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export { Unsupported };

export const FN = {
  sin: (d) => Math.sin(d * DEG2RAD),
  cos: (d) => Math.cos(d * DEG2RAD),
  tan: (d) => Math.tan(d * DEG2RAD),
  asin: (x) => Math.asin(x) * RAD2DEG,
  acos: (x) => Math.acos(x) * RAD2DEG,
  atan: (x) => Math.atan(x) * RAD2DEG,
  atan2: (y, x) => Math.atan2(y, x) * RAD2DEG,
  abs: Math.abs,
  ceil: Math.ceil,
  floor: Math.floor,
  round: Math.round,
  sqrt: Math.sqrt,
  exp: Math.exp,
  pow: Math.pow,
  mod: (a, b) => a - b * Math.floor(a / b),
  lerp: (a, b, t) => a + (b - a) * t,
  clamp: (a, lo, hi) => Math.min(Math.max(a, lo), hi),
  min: (...xs) => Math.min(...xs),
  max: (...xs) => Math.max(...xs),
};
const CONSTS = { pi: Math.PI };

export function round4(x) {
  return Number.isFinite(x) ? Math.round(x * 1e4) / 1e4 : x;
}

function queryValue(name, env) {
  switch (name) {
    case 'anim_time':
    case 'life_time':
      return env.time;
    case 'modified_distance_moved':
      return env.inputs.__dist ?? env.inputs['query.modified_distance_moved'] ?? 0;
    default: {
      if (Object.prototype.hasOwnProperty.call(env.inputs, `query.${name}`)) return env.inputs[`query.${name}`];
      throw new Unsupported(`query.${name} 未支持且未在输入表登记`);
    }
  }
}

function evalNode(n, env) {
  switch (n.k) {
    case 'num': return n.v;
    case 'const': return CONSTS[n.name];
    case 'this': return env.prev ?? 0;
    case 'var':
      if (n.ns === 'variable') return env.vars[n.name] ?? env.inputs[n.name] ?? 0;
      if (n.ns === 'query') return queryValue(n.name, env);
      if (n.name === 'is_first_person') return 0;
      if (Object.prototype.hasOwnProperty.call(env.inputs, `context.${n.name}`)) return env.inputs[`context.${n.name}`];
      throw new Unsupported(`context.${n.name} 未支持`);
    case 'un': return -evalNode(n.a, env);
    case 'call': {
      const args = n.args.map((a) => evalNode(a, env));
      return FN[n.fn](...args);
    }
    case 'bin': {
      const { op } = n;
      if (op === '&&') return evalNode(n.a, env) !== 0 && evalNode(n.b, env) !== 0 ? 1 : 0;
      if (op === '||') return evalNode(n.a, env) !== 0 || evalNode(n.b, env) !== 0 ? 1 : 0;
      const a = evalNode(n.a, env);
      const b = evalNode(n.b, env);
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b === 0 ? (a === 0 ? NaN : a > 0 ? Infinity : -Infinity) : a / b;
        case '%': return a % b;
        case '^': return Math.pow(a, b);
        case '<': return a < b ? 1 : 0;
        case '>': return a > b ? 1 : 0;
        case '<=': return a <= b ? 1 : 0;
        case '>=': return a >= b ? 1 : 0;
        case '==': return a === b ? 1 : 0;
        case '!=': return a !== b ? 1 : 0;
        default: throw new Unsupported(`运算符 ${op} 未实现`);
      }
    }
    case 'cond': return evalNode(n.c, env) !== 0 ? evalNode(n.a, env) : evalNode(n.b, env);
    case 'assign': {
      const v = round4(evalNode(n.value, env));
      env.vars[n.name] = v;
      return v;
    }
    default: throw new Unsupported(`未知节点 ${n.k}`);
  }
}

export function evaluate(expr, env) {
  const ast = parse(expr);
  const full = { time: 0, length: null, vars: {}, inputs: {}, prev: undefined, ...env };
  return round4(evalNode(ast, full));
}

export function evaluateAt(expr, time = 0, inputs = {}) {
  return evaluate(expr, { time, length: null, vars: {}, inputs, prev: undefined });
}
