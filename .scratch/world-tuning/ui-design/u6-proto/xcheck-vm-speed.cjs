#!/usr/bin/env node
'use strict';
/* U6 口径核对（设计工具）：同一段建场代码，Node vm（本仓 T7 / 探针的口径）到底比真实浏览器慢多少。
   用法：node xcheck-vm-speed.cjs  —— 只跑纯计算微基准，不读仓库。 */
const vm = require('node:vm');
function bench(label, fn, n) {
  fn(); /* 预热 */
  const t = [];
  for (let i = 0; i < n; i++) { const a = performance.now(); fn(); t.push(performance.now() - a); }
  t.sort((x, y) => x - y);
  console.log(label.padEnd(34), '中位', t[n >> 1].toFixed(1), 'ms');
}
const N = 480 * 480 * 64;
const ctx = vm.createContext({N});
/* ① 跨 realm 的 Uint8Array 逐格写：宿主建数组传进去 */
const host = new Uint8Array(N);
ctx.a = host;
vm.runInContext(`globalThis.f1 = () => { for (let i = 0; i < N; i++) a[i] = (i * 7) & 255; return a[N - 1]; };`, ctx);
bench('vm 写宿主 Uint8Array(14.7M)', () => vm.runInContext('f1()', ctx), 5);
bench('宿主 写同一 Uint8Array', () => { for (let i = 0; i < N; i++) host[i] = (i * 7) & 255; return host[N - 1]; }, 5);
/* ② vm 内自建 typed array */
vm.runInContext(`globalThis.b = new Uint8Array(N); globalThis.f2 = () => { for (let i = 0; i < N; i++) b[i] = (i * 7) & 255; return b[N - 1]; };`, ctx);
bench('vm 写 vm 自建 Uint8Array', () => vm.runInContext('f2()', ctx), 5);
/* ③ Math.sin 密集（噪声哈希常用式） */
const src = `globalThis.f3 = () => { let s = 0; for (let i = 0; i < 3000000; i++) s += Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };`;
vm.runInContext(src, ctx);
bench('vm Math.sin ×3M', () => vm.runInContext('f3()', ctx), 5);
eval(src.replace('globalThis.f3', 'globalThis.g3'));
bench('宿主 Math.sin ×3M', () => g3(), 5);
/* ④ 多层函数调用 + 浮点（仿 heightAt 类纯函数） */
const src4 = `const h = (x, z) => { let a = Math.sin(x * 0.031) * Math.cos(z * 0.027); let b = Math.sin((x + z) * 0.013); return a * 3 + b * 2; };
globalThis.f4 = () => { let s = 0; for (let x = 0; x < 480; x++) for (let z = 0; z < 480; z++) s += Math.floor(h(x, z)); return s; };`;
vm.runInContext(src4, ctx);
bench('vm heightAt 网格 480²', () => vm.runInContext('f4()', ctx), 7);
eval(src4.replace(/globalThis\.f4/g, 'globalThis.g4').replace('f4', 'g4'));
bench('宿主 heightAt 网格 480²', () => g4(), 7);
console.log('node', process.version, process.arch, require('node:os').cpus()[0].model.trim());
