extends Control

const _Settings := preload("res://mc_engine/internal/settings.gd")

var screen_id: StringName = &""
var _armed := false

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
@onready var _volume_music: HSlider = get_node_or_null(^"PanelSettings/VolumeMusic") as HSlider
@onready var _volume_sfx: HSlider = get_node_or_null(^"PanelSettings/VolumeSfx") as HSlider
@onready var _volume_voice: HSlider = get_node_or_null(^"PanelSettings/VolumeVoice") as HSlider
@onready var _view_dist: SpinBox = $PanelSettings/ViewDist
@onready var _skin: OptionButton = $PanelSettings/Skin

var _resolutions: Array[String] = ["1280x720", "1600x900", "1920x1080", "2560x1440"]

func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel_b.visible = false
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
	_setup_bus_slider(_volume_music, $PanelSettings.get_node_or_null(^"LblVolMusic"),
		"options.volumeMusic", _on_volume_music_changed)
	_setup_bus_slider(_volume_sfx, $PanelSettings.get_node_or_null(^"LblVolSfx"),
		"options.volumeSfx", _on_volume_sfx_changed)
	_setup_bus_slider(_volume_voice, $PanelSettings.get_node_or_null(^"LblVolVoice"),
		"options.volumeVoice", _on_volume_voice_changed)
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

func bind(_model) -> void:
	_arm.call_deferred()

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
	_volume.set_value_no_signal(_Settings.volume_master() * 100.0)
	if _volume_music != null:
		_volume_music.set_value_no_signal(_Settings.volume_music() * 100.0)
	if _volume_sfx != null:
		_volume_sfx.set_value_no_signal(_Settings.volume_sfx() * 100.0)
	if _volume_voice != null:
		_volume_voice.set_value_no_signal(_Settings.volume_voice() * 100.0)
	var vd := _Settings.view_distance()
	if vd >= int(_view_dist.min_value) and vd <= int(_view_dist.max_value):
		_view_dist.set_value_no_signal(float(vd))
	_skin.clear()
	if Mc.hud != null:
		var ids: Array = Mc.hud._skin_ids()
		var want := _Settings.skin()
		if want == "":
			want = "bedrock_touch" if Mc.input != null and Mc.input.is_touch else "java_desktop"
		var sel_idx := 0
		for i in range(ids.size()):
			var name_s := String(ids[i])
			_skin.add_item(name_s)
			if name_s == want:
				sel_idx = i
		if ids.size() > 0:
			_skin.select(sel_idx)

func _on_back_to_game() -> void:
	Mc.game.resume()
	Mc.hud.close(self)

func _on_open_settings() -> void:
	_fill_options()
	_panel_a.visible = false
	_panel_b.visible = true

func _on_save_and_quit() -> void:
	Mc.game.resume()
	Mc.game._save_and_quit()

func _on_done() -> void:
	_Settings.save()
	_panel_b.visible = false
	_panel_a.visible = true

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

func _setup_bus_slider(slider: HSlider, label: Node, key: String, handler: Callable) -> void:
	if slider == null:
		return
	if label is Label:
		(label as Label).text = tr(key)
	slider.value_changed.connect(handler)

func _apply_volume(key: String, bus: StringName, v: float) -> void:
	var linear := v / 100.0
	_Settings.set_key(key, linear)
	Mc.audio.set_volume(bus, linear)

func _on_volume_changed(v: float) -> void:
	_apply_volume("volume_master", &"master", v)

func _on_volume_music_changed(v: float) -> void:
	_apply_volume("volume_music", &"music", v)

func _on_volume_sfx_changed(v: float) -> void:
	_apply_volume("volume_sfx", &"sfx", v)

func _on_volume_voice_changed(v: float) -> void:
	_apply_volume("volume_voice", &"voice", v)

func _on_view_distance_changed(v: float) -> void:
	var n := int(v)
	_Settings.set_key("view_distance", n)
	if Mc.game != null:
		Mc.game.set_view_radius(n)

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

func _on_touch_classic_toggled(on: bool) -> void:
	_Settings.set_key("touch_classic_tap", on)
	_Settings.save()

func handle_pause_action() -> void:
	if not _armed:
		return
	if _panel_b.visible:
		_on_done()
	else:
		_on_back_to_game()

func _arm() -> void:
	_armed = true
