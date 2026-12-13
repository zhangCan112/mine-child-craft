extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cow.tres",
	"res://packs/vanilla/entities/mooshroom.tres",
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/wolf.tres",
]

const NEW_ITEMS: Array[StringName] = [
	&"minecraft:chicken", &"minecraft:rabbit", &"minecraft:milk_bucket",
	&"minecraft:black_dye", &"minecraft:saddle", &"minecraft:shears",
	&"minecraft:sweet_berries", &"minecraft:bowl", &"minecraft:mushroom_stew",
	&"minecraft:egg", &"minecraft:armadillo_scute", &"minecraft:turtle_scute",
	&"minecraft:brush", &"minecraft:white_wool",
]

var _spawned_stacks: Array = []

func before_each() -> void:
	await PN.setup(self, DEFS)

func after_each() -> void:
	PN.teardown(self)

func _player(pos: Vector3) -> McPlayer:
	return FX.make_player(self, pos)

func _rng(seed_n: int) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = seed_n
	return r

func _seed_by_roll(below: bool, threshold: float) -> int:
	for s in range(256):
		var probe := _rng(s)
		if (probe.randf() < threshold) == below:
			return s
	return -1

func _watch_items() -> void:
	_spawned_stacks.clear()
	Mc.events.on(&"entity_spawned", _on_spawned)

func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null or x.def.id != &"mc:item":
		return
	_spawned_stacks.append(x.data.get("stack", {}))

func _stack_total(id: String) -> int:
	var n := 0
	for st_v: Variant in _spawned_stacks:
		var st: Dictionary = st_v
		if String(st.get("item_id", "")) == id:
			n += int(st.get("count", 0))
	return n

func _find_entity(id: StringName) -> McEntity:
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null and e.def.id == id:
			return e
	return null

func test_a14_new_items_and_raw_fish_food() -> void:
	for id in NEW_ITEMS:
		assert_true(Mc.items.has(id), String(id) + " 已注册")
		var def := Mc.items.get_def(id)
		assert_not_null(def.icon, String(id) + " icon 非 null")
		if def.icon != null:
			assert_true(FileAccess.file_exists(def.icon.resource_path),
				String(id) + " icon 文件存在 " + def.icon.resource_path)
	var wool := Mc.items.get_def(&"minecraft:white_wool")
	assert_true(wool.tags.has(&"minecraft:wool"), "white_wool 带 minecraft:wool tag")
	assert_eq(Mc.items.get_def(&"minecraft:cod").food, Vector2(2.0, 0.4), "生鳕鱼可食用")
	assert_eq(Mc.items.get_def(&"minecraft:salmon").food, Vector2(2.0, 0.4), "生鲑鱼可食用")
	assert_eq(Mc.items.get_def(&"minecraft:tropical_fish").food, Vector2(1.0, 0.2), "热带鱼可食用")
	assert_eq(Mc.items.get_def(&"minecraft:pufferfish").food, Vector2(1.0, 0.2), "河豚可食用")
	assert_eq(Mc.items.get_def(&"minecraft:chicken").food, Vector2(2.0, 1.2), "生鸡肉可食用")
	assert_eq(Mc.items.get_def(&"minecraft:rabbit").food, Vector2(3.0, 1.8), "生兔肉可食用")
	assert_eq(Mc.items.get_def(&"minecraft:egg").max_stack, 16, "鸡蛋 max_stack 16")
	assert_eq(Mc.items.get_def(&"minecraft:shears").durability, 238, "剪刀耐久 238")
	assert_eq(Mc.items.get_def(&"minecraft:brush").durability, 64, "刷子耐久 64")

func test_a14_sheep_drops_wool_and_sheared_does_not() -> void:
	var p := _player(Vector3(8.5, 0.1, 8.5))
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:shears", 1))
	p.selected_slot = 0
	var sheep := Mc.entities.spawn(&"minecraft:sheep", Vector3(4.5, 0.1, 4.5))
	assert_ne(sheep, null)
	if sheep == null:
		return
	_watch_items()
	var use_entity := Mc.hooks.get_hook(&"use_entity")
	assert_true(use_entity.is_valid(), "use_entity 钩子已注册")
	assert_true(bool(use_entity.call(p, sheep, p.inventory.get_slot(0))), "剪毛消费本次交互")
	assert_true(bool(sheep.data.get("sheared", false)), "sheared = true")
	assert_between(_stack_total("minecraft:white_wool"), 1, 3,
		"剪毛掉 1–3 羊毛（实测 %d）" % _stack_total("minecraft:white_wool"))
	var bones := sheep.find_children("wool*", "", true, false)
	assert_gt(bones.size(), 0, "羊有羊毛骨骼")
	var all_hidden := true
	for b in bones:
		if b is Node3D and (b as Node3D).visible:
			all_hidden = false
	assert_true(all_hidden, "剪毛后羊毛骨骼全部隐藏")
	assert_false(bool(use_entity.call(p, sheep, p.inventory.get_slot(0))), "已剪毛再剪拒绝")
	_spawned_stacks.clear()
	sheep.damage(999.0, {"kind": &"attack", "attacker": p})
	await PN.ticks(self, 2)
	assert_eq(_stack_total("minecraft:white_wool"), 0, "剪毛羊死后不掉羊毛")
	assert_gt(_stack_total("minecraft:mutton"), 0, "剪毛羊死后仍掉羊肉")

func test_a7_cow_milk_and_mooshroom_stew_and_tamed_wolf_feed() -> void:
	var p := _player(Vector3(8.5, 0.1, 8.5))
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(cb.is_valid(), "use_entity 钩子已注册")
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	assert_ne(cow, null)
	if cow == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bucket", 1))
	p.selected_slot = 0
	assert_true(bool(cb.call(p, cow, p.inventory.get_slot(0))), "空桶挤奶消费")
	var milk_slot := p.inventory.get_slot(0)
	assert_eq(milk_slot.item_id, &"minecraft:milk_bucket", "挤奶得牛奶桶")
	assert_eq(milk_slot.count, 1, "牛奶桶 ×1")
	var mooshroom := Mc.entities.spawn(&"minecraft:mooshroom", Vector3(6.5, 0.1, 4.5))
	assert_ne(mooshroom, null)
	if mooshroom == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bowl", 1))
	p.selected_slot = 0
	assert_true(bool(cb.call(p, mooshroom, p.inventory.get_slot(0))), "碗接蘑菇煲消费")
	assert_eq(p.inventory.get_slot(0).item_id, &"minecraft:mushroom_stew", "哞菇得蘑菇煲")
	var win := _seed_by_roll(true, 0.333)
	assert_gt(win, -1, "存在必中驯服种子")
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(8.5, 0.1, 4.5))
	assert_ne(wolf, null)
	if wolf == null:
		return
	wolf.rng.seed = win
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bone", 1))
	p.selected_slot = 0
	assert_true(bool(cb.call(p, wolf, p.inventory.get_slot(0))), "骨头驯服消费")
	assert_true(bool(wolf.data.get("tamed", false)), "狼已驯服")
	assert_eq(wolf.data.get("owner"), p, "owner 归属玩家")
	assert_false(bool(wolf.data.get("sitting", true)), "驯服时不坐下")
	assert_true(bool(wolf.data.get("persistent", false)), "驯服后持久化")
	assert_almost_eq(wolf.health, 40.0, 0.001, "驯服狼 40 HP")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:beef", 3))
	p.selected_slot = 0
	wolf.damage(6.0, {"kind": &"attack", "attacker": p})
	assert_almost_eq(wolf.health, 34.0, 0.001, "主人打 6 伤 → 34")
	assert_true(bool(cb.call(p, wolf, p.inventory.get_slot(0))), "喂生牛肉回血消费")
	assert_almost_eq(wolf.health, 38.0, 0.001, "喂肉 +4 → 38")
	assert_eq(p.inventory.get_slot(0).count, 2, "牛肉 −1")
	assert_true(bool(cb.call(p, wolf, p.inventory.get_slot(0))), "再喂回满消费")
	assert_almost_eq(wolf.health, 40.0, 0.001, "回满 40")
	var tn := int(Mc.clock.tick_count)
	assert_true(bool(cb.call(p, wolf, p.inventory.get_slot(0))), "满血喂肉发情消费")
	assert_eq(int(wolf.data.get("love", 0)), 600, "love == breed_love_ticks")
	assert_gt(int(wolf.data.get("love_until", 0)), tn, "love_until > tick")

func test_a5_hurt_by_sets_timers_and_tamed_ignores_owner() -> void:
	var p := _player(Vector3(8.5, 0.1, 8.5))
	var win := _seed_by_roll(true, 0.333)
	var wild := Mc.entities.spawn(&"minecraft:wolf", Vector3(4.5, 0.1, 4.5))
	assert_ne(wild, null)
	if wild == null:
		return
	var tn := int(Mc.clock.tick_count)
	wild.damage(3.0, {"kind": &"attack", "attacker": p})
	assert_eq(int(wild.data.get("hurt_until", 0)), tn + 400, "hurt_until = tick + 400")
	assert_eq(int(wild.data.get("panic_until", 0)), tn + 100, "panic_until = tick + 100")
	assert_true(wild.data.has("hurt_by"), "野生狼锁仇玩家")
	var pet := Mc.entities.spawn(&"minecraft:wolf", Vector3(12.5, 0.1, 4.5))
	assert_ne(pet, null)
	if pet == null:
		return
	pet.rng.seed = win
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bone", 1))
	p.selected_slot = 0
	assert_true(bool(Mc.hooks.get_hook(&"use_entity").call(p, pet, p.inventory.get_slot(0))),
		"驯服第二只狼")
	pet.damage(2.0, {"kind": &"attack", "attacker": p})
	assert_eq(int(pet.data.get("hurt_until", 0)), int(Mc.clock.tick_count) + 400,
		"驯服狼被主人打仍写 hurt_until")
	assert_false(pet.data.has("hurt_by"), "驯服狼被主人打不锁主人")

func test_tnt_spawn_has_block_id() -> void:
	var p := _player(Vector3(4.5, 2.1, 12.5))
	Mc.world.edit(Vector3i(4, 1, 4), Mc.blocks.state(&"minecraft:tnt"), &"generation")
	var use_block := Mc.hooks.get_hook(&"use_block")
	assert_true(use_block.is_valid(), "use_block 钩子已注册")
	var flint := Mc.items.stack(&"minecraft:flint_and_steel", 1)
	assert_true(bool(use_block.call(Vector3i(4, 1, 4), Mc.world.get_block(Vector3i(4, 1, 4)),
		p, flint)), "打火石点燃 TNT")
	var tnt := _find_entity(&"minecraft:tnt")
	assert_ne(tnt, null, "TNT 实体已生成")
	if tnt == null:
		return
	assert_eq(StringName(String(tnt.data.get("block_id", ""))), &"minecraft:tnt",
		"payload 携带 block_id = minecraft:tnt")
	tnt.despawn(false)

func test_milk_bucket_clears_effects() -> void:
	var p := _player(Vector3(8.5, 0.1, 8.5))
	p.add_effect(&"minecraft:speed", 100, 0)
	p.add_effect(&"minecraft:poison", 100, 1)
	assert_eq(p.get_effects().size(), 2, "前置两条效果")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:milk_bucket", 1))
	p.selected_slot = 0
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(use_item.is_valid(), "use_item 钩子已注册")
	assert_true(bool(use_item.call(p, p.inventory.get_slot(0), null)), "饮用牛奶消费")
	assert_eq(p.get_effects().size(), 0, "牛奶清除全部状态效果")
	var slot := p.inventory.get_slot(0)
	assert_eq(slot.item_id, &"minecraft:bucket", "换回空桶")
	assert_eq(slot.count, 1, "空桶 ×1")
