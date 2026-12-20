extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")

const NODE_BUDGET := 16 * 16
const NODE_CAP := 1000
const COST_WATER := 4
const COST_HAZARD_ADJ := 8
const _SEC_SHIFT := 4
const _SEC_MASK := 15
const _SEC_ROW := 16
const _COL_GENERATED := 2
const _MIN_Y := _Topo._MIN_Y
const _MAX_Y_EXCL := _Topo._MIN_Y + _Topo._WORLD_H

const _F_AIR := 1
const _F_LETHAL := 2
const _F_FLUID := 4
const _F_OPEN := 8
const _F_DOOR := 16
const _F_LADDER := 16 * 2
const _F_CLIMB := 16 * 4
const _F_SUPPORT := 16 * 8
const _F_AIR_OPEN := _F_AIR | _F_OPEN

static var _bound_world = null
static var _bound_cols: Dictionary = {}
static var _memo: Array = []
static var _hz_cur = null
static var _ladder_cur = null
static var _chunk_watch := false
const _MEMO_N := 16
const _O_CLIMB := 1
const _O_DOORS := 2
const _O_AVOID := 4
const _O_AQUATIC := 8

static func bind_world(w, cols: Dictionary) -> void:
	_bound_world = w
	_bound_cols = cols
	note_world_change()
	if not _chunk_watch and Mc.world != null:
		_chunk_watch = true
		Mc.world.chunk_ready.connect(_on_chunk_ready)

static func note_world_change() -> void:
	_memo.clear()

static func _on_chunk_ready(_cx: int, _cz: int) -> void:
	_memo.clear()

const _HORIZ4: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
]

class _Ctx extends RefCounted:
	var height := 2
	var max_drop := 3
	var climb := false
	var doors := false
	var avoid := true
	var aquatic := false
	var hz := {}
	var ladder: Array = []
	var danger_set := {}
	var ladder_set := {}
	var door_set := {}
	var avoid_fluid_em := true
	var cols: Variant = null
	var sec_bits := {}
	var sec_mask := {}
	var stand_cache := {}
	var cost_cache := {}
	var sets_ready := false
	var use_cache := false
	var last_col_valid := false
	var last_cx := 0
	var last_cz := 0
	var last_col: Variant = null
	var last_sy := -1
	var last_sec: Variant = null
	var last_pb := PackedByteArray()
	var last_mask := 0
	var last_sec_mask := 0

static func _prep_ctx(c: _Ctx) -> void:
	if c.sets_ready:
		return
	c.sets_ready = true
	c.avoid_fluid_em = bool(c.hz.get("avoid_fluid_emission", true))
	var d_v: Variant = c.hz.get("danger")
	if d_v is Array:
		for t: Variant in (d_v as Array):
			c.danger_set[StringName(String(t))] = true
	elif d_v is Dictionary:
		for t: Variant in (d_v as Dictionary).keys():
			c.danger_set[StringName(String(t))] = true
	for t: Variant in c.ladder:
		c.ladder_set[StringName(String(t))] = true
	var doors: Variant = _Rule.value(&"door_opener_blocks")
	if doors is Array:
		for key_v: Variant in doors:
			if key_v is String or key_v is StringName:
				c.door_set[String(key_v).trim_prefix("#")] = true
	c.cols = _bound_cols if (_bound_world == Mc.world and Mc.world != null) else null

static func hazard_ctx(hz: Variant) -> _Ctx:
	var c := _Ctx.new()
	if hz is Dictionary:
		c.hz = hz
	_prep_ctx(c)
	return c

static func state_lethal(st: McBlockState, c: _Ctx) -> bool:
	return (_state_bits(st, c) & _F_LETHAL) != 0

static func state_supports(st: McBlockState, c: _Ctx) -> bool:
	return (_state_bits(st, c) & _F_SUPPORT) != 0

static func _pal_bits(sec, c: _Ctx) -> PackedByteArray:
	var sid: int = sec.get_instance_id()
	var n: int = sec.pal.size()
	var cached: Variant = c.sec_bits.get(sid)
	if cached is PackedByteArray and (cached as PackedByteArray).size() == n:
		c.last_mask = int(c.sec_mask.get(sid, _F_AIR_OPEN))
		return cached as PackedByteArray
	var out := PackedByteArray()
	out.resize(n)
	out[0] = _F_AIR_OPEN
	var mask := _F_AIR_OPEN
	for i in range(1, n):
		var b := _state_bits(sec.pal[i], c)
		out[i] = b
		mask |= b
	c.sec_bits[sid] = out
	c.sec_mask[sid] = mask
	c.last_mask = mask
	return out

static func _state_bits(st: McBlockState, c: _Ctx) -> int:
	if st == null or st.is_air():
		return _F_AIR_OPEN
	var bd := st.def()
	if bd == null:
		return 0
	var bits := 0
	var lethal := false
	if not c.danger_set.is_empty():
		for t: StringName in bd.tags:
			if c.danger_set.has(t):
				lethal = true
				break
	if not lethal and c.avoid_fluid_em and bd.is_fluid and _emission(bd) > 0:
		lethal = true
	if lethal:
		bits |= _F_LETHAL
	if bd.is_fluid:
		bits |= _F_FLUID
		if not lethal:
			bits |= _F_OPEN
	else:
		var hb: String = "none" if _BlockShapes.is_decal(bd) else bd.hitbox
		if hb != "none":
			bits |= _F_SUPPORT
		if bd.is_replaceable or hb == "none":
			if not lethal:
				bits |= _F_OPEN
		elif hb == "door":
			if bool(st.get_prop(&"open")):
				bits |= _F_OPEN
			elif _door_passable(c, bd):
				bits |= _F_DOOR
		elif hb == "ladder":
			bits |= _F_LADDER
	if not c.ladder_set.is_empty():
		for t: StringName in bd.tags:
			if c.ladder_set.has(t):
				bits |= _F_CLIMB
				break
	return bits

static func _door_passable(c: _Ctx, bd: McBlockDef) -> bool:
	if c.door_set.is_empty():
		return true
	if c.door_set.has(String(bd.id)):
		return true
	for t: StringName in bd.tags:
		if c.door_set.has(String(t)):
			return true
	return false

static func _cell_bits(cell: Vector3i, c: _Ctx) -> int:
	if cell.y < _MIN_Y or cell.y >= _MAX_Y_EXCL:
		c.last_mask = _F_AIR_OPEN
		return _F_AIR_OPEN
	var cx: int = cell.x >> _SEC_SHIFT
	var cz: int = cell.z >> _SEC_SHIFT
	if c.cols is Dictionary:
		var col: Variant
		if c.last_col_valid and cx == c.last_cx and cz == c.last_cz:
			col = c.last_col
		else:
			col = (c.cols as Dictionary).get(Vector2i(cx, cz))
			c.last_col_valid = true
			c.last_cx = cx
			c.last_cz = cz
			c.last_col = col
			c.last_sy = -1
			c.last_sec = null
		if col == null or col.state < _COL_GENERATED:
			c.last_mask = _F_AIR_OPEN
			return -1
		var sy: int = (cell.y - _MIN_Y) >> _SEC_SHIFT
		var sec: Variant
		var pb: PackedByteArray
		if sy == c.last_sy and (c.last_sec == null or c.last_pb.size() == c.last_sec.pal.size()):
			sec = c.last_sec
			if sec == null:
				c.last_mask = _F_AIR_OPEN
				return _F_AIR_OPEN
			pb = c.last_pb
			c.last_mask = c.last_sec_mask
		else:
			sec = col.sections[sy]
			c.last_sy = sy
			c.last_sec = sec
			if sec == null:
				c.last_mask = _F_AIR_OPEN
				return _F_AIR_OPEN
			pb = _pal_bits(sec, c)
			c.last_pb = pb
			c.last_sec_mask = c.last_mask
		var idx: int = (cell.x & _SEC_MASK) + _SEC_ROW * ((cell.z & _SEC_MASK) \
			+ _SEC_ROW * ((cell.y - _MIN_Y) & _SEC_MASK))
		return pb[sec.ids[idx]]
	var cc := Vector2i(cx, cz)
	if not Mc.world.is_loaded(cc):
		c.last_mask = _F_AIR_OPEN
		return -1
	var bits: int = _state_bits(Mc.world.get_block(cell), c)
	c.last_mask = bits
	return bits

static func _same_rule(a: Variant, b: Variant) -> bool:
	if is_same(a, b):
		return true
	if a is Dictionary and b is Dictionary:
		return a == b
	return a is Array and b is Array and a == b

static func find_path(from: Vector3i, to: Vector3i, opts: Dictionary = {}) -> Array[Dictionary]:
	var flags := _O_AVOID
	if bool(opts.get("can_climb", false)):
		flags |= _O_CLIMB
	if bool(opts.get("can_open_doors", false)):
		flags |= _O_DOORS
	if not bool(opts.get("avoid_hazards", true)):
		flags &= ~_O_AVOID
	if bool(opts.get("aquatic", false)):
		flags |= _O_AQUATIC
	return find_path_packed(from, to, Vector4i(maxi(int(opts.get("entity_height", 2)), 1),
		maxi(int(opts.get("max_drop", 3)), 1), clampi(int(opts.get("max_nodes", NODE_BUDGET)), 1, NODE_CAP), flags))

static func pack_opts(height: int, climb: bool, doors: bool, aquatic: bool, budget: int) -> Vector4i:
	var flags := _O_AVOID
	if climb:
		flags |= _O_CLIMB
	if doors:
		flags |= _O_DOORS
	if aquatic:
		flags |= _O_AQUATIC
	return Vector4i(maxi(height, 1), 3, clampi(budget, 1, NODE_CAP), flags)

static func find_path_packed(from: Vector3i, to: Vector3i, ov: Vector4i) -> Array[Dictionary]:
	var hz_v: Variant = _Rule.value(&"nav_hazard_tags")
	var lad_v: Variant = _Rule.value(&"climbable_tags")
	if not _same_rule(hz_v, _hz_cur) or not _same_rule(lad_v, _ladder_cur):
		_hz_cur = hz_v
		_ladder_cur = lad_v
		_memo.clear()
	for i in range(_memo.size()):
		var m: Dictionary = _memo[i]
		if m.src == from and m.dst == to and m.opt == ov:
			_memo.remove_at(i)
			_memo.push_front(m)
			return (m.path as Array[Dictionary]).duplicate()
	var c := _Ctx.new()
	c.height = ov.x
	c.max_drop = ov.y
	c.climb = (ov.w & _O_CLIMB) != 0
	c.doors = (ov.w & _O_DOORS) != 0
	c.avoid = (ov.w & _O_AVOID) != 0
	c.aquatic = (ov.w & _O_AQUATIC) != 0
	if hz_v is Dictionary:
		c.hz = hz_v
	if lad_v is Array:
		c.ladder = lad_v
	_prep_ctx(c)
	c.use_cache = true
	var out := _search(from, to, c, ov.z)
	_memo.push_front({"src": from, "dst": to, "opt": ov, "path": out})
	if _memo.size() > _MEMO_N:
		_memo.pop_back()
	return out.duplicate()

static func _search(from: Vector3i, to: Vector3i, c: _Ctx, budget: int) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if _h(from, to) >= budget:
		return out
	if not _standable(from, c) or not _standable(to, c):
		return out
	var g := {from: float(0)}
	var came := {}
	var closed := {}
	var hf: Array[float] = []
	var hg: Array[float] = []
	var hp: Array[Vector3i] = []
	_hpush(hf, hg, hp, float(_h(from, to)), float(0), from)
	var used := 0
	var nbs: Array[Vector3i] = []
	while not hp.is_empty():
		var base := hg[0]
		var cell := hp[0]
		_hpop(hf, hg, hp)
		if cell == to:
			return _build(to, came)
		if closed.has(cell):
			continue
		closed[cell] = true
		used += 1
		if used >= budget:
			return out
		nbs.clear()
		_collect_neighbors(cell, c, nbs)
		for n: Vector3i in nbs:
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
			_hpush(hf, hg, hp, ng + float(_h(n, to)), ng, n)
	return out

static func _collect_neighbors(cell: Vector3i, c: _Ctx, out: Array[Vector3i]) -> void:
	var head_checked := false
	var head_ok := false
	var own_mask := 0
	if c.climb:
		_cell_bits(cell, c)
		own_mask = c.last_mask
	for d: Vector3i in _HORIZ4:
		var side := cell + d
		var b_side := _cell_bits(side, c)
		var side_open := _bits_open(b_side, c)
		var check_up := (b_side >= 0 and (b_side & _F_SUPPORT) != 0)
		if side_open:
			var side_clear := true
			for dy in range(1, c.height):
				if not _bits_open(_cell_bits(Vector3i(side.x, side.y + dy, side.z), c), c):
					side_clear = false
					break
			if side_clear:
				var b_below := _cell_bits(Vector3i(side.x, side.y - 1, side.z), c)
				var side_stand := (c.climb and (b_side & _F_CLIMB) != 0) \
					or (b_below >= 0 and (b_below & _F_SUPPORT) != 0)
				c.stand_cache[side] = side_stand
				if side_stand:
					out.append(side)
				if _bits_open(b_below, c):
					var cur_b := b_below
					for drop in range(1, c.max_drop + 1):
						var ly := side.y - drop
						var low := Vector3i(side.x, ly, side.z)
						var next_b := _cell_bits(Vector3i(side.x, ly - 1, side.z), c)
						var low_stand := (c.climb and (cur_b & _F_CLIMB) != 0) \
							or (next_b >= 0 and (next_b & _F_SUPPORT) != 0)
						c.stand_cache[low] = low_stand
						if low_stand:
							out.append(low)
						if not _bits_open(next_b, c):
							break
						cur_b = next_b
			if not check_up and c.climb and (own_mask & _F_CLIMB) != 0:
				check_up = true
		if check_up:
			if not head_checked:
				head_checked = true
				head_ok = _headroom(cell, c)
			if head_ok:
				var up := side + Vector3i(0, 1, 0)
				if _standable(up, c):
					out.append(up)
	if c.climb and (_climb_at(cell, c) or _climb_at(cell + Vector3i(0, 1, 0), c)):
		var cup := cell + Vector3i(0, 1, 0)
		if _standable(cup, c):
			out.append(cup)
		var cdn := cell + Vector3i(0, -1, 0)
		if _standable(cdn, c):
			out.append(cdn)

static func _bits_open(bits: int, c: _Ctx) -> bool:
	if bits < 0:
		return false
	if (bits & _F_OPEN) != 0:
		return true
	if c.doors and (bits & _F_DOOR) != 0:
		return true
	if c.climb and (bits & _F_LADDER) != 0:
		return true
	return false

static func _standable(cell: Vector3i, c: _Ctx) -> bool:
	var cached: Variant = c.stand_cache.get(cell)
	if cached != null:
		return bool(cached)
	var b0 := _cell_bits(cell, c)
	if not _bits_open(b0, c):
		c.stand_cache[cell] = false
		return false
	for dy in range(1, c.height):
		if not _bits_open(_cell_bits(Vector3i(cell.x, cell.y + dy, cell.z), c), c):
			c.stand_cache[cell] = false
			return false
	if c.climb and (b0 & _F_CLIMB) != 0:
		c.stand_cache[cell] = true
		return true
	var b_below := _cell_bits(Vector3i(cell.x, cell.y - 1, cell.z), c)
	var ok := b_below >= 0 and (b_below & _F_SUPPORT) != 0
	c.stand_cache[cell] = ok
	return ok

static func _climb_at(cell: Vector3i, c: _Ctx) -> bool:
	if c.ladder_set.is_empty():
		return false
	var b := _cell_bits(cell, c)
	return b >= 0 and (b & _F_CLIMB) != 0

static func _cell_cost(cell: Vector3i, c: _Ctx) -> float:
	_prep_ctx(c)
	if c.use_cache:
		var cached: Variant = c.cost_cache.get(cell)
		if cached != null:
			return float(cached)
	var b := _cell_bits(cell, c)
	var sec_mask: int = c.last_mask
	if b >= 0 and (b & _F_LETHAL) != 0:
		if c.use_cache:
			c.cost_cache[cell] = -1.0
		return -1.0
	var cost := 1.0
	if not c.aquatic and b >= 0 and (b & _F_FLUID) != 0:
		cost += float(COST_WATER)
	if c.avoid:
		var lx: int = cell.x & _SEC_MASK
		var lz: int = cell.z & _SEC_MASK
		var interior: bool = lx > 0 and lx < _SEC_MASK and lz > 0 and lz < _SEC_MASK
		if not interior or not (c.cols is Dictionary) or (sec_mask & _F_LETHAL) != 0:
			for d: Vector3i in _HORIZ4:
				var nb := _cell_bits(cell + d, c)
				if nb >= 0 and (nb & _F_LETHAL) != 0:
					cost += float(COST_HAZARD_ADJ)
					break
	if c.use_cache:
		c.cost_cache[cell] = cost
	return cost

static func _emission(bd: McBlockDef) -> int:
	if bd.light_emission_lit >= 0:
		return maxi(bd.light_emission, bd.light_emission_lit)
	return bd.light_emission

static func _headroom(cell: Vector3i, c: _Ctx) -> bool:
	return _bits_open(_cell_bits(Vector3i(cell.x, cell.y + c.height, cell.z), c), c)

static func _drop_clear(from: Vector3i, to: Vector3i, c: _Ctx) -> bool:
	var y := to.y + c.height
	var top := from.y + c.height
	while y < top:
		if not _bits_open(_cell_bits(Vector3i(to.x, y, to.z), c), c):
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
		var wp := {"pos": Vector3(float(p.x) + 0.5, float(p.y), float(p.z) + 0.5),
			"jump": jump, "climb": climb}
		wp.make_read_only()
		out.append(wp)
	return out

static func _hpush(hf: Array[float], hg: Array[float], hp: Array[Vector3i],
		f: float, g: float, p: Vector3i) -> void:
	hf.append(f)
	hg.append(g)
	hp.append(p)
	var i := hf.size() - 1
	while i > 0:
		var par := (i - 1) >> 1
		if hf[par] <= f:
			break
		hf[i] = hf[par]
		hg[i] = hg[par]
		hp[i] = hp[par]
		i = par
	hf[i] = f
	hg[i] = g
	hp[i] = p

static func _hpop(hf: Array[float], hg: Array[float], hp: Array[Vector3i]) -> void:
	var n := hf.size() - 1
	var lf := hf[n]
	var lg := hg[n]
	var lp := hp[n]
	hf.remove_at(n)
	hg.remove_at(n)
	hp.remove_at(n)
	if n == 0:
		return
	var i := 0
	while true:
		var l := (i << 1) + 1
		if l >= n:
			break
		var r := l + 1
		var sm := r if (r < n and hf[r] < hf[l]) else l
		if hf[sm] >= lf:
			break
		hf[i] = hf[sm]
		hg[i] = hg[sm]
		hp[i] = hp[sm]
		i = sm
	hf[i] = lf
	hg[i] = lg
	hp[i] = lp
