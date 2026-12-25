extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const VANILLA := "res://packs/vanilla"
const SY: int = 4
const CELL_Y: int = 8
const PLAINS_GRASS := [145, 189, 89]
const DESERT_GRASS := [191, 183, 85]
const TAIGA_FOLIAGE := [104, 164, 100]
const EPS := 1.0 / 510.0

var _rule_handles: Array[int] = []
var _mesh_streamer: Node = null
var _mesh_view: Node3D = null

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_free_mesh_nodes()
	_ChunkView.lut_clear()
	_WorldReset.reset_all(self)

func _free_mesh_nodes() -> void:
	if _mesh_streamer != null and is_instance_valid(_mesh_streamer):
		_mesh_streamer.free()
	_mesh_streamer = null
	if _mesh_view != null and is_instance_valid(_mesh_view):
		_mesh_view.free()
	_mesh_view = null

func _mesh_through_streamer(cells: Dictionary, sy: int, async: bool) -> void:
	_free_mesh_nodes()
	var c := Vector2i.ZERO
	var col := _Column.new(c.x, c.y)
	var sec = col.ensure_section(sy)
	for pos: Vector3i in cells:
		sec.ids[pos.x + 16 * (pos.z + 16 * pos.y)] = sec.index_of(Mc.blocks.state(cells[pos]))
	col.state = _Column._LIT
	Mc.world._put_column(c, col)
	for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var nb := _Column.new(c.x + d.x, c.y + d.y)
		nb.state = _Column._GENERATED
		Mc.world._put_column(c + d, nb)
	_fill_biome(c, &"minecraft:plains")
	_mesh_streamer = _Streamer.new()
	_mesh_streamer.attach(Mc.world, null)
	_mesh_view = _ChunkView.new()
	_mesh_view.setup(c.x, c.y, 2)
	add_child(_mesh_view)
	_mesh_streamer._views[c] = _mesh_view
	if async:
		var req: Dictionary = _mesh_streamer._mesh_request(c, sy)
		_mesh_streamer._dispatch_mesh_worker(c, sy, _mesh_streamer._bump_ver(c, sy), sec, req)
		var tid: int = _mesh_streamer._mesh_tasks[0]["tid"]
		while not WorkerThreadPool.is_task_completed(tid):
			await get_tree().process_frame
		_mesh_streamer._drain_mesh_tasks()
	else:
		_mesh_streamer._mesh_job(c.x, c.y, sy)

func test_only_sections_with_tinted_faces_take_lut_slots() -> void:
	Mc.world._begin(5)
	for mode: bool in [false, true]:
		_ChunkView.lut_clear()
		await _mesh_through_streamer({Vector3i(2, 2, 3): &"minecraft:stone"}, 4, mode)
		assert_eq(_ChunkView.lut_lookup(0, 0, 4), {}, "纯石头区段不占群系着色表项（异步=%s）" % mode)
		await _mesh_through_streamer({Vector3i(5, 2, 6): &"minecraft:grass_block"}, 8, mode)
		assert_ne(_ChunkView.lut_lookup(0, 0, 8), {}, "带草面的区段有群系着色表项（异步=%s）" % mode)

func _put_column_at(c: Vector2i) -> void:
	var col := _Column.new(c.x, c.y)
	col.state = _Column._GENERATED
	Mc.world._put_column(c, col)

func _fill_biome(c: Vector2i, biome: StringName) -> void:
	if Mc.world._column_at(c) == null:
		_put_column_at(c)
	for x in range(16):
		for z in range(16):
			Mc.world.set_biome(Vector3i((c.x << 4) + x, CELL_Y, (c.y << 4) + z), biome)

func _streamer() -> Node:
	var st := _Streamer.new()
	st.attach(Mc.world, null)
	return st

func _rgb(c: Color) -> Array:
	return [c.r8, c.g8, c.b8]

func _channel(tint: Dictionary, name: String) -> Color:
	var v: Variant = tint.get(StringName(name), null)
	if v == null:
		v = tint.get(name, null)
	return v if v is Color else Color(0, 0, 0)

func test_section_tint_uniform_biome_is_exact() -> void:
	var c := Vector2i.ZERO
	_fill_biome(c, &"minecraft:taiga")
	var tint: Dictionary = _streamer()._section_biome_tint(c, SY)
	assert_eq(_rgb(_channel(tint, "grass")), [134, 183, 131], "taiga 草色 = 表值")
	assert_eq(_rgb(_channel(tint, "foliage")), TAIGA_FOLIAGE, "taiga 叶色 = 表值")
	assert_eq(_rgb(_channel(tint, "water")), [63, 118, 228], "taiga 水色 = 表值")

func test_section_tint_reads_neighbor_chunk_cells() -> void:
	var c := Vector2i.ZERO
	_fill_biome(c, &"minecraft:plains")
	_fill_biome(c + Vector2i(1, 0), &"minecraft:desert")
	var st := _streamer()
	var g2: Color = _channel(st._section_biome_tint(c, SY), "grass")
	assert_almost_eq(g2.r, (32.0 * 145.0 + 16.0 * 191.0) / 48.0 / 255.0, EPS, "半径 2：东邻沙漠格进入窗口（32 平原 + 16 沙漠）")
	assert_gt(g2.r, 145.0 / 255.0, "高于纯平原")
	assert_lt(g2.r, 191.0 / 255.0, "低于纯沙漠")
	_rule_handles.append(FX.push_rules({"biome_blend_radius": 0}))
	assert_eq(_rgb(_channel(st._section_biome_tint(c, SY), "grass")), PLAINS_GRASS, "半径 0：窗口只剩本区块 16 格 → 纯平原")
	_rule_handles.append(FX.push_rules({"biome_blend_radius": 4}))
	assert_almost_eq(_channel(st._section_biome_tint(c, SY), "grass").r, 168.0 / 255.0, EPS, "半径 4：窗口跨 2 格进东邻 → 平原 / 沙漠各半")

func test_section_tint_cross_chunk_symmetric_and_weighted() -> void:
	var c := Vector2i.ZERO
	_fill_biome(c, &"minecraft:plains")
	var east := c + Vector2i(1, 0)
	var west := c + Vector2i(-1, 0)
	_fill_biome(east, &"minecraft:desert")
	_fill_biome(west, &"minecraft:desert")
	var st := _streamer()
	assert_almost_eq(_channel(st._section_biome_tint(c, SY), "grass").r, 168.0 / 255.0, EPS,
		"东西两邻皆沙漠 → 32 平原 + 32 沙漠 = 中点")
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var nb := c + Vector2i(dx, dz)
			if nb != c and nb != east and nb != west:
				_fill_biome(nb, &"minecraft:desert")
	assert_almost_eq(_channel(st._section_biome_tint(c, SY), "grass").r, 179.5 / 255.0, EPS,
		"八邻皆沙漠 → 16 平原 + 48 沙漠")
	assert_almost_eq(_channel(st._section_biome_tint(east, SY), "grass").r,
		(8.0 * 145.0 + 40.0 * 191.0) / 48.0 / 255.0, EPS, "从东邻沙漠区块看：8 平原（西缘）+ 40 沙漠")
	_rule_handles.append(FX.push_rules({"biome_blend_radius": 0}))
	assert_eq(_rgb(_channel(st._section_biome_tint(east, SY), "grass")), DESERT_GRASS, "半径 0 时沙漠区块纯沙漠")

func test_section_tint_water_channel_follows_swamp() -> void:
	var c := Vector2i.ZERO
	_fill_biome(c, &"minecraft:plains")
	_fill_biome(c + Vector2i(0, 1), &"minecraft:swamp")
	var tint: Dictionary = _streamer()._section_biome_tint(c, SY)
	assert_eq(_channel(tint, "water").r8, 74, "水色：32 平原 63 + 16 沼泽 97 → 74.33")
	assert_eq(_channel(tint, "grass").g8, 163, "草色 G：32×189 + 16×112 → 163.33")

func test_section_tint_zero_table_is_empty() -> void:
	var c := Vector2i.ZERO
	_fill_biome(c, &"minecraft:plains")
	_rule_handles.append(FX.push_rules({"biome_colors": {}}))
	assert_eq(_streamer()._section_biome_tint(c, SY), {}, "空 biome_colors → 不着色")
	assert_eq(_streamer()._section_biome_tint(c + Vector2i(5, 5), SY), {}, "未加载列 → 不着色")

func test_lut_key_and_slot_formula() -> void:
	assert_eq(_ChunkView.lut_key(3, 5, 4), (3 << 16) | (5 << 8) | 0, "key = cx 低 8 位 << 16 | cz 低 8 位 << 8 | 区段世界 y >> 4 的低 8 位")
	assert_eq(_ChunkView.lut_key(-1, 0, 0), (255 << 16) | 252, "负坐标取二进制低 8 位（-1 → 255；y = -64 → -4 → 252）")
	assert_eq(_ChunkView.lut_key(256 + 7, 3, 4), _ChunkView.lut_key(7, 3, 4), "相差 256 区块同键（加载窗口 ≤ 256 区块）")
	var key: int = _ChunkView.lut_key(12, -34, 9)
	var slot: int = _ChunkView.lut_slot(key)
	assert_true(slot >= 0 and slot < _ChunkView.lut_entries(), "槽位落在表内")
	var want: int = ((key * 2654435761) % 4294967296) >> 20
	assert_eq(slot, want, "槽位 = (key × 2654435761 mod 2^32) >> 20（与着色器 uint 乘法同口径）")
	var seen: Dictionary = {}
	for i in range(200):
		seen[_ChunkView.lut_slot(_ChunkView.lut_key(i * 7, i * 13, i % 16))] = true
	assert_gt(seen.size(), 150, "散列分布均匀（200 键 ≥ 150 个不同槽）")

func test_lut_write_lookup_and_pixels() -> void:
	var tex: Texture2D = _ChunkView.lut_texture()
	assert_eq(tex.get_width(), 64, "查找表宽 64 像素（每行 16 槽 × 4 像素）")
	assert_eq(tex.get_height(), 256, "查找表高 256 像素（4096 槽）")
	var tint := {
		&"grass": Color8(145, 189, 89), &"foliage": Color8(119, 171, 47), &"water": Color8(63, 118, 228),
	}
	assert_true(_ChunkView.lut_write(3, -7, 9, tint), "写入成功")
	assert_eq(_ChunkView.lut_lookup(3, -7, 9), tint, "同键回读同一字典")
	assert_eq(_ChunkView.lut_lookup(3, -7, 10), {}, "相邻区段查不到")
	assert_eq(_ChunkView.lut_lookup(4, -7, 9), {}, "相邻区块查不到")
	var slot: int = _ChunkView.lut_slot_of(_ChunkView.lut_key(3, -7, 9))
	assert_true(slot >= 0, "已占槽位可定位")
	var img: Image = _ChunkView.lut_image()
	var key: int = _ChunkView.lut_key(3, -7, 9)
	var k: Color = img.get_pixel((slot * 4) % 64, (slot * 4) >> 6)
	assert_eq([k.r8, k.g8, k.b8, k.a8], [(key >> 16) & 255, (key >> 8) & 255, key & 255, 255], "0 号像素 = 键 + 有效位")
	assert_eq(img.get_pixel((slot * 4 + 1) % 64, (slot * 4 + 1) >> 6), Color8(145, 189, 89), "1 号像素 = 草色")
	assert_eq(img.get_pixel((slot * 4 + 2) % 64, (slot * 4 + 2) >> 6), Color8(119, 171, 47), "2 号像素 = 叶色")
	assert_eq(img.get_pixel((slot * 4 + 3) % 64, (slot * 4 + 3) >> 6), Color8(63, 118, 228), "3 号像素 = 水色")
	var tint2 := {&"grass": Color8(1, 2, 3), &"foliage": Color8(1, 2, 3), &"water": Color8(1, 2, 3)}
	assert_true(_ChunkView.lut_write(3, -7, 9, tint2), "同键覆写")
	assert_eq(_ChunkView.lut_lookup(3, -7, 9), tint2, "覆写后读到新值")
	assert_eq(_ChunkView.lut_count(), 1, "覆写不增条目")
	_ChunkView.lut_clear()
	assert_eq(_ChunkView.lut_count(), 0, "清空")
	assert_eq(_ChunkView.lut_lookup(3, -7, 9), {}, "清空后查不到")

func test_lut_survives_collisions_and_purges_unloaded() -> void:
	for cx in range(3):
		_put_column_at(Vector2i(cx, 200))
	var kept: Dictionary = {}
	for cx in range(3):
		for sy in range(_Column._SECTION_COUNT):
			var t := {&"grass": Color8(cx, sy, 1), &"foliage": Color8(0, 0, 0), &"water": Color8(0, 0, 0)}
			assert_true(_ChunkView.lut_write(cx, 200, sy, t), "常驻区段写入")
			kept[Vector3i(cx, 200, sy)] = t
	var ok := 0
	var total: int = 3 * _ChunkView.lut_entries() / 4
	for i in range(total):
		if _ChunkView.lut_write(i & 255, 1 + (i >> 8), i % 16, {&"grass": Color8(9, 9, 9)}):
			ok += 1
	assert_eq(ok, total, "超容量写入全部返回成功（溢出触发清理重建）")
	assert_true(_ChunkView.lut_count() <= _ChunkView.lut_entries(), "条目数不越界")
	for k_v: Vector3i in kept.keys():
		assert_eq(_ChunkView.lut_lookup(k_v.x, k_v.y, k_v.z), kept[k_v], "已加载列的区段在重建后保留 %s" % str(k_v))
	_ChunkView.lut_clear()
	var mid: int = _ChunkView.lut_entries() / 2
	for i in range(mid):
		assert_true(_ChunkView.lut_write(i & 255, 3 + (i >> 8), 4, {&"grass": Color8(1, 1, 1)}), "半表写入")
	var found := 0
	for i in range(mid):
		if not _ChunkView.lut_lookup(i & 255, 3 + (i >> 8), 4).is_empty():
			found += 1
	assert_eq(found, mid, "半表负载下线性探查无丢失")

func test_sync_section_feeds_lut() -> void:
	var pal_cell := Array()
	for id in range(3):
		pal_cell.append(PackedInt32Array([id, id, id, id, id, id]))
	var vox := PackedByteArray()
	vox.resize(16 * 16 * 16)
	vox[4 + 16 * (4 + 16 * 4)] = 1
	var light := PackedByteArray()
	light.resize(16 * 16 * 16)
	light.fill(15)
	var dark := PackedByteArray()
	dark.resize(16 * 16 * 16)
	var empty := PackedByteArray()
	empty.resize(256)
	var borders: Array = []
	for f in range(6):
		borders.append(empty)
	var res: Dictionary = _Mesher.build(vox, PackedByteArray([0, 1, 0]), PackedByteArray([0, 1, 0]),
		PackedByteArray([0, 0, 1]), pal_cell, light, dark, borders, borders, borders, PackedByteArray(),
		{"atlas_grid": 32})
	assert_gt((res["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "夹具有面")
	var tint := {&"grass": Color8(10, 20, 30), &"foliage": Color8(40, 50, 60), &"water": Color8(70, 80, 90)}
	res["biome_tint"] = tint
	var view := _ChunkView.new()
	add_child_autofree(view)
	view.setup(17, -23, 2)
	view.sync_section(SY, res, SY * 16 + _Topo._MIN_Y, 2)
	assert_eq(_ChunkView.lut_lookup(17, -23, SY), tint, "sync_section 把 biome_tint 写入本区段键")
	var tex: Variant = Mc.world.block_material.get_shader_parameter(&"biome_lut")
	assert_true(tex is Texture2D and tex == _ChunkView.lut_texture(), "方块材质挂上查找表贴图")
	var mi: MeshInstance3D = view.get_node(NodePath("sec_%d" % SY))
	assert_almost_eq(mi.position.y, float(SY * 16 + _Topo._MIN_Y), 0.0001, "区段节点原点 y = 区段世界 y（着色器按键来源）")
	assert_true(absf(mi.global_position.x / 16.0 - 17.0) < 0.0001 and absf(mi.global_position.z / 16.0 + 23.0) < 0.0001,
		"区段节点世界原点 = (cx × 16, ·, cz × 16)")

func test_sky_day_color_follows_all_fourteen_biomes() -> void:
	var res: Variant = load(VANILLA + "/rules/rules.json")
	var colors: Dictionary = (res as JSON).data["biome_colors"]
	assert_eq(colors.size(), 14, "biome_colors 覆盖 14 个群系")
	Mc.world._begin(11)
	_rule_handles.append(FX.push_rules({"biome_blend_radius": 0}))
	var seen: Dictionary = {}
	for id_v: Variant in colors.keys():
		var id := StringName(String(id_v))
		_fill_biome(Vector2i.ZERO, id)
		Mc.world._sky_cell_set = false
		var day: Color = Mc.world._biome_sky_day()
		var want: Array = (colors[id_v] as Dictionary)["sky"]
		assert_eq([day.r8, day.g8, day.b8], [int(want[0]), int(want[1]), int(want[2])], "%s 天空色 = sky 通道" % id)
		seen[day] = true
	assert_gte(seen.size(), 9, "14 群系的天空色互不相同（vanilla jar 口径 ≥ 9 种）")
	_fill_biome(Vector2i.ZERO, &"minecraft:desert")
	Mc.world._sky_cell_set = false
	Mc.world._sky_factor = 1.0
	Mc.world._update_sky_color(1.0, true)
	assert_true(Mc.world._env_day.background_color.is_equal_approx(Color8(110, 177, 255)), "白天背景 = 沙漠天空色（jar effects.sky_color 0x6EB1FF）")
	assert_true(Mc.world._env_day.fog_light_color.is_equal_approx(Color8(110, 177, 255)), "雾色跟随")
	var rig: ShaderMaterial = Mc.world._sky_rig._sky_mat
	var dv: Vector3 = rig.get_shader_parameter(&"day_color")
	assert_almost_eq(dv.x, 110.0 / 255.0, EPS, "天空球 day_color.r = 沙漠天空色")
	assert_almost_eq(dv.y, 177.0 / 255.0, EPS, "天空球 day_color.g = 沙漠天空色")
	Mc.world._update_sky_color(0.0, true)
	assert_true(Mc.world._env_day.background_color.is_equal_approx(Color8(10, 20, 48)), "夜晚回到夜色（与群系无关）")
	_fill_biome(Vector2i.ZERO, &"minecraft:pale_garden")
	Mc.world._sky_cell_set = false
	Mc.world._update_sky_color(1.0, true)
	assert_true(Mc.world._env_day.background_color.is_equal_approx(Color8(185, 185, 185)), "苍白花园天空灰白")

func test_sky_day_color_blends_across_chunk_border() -> void:
	Mc.world._begin(5)
	var c := Vector2i.ZERO
	_fill_biome(c, &"minecraft:plains")
	_fill_biome(c + Vector2i(1, 0), &"minecraft:pale_garden")
	Mc.world._sky_cell_set = false
	var day: Color = Mc.world._biome_sky_day()
	assert_eq([day.r8, day.g8, day.b8], [142, 173, 232], "32 平原 + 16 苍白花园 → 与区段着色同一混合窗口")
	assert_false(day.is_equal_approx(Color8(120, 167, 255)), "不是纯平原")

func test_sky_day_color_zero_table_falls_back_to_rule() -> void:
	Mc.world._begin(5)
	_fill_biome(Vector2i.ZERO, &"minecraft:desert")
	_rule_handles.append(FX.push_rules({"biome_colors": {}}))
	Mc.world._sky_cell_set = false
	var day: Color = Mc.world._biome_sky_day()
	assert_true(day.is_equal_approx(Color8(120, 167, 255)), "空 biome_colors → sky_day_color 规则值")
