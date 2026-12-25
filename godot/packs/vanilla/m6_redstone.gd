extends RefCounted

const _LEVER := &"minecraft:lever"
const _WIRE := &"minecraft:redstone_wire"
const _WIRE_DIRS: Array[StringName] = [&"north", &"south", &"east", &"west"]
const _SIDE := "side"
const _NONE := "none"
const _POWERED_KEY := &"powered"
const _BUTTON_TAG := &"minecraft:redstone_button"
const _RAIL_TAG := &"minecraft:rails"
const _LECTERN := &"minecraft:lectern"
const _BOOKS: Array[StringName] = [&"minecraft:writable_book", &"minecraft:written_book"]
const _HAS_BOOK := &"has_book"
const _CELL_MID: Vector3 = Vector3(0.5, 0.5, 0.5)

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, player, tool)):
		return true
	if state == null or state.is_air() or Mc.world == null:
		return false
	if state.def_id == _LEVER:
		return _set_powered(pos, state, not bool(state.get_prop(_POWERED_KEY)))
	if state.def_id == _WIRE:
		return _toggle_wire(pos, state)
	if state.def_id == _LECTERN:
		return _use_lectern(pos, state, player, tool)
	if _has_tag(state, _BUTTON_TAG):
		return _set_powered(pos, state, true)
	return false

static func _use_lectern(pos: Vector3i, state: McBlockState, player: McPlayer, tool: McStack) -> bool:
	var data := Mc.world.get_block_data(pos)
	if tool != null and not tool.is_empty() and _BOOKS.has(tool.item_id):
		if data.has("pages"):
			return false
		data["book"] = String(tool.item_id)
		data["page"] = 1
		data["pages"] = maxi(int(tool.data.get("pages", 1)), 1)
		Mc.world.set_block_data(pos, data)
		Mc.world.edit(pos, state.with({_HAS_BOOK: true}), &"pack")
		if player != null and player.inventory != null:
			player.inventory.set_slot(player.selected_slot, tool.with_count(tool.count - 1))
		_vibrate(pos, &"block_change")
		return true
	if not data.has("pages"):
		return false
	var pages := maxi(int(data["pages"]), 1)
	data["page"] = int(data.get("page", 1)) % pages + 1
	Mc.world.set_block_data(pos, data)
	_vibrate(pos, &"block_change")
	return true

static func _vibrate(pos: Vector3i, kind: StringName) -> void:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return
	var table: Variant = cb.call(&"vibration_frequencies", {})
	if not (table is Dictionary):
		return
	var freq := int((table as Dictionary).get(String(kind), 0))
	if freq > 0:
		Mc.events.emit(&"vibration", [pos, freq, null])

static func _toggle_wire(pos: Vector3i, state: McBlockState) -> bool:
	var all_none := true
	var all_side := true
	for d: StringName in _WIRE_DIRS:
		var v := str(state.get_prop(d))
		all_none = all_none and v == _NONE
		all_side = all_side and v == _SIDE
	if not (all_none or all_side):
		return false
	var props := {}
	for d: StringName in _WIRE_DIRS:
		props[d] = _SIDE if all_none else _NONE
	Mc.world.edit(pos, state.with(props), &"pack")
	return true

static func on_use_item(player: McPlayer, stack: McStack, hit: McRayHit, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(player, stack, hit)):
		return true
	if player == null or stack == null or stack.is_empty() or Mc.world == null:
		return false
	var cart := _cart_entity_of(stack.item_id)
	if cart == &"" or hit == null or hit.hit_kind != &"block":
		return false
	var target := hit.block_pos
	if not _has_tag(hit.block, _RAIL_TAG):
		var adj: Vector3i = hit.block_pos \
			+ Vector3i(int(hit.normal.x), int(hit.normal.y), int(hit.normal.z))
		if not _has_tag(Mc.world.get_block(adj), _RAIL_TAG):
			return false
		target = adj
	if Mc.entities.spawn(cart, Vector3(target) + _CELL_MID, {}) == null:
		return false
	if stack.count > 1:
		player.inventory.set_slot(player.selected_slot, stack.with_count(stack.count - 1))
	else:
		player.inventory.set_slot(player.selected_slot, stack.with_count(0))
	return true

static func _cart_entity_of(item_id: StringName) -> StringName:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return &""
	var kinds_v: Variant = cb.call(&"redstone_minecarts", {})
	if not (kinds_v is Dictionary) or not (kinds_v as Dictionary).has(String(item_id)):
		return &""
	return item_id

static func _set_powered(pos: Vector3i, state: McBlockState, powered: bool) -> bool:
	Mc.world.edit(pos, state.with({_POWERED_KEY: powered}), &"pack")
	var data := Mc.world.get_block_data(pos)
	data["powered"] = powered
	Mc.world.set_block_data(pos, data)
	return true

static func _has_tag(state: McBlockState, tag: StringName) -> bool:
	if state == null or state.is_air():
		return false
	var def := state.def()
	return def != null and def.tags.has(tag)
