extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cow.tres",
	"res://packs/vanilla/entities/mooshroom.tres",
	"res://packs/vanilla/entities/pig.tres",
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/chicken.tres",
	"res://packs/vanilla/entities/rabbit.tres",
	"res://packs/vanilla/entities/bat.tres",
	"res://packs/vanilla/entities/wolf.tres",
	"res://packs/vanilla/entities/fox.tres",
	"res://packs/vanilla/entities/llama.tres",
	"res://packs/vanilla/entities/polar_bear.tres",
	"res://packs/vanilla/entities/goat.tres",
	"res://packs/vanilla/entities/panda.tres",
	"res://packs/vanilla/entities/armadillo.tres",
	"res://packs/vanilla/entities/ocelot.tres",
	"res://packs/vanilla/entities/parrot.tres",
	"res://packs/vanilla/entities/horse.tres",
	"res://packs/vanilla/entities/donkey.tres",
	"res://packs/vanilla/entities/frog.tres",
	"res://packs/vanilla/entities/bee.tres",
	"res://packs/vanilla/entities/slime_small.tres",
]

const PANDA_GENES: Array[String] = ["normal", "aggressive", "weak", "playful", "lazy", "worried"]

var _items := {}
var _died_ids := {}

func before_each() -> void:
	_items = {}
	_died_ids = {}
	await PN.setup(self, DEFS)

func after_each() -> void:
	PN.teardown(self)

func _player() -> McPlayer:
	return FX.make_player(self, Vector3(14.5, 0.1, 14.5))

func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		var st: Dictionary = x.data.get("stack", {})
		var key := String(st.get("item_id", ""))
		_items[key] = int(_items.get(key, 0)) + int(st.get("count", 0))

func _on_died(e: McEntity, _cause: StringName) -> void:
	if e == null or e.def == null:
		return
	_died_ids[String(e.def.id)] = int(_died_ids.get(String(e.def.id), 0)) + 1

func _running_goal(e: McEntity, script_path: String, prop := "", val: Variant = null) -> bool:
	if e._selector == null:
		return false
	for s_v in e._selector._slots:
		var s: Dictionary = s_v
		var g: RefCounted = s.get("goal")
		if g == null or not bool(s.get("running", false)):
			continue
		var sc: Script = g.get_script()
		if sc == null or sc.resource_path != script_path:
			continue
		if prop == "":
			return true
		if g.get(prop) == val:
			return true
	return false

func _goal_priority(e: McEntity, script_path: String) -> int:
	if e._selector == null:
		return 9999
	for s_v in e._selector._slots:
		var s: Dictionary = s_v
		var g: RefCounted = s.get("goal")
		var sc: Script = g.get_script() if g != null else null
		if sc == null or sc.resource_path != script_path:
			continue
		return int(s.get("priority", 9999))
	return 9999

func _below_cell(e: McEntity) -> Vector3i:
	var p := e.global_position
	return Vector3i(floori(p.x), floori(p.y) - 1, floori(p.z))

func _strip_goal(e: McEntity, script_path: String) -> void:
	if e._selector == null:
		return
	for s_v in e._selector._slots:
		var s: Dictionary = s_v
		var g: RefCounted = s.get("goal")
		var sc: Script = g.get_script() if g != null else null
		if sc == null or sc.resource_path != script_path:
			continue
		e.remove_goal(g as McGoal)
		return

func _strip_move_goals(e: McEntity) -> void:
	_strip_goal(e, "res://packs/vanilla/goals/random_stroll.gd")
	_strip_goal(e, "res://packs/vanilla/goals/look_at_player.gd")
	_strip_goal(e, "res://packs/vanilla/goals/random_look_around.gd")

func test_sheep_graze_regrows_wool_and_chicken_lays_egg() -> void:
	Mc.events.on(&"entity_spawned", _on_spawned)
	var sheep := Mc.entities.spawn(&"minecraft:sheep", Vector3(4.5, 0.1, 4.5))
	assert_ne(sheep, null)
	if sheep == null:
		return
	sheep.data["sheared"] = true
	for b in sheep.find_children("wool*", "", true, false):
		if b is Node3D:
			(b as Node3D).visible = false
	sheep.data["force_graze"] = true
	var done := false
	var guard := 0
	while guard < 70 and not done:
		guard += 1
		await PN.ticks(self, 1)
		var st := Mc.world.get_block(_below_cell(sheep))
		done = st != null and st.def_id == &"minecraft:dirt"
	assert_true(done, "吃草 40 tick 后脚下草方块 → 泥土（%d tick）" % guard)
	assert_false(sheep.data.has("sheared"), "吃草后 sheared 键消失（长毛）")
	var wool_visible := false
	for b in sheep.find_children("wool*", "", true, false):
		if b is Node3D and (b as Node3D).visible:
			wool_visible = true
	assert_true(wool_visible, "羊毛骨骼重新可见")
	var now := int(Mc.clock.tick_count)
	var ch := Mc.entities.spawn(&"minecraft:chicken", Vector3(8.5, 0.1, 8.5))
	assert_ne(ch, null)
	if ch == null:
		return
	ch.data[&"egg_next_tick"] = now
	guard = 0
	var laid := false
	while guard < 12 and not laid:
		guard += 1
		await PN.ticks(self, 1)
		laid = int(_items.get("minecraft:egg", 0)) >= 1
	assert_true(laid, "到期脚下掉鸡蛋（%d tick）" % guard)
	assert_true(int(ch.data.get(&"egg_next_tick", 0)) > int(Mc.clock.tick_count),
		"egg_next_tick 重置到未来")

func test_rabbit_carrot_tempt_not_scared_and_avoids_wolf() -> void:
	var p := _player()
	p.global_position = Vector3(6.5, 0.1, 6.5)
	var rabbit := Mc.entities.spawn(&"minecraft:rabbit", Vector3(4.5, 0.1, 4.5))
	assert_ne(rabbit, null)
	if rabbit == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:carrot", 1))
	p.selected_slot = 0
	var tempted := false
	var guard := 0
	while guard < 12 and not tempted:
		guard += 1
		await PN.ticks(self, 1)
		tempted = _running_goal(rabbit, "res://packs/vanilla/goals/tempt.gd")
	assert_true(tempted, "拿胡萝卜 → Tempt 运行（%d tick）" % guard)
	await PN.ticks(self, 4)
	assert_false(_running_goal(rabbit, "res://packs/vanilla/goals/panic.gd", "trigger", &"player_near"),
		"拿胡萝卜不被吓跑（Panic player_near 不运行）")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:stone", 0))
	guard = 0
	var scared := false
	while guard < 12 and not scared:
		guard += 1
		await PN.ticks(self, 1)
		scared = _running_goal(rabbit, "res://packs/vanilla/goals/panic.gd", "trigger", &"player_near")
	assert_true(scared, "空手靠近 → Panic(player_near) 运行（%d tick）" % guard)
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:stone", 0))
	p.global_position = Vector3(15.5, 0.1, 15.5)
	await PN.ticks(self, 4)
	rabbit.teleport(Vector3(4.5, 0.1, 8.0))
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(4.5, 0.1, 2.5))
	assert_ne(wolf, null)
	if wolf == null:
		return
	guard = 0
	var avoiding := false
	while guard < 12 and not avoiding:
		guard += 1
		await PN.ticks(self, 1)
		avoiding = is_instance_valid(rabbit) \
			and _running_goal(rabbit, "res://packs/vanilla/goals/avoid.gd",
			"mob_tag", &"minecraft:wolf")
	assert_true(avoiding, "狼靠近 → Avoid(wolf) 运行（%d tick）" % guard)
	guard = 0
	var far := false
	while guard < 100 and not far:
		guard += 1
		await PN.ticks(self, 1)
		far = is_instance_valid(rabbit) and is_instance_valid(wolf) \
			and rabbit.global_position.distance_to(wolf.global_position) >= 6.0
	assert_true(far, "≤ 100 tick 兔远离狼 ≥ 6 格（%d tick）" % guard)

func test_fox_day_sleep_swaps_head_and_sweet_berries_tempt() -> void:
	var p := _player()
	p.global_position = Vector3(14.5, 0.1, 14.5)
	Mc.clock.set_time_of_day(6000)
	await PN.ticks(self, 1)
	var fox := Mc.entities.spawn(&"minecraft:fox", Vector3(0.5, 0.1, 0.5))
	assert_ne(fox, null)
	if fox == null:
		return
	var asleep := false
	var guard := 0
	while guard < 12 and not asleep:
		guard += 1
		await PN.ticks(self, 1)
		asleep = bool(fox.data.get("sleeping", false))
	assert_true(asleep, "白天无人 → 蜷缩睡觉（%d tick）" % guard)
	var head := fox.find_child("head_mesh", true, false)
	var sleep_head := fox.find_child("head_sleeping", true, false)
	assert_true(head is Node3D and not (head as Node3D).visible, "睡觉隐藏睁眼头")
	assert_true(sleep_head is Node3D and (sleep_head as Node3D).visible, "睡觉显示闭眼头")
	p.global_position = Vector3(1.5, 0.1, 1.5)
	guard = 0
	var awake := false
	while guard < 12 and not awake:
		guard += 1
		await PN.ticks(self, 1)
		awake = not bool(fox.data.get("sleeping", false))
	assert_true(awake, "玩家非潜行靠近 ≤ 6 格 → 惊醒（%d tick）" % guard)
	head = fox.find_child("head_mesh", true, false)
	sleep_head = fox.find_child("head_sleeping", true, false)
	assert_true(head is Node3D and (head as Node3D).visible, "惊醒恢复睁眼头")
	assert_true(sleep_head is Node3D and not (sleep_head as Node3D).visible, "惊隐藏闭眼头")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:sweet_berries", 1))
	p.selected_slot = 0
	guard = 0
	var tempted := false
	while guard < 12 and not tempted:
		guard += 1
		await PN.ticks(self, 1)
		tempted = _running_goal(fox, "res://packs/vanilla/goals/tempt.gd",
			"item", &"minecraft:sweet_berries")
	assert_true(tempted, "甜浆果诱食（Tempt item = sweet_berries，%d tick）" % guard)

func test_bat_roosts_under_ceiling_and_wakes_on_player() -> void:
	var p := _player()
	var stone := Mc.blocks.state(&"minecraft:stone")
	assert_true(Mc.world.edit(Vector3i(4, 3, 4), stone, &"pack"), "放天花板方块")
	var bat := Mc.entities.spawn(&"minecraft:bat", Vector3(4.5, 2.1, 4.5))
	assert_ne(bat, null)
	if bat == null:
		return
	bat.data["force_roost"] = true
	var roosting := false
	var guard := 0
	while guard < 12 and not roosting:
		guard += 1
		await PN.ticks(self, 1)
		roosting = bool(bat.data.get("roosting", false))
	assert_true(roosting, "头顶实心 + 无玩家 → 倒挂休眠（%d tick）" % guard)
	var w: Variant = bat.data.get("wish3d")
	assert_true(w is Vector3 and (w as Vector3) == Vector3.ZERO, "休眠 wish3d == ZERO")
	assert_false(bat.is_on_floor(), "倒挂悬空（flyer 无重力）")
	p.global_position = Vector3(5.5, 0.1, 5.5)
	guard = 0
	var woke := false
	while guard < 12 and not woke:
		guard += 1
		await PN.ticks(self, 1)
		woke = not bool(bat.data.get("roosting", false))
	assert_true(woke, "玩家 ≤ 4 格 → 惊醒起飞（%d tick）" % guard)

func test_polar_bear_protects_cub_and_cub_never_attacks() -> void:
	var p := _player()
	p.global_position = Vector3(4.5, 0.1, 7.5)
	var adult := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(0.5, 0.1, 0.5))
	var cub := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4.5, 0.1, 2.5))
	assert_ne(adult, null)
	assert_ne(cub, null)
	if adult == null or cub == null:
		return
	adult.data["baby"] = false
	cub.data["baby"] = true
	var hp0 := p.health
	var locked := false
	var guard := 0
	while guard < 15 and not locked:
		guard += 1
		await PN.ticks(self, 1)
		locked = adult.target() == p
	assert_true(locked, "玩家 ≤ 6 格近幼熊 → 成年护幼 target == 玩家（%d tick）" % guard)
	cub.damage(1.0, {"kind": &"attack", "attacker": p})
	guard = 0
	var calm := false
	while guard < 10 and not calm:
		guard += 1
		await PN.ticks(self, 1)
		calm = cub.target() == null and not cub.data.has("hurt_by")
	assert_true(calm, "幼熊绝不反咬：target/hurt_by 被擦除（%d tick）" % guard)
	assert_eq(p.health, hp0, "幼熊零攻击：玩家血量不变")
	assert_true(adult.target() == p, "成年仍锁定玩家")

func test_goat_ram_repeatable_after_cooldown_and_knockback() -> void:
	var p := _player()
	p.global_position = Vector3(4.5, 0.1, 4.5)
	var goat := Mc.entities.spawn(&"minecraft:goat", Vector3(0.5, 0.1, 4.5))
	assert_ne(goat, null)
	if goat == null:
		return
	var hp0 := p.health
	var hit := false
	var kb_seen := 0.0
	var guard := 0
	while guard < 60 and not hit:
		guard += 1
		await PN.ticks(self, 1)
		hit = p.health < hp0
		kb_seen = maxf(kb_seen, p.velocity.length())
		if p.health <= 6.0:
			p.heal(20.0 - p.health)
	assert_true(hit, "≤ 60 tick 冲撞命中（%d tick）" % guard)
	assert_true(kb_seen > 4.0, "命中带强击退（峰值速度 %f）" % kb_seen)
	assert_true(int(goat.data.get(&"ram_cd_until", 0)) > int(Mc.clock.tick_count),
		"命中后写 ram_cd_until 时间戳")
	p.heal(20.0 - p.health)
	p.teleport(goat.global_position + Vector3(3.0, 0, 0))
	var hp1 := p.health
	await PN.ticks(self, 50)
	assert_eq(p.health, hp1, "冷却 60 tick 内不再撞（health 不变）")
	goat.data[&"ram_cd_until"] = int(Mc.clock.tick_count)
	goat.teleport(Vector3(p.global_position.x - 3.0, 0.1, p.global_position.z))
	var hp2 := p.health
	guard = 0
	var hit2 := false
	while guard < 60 and not hit2:
		guard += 1
		await PN.ticks(self, 1)
		hit2 = p.health < hp2
		if p.health <= 6.0:
			p.heal(20.0 - p.health)
	assert_true(hit2, "冷却到期可再次冲撞（%d tick）" % guard)

func test_panda_gene_and_retaliation() -> void:
	var p := _player()
	p.global_position = Vector3(14.5, 0.1, 14.5)
	var panda := Mc.entities.spawn(&"minecraft:panda", Vector3(4.5, 0.1, 4.5))
	assert_ne(panda, null)
	if panda == null:
		return
	var has_gene := false
	var guard := 0
	while guard < 8 and not has_gene:
		guard += 1
		await PN.ticks(self, 1)
		has_gene = panda.data.has("gene")
	assert_true(has_gene, "出生随机分配性格基因（%d tick）" % guard)
	var gene := String(panda.data.get("gene", ""))
	assert_true(PANDA_GENES.has(gene) or gene == "brown",
		"gene ∈ 六性格或 brown（实测 %s）" % gene)
	var now := int(Mc.clock.tick_count)
	panda.data["gene"] = &"aggressive"
	panda.data["hurt_by"] = p
	panda.data["hurt_until"] = now + 400
	guard = 0
	var locked := false
	while guard < 30 and not locked:
		guard += 1
		await PN.ticks(self, 1)
		locked = panda.target() == p
	assert_true(locked, "好斗性格：受击持续反击 target == 玩家（%d tick）" % guard)
	panda.data.erase("target")
	panda.data["gene"] = &"normal"
	panda.data["hurt_by"] = p
	panda.data["hurt_until"] = int(Mc.clock.tick_count) + 400
	p.global_position = panda.global_position + Vector3(1.0, 0, 0)
	guard = 0
	var calm := false
	while guard < 60 and not calm:
		guard += 1
		await PN.ticks(self, 1)
		calm = panda.target() == null and not panda.data.has("hurt_by")
	assert_true(calm, "普通性格：命中 1 次后消气（%d tick）" % guard)
	panda.data["gene"] = &"worried"
	panda.data["hurt_by"] = p
	panda.data["hurt_until"] = int(Mc.clock.tick_count) + 400
	guard = 0
	var fled := false
	while guard < 20 and not fled:
		guard += 1
		await PN.ticks(self, 1)
		fled = panda.target() == null \
			and _running_goal(panda, "res://packs/vanilla/goals/panic.gd")
	assert_true(fled, "忧虑性格：受击只恐慌逃跑不反咬（%d tick）" % guard)

func test_armadillo_12hp_shell_visual_toggle_and_scute_drop() -> void:
	Mc.events.on(&"entity_spawned", _on_spawned)
	var arm_def: McEntityDef = load("res://packs/vanilla/entities/armadillo.tres")
	assert_eq(arm_def.max_health, 12.0, "犰狳原版 12 HP")
	var p := _player()
	p.global_position = Vector3(14.5, 0.1, 14.5)
	var arm := Mc.entities.spawn(&"minecraft:armadillo", Vector3(6.0, 0.1, 8.0))
	assert_ne(arm, null)
	if arm == null:
		return
	_strip_move_goals(arm)
	arm.data[&"scute_next_tick"] = int(Mc.clock.tick_count)
	var guard := 0
	var dropped := false
	while guard < 12 and not dropped:
		guard += 1
		await PN.ticks(self, 1)
		dropped = int(_items.get("minecraft:armadillo_scute", 0)) >= 1
	assert_true(dropped, "定时掉鳞甲 minecraft:armadillo_scute（%d tick）" % guard)
	assert_true(int(arm.data.get(&"scute_next_tick", 0)) > int(Mc.clock.tick_count),
		"下一次掉鳞时间戳推进")
	var zombie := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 8.0))
	assert_ne(zombie, null)
	if zombie == null:
		return
	arm.data[&"shell_scan_at"] = 0
	guard = 0
	var shelled := false
	while guard < 12 and not shelled:
		guard += 1
		await PN.ticks(self, 1)
		shelled = bool(arm.data.get("shell", false))
	assert_true(shelled, "7 格内亡灵 → 蜷缩（%d tick）" % guard)
	var ball := arm.find_child("body_rolled_up", true, false)
	var body := arm.find_child("body", true, false)
	assert_true(ball is Node3D and (ball as Node3D).visible, "蜷缩显示方壳")
	assert_true(body is Node3D and not (body as Node3D).visible, "蜷缩隐藏展开躯干")
	var hp0 := arm.health
	assert_true(arm.damage(5.0, {"kind": &"attack", "attacker": p}), "damage 成功")
	assert_true(absf(arm.health - (hp0 - 0.5)) <= 0.01, "缩壳减伤 ×0.1（实测 %f）" % arm.health)
	p.global_position = Vector3(15.5, 0.1, 15.5)
	zombie.despawn(false)
	guard = 0
	var off := false
	while guard < 130 and not off:
		guard += 1
		await PN.ticks(self, 1)
		off = not bool(arm.data.get("shell", false)) and guard >= 90
	assert_true(off, "威胁离开 100 tick 后展开（%d tick，shell=%s）" % [guard, str(arm.data.get("shell"))])
	ball = arm.find_child("body_rolled_up", true, false)
	body = arm.find_child("body", true, false)
	assert_true(ball is Node3D and not (ball as Node3D).visible, "展开隐藏方壳")
	assert_true(body is Node3D and (body as Node3D).visible, "展开恢复躯干")

func test_parrot_avoid_not_starved_and_ocelot_sneak_and_donkey_stats() -> void:
	var donkey_def: McEntityDef = load("res://packs/vanilla/entities/donkey.tres")
	assert_eq(donkey_def.move_speed, 0.175, "驴原版移速 0.175")
	assert_eq(donkey_def.hitbox, Vector2(1.39, 1.5), "驴碰撞箱 1.39×1.5")
	assert_eq(donkey_def.max_health, 15.0, "驴 HP 15")
	var parrot := Mc.entities.spawn(&"minecraft:parrot", Vector3(2.5, 0.1, 3.5))
	assert_ne(parrot, null)
	if parrot == null:
		return
	var p_avoid := _goal_priority(parrot, "res://packs/vanilla/goals/avoid.gd")
	var p_panic := _goal_priority(parrot, "res://packs/vanilla/goals/panic.gd")
	var p_follow := _goal_priority(parrot, "res://packs/vanilla/goals/follow_owner.gd")
	var p_fly := _goal_priority(parrot, "res://packs/vanilla/goals/fly.gd")
	assert_eq(p_avoid, 1, "Avoid 优先级 1")
	assert_eq(p_panic, 2, "Panic 优先级 2")
	assert_eq(p_follow, 3, "FollowOwner 优先级 3")
	assert_eq(p_fly, 4, "Fly 降为 4")
	assert_true(p_fly > p_avoid and p_fly > p_panic and p_fly > p_follow,
		"Fly 不再压死 Avoid/Panic/FollowOwner")
	_player()
	var ocelot := Mc.entities.spawn(&"minecraft:ocelot", Vector3(6.5, 0.1, 4.5))
	assert_ne(ocelot, null)
	if ocelot == null:
		return
	var p := Mc.game.player
	p.global_position = Vector3(14.5, 0.1, 14.5)
	await PN.ticks(self, 4)
	Input.action_press(&"mc_sneak")
	await PN.ticks(self, 3)
	assert_true(p.pose == &"sneak", "玩家潜行姿态")
	p.global_position = Vector3(8.5, 0.1, 4.5)
	await PN.ticks(self, 12)
	assert_false(_running_goal(ocelot, "res://packs/vanilla/goals/avoid.gd"),
		"潜行靠近 → 豹猫不逃（Avoid 不运行）")
	Input.action_release(&"mc_sneak")
	await PN.ticks(self, 3)
	var fleeing := false
	var guard := 0
	while guard < 30 and not fleeing:
		guard += 1
		await PN.ticks(self, 1)
		fleeing = _running_goal(ocelot, "res://packs/vanilla/goals/avoid.gd")
	assert_true(fleeing, "正常站立靠近 → Avoid(player) 运行（%d tick）" % guard)

func test_frog_amphibious_eats_small_slime_and_bee_pollinates() -> void:
	Mc.events.on(&"entity_died", _on_died)
	var p := _player()
	var frog := Mc.entities.spawn(&"minecraft:frog", Vector3(4.5, 0.1, 4.5))
	assert_ne(frog, null)
	if frog == null:
		return
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in 3:
		for dz in 3:
			Mc.world.edit(Vector3i(4 + dx, 0, 4 + dz), water, &"generation")
	await PN.ticks(self, 2)
	var swimming := false
	var guard := 0
	while guard < 12 and not swimming:
		guard += 1
		await PN.ticks(self, 1)
		swimming = _running_goal(frog, "res://packs/vanilla/goals/swim.gd")
	assert_true(swimming, "青蛙水陆两栖：入水 Swim 运行（%d tick）" % guard)
	var slime := Mc.entities.spawn(&"minecraft:slime_small", Vector3(12.5, 0.1, 4.5))
	assert_ne(slime, null)
	if slime == null:
		return
	frog.teleport(Vector3(10.5, 0.1, 4.5))
	guard = 0
	var eaten := false
	while guard < 60 and not eaten:
		guard += 1
		await PN.ticks(self, 1)
		eaten = not is_instance_valid(slime) or slime.health <= 0.0
	assert_true(eaten, "≤ 60 tick 伸舌吞食小史莱姆（%d tick）" % guard)
	assert_true(int(_died_ids.get("minecraft:slime_small", 0)) >= 1, "slime_small entity_died")
	var dandelion := Mc.blocks.state(&"minecraft:dandelion")
	assert_true(Mc.world.edit(Vector3i(8, 0, 8), dandelion, &"pack"), "放花朵")
	var bee := Mc.entities.spawn(&"minecraft:bee", Vector3(8.5, 1.2, 8.5))
	assert_ne(bee, null)
	if bee == null:
		return
	guard = 0
	var nectar := false
	while guard < 12 and not nectar:
		guard += 1
		await PN.ticks(self, 1)
		nectar = bool(bee.data.get("has_nectar", false))
	assert_true(nectar, "附近 2 格有花朵 → has_nectar 真（%d tick）" % guard)
	bee.teleport(Vector3(12.5, 1.5, 12.5))
	_strip_goal(bee, "res://packs/vanilla/goals/fly.gd")
	bee.data.erase("wish3d")
	await PN.ticks(self, 115)
	assert_false(bool(bee.data.get("has_nectar", false)), "远离花朵授粉窗口到期清 has_nectar")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wheat", 1))
	p.selected_slot = 0
	p.global_position = bee.global_position + Vector3(1.0, 0, 0)
	guard = 0
	var tempted := false
	while guard < 12 and not tempted:
		guard += 1
		await PN.ticks(self, 1)
		tempted = _running_goal(bee, "res://packs/vanilla/goals/tempt.gd")
	assert_true(tempted, "蜜蜂持花（小麦代）诱食 Tempt 运行（%d tick）" % guard)
