/* D1-impl-2 自检探针(不入库; 改自 d1-impl/probe-d1.js, 规格 D1 §6.1 #8 四项 + 读数; 派令稿 §5 收尾版):
    node probe-d1.js            → 新世界读数(含 5 次重建取建场中位)
    node probe-d1.js <baseSha>  → 另建基线世界(git show adventure-core + scene-kit)做 ① 对账与树数对比
   〔D1-impl-2 收尾〕③ 期望改「通廊零新树干, 豁免核心 37 橡树(通廊内干坐标全在核心矩形 = 受保护橡树)」;
   加「R2~R3 段 band 0 零树干 + 地表 +1/+2 零树方块(E-6 新口径)」; 加松叶格账; tree/pine 包装器转发全部实参
   (旧版 pine 包装器只传 3 参, ⑤ 后 pine 有 6 参——丢 ids 会落回橡叶)。 */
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
  /* 树账: SceneKit.tree / pine 调用记账(转发全部实参) */
  w.run('(globalThis.__treeLog = []);' +
    ' const rt = SceneKit.tree.bind(SceneKit); const rp = SceneKit.pine.bind(SceneKit);' +
    ' SceneKit.tree = function() { const ids = arguments[5];' +
    '  globalThis.__treeLog.push([arguments[0], arguments[2], ids && ids.log === 98 ? "birch" : "oak"]);' +
    '  return rt.apply(null, arguments); };' +
    ' SceneKit.pine = function() { globalThis.__treeLog.push([arguments[0], arguments[2], "pine"]);' +
    '  return rp.apply(null, arguments); };');
  const t0 = Date.now();
  w.build('home');
  w.ms = Date.now() - t0;
  return w;
}

const w = mkWorld(false);
console.log('== 新世界 build ms', w.ms, ' sha256', w.hash());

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
  ' for (const g of ADV_GROVES) { const gx = g.cx + ADV_O.x, gz = g.cz + ADV_O.z; let n = 0; let giants = 0;' +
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

/* ③ 通廊零新树干, 豁免核心 37 橡树(受保护): 全图逐格查列内原木/桦木, 按核区/新区分账, 并核「核区干坐标全在核心矩形」 */
const corr = w.run('(function(){ const W = WORLD_W, D = WORLD_D; const out = []; const core = [];' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  const c = advPathCorridorAt(x, z); if (!c || c.band !== 0) continue;' +
  '  for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (b === 5 || b === 98) { (advInCore(x, z) ? core : out).push([x, z, c.kind]); break; } } }' +
  ' return {out, core}; })()');
console.log('③ band0/外环通廊内树干: 新区', corr.out.length, '(期望 0)', JSON.stringify(corr.out.slice(0, 8)),
    '; 核区受保护橡树', corr.core.length, '(豁免: 坐标全在核心矩形)', JSON.stringify(corr.core));
/* 落点安全区零树 */
const land = w.run('(function(){ const W = WORLD_W, D = WORLD_D; const out = [];' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  if (!advLandingZoneAt(x, z)) continue;' +
  '  for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (b === 5 || b === 98) { out.push([x, z]); break; } } }' +
  '  return out; })()');
console.log('   落点安全区内树干数', land.length, JSON.stringify(land.slice(0, 8)));
/* band1 内树(应只在 R2~R3; R0~R1 新区 0, 核区受保护豁免) */
const b1 = w.run('(function(){ const W = WORLD_W, D = WORLD_D; let n = 0; let bad = 0; let coreN = 0; const ex = [];' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  const c = advPathCorridorAt(x, z); if (!c || c.band !== 1) continue;' +
  '  let has = false; for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (b === 5 || b === 98) { has = true; break; } }' +
  '  if (!has) continue; if (advInCore(x, z)) { coreN++; continue; }' +
  '  n++; const rid = advForestRing(x, z).id; if (rid === "R0" || rid === "R1") { bad++; if (ex.length < 6) ex.push([x, z, rid]); } }' +
  '  return {n, bad, coreN, ex}; })()');
console.log('   band1 树干: 新区', b1.n, '其中落在 R0/R1(应 0)', b1.bad, JSON.stringify(b1.ex), '; 核区受保护', b1.coreN);
/* 〔D1-impl-2 加项〕R2~R3 段 band 0 零树干 + 整 band 0 地表 +1/+2 零树方块(E-6 新口径; T13 料堆件料另列) */
const dense0 = w.run('(function(){ const W = WORLD_W, D = WORLD_D; const trunk = []; const low = []; const leaf = {0: 0, 1: 0, 2: 0, 3: 0};' +
  ' const TREE = new Set([5, 7, 98, 99, B_PINE_LEAVES]);' +
  ' for (let z = 2; z < D - 2; z++) for (let x = 2; x < W - 2; x++) {' +
  '  const c = advPathCorridorAt(x, z); if (!c || c.band !== 0) continue;' +
  '  const top = ADV_GROUND + advHeightAt(x, z);' +
  '  for (let y = 20; y <= 40; y++) { const b = worldCells[(y * D + z) * W + x]; if (!TREE.has(b)) continue; const up = y - top;' +
  '   if (up < 0) continue; if (up <= 4) leaf[up]++;' +
  '   if ((b === 5 || b === 98) && !advInCore(x, z)) trunk.push([x, z, advForestRing(x, z).id, c.kind]);' +
  '   if (up >= 1 && up <= 2) low.push([x, y, z, b, up, advForestRing(x, z).id, c.kind]); } }' +
  ' return {trunk, low, leaf}; })()');
console.log('③b band0 新区树干(全段, 期望 0):', dense0.trunk.length, JSON.stringify(dense0.trunk.slice(0, 6)));
console.log('③c band0 树方块按地表层数(up1..4):', JSON.stringify(dense0.leaf), ' up≤2 格:', JSON.stringify(dense0.low));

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

/* 草丛/花/松叶计数 */
const deco = w.run('(function(){ let tuft = 0, fy = 0, fw = 0, pineLeaf = 0, leaf7 = 0, leaf99 = 0; const W = WORLD_W, D = WORLD_D;' +
  ' for (let i = 0; i < worldCells.length; i++) { const b = worldCells[i]; if (b === B_GRASS_TUFT) tuft++; else if (b === B_FLOWER_Y) fy++; else if (b === B_FLOWER_W) fw++;' +
  '  else if (b === B_PINE_LEAVES) pineLeaf++; else if (b === 7) leaf7++; else if (b === 99) leaf99++; }' +
  ' return {tuft, fy, fw, pineLeaf, leaf7, leaf99}; })()');
console.log('== 草丛/花', JSON.stringify({tuft: deco.tuft, fy: deco.fy, fw: deco.fw}),
    ' 叶格: 松叶(101)', deco.pineLeaf, '橡叶(7)', deco.leaf7, '桦叶(99)', deco.leaf99);

/* 核区树清单 */
const spots = w.run('JSON.parse(JSON.stringify(advTreeSpots()))');
console.log('== 核区树清单', spots.length);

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

/* 建场耗时中位: 同 vm 再建 5 次(重建后 hash 须与首建同值) */
{
  const h0 = w.hash();
  const rows = [];
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    w.build('home');
    rows.push(Date.now() - t0);
  }
  const sorted = rows.slice().sort((a, b) => a - b);
  console.log('== 建场耗时(同 vm 连建 5 次)', JSON.stringify(rows), '中位', sorted[2], 'ms; 重建后 sha256 同值', w.hash() === h0);
}

if (BASE) {
  const oldW = mkWorld(true);
  console.log('== 基线世界(' + BASE.slice(0, 7) + ') build ms', oldW.ms, ' 比值 new/old', (w.ms / oldW.ms).toFixed(3), ' sha256', oldW.hash());
  const oldSpots = oldW.run('JSON.parse(JSON.stringify(advTreeSpots()))');
  console.log('== 基线核区树清单', oldSpots.length, '逐棵相等', JSON.stringify(oldSpots) === JSON.stringify(spots));
  /* 核区 37 橡逐棵(5×5 冠包络)旧 5/7 格新世界仍同值 */
  const a0 = oldW.cells(); const b0 = w.cells(); const W0 = w.W; const D0 = w.D;
  let hurt = 0; let checked = 0;
  const ex0 = [];
  for (const s of spots) {
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let y = 25; y < 42; y++) {
      const i = ((y * D0 + (s.z + dz)) * W0) + (s.x + dx);
      if (a0[i] !== 5 && a0[i] !== 7) continue;
      checked++;
      if (b0[i] !== a0[i]) { hurt++; if (ex0.length < 6) ex0.push([s.x + dx, y, s.z + dz, a0[i], b0[i]]); }
    }
  }
  console.log('== 核区 37 橡逐棵包络: 旧 5/7 格', checked, '被改', hurt, JSON.stringify(ex0));
  /* 全图差分格数 + 按旧→新 id 对计数 */
  const pairs = {};
  let all = 0;
  for (let i = 0; i < a0.length; i++) {
    if (a0[i] === b0[i]) continue;
    all++;
    const k = a0[i] + '>' + b0[i];
    pairs[k] = (pairs[k] || 0) + 1;
  }
  const top = Object.keys(pairs).sort((x, y) => pairs[y] - pairs[x]).slice(0, 14);
  console.log('   全图差分格', all, ' 前 14 对:', top.map((k) => k + ':' + pairs[k]).join(' '));
  const oldLog = JSON.parse(oldW.run('JSON.stringify(globalThis.__treeLog)'));
  console.log('   基线树调用总数', oldLog.length, ' 新世界', log.length);
}
