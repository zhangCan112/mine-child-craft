extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"
const PICK := &"minecraft:iron_pickaxe"
const DIAMOND_PICK := &"minecraft:diamond_pickaxe"
const STICK := &"minecraft:stick"
const TORCH := &"minecraft:torch"
const ARMOR_FIRST := 36
const OFFHAND := 40

var _player: McPlayer = null
var _grab_host: Control = null
var _own_grab: bool = false

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	if GrabbedItemStackView.get_instance() == null:
		_own_grab = true
		_grab_host = Control.new()
		add_child_autofree(_grab_host)
		var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
		_grab_host.add_child(grabbed)
		await get_tree().process_frame
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(0.5, 70, 0.5)
	_player.rotation.y = PI
	Mc.game.player = _player
	Mc.hud.set_skin(&"java_desktop")
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_Cache.shared().clear()

func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.player = null
	if _own_grab and gi != null and gi.drop_surface_node != null \
			and is_instance_valid(gi.drop_surface_node):
		gi.drop_surface_node.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.hud.set_skin(&"mc_bare")
	Mc.packs.unload(&"vanilla")
	_Cache.shared().clear()

func _stack(id: StringName, damage: int = 0, count: int = 1) -> McStack:
	return Mc.items.stack(id, count, {"damage": damage})

func _ratio(id: StringName, damage: int) -> float:
	return 1.0 - float(damage) / float(Mc.items.get_def(id).durability)

func _want_color(ratio: float) -> Color:
	return Color.from_hsv(ratio / 3.0, 1.0, 1.0)

func _assert_color_near(got: Color, want: Color, msg: String) -> void:
	assert_almost_eq(got.r, want.r, 0.01, msg + " R")
	assert_almost_eq(got.g, want.g, 0.01, msg + " G")
	assert_almost_eq(got.b, want.b, 0.01, msg + " B")

func _cell_view(id: StringName, damage: int, cell: int = _Layout.SLOT_PITCH) -> ItemStackView:
	var packed: PackedScene = load("res://mc_engine/public/hud/item_stack_view_mc.tscn")
	var sv: ItemStackView = packed.instantiate()
	add_child_autofree(sv)
	var st := ItemStack.new(_Cache.shared().type_for(id), 1, {"mc_data": {"damage": damage}})
	sv.update_stack(st, Vector2(cell, cell))
	return sv

func _view_of(screen: Control, path: String, x: int = 0, y: int = 0) -> ItemStackView:
	var iv: InventoryView = screen.get_node_or_null(path) as InventoryView
	if iv == null:
		return null
	return iv.get_item_view_at_position(x, y)

func _assert_cell_bar_hidden(sv: ItemStackView, msg: String) -> void:
	var fill: ColorRect = sv.get_node_or_null("DurabilityFill") as ColorRect
	var track: ColorRect = sv.get_node_or_null("DurabilityTrack") as ColorRect
	assert_true(fill == null or not fill.visible, "%s：不画彩条" % msg)
	assert_true(track == null or not track.visible, "%s：不画黑底条" % msg)

func _assert_cell_bar_color(sv: ItemStackView, id: StringName, damage: int, msg: String) -> void:
	var fill: ColorRect = sv.get_node_or_null("DurabilityFill") as ColorRect
	var track: ColorRect = sv.get_node_or_null("DurabilityTrack") as ColorRect
	assert_not_null(fill, "%s：彩条节点存在" % msg)
	assert_not_null(track, "%s：黑底节点存在" % msg)
	if fill == null or track == null:
		return
	var ratio := _ratio(id, damage)
	assert_true(fill.visible, "%s：彩条可见" % msg)
	assert_true(track.visible, "%s：黑底可见" % msg)
	assert_eq(fill.position, Vector2(3, 14), "%s：彩条在图标内 y=14 起" % msg)
	assert_almost_eq(fill.size.x, roundf(13.0 * ratio), 0.001, "%s：彩条宽 round(13×比例)" % msg)
	_assert_color_near(fill.color, _want_color(ratio), "%s：彩条颜色" % msg)

func _bind_durability() -> Control:
	var dur: Control = (load("res://mc_engine/public/hud/durability_base.tscn") as PackedScene).instantiate()
	add_child_autofree(dur)
	return dur

func _bar_at(dur: Control, slot: int) -> ColorRect:
	var r := _Layout.durability_rect(dur.get_viewport().get_visible_rect().size, slot)
	var top: ColorRect = null
	for child in dur.get_children():
		var cr := child as ColorRect
		if cr != null and cr.visible and cr.position == r.position:
			top = cr
	return top

func test_hotbar_shows_damage_bar_in_all_nine_slots() -> void:
	var dur := _bind_durability()
	_player.selected_slot = 0
	_player.inventory.set_slot(0, _stack(TORCH, 0, 5))
	_player.inventory.set_slot(1, _stack(PICK, 30))
	_player.inventory.set_slot(2, _stack(PICK, 0))
	_player.inventory.set_slot(3, _stack(STICK, 0, 4))
	_player.inventory.set_slot(4, _stack(DIAMOND_PICK, 300))
	_player.inventory.set_slot(5, _stack(PICK, 80))
	_player.inventory.set_slot(6, McStack.new())
	_player.inventory.set_slot(7, McStack.new())
	_player.inventory.set_slot(8, _stack(&"minecraft:wooden_pickaxe", 20))
	dur.bind(_player)
	assert_true(dur.visible, "有受损工具时快捷栏耐久层可见")
	for i in [0, 2, 3, 6, 7]:
		assert_null(_bar_at(dur, i), "槽 %d 未受损、无耐久或空格不画条" % i)
	for i in [1, 4, 5, 8]:
		var st: McStack = _player.inventory.get_slot(i)
		var ratio := _ratio(st.item_id, int(st.data.get("damage", 0)))
		var r := _Layout.durability_rect(dur.get_viewport().get_visible_rect().size, i)
		var bar := _bar_at(dur, i)
		if bar == null:
			fail_test("槽 %d 未选中受损工具也画条" % i)
			continue
		assert_almost_eq(bar.size.x, r.size.x * ratio, 0.01, "槽 %d 条宽随耐久比" % i)
		_assert_color_near(bar.color, _want_color(ratio), "槽 %d 条色走绿到红" % i)
	_player.selected_slot = 4
	_player.stats_changed.emit(_player)
	assert_not_null(_bar_at(dur, 1), "换选中槽后槽 1 仍画条")
	assert_not_null(_bar_at(dur, 8), "换选中槽后槽 8 仍画条")
	for i in [1, 4, 5, 8]:
		_player.inventory.set_slot(i, McStack.new())
	assert_false(dur.visible, "全部未受损时耐久层隐藏")

func test_hotbar_bar_on_unselected_slot_refreshes_on_item_damaged() -> void:
	var dur := _bind_durability()
	_player.selected_slot = 0
	_player.inventory.set_slot(5, _stack(PICK, 1))
	dur.bind(_player)
	var r := _Layout.durability_rect(dur.get_viewport().get_visible_rect().size, 5)
	var bar := _bar_at(dur, 5)
	if bar == null:
		fail_test("未选中槽 5 的受损镐画条")
		return
	assert_almost_eq(bar.size.x, r.size.x * _ratio(PICK, 1), 0.01, "初始条宽按 damage 1")
	var st: McStack = _player.inventory.get_slot(5)
	st.data["damage"] = 125
	Mc.events.emit(&"item_damaged", [_player, st.with_count(st.count), 125])
	var after := _bar_at(dur, 5)
	if after == null:
		fail_test("item_damaged 后槽 5 仍有条")
		return
	assert_almost_eq(after.size.x, r.size.x * _ratio(PICK, 125), 0.01, "item_damaged 后槽 5 条宽跟随")
	_assert_color_near(after.color, _want_color(_ratio(PICK, 125)), "item_damaged 后槽 5 条色变黄")
	assert_null(_bar_at(dur, 0), "选中槽 0 空着不画条")

func test_bar_colors_run_green_to_yellow_to_red() -> void:
	var dur := _bind_durability()
	_player.inventory.set_slot(1, _stack(PICK, 1))
	_player.inventory.set_slot(2, _stack(PICK, 125))
	_player.inventory.set_slot(3, _stack(PICK, 225))
	dur.bind(_player)
	var full := _bar_at(dur, 1)
	var half := _bar_at(dur, 2)
	var low := _bar_at(dur, 3)
	if full == null or half == null or low == null:
		fail_test("三把受损镐都画条")
		return
	assert_true(full.color.g > 0.95 and full.color.r < 0.05 and full.color.b < 0.05,
		"满耐久条是绿的（实际 %s）" % str(full.color))
	assert_true(half.color.r > 0.95 and half.color.g > 0.95 and half.color.b < 0.05,
		"半耐久条是黄的（实际 %s）" % str(half.color))
	assert_true(low.color.r > 0.95 and low.color.g < 0.3 and low.color.b < 0.05,
		"快用完条是红的（实际 %s）" % str(low.color))
	assert_gt(full.size.x, half.size.x, "耐久越低条越窄（满 > 半）")
	assert_gt(half.size.x, low.size.x, "耐久越低条越窄（半 > 快用完）")

func test_item_cell_draws_bar_color_and_width_by_ratio() -> void:
	var cases := [[1, 13, "满耐久绿"], [125, 7, "半耐久黄"], [225, 1, "快用完红"]]
	for c: Array in cases:
		var damage: int = int(c[0])
		var sv := _cell_view(PICK, damage)
		var track: ColorRect = sv.get_node_or_null("DurabilityTrack") as ColorRect
		var fill: ColorRect = sv.get_node_or_null("DurabilityFill") as ColorRect
		assert_not_null(track, "%s：格子有黑底条" % c[2])
		assert_not_null(fill, "%s：格子有彩色条" % c[2])
		if track == null or fill == null:
			continue
		var ratio := _ratio(PICK, damage)
		assert_true(track.visible and fill.visible, "%s：受损道具画条" % c[2])
		assert_eq(track.position, Vector2(3, 14), "%s：黑底在 x=3 y=14（16 图标内 x=2..14, y=13）" % c[2])
		assert_eq(track.size, Vector2(13, 2), "%s：黑底 13×2" % c[2])
		assert_eq(fill.position, Vector2(3, 14), "%s：彩条叠在黑底上" % c[2])
		assert_almost_eq(fill.size.x, float(c[1]), 0.001, "%s：彩条宽 round(13×比例)" % c[2])
		assert_almost_eq(fill.size.y, 2.0, 0.001, "%s：彩条高 2" % c[2])
		_assert_color_near(fill.color, _want_color(ratio), "%s：彩条颜色" % c[2])
		if damage == 1:
			assert_true(fill.color.g > 0.95 and fill.color.r < 0.05 and fill.color.b < 0.05, "格子满耐久绿")
		elif damage == 125:
			assert_true(fill.color.r > 0.95 and fill.color.g > 0.95 and fill.color.b < 0.05, "格子半耐久黄")
		else:
			assert_true(fill.color.r > 0.95 and fill.color.g < 0.3 and fill.color.b < 0.05, "格子快用完红")
	var undamaged := _cell_view(PICK, 0)
	_assert_cell_bar_hidden(undamaged, "未受损镐")
	var plain := _cell_view(TORCH, 5)
	_assert_cell_bar_hidden(plain, "无耐久上限物品")
	var packed: PackedScene = load("res://mc_engine/public/hud/item_stack_view_mc.tscn")
	var empty: ItemStackView = packed.instantiate()
	add_child_autofree(empty)
	empty.update_stack(null, Vector2(_Layout.SLOT_PITCH, _Layout.SLOT_PITCH))
	_assert_cell_bar_hidden(empty, "空格")

func test_item_cell_bar_scales_with_cell_size() -> void:
	for cell: int in [_Layout.SLOT_PITCH, 28, 32]:
		var sv := _cell_view(PICK, 125, cell)
		var track: ColorRect = sv.get_node_or_null("DurabilityTrack") as ColorRect
		var fill: ColorRect = sv.get_node_or_null("DurabilityFill") as ColorRect
		assert_not_null(track, "%d 格有黑底条" % cell)
		assert_not_null(fill, "%d 格有彩条" % cell)
		if track == null or fill == null:
			continue
		var s := float(cell) / float(_Layout.SLOT_PITCH)
		var ratio := _ratio(PICK, 125)
		var want_w := roundf(13.0 * ratio)
		assert_true(track.visible and fill.visible, "%d 格受损镐画条" % cell)
		assert_almost_eq(track.position.x, 3.0 * s, 0.001, "%d 格黑底 x 随格宽缩放" % cell)
		assert_almost_eq(track.position.y, 14.0 * s, 0.001, "%d 格黑底 y 随格宽缩放" % cell)
		assert_almost_eq(track.size.x, 13.0 * s, 0.001, "%d 格黑底宽随格宽缩放" % cell)
		assert_almost_eq(track.size.y, 2.0 * s, 0.001, "%d 格黑底高随格宽缩放" % cell)
		assert_almost_eq(fill.size.x, want_w * s, 0.001, "%d 格彩条宽 = round(13×比例) × 格宽/18" % cell)
		assert_almost_eq(fill.size.y, 2.0 * s, 0.001, "%d 格彩条高随格宽缩放" % cell)
		_assert_color_near(fill.color, _want_color(ratio), "%d 格彩条颜色" % cell)
		if cell == _Layout.SLOT_PITCH:
			assert_eq(fill.position, Vector2(3, 14), "桌面 18 格像素输出不动")
			assert_eq(fill.size, Vector2(7, 2), "桌面 18 格彩条 7×2")

func test_inventory_screen_draws_bars_in_every_area() -> void:
	_player.inventory.set_slot(0, _stack(PICK, 50))
	_player.inventory.set_slot(9, _stack(PICK, 0))
	_player.inventory.set_slot(10, _stack(DIAMOND_PICK, 780))
	_player.inventory.set_slot(11, _stack(TORCH, 0, 5))
	_player.inventory.set_slot(12, _stack(PICK, 200))
	_player.inventory.set_slot(ARMOR_FIRST, _stack(&"minecraft:iron_helmet", 40))
	_player.inventory.set_slot(ARMOR_FIRST + 1, _stack(&"minecraft:leather_chestplate", 20))
	_player.inventory.set_slot(ARMOR_FIRST + 2, _stack(&"minecraft:iron_leggings", 100))
	_player.inventory.set_slot(ARMOR_FIRST + 3, _stack(&"minecraft:iron_boots", 150))
	_player.inventory.set_slot(OFFHAND, _stack(&"minecraft:shield", 100))
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_not_null(screen, "背包屏打开")
	if screen == null:
		return
	await get_tree().process_frame
	await get_tree().process_frame
	var hotbar_v := _view_of(screen, "Hotbar", 0, 0)
	var main_dmg := _view_of(screen, "Main", 1, 0)
	var main_low := _view_of(screen, "Main", 3, 0)
	var main_ok := _view_of(screen, "Main", 0, 0)
	var main_torch := _view_of(screen, "Main", 2, 0)
	var off_v := _view_of(screen, "Offhand")
	assert_not_null(hotbar_v, "背包屏快捷栏格视图就位")
	assert_not_null(main_dmg, "背包主格受损镐视图就位")
	assert_not_null(main_low, "背包主格低耐久镐视图就位")
	assert_not_null(main_ok, "背包主格未受损镐视图就位")
	assert_not_null(main_torch, "背包主格火把视图就位")
	assert_not_null(off_v, "副手格视图就位")
	if hotbar_v != null:
		_assert_cell_bar_color(hotbar_v, PICK, 50, "背包屏快捷栏")
	if main_dmg != null:
		_assert_cell_bar_color(main_dmg, DIAMOND_PICK, 780, "背包主格受损镐")
	if main_low != null:
		_assert_cell_bar_color(main_low, PICK, 200, "背包主格快坏镐")
	if off_v != null:
		_assert_cell_bar_color(off_v, &"minecraft:shield", 100, "副手格盾")
	if main_ok != null:
		_assert_cell_bar_hidden(main_ok, "背包主格未受损镐")
	if main_torch != null:
		_assert_cell_bar_hidden(main_torch, "背包主格火把")
	var armor_ids: Array = [&"minecraft:iron_helmet", &"minecraft:leather_chestplate", &"minecraft:iron_leggings", &"minecraft:iron_boots"]
	var armor_dmg: Array = [40, 20, 100, 150]
	for i in range(4):
		var av := _view_of(screen, "Armor/Armor%d" % i)
		assert_not_null(av, "盔甲格 %d 视图就位" % i)
		if av != null:
			_assert_cell_bar_color(av, armor_ids[i], int(armor_dmg[i]), "盔甲格 %d" % i)

func test_chest_screen_draws_bars_in_container_and_player_cells() -> void:
	var inv := McInventory.new(27)
	inv.set_slot(4, _stack(PICK, 125))
	inv.set_slot(5, _stack(TORCH, 0, 3))
	inv.set_slot(14, _stack(PICK, 225))
	_player.inventory.set_slot(9, _stack(PICK, 1))
	var screen: Control = Mc.hud._open_screen(&"chest", inv)
	assert_not_null(screen, "箱子屏打开")
	if screen == null:
		return
	await get_tree().process_frame
	await get_tree().process_frame
	var box_half := _view_of(screen, "Main", 4, 0)
	var box_torch := _view_of(screen, "Main", 5, 0)
	var box_low := _view_of(screen, "Main", 5, 1)
	var player_cell := _view_of(screen, "PlayerMain", 0, 0)
	assert_not_null(box_half, "容器格半耐久镐视图就位")
	assert_not_null(box_torch, "容器格火把视图就位")
	assert_not_null(box_low, "容器格低耐久镐视图就位")
	assert_not_null(player_cell, "容器屏玩家背包格视图就位")
	if box_half != null:
		_assert_cell_bar_color(box_half, PICK, 125, "容器格半耐久镐")
	if box_low != null:
		_assert_cell_bar_color(box_low, PICK, 225, "容器格低耐久镐")
	if player_cell != null:
		_assert_cell_bar_color(player_cell, PICK, 1, "容器屏玩家背包格")
	if box_torch != null:
		_assert_cell_bar_hidden(box_torch, "容器格火把")
