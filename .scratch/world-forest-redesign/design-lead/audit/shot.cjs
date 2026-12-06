// shot.cjs — 设计线审查用截图驱动(CDP 零依赖, Node ≥22 全局 WebSocket)
// 连已启动的无头 Chrome(--remote-debugging-port), 进探险模式, 按机位表截图落盘。
// 用法: node shot.cjs <port> <url> <outDir> <poses.json> [width=1280] [height=720]
// poses.json: [{ name, x, y, z, yaw, pitch, dayTime?, noFog?, hideHud?, settle? }]
//   x/y/z 世界格坐标(玩家 pos); y 可写 "top" = 该 (x,z) 柱顶+1.6; "top+N"
//   yaw/pitch 弧度(pitch 正=抬头 负=低头); dayTime 见 world.applyDaylight 口径
//   noFog=true 仅本次截图临时关雾(审查俯瞰用); hideHud=true 隐藏 HUD/快捷栏
// 纪律: 只读游戏 + 传送/调时/关雾三类审查操作; 不改方块、不落盘到服务器。
const fs = require('fs');
const path = require('path');
const port = process.argv[2] || '9333';
const url = process.argv[3] || 'http://localhost:8081/';
const outDir = process.argv[4] || '.';
const posesPath = process.argv[5] || '';
const W = parseInt(process.argv[6] || '1280', 10);
const H = parseInt(process.argv[7] || '720', 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const poses = JSON.parse(fs.readFileSync(posesPath, 'utf8'));
  fs.mkdirSync(outDir, { recursive: true });
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let msgId = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = (e) => rej(new Error('ws ' + (e.message || 'err'))); });

  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || (r.exceptionDetails.text + ' @' + JSON.stringify(r.exceptionDetails.url) + ':' + r.exceptionDetails.lineNumber)) + ' :: ' + expr.slice(0, 300));
    return r.result && r.result.value;
  };
  const poll = async (expr, timeoutMs, label) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      let v = false;
      try { v = await ev(expr); } catch (e) { v = false; }
      if (v) return Date.now() - t0;
      await sleep(300);
    }
    throw new Error('poll timeout: ' + label);
  };
  const log = (...a) => console.log('[shot]', ...a);

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  log('navigate', url);
  await send('Page.navigate', { url });
  await sleep(1500);
  await poll(`typeof switchMode === 'function'`, 60000, 'boot');
  if (process.env.FRESH === '1') { /* 清档: 新玩家首印象(清 localStorage/IndexedDB/缓存后重载; 设备号随清, 服务器侧无档=纯新档) */
    await ev(`(async function(){ try { localStorage.clear(); } catch (e) {} try { const dbs = await indexedDB.databases(); for (const d of dbs) indexedDB.deleteDatabase(d.name); } catch (e) {} try { const ks = await caches.keys(); for (const k of ks) await caches.delete(k); } catch (e) {} try { const rs = await navigator.serviceWorker.getRegistrations(); for (const r of rs) await r.unregister(); } catch (e) {} return 'cleared'; })()`);
    log('storage cleared → reload for fresh world');
    await send('Page.navigate', { url });
    await sleep(1500);
  }
  const bootMs = await poll(`typeof switchMode === 'function' && typeof advTeleport === 'function' && typeof MODES !== 'undefined' && !!MODES.adventure && typeof fillQueue !== 'undefined'`, 60000, 'boot');
  log('boot ready in', bootMs, 'ms');

  // 进探险模式(=点「进入」但不请求指针锁), 隐藏所有页面/遮罩, 露出画布
  await ev(`(function(){ switchMode('adventure'); for (const k of Object.keys(pages)) pages[k].classList.remove('active'); overlay.style.display='none'; document.body.classList.remove('menu-open'); return true; })()`);
  const readyExpr = `fillQueue.length === 0 && remeshQueue.length === 0 && inFlight.size === 0 && chunkMeshes.size > 0`;
  const buildMs = await poll(readyExpr, 240000, 'world build');
  log('world built in', buildMs, 'ms; chunks=', await ev('chunkMeshes.size'));
  log('headless fps ≈', await ev(`new Promise(function(res){ var n=0; var t0=performance.now(); function f(){ n++; if (performance.now()-t0 < 2000) requestAnimationFrame(f); else res(Math.round(n/((performance.now()-t0)/1000))); } requestAnimationFrame(f); })`));
  await sleep(800);
  const err = await ev(`(function(){ const e = document.getElementById('runtimeErr'); return e ? e.textContent : ''; })()`);
  if (err) log('RUNTIME-ERR:', err);
  log('spawn info', await ev(`JSON.stringify({spawn: ADV_SPAWN, hut: ADV_HUT_C, pos: {x: pos.x, y: pos.y, z: pos.z}, dayTime: dayTime, worldSize: [WORLD_W, WORLD_D, WORLD_H]})`));

  // 柱顶查询助手(只读)
  await ev(`window.__topY = function(x, z){ x = Math.floor(x); z = Math.floor(z); for (let y = WORLD_H - 1; y >= 0; y--) { const id = getBlock(x, y, z); if (id !== 0 && !BLOCKS[id].liquid) return y; } return 0; }; window.__fog0 = scene.fog; true`);

  let camMode = 1; // CameraRig 默认第三人称背后(mode 1); fp:true 的机位切第一人称(0)
  for (const p of poses) {
    const wantMode = p.fp ? 0 : 1;
    while (camMode !== wantMode) { await ev('CameraRig.cycle()'); camMode = (camMode + 1) % 3; }
    if (p.here || p.spawn) {
      await ev(`(function(){ setFly(true); scene.fog = __fog0; ${p.spawn ? 'advTeleport(ADV_SPAWN.x, ADV_SPAWN.y, ADV_SPAWN.z, {yaw: ADV_SPAWN.yaw, pitch: 0});' : ''} CameraRig.apply(camera, 1); ${p.dayTime !== undefined ? `dayTime = ${p.dayTime}; applyDaylight();` : 'dayTime = 0; applyDaylight();'} return true; })()`);
    } else {
    const yExpr = p.y === 'top' ? `(__topY(${p.x}, ${p.z}) + 1.6)` : (typeof p.y === 'string' && p.y.startsWith('top+') ? `(__topY(${p.x}, ${p.z}) + 1.6 + ${parseFloat(p.y.slice(4))})` : String(p.y));
    await ev(`(function(){ setFly(true); advTeleport(${p.x}, ${yExpr}, ${p.z}, {yaw: ${p.yaw}, pitch: ${p.pitch}}); CameraRig.apply(camera, 1); scene.fog = __fog0; ${p.dayTime !== undefined ? `dayTime = ${p.dayTime}; applyDaylight();` : 'dayTime = 0; applyDaylight();'} ${p.noFog ? 'scene.fog = null;' : ''} ${p.hideHud ? `document.querySelectorAll('#hud,#hotbar,#crosshair,[class*=heart],[class*=bubble],[class*=hunger],[class*=health],[class*=bar]').forEach(function(e){ e.dataset.__d = e.style.display; e.style.display = 'none'; });` : ''} return true; })()`);
    }
    try {
      const ms = await poll(readyExpr, 60000, 'mesh ' + p.name);
      await sleep(p.settle !== undefined ? p.settle : 900);
      await ev('CameraRig.apply(camera, 1); true');
      log(p.name, 'mesh', ms, 'ms');
    } catch (e) { log(p.name, 'mesh timeout, shooting anyway'); }
    const info = await ev(`JSON.stringify({pos: [Math.round(pos.x*10)/10, Math.round(pos.y*10)/10, Math.round(pos.z*10)/10], yaw: Math.round(yaw*100)/100, pitch: Math.round(pitch*100)/100, top: __topY(pos.x, pos.z)})`);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(outDir, p.name + '.png');
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    log('saved', file, info);
    if (p.hideHud) await ev(`document.querySelectorAll('[data-__d]').forEach(function(e){ e.style.display = e.dataset.__d; delete e.dataset.__d; }); true`);
  }
  ws.close();
  process.exit(0);
}
main().catch((e) => { console.error('SHOT-FATAL', e.message); process.exit(1); });
