// 用无头 Chrome 抓取 wiki 图片(绕 Cloudflare): 导航到图片 URL → 全页截屏落盘
// 用法: node .scratch/town-shop-v3/fetch-img.cjs
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const OUT = path.join(__dirname, 'ref');
const JOBS = [
  ['roaster', 'https://minecraft.wiki/images/AMCM_Chicken_Roaster.png'],
  ['square', 'https://minecraft.wiki/images/AMCM_Midport_square.png'],
  ['markets', 'https://minecraft.wiki/images/AMCM_Markets_and_lava_chicken.webp'],
  ['heropack', 'https://minecraft.wiki/images/Hero_Pack_Gang_In_Front_of_Restaurant.png'],
  ['addon', 'https://minecraft.wiki/images/Lava-Chicken.jpeg'],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1000, deviceScaleFactor: 1, mobile: false });
  for (const [name, url] of JOBS) {
    await send('Page.navigate', { url });
    await sleep(3500);
    const info = await send('Runtime.evaluate', { expression: `(function(){ var i = document.querySelector('img'); return JSON.stringify({imgs: document.images.length, w: i ? i.naturalWidth : 0, h: i ? i.naturalHeight : 0, title: document.title.slice(0, 40)}); })()`, returnByValue: true });
    console.log(name, info.result ? info.result.value : '?');
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(shot.data, 'base64'));
    console.log('saved', name + '.png');
  }
  ws.close();
  process.exit(0);
}
main().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
