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
const _QUAD_INDEX: Array[int] = [0, 3, 2, 0, 2, 1]
const _CROSS_UVS: Array[Vector2] = [Vector2(0, 1), Vector2(1, 1), Vector2(1, 0), Vector2(0, 0)]
const _CROSS_FRONT: Array[int] = [0, 2, 3, 0, 1, 2]
const _CROSS_BACK: Array[int] = [4, 7, 6, 4, 6, 5]

var _duration: float = 0.8
var fall_dir: Vector3 = Vector3(1, 0, 0)
var fall_axis: Vector3 = Vector3(0, 0, -1)
var _cells: Array[Vector3i] = []
var _mesh_inst: MeshInstance3D = null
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
		_mesh_inst = mi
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

func _entry_of(atlas_map: Dictionary, def_id: StringName) -> Variant:
	var entry_v: Variant = atlas_map.get(def_id, atlas_map.get(String(def_id), null))
	if entry_v is Dictionary:
		return entry_v
	return null

func _rect_of(entry: Dictionary, key: StringName) -> Variant:
	var rect_v: Variant = entry.get(String(key), entry.get(key, null))
	if rect_v is Array and (rect_v as Array).size() == 4:
		return rect_v
	return null

func _fall_material(origin: Vector3i) -> ShaderMaterial:
	if Mc.world == null:
		return null
	var src: ShaderMaterial = Mc.world.block_material
	if src == null or src.shader == null:
		return null
	var mat := ShaderMaterial.new()
	mat.shader = _FallShader
	for u_v: Variant in _FallShader.get_shader_uniform_list():
		var info: Dictionary = u_v
		var uname := StringName(String(info["name"]))
		if uname == &"fade" or uname == &"biome_org":
			continue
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
	var entries: Array = []
	for c: Vector3i in _cells:
		var st := Mc.world.get_block(c)
		if st == null or st.def_id == &"":
			return null
		var entry_v: Variant = _entry_of(atlas_map, st.def_id)
		if entry_v == null:
			return null
		var entry: Dictionary = entry_v
		var cross := _rect_of(entry, &"cross") != null
		if not cross and (_rect_of(entry, &"side") == null or _rect_of(entry, &"top") == null
				or _rect_of(entry, &"bottom") == null):
			return null
		entries.append({"cell": c, "entry": entry, "cross": cross, "def_id": st.def_id})
	var cell_set: Dictionary = {}
	for c: Vector3i in _cells:
		cell_set[c] = true
	var buf := {"v": [], "n": [], "c": [], "uv": [], "i": []}
	var inv := 1.0 / size
	var span := cell_px - 1.0
	for e_v: Variant in entries:
		var e: Dictionary = e_v
		var cell: Vector3i = e["cell"]
		var entry: Dictionary = e["entry"]
		var def_id: StringName = e["def_id"]
		var bl := _light_of(cell)
		if e["cross"]:
			var rect: Array = _rect_of(entry, &"cross")
			var tint := _tint(tint_face, def_id, 0)
			_append_cross(buf, cell, rect, tint, bl, size, inv, span)
			continue
		for f in range(6):
			var normal: Vector3 = _FACE_NORMAL[f]
			var off := Vector3i(roundi(normal.x), roundi(normal.y), roundi(normal.z))
			if cell_set.has(cell + off):
				continue
			var rect_v: Variant = _rect_of(entry, _FACE_SLOT[f])
			if rect_v == null:
				continue
			var tint := _tint(tint_face, def_id, f)
			_append_face(buf, cell, f, rect_v, tint, bl, size, inv, span)
	if (buf["v"] as Array).is_empty():
		return null
	var arrays: Array = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = PackedVector3Array(buf["v"])
	arrays[Mesh.ARRAY_NORMAL] = PackedVector3Array(buf["n"])
	arrays[Mesh.ARRAY_COLOR] = PackedColorArray(buf["c"])
	arrays[Mesh.ARRAY_TEX_UV] = PackedVector2Array(buf["uv"])
	arrays[Mesh.ARRAY_INDEX] = PackedInt32Array(buf["i"])
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var fmat := _fall_material(origin)
	if fmat == null:
		return null
	_fade_mat = fmat
	mesh.surface_set_material(0, mat)
	return mesh

func _light_of(cell: Vector3i) -> float:
	var best := Mc.world.get_block_light(cell)
	for f in range(6):
		var n: Vector3 = _FACE_NORMAL[f]
		best = maxi(best, Mc.world.get_block_light(cell + Vector3i(roundi(n.x), roundi(n.y), roundi(n.z))))
	return float(best) / 15.0

func _tint(tint_face: Dictionary, def_id: StringName, face: int) -> float:
	var tf: Variant = tint_face.get(def_id)
	if tf is PackedInt32Array and (tf as PackedInt32Array).size() == 6:
		var kind: int = (tf as PackedInt32Array)[face]
		if kind > 0 and kind < 8:
			return float(kind) / _TINT_SCALE
	return 0.0

func _append_face(buf: Dictionary, cell: Vector3i, f: int, rect_v: Variant, tint: float,
		bl: float, size: float, inv: float, span: float) -> void:
	var verts: Array = buf["v"]
	var normals: Array = buf["n"]
	var colors: Array = buf["c"]
	var uvs: Array = buf["uv"]
	var indices: Array = buf["i"]
	var rect: Array = rect_v
	var cu_px := roundf(float(rect[0]) * size)
	var cv_px := roundf(float(rect[1]) * size)
	var u0_f := (cu_px + 0.5) * inv
	var u1_f := (cu_px + 0.5 + span) * inv
	var v0_f := (cv_px + 0.5) * inv
	var v1_f := (cv_px + 0.5 + span) * inv
	var u_lo := u1_f if _UV_FLIP_U[f] else u0_f
	var u_hi := u0_f if _UV_FLIP_U[f] else u1_f
	var v_a := v1_f if _UV_FLIP_V[f] else v0_f
	var v_b := v0_f if _UV_FLIP_V[f] else v1_f
	var normal: Vector3 = _FACE_NORMAL[f]
	var corners: Array = _FACE_CORNERS[f]
	var base := verts.size()
	var col := Color(bl, 1.0, 1.0, tint)
	for k in range(4):
		var c: Array = corners[k]
		verts.append(Vector3(float(cell.x) + float(c[0]), float(cell.y) + float(c[1]),
			float(cell.z) + float(c[2])) - position)
		normals.append(normal)
		colors.append(col)
		uvs.append(Vector2(u_lo if int(c[3]) == 0 else u_hi, v_a if int(c[4]) == 0 else v_b))
	for i: int in _QUAD_INDEX:
		indices.append(base + i)

func _append_cross(buf: Dictionary, cell: Vector3i, rect_v: Variant, tint: float, bl: float,
		size: float, inv: float, span: float) -> void:
	var verts: Array = buf["v"]
	var normals: Array = buf["n"]
	var colors: Array = buf["c"]
	var uvs: Array = buf["uv"]
	var indices: Array = buf["i"]
	var rect: Array = rect_v
	var cu_px := roundf(float(rect[0]) * size)
	var cv_px := roundf(float(rect[1]) * size)
	var lo := _CROSS_INSET
	var hi := 1.0 - _CROSS_INSET
	var origin := Vector3(float(cell.x), float(cell.y), float(cell.z)) - position
	var a1 := Vector3(lo, 0.0, lo)
	var b1 := Vector3(hi, 0.0, hi)
	var a2 := Vector3(hi, 0.0, lo)
	var b2 := Vector3(lo, 0.0, hi)
	var diags := [[a1, b1, Vector3(1, 0, -1).normalized()], [a2, b2, Vector3(1, 0, 1).normalized()]]
	var col := Color(bl, 1.0, 1.0, tint)
	var up := Vector3(0, 1, 0)
	for dg: Array in diags:
		var a: Vector3 = dg[0]
		var b: Vector3 = dg[1]
		var nm: Vector3 = dg[2]
		var base := verts.size()
		var pts := [a, b, b + up, a + up, a, b, b + up, a + up]
		for k in range(8):
			verts.append(origin + pts[k])
			normals.append(nm if k < 4 else -nm)
			colors.append(col)
			var uv: Vector2 = _CROSS_UVS[k % 4]
			uvs.append(Vector2((cu_px + 0.5 + uv.x * span) * inv, (cv_px + 0.5 + uv.y * span) * inv))
		for k: int in _CROSS_FRONT:
			indices.append(base + k)
		for k: int in _CROSS_BACK:
			indices.append(base + k)
