#!/usr/bin/env node
'use strict';
/* D5 原型 · 探针页跑器 (设计工具 · 非交付物): 用 headless Chrome 跑 probe-side.html,
   把 <pre id=out> 的文本写到 out/probe-side.txt (UTF-8), 顺手在控制台回显。
   用法: node run-probe.cjs   (--dump-dom 取整页 DOM, 这里只截 <pre> 段) */
const {execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'file:///' + __dirname.replace(/\\/g, '/') + '/';
const args = ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
  '--allow-file-access-from-files', '--dump-dom', '--virtual-time-budget=8000', BASE + 'probe-side.html'];
let dom = '';
try {
  dom = execFileSync(CHROME, args, {stdio: ['ignore', 'pipe', 'ignore'], timeout: 90000, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
} catch (e) { dom = String(e.stdout || ''); }
const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
const text = m ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : ('NO PRE FOUND\n' + dom.slice(0, 600));
fs.writeFileSync(path.join(__dirname, 'out', 'probe-side.txt'), text, 'utf8');
process.stdout.write(text + '\n');
