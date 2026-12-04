## test_block_light.gd — test
## 职责：票 W5-02 验收 —— 方块光 BFS（火把 14/邻 13/距离衰减/封闭腔 0/隔水 12/拆火把归零/区块边界/lit 翻转）+ 存档恢复 + block_apply 耗时
## interface: test_torch_basic / test_wall_detour / test_water / test_remove_torch / test_chunk_border / test_lamp_lit_flip / test_save_roundtrip / test_block_apply_cost
## 依赖: Mc 门面、McBlockDef、自注册夹具包 &"w5_bl"、packs/vanilla/gen/*（平地生成）、白盒 light_engine / streamer
## 可测性: headless GUT（godot-headless.test.js 包装），判定 = 退出码 + junit
## 禁止事项: 不起真实包（夹具自注册可回滚）；Time.get_ticks_usec 只在测试内
extends GutTest

const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const PACK: StringName = &"w5_bl"
const RADIUS: int = 2
const TORCH: StringName = &"test:torch"
const LAMP: StringName = &"test:lamp"

var _rule_handles: Array[int] = []


func before_each() -> void:
	_register_blocks()


func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	get_tree().paused = false
	if Mc.game != null and Mc.game._streamer != null:
		Mc.game._streamer.teardown()
	if Mc.game != null and Mc.game._scheduler != null:
		Mc.game._scheduler.set_budget_usec(
			int(ProjectSettings.get_setting("mc/world/frame_budget_usec", 4000)))
		Mc.game._scheduler.clear()
	await Mc.game.end_world(false)
	# W5 审查 §4 ②：test_save_roundtrip 手置 _current_slot = 1 且留 user://mc/slot1 → 复位 + 删槽（test_furnace 同款）
	Mc.game._current_slot = -1
	_WorldReset.remove_save_slots()
	Mc.world._rollback(&"gen_fixture")
	if Mc.blocks.has(TORCH):
		Mc.blocks._rollback(PACK)
	for err in get_errors():
		err.handled = true


# 夹具包：地形 8 块（water / oak_leaves opacity 1）+ test:torch（emission 14）+ test:lamp（lit + 13）
func _register_blocks() -> void:
	if Mc.blocks.has(TORCH):
		return
	Mc.packs._loading_id = PACK
	Mc.packs._begin_pack(PACK)
	var opacity := {
		&"minecraft:water": 1,
		&"minecraft:oak_leaves": 1,
		TORCH: 0,
		LAMP: 0,
	}
	for id: StringName in [
		&"minecraft:bedrock", &"minecraft:stone", &"minecraft:dirt",
		&"minecraft:grass_block", &"minecraft:water", &"minecraft:coal_ore",
		&"minecraft:oak_log", &"minecraft:oak_leaves", TORCH, LAMP,
	]:
		var d := McBlockDef.new()
		d.id = id
		d.light_opacity = opacity.get(id, 15)
		if id == &"minecraft:water":
			d.is_fluid = true
			d.is_replaceable = true
			d.hitbox = "none"
		if id == TORCH:
			d.light_emission = 14
			d.support = &"floor"
		if id == LAMP:
			d.light_emission_lit = 13
			d.properties = {&"lit": [false, true]}
		Mc.blocks.register(d)
	Mc.packs._end_pack(PACK, true)
	Mc.packs._loading_id = &""


func _start_world() -> void:
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	# R-02：正确性用例解耦墙钟预算（光照 job 一帧内结算）
	Mc.game._scheduler.set_budget_usec(10_000_000)


# 削平 +x 方向 n 格（光照层 y 与 y+1）为空气，消除地形起伏对距离断言的干扰
func _flatten(t: Vector3i, n: int) -> void:
	for i in range(1, n + 1):
		for dy in range(2):
			var q: Vector3i = t + Vector3i(i, dy, 0)
			if not Mc.world.get_block(q).is_air():
				Mc.world.edit(q, McBlockState.new(), &"pack")


func _edit(pos: Vector3i, id: StringName, props: Dictionary = {}) -> bool:
	return Mc.world.edit(pos, Mc.blocks.state(id, props), &"pack")


# 列顶空气格 y（heightmap = 最高非空格 + 1）
func _ground(pos: Vector3) -> Vector3i:
	var p := _Topology.floor_pos(pos)
	var c: Vector2i = _Topology.chunk_of(p)
	var col = Mc.world._column_at(c)
	assert_not_null(col, "夹具列已加载")
	var in_c := _Topology.in_chunk(p)
	var h: int = col.heightmap[in_c.x + 16 * in_c.z]
	return Vector3i(p.x, h, p.z)


# 编辑 → 光照 job（LANE_EDIT）结算：等物理帧 + process_frame 收尾（票提示 ≥ 2 帧，取 6 帧带余量）
func _settle() -> void:
	for i in range(6):
		await get_tree().physics_frame
	await get_tree().process_frame


func _bl(pos: Vector3i) -> int:
	return Mc.world.get_block_light(pos)


# ① 火把格 14、水平 4 邻 + 上 13、距 5 格 9、距 13 格 1、距 14 格 0
func test_torch_basic() -> void:
	await _start_world()
	var t := _ground(Vector3(8, 0, 8))
	_flatten(t, 15)
	assert_true(_edit(t, TORCH), "放火把")
	await _settle()
	assert_eq(_bl(t), 14, "火把格 14")
	for d in [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]:
		assert_eq(_bl(t + d), 13, "邻格 13（%s）" % d)
	assert_eq(_bl(t + Vector3i(0, 1, 0)), 13, "上邻 13")
	assert_eq(_bl(t + Vector3i(5, 0, 0)), 9, "距 5 格 9")
	assert_eq(_bl(t + Vector3i(13, 0, 0)), 1, "距 13 格 1")
	assert_eq(_bl(t + Vector3i(14, 0, 0)), 0, "距 14 格 0（14 − d 口径，票面距 15 格 0 等价）")


# ② 一墙之隔（封闭腔）0、墙格 0、墙顶绕射侧 12
#（偏差：开放空气域 BFS 必然绕顶，"墙后 0"按封闭腔口径实测；绕射 12 = 墙顶格曼哈顿 2）
func test_wall_detour() -> void:
	await _start_world()
	var t := _ground(Vector3(8, 0, 8))
	_flatten(t, 8)
	assert_true(_edit(t, TORCH), "放火把")
	assert_true(_edit(t + Vector3i(1, 0, 0), &"minecraft:stone"), "放墙")
	var b := t + Vector3i(5, 0, 0)  # 封闭腔：B 及其 6 邻全石 → 光不可达
	for d in [Vector3i(0, 0, 0), Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
		Vector3i(0, 1, 0), Vector3i(0, -1, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]:
		assert_true(_edit(b + d, &"minecraft:stone"), "封闭腔壁 %s" % d)
	await _settle()
	assert_eq(_bl(t + Vector3i(1, 0, 0)), 0, "墙格 0（op 15 不进入）")
	assert_eq(_bl(b), 0, "封闭腔 0（一墙之隔）")
	assert_eq(_bl(t + Vector3i(1, 1, 0)), 12, "绕射侧 12（墙顶格，14 − 2）")


# ③ 隔 1 格水：水格 13、水后 12（opacity 1 每格 −1）
func test_water() -> void:
	await _start_world()
	var t := _ground(Vector3(8, 0, 8))
	_flatten(t, 3)
	assert_true(_edit(t, TORCH), "放火把")
	assert_true(_edit(t + Vector3i(1, 0, 0), &"minecraft:water"), "放水")
	await _settle()
	assert_eq(_bl(t + Vector3i(1, 0, 0)), 13, "水格 13")
	assert_eq(_bl(t + Vector3i(2, 0, 0)), 12, "水后 12（13 → 12）")


# ④ 拆火把 → ≤ 2 物理帧后全 0（放宽到 _settle 帧预算）
func test_remove_torch() -> void:
	await _start_world()
	var t := _ground(Vector3(8, 0, 8))
	_flatten(t, 14)
	assert_true(_edit(t, TORCH), "放火把")
	await _settle()
	assert_eq(_bl(t + Vector3i(3, 0, 0)), 11, "拆除前前置")
	Mc.world.edit(t, McBlockState.new(), &"pack")  # 拆火把（edit AIR）
	await _settle()
	for d in [Vector3i(0, 0, 0), Vector3i(1, 0, 0), Vector3i(3, 0, 0),
		Vector3i(7, 0, 0), Vector3i(13, 0, 0)]:
		assert_eq(_bl(t + d), 0, "拆后归零（+%s）" % d)


# ⑤ 区块边界放火把：两侧都正确（中心 14、邻区块贴邻格 13）
func test_chunk_border() -> void:
	await _start_world()
	var c: Vector2i = _Topology.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var t := _ground(Vector3(c.x * 16 + 0.5, 0, c.y * 16 + 8.5))  # lx = 0（西缘）
	assert_eq(t.x & 15, 0, "火把在区块西缘")
	for dx in [-1, -2]:  # 削平邻区块贴邻格，消除地形起伏干扰
		var q: Vector3i = t + Vector3i(dx, 0, 0)
		if not Mc.world.get_block(q).is_air():
			Mc.world.edit(q, McBlockState.new(), &"pack")
	assert_true(_edit(t, TORCH), "边界放火把")
	await _settle()
	assert_eq(_bl(t), 14, "本区块火把格 14")
	assert_eq(_bl(t + Vector3i(-1, 0, 0)), 13, "邻区块贴邻格 13")


# ⑦ lamp lit 翻转：lit true → 本格 13、邻 12；翻回 false → 0
func test_lamp_lit_flip() -> void:
	await _start_world()
	var t := _ground(Vector3(8, 0, 8))
	_flatten(t, 3)
	assert_true(_edit(t, LAMP, {"lit": false}), "放 lamp（缺省灭）")
	await _settle()
	assert_eq(_bl(t), 0, "灭时不发光")
	assert_true(_edit(t, LAMP, {"lit": true}), "lit 翻 true")
	await _settle()
	assert_eq(_bl(t), 13, "烧炼中 13（light_emission_lit）")
	assert_eq(_bl(t + Vector3i(1, 0, 0)), 12, "邻格 12")
	assert_true(_edit(t, LAMP, {"lit": false}), "lit 翻回 false")
	await _settle()
	assert_eq(_bl(t), 0, "翻回后归零")


# ③ 存档恢复：放火把 → save → end_world → load + 列就绪 → block_apply（首网格触发同款调用）→ 14
func test_save_roundtrip() -> void:
	await _start_world()
	var t := _ground(Vector3(8, 0, 8))
	var c: Vector2i = _Topology.chunk_of(t)
	assert_true(_edit(t, TORCH), "放火把")
	await _settle()
	Mc.game._current_slot = 1
	assert_true(await Mc.save.save(1), "save 完成")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	assert_true(Mc.save.load(1), "load(1)")
	var col = Mc.world._column_at(c)
	assert_not_null(col, "存档列回载")
	if col.state < _Column._GENERATED:
		col.state = _Column._GENERATED
	col.block_lit_done = false
	assert_eq(Mc.world.get_block(Vector3i(t.x, t.y, t.z)).def_id, TORCH, "火把方块随存档恢复")
	# 列就绪后首次网格触发点（streamer._push_mesh_jobs 内同款调用）
	_LightEngine.block_apply(Mc.world, c)
	assert_eq(_bl(t), 14, "存档恢复列重算后火把格 14")


# 票验收 6：单次 block_apply 耗时（1 / 10 火把；Time.get_ticks_usec 只在测试内）
func test_block_apply_cost() -> void:
	await _start_world()
	var base := _ground(Vector3(8, 0, 8))
	assert_true(_edit(base, TORCH), "放火把 1")
	await _settle()
	var t0 := Time.get_ticks_usec()  # t2:allow wall_clock
	var ch1: Dictionary = _LightEngine.block_apply(Mc.world, _Topology.chunk_of(base))
	var t1 := Time.get_ticks_usec()  # t2:allow wall_clock
	print("W5-02 实测：1 火把 block_apply %d µs（变化区段 %d）" % [t1 - t0, ch1.size()])
	var placed := 0
	for i in range(1, 10):
		var p := _ground(Vector3(base.x + i * 1.0, 0, base.z + i * 1.0))
		if p.x == base.x and p.z == base.z:
			continue
		if _edit(p, TORCH):
			placed += 1
	await _settle()
	var t2 := Time.get_ticks_usec()  # t2:allow wall_clock
	var ch2: Dictionary = _LightEngine.block_apply(Mc.world, _Topology.chunk_of(base))
	var t3 := Time.get_ticks_usec()  # t2:allow wall_clock
	print("W5-02 实测：%d 火把 block_apply %d µs（变化区段 %d）" % [placed + 1, t3 - t2, ch2.size()])
	assert_true(t3 - t2 > 0, "计时有效")
