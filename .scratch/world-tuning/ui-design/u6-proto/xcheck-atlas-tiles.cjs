#!/usr/bin/env node
'use strict';
/* U6 口径核对（设计工具 · 只读 · 非交付物）：贴图图集的格号口径——layout.tiles[方块 id] 给出的格号，
   与「按 paintAll 像素按 0 基格号取平均色」目视认块，是不是同一格。顺带把本稿主角块要用的方块 id / 格号一次取齐。
   用法：node xcheck-atlas-tiles.cjs <源目录> */
const {spawn} = require('child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const srcDir = process.argv[2];
if (!srcDir) { console.error('用法: node xcheck-atlas-tiles.cjs <源目录>'); process.exit(2); }
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 30500 + Math.floor(Math.random() * 900);
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'u6-tiles-'));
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
      const px = TextureAtlas.paintAll().pixels; const L = TextureAtlas.layout;
      const avg = (i) => { const cx = (i % 16) * 16, cy = Math.floor(i / 16) * 16; let r = 0, g = 0, b = 0;
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = ((cy + y) * 256 + cx + x) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; }
        return [r, g, b].map((v) => Math.round(v / 256)); };
      const want = ['草地', '泥土', '石头', '圆石', '木板', '树叶', '沙子', '雪块', '发光岩', '煤矿石', '橡木原木'];
      const tiles = {}; for (const k of Object.keys(BLOCKS)) { const b = BLOCKS[k]; if (b && want.indexOf(b.name) >= 0) tiles[b.name] = {id: +k, tile: L.tiles[+k], atTile: avg(L.tiles[+k]), oneBelow: avg(L.tiles[+k] - 1)}; }
      const coal = Object.keys(BLOCKS).filter((k) => BLOCKS[k] && /煤/.test(BLOCKS[k].name)).map((k) => k + ':' + BLOCKS[k].name + ' tile=' + L.tiles[+k]);
      const row0 = []; for (let i = 0; i < 10; i++) row0.push(i + ':' + avg(i).join(','));
      const unused = L.tiles[0] + '|' + L.tiles[76];
      return JSON.stringify({tiles, coal, row0, count: TextureAtlas.count, t0: unused, hasFace: !!(BLOCKS[1] && (BLOCKS[1].top || BLOCKS[1].side))});
    })()`});
    console.log(r.result.value);
  } catch (e) { console.error('FAIL ' + (e && e.stack || e)); process.exitCode = 1; }
  finally { try { ws && ws.close(); } catch (e) {} chrome.kill(); }
})();
