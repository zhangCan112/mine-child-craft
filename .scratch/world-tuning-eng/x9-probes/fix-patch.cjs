'use strict';
/* x9 一次性修复实验的内存补丁(不落盘、不改任何产线文件)。
   applyFix(src, name) 对 js/voxel.js 源码串做「恰好一处」替换后返回; 命中数 ≠ 1 直接抛错(防静默失配)。
   供 x9-probe.mjs(进程内包 fs.readFileSync)与 fix-preload.cjs(node --test 预载钩)共用同一份。
   红线对照: 不动 jump/gravity/flyVert/fallCap, 不动 PLAYER 已裁四项; 只碰自动跳分支(触屏 autoJump 开才有行为)。
   变体分两轮: 第一轮 D/A/B/C 是纸面候选, 被实验否定(A/B/C 在门洞里仍误跳, 见报告);
   第二轮 E/F/G 加了「受阻复核」——以帧末位置为准, 沿输入方向再挪一小步仍撞才算真被挡。 */
const PROBE_OLD = '!collides(pos.x + dx/len*0.45, pos.y+1.05, pos.z + dz/len*0.45)) {';

const RECHECK = 'collides(pos.x + dx*0.05, pos.y, pos.z + dz*0.05) && ';
const OWN = '!collides(pos.x, pos.y+1.05, pos.z) && ';
const AXIS = '!collides(pos.x + (hitX ? Math.sign(dx) : 0)*0.45, pos.y+1.05, pos.z + (hitZ ? Math.sign(dz) : 0)*0.45)) {';
const FWD = '!collides(pos.x + dx*0.45, pos.y+1.05, pos.z + dz*0.45)) {';
const ORIG = '!collides(pos.x + dx/len*0.45, pos.y+1.05, pos.z + dz/len*0.45)) {';

const FIXES = {
  /* D: 只修「双重归一」——dx/dz 已是单位向量, 探测距离回到注释与设计稿说的 0.45 格(与摇杆推幅无关) */
  D: FWD,
  /* A: 自身列也要净空——人物盒正上方(y+1.05)有方块(门楣/低顶)就不自动跳 */
  A: OWN + ORIG,
  /* B: 前探方向改为「受阻轴」而非输入方向——只朝被挡的那根轴探固定 0.45 格 */
  B: AXIS,
  /* C: A + B */
  C: OWN + AXIS,
  /* E: 受阻复核 + 沿受阻轴探固定 0.45 格(顺带修掉双重归一) */
  E: RECHECK + '\n       ' + AXIS,
  /* F: E + 自身列净空 */
  F: RECHECK + OWN + '\n       ' + AXIS,
  /* G(对照): 受阻复核 + 仍沿输入方向探固定 0.45 格 */
  G: RECHECK + '\n       ' + FWD,
};

function applyFix(src, name) {
  const rep = FIXES[name];
  if (!rep) throw new Error('未知修复变体: ' + name);
  const n = src.split(PROBE_OLD).length - 1;
  if (n !== 1) throw new Error('补丁锚点命中数=' + n + '(应为 1), 源码已变, 实验作废');
  return src.replace(PROBE_OLD, () => rep);
}

module.exports = {applyFix, FIXES, PROBE_OLD};
