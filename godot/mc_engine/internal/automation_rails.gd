extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _NEXT_KEY: StringName = &"next_tick"
const _ITEM_ID: StringName = &"mc:item"
const _ARROW_ENT: StringName = &"minecraft:arrow"
const _ARROWS_TAG: StringName = &"minecraft:arrows"
const _FLINT_ID: StringName = &"minecraft:flint_and_steel"
const _FIRE_ID: StringName = &"minecraft:fire"
const _WATER_ID: StringName = &"minecraft:water"
const _LAVA_ID: StringName = &"minecraft:lava"
const _WATER_BUCKET_ID: StringName = &"minecraft:water_bucket"
const _LAVA_BUCKET_ID: StringName = &"minecraft:lava_bucket"
const _BUCKET_ID: StringName = &"minecraft:bucket"
const _UP: Vector3i = Vector3i(0, 1, 0)
const _CELL_MID: Vector3 = Vector3(0.5, 0.5, 0.5)
const _TICKS_PER_SECOND: int = 20
const _DETECTOR_SIGNAL: int = 15
const _STOP_EPS: float = 0.5 * 0.5 * 0.5 * 0.5


static func hopper_cooling(data: Dictionary, tick_n: int) -> bool:
	return data.has(_NEXT_KEY) and int(data[_NEXT_KEY]) > tick_n


static func tick_hopper(pos: Vector3i, facing: Vector3i, powered: bool, tick_n: int) -> Dictionary:
	if powered:
		return {"locked": true, "pushed": false, "pulled": false}
	var cd := int(_Rule.value(&"hopper_cooldown_ticks"))
	var idle := {"locked": false, "pushed": false, "pulled": false}
	if cd <= 0:
		return idle
	var data := Mc.world.get_block_data(pos)
	if hopper_cooling(data, tick_n):
		return idle
	var src := Mc.world.get_container(pos)
	if src == null:
		return idle
	var pushed := _push_to(src, pos + facing)
	var pulled := _pull_from(src, pos)
	if pushed or pulled:
		data[_NEXT_KEY] = tick_n + cd
		Mc.world.set_block_data(pos, data)
	return {"locked": false, "pushed": pushed, "pulled": pulled}


static func fire_dispenser(pos: Vector3i, dir: Vector3i, is_dispenser: bool,
		rng: RandomNumberGenerator) -> Dictionary:
	var src := Mc.world.get_container(pos)
	if src == null or rng == null:
		return {"fired": false, "slot": -1}
	var slots := _filled_slots(src)
	if slots.is_empty():
		return {"fired": false, "slot": -1}
	var slot: int = slots[rng.randi_range(0, slots.size() - 1)]
	var stack := src.get_slot(slot)
	if is_dispenser:
		var res := _dispense_special(pos, dir, src, slot, stack, rng)
		if not res.is_empty():
			return res
	return _transfer_or_throw(pos, dir, src, slot, stack)


static func step_minecart(pos: Vector3, vel: Vector3, rail_kind: StringName, rail_axis: Vector3,
		powered: bool) -> Dictionary:
	var still := {"vel": vel, "detector_signal": 0, "on_rail": false}
	var max_s := float(_Rule.value(&"rail_max_speed"))
	var boost := float(_Rule.value(&"rail_boost_accel"))
	if max_s <= 0 or boost <= 0:
		return still
	var axis := rail_axis.normalized()
	if axis.length_squared() <= 0:
		return still
	var along := vel.dot(axis)
	var sig := 0
	if rail_kind == &"powered":
		if powered:
			if absf(along) <= _STOP_EPS:
				along = boost
			else:
				along += boost * signf(along)
		else:
			along *= 0.5
			if absf(along) <= _STOP_EPS:
				along = 0
	elif rail_kind == &"detector":
		sig = _DETECTOR_SIGNAL
	along = clampf(along, -max_s, max_s)
	return {"vel": axis * along, "detector_signal": sig, "on_rail": true}


static func _push_to(src: McInventory, dst_pos: Vector3i) -> bool:
	var dst := Mc.world.get_container(dst_pos)
	if dst == null:
		return false
	var slot := _first_filled(src)
	if slot < 0:
		return false
	return _move_one(src, slot, dst)


static func _pull_from(src: McInventory, pos: Vector3i) -> bool:
	var up := Mc.world.get_container(pos + _UP)
	if up != null:
		var slot := _first_filled(up)
		if slot < 0:
			return false
		return _move_one(up, slot, src)
	return _suck_above(src, pos)


static func _suck_above(src: McInventory, pos: Vector3i) -> bool:
	var center := Vector3(pos) + Vector3(0.5, 1.0, 0.5)
	for hit_v in Mc.entities.overlap(center, 1.0, McEntities.LAYER_ITEM):
		var hit := hit_v as McEntity
		if hit == null or not is_instance_valid(hit) or hit.is_queued_for_deletion():
			continue
		if hit.def == null or hit.def.id != _ITEM_ID:
			continue
		var stack_v: Variant = hit.data.get("stack")
		if not (stack_v is Dictionary):
			continue
		var raw: Dictionary = stack_v
		var id := StringName(String(raw.get("item_id", "")))
		if id == &"" or int(raw.get("count", 0)) <= 0:
			continue
		if src.add(_single(id, raw)) > 0:
			continue
		var left := int(raw.get("count", 0)) - 1
		if left > 0:
			raw["count"] = left
		else:
			hit.despawn(false)
		return true
	return false


static func _single(id: StringName, raw: Dictionary) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.count = 1
	var d_v: Variant = raw.get("data", {})
	if d_v is Dictionary:
		s.data = d_v
	return s


static func _move_one(src: McInventory, slot: int, dst: McInventory) -> bool:
	var s := src.get_slot(slot)
	if s == null or s.is_empty():
		return false
	if dst.add(s.with_count(1)) > 0:
		return false
	var rest := s.count - 1
	if rest > 0:
		src.set_slot(slot, s.with_count(rest))
	else:
		src.set_slot(slot, McStack.new())
	return true


static func _first_filled(inv: McInventory) -> int:
	for i in range(inv.size):
		if not inv.get_slot(i).is_empty():
			return i
	return -1


static func _filled_slots(inv: McInventory) -> Array[int]:
	var out: Array[int] = []
	for i in range(inv.size):
		if not inv.get_slot(i).is_empty():
			out.append(i)
	return out


static func _dispense_special(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack, rng: RandomNumberGenerator) -> Dictionary:
	if Mc.items.in_tag(_ARROWS_TAG).has(stack.item_id):
		return _fire_arrow(pos, dir, inv, slot, stack, rng)
	if stack.item_id == _FLINT_ID:
		return _light_fire(pos, dir, inv, slot, stack)
	if stack.item_id == _WATER_BUCKET_ID:
		return _pour(pos, dir, inv, slot, _WATER_ID)
	if stack.item_id == _LAVA_BUCKET_ID:
		return _pour(pos, dir, inv, slot, _LAVA_ID)
	return {}


static func _transfer_or_throw(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack) -> Dictionary:
	var dst := Mc.world.get_container(pos + dir)
	if dst != null:
		if _move_one(inv, slot, dst):
			return {"fired": true, "slot": slot}
		return {"fired": false, "slot": -1}
	return _throw(pos, dir, inv, slot, stack)


static func _fire_arrow(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack, rng: RandomNumberGenerator) -> Dictionary:
	var proj := Mc.entities.spawn(_ARROW_ENT, _front_center(pos, dir),
		{"damage": _arrow_damage(rng)})
	if proj == null:
		return {}
	proj.launch(Vector3(dir) * float(_Rule.value(&"arrow_speed")))
	_consume_one(inv, slot, stack)
	return {"fired": true, "slot": slot}


static func _arrow_damage(rng: RandomNumberGenerator) -> float:
	var t_v: Variant = _Rule.value(&"arrow_damage")
	if t_v is Array and (t_v as Array).size() > 1:
		var t: Array = t_v
		return rng.randf_range(float(t[0]), float(t[1]))
	return 0


static func _light_fire(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack) -> Dictionary:
	if not Mc.blocks.has(_FIRE_ID):
		return {}
	var front := pos + dir
	if not Mc.world.get_block(front).is_air():
		return {}
	if not Mc.world.edit(front, Mc.blocks.state(_FIRE_ID), &"entity"):
		return {}
	_wear_tool(inv, slot, stack)
	return {"fired": true, "slot": slot}


static func _pour(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		fluid_id: StringName) -> Dictionary:
	if not Mc.blocks.has(fluid_id):
		return {}
	var front := pos + dir
	if not Mc.world.get_block(front).is_air():
		return {}
	if not Mc.world.edit(front, Mc.blocks.state(fluid_id), &"entity"):
		return {}
	inv.set_slot(slot, Mc.items.stack(_BUCKET_ID, 1))
	return {"fired": true, "slot": slot}


static func _throw(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack) -> Dictionary:
	var dropped := Mc.entities.spawn(_ITEM_ID, _front_center(pos, dir), {
		"stack": {"item_id": String(stack.item_id), "count": 1, "data": stack.data.duplicate()},
		"thrown": true,
	})
	if dropped == null:
		return {}
	dropped.launch(Vector3(dir) * float(_Rule.value(&"item_throw_speed")) * float(_TICKS_PER_SECOND))
	_consume_one(inv, slot, stack)
	return {"fired": true, "slot": slot}


static func _front_center(pos: Vector3i, dir: Vector3i) -> Vector3:
	return Vector3(pos + dir) + _CELL_MID


static func _consume_one(inv: McInventory, slot: int, stack: McStack) -> void:
	var rest := stack.count - 1
	if rest > 0:
		inv.set_slot(slot, stack.with_count(rest))
	else:
		inv.set_slot(slot, McStack.new())


static func _wear_tool(inv: McInventory, slot: int, stack: McStack) -> void:
	if not Mc.items.has(stack.item_id):
		return
	var idef := Mc.items.get_def(stack.item_id)
	if idef.durability <= 0:
		_consume_one(inv, slot, stack)
		return
	var dmg := int(stack.data.get("damage", 0)) + 1
	stack.data["damage"] = dmg
	if dmg >= idef.durability:
		inv.set_slot(slot, McStack.new())
