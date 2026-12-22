extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const W8_RULES := {
	"mob_attack": {"minecraft:zombie": 3.0, "minecraft:slime:2": 2.0},
	"mob_attack_speed": {"minecraft:zombie": 1.0},
	"melee_reach_pad": 0.6,
	"ranged_cooldown": 20,
	"arrow_speed": 52.0,
	"arrow_damage": [3.0, 4.0],
	"creeper_trigger_dist": 3.0,
	"creeper_abort_dist": 6.0,
	"creeper_fuse_ticks": 30,
	"creeper_swell_scale": 2.0,
	"creeper_power": 3.0,
	"enderman_teleport_range": 16.0,
	"enderman_teleport_cooldown": 40,
	"spider_leap_dist": 4.0,
	"spider_leap_cooldown": 40,
}

var _rule_handle := -1

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules(W8_RULES)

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

func test_melee() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	e.data["target"] = p
	var g := MeleeAttack.new()
	assert_true(g.controls == (McGoal.MOVE | McGoal.LOOK), "controls = MOVE|LOOK")
	e.add_goal(g, 2)
	var guard := 0
	var d0 := e.global_position.distance_to(p.global_position)
	while guard < 20 and p.health > 17.5:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(p.health <= 17.5, "20 tick 内近战命中（玩家 20 → %f，%d tick）" % [p.health, guard])
	await FX.push_ticks(self, 2)
	p.teleport(Vector3(4.5, 0.1, 4.5))
	assert_almost_eq(p.health, 17.0, 0.001, "玩家 20 → 17（mob_attack[zombie] = 3）")
	assert_true(e.global_position.distance_to(p.global_position) < d0, "实体已逼近玩家")
	e.data.erase("target")
	var far := FX.make_player(self, Vector3(8.5, 0.1, 4.5))
	far.position = Vector3(200.0, 0.1, 4.5)
	e.data["target"] = far
	assert_false(g.can_start(e), "40 格外 can_start false")

func test_ranged() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(0.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(15.5, 0.1, 8.5))
	e.data["target"] = p
	var g := RangedAttack.new()
	g.cooldown = 20
	e.add_goal(g, 2)
	var eye := e.global_position + Vector3(0, e.def.hitbox.y * 0.8, 0)
	var dir_expect := (p.global_position - eye).normalized()
	var arrows: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:arrow":
			arrows.append(x))
	var guard := 0
	var dot_checked := false
	while guard < 70 and (arrows.size() < 2 or not dot_checked):
		await FX.push_ticks(self, 1)
		guard += 1
		if not dot_checked and arrows.size() >= 1:
			var a0 := arrows[0] as McEntity
			if is_instance_valid(a0) and a0.velocity.length() > 1.0 \
					and not bool(a0.data.get("stuck", false)):
				dot_checked = true
				assert_eq(a0.data.get("owner"), e, "箭 data.owner == e")
				assert_true(a0.velocity.normalized().dot(dir_expect) > 0.99,
						"方向 ≈ 眼→目标")
	assert_true(arrows.size() >= 2, "70 tick 内发 ≥ 2 箭（实测 %d）" % arrows.size())
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.5, 0.1, 8.5))
	var p2 := FX.make_player(self, Vector3(2.0, 0.1, 8.5))
	if e2 != null:
		e2.data["target"] = p2
		var g2 := RangedAttack.new()
		g2.cooldown = 20
		e2.add_goal(g2, 2)
		var d_close := e2.global_position.distance_to(p2.global_position)
		await FX.push_ticks(self, 12)
		var d_far := e2.global_position.distance_to(p2.global_position)
		assert_true(d_far > d_close + 1.0, "贴脸 → 实体拉开距离（%f → %f）" % [d_close, d_far])

func test_teleport() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Teleport.new()
	assert_true(g.can_start(e), "can_start 真（冷却 0 + 目标 ≤ range）")
	g.start(e)
	g.tick(e)
	assert_eq(int(e.data.get("tp_cd", 0)), 40, "tp_cd == 40")
	assert_true(e.global_position.distance_to(p.global_position) <= 16.0, "距目标 ≤ range")
	assert_false(g.can_start(e), "冷却内 can_start false")
	for i in 40:
		g.tick(e)
	assert_eq(int(e.data.get("tp_cd", 0)), 0, "40 tick 后冷却走完")

func test_swell() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Swell.new()
	e.add_goal(g, 1)
	await FX.push_ticks(self, 15)
	if is_instance_valid(e):
		assert_true(int(e.data.get("fuse", 0)) >= 13, "引信递增（%d）" % int(e.data.get("fuse", 0)))
		assert_true(float(e.data.get("swell_scale", 1.0)) > 1.4, "swell_scale 增（%f）" % float(e.data.get("swell_scale", 1.0)))
	var guard := 0
	while is_instance_valid(e) and guard < 20:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_false(is_instance_valid(e), "引信满 → despawn（%d tick 内）" % guard)

func test_swell_abort() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Swell.new()
	e.add_goal(g, 1)
	await FX.push_ticks(self, 10)
	assert_true(int(e.data.get("fuse", 0)) > 0, "引信 > 0")
	p.teleport(Vector3(60.0, 0.1, 4.5))
	await FX.push_ticks(self, 5)
	assert_true(int(e.data.get("fuse", -1)) > 0, "stop 后 fuse 冻结保留（%d）" % int(e.data.get("fuse", -1)))

func test_swell_visual_scale_monotonic() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	e.data.erase("baby")
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Swell.new()
	e.add_goal(g, 1)
	await FX.push_ticks(self, 1)
	assert_ne(e._visual, null, "实体有表现根节点（headless 亦建）")
	if e._visual == null:
		return
	var prev := 1.0
	var peak := 1.0
	var nonuniform := false
	for i in 10:
		await FX.push_ticks(self, 1)
		var s: float = e._visual.scale.x
		if absf(e._visual.scale.y - s) > 0.005:
			nonuniform = true
		assert_true(s >= prev - 0.02, "缩放包络不缩（%f → %f）" % [prev, s])
		prev = s
		peak = maxf(peak, s)
	assert_true(nonuniform, "非等比挤压拉伸（xz ≠ y）")
	assert_gt(peak, 1.0, "膨胀期间 visual.scale > 1（峰值 %f）" % peak)
	p.teleport(Vector3(60.0, 0.1, 4.5))
	await FX.push_ticks(self, 5)
	if is_instance_valid(e):
		assert_almost_eq(e._visual.scale.x, 1.0, 0.0001, "中止后根缩放复位 1")

func test_leap() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(5.5, 0.1, 4.5))
	e.data["target"] = p
	var g := LeapAtTarget.new()
	assert_true(g.controls == McGoal.JUMP, "controls = JUMP（只占跳通道，移动归 MeleeAttack）")
	e.add_goal(Climb.new(), 9)
	await FX.push_ticks(self, 3)
	assert_true(e.is_on_floor(), "实体已落地")
	assert_true(g.can_start(e), "can_start 真（≤ 4 格 + 在地 + 冷却 0）")
	g.start(e)
	assert_eq(int(e.data.get(&"leap_cd", 0)), 40, "leap_cd == 40")
	assert_true(e.velocity.y > 0.0, "velocity.y > 0（%f）" % e.velocity.y)
	e._integrate()
	assert_true(e.velocity.y > 0.0, "过 _integrate 后 velocity.y 仍 > 0（%f）" % e.velocity.y)
	var horiz := Vector3(e.velocity.x, 0, e.velocity.z)
	var to_t := (p.global_position - e.global_position).normalized()
	if horiz.length() > 0.01:
		assert_true(horiz.normalized().dot(to_t) > 0.9, "水平分量朝目标")
	assert_false(g.can_start(e), "冷却内 can_start false")

func test_ram() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(8.0, 0.1, 4.5))
	e.data["target"] = p
	var g := Ram.new()
	var rh := FX.push_rules({"ram_charge_ticks": 1})
	assert_true(g.can_start(e), "can_start 真")
	g.start(e)
	g.tick(e)
	assert_true(e.velocity.length() > 0.0 or not e.is_on_floor(), "launch 后 velocity 非零（%f）" % e.velocity.length())
	var dir := e.velocity
	dir.y = 0
	p.teleport(e.global_position + dir.normalized() * 0.5)
	await FX.push_ticks(self, 1)
	p.teleport(e.global_position + dir.normalized() * 0.5)
	g.tick(e)
	assert_eq(int(e.data.get(&"cd_ram", 0)), g.cooldown, "命中后 cd_ram == cooldown")
	assert_false(g.can_start(e), "冷却内 can_start false")
	FX.pop_rules(rh)

func test_split() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := Split.new()
	assert_false(g.can_start(e), "活体 can_start false")
	e.data["size"] = 2
	e.damage(999.0, {"kind": &"test"})
	assert_true(g.can_start(e), "size > 1 且致死 → can_start 真（分裂 spawn 归 VanillaPack）")
	e.data["size"] = 1
	assert_false(g.can_start(e), "size 1 → false")
