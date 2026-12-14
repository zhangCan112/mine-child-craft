extends GutTest

const CraftingScene := preload("res://mc_engine/public/hud/crafting_base.tscn")
const InventoryScene := preload("res://mc_engine/public/hud/inventory_base.tscn")
const CacheScript := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const VANILLA := "res://packs/vanilla"

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"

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
