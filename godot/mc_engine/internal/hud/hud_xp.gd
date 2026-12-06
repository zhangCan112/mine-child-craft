## hud_xp.gd — internal
## 职责：常驻组件 `xp`——经验条 182×5 比例 = xp_points / curve[xp_level]（空 / 越界 = 0）+ 等级数字
## interface: bind(player) · tex_background / tex_progress（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/{hud_layout, rule_defaults}、McPlayer、基场景节点 Bg / Fg / Level
## 可测性: headless GUT tests/unit/test_hud_components.gd（⑤ level 3 points 4 → 比例 4/13、数字 "3"）
## 禁止事项: 无 _process / _physics_process；不写贴图路径 / 原版曲线值
## 详情：条 y = 高−32；等级数字条上方居中（绿 + 阴影，LabelSettings 在基场景）；订 stats_changed
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

# 皮肤覆盖点（experience_bar_{background,progress}.png）
@export var tex_background: Texture2D = null
@export var tex_progress: Texture2D = null
# Bedrock 触屏几何（票 W10-02）：真 = 经验条贴放大快捷栏（宽 288、y = hotbar.y − 6）
@export var touch_layout := false

var _player = null

@onready var _bg: TextureRect = $Bg
@onready var _fg: TextureRect = $Fg
@onready var _level: Label = $Level


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg.texture = tex_background
	_fg.texture = tex_progress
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
	var xp := _Layout.touch_xp_rect(c) if touch_layout else _Layout.xp_rect(c)
	_bg.position = xp.position
	_bg.size = xp.size
	_fg.position = xp.position
	var lb := _Layout.touch_xp_label_pos(c) if touch_layout else _Layout.xp_label_pos(c)
	_level.position = lb.position
	_level.size = lb.size


func _refresh(_p: Variant = null) -> void:
	var ratio: float = 0
	if _player != null:
		var curve_v: Variant = _Rule.value(&"xp_level_curve")
		var curve: Array = curve_v if curve_v is Array else []
		if _player.xp_level < curve.size():
			var need := float(curve[_player.xp_level])
			if need > 0:
				ratio = float(_player.xp_points) / need
		_level.text = str(_player.xp_level)
	# 进度条按比例裁宽（底图整条、进度贴左端）
	_fg.size = Vector2(_bg.size.x * ratio, _bg.size.y)
