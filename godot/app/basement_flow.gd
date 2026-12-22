extends Node

const PACK := "res://packs/basement"
const SLOT := 1001
const WORLD_SEED := 1001

var quit_after_close := true

var _play: Node = null
var _active := false
var _busy := false
var _resetting := false
var _closing := false
var _sub_id := -1
var _start_id := -1
var _screens_id := -1
var _screens := 0

func _enter_tree() -> void:
	_sub_id = Mc.events.on(&"world_ended", _on_world_ended)
	_start_id = Mc.events.on(&"world_started", _on_world_started)
	_screens_id = Mc.events.on(&"mc:hud_screens", _on_screens)
	Mc.input.action_pressed.connect(_on_action_pressed)

func _exit_tree() -> void:
	if _sub_id >= 0:
		Mc.events.off(_sub_id)
		_sub_id = -1
	if _start_id >= 0:
		Mc.events.off(_start_id)
		_start_id = -1
	if _screens_id >= 0:
		Mc.events.off(_screens_id)
		_screens_id = -1
	if Mc.input.action_pressed.is_connected(_on_action_pressed):
		Mc.input.action_pressed.disconnect(_on_action_pressed)
	_restore_auto_quit()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST and _active and not _closing:
		request_close()

func setup(play: Node) -> void:
	_play = play

func start_opts() -> Dictionary:
	return {"seed": WORLD_SEED, "save_slot": SLOT, "game_mode": "creative"}

func is_active() -> bool:
	return _active

func is_resetting() -> bool:
	return _resetting

func is_closing() -> bool:
	return _closing and quit_after_close

func begin() -> bool:
	if not Mc.packs.has(&"basement") and not Mc.packs.load(PACK):
		return false
	Mc.events.emit(&"basement:session_begin", [SLOT])
	_active = true
	_busy = true
	get_tree().auto_accept_quit = false
	return true

func abort() -> void:
	_busy = false
	if not _active:
		return
	_active = false
	Mc.events.emit(&"basement:session_end", [])
	_restore_auto_quit()

func reset() -> void:
	if _busy or not _active:
		return
	_busy = true
	_resetting = true
	await Mc.game.end_world(false)
	if not is_inside_tree() or _play == null or not is_instance_valid(_play):
		_resetting = false
		_busy = false
		return
	Mc.save.delete(SLOT)
	_resetting = false
	_play.enter(start_opts())

func request_close() -> void:
	if _closing:
		return
	_closing = true
	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		if Mc.game.is_paused():
			Mc.game.resume()
		await Mc.game.end_world(true)
	_closing = false
	if quit_after_close and is_inside_tree():
		get_tree().quit()

func _on_world_started(_seed: int, _slot: int) -> void:
	_busy = false

func _on_world_ended() -> void:
	_active = false
	_restore_auto_quit()

func _restore_auto_quit() -> void:
	var tree := get_tree()
	if tree != null:
		tree.auto_accept_quit = true

func _on_screens(depth: int) -> void:
	_screens = depth

func _on_action_pressed(name: StringName) -> void:
	if _screens > 0 or not _active or _busy or _resetting:
		return
	if name == &"basement_reset":
		reset()
	elif name == &"basement_home":
		Mc.events.emit(&"basement:home", [])
