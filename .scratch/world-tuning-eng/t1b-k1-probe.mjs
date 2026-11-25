/* t1b-k1-probe.mjs — T1b 自测 A.2:表 K-1「必进」格仿真(§4.4 动作脚本, 开发机 vm 实跑口径)
   --------------------------------------------------------------------------------------------
   装载方式与推幅模型**照 x9-probe.mjs 复用**(同口径, 不另起一套物理):
   - test/helpers/sized-world.js 真源码装具(160²), 按 index.html 同序装载;
   - build('home') 生成真实出生小屋与环境 A 真门洞 A1(北门洞 x=61, z=78, 1 宽 × 2 高, 无门板);
   - 输入直写 physics 读的 touchMove / touchSprint(不装载 input.js), PLAYER.autoJump 模拟触屏;
   - 推幅模型: 疾跑 = m 1.0 + touchSprint; 触屏步行 = 推幅 < 0.92(本探针用 0.8 八成 / 0.6 六成);
     推幅不调制速度(config.js F11)。
   本文件只新增: ①「卡住」判定(碰框后被挡满 PA_STUCK_SECONDS=1.0s 且未过门);
   ② 蹭框计时(从碰框到整体过门); ③ K1-c 两段式推杆(直推到停 → 不松前进补侧向);
   ④ 触屏推幅档(0.8 / 0.6)。
   判定口径(视觉规格 §4.4 可观察判据): 「卡住」= 碰上门框后停着不走满 1.0 秒且人物未整体过门
   (卡在门洞里出不来同样算); 「过门」= 人物盒整体到门另一侧且越过门墙层时中心在门洞 x 范围内;
   秒数从第一次碰上门框(盒进入门墙层带)那一刻起算, 走到门框的路程不计时。
   用法: node t1b-k1-probe.mjs cells|step
     cells = 表 K-1 必进格矩阵(桌面键鼠必做 + 触屏推幅仿真 + 30fps 抽查)
     step  = 在出生小屋周边扫一格高台阶(给清单 T9 阳性对照一个具体地标)
   环境变量 T1B_OUT=<utf8 文件> 另存输出。
   退出码: 0 = 必进格全部通过(无卡住、无未过门); 1 = 有卡住或未过门(先修后验); 2 = 装具问题。
   -------------------------------------------------------------------------------------------- */
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WT = process.env.T1B_WT || path.resolve(HERE, '..', '..'); /* worktree 根(.scratch/world-tuning-eng 上两层) */
const req = createRequire(import.meta.url);

const OUT = process.env.T1B_OUT ? [] : null;
function say(...a) {
  const s = a.join(' ');
  console.log(s);
  if (OUT) OUT.push(s);
}
process.on('exit', () => {
  if (OUT) fs.writeFileSync(process.env.T1B_OUT, OUT.join('\n') + '\n', 'utf8');
});

say('== t1b-k1-probe == node ' + process.version + ' | mode=' + (process.argv[2] || 'cells') + ' | worktree=' + WT);

/* ---------- 装具: 真 160² home 图(与 x9-probe 同款) ---------- */
const {mkSizedWorld} = req(path.join(WT, 'test', 'helpers', 'sized-world.js'));
const t0 = Date.now();
const w = mkSizedWorld({size: 160});
w.run('var keys = {}; var touchMove = {x: 0, y: 0}; var touchSprint = false;');
w.build('home');
say('home build: ' + (Date.now() - t0) + ' ms | W/D/H=' + w.W + '/' + w.D + '/' + w.H +
  ' | IS_TOUCH=' + w.run('IS_TOUCH') + ' | PLAYER.autoJump(default)=' + w.run('PLAYER.autoJump'));
const BASE = w.run('({hx: PLAYER.hx, hz: PLAYER.hz, speed: PLAYER.speed, sprint: PLAYER.sprint, jump: PLAYER.jump, gravity: PLAYER.gravity, flyVert: PLAYER.flyVert, fallCap: PLAYER.fallCap, modelScale: PLAYER.modelScale})');
say('PLAYER(装具实读): ' + JSON.stringify(BASE));
const GATE4_VM = (BASE.hx === 0.3 && BASE.modelScale === 0.9375 && BASE.speed === 4.317 && BASE.sprint === 5.612 &&
  BASE.jump === 8.6 && BASE.gravity === 26.0 && BASE.flyVert === 7.0 && BASE.fallCap === -30);
say('vm 侧数值对账(门槛 4 同款八项): ' + (GATE4_VM ? 'OK(与规格逐项一致)' : 'MISMATCH(!!)'));
const DOOR_IDS = w.run('({ADV_HUT: {x1: 61, x2: 62, z: 78}, ADV_GROUND: 24})');
const GY = w.run('ADV_GROUND + 1'); /* 脚底 y(地表顶面 25) */
const V = {name: 'A1(环境 A 真门洞)', wallZ0: 78, doorX0: 61, doorX1: 62, cx: 61.5};

/* ---------- vm 域内驾驶 helper(整段场景在 vm 内跑完, 只回 JSON 摘要) ---------- */
w.run(String.raw`
(() => {
  const snap = (v) => JSON.parse(JSON.stringify(v));
  function reset(x, y, z, yawV) {
    pos.set(x, y, z); vel.set(0, 0, 0);
    onGround = true; flyMode = false; yaw = yawV; pitch = 0;
    touchMove.x = 0; touchMove.y = 0; touchSprint = false;
  }
  /* o: dt,x,y,z,yaw, aDeg(摇杆偏角, 0=正前), side(+1 右/-1 左), mag, sprint, dir(+1 出门 -z / -1 进门 +z / 0 不判过门),
        wallZ0, doorX0, doorX1, maxFrames, stuckS(卡住判秒, 默认 1.0),
        k1c(+1/-1 = 停住后补侧向的世界横向朝向; 0 = 不是 K1-c) */
  function drive2(o) {
    const dt = o.dt, hx = PLAYER.hx, hz = PLAYER.hz, J = PLAYER.jump;
    const stuckFrames = Math.round((o.stuckS || 1.0) / dt);
    const stopFrames = Math.round(0.2 / dt); /* K1-c 第一段: 停稳 0.2s 即判「已停住」并进入补侧向 */
    reset(o.x, o.y, o.z, o.yaw);
    physics(dt); /* settle one frame */
    const rad = (o.aDeg || 0) * Math.PI / 180;
    function setInput(aR, mag) {
      touchMove.x = mag * Math.sin(aR) * o.side; touchMove.y = -mag * Math.cos(aR); touchSprint = !!o.sprint;
    }
    setInput(rad, o.mag);
    let contactF = -1, passed = !o.dir, passF = -1, p2F = -1, stoppedF = -1;
    let stuck = false, stuckAtF = -1, blockStreak = 0, misfires = 0;
    let i = 0;
    for (; i < o.maxFrames; i++) {
      worldEvents.land = false;
      physics(dt);
      const vh = Math.hypot(vel.x, vel.z);
      const inWall = pos.z + hz > o.wallZ0 && pos.z - hz < o.wallZ0 + 1;
      if (contactF < 0 && inWall) contactF = i;
      /* 门洞误跳(与 x9 同判据): 门洞四周 ±9.5 格、门洞地面高度上的任何自动跳 */
      if (vel.y === J && Math.abs(pos.x - 61.5) <= 9.5 && Math.abs(pos.z - (o.wallZ0 + 0.5)) <= 9.5 &&
          Math.abs(pos.y - o.y) < 1e-6) misfires++;
      /* 过门: 盒整体到另一侧 + 中心在门洞 x 范围内 */
      if (!passed && o.dir && (o.dir > 0 ? (pos.z + hz < o.wallZ0) : (pos.z - hz > o.wallZ0 + 1)) &&
          pos.x > o.doorX0 && pos.x < o.doorX1) { passed = true; passF = i; break; }
      /* 被挡: 推杆激活但水平速度归零 */
      if (!passed && vh < 0.02) {
        blockStreak++;
        if (stoppedF < 0) stoppedF = i;
        /* 非 K1-c: 卡满 stuckS 判卡住, 停; K1-c: 停稳 stopFrames 就进第二段(那段停住不算卡住) */
        if (o.k1c && blockStreak >= stopFrames && p2F < 0) {
          p2F = i; /* 第二段: 不松前进, 补朝门心的侧向(世界朝向 o.k1c: +1=朝+x)。合成对角输入(归一, 推幅不变);
             摇杆横侧符号 = 世界横向 × side 翻转(EXIT side=+1 同号, ENTER side=-1 反号——照 x9 同款映射)
             (stoppedF 保留首次停住帧, 供打印; 不在此重置) */
          const m = o.mag;
          const fx = m * Math.sin(rad) * o.side, fy = -m * Math.cos(rad);
          const flip = o.side > 0 ? 1 : -1;
          let vx = fx + 0.70710678 * o.k1c * flip, vy = fy;
          const L = Math.hypot(vx, vy) || 1; vx /= L; vy /= L;
          touchMove.x = vx * m; touchMove.y = vy * m;
          blockStreak = 0;
          continue;
        }
        if (!o.k1c && blockStreak >= stuckFrames) { stuck = true; stuckAtF = i; break; }
        if (o.k1c && p2F >= 0 && blockStreak >= stuckFrames) { stuck = true; stuckAtF = i; break; }
      } else {
        if (p2F < 0) { blockStreak = 0; stoppedF = -1; }
        else { blockStreak = 0; }
      }
    }
    touchMove.x = 0; touchMove.y = 0; touchSprint = false;
    return snap({frames: i + 1, passed, passF, contactF, p2F, stoppedF, stuck, stuckAtF, misfires,
      end: {x: +pos.x.toFixed(3), y: +pos.y.toFixed(3), z: +pos.z.toFixed(3)}});
  }
  /* 一格高台阶扫描: 给清单 T9 阳性对照找具体地标(出生小屋周边)。
     判实心用 vm 的 isSolid(物理权威)——BLOCKS[].solid 不是物理判据(木板/门板双轨, 照 x9 flat() 同款) */
  function scanSteps(x0, x1, z0, z1, g) {
    const out = [];
    const solidAt = (x, y, z) => isSolid(getBlock(x, y, z));
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      /* 台阶格: 脚面高度 g 上是实心、其上两格空; 且四邻至少一格是低地面(实心在 g-1、g 层空) */
      if (solidAt(x, g, z) && !solidAt(x, g + 1, z) && !solidAt(x, g + 2, z)) {
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dx, dz] of nb) {
          const x2 = x + dx, z2 = z + dz;
          if (solidAt(x2, g - 1, z2) && !solidAt(x2, g, z2) && !solidAt(x2, g + 1, z2)) {
            out.push({x, z, lowNb: {x: x2, z: z2}}); break;
          }
        }
      }
    }
    return snap(out);
  }
  globalThis.__t1b = {reset, drive2, scanSteps};
  return 'ok';
})()
`);

/* ---------- 场景常量(照 x9-probe) ---------- */
const YAW_EXIT = 0;          /* 面北(-z) = 出门 */
const YAW_ENTER = Math.PI;   /* 面南(+z) = 进门 */
function setPlayer(autoJump) {
  w.run('PLAYER.hx=' + BASE.hx + ';PLAYER.hz=' + BASE.hz + ';PLAYER.speed=' + BASE.speed +
    ';PLAYER.sprint=' + BASE.sprint + ';PLAYER.autoJump=' + !!autoJump);
}

/* 步态(推幅模型): 桌面 W = m1.0 步行; W+Shift = 疾跑; 触屏步行 = 八成 0.8 / 六成 0.6 */
const GAIT = {
  walk: {mag: 1.0, sprint: false, label: 'walk(m1.0·桌面W)'},
  sprint: {mag: 1.0, sprint: true, label: 'sprint(m1.0+W+Shift)'},
  touch80: {mag: 0.8, sprint: false, label: 'touch-walk(m0.8·八成)'},
  touch60: {mag: 0.6, sprint: false, label: 'touch-walk(m0.6·六成)'},
};

/* 起步位姿(表 K-1 / §4.4 动作脚本):
   K1-a 门中线上门外 2 格(出门向在屋内对称位); K1-b 穿门心斜线 4 格外(aimC 同款几何);
   K1-c 门中线偏 0.3 格(肩贴门框)门外 2 格。 */
const DEG = Math.PI / 180;
function startOf(kind, dir, aDeg) {
  const zm = V.wallZ0 + 0.5;
  if (kind === 'K1-a') return {x: V.cx, z: dir > 0 ? V.wallZ0 + 3 : V.wallZ0 - 2, yaw: dir > 0 ? YAW_EXIT : YAW_ENTER};
  if (kind === 'K1-b') { /* 与 x9 aimC 同式: 起步固定在门心西侧(cx - 4sinθ), 直线路径穿过门格中心,
       摇杆侧别 side=dir>0?+1:-1 保证横向漂移朝东(+x)——两个方向都从西侧起步向东收敛(照 x9-probe.mjs:243) */
    return {x: V.cx - 4 * Math.sin(aDeg * DEG), z: dir > 0 ? zm + 4 * Math.cos(aDeg * DEG) : zm - 4 * Math.cos(aDeg * DEG),
      yaw: dir > 0 ? YAW_EXIT : YAW_ENTER, side: dir > 0 ? 1 : -1};
  }
  if (kind === 'K1-c') return {x: V.cx, z: V.wallZ0 - 2, yaw: YAW_ENTER}; /* x 在跑时加偏 */
  throw new Error('未知 kind');
}

function runCell(id, o) {
  setPlayer(o.autoJump);
  const r = w.run('__t1b.drive2(' + JSON.stringify({
    dt: 1 / o.fps, x: o.x, y: GY, z: o.z, yaw: o.yaw, aDeg: o.aDeg || 0, side: o.side || 1,
    mag: o.mag, sprint: !!o.sprint, dir: o.dir, wallZ0: V.wallZ0, doorX0: V.doorX0, doorX1: V.doorX1,
    maxFrames: o.fps * 15, stuckS: 1.0, k1c: o.k1c || 0,
  }) + ')');
  const dt = 1 / o.fps;
  const contact = r.contactF >= 0;
  const brush = contact && r.passed && r.passF >= r.contactF ? +((r.passF - r.contactF) * dt).toFixed(3) : null;
  const fromContact = contact && r.passed ? +((r.passF - r.contactF) * dt).toFixed(3) : null;
  const p2 = r.p2F >= 0;
  const p2Slide = p2 && r.passed ? +((r.passF - r.p2F) * dt).toFixed(3) : null;
  const ok = r.passed && !r.stuck && (!p2 || (p2Slide !== null && p2Slide <= 1.0));
  const cls = r.stuck ? '卡住' : !r.passed ? '未过门' : p2 ? '贴框修正' : contact ? '蹭框滑入' : '直接进';
  say('CELL ' + id + ' | contact=' + (contact ? 'f' + r.contactF : '无') +
    (brush !== null ? ' 蹭框=' + brush + 's' : '') +
    (p2 ? ' 停住@f' + r.stoppedF + ' 补侧向@f' + r.p2F + ' 补后滑入=' + p2Slide + 's' : '') +
    (r.stuck ? ' 卡住@f' + r.stuckAtF : '') +
    ' misfire=' + r.misfires +
    ' end=' + JSON.stringify(r.end) +
    ' => ' + (ok ? 'PASS' : 'FAIL') + '(' + cls + ')');
  return {id, ok, cls, r};
}

function modeCells() {
  const results = [];
  const push = (x) => results.push(x);
  say('-- 表 K-1 必进格矩阵 | A1 真门洞 | hx=' + BASE.hx + '(对齐值) | 卡住线=1.0s | 秒数从碰框起 --');

  say('-- 组 0: 桌面键鼠(autoJump=false)·60fps --');
  for (const [gk, dir] of [['walk', -1], ['walk', 1], ['sprint', -1], ['sprint', 1]]) {
    const s = startOf('K1-a', dir, 0);
    push(runCell('K1-a ' + (dir > 0 ? 'EXIT' : 'ENTER') + ' ' + GAIT[gk].label,
      {autoJump: false, fps: 60, ...s, dir, ...GAIT[gk]}));
  }
  for (const a of [15, 30, 45]) {
    const s = startOf('K1-b', -1, a);
    for (const gk of ['walk', 'sprint']) {
      push(runCell('K1-b ' + a + '° ENTER ' + GAIT[gk].label,
        {autoJump: false, fps: 60, ...s, dir: -1, aDeg: a, ...GAIT[gk]}));
    }
  }
  { /* 45° 反向(出门向)抽查 —— 屋内起步, 照诊断件屋内惯例离墙 3 格起步(斜线仍过门心, d=3.0;
       d=4.0 的起步点嵌在小屋西墙里, 是装具伪影不是门框行为) */
    const t = 3.0;
    const s = {x: V.cx - t * Math.sin(45 * DEG), z: (V.wallZ0 + 0.5) + t * Math.cos(45 * DEG), yaw: YAW_EXIT, side: 1};
    for (const gk of ['walk', 'sprint']) {
      push(runCell('K1-b 45° EXIT ' + GAIT[gk].label + '(反向抽查, 屋内3格起)',
        {autoJump: false, fps: 60, ...s, dir: 1, aDeg: 45, ...GAIT[gk]}));
    }
  }
  for (const off of [-0.3, 0.3]) {
    for (const gk of ['walk', 'sprint']) {
      const s = startOf('K1-c', -1, 0);
      push(runCell('K1-c 偏' + (off < 0 ? '西' : '东') + '0.3 ENTER ' + GAIT[gk].label,
        {autoJump: false, fps: 60, ...s, x: s.x + off, dir: -1, side: -1, k1c: off < 0 ? 1 : -1, ...GAIT[gk]}));
    }
  }

  say('-- 组 1: 触屏推幅仿真(autoJump=true)·60fps -- K1-b 三档 × 八成/六成 --');
  for (const a of [15, 30, 45]) {
    const s = startOf('K1-b', -1, a);
    for (const gk of ['touch80', 'touch60']) {
      push(runCell('K1-b ' + a + '° ENTER ' + GAIT[gk].label,
        {autoJump: true, fps: 60, ...s, dir: -1, aDeg: a, ...GAIT[gk]}));
    }
  }
  { /* 触屏直进两组(满幅/六成) —— 对应清单 T1/T2 的仿真面 */
    for (const [gk, dir] of [['touch80', -1], ['touch60', -1], ['touch80', 1], ['touch60', 1]]) {
      const s = startOf('K1-a', dir, 0);
      push(runCell('K1-a ' + (dir > 0 ? 'EXIT' : 'ENTER') + ' ' + GAIT[gk].label,
        {autoJump: true, fps: 60, ...s, dir, ...GAIT[gk]}));
    }
  }

  say('-- 组 2: 帧率抽查(X28): 45° walk(0.8) @30fps --');
  {
    const s = startOf('K1-b', -1, 45);
    push(runCell('K1-b 45° ENTER touch-walk(m0.8) @30fps',
      {autoJump: true, fps: 30, ...s, dir: -1, aDeg: 45, ...GAIT.touch80}));
  }

  const fails = results.filter((x) => !x.ok);
  say('');
  say('== K-1 必进格结论: ' + (fails.length === 0 ? 'PASS(全部通过, 无卡住)' : 'FAIL(' + fails.length + ' 格未过: ' + fails.map((x) => x.id).join('; ') + ')') + ' ==');
  say('总格数=' + results.length + ' 过=' + (results.length - fails.length) + ' | 误跳(misfire)合计=' +
    results.reduce((a, x) => a + x.r.misfires, 0) + ' | 口径: 开发机 vm 实跑真源码, 非 iPad 实测');
  return fails.length === 0 ? 0 : 1;
}

function modeStep() {
  const steps = w.run('__t1b.scanSteps(8, 152, 8, 152, ' + GY + ')');
  say('全图一格高台阶(相对门洞 (61.5, ' + V.wallZ0 + ')): ' + steps.length + ' 处, 最近 12 处:');
  steps.sort((a, b) => (Math.abs(a.x - 61.5) + Math.abs(a.z - V.wallZ0)) - (Math.abs(b.x - 61.5) + Math.abs(b.z - V.wallZ0)));
  for (const s of steps.slice(0, 12)) {
    const d = Math.abs(s.x - 61.5) + Math.abs(s.z - V.wallZ0);
    say('  台阶格 (x' + s.x + ', z' + s.z + ') 低邻 (x' + s.lowNb.x + ', z' + s.lowNb.z + ') | 距门约 ' + d + ' 格');
  }
  return 0;
}

function modeHut() {
  /* 小屋内部切片: 找起步嵌入物。x 55..68, z 76..88; y=脚层(GY) 与 y=GY+1 */
  for (const y of [GY, GY + 1]) {
    say('-- 切片 y=' + y + ' (x 55..68 →, z 76..88 ↓) "#"=实心 "."=空气 --');
    for (let z = 76; z <= 88; z++) {
      let row = 'z' + String(z).padStart(3) + ' ';
      for (let x = 55; x <= 68; x++) {
        const id = w.run('getBlock(' + x + ',' + y + ',' + z + ')');
        row += (w.run('BLOCKS[' + id + '] && BLOCKS[' + id + '].solid') ? '#' : '.') + ' ';
      }
      say(row);
    }
    say('x 刻度:      ' + Array.from({length: 14}, (_, i) => String(55 + i).padStart(2)).join(' '));
  }
  say('-- 卡住起步点邻域方块名 (58..60, y 25..27, 80..82) --');
  for (let x = 58; x <= 60; x++) for (let y = 25; y <= 27; y++) for (let z = 80; z <= 82; z++) {
    const id = w.run('getBlock(' + x + ',' + y + ',' + z + ')');
    if (id !== 0) say('  (' + x + ',' + y + ',' + z + ') id=' + id + ' ' + w.run('BLOCKS[' + id + '] ? BLOCKS[' + id + '].name : "??"') + ' solid=' + w.run('BLOCKS[' + id + '] ? !!BLOCKS[' + id + '].solid : false'));
  }
  return 0;
}

const mode = process.argv[2] || 'cells';
let code;
if (mode === 'cells') code = modeCells();
else if (mode === 'step') code = modeStep();
else if (mode === 'hut') code = modeHut();
else { say('未知模式: ' + mode); code = 2; }
say('== done, exit=' + code + ' ==');
process.exit(code);
