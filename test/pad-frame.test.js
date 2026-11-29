'use strict';
/* pad 框架页结构性守门(设计权威 docs/design/arena-tank-menu-pad-spec.md §3/§8.3) — node --test
   运行: node --test test/pad-frame.test.js
   把「pad 触屏菜单选不到返回钮」修复的两类结构性不变量从一次性验收固化进 npm test:
   A. T0 根因修复不回退(#overlay flex 居中复活而 .menu-page 无 margin:auto →
      页面比视口大时溢出对称分到两侧, 起点(上/左)侧在滚动区外 — 竞技场返回钮
      top −266 的根因, spec §0 F1) — 对 css/style.css 源码断规则块声明;
   B. 三明治骨架不回退(返回钮搬回页面流内 / 主操作钮挪出固定底栏 / 触屏挂钩
      规则族被删 → 触屏端重归「整页滚 + 按钮被内容挤出可视区」) — 对 index.html
      断 div 配对层级(返回钮必须落在 .page-top 块内), 对 css/touch.css 断挂钩规则。
   断言口径 = 静态源码/结构(层级由 div 标签配对解析保证, 不引入浏览器依赖);
   几何数值(AC-1..11 的 6 视口实测)不在 npm test 面 — 那需要无头浏览器,
   已由施工验收脚本实测留档(archive: accept-*.json / desktop-diff.txt)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(ROOT, 'css', 'style.css'), 'utf8');
const touchCss = fs.readFileSync(path.join(ROOT, 'css', 'touch.css'), 'utf8');

/* 规则块提取: 精确选择器串 + ' {' 起到首个 '}'(本仓 CSS 规则无嵌套花括号,
   块内注释经核对不含花括号) — 返回规则全文含声明与块内注释 */
function ruleBlock(css, selector) {
  const at = css.indexOf(selector + ' {');
  assert.ok(at >= 0, '样式表缺规则: ' + selector);
  return css.slice(at, css.indexOf('}', at));
}

/* div 块提取: 从 anchor('<div ...>') 起按 <div>/</div> 配对取整块 —
   层级语义由配对保证: 「按钮在某块内」= id 出现在该块的配对切片内,
   搬到块外(兄弟/父级流内)即切片不含它 */
function divBlock(src, anchor, label) {
  const start = src.indexOf(anchor);
  assert.ok(start >= 0, '缺结构锚点(' + (label || anchor) + '): ' + anchor);
  const re = /<\/?div\b/g;
  re.lastIndex = start;
  let depth = 0;
  let m;
  while ((m = re.exec(src))) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (depth === 0) return src.slice(start, m.index + m[0].length + 1);
  }
  assert.ok(false, 'div 配对失衡: ' + (label || anchor));
}

/* ---------- A. T0 根因修复不回退(css/style.css; spec §3.4a) ---------- */

test('pad-frame T0: #overlay 起点对齐(flex-start) — 居中复活即「上/左溢出永不可达」回归', () => {
  const block = ruleBlock(styleCss, '#overlay');
  assert.ok(/align-items:\s*flex-start/.test(block),
      '#overlay 缺 align-items: flex-start(横轴 center 会把页宽溢出对称分到两侧, 竖屏坦克返回钮整颗落屏外左侧)');
  assert.ok(!/align-items:\s*center/.test(block),
      '#overlay 不得回退 align-items: center(起点侧溢出在滚动区外, spec §0 F1 根因)');
  assert.ok(/justify-content:\s*flex-start/.test(block),
      '#overlay 缺 justify-content: flex-start(主轴 center 让页首滚不到, 竞技场返回钮 top −266 的根因)');
  assert.ok(!/justify-content:\s*center/.test(block),
      '#overlay 不得回退 justify-content: center');
});

test('pad-frame T0: .menu-page margin:auto 承担居中 — 起点对齐下没有它, 有余量时页面裸贴左上', () => {
  const block = ruleBlock(styleCss, '.menu-page');
  assert.ok(/margin:\s*auto/.test(block),
      '.menu-page 缺 margin: auto(它是 align/justify flex-start 化之后居中观感的唯一承担者, spec §3.4a)');
});

/* ---------- B1. 三明治骨架: 返回钮在固定顶栏(index.html; spec §8.3 第一条) ---------- */

test('pad-frame 骨架: 两页根带 pad-frame 类, .page-top 块内含返回钮, 返回钮 id 全文唯一', () => {
  for (const [pageId, backId] of [['menuArena', 'arenaBackBtn'], ['menuTank', 'tankBackBtn']]) {
    const page = divBlock(html, '<div class="menu-page pad-frame" id="' + pageId + '">', pageId);
    const top = divBlock(page, '<div class="page-top">', pageId + '.page-top');
    assert.ok(top.includes('id="' + backId + '"'),
        pageId + ' 的返回钮 ' + backId + ' 必须落在 .page-top(固定顶栏)块内 — 搬回页面流内即触屏不可达回归');
    assert.ok((html.match(new RegExp('id="' + backId + '"', 'g')) || []).length === 1,
        backId + ' 应全文唯一(复制第二颗 = 双按钮双接线隐患)');
  }
});

/* ---------- B2. 三明治骨架: 主操作钮在固定底栏 + 滚动区/键位分层齐备 ---------- */

test('pad-frame 骨架: 主操作钮在 .page-actions 块内, 两页 .page-body 在场', () => {
  const arena = divBlock(html, '<div class="menu-page pad-frame" id="menuArena">', 'menuArena');
  const arenaActions = divBlock(arena, '<div class="btn-row page-actions">', 'menuArena.page-actions');
  for (const id of ['fightBtn', 'balBtn', 'resumeBtn', 'clearBtn']) {
    assert.ok(arenaActions.includes('id="' + id + '"'),
        '竞技场主操作钮 ' + id + ' 必须在 .page-actions(固定底栏)块内 — 挪出即「滚到底才够到」回归');
  }
  const tank = divBlock(html, '<div class="menu-page pad-frame" id="menuTank">', 'menuTank');
  const tankActions = divBlock(tank, '<div class="btn-row page-actions">', 'menuTank.page-actions');
  assert.ok(tankActions.includes('id="tankGoBtn"'),
      '坦克出发钮 tankGoBtn 必须在 .page-actions(固定底栏)块内');
  for (const [pageId, page] of [['menuArena', arena], ['menuTank', tank]]) {
    assert.ok(page.includes('<div class="page-body">'),
        pageId + ' 缺 .page-body(唯一竖向滚动区容器, spec §5.1)');
  }
});

test('pad-frame 骨架: .keys 分层(keys-help 包裹)在 .page-body 内, arenaPowerNote 留在 help 层(spec §3.2)', () => {
  const arena = divBlock(html, '<div class="menu-page pad-frame" id="menuArena">', 'menuArena');
  const tank = divBlock(html, '<div class="menu-page pad-frame" id="menuTank">', 'menuTank');
  for (const [pageId, page] of [['menuArena', arena], ['menuTank', tank]]) {
    const body = divBlock(page, '<div class="page-body">', pageId + '.page-body');
    assert.ok(body.includes('<div class="keys-help">'),
        pageId + ' 缺 .keys-help 分层(触屏隐藏键位说明靠它挂钩, 拆平即 309px 长文在触屏回流)');
  }
  const arenaBody = divBlock(arena, '<div class="page-body">', 'menuArena.page-body');
  const help = divBlock(arenaBody, '<div class="keys-help">', 'menuArena.keys-help');
  assert.ok(help.includes('id="arenaPowerNote"'),
      'arenaPowerNote 必须留在 .keys-help 层内(spec §3.2 明文 — arena.js fillPowerNote 按 id 填充, 挪层即分层语义破)');
});

/* ---------- C. 触屏挂钩不回退(css/touch.css; spec §3.5) ---------- */

test('pad-frame 触屏挂钩: 铺满视口固定页 + 顶栏固定 + 唯一竖向滚动区 + keys-help 触屏隐藏', () => {
  const frame = ruleBlock(touchCss, '#overlay .menu-page.pad-frame');
  assert.ok(/position:\s*fixed/.test(frame),
      'touch.css 缺 .pad-frame position: fixed(触屏三明治规则族被删 = 两页回滚整页滚, 返回钮重归不可达)');
  const top = ruleBlock(touchCss, '#overlay .pad-frame .page-top');
  assert.ok(/flex:\s*0\s*0\s*auto/.test(top),
      'touch.css 的 .page-top 缺 flex: 0 0 auto(顶栏须不参与收缩=固定)');
  const body = ruleBlock(touchCss, '#overlay .pad-frame .page-body');
  assert.ok(/overflow:\s*hidden\s+auto/.test(body) || /overflow-y:\s*auto/.test(body),
      'touch.css 的 .page-body 缺竖向滚动声明(shorthand "overflow: hidden auto" 或 longhand overflow-y: auto)');
  const help = ruleBlock(touchCss, '#overlay .pad-frame .keys-help');
  assert.ok(/display:\s*none/.test(help),
      'touch.css 缺 .keys-help display: none(HTML 分层的消费端 — 缺它键位长文在触屏全量回流)');
});
