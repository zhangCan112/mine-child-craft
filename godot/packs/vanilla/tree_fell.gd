extends RefCounted

const _TreesOak := preload("res://packs/vanilla/gen/trees_oak.gd")
const _TreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")

const _LOG_TAG: StringName = &"minecraft:oak_logs"
const _LEAF_TAG: StringName = &"minecraft:leaves"
const _CACTUS: StringName = &"minecraft:cactus"
const _BAMBOO: StringName = &"minecraft:bamboo"
const _SAPLING_KIND: String = "oak"
const _SAPLING_HEIGHTS: Array[int] = [4, 5, 6]
const _SAPLING_MIN_LEAVES: int = 8
const _SAPLING_TOP_OFFSETS: Array[Vector2i] = [
	Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 0), Vector2i(-1, 0)]
const _CHUNK_INDEX_MAX: int = 256

static var _species_of_log: Dictionary = {}
static var _tree_index_seed: int = -999999999
static var _tree_index: Dictionary = {}
static var _oak_index_seed: int = -999999999
static var _oak_index: Dictionary = {}
static var _sap_leaf_offs: Array[Vector3i] = []

static func group_for(pos: Vector3i, state: McBlockState, cause: StringName = &"") -> Array[Vector3i]:
	if state == null:
		return []
	var id: StringName = state.def_id
	if id == _CACTUS or id == _BAMBOO:
		if cause == &"entity":
			return []
		return _column_group(pos, id)
	var def := state.def()
	if def == null:
		return []
	var grown := _grown_group(pos, id)
	if not grown.is_empty():
		return grown
	if (def as McBlockDef).tags.has(_LOG_TAG):
		var oak := _trees_oak_group(pos)
		if not oak.is_empty():
			return oak
	return _sapling_group(pos, id)

static func _build_oak_index(wseed: int, cc: Vector2i) -> Dictionary:
	var map: Dictionary = {}
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := Vector2i(cc.x + dcx, cc.y + dcz)
			for t_v: Variant in _TreesOak.tree_positions_for(wseed, nc.x, nc.y):
				var t: Dictionary = t_v
				var tx: int = (nc.x << 4) + int(t.lx)
				var tz: int = (nc.y << 4) + int(t.lz)
				if (tx >> 4) != cc.x or (tz >> 4) != cc.y:
					continue
				var rec := {"cells": _TreesOak.tree_cells(t, nc), "th": int(t.th)}
				var key := Vector2i(tx, tz)
				var list_v: Variant = map.get(key)
				if list_v == null:
					map[key] = [rec]
				else:
					(list_v as Array).append(rec)
	return map

static func _trees_oak_group(pos: Vector3i) -> Array[Vector3i]:
	var wseed: int = Mc.world.seed
	if wseed != _oak_index_seed:
		_oak_index_seed = wseed
		_oak_index.clear()
	var cc := Vector2i(pos.x >> 4, pos.z >> 4)
	var map_v: Variant = _oak_index.get(cc)
	if map_v == null:
		if _oak_index.size() >= _CHUNK_INDEX_MAX:
			_oak_index.clear()
		map_v = _build_oak_index(wseed, cc)
		_oak_index[cc] = map_v
	var recs_v: Variant = (map_v as Dictionary).get(Vector2i(pos.x, pos.z))
	if recs_v == null:
		return []
	for rec_v: Variant in recs_v:
		var rec: Dictionary = rec_v
		var th: int = int(rec["th"])
		var cells: Array = rec["cells"]
		var hit := false
		for i in range(th):
			if cells[i] == pos:
				hit = true
				break
		if not hit:
			continue
		var out: Array[Vector3i] = []
		for cell_v: Variant in cells:
			var cell: Vector3i = cell_v
			var st := Mc.world.get_block(cell)
			if st.is_air():
				continue
			var d := st.def()
			if d == null:
				continue
			if (d as McBlockDef).tags.has(_LOG_TAG) or (d as McBlockDef).tags.has(_LEAF_TAG):
				out.append(cell)
		return out
	return []

static func _species_of() -> Dictionary:
	if _species_of_log.is_empty():
		for kind_v: Variant in _TreesBiomes._SPECIES.keys():
			var spec: Dictionary = _TreesBiomes._SPECIES[kind_v]
			if String(spec["leaf"]) == "":
				continue
			_species_of_log[StringName(String(spec["log"]))] = {
				"leaf": StringName(String(spec["leaf"])), "kind": String(kind_v)}
	return _species_of_log

static func _build_chunk_index(wseed: int, cc: Vector2i) -> Dictionary:
	var map: Dictionary = {}
	var table := _species_of()
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := Vector2i(cc.x + dcx, cc.y + dcz)
			for t_v: Variant in _TreesBiomes.tree_positions_for(wseed, nc.x, nc.y):
				var t: Dictionary = t_v
				var spec: Dictionary = _TreesBiomes._SPECIES[t.kind]
				if String(spec["leaf"]) == "":
					continue
				var log_id := StringName(String(spec["log"]))
				if not table.has(log_id):
					continue
				var tx: int = (nc.x << 4) + int(t.lx)
				var tz: int = (nc.y << 4) + int(t.lz)
				var cols: Array[Vector2i] = [Vector2i(tx, tz)]
				if String(spec["shape"]) == "flat":
					var lean: Array = t.lean
					var c2 := Vector2i(tx + int(lean[0]), tz + int(lean[1]))
					if c2 != cols[0]:
						cols.append(c2)
				var hit := false
				for col: Vector2i in cols:
					if (col.x >> 4) == cc.x and (col.y >> 4) == cc.y:
						hit = true
						break
				if not hit:
					continue
				var cells: Dictionary = _TreesBiomes.tree_cells(t, nc)
				var logs: Array[Vector3i] = []
				var seen: Dictionary = {}
				for c_v: Variant in cells["logs"]:
					var c: Vector3i = c_v
					if seen.has(c):
						continue
					seen[c] = true
					logs.append(c)
				var leaves: Array[Vector3i] = []
				for c_v: Variant in cells["leaves"]:
					var c: Vector3i = c_v
					if seen.has(c):
						continue
					seen[c] = true
					leaves.append(c)
				var rec := {"log_id": log_id, "leaf_id": StringName(String(spec["leaf"])),
					"logs": logs, "leaves": leaves}
				for col: Vector2i in cols:
					if (col.x >> 4) != cc.x or (col.y >> 4) != cc.y:
						continue
					var list_v: Variant = map.get(col)
					if list_v == null:
						map[col] = [rec]
					else:
						(list_v as Array).append(rec)
	return map

static func _grown_group(pos: Vector3i, log_id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var info: Variant = _species_of().get(log_id)
	if info == null:
		return out
	var leaf_id: StringName = (info as Dictionary)["leaf"]
	var wseed: int = Mc.world.seed
	if wseed != _tree_index_seed:
		_tree_index_seed = wseed
		_tree_index.clear()
	var cc := Vector2i(pos.x >> 4, pos.z >> 4)
	var map_v: Variant = _tree_index.get(cc)
	if map_v == null:
		if _tree_index.size() >= _CHUNK_INDEX_MAX:
			_tree_index.clear()
		map_v = _build_chunk_index(wseed, cc)
		_tree_index[cc] = map_v
	var recs_v: Variant = (map_v as Dictionary).get(Vector2i(pos.x, pos.z))
	if recs_v == null:
		return out
	for rec_v: Variant in recs_v:
		var rec: Dictionary = rec_v
		if rec["log_id"] != log_id:
			continue
		var logs: Array = rec["logs"]
		if not logs.has(pos):
			continue
		for c_v: Variant in logs:
			if Mc.world.get_block(c_v).def_id == log_id:
				out.append(c_v)
		var leaves: Array = rec["leaves"]
		for c_v: Variant in leaves:
			if Mc.world.get_block(c_v).def_id == leaf_id:
				out.append(c_v)
		return out
	return out

static func _column_group(pos: Vector3i, id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var x: int = pos.x
	var z: int = pos.z
	var y: int = pos.y + 1
	while Mc.world.get_block(Vector3i(x, y, z)).def_id == id:
		out.append(Vector3i(x, y, z))
		y += 1
	y = pos.y - 1
	while Mc.world.get_block(Vector3i(x, y, z)).def_id == id:
		out.append(Vector3i(x, y, z))
		y -= 1
	return out

static func _sap_offs() -> Array[Vector3i]:
	if _sap_leaf_offs.is_empty():
		for layer_v: Variant in [[-1, 2], [0, 2], [1, 1]]:
			var layer: Array = layer_v
			var dy: int = int(layer[0])
			var r: int = int(layer[1])
			for dx in range(-r, r + 1):
				for dz in range(-r, r + 1):
					if dx == 0 and dz == 0:
						continue
					if r > 1 and absi(dx) == r and absi(dz) == r:
						continue
					_sap_leaf_offs.append(Vector3i(dx, dy, dz))
		for d: Vector2i in _SAPLING_TOP_OFFSETS:
			_sap_leaf_offs.append(Vector3i(d.x, 2, d.y))
	return _sap_leaf_offs

static func _cand_before(lives: Array[int], hs: Array[int], bases: Array[int], a: int, b: int) -> bool:
	if lives[a] != lives[b]:
		return lives[a] > lives[b]
	if hs[a] != hs[b]:
		return hs[a] > hs[b]
	return bases[a] > bases[b]

static func _sapling_group(pos: Vector3i, log_id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var info: Variant = _species_of().get(log_id)
	if info == null or String((info as Dictionary)["kind"]) != _SAPLING_KIND:
		return out
	var leaf_id: StringName = (info as Dictionary)["leaf"]
	var y0: int = pos.y - 5
	var col: Array[StringName] = []
	for k in range(11):
		col.append(Mc.world.get_block(Vector3i(pos.x, y0 + k, pos.z)).def_id)
	var lives: Array[int] = []
	var hs: Array[int] = []
	var bases: Array[int] = []
	for h in _SAPLING_HEIGHTS:
		for dy in range(h):
			var base_y: int = pos.y - dy
			var live := 0
			for i in range(h):
				var c_y: int = base_y + i
				if c_y == pos.y:
					continue
				if col[c_y - y0] == log_id:
					live += 1
			if live == 0:
				continue
			lives.append(live)
			hs.append(h)
			bases.append(base_y)
	var count := lives.size()
	if count == 0:
		return out
	var order: Array[int] = []
	for i in range(count):
		var j := order.size()
		order.append(i)
		while j > 0 and _cand_before(lives, hs, bases, i, order[j - 1]):
			order[j] = order[j - 1]
			j -= 1
		order[j] = i
	var offs := _sap_offs()
	var best_leaves: Array[Vector3i] = []
	var best_h := 0
	var best_base := 0
	var leaf_cache: Dictionary = {}
	for oi in order:
		var h: int = hs[oi]
		var base_y: int = bases[oi]
		var top: int = base_y + h - 1
		var leaves: Array[Vector3i] = []
		if leaf_cache.has(top):
			leaves = leaf_cache[top]
		else:
			for off: Vector3i in offs:
				var cell := Vector3i(pos.x + off.x, top + off.y, pos.z + off.z)
				if Mc.world.get_block(cell).def_id == leaf_id:
					leaves.append(cell)
			leaf_cache[top] = leaves
		if leaves.size() < _SAPLING_MIN_LEAVES:
			continue
		if leaves.size() > best_leaves.size():
			best_leaves = leaves
			best_h = h
			best_base = base_y
			if best_leaves.size() >= offs.size():
				break
	if best_leaves.is_empty():
		return out
	for i in range(best_h):
		var c_y: int = best_base + i
		if c_y != pos.y and col[c_y - y0] == log_id:
			out.append(Vector3i(pos.x, c_y, pos.z))
	out.append_array(best_leaves)
	return out
