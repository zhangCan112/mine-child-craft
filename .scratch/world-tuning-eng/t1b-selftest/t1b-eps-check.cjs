#!/usr/bin/env node
/* ε 对照探针 —— T1b §4.8 自测的旁证: 卡住判定的阈值放到 0.5 格/秒, 探针输出变不变?
   ---------------------------------------------------------------------------------------
   问: 需求线 2026-11-28 的卡住口径精确化拟文写「ε=位移<0.5 格/秒」; t1b-door-probe.cjs 现实现的阈值更严
       (连续口径 = 逐帧水平位移 < 1e-6 格连续满 T; 窗口口径 = 任一 T 秒窗口内水平路程 < 0.1 格)。
       把阈值放宽到 0.5 格/秒, 整份探针输出变不变?
   做法: 以真探针为基线跑一遍; 再在内存里给探针源码打补丁生成三个变体(不改真探针文件), 各跑一遍, 与基线逐行比:
         V1 = 连续口径的阈值放到 ε 格/秒(逐帧 speed < ε), 窗口口径不动;
         V3 = 原两口径不动, 另加「任一 T 秒窗口内净位移 < ε×T 格」(= 位移速率 < ε 格/秒), 进判定的并集;
         V4 = V1 + V3。
       ε 取两档: 0.5(拟文值) 与 5(阳性对照: 高于步速 4.317, 应大面积变化 —— 证明量具不是空的)。
   口径: 开发机 Node 仿真读数, 只回答「探针输出对 ε 敏感不敏感」; 不是真机结论, 也不是对拟文数值的裁定。
   用法: node t1b-eps-check.cjs <仓根> <基线目录> <探针> <入库输出> <输出文件>
         基线目录 / 探针 同 t1b-door-probe.cjs; 入库输出 = 探针已存档的输出(用来核「真探针仍能复现它」)。
         环境变量同真探针: T1B_MAIN / T1B_FWT 钉分支指针(建议钉住, 见证据件 §9); 运行时刻不写入输出。
   退出码: 0 = 跑完; 1 = 装具问题(补丁没打上 / 变体跑挂 / 基线与入库输出对不上); 2 = 参数缺失。
   纪律: 对仓库零写入(只写参数指定的输出文件; 变体源码与中间输出写在系统临时目录, 跑完即删)。 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const {spawnSync} = require('child_process');

const [REPO, BASE, PROBE, STORED, OUT] = process.argv.slice(2);
if (!REPO || !BASE || !PROBE || !STORED || !OUT) {
  console.error('用法: node t1b-eps-check.cjs <仓根> <基线目录> <探针> <入库输出> <输出文件>');
  process.exit(2);
}
const EPS_LIST = [0.5, 5];
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const env = (() => {
  const e = Object.assign({}, process.env);
  delete e.T1B_STAMP;                         /* 运行时刻不进输出 */
  return e;
})();
const pin = (k) => (process.env[k] ? process.env[k] : '未设');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 't1b-eps-'));
const L = [];
const out = (s) => L.push(s == null ? '' : s);
let bad = 0;

const run = (probeFile, tag) => {
  const o = path.join(WORK, tag + '.out.txt');
  const r = spawnSync(process.execPath, [probeFile, REPO, BASE, o], {env: env, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024});
  if (r.status !== 0 || !fs.existsSync(o)) throw new Error(tag + ' 跑挂: exit=' + r.status + ' ' + r.stderr.toString('utf8').trim());
  return o;
};
const readLines = (f) => fs.readFileSync(f, 'utf8').split('\n');
const diffLines = (A, B) => {
  const d = [];
  const n = Math.max(A.length, B.length);
  for (let i = 0; i < n; i++) if (A[i] !== B[i]) d.push(i + 1);
  return d;
};
/* 精确替换: 出现次数必须等于 n, 否则是装具问题 */
const once = (s, a, b, n) => {
  const c = s.split(a).length - 1;
  if (c !== n) throw new Error('补丁没打上: 出现 ' + c + ' 次(应 ' + n + ' 次): ' + a.slice(0, 60));
  return s.split(a).join(b);
};
const variant = (src, eps, withSpeed, withNet) => {
  let s = src;
  if (withSpeed) s = once(s, '(move < 1e-6) ? stillRun + dt : 0', '(move < ' + eps + ' * dt) ? stillRun + dt : 0', 1);
  if (withNet) {
    s = once(s, '  let stillRun = 0, stuck1 = null, stuck2 = null, swin1 = null, swin2 = null;',
      '  let stillRun = 0, stuck1 = null, stuck2 = null, swin1 = null, swin2 = null;\n  let net1 = null, net2 = null, hist = [], j1 = 0, j2 = 0;', 1);
    s = once(s, '      win = []; w1 = 0; w2 = 0; i1 = 0; i2 = 0;', '      win = []; w1 = 0; w2 = 0; i1 = 0; i2 = 0; hist = []; j1 = 0; j2 = 0;', 1);
    s = once(s, '      if (swin2 === null && t - t0 >= T2 - 1e-9 && w2 < 0.1) swin2 = t - T2;',
      '      if (swin2 === null && t - t0 >= T2 - 1e-9 && w2 < 0.1) swin2 = t - T2;\n' + [
        '      hist.push(t, pos.x, pos.z);',
        '      while (j1 + 3 < hist.length && hist[j1 + 3] <= t - T1 + 1e-12) j1 += 3;',
        '      while (j2 + 3 < hist.length && hist[j2 + 3] <= t - T2 + 1e-12) j2 += 3;',
        '      if (net1 === null && hist[j1] <= t - T1 + 1e-12 && Math.hypot(pos.x - hist[j1 + 1], pos.z - hist[j1 + 2]) < ' + eps + ' * T1) net1 = t - T1;',
        '      if (net2 === null && hist[j2] <= t - T2 + 1e-12 && Math.hypot(pos.x - hist[j2 + 1], pos.z - hist[j2 + 2]) < ' + eps + ' * T2) net2 = t - T2;'
      ].join('\n'), 1);
    s = once(s, 'swin1 !== null', '(swin1 !== null || net1 !== null)', 2);
    s = once(s, 'swin2 !== null', '(swin2 !== null || net2 !== null)', 2);
    s = once(s, '[r.stuck1, r.swin1, r.stuck2, r.swin2]', '[r.stuck1, r.swin1, r.stuck2, r.swin2, r.net1, r.net2]', 1);
    s = once(s, '    stuck1: stuck1, stuck2: stuck2, swin1: swin1, swin2: swin2,',
      '    stuck1: stuck1, stuck2: stuck2, swin1: swin1, swin2: swin2, net1: net1, net2: net2,', 1);
  }
  return s;
};

out('# ε 对照探针输出 · 基线 = 真探针(源码 sha256 ' + sha(PROBE) + ') · node ' + process.version);
out('# 指针: T1B_MAIN=' + pin('T1B_MAIN') + ' · T1B_FWT=' + pin('T1B_FWT') + ' (未设 = 取分支现值; 入库输出是在钉住的指针下生成的, 见证据件 §9)');
out('# 真探针现阈值: 连续口径 逐帧水平位移 < 1e-6 格连续满 T · 窗口口径 任一 T 秒窗口内水平路程 < 0.1 格');
try {
  const baseF = run(PROBE, 'base');
  const baseL = readLines(baseF);
  const storedL = readLines(STORED);
  const dS = diffLines(baseL, storedL);
  out('# 基线输出 sha256 = ' + sha(baseF) + ' · 与入库输出不同的行 = ' + dS.length + ' [' + dS.join(', ') + '] (入库输出带运行时刻时第 2 行必不同)');
  const dS2 = dS.filter((i) => i !== 2);
  if (dS2.length) { bad++; out('!! 基线与入库输出在第 2 行以外还有不同 —— 分支指针可能动了, 请用 T1B_MAIN / T1B_FWT 钉住再跑'); }
  const src = fs.readFileSync(PROBE, 'utf8');
  /* 现阈值在源码里确实是那两个数(否则下面的补丁打的是别的东西) */
  out('# 源码现阈值核对: ' + [(src.includes('(move < 1e-6) ? stillRun + dt : 0') ? '逐帧 < 1e-6 格 ✓' : '逐帧 < 1e-6 格 ✗'),
    (src.includes('w2 < 0.1) swin2 = t - T2') ? '窗口 < 0.1 格 ✓' : '窗口 < 0.1 格 ✗')].join(' · '));
  const summary = [];
  for (const eps of EPS_LIST) {
    out('');
    out('## ε = ' + eps + ' 格/秒' + (eps === 0.5 ? '(拟文值)' : '(阳性对照: 高于步速, 应大面积变化)'));
    const row = [];
    for (const [name, withSpeed, withNet] of [['V1', true, false], ['V3', false, true], ['V4', true, true]]) {
      const f = path.join(WORK, name.toLowerCase() + '.cjs');
      fs.writeFileSync(f, variant(src, eps, withSpeed, withNet));
      const o = run(f, name.toLowerCase());
      const d = diffLines(baseL, readLines(o));
      row.push(d.length);
      out('- ' + name + '(' + (withSpeed ? '逐帧速度' : '') + (withSpeed && withNet ? ' + ' : '') + (withNet ? 'T 秒窗口净位移' : '') + '): 与基线不同的行 = ' + d.length +
        (d.length ? ' [' + d.join(', ') + ']' : ' —— 逐字节相同') + ' · 输出 sha256 = ' + sha(o));
      if (eps === 5 && d.length) {
        out('');
        for (const i of d) out('  行 ' + i + ' 基线: ' + baseL[i - 1] + '\n  行 ' + i + ' ' + name + '  : ' + readLines(o)[i - 1]);
      }
      fs.unlinkSync(f);
      fs.unlinkSync(o);
    }
    summary.push({eps: eps, row: row});
  }
  out('');
  const fmt = (r) => r.join(' / ');
  out('# 结论: ' + summary.map((s) => 'ε=' + s.eps + ' 格/秒下 V1/V3/V4 与基线不同的行数 = ' + fmt(s.row)).join(' · ') +
    ' · 基线与入库输出在第 2 行以外不同的行数 = ' + dS2.length);
} catch (e) {
  bad++;
  out('!! 装具问题: ' + (e && e.stack ? e.stack : e));
} finally {
  fs.rmSync(WORK, {recursive: true, force: true});
}
const text = L.join('\n') + '\n';
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, text, 'utf8');
process.stdout.write(text);
process.exitCode = bad ? 1 : 0;
