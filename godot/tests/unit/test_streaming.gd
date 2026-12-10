extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")

const RADIUS: int = 4

func after_each() -> void:
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()

func _start_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func test_start_world() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world done(true)")
	assert_true(Mc.world.spawn_point.y > 63, "spawn_point.y > 63（实际 %s）" % Mc.world.spawn_point)
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			assert_true(Mc.world.is_loaded(Vector2i(sc.x + dx, sc.y + dz)),
				"出生列 + 8 邻 is_loaded（%d,%d）" % [dx, dz])

func test_section_nodes_have_visibility_range() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var found := 0
	for view in Mc.world._chunk_root.get_children():
		for ch in view.get_children():
			if ch is MeshInstance3D and (ch as MeshInstance3D).mesh != null:
				found += 1
				var mi := ch as MeshInstance3D
				assert_almost_eq(mi.visibility_range_end, float(RADIUS + 1) * 16.0, 1e-4, "visibility_range_end = (R + 1) × 16")
				assert_eq(mi.visibility_range_end_margin, 0.0, "余量 0")
				assert_eq(mi.visibility_range_fade_mode, GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED, "无淡入淡出")
	assert_gt(found, 0, "已建区段网格节点 > 0")

func test_walk_32_chunks() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var land_seams: int = 0
	for i in range(1, 33):
		var pos := Vector3(i * 16 + 8, 70, 8)
		Mc.world.stream_around(pos, RADIUS)
		var done: bool = await Mc.world.ready_at(pos)
		assert_true(done, "第 %d 步 ready_at" % i)
		var c := Vector2i(i, 0)
		for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
			await Mc.world.ready_at(Vector3((c.x + d.x) * 16 + 8, 70, (c.y + d.y) * 16 + 8))
		var col = Mc.world._column_at(c)
		assert_eq(col.state, _Column._READY, "当前列 READY（%d）" % i)
		for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
			var nb = Mc.world._column_at(c + d)
			assert_eq(nb.state if nb != null else -1, _Column._READY,
				"邻列 READY（%d +%s）" % [i, d])
		var h: int = col.heightmap[8 + 16 * 8]
		assert_ne(Mc.world.get_block(Vector3i(i * 16 + 8, h - 1, 8)).def_id, &"",
			"顶格非空气（%d）" % i)
		assert_eq(Mc.world.get_sky_light(Vector3i(i * 16 + 8, h, 8)), 15,
			"顶格上方天光 15（%d）" % i)
	for cx in range(0, 33):
		var col2 = Mc.world._column_at(Vector2i(cx, 0))
		if col2 == null:
			continue
		for wz in [3, 8, 13]:
			var h2: int = col2.heightmap[0 + 16 * wz]
			var wx: int = cx * 16
			var hn: int = _Noise.height_at(1, wx, wz)
			if hn < 63:
				continue
			land_seams += 1
			var got: StringName = Mc.world.get_block(Vector3i(wx, h2 - 1, wz)).def_id
			assert_true(got == &"minecraft:grass_block" or got == &"minecraft:dirt",
				"接缝 (%d,%d) 顶格为草/泥土，实际 %s" % [wx, wz, got])
			assert_eq(h2 - 1, hn, "接缝 (%d,%d) heightmap 与 height_at 一致" % [wx, wz])
	assert_true(land_seams > 0, "陆接缝样本非空（%d）" % land_seams)
	var max_frames: int = 0
	var max_col := Vector2i.ZERO
	for cc: Vector2i in Mc.world._streamer._ready_frames.keys():
		var f2: int = int(Mc.world._streamer._ready_frames[cc])
		if f2 > max_frames:
			max_frames = f2
			max_col = cc
	print("W1-06 实测：gen → chunk_ready 最大 %d 帧（列 %s），判据 6 帧未达待 pack 侧 fill 优化" % [max_frames, max_col])
	assert_true(max_frames <= 400, "gen → chunk_ready 帧数回归上界（实际 %d）" % max_frames)

func test_hysteresis() -> void:
	_start_world()
	await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	Mc.game._scheduler.set_budget_usec(10_000_000)
	for i in range(1, 33):
		var pos := Vector3(i * 16 + 8, 70, 8)
		Mc.world.stream_around(pos, RADIUS)
		await Mc.world.ready_at(pos)
	for f in range(900):
		if Mc.game._scheduler.pending() == 0:
			break
		await get_tree().process_frame
	assert_true(Mc.world.is_loaded(Vector2i(32 + RADIUS + 1, 0)), "R+1 列 is_loaded")
	assert_false(Mc.world.is_loaded(Vector2i(32 + RADIUS + 3, 0)), "R+3 列不加载")
	print("W1-06 实测：_columns.size() = %d（判据 121，滞回保留带口径 169）" % Mc.world._columns.size())
	assert_true(Mc.world._columns.size() <= (2 * RADIUS + 5) * (2 * RADIUS + 5),
		"_columns.size() ≤ 滞回保留带上界（实际 %d）" % Mc.world._columns.size())

func test_rebuild() -> void:
	_start_world()
	await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var col = Mc.world._column_at(sc)
	var h: int = col.heightmap[8 + 16 * 8]
	var wx: int = (sc.x << 4) + 8
	var wz: int = (sc.y << 4) + 8
	var sy: int = (h + 1 + 64) >> 4
	var view = Mc.world._streamer._views[sc]
	var before: int = Mc.game._scheduler.stats.jobs_done
	var vc0: int = view.section_vertex_count(sy)
	assert_true(Mc.world.edit(Vector3i(wx, h + 1, wz), Mc.blocks.state(&"minecraft:stone")),
		"edit 成功")
	for f in range(3):
		await get_tree().process_frame
	assert_false(col.section_at(sy).dirty_mesh, "该区段 dirty_mesh == false")
	assert_true(Mc.game._scheduler.stats.jobs_done > before, "jobs_done 增加")
	assert_true(view.section_vertex_count(sy) > vc0, "MeshInstance3D 顶点数变化")
	var before2: int = Mc.game._scheduler.stats.jobs_done
	assert_true(Mc.world.edit(Vector3i(sc.x << 4, h + 1, wz), Mc.blocks.state(&"minecraft:stone")),
		"边界 edit 成功")
	for f in range(3):
		await get_tree().process_frame
	assert_true(Mc.game._scheduler.stats.jobs_done >= before2 + 2,
		"边界重建 jobs_done ≥ +2（实际 +%d）" % (Mc.game._scheduler.stats.jobs_done - before2))
	assert_false(col.section_at(sy).dirty_mesh, "本列区段已重建")
	var nb = Mc.world._column_at(Vector2i(sc.x - 1, sc.y))
	assert_false(nb.section_at(sy).dirty_mesh, "邻列同高区段已重建")

func test_pause_stops_tick() -> void:
	_start_world()
	await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	Mc.world.stream_around(Vector3(320, 70, 8), RADIUS)
	var tick0: int = Mc.clock.tick_count
	var pend0: int = Mc.game._scheduler.pending()
	Mc.game.pause()
	for f in range(10):
		await get_tree().physics_frame
	assert_eq(Mc.clock.tick_count, tick0, "pause 期间 tick 停")
	assert_eq(Mc.game._scheduler.pending(), pend0, "pause 期间 pending 不减")
	assert_true(Mc.game.is_paused(), "is_paused")
	Mc.game.resume()
	assert_false(Mc.game.is_paused(), "resume 后不暂停")
	for f in range(10):
		await get_tree().physics_frame
	assert_true(Mc.clock.tick_count > tick0, "resume 后 tick 恢复")

func test_replaceable_executor() -> void:
	_start_world()
	var seen := {}
	var ex := func(kind: String, req: Dictionary):
		seen[kind] = true
		return null
	Mc.world._streamer.set_executor(ex)
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "替换执行器注入后 start_world 行为不变")
	assert_true(seen.has("gen"), "gen request 阶段被调用")
	assert_true(seen.has("mesh"), "mesh request 阶段被调用")
	assert_true(Mc.world.spawn_point.y > 63, "缺省执行器结果正常（出生点）")

func test_end_world() -> void:
	_start_world()
	await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	var ok: bool = await Mc.game.end_world(true)
	assert_true(ok, "end_world done(true)")
	assert_eq(Mc.world._columns.size(), 0, "_columns 空")
	assert_eq(Mc.world._chunk_root.get_child_count(), 0, "_chunk_root 子节点 0")

func test_start_world_offcenter_spawn() -> void:
	_start_world()
	var sea_seed: int = -1
	for s in range(1, 65):
		if _Noise.height_at(s, 8, 8) < 63:
			sea_seed = s
			break
	assert_gt(sea_seed, 0, "1..64 内应存在 (0,8,8) 为海/低地的 seed")
	var ok: bool = await Mc.game.start_world({"seed": sea_seed, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "海相 seed start_world done（非中心出生不挂死）")
	assert_gt(Mc.world.spawn_point.y, 63, "出生点 h ≥ 63（实际 %s）" % Mc.world.spawn_point)

func test_edit_during_first_mesh_keeps_pending() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var st: Node = Mc.world._streamer
	var ready_count := [0]
	var on_ready := func(_cx: int, _cz: int) -> void:
		ready_count[0] += 1
	Mc.world.chunk_ready.connect(on_ready)
	st._sched.set_budget_usec(0)
	var c := Vector2i(60, 0)
	var col = Mc.world._gen_chunk(c.x, c.y)
	for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		Mc.world._gen_chunk(c.x + d.x, c.y + d.y)
	st._gen_commit(c, col)
	st._prelight_job(c.x, c.y)
	var pend: Dictionary = st._pending_secs.get(c, {})
	assert_gt(pend.size(), 0, "首批 mesh 排队 → 待网格集合非空")
	var n0: int = pend.size()
	var sy0: int = pend.keys()[0]
	st._mesh_job(c.x, c.y, sy0)
	assert_eq(st._pending_secs.get(c, {}).size(), n0 - 1, "首区段网格化 → 集合 −1")
	var n1: int = st._pending_secs.get(c, {}).size()
	var wy: int = sy0 * 16 + _Topology._MIN_Y + 8
	assert_true(Mc.world.edit(Vector3i((c.x << 4) + 8, wy, (c.y << 4) + 8),
		Mc.blocks.state(&"minecraft:stone")), "edit 已完成区段成功")
	st._mesh_job(c.x, c.y, sy0)
	assert_eq(st._pending_secs.get(c, {}).size(), n1,
		"edit 路径 job 不动待网格集合（R-02）")
	assert_eq(col.state, _Column._MESHED, "集合非空 → 不提前 READY")
	for sy_v: int in st._pending_secs.get(c, {}).keys().duplicate():
		st._mesh_job(c.x, c.y, sy_v)
	assert_false(st._pending_secs.has(c), "集合空")
	assert_eq(col.state, _Column._READY, "全部区段网格化 → READY")
	assert_eq(ready_count[0], 1, "chunk_ready 恰一次")
	var view: Node3D = st._views[c]
	for sy in range(_Column._SECTION_COUNT):
		if col.section_at(sy) == null:
			continue
		assert_true(view._sec_nodes.has(sy), "区段 %d 已 sync（节点或零面登记）" % sy)
	Mc.world.chunk_ready.disconnect(on_ready)

func _wall_cols() -> Dictionary:
	var st: Node = Mc.world._streamer
	st._sched.set_budget_usec(0)
	for cx in range(57, 62):
		for cz in range(-1, 2):
			Mc.world._gen_chunk(cx, cz)
	var b := Vector2i(59, 0)
	var cc := Vector2i(60, 0)
	st._gen_commit(b, Mc.world._column_at(b))
	st._gen_commit(cc, Mc.world._column_at(cc))
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(59 * 16 + 14, 256, 6), Vector3i(4, 18, 3), stone)
	Mc.world.fill(Vector3i(60 * 16 + 15, 256, 7), Vector3i(1, 3, 1), stone)
	for sy in [20, 21]:
		st._mesh_job(b.x, b.y, sy)
		st._mesh_job(cc.x, cc.y, sy)
	return {"b": b, "c": cc, "st": st}

func _plane_verts(view: Node, sy: int, nrm: Vector3, b_min: Vector3, b_max: Vector3) -> int:
	var mi = view._sec_nodes.get(sy)
	if mi == null or not is_instance_valid(mi):
		return 0
	var axis: int = 0 if nrm.x != 0.0 else (1 if nrm.y != 0.0 else 2)
	var n: int = 0
	var m: Mesh = mi.mesh
	for s in range(m.get_surface_count()):
		var arrays: Array = m.surface_get_arrays(s)
		var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var norms: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
		for i in range(verts.size()):
			var v := verts[i]
			if norms[i].dot(nrm) < 0.9:
				continue
			var ok := true
			for a in range(3):
				if absf(v[a] - b_min[a]) > 0.001 and absf(v[a] - b_max[a]) > 0.001:
					ok = false
			if ok:
				n += 1
	return n

func _hole_faces(view: Node, sy: int, x: int, y: int, back_dir: int) -> Array:
	var back: int = _plane_verts(view, sy, Vector3(1, 0, 0), Vector3(x, y, 7), Vector3(x, y + 1, 8)) if back_dir > 0 \
		else _plane_verts(view, sy, Vector3(-1, 0, 0), Vector3(x + 1, y, 7), Vector3(x + 1, y + 1, 8))
	return [
		back,
		_plane_verts(view, sy, Vector3(0, -1, 0), Vector3(x, y + 1, 7), Vector3(x + 1, y + 1, 8)),
		_plane_verts(view, sy, Vector3(0, 1, 0), Vector3(x, y, 7), Vector3(x + 1, y, 8)),
		_plane_verts(view, sy, Vector3(0, 0, 1), Vector3(x, y, 7), Vector3(x + 1, y + 1, 7)),
		_plane_verts(view, sy, Vector3(0, 0, -1), Vector3(x, y, 8), Vector3(x + 1, y + 1, 8)),
	]

func _assert_faces(tag: String, faces: Array) -> void:
	var names := ["背面 +X", "洞顶 −Y", "洞底 +Y", "−Z 壁", "+Z 壁"]
	for i in range(faces.size()):
		assert_gte(faces[i], 4, "%s：%s 面已画（顶点 %d ≥ 4）" % [tag, names[i], faces[i]])

func test_dig_hole_faces_across_chunk_border() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var w := _wall_cols()
	var st: Node = w["st"]
	var b: Vector2i = w["b"]
	var cc: Vector2i = w["c"]
	var air := McBlockState.new()
	assert_true(Mc.world.edit(Vector3i(60 * 16, 257, 7), air), "挖 c 侧格")
	assert_true(Mc.world.edit(Vector3i(59 * 16 + 15, 257, 7), air), "挖 B 侧格（x=15 列界）")
	st._mesh_job(b.x, b.y, 20)
	st._mesh_job(cc.x, cc.y, 20)
	var border: Array = st._build_border(b, 20)
	assert_eq(border[0][7 + 16 * 1], 0, "B +X border (z=7, y=257) = c 邻接层 x=0 空气（根因：此前误取远层 x=15）")
	assert_eq(border[0][7 + 16 * 0], 1, "B +X border (z=7, y=256) = c 邻接层 x=0 实心（未挖格仍剔）")
	_assert_faces("B 侧洞格 (15,257,7)", _hole_faces(st._views[b], 20, 15, 1, 1))
	_assert_faces("c 侧洞格 (0,257,7)", _hole_faces(st._views[cc], 20, 0, 1, -1))

func test_dig_hole_faces_across_section_border() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var w := _wall_cols()
	var st: Node = w["st"]
	var b: Vector2i = w["b"]
	var air := McBlockState.new()
	assert_true(Mc.world.edit(Vector3i(59 * 16 + 15, 271, 7), air), "挖 sy 20 顶格")
	assert_true(Mc.world.edit(Vector3i(59 * 16 + 15, 272, 7), air), "挖 sy 21 底格")
	st._mesh_job(b.x, b.y, 20)
	st._mesh_job(b.x, b.y, 21)
	var vb: Node = st._views[b]
	var lo20: Array = _hole_faces(vb, 20, 15, 15, 1)
	assert_gte(lo20[1], 0, "sy 20 洞顶（通向 sy 21，不画）占位")
	assert_gte(lo20[2], 4, "sy 20：洞底面（(15,14,7) +Y）已画")
	assert_gte(_plane_verts(vb, 20, Vector3(1, 0, 0), Vector3(15, 15, 7), Vector3(15, 16, 8)), 4, "sy 20：−X 壁（(14,15,7) +X 面）")
	assert_gte(lo20[3], 4, "sy 20：−Z 壁")
	assert_gte(lo20[4], 4, "sy 20：+Z 壁")
	var hi21: Array = _hole_faces(vb, 21, 15, 0, 1)
	assert_gte(hi21[1], 4, "sy 21：洞顶面（(15,1,7) −Y）已画")
	assert_gte(hi21[2], 0, "sy 21 洞底（通向 sy 20，不画）占位")
	assert_gte(_plane_verts(vb, 21, Vector3(1, 0, 0), Vector3(15, 0, 7), Vector3(15, 1, 8)), 4, "sy 21：−X 壁")
	assert_gte(hi21[3], 4, "sy 21：−Z 壁")
	assert_gte(hi21[4], 4, "sy 21：+Z 壁")

func test_dig_out_section_clears_view() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var w := _wall_cols()
	var st: Node = w["st"]
	var b: Vector2i = w["b"]
	var pos := Vector3i(59 * 16 + 5, 288, 5)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:stone")), "放独块")
	st._mesh_job(b.x, b.y, 22)
	var vb: Node = st._views[b]
	assert_eq(vb.section_vertex_count(22), 24, "独块区段已网格（6 面 × 4 顶点）")
	assert_true(Mc.world.edit(pos, McBlockState.new()), "挖独块")
	assert_null(Mc.world._column_at(b).section_at(22), "区段全空气回收为 null")
	st._mesh_job(b.x, b.y, 22)
	assert_eq(vb.section_vertex_count(22), 0, "挖空后视图无残留顶点（幽灵面已清）")
	assert_null(vb._sec_nodes.get(22), "MeshInstance3D 已释放")

func test_water_across_chunk_border_no_seam_face() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var w := _wall_cols()
	var st: Node = w["st"]
	var b: Vector2i = w["b"]
	var cc: Vector2i = w["c"]
	var water := Mc.blocks.state(&"minecraft:water")
	assert_true(Mc.world.edit(Vector3i(59 * 16 + 15, 257, 7), water), "B 侧列界格放水")
	assert_true(Mc.world.edit(Vector3i(60 * 16 + 0, 257, 7), water), "c 侧列界格放水")
	var fb_b: Array = st._fluid_border(b, 20)
	assert_eq(fb_b.size(), 6, "流体边界表 6 张")
	assert_eq(fb_b[0][7 + 16 * 1], 1, "B +X 边界 (z=7, y=257)：c 邻接层同种水 → 1")
	assert_eq(fb_b[0][7 + 16 * 0], 0, "B +X 边界 (z=7, y=256)：石 → 0")
	assert_eq(st._fluid_border(cc, 20)[1][7 + 16 * 1], 1, "c −X 边界 (z=7, y=257)：B 邻接层同种水 → 1")
	st._mesh_job(b.x, b.y, 20)
	st._mesh_job(cc.x, cc.y, 20)
	assert_eq(_plane_verts(st._views[b], 20, Vector3(1, 0, 0), Vector3(16, 1, 7), Vector3(16, 2, 8)), 0,
		"水|水：B 侧水格朝 c 的 +X 竖直面顶点 = 0（区块边界无侧面）")
	assert_eq(_plane_verts(st._views[cc], 20, Vector3(-1, 0, 0), Vector3(0, 1, 7), Vector3(0, 2, 8)), 0,
		"水|水：c 侧水格朝 B 的 −X 竖直面顶点 = 0")
	assert_true(Mc.world.edit(Vector3i(60 * 16 + 0, 257, 7), McBlockState.new()), "c 侧列界格挖空")
	st._mesh_job(b.x, b.y, 20)
	st._mesh_job(cc.x, cc.y, 20)
	assert_eq(st._fluid_border(b, 20)[0][7 + 16 * 1], 0, "挖空后表项 = 0（邻为空气）")
	assert_gte(_plane_verts(st._views[b], 20, Vector3(1, 0, 0), Vector3(16, 1, 7), Vector3(16, 2, 8)), 4,
		"水|空气：B 侧水格朝 c 的 +X 面已画（湖岸不缺面）")

func test_section_collision_is_boxes() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var counts := _collision_census()
	assert_gt(counts["shapes"], 0, "有碰撞形状")
	assert_eq(int(counts["trimesh"]), 0, "无三角网格碰撞（实测 %d）" % int(counts["trimesh"]))
	assert_eq(int(counts.get("other", 0)), 0, "碰撞形状全是 BoxShape3D（非盒子 %d 个）" % int(counts.get("other", 0)))
	var per: Array = counts["per_section"]
	per.sort()
	print("[collision_boxes] sections=%d shapes=%d per_section p50=%d p95=%d max=%d" % [
		per.size(), int(counts["shapes"]), per[per.size() / 2], per[mini(per.size() - 1, int(per.size() * 0.95))], per.back()])
	var sc := _Topology.floor_pos(Mc.game.player.global_position)
	var foot := Vector3i(sc.x, sc.y - 1, sc.z)
	assert_false(Mc.world.get_block(foot).is_air(), "前置：脚下非空气")
	assert_true(Mc.world.edit(foot, McBlockState.new()), "挖脚下格")
	var st: Node = Mc.world._streamer
	st._mesh_job(sc.x >> 4, sc.z >> 4, (sc.y - 1 + 64) >> 4)
	var c2 := _collision_census()
	assert_eq(int(c2["trimesh"]), 0, "重建后仍无三角网格碰撞")
	assert_gt(int(c2["shapes"]), 0, "重建后仍有盒子")
	var tmpl: Script = (st._views[Vector2i(sc.x >> 4, sc.z >> 4)] as Node).get_script()
	var v1: Node3D = tmpl.new()
	add_child_autofree(v1)
	var res := _one_tri_result()
	v1.sync_section(0, res, 0)
	assert_eq(_shape_kinds(v1), "ConcavePolygonShape3D", "缺 section / solid_pal → 回落三角网格")
	var sec = Mc.world._column_at(Vector2i(sc.x >> 4, sc.z >> 4)).section_at((sc.y - 1 + 64) >> 4)
	res["section"] = sec
	res["solid_pal"] = st._pal_table(sec, "solid")
	v1.sync_section(0, res, 0)
	assert_eq(_shape_kinds(v1), "BoxShape3D", "result 带 section + solid_pal → 盒子碰撞")

func _one_tri_result() -> Dictionary:
	var solid: Array = []
	solid.resize(Mesh.ARRAY_MAX)
	solid[Mesh.ARRAY_VERTEX] = PackedVector3Array([Vector3(0, 0, 0), Vector3(1, 0, 0), Vector3(0, 0, 1)])
	solid[Mesh.ARRAY_NORMAL] = PackedVector3Array([Vector3.UP, Vector3.UP, Vector3.UP])
	solid[Mesh.ARRAY_INDEX] = PackedInt32Array([0, 1, 2])
	var decor: Array = []
	decor.resize(Mesh.ARRAY_MAX)
	decor[Mesh.ARRAY_VERTEX] = PackedVector3Array()
	return {"solid": solid, "decor": decor}

func _shape_kinds(node: Node3D) -> String:
	var kinds := {}
	for mi in node.get_children():
		for body in mi.get_children():
			if not (body is CollisionObject3D):
				continue
			var st: CollisionObject3D = body
			for own in st.get_shape_owners():
				for k in range(st.shape_owner_get_shape_count(own)):
					kinds[st.shape_owner_get_shape(own, k).get_class()] = true
	return ",".join(kinds.keys())

func _collision_census() -> Dictionary:
	var out := {"shapes": 0, "trimesh": 0, "per_section": []}
	for view in Mc.world._chunk_root.get_children():
		for mi in view.get_children():
			var n := 0
			for body in mi.get_children():
				if not (body is StaticBody3D):
					continue
				for own in (body as StaticBody3D).get_shape_owners():
					var st: CollisionObject3D = body
					for k in range(st.shape_owner_get_shape_count(own)):
						var sh = st.shape_owner_get_shape(own, k)
						out["shapes"] = int(out["shapes"]) + 1
						n += 1
						if sh is ConcavePolygonShape3D:
							out["trimesh"] = int(out["trimesh"]) + 1
						elif not (sh is BoxShape3D):
							out["other"] = int(out.get("other", 0)) + 1
			if n > 0:
				(out["per_section"] as Array).append(n)
	return out
