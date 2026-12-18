extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _SIX: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
	Vector3i(0, 1, 0), Vector3i(0, -1, 0),
]
const _POWER_KEY: String = "power"
const _LIT_KEY: String = "lit"
const _POWERED_KEY: String = "powered"
const _LOCKED_KEY: String = "locked"
const _OUTPUT_KEY: String = "output_power"
const _PULSE_KEY: String = "pulse_ticks"
const _DELAY_DATA: String = "delay"
const _DELAY_KEY: StringName = &"delay"
const _FACING_KEY: StringName = &"facing"
const _ATTACH_KEY: StringName = &"attach"
const _MODE_DATA: String = "mode"
const _MODE_KEY: StringName = &"mode"


static func strong_power_from(pos: Vector3i, dir: Vector3i) -> int:
	var mp := _max_power()
	if mp <= 0:
		return 0
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null:
		return 0
	var data := Mc.world.get_block_data(pos)
	if _role_is(def, &"block"):
		return mp
	if _role_is(def, &"lever") or _role_is(def, &"button") or _role_is(def, &"plate"):
		return mp if _flag(st, data, _POWERED_KEY) else 0
	if _role_is(def, &"torch"):
		if dir == _attach_dir(st, data):
			return 0
		return mp if _lit(st, data) else 0
	if _role_is(def, &"repeater"):
		if dir != _facing(st, data):
			return 0
		return mp if _flag(st, data, _POWERED_KEY) else 0
	if _role_is(def, &"comparator"):
		if dir != _facing(st, data):
			return 0
		return clampi(int(_data_get(data, _OUTPUT_KEY, 0)), 0, mp)
	if _role_is(def, &"observer"):
		if dir != _facing(st, data):
			return 0
		return mp if _flag(st, data, _POWERED_KEY) else 0
	if _role_is(def, &"detector"):
		return mp if _flag(st, data, _POWERED_KEY) else 0
	return 0


static func weak_power_at(pos: Vector3i) -> int:
	var mp := _max_power()
	if mp <= 0:
		return 0
	return _charged(pos, mp)


static func is_powered(pos: Vector3i) -> bool:
	return weak_power_at(pos) > 0


static func propagate_wire(origin: Vector3i) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var mp := _max_power()
	if mp <= 0:
		return out
	var ost := Mc.world.get_block(origin)
	var odef := ost.def()
	if odef == null or not _role_is(odef, &"wire"):
		return out
	var network := _collect_network(origin)
	var dist := {}
	var queue: Array[Vector3i] = []
	for wpos: Vector3i in network.keys():
		var seed_v := _wire_seed(wpos, mp)
		if seed_v > 0:
			dist[wpos] = seed_v
			queue.append(wpos)
	while not queue.is_empty():
		var cur: Vector3i = queue.pop_front()
		var cur_p := int(dist.get(cur, 0))
		if cur_p <= 1:
			continue
		for off: Vector3i in _SIX:
			var nb := cur + off
			if not network.has(nb):
				continue
			var cand := cur_p - 1
			if int(dist.get(nb, -1)) >= cand:
				continue
			dist[nb] = cand
			queue.append(nb)
	for wpos: Vector3i in network.keys():
		if _write_power(wpos, int(dist.get(wpos, 0)), mp):
			out.append(wpos)
	return out


static func torch_target(pos: Vector3i) -> bool:
	var mp := _max_power()
	if mp <= 0:
		return false
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"torch"):
		return false
	return weak_power_at(pos + _attach_dir(st, Mc.world.get_block_data(pos))) <= 0


static func evaluate_torch(pos: Vector3i) -> bool:
	var mp := _max_power()
	if mp <= 0:
		return false
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"torch"):
		return false
	var data := Mc.world.get_block_data(pos)
	var was := _lit(st, data)
	var now := torch_target(pos)
	data[_LIT_KEY] = now
	Mc.world.set_block_data(pos, data)
	return was != now


static func repeater_target(pos: Vector3i) -> Dictionary:
	var off := {"powered": false, "locked": false, "delay_ticks": 0}
	var mp := _max_power()
	if mp <= 0:
		return off
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"repeater"):
		return off
	var data := Mc.world.get_block_data(pos)
	var facing := _facing(st, data)
	var locked := _side_locked(pos, facing, mp)
	var powered := _flag(st, data, _POWERED_KEY) if locked else (_input_from(pos - facing, facing, mp) > 0)
	return {
		"powered": powered,
		"locked": locked,
		"delay_ticks": _delay(st, data) * int(_Rule.value(&"redstone_repeater_unit")),
	}


static func evaluate_repeater(pos: Vector3i) -> Dictionary:
	var mp := _max_power()
	if mp <= 0:
		return {"powered": false, "locked": false, "delay_ticks": 0}
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"repeater"):
		return {"powered": false, "locked": false, "delay_ticks": 0}
	var data := Mc.world.get_block_data(pos)
	var res := repeater_target(pos)
	data[_POWERED_KEY] = bool(res["powered"])
	data[_LOCKED_KEY] = bool(res["locked"])
	Mc.world.set_block_data(pos, data)
	return res


static func comparator_container_signal(inv: McInventory) -> int:
	var mp := _max_power()
	if mp <= 0:
		return 0
	if inv == null or inv.size <= 0:
		return 0
	var sum: float = 0
	for i in range(inv.size):
		var stack := inv.get_slot(i)
		if stack == null or stack.is_empty():
			continue
		sum += float(stack.count) / float(_max_stack(stack.item_id))
	if sum <= 0:
		return 0
	return clampi(floori(1.0 + float(15 - 1) * sum / float(inv.size)), 1, 15)


static func evaluate_comparator(pos: Vector3i) -> int:
	var mp := _max_power()
	if mp <= 0:
		return 0
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"comparator"):
		return 0
	var data := Mc.world.get_block_data(pos)
	var facing := _facing(st, data)
	var rear := _rear_signal(pos - facing, facing, mp)
	var side := 0
	var perp := Vector3i(facing.z, 0, -facing.x)
	if perp != Vector3i.ZERO:
		side = maxi(_input_from(pos + perp, -perp, mp), _input_from(pos - perp, perp, mp))
	var res := rear
	if _read_mode(st, data) == "subtract":
		res = maxi(rear - side, 0)
	elif rear < side:
		res = 0
	res = clampi(res, 0, mp)
	data[_OUTPUT_KEY] = res
	Mc.world.set_block_data(pos, data)
	return res


static func trigger_observer(pos: Vector3i) -> Dictionary:
	var mp := _max_power()
	if mp <= 0:
		return {"powered": false, "pulse_ticks": 0}
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"observer"):
		return {"powered": false, "pulse_ticks": 0}
	var data := Mc.world.get_block_data(pos)
	data[_POWERED_KEY] = true
	data[_PULSE_KEY] = 1
	Mc.world.set_block_data(pos, data)
	return {"powered": true, "pulse_ticks": 1}


static func update_lamp(pos: Vector3i) -> bool:
	var mp := _max_power()
	if mp <= 0:
		return false
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"lamp"):
		return false
	var lit := weak_power_at(pos) > 0
	var data := Mc.world.get_block_data(pos)
	data[_LIT_KEY] = lit
	Mc.world.set_block_data(pos, data)
	return lit


static func _max_power() -> int:
	return int(_Rule.value(&"redstone_max_power"))


static func _roles() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_tags")
	if v is Dictionary:
		return v
	return {}


static func _role_is(def: McBlockDef, role: StringName) -> bool:
	var tags := _roles()
	if tags.is_empty():
		return false
	var raw: Variant = tags.get(role)
	if raw == null:
		raw = tags.get(String(role))
	if not (raw is String) and not (raw is StringName):
		return false
	var tag := StringName(String(raw))
	return def.id == tag or def.tags.has(tag)


static func _solid_def(def: McBlockDef) -> bool:
	if def.hitbox != "full" or def.light_opacity < 15:
		return false
	for role: Variant in _roles().keys():
		if _role_is(def, StringName(String(role))):
			return false
	return not _nonconductor(def)


static func _nonconductors() -> Array:
	var v: Variant = _Rule.value(&"redstone_nonconductors")
	return v if v is Array else []


static func _nonconductor(def: McBlockDef) -> bool:
	var keys: Array = _nonconductors()
	if keys.is_empty():
		return false
	for key_v: Variant in keys:
		var key := String(key_v)
		if key.begins_with("#"):
			if def.tags.has(StringName(key.substr(1))):
				return true
		elif key_v == def.id:
			return true
	return false


static func _reactors() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_reactors")
	return v if v is Dictionary else {}


static func reactor_spec(def: McBlockDef) -> Dictionary:
	if def == null:
		return {}
	var table: Dictionary = _reactors()
	if table.is_empty():
		return {}
	var hit: Variant = _spec_at(table, String(def.id))
	if hit is Dictionary:
		return hit
	for tag: StringName in def.tags:
		hit = _spec_at(table, "#" + String(tag))
		if hit is Dictionary:
			return hit
	return {}


static func _spec_at(table: Dictionary, key: String) -> Variant:
	var v: Variant = table.get(key, table.get(StringName(key), null))
	return v if v is Dictionary else null


static func _charged(pos: Vector3i, mp: int) -> int:
	var best := _base_power(pos, mp)
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or _role_is(def, &"wire") or _solid_def(def) or best >= mp:
		return clampi(best, 0, mp)
	for off: Vector3i in _SIX:
		var nb := pos + off
		if not _Topo.in_world(nb.y):
			continue
		var nst := Mc.world.get_block(nb)
		var ndef := nst.def()
		if ndef == null or not _solid_def(ndef):
			continue
		if _base_power(nb, mp) > 0:
			return mp
	return clampi(best, 0, mp)


static func _base_power(pos: Vector3i, mp: int) -> int:
	var best := _strong_received(pos, mp)
	for off: Vector3i in _SIX:
		var nb := pos + off
		if not _Topo.in_world(nb.y):
			continue
		var nst := Mc.world.get_block(nb)
		var ndef := nst.def()
		if ndef == null:
			continue
		if _role_is(ndef, &"wire"):
			best = maxi(best, _stored_power(nst, nb, mp))
			continue
		if _solid_def(ndef) and _strong_received(nb, mp) > 0:
			best = mp
	return clampi(best, 0, mp)


static func _strong_received(pos: Vector3i, mp: int) -> int:
	var best := 0
	for off: Vector3i in _SIX:
		best = maxi(best, strong_power_from(pos + off, -off))
	return clampi(best, 0, mp)


static func _wire_seed(pos: Vector3i, mp: int) -> int:
	var best := _strong_received(pos, mp)
	for off: Vector3i in _SIX:
		var nb := pos + off
		if not _Topo.in_world(nb.y):
			continue
		var nst := Mc.world.get_block(nb)
		var ndef := nst.def()
		if ndef == null or not _solid_def(ndef):
			continue
		if _strong_received(nb, mp) > 0:
			best = maxi(best, mp)
	return clampi(best, 0, mp)


static func _collect_network(origin: Vector3i) -> Dictionary:
	var seen := {origin: true}
	var queue: Array[Vector3i] = [origin]
	while not queue.is_empty():
		var cur: Vector3i = queue.pop_front()
		for off: Vector3i in _SIX:
			var nb := cur + off
			if seen.has(nb) or not _Topo.in_world(nb.y):
				continue
			var st := Mc.world.get_block(nb)
			var def := st.def()
			if def == null or not _role_is(def, &"wire"):
				continue
			seen[nb] = true
			queue.append(nb)
	return seen


static func _write_power(pos: Vector3i, value: int, mp: int) -> bool:
	var cur := _stored_power(Mc.world.get_block(pos), pos, mp)
	var val := clampi(value, 0, mp)
	if cur == val:
		return false
	var data := Mc.world.get_block_data(pos)
	data[_POWER_KEY] = val
	Mc.world.set_block_data(pos, data)
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def != null and def.properties.has(_POWER_KEY):
		Mc.world.edit(pos, st.with({_POWER_KEY: val}), &"pack")
	return true


static func _stored_power(st: McBlockState, pos: Vector3i, mp: int) -> int:
	var data := Mc.world.get_block_data(pos)
	if _data_has(data, _POWER_KEY):
		return clampi(int(_data_get(data, _POWER_KEY)), 0, mp)
	var v: Variant = st.get_prop(_POWER_KEY)
	if v is int:
		return clampi(int(v), 0, mp)
	return 0


static func _input_from(cell: Vector3i, dir: Vector3i, mp: int) -> int:
	if not _Topo.in_world(cell.y):
		return 0
	var st := Mc.world.get_block(cell)
	var def := st.def()
	if def == null:
		return 0
	var best := strong_power_from(cell, dir)
	if _role_is(def, &"wire"):
		best = maxi(best, _stored_power(st, cell, mp))
	elif _solid_def(def) and _base_power(cell, mp) > 0:
		best = mp
	return clampi(best, 0, mp)


static func _rear_signal(rcell: Vector3i, facing: Vector3i, mp: int) -> int:
	if not _Topo.in_world(rcell.y):
		return 0
	var st := Mc.world.get_block(rcell)
	var def := st.def()
	if def == null:
		return 0
	if def.inventory_size > 0:
		return comparator_container_signal(Mc.world.get_container(rcell))
	return _input_from(rcell, facing, mp)


static func _side_locked(pos: Vector3i, facing: Vector3i, mp: int) -> bool:
	var perp := Vector3i(facing.z, 0, -facing.x)
	if perp == Vector3i.ZERO:
		return false
	for side: Vector3i in [perp, -perp]:
		var scell := pos + side
		var st := Mc.world.get_block(scell)
		var def := st.def()
		if def == null:
			continue
		var data := Mc.world.get_block_data(scell)
		if _role_is(def, &"repeater"):
			if scell + _facing(st, data) != pos:
				continue
			if _flag(st, data, _POWERED_KEY):
				return true
		elif _role_is(def, &"comparator"):
			if scell + _facing(st, data) != pos:
				continue
			if clampi(int(_data_get(data, _OUTPUT_KEY, 0)), 0, mp) > 0:
				return true
	return false


static func _max_stack(id: StringName) -> int:
	if Mc.items.has(id):
		return (Mc.items.get_def(id) as McItemDef).max_stack
	return McItemDef.new().max_stack


static func _flag(st: McBlockState, data: Dictionary, key: String) -> bool:
	if _data_has(data, key):
		return bool(_data_get(data, key))
	var v: Variant = st.get_prop(StringName(key))
	if v != null:
		return bool(v)
	return false


static func _lit(st: McBlockState, data: Dictionary) -> bool:
	if _data_has(data, _LIT_KEY):
		return bool(_data_get(data, _LIT_KEY))
	var v: Variant = st.get_prop(_LIT_KEY)
	if v != null:
		return bool(v)
	return true


static func _delay(st: McBlockState, data: Dictionary) -> int:
	if _data_has(data, _DELAY_DATA):
		return clampi(int(_data_get(data, _DELAY_DATA)), 1, 4)
	var v: Variant = st.get_prop(_DELAY_KEY)
	if v is int:
		return clampi(int(v), 1, 4)
	return 1


static func _read_mode(st: McBlockState, data: Dictionary) -> String:
	if _data_has(data, _MODE_DATA):
		return String(_data_get(data, _MODE_DATA))
	var v: Variant = st.get_prop(_MODE_KEY)
	if v != null:
		return String(v)
	return "compare"


static func _facing(st: McBlockState, data: Dictionary) -> Vector3i:
	match _read_name(st, data, _FACING_KEY):
		"south":
			return Vector3i(0, 0, 1)
		"west":
			return Vector3i(-1, 0, 0)
		"east":
			return Vector3i(1, 0, 0)
		"up":
			return Vector3i(0, 1, 0)
		"down":
			return Vector3i(0, -1, 0)
		_:
			return Vector3i(0, 0, -1)


static func _attach_dir(st: McBlockState, data: Dictionary) -> Vector3i:
	match _read_name(st, data, _ATTACH_KEY):
		"ceiling":
			return Vector3i(0, 1, 0)
		"north":
			return Vector3i(0, 0, -1)
		"south":
			return Vector3i(0, 0, 1)
		"west":
			return Vector3i(-1, 0, 0)
		"east":
			return Vector3i(1, 0, 0)
		_:
			return Vector3i(0, -1, 0)


static func _read_name(st: McBlockState, data: Dictionary, key: StringName) -> String:
	var v: Variant = _data_get(data, String(key))
	if v == null:
		v = st.get_prop(key)
	if v == null:
		return ""
	return String(v)


static func _data_has(data: Dictionary, key: String) -> bool:
	return data.has(key) or data.has(StringName(key))


static func _data_get(data: Dictionary, key: String, fallback: Variant = null) -> Variant:
	if data.has(key):
		return data[key]
	return data.get(StringName(key), fallback)
