extends Node

var _ev_id := -1
var _ended := false
var _entering := false

@onready var _loading: Control = $Loading
@onready var _ended_label: Label = $EndedLabel

func _ready() -> void:
	for act in [&"inventory", &"pause", &"debug"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(act, empty)
	_ev_id = Mc.events.on(&"world_ended", _on_world_ended)
	_enter()

func _enter() -> void:
	if _entering or (Mc.game.player != null and is_instance_valid(Mc.game.player)):
		return
	_entering = true
	_clear_ended_ui()

	var loading: Control = _loading
	loading.visible = true
	await get_tree().process_frame
	if not is_inside_tree():
		return
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	var radius := int(ProjectSettings.get_setting("mc/world/view_radius_chunks", 6))
	var sig: Signal = Mc.game.start_world({"seed": 1, "save_slot": 1})

	loading.start(sig, radius)
	await loading.finished
	_entering = false

func _on_world_ended() -> void:
	_ended = true
	_ended_label.visible = true

func _clear_ended_ui() -> void:
	_ended = false
	_ended_label.visible = false

func _unhandled_input(event: InputEvent) -> void:
	if not _ended:
		return
	if event.is_action_pressed(&"ui_accept"):
		_enter()
	elif event.is_action_pressed(&"ui_cancel"):
		get_tree().quit()

func _exit_tree() -> void:
	if _ev_id >= 0:
		Mc.events.off(_ev_id)

	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		Mc.game.end_world(false)
