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

func _seed_col9() -> void:
	_player.inventory.set_slot(17, Mc.items.stack(&"minecraft:wheat", 5))

func _assert_centered(scr: Control, tag: String) -> void:
	var canvas := Vector2(Mc.hud._viewport.size)
	var panel := scr.get_node("Panel") as Control
	var want := _Layout.panel_rect(canvas, panel.size)
	want.position = want.position.floor()
	assert_eq(Rect2(scr.position, scr.size), want, "%s 根矩形 = panel_rect" % tag)
	var close := scr.get_node("CloseBtn") as Control
	assert_eq(_rect(close).position, want.position + Vector2(panel.size.x - 14, 2),
		"%s 关闭钮贴面板右上，不在 (0,0)（%s）" % [tag, str(_rect(close))])
	assert_eq(_rect(scr.get_node("Backdrop") as Control), Rect2(Vector2.ZERO, canvas),
		"%s Backdrop 铺满画布" % tag)
	assert_true(bool(scr.get("_layout_wired")), "%s 已接 viewport size_changed" % tag)

func _assert_trade_geometry(scr: Control, tag: String) -> void:
	var panel := scr.get_node("Panel") as Panel
	var sb := panel.get_theme_stylebox("panel") as StyleBoxTexture
	assert_not_null(sb, "%s 交易面板用贴图皮肤" % tag)
	if sb == null:
		return
	assert_eq(sb.region_rect, Rect2(0, 0, 276, 166), "%s 贴图取整块 276×166 界面" % tag)
	assert_eq(panel.size, sb.region_rect.size, "%s 面板尺寸 = 贴图区" % tag)
	var pr := _rect(panel)
	var main := scr.get_node("Main") as InventoryView
	assert_eq(_rect(main), Rect2(pr.position + Vector2(107, 83), Vector2(162, 54)),
		"%s 背包 9×3 对到贴图槽（%s）" % [tag, str(_rect(main))])
	assert_eq(_rect(scr.get_node("Hotbar")), Rect2(pr.position + Vector2(107, 141), Vector2(162, 18)),
		"%s 快捷栏对到贴图槽（%s）" % [tag, str(_rect(scr.get_node("Hotbar")))])
	var offers := _rect(scr.get_node("Offers"))
	assert_eq(offers, Rect2(pr.position + Vector2(96, 18), Vector2(176, 56)), "%s 报价区矩形" % tag)
	assert_true(pr.encloses(offers), "%s 报价区在面板内（%s）" % [tag, str(offers)])
	assert_false(offers.intersects(_rect(main)), "%s 报价区不压背包" % tag)
	assert_false(offers.intersects(_rect(scr.get_node("Hotbar"))), "%s 报价区不压快捷栏" % tag)
	assert_true(offers.position.x <= pr.position.x + 135 and offers.end.x >= pr.position.x + 240
		and offers.position.y <= pr.position.y + 33 and offers.end.y >= pr.position.y + 59,
		"%s 报价区罩住贴图交易格 x135–240 y33–59" % tag)
	for b: Node in (scr.get_node("Offers") as VBoxContainer).get_children():
		if not (b as Control).visible:
			continue
		assert_true(offers.encloses(_rect(b as Control)),
			"%s 报价按钮落在报价区内（%s）" % [tag, str(_rect(b as Control))])
	var status := _rect(scr.get_node("Status"))
	assert_false(status.intersects(offers), "%s 状态行不压报价区（%s）" % [tag, str(status)])
	assert_false(status.intersects(_rect(main)), "%s 状态行不压背包" % tag)
	assert_false(_rect(scr.get_node("Title")).intersects(_rect(scr.get_node("CloseBtn"))),
		"%s 标题不压关闭钮" % tag)
	var sv: ItemStackView = main.get_item_view_at_position(8, 0)
	assert_not_null(sv, "%s 第 9 列有物品视图" % tag)
	if sv != null:
		assert_true(Rect2(pr.position + Vector2(107 + 18 * 8, 83), Vector2(18, 18)).encloses(_rect(sv)),
			"%s 第 9 列物品落在贴图槽内（%s）" % [tag, str(_rect(sv))])

func test_01_trade_screen_lists_offers_and_trades() -> void:
	var v := _villager()
	assert_not_null(v, "村民生成")
	_player.inventory.add(Mc.items.stack(&"minecraft:wheat", 60))
	_seed_col9()
	var screen: Control = Mc.hud._open_screen(&"trade", v)
	assert_not_null(screen, "开交易屏")
	await get_tree().process_frame
	assert_eq(screen.screen_id, &"trade", "screen_id = trade")
	_assert_centered(screen, "引擎路径")
	_assert_trade_geometry(screen, "引擎路径")
	assert_eq(screen.offers().size(), 2, "1 级农民 2 条交易")
	var box: VBoxContainer = screen.get_node("Offers")
	assert_eq(box.get_child_count(), 2, "2 个报价按钮")
	var b0 := box.get_child(0) as Button
	var buy_name := b0.get_node_or_null("BuyName") as Label
	assert_not_null(buy_name, "报价行含 BuyName 子节点")
	if buy_name != null:
		assert_true(buy_name.text.contains("小麦"), "BuyName 含 小麦（%s）" % buy_name.text)
	var sell_name := b0.get_node_or_null("SellName") as Label
	assert_not_null(sell_name, "报价行含 SellName 子节点")
	if sell_name != null:
		assert_true(sell_name.text.contains("面包"), "SellName 含 面包（%s）" % sell_name.text)
	assert_eq(b0.text, "", "子节点填充后按钮文字清空")
	var buy_icon := b0.get_node_or_null("BuyIcon") as TextureRect
	assert_not_null(buy_icon, "报价行含 BuyIcon")
	if buy_icon != null:
		assert_eq(buy_icon.texture, Mc.items.get_def(&"minecraft:wheat").icon, "BuyIcon = 物品图标")
	var buy_count := b0.get_node_or_null("BuyCount") as Label
	assert_not_null(buy_count, "报价行含 BuyCount")
	if buy_count != null:
		assert_eq(buy_count.text, "20", "BuyCount = 配置数量")
	var uses_lbl := b0.get_node_or_null("Uses") as Label
	assert_not_null(uses_lbl, "报价行含 Uses")
	if uses_lbl != null:
		assert_true(uses_lbl.text.begins_with("0/"), "Uses = 全局次数/上限（%s）" % uses_lbl.text)
	assert_eq((screen.get_node("Title") as Label).text, "村民 Lv.1", "标题 = 实体名 Lv.N")
	var w0 := _player.inventory.count_of(&"minecraft:wheat")
	var b0_n := _player.inventory.count_of(&"minecraft:bread")
	b0.pressed.emit()
	assert_eq(_player.inventory.count_of(&"minecraft:wheat"), w0 - 20, "扣 20 小麦")
	assert_eq(_player.inventory.count_of(&"minecraft:bread"), b0_n + 6, "发 6 面包")
	assert_eq(int(v.data["trade_uses"]), 1, "uses 记账")
	assert_eq((screen.get_node("Status") as Label).text, "交易成功", "状态文案")
	assert_eq((screen.get_node("Status") as Label).label_settings.font_color, Color("#1F7A1F"),
		"成功状态绿 #1F7A1F")
	v.data["trade_uses"] = 16
	screen._refresh_offers()
	assert_true((box.get_child(0) as Button).disabled, "用完的报价禁用")
	v.data["trade_uses"] = 0
	_player.inventory.remove(&"minecraft:wheat", 999)
	screen._refresh_offers()
	assert_false((box.get_child(0) as Button).disabled, "重置后报价可用")
	(box.get_child(0) as Button).pressed.emit()
	assert_eq((screen.get_node("Status") as Label).text, "缺少要支付的物品", "缺货给原因")
	assert_eq((screen.get_node("Status") as Label).label_settings.font_color, Color("#B02020"),
		"失败状态红 #B02020")
	assert_eq(box.get_child_count(), 2, "原地刷新不重建按钮")
	Mc.hud.close(screen)

func test_02_pack_use_entity_opens_skinned_trade_and_rebinds() -> void:
	var v := _villager()
	assert_not_null(v, "村民生成")
	_seed_col9()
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
	_assert_centered(top, "包路径")
	_assert_trade_geometry(top, "包路径")
	Mc.hud.close(top)
	assert_eq(Mc.hud._stack.size(), 0, "关屏")
	Mc.hud.set_skin(&"bedrock_touch")
	assert_true(bool(cb.call(_player, v, _player.inventory.get_slot(0))), "触屏皮肤右键村民开交易屏")
	await get_tree().process_frame
	var touch_top: Control = Mc.hud._stack.back()
	assert_eq(touch_top.screen_id, &"trade", "触屏栈顶 = trade")
	if touch_top.screen_id != &"trade":
		return
	assert_true(touch_top.scene_file_path.contains("bedrock_touch/trade"), "触屏交易屏皮肤")
	assert_eq(touch_top.position, _Layout.BEDROCK_SAFE.position, "触屏包路径：面板贴安全区")
	var touch_row := (touch_top.get_node("Offers") as VBoxContainer).get_child(0) as Button
	assert_null(touch_row.get_node_or_null("BuyName"), "触屏行无子节点")
	assert_true(touch_row.text.contains("小麦"), "触屏行保留文字报价（%s）" % touch_row.text)
	var canvas := Vector2(Mc.hud._viewport.size)
	assert_eq(_rect(touch_top.get_node("Backdrop") as Control), Rect2(Vector2.ZERO, canvas),
		"触屏包路径：Backdrop 铺满画布")
	var quick := touch_top.get_node_or_null("QuickBtn") as Control
	assert_not_null(quick, "触屏交易屏含快移钮")
	if quick != null:
		assert_true(_Layout.in_safe(_rect(quick), canvas),
			"触屏包路径：快移钮在安全区内（%s）" % str(_rect(quick)))
	_assert_touch_layout(touch_top, &"trade", canvas, "包路径")
	Mc.hud.close(touch_top)

func test_03_creative_catalog_pages_filter_and_give() -> void:
	Mc.events.emit(&"mc:set_gamemode", [_player, &"creative"])
	assert_eq(String(_player.get_meta(&"game_mode")), "creative", "模式镜像到 meta")
	Mc.input.action_pressed.emit(&"inventory")
	await get_tree().process_frame
	var top: Control = Mc.hud._stack.back()
	assert_eq(top.screen_id, &"creative", "创造模式按物品栏键 → 目录屏")
	_assert_centered(top, "目录屏")
	assert_false(_rect(top.get_node("Title")).intersects(_rect(top.get_node("CloseBtn"))),
		"目录屏标题不压关闭钮（标题 %s 关闭 %s）" % [str(_rect(top.get_node("Title"))), str(_rect(top.get_node("CloseBtn")))])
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

func test_06_status_hint_when_uses_exhausted() -> void:
	var v := _villager()
	_player.inventory.add(Mc.items.stack(&"minecraft:wheat", 60))
	_seed_col9()
	v.data["trade_uses"] = 16
	var screen: Control = Mc.hud._open_screen(&"trade", v)
	assert_not_null(screen, "开交易屏")
	await get_tree().process_frame
	var status := screen.get_node("Status") as Label
	assert_eq(status.text, "灰的不能用", "用完的报价行补灰字提示")
	assert_eq(status.label_settings.font_color.to_html(false), "6b6b6b", "提示保持默认灰")
	assert_true((screen.get_node("Offers").get_child(0) as Button).disabled, "行已禁用")
	Mc.hud.close(screen)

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

func _level_bar(screen: Control) -> Array:
	var bg := screen.get_node_or_null("LevelBarBg") as TextureRect
	var fg := screen.get_node_or_null("LevelBarFg") as TextureRect
	assert_not_null(bg, "交易屏有等级条底 LevelBarBg")
	assert_not_null(fg, "交易屏有等级条前景 LevelBarFg")
	if bg == null or fg == null:
		return []
	assert_eq(bg.texture.resource_path, "res://packs/vanilla/textures/gui/sprites/hud/experience_bar_background.png",
		"等级条底图 = experience_bar_background")
	assert_eq(fg.texture.resource_path, "res://packs/vanilla/textures/gui/sprites/hud/experience_bar_progress.png",
		"等级条亮条 = experience_bar_progress")
	return [bg, fg]

func test_07_trade_level_bar_tracks_xp() -> void:
	var v := _villager()
	v.data["trade_xp"] = 4
	_player.inventory.add(Mc.items.stack(&"minecraft:wheat", 60))
	_seed_col9()
	var screen: Control = Mc.hud._open_screen(&"trade", v)
	assert_not_null(screen, "开交易屏")
	await get_tree().process_frame
	var bar := _level_bar(screen)
	if bar.is_empty():
		Mc.hud.close(screen)
		return
	var bg: TextureRect = bar[0]
	var fg: TextureRect = bar[1]
	var pr := _rect(screen.get_node("Panel") as Control)
	assert_eq(bg.size, Vector2(130, 5), "桌面等级条 130×5")
	assert_eq(_rect(bg).position - pr.position, Vector2(122, 6), "桌面等级条落在 (122,6)-(252,11)")
	var title := screen.get_node("Title") as Label
	assert_eq(Rect2(_rect(title).position - pr.position, title.size), Rect2(8, 1, 110, 17),
		"桌面标题收窄到 (8,1)-(118,18)")
	assert_true(title.text.ends_with("Lv.1"), "标题含 Lv.1（%s）" % title.text)
	assert_almost_eq(fg.size.x, bg.size.x * 0.4, 0.01, "1 级 4 xp → 前景宽 = 底宽 × 0.4")
	for pn: String in ["Title", "Offers", "Status"]:
		assert_false(_rect(bg).intersects(_rect(screen.get_node(pn))), "等级条不压 %s" % pn)
	v.data["trade_xp"] = 9
	screen._refresh_offers()
	assert_almost_eq(fg.size.x, bg.size.x * 0.9, 0.01, "9 xp → 底宽 × 0.9")
	((screen.get_node("Offers") as VBoxContainer).get_child(0) as Button).pressed.emit()
	assert_eq(int(v.data["trade_xp"]), 11, "成交一次 xp 推过 10")
	assert_true(title.text.ends_with("Lv.2"), "标题含 Lv.2（%s）" % title.text)
	assert_almost_eq(fg.size.x, bg.size.x / 60.0, 0.01, "Lv.2 前景按 (xp − 10) / 60 重算")
	v.data["level"] = 5
	screen._refresh_offers()
	assert_eq(fg.size.x, bg.size.x, "5 级 → 前景宽 = 底宽")
	Mc.hud.close(screen)

func test_08_trade_level_progress_table() -> void:
	var trade := preload("res://mc_engine/internal/villager_raid.gd")
	var v := _villager()
	v.data["level"] = 1
	v.data["trade_xp"] = 0
	assert_almost_eq(trade.level_progress(v), 0.0, 0.001, "1 级 0 xp → 0")
	v.data["trade_xp"] = 4
	assert_almost_eq(trade.level_progress(v), 0.4, 0.001, "1 级 4 xp → 4/10")
	v.data["level"] = 2
	v.data["trade_xp"] = 40
	assert_almost_eq(trade.level_progress(v), 0.5, 0.001, "2 级 40 xp → (40 − 10) / 60")
	v.data["trade_xp"] = 999
	assert_almost_eq(trade.level_progress(v), 1.0, 0.001, "超出下一级门槛封顶 1.0")
	v.data["level"] = 5
	v.data["trade_xp"] = 0
	assert_almost_eq(trade.level_progress(v), 1.0, 0.001, "5 级到顶恒 1.0")

func test_09_trade_level_bar_touch_geometry() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var v := _villager()
	var screen: Control = Mc.hud._open_screen(&"trade", v)
	assert_not_null(screen, "触屏开交易屏")
	await get_tree().process_frame
	var bar := _level_bar(screen)
	if bar.is_empty():
		Mc.hud.close(screen)
		return
	var bg: TextureRect = bar[0]
	var pr := _rect(screen.get_node("Panel") as Control)
	assert_eq(bg.size, Vector2(100, 5), "触屏等级条 100×5")
	assert_eq(_rect(bg).position - pr.position, Vector2(168, 5), "触屏等级条落在 (168,5)-(268,10)")
	assert_true(pr.encloses(_rect(bg)), "触屏等级条在面板内")
	var title := screen.get_node("Title") as Label
	assert_eq(_rect(title).position - pr.position, Vector2(4, 2), "触屏标题位置不动")
	assert_true(_rect(title).end.x <= pr.position.x + 160.0, "触屏标题右缘不越过 x=160")
	for pn: String in ["Title", "Offers", "Status", "Hotbar"]:
		assert_false(_rect(bg).intersects(_rect(screen.get_node(pn))), "触屏等级条不压 %s" % pn)
	Mc.hud.close(screen)
