extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const VANILLA := "res://packs/vanilla"
const EPS := 0.0001
const _LONG_FRAMES := 88200

var _rule_handles: Array[int] = []
var _player: McPlayer = null

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_stop_loop()
	_WorldReset.reset_all(self)
	_player = null

func _stop_loop() -> void:
	if Mc.audio == null:
		return
	Mc.audio._pool._stop_loop(0)
	Mc.audio._pool._sounds.clear()
	Mc.audio._pool._owners.clear()
	Mc.audio._pool._prev.clear()

func _world(floor_block: bool = true) -> void:
	Mc.world._begin(3)
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	if floor_block:
		var stone := Mc.blocks.state(&"minecraft:stone")
		for x in range(16):
			for z in range(16):
				Mc.world.edit(Vector3i(x, 0, z), stone, &"generation")
	Mc.world._weather.reset(3)

func _biome(biome: StringName) -> void:
	for x in range(16):
		for z in range(16):
			Mc.world.set_biome(Vector3i(x, 1, z), biome)

func _mount_player(pos: Vector3) -> void:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.process_mode = Node.PROCESS_MODE_DISABLED
	_player.global_position = pos
	Mc.game.player = _player

func _rain_node() -> GPUParticles3D:
	return Mc.world._rain

func _pm() -> ParticleProcessMaterial:
	return _rain_node().process_material as ParticleProcessMaterial

func _quad() -> QuadMesh:
	return _rain_node().draw_pass_1 as QuadMesh

func test_precip_kind_follows_biome_table() -> void:
	_world()
	var at := Vector3(0.5, 1, 0.5)
	assert_eq(_Weather.precip_kind_at(at), &"rain", "未标群系 → 默认雨")
	_biome(&"minecraft:plains")
	assert_eq(_Weather.precip_kind_at(at), &"rain", "平原 → 雨")
	_biome(&"minecraft:snowy_plains")
	assert_eq(_Weather.precip_kind_at(at), &"snow", "雪原 → 雪")
	_biome(&"minecraft:desert")
	assert_eq(_Weather.precip_kind_at(at), &"none", "沙漠 → 无降水")
	_biome(&"minecraft:savanna")
	assert_eq(_Weather.precip_kind_at(at), &"none", "热带草原 → 无降水")
	_rule_handles.append(FX.push_rules({"biome_precipitation": {}}))
	_biome(&"minecraft:desert")
	assert_eq(_Weather.precip_kind_at(at), &"rain", "空表 → 一律雨")

func test_rain_and_snow_particle_look() -> void:
	_world()
	var w = Mc.world._weather
	w._apply_kind(&"rain")
	var pm := _pm()
	assert_almost_eq(pm.gravity.y, -24.0, EPS, "雨重力 -24（规则 rain_gravity）")
	assert_almost_eq(pm.initial_velocity_min, 16.0, EPS, "雨初速 16（规则 rain_fall_speed）")
	assert_almost_eq(pm.initial_velocity_max, 16.0, EPS, "雨初速上限同值（无抖动）")
	assert_almost_eq(_rain_node().lifetime, 1.0, EPS, "雨寿命：28 格 = 16×t + ½×24×t² → t = 1")
	assert_almost_eq(_quad().size.x, 1.0 / 32.0, EPS, "雨丝宽 1/32 格（不再是 1×1 蓝方块）")
	assert_almost_eq(_quad().size.y, 0.75, EPS, "雨丝高 3/4 格")
	var mat := _quad().material as StandardMaterial3D
	assert_true(mat.albedo_color.is_equal_approx(Color(0.5, 0.5, 1.0, 0.5)), "雨丝淡蓝半透明")
	w._apply_kind(&"snow")
	assert_almost_eq(pm.gravity.y, -0.6, EPS, "雪重力 -0.6（规则 snow_gravity）")
	assert_almost_eq(pm.initial_velocity_min, 1.6, EPS, "雪初速 1.6（规则 snow_fall_speed）")
	assert_almost_eq(_rain_node().lifetime, (-1.6 + sqrt(1.6 * 1.6 + 2.0 * 0.6 * 28.0)) / 0.6, EPS, "雪寿命按匀加速公式")
	assert_true(is_equal_approx(_quad().size.x, _quad().size.y) and _quad().size.x < 0.2, "雪花是小方片")
	assert_true((_quad().material as StandardMaterial3D).albedo_color.is_equal_approx(Color(1, 1, 1, 1)), "雪花纯白")

func test_fall_speed_and_gravity_are_configurable() -> void:
	_world()
	_rule_handles.append(FX.push_rules({"rain_fall_speed": 4.0, "rain_gravity": 0.0, "precip_fall_height": 28.0}))
	var w = Mc.world._weather
	w.force_state(&"rain")
	assert_almost_eq(_pm().initial_velocity_min, 4.0, EPS, "规则改雨速 4")
	assert_almost_eq(_pm().gravity.y, 0.0, EPS, "规则改雨重力 0")
	assert_almost_eq(_rain_node().lifetime, 7.0, EPS, "无重力 → 寿命 = 28 / 4 = 7")
	_rule_handles.append(FX.push_rules({"snow_fall_speed": 0.0, "snow_gravity": 9.8, "precip_fall_height": 28.0}))
	_biome(&"minecraft:snowy_plains")
	w._sync_rain()
	assert_almost_eq(_rain_node().lifetime, sqrt(2.0 * 9.8 * 28.0) / 9.8, EPS, "雪初速 0 + 重力 9.8 → 自由落体寿命")
	assert_almost_eq(_Weather._fall_time(0.0, 1.0, 0.0), 16.0, EPS, "下落高度 ≤ 0 → 回落 16 格")
	assert_almost_eq(_Weather._fall_time(10.0, 0.0, 0.0), 0.0, EPS, "速度重力皆 0 → 寿命 0（不显示）")

func test_zero_fall_time_hides_particles_and_keeps_lifetime() -> void:
	_world()
	_mount_player(Vector3(0.5, 1, 0.5))
	var before: float = _rain_node().lifetime
	assert_gt(before, 0.0, "前置：粒子寿命为正")
	_rule_handles.append(FX.push_rules({"rain_fall_speed": 0.0, "rain_gravity": 0.0, "snow_fall_speed": 0.0,
		"snow_gravity": 0.0, "precip_fall_height": 0.0}))
	var w = Mc.world._weather
	w.force_state(&"rain")
	assert_false(w._fall_ok, "下落时间 0（零包缺省）→ 不显示")
	assert_almost_eq(_rain_node().lifetime, before, EPS, "寿命保持原值（不写 0）")
	assert_false(_rain_node().visible, "雨不可见")
	assert_false(_rain_node().emitting, "雨不发射")
	_biome(&"minecraft:snowy_plains")
	w._sync_rain()
	assert_false(_rain_node().visible, "雪同样不可见")
	w.force_state(&"clear")

func test_snowy_plains_shows_snow_not_rain() -> void:
	_world()
	_mount_player(Vector3(0.5, 1, 0.5))
	var w = Mc.world._weather
	w.force_state(&"rain")
	assert_true(_rain_node().visible, "平原下雨 → 粒子可见")
	assert_true(_rain_node().emitting, "平原下雨 → 发射")
	assert_eq(w._kind, &"rain", "平原 = 雨形态")
	assert_false(is_equal_approx(_quad().size.x, _quad().size.y), "平原是雨丝")
	_biome(&"minecraft:snowy_plains")
	w._sync_rain()
	assert_true(_rain_node().visible, "雪原降水仍可见")
	assert_eq(w._kind, &"snow", "雪原 = 雪形态")
	assert_true(is_equal_approx(_quad().size.x, _quad().size.y), "雪原是方片雪花")
	assert_true((_quad().material as StandardMaterial3D).albedo_color.is_equal_approx(Color(1, 1, 1, 1)), "雪原白色雪花而非蓝雨")
	assert_almost_eq(_pm().gravity.y, -0.6, EPS, "雪原用雪的重力")
	_biome(&"minecraft:desert")
	w._sync_rain()
	assert_false(_rain_node().visible, "沙漠无降水 → 不可见")
	assert_false(_rain_node().emitting, "沙漠无降水 → 不发射")
	w.force_state(&"clear")
	assert_false(_rain_node().visible, "停雨 → 不可见")

func _rain_points() -> Array[Vector3]:
	var out: Array[Vector3] = []
	var pm := _pm()
	var tex: Texture2D = pm.emission_point_texture
	if tex == null:
		return out
	var img := tex.get_image()
	for i in range(pm.emission_point_count):
		var c := img.get_pixel(i, 0)
		out.append(Vector3(c.r, c.g, c.b) * pm.emission_shape_scale + pm.emission_shape_offset
			+ _rain_node().position)
	return out

func _assert_points_on_open_columns(label: String) -> void:
	var r := float(_Rule.value(&"rain_radius"))
	var origin := _rain_node().position
	var out_of_range := 0
	var not_open := 0
	var y_lo := 0.0
	var y_hi := 0.0
	for p in _rain_points():
		var local := p - origin
		if absf(local.x) > r or absf(local.z) > r or absf(local.y) > 1:
			out_of_range += 1
		y_lo = minf(y_lo, local.y)
		y_hi = maxf(y_hi, local.y)
		if floori(p.x) < 0 or floori(p.x) >= 16 or floori(p.z) < 0 or floori(p.z) >= 16 \
				or (floori(p.x) < 2 and floori(p.z) < 2):
			not_open += 1
	assert_eq(out_of_range, 0, "%s：每个发射点相对节点的偏移在 ±rain_radius 内，y 在 ±1 内" % label)
	assert_eq(not_open, 0, "%s：发射点的 x、z 都落在已加载且不在屋顶下的列上" % label)
	assert_gt(y_hi - y_lo, 1.0, "%s：发射点在节点上下 ±1 的薄层里有高低变化" % label)

func test_rain_under_roof_skips_cover_and_keeps_outside() -> void:
	_world()
	_mount_player(Vector3(0.5, 1, 0.5))
	_rule_handles.append(FX.push_rules({"do_weather_cycle": false}))
	var stone := Mc.blocks.state(&"minecraft:stone")
	var air := McBlockState.new()
	Mc.world.fill(Vector3i(-1, 4, -1), Vector3i(3, 1, 3), stone)
	Mc.world._weather.force_state(&"rain")
	assert_true(_rain_node().visible, "屋顶下仍看得见四周露天的雨")
	assert_true(_rain_node().emitting, "屋顶下雨仍在发射")
	assert_eq(_pm().emission_shape, ParticleProcessMaterial.EMISSION_SHAPE_POINTS, "被遮住时改用逐列发射点")
	assert_gt(_rain_points().size(), 100, "屋顶外的露天列仍有发射点")
	_assert_points_on_open_columns("屋顶下")
	Mc.world.fill(Vector3i(0, 4, 0), Vector3i(16, 1, 16), stone)
	Mc.world._on_tick(1)
	Mc.world._on_tick(1)
	assert_false(_rain_node().visible, "已加载的列全被盖住 → 没有露天 → 不显示")
	Mc.world.fill(Vector3i(5, 4, 5), Vector3i(1, 1, 1), air)
	Mc.world._on_tick(1)
	Mc.world._on_tick(1)
	assert_true(_rain_node().visible, "开一个天窗 → 又看得见雨")
	var pts := _rain_points()
	assert_eq(pts.size(), 1, "只有天窗那一列有发射点")
	if pts.size() == 1:
		assert_eq(Vector2i(floori(pts[0].x), floori(pts[0].z)), Vector2i(5, 5), "发射点在天窗上方")
	Mc.world._weather.reset(3)

func test_rain_returns_to_points_after_stepping_out() -> void:
	_world()
	_mount_player(Vector3(0.5, 1, 0.5))
	_rule_handles.append(FX.push_rules({"do_weather_cycle": false}))
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(-1, 4, -1), Vector3i(3, 1, 3), stone)
	Mc.world._on_tick(1)
	Mc.world._weather.force_state(&"rain")
	assert_eq(_pm().emission_shape, ParticleProcessMaterial.EMISSION_SHAPE_POINTS, "屋顶下用逐列发射点")
	_mount_player(Vector3(8.5, 1, 8.5))
	Mc.world._on_tick(1)
	assert_true(_rain_node().visible, "走到露天 → 仍看得见雨")
	assert_eq(_pm().emission_shape, ParticleProcessMaterial.EMISSION_SHAPE_BOX, "露天用盒状发射")
	_mount_player(Vector3(0.5, 1, 0.5))
	Mc.world._on_tick(1)
	assert_true(_rain_node().visible, "回到屋顶下 → 看得见四周露天的雨")
	assert_eq(_pm().emission_shape, ParticleProcessMaterial.EMISSION_SHAPE_POINTS,
		"回到屋顶下 → 发射器切回逐列发射点")
	_assert_points_on_open_columns("回到屋顶下")
	Mc.world._weather.reset(3)

func _zenith(sky: ShaderMaterial) -> float:
	var night: Vector3 = sky.get_shader_parameter(&"night_color")
	var day: Vector3 = sky.get_shader_parameter(&"day_color")
	return night.lerp(day, float(sky.get_shader_parameter(&"day_factor"))).x

func test_sky_and_cloud_darken_with_weather() -> void:
	_world()
	_rule_handles.append(FX.push_rules({"do_weather_cycle": false}))
	Mc.clock.set_time_of_day(6000)
	if Mc.world._sky_rig == null:
		fail_test("vanilla 天空 rig 未建")
		return
	var rig: Node3D = Mc.world._sky_rig
	var sky: ShaderMaterial = rig._sky_mat
	var cloud: ShaderMaterial = rig._cloud_mat
	var sun := rig.get_node_or_null(^"SunLight") as DirectionalLight3D
	Mc.world._on_tick(1)
	var ground: float = Mc.world.block_material.get_shader_parameter(&"sky_factor")
	var zenith_clear := _zenith(sky)
	var cloud_clear := float(cloud.get_shader_parameter(&"day_factor"))
	var sun_clear := sun.light_energy
	assert_almost_eq(ground, 1.0, EPS, "晴天正午地面天光系数 1")
	for step: Array in [[&"rain", 0.8], [&"thunder", 0.5]]:
		Mc.world._weather.force_state(step[0])
		Mc.world._on_tick(1)
		var k := float(Mc.world.block_material.get_shader_parameter(&"sky_factor")) / ground
		assert_almost_eq(k, step[1], EPS, "%s 地面天光系数" % step[0])
		assert_almost_eq(_zenith(sky), zenith_clear * k, 0.01, "%s 天空球天顶色按地面同一系数变暗" % step[0])
		assert_almost_eq(float(sky.get_shader_parameter(&"day_factor")), 1.0, EPS,
			"%s 正午穹顶 day_factor 仍只看时钟（否则星星会亮）" % step[0])
		assert_almost_eq(float(cloud.get_shader_parameter(&"day_factor")), cloud_clear * k, EPS,
			"%s 云层同系数变暗" % step[0])
		assert_almost_eq(sun.light_energy, sun_clear * k, 0.01, "%s 太阳光度同系数" % step[0])
	Mc.world._weather.reset(3)

func test_lightning_strike_ignites_fire() -> void:
	_world()
	_rule_handles.append(FX.push_rules({"lightning_fire_chance": 1.0, "lightning_damage": 0.0}))
	var w = Mc.world._weather
	var cell := Vector3i(0, 1, 0)
	assert_true(Mc.world.get_block(cell).is_air(), "落点格前置为空")
	w._strike_at(cell)
	assert_eq(Mc.world.get_block(cell).def_id, &"minecraft:fire", "闪电落点燃起火焰（规则 lightning_fire_block）")
	assert_eq(Mc.world.get_block(cell + Vector3i(1, 0, 0)).def_id, &"", "只点燃落点格")
	var cell2 := Vector3i(2, 1, 0)
	_rule_handles.append(FX.push_rules({"lightning_fire_chance": 0.0, "lightning_damage": 0.0}))
	w._strike_at(cell2)
	assert_true(Mc.world.get_block(cell2).is_air(), "概率 0 → 不引燃")
	_rule_handles.append(FX.push_rules({"lightning_fire_chance": 1.0, "lightning_damage": 0.0}))
	_GameRules._values[&"doFireTick"] = false
	w._strike_at(cell2)
	assert_true(Mc.world.get_block(cell2).is_air(), "gamerule doFireTick = false → 不引燃")
	_GameRules._values.erase(&"doFireTick")
	var cell3 := Vector3i(3, 1, 0)
	Mc.world.edit(cell3, Mc.blocks.state(&"minecraft:stone"), &"generation")
	w._strike_at(cell3)
	assert_eq(Mc.world.get_block(cell3).def_id, &"minecraft:stone", "落点被实心块占据 → 不替换")
	_rule_handles.append(FX.push_rules({"lightning_fire_chance": 1.0, "lightning_damage": 0.0,
		"lightning_fire_block": ""}))
	var cell4 := Vector3i(4, 1, 0)
	w._strike_at(cell4)
	assert_true(Mc.world.get_block(cell4).is_air(), "规则未给火方块 id → 零包静默")

func _wav(frames: int) -> AudioStreamWAV:
	var s := AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = 22050
	s.stereo = false
	var bytes := PackedByteArray()
	bytes.resize(frames * 2)
	s.data = bytes
	return s

func test_audio_rain_loop_follows_precipitation_kind() -> void:
	_world()
	_mount_player(Vector3(0.5, 1, 0.5))
	_rule_handles.append(FX.push_rules({"audio_ambient_scan_ticks": 1}))
	Mc.audio.register_sounds({&"weather.rain": _wav(_LONG_FRAMES)})
	var pool = Mc.audio._pool
	_biome(&"minecraft:snowy_plains")
	Mc.world._weather.force_state(&"rain")
	Mc.events.emit(&"weather_changed", [&"rain", false])
	assert_eq(pool._loop_event, &"", "雪原降雪 → 不起雨声循环")
	_biome(&"minecraft:plains")
	Mc.events.emit(&"weather_changed", [&"rain", false])
	assert_eq(pool._loop_event, &"weather.rain", "回到平原 → 雨声循环")
	_biome(&"minecraft:desert")
	Mc.audio._links._on_tick(1)
	assert_eq(pool._loop_event, &"", "走进沙漠 → 环境扫描 tick 停掉雨声")
	_biome(&"minecraft:plains")
	Mc.audio._links._on_tick(1)
	assert_eq(pool._loop_event, &"weather.rain", "走回平原 → 雨声恢复")
	Mc.world._weather.force_state(&"clear")
	Mc.events.emit(&"weather_changed", [&"clear", false])
	assert_eq(pool._loop_event, &"", "停雨 → 雨声停")
