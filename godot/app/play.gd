extends Node

var _ev_id := -1
var _ev_start_id := -1
var _ended := false
var _entering := false
var _title: Control = null

@onready var _loading: Control = $Loading
@onready var _ended_label: Label = $EndedLabel

func _ready() -> void:
	for act in [&"inventory", &"pause", &"debug"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(act, empty)
	_ev_id = Mc.events.on(&"world_ended", _on_world_ended)
	_ev_start_id = Mc.events.on(&"world_started", _on_world_started)
	_open_title()

func _enter(opts: Dictionary = {}) -> void:
	if _entering or (Mc.game.player != null and is_instance_valid(Mc.game.player)):
		return
	_entering = true
	_close_title()
	_clear_ended_ui()

	var loading: Control = _loading
	loading.visible = true
	await get_tree().process_frame
	if not is_inside_tree():
		return
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	var radius := int(ProjectSettings.get_setting("mc/world/view_radius_chunks", 6))
	var merged := {"seed": 1, "save_slot": 1}
	merged.merge(opts, true)
	var sig: Signal = Mc.game.start_world(merged)

	loading.start(sig, radius)
	await loading.finished
	_entering = false
	if Mc.game.player == null or not is_instance_valid(Mc.game.player):
		_open_title()

func _on_world_started(_seed: int, _slot: int) -> void:
	_close_title()
	_clear_ended_ui()

func _on_world_ended() -> void:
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
		if _title.has_signal("start_requested"):
			_title.connect("start_requested", _enter)

func _close_title() -> void:
	if _title != null and is_instance_valid(_title):
		Mc.hud.close(_title)
	_title = null

func _clear_ended_ui() -> void:
	_ended = false
	_ended_label.visible = false

func _unhandled_input(event: InputEvent) -> void:
	if not _ended:
		return
	if event.is_action_pressed(&"ui_cancel"):
		get_tree().quit()

func _exit_tree() -> void:
	_close_title()
	if _ev_id >= 0:
		Mc.events.off(_ev_id)
	if _ev_start_id >= 0:
		Mc.events.off(_ev_start_id)

	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		Mc.game.end_world(false)
