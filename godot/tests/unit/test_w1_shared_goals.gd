extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cow.tres",
	"res://packs/vanilla/entities/rabbit.tres",
	"res://packs/vanilla/entities/wolf.tres",
	"res://packs/vanilla/entities/zombie.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/turtle.tres",
]

var _rule_handle := -1
var _spawned: Array = []

func _on_spawned(x: McEntity) -> void:
	if x != null and is_instance_valid(x):
		_spawned.append(x)

func before_each() -> void:
	await PN.setup(self, DEFS)

func after_each() -> void:
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.events.off_all(self)
	_spawned = []
	PN.teardown(self)

func test_a5_panic_expires_and_hurt_by_expires() -> void:
	var p := FX.make_player(self, Vector3(14.5, 0.1, 14.5))
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	assert_ne(cow, null)
	if cow == null:
		return
	var g := Panic.new()
	cow.data["hurt_by"] = p
	g.start(cow)
	assert_gt(g._ticks_left, 0, "恐慌启动 → _ticks_left > 0")
	for i in range(g._ticks_left + 1):
		g.tick(cow)
	assert_false(g.can_continue(cow), "恐慌时限到 → can_continue false")
	assert_false(cow.data.has("hurt_by"), "恐慌结束擦 hurt_by（防无限重入）")
	var now := int(Mc.clock.tick_count)
	var zombie := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	assert_ne(zombie, null)
	if zombie == null:
		return
	zombie.data["hurt_by"] = zombie
	zombie.data["hurt_until"] = now - 1
	var hbt := HurtByTarget.new()
	assert_false(hbt.can_start(zombie), "hurt_until 过期 → can_start false")
	assert_false(zombie.data.has("hurt_by"), "过期路径擦 hurt_by")
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(8.5, 0.1, 8.5))
	assert_ne(wolf, null)
	if wolf == null:
		return
	wolf.data["tamed"] = true
	wolf.data["owner"] = p.get_instance_id()
	wolf.data["hurt_by"] = p
	assert_false(hbt.can_start(wolf), "驯服狼不咬主人 → false")
	assert_false(wolf.data.has("hurt_by"), "咬主人路径擦 hurt_by")

func test_a5b_hurt_by_readers_ignore_freed_attacker() -> void:
	var ghost := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 2.5))
	var zombie := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(6.5, 0.1, 4.5))
	assert_ne(ghost, null, "攻击者实体生成")
	assert_ne(zombie, null, "僵尸生成")
	assert_ne(cow, null, "牛生成")
	if ghost == null or zombie == null or cow == null:
		return
	for e: McEntity in [zombie, cow]:
		e.data["hurt_by"] = ghost
		e.data["hurt_until"] = int(Mc.clock.tick_count) + 400
	Mc.entities._forget(ghost)
	ghost.free()
	for g in [HurtByTarget.new(), PandaGene.new(), BeePollinate.new(),
			ShellUp.new(), FoxBehavior.new(), Panic.new()]:
		var reader := &"_hurt_by" if g.has_method(&"_hurt_by") else &"_attacker"
		if g.has_method(&"_source"):
			reader = &"_source"
		assert_null(g.call(reader, zombie), "%s：攻击者已释放 → 读到 null" % reader)
	await PN.ticks(self, 8)
	assert_null(zombie.target(), "HurtByTarget 轮询 8 刻：已释放的实例不当目标")
	assert_null(cow.target(), "Panic 轮询 8 刻：同上")
	assert_true(cow.damage(999.0, {"kind": &"test"}), "带着已释放 hurt_by 的致死伤害照常结算")
	var beef := 0
	for x in Mc.entities.all():
		if x.def.kind != &"item":
			continue
		var st: Variant = x.data.get("stack")
		if st is Dictionary and String((st as Dictionary).get("item_id", "")) == "minecraft:beef":
			beef += 1
	assert_eq(beef, 1, "带着已释放 hurt_by 死亡仍掉落战利品（牛肉掉落物 1 实体）")

func test_a6_tempt_respects_range_and_speed_mult() -> void:
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	assert_ne(cow, null)
	if cow == null:
		return
	var p := FX.make_player(self, Vector3(15.5, 0.1, 4.5))
	p.inventory.set_slot(maxi(p.selected_slot, 0), Mc.items.stack(&"minecraft:wheat", 1))
	var g := Tempt.new()
	assert_false(g.can_start(cow), "11 格超诱食范围 → false")
	p.teleport(Vector3(13.5, 0.1, 4.5))
	assert_true(g.can_start(cow), "9 格内 → true")
	g.start(cow)
	g.tick(cow)
	var look: Variant = cow.data.get("look_at")
	assert_true(look is Vector3, "tick 写 look_at")
	if look is Vector3:
		assert_true((look as Vector3).distance_to(p.eye_pos()) < 0.5, "look_at ≈ 玩家眼位")
	assert_almost_eq(float(cow.data.get(&"speed_mult", 0.0)), 1.0, 0.001,
			"个体 1.0 → 走 follow_speed_mult 规则")
	g.stop(cow)
	assert_false(cow.data.has("look_at"), "stop 擦 look_at")
	var rh := FX.push_rules({"follow_speed_mult": 1.7})
	g.start(cow)
	assert_almost_eq(float(cow.data.get(&"speed_mult", 0.0)), 1.7, 0.001, "规则 follow_speed_mult 生效")
	g.stop(cow)
	FX.pop_rules(rh)
	var g2 := Tempt.new()
	g2.speed_mult = 2.0
	g2.start(cow)
	assert_almost_eq(float(cow.data.get(&"speed_mult", 0.0)), 2.0, 0.001, "个体 speed_mult 非 1.0 优先")
	g2.stop(cow)

func test_a7_breed_creates_baby_and_sets_cooldown() -> void:
	var now := int(Mc.clock.tick_count)
	var a := Mc.entities.spawn(&"minecraft:cow", Vector3(2.5, 0.1, 4.5))
	var b := Mc.entities.spawn(&"minecraft:cow", Vector3(5.5, 0.1, 4.5))
	assert_ne(a, null)
	assert_ne(b, null)
	if a == null or b == null:
		return
	a.data["love_until"] = now + 600
	b.data["love_until"] = now + 600
	var ga := Breed.new()
	var gb := Breed.new()
	assert_true(ga.can_start(a), "A 扫到 3 格内发情同种")
	assert_true(gb.can_start(b), "B 扫到 mate")
	ga.start(a)
	gb.start(b)
	Mc.events.on(&"entity_spawned", _on_spawned)
	var guard := 0
	var done := false
	while guard < 240 and not done:
		guard += 1
		await PN.ticks(self, 1)
		if ga._mate != null and ga.can_continue(a):
			ga.tick(a)
		if gb._mate != null and gb.can_continue(b):
			gb.tick(b)
		done = int(a.data.get("breed_cd_until", 0)) > int(Mc.clock.tick_count)
	assert_true(done, "≤ 240 tick 繁殖完成（%d tick）" % guard)
	assert_false(a.data.has("love_until"), "A 清 love_until")
	assert_false(b.data.has("love_until"), "B 清 love_until")
	assert_true(bool(a.data.get("persistent", false)), "A persistent true")
	assert_true(bool(b.data.get("persistent", false)), "B persistent true")
	var babies := 0
	var orbs := 0
	for x in _spawned:
		if not is_instance_valid(x):
			continue
		if x.def.id == &"minecraft:cow":
			babies += 1
			assert_true(bool(x.data.get("baby", false)), "幼崽 baby=true")
			assert_gt(int(x.data.get("baby_until", 0)), int(Mc.clock.tick_count), "baby_until 在未来")
			assert_true(bool(x.data.get("persistent", false)), "幼崽 persistent true")
		elif x.def.id == &"mc:xp_orb":
			orbs += 1
			var v := int(x.data.get("value", 0))
			assert_true(v >= 1 and v <= 7, "经验球 value ∈ [1,7]（实测 %d）" % v)
	assert_eq(babies, 1, "产 1 幼崽（实测 %d）" % babies)
	assert_eq(orbs, 1, "产 1 经验球（实测 %d）" % orbs)

func test_a8_follow_owner_and_sit_stops() -> void:
	var p := FX.make_player(self, Vector3(8.5, 0.1, 4.5))
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(0.5, 0.1, 0.5))
	assert_ne(wolf, null)
	if wolf == null:
		return
	_strip_goals(wolf)
	wolf.data["tamed"] = true
	wolf.data["owner"] = p.get_instance_id()
	var g := FollowOwner.new()
	assert_eq(g.controls, McGoal.MOVE | McGoal.LOOK, "controls = MOVE|LOOK")
	assert_false(g.can_start(wolf), "8.9 格 ≤ start_dist → false")
	p.teleport(Vector3(14.5, 0.05, 10.5))
	await PN.ticks(self, 8)
	assert_true(p.is_on_floor(), "玩家已落地")
	assert_gt(wolf.global_position.distance_to(p.global_position), 10.0, "前置：> start_dist")
	assert_true(g.can_start(wolf), "超 start_dist → true")
	g.start(wolf)
	assert_almost_eq(float(wolf.data.get(&"speed_mult", 0.0)), 1.2, 0.001, "start 写个体 speed_mult")
	assert_true(g.can_continue(wolf), "跟随中 can_continue true")
	wolf.data["sitting"] = true
	assert_false(g.can_start(wolf), "坐下 → can_start false")
	assert_false(g.can_continue(wolf), "坐下 → can_continue false")
	wolf.data.erase("sitting")
	var zombie := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 4.5))
	if zombie != null:
		wolf.data["target"] = zombie
		assert_false(g.can_start(wolf), "有战斗目标 → 不跟随")
		assert_false(g.can_continue(wolf), "有战斗目标 → can_continue false")
		wolf.data.erase("target")
	var d0 := wolf.global_position.distance_to(p.global_position)
	assert_gt(d0, 16.0, "前置：距主人 > teleport_dist（实测 %f）" % d0)
	g.tick(wolf)
	var d1 := wolf.global_position.distance_to(p.global_position)
	assert_lt(d1, d0 - 8.0, "超距瞬移到主人身旁（%f → %f）" % [d0, d1])

func _strip_goals(e: McEntity) -> void:
	var goals: Array = []
	for s_v in e._selector._slots:
		goals.append(s_v.get("goal"))
	for ggo in goals:
		e.remove_goal(ggo as McGoal)

func test_leap_repeatable_and_climb_wall() -> void:
	var p := FX.make_player(self, Vector3(7.5, 0.1, 4.5))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	_strip_goals(e)
	e.add_goal(Climb.new(), 9)
	await PN.ticks(self, 6)
	e.data["target"] = p
	var g := LeapAtTarget.new()
	assert_true(g.can_start(e), "3 格 + 在地 + 冷却 0 → true")
	g.start(e)
	assert_false(g.can_start(e), "起跳当刻冷却内 → false")
	var until := int(e.data.get(&"leap_cd_until", 0))
	assert_gt(until, int(Mc.clock.tick_count), "leap_cd_until 写入")
	await PN.ticks(self, 45)
	assert_true(int(Mc.clock.tick_count) >= until, "冷却时钟到期")
	assert_true(e.is_on_floor(), "已落地")
	p.teleport(e.global_position + Vector3(3.0, 0.0, 0.0))
	assert_true(g.can_start(e), "落地后可再扑（不再终生一跳）")
	var stone := Mc.blocks.state(&"minecraft:stone")
	for dz in range(-2, 3):
		assert_true(Mc.world.edit(Vector3i(6, 0, 4 + dz), stone, &"test"), "放墙块")
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(1, 2, 5)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(6.5, 1.0, 4.5)
	add_child(body)
	var spider := Mc.entities.spawn(&"minecraft:spider", Vector3(4.5, 0.1, 4.5))
	assert_ne(spider, null)
	if spider == null:
		return
	_strip_goals(spider)
	spider.data["target"] = p
	var cg := Climb.new()
	spider.add_goal(cg, 1)
	var guard := 0
	while guard < 40 and not spider.is_on_wall():
		spider._wish = Vector3(1, 0, 0)
		guard += 1
		await PN.ticks(self, 1)
	assert_true(spider.is_on_wall(), "蜘蛛贴墙（%d tick）" % guard)
	assert_true(cg.can_start(spider), "贴墙 + 有目标 → can_start true")
	assert_true(cg.can_continue(spider), "贴墙 can_continue true")
	cg.tick(spider)
	assert_gt(float(spider.data.get("wish_y", 0.0)), 0.0, "tick 写 wish_y > 0（爬墙）")
	cg.stop(spider)
	assert_false(spider.data.has("wish_y"), "stop 擦 wish_y")

func test_amphibious_swim_releases_on_land_and_rabbit_carrot_no_avoid() -> void:
	var t := Mc.entities.spawn(&"minecraft:turtle", Vector3(12.5, 0.1, 12.5))
	assert_ne(t, null)
	if t == null:
		return
	var swim_slot: Dictionary = {}
	for s_v in t._selector._slots:
		var s: Dictionary = s_v
		if (s.get("goal") as McGoal) is Swim:
			swim_slot = s
	assert_false(swim_slot.is_empty(), "海龟 def 挂 Swim")
	if swim_slot.is_empty():
		return
	var swim := swim_slot.get("goal") as Swim
	assert_true(bool(swim.get("amphibious")), "amphibious true")
	await PN.ticks(self, 4)
	assert_true(bool(swim_slot.get("running", false)), "两栖 Swim 岸上仍运行（_dry 归零保活）")
	assert_false(t.data.has("wish3d"), "离水释放游动意图（无 wish3d）")
	assert_true(int(t.data.get("_dry", 99)) <= 1, "离水 _dry ≤ 1（免窒息保持）")
	var rabbit := Mc.entities.spawn(&"minecraft:rabbit", Vector3(2.5, 0.1, 2.5))
	assert_ne(rabbit, null)
	if rabbit == null:
		return
	var p := FX.make_player(self, Vector3(5.5, 0.1, 2.5))
	p.inventory.set_slot(maxi(p.selected_slot, 0), Mc.items.stack(&"minecraft:carrot", 1))
	var av := Avoid.new()
	av.mob_tag = &"player"
	assert_null(av._scan(rabbit), "手持胡萝卜 3 格内 → 兔不逃")
	p.inventory.set_slot(maxi(p.selected_slot, 0), Mc.items.stack(&"minecraft:stone", 1))
	assert_eq(av._scan(rabbit), p, "手持非食物 → 兔仍逃")
