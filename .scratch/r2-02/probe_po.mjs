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
  ['PO grass near', 300, 560, 600, 620], ['PO grass right', 1050, 560, 1250, 640], ['PO water', 600, 500, 850, 580], ['PO black face', 300, 440, 480, 500], ['PO bank grass', 560, 420, 840, 440], ['PO sand', 600, 430, 800, 460],
]) console.log(name.padEnd(20), JSON.stringify(avg(x0, y0, x1, y1)));
