/* ==== parser.mjs ====
 * 名称: molang_parser
 * 职责: R1-01 Molang 子集语法——token 流 → AST（递归下降，优先级低→高）：
 *       赋值 variable.x = E（仅整表达式末尾）→ 三元 ? : → || → && → == != → < > <= >=
 *       → + - → * / % → 一元 - → ^（右结合）→ 原子（数字 / 括号 / 变量 / 查询 / 函数 / this）；
 *       子集外形态（未知命名空间、未知函数、尾随 token）抛 Unsupported
 * 用法: import { parse } from './parser.mjs'; const ast = parse('math.lerp(this, 0, v.a)');
 * 边界: 纯函数、零依赖；AST 形态见 NODE 说明；不求值
 */
import { tokenize, Unsupported } from './lexer.mjs';

// 函数元数：1 = 单参；[2, Infinity] = ≥2（min/max 可变参）；3 = 恰三参（clamp）
export const FN_ARITY = {
  sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1, abs: 1, ceil: 1, floor: 1, round: 1,
  sqrt: 1, exp: 1,
  pow: 2, atan2: 2, mod: 2, min: 2, max: 2,
  clamp: 3, lerp: 3,
};
export const FN_VARIADIC_MIN_2 = new Set(['min', 'max']);
export const CONSTANTS = new Set(['pi']);

// 命名空间别名：v. = variable.，q. = query.，c. = context.
const NS_ALIAS = { variable: 'variable', v: 'variable', query: 'query', q: 'query', context: 'context', c: 'context' };

class Parser {
  constructor(toks) {
    this.toks = toks;
    this.i = 0;
  }

  peek() { return this.toks[this.i]; }

  next() { return this.toks[this.i++]; }

  expect(type) {
    const t = this.next();
    if (t.type !== type) throw new Unsupported(`语法错误：期望 ${type} 实得 ${t.type}('${t.value}')`);
    return t;
  }

  parseProgram() {
    let node = this.ternary();
    if (this.peek().type === 'ASSIGN') {
      if (node.k !== 'var' || node.ns !== 'variable') {
        throw new Unsupported('赋值左侧必须是 variable.x');
      }
      this.next();
      const value = this.ternary();
      node = { k: 'assign', name: node.name, value };
    }
    const t = this.peek();
    if (t.type !== 'EOF') {
      throw new Unsupported(`尾随 token '${t.value}'（多语句 / 复合表达式不在子集内）`);
    }
    return node;
  }

  ternary() {
    const c = this.or();
    if (this.peek().type === 'QUESTION') {
      this.next();
      const a = this.ternary();
      this.expect('COLON');
      const b = this.ternary();
      return { k: 'cond', c, a, b };
    }
    return c;
  }

  or() {
    let a = this.and();
    while (this.peek().type === 'OR') { this.next(); a = { k: 'bin', op: '||', a, b: this.and() }; }
    return a;
  }

  and() {
    let a = this.equality();
    while (this.peek().type === 'AND') { this.next(); a = { k: 'bin', op: '&&', a, b: this.equality() }; }
    return a;
  }

  binLevel(ops, next) {
    let a = next.call(this);
    for (;;) {
      const t = this.peek();
      if (!ops.has(t.type)) return a;
      this.next();
      a = { k: 'bin', op: t.value, a, b: next.call(this) };
    }
  }

  equality() { return this.binLevel(new Set(['EQ', 'NE']), this.relational); }
  relational() { return this.binLevel(new Set(['LT', 'GT', 'LE', 'GE']), this.additive); }
  additive() { return this.binLevel(new Set(['PLUS', 'MINUS']), this.multiplicative); }
  multiplicative() { return this.binLevel(new Set(['STAR', 'SLASH', 'PERCENT']), this.unary); }

  unary() {
    if (this.peek().type === 'MINUS') {
      this.next();
      return { k: 'un', op: '-', a: this.unary() };
    }
    return this.power();
  }

  // 右结合：2^3^2 = 2^(3^2)；指数位置允许一元负号 2^-1
  power() {
    const a = this.atom();
    if (this.peek().type === 'CARET') {
      this.next();
      return { k: 'bin', op: '^', a, b: this.unary() };
    }
    return a;
  }

  atom() {
    const t = this.next();
    if (t.type === 'NUM') return { k: 'num', v: Number(t.value) };
    if (t.type === 'LPAREN') {
      const e = this.ternary();
      this.expect('RPAREN');
      return e;
    }
    if (t.type === 'ID') {
      if (t.value === 'this') return { k: 'this' };
      const parts = t.value.split('.');
      const ns = NS_ALIAS[parts[0]];
      if (ns) {
        if (parts.length !== 2 || parts[1] === '') throw new Unsupported(`非法名字 '${t.value}'`);
        return { k: 'var', ns, name: parts[1], alias: parts[0] };
      }
      if (parts[0] === 'math') {
        if (parts.length === 2 && CONSTANTS.has(parts[1])) return { k: 'const', name: parts[1] };
        if (parts.length === 2 && this.peek().type === 'LPAREN') {
          if (!(parts[1] in FN_ARITY)) throw new Unsupported(`函数 math.${parts[1]} 不在子集内`);
          this.next();
          const args = [this.ternary()];
          while (this.peek().type === 'COMMA') { this.next(); args.push(this.ternary()); }
          this.expect('RPAREN');
          const want = FN_ARITY[parts[1]];
          const ok = want === 1 ? args.length === 1
            : (FN_VARIADIC_MIN_2.has(parts[1]) ? args.length >= 2 : args.length === want);
          if (!ok) throw new Unsupported(`math.${parts[1]} 参数个数 ${args.length} 不合法`);
          return { k: 'call', fn: parts[1], args };
        }
        throw new Unsupported(`math.${parts.slice(1).join('.')} 不在子集内（随机 / die_roll / hash 等不做）`);
      }
      throw new Unsupported(`未知名字 '${t.value}'（仅 variable/query/context/math/this）`);
    }
    throw new Unsupported(`语法错误：意外的 token '${t.value}'`);
  }
}

const CACHE = new Map();

/**
 * 解析表达式为 AST（带缓存）。
 * @param {string} expr
 * @returns {object} AST（根节点）
 * @throws {Unsupported}
 */
export function parse(expr) {
  const key = expr;
  let ast = CACHE.get(key);
  if (ast === undefined) {
    ast = new Parser(tokenize(expr)).parseProgram();
    CACHE.set(key, ast);
  }
  return ast;
}

/** 遍历 AST 收集 variable / query 名字（用于输入表登记核对） */
export function collectReferences(ast, out = { variables: new Set(), queries: new Set(), contexts: new Set() }) {
  switch (ast.k) {
    case 'var': out[ast.ns === 'variable' ? 'variables' : ast.ns === 'query' ? 'queries' : 'contexts'].add(ast.name); break;
    case 'un': collectReferences(ast.a, out); break;
    case 'call': for (const a of ast.args) collectReferences(a, out); break;
    case 'bin': collectReferences(ast.a, out); collectReferences(ast.b, out); break;
    case 'cond': collectReferences(ast.c, out); collectReferences(ast.a, out); collectReferences(ast.b, out); break;
    case 'assign': collectReferences(ast.value, out); out.variables.add(ast.name); break;
    default: break;
  }
  return out;
}
