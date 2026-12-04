// ==== play_web_cdp_shot.mjs（.scratch 装具，W4-06）====
// 用途：headless Chrome CDP 打开 ?scene=play，轮询引擎 canvas 就绪 + HUD 出现后截图。
// 用法：node play_web_cdp_shot.mjs <url> <输出.png> [等待上限秒=180]
// 判就绪：固定等待 wait_s 秒（引擎 canvas 不保 drawing buffer，readPixels 探测不可用）；
// 截图后人工目检（read_image），不够再加大等待重跑。
import { writeFileSync } from 'node:fs';

const CHROME = process.env.CHROME_BIN
  ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9550 + (process.pid % 300);
const url = process.argv[2] ?? 'http://127.0.0.1:8090/index.html?scene=play';
const out = process.argv[3] ?? '.scratch/mc-engine/hud-shots/play_web.png';
const waitS = Number(process.argv[4] ?? 45);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { mkdtempSync } = await import('node:fs');
const { tmpdir } = await nodeOs();
async function nodeOs() { return import('node:os'); }
const { join } = await import('node:path');
const { spawn: spawnProc } = await import('node:child_process');

const prof = mkdtempSync(join(tmpdir(), 'mc-play-'));
const t0 = Date.now();
spawnProc('cmd.exe', ['/c', 'start', '""', '/wait', CHROME,
  '--headless=new', '--disable-gpu', '--no-first-run',
  `--user-data-dir=${prof}`, `--remote-debugging-port=${PORT}`,
  '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore', detached: true }).unref();
let list = null;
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
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((res) => {
  mid += 1;
  pending.set(mid, res);
  ws.send(JSON.stringify({ id: mid, method, params }));
});
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url });

// 固定等待进场（loading 页 → 世界 + HUD）；墙钟 = navigate 到截图的秒数
await sleep(waitS * 1000);
const elapsed_s = (Date.now() - t0) / 1000;
const shot = await send('Page.captureScreenshot', { format: 'png' });
if (shot.result?.data) writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(JSON.stringify({ ok: Boolean(shot.result?.data), elapsed_s: Number(elapsed_s.toFixed(1)), out }));
ws.close();
process.exit(0);
