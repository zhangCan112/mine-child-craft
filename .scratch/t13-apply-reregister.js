'use strict';
/* T-FOR-13 授权内重登记脚本(v2, 5 空格缩进锚点) */
const fs = require('node:fs');

const p1 = 'test/adventure-core.test.js';
let c = fs.readFileSync(p1, 'utf8');
const anchor1 = '     共存), 合并 commit 留证。 */';
if (!c.includes(anchor1)) throw new Error('anchor1 missing');
c = c.replace(anchor1,
    '     共存), 合并 commit 留证。\n' +
    '     T-FOR-13 重登记(2026-12-01, 家区建场): K-01 存量升级(门灯/屋西小径/\n' +
    '     东畦保底畦+空耕+畦东水路/西畦/畜栏两道门+饮水槽+鸡窝+料堆/稻草人)\n' +
    '     + K-02 复活保障三件(灯柱圈 16+门灯+应急食盒; L8/L9/L10 柱体火把入\n' +
    '     整地圈账) + K-03 家标风车(塔基 6×6 石砖+静态叶轮+顶灯) + 广场枢纽\n' +
    '     (起飞坪/路标石/家向石/冷篝火幂等复写); 风车压平行 specOnly 在册(该\n' +
    '     域自然平地, 高度场消费面滤除, 见 js/adventure-core.js ADV_FLATS 行\n' +
    '     注)。差分专题 = home-build + loot/paths 前滚面(home-build 建场①),\n' +
    '     其余六场景实跑复核逐字不变。 */');
const anchor2 = "  home: 'fe8696d8256a1065e83e8f22d29978d851ab77bbbccf1102530584a84f387825',";
if (!c.includes(anchor2)) throw new Error('anchor2 missing');
c = c.replace(anchor2, "  home: '2fc622b706973cf9828634393da03dc6480b4833f4cae316c9ae893d593b97f0',");
fs.writeFileSync(p1, c);

const p2 = 'test/size-tiers.test.js';
let s = fs.readFileSync(p2, 'utf8');
const anchor3 = '     全部漂移源(k-core 建场① 差分足迹判据在册) */';
if (!s.includes(anchor3)) throw new Error('anchor3 missing');
s = s.replace(anchor3,
    '     全部漂移源(k-core 建场① 差分足迹判据在册);\n' +
    '     T-FOR-13 重登记(2026-12-01, 家区建场): 7746→7752 净 +6——灯柱\n' +
    '     L8 (215,217)/L9 (222,216)/L10 (234,219) 三根柱体与顶格火把入整\n' +
    '     地圈账(旧世界 L9 为 T15 灭灯柱矮账、L8/L10 为草皮空账); 漂移面\n' +
    '     核查 = 家区其余新件(东畦/风车/广场件/屋西小径/食盒/稻草人/鸡窝)\n' +
    '     均不在整地圈窗内零入账, 新旧账本差集恰 6 格实跑核对(added 6 无\n' +
    '     removed 无 changed), §13 快照族随卡更新留痕 */');
const anchor4 = "assert.strictEqual(entries.length, 7746, '展馆账本条目数(T-FOR-15×18 两线合流重登记基线)');";
if (!s.includes(anchor4)) throw new Error('anchor4 missing');
s = s.replace(anchor4,
    "assert.strictEqual(entries.length, 7752, '展馆账本条目数(T-FOR-13 家区件入整地圈 +6 重登记基线)');");
const anchor5 = "assert.strictEqual(h, '49a1f8202375a2a9b0ee8de39c93561a138e08d6940f7f90f84304f822507f39',";
if (!s.includes(anchor5)) throw new Error('anchor5 missing');
s = s.replace(anchor5,
    "assert.strictEqual(h, 'e711185af207c95291cf5c8bb1eeabe9b920d894764d91d3ae69d964f698cb00',");
fs.writeFileSync(p2, s);
console.log('OK: both test files updated');
