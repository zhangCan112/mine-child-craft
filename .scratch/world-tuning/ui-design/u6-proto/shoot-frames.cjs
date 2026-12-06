#!/usr/bin/env node
'use strict';
/* ============================================================
   U6 原型取景助手（设计工具 · 只读源码 · 非交付物）
   ------------------------------------------------------------
   做什么：用 headless Chrome + CDP 从真实构建里截三帧，给 u6-proto/po.html 当
   「遮罩后面本来是什么画面」的真实底图（主菜单 / 探险模式页 / 探险家园图游戏内），
   再顺手取两样原型要用的真件：加载屏标题的像素草方块 dataURL、#splash 的计算样式。
   不改仓库任何文件；截图落在本目录 out/。
   用法：node shoot-frames.cjs <源目录(含 index.html 的检出)> [宽] [高]
   口径：headless Chrome + swiftshader 软渲，dpr 1，桌面态（无触控件）；不是 iPad 实拍。
   ============================================================ */
const {spawn} = require('child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const srcDir = process.argv[2];
const W = parseInt(process.argv[3] || '1024', 10);
const H = parseInt(process.argv[4] || '768', 10);
if (!srcDir) { console.error('用法: node shoot-frames.cjs <源目录> [宽] [高]'); process.exit(2); }
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(__dirname, 'out');
const PORT = 9333 + Math.floor(Math.random() * 400);
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'u6-shoot-'));
fs.mkdirSync(OUT, {recursive: true});
const p = path.join(srcDir, 'index.html').replace(/\\/g, '/');
const url = 'file:///' + (p[1] === ':' ? p : p) + '?wtSize=480';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null;
let seq = 0;
const pending = new Map();
const events = [];
function send(method, params) {
  return new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, {res, rej});
    ws.send(JSON.stringify({id, method, params: params || {}}));
  });
}
function waitEvent(name, timeoutMs) {
  return new Promise((res, rej) => {
    events.push({name, res, rej});
    setTimeout(() => rej(new Error('等事件超时: ' + name)), timeoutMs || 60000);
  });
}

(async () => {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + udd,
    '--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars',
    '--allow-file-access-from-files', '--window-size=' + W + ',' + H, 'about:blank'], {stdio: 'ignore'});
  try {
    let ver = null;
    for (let i = 0; i < 50 && !ver; i++) {
      try { ver = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); }
    }
    if (!ver) throw new Error('Chrome 调试口没起来');
    const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    const page = list.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) {
        const q = pending.get(d.id); pending.delete(d.id);
        if (d.error) q.rej(new Error(d.error.message)); else q.res(d.result);
      } else if (d.method) {
        for (let i = 0; i < events.length; i++) {
          if (events[i].name === d.method) { const e = events.splice(i, 1)[0]; e.res(d.params); break; }
        }
      }
    };
    await send('Page.enable');
    await send('Runtime.enable');
    const ev = (expr) => send('Runtime.evaluate', {expression: expr, awaitPromise: true, returnByValue: true}).then((r) => r.result.value);
    const shot = async (name) => {
      const r = await send('Page.captureScreenshot', {format: 'png'});
      fs.writeFileSync(path.join(OUT, name), Buffer.from(r.data, 'base64'));
      return name;
    };
    const t0 = Date.now();
    const loaded = waitEvent('Page.loadEventFired', 180000);
    await send('Page.navigate', {url});
    await loaded;
    const tLoad = Date.now() - t0;
    for (let i = 0; i < 200; i++) {
      if (await ev('typeof initDone !== "undefined" && initDone === true')) break;
      await sleep(100);
    }
    const info = await ev(`(() => ({
      wt: WT_SIZE, chunks: NCX * NCZ, splash: !!document.getElementById('splash'),
      grass: (document.querySelector('.splash-logo .bi') || {}).src || null,
      splashCss: (() => { const e = document.getElementById('splash'); if (!e) return null; const c = getComputedStyle(e);
        const af = getComputedStyle(e, '::after'); const lg = document.querySelector('.splash-logo'); const tip = document.querySelector('.splash-tip');
        const bar = document.querySelector('.splash-bar'); const fill = document.querySelector('.splash-fill');
        return {bg: c.backgroundImage, transition: c.transition, logoFont: lg ? getComputedStyle(lg).font : null, logoShadow: lg ? getComputedStyle(lg).textShadow : null,
          logoSize: lg ? lg.getBoundingClientRect().width + 'x' + lg.getBoundingClientRect().height : null,
          logoImg: lg && lg.querySelector('.bi') ? getComputedStyle(lg.querySelector('.bi')).width : null,
          tipFont: tip ? getComputedStyle(tip).font : null, tipOpacity: tip ? getComputedStyle(tip).opacity : null,
          tipText: tip ? tip.textContent : null, logoText: lg ? lg.textContent : null,
          afterH: af.height, afterBg: af.backgroundImage, barW: bar ? bar.getBoundingClientRect().width : null, barH: bar ? bar.getBoundingClientRect().height : null,
          barBorder: bar ? getComputedStyle(bar).border : null, barRadius: bar ? getComputedStyle(bar).borderRadius : null, barBg: bar ? getComputedStyle(bar).backgroundColor : null,
          fillBg: fill ? getComputedStyle(fill).backgroundImage : null, fillAnim: fill ? getComputedStyle(fill).animation : null,
          innerGap: getComputedStyle(document.querySelector('.splash-inner')).gap }; })(),
      bodyFont: getComputedStyle(document.body).fontFamily, dpr: devicePixelRatio, vw: innerWidth, vh: innerHeight,
      overlayZ: getComputedStyle(document.getElementById('overlay')).zIndex, splashZ: getComputedStyle(document.getElementById('splash')).zIndex,
    }))()`);
    fs.writeFileSync(path.join(OUT, 'splash-facts.json'), JSON.stringify({info, tLoad}, null, 1), 'utf8');
    /* 加载屏还在（init 起始挂 .done，600ms 后 remove）：此刻若还在就先截一张原样 */
    if (info.splash) await shot('frame-splash-fading.png');
    await sleep(2500); /* 等加载屏撤下 + 竞技场铺满 + 卡片入场 */
    await shot('frame-1-menu.png');
    /* 进探险模式（同步块：真实时长在这里量一次，headless swiftshader 口径） */
    const tAdv = await ev(`(() => { const a = performance.now(); switchMode('adventure'); showPage('adventure'); return performance.now() - a; })()`);
    await sleep(2500);
    await shot('frame-2-adventure-page.png');
    /* 游戏内第三人称（把菜单藏掉、开门让主循环推进 update） */
    const tGame = await ev(`(() => { const a = performance.now(); document.getElementById('overlay').style.display = 'none';
      touchPlaying = true; return performance.now() - a; })()`);
    await sleep(3000);
    await shot('frame-3-adventure-game.png');
    /* 切图后的到达视野：传回程门口径落位（与 advVeilArrive 走同一个 advMapArriveAt） */
    const advSpots = await ev(`(() => { const A = AdventureMode.adv; const out = {};
      const go = (name, f) => { const a = performance.now(); f(); out[name] = Math.round(performance.now() - a); };
      go('desert', () => A.advSetMap('desert')); return out; })()`);
    await sleep(6000);
    await shot('frame-4-desert-game.png');
    await ev(`AdventureMode.adv.advSetMap('snow')`);
    await sleep(6000);
    await shot('frame-5-snow-game.png');
    await ev(`AdventureMode.adv.advSetMap('home')`);
    await sleep(6000);
    await ev(`AdventureMode.adv.advSetDim('nether')`);
    await sleep(6000);
    await shot('frame-6-nether-game.png');
    const after = await ev(`(() => ({queue: fillQueue.length, inflight: inFlight.size, meshes: chunkMeshes.size, err: !!document.getElementById('runtimeErr')}))()`);
    fs.writeFileSync(path.join(OUT, 'frames-facts.json'), JSON.stringify({url, W, H, tLoad, tAdv, tGame, advSpots, after}, null, 1), 'utf8');
    console.log(JSON.stringify({tLoad, tAdv, tGame, advSpots, after, chunks: info.chunks, grassLen: info.grass ? info.grass.length : 0}));
  } catch (e) {
    console.error('FAIL ' + (e && e.message));
    process.exitCode = 1;
  } finally {
    try { ws && ws.close(); } catch (e) {}
    chrome.kill();
  }
})();
