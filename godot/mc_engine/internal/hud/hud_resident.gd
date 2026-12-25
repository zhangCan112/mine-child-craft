extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

@export var touch_layout := false

var _player = null

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(_layout)
	_build()
	_layout()
	_refresh()

func bind(player) -> void:
	_player = player
	if player == null:
		return
	_wire(player)
	_refresh()

func _build() -> void:
	pass

func _wire(player) -> void:
	player.inventory.changed.connect(_refresh)
	player.stats_changed.connect(_refresh)

func _layout() -> void:
	pass

func _refresh(_p: Variant = null) -> void:
	pass

func _canvas() -> Vector2:
	return get_viewport().get_visible_rect().size

static func _layer(tex: Texture2D, plain: Color) -> Control:
	if tex == null:
		return _tint(plain)
	var tr := TextureRect.new()
	tr.texture = tex
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return tr

static func _tint(col: Color) -> ColorRect:
	var rect := ColorRect.new()
	rect.color = col
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return rect
