extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _VillagerRaid := preload("res://mc_engine/internal/villager_raid.gd")

const VANILLA := "res://packs/vanilla"
const CAT_TAME_TEX := "res://packs/vanilla/textures/entity/cat/tabby_tame_red.png"
const _PILLAGER := &"minecraft:pillager"
const _VILLAGER := &"minecraft:villager"
const _IRON_GOLEM := &"minecraft:iron_golem"
const _CAT := &"minecraft:cat"
const _TRADER := &"minecraft:wandering_trader"

var _rule_handle := -1

func before_each() -> void:
	if Mc.world != null:
		Mc.world._columns.clear()
	assert_true(Mc.packs.load(VANILLA))
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({})

func after_each() -> void:
	if is_inside_tree():
		for c in get_children():
			if c is McPlayer or c is StaticBody3D:
				c.free()
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	_WorldReset.reset_all(self)

func test_all_5_npcs_registered_and_spawn() -> void:
	var specs := {
		&"minecraft:villager": [20.0, Vector2(0.6, 1.95), &"passive"],
		&"minecraft:iron_golem": [100.0, Vector2(1.4, 2.7), &"neutral"],
		&"minecraft:cat": [10.0, Vector2(0.6, 0.7), &"passive"],
		&"minecraft:wandering_trader": [20.0, Vector2(0.6, 1.95), &"passive"],
		&"minecraft:pillager": [24.0, Vector2(0.6, 1.95), &"hostile"],
	}
	for id_v: Variant in specs.keys():
		var id: StringName = id_v
		var spec: Array = specs[id_v]
		assert_true(Mc.entities._defs.has(id), "已注册 %s" % String(id))
		var def_v: Variant = Mc.entities._defs.get(id, null)
		if not (def_v is McEntityDef):
			continue
		var def := def_v as McEntityDef
		assert_eq(def.max_health, spec[0], "%s HP" % String(id))
		assert_eq(def.hitbox, spec[1], "%s hitbox" % String(id))
		if id == _IRON_GOLEM:
			assert_true(def.category == &"neutral" or def.category == &"passive",
				"铁傀儡 category 中性/被动")
		else:
			assert_eq(def.category, spec[2], "%s category" % String(id))
	var spots := {
		&"minecraft:villager": Vector3(2.5, 0.1, 2.5),
		&"minecraft:iron_golem": Vector3(4.5, 0.1, 2.5),
		&"minecraft:cat": Vector3(6.5, 0.1, 2.5),
		&"minecraft:wandering_trader": Vector3(8.5, 0.1, 2.5),
		&"minecraft:pillager": Vector3(10.5, 0.1, 2.5),
	}
	for id_v: Variant in spots.keys():
		var e := Mc.entities.spawn(id_v as StringName, spots[id_v])
		assert_ne(e, null, "可生成 %s" % String(id_v))
	var pl := Mc.entities.spawn(_PILLAGER, Vector3(12.5, 0.1, 2.5))
	if pl != null:
		assert_eq(String(pl.data.get("held_item", "")), "minecraft:crossbow", "掠夺者持弩")

func test_villager_and_wandering_trader_use_entity_trade() -> void:
	var p := _make_player(Vector3(2.5, 0.1, 6.5))
	var v := Mc.entities.spawn(_VILLAGER, Vector3(2.5, 0.1, 4.5))
	assert_ne(v, null)
	if v == null:
		return
	v.data["profession"] = "farmer"
	v.data["level"] = 1
	v.data["trade_uses"] = 0
	v.data["trade_xp"] = 0
	_give(p, &"minecraft:wheat", 100)
	p.selected_slot = 0
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(cb.is_valid(), "use_entity 已注册")
	assert_true(bool(cb.call(p, v, p.inventory.get_slot(0))), "右键村民打开交易屏")
	var stack: Array = Mc.hud._stack
	assert_eq(stack.size(), 1, "交易屏入栈")
	var screen: Control = stack.back()
	assert_eq(screen.screen_id, &"trade", "栈顶 = trade")
	if screen == null:
		return
	screen.set("_player", p)
	assert_eq(screen.offers().size(), 2, "1 级农民 2 条交易")
	assert_true(bool((screen.trade_index(0) as Dictionary)["ok"]), "交易屏选第 1 条成交")
	assert_eq(p.inventory.count_of(&"minecraft:wheat"), 80, "扣 20 小麦")
	assert_eq(p.inventory.count_of(&"minecraft:bread"), 6, "发 6 面包")
	assert_eq(int(v.data["trade_uses"]), 1, "uses 记账")
	assert_eq(int(v.data["trade_xp"]), 2, "xp 记账")
	for i in 4:
		assert_true(bool((screen.trade_index(0) as Dictionary)["ok"]), "第 %d 次成交" % (i + 2))
	assert_eq(p.inventory.count_of(&"minecraft:wheat"), 0, "小麦耗尽")
	assert_eq(int(v.data["trade_xp"]), 10, "5 次 × 2 xp")
	assert_eq(int(v.data["level"]), 2, "升 2 级")
	Mc.hud.close(screen)
	var t := Mc.entities.spawn(_TRADER, Vector3(4.5, 0.1, 4.5))
	assert_ne(t, null)
	if t == null:
		return
	assert_eq(String(t.data.get("profession", "")), "wandering_trader", "流浪商人职业")
	_give(p, &"minecraft:wheat", 5)
	assert_true(bool(cb.call(p, t, p.inventory.get_slot(0))), "右键流浪商人打开交易屏")
	var tscreen: Control = Mc.hud._stack.back()
	assert_eq(tscreen.screen_id, &"trade", "流浪商人栈顶 = trade")
	tscreen.set("_player", p)
	assert_true(bool((tscreen.trade_index(0) as Dictionary)["ok"]), "流浪商人第 1 条成交")
	assert_eq(p.inventory.count_of(&"minecraft:sweet_berries"), 3, "发 3 甜浆果")
	assert_eq(p.inventory.count_of(&"minecraft:wheat"), 0, "扣 5 小麦")
	Mc.hud.close(tscreen)

func test_zombie_villager_golden_apple_cures_into_real_villager() -> void:
	Mc.clock.set_time_of_day(18000)
	var p := _make_player(Vector3(2.5, 0.1, 2.5))
	var zv := Mc.entities.spawn(&"minecraft:zombie_villager", Vector3(4.5, 0.1, 4.5))
	assert_ne(zv, null)
	if zv == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:golden_apple", 1))
	p.selected_slot = 0
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(cb.call(p, zv, p.inventory.get_slot(0))), "金苹果触发治愈")
	assert_true(zv.data.has("curing_until"), "治愈计时写入")
	assert_eq(p.inventory.get_slot(0).count, 0, "金苹果消耗")
	zv.data["curing_until"] = int(Mc.clock.tick_count) + 20
	await FX.push_ticks(self, 30)
	assert_true(bool(zv.data.get("cured", false)), "到期触发治愈标记")
	assert_false(zv.data.has("curing_until"), "治愈后清计时")
	assert_true(is_instance_valid(zv), "原僵尸村民延迟移除")
	var born: McEntity = null
	for e in Mc.entities.all():
		if e != null and e.def != null and e.def.id == _VILLAGER:
			born = e
	assert_ne(born, null, "原地生成真村民")
	if born == null:
		return
	assert_true(bool(born.data.get("persistent", false)), "村民持久化")
	assert_eq(String(born.data.get("profession", "")), "farmer", "转出默认农民")
	assert_eq(int(born.data.get("level", 0)), 1, "转出 1 级")
	await FX.push_ticks(self, 60)
	assert_false(is_instance_valid(zv), "原僵尸村民已移除")

func test_iron_golem_guards_against_hostiles_ignores_creeper_and_iron_ingot_heals() -> void:
	Mc.clock.set_time_of_day(18000)
	var p := _make_player(Vector3(2.5, 0.1, 2.5))
	var golem := Mc.entities.spawn(_IRON_GOLEM, Vector3(4.5, 0.1, 4.5))
	assert_ne(golem, null)
	if golem == null:
		return
	var creep := Mc.entities.spawn(&"minecraft:creeper", Vector3(8.5, 0.1, 8.5))
	assert_ne(creep, null)
	_strip_hostile_drive(creep)
	await FX.push_ticks(self, 40)
	assert_null(golem.target(), "不主动锁苦力怕")
	var dmg_cb := Mc.hooks.get_hook(&"damage_amount")
	var zomb := Mc.entities.spawn(&"minecraft:zombie", Vector3(5.7, 0.1, 4.5))
	assert_ne(zomb, null)
	if zomb == null:
		return
	_strip_hostile_drive(zomb)
	dmg_cb.call(zomb, 5.0, {"kind": &"attack", "attacker": golem})
	assert_true(zomb.velocity.y > 0.0, "铁傀儡攻击向上抛飞")
	var dead := false
	var locked := false
	var guard := 0
	while guard < 300 and not dead:
		guard += 1
		await FX.push_ticks(self, 5)
		locked = locked or golem.target() == zomb
		dead = not is_instance_valid(zomb) or zomb.health <= 0.0
	assert_true(locked, "铁傀儡锁定僵尸")
	assert_true(dead, "铁傀儡击杀僵尸（%d tick）" % (guard * 5))
	golem.damage(40.0, {"kind": &"magic"})
	assert_almost_eq(golem.health, 60.0, 0.01, "致伤到 60")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:iron_ingot", 2))
	p.selected_slot = 0
	var use_cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(use_cb.call(p, golem, p.inventory.get_slot(0))), "铁锭回血")
	assert_almost_eq(golem.health, 85.0, 0.01, "回血 25")
	assert_true(bool(use_cb.call(p, golem, p.inventory.get_slot(0))), "再次回血到满")
	assert_almost_eq(golem.health, 100.0, 0.01, "满血 100")
	assert_eq(p.inventory.get_slot(0).count, 0, "两支铁锭消耗")
	assert_false(bool(use_cb.call(p, golem, Mc.items.stack(&"minecraft:iron_ingot", 1))),
		"满血拒绝铁锭")

func test_cat_tame_collar_sit_follow_and_scares_creeper_phantom() -> void:
	var p := _make_player(Vector3(2.5, 0.1, 2.5))
	var cat := Mc.entities.spawn(_CAT, Vector3(4.5, 0.1, 4.5))
	assert_ne(cat, null)
	if cat == null:
		return
	var tame_handle := FX.push_rules({
		"tame_foods": {"minecraft:cat": {"items": ["minecraft:cod"], "chance": 1.0}},
	})
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:cod", 5))
	p.selected_slot = 0
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(cb.call(p, cat, p.inventory.get_slot(0))), "喂鳕鱼驯服")
	assert_true(bool(cat.data.get("tamed", false)), "驯服成功")
	FX.pop_rules(tame_handle)
	p.inventory.set_slot(0, Mc.items.stack(&"", 0))
	await FX.push_ticks(self, 6)
	assert_eq(String(cat.data.get("texture_path", "")), CAT_TAME_TEX, "驯服切红项圈贴图")
	var empty := Mc.items.stack(&"", 0)
	assert_true(bool(cb.call(p, cat, empty)), "右键坐下")
	assert_true(bool(cat.data.get("sitting", false)), "已坐下")
	var d0 := cat.global_position.distance_to(p.global_position)
	await FX.push_ticks(self, 10)
	assert_almost_eq(cat.global_position.distance_to(p.global_position), d0, 1.0, "坐下停步")
	assert_true(bool(cb.call(p, cat, empty)), "右键起身")
	assert_false(bool(cat.data.get("sitting", false)), "已起身")
	var creep := Mc.entities.spawn(&"minecraft:creeper",
		cat.global_position + Vector3(4.0, 0.1, 3.0))
	assert_ne(creep, null)
	_strip_hostile_drive(creep)
	var scared := false
	var guard := 0
	while guard < 100 and not scared:
		guard += 1
		await FX.push_ticks(self, 2)
		scared = creep.global_position.distance_to(cat.global_position) > 9.0
	assert_true(scared, "苦力怕被真猫吓退（%d tick）" % (guard * 2))
	var ph := Mc.entities.spawn(&"minecraft:phantom",
		cat.global_position + Vector3(4.0, 2.0, 0.0))
	assert_ne(ph, null)
	_strip_hostile_drive(ph)
	var fled := false
	guard = 0
	while guard < 100 and not fled:
		guard += 1
		await FX.push_ticks(self, 2)
		fled = float(ph.data.get(&"speed_mult", 1.0)) > 1.01
	assert_true(fled, "幻翼避险启动（%d tick）" % (guard * 2))

func test_raid_waves_spawn_real_pillagers() -> void:
	var raid := _VillagerRaid.start_raid(Vector3i(8, 1, 8), 1)
	assert_true(bool(raid["active"]), "袭击启动")
	assert_eq(int(raid["wave_total"]), 3, "共 3 波")
	var raiders: Array = raid["raiders"]
	assert_eq(raiders.size(), 4, "首波 4 只")
	var pillagers := 0
	var cross := false
	for r_v: Variant in raiders:
		var r := r_v as McEntity
		if r == null or r.def == null:
			continue
		if r.def.id == _PILLAGER:
			pillagers += 1
			if String(r.data.get("held_item", "")) == "minecraft:crossbow":
				cross = true
	assert_eq(pillagers, 3, "首波 3 掠夺者")
	assert_true(cross, "掠夺者持弩")
	for r_v: Variant in raiders:
		var r2 := r_v as McEntity
		if r2 != null and is_instance_valid(r2):
			r2.despawn(false)

func test_villager_flees_from_zombie_and_pillager() -> void:
	Mc.clock.set_time_of_day(18000)
	var v := Mc.entities.spawn(_VILLAGER, Vector3(4.5, 0.1, 4.5))
	assert_ne(v, null)
	if v == null:
		return
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(5.5, 0.1, 5.5))
	assert_ne(z, null)
	if z == null:
		return
	_strip_hostile_drive(z)
	var d0 := v.global_position.distance_to(z.global_position)
	var fleeing := false
	var moved := false
	var guard := 0
	while guard < 100 and not (fleeing and moved):
		guard += 1
		await FX.push_ticks(self, 2)
		fleeing = fleeing or float(v.data.get(&"speed_mult", 1.0)) > 1.3
		moved = moved or v.global_position.distance_to(z.global_position) > d0 + 1.5
	assert_true(fleeing, "村民避险 speed_mult 1.35")
	assert_true(moved, "村民远离僵尸（%d tick）" % (guard * 2))
	v.despawn(false)
	z.despawn(false)
	await FX.push_ticks(self, 2)
	var v2 := Mc.entities.spawn(_VILLAGER, Vector3(8.5, 0.1, 8.5))
	assert_ne(v2, null)
	if v2 == null:
		return
	var pl := Mc.entities.spawn(_PILLAGER, Vector3(6.5, 0.1, 8.5))
	assert_ne(pl, null)
	if pl == null:
		return
	_strip_hostile_drive(pl)
	var d02 := v2.global_position.distance_to(pl.global_position)
	var fled := false
	guard = 0
	while guard < 100 and not fled:
		guard += 1
		await FX.push_ticks(self, 2)
		fled = float(v2.data.get(&"speed_mult", 1.0)) > 1.3 \
			and v2.global_position.distance_to(pl.global_position) > d02 + 1.5
	assert_true(fled, "村民避险远离掠夺者（%d tick）" % (guard * 2))

func test_village_house_spawns_villager_cat_and_golem() -> void:
	var center := Vector3(8.5, 1.5, 8.5)
	Mc.events.emit(&"vanilla:village_house", [Vector3i(8, 1, 8)])
	await FX.push_ticks(self, 2)
	var villagers := _count_around(center, 14.0, _VILLAGER)
	assert_true(villagers >= 2, "刷出 2 村民（%d）" % villagers)
	assert_eq(_count_around(center, 14.0, _CAT), 1, "刷出 1 猫")
	assert_eq(_count_around(center, 14.0, _IRON_GOLEM), 1, "刷出 1 铁傀儡")
	Mc.events.emit(&"vanilla:village_house", [Vector3i(8, 1, 8)])
	await FX.push_ticks(self, 2)
	assert_true(_count_around(center, 14.0, _VILLAGER) >= 2, "不重复刷村民")
	assert_eq(_count_around(center, 14.0, _CAT), 1, "不重复刷猫")
	assert_eq(_count_around(center, 14.0, _IRON_GOLEM), 1, "不重复刷铁傀儡")

func _make_player(pos: Vector3) -> McPlayer:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.position = pos
	Mc.game.player = p
	return p

func _give(p: McPlayer, id: StringName, n: int) -> void:
	var left := n
	while left > 0:
		var batch := mini(left, 64)
		var put := batch - p.inventory.add(Mc.items.stack(id, batch))
		if put <= 0:
			break
		left -= put

func _count_around(center: Vector3, radius: float, id: StringName) -> int:
	var n := 0
	for e_v in Mc.entities.overlap(center, radius, McEntities.LAYER_ENTITY):
		var e := e_v as McEntity
		if e != null and e.def != null and e.def.id == id:
			n += 1
	return n

func _strip_idle(e: McEntity) -> void:
	for s_v in (e._selector._slots as Array).duplicate():
		var g: McGoal = s_v["goal"] as McGoal
		if g is RandomStroll or g is LookAtPlayer or g is RandomLookAround:
			e.remove_goal(g)

func _strip_hostile_drive(e: McEntity) -> void:
	_strip_idle(e)
	for s_v in (e._selector._slots as Array).duplicate():
		var g: McGoal = s_v["goal"] as McGoal
		var sc: Script = g.get_script()
		if sc == null:
			continue
		var p := sc.resource_path
		if p.ends_with("/nearest_attackable_target.gd") or p.ends_with("/melee_attack.gd") \
				or p.ends_with("/swell.gd") or p.ends_with("/ranged_attack.gd"):
			e.remove_goal(g)
