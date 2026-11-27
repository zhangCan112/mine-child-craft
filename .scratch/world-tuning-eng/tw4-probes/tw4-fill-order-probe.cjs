#!/usr/bin/env node
'use strict';
/* ============================================================
   T-W4 拆解 v1.4 取证件 · 铺块排序（U6 稿 §5.2 票外发现）前后对照
   ------------------------------------------------------------
   问什么：切图 / 切界 / 模式进入之后，「脚下圈」（玩家所在区块 ±1，3×3 块——
   U6 稿揭幕闸等的那个圈）多久挂载；到达点所在区块在铺满队列里排第几。
   怎么量：自带只读静态服务（根 = 源目录；/id、/progress、/ping 打桩不落盘），
   headless Chrome 走 http ⇒ 网格化走真 Worker。两遍同序：
     甲遍（现网）：调完即量，源码零改动；
     乙遍（原型）：每次调用返回后，在页内把**未派发的** fillQueue 按当前位置重排
             ——等价于「传送 / 进场之后调一次重排函数」的参考做法（**不是仓库代码**）。
   口径：headless Chrome 158 + swiftshader 软渲，dpr 1，桌面态，开发机；iPad 5 零实测。
         轮间漂移约 ±5%，fill 数只当量级参考。
   用法：node tw4-fill-order-probe.cjs <源目录> [档位=480] [输出文件]
   重跑口径见 arch-tw4-v1.4-revision.md 附录。只读源码，不写仓库。
   ============================================================ */
const {spawn} = require('child_process');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const srcDir = process.argv[2];
const size = parseInt(process.argv[3] || '480', 10);
const outFile = process.argv[4] || '';
if (!srcDir) { console.error('用法: node tw4-fill-order-probe.cjs <源目录> [档位] [输出文件]'); process.exit(2); }
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 18500 + Math.floor(Math.random() * 900);
const DEVPORT = 29500 + Math.floor(Math.random() * 900);
const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'tw4-fillorder-'));
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.m4a': 'audio/mp4', '.svg': 'image/svg+xml'};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const send = (code, body, type) => { res.writeHead(code, {'Content-Type': type || 'text/plain', 'Cache-Control': 'no-store'}); res.end(body); };
  if (p === '/id') return send(200, JSON.stringify({id: 'tw4-fillorder'}), 'application/json');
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

let ws = null; let seq = 0; const pending = new Map();
const send = (method, params) => new Promise((res, rej) => { const id = ++seq; pending.set(id, {res, rej}); ws.send(JSON.stringify({id, method, params: params || {}})); });

const PAGE_SCRIPT = `(async () => {
  const T = (f) => { const a = performance.now(); f(); return Math.round((performance.now() - a) * 10) / 10; };
  const px = () => Math.floor(pos.x / 16); const pz = () => Math.floor(pos.z / 16);
  const need = (r) => { const out = []; for (let cx = 0; cx < NCX; cx++) for (let cz = 0; cz < NCZ; cz++) { if (Math.max(Math.abs(cx - px()), Math.abs(cz - pz())) <= r) out.push(chunkKey(cx, cz)); } return out; };
  const ok = (k) => chunkMeshes.has(k) && !inFlight.has(k) && !fillQueued.has(k) && !remeshQueued.has(k);
  /* near1 = 脚下圈 3×3 全部挂载的用时（U6 揭幕闸的读数）；near4 = 设计线探针的近圈口径（±4）；all = 队列清空 */
  const fill = () => new Promise((res) => { const a = performance.now(); const n1 = need(1); const n4 = need(4);
    let t1 = -1; let t4 = -1;
    const tick = () => { const now = performance.now() - a;
      if (t1 < 0 && n1.every(ok)) t1 = Math.round(now);
      if (t4 < 0 && n4.every(ok)) t4 = Math.round(now);
      if (fillQueue.length === 0 && inFlight.size === 0) res({near1: t1, near4: t4, all: Math.round(now)}); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); });
  const rank = () => { const k = chunkKey(px(), pz()); return {rank: fillQueue.findIndex((it) => it.k === k), len: fillQueue.length}; };
  /* 原型：把未派发的铺满队列按当前量距中心重排（提议的引擎函数的页内等价物） */
  const reorder = () => { for (const it of fillQueue) { const c = it.k.split(','); it.d = chunkDist(+c[0], +c[1]); } fillQueue.sort((a, b) => a.d - b.d); };
  const settle = async (name, f, proto) => { const from = [px(), pz()]; const block = T(f); if (proto) reorder();
    const r = rank(); const fl = await fill();
    return {name, block, from: from.join(','), to: px() + ',' + pz(), rank: r.rank, len: r.len, near1: fl.near1, near4: fl.near4, all: fl.all}; };
  const A = AdventureMode.adv;
  const ROUTES = [
    ['→ build', () => switchMode('build')], ['→ tank', () => switchMode('tank')],
    ['→ adventure', () => switchMode('adventure')], ['→ showroom', () => switchMode('showroom')],
  ];
  const ADV = [
    ['home>desert', () => A.advSetMap('desert')], ['desert>home', () => A.advSetMap('home')],
    ['home>snow', () => A.advSetMap('snow')], ['snow>swamp', () => A.advSetMap('swamp')], ['swamp>home', () => A.advSetMap('home')],
    ['home>nether', () => A.advSetDim('nether')], ['nether>overworld', () => A.advSetDim('overworld')],
    ['home>town', () => A.advSetDim('town')], ['town>overworld', () => A.advSetDim('overworld')],
    ['home>den', () => A.advSetDim('den')], ['den>overworld', () => A.advSetDim('overworld')],
    ['reload(rite)', () => advOverworldReload()],
  ];
  const pass = async (proto) => {
    const out = {modes: [], adv: []};
    switchMode('arena'); await fill();
    for (const [name, f] of ROUTES) { out.modes.push(await settle(name, f, proto)); switchMode('arena'); await fill(); }
    switchMode('adventure'); showPage('adventure'); await fill();
    advOverworldReload(); await fill(); /* 统一起点：家园图、档位落点、整图已挂载 */
    for (const [name, f] of ADV) out.adv.push(await settle(name, f, proto));
    return out;
  };
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const base = {wt: WT_SIZE, chunks: NCX * NCX, worker: !!meshWorker, dcl: Math.round(nav.domContentLoadedEventEnd || 0)};
  const a = await pass(false); const b = await pass(true);
  base.err = !!document.getElementById('runtimeErr');
  return Object.assign(base, {asIs: a, proto: b});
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
    };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.navigate', {url: 'http://127.0.0.1:' + PORT + '/index.html?wtSize=' + size});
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
    const row = (k, a, b) => k.padEnd(15) + ' block ' + String(a.block).padStart(7) +
      ' | 现网 名次 ' + String(a.rank).padStart(4) + '/' + String(a.len).padEnd(4) + ' 脚下圈 ' + String(a.near1).padStart(6) + ' 近圈4 ' + String(a.near4).padStart(6) + ' 全图 ' + String(a.all).padStart(6) +
      ' | 原型 名次 ' + String(b.rank).padStart(4) + ' 脚下圈 ' + String(b.near1).padStart(6) + ' 近圈4 ' + String(b.near4).padStart(6) + ' 全图 ' + String(b.all).padStart(6) +
      ' | ' + a.from + ' → ' + a.to;
    const L = [];
    L.push('T-W4 v1.4 取证 · 铺块排序前后对照（真实浏览器 · http ⇒ 真 Worker）');
    L.push('源目录 ' + srcDir + ' · ?wtSize=' + size + ' · ' + new Date().toISOString());
    L.push('口径：headless Chrome + swiftshader 软渲，dpr 1，桌面态；开发机；iPad 5 零实测。');
    L.push('环境 WT_SIZE=' + out.wt + ' 区块 ' + out.chunks + ' Worker=' + out.worker + ' DCL=' + out.dcl + 'ms 运行期报错条=' + out.err);
    L.push('读法：block = 同步段 ms；名次 = 调用返回瞬间到达点所在区块在 fillQueue 的下标 / 队列长度（未派发）；');
    L.push('      脚下圈 = 玩家所在区块 ±1（3×3）全部挂载的用时 ms；近圈4 = ±4（U6 稿 §1.3 的近圈口径）；全图 = 队列清空。');
    L.push('      原型 = 调用返回后页内重排未派发队列（不是仓库代码的读数）。「区块 (cx,cz) → (cx,cz)」= 调用前后玩家所在区块。');
    L.push('');
    L.push('模式进入（主菜单态 = 竞技场背景出发）');
    for (let i = 0; i < out.asIs.modes.length; i++) L.push('  ' + row(out.asIs.modes[i].name, out.asIs.modes[i], out.proto.modes[i]));
    L.push('');
    L.push('探险切图 / 切界 / 同图重建（统一起点：家园图 · reload 之后）');
    for (let i = 0; i < out.asIs.adv.length; i++) L.push('  ' + row(out.asIs.adv[i].name, out.asIs.adv[i], out.proto.adv[i]));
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
