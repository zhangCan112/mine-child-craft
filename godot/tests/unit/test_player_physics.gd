## test_player_physics.gd — test
## 职责：W2-03 玩家物理用例 —— §9.1 物理行（步速/疾跑/潜行/跳高/坠落/步高/潜行边缘/缝隙起身/触及/零包）+ post_tick 迭代跳高 + 性能
## interface: test_*（GUT）；夹具 physics_rules.gd 内联注册计划 §1.10 物理键原版值
## 依赖: Mc 门面、McPlayer / McInput、physics_rules.gd、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；tick 推进 = await 3 物理帧
extends GutTest

const PhysicsRules := preload("res://tests/unit/fixtures/physics_rules.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const ACTIONS := [&"forward", &"back", &"left", &"right", &"jump", &"sneak", &"sprint"]

var _rule_handle: int = 0


func before_each() -> void:
	_rule_handle = PhysicsRules.register()


func after_each() -> void:
	for a in ACTIONS:
		Input.action_release(&"mc_" + a)
	if Mc.hud != null:
		Mc.hud._close_all()  # 票 W6-02：致命伤用例会开 death 屏（阻断输入）——关栈防泄漏进后续用例
	if _rule_handle != 0:
		PhysicsRules.unregister(_rule_handle)
	_rule_handle = 0
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()


# ---- 夹具 ----

# 大平面：顶面 y = 0，长 len（步速用 800），z ∈ [−1, 1]（玩家 z = 0.5）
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


# 立方箱：min 角 + 尺寸（StaticBody 层 1）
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


# 已 GENERATED 夹具列（0,0）
func _put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


# ---- 契约 4：post_tick 迭代验证跳高（V#9：跳高 = Σ v_k）----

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
	# 步行稳态：v×0.546+0.098 → 0.2159 格/刻 = 4.317 格/s（V#10）
	var w := Vector3.ZERO
	for i in range(200):
		w = motor.post_tick(w, {"wish_world": Vector2(1, 0)}, rules, true)
	assert_almost_eq(w.x * 20, 4.317, 0.02, "步行稳态 = 4.317 格/s")


# ---- 验收 ①：步速 / 疾跑 / 潜行（先 10 tick 加速，再按住前进测 100 tick 位移 / 5 s）----

func _speed_100_ticks(press_sneak := false, press_sprint := false) -> float:
	_fixture_floor(900)
	var p := _player(Vector3(2, 0, 0.5))
	Input.action_press(&"mc_forward")
	if press_sprint:
		Input.action_press(&"mc_sprint")
	if press_sneak:
		Input.action_press(&"mc_sneak")
	await _ticks(10)  # 收敛窗口（离散滤波瞬态 ≈ 1.2 tick）
	var x0: float = p.global_position.x
	await _ticks(100)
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


# ---- 验收 ②：跳高 + 按住跳冷却 10 tick ----

func test_jump_height() -> void:
	_fixture_floor(16)
	var p := _player(Vector3(2, 0, 0.5))
	await _ticks(2)  # 落稳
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
	# 逐物理帧采样 _v.y 的上升沿（起跳刻帧 0 置 0.42，帧 2 末已衰减 < 0.4 → 每 tick 恰 1 沿）；
	# 40 tick 窗口：首跳可能落在 tick 2（按 press 时刻的帧相位），4 跳 = 2/13/24/35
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


# ---- 验收 ③：步高 0.5 / 0.6 上、0.7 不上 ----

func _walk_to_step(h: float) -> Array:
	_fixture_floor(32)
	_fixture_box(Vector3(6, 0, 0), Vector3(2, h, 1))
	var p := _player(Vector3(3, 0, 0.5))
	Input.action_press(&"mc_forward")
	# 行走中逐 tick 记录峰值（步顶只路过 ~14 tick，末态已落回远侧地面）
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


# ---- 验收 ④：潜行不出缘；松开潜行落地 ----

func test_sneak_edge_hold_and_release() -> void:
	_fixture_floor(32)
	_fixture_box(Vector3(0, 0, 0), Vector3(8, 1, 1))  # 高台顶 y = 1，边缘 x = 8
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


# ---- 验收 ⑤：坠落 3 / 4 / 21.5 / 22.5 → 20 / 19 / 1 / 0 ----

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
	# 3 格：恰安全距离 → 20（浮点护栏 −0.001）
	var r3 := await _fall_from(3.0)
	assert_eq((r3[0] as McPlayer).health, 20, "坠 3 格 → 生命 20")
	# 4 格：ceil(4−3) = 1 → 19
	var r4 := await _fall_from(4.0)
	assert_eq((r4[0] as McPlayer).health, 19, "坠 4 格 → 生命 19")


func test_fall_damage_deadly() -> void:
	# 21.5 格：ceil(18.5) = 19 → 剩 1
	var r215 := await _fall_from(21.5)
	assert_eq((r215[0] as McPlayer).health, 1, "坠 21.5 格 → 剩 1 HP")
	# 22.5 格：ceil(19.5) = 20 → 死 + died 信号
	var r225 := await _fall_from(22.5)
	assert_eq((r225[0] as McPlayer).health, 0, "坠 22.5 格 → 生命 0")
	assert_eq(r225[1], 1, "坠 22.5 格 → died 发出一次")


# ---- 验收 ⑥：1.5 高缝隙潜行进入 → 起身被拒；离开后可站 ----

func test_gap_sneak_no_stand() -> void:
	_fixture_floor(32)
	# 缝隙净高 1.51（潜行胶囊 1.5 + safe_margin 间隙；1.8 站姿不可入——偏差记票尾）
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
	await _ticks(1)  # 票 W4-05：pose 校验 setter 顶头当场拒绝（_reconcile_pose 只做形状应用）
	assert_eq(p.pose, &"sneak", "缝隙内 pose = stand 被拒（仍 sneak）")
	Input.action_release(&"mc_sneak")
	Input.action_press(&"mc_back")
	await _ticks(90)
	Input.action_release(&"mc_back")
	print("[W2-03] 离开缝隙 x=%.4f pose=%s" % [p.global_position.x, p.pose])
	assert_lt(p.global_position.x, 7.9, "已离开缝隙")
	assert_eq(p.pose, &"stand", "离开后可站")


# ---- 验收 ⑦：触及两射线取近（方块 4.5 球 / 实体 3.0 圆柱）----

func test_look_target_block_reach() -> void:
	_put_column()
	var solid := McBlockState.new()
	solid.def_id = &"test:solid"  # 未注册 def → DDA 按实心处理
	Mc.world.edit(Vector3i(5, 9, 0), solid)
	# 眼 (0.6, 9.62, 0.5) 看 +x → 命中面 x=5 距 4.4 ≤ 4.5
	var p := _player(Vector3(0.6, 8.0, 0.5))
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"block", "4.4 格方块 → block")
	assert_eq(hit.block_pos, Vector3i(5, 9, 0), "block_pos 对上")
	# 眼 (0.4, 9.62, 0.5) → 命中面距 4.6 > 4.5 → none
	var p2 := _player(Vector3(0.4, 8.0, 0.5))
	var hit2 := p2.look_target()
	assert_eq(hit2.hit_kind, &"none", "4.6 格方块 → none")


func test_look_target_entity_reach() -> void:
	_put_column()
	var p := _player(Vector3(0.5, 8.0, 0.5))
	# 眼 (0.5, 9.62, 0.5)；实体箱半宽 0.25 → 面距 = 中心 − 0.75；2.9 ≤ 3.0 / 3.1 > 3.0
	Mc.entities.spawn(&"mc:item", Vector3(3.65, 9.4, 0.5))
	assert_eq(p.look_target().hit_kind, &"entity", "2.9 格实体 → entity")
	# despawn 走 queue_free 延迟释放，尸体仍会挡射线 → 立即移除
	var e1: McEntity = Mc.entities.all()[0]
	Mc.entities._forget(e1)
	e1.free()
	var p2 := _player(Vector3(0.5, 8.0, 0.5))
	Mc.entities.spawn(&"mc:item", Vector3(3.85, 9.4, 0.5))
	assert_eq(p2.look_target().hit_kind, &"none", "3.1 格实体 → none")


func test_look_target_nearest_wins() -> void:
	_put_column()
	# 眼 (1.0, 9.62, 0.5)：方块面 4.0 距 3.0；实体箱面 3.0 距 2.0（中心 3.25 − 半宽 0.25 − 眼 1.0）→ 取近者 entity
	var solid := McBlockState.new()
	solid.def_id = &"test:solid"
	Mc.world.edit(Vector3i(4, 9, 0), solid)
	var p := _player(Vector3(1.0, 8.0, 0.5))
	Mc.entities.spawn(&"mc:item", Vector3(3.25, 9.4, 0.5))
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"entity", "方块 3.0 + 实体 2.0 → 取近者 entity")


# ---- 验收 ⑧：零包——reach 0 → look_target none；gravity 0.5 缺省落地不死 ----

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


# ---- 实测记录：_physics_process µs（wall_clock 已登记 t2-allow.json）----

func test_physics_process_perf_us() -> void:
	_fixture_floor(32)
	var p := _player(Vector3(2, 0, 0.5))
	await _ticks(2)
	Input.action_press(&"mc_forward")
	var n := 600
	var t0 := Time.get_ticks_usec()  # t2:allow wall_clock
	for i in range(n):
		p._physics_process(1.0 / 60)
	var us := float(Time.get_ticks_usec() - t0) / float(n)  # t2:allow wall_clock
	Input.action_release(&"mc_forward")
	print("[W2-03] _physics_process 平均 %.1f µs/帧（%d 次）" % [us, n])
	assert_lt(us, 1000.0, "_physics_process 单帧 < 1 ms")
