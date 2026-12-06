## hud_air.gd — internal
## 职责：常驻组件 `air`——仅 air < rule("air_max_ticks") 时显示，泡数 = ceili(air × 10 / max)
##   （i = 0 最右，与腿同 x、心上一行 y = 高−49）；订 player.stats_changed，零轮询
## interface: bind(player) · tex_bubble（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/{hud_layout, rule_defaults}、McPlayer
## 可测性: headless GUT tests/unit/test_hud_components.gd（④ air_max 300、air 150 → 5 泡 / 300 → 隐藏）
## 禁止事项: 无 _process / _physics_process；不写贴图路径；泡上限 10 经 rule 折算不写死原版值
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

# 皮肤覆盖点（air.png；null = 泡不可见但行仍占位判定）
@export var tex_bubble: Texture2D = null
# Bedrock 触屏几何（票 W10-02）：真 = 气泡行贴放大快捷栏（心行上 10 px）
@export var touch_layout := false

var _player = null
var _bubbles: Array[TextureRect] = []


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in range(10):  # t3:allow 10 泡上限（规格 §6.1 结构常量）
		var bubble := TextureRect.new()
		bubble.texture = tex_bubble
		add_child(bubble)
		_bubbles.append(bubble)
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
	for i in range(_bubbles.size()):
		var r := _Layout.touch_air_rect(c, i) if touch_layout else _Layout.air_rect(c, i)
		_bubbles[i].position = r.position
		_bubbles[i].size = r.size


func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var mx := int(_Rule.value(&"air_max_ticks"))
	var air := int(_player.air)
	visible = air < mx
	var n := 0
	if mx > 0 and air > 0:
		n = ceili(float(air) * float(10) / float(mx))
		if n > _bubbles.size():
			n = _bubbles.size()
	for i in range(_bubbles.size()):
		_bubbles[i].texture = tex_bubble
		_bubbles[i].visible = i < n
	_layout()
