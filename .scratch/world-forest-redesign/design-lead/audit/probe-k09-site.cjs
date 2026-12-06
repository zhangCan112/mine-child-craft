'use strict';
/* D3 K-09 迁位候选 约束冲突矩阵探针(临时, 不入库; 只读源码 + vm 建场, 零落盘改动)。
   阶段 A': 扫 d∈(40,100] 全部格, 全部硬约束逐条评(不早退)→失败位掩码; 扇区(8 向)/环内外/叙事走廊分类;
            输出: 每约束否决数 · 每扇区带内数/全过数/前三绑死约束 · 单约束放宽收益 · 全过候选榜。
   J7 代理: 基础场 + 新院区(r16 ∪ 南门)去树近似, 三机位 = 出生首帧(FOV ±52°) / 屋顶四向(360°) / 北径 20_north_r1_fp(FOV)。
   阶段 B: 显式候选建场复核(同 v2 探针)。
   用法: node probe-k09-matrix.cjs <worktree 根> ["ax,az;ax,az;..."] */
const fs = require('node:fs');
const path = require('node:path');
const ROOT = process.argv[2];
const {mkSizedWorld} = require(path.join(ROOT, 'test/helpers/sized-world.js'));
const t15 = require(path.join(ROOT, 'test/helpers/t15-spec-tables.js'));
const t13 = require(path.join(ROOT, 'test/helpers/t13-spec-tables.js'));
const t14 = require(path.join(ROOT, 'test/helpers/t14-spec-tables.js'));
const O = {x: 160, z: 160};
const G = 24;
const hyp = Math.hypot;

function coreSource(patch) {
  let s = fs.readFileSync(path.join(ROOT, 'js/adventure-core.js'), 'utf8');
  for (const [a, b] of patch) {
    if (s.indexOf(a) < 0) throw new Error('patch 锚未命中: ' + a.slice(0, 60));
    s = s.split(a).join(b);
  }
  return s;
}
function k09RowPatch(cx, cz, az, bz) {
  return [
    ["cx: 101, cz: 12, r: 16, scope: 'tree', layer: 'newland',", "cx: " + cx + ", cz: " + cz + ", r: 16, scope: 'tree', layer: 'newland',"],
    ["cx: 101, cz: 12, r: 8, scope: 'tuft',", "cx: " + cx + ", cz: " + cz + ", r: 8, scope: 'tuft',"],
    ["ax: 101, az: 13, bx: 101, bz: 31, halfW: 6,", "ax: " + cx + ", az: " + az + ", bx: " + cx + ", bz: " + bz + ", halfW: 6,"],
  ];
}
const baseW = mkSizedWorld({size: 480, sources: {'js/adventure-core.js': coreSource(k09RowPatch(-999, -999, -998, -980))}});
baseW.build('home');
const W = baseW.W; const D = baseW.D;
const gi = (x, z) => z * W + x;
const C = baseW.run('JSON.parse(JSON.stringify(ADV_HUT_C))');
const GROVES = baseW.run('JSON.parse(JSON.stringify(ADV_GROVES.map((g) => ({id: g.id, x: g.cx + ADV_O.x, z: g.cz + ADV_O.z, r: g.r}))))');
const LAND = baseW.run('JSON.parse(JSON.stringify(ADV_FLATS.filter((f) => f.only480 && f.base !== undefined).map((f) => ({x: f.cx, z: f.cz, r: f.r}))))');
const STRUCT = baseW.run('JSON.parse(JSON.stringify(ADV_FLATS.filter((f) => !f.only480).map((f) => ({x: f.cx, z: f.cz, r: f.r}))))');
const SPOTS = baseW.run('JSON.parse(JSON.stringify(advTreeSpots().map((s) => [s.x, s.z])))');
const PINE = baseW.run('JSON.parse(JSON.stringify(ADV_PINE))');
const YARDS = baseW.run('JSON.parse(JSON.stringify(ADV_FOREST_KEEPOUT.filter((k) => k.shape === "disc" && k.scope === "tree").map((k) => ({id: k.id, x: k.cx + ADV_O.x, z: k.cz + ADV_O.z, r: k.r}))))');
const THIN = new Set(baseW.run('[B_GRASS_TUFT, B_FLOWER_Y, B_FLOWER_W, B_TORCH, B_FENCE_PLANKS, B_CAMPFIRE_OUT, 50, 59, 60].filter((v) => typeof v === "number")'));
const CAVE = baseW.run('JSON.parse(JSON.stringify(ADV_CAVE))');
const SPAWN = baseW.run('JSON.parse(JSON.stringify(ADV_SPAWN))');
const CORE = baseW.run('JSON.parse(JSON.stringify({x1: 32 + ADV_O.x, x2: 128 + ADV_O.x, z1: 24 + ADV_O.z, z2: 128 + ADV_O.z}))');
const SELF = STRUCT.find((s) => s.x === 204 && s.z === 220) || null;
console.log('# geometry', JSON.stringify({C, SPAWN, groves: GROVES.length, landforms: LAND.length, struct: STRUCT.length, spots: SPOTS.length, pine: PINE, selfCircle: SELF, core: CORE}));
if (process.argv.includes('geom')) {
  console.log('LAND(only480):', LAND.map((l, i) => 'L' + (i + 1) + '(' + l.x + ',' + l.z + ')r' + l.r).join(' '));
  console.log('STRUCT:', STRUCT.map((l, i) => '#' + (i + 1) + '(' + l.x + ',' + l.z + ')r' + l.r).join(' '));
  console.log('YARDS:', YARDS.map((y) => y.id + '(' + y.x + ',' + y.z + ')r' + y.r).join(' '));
  process.exit(0);
}

const GRID = baseW.run(`(() => {
  const n = WORLD_W * WORLD_D; const tb = new Uint8Array(n); const lz = new Uint8Array(n); const b0 = new Uint8Array(n);
  const hgt = new Int8Array(n);
  for (let z = 0; z < WORLD_D; z++) for (let x = 0; x < WORLD_W; x++) {
    const i = z * WORLD_W + x;
    tb[i] = advTreeBlocked(x, z) ? 1 : 0;
    lz[i] = (typeof advLandingZoneAt === 'function' && advLandingZoneAt(x, z)) ? 1 : 0;
    const c = (typeof advPathCorridorAt === 'function') ? advPathCorridorAt(x, z) : null;
    b0[i] = (c && c.band === 0) ? 1 : 0;
    hgt[i] = advHeightAt(x, z);
  }
  return {tb, lz, b0, hgt};
})()`);
const baseCells = baseW.cells();
const baseHgt = GRID.hgt;

/* ---------- T15 路网床格 + 节点件 ---------- */
const road = new Map();
const key = (x, z) => x + ',' + z;
function addRoad(x, z, name, ring) {
  const k = key(x, z); if (!road.has(k)) road.set(k, {names: new Set(), ring: false});
  const r = road.get(k); r.names.add(name); if (ring) r.ring = true;
}
for (const r of t15.ROADS) {
  const ring = r.name.indexOf('内环') === 0;
  for (const [x1, x2, z1, z2] of r.runs) {
    for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) {
      if (r.gaps.some(([g1, g2, g3, g4]) => x >= g1 && x <= g2 && z >= g3 && z <= g4)) continue;
      addRoad(x + O.x, z + O.z, r.name, ring);
    }
  }
  for (const [dx1, dz1, dx2, dz2] of (r.diags || [])) {
    const ax = dx1 + O.x; const az = dz1 + O.z; const bx = dx2 + O.x; const bz = dz2 + O.z;
    const steps = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const x = Math.round(ax + (bx - ax) * t); const z = Math.round(az + (bz - az) * t);
      for (let ex = -1; ex <= 1; ex++) for (let ez = -1; ez <= 1; ez++) addRoad(x + ex, z + ez, r.name, ring);
    }
  }
}
const nodes = new Set();
const nodePts = [];
for (const arr of [t15.FIRES, t15.LAMPS, t15.SIGNS, t15.LAND_STONES]) for (const p of arr) { nodePts.push([p[0] + O.x, p[1] + O.z]); for (let ex = -1; ex <= 1; ex++) for (let ez = -1; ez <= 1; ez++) nodes.add(key(p[0] + O.x + ex, p[1] + O.z + ez)); }
for (const p of t15.WAYS) { nodePts.push([p[0] + O.x, p[1] + O.z]); for (let ex = -2; ex <= 2; ex++) for (let ez = -2; ez <= 2; ez++) nodes.add(key(p[0] + O.x + ex, p[1] + O.z + ez)); }
const roadDil2 = new Set();
for (const k of road.keys()) { const [x, z] = k.split(',').map(Number); for (let ex = -2; ex <= 2; ex++) for (let ez = -2; ez <= 2; ez++) roadDil2.add(key(x + ex, z + ez)); }
/* 路床距精确网格(扫描窗 C±110) */
const WIN = 110; const bedG = new Float32Array((2 * WIN + 1) * (2 * WIN + 1));
const ringKeys = []; const roadKeys = [];
for (const [k, r] of road) { const [x, z] = k.split(',').map(Number); roadKeys.push([x, z]); if (r.ring) ringKeys.push([x, z]); }
for (let dz = -WIN; dz <= WIN; dz++) for (let dx = -WIN; dx <= WIN; dx++) {
  const x = C.x + dx; const z = C.z + dz; let m = Infinity;
  for (let i = 0; i < roadKeys.length; i++) { const dd = hyp(roadKeys[i][0] - x, roadKeys[i][1] - z); if (dd < m) m = dd; }
  bedG[(dz + WIN) * (2 * WIN + 1) + (dx + WIN)] = m;
}
const bedDist = (x, z) => bedG[(z - C.z + WIN) * (2 * WIN + 1) + (x - C.x + WIN)];
console.log('# road keys', roadKeys.length, 'ring keys', ringKeys.length, 'node pts', nodePts.length);

/* ---------- K-09 足印 ---------- */
const FP = [];
for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (hyp(dx, dz) <= 2) FP.push([dx, dz, '丘']);
for (let dx = 0; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) FP.push([dx, dz, '地窖口']);
for (let dx = 0; dx <= 1; dx++) for (let dz = -13; dz <= -11; dz++) FP.push([dx, dz, '后坡露天段']);
FP.push([-1, -14, '后坡口路标石'], [-3, 5, '翻倒栅栏'], [-2, 6, '翻倒栅栏'], [3, 2, '翻倒栅栏'],
  [6, 1, '耕地'], [7, 1, '耕地'], [6, 2, '耕地'], [7, 2, '耕地'], [3, 0, '冷篝火'],
  [-6, -4, '★翻倒灯柱'], [-5, -4, '★翻倒灯柱横躺'], [-18, 6, '★路边路标石']);
const fpSet = new Set(FP.map(([x, z]) => x + ',' + z));
const inYard = (dx, dz) => hyp(dx, dz) <= 16;
function inSDoor(dx, dz) {
  const t = Math.max(0, Math.min(1, ((dz - 1) * 18) / (18 * 18)));
  return hyp(dx, dz - (1 + 18 * t)) <= 6;
}
const otherYards = YARDS.filter((y) => y.id.indexOf('K09') !== 0);
const rects13 = t13.footprintRects(O); const rects14 = t14.footprintRects(O);
const inRects = (rects, x, z) => rects.some(([x1, x2, z1, z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2);

/* ---------- J7 代理 LOS ---------- */
const sTop = G + baseHgt[gi(Math.floor(SPAWN.x), Math.floor(SPAWN.z))];
let roofY = 0; for (let y = 40; y > 20; y--) if (baseCells[(y * D + 241) * W + 221]) { roofY = y; break; }
const nTop = G + baseHgt[gi(221, 200)];
function losProxy(ex, ey, ez, tx, ty, tz, ax, az) {
  const dist = hyp(tx - ex, ty - ey, tz - ez);
  const n = Math.max(1, Math.ceil(dist / 0.25));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const px = ex + (tx - ex) * t; const py = ey + (ty - ey) * t; const pz = ez + (tz - ez) * t;
    if (dist * (1 - t) < 0.75) break;
    if (hyp(px - ax - 0.5, pz - az - 0.5) <= 2.4) break;
    const cx = Math.floor(px); const cy = Math.floor(py); const cz = Math.floor(pz);
    const v = baseCells[(cy * D + cz) * W + cx];
    if (v === 0 || THIN.has(v)) continue;
    if ((inYard(cx - ax, cz - az) || inSDoor(cx - ax, cz - az)) && cy >= G + baseHgt[gi(cx, cz)]) continue;
    return {ok: false, at: [cx, cy, cz, v]};
  }
  return {ok: true, at: null};
}
const HFOV = 52 * Math.PI / 180; /* 16:9 水平半视场(主相机 fov 72 垂直) */
const bearing = (ex, ez, tx, tz) => Math.atan2(tx - ex, -(tz - ez)); /* yaw0=北(−z) 为 0, 顺时针为正 */

/* ---------- 分类 ---------- */
const SEC = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const sectorOf = (x, z) => { let a = Math.atan2(z - C.z, x - C.x) * 180 / Math.PI; a = (a + 450) % 360; return SEC[Math.round(a / 45) % 8]; };
const insideRing = (x, z) => x >= 196 && x <= 276 && z >= 172 && z <= 286 && !(x < 218 && z < 195);
/* 叙事走廊: 洞口 I-3 (222,174) → K-10 (288,158) 线段 */
const SEG = [[222, 174], [288, 158]];
function segDist(px, pz, [ax, az], [bx, bz]) {
  const vx = bx - ax; const vz = bz - az; const L2 = vx * vx + vz * vz;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  return hyp(px - (ax + vx * t), pz - (az + vz * t));
}

/* ---------- 阶段 A': 全约束逐评 ---------- */
const CN = ['road±2', 'node件', '锚格blk', '落点走廊', 'band0', 'T13/14', '簇<12', '院∩簇', '地形件', '结构圆', '清单橡', '他巢院', '旧址<24', '路进环', 'J7', 'J1 d≥75', 'J3 sp≥75'];
const NB = CN.length;
const rows = [];
const CAVE_X = CAVE.x2; const CAVE_Z = CAVE.zStart - 1;
for (let ax = C.x - 100; ax <= C.x + 100; ax++) {
  for (let az = C.z - 100; az <= C.z + 100; az++) {
    const d = hyp(ax - C.x, az - C.z);
    if (!(d > 40 && d <= 100)) continue;
    let mask = 0;
    let roadHit = 0; let nodeHit = 0; let land = 0; let band0 = 0; let spotHit = 0; let blockedFP = 0;
    for (const [dx, dz] of FP) {
      const k = key(ax + dx, az + dz);
      if (roadDil2.has(k)) roadHit++;
      if (nodes.has(k)) nodeHit++;
      const i = gi(ax + dx, az + dz);
      if (GRID.lz[i]) land++;
      if (GRID.b0[i]) band0++;
      if (GRID.tb[i]) blockedFP++;
    }
    if (roadHit) mask |= 1 << 0;
    if (nodeHit) mask |= 1 << 1;
    if (GRID.tb[gi(ax, az)] || GRID.lz[gi(ax, az)] || GRID.b0[gi(ax, az)]) mask |= 1 << 2;
    if (land) mask |= 1 << 3;
    if (band0) mask |= 1 << 4;
    if (inRects(rects13, ax, az) || inRects(rects14, ax, az)) mask |= 1 << 5;
    let groveMin = Infinity; let groveBad = '';
    for (const g of GROVES) { const gap = hyp(ax - g.x, az - g.z) - g.r; if (gap < groveMin) groveMin = gap; if (gap < 12) groveBad = g.id; }
    if (groveBad) mask |= 1 << 6;
    let groveYield = 0;
    for (const g of GROVES) {
      if (hyp(ax - g.x, az - g.z) < 16 + g.r) groveYield++;
      const t = Math.max(0, Math.min(1, ((g.z - az - 1) * 18) / (18 * 18)));
      if (hyp(g.x - ax, g.z - (az + 1 + 18 * t)) <= 6 + g.r) groveYield++;
    }
    if (groveYield) mask |= 1 << 7;
    let landGap = Infinity; LAND.forEach((l) => { const gp = hyp(ax - l.x, az - l.z) - l.r - 8; if (gp < landGap) landGap = gp; });
    if (landGap < 0) mask |= 1 << 8;
    let structGap = Infinity; let structBad = '';
    for (const s of STRUCT) { if (SELF && s.x === SELF.x && s.z === SELF.z) continue; const gp = hyp(ax - s.x, az - s.z) - s.r - 8; if (gp < structGap) structGap = gp; if (gp < 0) structBad = s.x + ',' + s.z; }
    if (structBad) mask |= 1 << 9;
    for (const [sx, sz] of SPOTS) if (fpSet.has((sx - ax) + ',' + (sz - az))) spotHit++;
    if (spotHit) mask |= 1 << 10;
    let yardMin = Infinity; let yardId = '';
    for (const y of otherYards) { const gp = hyp(ax - y.x, az - y.z) - y.r - 16; if (gp < yardMin) { yardMin = gp; yardId = y.id; } }
    if (yardMin < 0) mask |= 1 << 11;
    const oldGap = hyp(ax - 204, az - 220) - 24;
    if (oldGap < 0) mask |= 1 << 12;
    const anchorBed = bedDist(ax, az) - 1;
    if (anchorBed < 12) mask |= 1 << 13;
    /* J7 代理: 三机位 */
    const tx = ax + 0.5; const ty = 27.5; const tz = az + 0.5;
    const spB = bearing(SPAWN.x, SPAWN.z, tx, tz);
    const spLos = losProxy(SPAWN.x, sTop + 2.62, SPAWN.z, tx, ty, tz, ax, az);
    const rfLos = losProxy(221.5, roofY + 1.62, 241.5, tx, ty, tz, ax, az);
    const nrB = bearing(221.5, 200, tx, tz);
    const nrLos = losProxy(221.5, nTop + 2.62, 200, tx, ty, tz, ax, az);
    const j7spawn = spLos.ok && Math.abs(spB) <= HFOV; const j7roof = rfLos.ok; const j7north = nrLos.ok && Math.abs(nrB) <= HFOV;
    if (j7spawn || j7roof || j7north) mask |= 1 << 14;
    if (d < 75) mask |= 1 << 15; /* J1: R1 内恰 1 处且 d ≥ 75 */
    if (hyp(ax - SPAWN.x, az - SPAWN.z) < 75) mask |= 1 << 16; /* J3: 第一只日间敌对怪离出生点 ≥ 75 */
    /* 描述量 */
    const pineGap = hyp(ax - PINE.cx, az - PINE.cz) - PINE.r;
    const infl = [];
    for (const g of GROVES) if (hyp(ax - g.x, az - g.z) < g.r + 40) infl.push(g.id);
    LAND.forEach((l, i) => { if (hyp(ax - l.x, az - l.z) < l.r + 40) infl.push('L' + (i + 1)); });
    for (const y of otherYards) if (hyp(ax - y.x, az - y.z) < y.r + 40) infl.push(y.id);
    if (pineGap < 40) infl.push('K12松');
    let coreCells = 0;
    if (ax + 16 >= CORE.x1 && ax - 16 <= CORE.x2 && az + 25 >= CORE.z1 && az - 16 <= CORE.z2) {
      for (let dx = -22; dx <= 22; dx++) for (let dz = -22; dz <= 22; dz++) {
        if (!(inYard(dx, dz) || inSDoor(dx, dz))) continue;
        const x = ax + dx; const z = az + dz;
        if (x >= CORE.x1 && x < CORE.x2 && z >= CORE.z1 && z < CORE.z2) coreCells++;
      }
    }
    let coreSpots = 0;
    for (const [sx, sz] of SPOTS) if (inYard(sx - ax, sz - az) || inSDoor(sx - ax, sz - az)) coreSpots++;
    let ringMin = Infinity; let ring15_30 = 0; let nodeNear = false;
    for (const [x, z] of ringKeys) { const dd = hyp(x - ax, z - az); if (dd < ringMin) ringMin = dd; if (dd >= 15 && dd <= 30) ring15_30++; }
    for (const [x, z] of nodePts) if (hyp(x - ax, z - az) <= 30) nodeNear = true;
    let dMax = 0; let dMin = Infinity;
    for (const [dx, dz] of FP) { const dd = hyp(ax + dx - C.x, az + dz - C.z); dMax = Math.max(dMax, dd); dMin = Math.min(dMin, dd); }
    rows.push({ax, az, d: +d.toFixed(1), band: d <= 85 ? 'R1' : 'R2e', mask, sec: sectorOf(ax, az), inRing: insideRing(ax, az), narr: +segDist(ax, az, SEG[0], SEG[1]).toFixed(1),
      spawnD: +hyp(ax - SPAWN.x, az - SPAWN.z).toFixed(1), spawnBdeg: +(spB * 180 / Math.PI).toFixed(0), spawnVis360: spLos.ok, northVis360: nrLos.ok,
      groveMin: +groveMin.toFixed(1), landGap: +landGap.toFixed(1), structGap: +structGap.toFixed(1), structBad, yardMin: +yardMin.toFixed(1), yardId, oldGap: +oldGap.toFixed(1), pineGap: +pineGap.toFixed(1),
      infl: infl.join('/'), coreCells, coreSpots, blockedFP, ringMin: ringMin === Infinity ? null : +ringMin.toFixed(1), ring15_30, nodeNear, anchorBed: +anchorBed.toFixed(1),
      dMax: +dMax.toFixed(1), dMin: +dMin.toFixed(1)});
  }
}
const R1 = rows.filter((r) => r.band === 'R1');
console.log('# band rows', rows.length, 'R1', R1.length);
const failNames = (m) => CN.filter((_, i) => m & (1 << i));
function matrix(tag, set) {
  console.log('\n=== MATRIX ' + tag + ' (n=' + set.length + ') ===');
  const passAll = set.filter((r) => r.mask === 0);
  console.log('passAll', passAll.length);
  const fc = CN.map(() => 0); const solo = CN.map(() => 0);
  for (const r of set) { failNames(r.mask); for (let i = 0; i < NB; i++) if (r.mask & (1 << i)) fc[i]++; if (r.mask && (r.mask & (r.mask - 1)) === 0) solo[Math.log2(r.mask)]++; }
  console.log('per-constraint fail:', CN.map((n, i) => n + '=' + fc[i] + '(solo ' + solo[i] + ')').join(' · '));
  console.log('sector | band | passAll | top binding (fail count)');
  for (const s of SEC) {
    const ss = set.filter((r) => r.sec === s);
    if (!ss.length) continue;
    const p = ss.filter((r) => r.mask === 0).length;
    const sf = CN.map((_, i) => [CN[i], ss.filter((r) => r.mask & (1 << i)).length]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => n + ' ' + c).join(', ');
    const ir = ss.filter((r) => r.inRing).length;
    console.log(s + ' | n ' + ss.length + ' (inRing ' + ir + ') | passAll ' + p + ' | ' + sf);
  }
  console.log('relax-one yield (pass if constraint c removed), by sector:');
  for (let i = 0; i < NB; i++) {
    const y = SEC.map((s) => { const c = set.filter((r) => r.sec === s && (r.mask & ~(1 << i)) === 0).length; return c ? s + ':' + c : null; }).filter(Boolean);
    if (y.length) console.log('  -' + CN[i] + ' → ' + y.join(' '));
  }
  return passAll;
}
const pick = (list, n) => { const seen = new Set(); const out = []; for (const c of list.slice().sort((a, b) => b.score - a.score)) { const k = Math.floor(c.ax / 16) + ',' + Math.floor(c.az / 16); if (seen.has(k)) continue; seen.add(k); out.push(c); if (out.length >= n) break; } return out; };
const passR1 = matrix('R1 40<d≤85', R1);
const passR2 = matrix('R2 edge 85<d≤100', rows.filter((r) => r.band === 'R2e'));
/* 分档: 派令字面(路床+2/簇≥12/J1/J3/J7) → +基本禁区 → +§5.1 路进环 → +圆不相交(院∩簇/地形件/结构圆/他巢院) = 全 17
   位序: 0 road±2 · 1 node件 · 2 锚格blk · 3 落点 · 4 band0 · 5 T13/14 · 6 簇<12 · 7 院∩簇 · 8 地形件 · 9 结构圆 · 10 清单橡 · 11 他巢院 · 12 旧址<24 · 13 路进环 · 14 J7 · 15 J1 · 16 J3 */
const bit = (...ix) => ix.reduce((m, i) => m | (1 << i), 0);
const LEVELS = [
  ['L0 派令字面: 路床±2·簇≥12·J1·J3·J7', bit(0, 6, 14, 15, 16)],
  ['L1 +基本禁区: 节点件·锚格·落点·band0·T13/14·清单橡·旧址24', bit(0, 1, 2, 3, 4, 5, 6, 10, 12, 14, 15, 16)],
  ['L2 +§5.1 路进环≥12', bit(0, 1, 2, 3, 4, 5, 6, 10, 12, 13, 14, 15, 16)],
  ['L3 +圆不相交: 院∩簇·地形件·结构圆·他巢院 (=全 17)', (1 << NB) - 1],
];
console.log('\n=== 分档通过数 (R1), 每档: 全过总数 [有读窗 ring15_30≥5] · 按扇区 [有读窗] ===');
for (const [name, m] of LEVELS) {
  const p = R1.filter((r) => (r.mask & m) === 0);
  const pw = p.filter((r) => r.ring15_30 >= 5);
  const bySec = SEC.map((s) => s + ':' + p.filter((r) => r.sec === s).length + '[' + pw.filter((r) => r.sec === s).length + ']').join(' ');
  console.log(name + '\n   → ' + p.length + ' [' + pw.length + '] · ' + bySec);
}
/* L2 档(含 §5.1 但不含圆不相交)有读窗的前 12: 看圆不相交杀掉了哪些好位 */
const L2w = R1.filter((r) => (r.mask & LEVELS[2][1]) === 0 && r.ring15_30 >= 5).sort((a, b) => b.ring15_30 - a.ring15_30);
console.log('\n=== L2 档有读窗前 16 (按 ring15_30 降序; 失败位 = 被哪条圆不相交杀) ===');
const seenL2 = new Set();
for (const r of L2w) { const k = Math.floor(r.ax / 10) + ',' + Math.floor(r.az / 10); if (seenL2.has(k)) continue; seenL2.add(k); console.log(JSON.stringify({ax: r.ax, az: r.az, d: r.d, sec: r.sec, ringMin: r.ringMin, ring15_30: r.ring15_30, kills: failNames(r.mask & ~LEVELS[2][1]), structGap: r.structGap, yardMin: r.yardMin, yardId: r.yardId, groveMin: r.groveMin, landGap: r.landGap, narr: r.narr})); if (seenL2.size >= 16) break; }
console.log('\n=== R2e passAll by sector (每扇区前 3, 按 ring15_30 降序) ===');
for (const s of SEC) { const ss = passR2.filter((r) => r.sec === s && r.ring15_30 >= 5).sort((a, b) => b.ring15_30 - a.ring15_30); if (!ss.length) { console.log(s + ': none(withRing)'); continue; } console.log(s + ': withRing ' + ss.length); for (const r of pick(ss, 3)) console.log('  ' + JSON.stringify(r)); }

/* 读序可行扇区: 相机须在丘的西/西北(灯柱 (−6,−4) 比丘近) → 丘应在环路的东/东南侧外侧, 或环内靠东 */
function rankScore(r) {
  let s = 0;
  if (r.ringMin >= 15 && r.ringMin <= 30) s += 30; else if (r.ringMin < 15) s += 10; else s -= Math.min(30, r.ringMin - 30);
  s += Math.max(0, 40 - r.narr) * 0.5; /* 叙事走廊近者加分(非硬) */
  if (r.spawnD >= 48) s += 10;
  s -= r.infl ? r.infl.split('/').length * 3 : 0;
  s -= r.coreCells / 50;
  if (r.sec === 'NE' || r.sec === 'N') s += 8;
  return +s.toFixed(1);
}
for (const r of rows) r.score = rankScore(r);
console.log('\n=== R1 passAll TOP 20 (16 格分区去重) ===');
for (const r of pick(passR1, 20)) console.log(JSON.stringify(r));
console.log('\n=== R1 passAll(含 J1/J3) 全量, 按 ring15_30 降序 (环上读窗 ≥5 格者) ===');
const withRing = passR1.filter((r) => r.ring15_30 >= 5).sort((a, b) => b.ring15_30 - a.ring15_30);
console.log('count', withRing.length, '/', passR1.length);
for (const r of withRing) console.log(JSON.stringify(r));
console.log('\n=== R1 passAll(含 J1/J3) 全量分区 12 格去重 ===');
for (const r of pick(passR1, 60)) console.log(JSON.stringify(r));
console.log('\n=== R1 passAll by sector (每扇区前 3) ===');
for (const s of SEC) { const ss = passR1.filter((r) => r.sec === s); if (!ss.length) { console.log(s + ': none'); continue; } console.log(s + ':'); for (const r of pick(ss, 3)) console.log('  ' + JSON.stringify(r)); }
/* J7 放宽变体: 仅 FOV 三机位(本矩阵即此口径) vs 出生 360° 也禁 */
const strictSpawn = passR1.filter((r) => !r.spawnVis360);
console.log('\n=== 变体: 出生 360° 也禁 → passAll ' + strictSpawn.length + ' / ' + passR1.length + ' ===');
for (const s of SEC) console.log('  ' + s + ': ' + strictSpawn.filter((r) => r.sec === s).length);

/* ---------- 阶段 B(同 v2) ---------- */
const trunkId = (v) => v === 5 || v === 98;
function discTrunks(buf, hgt, g) {
  const m = new Map();
  for (let x = Math.floor(g.x - g.r); x <= Math.ceil(g.x + g.r); x++) for (let z = Math.floor(g.z - g.r); z <= Math.ceil(g.z + g.r); z++) {
    if (hyp(x - g.x, z - g.z) > g.r) continue;
    const t0 = G + hgt[gi(x, z)];
    for (let y = t0; y <= t0 + 2; y++) if (trunkId(buf[(y * D + z) * W + x])) { m.set(x + ',' + z, y); break; }
  }
  return m;
}
const baseGrove = GROVES.map((g) => discTrunks(baseCells, baseHgt, g));
const basePine = discTrunks(baseCells, baseHgt, {x: PINE.cx, z: PINE.cz, r: PINE.r});
console.log('# base trunk counts — groves:', GROVES.map((g, i) => g.id + '=' + baseGrove[i].size).join(' '), '| pine', basePine.size);
function movedTrees(before, after) { let lost = 0; let moved = 0; for (const [k, y] of before) { if (!after.has(k)) lost++; else if (after.get(k) !== y) moved++; } return {before: before.size, after: after.size, lost, moved}; }
function los(buf, ex, ey, ez, tx, ty, tz, opt) {
  const o = opt || {};
  const dist = hyp(tx - ex, ty - ey, tz - ez);
  const stopBefore = o.stopBefore === undefined ? 0.75 : o.stopBefore;
  const n = Math.max(1, Math.ceil(dist / 0.25));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const px = ex + (tx - ex) * t; const py = ey + (ty - ey) * t; const pz = ez + (tz - ez) * t;
    if (dist * (1 - t) < stopBefore) break;
    if (o.stopNear && hyp(px - o.stopNear.x - 0.5, pz - o.stopNear.z - 0.5) <= o.stopNear.r) break;
    const v = buf[(Math.floor(py) * D + Math.floor(pz)) * W + Math.floor(px)];
    if (v !== 0 && !THIN.has(v)) return {ok: false, at: [Math.floor(px), Math.floor(py), Math.floor(pz), v]};
  }
  return {ok: true, at: null};
}
function stageB(c) {
  const ax = c.ax; const az = c.az;
  const dx = ax - 204; const dz = az - 220;
  const cx = 101 + (dx - 57); const cz = 12 + (dz + 48);
  const src = coreSource([
    ['ADV_NEST_RELOC480 = {0: [57, -48],', 'ADV_NEST_RELOC480 = {0: [' + dx + ', ' + dz + '],'],
    ['ADV_NEST_RELOC480_K09_ON = false;', 'ADV_NEST_RELOC480_K09_ON = true;'],
    ...k09RowPatch(cx, cz, cz + 1, cz + 19),
  ]);
  const w = mkSizedWorld({size: 480, sources: {'js/adventure-core.js': src}});
  const t0 = Date.now(); w.build('home'); const ms = Date.now() - t0;
  const buf = w.cells();
  const hgt = w.run(`(() => { const h = new Int8Array(WORLD_W * WORLD_D); for (let z = 0; z < WORLD_D; z++) for (let x = 0; x < WORLD_W; x++) h[z * WORLD_W + x] = advHeightAt(x, z); return h; })()`);
  const out = {ax, az, d: c.d, ms, reloc: [dx, dz], k09rows: [cx, cz, cz + 1, cz + 19]};
  let roadDiff = 0; const roadSamples = [];
  for (const k of road.keys()) {
    const [x, z] = k.split(',').map(Number);
    const a = baseCells[((G + baseHgt[gi(x, z)]) * D + z) * W + x];
    const b = buf[((G + hgt[gi(x, z)]) * D + z) * W + x];
    if (a !== b) { roadDiff++; if (roadSamples.length < 6) roadSamples.push(k + ':' + a + '>' + b); }
  }
  out.roadDiff = roadDiff; out.roadSamples = roadSamples.join(' ');
  const spots = w.run('JSON.parse(JSON.stringify(advTreeSpots().map((s) => [s.x, s.z])))');
  out.spotsEqual = JSON.stringify(spots) === JSON.stringify(SPOTS);
  out.groves = GROVES.map((g, i) => [g.id, movedTrees(baseGrove[i], discTrunks(buf, hgt, g))]).filter((r) => r[1].lost || r[1].moved);
  out.pine = movedTrees(basePine, discTrunks(buf, hgt, {x: PINE.cx, z: PINE.cz, r: PINE.r}));
  let yardTrees = 0; let yardSpots = 0; const yardTreeList = [];
  for (let x = ax - 16; x <= ax + 16; x++) for (let z = az - 16; z <= az + 16; z++) {
    if (hyp(x - ax, z - az) > 16) continue;
    const t0 = G + hgt[gi(x, z)];
    for (let y = t0; y <= t0 + 2; y++) if (trunkId(buf[(y * D + z) * W + x])) {
      if (SPOTS.some(([sx, sz]) => sx === x && sz === z)) yardSpots++; else { yardTrees++; if (yardTreeList.length < 8) yardTreeList.push([x, z, y]); }
      break;
    }
  }
  out.yardTrees = yardTrees; out.yardSpots = yardSpots; out.yardTreeList = yardTreeList;
  /* 新址让树数: 基础场(K-09 在旧址)里落在新院盘 ∪ 南门内的干(含松/桦), 以及其中落松林盘/簇盘的 */
  let cleared = 0; let clearedInPine = 0; let clearedInGrove = 0;
  for (let x = ax - 40; x <= ax + 40; x++) for (let z = az - 40; z <= az + 40; z++) {
    if (!(inYard(x - ax, z - az) || inSDoor(x - ax, z - az))) continue;
    const t0 = G + baseHgt[gi(x, z)];
    for (let y = t0; y <= t0 + 2; y++) if (trunkId(baseCells[(y * D + z) * W + x])) {
      cleared++; if (hyp(x - PINE.cx, z - PINE.cz) <= PINE.r) clearedInPine++;
      for (const g of GROVES) if (hyp(x - g.x, z - g.z) <= g.r) { clearedInGrove++; break; }
      break;
    }
  }
  out.cleared = {trees: cleared, inPine: clearedInPine, inGrove: clearedInGrove};
  /* 地形实差: 高度场 advHeightAt 基础场 vs 候选场, 统计格数/最远半径/触到的具名地物(簇盘/松盘/地形件/结构圆/他巢院/路床±2) */
  let tCells = 0; let tMaxR = 0; const touches = new Set(); const tSamples = [];
  for (let x = ax - 64; x <= ax + 64; x++) for (let z = az - 64; z <= az + 64; z++) {
    const i = gi(x, z); if (baseHgt[i] === hgt[i]) continue;
    tCells++; const rr = hyp(x - ax, z - az); if (rr > tMaxR) tMaxR = rr;
    if (tSamples.length < 6) tSamples.push([x, z, baseHgt[i], hgt[i]]);
    for (const g of GROVES) if (hyp(x - g.x, z - g.z) <= g.r) touches.add(g.id);
    if (hyp(x - PINE.cx, z - PINE.cz) <= PINE.r) touches.add('K12松');
    LAND.forEach((l, k) => { if (hyp(x - l.x, z - l.z) <= l.r + 16) touches.add('L' + (k + 1) + '(' + l.x + ',' + l.z + ')'); });
    for (const y of YARDS) if (y.id.indexOf('K09') !== 0 && hyp(x - y.x, z - y.z) <= y.r) touches.add(y.id);
    if (roadDil2.has(key(x, z))) touches.add('路床±2');
  }
  out.terrainDiff = {cells: tCells, maxR: +tMaxR.toFixed(1), touches: [...touches], samples: tSamples};
  const mTop = buf[(27 * D + az) * W + ax] === 0 ? 26 : 27;
  out.moundTopY = mTop;
  /* 全路床机位(含内环/北径/支径) 15~30 */
  const cams = [];
  const camSeen = new Set();
  for (const [k, r] of road) {
    const [x, z] = k.split(',').map(Number);
    const dd = hyp(x - ax, z - az);
    if (dd < 15 || dd > 30) continue;
    const kk = Math.floor(x / 3) + ',' + Math.floor(z / 3); /* 3 格抽稀 */
    if (camSeen.has(kk)) continue; camSeen.add(kk);
    const top = G + hgt[gi(x, z)];
    const ex = x + 0.5; const ey = top + 2.62; const ez = z + 0.5;
    const mLos = los(buf, ex, ey, ez, ax + 0.5, mTop + 0.5, az + 0.5, {stopNear: {x: ax, z: az, r: 2.4}});
    const lx = ax - 6; const lz = az - 4; const lTop = G + hgt[gi(lx, lz)] + 1;
    const lLos = los(buf, ex, ey, ez, lx + 0.5, lTop + 0.5, lz + 0.5, {stopNear: {x: ax - 5.5, z: az - 4, r: 1.6}});
    let vis = 0; const NS = 16;
    for (let i = 0; i < NS; i++) {
      const a = (i / NS) * Math.PI * 2; const rr = 9 + (i % 2) * 6;
      const sx = Math.round(ax + Math.cos(a) * rr); const sz = Math.round(az + Math.sin(a) * rr);
      const sy = G + hgt[gi(sx, sz)] + 1.2;
      if (los(buf, ex, ey, ez, sx + 0.5, sy, sz + 0.5).ok) vis++;
    }
    let trunks = 0;
    const ux = (ax - x) / dd; const uz = (az - z) / dd;
    for (let s = 9; s < dd; s += 1) for (let o = -Math.ceil(s * 0.47); o <= Math.ceil(s * 0.47); o += 1) {
      const px = Math.round(x + ux * s - uz * o); const pz = Math.round(z + uz * s + ux * o);
      const top2 = G + hgt[gi(px, pz)];
      for (let y = top2 + 1; y <= top2 + 6; y++) if (trunkId(buf[(y * D + pz) * W + px])) { trunks++; break; }
    }
    cams.push({x, z, dd: +dd.toFixed(1), seg: [...r.names].join('+'), ring: !!r.ring, moundLos: mLos.ok, lampLos: lLos.ok, order: lLos.ok && (hyp(lx - x, lz - z) < dd),
      clear: vis + '/' + NS, trunks, yaw: +Math.atan2(-(ax - x), -(az - z)).toFixed(3), pitch: +Math.atan2(mTop + 0.5 - ey, dd).toFixed(3), top});
  }
  const good = cams.filter((k) => k.moundLos && k.lampLos && k.order);
  out.cams = cams.length; out.good = good.length; out.goodRing = good.filter((k) => k.ring).length;
  good.sort((a, b) => (b.ring - a.ring) || (b.clear.localeCompare(a.clear)) || (a.trunks - b.trunks));
  out.best = good.slice(0, 4);
  const sTopB = G + hgt[gi(Math.floor(SPAWN.x), Math.floor(SPAWN.z))];
  let roofYB = 0; for (let y = 40; y > 20; y--) if (buf[(y * D + 241) * W + 221]) { roofYB = y; break; }
  const spawnLos = los(buf, SPAWN.x, sTopB + 2.62, SPAWN.z, ax + 0.5, mTop + 0.5, az + 0.5, {stopNear: {x: ax, z: az, r: 2.4}});
  const roofLos = los(buf, 221.5, roofYB + 1.62, 241.5, ax + 0.5, mTop + 0.5, az + 0.5, {stopNear: {x: ax, z: az, r: 2.4}});
  const nTopB = G + hgt[gi(221, 200)];
  const northLos = los(buf, 221.5, nTopB + 2.62, 200, ax + 0.5, mTop + 0.5, az + 0.5, {stopNear: {x: ax, z: az, r: 2.4}});
  const spB = bearing(SPAWN.x, SPAWN.z, ax + 0.5, az + 0.5); const nrB = bearing(221.5, 200, ax + 0.5, az + 0.5);
  out.j7 = {spawnVis360: spawnLos.ok, spawnBdeg: +(spB * 180 / Math.PI).toFixed(0), spawnFov: spawnLos.ok && Math.abs(spB) <= HFOV, spawnBlocker: spawnLos.at,
    roofVis360: roofLos.ok, roofBlocker: roofLos.at, northVis360: northLos.ok, northBdeg: +(nrB * 180 / Math.PI).toFixed(0), northFov: northLos.ok && Math.abs(nrB) <= HFOV, northBlocker: northLos.at,
    pass: !(spawnLos.ok && Math.abs(spB) <= HFOV) && !roofLos.ok && !(northLos.ok && Math.abs(nrB) <= HFOV)};
  /* K-10 旗标钩子: 后坡口路标石旁多机位(后 1~3 格 × 左右各 1), 任一可见即可见 */
  const flagEyes = [];
  for (const [ex_, ez_] of [[-1, -12], [-1, -11], [-1, -10], [-2, -13], [0, -13], [-1, -13], [-2, -11], [0, -11]]) {
    const bx = ax + ex_; const bz = az + ez_; const bTop = G + hgt[gi(bx, bz)];
    const fl = los(buf, bx + 0.5, bTop + 2.62, bz + 0.5, 284.5, 27.5, 154.5, {stopBefore: 1.2});
    flagEyes.push({eye: [ex_, ez_], ok: fl.ok, at: fl.at});
  }
  out.flag = {dist: +hyp(284 - (ax - 1), 154 - (az - 14)).toFixed(1), anyVisible: flagEyes.some((f) => f.ok), eyes: flagEyes.filter((f) => f.ok).length, firstBlocker: (flagEyes.find((f) => !f.ok) || {}).at};
  const mx = ax - 18; const mz = az + 6; const mTop2 = G + hgt[gi(mx, mz)];
  out.marker = {x: mx, z: mz, ids: [buf[(mTop2 * D + mz) * W + mx], buf[((mTop2 + 1) * D + mz) * W + mx], buf[((mTop2 + 2) * D + mz) * W + mx]], bedD: +(bedDist(mx, mz) - 1).toFixed(1)};
  out.infl = c.infl; out.coreCells = c.coreCells; out.coreSpots = c.coreSpots; out.yardMin = [c.yardMin, c.yardId]; out.structGap = c.structGap; out.sec = c.sec; out.inRing = c.inRing; out.narr = c.narr;
  return out;
}
const EXPLICIT = (process.argv[3] || '').split(';').filter((s) => s).map((s) => s.split(',').map(Number));
const MASKONLY = process.argv[4] === 'masks';
if (EXPLICIT.length && MASKONLY) {
  console.log('\n=== MASKS (失败约束名; 空=全过) ===');
  for (const [ax, az] of EXPLICIT) {
    const r = rows.find((q) => q.ax === ax && q.az === az);
    if (!r) { console.log(ax + ',' + az + ': (not in band)'); continue; }
    console.log(ax + ',' + az + ': d=' + r.d + ' sec=' + r.sec + ' → [' + failNames(r.mask).join(', ') + ']' + (r.mask === 0 ? ' structGap=' + r.structGap + ' yardMin=' + r.yardMin + '/' + r.yardId + ' pineGap=' + r.pineGap + ' ringMin=' + r.ringMin + ' ring15_30=' + r.ring15_30 + ' infl=' + r.infl + ' blockedFP=' + r.blockedFP + ' coreCells=' + r.coreCells : ''));
  }
} else if (EXPLICIT.length) {
  console.log('\n=== STAGE B ===');
  for (const [ax, az] of EXPLICIT) {
    const c = rows.find((r) => r.ax === ax && r.az === az) || {ax, az, d: +hyp(ax - C.x, az - C.z).toFixed(1), infl: '(not in band)', coreCells: null, coreSpots: null, yardMin: [null, ''], structGap: null, sec: sectorOf(ax, az), inRing: insideRing(ax, az), narr: +segDist(ax, az, SEG[0], SEG[1]).toFixed(1), mask: -1};
    try { const o = stageB(c); o.maskNames = c.mask === -1 ? ['(not in band)'] : failNames(c.mask); console.log(JSON.stringify(o)); } catch (e) { console.log(JSON.stringify({ax, az, error: String(e && e.message)})); }
  }
}
