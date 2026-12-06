// cdp-ping.cjs — 只读探活: 连已有 CDP 页面, 报告启动态/网格队列/树数/帧率, 不改游戏
// 用法: node cdp-ping.cjs [port=9333]
const port = process.argv[2] || '9333';
async function main() {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const h = pend.get(m.id); pend.delete(m.id); m.error ? h.rej(new Error(JSON.stringify(m.error))) : h.res(m.result); } };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws err')); });
  const t0 = Date.now();
  const r = await send('Runtime.evaluate', { expression: `JSON.stringify({ url: location.href, switchMode: typeof switchMode, chunkMeshes: (typeof chunkMeshes !== 'undefined' ? chunkMeshes.size : -1), fillQueue: (typeof fillQueue !== 'undefined' ? fillQueue.length : -1), remeshQueue: (typeof remeshQueue !== 'undefined' ? remeshQueue.length : -1), inFlight: (typeof inFlight !== 'undefined' ? inFlight.size : -1), worldSize: (typeof WORLD_W !== 'undefined' ? [WORLD_W, WORLD_D, WORLD_H] : null), err: (document.getElementById('runtimeErr') || {}).textContent || '' })`, returnByValue: true });
  console.log('roundtrip ms', Date.now() - t0);
  console.log(r.result && r.result.value);
  ws.close(); process.exit(0);
}
main().catch((e) => { console.error('PING-FATAL', e.message); process.exit(1); });
