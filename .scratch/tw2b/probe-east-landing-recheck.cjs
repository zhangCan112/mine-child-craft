'use strict';
/* T-W2b 重核令动作 2: 三档东向回家落点亲跑真算式(世界系), 对照 spec §4.1 表 LAYOUT */
const path = require('node:path');
const {mkSizedWorld} = require(path.join(__dirname, '..', '..', 'test', 'helpers', 'sized-world.js'));

const EXPR = `JSON.stringify({
  gate: advHomeArriveGate('town'),
  landing: advMapArriveAt(advHomeArriveGate('town')),
  fence: WORLD_W - 3,
})`;

for (const size of [160, 320, 480]) {
  const w = mkSizedWorld({size});
  w.build('home');
  const d = JSON.parse(w.run(EXPR));
  console.log(size + '²: fence=' + d.fence +
    ' gate.px=' + d.gate.px + ' → landing(world)=(' + d.landing.x + ', ' + d.landing.y + ', ' + d.landing.z + ')' +
    ' yaw=' + d.landing.yaw);
}
