extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _rule_handle := -1

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({"wander_interval": 4})

func after_each() -> void:
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)

func test_panic() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	e.data["baby"] = false
	var p := FX.make_player(self, Vector3(2.5, 0.1, 4.5))
	e.data["hurt_by"] = p
	var g := Panic.new()
	assert_true(g.controls == McGoal.MOVE, "controls = MOVE")
	e.add_goal(g, 1)
	var d0 := e.global_position.distance_to(p.global_position)
	await FX.push_ticks(self, 10)
	assert_true(e.global_position.distance_to(p.global_position) > d0 + 1.0,
		"远离玩家（%f → %f）" % [d0, e.global_position.distance_to(p.global_position)])
	assert_almost_eq(float(e.data.get(&"speed_mult", 0.0)), 1.5, 0.001, "speed_mult = panic_speed_mult")
	var ai_mv := float(Mc.hooks.get_hook(&"rule").call(&"ai_move_speed_scale", 1.0))
	var expect: float = float(e.def.move_speed) * 1.5 * ai_mv * 20.0
	var hv := Vector3(e.velocity.x, 0, e.velocity.z).length()
	assert_almost_eq(hv, expect, expect * 0.15, "水平速度 = move_speed × speed_mult × ai_move_speed_scale × 20（%f）" % hv)

func test_panic_edge_no_back_and_forth() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(15.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(13.5, 0.1, 8.5))
	e.data["hurt_by"] = p
	e.add_goal(Panic.new(), 1)
	var threat := p.global_position
	var dist_min := e.global_position.distance_to(threat)
	var total := Vector3.ZERO
	var prev_step := Vector3.ZERO
	for i in 20:
		var before := e.global_position
		await FX.push_ticks(self, 1)
		var step := e.global_position - before
		step.y = 0.0
		if step.length() > 0.05 and prev_step.length() > 0.05:
			assert_true(step.dot(prev_step) >= -0.001, "第 %d 刻位移不反向（%s · %s）" % [i, str(step), str(prev_step)])
		if step.length() > 0.05:
			prev_step = step
		total += step
		dist_min = minf(dist_min, e.global_position.distance_to(threat))
	assert_true(dist_min >= 2.0 - 0.35, "到威胁距离不减（最近 %f，起始 2.0）" % dist_min)
	assert_gt(total.length(), 2.0, "20 刻总位移 > 2 格（%f）" % total.length())
	assert_lt(e.global_position.x, 16.0, "未跑出已加载列")

func test_tempt() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(9.5, 0.1, 4.5))
	var g := Tempt.new()
	assert_false(g.can_start(e), "空手 can_start false")
	var wheat := Mc.items.stack(&"minecraft:wheat", 1)
	p.inventory.set_slot(maxi(p.selected_slot, 0), wheat)
	assert_true(g.can_start(e), "手持 wheat can_start 真")
	e.add_goal(g, 3)
	var d0 := e.global_position.distance_to(p.global_position)
	await FX.push_ticks(self, 16)
	var d1 := e.global_position.distance_to(p.global_position)
	assert_true(d1 < d0 - 1.0, "nav_to 玩家（逼近 %f → %f）" % [d0, d1])

func test_random_stroll() -> void:
	var e1 := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	assert_ne(e1, null)
	assert_ne(e2, null)
	if e1 == null or e2 == null:
		return
	var g1 := RandomStroll.new()
	var g2 := RandomStroll.new()
	for pair in [[e1, g1], [e2, g2]]:
		var mob: McEntity = pair[0]
		mob._seq = 0
		mob.rng.seed = 7
		mob.add_goal(pair[1], 5)
	var starts := [0, 0]
	var stopped := [false, false]
	var p0 := [e1.global_position, e2.global_position]
	for round_i in 60:
		await FX.push_ticks(self, 1)
		for i in 2:
			var mob: McEntity = [e1, e2][i]
			if starts[i] == 0 and float(mob.data.get(&"speed_mult", 0.0)) > 0.0:
				starts[i] = Mc.clock.tick_count
			if not is_instance_valid(mob):
				continue
			var slot: Dictionary = mob._selector._slots[0]
			if starts[i] > 0 and not bool(slot.running):
				stopped[i] = true
	assert_true(starts[0] > 0 and starts[0] == starts[1],
		"同种子 start 时刻相同（%s）" % str(starts))
	assert_true(stopped[0], "nav_finished → goal stop")
	if stopped[0]:
		assert_true(e1.global_position.distance_to(p0[0]) > 0.5, "到点前实体已移动")

func test_avoid() -> void:
	var threat := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := Avoid.new()
	g.mob_tag = &"hostile"
	assert_true(g.can_start(e), "6 格内敌对 tag → can_start 真")
	e.add_goal(g, 4)
	var d0 := e.global_position.distance_to(threat.global_position)
	threat.set_physics_process(false)
	await FX.push_ticks(self, 10)
	assert_true(e.global_position.distance_to(threat.global_position) > d0 + 1.0, "远离威胁")
	g.mob_tag = &"passive"
	assert_false(g.can_start(e), "tag 不匹配 → false")

func test_swim() -> void:
	FX.put_water(Vector3i(3, 0, 3))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.6, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := Swim.new()
	e.data["target"] = FX.make_player(self, Vector3(7.5, 0.1, 4.5))
	assert_true(g.can_start(e), "水中 can_start 真")
	g.start(e)
	g.tick(e)
	var w: Vector3 = e.data.get("wish3d")
	assert_true(w.length() > 0.9, "wish3d 单位向量朝目标")
	var to_t: Vector3 = (e.data["target"].global_position - e.global_position).normalized()
	assert_true(w.dot(to_t) > 0.9, "方向 ≈ 眼→目标")

func test_float() -> void:
	FX.put_water(Vector3i(3, 0, 3))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.6, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := FloatGoal.new()
	assert_true(g.controls == McGoal.JUMP, "controls = JUMP")
	assert_true(g.can_start(e), "脚格流体 can_start 真")
	g.tick(e)
	assert_almost_eq(float(e.data.get("wish_y", 0.0)), 0.15, 0.001, "wish_y == 0.15")
	g.stop(e)
	assert_false(e.data.has("wish_y"), "stop 清 wish_y")
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 10.5))
	if e2 != null:
		assert_false(g.can_start(e2), "干地 can_start false")

func test_fly() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	e.def = e.def.duplicate()
	e.def.physics_kind = &"flyer"
	var g := Fly.new()
	e.data["target"] = FX.make_player(self, Vector3(7.5, 0.1, 4.5))
	assert_true(g.can_start(e), "flyer can_start 真")
	g.start(e)
	g.tick(e)
	var w: Vector3 = e.data.get("wish3d")
	assert_true(w.length() > 0.9, "wish3d 非零")
	assert_ne(w.y, 0.0, "y 分量 ≠ 0（环绕高度项）")

func test_water_avoiding() -> void:
	FX.put_water(Vector3i(3, 0, 3))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 10.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := WaterAvoidingRandomStroll.new()
	var hit_fluid := false
	for i in 20:
		e.rng.seed = 11 + i
		if g._is_fluid(g._pick(e)):
			hit_fluid = true
	assert_false(hit_fluid, "20 次抽签无流体落点")

func test_stubs() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	assert_false(Climb.new().can_start(e), "Climb stub 恒 false")
	assert_false(RestrictSun.new().can_start(e), "RestrictSun stub 恒 false")
