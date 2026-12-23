extends RefCounted

const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const SZ := 16
const CELL_PX := 16
const UV_SPAN := 15

const _NORMALS := [
	Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0),
	Vector3(0, -1, 0), Vector3(0, 0, 1), Vector3(0, 0, -1),
]

const _CORNERS := [
	[[1, 0, 0, 0, 0], [1, 1, 0, 0, 1], [1, 1, 1, 1, 1], [1, 0, 1, 1, 0]],
	[[0, 0, 1, 1, 0], [0, 1, 1, 1, 1], [0, 1, 0, 0, 1], [0, 0, 0, 0, 0]],
	[[0, 1, 1, 0, 1], [1, 1, 1, 1, 1], [1, 1, 0, 1, 0], [0, 1, 0, 0, 0]],
	[[0, 0, 0, 0, 0], [1, 0, 0, 1, 0], [1, 0, 1, 1, 1], [0, 0, 1, 0, 1]],
	[[1, 0, 1, 1, 0], [1, 1, 1, 1, 1], [0, 1, 1, 0, 1], [0, 0, 1, 0, 0]],
	[[0, 0, 0, 0, 0], [0, 1, 0, 0, 1], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]],
]

const _FLIP_U := [true, false, false, false, false, true]
const _FLIP_V := [true, true, false, false, true, true]

const _U_AXIS := [2, 2, 0, 0, 0, 0]
const _V_AXIS := [1, 1, 2, 2, 1, 1]

const _PART_EPS: float = 1.0 / 1000
const _FULL_UV: Array = [0, 0, 1, 1]

static func _part_cell(entry: Dictionary, over: Dictionary, slot: StringName, grid: int, size: float,
		fallback: int) -> int:
	var rect_v: Variant = over.get(slot, entry.get(slot, null))
	if not (rect_v is Array) or (rect_v as Array).size() < 4:
		return fallback
	var rect: Array = rect_v
	var cx := int(round(float(rect[0]) * size / float(CELL_PX)))
	var cy := int(round(float(rect[1]) * size / float(CELL_PX)))
	return cx + cy * grid

static func _emit_parts(parts: Array[Dictionary], state, cell: Vector3i, sec, dst: Array,
		atlas_map: Dictionary, grid: int, inv: float, a: float, is_trans: bool, sky_border: Array,
		block_border: Array) -> int:
	var entry_v: Variant = atlas_map.get(state.def_id, atlas_map.get(String(state.def_id), null))
	var entry: Dictionary = entry_v if entry_v is Dictionary else {}
	var over := Mesher.state_override(entry, state)
	var meta_v: Variant = atlas_map.get("_meta", null)
	var size := float(Mesher.ATLAS_PX)
	if meta_v is Dictionary and (meta_v as Dictionary).has("size"):
		size = float((meta_v as Dictionary)["size"])
	var fallback := absi(hash(String(state.def_id))) % maxi(grid * grid, 1)
	var count := 0
	for part: Dictionary in parts:
		var cell_no := _part_cell(entry, over, StringName(String(part.get("tex", ""))), grid, size, fallback)
		if cell_no < 0:
			continue
		count += _emit_part(dst, sec, sky_border, block_border, cell, part["box"], cell_no,
			int(part.get("rot", 0)), part.get("uv", _FULL_UV), grid, inv, a, is_trans, _slope_of(part))
	return count

static func _slope_of(part: Dictionary) -> Vector3i:
	var v: Variant = part.get("slope", null)
	if v is Array and (v as Array).size() == 3:
		var a: Array = v
		return Vector3i(int(a[0]), int(a[1]), int(a[2]))
	return Vector3i.ZERO

static func _emit_part(dst: Array, sec, sky_border: Array, block_border: Array, cell: Vector3i, box: Array,
		cell_no: int, rot: int, uv: Array, grid: int, inv: float, a: float, is_trans: bool,
		slope: Vector3i = Vector3i.ZERO) -> int:
	var x0 := float(box[0])
	var y0 := float(box[1])
	var z0 := float(box[2])
	var x1 := float(box[3])
	var y1 := float(box[3 + 1])
	var z1 := float(box[3 + 2])
	var sx := maxf(x1 - x0, 0)
	var sy := maxf(y1 - y0, 0)
	var sz := maxf(z1 - z0, 0)
	var flat_y := sy <= _PART_EPS
	var flat_x := sx <= _PART_EPS
	var faces: Array = []
	faces.assign(range(_NORMALS.size()))
	if slope != Vector3i.ZERO:
		faces = [2, 3]
	elif flat_y:
		faces = [2, 3]
	elif flat_x:
		faces = [0, 1]
	elif sz <= _PART_EPS:
		faces = [4, _NORMALS.size() - 1]
	var span_u := sx if sx > 0 else 1.0
	var span_v := sy if sy > 0 else 1.0
	var span_w := sz if sz > 0 else 1.0
	var cu_px: int = (cell_no % grid) * CELL_PX
	var cv_px: int = (cell_no / grid) * CELL_PX
	var uv_u0 := float(uv[0]) * CELL_PX
	var uv_v0 := float(uv[1]) * CELL_PX
	var uv_du := maxf(float(uv[2]) * CELL_PX - uv_u0 - 1.0, 0)
	var uv_dv := maxf(float(uv[3]) * CELL_PX - uv_v0 - 1.0, 0)
	var count := 0
	for f_v: Variant in faces:
		var f: int = f_v
		var nrm: Vector3 = _NORMALS[f]
		var probe: Vector3 = nrm if (f == 2 or f == 3) else Vector3.ZERO
		var bl: float = _light_at(sec, block_border, sky_border, cell, probe, f, true)
		var skl: float = _light_at(sec, block_border, sky_border, cell, probe, f, false)
		var col := Color(bl, skl, 1.0, 0)
		var pos: Array = []
		var uvs: Array = []
		for k in range(4):
			var cc: Array = _CORNERS[f][k]
			var px: float = x1 if int(cc[0]) == 1 else x0
			var pz: float = z1 if int(cc[2]) == 1 else z0
			var py: float = y1 if int(cc[1]) == 1 else y0
			if slope != Vector3i.ZERO:
				py = y0 + (y1 - y0) * _climb_of(slope, int(cc[0]), int(cc[2]))
			pos.append(Vector3(cell) + Vector3(px, py, pz))
			var fa := (px - x0) / span_u
			var fb := (py - y0) / span_v
			var fw := (pz - z0) / span_w
			var sa := fa
			var sb := fw
			if flat_x:
				sa = fw
				sb = fb
			elif not flat_y:
				sb = fb
			match rot:
				90:
					var turn := sa
					sa = 1.0 - sb
					sb = turn
				180:
					sa = 1.0 - sa
					sb = 1.0 - sb
				270:
					var turn2 := sb
					sb = 1.0 - sa
					sa = turn2
			uvs.append(Vector2((cu_px + uv_u0 + 0.5 + sa * uv_du) * inv,
				(cv_px + uv_v0 + 0.5 + sb * uv_dv) * inv))
		_quad(dst, nrm, col, pos, uvs, a, is_trans)
		count += 1
	return count

static func _climb_of(slope: Vector3i, cx: int, cz: int) -> float:
	if slope.x != 0:
		return float(cx) if slope.x > 0 else 1.0 - float(cx)
	return float(cz) if slope.z > 0 else 1.0 - float(cz)

static func alpha_map() -> Dictionary:
	var v: Variant = _Rule.value(&"translucent_alpha")
	var out: Dictionary = {}
	if v is Dictionary:
		for k: Variant in (v as Dictionary):
			out[StringName(String(k))] = (v as Dictionary)[k]
	return out

static func empty_surface() -> Array:
	var a := Array()
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = PackedVector3Array()
	a[Mesh.ARRAY_NORMAL] = PackedVector3Array()
	a[Mesh.ARRAY_COLOR] = PackedColorArray()
	a[Mesh.ARRAY_TEX_UV] = PackedVector2Array()
	a[Mesh.ARRAY_INDEX] = PackedInt32Array()
	return a

static func build_custom(sec, sky_border: Array, block_border: Array, atlas_map: Dictionary, atlas_grid: int) -> Dictionary:
	var solid := empty_surface()
	var trans := empty_surface()
	var faces := 0
	if _has_custom_kind(sec):
		var alpha := alpha_map()
		var grid := maxi(atlas_grid, 1)
		var inv := 1.0 / float(grid * CELL_PX)
		for i in range(sec.ids.size()):
			var id: int = sec.ids[i]
			if id == 0:
				continue
			var state: McBlockState = sec.pal[id]
			if state.def_id == &"":
				continue
			var def: McBlockDef = state.def()
			if def == null or def.render_kind != &"custom":
				continue
			var cell := Vector3i(i & 15, i >> 8, (i >> 4) & 15)
			var is_trans: bool = alpha.has(state.def_id)
			var a: float = float(alpha.get(state.def_id, 1.0)) if is_trans else 1.0
			var dst: Array = trans if is_trans else solid
			var made := _emit_scene_cell(sec, cell, i, dst, a, is_trans)
			if not made:
				faces += _emit_boxes(state, def, cell, sec, dst, atlas_map, grid, inv, a, is_trans, sky_border, block_border)
			else:
				faces += 1
	return {"solid": solid, "translucent": trans, "faces": faces}

static func merge_surface(base: Array, extra: Array) -> Array:
	var ev: Variant = extra[Mesh.ARRAY_VERTEX] if extra.size() > Mesh.ARRAY_VERTEX else null
	if not (ev is PackedVector3Array) or (ev as PackedVector3Array).is_empty():
		return base
	var bv: PackedVector3Array = base[Mesh.ARRAY_VERTEX]
	var base_nv: int = bv.size()
	var extra_nv: int = (ev as PackedVector3Array).size()
	var out := base.duplicate()
	out[Mesh.ARRAY_VERTEX] = bv + (ev as PackedVector3Array)
	out[Mesh.ARRAY_NORMAL] = (base[Mesh.ARRAY_NORMAL] as PackedVector3Array) + (extra[Mesh.ARRAY_NORMAL] as PackedVector3Array)
	out[Mesh.ARRAY_COLOR] = (base[Mesh.ARRAY_COLOR] as PackedColorArray) + (extra[Mesh.ARRAY_COLOR] as PackedColorArray)
	out[Mesh.ARRAY_TEX_UV] = (base[Mesh.ARRAY_TEX_UV] as PackedVector2Array) + (extra[Mesh.ARRAY_TEX_UV] as PackedVector2Array)
	var buv2: Variant = base[Mesh.ARRAY_TEX_UV2]
	var euv2: Variant = extra[Mesh.ARRAY_TEX_UV2] if extra.size() > Mesh.ARRAY_TEX_UV2 else null
	if buv2 is PackedVector2Array or euv2 is PackedVector2Array:
		var nuv2 := PackedVector2Array()
		if buv2 is PackedVector2Array:
			nuv2.append_array(buv2 as PackedVector2Array)
		else:
			nuv2.resize(base_nv)
		if euv2 is PackedVector2Array:
			nuv2.append_array(euv2 as PackedVector2Array)
		else:
			var pad := PackedVector2Array()
			pad.resize(extra_nv)
			nuv2.append_array(pad)
		out[Mesh.ARRAY_TEX_UV2] = nuv2
	var bi: PackedInt32Array = (base[Mesh.ARRAY_INDEX] as PackedInt32Array).duplicate()
	var ei: PackedInt32Array = extra[Mesh.ARRAY_INDEX]
	for j in range(ei.size()):
		bi.append(ei[j] + base_nv)
	out[Mesh.ARRAY_INDEX] = bi
	return out

static func split_translucent(sec, decor: Array, solid: Array) -> Dictionary:
	var alpha := alpha_map()
	var trans := empty_surface()
	var out := {"decor": decor, "solid": solid, "translucent": trans}
	if alpha.is_empty():
		return out
	var pn: int = sec.pal.size()
	var pal_alpha := PackedFloat32Array()
	pal_alpha.resize(pn)
	var hit_solid := false
	var hit_decor := false
	for i in range(1, pn):
		var s: McBlockState = sec.pal[i]
		if s.def_id == &"" or not alpha.has(s.def_id):
			continue
		pal_alpha[i] = float(alpha[s.def_id])
		var d := s.def()
		if d != null and (d.render_kind == &"box" or (d.render_kind == &"cube" and not d.is_fluid)):
			hit_solid = true
		else:
			hit_decor = true
	if not hit_solid and not hit_decor:
		return out
	if hit_decor and not (decor[Mesh.ARRAY_VERTEX] as PackedVector3Array).is_empty():
		out["decor"] = _route_fast(sec.ids, pal_alpha, decor, trans)
	if hit_solid and not (solid[Mesh.ARRAY_VERTEX] as PackedVector3Array).is_empty():
		out["solid"] = _route_fast(sec.ids, pal_alpha, solid, trans)
	out["translucent"] = trans
	return out

static func sub_collision_boxes(sec) -> PackedFloat32Array:
	var out := PackedFloat32Array()
	var shapes_v: Variant = _Rule.value(&"block_shapes")
	if not (shapes_v is Dictionary) or (shapes_v as Dictionary).is_empty():
		return out
	var pn: int = sec.pal.size()
	var cached: Array = []
	cached.resize(pn)
	var any_sub := false
	for p in range(1, pn):
		var state: McBlockState = sec.pal[p]
		if state == null or state.is_air():
			cached[p] = []
			continue
		var def: McBlockDef = state.def()
		if def == null or def.is_fluid or def.hitbox == "none" or _BlockShapes.is_decal(def) \
				or (def.hitbox == "full" and def.render_kind != &"box"):
			cached[p] = []
			continue
		if _BlockShapes.is_full_cube(state):
			cached[p] = []
		else:
			var bx := _BlockShapes.boxes_for(state)
			cached[p] = bx
			if not bx.is_empty():
				any_sub = true
	if not any_sub:
		return out
	var ids: PackedByteArray = sec.ids
	for i in range(ids.size()):
		var id: int = ids[i]
		if id == 0:
			continue
		var boxes: Array = cached[id]
		if boxes.is_empty():
			continue
		var x := i & 15
		var y := i >> 8
		var z := (i >> 4) & 15
		for b: AABB in boxes:
			out.append(float(x) + b.position.x)
			out.append(float(y) + b.position.y)
			out.append(float(z) + b.position.z)
			out.append(float(x) + b.end.x)
			out.append(float(y) + b.end.y)
			out.append(float(z) + b.end.z)
	return out

static func _has_custom_kind(sec) -> bool:
	for s: McBlockState in sec.pal:
		if s.def_id == &"":
			continue
		var def: McBlockDef = s.def()
		if def != null and def.render_kind == &"custom":
			return true
	return false

static func _palette_hits(sec, alpha: Dictionary) -> bool:
	for s: McBlockState in sec.pal:
		if s.def_id != &"" and alpha.has(s.def_id):
			return true
	return false

static func _emit_boxes(state, def, cell: Vector3i, sec, dst: Array, atlas_map: Dictionary, grid: int, inv: float, a: float, is_trans: bool, sky_border: Array, block_border: Array) -> int:
	var parts := _BlockShapes.parts_for(state)
	if not parts.is_empty():
		return _emit_parts(parts, state, cell, sec, dst, atlas_map, grid, inv, a, is_trans, sky_border, block_border)
	var cells: PackedInt32Array = Mesher.face_cells(def.id, false, atlas_map, grid, state)
	var boxes := _BlockShapes.boxes_for(state)
	var count := 0
	for box: AABB in boxes:
		for f in range(6):
			var nrm: Vector3 = _NORMALS[f]
			var bl: float = _light_at(sec, block_border, sky_border, cell, nrm, f, true)
			var skl: float = _light_at(sec, block_border, sky_border, cell, nrm, f, false)
			var col := Color(bl, skl, 1.0, 0)
			var cell_no: int = cells[f]
			if cell_no < 0:
				cell_no = 0
			var cu_px: int = (cell_no % grid) * CELL_PX
			var cv_px: int = (cell_no / grid) * CELL_PX
			var flip_u: bool = _FLIP_U[f]
			var flip_v: bool = _FLIP_V[f]
			var ua: int = _U_AXIS[f]
			var va: int = _V_AXIS[f]
			var fu_lo: float = box.position[ua]
			var fu_hi: float = box.end[ua]
			var fv_lo: float = box.position[va]
			var fv_hi: float = box.end[va]
			if flip_u:
				fu_lo = 1.0 - fu_hi
				fu_hi = 1.0 - box.position[ua]
			if flip_v:
				fv_lo = 1.0 - fv_hi
				fv_hi = 1.0 - box.position[va]
			var pos: Array = []
			var uvs: Array = []
			for k in range(4):
				var cc: Array = _CORNERS[f][k]
				var px: float = box.end.x if int(cc[0]) == 1 else box.position.x
				var py: float = box.end.y if int(cc[1]) == 1 else box.position.y
				var pz: float = box.end.z if int(cc[2]) == 1 else box.position.z
				pos.append(Vector3(cell) + Vector3(px, py, pz))
				var cu_i: int = int(cc[3])
				var cv_i: int = int(cc[4])
				var fu: float = float(1 - cu_i) if flip_u else float(cu_i)
				var fv: float = float(1 - cv_i) if flip_v else float(cv_i)
				var fu_w: float = fu_lo + fu * (fu_hi - fu_lo)
				var fv_w: float = fv_lo + fv * (fv_hi - fv_lo)
				uvs.append(Vector2((cu_px + 0.5 + fu_w * UV_SPAN) * inv, (cv_px + 0.5 + fv_w * UV_SPAN) * inv))
			_quad(dst, nrm, col, pos, uvs, a, is_trans)
			count += 1
	return count

static func _light_at(sec, block_border: Array, sky_border: Array, cell: Vector3i, nrm: Vector3, f: int, block_ch: bool) -> float:
	var nx: int = cell.x + int(nrm.x)
	var ny: int = cell.y + int(nrm.y)
	var nz: int = cell.z + int(nrm.z)
	if nx >= 0 and nx < SZ and ny >= 0 and ny < SZ and nz >= 0 and nz < SZ:
		var ni := nx + SZ * (nz + SZ * ny)
		return float(sec.block_light[ni]) / 15 if block_ch else float(sec.sky[ni]) / 15
	var u: int
	var v: int
	if int(nrm.x) != 0:
		u = nz
		v = ny
	elif int(nrm.y) != 0:
		u = nx
		v = nz
	else:
		u = nx
		v = ny
	var bi := u + 16 * v
	return float(block_border[f][bi]) / 15 if block_ch else float(sky_border[f][bi]) / 15

static func _quad(dst: Array, nrm: Vector3, col: Color, pos: Array, uvs: Array, a: float, is_trans: bool) -> void:
	var verts: PackedVector3Array = dst[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = dst[Mesh.ARRAY_NORMAL]
	var cols: PackedColorArray = dst[Mesh.ARRAY_COLOR]
	var uv_a: PackedVector2Array = dst[Mesh.ARRAY_TEX_UV]
	var idx: PackedInt32Array = dst[Mesh.ARRAY_INDEX]
	var b: int = verts.size()
	for k in range(4):
		verts.append(pos[k])
		norms.append(nrm)
		cols.append(col)
		uv_a.append(uvs[k])
	idx.append(b)
	idx.append(b + 3)
	idx.append(b + 2)
	idx.append(b)
	idx.append(b + 2)
	idx.append(b + 1)
	if is_trans:
		var uv2_v: Variant = dst[Mesh.ARRAY_TEX_UV2]
		var uv2: PackedVector2Array = uv2_v if uv2_v is PackedVector2Array else PackedVector2Array()
		for k in range(4):
			uv2.append(Vector2(a, 0))
		dst[Mesh.ARRAY_TEX_UV2] = uv2
	dst[Mesh.ARRAY_VERTEX] = verts
	dst[Mesh.ARRAY_NORMAL] = norms
	dst[Mesh.ARRAY_COLOR] = cols
	dst[Mesh.ARRAY_TEX_UV] = uv_a
	dst[Mesh.ARRAY_INDEX] = idx

static func _emit_scene_cell(sec, cell: Vector3i, ci: int, dst: Array, a: float, is_trans: bool) -> bool:
	var state: McBlockState = sec.pal[sec.ids[ci]]
	var def: McBlockDef = state.def()
	var entry := _variant_of(state, def)
	var scene_v: Variant = entry.get("scene", def.visual)
	if scene_v == null:
		return false
	var ps: PackedScene = null
	if scene_v is PackedScene:
		ps = scene_v
	else:
		ps = load(String(scene_v)) as PackedScene
	if ps == null:
		return false
	var rot_y: float = float(entry.get("rot_y", 0))
	var inst := ps.instantiate()
	var basis := Basis(Vector3(0, 1, 0), rot_y)
	var bl: float = float(sec.block_light[ci]) / 15
	var skl: float = float(sec.sky[ci]) / 15
	var col := Color(bl, skl, 1.0, 0)
	var emitted := false
	var meshes: Array = inst.find_children("*", "MeshInstance3D", true, false)
	if inst is MeshInstance3D:
		meshes.push_front(inst)
	var rot_xf := Transform3D(basis, Vector3.ZERO)
	for n_v: Variant in meshes:
		var mi := n_v as MeshInstance3D
		if mi == null or mi.mesh == null:
			continue
		var xf := rot_xf * _node_xf_to(inst, mi)
		for arrays_v: Variant in _scene_surfaces(mi.mesh):
			if not (arrays_v is Array):
				continue
			var arrays: Array = arrays_v
			if _append_scene_arrays(dst, arrays, xf, Vector3(cell), col, a, is_trans):
				emitted = true
	inst.free()
	return emitted

static func _scene_surfaces(m: Mesh) -> Array:
	var out: Array = []
	if m is ArrayMesh:
		for s in range(m.get_surface_count()):
			out.append(m.surface_get_arrays(s))
	elif m is PrimitiveMesh:
		out.append(m.get_mesh_arrays())
	return out

static func _node_xf_to(root: Node, n: Node) -> Transform3D:
	var xf := Transform3D()
	var cur: Node = n
	while cur != null and cur != root:
		if cur is Node3D:
			xf = (cur as Node3D).transform * xf
		cur = cur.get_parent()
	return xf

static func _append_scene_arrays(dst: Array, arrays: Array, xf: Transform3D, offset: Vector3, col: Color, a: float, is_trans: bool) -> bool:
	var verts_v: Variant = arrays[Mesh.ARRAY_VERTEX]
	if not (verts_v is PackedVector3Array):
		return false
	var src_v: PackedVector3Array = verts_v
	if src_v.is_empty():
		return false
	var norms := PackedVector3Array()
	var norms_v: Variant = arrays[Mesh.ARRAY_NORMAL]
	if norms_v is PackedVector3Array:
		norms = norms_v
	var uvs := PackedVector2Array()
	var uvs_v: Variant = arrays[Mesh.ARRAY_TEX_UV]
	if uvs_v is PackedVector2Array and (uvs_v as PackedVector2Array).size() == src_v.size():
		uvs = uvs_v
	while uvs.size() < src_v.size():
		uvs.append(Vector2.ZERO)
	var idx := PackedInt32Array()
	var idx_v: Variant = arrays[Mesh.ARRAY_INDEX]
	if idx_v is PackedInt32Array:
		idx = idx_v
	if idx.is_empty():
		for j in range(src_v.size()):
			idx.append(j)
	var verts := PackedVector3Array()
	var norms_out := PackedVector3Array()
	var cols := PackedColorArray()
	var uvs_out := PackedVector2Array()
	for j in range(src_v.size()):
		verts.append(offset + xf * src_v[j])
		if j < norms.size():
			norms_out.append((xf.basis * norms[j]).normalized())
		else:
			norms_out.append(Vector3(0, 1, 0))
		cols.append(col)
		uvs_out.append(uvs[j])
	var quad := empty_surface()
	quad[Mesh.ARRAY_VERTEX] = verts
	quad[Mesh.ARRAY_NORMAL] = norms_out
	quad[Mesh.ARRAY_COLOR] = cols
	quad[Mesh.ARRAY_TEX_UV] = uvs_out
	quad[Mesh.ARRAY_INDEX] = idx
	if is_trans:
		var uv2 := PackedVector2Array()
		for j in range(verts.size()):
			uv2.append(Vector2(a, 0))
		quad[Mesh.ARRAY_TEX_UV2] = uv2
	var b: int = (dst[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	var idx2 := PackedInt32Array()
	for j in range(idx.size()):
		idx2.append(idx[j] + b)
	quad[Mesh.ARRAY_INDEX] = idx2
	_paste(dst, quad)
	return true

static func _paste(dst: Array, part: Array) -> void:
	dst[Mesh.ARRAY_VERTEX] = (dst[Mesh.ARRAY_VERTEX] as PackedVector3Array) + (part[Mesh.ARRAY_VERTEX] as PackedVector3Array)
	dst[Mesh.ARRAY_NORMAL] = (dst[Mesh.ARRAY_NORMAL] as PackedVector3Array) + (part[Mesh.ARRAY_NORMAL] as PackedVector3Array)
	dst[Mesh.ARRAY_COLOR] = (dst[Mesh.ARRAY_COLOR] as PackedColorArray) + (part[Mesh.ARRAY_COLOR] as PackedColorArray)
	dst[Mesh.ARRAY_TEX_UV] = (dst[Mesh.ARRAY_TEX_UV] as PackedVector2Array) + (part[Mesh.ARRAY_TEX_UV] as PackedVector2Array)
	var uv2_v: Variant = part[Mesh.ARRAY_TEX_UV2]
	if uv2_v is PackedVector2Array:
		var d_uv2: Variant = dst[Mesh.ARRAY_TEX_UV2]
		var acc: PackedVector2Array = (d_uv2 as PackedVector2Array) if d_uv2 is PackedVector2Array else PackedVector2Array()
		dst[Mesh.ARRAY_TEX_UV2] = acc + (uv2_v as PackedVector2Array)
	dst[Mesh.ARRAY_INDEX] = (dst[Mesh.ARRAY_INDEX] as PackedInt32Array) + (part[Mesh.ARRAY_INDEX] as PackedInt32Array)

static func _variant_of(state, def: McBlockDef) -> Dictionary:
	var out: Dictionary = {}
	var found := false
	for ev: Variant in def.variants:
		if not (ev is Dictionary):
			continue
		var entry: Dictionary = ev
		var props_v: Variant = entry.get("props", {})
		if not (props_v is Dictionary):
			continue
		var ok := true
		for k: Variant in (props_v as Dictionary):
			if state.get_prop(k) != (props_v as Dictionary)[k]:
				ok = false
				break
		if ok:
			out = entry
			found = true
			break
	if not found:
		if def.visual == null:
			return {}
		out = {"scene": def.visual}
	return out

static func split_translucent_pal(ids: PackedByteArray, pal_alpha: PackedFloat32Array,
		hit_decor: bool, hit_solid: bool, decor: Array, solid: Array) -> Dictionary:
	var trans := empty_surface()
	var out := {"decor": decor, "solid": solid, "translucent": trans}
	if not hit_decor and not hit_solid:
		return out
	if hit_decor and not (decor[Mesh.ARRAY_VERTEX] as PackedVector3Array).is_empty():
		out["decor"] = _route_fast(ids, pal_alpha, decor, trans)
	if hit_solid and not (solid[Mesh.ARRAY_VERTEX] as PackedVector3Array).is_empty():
		out["solid"] = _route_fast(ids, pal_alpha, solid, trans)
	out["translucent"] = trans
	return out

static func _route_fast(sec_ids: PackedByteArray, pal_alpha: PackedFloat32Array, src: Array, trans: Array) -> Array:
	var verts: PackedVector3Array = src[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = src[Mesh.ARRAY_NORMAL]
	var cols: PackedColorArray = src[Mesh.ARRAY_COLOR]
	var uvs: PackedVector2Array = src[Mesh.ARRAY_TEX_UV]
	var idx: PackedInt32Array = src[Mesh.ARRAY_INDEX]
	var kept := empty_surface()
	var n_quads: int = idx.size() / 6
	if n_quads <= 0 or verts.is_empty():
		return kept
	var kv := PackedVector3Array()
	var kn := PackedVector3Array()
	var kc := PackedColorArray()
	var ku := PackedVector2Array()
	var ki := PackedInt32Array()
	var tv: PackedVector3Array = (trans[Mesh.ARRAY_VERTEX] as PackedVector3Array).duplicate()
	var tn: PackedVector3Array = (trans[Mesh.ARRAY_NORMAL] as PackedVector3Array).duplicate()
	var tc: PackedColorArray = (trans[Mesh.ARRAY_COLOR] as PackedColorArray).duplicate()
	var tu: PackedVector2Array = (trans[Mesh.ARRAY_TEX_UV] as PackedVector2Array).duplicate()
	var tu2_v: Variant = trans[Mesh.ARRAY_TEX_UV2]
	var tu2: PackedVector2Array = (tu2_v as PackedVector2Array).duplicate() if tu2_v is PackedVector2Array else PackedVector2Array()
	var ti: PackedInt32Array = (trans[Mesh.ARRAY_INDEX] as PackedInt32Array).duplicate()
	var eps: float = 1.0 / 16
	for g in range(n_quads):
		var g6: int = g * 6
		var i0: int = idx[g6]
		var i1: int = idx[g6 + 1]
		var i2: int = idx[g6 + 2]
		var i3: int = idx[g6 + 3]
		var i4: int = idx[g6 + 4]
		var i5: int = idx[g6 + 4 + 1]
		var standard: bool = i3 == i0 and i4 == i2 and i1 == i0 + 3 and i2 == i0 + 2 and i5 == i0 + 1
		var u0: int
		var u1: int
		var u2: int
		var u3: int
		if standard:
			u0 = i0
			u1 = i0 + 1
			u2 = i0 + 2
			u3 = i0 + 3
		else:
			var uniq: Array[int] = []
			for vi: int in [i0, i1, i2, i3, i4, i5]:
				if not uniq.has(vi):
					uniq.append(vi)
			if uniq.size() == 4:
				u0 = uniq[0]
				u1 = uniq[1]
				u2 = uniq[2]
				u3 = uniq[3]
			else:
				var kb_fb: int = kv.size()
				for u4: int in uniq:
					kv.append(verts[u4])
					kn.append(norms[u4])
					kc.append(cols[u4])
					ku.append(uvs[u4])
				for vi: int in [i0, i1, i2, i3, i4, i5]:
					ki.append(kb_fb + uniq.find(vi))
				continue
		var v0: Vector3 = verts[u0]
		var v1: Vector3 = verts[u1]
		var v2: Vector3 = verts[u2]
		var v3: Vector3 = verts[u3]
		var cx: float = (v0.x + v1.x + v2.x + v3.x) * 0.5 * 0.5
		var cy: float = (v0.y + v1.y + v2.y + v3.y) * 0.5 * 0.5
		var cz: float = (v0.z + v1.z + v2.z + v3.z) * 0.5 * 0.5
		var n: Vector3 = norms[u0]
		var ox: int = floori(cx)
		var oy: int = floori(cy)
		var oz: int = floori(cz)
		var owner := -1
		if absf(n.x) > 0.5:
			if n.x > 0:
				ox -= 1
			if absf(cx - float(ox) - (1.0 if n.x > 0 else float(0))) <= eps:
				owner = 0
		elif absf(n.y) > 0.5:
			if n.y > 0:
				oy -= 1
			if absf(cy - float(oy) - (1.0 if n.y > 0 else float(0))) <= eps:
				owner = 0
		elif absf(n.z) > 0.5:
			if n.z > 0:
				oz -= 1
			if absf(cz - float(oz) - (1.0 if n.z > 0 else float(0))) <= eps:
				owner = 0
		var a: float = 0
		if owner == 0 and ox >= 0 and ox <= 15 and oy >= 0 and oy <= 15 and oz >= 0 and oz <= 15:
			a = pal_alpha[sec_ids[ox + 16 * (oz + 16 * oy)]]
		if a > 0:
			var tb: int = tv.size()
			tv.append(v0)
			tv.append(v1)
			tv.append(v2)
			tv.append(v3)
			tn.append(norms[u0])
			tn.append(norms[u1])
			tn.append(norms[u2])
			tn.append(norms[u3])
			tc.append(cols[u0])
			tc.append(cols[u1])
			tc.append(cols[u2])
			tc.append(cols[u3])
			tu.append(uvs[u0])
			tu.append(uvs[u1])
			tu.append(uvs[u2])
			tu.append(uvs[u3])
			var ua := Vector2(a, 0)
			tu2.append(ua)
			tu2.append(ua)
			tu2.append(ua)
			tu2.append(ua)
			if standard:
				ti.append(tb)
				ti.append(tb + 3)
				ti.append(tb + 2)
				ti.append(tb)
				ti.append(tb + 2)
				ti.append(tb + 1)
			else:
				var um := [u0, u1, u2, u3]
				ti.append(tb + um.find(i0))
				ti.append(tb + um.find(i1))
				ti.append(tb + um.find(i2))
				ti.append(tb + um.find(i3))
				ti.append(tb + um.find(i4))
				ti.append(tb + um.find(i5))
		else:
			var kb: int = kv.size()
			kv.append(v0)
			kv.append(v1)
			kv.append(v2)
			kv.append(v3)
			kn.append(norms[u0])
			kn.append(norms[u1])
			kn.append(norms[u2])
			kn.append(norms[u3])
			kc.append(cols[u0])
			kc.append(cols[u1])
			kc.append(cols[u2])
			kc.append(cols[u3])
			ku.append(uvs[u0])
			ku.append(uvs[u1])
			ku.append(uvs[u2])
			ku.append(uvs[u3])
			if standard:
				ki.append(kb)
				ki.append(kb + 3)
				ki.append(kb + 2)
				ki.append(kb)
				ki.append(kb + 2)
				ki.append(kb + 1)
			else:
				var um2 := [u0, u1, u2, u3]
				ki.append(kb + um2.find(i0))
				ki.append(kb + um2.find(i1))
				ki.append(kb + um2.find(i2))
				ki.append(kb + um2.find(i3))
				ki.append(kb + um2.find(i4))
				ki.append(kb + um2.find(i5))
	kept[Mesh.ARRAY_VERTEX] = kv
	kept[Mesh.ARRAY_NORMAL] = kn
	kept[Mesh.ARRAY_COLOR] = kc
	kept[Mesh.ARRAY_TEX_UV] = ku
	kept[Mesh.ARRAY_INDEX] = ki
	trans[Mesh.ARRAY_VERTEX] = tv
	trans[Mesh.ARRAY_NORMAL] = tn
	trans[Mesh.ARRAY_COLOR] = tc
	trans[Mesh.ARRAY_TEX_UV] = tu
	trans[Mesh.ARRAY_TEX_UV2] = tu2
	trans[Mesh.ARRAY_INDEX] = ti
	return kept
