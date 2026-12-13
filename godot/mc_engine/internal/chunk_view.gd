extends Node3D

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _CollisionBuilder := preload("res://mc_engine/internal/collision_builder.gd")
const _TransShader := preload("res://mc_engine/internal/chunk_translucent.gdshader")

static var _trans_mat: ShaderMaterial = null
static var _pending_chunks: Dictionary = {}
static var _box_shape_cache: Dictionary = {}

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
	for p: StringName in [&"atlas", &"sky_factor", &"tint_colors", &"tint_count", &"water_anim", &"water_frame"]:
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
