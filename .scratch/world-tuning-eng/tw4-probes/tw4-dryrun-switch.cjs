/* tw4-dryrun-switch.cjs — 切档预演副本生成(切档步): 给仓外副本原地施加「朴素切档」= W4-00 + W4-01 的产线
   改动合在一起、不钉任何测试: js/config.js 的 WT_SIZES 行后加 WT_PROD_SIZE = 480, WT_SIZE 立即执行函数的
   三处回退字面改引它; js/sync.js 判定行改引常量。末尾在 vm 里自检两种会话(无 location / ?wtSize=160)的取值。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-switch.cjs <copy-root>
   <copy-root> 必须是仓外副本(git archive 导出), 不能指向仓库或 worktree 本身。每处替换都先断言命中次数
   (源码形状变了会直接抛错); 控制台 ASCII。四副本的生成顺序见 arch-tw4-default-480.md 附录 A · C1;
   2026-11-26 入库, 取数时在仓外运行, 逻辑未动。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = process.argv[2];
if (!root) {
  console.error('usage: node tw4-dryrun-switch.cjs <copy-root>');
  process.exit(2);
}

function count(hay, needle) {
  return hay.split(needle).length - 1;
}

function ascii(s) {
  return String(s).replace(/[^\x20-\x7e]/g, '?');
}

// --- js/config.js -------------------------------------------------------
// Today (read-only repo): the WT_SIZE IIFE has three fallback literals 160.
// Switch: introduce WT_PROD_SIZE = 480 right after WT_SIZES; fallbacks read it.
const cfgPath = path.join(root, 'js/config.js');
const cfgBefore = fs.readFileSync(cfgPath, 'utf8');
const sizesLine = 'const WT_SIZES = [160, 240, 320, 480];';
if (count(cfgBefore, sizesLine) !== 1) throw new Error('WT_SIZES line count != 1');
const start = cfgBefore.indexOf('const WT_SIZE = (()=>{');
const endTag = '})();';
const end = cfgBefore.indexOf(endTag, start);
if (start < 0 || end < 0) throw new Error('WT_SIZE IIFE not found');
const block = cfgBefore.slice(start, end + endTag.length);
const shape = [count(block, ': 160;'), count(block, '? v : 160;'), count(block, 'return 160;')];
// ': 160;' matches twice: the bare ternary-else and as a suffix of '? v : 160;'.
if (shape.join(',') !== '2,1,1') throw new Error('fallback shape changed: ' + shape.join(','));
if (count(block, '160') !== 3) throw new Error('IIFE has more 160 than the three fallbacks');
const block2 = block
    .replace('? v : 160;', '? v : WT_PROD_SIZE;')
    .replace(': 160;', ': WT_PROD_SIZE;')
    .replace('return 160;', 'return WT_PROD_SIZE;');
if (count(block2, 'WT_PROD_SIZE') !== 3 || count(block2, '160') !== 0) {
  throw new Error('post-replacement shape wrong');
}
let cfgAfter = cfgBefore.slice(0, start) + block2 + cfgBefore.slice(end + endTag.length);
cfgAfter = cfgAfter.replace(sizesLine, sizesLine + '\nconst WT_PROD_SIZE = 480; /* probe C */');
if (cfgAfter === cfgBefore) throw new Error('config.js: nothing changed');
fs.writeFileSync(cfgPath, cfgAfter);
console.log('config_fallbacks_replaced 3');
console.log('config_crlf', /\r\n/.test(cfgBefore));

// --- js/sync.js ---------------------------------------------------------
const syncPath = path.join(root, 'js/sync.js');
const syncBefore = fs.readFileSync(syncPath, 'utf8');
const line = 'const WT_DEV_SYNC = WT_SIZE !== 160 || WT_DEMO;';
if (count(syncBefore, line) !== 1) throw new Error('sync judgment line count != 1');
fs.writeFileSync(syncPath, syncBefore.replace(line, 'const WT_DEV_SYNC = WT_SIZE !== WT_PROD_SIZE || WT_DEMO;'));
console.log('sync_judgment_replaced 1');

// --- self-check: what does the switched config yield with no location? ---
// config.js may reference other globals; give it the usual browser-ish minimum.
const ctx = {
  CHUNK: 16,
  navigator: {userAgent: 'node', hardwareConcurrency: 8, maxTouchPoints: 0},
  window: null,
  devicePixelRatio: 1,
  screen: {width: 1920, height: 1080},
};
ctx.window = ctx;
ctx.self = ctx;
vm.createContext(ctx);
try {
  vm.runInContext(cfgAfter + '\n;globalThis.__out = {WT_SIZE, WT_PROD_SIZE, NCX, NCZ, WORLD_W, WORLD_D};', ctx);
  console.log('selfcheck_no_location', JSON.stringify(ctx.__out));
} catch (e) {
  console.log('selfcheck_error', ascii(e && e.message));
}
try {
  const ctx2 = Object.assign({}, ctx, {location: {search: '?wtSize=160', protocol: 'file:'}});
  ctx2.window = ctx2;
  ctx2.self = ctx2;
  vm.createContext(ctx2);
  vm.runInContext(cfgAfter + '\n;globalThis.__out = {WT_SIZE, WT_PROD_SIZE, NCX, NCZ, WORLD_W, WORLD_D};', ctx2);
  console.log('selfcheck_pinned_160', JSON.stringify(ctx2.__out));
} catch (e) {
  console.log('selfcheck_pinned_error', ascii(e && e.message));
}
