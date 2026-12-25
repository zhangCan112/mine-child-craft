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
  ['quad a', 200, 300, 380, 420], ['quad b', 560, 300, 720, 420], ['quad c', 900, 300, 1080, 420], ['ground near', 400, 600, 800, 700], ['ground mid', 420, 500, 520, 540], ['sky', 600, 50, 900, 150],
]) console.log(name.padEnd(14), JSON.stringify(avg(x0, y0, x1, y1)));
