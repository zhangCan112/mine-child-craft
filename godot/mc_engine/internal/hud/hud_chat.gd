extends Control

signal log_closed

const _Engine := preload("res://mc_engine/internal/command_engine.gd")
const _History := preload("res://mc_engine/internal/chat_history.gd")

const _MAX_LOG_LINES := 20

var screen_id: StringName = &"chat"

var _chat_sub: int = -1
var _cursor: int = -1
var _draft: String = ""

@onready var _log: VBoxContainer = $Log
@onready var _input: LineEdit = $Input

func _ready() -> void:
	_chat_sub = Mc.events.on(&"chat_command", _on_chat_command)
	_input.text_submitted.connect(_on_text_submitted)
	_input.gui_input.connect(_on_input_key)
	var send_btn := get_node_or_null("BtnSend") as Button
	if send_btn != null:
		send_btn.pressed.connect(func() -> void: _on_text_submitted(_input.text))
	var close_btn := get_node_or_null("BtnClose") as Button
	if close_btn != null:
		close_btn.pressed.connect(func() -> void: Mc.hud.close(self))
	for line: Dictionary in _History.lines():
		_add_line(String(line.get("text", "")))
	_input.clear()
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
	var text := "%s %s → %s" % [tag, String(raw), String(result.get("message", ""))]
	_History.push_line(text, ok_flag)
	_add_line(text)

func _on_input_key(ev: InputEvent) -> void:
	if not (ev is InputEventKey) or not (ev as InputEventKey).pressed or (ev as InputEventKey).echo:
		return
	var code := (ev as InputEventKey).keycode
	if code == KEY_UP:
		_browse(1)
	elif code == KEY_DOWN:
		_browse(-1)
	else:
		return
	accept_event()

func _browse(step: int) -> void:
	var n := _History.input_count()
	if n == 0:
		return
	if step > 0:
		if _cursor < 0:
			_draft = _input.text
		_cursor = mini(_cursor + step, n - 1)
	else:
		_cursor = maxi(_cursor + step, -1)
	_input.text = _History.input_at(_cursor) if _cursor >= 0 else _draft
	_input.caret_column = _input.text.length()

func _on_text_submitted(text: String) -> void:
	var clean := text.strip_edges()
	_cursor = -1
	_draft = ""
	if _input != null:
		_input.clear()
	if clean.is_empty():
		Mc.hud.close(self)
		return
	_History.push_input(clean)
	submit(clean)
	log_closed.emit()
	Mc.hud.close(self)

func _add_line(text: String) -> void:
	if _log == null:
		return
	var lbl := Label.new()
	lbl.text = text
	if _input != null:
		lbl.add_theme_font_override("font", _input.get_theme_font("font"))
		lbl.add_theme_font_size_override("font_size", _input.get_theme_font_size("font_size"))
	_log.add_child(lbl)
	while _log.get_child_count() > _MAX_LOG_LINES:
		var old: Node = _log.get_child(0)
		_log.remove_child(old)
		old.free()
