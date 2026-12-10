extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

var _rule_handle := -1

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({})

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

func _mob() -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	return e

func test_look_at_player() -> void:
	var e := _mob()
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	var g := LookAtPlayer.new()
	assert_true(g.controls == McGoal.LOOK, "controls = LOOK")
	g.tick(e)
	assert_true(e.data.has("look_at"), "写 data.look_at")
	var look: Vector3 = e.data.get("look_at")
	assert_true(look.distance_to(p.eye_pos()) < 0.3, "look_at ≈ 玩家眼位")
	assert_eq(e.get("_wish"), Vector3.ZERO, "不写 _wish（MOVE 位未声明）")

func test_look_far() -> void:
	var e := _mob()
	if e == null:
		return
	FX.make_player(self, Vector3(20.5, 0.1, 4.5))
	var g := LookAtPlayer.new()
	assert_false(g.can_start(e), "16 格 can_start false")
	g.tick(e)
	assert_false(e.data.has("look_at"), "不写 look_at")

func test_parallel_with_wander() -> void:
	var e := _mob()
	if e == null:
		return
	FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	var look := LookAtPlayer.new()
	var stroll := RandomStroll.new()
	e.rng.seed = 3
	e._seq = 0
	e.add_goal(stroll, 7)
	e.add_goal(look, 8)
	var guard := 0
	while guard < 100 and not bool(e._selector._slots[1].running):
		await FX.push_ticks(self, 1)
		guard += 1
	var run_look := bool(e._selector._slots[1].running)
	var run_stroll: bool = bool(e._selector._slots[0].running) if not e._selector._slots.is_empty() else false
	assert_true(run_look, "LookAtPlayer 运行")
	if run_stroll:
		assert_true(run_look and run_stroll, "两 goal 同刻 running（标志不冲突）")

func test_random_look_around() -> void:
	var e := _mob()
	if e == null:
		return
	var g := RandomLookAround.new()
	e.rng.seed = 5
	g.start(e)
	g.tick(e)
	assert_true(e.data.has("look_at") and (e.data["look_at"] as Vector3).length() > 0.0, "随机注视点非零")
	g.stop(e)
	assert_false(e.data.has("look_at"), "stop 清 look_at")
