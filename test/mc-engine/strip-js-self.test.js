'use strict';

const test = require('node:test');
const assert = require('node:assert');
const {stripJs} = require('./helpers/strip-js.js');

test('行注释 / 块注释 / 行尾注释都剥掉；整行注释留空行', () => {
const r = stripJs(['// a', 'const x = 1; // b', '/* c', ' d */', 'const y = 2;'].join('\n'));
assert.deepStrictEqual(r.text.split('\n'), ['', 'const x = 1;', '', '', 'const y = 2;']);
});

test('正则字面量里的 // 与 /* 不是注释（上一版 stripper 在此拒绝整批的根因）', () => {
const src = "const re = /['\\n]/)[0]; /* x */ const z = /a\\/b/;";
const r = stripJs(src);
assert.ok(r.text.includes("/['\\n]/)[0];"), '正则原样保留: ' + r.text);
assert.ok(!r.text.includes('/* x */'), '真注释被剥');
assert.ok(r.text.includes('/a\\/b/;'), '转义斜杠的正则保留');
});

test('除号不是正则起点：a / b / c 三个斜杠都当运算符', () => {
const r = stripJs('const q = a / b / c; // tail');
assert.strictEqual(r.text, 'const q = a / b / c;');
});

test('字符串里的 // 与 /* 不算注释', () => {
const r = stripJs("const u = 'http://x/*y*/'; // real\nconst v = \"/* not */\";");
assert.strictEqual(r.text, "const u = 'http://x/*y*/';\nconst v = \"/* not */\";");
});

test('模板字符串整体当一个 token：嵌套模板正确配对、模板内任何 // 与 /* 都不是注释、模板后的行尾真注释剥掉', () => {

const src = 'const t = `a${b + `x${y}`}b // tail`;\nconst k = 1; // c';
const r = stripJs(src);
assert.strictEqual(r.text, 'const t = `a${b + `x${y}`}b // tail`;\nconst k = 1;');
const inner = stripJs('const t = `a${b /* inner */}b`; // tail');
assert.strictEqual(inner.text, 'const t = `a${b /* inner */}b`;');

const after = stripJs('const u = `${`x`}y`; /* real */ const v = 2;');
assert.strictEqual(after.text, 'const u = `${`x`}y`;  const v = 2;');
});

test('eslint / @ts 指令行保留', () => {
const r = stripJs("'use strict';\n// eslint-disable-next-line no-console\nconsole.log(1);\n/* eslint-disable no-foo */\n/* plain */\nlet z;");
assert.strictEqual(r.text, "'use strict';\n// eslint-disable-next-line no-console\nconsole.log(1);\n/* eslint-disable no-foo */\n\nlet z;");
});

test('行首缩进保留（ASI 对缩进敏感；块注释后的下一行缩进也保留）', () => {
  const src = 'function f() {\n  /* c */\n    return 1;  // x\n}\n';
  assert.strictEqual(stripJs(src).text, 'function f() {\n\n    return 1;\n}\n');
});

test('token 序列：剥注释前后一致；改了代码则不一致（安全网依据）', () => {
const a = stripJs('const x = 1; // c\nfoo(a / b);');
const b = stripJs('const x = 1;\nfoo(a / b);');
assert.deepStrictEqual(a.tokens, b.tokens);
const c = stripJs('const x = 2;\nfoo(a / b);');
assert.notDeepStrictEqual(a.tokens, c.tokens);
});
