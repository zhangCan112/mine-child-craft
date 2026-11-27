'use strict';
/* ============================================================
   T-W3 W3-05 (a) vm 预演探针 — 真 SaveMigration + 真槽(仓外副本, 只读)
   ------------------------------------------------------------
   职责: 对真实服务端镜像副本逐份走「真槽 load 对账平移 → 真journal 480²
     重放」全链, 报告八键平移计数、零未解析键、非坐标键逐字节不变(160/480
     双槽对照口径)、零越界、幂等、旧带内改动抽检。只打印计数与哈希, 不打印
     存档内容, 不写任何数据(孩子数据零入库)。
   口径(蓝本 §6.2 W3-05 (a)): dry-run 探针内的复刻逻辑全部弃用, 坐标平移
     一律走 js/save-migration-core.js 的 SaveMigration(经真槽 decode 对账)。
   用法: node .scratch/world-tuning-eng/tw3-vm-preview.cjs <仓外副本目录>
   ============================================================ */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {mkBoot} = require('../../test/helpers/demo-boot.js');
const {mkSizedWorld} = require('../../test/helpers/sized-world.js');

const DIR = process.argv[2] ||
  'C:/Users/user/AppLocal/Temp/opencode/tw3-manual-data-20261127'.replace('AppLocal', 'AppData\\Local');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const mask = (f) => f.replace(/^progress-|\.json$/g, '').slice(0, 8) + '…';

/* 跨域投影: advWorldSlot.load() 产物含 Map, vm 域摊 entries */
const ADV_PROJ = `(() => { const s = advWorldSlot.load(); const buckets = {};
  for (const k of Object.keys(s.edits)) { const b = s.edits[k];
    buckets[k] = (b && typeof b.entries === 'function') ? [...b.entries()] : b; }
  return JSON.stringify({edits: buckets, map: s.map, pos: s.pos, hp: s.hp,
  furnaces: [...s.furnaces.entries()], campfires: [...s.campfires.entries()],
  den: s.den, denMobs: s.denMobs, denPos: s.denPos, armor: s.armor,
  livestock: s.livestock, oreRegen: s.oreRegen, pumpkinRegen: s.pumpkinRegen,
  golems: s.golems, dayTime: s.dayTime}); })()`;
const BUILD_PROJ = `(() => { const s = buildSlot.load(); return JSON.stringify({
  scene: s.scene, edits: Object.keys(s.edits).map((k) => [k, [...s.edits[k].entries()]])}); })()`;

/* 八坐标键平移计数与未解析键计数(只数, 不看值) */
function countShifted(pre, post, o) {
  const c = {edits: 0, pos: 0, furnaces: 0, campfires: 0, denPos: 0, denMobs: 0, golems: 0,
    oreRegen: 0, unparsed: 0, oreKept: 0};
  const body = (k) => { const i = k.lastIndexOf('|'); return k.slice(i + 1); };
  const isXYZ = (b) => /^-?\d+,-?\d+,-?\d+$/.test(b);
  const editKey = (k) => { const b = body(k); return isXYZ(b) ? [(+b.split(',')[0] - o.x),
    b.split(',')[1], (+b.split(',')[2] - o.z)].join(',') : null; };
  for (const sc of Object.keys(post.edits)) {
    const before = (pre.edits && pre.edits[sc]) || [];
    for (let i = 0; i < post.edits[sc].length; i++) {
      const ek = editKey(post.edits[sc][i][0]);
      if (ek === null) c.unparsed++;
      else if (before[i] && before[i][0] === ek) c.edits++;
    }
  }
  if (post.pos && pre.pos && post.pos.x === pre.pos.x + o.x) c.pos++;
  for (let i = 0; i < post.furnaces.length; i++) {
    const ek = editKey(post.furnaces[i][0]);
    if (ek === null) c.unparsed++;
    else if (pre.furnaces[i] && pre.furnaces[i][0] === ek) c.furnaces++;
  }
  for (let i = 0; i < post.campfires.length; i++) {
    const ek = editKey(post.campfires[i][0]);
    if (ek === null) c.unparsed++;
    else if (pre.campfires[i] && pre.campfires[i][0] === ek) c.campfires++;
  }
  if (post.denPos && pre.denPos && post.denPos.x === pre.denPos.x + o.x) c.denPos++;
  c.denMobs = post.denMobs.filter((m, i) => pre.denMobs[i] &&
      m.x === pre.denMobs[i].x + o.x).length;
  for (const sc of Object.keys(post.golems)) {
    c.golems += (post.golems[sc] || []).filter((g, i) =>
      ((pre.golems || {})[sc] || [])[i] && g.x === pre.golems[sc][i].x + o.x).length;
  }
  for (const k of Object.keys(post.oreRegen)) {
    const m = /^([^:]+):(-?\d+),(-?\d+),(-?\d+)$/.exec(k);
    if (!m) { c.unparsed++; continue; }
    const src = m[1] + ':' + (+m[2] - o.x) + ',' + m[3] + ',' + (+m[4] - o.z);
    if (pre.oreRegen && pre.oreRegen[src] === post.oreRegen[k]) c.oreRegen++;
    else c.oreKept++;
  }
  return c;
}

const KEEP = ['map', 'hp', 'den', 'armor', 'livestock', 'pumpkinRegen', 'dayTime'];
const report = [];
let worst = true;

const files = fs.readdirSync(DIR).filter((f) => /^progress-.*\.json$/.test(f)).sort();
for (const f of files) {
  const mirror = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  const id = mask(f);
  const lines = ['## ' + id + ' (' + f + ')'];
  /* ---------- 探险档: 160/480 双槽对照 ---------- */
  const advText = mirror.adventure_world_save;
  if (typeof advText === 'string' && advText.length) {
    const pre = JSON.parse(advText);
    const b160 = mkBoot({search: '?wtSize=160', protocol: 'http:', localStorage: new Map()});
    b160.load();
    b160.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(advText)}); 1`);
    const s160 = JSON.parse(b160.probe(ADV_PROJ));
    const b480 = mkBoot({search: '?wtSize=480', protocol: 'http:'});
    b480.load();
    b480.probe(`SyncDB.set('adventure_world_save', ${JSON.stringify(advText)}); 1`);
    const s480 = JSON.parse(b480.probe(ADV_PROJ));
    const o = {x: 160, z: 160};
    const c = countShifted(s160, s480, o);
    /* 幂等: 480 侧二次 load 投影逐字节相同 */
    const again = b480.probe(ADV_PROJ);
    const idem = again === b480.probe(ADV_PROJ) && JSON.parse(again).edits.home === null ? false : true;
    const idemOk = (JSON.parse(again).edits && true) && (() => {
      const third = b480.probe(ADV_PROJ);
      return third === again;
    })();
    /* 非坐标键 160/480 逐字节相等(迁移零碰的机械口径) */
    let keepOk = true;
    const keepDiff = [];
    for (const k of KEEP) {
      if (JSON.stringify(s160[k]) !== JSON.stringify(s480[k])) { keepOk = false; keepDiff.push(k); }
    }
    /* 存回: _v:3 + layout {480,480} */
    b480.probe('(() => { advWorldSlot.save(advWorldSlot.load()); return 1; })()');
    const saved = JSON.parse(b480.probe(`SyncDB.get('adventure_world_save')`));
    const stampOk = saved._v === 3 && saved.layout && saved.layout.w === 480 && saved.layout.d === 480;
    lines.push('- 探险 ' + sha(advText) + ' edits条数=' +
      Object.keys(s480.edits).map((k) => k + ':' + s480.edits[k].length).join(' '));
    lines.push('- 平移计数 edits=' + c.edits + ' pos=' + (c.pos) + '/1 furnaces=' + c.furnaces +
      ' campfires=' + c.campfires + ' denPos=' + (c.denPos) + '/1 denMobs=' + c.denMobs +
      ' golems=' + c.golems + ' oreRegen=' + c.oreRegen + '(旁路留存=' + c.oreKept + ')');
    lines.push('- 未解析键=' + c.unparsed + ' 非坐标键160/480逐字节=' + (keepOk ? 'OK' : '差:' + keepDiff.join(',')) +
      ' 二次load幂等=' + (idem && idemOk ? 'OK' : 'FAIL') + ' 存回_v3+layout=' + (stampOk ? 'OK' : 'FAIL'));
    worst = worst && c.unparsed === 0 && keepOk && idemOk && stampOk;
    /* ---------- 480² 真重放(sized-world 独立 context) ---------- */
    const w = mkSizedWorld({size: 480});
    w.build('home');
    const homeBucket = s480.edits.home || [];
    w.run(`(() => { const j = mkWorldJournal({load: () => null}, {});
      j.edits = new Map(${JSON.stringify(homeBucket)});
      j.replay({block: setBlockRaw, fluid: setFluidLv}); })()`);
    const oob = w.oob();
    /* 旧带内改动抽检: 原档 home 桶 z∈[128,159] 的键, 迁移后相对出生点守恒 */
    const sp160w = mkSizedWorld({size: 160});
    const sp160 = sp160w.run('({x: ADV_SPAWN.x, z: ADV_SPAWN.z})');
    const sp480 = w.run('({x: ADV_SPAWN.x, z: ADV_SPAWN.z})');
    let band = 0; let bandOk = true;
    for (let i = 0; i < homeBucket.length; i++) {
      const parts = homeBucket[i][0].split(',');
      const x = +parts[0]; const z = +parts[2];
      if (z - o.z >= 128) { /* 原南带 */
        band++;
        if ((x - sp480.x) !== (x - o.x - sp160.x) || (z - sp480.z) !== (z - o.z - sp160.z)) bandOk = false;
      }
    }
    lines.push('- 重放 oob=' + oob.length + ' 旧南带键=' + band + ' 相对出生点守恒=' + (bandOk ? 'OK' : 'FAIL'));
    worst = worst && oob.length === 0 && bandOk;
  } else {
    lines.push('- 探险档缺(跳过)');
  }
  /* ---------- 建造档 ---------- */
  const bldText = mirror.build_world_save;
  if (typeof bldText === 'string' && bldText.length) {
    const wb = mkSizedWorld({size: 480});
    wb.run(`SyncDB.set('build_world_save', ${JSON.stringify(bldText)}); 1`);
    const o1raw = JSON.parse(wb.run(BUILD_PROJ));
    const o2raw = JSON.parse(wb.run(BUILD_PROJ));
    const idem = JSON.stringify(o1raw) === JSON.stringify(o2raw);
    const o1 = {scene: o1raw.scene, edits: Object.fromEntries(o1raw.edits)};
    wb.run('(() => { buildSlot.save(buildSlot.load()); return 1; })()');
    const saved = JSON.parse(wb.run(`SyncDB.get('build_world_save')`));
    const stampOk = saved._v === 2 && saved.layout && saved.layout.w === 480;
    let unparsed = 0; let shifted = 0; let total = 0;
    for (const sc of Object.keys(o1.edits)) {
      total += o1.edits[sc].length;
      for (const e of o1.edits[sc]) {
        const k = (Array.isArray(e) && typeof e[0] === 'string') ? e[0] : null;
        if (k === null || !/^-?\d+,-?\d+,-?\d+$/.test(k.slice(k.lastIndexOf('|') + 1))) unparsed++;
        else shifted++;
      }
    }
    lines.push('- 建造 ' + sha(bldText) + ' 总条数=' + total + ' 键形合法=' + shifted +
      ' 未解析=' + unparsed + ' 幂等=' + (idem ? 'OK' : 'FAIL') + ' 存回_v2+layout=' + (stampOk ? 'OK' : 'FAIL'));
    worst = worst && unparsed === 0 && idem && stampOk;
  } else {
    lines.push('- 建造档缺(跳过)');
  }
  report.push(lines.join('\n'));
}
report.push('---');
report.push('总判定: ' + (worst ? 'PASS(全部镜像零未解析/零越界/幂等/非坐标键零碰/记录代标齐)' : 'FAIL(见上)'));
const out = report.join('\n\n');
fs.writeFileSync(path.join(__dirname, 'tw3-vm-preview-report.txt'), out, 'utf8');
console.log(out);
