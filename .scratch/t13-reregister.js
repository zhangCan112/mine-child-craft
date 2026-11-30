'use strict';
/* T-FOR-13 重登记取值: home SNAP + 展馆账本条目数/sha + 其他场景核对 */
const {mkSizedWorld} = require('../test/helpers/sized-world.js');
const crypto = require('node:crypto');

for (const scene of ['home', 'desert', 'snow', 'swamp', 'nether', 'den', 'town']) {
  const w = mkSizedWorld({size: 160});
  w.build(scene);
  console.log(scene, w.hash());
}
const w = mkSizedWorld({size: 160});
const entries = w.run('showroomWorldEditsCompute()');
const h = crypto.createHash('sha256').update(entries.map((e) => e[0] + '=' + e[1]).join(';')).digest('hex');
console.log('ledger count =', entries.length);
console.log('ledger sha   =', h);
