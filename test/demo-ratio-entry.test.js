'use strict';
/* demo ① 方块比例三档(T-W2a)票专属零变化锁 — node --test (零依赖)
   运行: node --test test/demo-ratio-entry.test.js
   为什么存在: T-W2a 的丢弃式承诺「demo 专属文件不在默认装载序; 主线默认路径
   零可见零行为变化; 主线文件只允许 js/voxel.js 两行缝(collideExtra)与
   js/demo-host.js 清单一组」在本票内常驻执法(arch-tw2a-demo-ratio.md §10
   边界清单 + §11 W2a-00)。与 test/demo-entry.test.js(T-W2 票专属, Z1–Z5)
   的差别: 那是宿主家族的锁, 本文件是本票专属锁 — 两文件互不隶属, 宿主侧
   后续演化不动摇本票的锁。断言面:
   R1 index.html 默认装载序零 demo 文件(含 js/demo-ratio*, 按文件名判) +
      js/demo-ratio*(存在时)不入装载序 · R2 主线源文本零 demo-ratio 路径
      字面量与零 DemoRatio 前缀 / demoRatio 前缀顶层名引用(主线 = 非 demo- js +
      index.html + server.js + 既有 css; js/demo-ratio* 与 demo- 家族自身
      不在扫面 — 它们是 demo 家族文件, 引用只允许发生在 js/demo-host.js 的
      子项装载清单里)。
   形态: 绿 → 绿(零变化锁, 无红) — 每条断言函数都带「合成坏例必被拦」的
   有牙自证子断言(喂合成源串, 不写临时文件), 断言函数吃源文本字符串的
   纯函数, 文件读取在外层。 */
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
const cssFiles = walk(path.join(ROOT, 'css'), '.css');
const mainlineJsFiles = jsFiles.filter((p) => !path.basename(p).startsWith('demo-'));
const mainlineCssFiles = cssFiles.filter((p) => !path.basename(p).startsWith('demo-'));
const ratioJsFiles = jsFiles.filter((p) => /demo-ratio/.test(path.basename(p)));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const readSrc = (p) => fs.readFileSync(p, 'utf8');
function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

/* ---------- R1: 默认装载序零 demo 文件; js/demo-ratio* 不入装载序 ---------- */

function listScriptSrcs(src) {
  /* 与 boot.test.js / demo-entry.test.js 同款解析; 按文件名判, 平铺与子目录都拦 */
  return [...src.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
}
function demoScriptHits(srcs) {
  return srcs.filter((s) => path.basename(s).startsWith('demo-'));
}
function assertLoadOrderClean(src) {
  const hits = demoScriptHits(listScriptSrcs(src));
  assert.strictEqual(hits.length, 0,
      'index.html 默认装载序不含 demo 文件(T-W2a 丢弃式三点①: demo 专属文件不在默认装载序)' +
      ' 实 ' + hits.length);
}

test('R1: index.html 装载序零 demo 文件且零 demo-ratio — 自证: 合成坏例必红', () => {
  const srcs = listScriptSrcs(html);
  assert.ok(srcs.length >= 100, '脚本清单解析正常(>100 条), 空集 = 解析器失灵');
  assertLoadOrderClean(html);
  const ratioHits = srcs.filter((s) => s.includes('demo-ratio'));
  assert.strictEqual(ratioHits.length, 0,
      '装载序零 js/demo-ratio*(demo ① 专属文件不进 index.html; 引用只允许在 js/demo-host.js 清单)' +
      ' 实 ' + ratioHits.length);
  /* js/demo-ratio* 文件落盘后, 逐一核它确实不在装载序(真源断言, 落盘前空转) */
  for (const p of ratioJsFiles) {
    assert.ok(!srcs.includes('js/' + rel(p).replace(/^js[\\/]/, '')) &&
        !srcs.some((s) => path.basename(s) === path.basename(p)),
    rel(p) + ' 不在 index.html 装载序(丢弃式: 删 demo 文件即无痕)');
  }
  /* 有牙自证: 装载序里插了 demo-ratio 脚本的合成坏例, 断言函数必红 */
  const bad = '<script src="js/config.js" defer></script>\n' +
      '<script src="js/demo-ratio.js" defer></script>\n' +
      '<script src="js/main.js" defer></script>';
  assert.strictEqual(demoScriptHits(listScriptSrcs(bad)).length, 1,
      '自证: 合成坏例应报出恰 1 条 demo 脚本');
  assert.throws(() => assertLoadOrderClean(bad), assert.AssertionError,
      '自证: 断言函数对合成坏例必红(AssertionError)');
});

/* ---------- R2: 主线源文本零 demo-ratio 引用 ---------- */

function ratioRefHits(src) {
  /* 路径字面量与顶层名一起拦: 路径形如 js/demo-ratio-core.js / css/demo-ratio.css;
     顶层名形如 DemoRatioCore / DemoRatioLayout / demoRatioOverlay(共享词法环境,
     主线引用 demo 顶层名 = 依赖方向倒灌, 不变量 I9 同款口径) */
  const hits = [
    ...src.matchAll(/[A-Za-z0-9_./-]*demo-ratio[A-Za-z0-9_./-]*/gi),
    ...src.matchAll(/[Dd]emoRatio[A-Za-z0-9_]*/g),
  ].map((m) => m[0]);
  return [...new Set(hits)];
}
function assertMainlineZeroRatioRefs(sources) {
  for (const {file, src} of sources) {
    const hits = ratioRefHits(src);
    assert.strictEqual(hits.length, 0,
        file + ' 出现 demo-ratio 引用 ' + hits.join(', ') +
        ' — 主线零 demo-ratio 引用(T-W2a: demo 专属代码只住 demo 文件, ' +
        '主线唯一允许的接触面是 js/voxel.js 的 collideExtra 两行缝, 它不含本字面量)' + ' 实 ' + hits.length);
  }
}

test('R2: 主线源文本零 demo-ratio 路径字面量零 DemoRatio 顶层名 — 自证: 合成坏例必红', () => {
  const sources = [
    {file: 'index.html', src: html},
    ...mainlineJsFiles.map((p) => ({file: rel(p), src: readSrc(p)})),
    ...mainlineCssFiles.map((p) => ({file: rel(p), src: readSrc(p)})),
    {file: 'server.js', src: readSrc(path.join(ROOT, 'server.js'))},
  ];
  assert.ok(sources.length > 100, '主线清单非空(' + sources.length +
      ' 份源文本), 空集 = 守门静默失效');
  assertMainlineZeroRatioRefs(sources);
  /* 有牙自证: 三类合成坏例(路径 / 顶层名 / css)各红一次 */
  assert.throws(() => assertMainlineZeroRatioRefs(
      [{file: 'js/main.js', src: 'const x = \'js/demo-ratio-core.js\';\n'}]),
  assert.AssertionError, '自证: 主线含 demo-ratio 路径字面量必红');
  assert.throws(() => assertMainlineZeroRatioRefs(
      [{file: 'js/world.js', src: 'const g = DemoRatioMesh.quads;\n'}]),
  assert.AssertionError, '自证: 主线含 DemoRatio 顶层名必红');
  assert.throws(() => assertMainlineZeroRatioRefs(
      [{file: 'css/style.css', src: '.demo-ratio-veil { top: 0; }\n'}]),
  assert.AssertionError, '自证: 既有 css 含 demo-ratio 类名必红');
  /* 自证哨兵: 主线清单一侧确认扫面覆盖(非 demo js 文件数应远大于 1) */
  assert.ok(mainlineJsFiles.length > 80, '主线 js 扫面非空, 空集 = 守门静默失效');
});
