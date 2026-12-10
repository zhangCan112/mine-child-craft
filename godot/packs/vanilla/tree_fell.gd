extends RefCounted

const _Trees := preload("res://packs/vanilla/gen/trees_oak.gd")

const _LOG_TAG: StringName = &"minecraft:oak_logs"
const _LEAF_TAG: StringName = &"minecraft:leaves"

static func group_for(pos: Vector3i, state: McBlockState, _cause: StringName = &"") -> Array[Vector3i]:
	var def := state.def() if state != null else null
	if def == null or not (def as McBlockDef).tags.has(_LOG_TAG):
		return []
	var c := Mc.world.chunk_of(pos)
	for dcx in range(-1, 2):
		for dcz in range(-1, 2):
			var nc := Vector2i(c.x + dcx, c.y + dcz)
			for t_v: Variant in _Trees.tree_positions_for(Mc.world.seed, nc.x, nc.y):
				var t: Dictionary = t_v
				var cells := _Trees.tree_cells(t, nc)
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
