/* W1-1 设计探针（只读 · 非交付物）——「斜进 1 格宽门洞」的数值推演。
   口径（main @ 7d73d9a 亲读）：
   · js/voxel.js:258-272  collides：整格粒度 + ε=1e-4（贴面不算重叠）
   · js/voxel.js:438-487  stepMove：Y→X→Z 分轴、每步 ≤ substep(0.25)、受阻贴齐并把该轴速度清零
   · js/voxel.js:489-496  自动跳探测点：沿输入方向前探 0.45 格、脚上 1.05 格，盒不碰撞才起跳
   · js/voxel.js:290-313  速度向量先归一再乘速度（推幅不调制速度）
   前提：贴地行走（不起跳弧、无流体、无滑翔）；门洞 2 格高、门楣（y=2）实心；门框与门洞同处一层（厚 1 格，z=0 层）。
   坐标：门格 x∈[0,1)、z∈[0,1)（格心 0.5, 0.5），人从 z<0 一侧朝 +z 进；「门心偏出」= 中心 x − 0.5；
   「层内进度」= 中心 z − hz，0 = 盒前沿贴门框近侧面，1 = 盒后沿贴远侧面（整体越门）。
   订正说明：上一支探针（probe-player-framing.mjs G 段）把触框力臂取成 hx，本探针按真实语义改为 0.5 + hz。
   用法：node .scratch/world-tuning/ui-design/probe-door-slide.mjs */
const EPS = 1e-4;
const SETS = {
  '现仓': {hx: 0.2, hz: 0.2, height: 1.8, substep: 0.25, walk: 5.0, sprint: 8.5, jump: 8.6, autoJump: true},
  '对齐': {hx: 0.3, hz: 0.3, height: 1.8, substep: 0.25, walk: 4.317, sprint: 5.612, jump: 8.6, autoJump: true},
};

/* 世界：y<0 地面；z=0 层是墙（门洞列 y<2 敞开，y=2 门楣实心，墙高到 y=2）；其余空气 */
function mkSolid(doorCols) {
  return (x, y, z) => {
    if (y < 0) return true;
    if (z !== 0) return false;
    if (y >= 3) return false;
    return !(doorCols.includes(x) && y < 2);
  };
}
function collides(px, py, pz, P, solid) {
  const minX = Math.floor(px - P.hx + EPS); const maxX = Math.floor(px + P.hx - EPS);
  const minY = Math.floor(py + EPS); const maxY = Math.floor(py + P.height - EPS);
  const minZ = Math.floor(pz - P.hz + EPS); const maxZ = Math.floor(pz + P.hz - EPS);
  for (let x = minX; x <= maxX; x++) for (let y = minY; y <= maxY; y++) for (let z = minZ; z <= maxZ; z++) {
    if (solid(x, y, z)) return true;
  }
  return false;
}
function stepMove(axis, d, pos, P, solid) {
  if (d === 0) return null;
  const n = Math.max(1, Math.ceil(Math.abs(d) / P.substep));
  const s = d / n;
  for (let i = 0; i < n; i++) {
    const nx = axis === 0 ? pos.x + s : pos.x;
    const ny = axis === 1 ? pos.y + s : pos.y;
    const nz = axis === 2 ? pos.z + s : pos.z;
    if (collides(nx, ny, nz, P, solid)) return {nx, ny, nz};
    pos.x = nx; pos.y = ny; pos.z = nz;
  }
  return null;
}
/* 跑一段：start=[x,z]、dir=[dx,dz]（输入方向，不必归一）、spd 格/秒、dt 秒、maxT 秒；
   onFrame 回调可在停住后换方向（贴框修正）。返回首次触框 / 恢复前进 / 整体越门的时刻与位置。
   自动跳只计数、不模拟跳跃弧（触发帧单列 T7）。 */
function run(P, solid, start, dir, spd, dt, maxT, onFrame) {
  const pos = {x: start[0], y: 0, z: start[1]};
  const vel = {x: 0, y: 0, z: 0};
  let ux = dir[0]; let uz = dir[1];
  const r = {contact: null, fwd: null, crossed: null, jumps: [], hitX: 0};
  const frames = Math.ceil(maxT / dt);
  for (let f = 0; f < frames; f++) {
    const t = f * dt;
    const len = Math.hypot(ux, uz);
    vel.x = ux / len * spd; vel.z = uz / len * spd; /* :313 */
    const hitY = stepMove(1, vel.y * dt, pos, P, solid); /* 贴地：vel.y=0，恒 null */
    if (hitY) vel.y = 0;
    const hitX = stepMove(0, vel.x * dt, pos, P, solid);
    if (hitX) {
      pos.x = vel.x > 0 ? Math.floor(hitX.nx + P.hx - 1e-4) - P.hx : Math.floor(hitX.nx - P.hx + 1e-4) + 1 + P.hx;
      vel.x = 0; r.hitX++;
    }
    const hitZ = stepMove(2, vel.z * dt, pos, P, solid);
    if (hitZ) {
      pos.z = vel.z > 0 ? Math.floor(hitZ.nz + P.hz - 1e-4) - P.hz : Math.floor(hitZ.nz - P.hz + 1e-4) + 1 + P.hz;
      vel.z = 0;
    }
    /* 自动跳（:493-496；wasGround 恒真） */
    if (P.autoJump && (hitX || hitZ) && len > 0 && vel.y <= 0.01 &&
        !collides(pos.x + ux / len * 0.45, pos.y + 1.05, pos.z + uz / len * 0.45, P, solid)) {
      r.jumps.push({t, off: pos.x - 0.5, prog: pos.z - P.hz, by: hitX ? (hitZ ? 'X+Z' : 'X') : 'Z'});
    }
    if (hitZ && !r.contact) r.contact = {t, x: pos.x, z: pos.z};
    if (r.contact && !r.fwd && pos.z > r.contact.z + 1e-6) r.fwd = {t: t + dt, x: pos.x};
    if (!r.crossed && pos.z - P.hz >= 1 - 1e-9) r.crossed = t + dt;
    if (r.crossed) break;
    if (onFrame) { const d2 = onFrame(pos, t, !!hitZ); if (d2) { ux = d2[0]; uz = d2[1]; } }
  }
  if (r.contact && r.fwd) r.slide = Math.abs(r.fwd.x - r.contact.x);
  return r;
}
const f = (x, n) => x.toFixed(n);
const RAD = Math.PI / 180;
const KEYS = Object.keys(SETS);

console.log('=== T1. 直推（θ=0）：从中线偏 δ 处朝 +z 直推——进 / 停（停 = 被门框挡住，直进带外）===');
console.log('δ(格，门心偏出)   ' + KEYS.map((k) => `${k}:进/停`).join('   ') + '   解析带半宽(现仓/对齐)=0.3/0.2');
for (let d10 = -6; d10 <= 6; d10++) {
  const dl = d10 / 20;
  const row = KEYS.map((k) => {
    const P = SETS[k];
    const r = run(P, mkSolid([0]), [0.5 + dl, -3.5], [0, 1], P.walk, 1 / 60, 3);
    return r.crossed ? '进' : '停';
  });
  console.log(`${(dl >= 0 ? '+' : '') + f(dl, 2)}            ${row.join('                ')}`);
}

console.log('\n=== T2. 斜进（瞄准门心，自 4 格外直线路径推进，不修正方向）@30fps ===');
console.log('θ    触框偏出格(现仓/对齐)   滑入格 步行(现仓/对齐)   滑入秒 步行(现仓/对齐)   滑入秒 疾跑(现仓/对齐)   自起步到整体越门秒 步行/疾跑(对齐)');
for (const th of [5, 10, 15, 20, 30, 45, 60, 75]) {
  const cells = {};
  for (const k of KEYS) {
    const P = SETS[k];
    const dx = Math.sin(th * RAD); const dz = Math.cos(th * RAD);
    for (const sp of ['walk', 'sprint']) cells[k + sp] = run(P, mkSolid([0]), [0.5 - 4 * dx, 0.5 - 4 * dz], [dx, dz], P[sp], 1 / 30, 6);
  }
  const off = (r) => (r.contact ? Math.abs(r.contact.x - 0.5) : 0);
  const sl = (r) => (r.contact ? f(r.slide, 3) : '直进');
  const du = (r) => (r.contact ? f(r.fwd.t - r.contact.t, 3) : '0');
  const A = cells['对齐walk'];
  console.log([String(th).padEnd(4),
    `${f(off(cells['现仓walk']), 3)} / ${f(off(A), 3)}`.padStart(22),
    `${sl(cells['现仓walk'])} / ${sl(A)}`.padStart(22),
    `${du(cells['现仓walk'])} / ${du(A)}`.padStart(20),
    `${du(cells['现仓sprint'])} / ${du(cells['对齐sprint'])}`.padStart(20),
    `${f(A.crossed, 2)} / ${f(cells['对齐sprint'].crossed, 2)}`].join('  '));
}

console.log('\n=== T3. 斜进的瞄准容差：路径在门框近侧面（z=0）上偏离门心 δ 格仍能进的上界（正 = 偏向横向分量要去的那一侧）===');
console.log('θ    实测上界(现仓/对齐)    解析上界 = 0.5 − hx + hz·tanθ(现仓/对齐)    下侧：不限（顺墙滑过去；10 秒内为准）');
for (const th of [15, 30, 45, 60]) {
  const dx = Math.sin(th * RAD); const dz = Math.cos(th * RAD);
  const up = KEYS.map((k) => {
    const P = SETS[k];
    let hi = null;
    for (let d100 = -80; d100 <= 120; d100 += 1) {
      const dl = d100 / 100; /* 路径在 z=0 平面的门心偏出 */
      const r = run(P, mkSolid([0]), [0.5 + dl - 4 * dx, -4 * dz], [dx, dz], P.walk, 1 / 60, 10);
      if (r.crossed) hi = dl;
    }
    return hi;
  });
  const an = KEYS.map((k) => 0.5 - SETS[k].hx + SETS[k].hz * Math.tan(th * RAD));
  console.log([String(th).padEnd(4), `${f(up[0], 2)} / ${f(up[1], 2)}`.padStart(20), `${f(an[0], 3)} / ${f(an[1], 3)}`.padStart(34)].join('  '));
}

console.log('\n=== T4. 贴框修正：中线偏 0.3 直推；停住（或直接进）后下一帧把方向拨向门心（倾角 φ）→ 恢复前进用时 ===');
for (const k of KEYS) {
  const P = SETS[k];
  for (const sp of ['walk', 'sprint']) {
    const cells = [];
    for (const phi of [15, 30, 45]) {
      let t0 = null;
      const r = run(P, mkSolid([0]), [0.8, -3.5], [0, 1], P[sp], 1 / 30, 4, (pos, t, hitZ) => {
        if (hitZ && t0 === null) { t0 = t; return [-Math.sin(phi * RAD), Math.cos(phi * RAD)]; }
        return null;
      });
      cells.push(r.contact ? (r.fwd ? `φ${phi}°:${f(r.fwd.t - t0, 2)}s` : `φ${phi}°:不进`) : '直进（不触框）');
    }
    console.log(`${k} ${sp.padEnd(6)}  ${cells.join('   ')}`);
  }
}

console.log('\n=== T5. 帧率敏感度（对齐值，斜进 45° 疾跑 / 步行）：滑入秒 ===');
for (const fps of [20, 30, 60, 120]) {
  const P = SETS['对齐'];
  const dx = Math.sin(45 * RAD); const dz = Math.cos(45 * RAD);
  const o = ['walk', 'sprint'].map((sp) => {
    const r = run(P, mkSolid([0]), [0.5 - 4 * dx, 0.5 - 4 * dz], [dx, dz], P[sp], 1 / fps, 6);
    return `${sp} ${f(r.fwd.t - r.contact.t, 3)}s（滑入 ${f(r.slide, 3)} 格）`;
  });
  console.log(`${String(fps).padStart(3)} fps   ${o.join('   ')}`);
}

console.log('\n=== T6. 2 格宽门洞（门格 x=0,1）：直进带半宽 / 斜进 45°（自两门格中线量）===');
for (const k of KEYS) {
  const P = SETS[k];
  let firstStop = null;
  for (let d10 = 0; d10 <= 30; d10++) {
    const dl = d10 / 20;
    const r = run(P, mkSolid([0, 1]), [1 + dl, -3.5], [0, 1], P.walk, 1 / 60, 3);
    if (!r.crossed) { firstStop = dl; break; }
  }
  const dx = Math.sin(45 * RAD); const dz = Math.cos(45 * RAD);
  const r = run(P, mkSolid([0, 1]), [1 - 4 * dx, 0.5 - 4 * dz], [dx, dz], P.walk, 1 / 30, 6);
  console.log(`${k}  解析带半宽 ${f(1 - P.hx, 3)}；首个停住的偏置 ${f(firstStop, 2)}；斜进 45°：触框偏出 ${r.contact ? f(Math.abs(r.contact.x - 1), 3) : '直进'}、滑入 ${r.contact ? f(r.slide, 3) + ' 格 / ' + f(r.fwd.t - r.contact.t, 3) + ' s' : '—'}`);
}

console.log('\n=== T7. 自动跳（触屏默认开）会不会在穿门途中触发：触发帧的层内进度 / 受阻轴 ===');
console.log('θ     现仓 步行              现仓 疾跑              对齐 步行              对齐 疾跑');
for (const th of [5, 10, 15, 20, 30, 45, 60, 75]) {
  const cells = [];
  for (const k of KEYS) {
    const P = SETS[k];
    const dx = Math.sin(th * RAD); const dz = Math.cos(th * RAD);
    for (const sp of ['walk', 'sprint']) {
      const r = run(P, mkSolid([0]), [0.5 - 4 * dx, 0.5 - 4 * dz], [dx, dz], P[sp], 1 / 30, 6);
      const j = r.jumps;
      cells.push(j.length ? `跳×${j.length}(进度 ${f(j[0].prog, 2)}, ${j[0].by})` : '不跳');
    }
  }
  console.log([String(th).padEnd(5), cells[0].padEnd(20), cells[1].padEnd(21), cells[2].padEnd(20), cells[3]].join('  '));
}
console.log('直推（θ=0，带内）两套参数都不触发；贴框停住（带外直推）时探测盒压在门框上、不触发（T1 的每次『停』均 0 跳）。');
let straightJumps = 0; let stopJumps = 0;
for (const k of KEYS) {
  const P = SETS[k];
  straightJumps += run(P, mkSolid([0]), [0.5, -3.5], [0, 1], P.walk, 1 / 30, 3).jumps.length;
  const r2 = run(P, mkSolid([0]), [0.5 + (k === '对齐' ? 0.3 : 0.45), -3.5], [0, 1], P.walk, 1 / 30, 1.5);
  stopJumps += r2.jumps.length;
}
console.log(`核对：直推带内触发的帧数合计 ${straightJumps}；带外直推停住期间触发的帧数合计 ${stopJumps}。`);
