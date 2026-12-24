extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Effects := preload("res://mc_engine/internal/status_effects.gd")
const _Brew := preload("res://mc_engine/internal/brewing_engine.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const VANILLA := "res://packs/vanilla"
const BREW_TICKS := 400

const SPEED := &"minecraft:speed"
const SLOWNESS := &"minecraft:slowness"
const HASTE := &"minecraft:haste"
const FATIGUE := &"minecraft:mining_fatigue"
const STRENGTH := &"minecraft:strength"
const WEAKNESS := &"minecraft:weakness"
const INSTANT_HEALTH := &"minecraft:instant_health"
const INSTANT_DAMAGE := &"minecraft:instant_damage"
const JUMP_BOOST := &"minecraft:jump_boost"
const REGEN := &"minecraft:regeneration"
const RESISTANCE := &"minecraft:resistance"
const FIRE_RES := &"minecraft:fire_resistance"
const WATER_BREATH := &"minecraft:water_breathing"
const POISON := &"minecraft:poison"
const WITHER := &"minecraft:wither"
const SLOW_FALL := &"minecraft:slow_falling"


class FakeHost extends Node:
	var health: float = 20.0
	var dead: bool = false
	var hits: Array = []

	func damage(amount: float, source: Dictionary) -> bool:
		hits.append({"amount": amount, "kind": String(source.get("kind", ""))})
		health = maxf(health - amount, 0.0)
		if health <= 0.0:
			dead = true
		return true

	func heal(amount: float) -> void:
		health = minf(20.0, health + amount)


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))


func after_each() -> void:
	_WorldReset.reset_all(self)


func test_add_upgrade_expire_remove() -> void:
	var e := McEntity.new()
	e.def = McEntityDef.new()
	add_child_autofree(e)
	e.add_effect(SPEED, 5, 0)
	assert_eq(e.get_effects().size(), 1, "加效果进表")
	assert_eq(_Effects.level_of(e._effects, SPEED), 1, "等级 = amplifier + 1")
	e.add_effect(SPEED, 5, 1)
	assert_eq(_Effects.level_of(e._effects, SPEED), 2, "升级 amplifier 覆盖低级")
	assert_eq(int((e._effects[SPEED] as Dictionary).get("duration")), 5, "升级保留时长")
	e.add_effect(SPEED, 3, 1)
	assert_eq(int((e._effects[SPEED] as Dictionary).get("duration")), 5, "同级短时长不覆盖")
	for i in range(6):
		e._tick_mob()
	assert_true(e.get_effects().is_empty(), "推进 6 刻自动过期清空")
	e.add_effect(SPEED, 5, 0)
	e.remove_effect(SPEED)
	assert_true(e.get_effects().is_empty(), "remove 即时清除")
	e.add_effect(SPEED, 0, 0)
	assert_true(e.get_effects().is_empty(), "duration <= 0 直接移除")


func test_modifier_values() -> void:
	var host: FakeHost = autofree(FakeHost.new())
	var store := {}
	_Effects.add(store, SPEED, 20, 1)
	_Effects.add(store, SLOWNESS, 20, 0)
	_Effects.add(store, HASTE, 20, 0)
	_Effects.add(store, FATIGUE, 20, 0)
	_Effects.add(store, STRENGTH, 20, 1)
	_Effects.add(store, WEAKNESS, 20, 0)
	_Effects.add(store, JUMP_BOOST, 20, 2)
	_Effects.add(store, RESISTANCE, 20, 1)
	_Effects.add(store, FIRE_RES, 20, 0)
	_Effects.add(store, WATER_BREATH, 20, 0)
	_Effects.add(store, SLOW_FALL, 20, 0)
	var mods := _Effects.tick_host(store, host, 1, false)
	assert_almost_eq(float(mods["speed_mult"]), 1.25, 0.0001, "速度 +20%×2 级 − 缓慢 15%")
	assert_almost_eq(float(mods["damage_add"]), 2.0, 0.0001, "力量 +3×2 级 − 虚弱 4")
	assert_almost_eq(float(mods["mining_mult"]), 0.9, 0.0001, "急迫 +20% − 挖掘疲劳 30%")
	assert_almost_eq(float(mods["damage_taken_mult"]), 0.6, 0.0001, "抗性 −20%×2 级")
	assert_almost_eq(float(mods["jump_add"]), 0.3, 0.0001, "跳跃 +0.1×3 级")
	assert_true(bool(mods["fire_immune"]), "防火免疫标记")
	assert_true(bool(mods["water_breathing"]), "水下呼吸标记")
	assert_true(bool(mods["slow_fall"]), "缓降标记")
	assert_almost_eq(host.health, 20.0, 0.0001, "修饰型效果不产周期副作用")
	var cap := {}
	_Effects.add(cap, RESISTANCE, 20, 4)
	var mods2 := _Effects.tick_host(cap, host, 1, false)
	assert_almost_eq(float(mods2["damage_taken_mult"]), 0.2, 0.0001, "抗性减伤封顶 80%")


func test_entity_modifier_integration() -> void:
	var e := McEntity.new()
	e.def = McEntityDef.new()
	add_child_autofree(e)
	e.def.physics_kind = &"character"
	e.add_effect(SPEED, 20, 1)
	e._effect_mods = _Effects.tick_host(e._effects, e, 1, false)
	assert_almost_eq(e._speed_mult(), 1.4, 0.0001, "实体移速接入效果修饰")
	e.data[&"speed_mult"] = 2
	assert_almost_eq(e._speed_mult(), 2.8, 0.0001, "goal 移速与效果修饰相乘")
	e.remove_effect(SPEED)
	e._effect_mods = {}
	assert_almost_eq(e._speed_mult(), 2.0, 0.0001, "效果过期后仅剩 goal 移速")


func test_entity_slow_fall_damp() -> void:
	var a := McEntity.new()
	a.def = McEntityDef.new()
	add_child_autofree(a)
	a.def.physics_kind = &"character"
	a._v = Vector3(0, -2, 0)
	a._integrate()
	var b := McEntity.new()
	b.def = McEntityDef.new()
	add_child_autofree(b)
	b.def.physics_kind = &"character"
	b.add_effect(SLOW_FALL, 20, 0)
	b._effect_mods = _Effects.tick_host(b._effects, b, 1, false)
	b._v = Vector3(0, -2, 0)
	b._integrate()
	assert_gt(b._v.y, a._v.y, "缓降效果使下落更慢")


func test_regeneration_periodic_heal() -> void:
	var host: FakeHost = autofree(FakeHost.new())
	host.health = 10.0
	var store := {}
	_Effects.add(store, REGEN, 120, 0)
	for i in range(1, 51):
		_Effects.tick_host(store, host, i, false)
	assert_almost_eq(host.health, 11.0, 0.0001, "第 50 刻周期回 1 HP")
	for i in range(51, 101):
		_Effects.tick_host(store, host, i, false)
	assert_almost_eq(host.health, 12.0, 0.0001, "第 100 刻再回 1 HP")


func test_poison_stops_at_min_health() -> void:
	var host: FakeHost = autofree(FakeHost.new())
	host.health = 10.0
	var store := {}
	_Effects.add(store, POISON, 200, 0)
	for i in range(1, 26):
		_Effects.tick_host(store, host, i, false)
	assert_almost_eq(host.health, 9.0, 0.0001, "第 25 刻毒扣 1 HP")
	assert_eq(String((host.hits.back() as Dictionary).get("kind")), "magic", "周期伤 kind = magic")
	host.health = 1.5
	for i in range(26, 51):
		_Effects.tick_host(store, host, i, false)
	assert_almost_eq(host.health, 1.0, 0.0001, "毒扣血停在 min_health")
	assert_false(host.dead, "毒不致死")


func test_wither_can_kill() -> void:
	var host: FakeHost = autofree(FakeHost.new())
	host.health = 0.5
	var store := {}
	_Effects.add(store, WITHER, 100, 0)
	for i in range(1, 41):
		_Effects.tick_host(store, host, i, false)
	assert_almost_eq(host.health, 0.0, 0.0001, "凋零扣血可致死")
	assert_true(host.dead, "死亡标记")


func test_instant_effects_consume_once() -> void:
	var host: FakeHost = autofree(FakeHost.new())
	host.health = 10.0
	var store := {}
	_Effects.add(store, INSTANT_HEALTH, 1, 0)
	var mods := _Effects.tick_host(store, host, 1, false)
	assert_almost_eq(host.health, 14.0, 0.0001, "立即治疗 +4")
	assert_true(store.is_empty(), "立即效果生效 1 次即消耗")
	_Effects.add(store, INSTANT_DAMAGE, 1, 0)
	mods = _Effects.tick_host(store, host, 2, false)
	assert_almost_eq(host.health, 8.0, 0.0001, "立即伤害 −6")
	assert_true(store.is_empty(), "立即伤害同样消耗")
	assert_almost_eq(float(mods["damage_mult"]), 1.0, 0.0001, "立即效果不占修饰位")


func test_zero_pack_rules_silent() -> void:
	var h := FX.push_rules({&"status_effects": {}})
	var host: FakeHost = autofree(FakeHost.new())
	host.health = 10.0
	var store := {}
	_Effects.add(store, POISON, 10, 0)
	_Effects.add(store, INSTANT_DAMAGE, 1, 0)
	_Effects.add(store, SPEED, 3, 0)
	var mods := {}
	for i in range(1, 13):
		mods = _Effects.tick_host(store, host, i, false)
	assert_almost_eq(host.health, 10.0, 0.0001, "零包不产周期伤害")
	assert_true(store.is_empty(), "零包仅递减时长并在归 0 时移除")
	assert_almost_eq(float(mods["speed_mult"]), 1.0, 0.0001, "零包修饰恒缺省")
	FX.pop_rules(h)


func test_fire_resistance_survives_lava() -> void:
	FX.put_column()
	FX.fill_floor(self)
	var lava := Mc.blocks.state(&"minecraft:lava")
	Mc.world.fill(Vector3i(7, 0, 3), Vector3i(3, 1, 3), lava)
	FX.register_defs()
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.5, 0.4, 4.5))
	assert_ne(z, null, "对照僵尸就位")
	if z == null:
		return
	_strip_goals(z)
	await _ticks(30)
	assert_lt(z.health, z.def.max_health, "对照：裸僵尸岩浆掉血")
	z.despawn(false)
	var f := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.5, 0.4, 4.5))
	assert_ne(f, null, "防火僵尸就位")
	if f == null:
		return
	_strip_goals(f)
	f.add_effect(FIRE_RES, 600, 0)
	await _ticks(30)
	assert_eq(f.health, f.def.max_health, "fire_resistance 站岩浆不掉血")


func _strip_goals(e: McEntity) -> void:
	for s_v in (e._selector._slots as Array).duplicate():
		e.remove_goal(s_v["goal"] as McGoal)
	e.add_goal(McGoal.new(), 9)


func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame


func _mk(id: StringName, count: int, data: Dictionary = {}) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.count = count
	s.data = data
	return s


func _bottle(kind: String) -> McStack:
	return _mk(&"minecraft:potion", 1, {"potion": kind})


func _swift(amp: int, dur: int) -> McStack:
	return _mk(&"minecraft:potion", 1, {
		"potion": "swiftness",
		"effects": [{"id": "minecraft:speed", "duration": dur, "amplifier": amp}],
	})


func _potion(inv: McInventory, i: int) -> String:
	return String(inv.get_slot(i).data.get("potion", ""))


func _brew_run(inv: McInventory, state: Dictionary) -> Dictionary:
	for i in range(BREW_TICKS):
		state = _Brew.step(inv, state)
	return state


func test_brewing_water_to_awkward_to_swiftness() -> void:
	var inv := McInventory.new(5)
	inv.set_slot(0, _bottle("water"))
	inv.set_slot(1, _bottle("water"))
	inv.set_slot(2, _bottle("water"))
	inv.set_slot(3, _mk(&"minecraft:nether_wart", 1))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 2))
	assert_true(_Brew.can_brew(inv), "水 + 地狱疣 + 燃料可酿")
	var state := {}
	state = _brew_run(inv, state)
	for i in range(3):
		assert_eq(_potion(inv, i), "awkward", "3 瓶全转 awkward")
	assert_true(inv.get_slot(3).is_empty(), "走满消耗 1 材料")
	assert_eq(inv.get_slot(4).count, 1, "耗 1 烈焰粉")
	assert_eq(int(state.get("fuel")), 19, "完成耗 1 点燃料余 19 充能")
	assert_eq(int(state.get("brew")), 0, "完成即归零进度")
	inv.set_slot(3, _mk(&"minecraft:sugar", 1))
	assert_true(_Brew.can_brew(inv), "awkward + 糖可酿")
	state = _brew_run(inv, state)
	for i in range(3):
		var s := inv.get_slot(i)
		assert_eq(_potion(inv, i), "swiftness", "3 瓶全转 swiftness")
		var fx: Array = s.data.get("effects", [])
		assert_eq(fx.size(), 1, "效果表恰 1 项")
		var e: Dictionary = fx[0]
		assert_eq(String(e.get("id")), "minecraft:speed", "效果 id = minecraft:speed")
		assert_eq(int(e.get("duration")), 3600, "原版时长 3600")
		assert_eq(int(e.get("amplifier")), 0, "原版等级 0")


func test_brewing_modifier_extend_amplify_splash() -> void:
	var inv := McInventory.new(5)
	inv.set_slot(0, _swift(0, 3600))
	inv.set_slot(1, _swift(0, 3600))
	inv.set_slot(2, _swift(0, 3600))
	inv.set_slot(3, _mk(&"minecraft:redstone", 1))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 2))
	var state := {}
	state = _brew_run(inv, state)
	for i in range(3):
		var fx: Array = inv.get_slot(i).data.get("effects", [])
		assert_eq(int((fx[0] as Dictionary).get("duration")), 9601, "红石延长 ×2.667")
	inv.set_slot(3, _mk(&"minecraft:glowstone_dust", 2))
	assert_false(_Brew.can_brew(inv), "延长过的药水不能再强化（原版：延长与强化只能选一样）")
	state = _brew_run(inv, state)
	for i in range(3):
		var fx2: Array = inv.get_slot(i).data.get("effects", [])
		assert_eq(int((fx2[0] as Dictionary).get("amplifier")), 0, "延长过的药水吃不到强化")
		assert_eq(int((fx2[0] as Dictionary).get("duration")), 9601, "延长过的药水时长不变")
	assert_eq(inv.get_slot(3).count, 2, "不成立的投放不消耗萤石")
	inv.set_slot(3, _mk(&"minecraft:gunpowder", 1))
	state = _brew_run(inv, state)
	assert_true(bool(inv.get_slot(0).data.get("splash", false)), "延长过的药水仍可转喷溅")
	assert_eq(_potion(inv, 0), "swiftness", "转喷溅不改药水种类")
	assert_eq(inv.get_slot(4).count, 1, "未再点火药")
	assert_eq(int(state.get("fuel")), 18, "两次成立的酿造耗 2 点充能，不成立的那次不耗")
	var inv2 := McInventory.new(5)
	inv2.set_slot(0, _swift(0, 3600))
	inv2.set_slot(1, _swift(0, 3600))
	inv2.set_slot(2, _swift(0, 3600))
	inv2.set_slot(3, _mk(&"minecraft:glowstone_dust", 1))
	inv2.set_slot(4, _mk(&"minecraft:blaze_powder", 2))
	state = _brew_run(inv2, {})
	for i in range(3):
		var fx3: Array = inv2.get_slot(i).data.get("effects", [])
		assert_eq(int((fx3[0] as Dictionary).get("amplifier")), 1, "萤石升 1 级")
		assert_eq(int((fx3[0] as Dictionary).get("duration")), 1800, "萤石时长减半")
	inv2.set_slot(3, _mk(&"minecraft:redstone", 2))
	assert_false(_Brew.can_brew(inv2), "强化过的药水不能再延长（原版：延长与强化只能选一样）")
	state = _brew_run(inv2, state)
	for i in range(3):
		var fx4: Array = inv2.get_slot(i).data.get("effects", [])
		assert_eq(int((fx4[0] as Dictionary).get("duration")), 1800, "强化过的药水吃不到延长")
		assert_eq(int((fx4[0] as Dictionary).get("amplifier")), 1, "强化过的药水等级不变")
	assert_eq(inv2.get_slot(3).count, 2, "不成立的投放不消耗红石")
	inv2.set_slot(3, _mk(&"minecraft:gunpowder", 1))
	state = _brew_run(inv2, state)
	assert_true(bool(inv2.get_slot(0).data.get("splash", false)), "强化过的药水仍可转喷溅")
	assert_eq(int(state.get("fuel")), 18, "两次成立的酿造耗 2 点充能，不成立的那次不耗")


func test_brewing_potion_with_both_marks_is_left_alone() -> void:
	var legacy := _mk(&"minecraft:potion", 1, {
		"potion": "swiftness",
		"effects": [{"id": "minecraft:speed", "duration": 4800, "amplifier": 1}],
		"brewed": {"extend": true, "amplify": true},
	})
	var inv := McInventory.new(5)
	inv.set_slot(0, legacy)
	inv.set_slot(3, _mk(&"minecraft:redstone", 2))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	assert_false(_Brew.can_brew(inv), "旧存档里两样标记都有的药水不再吃红石")
	inv.set_slot(3, _mk(&"minecraft:glowstone_dust", 2))
	assert_false(_Brew.can_brew(inv), "也不再吃萤石")
	var state := _brew_run(inv, {})
	var fx: Array = inv.get_slot(0).data["effects"]
	assert_eq(int((fx[0] as Dictionary).get("amplifier")), 1, "等级保持存档时的样子")
	assert_eq(int((fx[0] as Dictionary).get("duration")), 4800, "时长保持存档时的样子")
	assert_eq(inv.get_slot(3).count, 2, "材料没被消耗")
	inv.set_slot(3, _mk(&"minecraft:gunpowder", 1))
	assert_true(_Brew.can_brew(inv), "仍可转喷溅")
	state = _brew_run(inv, state)
	assert_true(bool(inv.get_slot(0).data.get("splash", false)), "转喷溅成立")


func test_brewing_modifier_applies_once_per_potion() -> void:
	var inv := McInventory.new(5)
	inv.set_slot(0, _swift(0, 3600))
	inv.set_slot(1, _swift(0, 3600))
	inv.set_slot(3, _mk(&"minecraft:redstone", 2))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	var state := {}
	state = _brew_run(inv, state)
	var fx: Array = inv.get_slot(0).data["effects"]
	assert_eq(int((fx[0] as Dictionary).get("duration")), 9601, "首次红石延长生效")
	assert_false(_Brew.can_brew(inv), "延长过的药水不再吃红石")
	state = _brew_run(inv, state)
	var fx2: Array = inv.get_slot(0).data["effects"]
	assert_eq(int((fx2[0] as Dictionary).get("duration")), 9601, "二次投放时长不再叠乘")
	assert_eq(inv.get_slot(3).count, 1, "不成立的投放不消耗材料")
	var restored: Variant = JSON.parse_string(JSON.stringify(inv.get_slot(0).data))
	var inv2 := McInventory.new(5)
	inv2.set_slot(0, _mk(&"minecraft:potion", 1, restored))
	inv2.set_slot(3, _mk(&"minecraft:redstone", 1))
	inv2.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	assert_false(_Brew.can_brew(inv2), "标记随物品数据走：存档往返后仍不再吃红石")

	var inv3 := McInventory.new(5)
	inv3.set_slot(0, _swift(0, 3600))
	inv3.set_slot(1, _swift(0, 3600))
	inv3.set_slot(3, _mk(&"minecraft:glowstone_dust", 2))
	inv3.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	state = _brew_run(inv3, {})
	var fx3: Array = inv3.get_slot(0).data["effects"]
	assert_eq(int((fx3[0] as Dictionary).get("amplifier")), 1, "首次萤石升到 II")
	assert_false(_Brew.can_brew(inv3), "强化过的药水不再吃萤石")
	state = _brew_run(inv3, state)
	var fx4: Array = inv3.get_slot(0).data["effects"]
	assert_eq(int((fx4[0] as Dictionary).get("amplifier")), 1, "二次投放不再升到 III")
	assert_eq(inv3.get_slot(3).count, 1, "不成立的投放不消耗萤石")
	inv3.set_slot(3, _mk(&"minecraft:gunpowder", 2))
	state = _brew_run(inv3, state)
	assert_true(bool(inv3.get_slot(0).data.get("splash", false)), "火药转喷溅仍可用")
	assert_false(_Brew.can_brew(inv3), "喷溅药水不再吃火药")
	assert_eq(inv3.get_slot(3).count, 1, "喷溅后剩下的火药不被消耗")


func test_brewing_ignites_new_powder() -> void:
	var inv := McInventory.new(5)
	inv.set_slot(0, _bottle("water"))
	inv.set_slot(3, _mk(&"minecraft:nether_wart", 1))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	var state := {}
	state = _Brew.step(inv, state)
	assert_eq(int(state.get("fuel")), 20, "点燃烈焰粉充能 20")
	assert_eq(inv.get_slot(4).count, 0, "消耗 1 烈焰粉")
	assert_eq(int(state.get("brew")), 1, "同刻开始推进")
	state = _brew_run(inv, state)
	assert_eq(_potion(inv, 0), "awkward", "走满 400 刻酿成")


func test_brewing_guards() -> void:
	var inv := McInventory.new(5)
	assert_false(_Brew.can_brew(inv), "空台不可酿")
	var state := {}
	state = _Brew.step(inv, state)
	assert_eq(int(state.get("brew")), 0, "空台不推进")
	inv.set_slot(0, _bottle("water"))
	assert_false(_Brew.can_brew(inv), "缺材料不可酿")
	inv.set_slot(3, _mk(&"minecraft:dirt", 1))
	assert_false(_Brew.can_brew(inv), "无关材料不可酿")
	inv.set_slot(3, _mk(&"minecraft:nether_wart", 1))
	assert_true(_Brew.can_brew(inv), "配方成立前置")
	var state2 := {}
	state2 = _Brew.step(inv, state2)
	assert_eq(int(state2.get("brew")), 0, "无燃料不推进")
	assert_false(inv.get_slot(3).is_empty(), "无燃料不耗材料")


func test_brewing_progress_resets_without_work() -> void:
	var inv := McInventory.new(5)
	inv.set_slot(0, _bottle("water"))
	inv.set_slot(3, _mk(&"minecraft:nether_wart", 1))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	var state := {}
	for i in range(100):
		state = _Brew.step(inv, state)
	assert_eq(int(state.get("brew")), 100, "进度按刻推进")
	inv.set_slot(3, McStack.new())
	state = _Brew.step(inv, state)
	assert_eq(int(state.get("brew")), 0, "拿走材料进度清零")
	assert_eq(_potion(inv, 0), "water", "中断未酿成")
	assert_eq(int(state.get("fuel")), 20, "燃料保留")


func test_brewing_zero_brew_ticks_holds() -> void:
	var inv := McInventory.new(5)
	inv.set_slot(0, _bottle("water"))
	inv.set_slot(3, _mk(&"minecraft:nether_wart", 1))
	inv.set_slot(4, _mk(&"minecraft:blaze_powder", 1))
	var h := FX.push_rules({&"brew_ticks": 0})
	var state := {}
	state = _Brew.step(inv, state)
	assert_eq(int(state.get("brew")), 0, "brew_ticks ≤ 0 不推进")
	assert_eq(inv.get_slot(4).count, 1, "不推进也不点火")
	assert_false(inv.get_slot(3).is_empty(), "材料保留")
	FX.pop_rules(h)
