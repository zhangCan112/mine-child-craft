extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Effects := preload("res://mc_engine/internal/status_effects.gd")
const _Enchant := preload("res://mc_engine/internal/enchant_engine.gd")
const _NightVision := preload("res://mc_engine/internal/night_vision.gd")
const _Brew := preload("res://mc_engine/internal/brewing_engine.gd")
const _M5 := preload("res://packs/vanilla/m5_survival.gd")
const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const ABSORPTION := &"minecraft:absorption"
const RESISTANCE := &"minecraft:resistance"
const NIGHT_VISION := &"minecraft:night_vision"
const INVISIBILITY := &"minecraft:invisibility"
const SPEED := &"minecraft:speed"
const STRENGTH := &"minecraft:strength"
const WEAKNESS := &"minecraft:weakness"
const JUMP_BOOST := &"minecraft:jump_boost"
const BOOTS_SLOT := 16 * 2 + 4 + 4 - 1

var p: McPlayer = null
var _holder: Node = null

func before_each() -> void:
	Engine.physics_ticks_per_second = 240
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	_holder = Node.new()
	add_child(_holder)
	FX.fill_floor(_holder)
	p = FX.make_player(self, Vector3(8.0, 0.1, 8.0))
	p.rotation = Vector3.ZERO

func after_each() -> void:
	Input.action_release(&"mc_use")
	Engine.physics_ticks_per_second = 60
	Mc.game.player = null
	if p != null and is_instance_valid(p):
		p.free()
	p = null
	if _holder != null and is_instance_valid(_holder):
		_holder.free()
	_holder = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _zombie() -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.0, 0.1, 6.5))
	assert_ne(e, null, "僵尸就位")
	if e != null:
		for s_v in (e._selector._slots as Array).duplicate():
			e.remove_goal(s_v["goal"] as McGoal)
	return e

func _ench(id: StringName, enchants: Dictionary) -> McStack:
	return Mc.items.stack(id, 1, {"enchants": enchants})

func _has(effects: Array, id: StringName) -> Dictionary:
	for ef_v: Variant in effects:
		if ef_v is Dictionary and StringName(String((ef_v as Dictionary).get("id", ""))) == id:
			return ef_v
	return {}

func test_absorption_shield_absorbs_damage_first() -> void:
	p.add_effect(ABSORPTION, 100, 0)
	p._effects_tick()
	assert_almost_eq(float(p.get("_absorption")), 4.0, 0.001, "吸收 I = 4 HP 护盾")
	p.damage(6.0, {"kind": &"attack"})
	assert_almost_eq(p.health, 18.0, 0.001, "6 伤：护盾吃 4，生命只扣 2")
	assert_almost_eq(float(p.get("_absorption")), 0.0, 0.001, "护盾耗尽")
	p.set("_invuln", 0)
	p.damage(3.0, {"kind": &"attack"})
	assert_almost_eq(p.health, 15.0, 0.001, "护盾没了按实扣")
	p.remove_effect(ABSORPTION)
	p._effects_tick()
	assert_almost_eq(float(p.get("_absorption")), 0.0, 0.001, "效果移除后护盾清零")

func test_resistance_covers_magic_but_not_starvation() -> void:
	p.add_effect(RESISTANCE, 100, 0)
	p._effects_tick()
	p.damage(10.0, {"kind": &"magic"})
	assert_almost_eq(20.0 - p.health, 8.0, 0.01, "抗性 I：魔法伤 10 → 8（旧实现绕过盔甲的类型不吃抗性）")
	p.set("_invuln", 0)
	p.damage(1.0, {"kind": &"starvation"})
	assert_almost_eq(20.0 - p.health, 9.0, 0.01, "饥饿伤害不受抗性影响")
	p.set("_invuln", 0)
	p.add_effect(RESISTANCE, 100, 4)
	p._effects_tick()
	p.damage(10.0, {"kind": &"attack"})
	assert_almost_eq(20.0 - p.health, 9.0 + 2.0, 0.01, "抗性 V 封顶 80%")

func test_creative_mode_ticks_effects_and_night_vision() -> void:
	p.set("_game_mode", &"creative")
	p.add_effect(NIGHT_VISION, 100, 0)
	p.add_effect(SPEED, 100, 0)
	p._effects_tick()
	assert_true(_NightVision.active(), "创造模式效果照常生效")
	assert_almost_eq(float(Mc.world.block_material.get_shader_parameter(&"night_vision")), 1.0, 0.001,
		"夜视 uniform 置 1")
	assert_almost_eq(float((p.get("_effect_mods") as Dictionary).get("speed_mult", 1.0)), 1.2, 0.001,
		"速度修饰在创造模式同样产出")
	assert_false(p.damage(10.0, {"kind": &"attack"}), "创造模式仍免伤")
	assert_almost_eq(p.health, 20.0, 0.001, "生命不变")
	p.remove_effect(NIGHT_VISION)
	p._effects_tick()
	assert_false(_NightVision.active(), "夜视过期即关")
	assert_almost_eq(float(Mc.world.block_material.get_shader_parameter(&"night_vision")), 0.0, 0.001,
		"夜视 uniform 归 0")

func test_invisibility_lowers_mob_detection() -> void:
	var z := _zombie()
	if z == null:
		return
	z.teleport(Vector3(8.0, 0.1, 3.0))
	await FX.push_ticks(self, 1)
	var aim := p.global_position + Vector3(0, 1.0, 0)
	assert_true(z.can_see(aim), "无隐身：5 格外照常看见")
	p.add_effect(INVISIBILITY, 100, 0)
	p._effects_tick()
	assert_false(z.can_see(aim), "隐身：5 格外看不见")
	p.teleport(Vector3(8.0, 0.1, 5.0))
	await FX.push_ticks(self, 1)
	assert_true(z.can_see(p.global_position + Vector3(0, 1.0, 0)), "隐身：贴到 2 格内仍被发现")

func test_mob_resistance_absorption_and_strength_weakness() -> void:
	var z := _zombie()
	if z == null:
		return
	z.data.erase("armor")
	z.add_effect(RESISTANCE, 100, 0)
	z.add_effect(ABSORPTION, 100, 0)
	z._tick_mob()
	assert_almost_eq(float(z.get("_absorption")), 4.0, 0.001, "怪物也获得吸收护盾")
	z.damage(10.0, {"kind": &"attack"})
	assert_almost_eq(20.0 - z.health, 10.0 * 0.8 - 4.0, 0.01, "抗性先减 20%，护盾再吃 4")
	z._tick_mob()
	assert_almost_eq(float(z.get("_absorption")), 0.0, 0.001, "护盾耗尽")
	assert_almost_eq(_RU.damage_bonus(z), 0.0, 0.001, "无力量 / 虚弱 → 0")
	z.add_effect(STRENGTH, 100, 0)
	assert_almost_eq(_RU.damage_bonus(z), 3.0, 0.001, "力量 I：近战 +3")
	z.add_effect(WEAKNESS, 100, 1)
	assert_almost_eq(_RU.damage_bonus(z), 3.0 - 8.0, 0.001, "虚弱 II：−8")
	z.add_effect(JUMP_BOOST, 100, 1)
	z._tick_mob()
	assert_almost_eq(float((z.get("_effect_mods") as Dictionary).get("jump_add", 0.0)), 0.2, 0.001,
		"跳跃提升 II：+0.2")
	p.add_effect(JUMP_BOOST, 100, 0)
	p._effects_tick()
	assert_almost_eq(float((p._rules() as Dictionary).get("jump_velocity")),
		float(_rule_jump()) + 0.1, 0.001, "玩家跳跃初速 +0.1")

func _rule_jump() -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(&"jump_velocity", 0.0) if cb.is_valid() else 0.0

func test_splash_potion_hits_everyone_with_falloff() -> void:
	await FX.push_ticks(self, 1)
	var fx := [{"id": "minecraft:slowness", "duration": 300, "amplifier": 0}]
	var at := p.global_position + Vector3(0, 1.0, 0)
	var pot := Mc.entities.spawn(&"minecraft:splash_potion", at,
		{"owner": p, "damage": 0.0, "splash_radius": 4.0, "effects": fx})
	assert_ne(pot, null, "喷溅药水就位")
	if pot == null:
		return
	pot._projectile_hit(p.global_position + Vector3(0, 0, -1.0), null)
	var got := _has(p.get_effects(), &"minecraft:slowness")
	assert_false(got.is_empty(), "投掷者自己也在溅射范围内并吃到效果")
	assert_eq(int(got.get("duration", -1)), 225, "时长 300 × (1 − 1 格 / 4) = 225")
	assert_almost_eq(p.health, 20.0, 0.001, "载荷伤害 0 的喷溅不扣血")
	var pot2 := Mc.entities.spawn(&"minecraft:splash_potion", at,
		{"owner": p, "damage": 6.0, "splash_radius": 4.0})
	assert_ne(pot2, null)
	if pot2 == null:
		return
	pot2._projectile_hit(at, null)
	assert_almost_eq(20.0 - p.health, 6.0, 0.01, "载荷伤害按数值结算")

func test_unbreaking_reduces_durability_loss() -> void:
	var stack := _ench(&"minecraft:iron_pickaxe", {"unbreaking": 2})
	var kept := 0
	for i in range(300):
		stack.data["damage"] = i
		if _Enchant.roll_durability(stack):
			kept += 1
	assert_between(kept, 70, 130, "耐久 II：300 次里约 1/3（100）真的扣耐久")
	stack.data["enchants"] = {}
	stack.data["damage"] = 0
	var plain := 0
	for i in range(20):
		stack.data["damage"] = i
		if _Enchant.roll_durability(stack):
			plain += 1
	assert_eq(plain, 20, "无附魔每次都扣")

func test_mending_repairs_with_xp() -> void:
	var stack := _ench(&"minecraft:iron_pickaxe", {"mending": 1})
	stack.data["damage"] = 20
	p.inventory.set_slot(0, stack)
	p.selected_slot = 0
	p.add_xp(5)
	assert_eq(int(stack.data["damage"]), 10, "5 点经验修 10 点耐久")
	assert_eq(p.xp_points, 0, "用于修补的经验不再计入升级")
	p.add_xp(3)
	assert_eq(int(stack.data["damage"]), 4, "再 3 点修 6")
	p.add_xp(100)
	assert_eq(int(stack.data["damage"]), 0, "修满即停")

func test_smite_and_fire_aspect_on_attack() -> void:
	var z := _zombie()
	if z == null:
		return
	p.inventory.set_slot(0, _ench(&"minecraft:iron_sword", {"smite": 2, "fire_aspect": 1}))
	p.selected_slot = 0
	p.set("_last_attack_tick", int(Mc.clock.tick_count) - 10000)
	var dmg := p.attack()
	assert_almost_eq(dmg, 6.0 + 5.0, 0.01, "铁剑 6 + 亡灵杀手 II 2.5×2")
	assert_true(bool(z.data.get("burning", false)), "火焰附加点燃亡灵")
	assert_eq(int(z.data.get("_fire", 0)), 80, "火焰附加 I 燃烧 4 秒 = 80 刻")

func test_knockback_enchant_pushes_harder() -> void:
	var z := _zombie()
	if z == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1))
	p.selected_slot = 0
	p.set("_last_attack_tick", int(Mc.clock.tick_count) - 10000)
	p.attack()
	var plain: Vector3 = z.get("_kb")
	z._kb = Vector3.ZERO
	z.set("_invuln", 0)
	z.set("_last_damage", 0.0)
	p.inventory.set_slot(0, _ench(&"minecraft:iron_sword", {"knockback": 2}))
	p.set("_last_attack_tick", int(Mc.clock.tick_count) - 10000)
	p.attack()
	var pushed: Vector3 = z.get("_kb")
	assert_gt(pushed.length(), plain.length() + 0.5, "击退 II：水平击退 +1.0")

func test_power_and_infinity_bow() -> void:
	p.inventory.set_slot(0, _ench(&"minecraft:bow", {"power": 2}))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 1))
	p.selected_slot = 0
	var proj := p._fire_bow(20)
	assert_ne(proj, null, "力量 II 弓射出")
	if proj != null:
		assert_almost_eq(float(proj.data["damage"]), 9.0 * 1.75, 0.01, "9 × (1 + 0.25 × 3)")
	assert_eq(int(p.inventory.get_slot(1).count), 0, "箭被消耗")
	p.inventory.set_slot(0, _ench(&"minecraft:bow", {"infinity": 1}))
	assert_eq(p._fire_bow(20), null, "无限弓（Java 口径）背包无箭仍射不出")
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 1))
	assert_ne(p._fire_bow(20), null, "有箭即可射")
	assert_eq(int(p.inventory.get_slot(1).count), 1, "无限不耗箭")

func test_bow_reads_ammo_and_projectile_from_item_def() -> void:
	var pack := &"test:bow_data"
	Mc.packs._loading_id = pack
	Mc.items._begin_pack(pack)
	var dart := McItemDef.new()
	dart.id = &"test:dart"
	dart.tags = [&"test:darts"] as Array[StringName]
	Mc.items.register(dart)
	var launcher := McItemDef.new()
	launcher.id = &"test:dart_bow"
	launcher.max_stack = 1
	launcher.durability = 64
	launcher.tool = {"type": "bow", "ammo_tag": "test:darts", "projectile": "minecraft:arrow"}
	Mc.items.register(launcher)
	var blank := McItemDef.new()
	blank.id = &"test:blank_bow"
	blank.max_stack = 1
	blank.durability = 64
	blank.tool = {"type": "bow"}
	Mc.items.register(blank)
	Mc.items._end_pack()
	Mc.packs._loading_id = &""
	p.inventory.set_slot(0, Mc.items.stack(&"test:dart_bow", 1))
	p.inventory.set_slot(1, Mc.items.stack(&"test:dart", 3))
	p.selected_slot = 0
	var proj := p._fire_bow(20)
	assert_ne(proj, null, "自定义弓按物品定义的弹药标签找弹药")
	if proj != null:
		assert_eq(proj.def.id, &"minecraft:arrow", "射出物品定义声明的投射物")
	assert_eq(int(p.inventory.get_slot(1).count), 2, "自定义弹药被消耗")
	p.inventory.set_slot(0, Mc.items.stack(&"test:blank_bow", 1))
	assert_eq(p._fire_bow(20), null, "未声明投射物的弓静默不射")
	assert_eq(int(p.inventory.get_slot(1).count), 2, "静默不耗弹药")
	Mc.items._rollback(pack)

func test_feather_falling_softens_fall_damage() -> void:
	var boots := Mc.items.stack(&"minecraft:iron_boots", 1)
	p.inventory.set_slot(BOOTS_SLOT, boots)
	p.damage(10.0, {"kind": &"fall"})
	var plain := 20.0 - p.health
	assert_almost_eq(plain, 10.0, 0.01, "摔落不吃铁靴 2 防：全额 10")
	p.heal(20.0)
	p.set("_invuln", 0)
	boots.data["enchants"] = {"feather_falling": 4}
	p.inventory.set_slot(BOOTS_SLOT, boots)
	p.damage(10.0, {"kind": &"fall"})
	var soft := 20.0 - p.health
	assert_almost_eq(soft, 10.0 * (1.0 - 12.0 / 25.0), 0.01, "摔落缓冲 IV：EPF 12 → 10 × 0.52")

func test_efficiency_silk_touch_and_fortune() -> void:
	var bcb := Mc.hooks.get_hook(&"break_ticks")
	var dcb := Mc.hooks.get_hook(&"block_drops")
	assert_true(bcb.is_valid() and dcb.is_valid(), "钩子就位")
	var ctx := {"is_underwater": false, "is_on_ground": true, "haste": 0, "mining_fatigue": 0}
	var stone := Mc.blocks.state(&"minecraft:stone")
	var pick := Mc.items.stack(&"minecraft:iron_pickaxe", 1)
	var base := int(bcb.call(stone, pick, ctx))
	pick.data["enchants"] = {"efficiency": 4}
	var fast := int(bcb.call(stone, pick, ctx))
	assert_eq(base, 8, "铁镐挖石头基线 8 刻")
	assert_eq(fast, 2, "效率 IV：速度 6 + 17 → 2 刻")
	pick.data["enchants"] = {"silk_touch": 1}
	var drops: Array = dcb.call(stone, pick, &"player_break")
	assert_eq(drops.size(), 1, "精准采集掉 1 件")
	if drops.size() == 1:
		assert_eq((drops[0] as McStack).item_id, &"minecraft:stone", "精准采集掉石头本身")
	assert_eq((dcb.call(Mc.blocks.state(&"minecraft:coal_ore"), pick, &"player_break") as Array)[0].item_id,
		&"minecraft:coal_ore", "精准采集掉矿石方块本身")
	var glass := Mc.blocks.state(&"minecraft:glass")
	assert_eq((dcb.call(glass, McStack.new(), &"player_break") as Array).size(), 0, "玻璃无精准采集不掉落")
	assert_eq((dcb.call(glass, pick, &"player_break") as Array)[0].item_id, &"minecraft:glass", "精准采集掉玻璃")
	assert_eq((dcb.call(stone, Mc.items.stack(&"minecraft:iron_pickaxe", 1), &"player_break") as Array)[0].item_id,
		&"minecraft:cobblestone", "普通挖掘仍掉圆石")
	var wood_silk := _ench(&"minecraft:wooden_pickaxe", {"silk_touch": 1})
	assert_eq((dcb.call(Mc.blocks.state(&"minecraft:iron_ore"), wood_silk, &"player_break") as Array).size(),
		0, "精准采集不越过工具等级")
	var fortune := _ench(&"minecraft:iron_pickaxe", {"fortune": 3})
	var coal: Array = dcb.call(Mc.blocks.state(&"minecraft:coal_ore"), fortune, &"player_break")
	assert_between(int((coal[0] as McStack).count), 1, 4, "时运 III：煤 1–4")
	var wheat7 := Mc.blocks.state(&"minecraft:wheat", {&"age": 7})
	var ripe: Array = dcb.call(wheat7, McStack.new(), &"player_break")
	assert_eq(_count_of(ripe, &"minecraft:wheat"), 1, "成熟小麦掉小麦")
	assert_between(_count_of(ripe, &"minecraft:wheat_seeds"), 1, 3, "成熟小麦种子 1–3")
	var green: Array = dcb.call(Mc.blocks.state(&"minecraft:wheat", {&"age": 3}), McStack.new(), &"player_break")
	assert_eq(green.size(), 1, "未成熟小麦只掉 1 件")
	if green.size() == 1:
		assert_eq((green[0] as McStack).item_id, &"minecraft:wheat_seeds", "且是种子")

func _count_of(drops: Array, id: StringName) -> int:
	var n := 0
	for d_v: Variant in drops:
		if d_v is McStack and (d_v as McStack).item_id == id:
			n += (d_v as McStack).count
	return n

func test_drink_potion_applies_effects_and_returns_bottle() -> void:
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:potion", 1, {
		"potion": "swiftness",
		"effects": [{"id": "minecraft:speed", "duration": 120, "amplifier": 1}],
	}))
	assert_eq(p.hunger, 20, "满饥饿")
	Input.action_press(&"mc_use")
	var guard := 0
	while int(p.get("_eat_left")) == 0 and guard < 400:
		await get_tree().physics_frame
		guard += 1
	assert_gt(int(p.get("_eat_left")), 0, "满饥饿也能开始喝药水")
	while int(p.get("_eat_left")) > 0 and guard < 800:
		await get_tree().physics_frame
		guard += 1
	Input.action_release(&"mc_use")
	var got := _has(p.get_effects(), &"minecraft:speed")
	assert_false(got.is_empty(), "喝下药水获得速度效果")
	assert_eq(int(got.get("amplifier", -1)), 1, "等级保留")
	assert_eq(int(got.get("duration", 0)), 120, "时长保留")
	assert_eq(p.inventory.get_slot(0).item_id, &"minecraft:glass_bottle", "喝完返还玻璃瓶")
	assert_true(_has(p.get_effects(), &"minecraft:slowness").is_empty(), "未带入其他效果")

func test_splash_potion_item_is_not_drinkable() -> void:
	var splash := Mc.items.stack(&"minecraft:potion", 1, {"potion": "healing", "splash": true,
		"effects": [{"id": "minecraft:instant_health", "duration": 1, "amplifier": 0}]})
	assert_false(p._is_potion(splash), "带 splash 标记的药水不能喝")
	assert_true(p._is_potion(Mc.items.stack(&"minecraft:potion", 1, {"potion": "water"})), "水瓶可喝")

func test_glass_bottle_fills_from_water_source() -> void:
	FX.put_water(Vector3i(4, 0, 4))
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:glass_bottle", 3))
	var stack := p.inventory.get_slot(0)
	var hit := McRayHit.new()
	hit.hit_kind = &"fluid"
	hit.is_fluid = true
	hit.block_pos = Vector3i(4, 0, 4)
	assert_true(_M5.on_use_item(p, stack, hit, Callable()), "对着水源装水")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "瓶子 −1")
	assert_eq(p.inventory.count_of(&"minecraft:potion"), 1, "得到 1 瓶药水位")
	for i in range(p.inventory.size):
		var s := p.inventory.get_slot(i)
		if s.item_id == &"minecraft:potion":
			assert_eq(String(s.data.get("potion", "")), "water", "是水瓶")
	assert_eq(Mc.world.fluid_level(Vector3i(4, 0, 4)), 8, "水源不被取走")
	var flow := Mc.blocks.state(&"minecraft:water", {&"level": 3})
	Mc.world.edit(Vector3i(9, 0, 9), flow, &"generation")
	hit.block_pos = Vector3i(9, 0, 9)
	assert_false(_M5.on_use_item(p, p.inventory.get_slot(0), hit, Callable()), "流水装不了")

func test_throw_splash_potion_item_spawns_projectile() -> void:
	var stack := Mc.items.stack(&"minecraft:splash_potion", 2, {"potion": "healing",
		"effects": [{"id": "minecraft:instant_health", "duration": 1, "amplifier": 0}]})
	assert_false(stack.is_empty(), "splash_potion 物品已注册")
	if stack.is_empty():
		return
	assert_eq(stack.count, 1, "药水不可堆叠")
	p.inventory.set_slot(0, stack)
	var hit := McRayHit.new()
	hit.hit_kind = &"none"
	hit.position = p.eye_pos() + Vector3(0, 0, -3)
	assert_true(_M5.on_use_item(p, p.inventory.get_slot(0), hit, Callable()), "右键投出喷溅药水")
	var projs: Array = []
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"minecraft:splash_potion":
			projs.append(e)
	assert_eq(projs.size(), 1, "生成 1 个喷溅药水实体")
	if projs.size() == 1:
		var ent := projs[0] as McEntity
		assert_eq((ent.data["effects"] as Array).size(), 1, "效果载荷随实体携带")
		assert_almost_eq(float(ent.data["splash_radius"]), 1.5, 0.001, "溅射半径走规则")
		assert_eq(ent.data["owner"], p, "投掷者登记")
	assert_eq(int(p.inventory.get_slot(0).count), 0, "唯一一瓶被投出")

func test_brewing_fuel_slot_only_takes_blaze_powder() -> void:
	assert_true(_Brew.accepts_fuel(Mc.items.stack(&"minecraft:blaze_powder", 1)), "烈焰粉可作燃料")
	assert_false(_Brew.accepts_fuel(Mc.items.stack(&"minecraft:coal", 1)), "煤不行")
	assert_false(_Brew.accepts_fuel(Mc.items.stack(&"minecraft:potion", 1, {"potion": "water"})), "水瓶不行")
	assert_false(_Brew.accepts_fuel(McStack.new()), "空槽不算")
	var h := FX.push_rules({&"brewing_fuel_item": ""})
	assert_false(_Brew.accepts_fuel(Mc.items.stack(&"minecraft:blaze_powder", 1)), "零包无燃料物品")
	FX.pop_rules(h)
