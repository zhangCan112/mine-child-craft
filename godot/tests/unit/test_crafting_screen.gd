extends GutTest

const CraftingScene := preload("res://mc_engine/public/hud/crafting_base.tscn")
const InventoryScene := preload("res://mc_engine/public/hud/inventory_base.tscn")
const CacheScript := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"
const LOG := &"minecraft:oak_log"

var _screen: Control = null
var _player: McPlayer = null
var _grab_host: Control = null
var _own_grab: bool = false
var _crafted: Array = []
var _craft_sub: int = -1

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	if GrabbedItemStackView.get_instance() == null:
		_own_grab = true
		_grab_host = Control.new()
		add_child_autofree(_grab_host)
		var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
		_grab_host.add_child(grabbed)
		await get_tree().process_frame
	_player = McPlayer.new()
	add_child_autofree(_player)
	var prev_player: McPlayer = Mc.game.player
	Mc.game.player = _player
	_crafted = []

func after_each() -> void:
	if _craft_sub >= 0:
		Mc.events.off(_craft_sub)
		_craft_sub = -1
	Mc.events.off_all(self)
	Mc.game.player = null
	if _screen != null and is_instance_valid(_screen):
		_screen.unbind()
		_screen.free()
	_screen = null
	if _own_grab:
		var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
		if gi != null and gi.drop_surface_node != null and is_instance_valid(gi.drop_surface_node):
			gi.drop_surface_node.free()
	CacheScript.shared().clear()
	Mc.packs.unload(&"vanilla")

func _open(scene: PackedScene, model = null) -> Control:
	_screen = scene.instantiate()
	add_child_autofree(_screen)
	_screen.bind(model)
	await get_tree().process_frame
	return _screen

func _pickaxe_grid() -> void:
	var slots := {0: PLANKS, 1: PLANKS, 2: PLANKS, 4: STICK, 7: STICK}
	for i in 9:
		if slots.has(i):
			var st := McStack.new()
			st.item_id = slots[i]
			st.count = 1
			_screen._craft.set_slot(i, st)

func test_crafting_base_result() -> void:
	await _open(CraftingScene)
	var result: InventoryView = _screen.get_node("Result")
	assert_eq(_screen.get_node("Craft").inventory.width, 3, "Craft 3 列")
	_pickaxe_grid()
	await get_tree().process_frame
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_ne(item, null, "结果格非空")
	if item != null:
		assert_eq(int(item.count), 1, "结果 count == 1")
		assert_eq(String(item.item_type.name), "minecraft:wooden_pickaxe", "产物 id（item_type.name = 注册 id）")

func test_take_consumes_and_emits() -> void:
	_craft_sub = Mc.events.on(&"recipe_crafted", func(recipe, count) -> void: _crafted.append([recipe, count]))
	await _open(CraftingScene)
	var result: InventoryView = _screen.get_node("Result")
	var counts := {0: PLANKS, 1: PLANKS, 2: PLANKS, 4: STICK, 7: STICK}
	var amounts := {0: 3, 1: 3, 2: 3, 4: 2, 7: 2}
	for i in 9:
		var st := McStack.new()
		if amounts.has(i):
			st.item_id = counts[i]
			st.count = amounts[i]
		_screen._craft.set_slot(i, st)
	await get_tree().process_frame
	result._grab_stack(0, 1)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 2, "板 3→2")
	assert_eq(_screen._craft.get_slot(4).count, 1, "棍 2→1")
	assert_eq(_crafted.size(), 1, "recipe_crafted 1 次")
	if _crafted.size() == 1:
		var pair: Array = _crafted[0]
		assert_true(pair[0] is McRecipe, "载荷[0] = McRecipe")
		assert_eq((pair[0] as McRecipe).result_id, &"minecraft:wooden_pickaxe", "载荷 recipe = 木镐配方")
		assert_eq(int(pair[1]), 1, "载荷 count = 1")
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_ne(item, null, "重新 match → 结果格补新栈")
	GrabbedItemStackView.get_instance().update_stack(null)

func test_quick_transfer_to_player() -> void:
	await _open(CraftingScene)
	var result: InventoryView = _screen.get_node("Result")
	_pickaxe_grid()
	await get_tree().process_frame
	var view: ItemStackView = result.get_item_view_at_position(0, 0)
	assert_ne(view, null, "结果格 ItemStackView 就位")
	if view != null:
		var returned: ItemStack = result._quick_transfer_anywhere(view)
		assert_eq(returned, null, "转移成功返回 null")
	assert_eq(_player.inventory.count_of(&"minecraft:wooden_pickaxe"), 1, "背包出现 wooden_pickaxe")

func test_shift_craft_with_full_main_inventory_keeps_materials() -> void:
	await _open(CraftingScene)
	for i in 36:
		_player.inventory.set_slot(i, Mc.items.stack(LOG, 64))
	_pickaxe_grid()
	await get_tree().process_frame
	var made: int = _screen.shift_craft_all()
	assert_eq(made, 0, "主背包 36 格全满：一次也合不成")
	assert_eq(_player.inventory.count_of(&"minecraft:wooden_pickaxe"), 0, "背包里没有凭空多出的镐")
	assert_eq(_screen._craft.get_slot(0).count, 1, "合成格的板没被消耗")
	assert_eq(_screen._craft.get_slot(7).count, 1, "合成格的棍没被消耗")

const HONEY_BOTTLE := &"minecraft:honey_bottle"
const GLASS_BOTTLE := &"minecraft:glass_bottle"

func _dropped_count(id: StringName) -> int:
	var n := 0
	for e in Mc.entities.all():
		if e == null or e.def == null or e.def.id != &"mc:item":
			continue
		var st: Dictionary = e.data.get("stack", {})
		if String(st.get("item_id", "")) == String(id):
			n += int(st.get("count", 0))
	return n

func test_take_sugar_leaves_glass_bottle_in_inventory() -> void:
	await _open(CraftingScene)
	var result: InventoryView = _screen.get_node("Result")
	_screen._craft.set_slot(0, Mc.items.stack(HONEY_BOTTLE, 2))
	await get_tree().process_frame
	result._grab_stack(0, 1)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 1, "蜂蜜瓶 2→1")
	assert_eq(_player.inventory.count_of(&"minecraft:sugar"), 0, "糖在光标上，不在背包")
	assert_eq(_player.inventory.count_of(GLASS_BOTTLE), 1, "背包多出 1 个空玻璃瓶")

func test_shift_craft_honey_block_returns_four_bottles_per_craft() -> void:
	await _open(CraftingScene)
	for i in [0, 1, 3, 4]:
		_screen._craft.set_slot(i, Mc.items.stack(HONEY_BOTTLE, 3))
	await get_tree().process_frame
	var made: int = _screen.shift_craft_all()
	assert_eq(made, 3, "3 轮蜂蜜块")
	assert_eq(_player.inventory.count_of(&"minecraft:honey_block"), 3, "背包 3 块蜂蜜块")
	assert_eq(_player.inventory.count_of(GLASS_BOTTLE), 12, "每轮 4 个空玻璃瓶，共 12 个回到背包")

func test_container_that_does_not_fit_drops_at_player_feet() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_player.global_position = Vector3(4.5, 1.0, 4.5)
	await _open(CraftingScene)
	for i in 36:
		_player.inventory.set_slot(i, Mc.items.stack(LOG, 64))
	_screen._craft.set_slot(0, Mc.items.stack(HONEY_BOTTLE, 2))
	await get_tree().process_frame
	var result: InventoryView = _screen.get_node("Result")
	result._grab_stack(0, 1)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 1, "蜂蜜瓶 2→1")
	assert_eq(_player.inventory.count_of(GLASS_BOTTLE), 0, "背包满了，玻璃瓶塞不进去")
	assert_eq(_dropped_count(GLASS_BOTTLE), 1, "空玻璃瓶掉在玩家脚边")
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()

func test_take_result_then_unbind_same_frame_does_not_refund() -> void:
	await _open(CraftingScene)
	var result: InventoryView = _screen.get_node("Result")
	var cells := {0: PLANKS, 1: PLANKS, 2: PLANKS, 4: STICK, 7: STICK}
	for i in 9:
		if cells.has(i):
			_screen._craft.set_slot(i, Mc.items.stack(cells[i], 2))
	await get_tree().process_frame
	result._grab_stack(0, 1)
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(&"minecraft:wooden_pickaxe"), 1, "产出到手")
	assert_eq(_player.inventory.count_of(PLANKS), 3, "用掉的 3 块板不退回，剩下 3 块退回")
	assert_eq(_player.inventory.count_of(STICK), 2, "用掉的 2 根棍不退回，剩下 2 根退回")
	assert_engine_error_count(0, "关屏后延迟结算空转零报错")

func test_unbind_does_not_hand_out_result_preview() -> void:
	await _open(InventoryScene)
	_screen._craft.set_slot(0, Mc.items.stack(LOG, 1))
	await get_tree().process_frame
	var result: InventoryView = _screen.get_node("Result")
	assert_ne(result.inventory.get_item_at_position(0, 0), null, "合成格里是原木 → 结果格有木板预览")
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(LOG), 1, "原木退回")
	assert_eq(_player.inventory.count_of(PLANKS), 0, "预览的木板不白给")

func test_unbind_returns_craft_cells() -> void:
	await _open(CraftingScene)
	var st := McStack.new()
	st.item_id = STICK
	st.count = 2
	_screen._craft.set_slot(0, st)
	await get_tree().process_frame
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(STICK), 2, "剩料回包 stick ×2")
	assert_eq(_screen._craft.get_slot(0).count, 0, "临时合成格清空")

func test_inventory_2x2_crafting_table() -> void:
	await _open(InventoryScene)
	var result: InventoryView = _screen.get_node("Result")
	for i in 4:
		var st := McStack.new()
		st.item_id = PLANKS
		st.count = 1
		_screen._craft.set_slot(i, st)
	await get_tree().process_frame
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_ne(item, null, "2×2 结果非空")
	if item != null:
		assert_eq(String(item.item_type.name), "minecraft:crafting_table", "产物 crafting_table")

func test_removed_stack_view_leaves_hit_testing() -> void:
	await _open(InventoryScene)
	var result: InventoryView = _screen.get_node("Result")
	var st := McStack.new()
	st.item_id = LOG
	st.count = 2
	_screen._craft.set_slot(0, st)
	await get_tree().process_frame
	var view: ItemStackView = result.get_item_view_at_position(0, 0)
	assert_ne(view, null, "结果格 ItemStackView 就位")
	if view == null:
		return
	assert_eq(view.mouse_filter, Control.MOUSE_FILTER_STOP, "取走前可点")
	result._grab_stack(0)
	assert_true(view.is_queued_for_deletion(), "取走后旧节点排入销毁队列")
	assert_eq(view.mouse_filter, Control.MOUSE_FILTER_IGNORE, "旧节点当帧即退出命中测试")
	await get_tree().process_frame
	assert_engine_error_count(0, "取走结果格零报错")
	assert_eq(_screen._craft.get_slot(0).count, 1, "消耗 1 个原木")
	var fresh: ItemStackView = result.get_item_view_at_position(0, 0)
	assert_ne(fresh, null, "下一帧结果格换上新节点")
	if fresh != null:
		assert_eq(fresh.mouse_filter, Control.MOUSE_FILTER_STOP, "新节点照常可点")

func test_removed_stack_view_leaves_hit_testing_on_main() -> void:
	await _open(InventoryScene)
	var main: InventoryView = _screen.get_node("Main")
	_player.inventory.set_slot(9, Mc.items.stack(STICK, 3))
	await get_tree().process_frame
	var view: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_ne(view, null, "主格 ItemStackView 就位")
	if view == null:
		return
	main._grab_stack(view.stack.index_in_inventory)
	assert_true(view.is_queued_for_deletion(), "主格旧节点排入销毁队列")
	assert_eq(view.mouse_filter, Control.MOUSE_FILTER_IGNORE, "主格旧节点当帧即退出命中测试")
	assert_engine_error_count(0, "取走主格零报错")

func test_right_click_result_takes_whole_stack_and_charges_once() -> void:
	await _open(InventoryScene)
	var result: InventoryView = _screen.get_node("Result")
	_screen._craft.set_slot(0, Mc.items.stack(LOG, 1))
	await get_tree().process_frame
	result._grab_stack(0, 2)
	await get_tree().process_frame
	assert_eq(int(GrabbedItemStackView.grabbed_stack.count), 4, "右键拆半放不回结果格：整组 4 块一次拿走")
	assert_eq(_screen._craft.get_slot(0).count, 0, "整取结算 1 次")
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_eq(item, null, "合成格已空：结果格无预览")

func test_partial_take_charges_one_craft() -> void:
	await _open(InventoryScene)
	var main: InventoryView = _screen.get_node("Main")
	var result: InventoryView = _screen.get_node("Result")
	_screen._craft.set_slot(0, Mc.items.stack(LOG, 1))
	_player.inventory.set_slot(9, Mc.items.stack(PLANKS, 62))
	await get_tree().process_frame
	main._grab_stack(0)
	result._grab_stack(0)
	await get_tree().process_frame
	assert_eq(int(GrabbedItemStackView.grabbed_stack.count), 64, "光标 62 块只放得下 2 块")
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_ne(item, null, "放不下的 2 块留在结果格")
	if item != null:
		assert_eq(int(item.count), 2, "余量 2 块")
	assert_eq(_screen._craft.get_slot(0).count, 0, "取走一部分也结算：原木用掉")
	assert_engine_error_count(0, "部分取走零报错")

func test_paid_remainder_is_free_and_next_preview_costs_again() -> void:
	await _open(InventoryScene)
	var main: InventoryView = _screen.get_node("Main")
	var result: InventoryView = _screen.get_node("Result")
	_screen._craft.set_slot(0, Mc.items.stack(LOG, 2))
	_player.inventory.set_slot(9, Mc.items.stack(PLANKS, 62))
	await get_tree().process_frame
	main._grab_stack(0)
	result._grab_stack(0)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 1, "首次部分取走结算 1 次")
	GrabbedItemStackView.get_instance().update_stack(null)
	result._grab_stack(0)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 1, "取已付料的余量不再扣料")
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_ne(item, null, "余量取完后补出下一次预览")
	if item != null:
		assert_eq(int(item.count), 4, "预览 4 块")
	GrabbedItemStackView.get_instance().update_stack(null)
	result._grab_stack(0)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 0, "第二次整取再结算")

func test_failed_shift_transfer_keeps_materials_and_unpaid_preview() -> void:
	await _open(InventoryScene)
	var result: InventoryView = _screen.get_node("Result")
	for i in range(41):
		_player.inventory.set_slot(i, Mc.items.stack(STICK, 64))
	_screen._craft.set_slot(0, Mc.items.stack(LOG, 3))
	await get_tree().process_frame
	var view: ItemStackView = result.get_item_view_at_position(0, 0)
	assert_ne(view, null, "满包：结果格 ItemStackView 就位")
	if view != null:
		result._quick_transfer_anywhere(view)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 3, "背包满：转移失败不扣原料")
	assert_eq(_player.inventory.count_of(PLANKS), 0, "木板没有进背包")
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	assert_ne(item, null, "背包满：放回的结果格预览还在")
	for i in range(41):
		_player.inventory.set_slot(i, McStack.new())
	result._grab_stack(0)
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 2, "放回的预览仍是未付的：真取走时才结算")

func test_partial_take_then_unbind_charges_and_hands_remainder() -> void:
	await _open(InventoryScene)
	var main: InventoryView = _screen.get_node("Main")
	var result: InventoryView = _screen.get_node("Result")
	_screen._craft.set_slot(0, Mc.items.stack(LOG, 1))
	_player.inventory.set_slot(9, Mc.items.stack(PLANKS, 62))
	await get_tree().process_frame
	main._grab_stack(0)
	result._grab_stack(0)
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(LOG), 0, "用掉的原木不退回")
	assert_eq(_player.inventory.count_of(PLANKS), 66, "原有 62 + 取走 2 + 付过料的余量 2")
	assert_engine_error_count(0, "关屏结算零报错")
