extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _MOVED: StringName = &"moved"

const _SIX: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
	Vector3i(0, 1, 0), Vector3i(0, -1, 0),
]

static func resolve_push(piston_pos: Vector3i, dir: Vector3i, retracting: bool = false) -> Dictionary:
	var fail := {"ok": false, "move": [], "destroy": []}
	var limit: int = int(_Rule.value(&"piston_push_limit"))
	if limit <= 0:
		return fail
	var md: Vector3i = -dir if retracting else dir
	var start: Vector3i = piston_pos + dir * 2
	if not retracting:
		start = piston_pos + dir
	var pending: Array = [[start, true]]
	var seen: Dictionary = {}
	var move: Array[Vector3i] = []
	var destroy: Array[Vector3i] = []
	var tags: Array[String] = _immovable_tags()
	var groups: Dictionary = _slime_groups()
	while not pending.is_empty():
		var item: Array = pending.pop_front()
		var c: Vector3i = item[0]
		if seen.has(c):
			continue
		seen[c] = true
		if c == piston_pos:
			return fail
		if not Mc.world.is_loaded(Mc.world.chunk_of(c)):
			return fail
		var st: McBlockState = Mc.world.get_block(c)
		if st == null or st.is_air():
			continue
		var d: McBlockDef = st.def()
		if d == null:
			return fail
		if _is_soft(d):
			if bool(item[1]):
				destroy.append(c)
			continue
		if _is_immovable(d, c, tags):
			return fail
		move.append(c)
		if move.size() > limit:
			return fail
		pending.append([c + md, true])
		var group_v: Variant = groups.get(String(st.def_id))
		if group_v == null:
			continue
		var group: String = String(group_v)
		for off: Vector3i in _SIX:
			var n: Vector3i = c + off
			if n == piston_pos or seen.has(n):
				continue
			var nst: McBlockState = Mc.world.get_block(n)
			if nst == null or nst.is_air():
				continue
			var nd: McBlockDef = nst.def()
			if nd == null:
				continue
			var ng_v: Variant = groups.get(String(nst.def_id))
			if ng_v != null and String(ng_v) != group:
				continue
			if _is_soft(nd):
				continue
			if _is_immovable(nd, n, tags):
				continue
			pending.append([n, false])
	move.sort_custom(func(a: Vector3i, b: Vector3i) -> bool:
		return _proj(a, md) > _proj(b, md))
	return {"ok": true, "move": move, "destroy": destroy}

static func extend(piston_pos: Vector3i, dir: Vector3i, sticky: bool = false) -> Dictionary:
	var res := resolve_push(piston_pos, dir, false)
	if not bool(res.ok):
		return {"ok": false, "moved": 0, "destroyed": 0}
	var move: Array[Vector3i] = res.move
	var destroy: Array[Vector3i] = res.destroy
	_execute(move, destroy, dir)
	var pd: Dictionary = Mc.world.get_block_data(piston_pos)
	pd["extended"] = true
	Mc.world.set_block_data(piston_pos, pd)
	return {"ok": true, "moved": move.size(), "destroyed": destroy.size()}

static func retract(piston_pos: Vector3i, dir: Vector3i, sticky: bool = false,
		short_pulse: bool = false) -> Dictionary:
	var pd: Dictionary = Mc.world.get_block_data(piston_pos)
	pd["extended"] = false
	Mc.world.set_block_data(piston_pos, pd)
	if not sticky or short_pulse:
		return {"ok": true, "pulled": 0}
	var res := resolve_push(piston_pos, dir, true)
	if not bool(res.ok):
		return {"ok": true, "pulled": 0}
	var move: Array[Vector3i] = res.move
	var destroy: Array[Vector3i] = res.destroy
	_execute(move, destroy, -dir)
	return {"ok": true, "pulled": move.size()}

static func _execute(move: Array[Vector3i], destroy: Array[Vector3i], md: Vector3i) -> void:
	var snap: Dictionary = {}
	var members: Dictionary = {}
	for c: Vector3i in move:
		members[c] = true
		snap[c] = [Mc.world.get_block(c), Mc.world.get_block_data(c)]
	for d: Vector3i in destroy:
		Mc.world.edit(d, McBlockState.new(), &"entity")
	var ordered: Array[Vector3i] = []
	ordered.assign(move)
	ordered.sort_custom(func(a: Vector3i, b: Vector3i) -> bool:
		return _proj(a, md) > _proj(b, md))
	for c: Vector3i in ordered:
		var item: Array = snap[c]
		var tgt: Vector3i = c + md
		Mc.world.edit(tgt, item[0], _MOVED)
		Mc.world.set_block_data(tgt, item[1])
	for c: Vector3i in ordered:
		if members.has(c - md):
			continue
		Mc.world.edit(c, McBlockState.new(), _MOVED)
		Mc.world.set_block_data(c, {})

static func _is_soft(d: McBlockDef) -> bool:
	return d.is_replaceable or (d.support != &"" and d.support != &"none")

static func _is_immovable(d: McBlockDef, pos: Vector3i, tags: Array[String]) -> bool:
	if d.hardness < 0:
		return true
	if d.inventory_size > 0:
		return true
	for t: String in tags:
		if d.tags.has(StringName(t)):
			return true
	if _immovable_blocks().has(d.id):
		return true
	if bool(Mc.world.get_block_data(pos).get("extended", false)):
		return true
	return false

static func _immovable_blocks() -> Dictionary:
	var out: Dictionary = {}
	var v: Variant = _Rule.value(&"piston_immovable_blocks")
	if v is Array:
		for id_v: Variant in v:
			if id_v is String or id_v is StringName:
				out[StringName(String(id_v))] = true
	return out

static func _immovable_tags() -> Array[String]:
	var out: Array[String] = []
	var v: Variant = _Rule.value(&"piston_immovable_tags")
	if v is Array:
		for t: Variant in v:
			out.append(String(t))
	return out

static func _slime_groups() -> Dictionary:
	var v: Variant = _Rule.value(&"piston_slime_blocks")
	if not (v is Dictionary):
		return {}
	var out: Dictionary = {}
	for k: Variant in v:
		out[String(k)] = String(v[k])
	return out

static func _proj(c: Vector3i, md: Vector3i) -> int:
	return c.x * md.x + c.y * md.y + c.z * md.z
