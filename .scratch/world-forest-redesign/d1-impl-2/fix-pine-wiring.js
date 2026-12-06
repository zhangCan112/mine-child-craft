/* D1-impl-2 工具(不入库): ⑤ 松叶接线源码四处(config / texture-atlas / scene-kit / adventure-core)。
    精确匹配, 每处匹配数须恰为 1, 否则中止不写(全部匹配通过后才一次性落盘)。幂等: 已接即跳过。
    用法: node fix-pine-wiring.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const J = path.join(__dirname, '..', '..', '..', 'js');
const files = {};
const load = (n) => files[n] || (files[n] = fs.readFileSync(path.join(J, n), 'utf8'));
const edits = [];
const rep = (n, oldS, newS) => edits.push([n, oldS, newS]);

if (load('config.js').indexOf('const B_PINE_LEAVES=101;') >= 0) {
  console.log('already wired');
  process.exit(0);
}

/* 1 config.js: 新方块 B_PINE_LEAVES=101(白桦叶 99 先例), 插在白桦两件之后、锈蚀轨道之前 */
rep('config.js',
    "shearDrop: [['leaves', 1, 0]], need: {id: B_BIRCH_LOG, dist: 4}};\n\n/* ---------- 锈蚀轨道 (id 100,",
    "shearDrop: [['leaves', 1, 0]], need: {id: B_BIRCH_LOG, dist: 4}};\n" +
    "\n" +
    "/* ---------- 松叶 (id 101, 改造 D1 勘误 ⑪ / §6.1 #9, D1-impl-2) ----------\n" +
    "    黑松锥冠专用皮: SceneKit.pine 缺省与橡同皮(干 5 / 叶 7), 实拍松橡一眼分不开\n" +
    "    (D1 §4.1「黑松出现」指不出)——本件只换叶观感(深绿 T_PINE_LEAVES=84, A3\n" +
    "    供格), 干仍是原木 5。逐字段对齐白桦叶 99(hard 0.2/shears/tier 0, drop/\n" +
    "    shearDrop 同表); need {id: 5, dist: 4} = 叶族身份(级联 needRules / LOD 冠层\n" +
    "    判定读它, 数据驱动不写死 id)——松干是原木 5, 故同树叶 7。id 101: 100 已被\n" +
    "    锈蚀轨道(非枚举注册)占, 取 ≥101 下一空号; 号段红线(blocks-fields)按 config\n" +
    "    注释「号段测试同批转」协议随本批转 101。消费: adventure-core 基质 / 簇 /\n" +
    "    巨松三处 pine 调用注入; 覆雪松(pineSnowy → B_SNOWY_LEAVES)与核心区老松林\n" +
    "    advBuildPineGrove 不动(规格 #9 未列)。 */\n" +
    "const B_PINE_LEAVES=101;\n" +
    "BLOCKS[B_PINE_LEAVES] = {name: '松叶', all: [0.149, 0.376, 0.212],\n" +
    "  hard: 0.2, tool: 'shears', tier: 0,\n" +
    "  drop: [['sapling', 0, 0.12], ['apple', 0, 0.04], ['stick', 0, 0.08]],\n" +
    "  shearDrop: [['leaves', 1, 0]], need: {id: 5, dist: 4}};\n" +
    "\n" +
    "/* ---------- 锈蚀轨道 (id 100,");

/* 2 texture-atlas.js: layout 映射一行(紧挨白桦叶行) + 两处「只供格不接线」头注同步为真 */
rep('texture-atlas.js',
    "      [B_BIRCH_LEAVES]: T_BIRCH_LEAF,\n      [B_RAIL_OLD]: T_RAIL_OLD,",
    "      [B_BIRCH_LEAVES]: T_BIRCH_LEAF,\n" +
    "      /* 松叶 101(改造 D1 勘误 ⑪ / §6.1 #9 接线, D1-impl-2): A3 供格 84 整格同图(树叶 7 同款立方体通道) */\n" +
    "      [B_PINE_LEAVES]: T_PINE_LEAVES,\n" +
    "      [B_RAIL_OLD]: T_RAIL_OLD,");
rep('texture-atlas.js',
    "    规格勘误 ⑪; 只供格不接线, B_PINE_LEAVES 的 config 行与 layout 归工程票)。",
    "    规格勘误 ⑪; 已随 D1-impl-2 接线 B_PINE_LEAVES=101 整格 84)。");
rep('texture-atlas.js',
    "  /* ---------- 松叶(84, 世界森林重制 A3——C 类规格勘误 ⑪, 只供格不接线)----------\n" +
    "     先例=水面候选 81~83: B_PINE_LEAVES 的 config 行与 layout 接线归工程票,\n" +
    "     本格不入 layout、按 PAINTERS 下标直测; 像素规格=派令 A3(T_LEAVES 同构换色) */",
    "  /* ---------- 松叶(84, 世界森林重制 A3——C 类规格勘误 ⑪)----------\n" +
    "     A3 只供格; D1-impl-2 接线(B_PINE_LEAVES=101 → 本格, layout 表末段); 像素仍可按\n" +
    "     PAINTERS 下标直测; 像素规格=派令 A3(T_LEAVES 同构换色) */");

/* 3 scene-kit.js: pine 第 6 参 ids 注入(照 tree 先例, 缺省 5/7 逐字节不变) + 模块头 pine 行 */
rep('scene-kit.js',
    "干/叶 id 注入缺省 5/7 逐字节不变, E-14/N-M03 桦树消费) / pine(锥冠, 盐必传) /",
    "干/叶 id 注入缺省 5/7 逐字节不变, E-14/N-M03 桦树消费) / pine(锥冠, 盐必传;\n" +
    "     第 6 参可选 ids 同 tree, D1 勘误 ⑪ 松叶换皮消费) /");
rep('scene-kit.js',
    "  /* 锥冠松/杉(同形换盐, 不按图命名): 干 4~6 高+锥形叶冠(下宽上尖+\n" +
    "     顶帽), 冠叶只落空气格、叶贴干 ≤2 格; 盐必传(消费方恒传); 第 5 参\n" +
    "     可选 org=散列原点(同 tree 口径, 干高吃内容坐标) */\n" +
    "  pine(x, baseY, z, salt, org) {\n" +
    "    if (!skInWorld(x, z)) return;\n" +
    "    const th = skTrunkH(x, z, salt, org);\n" +
    "    for (let i=0; i<th; i++) setBlockRaw(x, baseY+i, z, 5);\n",
    "  /* 锥冠松/杉(同形换盐, 不按图命名): 干 4~6 高+锥形叶冠(下宽上尖+\n" +
    "     顶帽), 冠叶只落空气格、叶贴干 ≤2 格; 盐必传(消费方恒传); 第 5 参\n" +
    "     可选 org=散列原点(同 tree 口径, 干高吃内容坐标); 第 6 参可选 ids=\n" +
    "     {log,leaf} 干/叶 id 注入(同 tree 先例, D1 勘误 ⑪ 松叶换皮消费)——\n" +
    "     缺省 5/7 逐字节不变; pineSnowy 内部按 5 参调本成员不传 ids, 覆雪松零变化 */\n" +
    "  pine(x, baseY, z, salt, org, ids) {\n" +
    "    if (!skInWorld(x, z)) return;\n" +
    "    const logId = (ids && ids.log) || 5;\n" +
    "    const leafId = (ids && ids.leaf) || 7;\n" +
    "    const th = skTrunkH(x, z, salt, org);\n" +
    "    for (let i=0; i<th; i++) setBlockRaw(x, baseY+i, z, logId);\n");
rep('scene-kit.js',
    "          if (!skInWorld(lx, lz)) continue;\n" +
    "          if (getBlock(lx, ly, lz)===0) setBlockRaw(lx, ly, lz, 7);\n" +
    "        }\n" +
    "      }\n" +
    "    }\n" +
    "    setBlockRaw(x, top+1, z, 7); /* 顶帽 */",
    "          if (!skInWorld(lx, lz)) continue;\n" +
    "          if (getBlock(lx, ly, lz)===0) setBlockRaw(lx, ly, lz, leafId);\n" +
    "        }\n" +
    "      }\n" +
    "    }\n" +
    "    setBlockRaw(x, top+1, z, leafId); /* 顶帽 */");

/* 4 adventure-core.js: 三处 pine 调用换皮(基质 / 簇配额 / 巨松皮) */
rep('adventure-core.js',
    "        SceneKit.pine(x, top + 1, z, ADV_FOREST.salt.pine, ADV_O);",
    "        SceneKit.pine(x, top + 1, z, ADV_FOREST.salt.pine, ADV_O, {log: 5, leaf: B_PINE_LEAVES}); /* 松叶皮(§6.1 #9) */");
rep('adventure-core.js',
    "        SceneKit.pine(cd.x, y, cd.z, g.salt + 5, ADV_O);",
    "        SceneKit.pine(cd.x, y, cd.z, g.salt + 5, ADV_O, {log: 5, leaf: B_PINE_LEAVES}); /* 松叶皮(§6.1 #9) */");
rep('adventure-core.js',
    "    const skin = g.quota.giantBirch ? [B_BIRCH_LOG, B_BIRCH_LEAVES] : [5, 7];",
    "    /* 巨松皮(§6.1 #9): 锥冠分支的 leafId 换松叶, 干仍原木 5 */\n" +
    "    const skin = g.quota.giantBirch ? [B_BIRCH_LOG, B_BIRCH_LEAVES]\n" +
    "        : (g.quota.giantPine ? [5, B_PINE_LEAVES] : [5, 7]);");

/* 全部匹配通过才落盘 */
for (const [n, oldS] of edits) {
  const k = load(n).split(oldS).length - 1;
  if (k !== 1) throw new Error(n + ' 匹配数 ' + k + ': ' + oldS.slice(0, 70));
}
for (const [n, oldS, newS] of edits) files[n] = files[n].replace(oldS, () => newS);
for (const n of Object.keys(files)) fs.writeFileSync(path.join(J, n), files[n], 'utf8');
console.log('wired: ' + edits.length + ' edits in ' + Object.keys(files).join(' / '));
