// 临时：hud_day 若干单点/区域颜色（心形 HUD 是否同步变暗）
import fs from 'node:fs';
import {decodePng} from '../../godot/tools/bake-block-atlas.mjs';
const img = decodePng(fs.readFileSync(process.argv[2]));
const px = (x, y) => { const o = (y * img.w + x) * 4; return [img.rgba[o], img.rgba[o + 1], img.rgba[o + 2]]; };
let best = [0, 0, 0];
for (let y = 600; y < 630; y++) for (let x = 360; x < 610; x++) { const c = px(x, y); if (c[0] > best[0] && c[0] > c[1] + 60) best = c; }
console.log('heart brightest red', JSON.stringify(best));
console.log('sky top', JSON.stringify(px(640, 20)), 'sky mid', JSON.stringify(px(1100, 200)));
console.log('crosshair', JSON.stringify(px(640, 360)), px(641, 360));
