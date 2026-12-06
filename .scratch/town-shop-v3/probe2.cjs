// 探针2: 截图链路诊断（含两次不同机位截图对比 + DOM 命中）
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const port = process.argv[2] || '9333';
const url = process.argv[3] || 'http://127.0.0.1:8081/';
const outDir = path.join(__dirname, 'probe2');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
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
    if (r.exceptionDetails) return 'EVAL-ERR: ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text);
    return r.result ? r.result.value : undefined;
  };
  const shot = async (name) => {
    const s = await send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(s.data, 'base64');
    fs.writeFileSync(path.join(outDir, name + '.png'), buf);
    console.log(name, buf.length, crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12));
  };
  await send('Page.enable');
  await send('Page.bringToFront');
  await send('Page.navigate', { url });
  await sleep(3000);
  await ev(`(function(){ switchMode('adventure'); for (const k of Object.keys(pages)) pages[k].classList.remove('active'); overlay.style.display='none'; document.body.classList.remove('menu-open'); setFly(true); dayTime = 6000; applyDaylight(); return true; })()`);
  await sleep(8000);
  console.log('canvas', await ev(`(function(){ var c = document.querySelector('canvas'); if (!c) return 'no canvas'; var r = c.getBoundingClientRect(); var st = getComputedStyle(c); return JSON.stringify({id: c.id, w: c.width, h: c.height, rect: [r.x, r.y, r.width, r.height], display: st.display, vis: st.visibility, op: st.opacity, z: st.zIndex, bodyBg: getComputedStyle(document.body).backgroundColor}); })()`));
  console.log('hit', await ev(`(function(){ var e = document.elementFromPoint(800,450); return e ? (e.tagName + '#' + e.id + '.' + (e.className||'')) : 'null'; })()`));
  console.log('cam', await ev(`(function(){ return JSON.stringify({pos:[pos.x,pos.y,pos.z], yaw: yaw, pitch: pitch, cam:[camera.position.x,camera.position.y,camera.position.z], fov: camera.fov, mode: CameraRig.mode, renderChunks: chunkMeshes.size, frame: renderer.info.render.frame}); })()`));
  await shot('a-home-default');
  await ev(`(function(){ advTeleport(79,26.6,100,{yaw:0,pitch:0}); CameraRig.apply(camera,1); return true; })()`);
  await sleep(1500);
  await shot('b-home-moved');
  await ev(`(function(){ advSetDim('town'); return true; })()`);
  await sleep(8000);
  await ev(`(function(){ while (CameraRig.mode !== 0) CameraRig.cycle(); advTeleport(101.5,26.6,79,{yaw:-1.5708,pitch:0.03}); CameraRig.apply(camera,1); return JSON.stringify({dim:advDim,pos:[pos.x,pos.y,pos.z], chunks: chunkMeshes.size}); })()`).then((v) => console.log('town', v));
  await sleep(3000);
  console.log('cam2', await ev(`(function(){ return JSON.stringify({cam:[Math.round(camera.position.x*100)/100,camera.position.y*100)/100,camera.position.z], mode: CameraRig.mode, frame: renderer.info.render.frame, calls: renderer.info.render.calls}); })()`));
  await shot('c-town-facade');
  await ev(`(function(){ advTeleport(110,32,90,{yaw:3.1416,pitch:-0.3}); CameraRig.apply(camera,1); return true; })()`);
  await sleep(1500);
  await shot('d-town-moved');
  ws.close();
  process.exit(0);
}
main().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
