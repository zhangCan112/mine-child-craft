extends Control

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")
const _Bridge := preload("res://mc_engine/internal/hud/inv_bridge.gd")
const _BridgeGrid := preload("res://mc_engine/internal/hud/inv_bridge_grid.gd")
const _Crafting := preload("res://mc_engine/internal/hud/hud_crafting.gd")
const _Ops := preload("res://mc_engine/internal/container_ops.gd")
const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _TooltipScene := preload("res://mc_engine/public/hud/tooltip_base.tscn")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const HOTBAR_COLS := 9
const MAIN_ROWS := 3
const DROP_AHEAD := 0.3
const ARMOR_FIRST := 16 * 2 + 4
const OFFHAND_SLOT := 20 * 2
const ARMOR_SLOTS := ["helmet", "chestplate", "leggings", "boots"]

var screen_id: StringName = &""
var _player = null
var _container: McInventory = null
var _craft: McInventory = null
var _result: McInventory = null
var _bridges: Array = []
var _crafting = null
var _tooltip: Control = null
var _qt_pending: Dictionary = {}
var _touch_hold: Dictionary = {}
var _quick_mode: bool = false
var _backdrop: ColorRect = null
var _close_btn: Button = null
var _quick_btn: Button = null
var _craft_all_btn: Button = null
var _drag_active: bool = false
var _drag_right: bool = false
var _drag_view: InventoryView = null
var _drag_cells: Array[int] = []
var _layout_wired: bool = false
var _model = null

func bind(model) -> void:
	_model = model
	_player = null
	_container = null
	_quick_mode = false
	_clear_drag()
	var craft_node := get_node_or_null("Craft") as Control
	var result_node := get_node_or_null("Result") as Control
	var has_craft := craft_node != null and result_node != null \
		and craft_node.visible and result_node.visible
	var craft_width := 3 if screen_id == &"crafting" else 2
	if has_craft:
		_craft = McInventory.new(craft_width * craft_width)
		_result = McInventory.new(1)
		_bridge_grid($"Craft", _craft, 0, craft_width, craft_width)
		_bridge($"Result", _result, 0, 1)
	if model is McPlayer:
		_player = model
	elif model == null and Mc.game != null and Mc.game.player != null:
		_player = Mc.game.player
	if _player != null:
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
		_bind_equipment(_player.inventory)
	elif model is McInventory:
		_container = model
		var cols := _container_cols(_container.size)
		var rows := maxi(1, ceili(_container.size / float(cols)))
		if rows == 1:
			_bridge($"Main", _container, 0, _container.size)
		else:
			_bridge_grid($"Main", _container, 0, cols, rows)
		if has_node("PlayerMain") and has_node("Hotbar") \
				and Mc.game != null and Mc.game.player != null:
			_player = Mc.game.player
			bind_player_views($"PlayerMain", $"Hotbar", _player.inventory, _bridges)
	if has_craft:
		_crafting = _Crafting.new()
		_crafting.setup(_craft, craft_width, _result,
			_player.inventory if _player != null else null)
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()

func _container_cols(inv_size: int) -> int:
	if screen_id == &"hopper":
		return 4 + 1
	if screen_id == &"dispenser" or screen_id == &"dropper":
		return 3
	if inv_size < HOTBAR_COLS:
		return maxi(1, inv_size)
	return HOTBAR_COLS

func _bind_equipment(inv: McInventory) -> void:
	if inv == null or inv.size <= OFFHAND_SLOT:
		return
	for i in range(4):
		var slot_node := get_node_or_null("Armor/Armor%d" % i)
		if slot_node is InventoryView:
			var kind: String = ARMOR_SLOTS[i]
			_bridge_filtered(slot_node, inv, ARMOR_FIRST + i, 1,
				func(st: McStack) -> bool: return _accepts_armor(st, kind))
	var off := get_node_or_null("Offhand")
	if off is InventoryView:
		_bridge(off, inv, OFFHAND_SLOT, 1)

static func _accepts_armor(st: McStack, slot_kind: String) -> bool:
	if st == null or st.is_empty() or not Mc.items.has(st.item_id):
		return false
	var idef := Mc.items.get_def(st.item_id)
	if idef == null or not (idef.tool is Dictionary):
		return false
	var t := idef.tool as Dictionary
	if String(t.get("type", "")) != "armor":
		return false
	var want := String(t.get("slot", ""))
	if want != "":
		return want == slot_kind
	return String(st.item_id).ends_with("_" + slot_kind)

func unbind() -> void:
	_hide_tooltip()
	_touch_hold = {}
	_clear_drag()
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed != null and grabbed.input_on_empty.is_connected(_on_drop_outside):
		grabbed.input_on_empty.disconnect(_on_drop_outside)
	if _crafting != null:
		var leftover: McStack = _crafting.unbind()
		if _player != null and leftover != null and not leftover.is_empty():
			_drop_at_player(leftover, false)
		_crafting = null
	if _player != null:
		_return_grabbed()
		if _craft != null:
			for i in range(_craft.size):
				var st := _craft.get_slot(i)
				if st.is_empty():
					continue
				var remaining: int = _player.inventory.add(st)
				if remaining > 0:
					_drop_at_player(st.with_count(remaining), false)
				_craft.set_slot(i, McStack.new())
	for b: Inventory in _bridges:
		b.unbind()
	_bridges.clear()

func shift_craft_all() -> int:
	if _crafting == null:
		return 0
	return _crafting.craft_all()

func _return_grabbed() -> void:
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed == null or GrabbedItemStackView.grabbed_stack == null:
		return
	var st := _Mirror.stack_of(GrabbedItemStackView.grabbed_stack)
	var remaining: int = _player.inventory.add(st)
	if remaining > 0:
		_drop_at_player(st.with_count(remaining), false)
	grabbed.update_stack(null)

func _drop_at_player(stack: McStack, thrown: bool) -> void:
	if _player == null or stack == null or stack.is_empty():
		return
	var eye: Vector3 = _player.eye_pos()
	var look: Vector3 = -_player.global_basis.z
	look.y = 0
	look = look.normalized() if look.length() > 0 else Vector3(0, 0, -1)
	Mc.entities.spawn(&"mc:item", eye + look * DROP_AHEAD,
		{"stack": {"item_id": stack.item_id, "count": stack.count, "data": stack.data},
		"thrown": thrown})

func _connect_grabbed() -> void:
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed == null or grabbed.input_on_empty.is_connected(_on_drop_outside):
		return
	grabbed.input_on_empty.connect(_on_drop_outside)

func _on_drop_outside(event: InputEvent, _item: ItemStack) -> void:
	if not (event is InputEventMouseButton) or not event.pressed:
		return
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	var ist: ItemStack = GrabbedItemStackView.grabbed_stack
	if grabbed == null or ist == null or _player == null:
		return
	grabbed.item_input_cancelled = true
	var st := _Mirror.stack_of(ist)
	if event.button_index == MOUSE_BUTTON_LEFT:
		_drop_at_player(st, true)
		grabbed.update_stack(null)
	elif event.button_index == MOUSE_BUTTON_RIGHT:
		_drop_at_player(Mc.items.stack(st.item_id, 1, st.data), true)
		grabbed.add_items_to_stack(-1)
		if ist.count <= 0:
			grabbed.update_stack(null)

func _extra_view_paths() -> Array[String]:
	return []

func _connect_tooltips() -> void:
	var paths: Array[String] = [
		"Craft", "Result", "Main", "Hotbar", "PlayerMain",
		"Armor/Armor0", "Armor/Armor1", "Armor/Armor2", "Armor/Armor3", "Offhand",
	]
	for p: String in _extra_view_paths():
		if not paths.has(p):
			paths.append(p)
	for view_path: String in paths:
		var view: InventoryView = get_node_or_null(view_path)
		if view == null:
			continue
		var retire_cb := _on_stack_removed.bind(view)
		if not view.item_stack_removed.is_connected(retire_cb):
			view.item_stack_removed.connect(retire_cb)
		if not view.item_stack_selected.is_connected(_on_stack_selected):
			view.item_stack_selected.connect(_on_stack_selected)
		if not view.item_stack_deselected.is_connected(_on_stack_deselected):
			view.item_stack_deselected.connect(_on_stack_deselected)
		if not view.before_quick_transfer.is_connected(_on_before_quick_transfer):
			view.before_quick_transfer.connect(_on_before_quick_transfer.bind(view))
		if not view.grab_attempted.is_connected(_on_grab_attempted):
			view.grab_attempted.connect(_on_grab_attempted)
		var view_cb := _on_view_gui_input.bind(view)
		if not view.gui_input.is_connected(view_cb):
			view.gui_input.connect(view_cb)
		var touch_cb := _on_touch_gui.bind(view)
		if not view.item_stack_gui_input.is_connected(touch_cb):
			view.item_stack_gui_input.connect(touch_cb)

func _on_stack_selected(view_node: Control) -> void:
	_show_tooltip(_Mirror.stack_of(view_node.stack),
		view_node.global_position - global_position)

func _on_stack_deselected(_view_node: Control) -> void:
	_hide_tooltip()

func _on_stack_removed(_stack: ItemStack, view: InventoryView) -> void:
	var holder := view.get_node_or_null("ItemViews")
	if holder == null:
		return
	for node in holder.get_children():
		if node.is_queued_for_deletion():
			node.mouse_filter = Control.MOUSE_FILTER_IGNORE

func _on_before_quick_transfer(_targets: Array[InventoryView], stack: ItemStack,
		_rect: Rect2, view: InventoryView) -> void:
	_qt_pending = {"view": view, "stack": stack}
	if _crafting != null and view == get_node_or_null("Result") \
			and (Input.is_action_pressed(&"inventory_more")
				or Input.is_key_pressed(KEY_SHIFT) or _quick_mode):
		_crafting.mark_shift_transfer()

func _on_grab_attempted(stack: ItemStack, success: bool) -> void:
	var pending: Dictionary = _qt_pending
	_qt_pending = {}
	if pending.is_empty():
		return
	var transferred: ItemStack = pending["stack"]
	var view: InventoryView = pending["view"]
	if not success or stack == null or transferred == null or transferred.count > 0:
		if _crafting != null and view == get_node_or_null("Result"):
			_crafting.clear_shift_transfer()
		return
	var cur: ItemStack = view.inventory.get_item_at_positionv(
		transferred.position_in_inventory)
	if cur != null and cur != transferred:
		view.inventory.remove_item(cur)

func _format_tooltip(stack: McStack) -> String:
	var title := String(stack.item_id)
	var custom := String(stack.data.get("custom_name", ""))
	if not custom.is_empty():
		title = custom
	elif ResourceLoader.exists("res://mc_engine/internal/hud_text.gd"):
		title = load("res://mc_engine/internal/hud_text.gd").item_name(stack.item_id)
	var lines: Array[String] = [title]
	var pot := String(stack.data.get("potion", ""))
	if not pot.is_empty():
		lines.append(_potion_name(stack, pot))
	for key: String in ["enchants", "stored_enchants"]:
		var ev: Variant = stack.data.get(key, null)
		if ev is Dictionary:
			for k_v: Variant in (ev as Dictionary).keys():
				lines.append("%s %d" % [_enchant_name(String(k_v)), int((ev as Dictionary)[k_v])])
	return "\n".join(lines)

static func _enchant_name(id: String) -> String:
	var path := id.get_slice(":", 1) if id.contains(":") else id
	var key := "enchantment.minecraft.%s" % path
	var text: String = TranslationServer.translate(key)
	if not text.is_empty() and text != key:
		return text
	return id

static func _potion_name(stack: McStack, pot: String) -> String:
	var path := String(stack.item_id).get_slice(":", 1)
	var key := "item.minecraft.%s.effect.%s" % [path, pot]
	var text: String = TranslationServer.translate(key)
	if not text.is_empty() and text != key:
		return text
	key = "item.minecraft.potion.effect.%s" % pot
	text = TranslationServer.translate(key)
	if not text.is_empty() and text != key:
		return text
	return pot

func _show_tooltip(stack: McStack, pos: Vector2) -> void:
	if stack == null or stack.is_empty():
		_hide_tooltip()
		return
	if _tooltip == null or not is_instance_valid(_tooltip):
		_tooltip = _TooltipScene.instantiate()
		add_child(_tooltip)
	var label := _tooltip.get_node("Label") as Label
	label.text = _format_tooltip(stack)
	_tooltip.position = pos + Vector2(12, -12)
	_tooltip.visible = true

func _hide_tooltip() -> void:
	if _tooltip != null and is_instance_valid(_tooltip):
		_tooltip.visible = false

func _bridge_grid(view: Control, src: McInventory, offset: int, cols: int, rows: int) -> void:
	var bridge := _BridgeGrid.new()
	bridge.setup(src, offset, cols, rows)
	_attach(view, bridge, src, offset, cols)

func _bridge(view: Control, src: McInventory, offset: int, size: int) -> void:
	var bridge := _Bridge.new()
	bridge.setup(src, offset, size)
	_attach(view, bridge, src, offset, size)

func _bridge_filtered(view: Control, src: McInventory, offset: int, size: int,
		accept_fn: Callable) -> void:
	var bridge := _Bridge.new()
	bridge.setup(src, offset, size, accept_fn)
	_attach(view, bridge, src, offset, size)

func _attach(view: Control, bridge: Inventory, _src: McInventory, _offset: int, _cols: int) -> void:
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()

static func bind_player_views(main_view: Control, hotbar_view: Control,
		player_inv: McInventory, bridges: Array) -> void:
	var hb := _BridgeGrid.new()
	hb.setup(player_inv, 0, HOTBAR_COLS, 1)
	hotbar_view.inventory = hb
	bridges.append(hb)
	hb.pull_now()
	var mn := _BridgeGrid.new()
	mn.setup(player_inv, HOTBAR_COLS, HOTBAR_COLS, MAIN_ROWS)
	main_view.inventory = mn
	bridges.append(mn)
	mn.pull_now()

func _is_touch_screen() -> bool:
	if scene_file_path.contains("bedrock_touch"):
		return true
	return Mc.input != null and Mc.input.is_touch

func _panel_size() -> Vector2:
	var panel := get_node_or_null("Panel") as Control
	if panel != null and panel.size.x > 0 and panel.size.y > 0:
		return panel.size
	return size

func _ensure_chrome() -> void:
	if not ready.is_connected(_layout_screen):
		ready.connect(_layout_screen)
	if _backdrop == null or not is_instance_valid(_backdrop):
		_backdrop = ColorRect.new()
		_backdrop.name = "Backdrop"
		_backdrop.color = Color(0, 0, 0, 0.5)
		_backdrop.mouse_filter = Control.MOUSE_FILTER_STOP
		_backdrop.gui_input.connect(_on_backdrop_input)
		add_child(_backdrop)
		move_child(_backdrop, 0)
	if _close_btn == null or not is_instance_valid(_close_btn):
		_close_btn = Button.new()
		_close_btn.name = "CloseBtn"
		_close_btn.text = "X"
		_close_btn.add_theme_font_size_override("font_size", 8)
		_close_btn.pressed.connect(_on_close_pressed)
		add_child(_close_btn)
	var touch := _is_touch_screen()
	if touch:
		if _quick_btn == null or not is_instance_valid(_quick_btn):
			_quick_btn = Button.new()
			_quick_btn.name = "QuickBtn"
			_quick_btn.toggle_mode = true
			_quick_btn.toggled.connect(_on_quick_toggled)
			add_child(_quick_btn)
		_quick_btn.visible = true
		_quick_btn.set_pressed_no_signal(_quick_mode)
		_quick_btn.text = "快移:开" if _quick_mode else "快移"
		if _crafting != null:
			if _craft_all_btn == null or not is_instance_valid(_craft_all_btn):
				_craft_all_btn = Button.new()
				_craft_all_btn.name = "CraftAllBtn"
				_craft_all_btn.text = "全合"
				_craft_all_btn.pressed.connect(_on_craft_all_pressed)
				add_child(_craft_all_btn)
			_craft_all_btn.visible = true
	else:
		if _quick_btn != null and is_instance_valid(_quick_btn):
			_quick_btn.visible = false
		if _craft_all_btn != null and is_instance_valid(_craft_all_btn):
			_craft_all_btn.visible = false

func _layout_screen() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	if not _layout_wired:
		_layout_wired = true
		vp.size_changed.connect(_layout_screen)
	var c := vp.get_visible_rect().size
	var touch := _is_touch_screen()
	var psize := _panel_size()
	if touch:
		position = _Layout.BEDROCK_SAFE.position
		size = psize
	elif psize.x > 0 and psize.y > 0 and c.x >= psize.x and c.y >= psize.y:
		position = _Layout.panel_rect(c, psize).position.floor()
		size = psize
	if _backdrop != null and is_instance_valid(_backdrop):
		_backdrop.position = -position
		_backdrop.size = c
	_place_chrome(psize, touch)

func _anchor_rect(anchor_name: String, fallback_pos: Vector2, min_sz: Vector2) -> Rect2:
	var a := get_node_or_null(anchor_name) as Control
	if a != null:
		return Rect2(a.position, Vector2(maxf(a.size.x, min_sz.x), maxf(a.size.y, min_sz.y)))
	return Rect2(fallback_pos, min_sz)

func _place_chrome(psize: Vector2, touch: bool) -> void:
	if touch:
		var b := _Layout.touch_button_size()
		var min_sz := Vector2(b, b)
		var cr := _anchor_rect("CloseBtnAnchor", Vector2(psize.x - b - 2, 2), min_sz)
		if _close_btn != null and is_instance_valid(_close_btn):
			_close_btn.position = cr.position
			_close_btn.size = cr.size
		var qr := _anchor_rect("QuickBtnAnchor",
			Vector2(cr.position.x - b - 4, cr.position.y), min_sz)
		if _quick_btn != null and is_instance_valid(_quick_btn) and _quick_btn.visible:
			_quick_btn.position = qr.position
			_quick_btn.size = qr.size
		var car := _anchor_rect("CraftAllBtnAnchor",
			Vector2(qr.position.x - b - 4, qr.position.y), min_sz)
		if _craft_all_btn != null and is_instance_valid(_craft_all_btn) \
				and _craft_all_btn.visible:
			_craft_all_btn.position = car.position
			_craft_all_btn.size = car.size
		return
	var d := Vector2(12, 12)
	var cr_d := _anchor_rect("CloseBtnAnchor", Vector2(psize.x - d.x - 2, 2), d)
	if _close_btn != null and is_instance_valid(_close_btn):
		_close_btn.position = cr_d.position
		_close_btn.size = cr_d.size

func _on_backdrop_input(ev: InputEvent) -> void:
	var is_mouse := ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed \
		and (ev as InputEventMouseButton).button_index == MOUSE_BUTTON_LEFT
	var is_touch := ev is InputEventScreenTouch and (ev as InputEventScreenTouch).pressed
	if not (is_mouse or is_touch):
		return
	if GrabbedItemStackView.grabbed_stack != null:
		return
	Mc.hud.close(self)

func _on_close_pressed() -> void:
	Mc.hud.close(self)

func _on_quick_toggled(on: bool) -> void:
	_quick_mode = on
	if _quick_btn != null and is_instance_valid(_quick_btn):
		_quick_btn.text = "快移:开" if on else "快移"

func _on_craft_all_pressed() -> void:
	shift_craft_all()

func apply_drag_distribute(view: InventoryView, cells: Array, right_click: bool) -> bool:
	var grabbed := GrabbedItemStackView.get_instance()
	if grabbed == null or GrabbedItemStackView.grabbed_stack == null:
		return false
	if view == null or cells.size() < 2:
		return false
	var bridge: Variant = view.inventory
	if not (bridge is Inventory) or not ("_src" in bridge):
		return false
	var src: McInventory = bridge.get("_src")
	var offset: int = int(bridge.get("_offset"))
	if src == null:
		return false
	var mapped: Array[int] = []
	for idx_v in cells:
		var slot := offset + int(idx_v)
		if slot >= 0 and slot < src.size and not mapped.has(slot):
			mapped.append(slot)
	if mapped.size() < 2:
		return false
	var cursor := _Mirror.stack_of(GrabbedItemStackView.grabbed_stack)
	var rest := _Ops.drag_distribute(cursor, src, mapped, right_click)
	if rest.is_empty():
		grabbed.update_stack(null)
	else:
		grabbed.update_stack(GrabbedItemStackView.grabbed_stack.duplicate_with_count(rest.count))
	return true

func _clear_drag() -> void:
	_drag_active = false
	_drag_right = false
	_drag_view = null
	_drag_cells.clear()

func _cell_index(view: InventoryView, gpos: Vector2) -> int:
	if view == null or view.inventory == null:
		return -1
	var cell := view.global_position_to_cell(gpos)
	var cx := int(cell.x)
	var cy := int(cell.y)
	if cx < 0 or cy < 0 or cx >= view.inventory.width:
		return -1
	var h := int(view.inventory.height) if view.inventory is GridInventory else 1
	if cy >= h:
		return -1
	return cy * int(view.inventory.width) + cx

func _arm_hold() -> void:
	if Mc.clock != null and not Mc.clock.tick.is_connected(_on_hold_tick):
		Mc.clock.tick.connect(_on_hold_tick)

func _disarm_hold() -> void:
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_hold_tick):
		Mc.clock.tick.disconnect(_on_hold_tick)

func _on_hold_tick(_n: int) -> void:
	if _touch_hold.is_empty() or bool(_touch_hold["fired"]):
		_disarm_hold()
		return
	var hold := int(_Rule.value(&"hold_ticks"))
	if hold <= 0 or Mc.clock.tick_count - int(_touch_hold["tick"]) < hold:
		return
	_touch_hold["fired"] = true
	_disarm_hold()
	var view: InventoryView = _touch_hold["view"]
	if view == null:
		return
	var it: ItemStack = view.inventory.get_item_at_positionv(
		view.global_position_to_cell(_touch_hold["gpos"]))
	if it == null:
		return
	var st := _Mirror.stack_of(it)
	view._grab_stack(it.index_in_inventory, (st.count + 1) / 2)
	_show_tooltip(st, Vector2(_touch_hold["gpos"]) - global_position + Vector2(4, -4))

func _on_view_gui_input(ev: InputEvent, view: Control) -> void:
	_on_touch_gui(ev, null, view)

func _on_touch_gui(ev: InputEvent, stack_view: Variant, view: Control) -> void:
	if ev is InputEventMouseButton and view is InventoryView:
		var iv := view as InventoryView
		if ev.pressed and _quick_mode and stack_view is ItemStackView \
				and GrabbedItemStackView.grabbed_stack == null:
			iv._quick_transfer_anywhere(stack_view as ItemStackView)
			accept_event()
			return
		if ev.pressed and GrabbedItemStackView.grabbed_stack != null \
				and (ev.button_index == MOUSE_BUTTON_LEFT or ev.button_index == MOUSE_BUTTON_RIGHT):
			_drag_active = true
			_drag_right = ev.button_index == MOUSE_BUTTON_RIGHT
			_drag_view = iv
			_drag_cells.clear()
			var idx0 := _cell_index(iv, ev.global_position)
			if idx0 >= 0:
				_drag_cells.append(idx0)
		elif not ev.pressed and _drag_active:
			if _drag_cells.size() >= 2 and _drag_view != null:
				apply_drag_distribute(_drag_view, _drag_cells, _drag_right)
			_clear_drag()
		return
	if ev is InputEventMouseMotion and _drag_active and _drag_view == view:
		var idx := _cell_index(_drag_view, ev.global_position)
		if idx >= 0 and not _drag_cells.has(idx):
			_drag_cells.append(idx)
		return
	if not (ev is InputEventScreenTouch or ev is InputEventScreenDrag):
		return
	if ev is InputEventScreenTouch:
		if ev.pressed:
			if _quick_mode and view is InventoryView and stack_view is ItemStackView \
					and GrabbedItemStackView.grabbed_stack == null:
				(view as InventoryView)._quick_transfer_anywhere(stack_view as ItemStackView)
				accept_event()
				return
			var xf: Transform2D = (stack_view if stack_view is Control else view).get_global_transform()
			_touch_hold = {"view": view, "xf": xf, "gpos": xf * ev.position,
				"tick": Mc.clock.tick_count, "fired": false}
			_arm_hold()
		else:
			_touch_hold = {}
			_hide_tooltip()
	elif not _touch_hold.is_empty():
		var now: Vector2 = Transform2D(_touch_hold["xf"]) * ev.position
		if (now - Vector2(_touch_hold["gpos"])).length() > float(_Rule.value(&"tap_dist")):
			_touch_hold["fired"] = true
			_hide_tooltip()
