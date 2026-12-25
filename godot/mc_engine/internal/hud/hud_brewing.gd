extends "res://mc_engine/internal/hud/hud_screen.gd"

const _Brew := preload("res://mc_engine/internal/brewing_engine.gd")

var _screen_pos: Vector3i = Vector3i.ZERO

func _init() -> void:
	screen_id = &"brewing"

func _extra_view_paths() -> Array[String]:
	return ["Bottle0", "Bottle1", "Bottle2", "Ingredient", "Fuel"]

func bind(model) -> void:
	_player = null
	_container = null
	_quick_mode = false
	_clear_drag()
	if model is McInventory:
		_container = model
		_bridge_slot($"Bottle0", 0)
		_bridge_slot($"Bottle1", 1)
		_bridge_slot($"Bottle2", 2)
		_bridge_slot($"Ingredient", 3)
		_bridge_slot($"Fuel", 4, _Brew.accepts_fuel)
		if Mc.game != null and Mc.game.player != null:
			_player = Mc.game.player
			bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	if Mc.clock != null and not Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.connect(_on_clock_tick)
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()
	_refresh_bars()

func unbind() -> void:
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.disconnect(_on_clock_tick)
	super.unbind()

func _bridge_slot(view: Control, offset: int, accept_fn: Callable = Callable()) -> void:
	var bridge := _Bridge.new()
	bridge.setup(_container, offset, 1, accept_fn)
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()

func _on_clock_tick(_n: int) -> void:
	_refresh_bars()

func _refresh_bars() -> void:
	if Mc.world == null:
		return
	var d := Mc.world.get_block_data(_screen_pos)
	var brew := int(d.get("brew", 0))
	var fuel := int(d.get("fuel", 0))
	var total := maxi(1, int(_Rule.value(&"brew_ticks")))
	var brew_ratio := clampf(float(brew) / float(total), float(0), 1.0)
	var fuel_ratio := clampf(float(fuel) / float(20), float(0), 1.0)
	var bbar := get_node_or_null("BrewBar") as Range
	if bbar != null:
		bbar.ratio = brew_ratio
	var fbar := get_node_or_null("FuelBar") as Range
	if fbar != null:
		fbar.ratio = fuel_ratio
