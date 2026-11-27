'use strict';
/* demo ③ 远处简化 装配层单测 (js/demo-lod.js) — node --test
   运行: node --test test/demo-lod.test.js
   票 T-W2c(docs/world-tuning-tickets.md「T-W2c demo ③ 远处简化原型(丢弃式)」);
   视觉权威 = W1-2 定稿 §6(呈现与挂载: 第 3 槽两段三态 / 第 4 行翻转读数条)、
   §6.6 验收走查项的 vm 可锁子面。装具 = test/helpers/demo-boot.js 带参全链
   (demo-size.test.js 同款: location.replace 录制型; vm 无 Worker → mesh
   同步路径, 升档即时挂载 — 「分帧」由测试显式推 demoLodTick 逐帧验证预算)。
   本文件锁装配行为面:
   - A 接线: wtItem=lod 会话第 3 槽两段「关」「开」(缺省高亮关 — 表 CV-L);
     160² 小图整槽占位「小图不启用」不可点(W1-2 §6.1 三态表)。
   - B 开关协议(instant 型 — W1-2 §6.2: 不重载零 replace; 关→开环外降档
     分帧; 开→关全部升档回现状; 单帧翻转 ≤ 预算 8)。
   - C 丢弃式: demo-lod 文件零 index.html 引用(不进默认装载序); 关态推帧
     账面零触碰(chunkMeshes 恒全图常驻 = 现状; demo 简化账面空 — 关 =
     与现状逐帧一致)。
   - D 读数条: 第 4 行 #demoLodMeter(两读数 + 「开始一趟」; 开始一趟清零 —
     §6.3)。
   装配契约(派绿依据): DemoLodItem{slot:'lod', provider{protocol:'instant',
     apply(tier)→Promise}, enter(ctx)→Promise, bookmarks[L0..L7], tick()} ·
     demoLodTick()(推一帧: residency→预算切片→执行→探针 diff) ·
     demoLodSettle()(排空至稳态, 装具/排空用) · demoLodProbe{total, maxBatch,
     pending}(读数条数据源; 计数口径 = W1-2 §5.2, 记在可见切换那帧) ·
     demoLodMeshes(Map: 简化网格账面, key='cx,cz')。
   探针锚: VIEW.dispatch=8(config.js:116)、WT_SIZE 缺省 160、
   上界盘 ⌊π(6+2)²⌋=201(W1-2 §5.4)、320² 全图 400 区块。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const {mkBoot} = require('./helpers/demo-boot.js');

const readRepo = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

/* ---------- 装具(bootDemo/deliverOnload/d Collect 与 demo-size.test.js 同款) ---------- */

const bootDemo = (search, opts) => {
  const b = mkBoot(Object.assign({search: search || '?wtDemo=1&wtItem=lod&wtSize=320'},
      opts || {}));
  b.load();
  return b;
};
const deliverOnload = (b) => {
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
};

/* DOM 收集器(demo-size.test.js 同款快照面) */
const COLLECT_SRC = `
function demoCollectChrome(rootId) {
  var out = {slots: [], bms: [], caption: '', meter: null};
  var root = document.getElementById(rootId);
  if (!root) return out;
  var cap = document.getElementById('demoCaption');
  if (cap) out.caption = String(cap.textContent || '');
  var meter = document.getElementById('demoLodMeter');
  if (meter) {
    out.meter = {text: String(meter.textContent || ''),
      btns: [], reads: []};
    (function walk(n) {
      var kk = n.children;
      for (var j = 0; j < kk.length; j++) {
        var c = kk[j];
        if (c.tag === 'button') out.meter.btns.push(String(c.textContent || ''));
        if (c.dataset && c.dataset.read) out.meter.reads.push(
            {read: c.dataset.read, text: String(c.textContent || '')});
        walk(c);
      }
    })(meter);
  }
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
          off: c.classList.contains('demo-slot-off'), text: String(c.textContent || ''),
          btns: btns});
      }
      if (c.dataset && c.dataset.bm) {
        out.bms.push({id: c.dataset.bm, text: String(c.textContent || ''),
          disabled: !!c.disabled, hasClick: typeof c.onclick === 'function'});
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

function bootLod(search, opts) {
  const b = bootDemo(search, opts);
  b.run('collect.js', COLLECT_SRC);
  deliverOnload(b);
  return b;
}

const settle = async (b, maxFrames) => {
  /* 显式推帧至稳态(vm 无 rAF 主循环; 探针排队空即稳态) */
  for (let i = 0; i < (maxFrames || 200); i++) {
    b.run('tick.js', 'if (typeof demoLodTick === "function") demoLodTick();');
    await flush();
    const pending = b.probe('(typeof demoLodProbe !== "undefined" && demoLodProbe) ? ' +
      '(demoLodProbe.pending || 0) : -1');
    if (!pending) break;
  }
  await flushAll();
};
const counts = (b) => b.probe('JSON.stringify({full: ' +
  '(typeof chunkMeshes !== "undefined") ? chunkMeshes.size : -1, ' +
  'simple: (typeof demoLodMeshes !== "undefined") ? demoLodMeshes.size : -1, ' +
  'total: (typeof demoLodProbe !== "undefined" && demoLodProbe) ? ' +
  '(demoLodProbe.total || 0) : -1, ' +
  'maxBatch: (typeof demoLodProbe !== "undefined" && demoLodProbe) ? ' +
  '(demoLodProbe.maxBatch || 0) : -1})');

/* ---------- 丢弃式三点之一: demo 文件不进默认装载序 ---------- */

test('丢弃式: index.html 零 demo-lod 引用(demo 文件不在默认装载序)', () => {
  const html = readRepo('index.html');
  assert.ok(html.indexOf('demo-lod') < 0,
      'index.html 不引用任何 demo-lod 脚本(装载面只经 demo-host.js 的 wtItem 清单)');
  assert.ok(html.indexOf('wtItem') < 0, 'index.html 无子项装载痕迹');
});

test('接线存在: demo-host.js 的子项装载清单含 lod 组四脚本(红: 实现前缺失)', () => {
  const host = readRepo('js/demo-host.js');
  assert.ok(host.indexOf('demo-lod-registry.js') >= 0 &&
      host.indexOf('demo-lod-core.js') >= 0 &&
      host.indexOf('demo-lod-mesh-core.js') >= 0 &&
      host.indexOf('demo-lod.js') >= 0,
  'wtItem=lod 注入 registry→core→mesh-core→装配 四脚本(依赖序, 尾项 onload)');
});

/* ---------- A 接线: 第 3 槽两段(320² 会话) ---------- */

test('A1 320² 会话: lod 槽两段「关」「开」, 缺省高亮「关」(基线; 红相=占位仍在)', () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const lod = chrome.slots.find((s) => s.slot === 'lod');
  assert.ok(lod, 'lod 槽在档位条上');
  assert.strictEqual(lod.off, false,
      'lod 槽已接入(红: 实现前仍是「未接入」占位 — 票面第 3 槽)');
  assert.deepStrictEqual(lod.btns.map((x) => x.tier), ['off', 'on'], '两段 id off/on');
  assert.deepStrictEqual(lod.btns.map((x) => x.text), ['关', '开'], '两段文案逐字「关」「开」');
  assert.strictEqual(lod.btns.every((x) => !x.disabled), true, '320² 上可点(W1-2 §6.1)');
  const cur = lod.btns.filter((x) => x.cls.indexOf('demo-seg-cur') >= 0);
  assert.strictEqual(cur.length, 1, '恰一段高亮');
  assert.strictEqual(cur[0].tier, 'off', '基线 = 关(表 CV-L 自变量缺省态)');
  assert.strictEqual(b.replaces.length, 0, '进场零重载(instant 槽进场不跳 URL)');
});

test('A2 160² 小图: lod 槽占位「小图不启用」不可点(W1-2 §6.1 三态表第三态)', () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=160'); /* W4-00 钉档: 160² 小图会话(回归基线档) */
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const lod = chrome.slots.find((s) => s.slot === 'lod');
  assert.ok(lod, 'lod 槽仍在档位条上');
  assert.strictEqual(lod.off, true, '整槽占位态(虚线框灰字 — demo-slot-off)');
  assert.ok(lod.text.indexOf('小图不启用') >= 0,
      '占位文案「小图不启用」(红: 实现前是宿主缺省「未接入」)');
  assert.strictEqual(lod.btns.filter((x) => !x.disabled).length, 0,
      '零可点分段(小图不启用 — 160² 上任何环都放不下)');
  /* 小图会话探针零动作 */
  b.run('tick.js', 'if (typeof demoLodTick === "function") demoLodTick();');
  assert.strictEqual(b.probe('(typeof demoLodProbe !== "undefined" && demoLodProbe) ? ' +
    '(demoLodProbe.total || 0) : -1'), 0, '小图探针恒零');
});

test('A2b 小图快捷键防线: [ ] 快捷键在小图会话翻不动 lod 档(unconnected)', () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=160'); /* W4-00 钉档: 160² 小图会话(回归基线档) */
  b.run('step.js', 'demoStepTier(1);'); /* ] → 下一档 */
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  const lod = chrome.slots.find((s) => s.slot === 'lod');
  assert.ok(lod.off === true && lod.text.indexOf('小图不启用') >= 0,
      '快捷键后槽仍占位(小图无可切档 — provider 未注册面)');
});

test('A3 书签条: 8 枚 L0–L7(林缘/雪带/门楼/雪眺/水眺/往返/晃动/跨界 — W1-2 §7.2)', () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  assert.deepStrictEqual(chrome.bms.map((x) => x.id),
      ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7'], '书签 id 序 L0–L7');
  assert.strictEqual(chrome.bms.length, 8, '8 枚');
  assert.strictEqual(chrome.bms.every((x) => !x.disabled && x.hasClick), true,
      '320² 全部可就位(占位书签只在缺落点时 — 320² 八枚全有效)');
  assert.deepStrictEqual(chrome.bms.map((x) => x.text),
      ['林缘', '雪带', '门楼', '雪眺', '水眺', '往返', '晃动', '跨界'],
      '书签名两字逐字(W1-2 §7.2「书签名 = 档位条第 3 行上的两字」)');
});

/* ---------- B 开关协议(instant; 分帧预算; 账面形态) ---------- */

test('B1 关→开: 环外降档分帧完成, 单帧翻转 ≤ 预算 8, 每区块恰一态, 上界 ≤ 201', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  const before = JSON.parse(counts(b));
  assert.strictEqual(before.full, 400, '进场铺满: 320² 全图 400 区块全细节(= 现状)');
  assert.strictEqual(before.simple, 0, '关态简化账面空');
  b.run('on.js', 'DemoHost.requestTier("lod", "on");');
  await settle(b, 200);
  const after = JSON.parse(counts(b));
  assert.ok(after.total > 0, '开切换确有降档发生(环外转简化; 实 ' + after.total + ')');
  assert.ok(after.maxBatch <= 8,
      '全程单批最大 ' + after.maxBatch + ' ≤ 预算 8(闸2; 不整批翻转)');
  assert.strictEqual(after.full + after.simple, 400,
      '稳态每区块恰一形态(full ' + after.full + ' + simple ' + after.simple + ' = 400)');
  assert.ok(after.full <= 201,
      '全细节 ' + after.full + ' ≤ 上界盘 201(⌊π(6+2)²⌋ — 需求线裁定口径)');
  assert.ok(after.full >= 100, '环内全细节确有存量(不是全降空)');
  /* 第 2 行: 稳态后显示开态档位文案(W1-2 §6.2 判读在「切换中」消失后) */
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  assert.ok(chrome.caption.indexOf('远处简化：开') >= 0,
      '第 2 行 = 开态一句话(实「' + chrome.caption + '」)');
});

test('B2 开→关: 全部升档回现状, 简化账面清空(关 = 与现状逐帧一致)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  b.run('on.js', 'DemoHost.requestTier("lod", "on");');
  await settle(b, 200);
  const on = JSON.parse(counts(b));
  assert.ok(on.simple > 0, '开态确有简化区块');
  b.run('off.js', 'DemoHost.requestTier("lod", "off");');
  await settle(b, 400);
  const off = JSON.parse(counts(b));
  assert.strictEqual(off.full, 400, '关恢复: 全图 400 区块全细节常驻(= 现状账面)');
  assert.strictEqual(off.simple, 0, '简化账面清空(升档重建完成)');
  assert.ok(off.maxBatch <= 8, '开→关单批最大 ' + off.maxBatch + ' ≤ 预算 8(升档走同一预算)');
});

test('B3 关态零触碰: 进场后推帧, 账面恒不变(关 = 与现状逐帧一致 — 票面验收 1)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  for (let i = 0; i < 5; i++) {
    b.run('tick.js', 'if (typeof demoLodTick === "function") demoLodTick();');
    const c = JSON.parse(counts(b));
    assert.strictEqual(c.full, 400, '关态推帧 ' + i + ': 全细节恒 400');
    assert.strictEqual(c.simple, 0, '关态推帧 ' + i + ': 简化恒 0');
    assert.strictEqual(c.total, 0, '关态推帧 ' + i + ': 探针恒零');
  }
});

test('B4 开关切换协议: instant 零 replace(不重载; W1-2 §6.2 即时型)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  b.run('on.js', 'DemoHost.requestTier("lod", "on");');
  await settle(b, 200);
  assert.strictEqual(b.replaces.length, 0,
      '开切换零重载(URL 不变 — instant 型; 红相: 实现前 plan=unconnected 本就零 replace, ' +
      '与 B1 的账面断言合并判活)');
});

/* ---------- D 翻转读数条(第 4 行 — W1-2 §6.3) ---------- */

test('D1 读数条: 两读数「本趟翻转/单批最大」+ 按钮「开始一趟」(红相=缺件)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  const chrome = b.probe('demoCollectChrome("demoChrome")');
  assert.ok(chrome.meter, '#demoLodMeter 存在(红: 实现前缺失)');
  assert.ok(chrome.meter.text.indexOf('本趟翻转') >= 0, '读数① 标签逐字');
  assert.ok(chrome.meter.text.indexOf('单批最大') >= 0, '读数② 标签逐字');
  assert.ok(chrome.meter.btns.indexOf('开始一趟') >= 0, '按钮「开始一趟」(46×46 触控族)');
  const reads = {};
  for (const r of chrome.meter.reads) reads[r.read] = r.text;
  assert.strictEqual(reads.total, '0', '读数① 初值 0');
  assert.strictEqual(reads.batch, '0', '读数② 初值 0');
});

test('D2 开始一趟清零: 翻转后按「开始一趟」→ 探针与读数归零起算(W1-2 §6.3)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  b.run('on.js', 'DemoHost.requestTier("lod", "on");');
  await settle(b, 200);
  const c1 = JSON.parse(counts(b));
  assert.ok(c1.total > 0, '前置: 切换产生翻转');
  /* 装具 querySelector 是空面 — 按钮点击机制经装配单口触发
     (契约: 读数条按钮 onclick = demoLodStartLap) */
  b.run('lap2.js', 'if (typeof demoLodStartLap === "function") demoLodStartLap();');
  const c2 = JSON.parse(counts(b));
  assert.strictEqual(c2.total, 0, '开始一趟 → 本趟翻转清零起算');
  assert.strictEqual(c2.maxBatch, 0, '开始一趟 → 单批最大清零');
  /* 记完(契约 demoLodStopLap): 停止并保留读数 */
  b.run('stop.js', 'if (typeof demoLodStopLap === "function") demoLodStopLap();');
  const c3 = JSON.parse(counts(b));
  assert.strictEqual(c3.total, 0, '记完保留读数(无新翻转仍 0)');
});

/* ---------- E 帧推进接口契约(装配面最小可测面) ---------- */

test('E1 demoLodProbe 契约: total/maxBatch/pending 三读数在(§5.2 探针口径)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  const p = b.probe('JSON.stringify({t: typeof demoLodProbe, keys: ' +
    'Object.keys(demoLodProbe || {}).sort()})');
  const parsed = JSON.parse(p);
  assert.strictEqual(parsed.t, 'object', 'demoLodProbe 已定义(红)');
  for (const k of ['total', 'maxBatch', 'pending']) {
    assert.ok(parsed.keys.indexOf(k) >= 0, '探针字段 ' + k + ' 在(实 ' + parsed.keys + ')');
  }
});

test('E2 demoLodSettle: 排空至稳态(一次调用直达; 装具面)', async () => {
  const b = bootLod('?wtDemo=1&wtItem=lod&wtSize=320');
  await flushAll();
  b.run('on.js', 'DemoHost.requestTier("lod", "on");');
  b.run('settle.js', 'demoLodSettle();');
  await flushAll();
  const c = JSON.parse(counts(b));
  assert.ok(c.simple > 0, '排空后稳态: 环外已简化(实 simple ' + c.simple + ')');
  assert.strictEqual(c.full + c.simple, 400, '稳态每区块恰一态');
});
