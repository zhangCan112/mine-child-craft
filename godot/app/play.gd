extends Node

const _Basement := preload("res://app/basement_flow.gd")

var quit_after_close := true

var _ev_id := -1
var _ev_start_id := -1
var _ev_settled_id := -1
var _ended := false
var _entering := false
var _spawn_settled := false
var _closing := false
var _title: Control = null
var _basement: Node = null

@onready var _loading: Control = $Loading
@onready var _ended_label: Label = $EndedLabel

func _ready() -> void:
	for act in [&"inventory", &"pause", &"debug"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(act, empty)
	_ev_id = Mc.events.on(&"world_ended", _on_world_ended)
	_ev_start_id = Mc.events.on(&"world_started", _on_world_started)
	_ev_settled_id = Mc.events.on(&"basement:spawn_settled", _on_spawn_settled)
	_basement = _Basement.new()
	_basement.name = "BasementFlow"
	add_child(_basement)
	_basement.setup(self)
	_open_title()

func enter(opts: Dictionary = {}) -> void:
	if _entering or (Mc.game.player != null and is_instance_valid(Mc.game.player)):
		return
	_entering = true
	_close_title()
	_clear_ended_ui()
	get_tree().auto_accept_quit = false
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	var basement := int(opts.get("save_slot", -1)) == _Basement.SLOT
	if basement and not _basement.begin():
		_basement.abort()
		_entering = false
		_open_title()
		return
	var loading: Control = _loading
	loading.visible = true
	await get_tree().process_frame
	if not is_inside_tree():
		return
	var radius := int(ProjectSettings.get_setting("mc/world/view_radius_chunks", 6))
	var merged := {"seed": 1, "save_slot": 1}
	merged.merge(opts, true)
	_spawn_settled = false
	var sig: Signal = Mc.game.start_world(merged)
	var result := {"done": false}
	sig.connect(func(_ok: bool) -> void:
		result["done"] = true)

	loading.start(sig, radius, -1, basement)
	await loading.finished
	if not result["done"] and (Mc.game.player == null or not is_instance_valid(Mc.game.player)):
		await sig
	_entering = false
	if Mc.game.player == null or not is_instance_valid(Mc.game.player):
		loading.visible = false
		if _basement.is_active():
			_basement.abort()
		_restore_auto_quit()
		_open_title()
		return
	if not basement:
		return
	for i in range(600):
		if _spawn_settled or not _basement.is_active() or not is_inside_tree():
			break
		await get_tree().process_frame
	loading.visible = false

func request_close() -> void:
	if _closing or _basement.is_active():
		return
	_closing = true
	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		if Mc.game.is_paused():
			Mc.game.resume()
		await Mc.game.end_world(true)
	_closing = false
	if quit_after_close and is_inside_tree():
		get_tree().quit()

func _on_spawn_settled() -> void:
	_spawn_settled = true

func _on_world_started(_seed: int, _slot: int) -> void:
	_close_title()
	_clear_ended_ui()

func _on_world_ended() -> void:
	_restore_auto_quit()
	if _basement.is_resetting() or _basement.is_closing():
		return
	_ended = true
	_ended_label.visible = false
	_open_title()

func _open_title() -> void:
	if _title != null and is_instance_valid(_title):
		return
	if not Mc.packs.has(&"vanilla"):
		_loading.visible = true
		await get_tree().process_frame
		if not is_inside_tree():
			return
		Mc.packs.load("res://packs/vanilla")
		_loading.visible = false
	if _title != null and is_instance_valid(_title):
		return
	var base: Control = (load("res://mc_engine/public/hud/title_base.tscn")
		as PackedScene).instantiate()
	_title = Mc.hud.open(base, true)
	if _title != null and _title.has_method("bind"):
		_title.bind(null)
		_add_basement_button()
		if _title.has_signal("start_requested"):
			_title.connect("start_requested", enter)

func _close_title() -> void:
	if _title != null and is_instance_valid(_title):
		Mc.hud.close(_title)
	_title = null

func _add_basement_button() -> void:
	var panel := _title.get_node_or_null("PanelMain") as Control
	var ref := _title.get_node_or_null("PanelMain/BtnImport") as Button
	if panel == null or ref == null:
		return
	var list := panel.get_node_or_null("SlotList") as Control
	var btn := Button.new()
	btn.name = "BtnBasement"
	btn.text = "建造模式"
	var font: Font = ref.get_theme_font("font") if ref.has_theme_font_override("font") else null
	if font == null or not _has_glyphs(font, btn.text):
		var fallback := ref.get_theme_default_font()
		if fallback != null and _has_glyphs(fallback, btn.text):
			font = fallback
		else:
			btn.text = "Build Mode"
			font = ref.get_theme_font("font")
	btn.add_theme_font_override("font", font)
	btn.add_theme_font_size_override("font_size", ref.get_theme_font_size("font_size"))
	btn.anchor_left = 0.5
	btn.anchor_top = 0.5
	btn.anchor_right = 0.5
	btn.anchor_bottom = 0.5
	btn.pressed.connect(_on_basement_pressed)
	panel.add_child(btn)
	var canvas_h := _title.get_viewport_rect().size.y
	if canvas_h <= 0.0:
		canvas_h = 240.0
	var ref_h := ref.offset_bottom - ref.offset_top
	var h := maxf(40.0 if ref_h >= 40.0 else 20.0, btn.get_combined_minimum_size().y)
	if ref.offset_bottom + 4.0 + h <= canvas_h * 0.5:
		btn.offset_left = ref.offset_left
		btn.offset_right = ref.offset_right
		btn.offset_top = ref.offset_bottom + 4.0
	else:
		if list != null:
			list.offset_bottom -= h + 4.0
			btn.offset_left = list.offset_left
			btn.offset_right = list.offset_right
		btn.offset_top = list.offset_bottom + 4.0 if list != null else ref.offset_bottom - 24.0
	btn.offset_bottom = btn.offset_top + h

func _has_glyphs(font: Font, text: String) -> bool:
	for i in range(text.length()):
		if not font.has_char(text.unicode_at(i)):
			return false
	return true

func _on_basement_pressed() -> void:
	enter(_basement.start_opts())

func _clear_ended_ui() -> void:
	_ended = false
	_ended_label.visible = false

func _unhandled_input(event: InputEvent) -> void:
	if not _ended:
		return
	if event.is_action_pressed(&"ui_cancel"):
		get_tree().quit()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		request_close()

func _restore_auto_quit() -> void:
	var tree := get_tree()
	if tree != null:
		tree.auto_accept_quit = true

func _exit_tree() -> void:
	_close_title()
	_restore_auto_quit()
	if _ev_id >= 0:
		Mc.events.off(_ev_id)
	if _ev_start_id >= 0:
		Mc.events.off(_ev_start_id)
	if _ev_settled_id >= 0:
		Mc.events.off(_ev_settled_id)

	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		Mc.game.end_world(false)
