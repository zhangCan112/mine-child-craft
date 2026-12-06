#!/usr/bin/env node
'use strict';
/* U6 原型拼装（设计工具 · 非交付物）：po-parts/head.html（说明面 + <style>）+ po-parts/tail.html（脚本）→ po.html。
   唯一的替换：把脚本里的 __GRASS__ 占位换成开机画面那块像素草方块的 dataURL（取自 out/splash-facts.json 的
   info.grass——游戏里 button-icons.js 注入 #splashTitle 的同一张图），这样 po.html 双击（file://）就能看。
   用法：node build-po.cjs   → 写出同目录 po.html（LF、无 BOM） */
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
const parts = path.join(dir, 'po-parts');
const head = fs.readFileSync(path.join(parts, 'head.html'), 'utf8');
const tail = fs.readFileSync(path.join(parts, 'tail.html'), 'utf8');
const facts = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'splash-facts.json'), 'utf8'));
const grass = facts && facts.info && facts.info.grass;
if (typeof grass !== 'string' || !/^data:image\/png;base64,/.test(grass)) {
  console.error('FAIL out/splash-facts.json 的 info.grass 不是 png dataURL——先跑 shoot-frames.cjs');
  process.exit(2);
}
if (tail.split('__GRASS__').length !== 2) {
  console.error('FAIL po-parts/tail.html 里 __GRASS__ 占位应恰好出现一次');
  process.exit(2);
}
const out = head + tail.replace('__GRASS__', grass);
fs.writeFileSync(path.join(dir, 'po.html'), out, 'utf8');
console.log('po.html ' + out.length + ' chars · head ' + head.length + ' · tail ' + tail.length + ' · grass ' + grass.length);
