## hud_health.gd — internal
## 职责：常驻组件 `health`——快捷栏上左半 10 心三态（满 / 半 / 底图）：满 ⇔ health ≥ 2(i+1)、
##   半 ⇔ health == 2i+1（i = 0 最左，行 y = 高−39）；订 player.stats_changed，零轮询
## interface: bind(player) · tex_container / tex_full / tex_half（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/hud_layout、McPlayer
## 可测性: headless GUT tests/unit/test_hud_components.gd（② 17 → 8 满 1 半 / 20 → 10 满 / 0 → 10 底图）
## 禁止事项: 无 _process / _physics_process；不写贴图路径；不做盔甲 / 效果行（M4）
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

# 皮肤覆盖点（heart/{container,full,half}.png；null = 不可见格子）
@export var tex_container: Texture2D = null
@export var tex_full: Texture2D = null
@export var tex_half: Texture2D = null
# Bedrock 触屏几何（票 W10-02）：真 = 心行贴放大快捷栏上方 y − 13
@export var touch_layout := false

var _player = null
var _cells: Array[TextureRect] = []


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in range(10):  # t3:allow 10 心（规格 §6.1 结构常量）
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
		var r := _Layout.touch_heart_rect(c, i) if touch_layout else _Layout.heart_rect(c, i)
		_cells[i].position = r.position
		_cells[i].size = r.size


func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var v: float = _player.health
	for i in range(_cells.size()):
		var t := tex_container
		if v >= float(2 * (i + 1)):
			t = tex_full
		elif v == float(2 * i + 1):
			t = tex_half
		_cells[i].texture = t
	_layout()
