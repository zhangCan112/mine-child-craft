extends "res://mc_engine/internal/hud/hud_resident.gd"

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var _flash: ColorRect = null
var _fire: ColorRect = null
var _freeze: ColorRect = null
var _hurt_left: int = 0
var _last_health: float = float(20)
var _seen_fire := 0
var _seen_snow := 0
var _seen_freeze := 0
var _seen_hurt := 0
var _seen_flash := 0
var _seen_player = null

func _build() -> void:
	_flash = _full(Color8(255, 16, 16))
	_fire = _full(Color8(255, 60, 8))
	_freeze = _full(Color8(60, 60, 255))
	Mc.clock.tick.connect(_on_tick)

func _full(col: Color) -> ColorRect:
	var rect := _tint(col)
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.visible = false
	add_child(rect)
	return rect

func _wire(player) -> void:
	_last_health = player.health
	player.stats_changed.connect(_on_stats)
	player.respawned.connect(_on_respawned)

func _refresh(_p: Variant = null) -> void:
	_apply()

func _on_stats(pl) -> void:
	var hp := float(pl.health)
	if hp < _last_health:
		_hurt_left = _flash_ticks()
	_last_health = hp
	_apply()

func _on_respawned(pl) -> void:
	_last_health = pl.health
	_hurt_left = 0
	_apply()

func _on_tick(_n: int) -> void:
	if _hurt_left > 0:
		_hurt_left -= 1
	_apply()

func _flash_ticks() -> int:
	return maxi(int(_Rule.value(&"hud_hurt_flash_ticks")), 1)

func _apply() -> void:
	if _player == null or not is_instance_valid(_player):
		_seen_player = null
		_flash.visible = false
		_fire.visible = false
		_freeze.visible = false
		return
	var snow := int(_player._snow_ticks)
	var fire := int(_player._fire_ticks)
	var freeze := int(_Rule.value(&"freeze_ticks")) if snow > 0 else _seen_freeze
	var flash_ticks := _flash_ticks() if _hurt_left > 0 else 1
	if fire == _seen_fire and snow == _seen_snow and freeze == _seen_freeze \
			and _hurt_left == _seen_hurt and flash_ticks == _seen_flash \
			and is_same(_player, _seen_player):
		return
	_seen_fire = fire
	_seen_snow = snow
	_seen_freeze = freeze
	_seen_hurt = _hurt_left
	_seen_flash = flash_ticks
	_seen_player = _player
	_flash.visible = _hurt_left > 0
	_flash.color.a = 0.5 * float(_hurt_left) / float(flash_ticks)
	_fire.visible = fire > 0
	_fire.color.a = 0.5 * 0.5
	_freeze.visible = snow > 0
	_freeze.color.a = 0.5 * (clampf(float(snow) / float(freeze), 0, 1.0) if freeze > 0 else 1.0)
