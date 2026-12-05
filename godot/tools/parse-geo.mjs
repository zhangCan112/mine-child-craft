// ==== parse-geo.mjs ====
// 名称: parse-geo
// 职责: bedrock geo.json → 精简几何 JSON（bones/cubes/pivot/UV），像素原值不镜像不归一化
// 用法: import { parseGeo } from './parse-geo.mjs'
//       或 node godot/tools/parse-geo.mjs <in.geo.json> <out.json>
// 边界: 零依赖(Node >= 20)；坐标/UV 原值落盘，换算（÷16、X 镜像）在 W7-03 model_builder.gd（R8）
// 格式: ① minecraft:geometry 数组（≥1.12.0）——按 identifier 匹配 geometry.<id>，不匹配取第一个并 warn
//       ② 旧版键 geometry.<name>.v1.8（如 zombie/creeper）——直接取该键
// 精简: neverRender bone（hat/waist/rightItem/leftItem 等辅助骨）不入 bones（zombie 10 → 6，验收口径）；
//       cube mirror: true → mirror_uv: true 保留（W7-03 处理）；
//       盒式 uv [u,v] 自动展开 {box:[u,v,size.x,size.y,size.z]}（面尺寸由 W7-03 按盒式布局表导出）；
//       per-face uv {north:[u,v,w,h],…} 原样保留
import fs from 'node:fs';

function compactCube(c) {
  const out = { origin: c.origin, size: c.size };
  if (c.inflate !== undefined) out.inflate = c.inflate;
  if (typeof c.uv === 'number') {
    // 盒式 UV：旧版数字形（极少数）按 [u,v] 两元处理不适用，报错早停
    throw new Error('不支持的数字形 UV: ' + c.uv);
  } else if (Array.isArray(c.uv)) {
    out.uv = { box: [c.uv[0], c.uv[1], c.size[0], c.size[1], c.size[2]] };
  } else if (c.uv && typeof c.uv === 'object') {
    // per-face：{north:[u,v,w,h],…} 原样保留
    out.uv = { faces: c.uv };
  } else {
    throw new Error('无法识别的 UV 形态: ' + JSON.stringify(c.uv));
  }
  if (c.mirror === true) out.mirror_uv = true;
  return out;
}

function compactBone(b) {
  const out = { name: b.name };
  if (b.parent !== undefined) out.parent = b.parent;
  out.pivot = b.pivot || [0, 0, 0];
  out.rotation = b.rotation || [0, 0, 0];
  if (b.neverRender === true) out.neverRender = true;
  out.cubes = (b.cubes || []).map(compactCube);
  return out;
}

// identifier 按点段匹配：geometry.drowned 精确；geometry.zombie.drowned.v1.16 以 id 为完整点段
function segMatch(identifier, id) {
  if (!identifier) return false;
  const base = identifier.split(':').shift();
  if (base === 'geometry.' + id || base.endsWith('.' + id)) return true; // 含多段 id（humanoid.custom）
  return base.split('.').includes(id);
}

// 从 geo 文件 JSON 中选出目标几何：返回 { description字段集, bones, texturewidth/height, id, warn }
function pickGeometry(json, id) {
  const arr = json['minecraft:geometry'];
  if (Array.isArray(arr)) {
    let g = arr.find((x) => x.description && segMatch(x.description.identifier, id));
    if (!g) {
      g = arr[0];
      console.warn('warn: 未匹配 geometry.' + id + '，取第一个 ' + (g.description && g.description.identifier));
    }
    const d = g.description || {};
    return {
      id,
      texture: [d.texture_width ?? d.texturewidth ?? 64, d.texture_height ?? d.textureheight ?? 32],
      visible_bounds: [d.visible_bounds_width ?? 0, d.visible_bounds_height ?? 0, d.visible_bounds_offset ? d.visible_bounds_offset[1] : 0],
      bones: g.bones || [],
      raw: g,
    };
  }
  // 旧版：geometry.<name>… 单键
  const key = Object.keys(json).find((k) => k.startsWith('geometry.'));
  if (!key) throw new Error('无 minecraft:geometry 也无旧版 geometry.* 键');
  const g = json[key];
  const idOut = key.replace(/^geometry\./, '').replace(/\.v\d+(\.\d+)*$/, '');
  return {
    id: idOut,
    texture: [g.texturewidth ?? 64, g.textureheight ?? 32],
    visible_bounds: [g.visible_bounds_width ?? 0, g.visible_bounds_height ?? 0, g.visible_bounds_offset ? g.visible_bounds_offset[1] : 0],
    bones: g.bones || [],
    raw: g,
  };
}

export function parseGeo(json, id) {
  const picked = pickGeometry(json, id);
  const neverRendered = picked.bones.filter((b) => b.neverRender === true).map((b) => b.name);
  const bones = picked.bones.filter((b) => b.neverRender !== true).map(compactBone);
  return {
    id: picked.id,
    texture: picked.texture,
    visible_bounds: picked.visible_bounds,
    bones,
    // R11 附注：被过滤的辅助骨名单，供 W7-03 对照（不参与渲染）
    filtered_never_render: neverRendered,
  };
}

// CLI：node parse-geo.mjs <in> <out>
if (process.argv[1] && process.argv[1].endsWith('parse-geo.mjs')) {
  const [,, inFile, outFile] = process.argv;
  if (!inFile || !outFile) {
    console.error('用法: node parse-geo.mjs <in.geo.json> <out.json>');
    process.exit(1);
  }
  const json = JSON.parse(fs.readFileSync(inFile, 'utf8'));
  const base = inFile.split(/[\\/]/).pop().replace(/\.geo\.json$/, '');
  const out = parseGeo(json, base);
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ ok: true, id: out.id, bones: out.bones.length, cubes: out.bones.reduce((s, b) => s + b.cubes.length, 0) }));
}
