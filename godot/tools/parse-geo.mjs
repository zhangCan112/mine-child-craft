import fs from 'node:fs';

function compactCube(c, boneMirror, boneInflate) {
  const out = { origin: c.origin, size: c.size };
  const inflate = c.inflate !== undefined ? c.inflate : boneInflate;
  if (inflate !== undefined) out.inflate = inflate;
  if (c.pivot !== undefined) out.pivot = c.pivot;
  if (c.rotation !== undefined) out.rotation = c.rotation;
  if (typeof c.uv === 'number') {
    throw new Error('不支持的数字形 UV: ' + c.uv);
  } else if (Array.isArray(c.uv)) {
    out.uv = { box: [c.uv[0], c.uv[1], c.size[0], c.size[1], c.size[2]] };
  } else if (c.uv && typeof c.uv === 'object') {
    out.uv = { faces: c.uv };
  } else {
    throw new Error('无法识别的 UV 形态: ' + JSON.stringify(c.uv));
  }
  if (c.mirror === true || (c.mirror === undefined && boneMirror === true)) out.mirror_uv = true;
  return out;
}

function compactBone(b) {
  const out = { name: b.name };
  if (b.parent !== undefined) out.parent = b.parent;
  out.pivot = b.pivot || [0, 0, 0];
  out.rotation = b.rotation || [0, 0, 0];
  if (b.bind_pose_rotation !== undefined) out.bind_pose_rotation = b.bind_pose_rotation;
  if (b.hidden === true) out.hidden = true;
  if (b.translucent === true) out.translucent = true;
  if (b.neverRender === true) out.neverRender = true;
  out.cubes = (b.cubes || []).map((c) => compactCube(c, b.mirror === true, b.inflate));
  return out;
}

function segMatch(identifier, id) {
  if (!identifier || !id) return false;
  const base = identifier.split(':').shift();
  if (base === 'geometry.' + id || base.endsWith('.' + id)) return true;
  const parts = base.split('.');
  if (parts.includes(id)) return true;
  return id.split('.').every((seg) => parts.includes(seg));
}

function stripVersion(name) {
  return name.replace(/^geometry\./, '').replace(/\.v\d+(\.\d+)*$/, '');
}

function geoEntries(json) {
  const arr = json['minecraft:geometry'];
  if (Array.isArray(arr)) {
    return arr.map((g) => ({ g, key: null, ident: g.description ? g.description.identifier : undefined }));
  }
  return Object.keys(json)
    .filter((k) => k.startsWith('geometry.'))
    .map((k) => ({ g: json[k], key: k, ident: k }));
}

function pickEntry(entries, id) {
  let hit = entries.find((e) => e.ident === id || (e.key !== null && e.key === id));
  if (!hit) hit = entries.find((e) => e.key !== null && e.key.split(':')[0] === id);
  if (!hit) hit = entries.find((e) => segMatch(e.ident, id));
  if (!hit) {
    hit = entries[0];
    console.warn('warn: 未匹配 geometry.' + id + '，取第一个 ' + (hit.ident || ''));
  }
  return hit;
}

function findParentEntry(json, name) {
  const entries = geoEntries(json);
  const hit = entries.find((e) => e.ident === name)
    || entries.find((e) => stripVersion(e.ident || '') === stripVersion(name) && !e.ident.includes(':'));
  return hit || null;
}

function mergeBones(parentBones, childBones, opts) {
  const out = parentBones.map((b) => ({ ...b, cubes: (b.cubes || []).slice() }));
  const names = new Set(out.map((b) => b.name));
  if (opts.childBonePrefix) {
    for (const cb of childBones) {
      const nb = { ...cb, cubes: (cb.cubes || []).slice() };
      nb.name = opts.childBonePrefix + cb.name;
      const anchor = names.has(cb.name) ? cb.name
        : (cb.parent !== undefined && names.has(cb.parent) ? cb.parent : null);
      if (anchor !== null) nb.parent = anchor;
      else delete nb.parent;
      out.push(nb);
    }
    return out;
  }
  for (const cb of childBones) {
    const hit = out.find((b) => b.name === cb.name);
    if (hit && cb.reset !== true) {
      for (const [k, v] of Object.entries(cb)) {
        if (k === 'cubes' || v === undefined) continue;
        hit[k] = v;
      }
      hit.cubes = [...hit.cubes, ...(cb.cubes || [])];
    } else {
      out.push({ ...cb, cubes: (cb.cubes || []).slice() });
    }
  }
  return out;
}

function resolveGeo(json, id, opts, seen) {
  const entries = geoEntries(json);
  if (!entries.length) throw new Error('无 minecraft:geometry 也无旧版 geometry.* 键');
  const entry = pickEntry(entries, id);
  const g = entry.g;
  const ident = entry.ident || '';
  const desc = g.description || {};
  const picked = {
    id: entry.key !== null
      ? entry.key.split(':')[0].replace(/^geometry\./, '').replace(/\.v\d+(\.\d+)*$/, '')
      : id,
    texture: [
      desc.texture_width ?? desc.texturewidth ?? g.texturewidth ?? 64,
      desc.texture_height ?? desc.textureheight ?? g.textureheight ?? 32,
    ],
    visible_bounds: [
      desc.visible_bounds_width ?? g.visible_bounds_width ?? 0,
      desc.visible_bounds_height ?? g.visible_bounds_height ?? 0,
      (desc.visible_bounds_offset ?? g.visible_bounds_offset)
        ? (desc.visible_bounds_offset ?? g.visible_bounds_offset)[1]
        : 0,
    ],
    bones: (g.bones || []).map((b) => ({ ...b, cubes: (b.cubes || []).slice() })),
  };
  if (ident.includes(':')) {
    const parentName = ident.split(':').slice(1).join(':');
    if (seen.has(parentName)) throw new Error('geometry 继承环: ' + parentName);
    const childSeen = new Set(seen);
    childSeen.add(parentName);
    let parentJson = null;
    if (findParentEntry(json, parentName)) parentJson = json;
    else if (typeof opts.resolveParent === 'function') parentJson = opts.resolveParent(parentName);
    if (!parentJson) throw new Error('找不到父几何 ' + parentName);
    const parent = resolveGeo(parentJson, parentName, opts, childSeen);
    picked.bones = mergeBones(parent.bones, picked.bones, opts);
  }
  return picked;
}

export function parseGeo(json, id, opts = {}) {
  const seed = geoEntries(json).some((e) => e.ident === id) ? id : '';
  const picked = resolveGeo(json, id, opts, seed ? new Set([seed]) : new Set());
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
