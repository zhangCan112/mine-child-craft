extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/enderman.tres",
	"res://packs/vanilla/entities/witch.tres",
	"res://packs/vanilla/entities/slime.tres",
	"res://packs/vanilla/entities/slime_medium.tres",
	"res://packs/vanilla/entities/slime_small.tres",
	"res://packs/vanilla/entities/phantom.tres",
	"res://packs/vanilla/entities/creaking.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
]

var _explosions: Array = []
var _explosion_edits: int = 0
var _items_spawned: int = 0
var _rule_handle := -1

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	Mc.world._columns.clear()
	for path in DEFS:
		var def: McEntityDef = load(path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({})
	_explosions = []
	_explosion_edits = 0
	_items_spawned = 0
	Mc.events.on(&"explosion", func(center: Vector3, power: float) -> void:
		_explosions.append([center, power]))
	Mc.events.on(&"block_edited", func(_pos: Vector3i, _o, _n, cause: StringName) -> void:
		if cause == &"explosion":
			_explosion_edits += 1)
	Mc.events.on(&"entity_spawned", func(e: McEntity) -> void:
		if e != null and e.def != null and e.def.id == &"mc:item":
			_items_spawned += 1)

func after_each() -> void:
	if is_inside_tree():
		get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(self)
	Mc.clock.set_time_of_day(0)
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	for c in get_children():
		if c is McPlayer:
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

const _DAY_BURNS: Array[StringName] = [&"minecraft:phantom"]

func test_defs() -> void:
	var expect := {
		&"minecraft:creeper": [20.0, 0.25, Vector2(0.6, 1.7), 16.0, &"character"],
		&"minecraft:spider": [16.0, 0.3, Vector2(1.4, 0.9), 16.0, &"character"],
		&"minecraft:enderman": [40.0, 0.3, Vector2(0.6, 2.9), 64.0, &"character"],
		&"minecraft:witch": [26.0, 0.25, Vector2(0.6, 1.95), 16.0, &"character"],
		&"minecraft:slime": [16.0, 0.4, Vector2(2.08, 2.08), 16.0, &"character"],
		&"minecraft:slime_medium": [4.0, 0.3, Vector2(1.04, 1.04), 16.0, &"character"],
		&"minecraft:slime_small": [1.0, 0.25, Vector2(0.52, 0.52), 16.0, &"character"],
		&"minecraft:phantom": [20.0, 0.25, Vector2(0.9, 0.5), 64.0, &"flyer"],
		&"minecraft:creaking": [20.0, 0.25, Vector2(0.9, 2.7), 64.0, &"character"],
		&"minecraft:splash_potion": [1.0, 0.0, Vector2(0.25, 0.25), 16.0, &"ballistic"],
	}
	for id: StringName in expect:
		var def: McEntityDef = Mc.entities._defs[id]
		var row: Array = expect[id]
		assert_eq(def.max_health, row[0], "%s HP" % id)
		assert_eq(def.move_speed, row[1], "%s 移速" % id)
		assert_eq(def.hitbox, row[2], "%s hitbox" % id)
		assert_eq(def.follow_range, row[3], "%s follow_range" % id)
		assert_eq(def.physics_kind, row[4], "%s physics" % id)
		if def.kind == &"mob":
			if _DAY_BURNS.has(id):
				assert_true(def.burns_in_daylight, "%s 日晒" % id)
			else:
				assert_false(def.burns_in_daylight, "%s 不日烧" % id)
			assert_true(def.despawns, "%s 会消失" % id)

func test_creeper_explode() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	assert_ne(c, null)
	if c == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	var t0 := int(Mc.clock.tick_count)
	var guard := 0
	while guard < 45 and is_instance_valid(c):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_false(is_instance_valid(c), "引信满 → despawn（%d tick）" % guard)
	var used := int(Mc.clock.tick_count) - t0
	assert_eq(_explosions.size(), 1, "explosion 事件 1 次（实测 %d）" % _explosions.size())
	if _explosions.size() == 1:
		assert_almost_eq(float(_explosions[0][1]), 3.0, 0.01, "power = creeper_power 3")
		assert_true(used >= 28 and used <= 33, "引信 ≈ 30 tick（实测 %d）" % used)
	assert_true(p.health <= 0.0, "2 格玩家死亡（20 → %f）" % p.health)

func test_creeper_damage_4() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	if c == null:
		return
	var p := FX.make_player(self, Vector3(8.4, 0.1, 4.5))
	await FX.push_ticks(self, 2)
	var center := c.global_position
	Mc.world.explode(center, 3.0, c)
	await FX.push_ticks(self, 2)
	assert_eq(_explosions.size(), 1, "直调 explode → 事件 1 次")
	var taken := 20.0 - p.health
	assert_true(taken > 8.0 and taken < 16.0, "4 格伤害 ≈ 10.9（实测 %f）" % taken)

func test_creeper_destruction() -> void:
	var stone := Mc.blocks.state(&"minecraft:stone")
	var obsidian := Mc.blocks.state(&"minecraft:obsidian")
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	assert_ne(stone, null)
	Mc.world.fill(Vector3i(5, -1, 5), Vector3i(7, 7, 7), stone)
	Mc.world.edit(Vector3i(8, 2, 5), obsidian, &"pack")
	Mc.world.edit(Vector3i(8, 5, 8), bedrock, &"pack")
	await FX.push_ticks(self, 2)
	var before := _explosion_edits
	Mc.world.explode(Vector3(8.5, 2.5, 8.5), 3.0)
	await FX.push_ticks(self, 3)
	assert_eq(_explosions.size(), 1, "直调 explode → 事件 1 次")
	assert_true(_explosion_edits > before + 80,
		"破坏 ≥ 80 格（实测 %d）" % (_explosion_edits - before))
	assert_eq(Mc.world.get_block(Vector3i(8, 2, 5)).def_id, &"minecraft:obsidian", "黑曜石不破坏")
	assert_eq(Mc.world.get_block(Vector3i(8, 5, 8)).def_id, &"minecraft:bedrock", "基岩不破坏")
	assert_true(_items_spawned >= 5 and _items_spawned <= _explosion_edits,
		"掉落 ≈ 1/6 抽签（破坏 %d → 掉落 %d）" % [_explosion_edits, _items_spawned])
	var wall := Mc.blocks.state(&"minecraft:obsidian")
	Mc.world.fill(Vector3i(10, 0, 3), Vector3i(1, 3, 5), wall)
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 5.5))
	var p := FX.make_player(self, Vector3(12.0, 0.1, 5.5))
	var guard := 0
	while guard < 45 and _explosions.size() < 2:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(p.health, 20.0, "黑曜石墙后玩家不伤（20）")

func test_creeper_fuse_resume() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	if c == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	await FX.push_ticks(self, 15)
	assert_true(int(c.data.get("fuse", 0)) >= 13, "引信递增（%d）" % int(c.data.get("fuse", 0)))
	p.teleport(Vector3(16.5, 0.1, 4.5))
	await FX.push_ticks(self, 5)
	var frozen := int(c.data.get("fuse", -1))
	assert_true(frozen >= 10, "移走 → stop 且 fuse 冻结保留（%d）" % frozen)
	p.teleport(Vector3(6.5, 0.1, 4.5))
	var guard := 0
	while guard < 25 and _explosions.size() == 0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(_explosions.size(), 1, "续燃到满 → 炸（再 %d tick）" % guard)
	assert_true(guard <= 18, "从保留值续燃（非从 0）")

func test_spider_leap() -> void:
	var e := Mc.entities.spawn(&"minecraft:spider", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(5.5, 0.1, 4.5))
	e.data["target"] = p
	e.add_goal(Climb.new(), 9)
	var vy_max := 0.0
	var cd_seen := 0
	var horiz := Vector3.ZERO
	var aim := Vector3.ZERO
	for i in range(24):
		await get_tree().physics_frame
		if not is_instance_valid(e):
			break
		if e.velocity.y > vy_max:
			vy_max = e.velocity.y
			horiz = Vector3(e.velocity.x, 0, e.velocity.z)
			aim = (p.global_position - e.global_position).normalized()
		cd_seen = maxi(cd_seen, int(e.data.get(&"leap_cd", 0)))
	assert_true(vy_max > 0.0, "跳扑 launch（velocity.y 峰值 %f）" % vy_max)
	assert_true(cd_seen >= 38 and cd_seen <= 40, "leap_cd ≈ 40（设值当刻即递减，实测峰值 %d）" % cd_seen)
	if horiz.length() > 0.01:
		assert_true(horiz.normalized().dot(aim) > 0.9, "水平分量朝目标")
	var g := LeapAtTarget.new()
	assert_false(g.can_start(e), "冷却内 can_start false")
	var nat := NearestAttackableTarget.new()
	nat.requires_darkness = true
	e.data.erase("target")
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 2)
	assert_false(nat.can_start(e), "白天 requires_darkness → false")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 2)
	assert_true(nat.can_start(e), "夜 → true")

func test_enderman() -> void:
	var e := Mc.entities.spawn(&"minecraft:enderman", Vector3(7.0, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	assert_false(bool(e.data.get("angry", false)), "初始中立")
	var head := e.global_position + Vector3(0, e.def.hitbox.y * 0.9, 0)
	var eye := p.eye_pos()
	var dir := head - eye
	p.rotation.y = atan2(-dir.x, -dir.z)
	var cam: Camera3D = p.get("_camera")
	if cam != null:
		cam.rotation.x = asin(dir.y / dir.length())
	var guard := 0
	e.set_physics_process(false)
	while guard < 14 and not bool(e.data.get("angry", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	e.set_physics_process(true)
	assert_true(bool(e.data.get("angry", false)), "直视 ≤ 10+ tick → angry（%d tick）" % guard)
	assert_eq(e.target(), p, "target() == 玩家")
	var pos0 := e.global_position
	e.damage(1.0, {"kind": &"attack", "attacker": p})
	assert_eq(int(e.data.get("tp_cd", -1)), 0, "被击 → tp_cd = 0")
	await FX.push_ticks(self, 3)
	var d := e.global_position.distance_to(p.global_position)
	assert_true(d <= 16.0 and e.global_position != pos0, "瞬移到 ≤ 16 格（%f）" % d)
	var pos1 := e.global_position
	var cd_prev := int(e.data.get("tp_cd", 0))
	var tp_again := false
	var max_step := 0.0
	for i in range(8):
		await FX.push_ticks(self, 1)
		var cd := int(e.data.get("tp_cd", 0))
		if cd > cd_prev + 1:
			tp_again = true
		cd_prev = cd
		max_step = maxf(max_step, pos1.distance_to(e.global_position))
		pos1 = e.global_position
	assert_false(tp_again, "冷却 40 tick 内不再瞬移（tp_cd 无重置，末值 %d）" % cd_prev)
	assert_true(max_step < 2.0, "期间只有步行（单刻最大位移 %.2f）" % max_step)

func test_witch_potion() -> void:
	var w := Mc.entities.spawn(&"minecraft:witch", Vector3(2.5, 0.1, 4.5))
	assert_ne(w, null)
	if w == null:
		return
	var p := FX.make_player(self, Vector3(12.0, 0.1, 4.5))
	var victim := Mc.entities.spawn(&"minecraft:zombie", Vector3(11.5, 0.1, 5.5))
	if victim != null:
		victim.data.erase("target")
		for s_v in (victim._selector._slots as Array).duplicate():
			victim.remove_goal(s_v["goal"] as McGoal)
	var potions: Array = []
	var guard := 0
	while guard < 200 and potions.size() < 1:
		await FX.push_ticks(self, 1)
		guard += 1
		if is_instance_valid(p) and p.health > 0.0 and p.health <= 4.0:
			p.heal(20.0)
		potions = Mc.entities.all().filter(func(x: McEntity) -> bool:
			return x.def.id == &"minecraft:splash_potion")
	assert_true(potions.size() >= 1, "%d tick 内扔出药水（%d 只）" % [guard, potions.size()])
	guard = 0
	while guard < 60 and p.health >= 20.0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(p.health < 20.0, "药水命中玩家 −6（20 → %f）" % p.health)
	if is_instance_valid(victim):
		assert_true(victim.health < 20.0, "落点 1.5 格内实体也 −6（%f）" % victim.health)

func test_slime() -> void:
	var s := Mc.entities.spawn(&"minecraft:slime", Vector3(4.5, 0.1, 4.5))
	assert_ne(s, null)
	if s == null:
		return
	var p := FX.make_player(self, Vector3(6.0, 0.1, 4.5))
	s.data["target"] = p
	var jumped := false
	var guard := 0
	while guard < 45 and not jumped:
		await FX.push_ticks(self, 1)
		guard += 1
		jumped = is_instance_valid(s) and s.velocity.y > 0.0
	assert_true(jumped, "40 tick 内一跳（velocity.y > 0）")
	s.damage(16.0, {"kind": &"attack"})
	await FX.push_ticks(self, 2)
	var mediums := Mc.entities.all().filter(func(x: McEntity) -> bool:
		return x.def.id == &"minecraft:slime_medium")
	assert_true(mediums.size() >= 2 and mediums.size() <= 4, "分裂 2–4 只中（实测 %d）" % mediums.size())
	if mediums.size() >= 1:
		var m: McEntity = mediums[0]
		m.data["target"] = p
		m.damage(4.0, {"kind": &"attack"})
		for idx in range(1, mediums.size()):
			if is_instance_valid(mediums[idx]):
				(mediums[idx] as McEntity).despawn(false)
		await FX.push_ticks(self, 2)
		var smalls := Mc.entities.all().filter(func(x: McEntity) -> bool:
			return x.def.id == &"minecraft:slime_small")
		assert_true(smalls.size() >= 2 and smalls.size() <= 4, "中 → 小 2–4（实测 %d）" % smalls.size())
		if smalls.size() >= 1:
			var sm: McEntity = smalls[0]
			sm.data["target"] = p
			var hp0 := p.health
			sm.add_goal(Climb.new(), 9)
			await FX.push_ticks(self, 40)
			assert_eq(p.health, hp0, "小史莱姆 mob_attack 0 ⇒ 不伤")
			var before_kill := _count_slimes()
			sm.damage(1.0, {"kind": &"attack"})
			await FX.push_ticks(self, 2)
			assert_eq(_count_slimes(), before_kill - 1, "小 → 无分裂（存活总数只少 1）")
			assert_false(sm.health > 0.0, "小史莱姆已死（hp 0）")

func test_slime_splits_with_freed_hurt_by() -> void:
	var s := Mc.entities.spawn(&"minecraft:slime", Vector3(4.5, 0.1, 4.5))
	var ghost := Mc.entities.spawn(&"minecraft:slime_small", Vector3(6.5, 0.1, 4.5))
	assert_ne(s, null)
	assert_ne(ghost, null, "攻击者实体生成")
	if s == null or ghost == null:
		return
	s.data["hurt_by"] = ghost
	Mc.entities._forget(ghost)
	ghost.free()
	s.damage(16.0, {"kind": &"attack"})
	await FX.push_ticks(self, 2)
	var mediums := Mc.entities.all().filter(func(x: McEntity) -> bool:
		return x.def.id == &"minecraft:slime_medium")
	assert_true(mediums.size() >= 2 and mediums.size() <= 4,
		"带着已释放 hurt_by 死亡仍分裂 2–4 只中（实测 %d）" % mediums.size())

func _count_slimes() -> int:
	return Mc.entities.all().filter(func(x: McEntity) -> bool:
		return x.health > 0.0 and String(x.def.id).begins_with("minecraft:slime")).size()

func test_phantom() -> void:
	var e := Mc.entities.spawn(&"minecraft:phantom", Vector3(4.5, 3.0, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(14.0, 0.1, 4.5))
	await FX.push_ticks(self, 10)
	assert_true(e.global_position.y >= 1.5, "flyer 10 tick 不落地（y = %f）" % e.global_position.y)
	assert_true(bool(e.data.get("diving", false)), "目标 ≤ 12 格 → diving")
	var w: Vector3 = e.data.get("wish3d", Vector3.ZERO)
	assert_true(w.y < 0.0, "wish3d.y < 0（俯冲，%f）" % w.y)
	var ai_mv := float(Mc.hooks.get_hook(&"rule").call(&"ai_move_speed_scale", 1.0))
	var expect := 0.25 * 2.0 * ai_mv
	var speed_per_tick := e.velocity.length() / 20.0
	assert_almost_eq(speed_per_tick, expect, maxf(expect * 0.3, 0.08),
		"速度 ≈ 0.25 × 2.0 × ai_move_speed_scale 格/刻（%f）" % speed_per_tick)
	var guard := 0
	while guard < 60 and p.health >= 20.0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(p.health < 20.0, "俯冲命中玩家（%f）" % p.health)
	assert_false(bool(e.data.get("diving", false)), "命中后 diving 假")
	assert_true(int(e.data.get(&"dive_cd", 0)) > 0, "dive_cd > 0")

func test_creaking() -> void:
	var p := FX.make_player(self, Vector3(8.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"minecraft:creaking", Vector3(2.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	var has_tp := false
	for entry_v in e.def.goals:
		var entry: Dictionary = entry_v
		if entry.get("goal") is Teleport:
			has_tp = true
	assert_false(has_tp, "嘎枝不再挂 Teleport")
	assert_true(e.def.goals.any(func(g_v: Variant) -> bool:
		return (g_v as Dictionary).get("goal") is CreakingFreeze), "挂 CreakingFreeze")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 2)
	var cam: Camera3D = p.get("_camera")
	var tgt := e.global_position + Vector3(0, e.def.hitbox.y * 0.5, 0)
	var dir := tgt - p.eye_pos()
	p.rotation.y = atan2(-dir.x, -dir.z)
	if cam != null:
		cam.rotation.x = asin(dir.y / dir.length())
	var guard := 0
	while guard < 20 and not bool(e.data.get("frozen_by_gaze", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(e.data.get("frozen_by_gaze", false)),
		"夜间被注视 → frozen_by_gaze（%d tick）" % guard)
	var frozen_pos := e.global_position
	await FX.push_ticks(self, 20)
	assert_true(e.global_position.distance_to(frozen_pos) < 0.05, "注视期间完全静止")
	p.rotation.y += PI * 0.5
	if cam != null:
		cam.rotation.x = 0.0
	guard = 0
	var d0 := e.global_position.distance_to(p.global_position)
	while guard < 40 and e.global_position.distance_to(p.global_position) > 3.0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(e.global_position.distance_to(p.global_position) < d0,
		"移开视线后追击（%d tick，距 %.2f）" % [guard, e.global_position.distance_to(p.global_position)])
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 6)
	var day_pos := e.global_position
	await FX.push_ticks(self, 20)
	assert_true(e.global_position.distance_to(day_pos) < 0.05, "白天休眠不追击")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 2)
	e.global_position = p.global_position + Vector3(1.0, 0.1, 0)
	var melee := MeleeAttack.new()
	e.add_goal(melee, 2)
	var hp0 := p.health
	await FX.push_ticks(self, 40)
	assert_true(p.health <= hp0 - 1.0, "近战 −1（%f → %f）" % [hp0, p.health])
