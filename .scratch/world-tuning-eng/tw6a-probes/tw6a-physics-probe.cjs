#!/usr/bin/env node
/* PROTOTYPE / 探针(丢弃式, 不入库) —— T-W6a「格内细件」踩踏物理方案取证(architect 拆解件输入)
   ---------------------------------------------------------------------------------------
   问: 「人物 AABB <-> 格内碰撞盒」+「步高 0.6」能不能兑现 U1 定稿表 STEP-D / DB-S1..S11 的可观察判据?
   做法: 把仓库真的 js/config.js + js/voxel.js 装进 vm(只读), 起**三台引擎**跑同一套场景:
         A 现状      —— voxel.js 原文不动; 细件行虽登记, 整格判定把它们当整块(=今天若硬塞整块的口径)
         B 盒级      —— voxel.js 打 4 处最小文本补丁(落地/顶头/X 贴齐/Z 贴齐 改读盒), collides/raycastVoxel 重定义
         C 盒级+步高 —— B 再加 1 处补丁(stepMove 内的步高试探段)
       每处补丁断言「恰好命中一次」, 命中行号随输出落盘; 其余帧序(重力/流体/滑翔/自动跳/挤压兜底/
       篝火/落差)与仓库逐字节相同。怪物链装载真 js/mob-core.js, 并从 mobs.js / drops.js 抽出
       groundUnderAt / settle / restYAt 的真源文(仅把世界查询改名 PB_gtop 以便切换口径)。
   自检: S0 做「整块世界三台逐帧全等」「整数脚高处盒级 collides 与整格 collides 逐点等价」——
         自检不过, 后面的读数不可信。
   口径: 开发机 Node 数值仿真, 不是浏览器实跑、不是 iPad 实测; 只回答「算法形状对不对」。
   用法: node tw6a-physics-probe.cjs [仓根] [输出文件]
   纪律: 对仓库零写入(输出文件由参数指定, 由本脚本以 UTF-8 直写)。 */
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const ROOT = process.argv[2] || 'C:/Users/user/.local/share/opencode/worktree/1631a8/world-tuning';
const OUT = process.argv[3] || '';
const L = [];
let crashed = 0;
const out = (s) => { L.push(s == null ? '' : s); };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const quiet = {log() {}, warn() {}, error() {}};

let sha = '?';
try { sha = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], {encoding: 'utf8'}).trim(); } catch (e) { /* 留 ? */ }

/* ================= 最小文本补丁(对 voxel.js 原文; find 必须恰好命中一次) ================= */
const PATCHES = [
  {id: 'P1', on: 'step', title: 'stepMove(物理内箭头函数): 贴地水平受阻时试「抬一个步高, 目标位畅通且目标脚印下有 ≤ 步高的盒顶 ⇒ 接受整步」',
    find: '      if (collides(nx, ny, nz)) return {nx, ny, nz}; // 本步受阻',
    rep: [
      '      if (collides(nx, ny, nz)) {',
      '        if (axis !== 1 && PB_STEP_UP && onGround && vel.y <= 0.01) { // [探针] 步高段',
      '          if (!collides(nx, pos.y + PB_STEP, nz)) {',
      '            const top = PB_surfaceTop(nx, nz, pos.y + PB_STEP, pos.y);',
      '            if (top > pos.y && top <= pos.y + PB_STEP + 1e-4) {',
      '              pos.x = nx; pos.z = nz; pos.y = top; onGround = true; PB_STAT.steps++;',
      '              continue;',
      '            }',
      '          }',
      '          PB_STAT.stepFail++;',
      '        }',
      '        return {nx, ny, nz}; // 本步受阻',
      '      }'].join('\n')},
  {id: 'P2', on: 'box', title: '落地: 整格顶 -> 脚印下最高盒顶',
    find: '      pos.y = Math.floor(hitY.ny+1e-4)+1; onGround = true;',
    rep: '      { const top = PB_surfaceTop(pos.x, pos.z, pos.y, hitY.ny); pos.y = (top === -Infinity) ? Math.floor(hitY.ny+1e-4)+1 : top; } onGround = true; // [探针] 盒顶'},
  {id: 'P3', on: 'box', title: '顶头: 整格底 -> 头顶上最低盒底',
    find: '      pos.y = Math.floor(hitY.ny+PLAYER.height-1e-4)-PLAYER.height;',
    rep: '      { const bot = PB_ceilBottom(pos.x, pos.z, pos.y+PLAYER.height, hitY.ny+PLAYER.height); pos.y = (bot === Infinity) ? Math.floor(hitY.ny+PLAYER.height-1e-4)-PLAYER.height : bot-PLAYER.height; } // [探针] 盒底'},
  {id: 'P4', on: 'box', title: 'X 贴齐: 邻格入口面 -> 挡路盒的面坐标',
    find: '    if (vel.x > 0) pos.x = Math.floor(hitX.nx+PLAYER.hx-1e-4)-PLAYER.hx;\n    else pos.x = Math.floor(hitX.nx-PLAYER.hx+1e-4)+1+PLAYER.hx;',
    rep: '    { const fx = PB_leadFace(0, vel.x > 0 ? 1 : -1, hitX.nx, pos.y, hitX.nz); // [探针] 盒面\n      if (fx !== null) pos.x = vel.x > 0 ? fx-PLAYER.hx : fx+PLAYER.hx;\n      else if (vel.x > 0) pos.x = Math.floor(hitX.nx+PLAYER.hx-1e-4)-PLAYER.hx;\n      else pos.x = Math.floor(hitX.nx-PLAYER.hx+1e-4)+1+PLAYER.hx; }'},
  {id: 'P5', on: 'box', title: 'Z 贴齐: 邻格入口面 -> 挡路盒的面坐标',
    find: '    if (vel.z > 0) pos.z = Math.floor(hitZ.nz+PLAYER.hz-1e-4)-PLAYER.hz;\n    else pos.z = Math.floor(hitZ.nz-PLAYER.hz+1e-4)+1+PLAYER.hz;',
    rep: '    { const fz = PB_leadFace(2, vel.z > 0 ? 1 : -1, hitZ.nx, pos.y, hitZ.nz); // [探针] 盒面\n      if (fz !== null) pos.z = vel.z > 0 ? fz-PLAYER.hz : fz+PLAYER.hz;\n      else if (vel.z > 0) pos.z = Math.floor(hitZ.nz+PLAYER.hz-1e-4)-PLAYER.hz;\n      else pos.z = Math.floor(hitZ.nz-PLAYER.hz+1e-4)+1+PLAYER.hz; }'},
];

/* ================= 源文抽取(mobs.js / drops.js 的真函数; 只做改名与查询注入) ================= */
function extractFn(src, header) {
  const i = src.indexOf(header);
  if (i < 0) throw new Error('抽取失败: ' + header);
  if (src.indexOf(header, i + 1) >= 0) throw new Error('抽取不唯一: ' + header);
  const j = src.indexOf('{', i);
  let depth = 0;
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}') { depth--; if (depth === 0) return src.slice(i, k + 1); }
  }
  throw new Error('抽取括号不平衡: ' + header);
}
function sub1(text, find, rep, what) {
  const n = text.split(find).length - 1;
  if (n !== 1) throw new Error('改名「' + what + '」命中 ' + n + ' 次(应恰 1)');
  return text.replace(find, () => rep);
}
function mkTexts() {
  const mobsSrc = read('js/mobs.js');
  let mg = extractFn(mobsSrc, 'function groundUnderAt(x, z, refY) {');
  let ms = extractFn(mobsSrc, 'function settle(m, dt = 1) {');
  mg = sub1(mg, 'groundTop(bx, bz)', 'PB_gtop(bx, bz)', 'mobs.groundUnderAt 的世界查询');
  mg = sub1(mg, 'function groundUnderAt(', 'function PB_mobsGroundUnderAt(', 'mobs.groundUnderAt 改名');
  ms = sub1(ms, 'groundUnderAt(gp.x, gp.z, gp.y)', 'PB_mobsGroundUnderAt(gp.x, gp.z, gp.y)', 'mobs.settle 调用');
  ms = sub1(ms, 'function settle(', 'function PB_mobsSettle(', 'mobs.settle 改名');
  const dropsSrc = read('js/drops.js');
  let dg = extractFn(dropsSrc, 'function groundUnderAt(x, z, refY) {');
  let dr = extractFn(dropsSrc, 'function restYAt(x, z, refY) {');
  const hover = /const HOVER = ([0-9.]+);/.exec(dropsSrc);
  if (!hover) throw new Error('drops.js: 取不到 HOVER 常量');
  dg = sub1(dg, 'groundTop(bx, bz)', 'PB_gtop(bx, bz)', 'drops.groundUnderAt 的世界查询');
  dg = sub1(dg, 'function groundUnderAt(', 'function PB_dropsGroundUnderAt(', 'drops.groundUnderAt 改名');
  dr = sub1(dr, 'return groundUnderAt(x, z, refY) + 1 + HOVER;', 'return PB_dropsGroundUnderAt(x, z, refY) + 1 + HOVER;', 'drops.restYAt 调用');
  dr = sub1(dr, 'function restYAt(', 'function PB_dropsRestYAt(', 'drops.restYAt 改名');
  return {
    mobs: 'var PB_gtop = null; /* 探针: 世界查询注入口(真码里原名 groundTop) */\n' + mg + '\n' + ms + '\n',
    drops: 'var HOVER = ' + hover[1] + '; /* 真常量(drops.js) */\n' + dg + '\n' + dr + '\n',
  };
}

/* ================= 引擎内脚本 ================= */
const PRELUDE = String.raw`
/* ---- 公共预置(三台都有; A/B 台的步高开关 inert) ---- */
var PB_KIND = '__KIND__';
var PB_STEP_UP = __STEP__;
var PB_STEP = 0.6;                 /* 步高(MC 口径; 现仓无此玩家数值) */
var PB_OVF = 1;                    /* 越格行数: 登记了盒的件可高出本格(栅栏 1.75), 圈格范围向下多查这么多行 */
var PB_STAT = {steps: 0, stepFail: 0};
var PB_FULL = [[0, 0, 0, 1, 1, 1]];
function PB_detail(id) {           /* 登记了盒的细件 -> 盒表; 否则 null(= 缺省整格, 走原语义) */
  if (id === 0) return null;
  const b = BLOCKS[id];
  return (b && b.solid !== false && b.probeBoxes) || null;
}
function PB_colTop(x, z) {         /* 列碰撞顶高: 列内最高格的盒顶 - 1(沿 groundTop 的「格 y」口径, 消费方 +1 不动) */
  const top = groundTop(x, z);
  const bs = PB_detail(getBlock(x, top, z));
  if (!bs) return top;
  let h = -Infinity;
  for (const b of bs) if (b[4] > h) h = b[4];
  return top + h - 1;
}
`;

const OVERRIDE = String.raw`
/* ---- 原型区(探针私有, 仅 B/C 台): collides / raycastVoxel 重定义 + 三个盒级查询 ---- */
function PB_boxesFor(id) {         /* 参与碰撞/射线的盒表; null = 不参与(空气 / 非实心) */
  if (id === 0) return null;
  const b = BLOCKS[id];
  if (!b || b.solid === false) return null;
  return b.probeBoxes || PB_FULL;
}
/* [探针] 越格: 登记了盒的件可以高出本格(栅栏 1.75, 上半截伸进上一格)。圈格范围按人物盒取时, 脚 >= 12
   就不去查 y=11 那一格 —— 必须向下多查 PB_OVF 行; 这几行只查登记了盒的件
   (整块的盒不出格; 这几行若也走「格在范围内就算撞」, 脚下地面会被误判成相撞)。 */
function collides(px, py, pz) {
  const EPS = 1e-4;
  const minX=Math.floor(px-PLAYER.hx+EPS); const maxX=Math.floor(px+PLAYER.hx-EPS);
  const minY=Math.floor(py+EPS); const maxY=Math.floor(py+PLAYER.height-EPS);
  const minZ=Math.floor(pz-PLAYER.hz+EPS); const maxZ=Math.floor(pz+PLAYER.hz-EPS);
  const x0=px-PLAYER.hx+EPS; const x1=px+PLAYER.hx-EPS; const y0=py+EPS; const y1=py+PLAYER.height-EPS;
  const z0=pz-PLAYER.hz+EPS; const z1=pz+PLAYER.hz-EPS;
  for (let x=minX; x<=maxX; x++) for (let y=minY-PB_OVF; y<=maxY; y++) for (let z=minZ; z<=maxZ; z++) {
    const id = getBlock(x, y, z);
    const det = PB_detail(id);
    if (y < minY) { if (det === null) continue; }                       /* [探针] 越格行: 只查登记了盒的件 */
    else if (det === null) { if (isSolid(id)) return true; continue; }  /* [探针] 未登记盒 => 与原文逐字同路径 */
    for (const b of det) {
      if (x+b[0] < x1 && x+b[3] > x0 && y+b[1] < y1 && y+b[4] > y0 && z+b[2] < z1 && z+b[5] > z0) return true;
    }
  }
  return collideExtra !== null && collideExtra(minX, minY, minZ, maxX, maxY, maxZ);
}
/* 脚印(px,pz)正下方、盒顶 ∈ (yLo, yHi] 的最高盒顶; 无 -> -Infinity。向下多查 PB_OVF 行(栅栏顶在本格之上) */
function PB_surfaceTop(px, pz, yHi, yLo) {
  const EPS = 1e-4;
  const x0=px-PLAYER.hx+EPS; const x1=px+PLAYER.hx-EPS; const z0=pz-PLAYER.hz+EPS; const z1=pz+PLAYER.hz-EPS;
  let best = -Infinity;
  const yMain = Math.floor(yLo);
  for (let x=Math.floor(x0); x<=Math.floor(x1); x++) for (let z=Math.floor(z0); z<=Math.floor(z1); z++)
    for (let y=Math.floor(yHi+EPS); y>=yMain-PB_OVF; y--) {
      const id = getBlock(x, y, z);
      const bs = (y >= yMain) ? PB_boxesFor(id) : PB_detail(id);
      if (!bs) continue;
      for (const b of bs) {
        const top = y+b[4];
        if (top <= yHi+EPS && top > yLo && top > best && x+b[0] < x1 && x+b[3] > x0 && z+b[2] < z1 && z+b[5] > z0) best = top;
      }
    }
  return best;
}
/* 头顶: 盒底 ∈ [yLo, yHi] 的最低盒底; 无 -> Infinity */
function PB_ceilBottom(px, pz, yLo, yHi) {
  const EPS = 1e-4;
  const x0=px-PLAYER.hx+EPS; const x1=px+PLAYER.hx-EPS; const z0=pz-PLAYER.hz+EPS; const z1=pz+PLAYER.hz-EPS;
  let best = Infinity;
  for (let x=Math.floor(x0); x<=Math.floor(x1); x++) for (let z=Math.floor(z0); z<=Math.floor(z1); z++)
    for (let y=Math.floor(yLo); y<=Math.floor(yHi); y++) {
      const bs = PB_boxesFor(getBlock(x, y, z)); if (bs === null) continue;
      for (const b of bs) {
        const bot = y+b[1];
        if (bot >= yLo-EPS && bot <= yHi+EPS && bot < best && x+b[0] < x1 && x+b[3] > x0 && z+b[2] < z1 && z+b[5] > z0) best = bot;
      }
    }
  return best;
}
/* 水平贴齐: 受阻子步前缘那一列里, 挡路盒的面坐标(axis 0=x / 2=z; dir ±1); 找不到 -> null(调用处回落原式) */
function PB_leadFace(axis, dir, nx, ny, nz) {
  const EPS = 1e-4;
  const y0 = ny+EPS; const y1 = ny+PLAYER.height-EPS;
  let best = null;
  const take = (f) => { if (best === null || (dir > 0 ? f < best : f > best)) best = f; };
  if (axis === 0) {
    const cx = dir > 0 ? Math.floor(nx+PLAYER.hx-EPS) : Math.floor(nx-PLAYER.hx+EPS);
    const edge = dir > 0 ? nx+PLAYER.hx-EPS : nx-PLAYER.hx+EPS;
    const z0 = nz-PLAYER.hz+EPS; const z1 = nz+PLAYER.hz-EPS;
    for (let y=Math.floor(y0)-PB_OVF; y<=Math.floor(y1); y++) for (let z=Math.floor(z0); z<=Math.floor(z1); z++) {
      const id = getBlock(cx, y, z);
      const bs = (y >= Math.floor(y0)) ? PB_boxesFor(id) : PB_detail(id);   /* 越格行只查登记了盒的件 */
      if (!bs) continue;
      for (const b of bs) {
        const bx0 = cx+b[0]; const bx1 = cx+b[3];
        if (dir > 0 ? bx0 >= edge : bx1 <= edge) continue;               /* x 向没压到人物前缘 */
        if (!(z+b[2] < z1 && z+b[5] > z0 && y+b[1] < y1 && y+b[4] > y0)) continue;
        take(dir > 0 ? bx0 : bx1);
      }
    }
  } else {
    const cz = dir > 0 ? Math.floor(nz+PLAYER.hz-EPS) : Math.floor(nz-PLAYER.hz+EPS);
    const edge = dir > 0 ? nz+PLAYER.hz-EPS : nz-PLAYER.hz+EPS;
    const x0 = nx-PLAYER.hx+EPS; const x1 = nx+PLAYER.hx-EPS;
    for (let y=Math.floor(y0)-PB_OVF; y<=Math.floor(y1); y++) for (let x=Math.floor(x0); x<=Math.floor(x1); x++) {
      const id = getBlock(x, y, cz);
      const bs = (y >= Math.floor(y0)) ? PB_boxesFor(id) : PB_detail(id);   /* 越格行只查登记了盒的件 */
      if (!bs) continue;
      for (const b of bs) {
        const bz0 = cz+b[2]; const bz1 = cz+b[5];
        if (dir > 0 ? bz0 >= edge : bz1 <= edge) continue;
        if (!(x+b[0] < x1 && x+b[3] > x0 && y+b[1] < y1 && y+b[4] > y0)) continue;
        take(dir > 0 ? bz0 : bz1);
      }
    }
  }
  return best;
}
/* 射线 <-> 一组盒(同格 cx,cy,cz)求交, 最近者写入 cur */
function PB_rayBoxes(cur, o, dd, cx, cy, cz, bs) {
  for (const b of bs) {
    const lo = [cx+b[0], cy+b[1], cz+b[2]]; const hi = [cx+b[3], cy+b[4], cz+b[5]];
    let tmin = -Infinity; let tmax = Infinity; let ax = -1; let sg = 0; let ok = true;
    for (let a=0; a<3; a++) {
      if (dd[a] === 0) { if (o[a] < lo[a] || o[a] > hi[a]) { ok = false; break; } continue; }
      let t1 = (lo[a]-o[a])/dd[a]; let t2 = (hi[a]-o[a])/dd[a]; let s1 = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s1 = 1; }
      if (t1 > tmin) { tmin = t1; ax = a; sg = s1; }
      if (t2 < tmax) tmax = t2;
    }
    if (!ok || tmax < tmin || tmax < 0) continue;
    const th = tmin >= 0 ? tmin : 0;  /* 起点在盒内 -> t 0(原文「起步就在格内」同口径) */
    if (th < cur.t) { cur.t = th; cur.n = [0, 0, 0]; if (ax >= 0 && tmin >= 0) cur.n[ax] = sg; cur.cx = cx; cur.cy = cy; cur.cz = cz; }
  }
}
/* 形状感知射线: DDA 同原文; 命中格内做「射线 <-> 盒」求交, 取最近盒面; 增命中点 px/py/pz */
function raycastVoxel(origin, dir, maxDist, filter) {
  const hitFn = filter || ((id) => id !== 0);
  let x=Math.floor(origin.x); let y=Math.floor(origin.y); let z=Math.floor(origin.z);
  const stepX = dir.x>0?1:(dir.x<0?-1:0);
  const stepY = dir.y>0?1:(dir.y<0?-1:0);
  const stepZ = dir.z>0?1:(dir.z<0?-1:0);
  const tDeltaX = stepX!==0 ? Math.abs(1/dir.x) : Infinity;
  const tDeltaY = stepY!==0 ? Math.abs(1/dir.y) : Infinity;
  const tDeltaZ = stepZ!==0 ? Math.abs(1/dir.z) : Infinity;
  let tMaxX = stepX>0 ? (Math.floor(origin.x)+1-origin.x)/dir.x : stepX<0 ? (origin.x-Math.floor(origin.x))/(-dir.x) : Infinity;
  let tMaxY = stepY>0 ? (Math.floor(origin.y)+1-origin.y)/dir.y : stepY<0 ? (origin.y-Math.floor(origin.y))/(-dir.y) : Infinity;
  let tMaxZ = stepZ>0 ? (Math.floor(origin.z)+1-origin.z)/dir.z : stepZ<0 ? (origin.z-Math.floor(origin.z))/(-dir.z) : Infinity;
  let nx=0; let ny=0; let nz=0;
  const o = [origin.x, origin.y, origin.z]; const dd = [dir.x, dir.y, dir.z];
  let t = 0;
  while (t <= maxDist) {
    const id = getBlock(x, y, z);
    const cur = {t: Infinity, n: null, cx: x, cy: y, cz: z};
    if (hitFn(id)) PB_rayBoxes(cur, o, dd, x, y, z, PB_boxesFor(id) || PB_FULL);
    for (let k = 1; k <= PB_OVF; k++) {   /* [探针] 越格: 下面第 k 格里高出本格的盒(栅栏上半截)也要拦射线 */
      const idU = getBlock(x, y - k, z);
      const det = PB_detail(idU);
      if (det && hitFn(idU)) PB_rayBoxes(cur, o, dd, x, y - k, z, det.filter((b) => b[4] > k));
    }
    if (cur.n) return {x: cur.cx, y: cur.cy, z: cur.cz, nx: cur.n[0], ny: cur.n[1], nz: cur.n[2], t: cur.t,
      px: origin.x+dir.x*cur.t, py: origin.y+dir.y*cur.t, pz: origin.z+dir.z*cur.t};
    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) { x+=stepX; t=tMaxX; tMaxX+=tDeltaX; nx=-stepX; ny=0; nz=0; }
      else { z+=stepZ; t=tMaxZ; tMaxZ+=tDeltaZ; nx=0; ny=0; nz=-stepZ; }
    } else {
      if (tMaxY < tMaxZ) { y+=stepY; t=tMaxY; tMaxY+=tDeltaY; nx=0; ny=-stepY; nz=0; }
      else { z+=stepZ; t=tMaxZ; tMaxZ+=tDeltaZ; nx=0; ny=0; nz=-stepZ; }
    }
  }
  return null;
}
`;

const DRIVER = String.raw`
/* ================= 场景驱动(引擎无关; 三台跑同一份) ================= */
var PB_G = 11;                     /* 地表站立面高度: 地块占 y <= 10 */
var PB_ZC = 20.5;                  /* 走廊中线 z */
var PB_YAW = {E: -Math.PI/2, W: Math.PI/2, N: 0, S: Math.PI};
var PB_AJ0 = PLAYER.autoJump;
var PB_DTS = [[1/60, '60 帧'], [1/30, '30 帧'], [0.05, '上限 0.05s(20 帧)']];
var PB_SCN = {}; var PB_EQ = {};
function r2(v) { return (v === Infinity || v === -Infinity) ? String(v) : Number(v).toFixed(2); }
function r3(v) { return (v === Infinity || v === -Infinity) ? String(v) : Number(v).toFixed(3); }
function r4(v) { return Number(v).toFixed(4); }
function PB_frames(sec, dt) { return Math.round(sec/dt); }
/* 细件行(原型: probeBoxes 挂 BLOCKS 行; 三台同样登记——A 台无视此字段=当整块)。
   盒 = 格内分数 [x0,y0,z0,x1,y1,z1]; 楼梯「朝向」= 高台阶所在侧(U1 表 GEO-D: 下半幅整底 + 高台阶半幅) */
var PB_LO = [0, 0, 0, 1, 0.5, 1];
BLOCKS[83] = {name: '下半砖(原型)', all: [1, 1, 1], probeBoxes: [[0, 0, 0, 1, 0.5, 1]]};
BLOCKS[84] = {name: '上半砖(原型)', all: [1, 1, 1], probeBoxes: [[0, 0.5, 0, 1, 1, 1]]};
BLOCKS[87] = {name: '楼梯·高台阶朝北(原型)', all: [1, 1, 1], probeBoxes: [PB_LO, [0, 0.5, 0, 1, 1, 0.5]]};
BLOCKS[88] = {name: '楼梯·高台阶朝东(原型)', all: [1, 1, 1], probeBoxes: [PB_LO, [0.5, 0.5, 0, 1, 1, 1]]};
BLOCKS[89] = {name: '楼梯·高台阶朝南(原型)', all: [1, 1, 1], probeBoxes: [PB_LO, [0, 0.5, 0.5, 1, 1, 1]]};
BLOCKS[90] = {name: '楼梯·高台阶朝西(原型)', all: [1, 1, 1], probeBoxes: [PB_LO, [0, 0.5, 0, 0.5, 1, 1]]};
BLOCKS[95] = {name: '栅栏(原型·碰撞盒 1×1.75×1 满格脚印)', all: [1, 1, 1], probeBoxes: [[0, 0, 0, 1, 1.75, 1]]};
BLOCKS[96] = {name: '叠成整块(原型)', all: [1, 1, 1]};   /* 满格: 不登记盒 = 缺省整块 */

function PB_reset() {
  for (let x = 0; x < 48; x++) for (let z = 14; z < 28; z++) for (let y = 0; y <= 30; y++) setBlockRaw(x, y, z, 0);
  for (let x = 0; x < 48; x++) for (let z = 14; z < 28; z++) for (let y = 0; y <= 10; y++) setBlockRaw(x, y, z, 3);
}
function PB_row(x, y, id) { setBlockRaw(x, y, 20, id); setBlockRaw(x, y, 21, id); }   /* 走廊 2 格宽 z=20..21 */
function PB_start(x, feetY, z, yawV) {
  pos.x = x; pos.y = feetY; pos.z = z; vel.x = vel.y = vel.z = 0;
  onGround = true; flyMode = false; pitch = 0; yaw = yawV;
  keys = {}; touchMove.x = touchMove.y = 0; touchSprint = false;
  PB_STAT = {steps: 0, stepFail: 0};
}
/* 逐帧留痕: 真物理每帧一拍 */
function PB_sim(frames, dt, opt) {
  opt = opt || {};
  const log = [];
  if (opt.jump) keys['Space'] = true;
  for (let i = 0; i < frames; i++) {
    const py = pos.y; const pvy = vel.y; const px0 = pos.x; const pz0 = pos.z; const st0 = PB_STAT.steps;
    worldEvents.land = false; worldEvents.landFall = 0;
    physics(dt);
    log.push({x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, g: onGround ? 1 : 0,
      dy: pos.y - py, land: worldEvents.land ? 1 : 0, landFall: worldEvents.landFall,
      pop: (pvy < 0 && vel.y === 0 && pos.y - py > 0.1 && PB_STAT.steps === st0) ? 1 : 0,   /* 挤压兜底弹起 */
      auto: (!keys['Space'] && Math.abs(pvy) <= 0.01 && vel.y === PLAYER.jump) ? 1 : 0});   /* 自动跳 */
    if (opt.jump) keys['Space'] = false;
    if (opt.hold !== undefined && i + 1 >= opt.hold) keys = {};
  }
  return log;
}
function PB_sum(log) {
  const e = log[log.length - 1];
  let maxDyG = 0, air = 0, maxUp = 0, maxDown = 0, minY = Infinity, maxY = -Infinity;
  let lands = 0, lastFall = 0, pops = 0, autos = 0, airRun = 0, maxAirRun = 0, airRuns = 0, firstLand = -1;
  for (let i = 0; i < log.length; i++) {
    const f = log[i];
    if (f.g) { if (Math.abs(f.dy) > maxDyG) maxDyG = Math.abs(f.dy); airRun = 0; }
    else { air++; airRun++; if (airRun > maxAirRun) maxAirRun = airRun; if (airRun === 1) airRuns++; }
    if (f.vy > maxUp) maxUp = f.vy;
    if (f.vy < maxDown) maxDown = f.vy;
    if (f.y < minY) minY = f.y;
    if (f.y > maxY) maxY = f.y;
    if (f.land) { lands++; lastFall = f.landFall; if (firstLand < 0) firstLand = i; }
    pops += f.pop; autos += f.auto;
  }
  return {x: e.x, y: e.y, z: e.z, maxDyG, air, maxAirRun, airRuns, maxUp, maxDown, minY, maxY,
    lands, lastFall, pops, autos, steps: PB_STAT.steps, firstLand};
}
function PB_slice(log, a, b, coord) {   /* 逐帧切片: coord='x' 或 'z' 为行进轴 */
  const rows = [];
  for (let i = Math.max(0, a); i <= Math.min(log.length - 1, b); i++) {
    const f = log[i];
    rows.push([i, r3(coord === 'z' ? f.z : f.x), r3(f.y), f.g ? '贴地' : '离地', r3(f.vy), (f.dy >= 0 ? '+' : '') + r3(f.dy),
      (f.auto ? '自动跳 ' : '') + (f.pop ? '挤压弹起 ' : '') + (f.land ? '落地(落差 ' + r3(f.landFall) + ')' : '')]);
  }
  return rows;
}

/* ---------------- S0 自检 ---------------- */
PB_EQ.flat = (dt) => { PB_reset(); PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true; return PB_sim(PB_frames(2.5, dt), dt); };
PB_EQ.jump = (dt) => { PB_reset(); PB_start(12.5, PB_G, PB_ZC, 0); return PB_sim(PB_frames(1.5, dt), dt, {jump: true}); };
PB_EQ.wallOff = (dt) => { PB_reset(); PB_row(12, PB_G, 3); PLAYER.autoJump = false; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true; return PB_sim(PB_frames(2, dt), dt); };
PB_EQ.wallOn = (dt) => { PB_reset(); PB_row(12, PB_G, 3); PLAYER.autoJump = true; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true; return PB_sim(PB_frames(2, dt), dt); };
PB_EQ.fall = (dt) => { PB_reset(); PB_start(12.5, 15, PB_ZC, 0); return PB_sim(PB_frames(2, dt), dt); };
PB_EQ.ceiling = (dt) => { PB_reset(); PB_row(13, 13, 3); PB_start(12.5, PB_G, PB_ZC, 0); return PB_sim(PB_frames(1, dt), dt, {jump: true}); };
PB_EQ.vault2 = (dt) => { PB_reset(); PB_row(12, PB_G, 6); PB_row(12, PB_G + 1, 6); PB_row(13, PB_G, 3); PLAYER.autoJump = false; PB_start(13.8, PB_G + 1, PB_ZC, PB_YAW.W); keys['KeyW'] = true; return PB_sim(PB_frames(2.5, dt), dt, {jump: true}); };
PB_EQ.ledge = (dt) => { PB_reset(); for (let x = 0; x <= 12; x++) PB_row(x, PB_G, 3); PB_start(10, PB_G + 1, PB_ZC, PB_YAW.E); keys['KeyW'] = true; return PB_sim(PB_frames(2, dt), dt); };
PB_EQ.steps3 = (dt) => { PB_reset(); PB_row(12, PB_G, 3); for (let y = PB_G; y <= PB_G + 1; y++) PB_row(13, y, 3); for (let y = PB_G; y <= PB_G + 2; y++) PB_row(14, y, 3); PLAYER.autoJump = true; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true; return PB_sim(PB_frames(3.5, dt), dt); };
PB_EQ.diag = (dt) => { PB_reset(); for (let x = 12; x <= 16; x++) { setBlockRaw(x, PB_G, 19, 3); setBlockRaw(x, PB_G, 22, 3); } PB_start(10, PB_G, 20.2, PB_YAW.E + 0.35); keys['KeyW'] = true; return PB_sim(PB_frames(1.5, dt), dt); };
PB_EQ.squeeze = (dt) => { PB_reset(); PB_row(12, PB_G, 3); PB_start(12.5, PB_G, PB_ZC, 0); return PB_sim(PB_frames(1, dt), dt); };
PB_EQ.edge = (dt) => { PB_reset(); PB_start(0.5, PB_G, PB_ZC, PB_YAW.W); keys['KeyW'] = true; return PB_sim(PB_frames(1, dt), dt); };
PB_EQ.strafe = (dt) => { PB_reset(); for (let z = 14; z <= 19; z++) setBlockRaw(12, PB_G, z, 3); PB_start(10, PB_G, 18.5, PB_YAW.E); keys['KeyW'] = true; keys['KeyA'] = true; return PB_sim(PB_frames(1.5, dt), dt); };
PB_EQ.rail = (dt) => { PB_reset(); for (let z = 14; z <= 19; z++) setBlockRaw(12, PB_G, z, 3); PB_start(10, PB_G, 18.2, PB_YAW.E); keys['KeyW'] = true; keys['KeyD'] = true; return PB_sim(PB_frames(1.5, dt), dt); };

PB_SCN.S0c = function () {         /* 整数脚高处: 盒级 collides 与整格 collides 逐点等价 */
  const shapes = [['下半砖', 83], ['上半砖', 84], ['楼梯·高台阶朝北', 87], ['楼梯·高台阶朝东', 88],
    ['楼梯·高台阶朝南', 89], ['楼梯·高台阶朝西', 90], ['栅栏', 95]];
  const rows = [];
  for (const pair of shapes) {
    PB_reset(); PB_row(12, PB_G, pair[1]);
    let n = 0; let a2b = 0; let b2a = 0; const bad = [];
    for (const py of [11, 12, 13]) for (let px = 11; px <= 13.0001; px += 0.05) for (let pz = 19.5; pz <= 21.5001; pz += 0.1) {
      n++;
      const a = PB_collidesOrig(px, py, pz); const b = collides(px, py, pz);
      if (a !== b) { if (a) b2a++; else a2b++; if (bad.length < 2) bad.push([r2(px), py, r2(pz)]); }
    }
    rows.push([pair[0], n, a2b + b2a, a2b, b2a, (a2b + b2a) ? JSON.stringify(bad) + ' …' : '全等']);
  }
  return {cols: ['形状(放在 x=12, z=20..21, y=11)', '采样点数(脚高 11/12/13 × x 11..13 × z 19.5..21.5)', '不一致点数', '其中 原版通→盒级撞', '其中 原版撞→盒级通', '样例'],
    rows, notes: ['预期: 除栅栏外全等。栅栏的「原版通→盒级撞」应恰为脚高 12 且脚印压到栅栏格的点(碰撞盒高出本格 0.75, 整格口径看不到这段); 「原版撞→盒级通」必须为 0(盒 ⊆ 格)。']};
};
PB_SCN.S0c2 = function () {        /* 分数脚高处: 两版的差异(= 盒级新增的能力面) */
  const shapes = [['空气(对照)', 0], ['整块(对照)', 3], ['下半砖', 83], ['上半砖', 84], ['楼梯·高台阶朝东', 88], ['栅栏', 95]];
  const pys = [11, 11.25, 11.5, 11.75, 12, 12.5, 12.75];
  const rows = [];
  for (const pair of shapes) {
    PB_reset(); if (pair[1]) PB_row(12, PB_G, pair[1]);
    const cells = [];
    for (const py of pys) {
      const a = PB_collidesOrig(12.5, py, PB_ZC); const b = collides(12.5, py, PB_ZC);
      cells.push(r2(py) + ':' + (a === b ? (a ? '撞' : '通') : (a ? '撞→通' : '通→撞')));
    }
    rows.push([pair[0]].concat(cells));
  }
  return {cols: ['形状(x=12 格, 人物中心 x=12.5)'].concat(pys.map(r2)), rows};
};
PB_SCN.S0d = function () {         /* 原地跳实际顶点(按帧长) */
  const rows = [];
  const dts = [[1/120, '120 帧'], [1/60, '60 帧'], [1/45, '45 帧'], [1/30, '30 帧'], [0.04, '25 帧'], [0.05, '上限 0.05s(20 帧)']];
  for (const d of dts) {
    PB_reset(); PLAYER.autoJump = false; PB_start(12.5, PB_G, PB_ZC, 0);
    const log = PB_sim(Math.round(1.2 / d[0]), d[0], {jump: true}); const s = PB_sum(log);
    rows.push([d[1], r4(d[0]), r4(s.maxY - PB_G), s.firstLand + ' 帧 = ' + r3((s.firstLand + 1) * d[0]) + ' s']);
  }
  let best = 0; let bestDt = 0;
  for (let dt = 0.0005; dt <= 0.0500001; dt += 0.0005) {
    PB_reset(); PB_start(12.5, PB_G, PB_ZC, 0);
    const s = PB_sum(PB_sim(Math.round(0.9 / dt), dt, {jump: true}));
    if (s.maxY - PB_G > best) { best = s.maxY - PB_G; bestDt = dt; }
  }
  rows.push(['细扫 dt ∈ [0.0005, 0.05] 步 0.0005(100 档)', '—', '最大 ' + r4(best) + '(在 dt=' + bestDt.toFixed(4) + ')', '理论连续上界 v²/2g = ' + r4(PLAYER.jump * PLAYER.jump / (2 * PLAYER.gravity))]);
  return {cols: ['帧长', 'dt', '实际顶点(格)', '滞空'], rows};
};

/* ---------------- S1 下半砖 ---------------- */
PB_SCN.S1 = function () {
  const rows = [];
  for (const d of PB_DTS) for (const aj of [false, true]) {
    PB_reset(); for (let x = 12; x <= 14; x++) PB_row(x, PB_G, 83);
    PLAYER.autoJump = aj; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
    const log = PB_sim(PB_frames(2.5, d[0]), d[0]); const s = PB_sum(log);
    let cross = -1;
    for (let i = 0; i < log.length; i++) if (log[i].x > 15.3) { cross = i + 1; break; }
    rows.push([d[1], aj ? '开(触屏)' : '关(电脑)', r2(s.x), r3(s.y), r3(s.maxDyG), s.maxAirRun, s.autos, s.steps,
      cross > 0 ? '是' : '否', cross > 0 ? r3(cross * d[0]) : '—']);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '自动跳', '终位 x', '终脚高', '贴地帧最大单帧|Δy|', '最长连续离地帧', '自动跳次数', '步高次数', '越过砖带(x>15.3)', '越过用时(s)'], rows};
};
PB_SCN.S1t = function () {         /* 逐帧: 迈上砖沿 / 走下砖沿 (60 帧, 自动跳关) */
  PB_reset(); for (let x = 12; x <= 14; x++) PB_row(x, PB_G, 83);
  PLAYER.autoJump = false; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
  const log = PB_sim(170, 1 / 60);
  let k = -1; for (let i = 0; i < log.length; i++) if (k < 0 && Math.abs(log[i].y - PB_G) > 0.01) k = i;
  let k2 = -1; for (let i = k + 1; i < log.length; i++) if (k2 < 0 && !log[i].g) k2 = i;   /* 走下砖沿: 首个离地帧 */
  let k3 = -1; for (let i = k2 + 1; i < log.length; i++) if (k3 < 0 && log[i].g) k3 = i;   /* 落回地表帧 */
  const rows = PB_slice(log, k - 3, k + 3, 'x').concat([['…', '', '', '', '', '', '']]).concat(PB_slice(log, k2 - 1, k2 + 1, 'x'))
    .concat([['…', '', '', '', '离地 ' + (k3 - k2) + ' 帧 = ' + r3((k3 - k2) / 60) + ' s(重力自然下落, 无下坡吸附)', '', '']]).concat(PB_slice(log, k3 - 1, k3 + 1, 'x'));
  return {cols: ['帧', 'x', '脚高', '贴地', 'vy', '本帧Δy', '事件'], rows};
};

/* ---------------- S2 楼梯(低侧上 / 高侧下) ---------------- */
PB_SCN.S2 = function () {
  const rows = [];
  for (const d of PB_DTS) for (const aj of [false, true]) {
    PB_reset(); PB_row(12, PB_G, 88); for (let x = 13; x <= 18; x++) PB_row(x, PB_G, 3);
    PLAYER.autoJump = aj; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
    const log = PB_sim(PB_frames(2, d[0]), d[0]); const s = PB_sum(log);
    let cross = -1;
    for (let i = 0; i < log.length; i++) if (log[i].x > 13.3 && log[i].g && log[i].y > 11.99) { cross = i + 1; break; }
    rows.push([d[1], aj ? '开(触屏)' : '关(电脑)', r2(s.x), r3(s.y), r3(s.maxDyG), s.maxAirRun, s.autos, s.steps,
      cross > 0 ? '是' : '否', cross > 0 ? r3(cross * d[0]) : '—']);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '自动跳', '终位 x', '终脚高', '贴地帧最大单帧|Δy|', '最长连续离地帧', '自动跳次数', '步高次数', '走上高级(x>13.3 且贴地 y=12)', '走上用时(s)'], rows};
};
PB_SCN.S2t = function () {
  PB_reset(); PB_row(12, PB_G, 88); for (let x = 13; x <= 18; x++) PB_row(x, PB_G, 3);
  PLAYER.autoJump = false; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
  const log = PB_sim(150, 1 / 60);
  let k = -1; for (let i = 0; i < log.length; i++) if (k < 0 && log[i].y > PB_G + 0.01) k = i;
  return {cols: ['帧', 'x', '脚高', '贴地', 'vy', '本帧Δy', '事件'], rows: PB_slice(log, k - 1, k + 14, 'x')};
};
PB_SCN.S2d = function () {         /* 从高级走下 */
  const rows = [];
  for (const d of PB_DTS) {
    PB_reset(); PB_row(12, PB_G, 88); for (let x = 13; x <= 18; x++) PB_row(x, PB_G, 3);
    PLAYER.autoJump = false; PB_start(16, PB_G + 1, PB_ZC, PB_YAW.W); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(2, d[0]), d[0]));
    let drop = [];
    for (const py of [11.5, 11]) { /* 途经的脚高 */
      PB_reset(); PB_row(12, PB_G, 88); for (let x = 13; x <= 18; x++) PB_row(x, PB_G, 3);
      PB_start(16, PB_G + 1, PB_ZC, PB_YAW.W); keys['KeyW'] = true;
      const log = PB_sim(PB_frames(2, d[0]), d[0]);
      const on = log.filter((f) => f.g && Math.abs(f.y - py) < 1e-6).length;
      drop.push('脚 ' + r2(py) + ' 贴地 ' + on + ' 帧');
    }
    rows.push([d[1], r2(s.x), r3(s.y), s.airRuns, s.maxAirRun, drop.join(' · ')]);
  }
  return {cols: ['帧长', '终位 x', '终脚高', '下落段数(离地段)', '最长连续离地帧', '途经脚高'], rows};
};
PB_SCN.S2e = function () {         /* 三级连续楼梯(表 HUT-D 折算: 每级高台阶朝东, 下方整块垫实): 走上 / 走下 */
  const build = () => {
    PB_reset();
    PB_row(12, PB_G, 88);
    PB_row(13, PB_G, 3); PB_row(13, PB_G + 1, 88);
    PB_row(14, PB_G, 3); PB_row(14, PB_G + 1, 3); PB_row(14, PB_G + 2, 88);
    for (let x = 15; x <= 18; x++) for (let y = PB_G; y <= PB_G + 2; y++) PB_row(x, y, 3);
  };
  const levels = [11, 11.5, 12, 12.5, 13, 13.5, 14];
  const rows = [];
  for (const d of PB_DTS) for (const dir of ['E', 'W']) for (const aj of [false, true]) {
    build();
    PLAYER.autoJump = aj;
    if (dir === 'E') PB_start(10, PB_G, PB_ZC, PB_YAW.E); else PB_start(17, PB_G + 3, PB_ZC, PB_YAW.W);
    keys['KeyW'] = true;
    const log = PB_sim(PB_frames(3.5, d[0]), d[0]); const s = PB_sum(log);
    rows.push([d[1], dir === 'E' ? '自西向东走上' : '自东向西走下', aj ? '开' : '关', r2(s.x), r3(s.y), s.autos, s.steps, s.airRuns, s.maxAirRun,
      levels.map((lv) => log.filter((f) => f.g && Math.abs(f.y - lv) < 1e-6).length).join(' / ')]);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '方向', '自动跳', '终位 x', '终脚高', '自动跳次数', '步高次数', '离地段数', '最长连续离地帧', '各脚高贴地帧数(11 / 11.5 / 12 / 12.5 / 13 / 13.5 / 14)'], rows,
    notes: ['布景: 楼梯(高台阶朝东)在 (12,11) / (13,12) / (14,13), 下方整块垫实; 东侧 x=15..18 整块平台(顶 14)。自 x=10 脚 11 向东走、自 x=17 脚 14 向西走, 各 3.5 s。']};
};

/* ---------------- S3 楼梯立面与侧面 ---------------- */
PB_SCN.S3a = function () {         /* 背面: 高台阶立面(整 1 格) */
  const rows = [];
  for (const d of PB_DTS) for (const aj of [false, true]) {
    PB_reset(); PB_row(12, PB_G, 90);
    PLAYER.autoJump = aj; PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(1.5, d[0]), d[0]));
    rows.push([d[1], aj ? '开(触屏)' : '关(电脑)', r2(s.x), r3(s.y), r3(s.maxY), s.steps, s.autos,
      s.x < 12 ? '被挡' : '上去了']);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '自动跳', '终位 x', '终脚高', '期间最高脚高', '步高次数', '自动跳次数', '结果'], rows};
};
PB_SCN.S3b = function () {         /* 侧面: 从北往南走进楼梯(高台阶朝东 => 东半幅高 1 格、西半幅只有低级) */
  const rows = [];
  for (const d of [PB_DTS[0], PB_DTS[2]]) for (const aj of [false, true]) for (const lx of [12.0, 12.1, 12.2, 12.3, 12.5, 12.7]) {
    PB_reset(); setBlockRaw(12, PB_G, 20, 88); setBlockRaw(12, PB_G, 21, 88);
    PLAYER.autoJump = aj; PB_start(lx, PB_G, 18.5, PB_YAW.S); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(2, d[0]), d[0]));
    const lane = (lx + 0.3 <= 12.5 + 1e-9) ? '低级半幅' : '跨高级半幅';
    rows.push([d[1], r2(lx), lane, aj ? '开' : '关', r2(s.z), r3(s.maxY), s.steps, s.autos, s.z > 22.3 ? '走过' : (s.z < 19.75 ? '被挡' : '停在中途')]);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '走进的 x', '脚印落幅(半宽 0.3)', '自动跳', '终位 z', '期间最高脚高', '步高次数', '自动跳次数', '结果(楼梯占 z 20..22)'], rows};
};

/* ---------------- S4 上半砖(窗台) ---------------- */
PB_SCN.S4 = function () {
  const rows = [];
  for (const d of PB_DTS) for (const aj of [false, true]) {
    PB_reset(); PB_row(12, PB_G, 84);
    PLAYER.autoJump = aj; PB_start(10.5, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(2, d[0]), d[0]));
    rows.push([d[1], aj ? '开(触屏)' : '关(电脑)', r2(s.x), r3(s.y), r3(s.maxY), s.steps, s.autos,
      aj ? (s.x > 13 ? '自动跳送上台面、再走下' : '没上去') : '被挡(台面下净空 0.5 < 身高 1.8)']);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '自动跳', '终位 x', '终脚高', '期间最高脚高', '步高次数', '自动跳次数', '结果'], rows};
};

/* ---------------- S5 栅栏 ---------------- */
PB_SCN.S5a = function () {         /* 站地面直接跳 */
  const rows = [];
  for (const d of PB_DTS) for (const sx of [13.3, 13.6, 14.0]) {
    PB_reset(); PB_row(12, PB_G, 95);
    PLAYER.autoJump = false; PB_start(sx, PB_G, PB_ZC, PB_YAW.W); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(1.5, d[0]), d[0], {jump: true}));
    rows.push([d[1], r2(sx) + (sx === 13.3 ? '(贴栏)' : ''), r2(s.x), r3(s.maxY), r3(s.maxY - PB_G), s.x < 11.7 ? '越过了' : '没过去']);
  }
  return {cols: ['帧长', '起步中心 x(向西)', '终位 x', '期间最高脚高', '顶点(格)', '结果(栏占 x 12..13, 碰撞顶 12.75)'], rows};
};
PB_SCN.S5b = function () {         /* 撞栏不触发自动跳 */
  const rows = [];
  for (const d of PB_DTS) {
    PB_reset(); PB_row(12, PB_G, 95);
    PLAYER.autoJump = true; PB_start(13.8, PB_G, PB_ZC, PB_YAW.W); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(2, d[0]), d[0]));
    rows.push([d[1], r2(s.x), r3(s.y), s.autos, s.steps, s.x < 13.2 ? '翻过去了' : '停在栏前']);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '终位 x', '终脚高', '自动跳次数', '步高次数', '结果'], rows};
};
PB_SCN.S5c = function () {         /* 踏石翻越: 今 2 高木板栏 vs 新栅栏 */
  const rows = [];
  const starts = [];
  for (let x = 13.3; x <= 14.2001; x += 0.1) starts.push(Math.round(x * 10) / 10);
  for (const d of [PB_DTS[0], PB_DTS[2]]) for (const bar of [[false, '今: 2 高木板栏(顶 13)', 0], [true, '新: 栅栏(碰撞顶 12.75)', 95]]) {
    if (PB_KIND === 'box' && !bar[0]) continue;
    if (PB_KIND === 'base' && bar[0]) continue;
    for (const jump of [false, true]) {
      const codes = [];
      for (const x0 of starts) {
        PB_reset();
        if (!bar[0]) { PB_row(12, PB_G, 6); PB_row(12, PB_G + 1, 6); } else PB_row(12, PB_G, 95);
        PB_row(13, PB_G, 3);
        PLAYER.autoJump = false; PB_start(x0, PB_G + 1, PB_ZC, PB_YAW.W); keys['KeyW'] = true;
        const log = PB_sim(PB_frames(2.5, d[0]), d[0], {jump: jump});
        const s = PB_sum(log);
        const top = bar[0] ? 12.75 : 13;
        const onTop = log.some((f) => f.g && Math.abs(f.y - top) < 1e-6);
        const inside = s.x < 11.7;
        codes.push(!inside ? (onTop ? '顶' : '阻') : (s.pops > 0 ? '弹' : (onTop ? '顶内' : '净')));
      }
      rows.push([d[1], bar[1], jump ? '走 + 首帧跳' : '只走不跳', codes.join(' ')]);
    }
  }
  return {cols: ['帧长', '障碍', '动作', '起步中心 x = ' + starts.join(' / ')], rows,
    notes: ['读法: 净 = 不碰障碍直接落进栏内(x<11.7) · 顶内 = 先在栏顶落脚再走进栏内 · 弹 = 途中被挤压兜底弹上(voxel.js 兜底段) · 顶 = 停在栏顶 · 阻 = 没过去']};
};
PB_SCN.S5d = function () {         /* 栏内向外跳 */
  const rows = [];
  for (const d of PB_DTS) {
    PB_reset(); PB_row(12, PB_G, 95);
    PLAYER.autoJump = false; PB_start(10.5, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(1.5, d[0]), d[0], {jump: true}));
    rows.push([d[1], r2(s.x), r3(s.maxY), s.x > 13 ? '出来了' : '出不来']);
  }
  return {cols: ['帧长', '终位 x', '期间最高脚高', '结果'], rows};
};
PB_SCN.S5e = function () {         /* 连排栅栏: 沿排各 z 位都钻不过 */
  const rows = [];
  for (const z of [18.5, 19.5, 20.5, 21.5, 22.5]) {
    PB_reset(); for (let zz = 18; zz <= 23; zz++) setBlockRaw(12, PB_G, zz, 95);
    PLAYER.autoJump = false; PB_start(10.5, PB_G, z, PB_YAW.E); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(120, 1 / 60));
    rows.push([r2(z), r3(s.x), s.x < 12 ? '被挡' : '钻过']);
  }
  return {cols: ['人物 z(栅栏排 x=12, z 18..23)', '终位 x', '结果'], rows};
};

/* ---------------- S6 从高处落到细件上 ---------------- */
PB_SCN.S6 = function () {
  const S6 = [['下半砖', 83, 12.5, '11.5(砖顶)'], ['上半砖', 84, 12.5, '12(台面)'], ['楼梯·低级半幅', 88, 12.1, '11.5'],
    ['楼梯·高级半幅', 88, 12.7, '12'], ['楼梯·脚印跨两级(中心 12.3)', 88, 12.3, '取高 12'], ['栅栏顶', 95, 12.5, '12.75'], ['叠成整块', 96, 12.5, '12']];
  const rows = [];
  for (const c of S6) {
    PB_reset(); PB_row(12, PB_G, c[1]);
    PLAYER.autoJump = false; PB_start(c[2], 15, PB_ZC, PB_YAW.E);
    const log = PB_sim(Math.round(2 / (1 / 60)), 1 / 60); const s = PB_sum(log);
    const e = log[log.length - 1];
    rows.push([c[0], r2(c[2]), r3(s.y), c[3], s.firstLand + ' 帧', r3(s.lastFall),
      (e.g && e.vy === 0 && !collides(pos.x, pos.y, pos.z)) ? '是' : '否']);
  }
  return {cols: ['布景(x=12, y=11)', '下落中心 x', '落点脚高', '原型口径应为', '落地帧', '落差读数 landFall', '终态贴地且不嵌'], rows};
};
/* ---------------- S7 檐下起跳 ---------------- */
PB_SCN.S7 = function () {
  const rows = [];
  for (const c of [['檐板 = 下半砖(盒 14..14.5)', 83], ['对照: 檐口若用上半砖(盒 14.5..15)', 84], ['对照: 檐口若用整块(今屋檐口径)', 3]]) {
    PB_reset(); PB_row(13, 14, c[1]);
    PLAYER.autoJump = false; PB_start(13.5, PB_G, PB_ZC, PB_YAW.E);
    const s = PB_sum(PB_sim(60, 1 / 60, {jump: true}));
    PB_reset(); PB_row(13, 14, c[1]); PB_start(10, PB_G, PB_ZC, PB_YAW.E); keys['KeyW'] = true;
    const w = PB_sum(PB_sim(150, 1 / 60));
    rows.push([c[0], r3(s.maxY), '离地 ' + r3(14 - PB_G) + ' 格 > 身高 1.8', r3(w.maxDyG), w.maxAirRun, r2(w.x)]);
  }
  return {cols: ['头顶件(y=14 格, 脚 11)', '原地跳最高脚高', '檐下行走', '行走最大单帧|Δy|', '行走离地帧', '行走终位 x'], rows};
};
/* ---------------- S8 形状感知射线 ---------------- */
PB_SCN.S8 = function () {
  function h(r) {
    if (!r) return 'null';
    return '{' + r.x + ',' + r.y + ',' + r.z + ' n=' + r.nx + ',' + r.ny + ',' + r.nz + ' t=' + r3(r.t) +
      (r.px !== undefined ? ' 命中点=(' + r3(r.px) + ',' + r3(r.py) + ',' + r3(r.pz) + ')' : '') + '}';
  }
  PB_reset();
  PB_row(12, PB_G, 83);                                            /* 下半砖 z=20..21 */
  PB_row(18, PB_G, 3);                                             /* 整块对照 z=20..21 */
  setBlockRaw(14, PB_G, 22, 88); setBlockRaw(14, PB_G, 23, 88);    /* 楼梯(高台阶朝东) z=22..23 */
  setBlockRaw(16, PB_G, 24, 95); setBlockRaw(16, PB_G, 25, 95);    /* 栅栏 z=24..25 */
  setBlockRaw(12, 13, 26, 84); setBlockRaw(12, 13, 27, 84);        /* 悬空上半砖 z=26..27 */
  const R = [
    ['r1 自上而下打下半砖', {x: 12.3, y: 15, z: 20.5}, {x: 0, y: -1, z: 0}, 10],
    ['r2 水平穿下半砖格的上半空当', {x: 10.5, y: 11.8, z: 20.5}, {x: 1, y: 0, z: 0}, 12],
    ['r3 水平打楼梯踏口立面', {x: 13.2, y: 11.75, z: 22.5}, {x: 1, y: 0, z: 0}, 6],
    ['r4 自下而上打悬空上半砖底面', {x: 12.5, y: 12, z: 26.5}, {x: 0, y: 1, z: 0}, 4],
    ['r5 水平打栅栏(碰撞盒满格脚印)', {x: 14.5, y: 11.4, z: 24.5}, {x: 1, y: 0, z: 0}, 5],
    ['r6 水平打整块(对照)', {x: 15.5, y: 11.5, z: 20.5}, {x: 1, y: 0, z: 0}, 5],
    ['r7 自上而下打楼梯高级顶面(= 格顶, 对照)', {x: 14.7, y: 15, z: 22.5}, {x: 0, y: -1, z: 0}, 10],
    ['r8 水平打楼梯低级立面(面在格边, 对照)', {x: 13.2, y: 11.25, z: 22.5}, {x: 1, y: 0, z: 0}, 6],
    ['r9 水平打栅栏高出本格的那 0.75(射线在 y=12.4, 即上一格)', {x: 14.5, y: 12.4, z: 24.5}, {x: 1, y: 0, z: 0}, 5],
    ['r10 自上而下打栅栏碰撞顶(12.75, 在本格之上)', {x: 16.5, y: 15, z: 24.5}, {x: 0, y: -1, z: 0}, 10],
  ];
  const rows = [];
  for (const r of R) rows.push([r[0], h(PB_rayOrig(r[1], r[2], r[3])), h(raycastVoxel(r[1], r[2], r[3]))]);
  return {cols: ['射线', '仓库原版 raycastVoxel', '本台 raycastVoxel'], rows};
};
PB_SCN.S8b = function () {         /* 滑翔离地列探读数(physics 内: pos.y - (gHit.y + 1)) */
  PB_reset();
  PB_row(12, PB_G, 83); PB_row(13, PB_G, 84); setBlockRaw(14, PB_G, 20, 95); setBlockRaw(14, PB_G, 21, 95);
  setBlockRaw(15, PB_G, 20, 88); setBlockRaw(15, PB_G, 21, 88); PB_row(16, PB_G, 3);
  const P = [['整块顶(脚 12)', 16.5, 12], ['下半砖顶(脚 11.5)', 12.5, 11.5], ['上半砖顶(脚 12)', 13.5, 12],
    ['栅栏顶(脚 12.75)', 14.5, 12.75], ['楼梯高级(脚 12)', 15.7, 12], ['楼梯低级(脚 11.5)', 15.2, 11.5]];
  const rows = [];
  for (const p of P) {
    const o = {x: p[1], y: p[2], z: PB_ZC}; const dv = {x: 0, y: -1, z: 0};
    const a = PB_rayOrig(o, dv, WORLD_H, isSolid); const b = raycastVoxel(o, dv, WORLD_H, isSolid);
    rows.push([p[0], a ? r3(p[2] - (a.y + 1)) : '∞', b ? r3(p[2] - (b.y + 1)) : '∞', (b && b.py !== undefined) ? r3(p[2] - b.py) : '∞']);
  }
  return {cols: ['站立处', '原版读数 gHeight', '本台读数(仍按 gHit.y+1 算)', '若改按命中点算(脚 − py)'], rows};
};
/* ---------------- S9 牲畜 / 怪物 / 掉落物贴地(真 MobCore.stepMove + 真 groundUnderAt/settle/restYAt) ---------------- */
PB_SCN.S9 = function () {
  const layouts = [['今: 木板 2 高 ×3', 6, 2], ['新: 栅栏 ×3', 95, 1], ['下半砖 ×3', 83, 1], ['楼梯 ×3(高台阶朝东)', 88, 1],
    ['上半砖 ×3', 84, 1], ['叠成整块 ×3', 96, 1], ['整块台阶 1 高 ×3', 3, 1]];
  const rows = [];
  for (const lay of layouts) for (const q of [['Q0 今: 整数列顶 groundTop', groundTop], ['Q1 盒级列顶(最高盒顶 − 1)', PB_colTop]]) {
    PB_reset();
    for (let x = 12; x <= 14; x++) for (let y = 0; y < lay[2]; y++) PB_row(x, PB_G + y, lay[1]);
    PB_gtop = q[1];
    const m = {pos: {x: 10.5, y: 0, z: PB_ZC}, cfg: {fly: false}};
    PB_mobsSettle(m, 1);
    const trail = [];
    for (let i = 1; i <= 300; i++) {
      MobCore.stepMove(m, 0.02, 0, (bx, bz) => PB_mobsGroundUnderAt(bx, bz, m.pos.y));
      PB_mobsSettle(m, 1);
      if (i % 50 === 0) trail.push(r2(m.pos.x) + '→' + r2(m.pos.y));
    }
    const rest = PB_dropsRestYAt(12.5, PB_ZC, PB_G);
    const topH = PB_colTop(12, 20) + 1;          /* 碰撞顶高(高度) */
    const visH = Math.min(topH, groundTop(12, 20) + 1);  /* 视觉顶高 = 碰撞顶截到格顶(栅栏视觉顶 = 格顶) */
    rows.push([lay[0], q[0], r2(m.pos.x), r3(m.pos.y), trail.join(' · '), m.pos.x < 12.5 ? '是' : '否', r3(rest), r3(rest - topH), r3(rest - visH)]);
  }
  PB_gtop = groundTop;
  return {cols: ['布景(x=12..14)', '世界查询', '怪: 终 x', '怪: 终脚高', '怪: 轨迹(x→脚高, 每 50 步)', '拦在障前', '掉落物悬浮线 restY', '离碰撞顶', '离视觉顶(碰撞顶截到格顶)'],
    rows, notes: ['怪物走法 = Mobs.move 同式: MobCore.stepMove(x 轴) → settle; 起点 x=10.5 脚 11, 每步 +0.02 共 300 步(畅通应到 16.5)。掉落物悬浮高度 HOVER = 0.35(真常量)。']};
};
/* ---------------- S10 触屏(自动跳开)互动汇总 ---------------- */
PB_SCN.S10 = function () {
  const rows = [];
  const E = PB_YAW.E;
  const scenes = [
    ['下半砖 ×3', () => { for (let x = 12; x <= 14; x++) PB_row(x, PB_G, 83); }, 10, 20.5, E],
    ['下半砖一片(斜向约 30° 走上)', () => { for (let x = 12; x <= 14; x++) for (let z = 18; z <= 23; z++) setBlockRaw(x, PB_G, z, 83); }, 10, 23.5, E + 0.5],
    ['楼梯(低侧上)', () => { PB_row(12, PB_G, 88); for (let x = 13; x <= 18; x++) PB_row(x, PB_G, 3); }, 10, 20.5, E],
    ['半砖 + 整块(半砖当台阶)', () => { PB_row(12, PB_G, 83); for (let x = 13; x <= 18; x++) PB_row(x, PB_G, 3); }, 10, 20.5, E],
    ['整块台阶 1 高', () => { for (let x = 12; x <= 18; x++) PB_row(x, PB_G, 3); }, 10, 20.5, E],
    ['楼梯高台阶立面', () => { PB_row(12, PB_G, 90); }, 10, 20.5, E],
    ['上半砖(窗台)', () => { PB_row(12, PB_G, 84); }, 10.5, 20.5, E],
    ['栅栏', () => { PB_row(12, PB_G, 95); }, 13.8, 20.5, PB_YAW.W],
  ];
  for (const d of [PB_DTS[0], PB_DTS[2]]) for (const sc of scenes) {
    PB_reset(); sc[1]();
    PLAYER.autoJump = true; PB_start(sc[2], PB_G, sc[3], sc[4]); keys['KeyW'] = true;
    const s = PB_sum(PB_sim(PB_frames(sc[0] === '栅栏' ? 2 : 1.5, d[0]), d[0]));
    rows.push([d[1], sc[0], s.autos, s.steps, r2(s.x), r2(s.z), r3(s.y)]);
  }
  PLAYER.autoJump = PB_AJ0;
  return {cols: ['帧长', '布景', '自动跳次数', '步高次数', '终位 x', '终位 z', '终脚高'], rows};
};
`;

/* ================= 建引擎 ================= */
const KINDS = {
  base: {label: 'A 现状', patch: false, step: false},
  box: {label: 'B 盒级·无步高', patch: true, step: false},
  step: {label: 'C 盒级·步高0.6', patch: true, step: true},
};
const PATCHLOG = [];
const TEXTS = mkTexts();
function mkEngine(kind) {
  const k = KINDS[kind];
  const ctx = vm.createContext({console: quiet});
  const run = (src, name) => vm.runInContext(src, ctx, {filename: name});
  run(read('js/config.js'), 'js/config.js');
  const src0 = read('js/voxel.js');
  let src = src0;
  if (k.patch) {
    for (const p of PATCHES) {
      if (!k.step && p.on === 'step') continue;
      const n = src.split(p.find).length - 1;
      if (n !== 1) throw new Error('补丁 ' + p.id + ' 命中 ' + n + ' 次(应恰 1)');
      if (kind === 'step') PATCHLOG.push({id: p.id, line: src0.slice(0, src0.indexOf(p.find)).split('\n').length, title: p.title});
      src = src.replace(p.find, () => p.rep);
    }
  }
  run(src, 'js/voxel.js' + (k.patch ? '(探针补丁后)' : ''));
  /* input.js 的占位(仅 physics 在调用期读取) —— test/voxel.test.js 同款 */
  run('var keys = {}; var touchMove = {x: 0, y: 0}; var touchSprint = false;', 'input.js(占位)');
  /* 取原名版(必须单独一次 runInContext: 同脚本内函数声明提升会捕到重定义后的) */
  run('var PB_rayOrig = raycastVoxel; var PB_collidesOrig = collides;', 'probe/capture');
  run(PRELUDE.replace('__KIND__', kind).replace('__STEP__', k.step ? 'true' : 'false'), 'probe/prelude');
  if (k.patch) run(OVERRIDE, 'probe/override');
  run(read('js/mob-core.js'), 'js/mob-core.js');
  run(TEXTS.mobs, 'js/mobs.js(抽取 groundUnderAt/settle)');
  run(TEXTS.drops, 'js/drops.js(抽取 groundUnderAt/restYAt)');
  run(DRIVER, 'probe/driver');
  const eng = {kind, label: k.label, ctx,
    scn(name, arg) {
      return JSON.parse(run('JSON.stringify(PB_SCN[' + JSON.stringify(name) + '](' + JSON.stringify(arg === undefined ? null : arg) + '))', 'scn/' + name));
    },
    eq(name, dt) {
      return JSON.parse(run('JSON.stringify(PB_EQ[' + JSON.stringify(name) + '](' + dt + '))', 'eq/' + name));
    }};
  return eng;
}

/* ================= 输出 ================= */
function head(t) { out(''); out('## ' + t); }
function table(cols, rows) {
  out('| ' + cols.join(' | ') + ' |');
  out('|' + cols.map(() => '---').join('|') + '|');
  for (const r of rows) out('| ' + r.join(' | ') + ' |');
}
function showScn(title, desc, kinds, name, arg) {
  head(title);
  if (desc) out(desc);
  let cols = null;
  const rows = [];
  for (const k of kinds) {
    try {
      const r = ENGINES[k].scn(name, arg);
      cols = r.cols; for (const row of r.rows) rows.push([ENGINES[k].label].concat(row));
      if (r.notes && k === kinds[0]) for (const n of r.notes) out('- ' + n);
    } catch (e) { crashed++; rows.push([ENGINES[k].label, '【装具炸】' + (e && e.message ? e.message : e)]); }
  }
  table(['引擎'].concat(cols || ['错误']), rows);
}

out('# T-W6a 踩踏物理 · 探针输出(丢弃式 · 开发机 Node 仿真 · 不是浏览器 / iPad 实测)');
out('# 基线: ' + ROOT + ' @ ' + sha + ' · 只读装载 js/config.js + js/voxel.js + js/mob-core.js, 抽取 mobs.js / drops.js 两个函数 · ' + new Date().toISOString());
out('# 三台引擎: A 现状(voxel.js 原文, 细件当整块) / B 盒级(4 处补丁 + collides/raycastVoxel 重定义) / C 盒级 + 步高 0.6(再 1 处补丁)');
out('# 场景坐标: 地表站立面脚高 11(地块占 y<=10); 走廊 z=20..21, 中线 20.5; 自动跳两态是手工翻 PLAYER.autoJump');
const ENGINES = {};
try {
  for (const k of Object.keys(KINDS)) ENGINES[k] = mkEngine(k);
} catch (e) {
  out('');
  out('【装具炸】引擎装载失败: ' + (e && e.stack ? e.stack : e));
  crashed++;
}
const bridge = (code) => vm.runInContext(code, ENGINES.base.ctx);
if (ENGINES.base) {
  const P = bridge('PLAYER');
  out('# PLAYER(仓库现值): hx=' + P.hx + ' hz=' + P.hz + ' height=' + P.height + ' speed=' + P.speed + ' jump=' + P.jump + ' gravity=' + P.gravity +
    ' fallCap=' + P.fallCap + ' substep=' + P.substep + ' autoJump(本机缺省 ' + P.autoJump + ')' +
    ' · 步高 STEP=0.6(现仓无此数值) · 世界 ' + bridge('WORLD_W') + '×' + bridge('WORLD_D') + '×' + bridge('WORLD_H'));
  out('# 物理帧序(voxel.js 原文, B/C 台逐字节保留): 输入 → 流体采样 → 重力/跳跃 → Y 子步 → X 子步 → Z 子步 → 自动跳 → 挤压兜底 → 篝火/落差');
  out('# 补丁清单(对 voxel.js @ ' + sha + '; 每处恰好命中一次):');
  for (const p of PATCHLOG) out('#   ' + p.id + ' voxel.js:' + p.line + ' ' + p.title);
}

if (ENGINES.base) {
  head('S0 自检 · 整块世界三台逐帧全等(14 个场景 × 3 种帧长; 比较每帧 x/y/z/vx/vy/贴地/落地事件/落差读数)');
  const dts = [[1 / 60, '60 帧'], [1 / 30, '30 帧'], [0.05, '上限 0.05s']];
  const names = {flat: '平地直走', jump: '原地跳', wallOff: '撞 1 格墙(自动跳关)', wallOn: '撞 1 格墙(自动跳开)', fall: '高处落下',
    ceiling: '顶头', vault2: '踏石跳 2 高栏', ledge: '走下 1 格坎', steps3: '三级整块台阶(自动跳开)', diag: '斜向蹭墙',
    squeeze: '嵌在方块里(挤压兜底)', edge: '世界边缘', strafe: '贴墙横移', rail: '斜向蹭墙角'};
  let worst = 0; let total = 0; let eqCrash = 0; const rows = [];
  for (const n of Object.keys(names)) {
    const cells = [];
    for (const d of dts) {
      try {
        const a = ENGINES.base.eq(n, d[0]); const b = ENGINES.box.eq(n, d[0]); const c = ENGINES.step.eq(n, d[0]);
        let m = 0;
        if (a.length !== b.length || a.length !== c.length) m = Infinity;
        for (let i = 0; i < a.length && isFinite(m); i++) for (const f of ['x', 'y', 'z', 'vx', 'vy', 'g', 'land', 'landFall']) {
          m = Math.max(m, Math.abs(a[i][f] - b[i][f]), Math.abs(a[i][f] - c[i][f]));
        }
        if (a.length === 0) throw new Error('0 帧');
        total += a.length * 3; worst = Math.max(worst, m);
        cells.push(d[1] + ': ' + (m === 0 ? '全等' : m === Infinity ? '帧数不同' : '最大偏差 ' + m.toExponential(2)) + '(' + a.length + ' 帧)');
      } catch (e) { crashed++; eqCrash++; cells.push(d[1] + ':【装具炸】' + (e && e.message ? e.message : e)); }
    }
    rows.push([names[n]].concat(cells));
  }
  table(['场景', '60 帧', '30 帧', '上限 0.05s'], rows);
  if (eqCrash > 0 || total === 0) {
    out('- ⚠ 自检**未完成**: 装具炸 ' + eqCrash + ' 处 / 实际比较 ' + total + ' 帧次 —— 不得据此下任何「全等」结论。');
  } else {
    out('- 合计比较 ' + total + ' 帧次(每帧次 × 3 台 × 8 个读数); 全局最大偏差 = ' + (worst === 0 ? '0(逐位全等)' : worst.toExponential(2)) +
      (worst === 0 ? ' ⇒ 盒级碰撞与步高段对「全整块世界」零影响。' : ' ⚠ 自检不过, 后续读数需复核。'));
  }

  showScn('S0 自检 · 整数脚高处「盒级 collides」与「整格 collides」逐点等价', null, ['box'], 'S0c');
  showScn('S0 自检 · 分数脚高处两版的差异(盒级新增的能力面; 人物中心对着形状正中)', null, ['base', 'step'], 'S0c2');
  showScn('S0 · 原地跳实际顶点按帧长(A 台; 真积分器 = 重力先于位移)', 'U1 §6.1 表 STEP-D 引 F20:「60 帧约 1.49 / 30 帧约 1.57 / 帧长上限下约 1.64, 随帧长升高」。下表是实跑读数。', ['base'], 'S0d');
}
showScn('S1 下半砖: 走上 / 走下(DB-S1 · DB-S10)', '布景: 地表 x<12 · 下半砖 x=12..14(y=11 格) · 地表 x≥15; 自西向东走 2.5 s。', ['base', 'box', 'step'], 'S1');
showScn('S1 逐帧留痕: 迈上砖沿前后 / 走下砖沿后(C 台, 60 帧, 自动跳关)', null, ['step'], 'S1t');
showScn('S2 楼梯: 从低侧走上(DB-S2 · DB-S10)', '布景: 楼梯(高台阶朝东)x=12 · 整块 x=13..18(顶 12); 自西向东走 2 s。', ['base', 'box', 'step'], 'S2');
showScn('S2 逐帧留痕(C 台, 60 帧)', null, ['step'], 'S2t');
showScn('S2 楼梯: 从高级走下(DB-S2「从高级走下不用跳, 两级各贴面」)', '布景同上; 自 (16, 脚 12) 向西走 2 s。', ['base', 'step'], 'S2d');
showScn('S2e 三级连续楼梯: 走上 / 走下(表 HUT-D 折算 · DB-S2)', null, ['base', 'box', 'step'], 'S2e');
showScn('S3a 楼梯背面 = 高台阶立面(DB-S2「撞不过去」· DB-S10「照旧自动跳」)', '布景: 楼梯(高台阶朝西)x=12, 西侧先撞到高台阶的立面(整 1 格); 自西向东走 1.5 s。', ['base', 'box', 'step'], 'S3a');
showScn('S3b 楼梯侧面: 从北往南走进(DB-S2「从侧面撞不过去」)', '布景: 楼梯(高台阶朝东)占 (12, 11, z 20..21) —— 东半幅 x 12.5..13 高 1 格, 西半幅 x 12..12.5 只有低级 0.5; 自 z=18.5 向南走 2 s。', ['base', 'step'], 'S3b');
showScn('S4 上半砖(窗台): 台下走不过去(DB-S3)· 触屏自动跳送上台面(DB-L2 注)', '布景: 上半砖 x=12(y=11 格, 盒 11.5..12); 自西向东走 2 s。', ['base', 'box', 'step'], 'S4');
showScn('S5a 栅栏: 站地面直接跳过不去(DB-S4)', '布景: 栅栏 x=12(y=11 格, 碰撞盒 11..12.75); 两侧都是地面; 按一次「前 + 跳」向西 1.5 s。A 台 = 栅栏若只是 1 格整块的对照。', ['base', 'box', 'step'], 'S5a');
showScn('S5b 栅栏: 撞栏不触发自动跳(DB-S4 末句)', '布景同上; 自动跳开, 自 x=13.8 只走不跳向西 2 s。', ['base', 'box', 'step'], 'S5b');
showScn('S5c 踏石翻越(DB-S4「踩踏石再跳能上栏顶并落进栏内」· H1「两级翻越保持」)', '布景照表 PEN-D 折算: 地面脚 11 · 踏石 x=13(顶 12) · 障碍 x=12。今 = 2 高木板(y=11,12, 顶 13); 新 = 栅栏(碰撞顶 12.75)。在踏石上不同起步位, 向西 2.5 s。', ['base', 'box', 'step'], 'S5c');
showScn('S5d 栅栏: 栏内向外跳不出(DB-S5 注「栏是单向的」)', '布景: 栏内 x=10.5 向东「前 + 跳」1.5 s。', ['base', 'box', 'step'], 'S5d');
showScn('S5e 栅栏: 连排之间钻不过(DB-S4「连排栅栏之间钻不过」)', null, ['box', 'step'], 'S5e');
showScn('S6 从高处落到细件上(DB-S6「落在对应顶面, 不穿透、不卡住」)', '布景: 起脚高 15 自由落体 2 s(60 帧), 下落正下方 x=12 处的细件。落差读数 = worldEvents.landFall(模式层摔伤读的是它)。', ['base', 'step'], 'S6');
showScn('S7 檐下起跳碰头', '布景照表 HUT-D 折算: 头顶件在 y=14 格(脚 11 上方 3 格; 小屋檐板 y=28 对站立面 25 同距), 原地跳一次 1 s; 再檐下走过 2.5 s。', ['base', 'box', 'step'], 'S7');
showScn('S8 形状感知射线(D4): 同一组射线跑仓库原版与原型版', null, ['base', 'step'], 'S8');
showScn('S8b 射线调用方之一: 滑翔离地列探(voxel.js physics 内 gHeight = pos.y − (gHit.y + 1))', '展翼判据是 gHeight > 2; 读数变不变、判据变不变看此表。', ['base', 'step'], 'S8b');
showScn('S9 牲畜 / 怪物 / 掉落物贴地(D5 · DB-S5 · DB-S11)', '世界查询两口径: Q0 = 今 groundTop(整数列顶) · Q1 = 盒级列顶(列内最高盒顶 − 1, 沿用「格 y」口径, 消费方的 +1 不动)。两口径下消费方源文一字不改。', ['step'], 'S9');
showScn('S10 触屏(自动跳开)互动汇总(DB-S10)', null, ['base', 'step'], 'S10');

out('');
out('# 收尾: 装具炸 ' + crashed + ' 处。口径重申: 全是开发机 Node 仿真读数; 观感(顿不顿、平不平滑)不在此列。');
const text = L.join('\n') + '\n';
if (OUT) { fs.mkdirSync(path.dirname(OUT), {recursive: true}); fs.writeFileSync(OUT, text, 'utf8'); }
process.stdout.write(text);
process.exitCode = crashed ? 1 : 0;
