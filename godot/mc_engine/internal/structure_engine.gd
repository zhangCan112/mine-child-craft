extends RefCounted

const _CHUNK_BITS: int = 4
const _CHUNK_EDGE: int = 15

const _DIRS: Array[Vector3i] = [
	Vector3i(0, 0, -1), Vector3i(1, 0, 0), Vector3i(0, 0, 1), Vector3i(-1, 0, 0),
]

const _DIR_NAMES: Array[String] = ["north", "east", "south", "west"]

const _COMPILED: StringName = &"compiled"
const _MISS: Vector3i = Vector3i(-1, -1, -1)
const _DEFAULT_DEPTH: int = 8
const _HEADROOM: int = 3

static var _docs: Dictionary = {}
static var _pending: Dictionary = {}
static var _spawned: Dictionary = {}

static func reset() -> void:
	_pending.clear()
	_spawned.clear()

static func doc(path: String) -> Dictionary:
	if path == "":
		return {}
	if _docs.has(path):
		return _docs[path]
	var out: Dictionary = {}
	var res: Variant = ResourceLoader.load(path)
	if res is JSON and (res as JSON).data is Dictionary:
		out = (res as JSON).data
	_docs[path] = out
	return out

static func prewarm(cfg_v: Variant) -> void:
	if not (cfg_v is Dictionary):
		return
	var src := String((cfg_v as Dictionary).get("source", ""))
	if src == "":
		return
	var data := doc(src)
	var tpls_v: Variant = data.get("templates", {})
	if tpls_v is Dictionary:
		for tpl_v: Variant in (tpls_v as Dictionary).values():
			if tpl_v is Dictionary:
				compile(tpl_v as Dictionary)

static func template(req: Dictionary) -> Dictionary:
	var tpl_v: Variant = req.get("template", null)
	if tpl_v is Dictionary:
		return tpl_v
	if tpl_v is String and String(tpl_v) != "":
		var templates: Variant = doc(String(req.get("source", ""))).get("templates", {})
		if templates is Dictionary:
			return (templates as Dictionary).get(String(tpl_v), {})
	return {}

static func compile(tpl: Dictionary) -> Dictionary:
	if tpl.has(_COMPILED):
		return tpl[_COMPILED]
	var size_v: Variant = tpl.get("size", [])
	if not (size_v is Array) or (size_v as Array).size() != 3:
		return {}
	var a: Array = size_v
	var size := Vector3i(int(a[0]), int(a[1]), int(a[2]))
	var cells_v: Variant = tpl.get("cells", PackedByteArray())
	var cells: PackedByteArray = cells_v if cells_v is PackedByteArray \
			else Marshalls.base64_to_raw(String(cells_v))
	if cells.size() != size.x * size.y * size.z:
		return {}
	var palette_v: Variant = tpl.get("palette", [])
	var compiled := {
		"size": size,
		"cells": cells,
		"palette": palette_v if palette_v is Array else [],
		"states": {},
	}
	tpl[_COMPILED] = compiled
	return compiled

static func placed_size(size: Vector3i, rot: int) -> Vector3i:
	return Vector3i(size.z, size.y, size.x) if rot == 1 or rot == 3 else size

static func to_world(local: Vector3i, size: Vector3i, rot: int, mirror: String) -> Vector3i:
	var x := local.x
	var z := local.z
	if mirror.contains("x"):
		x = size.x - 1 - x
	if mirror.contains("z"):
		z = size.z - 1 - z
	match rot:
		1:
			return Vector3i(size.z - 1 - z, local.y, x)
		2:
			return Vector3i(size.x - 1 - x, local.y, size.z - 1 - z)
		3:
			return Vector3i(z, local.y, size.x - 1 - x)
	return Vector3i(x, local.y, z)

static func to_local(placed: Vector3i, size: Vector3i, rot: int, mirror: String) -> Vector3i:
	var x := 0
	var z := 0
	match rot:
		1:
			x = placed.z
			z = size.z - 1 - placed.x
		2:
			x = size.x - 1 - placed.x
			z = size.z - 1 - placed.z
		3:
			x = size.x - 1 - placed.z
			z = placed.x
		_:
			x = placed.x
			z = placed.z
	if mirror.contains("x"):
		x = size.x - 1 - x
	if mirror.contains("z"):
		z = size.z - 1 - z
	if x < 0 or x >= size.x or z < 0 or z >= size.z or placed.y < 0 or placed.y >= size.y:
		return _MISS
	return Vector3i(x, placed.y, z)

static func rot_dir(v: Vector3i, rot: int, mirror: String) -> Vector3i:
	var i := _DIRS.find(v)
	if i < 0:
		return v
	if mirror.contains("x") and v.x != 0:
		i = (4 - i) % 4
	if mirror.contains("z") and v.z != 0:
		i = posmod(2 - i, 4)
	return _DIRS[posmod(i + rot, 4)]

static func rot_props(props: Dictionary, rot: int, mirror: String) -> Dictionary:
	var out := props.duplicate()
	if out.has("facing"):
		var i := _DIR_NAMES.find(String(out["facing"]))
		if i >= 0:
			if mirror.contains("x"):
				i = (4 - i) % 4
			if mirror.contains("z"):
				i = posmod(2 - i, 4)
			out["facing"] = _DIR_NAMES[posmod(i + rot, 4)]
	if (rot == 1 or rot == 3) and out.has("axis"):
		var ax := String(out["axis"])
		if ax == "x":
			out["axis"] = "z"
		elif ax == "z":
			out["axis"] = "x"
	return out

static func placed_box(lo: Vector3i, hi: Vector3i, size: Vector3i, rot: int, mirror: String,
		origin: Vector3i) -> Dictionary:
	var a := origin + to_world(lo, size, rot, mirror)
	var b := origin + to_world(hi, size, rot, mirror)
	return {"min": Vector3i(mini(a.x, b.x), mini(a.y, b.y), mini(a.z, b.z)),
		"max": Vector3i(maxi(a.x, b.x), maxi(a.y, b.y), maxi(a.z, b.z))}

static func grid_start(world_seed: int, cell: Vector2i, spacing: int, separation: int,
		salt: int) -> Vector2i:
	if spacing <= 0:
		return Vector2i(cell.x * spacing, cell.y * spacing)
	var span := clampi(spacing - separation, 1, spacing)
	var h := hash([world_seed, cell.x, cell.y, salt])
	return Vector2i(cell.x * spacing + posmod(h, span), cell.y * spacing + posmod(hash([h]), span))

static func nearby_starts(world_seed: int, chunk_pos: Vector2i, spacing: int, separation: int,
		salt: int, reach: int = 1) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	if spacing <= 0:
		return out
	var bx := _floor_div(chunk_pos.x, spacing)
	var bz := _floor_div(chunk_pos.y, spacing)
	for dcx in range(-reach, reach + 1):
		for dcz in range(-reach, reach + 1):
			out.append(grid_start(world_seed, Vector2i(bx + dcx, bz + dcz), spacing, separation,
				salt))
	return out

static func clip_box(min_p: Vector3i, max_p: Vector3i, chunk_pos: Vector2i) -> Dictionary:
	var x0: int = maxi(min_p.x, chunk_pos.x << _CHUNK_BITS)
	var x1: int = mini(max_p.x, (chunk_pos.x << _CHUNK_BITS) + _CHUNK_EDGE)
	var z0: int = maxi(min_p.z, chunk_pos.y << _CHUNK_BITS)
	var z1: int = mini(max_p.z, (chunk_pos.y << _CHUNK_BITS) + _CHUNK_EDGE)
	if x0 > x1 or z0 > z1:
		return {"hit": false, "min": Vector3i.ZERO, "max": Vector3i.ZERO}
	return {"hit": true, "min": Vector3i(x0, min_p.y, z0), "max": Vector3i(x1, max_p.y, z1)}

static func run(world, chunk_pos: Vector2i, requests: Array) -> void:
	if requests.is_empty():
		return
	var ordered: Array = requests.duplicate()
	ordered.sort_custom(func(a: Variant, b: Variant) -> bool: return _later(a, b))
	var ctx := {"world": world, "c": chunk_pos, "hard": {}, "soft": {}}
	for req_v: Variant in ordered:
		if req_v is Dictionary:
			_apply(ctx, req_v)

static func on_column_generated(_world, c: Vector2i) -> void:
	var list: Array = _pending.get(c, [])
	_pending.erase(c)
	if _spawned.has(c) or list.is_empty() or Mc.entities == null:
		return
	_spawned[c] = true
	for e_v: Variant in list:
		var e: Dictionary = e_v
		Mc.entities.spawn(e["id"], e["pos"], e["data"])

static func spawned_snapshot() -> Array:
	var out: Array = []
	for c: Vector2i in _spawned:
		out.append([c.x, c.y])
	out.sort()
	return out

static func spawned_restore(data: Variant, _version: int) -> bool:
	_spawned.clear()
	if not (data is Array):
		return true
	for row_v: Variant in (data as Array):
		if row_v is Array and (row_v as Array).size() == 2:
			_spawned[Vector2i(int((row_v as Array)[0]), int((row_v as Array)[1]))] = true
	return true

static func _later(a: Variant, b: Variant) -> bool:
	var ka: Array = _order_key(a)
	var kb: Array = _order_key(b)
	for i in range(ka.size()):
		if ka[i] != kb[i]:
			return ka[i] < kb[i]
	return false

static func _order_key(req_v: Variant) -> Array:
	var req: Dictionary = req_v if req_v is Dictionary else {}
	var ground_v: Variant = req.get("ground", {})
	var drape := 1
	if ground_v is Dictionary and String((ground_v as Dictionary).get("mode", "floor")) == "drape":
		drape = 0
	var o: Vector3i = req.get("origin", Vector3i.ZERO)
	return [drape, int(req.get("layer", 0)), o.x, o.z, o.y, String(req.get("name", ""))]

static func _apply(ctx: Dictionary, req: Dictionary) -> void:
	var tpl := template(req)
	var compiled := compile(tpl)
	if compiled.is_empty():
		return
	var origin: Vector3i = req.get("origin", Vector3i.ZERO)
	var rot: int = posmod(int(req.get("rot", 0)), 4)
	var mirror := String(req.get("mirror", ""))
	var size: Vector3i = compiled["size"]
	var hi := origin + placed_size(size, rot) - Vector3i(1, 1, 1)
	var ext_lo := origin
	var ext_hi := hi
	for box_v: Variant in _extra_boxes(req):
		var wb := _box_in(size, rot, mirror, origin, box_v)
		if wb.is_empty():
			continue
		var wlo: Vector3i = wb["min"]
		var whi: Vector3i = wb["max"]
		ext_lo = Vector3i(mini(ext_lo.x, wlo.x), mini(ext_lo.y, wlo.y), mini(ext_lo.z, wlo.z))
		ext_hi = Vector3i(maxi(ext_hi.x, whi.x), maxi(ext_hi.y, whi.y), maxi(ext_hi.z, whi.z))
	var clip := clip_box(ext_lo, ext_hi, ctx["c"])
	if not bool(clip["hit"]):
		return
	var ground_v: Variant = req.get("ground", {})
	var ground: Dictionary = ground_v if ground_v is Dictionary else {}
	var height_v: Variant = ground.get("height", Callable())
	var lo: Vector3i = clip["min"]
	var st := {
		"ctx": ctx, "req": req, "compiled": compiled, "tpl": tpl,
		"origin": origin, "rot": rot, "mirror": mirror, "size": size,
		"x0": lo.x, "x1": (clip["max"] as Vector3i).x, "z0": lo.z, "z1": (clip["max"] as Vector3i).z,
		"drape": String(ground.get("mode", "floor")) == "drape",
		"height": height_v if height_v is Callable else Callable(),
		"layer": int(req.get("layer", 0)),
	}
	if st["drape"]:
		if not (st["height"] as Callable).is_valid():
			return
	else:
		_ground_floor(st, ground)
	_clear_boxes(st, req.get("clear", []))
	_pads(st, req.get("pad", []))
	_cells(st)
	_entities(st)

static func _extra_boxes(req: Dictionary) -> Array:
	var out: Array = []
	for box_v: Variant in req.get("clear", []):
		out.append(box_v)
	for pad_v: Variant in req.get("pad", []):
		if pad_v is Dictionary:
			out.append((pad_v as Dictionary).get("box"))
	return out

static func _world(st) -> Variant:
	return (st["ctx"] as Dictionary)["world"]

static func _loc(st: Dictionary, x: int, y: int, z: int) -> Vector3i:
	var o: Vector3i = st["origin"]
	return to_local(Vector3i(x - o.x, y - o.y, z - o.z), st["size"], st["rot"], st["mirror"])

static func _hard(st: Dictionary, pos: Vector3i) -> int:
	var hard: Dictionary = (st["ctx"] as Dictionary)["hard"]
	return int(hard[pos]) if hard.has(pos) else -1

static func _covered(st: Dictionary, pos: Vector3i) -> bool:
	return _hard(st, pos) > int(st["layer"])

static func _blocked(st: Dictionary, pos: Vector3i) -> bool:
	return _hard(st, pos) >= maxi(int(st["layer"]), 0)

static func _mark(st: Dictionary, pos: Vector3i) -> void:
	var ctx: Dictionary = st["ctx"]
	(ctx["hard"] as Dictionary)[pos] = st["layer"]
	(ctx["soft"] as Dictionary).erase(pos)

static func _write(st: Dictionary, pos: Vector3i, state: McBlockState) -> bool:
	var world = _world(st)
	var ctx: Dictionary = st["ctx"]
	if st["drape"]:
		if (ctx["hard"] as Dictionary).has(pos):
			return false
		if world.edit(pos, state, &"generation"):
			(ctx["soft"] as Dictionary)[pos] = true
		return true
	if _covered(st, pos):
		return false
	if world.edit(pos, state, &"generation"):
		_mark(st, pos)
	return true

static func _write_air(st: Dictionary, pos: Vector3i) -> void:
	var world = _world(st)
	var ctx: Dictionary = st["ctx"]
	if st["drape"]:
		if (ctx["hard"] as Dictionary).has(pos):
			return
		var cur_d: McBlockState = world.get_block(pos)
		if cur_d == null or not cur_d.is_air():
			world.edit(pos, McBlockState.new(), &"generation")
		(ctx["soft"] as Dictionary)[pos] = true
		return
	if _covered(st, pos):
		return
	var cur: McBlockState = world.get_block(pos)
	if cur == null or not cur.is_air():
		world.edit(pos, McBlockState.new(), &"generation")
	_mark(st, pos)

static func _replaceable(cur: McBlockState) -> bool:
	if cur == null or cur.is_air():
		return true
	var d := cur.def()
	return d == null or d.is_fluid or d.is_replaceable or d.hitbox != "full"

static func _block_state(spec: Variant) -> Variant:
	var id: StringName = &""
	var props: Dictionary = {}
	if spec is Dictionary:
		id = StringName(String((spec as Dictionary).get("id", "")))
		var p_v: Variant = (spec as Dictionary).get("props", {})
		if p_v is Dictionary:
			props = p_v
	elif spec is String or spec is StringName:
		id = StringName(String(spec))
	if id == &"" or Mc.blocks == null or not Mc.blocks.has(id):
		return null
	return Mc.blocks.state(id, props)

static func _state(compiled: Dictionary, code: int, rot: int, mirror: String) -> Variant:
	var palette: Array = compiled["palette"]
	if code < 1 or code > palette.size() or not (palette[code - 1] is Dictionary):
		return null
	var entry: Dictionary = palette[code - 1]
	var key := Vector3i(code, rot, (2 if mirror.contains("x") else 0) + (1 if mirror.contains("z") else 0))
	var states: Dictionary = compiled["states"]
	var id := StringName(String(entry.get("id", "")))
	if states.has(key):
		var hit: Dictionary = states[key]
		if Mc.blocks.has(id) and Mc.blocks.get_def(id) == hit["def"]:
			return hit["state"]
		states.erase(key)
	var state: Variant = _block_state({"id": id, "props": rot_props(entry.get("props", {}), rot, mirror)})
	if state != null:
		states[key] = {"state": state, "def": (state as McBlockState).def()}
	return state

static func _ground_floor(st: Dictionary, ground: Dictionary) -> void:
	var height: Callable = st["height"]
	var fill: Variant = _block_state(ground.get("fill", ""))
	if not height.is_valid() or fill == null:
		return
	var depth := maxi(int(ground.get("depth", _DEFAULT_DEPTH)), 1)
	var thin := bool(ground.get("thin", true))
	var overwrite := bool(ground.get("overwrite", false))
	var compiled: Dictionary = st["compiled"]
	var cells: PackedByteArray = compiled["cells"]
	var palette: Array = compiled["palette"]
	var size: Vector3i = st["size"]
	var plane := size.x * size.z
	var origin: Vector3i = st["origin"]
	var clear_from: int = origin.y + int(ground.get("clear_from", 0))
	for x in range(st["x0"], st["x1"] + 1):
		for z in range(st["z0"], st["z1"] + 1):
			var loc := _loc(st, x, origin.y, z)
			if loc == _MISS:
				continue
			var col := loc.x + loc.z * size.x
			var support := not thin
			var occupied := not thin
			for ly in range(size.y):
				var code := cells[col + ly * plane]
				if code == 0:
					continue
				occupied = true
				if ly == 0 and code <= palette.size() and palette[code - 1] is Dictionary \
						and String((palette[code - 1] as Dictionary).get("id", "")) != "":
					support = true
			if not (support or occupied):
				continue
			var y_t := int(height.call(x, z))
			if support and y_t < origin.y - 1:
				_fill_column(st, x, z, maxi(y_t + 1, origin.y - depth), origin.y - 1, fill, overwrite)
			if occupied and y_t >= clear_from:
				_clear_column(st, x, z, clear_from, y_t)

static func _fill_column(st: Dictionary, x: int, z: int, y0: int, y1: int, fill: McBlockState,
		overwrite: bool) -> void:
	var world = _world(st)
	var soft: Dictionary = (st["ctx"] as Dictionary)["soft"]
	for y in range(y0, y1 + 1):
		var pos := Vector3i(x, y, z)
		if _blocked(st, pos):
			continue
		if not overwrite and not soft.has(pos) and not _replaceable(world.get_block(pos)):
			continue
		if world.edit(pos, fill, &"generation"):
			_mark(st, pos)

static func _clear_column(st: Dictionary, x: int, z: int, y0: int, y1: int) -> void:
	for y in range(y0, y1 + 1):
		_force_air(st, Vector3i(x, y, z))

static func _force_air(st: Dictionary, pos: Vector3i) -> void:
	var world = _world(st)
	if _blocked(st, pos):
		return
	var cur: McBlockState = world.get_block(pos)
	if cur != null and cur.is_air():
		return
	world.edit(pos, McBlockState.new(), &"generation")
	_mark(st, pos)

static func _force_block(st: Dictionary, pos: Vector3i, state: McBlockState) -> void:
	if _blocked(st, pos):
		return
	_world(st).edit(pos, state, &"generation")
	_mark(st, pos)

static func _box_corners(box_v: Variant) -> Array:
	if not (box_v is Array):
		return []
	var b: Array = box_v
	if b.size() == 6:
		var lo := Vector3i.ZERO
		var hi := Vector3i.ZERO
		for i in range(3):
			lo[i] = int(b[i])
			hi[i] = int(b[i + 3])
		return [lo, hi]
	if b.size() == 2 and b[0] is Vector3i and b[1] is Vector3i:
		return [b[0], b[1]]
	return []

static func _world_box(st: Dictionary, box_v: Variant) -> Dictionary:
	return _box_in(st["size"], st["rot"], st["mirror"], st["origin"], box_v)

static func _box_in(size: Vector3i, rot: int, mirror: String, origin: Vector3i, box_v: Variant) -> Dictionary:
	var corners := _box_corners(box_v)
	if corners.is_empty():
		return {}
	return placed_box(corners[0] as Vector3i, corners[1] as Vector3i, size, rot, mirror, origin)

static func _clip_xz(st: Dictionary, wb: Dictionary) -> Vector4i:
	var lo: Vector3i = wb["min"]
	var hi: Vector3i = wb["max"]
	return Vector4i(maxi(lo.x, st["x0"]), mini(hi.x, st["x1"]), maxi(lo.z, st["z0"]),
		mini(hi.z, st["z1"]))

static func _clear_boxes(st: Dictionary, boxes: Variant) -> void:
	if not (boxes is Array):
		return
	for box_v: Variant in (boxes as Array):
		var wb := _world_box(st, box_v)
		if wb.is_empty():
			continue
		var span := _clip_xz(st, wb)
		for x in range(span.x, span.y + 1):
			for z in range(span.z, span.w + 1):
				_clear_column(st, x, z, (wb["min"] as Vector3i).y, (wb["max"] as Vector3i).y)

static func _pads(st: Dictionary, pads: Variant) -> void:
	if not (pads is Array) or not (st["height"] as Callable).is_valid():
		return
	for pad_v: Variant in (pads as Array):
		if pad_v is Dictionary:
			_pad(st, pad_v)

static func _pad(st: Dictionary, pad: Dictionary) -> void:
	var wb := _world_box(st, pad.get("box"))
	var block: Variant = _block_state(pad.get("block", ""))
	if wb.is_empty() or block == null:
		return
	var fill: Variant = _block_state(pad.get("fill", pad.get("block", "")))
	if fill == null:
		fill = block
	var depth := maxi(int(pad.get("depth", _DEFAULT_DEPTH)), 1)
	var headroom := int(pad.get("headroom", _HEADROOM))
	var height: Callable = st["height"]
	var surface: int = (wb["max"] as Vector3i).y
	var span := _clip_xz(st, wb)
	for x in range(span.x, span.y + 1):
		for z in range(span.z, span.w + 1):
			var y_t := int(height.call(x, z))
			_fill_column(st, x, z, maxi(y_t + 1, surface - depth), surface - 1, fill, false)
			_force_block(st, Vector3i(x, surface, z), block)
			for y in range(surface + 1, surface + headroom):
				_force_air(st, Vector3i(x, y, z))

static func _in_span(v: int, lo: Variant, hi: Variant) -> bool:
	return v >= int(lo) and v <= int(hi)

static func _skipped(st: Dictionary, x: int, z: int) -> bool:
	var skip_v: Variant = (st["req"] as Dictionary).get("skip", [])
	if not (skip_v is Array):
		return false
	for b_v: Variant in (skip_v as Array):
		if b_v is Array and (b_v as Array).size() == 4 \
				and _in_span(x, (b_v as Array)[0], (b_v as Array)[2]) \
				and _in_span(z, (b_v as Array)[1], (b_v as Array)[3]):
			return true
	return false

static func _skip_cell(st: Dictionary, local: Vector3i) -> bool:
	var boxes: Variant = (st["req"] as Dictionary).get("skip_cells", [])
	if not (boxes is Array):
		return false
	for b_v: Variant in (boxes as Array):
		if not (b_v is Array) or (b_v as Array).size() != 6:
			continue
		var corners := _box_corners(b_v)
		var lo: Vector3i = corners[0]
		var hi: Vector3i = corners[1]
		if _in_span(local.x, lo.x, hi.x) and _in_span(local.y, lo.y, hi.y) \
				and _in_span(local.z, lo.z, hi.z):
			return true
	return false

static func _column_base(st: Dictionary, x: int, z: int) -> int:
	if not st["drape"]:
		return (st["origin"] as Vector3i).y
	var ground_v: Variant = (st["req"] as Dictionary).get("ground", {})
	var offset := 0
	if ground_v is Dictionary:
		offset = int((ground_v as Dictionary).get("offset", 0))
	return int((st["height"] as Callable).call(x, z)) + offset

static func _cells(st: Dictionary) -> void:
	var compiled: Dictionary = st["compiled"]
	var cells: PackedByteArray = compiled["cells"]
	var palette: Array = compiled["palette"]
	var size: Vector3i = st["size"]
	var plane := size.x * size.z
	var place_air := bool((st["req"] as Dictionary).get("place_air", true))
	for x in range(st["x0"], st["x1"] + 1):
		for z in range(st["z0"], st["z1"] + 1):
			if _skipped(st, x, z):
				continue
			var base := _column_base(st, x, z)
			var loc := _loc(st, x, (st["origin"] as Vector3i).y, z)
			if loc == _MISS:
				continue
			var col := loc.x + loc.z * size.x
			for ly in range(size.y):
				var code := cells[col + ly * plane]
				if code == 0 or code > palette.size() or not (palette[code - 1] is Dictionary):
					continue
				if _skip_cell(st, Vector3i(loc.x, ly, loc.z)):
					continue
				var entry: Dictionary = palette[code - 1]
				var pos := Vector3i(x, base + ly, z)
				if String(entry.get("id", "")) == "":
					if place_air:
						_write_air(st, pos)
					continue
				var state: Variant = _state(compiled, code, st["rot"], st["mirror"])
				if state == null:
					continue
				_write(st, pos, state)
				if entry.has("data"):
					_world(st).set_block_data(pos, entry["data"])
				if entry.has("loot"):
					_schedule_loot(st, pos, String(entry["loot"]))

static func _schedule_loot(st: Dictionary, pos: Vector3i, loot_id: String) -> void:
	var req: Dictionary = st["req"]
	var tables: Variant = req.get("loot", {})
	var pool_v: Variant = null
	if tables is Dictionary:
		pool_v = (tables as Dictionary).get(loot_id, (tables as Dictionary).get("minecraft:" + loot_id))
	if pool_v == null:
		var source := String(req.get("source", ""))
		var doc_loot: Variant = doc(source).get("loot", {}) if source != "" else {}
		if doc_loot is Dictionary:
			pool_v = (doc_loot as Dictionary).get(loot_id, (doc_loot as Dictionary).get("minecraft:" + loot_id))
	if pool_v is Array and not (pool_v as Array).is_empty() and Mc.clock != null:
		Mc.clock.schedule(1, _fill_loot.bind(pos, pool_v))

static func _fill_loot(pos: Vector3i, table: Array) -> void:
	if Mc.world == null or not Mc.world.is_loaded(Mc.world.chunk_of(pos)):
		return
	var inv := Mc.world.get_container(pos)
	if inv == null:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([Mc.world.seed, pos.x, pos.y, pos.z])
	var slots := _empty_slots(inv)
	for pool_v: Variant in table:
		if not (pool_v is Dictionary) or rng.randf() >= float((pool_v as Dictionary).get("chance", 1.0)):
			continue
		var pool: Dictionary = pool_v
		var rolls: Array = pool.get("rolls", [1, 1])
		for _roll in range(rng.randi_range(int(rolls[0]), maxi(int(rolls[0]), int(rolls[1])))):
			var entry := _loot_entry(rng, pool.get("entries", []))
			if entry.is_empty() or rng.randf() >= float(entry.get("chance", 1.0)):
				continue
			var item := StringName(String(entry.get("item", "")))
			if slots.is_empty() or not Mc.items.has(item):
				continue
			var lo := int(entry.get("min", 1))
			var count := rng.randi_range(lo, maxi(lo, int(entry.get("max", 1))))
			inv.set_slot(slots[rng.randi_range(0, slots.size() - 1)], Mc.items.stack(item, count))
			slots = _empty_slots(inv)

static func _empty_slots(inv: McInventory) -> Array:
	var out: Array = []
	for i in range(inv.size):
		if inv.get_slot(i).is_empty():
			out.append(i)
	return out

static func _loot_entry(rng: RandomNumberGenerator, entries: Array) -> Dictionary:
	if entries.is_empty():
		return {}
	var total := 0
	for e_v: Variant in entries:
		if e_v is Dictionary:
			total += maxi(int((e_v as Dictionary).get("weight", 1)), 0)
	if total <= 0:
		return {}
	var pick := rng.randi_range(1, total)
	for e_v: Variant in entries:
		if not (e_v is Dictionary):
			continue
		pick -= maxi(int((e_v as Dictionary).get("weight", 1)), 0)
		if pick <= 0:
			return e_v
	return entries[entries.size() - 1]

static func _entities(st: Dictionary) -> void:
	var world = _world(st)
	var lists: Array = [(st["req"] as Dictionary).get("entities", []), (st["tpl"] as Dictionary).get("entities", [])]
	var size: Vector3i = st["size"]
	var origin: Vector3i = st["origin"]
	var c: Vector2i = (st["ctx"] as Dictionary)["c"]
	for list_v: Variant in lists:
		if not (list_v is Array):
			continue
		for e_v: Variant in (list_v as Array):
			if e_v is Dictionary:
				_entity(st, e_v, world, size, origin, c)

static func _entity(st: Dictionary, e: Dictionary, world, size: Vector3i, origin: Vector3i,
		c: Vector2i) -> void:
	var pos_v: Variant = e.get("pos", _MISS)
	var local: Vector3i = _MISS
	if pos_v is Vector3i:
		local = pos_v
	elif pos_v is Array and (pos_v as Array).size() == 3:
		local = Vector3i(int((pos_v as Array)[0]), int((pos_v as Array)[1]), int((pos_v as Array)[2]))
	if local == _MISS:
		return
	var off := to_world(local, size, st["rot"], st["mirror"])
	var wx: int = origin.x + off.x
	var wz: int = origin.z + off.z
	var wy: int = origin.y + off.y
	if st["drape"]:
		if _skipped(st, wx, wz):
			return
		wy = _column_base(st, wx, wz) + local.y
	var wp := Vector3i(wx, wy, wz)
	if world == null or world.chunk_of(wp) != c:
		return
	if not _pending.has(c):
		_pending[c] = []
	(_pending[c] as Array).append({"id": StringName(String(e.get("id", ""))),
		"pos": Vector3(float(wx) + 0.5, float(wy), float(wz) + 0.5), "data": e.get("data", {})})

@warning_ignore("integer_division")
static func _floor_div(v: int, m: int) -> int:
	var q := v / m
	if v % m != 0 and (v < 0) != (m < 0):
		q -= 1
	return q
