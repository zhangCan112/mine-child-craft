extends "res://mc_engine/internal/hud/hud_screen.gd"

const _EVENT := &"furnace_progress"

@export var tex_flame: Texture2D = null
@export var tex_arrow: Texture2D = null

var _player_inv: McInventory = null

var _screen_pos: Vector3i = Vector3i.ZERO

var _sub_id: int = -1

func _init() -> void:
	screen_id = &"furnace"

func _ready() -> void:
	if tex_flame == null or tex_arrow == null:
		_fallback()

func _fallback() -> void:
	if tex_flame == null and has_node("Flame"):
		var flame: TextureProgressBar = $Flame
		var fill := Panel.new()
		fill.name = "Fill"
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color.ORANGE
		fill.add_theme_stylebox_override("panel", sb)
		flame.add_child(fill)
		fill.set_anchors_preset(Control.PRESET_FULL_RECT)
		fill.anchor_top = 1.0
		fill.offset_left = 0
		fill.offset_right = 0
		fill.offset_bottom = 0
		fill.offset_top = 0
	if tex_arrow == null and has_node("Arrow"):
		var arrow: TextureProgressBar = $Arrow
		var fill := Panel.new()
		fill.name = "Fill"
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color.SILVER
		fill.add_theme_stylebox_override("panel", sb)
		arrow.add_child(fill)
		fill.set_anchors_preset(Control.PRESET_FULL_RECT)
		fill.anchor_right = 0
		fill.offset_left = 0
		fill.offset_top = 0
		fill.offset_bottom = 0
		fill.offset_right = 0

func bind(model) -> void:
	_player = null
	_player_inv = null
	_container = null
	if model is McInventory:
		_container = model
		_bridge_slot($"Input", 0)
		_bridge_slot($"Fuel", 1)
		_bridge_slot($"Output", 2)
		if Mc.game != null and Mc.game.player != null:
			_player = Mc.game.player
			_player_inv = _player.inventory
			bind_player_views($"Main", $"Hotbar", _player_inv, _bridges)
	if _sub_id < 0:
		_sub_id = Mc.events.on(_EVENT, _on_furnace_progress)
	_connect_grabbed()
	_connect_tooltips()
	_connect_qt_filter()
	_ensure_chrome()
	_layout_screen()

func _extra_view_paths() -> Array[String]:
	return ["Input", "Fuel", "Output"]

func unbind() -> void:
	super.unbind()
	if _sub_id >= 0:
		Mc.events.off(_sub_id)
		_sub_id = -1

func _on_furnace_progress(pos: Vector3i, burn: float, cook: float) -> void:
	if pos != _screen_pos:
		return
	var flame: TextureProgressBar = get_node_or_null("Flame")
	var arrow: TextureProgressBar = get_node_or_null("Arrow")
	if flame == null or arrow == null:
		return
	flame.ratio = clampf(burn, 0, 1)
	arrow.ratio = clampf(cook, 0, 1)
	var ffill := flame.get_node_or_null("Fill")
	if ffill != null:
		ffill.anchor_top = 1.0 - clampf(burn, 0, 1)
		ffill.offset_top = 0
		ffill.offset_bottom = 0
	var afill := arrow.get_node_or_null("Fill")
	if afill != null:
		afill.anchor_right = clampf(cook, 0, 1)
		afill.offset_right = 0

func _connect_qt_filter() -> void:
	for view: InventoryView in [$Input, $Fuel, $Output, $Main, $Hotbar]:
		if not view.before_quick_transfer.is_connected(_on_qt_targets):
			view.before_quick_transfer.connect(_on_qt_targets.bind(view))

func _on_qt_targets(targets: Array[InventoryView], stack: ItemStack, _rect: Rect2,
		src: InventoryView) -> void:
	var fuel: InventoryView = get_node_or_null("Fuel")
	var input: InventoryView = get_node_or_null("Input")
	var allow_fuel := false
	var allow_input := false
	var from_player := src == $"Main" or src == $"Hotbar"
	if from_player:
		var st: McStack = _Mirror.stack_of(stack)
		allow_fuel = Mc.recipes.fuel_ticks(st.item_id) > 0
		allow_input = Mc.recipes.smelt_result(st.item_id) != null
	for i in range(targets.size() - 1, -1, -1):
		var t: InventoryView = targets[i]
		var keep := true
		if t == fuel:
			keep = from_player and allow_fuel
		elif t == input:
			keep = from_player and allow_input
		else:
			keep = not from_player or not (allow_fuel or allow_input)
		if not keep:
			targets.remove_at(i)
	if not from_player:
		var mi := targets.find($"Main")
		if mi > 0:
			targets.remove_at(mi)
			targets.push_front($"Main")

func _bridge_slot(view: Control, offset: int) -> void:
	var bridge := _Bridge.new()
	bridge.setup(_container, offset, 1)
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()
