/* D1-impl-2 工具(不入库): size-tiers W1c-10 两枚重定基线(头注 + 序列 5 位 + 五态账)。幂等: 已改过即跳过。
    用法: node fix-w1c10.js */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, '..', '..', '..', 'test', 'size-tiers.test.js');
let src = fs.readFileSync(file, 'utf8');
if (src.indexOf('D1-impl-2 重定基线(2026-12-02, D1 林相)〕480² 序列') >= 0) {
  console.log('already patched');
  process.exit(0);
}
const rep = (oldS, newS) => {
  const n = src.split(oldS).length - 1;
  if (n !== 1) throw new Error('匹配数 ' + n + ': ' + oldS.slice(0, 60));
  src = src.replace(oldS, () => newS);
};
/* R1: 序列钉头注 */
rep('     320² 逐位不变。 */\n  const base = {',
    '     320² 逐位不变。\n' +
    '     〔D1-impl-2 重定基线(2026-12-02, D1 林相)〕480² 序列 dz=−21..−17 五位 22 → 99: 该五行\n' +
    '     x=33/34 两列粗 top() 由地形顶 22/23:1 变成桦叶 29/30:99——D1 §4.1 ① 白桦出现(橡 100% →\n' +
    '     橡 70 / 桦 30), 西缘远圈一棵散布桦树(R3 西向表桦 0.4)的冠盖住了列顶, 粗 top() 读作埋级。\n' +
    '     地形账(剥掉树叶再取顶)新旧逐位相等 {低2 28, 埋 21}, 窗内零地形件(邻近平盘/flats 全空)\n' +
    '     ——不是地形件压窗, 本测「修补不得改变地形统计」本义未破; 320² 逐位不变。 */\n' +
    '  const base = {');
/* R2: 480 序列索引 3..7 → 99 */
rep('    480: [22, 22, 22, 22, 22, 22, 22, 22, 23, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 23,',
    '    480: [22, 22, 22, 99, 99, 99, 99, 99, 23, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22, 23,');
/* R3: 五态账头注 */
rep('      效应面溢入(fbadc47 同款回填); 320² 不变。 */\n  const want = {',
    '      效应面溢入(fbadc47 同款回填); 320² 不变。\n' +
    '      〔D1-impl-2 重定基线(2026-12-02, D1 林相)〕480² {平3, 低1 7, 低2 13, 埋 26} = 达标数\n' +
    '      不变: dz=−21..−17 五位低2 → 埋, 源 = 西缘远圈散布桦树的冠叶(id 99, y29/30)盖住\n' +
    '      x=33/34 列顶, 粗 top() 读作埋级——D1 §4.1 ① 白桦出现的林相效应面溢入, 与上枚序列钉\n' +
    '      同源; 地形账新旧相等、窗内零地形件; 320² 不变。 */\n' +
    '  const want = {');
/* R4: 480 五态账 */
rep('    480: {ping: 3, di1: 7, di2: 18, mai: 21},', '    480: {ping: 3, di1: 7, di2: 13, mai: 26},');
fs.writeFileSync(file, src, 'utf8');
console.log('patched 4 places');
