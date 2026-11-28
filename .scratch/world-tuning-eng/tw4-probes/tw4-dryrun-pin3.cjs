/* tw4-dryrun-pin3.cjs — 切档预演副本生成(钉档第 3 步): 前两步没覆盖到的四个文件的上下文注入——
   test/world-integrity.test.js、test/demo-ratio-registry.test.js(朴素切档下变慢)与 test/cascade-core.test.js、
   test/fluid-core.test.js(按族一致、顺带钉)。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-pin3.cjs <copy-root>   (在 tw4-dryrun-pin2.cjs 之后)
   <copy-root> 必须是仓外副本; 每处替换断言命中次数; 控制台 ASCII。三步钉完 = 附录 B 的机械钉档面
   (35 个测试侧文件; 预演 R4 / R5 的副本即此)。2026-11-26 入库, 取数时在仓外运行, 逻辑未动。 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root) {
  console.error('usage: node tw4-dryrun-pin3.cjs <copy-root>');
  process.exit(2);
}
const PIN_OBJ = "location: {search: '?wtSize=160', protocol: 'file:'}";

function count(hay, needle) {
  return hay.split(needle).length - 1;
}
function patch(rel, edits) {
  const p = path.join(root, rel);
  let src = fs.readFileSync(p, 'utf8');
  for (const [from, to, expect] of edits) {
    const n = count(src, from);
    if (n !== expect) throw new Error(rel + ': expected ' + expect + ' x ' + JSON.stringify(from) + ', found ' + n);
    src = src.split(from).join(to);
  }
  fs.writeFileSync(p, src);
  console.log(rel.padEnd(36) + ' edits=' + edits.map((e) => e[2]).join('+'));
}

patch('test/world-integrity.test.js', [
  ["location: {protocol: 'file:'}", PIN_OBJ, 1],
]);
patch('test/demo-ratio-registry.test.js', [
  ['vm.createContext({console})', 'vm.createContext({' + PIN_OBJ + ', console})', 1],
]);
patch('test/cascade-core.test.js', [
  ['vm.createContext({console: {log() {}, warn() {}, error() {}}});', 'vm.createContext({' + PIN_OBJ + ', console: {log() {}, warn() {}, error() {}}});', 1],
]);
patch('test/fluid-core.test.js', [
  ['vm.createContext({console: {log() {}, warn() {}, error() {}}});', 'vm.createContext({' + PIN_OBJ + ', console: {log() {}, warn() {}, error() {}}});', 1],
]);
