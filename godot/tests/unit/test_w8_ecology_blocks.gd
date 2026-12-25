extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const Eco := preload("res://packs/vanilla/m8_ecology.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cod.tres",
	"res://packs/vanilla/entities/salmon.tres",
	"res://packs/vanilla/entities/pufferfish.tres",
	"res://packs/vanilla/entities/tropical_fish.tres",
	"res://packs/vanilla/entities/axolotl.tres",
	"res://packs/vanilla/entities/bee.tres",
	"res://packs/vanilla/entities/panda.tres",
	"res://packs/vanilla/entities/turtle.tres",
	"res://packs/vanilla/entities/creaking.tres",
	"res://packs/vanilla/entities/cow.tres",
]

const FAR := Vector3(15.5, 0.1, 15.5)
const HIVE := Vector3i(8, 0, 8)
const HEART := Vector3i(8, 0, 8)
const FISH_CELL := Vector3i(0, 0, 0)
const AXO_CELL := Vector3i(1, 0, 1)

var _spawned_stacks: Array = []
var _spawned_ids: Array[String] = []

func before_each() -> void:
	Mc.entities._seq = 0
	Mc.world._set_seed(0)
	await PN.setup(self, DEFS)

func after_each() -> void:
	PN.teardown(self)

func _player() -> McPlayer:
	return FX.make_player(self, FAR)

func _pool(x0: int, z0: int, w: int) -> void:
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in w:
		for dz in w:
			for dy in 4:
				Mc.world.edit(Vector3i(x0 + dx, dy, z0 + dz), water, &"generation")
	await PN.ticks(self, 2)

func _watch() -> void:
	_spawned_stacks.clear()
	_spawned_ids.clear()
	Mc.events.on(&"entity_spawned", _on_spawned)

func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	_spawned_ids.append(String(x.def.id))
	if x.def.id == &"mc:item":
		_spawned_stacks.append(x.data.get("stack", {}))

func _stack_total(id: String) -> int:
	var n := 0
	for st_v: Variant in _spawned_stacks:
		var st: Dictionary = st_v
		if String(st.get("item_id", "")) == id:
			n += int(st.get("count", 0))
	return n

func _spawn_count(id: String) -> int:
	var n := 0
	for s in _spawned_ids:
		if s == id:
			n += 1
	return n

func _block_hit(block_pos: Vector3i) -> McRayHit:
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.block_pos = block_pos
	hit.normal = Vector3(0, 1, 0)
	hit.block = Mc.world.get_block(block_pos)
	return hit

func _find_one(id: StringName) -> McEntity:
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == id:
			return e
	return null

func test_fish_and_axolotl_bucket_capture_preserves_variant_and_releases() -> void:
	var p := _player()
	await _pool(2, 2, 12)
	var fish := Mc.entities.spawn(&"minecraft:tropical_fish", Vector3(6.5, 1.5, 6.5),
		{"variant": "blue_dory"})
	var axo := Mc.entities.spawn(&"minecraft:axolotl", Vector3(9.5, 1.5, 9.5),
		{"variant": "gold"})
	assert_ne(fish, null)
	assert_ne(axo, null)
	if fish == null or axo == null:
		return
	fish.damage(1.0, {"kind": &"attack", "attacker": p})
	var fish_hp := fish.health
	var fish_tint: Array = (fish.data.get("tint", []) as Array).duplicate()
	assert_eq(fish_tint.size(), 3, "热带鱼有 tint")
	var use_entity := Mc.hooks.get_hook(&"use_entity")
	assert_true(use_entity.is_valid(), "use_entity 钩子已注册")
	var buckets := {}
	var cap_rows: Array = [[fish, &"minecraft:tropical_fish_bucket", 1],
		[Mc.entities.spawn(&"minecraft:cod", Vector3(4.5, 1.5, 4.5)), &"minecraft:cod_bucket", 2],
		[Mc.entities.spawn(&"minecraft:salmon", Vector3(7.5, 1.5, 7.5)), &"minecraft:salmon_bucket", 3],
		[Mc.entities.spawn(&"minecraft:pufferfish", Vector3(10.5, 1.5, 10.5)),
			&"minecraft:pufferfish_bucket", 4]]
	for row_v: Variant in cap_rows:
		var row: Array = row_v
		var mob := row[0] as McEntity
		assert_ne(mob, null, String(row[1]) + " 原体在场")
		p.inventory.set_slot(0, Mc.items.stack(&"minecraft:water_bucket", 1))
		p.selected_slot = 0
		assert_true(bool(use_entity.call(p, mob, p.inventory.get_slot(0))),
			String(row[1]) + " 水桶装鱼消费")
		var got := p.inventory.get_slot(0)
		assert_eq(got.item_id, row[1], String(row[1]) + " 入手")
		assert_false(Mc.entities.all().has(mob), String(row[1]) + " 原体离场")
		p.inventory.set_slot(int(row[2]), got)
		p.inventory.set_slot(0, Mc.items.stack(&"", 0))
		buckets[String(row[1])] = got
	var fish_meta_v: Variant = (buckets["minecraft:tropical_fish_bucket"] as McStack).data.get("mob", {})
	assert_true(fish_meta_v is Dictionary, "桶带 mob 元数据")
	if fish_meta_v is Dictionary:
		var fish_meta: Dictionary = fish_meta_v
		assert_eq(String(fish_meta.get("variant", "")), "blue_dory", "桶记录 variant")
		assert_eq(fish_meta.get("tint", []), fish_tint, "桶记录 tint")
		assert_almost_eq(float(fish_meta.get("health", 0.0)), fish_hp, 0.01, "桶记录血量")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:water_bucket", 1))
	p.selected_slot = 0
	assert_true(bool(use_entity.call(p, axo, p.inventory.get_slot(0))), "美西螈装桶消费")
	var axo_got := p.inventory.get_slot(0)
	assert_eq(axo_got.item_id, &"minecraft:axolotl_bucket", "美西螈桶入手")
	var axo_meta_v: Variant = axo_got.data.get("mob", {})
	assert_true(axo_meta_v is Dictionary, "美西螈桶带 mob 元数据")
	if axo_meta_v is Dictionary:
		var axo_meta: Dictionary = axo_meta_v
		assert_eq(String(axo_meta.get("variant", "")), "gold", "桶记录美西螈 variant")
		assert_true(String(axo_meta.get("texture_path", "")).contains("axolotl_gold"),
			"桶记录美西螈 texture_path")
	assert_false(Mc.entities.all().has(axo), "美西螈原体离场")
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(use_item.is_valid(), "use_item 钩子已注册")
	p.selected_slot = 1
	var fish_stack := p.inventory.get_slot(1)
	assert_true(bool(use_item.call(p, fish_stack, _block_hit(Vector3i(0, -1, 0)))), "放生消费")
	assert_eq(p.inventory.get_slot(1).item_id, &"minecraft:bucket", "放生后换回空桶")
	assert_eq(Mc.world.get_block(FISH_CELL).def_id, &"minecraft:water", "放生格放水")
	var released := _find_one(&"minecraft:tropical_fish")
	assert_ne(released, null, "放生出热带鱼")
	if released == null:
		return
	assert_almost_eq(released.global_position.x, 0.5, 0.6, "放生位置 x")
	assert_almost_eq(released.global_position.y, 0.2, 0.6, "放生位置 y")
	assert_eq(String(released.data.get("variant", "")), "blue_dory", "放生还原 variant")
	var rt: Array = released.data.get("tint", [])
	assert_eq(rt.size(), fish_tint.size(), "放生还原 tint 长度")
	if rt.size() == fish_tint.size():
		for i in rt.size():
			assert_almost_eq(float(rt[i]), float(fish_tint[i]), 0.001, "放生还原 tint 分量")
	assert_almost_eq(released.health, fish_hp, 0.01, "放生还原血量")
	assert_true(bool(released.data.get("persistent", false)), "放生写 persistent")
	p.selected_slot = 0
	assert_true(bool(use_item.call(p, p.inventory.get_slot(0), _block_hit(Vector3i(1, -1, 1)))),
		"美西螈放生消费")
	assert_eq(Mc.world.get_block(AXO_CELL).def_id, &"minecraft:water", "美西螈放生格放水")
	var axo2 := _find_one(&"minecraft:axolotl")
	assert_ne(axo2, null, "放生出美西螈")
	if axo2 == null:
		return
	assert_eq(String(axo2.data.get("variant", "")), "gold", "放生还原美西螈 variant")
	assert_true(String(axo2.data.get("texture_path", "")).contains("axolotl_gold"),
		"放生还原美西螈 texture_path")

func test_bee_deposits_honey_and_harvest_comb_and_bottle() -> void:
	var p := _player()
	Mc.world.edit(HIVE, Mc.blocks.state(&"minecraft:bee_nest"), &"generation")
	var bee := Mc.entities.spawn(&"minecraft:bee", Vector3(8.5, 2.5, 10.5))
	assert_ne(bee, null)
	if bee == null:
		return
	bee.data["has_nectar"] = true
	var deposited := false
	for i in 300:
		await PN.ticks(self, 1)
		var st := Mc.world.get_block(HIVE)
		if st != null and int(st.get_prop(&"honey_level")) >= 1:
			deposited = true
			break
	assert_true(deposited, "蜜蜂带花粉向蜂巢酿蜜")
	if deposited:
		assert_false(bool(bee.data.get("has_nectar", false)), "卸粉后清 has_nectar")
		assert_false(bee.data.has("hive_pos"), "卸粉后清 hive_pos")
	var use_block := Mc.hooks.get_hook(&"use_block")
	assert_true(use_block.is_valid(), "use_block 钩子已注册")
	Mc.world.edit(HIVE, Mc.world.get_block(HIVE).with({&"honey_level": 5}), &"pack")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:shears", 1))
	p.selected_slot = 0
	_watch()
	assert_true(bool(use_block.call(HIVE, Mc.world.get_block(HIVE), p,
		p.inventory.get_slot(0))), "满 5 级剪刀取蜜消费")
	assert_eq(int(Mc.world.get_block(HIVE).get_prop(&"honey_level")), 0, "取蜜后 honey_level 归 0")
	assert_eq(_stack_total("minecraft:honeycomb"), 3, "剪出蜜脾 ×3")
	assert_false(bool(use_block.call(HIVE, Mc.world.get_block(HIVE), p,
		p.inventory.get_slot(0))), "未满 5 级拒绝取蜜")
	assert_eq(_stack_total("minecraft:honeycomb"), 3, "拒绝后不再掉蜜脾")
	Mc.world.edit(HIVE, Mc.world.get_block(HIVE).with({&"honey_level": 5}), &"pack")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:glass_bottle", 1))
	p.selected_slot = 0
	assert_true(bool(use_block.call(HIVE, Mc.world.get_block(HIVE), p,
		p.inventory.get_slot(0))), "满 5 级空瓶取蜜消费")
	assert_eq(int(Mc.world.get_block(HIVE).get_prop(&"honey_level")), 0, "瓶取后 honey_level 归 0")
	assert_eq(p.inventory.count_of(&"minecraft:honey_bottle"), 1, "得 1 蜂蜜瓶")
	assert_eq(p.inventory.count_of(&"minecraft:glass_bottle"), 0, "空瓶被消耗")

func test_bamboo_grows_and_panda_breeds_with_bamboo() -> void:
	var p := _player()
	for dy in 3:
		Mc.world.edit(Vector3i(4, dy, 4), Mc.blocks.state(&"minecraft:bamboo"), &"generation")
	var rt := Mc.hooks.get_hook(&"random_tick")
	assert_true(rt.is_valid(), "random_tick 钩子已注册")
	rt.call(Vector3i(4, 2, 4), Mc.world.get_block(Vector3i(4, 2, 4)))
	assert_eq(Mc.world.get_block(Vector3i(4, 3, 4)).def_id, &"minecraft:bamboo", "随机刻向上生长")
	for dy in 12:
		Mc.world.edit(Vector3i(6, dy, 4), Mc.blocks.state(&"minecraft:bamboo"), &"generation")
	rt.call(Vector3i(6, 11, 4), Mc.world.get_block(Vector3i(6, 11, 4)))
	assert_true(Mc.world.get_block(Vector3i(6, 12, 4)).is_air(), "12 格上限不再生长")
	for dy in 11:
		Mc.world.edit(Vector3i(8, dy, 4), Mc.blocks.state(&"minecraft:bamboo"), &"generation")
	rt.call(Vector3i(8, 10, 4), Mc.world.get_block(Vector3i(8, 10, 4)))
	assert_eq(Mc.world.get_block(Vector3i(8, 11, 4)).def_id, &"minecraft:bamboo",
		"11 格仍可继续生长到 12")
	var pa := Mc.entities.spawn(&"minecraft:panda", Vector3(10.5, 0.1, 10.5))
	var pb := Mc.entities.spawn(&"minecraft:panda", Vector3(12.5, 0.1, 10.5))
	assert_ne(pa, null)
	assert_ne(pb, null)
	if pa == null or pb == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bamboo", 2))
	p.selected_slot = 0
	var use_entity := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(use_entity.call(p, pa, p.inventory.get_slot(0))), "喂熊猫竹子 A")
	assert_true(bool(use_entity.call(p, pb, p.inventory.get_slot(0))), "喂熊猫竹子 B")
	assert_eq(p.inventory.get_slot(0).count, 0, "竹子被消耗")
	var now := int(Mc.clock.tick_count)
	assert_gt(int(pa.data.get("love_until", 0)), now, "A 发情")
	assert_gt(int(pb.data.get("love_until", 0)), now, "B 发情")
	var baby: McEntity = null
	for i in 400:
		await PN.ticks(self, 1)
		for e in Mc.entities.all():
			if e != null and is_instance_valid(e) and e.def != null \
					and e.def.id == &"minecraft:panda" and bool(e.data.get("baby", false)):
				baby = e
				break
		if baby != null:
			break
	assert_ne(baby, null, "熊猫吃竹子繁殖出幼崽")
	if baby == null:
		return
	assert_gt(int(pa.data.get("breed_cd_until", 0)), int(Mc.clock.tick_count), "A 进冷却")
	assert_gt(int(pb.data.get("breed_cd_until", 0)), int(Mc.clock.tick_count), "B 进冷却")
	assert_true(bool(baby.data.get("persistent", false)), "幼崽写 persistent")

func test_turtle_breed_lays_egg_hatches_and_drops_scute() -> void:
	var p := _player()
	var sand := Mc.blocks.state(&"minecraft:sand")
	for dx in range(3, 6):
		for dz in range(3, 6):
			Mc.world.edit(Vector3i(dx, -1, dz), sand, &"generation")
	var d := load("res://packs/vanilla/entities/turtle.tres") as McEntityDef
	var lay_ok := false
	for g_v: Variant in d.goals:
		var entry: Dictionary = g_v
		var g := entry.get("goal") as McGoal
		if g != null and g.get_script() == TurtleEggLay and int(entry.get("priority", -1)) == 2:
			lay_ok = true
	assert_true(lay_ok, "turtle 挂 TurtleEggLay 优先级 2")
	var ta := Mc.entities.spawn(&"minecraft:turtle", Vector3(3.5, 0.1, 8.5))
	var tb := Mc.entities.spawn(&"minecraft:turtle", Vector3(4.5, 0.1, 8.5))
	assert_ne(ta, null)
	assert_ne(tb, null)
	if ta == null or tb == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:seagrass", 2))
	p.selected_slot = 0
	var use_entity := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(use_entity.call(p, ta, p.inventory.get_slot(0))), "喂海龟 A")
	assert_true(bool(use_entity.call(p, tb, p.inventory.get_slot(0))), "喂海龟 B")
	var mother: McEntity = null
	for i in 400:
		await PN.ticks(self, 1)
		for e in Mc.entities.all():
			if e != null and is_instance_valid(e) and e.def != null \
					and e.def.id == &"minecraft:turtle" and bool(e.data.get("has_egg", false)):
				mother = e
				break
		if mother != null:
			break
	assert_ne(mother, null, "海龟交配后怀孕")
	if mother == null:
		return
	var belly := mother.find_child("eggbelly", true, false) as Node3D
	assert_ne(belly, null, "海龟有 eggbelly 骨骼")
	if belly != null:
		assert_true(belly.visible, "怀孕显示 eggbelly")
	var egg_pos := Vector3i.ZERO
	var laid := false
	for i in 900:
		await PN.ticks(self, 1)
		for dx in range(3, 6):
			for dz in range(3, 6):
				var st := Mc.world.get_block(Vector3i(dx, 0, dz))
				if st != null and st.def_id == &"minecraft:turtle_egg":
					egg_pos = Vector3i(dx, 0, dz)
					laid = true
					break
			if laid:
				break
		if laid:
			break
	assert_true(laid, "怀孕海龟到沙滩产卵")
	if not laid:
		return
	assert_false(bool(mother.data.get("has_egg", false)), "产卵后清除 has_egg")
	if belly != null:
		assert_false(belly.visible, "产卵后隐藏 eggbelly")
	var eggs_n := int(Mc.world.get_block(egg_pos).get_prop(&"eggs"))
	assert_between(eggs_n, 1, 4, "蛋数 1–4")
	var rt := Mc.hooks.get_hook(&"random_tick")
	rt.call(egg_pos, Mc.world.get_block(egg_pos))
	assert_eq(int(Mc.world.get_block(egg_pos).get_prop(&"hatch")), 1, "孵化 0→1")
	rt.call(egg_pos, Mc.world.get_block(egg_pos))
	assert_eq(int(Mc.world.get_block(egg_pos).get_prop(&"hatch")), 2, "孵化 1→2")
	rt.call(egg_pos, Mc.world.get_block(egg_pos))
	assert_true(Mc.world.get_block(egg_pos).is_air(), "孵化破蛋置空气")
	var hatchlings: Array = []
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null \
				and e.def.id == &"minecraft:turtle" and bool(e.data.get("baby", false)):
			hatchlings.append(e)
	assert_eq(hatchlings.size(), eggs_n, "孵出幼龟数 == eggs")
	if hatchlings.is_empty():
		return
	var grown := hatchlings[0] as McEntity
	grown.data["was_baby"] = true
	grown.data["baby_until"] = int(Mc.clock.tick_count) - 1
	_watch()
	var dropped := false
	for i in 90:
		await PN.ticks(self, 1)
		if is_instance_valid(grown) and not bool(grown.data.get("baby", false)) \
				and _stack_total("minecraft:turtle_scute") >= 1:
			dropped = true
			break
	assert_true(dropped, "幼龟成年掉 turtle_scute")

func test_w8_hooks_and_filter_wiring() -> void:
	var filter_v: Variant = Mc.hooks.get_meta(&"random_tick_filter")
	assert_true(filter_v is Array, "random_tick_filter 登记存在")
	if filter_v is Array and (filter_v as Array).size() == 2:
		var spec: Dictionary = (filter_v as Array)[1]
		var ids: Dictionary = spec.get("ids", {})
		assert_true(ids.has(&"minecraft:bamboo"), "随机刻过滤含 bamboo")
		assert_true(ids.has(&"minecraft:turtle_egg"), "随机刻过滤含 turtle_egg")
	var heart_sub := false
	if Mc.events._subs.has(&"block_broken"):
		for s_v: Variant in Mc.events._subs[&"block_broken"]:
			var s: Dictionary = s_v
			var cb: Callable = s.get("handler", Callable())
			if String(cb.get_method()) == "_on_heart_block_broken":
				heart_sub = true
	assert_true(heart_sub, "vanilla 包订阅 block_broken 处理心碎")
	var lay_goal := TurtleEggLay.new()
	assert_eq(lay_goal.controls, McGoal.MOVE, "TurtleEggLay 占 MOVE")
	assert_true(Eco.BUCKET_TO_MOB.has(&"minecraft:axolotl_bucket"), "美西螈桶映射")
	assert_true(Eco.MOB_TO_BUCKET.has(&"minecraft:axolotl"), "美西螈映射")
	assert_true(Mc.items.has(&"minecraft:lead"), "lead 物品已注册")
	assert_true(Mc.blocks.has(&"minecraft:creaking_heart"), "creaking_heart 方块已注册")

func test_creaking_heart_binds_and_break_destroys_creaking() -> void:
	var p := _player()
	Mc.world.edit(HEART, Mc.blocks.state(&"minecraft:creaking_heart"), &"generation")
	var ca := Mc.entities.spawn(&"minecraft:creaking", Vector3(8.5, 0.1, 10.5))
	var cb := Mc.entities.spawn(&"minecraft:creaking", Vector3(12.5, 0.1, 12.5))
	assert_ne(ca, null)
	assert_ne(cb, null)
	if ca == null or cb == null:
		return
	Eco.bind_creaking_to_heart(HEART, ca)
	assert_eq(ca.data.get("heart_pos", Vector3i.ZERO), HEART, "绑定写入 heart_pos")
	assert_true(bool(ca.data.get("persistent", false)), "绑定写 persistent")
	assert_eq(String(Mc.world.get_block(HEART).get_prop(&"active")), "true", "心块 active = true")
	assert_false(ca.damage(10.0, {"kind": &"attack", "attacker": p}), "绑心免疫直接伤害")
	assert_almost_eq(ca.health, 20.0, 0.01, "嘎枝血量无损")
	_watch()
	Mc.world.edit(HEART, McBlockState.new(), &"player_break")
	await PN.ticks(self, 3)
	assert_true(ca.health <= 0.0, "破坏心块触发绑定嘎枝崩解")
	assert_almost_eq(cb.health, 20.0, 0.01, "未绑定嘎枝不受影响")
	assert_eq(_spawn_count("mc:xp_orb"), 0, "崩解不掉经验")
	var gone := false
	for i in 40:
		await PN.ticks(self, 1)
		if not is_instance_valid(ca) or not Mc.entities.all().has(ca):
			gone = true
			break
	assert_true(gone, "崩解后嘎枝离场")
	assert_true(Mc.entities.all().has(cb), "旁观嘎枝仍在场")

func test_lead_leashes_pulls_unties_and_snaps_over_10m() -> void:
	var p := _player()
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	assert_ne(cow, null)
	if cow == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:lead", 2))
	p.selected_slot = 0
	var use_entity := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(use_entity.call(p, cow, p.inventory.get_slot(0))), "拴绳拴牛消费")
	assert_eq(cow.data.get("leashed_to"), p, "拴到玩家")
	assert_eq(p.inventory.get_slot(0).count, 1, "拴绳 -1")
	assert_true(bool(cow.data.get("persistent", false)), "拴住写 persistent")
	p.teleport(Vector3(12.5, 0.1, 8.5))
	var d0 := cow.global_position.distance_to(p.global_position)
	var min_d := d0
	for i in 120:
		await PN.ticks(self, 1)
		if not is_instance_valid(cow):
			break
		min_d = minf(min_d, cow.global_position.distance_to(p.global_position))
		if min_d < d0 - 2.0:
			break
	assert_true(min_d < d0 - 2.0, "超 4 格被拉向主人（%.2f → %.2f）" % [d0, min_d])
	p.teleport(cow.global_position + Vector3(0.6, 0.1, 0))
	await PN.ticks(self, 2)
	p.inventory.set_slot(0, Mc.items.stack(&"", 0))
	p.selected_slot = 0
	assert_true(bool(use_entity.call(p, cow, p.inventory.get_slot(0))), "空手解绑消费")
	assert_false(cow.data.has("leashed_to"), "解绑擦除 leashed_to")
	assert_eq(p.inventory.count_of(&"minecraft:lead"), 1, "解绑返还拴绳")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:lead", 1))
	p.selected_slot = 0
	assert_true(bool(use_entity.call(p, cow, p.inventory.get_slot(0))), "再次拴住")
	assert_eq(cow.data.get("leashed_to"), p, "重新拴到玩家")
	_watch()
	p.teleport(FAR)
	cow.teleport(Vector3(0.5, 0.1, 0.5))
	var snapped := false
	for i in 60:
		await PN.ticks(self, 1)
		if is_instance_valid(cow) and not cow.data.has("leashed_to"):
			snapped = true
			break
	assert_true(snapped, "超 10 格拴绳自动断裂")
	assert_eq(_stack_total("minecraft:lead"), 1, "断裂掉落拴绳")
