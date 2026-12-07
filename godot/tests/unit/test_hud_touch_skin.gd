## test_hud_touch_skin.gd — test
## 职责：票 W10-02 验收 2 GUT —— vanilla + 真实世界：bedrock_touch 皮肤热重建 / 控件几何（≥ 48 px ⊆ 安全区）/
##   切回 java_desktop / 屏中切皮肤栈不变 / is_touch 自动选皮 / vanilla_pack 零反射
## interface: test_*（GUT）；before_all 起 vanilla 世界（桌面 → java_desktop），after_each 回桌面皮肤
## 依赖: Mc 门面、packs/vanilla（两皮肤）、internal/{hud_layout, settings}
## 可测性: headless GUT（godot-headless.test.js 包装）；只断几何 / 状态不抓图
## 禁止事项：不 headless 抓图；不释放 GrabbedItemStackView；不 load packs/trial
extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _RESIDENT_IDS: Array[StringName] = [
	&"crosshair", &"hotbar", &"xp", &"health", &"hunger", &"air", &"item_name", &"held_item",
]

var _player: McPlayer = null


func before_all() -> void:
	_Settings.set_key("skin", "")
	for a: StringName in [&"inventory", &"pause"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(a, empty)  # app/play.gd 才登记的 HUD 动作：这里补上让按钮信号可发
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	# 票 R1-04 ⑯：前序套件的替身玩家被打死（test_goals_combat 苦力怕 / 末影人等）⇒ 引擎开死亡屏入 HUD 栈且无人关 ⇒
	# 本套件「切皮肤后栈不变 / 关屏」读到 3 张残留 death 屏——开局前自带清栈 + 解阻断
	Mc.hud._close_all()
	await _start()


func after_all() -> void:
	await _end()
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	# 票 R1-03：autoload 级共享状态归零（Settings / 钩子表 / 触控态 / 实体缓存）
	_WorldReset.reset_all(self)


func after_each() -> void:
	Mc.hud.set_skin(&"java_desktop")


func _start() -> void:
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")


func _end() -> void:
	if Mc.game.player == null or not is_instance_valid(Mc.game.player):
		return
	await Mc.game.end_world(false)
	_player = null


func _canvas() -> Vector2:
	return Mc.hud._viewport.size


func _rect(ctrl: Control) -> Rect2:
	return Rect2(ctrl.global_position, ctrl.size)


func _assert_button(ctrl: Control, label: String, c: Vector2) -> void:
	var r := _rect(ctrl)
	assert_true(r.size.x >= 48.0 and r.size.y >= 48.0, "%s ≥ 48×48（实际 %s）" % [label, str(r.size)])
	assert_true(_Layout.in_safe(r, c), "%s ⊆ 安全区（%s，画布 %s）" % [label, str(r), str(c)])


# ① set_skin(bedrock_touch) → 当前皮肤、8 常驻根 = bedrock_touch/、_residents 含 touch_controls、_touch_mode 真
func test_bedrock_skin_residents() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	assert_eq(Mc.hud._current_skin, &"bedrock_touch", "当前皮肤 bedrock_touch")
	for id: StringName in _RESIDENT_IDS:
		var node: Control = Mc.hud._residents.get(id)
		assert_not_null(node, "%s 常驻已建" % id)
		if node != null:
			assert_true(node.scene_file_path.begins_with("res://packs/vanilla/hud/bedrock_touch/"),
				"%s 根 = bedrock_touch/（实际 %s）" % [id, node.scene_file_path])
	assert_true(Mc.hud._residents.has(&"touch_controls"), "touch_controls 常驻已挂")
	assert_true(Mc.input._touch_mode, "McInput 触控模式开")
	assert_false(Mc.hud._stack.has(Mc.hud._residents[&"touch_controls"]), "控件不在屏幕栈")
	assert_eq(Mc.hud._root.get_child(0).name, &"HeldItem", "held_item 仍在 hud_root 最底")
	# 旧节点不残留（改名 + queue_free 后一帧释放）
	await get_tree().process_frame
	var n_hb := 0
	for ch in Mc.hud._viewport.get_children():
		if String(ch.name).begins_with("Hotbar"):
			n_hb += 1
	assert_eq(n_hb, 1, "热重建后 Hotbar 只剩 1 份")


# ② 5 控件 rect ≥ 48×48 且 ⊆ 安全区；hotbar 槽 32 px；crosshair 不可见；热区已注册到 Mc.input
func test_touch_controls_geometry() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	var c := _canvas()
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	assert_not_null(tc, "touch_controls 在")
	if tc == null:
		return
	for which: String in ["Dpad/Up", "Dpad/Down", "Dpad/Left", "Dpad/Right", "Jump", "Sneak", "Inv", "Pause"]:
		_assert_button(tc.get_node(which), which, c)
	var dpad := _rect(tc.get_node("Dpad"))
	assert_eq(dpad.size, Vector2(96, 96), "D-pad 96×96")
	assert_true(_Layout.in_safe(dpad, c), "D-pad ⊆ 安全区")
	# 互不重叠
	var names := ["Jump", "Sneak", "Inv", "Pause", "Dpad"]
	for i in range(names.size()):
		for j in range(i + 1, names.size()):
			assert_false(_rect(tc.get_node(names[i])).intersects(_rect(tc.get_node(names[j]))),
				"%s 与 %s 不重叠" % [names[i], names[j]])
	var hotbar: Control = Mc.hud._residents[&"hotbar"]
	var slots: Array = hotbar.get("_slots")
	assert_eq(slots.size(), 9, "9 槽热区")
	assert_eq(slots[0].size, Vector2(32, 32), "槽 32 px")
	var hb := _Layout.touch_hotbar_rect(c)
	assert_almost_eq((hotbar.get("_panel") as Control).position.y, hb.position.y, 0.01, "快捷栏底贴安全区")
	var crosshair: Control = Mc.hud._residents[&"crosshair"]
	assert_false(crosshair.visible, "Bedrock 默认无准星")
	var rects: Dictionary = Mc.input._touch_rects
	for k: StringName in [&"dpad", &"jump", &"sneak", &"inv", &"pause", &"hotbar"]:
		assert_true(rects.has(k), "热区 %s 已注册" % k)
	assert_eq(rects.get(&"jump"), _Layout.touch_button_rect(c, &"jump"), "jump 热区 = hud_layout 矩形")


# ③ 切回 java_desktop → 控件卸载、_touch_mode 假、常驻根 = java_desktop/、crosshair 可见
func test_switch_back_desktop() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	Mc.hud.set_skin(&"java_desktop")
	assert_eq(Mc.hud._current_skin, &"java_desktop", "当前皮肤 java_desktop")
	assert_false(Mc.hud._residents.has(&"touch_controls"), "touch_controls 已卸")
	assert_false(Mc.input._touch_mode, "触控模式关")
	for id: StringName in [&"crosshair", &"hotbar", &"xp", &"health", &"hunger", &"air", &"item_name"]:
		var node: Control = Mc.hud._residents.get(id)
		assert_not_null(node, "%s 常驻已建" % id)
		if node != null:
			assert_true(node.scene_file_path.begins_with("res://packs/vanilla/hud/java_desktop/"),
				"%s 根 = java_desktop/（实际 %s）" % [id, node.scene_file_path])
	assert_true((Mc.hud._residents[&"crosshair"] as Control).visible, "crosshair 可见")
	await get_tree().process_frame
	assert_false(Mc.input._touch_rects.has(&"jump"), "卸载后 jump 热区已清")
	var hotbar: Control = Mc.hud._residents[&"hotbar"]
	assert_almost_eq((hotbar.get("_panel") as Control).position.y, _Layout.hotbar_rect(_canvas()).position.y, 0.01,
		"java 快捷栏回贴屏底")


# ④ 开 inventory 屏中切皮肤 → 栈不变 → 关屏 → 再开 = 新皮肤根（bedrock 无 inventory 场景 → 引擎基场景，非 java）
func test_switch_while_screen_open() -> void:
	var first: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_not_null(first, "开屏")
	assert_true(first.scene_file_path.contains("java_desktop/inventory"), "前置：java 物品栏根")
	Mc.hud.set_skin(&"bedrock_touch")
	assert_eq(Mc.hud._stack.size(), 1, "切皮肤后栈不变")
	assert_eq(Mc.hud._stack.back(), first, "栈顶仍是原屏")
	assert_true(Mc.hud._blocked, "屏仍阻断输入")
	Mc.hud.close(first)
	assert_eq(Mc.hud._stack.size(), 0, "关屏")
	var second: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_not_null(second, "再开")
	# 票 W10-03：bedrock_touch 现有自己的 inventory 皮肤场景（全屏布局）
	assert_true(second.scene_file_path.begins_with("res://packs/vanilla/hud/bedrock_touch/inventory.tscn"),
		"再开 = bedrock_touch/inventory（%s）" % second.scene_file_path)
	Mc.hud.close(second)
	assert_false(Mc.hud._blocked, "阻断解除")


# ⑤ is_touch 自动选皮：_Settings 无皮肤 + 开局 → is_touch 真 = bedrock_touch、假 = java_desktop
func test_auto_select_by_is_touch() -> void:
	await _end()
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	Mc.input.set("_is_touch", true)
	await _start()
	assert_eq(Mc.hud._current_skin, &"bedrock_touch", "is_touch 真 → 自动 bedrock_touch")
	assert_true(Mc.hud._residents.has(&"touch_controls"), "触控控件随自动选皮挂上")
	await _end()
	Mc.hud.set_skin(&"mc_bare")
	Mc.input.set("_is_touch", false)
	await _start()
	assert_eq(Mc.hud._current_skin, &"java_desktop", "is_touch 假 → 自动 java_desktop")
	assert_false(Mc.hud._residents.has(&"touch_controls"), "桌面无触控控件")
	# 设置页显式皮肤键（W10-03 设置页写）为空才自动选
	_Settings.set_key("skin", "bedrock_touch")
	assert_eq(String(_Settings.skin()), "bedrock_touch", "设置皮肤键可写")
	_Settings.set_key("skin", "")


# ⑥ vanilla_pack.gd 零 get("_（反射消）；皮肤场景不挂脚本不引 addons；rule 6 键落 vanilla 值
func test_no_reflection_and_scene_rules() -> void:
	var src := FileAccess.get_file_as_string("res://packs/vanilla/vanilla_pack.gd")
	assert_false(src.contains("get(\"_"), "vanilla_pack.gd 零 get(\"_")
	assert_true(src.contains("bedrock_touch/skin.tres"), "bedrock_touch 皮肤已登记")
	for f: String in ["hotbar", "health", "hunger", "air", "xp", "item_name", "crosshair", "held_item", "touch_controls"]:
		var txt := FileAccess.get_file_as_string("res://packs/vanilla/hud/bedrock_touch/%s.tscn" % f)
		assert_false(txt.contains("type=\"Script\""), "%s.tscn 无脚本" % f)
		assert_false(txt.contains("addons/"), "%s.tscn 不引 addons" % f)
		assert_true(txt.contains("mc_engine/public/hud/"), "%s.tscn 继承引擎基场景" % f)
	var rules: Dictionary = (load("res://packs/vanilla/rules/rules.json") as JSON).data
	assert_eq(int(rules.get("tap_ticks", -1)), 6, "tap_ticks 6")
	assert_eq(int(rules.get("hold_ticks", -1)), 8, "hold_ticks 8")
	assert_eq(int(rules.get("tap_dist", -1)), 10, "tap_dist 10")
	assert_eq(int(rules.get("double_tap_ticks", -1)), 10, "double_tap_ticks 10")
	assert_almost_eq(float(rules.get("touch_look_sens", -1.0)), 1.0, 0.001, "touch_look_sens 1.0")
	assert_false(bool(rules.get("touch_classic_tap", true)), "touch_classic_tap false")
