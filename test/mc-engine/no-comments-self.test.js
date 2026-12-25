'use strict';

const test = require('node:test');
const assert = require('node:assert');
const {scanComments} = require('./helpers/no-comments.js');

const nos = (src, ext) => scanComments(src, ext).map((r) => r.no);

test('R3-04 gd：行首 / 行尾 / 多个注释都命中，行号准确', () => {
  const src = [
    '## mc_x.gd — public',
    'extends Node',
    'var a := 1  # 票 W2 说明',
    'var b := 2',
    '# 纯注释行',
    'func f() -> void:',
    '\tpass',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.gd'), [1, 3, 5]);
});

test('R3-04 gd：工具指令行放过（gdlint / t2:allow / t3:allow），其余不放', () => {
  const src = [
    'var a := 0.1  # t3:allow 显式缺省（票 W2-03）',
    'const X := preload("res://x.gd")  # t2:allow 白盒',
    'var b := 1  # gdlint: disable=max-returns',
    'var c := 2  # t3:allowed 不是指令（缺冒号后词边界）',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.gd'), [4]);
});

test('R3-04 gd：字符串里的 # 不算注释；三引号块内的 # 不算', () => {
  const src = [
    'var s := "# 不是注释"',
    "var t := '# 也不是'",
    'var u := """',
    '# 块内不是注释',
    '"""',
    'var v := 1  # 是注释',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.gd'), [6]);
});

test('R3-04 gdshader：// 与 /* */ 都命中（块内每行各记一次）', () => {
  const src = [
    'shader_type spatial;',
    '// 说明',
    '/* 多行',
    '   续行 */',
    'void fragment() {}',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.gdshader'), [2, 3, 4]);
});

test('R3-04 js：// 与 /* */ 与块内 * 行都命中；eslint 指令放过；字符串里的 // 不算', () => {
  const src = [
    "'use strict';",
    '/* 块头',
    ' * 续行',
    ' */',
    '// eslint-disable-next-line no-console',
    '// eslint-disable no-foo',
    'const u = "http://x // y";',
    'const v = 1; // 行尾说明',
    '/* 普通块 */ const w = 2;',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.js'), [2, 8, 9]);
});

test('R3-04 js：模板字符串跨行里的 // 与 /* 不算注释', () => {
  const src = [
    'const t = `line // not comment',
    'still /* not */ comment`;',
    '// real comment',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.mjs'), [3]);
});

test('R3-04 js：正则字面量里的 // 与 /* 不是注释（stripper 与 checker 同一套词法）', () => {
  const src = [
    "const a = /^minecraft:block\\//.source;",
    'const b = x.replace(/\\/\\*/g, ""); // real',
    'const q = a / b / c;',
  ].join('\n');
  assert.deepStrictEqual(nos(src, '.js'), [2]);
});
