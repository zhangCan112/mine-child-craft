'use strict';
/* 坦克驾驶核心 (js/tank-core.js) 单测 — node --test (零依赖)
   运行: node --test test/tank-core.test.js
   加载器: vm context 依次执行 config.js + voxel.js + tank-core.js,
   镜像浏览器 <script defer> 共享词法环境(与 voxel.test.js 同法);
   纯核心不读键盘, 输入以 input 数据传入, 无需 input.js 占位 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadTank() {
  const ctx = vm.createContext({console,
    location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
  for (const f of ['config.js', 'shape-core.js', 'voxel.js', 'tank-core.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, {filename: f});
  }
  vm.runInContext(`
    globalThis.__t = { TankCore, TANK, TANK_MODELS, getBlock, setBlockRaw, WORLD_W, WORLD_D, WORLD_H };
  `, ctx);
  return ctx.__t;
}

/* 石板平地: y 层铺 (x0,z0)~(x1,z1) */
function flatGround(t, y, x0, z0, x1, z1) {
  for (let x=x0; x<=x1; x++) for (let z=z0; z<=z1; z++) t.setBlockRaw(x, y, z, 3);
}
const DT = 1/60;
const IDLE = {forward: 0, steer: 0, lookYaw: null};

function grounded(t, x, z, yaw) { // 落地后的就绪坦克
  const T = t.TankCore.mkT(x, 11, z, yaw);
  for (let i=0; i<180 && !T.onGround; i++) t.TankCore.step(T, IDLE, DT);
  assert.ok(T.onGround, '应已落在平地上');
  return T;
}
function drive(t, T, input, sec) {
  for (let i=0; i<Math.round(sec/DT); i++) t.TankCore.step(T, input, DT);
}

/* ============ 前进 ============ */

test('前进: 沿车头加速, 不超极速, 松手前持续前进', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 64, 0);
  const z0 = T.z;
  for (let i=0; i<90; i++) t.TankCore.step(T, {forward: 1, steer: 0, lookYaw: null}, DT); // 1.5 秒全油门
  assert.ok(T.vel > 0, 'vel 应为正: ' + T.vel);
  assert.ok(T.vel <= t.TANK.speed + 1e-9, '不超过极速 speed=' + t.TANK.speed + ', 实测 ' + T.vel);
  assert.ok(T.z < z0 - 3, 'yaw=0 车头朝 -Z, z 应明显减小: ' + (T.z - z0));
  assert.ok(Math.abs(T.x - 64) < 0.5, 'x 基本不动: ' + T.x);
});

/* ============ 纵向: 倒车与滑行 ============ */

test('倒车: 极速受 reverse 限制, 方向为车尾(yaw=0 → +Z)', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 64, 0);
  const z0 = T.z;
  drive(t, T, {forward: -1, steer: 0, lookYaw: null}, 2);
  assert.ok(T.vel < 0, 'vel 应为负: ' + T.vel);
  assert.ok(T.vel >= -t.TANK.reverse - 1e-9, '倒车不超过 reverse=' + t.TANK.reverse + ', 实测 ' + T.vel);
  assert.ok(T.z > z0 + 2, 'yaw=0 倒车朝 +Z, z 应增大: ' + (T.z - z0));
});

test('滑行: 松油门后按摩擦衰减, 仍前进一小段(重量感)', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 70, 0);
  drive(t, T, {forward: 1, steer: 0, lookYaw: null}, 2); // 全速
  const vFull = T.vel;
  assert.ok(vFull > t.TANK.speed*0.9, '应已接近极速');
  drive(t, T, IDLE, 1); // 松油门 1 秒
  assert.ok(T.vel < vFull*0.05, '1 秒后应接近停住: ' + T.vel);
  assert.ok(T.vel >= 0, '滑行不反转让(不倒车)');
});

/* ============ 转向: aimYaw 单一权威 ============ */

test('鼠标方向: 车体以 turnRate 上限追踪 lookYaw, 最终对齐', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 64, 0);
  const aim = Math.PI; // 掉头
  let prevYaw = T.yaw;
  for (let i=0; i<240; i++) {
    t.TankCore.step(T, {forward: 0, steer: 0, lookYaw: aim}, DT);
    const d = t.TankCore.wrapAngle(T.yaw - prevYaw);
    assert.ok(Math.abs(d) <= t.TANK.turnRate*DT + 1e-9, '每帧转向不超过 turnRate·dt');
    prevYaw = T.yaw;
  }
  assert.ok(Math.abs(t.TankCore.wrapAngle(T.aimYaw - aim)) < 1e-9, 'aimYaw 采纳鼠标值');
  assert.ok(Math.abs(t.TankCore.wrapAngle(T.yaw - aim)) < 0.05, '4 秒后车体对齐目标方向');
});

test('追踪取最短方向: 目标 -π/2 时车体向负角旋转(原地差速转向)', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 64, 0);
  drive(t, T, {forward: 0, steer: 0, lookYaw: -Math.PI/2}, 0.5);
  assert.ok(T.yaw < 0, '应向负方向转: ' + T.yaw);
  assert.ok(T.vel === 0, '原地转向不产生车速');
});

test('A·D 集成: steer 以转向速率改写 aimYaw, 车体跟随(无鼠标也可转)', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 64, 0);
  drive(t, T, {forward: 0, steer: 1, lookYaw: null}, 1); // 按住 D 一秒
  assert.ok(T.aimYaw < -1.4, 'aimYaw 应累积约 -turnRate·1s=-1.9(D=右转, 与鼠标右移同号): ' + T.aimYaw);
  assert.ok(Math.abs(t.TankCore.wrapAngle(T.yaw - T.aimYaw)) < 0.1, '车体跟上 aimYaw');
});

/* ============ 碰撞: 撞墙 · 爬台阶 · 边缘 · 挤压 ============ */

test('撞墙刹停: 2 格高墙挡路, 车停墙前且车速归零', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  for (let x=50; x<=80; x++) {
    t.setBlockRaw(x, 11, 58, 3); t.setBlockRaw(x, 12, 58, 3);
  } // z=58 两格高墙
  const T = grounded(t, 64, 64, 0); // 朝 -Z 开向墙
  drive(t, T, {forward: 1, steer: 0, lookYaw: null}, 3);
  assert.ok(T.z > 59 && T.z < 60.5, '应停在墙前(z≈59.95): ' + T.z);
  assert.ok(Math.abs(T.vel) < 0.6, '撞墙后车速应接近 0: ' + T.vel);
});

test('履带爬台阶: 1 格高平台直接爬上, 在平台上继续前进', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 20, 80, 80); // 低层地板 z=20..80
  for (let z=40; z<=58; z++) for (let x=50; x<=80; x++) t.setBlockRaw(x, 11, z, 3); // z=40..58 一格高平台
  const T = grounded(t, 64, 64, 0);
  drive(t, T, {forward: 1, steer: 0, lookYaw: null}, 3);
  assert.ok(Math.abs(T.y - 12) < 0.2, '应爬上平台(y=12): y=' + T.y);
  assert.ok(T.z < 57 && T.z > 40, '应在平台上前进: z=' + T.z);
  assert.ok(T.vel > 3, '爬平台不刹停: vel=' + T.vel);
});

test('世界边缘: 隐形墙拦住, 不越出世界边界', () => {
  const t = loadTank();
  flatGround(t, 10, 30, 30, t.WORLD_W - 10, t.WORLD_D - 10);
  const T = grounded(t, 64, 64, 0);
  drive(t, T, {forward: 1, steer: 0, lookYaw: -Math.PI/2}, 14); // 朝 +X 全速开 14 秒(世界扩容 160 后 12s 到不了墙)
  assert.ok(T.x <= t.WORLD_W - t.TANK.hw + 0.01, 'x 不越界: ' + T.x + ' ≤ ' + (t.WORLD_W - t.TANK.hw));
  assert.ok(T.x > t.WORLD_W - 3, '确实开到了边缘');
});

/* ============ 最近车距门控(提示/上车共用) ============ */

test('nearest: 半径内返回最近的车, 半径外与空列表返回 null', () => {
  const t = loadTank();
  const a = t.TankCore.mkT(60, 11, 60, 0);
  const b = t.TankCore.mkT(63, 11, 63, 0);
  assert.strictEqual(t.TankCore.nearest([a, b], 64, 64, t.TANK.promptR), b, '返回最近的一辆');
  assert.strictEqual(t.TankCore.nearest([a], 64, 64, t.TANK.promptR), null, '超出 promptR → null(不提示)');
  assert.strictEqual(t.TankCore.nearest([a, b], 64, 64, t.TANK.enterR), b, 'enterR 内可上车');
  assert.strictEqual(t.TankCore.nearest([], 64, 64, 5), null, '无车 → null');
});

test('TANK 参数表: promptR/enterR 齐备且 enterR ≥ promptR(方案 §3 距离门控)', () => {
  const t = loadTank();
  assert.ok(t.TANK.promptR > 0, 'promptR 存在且为正');
  assert.ok(t.TANK.enterR >= t.TANK.promptR, '上车半径不小于提示半径');
  assert.ok(t.TANK.reload <= 1.25, '装填 ≤ 1.25 秒(用户要求较初版 2.5 缩短一半)');
});

test('挤压兜底: 嵌入方块时向上弹出', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  t.setBlockRaw(64, 11, 64, 3); // 落脚点正中一块石头
  const T = t.TankCore.mkT(64, 11, 64, 0); // 与之重叠
  drive(t, T, IDLE, 1);
  assert.ok(!t.TankCore.boxCollides(T.x, T.y, T.z), '一秒内应弹出嵌入方块: y=' + T.y);
});

/* ============ 二期: 装填 · 炮弹 · 爆炸 ============ */

test('爆炸保护: keep 谓词命中的方块分毫不动, 其余照炸照计数', () => {
  const t = loadTank();
  for (let x=50; x<=80; x++) for (let z=50; z<=80; z++) t.setBlockRaw(x, 10, z, 3); // 地板(要保护)
  for (let x=62; x<=66; x++) for (let y=13; y<=14; y++) t.setBlockRaw(x, y, 55, 3); // 高台石堆(不保护)
  const keep = (id, bx, by) => by <= 10; // 只保护地板层
  const res = t.TankCore.explode(64, 12.5, 54, t.setBlockRaw, keep);
  assert.notStrictEqual(t.getBlock(64, 10, 54), 0, '爆心正下方的受保护地板完好');
  assert.strictEqual(t.getBlock(64, 13, 55), 0, '高台石堆照炸: ' + JSON.stringify(res));
  assert.ok(res.removed >= 3, '只计入真被炸掉的: ' + res.removed);
  assert.ok(!res.counts[3] || res.counts[3] < 30, '受保护层不计入破坏数');
});

test('装填冷却: 开炮后 cool>0 随帧递减, 归零前不能再开', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const T = grounded(t, 64, 64, 0);
  T.cool = t.TANK.reload; // 模拟刚开过一炮
  drive(t, T, IDLE, t.TANK.reload - 0.05);
  assert.ok(T.cool > 0, '还差 0.05 秒, 仍在装填: ' + T.cool);
  drive(t, T, IDLE, 0.1);
  assert.strictEqual(T.cool, 0, '装填完毕归零');
});

test('炮弹: 受轻度重力, 命中方块即停(S.hit); 无阻挡则超程自毁', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  for (let x=60; x<=68; x++) for (let y=11; y<=14; y++) t.setBlockRaw(x, y, 55, 3); // 9 格外靶墙
  const S = t.TankCore.mkShell(64, 13, 64, 0, 0, -t.TANK.shellSpeed);
  for (let i=0; i<Math.round(1.5/DT) && !S.dead; i++) t.TankCore.shellStep(S, DT);
  assert.ok(S.dead, '应已终止');
  assert.ok(S.hit && S.hit.z === 55, '命中靶墙所在格: ' + JSON.stringify(S.hit));
  assert.ok(S.y < 13, '飞行中受重力下坠: ' + S.y);

  const S2 = t.TankCore.mkShell(10, 20, 10, 0, 10, 0); // 空旷处垂直上抛, 无遮挡
  for (let i=0; i<Math.round(t.TANK.shellLife/DT)+10 && !S2.dead; i++) t.TankCore.shellStep(S2, DT);
  assert.ok(S2.dead && !S2.hit, '超程(life 耗尽)自毁, 无命中');
});

test('炮弹障碍: 注入的 extraSolid 谓词命中即停(怪物身体挡炮弹, 停在接触点)', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const body = (x, y, z) => Math.abs(x - 64) < 0.9 && Math.abs(z - 55) < 0.9 && // 站在 z=55 的"怪物身体"
    y > 11.5 && y < 14;
  const S = t.TankCore.mkShell(64, 13, 64, 0, 0, -t.TANK.shellSpeed);
  for (let i=0; i<Math.round(1.5/DT) && !S.dead; i++) t.TankCore.shellStep(S, DT, body);
  assert.ok(S.dead, '应已终止');
  assert.ok(S.hit && S.hit.z === 55, '停在怪物所在格(接触点引爆): ' + JSON.stringify(S.hit));
  assert.ok(Math.abs(S.z - 55) < 0.7, '炮弹停在接触点附近: ' + S.z);
});

test('爆炸: 球形破坏随距离衰减, 按方块 id 分桶计数, 半径外完好, 结果确定', () => {
  const t = loadTank();
  const TARGET = 16; // 靶=红羊毛(什么算靶由调用方判定)
  function build() {
    for (let x=50; x<=80; x++) for (let z=50; z<=80; z++) t.setBlockRaw(x, 10, z, 3); // 地板
    for (let x=58; x<=72; x++) for (let y=11; y<=13; y++) t.setBlockRaw(x, y, 55, TARGET); // 靶墙
  }
  build();
  let edits = 0;
  const edit = (x, y, z, id) => {
    edits++; t.setBlockRaw(x, y, z, id);
  };
  const r1 = t.TankCore.explode(64, 12, 54, edit);
  /* T-W12 裁决: 下限 10 是旧恒毁时代的「全毁」副产品(默认 shellR 2.2 球内
     恰 10 实心格全毁压线过); 修后衰减曲线生效, 设计期望毁数 ≈6.1、实测 7
     — 成片破坏意图以保守下限 5 锁(实心格过半)。 */
  assert.ok(r1.removed >= 5, '爆心成片破坏(含地板弹坑): ' + r1.removed);
  assert.ok(r1.counts[TARGET] >= 5, '靶方块按 id 计入 counts: ' + r1.counts[TARGET]);
  assert.ok(edits === r1.removed, '全部破坏经注入的 edit 管线(浏览器侧=markDirty)');
  assert.notStrictEqual(t.getBlock(72, 11, 55), 0, '半径外的靶列完好');
  build(); // 重建同布局
  const r2 = t.TankCore.explode(64, 12, 54, t.setBlockRaw);
  assert.deepStrictEqual(r2, r1, '同输入两次爆炸结果一致(衰减用确定性哈希)');
});

/* ============ T-W12 ⑤ 炮弹衰减曲线(world-tuning 缺陷修复票) ============
   爆炸边缘渐稀判据 hashRand > 1-(d/r)*0.55 按 [0,1) 随机域写, 而 hashRand
   截断 [0, 0.5) — d/r ≤ 0.909 时阈值 ≥0.5 恒假(恒毁), 仅最外薄壳
   (0.909, 1] 有 <10% 跳过: 衰减曲线残废成「全毁+外皮薄缺口」。
   修后应然(按实域重标定, 实域铺满设计假想 [0,1)): 毁率随距离线性降到
   边缘 ~55% 跳过(设计曲线毁率 = 0.55·d/r)。确定性坐标哈希 → 全场数值
   确定, 断言取设计曲线 ±10pp 窗口。修前必红(红因=断言红)。 */
test('T-W12 ⑤ 爆炸衰减: 中外圈毁率随距离下降(现状恒毁)', () => {
  const t = loadTank();
  const R = 6; const CX = 64; const CY = 12; const CZ = 54;
  // 满石实心球: 判据考察的是「被毁比例随距离」, 与靶材质无关
  for (let x = CX-R; x <= CX+R; x++) {
    for (let y = CY-R; y <= CY+R; y++) {
      for (let z = CZ-R; z <= CZ+R; z++) {
        if (Math.sqrt((x-CX)**2 + (y-CY)**2 + (z-CZ)**2) <= R) {
          t.setBlockRaw(x, y, z, 3);
        }
      }
    }
  }
  const r = t.TankCore.explode(CX, CY, CZ, t.setBlockRaw, null, {shellR: R});
  // 分带统计: 每个被毁格按其 d/r 归带(爆心整格 (CX,CY,CZ) 同式口径)
  let inner = 0; let mid = 0; let outer = 0; let midTotal = 0; let outerTotal = 0;
  for (let x = CX-R; x <= CX+R; x++) {
    for (let y = CY-R; y <= CY+R; y++) {
      for (let z = CZ-R; z <= CZ+R; z++) {
        const d = Math.sqrt((x-CX)**2 + (y-CY)**2 + (z-CZ)**2);
        if (d > R || d <= 0.5) continue; // 爆心必毁带不进统计
        const q = d / R;
        const destroyed = t.getBlock(x, y, z) === 0;
        if (q <= 0.6) {
          inner += destroyed ? 1 : 0;
        } else if (q <= 0.9) {
          midTotal++;
          if (destroyed) mid++;
        } else {
          outerTotal++;
          if (destroyed) outer++;
        }
      }
    }
  }
  assert.ok(inner > 0, '内圈仍有破坏(总毁数 ' + r.removed + ')');
  const midRate = mid / midTotal; const outerRate = outer / outerTotal;
  assert.ok(midRate < 0.75,
      '中圈带(0.6, 0.9] 毁率应显著低于恒毁(设计 ~55%): 实测 ' +
      (midRate*100).toFixed(1) + '% — T-W12 ⑤ 现状阈值域截断恒毁');
  assert.ok(outerRate < 0.75 && outerRate > 0.25,
      '外圈带(0.9, 1] 毁率应落在设计曲线附近(设计 ~50%): 实测 ' +
      (outerRate*100).toFixed(1) + '% — 现状 90~100% 恒毁');
  assert.ok(midRate > outerRate - 0.15,
      '衰减方向: 中圈毁率不显著低于外圈(曲线单调近线性)');
});


/* ============ 三期: 坦克型号差异(spec 逐键回落 TANK 基线) ============ */

test('TANK_MODELS 注册表: 六款齐备, perf/muzzle/shell 三表齐(键名与 TANK 对齐)', () => {
  const t = loadTank();
  const keys = Object.keys(t.TANK_MODELS);
  assert.strictEqual(keys.length, 6, '六款型号: ' + keys.join(','));
  for (const k of keys) {
    const d = t.TANK_MODELS[k];
    assert.ok(d.name && d.desc, k + ' 有名字与卖点');
    for (const f of ['speed', 'reverse', 'accel', 'turnRate', 'reload',
      'shellSpeed', 'shellG', 'shellLife', 'shellR']) {
      assert.ok(d.perf[f] > 0, k + '.perf.' + f + ' 应为正数');
    }
    assert.ok(d.muzzle.f > 0 && d.muzzle.y > 0, k + ' 出膛点(f/y)齐备');
    for (const f of ['color', 'size', 'trail', 'boom']) {
      assert.ok(d.shell[f] !== undefined, k + '.shell.' + f + ' 齐备');
    }
  }
  const orders = keys.map((k) => t.TANK_MODELS[k].order);
  assert.strictEqual(new Set(orders).size, keys.length, 'order 不重复(出发页排序稳定)');
  assert.strictEqual(t.TANK_MODELS.thunder.shell.fx, 'lightning', '雷霆战神是闪电弹(环体+落雷)');
});

test('张廷彧号: 四联追踪导弹, 爆炸全场最小(小巧精准)', () => {
  const t = loadTank();
  const d = t.TANK_MODELS.tingyu;
  assert.strictEqual(d.name, '张廷彧号');
  assert.ok(d.salvo >= 2, '多弹齐射: ' + d.salvo);
  assert.ok(d.homing > 0, '追踪转向速率为正: ' + d.homing);
  for (const k of Object.keys(t.TANK_MODELS)) {
    assert.ok(t.TANK_MODELS[k].perf.shellR >= d.perf.shellR,
        k + ' 的爆炸半径不应小于张廷彧号');
  }
});

test('追踪弹 homeShell: 按角速率转向目标(每帧限幅), 多步对准, 速率守恒, rate=0 不动', () => {
  const t = loadTank();
  const RATE = 3.4; const DTH = 1/60;
  /* 起始朝 -Z 直飞, 目标在东南方: 每帧航向变化 ≤ RATE·dt */
  const S = t.TankCore.mkShell(0, 12, 0, 0, 0, -30, null);
  let prevX = 0; let prevY = 0; let prevZ = -1; // 上帧单位航向
  for (let i=0; i<12; i++) {
    t.TankCore.homeShell(S, 50, 12, -30, RATE, DTH);
    const sp = Math.hypot(S.vx, S.vy, S.vz);
    const ux = S.vx/sp; const uy = S.vy/sp; const uz = S.vz/sp;
    const dot = prevX*ux + prevY*uy + prevZ*uz;
    const turn = Math.acos(Math.max(-1, Math.min(1, dot)));
    assert.ok(turn <= RATE*DTH + 1e-6, '每帧转向不超过 rate·dt: ' + turn);
    prevX = ux; prevY = uy; prevZ = uz;
  }
  /* 追到底 → 航向对准目标(点积>0.99), 飞行速率不变 */
  for (let i=0; i<300; i++) t.TankCore.homeShell(S, 50, 12, -30, RATE, DTH);
  const sp = Math.hypot(S.vx, S.vy, S.vz);
  const dl = Math.hypot(50 - S.x, 0, -30 - S.z);
  const dot = (S.vx*(50 - S.x) + S.vz*(-30 - S.z)) / (sp*dl);
  assert.ok(dot > 0.99, '对准目标: dot=' + dot);
  assert.ok(Math.abs(sp - 30) < 1e-6, '速率守恒: ' + sp);
  /* rate=0: 普通弹道弹原样返回(其他五款零成本跳过) */
  const B = t.TankCore.mkShell(0, 12, 0, 0, 0, -30, null);
  t.TankCore.homeShell(B, 50, 12, 0, 0, DTH);
  assert.strictEqual(B.vx, 0);
  assert.strictEqual(B.vz, -30, '速率与方向未动');
});

test('型号性能: spec 覆盖极速(缺键回落 TANK 基线, 无 spec 完全按基线)', () => {
  const t = loadTank();
  flatGround(t, 10, 50, 50, 80, 80);
  const S = t.TankCore.mkT(64, 11, 64, 0, {speed: 3.0}); // 只覆盖极速, 其余走基线
  for (let i=0; i<180 && !S.onGround; i++) t.TankCore.step(S, IDLE, DT);
  drive(t, S, {forward: 1, steer: 0, lookYaw: null}, 2);
  assert.ok(S.vel > 2.5 && S.vel <= 3.0 + 1e-9, '极速被 spec 压到 3: ' + S.vel);
  const B = grounded(t, 60, 70, 0); // 无 spec 的基线车
  drive(t, B, {forward: 1, steer: 0, lookYaw: null}, 2);
  assert.ok(B.vel > t.TANK.speed*0.9, '无 spec 仍按 TANK.speed: ' + B.vel);
});

test('型号炮弹: spec.shellLife 缩短提前自毁, 无遮挡不算命中', () => {
  const t = loadTank();
  const S = t.TankCore.mkShell(10, 20, 10, 0, 0, 0, {shellLife: 0.2, shellG: 0}); // 悬停短寿弹
  let n = 0;
  for (; n < 200 && !S.dead; n++) t.TankCore.shellStep(S, DT);
  assert.ok(S.dead, '应已自毁');
  assert.ok(n < 30, '0.2 秒(12 帧)左右终止, 实际 ' + n + ' 帧');
  assert.ok(!S.hit, '无遮挡: 超程而非命中');
});

test('型号爆炸: spec.shellR 收窄破坏半径(小半径炸得更少)', () => {
  const t = loadTank();
  function floor() {
    for (let x=50; x<=80; x++) for (let z=50; z<=80; z++) t.setBlockRaw(x, 10, z, 3);
  }
  floor();
  const rBig = t.TankCore.explode(64, 11, 54, t.setBlockRaw, null, {shellR: 2.2});
  floor();
  const rSmall = t.TankCore.explode(64, 11, 54, t.setBlockRaw, null, {shellR: 1.0});
  assert.ok(rSmall.removed < rBig.removed,
      '半径 1.0 比 2.2 炸得少: ' + rSmall.removed + ' < ' + rBig.removed);
});

