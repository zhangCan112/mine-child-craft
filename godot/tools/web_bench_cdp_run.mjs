// ==== web_bench_cdp_run.mjs（tool）====
// 名称：web_bench_cdp_run
// 职责：W2-06 Web 口径实测驱动 —— 每 run 起一个独立 headless Chrome（全新临时 profile，
//       分离启动，W2-07b 教训：node spawn 直接起会被收 → cmd start 等价分离；共享/隐身
//       profile 会在约 60 s 被重载 —— 实测教训，须全新 profile），连接式 CDP 等单行 bench
//       JSON（含 "entry_s"），截图后结束该 Chrome。零第三方依赖。
// 边界：只做测量装具；不做任何下结论逻辑。
// 用法：node godot/tools/web_bench_cdp_run.mjs <url> <截图前缀.png> [--runs=2]
// 变更：W2-06 新建。
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn as spawnProc } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_BIN
  ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333 + (process.pid % 400);  // 每 run 唯一进程 → 唯一端口，避开僵尸实例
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
    } catch { /* 未就绪 */ }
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
  // 结束本 run 的 Chrome（按 profile 目录筛，勿伤他人进程）
  const ps = spawnProc('powershell.exe', ['-NoProfile', '-Command',
    `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${prof.replace(/\\/g, '\\\\')}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`],
    { stdio: 'ignore' });
  await new Promise((r) => { ps.on('exit', r); });
  try { rmSync(prof, { recursive: true, force: true }); } catch { /* 留待清理 */ }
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
