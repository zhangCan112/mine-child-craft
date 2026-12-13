extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/llama.tres",
	"res://packs/vanilla/entities/llama_spit.tres",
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
]

var _spit_n: int = 0
var _died_n: int = 0
var _died_ids := {}
var _items: int = 0
var _leather: int = 0
var _orb_n: int = 0
var _orb_values := {}

func before_each() -> void:
	await PN.setup(self, DEFS)

func after_each() -> void:
	PN.teardown(self)

func _player() -> McPlayer:
	return FX.make_player(self, Vector3(8.5, 0.1, 8.5))

func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"minecraft:llama_spit":
		_spit_n += 1
	elif x.def.id == &"mc:item":
		_items += 1
		var st: Dictionary = x.data.get("stack", {})
		if String(st.get("item_id", "")) == "minecraft:leather":
			_leather += int(st.get("count", 0))
	elif x.def.id == &"mc:xp_orb":
		_orb_n += 1
		var v := int(x.data.get("value", 0))
		_orb_values[v] = int(_orb_values.get(v, 0)) + 1

func _on_died(e: McEntity, _cause: StringName) -> void:
	_died_n += 1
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

func test_def_fields() -> void:
	var table := {
		&"minecraft:llama": [15.0, 0.25, Vector2(0.9, 1.87), &"character", &"neutral"],
		&"minecraft:polar_bear": [30.0, 0.25, Vector2(1.4, 1.4), &"character", &"neutral"],
		&"minecraft:goat": [10.0, 0.3, Vector2(0.9, 1.3), &"character", &"passive"],
		&"minecraft:panda": [20.0, 0.15, Vector2(1.3, 1.25), &"character", &"passive"],
		&"minecraft:armadillo": [12.0, 0.25, Vector2(0.7, 0.65), &"character", &"passive"],
		&"minecraft:ocelot": [10.0, 0.3, Vector2(0.6, 0.7), &"character", &"passive"],
		&"minecraft:parrot": [6.0, 0.2, Vector2(0.5, 0.9), &"flyer", &"passive"],
		&"minecraft:horse": [15.0, 0.25, Vector2(1.39, 1.6), &"character", &"passive"],
		&"minecraft:donkey": [15.0, 0.175, Vector2(1.39, 1.5), &"character", &"passive"],
		&"minecraft:frog": [10.0, 0.3, Vector2(0.5, 0.5), &"character", &"passive"],
		&"minecraft:bee": [10.0, 0.3, Vector2(0.7, 0.6), &"flyer", &"neutral"],
	}
	for path in DEFS:
		var d: McEntityDef = load(path)
		if not table.has(d.id):
			continue
		var row: Array = table[d.id]
		assert_eq(d.max_health, row[0], "%s HP" % d.id)
		assert_eq(d.move_speed, row[1], "%s 移速" % d.id)
		assert_eq(d.hitbox, row[2], "%s hitbox" % d.id)
		assert_eq(d.physics_kind, row[3], "%s physics" % d.id)
		assert_eq(d.category, row[4], "%s category" % d.id)
		assert_false(d.burns_in_daylight, "%s 不白天燃" % d.id)
		assert_true(d.goals.size() >= 2, "%s goal 组合非空" % d.id)

func test_llama_spit() -> void:
	var p := _player()
	var llama := Mc.entities.spawn(&"minecraft:llama", Vector3(0.5, 0.1, 8.5))
	assert_ne(llama, null)
	if llama == null:
		return
	p.global_position = Vector3(8.5, 0.1, 8.5)
	llama.damage(1.0, {"kind": &"attack", "attacker": p})
	var locked := false
	var guard := 0
	while guard < 20 and not locked:
		guard += 1
		await PN.ticks(self, 1)
		locked = llama.target() == p
	assert_true(locked, "≤ %d tick target == 玩家" % guard)
	Mc.events.on(&"entity_spawned", _on_spawned)
	var hp0 := p.health
	await PN.ticks(self, 130)
	assert_true(_spit_n >= 1 and _spit_n <= 3, "spit 次数 ∈ [1,3]（实测 %d）" % _spit_n)
	assert_true(p.health <= hp0 - 1.0, "命中玩家 −1（%f → %f）" % [hp0, p.health])
	_spit_n = 0
	p.teleport(llama.global_position + Vector3(2.5, 0, 0))
	await PN.ticks(self, 45)
	assert_true(_spit_n >= 1, "3 格内不瘫痪，45 tick 内正常回吐（实测 %d）" % _spit_n)

func test_polar_bear() -> void:
	var p := _player()
	p.global_position = Vector3(3.0, 0.1, 4.5)
	var bear := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(0.5, 0.1, 4.5))
	assert_ne(bear, null)
	if bear == null:
		return
	bear.data["baby"] = false
	var hp0 := p.health
	bear.damage(1.0, {"kind": &"attack", "attacker": p})
	var hurt := false
	var guard := 0
	while guard < 30 and not hurt:
		guard += 1
		await PN.ticks(self, 1)
		hurt = p.health <= hp0 - 3.0
		if p.health <= 8.0:
			p.heal(20.0 - p.health)
	assert_true(hurt, "成年反击 −3（%d tick）" % guard)
	assert_true(guard <= 20, "≤ 20 tick（实测 %d）" % guard)
	var adult := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(2.5, 0.1, 2.5))
	var cub := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4.5, 0.1, 2.5))
	assert_ne(adult, null)
	assert_ne(cub, null)
	if adult == null or cub == null:
		return
	adult.data["baby"] = false
	cub.data["baby"] = true
	cub.data.erase("hurt_by")
	adult.data.erase("hurt_by")
	await PN.ticks(self, 1)
	cub.damage(1.0, {"kind": &"attack", "attacker": p})
	var locked := false
	guard = 0
	while guard < 10 and not locked:
		guard += 1
		await PN.ticks(self, 1)
		locked = adult.target() == p
	assert_true(locked, "护幼：成年 ≤ %d tick target == 玩家" % guard)

func test_goat_ram() -> void:
	var p := _player()
	p.global_position = Vector3(5.0, 0.1, 4.5)
	var goat := Mc.entities.spawn(&"minecraft:goat", Vector3(0.5, 0.1, 4.5))
	assert_ne(goat, null)
	if goat == null:
		return
	var hp0 := p.health
	var launched := false
	var hit := false
	var guard := 0
	while guard < 60 and not hit:
		guard += 1
		await PN.ticks(self, 1)
		if not launched and goat.velocity.length() >= 12.0:
			var horiz := Vector2(goat.velocity.x, goat.velocity.z).length() / 20.0
			launched = horiz >= 0.6
			assert_true(launched, "冲撞水平速度 ≥ 0.6 格/刻（实测 %f）" % horiz)
		hit = p.health < hp0
		if p.health <= 8.0:
			p.heal(20.0 - p.health)
	assert_true(launched, "≤ 60 tick launch 冲撞")
	assert_true(hit, "命中玩家 −2（%d tick）" % guard)
	p.heal(20.0 - p.health)
	hp0 = p.health
	p.teleport(goat.global_position + Vector3(3.0, 0, 0))
	await PN.ticks(self, 55)
	assert_eq(p.health, hp0, "冷却 60 tick 内不冲（health 不变）")

func test_panda_tempt() -> void:
	var p := _player()
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bamboo", 3))
	p.selected_slot = 0
	var panda := Mc.entities.spawn(&"minecraft:panda", Vector3(0.5, 0.1, 8.5))
	assert_ne(panda, null)
	if panda == null:
		return
	var running := false
	var guard := 0
	while guard < 10 and not running:
		guard += 1
		await PN.ticks(self, 1)
		running = _running_goal(panda, "res://packs/vanilla/goals/tempt.gd")
	assert_true(running, "熊猫 Tempt ≤ %d tick 运行" % guard)

func test_armadillo_shell() -> void:
	var p := _player()
	var arm := Mc.entities.spawn(&"minecraft:armadillo", Vector3(6.0, 0.1, 8.0))
	assert_ne(arm, null)
	if arm == null:
		return
	p.global_position = Vector3(7.5, 0.1, 8.0)
	var shelled := false
	var guard := 0
	while guard < 10 and not shelled:
		guard += 1
		await PN.ticks(self, 1)
		shelled = bool(arm.data.get("shell", false))
	assert_true(shelled, "≤ %d tick shell 真" % guard)
	assert_true(arm.damage(5.0, {"kind": &"attack", "attacker": p}), "damage 成功")
	assert_true(absf(arm.health - 11.5) <= 0.01, "缩壳减伤 ×0.1：health == 11.5（实测 %f）" % arm.health)
	p.teleport(Vector3(14.5, 0.1, 14.5))
	var off := false
	guard = 0
	while guard < 120 and not off:
		guard += 1
		await PN.ticks(self, 1)
		off = not bool(arm.data.get("shell", false)) and guard >= 100
	assert_true(off, "离开后 100 tick shell 假（%d tick）" % guard)

func test_ocelot_parrot_avoid() -> void:
	var p := _player()
	p.global_position = Vector3(13.5, 0.1, 4.5)
	var ocelot := Mc.entities.spawn(&"minecraft:ocelot", Vector3(8.5, 0.1, 4.5))
	assert_ne(ocelot, null)
	if ocelot == null:
		return
	var fleeing := false
	var guard := 0
	while guard < 40 and not fleeing:
		guard += 1
		await PN.ticks(self, 1)
		fleeing = ocelot.global_position.distance_to(p.global_position) >= 8.0
	var d40 := ocelot.global_position.distance_to(p.global_position)
	guard = 0
	while guard < 60 and not fleeing:
		guard += 1
		await PN.ticks(self, 1)
		fleeing = ocelot.global_position.distance_to(p.global_position) >= 8.0
	assert_true(fleeing, "豹猫远离 ≥ 8 格（40 tick %f，100 tick 内达标 %d tick）" % [d40, guard])
	assert_true(d40 > 5.0, "40 tick 已在远离（%f）" % d40)
	var parrot := Mc.entities.spawn(&"minecraft:parrot", Vector3(2.5, 0.1, 3.5))
	assert_ne(parrot, null)
	if parrot == null:
		return
	var away := false
	guard = 0
	while guard < 100 and not away:
		guard += 1
		await PN.ticks(self, 1)
		away = parrot.global_position.distance_to(p.global_position) >= 6.0
	assert_false(parrot.is_on_floor(), "鹦鹉 100 tick 不落地（flyer）")
	assert_true(away, "鹦鹉躲玩家 ≥ 6 格（%d tick）" % guard)

func test_horse_hp() -> void:
	_player()
	for id in [&"minecraft:horse", &"minecraft:donkey"]:
		var seq0 := Mc.entities._seq
		var first: Array[float] = []
		var spawned: Array[McEntity] = []
		for i in range(20):
			var e := Mc.entities.spawn(id, Vector3(4.5, 0.1, 4.5))
			assert_ne(e, null)
			if e == null:
				return
			spawned.append(e)
			assert_true(e.health >= 15.0 and e.health <= 30.0,
				"%s health ∈ [15,30]（实测 %f）" % [id, e.health])
			first.append(e.health)
		for e in spawned:
			Mc.entities._forget(e)
			e.free()
		Mc.entities._seq = seq0
		var second: Array[float] = []
		spawned = []
		for i in range(20):
			var e2 := Mc.entities.spawn(id, Vector3(4.5, 0.1, 4.5))
			assert_ne(e2, null)
			if e2 == null:
				return
			spawned.append(e2)
			second.append(e2.health)
		for e in spawned:
			Mc.entities._forget(e)
			e.free()
		assert_eq(first, second, "%s 同 seed 两次序列相等" % id)

func test_frog_jump() -> void:
	_player()
	pnull_player_far()
	var frog := Mc.entities.spawn(&"minecraft:frog", Vector3(4.5, 0.1, 4.5))
	assert_ne(frog, null)
	if frog == null:
		return
	var jumps := 0
	var prev_up := false
	for i in range(100):
		await PN.ticks(self, 1)
		var up := frog.velocity.y > 0.0
		if up and not prev_up:
			jumps += 1
		prev_up = up
	assert_true(jumps >= 2 and jumps <= 3, "100 tick 起跳 2–3 次（实测 %d）" % jumps)

func pnull_player_far() -> void:
	var pl := Mc.game.player
	if pl != null and is_instance_valid(pl):
		pl.global_position = Vector3(14.5, 0.1, 14.5)

func test_bee_sting() -> void:
	var p := _player()
	p.global_position = Vector3(4.5, 0.1, 8.5)
	var bee := Mc.entities.spawn(&"minecraft:bee", Vector3(2.5, 1.5, 4.5))
	assert_ne(bee, null)
	if bee == null:
		return
	_died_n = 0
	Mc.events.on(&"entity_died", _on_died)
	var hp0 := p.health
	bee.damage(1.0, {"kind": &"attack", "attacker": p})
	var stung := false
	var guard := 0
	while guard < 60 and not stung:
		guard += 1
		await PN.ticks(self, 1)
		stung = p.health <= hp0 - 2.0
		if p.health <= 6.0:
			p.heal(20.0 - p.health)
	assert_true(stung, "蜜蜂命中 −2（%d tick）" % guard)
	var poisoned := false
	for eff_v in p.get_effects():
		if eff_v is Dictionary \
				and String((eff_v as Dictionary).get("id", "")) == "minecraft:poison":
			poisoned = true
	assert_true(poisoned, "蛰中施加中毒")
	assert_true(bool(bee.data.get("stung", false)), "stung 真（失去毒刺）")
	assert_true(bee.data.has("sting_death_at"), "sting_death_at 已设")
	assert_true(bee.health > 0.0, "蛰后不即死（50–60 秒延迟死亡）")
	bee.data[&"sting_death_at"] = int(Mc.clock.tick_count) + 1
	guard = 0
	while guard < 8 and _died_n < 1:
		guard += 1
		await PN.ticks(self, 1)
	assert_eq(_died_n, 1, "到期 entity_died 1 次（快进后 %d tick）" % guard)
	assert_eq(int(_died_ids.get("minecraft:bee", 0)), 1, "死的是蜜蜂")

func test_loot_xp() -> void:
	var p := _player()
	p.global_position = Vector3(15.5, 0.1, 15.5)
	Mc.events.on(&"entity_spawned", _on_spawned)
	for i in range(20):
		var goat := Mc.entities.spawn(&"minecraft:goat", Vector3(4.5, 0.1, 4.5))
		assert_ne(goat, null)
		if goat == null:
			return
		goat.damage(999.0, {"kind": &"attack", "attacker": p})
		if i % 5 == 0:
			await PN.ticks(self, 1)
	await PN.ticks(self, 2)
	assert_eq(_items, 0, "山羊 0 掉落（jar 实测）")
	_items = 0
	_leather = 0
	for i in range(50):
		var horse := Mc.entities.spawn(&"minecraft:horse", Vector3(4.5, 0.1, 4.5))
		assert_ne(horse, null)
		if horse == null:
			return
		horse.damage(999.0, {"kind": &"attack", "attacker": p})
		if i % 5 == 0:
			await PN.ticks(self, 1)
	await PN.ticks(self, 2)
	assert_true(_leather >= 30 and _leather <= 70, "马 leather 均值 ≈1/只 ∈ [0.6,1.4]（实测 %d/50）" % _leather)
	_items = 0
	_orb_n = 0
	_orb_values = {}
	for i in range(20):
		var bee := Mc.entities.spawn(&"minecraft:bee", Vector3(4.5, 1.0, 4.5))
		assert_ne(bee, null)
		if bee == null:
			return
		bee.damage(999.0, {"kind": &"attack", "attacker": p})
		if i % 5 == 0:
			await PN.ticks(self, 1)
	await PN.ticks(self, 2)
	assert_eq(_items, 0, "蜜蜂 0 掉落")
	assert_eq(_orb_n, 20, "蜜蜂 XP orb ×20（实测 %d）" % _orb_n)
	for v in _orb_values.keys():
		assert_true(int(v) >= 1 and int(v) <= 3, "orb value ∈ [1,3]（实测 %s）" % str(v))
