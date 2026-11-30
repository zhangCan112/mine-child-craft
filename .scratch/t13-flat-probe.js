'use strict';
/* 探针: 160 世界 advHeightAt(232,255) 数值 + 候选压平行写法对比 */
const {mkSizedWorld} = require('../test/helpers/sized-world.js');

function probe(label, patch) {
  const w = mkSizedWorld({size: 160});
  if (patch) w.run(patch);
  const v = w.run('advHeightAt(232,255)');
  const v2 = w.run('advHeightAt(72,95)');
  console.log(label, '| h(232,255)=', v, '| h(72,95)=', v2);
}

probe('A 现状(已加 shifted 行 72+o)', null);
probe('B 无行(还原)', 'ADV_FLATS.pop()');
probe('C 加字面行 {232,255,r:10}', 'ADV_FLATS.push({cx: 232, cz: 255, r: 10})');
probe('D 行改字面 {72,95,r:10}', 'ADV_FLATS[ADV_FLATS.length-1] = {cx: 72, cz: 95, r: 10}');
probe('E 行改 {232,255,r:10}', 'ADV_FLATS[ADV_FLATS.length-1] = {cx: 232, cz: 255, r: 10}');
