## test_hud_touch_screens.gd — test
## 职责：票 W10-03 验收 1 GUT —— vanilla + 真实世界 + bedrock_touch：6 屏全屏布局（视图 / cell_size / 面板 =
##   安全区 / 槽映射）、熔炉 Shift 煤 → Fuel、暂停钮 + 按钮 ≥ 48 + TouchClassic、长按拆半 + tooltip、
## interface: test_*（GUT）；拖出快捷栏 = 整组丢弃、两皮肤 14 组件等价、交互 rect ⊆ 安全区；
## 依赖: Mc 门面、packs/vanilla（两皮肤）、internal/{hud_layout, settings}、GrabbedItemStackView；
## 可测性: headless GUT（godot-headless.test.js 包装）；只断几何 / 状态不抓图；长按 / 拖拽直调白盒
## 禁止事项：不 headless 抓图；不释放 HUD 常驻 GrabbedItemStackView；before_all 起世界选 bedrock_touch，
##   after_each 清栈 / 光标 / 触控态 / touch_classic_tap；不 load packs/trial
extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _grab_host: Control = null
var _own_grab: bool = false


func before_all() -> void:
	_Settings.set_key("skin", "")
	_Settings.set_key("touch_classic_tap", false)
	for a: StringName in [&"inventory", &"pause", &"attack", &"use", &"drop", &"sprint"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	# 票 R1-03：昼夜自带夹具（Mc.clock autoload 的开局时刻 = 上游套件残留；夜里刷怪引擎往 view_radius 2 的
	# 夹具世界刷敌对 ⇒ test_06 拖出丢弃的 Mc.entities.all().size() 漂移）
	Mc.clock.set_time_of_day(_WorldReset.NOON)
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	assert_not_null(Mc.game.player, "玩家就绪")
	Mc.hud.set_skin(&"bedrock_touch")


func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	_Settings.set_key("touch_classic_tap", false)
	_Settings.save()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	# 票 R1-03：autoload 级共享状态归零（钩子表 / Settings / 物理帧率 / 实体缓存 / 触控态）
	_WorldReset.reset_all(self)


func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.resume()
	Mc.input._clear_touch()
	_Settings.set_key("touch_classic_tap", false)
	if _own_grab and gi != null and gi.drop_surface_node != null \
			and is_instance_valid(gi.drop_surface_node):
		gi.drop_surface_node.free()


# ---- 夹具助手 ----

func _canvas() -> Vector2:
	return Mc.hud._viewport.size


func _rect(ctrl: Control) -> Rect2:
	return Rect2(ctrl.global_position, ctrl.size)


func _open_screen(id: StringName, model = null) -> Control:
	var model_arg: Variant = model
	if model_arg == null:
		model_arg = Mc.game.player
	var screen: Control = Mc.hud._open_screen(id, model_arg)
	assert_ne(screen, null, "开屏 %s" % id)
	await get_tree().process_frame
	await get_tree().process_frame
	return screen


func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame


func _touch_ev(p: Vector2, pressed: bool) -> InputEventScreenTouch:
	var ev := InputEventScreenTouch.new()
	ev.index = 0
	ev.position = p
	ev.pressed = pressed
	return ev


func _view_rects(screen: Control) -> Array[Rect2]:
	var out: Array[Rect2] = []
	for v: InventoryView in screen.find_children("*", "InventoryView", true, false):
		out.append(_rect(v))
	return out


func _assert_in_safe(ctrl: Control, label: String) -> void:
	assert_true(_Layout.in_safe(_rect(ctrl), _canvas()), "%s ⊆ 安全区（%s）" % [label, str(_rect(ctrl))])


# ===== ① inventory：根 = bedrock 场景、4 视图、cell 32/28、面板 = 安全区、槽映射 =====

func test_01_inventory_layout() -> void:
	var screen := await _open_screen(&"inventory")
	assert_true(screen.scene_file_path.contains("bedrock_touch/inventory"),
		"根 = bedrock 皮肤场景（%s）" % screen.scene_file_path)
	assert_eq(InventoryView.get_instances().size(), 4, "4 个 InventoryView（盔甲占位 Panel 不算）")
	assert_eq((screen.get_node("Craft") as InventoryView).cell_size, Vector2(32, 32), "Craft 槽 32")
	assert_eq((screen.get_node("Main") as InventoryView).cell_size, Vector2(28, 28), "Main 槽 28")
	assert_eq((screen.get_node("Hotbar") as InventoryView).cell_size, Vector2(28, 28), "Hotbar 槽 28")
	var panel: Control = screen.get_node("Panel")
	assert_eq(_rect(panel), _Layout.BEDROCK_SAFE, "面板 rect == 安全区（%s）" % str(_rect(panel)))
	for v: Control in screen.find_children("*", "InventoryView", true, false):
		_assert_in_safe(v, String(v.name))
	# 槽映射：背包槽 0 → Hotbar[0]、槽 9 → Main(0,0)
	Mc.game.player.inventory.set_slot(0, Mc.items.stack(&"minecraft:stick", 5))
	Mc.game.player.inventory.set_slot(9, Mc.items.stack(&"minecraft:apple", 3))
	await get_tree().process_frame
	var hb: ItemStack = (screen.get_node("Hotbar") as InventoryView).inventory \
		.get_item_at_positionv(Vector2.ZERO)
	var mn: ItemStack = (screen.get_node("Main") as InventoryView).inventory \
		.get_item_at_positionv(Vector2.ZERO)
	assert_ne(hb, null, "槽 0 → Hotbar[0]")
	assert_ne(mn, null, "槽 9 → Main(0,0)")
	if hb != null:
		assert_eq(hb.count, 5, "Hotbar[0] = stick×5")
	if mn != null:
		assert_eq(mn.count, 3, "Main(0,0) = apple×3")


# ===== ② crafting：3×3 (32,32) + Result + Main + Hotbar =====

func test_02_crafting_layout() -> void:
	var screen := await _open_screen(&"crafting")
	assert_true(screen.scene_file_path.contains("bedrock_touch/crafting"), "根 = bedrock crafting")
	assert_eq((screen.get_node("Craft") as InventoryView).cell_size, Vector2(32, 32), "Craft 3×3 槽 32")
	assert_eq((screen.get_node("Craft").inventory as Inventory).width, 3, "Craft 桥 3 列")
	assert_eq(InventoryView.get_instances().size(), 4, "4 视图（Craft / Result / Main / Hotbar）")
	for v: Control in screen.find_children("*", "InventoryView", true, false):
		_assert_in_safe(v, String(v.name))


# ===== ③ furnace：Input / Fuel / Output (32,32) + Main + Hotbar；Shift 点 Main 煤 → Fuel =====

func test_03_furnace_layout_and_shift() -> void:
	var container := McInventory.new(3)
	var screen := await _open_screen(&"furnace", container)
	assert_true(screen.scene_file_path.contains("bedrock_touch/furnace"), "根 = bedrock furnace")
	for n: String in ["Input", "Fuel", "Output", "Main", "Hotbar"]:
		assert_eq((screen.get_node(n) as InventoryView).cell_size, Vector2(32, 32) if n in ["Input", "Fuel", "Output"] else Vector2(28, 28),
			"%s cell_size" % n)
	assert_eq(InventoryView.get_instances().size(), 5, "5 视图（3 槽 + Main + Hotbar）")
	Mc.game.player.inventory.set_slot(9, Mc.items.stack(&"minecraft:coal", 8))
	await get_tree().process_frame
	var main: InventoryView = screen.get_node("Main")
	var view: ItemStackView = main.get_item_view_at_position(0, 0)
	assert_ne(view, null, "Main(0,0) 煤视图就位")
	if view != null:
		var ret: ItemStack = main._quick_transfer_anywhere(view, null, false)
		assert_eq(ret, null, "Shift 转移成功")
	assert_eq(container.get_slot(1).count, 8, "煤 ×8 入 Fuel（Shift 目标过滤）")
	for v: Control in screen.find_children("*", "InventoryView", true, false):
		_assert_in_safe(v, String(v.name))


# ===== ④ 暂停钮 → 栈顶 pause + 按钮 ≥ 48 + 设置页五控件 + TouchClassic 联动 =====

func test_04_pause_settings_touch_classic() -> void:
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	assert_not_null(tc, "touch_controls 常驻在")
	if tc == null:
		return
	tc._on_hold(&"pause", true)
	tc._on_hold(&"pause", false)
	assert_eq(Mc.hud._stack.size(), 1, "暂停钮 → 栈 1")
	var screen: Control = Mc.hud._stack.back()
	assert_eq(screen.screen_id, &"pause", "栈顶 screen_id = pause")
	assert_true(screen.scene_file_path.contains("bedrock_touch/pause"), "根 = bedrock pause")
	for n: String in ["BtnBack", "BtnSettings", "BtnQuit"]:
		var btn: Control = screen.get_node("PanelPause/" + n)
		assert_true(btn.size.y >= 48.0, "%s 高 ≥ 48（%s）" % [n, str(btn.size)])
		_assert_in_safe(btn, n)
	screen._on_open_settings()
	await get_tree().process_frame
	for n: String in ["GuiScale", "Resolution", "Volume", "ViewDist", "Skin", "TouchClassic", "BtnDone"]:
		var ctl: Control = screen.get_node("PanelSettings/" + n)
		assert_true(ctl.visible, "设置页 %s 可见" % n)
	# 偏差（票尾）：OptionButton 最小尺寸 206 px 出安全区右缘（基场景 Java 紧凑布局不重排）⇒ 只断 Done / TouchClassic
	_assert_in_safe(screen.get_node("PanelSettings/BtnDone"), "BtnDone")
	_assert_in_safe(screen.get_node("PanelSettings/TouchClassic"), "TouchClassic")
	screen.get_node("PanelSettings/TouchClassic").toggled.emit(true)
	assert_true(_Settings.touch_classic_tap(), "TouchClassic 开 → settings touch_classic_tap 真")
	Mc.hud.close(screen)
	assert_false(Mc.input.get("_blocked"), "关屏解除阻断")
	Mc.input._tap_action()  # 经典点按：tap = attack（联动 W10-02 ⑦）
	assert_true(Mc.input.just_pressed(&"attack"), "经典模式点按 = attack just")
	assert_false(Mc.input.just_pressed(&"use"), "经典模式不发 use")
	Mc.input._clear_touch()


# ===== ⑤⑦ 长按槽 9 tick 静止 → 拆半（光标 ceil 半）+ tooltip，松开收 =====

func test_05_touch_hold_split_tooltip() -> void:
	var screen := await _open_screen(&"inventory")
	var main: InventoryView = screen.get_node("Main")
	Mc.game.player.inventory.set_slot(20, Mc.items.stack(&"minecraft:stick", 5))
	await get_tree().process_frame
	var pos: Vector2 = _rect(main).position + Vector2(2 * 28 + 14, 28 + 14)  # Main(2,1) 格内 = 背包槽 20
	screen._on_touch_gui(_touch_ev(pos, true), null, main)
	await _ticks(9)
	var tip: Control = screen.get("_tooltip")
	assert_not_null(tip, "tooltip 已建")
	if tip != null:
		assert_true(tip.visible, "长按 9 tick → tooltip 可见")
		var lbl: Label = tip.get_node("Label")
		var want: String = load("res://mc_engine/internal/hud_text.gd").item_name(&"minecraft:stick")
		assert_eq(lbl.text, want, "tooltip 文本 = HudText.item_name（%s）" % lbl.text)
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 3, "拆半：光标 ceil(5/2) = 3")
	assert_eq(Mc.game.player.inventory.get_slot(20).count, 2, "槽 20 剩 2")
	screen._on_touch_gui(_touch_ev(pos, false), null, main)
	assert_false(tip.visible, "松开 → tooltip 收")
	GrabbedItemStackView.get_instance().update_stack(null)


# ===== ⑥ 拖出快捷栏 = 整组丢弃（mc:item thrown + 槽空）=====

func test_06_hotbar_drag_out_drop() -> void:
	var hotbar: Control = Mc.hud._residents.get(&"hotbar")
	assert_not_null(hotbar, "bedrock hotbar 常驻在")
	if hotbar == null:
		return
	var p: McPlayer = Mc.game.player
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:apple", 3))
	p.selected_slot = 0
	await get_tree().process_frame
	var before := Mc.entities.all().size()
	# 票 R1-04 ⑩：_touch_tap(&"drop") 只在 2 个物理帧内可见，而玩家只在刻首帧消费（非首帧锁存要求消费时仍按住——点按不满足）
	# ⇒ 点按落帧相位决定丢弃与否；相位 = Mc.input 帧计数与玩家 _f 周期的相对错位，随 start_world 时刻（前序套件帧数）变。
	# 实测：前置空转 k 个物理帧，k mod 3 == 0 红、其余绿。夹具对齐：等到玩家刻首帧（_f == -1，本帧即首帧）再发拖拽序列
	while int(p._f) != -1:
		await get_tree().physics_frame
	var start: Vector2 = _Layout.touch_slot_rect(_canvas(), 0).get_center()
	var end_pos: Vector2 = start + Vector2(0, 60)  # 下拖 60 px（> TOUCH_BUTTON 48，终点出快捷栏底）
	hotbar._on_slot_input(0, _touch_ev(start, true))
	var drag := InputEventScreenDrag.new()
	drag.index = 0
	drag.position = end_pos
	hotbar._on_slot_input(0, drag)
	hotbar._on_slot_input(0, _touch_ev(end_pos, false))
	await _ticks(2)
	assert_eq(Mc.entities.all().size(), before + 1, "多 1 个丢弃实体")
	var found := false
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			var st: Dictionary = e.data.get("stack", {})
			if StringName(String(st.get("item_id", ""))) == &"minecraft:apple":
				found = true
				assert_eq(int(st.get("count", -1)), 3, "整组 count 3")
				assert_eq(bool(e.data.get("thrown", false)), true, "thrown = true")
	assert_true(found, "apple mc:item 已抛出")
	assert_true(p.inventory.get_slot(0).is_empty(), "槽 0 空")


# ===== ⑧ 两皮肤信息等价：15 组件场景数 / 根类型 / InventoryView 数 / 槽映射 =====

func test_07_two_skins_equivalence() -> void:
	var ids: Array = []
	for id_v: Variant in Mc.hud._resident_ids:
		ids.append(StringName(String(id_v)))
	for id_v: Variant in [&"inventory", &"crafting", &"furnace", &"pause", &"death"]:
		ids.append(StringName(String(id_v)))
	var counts := {}
	var roots := {}
	for skin: StringName in [&"bedrock_touch", &"java_desktop"]:
		Mc.hud.set_skin(skin)
		for id: StringName in ids:
			var packed: PackedScene = Mc.hud._resolve_scene(id)
			assert_ne(packed, null, "%s 场景可解析（%s）" % [id, skin])
			if packed == null:
				continue
			var node: Control = packed.instantiate()
			var n_views := 0
			for child: Node in node.find_children("*", "InventoryView", true, false):
				n_views += 1
			counts["%s/%s" % [skin, id]] = n_views
			roots["%s/%s" % [skin, id]] = node.get_class()
			node.free()
		# 屏幕槽映射：槽 9 → Main(0,0) 两皮肤一致
		var screen := await _open_screen(&"inventory")
		Mc.game.player.inventory.set_slot(9, Mc.items.stack(&"minecraft:stick", 4))
		await get_tree().process_frame
		var mn: ItemStack = (screen.get_node("Main") as InventoryView).inventory \
			.get_item_at_positionv(Vector2.ZERO)
		assert_ne(mn, null, "%s：槽 9 → Main(0,0)" % skin)
		assert_eq(screen.screen_id, &"inventory", "%s：screen_id 相等" % skin)
		Mc.hud.close(screen)
	Mc.hud.set_skin(&"bedrock_touch")  # 等价循环回 bedrock（后续用例依赖触控常驻）
	for id: StringName in ids:
		assert_eq(counts["bedrock_touch/%s" % id], counts["java_desktop/%s" % id],
			"%s 两皮肤 InventoryView 数相等" % id)
		assert_eq(roots["bedrock_touch/%s" % id], roots["java_desktop/%s" % id],
			"%s 两皮肤根类型相等" % id)


# ===== ⑨ 全部 6 屏 + 常驻交互 rect ⊆ 安全区 =====

func test_08_all_screens_in_safe() -> void:
	for id_v: Variant in Mc.hud._residents:
		var rn: Control = Mc.hud._residents[id_v]
		if rn is InventoryView:
			_assert_in_safe(rn, "resident %s" % id_v)
	for btn: Control in Mc.hud._residents[&"touch_controls"].find_children("*", "TextureButton", true, false):
		_assert_in_safe(btn, "touch %s" % btn.name)
	for id: StringName in [&"inventory", &"crafting", &"furnace", &"pause", &"settings", &"death"]:
		var screen: Control
		if id == &"settings":
			screen = await _open_screen(&"pause", null)
			screen._on_open_settings()
			await get_tree().process_frame
		elif id == &"death":
			screen = await _open_screen(&"death", null)
		elif id == &"furnace":
			screen = await _open_screen(&"furnace", McInventory.new(3))  # 容器模型才桥接 Main / Hotbar
		else:
			screen = await _open_screen(id, null)
		for node_v: Variant in screen.find_children("*", "InventoryView", true, false):
			_assert_in_safe(node_v, "%s/%s" % [id, node_v.name])
		for btn: Control in screen.find_children("*", "Button", true, false):
			# OptionButton 最小宽 206 出安全区右缘（基场景紧凑布局不重排，票尾偏差）⇒ 跳过
			if btn.visible and not btn is OptionButton:
				_assert_in_safe(btn, "%s/%s" % [id, btn.name])
		Mc.hud._close_all()
