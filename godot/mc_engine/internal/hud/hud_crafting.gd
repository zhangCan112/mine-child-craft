extends RefCounted

const _Ops := preload("res://mc_engine/internal/container_ops.gd")
const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var _craft: McInventory = null
var _width := 2
var _result: McInventory = null
var _player_inventory: McInventory = null
var _recipe: McRecipe = null
var _busy := false
var _owed := 0
var _consume_queued := false
var _refresh_queued := false
var _shift_pending := false

func setup(craft_inv: McInventory, width: int, result_inv: McInventory,
		player_inventory: McInventory) -> void:
	_craft = craft_inv
	_width = width
	_result = result_inv
	_player_inventory = player_inventory
	_craft.changed.connect(_on_craft_changed)
	_result.changed.connect(_on_result_changed)
	_refresh()

func unbind() -> McStack:
	if _consume_queued:
		_consume()
	if _craft != null and _craft.changed.is_connected(_on_craft_changed):
		_craft.changed.disconnect(_on_craft_changed)
	if _result != null and _result.changed.is_connected(_on_result_changed):
		_result.changed.disconnect(_on_result_changed)
	var leftover := McStack.new()
	if _result != null and _player_inventory != null:
		var cur := _result.get_slot(0)
		if cur.count > _owed:
			leftover = cur.with_count(_player_inventory.add(cur))
	_craft = null
	_result = null
	_player_inventory = null
	_recipe = null
	return leftover

func _snapshot() -> Array[McStack]:
	var grid: Array[McStack] = []
	for i in range(_width * _width):
		grid.append(_craft.get_slot(i))
	return grid

func _containers_of(cells: Array[McStack]) -> Array[StringName]:
	var out: Array[StringName] = []
	var table_v: Variant = Rule.read(&"craft_container_items", {})
	if not (table_v is Dictionary):
		return out
	var table: Dictionary = table_v
	for st in cells:
		if st.is_empty():
			continue
		var cid: Variant = table.get(String(st.item_id), null)
		if cid is String:
			out.append(StringName(String(cid)))
	return out

func _return_containers(ids: Array[StringName], times: int) -> void:
	if _player_inventory == null:
		return
	for id in ids:
		var left := _player_inventory.add(Mc.items.stack(id, times))
		if left > 0:
			_spill(Mc.items.stack(id, left))

func _spill(stack: McStack) -> void:
	if Mc.game == null or Mc.game.player == null or Mc.entities == null:
		return
	Mc.entities.spawn(&"mc:item", Mc.game.player.global_position + Vector3(0, 1, 0), {
		"stack": {"item_id": String(stack.item_id), "count": stack.count,
			"data": stack.data.duplicate()},
		"thrown": false,
	})

func _refresh() -> void:
	_refresh_queued = false
	if _craft == null or _result == null:
		return
	_recipe = Mc.recipes.match(_snapshot(), _width)
	if _result.get_slot(0).count > _owed:
		return
	_busy = true
	if _recipe != null:
		_result.set_slot(0, Mc.items.stack(_recipe.result_id, _recipe.result_count))
	else:
		_result.set_slot(0, McStack.new())
	_owed = 0 if _recipe == null else _result.get_slot(0).count
	_busy = false

func _on_craft_changed() -> void:
	if _busy:
		return
	_refresh()

func _on_result_changed() -> void:
	if _busy:
		return
	var cur := _result.get_slot(0)
	var now_count := 0 if cur.is_empty() else cur.count
	if now_count < _owed:
		_owed = now_count
		if _recipe != null and not _consume_queued:
			_consume_queued = true
			_consume.call_deferred()
	elif now_count == 0 and _recipe != null and not _consume_queued:
		_shift_pending = false
		if not _refresh_queued:
			_refresh_queued = true
			_refresh.call_deferred()

func mark_shift_transfer() -> void:
	_shift_pending = true

func clear_shift_transfer() -> void:
	_shift_pending = false

func _consume() -> void:
	if not _consume_queued:
		return
	_consume_queued = false
	var do_shift := _shift_pending
	_shift_pending = false
	var recipe := _recipe
	if recipe == null:
		_refresh()
		return
	var cur := _result.get_slot(0)
	var left := 0 if cur.is_empty() else cur.count
	if left >= recipe.result_count:
		_owed = left
		return
	_owed = 0
	_busy = true
	var containers := _containers_of(_snapshot())
	for i in range(_width * _width):
		var st := _craft.get_slot(i)
		if st.is_empty():
			continue
		if st.count <= 1:
			_craft.set_slot(i, McStack.new())
		else:
			st.count -= 1
			_craft.set_slot(i, st)
	_return_containers(containers, 1)
	Mc.events.emit(&"recipe_crafted", [recipe, recipe.result_count])
	_busy = false
	_refresh()
	if do_shift:
		craft_all()

func craft_all() -> int:
	if _craft == null or _player_inventory == null or _recipe == null:
		return 0
	var recipe := _recipe
	var grid := _snapshot()
	_busy = true
	var containers := _containers_of(grid)
	var made := _Ops.shift_craft_all(grid, _width, _player_inventory)
	if made > 0:
		for i in range(_width * _width):
			_craft.set_slot(i, grid[i])
		_return_containers(containers, made)
		for _k in range(made):
			Mc.events.emit(&"recipe_crafted", [recipe, recipe.result_count])
	_busy = false
	_refresh()
	return made

func craft_one_to_player() -> bool:
	if _craft == null or _player_inventory == null or _recipe == null:
		return false
	var recipe := _recipe
	if _Ops.room_for(_player_inventory, recipe.result_id, recipe.result_count, {}) < recipe.result_count:
		return false
	_busy = true
	var containers := _containers_of(_snapshot())
	for i in range(_width * _width):
		var st := _craft.get_slot(i)
		if st.is_empty():
			continue
		if st.count <= 1:
			_craft.set_slot(i, McStack.new())
		else:
			_craft.set_slot(i, st.with_count(st.count - 1))
	_return_containers(containers, 1)
	_player_inventory.add(Mc.items.stack(recipe.result_id, recipe.result_count))
	Mc.events.emit(&"recipe_crafted", [recipe, recipe.result_count])
	_busy = false
	_refresh()
	return true
