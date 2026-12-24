extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _Durability := preload("res://mc_engine/internal/hud/hud_durability.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"
const PICK := &"minecraft:iron_pickaxe"
const STICK := &"minecraft:stick"

var _player: McPlayer = null

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	_player = McPlayer.new()
	_player.position = Vector3(4.5, 0, 0.5)
	add_child_autofree(_player)
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	if _player != null and is_instance_valid(_player):
		_player.set("_inventory", McInventory.new())
	Mc.world._columns.clear()
	_Cache.shared().clear()
	Mc.packs.unload(&"vanilla")

func _subs(ev: StringName) -> int:
	var arr: Variant = Mc.events._subs.get(ev, [])
	if arr is Array:
		return (arr as Array).size()
	return 0

func test_durability_bar_refreshes_on_item_damaged() -> void:
	var dur: Control = (load("res://mc_engine/public/hud/durability_base.tscn") as PackedScene).instantiate()
	add_child_autofree(dur)
	_player.inventory.set_slot(0, Mc.items.stack(PICK, 1, {"damage": 1}))
	_player.selected_slot = 0
	dur.bind(_player)
	var bar: ColorRect = dur.get("_bar")
	var c: Vector2 = dur.get_viewport().get_visible_rect().size
	var r := _Layout.durability_rect(c, 0)
	var st: McStack = _player.inventory.get_slot(0)
	var w1: float = r.size.x * _Durability.ratio_of(st)
	assert_true(dur.visible, "damage 1 显示耐久条")
	assert_almost_eq(bar.size.x, w1, 0.01, "初始宽 = 槽宽 × 比例")
	st.data["damage"] = 100
	Mc.events.emit(&"item_damaged", [_player, st.with_count(st.count), 100])
	var w2: float = r.size.x * _Durability.ratio_of(st)
	assert_lt(w2, w1, "damage 1 → 100 比例下降")
	assert_almost_eq(bar.size.x, w2, 0.01, "item_damaged 后条宽跟随新比例")
	var other := McPlayer.new()
	other.position = Vector3(8.5, 0, 0.5)
	add_child_autofree(other)
	st.data["damage"] = 200
	Mc.events.emit(&"item_damaged", [other, st.with_count(st.count), 200])
	assert_almost_eq(bar.size.x, w2, 0.01, "别的玩家事件不刷新本玩家耐久条")
	Mc.events.emit(&"item_damaged", [_player, st.with_count(st.count), 200])
	var w3: float = r.size.x * _Durability.ratio_of(st)
	assert_lt(w3, w2, "damage 100 → 200 比例再降")
	assert_almost_eq(bar.size.x, w3, 0.01, "本玩家事件刷新耐久条")

func test_durability_releases_item_damaged_subscription() -> void:
	var before := _subs(&"item_damaged")
	var dur: Control = (load("res://mc_engine/public/hud/durability_base.tscn") as PackedScene).instantiate()
	add_child(dur)
	dur.bind(_player)
	assert_eq(_subs(&"item_damaged"), before + 1, "组件订阅 item_damaged 一次")
	remove_child(dur)
	assert_eq(_subs(&"item_damaged"), before, "离树后释放 item_damaged 订阅")
	dur.free()

func test_stack_view_icon_scales_with_cell_size() -> void:
	var packed: PackedScene = load("res://mc_engine/public/hud/item_stack_view_mc.tscn")
	var type: ItemType = _Cache.shared().type_for(STICK)
	for cell: int in [_Layout.SLOT_PITCH, _Layout.TOUCH_SLOT_MAIN, _Layout.TOUCH_SLOT]:
		var sv: ItemStackView = packed.instantiate()
		add_child_autofree(sv)
		sv.update_stack(ItemStack.new(type, 1), Vector2(cell, cell))
		var tex: Sprite2D = sv.get_node("%Texture")
		var want := float(cell) / float(_Layout.SLOT_PITCH)
		assert_eq(sv.size, Vector2(cell, cell), "Control 撑满 %d 格" % cell)
		assert_almost_eq(tex.scale.x, want, 0.0001,
			"%d 格图标 x 缩放 = 格宽 / 桌面格 18（实际 %.4f）" % [cell, tex.scale.x])
		assert_almost_eq(tex.scale.y, want, 0.0001,
			"%d 格图标 y 缩放（实际 %.4f）" % [cell, tex.scale.y])
		if cell == _Layout.SLOT_PITCH:
			assert_almost_eq(tex.scale.x, 1.0, 0.0001, "桌面 18 格图标缩放仍为 1.0")

func test_touch_inventory_item_view_scales_icon() -> void:
	var screen: Control = (load("res://packs/vanilla/hud/bedrock_touch/inventory.tscn") as PackedScene).instantiate()
	add_child_autofree(screen)
	screen.bind(_player)
	await get_tree().process_frame
	_player.inventory.set_slot(0, Mc.items.stack(STICK, 1))
	await get_tree().process_frame
	var hotbar: InventoryView = screen.get_node("Hotbar")
	assert_eq(hotbar.cell_size, Vector2(_Layout.TOUCH_SLOT_MAIN, _Layout.TOUCH_SLOT_MAIN),
		"触屏热栏格宽 = hud_layout.TOUCH_SLOT_MAIN")
	var sv: ItemStackView = hotbar.get_item_view_at_position(0, 0)
	assert_not_null(sv, "热栏槽 0 视图已生成")
	if sv == null:
		screen.unbind()
		return
	var tex: Sprite2D = sv.get_node("%Texture")
	var want := float(_Layout.TOUCH_SLOT_MAIN) / float(_Layout.SLOT_PITCH)
	assert_almost_eq(tex.scale.x, want, 0.0001,
		"触屏 28 格图标缩放随格宽（实际 %.4f）" % tex.scale.x)
	assert_almost_eq(tex.scale.y, want, 0.0001,
		"触屏 28 格图标 y 缩放（实际 %.4f）" % tex.scale.y)
	screen.unbind()

func _tooltip_text(stack: McStack) -> String:
	var screen: Control = (load("res://mc_engine/public/hud/inventory_base.tscn") as PackedScene).instantiate()
	add_child_autofree(screen)
	screen._show_tooltip(stack, Vector2.ZERO)
	var tip: Control = screen.get("_tooltip")
	assert_not_null(tip, "tooltip 已建")
	if tip == null:
		return ""
	var lbl := tip.get_node("Label") as Label
	assert_not_null(lbl, "tooltip Label 存在")
	if lbl == null:
		return ""
	return lbl.text

func test_potion_tooltip_shows_translated_effect() -> void:
	var st := Mc.items.stack(&"minecraft:potion", 1, {"potion": "swiftness"})
	var text := _tooltip_text(st)
	assert_true(text.contains("迅捷药水"), "药水效果走现有译文（实际 %s）" % text)
	assert_false(text.contains("swiftness"), "不露原始效果 id（实际 %s）" % text)
	var splash := Mc.items.stack(&"minecraft:splash_potion", 1, {"potion": "healing"})
	var text2 := _tooltip_text(splash)
	assert_true(text2.contains("喷溅型治疗药水"), "喷溅药水按物品 id 取译文（实际 %s）" % text2)
	assert_false(text2.contains("healing"), "喷溅药水不露原始 id（实际 %s）" % text2)

func test_potion_tooltip_falls_back_to_raw_unknown_id() -> void:
	var st := Mc.items.stack(&"minecraft:potion", 1, {"potion": "mystery_brew"})
	var text := _tooltip_text(st)
	assert_true(text.contains("mystery_brew"), "未知药水 id 原样显示（实际 %s）" % text)
	assert_false(text.contains("item.minecraft."), "不露翻译键（实际 %s）" % text)

func test_enchant_tooltip_shows_translated_name() -> void:
	var st := Mc.items.stack(&"minecraft:iron_sword", 1,
		{"enchants": {"sharpness": 2}, "stored_enchants": {"efficiency": 3}})
	var text := _tooltip_text(st)
	assert_true(text.contains("锋利 2"), "附魔名走译文（实际 %s）" % text)
	assert_true(text.contains("效率 3"), "附魔书上的 stored_enchants 也走译文（实际 %s）" % text)
	assert_false(text.contains("sharpness"), "不露原始附魔 id（实际 %s）" % text)
	assert_false(text.contains("enchantment.minecraft."), "不露翻译键（实际 %s）" % text)

func test_enchant_tooltip_falls_back_to_raw_unknown_id() -> void:
	var st := Mc.items.stack(&"minecraft:iron_sword", 1, {"enchants": {"mystery_curse": 1}})
	var text := _tooltip_text(st)
	assert_true(text.contains("mystery_curse 1"), "未知附魔 id 原样显示（实际 %s）" % text)
