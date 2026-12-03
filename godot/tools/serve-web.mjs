// ==== serve-web.mjs（tool）====
// 名称：serve-web
// 职责：W1-02 Web 实测本地静态服务 —— 零依赖 node:http，仅绑 127.0.0.1:8090，
//       根目录固定 godot/export/web/，供 Chrome 打开 index.html?scene=proto。
// 边界：只做静态文件与 MIME，不做任何代理/缓存协商；不是游戏服务器。
// 依赖：node 内建 http/fs/path/url；无第三方包。
// 变更：W1-02 新建。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../export/web', import.meta.url)));
const PORT = 8090;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pck': 'application/octet-stream',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const abs = normalize(join(ROOT, rel));
    if (!abs.startsWith(ROOT)) {
      res.writeHead(403).end('forbidden');
      return;
    }
    const body = await readFile(abs);
    res.writeHead(200, {
      'content-type': MIME[extname(abs).toLowerCase()] ?? 'application/octet-stream',
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-embedder-policy': 'require-corp',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`serving ${ROOT} at http://127.0.0.1:${PORT}/index.html?scene=proto`);
});
