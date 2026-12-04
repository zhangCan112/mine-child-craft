## hud_crosshair.gd — internal
## 职责：常驻组件 `crosshair`——15×15 居中（HudLayout.crosshair_rect）；基场景无贴图自绘白十字，
##   皮肤场景覆盖 texture 属性换原版贴图；bind(player) 签名对齐组件契约（无状态，不订阅信号）
## interface: bind(player) · texture（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/hud_layout、get_viewport（子视口画布）
## 可测性: headless GUT tests/unit/test_hud_components.gd（⑦ 静态断言无 _process）
## 禁止事项: 无 _process / _physics_process；不轮询；不写贴图路径（贴图在皮肤场景）
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

# 皮肤覆盖点：null = 自绘白十字（基场景）
@export var texture: Texture2D = null


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(_layout)
	_layout()


func _layout() -> void:
	var r := _Layout.crosshair_rect(get_viewport().get_visible_rect().size)
	position = r.position
	size = r.size
	queue_redraw()


# 皮肤贴图优先；缺省自绘 15×15 白十字（横竖 1 px 条居中）
func _draw() -> void:
	if texture != null:
		draw_texture_rect(texture, Rect2(Vector2.ZERO, size), false)
		return
	var w := size.x
	var h := size.y
	draw_rect(Rect2(w * 0.5 - 0.5, 0, 1.0, h), Color.WHITE)
	draw_rect(Rect2(0, h * 0.5 - 0.5, w, 1.0), Color.WHITE)


func bind(_player) -> void:
	pass  # 无玩家状态；签名对齐组件契约（票 W4-01 契约 4）
