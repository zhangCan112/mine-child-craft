extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/mooshroom.tres",
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/armadillo.tres",
]
const SHEARS := &"minecraft:shears"
const BRUSH := &"minecraft:brush"
const FLINT := &"minecraft:flint_and_steel"

var _damaged: Array = []
var _broke: Array = []
var _subs: Array = []

func before_each() -> void:
	await PN.setup(self, DEFS)
	_damaged.clear()
	_broke.clear()
	_subs.append(Mc.events.on(&"item_damaged", func(_pl, _snap, d: int) -> void:
		_damaged.append(d)))
	_subs.append(Mc.events.on(&"item_broke", func(_pl, id: StringName) -> void:
		_broke.append(id)))

func after_each() -> void:
	for s in _subs:
		Mc.events.off(s)
	_subs.clear()
	PN.teardown(self)

func _player_with(id: StringName, damage := 0) -> McPlayer:
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 0.1, 8.5))
	p.inventory.set_slot(0, Mc.items.stack(id, 1, {"damage": damage}))
	p.selected_slot = 0
	return p

func _held_damage(p: McPlayer) -> int:
	return int(p.inventory.get_slot(0).data.get("damage", 0))

func _use_entity(p: McPlayer, id: StringName) -> bool:
	var e := Mc.entities.spawn(id, Vector3(4.5, 0.1, 4.5))
	assert_not_null(e, "生成 %s" % id)
	if e == null:
		return false
	var cb := Mc.hooks.get_hook(&"use_entity")
	return bool(cb.call(p, e, p.inventory.get_slot(0)))

func test_shearing_sheep_wears_shears_and_emits_item_damaged() -> void:
	var p := _player_with(SHEARS)
	assert_true(_use_entity(p, &"minecraft:sheep"), "剪毛消费本次交互")
	assert_eq(_held_damage(p), 1, "剪刀扣 1 点耐久")
	assert_eq(_damaged, [1], "发 item_damaged（damage 1）")
	assert_eq(_broke.size(), 0, "没碎")

func test_shearing_mooshroom_wears_shears() -> void:
	var p := _player_with(SHEARS)
	assert_true(_use_entity(p, &"minecraft:mooshroom"), "剪哞菇消费本次交互")
	assert_eq(_held_damage(p), 1, "剪刀扣 1 点耐久")

func test_shears_break_on_last_use() -> void:
	var dur := Mc.items.get_def(SHEARS).durability
	var p := _player_with(SHEARS, dur - 1)
	assert_true(_use_entity(p, &"minecraft:sheep"), "最后一次剪毛")
	assert_true(p.inventory.get_slot(0).is_empty(), "剪刀用尽后从手上消失")
	assert_eq(_broke, [SHEARS], "发 item_broke")

func test_brushing_armadillo_wears_brush_and_breaks_at_zero() -> void:
	var dur := Mc.items.get_def(BRUSH).durability
	var p := _player_with(BRUSH, dur - 1)
	assert_true(_use_entity(p, &"minecraft:armadillo"), "刷犰狳")
	assert_true(p.inventory.get_slot(0).is_empty(), "刷子第 %d 次后碎" % dur)
	assert_eq(_broke, [BRUSH], "发 item_broke")
	var q := _player_with(BRUSH)
	assert_true(_use_entity(q, &"minecraft:armadillo"), "再刷一只")
	assert_eq(_held_damage(q), 1, "刷子扣 1 点耐久")

func test_priming_creeper_wears_flint_and_steel() -> void:
	var p := _player_with(FLINT)
	assert_true(_use_entity(p, &"minecraft:creeper"), "点燃苦力怕")
	assert_eq(_held_damage(p), 1, "打火石扣 1 点耐久")

func test_shearing_mooshroom_drops_mushrooms_by_variant() -> void:
	var spawned: Array = []
	var watch := Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"mc:item":
			spawned.append(x.data.get("stack", {})))
	var p := _player_with(SHEARS)
	assert_true(_use_entity(p, &"minecraft:mooshroom"), "剪红哞菇")
	assert_eq(_spawned_total(spawned, "minecraft:red_mushroom"), 5, "红哞菇掉 5 个红蘑菇")
	assert_eq(_spawned_total(spawned, "minecraft:brown_mushroom"), 0, "红哞菇不掉棕蘑菇")
	var brown := Mc.entities.spawn(&"minecraft:mooshroom", Vector3(4.5, 0.1, 4.5))
	assert_not_null(brown, "生成棕哞菇")
	if brown == null:
		Mc.events.off(watch)
		return
	brown.data["variant"] = "brown"
	var q := _player_with(SHEARS)
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(bool(cb.call(q, brown, q.inventory.get_slot(0))), "剪棕哞菇")
	assert_eq(_spawned_total(spawned, "minecraft:brown_mushroom"), 5, "棕哞菇掉 5 个棕蘑菇")
	assert_eq(_spawned_total(spawned, "minecraft:red_mushroom"), 5, "棕哞菇不掉红蘑菇")
	Mc.events.off(watch)

func _spawned_total(spawned: Array, id: String) -> int:
	var n := 0
	for st_v: Variant in spawned:
		var st: Dictionary = st_v
		if String(st.get("item_id", "")) == id:
			n += int(st.get("count", 0))
	return n

func test_creative_tools_do_not_wear() -> void:
	var p := _player_with(SHEARS)
	Mc.events.emit(&"mc:set_gamemode", [p, &"creative"])
	assert_true(_use_entity(p, &"minecraft:sheep"), "创造模式剪毛")
	assert_eq(_held_damage(p), 0, "创造模式剪刀不掉耐久")
	var q := _player_with(FLINT)
	Mc.events.emit(&"mc:set_gamemode", [q, &"creative"])
	assert_true(_use_entity(q, &"minecraft:creeper"), "创造模式点燃苦力怕")
	assert_eq(_held_damage(q), 0, "创造模式打火石不掉耐久")
