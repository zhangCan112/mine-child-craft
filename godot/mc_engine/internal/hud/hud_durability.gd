extends "res://mc_engine/internal/hud/hud_resident.gd"

var _bar: ColorRect = null
var _ratio: float = 1.0
var _damage_sub: int = -1

static func damaged(stack: McStack) -> bool:
	if stack == null or stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	var idef := Mc.items.get_def(stack.item_id)
	if idef == null or idef.durability <= 0:
		return false
	return int(stack.data.get("damage", 0)) > 0

static func ratio_of(stack: McStack) -> float:
	if not damaged(stack):
		return 1.0
	var idef := Mc.items.get_def(stack.item_id)
	return clampf(1.0 - float(int(stack.data.get("damage", 0))) / float(idef.durability), 0, 1.0)

func _build() -> void:
	_bar = _tint(Color(0, 0, 0, 0))
	add_child(_bar)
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
	if _player == null:
		visible = false
		return
	var st: McStack = _player.inventory.get_slot(_player.selected_slot)
	visible = damaged(st)
	if not visible:
		return
	_ratio = ratio_of(st)
	_bar.color = Color8(255, int(float(60) + float(255 - 60) * _ratio), 60)
	_layout()

func _layout() -> void:
	var c := _canvas()
	var slot: int = _player.selected_slot if _player != null else 0
	var r := _Layout.touch_durability_rect(c, slot) if touch_layout else _Layout.durability_rect(c, slot)
	_bar.position = r.position
	_bar.size = Vector2(maxf(1.0, r.size.x * _ratio), r.size.y)
