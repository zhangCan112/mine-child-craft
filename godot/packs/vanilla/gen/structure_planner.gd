extends RefCounted

const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")

const _DIRS: Array[Vector3i] = [
	Vector3i(0, 0, -1), Vector3i(1, 0, 0), Vector3i(0, 0, 1), Vector3i(-1, 0, 0),
]

const _DIR_NAMES: Array[String] = ["north", "east", "south", "west"]

const _CACHE_MAX: int = 4096
const _FALLBACK_TRIES: int = 2
const _POOL_PREFIX: String = "minecraft:"
const _RELIEF_STEP: int = 4
const _ENTRANCE_TOP_Y: int = 3
const _IGLOO_HATCH: Vector3i = Vector3i(3, 0, 5)
const _IGLOO_SHAFT_MID: Vector3i = Vector3i(1, 0, 1)
const _IGLOO_SHAFT_BOTTOM: Vector3i = Vector3i(3, 0, 7)

static var _cache: Dictionary = {}
static var _cfg_seen: Variant = null
static var _doc: Dictionary = {}
static var _doc_path: String = ""
static var _tpls: Dictionary = {}
static var _box_last: Dictionary = {}
static var _loot: Dictionary = {}
static var _source: String = ""
static var _height: Callable = Callable()
static var _biome_fn: Callable = Callable()
static var _cfg: Dictionary = {}

static func reset() -> void:
	_cache.clear()
	_tpls.clear()
	_box_last.clear()
	_cfg_seen = null
	_doc_path = ""
	_doc = {}

static func prewarm(cfg: Dictionary) -> void:
	if cfg.is_empty() or String(cfg.get("source", "")) == "":
		return
	_cfg_seen = cfg
	_load(cfg, Callable())
	var tpls_v: Variant = _doc.get("templates", {})
	if tpls_v is Dictionary:
		for name_v: Variant in (tpls_v as Dictionary).keys():
			_solid_local_of(_tpl(String(name_v)))

static func plan(kind: String, seed: int, sc: Vector2i, cfg: Dictionary, height: Callable,
		biome_fn: Callable = Callable()) -> Dictionary:
	_biome_fn = biome_fn
	if not is_same(_cfg_seen, cfg):
		_cache.clear()
		_tpls.clear()
		_cfg_seen = cfg
	var key := "%d|%s|%d|%d" % [seed, kind, sc.x, sc.y]
	if _cache.has(key):
		return _cache[key]
	_load(cfg, height)
	var out: Dictionary = {}
	match kind:
		"village":
			out = _village(seed, sc, cfg.get("village", {}))
		"igloo":
			out = _igloo(seed, sc, cfg.get("igloo", {}))
		"pillager_outpost":
			out = _outpost(seed, sc, cfg.get("pillager_outpost", {}))
		"ruined_portal":
			out = _portal(seed, sc, cfg.get("ruined_portal", {}))
	if not out.is_empty():
		if _cache.size() > _CACHE_MAX:
			_cache.clear()
		_cache[key] = out
	return out

static func _load(cfg: Dictionary, height: Callable) -> void:
	_cfg = cfg
	_height = height
	var path := String(cfg.get("source", ""))
	if path == _doc_path:
		return
	_doc_path = path
	_doc = {}
	_tpls.clear()
	var res: Variant = ResourceLoader.load(path)
	if res is JSON and (res as JSON).data is Dictionary:
		_doc = (res as JSON).data
	_source = path
	_loot = _doc.get("loot", {})

static func _tpl(name: String) -> Dictionary:
	if _tpls.has(name):
		return _tpls[name]
	var out: Dictionary = {}
	var templates: Variant = _doc.get("templates", {})
	var raw_v: Variant = templates.get(name) if templates is Dictionary else null
	if raw_v is Dictionary:
		out = _compile(String(name), raw_v)
	_tpls[name] = out
	return out

static func _compile(name: String, raw: Dictionary) -> Dictionary:
	var size_v: Variant = raw.get("size", [])
	if not (size_v is Array) or (size_v as Array).size() != 3:
		return {}
	var a: Array = size_v
	var size := Vector3i(int(a[0]), int(a[1]), int(a[2]))
	var cells := Marshalls.base64_to_raw(String(raw.get("cells", "")))
	if cells.size() != size.x * size.y * size.z:
		return {}
	var listed := int(raw.get("listed", 0))
	var solid := int(raw.get("solid", 0))
	var ratio := float(_cfg.get("hollow_ratio", 0.15))
	return {
		"name": name,
		"raw": raw,
		"cells": cells,
		"size": size,
		"hollow": listed <= 0 or float(solid) < float(listed) * ratio,
	}

static func _pool(id: String) -> Dictionary:
	var pools: Variant = _doc.get("pools", {})
	if not (pools is Dictionary):
		return {}
	var key := id if id.begins_with(_POOL_PREFIX) else _POOL_PREFIX + id
	return (pools as Dictionary).get(key, {})

static func _jigsaws(t: Dictionary) -> Array:
	var jv: Variant = (t.get("raw", {}) as Dictionary).get("jigsaws", [])
	return jv if jv is Array else []

static func _placed_size(size: Vector3i, rot: int) -> Vector3i:
	return Vector3i(size.z, size.y, size.x) if rot == 1 or rot == 3 else size

static func _rot(local: Vector3i, size: Vector3i, rot: int) -> Vector3i:
	match posmod(rot, 4):
		1:
			return Vector3i(size.z - 1 - local.z, local.y, local.x)
		2:
			return Vector3i(size.x - 1 - local.x, local.y, size.z - 1 - local.z)
		3:
			return Vector3i(local.z, local.y, size.x - 1 - local.x)
	return local

static func _dir_of(name: String) -> Vector3i:
	if name == "up":
		return Vector3i(0, 1, 0)
	if name == "down":
		return Vector3i(0, -1, 0)
	var i := _DIR_NAMES.find(name)
	return _DIRS[i] if i >= 0 else Vector3i.ZERO

static func _rot_dir(v: Vector3i, rot: int) -> Vector3i:
	var i := _DIRS.find(v)
	return _DIRS[posmod(i + rot, 4)] if i >= 0 else v

static func _v3(a: Variant) -> Vector3i:
	if a is Vector3i:
		return a
	if a is Array and (a as Array).size() == 3:
		var r: Array = a
		return Vector3i(int(r[0]), int(r[1]), int(r[2]))
	return Vector3i.ZERO

static func _box_of(origin: Vector3i, size: Vector3i, rot: int) -> Dictionary:
	return {"min": origin, "max": origin + _placed_size(size, rot) - Vector3i(1, 1, 1)}

static func _biome_ok(kcfg: Dictionary, biome: StringName) -> bool:
	var allow: Variant = kcfg.get("biomes", [])
	if allow is Array:
		return (allow as Array).has(String(biome))
	return false

static func _rng(seed: int, sc: Vector2i, kind: String) -> RandomNumberGenerator:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([seed, sc.x, sc.y, kind])
	return rng

static func _start_block(seed: int, sc: Vector2i, kind: String, span: int) -> Vector2i:
	var h := hash([seed, sc.x, sc.y, kind + "_pos"])
	return Vector2i((sc.x << 4) + 4 + posmod(h, span), (sc.y << 4) + 4 + posmod(hash([h]), span))

static func _shuffled(rng: RandomNumberGenerator, entries: Array) -> Array:
	var list: Array = []
	for e_v: Variant in entries:
		if e_v is Dictionary:
			for _i in range(maxi(int((e_v as Dictionary).get("weight", 1)), 0)):
				list.append(e_v)
	for i in range(list.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp: Variant = list[i]
		list[i] = list[j]
		list[j] = tmp
	return list

static func _pool_template(rng: RandomNumberGenerator, pool_id: String) -> Dictionary:
	var list := _shuffled(rng, _pool(pool_id).get("entries", []))
	for e_v: Variant in list:
		if e_v is Dictionary and (e_v as Dictionary).has("template"):
			return e_v
	return {}

static func _h(seed: int, x: int, z: int) -> int:
	if _height.is_valid():
		return int(_height.call(x, z))
	return _Biomes.height_at(seed, x, z)

static func _biome_at(seed: int, x: int, z: int) -> StringName:
	if _biome_fn.is_valid():
		return _biome_fn.call(x, z)
	return _Biomes.biome_at(seed, x, z)

static func _village(seed: int, sc: Vector2i, kcfg: Dictionary) -> Dictionary:
	var rng := _rng(seed, sc, &"village")
	var at := _start_block(seed, sc, "village", 8)
	if not _biome_ok(kcfg, _biome_at(seed, at.x, at.y)):
		return {}
	var start := _pool_template(rng, String(kcfg.get("start_pool", "")))
	if start.is_empty():
		return {}
	var ctx := _ctx(seed, rng, kcfg, at)
	var ground: int = _h(seed, at.x, at.y)
	var first := _commit(ctx, _candidate(String(start["template"]),
		Vector3i(at.x, ground, at.y), rng.randi_range(0, 3), String(start.get("projection", "rigid"))))
	if first.is_empty():
		return {}
	first["surface"] = true
	_assemble(ctx, [first], int(kcfg.get("depth", 6)))
	if rng.randf() < float(kcfg.get("mirror_chance", 0.0)):
		_mirror(ctx, at.x)
	var skip := _skip_boxes(ctx)
	var requests: Array = []
	for piece: Dictionary in ctx["pieces"]:
		requests.append(_request(ctx, piece, skip))
	return {"requests": requests, "center": _center_of(first), "count": requests.size()}

static func _ctx(seed: int, rng: RandomNumberGenerator, kcfg: Dictionary, at: Vector2i) -> Dictionary:
	return {
		"seed": seed, "rng": rng, "kcfg": kcfg, "cx": at.x, "cz": at.y,
		"max_distance": int(kcfg.get("max_distance", 0)),
		"pieces": [], "rigid": {}, "soft": {}, "boxes": [],
	}

static func _candidate(name: String, origin: Vector3i, rot: int, projection: String) -> Dictionary:
	var t := _tpl(name)
	if t.is_empty():
		return {}
	var size: Vector3i = t["size"]
	var drape := projection == "terrain_matching"
	return {
		"name": name, "origin": origin, "rot": rot, "mirror": "", "drape": drape,
		"t": t, "hollow": bool(t["hollow"]), "box": _box_of(origin, size, rot),
	}

static func _solid_local_of(t: Dictionary) -> Array:
	if t.has("solid_local"):
		return t["solid_local"]
	var cells: PackedByteArray = t["cells"]
	var palette: Array = (t["raw"] as Dictionary).get("palette", [])
	var size: Vector3i = t["size"]
	var out: Array = []
	var any_solid := false
	for entry_v: Variant in palette:
		if entry_v is Dictionary and String((entry_v as Dictionary).get("id", "")) != "":
			any_solid = true
			break
	if not any_solid:
		t["solid_local"] = out
		return out
	for y in range(size.y):
		for z in range(size.z):
			var row := y * size.x * size.z + z * size.x
			for x in range(size.x):
				var code := cells[row + x]
				if code == 0 or code > palette.size():
					continue
				var entry_v2: Variant = palette[code - 1]
				if not (entry_v2 is Dictionary) or String((entry_v2 as Dictionary).get("id", "")) == "":
					continue
				out.append(Vector3i(x, y, z))
	t["solid_local"] = out
	return out

static func _solid_offsets_of(t: Dictionary, rot: int) -> Array:
	var rk := "solid_r%d" % rot
	var offs_v: Variant = t.get(rk)
	if offs_v != null:
		return offs_v
	var local_solids: Array = _solid_local_of(t)
	var size: Vector3i = t["size"]
	var offs: Array = []
	offs.resize(local_solids.size())
	for i in range(local_solids.size()):
		offs[i] = _rot(local_solids[i] as Vector3i, size, rot)
	t[rk] = offs
	return offs

static func _solid_positions(piece: Dictionary) -> Array:
	var t: Dictionary = piece["t"]
	var size: Vector3i = t["size"]
	var origin: Vector3i = piece["origin"]
	var local_solids: Array = _solid_local_of(t)
	var out: Array = []
	if piece["drape"]:
		for local_v: Variant in local_solids:
			var local: Vector3i = local_v
			var pos: Vector3i = origin + _rot(local, size, piece["rot"])
			pos.y = int(_height.call(pos.x, pos.z)) + local.y
			out.append(pos)
		return out
	var offs: Array = _solid_offsets_of(t, int(piece["rot"]))
	out.resize(offs.size())
	for i in range(offs.size()):
		out[i] = origin + (offs[i] as Vector3i)
	return out

static func _fits(ctx: Dictionary, piece: Dictionary, solids: Array) -> bool:
	var box: Dictionary = piece["box"]
	var lo: Vector3i = box["min"]
	var hi: Vector3i = box["max"]
	var maxd := int(ctx["max_distance"])
	var cx := int(ctx["cx"])
	var cz := int(ctx["cz"])
	if maxd > 0 and maxi(maxi(absi(lo.x - cx), absi(hi.x - cx)), maxi(absi(lo.z - cz), absi(hi.z - cz))) > maxd:
		return false
	if not piece["drape"] and not piece["hollow"]:
		for b: Dictionary in ctx["boxes"]:
			if _overlaps(b, box) or _overlaps(_grown(b), box):
				return false
	var rigid: Dictionary = ctx["rigid"]
	var soft: Dictionary = ctx["soft"]
	for pos: Vector3i in solids:
		if rigid.has(pos):
			return false
		if piece["drape"] and soft.has(pos):
			return false
	if piece["drape"]:
		for b: Dictionary in ctx["boxes"]:
			if _overlaps(b, box):
				return false
		return true
	var relief := int((ctx["kcfg"] as Dictionary).get("max_relief", 0))
	return relief <= 0 or _relief(box) <= relief

static func _fits_rigid(ctx: Dictionary, piece: Dictionary, offs: Array, origin: Vector3i) -> bool:
	var box: Dictionary = piece["box"]
	var lo: Vector3i = box["min"]
	var hi: Vector3i = box["max"]
	var maxd := int(ctx["max_distance"])
	var cx := int(ctx["cx"])
	var cz := int(ctx["cz"])
	if maxd > 0 and maxi(maxi(absi(lo.x - cx), absi(hi.x - cx)), maxi(absi(lo.z - cz), absi(hi.z - cz))) > maxd:
		return false
	if not piece["hollow"]:
		for b: Dictionary in ctx["boxes"]:
			if _overlaps(b, box) or _overlaps(_grown(b), box):
				return false
	var rigid: Dictionary = ctx["rigid"]
	for i in range(offs.size()):
		if rigid.has(origin + (offs[i] as Vector3i)):
			return false
	var relief := int((ctx["kcfg"] as Dictionary).get("max_relief", 0))
	return relief <= 0 or _relief(box) <= relief

static func _grown(box: Dictionary) -> Dictionary:
	var r := int(box.get("reach", 0))
	if r <= 0:
		return box
	var lo: Vector3i = box["min"]
	var hi: Vector3i = box["max"]
	return {"min": lo - Vector3i(r, 0, r), "max": hi + Vector3i(r, 0, r)}

static func _relief(box: Dictionary) -> int:
	var lo: Vector3i = box["min"]
	var hi: Vector3i = box["max"]
	var mn := 1000000
	var mx := -1000000
	var x := lo.x
	while x <= hi.x:
		var z := lo.z
		while z <= hi.z:
			var h := int(_height.call(x, z))
			mn = mini(mn, h)
			mx = maxi(mx, h)
			z += _RELIEF_STEP
		x += _RELIEF_STEP
	return mx - mn

static func _overlaps(a: Dictionary, b: Dictionary) -> bool:
	var al: Vector3i = a["min"]
	var ah: Vector3i = a["max"]
	var bl: Vector3i = b["min"]
	var bh: Vector3i = b["max"]
	return al.x <= bh.x and bl.x <= ah.x and al.y <= bh.y and bl.y <= ah.y and al.z <= bh.z and bl.z <= ah.z

static func _commit(ctx: Dictionary, piece: Dictionary) -> Dictionary:
	if piece.is_empty():
		return {}
	var t: Dictionary = piece["t"]
	if piece["drape"]:
		var solids := _solid_positions(piece)
		if not _fits(ctx, piece, solids):
			return {}
		var soft: Dictionary = ctx["soft"]
		for pos: Vector3i in solids:
			soft[pos] = true
		(ctx["pieces"] as Array).append(piece)
		return piece
	var origin: Vector3i = piece["origin"]
	var offs: Array = _solid_offsets_of(t, int(piece["rot"]))
	if not _fits_rigid(ctx, piece, offs, origin):
		return {}
	var rigid: Dictionary = ctx["rigid"]
	for i in range(offs.size()):
		rigid[origin + (offs[i] as Vector3i)] = true
	if not piece["hollow"]:
		var entry: Dictionary = (piece["box"] as Dictionary).duplicate()
		entry["reach"] = int(_cfg.get("entrance_length", 4)) if _has_entrance(t) else 0
		(ctx["boxes"] as Array).append(entry)
	(ctx["pieces"] as Array).append(piece)
	return piece

static func _assemble(ctx: Dictionary, frontier: Array, max_depth: int) -> void:
	var depth := 0
	while not frontier.is_empty() and depth <= max_depth:
		var next: Array = []
		for piece_v: Variant in frontier:
			var piece: Dictionary = piece_v
			for jig_v: Variant in _jigsaws(piece["t"]):
				var child := _attach(ctx, piece, jig_v)
				if not child.is_empty():
					next.append(child)
		frontier = next
		depth += 1

static func _attach(ctx: Dictionary, piece: Dictionary, source: Variant) -> Dictionary:
	if not (source is Dictionary):
		return {}
	var s: Dictionary = source
	var rng: RandomNumberGenerator = ctx["rng"]
	var pool_id := String(s.get("pool", ""))
	for _try in range(_FALLBACK_TRIES):
		if pool_id == "" or pool_id == "empty" or rng.randf() >= _pool_chance(ctx, pool_id):
			break
		var pool := _pool(pool_id)
		for entry_v: Variant in _shuffled(rng, pool.get("entries", [])):
			if not (entry_v is Dictionary) or not (entry_v as Dictionary).has("template"):
				break
			var entry: Dictionary = entry_v
			var child := _try(ctx, piece, s, String(entry["template"]),
				String(entry.get("projection", "rigid")))
			if not child.is_empty():
				return child
		pool_id = String(pool.get("fallback", ""))
	return {}

static func _pool_chance(ctx: Dictionary, pool_id: String) -> float:
	var chances: Variant = (ctx["kcfg"] as Dictionary).get("pool_chance", {})
	if chances is Dictionary and (chances as Dictionary).has(pool_id):
		return float((chances as Dictionary)[pool_id])
	return 1.0

static func _jig_world(ctx: Dictionary, piece: Dictionary, s: Dictionary) -> Vector3i:
	var local := _v3(s.get("pos", Vector3i.ZERO))
	var pos: Vector3i = piece["origin"] + _rot(local, piece["t"]["size"], piece["rot"])
	if piece["drape"]:
		pos.y = int(_height.call(pos.x, pos.z)) + local.y
	return pos

static func _try(ctx: Dictionary, piece: Dictionary, s: Dictionary, name: String, projection: String) -> Dictionary:
	var t := _tpl(name)
	if t.is_empty():
		return {}
	var size: Vector3i = t["size"]
	var rng: RandomNumberGenerator = ctx["rng"]
	var front_w := _rot_dir(_dir_of(String(s.get("front", ""))), piece["rot"])
	var junction := _jig_world(ctx, piece, s) + front_w
	for target_v: Variant in _jigsaws(t):
		if not (target_v is Dictionary):
			continue
		var target: Dictionary = target_v
		if String(target.get("target", "")) != String(s.get("target", "")):
			continue
		var rot := _align_rot(rng, target, s, front_w, piece["rot"])
		if rot < 0:
			continue
		var origin := junction - _rot(_v3(target.get("pos", Vector3i.ZERO)), size, rot)
		var child := _commit(ctx, _candidate(name, origin, rot, projection))
		if not child.is_empty():
			return child
	return {}

static func _align_rot(rng: RandomNumberGenerator, target: Dictionary, s: Dictionary, front_w: Vector3i,
		parent_rot: int) -> int:
	var t_front := _dir_of(String(target.get("front", "")))
	if t_front == Vector3i.ZERO or front_w == Vector3i.ZERO:
		return -1
	var rollable := String(s.get("joint", "aligned")) == "rollable"
	if front_w.y != 0:
		if t_front != -front_w:
			return -1
		return rng.randi_range(0, 3) if rollable else parent_rot
	if t_front.y != 0:
		return -1
	if rollable:
		return rng.randi_range(0, 3)
	return posmod(_DIRS.find(front_w) + 2 - _DIRS.find(t_front), 4)

static func _mirror(ctx: Dictionary, cx: int) -> void:
	for piece: Dictionary in ctx["pieces"]:
		var size: Vector3i = piece["t"]["size"]
		var width := _placed_size(size, piece["rot"]).x
		var o: Vector3i = piece["origin"]
		piece["origin"] = Vector3i(2 * cx - o.x - width + 1, o.y, o.z)
		piece["rot"] = (4 - int(piece["rot"])) % 4
		piece["mirror"] = "x"
		piece["box"] = _box_of(piece["origin"], size, piece["rot"])

static func _skip_boxes(ctx: Dictionary) -> Array:
	var out: Array = []
	for piece: Dictionary in ctx["pieces"]:
		if piece["drape"] or piece["hollow"]:
			continue
		var box: Dictionary = piece["box"]
		var lo: Vector3i = box["min"]
		var hi: Vector3i = box["max"]
		out.append([lo.x, lo.z, hi.x, hi.z])
	return out

static func _center_of(piece: Dictionary) -> Vector3i:
	var o: Vector3i = piece["origin"]
	var ps := _placed_size(piece["t"]["size"], piece["rot"])
	return Vector3i(o.x + ps.x / 2, o.y + ps.y, o.z + ps.z / 2)

static func _floor_ground(fill: String) -> Dictionary:
	return {
		"mode": "floor", "fill": fill,
		"depth": int(_cfg.get("foundation_depth", 8)),
		"height": _height,
	}

static func _request(ctx: Dictionary, piece: Dictionary, skip: Array) -> Dictionary:
	var req := {
		"template": piece["name"], "source": _source, "name": piece["name"],
		"origin": piece["origin"], "rot": piece["rot"], "mirror": piece["mirror"], "loot": _loot,
	}
	if piece["drape"]:
		req["ground"] = {"mode": "drape", "height": _height,
			"offset": 0 if _has_ground_layer(piece["t"]) else 1}
		req["skip"] = skip
		return req
	req["layer"] = -1 if piece["hollow"] else 0
	req["ground"] = _floor_ground(String((ctx["kcfg"] as Dictionary).get("fill",
		String(_cfg.get("foundation", "")))))
	if piece.get("surface", false):
		req["ground"]["clear_from"] = 1
	if piece.get("skip_base", false):
		var ps: Vector3i = piece["t"]["size"]
		req["skip_cells"] = [[0, 0, 0, ps.x - 1, 0, ps.z - 1]]
	req["pad"] = _entrance_pads(ctx, piece)
	return req

static func _has_ground_layer(t: Dictionary) -> bool:
	var cells: PackedByteArray = t["cells"]
	var palette: Array = (t["raw"] as Dictionary).get("palette", [])
	var size: Vector3i = t["size"]
	for x in range(size.x * size.z):
		var code := cells[x]
		if code != 0 and code <= palette.size() and palette[code - 1] is Dictionary \
				and String((palette[code - 1] as Dictionary).get("id", "")) != "":
			return true
	return false

static func _has_entrance(t: Dictionary) -> bool:
	if not ((t["raw"] as Dictionary).get("doors", []) as Array).is_empty():
		return true
	for jig_v: Variant in _jigsaws(t):
		if jig_v is Dictionary and String((jig_v as Dictionary).get("name", "")).contains("entrance"):
			return true
	return false

static func _inside(local: Vector3i, size: Vector3i) -> bool:
	return local.x >= 0 and local.x < size.x and local.z >= 0 and local.z < size.z

static func _listed_solid(t: Dictionary, local: Vector3i, y: int) -> bool:
	var size: Vector3i = t["size"]
	if not _inside(local, size) or y < 0 or y >= size.y:
		return false
	var code: int = (t["cells"] as PackedByteArray)[local.x + local.z * size.x + y * size.x * size.z]
	if code == 0:
		return false
	var palette: Array = (t["raw"] as Dictionary).get("palette", [])
	return code <= palette.size() and palette[code - 1] is Dictionary \
			and String((palette[code - 1] as Dictionary).get("id", "")) != ""

static func _pad_box(a: Vector3i, b: Vector3i, y: int) -> Dictionary:
	return {
		"box": [mini(a.x, b.x), y, mini(a.z, b.z), maxi(a.x, b.x), y, maxi(a.z, b.z)],
		"block": String(_cfg.get("walk", "")),
		"fill": String(_cfg.get("foundation", "")),
		"depth": int(_cfg.get("foundation_depth", 8)),
		"headroom": int(_cfg.get("entrance_headroom", 3)),
	}

static func _entrance_pads(_ctx: Dictionary, piece: Dictionary) -> Array:
	var out: Array = []
	var length := int(_cfg.get("entrance_length", 4))
	var doors: Array = (piece["t"]["raw"] as Dictionary).get("doors", [])
	if not doors.is_empty():
		var size: Vector3i = piece["t"]["size"]
		for door_v: Variant in doors:
			if not (door_v is Dictionary):
				continue
			var door: Dictionary = door_v
			var p := _v3(door.get("pos", Vector3i.ZERO))
			var dir := _v3(door.get("out", Vector3i.ZERO))
			if dir.y != 0 or dir == Vector3i.ZERO or p.y > _ENTRANCE_TOP_Y:
				continue
			out.append(_pad_box(p + dir, p + dir, p.y - 1))
			var walk_y := maxi(p.y - 2, -1)
			var k := 1
			while k <= length and _inside(p + dir * k, size):
				if not _listed_solid(piece["t"], p + dir * k, p.y - 1):
					out.append(_pad_box(p + dir * k, p + dir * k, walk_y))
				k += 1
			if k <= length:
				out.append(_pad_box(p + dir * k, p + dir * length, walk_y))
		return out
	for jig_v: Variant in _jigsaws(piece["t"]):
		if not (jig_v is Dictionary):
			continue
		var jig: Dictionary = jig_v
		var dir := _dir_of(String(jig.get("front", "")))
		if dir.y != 0 or dir == Vector3i.ZERO or not String(jig.get("name", "")).contains("entrance"):
			continue
		var p := _v3(jig.get("pos", Vector3i.ZERO))
		out.append(_pad_box(p + dir, p + dir * length, p.y - 1))
	return out

static func _igloo(seed: int, sc: Vector2i, kcfg: Dictionary) -> Dictionary:
	var rng := _rng(seed, sc, &"igloo")
	var bx := (sc.x << 4) + 8
	var bz := (sc.y << 4) + 8
	if not _biome_ok(kcfg, _biome_at(seed, bx, bz)):
		return {}
	var top := _tpl(String(kcfg.get("top", "")))
	if top.is_empty():
		return {}
	var size: Vector3i = top["size"]
	var rot := rng.randi_range(0, 3)
	var origin := Vector3i(bx - size.x / 2, _h(seed, bx, bz), bz - size.z / 2)
	if _relief({"min": origin, "max": origin + size - Vector3i(1, 1, 1)}) > int(kcfg.get("max_relief", 6)):
		return {}
	var fill := String(kcfg.get("fill", "minecraft:snow_block"))
	var top_ground := _floor_ground(fill)
	top_ground["clear_from"] = 1
	var requests: Array = [{
		"template": String(kcfg.get("top", "")), "source": _source, "name": "igloo_top",
		"origin": origin, "rot": rot, "mirror": "", "loot": _loot,
		"ground": top_ground, "clear": [[3, 1, -3, 3, 2, -1]],
	}]
	if rng.randf() >= float(kcfg.get("basement_chance", 0.5)):
		return {"requests": requests, "center": Vector3i(bx, origin.y + size.y + 1, bz), "count": 1}
	var segments := maxi(int(kcfg.get("segments", 1)), 1)
	var middle := String(kcfg.get("middle", ""))
	var bottom_name := String(kcfg.get("bottom", ""))
	var mid_t := _tpl(middle)
	var bot_t := _tpl(bottom_name)
	if mid_t.is_empty() or bot_t.is_empty():
		return {"requests": requests, "center": Vector3i(bx, origin.y + size.y + 1, bz), "count": 1}
	var mid_size: Vector3i = mid_t["size"]
	var bot_size: Vector3i = bot_t["size"]
	var hatch := _rot(_IGLOO_HATCH, size, rot)
	var mid_off := hatch - _rot(_IGLOO_SHAFT_MID, mid_size, rot)
	var bot_off := hatch - _rot(_IGLOO_SHAFT_BOTTOM, bot_size, rot)
	var layer := 1
	var low_y := origin.y - mid_size.y
	for i in range(segments):
		low_y = origin.y - mid_size.y - mid_size.y * i
		requests.append(_shaft_piece(middle, Vector3i(origin.x, low_y, origin.z) + mid_off, rot, layer))
		layer += 1
	var bottom := {
		"template": bottom_name, "source": _source, "name": "igloo_bottom",
		"origin": Vector3i(origin.x, low_y - bot_size.y, origin.z) + bot_off,
		"rot": rot, "mirror": "", "layer": layer, "loot": _loot,
	}
	requests.append(bottom)
	return {"requests": requests, "center": Vector3i(bx, origin.y + size.y + 1, bz), "count": requests.size()}

static func _shaft_piece(name: String, origin: Vector3i, rot: int, layer: int) -> Dictionary:
	return {
		"template": name, "source": _source, "name": "igloo_middle_%d" % layer,
		"origin": origin, "rot": rot, "mirror": "", "layer": layer, "loot": _loot,
	}

static func _outpost(seed: int, sc: Vector2i, kcfg: Dictionary) -> Dictionary:
	var rng := _rng(seed, sc, &"pillager_outpost")
	var bx := (sc.x << 4) + 8
	var bz := (sc.y << 4) + 8
	if not _biome_ok(kcfg, _biome_at(seed, bx, bz)):
		return {}
	var plate := _pool_template(rng, String(kcfg.get("start_pool", "")))
	var tower := _pool_template(rng, String(kcfg.get("tower_pool", "")))
	if plate.is_empty() or tower.is_empty():
		return {}
	var ground := _lowest(seed, bx, bz, 8)
	var rot := rng.randi_range(0, 3)
	var ctx := _ctx(seed, rng, kcfg, Vector2i(bx, bz))
	var ps: Vector3i = _tpl(String(plate["template"]))["size"]
	var ts: Vector3i = _tpl(String(tower["template"]))["size"]
	var first := _commit(ctx, _candidate(String(plate["template"]),
		Vector3i(bx - ps.x / 2, ground, bz - ps.z / 2), rot, String(plate.get("projection", "rigid"))))
	var keep := _commit(ctx, _candidate(String(tower["template"]),
		Vector3i(bx - ts.x / 2, ground + 1, bz - ts.z / 2), rot, String(tower.get("projection", "rigid"))))
	if first.is_empty():
		return {}
	first["surface"] = true
	first["skip_base"] = true
	_assemble(ctx, [first], int(kcfg.get("depth", 7)))
	var skip := _skip_boxes(ctx)
	var requests: Array = []
	for piece: Dictionary in ctx["pieces"]:
		requests.append(_request(ctx, piece, skip))
	if keep.is_empty():
		keep = first
	return {"requests": requests, "center": Vector3i(bx, ground + ts.y + 1, bz), "count": requests.size()}

static func _lowest(seed: int, bx: int, bz: int, half: int) -> int:
	var out := _h(seed, bx, bz)
	for dx in range(-half, half, 2):
		for dz in range(-half, half, 2):
			out = mini(out, _h(seed, bx + dx, bz + dz))
	return out

static func _portal(seed: int, sc: Vector2i, kcfg: Dictionary) -> Dictionary:
	var rng := _rng(seed, sc, &"ruined_portal")
	var bx := (sc.x << 4) + 8
	var bz := (sc.y << 4) + 8
	if not _biome_ok(kcfg, _biome_at(seed, bx, bz)):
		return {}
	var names: Variant = kcfg.get("templates", [])
	if not (names is Array) or (names as Array).is_empty():
		return {}
	var name := String((names as Array)[rng.randi_range(0, (names as Array).size() - 1)])
	var t := _tpl(name)
	if t.is_empty():
		return {}
	var size: Vector3i = t["size"]
	var rot := rng.randi_range(0, 3)
	var ps := _placed_size(size, rot)
	var origin := Vector3i(bx - ps.x / 2, 0, bz - ps.z / 2)
	if _relief({"min": origin, "max": origin + ps - Vector3i(1, 1, 1)}) > int(kcfg.get("max_relief", 6)):
		return {}
	var ground := _lowest(seed, bx, bz, 2)
	var ground_cfg := _floor_ground(String(kcfg.get("fill", "minecraft:netherrack")))
	ground_cfg["clear_from"] = 1
	return {"requests": [{
		"template": name, "source": _source, "name": name,
		"origin": Vector3i(origin.x, ground, origin.z), "rot": rot, "mirror": "",
		"loot": _loot, "ground": ground_cfg,
	}], "center": Vector3i(bx, ground + size.y + 1, bz), "count": 1}

static func box_template(key: String, pieces: Array) -> Dictionary:
	var bounds := _bounds_of(pieces)
	var lo: Vector3i = bounds[0]
	var last: Variant = _box_last.get(key)
	if last is Dictionary and (last as Dictionary)["origin"] == lo:
		return last
	var size: Vector3i = (bounds[1] as Vector3i) - lo + Vector3i(1, 1, 1)
	var cells := PackedByteArray()
	cells.resize(size.x * size.y * size.z)
	var palette: Array = []
	var index: Dictionary = {}
	for piece: Dictionary in pieces:
		var id := String(piece.get("id", ""))
		var pkey := JSON.stringify([id, piece.get("props", {}), piece.get("loot", "")])
		if not index.has(pkey):
			var entry: Dictionary = {"id": id}
			if (piece.get("props", {}) as Dictionary).size() > 0:
				entry["props"] = piece["props"]
			if String(piece.get("loot", "")) != "":
				entry["loot"] = String(piece["loot"])
			palette.append(entry)
			index[pkey] = palette.size()
		var code: int = index[pkey]
		var mn: Vector3i = piece["min"]
		var mx: Vector3i = piece["max"]
		for y in range(mn.y, mx.y + 1):
			for z in range(mn.z, mx.z + 1):
				for x in range(mn.x, mx.x + 1):
					cells[(x - lo.x) + (z - lo.z) * size.x + (y - lo.y) * size.x * size.z] = code
	var tpl := {
		"size": [size.x, size.y, size.z], "palette": palette, "origin": lo,
		"cells": Marshalls.raw_to_base64(cells), "jigsaws": [], "doors": [], "entities": [],
	}
	_box_last[key] = tpl
	return tpl

static func _bounds_of(pieces: Array) -> Array:
	var lo := Vector3i(1000000, 1000000, 1000000)
	var hi := Vector3i(-1000000, -1000000, -1000000)
	for piece: Dictionary in pieces:
		var mn: Vector3i = piece["min"]
		var mx: Vector3i = piece["max"]
		lo = Vector3i(mini(lo.x, mn.x), mini(lo.y, mn.y), mini(lo.z, mn.z))
		hi = Vector3i(maxi(hi.x, mx.x), maxi(hi.y, mx.y), maxi(hi.z, mx.z))
	return [lo, hi]
