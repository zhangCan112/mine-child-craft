extends Control

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")
const _Bridge := preload("res://mc_engine/internal/hud/inv_bridge.gd")
const _BridgeGrid := preload("res://mc_engine/internal/hud/inv_bridge_grid.gd")
const _Crafting := preload("res://mc_engine/internal/hud/hud_crafting.gd")
const _TooltipScene := preload("res://mc_engine/public/hud/tooltip_base.tscn")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const HOTBAR_COLS := 9
const MAIN_ROWS := 3
const DROP_AHEAD := 0.3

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

func bind(model) -> void:
	_player = null
	_container = null
	var craft_width := 3 if screen_id == &"crafting" else 2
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
	elif model is McInventory:
		_container = model
		var rows := ceili(_container.size / float(HOTBAR_COLS))
		_bridge_grid($"Main", _container, 0, HOTBAR_COLS, rows)
		if screen_id == &"chest" and Mc.game != null and Mc.game.player != null:
			_player = Mc.game.player
			bind_player_views($"PlayerMain", $"Hotbar", _player.inventory, _bridges)
	_crafting = _Crafting.new()
	_crafting.setup(_craft, craft_width, _result,
		_player.inventory if _player != null else null)
	_connect_grabbed()
	_connect_tooltips()

func unbind() -> void:
	_hide_tooltip()
	_touch_hold = {}
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed != null and grabbed.input_on_empty.is_connected(_on_drop_outside):
		grabbed.input_on_empty.disconnect(_on_drop_outside)
	if _crafting != null:
		_crafting.unbind()
		_crafting = null
	if _player != null:
		_return_grabbed()
		for src: McInventory in [_craft, _result]:
			if src == null:
				continue
			for i in range(src.size):
				var st := src.get_slot(i)
				if st.is_empty():
					continue
				var remaining: int = _player.inventory.add(st)
				if remaining > 0:
					_drop_at_player(st.with_count(remaining), false)
				src.set_slot(i, McStack.new())
	for b: Inventory in _bridges:
		b.unbind()
	_bridges.clear()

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

func _connect_tooltips() -> void:
	for view_path in ["Craft", "Result", "Main", "Hotbar", "PlayerMain"]:
		var view: InventoryView = get_node_or_null(view_path)
		if view == null:
			continue
		if not view.item_stack_selected.is_connected(_on_stack_selected):
			view.item_stack_selected.connect(_on_stack_selected)
		if not view.item_stack_deselected.is_connected(_on_stack_deselected):
			view.item_stack_deselected.connect(_on_stack_deselected)
		if not view.before_quick_transfer.is_connected(_on_before_quick_transfer):
			view.before_quick_transfer.connect(_on_before_quick_transfer.bind(view))
		if not view.grab_attempted.is_connected(_on_grab_attempted):
			view.grab_attempted.connect(_on_grab_attempted)
		if not view.gui_input.is_connected(_on_touch_gui.bind(view)):
			view.gui_input.connect(_on_touch_gui.bind(view))
		if not view.item_stack_gui_input.is_connected(_on_touch_gui.bind(view)):
			view.item_stack_gui_input.connect(_on_touch_gui.bind(view))

func _on_stack_selected(view_node: Control) -> void:
	_show_tooltip(_Mirror.stack_of(view_node.stack),
		view_node.global_position - global_position)

func _on_stack_deselected(_view_node: Control) -> void:
	_hide_tooltip()

func _on_before_quick_transfer(_targets: Array[InventoryView], stack: ItemStack,
		_rect: Rect2, view: InventoryView) -> void:
	_qt_pending = {"view": view, "stack": stack}

func _on_grab_attempted(stack: ItemStack, success: bool) -> void:
	var pending: Dictionary = _qt_pending
	_qt_pending = {}
	if pending.is_empty() or not success or stack == null:
		return
	var transferred: ItemStack = pending["stack"]
	var view: InventoryView = pending["view"]
	if transferred == null or transferred.count > 0:
		return
	var cur: ItemStack = view.inventory.get_item_at_positionv(
		transferred.position_in_inventory)
	if cur != null and cur != transferred:
		view.inventory.remove_item(cur)

func _show_tooltip(stack: McStack, pos: Vector2) -> void:
	if stack == null or stack.is_empty():
		_hide_tooltip()
		return
	if _tooltip == null or not is_instance_valid(_tooltip):
		_tooltip = _TooltipScene.instantiate()
		add_child(_tooltip)
	var label := _tooltip.get_node("Label") as Label
	if ResourceLoader.exists("res://mc_engine/internal/hud_text.gd"):
		label.text = load("res://mc_engine/internal/hud_text.gd").item_name(stack.item_id)
	else:
		label.text = String(stack.item_id)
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

func _process(_delta: float) -> void:
	if _touch_hold.is_empty() or bool(_touch_hold["fired"]):
		return
	var hold := int(_Rule.value(&"hold_ticks"))
	if hold <= 0 or Mc.clock.tick_count - int(_touch_hold["tick"]) < hold:
		return
	_touch_hold["fired"] = true
	var view: InventoryView = _touch_hold["view"]
	if view == null:
		return
	var it: ItemStack = view.inventory.get_item_at_positionv(
		view.global_position_to_cell(_touch_hold["gpos"]))
	if it == null:
		return
	var st := _Mirror.stack_of(it)
	view._grab_stack(it.index_in_inventory, (st.count + 1) / 2)
	_show_tooltip(st, _touch_hold["gpos"] + Vector2(4, -4))

func _on_touch_gui(ev: InputEvent, _stack_view: Variant, view: Control) -> void:
	if not (ev is InputEventScreenTouch or ev is InputEventScreenDrag):
		return
	if ev is InputEventScreenTouch:
		if ev.pressed:
			_touch_hold = {"view": view, "gpos": ev.position,
				"tick": Mc.clock.tick_count, "fired": false}
		else:
			_touch_hold = {}
			_hide_tooltip()
	elif not _touch_hold.is_empty() and (ev.position
			- Vector2(_touch_hold["gpos"])).length() > float(_Rule.value(&"tap_dist")):
		_touch_hold["fired"] = true
		_hide_tooltip()
