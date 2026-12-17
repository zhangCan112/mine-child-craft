extends Node3D

const _FallShader := preload("res://packs/vanilla/tree_fall.gdshader")
const _LOG_COLOR := Color(0.45, 0.3, 0.15)
const _LEAF_COLOR := Color(0.25, 0.6, 0.2)
const _LEAF_TAG: StringName = &"minecraft:leaves"
const _TINT_SCALE: float = 8.0
const _CROSS_INSET: float = 0.146
const _FACE_NORMAL: Array[Vector3] = [
	Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0),
	Vector3(0, -1, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]
const _FACE_OFF: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
	Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
const _FACE_SLOT: Array[StringName] = [&"side", &"side", &"top", &"bottom", &"side", &"side"]
const _UV_FLIP_U: Array[bool] = [true, false, false, false, false, true]
const _UV_FLIP_V: Array[bool] = [true, true, false, false, true, true]
const _FACE_CORNERS: Array = [
	[[1, 0, 0, 0, 0], [1, 1, 0, 0, 1], [1, 1, 1, 1, 1], [1, 0, 1, 1, 0]],
	[[0, 0, 1, 1, 0], [0, 1, 1, 1, 1], [0, 1, 0, 0, 1], [0, 0, 0, 0, 0]],
	[[0, 1, 1, 0, 1], [1, 1, 1, 1, 1], [1, 1, 0, 1, 0], [0, 1, 0, 0, 0]],
	[[0, 0, 0, 0, 0], [1, 0, 0, 1, 0], [1, 0, 1, 1, 1], [0, 0, 1, 0, 1]],
	[[1, 0, 1, 1, 0], [1, 1, 1, 1, 1], [0, 1, 1, 0, 1], [0, 0, 1, 0, 0]],
	[[0, 0, 0, 0, 0], [0, 1, 0, 0, 1], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]]]
const _CROSS_UVS: Array[Vector2] = [Vector2(0, 1), Vector2(1, 1), Vector2(1, 0), Vector2(0, 0)]
const _MAT_PARAMS: Array[StringName] = [&"atlas", &"sky_factor", &"night_vision",
	&"ambient_light", &"tint_colors", &"tint_count", &"biome_lut", &"alpha_scissor"]

static var _corner3: Array = []
static var _cross_geo: Array = []
static var _tpl_atlas: Variant = null
static var _tpl_tints: Variant = null
static var _tpl_defs: Dictionary = {}

var _duration: float = 0.8
var fall_dir: Vector3 = Vector3(1, 0, 0)
var fall_axis: Vector3 = Vector3(0, 0, -1)
var _cells: Array[Vector3i] = []
var _mesh: ArrayMesh = null
var _fade_mat: ShaderMaterial = null
var _proxy_mat: StandardMaterial3D = null

func setup(origin: Vector3i, members: Array) -> void:
	_duration = maxf(_rule_seconds(), 0.1)
	var pivot_y := origin.y
	for v: Variant in members:
		var p: Vector3i = v
		_cells.append(p)
		if p.x == origin.x and p.z == origin.z and p.y < pivot_y:
			pivot_y = p.y
	position = Vector3(float(origin.x) + 0.5, float(pivot_y), float(origin.z) + 0.5)
	fall_dir = _fall_dir(Vector3(float(origin.x) + 0.5, float(origin.y), float(origin.z) + 0.5))
	fall_axis = Vector3.UP.cross(fall_dir)
	var mesh := _build_mesh(origin)
	if mesh != null:
		var mi := MeshInstance3D.new()
		mi.mesh = mesh
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
		_mesh = mesh
		return
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	var box := BoxMesh.new()
	box.size = Vector3(1, 1, 1)
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_proxy_mat = mat
	box.material = mat
	mm.mesh = box
	mm.instance_count = _cells.size()
	for i in range(_cells.size()):
		var p: Vector3i = _cells[i]
		mm.set_instance_transform(i,
			Transform3D(Basis(), Vector3(p) + Vector3(0.5, 0.5, 0.5) - position))
		mm.set_instance_color(i, _color_of(p))
	var proxy := MultiMeshInstance3D.new()
	proxy.multimesh = mm
	add_child(proxy)

func box_count() -> int:
	return _cells.size()

func _ready() -> void:
	var tw := create_tween()
	tw.tween_method(_set_tilt, 0.0, PI / 2, _duration) \
		.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	var fade_dur := maxf(_duration * 0.3, 0.05)
	if _fade_mat != null:
		tw.tween_callback(_begin_fade)
		tw.tween_method(_set_fade, 0.0, 1.0, fade_dur)
	elif _proxy_mat != null:
		tw.tween_property(_proxy_mat, "albedo_color:a", 0.0, fade_dur)
	tw.finished.connect(queue_free)

func _begin_fade() -> void:
	if _mesh != null and _fade_mat != null:
		_mesh.surface_set_material(0, _fade_mat)

func _set_tilt(a: float) -> void:
	basis = Basis(fall_axis, a)

func _set_fade(a: float) -> void:
	_fade_mat.set_shader_parameter(&"fade", a)

func _fall_dir(origin3: Vector3) -> Vector3:
	var p_v: Variant = Mc.game.player if Mc.game != null else null
	if p_v is Node3D and is_instance_valid(p_v):
		var pp: Vector3 = (p_v as Node3D).global_position
		var d := Vector3(origin3.x - pp.x, 0.0, origin3.z - pp.z)
		if d.length() > 0.01:
			return d.normalized()
	return Vector3(1, 0, 0)

func _color_of(p: Vector3i) -> Color:
	if Mc.world != null:
		var st := Mc.world.get_block(p)
		if st != null and not st.is_air() and st.def() != null \
				and (st.def() as McBlockDef).tags.has(_LEAF_TAG):
			return _LEAF_COLOR
	return _LOG_COLOR

func _rule_seconds() -> float:
	if Mc.hooks != null:
		var cb := Mc.hooks.get_hook(&"rule")
		if cb.is_valid():
			return float(cb.call(&"tree_fall_seconds", 0.8))
	return 0.8

func _corner_tables() -> Array:
	if _corner3.is_empty():
		for f in range(6):
			var row: Array = []
			for k in range(4):
				var c: Array = _FACE_CORNERS[f][k]
				row.append(Vector3(float(c[0]), float(c[1]), float(c[2])))
			_corner3.append(row)
	return _corner3

func _cross_tables() -> Array:
	if _cross_geo.is_empty():
		var lo := _CROSS_INSET
		var hi := 1.0 - _CROSS_INSET
		var up := Vector3(0, 1, 0)
		var a1 := Vector3(lo, 0.0, lo)
		var b1 := Vector3(hi, 0.0, hi)
		var a2 := Vector3(hi, 0.0, lo)
		var b2 := Vector3(lo, 0.0, hi)
		for dg: Array in [[a1, b1, Vector3(1, 0, -1).normalized()],
				[a2, b2, Vector3(1, 0, 1).normalized()]]:
			var a: Vector3 = dg[0]
			var b: Vector3 = dg[1]
			var nm: Vector3 = dg[2]
			_cross_geo.append([a, b, b + up, a + up, a, b, b + up, a + up,
				nm, nm, nm, nm, -nm, -nm, -nm, -nm])
	return _cross_geo

func _tint_of(tint_face: Dictionary, def_id: StringName, face: int) -> float:
	var tf: Variant = tint_face.get(def_id)
	if tf is PackedInt32Array and (tf as PackedInt32Array).size() == 6:
		var kind: int = (tf as PackedInt32Array)[face]
		if kind > 0 and kind < 8:
			return float(kind) / _TINT_SCALE
	return 0.0

func _def_tpl(def_id: StringName, atlas_map: Dictionary, tint_face: Dictionary,
		size: float, inv: float, span: float) -> Variant:
	if not is_same(_tpl_atlas, atlas_map) or not is_same(_tpl_tints, tint_face):
		_tpl_atlas = atlas_map
		_tpl_tints = tint_face
		_tpl_defs.clear()
	if _tpl_defs.has(def_id):
		return _tpl_defs[def_id]
	var entry_v: Variant = atlas_map.get(def_id, atlas_map.get(String(def_id), null))
	if not (entry_v is Dictionary):
		_tpl_defs[def_id] = false
		return false
	var entry: Dictionary = entry_v
	var tpl: Variant = false
	var cross_v: Variant = entry.get("cross", entry.get(&"cross", null))
	if cross_v is Array and (cross_v as Array).size() == 4:
		var rect: Array = cross_v
		var cu_px := (roundf(float(rect[0]) * size) + 0.5) * inv
		var cv_px := (roundf(float(rect[1]) * size) + 0.5) * inv
		var uvs: Array[Vector2] = []
		for uv: Vector2 in _CROSS_UVS:
			uvs.append(Vector2(cu_px + uv.x * span * inv, cv_px + uv.y * span * inv))
		tpl = {"cross": true, "uvs": uvs, "tint": _tint_of(tint_face, def_id, 0)}
	elif entry.get("side", entry.get(&"side", null)) is Array \
			and entry.get("top", entry.get(&"top", null)) is Array \
			and entry.get("bottom", entry.get(&"bottom", null)) is Array:
		var faces: Array = []
		for f in range(6):
			var rect_v: Variant = entry.get(String(_FACE_SLOT[f]), entry.get(_FACE_SLOT[f], null))
			if not (rect_v is Array) or (rect_v as Array).size() != 4:
				faces.append(null)
				continue
			var rect: Array = rect_v
			var u0_f := (roundf(float(rect[0]) * size) + 0.5) * inv
			var u1_f := u0_f + span * inv
			var v0_f := (roundf(float(rect[1]) * size) + 0.5) * inv
			var v1_f := v0_f + span * inv
			var u_lo := u1_f if _UV_FLIP_U[f] else u0_f
			var u_hi := u0_f if _UV_FLIP_U[f] else u1_f
			var v_a := v1_f if _UV_FLIP_V[f] else v0_f
			var v_b := v0_f if _UV_FLIP_V[f] else v1_f
			var corner_uvs: Array[Vector2] = []
			for k in range(4):
				var cu: int = int(_FACE_CORNERS[f][k][3])
				var cv: int = int(_FACE_CORNERS[f][k][4])
				corner_uvs.append(Vector2(u_lo if cu == 0 else u_hi, v_a if cv == 0 else v_b))
			faces.append([corner_uvs, _tint_of(tint_face, def_id, f)])
		tpl = {"cross": false, "faces": faces}
	_tpl_defs[def_id] = tpl
	return tpl

func _fall_material(origin: Vector3i) -> ShaderMaterial:
	if Mc.world == null:
		return null
	var src: ShaderMaterial = Mc.world.block_material
	if src == null or src.shader == null:
		return null
	var mat := ShaderMaterial.new()
	mat.shader = _FallShader
	for uname: StringName in _MAT_PARAMS:
		var v: Variant = src.get_shader_parameter(uname)
		if v != null:
			mat.set_shader_parameter(uname, v)
	var chunk := Mc.world.chunk_of(origin)
	var sy := floori(float(origin.y) / 16.0) * 16
	mat.set_shader_parameter(&"biome_org", Vector3(chunk.x * 16, sy, chunk.y * 16))
	mat.set_shader_parameter(&"fade", 0.0)
	return mat

func _build_mesh(origin: Vector3i) -> ArrayMesh:
	if Mc.world == null or _cells.is_empty():
		return null
	var mat: ShaderMaterial = Mc.world.block_material
	if mat == null or not mat.has_meta(&"atlas_map"):
		return null
	var atlas_map: Dictionary = mat.get_meta(&"atlas_map")
	var meta_v: Variant = atlas_map.get(&"_meta", atlas_map.get("_meta", null))
	if not (meta_v is Dictionary):
		return null
	var meta: Dictionary = meta_v
	var size := float(meta.get("size", 512.0))
	var cell_px := float(meta.get("cell_px", 16.0))
	var tint_face: Dictionary = mat.get_meta(&"tint_face") if mat.has_meta(&"tint_face") else {}
	var inv := 1.0 / size
	var span := cell_px - 1.0
	var n := _cells.size()
	var cell_set: Dictionary = {}
	for c: Vector3i in _cells:
		cell_set[c] = true
	var tpls: Array = []
	tpls.resize(n)
	var quads := 0
	for i in range(n):
		var c: Vector3i = _cells[i]
		var st := Mc.world.get_block(c)
		if st == null or st.def_id == &"":
			return null
		var tpl_v: Variant = _def_tpl(st.def_id, atlas_map, tint_face, size, inv, span)
		if not (tpl_v is Dictionary):
			return null
		var tpl: Dictionary = tpl_v
		tpls[i] = tpl
		if tpl["cross"]:
			quads += 4
		else:
			var faces: Array = tpl["faces"]
			for f in range(6):
				if faces[f] == null:
					continue
				if cell_set.has(c + _FACE_OFF[f]):
					continue
				quads += 1
	if quads == 0:
		return null
	var nv := quads * 4
	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	verts.resize(nv)
	normals.resize(nv)
	colors.resize(nv)
	uvs.resize(nv)
	indices.resize(quads * 6)
	var corner3 := _corner_tables()
	var origin3 := Vector3(position)
	var vi := 0
	var ii := 0
	for i in range(n):
		var c: Vector3i = _cells[i]
		var tpl: Dictionary = tpls[i]
		var base := Vector3(float(c.x), float(c.y), float(c.z)) - origin3
		if tpl["cross"]:
			var bl := float(Mc.world.get_block_light(c)) / 15.0
			var col := Color(bl, 1.0, 1.0, float(tpl["tint"]))
			var cuvs: Array = tpl["uvs"]
			for dg: Array in _cross_tables():
				for k in range(8):
					verts[vi + k] = base + (dg[k] as Vector3)
					normals[vi + k] = dg[8 + k]
					colors[vi + k] = col
					uvs[vi + k] = cuvs[k & 3]
				indices[ii] = vi
				indices[ii + 1] = vi + 2
				indices[ii + 2] = vi + 3
				indices[ii + 3] = vi
				indices[ii + 4] = vi + 1
				indices[ii + 5] = vi + 2
				indices[ii + 6] = vi + 4
				indices[ii + 7] = vi + 7
				indices[ii + 8] = vi + 6
				indices[ii + 9] = vi + 4
				indices[ii + 10] = vi + 6
				indices[ii + 11] = vi + 5
				vi += 8
				ii += 12
			continue
		var faces: Array = tpl["faces"]
		for f in range(6):
			var fe: Variant = faces[f]
			if fe == null:
				continue
			var off: Vector3i = _FACE_OFF[f]
			if cell_set.has(c + off):
				continue
			var bl := float(Mc.world.get_block_light(c + off)) / 15.0
			var col := Color(bl, 1.0, 1.0, float(fe[1]))
			var fuv: Array = fe[0]
			var corners: Array = corner3[f]
			var nrm: Vector3 = _FACE_NORMAL[f]
			verts[vi] = base + (corners[0] as Vector3)
			verts[vi + 1] = base + (corners[1] as Vector3)
			verts[vi + 2] = base + (corners[2] as Vector3)
			verts[vi + 3] = base + (corners[3] as Vector3)
			normals[vi] = nrm
			normals[vi + 1] = nrm
			normals[vi + 2] = nrm
			normals[vi + 3] = nrm
			colors[vi] = col
			colors[vi + 1] = col
			colors[vi + 2] = col
			colors[vi + 3] = col
			uvs[vi] = fuv[0]
			uvs[vi + 1] = fuv[1]
			uvs[vi + 2] = fuv[2]
			uvs[vi + 3] = fuv[3]
			indices[ii] = vi
			indices[ii + 1] = vi + 3
			indices[ii + 2] = vi + 2
			indices[ii + 3] = vi
			indices[ii + 4] = vi + 2
			indices[ii + 5] = vi + 1
			vi += 4
			ii += 6
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var fmat := _fall_material(origin)
	if fmat == null:
		return null
	_fade_mat = fmat
	mesh.surface_set_material(0, mat)
	return mesh
