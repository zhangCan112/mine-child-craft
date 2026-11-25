/* x9-probe.mjs — 触屏自动跳「门洞处误触发」(设计线 X9 / 设计稿 X26)核实探针
   --------------------------------------------------------------------------------------------
   口径(每个数字都带这条): 开发机 Node vm 实跑**真源码**, 非 iPad 实测。
   - 装具: 复用仓库既有 test/helpers/sized-world.js(默认 160², 与产线同路径;
     假 DOM 只经它的 fake-dom mkEl), 装载 index.html 同序引擎件 + 冒险系源码,
     再 build('home') 生成**真实出生小屋与环境 A 真门洞**(北门洞 x=61, z=78)。
   - 输入: 直写 physics 的输入面 touchMove / touchSprint(= js/input.js joyMove 的输出),
     不装载 input.js(与 test/voxel.test.js 同口径)。PLAYER.autoJump=true 模拟触屏
     (vm 域 IS_TOUCH=false)。摇杆推幅 m: 疾跑 = m 1.0 + touchSprint; 步行 = m < 0.92。
   - 「起跳」信号: physics(dt) 返回后 vel.y === PLAYER.jump(未按 Space → 只能来自
     自动跳分支)。
   - 修复实验(X9_FIX=A/B/C/D): 只在内存里给 js/voxel.js 源码串打补丁, 磁盘零改动。
   用法: node x9-probe.mjs <slice|signal|scan|fine|door|corner|gentle|detail|all>
         环境变量 X9_OUT=<utf8 文件> 另存输出; X9_FIX=A|B|C|D 套实验补丁。
   -------------------------------------------------------------------------------------------- */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WT = process.env.X9_WT || path.resolve(HERE, '..', '..', '..');
const req = createRequire(import.meta.url);
const {applyFix} = req('./fix-patch.cjs');
const FIX = process.env.X9_FIX || '';

if (FIX) { /* 内存补丁: 拦截装具对 js/voxel.js 的源码读取 */
  const orig = fs.readFileSync;
  fs.readFileSync = function (p, ...rest) {
    const r = orig.call(fs, p, ...rest);
    if (typeof p === 'string' && /[\\/]js[\\/]voxel\.js$/.test(p) && typeof r === 'string') return applyFix(r, FIX);
    return r;
  };
}

const OUT = process.env.X9_OUT ? [] : null;
function say(...a) {
  const s = a.join(' ');
  console.log(s);
  if (OUT) OUT.push(s);
}
process.on('exit', () => {
  if (OUT) fs.writeFileSync(process.env.X9_OUT, OUT.join('\n') + '\n', 'utf8');
});

say('== x9-probe == node ' + process.version + ' | mode=' + (process.argv[2] || 'signal') +
  ' | X9_FIX=' + (FIX || '(none=baseline)') + ' | worktree=' + WT);

/* ---------- 装具: 真 160² home 图 ---------- */
const {mkSizedWorld} = req(path.join(WT, 'test', 'helpers', 'sized-world.js'));
const t0 = Date.now();
const w = mkSizedWorld({size: 160});
w.run('var keys = {}; var touchMove = {x:0, y:0}; var touchSprint = false;');
w.build('home');
say('home build: ' + (Date.now() - t0) + ' ms | W/D/H=' + w.W + '/' + w.D + '/' + w.H +
  ' | typeof touchMove/keys/touchSprint=' + w.run('[typeof touchMove, typeof keys, typeof touchSprint].join("/")') +
  ' | IS_TOUCH=' + w.run('IS_TOUCH') + ' | PLAYER.autoJump(default)=' + w.run('PLAYER.autoJump'));
const BASE = w.run('({hx: PLAYER.hx, hz: PLAYER.hz, speed: PLAYER.speed, sprint: PLAYER.sprint, jump: PLAYER.jump, gravity: PLAYER.gravity, height: PLAYER.height, substep: PLAYER.substep})');
say('PLAYER(baseline, read in harness): ' + JSON.stringify(BASE));
const DOOR_IDS = w.run('({B_DOOR, B_DOOR_TOP, B_DOOR_OPEN, B_DOOR_TOP_OPEN, ADV_HUT, ADV_SPAWN, ADV_GROUND})');
say('door ids / hut consts: ' + JSON.stringify(DOOR_IDS));
const D0 = DOOR_IDS.ADV_HUT.z1; /* 门墙层 z∈[D0, D0+1) */
const GY = DOOR_IDS.ADV_GROUND + 1; /* 脚底 y(地表顶面 25) */

/* ---------- vm 域内驾驶 helper(整段场景在 vm 内跑完, 只回 JSON 摘要) ---------- */
w.run(String.raw`
(() => {
  const snap = (v) => JSON.parse(JSON.stringify(v));
  function reset(x, y, z, yawV) {
    pos.set(x, y, z); vel.set(0, 0, 0);
    onGround = true; flyMode = false; yaw = yawV; pitch = 0;
    touchMove.x = 0; touchMove.y = 0; touchSprint = false;
  }
  /* o: dt,x,y,z,yaw, a(joystick offset rad, 0 = camera forward), side(+1 right/-1 left), mag, sprint,
        dir(+1 toward -z EXIT / -1 toward +z ENTER; 0 = no pass test), wallZ0, doorX0, doorX1, maxFrames, tail, traj, stopOnJump */
  function drive(o) {
    const dt = o.dt, hx = PLAYER.hx, hz = PLAYER.hz, J = PLAYER.jump;
    reset(o.x, o.y, o.z, o.yaw);
    physics(dt); /* settle one frame */
    const jx = o.mag * Math.sin(o.a) * o.side, jy = -o.mag * Math.cos(o.a);
    touchMove.x = jx; touchMove.y = jy; touchSprint = !!o.sprint;
    const jumps = []; let air = null; let passed = !o.dir; let passF = -1;
    const traj = o.traj ? [] : null;
    let v0 = 0, maxY = pos.y, minY = pos.y, minZ = pos.z, maxZ = pos.z, i = 0, landEv = 0, maxG = pos.y;
    for (; i < o.maxFrames; i++) {
      worldEvents.land = false; /* the mode layer resets after consuming */
      physics(dt);
      if (i === 0) v0 = Math.hypot(vel.x, vel.z);
      const y = pos.y; if (y > maxY) maxY = y; if (y < minY) minY = y; if (onGround && y > maxG) maxG = y;
      if (pos.z < minZ) minZ = pos.z; if (pos.z > maxZ) maxZ = pos.z;
      if (worldEvents.land) landEv++;
      const fired = vel.y === J;
      if (fired) {
        air = {f: i, x: +pos.x.toFixed(4), y: +y.toFixed(4), z: +pos.z.toFixed(4),
          /* mis = counts as a doorway misfire: fired inside the neighbourhood box of the doorway and standing at doorway floor level
             (excludes genuine terrain step-climbs / falls after a wandering run leaves the area) */
          mis: !o.box || (Math.abs(pos.x - o.box[0]) <= o.box[2] && Math.abs(pos.z - o.box[1]) <= o.box[2] && Math.abs(y - o.y) < 1e-6),
          inWall: o.wallZ0 !== undefined && pos.z + hz > o.wallZ0 && pos.z - hz < o.wallZ0 + 1,
          atE: o.doorX1 !== undefined && Math.abs(pos.x - (o.doorX1 - hx)) < 2e-3,
          atW: o.doorX0 !== undefined && Math.abs(pos.x - (o.doorX0 + hx)) < 2e-3,
          peak: y, rise: null, airS: null, landF: -1, landEvt: false};
        jumps.push(air);
      }
      if (air) {
        if (y > air.peak) air.peak = y;
        /* the firing frame itself still ends grounded (Y settled before the autoJump line): landing = a later grounded frame */
        if (onGround && i > air.f) {
          air.landF = i; air.rise = +(air.peak - o.y).toFixed(4);
          air.airS = +((i - air.f - 1) * dt).toFixed(4); air.landEvt = !!worldEvents.land;
          air = null;
          if (o.stopOnJump) break;
        }
      }
      if (traj) {
        /* 帧末复算自动跳分支看到的三样东西(与产线同式): 有效前探距离 / 产线探测净空 / 受阻轴 */
        let mf = Math.max(-1, Math.min(1, -touchMove.y)), ms = Math.max(-1, Math.min(1, touchMove.x));
        let ux = -Math.sin(yaw) * mf + Math.cos(yaw) * ms, uz = -Math.cos(yaw) * mf + (-Math.sin(yaw)) * ms;
        const L = Math.hypot(ux, uz); if (L > 0) { ux /= L; uz /= L; }
        traj.push([i, +pos.x.toFixed(4), +y.toFixed(4), +pos.z.toFixed(4), fired ? 1 : 0, onGround ? 1 : 0, +vel.y.toFixed(3),
          +L.toFixed(3), +(0.45 / L).toFixed(3),
          !collides(pos.x + ux / L * 0.45, pos.y + 1.05, pos.z + uz / L * 0.45) ? 1 : 0,
          (ux !== 0 && vel.x === 0) ? 1 : 0, (uz !== 0 && vel.z === 0) ? 1 : 0]);
      }
      if (!passed && (o.dir > 0 ? (pos.z + hz < o.wallZ0) : (pos.z - hz > o.wallZ0 + 1)) &&
          pos.x > o.doorX0 && pos.x < o.doorX1) { passed = true; passF = i; }
      if (o.dir && passed && !air && i - passF >= o.tail) break;
      if (o.stopX !== undefined && pos.x - hx > o.stopX && !air) break; /* corner experiment: stop once the box is fully past the wall end */
    }
    touchMove.x = 0; touchMove.y = 0; touchSprint = false;
    if (air) { air.rise = +(air.peak - o.y).toFixed(4); air.airS = null; }
    return snap({frames: i + 1, v0: +v0.toFixed(3), jumps, passed, passF, maxG,
      end: {x: +pos.x.toFixed(3), y: +pos.y.toFixed(3), z: +pos.z.toFixed(3)}, minY, maxY, minZ: +minZ.toFixed(3), maxZ: +maxZ.toFixed(3), landEv, traj});
  }
  /* door close: each point = settle -> real advDoorTogglePlan (same args as place-kit tryDoorToggle) ->
     write (setBlockRaw; prod uses editBlock, physics only sees cell ids) -> run physics -> measure -> restore */
  function doorProbe(o) {
    const out = [];
    for (const p of o.points) {
      reset(p.x, o.y, p.z, 0);
      physics(o.dt);
      const p0 = {x: pos.x, y: pos.y, z: pos.z};
      const plan = advDoorTogglePlan(getBlock, o.lookId, pos, o.door[0], o.door[1], o.door[2]);
      const r = {e: p.e, z: p.z, ok: plan.ok, reason: plan.reason || '', overl: null, d1: null, dEnd: null,
        embedEnd: null, mv: null, yEnd: null};
      if (plan.ok) {
        for (const q of plan.writes) setBlockRaw(q.x, q.y, q.z, q.id);
        r.overl = collides(pos.x, pos.y, pos.z);
        physics(o.dt);
        r.d1 = {x: +(pos.x - p0.x).toFixed(4), y: +(pos.y - p0.y).toFixed(4), z: +(pos.z - p0.z).toFixed(4)};
        for (let i = 0; i < 90; i++) physics(o.dt);
        r.dEnd = {x: +(pos.x - p0.x).toFixed(4), y: +(pos.y - p0.y).toFixed(4), z: +(pos.z - p0.z).toFixed(4)};
        r.yEnd = +pos.y.toFixed(3);
        r.embedEnd = collides(pos.x, pos.y, pos.z);
        /* after the close, push the stick 30 frames toward the door side (-z): can the player still move? */
        touchMove.y = -1; const m0 = {x: pos.x, z: pos.z};
        for (let i = 0; i < 30; i++) physics(o.dt);
        touchMove.y = 0;
        r.mv = +Math.hypot(pos.x - m0.x, pos.z - m0.z).toFixed(4);
        for (const q of o.restore) setBlockRaw(q[0], q[1], q[2], q[3]);
      }
      out.push(r);
    }
    return snap(out);
  }
  globalThis.__x9 = {reset, drive, doorProbe};
  return 'ok';
})()
`);

/* ---------- 场景参数 ---------- */
const DEG = Math.PI / 180;
const YAW_EXIT = 0; /* 面北(-z) = 出门 */
const YAW_ENTER = Math.PI; /* 面南(+z) = 进门 */

function setPlayer(hx, speed, sprint, autoJump) {
  w.run('PLAYER.hx=' + hx + ';PLAYER.hz=' + hx + ';PLAYER.speed=' + speed + ';PLAYER.sprint=' + sprint +
    ';PLAYER.autoJump=' + !!autoJump);
}
const HX = {
  aligned: {label: 'hx=0.3(对齐值·集成分支现值)', hx: BASE.hx, speed: BASE.speed, sprint: BASE.sprint},
  pre: {label: 'hx=0.2(仅覆盖半宽, 速度用对齐值)', hx: 0.2, speed: BASE.speed, sprint: BASE.sprint},
  main: {label: 'hx=0.2 + 速度 5.0/8.5(main 现仓值全量)', hx: 0.2, speed: 5.0, sprint: 8.5},
};
/* 步态: 触屏摇杆推幅 m(input.js joyMove: touchMove 位移/半径, >1 归一; touchSprint = m>0.92 && dy<-0.6; 推幅不调制速度) */
const GAIT = {
  sprint: {mag: 1.0, sprint: true, label: 'sprint    '},
  fullWalk: {mag: 1.0, sprint: false, label: 'walk(m1.0)'},
  walk92: {mag: 0.92, sprint: false, label: 'walk(m.92)'},
  walk60: {mag: 0.60, sprint: false, label: 'walk(m.60)'},
  walk30: {mag: 0.30, sprint: false, label: 'walk(m.30)'},
};
const ANG5 = []; for (let a = 0; a <= 85; a += 5) ANG5.push(a);

const CELLS = w.cells(); /* 真图快照(宿主域 Buffer), 只读查地形 */
const cid = (x, y, z) => CELLS[(y * w.D + z) * w.W + x];
function cidLive(x, y, z) { return w.run('getBlock(' + x + ',' + y + ',' + z + ')'); }

function fillBox(x0, y0, z0, x1, y1, z1, id) {
  w.run('SceneKit.fill(' + [x0, y0, z0, x1, y1, z1, id].join(',') + ')');
}
function setDoor(x, st) {
  const lo = st === 'closed' ? DOOR_IDS.B_DOOR : st === 'open' ? DOOR_IDS.B_DOOR_OPEN : 0;
  const hi = st === 'closed' ? DOOR_IDS.B_DOOR_TOP : st === 'open' ? DOOR_IDS.B_DOOR_TOP_OPEN : 0;
  w.run('setBlockRaw(' + x + ',' + GY + ',' + D0 + ',' + lo + ');setBlockRaw(' + x + ',' + (GY + 1) + ',' + D0 + ',' + hi + ')');
}

/* 门洞变体(全部在真图上就地改几格, 用完还原) */
const V_BASE = {wallZ0: D0, y: GY};
const VARIANTS = {
  A1: Object.assign({}, V_BASE, {name: '1宽x2高 无门板 (=环境A真门洞)', doorX0: 61, doorX1: 62, cx: 61.5,
    apply() {}, restore() {}, gaits: ['sprint', 'fullWalk', 'walk92', 'walk60', 'walk30']}),
  A2: Object.assign({}, V_BASE, {name: '2宽x2高 无门板 (东格掏空)', doorX0: 61, doorX1: 63, cx: 62,
    apply() { fillBox(62, GY, D0, 62, GY + 1, D0, 0); },
    restore() { fillBox(62, GY, D0, 62, GY + 1, D0, 6); }, gaits: ['sprint', 'walk60']}),
  A3: Object.assign({}, V_BASE, {name: '1宽 门板关态(实心, 过不去)', doorX0: 61, doorX1: 62, cx: 61.5,
    apply() { setDoor(61, 'closed'); }, restore() { setDoor(61, 'none'); }, gaits: ['sprint', 'walk60']}),
  A4: Object.assign({}, V_BASE, {name: '1宽 门板开态(solid:false)', doorX0: 61, doorX1: 62, cx: 61.5,
    apply() { setDoor(61, 'open'); }, restore() { setDoor(61, 'none'); }, gaits: ['sprint', 'walk60']}),
  A5: Object.assign({}, V_BASE, {name: '2宽: 西格关态门板, 东格敞开 (有效门洞=东格)', doorX0: 62, doorX1: 63, cx: 62.5,
    apply() { fillBox(62, GY, D0, 62, GY + 1, D0, 0); setDoor(61, 'closed'); },
    restore() { fillBox(62, GY, D0, 62, GY + 1, D0, 6); setDoor(61, 'none'); }, gaits: ['sprint', 'walk60']}),
  A6: Object.assign({}, V_BASE, {name: '2宽: 双开门皆开态', doorX0: 61, doorX1: 63, cx: 62,
    apply() { fillBox(62, GY, D0, 62, GY + 1, D0, 0); setDoor(61, 'open'); setDoor(62, 'open'); },
    restore() { fillBox(62, GY, D0, 62, GY + 1, D0, 6); setDoor(61, 'none'); setDoor(62, 'none'); }, gaits: ['sprint', 'walk60']}),
};
/* F1(定义在 flat() 之后, 因为要用平地坐标): 野地独立墙(14 长 × 3 高)正中开 1 宽 × 2 高门洞 ——
   等价设计线探针的「无限长单层墙」模型, 用来按它的起步(瞄准门格中心、自 4 格外直线推进)对拍 30°/15° */

/* 起步位姿(世界坐标)。side = 摇杆横侧(+1 右/-1 左), 取法保证世界横向漂移朝东(+x) */
function startOf(st, dir, hx, V, aDeg) {
  const zIn = V.wallZ0 + 1 + hx; /* 盒面贴门墙内侧 */
  const zOut = V.wallZ0 - hx; /* 盒面贴门墙外侧 */
  const zm = V.wallZ0 + 0.5; /* 门墙层正中 */
  const E = {dir, side: dir > 0 ? 1 : -1}; /* 出门(面北): 摇杆右=+x; 进门(面南): 摇杆左=+x */
  const S = {
    wallface: {x: V.cx, z: dir > 0 ? zIn : zOut},
    away: dir > 0 ? {x: V.cx, z: V.wallZ0 + 3 + hx} : {x: V.cx, z: V.wallZ0 - 1.5},
    slidein: {x: V.cx - 2.0, z: dir > 0 ? zIn : zOut},
    slideinM: {x: V.cx + 1.5, z: dir > 0 ? zIn : zOut},
    doorC: {x: V.cx, z: zm},
    contact: {x: V.doorX1 - hx, z: zm},
    /* 设计线探针同款起步: 直线路径穿过门格中心, 自 4 格外推进(自西侧来、横向朝东) */
    aimC: {x: V.cx - 4 * Math.sin((aDeg || 0) * DEG), z: dir > 0 ? zm + 4 * Math.cos((aDeg || 0) * DEG) : zm - 4 * Math.cos((aDeg || 0) * DEG)},
  }[st];
  if (!S) throw new Error('未知起步 ' + st);
  if (st === 'slideinM') E.side = -E.side;
  return Object.assign({x: S.x, y: V.y, z: S.z}, E, {yaw: dir > 0 ? YAW_EXIT : YAW_ENTER});
}
const ST_LABEL = {wallface: '中线·贴墙起', away: '中线·远离起', slidein: '贴墙滑入', slideinM: '贴墙滑入·镜像', doorC: '门洞正中', contact: '门洞内擦框'};

function driveScenario(V, st, dir, aDeg, gait, fps, hk) {
  const P = HX[hk || 'aligned'];
  const g = typeof gait === 'string' ? GAIT[gait] : gait;
  const s = startOf(st, dir, P.hx, V, aDeg);
  return w.run('__x9.drive(' + JSON.stringify({
    dt: 1 / fps, x: s.x, y: s.y, z: s.z, yaw: s.yaw, a: aDeg * DEG, side: s.side,
    mag: g.mag, sprint: !!g.sprint, dir,
    wallZ0: V.wallZ0, doorX0: V.doorX0, doorX1: V.doorX1, maxFrames: fps * 15, tail: Math.round(fps * 0.75), box: [V.cx, V.wallZ0 + 0.5, 9.5],
  }) + ')');
}

/* 单次过门编码(门洞场景四周是平地、无真台阶 ⇒ 任何自动跳都是误跳): . 无跳 | J 误跳 1 次·撞顶(抬高≤0.3) | H 误跳 1 次·整跳 |
   数字[+] = 误跳次数(+ 表示其中含整跳) | x = 没过门 */
function codeOf(r) {
  const mis = r.jumps.filter((j) => j.mis);
  const n = mis.length;
  const full = mis.some((j) => j.rise === null || j.rise > 0.3); /* 未观测到落回(窗口末帧起跳)按整跳记 */
  let c = n === 0 ? '.' : n === 1 ? (full ? 'H' : 'J') : String(n) + (full ? '+' : '');
  if (r.passed === false && n === 0) c = 'x';
  return c;
}

/* ---------- slice ---------- */
function modeSlice() {
  say('-- slice: 门口地形(真图 home)。行=z 74..85, 列=x 56..66; 格=方块 id 的 16 进制, "."=空气, "*"=id≥16 --');
  for (const y of [24, 25, 26, 27, 28]) {
    say('y=' + y);
    for (let z = 74; z <= 85; z++) {
      let row = 'z' + String(z).padStart(3) + ' ';
      for (let x = 56; x <= 66; x++) { const id = cid(x, y, z); row += (id === 0 ? '.' : id < 16 ? id.toString(16) : '*') + ' '; }
      say(row);
    }
  }
  say('x 刻度:        ' + Array.from({length: 11}, (_, i) => String(56 + i).padStart(2)).join(' '));
  say('门口装饰格身份: (61,25,77)=' + w.run('BLOCKS[getBlock(61,25,77)] && BLOCKS[getBlock(61,25,77)].name + " solid=" + BLOCKS[getBlock(61,25,77)].solid') +
    ' | (62,26,78)=' + w.run('BLOCKS[getBlock(62,26,78)].name') + ' | (61,27,78)=' + w.run('BLOCKS[getBlock(61,27,78)].name') +
    ' | isSolid(62,26,78)=' + w.run('isSolid(getBlock(62,26,78))') + ' isSolid(61,27,78)=' + w.run('isSolid(getBlock(61,27,78))'));
}

/* ---------- 平地寻找(阳性对照 / 野地实验用): vm 域用真 isSolid ---------- */
let FLAT = null;
function flat() {
  if (FLAT) return FLAT;
  FLAT = w.run(String.raw`(() => {
    const needX = 16, needZ = 10;
    for (let z = 8; z < WORLD_D - 8 - needZ; z++) for (let x = 8; x < WORLD_W - 8 - needX; x++) {
      let ok = true;
      for (let dz = 0; dz < needZ && ok; dz++) for (let dx = 0; dx < needX; dx++) {
        if (!isSolid(getBlock(x + dx, 24, z + dz))) { ok = false; break; }
        for (let y = 25; y <= 28; y++) if (getBlock(x + dx, y, z + dz) !== 0) { ok = false; break; }
      }
      if (ok) return {x, z};
    }
    return null;
  })()`);
  return FLAT;
}
VARIANTS.F1 = (() => {
  const F = flat(); const wz = F.z + 5;
  return Object.assign({}, {name: 'field wall 14x3 with 1w x 2h doorway (= the design probe wall model)', doorX0: F.x + 7, doorX1: F.x + 8, cx: F.x + 7.5, wallZ0: wz, y: GY,
    apply() { fillBox(F.x + 1, GY, wz, F.x + 14, GY + 2, wz, 3); fillBox(F.x + 7, GY, wz, F.x + 7, GY + 1, wz, 0); },
    restore() { fillBox(F.x + 1, GY, wz, F.x + 14, GY + 2, wz, 0); },
    gaits: ['sprint', 'walk60'], sts: ['aimC', 'wallface', 'away', 'slidein', 'doorC', 'contact'], fineSts: ['aimC', 'wallface', 'doorC', 'contact', 'slidein']});
})();

/* ---------- signal: 紧反馈回路 ---------- */
function controls() {
  const res = [];
  const F = flat();
  if (!F) { say('CONTROL-FAIL: 找不到平地'); return [{name: 'flat-spot', pass: false, info: ''}]; }
  res.push({name: 'flat-spot found', pass: true, info: JSON.stringify(F)});
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  const dt = 1 / 60;
  const px = F.x + 7.5; const pz = F.z + 6.5; /* 面北(-z)直走 */
  /* 阴性对照: 平地直走 1 秒(不出已核平地矩形) */
  const neg = w.run('__x9.drive(' + JSON.stringify({dt, x: px, y: GY, z: pz, yaw: 0, a: 0, side: 1, mag: 0.6, dir: 0, maxFrames: 60, tail: 0}) + ')');
  const negTravel = neg.maxZ - neg.minZ;
  res.push({name: 'NEG flat-walk (autoJump on, 1s)', pass: neg.jumps.length === 0 && neg.maxY === GY && neg.minY === GY && neg.frames === 61 && negTravel > 4.2,
    info: 'jumps=' + neg.jumps.length + ' v0=' + neg.v0 + ' y=' + neg.minY + '..' + neg.maxY + ' frames=' + neg.frames + ' traveled=' + negTravel.toFixed(3)});
  const faceZ = F.z + 3; const hx = BASE.hx; /* 台阶块格 z=faceZ(跨 z∈[faceZ, faceZ+1)); 人物从南来贴其南面 z=faceZ+1 */
  const climbed = (r) => r.jumps.length >= 1 && r.jumps[0].z > faceZ + 1 && r.jumps[0].z < faceZ + 1 + hx + 0.12 && r.maxY >= GY + 0.99 && r.minZ < faceZ;
  const fj = (r) => r.jumps[0] ? 'firstJumpAt(x,z)=(' + r.jumps[0].x + ',' + r.jumps[0].z + ') rise=' + r.jumps[0].rise : 'firstJump=none';
  /* 阳性对照: 野外 1 格台阶前自动跳必须触发并攀上(直走 / 斜 45°) */
  fillBox(F.x + 4, GY, faceZ, F.x + 11, GY, faceZ, 3);
  const p1 = w.run('__x9.drive(' + JSON.stringify({dt, x: px, y: GY, z: pz, yaw: 0, a: 0, side: 1, mag: 0.6, dir: 0, maxFrames: 150, tail: 0}) + ')');
  res.push({name: 'POS 1-step climb straight (walk m=0.6)', pass: climbed(p1),
    info: 'jumps=' + p1.jumps.length + ' ' + fj(p1) + ' maxY=' + p1.maxY.toFixed(3) + ' minZ=' + p1.minZ + ' (step cell z=' + faceZ + ')'});
  const p1s = w.run('__x9.drive(' + JSON.stringify({dt, x: px, y: GY, z: pz, yaw: 0, a: 0, side: 1, mag: 1, sprint: true, dir: 0, maxFrames: 150, tail: 0}) + ')');
  res.push({name: 'POS 1-step climb straight (sprint m=1.0)', pass: climbed(p1s), info: 'jumps=' + p1s.jumps.length + ' ' + fj(p1s) + ' maxY=' + p1s.maxY.toFixed(3) + ' minZ=' + p1s.minZ});
  const p2 = w.run('__x9.drive(' + JSON.stringify({dt, x: F.x + 5.0, y: GY, z: pz, yaw: 0, a: 45 * DEG, side: 1, mag: 0.6, dir: 0, maxFrames: 200, tail: 0}) + ')');
  res.push({name: 'POS 1-step climb at 45deg (walk m=0.6)', pass: climbed(p2), info: 'jumps=' + p2.jumps.length + ' ' + fj(p2) + ' maxY=' + p2.maxY.toFixed(3) + ' minZ=' + p2.minZ});
  const p3 = w.run('__x9.drive(' + JSON.stringify({dt, x: px, y: GY, z: pz, yaw: 0, a: 0, side: 1, mag: 1, dir: 0, maxFrames: 150, tail: 0}) + ')');
  res.push({name: 'POS 1-step climb straight (walk m=1.0)', pass: climbed(p3), info: 'jumps=' + p3.jumps.length + ' ' + fj(p3) + ' maxY=' + p3.maxY.toFixed(3) + ' minZ=' + p3.minZ});
  /* 阴性对照 2: 2 格高墙前贴住不跳(既有单测口径, 满幅直走) */
  fillBox(F.x + 4, GY, faceZ, F.x + 11, GY + 1, faceZ, 3);
  const n2 = w.run('__x9.drive(' + JSON.stringify({dt, x: px, y: GY, z: pz, yaw: 0, a: 0, side: 1, mag: 1, dir: 0, maxFrames: 150, tail: 0}) + ')');
  res.push({name: 'NEG 2-high wall, straight, full stick (walk m=1.0)', pass: n2.jumps.length === 0 && n2.maxY === GY, info: 'jumps=' + n2.jumps.length + ' maxY=' + n2.maxY + ' minZ=' + n2.minZ});
  fillBox(F.x + 4, GY, faceZ, F.x + 11, GY + 1, faceZ, 0);
  return res;
}

function x9Canonical() {
  const V = VARIANTS.A1;
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  const out = [];
  for (const dir of [1, -1]) for (const st of ['slidein', 'wallface']) for (const g of ['sprint', 'walk60']) {
    out.push({st, dir: dir > 0 ? 'EXIT' : 'ENTER', g, r: driveScenario(V, st, dir, 30, g, 60, 'aligned')});
  }
  return out;
}

/* 票外同类①: 轻推摇杆直撞高墙(双重归一 → 有效前探距离 0.45/m 随推幅变小而变远) */
function gentleStick() {
  const F = flat();
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  const hx = BASE.hx;
  const ms = [0.1, 0.2, 0.25, 0.28, 0.3, 0.35, 0.4, 0.5, 0.6, 0.8, 0.92, 1.0];
  const rows = [];
  let a = 'hut 3-high wall (1 thick), straight   :';
  for (const m of ms) {
    const r = w.run('__x9.drive(' + JSON.stringify({dt: 1 / 60, x: 59.5, y: GY, z: +(D0 - hx - 1.0).toFixed(4), yaw: Math.PI, a: 0, side: 1, mag: m, sprint: false, dir: 0, maxFrames: 180, tail: 0}) + ')');
    a += '  m' + m.toFixed(2) + ':' + (r.jumps.length ? 'Jx' + r.jumps.length + '(rise ' + r.jumps[0].rise + ')' : '.');
  }
  rows.push(a);
  const wallZ = F.z + 3;
  fillBox(F.x + 4, GY, wallZ, F.x + 11, GY + 1, wallZ, 3); /* 2 高墙 */
  let b = 'field 2-high wall (1 thick), straight  :';
  for (const m of ms) {
    const r = w.run('__x9.drive(' + JSON.stringify({dt: 1 / 60, x: +(F.x + 7.5).toFixed(4), y: GY, z: +(wallZ + 1 + hx + 1.0).toFixed(4), yaw: 0, a: 0, side: 1, mag: m, sprint: false, dir: 0, maxFrames: 180, tail: 0}) + ')');
    b += '  m' + m.toFixed(2) + ':' + (r.jumps.length ? 'Jx' + r.jumps.length + '(rise ' + r.jumps[0].rise + ')' : '.');
  }
  fillBox(F.x + 4, GY, wallZ, F.x + 11, GY + 1, wallZ, 0);
  rows.push(b);
  return rows;
}

/* 票外同类②: 贴高墙端头斜走(探测点先于人物盒越过墙端) */
function cornerClass() {
  const F = flat();
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  const wallZ = F.z + 3; const endX = F.x + 10;
  fillBox(F.x + 4, GY, wallZ, F.x + 9, GY + 2, wallZ, 3); /* 6 长 3 高; 自由端 x = endX */
  const hx = BASE.hx; const rows = [];
  for (const g of ['walk60', 'sprint']) {
    const G = GAIT[g];
    const codes = [];
    for (const a of ANG5) {
      const r = w.run('__x9.drive(' + JSON.stringify({dt: 1 / 60, x: +(F.x + 8.5).toFixed(4), y: GY, z: +(wallZ + 1 + hx).toFixed(4), yaw: -Math.PI / 2,
        a: a * DEG, side: -1, mag: G.mag, sprint: G.sprint, dir: 0, maxFrames: 600, tail: 0, stopOnJump: true, stopX: endX + 0.6}) + ')');
      codes.push(a + ':' + (r.jumps.length ? 'J' + r.jumps.length + '(rise ' + r.jumps[0].rise + ')' : '.') + (r.frames >= 600 ? '!' : ''));
    }
    rows.push(GAIT[g].label + ' ' + codes.join(' ') + '   [wall z=' + wallZ + ', free end x=' + endX + ']');
  }
  fillBox(F.x + 4, GY, wallZ, F.x + 9, GY + 2, wallZ, 0);
  return rows;
}

function modeSignal() {
  const cs = controls();
  say('-- controls --');
  let ok = true;
  for (const c of cs) { say((c.pass ? 'PASS ' : 'FAIL ') + c.name + ' :: ' + c.info); if (!c.pass) ok = false; }
  if (!ok) { say('SIGNAL-INVALID: 对照不过, 回路无牙, 不下诊断'); process.exitCode = 2; return; }
  say('-- X9 canonical (A1 real doorway, hx=0.3 aligned, 60fps, angle 30deg) --');
  const xs = x9Canonical();
  let red = 0;
  for (const o of xs) {
    const mis = o.r.jumps.filter((j) => j.mis);
    if (mis.length) red++;
    say((mis.length ? 'RED  ' : 'GREEN') + ' ' + o.st.padEnd(8) + ' ' + o.dir + ' ' + GAIT[o.g].label + ' :: passed=' + o.r.passed + ' misfire=' + mis.length +
      (mis.length ? ' rise=' + mis[0].rise + ' airS=' + mis[0].airS + ' frame=' + mis[0].f + ' at(x,z)=(' + mis[0].x + ',' + mis[0].z + ') atEastFrame=' + mis[0].atE + ' landEvt=' + mis[0].landEvt : '') +
      ' v0=' + o.r.v0 + ' end=' + JSON.stringify(o.r.end));
  }
  say('-- desktop control (autoJump=false, A1, angles 0/15/30/45/60/75, gaits sprint+walk60) --');
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, false);
  let dj = 0; let dn = 0;
  for (const dir of [1, -1]) for (const st of ['slidein', 'wallface', 'away', 'doorC', 'contact']) for (const g of ['sprint', 'walk60']) for (const a of [0, 15, 30, 45, 60, 75]) {
    dj += driveScenario(VARIANTS.A1, st, dir, a, g, 60, 'aligned').jumps.length; dn++;
  }
  say((dj === 0 ? 'PASS ' : 'FAIL ') + 'NEG desktop autoJump=off :: runs=' + dn + ' jumps=' + dj);
  if (dj) ok = false;
  say('-- adjacent class 1 (out of ticket): gentle stick straight into a tall wall; Jx<count> = repeated auto-jumps --');
  for (const row of gentleStick()) say(row);
  say('-- adjacent class 2 (out of ticket): slide along a 3-high wall toward its free end; "!": did not reach the end in 10s --');
  for (const row of cornerClass()) say(row);
  say('VERDICT: controls=' + (ok ? 'OK' : 'BROKEN') + ' | X9 misfire runs=' + red + '/' + xs.length + ' => ' + (red ? 'RED (bug reproduced)' : 'GREEN (no misfire)'));
  process.exitCode = ok ? (red ? 10 : 0) : 2;
}

/* ---------- scan ---------- */
function modeScan(opt) {
  opt = Object.assign({variants: Object.keys(VARIANTS), hk: ['aligned', 'pre'], fpsList: [30, 60, 120], angles: ANG5}, opt || {});
  say('-- scan: codes @60fps (angle ' + opt.angles[0] + '..' + opt.angles[opt.angles.length - 1] + ' step ' + (opt.angles[1] - opt.angles[0]) + ') | thr = 首个误跳角 @30/60/120fps --');
  say('   codes: . 无误跳 | J 门洞内误跳·撞楣(抬高≤0.3) | H 门洞内误跳·整跳 | 数字=每次过门误跳次数 | o 门外另有自动跳 | x/j/h 小写=没过门');
  say('   angle row: ' + opt.angles.map((a) => String(a).padStart(3)).join(''));
  let totalMis = 0; let totalRuns = 0; let maxN = 0; let hops = 0; let other = 0; let stuck = 0; let totalJumps = 0; let multi = 0;
  const riseAll = []; const airAll = []; const bumpR = []; const bumpA = []; const fullR = []; const fullA = [];
  for (const vk of opt.variants) {
    const V = VARIANTS[vk];
    V.apply();
    say('[' + vk + '] ' + V.name + ' | 校验格值 y25/26/27 @x61=' + [cidLive(61, GY, D0), cidLive(61, GY + 1, D0), cidLive(61, GY + 2, D0)] +
      ' @x62=' + [cidLive(62, GY, D0), cidLive(62, GY + 1, D0), cidLive(62, GY + 2, D0)] + ' (门 id: 关 ' + DOOR_IDS.B_DOOR + '/' + DOOR_IDS.B_DOOR_TOP + ' · 开 ' + DOOR_IDS.B_DOOR_OPEN + '/' + DOOR_IDS.B_DOOR_TOP_OPEN + ')');
    const sts = V.sts || (vk === 'A3' ? ['wallface', 'away', 'slidein'] : ['wallface', 'away', 'slidein', 'slideinM', 'doorC', 'contact']);
    const dirs = vk === 'A3' ? [-1] : [1, -1];
    for (const hk of opt.hk) for (const st of sts) for (const dir of dirs) for (const g of V.gaits) {
      setPlayer(HX[hk].hx, HX[hk].speed, HX[hk].sprint, true);
      const codes = {}; const thr = {}; const rise = []; const air = []; const hopA = [];
      for (const fps of opt.fpsList) {
        codes[fps] = []; thr[fps] = null;
        for (let ai = 0; ai < opt.angles.length; ai++) {
          const r = driveScenario(V, st, dir, opt.angles[ai], g, fps, hk);
          const c = codeOf(r);
          codes[fps].push(c);
          totalRuns++;
          const mis = r.jumps.filter((j) => j.mis);
          if (mis.length) {
            totalMis++; totalJumps += mis.length; if (mis.length >= 2) multi++; if (thr[fps] === null) thr[fps] = opt.angles[ai];
            maxN = Math.max(maxN, mis.length);
            for (const j of mis) if (j.rise !== null && r.passed) {
              rise.push(j.rise); air.push(j.airS); riseAll.push(j.rise); airAll.push(j.airS);
              if (j.rise > 0.3) { hops++; fullR.push(j.rise); fullA.push(j.airS); } else { bumpR.push(j.rise); bumpA.push(j.airS); }
            }
            if (fps === 60 && mis.some((j) => j.rise > 0.3)) hopA.push(opt.angles[ai]);
          }
          if (r.jumps.length > mis.length) other++;
          if (r.passed === false) stuck++;
        }
      }
      const rng = (arr) => arr.length ? Math.min(...arr).toFixed(3) + '~' + Math.max(...arr).toFixed(3) : '-';
      say(vk + ' ' + st.padEnd(8) + ' ' + (dir > 0 ? 'EXIT ' : 'ENTER') + ' ' + GAIT[g].label + ' ' + hk.padEnd(7) +
        ' | ' + codes[60].map((c) => c.padStart(3)).join('') +
        ' | thr ' + opt.fpsList.map((f) => (thr[f] === null ? '-' : thr[f])).join('/') +
        ' | rise ' + rng(rise) + ' air ' + rng(air) + (hopA.length ? ' | hopAt=' + compress(hopA) : ''));
    }
    V.restore();
  }
  const all = (arr) => arr.length ? Math.min(...arr).toFixed(3) + '~' + Math.max(...arr).toFixed(3) : '-';
  say('SCAN-SUMMARY runs=' + totalRuns + ' runs-with-doorway-misfire=' + totalMis + ' totalMisfires=' + totalJumps + ' maxMisfiresPerPass=' + maxN + ' passesWith2plus=' + multi +
    ' | headBump: n=' + bumpR.length + ' rise=' + all(bumpR) + ' airS=' + all(bumpA) +
    ' | fullHop: n=' + fullR.length + ' rise=' + all(fullR) + ' airS=' + all(fullA) + ' | notPassed=' + stuck);
}

/* ---------- fine: 1° 步长门槛 ---------- */
function modeFine(vk, fps) {
  const V = VARIANTS[vk || 'A1']; fps = fps || 60;
  const angles = []; for (let a = 0; a <= 60; a++) angles.push(a);
  say('-- fine: ' + (vk || 'A1') + ' ' + V.name + ', 1° 步长, ' + fps + 'fps | thr = 首个误跳角 | misfireAngles = 出现门洞误跳的全部角度(连续段) | fullHopAt = 其中整跳的角度 | notPassed = 没过门的角度 --');
  for (const hk of ['aligned', 'pre', 'main']) {
    setPlayer(HX[hk].hx, HX[hk].speed, HX[hk].sprint, true);
    for (const st of (V.fineSts || ['wallface', 'away', 'slidein', 'doorC', 'contact'])) for (const dir of [1, -1]) for (const g of (V.gaits.length > 2 ? ['sprint', 'walk60', 'walk30'] : V.gaits)) {
      const hits = []; const hopAt = []; const notPassed = [];
      for (const a of angles) {
        const r = driveScenario(V, st, dir, a, g, fps, hk);
        const mis = r.jumps.filter((j) => j.mis);
        if (r.passed === false) notPassed.push(a);
        if (mis.length) { hits.push(a); if (mis[0].rise > 0.3) hopAt.push(a); }
      }
      say(hk.padEnd(7) + ' ' + st.padEnd(8) + ' ' + (dir > 0 ? 'EXIT ' : 'ENTER') + ' ' + GAIT[g].label +
        ' | thr=' + (hits.length ? hits[0] : '>60') + ' | misfireAngles=' + compress(hits) + (hopAt.length ? ' | fullHopAt=' + compress(hopAt) : '') +
        (notPassed.length ? ' | notPassed=' + compress(notPassed) : ''));
    }
  }
}
function compress(arr) {
  if (!arr.length) return '-';
  const out = []; let s = arr[0]; let p = arr[0];
  for (let i = 1; i <= arr.length; i++) {
    if (i < arr.length && arr[i] === p + 1) { p = arr[i]; continue; }
    out.push(s === p ? String(s) : s + '-' + p); if (i < arr.length) { s = p = arr[i]; }
  }
  return out.join(',');
}

/* ---------- door: 关门弹开 ---------- */
function modeDoor() {
  const dt = 1 / 60;
  const sweep = []; for (let d = -0.6; d <= 1.6001; d += 0.05) sweep.push(+d.toFixed(2));
  say('-- door-close: 1 宽门洞(x=61, z=' + D0 + ')放一扇开态门; 人物中线 x=61.5, 中心 z=' + D0 + '+d; 逐点关门 → 真实 advDoorTogglePlan → 物理 --');
  say('   d<0 门外(北) | 0<=d<1 中心在门格 | d>=1 门内(南); overl = 关门后人物盒与实心块重叠; dEnd = 90 帧后净位移');
  for (const hk of ['aligned', 'pre']) {
    setPlayer(HX[hk].hx, HX[hk].speed, HX[hk].sprint, true);
    setDoor(61, 'open');
    const pts = sweep.map((d) => ({e: d, x: 61.5, z: +(D0 + d).toFixed(4)}));
    const res = w.run('__x9.doorProbe(' + JSON.stringify({dt, y: GY, points: pts, lookId: DOOR_IDS.B_DOOR_OPEN, door: [61, GY, D0],
      restore: [[61, GY, D0, DOOR_IDS.B_DOOR_OPEN], [61, GY + 1, D0, DOOR_IDS.B_DOOR_TOP_OPEN]]}) + ')');
    setDoor(61, 'none');
    const occ = res.filter((r) => !r.ok);
    const pushed = res.filter((r) => r.ok && r.overl);
    const clean = res.filter((r) => r.ok && !r.overl);
    const bandN = pushed.filter((r) => r.e < 0); const bandS = pushed.filter((r) => r.e >= 1);
    const disp = [...new Set(pushed.map((r) => Math.abs(r.dEnd.x) + ',' + Math.abs(r.dEnd.y) + ',' + Math.abs(r.dEnd.z)))];
    say('[' + hk + '] ' + HX[hk].label);
    say('   拒关(occupied) d=[' + fmt(occ.map((r) => r.e)) + '] n=' + occ.length +
      ' | 弹出·北带 d=[' + fmt(bandN.map((r) => r.e)) + '] n=' + bandN.length +
      ' | 弹出·南带 d=[' + fmt(bandS.map((r) => r.e)) + '] n=' + bandS.length +
      ' | 关上不动 d=[' + fmt(clean.map((r) => r.e)) + '] n=' + clean.length);
    say('   弹出位移取值(|dx|,|dy|,|dz|): ' + disp.join(' ; ') + ' | 首帧位移=终位移(全部弹出点): ' + pushed.every((r) => same(r.d1, r.dEnd)) +
      ' | 90 帧后仍嵌门: ' + res.filter((r) => r.embedEnd).length);
    say('   明细(d, plan, overl, d1, dEnd, yEnd, 关门后推杆30帧位移):');
    for (const r of res) {
      if (r.e < -0.45 || (r.e > 0.02 && r.e < 0.98) || r.e > 1.4) continue;
      say('     d=' + r.e.toFixed(2).padStart(6) + (r.ok ? ' plan=ok' : ' plan=' + r.reason) + ' overl=' + (r.overl === null ? '-' : r.overl) +
        ' d1=' + js(r.d1) + ' dEnd=' + js(r.dEnd) + ' yEnd=' + r.yEnd + ' mv30=' + r.mv);
    }
  }
  say('-- door-close 横向: 2 宽门洞, 门在 x=61(开态待关), 人物在东格 z=' + (D0 + 0.5) + ', 中心 x=62+e --');
  for (const hk of ['aligned', 'pre']) {
    setPlayer(HX[hk].hx, HX[hk].speed, HX[hk].sprint, true);
    fillBox(62, GY, D0, 62, GY + 1, D0, 0); setDoor(61, 'open');
    const pts = []; for (let e = 0; e <= 0.6001; e += 0.05) pts.push({e: +e.toFixed(2), x: +(62 + e).toFixed(4), z: D0 + 0.5});
    const res = w.run('__x9.doorProbe(' + JSON.stringify({dt, y: GY, points: pts, lookId: DOOR_IDS.B_DOOR_OPEN, door: [61, GY, D0],
      restore: [[61, GY, D0, DOOR_IDS.B_DOOR_OPEN], [61, GY + 1, D0, DOOR_IDS.B_DOOR_TOP_OPEN]]}) + ')');
    setDoor(61, 'none'); fillBox(62, GY, D0, 62, GY + 1, D0, 6);
    const pushed = res.filter((r) => r.ok && r.overl);
    say('[' + hk + '] 弹出 e=[' + fmt(pushed.map((r) => r.e)) + '] n=' + pushed.length + ' | 位移取值(dx,dz): ' +
      [...new Set(pushed.map((r) => r.dEnd.x + ',' + r.dEnd.z))].join(' ; ') + ' | 不动 e=[' + fmt(res.filter((r) => r.ok && !r.overl).map((r) => r.e)) + ']');
  }
  say('-- door-close 无门楣(野地独立门): 同一兜底的「先上移」分支 --');
  const F = flat();
  if (F) {
    setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
    const x = F.x + 2; const z = F.z + 2;
    const lo = DOOR_IDS.B_DOOR_OPEN; const hi = DOOR_IDS.B_DOOR_TOP_OPEN;
    w.run('setBlockRaw(' + x + ',' + GY + ',' + z + ',' + lo + ');setBlockRaw(' + x + ',' + (GY + 1) + ',' + z + ',' + hi + ')');
    const pts = [-0.25, -0.2, -0.1, -0.01].map((e) => ({e, x: x + 0.5, z: +(z + e).toFixed(4)}));
    const res = w.run('__x9.doorProbe(' + JSON.stringify({dt, y: GY, points: pts, lookId: lo, door: [x, GY, z],
      restore: [[x, GY, z, lo], [x, GY + 1, z, hi]]}) + ')');
    w.run('setBlockRaw(' + x + ',' + GY + ',' + z + ',0);setBlockRaw(' + x + ',' + (GY + 1) + ',' + z + ',0)');
    for (const r of res) say('   独立门 e=' + r.e + ' plan=' + (r.ok ? 'ok' : r.reason) + ' overl=' + r.overl + ' d1=' + js(r.d1) + ' dEnd=' + js(r.dEnd) + ' yEnd=' + r.yEnd);
  }
  say('-- door-close 嵌门隐患(票外): 门(x=61, z=' + D0 + ')外紧邻格 z=' + (D0 - 1) + ' 立一列实心块, 人物 d=-0.10 --');
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  setDoor(61, 'open'); fillBox(61, GY, D0 - 1, 61, GY + 1, D0 - 1, 3);
  const r1 = w.run('__x9.doorProbe(' + JSON.stringify({dt, y: GY, points: [{e: -0.1, x: 61.5, z: +(D0 - 0.1).toFixed(4)}], lookId: DOOR_IDS.B_DOOR_OPEN, door: [61, GY, D0],
    restore: [[61, GY, D0, DOOR_IDS.B_DOOR_OPEN], [61, GY + 1, D0, DOOR_IDS.B_DOOR_TOP_OPEN]]}) + ')')[0];
  fillBox(61, GY, D0 - 1, 61, GY + 1, D0 - 1, 0); setDoor(61, 'none');
  say('   plan=' + (r1.ok ? 'ok' : r1.reason) + ' overl=' + r1.overl + ' d1=' + js(r1.d1) + ' dEnd=' + js(r1.dEnd) + ' embedEnd=' + r1.embedEnd + ' 推杆30帧位移=' + r1.mv);
}
function fmt(arr) { return arr.length ? Math.min(...arr).toFixed(2) + '..' + Math.max(...arr).toFixed(2) : '空'; }
function js(v) { return v ? '(' + v.x + ',' + v.y + ',' + v.z + ')' : '-'; }
function same(a, b) { return !!a && !!b && a.x === b.x && a.y === b.y && a.z === b.z; }

/* ---------- corner / gentle ---------- */
function modeCorner() {
  say('-- corner: 野地 6 长 × 3 高墙(行进方向上是自由端), 贴墙面朝端头斜走; 每项 = 角度: J次数(抬高); "!": 10 秒没走到端头 --');
  for (const row of cornerClass()) say(row);
}
function modeGentle() {
  say('-- gentle: 轻推摇杆直撞高墙 --');
  for (const row of gentleStick()) say(row);
}

/* ---------- detail ---------- */
function modeDetail() {
  const V = VARIANTS.A1;
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  const cases = [['slidein', 1, 30, 'walk60'], ['slidein', 1, 30, 'sprint'], ['slidein', -1, 30, 'walk60'], ['doorC', 1, 30, 'walk60'], ['doorC', 1, 45, 'walk60'], ['wallface', 1, 30, 'walk60']];
  say('-- detail: A1, hx=0.3, 60fps | 列: 帧 x y z 起跳? 贴地? vel.y | 摇杆幅 m | 有效前探距离 0.45/m | 产线探测净空? | x受阻? | z受阻? (起跳前 3 帧 .. 落回后 3 帧) --');
  for (const [st, dir, a, g] of cases) {
    const G = GAIT[g];
    const s = startOf(st, dir, BASE.hx, V);
    const r = w.run('__x9.drive(' + JSON.stringify({dt: 1 / 60, x: s.x, y: s.y, z: s.z, yaw: s.yaw, a: a * DEG, side: s.side,
      mag: G.mag, sprint: G.sprint, dir, wallZ0: V.wallZ0, doorX0: V.doorX0, doorX1: V.doorX1, maxFrames: 900, tail: 45, traj: true}) + ')');
    const mis = r.jumps.filter((j) => j.mis);
    say('case ' + st + ' ' + (dir > 0 ? 'EXIT' : 'ENTER') + ' a=' + a + ' ' + GAIT[g].label + ' start=(' + s.x + ',' + s.z + ') side=' + s.side +
      ' | passed=' + r.passed + ' passF=' + r.passF + ' jumps=' + JSON.stringify(r.jumps) + ' landEv=' + r.landEv);
    if (mis.length) {
      const j = mis[0];
      for (const t of r.traj) if (t[0] >= j.f - 3 && t[0] <= (j.landF < 0 ? j.f + 12 : j.landF + 3)) say('   ' + t.join('  '));
    }
  }
}

/* ---------- case: 单场景逐帧(variant setup dir angle gait hk fps) ---------- */
function modeCase(args) {
  const [vk, st, dir, a, g, hk, fps] = [args[0], args[1], +args[2], +args[3], args[4], args[5] || 'aligned', +(args[6] || 60)];
  const V = VARIANTS[vk]; const G = GAIT[g];
  V.apply();
  setPlayer(HX[hk].hx, HX[hk].speed, HX[hk].sprint, true);
  const s = startOf(st, dir, HX[hk].hx, V);
  const r = w.run('__x9.drive(' + JSON.stringify({dt: 1 / fps, x: s.x, y: s.y, z: s.z, yaw: s.yaw, a: a * DEG, side: s.side,
    mag: G.mag, sprint: G.sprint, dir, wallZ0: V.wallZ0, doorX0: V.doorX0, doorX1: V.doorX1, maxFrames: fps * 15, tail: Math.round(fps * 0.75), traj: true, box: [V.cx, V.wallZ0 + 0.5, 9.5]}) + ')');
  V.restore();
  say('case ' + [vk, st, dir, a, g, hk, fps + 'fps'].join(' ') + ' start=(' + s.x + ',' + s.z + ') side=' + s.side + ' | passed=' + r.passed + ' passF=' + r.passF + ' frames=' + r.frames +
    ' end=' + JSON.stringify(r.end) + ' | jumps=' + JSON.stringify(r.jumps));
  say('   cols: frame x y z fired grounded vel.y | m | dEff 0.45/m | prodProbeClear | xBlocked | zBlocked');
  const first = r.jumps[0];
  if (first) for (const t of r.traj) if (t[0] >= first.f - 3 && t[0] <= first.f + 14) say('   ' + t.join('  '));
}

/* ---------- climb: 真台阶攀爬回归矩阵(修复不得弄坏正经自动跳) ---------- */
function modeClimb() { climbMatrix(false); climbMatrix(true); }
function climbMatrix(ceiling) {
  const F = flat();
  const faceZ = F.z + 3; const hx = BASE.hx; /* step block cells: x F.x+4..F.x+11, z = faceZ (top at GY+1) */
  let total = 0; let ok = 0; const bad = []; let multi = 0;
  if (ceiling) fillBox(F.x + 1, GY + 3, F.z, F.x + 14, GY + 3, F.z + 8, 3); /* roof at GY+3 over the whole test area: headroom 3 at the lower level, 2 above the step */
  fillBox(F.x + 4, GY, F.z, F.x + 11, GY, faceZ, 3); /* 1-block step with a 4-deep top (a sprint jump covers ~3.7 blocks) */
  setPlayer(BASE.hx, BASE.speed, BASE.sprint, true);
  for (const fps of [30, 60, 120]) for (const g of Object.keys(GAIT)) for (const a of [0, 15, 30, 45, 60, 75, 85]) {
    const G = GAIT[g];
    const r = w.run('__x9.drive(' + JSON.stringify({dt: 1 / fps, x: a === 0 ? F.x + 7.5 : F.x + 5.5, y: GY, z: +(faceZ + 1 + hx).toFixed(4), yaw: 0,
      a: a * DEG, side: 1, mag: G.mag, sprint: G.sprint, dir: 0, maxFrames: fps * 2, tail: 0}) + ')');
    total++;
    const good = r.jumps.length >= 1 && r.maxG >= GY + 0.99;
    if (good) ok++; else bad.push(fps + 'fps/' + GAIT[g].label + '/' + a + 'deg(j=' + r.jumps.length + ',groundYmax=' + r.maxG.toFixed(2) + ')');
    if (r.jumps.length >= 2) multi++;
  }
  fillBox(F.x + 4, GY, F.z, F.x + 11, GY, faceZ, 0);
  if (ceiling) fillBox(F.x + 1, GY + 3, F.z, F.x + 14, GY + 3, F.z + 8, 0);
  say((ceiling ? 'CLIMB-CEILING (roof at y+3: headroom 3 -> 2 above the step) ' : 'CLIMB-OPENSKY ') + ok + '/' + total + ' climbed onto the 1-block step (fps 30/60/120 x stick 5 magnitudes x angle 0..85) | runs with 2+ jumps=' + multi +
    (bad.length ? ' | NOT climbed: ' + bad.join('; ') : ' | none missed'));
}

/* ---------- k1: 「斜进 1 格宽门洞不卡」数值自测的过门矩阵 ----------
   每个角度记一个 token: P<帧号> = 人物盒整体过门(帧号 = 过门那一帧) · x = 15 秒内没过门。
   自动跳开着跑(触屏口径), 所以基线的误跳会影响结果; 用它逐行对拍「基线 vs 补丁」= 修复有没有改变过门几何与用时。 */
function modeK1(vk) {
  const V = VARIANTS[vk || 'A1'];
  let runs = 0; let passed = 0;
  V.apply();
  for (const hk of ['aligned', 'pre']) for (const st of (V.sts || ['wallface', 'away', 'slidein', 'slideinM', 'doorC', 'contact'])) for (const dir of [1, -1]) for (const g of V.gaits) for (const fps of [30, 60, 120]) {
    setPlayer(HX[hk].hx, HX[hk].speed, HX[hk].sprint, true);
    const toks = [];
    for (const a of ANG5) {
      const r = driveScenario(V, st, dir, a, g, fps, hk);
      runs++; if (r.passed) passed++;
      toks.push(r.passed ? 'P' + r.passF : 'x');
    }
    say('K1 ' + vk + ' ' + st + ' ' + (dir > 0 ? 'EXIT' : 'ENTER') + ' ' + GAIT[g].label + ' ' + hk + ' ' + fps + 'fps | ' + toks.join(' '));
  }
  V.restore();
  say('K1-SUMMARY ' + vk + ' runs=' + runs + ' passed=' + passed + ' notPassed=' + (runs - passed) + ' | angles ' + ANG5.join(',') + ' | tokens: P<frame>=passed at frame, x=not passed within 15s');
}

/* ---------- main ---------- */
const mode = process.argv[2] || 'signal';
const T0 = Date.now();
if (mode === 'slice') modeSlice();
else if (mode === 'signal') modeSignal();
else if (mode === 'scan') modeScan();
else if (mode === 'fine') { const V = VARIANTS[process.argv[3] || 'A1']; V.apply(); modeFine(process.argv[3], +(process.argv[4] || 60)); V.restore(); }
else if (mode === 'door') modeDoor();
else if (mode === 'corner') modeCorner();
else if (mode === 'gentle') modeGentle();
else if (mode === 'detail') modeDetail();
else if (mode === 'case') modeCase(process.argv.slice(3));
else if (mode === 'climb') modeClimb();
else if (mode === 'k1') modeK1(process.argv[3]);
else if (mode === 'all') { modeSignal(); modeScan(); modeFine(); modeDoor(); modeDetail(); }
else throw new Error('未知 mode ' + mode);
say('== done in ' + ((Date.now() - T0) / 1000).toFixed(1) + ' s | exit=' + (process.exitCode || 0));
