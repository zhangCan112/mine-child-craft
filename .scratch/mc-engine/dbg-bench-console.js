// dbg-bench-console.js — TEMP 调试探针（W2-06）：连现有 Chrome CDP，抓全部 console 行
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json')).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let mid = 0; const pending = new Map(); const events = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else if (msg.method) events.push(msg);
};
const send = (method, params = {}) => new Promise((res) => {
  mid += 1; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params }));
});
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url: process.argv[2] });
const deadline = Date.now() + Number(process.argv[3] ?? 90_000);
while (Date.now() < deadline) {
  for (const ev of events) {
    if (ev.method === 'Runtime.consoleAPICalled') {
      for (const a of ev.params.args) console.log('CONSOLE:', String(a.value ?? a.description ?? '').slice(0, 400));
    } else if (ev.method === 'Runtime.exceptionThrown') {
      console.log('EXC:', String(ev.params.exceptionDetails.exception?.description ?? ev.params.exceptionDetails.text).slice(0, 400));
    }
  }
  events.length = 0;
  await sleep(500);
}
process.exit(0);
