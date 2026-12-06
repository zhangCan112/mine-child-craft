#!/usr/bin/env node
'use strict';
/* U6 原型自检（设计工具 · 只读 · 非交付物）：无头 Chrome 经 CDP 打开 po.html（file://，与 PO 双击打开同口径），
   按配置矩阵在关键时刻截图到 out/po-shots/。
   用法：node shoot-po.cjs [过滤子串]
   口径与坑（留给复核的人）：
   ① Page.navigate 只改片段（#）是同文档跳转、不重载——每次导航必须换查询串；
   ② 忙等（占住主线程）期间 Page.captureScreenshot 不返回，要等阻塞结束才拍到——所以「等待期画面」一律用
      原型的 hold 参数（过渡页全显后、进阻塞前定格 2.5 秒）来截，不在忙等里截；忙等期间的真实动效取证另见 shoot-po-headed.cjs；
   ③ 截图按开场缓存的舞台矩形裁切（setDeviceMetricsOverride 之后矩形不变）。 */
const {spawn} = require('child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIR = __dirname;
const OUT = path.join(DIR, 'out', 'po-shots');
const PAGE = 'file:///' + path.join(DIR, 'po.html').replace(/\\/g, '/');
const filter = process.argv[2] || '';
const PORT = 30500 + Math.floor(Math.random() * 900);
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'u6-po-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null; let seq = 0; const pending = new Map(); const errors = []; let navSeq = 0; let RECT = null; let VIEW = null;
const send = (method, params) => new Promise((res, rej) => { const id = ++seq; pending.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}})); });
const ev = (expression) => send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true})
  .then((r) => (r.exceptionDetails ? ('EXC ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description)) : r.result.value));

async function open(url, w, h) {
  VIEW = {x: 0, y: 0, width: w, height: h};
  await send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false});
  await send('Page.navigate', {url: url.replace('#', '?r=' + (++navSeq) + '#')});
  await sleep(600);
  for (let i = 0; i < 40; i++) {
    const ok = await ev(`(() => document.readyState === 'complete' && getComputedStyle(document.getElementById('before')).backgroundImage !== 'none')()`);
    if (ok) break; await sleep(150);
  }
  await sleep(350);
  RECT = JSON.parse(await ev(`JSON.stringify(document.getElementById('stage').getBoundingClientRect())`));
  const info = JSON.parse(await ev(`JSON.stringify({sc: document.querySelector('#scRow .btn.on').textContent, st: document.querySelector('#stRow .btn.on').textContent,
    w: document.querySelector('#wRow .btn.on').textContent, vh: innerHeight, bottom: document.getElementById('stage').getBoundingClientRect().bottom})`));
  console.log('  open ' + w + 'x' + h + ' · ' + info.sc + ' · ' + info.st + ' · ' + info.w + ' · stage ' + Math.round(RECT.width) + 'x' + Math.round(RECT.height) +
      ' bottom ' + Math.round(info.bottom) + '/' + info.vh + (info.bottom > info.vh ? '  ← 超出首屏' : '  ✓'));
}
async function capture(rect) { const r = await send('Page.captureScreenshot', {format: 'png', clip: {x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1}}); return Buffer.from(r.data, 'base64'); }
const shot = async (name, full) => fs.writeFileSync(path.join(OUT, name + '.png'), await capture(full ? VIEW : RECT));
const hash = (o) => '#' + Object.keys(o).map((k) => k + '=' + o[k]).join('&');
const HOT = 'document.getElementById(\'hot\')';
const press = () => ev(HOT + ".dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true})); 'ok'");
const click = () => ev(HOT + ".click(); 'ok'");
const now = () => ev("document.getElementById('playNow').click(); 'ok'");
const read = () => ev("document.getElementById('read').textContent + ' | ' + document.getElementById('clock').textContent");

async function run(name, o, w, h, plan) {
  if (filter && name.indexOf(filter) < 0) return;
  await open(PAGE + hash(o), w, h);
  await plan();
  console.log('done ' + name);
}
const H = 2500; /* 定格毫秒：过渡页全显以后、进阻塞之前 */
const plans = {
  'a-enter-B': () => run('a-enter-B', {sc: 0, st: 'B', w: 1, hold: H}, 1024, 768, async () => {
    await shot('a-enter-B-0-start');
    await press(); await sleep(300); await shot('a-enter-B-1-press');
    const t = Date.now(); await click();
    await sleep(1000); await shot('a-enter-B-2-wait');
    const untilBlock = t + H + 1040 - Date.now(); if (untilBlock > 0) await sleep(untilBlock);
    await sleep(420); await shot('a-enter-B-3-peelMid');
    await sleep(480); await shot('a-enter-B-4-peelLate');
    await sleep(1700); await shot('a-enter-B-5-final');
    console.log('  ' + await read());
  }),
  'b-enter-A': () => run('b-enter-A', {sc: 0, st: 'A', w: 1, hold: H}, 1024, 768, async () => {
    await press(); await sleep(300); await shot('b-enter-A-1-press');
    await click(); await sleep(1000); await shot('b-enter-A-2-wait');
    await sleep(H + 2600);
  }),
  'c-enter-C': () => run('c-enter-C', {sc: 0, st: 'C', w: 1, hold: H}, 1024, 768, async () => {
    await press(); await sleep(300); await shot('c-enter-C-1-press');
    await click(); await sleep(1000); await shot('c-enter-C-2-wait');
    await sleep(H + 2600); await shot('c-enter-C-5-final');
  }),
  'd-edge-B': () => run('d-edge-B', {sc: 1, st: 'B', w: 1, hold: H}, 1024, 768, async () => {
    await shot('d-edge-B-0-start');
    await click(); await sleep(250); await shot('d-edge-B-1-veilIn');
    await sleep(800); await shot('d-edge-B-2-wait');
    await sleep(H + 2700); await shot('d-edge-B-5-final');
    console.log('  ' + await read());
  }),
  'e-gate-B-bar': () => run('e-gate-B-bar', {sc: 2, st: 'B', w: 1, hold: H, bar: 1}, 1024, 768, async () => {
    await click(); await sleep(1050); await shot('e-gate-B-bar-2-wait');
    await sleep(H + 2600);
  }),
  'f-gate-B': () => run('f-gate-B', {sc: 2, st: 'B', w: 1, hold: H}, 1024, 768, async () => {
    await shot('f-gate-B-0-start');
    const t = Date.now(); await click();
    await sleep(1050); await shot('f-gate-B-2-wait');
    const untilBlock = t + 430 + H + 1040 - Date.now(); if (untilBlock > 0) await sleep(untilBlock);
    await sleep(420); await shot('f-gate-B-3-peelMid');
    await sleep(2200); await shot('f-gate-B-5-final');
  }),
  'g-nether-B': () => run('g-nether-B', {sc: 3, st: 'B', w: 1, hold: H}, 1024, 768, async () => {
    await press(); await sleep(300); await shot('g-nether-B-1-press');
    await click(); await sleep(1000); await shot('g-nether-B-2-wait');
    await sleep(H + 2600); await shot('g-nether-B-5-final');
  }),
  'h-now-bare': () => run('h-now-bare', {sc: 0, st: 'B', w: 3}, 1024, 768, async () => {
    await sleep(400); await now(); await sleep(600); await shot('h-now-bare-final');
    console.log('  ' + await read());
  }),
  'i-now-veil': () => run('i-now-veil', {sc: 2, st: 'B', w: 3}, 1024, 768, async () => {
    await now(); await sleep(600); await shot('i-now-veil-final');
    console.log('  ' + await read());
  }),
  'j-pad-enter-B': () => run('j-pad-enter-B', {sc: 0, st: 'B', w: 1, hold: H}, 768, 1024, async () => {
    await shot('j-pad-0-page', true);
    await press(); await sleep(300); await shot('j-pad-enter-B-1-press');
    await click(); await sleep(1000); await shot('j-pad-enter-B-2-wait');
    await sleep(H + 2600); await shot('j-pad-enter-B-5-final');
  }),
  'k-pad-gate-B': () => run('k-pad-gate-B', {sc: 2, st: 'B', w: 1, hold: H}, 768, 1024, async () => {
    await shot('k-pad-0-page', true);
    await click(); await sleep(1050); await shot('k-pad-gate-B-2-wait');
    await sleep(H + 2600);
  }),
  'l-page-1024': () => run('l-page-1024', {sc: 0, st: 'B', w: 1}, 1024, 768, async () => { await sleep(300); await shot('l-page-1024', true); }),
  'm-page-1366': () => run('m-page-1366', {sc: 0, st: 'B', w: 1}, 1366, 900, async () => { await sleep(300); await shot('m-page-1366', true); }),
};

(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + udd, '--disable-gpu',
    '--hide-scrollbars', '--window-size=1400,1000', '--allow-file-access-from-files', 'about:blank'], {stdio: 'ignore'});
  try {
    let ver = null;
    for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { const q = pending.get(d.id); pending.delete(d.id); if (d.error) q.rej(new Error(d.error.message)); else q.res(d.result); }
      else if (d.method === 'Runtime.exceptionThrown') errors.push('page exception: ' + (d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text));
      else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push('log: ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
    };
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    for (const k of Object.keys(plans)) await plans[k]();
    console.log(errors.length ? 'ISSUES:\n  ' + errors.join('\n  ') : 'no page errors');
  } catch (e) { console.error('FAIL ' + (e && e.stack || e)); process.exitCode = 1; }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); }
})();
