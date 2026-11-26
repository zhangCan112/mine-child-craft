/* tw4-dryrun-pin.cjs — 切档预演副本生成(钉档第 1 步): W4-00 机械钉档的主体, 是真实 W4-00 改动的机械替身——
   v1.0 清单的 23 个测试文件里, 凡 vm.createContext({console: ...}) 字面处注入
   location: {search: '?wtSize=160', protocol: 'file:'}; 写成 createContext(sandbox) 变量处的, 在建上下文前
   补一行 sandbox.location = sandbox.location || {...}; 装具 test/helpers/sized-world.js 的 160 分支同样注入。
   T7 钉测的独立上下文(test/adventure-core.test.js 的 pEng)有意不钉。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-pin.cjs <copy-root>   (切档与否都能跑)
   <copy-root> 必须是仓外副本(原地改文件); 每处替换断言命中次数; 控制台 ASCII。钉档三步 = pin → pin2 → pin3:
   接在 tw4-dryrun-switch.cjs 之后是 R4 形状(切档 + 钉档), 不接切档是 W4-00 形状(预演的 R5)。口径见
   arch-tw4-default-480.md §3.3 W4-00、附录 A · C1; 2026-11-26 入库, 取数时在仓外运行, 逻辑未动。 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root) {
  console.error('usage: node tw4-dryrun-pin.cjs <copy-root>');
  process.exit(2);
}
const PIN = "location: {search: '?wtSize=160', protocol: 'file:'}, ";
const FILES = [
  'adventure-mode', 'adventure-maps-core', 'adventure-dims-core', 'adventure-den', 'adventure-core',
  'adventure-nether', 'arena-core', 'campfire-kit', 'place-kit', 'paired-block-core', 'light-core',
  'furnace-kit', 'showroom-mode', 'scene-kit', 'showroom-core', 'prefab-kit', 'town-interact-core',
  'town-assembly-core', 'town-map-core', 'town-ui', 'updraft-core', 'town-npc-anchor-core',
  'world-journal-core',
].map((n) => 'test/' + n + '.test.js');

function count(hay, needle) {
  return hay.split(needle).length - 1;
}
const LITERAL = 'vm.createContext({console:';
const SANDBOX = 'const ctx = vm.createContext(sandbox);';

let total = 0;
for (const rel of FILES) {
  const p = path.join(root, rel);
  let src = fs.readFileSync(p, 'utf8');
  const before = src;
  // Protect the T7 perf context: it must keep loading with NO location.
  const T7 = 'const pEng = vm.createContext({console:';
  const hasT7 = count(src, T7);
  if (hasT7 > 1) throw new Error('pEng site count ' + hasT7 + ' in ' + rel);
  if (hasT7 === 1) src = src.replace(T7, 'const pEng = vm.createContext({__T7KEEP__ console:');
  const lit = count(src, LITERAL);
  src = src.split(LITERAL).join('vm.createContext({' + PIN + 'console:');
  if (hasT7 === 1) src = src.replace('const pEng = vm.createContext({__T7KEEP__ console:', T7);
  const sb = count(src, SANDBOX);
  src = src.split(SANDBOX).join("sandbox.location = sandbox.location || {search: '?wtSize=160', protocol: 'file:'};\n  " +
      SANDBOX);
  if (src !== before) fs.writeFileSync(p, src);
  total += lit + sb;
  console.log(rel.padEnd(40) + ' literal=' + lit + ' sandbox=' + sb + ' t7kept=' + hasT7 +
      ' pinnedMarks=' + count(src, "'?wtSize=160'"));
}
console.log('total_sites_patched=' + total);

// test/helpers/sized-world.js: the 160 branch becomes a pinned dev-tier context.
const helperPath = path.join(root, 'test/helpers/sized-world.js');
let h = fs.readFileSync(helperPath, 'utf8');
const OLD = 'return {ctxExtra: {}, lsLog: () => [], fetchLog: () => []};';
if (count(h, OLD) !== 1) throw new Error('helper 160-branch line count != 1');
h = h.replace(OLD, "return {ctxExtra: {location: {search: '?wtSize=160', protocol: 'file:'}}, lsLog: () => [], fetchLog: () => []};");
fs.writeFileSync(helperPath, h);
console.log('helper_pinned 1');
