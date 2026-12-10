extends RefCounted

var _craft: McInventory = null
var _width := 2
var _result: McInventory = null
var _player_inventory: McInventory = null
var _recipe: McRecipe = null
var _busy := false
var _had_result := false
var _consume_queued := false

func setup(craft_inv: McInventory, width: int, result_inv: McInventory,
		player_inventory: McInventory) -> void:
	_craft = craft_inv
	_width = width
	_result = result_inv
	_player_inventory = player_inventory
	_craft.changed.connect(_on_craft_changed)
	_result.changed.connect(_on_result_changed)
	_refresh()

func unbind() -> void:
	if _craft != null and _craft.changed.is_connected(_on_craft_changed):
		_craft.changed.disconnect(_on_craft_changed)
	if _result != null and _result.changed.is_connected(_on_result_changed):
		_result.changed.disconnect(_on_result_changed)
	_craft = null
	_result = null
	_player_inventory = null
	_recipe = null

func _snapshot() -> Array[McStack]:
	var grid: Array[McStack] = []
	for i in range(_width * _width):
		grid.append(_craft.get_slot(i))
	return grid

func _refresh() -> void:
	_recipe = Mc.recipes.match(_snapshot(), _width)
	_busy = true
	if _recipe != null:
		_result.set_slot(0, Mc.items.stack(_recipe.result_id, _recipe.result_count))
		_had_result = true
	else:
		_result.set_slot(0, McStack.new())
		_had_result = false
	_busy = false

func _on_craft_changed() -> void:
	if _busy:
		return
	_refresh()

func _on_result_changed() -> void:
	if _busy:
		return
	var now_has := not _result.get_slot(0).is_empty()
	if _had_result and not now_has and _recipe != null and not _consume_queued:
		_consume_queued = true
		_consume.call_deferred()
	else:
		_had_result = now_has

func _consume() -> void:
	_consume_queued = false
	_busy = true
	var recipe := _recipe
	for i in range(_width * _width):
		var st := _craft.get_slot(i)
		if st.is_empty():
			continue
		if st.count <= 1:
			_craft.set_slot(i, McStack.new())
		else:
			st.count -= 1
			_craft.set_slot(i, st)
	Mc.events.emit(&"recipe_crafted", [recipe, recipe.result_count])
	_busy = false
	_refresh()
