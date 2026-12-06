// 行区间替换脚本: 按锚点行定位并整段替换(v3 电影保真改版测试同步)
// 用法: node .scratch/town-shop-v3/splice-tests.cjs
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
function expectLine(lines, idx, text, tag) {
  if (lines[idx] !== text) {
    throw new Error(tag + ': line ' + (idx + 1) + ' = ' + JSON.stringify(lines[idx]) +
        ' but expected ' + JSON.stringify(text));
  }
}

/* ---- ① prefab-kit.test.js: T-PREFAB-02 shop 段整段替换 ---- */
{
  const f = 'test/prefab-kit.test.js';
  const lines = readLines(f);
  const start = findStartsWith(lines, '/* ============ T-PREFAB-02 shop-awning');
  const end = findStartsWith(lines, '/* ============ T-PREFAB-03 stash-hut', start);
  const old = fs.readFileSync(path.join(HERE, 'shop-tests.js'), 'utf8').split('\n');
  if (old[old.length - 1] === '') old.pop(); /* 去掉文件尾换行产生的空串 */
  lines.splice(start, end - start, ...old, ''); /* 保留段后空行分隔 */
  writeLines(f, lines);
  console.log(f + ': replaced ' + (end - start) + ' lines with ' + (old.length + 1));
}

/* ---- ② prefab-kit.test.js: 材质基线 shop 段整段替换 ---- */
{
  const f = 'test/prefab-kit.test.js';
  const lines = readLines(f);
  const start = findStartsWith(lines, "test('材质基线·shop-awning 缺省逐槽");
  const end = (() => {
    for (let i = start; i < lines.length; i++) {
      if (lines[i] === '});') return i;
    }
    throw new Error('baseline test end not found');
  })();
  const old = fs.readFileSync(path.join(HERE, 'shop-baseline.js'), 'utf8').split('\n');
  if (old[old.length - 1] === '') old.pop();
  lines.splice(start, end - start + 1, ...old);
  writeLines(f, lines);
  console.log(f + ': baseline replaced ' + (end - start + 1) + ' lines with ' + old.length);
}

/* ---- ③ 边界自检: 段落结构完整(锚仍在/旧段无残留) ---- */
{
  const lines = readLines('test/prefab-kit.test.js');
  expectLine(lines, findStartsWith(lines, '/* ============ T-PREFAB-02 shop-awning'),
      '/* ============ T-PREFAB-02 shop-awning(Lava Chicken 店, 新增行) ============ */', '②段头');
  if (lines.some((l) => l.includes('awning: 15, awningTrim: 17'))) {
    throw new Error('旧 awning 槽残留');
  }
  if (lines.some((l) => l.includes("test('形状·shop-awning: 地台"))) {
    throw new Error('旧形状测试标题残留');
  }
  console.log('anchors ok');
}
