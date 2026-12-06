// v4 测试替换: prefab-kit.test.js shop 段/材质基线/枚举用例/豁免表
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = 'E:/my-craft-demo';
const HERE = path.join(ROOT, '.scratch/town-shop-v3');

function readLines(f) {
  return fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n');
}
function writeLines(f, lines) {
  fs.writeFileSync(path.join(ROOT, f), lines.join('\n'));
}
function findStartsWith(lines, prefix, from = 0) {
  for (let i = from; i < lines.length; i++) {
    if (lines[i].startsWith(prefix)) return i;
  }
  throw new Error('anchor not found: ' + prefix);
}
function findEquals(lines, text, from = 0) {
  for (let i = from; i < lines.length; i++) {
    if (lines[i] === text) return i;
  }
  throw new Error('anchor not found(全等): ' + text);
}
function spliceFile(f, start, count, newLines) {
  const lines = readLines(f);
  lines.splice(start, count, ...newLines);
  writeLines(f, lines);
}

/* ---- ① shop 测试段整段替换 ---- */
{
  const f = 'test/prefab-kit.test.js';
  const lines = readLines(f);
  const start = findStartsWith(lines, '/* ============ T-PREFAB-02 shop-awning');
  const end = findStartsWith(lines, '/* ============ T-PREFAB-03 stash-hut', start);
  const sec = fs.readFileSync(path.join(HERE, 'shop-tests-v4.js'), 'utf8').split('\n');
  if (sec[sec.length - 1] === '') sec.pop();
  spliceFile(f, start, end - start, [...sec, '']);
  console.log(f + ': shop 段替换 ' + (end - start) + ' 行 → ' + (sec.length + 1));
}

/* ---- ② 材质基线 shop 段替换 ---- */
{
  const f = 'test/prefab-kit.test.js';
  const lines = readLines(f);
  const start = findStartsWith(lines, "test('材质基线·shop-awning 缺省逐槽");
  const end = findEquals(lines, '});', start);
  const sec = fs.readFileSync(path.join(HERE, 'shop-baseline-v4.js'), 'utf8').split('\n');
  if (sec[sec.length - 1] === '') sec.pop();
  spliceFile(f, start, end - start + 1, sec);
  console.log(f + ': 材质基线替换 ' + (end - start + 1) + ' 行 → ' + sec.length);
}

/* ---- ③ 枚举校验链: 撤 signVariant 用例 + 题改九轴 ---- */
{
  const f = 'test/prefab-kit.test.js';
  const lines = readLines(f);
  const idx = findStartsWith(lines, "    ['shop-awning', {signVariant: 'text'}");
  spliceFile(f, idx, 1, []);
  const tIdx = findStartsWith(lines, "test('枚举校验链·十轴错误消息逐字钉");
  spliceFile(f, tIdx, 1, [
    "test('枚举校验链·九轴错误消息逐字钉(pfMerge 表驱动收编的等价基线, 重构前后同绿)', () => {",
  ]);
  console.log(f + ': 枚举用例撤除+题改九轴');
}

/* ---- ④ EXEMPT_SLOT_FLAGS: 加 flower1/flower2(门廊薄片花) ---- */
{
  const f = 'test/prefab-kit.test.js';
  const lines = readLines(f);
  const idx = findStartsWith(lines, "    goodsLeaf1: ['thin', 'replaceable'],");
  const idx2 = findStartsWith(lines, "    goodsLeaf2: ['thin', 'replaceable'],", idx);
  spliceFile(f, idx2 + 1, 0, [
    "    flower1: ['thin', 'replaceable'], /* shop-awning 门廊花箱(v4 剧照新槽, 薄花点缀先例) */",
    "    flower2: ['thin', 'replaceable'],",
  ]);
  console.log(f + ': 豁免表 +flower1/flower2');
}

/* ---- ⑤ 边界自检 ---- */
{
  const lines = readLines('test/prefab-kit.test.js');
  for (const bad of ['bandRed', 'signLight', 'doorOpen', "signVariant: 'icon'"]) {
    if (lines.some((l) => l.includes(bad))) throw new Error('旧引用残留: ' + bad);
  }
  console.log('anchors ok');
}
