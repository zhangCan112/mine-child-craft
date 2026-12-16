extends GutTest

const _Settings := preload("res://mc_engine/internal/settings.gd")
const _History := preload("res://mc_engine/internal/chat_history.gd")
const _Overlay := preload("res://mc_engine/internal/hud/hud_chat_overlay.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _player: McPlayer = null

func before_all() -> void:
	_Settings.set_key("skin", "")
	for a: StringName in [&"inventory", &"pause"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	Mc.clock.set_time_of_day(_WorldReset.NOON)
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")
	Mc.hud.set_skin(&"java_desktop")

func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func after_each() -> void:
	_History.clear()
	Mc.hud._close_all()
	Mc.game.resume()

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().process_frame

func _key(code: Key) -> InputEventKey:
	var ev := InputEventKey.new()
	ev.keycode = code
	ev.physical_keycode = code
	ev.pressed = true
	return ev

func _overlay() -> Control:
	for ch: Node in Mc.hud._viewport.get_children():
		if is_instance_valid(ch) and ch.get_script() == _Overlay:
			return ch as Control
	return null

func test_01_submit_keeps_log_visible_and_history_persists() -> void:
	var screen: Control = Mc.hud._open_screen(&"chat", _player)
	assert_not_null(screen, "开聊天屏")
	await get_tree().process_frame
	var input: LineEdit = screen.get_node("Input")
	var font: Font = input.get_theme_font("font")
	assert_not_null(font, "输入框带皮肤字体")
	assert_true(String(font.resource_path).contains("font_main"), "字体 = font_main（含 CJK 回退）")
	var log: VBoxContainer = screen.get_node("Log")
	assert_eq(log.get_child_count(), 0, "历史清空后日志为空")
	input.text = "/seed"
	screen._on_text_submitted("/seed")
	assert_eq(Mc.hud._stack.size(), 0, "提交后屏关闭")
	await get_tree().process_frame
	var overlay := _overlay()
	assert_not_null(overlay, "提交后日志浮层仍在（不随屏删除）")
	if overlay != null:
		var labels: Array = overlay.get_node_or_null("Box") .get_children() if overlay.get_node_or_null("Box") != null else []
		if labels.is_empty():
			for ch: Node in overlay.get_children():
				for lbl: Node in ch.get_children():
					labels.append(lbl)
		var joined := ""
		for lbl: Node in labels:
			joined += (lbl as Label).text + "\n"
		assert_true(joined.contains("/seed"), "浮层含刚提交的命令与结果（%s）" % joined.strip_edges())
		assert_true((labels[0] as Label).get_theme_font("font") == font, "浮层标签带 CJK 字体")
	assert_eq(_History.lines().size(), 1, "持久历史记 1 条")
	var again: Control = Mc.hud._open_screen(&"chat", _player)
	await get_tree().process_frame
	var log2: VBoxContainer = again.get_node("Log")
	assert_eq(log2.get_child_count(), 1, "重开聊天屏历史回放")
	assert_true(((log2.get_child(0) as Label).text).contains("/seed"), "回放内容含上次命令")
	assert_true((log2.get_child(0) as Label).get_theme_font("font") == font, "日志标签带 CJK 字体")
	Mc.hud.close(again)

func test_02_input_history_up_down() -> void:
	var screen: Control = Mc.hud._open_screen(&"chat", _player)
	await get_tree().process_frame
	var input: LineEdit = screen.get_node("Input")
	screen._on_text_submitted("/seed")
	screen._on_text_submitted("/time set day")
	assert_eq(_History.input_count(), 2, "输入历史 2 条")
	Mc.hud._close_all()
	var again: Control = Mc.hud._open_screen(&"chat", _player)
	await get_tree().process_frame
	input = again.get_node("Input")
	input.text = "/dra"
	again._on_input_key(_key(KEY_UP))
	assert_eq(input.text, "/time set day", "↑ 取最近一条")
	again._on_input_key(_key(KEY_UP))
	assert_eq(input.text, "/seed", "再 ↑ 取更早一条")
	again._on_input_key(_key(KEY_DOWN))
	assert_eq(input.text, "/time set day", "↓ 回到较新一条")
	again._on_input_key(_key(KEY_DOWN))
	assert_eq(input.text, "/dra", "↓ 到底回草稿")
	Mc.hud.close(again)

func test_03_overlay_fades_and_frees() -> void:
	var screen: Control = Mc.hud._open_screen(&"chat", _player)
	await get_tree().process_frame
	screen._on_text_submitted("/help")
	await get_tree().process_frame
	var overlay := _overlay()
	assert_not_null(overlay, "浮层在")
	if overlay == null:
		return
	assert_gt(int(overlay.get("_left")), 1, "浮层按 chat_log_ticks 计时")
	overlay.set("_left", 2)
	await _ticks(4)
	assert_null(_overlay(), "到点自毁")

func test_04_anvil_output_pickup_settles_once_and_pays_xp() -> void:
	var pos := Vector3i(6, 70, 6)
	_player.set("_xp_level", 20)
	_player.set("_xp_points", 0)
	var screen: Control = Mc.hud._open_screen(&"anvil", _player, pos)
	assert_not_null(screen, "开铁砧屏")
	await get_tree().process_frame
	screen._left_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	screen._right_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	await get_tree().process_frame
	var out: McStack = screen._out_inv.get_slot(0)
	assert_false(out.is_empty(), "预览结果就位")
	var cost := int(screen._last_preview.get("cost", 0))
	assert_gt(cost, 0, "合成有花费")
	screen._out_inv.set_slot(0, McStack.new())
	assert_true(bool(screen.get("_pending")), "取出即进入待结算")
	assert_eq(_player.xp_level, 20 - cost, "取出当下同步扣级（不再延迟）")
	screen._left_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	screen._on_name_changed("")
	assert_true(screen._out_inv.get_slot(0).is_empty(), "结算前不回填输出")
	await get_tree().process_frame
	assert_false(bool(screen.get("_pending")), "延迟结算完成")
	assert_true(screen._left_inv.get_slot(0).is_empty(), "左材料已消耗")
	assert_eq(_player.xp_level, 20 - cost, "只扣一次经验")
	Mc.hud.close(screen)
	await get_tree().process_frame

func test_05_anvil_unpayable_pickup_is_reverted() -> void:
	var pos := Vector3i(6, 70, 6)
	_player.set("_xp_level", 20)
	_player.set("_xp_points", 0)
	var screen: Control = Mc.hud._open_screen(&"anvil", _player, pos)
	assert_not_null(screen, "开铁砧屏")
	await get_tree().process_frame
	screen._left_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	screen._right_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	await get_tree().process_frame
	var cost := int(screen._last_preview.get("cost", 0))
	_player.set("_xp_level", cost - 1)
	screen._out_inv.set_slot(0, McStack.new())
	assert_eq(_player.xp_level, cost - 1, "付不起 → 不扣级")
	assert_false(bool(screen.get("_pending")), "不进入待结算")
	await get_tree().process_frame
	assert_true(screen._out_inv.get_slot(0).is_empty(), "付不起 → 输出被收回并清空")
	assert_false(screen._left_inv.get_slot(0).is_empty(), "材料保留")
	Mc.hud.close(screen)
	await get_tree().process_frame
	_player.set("_xp_level", 0)

func test_06_enchanting_nonce_stable_across_reopen() -> void:
	var pos := Vector3i(5, 70, 6)
	var first: Control = Mc.hud._open_screen(&"enchanting", _player, pos)
	assert_not_null(first, "开附魔台屏")
	await get_tree().process_frame
	var nonce_a := int(first.get("_seed_nonce"))
	first._item_inv.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1))
	var offers_a: String = (first.get_node("Offer0") as Button).text
	Mc.hud.close(first)
	await get_tree().process_frame
	await _ticks(2)
	var second: Control = Mc.hud._open_screen(&"enchanting", _player, pos)
	await get_tree().process_frame
	assert_eq(int(second.get("_seed_nonce")), nonce_a, "重开不重摇（nonce 稳定）")
	second._item_inv.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1))
	assert_eq((second.get_node("Offer0") as Button).text, offers_a, "同一物品词条一致")
	assert_eq(int(Mc.world.get_block_data(pos).get("enchant_nonce", 0)), nonce_a, "nonce 落在附魔台方块数据")
	Mc.hud.close(second)
	await get_tree().process_frame

func test_07_title_import_waits_for_web_result() -> void:
	var src := FileAccess.get_file_as_string("res://mc_engine/internal/hud/hud_title.gd")
	assert_true(src.contains("mc:import_finished"), "标题屏订阅 Web 导入结果事件")
	assert_true(src.contains("start_requested"), "标题屏经 start_requested 请求开局")
	var play := FileAccess.get_file_as_string("res://app/play.gd")
	assert_false(play.contains("func _ready() -> void:") and play.substr(play.find("func _ready")).contains("_enter()"),
		"play.gd 启动不直接进世界")
