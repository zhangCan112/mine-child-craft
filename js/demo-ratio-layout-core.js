'use strict';
/* ============================================================
   DemoRatioLayout — 应用层(demo ① 三档比例: 布局纯核心)
   一句话职责: 同一张布局清单派生三档发射流 — build(tier, emit) 逐格
   发射方块与件位, roundLayer 把一层树冠掩码圆化成 2× 细格掩码。
   interface: DemoRatioLayout{build(tier, emit), roundLayer(mask)}
   依赖(均经全局名, 调用期解析): DEMO_RATIO_CONST · DEMO_RATIO_LAYOUT
     (js/demo-ratio-registry.js; 装载序 registry 先于本文件, K/裁片盒/
     延展带 R 只住清单)
   可测性声明: 零 THREE·零 DOM·有单测(test/demo-ratio-layout-core.test.js)
   ============================================================ */

/* 档三细格坐标: 一律经 DemoRatioCore.toWorld 施加(平移六条件第 3 条,
   换算式只住 js/demo-ratio-core.js, 本文件零第二份式子); K 为整格倍数,
   toWorld 对整格 home 坐标的结果即整数细格, 子格偏移 (i,j,k) 直接相加。 */
const DEMO_LAYOUT_K = DEMO_RATIO_CONST.k;

function demoLayoutFinePt(x, y, z) {
  return DemoRatioCore.toWorld([x, y, z], DEMO_LAYOUT_K);
}

/* 方块 id(快照/土建用; 名称见 js/config.js BLOCKS) */
const DEMO_LAYOUT_GRASS = 1;
const DEMO_LAYOUT_DIRT = 2;
const DEMO_LAYOUT_COBBLE = 4;
const DEMO_LAYOUT_LOG = 5;
const DEMO_LAYOUT_PLANK = 6;
const DEMO_LAYOUT_LEAF = 7;
/* 十字片四族(快照亚格件守门的同族; U9 §4.2 A 花草/熟麦) */
const DEMO_LAYOUT_CROSS_IDS = [40, 45, 61, 62];

/* 树三位(干心 home 坐标; U9 §4.2 A)。重根抬升 = 落位处高度场抬升
   (demoLayoutGroundUp), 树形 = 快照自身树格整体上移, 与 home 图逐格同形
   (U9 §4.2 C-5: A +1 / B +3 / C 不变)。 */
const DEMO_LAYOUT_TREES = [
  {x: 65, z: 70},
  {x: 51, z: 65},
  {x: 77, z: 91},
];

/* 草坡带相对高度(U9 §4.2 B-1): z=71→0; z=70,69→+1; z=68,67→+2;
   z=66,65,64→+3。带 = 裁片北缘起 8 行。 */
const DEMO_LAYOUT_HILL_Z0 = 64;
const DEMO_LAYOUT_HILL_DELTA = [3, 3, 3, 2, 2, 1, 1, 0];

/* 坡道(U9 §4.2 B-2): x 61..62 × z 64..75, 表面圆石随草坡高度表;
   楼梯位 z=66/68/70(档二细件), 表面高 = 该列草坡顶。 */
const DEMO_LAYOUT_RAMP_X0 = 61;
const DEMO_LAYOUT_RAMP_X1 = 62;
const DEMO_LAYOUT_RAMP_Z0 = 64;
const DEMO_LAYOUT_RAMP_Z1 = 75;

/* 对照台(U9 §4.2 B-3/D): 台面 z=85 x 66..77 与地面同高; 九件展品
   三形 × 三档做法并排(材质全木板): 形一 x66..68(每件 1×1 格);
   形二 x69..74(每件 2×2 格占地, 2 格高, 三件 = x69..70 / x71..72 /
   x73..74); 形三 x75..77(每件 1×1 格)。 */
const DEMO_LAYOUT_DECK_Z = 85;
const DEMO_LAYOUT_DECK_X0 = 66;
const DEMO_LAYOUT_DECK_X1 = 77;

/* 小屋屋顶(U9 表 REF 1 檐板的外圈基准: 屋顶 y28 = x 58..64 × z 78..84
   七七盒, 快照真值); 窗与窗台(表 REF 2): 窗洞 (64,26,81), 窗台在
   (65,25,81) 外挑半格。 */
const DEMO_LAYOUT_ROOF = {x0: 58, x1: 64, z0: 78, z1: 84};
const DEMO_LAYOUT_WIN = {x: 64, y: 26, z: 81};
const DEMO_LAYOUT_SILL = {x: 65, y: 25, z: 81};

/* 围栏东栏(快照真值 = U9 §4.2 A): x=54, z 74..90, 两端原木柱
   (54,74)/(54,90), 其余木板墙 2 高。档二做精: 栅栏视觉高 1 格
   (y25 细件槽 15 格 z75..89, y26 整行移除)。 */
const DEMO_LAYOUT_FENCE_X = 54;
const DEMO_LAYOUT_FENCE_Z0 = 74;
const DEMO_LAYOUT_FENCE_Z1 = 90;

/* 越界截断(U9 §4.2 C-2/C-3, WA-13): 裁片外树伸进裁片的冠不留;
   冠越出南界的树整棵不进。三条硬区(坐标出处 = U9 C-2/C-3 原文)。 */
function demoLayoutWa13Out(x, y, z, id) {
  if ((id === DEMO_LAYOUT_LOG || id === DEMO_LAYOUT_LEAF) &&
      x >= 60 && x <= 64 && z >= 92 && z <= 95) return true; /* 树(62,94) 整棵不进 */
  if (id === DEMO_LAYOUT_LEAF && x === 48 && z >= 66 && z <= 68) return true; /* 树(46,67) 冠探入 */
  if (id === DEMO_LAYOUT_LEAF && z === 64 && x >= 65 && x <= 67) return true; /* 树(66,62) 冠探入 */
  return false;
}

/* 清件 18(U9 §4.2 C-4): 草坡带(z64..71)内十字片 16 + 小径延伸段草丛
   (61,74) + 对照台蒲公英 (74,85)。 */
function demoLayoutCleared(x, y, z, id) {
  if (DEMO_LAYOUT_CROSS_IDS.indexOf(id) < 0) return false;
  if (z >= DEMO_LAYOUT_HILL_Z0 && z < DEMO_LAYOUT_HILL_Z0 + 8) return true;
  return (x === 61 && y === 25 && z === 74) || (x === 74 && y === 25 && z === 85);
}

/* 树盒: 干心 ±2。树格(原木/树叶)从快照分流, 按高度场抬升重根。 */
function demoLayoutTreeAt(x, z) {
  for (const t of DEMO_LAYOUT_TREES) {
    if (Math.abs(x - t.x) <= 2 && Math.abs(z - t.z) <= 2) return t;
  }
  return null;
}

/* 高度场抬升: 北延展带 +3 台地(U9 §4.2 B-4); 裁片内草坡带按行;
   其余 0。 */
function demoLayoutGroundUp(x, z) {
  const home = DEMO_RATIO_CONST;
  const c = DEMO_RATIO_LAYOUT.clip;
  const x0 = c.x0 - home.apronR;
  const x1 = c.x1 + home.apronR;
  const z0 = c.z0 - home.apronR;
  if (x < x0 || x >= x1 || z < z0) return 0;
  if (z < c.z0) return 3; /* 北带 +3 台地 */
  /* 草坡带只全裁片宽(U9 §4.2 B-1: x 48..79), 裁片外西/东带平地 */
  if (x >= c.x0 && x < c.x1 && z < DEMO_LAYOUT_HILL_Z0 + 8) {
    return DEMO_LAYOUT_HILL_DELTA[z - DEMO_LAYOUT_HILL_Z0];
  }
  return 0;
}

/* 草坡/坡道档三细格表面顶(0.5 格 × 6 级, U9 表 REF 3/5): 细格层
   每行降 1, 从 z65 的 +3 封顶到 z71 的平地。 */
function demoLayoutStairTop(z) {
  if (z < DEMO_LAYOUT_HILL_Z0 || z > 71) return Infinity; /* 坡道平地段不削 */
  return Math.min(25 + (71 - z), 31);
}

/* 档一发射集(收集器): 快照 − 清件18 − 越界截断 + 树重根 + 草坡 +
   坡道 + 对照台。soil 旗标标草坡/坡道土方(档三细格阶梯只作用于此)。 */
function demoLayoutCollectNow() {
  const recs = [];
  const cells = DEMO_RATIO_LAYOUT.cells;
  for (const key of Object.keys(cells)) {
    const id = cells[key];
    const p = key.split(',');
    const x = +p[0];
    const y = +p[1];
    const z = +p[2];
    if (demoLayoutCleared(x, y, z, id)) continue;
    if (demoLayoutWa13Out(x, y, z, id)) continue;
    const tree = demoLayoutTreeAt(x, z);
    if (tree && (id === DEMO_LAYOUT_LOG || id === DEMO_LAYOUT_LEAF)) {
      recs.push({x, y: y + demoLayoutGroundUp(tree.x, tree.z), z, id,
        part: id === DEMO_LAYOUT_LEAF ? 'canopy' : 'solid'});
      continue;
    }
    /* 台面替换: 对照台 y24 圆石盖草地; 坡道平地段(z71..75)圆石盖草地 */
    if (y === 24 && z === DEMO_LAYOUT_DECK_Z && x >= DEMO_LAYOUT_DECK_X0 && x <= DEMO_LAYOUT_DECK_X1) continue;
    if (y === 24 && x >= DEMO_LAYOUT_RAMP_X0 && x <= DEMO_LAYOUT_RAMP_X1 && z >= 71 && z <= DEMO_LAYOUT_RAMP_Z1) {
      continue;
    }
    recs.push({x, y, z, id,
      part: DEMO_LAYOUT_CROSS_IDS.indexOf(id) >= 0 ? 'cross' : 'solid'});
  }
  /* 素地形延展带(U9 §4.2 B-4): 裁片外 R=32 一圈; 北带 +3 台地
     (与坡顶同高), 其余平地; 台地草地顶 + 泥土下层 */
  const ac = DEMO_RATIO_LAYOUT.clip;
  const ar = DEMO_RATIO_CONST.apronR;
  const ax0 = ac.x0 - ar;
  const ax1 = ac.x1 + ar;
  const az0 = ac.z0 - ar;
  const az1 = ac.z1 + ar;
  for (let z = az0; z < az1; z++) {
    for (let x = ax0; x < ax1; x++) {
      if (x >= ac.x0 && x < ac.x1 && z >= ac.z0 && z < ac.z1) continue;
      const up = demoLayoutGroundUp(x, z);
      for (let y = 25; y < 25 + up - 1; y++) {
        recs.push({x, y, z, id: DEMO_LAYOUT_DIRT, part: 'solid', soil: 1});
      }
      recs.push({x, y: 24 + up, z, id: DEMO_LAYOUT_GRASS, part: 'solid', soil: 1});
    }
  }
  /* 草坡(U9 §4.2 B-1): 草地顶 + 泥土下层, 全裁片宽, 坡道两列让位 */
  for (let z = DEMO_LAYOUT_HILL_Z0; z < DEMO_LAYOUT_HILL_Z0 + 8; z++) {
    const up = DEMO_LAYOUT_HILL_DELTA[z - DEMO_LAYOUT_HILL_Z0];
    if (up === 0) continue;
    for (let x = DEMO_RATIO_LAYOUT.clip.x0; x < DEMO_RATIO_LAYOUT.clip.x1; x++) {
      if (x >= DEMO_LAYOUT_RAMP_X0 && x <= DEMO_LAYOUT_RAMP_X1) continue;
      for (let y = 25; y < 25 + up - 1; y++) {
        recs.push({x, y, z, id: DEMO_LAYOUT_DIRT, part: 'solid', soil: 1});
      }
      recs.push({x, y: 24 + up, z, id: DEMO_LAYOUT_GRASS, part: 'solid', soil: 1});
    }
  }
  /* 坡道(U9 §4.2 B-2): 表面圆石 + 泥土下层, z64..71 随高度表,
     z72..75 平地整块圆石 */
  for (let z = DEMO_LAYOUT_RAMP_Z0; z <= DEMO_LAYOUT_RAMP_Z1; z++) {
    const top = 24 + (z < DEMO_LAYOUT_HILL_Z0 + 8 ? DEMO_LAYOUT_HILL_DELTA[z - DEMO_LAYOUT_HILL_Z0] : 0);
    for (let x = DEMO_LAYOUT_RAMP_X0; x <= DEMO_LAYOUT_RAMP_X1; x++) {
      for (let y = 25; y < top; y++) {
        recs.push({x, y, z, id: DEMO_LAYOUT_DIRT, part: 'solid', soil: 1});
      }
      recs.push({x, y: top, z, id: DEMO_LAYOUT_COBBLE, part: 'solid', soil: 1});
    }
  }
  /* 对照台台面(U9 §4.2 B-3): z=85 十二格圆石, 与地面同高 */
  for (let x = DEMO_LAYOUT_DECK_X0; x <= DEMO_LAYOUT_DECK_X1; x++) {
    recs.push({x, y: 24, z: DEMO_LAYOUT_DECK_Z, id: DEMO_LAYOUT_COBBLE, part: 'solid'});
  }
  /* 九件展品(U9 §4.2 D; 档一做法 = 全部整块木板近似):
     形一 x66..68; 形二三件 x69..70 / x71..72 / x73..74 (2×2 格占地,
     2 格高, z85..86); 形三 x75..77 */
  const slab = (x, y, z) => recs.push({x, y, z, id: DEMO_LAYOUT_PLANK, part: 'exhibit'});
  for (let x = 66; x <= 68; x++) slab(x, 25, DEMO_LAYOUT_DECK_Z);
  for (let px = 69; px <= 74; px += 2) {
    for (let x = px; x <= px + 1; x++) {
      for (let y = 25; y <= 26; y++) slab(x, y, DEMO_LAYOUT_DECK_Z);
    }
  }
  for (let x = 75; x <= 77; x++) slab(x, 25, DEMO_LAYOUT_DECK_Z);
  return recs;
}

/* 档一发射(U9 §4.2 布局表原样) */
function demoLayoutEmitNow(emit) {
  for (const r of demoLayoutCollectNow()) emit(r.x, r.y, r.z, r.id, r.part);
}

/* 档二发射(档一 + 显式差异清单, U9 §5.6 + 表 REF):
   − 围栏 y26 整行 17 格(栅栏视觉高 1 格); 窗洞嵌玻璃板(part=pane);
   − 形一/形三展品格撤(半砖/栅栏柱档二做不出整格, 引擎留空气);
   + 细件槽 54: 檐板 32(y28 外圈下半砖) + 窗台 1(上半砖) +
     楼梯 6(坡道台阶位, 高台阶朝北) + 栅栏 15(y25, 直线段两横档) */
function demoLayoutEmitFineTier(emit) {
  const slotKeys = {};
  const stairsZ = [66, 68, 70];
  for (const z of stairsZ) {
    const top = 24 + DEMO_LAYOUT_HILL_DELTA[z - DEMO_LAYOUT_HILL_Z0];
    for (let x = DEMO_LAYOUT_RAMP_X0; x <= DEMO_LAYOUT_RAMP_X1; x++) {
      slotKeys[x + ',' + top + ',' + z] = true;
    }
  }
  for (let z = 75; z <= 89; z++) slotKeys[DEMO_LAYOUT_FENCE_X + ',25,' + z] = true;
  for (const r of demoLayoutCollectNow()) {
    if (r.x === DEMO_LAYOUT_FENCE_X && r.y === 26 && r.z >= DEMO_LAYOUT_FENCE_Z0 && r.z <= DEMO_LAYOUT_FENCE_Z1) {
      continue; /* 端柱改 1 格高 + 栅栏段 y26 移除 */
    }
    if (r.x === DEMO_LAYOUT_WIN.x && r.y === DEMO_LAYOUT_WIN.y && r.z === DEMO_LAYOUT_WIN.z) {
      emit(r.x, r.y, r.z, 68, 'pane'); /* 窗: 挖洞嵌现状玻璃板 */
      continue;
    }
    const key = r.x + ',' + r.y + ',' + r.z;
    if (slotKeys[key]) continue; /* 细件槽占位(同键同母 id) */
    if (r.part === 'exhibit' && r.y === 25 && r.z === DEMO_LAYOUT_DECK_Z &&
        ((r.x >= 66 && r.x <= 68) || (r.x >= 75 && r.x <= 77))) {
      continue; /* 形一/形三档二 = 半砖/栅栏柱, 引擎留空气 */
    }
    emit(r.x, r.y, r.z, r.id, r.part);
  }
  /* 檐板 32(表 REF 1): y28 沿屋顶外圈一圈([57..65]×[77..85] 环),
     下半砖, 母方块木板 */
  for (let x = DEMO_LAYOUT_ROOF.x0 - 1; x <= DEMO_LAYOUT_ROOF.x1 + 1; x++) {
    emit(x, 28, DEMO_LAYOUT_ROOF.z0 - 1, DEMO_LAYOUT_PLANK, 'fine', {kind: 'slab'});
    emit(x, 28, DEMO_LAYOUT_ROOF.z1 + 1, DEMO_LAYOUT_PLANK, 'fine', {kind: 'slab'});
  }
  for (let z = DEMO_LAYOUT_ROOF.z0; z <= DEMO_LAYOUT_ROOF.z1; z++) {
    emit(DEMO_LAYOUT_ROOF.x0 - 1, 28, z, DEMO_LAYOUT_PLANK, 'fine', {kind: 'slab'});
    emit(DEMO_LAYOUT_ROOF.x1 + 1, 28, z, DEMO_LAYOUT_PLANK, 'fine', {kind: 'slab'});
  }
  /* 窗台 1(表 REF 2): 窗洞正下方外侧格, 上半砖 */
  emit(DEMO_LAYOUT_SILL.x, DEMO_LAYOUT_SILL.y, DEMO_LAYOUT_SILL.z, DEMO_LAYOUT_PLANK, 'fine', {kind: 'slabTop'});
  /* 楼梯 6(表 REF 3): 坡道台阶位, 高台阶朝北 */
  for (const z of stairsZ) {
    const top = 24 + DEMO_LAYOUT_HILL_DELTA[z - DEMO_LAYOUT_HILL_Z0];
    for (let x = DEMO_LAYOUT_RAMP_X0; x <= DEMO_LAYOUT_RAMP_X1; x++) {
      emit(x, top, z, DEMO_LAYOUT_COBBLE, 'fine', {kind: 'stairs', facing: 'north'});
    }
  }
  /* 栅栏 15(表 REF 4): y25 直线段, 端头单侧连 */
  for (let z = 75; z <= 89; z++) {
    emit(DEMO_LAYOUT_FENCE_X, 25, z, DEMO_LAYOUT_PLANK, 'fine',
        {kind: 'fence', links: {n: z > 75, e: false, s: z < 89, w: false}});
  }
  /* 形一/形三 档二 = 下半砖/栅栏柱槽(U9 §4.2 D): 引擎留空气, 槽贴展品格 */
  for (let x = 66; x <= 68; x++) {
    emit(x, 25, DEMO_LAYOUT_DECK_Z, DEMO_LAYOUT_PLANK, 'fine', {kind: 'slab'});
  }
  for (let x = 75; x <= 77; x++) {
    emit(x, 25, DEMO_LAYOUT_DECK_Z, DEMO_LAYOUT_PLANK, 'fine', {kind: 'post'});
  }
}

/* 树冠圆化(U9 表 REF 6): 掩码 2× 展开, 凸角(两正交邻空/出界)削 1
   细格, 凹角(两正交邻实且洞触外)补 1 细格; 确定性; 包围盒不变。
   削格按扫描序成组(相邻候选为一组), 组内只削第一枚 — 尖角不塌。 */
function demoLayoutRoundLayer(mask) {
  const h = mask.length;
  const w = mask[0].length;
  const cell = (gz, gx) => gz >= 0 && gz < h && gx >= 0 && gx < w && mask[gz][gx] === 1;
  const open = (gz, gx) => !cell(gz - 1, gx) || !cell(gz + 1, gx) ||
    !cell(gz, gx - 1) || !cell(gz, gx + 1);
  const grid = [];
  const cand = [];
  for (let fz = 0; fz < 2 * h; fz++) {
    const row = [];
    for (let fx = 0; fx < 2 * w; fx++) {
      const gz = fz >> 1;
      const gx = fx >> 1;
      const dz = (fz % 2) ? 1 : -1;
      const dx = (fx % 2) ? 1 : -1;
      let v;
      if (mask[gz][gx] === 1) {
        v = 1;
        if (!cell(gz + dz, gx) && !cell(gz, gx + dx)) cand.push([fz, fx]);
      } else {
        v = (cell(gz + dz, gx) && cell(gz, gx + dx) && open(gz, gx)) ? 1 : 0;
      }
      row.push(v);
    }
    grid.push(row);
  }
  const cut = {};
  for (const [fz, fx] of cand) {
    if ((fz > 0 && cut[(fz - 1) + ',' + fx]) || (fx > 0 && cut[fz + ',' + (fx - 1)])) {
      continue; /* 同组已有削格, 这枚存活(包围盒不变) */
    }
    cut[fz + ',' + fx] = 1;
    grid[fz][fx] = 0;
  }
  return grid;
}

/* 档三发射(U9 §6.2 / §4.5): 实心整块保形上采样 2×2×2; 十字片/玻璃板
   按宿主 home 格发射(私有网格, 尺寸按米不变); 树冠细格圆化; 做精项
   整细格(檐板环 60 / 窗台 2 / 坡道草坡细格阶梯); 档三零细件槽。 */
function demoLayoutEmitSmall(emit) {
  const recs = demoLayoutCollectNow();
  /* 树冠按树×层分组圆化 */
  const layers = {};
  for (const r of recs) {
    if (r.part !== 'canopy') continue;
    const t = demoLayoutTreeAt(r.x, r.z);
    const key = t.x + ',' + t.z + ',' + r.y;
    (layers[key] = layers[key] || {t, y: r.y, cells: {}}).cells[r.x + ',' + r.z] = r;
  }
  const canopyFine = {};
  for (const key of Object.keys(layers)) {
    const layer = layers[key];
    const xs = [];
    const zs = [];
    for (const c of Object.keys(layer.cells)) {
      const p = c.split(',');
      xs.push(+p[0]);
      zs.push(+p[1]);
    }
    const x0 = Math.min.apply(null, xs);
    const z0 = Math.min.apply(null, zs);
    const w = Math.max.apply(null, xs) - x0 + 1;
    const h = Math.max.apply(null, zs) - z0 + 1;
    const mask = [];
    for (let gz = 0; gz < h; gz++) {
      const row = [];
      for (let gx = 0; gx < w; gx++) {
        row.push(layer.cells[(x0 + gx) + ',' + (z0 + gz)] ? 1 : 0);
      }
      mask.push(row);
    }
    const out = demoLayoutRoundLayer(mask);
    const w0 = demoLayoutFinePt(x0, layer.y, z0);
    for (let fz = 0; fz < 2 * h; fz++) {
      for (let fx = 0; fx < 2 * w; fx++) {
        if (!out[fz][fx]) continue;
        const wx = w0[0] + fx;
        const wz = w0[2] + fz;
        for (let j = 0; j < 2; j++) {
          const wy = w0[1] + j;
          canopyFine[wx + ',' + wy + ',' + wz] = DEMO_LAYOUT_LEAF;
        }
      }
    }
  }
  for (const r of recs) {
    if (r.part === 'canopy') continue; /* 已按圆化掩码发射 */
    if (r.part === 'cross') {
      /* 亚格件(§4.6): 一米十字私有网格, 档三引擎留空气 — 只发宿主格一次,
         不取整到细格(trap #21) */
      emit(r.x, r.y, r.z, r.id, 'cross');
      continue;
    }
    if (r.x === DEMO_LAYOUT_WIN.x && r.y === DEMO_LAYOUT_WIN.y && r.z === DEMO_LAYOUT_WIN.z) {
      emit(r.x, r.y, r.z, 68, 'pane'); /* 玻璃板按宿主格发射, 洞格留空气 */
      continue;
    }
    if (r.x === DEMO_LAYOUT_FENCE_X && r.y === 26 && r.z >= DEMO_LAYOUT_FENCE_Z0 && r.z <= DEMO_LAYOUT_FENCE_Z1) {
      continue; /* 围栏视觉高 1 格: y26 整行不进档三 */
    }
    const w = demoLayoutFinePt(r.x, r.y, r.z);
    const stair = r.soil && demoLayoutStairTop(r.z) < Infinity;
    for (let j = 0; j < 2; j++) {
      if (stair && w[1] + j > demoLayoutStairTop(r.z)) continue;
      for (let i = 0; i < 2; i++) {
        for (let k = 0; k < 2; k++) {
          /* 形一 x67/68 = 细格一层(半格高); 形三 x76/77 = 0.5 格粗柱;
             形二第三件 x73..74 削棱(每层 4×4 去四角) */
          if (r.part === 'exhibit' && r.y === 25 && r.z === DEMO_LAYOUT_DECK_Z) {
            if (r.x >= 67 && r.x <= 68 && j === 1) continue;
            if (r.x >= 76 && r.x <= 77 && (i === 1 || k === 1)) continue;
          }
          if (r.part === 'exhibit' &&
              ((r.x === 73 && i === 0) || (r.x === 74 && i === 1)) &&
              k === 0) {
            continue;
          }
          emit(w[0] + i, w[1] + j, w[2] + k, r.id, 'solid');
        }
      }
    }
  }
  for (const key of Object.keys(canopyFine)) {
    const p = key.split(',');
    emit(+p[0], +p[1], +p[2], canopyFine[key], 'canopy');
  }
  /* 檐板环 60(表 REF 1 档三): 屋顶细格盒外扩 1 细格的一圈, 1 细格宽 */
  const rsw = demoLayoutFinePt(DEMO_LAYOUT_ROOF.x0, 28, DEMO_LAYOUT_ROOF.z0);
  const rew = demoLayoutFinePt(DEMO_LAYOUT_ROOF.x1, 28, DEMO_LAYOUT_ROOF.z1);
  const rx0 = rsw[0];
  const rx1 = rew[0] + 1;
  const rz0 = rsw[2];
  const rz1 = rew[2] + 1;
  const fy = rsw[1];
  for (let fx = rx0 - 1; fx <= rx1 + 1; fx++) {
    emit(fx, fy, rz0 - 1, DEMO_LAYOUT_PLANK, 'solid');
    emit(fx, fy, rz1 + 1, DEMO_LAYOUT_PLANK, 'solid');
  }
  for (let fz = rz0; fz <= rz1; fz++) {
    emit(rx0 - 1, fy, fz, DEMO_LAYOUT_PLANK, 'solid');
    emit(rx1 + 1, fy, fz, DEMO_LAYOUT_PLANK, 'solid');
  }
  /* 窗台 2 细格(表 REF 2 档三): 窗下细格一层, 外挑 0.5 格厚 0.5 格 */
  const ssw = demoLayoutFinePt(DEMO_LAYOUT_SILL.x, DEMO_LAYOUT_SILL.y, DEMO_LAYOUT_SILL.z);
  emit(ssw[0], ssw[1], ssw[2], DEMO_LAYOUT_PLANK, 'solid');
  emit(ssw[0], ssw[1], ssw[2] + 1, DEMO_LAYOUT_PLANK, 'solid');
}

const DemoRatioLayout = {
  /* 一个发射器派生三档: tier ∈ 'now'|'fine'|'small'(其余按基线档)。
     emit(x, y, z, id, part[, meta]) 每格一次; 坐标域: now/fine = home
     整数格, small 实心 = 档三世界整数细格(十字片/玻璃板按宿主格)。 */
  build(tier, emit) {
    if (tier === 'small') {
      demoLayoutEmitSmall(emit);
    } else if (tier === 'fine') {
      demoLayoutEmitFineTier(emit);
    } else {
      demoLayoutEmitNow(emit); /* 'now' 与不可信档名一律基线档(trap #2 口径) */
    }
  },
  roundLayer: demoLayoutRoundLayer,
};
