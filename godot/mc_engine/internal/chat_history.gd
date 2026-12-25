extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static var _lines: Array = []
static var _inputs: Array = []

static func push_line(text: String, ok: bool) -> void:
	_lines.append({"text": text, "ok": ok})
	var cap := _cap()
	while _lines.size() > cap:
		_lines.pop_front()

static func lines() -> Array:
	return _lines.duplicate(true)

static func clear() -> void:
	_lines.clear()
	_inputs.clear()

static func push_input(text: String) -> void:
	if text.strip_edges() == "":
		return
	if not _inputs.is_empty() and String(_inputs[_inputs.size() - 1]) == text:
		return
	_inputs.append(text)
	var cap := _cap()
	while _inputs.size() > cap:
		_inputs.pop_front()

static func input_count() -> int:
	return _inputs.size()

static func input_at(cursor: int) -> String:
	if cursor < 0 or cursor >= _inputs.size():
		return ""
	return String(_inputs[_inputs.size() - 1 - cursor])

static func _cap() -> int:
	return maxi(int(_Rule.value(&"chat_history_max")), 1)
