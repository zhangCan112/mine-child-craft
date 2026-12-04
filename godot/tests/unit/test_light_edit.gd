## test_light_edit.gd — test
## 职责：票 W5-01 验收 4 —— edit → light job → 变化区段重网格：挖树叶后 ≤2 物理帧区段重建 +
##       下方天光 15；同区块 5 次不同列 edit 合 1 个 light job、5 列都重算（白盒 _light_cols）
## interface: test_dig_leaf / test_five_edits_one_job
## 依赖: Mc 门面、tests/unit/fixtures/plain_blocks、packs/vanilla/gen/*、白盒 _light_cols / _streamer
## 可测性: headless GUT（godot-headless.test.js 包装）；等待环一律带帧数上限护栏
## 禁止事项: 不读墙钟；超时护栏上限 600 帧
extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")

const RADIUS: int = 2
const WAIT_LIMIT: int = 600


func after_each() -> void:
	get_tree().paused = false
	if Mc.game != null and Mc.game._streamer != null:
		Mc.game._streamer.teardown()
	if Mc.game != null and Mc.game._scheduler != null:
		Mc.game._scheduler.set_budget_usec(
			int(ProjectSettings.get_setting("mc/world/frame_budget_usec", 4000)))
		Mc.game._scheduler.clear()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()
	for err in get_errors():
		err.handled = true


func _start_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()


func _wait_frames(n: int) -> void:
	for f in range(n):
		await get_tree().physics_frame
	await get_tree().process_frame


# 带护栏的等待环：pred 满足即停；超限返回 false
func _wait_until(pred: Callable) -> bool:
	for f in range(WAIT_LIMIT):
		if pred.call():
			return true
		await get_tree().physics_frame
	await get_tree().process_frame
	return pred.call()


# 找一个"上方全空气、下方格空气"的树叶格（挖掉后下方天光应回 15）
func _find_leaf(sc: Vector2i):
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var c := sc + Vector2i(dx, dz)
			var col = Mc.world._column_at(c)
			if col == null:
				continue
			for sy in range(_Column._SECTION_COUNT):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				for i in range(sec.ids.size()):
					var st = sec.pal[sec.ids[i]]
					if st.def_id != &"minecraft:oak_leaves":
						continue
					var x: int = i & 15
					var z: int = (i >> 4) & 15
					var ly: int = i >> 8
					var wy: int = sy * 16 + ly + _Topology._MIN_Y
					if wy + 1 >= 320:
						continue
					var clear_above := true
					for up in range(1, 17):
						if not Mc.world.get_block(Vector3i(c.x * 16 + x, wy + up, c.y * 16 + z)).is_air():
							clear_above = false
							break
					if not clear_above:
						continue
					if not Mc.world.get_block(Vector3i(c.x * 16 + x, wy - 1, c.y * 16 + z)).is_air():
						continue
					return {"c": c, "sy": sy, "pos": Vector3i(c.x * 16 + x, wy, c.y * 16 + z),
						"below": Vector3i(c.x * 16 + x, wy - 1, c.y * 16 + z)}
	return null


# ① 挖树叶 → ≤2 物理帧内该区段重新网格 + 下方天光 15
func test_dig_leaf() -> void:
	_start_world()
	var found := {}
	for s in range(1, 13):
		var ok: bool = await Mc.game.start_world({"seed": s, "view_radius": RADIUS})
		assert_true(ok, "start_world 前置（seed %d）" % s)
		var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
		found = _find_leaf(sc)
		if not found.is_empty():
			break
		var done: bool = await Mc.game.end_world(false)
		assert_true(done, "换 seed 重试 end_world")
	assert_false(found.is_empty(), "12 个 seed 内应存在可挖树叶样本")
	var c: Vector2i = found["c"]
	var sy: int = found["sy"]
	var view = Mc.world._streamer._views[c]
	var vc0: int = view.section_vertex_count(sy)
	var below: Vector3i = found["below"]
	assert_true(Mc.world.get_sky_light(below) < 15, "挖前下方天光 < 15（树叶过滤）")
	assert_true(Mc.world.edit(found["pos"], McBlockState.new()), "挖掉树叶成功")
	await _wait_frames(2)
	assert_eq(Mc.world.get_sky_light(below), 15, "挖后下方天光 15")
	assert_ne(view.section_vertex_count(sy), vc0, "该区段已重新网格（顶点数变化）")
	await Mc.game.end_world(false)


# ② 同区块连续 5 次 edit 不同列 → 1 个 light job、5 列都重算
func test_five_edits_one_job() -> void:
	_start_world()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var col = Mc.world._column_at(sc)
	var h: int = col.heightmap[8 + 16 * 8]
	var wy: int = h + 2
	for k in range(5):
		var p := Vector3i(sc.x * 16 + k, wy, sc.y * 16 + 2 * k)
		assert_true(Mc.world.edit(p, Mc.blocks.state(&"minecraft:stone")), "edit %d 成功" % k)
	# 未跑帧：5 列集合累加 + 调度器键恰 1 个
	assert_eq(Mc.world._light_cols.size(), 1, "只有本区块一个键")
	var set_c: Dictionary = Mc.world._light_cols[sc]
	assert_eq(set_c.size(), 5, "5 列都登记")
	var key := "light:%d,%d" % [sc.x, sc.y]
	assert_true(Mc.game._scheduler._queued.has(key), "light job 已排队")
	var cnt := 0
	for q: Array in Mc.game._scheduler._queues:
		for it in q:
			if it.key == key:
				cnt += 1
	assert_eq(cnt, 1, "同键去重 → 恰 1 个 job")
	# job 跑完：集合清空（带护栏）
	var drained := func() -> bool:
		return Mc.world._light_cols.is_empty()
	assert_true(await _wait_until(drained), "light job 结算并清空集合")
	await Mc.game.end_world(false)
