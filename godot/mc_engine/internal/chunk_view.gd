extends Node3D

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _CollisionBuilder := preload("res://mc_engine/internal/collision_builder.gd")
const _TransShader := preload("res://mc_engine/internal/chunk_translucent.gdshader")

const _SHARED_PARAMS: Array[StringName] = [&"atlas", &"sky_factor", &"night_vision", &"ambient_light", &"tint_colors", &"tint_count",
	&"biome_lut", &"water_anim", &"water_frame", &"lava_anim", &"lava_frame",
	&"fire_anim", &"fire_frame", &"portal_anim", &"portal_frame"]

const _LUT_ENTRIES := 16 * 16 * 16
const _LUT_ROW_SHIFT := 6
const _LUT_ROW := 1 << _LUT_ROW_SHIFT
const _LUT_PROBES := 16
const _LUT_HASH := 2654435761
const _LUT_MASK := 0xFFFFFFFF
const _LUT_BYTE := 255

static var _trans_mat: ShaderMaterial = null
static var _pending_chunks: Dictionary = {}
static var _box_shape_cache: Dictionary = {}

static var _lut_img: Image = null
static var _lut_tex: ImageTexture = null
static var _lut_keys: PackedInt32Array = PackedInt32Array()
static var _lut_live: Dictionary = {}
static var _lut_dirty: bool = false

static func _shared_box_shape(sx: int, sy: int, sz: int) -> BoxShape3D:
	var key := Vector3i(sx, sy, sz)
	var cached: Variant = _box_shape_cache.get(key)
	if cached is BoxShape3D:
		return cached as BoxShape3D
	var box := BoxShape3D.new()
	box.size = Vector3(sx, sy, sz)
	_box_shape_cache[key] = box
	return box

static func mark_pending(c: Vector2i, pending: bool) -> void:
	if pending:
		_pending_chunks[c] = true
	else:
		_pending_chunks.erase(c)

static func is_pending(c: Vector2i) -> bool:
	return _pending_chunks.has(c)

static func clear_pending() -> void:
	_pending_chunks.clear()
	lut_clear()

static func lut_texture() -> Texture2D:
	lut_ensure()
	return _lut_tex

static func lut_ensure() -> void:
	if _lut_tex != null:
		return
	_lut_img = Image.create_empty(_LUT_ROW, 4 * _LUT_ENTRIES >> _LUT_ROW_SHIFT, false, Image.FORMAT_RGBA8)
	_lut_tex = ImageTexture.create_from_image(_lut_img)
	_lut_keys.resize(_LUT_ENTRIES)
	_lut_keys.fill(-1)

static func lut_key(cx: int, cz: int, sy: int) -> int:
	var wy: int = (sy * _WorldTopology._SECTION + _WorldTopology._MIN_Y) >> 4
	return ((cx & _LUT_BYTE) << 16) | ((cz & _LUT_BYTE) << 8) | (wy & _LUT_BYTE)

static func lut_slot(key: int) -> int:
	return ((key * _LUT_HASH) & _LUT_MASK) >> 20

static func lut_slot_of(key: int) -> int:
	if _lut_tex == null:
		return -1
	var slot := lut_slot(key)
	for _p in range(_LUT_PROBES):
		var k: int = _lut_keys[slot]
		if k < 0:
			return -1
		if k == key:
			return slot
		slot = (slot + 1) % _LUT_ENTRIES
	return -1

static func lut_entries() -> int:
	return _LUT_ENTRIES

static func lut_write(cx: int, cz: int, sy: int, tint: Dictionary) -> bool:
	lut_ensure()
	var key := lut_key(cx, cz, sy)
	var slot := lut_slot(key)
	for _p in range(_LUT_PROBES):
		var k: int = _lut_keys[slot]
		if k == key or k < 0:
			_lut_put(slot, key, cx, cz, sy, tint)
			return true
		slot = (slot + 1) % _LUT_ENTRIES
	if _lut_purge():
		return lut_write(cx, cz, sy, tint)
	return false

static func lut_lookup(cx: int, cz: int, sy: int) -> Dictionary:
	if _lut_tex == null:
		return {}
	var key := lut_key(cx, cz, sy)
	var slot := lut_slot(key)
	for _p in range(_LUT_PROBES):
		var k: int = _lut_keys[slot]
		if k < 0:
			return {}
		if k == key:
			return _lut_live[key][3]
		slot = (slot + 1) % _LUT_ENTRIES
	return {}

static func lut_count() -> int:
	return _lut_live.size()

static func lut_image() -> Image:
	return _lut_img

static func lut_flush() -> void:
	if not _lut_dirty or _lut_tex == null:
		return
	_lut_tex.update(_lut_img)
	_lut_dirty = false

static func lut_clear() -> void:
	if _lut_tex == null:
		return
	_lut_img.fill(Color(0, 0, 0, 0))
	_lut_keys.fill(-1)
	_lut_live.clear()
	_lut_dirty = true
	lut_flush()

static func _lut_put(slot: int, key: int, cx: int, cz: int, sy: int, tint: Dictionary) -> void:
	_lut_keys[slot] = key
	_lut_live[key] = [cx, cz, sy, tint]
	_lut_paint(slot, key, tint)
	_lut_dirty = true

static func _lut_paint(slot: int, key: int, tint: Dictionary) -> void:
	_lut_texel(slot, 0, Color8((key >> 16) & _LUT_BYTE, (key >> 8) & _LUT_BYTE, key & _LUT_BYTE, _LUT_BYTE))
	_lut_texel(slot, 1, _lut_channel(tint, &"grass"))
	_lut_texel(slot, 2, _lut_channel(tint, &"foliage"))
	_lut_texel(slot, 3, _lut_channel(tint, &"water"))

static func _lut_channel(tint: Dictionary, name: StringName) -> Color:
	var v: Variant = tint.get(name, null)
	if v == null:
		v = tint.get(String(name), null)
	return _lut_rgb(v)

static func _lut_texel(slot: int, part: int, c: Color) -> void:
	var tp: int = slot * 4 + part
	_lut_img.set_pixel(tp % _LUT_ROW, tp >> _LUT_ROW_SHIFT, c)

static func _lut_rgb(v: Variant) -> Color:
	if v is Color:
		var c: Color = v
		return Color8(roundi(c.r * 255), roundi(c.g * 255), roundi(c.b * 255))
	return Color(0, 0, 0, 1)

static func _lut_purge() -> bool:
	var keep: Array = []
	var dropped := 0
	for key_v: Variant in _lut_live.keys():
		var e: Array = _lut_live[key_v]
		if Mc.world != null and Mc.world.is_loaded(Vector2i(e[0], e[1])):
			keep.append(e)
		else:
			dropped += 1
	if dropped == 0:
		return false
	_lut_img.fill(Color(0, 0, 0, 0))
	_lut_keys.fill(-1)
	_lut_live.clear()
	_lut_dirty = true
	for e2: Array in keep:
		var k2: int = lut_key(e2[0], e2[1], e2[2])
		var free_slot := lut_slot_free(k2)
		if free_slot >= 0:
			_lut_put(free_slot, k2, e2[0], e2[1], e2[2], e2[3])
	return true

static func lut_slot_free(key: int) -> int:
	var slot := lut_slot(key)
	for _p in range(_LUT_ENTRIES):
		if _lut_keys[slot] < 0:
			return slot
		slot = (slot + 1) % _LUT_ENTRIES
	return -1

var _cx: int = 0
var _cz: int = 0

var _radius: int = 0

var _sec_nodes: Dictionary = {}
var _warned_no_section: bool = false

func setup(cx: int, cz: int, radius: int = 0) -> void:
	_cx = cx
	_cz = cz
	_radius = radius
	name = "c_%d_%d" % [cx, cz]
	position = Vector3(cx * 16, 0, cz * 16)

func sync_section(sy: int, result: Dictionary, world_y: int, radius: int = -1) -> void:
	var old = _sec_nodes.get(sy)
	if old != null and is_instance_valid(old):
		old.free()
	_sec_nodes[sy] = null
	var solid: Array = result["solid"]
	var decor: Array = result["decor"]
	var trans: Array = []
	var trans_v: Variant = result.get("translucent", null)
	if trans_v is Array:
		trans = trans_v
	var sub_boxes := PackedFloat32Array()
	var sub_v: Variant = result.get("sub_boxes", null)
	if sub_v is PackedFloat32Array:
		sub_boxes = sub_v
	var nv_solid: int = (solid[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	var nv_decor: int = (decor[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	var nv_trans := 0
	if not trans.is_empty():
		nv_trans = (trans[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	if nv_solid == 0 and nv_decor == 0 and nv_trans == 0 and sub_boxes.is_empty():
		return
	var tint_v: Variant = result.get("biome_tint", null)
	if tint_v is Dictionary and not (tint_v as Dictionary).is_empty():
		lut_write(_cx, _cz, sy, tint_v)
	var mesh := ArrayMesh.new()
	if nv_solid > 0:
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, solid)
	if nv_decor > 0:
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, decor)
	var mi := MeshInstance3D.new()
	mi.name = "sec_%d" % sy
	if nv_solid > 0 or nv_decor > 0:
		mi.mesh = mesh
	mi.material_override = Mc.world.block_material
	mi.position = Vector3(0, world_y, 0)
	mi.visibility_range_end = _visibility_end(_radius if radius < 0 else radius)
	mi.visibility_range_end_margin = 0
	mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
	add_child(mi)
	if nv_trans > 0:
		var tmesh := ArrayMesh.new()
		tmesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, trans)
		tmesh.surface_set_material(0, _translucent_material())
		var tmi := MeshInstance3D.new()
		tmi.name = "sec_%d_t" % sy
		tmi.mesh = tmesh
		tmi.position = Vector3.ZERO
		tmi.visibility_range_end = mi.visibility_range_end
		tmi.visibility_range_end_margin = 0
		tmi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
		tmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.add_child(tmi)
	if nv_solid > 0 or not sub_boxes.is_empty():
		var body := StaticBody3D.new()
		body.collision_layer = McEntities.LAYER_BLOCK
		var boxes := _collision_boxes(result)
		if boxes.size() > 0:
			var n_boxes := _CollisionBuilder.shape_count(boxes)
			var owner_id: int = body.create_shape_owner(body)
			for b in range(n_boxes):
				var o: int = b * 6
				var sx: int = boxes[o + 3]
				var sy_i: int = boxes[o + 4]
				var sz: int = boxes[o + 3 + 2]
				var box := _shared_box_shape(sx, sy_i, sz)
				var xf := Transform3D(Basis(),
					Vector3(float(boxes[o]) + float(sx) * 0.5,
						float(boxes[o + 1]) + float(sy_i) * 0.5,
						float(boxes[o + 2]) + float(sz) * 0.5))
				if b == 0:
					body.shape_owner_add_shape(owner_id, box)
					body.shape_owner_set_transform(owner_id, xf)
				else:
					var oid: int = body.create_shape_owner(body)
					body.shape_owner_add_shape(oid, box)
					body.shape_owner_set_transform(oid, xf)
		elif nv_solid > 0 and sub_boxes.is_empty():
			if not _warned_no_section:
				_warned_no_section = true
				push_warning("ChunkView.sync_section：result 缺 section / solid_pal，区段碰撞回落三角网格（票 R2-12）")
			var cs := CollisionShape3D.new()
			cs.shape = mesh.create_trimesh_shape()
			body.add_child(cs)
		if not sub_boxes.is_empty():
			for b in range(_CollisionBuilder.sub_box_count(sub_boxes)):
				var o2: int = b * 6
				var sbox := BoxShape3D.new()
				sbox.size = Vector3(sub_boxes[o2 + 3] - sub_boxes[o2], sub_boxes[o2 + 4] - sub_boxes[o2 + 1],
					sub_boxes[o2 + 3 + 2] - sub_boxes[o2 + 2])
				var owner2: int = body.create_shape_owner(body)
				body.shape_owner_add_shape(owner2, sbox)
				body.shape_owner_set_transform(owner2, Transform3D(Basis(),
					Vector3(sub_boxes[o2], sub_boxes[o2 + 1], sub_boxes[o2 + 2]) + sbox.size / 2))
		mi.add_child(body)
	_sec_nodes[sy] = mi

static func sync_translucent(src: ShaderMaterial) -> void:
	if _trans_mat == null or src == null:
		return
	for p: StringName in _SHARED_PARAMS:
		_trans_mat.set_shader_parameter(p, src.get_shader_parameter(p))

func _translucent_material() -> ShaderMaterial:
	if _trans_mat == null:
		_trans_mat = ShaderMaterial.new()
		_trans_mat.shader = _TransShader
	sync_translucent(Mc.world.block_material)
	return _trans_mat

func _collision_boxes(result: Dictionary) -> PackedInt32Array:
	var pre_v: Variant = result.get("collision_boxes")
	if pre_v is PackedInt32Array:
		return pre_v as PackedInt32Array
	var sec_v: Variant = result.get("section")
	var pal_v: Variant = result.get("solid_pal")
	if not (pal_v is PackedByteArray):
		return PackedInt32Array()
	var ids: PackedByteArray = sec_v.ids if sec_v != null and "ids" in sec_v else PackedByteArray()
	if ids.is_empty():
		return PackedInt32Array()
	return _CollisionBuilder.merge(_CollisionBuilder.solid_bitmap(ids, pal_v))

func _visibility_end(radius: int) -> float:
	if radius <= 0:
		return 0
	return float(radius + 1) * float(_WorldTopology._SECTION)

func clear_section(sy: int) -> void:
	var old = _sec_nodes.get(sy)
	if old != null and is_instance_valid(old):
		old.free()
	_sec_nodes[sy] = null

func section_vertex_count(sy: int) -> int:
	var mi = _sec_nodes.get(sy)
	if mi == null or not is_instance_valid(mi):
		return 0
	var m: Mesh = mi.mesh
	if m == null:
		return 0
	var n: int = 0
	for s in range(m.get_surface_count()):
		n += (m.surface_get_arrays(s)[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	return n
