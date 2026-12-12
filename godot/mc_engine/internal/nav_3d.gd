extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const NODE_BUDGET := 16 * 16
const NODE_CAP := 1000
const COST_WATER := 4
const COST_HAZARD_ADJ := 8

class _Ctx extends RefCounted:
	var height := 2
	var max_drop := 3
	var climb := false
	var doors := false
	var avoid := true
	var aquatic := false
	var hz := {}
	var ladder: Array = []

static func find_path(from: Vector3i, to: Vector3i, opts: Dictionary = {}) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var c := _Ctx.new()
	c.height = maxi(int(opts.get("entity_height", c.height)), 1)
	c.max_drop = maxi(int(opts.get("max_drop", c.max_drop)), 1)
	c.climb = bool(opts.get("can_climb", false))
	c.doors = bool(opts.get("can_open_doors", false))
	c.avoid = bool(opts.get("avoid_hazards", true))
	c.aquatic = bool(opts.get("aquatic", false))
	var hz_v: Variant = _Rule.value(&"nav_hazard_tags")
	if hz_v is Dictionary:
		c.hz = hz_v
	var lad_v: Variant = _Rule.value(&"climbable_tags")
	if lad_v is Array:
		c.ladder = lad_v
	var budget := clampi(int(opts.get("max_nodes", NODE_BUDGET)), 1, NODE_CAP)
	if not _standable(from, c) or not _standable(to, c):
		return out
	var g := {from: float(0)}
	var came := {}
	var closed := {}
	var heap: Array = []
	_push(heap, [float(_h(from, to)), float(0), from])
	var used := 0
	while not heap.is_empty():
		var top: Array = _pop(heap)
		var cell: Vector3i = top[2]
		if cell == to:
			return _build(to, came)
		if closed.has(cell):
			continue
		closed[cell] = true
		used += 1
		if used >= budget:
			return out
		var base: float = top[1]
		for n_v: Variant in _neighbors(cell, c):
			var n: Vector3i = n_v
			if closed.has(n):
				continue
			var step := _cell_cost(n, c)
			if step < float(0):
				continue
			var ng := base + step
			var old: Variant = g.get(n)
			if old != null and float(old) <= ng:
				continue
			g[n] = ng
			came[n] = cell
			_push(heap, [ng + float(_h(n, to)), ng, n])
	return out

static func _neighbors(cell: Vector3i, c: _Ctx) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for d_v: Variant in [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]:
		var d: Vector3i = d_v
		var side := cell + d
		if _standable(side, c):
			out.append(side)
		var up := side + Vector3i(0, 1, 0)
		if _headroom(cell, c) and _standable(up, c):
			out.append(up)
		var drop := 1
		while drop <= c.max_drop:
			var low := side + Vector3i(0, -drop, 0)
			if _standable(low, c) and _drop_clear(cell, low, c):
				out.append(low)
			drop += 1
	if c.climb and (_climb_at(cell, c) or _climb_at(cell + Vector3i(0, 1, 0), c)):
		var cup := cell + Vector3i(0, 1, 0)
		if _standable(cup, c):
			out.append(cup)
		var cdn := cell + Vector3i(0, -1, 0)
		if _standable(cdn, c):
			out.append(cdn)
	return out

static func _standable(cell: Vector3i, c: _Ctx) -> bool:
	if not Mc.world.is_loaded(Mc.world.chunk_of(cell)):
		return false
	for dy in c.height:
		if not _open(Vector3i(cell.x, cell.y + dy, cell.z), c):
			return false
	if c.climb and _climb_at(cell, c):
		return true
	return _supported(cell)

static func _supported(cell: Vector3i) -> bool:
	var below := cell + Vector3i(0, -1, 0)
	if not Mc.world.is_loaded(Mc.world.chunk_of(below)):
		return false
	var st := Mc.world.get_block(below)
	if st.is_air() or Mc.world.fluid_level(below) >= 0:
		return false
	var bd := Mc.blocks.get_def(st.def_id)
	if bd == null:
		return false
	return bd.hitbox != "none"

static func _open(cell: Vector3i, c: _Ctx) -> bool:
	var st := Mc.world.get_block(cell)
	if st.is_air():
		return true
	var bd := Mc.blocks.get_def(st.def_id)
	if bd == null:
		return false
	if bd.is_fluid:
		return not _def_lethal(bd, c)
	if bd.is_replaceable or bd.hitbox == "none":
		return not _def_lethal(bd, c)
	if bd.hitbox == "door":
		return c.doors or bool(st.get_prop(&"open"))
	if c.climb and bd.hitbox == "ladder":
		return true
	return false

static func _climb_at(cell: Vector3i, c: _Ctx) -> bool:
	if c.ladder.is_empty():
		return false
	var st := Mc.world.get_block(cell)
	if st.is_air():
		return false
	var bd := Mc.blocks.get_def(st.def_id)
	if bd == null:
		return false
	for t: StringName in bd.tags:
		if c.ladder.has(t):
			return true
	return false

static func _cell_cost(cell: Vector3i, c: _Ctx) -> float:
	var st := Mc.world.get_block(cell)
	if not st.is_air():
		var bd := Mc.blocks.get_def(st.def_id)
		if bd != null and _def_lethal(bd, c):
			return -1.0
	var cost := 1.0
	if not c.aquatic and Mc.world.fluid_level(cell) >= 0:
		cost += float(COST_WATER)
	if c.avoid and _hazard_near(cell, c):
		cost += float(COST_HAZARD_ADJ)
	return cost

static func _hazard_near(cell: Vector3i, c: _Ctx) -> bool:
	for d_v: Variant in [Vector3i(1, 0, 0), Vector3i(-1, 0, 0), Vector3i(0, 0, 1), Vector3i(0, 0, -1)]:
		var st := Mc.world.get_block(cell + d_v)
		if st.is_air():
			continue
		var bd := Mc.blocks.get_def(st.def_id)
		if bd != null and _def_lethal(bd, c):
			return true
	return false

static func _def_lethal(bd: McBlockDef, c: _Ctx) -> bool:
	var danger: Variant = c.hz.get("danger")
	for t: StringName in bd.tags:
		if _list_has(danger, t):
			return true
	return bool(c.hz.get("avoid_fluid_emission", true)) and bd.is_fluid and _emission(bd) > 0

static func _emission(bd: McBlockDef) -> int:
	if bd.light_emission_lit >= 0:
		return maxi(bd.light_emission, bd.light_emission_lit)
	return bd.light_emission

static func _list_has(v: Variant, t: StringName) -> bool:
	if v is Array:
		return (v as Array).has(t)
	if v is Dictionary:
		return (v as Dictionary).has(t)
	return false

static func _headroom(cell: Vector3i, c: _Ctx) -> bool:
	return _open(Vector3i(cell.x, cell.y + c.height, cell.z), c)

static func _drop_clear(from: Vector3i, to: Vector3i, c: _Ctx) -> bool:
	var y := to.y + c.height
	var top := from.y + c.height
	while y < top:
		if not _open(Vector3i(to.x, y, to.z), c):
			return false
		y += 1
	return true

static func _h(a: Vector3i, b: Vector3i) -> int:
	return absi(a.x - b.x) + absi(a.y - b.y) + absi(a.z - b.z)

static func _build(cell: Vector3i, came: Dictionary) -> Array[Dictionary]:
	var rev: Array[Vector3i] = []
	var cur := cell
	var walking := true
	while walking:
		rev.append(cur)
		var prev_v: Variant = came.get(cur)
		if prev_v is Vector3i:
			cur = prev_v
		else:
			walking = false
	rev.reverse()
	var out: Array[Dictionary] = []
	for i in rev.size():
		var p := rev[i]
		var jump := false
		var climb := false
		if i > 0:
			var d := p - rev[i - 1]
			if d.x == 0 and d.z == 0:
				climb = true
			elif d.y == 1:
				jump = true
		out.append({"pos": Vector3(float(p.x) + 0.5, float(p.y), float(p.z) + 0.5),
			"jump": jump, "climb": climb})
	return out

static func _push(heap: Array, item: Array) -> void:
	heap.append(item)
	var i := heap.size() - 1
	while i > 0:
		var p := (i - 1) >> 1
		if float(heap[p][0]) <= float(item[0]):
			break
		heap[i] = heap[p]
		i = p
	heap[i] = item

static func _pop(heap: Array) -> Array:
	var top: Array = heap[0]
	var last: Array = heap[heap.size() - 1]
	var n := heap.size() - 1
	heap.remove_at(n)
	if n == 0:
		return top
	heap[0] = last
	var i := 0
	var l := (i << 1) + 1
	while l < n:
		var m := l
		var r := l + 1
		if r < n and float(heap[r][0]) < float(heap[l][0]):
			m = r
		if float(heap[m][0]) < float(last[0]):
			heap[i] = heap[m]
			i = m
			l = (i << 1) + 1
		else:
			break
	heap[i] = last
	return top
