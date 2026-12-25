extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _History := preload("res://mc_engine/internal/chat_history.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _OVERLAY_LINES := 8
const _FADE_TICKS := 20

var _font: Font = null
var _left: int = 0
var _ev: int = -1
var _box: VBoxContainer = null

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box = VBoxContainer.new()
	_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box.add_theme_constant_override("separation", 0)
	add_child(_box)
	_ev = Mc.events.on(&"world_ended", _finish)
	Mc.clock.tick.connect(_on_tick)
	_left = maxi(int(_Rule.value(&"chat_log_ticks")), 1)
	get_viewport().size_changed.connect(_layout)
	_layout()

func setup(font: Font) -> void:
	_font = font
	for child: Node in _box.get_children():
		child.free()
	for line: Dictionary in _History.lines():
		var lbl := Label.new()
		lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		lbl.text = String(line.get("text", ""))
		if _font != null:
			lbl.add_theme_font_override("font", _font)
			lbl.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 1))
			lbl.add_theme_constant_override("shadow_offset_x", 1)
			lbl.add_theme_constant_override("shadow_offset_y", 1)
		_box.add_child(lbl)
	while _box.get_child_count() > _OVERLAY_LINES:
		var old: Node = _box.get_child(0)
		_box.remove_child(old)
		old.free()
	_layout()

func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var r := _Layout.chat_log_rect(c)
	_box.position = r.position
	_box.size = r.size

func _on_tick(_n: int) -> void:
	if _left <= 0:
		return
	_left -= 1
	modulate.a = clampf(float(_left) / float(_FADE_TICKS), 0, 1.0)
	if _left <= 0:
		_finish()

func _finish() -> void:
	_left = 0
	queue_free()

func _exit_tree() -> void:
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_tick):
		Mc.clock.tick.disconnect(_on_tick)
	if _ev >= 0 and Mc.events != null:
		Mc.events.off(_ev)
		_ev = -1
