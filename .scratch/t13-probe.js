'use strict';
/* T-FOR-13 施工探针: 家区各件格地表高度与现状读数(只读, 零写) */
const {mkSizedWorld} = require('../test/helpers/sized-world.js');
const t13 = require('../test/helpers/t13-spec-tables.js');

const w = mkSizedWorld({size: 160});
w.build('home');
const hAt = (x, z) => w.run('advHeightAt(' + x + ',' + z + ')');

const lamps = t13.LAMPS_LIT.concat(t13.LAMPS_PLAZA);
console.log('== 灯柱 18 株地表高度(须全 0 才能用 advLampPost 落 y25/26) ==');
for (const l of lamps) console.log(l.name, '(' + l.x + ',' + l.z + ') h=' + hAt(l.x, l.z));

console.log('== 屋西小径锚点高度 ==');
for (const [x, z] of t13.WEST_PATH_ANCHORS) console.log('(' + x + ',' + z + ') h=' + hAt(x, z));
console.log('(57,80) h=' + hAt(57, 80), '(59,88) h=' + hAt(59, 88), '(60,88) h=' + hAt(60, 88));

console.log('== 东畦/水路/西畦 ==');
const p = t13.EAST_PLOT;
for (let x = p.x1; x <= p.x2 + 1; x++) {
  for (let z = p.z1; z <= p.z2; z++) {
    const h = hAt(x, z);
    if (h !== 0) console.log('东畦非零 (' + x + ',' + z + ') h=' + h);
  }
}
const q = t13.WEST_PLOT;
for (let x = q.x1; x <= q.x2; x++) {
  for (let z = q.z1; z <= q.z2; z++) {
    const h = hAt(x, z);
    if (h !== 0) console.log('西畦非零 (' + x + ',' + z + ') h=' + h);
  }
}
console.log('东/西畦扫描完(未打印即全零)');

console.log('== 畜栏门/饮水槽/料堆/鸡窝/稻草人/广场件 ==');
for (const g of t13.PEN_GATES) console.log(g.name + '(' + g.x + ',' + g.z + ') h=' + hAt(g.x, g.z));
for (const [x, z] of t13.PEN_TROUGH) console.log('槽(' + x + ',' + z + ') h=' + hAt(x, z));
for (const [x, , z] of t13.FODDER) console.log('料(' + x + ',' + z + ') h=' + hAt(x, z));
console.log('鸡窝(' + t13.HENCOOP.x + ',' + t13.HENCOOP.z + ') h=' + hAt(t13.HENCOOP.x, t13.HENCOOP.z));
console.log('稻草人(' + t13.SCARECROW.x + ',' + t13.SCARECROW.z + ') h=' + hAt(t13.SCARECROW.x, t13.SCARECROW.z));
console.log('冷篝火(' + t13.PLAZA_FIRE.x + ',' + t13.PLAZA_FIRE.z + ') h=' + hAt(t13.PLAZA_FIRE.x, t13.PLAZA_FIRE.z));
console.log('家向石(' + t13.PLAZA_WAY.x + ',' + t13.PLAZA_WAY.z + ') h=' + hAt(t13.PLAZA_WAY.x, t13.PLAZA_WAY.z));
console.log('东路标(' + t13.SIGN_EAST.x + ',' + t13.SIGN_EAST.z + ') h=' + hAt(t13.SIGN_EAST.x, t13.SIGN_EAST.z));
console.log('西南路标(' + t13.SIGN_SW.x + ',' + t13.SIGN_SW.z + ') h=' + hAt(t13.SIGN_SW.x, t13.SIGN_SW.z));
console.log('起飞坪(' + t13.TAKEOFF.x + ',' + t13.TAKEOFF.z + ') h=' + hAt(t13.TAKEOFF.x, t13.TAKEOFF.z));
console.log('应急食盒(60,77) h=' + hAt(60, 77));

console.log('== 风车区(现状无压平; 加行后 r10 内归 0) ==');
const m = t13.WINDMILL;
console.log('风车锚(' + m.ax + ',' + m.az + ') 现状 h=' + hAt(m.ax, m.az));
for (let x = m.base.x1; x <= m.base.x2; x += 5) {
  for (let z = m.base.z1; z <= m.base.z2; z += 5) {
    console.log('  塔基角(' + x + ',' + z + ') 现状 h=' + hAt(x, z));
  }
}

console.log('== 现状盘点: 家区足迹内 51/19/48/34 计数 ==');
const buf = w.cells();
const cnt = {};
for (let x = 39; x <= 92; x++) {
  for (let z = 56; z <= 106; z++) {
    for (let y = 20; y <= 42; y++) {
      const b = buf[(y * w.D + z) * w.W + x];
      if ([51, 19, 48, 34].includes(b)) cnt[b] = (cnt[b] || 0) + 1;
    }
  }
}
console.log(JSON.stringify(cnt));

console.log('== 踏石现状 (55,25,82)=' + w.cell(55, 25, 82) + ' (54,25,82)=' + w.cell(54, 25, 82) + ' (40,25,82)=' + w.cell(40, 25, 82));
console.log('== 畜栏栅栏行 y25: 东栏线 x=54 各 z ==');
for (let z = 74; z <= 90; z++) {
  const b = w.cell(54, 25, z);
  if (b) console.log('  (54,25,' + z + ')=' + b);
  const b2 = w.cell(40, 25, z);
  if (b2) console.log('  (40,25,' + z + ')=' + b2);
}
console.log('== 小屋北墙 y27 z=78 一圈 ==');
for (let x = 58; x <= 64; x++) console.log('  (' + x + ',27,78)=' + w.cell(x, 27, 78));
console.log('== ADV_GATE_PLAZA 铺装 == ' + w.run('ADV_GATE_PLAZA').x1 + '..' + w.run('ADV_GATE_PLAZA').x2);
console.log('== 南瓜位现状 ==');
for (const [px, pz] of t13.PUMPKINS) console.log('  (' + px + ',25,' + pz + ')=' + w.cell(px, 25, pz));
