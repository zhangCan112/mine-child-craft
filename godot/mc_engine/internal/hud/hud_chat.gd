extends Control

const _Engine := preload("res://mc_engine/internal/command_engine.gd")

const _MAX_LOG_LINES := 20

var screen_id: StringName = &"chat"

var _chat_sub: int = -1

@onready var _log: VBoxContainer = $Log
@onready var _input: LineEdit = $Input

func _ready() -> void:
	_chat_sub = Mc.events.on(&"chat_command", _on_chat_command)
	_input.text_submitted.connect(_on_text_submitted)
	var send_btn := get_node_or_null("BtnSend") as Button
	if send_btn != null:
		send_btn.pressed.connect(func() -> void: _on_text_submitted(_input.text))
	var close_btn := get_node_or_null("BtnClose") as Button
	if close_btn != null:
		close_btn.pressed.connect(func() -> void: Mc.hud.close(self))
	_input.grab_focus()

func _exit_tree() -> void:
	if _chat_sub >= 0 and Mc.events != null:
		Mc.events.off(_chat_sub)
		_chat_sub = -1

func submit(text: String) -> Dictionary:
	var sender = null
	if Mc.game != null:
		sender = Mc.game.player
	var res := _Engine.execute(text, sender)
	if _input != null:
		_input.clear()
	return res

func _on_chat_command(_sender, raw: String, result: Dictionary) -> void:
	var ok_flag := bool(result.get("ok", false))
	var tag := "ok" if ok_flag else "err"
	_add_line("%s %s → %s" % [tag, String(raw), String(result.get("message", ""))])

func _on_text_submitted(text: String) -> void:
	var clean := text.strip_edges()
	_input.clear()
	if clean.is_empty():
		Mc.hud.close(self)
		return
	submit(clean)
	Mc.hud.close(self)

func _add_line(text: String) -> void:
	if _log == null:
		return
	var lbl := Label.new()
	lbl.text = text
	_log.add_child(lbl)
	while _log.get_child_count() > _MAX_LOG_LINES:
		var old: Node = _log.get_child(0)
		_log.remove_child(old)
		old.free()
