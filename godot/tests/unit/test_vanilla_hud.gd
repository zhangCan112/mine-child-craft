extends GutTest

const DIR := "res://packs/vanilla"

const _PAUSE_KEYS: Array[String] = [
	"menu.gameMenu", "menu.returnToGame", "menu.options", "menu.saveAndQuit",
	"options.guiScale", "options.guiScale.auto", "options.resolution", "options.volumeMaster",
	"options.volumeMusic", "options.volumeSfx", "options.volumeVoice",
	"options.viewDistance", "options.skin", "options.touchClassicTap", "gui.done",
	"death.title", "death.respawn", "death.quit", "death.score",
	"death.message.fall", "death.message.drown", "death.message.starve",
	"death.message.lava", "death.message.fire", "death.message.in_wall",
	"death.message.void", "death.message.cactus", "death.message.freeze",
	"death.message.lightning", "death.message.explosion", "death.message.explosion.mob",
	"death.message.tnt", "death.message.magic", "death.message.mob",
	"death.message.projectile", "death.message.spit", "death.message.potion",
	"death.message.bee", "death.message.pufferfish", "death.message.goat",
	"death.message.shot", "death.message.killed", "death.message.unknown",
]

var _prev_locale := ""

func before_each() -> void:
	_prev_locale = TranslationServer.get_locale()

func after_each() -> void:
	Mc.hud.set_skin(&"mc_bare")
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")
	TranslationServer.set_locale(_prev_locale if not _prev_locale.is_empty() else "en")

func test_desktop_skin_resolves_pause_scene() -> void:
	assert_true(Mc.packs.load(DIR))
	Mc.hud.set_skin(&"java_desktop")
	var packed := Mc.hud._resolve_scene(&"pause")
	assert_not_null(packed, "pause 场景可解析")
	assert_false(packed == Mc.hud._LabelBase, "java_desktop pause 不是引擎纯文字基场景")
	assert_eq(packed.resource_path, "res://packs/vanilla/hud/java_desktop/pause.tscn", "pause = java_desktop 皮肤场景")

func test_touch_skin_resolves_pause_scene() -> void:
	assert_true(Mc.packs.load(DIR))
	Mc.hud.set_skin(&"bedrock_touch")
	var packed := Mc.hud._resolve_scene(&"pause")
	assert_not_null(packed, "pause 场景可解析")
	assert_false(packed == Mc.hud._LabelBase, "bedrock_touch pause 不是引擎纯文字基场景")

func test_pause_scene_node_layout_matches_script() -> void:
	var packed: PackedScene = load("res://packs/vanilla/hud/java_desktop/pause.tscn")
	var node: Control = packed.instantiate()
	add_child_autofree(node)
	for path: String in [
		"Shade", "PanelPause", "PanelPause/Title", "PanelPause/BtnBack", "PanelPause/BtnSettings",
		"PanelPause/BtnQuit", "PanelSettings", "PanelSettings/TitleS", "PanelSettings/LblScale",
		"PanelSettings/GuiScale", "PanelSettings/LblRes", "PanelSettings/Resolution",
		"PanelSettings/LblVol", "PanelSettings/Volume", "PanelSettings/LblVD",
		"PanelSettings/ViewDist", "PanelSettings/LblSkin", "PanelSettings/Skin",
		"PanelSettings/LblVolMusic", "PanelSettings/VolumeMusic",
		"PanelSettings/LblVolSfx", "PanelSettings/VolumeSfx",
		"PanelSettings/LblVolVoice", "PanelSettings/VolumeVoice",
		"PanelSettings/BtnDone",
	]:
		assert_true(node.has_node(path), "节点存在 %s" % path)
	var title: Label = node.get_node("PanelPause/Title")
	assert_true(title.global_position.y + title.size.y
		<= (node.get_node("PanelPause/BtnBack") as Control).global_position.y, "标题不与按钮重叠")
	for pair: Array in [["LblVol", "Volume"], ["LblVolMusic", "VolumeMusic"],
			["LblVolSfx", "VolumeSfx"], ["LblVolVoice", "VolumeVoice"]]:
		var slider: HSlider = node.get_node("PanelSettings/" + pair[1])
		assert_not_null(slider, pair[1] + " 滑杆存在")
		var label: Label = node.get_node("PanelSettings/" + pair[0])
		assert_false(label.text.is_empty(), pair[0] + " 标签有文案")
		assert_true((slider as Control).position.x > label.position.x + label.size.x,
			pair[1] + " 滑杆在标签右侧不重叠")
	for btn_name: String in ["BtnBack", "BtnSettings", "BtnQuit"]:
		var btn: Button = node.get_node("PanelPause/" + btn_name)
		assert_not_null(btn.get_theme_stylebox("normal"), btn_name + " 有皮肤样式")
		assert_not_null(btn.get_theme_stylebox("hover"), btn_name + " 有悬停样式")

func test_font_text_resource_binds_cjk_without_fallback() -> void:
	var fv := load("res://packs/vanilla/hud/java_desktop/font_text.tres") as FontVariation
	assert_not_null(fv, "font_text.tres 存在且为 FontVariation")
	if fv == null:
		return
	assert_eq(fv.base_font, load("res://packs/vanilla/hud/java_desktop/font_cjk.tres"),
		"base_font = font_cjk")
	assert_true(fv.fallbacks.is_empty(), "不带 fallbacks（用户决策①）")

func test_trade_skin_offer_rows_have_content_children() -> void:
	assert_true(Mc.packs.load(DIR))
	var node: Control = (load("res://packs/vanilla/hud/java_desktop/trade.tscn") as PackedScene).instantiate()
	add_child_autofree(node)
	var proto := node.get_node("OfferProto") as Button
	assert_eq(proto.custom_minimum_size, Vector2(176, 28), "报价行 176×28")
	for child_name: String in ["BuyIcon", "BuyCount", "BuyName", "RowArrow",
			"SellIcon", "SellCount", "SellName", "Uses"]:
		assert_not_null(proto.get_node_or_null(child_name), "OfferProto 子节点 %s" % child_name)
	for st: StringName in [&"normal", &"hover", &"pressed", &"disabled"]:
		assert_not_null(proto.get_theme_stylebox(st) as StyleBoxTexture, "报价行三态样式 %s" % st)
	var arrow := proto.get_node_or_null("RowArrow") as TextureRect
	assert_not_null(arrow, "报价行含 RowArrow")
	if arrow != null:
		assert_eq(Rect2(arrow.position, arrow.size), Rect2(78, 10, 10, 8), "RowArrow 按投影画布 10×8")
		assert_eq(arrow.texture,
			load("res://packs/vanilla/textures/gui/sprites/container/trade_row_arrow.png"),
			"RowArrow 贴图已接")
	var title := node.get_node_or_null("Title") as Control
	assert_not_null(title, "标题节点")
	if title != null:
		assert_eq(Rect2(title.position, title.size), Rect2(8, 1, 110, 17), "标题 rect (8,1) 110×17（右段让给等级条）")
	var status := node.get_node_or_null("Status") as Control
	assert_not_null(status, "状态行节点")
	if status != null:
		assert_eq(Rect2(status.position, status.size), Rect2(8, 146, 88, 17), "状态行 rect 左列下方")
	var guide := node.get_node_or_null("Guide") as Control
	assert_not_null(guide, "Guide 节点")
	if guide != null:
		assert_eq(Rect2(guide.position, guide.size), Rect2(8, 22, 88, 120), "Guide 填左列深色区")
		assert_false((guide as Label).text.is_empty(), "Guide 说明文字存在")

func test_menu_big_title_rects_fit_line_height() -> void:
	assert_true(Mc.packs.load(DIR))
	var ft := load("res://packs/vanilla/hud/java_desktop/font_text.tres") as Font
	var cases: Array = [
		["res://packs/vanilla/hud/java_desktop/pause.tscn", "PanelPause/Title",
			Vector2(-150, -88),
			["PanelPause/BtnBack", "PanelPause/BtnSettings", "PanelPause/BtnQuit"],
			"PanelPause/BtnBack"],
		["res://packs/vanilla/hud/java_desktop/title.tscn", "PanelMain/Title",
			Vector2(-100, -118),
			["PanelMain/Notice", "PanelMain/SlotList", "PanelMain/BtnPlay"],
			"PanelMain/BtnPlay"],
		["res://packs/vanilla/hud/java_desktop/death.tscn", "Title",
			Vector2(-100, -86),
			["Cause", "Score", "BtnRespawn", "BtnQuit"],
			""],
	]
	for c: Array in cases:
		var node: Control = (load(c[0]) as PackedScene).instantiate()
		add_child_autofree(node)
		var title := node.get_node(c[1]) as Label
		var holder := title.get_parent() as Control
		var rel := title.position - holder.position - holder.size * 0.5
		assert_eq(rel, c[2], "%s 大标题落位（Fusion 24px 行盒 32）" % c[0].get_file())
		assert_true(title.size.y >= 26, "%s 大标题 rect 行高 ≥ 26（实际 %s）" % [c[0].get_file(), title.size.y])
		assert_eq(title.label_settings.font, ft, "%s 大标题用 font_text" % c[0].get_file())
		assert_eq(title.label_settings.font_size, 24, "%s 大标题 24px" % c[0].get_file())
		for other_path: String in c[3]:
			var other := node.get_node(other_path) as Control
			assert_false(Rect2(title.position, title.size).intersects(Rect2(other.position, other.size)),
				"%s 大标题不压 %s" % [c[0].get_file(), other_path])
		if c[4] != "":
			var btn := node.get_node(c[4]) as Button
			assert_eq(btn.get_theme_font("font"), ft, "%s 按钮用 font_text" % c[0].get_file())
			assert_eq(btn.get_theme_font_size("font_size"), 12, "%s 按钮 12px" % c[0].get_file())
		node.queue_free()

func test_title_delete_confirm_buttons_match_spec_rects() -> void:
	var cases: Array = [
		["res://packs/vanilla/hud/java_desktop/title.tscn", Rect2(-100, 44, 200, 20), Rect2(-100, 68, 200, 20), 12, 12],
		["res://packs/vanilla/hud/bedrock_touch/title.tscn", Rect2(-128, 22, 82, 48), Rect2(-41, 22, 82, 48), 12, 10],
	]
	for c: Array in cases:
		var node: Control = (load(c[0]) as PackedScene).instantiate()
		add_child_autofree(node)
		var tag: String = String(c[0]).get_base_dir().get_file()
		var holder := node.get_node("PanelMain") as Control
		var yes := node.get_node_or_null("PanelMain/BtnConfirmYes") as Button
		var no := node.get_node_or_null("PanelMain/BtnConfirmNo") as Button
		assert_not_null(yes, "%s 有确认钮" % tag)
		assert_not_null(no, "%s 有取消钮" % tag)
		if yes == null or no == null:
			continue
		assert_false(yes.visible, "%s 确认钮缺省隐藏" % tag)
		assert_false(no.visible, "%s 取消钮缺省隐藏" % tag)
		var origin: Vector2 = holder.position + holder.size * 0.5
		var r_yes := Rect2(yes.position - origin, yes.size)
		var r_no := Rect2(no.position - origin, no.size)
		var ref := node.get_node("PanelMain/BtnDelete") as Button
		var ref_no := node.get_node("PanelMain/BtnExport") as Button
		assert_eq(r_yes.position, (c[1] as Rect2).position, "%s 确认钮落在 Delete 原槽位左上角" % tag)
		assert_eq(r_no.position, (c[2] as Rect2).position, "%s 取消钮落在 Export 原槽位左上角" % tag)
		assert_eq(r_yes.size.x, (c[1] as Rect2).size.x, "%s 确认钮宽" % tag)
		assert_eq(r_no.size.x, (c[2] as Rect2).size.x, "%s 取消钮宽" % tag)
		assert_eq(r_yes, Rect2(ref.position - origin, ref.size), "%s 确认钮与 Delete 同槽位同矩形" % tag)
		assert_eq(r_no, Rect2(ref_no.position - origin, ref_no.size), "%s 取消钮与 Export 同槽位同矩形" % tag)
		assert_eq(yes.get_theme_font_size("font_size"), c[3], "%s 确认钮字号" % tag)
		assert_eq(no.get_theme_font_size("font_size"), c[4], "%s 取消钮字号" % tag)
		assert_eq(yes.get_theme_font("font"), ref.get_theme_font("font"), "%s 确认钮字体同现役按钮" % tag)
		assert_eq(no.get_theme_font("font"), ref.get_theme_font("font"), "%s 取消钮字体同现役按钮" % tag)
		for other_path: String in ["PanelMain/Notice", "PanelMain/SlotList"]:
			var other := node.get_node(other_path) as Control
			var r_other := Rect2(other.position - origin, other.size)
			assert_false(r_yes.intersects(r_other), "%s 确认钮不压 %s" % [tag, other_path])
			assert_false(r_no.intersects(r_other), "%s 取消钮不压 %s" % [tag, other_path])
		assert_false(r_yes.intersects(r_no), "%s 确认钮与取消钮不叠" % tag)
		node.queue_free()

func test_death_cause_layout_orders_title_cause_score_buttons() -> void:
	var layout := preload("res://mc_engine/internal/hud_layout.gd")
	for path: String in [
		"res://packs/vanilla/hud/java_desktop/death.tscn",
		"res://packs/vanilla/hud/bedrock_touch/death.tscn",
	]:
		var node: Control = (load(path) as PackedScene).instantiate()
		add_child_autofree(node)
		var cause := node.get_node_or_null("Cause") as Label
		assert_not_null(cause, "%s 含 Cause 死因行" % path.get_file())
		if cause == null:
			continue
		var title := node.get_node("Title") as Control
		var score := node.get_node("Score") as Control
		var respawn := node.get_node("BtnRespawn") as Control
		var quit := node.get_node("BtnQuit") as Control
		var r_title := Rect2(title.position, title.size)
		var r_cause := Rect2(cause.position, cause.size)
		var r_score := Rect2(score.position, score.size)
		var r_respawn := Rect2(respawn.position, respawn.size)
		var r_quit := Rect2(quit.position, quit.size)
		for pair: Array in [["标题", r_title], ["分数", r_score], ["重生钮", r_respawn], ["退出钮", r_quit]]:
			assert_false(r_cause.intersects(pair[1]), "%s 死因不压 %s" % [path.get_file(), pair[0]])
		for pair: Array in [["死因", r_cause], ["分数", r_score], ["重生钮", r_respawn], ["退出钮", r_quit]]:
			assert_false(r_title.intersects(pair[1]), "%s 标题不压 %s" % [path.get_file(), pair[0]])
		assert_true(r_title.end.y <= r_cause.position.y, "%s 标题在死因上方" % path.get_file())
		assert_true(r_cause.end.y <= r_score.position.y, "%s 死因在分数上方" % path.get_file())
		assert_true(r_score.end.y <= r_respawn.position.y, "%s 分数在重生钮上方" % path.get_file())
		assert_true(r_respawn.end.y <= r_quit.position.y, "%s 重生钮在退出钮上方" % path.get_file())
		if path.contains("bedrock_touch") and node.size.x > 0.0 and node.size.y > 0.0:
			for pair: Array in [["标题", r_title], ["死因", r_cause], ["分数", r_score],
					["重生钮", r_respawn], ["退出钮", r_quit]]:
				assert_true(layout.in_safe(pair[1], node.size),
					"%s 触屏 %s 在安全区（%s）" % [path.get_file(), pair[0], str(pair[1])])
		node.queue_free()

func test_hud_translation_keys_localized() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_eq(TranslationServer.get_locale(), "zh_CN")
	for key: String in _PAUSE_KEYS:
		var text := TranslationServer.translate(key)
		assert_true(not text.is_empty() and text != key, "%s 译出非键名文本（%s）" % [key, text])

func test_all_registered_items_have_icon() -> void:
	assert_true(Mc.packs.load(DIR))
	var ids: Array = Mc.items._defs.keys()
	assert_true(ids.size() >= 80, "物品数 >= 80（实际 %d）" % ids.size())
	var missing: Array[String] = []
	for id: StringName in ids:
		var def: McItemDef = Mc.items.get_def(id)
		if def == null or def.icon == null:
			missing.append(String(id))
	assert_eq(missing.size(), 0, "全部物品 icon 非 null（缺：%s）" % ", ".join(missing))

func test_chest_def_inventory_and_screen() -> void:
	assert_true(Mc.packs.load(DIR))
	var def := Mc.blocks.get_def(&"minecraft:chest")
	assert_not_null(def, "箱子方块已注册")
	assert_eq(def.inventory_size, 27, "箱子 inventory_size 27")
	assert_eq(def.screen, &"chest", "箱子 screen chest")
