extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Shapes := preload("res://mc_engine/internal/rail_shapes.gd")
const _Redstone := preload("res://mc_engine/internal/redstone_engine.gd")

const _NEXT_KEY: StringName = &"next_tick"
const _ITEM_ID: StringName = &"mc:item"
const _UP: Vector3i = Vector3i(0, 1, 0)
const _CELL_MID: Vector3 = Vector3(0.5, 0.5, 0.5)
const _TICKS_PER_SECOND: int = 20
const _DETECTOR_SIGNAL: int = 15
const _STOP_EPS: float = 0.5 * 0.5 * 0.5 * 0.5
const _TOP: StringName = &"top"
const _SIDE: StringName = &"side"
const _BOTTOM: StringName = &"bottom"
const _FULL_HITBOX: String = "full"
const _FUEL_FILTER: String = "@fuel"
const _SOURCE_LEVEL: int = 8
const _DOWN: Vector3i = Vector3i(0, -1, 0)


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
	var pushed := _push_to(src, pos + facing, _face_of(facing))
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
		var res := _run_behaviors(pos, dir, src, slot, stack, rng)
		if not res.is_empty():
			return res
	return _transfer_or_throw(pos, dir, src, slot, stack)


static func step_minecart(pos: Vector3, vel: Vector3, rail_kind: StringName, shape: StringName,
		powered: bool, opts: Dictionary = {}) -> Dictionary:
	var still := {"vel": vel, "detector_signal": 0, "on_rail": false}
	var max_s := float(_Rule.value(&"rail_max_speed"))
	var boost := float(_Rule.value(&"rail_boost_accel"))
	if max_s <= 0 or boost <= 0:
		return still
	var ends := _Shapes.ends_of(shape)
	if ends.is_empty():
		return still
	if _Shapes.is_curve(shape):
		return _curve_step(pos, vel, ends, max_s)
	var axis := _Shapes.axis_of(shape)
	var along := vel.dot(axis)
	var sig := 0
	var furnace := float(opts.get("furnace", 0))
	if rail_kind == &"powered":
		if powered:
			if absf(along) < boost * 0.5:
				var start: Vector3 = opts.get("start", Vector3.ZERO)
				var s := signf(start.dot(axis))
				along = boost * (s if s != float(0) else 1.0)
			else:
				along += boost * signf(along)
		elif furnace > 0:
			pass
		else:
			along *= 0.5
			if absf(along) <= _STOP_EPS:
				along = 0
	elif rail_kind == &"detector":
		sig = _DETECTOR_SIGNAL
	if furnace > 0:
		var facing: Vector3 = opts.get("facing", Vector3.ZERO)
		var fs := signf(facing.dot(axis))
		if fs != float(0):
			along = furnace * fs
	var drag := float(opts.get("drag", 1.0))
	if drag < 1.0:
		along *= drag
	var push: Vector3 = opts.get("push", Vector3.ZERO)
	if push.length_squared() > float(0):
		var ps := signf(push.dot(axis))
		if ps * along < float(0):
			along += ps * push.length()
		elif ps != float(0):
			along = ps * maxf(absf(along), push.length())
	along = clampf(along, -max_s, max_s)
	return {"vel": axis * along, "detector_signal": sig, "on_rail": true,
		"asc": Vector3(_Shapes.ascent_of(shape)), "axis": axis}


static func _curve_step(pos: Vector3, vel: Vector3, ends: Array[Vector3i], max_s: float) -> Dictionary:
	var speed := minf(vel.length(), max_s)
	if speed <= float(0):
		return {"vel": Vector3.ZERO, "detector_signal": 0, "on_rail": true, "asc": Vector3.ZERO,
			"axis": Vector3.ZERO}
	var in_x := absf(vel.x) >= absf(vel.z)
	var heading := Vector3(signf(vel.x), float(0), float(0)) if in_x \
		else Vector3(float(0), float(0), signf(vel.z))
	var ahead := Vector3i.ZERO
	var best := float(-1)
	for d: Vector3i in ends:
		var dot := Vector3(d).dot(heading)
		if dot > best:
			best = dot
			ahead = d
	var center := Vector3(floorf(pos.x) + 0.5, pos.y, floorf(pos.z) + 0.5)
	var to_center := (center - pos).dot(heading)
	var out_v := Vector3.ZERO
	if to_center <= float(0):
		out_v = Vector3(ahead) * speed
	elif to_center < speed:
		out_v = heading * to_center + Vector3(ahead) * (speed - to_center)
	else:
		out_v = heading * speed
	return {"vel": out_v, "detector_signal": 0, "on_rail": true, "asc": Vector3.ZERO,
		"axis": Vector3(absi(ahead.x), float(0), absi(ahead.z))}


static func cart_drag(cart: McEntity) -> float:
	var spec_v: Variant = _Rule.value(&"minecart_drag")
	if not (spec_v is Dictionary) or (spec_v as Dictionary).is_empty():
		return 1.0
	var kind := String(cart_kind(cart.def))
	if kind != "chest" and kind != "hopper":
		return 1.0
	var spec: Dictionary = spec_v
	var inv := cart_container(cart)
	var fill := _Redstone.comparator_container_signal(inv) if inv != null else 0
	var mp := int(_Rule.value(&"redstone_max_power"))
	return clampf(float(spec.get("keep", 1.0)) + float(spec.get("per_level", 0)) * float(mp - fill),
		float(0), 1.0)


static func cart_kind(def: McEntityDef) -> StringName:
	if def == null:
		return &""
	var table_v: Variant = _Rule.value(&"redstone_minecarts")
	if not (table_v is Dictionary):
		return &""
	var spec_v: Variant = (table_v as Dictionary).get(String(def.id), null)
	if spec_v is Dictionary:
		var kind_v: Variant = (spec_v as Dictionary).get("kind", &"")
		return StringName(String(kind_v)) if kind_v is String or kind_v is StringName else &""
	return &""


static func cart_container(cart: McEntity) -> McInventory:
	var spec := container_spec(cart)
	if spec.is_empty():
		return null
	var inv_v: Variant = cart.data.get("container", null)
	if is_instance_valid(inv_v) and inv_v is McInventory:
		return inv_v
	var inv := McInventory.new(int(spec.get("size", 0)))
	if inv.size <= 0:
		return null
	cart.data["container"] = inv
	return inv


static func container_spec(cart: McEntity) -> Dictionary:
	if cart == null:
		return {}
	return container_spec_of(cart.def)


static func container_spec_of(def: McEntityDef) -> Dictionary:
	if def == null:
		return {}
	var table_v: Variant = _Rule.value(&"entity_containers")
	if not (table_v is Dictionary):
		return {}
	var spec_v: Variant = (table_v as Dictionary).get(String(def.id), null)
	return spec_v if spec_v is Dictionary else {}


static func cart_tick(cart: McEntity, cell: Vector3i) -> void:
	var dmg := int(cart.data.get("damage", 0))
	if dmg > 0:
		cart.data["damage"] = dmg - 1
	if int(cart.data.get("_fire", 0)) > 0:
		ignite_cart(cart)
	match String(cart_kind(cart.def)):
		"hopper":
			_hopper_cart_tick(cart, cell)
		"furnace":
			_furnace_cart_tick(cart)
		"tnt":
			_tnt_cart_tick(cart)


static func _hopper_cart_tick(cart: McEntity, cell: Vector3i) -> bool:
	if not bool(cart.data.get("enabled", true)):
		return false
	var rate := maxi(int(_Rule.value(&"hopper_minecart_rate")), 0)
	if rate <= 0:
		return false
	var src := cart_container(cart)
	if src == null:
		return false
	var moved := false
	for i in range(rate):
		var up := Mc.world.get_container(cell + _UP)
		var ok := false
		if up != null:
			ok = _pull_slots(up, _extract_slots(cell + _UP, up.size), src)
		else:
			ok = _suck_above(src, cell)
		if not ok:
			break
		moved = true
	return moved


static func _furnace_cart_tick(cart: McEntity) -> void:
	var fuel := int(cart.data.get("fuel", 0))
	if fuel <= 0:
		return
	cart.data["fuel"] = fuel - 1
	var origin := cart.global_position
	var v: Vector3 = cart.velocity / float(_TICKS_PER_SECOND)
	if v.length_squared() <= float(0):
		return
	for other in Mc.entities.all():
		if other == cart or not is_instance_valid(other) or other.def == null \
				or other.def.physics_kind != &"rail":
			continue
		var delta: Vector3 = other.global_position - origin
		if absf(delta.y) > 1.0 or delta.length() > 1.0:
			continue
		if delta.normalized().dot(v.normalized()) < float(0):
			continue
		other.data["ride_drive"] = v


static func _tnt_cart_tick(cart: McEntity) -> void:
	if not cart.data.has("fuse"):
		return
	var left := int(cart.data["fuse"]) - 1
	if left > 0:
		cart.data["fuse"] = left
		return
	cart_explode(cart)


static func ignite_cart(cart: McEntity) -> void:
	if cart == null or not is_instance_valid(cart) or cart.data.has("fuse"):
		return
	if String(cart_kind(cart.def)) != "tnt":
		return
	cart.data["fuse"] = maxi(int(_Rule.value(&"tnt_minecart_fuse_ticks")), 1)


static func cart_explode(cart: McEntity) -> void:
	cart.data["no_loot"] = true
	cart.data.erase("fuse")
	var power := float(_Rule.value(&"tnt_power"))
	var at := cart.global_position
	cart.despawn(false)
	if power > 0:
		Mc.world.explode(at, power, cart)


static func _face_of(step: Vector3i) -> StringName:
	if step.y < 0:
		return _TOP
	if step.y > 0:
		return _BOTTOM
	return _SIDE


static func _push_to(src: McInventory, dst_pos: Vector3i, face: StringName) -> bool:
	var dst := Mc.world.get_container(dst_pos)
	if dst == null:
		return false
	for i in range(src.size):
		if _insert(src, i, dst, dst_pos, face):
			return true
	return false


static func _insert(src: McInventory, slot: int, dst: McInventory, dst_pos: Vector3i,
		face: StringName) -> bool:
	var stack := src.get_slot(slot)
	if stack.is_empty():
		return false
	var groups: Variant = _insert_groups(dst_pos, face)
	if groups == null:
		if dst.add(stack.with_count(1)) > 0:
			return false
	elif not _place_routed(dst, stack, groups):
		return false
	_take_one(src, slot, stack)
	return true


static func _insert_groups(dst_pos: Vector3i, face: StringName) -> Variant:
	var route := _route_for(dst_pos)
	if not route.has("insert"):
		return null
	var insert_v: Variant = route["insert"]
	if not (insert_v is Dictionary) or not (insert_v as Dictionary).has(String(face)):
		return []
	return _as_groups((insert_v as Dictionary)[String(face)])


static func _place_routed(dst: McInventory, stack: McStack, groups: Array) -> bool:
	for group_v: Variant in groups:
		if not (group_v is Dictionary):
			continue
		var group: Dictionary = group_v
		if not _items_allow(group.get("items"), stack.item_id):
			continue
		if _place_in_slots(dst, stack, _slots_of(group)):
			return true
	return false


static func _place_in_slots(dst: McInventory, stack: McStack, slots: Array[int]) -> bool:
	var mx := _max_stack_of(stack.item_id)
	for i in slots:
		if i < 0 or i >= dst.size:
			continue
		var cur := dst.get_slot(i)
		if not cur.is_empty() and cur.item_id == stack.item_id and cur.data == stack.data \
				and cur.count < mx:
			dst.set_slot(i, cur.with_count(cur.count + 1))
			return true
	for i in slots:
		if i >= 0 and i < dst.size and dst.get_slot(i).is_empty():
			dst.set_slot(i, stack.with_count(1))
			return true
	return false


static func _max_stack_of(id: StringName) -> int:
	if Mc.items.has(id):
		return (Mc.items.get_def(id) as McItemDef).max_stack
	return McItemDef.new().max_stack


static func _route_for(pos: Vector3i) -> Dictionary:
	var table: Variant = _Rule.value(&"hopper_routing")
	if not (table is Dictionary):
		return {}
	var st := Mc.world.get_block(pos)
	var def := st.def() if st != null else null
	if def == null:
		return {}
	for key_v: Variant in (table as Dictionary).keys():
		if _block_has_key(def, String(key_v)):
			var entry: Variant = table[key_v]
			return entry if entry is Dictionary else {}
	return {}


static func _block_has_key(def: McBlockDef, key: String) -> bool:
	if key.begins_with("#"):
		return def.tags.has(StringName(key.substr(1)))
	return String(def.id) == key


static func _as_groups(spec: Variant) -> Array:
	var out: Array = []
	if spec is Dictionary:
		out.append(spec)
	elif spec is Array:
		var arr: Array = spec
		var all_slots := not arr.is_empty()
		for item_v: Variant in arr:
			if not _is_number(item_v):
				all_slots = false
				break
		if all_slots:
			out.append({"slots": arr})
		else:
			for item_v: Variant in arr:
				if item_v is Dictionary:
					out.append(item_v)
				elif item_v is Array:
					out.append({"slots": item_v})
	return out


static func _slots_of(group: Dictionary) -> Array[int]:
	var out: Array[int] = []
	var v: Variant = group.get("slots")
	if v is Array:
		for x_v: Variant in (v as Array):
			if _is_number(x_v):
				out.append(int(x_v))
	return out


static func _items_allow(spec: Variant, item_id: StringName) -> bool:
	if not (spec is Array):
		return true
	for entry_v: Variant in (spec as Array):
		if not (entry_v is String):
			continue
		var entry: String = entry_v
		if entry == _FUEL_FILTER:
			if Mc.recipes.fuel_ticks(item_id) > 0:
				return true
		elif not entry.begins_with("@") and _match(entry, item_id):
			return true
	return false


static func _is_number(v: Variant) -> bool:
	return v is int or v is float


static func _pull_from(src: McInventory, pos: Vector3i) -> bool:
	var up_pos := pos + _UP
	var up := Mc.world.get_container(up_pos)
	if up != null:
		return _pull_slots(up, _extract_slots(up_pos, up.size), src)
	return _suck_above(src, pos)


static func _pull_slots(up: McInventory, slots: Array[int], src: McInventory) -> bool:
	for i in slots:
		if i < 0 or i >= up.size:
			continue
		var stack := up.get_slot(i)
		if stack.is_empty():
			continue
		if src.add(stack.with_count(1)) > 0:
			continue
		_take_one(up, i, stack)
		return true
	return false


static func _extract_slots(pos: Vector3i, size: int) -> Array[int]:
	var out: Array[int] = []
	var v: Variant = _route_for(pos).get("extract")
	if v is Array:
		for x_v: Variant in (v as Array):
			if _is_number(x_v):
				out.append(int(x_v))
	if out.is_empty():
		for i in range(size):
			out.append(i)
	return out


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


static func _take_one(src: McInventory, slot: int, stack: McStack) -> void:
	var rest := stack.count - 1
	if rest > 0:
		src.set_slot(slot, stack.with_count(rest))
	else:
		src.set_slot(slot, McStack.new())


static func _filled_slots(inv: McInventory) -> Array[int]:
	var out: Array[int] = []
	for i in range(inv.size):
		if not inv.get_slot(i).is_empty():
			out.append(i)
	return out


static func _run_behaviors(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack, rng: RandomNumberGenerator) -> Dictionary:
	var table: Variant = _Rule.value(&"dispenser_behaviors")
	if not (table is Array):
		return {}
	for row_v: Variant in (table as Array):
		if not (row_v is Dictionary):
			continue
		var row: Dictionary = row_v
		if not _match(String(row.get("match", "")), stack.item_id):
			continue
		for act_v: Variant in _actions_of(row):
			var res := _run_action(act_v, pos, dir, inv, slot, stack, rng)
			if not res.is_empty():
				return res
	return {}


static func _match(spec: String, item_id: StringName) -> bool:
	if spec.begins_with("#"):
		return Mc.items.in_tag(StringName(spec.substr(1))).has(item_id)
	return String(item_id) == spec


static func _actions_of(row: Dictionary) -> Array:
	var v: Variant = row.get("actions")
	var out: Array = []
	if v is Array:
		for act_v: Variant in (v as Array):
			if act_v is Dictionary:
				out.append(act_v)
	elif row.get("action") is String:
		out.append(row)
	return out


static func _run_action(act_v: Variant, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack, rng: RandomNumberGenerator) -> Dictionary:
	if not (act_v is Dictionary):
		return {}
	var act: Dictionary = act_v
	match StringName(String(act.get("action", ""))):
		&"launch_projectile":
			return _act_launch(act, pos, dir, inv, slot, stack, rng)
		&"place_block":
			return _act_place_block(act, pos, dir, inv, slot, stack)
		&"prime_block":
			return _act_prime_block(act, pos, dir, inv, slot, stack)
		&"spawn_primed":
			return _act_spawn_primed(act, pos, dir, inv, slot, stack)
		&"spawn_entity":
			return _act_spawn_entity(act, pos, dir, inv, slot, stack)
		&"place_fluid":
			return _act_place_fluid(act, pos, dir, inv, slot, stack)
		&"take_fluid":
			return _act_take_fluid(act, pos, dir, inv, slot, stack)
	push_warning("automation_rails：未知的发射器动作「%s」，跳过" % String(act.get("action", "")))
	return {}


static func _act_launch(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack, rng: RandomNumberGenerator) -> Dictionary:
	var entity := _id_of(act, "entity")
	if entity == &"":
		return {}
	var data := {}
	var damage_rule := _str_of(act, "damage")
	if damage_rule != "":
		var range_v: Variant = _Rule.value(StringName(damage_rule))
		if range_v is Array and (range_v as Array).size() > 1:
			data["damage"] = rng.randf_range(float((range_v as Array)[0]),
				float((range_v as Array)[1]))
	var rules_v: Variant = act.get("rules")
	if rules_v is Dictionary:
		for key_v: Variant in (rules_v as Dictionary).keys():
			data[String(key_v)] = _Rule.value(StringName(String(rules_v[key_v])))
	var carry_v: Variant = act.get("carry")
	if carry_v is Array:
		for key_v: Variant in (carry_v as Array):
			var key := String(key_v)
			if stack.data.has(key):
				data[key] = stack.data[key]
	var proj := Mc.entities.spawn(entity, _front_center(pos, dir), data)
	if proj == null:
		return {}
	var speed_rule := _str_of(act, "speed")
	if speed_rule != "":
		proj.launch(Vector3(dir) * float(_Rule.value(StringName(speed_rule))))
	_consume_one(inv, slot, stack)
	return {"fired": true, "slot": slot}


static func _act_place_block(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack) -> Dictionary:
	var block := _id_of(act, "block")
	var front := pos + dir
	if block == &"" or not Mc.blocks.has(block) or not Mc.world.get_block(front).is_air():
		return {}
	if bool(act.get("needs_support", false)) and not _has_support(front):
		return {}
	if not Mc.world.edit(front, Mc.blocks.state(block), &"entity"):
		return {}
	_use_up(inv, slot, stack, bool(act.get("wear", false)))
	return {"fired": true, "slot": slot}


static func _has_support(pos: Vector3i) -> bool:
	var below := Mc.world.get_block(pos + _DOWN)
	var def := below.def() if below != null else null
	return def != null and def.hitbox == _FULL_HITBOX


static func _act_prime_block(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack) -> Dictionary:
	var block := _id_of(act, "block")
	var front := pos + dir
	if block == &"" or Mc.world.get_block(front).def_id != block:
		return {}
	var ent := _spawn_primed(_id_of(act, "entity"), _str_of(act, "fuse"), block, pos, dir)
	if ent == null:
		return {}
	if not Mc.world.edit(front, McBlockState.new(), &"pack"):
		ent.despawn(false)
		return {}
	_use_up(inv, slot, stack, bool(act.get("wear", false)))
	return {"fired": true, "slot": slot}


static func _act_spawn_primed(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack) -> Dictionary:
	var ent := _spawn_primed(_id_of(act, "entity"), _str_of(act, "fuse"), _id_of(act, "block"),
		pos, dir)
	if ent == null:
		return {}
	_consume_one(inv, slot, stack)
	return {"fired": true, "slot": slot}


static func _spawn_primed(entity: StringName, fuse_rule: String, block: StringName,
		pos: Vector3i, dir: Vector3i) -> McEntity:
	if entity == &"":
		return null
	var fuse := int(_Rule.value(StringName(fuse_rule))) if fuse_rule != "" else 0
	return Mc.entities.spawn(entity, _front_center(pos, dir), {"fuse": fuse, "block_id": block})


static func _act_spawn_entity(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack) -> Dictionary:
	var entity := _id_of(act, "entity")
	if entity == &"":
		return {}
	var tag := _str_of(act, "on_tag")
	var front := pos + dir
	if tag.begins_with("#"):
		var st := Mc.world.get_block(front)
		var def := st.def() if st != null else null
		if def == null or not def.tags.has(StringName(tag.substr(1))):
			return {}
	if Mc.entities.spawn(entity, _front_center(pos, dir), {}) == null:
		return {}
	_consume_one(inv, slot, stack)
	return {"fired": true, "slot": slot}


static func _act_place_fluid(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack) -> Dictionary:
	var fluid := _id_of(act, "fluid")
	var front := pos + dir
	if fluid == &"" or not Mc.blocks.has(fluid) or not Mc.world.get_block(front).is_air():
		return {}
	if not Mc.world.edit(front, Mc.blocks.state(fluid), &"entity"):
		return {}
	var leaves := _id_of(act, "leaves")
	_consume_one(inv, slot, stack)
	if leaves != &"":
		_give_or_drop(inv, leaves, pos, dir)
	return {"fired": true, "slot": slot}


static func _act_take_fluid(act: Dictionary, pos: Vector3i, dir: Vector3i, inv: McInventory,
		slot: int, stack: McStack) -> Dictionary:
	var fluids: Variant = act.get("fluids")
	var front := pos + dir
	if not (fluids is Dictionary) or Mc.world.fluid_level(front) != _SOURCE_LEVEL:
		return {}
	var gives := StringName(String((fluids as Dictionary).get(
		String(Mc.world.get_block(front).def_id), "")))
	if gives == &"" or not Mc.items.has(gives):
		return {}
	if not Mc.world.edit(front, McBlockState.new(), &"pack"):
		return {}
	_consume_one(inv, slot, stack)
	_give_or_drop(inv, gives, pos, dir)
	return {"fired": true, "slot": slot}


static func _give_or_drop(inv: McInventory, id: StringName, pos: Vector3i, dir: Vector3i) -> void:
	if inv.add(Mc.items.stack(id, 1)) > 0:
		Mc.entities.spawn(_ITEM_ID, _front_center(pos, dir), {
			"stack": {"item_id": String(id), "count": 1, "data": {}},
		})


static func _id_of(act: Dictionary, key: String) -> StringName:
	var v: Variant = act.get(key)
	return StringName(String(v)) if v is String else &""


static func _str_of(act: Dictionary, key: String) -> String:
	var v: Variant = act.get(key)
	return v if v is String else ""


static func _transfer_or_throw(pos: Vector3i, dir: Vector3i, inv: McInventory, slot: int,
		stack: McStack) -> Dictionary:
	var dst_pos := pos + dir
	var dst := Mc.world.get_container(dst_pos)
	if dst != null:
		if _insert(inv, slot, dst, dst_pos, _face_of(dir)):
			return {"fired": true, "slot": slot}
		return {"fired": false, "slot": -1}
	return _throw(pos, dir, inv, slot, stack)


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


static func _use_up(inv: McInventory, slot: int, stack: McStack, wear: bool) -> void:
	if wear:
		_wear_tool(inv, slot, stack)
	else:
		_consume_one(inv, slot, stack)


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
