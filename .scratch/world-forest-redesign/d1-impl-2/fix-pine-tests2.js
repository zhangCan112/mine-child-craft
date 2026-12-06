/* D1-impl-2 工具(不入库): ⑤ 松叶接线配套测试第二批——grove-build / grove-rail 的「树叶」口径加松叶
    (枯木判据 / 混交簇叶在册 / 巨树冠叶 / crownScan 找冠顶)。精确匹配, 全部匹配通过才落盘。幂等。
    用法: node fix-pine-tests2.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const T = path.join(__dirname, '..', '..', '..', 'test');
const files = {};
const load = (n) => files[n] || (files[n] = fs.readFileSync(path.join(T, n), 'utf8'));
const edits = [];
const rep = (n, oldS, newS, expect) => edits.push([n, oldS, newS, expect || 1]);

if (load('adventure-grove-build.test.js').indexOf('const PINE_LEAF = w.run(') >= 0) {
  console.log('already patched');
  process.exit(0);
}
const GB = 'adventure-grove-build.test.js'; const GR = 'adventure-grove-rail.test.js';

/* ---- grove-build ---- */
rep(GB,
    "B_BIRCH_LEAVES : 99');\n  for (const g of t16.GROVES) {\n    const anchors = trunkAnchors(w, g, o);",
    "B_BIRCH_LEAVES : 99');\n" +
    "  /* 〔D1-impl-2 松叶接线〕树叶口径 = 橡 7 / 桦 99 / 松 B_PINE_LEAVES(松顶帽不再是 7) */\n" +
    "  const PINE_LEAF = w.run('(typeof B_PINE_LEAVES === \"number\") ? B_PINE_LEAVES : 101');\n" +
    "  const LEAF = new Set([7, BIRCH_LEAF, PINE_LEAF]);\n" +
    "  for (const g of t16.GROVES) {\n    const anchors = trunkAnchors(w, g, o);");
rep(GB,
    "      return a.h >= 3 && a.h <= 5 && w.cell(a.x, topY, a.z) !== 7;",
    "      return a.h >= 3 && a.h <= 5 && !LEAF.has(w.cell(a.x, topY, a.z));");
rep(GB,
    "            if (b === 7) hasOakLeaf = true;",
    "            if (b === 7 || b === PINE_LEAF) hasOakLeaf = true;");
rep(GB,
    "      assert.ok(hasOakLeaf, g.id + ' 混交簇松/橡叶(7)在册');",
    "      assert.ok(hasOakLeaf, g.id + ' 混交簇松/橡叶(7 / 松叶 ' + PINE_LEAF + ')在册');");
rep(GB,
    "巨桦皮 98/99 巨橡 5/7; 台阶连冠顶平台', () => {",
    "巨桦皮 98/99 巨橡 5/7 巨松 5/松叶; 台阶连冠顶平台', () => {");
rep(GB,
    "B_BIRCH_LEAVES : 99');\n  const BIRCH_LOG = w.run(",
    "B_BIRCH_LEAVES : 99');\n" +
    "  const PINE_LEAF = w.run('(typeof B_PINE_LEAVES === \"number\") ? B_PINE_LEAVES : 101'); /* 〔D1-impl-2〕 */\n" +
    "  const LEAF = new Set([7, BIRCH_LEAF, PINE_LEAF]);\n" +
    "  const BIRCH_LOG = w.run(");
rep(GB,
    "        (g.quota.giantPine ? [5, 7] : [5, 7]);",
    "        (g.quota.giantPine ? [5, PINE_LEAF] : [5, 7]); /* 巨松皮 = 原木 5 + 松叶(§6.1 #9) */");
rep(GB,
    "      return b === 7 || b === BIRCH_LEAF;",
    "      return LEAF.has(b);");
rep(GB,
    "      assert.ok(id === 7 || id === BIRCH_LEAF,\n" +
    "          g.id + ' 冠叶 id 合法(7 或 ' + BIRCH_LEAF + '), 实 ' + id);",
    "      assert.ok(LEAF.has(id),\n" +
    "          g.id + ' 冠叶 id 合法(7 / ' + BIRCH_LEAF + ' / 松叶 ' + PINE_LEAF + '), 实 ' + id);");
rep(GB,
    "      assert.ok(leafAt(ax, maxLeafY, az), g.id + ' 巨松顶层顶帽在册');\n",
    "      assert.ok(leafAt(ax, maxLeafY, az), g.id + ' 巨松顶层顶帽在册');\n" +
    "      assert.ok(crownIds.has(PINE_LEAF),\n" +
    "          g.id + ' 巨松冠叶 = 松叶皮 ' + PINE_LEAF + '(§6.1 #9 接线), 实 ' + [...crownIds].join('/'));\n");

/* ---- grove-rail ---- */
rep(GR,
    "function crownScan(w, gt, birchLeaf) {\n  const isLeaf = (b) => b === 7 || b === birchLeaf;",
    "function crownScan(w, gt, birchLeaf, pineLeaf) {\n" +
    "  /* 〔D1-impl-2 松叶接线〕叶口径含松叶: 巨松 G-N2 冠顶靠它找到, 否则票外锁空转无牙 */\n" +
    "  const isLeaf = (b) => b === 7 || b === birchLeaf || b === pineLeaf;");
rep(GR,
    "  const birchLeaf = w.run('(typeof B_BIRCH_LEAVES === \"number\") ? B_BIRCH_LEAVES : 99');\n",
    "  const birchLeaf = w.run('(typeof B_BIRCH_LEAVES === \"number\") ? B_BIRCH_LEAVES : 99');\n" +
    "  const pineLeaf = w.run('(typeof B_PINE_LEAVES === \"number\") ? B_PINE_LEAVES : 101'); /* 〔D1-impl-2〕 */\n",
    3);
rep(GR,
    "const c = crownScan(w, gt, birchLeaf);",
    "const c = crownScan(w, gt, birchLeaf, pineLeaf);", 3);
rep(GR,
    "  const birchLeaf = newW.run('(typeof B_BIRCH_LEAVES === \"number\") ? B_BIRCH_LEAVES : 99');\n",
    "  const birchLeaf = newW.run('(typeof B_BIRCH_LEAVES === \"number\") ? B_BIRCH_LEAVES : 99');\n" +
    "  const pineLeaf = newW.run('(typeof B_PINE_LEAVES === \"number\") ? B_PINE_LEAVES : 101');\n");
rep(GR,
    "const c = crownScan(newW, gt, birchLeaf);",
    "const c = crownScan(newW, gt, birchLeaf, pineLeaf);");

for (const [n, oldS, , expect] of edits) {
  const k = load(n).split(oldS).length - 1;
  if (k !== expect) throw new Error(n + ' 匹配数 ' + k + ' ≠ ' + expect + ': ' + oldS.slice(0, 80));
}
for (const [n, oldS, newS] of edits) files[n] = files[n].split(oldS).join(newS);
for (const n of Object.keys(files)) fs.writeFileSync(path.join(T, n), files[n], 'utf8');
console.log('tests patched(2): ' + edits.length + ' edits in ' + Object.keys(files).join(' / '));
