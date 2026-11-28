#!/usr/bin/env node
/* 探针 —— T1b §4.8 开发机自测: K-1「1 格宽 × 2 格高门洞」仿真(初令「丢弃式 · 不入库」; 2026-11-28 经理裁定随批入库)
   ---------------------------------------------------------------------------------------
   问: 现线基线 feat/world-tuning@4803fde(整格 collides · 碰撞宽 0.6 = 半宽 0.3 · 无细件)下,
       视觉规格 §4.4 表 K-1 的十二试次格有没有「卡住」? §4.8 四条门槛逐条怎么判?
   做法: 把基线真的 js/config.js + js/voxel.js 装进 vm(只读, 原文零改动), 搭裸门洞布景, 按 §4.4 动作脚本
         驱动 12 试次格 × 5 种帧时序剖面; 外加副扫描、门槛④的 git 文本核对、门槛②③的几何前置量。
   口径: 开发机 Node 数值仿真(物理面), 不是浏览器实跑、不是 iPad 实测; 相机/渲染面(门槛②③)不可判。
   用法: node t1b-door-probe.cjs <仓根> <基线目录> <输出文件>
         基线目录 = 含 4803fde 版 js/config.js 与 js/voxel.js 的目录; 探针先核 git blob 哈希, 不符即退出码 2。
         环境变量 T1B_STAMP(可选) = 写进输出文件头的运行时刻; 不设则不写, 同输入两次运行输出逐字节相同。
         环境变量 T1B_MAIN / T1B_FWT(可选) = 把「比对主干」与「祖先核验对端」钉到固定 sha; 不设则取分支现值。
         输出头与 G4 节嵌有这两处 sha —— 分支前进后重跑, 这几行会变、哈希随之变; 钉住即可复现。
   退出码: 0 = 跑完; 1 = 有装具炸; 2 = 基线哈希不符 / 参数缺失。
   纪律: 对仓库零写入(输出文件由参数指定, 由本脚本以 UTF-8 直写)。 */
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {execFileSync} = require('child_process');

const REV = '4803fde';
const MAIN = process.env.T1B_MAIN || 'main';            /* 比对主干; 环境变量 T1B_MAIN 可钉到固定 sha(分支前进后仍可复现同一输出) */
const FWT = process.env.T1B_FWT || 'feat/world-tuning'; /* 祖先核验的对端; 环境变量 T1B_FWT 同上可钉 */
const BASELINE_FILES = ['js/config.js', 'js/voxel.js'];
const SPEC_DOC = 'docs/design/world-tuning-player-alignment-visual-spec.md';   /* 口径文本(表 K-1 / §4.8) */
const MAXSEC = 6;                 /* 每试次最长仿真秒数 */
const ENTER = 1;                  /* 进门向: 向 +z */
const EXIT = -1;                  /* 出门向: 向 -z */
const ZW = 30;                    /* 门墙层所在格 z */
const CX = 12.5;                  /* 门心 x(门洞格 x=12) */
const PI = Math.PI;
const RAD = PI / 180;

const [REPO, BASE, OUT] = process.argv.slice(2);
/* 运行时刻(可选): 设了环境变量 T1B_STAMP 才写进输出文件头, 默认不写 —— 同输入两次运行输出逐字节相同 */
const STAMP = process.env.T1B_STAMP || '';
if (!REPO || !BASE || !OUT) {
  console.error('用法: node t1b-door-probe.cjs <仓根> <基线目录> <输出文件>');
  process.exit(2);
}

/* ================= 输出收集 ================= */
const L = [];
let crashed = 0;
const out = (s) => { L.push(s == null ? '' : s); };
const quiet = {log() {}, warn() {}, error() {}};
/* 定点格式; 缺失 / NaN 给「—」; 绝对值不足半个末位(含负零)归 0, 不打印 "-0.000" */
const nf = (v, n) => {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const a = Math.abs(v);
  return (a < 0.5 * Math.pow(10, -n) ? 0 : v).toFixed(n);
};
const f2 = (v) => nf(v, 2);
const f3 = (v) => nf(v, 3);
/* 带符号 4 位小数; 绝对值不足 0.5e-4(含负零)归 0, 打印 "+0.0000" 而不是 "-0.0000" */
const f4s = (v) => {
  if (v === null || v === undefined) return '—';
  const x = Math.abs(v) < 0.00005 ? 0 : v;
  return (x >= 0 ? '+' : '') + x.toFixed(4);
};
const f6 = (v) => nf(v, 6);
/* a - b; 任一端缺失返回 null(不产出 NaN / 假 0) */
const since = (a, b) => (a === null || a === undefined || b === null || b === undefined) ? null : a - b;
const head = (t) => { out(''); out('## ' + t); };
function table(cols, rows) {
  out('| ' + cols.join(' | ') + ' |');
  out('|' + cols.map(() => '---').join('|') + '|');
  for (const r of rows) out('| ' + r.join(' | ') + ' |');
}

/* ================= git 取数(只读) ================= */
const git = (args) => execFileSync('git', args, {cwd: REPO, maxBuffer: 64 * 1024 * 1024});
const blobOf = (buf) => {
  const h = crypto.createHash('sha1');
  h.update('blob ' + buf.length + '\0');
  h.update(buf);
  return h.digest('hex');
};
const showText = (rev, f) => git(['show', rev + ':' + f]).toString('utf8').replace(/\r\n/g, '\n');

/* ================= 引擎内驱动(整段在 vm 里跑, 只回 JSON) ================= */
const DRIVER = String.raw`
/* ---- 布景(裸门洞): 地面 x·z 全铺 y<=10; 墙 z=30 · x=6..18 · y=11..14; 门洞格 (12, 11..12, 30) 留空 ---- */
var PB_Y = 11;            /* 站立面脚高(地块占 y<=10) */
var PB_ZW = 30;           /* 门墙层所在格 z */
var PB_DX0 = 12;          /* 门洞格 x 下界(门洞格 x=12 占 12..13) */
var PB_DX1 = 13;
var PB_AJ0 = PLAYER.autoJump;

function PB_build(kind) {
  const W = Math.min(WORLD_W, 48), D = Math.min(WORLD_D, 48);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) for (let y = 0; y <= 20; y++) setBlockRaw(x, y, z, y <= 10 ? 3 : 0);
  if (kind === 'door1') {
    for (let x = 6; x <= 18; x++) for (let y = 11; y <= 14; y++) setBlockRaw(x, y, PB_ZW, 3);
    setBlockRaw(12, 11, PB_ZW, 0);
    setBlockRaw(12, 12, PB_ZW, 0);
  } else if (kind === 'step1') {   /* 阳性对照: 1 格台阶坎(无门) */
    for (let x = 0; x < W; x++) for (let z = PB_ZW; z < D; z++) setBlockRaw(x, 11, z, 3);
  }
}
function PB_check(kind) {          /* 布景完整性: 返回空串 = 完好 */
  const solid = (x, y, z) => isSolid(getBlock(x, y, z));
  if (kind === 'door1') {
    if (solid(12, 11, PB_ZW) || solid(12, 12, PB_ZW)) return '门洞格被填';
    if (!solid(12, 13, PB_ZW) || !solid(12, 14, PB_ZW)) return '门楣缺块';
    if (!solid(11, 11, PB_ZW) || !solid(11, 14, PB_ZW) || !solid(13, 11, PB_ZW) || !solid(13, 14, PB_ZW)) return '门框缺块';
    if (solid(12, 11, PB_ZW - 1) || solid(12, 11, PB_ZW + 1) || solid(12, 12, PB_ZW - 1) || solid(12, 12, PB_ZW + 1)) return '门洞两侧通道有块';
    if (!solid(12, 10, PB_ZW - 1) || !solid(12, 10, PB_ZW + 1)) return '门洞两侧地面缺块';
  } else if (kind === 'step1') {
    if (!solid(12, 11, PB_ZW) || solid(12, 11, PB_ZW - 1) || !solid(12, 10, PB_ZW - 1)) return '台阶布景不对';
  }
  return '';
}
/* ---- 输入 ---- */
function PB_setInput(inp) {
  if (!inp) return;
  if (inp.keys) { keys = {}; for (let i = 0; i < inp.keys.length; i++) keys[inp.keys[i]] = true; }
  if (inp.touch) {
    /* 触屏摇杆: 给世界航向 (ux,uz) 与推幅 mag, 按相机 yaw 反解 touchMove —— 与 physics 的正变换互逆 */
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const mf = -s * inp.touch[0] - c * inp.touch[1];
    const ms = c * inp.touch[0] - s * inp.touch[1];
    const mag = inp.touch[2];
    touchMove.x = ms * mag; touchMove.y = -mf * mag;
    touchSprint = (mag > 0.92 && touchMove.y < -0.6);   /* input.js joyMove 同式: 推满向前 = 疾跑 */
  }
}
function PB_inputVec() {           /* 与 physics 开头同式(只读): 返回归一后的输入方向与原始长度 */
  let mf = 0, ms = 0;
  if (keys['KeyW']) mf += 1;
  if (keys['KeyS']) mf -= 1;
  if (keys['KeyD']) ms += 1;
  if (keys['KeyA']) ms -= 1;
  mf += -touchMove.y; ms += touchMove.x;
  mf = Math.max(-1, Math.min(1, mf)); ms = Math.max(-1, Math.min(1, ms));
  const s = Math.sin(yaw), c = Math.cos(yaw);
  let dx = (-s) * mf + c * ms, dz = (-c) * mf + (-s) * ms;
  const len = Math.hypot(dx, dz);
  if (len > 0) { dx /= len; dz /= len; }
  return [dx, dz, len];
}
function PB_setProbe(inp, yawV) {  /* 自检用: 设 yaw 与输入, 返回引擎口径的输入方向(不跑物理) */
  keys = {}; touchMove.x = 0; touchMove.y = 0; touchSprint = false;
  yaw = yawV;
  PB_setInput(inp);
  return PB_inputVec();
}
/* ---- 一次试次 ----
   帧级读数(全部由帧前/帧后位置推出, 不改引擎):
     touching   = 沿输入方向前探 0.02 格的盒会撞(= 人物正抵着障碍)
     obstructed = 沿输入方向的实际位移小于意向位移(speed*dt; 推幅已被 physics 归一)
     still      = 本帧水平位移 < 1e-6(= 停着不走)
   事件:
     contact = 首个 touching 且 obstructed 的帧(「碰上门框」; 直进不碰框 = null)
     resume  = 碰框后行进方向恢复前进的首帧(稿面「蹭框约 N 秒后进」= resume - contact)
     slide   = |resume 时 x - contact 时 x|(稿面「蹭框 X 格」)
     crossed = 人物盒整体越过门墙层(进门: pos.z-hz >= 31; 出门向对称), 且此刻盒的 x 范围与门洞 x=12..13
               有重叠 —— 沿墙滑到墙的尽头再绕过去的不算过门
     clear   = 走到门另一侧 2 格以外(动作脚本通则), 到此即停
   卡住两口径同跑(都是「位置停滞」判定, 不是「门通过」计时 —— 移动中慢速过门不判卡):
     连续口径(稿 §4.4 原文): 碰框后「停着不走」连续满 T 秒且未过门; K1-c 自补侧向那一刻起算
     窗口口径(防抖动漏判): 起算后任一 T 秒窗口内水平路程 < 0.1 格且未过门
   口径精确化(需求线 2026-11-28 裁定, engineer-manager 转达; 本实现本就是位置停滞判定 —— 代码零改动, 仅补注):
     「卡住判定=碰框后,连续 T 秒内玩家位置位移低于 ε 且未过门(位置停滞判定,非门通过计时)——移动中慢速过门不判卡」。
     ε 以本探针现实现为准: 连续口径「停着不走」= 逐帧水平位移 < 1e-6 格(实现见 PB_run 内 stillRun 一行); 窗口口径 = T 秒窗口内水平路程 < 0.1 格。
     两处都比转达文括注的「位移 < 0.5 格/秒」严 —— 那个数不是本探针的阈值; 放宽到该值的对照见 t1b-eps-check.cjs(读数记在证据件 §3: 0.5 格/秒下输出逐字节不变)。
   T = 〔槽:PA_STUCK_SECONDS〕: 两阈值同跑 —— 主列 T=2.0 实证值采纳〔2026-11-28〕(2026-11-28 裁定, engineer-manager 转达),
     对照列 T=1.0(稿面推荐值)。注: 此槽是探针判定口径, 非游戏机制; 游戏内卡住检测另行定值。 */
function PB_run(o) {
  PLAYER.autoJump = !!o.autoJump;
  pos.x = o.x0; pos.y = PB_Y; pos.z = o.z0; vel.x = vel.y = vel.z = 0;
  onGround = true; flyMode = false; pitch = 0; yaw = o.yaw;
  gliding = false; glideLatch = false; gliderEquipped = false; fallPeakY = PB_Y;
  prevSpace = false; prevBodyFluid = null; collideExtra = null;
  keys = {}; touchMove.x = 0; touchMove.y = 0; touchSprint = false;
  PB_setInput(o.in0);
  const dir = o.dir, hz = PLAYER.hz, dts = o.dts, T1 = 1, T2 = 2;
  const prCross = dir > 0 ? PB_ZW + 1 + hz : -(PB_ZW - hz);
  const prClear = dir > 0 ? PB_ZW + 3 + hz : -(PB_ZW - 2 - hz);
  let t = 0, contact = null, resume = null, crossed = null, clearAt = null;
  let stillRun = 0, stuck1 = null, stuck2 = null, swin1 = null, swin2 = null;
  let corrected = false, tCorr = null, zCorr = 0, resumeCorr = null;
  let misfires = 0, obX = 0, obZ = 0, maxY = PB_Y, touchFrames = 0;
  let win = [], w1 = 0, w2 = 0, i1 = 0, i2 = 0;
  let i = 0;
  for (; i < o.maxFrames; i++) {
    const dt = (i === 0 && o.dt0 !== undefined) ? o.dt0 : dts[i % dts.length];
    if (o.k1c && contact && !corrected && (t - contact.t) >= o.k1c.hold - 1e-9) {
      if (o.k1c.keys) for (let k = 0; k < o.k1c.keys.length; k++) keys[o.k1c.keys[k]] = true;
      if (o.k1c.touch) PB_setInput({touch: o.k1c.touch});
      corrected = true; tCorr = t; zCorr = pos.z; stillRun = 0;
      win = []; w1 = 0; w2 = 0; i1 = 0; i2 = 0;
    }
    const iv = PB_inputVec();
    const spd = (keys['ShiftLeft'] || keys['ShiftRight'] || touchSprint) ? PLAYER.sprint : PLAYER.speed;
    const px0 = pos.x, pz0 = pos.z, pvy = vel.y;
    const want = spd * dt;
    worldEvents.land = false; worldEvents.landFall = 0;
    physics(dt);
    t += dt;
    const mx = pos.x - px0, mz = pos.z - pz0;
    const along = mx * iv[0] + mz * iv[1];
    const move = Math.hypot(mx, mz);
    const active = iv[2] > 0;
    const obstructed = active && along < want - 1e-9;
    const touching = active && collides(pos.x + iv[0] * 0.02, pos.y, pos.z + iv[1] * 0.02);
    if (touching) touchFrames++;
    if (active && Math.abs(mx - iv[0] * want) > 1e-9) obX++;
    if (active && Math.abs(mz - iv[1] * want) > 1e-9) obZ++;
    if (!keys['Space'] && Math.abs(pvy) <= 0.01 && vel.y === PLAYER.jump) misfires++;
    if (pos.y > maxY) maxY = pos.y;
    if (contact === null && touching && obstructed) contact = {t: t, x: pos.x, z: pos.z};
    if (contact && resume === null && dir * (pos.z - contact.z) > 1e-6) resume = {t: t, x: pos.x};
    if (corrected && resumeCorr === null && dir * (pos.z - zCorr) > 1e-6) resumeCorr = t;
    const throughDoor = (pos.x + PLAYER.hx > PB_DX0 && pos.x - PLAYER.hx < PB_DX1);
    if (crossed === null && throughDoor && dir * pos.z >= prCross - 1e-9) crossed = t;
    if (clearAt === null && dir * pos.z >= prClear - 1e-9) clearAt = t;
    const armed = o.k1c ? corrected : contact !== null;
    if (armed && crossed === null) {
      stillRun = (move < 1e-6) ? stillRun + dt : 0;
      if (stuck1 === null && stillRun >= T1 - 1e-9) stuck1 = t - stillRun;
      if (stuck2 === null && stillRun >= T2 - 1e-9) stuck2 = t - stillRun;
      win.push(t, move); w1 += move; w2 += move;
      while (i1 < win.length && win[i1] <= t - T1 + 1e-12) { w1 -= win[i1 + 1]; i1 += 2; }
      while (i2 < win.length && win[i2] <= t - T2 + 1e-12) { w2 -= win[i2 + 1]; i2 += 2; }
      const t0 = o.k1c ? tCorr : contact.t;
      if (swin1 === null && t - t0 >= T1 - 1e-9 && w1 < 0.1) swin1 = t - T1;
      if (swin2 === null && t - t0 >= T2 - 1e-9 && w2 < 0.1) swin2 = t - T2;
    }
    if (clearAt !== null || stuck2 !== null || t >= o.maxSec - 1e-9) { i++; break; }
  }
  PLAYER.autoJump = PB_AJ0;
  let cls1, cls2;
  if (o.k1c) {
    if (contact === null) { cls1 = cls2 = crossed !== null ? '直接进(未停住)' : '未过门(未停住)'; }
    else if (crossed !== null) { cls1 = cls2 = '停住→补侧向后过门'; }
    else {
      cls1 = (stuck1 !== null || swin1 !== null) ? '停住→补侧向后卡住' : '停住→补侧向后未过门';
      cls2 = (stuck2 !== null || swin2 !== null) ? '停住→补侧向后卡住' : '停住→补侧向后未过门';
    }
  } else if (crossed !== null) {
    cls1 = cls2 = contact ? '蹭框滑入' : '直接进';
  } else {
    cls1 = (stuck1 !== null || swin1 !== null) ? '卡住' : '滑离未过门';
    cls2 = (stuck2 !== null || swin2 !== null) ? '卡住' : '滑离未过门';
  }
  return {cls1: cls1, cls2: cls2, contact: contact, resume: resume, crossed: crossed, clear: clearAt,
    slide: (contact && resume) ? Math.abs(resume.x - contact.x) : null,
    stuck1: stuck1, stuck2: stuck2, swin1: swin1, swin2: swin2,
    tCorr: tCorr, resumeCorr: resumeCorr, misfires: misfires, obX: obX, obZ: obZ, maxY: maxY,
    touchFrames: touchFrames, frames: i, tEnd: t, end: {x: pos.x, y: pos.y, z: pos.z}};
}
`;

/* ================= 建引擎 ================= */
const PROFILES = [
  ['P1', [1 / 60], '60 帧·稳'],
  ['P2', [0.0125, 0.0208, 0.0167, 0.0143, 0.0189], '60 帧·抖动(12.5/20.8/16.7/14.3/18.9 ms 循环)'],
  ['P3', [1 / 30], '30 帧'],
  ['P4', [0.05], '20 帧(主循环 dt 上限 0.05)'],
  ['P5', [1 / 120], '120 帧'],
];
const PRO = {};
PROFILES.forEach((p) => { PRO[p[0]] = p[1]; });

let run = null;
let P = null;                      /* 基线 PLAYER(vm 实读) */
/* call: 表达式的值在 vm 内先 JSON.stringify 再传回(对象/数组/标量通用); voidCall: 无返回值的调用 */
const call = (expr) => JSON.parse(run('JSON.stringify(' + expr + ')', 'probe/call'));
const voidCall = (expr) => run(expr, 'probe/void');
const trial = (o) => call('PB_run(' + JSON.stringify(o) + ')');

function boot() {
  const ctx = vm.createContext({console: quiet});
  run = (src, name) => vm.runInContext(src, ctx, {filename: name});
  BASELINE_FILES.forEach((f) => run(fs.readFileSync(path.join(BASE, f), 'utf8'), f));
  run('var keys = {}; var touchMove = {x: 0, y: 0}; var touchSprint = false;', 'input.js(占位)');
  run(DRIVER, 'probe/driver');
}

/* ================= 试次规格 ================= */
const baseYaw = (dir) => (dir > 0 ? PI : 0);
const walkKeys = (sprint, extra) => (sprint ? ['KeyW', 'ShiftLeft'] : ['KeyW']).concat(extra || []);

/* K1-a: 门洞中线上, 门外 2 格(离门格中心 2 格; 门格占 z 30..31, 中心 30.5) */
function straight(dir, sprint) {
  return {dir: dir, x0: CX, z0: ZW + 0.5 - dir * 2, yaw: baseYaw(dir), in0: {keys: walkKeys(sprint)}};
}
/* K1-b: 门外 4 格, 站在穿过门心的斜线上, 沿线朝门心走。side=+1 东漂 / -1 西漂 */
function diag(dir, deg, side, sprint, viaKeys) {
  const th = deg * RAD;
  if (viaKeys) {          /* 桌面 45° = W+A / W+D(相对视线的固定 45°) */
    const eastKey = dir > 0 ? 'KeyA' : 'KeyD';
    const westKey = dir > 0 ? 'KeyD' : 'KeyA';
    return {dir: dir, x0: CX - side * 4 * Math.SQRT1_2, z0: ZW + 0.5 - dir * 4 * Math.SQRT1_2, yaw: baseYaw(dir),
      in0: {keys: walkKeys(sprint, [side > 0 ? eastKey : westKey])}};
  }
  return {dir: dir, x0: CX - side * 4 * Math.sin(th), z0: ZW + 0.5 - dir * 4 * Math.cos(th),
    yaw: baseYaw(dir) + side * dir * th, in0: {keys: walkKeys(sprint)}};
}
/* K1-c: 门洞中线偏 side*0.3 格, 门外 2 格; 直推到停住, hold 秒后不松前进、补一个朝门心的侧向(A/D = 45°) */
function k1c(dir, side, sprint) {
  const eastKey = dir > 0 ? 'KeyA' : 'KeyD';
  const westKey = dir > 0 ? 'KeyD' : 'KeyA';
  const s = straight(dir, sprint);
  s.x0 = CX + side * 0.3;
  s.k1c = {keys: [side > 0 ? westKey : eastKey], hold: 0.2};
  return s;
}
/* 触屏: 相机正对门, 摇杆推向世界航向 (ux,uz), 推幅 mag, 自动跳开 */
function touchTrial(dir, ux, uz, mag, x0, z0) {
  return {dir: dir, x0: x0, z0: z0, yaw: baseYaw(dir), autoJump: true, in0: {touch: [ux, uz, mag]}};
}
/* 十二试次格。driftSide = K1-b 的横向漂移方向(+1 东漂 / -1 西漂, K1-a、K1-c 不受影响);
   viaKeys45 = K1-b 45° 用 W+A / W+D(桌面脚本做法), 否则用转视角。 */
function cellList(dir, driftSide, viaKeys45) {
  const s = driftSide;
  const cells = [
    {id: 'K1-a', sub: '直进·步行', spec: straight(dir, false)},
    {id: 'K1-a', sub: '直进·疾跑', spec: straight(dir, true)},
  ];
  for (const deg of [15, 30, 45]) for (const sp of [false, true]) {
    cells.push({id: 'K1-b', sub: '斜进 ' + deg + '°·' + (sp ? '疾跑' : '步行') + (s > 0 ? '' : '(西漂)') + (deg === 45 && viaKeys45 ? '(W+A)' : ''),
      spec: diag(dir, deg, s, sp, deg === 45 && viaKeys45)});
  }
  for (const side of [1, -1]) for (const sp of [false, true]) {
    const sideName = dir > 0 ? (side > 0 ? '偏左(东偏 0.3)' : '偏右(西偏 0.3)') : (side > 0 ? '东偏 0.3' : '西偏 0.3');
    cells.push({id: 'K1-c', sub: sideName + '·' + (sp ? '疾跑' : '步行'), spec: k1c(dir, side, sp)});
  }
  return cells;
}

function runTrial(spec, prof, extra) {
  const dts = PRO[prof];
  const minDt = Math.min.apply(null, dts);
  const o = Object.assign({dts: dts, maxSec: MAXSEC, maxFrames: Math.ceil(MAXSEC / minDt) + 2}, spec, extra || {});
  return trial(o);
}
const isStuck = (cls) => /卡住/.test(cls);
const passed = (r) => r.crossed !== null && !isStuck(r.cls2) && !isStuck(r.cls1);
const shortCls = (cls) => cls.replace('停住→补侧向后过门', '过门').replace('蹭框滑入', '蹭框').replace('直接进', '直进');
function lateMarks(r) {          /* 令文直读口径: 碰框后 T 秒内未整体过门 */
  const d = since(r.crossed, r.contact ? r.contact.t : null);
  if (d === null) return '';
  return (d > 2 ? ' ⚠超2s' : '') + (d > 1 ? ' ⚠超1s' : '');
}
/* 主矩阵一行的读数列: 末列 = 自起步到整体过门的绝对秒数(稿面「从起步到过门的总用时」可比) */
function fieldCols(r, isC) {
  if (isC) return [r.contact ? 'z=' + f2(r.contact.z) : '未停住',
    f3(since(r.resumeCorr, r.tCorr)), f3(since(r.crossed, r.tCorr)), f3(since(r.crossed, r.contact ? r.contact.t : null)) + lateMarks(r), f3(r.crossed)];
  return [r.contact ? 'x偏' + f3(r.contact.x - CX) : '未碰框', f3(r.slide),
    f3(since(r.resume ? r.resume.t : null, r.contact ? r.contact.t : null)),
    f3(since(r.crossed, r.contact ? r.contact.t : null)) + lateMarks(r), f3(r.crossed)];
}

/* ================= 基线核验 ================= */
let baseOk = true;
let fullSha = '?';
let mainSha = '?';
const baseRows = [];
const chain = {tip: '?', ancestor: false, docBase: '?', docMain: '?', docBytes: '?'};
try {
  fullSha = git(['rev-parse', REV]).toString('utf8').trim();
  mainSha = git(['rev-parse', MAIN]).toString('utf8').trim();
  chain.tip = git(['rev-parse', FWT]).toString('utf8').trim();
  try { git(['merge-base', '--is-ancestor', REV, FWT]); chain.ancestor = true; } catch (e) { chain.ancestor = false; }
  chain.docBase = git(['ls-tree', REV, SPEC_DOC]).toString('utf8').trim().split(/\s+/)[2];
  /* main 侧一律用启动时解析好的 mainSha 取数(不再重解析分支名): 保证头部记的 sha 与实际比对的是同一个提交 */
  chain.docMain = git(['ls-tree', mainSha, SPEC_DOC]).toString('utf8').trim().split(/\s+/)[2];
  chain.docBytes = git(['cat-file', '-s', chain.docBase]).toString('utf8').trim();
  for (const f of BASELINE_FILES) {
    const buf = fs.readFileSync(path.join(BASE, f));
    const treeBlob = git(['ls-tree', REV, f]).toString('utf8').trim().split(/\s+/)[2];
    const disk = blobOf(buf);
    if (treeBlob !== disk) baseOk = false;
    baseRows.push({file: f, bytes: buf.length, tree: treeBlob, disk: disk, ok: treeBlob === disk});
  }
} catch (e) {
  baseOk = false;
  baseRows.push({file: '(取数失败)', bytes: 0, tree: '?', disk: '?', ok: false, msg: String(e && e.message ? e.message : e)});
}

/* ================= 各节 ================= */
function s0() {
  head('S0 自检 · 布景 / 数值对账 / 输入方向 / 走速 / 卡住探测器');
  voidCall('PB_build("door1")');
  P = call('PLAYER');
  out('- 布景 door1 完整性核验: 「' + call('PB_check("door1")') + '」(空 = 完好) · 世界 ' + call('WORLD_W') + '×' + call('WORLD_D') + '×' + call('WORLD_H') +
    ' · IS_TOUCH=' + call('IS_TOUCH') + ' · PLAYER.autoJump 缺省=' + P.autoJump);
  out('- PLAYER(基线实读): ' + JSON.stringify({hx: P.hx, hz: P.hz, height: P.height, eye: P.eye, modelScale: P.modelScale,
    speed: P.speed, sprint: P.sprint, jump: P.jump, gravity: P.gravity, flyVert: P.flyVert, fallCap: P.fallCap, substep: P.substep}));
  const exp = {hx: 0.3, hz: 0.3, modelScale: 0.9375, speed: 4.317, sprint: 5.612, jump: 8.6, gravity: 26.0, flyVert: 7.0, fallCap: -30};
  const bad = Object.keys(exp).filter((k) => P[k] !== exp[k]);
  out('- vm 八项对账(对规格值 0.3 / 0.9375 / 4.317 / 5.612 / 8.6 / 26.0 / 7.0 / -30): ' + (bad.length ? 'MISMATCH ' + bad.join(',') : 'OK'));

  out('');
  out('输入方向自检(引擎同式算出的 dx/dz; 期望: yaw=π 面南 +z, D→西 -x, A→东 +x; yaw=0 面北 -z, D→东, A→西):');
  const dirs = [];
  const probes = [
    ['yaw=π · W', PI, {keys: ['KeyW']}], ['yaw=π · D', PI, {keys: ['KeyD']}], ['yaw=π · A', PI, {keys: ['KeyA']}],
    ['yaw=π · W+A(向东偏 45°)', PI, {keys: ['KeyW', 'KeyA']}], ['yaw=π+15° · W(东漂)', PI + 15 * RAD, {keys: ['KeyW']}],
    ['yaw=π+45° · W(东漂)', PI + 45 * RAD, {keys: ['KeyW']}], ['yaw=π-30° · W(西漂)', PI - 30 * RAD, {keys: ['KeyW']}],
    ['yaw=0 · W', 0, {keys: ['KeyW']}], ['yaw=0 · D', 0, {keys: ['KeyD']}], ['yaw=0 · A', 0, {keys: ['KeyA']}],
    ['yaw=-30° · W(东漂·向北走)', -30 * RAD, {keys: ['KeyW']}],
    ['触屏 yaw=π · 航向东偏 30° · 推幅 0.6', PI, {touch: [Math.sin(30 * RAD), Math.cos(30 * RAD), 0.6]}],
    ['触屏 yaw=π · 航向前 · 推幅 1.0', PI, {touch: [0, 1, 1.0]}],
  ];
  for (const d of probes) {
    const v = call('PB_setProbe(' + JSON.stringify(d[2]) + ',' + d[1] + ')');
    dirs.push([d[0], f4s(v[0]), f4s(v[1]), 'len=' + v[2].toFixed(3), 'touchSprint=' + call('touchSprint')]);
  }
  call('PB_setProbe(null, 0)');
  table(['输入', 'dx', 'dz', '输入向量长度(归一前)', '触屏疾跑标志'], dirs);

  out('');
  out('走速自检(无墙处 x=3.5 直走约 1 s; 位移应 = 速度 × 实际仿真时长 —— 抖动剖面下时长不是整 1 s):');
  const sp = [];
  for (const sprint of [false, true]) for (const prof of ['P1', 'P2', 'P3', 'P4', 'P5']) {
    const r = runTrial({dir: ENTER, x0: 3.5, z0: 20, yaw: PI, in0: {keys: walkKeys(sprint)}}, prof, {maxSec: 1});
    const want = (sprint ? P.sprint : P.speed) * r.tEnd;
    const moved = r.end.z - 20;
    sp.push([sprint ? '疾跑' : '步行', prof, f6(r.tEnd), f6(moved), f6(want), Math.abs(moved - want) < 1e-9 ? '一致' : '⚠偏差']);
  }
  table(['步态', '剖面', '实际仿真时长(s)', '位移 z', '速度×时长', '核'], sp);

  out('');
  out('卡住探测器阳性(带外直推: 中线偏 +0.45, 不补侧向 —— 按几何就该停住):');
  const sc = [];
  for (const prof of ['P1', 'P3', 'P4']) {
    const r = runTrial({dir: ENTER, x0: CX + 0.45, z0: ZW - 1.5, yaw: PI, in0: {keys: walkKeys(false)}}, prof);
    /* stuckN / swinN 是「停住开始 / 窗口起点」的时刻; 判卡触发时刻 = 它 + T */
    const ct = r.contact ? r.contact.t : null;
    sc.push([prof, r.cls2, r.cls1, f3(ct), f3(since(r.stuck1 === null ? null : r.stuck1 + 1, ct)),
      f3(since(r.stuck2 === null ? null : r.stuck2 + 2, ct)), r.swin1 === null ? '未判' : '判卡 @+' + f3(since(r.swin1 + 1, ct)) + 's',
      r.swin2 === null ? '未判' : '判卡 @+' + f3(since(r.swin2 + 2, ct)) + 's', f2(r.end.z)]);
  }
  table(['剖面', '判定 T=2.0', '判定 T=1.0', '碰框 t', '连续口径触发 T=1.0(自碰框 s)', '连续口径触发 T=2.0(自碰框 s)', '窗口口径触发 T=1.0(自碰框)', '窗口口径触发 T=2.0(自碰框)'], sc);
  out('');
  out('- 期望: 两个口径都判「卡住」, 且都在碰框后整 1.0 s / 2.0 s 触发 —— 探测器不是空的。');
}

let GATE1 = null;
function mainMatrix() {
  voidCall('PB_build("door1")');
  head('M 主矩阵 · 表 K-1 十二试次格 × 5 种帧时序剖面(进门向 · 桌面键鼠 · 自动跳关)');
  out('起步位: K1-a / K1-c 离门格中心 2 格(z=28.5); K1-b 离门心 4 格、沿穿过门心的斜线(x=12.5-4sinθ, z=30.5-4cosθ)。');
  out('K1-c 停住后 0.2 s 补侧向(A/D = 45°)。K1-b 45° 走 W+A(脚本规定的桌面做法), 与鼠标转视角 45° 的等价性见 S7。');
  out('列义: 「判定」= 卡住两阈值各自的类别; 蹭框滑距 / 恢复前进 = 稿面「蹭框 X 格 / 约 N 秒」的同名量, 自碰框起算。');
  const cells = cellList(ENTER, 1, true);
  const rowsA = [];
  const rowsC = [];
  const byCell = [];
  const cnt = {stuck2: 0, stuck1: 0, late2: 0, late1: 0, mis: 0, n: 0, win: 0};
  for (const c of cells) {
    const per = [];
    for (const p of PROFILES) {
      const r = runTrial(c.spec, p[0]);
      const isC = !!c.spec.k1c;
      (isC ? rowsC : rowsA).push([c.id, c.sub, p[0], r.cls2, r.cls1].concat(fieldCols(r, isC), [String(r.misfires)]));
      cnt.n++;
      if (isStuck(r.cls2)) cnt.stuck2++;
      if (isStuck(r.cls1)) cnt.stuck1++;
      const d = since(r.crossed, r.contact ? r.contact.t : null);
      if (d !== null && d > 2) cnt.late2++;
      if (d !== null && d > 1) cnt.late1++;
      cnt.mis += r.misfires;
      if ((r.stuck1 === null) !== (r.swin1 === null) || (r.stuck2 === null) !== (r.swin2 === null)) cnt.win++;
      per.push(shortCls(r.cls2) + (r.cls1 !== r.cls2 ? '(T1:' + shortCls(r.cls1) + ')' : ''));
    }
    byCell.push([c.id, c.sub].concat(per));
  }
  table(['格', '试次', '剖面', '判定 T=2.0', '判定 T=1.0', '碰框位', '蹭框滑距(格)', '恢复前进(s)', '整体过门·自碰框(s)', '自起步到过门(s)', '误跳'], rowsA);
  out('');
  table(['格', '试次', '剖面', '判定 T=2.0', '判定 T=1.0', '停住位', '恢复前进·自补侧向(s)', '整体过门·自补侧向(s)', '整体过门·自停住(s)', '自起步到过门(s)', '误跳'], rowsC);
  out('');
  out('### M 汇总 · 每格 5 剖面的判定(T=2.0; 括号内为 T=1.0 下的不同类别)');
  table(['格', '试次', 'P1 60稳', 'P2 60抖', 'P3 30', 'P4 20', 'P5 120'], byCell);
  out('');
  out('- 卡住计数: T=2.0 = ' + cnt.stuck2 + ' / ' + cnt.n + ' · T=1.0 = ' + cnt.stuck1 + ' / ' + cnt.n +
    ' · 令文直读口径(碰框后 T 秒内未整体过门): T=2.0 = ' + cnt.late2 + ' · T=1.0 = ' + cnt.late1 +
    ' · 误跳合计 = ' + cnt.mis + '(桌面自动跳关) · 连续/窗口两口径不一致 = ' + cnt.win);
  GATE1 = cnt;
}

function s1() {
  head('S1 直进带 · K1-a 站位、中线偏 δ(步长 0.025) · 60 帧 · 步行 / 疾跑 · 不补侧向');
  const rows = [];
  const band = {};
  for (let k = -18; k <= 18; k++) {
    const d = k * 0.025;
    const cells = [];
    ['步行', '疾跑'].forEach((name, idx) => {
      const base = straight(ENTER, idx === 1);
      base.x0 = CX + d;
      const r = runTrial(base, 'P1');
      if (r.crossed !== null) {
        if (!band[name]) band[name] = {lo: d, hi: d};
        band[name].hi = d;
      }
      cells.push(r.crossed !== null ? (r.contact ? '蹭框进' : '直接进') : '停住(带外)');
    });
    rows.push([f3(d)].concat(cells));
  }
  table(['δ(格, + = 东偏)', '步行', '疾跑'], rows);
  out('');
  out('- 直进带(60 帧): 步行 δ ∈ [' + f3(band['步行'].lo) + ', ' + f3(band['步行'].hi) + '] · 疾跑 δ ∈ [' + f3(band['疾跑'].lo) + ', ' + f3(band['疾跑'].hi) +
    '] · 解析 = [-0.2, 0.2](门半宽 0.5 - 碰撞半宽 0.3)');
  out('');
  out('同站位停住后补侧向(朝门心, A/D = 45°, 0.2 s 后):');
  const rows2 = [];
  let badC = 0;
  let nC = 0;
  let minRes = Infinity;
  let maxRes = 0;
  for (const d of [0.225, 0.25, 0.275, 0.3, 0.325, 0.35, 0.4, 0.45]) for (const side of [1, -1]) {
    const cells = [];
    for (const sprint of [false, true]) {
      const s = straight(ENTER, sprint);
      s.x0 = CX + side * d;
      s.k1c = {keys: [side > 0 ? 'KeyD' : 'KeyA'], hold: 0.2};
      const r = runTrial(s, 'P1');
      nC++;
      if (!passed(r)) badC++;
      const res = since(r.resumeCorr, r.tCorr);
      if (res !== null) { minRes = Math.min(minRes, res); maxRes = Math.max(maxRes, res); }
      cells.push((r.crossed !== null ? '过门' : r.cls2) + ' 恢复' + f3(res) + 's 过门' + f3(since(r.crossed, r.tCorr)) + 's');
    }
    rows2.push([f3(side * d), cells[0], cells[1]]);
  }
  table(['δ(格)', '步行', '疾跑'], rows2);
  out('');
  out('- 补侧向后: 未过门 / 卡住 = ' + badC + ' / ' + nC + ' · 恢复前进(自补侧向) ' + f3(minRes) + '–' + f3(maxRes) + ' s。' +
    (badC === 0 ? '墙面平直, 停住后沿墙滑回门洞都能进; ' : '⚠ 有未过门; ') + '表 K-1「离门心 > 0.3 停住(带外)」说的是**不补侧向**的直推。');
}

function s2() {
  head('S2 K1-b 角度扫描 · 瞄准门心 · θ = 1..78°(步 1°) · 60 帧 · 步行 / 疾跑');
  out('上界 78°: 再大, 4 格外的起步盒前沿已压进门墙层(θ=79° 时 z0+0.3 = 30.03)。');
  const rows = [];
  let fail = 0;
  let n = 0;
  const maxRes = [0, 0];
  const maxCross = [0, 0];
  for (let deg = 1; deg <= 78; deg++) {
    const cells = [];
    [false, true].forEach((sprint, idx) => {
      const r = runTrial(diag(ENTER, deg, 1, sprint, false), 'P1');
      n++;
      if (!passed(r)) fail++;
      const res = since(r.resume ? r.resume.t : null, r.contact ? r.contact.t : null) || 0;
      const cr = since(r.crossed, r.contact ? r.contact.t : null) || 0;
      if (res > maxRes[idx]) maxRes[idx] = res;
      if (cr > maxCross[idx]) maxCross[idx] = cr;
      cells.push(r.contact === null ? '直接进' : (r.crossed !== null ? '蹭框进' : r.cls2), f3(r.slide), f3(res), f3(cr) + lateMarks(r));
    });
    rows.push([String(deg) + '°'].concat(cells));
  }
  table(['θ', '步行', '滑距', '恢复 s', '过门 s', '疾跑', '滑距', '恢复 s', '过门 s'], rows);
  out('');
  out('- 未过门 / 卡住 = ' + fail + ' / ' + n + ' · 恢复前进最久: 步行 ' + f3(maxRes[0]) + ' s · 疾跑 ' + f3(maxRes[1]) +
    ' s · 碰框到整体过门最久: 步行 ' + f3(maxCross[0]) + ' s · 疾跑 ' + f3(maxCross[1]) + ' s');
}

function s2b() {
  head('S2b 帧相位扫描 · K1-b 六格 · 60 帧稳 · 首帧 dt = (k/60)×(1/60), k = 0..59(推杆时机相对帧边界的相位)');
  const rows = [];
  for (const deg of [15, 30, 45]) for (const sprint of [false, true]) {
    let direct = 0;
    let slide = 0;
    let fail = 0;
    let maxRes = 0;
    let maxSlide = 0;
    for (let k = 0; k < 60; k++) {
      const r = runTrial(diag(ENTER, deg, 1, sprint, false), 'P1', {dt0: (k / 60) * (1 / 60)});
      if (r.crossed === null) fail++;
      if (r.contact === null) direct++;
      else slide++;
      if (r.resume) {
        maxRes = Math.max(maxRes, r.resume.t - r.contact.t);
        maxSlide = Math.max(maxSlide, r.slide);
      }
    }
    rows.push([(sprint ? '疾跑 ' : '步行 ') + deg + '°', String(direct), String(slide), f3(maxSlide), f3(maxRes), String(fail)]);
  }
  table(['试次格', '直接进相位数', '蹭框相位数', '最大蹭框滑距(格)', '最久恢复前进(s)', '未过门相位数'], rows);
}

/* 稿面复现: 表 K-1 斜进行在稿面同款 30 帧下的读数, 直接对稿面值 */
function s2c() {
  head('S2c 稿面复现 · 表 K-1 斜进行 · 稿面同款 30 帧 · 对稿面「蹭框 X 格 / 约 N 秒」');
  out('稿面探针(probe-door-slide.mjs)的「蹭框秒」= 恢复帧末时刻 − 碰框帧首时刻, 比本探针的「恢复前进」多算一帧(30 帧 = 0.033 s); 下表给出两种口径。');
  const paper = {15: ['直接进 / 疾跑约 0.07', '—'], 30: ['0.29', '约 0.17(疾跑 0.13)'], 45: ['0.61', '约 0.23(疾跑 0.17)'], 60: ['1.25', '约 0.37']};
  const rows = [];
  for (const deg of [15, 30, 45, 60]) {
    const cells = [];
    for (const sprint of [false, true]) {
      const r = runTrial(diag(ENTER, deg, 1, sprint, false), 'P3');
      if (r.contact === null) cells.push('直接进', '—', '—', '—', f3(r.crossed));
      else {
        const res = r.resume ? r.resume.t - r.contact.t : 0;
        cells.push(r.crossed !== null ? '蹭框进' : r.cls2, f3(r.slide), f3(res), f3(res + 1 / 30), f3(r.crossed));
      }
    }
    rows.push([String(deg) + '°', paper[deg][0], paper[deg][1]].concat(cells));
  }
  table(['θ', '稿面·滑距(格)', '稿面·蹭框秒', '步行', '步行滑距', '步行恢复 s', '步行恢复+1帧', '步行自起步过门 s',
    '疾跑', '疾跑滑距', '疾跑恢复 s', '疾跑恢复+1帧', '疾跑自起步过门 s'], rows);
  out('');
  out('- 稿面另记「自起步到整体越门」(对齐值, 60 帧): 步行约 1.12 / 1.25 / 1.37 s、疾跑约 0.85 / 0.95 / 1.05 s(15°/30°/45°)—— 对应主矩阵 P1 行的「自起步到过门」列; 上表末两列是 30 帧读数。');
}

function s3() {
  head('S3 瞄准容差 · 路径在门框近侧面(z=30)上偏离门心 δ · θ = 15/30/45/60 · 东漂 / 西漂 · 步行 / 疾跑 · 60 帧');
  out('进 = 6 s 内经门洞整体过门(绕过墙端不算)。解析上界 = 0.5 - hx + hz·tanθ = 0.2 + 0.3·tanθ。');
  out('δ 正向 = 横向分量要去的那一侧(东漂 +x / 西漂 -x); 起步位在该条线上、离门框平面 4 格(x = 12.5 + 侧向·(δ - 4sinθ), z = 30 - 4cosθ)。');
  const rows = [];
  for (const deg of [15, 30, 45, 60]) for (const side of [1, -1]) for (const sprint of [false, true]) {
    const th = deg * RAD;
    const res = [];
    for (let k = -100; k <= 120; k++) {
      const d = k / 100;
      const r = runTrial({dir: ENTER, x0: CX + side * (d - 4 * Math.sin(th)), z0: ZW - 4 * Math.cos(th),
        yaw: baseYaw(ENTER) + side * ENTER * th, in0: {keys: walkKeys(sprint)}}, 'P1');
      res.push({d: d, ok: r.crossed !== null, cls: r.cls2});
    }
    const ok = res.filter((x) => x.ok);
    const firstFail = res.find((x) => !x.ok);
    const stray = ok.filter((x) => firstFail && x.d > firstFail.d).length;   /* 首个不进点之后仍进的个数(应为 0) */
    rows.push([String(deg) + '°', side > 0 ? '东漂' : '西漂', sprint ? '疾跑' : '步行',
      ok.length ? f2(ok[0].d) : '—', ok.length ? f2(ok[ok.length - 1].d) : '—',
      firstFail ? f2(firstFail.d) + '(' + firstFail.cls + ')' : '无', f3(0.2 + 0.3 * Math.tan(th)), String(res.length), String(stray)]);
  }
  table(['θ', '横向', '步态', '最负 δ 仍进', '最正 δ 仍进', '首个不进的 δ(类别)', '解析上界', '扫描数', '首个不进点之后仍进的个数'], rows);
  out('');
  out('- 读法: 「最正 δ 仍进」= 瞄准容差上界(与解析上界比, 差的是帧量化); 首个不进点的类别应为「滑离未过门」(人物在走, 不是卡住)。');
}

function s4() {
  head('S4 镜像 · 出门向十二格 × 5 剖面');
  const rows = [];
  let bad = 0;
  let n = 0;
  for (const c of cellList(EXIT, 1, false)) {
    const per = [];
    for (const p of PROFILES) {
      const r = runTrial(c.spec, p[0]);
      n++;
      if (!passed(r)) bad++;
      per.push(shortCls(r.cls2) + (r.cls1 !== r.cls2 ? '(T1:' + shortCls(r.cls1) + ')' : ''));
    }
    rows.push([c.id, c.sub].concat(per));
  }
  table(['格', '试次', 'P1 60稳', 'P2 60抖', 'P3 30', 'P4 20', 'P5 120'], rows);
  out('');
  out('- 出门向: 未过门 / 卡住 = ' + bad + ' / ' + n);
  out('');
  out('进门向西漂(主矩阵 K1-b 的左右镜像)十二格 × P1 / P3:');
  const rows2 = [];
  let bad2 = 0;
  let n2 = 0;
  for (const c of cellList(ENTER, -1, false)) {
    const per = [];
    for (const p of ['P1', 'P3']) {
      const r = runTrial(c.spec, p);
      n2++;
      if (!passed(r)) bad2++;
      per.push(shortCls(r.cls2) + (r.contact ? '(滑' + f3(r.slide) + ' 恢复' + f3(since(r.resume ? r.resume.t : null, r.contact.t)) + ')' : ''));
    }
    rows2.push([c.id, c.sub].concat(per));
  }
  table(['格', '试次', 'P1', 'P3'], rows2);
  out('');
  out('- 进门向西漂: 未过门 / 卡住 = ' + bad2 + ' / ' + n2);
}

function s5() {
  head('S5 触屏仿真 · 进 / 出两向 × 直进 / 15° / 30° / 45° × 摇杆满幅(疾跑) / 0.8 / 0.6(步行) × 60 帧 / 30 帧 · 自动跳开');
  out('摇杆模型照 input.js joyMove: touchMove = 推幅 × 航向; 疾跑 = 推幅 > 0.92 且前向分量 > 0.6(偏角 < 约 53°); 推幅不调速(physics 归一)。');
  const rows = [];
  let mis = 0;
  let bad = 0;
  let n = 0;
  for (const dir of [ENTER, EXIT]) for (const deg of [0, 15, 30, 45]) for (const mag of [1.0, 0.8, 0.6]) {
    const th = deg * RAD;
    const far = deg === 0 ? 2 : 4;
    const spec = touchTrial(dir, Math.sin(th), dir * Math.cos(th), mag, CX - 4 * Math.sin(th), ZW + 0.5 - dir * far * Math.cos(th));
    const cells = [];
    for (const p of ['P1', 'P3']) {
      const r = runTrial(spec, p);
      n++;
      mis += r.misfires;
      if (!passed(r)) bad++;
      cells.push((r.crossed !== null ? '过门' : r.cls2) + ';跳' + r.misfires + ';' + (r.contact ? '恢复' + f3(since(r.resume ? r.resume.t : null, r.contact.t)) + 's' : '未碰框'));
    }
    rows.push([dir > 0 ? '进门' : '出门', deg === 0 ? '直进' : deg + '°', mag === 1 ? '满幅·疾跑' : mag + '·步行', cells[0], cells[1]]);
  }
  table(['向', '航向', '摇杆', '60 帧', '30 帧'], rows);
  out('');
  out('- 门洞场景误跳合计 = ' + mis + ' / ' + n + ' 试次(T-W8 已并, 应 0) · 未过门 / 卡住 = ' + bad);
  out('');
  out('阳性对照(确认修掉的是误触发、不是把自动跳修没了): 1 格台阶坎前推摇杆 ——');
  voidCall('PB_build("step1")');
  const stepCheck = call('PB_check("step1")');
  const pr = [];
  for (const mag of [1.0, 0.8, 0.6, 0.3]) {
    const r = runTrial(touchTrial(ENTER, 0, 1, mag, CX, ZW - 1.5), 'P1');
    pr.push(['推幅 ' + mag, mag > 0.92 ? '疾跑' : '步行', r.misfires + ' 次', f2(r.end.y), r.crossed !== null ? '上坎' : '未上坎']);
  }
  table(['摇杆', '步态', '自动跳', '终脚高', '结果'], pr);
  out('');
  out('- 台阶布景完整性(跑前核验): 「' + stepCheck + '」(空 = 完好)');
  voidCall('PB_build("door1")');
}

function s6() {
  voidCall('PB_build("door1")');
  head('S6 K1-c 偏移扫描 · 中线偏 δ · 补侧向倾角 15° / 30° / 45°(摇杆拨向门心) · 步行 / 疾跑 · 60 帧');
  out('直推到停住, 0.2 s 后摇杆拨向门心(前向分量 cos 倾角、横向分量 sin 倾角)。恢复 / 过门均自补侧向起算。');
  const rows = [];
  let bad = 0;
  let n = 0;
  let noStop = 0;                      /* 未停住即进的试次数(按几何应为 0) */
  for (const d of [0.225, 0.25, 0.275, 0.3, 0.325, 0.35, 0.4]) for (const side of [1, -1]) for (const sprint of [false, true]) {
    const mag = sprint ? 1.0 : 0.8;
    const cells = [];
    for (const tilt of [15, 30, 45]) {
      const th = tilt * RAD;
      const r = runTrial({dir: ENTER, x0: CX + side * d, z0: ZW - 1.5, yaw: PI, in0: {touch: [0, 1, mag]},
        k1c: {touch: [-side * Math.sin(th), Math.cos(th), mag], hold: 0.2}}, 'P1');
      n++;
      if (!passed(r)) bad++;
      if (r.contact === null) noStop++;
      cells.push(tilt + '°:' + (r.contact === null ? '未停住' : (r.crossed !== null ? '过' : r.cls2)) +
        ' 恢复' + f3(since(r.resumeCorr, r.tCorr)) + ' 过门' + f3(since(r.crossed, r.tCorr)));
    }
    rows.push([f3(side * d), sprint ? '疾跑' : '步行'].concat(cells));
  }
  table(['δ(格, + = 东偏)', '步态', '倾角 15°', '倾角 30°', '倾角 45°'], rows);
  out('');
  out('- 未过门 / 卡住 = ' + bad + ' / ' + n + ' · 先停住的 = ' + (n - noStop) + ' / ' + n + '(未停住即进 = ' + noStop + ')');
  out('');
  out('对照 · K1-c 站位直推、**不补**侧向(δ = ±0.3, 步行 / 疾跑, 60 帧):');
  const cr = [];
  let crStuck = 0;
  for (const side of [1, -1]) for (const sprint of [false, true]) {
    const s = straight(ENTER, sprint);
    s.x0 = CX + side * 0.3;
    const r = runTrial(s, 'P1');
    const ct = r.contact ? r.contact.t : null;     /* stuckN = 停住开始的时刻; 触发时刻 = 它 + T */
    if (isStuck(r.cls2) && isStuck(r.cls1)) crStuck++;
    cr.push([f3(side * 0.3), sprint ? '疾跑' : '步行', r.cls2, r.cls1, f2(r.end.z), f3(since(r.stuck1 === null ? null : r.stuck1 + 1, ct)),
      f3(since(r.stuck2 === null ? null : r.stuck2 + 2, ct))]);
  }
  table(['δ', '步态', '判定 T=2.0', '判定 T=1.0', '终 z', '连续口径触发 T=1.0(自碰框 s)', '连续口径触发 T=2.0(自碰框 s)'], cr);
  out('');
  out('- 两阈值都判「卡住」的 = ' + crStuck + ' / 4(稿面「先停住(按几何就该停)」; 末两列是触发时刻, 应为 1.000 / 2.000)。');
  out('');
  out('对照 · 站门洞正前、斜着推 = 没瞄门(表 K-1 末行「进不去」; 稿面「推歪」不记卡住):');
  const mr = [];
  let mrOk = 0;
  for (const psi of [10, 15, 30]) {
    const r = runTrial({dir: ENTER, x0: CX, z0: ZW - 1.5, yaw: PI + psi * RAD, in0: {keys: walkKeys(false)}}, 'P1');
    const stuckAny = [r.stuck1, r.swin1, r.stuck2, r.swin2].some((v) => v !== null);
    const ok = r.crossed === null && !stuckAny;
    if (ok) mrOk++;
    mr.push([String(psi) + '°(向东)', r.cls2, r.cls1, r.contact ? '碰框 z=' + f2(r.contact.z) : '未碰框', f2(r.end.x), f2(r.end.z),
      ok ? '四口径都不判卡' : (stuckAny ? '⚠ 判卡' : '⚠ 过门了')]);
  }
  table(['偏离门法线', '判定 T=2.0', '判定 T=1.0', '碰框', '终 x', '终 z', '卡住口径'], mr);
  out('');
  out('- 期望: 碰框后沿墙向东滑离(人物在走), 6 s 内不经门洞过门, 不属「卡住」。实得符合 = ' + mrOk + ' / 3。');
  out('');
  out('直推允许歪多少(稿 §4.4「直推允许歪多少」的同款站位; 0.1° 步长, 60 帧):');
  const dr = [];
  for (const sprint of [false, true]) for (const st of [['K1-a 站位·进门向(离门格中心 2 格)', ENTER, 2], ['屋内离墙 3 格·出门向', EXIT, 3]]) {
    let hi = null;
    let lo = null;
    for (let k = 0; k <= 200; k++) {
      const psi = k / 10;
      const r = runTrial({dir: st[1], x0: CX, z0: ZW + 0.5 - st[1] * st[2], yaw: baseYaw(st[1]) + st[1] * psi * RAD, in0: {keys: walkKeys(sprint)}}, 'P1');
      if (r.crossed !== null) hi = psi; else if (lo === null) lo = psi;
    }
    const d = st[2] - 0.5 - P.hz;
    dr.push([st[0], sprint ? '疾跑' : '步行', f2(hi), f2(lo), f2(Math.atan(0.2 / d) / RAD)]);
  }
  table(['站位', '步态', '仍过门的最大歪角(°)', '首个进不了的歪角(°)', '解析 atan(0.2 / 起步到贴框距离)(°)'], dr);
}

function s7() {
  head('S7 输入等价 · 斜进 45°: W+A(固定 45°) 对 鼠标转视角 45° + W');
  const rows = [];
  for (const sprint of [false, true]) for (const p of ['P1', 'P3']) {
    const a = runTrial(diag(ENTER, 45, 1, sprint, true), p);
    const b = runTrial(diag(ENTER, 45, 1, sprint, false), p);
    const dmax = Math.max(Math.abs(a.end.x - b.end.x), Math.abs(a.end.z - b.end.z));
    rows.push([sprint ? '疾跑' : '步行', p, f6(dmax), a.cls2 + ' / ' + b.cls2, dmax < 1e-9 ? '等价' : '⚠不等价']);
  }
  table(['步态', '剖面', '终点最大坐标差(格)', '判定(W+A / 转视角)', '核'], rows);
}

function g4() {
  head('G4 门槛④ · 偏离四参数与 CAM 块: ' + REV + ' 对 main(' + mainSha.slice(0, 7) + ')逐字核对');
  const blobShaAt = (rev) => git(['rev-parse', rev + ':js/config.js']).toString('utf8').trim();
  out('- 比对对象(blob 不随分支前进而变): 基线 ' + REV + ':js/config.js = ' + blobShaAt(REV) + ' · main(' + mainSha.slice(0, 7) + '):js/config.js = ' + blobShaAt(mainSha));
  const baseText = showText(REV, 'js/config.js');
  const mainText = showText(mainSha, 'js/config.js');
  const block = (text, startRe) => {
    const lines = text.split('\n');
    const s = lines.findIndex((l) => startRe.test(l));
    if (s < 0) return null;
    let depth = 0;
    for (let i = s; i < lines.length; i++) {
      for (const ch of lines[i]) { if (ch === '{') depth++; else if (ch === '}') depth--; }
      if (depth <= 0) return {start: s + 1, end: i + 1, lines: lines.slice(s, i + 1)};
    }
    return null;
  };
  const pb = block(baseText, /^const PLAYER = \{/);
  const pm = block(mainText, /^const PLAYER = \{/);
  const cb = block(baseText, /^const CAM = \{/);
  const cm = block(mainText, /^const CAM = \{/);
  let fail = 0;
  out('口径(沿上一轮 t1b-gate4-check.mjs): 「偏离四参数」= PO 裁定维持现仓值的 PLAYER.jump / gravity / flyVert / fallCap 四项; 对齐四项(hx/hz · modelScale · speed / sprint)本就与 main 不同, 不在门槛内。');
  for (const key of ['jump', 'gravity', 'flyVert', 'fallCap']) {
    const re = new RegExp('(?<![\\w.])' + key + '\\s*:\\s*(-?[\\d.]+)');
    const pick = (blk) => blk.lines.map((l) => l.match(re)).filter(Boolean).map((m) => m[0]);
    const hb = pick(pb);
    const hm = pick(pm);
    const same = hb.length === hm.length && hb.every((v, i) => v === hm[i]);
    if (!same) fail++;
    out('- ' + (same ? 'SAME' : 'DIFF') + '  PLAYER.' + key + ': 基线[' + hb.join(' | ') + '] 对 main[' + hm.join(' | ') + ']');
  }
  const camSame = !!cb && !!cm && cb.lines.join('\n') === cm.lines.join('\n');
  if (!camSame) fail++;
  out('- ' + (camSame ? 'SAME' : 'DIFF') + '  CAM 块: 基线 config.js 行 ' + (cb ? cb.start + '-' + cb.end : '未找到') + ' 对 main 行 ' + (cm ? cm.start + '-' + cm.end : '未找到') + ' · ' + (cb ? cb.lines.length : 0) + ' 行');
  out('');
  out('PLAYER 块按键逐值对照(值 = 冒号后、逗号与注释前的原文; 期望只有对齐四项 hx/hz · modelScale · speed · sprint 为「异」):');
  /* 一行可含多键(hx: 0.3, hz: 0.3, ...): 键须在行首或逗号之后 */
  const keyVals = (blk) => {
    const m = [];
    for (const l of blk.lines) {
      const code = l.replace(/\/\/.*$/, '').replace(/\/\*.*$/, '').trim();
      if (!code || /^[()/*]/.test(code)) continue;         /* 纯注释行 / 块首尾 */
      const re = /(?:^|,)\s*([A-Za-z]+)\s*:\s*([^,]+)/g;
      let mm;
      while ((mm = re.exec(code)) !== null) m.push([mm[1], mm[2].trim()]);
    }
    return m;
  };
  const kb = keyVals(pb);
  const km = keyVals(pm);
  const keyRows = [];
  let keyDiff = 0;
  for (let i = 0; i < Math.max(kb.length, km.length); i++) {
    const a = kb[i];
    const b = km[i];
    const same = !!a && !!b && a[0] === b[0] && a[1] === b[1];
    if (!same) keyDiff++;
    keyRows.push([String(i + 1), a ? '`' + a[0] + '`' : '(无)', a ? '`' + a[1] + '`' : '(无)', b ? '`' + b[0] + '`' : '(无)', b ? '`' + b[1] + '`' : '(无)', same ? '同' : '异']);
  }
  table(['#', '基线键', '基线值', 'main 键', 'main 值', '逐字'], keyRows);
  const diffKeys = [];
  for (let i = 0; i < Math.max(kb.length, km.length); i++) {
    const a = kb[i];
    const b = km[i];
    if (!(a && b && a[0] === b[0] && a[1] === b[1])) diffKeys.push((a ? a[0] : '?') + ':' + (a ? a[1] : '') + '→' + (b ? b[1] : ''));
  }
  out('');
  out('- 值不同的键: ' + keyDiff + ' 个 = ' + diffKeys.join(' · '));
  out('');
  out('PLAYER 块全文逐行对齐(最长公共子序列; 基线 ' + REV + ' 行 ' + (pb ? pb.start + '-' + pb.end : '?') + ' 对 main 行 ' + (pm ? pm.start + '-' + pm.end : '?') + '):');
  /* 按行号硬配对会把相同的行标成不同(两边注释行数不一样), 所以做逐行对齐 */
  const lcsRows = (a, b) => {
    const n = a.length;
    const m = b.length;
    const dp = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
    const rws = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { rws.push(['两边同', '`' + a[i].trim() + '`', '`' + b[j].trim() + '`', String(i + 1), String(j + 1)]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { rws.push(['仅基线', '`' + a[i].trim() + '`', '', String(i + 1), '']); i++; }
      else { rws.push(['仅 main', '', '`' + b[j].trim() + '`', '', String(j + 1)]); j++; }
    }
    while (i < n) { rws.push(['仅基线', '`' + a[i].trim() + '`', '', String(i + 1), '']); i++; }
    while (j < m) { rws.push(['仅 main', '', '`' + b[j].trim() + '`', '', String(j + 1)]); j++; }
    return rws;
  };
  const rows = (pb && pm) ? lcsRows(pb.lines, pm.lines) : [];
  table(['逐字', '基线行', 'main 行', '基线块内行', 'main 块内行'], rows);
  const cnt = {same: 0, base: 0, main: 0};
  for (const r of rows) { if (r[0] === '两边同') cnt.same++; else if (r[0] === '仅基线') cnt.base++; else cnt.main++; }
  out('');
  out('- 对齐统计: 两边逐字相同 ' + cnt.same + ' 行 · 仅基线 ' + cnt.base + ' 行 · 仅 main ' + cnt.main + ' 行。');
  out('');
  out('CAM 块全文(基线): ');
  for (const l of (cb ? cb.lines : [])) out('    ' + l);
  out('');
  out('- 附带(非门槛, 应当不同): 对齐四项 基线 = hx/hz ' + P.hx + '/' + P.hz + ' · modelScale ' + P.modelScale + ' · speed ' + P.speed + ' · sprint ' + P.sprint);
  const mm = /(?<![\w.])modelScale\s*:\s*([\d.]+)/.exec(mainText);
  out('- 附带(非门槛): main 的 modelScale = ' + (mm ? mm[1] : '?') + '; main 的 hx/hz/speed/sprint 见上表 PLAYER 块。');
  out('');
  out('**门槛④结论: ' + (fail === 0 ? 'PASS(四参数片段与 CAM 整块逐字相同)' : 'FAIL(' + fail + ' 项不同)') + '**');
}

function g23() {
  head('G23 门槛②③ · 几何前置量(相机 / 渲染面 —— vm 物理探针**不可判**, 下列只是前置量, 不是判定)');
  const CAMv = call('CAM');
  const PD = call('PD_ANIM');
  const mainText = showText(mainSha, 'js/config.js');
  const mm = /(?<![\w.])modelScale\s*:\s*([\d.]+)/.exec(mainText);
  const scaleMain = mm ? Number(mm[1]) : NaN;
  const PXU = 1 / 16;            /* mob-look-kit.js: const PX = 1 / 16(1 像素 = 1/16 格) */
  const FOV = 72;                /* world.js: new THREE.PerspectiveCamera(72, ...) 垂直视场 */
  const pxPerTan = (h) => h / (2 * Math.tan(FOV / 2 * RAD));
  out('- 相机(camera-rig.js, 默认 mode=1 第三人称·背后): 位置 = 眼睛(pos + eye) + 右×' + CAMv.shoulder + ' + 上×' + CAMv.lift + ' + 后×' + CAMv.dist +
    '; 防穿墙射线只打不透明块, 命中才按比例收拢。平视(pitch=0)满距时相机高 = 脚上 ' + f3(P.eye) + ' + ' + f3(CAMv.lift) + ' = ' + f3(P.eye + CAMv.lift) + ' 格, 准心线是这条高度上的水平线, 在人物轴线右侧 ' + f3(CAMv.shoulder) + ' 格。');
  const anti = call('(function () { var ox = -' + CAMv.shoulder + ', oy = ' + CAMv.lift + ', oz = -' + CAMv.dist +
    '; var len = Math.hypot(ox, oy, oz); return raycastVoxel({x: ' + CX + ', y: ' + (11 + P.eye) + ', z: ' + (ZW + 0.5) +
    '}, {x: ox / len, y: oy / len, z: oz / len}, len + 0.4, isOpaque); })()');
  out('- 站门洞正中(z=30.5)面南平视: 眼睛→相机防穿墙射线(引擎 raycastVoxel + isOpaque 实跑)= ' + JSON.stringify(anti) + ' —— null = 不命中 = 满距。');
  out('');
  out('②「满距平视下准心从未被人物挡」的前置量 —— 准心线高度带(脚上 ' + f3(P.eye + CAMv.lift) + ' ± 起伏 ≤ ' + f3(PD.PD_BOB_SPRINT) +
    ' 格)内各部件的横向半宽, 对比相机横移 ' + f3(CAMv.shoulder) + ' 格。人物朝向恒等于视线 yaw(avatar.js root.rotation.y = yaw), 张望转头 ≤ ' + PD.PD_LOOK_YAW + ' rad(仅静止时):');
  const look = PD.PD_LOOK_YAW;
  const rayH = P.eye + CAMv.lift;                      /* 准心线高度(脚上) */
  const bobMax = PD.PD_BOB_SPRINT;
  out('');
  out('    准心线高度 = 脚上 ' + f3(rayH) + ' 格; 模型只在走动时上浮(起伏 ≤ ' + f3(bobMax) + ' 格), 只在静止时张望转头(' + look + ' rad)—— 两者不同时出现。');
  const rows = [];
  const parts = [
    ['帽冠 10×10 px(y 29.5–32.5 px)', 5, 29.5, 32.5, '走动、或静止不张望'],
    ['帽冠(静止张望 ' + look + ' rad, 取对角)', 5 * (Math.cos(look) + Math.sin(look)), 29.5, 32.5, '静止且张望'],
    ['帽檐环 12×12 px(y 29–30 px)', 6, 29, 30, '仅疾跑起伏峰顶(环顶 ' + f3(30 * PXU * P.modelScale) + ' + ' + f3(bobMax) + ' > ' + f3(rayH) + ')'],
    ['头 8×8 px(y 24–32 px)', 4, 24, 32, '恒在, 横向被帽冠盖过(参考)'],
  ];
  for (const part of parts) {
    const cells = [];
    for (const sc of [P.modelScale, scaleMain]) {
      cells.push(f3(part[1] * PXU * sc) + ' / ' + f3(CAMv.shoulder - part[1] * PXU * sc));
    }
    rows.push([part[0], f3(part[2] * PXU * P.modelScale) + '–' + f3(part[3] * PXU * P.modelScale), part[4], cells[0], cells[1]]);
  }
  table(['部件(造型档案 player: humanoid 基座 + 帽骨)', '高度带(格, 脚上)', '何时落在准心线高度', '基线: 横向半宽 / 余量(格)', 'main(缩放 ' + scaleMain + '): 横向半宽 / 余量(格)'], rows);
  out('');
  out('- 读法: 余量 = 相机横移 ' + f3(CAMv.shoulder) + ' − 部件横向半宽; > 0 = 准心线在部件之外。最小余量 = 帽檐环在疾跑起伏峰顶处: 基线 ' + f3(CAMv.shoulder - 6 * PXU * P.modelScale) +
    ' 格, main ' + f3(CAMv.shoulder - 6 * PXU * scaleMain) + ' 格。手臂(顶 22 px = 脚上 ' + f3(22 * PXU * P.modelScale) + ' 格)在准心线之下。**未分析**: 挥击 / 手持物抬臂姿态(动画面)。判定: **未判**(需开发机起服实看)。');
  out('');
  out('③「站 1 格宽门洞正中、平视, 头顶缝可见」的前置量 —— 人物静止于 (12.5, 脚 11, 30.5), 相机在门后(门外) z=' + f3(ZW + 0.5 - CAMv.dist) +
    ', 高 ' + f3(11 + P.eye + CAMv.lift) + '; 门楣底沿(高 13, z=30)距相机 ' + f3(CAMv.dist - 0.5) + ' 格:');
  const rows3 = [];
  for (const v of [['基线·戴帽(帽顶 32.5 px)', 32.5, 5, P.modelScale], ['基线·不戴帽(头顶 32 px)', 32, 4, P.modelScale],
    ['main·戴帽', 32.5, 5, scaleMain], ['main·不戴帽', 32, 4, scaleMain]]) {
    const top = 11 + v[1] * PXU * v[3];                         /* 模型顶高 */
    const near = ZW + 0.5 - v[2] * PXU * v[3];                  /* 模型近侧脸 z */
    const tanTop = (top - (11 + P.eye + CAMv.lift)) / (near - (ZW + 0.5 - CAMv.dist));
    const tanLintel = (13 - (11 + P.eye + CAMv.lift)) / (CAMv.dist - 0.5);
    const gap = tanLintel - tanTop;
    rows3.push([v[0], f4s(top - 11), f3(near), f4s(tanTop), f4s(tanLintel), f4s(gap),
      [720, 800, 1080].map((h) => f1px(gap * pxPerTan(h))).join(' / ')]);
  }
  table(['模型', '模型顶高(脚上·格)', '近侧脸 z', '顶沿仰角(tan)', '门楣底沿仰角(tan)', '缝(tan 差)', '画面上的缝高 px(视口高 720 / 800 / 1080)'], rows3);
  out('');
  out('- 缝 > 0 = 几何上门楣底沿高于人物头顶轮廓、其间看得到门洞另一侧。起伏 / 前倾只在走动时出现(静止为零)。判定: **未判**(需开发机起服实看)。');
}
const f1px = (v) => (v === null || v === undefined || Number.isNaN(v)) ? '—' : v.toFixed(1);

/* ================= 正文 ================= */
out('# T1b §4.8 开发机自测 · K-1 门洞仿真探针输出(丢弃式 · 开发机 Node 仿真 · 不是浏览器 / iPad 实测)');
out('# 基线: feat/world-tuning@' + REV + ' = ' + fullSha + ' · 比对主干 main = ' + mainSha + ' · node ' + process.version + (STAMP ? ' · ' + STAMP : ''));
out('# 装载: js/config.js + js/voxel.js 原文零改动(只读) + input.js 占位(var keys / touchMove / touchSprint) · 帧驱动 = 逐帧 physics(dt)');
out('# 取证链: ' + REV + ' 是 feat/world-tuning@' + chain.tip.slice(0, 7) + ' 的祖先 = ' + chain.ancestor + ' · 口径文本 W1-1 稿 blob 基线=' + String(chain.docBase).slice(0, 12) +
  ' main=' + String(chain.docMain).slice(0, 12) + ' 相同=' + (chain.docBase === chain.docMain) + ' bytes=' + chain.docBytes);
for (const b of baseRows) {
  out('# 基线核验 ' + b.file + ': bytes=' + b.bytes + ' 树内 blob=' + String(b.tree).slice(0, 12) + ' 落盘 blob=' + String(b.disk).slice(0, 12) +
    ' 一致=' + b.ok + (b.msg ? ' ' + b.msg : ''));
}
out('# 帧时序剖面(试次轴): ' + PROFILES.map((p) => p[0] + ' = ' + p[2]).join(' · ') + '。主循环是 rAF 变步长(dt 上限 0.05), 无定步累加器。');
out('# 判定口径: 碰框 = 沿输入方向前探 0.02 格会撞且本帧受阻(直进不碰框) · 整体过门 = 盒整体越过门墙层且此刻盒的 x 范围与门洞重叠(绕过墙端不算) · 卡住(连续口径) = 停着不走连续满 T 且未过门');
out('# T 双阈值: 令 = 2.0 s(主列) · 稿 §4.4 推荐 = 1.0 s(对照列); 「⚠超」= 令文直读口径(碰框后 T 秒内未整体过门)');

const t0 = Date.now();
if (!baseOk) {
  out('');
  out('【基线哈希不符 / 取数失败】不跑仿真。');
} else {
  try { boot(); } catch (e) { crashed++; out(''); out('【装具炸】引擎装载失败: ' + (e && e.stack ? e.stack : e)); }
}
if (run) {
  const sections = [['S0 自检 · 布景 / 数值对账 / 输入方向 / 走速 / 卡住探测器', s0], [null, mainMatrix], ['S1', s1], ['S2', s2], ['S2b', s2b], ['S2c', s2c],
    ['S3', s3], ['S4', s4], ['S5', s5], ['S6', s6], ['S7', s7], ['G4', g4], ['G23', g23]];
  for (const s of sections) {
    try { s[1](); } catch (e) { crashed++; out(''); out('【装具炸】' + s[0] + ': ' + (e && e.stack ? e.stack : e)); }
  }
  try {
    voidCall('PB_build("door1")');
    head('Z 收尾');
    out('- 末次重建 door1 完整性: 「' + call('PB_check("door1")') + '」(空 = 完好) · PLAYER.autoJump 已复位 = ' + call('PLAYER.autoJump === PB_AJ0'));
  } catch (e) { crashed++; out('【装具炸】收尾核验: ' + (e && e.stack ? e.stack : e)); }
}
out('');
out('# 收尾: 装具炸 ' + crashed + ' 处。口径重申: 全是开发机 Node 仿真读数; 观感与渲染不在此列。');
const text = L.join('\n') + '\n';
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, text, 'utf8');
process.stdout.write(text);
/* 用时不进输出文件(保证同输入同字节; 运行时刻经环境变量 T1B_STAMP 可选写入文件头) */
process.stderr.write('用时 ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s\n');
process.exitCode = !baseOk ? 2 : (crashed ? 1 : 0);
