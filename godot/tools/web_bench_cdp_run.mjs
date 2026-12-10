import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn as spawnProc } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_BIN
  ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333 + (process.pid % 400);
const url = process.argv[2] ?? 'http://127.0.0.1:8090/index.html?scene=bench&bridge=on';
const shotPrefix = process.argv[3] ?? '.scratch/mc-engine/web-bench';
const runs = Number((process.argv.find((a) => a.startsWith('--runs=')) ?? '--runs=1').slice(7));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runOnce(idx) {
  const prof = mkdtempSync(join(tmpdir(), 'mc-bench-'));
  spawnProc('cmd.exe', ['/c', 'start', '""', '/wait', CHROME,
    '--headless=new', '--disable-gpu', '--no-first-run',
    `--user-data-dir=${prof}`, `--remote-debugging-port=${PORT}`,
    '--window-size=1280,800', 'about:blank',
  ], { stdio: 'ignore', detached: true }).unref();
  let list;
  for (let i = 0; i < 60; i++) {
    try {
      list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      if ((list ?? []).some((t) => t.type === 'page')) break;
    } catch {  }
    await sleep(250);
  }
  const page = (list ?? []).find((t) => t.type === 'page');
  if (!page) throw new Error('chrome cdp not reachable');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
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
  await send('Page.navigate', { url });
  let line = null;
  const t0 = Date.now();
  while (line === null && Date.now() - t0 < 240_000) {
    for (const ev of events) {
      if (ev.method !== 'Runtime.consoleAPICalled') continue;
      for (const a of ev.params.args) {
        const v = String(a.value ?? '');
        if (a.type === 'string' && v.includes('"scene":"bench"') && v.includes('entry_s')) {
          line = v;
        }
      }
    }
    events.length = 0;
    if (line === null) await sleep(300);
  }
  if (line !== null) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot.result?.data) {
      writeFileSync(`${shotPrefix}-${idx}.png`, Buffer.from(shot.result.data, 'base64'));
    }
  }
  ws.close();
  const ps = spawnProc('powershell.exe', ['-NoProfile', '-Command',
    `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${prof.replace(/\\/g, '\\\\')}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`],
    { stdio: 'ignore' });
  await new Promise((r) => { ps.on('exit', r); });
  try { rmSync(prof, { recursive: true, force: true }); } catch {  }
  return line;
}

const lines = [];
for (let run = 1; run <= runs; run++) {
  try {
    const l = await runOnce(run);
    if (l === null) break;
    lines.push(l);
  } catch (e) {
    console.error(String(e));
    break;
  }
}
for (const l of lines) console.log(l);
console.log(JSON.stringify({ runs_expected: runs, runs_captured: lines.length }));
process.exit(lines.length >= runs ? 0 : 1);
