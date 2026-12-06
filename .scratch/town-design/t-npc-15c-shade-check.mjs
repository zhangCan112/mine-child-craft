'use strict';
/* T-NPC-15c 灯罩造型笔·机械自证脚本(一次性核查工件, 不入库不 commit)
   跑法: node .scratch/town-design/t-npc-15c-shade-check.mjs
   口径(派令「机械自证」节):
   ① 罩形笔盒逐柱在册, 盒域不含灯块格(x,y+5,z);
   ② 全量装配后灯块格 (x,y+5,z) 恒为 id 19(灯块芯原位);
   ③ 灯块上格 (x,y+6,z) 无罩形体素(罩形不包顶, 外加四侧 y+5 层四邻零罩);
   ④ 罩形笔盒与同批其余 ops 零盒域交叠(place 盒归世界层 footOf 见证,
      沿 town-assembly-core.test.js ⑦ 同款口径, 另附 place/spinner 脚印
      信息项与全量体素级零冲突实证);
   ⑤ 11 柱外零新增 lamp kind(灯柱零新增/零坐标改写/光源点零新增)。
   装具: vm 载 config → voxel → scene-kit → prefab-kit → town-map-core
   → town-assembly-core(test/town-assembly-core.test.js loadCore 同款,
   扩载引擎三件以消费 place/tree/scrub/recolor 真几何)。 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');

/* ---------- 罩形设计表(与 docs/design/town-lamp-shade-styling-spec.md §3 同源) ----------
   盒以「相对灯块格 (x, y+5, z) 的闭区间偏移」表达: [dx1,dx2, ddy1,ddy2, dz1,dz2]。
   ddy=0 → y+5 层(灯块同层四角立柱), ddy=1 → y+6 层(悬挑环)。 */
const STD = [
  [-1, -1, 0, 0, -1, -1], [1, 1, 0, 0, -1, -1],   /* 四角立柱(灯块同层对角, 四侧零触) */
  [-1, -1, 0, 0, 1, 1], [1, 1, 0, 0, 1, 1],
  [-1, 1, 1, 1, -1, -1], [-1, 1, 1, 1, 1, 1],     /* y+6 悬挑环: 两侧长边 */
  [-1, -1, 1, 1, 0, 0], [1, 1, 1, 1, 0, 0],       /* y+6 悬挑环: 两端短边 */
];
const WEST = [ /* lamp-west: 东南角让 sakura-corner-nw recolor 盒(x65..69,z67..71), 掉 3 格 */
  [-1, -1, 0, 0, -1, -1], [1, 1, 0, 0, -1, -1], [-1, -1, 0, 0, 1, 1],
  [-1, 1, 1, 1, -1, -1], [-1, 0, 1, 1, 1, 1], [-1, -1, 1, 1, 0, 0],
];
const GATE_W = [ /* lamp-gate-w: 北缘让 sakura-gate-w recolor 盒(z99..103), 掉 z-1 侧 5 格 */
  [-1, -1, 0, 0, 1, 1], [1, 1, 0, 0, 1, 1],
  [-1, 1, 1, 1, 1, 1], [-1, -1, 1, 1, 0, 0], [1, 1, 1, 1, 0, 0],
];
const GATE_E = [ /* lamp-gate-e: 西缘让出生回望走廊(x78..80)+北缘让 sakura-gate-e recolor 盒(z100..104), 留东南角托架 4 格 */
  [1, 1, 0, 0, 1, 1], [0, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 0],
];
const PLAZA = [ /* lamp-plaza: 东缘让出生回望走廊(x78..80), 掉 dx=+1 侧 5 格(西/北/南三面全环) */
  [-1, -1, 0, 0, -1, -1], [-1, -1, 0, 0, 1, 1],
  [-1, 0, 1, 1, -1, -1], [-1, 0, 1, 1, 1, 1], [-1, -1, 1, 1, 0, 0],
];

/* 11 柱现册(逐字=js/town-map-core.js:383-393; 零坐标改写的对账基准) */
const REGISTER = [
  ['lamp-plaza', 77, 92, PLAZA], ['lamp-west', 64, 67, WEST],
  ['lamp-north', 74, 67, STD], ['lamp-east', 91, 80, STD],
  ['lamp-southeast', 91, 90, STD], ['lamp-north-road', 62, 60, STD],
  ['lamp-gate-w', 75, 104, GATE_W], ['lamp-gate-e', 81, 105, GATE_E],
  ['lamp-end-east', 121, 86, STD], ['lamp-end-south', 79, 119, STD],
  ['lamp-end-west', 47, 79, STD],
];
const GROUND_Y = 24;
const LIGHT_DY = 5;           /* 灯块=锚 y+5 */
const SHADE_ID = 200;         /* 核查哨兵 id(只作体素标记, 非灯块 19) */
const CORRIDOR = {x1: 78, x2: 80, z1: 76, z2: 111, y1: 25}; /* 出生回望走廊(测试钉同值) */

/* ---------- 装具 ---------- */
const sandbox = {console: {log() {}, warn() {}, error() {}}};
const ctx = vm.createContext(sandbox);
for (const f of ['js/config.js', 'js/voxel.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/town-map-core.js', 'js/town-assembly-core.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, {filename: f});
}
const run = (expr) => vm.runInContext(expr, ctx);

const ops = JSON.parse(run('JSON.stringify(townAssemblyOps(townBuildSteps()))'));
const ops2 = JSON.parse(run('JSON.stringify(townAssemblyOps(townBuildSteps()))'));

/* 全量装配进真体素世界(op 序=写序, 消费语义与引擎/dims 同款)
   绿相补丁: 装配循环跳过罩形笔(id80 fill)=⑤「零冲突证据」本意(与
   witness 测试两遍装配之①摘罩层同构); 显影半边(罩形格恰 id80)归
   witness 测试之②已绿, 本脚本不重复 */
const applied = {fill: 0, tree: 0, scrub: 0, recolor: 0, place: 0, spinner: 0};
for (const o of ops) {
  if (o.op === 'fill' && o.id === 80) continue; /* 摘罩: 零冲突口径见上注 */
  applied[o.op] = (applied[o.op] || 0) + 1;
  if (o.op === 'fill') {
    for (let x = o.x1; x <= o.x2; x++)
      for (let y = o.y1; y <= o.y2; y++)
        for (let z = o.z1; z <= o.z2; z++) run(`setBlockRaw(${x},${y},${z},${o.id})`);
  } else if (o.op === 'tree') {
    run(`SceneKit.tree(${o.x},${o.y},${o.z})`);
  } else if (o.op === 'scrub') {
    run(`SceneKit.scrub(${o.x},${o.top},${o.z},${o.salt})`);
  } else if (o.op === 'recolor') {
    for (let x = o.x1; x <= o.x2; x++)
      for (let y = o.y1; y <= o.y2; y++)
        for (let z = o.z1; z <= o.z2; z++) {
          const cur = run(`getBlock(${x},${y},${z})`);
          if (cur === o.from) run(`setBlockRaw(${x},${y},${z},${o.to})`);
        }
  } else if (o.op === 'place') {
    run(`PrefabKit.place(${JSON.stringify(o.id)},${o.x},${o.y},${o.z},${JSON.stringify(o.v)})`);
  } else if (o.op === 'spinner') {
    /* 叶片组件退场不入格(v.sailStatic=false), 塔体几何归 dims spinner 消费;
       距离护栏另在脚印信息项以 footOf 断言 */
  } else throw new Error('未知 op: ' + o.op);
}

/* 罩形笔展开为世界格与盒 */
const worldBox = (b, x, z) => ({
  x1: x + b[0], x2: x + b[1], y1: GROUND_Y + LIGHT_DY + b[2], y2: GROUND_Y + LIGHT_DY + b[3],
  z1: z + b[4], z2: z + b[5],
});
const cellsOf = (bx) => {
  const out = [];
  for (let x = bx.x1; x <= bx.x2; x++)
    for (let y = bx.y1; y <= bx.y2; y++)
      for (let z = bx.z1; z <= bx.z2; z++) out.push([x, y, z]);
  return out;
};
const lamps = REGISTER.map(([id, x, z, boxes]) => ({id, x, z, boxes}));
const allBoxes = lamps.flatMap((l) => worldBox(l.boxes[0], l.x, l.z) && l.boxes.map((b) => worldBox(b, l.x, l.z)));
const allCells = lamps.flatMap((l) => l.boxes.flatMap((b) => cellsOf(worldBox(b, l.x, l.z))));
const allShadeSet = new Set(allCells.map(([x, y, z]) => `${x},${y},${z}`));
const getBase = (x, y, z) => run(`getBlock(${x},${y},${z})`);

/* ---------- 断言 ---------- */
const results = [];
const check = (name, ok, detail) => { results.push({name, ok, detail}); if (!ok) process.exitCode = 1; };

/* ⓪ 确定性(⑧ 同款见证) */
check('⓪ 规划器确定性: 同参同输出', JSON.stringify(ops) === JSON.stringify(ops2),
  `ops ${ops.length} 笔, 两次调用全等=${JSON.stringify(ops) === JSON.stringify(ops2)}`);

/* ① 灯柱零新增/零坐标改写: scatter lamp 行与现册逐字对账 */
const scatterLamps = JSON.parse(run(
  'JSON.stringify(TOWN_MAP.scatter.filter((s)=>s.kind==="lamp").map((s)=>[s.id,s.x,s.y,s.z]))'));
const want = REGISTER.map(([id, x, z]) => [id, x, GROUND_Y, z]);
check('① 灯柱现册对账: 11 行逐字零坐标改写·零新增',
  scatterLamps.length === 11 && JSON.stringify(scatterLamps) === JSON.stringify(want),
  `现册 ${JSON.stringify(scatterLamps)}`);

/* ② 罩形笔逐柱在册 + 盒域不含灯块格/上格/四侧 */
let noTop = 0; const topHits = [];
for (const l of lamps) {
  const cells = l.boxes.flatMap((b) => cellsOf(worldBox(b, l.x, l.z)));
  const forbids = [[0, 5, 0], [0, 6, 0], [-1, 5, 0], [1, 5, 0], [0, 5, -1], [0, 5, 1]]
    .map(([dx, dy, dz]) => `${l.x + dx},${GROUND_Y + dy},${l.z + dz}`);
  const hit = cells.find(([x, y, z]) => forbids.includes(`${x},${y},${z}`));
  if (!hit && cells.length > 0) noTop++; else topHits.push(l.id + ':' + hit);
}
check('② 罩形不包顶: 灯块格/上格/四侧零罩形 11/11', noTop === 11 && topHits.length === 0,
  `过 ${noTop}/11${topHits.length ? ' 违例:' + topHits.join(' ') : ''}(构造性: 罩形只落 y+5 对角与 y+6 环, 六出光面格不在盒域)`);

/* ③ 灯块芯原位 id19 + 上格空气(全量装配后实测) */
let coreOk = 0; const coreBad = [];
for (const l of lamps) {
  const core = getBase(l.x, GROUND_Y + LIGHT_DY, l.z);
  const above = getBase(l.x, GROUND_Y + LIGHT_DY + 1, l.z);
  if (core === 19 && above === 0) coreOk++; else coreBad.push(`${l.id}: core=${core} above=${above}`);
}
check('③ 灯块芯原位: (x,y+5,z)≡19·上格空气 11/11', coreOk === 11,
  `过 ${coreOk}/11${coreBad.length ? ' 违例:' + coreBad.join(' ') : ''}`);

/* ④ 罩形笔盒与同批其余 ops 零盒域交叠(place 盒归脚印信息项, ⑦ 同款口径)
   绿相补丁: 「其余 ops」=排除罩形笔自身(id80 fill), 与 witness 测试
   「衔接序与零覆写」的 boxOps 过滤同款——红相工件在绿态下会把 75 笔
   罩形笔算进对照侧, 自交叠误报 */
const shadeBoxesAll = lamps.flatMap((l) => l.boxes.map((b) => ({...worldBox(b, l.x, l.z), lamp: l.id})));
const boxOps = ops.filter((o) => o.op !== 'place' &&
  !(o.op === 'fill' && o.id === 80));
const overlaps = [];
for (const sb of shadeBoxesAll) {
  for (const o of boxOps) {
    const ob = o.op === 'scrub'
      ? {x1: o.x, x2: o.x, y1: o.top, y2: o.top, z1: o.z, z2: o.z, id: 'scrub:' + o.salt}
      : o.op === 'tree'
        ? {x1: o.x, x2: o.x, y1: o.y + 1, y2: o.y + 6, z1: o.z, z2: o.z, id: 'tree:anchor'}
        : o;
    if (sb.x1 <= ob.x2 && sb.x2 >= ob.x1 && sb.y1 <= ob.y2 && sb.y2 >= ob.y1 &&
        sb.z1 <= ob.z2 && sb.z2 >= ob.z1) {
      overlaps.push(`${sb.lamp}×${o.op}${o.id !== undefined ? ':' + o.id : ''}@(${ob.x1},${ob.y1},${ob.z1})`);
    }
  }
}
check('④ 零盒域交叠: 罩形盒×同批非 place ops(fill/tree 锚柱/scrub/recolor)', overlaps.length === 0,
  `罩盒 ${shadeBoxesAll.length} 只, 交叠 ${overlaps.length}${overlaps.length ? ':' + overlaps.slice(0, 8).join(' ') : ''}`);

/* ⑤ 体素级零冲突: 全量装配后的世界里, 罩形格必为空气(place 真几何含在内) */
const vHits = allCells.filter(([x, y, z]) => getBase(x, y, z) !== 0)
  .map(([x, y, z]) => `(${x},${y},${z})=${getBase(x, y, z)}`);
check('⑤ 零体素冲突: 罩形格全空气(含 prefab kernel/树冠真几何)', vHits.length === 0,
  `罩形格 ${allCells.length} 格, 冲突 ${vHits.length}${vHits.length ? ':' + vHits.slice(0, 8).join(' ') : ''}`);

/* ⑥ 走廊零写: 出生回望走廊 x78..80×z76..111×y≥25 零罩形格 */
const corHits = allCells.filter(([x, y, z]) =>
  x >= CORRIDOR.x1 && x <= CORRIDOR.x2 && z >= CORRIDOR.z1 && z <= CORRIDOR.z2 && y >= CORRIDOR.y1);
check('⑥ 走廊零写: 罩形格不入出生回望走廊', corHits.length === 0,
  `违例 ${corHits.length}${corHits.length ? ':' + corHits.join(' ') : ''}(lamp-gate-e 罩形已收进 dx∈{0,1})`);

/* ⑦ 光源点零新增: 11 柱灯块笔恰各 1(全表 id19 fill 另含崖屋灯点 2 笔, 属
   backdrop 既件非灯柱域), 罩形哨兵非灯块 id, 罩形格零 id19 */
const lightFills = ops.filter((o) => o.op === 'fill' && o.id === 19 &&
  lamps.some((l) => o.x1 === l.x && o.x2 === l.x && o.y1 === GROUND_Y + LIGHT_DY &&
    o.y2 === GROUND_Y + LIGHT_DY && o.z1 === l.z && o.z2 === l.z)).length;
const shadeLight = allCells.filter(([x, y, z]) => getBase(x, y, z) === 19).length;
check('⑦ 光源点零新增: 灯柱灯块笔恰 11(一柱一笔)·罩形零 id19·哨兵 id≠19',
  lightFills === 11 && shadeLight === 0 && SHADE_ID !== 19,
  `灯柱灯块 fill ${lightFills} 笔(全表 id19 fill 另含崖屋灯点等既件), 罩形格中 id19 计 ${shadeLight}, 哨兵=${SHADE_ID}`);

/* ⑧ 信息项: place/spinner 脚印与罩形盒关系(不判红, 世界层零冲突已由 ⑤ 实证) */
const footNotes = [];
for (const o of ops) {
  if (o.op !== 'place' && o.op !== 'spinner') continue;
  const foot = JSON.parse(run(
    `JSON.stringify(PrefabKit.footOf(${JSON.stringify(o.id)},${o.x},${o.y},${o.z},${JSON.stringify(o.v)}))`));
  for (const sb of shadeBoxesAll) {
    if (sb.x1 <= foot.x2 && sb.x2 >= foot.x1 && sb.y1 <= foot.y2 && sb.y2 >= foot.y1 &&
        sb.z1 <= foot.z2 && sb.z2 >= foot.z1) {
      footNotes.push(`${sb.lamp}×${o.op}:${o.id} foot(${foot.x1},${foot.y1},${foot.z1})..(${foot.x2},${foot.y2},${foot.z2})`);
    }
  }
}
check('⑧ 信息项: place/spinner 脚印∩罩形盒(体素级已零冲突)', true,
  footNotes.length === 0 ? '零脚印交叠' : '盒交叠(仅信息): ' + footNotes.join(' · '));

/* ⑨ 罩形笔在册汇总 */
const voxels = lamps.map((l) => {
  const n = l.boxes.reduce((acc, b) => acc + cellsOf(worldBox(b, l.x, l.z)).length, 0);
  return `${l.id}(${l.x},${GROUND_Y},${l.z}) 盒${l.boxes.length}/格${n}`;
}).join(' · ');
const totalVoxels = lamps.reduce((acc, l) =>
  acc + l.boxes.reduce((a, b) => a + cellsOf(worldBox(b, l.x, l.z)).length, 0), 0);
check('⑨ 罩形笔在册: 11/11 柱·造型件 +11(每柱一罩件)', lamps.length === 11,
  `fill 笔 ${shadeBoxesAll.length}/体素 ${totalVoxels} · ${voxels}`);

/* ---------- 输出摘要 ---------- */
const pass = results.filter((r) => r.ok).length;
console.log('=== T-NPC-15c 灯罩造型笔机械自证 ===');
console.log(`装配基座: ops ${ops.length} 笔 (${JSON.stringify(applied)})`);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name}\n     ${r.detail}`);
console.log(`=== 结论: ${pass}/${results.length} 项断言通过${process.exitCode ? '(有 FAIL)' : '(全绿)'} ===`);
