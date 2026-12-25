extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _SkyMath := preload("res://mc_engine/internal/sky_math.gd")

const DAY := 24000

var _rule_handles: Array[int] = []

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	SF.teardown(self)

func _fast_weather_rules(name: StringName, d: Variant) -> Variant:
	match name:
		&"day_ticks":
			return DAY
		&"weather_rain_chance":
			return 0.5
		&"weather_clear_chance":
			return 0.0001
		&"weather_thunder_chance":
			return 0.5
		&"weather_thunder_end_chance":
			return 0.0001
	return d

func _count_bolts() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"minecraft:lightning":
			n += 1
	return n

func test_sun_angle_wiki_quarters() -> void:
	assert_almost_eq(_SkyMath.sun_angle(0, DAY), 0.0, 1e-6, "日出 = 0")
	assert_almost_eq(_SkyMath.sun_angle(6000, DAY), PI * 0.5, 1e-6, "正午最高 = π/2")
	assert_almost_eq(_SkyMath.sun_angle(12000, DAY), PI, 1e-6, "日落 = π")
	assert_almost_eq(_SkyMath.sun_angle(18000, DAY), PI * 1.5, 1e-6, "午夜最低 = 3π/2")
	assert_gt(sin(_SkyMath.sun_angle(6000, DAY)), 0.99, "正午 sin ≈ 1")
	assert_lt(sin(_SkyMath.sun_angle(18000, DAY)), -0.99, "午夜 sin ≈ −1")
	assert_almost_eq(_SkyMath.sun_angle(0, 0), 0.0, 1e-6, "day_ticks 0 → 0（安全）")

func test_moon_phase_eight_days() -> void:
	for k in range(8):
		assert_eq(_SkyMath.moon_phase(k * DAY, DAY), k, "第 %d 天相位 %d" % [k, k])
	assert_eq(_SkyMath.moon_phase(8 * DAY, DAY), 0, "第 8 天回满月（8 天周期）")
	assert_eq(_SkyMath.moon_phase(0, 0), 0, "day_ticks 0 → 0（安全）")
	var h := Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		if name == &"moon_phase_offset":
			return 3
		return d)
	_rule_handles.append(h)
	assert_eq(_SkyMath.moon_phase(3 * DAY, DAY), 0, "偏移 3 → 第 3 天满月")
	assert_eq(_SkyMath.moon_phase(0, DAY), 5, "偏移 3 → 第 0 天相位 5")

func test_weather_machine_hits_rain_and_thunder() -> void:
	var h := Mc.hooks.set_hook(&"rule", _fast_weather_rules)
	_rule_handles.append(h)
	var w = Mc.world._weather
	w.reset(20260303)
	var first_rain := -1
	var first_thunder := -1
	var bound := 100 * DAY
	for i in range(bound):
		w.tick()
		if first_rain < 0 and w.current == &"rain":
			first_rain = i
		if first_thunder < 0 and w.current == &"thunder":
			first_thunder = i
		if first_rain >= 0 and first_thunder >= 0:
			break
	assert_true(first_rain >= 0, "100 天内出现 rain（首现 tick %d）" % first_rain)
	assert_true(first_thunder >= 0, "100 天内出现 thunder（首现 tick %d）" % first_thunder)

func test_weather_changed_payload() -> void:
	var h := Mc.hooks.set_hook(&"rule", _fast_weather_rules)
	_rule_handles.append(h)
	var got: Array = []
	var sid := Mc.events.on(&"weather_changed", func(s: StringName, thunder: bool) -> void:
		got.append([s, thunder]))
	var w = Mc.world._weather
	w.reset(99)
	var guard := 0
	var saw_rain := false
	var saw_thunder := false
	while guard < 100 * DAY and not (saw_rain and saw_thunder):
		w.tick()
		guard += 1
		for e in got:
			if e[0] == &"rain" and e[1] == false:
				saw_rain = true
			if e[0] == &"thunder" and e[1] == true:
				saw_thunder = true
	Mc.events.off(sid)
	assert_true(got.size() >= 2, "两次 weather_changed（实测 %d）" % got.size())
	assert_true(saw_rain, "载荷 [&\"rain\", false] 已派发")
	assert_true(saw_thunder, "载荷 [&\"thunder\", true] 已派发")
	if got.size() >= 1:
		assert_eq(got[0][0], &"rain", "首切必为 rain（clear 起步）")
		assert_eq(got[0][1], false, "rain 载荷 thunder = false")
		assert_true(got[0][0] is StringName, "载荷[0] StringName")
		assert_true(got[0][1] is bool, "载荷[1] bool")

func test_weather_fragment_roundtrip() -> void:
	assert_true(Mc.save._fragments.has(&"mc:weather"), "mc:weather fragment 已注册")
	var w = Mc.world._weather
	w.reset(7)
	w._set_state(&"rain")
	var snap: Dictionary = w.snapshot()
	assert_eq(String(snap["state"]), "rain", "快照含 state")
	assert_true(snap.has("ticks_left"), "快照含 ticks_left")
	w.reset(7)
	assert_eq(w.current, &"clear", "reset 后 clear")
	w.restore(snap)
	assert_eq(w.current, &"rain", "restore 回 rain")
	assert_eq(int(w.snapshot()["ticks_left"]), int(snap["ticks_left"]), "ticks_left round-trip")
	assert_true(await Mc.save.save(1), "save(1) 完成")
	Mc.world._end()
	assert_eq(Mc.world._weather.current, &"clear", "end 后 clear")
	assert_true(Mc.save.load(1), "load(1) 完成")
	assert_eq(Mc.world._weather.current, &"rain", "存 → 读 → 状态一致")
	Mc.save.delete(1)

func test_zero_pack_silent() -> void:
	Mc.world._end()
	Mc.world._begin(3)
	var w = Mc.world._weather
	assert_eq(w.current, &"clear", "零包开局 clear")
	assert_null(Mc.world._sky_rig, "零包不建天空 rig")
	var events := 0
	var sid := Mc.events.on(&"weather_changed", func(_s: StringName, _t: bool) -> void:
		events += 1)
	for i in range(3000):
		w.tick()
	Mc.events.off(sid)
	assert_eq(events, 0, "零包无 weather_changed")
	assert_eq(w.current, &"clear", "零包恒 clear")
	w._set_state(&"thunder")
	w.tick()
	assert_eq(_count_bolts(), 0, "零包 lightning_chance 0 → 无闪电")
	w.reset(3)

func test_sky_darken_rain_thunder() -> void:
	await SF.start_world(self)
	SF.day()
	SF.push_rules({"weather_rain_chance": 0.0,
		"weather_clear_chance": 0.0, "weather_thunder_chance": 0.0,
		"weather_thunder_end_chance": 0.0, "lightning_chance": 0.0})
	var g := SF.surface(self, Vector2(8, 0))
	assert_ne(g, Vector3.ZERO, "surface 前置")
	if g == Vector3.ZERO:
		return
	var pos := Vector3i(g) + Vector3i(0, 1, 0)
	var w = Mc.world._weather
	w.reset(Mc.world.seed)
	assert_eq(Mc.world.get_sky_light(pos), 15, "晴天正午天光 15")
	w._set_state(&"rain")
	assert_lte(Mc.world.get_sky_light(pos), roundi(15 * 0.8), "rain ≤ 晴天 × 0.8")
	w._set_state(&"thunder")
	assert_lte(Mc.world.get_sky_light(pos), roundi(15 * 0.5), "thunder ≤ 晴天 × 0.5")
	w.reset(Mc.world.seed)
	assert_eq(Mc.world.get_sky_light(pos), 15, "复位回晴 → 15")

func test_thunder_noon_zombie_not_burning() -> void:
	await SF.start_world(self)
	SF.day()
	SF.push_rules({"weather_rain_chance": 0.0,
		"weather_clear_chance": 0.0, "weather_thunder_chance": 0.0,
		"weather_thunder_end_chance": 0.0, "lightning_chance": 0.0})
	var z := SF.spawn_zombie_at(self, Vector2(8, 0))
	assert_ne(z, null, "僵尸前置")
	if z == null:
		return
	Mc.world._weather._set_state(&"thunder")
	await SF.FX.push_ticks(self, 40)
	assert_true(is_instance_valid(z), "僵尸仍在")
	if is_instance_valid(z):
		assert_false(bool(z.data.get("burning", false)), "雷暴白天僵尸不燃烧")
	Mc.world._weather.reset(Mc.world.seed)

func test_lightning_strike_damage_and_event() -> void:
	await SF.start_world(self)
	SF.night()
	var z := SF.spawn_zombie_at(self, Vector2(4, 0))
	assert_ne(z, null, "僵尸前置")
	if z == null:
		return
	z.data.erase("armor")
	var cell := _Topo.floor_pos(z.global_position)
	var got: Array = []
	var sid := Mc.events.on(&"lightning_struck", func(p: Vector3i) -> void:
		got.append(p))
	var hp0: float = z.health
	assert_false(bool(z.data.get("burning", false)), "前置：夜里太阳不点燃")
	Mc.world._weather._strike_at(cell)
	Mc.events.off(sid)
	assert_eq(got, [cell], "lightning_struck 载荷 = 落点格")
	assert_eq(_count_bolts(), 1, "落雷生成 minecraft:lightning 实体")
	assert_true(bool(z.data.get("burning", false)), "夜里 burning = true 必由落雷产生")
	assert_almost_eq(z.health, hp0 - 5.0, 0.001, "受 lightning_damage 5（%s → %s）" % [hp0, z.health])
	await SF.FX.push_ticks(self, 12)
	assert_eq(_count_bolts(), 0, "lightning_ticks(10) 后闪电消失")
	Mc.world._weather.reset(Mc.world.seed)

func test_thunder_strike_emerges_from_ticks() -> void:
	await SF.start_world(self)
	SF.day()
	SF.push_rules({"lightning_chance": 1.0, "lightning_radius": 6.0,
		"weather_thunder_end_chance": 0.0})
	Mc.world._weather._set_state(&"thunder")
	var found := false
	for i in range(6):
		await SF.FX.push_ticks(self, 1)
		if _count_bolts() > 0:
			found = true
			break
	assert_true(found, "thunder 下推进 tick → 暴露格出现 minecraft:lightning")
	Mc.world._weather.reset(Mc.world.seed)

func test_vanilla_sky_rig_and_uniforms() -> void:
	await SF.start_world(self)
	assert_ne(Mc.world._sky_rig, null, "vanilla 天空 rig 已建")
	if Mc.world._sky_rig == null:
		return
	var sphere := Mc.world._sky_rig.get_node_or_null(^"SkySphere") as MeshInstance3D
	assert_not_null(sphere, "天空球就位")
	var cloud := Mc.world._sky_rig.get_node_or_null(^"CloudPlane") as MeshInstance3D
	assert_not_null(cloud, "云层就位")
	assert_not_null(Mc.world._sky_rig.get_node_or_null(^"SunLight"), "太阳灯就位")
	Mc.clock.set_time_of_day(6000)
	await SF.FX.push_ticks(self, 2)
	var mat: ShaderMaterial = Mc.world._sky_rig._sky_mat
	assert_almost_eq(float(mat.get_shader_parameter(&"sun_angle")), PI * 0.5, 0.01,
		"正午 sun_angle uniform ≈ π/2（±2 tick 推进容差）")
	assert_almost_eq(float(mat.get_shader_parameter(&"day_factor")), 1.0, 0.0001,
		"白天因子 uniform = 1")
	var cmat: ShaderMaterial = Mc.world._sky_rig._cloud_mat
	assert_gte(float(cmat.get_shader_parameter(&"cloud_offset")), 0.0, "云随 tick 漂移")
