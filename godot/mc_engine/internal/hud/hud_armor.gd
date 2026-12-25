extends "res://mc_engine/internal/hud/hud_resident.gd"

const _EquipCombat := preload("res://mc_engine/internal/equipment_combat.gd")

@export var tex_container: Texture2D = null
@export var tex_full: Texture2D = null
@export var tex_half: Texture2D = null

var _cells: Array[Control] = []
var _defense: float = float(0)
var _laid := false

func _build() -> void:
	var plain := tex_container == null and tex_full == null and tex_half == null
	for i in range(10):
		var cell: Control = ColorRect.new() if plain else TextureRect.new()
		cell.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(cell)
		_cells.append(cell)

func _layout() -> void:
	var c := _canvas()
	for i in range(_cells.size()):
		var r := _Layout.touch_armor_rect(c, i) if touch_layout else _Layout.armor_rect(c, i)
		_cells[i].position = r.position
		_cells[i].size = r.size

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var stats: Dictionary = _EquipCombat.armor_stats(_player.inventory)
	var defense := float(stats.get("defense", 0))
	if _laid and defense == _defense:
		return
	_defense = defense
	_laid = true
	for i in range(_cells.size()):
		var full := _defense >= float(2 * (i + 1))
		var half := (not full) and _defense > float(2 * i)
		var cell := _cells[i]
		if cell is ColorRect:
			var col := Color(0.5, 0.5, 0.5, 0.5)
			if full:
				col = Color(1, 1, 1)
			elif half:
				col = Color(1.0, 1.0, 1.0, 0.5)
			(cell as ColorRect).color = col
		else:
			var tex := tex_container
			if full:
				tex = tex_full
			elif half:
				tex = tex_half
			(cell as TextureRect).texture = tex
