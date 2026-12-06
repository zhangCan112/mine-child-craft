/* D1-impl-2 工具(不入库): ⑥ 480² 差分整批重定基线(主稿 §7.1 #17 口径)——六个文件各加一个「D1-impl-2 锚」,
    只把红的 480²「差分 ⊆ 票面足迹」断言改成对新锚的零差分锁; 160² 差分 / 非空 / 四矿递减 / 耗时仍对票前锚(牙全保留)。
    行标记块操作 + 精确行替换, 全部匹配通过才落盘。幂等。用法: node fix-rebase6.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const T = path.join(__dirname, '..', '..', '..', 'test');
const D1 = 'd10a3f14ea25f8c32e335f665f9e69cb6690bb14';
const files = {};
const load = (n) => files[n] || (files[n] = fs.readFileSync(path.join(T, n), 'utf8').split('\n'));

const find = (L, marker) => {
  const hits = [];
  for (let i = 0; i < L.length; i++) if (L[i].indexOf(marker) >= 0) hits.push(i);
  if (hits.length !== 1) throw new Error('标记命中 ' + hits.length + ' 处(须恰 1): ' + marker.slice(0, 70));
  return hits[0];
};
const findTrimAfter = (L, exact, from) => {
  if (exact === '*/') {/* 注释块结束: 行尾以 星杠 收口; 起始行自身可能已收口(单行尾注) */
    if (L[from].trim().endsWith('*/')) return from;
    for (let i = from + 1; i < L.length; i++) if (L[i].trim().endsWith('*/')) return i;
    throw new Error('注释结束行未找到 (after ' + from + ')');
  }
  /* 代码块结束 = 顶格整行严格相等(测试收尾 '});' / 顶层函数收尾 '}'), 体内部的缩进同名行不算 */
  for (let i = from + 1; i < L.length; i++) if (L[i] === exact) return i;
  throw new Error('结束行未找到: ' + exact + ' (after ' + from + ')');
};
const insertAfter = (L, marker, newLines) => {
  const s = find(L, marker);
  return L.slice(0, s + 1).concat(newLines, L.slice(s + 1));
};
const replaceBlock = (L, startMarker, endTrim, newLines) => {
  const s = find(L, startMarker);
  const e = findTrimAfter(L, endTrim, s);
  return L.slice(0, s).concat(newLines, L.slice(e + 1));
};
const replaceLine = (L, marker, newLines) => {
  const s = find(L, marker);
  return L.slice(0, s).concat(newLines, L.slice(s + 1));
};
/* 锚头注(6 行) + 常量行 */
const note = (name, old, pre, tail) => [
  '/* 〔D1-impl-2 一次性重定基线(2026-12-02, 主稿 §7.1 #17 口径)〕480² 建场① 差分锚由 ' + old + ' 前滚到',
  '   本票提交 ' + D1.slice(0, 7) + '(步骤 4 松叶接线, D1 代码与测试全在): 本票重定 = D1 林相 + 地形 + 松叶,',
  '   足迹 = 全图(新区密度全域变; design-lead probe-diffsize 体量 182,221 格 = 树 101,836 / 草丛花 ~38k /',
  '   地形件 ~41k / 矿石域随地形转移 ~10k); 票面「差分 ⊆ 申报足迹」判据在 D1 后失准, 重定前 ' + pre + ',',
  '   足迹矩形豁免不可达——差分归零 = 零变化锁, 后续票以 D1-impl-2 落地后的世界为新基线。',
  '   ' + tail + ' */',
  "const " + name + " = '" + D1 + "';",
];
const WORLD_NOTE = '/* old: true = 票前锚 | 锚 hash 串(D1-impl-2 锚) */';
const worldForPatch = (L, baseConst) => {
  L = replaceLine(L, 'function worldFor(size, old) {', ['function worldFor(size, old) {/* ' + WORLD_NOTE.replace(/^\/\* | \*\/$/g, '') + ' */']);
  L = replaceLine(L, "  const key = size + (old ? 'o' : 'n');",
      ["  const base = typeof old === 'string' ? old : " + baseConst + ';',
        "  const key = size + (old ? 'o' + base.slice(0, 7) : 'n');"]);
  return L;
};
const diffZeroMsg = (constName) => [
  '  assert.strictEqual(diff.length, 0,',
  "      '480² 对 D1-impl-2 锚(' + " + constName + ".slice(0, 7) + ')差分为空(零变化锁): ' +",
  "      diff.slice(0, 8).map((c) => c.join(',')).join(' ') + (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));",
];

if (load('adventure-grove-rail.test.js').join('\n').indexOf('R1_BASE_D1') >= 0) {
  console.log('already patched');
  process.exit(0);
}

/* ============ 1 grove-rail ============ */
{
  let L = load('adventure-grove-rail.test.js');
  L = insertAfter(L, "const R1_BASE = 'e927357e484638b03ab37498afc1b0a555c95a26';",
      note('R1_BASE_D1', 'R1_BASE', '对 R1_BASE 实差 166,583 格, 远超 36 格护沿面',
          ' R1_BASE 仍供 160/240/320² 为空锁与建场③ 耗时基线(两枚皆绿, 不动)。'));
  L = worldForPatch(L, 'R1_BASE');
  L = replaceLine(L, "        opts.sources[f] = execSync('git show ' + R1_BASE + ':' + f,",
      ["        opts.sources[f] = execSync('git show ' + base + ':' + f,"]);
  L = replaceBlock(L, "test('T-FOR-16-R1 建场①: 480² 差分 = 36 格护沿新增(全 0 到 97 且 ⊆ t16 簇足迹)", '});', [
    "test('T-FOR-16-R1 建场①〔锁〕: 480² 对 D1-impl-2 锚差分为空 + 36 格护沿逐棵对账(世界直读, 票前世界为空气)', () => {",
    '  /* 〔D1-impl-2 一次性重定基线〕原「差分 = 36 格护沿新增(全 0 到 97 且 ⊆ t16 簇足迹)」对 R1_BASE 的差分',
    '     在 D1 后为 166,583 格(林相/地形/松叶全域面), 判据失准——差分改对 R1_BASE_D1 归零(零变化锁);',
    '     「每棵 6 格外沿护沿 = 票前空气 → 97 且在簇足迹内」改世界直读(护沿布设测同源派生), 牙不丢。 */',
    '  const baseW = worldFor(480, R1_BASE_D1);',
    '  const preW = worldFor(480, true);',
    '  const newW = worldFor(480, false);',
    "  const o = newW.run('ADV_O');",
    '  const diff = diffCells(newW, baseW.cells(), newW.cells());',
    '  assert.strictEqual(diff.length, 0,',
    "      '480² 对 D1-impl-2 锚差分为空(零变化锁): ' +",
    "      diff.slice(0, 8).map((c) => c.slice(0, 3).join(',')).join(' ') +",
    "      (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));",
    '  const rects = t16.footprintRects(o);',
    "  const birchLeaf = newW.run('(typeof B_BIRCH_LEAVES === \"number\") ? B_BIRCH_LEAVES : 99');",
    "  const pineLeaf = newW.run('(typeof B_PINE_LEAVES === \"number\") ? B_PINE_LEAVES : 101');",
    '  let seen = 0;',
    '  for (const id of RAIL_TREES) {',
    "    const g = t16.GROVES.find((r) => r.id === id);",
    '    const gt = giantOf(newW, g, o);',
    "    assert.ok(gt, id + ' 巨树在册(缺席即红)');",
    '    const c = crownScan(newW, gt, birchLeaf, pineLeaf);',
    '    for (const f of c.F) {',
    '      const x = gt.x + f.dx;',
    '      const z = gt.z + f.dz;',
    '      assert.strictEqual(newW.cell(x, c.crownTop + 1, z), FENCE_ID,',
    "          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 冠顶上一层 = 木栅栏 97(护沿在册)');",
    '      assert.strictEqual(preW.cell(x, c.crownTop + 1, z), 0,',
    "          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 票前世界(R1_BASE)为空气(新增有据)');",
    '      assert.ok(t16.inRects(rects, x, c.crownTop + 1, z),',
    "          id + ' 外沿 (' + f.dx + ',' + f.dz + ') 在簇足迹内(护沿不越申报包络)');",
    '      seen++;',
    '    }',
    '  }',
    "  assert.strictEqual(seen, 36, '逐棵对账 36 格(6 棵每棵 6 格)');",
    '});',
  ]);
  files['adventure-grove-rail.test.js'] = L;
}

/* ============ 2 home-build ============ */
{
  let L = load('adventure-home-build.test.js');
  L = insertAfter(L, '已随 merge 并入) */', note('BASE_D1', 'BASE(515b3f6)', '对 BASE 实差 183,813 格 / 足迹外 142,655 格',
      ' 票前锚 BASE 仍供 160² 差分钉、480² 差异非空与建场③ 耗时基线(皆绿, 不动)。'));
  L = worldForPatch(L, 'BASE');
  L = replaceLine(L, "        'js/adventure-core.js': execSync('git show ' + BASE + ':js/adventure-core.js',",
      ["        'js/adventure-core.js': execSync('git show ' + base + ':js/adventure-core.js',"]);
  L = replaceLine(L, "        'js/adventure-k-core.js': execSync('git show ' + BASE + ':js/adventure-k-core.js',",
      ["        'js/adventure-k-core.js': execSync('git show ' + base + ':js/adventure-k-core.js',"]);
  L = replaceBlock(L, "test('T-FOR-13 建场①③ 红: 480² 差分 ⊆ 申报足迹(平移派生) ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域 + 耗时 ≤1.5x(读数进回执)", '});', [
    "test('T-FOR-13 建场①③: 480² 对 D1-impl-2 锚差分为空〔锁〕+ 对票前锚差异非空 + 耗时 ≤1.5x(读数进回执)', () => {",
    '  /* 〔D1-impl-2 一次性重定基线〕原「480² 差分 ⊆ 申报足迹 ∪ T11 六域 ∪ p 回填矿石域 ∪ T16 簇足迹 ∪ 远圈',
    '     回撤域」对 BASE 的差分在 D1 后实差 183,813 格 / 足迹外 142,655 格(林相/地形/松叶全域面, 足迹矩形',
    '     豁免不可达)——差分改对 BASE_D1(本票提交)归零 = 零变化锁, 足迹/回撤判据随锚前滚退役; 「差异非空」',
    '     (家区件全档生成)与建场③ 耗时仍对票前锚 BASE。 */',
    '  const oldW = worldFor(480, true);',
    '  const baseW = worldFor(480, BASE_D1);',
    '  const newW = worldFor(480, false);',
    "  assert.strictEqual(newW.oob().length, 0, '480 越界写哨兵零命中(建场②复钉)');",
    '  const diff = diffCells(newW, baseW.cells(), newW.cells());',
  ].concat(diffZeroMsg('BASE_D1'), [
    '  assert.ok(diffCells(newW, oldW.cells(), newW.cells()).length >= 1,',
    "      '480² 对票前锚(BASE)差异非空(家区件全档生成)');",
    '  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,',
    "      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③, 基线 = 票前锚 BASE): old=' + oldW.ms +",
    "      'ms new=' + newW.ms + 'ms');",
    '});',
  ]));
  L = replaceBlock(L, 'T-FOR-16 远圈密度回撤豁免(判据思路同 adventure-grove-build 的', '}', [
    '/* 〔D1-impl-2 重定基线〕原「远圈密度回撤豁免」makeFarRetractJudge 只服务建场①③ 480² 的足迹判据,',
    '   随锚前滚退役(差分归零, 判据面消失); 160² 差分钉不走它。 */',
  ]);
  L = replaceBlock(L, "const t16 = require('./helpers/t16-spec-tables.js');", '*/',
      ['/* 〔D1-impl-2 重定基线〕原 t16 簇足迹单源的 480² 差分面支随锚前滚退役(建场①③ 改零变化锁) */']);
  files['adventure-home-build.test.js'] = L;
}

/* ============ 3 k-landmarks-build ============ */
{
  let L = load('adventure-k-landmarks-build.test.js');
  L = insertAfter(L, "const T14_BASE = 'ae02befc7a138c89debd5da1859715f59119ca12';",
      note('T14_BASE_D1', 'T14_BASE(ae02bef)', '对 T14_BASE 实差 172,675 格 / 足迹外 143,926 格',
          ' 票前锚 T14_BASE 仍供 160² 差分钉、480² 差异非空与建场③ 耗时基线(皆绿, 不动)。'));
  L = worldForPatch(L, 'T14_BASE');
  L = replaceLine(L, "        'js/adventure-core.js': execSync('git show ' + T14_BASE + ':js/adventure-core.js',",
      ["        'js/adventure-core.js': execSync('git show ' + base + ':js/adventure-core.js',"]);
  L = replaceLine(L, "        'js/adventure-k-core.js': execSync('git show ' + T14_BASE + ':js/adventure-k-core.js',",
      ["        'js/adventure-k-core.js': execSync('git show ' + base + ':js/adventure-k-core.js',"]);
  L = replaceBlock(L, "test('T-FOR-14 建场①③ 红: 480² 差分 ⊆ 申报足迹(平移派生) ∪ T16 合并态面 + 耗时 ≤1.5x(读数进回执)", '});', [
    "test('T-FOR-14 建场①③: 480² 对 D1-impl-2 锚差分为空〔锁〕+ 对票前锚差异非空 + 耗时 ≤1.5x(读数进回执)', () => {",
    '  /* 〔D1-impl-2 一次性重定基线〕原「480² 差分 ⊆ 申报足迹 ∪ T16 簇足迹 ∪ 远圈回撤形态」对 T14_BASE 的',
    '     差分在 D1 后实差 172,675 格 / 足迹外 143,926 格(林相/地形/松叶全域面)——差分改对 T14_BASE_D1',
    '     归零 = 零变化锁; 「差异非空」(全组含带档两组生成)与建场③ 耗时仍对票前锚 T14_BASE。 */',
    '  const oldW = worldFor(480, true);',
    '  const baseW = worldFor(480, T14_BASE_D1);',
    '  const newW = worldFor(480, false);',
    '  const diff = diffCells(newW, baseW.cells(), newW.cells());',
  ].concat(diffZeroMsg('T14_BASE_D1'), [
    '  assert.ok(diffCells(newW, oldW.cells(), newW.cells()).length >= 1,',
    "      '480² 对票前锚(T14_BASE)差异非空(全组含带档两组生成)');",
    '  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,',
    "      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③, 基线 = 票前锚 T14_BASE): old=' + oldW.ms +",
    "      'ms new=' + newW.ms + 'ms');",
    '});',
  ]));
  L = replaceBlock(L, "const t16 = require('./helpers/t16-spec-tables.js');", '*/',
      ['/* 〔D1-impl-2 重定基线〕原 t16 合并态面支(480² 差分并 T16 簇足迹)随锚前滚退役(建场①③ 改零变化锁) */']);
  L = replaceLine(L, 'const O480 = {x: 160, z: 160};',
      ['/* 〔D1-impl-2 重定基线〕原 O480(480² 差分足迹派生偏移)随建场①③ 改零变化锁退役(160² 钉只用 O160) */']);
  files['adventure-k-landmarks-build.test.js'] = L;
}

/* ============ 4 paths-build ============ */
{
  let L = load('adventure-paths-build.test.js');
  L = insertAfter(L, '差异面随基线逐票收窄为纯最新票面) */',
      note('T15_BASE_D1', 'T15_BASE(515b3f6)', '对 T15_BASE 实差 183,700 格 / 足迹外 139,876 格',
          ' 票前锚 T15_BASE 仍供 160² 差分钉、E-1、E-6 / 东径 / 通廊的新旧对比与建场③ 耗时基线(皆绿, 不动)。'));
  L = worldForPatch(L, 'T15_BASE');
  L = replaceLine(L, "        'js/adventure-core.js': execSync('git show ' + T15_BASE + ':js/adventure-core.js',",
      ["        'js/adventure-core.js': execSync('git show ' + base + ':js/adventure-core.js',"]);
  L = replaceLine(L, "        'js/adventure-paths-core.js': execSync('git show ' + T15_BASE + ':js/adventure-paths-core.js',",
      ["        'js/adventure-paths-core.js': execSync('git show ' + base + ':js/adventure-paths-core.js',"]);
  L = replaceBlock(L, "test('T-FOR-15 建场①③: 480² 差分 ⊆ 申报足迹 ∪ T-FOR-11 批 B 六域 ∪ p 回填矿石域 + 耗时 ≤1.5x(读数进回执)", '});', [
    "test('T-FOR-15 建场①③: 480² 对 D1-impl-2 锚差分为空〔锁〕+ 耗时 ≤1.5x(读数进回执)', () => {",
    '  /* 〔D1-impl-2 一次性重定基线〕原「480² 差分 ⊆ 申报足迹 ∪ T11 六域 ∪ 矿石域 ∪ T14 支 ∪ T16 簇足迹 ∪',
    '     远圈回撤域」对 T15_BASE 的差分在 D1 后实差 183,700 格 / 足迹外 139,876 格(林相/地形/松叶全域面,',
    '     足迹矩形豁免不可达)——差分改对 T15_BASE_D1 归零 = 零变化锁, 票面足迹判据随锚前滚退役(本测只用过);',
    '     建场③ 耗时仍对票前锚 T15_BASE。E-6 / 东径 / 通廊的新旧对比钉不走本锚(见 T15_BASE_D1 注)。 */',
    '  const oldW = worldFor(480, true);',
    '  const baseW = worldFor(480, T15_BASE_D1);',
    '  const newW = worldFor(480, false);',
    "  assert.strictEqual(newW.oob().length, 0, '480 越界写哨兵零命中(建场②复钉)');",
    '  const diff = diffCells(newW, baseW.cells(), newW.cells());',
    '  /* 〔D1-impl-2 防爆〕差分清单只断长度(同建场① 160² 注) */',
  ].concat(diffZeroMsg('T15_BASE_D1'), [
    '  assert.ok(newW.ms <= oldW.ms * 1.5 + 100,',
    "      'advBuildWorld 480² 耗时超基线 1.5x 即停(建场③, 基线 = 票前锚 T15_BASE): old=' + oldW.ms +",
    "      'ms new=' + newW.ms + 'ms');",
    '});',
  ]));
  L = replaceBlock(L, "const t16 = require('./helpers/t16-spec-tables.js');", '*/',
      ['/* 〔D1-impl-2 重定基线〕原 t16 簇足迹面支(480² 差分并 T16 簇足迹)随锚前滚退役(建场①③ 改零变化锁) */']);
  files['adventure-paths-build.test.js'] = L;
}

/* ============ 5 underground-dress-build ============ */
{
  let L = load('adventure-underground-dress-build.test.js');
  L = insertAfter(L, "const CHANGED = ['js/adventure-core.js', 'js/adventure-underground-core.js'];",
      note('BASE_D1', 'BASE(2ba9b01)', '对 BASE 实差 185,020 格 / 足迹外 139,876 格',
          ' 票前锚 BASE 仍供 160² 差分钉(含 BASE_HASH_160 锁)、480² 差异非空与「四矿严格递减」(p 回填方向, 皆绿, 不动)。'));
  L = replaceLine(L, 'function oldSources() {', ['function oldSources(anchor) {/* anchor 缺省 = BASE; D1-impl-2 锚传 BASE_D1 */',
      '  const b = anchor || BASE;']);
  L = replaceLine(L, "    src[f] = execSync('git show ' + BASE + ':' + f,", ["    src[f] = execSync('git show ' + b + ':' + f,"]);
  L = replaceLine(L, 'function worldOf(size, old) {', ['function worldOf(size, old, anchor) {',
      '  const b = anchor || BASE;']);
  L = replaceLine(L, "  const k = size + (old ? 'o' : 'n');", ["  const k = size + (old ? 'o' + b.slice(0, 7) : 'n');"]);
  L = replaceLine(L, 'mkSizedWorld({size, sources: oldSources()})',
      ['    const w = old ? mkSizedWorld({size, sources: oldSources(b)}) : mkSizedWorld({size});']);
  L = replaceLine(L, 'const oldW = (size) => worldOf(size, true).w;', ['const oldW = (size, anchor) => worldOf(size, true, anchor).w;']);
  L = replaceBlock(L, "test('建场① 差分 480²: 差异 ⊆(足迹世界像 ∪ 矿石域 ∪ T15 路网面 ∪ T13 家区包络)且四矿严格递减(480 全域生成)", '});', [
    "test('建场① 差分 480²: 对 D1-impl-2 锚差分为空〔锁〕+ 对票前锚差异非空且四矿严格递减(480 全域生成)', () => {",
    '  /* 〔D1-impl-2 一次性重定基线〕原「差异 ⊆ 足迹世界像 ∪ 矿石域 ∪ T15 路网面 ∪ T13 家区包络 ∪ T14 六矩形 ∪',
    '     T16 簇足迹 ∪ 远圈回撤域 ∪ T12 十二域道具落位」对 BASE 的差分在 D1 后实差 185,020 格 / 足迹外',
    '     139,876 格(林相/地形/松叶全域面)——差分改对 BASE_D1 归零 = 零变化锁, 足迹判据随锚前滚退役;',
    '     「差异非空」(批 B 生效)与「四矿严格递减」(p 回填方向, 主稿 §3.2.1)仍对票前锚 BASE: 煤 13464→6142 /',
    '     铁 3521→2003 / 金 2007→725 / 钻 776→231(2026-12-02 实跑)。 */',
    '  const ow = oldW(480);',
    '  const bw = oldW(480, BASE_D1);',
    '  const nw = newW(480);',
    '  const a = ow.cells();',
    '  const b = nw.cells();',
    "  assert.ok(diffCells(nw, a, b).length > 0, '480² 批 B 必须生效(铁硐/U-02 富脉域 240² 起生成)');",
    '  const diff = diffCells(nw, bw.cells(), b);',
    '  assert.strictEqual(diff.length, 0,',
    "      '480² 对 D1-impl-2 锚差分为空(零变化锁): ' +",
    "      diff.slice(0, 8).map((c) => c.slice(0, 3).join(',')).join(' ') +",
    "      (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));",
    '  const ca = oreCounts(a);',
    '  const cb = oreCounts(b);',
    '  for (const id of ORE_IDS) {',
    '    assert.ok(cb[id] < ca[id],',
    "        'p 回填方向 480²: ' + id + ' 号矿 ' + ca[id] + '→' + cb[id]);",
    '  }',
    '});',
  ]);
  L = replaceBlock(L, 'T-FOR-16 远圈密度回撤豁免(判据思路同 adventure-grove-build 的', '}', [
    '/* 〔D1-impl-2 重定基线〕原「远圈密度回撤豁免」makeFarRetractJudge 只服务建场① 480² 的足迹判据,',
    '   随锚前滚退役(差分归零, 判据面消失)。 */',
  ]);
  L = replaceBlock(L, "const t16 = require('./helpers/t16-spec-tables.js');", '*/',
      ['/* 〔D1-impl-2 重定基线〕原 t16 簇足迹面支(480² 差分并 T16 簇足迹)随锚前滚退役(建场① 480² 改零变化锁) */']);
  files['adventure-underground-dress-build.test.js'] = L;
}

/* ============ 6 mine-build ============ */
{
  let L = load('adventure-mine-build.test.js');
  L = insertAfter(L, "const T12_BASE = 'ae02befc7a138c89debd5da1859715f59119ca12';",
      note('T12_BASE_D1', 'T12_BASE(ae02bef)', '对 T12_BASE 实差 172,922 格 / 足迹外 142,632 格',
          ' 票前锚 T12_BASE 仍供 160² 差分钉(含旧世界哈希锁)、480² 差异非空与建场③ 耗时基线(皆绿, 不动)。'));
  L = replaceLine(L, 'function oldSources() {', ['function oldSources(anchor) {/* anchor 缺省 = T12_BASE; D1-impl-2 锚传 T12_BASE_D1 */',
      '  const b = anchor || T12_BASE;']);
  L = replaceLine(L, "    src[f] = execSync('git show ' + T12_BASE + ':' + f,", ["    src[f] = execSync('git show ' + b + ':' + f,"]);
  L = replaceLine(L, "    const base = execSync('git show ' + T12_BASE + ':' + f,", ["    const base = execSync('git show ' + b + ':' + f,"]);
  L = replaceLine(L, 'function worldOf(size, old) {', ['function worldOf(size, old, anchor) {',
      '  const b = anchor || T12_BASE;']);
  L = replaceLine(L, "  const k = size + (old ? 'o' : 'n');", ["  const k = size + (old ? 'o' + b.slice(0, 7) : 'n');"]);
  L = replaceLine(L, 'mkSizedWorld({size, sources: oldSources()})',
      ['    const w = old ? mkSizedWorld({size, sources: oldSources(b)}) : mkSizedWorld({size});']);
  L = replaceLine(L, 'const oldW = (size) => worldOf(size, true).w;', ['const oldW = (size, anchor) => worldOf(size, true, anchor).w;']);
  L = replaceBlock(L, "test('建场① 差分 480²: 差异 ⊆ 足迹世界像(全域生成)", '});', [
    "test('建场① 差分 480²: 对 D1-impl-2 锚差分为空〔锁〕+ 对票前锚差异非空(全域生成)', () => {",
    '  /* 〔D1-impl-2 一次性重定基线〕原「差异 ⊆ 足迹世界像(T12_FP 十二域 ∪ T14 六矩形 ∪ T16 簇足迹 ∪ 远圈回撤)」',
    '     对 T12_BASE 的差分在 D1 后实差 172,922 格 / 足迹外 142,632 格(林相/地形/松叶全域面)——差分改对',
    '     T12_BASE_D1 归零 = 零变化锁, 足迹判据随锚前滚退役(outsideFp 仍服务 160² 钉); 「差异非空」(道具段',
    '     生效)仍对票前锚 T12_BASE。 */',
    '  const ow = oldW(480);',
    '  const nw = newW(480);',
    "  assert.ok(diffCells(nw, ow.cells(), nw.cells()).length > 0, '480² 道具段必须生效(铁侧/工具房全量)');",
    '  const diff = diffCells(nw, oldW(480, T12_BASE_D1).cells(), nw.cells());',
    '  /* 〔D1-impl-2 防爆〕差分清单只断长度(本文件 oob/removed 同改) */',
    '  assert.strictEqual(diff.length, 0,',
    "      '480² 对 D1-impl-2 锚差分为空(零变化锁): ' +",
    "      diff.slice(0, 8).map((c) => c.slice(0, 3).join(',')).join(' ') +",
    "      (diff.length > 8 ? ' 等 ' + diff.length + ' 格' : ''));",
    '});',
  ]);
  files['adventure-mine-build.test.js'] = L;
}

/* 落盘 */
for (const n of Object.keys(files)) fs.writeFileSync(path.join(T, n), files[n].join('\n'), 'utf8');
console.log('rebase6 patched: ' + Object.keys(files).join(' / '));
