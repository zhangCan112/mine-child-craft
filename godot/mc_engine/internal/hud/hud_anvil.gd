extends "res://mc_engine/internal/hud/hud_screen.gd"

const _Anvil := preload("res://mc_engine/internal/anvil_grindstone.gd")
const _XpUtil := preload("res://mc_engine/internal/xp_util.gd")

var _screen_pos: Vector3i = Vector3i.ZERO
var _left_inv: McInventory = null
var _right_inv: McInventory = null
var _out_inv: McInventory = null
var _busy_anv: bool = false
var _pending: bool = false
var _last_preview: Dictionary = {}

func _init() -> void:
	screen_id = &"anvil"

func _extra_view_paths() -> Array[String]:
	return ["Left", "Right", "Output"]

func bind(model) -> void:
	_player = model if model is McPlayer else (Mc.game.player if Mc.game != null else null)
	_container = null
	_quick_mode = false
	_pending = false
	_clear_drag()
	_left_inv = McInventory.new(1)
	_right_inv = McInventory.new(1)
	_out_inv = McInventory.new(1)
	_bridge($"Left", _left_inv, 0, 1)
	_bridge($"Right", _right_inv, 0, 1)
	_bridge($"Output", _out_inv, 0, 1)
	if _player != null:
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	_left_inv.changed.connect(_on_input_changed)
	_right_inv.changed.connect(_on_input_changed)
	_out_inv.changed.connect(_on_output_changed)
	var ne := get_node_or_null("NameEdit") as LineEdit
	if ne != null and not ne.text_changed.is_connected(_on_name_changed):
		ne.text_changed.connect(_on_name_changed)
	var btn := get_node_or_null("ApplyBtn") as Button
	if btn != null and not btn.pressed.is_connected(_on_apply_pressed):
		btn.pressed.connect(_on_apply_pressed)
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()
	_refresh_preview()

func unbind() -> void:
	if _pending:
		_settle_consumed()
	if _left_inv != null and _left_inv.changed.is_connected(_on_input_changed):
		_left_inv.changed.disconnect(_on_input_changed)
	if _right_inv != null and _right_inv.changed.is_connected(_on_input_changed):
		_right_inv.changed.disconnect(_on_input_changed)
	if _out_inv != null and _out_inv.changed.is_connected(_on_output_changed):
		_out_inv.changed.disconnect(_on_output_changed)
	if _player != null:
		for src: McInventory in [_left_inv, _right_inv]:
			if src == null:
				continue
			var st := src.get_slot(0)
			if not st.is_empty():
				var rem: int = _player.inventory.add(st)
				if rem > 0:
					_drop_at_player(st.with_count(rem), false)
				src.set_slot(0, McStack.new())
	super.unbind()

func _rename_text() -> String:
	var ne := get_node_or_null("NameEdit") as LineEdit
	return ne.text.strip_edges() if ne != null else ""

func _on_input_changed() -> void:
	if _busy_anv or _pending:
		return
	_refresh_preview()

func _on_name_changed(_t: String) -> void:
	if _busy_anv or _pending:
		return
	_refresh_preview()

func _refresh_preview() -> void:
	if _pending:
		return
	var left := _left_inv.get_slot(0) if _left_inv != null else McStack.new()
	var right := _right_inv.get_slot(0) if _right_inv != null else McStack.new()
	_last_preview = _Anvil.anvil_preview(left, right, _rename_text())
	var ok := bool(_last_preview.get("ok", false))
	var cost := int(_last_preview.get("cost", 0))
	var too_exp := bool(_last_preview.get("too_expensive", false))
	var afford: bool = _player != null and int(_player.xp_level) >= cost
	_busy_anv = true
	if ok and afford and _last_preview.get("result") is McStack:
		_out_inv.set_slot(0, _last_preview["result"] as McStack)
	else:
		_out_inv.set_slot(0, McStack.new())
	_busy_anv = false
	var lbl := get_node_or_null("CostLabel") as Label
	if lbl != null:
		if too_exp:
			lbl.text = "过于昂贵 (%d)" % cost
		elif cost > 0:
			lbl.text = "花费: %d 级" % cost
		else:
			lbl.text = ""
	var btn := get_node_or_null("ApplyBtn") as Button
	if btn != null:
		btn.disabled = not (ok and afford)

func _on_output_changed() -> void:
	if _busy_anv or _pending:
		return
	if _out_inv.get_slot(0).is_empty() and bool(_last_preview.get("ok", false)):
		_pending = true
		if not _pay_cost(int(_last_preview.get("cost", 0)), _last_preview.get("result") as McStack):
			_pending = false
			_refresh_preview()
			return
		_settle_consumed.call_deferred()

func _pay_cost(cost: int, out: McStack) -> bool:
	if _player == null or out == null:
		return false
	if _XpUtil.spend_levels(_player, cost):
		return true
	var grabbed := GrabbedItemStackView.get_instance()
	if grabbed != null and GrabbedItemStackView.grabbed_stack != null:
		var held := _Mirror.stack_of(GrabbedItemStackView.grabbed_stack)
		if held != null and held.item_id == out.item_id and held.count <= out.count:
			grabbed.update_stack(null)
			_out_inv.set_slot(0, out)
			return false
	_player.inventory.remove(out.item_id, out.count)
	_out_inv.set_slot(0, out)
	return false

func _settle_consumed() -> void:
	if not _pending:
		return
	_pending = false
	var left := _left_inv.get_slot(0)
	var right := _right_inv.get_slot(0)
	var res := _Anvil.anvil_apply(_player, left, right, _rename_text())
	if not bool(res.get("ok", false)):
		_refresh_preview()
		return
	_busy_anv = true
	_left_inv.set_slot(0, McStack.new())
	if not right.is_empty():
		_right_inv.set_slot(0, right.with_count(right.count - 1) if right.count > 1
			else McStack.new())
	_busy_anv = false
	_refresh_preview()

func apply_anvil() -> bool:
	if _player == null or _left_inv == null or _pending:
		return false
	var left := _left_inv.get_slot(0)
	var right := _right_inv.get_slot(0)
	var res := _Anvil.anvil_apply(_player, left, right, _rename_text())
	if not bool(res.get("ok", false)):
		return false
	var out: McStack = res["result"]
	if out == null or out.is_empty():
		return false
	if not _XpUtil.spend_levels(_player, int(res.get("cost_levels", 0))):
		return false
	_busy_anv = true
	_left_inv.set_slot(0, McStack.new())
	if not right.is_empty():
		_right_inv.set_slot(0, right.with_count(right.count - 1) if right.count > 1
			else McStack.new())
	var rem: int = _player.inventory.add(out)
	if rem > 0:
		_drop_at_player(out.with_count(rem), false)
	var ne := get_node_or_null("NameEdit") as LineEdit
	if ne != null:
		ne.text = ""
	_busy_anv = false
	_refresh_preview()
	return true

func _on_apply_pressed() -> void:
	apply_anvil()
