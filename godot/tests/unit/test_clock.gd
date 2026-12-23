extends GutTest

const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _VanillaCurve := [[0, 1], [12040, 1], [13670, 0.26666666666666666],
	[22331, 0.26666666666666666], [23961, 1]]

const FAST_TPS := 240

var _rule_handles: Array[int] = []

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	Engine.physics_ticks_per_second = FAST_TPS
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	if Mc.blocks.has(&"minecraft:stone"):
		Mc.blocks._rollback(&"test")
	for err in get_errors():
		err.handled = true

func after_all() -> void:
	Engine.physics_ticks_per_second = _WorldReset.DEFAULT_TPS

func _speed_up() -> void:
	Engine.physics_ticks_per_second = FAST_TPS

func _await_ticks(n: int) -> void:
	for i in range(3 * n + 1):
		await get_tree().physics_frame

func _set_rules(table: Dictionary) -> void:
	var h := Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d))
	_rule_handles.append(h)

func _start_plain_world() -> Vector3i:
	var fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
	fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2})
	assert_true(ok, "start_world 前置")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var sp := _Topology.floor_pos(Mc.world.spawn_point)
	var col = Mc.world._column_at(_Topology.chunk_of(sp))
	var in_c := _Topology.in_chunk(sp)
	var h: int = col.heightmap[in_c.x + 16 * in_c.z]
	return Vector3i(sp.x, h, sp.z)

func test_tick_1000() -> void:
	_speed_up()
	var count := [0]
	var cb := func(n: int) -> void:
		count[0] += 1
		assert_eq(n, Mc.clock.tick_count, "tick 载荷 = 当前 tick_count")
	Mc.clock.tick.connect(cb)
	for i in range(999):
		await get_tree().physics_frame
	Mc.clock.tick.disconnect(cb)
	assert_eq(count[0], 333, "999 物理帧恰 333 刻（每 3 帧一刻；1000 帧按相位可能是 333 或 334）")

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
	await _await_ticks(4)
	assert_eq(hit0[0], 1, "schedule(0) 视为 1，4 刻内恰一次")
	assert_eq(hit5[0], 0, "第 4 刻 schedule(5) 未执行")
	assert_eq(hit_cancel[0], 0, "cancel 后不执行")
	await _await_ticks(2)
	assert_eq(hit5[0], base + 5, "schedule(5) 在第 5 刻执行（due = base + 5）")

func test_same_tick_order() -> void:
	_speed_up()
	var order: Array = []
	Mc.clock.schedule(2, func() -> void: order.append("a"))
	Mc.clock.schedule(2, func() -> void: order.append("b"))
	await _await_ticks(2)
	assert_eq(order, ["a", "b"], "同刻按入队序")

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
	Mc.clock.set_time_of_day(12100)
	assert_almost_eq(Mc.clock.sky_light_factor(), 0.625, 0.0001, "回绕段 12100 → 0.625")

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

func test_set_time_of_day() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000})
	Mc.clock.set_time_of_day(0)
	assert_eq(Mc.clock.time_of_day % 24000, 0, "对齐到 0")
	var before := Mc.clock.tick_count
	Mc.clock.set_time_of_day(7)
	assert_eq(Mc.clock.time_of_day, 7, "time_of_day == 7")
	assert_true(Mc.clock.tick_count > before, "tick_count 只增")
	var t7 := Mc.clock.tick_count
	Mc.clock.set_time_of_day(7)
	assert_eq(Mc.clock.tick_count, t7, "已在 t 则不动")

func test_zero_pack() -> void:
	_speed_up()
	await _await_ticks(1)
	assert_eq(Mc.clock.time_of_day, Mc.clock.tick_count, "零包 time_of_day == tick_count")
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 0.0001, "零包 factor 1.0")
	var t := Mc.clock.tick_count
	Mc.clock.set_time_of_day(7)
	assert_eq(Mc.clock.tick_count, t, "day_ticks = 0 时 set_time_of_day 不动")

func test_sky_light_effective() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000, "daylight_curve": _VanillaCurve})
	var pos: Vector3i = await _start_plain_world()
	assert_eq(Mc.world.get_block(pos).def_id, &"", "地上格为空气（heightmap 顶）")
	Mc.clock.set_time_of_day(6000)
	assert_eq(Mc.world.get_sky_light(pos), 15, "正午地上格有效天光 15")
	Mc.clock.set_time_of_day(18000)
	assert_eq(Mc.world.get_sky_light(pos), 4, "午夜地上格有效天光 4")
	await _await_ticks(1)
	var f: Variant = Mc.world.block_material.get_shader_parameter(&"sky_factor")
	assert_almost_eq(float(f), 4.0 / 15.0, 0.001, "sky_factor ≈ 0.2667")

func test_do_daylight_cycle_gate() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000, "daylight_curve": _VanillaCurve,
		"do_daylight_cycle": false})
	Mc.clock.set_time_of_day(100)
	await _await_ticks(100)
	assert_eq(Mc.clock.time_of_day, 100, "rule false → time_of_day 不推进")
	var elapsed: int = Mc.clock.tick_count
	assert_true(elapsed >= 100, "tick_count 照增（实际 +%d）" % elapsed)
	_set_rules({"day_ticks": 24000, "daylight_curve": _VanillaCurve})
	Mc.clock.set_time_of_day(200)
	await _await_ticks(2)
	assert_true(Mc.clock.time_of_day >= 200, "rule 回 true → 恢复推进")

func test_events_phase_changed_night() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000,
		"day_phases": {"sunset_start": 12000, "night_start": 13000, "sunrise_start": 23000}})
	Mc.clock.set_time_of_day(0)
	await _await_ticks(1)
	Mc.clock.set_time_of_day(12999)
	var got: Array = []
	var id := Mc.events.on(&"phase_changed", func(p: StringName, t: int) -> void:
		got.append([p, t]))
	await _await_ticks(2)
	Mc.events.off(id)
	assert_eq(got.size(), 1, "phase_changed 恰 1 次（实测 %d）" % got.size())
	if got.size() == 1:
		assert_eq(got[0][0], &"night", "相位 = night")
		assert_true(got[0][1] is int, "载荷 time 是 int")
		assert_true(absi(int(got[0][1]) - 13000) <= 1, "time ∈ 13000±1（实测 %d）" % int(got[0][1]))

func test_events_phase_changed_sunset() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000,
		"day_phases": {"sunset_start": 12000, "night_start": 13000, "sunrise_start": 23000}})
	Mc.clock.set_time_of_day(11999)
	var got: Array = []
	var id := Mc.events.on(&"phase_changed", func(p: StringName, t: int) -> void:
		got.append([p, t]))
	await _await_ticks(2)
	Mc.events.off(id)
	assert_eq(got.size(), 1, "phase_changed 恰 1 次（实测 %d）" % got.size())
	if got.size() == 1:
		assert_eq(got[0][0], &"sunset", "相位 = sunset")
		assert_true(absi(int(got[0][1]) - 12000) <= 1, "time ∈ 12000±1（实测 %d）" % int(got[0][1]))

func test_events_no_emit_when_daylight_off() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000, "do_daylight_cycle": false,
		"day_phases": {"sunset_start": 12000, "night_start": 13000, "sunrise_start": 23000}})
	Mc.clock.set_time_of_day(12999)
	var got: Array = []
	var id := Mc.events.on(&"phase_changed", func(_p: StringName, _t: int) -> void:
		got.append(1))
	await _await_ticks(3)
	Mc.events.off(id)
	assert_eq(got.size(), 0, "do_daylight_cycle 假 → phase_changed 不派发")

func test_new_world_starts_at_default_time() -> void:
	_speed_up()
	_set_rules({"day_ticks": 24000})
	await _start_plain_world()
	Mc.clock.set_time_of_day(18000)
	assert_eq(Mc.clock.time_of_day, 18000, "前置：第一局走到午夜")
	var t_end: int = Mc.clock.tick_count
	var ended: bool = await Mc.game.end_world(false)
	assert_true(ended, "end_world(false) 前置")
	await _start_plain_world()
	assert_true(Mc.clock.tick_count < t_end,
		"第二局从默认起始时刻开始（上一局末 %d → 新局 %d）" % [t_end, Mc.clock.tick_count])
	assert_true(Mc.clock.time_of_day < 6000,
		"第二局开局是白天（time_of_day %d），不继承上一局的午夜" % Mc.clock.time_of_day)

func test_schedule_does_not_carry_into_next_world() -> void:
	_speed_up()
	await _start_plain_world()
	var hits := [0]
	Mc.clock.schedule(2, func() -> void: hits[0] += 1)
	var ended: bool = await Mc.game.end_world(false)
	assert_true(ended, "end_world(false) 前置")
	await _await_ticks(5)
	assert_eq(hits[0], 0, "世界结束后上一局的排程不再触发（实测 %d 次）" % hits[0])
	await _start_plain_world()
	await _await_ticks(5)
	assert_eq(hits[0], 0, "下一局里上一局的排程不触发（实测 %d 次）" % hits[0])
