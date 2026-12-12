extends RefCounted

const _Stack := preload("res://mc_engine/public/mc_stack.gd")

const _RIDEABLES: Array[StringName] = [&"minecraft:horse", &"minecraft:donkey"]
const _BONE_MEAL := &"minecraft:bone_meal"
const _NOTE_BLOCK := &"minecraft:note_block"

static func on_use_entity(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if player == null or entity == null or entity.def == null:
		return false
	var id := entity.def.id
	if _feed_or_tame(player, entity, stack):
		return true
	if bool(entity.data.get("tamed", false)) and not _RIDEABLES.has(id):
		entity.data["sitting"] = not bool(entity.data.get("sitting", false))
		return true
	if _RIDEABLES.has(id) and player.vehicle == null:
		return player.mount(entity)
	return false

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, player, tool)):
		return true
	if state == null or state.is_air() or Mc.world == null:
		return false
	if String(state.def_id).ends_with("_bed"):
		return _sleep(pos, player)
	if state.def_id == _NOTE_BLOCK:
		return _tune_note(pos)
	return false

static func on_use_item(player: McPlayer, stack: McStack, hit: McRayHit,
		prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(player, stack, hit)):
		return true
	if player == null or stack == null or stack.is_empty():
		return false
	if stack.item_id == _BONE_MEAL:
		return _bone_meal(player, stack, hit)
	return false

static func on_random_tick(pos: Vector3i, state: McBlockState, prev: Callable) -> void:
	if prev.is_valid():
		prev.call(pos, state)
	if state == null or state.is_air() or Mc.world == null:
		return
	_grow_crop(pos, state)

static func _feed_or_tame(player: McPlayer, entity: McEntity, stack: McStack) -> bool:
	if stack == null or stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	var id := entity.def.id
	var held := String(stack.item_id)
	if not bool(entity.data.get("tamed", false)) and _tame_items(id).has(held):
		_consume_held(player, stack)
		if entity.rng.randf() < _tame_chance(id):
			entity.data["tamed"] = true
			entity.data["owner"] = player
		return true
	if bool(entity.data.get("tamed", false)):
		return false
	if not _breed_foods(id).has(held):
		return false
	_consume_held(player, stack)
	entity.data["love"] = int(_rule(&"breed_love_ticks"))
	return true

static func _sleep(pos: Vector3i, player: McPlayer) -> bool:
	if Mc.clock == null:
		return false
	var night := int(_rule(&"bed_sleep_night_start"))
	if night <= 0 or Mc.clock.time_of_day < night:
		return false
	Mc.world.set_block_data(pos, {"bed_spawn": true})
	Mc.clock.set_time_of_day(0)
	if player != null:
		Mc.events.emit(&"player_slept", [player, pos])
	return true

static func _tune_note(pos: Vector3i) -> bool:
	var cur := int(Mc.world.get_block_data(pos).get("note", 0))
	Mc.world.set_block_data(pos, {"note": (cur + 1) % 25})
	return true

static func _bone_meal(player: McPlayer, stack: McStack, hit: McRayHit) -> bool:
	if Mc.world == null or hit == null or hit.hit_kind != &"block" or hit.block == null:
		return false
	var st := hit.block as McBlockState
	var def := st.def()
	if def == null or not def.properties.has(&"age"):
		return false
	var allowed: Array = def.properties[&"age"]
	if allowed.is_empty():
		return false
	var age := int(st.get_prop(&"age"))
	if age >= int(allowed[allowed.size() - 1]):
		return false
	Mc.world.edit(hit.block_pos, st.with({&"age": age + 1}), &"pack")
	_consume_held(player, stack)
	return true

static func _grow_crop(pos: Vector3i, state: McBlockState) -> void:
	var def := state.def()
	if def == null or not def.properties.has(&"age"):
		return
	var allowed: Array = def.properties[&"age"]
	if allowed.is_empty():
		return
	var age := int(state.get_prop(&"age"))
	if age >= int(allowed[allowed.size() - 1]):
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([pos.x, pos.y, pos.z, int(Mc.clock.tick_count)]) if Mc.clock != null \
		else hash([pos.x, pos.y, pos.z])
	if rng.randf() >= float(_rule(&"crop_growth_chance", 0.0)):
		return
	Mc.world.edit(pos, state.with({&"age": age + 1}), &"pack")

static func _consume_held(player: McPlayer, stack: McStack) -> void:
	var slot := player.selected_slot
	if stack.count > 1:
		player.inventory.set_slot(slot, stack.with_count(stack.count - 1))
	else:
		player.inventory.set_slot(slot, _Stack.new())

static func _tame_table(id: StringName) -> Dictionary:
	var v: Variant = _rule(&"tame_foods")
	if not (v is Dictionary):
		return {}
	var spec_v: Variant = (v as Dictionary).get(String(id), null)
	return spec_v if spec_v is Dictionary else {}

static func _tame_items(id: StringName) -> Array:
	var v: Variant = _tame_table(id).get("items", null)
	return v if v is Array else []

static func _tame_chance(id: StringName) -> float:
	return float(_tame_table(id).get("chance", 0))

static func _breed_foods(id: StringName) -> Array:
	var v: Variant = _rule(&"breed_foods")
	if not (v is Dictionary):
		return []
	var list_v: Variant = (v as Dictionary).get(String(id), null)
	return list_v if list_v is Array else []

static func _rule(name: StringName, default: Variant = null) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	return cb.call(name, default) if cb.is_valid() else default
