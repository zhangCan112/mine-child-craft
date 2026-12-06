// eval.cjs — 对已连接的无头页做一次只读 Runtime.evaluate(审查探针用)
// 用法: node eval.cjs <port> "<js expression>"
const port = process.argv[2] || '9333';
const expr = process.argv[3] || '1+1';
(async () => {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const send = (method, params) => new Promise((resolve) => {
    const my = ++id;
    const h = (ev) => { const m = JSON.parse(ev.data); if (m.id === my) { ws.removeEventListener('message', h); resolve(m); } };
    ws.addEventListener('message', h);
    ws.send(JSON.stringify({ id: my, method, params }));
  });
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result && r.result.exceptionDetails) console.log('EXC', JSON.stringify(r.result.exceptionDetails).slice(0, 800));
  else console.log(JSON.stringify(r.result.result.value, null, 1));
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('EVAL-FATAL', e.message); process.exit(1); });
