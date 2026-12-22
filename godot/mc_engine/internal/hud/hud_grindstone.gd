extends "res://mc_engine/internal/hud/hud_screen.gd"

const _Anvil := preload("res://mc_engine/internal/anvil_grindstone.gd")

var _screen_pos: Vector3i = Vector3i.ZERO
var _a_inv: McInventory = null
var _b_inv: McInventory = null
var _out_inv: McInventory = null
var _busy_gs: bool = false
var _last_preview: Dictionary = {}
var _settle_queued: bool = false

func _init() -> void:
	screen_id = &"grindstone"

func _extra_view_paths() -> Array[String]:
	return ["InputA", "InputB", "Output"]

func bind(model) -> void:
	_player = model if model is McPlayer else (Mc.game.player if Mc.game != null else null)
	_container = null
	_quick_mode = false
	_clear_drag()
	_settle_queued = false
	_a_inv = McInventory.new(1)
	_b_inv = McInventory.new(1)
	_out_inv = McInventory.new(1)
	_bridge($"InputA", _a_inv, 0, 1)
	_bridge($"InputB", _b_inv, 0, 1)
	_bridge($"Output", _out_inv, 0, 1)
	if _player != null:
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	_a_inv.changed.connect(_on_input_changed)
	_b_inv.changed.connect(_on_input_changed)
	_out_inv.changed.connect(_on_output_changed)
	var btn := get_node_or_null("ApplyBtn") as Button
	if btn != null and not btn.pressed.is_connected(_on_apply_pressed):
		btn.pressed.connect(_on_apply_pressed)
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()
	_refresh_preview()

func unbind() -> void:
	if _settle_queued:
		_settle_taken()
	if _a_inv != null and _a_inv.changed.is_connected(_on_input_changed):
		_a_inv.changed.disconnect(_on_input_changed)
	if _b_inv != null and _b_inv.changed.is_connected(_on_input_changed):
		_b_inv.changed.disconnect(_on_input_changed)
	if _out_inv != null and _out_inv.changed.is_connected(_on_output_changed):
		_out_inv.changed.disconnect(_on_output_changed)
	if _player != null:
		for src: McInventory in [_a_inv, _b_inv]:
			if src == null:
				continue
			var st := src.get_slot(0)
			if not st.is_empty():
				var rem: int = _player.inventory.add(st)
				if rem > 0:
					_drop_at_player(st.with_count(rem), false)
				src.set_slot(0, McStack.new())
	super.unbind()

func _on_input_changed() -> void:
	if _busy_gs:
		return
	_refresh_preview()

func _refresh_preview() -> void:
	var a := _a_inv.get_slot(0) if _a_inv != null else McStack.new()
	var b := _b_inv.get_slot(0) if _b_inv != null else McStack.new()
	if a.is_empty() and not b.is_empty():
		_last_preview = _Anvil.grindstone_preview(b, null)
	else:
		_last_preview = _Anvil.grindstone_preview(a, b)
	var ok := bool(_last_preview.get("ok", false))
	var xp := int(_last_preview.get("xp", 0))
	_busy_gs = true
	if ok and _last_preview.get("result") is McStack:
		_out_inv.set_slot(0, _last_preview["result"] as McStack)
	else:
		_out_inv.set_slot(0, McStack.new())
	_busy_gs = false
	var lbl := get_node_or_null("XpLabel") as Label
	if lbl != null:
		lbl.text = "返还 XP: +%d" % xp if xp > 0 else ""
	var btn := get_node_or_null("ApplyBtn") as Button
	if btn != null:
		btn.disabled = not ok

func _on_output_changed() -> void:
	if _busy_gs:
		return
	if _out_inv.get_slot(0).is_empty() and bool(_last_preview.get("ok", false)):
		_settle_queued = true
		_settle_taken.call_deferred()

func _settle_taken() -> void:
	if not _settle_queued:
		return
	_settle_queued = false
	var xp := int(_last_preview.get("xp", 0))
	_busy_gs = true
	_a_inv.set_slot(0, McStack.new())
	_b_inv.set_slot(0, McStack.new())
	_busy_gs = false
	if xp > 0 and _player != null:
		_player.add_xp(xp)
	_refresh_preview()

func apply_grindstone() -> bool:
	if _player == null or not bool(_last_preview.get("ok", false)):
		return false
	var out: McStack = _last_preview.get("result")
	if out == null or out.is_empty():
		return false
	var xp := int(_last_preview.get("xp", 0))
	_busy_gs = true
	_a_inv.set_slot(0, McStack.new())
	_b_inv.set_slot(0, McStack.new())
	var rem: int = _player.inventory.add(out)
	if rem > 0:
		_drop_at_player(out.with_count(rem), false)
	_busy_gs = false
	if xp > 0:
		_player.add_xp(xp)
	_refresh_preview()
	return true

func _on_apply_pressed() -> void:
	apply_grindstone()
