// 探针: 诊断 headless 渲染/rAF/WebGL 状态
'use strict';
const port = process.argv[2] || '9333';
const url = process.argv[3] || 'http://127.0.0.1:8081/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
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
  const logs = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    } else if (m.method === 'Runtime.consoleAPICalled') {
      logs.push('console:' + m.params.type + ' ' + m.params.args.map((a) => a.value || a.description || '').join(' '));
    } else if (m.method === 'Runtime.exceptionThrown') {
      logs.push('EXC: ' + JSON.stringify(m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text));
    } else if (m.method === 'Log.entryAdded') {
      logs.push('LOG:' + m.params.entry.level + ' ' + m.params.entry.text);
    }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = (e) => rej(new Error('ws ' + (e.message || 'err'))); });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) return 'EVAL-ERR: ' + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text);
    return r.result ? r.result.value : undefined;
  };
  await send('Page.bringToFront');
  await send('Page.navigate', { url });
  await sleep(4000);
  console.log('vis', await ev('document.visibilityState'), 'focus', await ev('document.hasFocus()'));
  console.log('boot', await ev(`typeof switchMode + '/' + typeof advSetDim`));
  console.log('raf-count-500ms', await ev(`new Promise(function(res){var n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<500)requestAnimationFrame(f);else res(n);}requestAnimationFrame(f);setTimeout(function(){res('timeout n='+n);},1500);})`));
  console.log('webgl', await ev(`(function(){ try { var c=document.createElement('canvas'); var gl=c.getContext('webgl2')||c.getContext('webgl'); return gl ? (gl.getParameter(gl.VERSION)+' | '+gl.getParameter(gl.RENDERER)) : 'no-gl'; } catch(e){ return 'err '+e.message; } })()`));
  console.log('renderer', await ev(`(function(){ try { return JSON.stringify({ctx: !!renderer.getContext && !!renderer.getContext(), calls: renderer.info && renderer.info.render && renderer.info.render.calls, frame: renderer.info && renderer.info.render && renderer.info.render.frame, size: [renderer.domElement.width, renderer.domElement.height], chunks: chunkMeshes.size, pos: [Math.round(pos.x*10)/10, Math.round(pos.y*10)/10, Math.round(pos.z*10)/10], cam: [Math.round(camera.position.x*10)/10, Math.round(camera.position.y*10)/10, Math.round(camera.position.z*10)/10]}); } catch(e) { return 'err '+e.message; } })()`));
  await ev(`(function(){ switchMode('adventure'); for (const k of Object.keys(pages)) pages[k].classList.remove('active'); overlay.style.display='none'; document.body.classList.remove('menu-open'); setFly(true); dayTime = 6000; applyDaylight(); CameraRig.apply(camera, 1); return true; })()`);
  await sleep(6000);
  console.log('renderer2', await ev(`(function(){ try { return JSON.stringify({calls: renderer.info && renderer.info.render && renderer.info.render.calls, frame: renderer.info && renderer.info.render && renderer.info.render.frame, chunks: chunkMeshes.size, pos: [Math.round(pos.x*10)/10, Math.round(pos.y*10)/10, Math.round(pos.z*10)/10], cam: [Math.round(camera.position.x*10)/10, Math.round(camera.position.y*10)/10, Math.round(camera.position.z*10)/10]}); } catch(e) { return 'err '+e.message; } })()`));
  console.log('logs', JSON.stringify(logs.slice(0, 20), null, 1));
  ws.close();
  process.exit(0);
}
main().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
