extends RefCounted

const _TreesOak := preload("res://packs/vanilla/gen/trees_oak.gd")
const _TreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")

const _LOG_TAG: StringName = &"minecraft:oak_logs"
const _LEAF_TAG: StringName = &"minecraft:leaves"

static var _species_of_log: Dictionary = {}

static func group_for(pos: Vector3i, state: McBlockState, _cause: StringName = &"") -> Array[Vector3i]:
	var def := state.def() if state != null else null
	if def == null:
		return []
	var grown := _grown_group(pos, state.def_id)
	if not grown.is_empty():
		return grown
	if not (def as McBlockDef).tags.has(_LOG_TAG):
		return []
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
