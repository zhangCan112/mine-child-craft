'use strict';
/* demo 入口零变化锁 — node --test (零依赖)
   运行: node --test test/demo-entry.test.js
   为什么存在: T-W2 的主线承诺「无入口参数路径零可见、零行为变化」拆成五条
   源文本级断言在这里常驻执法(蓝本 arch-tw2-demo-host.md §6.2 的 Z1–Z5):
   demo 文件一出现(W2-01 起)即开始真拦; W2-00 时 demo 文件尚不存在,
   Z2/Z5 的真源断言空转, 但每条断言都带「合成坏例必被拦」的有牙自证
   子断言 — 断言函数有牙, 文件一落盘就守得住。
   覆盖面: Z1 index.html 默认装载序零 demo 文件(按文件名判, 平铺与子目录
   都拦) · Z2 demo 顶层名全前缀(共享词法环境防撞名) + 主线零引用 demo
   顶层名(依赖方向单向, 不变量 I9; 名单从 demo 源文件自动派生不手抄) ·
   Z3 主线零 demo 路径字面量(唯一豁免: js/config.js 的 WT_DEMO_SRC 定义
   行, W2-02 起) · Z4 既有 css 零 demo- 类名零 #demo id(index.html 不引用
   css/demo-host.css 由 Z3 的路径字面量拦截) · Z5 demo 源文本键扫(不变量
   I10: 零存储 API 名含注释, 体验馆 showroom-mode.test 同款口径)。
   形态: 绿 → 绿(零变化锁, 无红) — 与 boot.test.js 的差别: 那是行为冒烟,
   这是文本守门; 与 conventions.test.js 的差别: 那是全仓结构约定, 这是
   本票专属红线。断言函数一律吃源文本字符串的纯函数, 文件读取在外层 —
   自证子断言直接喂合成坏例, 不写临时文件。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function walk(dir, ext) {
  const out = [];
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, ext));
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}
const jsFiles = walk(path.join(ROOT, 'js'), '.js');
const allCssFiles = walk(path.join(ROOT, 'css'), '.css');
const cssFiles = allCssFiles.filter((p) => !path.basename(p).startsWith('demo-')); /* 既有 css —
  demo 家族样式只住 css/demo-*.css(它由宿主启动注入, 不在既有 css 的「零 demo 类名」
  判据内; 蓝本 §6.2 Z4 原文「既有 css(css/style.css、css/touch.css)」) */
const demoJsFiles = jsFiles.filter((p) => path.basename(p).startsWith('demo-'));
const mainlineJsFiles = jsFiles.filter((p) => !path.basename(p).startsWith('demo-'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const readSrc = (p) => fs.readFileSync(p, 'utf8');

/* ---------- Z1: 默认装载序零 demo 文件 ---------- */

function listScriptSrcs(src) {
  /* 与 boot.test.js 同款解析; 按文件名判(basename), 平铺与子目录两种落位都拦 */
  return [...src.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
}
function demoScriptHits(srcs) {
  return srcs.filter((s) => path.basename(s).startsWith('demo-'));
}
function assertLoadOrderClean(src) {
  assert.strictEqual(demoScriptHits(listScriptSrcs(src)).length, 0,
      'index.html 默认装载序不含 demo 文件(按文件名判)');
}

test('Z1: index.html 默认装载序零 demo 文件 — 自证: 合成坏例报出恰 1 条且必红', () => {
  assert.ok(listScriptSrcs(html).length >= 100, '脚本清单解析正常(>100 条), 空集 = 解析器失灵');
  assertLoadOrderClean(html);
  /* 有牙自证: 同一解析 + 断言函数喂合成坏例(在 js/main.js 之前插了 demo 脚本) */
  const bad = '<script src="js/config.js" defer></script>\n' +
      '<script src="js/demo-host.js" defer></script>\n' +
      '<script src="js/main.js" defer></script>';
  assert.strictEqual(demoScriptHits(listScriptSrcs(bad)).length, 1,
      '自证: 合成坏例应报出恰 1 条 demo 脚本');
  assert.throws(() => assertLoadOrderClean(bad), assert.AssertionError,
      '自证: 断言函数对合成坏例必红(AssertionError)');
});

/* ---------- Z2: demo 顶层名全前缀 + 主线零引用 ---------- */

/* 行首顶层声明(共享词法环境的顶层绑定按本仓格式惯例在行首; 一行多声明的
   逗号连写不在此列 — demo 文件写一行一个顶层声明, eslint 重名检查在装载
   前兜底)。IIFE 形态 `const NAME = (()=>{...})()` 同样命中。 */
const TOP_DECL_RE = /^(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/;
function topLevelNames(src) {
  return src.split('\n')
      .map((l) => {
        const m = TOP_DECL_RE.exec(l);
        return m ? m[1] : null;
      })
      .filter(Boolean);
}
function assertDemoPrefix(demoSources) {
  for (const {file, src} of demoSources) {
    const bad = topLevelNames(src).filter((n) => !/^demo/i.test(n));
    assert.strictEqual(bad.length, 0,
        file + ' 的顶层声明必须全部以 demo 开头(不分大小写; 经典脚本共享词法环境, ' +
        '顶层名撞了就是装载期 SyntaxError — 前缀即命名空间)' + ' 实 ' + bad.length);
  }
}
function assertMainlineZeroDemoNames(demoNames, mainlineSources) {
  for (const {file, src} of mainlineSources) {
    for (const n of demoNames) {
      assert.ok(!(new RegExp('\\b' + n + '\\b')).test(src),
          file + ' 出现 demo 顶层名 ' + n + ' — 主线零引用 demo 顶层名(不变量 I9, 依赖方向单向)');
    }
  }
}

test('Z2: demo 顶层名全前缀 + 主线零引用 demo 顶层名 — 自证: 合成坏例必红', () => {
  /* 真源: W2-00 时 demoJsFiles 为空, 两条断言空转; 文件一出现即真拦 */
  const demoSources = demoJsFiles.map((p) => ({file: p, src: readSrc(p)}));
  assertDemoPrefix(demoSources);
  const names = [];
  for (const {src} of demoSources) names.push(...topLevelNames(src));
  const mainlineSources = [
    {file: 'index.html', src: html},
    ...mainlineJsFiles.map((p) => ({file: p, src: readSrc(p)})),
    ...cssFiles.map((p) => ({file: p, src: readSrc(p)})),
    {file: 'server.js', src: readSrc(path.join(ROOT, 'server.js'))},
  ];
  assert.ok(mainlineSources.length > 100, '主线清单非空(' + mainlineSources.length +
      ' 份源文本), 空集 = 守门静默失效');
  assertMainlineZeroDemoNames([...new Set(names)], mainlineSources);
  /* 有牙自证: 前缀规则与主线零引用两个断言函数各喂一个合成坏例 */
  assert.throws(() => assertDemoPrefix([{file: 'js/demo-fake.js', src: 'const handler = 1;\n'}]),
      assert.AssertionError, '自证: 前缀规则对无 demo 前缀的顶层名必红');
  assert.throws(() => assertMainlineZeroDemoNames(['DemoHost'],
      [{file: 'js/main.js', src: 'const x = DemoHost;\n'}]),
  assert.AssertionError, '自证: 主线零引用对含 DemoHost 的源串必红');
});

/* ---------- Z3: 主线零 demo 路径字面量 ---------- */

const DEMO_PATH_RE = /[A-Za-z0-9_./-]*demo-[A-Za-z0-9_./-]*\.(?:js|css)/g;
function assertMainlineZeroDemoPaths(mainlineSources) {
  for (const {file, src, exemptLine} of mainlineSources) {
    src.split('\n').forEach((line, i) => {
      const m = line.match(DEMO_PATH_RE);
      if (!m) return;
      const exempt = exemptLine && line.includes('WT_DEMO_SRC');
      assert.ok(exempt,
          file + ':' + (i + 1) + ' 出现 demo 路径字面量 ' + m.join(', ') +
          ' — 主线零 demo 路径引用(唯一豁免: js/config.js 的 WT_DEMO_SRC 定义行)');
    });
  }
}

test('Z3: 主线零 demo 路径字面量(豁免 js/config.js 的 WT_DEMO_SRC 定义行) — 自证: 合成坏例必红', () => {
  const mainlineSources = [
    {file: 'index.html', src: html},
    ...mainlineJsFiles.map((p) => ({
      file: p, src: readSrc(p),
      exemptLine: rel(p) === 'js/config.js',
    })),
    ...cssFiles.map((p) => ({file: p, src: readSrc(p)})),
    {file: 'server.js', src: readSrc(path.join(ROOT, 'server.js'))},
  ];
  assertMainlineZeroDemoPaths(mainlineSources);
  /* 有牙自证: 合成一份含 demo 路径字面量的主线源串必红; 豁免行必须带 WT_DEMO_SRC 字样 */
  assert.throws(() => assertMainlineZeroDemoPaths(
      [{file: 'js/main.js', src: 'loadScript(\'js/demo-host.js\');\n'}]),
  assert.AssertionError, '自证: demo 路径字面量在非豁免文件必红');
  assert.throws(() => assertMainlineZeroDemoPaths(
      [{file: 'js/config.js', src: 'const x = \'js/demo-host.js\';\n', exemptLine: true}]),
  assert.AssertionError, '自证: config.js 里不带 WT_DEMO_SRC 字样的行不豁免');
  assert.doesNotThrow(() => assertMainlineZeroDemoPaths(
      [{file: 'js/config.js', src: 'const WT_DEMO_SRC = WT_DEMO ? \'js/demo-host.js\' : \'\';\n',
        exemptLine: true}]),
  '自证: config.js 的 WT_DEMO_SRC 定义行按设计豁免');
});

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

/* ---------- Z4: 既有 css 零 demo 类名 / 零 #demo id ---------- */

/* 白名单豁免: css/focus.css 的 .f-flanker-row.demo-ok(flanker 训练营既有类名,
   「演示通过」语义, 先于本票存在)与本票 demo 家族无关 — 精确名单豁免一个名,
   其余 demo- 前缀类名照拦(蓝本 §6.2 Z4 取证时未收录此既有命中, 按现状修正,
   裁定记入验收记录)。 */
const CSS_CLASS_EXEMPT = ['demo-ok'];
function assertCssClean(src, file) {
  const classes = [...src.matchAll(/\.((?:demo)-[A-Za-z0-9_-]+)/g)].map((m) => m[1]);
  const bad = classes.filter((c) => !CSS_CLASS_EXEMPT.includes(c));
  assert.strictEqual(bad.length, 0,
      file + ' 出现 .demo- 类名 ' + bad.join(', ') +
      ' — 既有 css 零 demo 类名(Z4, 豁免表外; demo 样式只住 css/demo-host.css)' + ' 实 ' + bad.length);
  assert.ok(!/#demo[A-Za-z0-9_-]/.test(src),
      file + ' 出现 #demo 开头 id — 既有 css 零 demo id(Z4)');
}

test('Z4: 既有 css 零 demo- 类名零 #demo id — 自证: 合成坏例必红', () => {
  assert.ok(cssFiles.length >= 2, 'css 文件清单非空( style/focus/touch 至少两件)');
  for (const p of cssFiles) assertCssClean(readSrc(p), rel(p));
  assert.throws(() => assertCssClean('.demo-row { color: #fff; }\n', 'css/fake.css'),
      assert.AssertionError, '自证: 合成 .demo-row 类名必红');
  assert.throws(() => assertCssClean('#demoChrome { top: 0; }\n', 'css/fake.css'),
      assert.AssertionError, '自证: 合成 #demo id 必红');
  assert.doesNotThrow(() => assertCssClean('.f-flanker-row.demo-ok { color: #fff; }\n', 'css/fake.css'),
      '自证: 豁免名单内的既有类名不红');
  assert.deepStrictEqual(CSS_CLASS_EXEMPT, ['demo-ok'],
      '自证哨兵: 豁免表应有且只有 flanker 的 demo-ok — 表被清空会误伤既有代码, 被扩滥会放走 demo 类名');
});

/* ---------- Z5: demo 源文本键扫(不变量 I10, 含注释) ---------- */

const STORAGE_AP_NAMES = ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'fetch('];
function assertNoStorageApis(src, file) {
  for (const bad of STORAGE_AP_NAMES) {
    assert.ok(!src.includes(bad),
        file + ' 出现存储 API 名 ' + JSON.stringify(bad) +
        ' — demo 源文本零存储面(不变量 I10, 含注释; 体验馆同款口径)');
  }
}

test('Z5: demo 源文本键扫 — 零存储 API 名(含注释) — 自证: 合成坏例必红', () => {
  /* 真源: W2-00 时 demoJsFiles 为空, 断言空转; 文件一出现即真拦 */
  for (const p of demoJsFiles) assertNoStorageApis(readSrc(p), rel(p));
  assert.throws(() => assertNoStorageApis('const x = localStorage.getItem;\n', 'js/demo-fake.js'),
      assert.AssertionError, '自证: 合成含 localStorage 的源串必红');
  assert.throws(() => assertNoStorageApis('const r = fetch(\'/id\');\n', 'js/demo-fake.js'),
      assert.AssertionError, '自证: 合成含 fetch( 的源串必红');
  /* 自证哨兵: 存储名清单本身非空 — 清单被清空时键扫就没了牙 */
  assert.ok(STORAGE_AP_NAMES.length >= 5, '键扫名单应有 5 个存储面名');
});
