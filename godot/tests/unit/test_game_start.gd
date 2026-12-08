## test_game_start.gd — test
## 职责: 票 R2-06 进场两阶段——start_world 只等出生点周围内圈（切比雪夫 ≤ ready_radius，缺省 mini(2, view_radius)）全 READY 即返回，
##   外圈由流式队列近到远后台补齐；ready_radius 钳到 view_radius；读档路径同口径；任务 1：桌面缺省视距 8
## interface: test_default_waits_inner_ring_only / test_ready_radius_1 / test_ready_radius_clamped_to_view_radius / test_default_ready_radius_value / test_loaded_path_waits_inner_ring / test_default_radius_is_8 / test_gen_is_near_to_far（票 R2-06b）
## 依赖: Mc 门面、tests/unit/fixtures/plain_blocks.gd、packs/vanilla/gen/*、helpers/world_reset.gd、白盒 Mc.game._scheduler / _ready_radius
## 可测性: headless GUT（godot-headless.test.js 包装）；稳定性手段 = 起世界前把调度器 loading 档预算临时压到 _FROZEN_BUDGET
##   （每帧约 1 个 job，队列序决定推进），after_each 还原 ProjectSettings 与调度器
## 禁止事项: 不改判据；不改流式顺序 / 帧预算数值（预算只在用例内临时改并还原）；不读 Time.get_ticks（T2 whitebox）
extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")

const RADIUS: int = 4
# 测试夹具用的 loading 档冻结预算（µs）：首 job 必跑、其后每帧基本只再跑 0–2 个小 job（剖析结构常量，非玩法数值）
const _FROZEN_BUDGET: int = 50

var _budget_prev: int = -1  # 调度器 loading_budget_usec 原值（-1 = 未改）
var _setting_prev = null  # ProjectSettings mc/world/loading_budget_usec 原值
var _setting_had: bool = false


func after_each() -> void:
	_WorldReset.reset_all(self, true)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()
	_unfreeze_loading_budget()


# 夹具世界：同 test_streaming._start_world（plain_blocks + 会话内注册 4 个 vanilla 生成器）
func _start_world() -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()


# 冻结推进：调度器若已存在直接改其 loading 档；否则写 ProjectSettings（调度器惰性创建时读入）
func _freeze_loading_budget() -> void:
	if Mc.game._scheduler != null:
		_budget_prev = Mc.game._scheduler.loading_budget_usec
		Mc.game._scheduler.loading_budget_usec = _FROZEN_BUDGET
	_setting_had = ProjectSettings.has_setting("mc/world/loading_budget_usec")
	_setting_prev = ProjectSettings.get_setting("mc/world/loading_budget_usec", null)
	ProjectSettings.set_setting("mc/world/loading_budget_usec", _FROZEN_BUDGET)


func _unfreeze_loading_budget() -> void:
	if _budget_prev >= 0 and Mc.game._scheduler != null:
		Mc.game._scheduler.loading_budget_usec = _budget_prev
	_budget_prev = -1
	if _setting_had:
		ProjectSettings.set_setting("mc/world/loading_budget_usec", _setting_prev)
	elif ProjectSettings.has_setting("mc/world/loading_budget_usec"):
		ProjectSettings.clear("mc/world/loading_budget_usec")
	_setting_had = false


func _spawn_chunk() -> Vector2i:
	return _Topology.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))


# 切比雪夫 ≤ r 的列是否全部存在且 ≥ READY
func _all_ready(sc: Vector2i, r: int) -> bool:
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var col = Mc.world._column_at(Vector2i(sc.x + dx, sc.y + dz))
			if col == null or col.state < _Column._READY:
				return false
	return true


# r_min..r_max 环带上「已存在但尚未 READY」的列数
func _not_ready_in_ring(sc: Vector2i, r_min: int, r_max: int) -> int:
	var n := 0
	for dx in range(-r_max, r_max + 1):
		for dz in range(-r_max, r_max + 1):
			var r: int = maxi(absi(dx), absi(dz))
			if r < r_min:
				continue
			var col = Mc.world._column_at(Vector2i(sc.x + dx, sc.y + dz))
			if col == null or col.state < _Column._READY:
				n += 1
	return n


# ① view_radius 4 不传 ready_radius → 返回时切比雪夫 ≤ 2 全 READY；r = 3..4 至少 1 列未 READY（没等全量）；
#    全量 R 仍在后台推（队列非空 / 已生成列多于内圈）
func test_default_waits_inner_ring_only() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 2), "返回时切比雪夫 ≤ 2 全 READY")
	assert_gte(_not_ready_in_ring(sc, 3, RADIUS), 1, "返回时 r = 3..4 至少 1 列尚未 READY（没等全量）")
	assert_gt(Mc.game._scheduler.pending(), 0, "全量 R 仍在后台推（调度队列非空）")
	assert_gt(Mc.world._columns.size(), 25, "已生成列多于内圈 25（数据环 R+1 已推）")
	assert_eq(Mc.game._ready_radius, 2, "_ready_radius 缺省 = mini(2, 4)")


# ② ready_radius 1 → 只等 ≤ 1；r = 2 列至少 1 个未 READY
func test_ready_radius_1() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": 1})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 1), "返回时切比雪夫 ≤ 1 全 READY")
	assert_gte(_not_ready_in_ring(sc, 2, RADIUS), 1, "返回时 r = 2..4 至少 1 列尚未 READY")
	assert_eq(Mc.game._ready_radius, 1, "_ready_radius = 1")


# ③ ready_radius > view_radius → 钳到 view_radius（1），不等外圈
func test_ready_radius_clamped_to_view_radius() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 1, "ready_radius": 5})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 1), "返回时切比雪夫 ≤ 1 全 READY")
	assert_eq(Mc.game._ready_radius, 1, "ready_radius 5 钳到 view_radius 1")


# ④ 缺省值 = min(2, view_radius)：view_radius 1 不传 → 1
func test_default_ready_radius_value() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 1})
	assert_true(ok, "start_world done(true)")
	assert_eq(Mc.game._ready_radius, 1, "缺省 = mini(2, 1) = 1")
	assert_eq(Mc.game._radius, 1, "跟随流式半径仍是 view_radius")


# ⑤ 读档路径同口径：view_radius 1 起世界 → 存档 → end_world(false) → 读档 view_radius 3 → 只等 ≤ 1
func test_loaded_path_waits_inner_ring() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 1, "save_slot": 1})
	assert_true(ok, "新建世界 done(true)")
	assert_true(await Mc.save.save(1), "save 前置")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	_start_world()
	ok = await Mc.game.start_world({"save_slot": 1, "view_radius": 3})
	assert_true(ok, "读档 start_world done(true)")
	assert_true(Mc.game._loaded_from_slot, "走的是读档分支")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 1), "读档返回时切比雪夫 ≤ 1 全 READY")
	assert_gte(_not_ready_in_ring(sc, 2, 3), 1, "读档返回时 r = 2..3 至少 1 列尚未 READY")


# r_min..r_max 环带上「尚未 GENERATED」的列数（列不存在或 state < GENERATED；票 R2-06b 生成截断断言用）
func _not_generated_in_ring(sc: Vector2i, r_min: int, r_max: int) -> int:
	var n := 0
	for dx in range(-r_max, r_max + 1):
		for dz in range(-r_max, r_max + 1):
			var r: int = maxi(absi(dx), absi(dz))
			if r < r_min:
				continue
			var col = Mc.world._column_at(Vector2i(sc.x + dx, sc.y + dz))
			if col == null or col.state < _Column._GENERATED:
				n += 1
	return n


# 票 R2-06b：R=6、内圈 2 → 返回时 r = 4..6 至少 1 列尚未 GENERATED（生成 / 预光照 / 网格化按环距交错，
#   不再先把整个数据环生成完；外圈仍在后台推）
func test_gen_is_near_to_far() -> void:
	_start_world()
	_freeze_loading_budget()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 6})
	assert_true(ok, "start_world done(true)")
	var sc := _spawn_chunk()
	assert_true(_all_ready(sc, 2), "返回时切比雪夫 ≤ 2 全 READY")
	assert_gte(_not_generated_in_ring(sc, 4, 6), 1, "返回时 r = 4..6 至少 1 列尚未 GENERATED")
	assert_gt(Mc.game._scheduler.pending(), 0, "外圈仍在后台推（调度队列非空）")


# 任务 1：桌面缺省视距 10 → 8（设置键 0 / ProjectSettings 未定义 → 按平台缺省）
func test_default_radius_is_8() -> void:
	_Settings.set_key("view_distance", 0)
	_setting_had = ProjectSettings.has_setting("mc/world/view_radius_chunks")
	_setting_prev = ProjectSettings.get_setting("mc/world/view_radius_chunks", null)
	if _setting_had:
		ProjectSettings.clear("mc/world/view_radius_chunks")
	var r: int = Mc.game._default_radius()
	if _setting_had:
		ProjectSettings.set_setting("mc/world/view_radius_chunks", _setting_prev)
	_setting_had = false
	if OS.has_feature("web"):
		assert_eq(r, 6, "web 缺省视距 6 不变")
	else:
		assert_eq(r, 8, "桌面缺省视距 8（任务 1，原 10）")
