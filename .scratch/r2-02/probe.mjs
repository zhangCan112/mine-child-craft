// 临时：读 hud_day.png 若干区域平均色（复用烘焙器 PNG 解码）
import fs from 'node:fs';
import {decodePng} from '../../godot/tools/bake-block-atlas.mjs';
const img = decodePng(fs.readFileSync(process.argv[2]));
const avg = (x0, y0, x1, y1) => {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const o = (y * img.w + x) * 4; r += img.rgba[o]; g += img.rgba[o + 1]; b += img.rgba[o + 2]; n++;
  }
  return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
};
for (const [name, x0, y0, x1, y1] of [
  ['left slope dirt', 20, 500, 200, 540], ['left slope lower', 20, 545, 200, 575], ['right slope', 860, 470, 960, 520],
  ['trunk', 515, 360, 545, 400], ['grass ground A', 400, 430, 800, 470], ['grass ground B', 100, 580, 350, 640], ['grass ground near', 300, 640, 800, 690], ['sky', 600, 50, 900, 150], ['far terrace wall', 230, 360, 330, 380],
]) console.log(name.padEnd(20), JSON.stringify(avg(x0, y0, x1, y1)));
