'use strict';
/* demo chrome 落位测试 — node --test (零依赖)
   运行: node --test test/demo-host-chrome.test.js
   对应模块: js/demo-host.js(面板/快捷键/输入姿态)与 css/demo-host.css(三行版式
   与视觉语言)。蓝本 §5(订正版 §5.2/§6.6)/§2.6/§5.7 R1、U9 定稿 §7.7。
   覆盖面:
   T6 几何锁 — 两张矩形表都从 css 源文本**解析**(demo-host.css 的三行尺寸、
     touch.css 的控件位置), 解析不出任何一环声明即红, 不许静默回退硬编码;
     两视口(iPad 1024×768 / 桌面 1920×1080, CSS 像素的纸面几何, 非实测)下
     三行 × {⏸, 📷, 小键区, 动作条容器, 跳跃, 摇杆区} 两两不相交; 动作条只取
     一个容器矩形(最坏情形含主动作键: maxW = 全部 #touchActs 规则的最大宽度,
     不写死), 不把「普通键 944」单列成矩形; PerfKit HUD 走锚定判据(源文本
     解析 position:fixed + bottom:0 + left:0, 尺寸内容驱动不可解析 — 如实裁量,
     记验收记录); #touchDown 不入表(照蓝本 §6.6 断言面, 裁量记验收记录);
     #score 显示态断言(几何上必与第 1 行相交, 处置是 score none 不显示);
     层级序 #touchUI 14 < #demoChrome 18 < #overlay 20; 快捷栏显示态(display none)。
   版式与视觉语言 — css 声明对 U9 §7.7 锚: 三行 y 14..66/72..94/100..146
     (行高 52/22/46、行距 6)、宽度预算 744/600/792、视觉值族(底 32% 黑、
     2px 35% 白边、圆角 12、字 #fff、16/15px、选中 35% 绿底绿边、按下下沉 1px、
     占位虚线 22% 白框 55% 白字)、触控目标(书签 46px、件间距 ≥8px)、
     行内超宽横向滚动(overflow-x auto + white-space nowrap)。
   输入姿态(桌面自动腿, R1 的 vm 面) — Esc 等价(Input.onLockChange(false))与
     B 键(uiPause → 解锁回调)都开 #demoPanel 且把 #overlay 藏回(不寄生全屏
     遮罩); 面板含「继续」「退出 demo」且全部 <button type="button">(焦点序 =
     DOM 序: 档位条 → 面板钮); 恢复走动(locked 下第一次 update)面板收;
     快捷键 [ ] 作用于当前主变量槽上一/下一档, 未接入/无主变量不动。
   I11 — js/demo-host.js 内 touchPlaying 恰一处写点(单一 setter, 源文本级;
     触屏真机行为归 W2-06 人腿 — vm 无真实指针事件)。
   红绿形态: 红 → 绿。红基线: 实现未落(三行 css 声明/面板/快捷键缺席),
   解析器抛「解析不出」/行为断言 AssertionError; 自证子断言先行证明断言函数
   有牙(合成坏例必被拦), 不依赖实现到位。
   css 选择器契约(实现按此命名, 解析器按此查找): #demoChrome(top/gap/left/
     z-index/transform) · .demo-tiers(height/max-width) · #demoCaption(height/
     max-width/font-size) · .demo-bookmarks(height/min-width) ·
     #demoChrome .demo-slot button(background/border/border-radius/color/
     font-size) · #demoChrome .demo-slot-off button(border-style/color) ·
     #demoChrome .demo-seg-cur(background/border-color) ·
     #demoChrome .demo-row(overflow-x/white-space) · #demoPanel(bottom/left/
     transform/display)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const {mkBoot} = require('./helpers/demo-boot.js');

const ROOT = path.join(__dirname, '..');
const demoCss = () => fs.readFileSync(path.join(ROOT, 'css', 'demo-host.css'), 'utf8');
const touchCss = () => fs.readFileSync(path.join(ROOT, 'css', 'touch.css'), 'utf8');
const styleCss = () => fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
const perfKitSrc = () => fs.readFileSync(path.join(ROOT, 'js', 'perf-kit.js'), 'utf8');
const hostSrc = () => fs.readFileSync(path.join(ROOT, 'js', 'demo-host.js'), 'utf8');

/* ---------- css 解析器(纯函数; 认不出即抛 — 解析不出就红, 不回退硬编码) ---------- */

function cssBlocks(css) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css)) !== null) {
    out.push({sel: m[1].trim(), body: m[2]});
  }
  return out;
}
function findBlocks(css, selSub) {
  const hits = cssBlocks(css).filter((b) => b.sel.includes(selSub));
  if (!hits.length) return assert.fail('解析不出选择器块: ' + selSub);
  return hits;
}
function decl(blocks, prop) {
  const re = new RegExp('(?:^|[;\\s])' + prop + '\\s*:\\s*([^;]+)');
  for (const b of blocks) {
    const m = re.exec(b.body);
    if (m) return m[1].trim();
  }
  /* 解析不出即红: 实现缺席/声明被挖 = 断言失败(AssertionError), 不静默回退硬编码 */
  return assert.fail('解析不出声明: ' + prop + '(候选块 ' + blocks.length + ' 个)');
}
function pxNum(v) {
  const m = /(-?[\d.]+)(?:px)?/.exec(v);
  if (!m) return assert.fail('不是数值: ' + v);
  return parseFloat(m[1]);
}
function px(v) {
  const m = /(-?[\d.]+)px/.exec(v);
  if (!m) return assert.fail('不是 px 值: ' + v);
  return parseFloat(m[1]);
}
function needPx(css, selSub, prop) {
  return px(decl(findBlocks(css, selSub), prop));
}
function needNum(css, selSub, prop) {
  return pxNum(decl(findBlocks(css, selSub), prop));
}
function needDecl(css, selSub, prop) {
  return decl(findBlocks(css, selSub), prop);
}

/* ---------- 矩形表(demo 三行 × 触控件; 全部由解析值组装) ---------- */

function demoRows(css) {
  const top = needPx(css, '#demoChrome', 'top');
  const gap = needPx(css, '#demoChrome', 'gap');
  const rows = [
    {name: '档位条', h: needPx(css, '.demo-tiers', 'height'), w: needPx(css, '.demo-tiers', 'max-width')},
    {name: '一句话', h: needPx(css, '#demoCaption', 'height'), w: needPx(css, '#demoCaption', 'max-width')},
    {name: '书签条', h: needPx(css, '.demo-bookmarks', 'height'), w: needPx(css, '.demo-bookmarks', 'min-width')},
  ];
  let y = top;
  return rows.map((r) => {
    const rect = {name: r.name, w: r.w, x0: (undefined), y0: y, y1: y + r.h};
    y += r.h + gap;
    return rect;
  });
}
function demoRowsWithX(css, W) {
  return demoRows(css).map((r) => {
    r.x0 = (W - r.w) / 2;
    r.x1 = (W + r.w) / 2;
    return r;
  });
}
function touchRects(css, W, H) {
  const rects = [];
  /* ⏸📷 共块(top/width/height)+ 各自 right 块 */
  const pauseTop = needPx(css, '#touchPause', 'top');
  const pauseW = px(decl(findBlocks(css, '#touchPause'), 'width'));
  const pauseH = px(decl(findBlocks(css, '#touchPause'), 'height'));
  const pauseRight = needPx(css, '#touchPause', 'right');
  const camRight = needPx(css, '#touchCam', 'right');
  rects.push({name: '⏸', x0: W - pauseRight - pauseW, x1: W - pauseRight,
    y0: pauseTop, y1: pauseTop + pauseH});
  rects.push({name: '📷', x0: W - camRight - pauseW, x1: W - camRight,
    y0: pauseTop, y1: pauseTop + pauseH});
  /* 小键区: 纵向一列(right 14 / top 76, 键 46px — 横向只占 46px, 纵向保守到底) */
  const topBtnW = px(decl(findBlocks(css, '#touchTop button'), 'width'));
  const topRight = needPx(css, '#touchTop', 'right');
  rects.push({name: '小键区', x0: W - topRight - topBtnW, x1: W - topRight,
    y0: needPx(css, '#touchTop', 'top'), y1: H});
  /* 动作条容器: right/top/bottom + maxW(全部 #touchActs 规则的最大宽度, 不写死) */
  const actsRight = needPx(css, '#touchActs', 'right');
  const actsTop = needPx(css, '#touchActs', 'top');
  const actsBottom = needPx(css, '#touchActs', 'bottom');
  let maxW = 0;
  for (const b of cssBlocks(css)) {
    if (!b.sel.includes('#touchActs')) continue;
    const m = /(?:^|[;\s])width\s*:\s*([\d.]+)px/.exec(b.body);
    if (m) maxW = Math.max(maxW, parseFloat(m[1]));
  }
  if (maxW <= 0) return assert.fail('解析不出动作条任何键宽(maxW 扫描空)');
  rects.push({name: '动作条容器', x0: W - actsRight - maxW, x1: W - actsRight, y0: actsTop, y1: H - actsBottom});
  /* 跳跃 */
  rects.push({name: '跳跃', x0: W - needPx(css, '#touchJump', 'right') - needPx(css, '#touchJump', 'width'),
    x1: W - needPx(css, '#touchJump', 'right'),
    y0: H - needPx(css, '#touchJump', 'bottom') - needPx(css, '#touchJump', 'height'),
    y1: H - needPx(css, '#touchJump', 'bottom')});
  /* 摇杆区(40vw × 62vh, 左下) */
  rects.push({name: '摇杆区', x0: 0, x1: W * pxVw(needDecl(css, '#joyZone', 'width')),
    y0: H * pxVh(needDecl(css, '#joyZone', 'height')), y1: H});
  return rects;
}
function pxVw(v) {
  const m = /([\d.]+)vw/.exec(v);
  if (!m) return assert.fail('不是 vw 值: ' + v);
  return parseFloat(m[1]) / 100;
}
function pxVh(v) {
  const m = /([\d.]+)vh/.exec(v);
  if (!m) return assert.fail('不是 vh 值: ' + v);
  return parseFloat(m[1]) / 100;
}
function overlaps(a, b) {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

/* ---------- 行为用例的会话脚手架(与 demo-host.test 同款推进) ---------- */

const MOUNT_RATIO_SRC = `
DemoHost.registerProvider('ratio', {
  tiers: [{id: 't1', label: '甲'}, {id: 't2', label: '乙'}],
  baseline: 't1', protocol: 'instant',
  apply: function(t) { bracketCalls.push(t); },
});
`;
const BOOT_AND_MOUNT = `
var bracketCalls = [];
`;

function bootDemo(search) {
  const b = mkBoot({search: search || '?wtDemo=1'});
  b.load();
  b.run('bracket-state.js', BOOT_AND_MOUNT);
  for (const el of b.injected) b.deliver(el);
  b.injected[b.injected.length - 1].onload();
  return b;
}

/* ---------- T6 几何锁 ---------- */

test('T6 几何锁: 两视口下三行×触控件两两不相交(全部解析值组装, 两表不手抄)', () => {
  const dc = demoCss();
  const tc = touchCss();
  /* 纸面几何(CSS 像素声明), 两视口; 非实测 */
  for (const [W, H] of [[1024, 768], [1920, 1080]]) {
    const rows = demoRowsWithX(dc, W);
    const ctrls = touchRects(tc, W, H);
    assert.strictEqual(rows.length, 3, '三行矩形齐备');
    for (const r of rows) {
      for (const c of ctrls) {
        assert.ok(!overlaps(r, c),
            '视口 ' + W + '×' + H + ': ' + r.name + '(' + r.x0 + '..' + r.x1 + ',' + r.y0 + '..' + r.y1 +
            ') 与 ' + c.name + '(' + c.x0 + '..' + c.x1 + ',' + c.y0 + '..' + c.y1 + ') 相交 — 零重叠红线');
      }
    }
  }
});

test('T6 自证(有牙): 改宽动作条主动作键/加宽档位行/挖掉声明, 同一断言面必红', () => {
  const dc = demoCss();
  const tc = touchCss();
  const W = 1024;
  const H = 768;
  /* ① 合成 css 把 #touchActs button.main 改 120px: 容器左缘移到 886, 压书签条(右缘 908) */
  const tcBad = tc.replace(/#touchActs button\.main\s*\{[^}]*\}/,
      '#touchActs button.main { width: 120px; height: 88px; }');
  assert.notStrictEqual(tcBad, tc, '自证: 变异应实际生效');
  const rows = demoRowsWithX(dc, W);
  const ctrlsBad = touchRects(tcBad, W, H);
  const acts = ctrlsBad.find((c) => c.name === '动作条容器');
  assert.strictEqual(acts.x0, W - 18 - 120, 'maxW 扫描吃进合成值(120): 容器左缘 886');
  const marks = rows.filter((r) => overlaps(r, acts));
  assert.ok(marks.some((r) => r.name === '书签条'), '合成坏例下书签条与动作条容器相交');
  /* ② 加宽档位行预算到越界: 940 宽的档位行(iPad 居中 x 42..982)压到 ⏸(958..1010) */
  const dcBad = dc.replace(/\.demo-tiers\s*\{[^}]*\}/, '.demo-tiers { height: 52px; max-width: 940px; }');
  const rowsBad = demoRowsWithX(dcBad, W);
  const pauseRect = touchRects(tc, W, H).find((c) => c.name === '⏸');
  assert.ok(overlaps(rowsBad[0], pauseRect), '合成坏例下档位行与 ⏸ 相交');
  /* ③ 挖掉声明 → 解析即抛(解析不出就红, 不静默回退) */
  const tcNoRight = tc.replace(/#touchActs\s*\{[^}]*\}/, '#touchActs { display: flex; }');
  assert.throws(() => touchRects(tcNoRight, W, H), /解析不出/,
      '自证: 动作条 right/top/bottom 任一缺失解析即抛');
  const dcNoH = dc.replace(/\.demo-tiers\s*\{[^}]*\}/, '.demo-tiers { max-width: 744px; }');
  assert.throws(() => demoRows(dcNoH), /解析不出/, '自证: 行高缺失解析即抛');
});

test('T6 层级序与显示态: #touchUI 14 < #demoChrome 18 < #overlay 20; #score/#hotbar 不显示; PerfKit HUD 锚左下', () => {
  const zTouch = needNum(touchCss(), '#touchUI', 'z-index');
  const zDemo = needNum(demoCss(), '#demoChrome', 'z-index');
  const zOverlay = needNum(styleCss(), '#overlay', 'z-index');
  assert.ok(zTouch < zDemo && zDemo < zOverlay,
      '层级序 ' + zTouch + ' < ' + zDemo + ' < ' + zOverlay + '(触控件之下、全屏遮罩之下)');
  /* PerfKit HUD 锚定判据(尺寸内容驱动不可解析 — 锚点可解析即有牙) */
  const pk = perfKitSrc();
  assert.ok(/position\s*:\s*fixed/.test(pk) && /bottom\s*:\s*0/.test(pk) && /left\s*:\s*0/.test(pk),
      'PerfKit HUD 锚定左下(fixed + bottom:0 + left:0, js/perf-kit.js 源文本可解析)');
  /* demo chrome 声明不落左下锚(三行锚顶; 与底部锚定的 HUD 区纵向分离 — 纸面推演)。
     断言函数式: 真 css 必过, 合成含 bottom:0 行锚的坏例必红 */
  const dc = demoCss();
  const notBottomAnchored = (cssText) => {
    for (const b of cssBlocks(cssText)) {
      if (/bottom\s*:\s*0\s*[;}]/.test(b.body) && /left\s*:\s*0\s*[;}]/.test(b.body)) {
        assert.fail('demo 声明块落左下锚(占 PerfKit HUD 区): ' + b.sel);
      }
    }
  };
  notBottomAnchored(dc);
  assert.throws(() => notBottomAnchored(dc + '\n#demoChrome2 { bottom: 0; left: 0; }'),
      assert.AssertionError, '自证: 锚定判据有牙(合成左下锚块必红)');
  /* 显示态: demo 会话里 #score 与 #hotbar 不显示(mkMode chrome 缺省) */
  const b = bootDemo('?wtDemo=1');
  const scoreDisplay = b.probe('String(document.getElementById("score").style.display)');
  assert.strictEqual(scoreDisplay, 'none', '#score 不显示');
  const hotbarExpr = 'String(document.getElementById("hotbar") ? ' +
      'document.getElementById("hotbar").style.display : "absent")';
  assert.strictEqual(b.probe(hotbarExpr), 'none', '#hotbar 不显示(demo 无快捷栏)');
});

test('T6 版式与视觉语言: 三行 y 14..66/72..94/100..146、宽度预算 744/600/792、视觉值族对 U9 §7.7', () => {
  const dc = demoCss();
  const rows = demoRows(dc);
  /* U9 §7.7 的表: 纵向三行(纸面几何, 非实测) */
  assert.deepStrictEqual(rows.map((r) => [r.y0, r.y1]), [[14, 66], [72, 94], [100, 146]],
      '三行纵向 = U9 §7.7 表(top 14、行高 52/22/46、行距 6)');
  assert.strictEqual(needPx(dc, '.demo-tiers', 'max-width'), 744, '第 1 行宽度预算(比例槽 439 + 预留槽 + 间距)');
  assert.strictEqual(needPx(dc, '#demoCaption', 'max-width'), 600, '第 2 行宽度预算');
  assert.strictEqual(needPx(dc, '.demo-bookmarks', 'min-width'), 792, '第 3 行满配预算(8 枚 × 92 + 7 × 8)');
  /* 视觉值族(U9 §7.7 控件视觉语言) */
  assert.strictEqual(needDecl(dc, '#demoChrome .demo-slot button', 'background'), 'rgb(0 0 0 / 32%)', '底色 32% 黑');
  assert.strictEqual(needDecl(dc, '#demoChrome .demo-slot button', 'border-radius'), '12px', '圆角 12');
  assert.strictEqual(needDecl(dc, '#demoChrome .demo-slot button', 'color'), '#fff', '字色 #fff');
  assert.ok(/2px/.test(needDecl(dc, '#demoChrome .demo-slot button', 'border')), '边框 2px');
  assert.ok(/16px/.test(needDecl(dc, '#demoChrome .demo-slot button', 'font-size')), '档位条字号 16px');
  assert.ok(/15px/.test(needDecl(dc, '#demoCaption', 'font-size')), '一句话字号 15px');
  assert.strictEqual(needDecl(dc, '#demoChrome .demo-seg-cur', 'background'), 'rgb(124 252 0 / 35%)', '选中态绿底');
  assert.ok(/124\s+252\s+0/.test(needDecl(dc, '#demoChrome .demo-seg-cur', 'border-color')), '选中态 2px 实线绿边');
  assert.strictEqual(needDecl(dc, '#demoChrome .demo-slot-off button', 'border-style'), 'dashed', '占位态虚线框');
  assert.ok(/55%/.test(needDecl(dc, '#demoChrome .demo-slot-off button', 'color')), '占位态字 55% 白');
  const activeTransform = needDecl(dc, '#demoChrome .demo-slot button:active', 'transform');
  assert.ok(/translateY\(1px\)/.test(activeTransform || ''), '按下态整钮下沉 1px');
  /* 行内超宽横向滚动 */
  assert.ok(/auto/.test(needDecl(dc, '#demoChrome .demo-row', 'overflow-x')), '行内超宽横向滚动');
  assert.strictEqual(needDecl(dc, '#demoChrome .demo-row', 'white-space'), 'nowrap', '不换行不缩字');
});

/* ---------- 输入姿态(桌面自动腿) ---------- */

test('W2-03 面板: Esc 等价与 B 键都开面板且把 #overlay 藏回; 面板钮全 button 含继续与退出; 锁内 update 收面板', () => {
  /* Esc 等价: 引擎解锁回调(display 读数一律 String 摊平 — 未设属性 undefined 不炸 JSON) */
  const b = bootDemo('?wtDemo=1');
  b.run('esc.js', 'Input.onLockChange(false);');
  assert.strictEqual(b.probe('String(document.getElementById("overlay").style.display)'), 'none',
      '#overlay 藏回(全屏渐变遮罩不可寄生)');
  const panelExpr = 'String(document.getElementById("demoPanel").style.display)';
  assert.strictEqual(b.probe(panelExpr), 'flex', '面板开');
  const panelBtns = b.probe('(function(){ var p = document.getElementById("demoPanel"); var out = []; ' +
      '(function walk(n){ var k = n.children; for (var i = 0; i < k.length; i++) { ' +
      'if (k[i].tag === "button") { out.push({t: String(k[i].textContent || ""), ' +
      'type: String(k[i].type || "")}); } walk(k[i]); } })(p); return out; })()');
  assert.ok(panelBtns.length >= 2, '面板至少两枚按钮(继续/退出): ' + panelBtns.length);
  for (const btn of panelBtns) {
    assert.strictEqual(btn.type, 'button', '可操作件都是 button type=button(焦点可达)');
    assert.ok(btn.t.length > 0, '按钮有文案');
  }
  assert.ok(panelBtns.some((x) => x.t.indexOf('继续') >= 0), '面板含「继续」');
  assert.ok(panelBtns.some((x) => x.t.indexOf('退出') >= 0), '面板含「退出 demo」');
  /* 面板开着时三行仍可点(DOM 在位) */
  assert.ok(b.probe('document.getElementById("demoChrome") !== null'), '面板开着时 chrome 在位');
  /* 恢复走动(锁内第一次 update)面板收 */
  b.run('lock-and-update.js', 'locked = true; MODES.cur.update(1);');
  assert.strictEqual(b.probe(panelExpr), 'none', '恢复走动后面板收(单一收口: update 首拍)');
  /* B 键(uiPause → 解锁回调)同样开面板 */
  const b2 = bootDemo('?wtDemo=1');
  b2.run('bkey.js', 'MODES.cur.onKey("KeyB");');
  assert.strictEqual(b2.probe(panelExpr), 'flex', 'B 键开面板(经 uiPause)');
  assert.strictEqual(b2.probe('String(document.getElementById("overlay").style.display)'), 'none',
      'B 键同样把 #overlay 藏回');
});

test('W2-03 快捷键 [ ]: 作用于当前主变量槽上一/下一档; 无主变量/未接入槽不动', () => {
  const b = bootDemo('?wtDemo=1&wtItem=ratio');
  b.run('mount.js', MOUNT_RATIO_SRC);
  b.run('next.js', 'MODES.cur.onKey("BracketRight");'); /* ] = 下一档 */
  assert.deepStrictEqual(b.probe('bracketCalls'), ['t2'], '] 切到下一档(apply 实参)');
  b.run('prev.js', 'MODES.cur.onKey("BracketLeft");'); /* [ = 上一档 */
  assert.deepStrictEqual(b.probe('bracketCalls'), ['t2', 't1'], '[ 切回上一档');
  /* 无主变量: 空壳会话 [ ] 不动 */
  const b2 = bootDemo('?wtDemo=1');
  b2.run('mount2.js', MOUNT_RATIO_SRC);
  b2.run('next2.js', 'MODES.cur.onKey("BracketRight");');
  assert.strictEqual(b2.probe('bracketCalls').length, 0, '空壳无主变量, [ ] 不发起切换');
});

test('W2-03 I11: js/demo-host.js 内 touchPlaying 恰一处写点(单一 setter, 源文本级)', () => {
  const src = hostSrc();
  const writes = [...src.matchAll(/(?<![.\w])touchPlaying\s*(?:\+=|-=|\*=|\/=|=)(?!=)/g)].length;
  assert.strictEqual(writes, 1,
      'touchPlaying 写点恰 1 处(单一 setter, 不变量 I11): 实得 ' + writes);
  assert.ok(/function\s+demoSetTouchPlaying/.test(src), '写点收在 demoSetTouchPlaying 单一 setter 内');
  /* 桌面会话(装具 maxTouchPoints 0)不真化 touchPlaying */
  const b = bootDemo('?wtDemo=1');
  assert.strictEqual(b.probe('touchPlaying'), false, '桌面姿态进场不置 touchPlaying');
});

/* ---------- W2-05b 书签当前站高亮(经理裁定增补卡: U9 §7.5 G3「当前站高亮」的 css 落位;
   U9 未给值, 复用通用选中态值族 = 既有 .demo-seg-cur 同款绿底绿边 — 接缝内取舍, 依据记验收记录) ---------- */

test('W2-05b 书签当前站高亮: css 有 .demo-bm-cur 规则, 值族 = 通用选中态(绿底 35% + 绿边 124 252 0, 与 .demo-seg-cur 同款)', () => {
  const dc = demoCss();
  const hits = findBlocks(dc, 'demo-bm-cur');
  /* 值族对 .demo-seg-cur 同款: 绿底 rgb(124 252 0 / 35%) + 绿边含 124 252 0(U9 §7.7 选中态通用族) */
  const bg = decl(hits, 'background');
  assert.strictEqual(bg, 'rgb(124 252 0 / 35%)',
      '当前站高亮绿底 = 通用选中态值族(与 .demo-seg-cur 同款): ' + bg);
  const bc = decl(hits, 'border-color');
  assert.ok(/124\s+252\s+0/.test(bc), '当前站高亮绿边含 124 252 0: ' + bc);
  /* 自证: .demo-seg-cur 在场(值族锚非空 — 挖掉通用族时本测试的「同款」判据失去参照) */
  assert.strictEqual(needDecl(demoCss(), 'demo-seg-cur', 'background'), 'rgb(124 252 0 / 35%)',
      '自证: 通用选中态值族锚(.demo-seg-cur)在场');
});
