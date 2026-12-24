extends GutTest

const PhysicsRules := preload("res://tests/unit/fixtures/physics_rules.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const ACTIONS := [&"forward", &"back", &"left", &"right", &"jump", &"sneak", &"sprint"]

var _rule_handle: int = 0

func before_each() -> void:
	_rule_handle = PhysicsRules.register()

func after_each() -> void:
	for a in ACTIONS:
		Input.action_release(&"mc_" + a)
	if Mc.hud != null:
		Mc.hud._close_all()
	if _rule_handle != 0:
		PhysicsRules.unregister(_rule_handle)
	_rule_handle = 0
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()

func _fixture_floor(len: float = 32) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(len, 1, 2)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(len / 2, -0.5, 0.5)
	add_child_autofree(body)
	return body

func _fixture_box(minp: Vector3, size: Vector3) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	body.add_child(shape)
	body.position = minp + size / 2
	add_child_autofree(body)
	return body

func _player(pos: Vector3, yaw := -PI / 2) -> McPlayer:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.global_position = pos
	p.rotation.y = yaw
	return p

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func test_post_tick_jump_height() -> void:
	var rules := {
		"gravity": 0.08, "vertical_drag": 0.98, "jump_velocity": 0.42,
		"ground_accel": 0.098, "ground_drag": 0.546, "air_accel": 0.02, "air_drag": 0.91,
		"sprint_mult": 1.3, "sneak_mult": 0.3,
	}
	var motor := load("res://mc_engine/internal/player_motor.gd")
	var v := Vector3(0, 0.42, 0)
	var sum := 0.0
	for i in range(40):
		if v.y <= 0:
			break
		sum += v.y
		v = motor.post_tick(v, {}, rules, false)
	assert_almost_eq(sum, 1.2522, 0.001, "跳高 = Σ v_k = 1.2522")
	var w := Vector3.ZERO
	for i in range(200):
		w = motor.post_tick(w, {"wish_world": Vector2(1, 0)}, rules, true)
	assert_almost_eq(w.x * 20, 4.317, 0.02, "步行稳态 = 4.317 格/s")

func _speed_100_ticks(press_sneak := false, press_sprint := false) -> float:
	_fixture_floor(900)
	var p := _player(Vector3(2, 0, 0.5))
	Input.action_press(&"mc_forward")
	if press_sprint:
		Input.action_press(&"mc_sprint")
	if press_sneak:
		Input.action_press(&"mc_sneak")
	await _ticks(10)
	var x0: float = p.global_position.x
	await FX.steps(self, 300)
	var speed: float = (p.global_position.x - x0) / 5.0
	print("[W2-03] 步速实测 sneak=%s sprint=%s → %.4f 格/s（x0=%.3f）" % [press_sneak, press_sprint, speed, x0])
	return speed

func test_walk_speed() -> void:
	var speed := await _speed_100_ticks()
	assert_between(speed, 4.274, 4.360, "步速 ∈ [4.274, 4.360]，实测 %.3f" % speed)

func test_sprint_speed() -> void:
	var speed := await _speed_100_ticks(false, true)
	assert_between(speed, 5.556, 5.668, "疾跑 ∈ [5.556, 5.668]，实测 %.3f" % speed)

func test_sneak_speed() -> void:
	var speed := await _speed_100_ticks(true, false)
	assert_between(speed, 1.282, 1.308, "潜行 ∈ [1.282, 1.308]，实测 %.3f" % speed)

func test_jump_height() -> void:
	_fixture_floor(16)
	var p := _player(Vector3(2, 0, 0.5))
	await _ticks(2)
	var y0: float = p.global_position.y
	Input.action_press(&"mc_jump")
	await _ticks(1)
	Input.action_release(&"mc_jump")
	var max_y := y0
	for i in range(25):
		await _ticks(1)
		max_y = maxf(max_y, p.global_position.y)
	print("[W2-03] 跳高实测 %.4f（y0=%.3f）" % [max_y - y0, y0])
	assert_between(max_y - y0, 1.237, 1.265, "跳高 ∈ [1.237, 1.265]，实测 %.3f" % [max_y - y0])

func test_jump_cooldown_10_ticks() -> void:
	_fixture_floor(16)
	var p := _player(Vector3(2, 0, 0.5))
	await _ticks(2)
	Input.action_press(&"mc_jump")
	var jumps := 0
	var was_high := false
	for i in range(40 * 3):
		await get_tree().physics_frame
		var high: bool = p._v.y > 0.4
		if high and not was_high:
			jumps += 1
		was_high = high
	Input.action_release(&"mc_jump")
	assert_eq(jumps, 4, "按住跳 40 tick 起跳 4 次（每 10 tick 最多一次）")

func _walk_to_step(h: float) -> Array:
	_fixture_floor(32)
	_fixture_box(Vector3(6, 0, 0), Vector3(2, h, 1))
	var p := _player(Vector3(3, 0, 0.5))
	Input.action_press(&"mc_forward")
	var y_max := 0.0
	for i in range(60):
		await _ticks(1)
		y_max = maxf(y_max, p.global_position.y)
	Input.action_release(&"mc_forward")
	return [p, y_max]

func test_step_up_low() -> void:
	var r := await _walk_to_step(0.5)
	var p: McPlayer = r[0]
	print("[W2-03] 0.5 台阶实测 y_max=%.4f x=%.4f" % [r[1], p.global_position.x])
	assert_gt(r[1], 0.49, "0.5 台阶：60 tick 内 y ≥ 顶 − 0.01")
	assert_gt(p.global_position.x, 6.3, "0.5 台阶：x 越过墙面")

func test_step_up_high() -> void:
	var r := await _walk_to_step(0.6)
	var p: McPlayer = r[0]
	print("[W2-03] 0.6 台阶实测 y_max=%.4f x=%.4f" % [r[1], p.global_position.x])
	assert_gt(r[1], 0.59, "0.6 台阶：60 tick 内 y ≥ 顶 − 0.01")
	assert_gt(p.global_position.x, 6.3, "0.6 台阶：x 越过墙面")

func test_step_too_high_blocked() -> void:
	var r := await _walk_to_step(0.7)
	var p: McPlayer = r[0]
	print("[W2-03] 0.7 台阶实测 x=%.4f y=%.4f" % [p.global_position.x, p.global_position.y])
	assert_almost_eq(p.global_position.x, 5.699, 0.02, "0.7 台阶：x 挡在墙面 − 半径（±0.02）")
	assert_lt(r[1], 0.05, "0.7 台阶：全程未爬上（y_max ≈ 0）")

func test_sneak_edge_hold_and_release() -> void:
	_fixture_floor(32)
	_fixture_box(Vector3(0, 0, 0), Vector3(8, 1, 1))
	var p := _player(Vector3(4, 1, 0.5))
	Input.action_press(&"mc_sneak")
	Input.action_press(&"mc_forward")
	await _ticks(60)
	print("[W2-03] 潜行边缘实测 x=%.4f y=%.4f pose=%s" % [p.global_position.x, p.global_position.y, p.pose])
	assert_gt(p.global_position.y, 0.99, "60 tick 潜行向外走仍在台上（y 不降）")
	assert_lt(p.global_position.x, 8.45, "钳在边缘（半径 0.3 量级悬出）")
	Input.action_release(&"mc_sneak")
	await _ticks(30)
	print("[W2-03] 松开潜行落地 x=%.4f y=%.4f" % [p.global_position.x, p.global_position.y])
	assert_lt(p.global_position.y, 0.2, "松开潜行 → 走出边缘落地")
	assert_true(p.is_on_floor(), "落地")

func _fall_from(h: float) -> Array:
	_fixture_floor(8)
	var p := _player(Vector3(2, h, 0.5))
	var died_count := [0]
	p.died.connect(func(_pl) -> void: died_count[0] += 1)
	var ticks := 0
	while not p.is_on_floor() and ticks < 120:
		await _ticks(1)
		ticks += 1
	return [p, died_count[0], ticks]

func test_fall_damage_edges() -> void:
	var r3 := await _fall_from(3.0)
	assert_eq((r3[0] as McPlayer).health, 20, "坠 3 格 → 生命 20")
	var r4 := await _fall_from(4.0)
	assert_eq((r4[0] as McPlayer).health, 19, "坠 4 格 → 生命 19")

func test_fall_damage_deadly() -> void:
	var r215 := await _fall_from(21.5)
	assert_eq((r215[0] as McPlayer).health, 1, "坠 21.5 格 → 剩 1 HP")
	var r225 := await _fall_from(22.5)
	assert_eq((r225[0] as McPlayer).health, 0, "坠 22.5 格 → 生命 0")
	assert_eq(r225[1], 1, "坠 22.5 格 → died 发出一次")

func test_gap_sneak_no_stand() -> void:
	_fixture_floor(32)
	_fixture_box(Vector3(8, 1.51, 0), Vector3(12, 3, 1))
	var p := _player(Vector3(4, 0, 0.5))
	Input.action_press(&"mc_sneak")
	Input.action_press(&"mc_forward")
	await _ticks(90)
	Input.action_release(&"mc_forward")
	print("[W2-03] 缝隙实测 x=%.4f pose=%s" % [p.global_position.x, p.pose])
	assert_eq(p.pose, &"sneak", "缝隙内保持潜行")
	assert_gt(p.global_position.x, 9.0, "已潜行进入缝隙")
	p.pose = &"stand"
	await _ticks(1)
	assert_eq(p.pose, &"sneak", "缝隙内 pose = stand 被拒（仍 sneak）")
	Input.action_release(&"mc_sneak")
	Input.action_press(&"mc_back")
	await _ticks(90)
	Input.action_release(&"mc_back")
	print("[W2-03] 离开缝隙 x=%.4f pose=%s" % [p.global_position.x, p.pose])
	assert_lt(p.global_position.x, 7.9, "已离开缝隙")
	assert_eq(p.pose, &"stand", "离开后可站")

func test_look_target_block_reach() -> void:
	_put_column()
	var solid := McBlockState.new()
	solid.def_id = &"test:solid"
	Mc.world.edit(Vector3i(5, 9, 0), solid)
	var p := _player(Vector3(0.6, 8.0, 0.5))
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"block", "4.4 格方块 → block")
	assert_eq(hit.block_pos, Vector3i(5, 9, 0), "block_pos 对上")
	var p2 := _player(Vector3(0.4, 8.0, 0.5))
	var hit2 := p2.look_target()
	assert_eq(hit2.hit_kind, &"none", "4.6 格方块 → none")

func test_look_target_entity_reach() -> void:
	_put_column()
	var p := _player(Vector3(0.5, 8.0, 0.5))
	Mc.entities.spawn(&"mc:item", Vector3(3.65, 9.4, 0.5))
	assert_eq(p.look_target().hit_kind, &"entity", "2.9 格实体 → entity")
	var e1: McEntity = Mc.entities.all()[0]
	Mc.entities._forget(e1)
	e1.free()
	var p2 := _player(Vector3(0.5, 8.0, 0.5))
	Mc.entities.spawn(&"mc:item", Vector3(3.85, 9.4, 0.5))
	assert_eq(p2.look_target().hit_kind, &"none", "3.1 格实体 → none")

func test_look_target_nearest_wins() -> void:
	_put_column()
	var solid := McBlockState.new()
	solid.def_id = &"test:solid"
	Mc.world.edit(Vector3i(4, 9, 0), solid)
	var p := _player(Vector3(1.0, 8.0, 0.5))
	Mc.entities.spawn(&"mc:item", Vector3(3.25, 9.4, 0.5))
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"entity", "方块 3.0 + 实体 2.0 → 取近者 entity")

func test_zero_pack() -> void:
	PhysicsRules.unregister(_rule_handle)
	_rule_handle = 0
	_put_column()
	var solid := McBlockState.new()
	solid.def_id = &"test:solid"
	Mc.world.edit(Vector3i(5, 9, 0), solid)
	var p := _player(Vector3(0.6, 8.0, 0.5))
	assert_eq(p.look_target().hit_kind, &"none", "零包 reach_block = 0 → none")
	_fixture_floor(8)
	var p2 := _player(Vector3(2, 2, 0.5))
	var ticks := 0
	while not p2.is_on_floor() and ticks < 60:
		await _ticks(1)
		ticks += 1
	assert_true(p2.is_on_floor(), "零包 gravity 0.5 缺省下落地")
	assert_eq(p2.health, 20, "坠 2 格（≤ 安全距离缺省 3）不死")

func test_physics_process_perf_us() -> void:
	_fixture_floor(32)
	var p := _player(Vector3(2, 0, 0.5))
	await _ticks(2)
	Input.action_press(&"mc_forward")
	var n := 600
	var t0 := Time.get_ticks_usec()
	for i in range(n):
		p._physics_process(1.0 / 60)
	var us := float(Time.get_ticks_usec() - t0) / float(n)
	Input.action_release(&"mc_forward")
	print("[W2-03] _physics_process 平均 %.1f µs/帧（%d 次）" % [us, n])
	assert_lt(us, 1000.0, "_physics_process 单帧 < 1 ms")
