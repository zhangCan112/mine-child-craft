extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Col := preload("res://mc_engine/internal/chunk_column.gd")

const _PATH_TELEPORT := "res://packs/vanilla/goals/teleport.gd"
const _PATH_MELEE := "res://packs/vanilla/goals/melee_attack.gd"
const _PATH_NAT := "res://packs/vanilla/goals/nearest_attackable_target.gd"
const _PATH_JUMP := "res://packs/vanilla/goals/jump.gd"
const _PATH_FLOAT := "res://packs/vanilla/goals/float.gd"
const _PATH_AVOID := "res://packs/vanilla/goals/avoid.gd"
const _PATH_ZR := "res://packs/vanilla/goals/zombie_reinforce.gd"
const _PATH_HOP := "res://packs/vanilla/goals/slime_hop_attack.gd"
const _PATH_CF := "res://packs/vanilla/goals/creaking_freeze.gd"

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/zombie.tres",
	"res://packs/vanilla/entities/zombie_villager.tres",
	"res://packs/vanilla/entities/husk.tres",
	"res://packs/vanilla/entities/drowned.tres",
	"res://packs/vanilla/entities/skeleton.tres",
	"res://packs/vanilla/entities/stray.tres",
	"res://packs/vanilla/entities/bogged.tres",
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/enderman.tres",
	"res://packs/vanilla/entities/witch.tres",
	"res://packs/vanilla/entities/slime.tres",
	"res://packs/vanilla/entities/slime_medium.tres",
	"res://packs/vanilla/entities/slime_small.tres",
	"res://packs/vanilla/entities/phantom.tres",
	"res://packs/vanilla/entities/creaking.tres",
	"res://packs/vanilla/entities/ocelot.tres",
	"res://packs/vanilla/entities/wolf.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
]

var _rule_handle := -1
var _gunpowder_n: int = 0
var _orb_n: int = 0

func _count_creeper_loot(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		var st: Dictionary = x.data.get("stack", {})
		if StringName(String(st.get("item_id", ""))) == &"minecraft:gunpowder":
			_gunpowder_n += 1
	elif x.def.id == &"mc:xp_orb":
		_orb_n += 1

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

func after_each() -> void:
	if is_inside_tree():
		get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(self)
	Mc.clock.set_time_of_day(6000)
	Mc.game.player = null
	for c in get_children():
		if c is McPlayer or c is StaticBody3D:
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.packs.unload(&"vanilla")

func _goal_of(def: McEntityDef, path: String) -> Variant:
	for entry_v in def.goals:
		var entry: Dictionary = entry_v
		var g: Variant = entry.get("goal")
		if g is McGoal:
			var sc: Script = (g as McGoal).get_script()
			if sc != null and sc.resource_path == path:
				return g
	return null

func _goal_priority(def: McEntityDef, path: String) -> int:
	for entry_v in def.goals:
		var entry: Dictionary = entry_v
		var g: Variant = entry.get("goal")
		if g is McGoal:
			var sc: Script = (g as McGoal).get_script()
			if sc != null and sc.resource_path == path:
				return int(entry.get("priority", 0))
	return 9999

func _aim_at(p: McPlayer, target: Vector3) -> void:
	var dir := target - p.eye_pos()
	p.rotation.y = atan2(-dir.x, -dir.z)
	var cam: Camera3D = p.get("_camera")
	if cam != null:
		cam.rotation.x = asin(dir.y / dir.length())

func _strip_idle_goals(e: McEntity) -> void:
	for s_v in (e._selector._slots as Array).duplicate():
		var g: McGoal = s_v["goal"] as McGoal
		if g is RandomStroll or g is LookAtPlayer or g is RandomLookAround:
			e.remove_goal(g)

func _strip_chase(e: McEntity) -> void:
	_strip_idle_goals(e)
	for s_v in (e._selector._slots as Array).duplicate():
		var g: McGoal = s_v["goal"] as McGoal
		var sc: Script = g.get_script()
		if sc != null and sc.resource_path == _PATH_MELEE:
			e.remove_goal(g)

func _strip_all_goals(e: McEntity) -> void:
	for s_v in (e._selector._slots as Array).duplicate():
		e.remove_goal(s_v["goal"] as McGoal)

func _put_chunk(cx: int, cz: int) -> void:
	var key := Vector2i(cx, cz)
	if Mc.world._columns.has(key):
		return
	var col := _Col.new(cx, cz)
	col.state = _Col._GENERATED
	Mc.world._put_column(key, col)

func _is_fluid_cell(pos: Vector3) -> bool:
	var st := Mc.world.get_block(Vector3i(floori(pos.x), floori(pos.y + 0.1), floori(pos.z)))
	if st == null or st.is_air() or st.def() == null:
		return false
	var d := st.def() as McBlockDef
	return d.is_fluid and d.light_emission == 0

func test_zombie_reinforce_and_ignite() -> void:
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	var a := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	var b := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.0, 0.1, 4.5))
	var foe := Mc.entities.spawn(&"minecraft:husk", Vector3(12.0, 0.1, 8.5))
	assert_ne(a, null)
	assert_ne(b, null)
	assert_ne(foe, null)
	if a == null or b == null or foe == null:
		return
	var zdef: McEntityDef = Mc.entities._defs[&"minecraft:zombie"]
	assert_ne(_goal_of(zdef, _PATH_ZR), null, "僵尸挂 ZombieReinforce")
	a.damage(2.0, {"kind": &"attack", "attacker": foe})
	assert_eq(a.data.get("hurt_by"), foe, "hurt_by 记录攻击者")
	assert_eq(b.data.get("target"), foe, "受击呼唤 16 格内同类无目标僵尸增援")
	var victim := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.0, 0.1, 12.0))
	var victim2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(7.0, 0.1, 12.0))
	assert_ne(victim, null)
	assert_ne(victim2, null)
	if victim == null or victim2 == null:
		return
	a.data["burning"] = true
	victim.damage(2.0, {"kind": &"attack", "attacker": a})
	assert_true(bool(victim.data.get("burning", false)), "着火僵尸近战点燃目标")
	victim2.damage(2.0, {"kind": &"attack", "attacker": foe})
	assert_false(bool(victim2.data.get("burning", false)), "未着火攻击者不点燃")

func test_zombie_drown_convert_husk_and_villager_curing() -> void:
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	FX.put_water(Vector3i(12, 0, 3))
	FX.put_water(Vector3i(12, 1, 3))
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(13.5, 0.1, 4.5))
	assert_ne(z, null)
	if z == null:
		return
	_strip_idle_goals(z)
	z.data["drown_convert_ticks"] = 595
	var converted: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:drowned":
			converted.append(x))
	var guard := 0
	while guard < 12 and converted.is_empty():
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(converted.size() >= 1, "僵尸头浸水 600 刻转溺尸（%d tick）" % guard)
	assert_false(is_instance_valid(z) and z.health > 0.0, "原僵尸已 despawn")
	if converted.size() >= 1:
		assert_eq((converted[0] as McEntity).def.id, &"minecraft:drowned", "生成溺尸")
	var h := Mc.entities.spawn(&"minecraft:husk", Vector3(13.5, 0.1, 4.5))
	assert_ne(h, null)
	if h == null:
		return
	_strip_idle_goals(h)
	h.data["drown_convert_ticks"] = 595
	var zombified: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:zombie":
			zombified.append(x))
	guard = 0
	while guard < 12 and zombified.is_empty():
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(zombified.size() >= 1, "尸壳头浸水 600 刻转僵尸（%d tick）" % guard)
	assert_false(is_instance_valid(h) and h.health > 0.0, "原尸壳已 despawn")
	var zv := Mc.entities.spawn(&"minecraft:zombie_villager", Vector3(4.5, 0.1, 12.0))
	assert_ne(zv, null)
	if zv == null:
		return
	assert_eq(zv.def.spawn_group, Vector2i(1, 1), "僵尸村民单只生成")
	assert_ne(_goal_of(zv.def, _PATH_ZR), null, "僵尸村民挂 ZombieReinforce")
	var now := int(Mc.clock.tick_count)
	zv.data["curing_until"] = now + 20
	await FX.push_ticks(self, 12)
	assert_true(bool(zv.data.get("curing_shiver", false)), "治愈期间颤抖")
	await FX.push_ticks(self, 25)
	assert_true(bool(zv.data.get("cured", false)), "到期触发治愈标记 cured")
	assert_false(zv.data.has("curing_until"), "治愈后清 curing_until")

func test_drowned_burns_daylight_and_bogged_stats() -> void:
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 1)
	var d := Mc.entities.spawn(&"minecraft:drowned", Vector3(4.5, 0.1, 4.5))
	assert_ne(d, null)
	if d == null:
		return
	assert_true(d.def.burns_in_daylight, "溺尸定义日晒燃烧")
	var guard := 0
	while guard < 30 and not bool(d.data.get("burning", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(d.data.get("burning", false)), "白天陆地 burning（%d tick）" % guard)
	await FX.push_ticks(self, 21)
	assert_true(d.health < 20.0, "自燃掉血（%f）" % d.health)
	var dd := _goal_priority(Mc.entities._defs[&"minecraft:drowned"], _PATH_MELEE)
	var ds := _goal_priority(Mc.entities._defs[&"minecraft:drowned"],
		"res://packs/vanilla/goals/swim.gd")
	assert_true(dd < ds, "MeleeAttack 优先级高于 Swim（水战不被压死）")
	var bdef: McEntityDef = Mc.entities._defs[&"minecraft:bogged"]
	assert_eq(bdef.max_health, 16.0, "沼骸 16 HP")
	var ranged: Variant = _goal_of(bdef, "res://packs/vanilla/goals/ranged_attack.gd")
	assert_ne(ranged, null)
	if ranged != null:
		assert_eq(int((ranged as RangedAttack).cooldown), 70, "沼骸射击冷却 70 刻")

func test_skeleton_avoids_wolf_and_convert_in_powder_snow() -> void:
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	for id in [&"minecraft:skeleton", &"minecraft:stray", &"minecraft:bogged"]:
		var def: McEntityDef = Mc.entities._defs[id]
		var av: Variant = _goal_of(def, _PATH_AVOID)
		assert_ne(av, null, "%s 挂 Avoid" % id)
		if av != null:
			assert_eq((av as Avoid).mob_tag, &"minecraft:wolf", "%s 怕狼" % id)
	var sk := Mc.entities.spawn(&"minecraft:skeleton", Vector3(4.5, 0.1, 4.5))
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(6.5, 0.1, 4.5))
	assert_ne(sk, null)
	assert_ne(wolf, null)
	if sk == null or wolf == null:
		return
	_strip_idle_goals(sk)
	_strip_idle_goals(wolf)
	var d0 := sk.global_position.distance_to(wolf.global_position)
	var guard := 0
	while guard < 40 and sk.global_position.distance_to(wolf.global_position) <= d0 + 1.5:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(sk.global_position.distance_to(wolf.global_position) > d0 + 1.5,
		"骷髅逃离狼（%d tick）" % guard)
	var conv := Mc.entities.spawn(&"minecraft:skeleton", Vector3(10.5, 0.1, 10.5))
	assert_ne(conv, null)
	if conv == null:
		return
	_strip_idle_goals(conv)
	var snow := Mc.blocks.state(&"minecraft:powder_snow")
	assert_ne(snow, null, "细雪方块已注册")
	if snow == null:
		return
	for cell in [Vector3i(10, 0, 10), Vector3i(11, 0, 10), Vector3i(10, 0, 11),
			Vector3i(11, 0, 11)]:
		Mc.world.edit(cell, snow, &"pack")
	var strays: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:stray":
			strays.append(x))
	guard = 0
	while guard < 170 and strays.is_empty():
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(strays.size() >= 1, "骷髅细雪 140 刻转流浪者（%d tick）" % guard)
	assert_false(is_instance_valid(conv) and conv.health > 0.0, "原骷髅已 despawn")
	var fresh := Mc.entities.spawn(&"minecraft:stray", Vector3(6.5, 0.1, 12.0))
	assert_ne(fresh, null)
	if fresh != null:
		assert_true(bool(fresh.data.get("freeze_immune", false)), "流浪者免疫细雪冻伤")

func test_creeper_self_blast_no_loot() -> void:
	_gunpowder_n = 0
	_orb_n = 0
	Mc.events.on(&"entity_spawned", _count_creeper_loot)
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	assert_ne(c, null)
	if c == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	var guard := 0
	while guard < 45 and is_instance_valid(c):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_false(is_instance_valid(c), "自爆后 despawn")
	assert_eq(_gunpowder_n, 0, "自爆不掉火药")
	assert_eq(_orb_n, 0, "自爆不掉经验")
	assert_true(p.health <= 0.0, "2 格玩家死亡（%f）" % p.health)

func test_creeper_swell_vec_ocelot_and_fuse_decay() -> void:
	var cdef: McEntityDef = Mc.entities._defs[&"minecraft:creeper"]
	var av: Variant = _goal_of(cdef, _PATH_AVOID)
	assert_ne(av, null, "苦力怕挂 Avoid")
	if av != null:
		assert_eq((av as Avoid).mob_tag, &"minecraft:ocelot", "怕豹猫")
	assert_ne(_goal_of(cdef, _PATH_FLOAT), null, "挂 Float 浮水")
	assert_eq(_goal_priority(cdef, _PATH_AVOID), 0, "Avoid 压过 Swell")
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	assert_ne(c, null)
	if c == null:
		return
	_strip_chase(c)
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	await FX.push_ticks(self, 12)
	var sv: Variant = c.data.get("swell_vec")
	assert_true(sv is Vector3, "鼓胀写 swell_vec")
	if sv is Vector3:
		var v := sv as Vector3
		assert_true(absf(v.x - v.y) > 0.01,
			"非等比挤压拉伸 xz≠y（%f vs %f）" % [v.x, v.y])
	assert_true(float(c.data.get("swell_scale", 0.0)) > 1.0, "swell_scale 兼容保留")
	assert_true(int(c.data.get("fuse", 0)) >= 10, "引信递增")
	p.teleport(Vector3(14.5, 0.1, 4.5))
	await FX.push_ticks(self, 5)
	assert_true(int(c.data.get("fuse", -1)) >= 10, "远离 5 刻引信保留 ≥10")
	await FX.push_ticks(self, 85)
	assert_false(c.data.has("fuse"), "远离 60+ 刻引信归 0 清键")
	assert_false(c.data.has("swell_vec"), "消退后清 swell_vec")

func test_creeper_flint_and_steel_primed() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	assert_ne(c, null)
	if c == null:
		return
	var p := FX.make_player(self, Vector3(14.5, 0.1, 14.5))
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(cb.is_valid(), "use_entity 钩子可用")
	var stack := Mc.items.stack(&"minecraft:flint_and_steel", 1)
	assert_false(bool(cb.call(p, c, Mc.items.stack(&"minecraft:dirt", 1))), "非打火石不引信")
	assert_true(bool(cb.call(p, c, stack)), "打火石引爆苦力怕")
	assert_true(bool(c.data.get("primed", false)), "primed 标记")
	var explosions: Array = []
	Mc.events.on(&"explosion", func(center: Vector3, power: float) -> void:
		explosions.append(center))
	var guard := 0
	while guard < 45 and explosions.is_empty() and is_instance_valid(c):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(explosions.size(), 1, "无目标也按引信自爆（%d tick）" % guard)
	assert_false(is_instance_valid(c), "引爆后 despawn")

func test_spider_retaliates_daytime_and_climbs_and_floats() -> void:
	var sdef: McEntityDef = Mc.entities._defs[&"minecraft:spider"]
	assert_ne(_goal_of(sdef, "res://packs/vanilla/goals/hurt_by_target.gd"), null, "挂 HurtByTarget")
	assert_ne(_goal_of(sdef, "res://packs/vanilla/goals/climb.gd"), null, "挂 Climb")
	assert_ne(_goal_of(sdef, _PATH_FLOAT), null, "挂 Float")
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 1)
	var sp := Mc.entities.spawn(&"minecraft:spider", Vector3(4.5, 0.1, 4.5))
	assert_ne(sp, null)
	if sp == null:
		return
	var p := FX.make_player(self, Vector3(12.0, 0.1, 4.5))
	assert_false(sp.target() == p, "白天未被打不主动锁敌")
	sp.damage(1.0, {"kind": &"attack", "attacker": p})
	var guard := 0
	while guard < 10 and sp.target() != p:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(sp.target(), p, "白天被打反击锁定玩家（%d tick）" % guard)
	var wall := StaticBody3D.new()
	wall.collision_layer = 1
	var wshape := CollisionShape3D.new()
	var wbox := BoxShape3D.new()
	wbox.size = Vector3(0.5, 6, 16)
	wshape.shape = wbox
	wall.add_child(wshape)
	wall.position = Vector3(7.5, 3.0, 8.0)
	add_child(wall)
	await FX.push_ticks(self, 2)
	sp.teleport(Vector3(6.5, 0.1, 10.5))
	_strip_all_goals(sp)
	sp.data["target"] = p
	sp.add_goal(Climb.new(), 1)
	var y0 := sp.global_position.y
	guard = 0
	var climbed := false
	while guard < 40 and not climbed:
		sp._wish = Vector3(1, 0, 0)
		await FX.push_ticks(self, 1)
		guard += 1
		climbed = sp.global_position.y > y0 + 0.3
	assert_true(climbed, "贴墙爬升（%d tick）" % guard)
	p.teleport(Vector3(30.0, 0.1, 30.0))
	FX.put_water(Vector3i(2, 0, 14))
	sp.teleport(Vector3(3.5, 0.1, 15.5))
	sp.add_goal(FloatGoal.new(), 0)
	await FX.push_ticks(self, 6)
	assert_almost_eq(float(sp.data.get("wish_y", -1.0)), 0.15, 0.01, "水中 Float 上浮 wish_y")

func test_enderman_64m_stare_water_damage_and_arrow_dodge() -> void:
	_put_chunk(1, 0)
	_put_chunk(2, 0)
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	assert_ne(grass, null)
	Mc.world.fill(Vector3i(16, -1, 0), Vector3i(32, 1, 16), grass)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(32, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(32.5, -0.5, 8)
	add_child(body)
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	var e := Mc.entities.spawn(&"minecraft:enderman", Vector3(44.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	assert_false(bool(e.data.get("angry", false)), "初始中立")
	_aim_at(p, e.global_position + Vector3(0, e.def.hitbox.y * 0.9, 0))
	var guard := 0
	while guard < 25 and not bool(e.data.get("angry", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(e.data.get("angry", false)), "40 格视线锥对视激怒（%d tick）" % guard)
	assert_eq(e.target(), p, "对视后 target = 玩家")
	assert_true(int(e.data.get("anger_until", 0)) > 0, "记录 anger_until")
	var hp0 := e.health
	var pos0 := e.global_position
	e.damage(4.0, {"kind": &"attack", "attacker": p, "projectile": true})
	assert_eq(e.health, hp0, "弹射物完全免疫（0 伤）")
	assert_true(e.global_position.distance_to(pos0) > 0.5, "中箭随机瞬移躲避")
	e.damage(4.0, {"kind": &"attack", "attacker": p})
	assert_true(e.health < hp0, "近战正常受伤")
	FX.put_water(Vector3i(2, 0, 2))
	var e2 := Mc.entities.spawn(&"minecraft:enderman", Vector3(3.5, 0.1, 3.5))
	assert_ne(e2, null)
	if e2 == null:
		return
	var h0 := e2.health
	var hurt_seen := false
	var moved := false
	var wguard := 0
	while wguard < 30 and not (hurt_seen and moved):
		await FX.push_ticks(self, 1)
		wguard += 1
		if is_instance_valid(e2):
			hurt_seen = hurt_seen or e2.health < h0
			moved = moved or e2.global_position.distance_to(Vector3(3.5, 0.1, 3.5)) > 1.0
	assert_true(hurt_seen, "遇水扣血")
	assert_true(moved, "遇水瞬移逃离")
	if is_instance_valid(e2):
		assert_false(_is_fluid_cell(e2.global_position), "落脚干燥格")

func test_witch_self_drink_tactical_potions_and_magic_resist() -> void:
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	var w := Mc.entities.spawn(&"minecraft:witch", Vector3(4.5, 0.1, 4.5))
	assert_ne(w, null)
	if w == null:
		return
	var hp0 := w.health
	w.damage(4.0, {"kind": &"magic"})
	assert_almost_eq(hp0 - w.health, 0.6, 0.01, "女巫 85% 魔法减伤（4 → 0.6）")
	await FX.push_ticks(self, 11)
	var hp1 := w.health
	w.damage(4.0, {"kind": &"attack"})
	assert_almost_eq(hp1 - w.health, 4.0, 0.01, "物理伤害全额")
	await FX.push_ticks(self, 11)
	w.damage(14.0, {"kind": &"attack"})
	var p := FX.make_player(self, Vector3(18.0, 0.1, 4.5))
	var guard := 0
	while guard < 12 and String(w.data.get("drinking", "")) != "healing":
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(String(w.data.get("drinking", "")), "healing", "血量过半自饮治疗药水")
	assert_almost_eq(w.health, 11.4, 0.2, "治疗回血（%f）" % w.health)
	w.heal(10.0)
	w.data["burning"] = true
	guard = 0
	while guard < 100 and String(w.data.get("drinking", "")) != "fire_resistance":
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(String(w.data.get("drinking", "")), "fire_resistance", "着火自饮抗火药水")
	var has_fr := false
	for ef_v in w.get_effects():
		if StringName(String((ef_v as Dictionary).get("id", ""))) == &"minecraft:fire_resistance":
			has_fr = true
	assert_true(has_fr, "获得 fire_resistance 效果")
	w.despawn(false)
	var w2 := Mc.entities.spawn(&"minecraft:witch", Vector3(2.5, 0.1, 4.5))
	assert_ne(w2, null)
	if w2 == null:
		return
	var p2 := FX.make_player(self, Vector3(12.0, 0.1, 4.5))
	var dmg_seen := false
	var potions: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:splash_potion":
			potions.append({
				"effects": (x.data.get("effects", []) as Array).duplicate(true),
				"damage": float(x.data.get("damage", 0.0)),
				"splash_radius": float(x.data.get("splash_radius", 0.0)),
			}))
	guard = 0
	while guard < 220 and potions.size() < 3:
		await FX.push_ticks(self, 1)
		p2.teleport(Vector3(12.0, 0.1, 4.5))
		guard += 1
		if is_instance_valid(p2) and p2.health < 20.0:
			dmg_seen = true
		if is_instance_valid(p2) and p2.health > 0.0 and p2.health <= 6.0:
			p2.heal(20.0)
	assert_true(potions.size() >= 3, "战术连掷 3 瓶（%d tick，%d 瓶）" % [guard, potions.size()])
	if potions.size() >= 3:
		var p0: Dictionary = potions[0]
		var eff0: Array = p0["effects"]
		assert_true(eff0.size() >= 1 and String((eff0[0] as Dictionary).get("id", "")) == "minecraft:slowness",
			"9.5 格首选迟缓药水")
		assert_almost_eq(float(p0["damage"]), 6.0, 0.01, "药水伤害 6")
		assert_almost_eq(float(p0["splash_radius"]), 1.5, 0.01, "溅射半径 1.5")
		var eff1: Array = (potions[1] as Dictionary)["effects"]
		assert_true(eff1.size() >= 1 and String((eff1[0] as Dictionary).get("id", "")) == "minecraft:poison",
			"迟缓命中后掷剧毒")
		var eff2: Array = (potions[2] as Dictionary)["effects"]
		assert_true(eff2.is_empty(), "迟缓加剧毒已中改掷瞬伤")
	var slowed := false
	for ef_v in p2.get_effects():
		if StringName(String((ef_v as Dictionary).get("id", ""))) == &"minecraft:slowness":
			slowed = true
	assert_true(slowed, "迟缓效果命中玩家")
	assert_true(dmg_seen, "药水命中玩家掉血")

func test_slime_small_targets_and_hop_only() -> void:
	var sdef: McEntityDef = Mc.entities._defs[&"minecraft:slime_small"]
	assert_eq(_goal_of(sdef, _PATH_MELEE), null, "小史莱姆无 MeleeAttack 滑步")
	assert_ne(_goal_of(sdef, _PATH_NAT), null, "小史莱姆挂索敌")
	assert_ne(_goal_of(sdef, _PATH_JUMP), null, "挂跳跃")
	assert_ne(_goal_of(sdef, _PATH_HOP), null, "挂跳咬")
	assert_almost_eq(float(sdef.move_speed), 0.25, 0.001, "小史莱姆移速 0.25")
	assert_almost_eq(float(Mc.entities._defs[&"minecraft:slime"].move_speed), 0.4, 0.001,
		"大史莱姆移速 0.4")
	assert_almost_eq(float(Mc.entities._defs[&"minecraft:slime_medium"].move_speed), 0.3, 0.001,
		"中史莱姆移速 0.3")
	assert_eq(_goal_of(Mc.entities._defs[&"minecraft:slime"], _PATH_MELEE), null,
		"大史莱姆无 MeleeAttack")
	assert_eq(_goal_of(Mc.entities._defs[&"minecraft:slime_medium"], _PATH_MELEE), null,
		"中史莱姆无 MeleeAttack")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	var sm := Mc.entities.spawn(&"minecraft:slime_small", Vector3(2.5, 0.1, 4.5))
	assert_ne(sm, null)
	if sm == null:
		return
	var p := FX.make_player(self, Vector3(8.5, 0.1, 4.5))
	var guard := 0
	while guard < 10 and sm.target() != p:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(sm.target(), p, "小史莱姆索敌锁定玩家（%d tick）" % guard)
	var has_move := false
	for s_v in sm._selector._slots:
		var g: McGoal = s_v["goal"] as McGoal
		if int(g.controls) & McGoal.MOVE != 0:
			has_move = true
	assert_false(has_move, "无 MOVE goal 只靠跳跃不滑步")
	var jumped := false
	guard = 0
	while guard < 45 and not jumped:
		await FX.push_ticks(self, 1)
		guard += 1
		jumped = is_instance_valid(sm) and sm.velocity.y > 0.0
	assert_true(jumped, "朝目标跳跃（%d tick）" % guard)
	var hp0 := p.health
	await FX.push_ticks(self, 30)
	assert_eq(p.health, hp0, "小史莱姆接触 0 伤（%f）" % p.health)

func test_phantom_burns_daylight() -> void:
	var pdef: McEntityDef = Mc.entities._defs[&"minecraft:phantom"]
	assert_true(pdef.burns_in_daylight, "幻翼定义日晒燃烧")
	var av: Variant = _goal_of(pdef, _PATH_AVOID)
	assert_ne(av, null, "挂 Avoid")
	if av != null:
		assert_eq((av as Avoid).mob_tag, &"minecraft:ocelot", "怕豹猫")
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 1)
	var ph := Mc.entities.spawn(&"minecraft:phantom", Vector3(4.5, 3.0, 4.5))
	assert_ne(ph, null)
	if ph == null:
		return
	var guard := 0
	while guard < 30 and not bool(ph.data.get("burning", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(ph.data.get("burning", false)), "白天 burning（%d tick）" % guard)
	await FX.push_ticks(self, 21)
	assert_true(ph.health < 20.0, "自燃掉血（%f）" % ph.health)

func test_creaking_gaze_freeze_and_heart_immunity() -> void:
	var cdef: McEntityDef = Mc.entities._defs[&"minecraft:creaking"]
	assert_eq(_goal_of(cdef, _PATH_TELEPORT), null, "嘎枝无 Teleport")
	assert_ne(_goal_of(cdef, _PATH_CF), null, "挂 CreakingFreeze")
	assert_true(_goal_priority(cdef, _PATH_CF) < _goal_priority(cdef, _PATH_MELEE),
		"冻结优先级高于近战")
	assert_ne(_goal_of(cdef, _PATH_NAT), null, "保留索敌")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 1)
	var e := Mc.entities.spawn(&"minecraft:creaking", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	e.data["heart_pos"] = Vector3i(4, 0, 4)
	var foe := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	assert_ne(foe, null)
	if foe == null:
		return
	e.damage(5.0, {"kind": &"attack", "attacker": foe})
	assert_eq(e.health, 20.0, "绑心免疫直接伤害")
	assert_eq(e.data.get("last_hit_from"), foe.global_position, "记录受击来源")
	e.data.erase("heart_pos")
	e.damage(5.0, {"kind": &"attack", "attacker": foe})
	assert_true(e.health < 20.0, "无 heart_pos 常规可击杀（%f）" % e.health)
	foe.despawn(false)
	var p := FX.make_player(self, Vector3(14.5, 0.1, 4.5))
	var cam: Camera3D = p.get("_camera")
	_aim_at(p, e.global_position + Vector3(0, e.def.hitbox.y * 0.5, 0))
	var guard := 0
	while guard < 20 and not bool(e.data.get("frozen_by_gaze", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(e.data.get("frozen_by_gaze", false)), "夜间被注视冻结（%d tick）" % guard)
	p.rotation.y += PI * 0.5
	if cam != null:
		cam.rotation.x = 0.0
	guard = 0
	while guard < 12 and bool(e.data.get("frozen_by_gaze", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_false(bool(e.data.get("frozen_by_gaze", false)), "移开视线解除冻结恢复追击")
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 15)
	var day_pos := e.global_position
	await FX.push_ticks(self, 20)
	var hmove := Vector2(e.global_position.x - day_pos.x, e.global_position.z - day_pos.z).length()
	assert_true(hmove < 0.05, "白天休眠不追击（水平位移 %f）" % hmove)
