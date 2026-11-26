'use strict';
/* T-W2b 备料探针: 三档真值(红测试魔法数字的锚)。
 * 装具口径沿 sized-world(vm 每档一实例, 尺寸走 location.search 真解析器);
 * 跨域产物 JSON 往返摊平(conventions §7.1-1)。
 * 取值清单:
 *  - ADV_O / ADV_SPAWN / PLAYER.speed / WORLD_W·D
 *  - 回家落点真值 advMapArriveAt(advHomeArriveGate(来向)) × 四向(贴地后 W1c-10)
 *    + 落点盖格读数(地面顶/脚格/头格)——七态原料(记录用, 不进红测断言)
 *  - 书签 Z0/Z1/Z2/Z3 站位地面顶(advHeightAt)与合法落位 y
 *  - 文案秒数: (61.5 + o) / PLAYER.speed(约数)
 *  - 320/480 屏障脊世界 x(西向)——Z3 到屏障真值
 */
const fs = require('node:fs');
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', 'test', 'helpers', 'sized-world.js'));

const EXPR = `(() => {
  const g = (x, y, z) => getBlock(x, y, z);
  /* 落点七态原料: 盖格逐格读(落点判态口径: 脚格=py, 头格=py+1, 地面顶=该列实心顶) */
  function landingRead(px, py, pz) {
    const gx0 = Math.floor(px - PLAYER.hx), gx1 = Math.floor(px + PLAYER.hx);
    const gz0 = Math.floor(pz - PLAYER.hz), gz1 = Math.floor(pz + PLAYER.hz);
    const cols = [];
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let top = 0;
        for (let y = 0; y <= 40; y++) { const id = g(gx, y, gz); if (id !== 0) top = y; }
        cols.push({gx, gz, top, foot: g(gx, Math.floor(py), gz), head: g(gx, Math.floor(py) + 1, gz)});
      }
    }
    return cols;
  }
  const dirs = ['snow', 'desert', 'swamp', 'town']; /* 北(雪)/南(沙)/西(沼)/东(镇) */
  const landings = {};
  for (const d of dirs) {
    const gate = advHomeArriveGate(d);
    const p = advMapArriveAt(gate);
    landings[d] = {gate: {px: gate.px, pz: gate.pz, face: gate.face},
      p: {x: p.x, y: p.y, z: p.z, yaw: p.yaw}, cols: landingRead(p.x, p.y, p.z)};
  }
  const speed = PLAYER.speed;
  const o = ADV_O.x;
  const notes = [160, 320, 480].map((S) => {
    const oo = (S - 160) / 2;
    return {S, o: oo, walkWest: (61.5 + oo) / speed};
  });
  /* Z3 站位(本档): 320 世界 (64.5, ?, 166.5) / 480 世界 (104.5, ?, 246.5) — 地面顶现算 */
  const z3Self = (WORLD_W === 320) ? ADV_GROUND + advHeightAt(64, 166) :
    (WORLD_W === 480) ? ADV_GROUND + advHeightAt(104, 246) : null;
  /* Z0/Z1/Z2 地面顶(本档世界坐标 = 内容 + o): 家园压平区应恒 y24 */
  const flat = {
    z0: ADV_GROUND + advHeightAt(61 + o, 76 + o),
    z1: ADV_GROUND + advHeightAt(80 + o, 80 + o),
    z2: ADV_GROUND + advHeightAt(32 + o, 86 + o),
  };
  /* 西向屏障脊(占带内缘外第 2..17 格)——离 Z3 的真值 */
  let rimWestXs = [];
  for (let x = 28; x <= 60; x++) {
    if (advNewlandRim(x, Math.round(WORLD_D / 2)) > 0) rimWestXs.push(x);
  }
  return JSON.stringify({
    world: {W: WORLD_W, D: WORLD_D},
    o: ADV_O, spawn: ADV_SPAWN, speed, notes, landings, z3Self, flat, rimWestXs,
    newland: ADV_NEWLAND,
  });
})()`;

function probe(size) {
  const w = mkSizedWorld({size});
  w.build('home'); /* 建场后读落点盖格(压平区/垫墩才有真值) */
  const raw = w.run(EXPR); /* EXPR 已 stringify, 装具 JSON 往返一次 → 字符串 */
  return JSON.parse(raw);
}

const out = {};
for (const s of [160, 320, 480]) out[s] = probe(s);
const dst = path.join(__dirname, 'probe-size-values.out.json');
fs.writeFileSync(dst, JSON.stringify(out, null, 1));
console.log('written', dst);
console.log(JSON.stringify(out, null, 1).slice(0, 4000));
