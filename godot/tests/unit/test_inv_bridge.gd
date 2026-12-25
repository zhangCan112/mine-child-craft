extends GutTest

const ScreenScene := preload("res://mc_engine/public/hud/inventory_base.tscn")
const CacheScript := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"
const DIRT := &"minecraft:dirt"
const CHEST := 16 * 2 + 4 + 1
const CHESTPLATE := &"minecraft:iron_chestplate"

var _screen: Control = null
var _player: McPlayer = null
var _entities_before: int = 0
var _grab_host: Control = null
var _own_grab: bool = false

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
	_player.position = Vector3(4.5, 0, 0.5)
	add_child_autofree(_player)
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_entities_before = Mc.entities.all().size()

func after_each() -> void:
	if _screen != null and is_instance_valid(_screen):
		_screen.unbind()
		_screen.free()
	_screen = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	if _player != null and is_instance_valid(_player):
		_player.set("_inventory", McInventory.new())
	if _own_grab:
		var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
		if gi != null and gi.drop_surface_node != null and is_instance_valid(gi.drop_surface_node):
			gi.drop_surface_node.free()
	CacheScript.shared().clear()
	Mc.packs.unload(&"vanilla")

func _set_slot(i: int, id: StringName, count: int) -> void:
	var st := McStack.new()
	st.item_id = id
	st.count = count
	_player.inventory.set_slot(i, st)

func _open(model) -> Control:
	_screen = ScreenScene.instantiate()
	add_child_autofree(_screen)
	_screen.bind(model)
	await get_tree().process_frame
	return _screen

func _type(id: StringName) -> ItemType:
	return CacheScript.shared().type_for(id)

func test_pull_mirrors_slots() -> void:
	_set_slot(3, PLANKS, 12)
	_set_slot(20, STICK, 5)
	await _open(_player)
	var hotbar: InventoryView = _screen.get_node("Hotbar")
	var main: InventoryView = _screen.get_node("Main")
	assert_eq(hotbar.inventory.get_item_at_position(3, 0).count, 12, "Hotbar(3,0) = 槽 3 planks×12")
	assert_eq(main.inventory.get_item_at_position(2, 1).count, 5, "Main(2,1) = 槽 20 stick×5")
	assert_eq(main.inventory.get_item_at_position(5, 2), null, "空槽镜像为空")

func test_push_writes_back() -> void:
	_set_slot(20, STICK, 5)
	await _open(_player)
	var main: InventoryView = _screen.get_node("Main")
	var hotbar: InventoryView = _screen.get_node("Hotbar")
	assert_eq(main.inventory.try_add_item(ItemStack.new(_type(STICK), 7)), 7, "7 支全部放入")
	assert_eq(_player.inventory.get_slot(20).count, 12, "槽 20 = 12（真值回写）")
	var st: ItemStack = main.inventory.get_item_at_position(2, 1)
	main.inventory.add_items_to_stack(st, -2)
	assert_eq(_player.inventory.get_slot(20).count, 10, "槽 20 = 10")
	_set_slot(0, DIRT, 1)
	_set_slot(1, DIRT, 1)
	_set_slot(2, DIRT, 1)
	_set_slot(3, PLANKS, 12)
	await get_tree().process_frame
	hotbar._grab_stack(3, 12)
	assert_eq(_player.inventory.get_slot(3).count, 0, "槽 3 空（grab 移除）")
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 12, "光标栈 12")
	var back: ItemStack = main.inventory.try_place_stackv(GrabbedItemStackView.grabbed_stack, Vector2(0, 0))
	assert_eq(back, null, "放置成功返回 null")
	assert_eq(_player.inventory.get_slot(9).item_id, PLANKS, "槽 9 = planks")
	assert_eq(_player.inventory.get_slot(9).count, 12, "槽 9 = 12")
	var planks: ItemStack = main.inventory.get_item_at_position(0, 0)
	main.inventory.move_item_to_pos(planks, Vector2(5, 2))
	assert_eq(_player.inventory.get_slot(9).count, 0, "槽 9 空")
	assert_eq(_player.inventory.get_slot(32).item_id, PLANKS, "槽 32 = planks")
	assert_eq(_player.inventory.get_slot(32).count, 12, "槽 32 = 12")
	GrabbedItemStackView.get_instance().update_stack(null)
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标栈清空")

func test_external_changed_pulls() -> void:
	for i in range(9):
		_set_slot(i, DIRT, 64)
	_set_slot(20, STICK, 64)
	_set_slot(32, STICK, 64)
	await _open(_player)
	var main: InventoryView = _screen.get_node("Main")
	var add_st := McStack.new()
	add_st.item_id = STICK
	add_st.count = 3
	assert_eq(_player.inventory.add(add_st), 0, "3 支入包（槽 9 空格）")
	await get_tree().process_frame
	assert_eq(main.inventory.get_item_at_position(0, 0).count, 3, "镜像出现 count = 3 新栈（槽 0 → Main(0,0)）")
	_player.inventory.set_slot(32, McStack.new())
	await get_tree().process_frame
	assert_eq(main.inventory.get_item_at_position(5, 2), null, "槽 32 清空 → 镜像同步消失")

func _damage_at(i: int) -> int:
	return int(_player.inventory.get_slot(i).data.get("damage", 0))

func _mirror_damage(ist: ItemStack) -> int:
	if ist == null or not ist.extra_properties.has("mc_data"):
		return -1
	return int((ist.extra_properties["mc_data"] as Dictionary).get("damage", 0))

func test_engine_damage_in_place_reaches_open_screen() -> void:
	_player.inventory.set_slot(CHEST, Mc.items.stack(CHESTPLATE, 1))
	await _open(_player)
	var armor: InventoryView = _screen.get_node("Armor/Armor1")
	var main: InventoryView = _screen.get_node("Main")
	assert_true(_player.damage(4.0, {"kind": &"attack"}), "开着背包屏穿着胸甲挨打")
	assert_eq(_damage_at(CHEST), 1, "引擎在原地记下伤害 1")
	assert_eq(_mirror_damage(armor.inventory.get_item_at_position(0, 0)), 1, "屏里的护甲格同步到伤害 1")
	main.inventory.move_item_to_pos(armor.inventory.get_item_at_position(0, 0), Vector2(0, 0))
	assert_true(_player.inventory.get_slot(CHEST).is_empty(), "胸甲离开护甲格")
	assert_eq(_damage_at(9), 1, "挪进主背包的胸甲带着伤害 1")

func test_engine_repair_in_place_survives_screen_edits() -> void:
	var plate := Mc.items.stack(CHESTPLATE, 1)
	plate.data["damage"] = 10
	plate.data["enchants"] = {&"mending": 1}
	_player.inventory.set_slot(20, plate)
	_set_slot(9, STICK, 5)
	await _open(_player)
	var main: InventoryView = _screen.get_node("Main")
	_player.add_xp(1)
	assert_eq(_damage_at(20), 8, "经验修补在原地修掉 2 点")
	assert_eq(_mirror_damage(main.inventory.get_item_at_position(2, 1)), 8, "屏里的格同步到伤害 8")
	main.inventory.add_items_to_stack(main.inventory.get_item_at_position(0, 0), -2)
	assert_eq(int(_player.inventory.get_slot(9).count), 3, "动过的格照常回写")
	assert_eq(_damage_at(20), 8, "动了同屏别的格之后修补没被镜像里的旧数据撤销")

func test_push_skips_slots_the_player_left_alone() -> void:
	_player.inventory.set_slot(20, Mc.items.stack(CHESTPLATE, 1))
	_set_slot(9, STICK, 5)
	await _open(_player)
	_player.inventory.get_slot(20).data["damage"] = 7
	var main: InventoryView = _screen.get_node("Main")
	main.inventory.add_items_to_stack(main.inventory.get_item_at_position(0, 0), -2)
	assert_eq(int(_player.inventory.get_slot(9).count), 3, "动过的格照常回写")
	assert_eq(_damage_at(20), 7, "没动过的格不被镜像里的旧数据盖回去")

func test_unbind_returns_grabbed() -> void:
	_set_slot(0, DIRT, 1)
	_set_slot(1, DIRT, 1)
	_set_slot(2, DIRT, 1)
	_set_slot(3, PLANKS, 12)
	await _open(_player)
	var hotbar: InventoryView = _screen.get_node("Hotbar")
	hotbar._grab_stack(3, 12)
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 12, "grab 12")
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_player.inventory.get_slot(3).count, 12, "回包槽 3 = 12（背包首空格，票面槽 9 见实测记录）")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "unbind 清光标")
	assert_eq(_player.inventory.count_of(PLANKS), 12, "planks 全量回包")
	assert_eq(Mc.entities.all().size(), _entities_before, "未满包不丢实体")

func test_unbind_full_inventory_drops() -> void:
	for i in range(36):
		_set_slot(i, DIRT, 64)
	_set_slot(0, DIRT, 1)
	_set_slot(1, DIRT, 1)
	_set_slot(2, DIRT, 1)
	_set_slot(3, PLANKS, 12)
	await _open(_player)
	var hotbar: InventoryView = _screen.get_node("Hotbar")
	hotbar._grab_stack(3, 12)
	_set_slot(3, DIRT, 64)
	await get_tree().process_frame
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(PLANKS), 0, "满包 planks 没入包")
	assert_eq(Mc.entities.all().size(), _entities_before + 1, "多 1 个 mc:item")
	var found := false
	for e in Mc.entities.all():
		if e.data.get("stack", {}).get("item_id", &"") == PLANKS:
			found = true
			assert_eq(e.data["stack"]["count"], 12, "实体 count = 剩余 12")
			assert_eq(e.data.get("thrown", true), false, "回包丢弃 thrown = false")
	assert_true(found, "掉落实体为 planks")

func test_base_scene_instantiates() -> void:
	_set_slot(0, STICK, 1)
	await _open(_player)
	assert_eq(InventoryView.get_instances().size(), 9, "9 个 InventoryView（含 4 护甲槽 + 1 副手槽）")
	assert_true(_screen.get_node("Craft").inventory is GridInventory, "Craft = 2×2 GridInventory")
	assert_true(_screen.get_node("Result").inventory is Inventory, "Result = 一维 Inventory")
	assert_eq(_screen.get_node("Result").inventory.width, 1, "Result 1 格")
	assert_eq(_screen.get_node("Main").inventory.width, 9, "Main 9 列")
	assert_eq(_screen.get_node("Main").inventory.height, 3, "Main 3 行")
	_screen.unbind()
	_screen.queue_free()
	_screen = null
	await get_tree().process_frame

func test_null_bind_craft_screen() -> void:
	await _open(null)
	var craft: InventoryView = _screen.get_node("Craft")
	var result: InventoryView = _screen.get_node("Result")
	assert_eq(craft.inventory.width, 2, "Craft 2 列")
	assert_eq(craft.inventory.height, 2, "Craft 2 行")
	assert_eq(result.inventory.width, 1, "Result 1 格")
	assert_eq(result.interaction_mode, 1, "Result = CAN_TAKE（只许拿）")
	assert_eq(craft.inventory.try_add_item(ItemStack.new(_type(STICK), 3)), 3, "3 支入合成格")
	assert_eq(_screen._craft.get_slot(0).count, 3, "回写 _craft 槽 0")
	_screen.unbind()
	await get_tree().process_frame
	assert_eq(_screen._craft.get_slot(0).count, 3, "无玩家屏 unbind 不动临时合成格")
	assert_true(_screen._bridges.is_empty(), "unbind 断全部桥")
