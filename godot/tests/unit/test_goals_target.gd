extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

var _rule_handle := -1
var _hurt_got: Array = []

func _on_hurt(ent: McEntity, amount: float, attacker: Variant) -> void:
	_hurt_got.append([ent, amount, attacker])

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({"spider_hostile_sky_light": 11})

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
	for c in get_children():
		if c is McPlayer or c is StaticBody3D:
			c.free()

func _mob(pos: Vector3) -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", pos)
	assert_ne(e, null)
	return e

func test_nearest_basic() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5))
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	var g := NearestAttackableTarget.new()
	assert_eq(g.controls, 0, "controls == 0（目标类）")
	assert_true(g.is_target_goal, "is_target_goal == true")
	assert_true(g.can_start(e), "can_start 真")
	g.start(e)
	assert_eq(e.target(), p, "start → data.target == 玩家（target()）")
	g.stop(e)
	assert_null(e.target(), "stop → 清目标")

func test_nearest_darkness() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5))
	if e == null:
		return
	FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	var g := NearestAttackableTarget.new()
	g.requires_darkness = true
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 2)
	assert_false(g.can_start(e), "白天（天光 15）can_start false")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 2)
	assert_true(g.can_start(e), "夜 can_start true")

func test_hurt_by() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5))
	if e == null:
		return
	var atk := _mob(Vector3(6.5, 0.1, 4.5))
	if atk == null:
		return
	var g := HurtByTarget.new()
	assert_eq(g.controls, 0, "controls == 0")
	assert_false(g.can_start(e), "无 hurt_by → false")
	e.data["hurt_by"] = atk
	assert_true(g.can_start(e), "hurt_by 存活 → true")
	g.start(e)
	assert_eq(e.target(), atk, "start → data.target == hurt_by")
	assert_true(g.can_continue(e), "存活 can_continue 真")
	atk.damage(999.0, {"kind": &"test"})
	assert_false(g.can_continue(e), "攻击者死 → can_continue false")
	g.stop(e)
	assert_null(e.target(), "stop 清目标")

func test_hurt_event() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5))
	if e == null:
		return
	e.data.erase("armor")
	var atk := _mob(Vector3(6.5, 0.1, 4.5))
	if atk == null:
		return
	var got: Array = []
	_hurt_got = got
	Mc.events.on(&"entity_hurt", _on_hurt)
	e.damage(3.0, {"kind": &"attack", "attacker": atk})
	assert_eq(got.size(), 1, "entity_hurt 发射 1 次")
	if got.size() == 1:
		assert_eq(got[0][0], e, "载荷[0] = 受伤实体")
		assert_almost_eq(float(got[0][1]), 3.0, 0.001, "载荷[1] = 伤害量")
		assert_true(got[0][2] is Dictionary, "载荷[2] = source Dictionary（W8-03 口径）")
		assert_eq(got[0][2].get("attacker"), atk, "source.attacker = 攻击者")
	assert_eq(e.data.get("hurt_by"), atk, "VanillaPack 订阅 → data.hurt_by == 攻击者")
	assert_almost_eq(float(e.health), 17.0, 0.001, "health 20 → 17")
	var e2 := _mob(Vector3(8.5, 0.1, 8.5))
	if e2 != null:
		e2.damage(1.0, {"kind": &"test"})
		assert_false(e2.data.has("hurt_by"), "无攻击者 → 不写 hurt_by")
