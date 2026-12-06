/* D1-impl-2 工具(不入库): ⑤ 松叶接线配套测试四个文件(scene-kit 新钉 / texture-atlas 不接线钉转接线钉 /
    blocks-fields 号段同批转 101 / cascade-core need 规则表三条转四条)。精确匹配, 全部匹配通过才落盘。幂等。
    用法: node fix-pine-tests.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const T = path.join(__dirname, '..', '..', '..', 'test');
const files = {};
const load = (n) => files[n] || (files[n] = fs.readFileSync(path.join(T, n), 'utf8'));
const edits = [];
const rep = (n, oldS, newS) => edits.push([n, oldS, newS]);

if (load('scene-kit.test.js').indexOf('pine 第 6 参 ids(D1 勘误 ⑪ 松叶接线)') >= 0) {
  console.log('already patched');
  process.exit(0);
}

/* 1 scene-kit.test.js: pine 第 6 参 ids 新钉(插在 pineSnowy 钉之前) */
rep('scene-kit.test.js',
    "test('树家族·覆雪锥冠 pineSnowy: 两遍式置换(四叶×2+顶帽=雪叶恰 9 格, 余叶 7); 终态=旧 spruce 几何段', () => {",
    "test('树家族·锥冠 pine 第 6 参 ids(D1 勘误 ⑪ 松叶接线): 不传逐字节同旧 5/7; 传 {log, leaf} 只换皮形不变', () => {\n" +
    "  /* 〔D1-impl-2〕照 tree() 第 6 参先例(E-14 / N-M03 桦树): 引擎只加换皮不换形——\n" +
    "     六参 undefined / 空 ids 回落 5/7 与旧参逐字节同像; 传 ids 后每个原 5 格变 ids.log、\n" +
    "     每个原 7 格变 ids.leaf, 其余格逐字节不动(位置集合相同 = 形不变)。id 任意注入\n" +
    "     (引擎不知玩法 id, pineSnowy 钉 SNOW=63 同款); 覆雪松不透传 ids, 下枚钉锁零变化 */\n" +
    "  const h = loadKitWorld();\n" +
    "  const baseY = 24;\n" +
    "  h.clear(); h.sk.pine(50, baseY, 60, 8122);\n" +
    "  const base = h.snap();\n" +
    "  for (const [px, pz, ps] of [[50, 60, 8122], [21, 33, 0], [130, 90, 77], [8, 140, 8134]]) {\n" +
    "    h.clear(); h.sk.pine(px, baseY, pz, ps, undefined, undefined);\n" +
    "    const a = h.snap();\n" +
    "    h.clear(); oraclePine(h, px, baseY, pz, ps);\n" +
    "    assert.ok(a.equals(h.snap()), 'pine 六参 undefined 逐字节同旧: (' + px + ',' + pz + ',' + ps + ')');\n" +
    "  }\n" +
    "  h.clear(); h.sk.pine(50, baseY, 60, 8122, undefined, {});\n" +
    "  assert.ok(base.equals(h.snap()), 'ids 空对象回落 5/7 逐字节同旧');\n" +
    "  const LOG = 61; const LEAF = 62; /* 任意注入 id */\n" +
    "  h.clear(); h.sk.pine(50, baseY, 60, 8122, undefined, {log: LOG, leaf: LEAF});\n" +
    "  const skinned = h.snap();\n" +
    "  let logs = 0; let leafs = 0; const bad = [];\n" +
    "  for (let i = 0; i < base.length; i++) {\n" +
    "    const b = base[i];\n" +
    "    if (b === 5) {\n" +
    "      logs++;\n" +
    "      if (skinned[i] !== LOG) bad.push('干 ' + i + ':' + skinned[i]);\n" +
    "    } else if (b === 7) {\n" +
    "      leafs++;\n" +
    "      if (skinned[i] !== LEAF) bad.push('叶 ' + i + ':' + skinned[i]);\n" +
    "    } else if (skinned[i] !== b) bad.push('其它 ' + i + ':' + b + '>' + skinned[i]);\n" +
    "  }\n" +
    "  assert.strictEqual(bad.length, 0, '换皮只动干/叶格(原 5→log, 原 7→leaf, 其余不动): ' + bad.slice(0, 6).join(' '));\n" +
    "  assert.ok(logs >= 4 && leafs > 0, '干 ' + logs + ' / 叶 ' + leafs + ' 非空(有牙)');\n" +
    "  /* 半注入: 只传 leaf, 干仍 5 */\n" +
    "  h.clear(); h.sk.pine(50, baseY, 60, 8122, undefined, {leaf: LEAF});\n" +
    "  const half = h.snap();\n" +
    "  const bad2 = [];\n" +
    "  for (let i = 0; i < base.length; i++) {\n" +
    "    if (half[i] !== (base[i] === 7 ? LEAF : base[i])) bad2.push(i);\n" +
    "  }\n" +
    "  assert.strictEqual(bad2.length, 0, '只传 leaf: 叶换皮、干仍 5: ' + bad2.slice(0, 6).join(' '));\n" +
    "});\n" +
    "\n" +
    "test('树家族·覆雪锥冠 pineSnowy: 两遍式置换(四叶×2+顶帽=雪叶恰 9 格, 余叶 7); 终态=旧 spruce 几何段', () => {");

/* 2 texture-atlas.test.js: 装具导出 B_PINE_LEAVES + 段注同步 + 「不接线」钉转「接线恰一条」钉 */
rep('texture-atlas.test.js',
    "' B_CAMPFIRE, B_CAMPFIRE_OUT };', ctx);",
    "' B_CAMPFIRE, B_CAMPFIRE_OUT, B_PINE_LEAVES };', ctx);");
rep('texture-atlas.test.js',
    "/* ============ 松叶(84, 世界森林重制 A3——C 类规格勘误 ⑪, 只供格不接线) ============\n",
    "/* ============ 松叶(84, 世界森林重制 A3——C 类规格勘误 ⑪; D1-impl-2 接线 B_PINE_LEAVES=101) ============\n");
rep('texture-atlas.test.js',
    "   接线(B_PINE_LEAVES 的 config 行 + layout 映射 + pine() ids 注入)归工程票, 本格按 PAINTERS\n" +
    "   下标直测(tilePixels)不经 layout。 */",
    "   接线已随 D1-impl-2 落地(规格 §6.1 #9: B_PINE_LEAVES=101 → layout 整格 84, pine() 第 6 参\n" +
    "   ids 注入; scene-kit / blocks-fields / cascade-core 同批钉); 像素断言仍按 PAINTERS 下标\n" +
    "   直测(tilePixels)。 */");
rep('texture-atlas.test.js',
    "test('count 基线(A3): 84→85 — 松叶 84 号段顺延, 只供格不接线(B_PINE_LEAVES 不入 layout)', () => {\n" +
    "  const t = loadAtlas();\n" +
    "  assert.strictEqual(t.TextureAtlas.count, 85, 'count=85(PAINTERS 0~84 连续; 84=A3 松叶)');\n" +
    "  /* 不接线: layout 任何条目(number 简写 / 分面对象任一值)都不引用 84——\n" +
    "      B_PINE_LEAVES 的 config 行与 layout 映射归工程票 */\n" +
    "  for (const e of Object.values(t.TextureAtlas.layout.tiles)) {\n" +
    "    const vals = typeof e === 'number' ? [e] : Object.values(e);\n" +
    "    assert.ok(!vals.includes(84), 'layout.tiles 条目 ' + JSON.stringify(e) + ' 不得引用松叶格 84(只供格不接线)');\n" +
    "  }\n" +
    "  assert.ok(!usedTiles(t).has(84), '全部被引用格号集合不含 84(只供格不接线)');\n" +
    "});",
    "test('count 基线(A3 → D1-impl-2 接线): 84→85 — 松叶 84 号段顺延; 接线恰一条 = B_PINE_LEAVES(101) 整格同图', () => {\n" +
    "  const t = loadAtlas();\n" +
    "  assert.strictEqual(t.TextureAtlas.count, 85, 'count=85(PAINTERS 0~84 连续; 84=A3 松叶)');\n" +
    "  /* 〔D1-impl-2 接线, 规格 §6.1 #9〕A3「不接线」钉同批转: 松叶格 84 由「全表零引用」转\n" +
    "      「恰被 B_PINE_LEAVES 一条引用(整格同图, 树叶 7 同款立方体通道)」; 号段 101 */\n" +
    "  assert.strictEqual(t.B_PINE_LEAVES, 101, 'config 松叶在册 = 101(≥101 下一空号; 100 为锈蚀轨道)');\n" +
    "  assert.strictEqual(t.TextureAtlas.layout.tiles[t.B_PINE_LEAVES], 84, 'layout[101] 松叶整格同图 = 格 84');\n" +
    "  const refs = [];\n" +
    "  for (const [k, e] of Object.entries(t.TextureAtlas.layout.tiles)) {\n" +
    "    const vals = typeof e === 'number' ? [e] : Object.values(e);\n" +
    "    if (vals.includes(84)) refs.push(k);\n" +
    "  }\n" +
    "  assert.deepStrictEqual(refs, ['101'], '松叶格 84 恰被 B_PINE_LEAVES(101) 一条引用');\n" +
    "  assert.ok(usedTiles(t).has(84), '全部被引用格号集合含 84(已接线)');\n" +
    "});");

/* 3 blocks-fields.test.js: 号段同批转 101(config 注释「号段测试同批转」协议) */
rep('blocks-fields.test.js',
    "  assert.strictEqual(c.B_RAIL_OLD, 100, '锈蚀轨道占 100(T-FOR-12; 一轮票面 98, 二轮合并与白桦撞号让位改 100, 非枚举注册不入 Object.keys)');\n",
    "  assert.strictEqual(c.B_RAIL_OLD, 100, '锈蚀轨道占 100(T-FOR-12; 一轮票面 98, 二轮合并与白桦撞号让位改 100, 非枚举注册不入 Object.keys)');\n" +
    "  assert.strictEqual(c.B_PINE_LEAVES, 101, '松叶占 101(改造 D1 勘误 ⑪ / §6.1 #9, D1-impl-2; 100 被锈蚀轨道占故跳一位)');\n");
rep('blocks-fields.test.js',
    "    /* 号段红线同批转 97→99(T-FOR-16 白桦两件 98/99 顺延; config 注释「号段\n" +
    "       测试同批转」协议: 号段演进随携带新 id 的票同批更新本界) */\n" +
    "    assert.ok(Number(id) <= 99, 'BLOCKS 出现 100+ 方块 id: ' + id + '(号段红线, T-FOR-16 转 99)');",
    "    /* 号段红线同批转 97→99(T-FOR-16 白桦两件 98/99 顺延; config 注释「号段\n" +
    "       测试同批转」协议: 号段演进随携带新 id 的票同批更新本界) → 101(D1-impl-2\n" +
    "       松叶顺延; 100 = 锈蚀轨道非枚举注册不入 Object.keys) */\n" +
    "    assert.ok(Number(id) <= 101, 'BLOCKS 出现 102+ 方块 id: ' + id + '(号段红线, D1-impl-2 转 101)');");

/* 4 cascade-core.test.js: need 规则表三条 → 四条(松叶入叶族) */
rep('cascade-core.test.js',
    "  assert.strictEqual(p.needOf(98), null, '白桦木无 need 规则(原木同款)');\n",
    "  assert.strictEqual(p.needOf(98), null, '白桦木无 need 规则(原木同款)');\n" +
    "  assert.strictEqual(p.needOf(101).id, 5, '松叶依赖原木(D1-impl-2 勘误 ⑪: 松干是原木 5, need 同树叶口径进级联)');\n" +
    "  assert.strictEqual(p.needOf(101).dist, 4, '松叶 taxicab 4(树倒随冠消散)');\n" +
    "  assert.strictEqual(p.isSupport(101), true, '松叶实心可承重(树叶同款: 无 solid 旗标)');\n");
rep('cascade-core.test.js',
    "  assert.strictEqual(p.needRules.length, 3, 'need 规则表恰三条(树叶+覆雪树叶+白桦叶, T-FOR-16 同批转)');",
    "  assert.strictEqual(p.needRules.length, 4, 'need 规则表恰四条(树叶+覆雪树叶+白桦叶+松叶, D1-impl-2 同批转)');");

for (const [n, oldS] of edits) {
  const k = load(n).split(oldS).length - 1;
  if (k !== 1) throw new Error(n + ' 匹配数 ' + k + ': ' + oldS.slice(0, 80));
}
for (const [n, oldS, newS] of edits) files[n] = files[n].replace(oldS, () => newS);
for (const n of Object.keys(files)) fs.writeFileSync(path.join(T, n), files[n], 'utf8');
console.log('tests patched: ' + edits.length + ' edits in ' + Object.keys(files).join(' / '));
