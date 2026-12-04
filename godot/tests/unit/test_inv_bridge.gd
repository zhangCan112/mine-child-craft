## test_inv_bridge.gd — test
## 职责：W3-01 镜像桥用例——pull 36 格 / push 回写 / 五种 Wyvernbox 操作落 McInventory / 外部 changed 回 pull / 光标关屏回包（含满包丢弃）
## interface: test_*（GUT）
## 依赖: Mc（packs / entities）、McPlayer / McInventory / McStack、inventory_base.tscn、addons/wyvernbox_prefabs
## 可测性: headless GUT（godot-headless.test.js 包装）
extends GutTest

const ScreenScene := preload("res://mc_engine/public/hud/inventory_base.tscn")
const CacheScript := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"
const DIRT := &"minecraft:dirt"

var _screen: Control = null
var _player: McPlayer = null
var _entities_before: int = 0
var _grab_host: Control = null
var _own_grab: bool = false


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	# W3-03 起 GrabbedItemStackView 全树唯一：Mc.hud 的 hud_root 已建一份（autoload 期），
	# 缺失（直接跑旧夹具 / HUD 未建）才自建一份挂在 CanvasItem 下
	if GrabbedItemStackView.get_instance() == null:
		_own_grab = true
		_grab_host = Control.new()
		add_child_autofree(_grab_host)
		var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
		_grab_host.add_child(grabbed)
		await get_tree().process_frame
	_player = McPlayer.new()
	_player.position = Vector3(4.5, 0, 0.5)  # 丢弃点 eye+(0,0,-0.3) 落在 (0,0) 列
	add_child_autofree(_player)
	# 平地夹具列：spawn mc:item 需区块已加载（丢弃用例用）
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
		_player.set("_inventory", McInventory.new())  # 票 W4-05：inventory getter-only → 白盒注入
	# W3-03：HUD 常驻的 grabbed 实例（含其自建 DropSurface）不释放，跨用例复用；
	# 仅自建的场合（HUD 缺席）才显式清 DropSurface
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


# 开屏 + bind + 等一帧（bind 须紧跟 add_child：InventoryView._ready 次帧无条件 load_state()，
# inventory 缺席即 SCRIPT ERROR，实测踩坑）
func _open(model) -> Control:
	_screen = ScreenScene.instantiate()
	add_child_autofree(_screen)
	_screen.bind(model)
	await get_tree().process_frame
	return _screen


func _type(id: StringName) -> ItemType:
	return CacheScript.shared().type_for(id)


# ① pull：槽 3 / 槽 20 → Hotbar(3,0) / Main(2,1)
func test_pull_mirrors_slots() -> void:
	_set_slot(3, PLANKS, 12)
	_set_slot(20, STICK, 5)
	await _open(_player)
	var hotbar: InventoryView = _screen.get_node("Hotbar")
	var main: InventoryView = _screen.get_node("Main")
	assert_eq(hotbar.inventory.get_item_at_position(3, 0).count, 12, "Hotbar(3,0) = 槽 3 planks×12")
	assert_eq(main.inventory.get_item_at_position(2, 1).count, 5, "Main(2,1) = 槽 20 stick×5")
	assert_eq(main.inventory.get_item_at_position(5, 2), null, "空槽镜像为空")


# ② push：try_add_item / add_items_to_stack / _grab_stack / try_place_stackv / move_item_to_pos 全落 McInventory
func test_push_writes_back() -> void:
	_set_slot(20, STICK, 5)
	await _open(_player)
	var main: InventoryView = _screen.get_node("Main")
	var hotbar: InventoryView = _screen.get_node("Hotbar")
	# try_add_item(stick×7) → 与槽 20 同 extras 叠加 = 12
	assert_eq(main.inventory.try_add_item(ItemStack.new(_type(STICK), 7)), 7, "7 支全部放入")
	assert_eq(_player.inventory.get_slot(20).count, 12, "槽 20 = 12（真值回写）")
	# add_items_to_stack(-2) → 10
	var st: ItemStack = main.inventory.get_item_at_position(2, 1)
	main.inventory.add_items_to_stack(st, -2)
	assert_eq(_player.inventory.get_slot(20).count, 10, "槽 20 = 10")
	# _grab_stack：槽 0–2 放垫底栈使 planks 栈 index_in_inventory = 3
	_set_slot(0, DIRT, 1)
	_set_slot(1, DIRT, 1)
	_set_slot(2, DIRT, 1)
	_set_slot(3, PLANKS, 12)
	await get_tree().process_frame
	hotbar._grab_stack(3, 12)
	assert_eq(_player.inventory.get_slot(3).count, 0, "槽 3 空（grab 移除）")
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 12, "光标栈 12")
	# try_place_stackv 到 Main(0,0) = 槽 9
	var back: ItemStack = main.inventory.try_place_stackv(GrabbedItemStackView.grabbed_stack, Vector2(0, 0))
	assert_eq(back, null, "放置成功返回 null")
	assert_eq(_player.inventory.get_slot(9).item_id, PLANKS, "槽 9 = planks")
	assert_eq(_player.inventory.get_slot(9).count, 12, "槽 9 = 12")
	# move_item_to_pos (0,0)→(5,2)：槽 9 空、槽 32 = 12
	var planks: ItemStack = main.inventory.get_item_at_position(0, 0)
	main.inventory.move_item_to_pos(planks, Vector2(5, 2))
	assert_eq(_player.inventory.get_slot(9).count, 0, "槽 9 空")
	assert_eq(_player.inventory.get_slot(32).item_id, PLANKS, "槽 32 = planks")
	assert_eq(_player.inventory.get_slot(32).count, 12, "槽 32 = 12")
	# 光标栈由视图层清空（update_stack(null)）
	GrabbedItemStackView.get_instance().update_stack(null)
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标栈清空")


# ③ 外部变化：add（满格另起新栈）→ 下一帧镜像出现；set_slot 空 → 镜像同步消失
func test_external_changed_pulls() -> void:
	for i in range(9):
		_set_slot(i, DIRT, 64)  # 满快捷栏：add 只能落到主格槽 9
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


# ④ 光标回包：grab 后 unbind → 回背包、光标清空；满包 → 剩余 spawn mc:item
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


# ④b 满包回包 → 剩余 spawn mc:item（count = 剩余 12）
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
	_set_slot(3, DIRT, 64)  # grab 后重新填满槽 3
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


# ⑤ 基场景：入树 + bind → 4 个 InventoryView；unbind + queue_free 零错误
func test_base_scene_instantiates() -> void:
	_set_slot(0, STICK, 1)
	await _open(_player)
	assert_eq(InventoryView.get_instances().size(), 4, "4 个 InventoryView")
	assert_true(_screen.get_node("Craft").inventory is GridInventory, "Craft = 2×2 GridInventory")
	assert_true(_screen.get_node("Result").inventory is Inventory, "Result = 一维 Inventory")
	assert_eq(_screen.get_node("Result").inventory.width, 1, "Result 1 格")
	assert_eq(_screen.get_node("Main").inventory.width, 9, "Main 9 列")
	assert_eq(_screen.get_node("Main").inventory.height, 3, "Main 3 行")
	_screen.unbind()
	_screen.queue_free()
	_screen = null
	await get_tree().process_frame


# ⑥ null bind → 合成屏：Craft/Result 桥接临时 McInventory
func test_null_bind_craft_screen() -> void:
	await _open(null)
	var craft: InventoryView = _screen.get_node("Craft")
	var result: InventoryView = _screen.get_node("Result")
	assert_eq(craft.inventory.width, 2, "Craft 2 列")
	assert_eq(craft.inventory.height, 2, "Craft 2 行")
	assert_eq(result.inventory.width, 1, "Result 1 格")
	assert_eq(result.interaction_mode, 1, "Result = CAN_TAKE（只许拿）")
	# 合成格放栈 → 回写临时 McInventory
	assert_eq(craft.inventory.try_add_item(ItemStack.new(_type(STICK), 3)), 3, "3 支入合成格")
	assert_eq(_screen._craft.get_slot(0).count, 3, "回写 _craft 槽 0")
	_screen.unbind()
	await get_tree().process_frame
	# 无玩家 → 临时合成库存无回收目标，保留在 _craft（真值不受影响；桥已断）
	assert_eq(_screen._craft.get_slot(0).count, 3, "无玩家屏 unbind 不动临时合成格")
	assert_true(_screen._bridges.is_empty(), "unbind 断全部桥")
