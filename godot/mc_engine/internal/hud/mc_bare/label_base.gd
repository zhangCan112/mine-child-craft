## label_base.gd — internal
## 职责：mc_bare 通用标签屏（零包回落）——bind(model) 把 screen_id 写进黑底 Label（票 W3-03 契约 7）
## interface: screen_id · bind(model) · unbind()（无 class_name）
## 依赖: 无（Control 自绘，无贴图 / 无原版 id——T3）
## 可测性: headless 实例化（tests/unit/test_container.gd 零包用例）
## 禁止事项: 不含贴图路径 / 数值字面量；不做布局 / 组件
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


# 屏幕契约：_open_screen 实例化入树后调；把 screen_id 写进 Label
func bind(_model) -> void:
	if _label != null:
		_label.text = String(screen_id)


# 关屏回收占位（McHUD.close 先 unbind 再 queue_free）
func unbind() -> void:
	pass
