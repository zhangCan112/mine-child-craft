extends GutTest

const DIR := "res://packs/vanilla"

const _PAUSE_KEYS: Array[String] = [
	"menu.gameMenu", "menu.returnToGame", "menu.options", "menu.saveAndQuit",
	"options.guiScale", "options.guiScale.auto", "options.resolution", "options.volumeMaster",
	"options.volumeMusic", "options.volumeSfx", "options.volumeVoice",
	"options.viewDistance", "options.skin", "options.touchClassicTap", "gui.done",
	"death.title", "death.respawn", "death.quit", "death.score",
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
