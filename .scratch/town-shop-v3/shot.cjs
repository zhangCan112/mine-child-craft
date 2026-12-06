// Lava Chicken 建筑视觉迭代 · 截图驱动（CDP，零依赖）
// 用法: node .scratch/town-shop-v3/shot.cjs <port=9333> <url=http://127.0.0.1:8081/> <outDir> <poses.json>
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const port = process.argv[2] || '9333';
const url = process.argv[3] || 'http://127.0.0.1:8081/';
const outDir = process.argv[4] || __dirname;
const posesPath = process.argv[5] || path.join(__dirname, 'poses.json');
const W = 1600;
const H = 900;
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
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('EVAL: ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result ? r.result.value : undefined;
  };
  const poll = async (expr, timeout, tag) => {
    const t0 = Date.now();
    for (;;) {
      try {
        const v = await ev(expr);
        if (v) return Date.now() - t0;
      } catch (e) { /* 页面重载期语境丢失, 继续轮询 */ }
      if (Date.now() - t0 > timeout) throw new Error('poll timeout: ' + tag);
      await sleep(250);
    }
  };

  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setVisibleSize', { width: W, height: H });
  await send('Page.navigate', { url });
  await sleep(1200);
  await poll(`typeof switchMode === 'function' && typeof advSetDim === 'function' && typeof advTeleport === 'function' && !!MODES.adventure`, 60000, 'boot');
  await ev(`(function(){ switchMode('adventure'); for (const k of Object.keys(pages)) pages[k].classList.remove('active'); overlay.style.display='none'; document.body.classList.remove('menu-open'); return true; })()`);
  const readyExpr = `fillQueue.length === 0 && remeshQueue.length === 0 && inFlight.size === 0 && chunkMeshes.size > 0`;
  await poll(readyExpr, 240000, 'home build');
  await ev(`(function(){ advSetDim('town'); return true; })()`);
  await poll(readyExpr, 240000, 'town build');
  await ev(`(function(){ window.dispatchEvent(new Event('resize')); return true; })()`);
  await ev(`(function(){ setFly(true); dayTime = 6000; applyDaylight();
    const hide = ['#hud','#hotbar','#crosshair','#townHud','#fade','#toast','#portalVeil','#keys','#score','#bucket'];
    for (const sel of hide) document.querySelectorAll(sel).forEach(function(e){ if (e && e.style) e.style.display = 'none'; });
    document.querySelectorAll('body > *').forEach(function(e){ if (e && e.style && e.id && e.id !== 'overlay' && e.tagName !== 'CANVAS') { const cs = getComputedStyle(e); if (cs.position === 'fixed' && cs.zIndex && +cs.zIndex > 5) e.style.display = 'none'; } });
    return {mode: CameraRig.mode, dim: advDim, canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height]}; })()`).then((v) => console.log('after town:', JSON.stringify(v)));
  await ev(`(function(){ while (CameraRig.mode !== 0) CameraRig.cycle(); return CameraRig.mode; })()`);
  await ev(`(function(){ scene.fog = null; return true; })()`);
  await sleep(600);
  const err = await ev(`(function(){ const e = document.getElementById('runtimeErr'); return e ? e.textContent : ''; })()`);
  if (err) console.log('RUNTIME-ERR:', err);

  for (const p of poses) {
    const setExpr = `(function(){
      setFly(true); scene.fog = ${p.fog ? 'new THREE.Fog(' + p.fog + ')' : 'null'};
      advTeleport(${p.x}, ${p.y}, ${p.z}, {yaw: ${p.yaw}, pitch: ${p.pitch}});
      ${p.dayTime !== undefined ? `dayTime = ${p.dayTime}; applyDaylight();` : ''}
      CameraRig.apply(camera, 1);
      return JSON.stringify({pos:[Math.round(pos.x*100)/100,Math.round(pos.y*100)/100,Math.round(pos.z*100)/100], yaw: Math.round(yaw*1000)/1000, dim: advDim});
    })()`;
    const info = await ev(setExpr);
    try { await poll(readyExpr, 30000, 'mesh ' + p.name); } catch (e) { console.log(p.name, 'mesh timeout, shoot anyway'); }
    await sleep(p.settle !== undefined ? p.settle : 500);
    await ev('CameraRig.apply(camera, 1); true');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(outDir, p.name + '.png');
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log('saved', file, info);
  }
  ws.close();
  process.exit(0);
}
main().catch((e) => { console.error('SHOT-FATAL', e.message); process.exit(1); });
