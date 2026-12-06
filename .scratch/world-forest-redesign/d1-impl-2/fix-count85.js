/* D1-impl-2 工具(不入库): count 84 → 85 三处(grove-build 标题 + 断言, mine-build 断言)。幂等。
    用法: node fix-count85.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const T = path.join(__dirname, '..', '..', '..', 'test');
const patch = (name, pairs) => {
  const file = path.join(T, name);
  let src = fs.readFileSync(file, 'utf8');
  for (const [oldS, newS] of pairs) {
    const n = src.split(oldS).length - 1;
    if (n !== 1) throw new Error(name + ' 匹配数 ' + n + ': ' + oldS.slice(0, 60));
    src = src.replace(oldS, () => newS);
  }
  fs.writeFileSync(file, src, 'utf8');
  console.log('patched', name, pairs.length, 'places');
};
patch('adventure-grove-build.test.js', [
  ["test('T-FOR-16 图集接线: layout 98=桦侧/桦顶 99=桦叶格 + count 84(A1 四格+A1 续水面三格在册, 本票零新格)', () => {",
    "test('T-FOR-16 图集接线: layout 98=桦侧/桦顶 99=桦叶格 + count 85(A1 四格+A1 续水面三格+A3 松叶格在册, 本票零新格)', () => {"],
  ["  assert.strictEqual(t.count, 84, 'count 84(A1 四格 77~80 + A1 续水面候选 81~83 在册, 本票零新格)');",
    "  assert.strictEqual(t.count, 85, 'count 85(A1 四格 77~80 + A1 续水面候选 81~83 + A3 松叶格 84 在册, 本票零新格)');"],
]);
patch('adventure-mine-build.test.js', [
  ["  assert.strictEqual(atlas.count, 84, 'texture-atlas count: A1 四格→81, A1 续水面候选三格→84, 本票不再动');",
    "  assert.strictEqual(atlas.count, 85, 'texture-atlas count: A1 四格→81, A1 续水面候选三格→84, A3 松叶格→85, 本票不再动');"],
]);
