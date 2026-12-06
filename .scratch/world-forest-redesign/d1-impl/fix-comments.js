/* D1 施工脚本(不入库): 把代码里的英文行内注释改成中文 + advForestSpecies 开发档回落 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const p = path.join(__dirname, '..', '..', '..', 'js', 'adventure-core.js');
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b, all) => {
  if (s.indexOf(a) < 0) throw new Error('missing: ' + a);
  if (!all && s.indexOf(a) !== s.lastIndexOf(a)) throw new Error('multi: ' + a);
  s = all ? s.split(a).join(b) : s.replace(a, b);
};
rep("      if (advKeepoutHit(x, z, 'tree', 'newland')) continue; /* K newland layer */",
    "      if (advKeepoutHit(x, z, 'tree', 'newland')) continue; /* K 新区层: 面状禁树(scope tree/all) */");
rep("      if (prod) {/* rule 2: 4..8 band, R0~R1 yield, R2~R3 dense forest */",
    "      if (prod) {/* 规则 2: 4~8 格外带 R0~R1 让树(田园圈通视), R2~R3 允许(密林) */");
rep("        if (advKeepoutHit(x, z, 'tuft', 'newland')) continue; /* K newland layer (scope tuft/all) */",
    "        if (advKeepoutHit(x, z, 'tuft', 'newland')) continue; /* K 新区层: 不长草丛花(scope tuft/all) */", true);
rep("  const prod = typeof advOnlyProdTier === 'function' && advOnlyProdTier(); /* D1: ring table + species + rule 2 only on prod tier */",
    "  /* 生产档门: 环带表密度/树种分派/规则 2 只在生产默认档生效(开发档零变化) */\n" +
    "  const prod = typeof advOnlyProdTier === 'function' && advOnlyProdTier();");
/* advForestSpecies 开发档回落橡树(§6.3 开发档行为零变化) */
rep("    按环带树种累积概率取 'oak'|'birch'|'pine'; 'gradient' 环带按「从家指向该格」的\n    方位取 r3 表(|dx| ≥ |dz| 取东西, 否则南北; §2.5 四方风土) */\n  let sp = advForestRing(x, z).species;",
    "    按环带树种累积概率取 'oak'|'birch'|'pine'; 'gradient' 环带按「从家指向该格」的\n    方位取 r3 表(|dx| ≥ |dz| 取东西, 否则南北; §2.5 四方风土)。开发档恒 'oak'\n    (§6.3 开发档行为零变化, 门 = advOnlyProdTier) */\n" +
    "  if (!(typeof advOnlyProdTier === 'function' && advOnlyProdTier())) return 'oak';\n" +
    "  let sp = advForestRing(x, z).species;");
fs.writeFileSync(p, s);
console.log('ok');
