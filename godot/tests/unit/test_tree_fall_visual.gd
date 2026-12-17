extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _M3 := preload("res://packs/vanilla/m3_behaviors.gd")
const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")

const VANILLA := "res://packs/vanilla"
const STONE_ID: StringName = &"minecraft:stone"
const OAK_LOG: StringName = &"minecraft:oak_log"
const OAK_LEAVES: StringName = &"minecraft:oak_leaves"
const CACTUS: StringName = &"minecraft:cactus"
const BAMBOO: StringName = &"minecraft:bamboo"
const BASE_Y: int = 120
const LEAF_KIND: int = 2

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _stage() -> void:
	Mc.world._set_seed(1)
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			Mc.world._gen_chunk(dcx, dcz)

func _flush_break(pos: Vector3i, cause: StringName = &"player_break") -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), cause))
	Mc.world._flush_edits()
	Mc.world._flush_edits()

func _def_id(pos: Vector3i) -> StringName:
	return Mc.world.get_block(pos).def_id

func _visual_nodes() -> Array:
	var out: Array = []
	for c in Mc.world.get_children():
		if c.get_script() == _TreeFallVisual:
			out.append(c)
	return out

func _spawn_column(x: int, y0: int, z: int, count: int, id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	assert_true(Mc.world.edit(Vector3i(x, y0 - 1, z), Mc.blocks.state(STONE_ID), &"generation"))
	var st := Mc.blocks.state(id)
	for i in range(count):
		var p := Vector3i(x, y0 + i, z)
		assert_true(Mc.world.edit(p, st, &"generation"))
		out.append(p)
	return out

func _seed_for_h(target: int) -> int:
	for s in range(1, 400):
		var r := RandomNumberGenerator.new()
		r.seed = s
		if r.randi_range(4, 6) == target:
			return s
	return 1

func _grow_sapling_oak(base: Vector3i, h: int) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = _seed_for_h(h)
	_M3._grow_oak(base, rng)
	Mc.world._flush_edits()
	Mc.world._flush_edits()

func _entry(id: StringName) -> Dictionary:
	var atlas_map: Dictionary = Mc.world.block_material.get_meta(&"atlas_map")
	var v: Variant = atlas_map.get(String(id), atlas_map.get(id, null))
	assert_true(v is Dictionary, "%s 应在图集映射里" % String(id))
	return v if v is Dictionary else {}

func _in_rect(uv: Vector2, rect: Array) -> bool:
	return uv.x >= float(rect[0]) - 1e-4 and uv.x <= float(rect[2]) + 1e-4 \
		and uv.y >= float(rect[1]) - 1e-4 and uv.y <= float(rect[3]) + 1e-4

func _count_in(uvs: PackedVector2Array, rect: Array) -> int:
	var n := 0
	for uv in uvs:
		if _in_rect(uv, rect):
			n += 1
	return n

func _fall_node() -> Node3D:
	var nodes := _visual_nodes()
	assert_eq(nodes.size(), 1, "应恰有 1 个倒下动画节点")
	if nodes.is_empty():
		return null
	return nodes[0] as Node3D

func _mesh_of(node: Node3D) -> ArrayMesh:
	assert_eq(node.get_child_count(), 1, "动画节点恰 1 个子节点")
	var mi := node.get_child(0) as MeshInstance3D
	assert_not_null(mi, "子节点应是 MeshInstance3D（真实贴图，不再是 MultiMesh 纯色方块）")
	if mi == null:
		return null
	var mesh := mi.mesh as ArrayMesh
	assert_not_null(mesh, "网格应是 ArrayMesh")
	if mesh == null:
		return null
	assert_eq(mesh.surface_get_material(0), Mc.world.block_material,
		"倾斜段材质 = 世界方块材质（同贴图同着色）")
	return mesh

func test_sapling_oak_mesh_uses_real_member_textures() -> void:
	_stage()
	var base := Vector3i(2, BASE_Y, 2)
	_grow_sapling_oak(base, 5)
	var logs: Array[Vector3i] = []
	for i in range(5):
		logs.append(base + Vector3i(0, i, 0))
	var cells: Array[Vector3i] = []
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			for dy in range(2, 9):
				var c := Vector3i(base.x + dx, base.y + dy, base.z + dz)
				if _def_id(c) == OAK_LEAVES:
					cells.append(c)
	assert_gt(cells.size(), 30, "树叶已长出")
	var got: Array = []
	var sub := Mc.events.on(&"block_group_broken",
		func(_o: Vector3i, members: Array, _c: StringName) -> void: got.append(members))
	_flush_break(logs[2])
	await _ticks(1)
	Mc.events.off(sub)
	assert_eq(got.size(), 1, "整株倒事件 1 次")
	var node := _fall_node()
	if node == null:
		return
	assert_eq(node.box_count(), (got[0] as Array).size(), "成员数 = 事件成员数")
	var mesh := _mesh_of(node)
	if mesh == null:
		return
	var members: Array = got[0]
	var cell_set: Dictionary = {}
	for c_v: Variant in members:
		cell_set[c_v] = true
	var faces := 0
	for c_v: Variant in members:
		var c := Vector3i(c_v)
		var dirs: Array[Vector3i] = [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 1, 0),
			Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
		for d: Vector3i in dirs:
			if not cell_set.has(c + d):
				faces += 1
	var arrays := mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var colors: PackedColorArray = arrays[Mesh.ARRAY_COLOR]
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	var indices: PackedInt32Array = arrays[Mesh.ARRAY_INDEX]
	assert_eq(verts.size(), faces * 4, "顶点数 = 外露面数 × 4（每个成员格都参与）")
	assert_eq(indices.size(), faces * 6, "索引数 = 外露面数 × 6")
	assert_eq(colors.size(), verts.size(), "颜色数组长度 = 顶点数")
	assert_eq(uvs.size(), verts.size(), "UV 数组长度 = 顶点数")
	var log_entry := _entry(OAK_LOG)
	var leaf_entry := _entry(OAK_LEAVES)
	var log_side: Array = log_entry["side"]
	var log_top: Array = log_entry["top"]
	var log_bottom: Array = log_entry["bottom"]
	var leaf_rect: Array = leaf_entry["side"]
	assert_gt(_count_in(uvs, log_side), 0, "出现树干侧面贴图")
	assert_gt(_count_in(uvs, log_top), 0, "出现树干顶面贴图")
	assert_gt(_count_in(uvs, log_bottom), 0, "出现树干底面贴图")
	assert_gt(_count_in(uvs, leaf_rect), 0, "出现树叶贴图")
	for i in range(uvs.size()):
		var uv := uvs[i]
		var is_leaf := _in_rect(uv, leaf_rect)
		var is_log := _in_rect(uv, log_side) or _in_rect(uv, log_top) or _in_rect(uv, log_bottom)
		assert_true(is_leaf or is_log, "顶点 UV %s 必须落在成员方块的真实图集格内" % str(uv))
		var col := colors[i]
		assert_almost_eq(col.g, 1.0, 1e-4, "天光通道 = 1")
		assert_almost_eq(col.b, 1.0, 1e-4, "面明暗通道 = 1")
		var kind := roundi(col.a * 8.0)
		if is_leaf:
			assert_eq(kind, LEAF_KIND, "树叶顶点带群系着色种类（2/8）")
		else:
			assert_eq(kind, 0, "原木顶点不着色")

func test_bamboo_mesh_uses_cross_texture() -> void:
	_stage()
	var col := _spawn_column(2, BASE_Y, 2, 4, BAMBOO)
	Mc.world._flush_edits()
	var got: Array = []
	var sub := Mc.events.on(&"block_group_broken",
		func(_o: Vector3i, members: Array, _c: StringName) -> void: got.append(members))
	_flush_break(col[1])
	await _ticks(1)
	Mc.events.off(sub)
	assert_eq(got.size(), 1, "竹子整株倒事件 1 次")
	var node := _fall_node()
	if node == null:
		return
	assert_eq(node.box_count(), 3, "成员数 = 3")
	var mesh := _mesh_of(node)
	if mesh == null:
		return
	var arrays := mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var colors: PackedColorArray = arrays[Mesh.ARRAY_COLOR]
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	assert_eq(verts.size(), 3 * 16, "每格竹子 2 个十字面片 × 双面 × 4 顶点")
	var cross_rect: Array = _entry(BAMBOO)["cross"]
	assert_eq(_count_in(uvs, cross_rect), uvs.size(), "全部 UV 都落在竹子十字贴图格内")
	for col_v in colors:
		assert_eq(roundi(col_v.a * 8.0), 0, "竹子不着色")
		assert_almost_eq(col_v.g, 1.0, 1e-4, "天光通道 = 1")

func test_cactus_mesh_uses_top_side_bottom_textures() -> void:
	_stage()
	var col := _spawn_column(2, BASE_Y, 2, 3, CACTUS)
	Mc.world._flush_edits()
	_flush_break(col[2])
	await _ticks(1)
	var node := _fall_node()
	if node == null:
		return
	assert_eq(node.box_count(), 2, "成员数 = 2")
	var mesh := _mesh_of(node)
	if mesh == null:
		return
	var arrays := mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var uvs: PackedVector2Array = arrays[Mesh.ARRAY_TEX_UV]
	assert_eq(verts.size(), 10 * 4, "两格仙人掌上下相邻各露 5 面")
	var entry := _entry(CACTUS)
	var top_rect: Array = entry["top"]
	var side_rect: Array = entry["side"]
	var bottom_rect: Array = entry["bottom"]
	assert_gt(_count_in(uvs, top_rect), 0, "出现仙人掌顶面贴图")
	assert_gt(_count_in(uvs, side_rect), 0, "出现仙人掌侧面贴图")
	assert_gt(_count_in(uvs, bottom_rect), 0, "出现仙人掌底面贴图")
	for uv in uvs:
		assert_true(_in_rect(uv, top_rect) or _in_rect(uv, side_rect)
			or _in_rect(uv, bottom_rect), "仙人掌 UV 落在自身贴图格内")

func test_textured_fall_node_finalizes_and_frees_on_time() -> void:
	_stage()
	var col := _spawn_column(2, BASE_Y, 2, 4, BAMBOO)
	Mc.world._flush_edits()
	_flush_break(col[1])
	await _ticks(1)
	var node := _fall_node()
	if node == null:
		return
	var mi := node.get_child(0) as MeshInstance3D
	assert_not_null(mi, "真实贴图网格节点")
	if mi == null:
		return
	var mesh := mi.mesh as ArrayMesh
	assert_eq(mesh.surface_get_material(0), Mc.world.block_material, "渐隐前 = 世界方块材质")
	var src: ShaderMaterial = Mc.world.block_material
	var switched := false
	var params_ok := false
	var max_fade := 0.0
	var guard := 0
	while is_instance_valid(node) and guard < 900:
		guard += 1
		if is_instance_valid(mesh):
			var mat := mesh.surface_get_material(0) as ShaderMaterial
			if mat != null and mat.shader != null \
					and mat.shader.resource_path == "res://packs/vanilla/tree_fall.gdshader":
				switched = true
				max_fade = maxf(max_fade, float(mat.get_shader_parameter(&"fade")))
				if not params_ok:
					params_ok = mat.get_shader_parameter(&"atlas") == src.get_shader_parameter(&"atlas") \
						and mat.get_shader_parameter(&"biome_lut") == src.get_shader_parameter(&"biome_lut") \
						and str(mat.get_shader_parameter(&"tint_colors")) \
							== str(src.get_shader_parameter(&"tint_colors")) \
						and str(mat.get_shader_parameter(&"tint_count")) \
							== str(src.get_shader_parameter(&"tint_count"))
		await get_tree().physics_frame
		await get_tree().process_frame
	assert_true(switched, "末段切到透明渐隐材质")
	assert_true(params_ok, "渐隐材质沿用世界材质的图集 / 群系调色板 / 着色表")
	assert_gt(max_fade, 0.05, "末段渐隐参数推进")
	assert_lt(guard, 900, "动画在 tree_fall_seconds + 余量内结束")
	assert_false(is_instance_valid(node), "动画节点已释放")
	assert_eq(_visual_nodes().size(), 0, "Mc.world 下无残留动画节点")

func test_world_ended_and_unload_clear_playing_nodes() -> void:
	_stage()
	var col := _spawn_column(2, BASE_Y, 2, 4, BAMBOO)
	Mc.world._flush_edits()
	_flush_break(col[1])
	await _ticks(1)
	var node := _fall_node()
	if node != null:
		Mc.events.emit(&"world_ended", [])
		await get_tree().process_frame
		assert_false(is_instance_valid(node), "world_ended 清理正在播放的动画节点")
		assert_eq(_visual_nodes().size(), 0, "world_ended 后无残留")
	var col2 := _spawn_column(6, BASE_Y, 2, 4, BAMBOO)
	Mc.world._flush_edits()
	_flush_break(col2[1])
	await _ticks(1)
	var node2 := _fall_node()
	if node2 != null:
		for id in Mc.packs.list():
			Mc.packs.unload(id)
		await get_tree().process_frame
		assert_false(is_instance_valid(node2), "卸包清理正在播放的动画节点")
