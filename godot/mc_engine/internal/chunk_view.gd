## chunk_view.gd — internal
## 职责：单列渲染/碰撞视图——按区段挂 MeshInstance3D（solid/decor 双 surface）+ StaticBody3D 碰撞（票 W1-06 契约 4）
## interface: setup(cx, cz) · sync_section(sy, result, world_y) · clear_section(sy)（票 R2-04：区段挖空回收）· free() 释放全部子节点
## 依赖: Mc（block_material）、McEntities（LAYER_BLOCK）、Godot ArrayMesh / ConcavePolygonShape3D
## 可测性: headless GUT test_streaming 白盒读子节点 / 顶点数
## 禁止事项: 不给本文件加 class_name；空 solid 不建 CollisionShape3D（create_trimesh_shape 报错）
extends Node3D

var _cx: int = 0
var _cz: int = 0
# sy → MeshInstance3D（重建时先 free 旧的）
var _sec_nodes: Dictionary = {}


func setup(cx: int, cz: int) -> void:
	_cx = cx
	_cz = cz
	name = "c_%d_%d" % [cx, cz]
	position = Vector3(cx * 16, 0, cz * 16)


# result = chunk_mesher.build 输出；world_y = 区段底的世界 y（sy*16 − 64）
func sync_section(sy: int, result: Dictionary, world_y: int) -> void:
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
	add_child(mi)
	if nv_solid > 0:
		var body := StaticBody3D.new()
		body.collision_layer = McEntities.LAYER_BLOCK
		var cs := CollisionShape3D.new()
		cs.shape = mesh.create_trimesh_shape()
		body.add_child(cs)
		mi.add_child(body)
	_sec_nodes[sy] = mi


# 票 R2-04：区段被挖空（section 回收为 null）→ 释放旧网格与碰撞；否则旧 MeshInstance3D 残留成"幽灵面"
func clear_section(sy: int) -> void:
	var old = _sec_nodes.get(sy)
	if old != null and is_instance_valid(old):
		old.free()
	_sec_nodes[sy] = null


# 区段顶点数（白盒断言用）
func section_vertex_count(sy: int) -> int:
	var mi = _sec_nodes.get(sy)
	if mi == null or not is_instance_valid(mi):
		return 0
	var m: Mesh = mi.mesh
	var n: int = 0
	for s in range(m.get_surface_count()):
		n += (m.surface_get_arrays(s)[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	return n
