extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const TICKS := 20
const RANGE := 4

class CountPanic extends Panic:
	var n_tick: int = 0
	func tick(e: McEntity) -> void:
		n_tick += 1
		super.tick(e)

var _rule_handle := -1

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	var idle_def := McEntityDef.new()
	idle_def.id = &"test:idler"
	idle_def.kind = &"mob"
	idle_def.category = &"passive"
	idle_def.max_health = 10.0
	idle_def.hitbox = Vector2(0.9, 1.4)
	var zdef_v: Variant = Mc.entities._defs.get(&"minecraft:zombie")
	if zdef_v is McEntityDef:
		idle_def.visual = (zdef_v as McEntityDef).visual
	Mc.entities.register(idle_def)
	FX.put_column()
	FX.fill_floor(self)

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

func _spawn_pair(p: McPlayer) -> Array:
	var near := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 8.5))
	var far := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 8.5))
	assert_ne(near, null, "near 僵尸生成")
	assert_ne(far, null, "far 僵尸生成")
	if near == null or far == null:
		return [null, null, null, null]
	var g_near := CountPanic.new()
	var g_far := CountPanic.new()
	near.data["hurt_by"] = p
	far.data["hurt_by"] = p
	near.add_goal(g_near, 1)
	far.add_goal(g_far, 1)
	return [near, far, g_near, g_far]

func test_out_of_range_frozen() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": RANGE})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var pair := _spawn_pair(p)
	var near: McEntity = pair[0]
	var far: McEntity = pair[1]
	var g_near: CountPanic = pair[2]
	var g_far: CountPanic = pair[3]
	var near0: Vector3 = near.global_position
	var far0: Vector3 = far.global_position
	await FX.push_ticks(self, TICKS)
	var d_near := near.global_position.distance_to(near0)
	var d_far := far.global_position.distance_to(far0)
	assert_true(d_near > 0.0, "范围内实体 20 tick 位移 > 0（实测 %.3f）" % d_near)
	assert_gt(g_near.n_tick, 0, "前置：范围内 goal 有 tick（实测 %d）" % g_near.n_tick)
	assert_almost_eq(d_far, 0.0, 0.0001, "范围外实体 20 tick 位移 = 0（冻结在原地）")
	assert_eq(g_far.n_tick, 0, "范围外实体 goal tick 计数不增（实测 %d）" % g_far.n_tick)

func test_range_zero_unlimited() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": 0})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var pair := _spawn_pair(p)
	var near: McEntity = pair[0]
	var far: McEntity = pair[1]
	var near0: Vector3 = near.global_position
	var far0: Vector3 = far.global_position
	await FX.push_ticks(self, TICKS)
	assert_true(near.global_position.distance_to(near0) > 0.0, "range 0：近处实体位移 > 0")
	assert_true(far.global_position.distance_to(far0) > 0.0,
		"range 0：远处实体照常运动（实测位移 %.3f）" % far.global_position.distance_to(far0))

func test_idle_mob_skips_slide_and_still_reacts() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": 0})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"test:idler", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "空闲实体生成")
	if e == null:
		return
	e.add_goal(Climb.new(), 9)
	await FX.push_ticks(self, 5)
	assert_true(e.is_on_floor(), "前置：已落地")
	assert_true(e._idle, "落地静止后 _idle 真（空闲跳步生效）")
	var p0: Vector3 = e.global_position
	await FX.push_ticks(self, 20)
	assert_almost_eq(e.global_position.distance_to(p0), 0.0, 0.0001, "空闲实体 20 tick 位置不变")
	assert_true(e._idle, "20 tick 后仍空闲")
	e.launch(Vector3(2.0, 0.0, 0.0))
	await FX.push_ticks(self, 1)
	assert_false(e._idle, "launch 当刻不再空闲")
	var d1 := e.global_position.distance_to(p0)
	await FX.push_ticks(self, 3)
	assert_gt(d1, 0.05, "launch 后 1 刻内位移 > 0（实测 %.3f）" % d1)
	assert_gt(e.global_position.distance_to(p0), 0.05, "launch 后位移 > 0（实测 %.3f）" % e.global_position.distance_to(p0))
	var top := e.global_position + Vector3(0, 3, 0)
	e.teleport(top)
	await FX.push_ticks(self, 4)
	assert_lt(e.global_position.y, top.y - 0.1, "teleport 悬空后 4 刻内开始下落（实测 y %.3f < %.3f）" % [e.global_position.y, top.y - 0.1])
	await FX.push_ticks(self, 40)
	assert_true(e.is_on_floor(), "重新落地")
	var pair := _spawn_pair(p)
	var z: McEntity = pair[0]
	await FX.push_ticks(self, 10)
	assert_false(z._idle, "行走中的实体不进空闲（Panic 写 wish）")
	Mc.entities._defs.erase(&"test:idler")
	Mc.entities._def_owner.erase(&"test:idler")

func test_idle_mob_does_not_reapply_swing() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": 0})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var reads := {"n": 0}
	var base := Mc.hooks.get_hook(&"rule")
	Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		if name == &"limb_swing_per_block":
			reads["n"] = int(reads["n"]) + 1
		return base.call(name, default) if base.is_valid() else default)
	var e := Mc.entities.spawn(&"test:idler", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "人形空闲实体生成")
	if e == null:
		return
	assert_true(e._visual != null and e._visual.get_meta(&"humanoid", false), "前置：人形模型")
	e.add_goal(Climb.new(), 9)
	await FX.push_ticks(self, 5)
	assert_true(e._swing_init, "首刻已写过姿态")
	reads["n"] = 0
	await FX.push_ticks(self, 20)
	assert_eq(int(reads["n"]), 0, "静止实体 20 刻不重复摆腿（规则读 %d 次）" % int(reads["n"]))
	FX.pop_rules(_rule_handle)
	_rule_handle = FX.push_rules({"entity_tick_range": 1})
	reads["n"] = 0
	await FX.push_ticks(self, 10)
	assert_true(e._frozen, "前置：范围外冻结")
	assert_eq(int(reads["n"]), 0, "冻结实体 10 刻不重写摆腿姿态（规则读 %d 次）" % int(reads["n"]))
	var pair := _spawn_pair(p)
	var z: McEntity = pair[0]
	await FX.push_ticks(self, 5)
	assert_gt(int(reads["n"]), 0, "行走中的实体照常摆腿（规则读 %d 次）" % int(reads["n"]))
	Mc.entities._defs.erase(&"test:idler")
	Mc.entities._def_owner.erase(&"test:idler")
