extends "res://mc_engine/internal/hud/hud_resident.gd"

var _bar: ColorRect = null
var _bars: Array[ColorRect] = []
var _tracks: Array[ColorRect] = []
var _ratios: Array[float] = []
var _damage_sub: int = -1

static func damaged_data(item_id: StringName, data: Dictionary) -> bool:
	if item_id == &"" or not Mc.items.has(item_id):
		return false
	var idef := Mc.items.get_def(item_id)
	if idef == null or idef.durability <= 0:
		return false
	return int(data.get("damage", 0)) > 0

static func damaged(stack: McStack) -> bool:
	if stack == null or stack.is_empty():
		return false
	return damaged_data(stack.item_id, stack.data)

static func ratio_data(item_id: StringName, data: Dictionary) -> float:
	if not damaged_data(item_id, data):
		return 1.0
	var idef := Mc.items.get_def(item_id)
	return clampf(1.0 - float(int(data.get("damage", 0))) / float(idef.durability), 0, 1.0)

static func ratio_of(stack: McStack) -> float:
	if stack == null or stack.is_empty():
		return 1.0
	return ratio_data(stack.item_id, stack.data)

static func bar_color(ratio: float) -> Color:
	return Color.from_hsv(clampf(ratio, 0, 1.0) / 3, 1.0, 1.0)

static func bar_size(full: Vector2, ratio: float, snap: bool = false) -> Vector2:
	var w := full.x * clampf(ratio, 0, 1.0)
	if snap:
		w = roundf(w)
	else:
		w = maxf(1.0, w)
	return Vector2(w, full.y)

static func style_bar(track: Control, fill: ColorRect, full: Rect2, ratio: float,
		snap: bool = false, scale: float = 1.0) -> void:
	var pos := full.position * scale
	if track != null:
		track.position = pos
		track.size = full.size * scale
		track.visible = true
	fill.position = pos
	fill.size = bar_size(full.size, ratio, snap) * scale
	fill.color = bar_color(ratio)
	fill.visible = true

func _build() -> void:
	for i in range(_Layout._SLOT_N):
		var track := _tint(Color(0, 0, 0, 1))
		track.visible = false
		add_child(track)
		_tracks.append(track)
		var bar := _tint(Color(0, 0, 0, 0))
		bar.visible = false
		add_child(bar)
		_bars.append(bar)
		_ratios.append(1.0)
	_bar = _bars[0]
	visible = false
	if Mc.events != null:
		_damage_sub = Mc.events.on(&"item_damaged", _on_item_damaged)

func _exit_tree() -> void:
	if _damage_sub >= 0 and Mc.events != null:
		Mc.events.off(_damage_sub)
		_damage_sub = -1

func _on_item_damaged(player, _stack, _damage) -> void:
	if _player == null or not is_instance_valid(_player) or player != _player:
		return
	_refresh()

func _refresh(_p: Variant = null) -> void:
	if _player == null or _player.inventory == null:
		_hide_bars()
		return
	var any_visible := false
	for i in range(_Layout._SLOT_N):
		var st: McStack = _player.inventory.get_slot(i)
		var on := damaged(st)
		_tracks[i].visible = on
		_bars[i].visible = on
		if on:
			any_visible = true
			_ratios[i] = ratio_of(st)
	var sel := clampi(int(_player.selected_slot), 0, _Layout._SLOT_N - 1)
	_bar = _bars[sel]
	visible = any_visible
	if any_visible:
		_layout()

func _hide_bars() -> void:
	visible = false
	for i in range(_tracks.size()):
		_tracks[i].visible = false
		_bars[i].visible = false

func _layout() -> void:
	if _player == null:
		return
	var c := _canvas()
	var sel := clampi(int(_player.selected_slot), 0, _Layout._SLOT_N - 1)
	_bar = _bars[sel]
	for i in range(_bars.size()):
		if not _bars[i].visible:
			continue
		var r := _Layout.touch_durability_rect(c, i) if touch_layout else _Layout.durability_rect(c, i)
		style_bar(_tracks[i], _bars[i], r, _ratios[i])
