/* tw4-prodctx-probe.cjs — 产线上下文要不要 fetch 桩的实跑探针(附录 A · C4): 先用仓库自带的 sized-world 装具以
   「无 location」形态装载一遍(= {prod: true} 的形状), 再用四种上下文形态各装载一遍——无 location / http location
   无 fetch 桩 / http location 带 fetch 桩 / file: location + ?wtSize=160——看哪一种在 js/sync.js 装载期抛错。
   只读装载目标树的 js/ 源码, 不落任何文件。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-prodctx-probe.cjs <仓库根或预演副本>     (秒级; 控制台 ASCII)
   读法: js/sync.js 的 init 有两道早退(开发档、enabled 为假), 之后才发 /id; 无 location 的上下文不需要
   fetch 桩, 要桩的只有「带 http location 且不隔离」的上下文。口径见 arch-tw4-default-480.md §2.4、附录 A · C4。 */
'use strict';
const path = require('node:path');
const root = path.resolve(process.argv[2]);
const {mkSizedWorld} = require(path.join(root, 'test', 'helpers', 'sized-world.js'));
const w = mkSizedWorld({size: 160}); /* today's shape: no location at all */
const out = [];
out.push('root=' + root.replace(/[^\x20-\x7e]/g, '?'));
out.push('WT_SIZE=' + w.run('WT_SIZE') + ' WORLD_W=' + w.W);
out.push('typeof location=' + w.run('typeof location') + ' typeof fetch=' + w.run('typeof fetch') + ' typeof localStorage=' + w.run('typeof localStorage'));
out.push('SyncDB.enabled=' + w.run('SyncDB.enabled') + ' WT_DEV_SYNC=' + w.run('WT_DEV_SYNC') + ' WT_DEMO=' + w.run('WT_DEMO'));
out.push('SYNC_KEYS has build_world_save=' + w.run('SYNC_KEYS.indexOf("build_world_save") >= 0') + ' SYNC_KEYS.length=' + w.run('SYNC_KEYS.length'));
out.push('SyncDB.ready settled=' + w.run('String(SyncDB.ready) === "[object Promise]"'));
/* http location + NOT isolated => init calls fetch: prove the stub is needed only there. */
const fs = require('node:fs');
const vm = require('node:vm');
const cfg = fs.readFileSync(path.join(root, 'js', 'config.js'), 'utf8');
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/voxel.js',
  'js/scene-kit.js', 'js/prefab-kit.js', 'js/items-core.js', 'js/inventory-core.js',
  'js/craft-core.js', 'js/drops.js', 'js/cascade-core.js', 'js/mode-kit.js',
  'js/save-slot.js', 'js/sync.js'];
function load(extra, label) {
  const ctx = vm.createContext(Object.assign({console: {log() {}, warn() {}, error() {}}, performance,
    addEventListener() {} /* same no-op stub the helper's mkLoadStubs gives (sync.js tail) */}, extra));
  try {
    for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, {filename: f});
    out.push(label + ': loaded OK; enabled=' + vm.runInContext('SyncDB.enabled', ctx) + ' WT_SIZE=' + vm.runInContext('WT_SIZE', ctx));
  } catch (e) {
    out.push(label + ': THROWS ' + e.name + ': ' + String(e.message).replace(/[^\x20-\x7e]/g, '?'));
  }
}
load({}, 'A no location, no stubs           ');
load({location: {protocol: 'http:', search: ''}}, 'B http location, no fetch stub     ');
load({location: {protocol: 'http:', search: ''}, fetch: () => Promise.reject(new Error('stub'))}, 'C http location, rejecting fetch stub');
load({location: {protocol: 'file:', search: '?wtSize=160'}}, 'D file location + wtSize=160      ');
out.push('config.js mentions WT_PROD_SIZE=' + (cfg.indexOf('WT_PROD_SIZE') >= 0));
console.log(out.join('\n'));
