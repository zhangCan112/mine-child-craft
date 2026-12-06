#!/usr/bin/env node
'use strict';
/* U6 原型取件（设计工具 · 只读源码 · 非交付物）：把游戏自己的贴图图集整张导出成 PNG，
   并记下几块常用方块在图集里的格号——给 u6-proto/po.html 的「方块往上飘」款当贴图，
   证明过渡页可以零新素材（贴图取自 js/texture-atlas.js 的程序化图集）。
   用法：node export-atlas.cjs <源目录> */
const {spawn} = require('child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const srcDir = process.argv[2];
if (!srcDir) { console.error('用法: node export-atlas.cjs <源目录>'); process.exit(2); }
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = path.join(__dirname, 'out');
const PORT = 30500 + Math.floor(Math.random() * 900);
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'u6-atlas-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const p = path.join(srcDir, 'index.html').replace(/\\/g, '/');
let ws = null; let seq = 0; const pending = new Map();
const send = (method, params) => new Promise((res, rej) => { const id = ++seq; pending.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}})); });
(async () => {
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + udd, '--disable-gpu',
    '--window-size=800,600', 'about:blank'], {stdio: 'ignore'});
  try {
    let ver = null;
    for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const q = pending.get(d.id); pending.delete(d.id); if (d.error) q.rej(new Error(d.error.message)); else q.res(d.result); } };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.navigate', {url: 'file:///' + p + '?wtSize=160'});
    for (let i = 0; i < 200; i++) {
      const r = await send('Runtime.evaluate', {expression: 'typeof initDone !== "undefined" && initDone === true', returnByValue: true});
      if (r.result.value) break; await sleep(100);
    }
    const r = await send('Runtime.evaluate', {returnByValue: true, expression: `(() => {
      const L = TextureAtlas.layout; const c = TextureAtlas.makeCanvas(document);
      const want = ['草方块', '泥土', '石头', '沙子', '雪块', '橡木原木', '橡木树叶', '圆石', '木板', '发光岩'];
      const tiles = {}; for (const k of Object.keys(BLOCKS)) { const b = BLOCKS[k]; if (b && b.name && want.indexOf(b.name) >= 0) tiles[b.name] = {id: +k, tile: L.tiles[+k]}; }
      return JSON.stringify({cols: L.cols, rows: L.rows, w: c.width, h: c.height, tiles, names: Object.keys(BLOCKS).filter((k) => BLOCKS[k] && BLOCKS[k].name).slice(0, 12).map((k) => k + ':' + BLOCKS[k].name), png: c.toDataURL('image/png')});
    })()`});
    const v = JSON.parse(r.result.value);
    fs.mkdirSync(OUT, {recursive: true});
    fs.writeFileSync(path.join(OUT, 'atlas.png'), Buffer.from(v.png.split(',')[1], 'base64'));
    delete v.png;
    fs.writeFileSync(path.join(OUT, 'atlas-facts.json'), JSON.stringify(v, null, 1), 'utf8');
    console.log(JSON.stringify(v));
  } catch (e) { console.error('FAIL ' + (e && e.message)); process.exitCode = 1; }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); }
})();
