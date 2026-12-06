## hud_hunger.gd — internal
## 职责：常驻组件 `hunger`——快捷栏上右半 10 腿三态（满 / 半 / 底图），右起（i = 0 最右，x = 宽/2+91−9−8i、
##   y = 高−39）；判据与 health 同构；订 player.stats_changed，零轮询
## interface: bind(player) · tex_container / tex_full / tex_half（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/hud_layout、McPlayer
## 可测性: headless GUT tests/unit/test_hud_components.gd（③ 15 → 7 满 1 半、第 0 颗最右满）
## 禁止事项: 无 _process / _physics_process；不写贴图路径；不做饱和度视觉（W5–6）
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

# 皮肤覆盖点（food_empty / food_full / food_half.png；null = 不可见格子）
@export var tex_container: Texture2D = null
@export var tex_full: Texture2D = null
@export var tex_half: Texture2D = null
# Bedrock 触屏几何（票 W10-02）：真 = 腿行贴放大快捷栏上方 y − 13（右止快捷栏右边）
@export var touch_layout := false

var _player = null
var _cells: Array[TextureRect] = []


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in range(10):  # t3:allow 10 腿（规格 §6.1 结构常量）
		var cell := TextureRect.new()
		add_child(cell)
		_cells.append(cell)
	get_viewport().size_changed.connect(_layout)
	_layout()


func bind(player) -> void:
	_player = player
	if player == null:
		return
	player.stats_changed.connect(_refresh)
	_refresh()


func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	for i in range(_cells.size()):
		var r := _Layout.touch_food_rect(c, i) if touch_layout else _Layout.food_rect(c, i)
		_cells[i].position = r.position
		_cells[i].size = r.size


func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var v := float(_player.hunger)
	for i in range(_cells.size()):
		var t := tex_container
		if v >= float(2 * (i + 1)):
			t = tex_full
		elif v == float(2 * i + 1):
			t = tex_half
		_cells[i].texture = t
	_layout()
