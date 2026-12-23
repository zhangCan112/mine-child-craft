extends GutTest

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _ScreenScript := preload("res://mc_engine/internal/hud/hud_screen.gd")
const VANILLA := "res://packs/vanilla"

const STICK := &"minecraft:stick"
const PLANKS := &"minecraft:oak_planks"

var _player: McPlayer = null
var _grab_host: Control = null
var _own_grab: bool = false

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	for a: StringName in [&"inventory", &"pause", &"use"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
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
	Mc.packs.unload(&"vanilla")
	_Cache.shared().clear()
	for a: StringName in [&"inventory", &"pause", &"use", &"sneak", &"attack"]:
		if InputMap.has_action("mc_" + String(a)):
			Input.action_release("mc_" + String(a))

func test_01_chest_screen_opens_with_container_model() -> void:
	var inv := McInventory.new(27)
	var screen: Control = Mc.hud._open_screen(&"chest", inv)
	assert_ne(screen, null, "chest 屏打开")
	if screen == null:
		return
	await get_tree().process_frame
	await get_tree().process_frame
	assert_eq(screen.screen_id, &"chest", "screen_id = chest")
	assert_true(screen.get_script() == _ScreenScript, "脚本 = hud_screen.gd")
	assert_true(screen.has_node("Main"), "容器格 Main 存在")
	assert_true(screen.has_node("PlayerMain"), "玩家背包 PlayerMain 存在")
	assert_true(screen.has_node("Hotbar"), "快捷栏 Hotbar 存在")
	assert_true(screen.get_node("Main") is InventoryView, "Main 为 InventoryView")
	assert_true(screen.get_node("PlayerMain") is InventoryView, "PlayerMain 为 InventoryView")
	assert_true(screen.get_node("Hotbar") is InventoryView, "Hotbar 为 InventoryView")
	assert_eq(screen.get("_container"), inv, "容器模型已绑定")

func test_02_chest_views_bound_and_drag_ready() -> void:
	var inv := McInventory.new(27)
	var screen: Control = Mc.hud._open_screen(&"chest", inv)
	assert_ne(screen, null, "chest 屏打开")
	if screen == null:
		return
	inv.set_slot(4, Mc.items.stack(STICK, 7))
	_player.inventory.set_slot(9, Mc.items.stack(PLANKS, 3))
	await get_tree().process_frame
	await get_tree().process_frame
	var main: InventoryView = screen.get_node("Main")
	var pmain: InventoryView = screen.get_node("PlayerMain")
	var hotbar: InventoryView = screen.get_node("Hotbar")
	assert_eq(main.inventory.width, 9, "容器桥 9 列")
	assert_eq(main.inventory.height, 3, "容器桥 3 行")
	var container_item: ItemStack = main.inventory.get_item_at_positionv(Vector2(4, 0))
	assert_ne(container_item, null, "容器槽 (4,0) 可见")
	if container_item != null:
		assert_eq(container_item.count, 7, "容器物品 count 7")
	var player_item: ItemStack = pmain.inventory.get_item_at_positionv(Vector2(0, 0))
	assert_ne(player_item, null, "玩家背包 (0,0) 可见")
	if player_item != null:
		assert_eq(player_item.count, 3, "玩家物品 count 3")
	var placed: ItemStack = main.inventory.get_item_at_positionv(Vector2(4, 0))
	assert_ne(placed, null, "容器物品仍在")

func test_03_chest_transfer_container_to_player() -> void:
	var inv := McInventory.new(27)
	var screen: Control = Mc.hud._open_screen(&"chest", inv)
	assert_ne(screen, null, "chest 屏打开")
	if screen == null:
		return
	inv.set_slot(0, Mc.items.stack(STICK, 5))
	await get_tree().process_frame
	var main: InventoryView = screen.get_node("Main")
	var sv: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_ne(sv, null, "容器物品视图就位")
	if sv != null:
		var ret: ItemStack = main._quick_transfer_anywhere(sv, null, false)
		assert_eq(ret, null, "双击转移成功")
	assert_true(inv.get_slot(0).is_empty(), "容器槽空")
	assert_eq(_player.inventory.count_of(STICK), 5, "玩家收到 5 stick")

func test_04_death_closes_open_chest() -> void:
	var scr: Control = (load("res://mc_engine/public/hud/chest_base.tscn") as PackedScene).instantiate()
	scr.set("screen_id", &"chest")
	scr.bind(McInventory.new(27))
	var opened: Control = Mc.hud.open(scr)
	assert_not_null(opened, "chest 屏打开")
	if opened == null:
		return
	assert_true(_player.damage(1000.0, {"kind": &"void"}), "致死")
	await get_tree().process_frame
	assert_false(is_instance_valid(opened), "死亡即关容器屏")
	_player.request_respawn()
	Input.action_press(&"mc_forward")
	assert_gt(Mc.input.move_vector().y, 0.0, "重生后无屏残留，世界输入恢复")
	Input.action_release(&"mc_forward")
