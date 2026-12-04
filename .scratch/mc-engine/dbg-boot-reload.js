// dbg-boot-reload.js — TEMP：隔离自动重载原因。起独立 Chrome（新 profile/端口）→ CDP 记 boot 次数
import { spawn } from 'node:child_process';
import { rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9334;
const prof = mkdtempSync(join(tmpdir(), 'mc-boot-'));
const url = process.argv[2] ?? 'http://127.0.0.1:8090/index.html';
const watchMs = Number(process.argv[3] ?? 100_000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ch = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run',
  `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`,
  '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore', detached: true });
ch.unref();

let list;
for (let i = 0; i < 60; i++) {
  try {
    list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    if (list.length > 0) break;
  } catch {}
  await sleep(250);
}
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
await send('Page.navigate', { url });
const t0 = Date.now();
while (Date.now() - t0 < watchMs) {
  for (const ev of events) {
    if (ev.method === 'Runtime.consoleAPICalled') {
      for (const a of ev.params.args) {
        const v = String(a.value ?? '');
        console.log(`t=${((Date.now() - t0) / 1000).toFixed(1)}s ${v.slice(0, 160)}`);
      }
    } else if (ev.method === 'Runtime.exceptionThrown') {
      console.log(`t=${((Date.now() - t0) / 1000).toFixed(1)}s EXC`);
    }
  }
  events.length = 0;
  await sleep(300);
}
try { spawn('taskkill', ['/F', '/IM', 'chrome.exe', '/FI', `WINDOWTITLE eq ${prof}`], { stdio: 'ignore' }); } catch {}
rmSync(prof, { recursive: true, force: true });
process.exit(0);
