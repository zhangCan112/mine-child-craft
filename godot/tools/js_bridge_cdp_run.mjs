import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = process.env.CHROME_BIN
  ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEBUG_PORT = 9333;
const url = process.argv[2] ?? 'http://127.0.0.1:8090/index.html?scene=proto';
const shotPath = process.argv[3] ?? '.scratch/mc-engine/js-bridge-proto-web.png';
const runs = Number((process.argv.find((a) => a.startsWith('--runs=')) ?? '--runs=1').slice(7));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--incognito',
  `--user-data-dir=${process.env.TEMP}\\mc-cdp-profile`,
  `--remote-debugging-port=${DEBUG_PORT}`,
  '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

async function cdpSession() {
  let list;
  for (let i = 0; i < 50; i++) {
    try {
      list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json();
      if (list.length > 0) break;
    } catch {  }
    await sleep(200);
  }
  const target = list[0];
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let mid = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method) events.push(msg);
  };
  const send = (method, params = {}) => new Promise((res) => {
    mid += 1;
    pending.set(mid, res);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  await send('Runtime.enable');
  await send('Page.enable');
  return { send, events };
}

const session = await cdpSession();
await session.send('Page.navigate', { url });

const lines = [];
const deadline = Date.now() + 90_000;
for (let run = 1; run <= runs && Date.now() < deadline; run++) {

  const startIdx = lines.length;
  while (Date.now() < deadline) {
    for (const ev of session.events) {
      if (ev.method !== 'Runtime.consoleAPICalled') continue;
      for (const a of ev.params.args) {
        if (a.type === 'string' && a.value.includes('gd_web_ms')) lines.push(a.value);
      }
      ev.consumed = true;
    }
    session.events.length = 0;
    if (lines.length > startIdx) break;
    await sleep(300);
  }
  if (lines.length === startIdx) break;
  if (run < runs) await session.send('Page.navigate', { url });
}

const shot = await session.send('Page.captureScreenshot', { format: 'png' });
if (shot.result?.data) writeFileSync(shotPath, Buffer.from(shot.result.data, 'base64'));

const lines1 = lines.filter((l, i) => lines.findIndex((x) => x === l) === i);
for (const l of lines1) console.log(l);
console.log(JSON.stringify({ runs_expected: runs, runs_captured: lines1.length, screenshot: shotPath }));
chrome.kill();
process.exit(lines1.length > 0 ? 0 : 1);
