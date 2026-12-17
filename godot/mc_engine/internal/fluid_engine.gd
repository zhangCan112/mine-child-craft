extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _HORIZ: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
]
const _SIX: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
	Vector3i(0, 1, 0), Vector3i(0, -1, 0),
]
const _BUDGET := 16 * 4

var _due: Dictionary = {}
var _order: Array = []

func clear() -> void:
	_due.clear()
	_order.clear()

func on_edit(pos: Vector3i, old: McBlockState, new: McBlockState, rules_in: Variant = null) -> void:
	var rules: Dictionary = rules_in if rules_in is Dictionary else _rules()
	if rules.is_empty():
		return
	var near_fluid: bool = _is_fluid_state(old) or _is_fluid_state(new)
	if not near_fluid:
		var wmin: int = _Topo._MIN_Y
		var wmax: int = wmin + _Topo._WORLD_H
		for off: Vector3i in _SIX:
			var nb := pos + off
			if nb.y < wmin or nb.y >= wmax:
				continue
			var st: McBlockState = Mc.world.get_block(nb)
			if st != null and not st.is_air() and _is_fluid_state(st):
				near_fluid = true
				break
	if not near_fluid:
		return
	_enqueue_cell(pos, rules)
	for off: Vector3i in _SIX:
		_enqueue_cell(pos + off, rules)

static func _is_fluid_state(st: McBlockState) -> bool:
	if st == null or st.is_air():
		return false
	var d := st.def()
	return d != null and d.is_fluid

func process_tick(now: int) -> void:
	if _order.is_empty():
		return
	var rules := _rules()
	if rules.is_empty():
		clear()
		return
	var snapshot: Array = _order
	_order = []
	_due.clear()
	var settled := 0
	for item: Variant in snapshot:
		var pair: Array = item
		var pos: Vector3i = pair[0]
		var due: int = pair[1]
		if due > now:
			_requeue(pos, due)
			continue
		if settled >= _BUDGET:
			_requeue(pos, now + 1)
			continue
		settled += 1
		_settle(pos, rules)

static func flow_vector(pos: Vector3i) -> Vector3:
	if Mc.world == null:
		return Vector3.ZERO
	var st: McBlockState = Mc.world.get_block(pos)
	if st == null or st.is_air():
		return Vector3.ZERO
	var fid: StringName = st.def_id
	var cur: int = Mc.world.fluid_level(pos)
	var sum := Vector3.ZERO
	for off: Vector3i in _HORIZ:
		var nb := pos + off
		var nb_st: McBlockState = Mc.world.get_block(nb)
		if nb_st == null or nb_st.is_air() or nb_st.def_id != fid:
			continue
		sum += Vector3(off) * float(cur - Mc.world.fluid_level(nb))
	if sum == Vector3.ZERO:
		return Vector3.ZERO
	return sum.normalized() * float(_Rule.value(&"fluid_push_scale"))

func _requeue(pos: Vector3i, due: int) -> void:
	if _due.has(pos):
		return
	_due[pos] = due
	_order.append([pos, due])

func _enqueue_cell(pos: Vector3i, rules: Dictionary) -> void:
	if _due.has(pos) or not _Topo.in_world(pos.y):
		return
	var rate := _rate_at(pos, rules)
	if rate <= 0:
		return
	var due: int = Mc.clock.tick_count + rate
	_due[pos] = due
	_order.append([pos, due])

func _rate_at(pos: Vector3i, rules: Dictionary) -> int:
	var fid: StringName = _fluid_id(Mc.world.get_block(pos), rules)
	if fid != &"":
		return _rate_of(fid, rules)
	for off: Vector3i in _SIX:
		var nb := pos + off
		if not _Topo.in_world(nb.y):
			continue
		var n_fid: StringName = _fluid_id(Mc.world.get_block(nb), rules)
		if n_fid != &"":
			return _rate_of(n_fid, rules)
	return 0

func _rate_of(fid: StringName, rules: Dictionary) -> int:
	var conf_v: Variant = rules.get(String(fid))
	if not (conf_v is Dictionary):
		return 0
	var conf: Dictionary = conf_v
	return int(conf.get("tick_rate", 0))

func _settle(pos: Vector3i, rules: Dictionary) -> void:
	if not _Topo.in_world(pos.y):
		return
	if not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		return
	var st: McBlockState = Mc.world.get_block(pos)
	var fid: StringName = _fluid_id(st, rules)
	if fid == &"":
		return
	var inters: Array = _inters()
	if _interact(pos, fid, inters):
		return
	_advance(pos, fid, rules, inters)

func _rules() -> Dictionary:
	var v: Variant = _Rule.value(&"fluid_rules")
	if v is Dictionary:
		return v
	return {}

func _inters() -> Array:
	var v: Variant = _Rule.value(&"fluid_interactions")
	if v is Array:
		return v
	return []

func _fluid_id(st: McBlockState, rules: Dictionary) -> StringName:
	if st == null or st.is_air():
		return &""
	if rules.has(String(st.def_id)):
		return st.def_id
	return &""

func _id_at(pos: Vector3i) -> StringName:
	if not _Topo.in_world(pos.y):
		return &""
	var st: McBlockState = Mc.world.get_block(pos)
	if st == null or st.is_air():
		return &""
	return st.def_id

func _interact(pos: Vector3i, fid: StringName, inters: Array) -> bool:
	var above := pos + Vector3i(0, 1, 0)
	for rule_v: Variant in inters:
		if not (rule_v is Dictionary):
			continue
		var rule: Dictionary = rule_v
		if String(rule.get("fluid", "")) != String(fid):
			continue
		var touch := StringName(String(rule.get("touch", "")))
		var result := StringName(String(rule.get("result", "")))
		var when := String(rule.get("when", ""))
		if when == "above_is_touch":
			if _id_at(above) == touch:
				_become(pos, result)
				return true
			continue
		if when != "source" and when != "flowing":
			continue
		var cur: int = Mc.world.fluid_level(pos)
		if when == "source" and cur != 8:
			continue
		if when == "flowing" and cur >= 8:
			continue
		if _id_at(above) == touch:
			_become(pos, result)
			return true
		var hit := false
		for off: Vector3i in _HORIZ:
			if _id_at(pos + off) == touch:
				hit = true
				break
		if hit:
			_become(pos, result)
			return true
	return false

func _become(pos: Vector3i, result: StringName) -> void:
	if result == &"" or not Mc.blocks.has(result):
		return
	Mc.world.edit(pos, Mc.blocks.state(result), &"fluid")

func _advance(pos: Vector3i, fid: StringName, rules: Dictionary, inters: Array) -> void:
	var conf_v: Variant = rules.get(String(fid))
	if not (conf_v is Dictionary):
		return
	var conf: Dictionary = conf_v
	var drop: int = int(conf.get("drop", 1))
	var cur: int = Mc.world.fluid_level(pos)
	if cur < 8:
		if _upgrade(pos, fid, conf):
			return
		if _decay(pos, fid, drop, cur):
			return
	_spread_all(pos, fid, conf, drop, cur, rules, inters)

func _upgrade(pos: Vector3i, fid: StringName, conf: Dictionary) -> bool:
	if not bool(conf.get("infinite_source", false)):
		return false
	var need: int = int(conf.get("min_sources", 0))
	var src_cnt := 0
	for off: Vector3i in _HORIZ:
		var nb := pos + off
		if _id_at(nb) == fid and Mc.world.fluid_level(nb) == 8:
			src_cnt += 1
	if src_cnt < need:
		return false
	var below := pos + Vector3i(0, -1, 0)
	if _id_at(below) == fid and Mc.world.fluid_level(below) == 8:
		_write_level(pos, fid, 8)
		return true
	if not _Topo.in_world(below.y):
		return false
	var b_st: McBlockState = Mc.world.get_block(below)
	var b_def: McBlockDef = null
	if b_st != null:
		b_def = b_st.def()
	if b_def != null and b_def.hitbox == "full" and not b_def.is_fluid:
		_write_level(pos, fid, 8)
		return true
	return false

func _decay(pos: Vector3i, fid: StringName, drop: int, cur: int) -> bool:
	var target := 0
	var above := pos + Vector3i(0, 1, 0)
	if _id_at(above) == fid:
		target = maxi(1, 8 - drop)
	else:
		var max_nb := 0
		for off: Vector3i in _HORIZ:
			var nb := pos + off
			if _id_at(nb) == fid:
				max_nb = maxi(max_nb, Mc.world.fluid_level(nb))
		target = max_nb - drop
	if target <= 0:
		Mc.world.edit(pos, McBlockState.new(), &"fluid")
		return true
	if target != cur:
		_write_level(pos, fid, target)
		return true
	return false

func _spread_all(pos: Vector3i, fid: StringName, conf: Dictionary, drop: int, cur: int,
		rules: Dictionary, inters: Array) -> void:
	var below := pos + Vector3i(0, -1, 0)
	if _Topo.in_world(below.y):
		var b_st: McBlockState = Mc.world.get_block(below)
		var b_fid: StringName = _fluid_id(b_st, rules)
		if b_fid != &"" and b_fid != fid:
			_interact(below, b_fid, inters)
			return
		if b_fid == &"" and _can_enter(b_st):
			_pour(below, b_st, fid, maxi(1, 8 - drop))
			if cur < 8:
				return
	if cur <= drop:
		return
	if cur != 8 and _open_below(below, fid, rules):
		return
	_spread_sides(pos, fid, conf, drop, cur, rules, inters)

func _open_below(pos: Vector3i, fid: StringName, rules: Dictionary) -> bool:
	if not _Topo.in_world(pos.y):
		return true
	var st: McBlockState = Mc.world.get_block(pos)
	var f: StringName = _fluid_id(st, rules)
	if f == fid:
		return true
	return f == &"" and _can_enter(st)

func _pour(pos: Vector3i, st: McBlockState, fid: StringName, lvl: int) -> void:
	if st != null and not st.is_air():
		var d: McBlockDef = st.def()
		if d != null and d.support != &"" and d.support != &"none":
			Mc.world.edit(pos, McBlockState.new(), &"entity")
	_write_level(pos, fid, lvl)

func _spread_sides(pos: Vector3i, fid: StringName, conf: Dictionary, drop: int, cur: int,
		rules: Dictionary, inters: Array) -> void:
	var search: int = int(conf.get("flow_search", 4))
	var best: Dictionary = {}
	var dist: Dictionary = {pos: 0}
	var dir_of: Dictionary = {}
	var queue: Array[Vector3i] = []
	for off: Vector3i in _HORIZ:
		var nb := pos + off
		if dist.has(nb) or not _walkable(nb, fid, rules):
			continue
		dist[nb] = 1
		dir_of[nb] = off
		queue.append(nb)
		if _down_ok(nb, fid, rules):
			best[off] = 1
	while not queue.is_empty():
		var cur_pos: Vector3i = queue.pop_front()
		var d: int = dist[cur_pos]
		if d >= search:
			continue
		var first: Vector3i = dir_of[cur_pos]
		for off: Vector3i in _HORIZ:
			var nb2 := cur_pos + off
			if dist.has(nb2) or not _walkable(nb2, fid, rules):
				continue
			dist[nb2] = d + 1
			dir_of[nb2] = first
			queue.append(nb2)
			if _down_ok(nb2, fid, rules):
				var prev: Variant = best.get(first)
				if prev == null or (d + 1) < int(prev):
					best[first] = d + 1
	if best.is_empty():
		var next: int = cur - drop
		for off: Vector3i in _HORIZ:
			_spread_into(pos + off, fid, next, rules, inters)
		return
	var min_d: int = search + 1
	for v: Variant in best.values():
		min_d = mini(min_d, int(v))
	var next_lvl: int = cur - drop
	for off: Vector3i in _HORIZ:
		var hit: Variant = best.get(off)
		if hit != null and int(hit) == min_d:
			_spread_into(pos + off, fid, next_lvl, rules, inters)

func _walkable(pos: Vector3i, fid: StringName, rules: Dictionary) -> bool:
	if not _Topo.in_world(pos.y):
		return false
	if not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		return false
	var st: McBlockState = Mc.world.get_block(pos)
	var f: StringName = _fluid_id(st, rules)
	if f == fid:
		return true
	return f == &"" and _can_enter(st)

func _down_ok(pos: Vector3i, fid: StringName, rules: Dictionary) -> bool:
	var below := pos + Vector3i(0, -1, 0)
	if not _Topo.in_world(below.y):
		return false
	if not Mc.world.is_loaded(Mc.world.chunk_of(below)):
		return false
	var st: McBlockState = Mc.world.get_block(below)
	var f: StringName = _fluid_id(st, rules)
	if f == fid:
		return true
	return f == &"" and _can_enter(st)

func _spread_into(pos: Vector3i, fid: StringName, next: int, rules: Dictionary,
		inters: Array) -> void:
	if not _Topo.in_world(pos.y):
		return
	if not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		return
	var st: McBlockState = Mc.world.get_block(pos)
	var f: StringName = _fluid_id(st, rules)
	if f != &"" and f != fid:
		_interact(pos, f, inters)
		return
	if f == fid:
		if Mc.world.fluid_level(pos) < next:
			_write_level(pos, fid, next)
		return
	if not _can_enter(st):
		return
	_pour(pos, st, fid, next)

func _can_enter(st: McBlockState) -> bool:
	if st == null or st.is_air():
		return true
	var d: McBlockDef = st.def()
	if d == null:
		return true
	if d.is_fluid:
		return false
	if d.is_replaceable:
		return true
	return d.support != &"" and d.support != &"none"

func _write_level(pos: Vector3i, fid: StringName, lvl: int) -> void:
	Mc.world.edit(pos, Mc.blocks.state(fid, {&"level": lvl}), &"fluid")
