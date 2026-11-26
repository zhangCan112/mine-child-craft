/* tw4-reload-check.cjs — demo 宿主跨子项重载带不带 wtSize 的实跑探针(附录 A · C5): 按 test/demo-host.test.js
   里 W2-04 的真实流程(装具 test/helpers/demo-boot.js 全链引导)开会话一, 发起跨子项切换, 打印宿主生成的
   重载 URL, 再用该 URL 开会话二, 看它落在哪一档、挂 lod 自测子项会不会撞「一槽至多一个提供方」。
   只读装载目标树的源码, 不落任何文件。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-reload-check.cjs <仓库根或预演副本>     (秒级; 控制台 ASCII)
   读法: 重载 URL 由 js/demo-host-core.js 的 nextParams 从当前 URL 参数全量生成, 未接入槽的参数原样带走——
   会话一没有尺寸提供方时 wtSize 随重载走(钉首会话即够); 挂了尺寸提供方的会话, wtSize 会被归一到它的基线。
   结论口径见 arch-tw4-default-480.md §2.4、附录 A · C5。 */
'use strict';
const path = require('node:path');
const {mkBoot} = require(path.join(path.resolve(process.argv[2]), 'test', 'helpers', 'demo-boot.js'));

/* 与 test/demo-host.test.js 的 bootDemo / deliverOnload 同形(SPY / COLLECT 两段观察桩与此处无关, 省去) */
function bootDemo(search) {
  const b = mkBoot({search});
  b.load();
  return b;
}
function deliverOnload(b) {
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
}
const MOUNT_TWO = `
function mkInstant(tiers) {
  return {tiers: tiers, baseline: tiers[0].id, protocol: 'instant', apply: function() {}};
}
DemoHost.mountItem({slot: 'ratio', title: 'A',
  provider: mkInstant([{id: 'a', label: 'A'}, {id: 'b', label: 'B'}]),
  enter: function() {}, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
DemoHost.mountItem({slot: 'lod', title: 'B',
  provider: mkInstant([{id: 'x', label: 'X'}]),
  enter: function() {}, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
`;
const MOUNT_LOD_ONLY = `
DemoHost.mountItem({slot: 'lod', title: 'B',
  provider: {tiers: [{id: 'x', label: 'X'}], baseline: 'x', protocol: 'instant', apply: function() {}},
  enter: function() {}, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
`;
const CROSS = 'DemoHost.requestTier("lod", "x");';
const MOUNT_LOD_AGAIN = `
var enterCalls = 0;
DemoHost.mountItem({slot: 'lod', title: 'B',
  provider: {tiers: [{id: 'x', label: 'X'}], baseline: 'x', protocol: 'instant', apply: function() {}},
  enter: function() { enterCalls++; }, exit: function() {}, bookmarks: [], columns: {read1: '', read2: ''}});
`;
const SLOTS = 'DEMO_SLOTS.map(function(s){return s.id+":"+(demoTiersRegistry.get(s.id)?"provider":"-")}).join(" ")';
const ascii = (s) => String(s).replace(/[^\x20-\x7e]/g, '?');
const wtOf = (q) => (/(?:^|&)wtSize=([^&]*)/.exec(q) || [])[1] || '(none)';
function tryRun(b, name, src) {
  try {
    b.run(name, src);
    return 'ok';
  } catch (e) {
    return 'THROWS ' + ascii(e && e.message).slice(0, 80);
  }
}
/* row: 首会话 URL + 会话一里挂什么 + 是否真开第二会话 */
function flow(label, s1, mountSrc, openSecond) {
  const b = bootDemo(s1);
  deliverOnload(b);
  const bootSlots = b.probe(SLOTS);
  const mounted = tryRun(b, 'mount.js', mountSrc);
  const requested = tryRun(b, 'cross.js', CROSS);
  let line = label + ' | s1 WT_SIZE=' + b.probe('WT_SIZE') + ' boot[' + bootSlots + '] mount=' + mounted +
      ' request=' + requested + ' replaces=' + b.replaces.length;
  if (!b.replaces.length) {
    console.log(line);
    return;
  }
  const q = b.replaces[0].slice(b.replaces[0].indexOf('?'));
  line += ' | reloadURL wtSize=' + wtOf(q);
  if (openSecond) {
    const b2 = bootDemo(q);
    deliverOnload(b2);
    const again = tryRun(b2, 'mount-lod-again.js', MOUNT_LOD_AGAIN);
    line += ' | s2 WT_SIZE=' + b2.probe('WT_SIZE') + ' boot[' + b2.probe(SLOTS) + '] mountLodAgain=' + again;
  }
  console.log(line);
}

console.log('tree=' + ascii(path.basename(path.resolve(process.argv[2]))));
/* W2-04 同款: 会话一 wtItem=ratio(无尺寸提供方), 挂 ratio + lod 两个自测子项, 跨子项切到 lod, 再开第二会话挂 lod */
flow('A ratio, unpinned        ', '?wtDemo=1&wtItem=ratio', MOUNT_TWO, true);
flow('B ratio + wtSize=160     ', '?wtDemo=1&wtItem=ratio&wtSize=160', MOUNT_TWO, true);
flow('C ratio + wtSize=240     ', '?wtDemo=1&wtItem=ratio&wtSize=240', MOUNT_TWO, true);
/* 对照: 会话一挂了尺寸提供方(demo ②, 基线 160), 再跨子项切到 lod, 看 wtSize 被归一成什么 */
flow('D size + wtSize=320      ', '?wtDemo=1&wtItem=size&wtSize=320', MOUNT_LOD_ONLY, false);
