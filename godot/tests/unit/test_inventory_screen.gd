## test_inventory_screen.gd — test
## 职责：W4-02 物品栏 / 工作台屏用例——E 开屏 / ESC 关、_grab_stack / try_place_stackv、拆半 / 放 1、
##   合并 / 互换、双击归并、Shift 转移、点外丢弃（mc:item thrown）、关屏回包（满包掉地）、工作台开屏
## interface: test_*（GUT）
## 依赖: Mc 门面、McPlayer、vanilla 包（java_desktop 皮肤）、GrabbedItemStackView、chunk_column 夹具
## 可测性: headless GUT（godot-headless.test.js 包装）；指针模式断言走 _blocked（headless 回读恒
##   VISIBLE，test_container 同款偏差）
## 禁止事项: 不碰 addons 源码；不释放 HUD 常驻 GrabbedItemStackView；关屏前先清光标栈
extends GutTest

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _ScreenScript := preload("res://mc_engine/internal/hud/hud_screen.gd")
const VANILLA := "res://packs/vanilla"

const STICK := &"minecraft:stick"
const PLANKS := &"minecraft:oak_planks"
const APPLE := &"minecraft:apple"
const TABLE := &"minecraft:crafting_table"
const OVEN := Vector3i(0, 71, 3)  # 玩家 (0.5, 70, 0.5) 转 180° 面朝 +z 的眼高命中格

var _player: McPlayer = null
var _grab_host: Control = null
var _own_grab: bool = false
var _rule_handle: int = -1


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
	_player.rotation.y = PI  # 面朝 +z：丢弃实体落在 +z 前方（chunk (0,0) 夹具列内）
	Mc.game.player = _player
	# 票 W10-02：vanilla_pack 不再在 load 期反射选皮（自动选皮归 McHUD._on_world_started）；
	# 本夹具不起真实世界 → 手动走同一自动选皮入口
	# 本夹具不起真实世界 → 手动走同一自动选皮入口；持久化 skin 键先清空（W4-03 坑③：
	# user://mc/settings.cfg 残留 mc_bare 会被当作"用户已选皮肤"）
	Mc.hud.set_skin(&"java_desktop")  # 显式选皮（自动选皮受持久化 skin 键 / is_touch 残留影响，不依赖套件顺序）
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)  # 关屏前先清光标（避 addon 隐藏 assert）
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
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1


# ---- 夹具助手 ----

func _edit(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"pack"), "edit 夹具")

func _slot(i: int, id: StringName, count: int) -> void:
	_player.inventory.set_slot(i, Mc.items.stack(id, count))

func _open_screen(id: StringName = &"inventory") -> Control:
	var screen: Control = Mc.hud._open_screen(id, _player)
	assert_ne(screen, null, "开屏成功")
	await get_tree().process_frame
	await get_tree().process_frame
	return screen

func _grab(id: StringName, count: int) -> void:
	GrabbedItemStackView.get_instance().grab(
		ItemStack.new(_Cache.shared().type_for(id), count, {"mc_data": {}}))

# 玩家背包索引 i（0–8 快捷栏 / 9–35 主格）→ 主格视图格坐标
func _main_cell(i: int) -> Vector2:
	return Vector2((i - 9) % 9, (i - 9) / 9)

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame

func _count_items(id: StringName) -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			var st: Dictionary = e.data.get("stack", {})
			if StringName(String(st.get("item_id", ""))) == id:
				n += 1
	return n


# ===== ① E 开屏 → 栈 1 / screen_id / 4 视图；ESC → 栈空 + 阻断解除 =====

func test_01_e_open_esc_close() -> void:
	var ev := InputEventAction.new()
	ev.action = &"mc_inventory"
	ev.pressed = true
	Input.parse_input_event(ev)
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 1, "E 开屏 → 栈 1")
	assert_eq(Mc.hud._stack.back().screen_id, &"inventory", "栈顶 screen_id")
	assert_eq(InventoryView.get_instances().size(), 4, "4 个 InventoryView")
	assert_true(Mc.hud._stack.back() is _ScreenScript, "栈顶脚本 = hud_screen.gd")
	assert_eq(Mc.hud._current_skin, &"java_desktop", "vanilla 皮肤激活")
	var ev2 := InputEventAction.new()
	ev2.action = &"mc_pause"
	ev2.pressed = true
	Input.parse_input_event(ev2)
	await _ticks(1)
	assert_eq(Mc.hud._stack.size(), 0, "ESC 关屏 → 栈空")
	assert_false(Mc.input.get("_blocked"), "阻断解除（headless 指针回读偏差记票尾）")


# ===== ② _grab_stack → 槽空光标 12；try_place_stackv → 槽 9 = 12 光标空 =====

func test_02_grab_and_place() -> void:
	var screen := await _open_screen()
	# _grab_stack(index) 走 items 序（非空栈序）→ 前三格填料使 items[3] = 槽 3 的栈
	_slot(0, PLANKS, 1)
	_slot(1, PLANKS, 1)
	_slot(2, PLANKS, 1)
	_slot(3, STICK, 12)
	await get_tree().process_frame
	var hotbar: InventoryView = screen.get_node("Hotbar")
	var main: InventoryView = screen.get_node("Main")
	hotbar._grab_stack(3, 12)
	assert_true(_player.inventory.get_slot(3).is_empty(), "槽 3 空")
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 12, "光标 12")
	var ret: ItemStack = main.try_place_stackv(GrabbedItemStackView.grabbed_stack,
		Vector2(0, 0))
	assert_eq(ret, null, "放置成功返回 null")
	GrabbedItemStackView.get_instance().update_stack(ret)  # addon drop() 收尾口径
	assert_eq(_player.inventory.get_slot(9).count, 12, "槽 9 = 12")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标空")


# ===== ③ 右键拆半 ceil(5/2) = 3；放 1 到空槽 =====

func test_03_split_and_place_one() -> void:
	var screen := await _open_screen()
	var main: InventoryView = screen.get_node("Main")
	# items 序白盒：9–19 填料 → items[11] = 槽 20 的栈（右键拆半目标）
	for i in range(9, 20):
		_slot(i, PLANKS, 1)
	_slot(20, STICK, 5)
	await get_tree().process_frame
	# 右键拆半（addon 手势白盒：_grab_stack(index, ceil(n/2))）
	main._grab_stack(11, ceili(5 / 2.0))
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 3, "光标 3")
	assert_eq(_player.inventory.get_slot(20).count, 2, "槽 20 剩 2")
	# 光标右键放 1 到空槽（格 (0,2) = 背包槽 27；9–19 为 items 序填料不可用）
	var one: ItemStack = GrabbedItemStackView.grabbed_stack.duplicate_with_count(1)
	var ret: ItemStack = main.try_place_stackv(one, Vector2(0, 2))
	assert_eq(ret, null, "放 1 成功")
	if ret == null:
		GrabbedItemStackView.get_instance().add_items_to_stack(-1)
	else:
		GrabbedItemStackView.get_instance().update_stack(ret)
	assert_eq(_player.inventory.get_slot(27).count, 1, "空槽 stick ×1")
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 2, "光标剩 2")


# ===== ④ 合并 / 溢出剩 1 / 互换 =====

func test_04_merge_overflow_swap() -> void:
	var screen := await _open_screen()
	var main: InventoryView = screen.get_node("Main")
	_slot(20, STICK, 2)
	await get_tree().process_frame
	_grab(STICK, 2)
	var ret: ItemStack = main.try_place_stackv(GrabbedItemStackView.grabbed_stack,
		Vector2(2, 1))
	assert_eq(ret, null, "合并吸满 → null")
	GrabbedItemStackView.get_instance().update_stack(ret)
	assert_eq(_player.inventory.get_slot(20).count, 4, "槽 20 = 4")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标空")
	# 溢出：槽满 64 + 光标 1 → 光标剩 1
	_slot(21, PLANKS, 64)
	await get_tree().process_frame
	_grab(PLANKS, 1)
	var ret2: ItemStack = main.try_place_stackv(GrabbedItemStackView.grabbed_stack,
		_main_cell(21))
	assert_ne(ret2, null, "溢出返回剩余栈")
	if ret2 != null:
		assert_eq(ret2.count, 1, "光标剩 1")
	# 互换：光标 apple 放 stick 槽 → 互换
	_slot(22, STICK, 1)
	await get_tree().process_frame
	_grab(APPLE, 1)
	var ret3: ItemStack = main.try_place_stackv(GrabbedItemStackView.grabbed_stack,
		_main_cell(22))
	assert_ne(ret3, null, "互换返回原槽栈")
	if ret3 != null:
		assert_eq(ret3.count, 1, "互换回原栈（显示名断言跨 W4-01 前后不稳，只核数量）")
	assert_eq(_player.inventory.get_slot(22).item_id, APPLE, "槽 22 = apple")


# ===== ⑤ 双击归并 gather_same =====

func test_05_gather_same() -> void:
	var screen := await _open_screen()
	var main: InventoryView = screen.get_node("Main")
	var hotbar: InventoryView = screen.get_node("Hotbar")
	_slot(20, STICK, 5)
	_slot(2, STICK, 4)
	await get_tree().process_frame
	_grab(STICK, 3)
	GrabbedItemStackView.get_instance().gather_same(main.inventory)
	GrabbedItemStackView.get_instance().gather_same(hotbar.inventory)
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 12, "归并 3 + 5 + 4 = 12")
	assert_true(_player.inventory.get_slot(20).is_empty(), "槽 20 空")
	assert_true(_player.inventory.get_slot(2).is_empty(), "槽 2 空")


# ===== ⑥ Shift：主格 → 快捷栏首空槽；工作台合成格 → 回背包 =====

func test_06_quick_transfer() -> void:
	var screen := await _open_screen()
	var main: InventoryView = screen.get_node("Main")
	_slot(20, STICK, 5)
	await get_tree().process_frame
	var view: ItemStackView = main.get_item_view_at_position(2, 1)
	assert_ne(view, null, "主格视图就位")
	if view != null:
		var ret: ItemStack = main._quick_transfer_anywhere(view, null, false)
		assert_eq(ret, null, "转移成功")
	assert_eq(_player.inventory.get_slot(0).count, 5, "快捷栏首空槽得 5")
	assert_true(_player.inventory.get_slot(20).is_empty(), "原槽空")
	# 工作台屏：Craft 格 Shift → 回 Main / Hotbar
	var craft_screen := await _open_screen(&"crafting")
	craft_screen._craft.set_slot(0, Mc.items.stack(STICK, 5))
	await get_tree().process_frame
	var cv: InventoryView = craft_screen.get_node("Craft")
	var sv: ItemStackView = cv.get_item_view_at_position(0, 0)
	assert_ne(sv, null, "合成格视图就位")
	if sv != null:
		var ret2: ItemStack = cv._quick_transfer_anywhere(sv, null, false)
		assert_eq(ret2, null, "合成格转移成功")
	assert_true(_player.inventory.count_of(STICK) >= 5, "stick 回背包（Main / Hotbar）")
	assert_true(craft_screen._craft.get_slot(0).is_empty(), "合成格空")


# ===== ⑦ 点外丢弃：左 = 整组 / 右 = 1 个（mc:item thrown） =====

func test_07_drop_outside() -> void:
	var screen := await _open_screen()
	var before := Mc.entities.all().size()
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	_grab(APPLE, 3)
	screen._on_drop_outside(ev, null)
	assert_eq(Mc.entities.all().size(), before + 1, "多 1 个实体")
	var found := false
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			var st: Dictionary = e.data.get("stack", {})
			if StringName(String(st.get("item_id", ""))) == APPLE:
				found = true
				assert_eq(int(st.get("count", -1)), 3, "整组 count 3")
				assert_eq(bool(e.data.get("thrown", false)), true, "thrown = true")
	assert_true(found, "丢弃实体为 apple mc:item")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标清空")
	# 右键 → 丢 1 个、光标剩 2
	var ev2 := InputEventMouseButton.new()
	ev2.button_index = MOUSE_BUTTON_RIGHT
	ev2.pressed = true
	_grab(APPLE, 3)
	screen._on_drop_outside(ev2, null)
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 2, "光标剩 2")
	assert_eq(_count_items(APPLE), 2, "又多 1 个 apple 实体（count 1）")


# ===== ⑧ 关屏回包：光标 + 合成格 → 背包；满包 → 实体 =====

func test_08_close_returns_to_inventory() -> void:
	var screen := await _open_screen()
	_grab(STICK, 7)
	screen._craft.set_slot(0, Mc.items.stack(PLANKS, 2))
	await get_tree().process_frame
	var before := Mc.entities.all().size()
	Mc.hud.close(screen)
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(STICK), 7, "光标栈回包 stick 7")
	assert_eq(_player.inventory.count_of(PLANKS), 2, "合成格回包 planks 2")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标清空")
	assert_eq(Mc.entities.all().size(), before, "无实体")
	assert_eq(Mc.hud._stack.size(), 0, "屏已关")
	# 满包 → 回包放不下 → 掉地实体
	for i in 36:
		_slot(i, PLANKS, 64)
	var screen2 := await _open_screen()
	_grab(STICK, 7)
	await get_tree().process_frame
	Mc.hud.close(screen2)
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(STICK), 0, "满包不入包")
	assert_true(_count_items(STICK) >= 1, "stick 掉地实体")
	assert_eq(GrabbedItemStackView.grabbed_stack, null, "光标清空")


# ===== ⑨ 工作台方块 mc_use → crafting 屏（皮肤场景） =====

func test_09_crafting_table_use_opens_skin_screen() -> void:
	for x in range(0, 2):
		for z in range(0, 5):
			_edit(Vector3i(x, 69, z), &"minecraft:dirt")
	_edit(OVEN, TABLE)
	_player.global_position = Vector3(0.5, 70, 0.5)
	_player.rotation.y = PI
	await get_tree().physics_frame
	await get_tree().physics_frame
	var anchor := Vector3(0.5, 70, 0.5)
	var opened := false
	for i in range(12):
		_player.teleport(anchor)
		Input.action_press(&"mc_use")
		await get_tree().physics_frame
		Input.action_release(&"mc_use")
		if Mc.hud._stack.size() > 0:
			opened = true
			break
		_player.teleport(anchor)
		_player._try_use(_player.look_target())
		if Mc.hud._stack.size() > 0:
			opened = true
			break
	assert_true(opened, "mc_use → 开屏")
	if not opened:
		return
	var top: Control = Mc.hud._stack.back()
	assert_eq(top.screen_id, &"crafting", "栈顶 screen_id = crafting")
	assert_eq((top.get_node("Craft") as InventoryView).inventory.width, 3, "Craft 桥 3×3")
	assert_true(top.get_script() == _ScreenScript, "栈顶脚本 = hud_screen.gd")
	assert_true(String(top.scene_file_path).contains("java_desktop/crafting.tscn"),
		"根为皮肤场景实例: " + top.scene_file_path)
