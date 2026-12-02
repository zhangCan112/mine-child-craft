'use strict';
/* demo ② 尺寸档子项装配与集成单测 (js/demo-size.js) — node --test
   运行: node --test test/demo-size.test.js
   票 T-W2b(docs/world-tuning-tickets.md L613-647); 规格 = W1-3 定稿整份
   (docs/design/world-tuning-map-expansion-sample-visual-spec.md §4–§8)。
   断言面(照稿施工的可测面; 观感走查项归 PO/T-W2d, 不在 vm):
   A 接线   ?wtItem=size 后尺寸槽三段(「未接入」占位消失 — 票面验收条 1),
            ratio/lod 仍占位; 档名逐字 §8.1; 当前段高亮随 URL wtSize。
   A2 缺省  无 wtSize 参数 = 160² 基线高亮; **无自愈跳转**(replaces 恒 0 —
            160 是合法缺省档, 与 demo ① 的「缺 240 自愈」形态不同;
            WT_SIZE 运行期零改写 = 票面 §4.7-8 装载期一次分配口径)。
   A3 已带不跳 wtSize=240(备选档)进场同不跳(防循环前提不破 — 经理点名
            「URL 已带不跳」边界; 240 处理只落在展示态, 不落在改写面)。
   B 重载   点分段 → replace URL 带 wtSize=目标 & wtItem=size & wtPose &
            wtState(宿主 demoRunReload 通用面); 不带 wtRatio(比例观感不与
            尺寸观感混, 表 CV-S-2/WA-1 的 URL 面); 第 2 行 = 「切换中」文案
            (§8.2 可见过程); 令牌 home = 内容坐标(§10.5 宿主线)。
   C 恢复   重载会话 enter 后 restoreState(wtState): 自由走动 = 内容同位落位
            (§8.2 第二情形, 表 LAYOUT 锚); 书签站内 = 同一书签该档落点(第一
            情形); Z2/Z3 在 160² 无落点 = 回 Z0 + 提示(逐字); 落不到(新区
            内容站位切小档) = 回 Z0 + 提示(逐字)。
   D 书签   八枚 Z0–Z7; 160² 的 Z2/Z3 = 占位态(disabled/「本档无新区」/点了
            没反应 — §8.4 本项专属); 点书签 = 落位(站位 = 内容坐标 + o,
            y = 地面顶 + 1 现算; Z4–Z7 = 回家落点权威 advMapArriveAt 现算,
            探针 .scratch/tw2b/probe-size-values.cjs 真值锚) + 高亮迁移 +
            第 2 行恢复档位文案(「下一次操作后恢复」)。
   【系别疫苗(design-lead 2026-11-26 三驳同病, 需求线急令)】本文件所有
            坐标断言注释标注坐标系: 站位锚(home/at 字段)= 内容系(160 基准,
            世界 = 内容 + o); 落位断言(pos)与回家落点 = 世界系。东向落点
            离边距离不变 → 每档 +160(154.5 → 314.5 → 474.5), 不是 +80 内容
            平移; 验收探针一律调真实算式(advMapArriveAt(advHomeArriveGate)),
            不抄表值(spec §4.1 表 320²/480² 两列东落点的 234.5/314.5 是
            +80 误平移笔误, design-lead 2026-11-26 裁定)。
   E 走查态 三向全解锁(advEdgeBarriersHidden — X41 宿主强制)+ 时刻冻结清晨
            (dayTime 0 / dayCycleOn false — 表 CV-S-9〔WA-5〕); 存档零直写
            (G9: demo 会话内存隔离, localStorage 记账恒空)。
   F 缺省句 进 demo 时第 2 行 = 尺寸槽(主变量槽)文案(§8.1 「进 demo 缺省
            显示主变量槽的文案」)。
   装具: test/helpers/demo-boot.js 带参全链引导(vm; 假 DOM 走 mkEl;
   location.replace 录制型 — 重载型的全部可观察行为就是 replace 实参)。
   红相 = 真断言红(实现前 size 组未落: 占位仍在/落位不发生/文案不出现),
   不是装具炸。 */
const test = require('node:test');
const assert = require('node:assert');
const {mkBoot} = require('./helpers/demo-boot.js');

const bootDemo = (search, opts) => {
  /* W4-00 钉档: bootSize 系缺省值 = 回归基线档 */
  const b = mkBoot(Object.assign({search: search || '?wtDemo=1&wtItem=size&wtSize=160'}, opts || {}));
  b.load();
  return b;
};
const deliverOnload = (b) => {
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
};

/* DOM 收集器(demo-host.test.js 同款纯数据快照; 书签面加 disabled/onclick 存在性) */
const COLLECT_SRC = `
function demoCollectChrome(rootId) {
  var out = {slots: [], bms: [], caption: ''};
  var root = document.getElementById(rootId);
  if (!root) return out;
  var cap = document.getElementById('demoCaption');
  if (cap) out.caption = String(cap.textContent || '');
  (function walk(el) {
    var kids = el.children;
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c.dataset && c.dataset.slot) {
        var btns = [];
        (function walkBtn(n) {
          var kk = n.children;
          for (var j = 0; j < kk.length; j++) {
            var b = kk[j];
            if (b.tag === 'button') {
              btns.push({tier: (b.dataset && b.dataset.tier) || '',
                text: String(b.textContent || ''), disabled: !!b.disabled,
                cls: String(b.className || '')});
            }
            walkBtn(b);
          }
        })(c);
        out.slots.push({slot: c.dataset.slot,
          off: c.classList.contains('demo-slot-off'), btns: btns});
      }
      if (c.dataset && c.dataset.bm) {
        out.bms.push({id: c.dataset.bm, text: String(c.textContent || ''),
          disabled: !!c.disabled, hasClick: typeof c.onclick === 'function',
          cls: String(c.className || '')});
      }
      walk(c);
    }
  })(root);
  return out;
}
`;
const flush = () => new Promise((r) => setImmediate(r));
const flushAll = async () => {
  for (let i = 0; i < 8; i++) await flush();
};
function bootSize(search, opts) {
  const b = bootDemo(search, opts);
  b.run('collect.js', COLLECT_SRC);
  deliverOnload(b);
  return b;
}
const pose = (b) => JSON.parse(b.probe('JSON.stringify([pos.x, pos.y, pos.z, yaw])'));
const caption = (b) => b.probe('document.getElementById("demoCaption").textContent');

/* ---------- A 接线: 尺寸槽三段, 占位消失(票面验收条 1) ---------- */

test('T-W2b A1 进场: 尺寸槽三段(160²/320²/480² 逐字), 「未接入」占位消失; ratio/lod 仍占位', () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const size = chrome.slots.find((s) => s.slot === 'size');
  assert.ok(size, '尺寸槽在档位条上');
  assert.strictEqual(size.off, false,
      '尺寸槽已接入(红: 实现前仍是「未接入」占位 — 票面「未接入占位消失」)');
  assert.deepStrictEqual(size.btns.map((x) => x.tier), ['160', '320', '480'],
      '三段 id 序 = 边长');
  assert.deepStrictEqual(size.btns.map((x) => x.text), ['160²', '320²', '480²'],
      '三段档名逐字 = spec §8.1(「文案 = 边长, 不另起别名」)');
  assert.strictEqual(size.btns.every((x) => !x.disabled), true, '三段皆可点');
  const ratio = chrome.slots.find((s) => s.slot === 'ratio');
  assert.strictEqual(ratio.off, true, '比例槽仍「未接入」(demo ② 不挂比例子项 — 表 CV-S-2)');
  const lod = chrome.slots.find((s) => s.slot === 'lod');
  assert.strictEqual(lod.off, true, '远处简化槽仍「未接入」(CV-S-3 不接入)');
});

test('T-W2b A1b 当前段高亮: URL wtSize=320 → 320² 段高亮(重载会话判档)', () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=320');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const size = chrome.slots.find((s) => s.slot === 'size');
  const cur = size.btns.filter((x) => x.cls.indexOf('demo-seg-cur') >= 0);
  assert.strictEqual(cur.length, 1, '恰一段高亮');
  assert.strictEqual(cur[0].tier, '320', '高亮在 URL 档 320²');
});

/* ---------- A2/A3 平面闸: 无自愈, WT_SIZE 运行期零改写 ---------- */

test('T-W2b A2 缺省档: 无 wtSize 参数进场不重载(160 是合法缺省档, 无自愈), 高亮 160²', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  await flushAll();
  assert.strictEqual(b.replaces.length, 0,
      '无参数会话零 replace(红相恒绿守门: 实现后也不许自愈跳 — 160 不是「错档」)');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const cur = chrome.slots.find((s) => s.slot === 'size')
      .btns.filter((x) => x.cls.indexOf('demo-seg-cur') >= 0);
  assert.strictEqual(cur.length, 1, '恰一段高亮');
  assert.strictEqual(cur[0].tier, '160', '缺省高亮 160²(基线档)');
});

test('T-W2b A3 备选档不跳: wtSize=240(白名单内、demo 三档外)进场零 replace', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=240');
  await flushAll();
  assert.strictEqual(b.replaces.length, 0,
      '240 会话零 replace — 不得运行期改写 WT_SIZE(票面 §4.7-8: 装载期一次分配), ' +
      '不得靠自愈跳转凑三档(防循环前提不破, 经理点名边界)');
});

/* ---------- B 重载协议(URL 是唯一载体) ---------- */

test('T-W2b B1 点分段: replace URL 带 wtSize=320 & wtItem=size & wtPose & wtState; 不带 wtRatio; 第 2 行 = 切换中文案', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  await flushAll(); /* enter 完成: pos 落在出生点 */
  b.run('req.js', 'DemoHost.requestTier("size", "320");');
  assert.strictEqual(b.replaces.length, 1, '重载型恰一次 replace(红: 实现前 plan=unconnected 零 replace)');
  const url = String(b.replaces[0]);
  assert.ok(url.indexOf('wtSize=320') >= 0, 'URL 带目标档 wtSize=320: ' + url);
  assert.ok(url.indexOf('wtItem=size') >= 0, 'URL 带主变量 wtItem=size');
  assert.ok(url.indexOf('wtPose=61.5,25,76.5,0,0') >= 0,
      'URL 带发起时站位 wtPose(出生点, 宿主 demoRunReload 通用面)');
  assert.ok(url.indexOf('wtState=') >= 0, 'URL 带子项令牌 wtState');
  assert.ok(url.indexOf('wtRatio') < 0,
      'URL 不带 wtRatio(比例槽未接入不归一; 尺寸观感与比例观感不混 — 表 CV-S-2)');
  assert.strictEqual(caption(b), '地图切换中……（重新生成世界）',
      '点分段后第 2 行立刻 = 「切换中」文案(spec §8.2 可见过程, 逐字 §8.1)');
});

test('T-W2b B2 令牌内容: home = 内容坐标(世界 − o), 自由走动(未点书签)无 bm 键', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  await flushAll();
  const token = b.probe('(typeof DemoSizeItem !== "undefined" && DemoSizeItem.provider) ? ' +
      'DemoSizeItem.provider.captureState() : ""'); /* 直调(家族契约: captureState 返回
  JSON 字符串, demo-ratio 同款); probe 的 JSON 往返对字符串保真 — 多包一层
  stringify 会二次字符串化, parse 一次只得内层字符串 */
  assert.ok(token, 'captureState 可调(红: 空壳无 DemoSizeItem)');
  const snap = JSON.parse(token);
  assert.strictEqual(snap.v, 1, '令牌版本位');
  assert.deepStrictEqual(snap.home, [61.5, 25, 76.5],
      'home = pos − o = 内容坐标(160² o=0; spec §10.5 宿主线: 令牌带内容坐标)');
  assert.strictEqual('bm' in snap, false, '未点书签: 无 bm 键(自由走动情形)');
});

/* ---------- C 恢复: 重载会话 restoreState(同位规则三情形) ---------- */

test('T-W2b C1 同位恢复: 160² 站位切 320²(wtState home=内容坐标)→ 落位 = 内容 + o(表 LAYOUT 锚)', async () => {
  const token = {v: 1, home: [61.5, 25, 76.5], yaw: 1.5707963267948966, pitch: 0};
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=320&wtState=' + JSON.stringify(token));
  await flushAll();
  assert.deepStrictEqual(pose(b), [141.5, 25, 156.5, 1.5707963267948966],
      '恢复落位(世界系) = 内容 (61.5, 76.5) + o=80 = 表 LAYOUT 320² 出生点 (141.5, 156.5); 朝向随令牌(红: 实现前落位不发生)');
});

test('T-W2b C2 站内恢复: 320² 站 Z4 切 480²(wtState bm=Z4)→ 落位 = Z4 在 480² 的落点(朝向 = 书签朝向)', async () => {
  const token = {v: 1, bm: 'Z4', home: [140.5, 25, 26], yaw: 0, pitch: 0};
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=480&wtState=' + JSON.stringify(token));
  await flushAll();
  assert.deepStrictEqual(pose(b), [220.5, 27, 26, 0],
      'Z4 在 480² 的回家落点(世界系) = advMapArriveAt 现算真值 (220.5, 27, 26)(贴地补卡后高 2, 探针锚); ' +
      '朝向 = 书签朝向(§8.2 第一情形「朝向 = 书签的朝向」)');
});

test('T-W2b C3 书签无落点: 160² 会话恢复 bm=Z2 → 回 Z0 + 提示逐字「这一档没有『核界』，已回到出生点。」', async () => {
  const token = {v: 1, bm: 'Z2', home: [32.5, 25, 86.5], yaw: 1.5707963267948966, pitch: 0};
  const b = bootSize('?wtDemo=1&wtItem=size&wtState=' + JSON.stringify(token) + '&wtSize=160'); /* W4-00 钉档 */
  await flushAll();
  const p = pose(b);
  assert.deepStrictEqual([p[0], p[2]], [61.5, 76.5], '回 Z0 出生点(160² 无核界站)');
  assert.strictEqual(caption(b), '这一档没有『核界』，已回到出生点。',
      '提示逐字(spec §8.2 同位表; 红相恒绿守门: 实现后文案不许变)');
});

test('T-W2b C4 落不到: 160² 会话恢复新区内容站位 → 回 Z0 + 「落不到」文案逐字', async () => {
  const token = {v: 1, home: [-55.5, 25, 86.5], yaw: 0, pitch: 0}; /* 480² Z3 内容站位 */
  const b = bootSize('?wtDemo=1&wtItem=size&wtState=' + JSON.stringify(token) + '&wtSize=160'); /* W4-00 钉档 */
  await flushAll();
  const p = pose(b);
  assert.deepStrictEqual([p[0], p[2]], [61.5, 76.5], '落不到 → 回 Z0(§8.2 第三情形)');
  assert.strictEqual(caption(b), '这一档没有你刚才站的位置，已回到出生点。',
      '「落不到」文案逐字(spec §8.1 文案表)');
});

/* ---------- D 书签条: 八枚 Z0–Z7(§8.3), 160² 占位态(§8.4), 就位换算 ---------- */

test('T-W2b D1 160² 书签: 八枚 Z0–Z7, Z2/Z3 占位态(disabled + 「本档无新区」+ 不可点)', () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  assert.deepStrictEqual(chrome.bms.map((x) => x.id),
      ['Z0', 'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7'], '八枚 Z0..Z7(spec §8.3 书签条)');
  const z2 = chrome.bms.find((x) => x.id === 'Z2');
  const z3 = chrome.bms.find((x) => x.id === 'Z3');
  assert.strictEqual(z2.disabled, true, 'Z2 占位: disabled(红: 实现前可点)');
  assert.strictEqual(z2.text, '本档无新区', 'Z2 占位文案变体(spec §8.4)');
  assert.strictEqual(z2.hasClick, false, 'Z2 不可点(点了没反应 — §8.4)');
  assert.strictEqual(z3.disabled, true, 'Z3 占位: disabled');
  assert.strictEqual(z3.text, '本档无新区', 'Z3 占位文案变体');
  const z0 = chrome.bms.find((x) => x.id === 'Z0');
  assert.strictEqual(z0.disabled, false, 'Z0 出生恒可点');
  assert.strictEqual(z0.hasClick, true, 'Z0 有点按面');
});

test('T-W2b D2 点 Z0(160²): 落位出生点(朝西), 高亮迁移, 第 2 行恢复档位文案', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  await flushAll();
  b.run('miss.js', 'document.getElementById("demoCaption").textContent = "x";'); /* 造残留提示 */
  b.run('click.js', 'if (demoBookmarkRow && demoBookmarkRow.children.length) ' +
      'demoBookmarkRow.children[0].onclick();'); /* 书签条缺席时无效果(红相断言红) */
  const p = pose(b);
  assert.deepStrictEqual([p[0], p[1], p[2]], [61.5, 25, 76.5],
      'Z0 落位 = 内容 (61.5, 76.5) 脚底 y25(地面顶 24 + 1, 探针 flat.z0)');
  assert.strictEqual(p[3], 1.5707963267948966, '朝向 90°(西)= π/2(spec §8.3 Z0)');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const cur = chrome.bms.filter((x) => x.cls.indexOf('demo-bm-cur') >= 0);
  assert.strictEqual(cur.length, 1, '恰一站高亮(红: 实现前书签条空)');
  assert.strictEqual(cur[0].id, 'Z0', '当前站高亮迁移到 Z0(宿主 G3 面)');
  assert.strictEqual(caption(b), '地图 160²——现状：边长 160 格，出生点走西缘约 14 秒。',
      '下一次操作后第 2 行恢复档位文案(spec §8.2 落不到行的恢复条款)');
});

test('T-W2b D3 点 Z2/Z3(320²): 核界/远圈落位(内容坐标 + o, y 现算)', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=320');
  await flushAll();
  b.run('click-z2.js', 'if (demoBookmarkRow && demoBookmarkRow.children.length > 2) ' +
      'demoBookmarkRow.children[2].onclick();');
  assert.deepStrictEqual(pose(b), [112.5, 25, 166.5, 1.5707963267948966],
      'Z2 落位(世界系) = 内容 (32.5, 86.5) + o=80, y25(压平区地面顶 24 + 1; 探针 flat.z2@320)');
  b.run('click-z3.js', 'if (demoBookmarkRow && demoBookmarkRow.children.length > 3) ' +
      'demoBookmarkRow.children[3].onclick();');
  assert.deepStrictEqual(pose(b), [64.5, 24, 166.5, 1.5707963267948966],
      'Z3 落位(世界系) = 内容 (−15.5, 86.5) + o=80(320² 专用站位, spec §8.3), ' +
      'y24(远圈地面顶 23 + 1 现算, 探针 z3Self@320=23)');
});

test('T-W2b D4 点 Z4/Z7(480²): 回家落点权威现算(贴地 y 与门墩面)', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=480');
  await flushAll();
  b.run('click-z4.js', 'if (demoBookmarkRow && demoBookmarkRow.children.length > 4) ' +
      'demoBookmarkRow.children[4].onclick();');
  assert.deepStrictEqual(pose(b), [220.5, 27, 26, 0],
      'Z4 北带 = advMapArriveAt(advHomeArriveGate) 真值(世界系): 贴地后脚底 y27(高 2, 探针锚)面朝图内');
  b.run('click-z7.js', 'if (demoBookmarkRow && demoBookmarkRow.children.length > 7) ' +
      'demoBookmarkRow.children[7].onclick();');
  assert.deepStrictEqual(pose(b), [474.5, 25, 235, 4.71238898038469],
      'Z7 东带 = 门墩落点(世界系; 门锚 = 栅栏线 − 0.5, 落点离边距离不变 → 每档 +160: ' +
      '160²=154.5 → 320²=314.5 → 480²=474.5; 真算式亲跑 .scratch/tw2b/probe-east-landing-recheck.cjs, ' +
      '与 T-W1c 59 号四门基线一致; spec §4.1 表 320²/480² 两列的 234.5/314.5 是 +80 误平移笔误, 需求线 2026-11-26 驳回裁定)' +
      '朝西 3π/2; 门墩垫高 y24 顶 → 脚 25');
});

/* ---------- E 走查态强制(X41 全解锁 / WA-5 时刻冻结 / G9 隔离) ---------- */

test('T-W2b E1 走查态: 三向全解锁 + 时刻冻结清晨(dayTime 0, 不推进)', async () => {
  const b = bootSize('?wtDemo=1&wtItem=size&wtSize=320');
  await flushAll();
  assert.strictEqual(b.probe('advEdgeBarriersHidden'), true,
      '三向全解锁(红: 实现前 false — X41「走查态三向全解锁, 宿主强制」)');
  assert.strictEqual(b.probe('dayTime'), 0, '时刻冻结清晨(表 CV-S-9〔WA-5〕)');
  assert.strictEqual(b.probe('dayCycleOn'), false, '昼夜不推进(冻结的实现面)');
});

test('T-W2b E2 隔离: 走查会话(含探险机制入场)零探险存档直写(G9; demo 会话内存隔离)', async () => {
  const mem = new Map();
  bootSize('?wtDemo=1&wtItem=size&wtSize=320', {localStorage: mem});
  await flushAll();
  const advKeys = [...mem.keys()].filter((k) => /^adventure/.test(k));
  assert.strictEqual(advKeys.length, 0,
      '零探险存档直写(守门: AdventureMode.init 的存档面走内存隔离, 破隔离即红; ' +
      '音量键等设备偏好不在 G9 语义内)');
});

/* ---------- F 缺省句: 进 demo 第 2 行 = 主变量槽文案(§8.1) ---------- */

test('T-W2b F 进场缺省句: 第 2 行 = 当前档文案(随 URL 档; 步速折算 4.317 现值)', async () => {
  const b1 = bootSize('?wtDemo=1&wtItem=size&wtSize=160'); /* W4-00 钉档 */
  await flushAll();
  assert.strictEqual(caption(b1), '地图 160²——现状：边长 160 格，出生点走西缘约 14 秒。',
      '160² 缺省句逐字(红: 实现前 caption 空)');
  const b2 = bootSize('?wtDemo=1&wtItem=size&wtSize=480');
  await flushAll();
  assert.strictEqual(caption(b2), '地图 480²——边长 480 格，面积是现状的 9 倍；出生点走西缘约 51 秒。',
      '480² 缺省句逐字(「进 demo 缺省显示主变量槽的文案」— §8.1)');
});
