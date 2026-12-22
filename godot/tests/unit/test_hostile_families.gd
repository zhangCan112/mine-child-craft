extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/zombie.tres",
	"res://packs/vanilla/entities/zombie_villager.tres",
	"res://packs/vanilla/entities/husk.tres",
	"res://packs/vanilla/entities/drowned.tres",
	"res://packs/vanilla/entities/skeleton.tres",
	"res://packs/vanilla/entities/stray.tres",
	"res://packs/vanilla/entities/bogged.tres",
	"res://packs/vanilla/entities/arrow.tres",
]

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	for path in DEFS:
		var def: McEntityDef = load(path)
		Mc.entities._defs[def.id] = def
	FX.put_column()
	FX.fill_floor(self)
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)

func after_each() -> void:
	if is_inside_tree():
		get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(self)
	Mc.clock.set_time_of_day(0)
	Mc.game.player = null
	for c in get_children():
		if c is McPlayer or c is StaticBody3D:
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func test_defs() -> void:
	var expect := {
		&"minecraft:zombie": [20.0, 0.23, Vector2(0.6, 1.95), 35.0, &"character", true],
		&"minecraft:zombie_villager": [20.0, 0.23, Vector2(0.6, 1.95), 35.0, &"character", true],
		&"minecraft:husk": [20.0, 0.23, Vector2(0.6, 1.95), 35.0, &"character", false],
		&"minecraft:drowned": [20.0, 0.23, Vector2(0.6, 1.95), 35.0, &"character", true],
		&"minecraft:skeleton": [20.0, 0.25, Vector2(0.6, 1.99), 35.0, &"character", true],
		&"minecraft:stray": [20.0, 0.25, Vector2(0.6, 1.99), 35.0, &"character", true],
		&"minecraft:bogged": [16.0, 0.25, Vector2(0.6, 1.99), 35.0, &"character", true],
	}
	for id: StringName in expect:
		var def: McEntityDef = Mc.entities._defs[id]
		var row: Array = expect[id]
		assert_eq(def.max_health, row[0], "%s HP" % id)
		assert_eq(def.move_speed, row[1], "%s 移速" % id)
		assert_eq(def.hitbox, row[2], "%s hitbox" % id)
		assert_eq(def.follow_range, row[3], "%s follow_range" % id)
		assert_eq(def.physics_kind, row[4], "%s physics" % id)
		assert_eq(def.burns_in_daylight, row[5], "%s burns_in_daylight" % id)
		assert_true(def.despawns, "%s 会消失" % id)
		if id == &"minecraft:zombie_villager":
			assert_eq(def.spawn_group, Vector2i(1, 1), "%s 单只生成" % id)
		else:
			assert_eq(def.spawn_group, Vector2i(4, 4), "%s 群 4-4" % id)
		assert_eq(def.category, &"hostile", "%s category hostile" % id)
	var a: McEntityDef = Mc.entities._defs[&"minecraft:arrow"]
	assert_eq(a.kind, &"projectile", "arrow kind projectile")
	assert_eq(a.physics_kind, &"ballistic", "arrow physics ballistic")
	assert_eq(a.hitbox, Vector2(0.5, 0.5), "arrow hitbox")
	assert_eq(a.category, &"misc", "arrow category misc")
	assert_true(a.despawns, "arrow despawns")

func test_zombie_chase() -> void:
	var p := FX.make_player(self, Vector3(10.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(0.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	var guard := 0
	while guard < 6 and e.target() != p:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(e.target(), p, "≤ 4 tick target() == 玩家（%d tick）" % guard)
	guard = 0
	while guard < 80 and e.global_position.distance_to(p.global_position) > 1.5:
		await FX.push_ticks(self, 1)
		guard += 1
	var d := e.global_position.distance_to(p.global_position)
	assert_true(d <= 1.5, "追到 ≤ 1.5 格（%d tick，距 %f）" % [guard, d])
	var drops: Array = []
	var st := {"hp": p.health}
	p.stats_changed.connect(func(_pl: McPlayer) -> void:
		if _pl.health < st["hp"]:
			drops.append(st["hp"] - _pl.health)
		st["hp"] = _pl.health)
	guard = 0
	while guard < 250 and drops.size() < 6:
		await FX.push_ticks(self, 1)
		p.teleport(Vector3(10.5, 0.1, 8.5))
		guard += 1
	assert_true(drops.size() >= 6, "6 次伤害跳变（实测 %d，%d tick）" % [drops.size(), guard])
	var bad := 0
	for dv: Variant in drops:
		if absf(float(dv) - 3.0) > 0.01:
			bad += 1
	assert_eq(bad, 0, "每次 −3（偏差 %d 次）" % bad)

func test_skeleton_keep_dist() -> void:
	var p := FX.make_player(self, Vector3(15.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"minecraft:skeleton", Vector3(0.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	var spawned: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:arrow":
			spawned.append(x))
	var guard := 0
	while guard < 90 and e.global_position.distance_to(p.global_position) > 11.0:
		await FX.push_ticks(self, 1)
		guard += 1
	await FX.push_ticks(self, 2)
	var d := e.global_position.distance_to(p.global_position)
	assert_true(d >= 9.0 and d <= 11.0, "60+ tick 停在 10 ± 1 格（%d tick，距 %f）" % [guard, d])
	guard = 0
	var dot_checked := false
	while guard < 140 and (spawned.size() < 2 or not dot_checked):
		await FX.push_ticks(self, 1)
		p.teleport(Vector3(15.5, 0.1, 8.5))
		guard += 1
		if not dot_checked and spawned.size() >= 1:
			var a0 := spawned[0] as McEntity
			if is_instance_valid(a0) and a0.velocity.length() > 1.0 \
					and not bool(a0.data.get("stuck", false)):
				dot_checked = true
				var eye := e.global_position + Vector3(0, e.def.hitbox.y * 0.85, 0)
				var expect_dir := (p.global_position + Vector3(0, 1.62, 0) - eye).normalized()
				var dv := a0.velocity.normalized().dot(expect_dir)
				assert_true(dv > 0.9962, "箭向夹角 < 5°（dot %f）" % dv)
	assert_true(spawned.size() >= 2, "120+ tick 内 ≥ 2 箭（实测 %d，%d tick）" % [spawned.size(), guard])
	guard = 0
	while guard < 40 and p.health >= 20.0:
		await FX.push_ticks(self, 1)
		guard += 1
	var taken := 20.0 - p.health
	assert_true(taken >= 2.9 and taken <= 4.1, "箭命中伤害 ∈ [3, 4]（实测 %f）" % taken)

func test_arrow_stats() -> void:
	var sk := Mc.entities.spawn(&"minecraft:skeleton", Vector3(0.5, 0.1, 0.5))
	assert_ne(sk, null)
	if sk == null:
		return
	sk._selector = null
	var p := FX.make_player(self, Vector3(10.5, 0.1, 8.5))
	var g := RangedAttack.new()
	var hits := 0
	var total_dmg := 0.0
	for i in range(100):
		var wg := 0
		while wg < 16 and int(p.get("_invuln")) != 0:
			await FX.push_ticks(self, 1)
			wg += 1
		p.teleport(Vector3(10.5, 0.1, 8.5))
		var snap := p.health
		var a := Mc.entities.spawn(&"minecraft:arrow", Vector3(0.5, 1.4, 8.5),
				{"owner": sk, "damage": g._dmg(sk)})
		if a == null:
			continue
		a.launch(Vector3(1, 0, 0) * 52.0)
		var guard := 0
		while guard < 24 and p.health >= snap and is_instance_valid(a):
			await FX.push_ticks(self, 1)
			guard += 1
		if p.health < snap:
			hits += 1
			total_dmg += snap - p.health
			p.heal(20.0 - p.health)
	assert_true(hits >= 95, "100 箭命中率 ≥ 95%%（实测 %d%%）" % hits)
	if hits > 0:
		var mean := total_dmg / float(hits)
		assert_true(mean >= 3.4 and mean <= 3.6, "均伤 ∈ [3.4, 3.6]（实测 %f，%d 中）" % [mean, hits])

func test_arrow_stuck() -> void:
	var wall := StaticBody3D.new()
	wall.collision_layer = 1
	var wshape := CollisionShape3D.new()
	var wbox := BoxShape3D.new()
	wbox.size = Vector3(0.5, 4, 4)
	wshape.shape = wbox
	wall.add_child(wshape)
	wall.position = Vector3(6.5, 1.5, 8.5)
	add_child(wall)
	await FX.push_ticks(self, 2)
	var a := Mc.entities.spawn(&"minecraft:arrow", Vector3(1.5, 1.0, 8.5), {"damage": 3.5})
	assert_ne(a, null)
	if a == null:
		return
	a.launch(Vector3(1, 0, 0) * 52.0)
	var guard := 0
	while guard < 10 and not bool(a.data.get("stuck", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(a.data.get("stuck", false)), "%d tick 卡方块（stuck）" % guard)
	assert_eq(a.velocity, Vector3.ZERO, "velocity == 0")
	a._age = 1199
	await FX.push_ticks(self, 2)
	assert_false(is_instance_valid(a), "1200 tick 后 despawn（_age 白盒加速）")

func test_arrow_life_and_hurt_by() -> void:
	var a := Mc.entities.spawn(&"minecraft:arrow", Vector3(1.5, 8.0, 0.5), {"damage": 3.5})
	assert_ne(a, null)
	if a == null:
		return
	a.launch(Vector3(1, 0, 0) * 52.0)
	a._age = 1198
	await FX.push_ticks(self, 3)
	assert_false(is_instance_valid(a), "空射 1200 tick 后 despawn")
	var sk := Mc.entities.spawn(&"minecraft:skeleton", Vector3(0.5, 0.1, 2.5))
	assert_ne(sk, null)
	if sk == null:
		return
	sk._selector = null
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 2.5))
	assert_ne(z, null)
	if z == null:
		return
	var hurt_times := [0]
	z.hurt.connect(func(_e: McEntity, _amt: float) -> void: hurt_times[0] += 1)
	var b := Mc.entities.spawn(&"minecraft:arrow", Vector3(1.5, 1.4, 2.5),
			{"owner": sk, "damage": 3.5})
	assert_ne(b, null)
	if b == null:
		return
	b.launch(Vector3(1, 0, 0) * 52.0)
	var guard := 0
	while guard < 20 and hurt_times[0] == 0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(hurt_times[0] >= 1, "僵尸 hurt（%d tick）" % guard)
	if is_instance_valid(z):
		assert_true(z.health < 20.0, "僵尸掉血（20 → %f）" % z.health)
		assert_eq(z.data.get("hurt_by"), sk, "data.hurt_by == 骷髅")
		guard = 0
		while guard < 8 and z.target() != sk:
			await FX.push_ticks(self, 1)
			guard += 1
		assert_eq(z.target(), sk, "HurtByTarget 同族触发 → target == 骷髅")

func test_skeleton_melee() -> void:
	var p := FX.make_player(self, Vector3(5.5, 0.1, 4.5))
	var e := Mc.entities.spawn(&"minecraft:skeleton", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var guard := 0
	while guard < 130 and p.health >= 20.0:
		await FX.push_ticks(self, 1)
		guard += 1
	var taken := 20.0 - p.health
	assert_true(taken >= 1.9 and taken <= 2.1, "贴身近战一击 −2（实测 %f，%d tick）" % [taken, guard])

func test_ballistic() -> void:
	var a := Mc.entities.spawn(&"minecraft:arrow", Vector3(0.5, 12.0, 0.5), {"damage": 0.0})
	assert_ne(a, null)
	if a == null:
		return
	a.launch(Vector3(1, 0, 0) * 52.0)
	for i in range(20):
		await FX.push_ticks(self, 1)
	assert_true(is_instance_valid(a), "20 tick 仍在飞")
	if is_instance_valid(a):
		var pos := a.global_position
		assert_true(pos.x >= 45.0 and pos.x <= 48.5, "水平位移 ≈ 46.9（实测 %f）" % pos.x)
		assert_true(pos.y <= 12.0 - 8.0 and pos.y >= 12.0 - 12.0, "下坠 ≈ 10 格（实测 %f）" % (12.0 - pos.y))
		var v := a.velocity / 20.0
		assert_almost_eq(v.x, 2.6 * pow(0.99, 20.0), 0.05, "末速 ≈ 2.6 × 0.99²⁰ 格/刻")

func test_models() -> void:
	var ids := ["zombie", "zombie_villager", "husk", "drowned", "skeleton", "stray", "bogged"]
	for id: String in ids:
		var f := FileAccess.open("res://packs/vanilla/models/geo/%s.json" % id, FileAccess.READ)
		assert_ne(f, null, "geo %s 存在" % id)
		if f == null:
			continue
		var geo_v: Variant = JSON.parse_string(f.get_as_text())
		f.close()
		var geo := geo_v as Dictionary
		var bones := (geo.get("bones", []) as Array).size()
		assert_true(bones >= 6, "%s bones ≥ 6（%d）" % [id, bones])
		var scn := load("res://packs/vanilla/models/%s.tscn" % id) as PackedScene
		assert_ne(scn, null, "%s.tscn 占位可载" % id)
		assert_true(FileAccess.file_exists("res://packs/vanilla/models/anim/%s.json" % id),
				"anim %s.json 存在" % id)
