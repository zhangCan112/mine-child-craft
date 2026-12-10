extends Control

var screen_id: StringName = &""
var _label: Label = null

func _ready() -> void:
	var panel := Panel.new()
	panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0, 0, 0, 1)
	panel.add_theme_stylebox_override("panel", sb)
	add_child(panel)
	_label = Label.new()
	_label.set_anchors_preset(Control.PRESET_FULL_RECT)
	_label.text = String(screen_id)
	add_child(_label)

func bind(_model) -> void:
	if _label != null:
		_label.text = String(screen_id)

func unbind() -> void:
	pass
