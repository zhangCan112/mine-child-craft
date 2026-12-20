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
const _WIRE_DIRS: Array[StringName] = [&"north", &"south", &"west", &"east"]
const _WIRE_VEC: Dictionary = {
	&"north": Vector3i(0, 0, -1), &"south": Vector3i(0, 0, 1),
	&"west": Vector3i(-1, 0, 0), &"east": Vector3i(1, 0, 0),
}
const _UP: Vector3i = Vector3i(0, 1, 0)
const _DOWN: Vector3i = Vector3i(0, -1, 0)
const _NONE: String = "none"
const _SIDE: String = "side"
const _CLIMB: String = "up"

static var _ck_source: Dictionary = {}
static var _ck_cache: Dictionary = {}
static var _sig_source: Dictionary = {}
static var _sig_cache: Dictionary = {}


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
		if _role_is(def, &"plate") and _data_has(data, _POWER_KEY):
			return _stored_power(st, pos, mp)
		return mp if _flag(st, data, _POWERED_KEY) else 0
	if _emits_own_power(def):
		return _own_strong(def, st, data, dir, mp)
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


static func wire_shape(pos: Vector3i) -> Dictionary:
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"wire") or not _wire_has_shape(def):
		return {}
	var sides := {}
	var count := 0
	var only: StringName = &""
	for d: StringName in _WIRE_DIRS:
		var v := _wire_side(pos, d)
		sides[d] = v
		if v != _NONE:
			count += 1
			only = d
	if count == 1:
		sides[_opposite(only)] = _SIDE
	elif count == 0 and not _is_dot(st):
		for d: StringName in _WIRE_DIRS:
			sides[d] = _SIDE
	return sides


static func reshape_wire(pos: Vector3i) -> bool:
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or not _role_is(def, &"wire") or not _wire_has_shape(def):
		return false
	var want := wire_shape(pos)
	var props := {}
	for d: StringName in _WIRE_DIRS:
		if String(st.get_prop(d)) != String(want[d]):
			props[d] = want[d]
	if props.is_empty():
		return false
	return Mc.world.edit(pos, st.with(props), &"pack")


static func wire_points_to(wire_pos: Vector3i, target_pos: Vector3i) -> bool:
	return _wire_feeds(Mc.world.get_block(wire_pos), wire_pos, target_pos)


static func qc_powered(pos: Vector3i, role: StringName) -> bool:
	for role_v: Variant in _qc_roles():
		if (role_v is String or role_v is StringName) and StringName(String(role_v)) == role:
			return is_powered(pos + _UP)
	return false


static func touch_lit_block(def: McBlockDef) -> bool:
	if def == null or not def.properties.has(StringName(_LIT_KEY)):
		return false
	return _listed(&"redstone_touch_lit", def)


static func _listed(key: StringName, def: McBlockDef) -> bool:
	if def == null:
		return false
	var v: Variant = _Rule.value(key)
	if not (v is Array):
		return false
	for key_v: Variant in v:
		if not (key_v is String or key_v is StringName):
			continue
		var entry := String(key_v)
		if entry.begins_with("#"):
			if def.tags.has(StringName(entry.substr(1))):
				return true
		elif key_v == def.id:
			return true
	return false


static func _emits_own_power(def: McBlockDef) -> bool:
	return _is_signal(def) or _listed(&"redstone_touch_signal", def)


static func _is_signal(def: McBlockDef) -> bool:
	if def == null:
		return false
	var tags := _roles()
	if not is_same(tags, _sig_source):
		_sig_source = tags
		_sig_cache.clear()
	var hit: Variant = _sig_cache.get(def.id, null)
	if hit is bool:
		return hit
	var raw: Variant = tags.get(&"signal")
	if raw == null:
		raw = tags.get("signal")
	var res := _raw_matches(def, raw)
	_sig_cache[def.id] = res
	return res


static func _raw_matches(def: McBlockDef, raw: Variant) -> bool:
	if raw is Array:
		for item_v: Variant in raw:
			if (item_v is String or item_v is StringName) and _matches_tag(def, StringName(String(item_v))):
				return true
		return false
	if (raw is String or raw is StringName) and _matches_tag(def, StringName(String(raw))):
		return true
	return false


static func _own_power(def: McBlockDef, data: Dictionary, mp: int) -> int:
	if not _emits_own_power(def) or not _data_has(data, _POWER_KEY):
		return 0
	return clampi(int(_data_get(data, _POWER_KEY, 0)), 0, mp)


static func _own_strong(def: McBlockDef, st: McBlockState, data: Dictionary, dir: Vector3i, mp: int) -> int:
	var own := _own_power(def, data, mp)
	if own <= 0:
		return 0
	var spec := _signal_spec(def)
	if spec == "none" or spec == "wire":
		return 0
	if spec == "":
		return own
	var only: Variant = null
	if spec == "attach":
		only = -_facing(st, data)
	elif spec == "down":
		only = _DOWN
	return own if only == null or only == dir else 0


static func _signal_spec(def: McBlockDef) -> String:
	if def == null:
		return ""
	var table: Variant = _Rule.value(&"redstone_signal_strong")
	var spec: Variant = _entry_at(table, String(def.id)) if table is Dictionary else null
	return String(spec) if (spec is String or spec is StringName) else ""


static func _table_get(table: Dictionary, key: StringName) -> Variant:
	var v: Variant = table.get(key, null)
	if v == null:
		v = table.get(String(key), null)
	return v


static func _qc_roles() -> Array:
	var v: Variant = _Rule.value(&"redstone_qc")
	return v if v is Array else []


static func _connect_kind(def: McBlockDef) -> StringName:
	if def == null:
		return &""
	var table: Dictionary = _Rule.value(&"redstone_wire_connect")
	if not (table is Dictionary):
		table = {}
	if not is_same(table, _ck_source):
		_ck_source = table
		_ck_cache.clear()
	var hit: Variant = _ck_cache.get(def.id, null)
	if hit is StringName:
		return hit
	var kind := &""
	for k: StringName in [&"all_sides", &"axial", &"facing"]:
		var roles: Variant = _table_get(table, k)
		if not (roles is Array):
			continue
		for role_v: Variant in roles:
			if _role_is(def, StringName(String(role_v))):
				kind = k
				break
		if kind != &"":
			break
	_ck_cache[def.id] = kind
	return kind


static func _neighbor_connects(npos: Vector3i, nst: McBlockState, dir: Vector3i) -> bool:
	var ndef := nst.def()
	if ndef == null:
		return false
	var kind := _connect_kind(ndef)
	if kind == &"all_sides":
		return true
	if kind == &"":
		return false
	var facing := _facing(nst, Mc.world.get_block_data(npos))
	if facing.y != 0:
		return false
	if kind == &"axial":
		return facing == dir or facing == -dir
	return facing == -dir


static func _wire_at(pos: Vector3i) -> bool:
	if not _Topo.in_world(pos.y):
		return false
	var def := Mc.world.get_block(pos).def()
	return def != null and _role_is(def, &"wire")


static func _conductor_at(pos: Vector3i) -> bool:
	if not _Topo.in_world(pos.y):
		return false
	var def := Mc.world.get_block(pos).def()
	return def != null and _solid_def(def)


static func _wire_side(pos: Vector3i, dir: StringName) -> String:
	var off: Vector3i = _WIRE_VEC[dir]
	var npos := pos + off
	var nst := Mc.world.get_block(npos)
	if nst != null and not nst.is_air() and _neighbor_connects(npos, nst, off):
		return _SIDE
	if not _conductor_at(pos + _UP) and _wire_at(npos + _UP):
		return _CLIMB
	if _wire_at(npos + _DOWN) and not _conductor_at(npos):
		return _SIDE
	return _NONE


static func _wire_has_shape(def: McBlockDef) -> bool:
	if def == null:
		return false
	for d: StringName in _WIRE_DIRS:
		if not def.properties.has(d):
			return false
	return true


static func _is_dot(st: McBlockState) -> bool:
	var shaped := false
	for d: StringName in _WIRE_DIRS:
		if st.props.has(d):
			shaped = true
		elif String(st.get_prop(d)) != _NONE:
			return false
	return shaped


static func _opposite(d: StringName) -> StringName:
	match d:
		&"north":
			return &"south"
		&"south":
			return &"north"
		&"west":
			return &"east"
	return &"west"


static func _wire_conn(st: McBlockState, d: StringName) -> String:
	var v: Variant = st.get_prop(d)
	return String(v) if v != null else _NONE


static func _wire_feeds(st: McBlockState, wire_pos: Vector3i, target_pos: Vector3i) -> bool:
	if st == null or st.is_air():
		return false
	var def := st.def()
	if def == null or not _role_is(def, &"wire"):
		return false
	var d := target_pos - wire_pos
	if d == _DOWN:
		return true
	if d.y != 0:
		return false
	if not _wire_has_shape(def):
		return true
	for name: StringName in _WIRE_DIRS:
		if _WIRE_VEC[name] == d:
			return _wire_conn(st, name) != _NONE
	return false


static func _wire_peers(pos: Vector3i, st: McBlockState) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var def := st.def()
	if not _wire_has_shape(def):
		for off: Vector3i in _SIX:
			if _wire_at(pos + off):
				out.append(pos + off)
		return out
	for d: StringName in _WIRE_DIRS:
		var conn := _wire_conn(st, d)
		if conn == _NONE:
			continue
		var off: Vector3i = _WIRE_VEC[d]
		if conn == _CLIMB:
			if _wire_at(pos + off + _UP):
				out.append(pos + off + _UP)
		elif _wire_at(pos + off):
			out.append(pos + off)
		elif _wire_at(pos + off + _DOWN):
			out.append(pos + off + _DOWN)
	return out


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
		var cst := Mc.world.get_block(cur)
		var downhill := not _conductor_at(cur + _DOWN)
		for nb in _wire_peers(cur, cst):
			if not network.has(nb):
				continue
			if nb.y < cur.y and downhill:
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
	var powered := _flag(st, data, _POWERED_KEY) if locked else (_input_from(pos - facing, facing, mp, pos) > 0)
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
	var rear := _rear_signal(pos - facing, facing, mp, pos)
	var side := 0
	var perp := Vector3i(facing.z, 0, -facing.x)
	if perp != Vector3i.ZERO:
		side = maxi(_side_input(pos + perp, pos, mp), _side_input(pos - perp, pos, mp))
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
	return _raw_matches(def, raw)


static func _matches_tag(def: McBlockDef, tag: StringName) -> bool:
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


static func _entry_at(table: Dictionary, key: String) -> Variant:
	var v: Variant = table.get(key, table.get(StringName(key), null))
	return null if v == null else v


static func _entry_for(table: Dictionary, def: McBlockDef) -> Variant:
	if def == null or table.is_empty():
		return null
	var hit: Variant = _entry_at(table, String(def.id))
	if hit != null:
		return hit
	for tag: StringName in def.tags:
		hit = _entry_at(table, "#" + String(tag))
		if hit != null:
			return hit
	return null


static func _charged(pos: Vector3i, mp: int) -> int:
	var best := _base_power(pos, mp)
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def == null or _role_is(def, &"wire") or best >= mp:
		return clampi(best, 0, mp)
	if _solid_def(def):
		return clampi(maxi(best, _source_power(pos, mp)), 0, mp)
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


static func _source_power(pos: Vector3i, mp: int, wires: bool = false) -> int:
	var best := 0
	for off: Vector3i in _SIX:
		var nb := pos + off
		if not _Topo.in_world(nb.y):
			continue
		var ndef := Mc.world.get_block(nb).def()
		if ndef != null and _emits_own_power(ndef):
			if not wires and _signal_spec(ndef) == "wire":
				continue
			best = maxi(best, _own_power(ndef, Mc.world.get_block_data(nb), mp))
	return best


static func _conducts_target(def: McBlockDef) -> bool:
	return def != null and def.hitbox == "full" and def.light_opacity >= 15 and _signal_spec(def) == "wire"


static func _fed_power(cell: Vector3i, mp: int) -> int:
	var best := _strong_received(cell, mp)
	for off: Vector3i in _SIX:
		var nb := cell + off
		if not _Topo.in_world(nb.y):
			continue
		var nst := Mc.world.get_block(nb)
		var ndef := nst.def()
		if ndef != null and _role_is(ndef, &"wire") and _wire_feeds(nst, nb, cell):
			best = maxi(best, _stored_power(nst, nb, mp))
	return clampi(best, 0, mp)


static func _base_power(pos: Vector3i, mp: int) -> int:
	var best := _strong_received(pos, mp)
	var st := Mc.world.get_block(pos)
	var def := st.def()
	if def != null:
		best = maxi(best, _own_power(def, Mc.world.get_block_data(pos), mp))
	if def == null or not _solid_def(def):
		best = maxi(best, _source_power(pos, mp))
	for off: Vector3i in _SIX:
		var nb := pos + off
		if not _Topo.in_world(nb.y):
			continue
		var nst := Mc.world.get_block(nb)
		var ndef := nst.def()
		if ndef == null:
			continue
		if _role_is(ndef, &"wire"):
			if _wire_feeds(nst, nb, pos):
				best = maxi(best, _stored_power(nst, nb, mp))
		elif _solid_def(ndef) and _strong_received(nb, mp) > 0:
			best = mp
		elif _conducts_target(ndef) and _own_power(ndef, Mc.world.get_block_data(nb), mp) <= 0 \
				and _fed_power(nb, mp) > 0:
			best = mp
	return clampi(best, 0, mp)


static func _strong_received(pos: Vector3i, mp: int) -> int:
	var best := 0
	for off: Vector3i in _SIX:
		best = maxi(best, strong_power_from(pos + off, -off))
	return clampi(best, 0, mp)


static func _wire_seed(pos: Vector3i, mp: int) -> int:
	var best := maxi(_strong_received(pos, mp), _source_power(pos, mp, true))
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
		for nb in _wire_peers(cur, Mc.world.get_block(cur)):
			if seen.has(nb) or not _Topo.in_world(nb.y) or not _wire_at(nb):
				continue
			if not _wire_has_shape(Mc.world.get_block(origin).def()):
				seen[nb] = true
				queue.append(nb)
				continue
			if _wire_peers(nb, Mc.world.get_block(nb)).has(cur):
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


static func _input_from(cell: Vector3i, dir: Vector3i, mp: int, reader: Vector3i) -> int:
	if not _Topo.in_world(cell.y):
		return 0
	var st := Mc.world.get_block(cell)
	var def := st.def()
	if def == null:
		return 0
	var best := strong_power_from(cell, dir)
	if _role_is(def, &"wire"):
		if _wire_feeds(st, cell, reader):
			best = maxi(best, _stored_power(st, cell, mp))
	elif _emits_own_power(def):
		best = maxi(best, _own_power(def, Mc.world.get_block_data(cell), mp))
	elif _solid_def(def) and _base_power(cell, mp) > 0:
		best = mp
	return clampi(best, 0, mp)


static func _side_input(cell: Vector3i, reader: Vector3i, mp: int) -> int:
	if not _Topo.in_world(cell.y):
		return 0
	var st := Mc.world.get_block(cell)
	var def := st.def()
	if def == null:
		return 0
	var best := 0
	if _role_is(def, &"wire"):
		if _wire_feeds(st, cell, reader):
			best = _stored_power(st, cell, mp)
	elif _role_is(def, &"block") or _role_is(def, &"repeater") or _role_is(def, &"comparator"):
		best = strong_power_from(cell, reader - cell)
	return clampi(best, 0, mp)


static func _rear_signal(rcell: Vector3i, facing: Vector3i, mp: int, reader: Vector3i) -> int:
	if not _Topo.in_world(rcell.y):
		return 0
	var st := Mc.world.get_block(rcell)
	var def := st.def()
	if def == null:
		return 0
	if def.inventory_size > 0:
		return comparator_container_signal(Mc.world.get_container(rcell))
	var measured := _measured(rcell, def, st, mp)
	if measured >= 0:
		return measured
	if _solid_def(def):
		if _base_power(rcell, mp) > 0:
			return mp
		measured = _through_measure(rcell, facing, mp)
		if measured >= 0:
			return measured
	return _input_from(rcell, facing, mp, reader)


static func _measured(cell: Vector3i, def: McBlockDef, st: McBlockState, mp: int) -> int:
	if def.inventory_size > 0:
		return comparator_container_signal(Mc.world.get_container(cell))
	var table: Variant = _Rule.value(&"redstone_measurable")
	if not (table is Dictionary):
		return -1
	var spec: Variant = _entry_for(table, def)
	if not (spec is Dictionary):
		return -1
	var data := Mc.world.get_block_data(cell)
	var prop_v: Variant = (spec as Dictionary).get("prop", null)
	if prop_v is String or prop_v is StringName:
		var v: Variant = st.get_prop(StringName(String(prop_v)))
		if v is bool:
			return mp if bool(v) else 0
		if v is int or v is float:
			return clampi(int(v), 0, mp)
		return 0
	var key_v: Variant = (spec as Dictionary).get("key", null)
	if key_v is String or key_v is StringName:
		return clampi(int(data.get(String(key_v), 0)), 0, mp)
	if String((spec as Dictionary).get("kind", "")) == "page":
		return lectern_signal(cell, data, mp)
	return -1


static func lectern_signal(_cell: Vector3i, data: Dictionary, mp: int) -> int:
	if not data.has("pages"):
		return 0
	var pages := maxi(int(data.get("pages", 0)), 0)
	if pages <= 1:
		return mp if pages == 1 else 0
	var page := clampi(int(data.get("page", 1)), 1, pages)
	return clampi(floori(1.0 + float(page - 1) * float(mp - 1) / float(pages - 1)), 0, mp)


static func _through_measure(rcell: Vector3i, facing: Vector3i, mp: int) -> int:
	var far := rcell - facing
	if not _Topo.in_world(far.y):
		return -1
	var fst := Mc.world.get_block(far)
	var fdef := fst.def()
	if fdef == null or (_solid_def(fdef) and fdef.inventory_size <= 0):
		return -1
	return _measured(far, fdef, fst, mp)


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
