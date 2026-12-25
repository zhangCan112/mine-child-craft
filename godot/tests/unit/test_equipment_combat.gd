extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const Equip := preload("res://mc_engine/internal/equipment_combat.gd")

const VANILLA := "res://packs/vanilla"
const PACK := &"test:equip"
const FAST_TPS := 240
const ARMOR_FIRST := 16 * 2 + 4
const OFFHAND := 20 * 2

const ITEM_DEFS: Array = [
	["minecraft:iron_helmet", 165], ["minecraft:iron_chestplate", 240],
	["minecraft:iron_leggings", 225], ["minecraft:iron_boots", 195],
	["minecraft:diamond_helmet", 363], ["minecraft:diamond_chestplate", 528],
	["minecraft:diamond_leggings", 495], ["minecraft:diamond_boots", 429],
	["test:shield", 4, "shield"], ["test:bow", 384, "", {"type": "bow", "ammo_tag": "minecraft:arrows",
		"projectile": "minecraft:arrow"}],
]

var p: McPlayer = null
var _broke_n: int = 0

func before_each() -> void:
	_WorldReset.reset_all(self)
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	FX.register_defs()
	_register_pack_items()
	FX.put_column()
	FX.fill_floor(self)

func after_each() -> void:
	Engine.physics_ticks_per_second = 60
	Mc.items._rollback(PACK)
	_WorldReset.reset_all(self)
	p = null

func _on_item_broke(_pl, _id: StringName) -> void:
	_broke_n += 1

func _register_pack_items() -> void:
	Mc.packs._loading_id = PACK
	Mc.items._begin_pack(PACK)
	for entry_v in ITEM_DEFS:
		var entry: Array = entry_v
		var def := McItemDef.new()
		def.id = StringName(String(entry[0]))
		def.durability = int(entry[1])
		def.max_stack = 1
		if entry.size() > 2 and String(entry[2]) != "":
			var tags: Array[StringName] = [StringName(String(entry[2]))]
			def.tags = tags
		if entry.size() > 3 and entry[3] is Dictionary:
			def.tool = entry[3]
		Mc.items.register(def)
	Mc.items._end_pack()
	Mc.packs._loading_id = &""

func _player_at(pos: Vector3) -> McPlayer:
	p = FX.make_player(self, pos)
	p.rotation = Vector3.ZERO
	return p

func _wait_physics() -> void:
	await get_tree().physics_frame
	await get_tree().physics_frame

func _ticks(n: int) -> void:
	var pl: McPlayer = p
	for i in range(n):
		var frames := 0
		while int(pl.get("_f")) == 0:
			await get_tree().physics_frame
		while int(pl.get("_f")) != 0:
			await get_tree().physics_frame
			frames += 1
			if frames > 720:
				fail_test("等待玩家刻超时（McPlayer._f 未回 0）")
				return
	await get_tree().process_frame

func _charge(t: int) -> void:
	p.set("_last_attack_tick", int(Mc.clock.tick_count) - t)

func _zombie_at(pos: Vector3) -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", pos)
	assert_ne(e, null)
	if e != null:
		for s_v in (e._selector._slots as Array).duplicate():
			e.remove_goal(s_v["goal"] as McGoal)
		e.data.erase("armor")
	return e

func _equip_iron() -> void:
	p.inventory.set_slot(ARMOR_FIRST, Mc.items.stack(&"minecraft:iron_boots", 1))
	p.inventory.set_slot(ARMOR_FIRST + 1, Mc.items.stack(&"minecraft:iron_leggings", 1))
	p.inventory.set_slot(ARMOR_FIRST + 2, Mc.items.stack(&"minecraft:iron_chestplate", 1))
	p.inventory.set_slot(ARMOR_FIRST + 3, Mc.items.stack(&"minecraft:iron_helmet", 1))

func _equip_diamond(data: Dictionary = {}) -> void:
	p.inventory.set_slot(ARMOR_FIRST, Mc.items.stack(&"minecraft:diamond_boots", 1, data))
	p.inventory.set_slot(ARMOR_FIRST + 1, Mc.items.stack(&"minecraft:diamond_leggings", 1, data))
	p.inventory.set_slot(ARMOR_FIRST + 2, Mc.items.stack(&"minecraft:diamond_chestplate", 1, data))
	p.inventory.set_slot(ARMOR_FIRST + 3, Mc.items.stack(&"minecraft:diamond_helmet", 1, data))

func test_inventory_41_slots_add_stays_main_area() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	assert_eq(p.inventory.size, 41, "玩家库存 41 格")
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1)
	for i in range(ARMOR_FIRST):
		p.inventory.set_slot(i, sword)
	var left: int = p.inventory.add(Mc.items.stack(&"minecraft:wooden_sword", 1))
	assert_eq(left, 1, "0..35 满仓时 add 返回剩余 1")
	for i in range(ARMOR_FIRST, OFFHAND + 1):
		assert_true(p.inventory.get_slot(i).is_empty(), "add 不侵占格 %d" % i)
	p.inventory.set_slot(ARMOR_FIRST, Mc.items.stack(&"minecraft:iron_boots", 1))
	p.inventory.set_slot(OFFHAND, Mc.items.stack(&"test:shield", 1))
	assert_false(p.inventory.get_slot(ARMOR_FIRST).is_empty(), "可直写靴格 36")
	assert_false(p.inventory.get_slot(OFFHAND).is_empty(), "可直写副手格 40")

func test_iron_armor_formula_and_durability() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	_equip_iron()
	var stats := Equip.armor_stats(p.inventory)
	assert_almost_eq(float(stats["defense"]), 15.0, 0.0001, "铁甲四件防御 = 15")
	assert_almost_eq(float(stats["toughness"]), 0.0, 0.0001, "铁甲韧性 = 0")
	assert_eq(int(stats["epf"]), 0, "无附魔 EPF = 0")
	assert_true(p.damage(5.0, {"kind": &"attack"}), "有甲受击返回 true")
	assert_almost_eq(20.0 - float(p.health), 2.5, 0.001, "15 防 → 5 × (1 − 12.5/25) = 2.5")
	for i in range(ARMOR_FIRST, ARMOR_FIRST + 4):
		assert_eq(int(p.inventory.get_slot(i).data.get("damage", 0)), 1,
			"受击各甲耐久 +1")
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	assert_true(p.damage(3.0, {"kind": &"void"}), "虚空伤害绕甲")
	assert_almost_eq(20.0 - float(p.health), 5.5, 0.001, "虚空 3.0 全额 → 累计 5.5")
	for i in range(ARMOR_FIRST, ARMOR_FIRST + 4):
		assert_eq(int(p.inventory.get_slot(i).data.get("damage", 0)), 1, "绕甲伤不扣耐久")
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	assert_true(p.damage(4.0, {"kind": &"attack"}), "无敌帧过期后再受击")
	assert_almost_eq(20.0 - float(p.health), 7.42, 0.001,
		"4 × (1 − 13/25) = 1.92 → 累计 2.5 + 3.0 + 1.92")
	for i in range(ARMOR_FIRST, ARMOR_FIRST + 4):
		assert_eq(int(p.inventory.get_slot(i).data.get("damage", 0)), 2, "物理伤再各扣 1 耐久")

func test_fall_damage_bypasses_armor_and_wears_nothing() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	_equip_iron()
	assert_true(p.damage(10.0, {"kind": &"fall"}), "摔落受击返回 true")
	assert_almost_eq(20.0 - float(p.health), 10.0, 0.001, "摔落不吃护甲：15 防铁甲下仍全额 10")
	for i in range(ARMOR_FIRST, ARMOR_FIRST + 4):
		assert_eq(int(p.inventory.get_slot(i).data.get("damage", 0)), 0, "摔落不磨损护甲：%d" % i)

func test_diamond_toughness_and_protection_epf() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	_equip_diamond({"enchants": {"protection": 3}})
	var stats := Equip.armor_stats(p.inventory)
	assert_almost_eq(float(stats["defense"]), 20.0, 0.0001, "钻石四件防御 = 20")
	assert_almost_eq(float(stats["toughness"]), 8.0, 0.0001, "钻石四件韧性 = 8")
	assert_eq(int(stats["epf"]), 12, "保护 III × 4 → EPF 12")
	assert_true(p.damage(5.0, {"kind": &"attack"}), "钻甲受击")
	assert_almost_eq(20.0 - float(p.health), 0.65, 0.001,
		"5×(1−18.75/25)=1.25 → ×(1−12/25) = 0.65")

func test_armor_durability_break_emits_item_broke() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	var boots := Mc.items.stack(&"minecraft:iron_boots", 1)
	boots.data["damage"] = int((Mc.items.get_def(boots.item_id) as McItemDef).durability) - 1
	p.inventory.set_slot(ARMOR_FIRST, boots)
	_broke_n = 0
	Mc.events.on(&"item_broke", _on_item_broke)
	assert_true(p.damage(4.0, {"kind": &"attack"}), "破甲前最后一击")
	assert_eq(_broke_n, 1, "耐久到限 → item_broke 1 次")
	assert_true(p.inventory.get_slot(ARMOR_FIRST).is_empty(), "碎甲 → 槽空")

func test_zero_pack_armor_values_empty_no_reduction() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	_equip_iron()
	Mc.packs.unload(&"vanilla")
	var stats := Equip.armor_stats(p.inventory)
	assert_almost_eq(float(stats["defense"]), 0.0, 0.0001, "零包 armor_values 空 → 防御 0")
	assert_almost_eq(float(stats["toughness"]), 0.0, 0.0001, "零包韧性 0")
	assert_eq(int(stats["epf"]), 0, "零包 EPF 0")
	assert_true(p.damage(5.0, {"kind": &"attack"}), "零包受击")
	assert_almost_eq(20.0 - float(p.health), 5.0, 0.001, "零包零减伤 → 全额 5.0")

func test_right_click_equips_armor_into_empty_slot() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	var cases := [["minecraft:iron_helmet", 0], ["minecraft:iron_chestplate", 1],
		["minecraft:iron_leggings", 2], ["minecraft:iron_boots", 3]]
	for c_v in cases:
		var c: Array = c_v
		var id := StringName(String(c[0]))
		for i in range(4):
			p.inventory.set_slot(ARMOR_FIRST + i, McStack.new())
		p.inventory.set_slot(0, Mc.items.stack(id, 1))
		p.selected_slot = 0
		assert_true(p._try_use(null), "右键 %s 算一次使用" % id)
		assert_eq(p.inventory.get_slot(ARMOR_FIRST + int(c[1])).item_id, id, "%s 进了对应盔甲格" % id)
		assert_true(p.inventory.get_slot(0).is_empty(), "%s 离开手" % id)
	var elytra := &"minecraft:elytra"
	p.inventory.set_slot(ARMOR_FIRST + 1, McStack.new())
	p.inventory.set_slot(0, Mc.items.stack(elytra, 1))
	assert_true(p._try_use(null), "右键鞘翅")
	assert_eq(p.inventory.get_slot(ARMOR_FIRST + 1).item_id, elytra, "鞘翅进胸甲位")
	assert_true(p.inventory.get_slot(0).is_empty(), "鞘翅离开手")

func test_right_click_armor_keeps_hand_when_slot_taken_or_not_armor() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	p.inventory.set_slot(ARMOR_FIRST, Mc.items.stack(&"minecraft:diamond_helmet", 1))
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:iron_helmet", 1))
	p.selected_slot = 0
	assert_false(p._try_use(null), "头盔位已占 → 右键什么也不发生")
	assert_eq(p.inventory.get_slot(0).item_id, &"minecraft:iron_helmet", "铁头盔还在手上")
	assert_eq(p.inventory.get_slot(ARMOR_FIRST).item_id, &"minecraft:diamond_helmet", "钻头盔没被换下")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:stick", 3))
	assert_false(p._try_use(null), "非盔甲不走装备")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "木棍不动")

func test_shield_blocks_front_not_back() -> void:
	var zs := _zombie_at(Vector3(4.5, 0.1, 2.5))
	_player_at(Vector3(4.5, 0.1, 4.5))
	p.inventory.set_slot(OFFHAND, Mc.items.stack(&"test:shield", 1))
	assert_true(p.damage(6.0, {"kind": &"attack", "attacker": zs}), "未举盾 → 正常掉血")
	assert_almost_eq(float(p.health), 14.0, 0.001, "无格挡 6 伤 → 14")
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	p.set("_shield_blocking", true)
	assert_false(p.damage(6.0, {"kind": &"attack", "attacker": zs}), "举盾面击 → 抵消")
	assert_almost_eq(float(p.health), 14.0, 0.001, "格挡 → 零伤")
	assert_eq(int(p.inventory.get_slot(OFFHAND).data.get("damage", 0)), 1, "盾牌耐久 +1")
	zs.teleport(Vector3(4.5, 0.1, 6.5))
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	assert_true(p.damage(6.0, {"kind": &"attack", "attacker": zs}), "背击 → 正常掉血")
	assert_almost_eq(float(p.health), 8.0, 0.001, "背击 6 伤 → 8")
	assert_eq(int(p.inventory.get_slot(OFFHAND).data.get("damage", 0)), 1, "背击不扣盾耐久")

func test_shield_break_after_durability() -> void:
	var zs := _zombie_at(Vector3(4.5, 0.1, 2.5))
	_player_at(Vector3(4.5, 0.1, 4.5))
	p.inventory.set_slot(OFFHAND, Mc.items.stack(&"test:shield", 1))
	p.set("_shield_blocking", true)
	_broke_n = 0
	Mc.events.on(&"item_broke", _on_item_broke)
	for i in range(4):
		assert_false(p.damage(2.0, {"kind": &"attack", "attacker": zs}),
			"第 %d 次格挡 → 返回 false" % (i + 1))
	assert_almost_eq(float(p.health), 20.0, 0.001, "全程格挡 → 零伤")
	assert_eq(_broke_n, 1, "盾耐久 4 用尽 → item_broke 1 次")
	assert_true(p.inventory.get_slot(OFFHAND).is_empty(), "碎盾 → 副手空")

func test_sword_sweep_and_sharpness() -> void:
	var z1 := _zombie_at(Vector3(8.0, 0.1, 6.5))
	var z2 := _zombie_at(Vector3(9.3, 0.1, 7.2))
	_player_at(Vector3(8.0, 0.1, 8.0))
	await _ticks(6)
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 3}}))
	p.selected_slot = 0
	_charge(10000)
	var hp1 := float(z1.health)
	var hp2 := float(z2.health)
	var d := p.attack()
	assert_almost_eq(d, 6.0, 0.001, "锋利 III 木剑满充 → (4 + 2) × 1 = 6")
	assert_almost_eq(float(z1.health), hp1 - 6.0, 0.01, "主目标全额 6")
	assert_almost_eq(hp2 - float(z2.health), 3.0, 0.01, "横扫伤 = 1 + 4 × 0.5 = 3")
	z1.teleport(Vector3(8.0, 0.1, 6.5))
	z1.set("_v", Vector3.ZERO)
	z1.set("_invuln", 0)
	z1.set("_last_damage", 0.0)
	z1.heal(20.0)
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1))
	await _wait_physics()
	_charge(10000)
	var d2 := p.attack()
	assert_almost_eq(d2, 4.0, 0.001, "白板木剑满充 → 4")
	assert_gt(d, d2, "锋利附魔伤害高于白板")

func test_effect_mods_consumed_in_damage_and_attack() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	assert_true(p.damage(4.0, {"kind": &"attack"}), "无甲受击")
	assert_almost_eq(20.0 - float(p.health), 4.0, 0.0001, "无效果 → damage_taken_mult 恒 1 全额")
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	p.set("_effect_mods", {"damage_taken_mult": 0.5, "fire_immune": true})
	assert_true(p.damage(4.0, {"kind": &"attack"}), "受击（0.5 倍）")
	assert_almost_eq(16.0 - float(p.health), 2.0, 0.0001, "damage_taken_mult 0.5 → 折半")
	assert_false(p.damage(3.0, {"kind": &"on_fire"}), "fire_immune → 火伤免疫")
	assert_almost_eq(float(p.health), 14.0, 0.0001, "火伤为零")
	var zs := _zombie_at(Vector3(4.5, 0.1, 2.5))
	await _wait_physics()
	_charge(10000)
	p.set("_effect_mods", {"damage_add": 3.0})
	assert_almost_eq(p.attack(), 4.0, 0.001, "空手 1 + damage_add 3 → 4")

func test_bow_power_curve() -> void:
	assert_almost_eq(float(Equip.bow_power(0)), 0.0, 0.0001, "0 蓄力 → 0")
	assert_almost_eq(float(Equip.bow_power(20)), 1.0, 0.0001, "满蓄 20 → 1.0")
	assert_almost_eq(float(Equip.bow_power(10)), 0.4167, 0.001,
		"半蓄 → (0.25 + 1)/3 = 0.4167（票面 0.583 记偏差）")
	assert_almost_eq(float(Equip.bow_power(100)), 1.0, 0.0001, "过蓄钳 1.0")
	var h := FX.push_rules({"bow_draw_ticks": 0})
	assert_almost_eq(float(Equip.bow_power(10)), 0.0, 0.0001, "draw 0 → 0（零包口径）")
	FX.pop_rules(h)

func test_bow_fire_consumes_arrow() -> void:
	_player_at(Vector3(4.5, 0.1, 4.5))
	await _wait_physics()
	p.inventory.set_slot(0, Mc.items.stack(&"test:bow", 1))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 5))
	p.selected_slot = 0
	Input.action_press(&"mc_use")
	await _ticks(22)
	Input.action_release(&"mc_use")
	var arrow_e: McEntity = null
	for i in range(30):
		await get_tree().physics_frame
		for e_v in Mc.entities.all():
			var e := e_v as McEntity
			if e != null and e.def.id == &"minecraft:arrow":
				arrow_e = e
				break
		if arrow_e != null:
			break
	assert_ne(arrow_e, null, "释放 → 生成箭实体")
	if arrow_e != null:
		assert_almost_eq(float(arrow_e.data.get("damage", 0.0)), 9.0, 0.001,
			"满蓄伤害 = bow_max_damage 9")
		assert_almost_eq(arrow_e.velocity.z, -60.0, 0.5,
			"满蓄初速 = bow_max_speed 3 格/刻 × 20 沿视线（velocity = _v × 20）")
		assert_eq(arrow_e.data.get("owner"), p, "owner = 玩家")
	assert_eq(int(p.inventory.get_slot(1).count), 4, "消耗 1 支箭")
	p.set("_game_mode", &"creative")
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 3))
	Input.action_press(&"mc_use")
	await _ticks(22)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(int(p.inventory.get_slot(1).count), 3, "creative 不耗箭")
	p.set("_game_mode", &"survival")
	p.inventory.set_slot(1, McStack.new())
	Input.action_press(&"mc_use")
	await _ticks(3)
	Input.action_release(&"mc_use")
	await _ticks(1)
	var arrow_n := 0
	for e2_v in Mc.entities.all():
		var e2 := e2_v as McEntity
		if e2 != null and e2.def.id == &"minecraft:arrow":
			arrow_n += 1
	assert_eq(arrow_n, 2, "无箭不发射（仍 2 支：满蓄 + creative）")
