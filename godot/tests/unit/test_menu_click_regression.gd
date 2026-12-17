extends GutTest

const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _player: McPlayer = null

func _ready() -> void:
	super._ready()
	process_mode = Node.PROCESS_MODE_ALWAYS

func before_all() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	assert_true(await Mc.game.start_world({"seed": 1, "save_slot": 1, "view_radius": 2}),
		"start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")
	for a: StringName in [&"pause", &"inventory"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)

func after_all() -> void:
	Mc.hud._close_all()
	if Mc.game.player != null:
		await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.resume()

func _tap_key(code: Key) -> void:
	var ev := InputEventKey.new()
	ev.physical_keycode = code
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().process_frame
	var ev2 := InputEventKey.new()
	ev2.physical_keycode = code
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await get_tree().process_frame

func _click_control(ctrl: Control) -> void:
	var c_pos := ctrl.get_global_rect().get_center()
	var container: SubViewportContainer = Mc.hud._root._container
	var win_pos := container.get_global_transform() * c_pos
	var root_vp := get_tree().root
	var move := InputEventMouseMotion.new()
	move.position = win_pos
	move.global_position = win_pos
	root_vp.push_input(move)
	await get_tree().process_frame
	var down := InputEventMouseButton.new()
	down.button_index = MOUSE_BUTTON_LEFT
	down.pressed = true
	down.position = win_pos
	down.global_position = win_pos
	root_vp.push_input(down)
	await get_tree().process_frame
	var up := InputEventMouseButton.new()
	up.button_index = MOUSE_BUTTON_LEFT
	up.pressed = false
	up.position = win_pos
	up.global_position = win_pos
	root_vp.push_input(up)
	await get_tree().process_frame

func test_01_pause_process_mode_chain_and_real_clicks() -> void:
	assert_eq(Mc.hud.process_mode, Node.PROCESS_MODE_ALWAYS, "McHUD ALWAYS")
	assert_eq(Mc.input.process_mode, Node.PROCESS_MODE_ALWAYS, "McInput ALWAYS")
	assert_eq(Mc.hud._root.process_mode, Node.PROCESS_MODE_ALWAYS, "HudRoot ALWAYS")
	assert_eq(Mc.hud._root._container.process_mode, Node.PROCESS_MODE_ALWAYS, "Container ALWAYS")
	assert_eq(Mc.hud._viewport.process_mode, Node.PROCESS_MODE_ALWAYS, "HudViewport ALWAYS")
	assert_true(Mc.hud._viewport.gui_embed_subwindows, "SubViewport 嵌入弹窗避免缩放错位")
	assert_eq(Mc.hud._root._container.size, Vector2(Mc.hud._viewport.size),
		"SubViewportContainer 尺寸与 SubViewport 对齐")
	await _tap_key(KEY_ESCAPE)
	await get_tree().process_frame
	assert_true(Mc.game.is_paused(), "ESC 打开暂停")
	assert_eq(Mc.hud._stack.size(), 1, "栈深 1")
	var screen: Control = Mc.hud._stack.back()
	assert_eq(screen.screen_id, &"pause", "栈顶 pause")
	var btn_settings: Button = screen.get_node("PanelPause/BtnSettings")
	await _click_control(btn_settings)
	assert_true(screen.get_node("PanelSettings").visible, "暂停态真实鼠标点击进入设置页")
	assert_false(screen.get_node("PanelPause").visible, "暂停主面板隐藏")
	await _tap_key(KEY_ESCAPE)
	assert_false(screen.get_node("PanelSettings").visible, "设置页按 ESC 回到暂停主面板")
	assert_true(screen.get_node("PanelPause").visible, "暂停主面板恢复")
	assert_true(Mc.game.is_paused(), "退回暂停主面板仍保持暂停")
	await _tap_key(KEY_ESCAPE)
	assert_eq(Mc.hud._stack.size(), 0, "再按 ESC 关闭暂停页")
	assert_false(Mc.game.is_paused(), "ESC 关闭暂停页同步恢复游戏（不死锁）")
	await _tap_key(KEY_ESCAPE)
	await get_tree().process_frame
	assert_true(Mc.game.is_paused(), "再次暂停")
	var screen2: Control = Mc.hud._stack.back()
	var btn_back: Button = screen2.get_node("PanelPause/BtnBack")
	await _click_control(btn_back)
	assert_eq(Mc.hud._stack.size(), 0, "真实点击回到游戏关闭暂停页")
	assert_false(Mc.game.is_paused(), "真实点击回到游戏解除暂停")

func test_02_drop_surface_does_not_lock_screen_clicks() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	assert_not_null(gi, "GrabbedItemStackView 在树")
	assert_eq(gi.get_parent(), Mc.hud._viewport, "Grabbed 挂在 HudViewport 内而非 SubViewportContainer")
	assert_eq(gi.process_mode, Node.PROCESS_MODE_ALWAYS, "Grabbed ALWAYS")
	assert_false(gi.visible, "初始不可见")
	assert_false(gi.drop_surface_node.visible, "初始 DropSurface 不可见")
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	_player.inventory.set_slot(0, Mc.items.stack(&"minecraft:stick", 4))
	await get_tree().process_frame
	gi.grab(ItemStack.new(_Cache.shared().type_for(&"minecraft:stick"), 4, {"mc_data": {}}))
	assert_true(gi.visible, "抓取后 Grabbed 可见")
	assert_true(gi.drop_surface_node.visible, "抓取后 DropSurface 可见")
	gi.update_stack(null)
	assert_false(gi.visible, "放下后 Grabbed 隐藏")
	assert_false(gi.drop_surface_node.visible, "放下后 DropSurface 同步隐藏（不拦截点击）")
	gi.grab(ItemStack.new(_Cache.shared().type_for(&"minecraft:stick"), 2, {"mc_data": {}}))
	Mc.hud.close(screen)
	await get_tree().process_frame
	assert_false(gi.visible, "关屏回包后 Grabbed 隐藏")
	assert_false(gi.drop_surface_node.visible, "关屏回包后 DropSurface 隐藏")

func test_03_title_panel_mutually_exclusive() -> void:
	var base: Control = (load("res://mc_engine/public/hud/title_base.tscn") as PackedScene).instantiate()
	var title: Control = Mc.hud.open(base, true)
	assert_not_null(title, "Mc.hud.open 返回实际打开的皮肤屏")
	assert_true(title.scene_file_path.contains("java_desktop/title"),
		"Mc.hud.open 自动替换为当前皮肤（%s）" % title.scene_file_path)
	title.bind(null)
	await get_tree().process_frame
	assert_eq(title.get_parent(), Mc.hud._viewport, "Mc.hud.open 自动将未挂树屏幕挂进 HudViewport")
	assert_true(title.get_node("PanelMain").visible, "初始 PanelMain 可见")
	assert_false(title.get_node("PanelNew").visible, "初始 PanelNew 隐藏")
	await _click_control(title.get_node("PanelMain/BtnNew"))
	assert_false(title.get_node("PanelMain").visible, "打开新建世界后 PanelMain 隐藏不叠压")
	assert_true(title.get_node("PanelNew").visible, "PanelNew 可见")
	await _click_control(title.get_node("PanelNew/BtnCancel"))
	assert_true(title.get_node("PanelMain").visible, "取消后 PanelMain 恢复")
	assert_false(title.get_node("PanelNew").visible, "取消后 PanelNew 隐藏")
	Mc.hud.close(title)
	await get_tree().process_frame
	assert_eq(Mc.hud._stack.size(), 0, "关闭主菜单后栈空")

func test_04_skin_switch_keeps_pause_screen_on_top() -> void:
	await _tap_key(KEY_ESCAPE)
	await get_tree().process_frame
	var pause_screen: Control = Mc.hud._stack.back()
	await _click_control(pause_screen.get_node("PanelPause/BtnSettings"))
	assert_true(pause_screen.get_node("PanelSettings").visible, "进入设置页")
	Mc.hud.set_skin(&"bedrock_touch")
	await get_tree().process_frame
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	assert_not_null(tc, "切触屏皮后 touch_controls 已挂")
	assert_gt(pause_screen.get_index(), tc.get_index(),
		"切皮肤后暂停设置菜单仍在 touch_controls 之上不被遮挡")
	await _click_control(pause_screen.get_node("PanelSettings/BtnDone"))
	assert_false(pause_screen.get_node("PanelSettings").visible, "切皮肤后设置页完成钮仍可点")
	assert_true(pause_screen.get_node("PanelPause").visible, "回到暂停主面板")
	Mc.hud.set_skin(&"java_desktop")
	await _click_control(pause_screen.get_node("PanelPause/BtnBack"))
	assert_eq(Mc.hud._stack.size(), 0, "回到游戏关闭暂停页")
	assert_false(Mc.game.is_paused(), "游戏恢复")

func test_05_play_scene_quit_opens_skinned_title_screen() -> void:
	if Mc.game.player != null:
		await Mc.game.end_world(false)
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 2)
	var play: Node = load("res://app/play.tscn").instantiate()
	add_child_autofree(play)
	await get_tree().process_frame
	var stack0: Array = Mc.hud.get("_stack")
	assert_eq(stack0.size(), 1, "play.tscn 启动停在主菜单栈 1")
	assert_null(Mc.game.player, "play.tscn 启动不跳过主菜单")
	var title0: Control = stack0.back()
	assert_eq(title0.screen_id, &"title", "启动栈顶 = title")
	title0._on_new_world()
	title0.get_node("PanelNew/BtnCreate").pressed.emit()
	var wait_n := 0
	while wait_n < 1200 and Mc.game.player == null:
		wait_n += 1
		await get_tree().process_frame
	assert_not_null(Mc.game.player, "play.tscn 新建世界后玩家就绪")
	Mc.hud.set_skin(&"bedrock_touch")
	await Mc.game.end_world(true)
	await get_tree().process_frame
	assert_false((play.get_node("EndedLabel") as Label).visible, "退出世界不卡纯文字 EndedLabel")
	assert_eq(Mc.hud._stack.size(), 1, "退出世界自动打开主菜单栈 1")
	var title: Control = Mc.hud._stack.back()
	assert_not_null(title, "主菜单经当前皮肤实例化")
	if title != null:
		assert_true(title.scene_file_path.contains("bedrock_touch/title"),
			"触屏皮肤下主菜单解析 bedrock_touch/title（实际 %s）" % title.scene_file_path)
		var btn_play: Button = title.get_node("PanelMain/BtnPlay")
		assert_true(btn_play.size.y >= 48.0, "触屏主菜单开始按钮 ≥ 48 高")
		var sl: ItemList = title.get_node("PanelMain/SlotList")
		assert_gt(sl.item_count, 0, "主菜单存档列表含刚保存槽位")
		title._on_slot_selected(0)
		await get_tree().process_frame
		await _click_control(btn_play)
		var w2 := 0
		while w2 < 1200 and Mc.game.player == null:
			w2 += 1
			await get_tree().process_frame
		assert_not_null(Mc.game.player, "点击主菜单开始按钮重新进入世界")
		assert_eq(Mc.hud._stack.size(), 0, "重进世界后主菜单关闭")
	Mc.hud.set_skin(&"java_desktop")
	await Mc.game.end_world(true)
	await get_tree().process_frame
	var title2: Control = Mc.hud._stack.back()
	assert_not_null(title2, "桌面皮肤下主菜单实例化")
	if title2 != null:
		assert_true(title2.scene_file_path.contains("java_desktop/title"),
			"桌面皮肤下主菜单解析 java_desktop/title（实际 %s）" % title2.scene_file_path)
	play.queue_free()
	await get_tree().process_frame
	ProjectSettings.clear("mc/world/view_radius_chunks")
	await Mc.game.start_world({"seed": 1, "save_slot": 1, "view_radius": 2})
	_player = Mc.game.player

func test_06_same_frame_double_click_result_stays_in_bounds() -> void:
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	var crafted: Array = []
	var sub: int = Mc.events.on(&"recipe_crafted", func(_recipe, _count) -> void: crafted.append(1))
	screen._craft.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 64))
	await get_tree().process_frame
	var view: ItemStackView = screen.get_node("Result").get_item_view_at_position(0, 0)
	assert_not_null(view, "结果格 ItemStackView 就位")
	if view != null:
		var vp: SubViewport = Mc.hud._viewport
		var at: Vector2 = view.get_global_rect().get_center()
		var move := InputEventMouseMotion.new()
		move.position = at
		move.global_position = at
		vp.push_input(move)
		await get_tree().process_frame
		for n in 3:
			for _i in 2:
				var down := InputEventMouseButton.new()
				down.button_index = MOUSE_BUTTON_LEFT
				down.pressed = true
				down.position = at
				down.global_position = at
				vp.push_input(down)
			var up := InputEventMouseButton.new()
			up.button_index = MOUSE_BUTTON_LEFT
			up.position = at
			up.global_position = at
			vp.push_input(up)
			await get_tree().process_frame
			var held: ItemStack = GrabbedItemStackView.grabbed_stack
			assert_eq(int(held.count) if held != null else 0, 4 * (n + 1),
				"第 %d 轮同帧连点后光标木板数" % (n + 1))
	assert_engine_error_count(0, "同帧连点结果格不得越界")
	assert_eq(screen._craft.get_slot(0).count, 61, "每轮同帧连点只消耗 1 个原木")
	assert_eq(crafted.size(), 3, "每轮只发 1 次 recipe_crafted")
	Mc.events.off(sub)
