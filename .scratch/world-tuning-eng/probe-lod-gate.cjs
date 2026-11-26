'use strict';
/* probe-lod-gate.cjs — T-W2c 门槛自测(vm 回放档; 表 QR 的桌面/回放份)
   跑法: node .scratch/world-tuning-eng/probe-lod-gate.cjs
   判定面 = js/demo-lod-core.js 的 demoLodSimulate/demoLodScript(与单测同一
   vm 判定面) + demo-lod-mesh-core.js 的 demoLodWallScan/demoLodMeshChunk
   (闸3 几何自检)。走查主配置(R6/B2/N2/预算8/步速4.317, W1-2 §7.1)。
   走1 总数只记录不设线(几何量级 ≈190, §5.4); 设线的是单批最大 ≤ 预算与
   每区块单趟至多降 1 升 1。iPad 五代那份归 T-W2d(本票不造, §5.3)。 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const ctx = vm.createContext({console});
for (const f of ['config.js', 'voxel.js', 'texture-atlas.js',
  'demo-lod-registry.js', 'demo-lod-core.js', 'demo-lod-mesh-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, {filename: f});
}
const v = vm.runInContext(`({
  script: demoLodScript, simulate: demoLodSimulate,
  wallScan: demoLodWallScan, meshChunk: demoLodMeshChunk, faceColor: faceColor,
  C: JSON.parse(JSON.stringify(DEMO_LOD_CONST)),
})`, ctx);
const C = v.C;
const SPEED = C.walkSpeed;
const PARAMS = {ringR: C.ringR, hysteresis: C.hysteresis, flipBudget: C.flipBudget,
  walkSpeed: SPEED};
const BOUNDS = {ncx: 20, ncz: 20}; /* 320²(M=2)→ 20×20 区块(W1-2 §7.1 走查主配置) */
const flat = (o) => JSON.parse(JSON.stringify(o));
const rows = [];
const row = (o) => rows.push(o);

/* ---------- 前置检查: 静立零翻转(任一书签就位+切换完成后静立 10 秒) ---------- */
{
  const frames = Array.from({length: 10 * 60}, () => ({x: 156, z: 124})); /* L5 就位 */
  const sim = flat(v.simulate({frames}, PARAMS, {bounds: BOUNDS}));
  row({gate: '前置', act: '静立10s@L5', total: sim.total, batch: sim.maxBatch,
    ok: sim.total === 0 && sim.maxBatch === 0});
}

/* ---------- 三动作回放档 ---------- */
const walk = (kind, label, extra) => {
  const script = flat(v.script(kind, Object.assign({walkSpeed: SPEED}, extra || {})));
  const sim = flat(v.simulate(script, PARAMS, {bounds: BOUNDS}));
  let maxDown = 0;
  let maxUp = 0;
  for (const k of Object.keys(sim.perChunk)) {
    maxDown = Math.max(maxDown, sim.perChunk[k].down);
    maxUp = Math.max(maxUp, sim.perChunk[k].up);
  }
  row({gate: '闸1/闸2', act: label, total: sim.total, batch: sim.maxBatch,
    perMax: maxDown + '|' + maxUp, frames: sim.frames,
    ok: sim.maxBatch <= C.flipBudget && maxDown <= 1 && maxUp <= 1,
    gate1ok: sim.total === 0, kind: kind});
  return sim;
};
walk('walk1', '走1 直线往返(L5, 64格往返)');
walk('walk2', '走2 原地晃动(L6 ±8×20)');
walk('walk3', '走3 跨界(L7 ±8×20)');
walk('walk2', '走2 加压(±16×20)', {oscAmp: 16});

/* ---------- 闸2 开⇄关(关→开: toggleFrom='off') ---------- */
{
  const frames = Array.from({length: 120}, (_, i) => ({x: 160 + i * 0.01, z: 160}));
  const sim = flat(v.simulate({frames}, PARAMS,
    {bounds: BOUNDS, toggleFrom: 'off'}));
  const framesWithFlips = new Set(sim.events.map((e) => e.frame)).size;
  row({gate: '闸2', act: '开⇄关(关→开降档侧)', total: sim.total, batch: sim.maxBatch,
    ok: sim.maxBatch <= C.flipBudget,
    note: '关→开; 开→关升档路径 vm 面无脚本(装配单测 D2/E2 同切片函数覆盖); ' +
      '翻转摊 ' + framesWithFlips + ' 帧'});
}

/* ---------- 常驻上界: 全图弓字扫 + 图心→东缘长直线 ---------- */
{
  const step = SPEED / 60;
  const frames = [];
  for (let r = 0; r < 19; r++) { /* z = 16..304 行距 16 */
    const z = 16 + r * 16;
    const ltr = r % 2 === 0;
    const xa = ltr ? 16 : 304;
    const xb = ltr ? 304 : 16;
    const n = Math.round(Math.abs(xb - xa) / step);
    for (let i = 0; i <= n; i++) frames.push({x: xa + (xb - xa) * (i / n), z: z});
  }
  const sim = flat(v.simulate({frames}, PARAMS, {bounds: BOUNDS}));
  row({gate: '常驻上界', act: '全图弓字扫(走遍)', total: sim.total,
    batch: sim.maxBatch, maxFull: sim.maxFull,
    ok: sim.maxFull <= 201, note: '上界盘 π(6+2)² = 201'});
}
{
  const step = SPEED / 60;
  const frames = [];
  for (let d = 0; d <= 160; d += step) frames.push({x: 80 + d, z: 160});
  const sim = flat(v.simulate({frames}, PARAMS, {bounds: BOUNDS}));
  row({gate: '常驻上界', act: '图心→东缘(160格)', total: sim.total,
    batch: sim.maxBatch, maxFull: sim.maxFull,
    ok: sim.maxFull <= 201, note: '验收项「走遍后仍成立」长直线份'});
}

/* ---------- 关态对照(同脚本关态恒 0/0) ---------- */
{
  const script = flat(v.script('walk1', {walkSpeed: SPEED}));
  const sim = flat(v.simulate(script, PARAMS, {bounds: BOUNDS, enabled: false}));
  row({gate: '关态对照', act: 'walk1(enabled=false)', total: sim.total,
    batch: sim.maxBatch, maxFull: sim.maxFull,
    ok: sim.total === 0 && sim.maxBatch === 0 && sim.maxFull === 400,
    note: '关 = 与现状逐帧一致(全图 400 常驻)'});
}

/* ---------- 闸3 几何自检(树+雪场景: T13 形态的降档输出) ---------- */
{
  /* mkTree 同款(单测锚): 平地草 y24 + 树干 y25..28 + 冠 y27..29 3×3 角缺;
     另加雪原+覆雪树(W1-2 §1.2 五类内容齐) */
  const H = 48;
  const border = 1;
  const w = 18;
  const d = 18;
  const cells = new Uint8Array(w * d * H);
  const sky = new Uint8Array(w * d * H);
  sky.fill(15);
  const block = new Uint8Array(w * d * H);
  const levels = new Uint8Array(w * d * H);
  const idx = (x, y, z) => (y * d + z + border) * w + x + border;
  const set = (x, y, z, id) => { cells[idx(x, y, z)] = id; };
  const setLv = (x, y, z, lv) => { levels[idx(x, y, z)] = lv; };
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) set(x, 24, z, z < 8 ? 54 : 1); /* 北雪南草 */
  }
  for (let y = 25; y <= 28; y++) set(7, y, 7, 5); /* 树干 */
  for (let y = 27; y <= 29; y++) {
    for (let x = 6; x <= 8; x++) {
      for (let z = 6; z <= 8; z++) {
        if (!(x === 7 && z === 7) || y === 27) set(x, y, z, 7); /* 冠 */
      }
    }
  }
  for (let x = 3; x <= 5; x++) {
    for (let z = 3; z <= 5; z++) {
      if (!(x === 4 && z === 4)) set(x, 27, z, 74); /* 覆雪树冠(雪原侧) */
    }
  }
  for (let y = 25; y <= 26; y++) set(4, y, 4, 5);
  for (let x = 10; x <= 13; x++) {
    for (let z = 10; z <= 13; z++) { set(x, 25, z, 24); setLv(x, 25, z, 0); } /* 水 */
  }
  let yMax = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i]) yMax = Math.max(yMax, Math.floor(i / (d * w)));
  }
  const pack = {cells, sky, block, levels, w, d, h: H, border, bx: 0, bz: 0, yMax};
  const geo = flat(v.meshChunk(pack, {
    hashRand: vm.runInContext('hashRand', ctx),
    atlas: JSON.parse(JSON.stringify(vm.runInContext('TextureAtlas.layout', ctx))),
    n: C.downsample,
  }));
  const atlasLayout = JSON.parse(JSON.stringify(vm.runInContext('TextureAtlas.layout', ctx)));
  const hits = flat(v.wallScan({solid: geo.solid, glass: geo.glass},
    {atlas: atlasLayout, minH: C.wallMinHeight, minArea: C.wallMinArea}));
  const solidQuads = geo.solid ? Math.floor(geo.solid.n / 4) : 0;
  row({gate: '闸3', act: '树+雪+水场景降档输出',
    walls: hits.length, solidQuads: solidQuads,
    ok: hits.length === 0 && solidQuads === 0,
    note: '几何自检 0 处 + 图集源面进纯色通道 0 个(全内容图集源, 高≥' +
      C.wallMinHeight + '/面积≥' + C.wallMinArea + ' 判据)'});
}

/* ---------- 表 FORM 自检(spec §3.5: 世界坐标量规则由降档网格输出自检核;
   结果随本记录留痕 §7.8)。规则面 = demoLodFormCheck(F-1 地表高度/F-3 冠悬空
   /F-3width 冠幅/F-6 建筑轮廓/F-0 拼缝/span 竖向不归并)。 ---------- */
{
  const H = 48;
  const border = 1;
  const w = 18;
  const d = 18;
  const cells = new Uint8Array(w * d * H);
  const sky = new Uint8Array(w * d * H);
  sky.fill(15);
  const block = new Uint8Array(w * d * H);
  const levels = new Uint8Array(w * d * H);
  const idx = (x, y, z) => (y * d + z + border) * w + x + border;
  const set = (x, y, z, id) => { cells[idx(x, y, z)] = id; };
  for (let x = 0; x < 16; x++) {
    for (let z = 0; z < 16; z++) set(x, 24, z, 1); /* 草地 y24 */
  }
  for (let y = 25; y <= 27; y++) set(7, y, 7, 5); /* 树干(WA-5 原分辨率保留) */
  for (let y = 26; y <= 28; y++) {
    for (let x = 6; x <= 8; x++) {
      for (let z = 6; z <= 8; z++) {
        if (!(x === 7 && z === 7)) set(x, y, z, 7); /* 冠 */
      }
    }
  }
  for (const [x, z] of [[10, 10], [11, 10], [10, 11], [11, 11]]) set(x, 25, z, 6);
  set(13, 25, 13, 4); /* 建筑: 木板 2×2 + 圆石(F-6 对照) */
  let yMax = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i]) yMax = Math.max(yMax, Math.floor(i / (d * w)));
  }
  const pack = {cells, sky, block, levels, w, d, h: H, border, bx: 0, bz: 0, yMax};
  const atlasLayout = JSON.parse(JSON.stringify(vm.runInContext('TextureAtlas.layout', ctx)));
  const geo = flat(v.meshChunk(pack, {
    hashRand: vm.runInContext('hashRand', ctx),
    atlas: atlasLayout,
    n: C.downsample,
  }));
  const form = vm.runInContext('demoLodFormCheck', ctx);
  const bTiles = {};
  bTiles[atlasLayout.tiles[6]] = true;
  bTiles[atlasLayout.tiles[4]] = true;
  const fc = flat(form(pack, geo,
      {atlas: atlasLayout, n: C.downsample, buildingTiles: bTiles}));
  row({gate: 'FORM', act: '树+建筑场景 formCheck 全规则',
    ok: fc.ok,
    note: 'F-1/F-3/F-3width/F-6/F-0/span 违规 ' + fc.violations.length +
      ' 处(§3.5 世界坐标量自检; 疫苗见 test/demo-lod-mesh-core.test.js)'});
}

/* ---------- F-0 拼缝跨区块对照(两区块降档共享边台阶 ≤ 1 格; 一全一简
   对照 = 邻区块真实层顶 vs 本区块降档边界顶面) ---------- */
{
  const H = 48;
  const mk = (stepX) => { /* stepX ≥ 16 时右半台阶 +1(模拟相邻区块地形差) */
    const border = 1;
    const w = 18;
    const d = 18;
    const cells = new Uint8Array(w * d * H);
    const sky = new Uint8Array(w * d * H);
    sky.fill(15);
    const block = new Uint8Array(w * d * H);
    const levels = new Uint8Array(w * d * H);
    const idx = (x, y, z) => (y * d + z + border) * w + x + border;
    const set = (x, y, z, id) => { cells[idx(x, y, z)] = id; };
    for (let x = 0; x < 16; x++) {
      for (let z = 0; z < 16; z++) {
        set(x, 24, z, 1);
        if (stepX && x >= stepX) set(x, 25, z, 1); /* 台阶 */
      }
    }
    let yMax = 0;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i]) yMax = Math.max(yMax, Math.floor(i / (d * w)));
    }
    return {cells, sky, block, levels, w, d, h: H, border, bx: 0, bz: 0, yMax};
  };
  const atlasLayout = JSON.parse(JSON.stringify(vm.runInContext('TextureAtlas.layout', ctx)));
  const meshOpts = {hashRand: vm.runInContext('hashRand', ctx),
    atlas: atlasLayout, n: C.downsample};
  const geoA = flat(v.meshChunk(mk(0), meshOpts)); /* 平地区块 */
  const geoB = flat(v.meshChunk(mk(8), meshOpts)); /* 东半台阶区块 */
  /* 边界粗格(cx = nc-1)顶面: A = 25; B 西边界粗格(cx = 0)顶面 = 25(西半平) —
     共享边两侧各自贴近真实层值, 高差 0 ≤ 1(F-0 台阶 ≤ 1) */
  const topAt = (geo, wantCX, wantCZ) => {
    const found = [];
    for (let i = 0; i < geo.atlas.n; i += 4) {
      const xs = [0, 1, 2, 3].map((c) => geo.atlas.positions[(i + c) * 3]);
      const zs = [0, 1, 2, 3].map((c) => geo.atlas.positions[(i + c) * 3 + 2]);
      const px = Math.min.apply(null, xs);
      const pz = Math.min.apply(null, zs);
      const cx = Math.floor((px - 1) / C.downsample);
      const cz = Math.floor((pz - 1) / C.downsample);
      if (geo.atlas.normals[i * 3 + 1] === 1 && cx === wantCX && cz === wantCZ) {
        found.push(geo.atlas.positions[i * 3 + 1]);
      }
    }
    return found;
  };
  const aTops = topAt(geoA, (16 / C.downsample) - 1, 0);
  const bTops = topAt(geoB, 0, 0);
  const gap = Math.max.apply(null, aTops) - Math.min.apply(null, bTops);
  row({gate: 'FORM/F-0', act: '两区块降档共享边台阶对照',
    ok: aTops.length > 0 && bTops.length > 0 && Math.abs(gap) <= 1,
    note: 'A 东边界顶面 ' + aTops.join('/') + ' vs B 西边界顶面 ' + bTops.join('/') +
      ' 高差 ' + gap + ' ≤ 1(平地对平地; 一全一简口径 = 邻侧真实层顶同值, ' +
      '降档取真实层值即贴近)'});
}

/* ---------- 输出: 表 QR 行 + 总判定 ---------- */
let allOk = true;
console.log('| 闸 | 动作 | 本趟翻转 | 单批最大 | 每区块最大(降|升) | maxFull | 判定 | 备注 |');
console.log('|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  allOk = allOk && r.ok;
  console.log('| ' + r.gate + ' | ' + r.act + ' | ' + (r.total !== undefined ? r.total : '—') +
    ' | ' + (r.batch !== undefined ? r.batch : '—') + ' | ' + (r.perMax || '—') +
    ' | ' + (r.maxFull !== undefined ? r.maxFull : (r.walls !== undefined ? '墙' + r.walls : '—')) +
    ' | ' + (r.ok ? '达标' : '**不达标**') + ' | ' + (r.note || '') + ' |');
}
console.log('\n配置: R=' + C.ringR + ' B=' + C.hysteresis + ' N=' + C.downsample +
  ' 预算=' + C.flipBudget + '/帧 步速=' + SPEED + '格/s 站位锚 L5(156,124)/L6(184,124)/L7(192,124)');
console.log('总判定: ' + (allOk ? '三闸达标(回放档/桌面)' : '存在不达标行'));
process.exitCode = allOk ? 0 : 1;
