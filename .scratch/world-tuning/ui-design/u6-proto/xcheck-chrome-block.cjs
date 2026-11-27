#!/usr/bin/env node
'use strict';
/* ============================================================
   U6 口径核对（设计工具 · 只读源码 · 非交付物）
   ------------------------------------------------------------
   问什么：同一段同步建场，在**真实浏览器**里到底把主线程占多久——本仓的性能读数
   （T7 钉测 / architect 拆解 / probe-u6-block.cjs）全是 Node vm 口径，而 vm 上下文里
   全局取数慢约两个数量级（xcheck-vm-speed.cjs / vmtest 实测），不能直接当「孩子卡多久」。
   怎么量：自带只读静态服务（根 = 源目录；/id 与 /progress GET 回内存桩，不落盘），
   headless Chrome 走 http ⇒ 网格化走真 Worker（与平板经局域网服务进游戏同路径）。
   页内用 performance.now() 包住每次调用；另记每次切图后「铺满队列清空」的墙钟。
   口径：headless Chrome + swiftshader 软渲，dpr 1，桌面态；开发机单轮；iPad 五代零实测。
   用法：node xcheck-chrome-block.cjs <源目录> [档位=480] [输出文件]
   ============================================================ */
const {spawn} = require('child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const srcDir = process.argv[2];
const size = parseInt(process.argv[3] || '480', 10);
const outFile = process.argv[4] || '';
if (!srcDir) { console.error('用法: node xcheck-chrome-block.cjs <源目录> [档位] [输出文件]'); process.exit(2); }
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 18500 + Math.floor(Math.random() * 900);
const DEVPORT = 29500 + Math.floor(Math.random() * 900);
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'u6-xcheck-'));
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.m4a': 'audio/mp4', '.svg': 'image/svg+xml'};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const send = (code, body, type) => { res.writeHead(code, {'Content-Type': type || 'text/plain', 'Cache-Control': 'no-store'}); res.end(body); };
  if (p === '/id') return send(200, JSON.stringify({id: 'u6-xcheck'}), 'application/json');
  if (p === '/progress') return send(200, '{}', 'application/json');
  if (p === '/ping') return send(200, 'ok');
  const file = path.normalize(path.join(srcDir, p === '/' ? 'index.html' : p));
  if (!file.startsWith(path.normalize(srcDir) + path.sep)) return send(403, '403');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(404, '404');
    res.writeHead(200, {'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'});
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});

let ws = null; let seq = 0; const pending = new Map(); const events = [];
const send = (method, params) => new Promise((res, rej) => { const id = ++seq; pending.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}})); });
const waitEvent = (name, ms) => new Promise((res, rej) => { events.push({name, res, rej}); setTimeout(() => rej(new Error('等事件超时: ' + name)), ms || 120000); });

const PAGE_SCRIPT = `(async () => {
  const T = (f) => { const a = performance.now(); f(); return Math.round((performance.now() - a) * 10) / 10; };
  /* fill：铺满墙钟。near4 = 离玩家 4 区块内（雾近端 90 格以内一圈）全部挂载的用时，-1 = 没等到 */
  const fill = () => new Promise((res) => { const a = performance.now();
    const need = []; const px = Math.floor(pos.x / 16); const pz = Math.floor(pos.z / 16);
    for (let cx = 0; cx < NCX; cx++) for (let cz = 0; cz < NCZ; cz++) { const d = Math.max(Math.abs(cx - px), Math.abs(cz - pz)); if (d <= 4) need.push(chunkKey(cx, cz)); }
    let t4 = -1;
    const tick = () => { const now = performance.now() - a;
      if (t4 < 0 && need.every((k) => chunkMeshes.has(k) && !inFlight.has(k) && !fillQueued.has(k) && !remeshQueued.has(k))) t4 = Math.round(now);
      if (fillQueue.length === 0 && inFlight.size === 0) res({near4: t4, all: Math.round(now), need: need.length}); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); });
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const out = {wt: WT_SIZE, chunks: NCX * NCZ, worker: !!meshWorker, ua: navigator.userAgent,
    nav: {responseEnd: Math.round(nav.responseEnd || 0), dcl: Math.round(nav.domContentLoadedEventEnd || 0), load: Math.round(nav.loadEventEnd || 0)}};
  out.initArenaRe = T(() => switchMode('arena'));
  await fill();
  out.modes = {};
  for (const id of ['build', 'tank', 'adventure', 'showroom', 'focus', 'math', 'robot']) {
    const block = T(() => switchMode(id)); const f = await fill(); out.modes[id] = {block, fill: f};
    switchMode('arena'); await fill();
  }
  switchMode('adventure'); showPage('adventure'); await fill();
  const A = AdventureMode.adv;
  const seq = [
    ['home>desert', () => A.advSetMap('desert')], ['desert>home', () => A.advSetMap('home')],
    ['home>snow', () => A.advSetMap('snow')], ['snow>swamp', () => A.advSetMap('swamp')], ['swamp>home', () => A.advSetMap('home')],
    ['home>nether', () => A.advSetDim('nether')], ['nether>overworld', () => A.advSetDim('overworld')],
    ['home>town', () => A.advSetDim('town')], ['town>overworld', () => A.advSetDim('overworld')],
    ['home>den', () => A.advSetDim('den')], ['den>overworld', () => A.advSetDim('overworld')],
    ['reload(rite)', () => advOverworldReload()],
  ];
  out.adv = {};
  for (const [name, f] of seq) { const block = T(f); const fl = await fill(); out.adv[name] = {block, fill: fl}; }
  /* 近圈铺好用时：见 fill() 的 near4 */
  out['desert>home (二次)'] = {block: T(() => A.advSetMap('home')), fill: await fill()};
  out.err = !!document.getElementById('runtimeErr');
  return out;
})()`;

(async () => {
  await new Promise((res) => server.listen(PORT, '127.0.0.1', res));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + DEVPORT, '--user-data-dir=' + udd,
    '--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--hide-scrollbars',
    '--window-size=1024,768', 'about:blank'], {stdio: 'ignore'});
  try {
    let ver = null;
    for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch('http://127.0.0.1:' + DEVPORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    if (!ver) throw new Error('Chrome 调试口没起来');
    const list = await (await fetch('http://127.0.0.1:' + DEVPORT + '/json/list')).json();
    const page = list.find((t) => t.type === 'page');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pending.has(d.id)) { const q = pending.get(d.id); pending.delete(d.id); if (d.error) q.rej(new Error(d.error.message)); else q.res(d.result); }
      else if (d.method) { for (let i = 0; i < events.length; i++) { if (events[i].name === d.method) { const e = events.splice(i, 1)[0]; e.res(d.params); break; } } }
    };
    await send('Page.enable'); await send('Runtime.enable');
    /* 不等 load（音频预载等子资源会拖住 load 事件）：init 在 main.js 顶层就跑，轮询 initDone */
    const loaded = waitEvent('Page.loadEventFired', 6000);
    loaded.catch(() => {});
    await send('Page.navigate', {url: 'http://127.0.0.1:' + PORT + '/index.html?wtSize=' + size});
    await loaded.catch(() => {});
    for (let i = 0; i < 300; i++) {
      let v = false;
      try {
        const r = await send('Runtime.evaluate', {expression: 'typeof initDone !== "undefined" && initDone === true', returnByValue: true});
        v = !!r.result.value;
      } catch (e) { /* 执行上下文还没就绪 */ }
      if (v) break;
      await sleep(100);
    }
    const r = await send('Runtime.evaluate', {expression: PAGE_SCRIPT, awaitPromise: true, returnByValue: true}, undefined);
    if (r.exceptionDetails) throw new Error('页内脚本异常: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
    const out = r.result.value;
    const L = [];
    L.push('U6 口径核对 · 真实浏览器里的同步块时长（http ⇒ 真 Worker 网格化）');
    L.push('源目录 ' + srcDir + ' · ?wtSize=' + size + ' · ' + new Date().toISOString());
    L.push('口径：headless Chrome + swiftshader 软渲，dpr 1，桌面态；开发机单轮；iPad 五代零实测。UA ' + out.ua);
    L.push('环境 WT_SIZE=' + out.wt + ' 区块 ' + out.chunks + ' Worker=' + out.worker + ' 运行期报错条=' + out.err);
    L.push('启动（导航计时，相对导航起点 ms）：响应结束 ' + out.nav.responseEnd + ' · DOMContentLoaded（defer 脚本与 init 跑完）' + out.nav.dcl + ' · load ' + out.nav.load);
    L.push('');
    L.push('模式进入（主菜单态 = 竞技场背景出发；block = switchMode 同步块 ms；fill = 其后铺满队列清空的墙钟 ms）');
    L.push('  竞技场重进 switchMode(arena)        block ' + out.initArenaRe);
    for (const id of Object.keys(out.modes)) L.push('  → ' + id.padEnd(10) + ' block ' + String(out.modes[id].block).padStart(8) + '   fill 近圈 ' + String(out.modes[id].fill.near4).padStart(6) + ' / 全图 ' + String(out.modes[id].fill.all).padStart(6) + '  (近圈 ' + out.modes[id].fill.need + ' 块)');
    L.push('');
    L.push('探险切图 / 切界 / 同图重建（站家园图起）');
    for (const k of Object.keys(out.adv)) L.push('  ' + k.padEnd(18) + ' block ' + String(out.adv[k].block).padStart(8) + '   fill 近圈 ' + String(out.adv[k].fill.near4).padStart(6) + ' / 全图 ' + String(out.adv[k].fill.all).padStart(6));
    L.push('  desert>home (二次)  block ' + out['desert>home (二次)'].block + '   fill 近圈 ' + out['desert>home (二次)'].fill.near4 + ' / 全图 ' + out['desert>home (二次)'].fill.all);
    L.push('');
    L.push('近圈铺好（离玩家 4 区块内全部挂载）/ 全图挂载，单位 ms：见上表 fill 列的 near4 / all');
    L.push('');
    L.push('JSON ' + JSON.stringify(out));
    const text = L.join('\n') + '\n';
    if (outFile) fs.writeFileSync(outFile, text, 'utf8');
    console.log(text);
  } catch (e) {
    console.error('FAIL ' + (e && e.message));
    process.exitCode = 1;
  } finally {
    try { ws && ws.close(); } catch (e) {}
    chrome.kill();
    server.close();
  }
})();
