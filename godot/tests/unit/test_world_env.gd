## test_world_env.gd — test
## 职责: 票 G-02 验收 ⑤——世界环境：① environment 是实例而非共享 .tres 模板；② 天空色随昼夜（rule sky_day_color / sky_night_color，午夜归一化到夜色）；③ 距离雾终点 = (R + 0.5) × 16、雾色 = 背景色；④ 改视距后雾程 / 已建区段可见距离 / 相机 far 同步；⑤ 零包两色缺省相等（天空不随时间变）；⑥ Mc.game.set_view_radius 改视距后跨区块不回退
## interface: test_*（GUT）
## 依赖: Mc 门面、tests/unit/fixtures/plain_blocks.gd、packs/vanilla/gen/*、tests/unit/helpers/world_reset.gd、白盒 Mc.world._env_day / _chunk_root
## 可测性: headless GUT（Environment 可建可改不渲染）；rule 表经 Mc.hooks rule 钩子直给（同 test_clock._set_rules）；判定 = 退出码 + junit
## 禁止事项: 不改判据；不渲染断言（着色器雾是否生效由桌面截图实测，见工单「实测记录」）
## 详情: 夜间天光因子下限 = daylight_curve 最小值（原版 4/15），不归一化则午夜天空到不了夜色——_day_phase 据此换算
extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _EnvDay := preload("res://mc_engine/internal/env/day.tres")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const RADIUS: int = 2
# 原版口径（rules.json 同源；只作测试基准）：天光曲线 + 天空两色（RGBA 0–255）
const DAY_CURVE := [[0, 1.0], [12040, 1.0], [13670, 0.26666666666666666], [22331, 0.26666666666666666], [23961, 1.0]]
const SKY_DAY := [120, 167, 255, 255]
const SKY_NIGHT := [10, 20, 48, 255]
const NOON: int = 6000
const MIDNIGHT: int = 18000

var _rule_handle: int = -1


func after_each() -> void:
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	_WorldReset.reset_all(self)
	Mc.world._rollback(&"gen_fixture")
	_Fixture.rollback()


func _await_ticks(n: int) -> void:
	for i in range(3 * n + 1):
		await get_tree().physics_frame


# 平地世界（plain_blocks + vanilla 地形生成器；零包 rule 缺省 = 天光曲线空）
func _start_world(radius: int = RADIUS) -> void:
	_Fixture.register()
	Mc.world._end()
	Mc.world._rollback(&"gen_fixture")
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": radius})
	assert_true(ok, "start_world 前置")


# 原版口径 rule 表（天光曲线 + 昼夜刻数 + 天空两色）
func _set_vanilla_sky_rules() -> void:
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		match name:
			&"daylight_curve":
				return DAY_CURVE
			&"day_ticks":
				return 24000
			&"sky_day_color":
				return SKY_DAY
			&"sky_night_color":
				return SKY_NIGHT
		return d)


func _rgba(v: Array) -> Color:
	return Color(float(v[0]) / 255.0, float(v[1]) / 255.0, float(v[2]) / 255.0, 1.0)


# ① environment 是实例：不等于任一共享模板，模板本身未被改写
func test_environment_is_instance() -> void:
	await _start_world()
	var env: Environment = Mc.world._env.environment
	assert_not_null(env, "WorldEnvironment 已挂 environment")
	assert_ne(env, _EnvDay, "environment 不是共享模板 day.tres")
	assert_true(Mc.world._env_day != _EnvDay and Mc.world._env_under != null, "白天 / 水下两份实例已建")
	assert_false(_EnvDay.fog_enabled, "共享模板 day.tres 未被运行期改写（仍无雾）")
	assert_true(env.fog_enabled, "白天实例开雾")
	assert_eq(env.fog_mode, Environment.FOG_MODE_DEPTH, "深度雾")
	assert_almost_eq(env.fog_depth_curve, 1.0, 1e-6, "线性雾曲线")


# ② 天空色随昼夜：正午 = 白天色；午夜 = 夜色；雾色同步
func test_sky_color_follows_daylight() -> void:
	_set_vanilla_sky_rules()
	await _start_world()
	var env: Environment = Mc.world._env_day
	await _await_ticks(1)
	assert_almost_eq(env.background_color.r, _rgba(SKY_DAY).r, 1e-4, "正午背景色 = sky_day_color（r）")
	assert_almost_eq(env.background_color.b, _rgba(SKY_DAY).b, 1e-4, "正午背景色 = sky_day_color（b）")
	Mc.clock.set_time_of_day(MIDNIGHT)
	await _await_ticks(2)
	assert_almost_eq(env.background_color.r, _rgba(SKY_NIGHT).r, 1e-4, "午夜背景色 = sky_night_color（r）")
	assert_almost_eq(env.background_color.g, _rgba(SKY_NIGHT).g, 1e-4, "午夜背景色 = sky_night_color（g）")
	assert_true(env.fog_light_color.is_equal_approx(env.background_color), "雾色 = 背景色（午夜）")
	Mc.clock.set_time_of_day(NOON)
	await _await_ticks(2)
	assert_true(env.background_color.is_equal_approx(_rgba(SKY_DAY)), "回正午 → 白天色")
	assert_true(env.fog_light_color.is_equal_approx(env.background_color), "雾色 = 背景色（正午）")


# 原版 rules.json 两键存在且与测试基准同值（纯数据核对；色值来源见 rules.json _source_g02）
func test_vanilla_rules_sky_colors() -> void:
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	assert_true(res is JSON, "rules.json 加载为 JSON")
	var rules: Dictionary = (res as JSON).data
	# JSON 数为浮点：按整数逐项核对
	for key: String in ["sky_day_color", "sky_night_color"]:
		var got: Array = rules.get(key, [])
		var want: Array = SKY_DAY if key == "sky_day_color" else SKY_NIGHT
		assert_eq(got.size(), 4, "%s 为 4 项 RGBA" % key)
		for i in range(4):
			assert_eq(int(got[i]), int(want[i]), "%s[%d]" % [key, i])


# ③ 雾程：终点 = (R + 0.5) × 16、起点 = 终点 − 24；雾色 = 背景色
func test_fog_range_matches_view_radius() -> void:
	await _start_world()
	var env: Environment = Mc.world._env_day
	var end: float = (float(RADIUS) + 0.5) * 16.0
	assert_almost_eq(env.fog_depth_end, end, 1e-4, "R=%d → 雾终点 (R + 0.5) × 16" % RADIUS)
	assert_almost_eq(env.fog_depth_begin, end - 24.0, 1e-4, "雾起点 = 终点 − 24")
	assert_true(env.fog_light_color.is_equal_approx(env.background_color), "雾色 = 背景色")
	assert_almost_eq(env.fog_sky_affect, 1.0, 1e-6, "雾作用于天空")
	assert_almost_eq(env.fog_sun_scatter, 0.0, 1e-6, "无太阳散射")
	assert_almost_eq(env.fog_aerial_perspective, 0.0, 1e-6, "无空气透视")
	# 水下实例不受昼夜 / 视距影响：保持模板的指数雾原样
	var under: Environment = Mc.world._env_under
	assert_eq(under.fog_mode, Environment.FOG_MODE_EXPONENTIAL, "水下实例仍为指数雾")
	assert_almost_eq(under.fog_density, 0.1, 1e-6, "水下雾密度 = 模板值")


# ④ 改视距：雾程 / 已建区段 visibility_range_end / 相机 far 同步
func test_view_radius_change_resyncs() -> void:
	await _start_world()
	var w := Mc.world
	var st: Node = w._streamer
	st._sched.set_budget_usec(10_000_000)  # 提速：让内圈网格在本用例内建完
	var mi: MeshInstance3D = null
	for i in range(240):
		for view in w._chunk_root.get_children():
			for ch in view.get_children():
				if ch is MeshInstance3D:
					mi = ch
		if mi != null:
			break
		await get_tree().process_frame
	assert_not_null(mi, "已建区段网格节点")
	if mi != null:
		assert_almost_eq(mi.visibility_range_end, float(RADIUS + 1) * 16.0, 1e-4, "建节点时 = (R + 1) × 16")
		assert_eq(mi.visibility_range_fade_mode, GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED, "无淡入淡出")
		assert_almost_eq(mi.visibility_range_end_margin, 0.0, 1e-6, "无余量")
	var new_r: int = RADIUS + 4
	await _await_ticks(2)  # 让跟随流式首刻（玩家入树后推一次开局半径）先发生，再模拟设置页改视距
	w.stream_around(w.spawn_point, new_r)
	assert_almost_eq(w._env_day.fog_depth_end, (float(new_r) + 0.5) * 16.0, 1e-4, "改视距后雾终点同步")
	assert_almost_eq(w._env_day.fog_depth_begin, (float(new_r) + 0.5) * 16.0 - 24.0, 1e-4, "改视距后雾起点同步")
	if mi != null and is_instance_valid(mi):
		assert_almost_eq(mi.visibility_range_end, float(new_r + 1) * 16.0, 1e-4, "已建区段 visibility_range_end 同步")
	await _await_ticks(1)
	assert_eq(w._view_radius, new_r, "R 保持（跟随流式未推回旧视距）")
	var cam: Camera3D = Mc.game.player.get_viewport().get_camera_3d()
	if cam != null:
		assert_almost_eq(cam.far, float(new_r + 2) * 16.0, 1e-4, "相机 far = (R + 2) × 16")
	else:
		pending("headless 无当前相机：相机 far 留桌面实测")


# ⑥ 公开面改视距（v0.1.12）：R=3 开局 → set_view_radius(2) → 跟随流式半径同步、雾程 / 区段 / 相机 far 同步、玩家跨区块后视距仍是 2
func test_set_view_radius_persists_across_chunks() -> void:
	await _start_world(3)
	var w := Mc.world
	assert_almost_eq(w._env_day.fog_depth_end, 3.5 * 16.0, 1e-4, "前置：R=3 雾程")
	await _await_ticks(2)  # 让跟随流式首刻先发生
	Mc.game.set_view_radius(2)
	assert_eq(Mc.game._radius, 2, "跟随流式半径 = 2")
	assert_almost_eq(w._env_day.fog_depth_end, 2.5 * 16.0, 1e-4, "雾程按 R=2 重算")
	var checked := 0
	for view in w._chunk_root.get_children():
		for ch in view.get_children():
			if ch is MeshInstance3D:
				checked += 1
				assert_almost_eq((ch as MeshInstance3D).visibility_range_end, 3.0 * 16.0, 1e-4, "已建区段可见距离 = (2 + 1) × 16")
	assert_gt(checked, 0, "已建区段 > 0")
	# 玩家跨区块 → 跟随流式推一次 stream_around；视距须仍是 2
	var c0: Vector2i = Mc.game._last_chunk
	var p: McPlayer = Mc.game.player
	p.global_position += Vector3(16, 0, 0)
	await _await_ticks(2)
	assert_ne(Mc.game._last_chunk, c0, "前置：已跨区块")
	assert_eq(Mc.game._radius, 2, "跨区块后半径仍 2")
	assert_eq(w._view_radius, 2, "世界侧 R 仍 2")
	assert_almost_eq(w._env_day.fog_depth_end, 2.5 * 16.0, 1e-4, "跨区块后雾程不变")
	Mc.game.set_view_radius(0)
	assert_eq(Mc.game._radius, 1, "钳 ≥ 1")

# ⑤ 零包：两色缺省相等 → 推进到午夜天空不变（观感不变）
func test_zero_pack_sky_constant() -> void:
	await _start_world()
	var day: Variant = Mc.hooks.get_hook(&"rule")  # 零包：无 rule 钩子
	assert_false(day.is_valid(), "前置：零包无 rule 钩子")
	var d: Color = Mc.world._rule_color(&"sky_day_color")
	var n: Color = Mc.world._rule_color(&"sky_night_color")
	assert_true(Vector3(d.r - n.r, d.g - n.g, d.b - n.b).length() < 0.01, "零包两色缺省相等")
	var ref := Color(0.47, 0.65, 1.0)
	assert_true(Vector3(d.r - ref.r, d.g - ref.g, d.b - ref.b).length() < 0.01, "缺省 = day.tres 白天蓝")
	assert_true(Mc.world._env_day.background_color.is_equal_approx(d), "开局 = 白天蓝")
	Mc.clock.set_time_of_day(MIDNIGHT)  # 零包 day_ticks = 0 → 不动；天光曲线空 → 因子恒 1
	await _await_ticks(2)
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 1e-6, "零包天光因子恒 1")
	assert_true(Mc.world._env_day.background_color.is_equal_approx(d), "零包天空不随时间变")
