extends RefCounted

const _TreesOak := preload("res://packs/vanilla/gen/trees_oak.gd")
const _TreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")

const _LOG_TAG: StringName = &"minecraft:oak_logs"
const _LEAF_TAG: StringName = &"minecraft:leaves"
const _PLANT_IDS: Array[StringName] = [&"minecraft:cactus", &"minecraft:bamboo"]
const _SAPLING_KIND: String = "oak"
const _SAPLING_HEIGHTS: Array[int] = [4, 5, 6]
const _SAPLING_MIN_LEAVES: int = 8
const _SAPLING_LEAF_LAYERS: Array = [[-2, 2], [-1, 2], [0, 1]]
const _SAPLING_TOP_OFFSETS: Array[Vector2i] = [
	Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 0), Vector2i(-1, 0)]

static var _species_of_log: Dictionary = {}

static func group_for(pos: Vector3i, state: McBlockState, cause: StringName = &"") -> Array[Vector3i]:
	var def := state.def() if state != null else null
	if def == null:
		return []
	var id: StringName = state.def_id
	if _PLANT_IDS.has(id):
		if cause == &"entity":
			return []
		return _column_group(pos, id)
	var grown := _grown_group(pos, id)
	if not grown.is_empty():
		return grown
	if (def as McBlockDef).tags.has(_LOG_TAG):
		var oak := _trees_oak_group(pos)
		if not oak.is_empty():
			return oak
	return _sapling_group(pos, id)

static func _trees_oak_group(pos: Vector3i) -> Array[Vector3i]:
	var c := Mc.world.chunk_of(pos)
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := Vector2i(c.x + dcx, c.y + dcz)
			for t_v: Variant in _TreesOak.tree_positions_for(Mc.world.seed, nc.x, nc.y):
				var t: Dictionary = t_v
				var cells := _TreesOak.tree_cells(t, nc)
				var th := int(t.th)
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

static func _grown_group(pos: Vector3i, log_id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	if not _species_of().has(log_id):
		return out
	var leaf_id: StringName = _species_of()[log_id]["leaf"]
	var kind: String = _species_of()[log_id]["kind"]
	var c := Mc.world.chunk_of(pos)
	var wseed: int = Mc.world.seed
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := Vector2i(c.x + dcx, c.y + dcz)
			for t_v: Variant in _TreesBiomes.tree_positions_for(wseed, nc.x, nc.y):
				var t: Dictionary = t_v
				if String(t.kind) != kind:
					continue
				var cells: Dictionary = _TreesBiomes.tree_cells(t, nc)
				if not (cells["logs"] as Array).has(pos):
					continue
				var seen: Dictionary = {}
				for cell_v: Variant in cells["logs"]:
					var cell: Vector3i = cell_v
					if seen.has(cell):
						continue
					if Mc.world.get_block(cell).def_id == log_id:
						seen[cell] = true
						out.append(cell)
				for cell_v: Variant in cells["leaves"]:
					var cell: Vector3i = cell_v
					if seen.has(cell):
						continue
					if Mc.world.get_block(cell).def_id == leaf_id:
						seen[cell] = true
						out.append(cell)
				return out
	return out

static func _column_group(pos: Vector3i, id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for dir in [1, -1]:
		var y: int = pos.y + dir
		while Mc.world.get_block(Vector3i(pos.x, y, pos.z)).def_id == id:
			out.append(Vector3i(pos.x, y, pos.z))
			y += dir
	return out

static func _sapling_group(pos: Vector3i, log_id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var info: Variant = _species_of().get(log_id)
	if info == null or String((info as Dictionary)["kind"]) != _SAPLING_KIND:
		return out
	var leaf_id: StringName = (info as Dictionary)["leaf"]
	var best_leaves: Array[Vector3i] = []
	var best_live := 0
	var best_h := 0
	var best_base := 0
	for h_v: Variant in _SAPLING_HEIGHTS:
		var h: int = int(h_v)
		for dy in range(h):
			var base_y: int = pos.y - dy
			var live := 0
			for i in range(h):
				var cell := Vector3i(pos.x, base_y + i, pos.z)
				if cell == pos:
					continue
				if Mc.world.get_block(cell).def_id == log_id:
					live += 1
			if live == 0:
				continue
			var leaves := _template_leaves(pos, base_y, h, leaf_id)
			if leaves.size() < _SAPLING_MIN_LEAVES:
				continue
			var better := false
			if leaves.size() > best_leaves.size():
				better = true
			elif leaves.size() == best_leaves.size() and live > best_live:
				better = true
			elif leaves.size() == best_leaves.size() and live == best_live and h > best_h:
				better = true
			if not better:
				continue
			best_leaves = leaves
			best_live = live
			best_h = h
			best_base = base_y
	if best_leaves.is_empty():
		return out
	for i in range(best_h):
		var cell := Vector3i(pos.x, best_base + i, pos.z)
		if cell != pos and Mc.world.get_block(cell).def_id == log_id:
			out.append(cell)
	out.append_array(best_leaves)
	return out

static func _template_leaves(pos: Vector3i, base_y: int, h: int, leaf_id: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for layer_v: Variant in _SAPLING_LEAF_LAYERS:
		var layer: Array = layer_v
		var r: int = int(layer[1])
		var y: int = base_y + h + int(layer[0])
		for dx in range(-r, r + 1):
			for dz in range(-r, r + 1):
				if dx == 0 and dz == 0:
					continue
				if r > 1 and absi(dx) == r and absi(dz) == r:
					continue
				var cell := Vector3i(pos.x + dx, y, pos.z + dz)
				if Mc.world.get_block(cell).def_id == leaf_id:
					out.append(cell)
	for d: Vector2i in _SAPLING_TOP_OFFSETS:
		var top := Vector3i(pos.x + d.x, base_y + h + 1, pos.z + d.y)
		if Mc.world.get_block(top).def_id == leaf_id:
			out.append(top)
	return out
