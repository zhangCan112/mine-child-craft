extends Node3D

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _CollisionBuilder := preload("res://mc_engine/internal/collision_builder.gd")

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
	var nv_solid: int = (solid[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	var nv_decor: int = (decor[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	if nv_solid == 0 and nv_decor == 0:
		return
	var mesh := ArrayMesh.new()
	if nv_solid > 0:
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, solid)
	if nv_decor > 0:
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, decor)
	var mi := MeshInstance3D.new()
	mi.name = "sec_%d" % sy
	mi.mesh = mesh
	mi.material_override = Mc.world.block_material
	mi.position = Vector3(0, world_y, 0)
	mi.visibility_range_end = _visibility_end(_radius if radius < 0 else radius)
	mi.visibility_range_end_margin = 0
	mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
	add_child(mi)
	if nv_solid > 0:
		var body := StaticBody3D.new()
		body.collision_layer = McEntities.LAYER_BLOCK
		var boxes := _collision_boxes(result)
		if boxes.size() > 0:
			for b in range(_CollisionBuilder.shape_count(boxes)):
				var o: int = b * 6
				var box := BoxShape3D.new()
				var mn := boxes.slice(o, o + 3)
				var sz3 := boxes.slice(o + 3, o + 6)
				box.size = Vector3(sz3[0], sz3[1], sz3[2])
				var owner_id: int = body.create_shape_owner(body)
				body.shape_owner_add_shape(owner_id, box)
				body.shape_owner_set_transform(owner_id, Transform3D(Basis(), Vector3(mn[0], mn[1], mn[2]) + box.size / 2))
		else:
			if not _warned_no_section:
				_warned_no_section = true
				push_warning("ChunkView.sync_section：result 缺 section / solid_pal，区段碰撞回落三角网格（票 R2-12）")
			var cs := CollisionShape3D.new()
			cs.shape = mesh.create_trimesh_shape()
			body.add_child(cs)
		mi.add_child(body)
	_sec_nodes[sy] = mi

func _collision_boxes(result: Dictionary) -> PackedInt32Array:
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
	var n: int = 0
	for s in range(m.get_surface_count()):
		n += (m.surface_get_arrays(s)[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	return n
