/* ==== lexer.mjs ====
 * 名称: molang_lexer
 * 职责: R1-01 Molang 子集词法——表达式字符串 → token 流；子集外 token（; return 循环关键字
 *       字符串 大括号 数组下标 ! 等）抛 Unsupported（调用方计 skipped，不猜值）
 * 用法: import { tokenize, Unsupported } from './lexer.mjs'; const toks = tokenize('math.sin(180)');
 * 边界: 纯函数、零依赖、Node >= 18；不认识 bedrock 语义，只认「字符形态」
 */
export class Unsupported extends Error {
  constructor(message) {
    super(message);
    this.name = 'Unsupported';
  }
}

// Molang 保留字：全部在子集外（出现即 Unsupported，便于 skipped 清单定位）
const KEYWORDS_UNSUPPORTED = new Set([
  'return', 'loop', 'foreach', 'for', 'while', 'continue', 'break', 'in',
  'structure', 'pending', 'pre_animation', 'transition', 'script', 'function',
  'math', 'query', 'variable', 'context',
]);
// 单字符 token → 类型；'?' ':' '=' 等由语法层判定位置是否合法
const PUNCT = new Map([
  ['(', 'LPAREN'], [')', 'RPAREN'], [',', 'COMMA'], ['?', 'QUESTION'], [':', 'COLON'],
  ['=', 'ASSIGN'], ['+', 'PLUS'], ['-', 'MINUS'], ['*', 'STAR'], ['/', 'SLASH'], ['%', 'PERCENT'],
  ['^', 'CARET'], ['<', 'LT'], ['>', 'GT'], ['<=', 'LE'], ['>=', 'GE'], ['==', 'EQ'], ['!=', 'NE'],
  ['&&', 'AND'], ['||', 'OR'],
]);
// 明确不支持的字符（给出可读原因，进 skipped 清单）
const REJECT = new Map([
  [';', '多语句（;）'], ['{', '结构体/代码块'], ['}', '结构体/代码块'], ['[', '数组下标'], [']', '数组下标'],
  ['!', '逻辑非 !'], ['&', '位运算 &'], ['|', '位运算 |'], ['~', '位运算 ~'], ['"', '字符串'], ["'", '字符串'],
  ['@', '@ 选择器'], ['#', '# 宏'], ['`', '模板字符串'],
]);

const NUM_RE = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
const ID_START_RE = /[A-Za-z_]/;
const ID_RE = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*/;

/**
 * 词法分析。
 * @param {string} src 表达式原文
 * @returns {{type:string, value:string, pos:number}[]} token 列表（末尾追加 EOF）
 * @throws {Unsupported} 子集外 token
 */
export function tokenize(src) {
  const toks = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i += 1; continue; }
    // 数字：180.0 / .5 / 1e-3 / 1.0e2
    const rest = src.slice(i);
    const nm = rest.match(NUM_RE);
    if (nm && (ch !== '.' || (ch === '.' && /\d/.test(src[i + 1] || '')))) {
      toks.push({ type: 'NUM', value: nm[0], pos: i });
      i += nm[0].length;
      continue;
    }
    if (ID_START_RE.test(ch)) {
      const im = rest.match(ID_RE);
      const word = im[0];
      const head = word.split('.')[0];
      if (KEYWORDS_UNSUPPORTED.has(head) && !word.includes('.')) {
        throw new Unsupported(`关键字 ${word} 不在子集内（${src.slice(0, 60)}）`);
      }
      if (word === 'true' || word === 'false') {
        toks.push({ type: 'NUM', value: word === 'true' ? '1' : '0', pos: i });
      } else {
        toks.push({ type: 'ID', value: word, pos: i });
      }
      i += word.length;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '??') throw new Unsupported('空合并运算符 ?? 不在子集内');
    if (PUNCT.has(two)) {
      toks.push({ type: PUNCT.get(two), value: two, pos: i });
      i += 2;
      continue;
    }
    if (PUNCT.has(ch)) {
      toks.push({ type: PUNCT.get(ch), value: ch, pos: i });
      i += 1;
      continue;
    }
    if (REJECT.has(ch)) {
      throw new Unsupported(`不支持 token '${ch}'（${REJECT.get(ch)}）`);
    }
    throw new Unsupported(`不支持字符 '${ch}' 于位置 ${i}（${src.slice(0, 60)}）`);
  }
  toks.push({ type: 'EOF', value: '', pos: n });
  return toks;
}
