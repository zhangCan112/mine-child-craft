extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

var _added_attack := false

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)

func after_each() -> void:
	Input.action_release(&"mc_attack")
	if _added_attack:
		InputMap.erase_action(&"mc_attack")
		_added_attack = false
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)

func _slot_of(e: McEntity, g: McGoal) -> Dictionary:
	for s in e._selector._slots:
		if s.goal == g:
			return s
	return {}

func _strip_goals(e: McEntity) -> void:
	var goals: Array = []
	for s in e._selector._slots:
		goals.append(s.goal)
	for g in goals:
		e.remove_goal(g)

func _put_floor_body(center: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = center
	add_child_autofree(body)

func _put_far_column(c: Vector2i, stone: McBlockState) -> void:
	var col = _Column.new(c.x, c.y)
	col.state = _Column._GENERATED
	Mc.world._put_column(c, col)
	Mc.world.fill(Vector3i(c.x * 16, -1, c.y * 16), Vector3i(16, 1, 16), stone)
	_put_floor_body(Vector3(float(c.x) * 16.0 + 8.0, -0.5, float(c.y) * 16.0 + 8.0))

func _put_block(cell: Vector3i, stone: McBlockState) -> void:
	assert_true(Mc.world.edit(cell, stone), "放置石头 %s" % cell)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3.ONE
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(cell) + Vector3(0.5, 0.5, 0.5)
	add_child_autofree(body)

func _ensure_attack_action() -> void:
	if InputMap.has_action(&"mc_attack"):
		return
	var key := InputEventKey.new()
	var bindings: Array[InputEvent] = [key]
	Mc.input.register_action(&"attack", bindings)
	_added_attack = true

func test_random_look_around_finite_no_jitter() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.5, 0.1, 8.5))
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	_strip_goals(e)
	var g := RandomLookAround.new()
	g.chance = 1
	e.add_goal(g, 9)
	var flips := 0
	var prev_dyaw := 0.0
	var prev_yaw: float = e.rotation.y
	var started := false
	var stopped_at := -1
	for i in range(50):
		await FX.push_ticks(self, 1)
		var dyaw := e.rotation.y - prev_yaw
		if absf(dyaw) > 0.05:
			if prev_dyaw != 0.0 and signf(dyaw) != signf(prev_dyaw):
				flips += 1
			prev_dyaw = dyaw
		prev_yaw = e.rotation.y
		var running := bool(_slot_of(e, g).get("running", false))
		if running:
			started = true
			g.chance = 0
		elif started and stopped_at < 0:
			stopped_at = i
	assert_true(started, "chance=1 → 目标立即启动")
	assert_true(stopped_at >= 0 and stopped_at < 50, "50 tick 内目标停止（实测 %d）" % stopped_at)
	assert_lte(flips, 2, "朝向符号翻转 ≤ 2（旧版每 tick 抖动会远超；实测 %d）" % flips)

func test_nav_works_in_negative_and_far_chunks() -> void:
	var stone := Mc.blocks.state(&"minecraft:stone")
	_put_far_column(Vector2i(-2, -2), stone)
	_put_far_column(Vector2i(4, 4), stone)
	var e1 := Mc.entities.spawn(&"minecraft:zombie", Vector3(-24.5, 0.1, -24.5))
	assert_ne(e1, null, "负区块实体生成")
	if e1 == null:
		return
	e1.nav_to(Vector3(-20.5, 0.1, -24.5))
	assert_true(e1._nav._active, "负坐标 nav 激活")
	assert_gt(e1._nav._path.size(), 0, "负坐标路径非空（实测 %d）" % e1._nav._path.size())
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(72.5, 0.1, 72.5))
	assert_ne(e2, null, "远区块实体生成")
	if e2 == null:
		return
	e2.nav_to(Vector3(76.5, 0.1, 72.5))
	assert_true(e2._nav._active, "远区块 nav 激活")
	assert_gt(e2._nav._path.size(), 0, "远区块路径非空（实测 %d）" % e2._nav._path.size())

func test_player_attack_input_hits_and_knocks_back() -> void:
	_ensure_attack_action()
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.0, 0.1, 6.5))
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	_strip_goals(e)
	var p := FX.make_player(self, Vector3(8.0, 0.1, 8.0))
	assert_ne(p, null, "玩家生成")
	if p == null:
		return
	p.rotation = Vector3.ZERO
	Input.action_press(&"mc_attack")
	await FX.push_ticks(self, 1)
	Input.action_release(&"mc_attack")
	await FX.push_ticks(self, 4)
	assert_lt(e.health, 20.0, "mc_attack 命中扣血（health=%f）" % e.health)
	assert_lt(e.global_position.z, 6.3, "击退存活过 _integrate → -Z 位移（z=%f）" % e.global_position.z)

func test_can_see_from_eye_height() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	var stone := Mc.blocks.state(&"minecraft:stone")
	_put_block(Vector3i(6, 0, 8), stone)
	await get_tree().physics_frame
	assert_true(e.can_see(Vector3(9.5, 1.1, 8.5)), "1 格墙：眼高 %f 过墙顶 y=1" % (e.def.hitbox.y * 0.75))
	_put_block(Vector3i(6, 1, 8), stone)
	await get_tree().physics_frame
	assert_false(e.can_see(Vector3(9.5, 1.1, 8.5)), "2 格墙：视线被挡")

func test_projectile_hit_survives_freed_owner() -> void:
	FX.register_paths(["res://packs/vanilla/entities/skeleton.tres"])
	var skel := Mc.entities.spawn(&"minecraft:skeleton", Vector3(8.5, 0.1, 8.5))
	assert_ne(skel, null, "骷髅生成")
	if skel == null:
		return
	var arrow := Mc.entities.spawn(&"minecraft:arrow", Vector3(8.5, 0.6, 8.5),
		{"owner": skel, "damage": 3.0})
	assert_ne(arrow, null, "箭生成")
	if arrow == null:
		return
	Mc.entities._forget(skel)
	skel.free()
	arrow.launch(Vector3(0, -10.0, 0))
	await FX.push_ticks(self, 3)
	assert_true(is_instance_valid(arrow), "owner 已 free → 命中结算不崩溃、箭存活")
	assert_true(bool(arrow.data.get("stuck", false)), "箭钉入地面（stuck）")

func test_freed_attacker_in_damage_source_still_hurts() -> void:
	var ghost := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 2.5))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(ghost, null, "攻击者实体生成")
	assert_ne(e, null, "实体生成")
	if ghost == null or e == null:
		return
	e.data.erase("armor")
	var source: Dictionary = {"kind": &"attack", "attacker": ghost}
	Mc.entities._forget(ghost)
	ghost.free()
	assert_true(e.damage(3.0, source), "source.attacker 已释放 → 伤害照常结算")
	assert_almost_eq(float(e.health), 17.0, 0.001, "扣血 20 → 17")
	assert_false(e.data.has("hurt_by"), "已释放的攻击者不写进 hurt_by")
	assert_gt(int(e.data.get("hurt_until", 0)), int(Mc.clock.tick_count), "hurt_until 照常写入")
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	assert_true(p.damage(3.0, source), "玩家：source.attacker 已释放 → 伤害照常结算")
	assert_almost_eq(float(p.health), 17.0, 0.001, "玩家扣血 20 → 17")
