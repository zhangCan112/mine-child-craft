// 临时：hud_day 下半区绿色像素直方图（定位满光草顶实际渲染色）
import fs from 'node:fs';
import {decodePng} from '../../godot/tools/bake-block-atlas.mjs';
const img = decodePng(fs.readFileSync(process.argv[2]));
const hist = {};
for (let y = 400; y < 640; y++) for (let x = 0; x < 1280; x++) {
  const o = (y * img.w + x) * 4;
  const r = img.rgba[o], g = img.rgba[o + 1], b = img.rgba[o + 2];
  if (g > r && g > b && r > 30) {
    const k = `${r},${g},${b}`;
    hist[k] = (hist[k] || 0) + 1;
  }
}
console.log(JSON.stringify(Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 12)));
