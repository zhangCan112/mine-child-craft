/* 建场①③ 体量复现探针(不入库): 逐步复刻 adventure-paths-build :265 测试体, 每步报时/报内存; 3s 看门狗打印内存 */
'use strict';
const path = require('node:path');
const {execSync} = require('node:child_process');
const v8 = require('node:v8');
const T = path.join(__dirname, '..', '..', '..', 'test');
const {mkSizedWorld} = require(path.join(T, 'helpers', 'sized-world.js'));
const t13 = require(path.join(T, 'helpers', 't13-spec-tables.js'));
const t14 = require(path.join(T, 'helpers', 't14-spec-tables.js'));
const t16 = require(path.join(T, 'helpers', 't16-spec-tables.js'));
const {ROADS, FIRES, LAMPS, SIGNS, WAYS, YIELDS} = require(path.join(T, 'helpers', 't15-spec-tables.js'));
const ROOT = path.join(__dirname, '..', '..', '..');
const BASE = '515b3f6f38edb42800fd3cb3a39aafcc6790084e';
const src = (f) => execSync('git show ' + BASE + ':' + f, {cwd: ROOT, maxBuffer: 64 * 1024 * 1024}).toString('utf8');
const mb = (n) => Math.round(n / 1048576);
const mem = () => { const m = process.memoryUsage(); const h = v8.getHeapStatistics(); return `heap ${mb(m.heapUsed)} ext ${mb(m.external)} ab ${mb(m.arrayBuffers)} rss ${mb(m.rss)} | v8 used ${mb(h.used_heap_size)} limit ${mb(h.heap_size_limit)}`; };
let step = 'init';
setInterval(() => console.log(`[watch] step=${step} ${mem()}`), 3000).unref();
const mark = (s) => { step = s; console.log(`[step] ${s} ${mem()}`); };
function worldFor(old) {
  const opts = {size: 480};
  if (old) opts.sources = {'js/adventure-core.js': src('js/adventure-core.js'), 'js/adventure-paths-core.js': src('js/adventure-paths-core.js')};
  const w = mkSizedWorld(opts); const t0 = Date.now(); w.build('home'); w.ms = Date.now() - t0; return w;
}
function diffCells(w, a, b) { const out = []; for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) { const x = i % w.W; const t = (i - x) / w.W; const z = t % w.D; const y = (t - z) / w.D; out.push([x, y, z]); } } return out; }
function footprintRects(w) {
  const o = w.run('ADV_O'); const rects = [];
  const push = (x1, x2, z1, z2) => rects.push([x1 + o.x, x2 + o.x, z1 + o.z, z2 + o.z]);
  for (const r of ROADS) push(r.box[0], r.box[1], r.box[2], r.box[3]);
  for (const [x, z] of FIRES.concat(LAMPS)) push(x - 1, x + 1, z - 1, z + 1);
  for (const [x, z] of SIGNS) push(x - 1, x + 1, z - 1, z + 1);
  for (const [x, z] of WAYS) push(x - 2, x + 2, z - 2, z + 2);
  for (const [x, z] of YIELDS) push(x - 2, x + 2, z - 2, z + 2);
  return rects.concat(t13.footprintRects(o));
}
function inRects(rects, x, y, z) { if (y < 20 || y > 42) return false; for (const [x1, x2, z1, z2] of rects) { if (x >= x1 && x <= x2 && z >= z1 && z <= z2) return true; } return false; }
const ORE = [3, 36, 37, 38, 39];
const T11 = [[105, 123, 51, 54], [8, 25, 48, 51], [59, 63, 33, 38], [66, 71, 32, 37], [109, 126, 36, 51], [0, 17, 40, 47]];
const inT11 = (x, z, o) => T11.some(([x1, x2, z1, z2]) => x >= x1 + o.x && x <= x2 + o.x && z >= z1 + o.z && z <= z2 + o.z);
const inOre = (a, b) => ORE.indexOf(a) >= 0 && ORE.indexOf(b) >= 0;
function makeFarRetractJudge(oldW) {
  const a = oldW.cells(); const W = oldW.W; const D = oldW.D; const at = (x, y, z) => a[(y * D + z) * W + x]; const colCache = {}; let runs = 0;
  const f = function isFarRetract(x, y, z, oc, nc) {
    if (!((oc === 5 || oc === 7) && nc !== 5 && nc !== 7)) return false;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const cx = x + dx, cz = z + dz; const key = cx + ',' + cz;
      if (!(key in colCache)) { let band = null; for (let yy = 20; yy <= 45; yy++) { if (at(cx, yy, cz) === 5) { band = oldW.run('advNewlandBand(' + cx + ',' + cz + ')'); runs++; break; } } colCache[key] = band; }
      if (colCache[key] === 'far') return true; }
    return false; };
  f.stats = () => ({keys: Object.keys(colCache).length, runs}); return f;
}
(async () => {
  mark('build old'); const oldW = worldFor(true);
  mark('build new'); const newW = worldFor(false);
  mark('oob'); const oob = newW.oob(); console.log('oob length', oob.length, 'old ms', oldW.ms, 'new ms', newW.ms);
  mark('rects'); const rects = footprintRects(newW); const o = newW.run('ADV_O'); const rects16 = t16.footprintRects(o); console.log('rects', rects.length, 'rects16', rects16.length);
  const isFarRetract = makeFarRetractJudge(oldW);
  mark('cells'); const bufA = oldW.cells(); const bufB = newW.cells();
  mark('diffCells'); const diff = diffCells(newW, bufA, bufB); console.log('diff', diff.length);
  mark('filter'); let n = 0; const out = [];
  for (const [x, y, z] of diff) {
    if (n % 50000 === 0 && n) { console.log(`[filter] ${n} ${mem()}`); }
    n++;
    if (inRects(rects, x, y, z) || inT11(x, z, o) || t14.inRects(t14.footprintRects(o), x, y, z)) continue;
    if (t16.inRects(rects16, x, y, z)) continue;
    const i = (y * newW.D + z) * newW.W + x;
    if (inOre(bufA[i], bufB[i])) continue;
    if (!isFarRetract(x, y, z, bufA[i], bufB[i])) out.push([x, y, z]);
  }
  mark('filter done'); console.log('out', out.length, 'farRetract', JSON.stringify(isFarRetract.stats()));
  mark('assert'); const assert = require('node:assert');
  try { assert.deepStrictEqual(out, [], '480² 差异格必须全部落在申报足迹 ∪ T11 六域 ∪ 矿石域 ∪ T14 支内(实差 ' + diff.length + ' 格, 足迹外 ' + out.slice(0, 8).map((c) => c.join(',')).join(' ') + (out.length > 8 ? ' 等 ' + out.length : '') + ')'); } catch (e) { mark('assert threw'); console.log('threw', e.name, String(e.message).slice(0, 200)); }
  mark('assert done');
  console.log('timing', oldW.ms, newW.ms);
  process.exit(0);
})().catch((e) => { console.log('FATAL', e && e.stack || e); process.exit(1); });
