/* D1 施工脚本(不入库): 模块头注释 interface 清单补 D1 符号 + CommonJS 导出补 D1 符号 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const p = path.join(__dirname, '..', '..', '..', 'js', 'adventure-core.js');
let s = fs.readFileSync(p, 'utf8');
const L = s.split('\n');
const find = (sub) => {
  const i = L.findIndex((l) => l.indexOf(sub) >= 0);
  if (i < 0) throw new Error('missing: ' + sub);
  return i;
};
/* 1) 头注释: 在 ADV_EDGE_BASE 行之前插入 D1 interface 条目 */
const hi = find('ADV_EDGE_BASE/advEdgeGeom/ADV_EDGE_GEOM(边缘几何权威');
L.splice(hi, 0,
  '      〔改造 D1〕ADV_FOREST(三层林相环带表: rings 五档/r3 方位树种/belt/belts 10 段/salt)·',
  '      advForestRing/advForestDensity/advForestSpecies/advForestBeltAt(四个纯函数, 零世界读;',
  '      开发档回落两档槽与橡树, 门=advOnlyProdTier)·ADV_GROVES 18 簇(part \'K\' 两道门',
  '      advGroveCorridorOk; quota 无 giant* 跳过巨树; 护沿门改环带+G-S3 id 豁免并列)·',
  '      ADV_FLATS 表尾 16 圆 only480 带 base(D1 地形件 L1~L12)+advFlats 视图缓存·',
  '      ADV_FOREST_KEEPOUT(保留区 K 空表起步)/advKeepoutHit(scope+layer 命中判据: 条目',
  '      layer \'all\' 缺省两层都拦, \'newland\' 只拦新区散布——D2 §7.1 裁决)·',
  '      advLandformSiteOk(地形件零影响判据, 施工自检用)+');
/* 2) 导出 */
const ei = find('    ADV_GROVES, ADV_GROVE_KEEPOUT, ADV_K20_DEFERRED,');
L.splice(ei + 1, 0,
  '    ADV_FOREST, ADV_FOREST_KEEPOUT, /* 改造 D1: 三层林相环带表 + 保留区 K 表 */',
  '    advForestRing, advForestDensity, advForestSpecies, advForestBeltAt, /* 改造 D1 四个纯函数 */',
  '    advKeepoutHit, advLandformSiteOk, advGroveCorridorOk, /* 改造 D1: K 命中判据/地形件零影响/K 簇两道门 */');
fs.writeFileSync(p, L.join('\n'));
console.log('ok');
