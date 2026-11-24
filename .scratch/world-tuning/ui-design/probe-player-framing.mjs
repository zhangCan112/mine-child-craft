/* 设计探针（只读 · 非交付物）—— W1-1 玩家数值对齐后的越肩相机画面占比 / 门洞占比 / 透视余量的纸面推算。
   口径（main @ 7d73d9a 亲读）：
   · js/world.js:52            PerspectiveCamera(72, aspect, …) → 垂直 FOV 72°
   · js/camera-rig.js:50-80    相机 = 眼睛 + 相机局部偏移；背后 (shoulder, lift, dist)，正面 (0, 0, dist) 且转 180°
   · js/config.js:91-98        CAM.dist 3.2 / shoulder 0.55 / lift 0.18 / hideDist 0.9
   · js/mob-look-kit.js:124-135 humanoid 基座盒（px），PX = 1/16（:25）
   前提：人物静止站立（双臂垂放）；相机满距（无遮挡收拢）；不含手持物、装甲、翼。
   用法：node .scratch/world-tuning/ui-design/probe-player-framing.mjs */
const RAD = Math.PI / 180;
const TAN = Math.tan(36 * RAD); // tan(垂直半 FOV)
const CAM = {dist: 3.2, shoulder: 0.55, lift: 0.18};
const EYE = 1.62;
const PX = 1 / 16;
const SCALES = [0.9, 0.9375, 1.0];

const rotX = (a, v) => {
  const c = Math.cos(a); const s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
};
const rotY = (a, v) => {
  const c = Math.cos(a); const s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};
/* three.js Euler 'YXZ'：world = Ry(yaw)·Rx(pitch)·local；逆变换反号反序 */
const toWorld = (pitch, yaw, v) => rotY(yaw, rotX(pitch, v));
const toCam = (pitch, yaw, v) => rotX(-pitch, rotY(-yaw, v));

/* 人形基座盒（格；脚底原点；朝 -Z；乘缩放 s）—— mob-look-kit.js:128-133 */
function modelBoxes(s) {
  const b = (x0, x1, y0, y1, z0, z1) => [x0 * PX * s, x1 * PX * s, y0 * PX * s, y1 * PX * s, z0 * PX * s, z1 * PX * s];
  return [
    b(-4, 4, 24, 32, -4, 4), // 头
    b(-4, 4, 12, 24, -2, 2), // 身
    b(-8, -4, 12, 24, -2, 2), // 臂（−X 侧）
    b(4, 8, 12, 24, -2, 2), // 臂（+X 侧）
    b(-4, 0, 0, 12, -2, 2), // 腿
    b(0, 4, 0, 12, -2, 2), // 腿
  ];
}
/* 射线-盒（slab）；返回最近 t 或 null。o 起点、d 方向（未归一，t 与 d 同尺度） */
function rayBox(o, d, bx) {
  let t0 = -Infinity; let t1 = Infinity;
  const lo = [bx[0], bx[2], bx[4]]; const hi = [bx[1], bx[3], bx[5]];
  for (let i = 0; i < 3; i++) {
    const oi = i === 0 ? o[0] : (i === 1 ? o[1] : o[2]);
    const di = i === 0 ? d[0] : (i === 1 ? d[1] : d[2]);
    if (Math.abs(di) < 1e-12) {
      if (oi < lo[i] || oi > hi[i]) return null;
      continue;
    }
    let a = (lo[i] - oi) / di; let b = (hi[i] - oi) / di;
    if (a > b) { const q = a; a = b; b = q; }
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  return t0 > 1e-9 ? t0 : null;
}
function nearestHit(cam, d, boxes) {
  let tHit = null;
  for (const bx of boxes) {
    const t = rayBox(cam.pos, d, bx);
    if (t !== null && (tHit === null || t < tHit)) tHit = t;
  }
  return tHit;
}
/* 相机摆位：mode 1 背后越肩 / mode 2 正面（转 180°、无越肩无抬升）—— camera-rig.js:60-64 */
function mkCam(mode, pitch, yaw, dist) {
  const pc = mode === 1 ? pitch : -pitch;
  const yc = mode === 1 ? yaw : yaw + Math.PI;
  const off = mode === 1 ? [CAM.shoulder, CAM.lift, dist] : [0, 0, dist];
  const w = toWorld(pc, yc, off);
  return {pc, yc, pos: [w[0], EYE + w[1], w[2]]};
}
const rayOf = (cam, nx, ny, aspect) => toWorld(cam.pc, cam.yc, [nx * TAN * aspect, ny * TAN, -1]);

/* 门洞隧道（人物朝 -Z 站在原点；门在 z=DOOR_ZO 的墙上、厚 1）：x∈[-hw,hw] · y∈[0,depth] · z∈[DOOR_ZO−0.5, DOOR_ZO+0.5]
   DOOR_ZO=0 即人物站在门格正中；DOOR_ZO=k 即人物站在门外 k 格处朝门看（进门前的视角） */
let DOOR_ZO = 0;
function doorPass(cam, d, hw, depth) {
  const nearZ = cam.pos[2] < DOOR_ZO ? DOOR_ZO - 0.5 : DOOR_ZO + 0.5;
  const farZ = 2 * DOOR_ZO - nearZ;
  if (Math.abs(d[2]) < 1e-12) return null;
  const tA = (nearZ - cam.pos[2]) / d[2];
  const tB = (farZ - cam.pos[2]) / d[2];
  if (!(tA > 0 && tB > tA)) return null;
  const inside = (t) => {
    const x = cam.pos[0] + d[0] * t; const y = cam.pos[1] + d[1] * t;
    return Math.abs(x) <= hw && y >= 0 && y <= depth;
  };
  return inside(tA) && inside(tB) ? {tA, tB} : null;
}

/* 采样：剪影掩码 + 门洞窗统计 */
function sample(cam, aspect, W, H, s, door) {
  const boxes = modelBoxes(s);
  const mask = new Uint8Array(W * H);
  const doorMask = new Uint8Array(W * H);
  let area = 0; let doorN = 0; let doorBlocked = 0;
  let minU = W; let maxU = -1; let minV = H; let maxV = -1;
  let doorMinU = W; let doorMaxU = -1; let doorMinV = H; let doorMaxV = -1;
  for (let j = 0; j < H; j++) {
    const ny = 1 - (2 * (j + 0.5) / H); // +1 上
    for (let i = 0; i < W; i++) {
      const nx = (2 * (i + 0.5) / W) - 1; // -1 左
      const d = rayOf(cam, nx, ny, aspect);
      const tHit = nearestHit(cam, d, boxes);
      if (tHit !== null) {
        mask[j * W + i] = 1; area++;
        if (i < minU) minU = i;
        if (i > maxU) maxU = i;
        if (j < minV) minV = j;
        if (j > maxV) maxV = j;
      }
      if (door) {
        const p = doorPass(cam, d, door.hw, door.depth);
        if (p) {
          doorN++;
          doorMask[j * W + i] = 1;
          if (i < doorMinU) doorMinU = i;
          if (i > doorMaxU) doorMaxU = i;
          if (j < doorMinV) doorMinV = j;
          if (j > doorMaxV) doorMaxV = j;
          if (tHit !== null && tHit < p.tB) doorBlocked++;
        }
      }
    }
  }
  return {mask, doorMask, area, doorN, doorBlocked, minU, maxU, minV, maxV, doorMinU, doorMaxU, doorMinV, doorMaxV};
}

const pct = (a, b) => (100 * a / b).toFixed(1);
const f = (x, n) => (n === undefined ? x.toFixed(1) : x.toFixed(n));

const ASPECTS = [
  {name: 'iPad 五代 4:3（1536×1152 设备像素 @dpr1.5；1024×768 CSS）', a: 4 / 3, W: 512, H: 384, pxW: 1536, pxH: 1152, cssH: 768},
  {name: '桌面 16:9（1920×1080）', a: 16 / 9, W: 512, H: 288, pxW: 1920, pxH: 1080, cssH: 1080},
];

console.log('=== A. 越肩相机（第三人称·背后，满距 3.2）：人物静止站立的画面占比 ===');
for (const A of ASPECTS) {
  console.log(`-- ${A.name}`);
  console.log('s       pitch  剪影占屏%  包围盒占屏%  盒左%  盒右%  盒顶%  盒底%  盒高%屏  身高px  身高CSSpx  准心被挡  准心↔人物右缘间距px');
  for (const s of SCALES) {
    for (const p of [-20, -10, 0, 10, 20]) {
      const cam = mkCam(1, p * RAD, 0, CAM.dist);
      const r = sample(cam, A.a, A.W, A.H, s, null);
      const ci = Math.floor(A.W / 2); const cj = Math.floor(A.H / 2);
      const hitCenter = r.mask[cj * A.W + ci] === 1;
      /* 准心所在列向左数到人物剪影最近列的间距（人物在画面左侧） */
      let gap = null;
      for (let i = ci; i >= 0; i--) {
        let col = false;
        for (let j = 0; j < A.H; j++) if (r.mask[j * A.W + i] === 1) { col = true; break; }
        if (col) { gap = (ci - i) * A.pxW / A.W; break; }
      }
      const bw = (r.maxU - r.minU + 1) / A.W; const bh = (r.maxV - r.minV + 1) / A.H;
      console.log([String(s).padEnd(7), String(p).padStart(5), pct(r.area, A.W * A.H).padStart(10),
        pct(bw * bh * A.W * A.H, A.W * A.H).padStart(12),
        f(100 * r.minU / A.W).padStart(6), f(100 * (r.maxU + 1) / A.W).padStart(6),
        f(100 * r.minV / A.H).padStart(6), f(100 * (r.maxV + 1) / A.H).padStart(6),
        pct(bh * A.H, A.H).padStart(7), f(bh * A.pxH, 0).padStart(7), f(bh * A.cssH, 0).padStart(9),
        (hitCenter ? '是' : '否').padStart(8), (gap === null ? '—' : f(gap, 0)).padStart(20)].join('  '));
    }
  }
}

console.log('\n=== B. 相机距离敏感度（背后越肩，pitch 0，s=0.9375；背后有墙时收拢） ===');
for (const A of ASPECTS) {
  console.log(`-- ${A.name}`);
  for (const d of [3.2, 3.0, 2.8, 2.4, 2.0, 1.6, 1.2, 1.0]) {
    const cam = mkCam(1, 0, 0, d);
    const r = sample(cam, A.a, A.W, A.H, 0.9375, null);
    const bh = (r.maxV - r.minV + 1) / A.H;
    console.log(`dist ${f(d)}  剪影占屏 ${pct(r.area, A.W * A.H)}%  盒高 ${pct(bh * A.H, A.H)}%屏高（${f(bh * A.pxH, 0)}px）  盒左 ${f(100 * r.minU / A.W)}%  盒右 ${f(100 * (r.maxU + 1) / A.W)}%`);
  }
}

console.log('\n=== C. 站在门洞正中（背后越肩，满距 3.2）：门洞窗与人物遮挡 ===');
for (const A of ASPECTS) {
  console.log(`-- ${A.name}`);
  for (const hw of [0.5, 1.0]) {
    console.log(`门洞宽 ${2 * hw} 格 × 高 2 格`);
    console.log('s       pitch  门洞窗占屏%  人物占门洞窗%  透过门洞可见%屏  窗左%  窗右%  窗顶%  窗底%  准心穿过门洞  准心被人物挡');
    for (const s of SCALES) {
      for (const p of [0, -10]) {
        const cam = mkCam(1, p * RAD, 0, CAM.dist);
        const r = sample(cam, A.a, A.W, A.H, s, {hw, depth: 2});
        const d0 = rayOf(cam, 0, 0, A.a);
        const pass = doorPass(cam, d0, hw, 2);
        const tHit0 = nearestHit(cam, d0, modelBoxes(s));
        const crossThrough = !!pass && !(tHit0 !== null && tHit0 < pass.tB);
        console.log([String(s).padEnd(7), String(p).padStart(5), pct(r.doorN, A.W * A.H).padStart(12),
          pct(r.doorBlocked, r.doorN).padStart(14), pct(r.doorN - r.doorBlocked, A.W * A.H).padStart(15),
          f(100 * r.doorMinU / A.W).padStart(6), f(100 * (r.doorMaxU + 1) / A.W).padStart(6),
          f(100 * r.doorMinV / A.H).padStart(6), f(100 * (r.doorMaxV + 1) / A.H).padStart(6),
          (crossThrough ? '是' : '否').padStart(12), '否'].join('  '));
      }
    }
  }
}

console.log('\n=== C2. 进门前 / 出门后（背后越肩，满距 3.2，pitch 0；1 格宽 × 2 高门洞） ===');
console.log('d = 人物与门洞的距离(格)：正数 = 人物在门外 d 格处朝门看；门洞窗内人物占比 = 剪影与窗重叠的采样格 / 窗。');
for (const A of ASPECTS) {
  console.log(`-- ${A.name}`);
  console.log('s        门外距离d  门洞窗占屏%  人物占门洞窗%  透过门洞可见%屏  准心穿过门洞');
  for (const dz0 of [-1, -2, -3, 1, 2]) { /* 负 = 人物在门外朝门看(进门前 d 格)；正 = 人物已过门 d 格、相机仍在门另一侧看人物背影 */
    DOOR_ZO = dz0;
    for (const s of SCALES) {
      const cam = mkCam(1, 0, 0, CAM.dist);
      const r = sample(cam, A.a, A.W, A.H, s, {hw: 0.5, depth: 2});
      const d0 = rayOf(cam, 0, 0, A.a);
      const pass = doorPass(cam, d0, 0.5, 2);
      const tHit0 = nearestHit(cam, d0, modelBoxes(s));
      /* 人物在门洞窗内 = 人物身上任一点透过窗可见（按剪影∩窗的采样格计） */
      let inWin = 0;
      for (let j = 0; j < A.H; j++) for (let i = 0; i < A.W; i++) {
        if (r.doorMask[j * A.W + i] && r.mask[j * A.W + i]) inWin++;
      }
      const crossThrough = !!pass && !(tHit0 !== null && tHit0 < pass.tB);
      console.log([String(s).padEnd(8), String(-dz0).padStart(8), pct(r.doorN, A.W * A.H).padStart(12),
        (r.doorN ? pct(inWin, r.doorN) : '—').padStart(14), pct(r.doorN - r.doorBlocked, A.W * A.H).padStart(15),
        (crossThrough ? '是' : '否').padStart(12)].join('  '));
    }
  }
}
DOOR_ZO = 0;

console.log('\n=== D. 正面视角（第三人称·正面，满距 3.2，pitch 0）：人物站在门洞正中 ===');
for (const A of ASPECTS) {
  console.log(`-- ${A.name}`);
  for (const hw of [0.5, 1.0]) {
    console.log(`门洞宽 ${2 * hw} 格 × 高 2 格`);
    console.log('s        门洞窗占屏%  人物占门洞窗%  门洞窗宽px  门洞窗高px');
    for (const s of SCALES) {
      const cam = mkCam(2, 0, 0, CAM.dist);
      const r = sample(cam, A.a, A.W, A.H, s, {hw, depth: 2});
      const winW = (r.doorMaxU - r.doorMinU + 1) / A.W * A.pxW; const winH = (r.doorMaxV - r.doorMinV + 1) / A.H * A.pxH;
      console.log([String(s).padEnd(8), pct(r.doorN, A.W * A.H).padStart(12), pct(r.doorBlocked, r.doorN).padStart(14),
        f(winW, 0).padStart(10), f(winH, 0).padStart(10)].join('  '));
    }
  }
}

console.log('\n=== E. 门另一侧地面可见图（背后越肩，人物站门洞正中；1 格宽门洞） ===');
console.log('每行 = 门另一侧第 1..5 格；7 列 = 横向 x −3..+3（i=0 即门洞正前方那一格），自左至右 = 画面左→右。');
console.log('图例：# 该格 9 个采样点全可见（透过门洞且不被人物挡）  + 部分可见  . 不可见');
for (const A of ASPECTS) {
  for (const p of [0, -10]) {
    for (const s of SCALES) {
      const cam = mkCam(1, p * RAD, 0, CAM.dist);
      const boxes = modelBoxes(s);
      let out = '';
      for (let k = 1; k <= 5; k++) {
        const z = -k; /* 门另一侧第 k 格中心 */
        let line = '';
        for (let i = -3; i <= 3; i++) {
          let vis = 0; let tot = 0;
          for (const dx of [-0.3, 0, 0.3]) {
            for (const dz of [-0.3, 0, 0.3]) {
              tot++;
              const target = [i + dx, 0.02, z + dz];
              const d = [target[0] - cam.pos[0], target[1] - cam.pos[1], target[2] - cam.pos[2]];
              const pass = doorPass(cam, d, 0.5, 2);
              if (!pass) continue;
              const tHit = nearestHit(cam, d, boxes);
              if (tHit === null || tHit > 1) vis++;
            }
          }
          line += (vis === tot) ? '#' : (vis > 0 ? '+' : '.');
        }
        out += `  第${k}格  ${line}\n`;
      }
      console.log(`-- ${A.name.split('（')[0]}  pitch ${p}  s=${s}\n${out}`);
    }
  }
}

console.log('=== F. 解析折算（静止站立；背后视角按人物所在深度 3.2 格计） ===');
for (const A of ASPECTS) {
  const pxPerCell = A.pxH / (2 * CAM.dist * TAN);
  console.log(`-- ${A.name}：3.2 格深处每格 ≈ ${f(pxPerCell, 1)} 设备像素（${f(pxPerCell * A.cssH / A.pxH, 1)} CSS px）`);
  console.log('s        顶高(格)  头顶↔门楣缝 格/px    腿旁·头旁缝 格/px    臂旁缝 格/px    肩宽/1格门洞  肩宽/2格门洞  剪影/1格门洞面积(正对)');
  for (const s of SCALES) {
    const top = 2 - 2 * s; const side = 0.5 - 4 * PX * s; const arm = 0.5 - 8 * PX * s;
    console.log([String(s).padEnd(8), f(2 * s, 4).padStart(8),
      `${f(top, 4)} / ${f(top * pxPerCell, 0)}`.padStart(16), `${f(side, 4)} / ${f(side * pxPerCell, 0)}`.padStart(18),
      `${f(arm, 4)} / ${f(arm * pxPerCell, 0)}`.padStart(14), pct(s, 1).padStart(12), pct(s, 2).padStart(12),
      pct(352 * s * s, 512).padStart(18)].join('  '));
  }
}

console.log('\n=== G. 斜进触框几何（1 格宽门洞；瞄准门心的直线路径；对齐 hx=0.3 / 现仓 hx=0.2） ===');
console.log('θ(°)   触框时中心偏出门心 格(对齐/现仓)   直进带半宽(对齐0.2/现仓0.3)   对齐需滑入 格   滑入用时 s(步行4.317/疾跑5.612)');
for (const th of [0, 15, 30, 45, 60]) {
  const t = Math.tan(th * RAD);
  const ca = 0.3 * t; const cc = 0.2 * t;
  const slide = Math.max(0, ca - 0.2);
  const latW = 4.317 * Math.sin(th * RAD); const latS = 5.612 * Math.sin(th * RAD);
  console.log([String(th).padEnd(6), `${f(ca, 3)} / ${f(cc, 3)}`.padStart(24), '', String(slide === 0 ? '直进' : f(slide, 3)).padStart(12),
    slide === 0 ? '—' : `${f(slide / latW, 3)} / ${f(slide / latS, 3)}`].join('   '));
}

console.log('\n=== H. 速度体感折算（对齐 / 现仓） ===');
console.log(`走 10 格：步行 ${f(10 / 4.317, 2)} s / ${f(10 / 5.0, 2)} s；疾跑 ${f(10 / 5.612, 2)} s / ${f(10 / 8.5, 2)} s`);
console.log(`出生点→小屋门洞 2 格（home 图 ADV_SPAWN z=76.5 → 门中心 z=78.5）：步行 ${f(2 / 4.317, 2)} s / ${f(2 / 5.0, 2)} s`);
console.log(`每帧位移@30fps：步行 ${f(4.317 / 30, 3)} 格；疾跑 ${f(5.612 / 30, 3)} 格；坠落限速 ${f(30 / 30, 3)} 格；子步上限 0.25 格`);
console.log(`步频 walkT 速率：步行 ${f(2 + 4.317 * 1.6, 1)} / ${f(2 + 5.0 * 1.6, 1)} rad/s；疾跑 ${f(2 + 5.612 * 1.6, 1)} / ${f(2 + 8.5 * 1.6, 1)} rad/s`);
console.log(`飞行水平速度：${f(5.612, 3)} / ${f(8.5, 3)} 格/秒（= PLAYER.sprint，voxel.js:295）`);
