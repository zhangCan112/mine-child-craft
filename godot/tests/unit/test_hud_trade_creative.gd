extends GutTest

const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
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
	Mc.hud._close_all()
	Mc.game.resume()
	Mc.hud.set_skin(&"java_desktop")
	Mc.hud._root._layout()
	if _player != null and is_instance_valid(_player):
		Mc.events.emit(&"mc:set_gamemode", [_player, &"survival"])

func _villager() -> McEntity:
	var v := Mc.entities.spawn(&"minecraft:villager", Vector3(4.5, 80, 4.5))
	v.data["profession"] = "farmer"
	v.data["level"] = 1
	v.data["trade_uses"] = 0
	v.data["trade_xp"] = 0
	return v

func _set_canvas(sz: Vector2i) -> void:
	Mc.hud._viewport.size = sz
	Mc.hud._root._container.size = Vector2(sz)

func _rect(ctrl: Control) -> Rect2:
	return Rect2(ctrl.global_position, ctrl.size)

func test_01_trade_screen_lists_offers_and_trades() -> void:
	var v := _villager()
	assert_not_null(v, "村民生成")
	_player.inventory.add(Mc.items.stack(&"minecraft:wheat", 60))
	var screen: Control = Mc.hud._open_screen(&"trade", v)
	assert_not_null(screen, "开交易屏")
	await get_tree().process_frame
	assert_eq(screen.screen_id, &"trade", "screen_id = trade")
	assert_eq(screen.offers().size(), 2, "1 级农民 2 条交易")
	var box: VBoxContainer = screen.get_node("Offers")
	assert_eq(box.get_child_count(), 2, "2 个报价按钮")
	var b0 := box.get_child(0) as Button
	assert_true(b0.text.contains("小麦") and b0.text.contains("面包"), "报价含买/卖物品名（%s）" % b0.text)
	assert_true((screen.get_node("Title") as Label).text.contains("村民"), "标题含 村民")
	var w0 := _player.inventory.count_of(&"minecraft:wheat")
	var b0_n := _player.inventory.count_of(&"minecraft:bread")
	b0.pressed.emit()
	assert_eq(_player.inventory.count_of(&"minecraft:wheat"), w0 - 20, "扣 20 小麦")
	assert_eq(_player.inventory.count_of(&"minecraft:bread"), b0_n + 6, "发 6 面包")
	assert_eq(int(v.data["trade_uses"]), 1, "uses 记账")
	assert_eq((screen.get_node("Status") as Label).text, "交易成功", "状态文案")
	v.data["trade_uses"] = 16
	screen._refresh_offers()
	assert_true((box.get_child(0) as Button).disabled, "用完的报价禁用")
	v.data["trade_uses"] = 0
	_player.inventory.remove(&"minecraft:wheat", 999)
	screen._refresh_offers()
	assert_false((box.get_child(0) as Button).disabled, "重置后报价可用")
	(box.get_child(0) as Button).pressed.emit()
	assert_eq((screen.get_node("Status") as Label).text, "缺少要支付的物品", "缺货给原因")
	assert_eq(box.get_child_count(), 2, "原地刷新不重建按钮")
	Mc.hud.close(screen)

func test_02_pack_use_entity_opens_skinned_trade_and_rebinds() -> void:
	var v := _villager()
	assert_not_null(v, "村民生成")
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(cb.is_valid(), "use_entity 已注册")
	assert_true(bool(cb.call(_player, v, _player.inventory.get_slot(0))), "右键村民开交易屏")
	await get_tree().process_frame
	var top: Control = Mc.hud._stack.back()
	assert_eq(top.screen_id, &"trade", "栈顶 = trade")
	assert_true(top.scene_file_path.contains("java_desktop/trade"), "自动换当前皮肤（%s）" % top.scene_file_path)
	assert_eq(top.get("_villager"), v, "换肤后重新绑定村民模型")
	assert_eq(top.offers().size(), 2, "换肤后报价可用")
	assert_true(_rect(top.get_node("Panel")).size.x > 0.0, "面板已布局")
	Mc.hud.close(top)
	assert_eq(Mc.hud._stack.size(), 0, "关屏")

func test_03_creative_catalog_pages_filter_and_give() -> void:
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	assert_eq(String(_player.get_meta(&"game_mode")), "creative", "模式镜像到 meta")
	Mc.input.action_pressed.emit(&"inventory")
	await get_tree().process_frame
	var top: Control = Mc.hud._stack.back()
	assert_eq(top.screen_id, &"creative", "创造模式按物品栏键 → 目录屏")
	var total: int = top.catalog().size()
	assert_gt(total, 200, "目录含全部已注册物品（%d）" % total)
	assert_eq(top.page_size(), 36, "桌面 9×4 一页")
	assert_eq(int(top.page_count()), ceili(float(total) / 36.0), "页数")
	var grid: GridContainer = top.get_node("Grid")
	assert_eq(grid.get_child_count(), 36, "36 格")
	assert_true((top.get_node("Prev") as Button).disabled, "首页 Prev 禁用")
	var first: StringName = (top.page_items() as Array)[0]
	var before := _player.inventory.count_of(first)
	(grid.get_child(0) as Button).pressed.emit()
	assert_eq(_player.inventory.count_of(first), before + Mc.items.get_def(first).max_stack, "点一格得一组")
	assert_eq(int(top.turn_page(1)), 1, "翻到第 2 页")
	assert_ne((top.page_items() as Array)[0], first, "第 2 页内容不同")
	assert_false((top.get_node("Prev") as Button).disabled, "第 2 页 Prev 启用")
	var picks: int = top.set_filter("pickaxe")
	assert_true(picks >= 1 and picks < total, "过滤 pickaxe 命中 %d" % picks)
	for id: StringName in top.page_items():
		assert_true(String(id).contains("pickaxe"), "过滤后仅含 pickaxe（%s）" % id)
	assert_eq(int(top.turn_page(1)), 0, "过滤后不足一页停在首页")
	top.set_filter("")
	assert_eq(top.catalog().size(), total, "清过滤恢复")
	Mc.hud.close(top)
	Mc.events.emit(&"mc:set_gamemode", [_player, &"survival"])
	Mc.input.action_pressed.emit(&"inventory")
	await get_tree().process_frame
	assert_eq((Mc.hud._stack.back() as Control).screen_id, &"inventory", "生存模式仍开普通物品栏")
	Mc.hud._close_all()

func test_05_creative_catalog_sorted_by_id() -> void:
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	Mc.input.action_pressed.emit(&"inventory")
	await get_tree().process_frame
	var top: Control = Mc.hud._stack.back()
	assert_eq(top.screen_id, &"creative", "目录屏")
	if top.screen_id != &"creative":
		return
	var prev := ""
	for id_v: Variant in top.catalog():
		var id := String(id_v)
		assert_gt(id, prev, "目录按 id 字典序（%s 在 %s 之后）" % [prev, id])
		prev = id
	assert_gt(top.set_filter("minecraft:"), 0, "过滤命中")
	prev = ""
	for id_v: Variant in top.catalog():
		var id := String(id_v)
		assert_gt(id, prev, "过滤后的目录仍按 id 字典序（%s 在 %s 之后）" % [prev, id])
		prev = id
	Mc.hud.close(top)
	Mc.events.emit(&"mc:set_gamemode", [_player, &"survival"])
	await get_tree().process_frame

func _assert_touch_layout(scr: Control, id: StringName, c: Vector2, tag: String) -> void:
	var items: Array[Control] = []
	for v: Node in scr.find_children("*", "InventoryView", true, false):
		if (v as Control).visible:
			items.append(v as Control)
	for b_n: Node in scr.find_children("*", "Button", true, false):
		var btn := b_n as Control
		if btn.visible:
			items.append(btn)
			assert_true(btn.size.x >= 48.0 and btn.size.y >= 48.0,
				"%s/%s 在 %s ≥ 48×48（%s）" % [id, btn.name, tag, str(btn.size)])
	for it: Control in items:
		assert_true(_Layout.in_safe(_rect(it), c), "%s/%s 在 %s ⊆ 安全区（%s）" % [id, it.name, tag, str(_rect(it))])
	for i in range(items.size()):
		for j in range(i + 1, items.size()):
			assert_false(_rect(items[i]).grow(-0.5).intersects(_rect(items[j]).grow(-0.5)),
				"%s 在 %s：%s 与 %s 零重叠" % [id, tag, items[i].name, items[j].name])

func test_04_trade_and_creative_touch_layout_in_safe() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var v := _villager()
	for sz: Vector2i in [Vector2i(320, 240), Vector2i(426, 240)]:
		_set_canvas(sz)
		await get_tree().process_frame
		var c := Vector2(sz)
		var scr: Control = Mc.hud._open_screen(&"trade", v)
		assert_not_null(scr, "触屏开交易屏")
		await get_tree().process_frame
		assert_true(scr.scene_file_path.contains("bedrock_touch/trade"), "交易屏走触屏皮肤")
		_assert_touch_layout(scr, &"trade", c, str(sz))
		Mc.hud.close(scr)
		Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
		var cat: Control = Mc.hud._open_screen(&"creative", _player)
		assert_not_null(cat, "触屏开目录屏")
		await get_tree().process_frame
		assert_true(cat.scene_file_path.contains("bedrock_touch/creative"), "目录屏走触屏皮肤")
		assert_eq(int(cat.page_size()), 10, "触屏 5×2 一页")
		assert_eq((cat.get_node("Grid") as GridContainer).get_child_count(), 10, "10 格")
		_assert_touch_layout(cat, &"creative", c, str(sz))
		Mc.hud.close(cat)
		Mc.events.emit(&"mc:set_gamemode", [_player, &"survival"])
