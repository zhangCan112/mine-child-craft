'use strict';
/* 调试: 单张截图 + 控制台日志 (设计工具; 用法: node dbg.js <page> <query> <w> <h>) */
const {spawnSync} = require('child_process');
const path = require('path');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'file:///' + __dirname.replace(/\\/g, '/') + '/';
const [page, qs, w, h] = process.argv.slice(2);
const png = path.join(process.env.LOCALAPPDATA, 'Temp', 'opencode', 'd5', 'dbg.png');
const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  '--enable-logging=stderr', '--v=0', '--hide-scrollbars', '--screenshot=' + png,
  '--window-size=' + w + ',' + h, '--virtual-time-budget=5000', BASE + page + '?' + qs],
  {encoding: 'utf8', timeout: 40000});
console.log('status', r.status, r.signal, r.error ? String(r.error) : '');
const lines = (r.stderr || '').split('\n').filter((l) => /CONSOLE|Uncaught|rror/ .test(l) && !/GL Driver/.test(l));
for (const l of lines.slice(0, 20)) console.log(l.slice(-600));
