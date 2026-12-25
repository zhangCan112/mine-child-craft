extends GutTest

const Motor := preload("res://mc_engine/internal/player_motor.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _EnvDay := preload("res://mc_engine/internal/env/day.tres")
const _EnvUnder := preload("res://mc_engine/internal/env/underwater.tres")
const VANILLA := "res://packs/vanilla"

const W_RULES := {
	"gravity": 0.08, "vertical_drag": 0.98, "jump_velocity": 0.42,
	"ground_accel": 0.098, "ground_drag": 0.546, "air_accel": 0.02, "air_drag": 0.91,
	"sprint_mult": 1.3, "sneak_mult": 0.3,
	"water_drag": 0.8, "water_sprint_drag": 0.9, "water_gravity": 0.02,
	"water_accel": 0.02, "water_swim_up": 0.04,
}

const ZERO_WATER := {
	"gravity": 0.08, "vertical_drag": 0.98,
	"water_drag": 1.0, "water_sprint_drag": 1.0, "water_gravity": 0.0,
	"water_accel": 0.0, "water_swim_up": 0.0,
}

var _player: McPlayer = null

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	Mc.world._ensure_env()
	_player = null
	await get_tree().process_frame

func after_each() -> void:
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	_WorldReset.reset_all(self)

func test_water_vy_series_and_steady() -> void:
	var v := Vector3.ZERO
	var inp := {"in_water": true, "jump": true, "wish_world": Vector2.ZERO}
	v = Motor.post_tick(v, inp, W_RULES, false)
	assert_almost_eq(v.y, 0.012, 1e-6, "水中首刻 vy = 0.012")
	for i in range(60):
		v = Motor.post_tick(v, inp, W_RULES, false)
	assert_almost_eq(v.y, 0.06, 0.005, "按 jump 稳态 ≈ 0.06 格/刻上浮（不动点推导）")
	var free := inp.duplicate()
	free["jump"] = false
	for i in range(60):
		v = Motor.post_tick(v, free, W_RULES, false)
	assert_almost_eq(v.y, -0.1, 0.005, "松手稳态 ≈ −0.1 格/刻下沉")

func test_water_horizontal_steady() -> void:
	var v := Vector3.ZERO
	var inp := {"in_water": true, "wish_world": Vector2(1, 0)}
	for i in range(200):
		v = Motor.post_tick(v, inp, W_RULES, false)
	assert_almost_eq(v.x, 0.1, 0.002, "水中滑行稳态 = 0.1 格/刻（契约式不动点）")
	var land := Vector3.ZERO
	var linp := {"wish_world": Vector2(1, 0)}
	for i in range(200):
		land = Motor.post_tick(land, linp, W_RULES, true)
	assert_almost_eq(land.x, 0.2159, 0.002, "陆地稳态 0.2159（V#10 参照不变）")

func test_water_hit_ceiling_clears_vy() -> void:
	var v := Motor.post_tick(Vector3(0, 0.05, 0),
		{"in_water": true, "jump": true, "hit_ceiling": true}, W_RULES, false)
	assert_eq(v.y, 0.0, "水中撞顶 vy 清零")

func test_zero_pack_water_idle_vy() -> void:
	var v := Vector3.ZERO
	var inp := {"in_water": true, "jump": true, "wish_world": Vector2.ZERO}
	for i in range(40):
		v = Motor.post_tick(v, inp, ZERO_WATER, false)
	assert_eq(v.y, 0.0, "零包水中 vy 恒 0")

func test_pre_move_in_water_no_ground_jump() -> void:
	var v := Motor.pre_move(Vector3.ZERO, {"jump": true, "in_water": true}, W_RULES, true, 0)
	assert_eq(v.y, 0.0, "水中 pre_move 早退不跳")
	var v2 := Motor.pre_move(Vector3.ZERO, {"jump": true, "in_water": false}, W_RULES, true, 0)
	assert_almost_eq(v2.y, 0.42, 1e-6, "陆地照常起跳 0.42")

func _floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(200, 1, 8)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(50, 69.5, 4.0)
	add_child_autofree(body)

func _pool(top_y: int) -> void:
	for y in range(70, top_y + 1):
		for dx in range(5):
			for dz in range(5):
				var p := Vector3i(3 + dx, y, 3 + dz)
				assert_true(Mc.world.edit(p, Mc.blocks.state(&"minecraft:water"), &"generation"))

func _player_at(pos: Vector3) -> McPlayer:
	_floor()
	_pool(74)
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.teleport(pos)
	return _player

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func test_pose_swim_enter_and_exit() -> void:
	var p := _player_at(Vector3(5.5, 70, 5.5))
	Input.action_press(&"mc_forward")
	Input.action_press(&"mc_sprint")
	await _ticks(1)
	assert_eq(p.pose, &"swim", "脚格入水 + 疾跑键 → 1 刻内 pose = swim")
	assert_almost_eq(float(p._shape.shape.height), 0.6, 0.01, "swim 碰撞箱高 ≈ 0.6（player_hitbox_swim）")
	assert_almost_eq(p.eye_pos().y - p.global_position.y, 0.4, 0.01, "swim 眼高 ≈ 0.4")
	Input.action_release(&"mc_sprint")
	Input.action_release(&"mc_forward")
	p.teleport(Vector3(10.5, 70, 0.5))
	await _ticks(1)
	assert_eq(p.pose, &"stand", "出水回 stand")

func test_fall_into_pool_no_damage() -> void:
	var p := _player_at(Vector3(5.5, 80, 5.5))
	var ticks := 0
	while not p.is_on_floor() and ticks < 240:
		ticks += 1
		await _ticks(1)
	assert_true(p.is_on_floor(), "已落池底（%d tick）" % ticks)
	assert_eq(p.health, 20.0, "入水 _fall 清零 → 淹不摔")

func test_water_jump_not_ground_jump() -> void:
	var p := _player_at(Vector3(5.5, 73, 5.5))
	Input.action_press(&"mc_jump")
	await _ticks(1)
	Input.action_release(&"mc_jump")
	assert_almost_eq(float(p._v.y), 0.012, 0.005, "水中 jump → 上浮分支（非 0.42 地面跳）")

func test_fluid_level() -> void:
	_player_at(Vector3(5.5, 70, 5.5))
	assert_eq(Mc.world.fluid_level(Vector3i(5, 72, 5)), 8, "水格 fluid_level = 8")
	assert_eq(Mc.world.fluid_level(Vector3i(5, 76, 5)), -1, "池上方空气 −1")
	assert_true(Mc.world.edit(Vector3i(12, 70, 12),
		Mc.blocks.state(&"minecraft:stone"), &"generation"))
	assert_eq(Mc.world.fluid_level(Vector3i(12, 70, 12)), -1, "石格 −1")

func test_swim_exhaustion_per_meter() -> void:
	var p := _player_at(Vector3(5.5, 70, 5.5))
	p.set("_in_water", true)
	p.set("_wish", Vector3(1, 0, 0))
	p.set("_sprint", false)
	for i in range(20):
		p.global_position = p.global_position + Vector3(0.5, 0, 0)
		p._post_frame()
	assert_almost_eq(p.exhaustion, 0.1, 0.01, "10 m 水中位移 → swim 疲劳 ≈ 0.1")

func test_underwater_visual_toggle() -> void:
	var p := _player_at(Vector3(5.5, 70, 5.5))
	Mc.game.player = p
	await _ticks(2)
	var under: Environment = Mc.world._env_under
	assert_true(under != null and under != _EnvUnder, "水下环境为实例（非共享模板）")
	assert_eq(Mc.world._env.environment, under, "眼格入水 → env = underwater 实例")
	assert_almost_eq(under.background_color.r, 0.05, 0.001, "实例背景色同模板")
	assert_true(Mc.hud._water_overlay.visible, "水下色覆盖可见")
	p.teleport(Vector3(10.5, 70, 0.5))
	await _ticks(2)
	var day: Environment = Mc.world._env_day
	assert_true(day != null and day != _EnvDay, "白天环境为实例（非共享模板）")
	assert_eq(Mc.world._env.environment, day, "出水 → env 复原白天实例")
	assert_false(Mc.hud._water_overlay.visible, "出水 → 覆盖隐藏")

func test_overlay_hidden_on_land() -> void:
	var p := _player_at(Vector3(10.5, 70, 0.5))
	Mc.game.player = p
	Mc.hud._water_overlay.visible = true
	Mc.hud._water_shown = false
	await _ticks(2)
	assert_false(bool(p.get("_head_in_water")), "前置：眼格不在水中")
	assert_false(Mc.hud._water_overlay.visible, "陆地开局 → 水下覆盖隐藏（不再整屏偏暗）")
	assert_false(bool(Mc.hud._water_shown), "轮询缓存与可见态一致")
