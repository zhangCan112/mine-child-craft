/* D1 施工自检探针(不入库, 规格 D1 §6.1 #8 四项 + 读数):
   node probe-d1.js            → 新世界读数
   node probe-d1.js <baseSha>  → 另建基线世界(git show)做 ① 对账与树数对比 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execSync} = require('node:child_process');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', '..', 'test', 'helpers', 'sized-world.js'));

const ROOT = path.join(__dirname, '..', '..', '..');
const BASE = process.argv[2] || null;

function mkWorld(old) {
  const opts = {size: 480};
  if (old) {
    opts.sources = {};
    for (const f of ['js/adventure-core.js', 'js/scene-kit.js']) {
      opts.sources[f] = execSync('git show ' + BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
    }
  }
  const w = mkSizedWorld(opts);
  /* 树账: SceneKit.tree / pine 调用记账 */
  w.run('(typeof globalThis.__treeLog === "undefined") && (globalThis.__treeLog = []);' +
    ' const rt = SceneKit.tree.bind(SceneKit); const rp = SceneKit.pine.bind(SceneKit);' +
    ' SceneKit.tree = function(x, y, z, salt, org, ids) { globalThis.__treeLog.push([x, z, ids && ids.log === 98 ? "birch" : "oak"]);' +
    ' return rt(x, y, z, salt, org, ids); };' +
    ' SceneKit.pine = function(x, y, z) { globalThis.__treeLog.push([x, z, "pine"]); return rp(x, y, z); };');
  const t0 = Date.now();
  w.build('home');
  w.ms = Date.now() - t0;
  return w;
}

const w = mkWorld(false);
console.log('== 新世界 build ms', w.ms);
const o = w.run('ADV_O');

/* 树账分类 */
const log = JSON.parse(w.run('JSON.stringify(globalThis.__treeLog)'));
const groves = w.run('JSON.parse(JSON.stringify(ADV_GROVES.map((g) => ({id: g.id, part: g.part, cx: g.cx + ADV_O.x, cz: g.cz + ADV_O.z, r: g.r, quota: g.quota}))))');
const inGrove = (x, z) => groves.filter((g) => Math.hypot(x - g.cx, z - g.cz) <= g.r + 2).map((g) => g.id);
const ringOf = (x, z) => w.run('advForestRing(' + x + ',' + z + ').id');
const byRing = {};
const byGrove = {};
let core = 0;
for (const [x, z, sp] of log) {
  const gs = inGrove(x, z);
  if (gs.length) {
    byGrove[gs[0]] = byGrove[gs[0]] || {oak: 0, birch: 0, pine: 0};
    byGrove[gs[0]][sp]++;
    continue;
  }
  if (w.run('advInCore(' + x + ',' + z + ')')) {
    core++;
    continue;
  }
  if (z <= 23 || z >= 448 || x <= 31 || x >= 448) {
    byRing.band = (byRing.band || 0) + 1;
    continue;
  }
  const rid = ringOf(x, z);
  byRing[rid] = byRing[rid] || {oak: 0, birch: 0, pine: 0, belt: 0};
  byRing[rid][sp]++;
  if (w.run('advForestBeltAt(' + x + ',' + z + ')')) byRing[rid].belt++;
}
console.log('== 树账: 核区', core, '簇', JSON.stringify(byGrove));
let tot = 0;
for (const k of Object.keys(byRing)) {
  const v = byRing[k];
  if (typeof v !== 'object') {
    console.log('  ', k, v);
    continue;
  }
  const n = v.oak + v.birch + v.pine;
  tot += n;
  console.log('  ', k, '基质+林带', n, 'oak', v.oak, 'birch', v.birch, 'pine', v.pine, '其中林带内', v.belt);
}
console.log('   基质+林带合计', tot, ' 全部树调用', log.length);
/* R3 方位渐变: 按方位 × 树种 */
const dirMix = {};
for (const [x, z, sp] of log) {
  if (inGrove(x, z).length) continue;
  if (w.run('advInCore(' + x + ',' + z + ')') || z <= 23 || z >= 448 || x <= 31 || x >= 448) continue;
  const rid = ringOf(x, z);
  if (rid !== 'R3a' && rid !== 'R3b') continue;
  const dx = x - 221; const dz = z - 241;
  const dir = Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 'E' : 'W') : (dz < 0 ? 'N' : 'S');
  dirMix[dir] = dirMix[dir] || {oak: 0, birch: 0, pine: 0};
  dirMix[dir][sp]++;
}
for (const d of Object.keys(dirMix)) {
  const v = dirMix[d]; const n = v.oak + v.birch + v.pine;
  console.log('   R3 方位', d, 'n', n, 'oak', (v.oak / n).toFixed(2), 'birch', (v.birch / n).toFixed(2), 'pine', (v.pine / n).toFixed(2));
}

/* 巨树与簇锚数: 盘内干锚 */
const anchorScript = '(function(){ const out = {}; const W = WORLD_W, D = WORLD_D;' +
  ' for (const g of ADV_GROVES) { const gx = g.cx + ADV_O.x, gz = g.cz + ADV_O.z; let n = 0; let giants = 0; let maxY = 0;' +
  '  for (let x = gx - g.r; x <= gx + g.r; x++) for (let z = gz - g.r; z <= gz + g.r; z++) {' +
  '   if (Math.hypot(x - gx, z - gz) > g.r) continue;' +
  '   for (let y = 20; y <= 45; y++) { const b = worldCells[(y * D + z) * W + x]; const bl = worldCells[((y - 1) * D + z) * W + x];' +
  '    if ((b === 5 || b === 98) && bl !== 5 && bl !== 98) { let h = 0; while (worldCells[((y + h) * D + z) * W + x] === b) h++; n++; if (h >= 10) giants++; break; } } }' +
  '  out[g.id] = {anchors: n, giants, ring: advForestRing(gx, gz).id}; } return out; })()';
console.log('== 簇锚', JSON.stringify(w.run(anchorScript)));

/* ② 全图相邻高差(advHeightAt) */
const slope = w.run('(function(){ let bad = 0; const ex = []; for (let z = 0; z < WORLD_D; z++) for (let x = 0; x < WORLD_W; x++) {' +
  ' const h = advHeightAt(x, z);' +
  ' if (x + 1 < WORLD_W) { const d = advHeightAt(x + 1, z) - h; if (d > 1 || d < -1) { bad++; if (ex.length < 6) ex.push([x, z, h, h + d, "x"]); } }' +
  ' if (z + 1 < WORLD_D) { const d = advHeightAt(x, z + 1) - h; if (d > 1 || d < -1) { bad++; if (ex.length < 6) ex.push([x, z, h, h + d, "z"]); } } }' +
  ' return {bad, ex}; })()');
console.log('② 相邻高差>1 邻对数', slope.bad, JSON.stringify(slope.ex));

/* 高度场分布(新区格 advHeightAt 值直方) */
const hist = w.run('(function(){ const h = {}; for (let z = 40; z < 432; z++) for (let x = 48; x < 432; x++) {' +
  ' if (advInCore(x, z)) continue; const v = advHeightAt(x, z); h[v] = (h[v] || 0) + 1; } return h; })()');
console.log('== 高度直方(新区内部)', JSON.stringify(hist));
const foot = w.run('advNewlandFootStats()');
console.log('== 补平表 stats', JSON.stringify(foot));

/* ③ 四径轴线 ±3 / 外环 ±2 零树干: 全图逐格查列内原木/桦木(核区树清单是受保护橡树, 单列) */
const corr = w.run('(function(){ const W = WORLD_W, D = WORLD_D; const out = []; const core = [];' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  const c = advPathCorridorAt(x, z); if (!c || c.band !== 0) continue;' +
  '  for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (b === 5 || b === 98) { (advInCore(x, z) ? core : out).push([x, z, c.kind]); break; } } }' +
  ' return {out, core}; })()');
console.log('③ band0/ring 通廊内树干数(新区)', corr.out.length, JSON.stringify(corr.out.slice(0, 8)),
  ' 核区(受保护橡树, 与基线同)', corr.core.length, JSON.stringify(corr.core));
/* 落点安全区零树 */
const land = w.run('(function(){ const W = WORLD_W, D = WORLD_D; const out = [];' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  if (!advLandingZoneAt(x, z)) continue;' +
  '  for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (b === 5 || b === 98) { out.push([x, z]); break; } } }' +
  ' return out; })()');
console.log('   落点安全区内树干数', land.length, JSON.stringify(land.slice(0, 8)));
/* band1 内树(应只在 R2~R3) */
const b1 = w.run('(function(){ const W = WORLD_W, D = WORLD_D; let n = 0; let bad = 0; let coreN = 0; const ex = [];' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  const c = advPathCorridorAt(x, z); if (!c || c.band !== 1) continue;' +
  '  let has = false; for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (b === 5 || b === 98) { has = true; break; } }' +
  '  if (!has) continue; if (advInCore(x, z)) { coreN++; continue; }' +
  '  n++; const rid = advForestRing(x, z).id; if (rid === "R0" || rid === "R1") { bad++; if (ex.length < 6) ex.push([x, z, rid]); } }' +
  ' return {n, bad, coreN, ex}; })()');
console.log('   band1 树干(新区)', b1.n, '其中落在 R0/R1(应 0)', b1.bad, JSON.stringify(b1.ex), ' 核区受保护', b1.coreN);

/* 让树表 16/17 处 */
const yields = w.run('JSON.parse(JSON.stringify(ADV_TREE_YIELDS))');
let yHit = 0;
for (const r of yields) {
  for (let y = 20; y <= 40; y++) {
    const b = w.cell(r.x, y, r.z);
    if (b === 5 || b === 98) {
      yHit++;
      break;
    }
  }
}
console.log('== 让树表', yields.length, '处仍有树干', yHit);

/* 清扫器 */
const removed = w.run('(function(){ const localBlocks = {};' +
  ' for (const k of Object.keys(BLOCKS)) { const b = BLOCKS[k]; const nb = {};' +
  ' if (b.fell) nb.fell = true; if (b.thin != null) nb.thin = b.thin;' +
  ' if (b.fall) nb.fall = true; if (b.solid === false) nb.solid = false;' +
  ' if (b.need) nb.need = {id: b.need.id, dist: b.need.dist}; localBlocks[+k] = nb; }' +
  ' const policy = CascadeCore.mkPolicy(localBlocks);' +
  ' const W = WORLD_W, H = WORLD_H, D = WORLD_D;' +
  ' const snap = new Uint8Array(worldCells);' +
  ' const read = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) ? 0 : snap[(y * D + z) * W + x];' +
  ' const write = (x, y, z, id) => { snap[(y * D + z) * W + x] = id; };' +
  ' return CascadeCore.cascadeSweep(read, write, policy, W, H, D); })()');
console.log('== 清扫器移除', Array.isArray(removed) ? removed.length : removed, JSON.stringify(removed).slice(0, 300));
console.log('== oob', w.oob().length);

/* 草丛/花计数 */
const deco = w.run('(function(){ let tuft = 0, fy = 0, fw = 0; const W = WORLD_W, D = WORLD_D;' +
  ' for (let i = 0; i < worldCells.length; i++) { const b = worldCells[i]; if (b === B_GRASS_TUFT) tuft++; else if (b === B_FLOWER_Y) fy++; else if (b === B_FLOWER_W) fw++; }' +
  ' return {tuft, fy, fw}; })()');
console.log('== 草丛/花', JSON.stringify(deco));

/* 核区树清单 */
const spots = w.run('JSON.parse(JSON.stringify(advTreeSpots()))');
console.log('== 核区树清单', spots.length);
fs.writeFileSync(path.join(__dirname, 'spots-new.json'), JSON.stringify(spots));

/* ④ 分带期望: 对每个可种格累加 advForestDensity, 与实际树数对照(统计一致即消费正确) */
const expect = w.run('(function(){ const out = {}; const gates = ADV_EDGE_GEOM.homeGates;' +
  ' for (let x = 2; x < WORLD_W - 2; x++) for (let z = 2; z < WORLD_D - 2; z++) {' +
  '  if (advInCore(x, z)) continue; if (advTreeBlocked(x, z)) continue;' +
  '  const d = advForestDensity(x, z, "tree"); if (d <= 0) continue;' +
  '  const ring = advForestRing(x, z); const rid = ring.id; out[rid] = out[rid] || {area: 0, expect: 0, beltCells: 0, rule2: 0, noGrass: 0, occupied: 0, plants: 0};' +
  '  out[rid].area++;' +
  '  const c = advPathCorridorAt(x, z); if (c && c.band === 1 && (rid === "R0" || rid === "R1")) { out[rid].rule2++; continue; }' +
  '  let nearGate = false; for (const dir in gates) if (Math.hypot(x - gates[dir].px, z - gates[dir].pz) < 3) nearGate = true;' +
  '  if (nearGate) continue;' +
  '  const top = ADV_GROUND + advHeightAt(x, z); const b0 = worldCells[(top * WORLD_D + z) * WORLD_W + x]; const b1 = worldCells[((top + 1) * WORLD_D + z) * WORLD_W + x];' +
  '  if (b0 !== 1) { out[rid].noGrass++; continue; }' +
  '  if (b1 !== 0 && b1 !== 5 && b1 !== 98 && b1 !== B_GRASS_TUFT && b1 !== B_FLOWER_Y && b1 !== B_FLOWER_W) { out[rid].occupied++; continue; }' +
  '  out[rid].plants++; out[rid].expect += d; if (advForestBeltAt(x, z)) out[rid].beltCells++; } return out; })()');
console.log('== ④ 分带期望', JSON.stringify(expect));

if (BASE) {
  const oldW = mkWorld(true);
  console.log('== 基线世界 build ms', oldW.ms, ' 比值', (w.ms / oldW.ms).toFixed(3));
  const oldSpots = oldW.run('JSON.parse(JSON.stringify(advTreeSpots()))');
  console.log('== 基线核区树清单', oldSpots.length, '逐棵相等', JSON.stringify(oldSpots) === JSON.stringify(spots));
  /* ① 既有 ADV_FLATS 行(非 only480)圆心 advHeightAt 新旧相等 */
  const rows = w.run('JSON.parse(JSON.stringify(ADV_FLATS))');
  let n = 0;
  let bad = 0;
  const ex = [];
  for (const f of rows) {
    if (f.only480) continue;
    const a = oldW.run('advHeightAt(' + f.cx + ',' + f.cz + ')');
    const b = w.run('advHeightAt(' + f.cx + ',' + f.cz + ')');
    n++;
    if (a !== b) {
      bad++;
      if (ex.length < 6) ex.push([f.cx, f.cz, a, b]);
    }
  }
  console.log('① 既有压平圆行', n, '圆心高度新旧不等', bad, JSON.stringify(ex));
  /* 更强: 既有行圆心 ±r 范围内逐格 + 家区/核区逐格 */
  let chk = 0;
  let bad2 = 0;
  const ex2 = [];
  for (let x = 192; x < 288; x++) {
    for (let z = 184; z < 288; z++) {
      chk++;
      if (oldW.cell(x, 24, z) !== w.cell(x, 24, z)) continue; /* cheap: 地表块同 */
    }
  }
  /* 核区全列逐格差分 */
  let coreDiff = 0;
  const a = oldW.cells();
  const b = w.cells();
  const W = w.W; const D = w.D;
  for (let y = 0; y < w.H; y++) for (let z = 184; z < 288; z++) for (let x = 192; x < 288; x++) {
    const i = (y * D + z) * W + x;
    if (a[i] !== b[i]) {
      coreDiff++;
      if (ex2.length < 8) ex2.push([x, y, z, a[i], b[i]]);
    }
  }
  console.log('   核区矩形 [192,288)x[184,288) 全高差分格', coreDiff, JSON.stringify(ex2));
  /* 核区/带内差分里凡含树干(5/98)的格——应为 0(核心橡树与带内树逐格不动) */
  const isTrunk = (v) => v === 5 || v === 98;
  let coreTrunk = 0; let bandTrunk = 0; let leafOnly = 0; const other = [];
  for (let y = 0; y < w.H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = (y * D + z) * W + x;
    if (a[i] === b[i]) continue;
    const inCore = x >= 192 && x < 288 && z >= 184 && z < 288;
    const inBand = z <= 23 || z >= 448 || x <= 31 || x >= 448;
    if (!inCore && !inBand) continue;
    if (isTrunk(a[i]) || isTrunk(b[i])) { if (inCore) coreTrunk++; else bandTrunk++; continue; }
    if ((a[i] === 0 || a[i] === 7 || a[i] === 99) && (b[i] === 0 || b[i] === 7 || b[i] === 99)) { leafOnly++; continue; }
    other.push([x, y, z, a[i], b[i]]);
  }
  console.log('   核区/带内差分: 含树干格', coreTrunk, '+', bandTrunk, ' 纯树叶(冠溢出/撤除)', leafOnly, ' 其他', other.length, JSON.stringify(other.slice(0, 8)));
  /* 带内差分 */
  let bandDiff = 0;
  const ex3 = [];
  for (let y = 0; y < w.H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    if (z > 23 && z < 448 && x > 31 && x < 448) continue;
    const i = (y * D + z) * W + x;
    if (a[i] !== b[i]) {
      bandDiff++;
      if (ex3.length < 8) ex3.push([x, y, z, a[i], b[i]]);
    }
  }
  console.log('   四带矩形(含屏障带)全高差分格', bandDiff, JSON.stringify(ex3));
  /* 全图差分格数 */
  let all = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) all++;
  console.log('   全图差分格', all);
  const oldDeco = oldW.run('(function(){ let tuft = 0, fy = 0, fw = 0;' +
    ' for (let i = 0; i < worldCells.length; i++) { const b = worldCells[i]; if (b === B_GRASS_TUFT) tuft++; else if (b === B_FLOWER_Y) fy++; else if (b === B_FLOWER_W) fw++; }' +
    ' return {tuft, fy, fw}; })()');
  console.log('   基线草丛/花', JSON.stringify(oldDeco));
  const oldLog = JSON.parse(oldW.run('JSON.stringify(globalThis.__treeLog)'));
  console.log('   基线树调用总数', oldLog.length);
}
