## hud_pause.gd — internal
## 职责：屏幕 `pause`（暂停菜单 + 设置页，票 W4-03 契约 2）——面板 A 三按钮（回到游戏 / 设置 /
## 保存并退出），面板 B 五键（GUI scale / 分辨率 / 音量 / 可视距离 / 皮肤 + 完成）；设置即时生效并持久化
## interface: screen_id · bind(null)（无 class_name）；按钮回调 _on_*（用例直调）
## 依赖: internal/settings、Mc（game / hud / audio / world）、DisplayServer / AudioServer（总线读不写）
## 可测性: headless GUT tests/unit/test_pause_settings.gd；桌面 hud_shot.gd --scene=pause / settings
## 禁止事项: 不做 title / death 屏（M1-01 / W11）；不做语言 / FOV / 灵敏度 / 按键设置；
##   不占组件 id（面板 A / B 都在本屏内）；文本一律 tr() 键（W4-04 接中文）
## 详情：根 process_mode = ALWAYS（树暂停时按钮仍可用）；ESC（mc_pause）在设置面板 = 完成、
##   暂停面板 = 回到游戏；保存并退出经 Mc.game._save_and_quit（await 句柄不可挂本屏——关屏即被释放）
##   票 W10-03：TouchClassic（Bedrock pause 皮肤场景新增 CheckButton + tscn 连线；桌面基场景无此
##   节点 → get_node_or_null 跳过）——开 = 经典点按（tap = attack，McInput._classic_tap 读 Settings）
extends Control

const _Settings := preload("res://mc_engine/internal/settings.gd")

var screen_id: StringName = &""
var _armed := false  # 防开屏同帧 ESC 事件二次入栈 / 立即关屏

@onready var _shade: ColorRect = $Shade
@onready var _panel_a: Control = $PanelPause
@onready var _panel_b: Control = $PanelSettings
@onready var _btn_back: Button = $PanelPause/BtnBack
@onready var _btn_settings: Button = $PanelPause/BtnSettings
@onready var _btn_quit: Button = $PanelPause/BtnQuit
@onready var _btn_done: Button = $PanelSettings/BtnDone
@onready var _gui_scale: OptionButton = $PanelSettings/GuiScale
@onready var _resolution: OptionButton = $PanelSettings/Resolution
@onready var _volume: HSlider = $PanelSettings/Volume
@onready var _view_dist: SpinBox = $PanelSettings/ViewDist
@onready var _skin: OptionButton = $PanelSettings/Skin

# 分辨率候选（契约 2；文本在场景条目里，Vector2i 由文本解析，T3 零字面量）
var _resolutions: Array[String] = ["1280x720", "1600x900", "1920x1080", "2560x1440"]


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel_b.visible = false
	# 文本一律 tr() 键（W4-04 接中文；键缺回键本身）
	$PanelPause/Title.text = tr("menu.gameMenu")
	_btn_back.text = tr("menu.returnToGame")
	_btn_settings.text = tr("menu.options")
	_btn_quit.text = tr("menu.saveAndQuit")
	$PanelSettings/TitleS.text = tr("menu.options")
	$PanelSettings/LblScale.text = tr("options.guiScale")
	$PanelSettings/LblRes.text = tr("options.resolution")
	$PanelSettings/LblVol.text = tr("options.volumeMaster")
	$PanelSettings/LblVD.text = tr("options.viewDistance")
	$PanelSettings/LblSkin.text = tr("options.skin")
	_btn_done.text = tr("gui.done")
	# 票 W10-03：TouchClassic 只在 Bedrock pause 皮肤场景存在（桌面基场景缺席 → 跳过）
	var tc: Control = get_node_or_null("PanelSettings/TouchClassic")
	if tc is CheckButton:
		(tc as CheckButton).set_pressed_no_signal(_Settings.touch_classic_tap())
		(tc as CheckButton).text = tr("options.touchClassicTap")
	_btn_back.pressed.connect(_on_back_to_game)
	_btn_settings.pressed.connect(_on_open_settings)
	_btn_quit.pressed.connect(_on_save_and_quit)
	_btn_done.pressed.connect(_on_done)
	_gui_scale.item_selected.connect(_on_gui_scale_selected)
	_resolution.item_selected.connect(_on_resolution_selected)
	_volume.value_changed.connect(_on_volume_changed)
	_view_dist.value_changed.connect(_on_view_distance_changed)
	_skin.item_selected.connect(_on_skin_selected)
	_fill_options()


# McHUD._open_screen 以 bind(model) 建屏；model 恒 null（契约 2）
func bind(_model) -> void:
	_arm.call_deferred()


# 填下拉项（GUI scale 自动 / 1–4；分辨率四档；皮肤 = Mc.hud._skin_ids()）
func _fill_options() -> void:
	_gui_scale.clear()
	_gui_scale.add_item(tr("options.guiScale.auto"))
	for k in range(1, 1 + 4):
		_gui_scale.add_item(str(k))
	_gui_scale.select(maxi(0, _Settings.gui_scale()))
	_resolution.clear()
	for r: String in _resolutions:
		_resolution.add_item(r)
	var cur := _Settings.resolution()
	for i in range(_resolutions.size()):
		if _resolutions[i] == cur:
			_resolution.select(i)
	_volume.set_value_no_signal(_Settings.volume_master() * 100.0)  # t3:allow 100.0 = 滑条 0–100（同上）
	var vd := _Settings.view_distance()
	if vd >= int(_view_dist.min_value) and vd <= int(_view_dist.max_value):
		_view_dist.set_value_no_signal(float(vd))
	_skin.clear()
	if Mc.hud != null:
		for id: Variant in Mc.hud._skin_ids():
			_skin.add_item(String(id))


# ===== 面板 A =====

func _on_back_to_game() -> void:
	Mc.game.resume()
	Mc.hud.close(self)


func _on_open_settings() -> void:
	_fill_options()
	_panel_a.visible = false
	_panel_b.visible = true


# 保存并退出：resume → await end_world(true)（句柄在 Mc.game，本屏被 _on_world_ended 关闭不阻协程）
func _on_save_and_quit() -> void:
	Mc.game.resume()
	Mc.game._save_and_quit()


# ===== 面板 B（设置即时生效） =====

func _on_done() -> void:
	_Settings.save()
	_panel_b.visible = false
	_panel_a.visible = true


# index 0 = 自动（0 = 自动语义）；存盘 + 立即重排（settings.changed 已触发，再显式一次保序）
func _on_gui_scale_selected(index: int) -> void:
	var v := 0 if index <= 0 else index
	_Settings.set_key("gui_scale", v)
	_Settings.save()
	if Mc.hud._root != null:
		Mc.hud._root._layout()


func _on_resolution_selected(index: int) -> void:
	if index < 0 or index >= _resolutions.size():
		return
	var text := _resolutions[index]
	var parts := text.split("x")
	if parts.size() != 2:
		return
	_Settings.set_key("resolution", text)
	_Settings.save()
	DisplayServer.window_set_size(Vector2i(parts[0].to_int(), parts[1].to_int()))


func _on_volume_changed(v: float) -> void:
	var linear := v / 100.0  # t3:allow 100.0 = 音量滑条 0–100 → 线性 0–1 换算（票 W4-03 契约 2）
	_Settings.set_key("volume_master", linear)
	Mc.audio.set_volume(&"master", linear)


func _on_view_distance_changed(v: float) -> void:
	var n := int(v)
	_Settings.set_key("view_distance", n)
	if Mc.game != null and Mc.game.player != null and Mc.world != null:
		Mc.world.stream_around(Mc.game.player.global_position, n)


# sel = OptionButton item_selected(index) 或直接传皮肤 id（StringName / String，用例口径）
func _on_skin_selected(sel: Variant) -> void:
	if Mc.hud == null:
		return
	var ids: Array = Mc.hud._skin_ids()
	var id := &""
	if sel is StringName or sel is String:
		var cand := StringName(String(sel))
		if ids.has(cand):
			id = cand
	else:
		var idx := int(sel)
		if idx >= 0 and idx < ids.size():
			id = ids[idx]
	if id == &"":
		return
	Mc.hud.set_skin(id)
	_Settings.set_key("skin", String(id))
	_Settings.save()


# ===== 触屏经典点按开关（票 W10-03 契约 2；Bedrock pause 皮肤场景连线至此）=====

func _on_touch_classic_toggled(on: bool) -> void:
	_Settings.set_key("touch_classic_tap", on)
	_Settings.save()


# ===== ESC（树暂停时 McInput 不处理输入 → 本屏自收，process ALWAYS） =====

func _input(event: InputEvent) -> void:
	if not _armed or not event.is_action_pressed("mc_pause"):
		return
	get_viewport().set_input_as_handled()
	if _panel_b.visible:
		_on_done()
	else:
		_on_back_to_game()


func _arm() -> void:
	_armed = true
