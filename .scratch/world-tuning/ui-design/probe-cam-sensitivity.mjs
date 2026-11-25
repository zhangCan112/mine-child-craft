/* W1-1 设计探针（只读 · 非交付物）——CAM 参数对「门洞里的视线」与「准心余量」的敏感度。
   做法原样复用 probe-player-framing.mjs 的函数定义（切到它的 A 段之前），只替换 CAM 常量行，
   再用同一套采样函数只算需要的几格（整支原探针跑一遍太慢）。
   前提同原探针：垂直 FOV 72°、人形基座盒、静止站姿、相机满距、不含手持物 / 装甲 / 翼 / 动画；全部纸面推算。
   已知局限：原探针 C 段「准心被人物挡」一列是写死的「否」——本探针不取该列，准心余量自己实算。
   用法：node .scratch/world-tuning/ui-design/probe-cam-sensitivity.mjs */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src0 = fs.readFileSync(path.join(here, 'probe-player-framing.mjs'), 'utf8');
const LINE = 'const CAM = {dist: 3.2, shoulder: 0.55, lift: 0.18};';
const CUT = src0.indexOf("console.log('=== A.");
if (!src0.includes(LINE) || CUT < 0) throw new Error('probe-player-framing.mjs 结构已变，先核对再跑');
const HELPERS = src0.slice(0, CUT);

const VARIANTS = [
  ['现值 3.2 / 0.55 / 0.18', {dist: 3.2, shoulder: 0.55, lift: 0.18}],
  ['shoulder 0.52', {dist: 3.2, shoulder: 0.52, lift: 0.18}],
  ['shoulder 0.50', {dist: 3.2, shoulder: 0.50, lift: 0.18}],
  ['shoulder 0.45（余量为负，只看趋势）', {dist: 3.2, shoulder: 0.45, lift: 0.18}],
  ['shoulder 0.70', {dist: 3.2, shoulder: 0.70, lift: 0.18}],
  ['lift 0.40', {dist: 3.2, shoulder: 0.55, lift: 0.40}],
  ['lift 0.80', {dist: 3.2, shoulder: 0.55, lift: 0.80}],
  ['dist 2.6', {dist: 2.6, shoulder: 0.55, lift: 0.18}],
  ['dist 4.0', {dist: 4.0, shoulder: 0.55, lift: 0.18}],
];

const TAIL = `
const A0 = ASPECTS[0]; /* iPad 五代 4:3 */
for (const s of [0.9375]) {
  const cam = mkCam(1, 0, 0, CAM.dist);
  const r = sample(cam, A0.a, A0.W, A0.H, s, null);
  const ci = Math.floor(A0.W / 2);
  let gap = null;
  for (let i = ci; i >= 0; i--) { let col = false; for (let j = 0; j < A0.H; j++) if (r.mask[j * A0.W + i] === 1) { col = true; break; } if (col) { gap = (ci - i) * A0.pxW / A0.W; break; } }
  out.push('GAP ' + gap.toFixed(0));
}
for (const s of [0.9, 0.9375]) for (const p of [0, -10]) for (const hw of [0.5, 1.0]) {
  const r = sample(mkCam(1, p * RAD, 0, CAM.dist), A0.a, A0.W, A0.H, s, {hw, depth: 2});
  out.push(['WIN', s, p, hw, r.doorN, r.doorBlocked].join(' '));
}
for (const dz0 of [-1, -2, 3]) {
  DOOR_ZO = dz0;
  for (const s of [0.9, 0.9375]) {
    const r = sample(mkCam(1, 0, 0, CAM.dist), A0.a, A0.W, A0.H, s, {hw: 0.5, depth: 2});
    let inWin = 0;
    for (let j = 0; j < A0.H; j++) for (let i = 0; i < A0.W; i++) if (r.doorMask[j * A0.W + i] && r.mask[j * A0.W + i]) inWin++;
    out.push(['C2', s, -dz0, r.doorN, inWin, r.doorBlocked].join(' '));
  }
}
`;
const pct = (a, b) => (100 * a / b).toFixed(1);
for (const [name, cam] of VARIANTS) {
  const out = [];
  vm.runInNewContext(HELPERS.replace(LINE, `const CAM = ${JSON.stringify(cam)};`) + '\n' + TAIL,
      {console, Math, out});
  console.log(`\n## ${name}`);
  for (const l of out) {
    const c = l.split(' ');
    if (c[0] === 'GAP') console.log(`  准心↔人物右缘间距（0.9375，平视）${c[1]} 设备像素`);
    else if (c[0] === 'WIN') console.log(`  站门洞正中 s=${c[1]} pitch ${c[2].padStart(3)} 门宽 ${Number(c[3]) * 2} 格：门洞窗占屏 ${pct(+c[4], 512 * 384)}%  人物占门洞窗 ${pct(+c[5], +c[4])}%  透过门洞可见 ${pct(+c[4] - +c[5], 512 * 384)}%屏`);
    else if (c[0] === 'C2') console.log(`  人物在门外 ${c[2]} 格朝门看 s=${c[1]}：门洞窗占屏 ${pct(+c[3], 512 * 384)}%  人物占窗 ${pct(+c[4], +c[3])}%  透过可见 ${pct(+c[3] - +c[5], 512 * 384)}%屏`);
  }
}
