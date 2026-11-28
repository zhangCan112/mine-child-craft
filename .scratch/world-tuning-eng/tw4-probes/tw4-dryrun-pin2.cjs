/* tw4-dryrun-pin2.cjs — 切档预演副本生成(钉档第 2 步): 原清单之外的残余钉档, 朴素切档红名单要、而
   tw4-dryrun-pin.cjs 没覆盖到的——test/world-rings.test.js、test/tank-core.test.js 的上下文注入; demo 系
   四个文件里表示 160² 语义的会话显式带 wtSize=160(demo-lod 2 处、demo-lod-replay 1 处、demo-size 10 处、
   demo-host 7 处); test/demo-host-isolation.test.js 有牙自证的匹配串脱钩(只认析取项 ' || WT_DEMO')。
   跑法: node .scratch/world-tuning-eng/tw4-probes/tw4-dryrun-pin2.cjs <copy-root>   (在 tw4-dryrun-pin.cjs 之后)
   <copy-root> 必须是仓外副本; 每处替换断言命中次数(源码形状变了会直接抛错); 控制台 ASCII。
   2026-11-26 入库, 取数时在仓外运行; 入库时只订正了 W2-04 那段的注释(原注释的重载归一说法有误), 代码未动。 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
if (!root) {
  console.error('usage: node tw4-dryrun-pin2.cjs <copy-root>');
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

// Direct loaders outside Appendix B whose assertions depend on the world size.
patch('test/world-rings.test.js', [
  ["location: {protocol: 'file:'}, //", PIN_OBJ + ', //', 1],
]);
patch('test/tank-core.test.js', [
  ['vm.createContext({console});', 'vm.createContext({' + PIN_OBJ + ', console});', 1],
]);

// Demo family: sessions that mean "the 160 tier" must say so.
patch('test/demo-lod.test.js', [
  ["'?wtDemo=1&wtItem=lod'", "'?wtDemo=1&wtItem=lod&wtSize=160'", 2],
]);
patch('test/demo-lod-replay.test.js', [
  ["'?wtDemo=1&wtItem=lod&wtReplay=1'", "'?wtDemo=1&wtItem=lod&wtReplay=1&wtSize=160'", 1],
]);
patch('test/demo-size.test.js', [
  // 8 = bootSize() helper default (L48) + 7 explicit default-entry sessions.
  ["'?wtDemo=1&wtItem=size'", "'?wtDemo=1&wtItem=size&wtSize=160'", 8],
  ["'?wtDemo=1&wtItem=size&wtState='", "'?wtDemo=1&wtItem=size&wtSize=160&wtState='", 2],
]);
patch('test/demo-host.test.js', [
  // Two tests (L255 and T5 at L272) open a "?wtDemo=1&foo=bar" session and set a pose.
  ["bootDemo('?wtDemo=1&foo=bar');\n  deliverOnload(b);\n  b.run('set-pose.js'",
    "bootDemo('?wtDemo=1&foo=bar&wtSize=160');\n  deliverOnload(b);\n  b.run('set-pose.js'", 2],
  ["bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtState=tok123')", "bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtState=tok123&wtSize=160')", 1],
  ["bootDemo('?wtDemo=1&wtItem=lod&wtLod=far');", "bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtSize=160');", 1],
  ["bootDemo('?wtDemo=1&wtItem=lod&wtState=tokX')", "bootDemo('?wtDemo=1&wtItem=lod&wtState=tokX&wtSize=160')", 1],
  ["bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtState=tokY')", "bootDemo('?wtDemo=1&wtItem=lod&wtLod=far&wtState=tokY&wtSize=160')", 1],
]);

// W2-04(L502): 第一个会话(ratio)挂自测子项后发起跨子项重载到 lod; 第二个会话(bootDemo(q))要挂 lod 自测子项,
// 所以需要 160² 档。钉哪个会话都成立: 重载 URL 由 js/demo-host-core.js 的 nextParams 从当前 URL 参数全量
// 生成, 未接入槽的参数原样带走, 只钉第一个会话同样全绿(2026-11-26 复测 31/31, 见 tw4-reload-check.cjs)。
// 预演初版的钉法没有落到这个调用点上(这一行单行字面在本文件里有 11 处同文; 初版脚本已被覆盖, 落到哪一处
// 不可考), R4 串行轮因此多 1 条红。这里保留「钉第二个会话」——终态读数出自这个形状。
(function w204() {
  const p = path.join(root, 'test/demo-host.test.js');
  let src = fs.readFileSync(p, 'utf8');
  const from = "const b2 = bootDemo(q);\n  deliverOnload(b2);\n  b2.run('mount-lod-again.js'";
  const to = "const b2 = bootDemo(q + '&wtSize=160');\n  deliverOnload(b2);\n  b2.run('mount-lod-again.js'";
  if (count(src, from) !== 1) throw new Error('W2-04 second session not found exactly once');
  fs.writeFileSync(p, src.replace(from, to));
  console.log('test/demo-host.test.js                 W2-04 second session pinned');
})();

// The source-string mutation of the isolation self-proof must not spell the
// first disjunct (it becomes WT_PROD_SIZE in W4-00).
(function iso() {
  const p = path.join(root, 'test/demo-host-isolation.test.js');
  let src = fs.readFileSync(p, 'utf8');
  const from = "syncSrc.replace('WT_SIZE !== 160 || WT_DEMO', 'WT_SIZE !== 160');";
  const to = "syncSrc.replace(' || WT_DEMO', '');";
  if (count(src, from) !== 1) throw new Error('isolation mutation line count != 1');
  src = src.replace(from, to);
  fs.writeFileSync(p, src);
  console.log('test/demo-host-isolation.test.js       mutation pattern decoupled');
})();
