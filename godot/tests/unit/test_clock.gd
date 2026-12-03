## test_clock.gd — test
## 职责：W1-04 McClock 用例 —— 1000 物理帧恰 333 刻、schedule/cancel、昼夜曲线插值、相位序列、set_time_of_day、零包缺省
## interface: test_tick_1000 / test_schedule_basics / test_same_tick_order / test_daylight_curve / test_phase_sequence / test_set_time_of_day / test_zero_pack
## 依赖: Mc（门面 autoload）、GUT
## 可测性: headless GUT；判定 = 退出码 + junit
extends GutTest

# 提速：headless 物理帧实时走 60 Hz，1000 帧要 16 s；拉到 240 Hz（4.2 s）不改刻/帧比
const FAST_TPS := 240

var _rule_handles: Array[int] = []


func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	Engine.physics_ticks_per_second = 60


func _speed_up() -> void:
	Engine.physics_ticks_per_second = FAST_TPS


func _await_ticks(n: int) -> void:
	# n 刻 = 3n 物理帧 + 1 帧余量（保证第 n 刻已结算）
	for i in range(3 * n + 1):
		await get_tree().physics_frame


func _set_rules(table: Dictionary) -> void:
	var h := Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d))
	_rule_handles.append(h)


# 注册 tick 信号后跑 1000 物理帧 → 恰 333 次（1000 / 3）
# 注：physics_frame 恢复点先于节点 _physics_process——第 1000 帧的信号恢复时该帧 tick 尚未跑，
# 故 1000 帧恰含 333 个 tick 边界（S-03：实体 tick 已改订阅本信号，相位恒定）
func test_tick_1000() -> void:
	_speed_up()
	var count := [0]
	var cb := func(n: int) -> void:
		count[0] += 1
		assert_eq(n, Mc.clock.tick_count, "tick 载荷 = 当前 tick_count")
	Mc.clock.tick.connect(cb)
	for i in range(1000):
		await get_tree().physics_frame
	Mc.clock.tick.disconnect(cb)
	assert_eq(count[0], 333, "1000 物理帧恰 333 刻")


# schedule(5) 第 5 刻执行；schedule(0) 视为 1；cancel 不执行
func test_schedule_basics() -> void:
	_speed_up()
	var base := Mc.clock.tick_count
	var hit5 := [0]
	var hit0 := [0]
	var hit_cancel := [0]
	var id5 := Mc.clock.schedule(5, func() -> void: hit5[0] = Mc.clock.tick_count)
	Mc.clock.schedule(0, func() -> void: hit0[0] += 1)
	var idc := Mc.clock.schedule(3, func() -> void: hit_cancel[0] += 1)
	Mc.clock.cancel(idc)
	# 4 刻后：schedule(0) 已执行，schedule(5) 未执行
	await _await_ticks(4)
	assert_eq(hit0[0], 1, "schedule(0) 视为 1，4 刻内恰一次")
	assert_eq(hit5[0], 0, "第 4 刻 schedule(5) 未执行")
	assert_eq(hit_cancel[0], 0, "cancel 后不执行")
	# 第 5 刻：执行且恰一次
	await _await_ticks(2)
	assert_eq(hit5[0], base + 5, "schedule(5) 在第 5 刻执行（due = base + 5）")


# 同刻两个计划刻按入队序执行
func test_same_tick_order() -> void:
	_speed_up()
	var order: Array = []
	Mc.clock.schedule(2, func() -> void: order.append("a"))
	Mc.clock.schedule(2, func() -> void: order.append("b"))
	await _await_ticks(2)
	assert_eq(order, ["a", "b"], "同刻按入队序")


# rule 测试表 → sky_light_factor 环形线性插值
func test_daylight_curve() -> void:
	_set_rules({
		"day_ticks": 24000,
		"daylight_curve": [[0, 1], [100, 1], [200, 0.25]],
	})
	Mc.clock.set_time_of_day(0)
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 0.0001, "tod 0 → 1")
	Mc.clock.set_time_of_day(50)
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 0.0001, "tod 50 → 1")
	Mc.clock.set_time_of_day(150)
	assert_almost_eq(Mc.clock.sky_light_factor(), 0.625, 0.0001, "tod 150 → 0.625")
	Mc.clock.set_time_of_day(200)
	assert_almost_eq(Mc.clock.sky_light_factor(), 0.25, 0.0001, "tod 200 → 0.25")
	# 回绕段：200 → 24000（首点 + day_ticks）线性回升，中点 12100 → 0.625
	Mc.clock.set_time_of_day(12100)
	assert_almost_eq(Mc.clock.sky_light_factor(), 0.625, 0.0001, "回绕段 12100 → 0.625")


# phase_changed 依次 day → sunset → night → sunrise（经 set_time_of_day 跳时 + 各触发一刻）
func test_phase_sequence() -> void:
	_speed_up()
	_set_rules({
		"day_ticks": 24000,
		"day_phases": {"sunset_start": 50, "night_start": 100, "sunrise_start": 150},
	})
	var phases: Array = []
	var cb := func(p: StringName) -> void:
		phases.append(p)
	Mc.clock.phase_changed.connect(cb)
	Mc.clock.set_time_of_day(50)
	await _await_ticks(1)
	Mc.clock.set_time_of_day(100)
	await _await_ticks(1)
	Mc.clock.set_time_of_day(150)
	await _await_ticks(1)
	Mc.clock.set_time_of_day(0)
	await _await_ticks(1)
	Mc.clock.phase_changed.disconnect(cb)
	assert_eq(phases, [&"sunset", &"night", &"sunrise", &"day"],
		"相位依次 sunset → night → sunrise → 回绕 day")


# set_time_of_day(7) 后 time_of_day == 7 且 tick_count 只增
func test_set_time_of_day() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000})
	Mc.clock.set_time_of_day(0)
	assert_eq(Mc.clock.time_of_day % 24000, 0, "对齐到 0")
	var before := Mc.clock.tick_count
	Mc.clock.set_time_of_day(7)
	assert_eq(Mc.clock.time_of_day, 7, "time_of_day == 7")
	assert_true(Mc.clock.tick_count > before, "tick_count 只增")
	# 已在 t 不动
	var t7 := Mc.clock.tick_count
	Mc.clock.set_time_of_day(7)
	assert_eq(Mc.clock.tick_count, t7, "已在 t 则不动")


# 零包（无 rule）：先跑一刻同步 → time_of_day == tick_count、factor 1.0、set_time_of_day 不动
func test_zero_pack() -> void:
	_speed_up()
	await _await_ticks(1)
	assert_eq(Mc.clock.time_of_day, Mc.clock.tick_count, "零包 time_of_day == tick_count")
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 0.0001, "零包 factor 1.0")
	var t := Mc.clock.tick_count
	Mc.clock.set_time_of_day(7)
	assert_eq(Mc.clock.tick_count, t, "day_ticks = 0 时 set_time_of_day 不动")
