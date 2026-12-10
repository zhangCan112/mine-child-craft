import fs from 'node:fs';

function compactCube(c) {
  const out = { origin: c.origin, size: c.size };
  if (c.inflate !== undefined) out.inflate = c.inflate;
  if (typeof c.uv === 'number') {
    throw new Error('不支持的数字形 UV: ' + c.uv);
  } else if (Array.isArray(c.uv)) {
    out.uv = { box: [c.uv[0], c.uv[1], c.size[0], c.size[1], c.size[2]] };
  } else if (c.uv && typeof c.uv === 'object') {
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

function segMatch(identifier, id) {
  if (!identifier) return false;
  const base = identifier.split(':').shift();
  if (base === 'geometry.' + id || base.endsWith('.' + id)) return true;
  return base.split('.').includes(id);
}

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
    filtered_never_render: neverRendered,
  };
}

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
