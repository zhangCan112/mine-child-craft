extends RefCounted

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")

static func encode(col: RefCounted) -> Dictionary:
	var sections: Dictionary = {}
	for sy in range(_Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec == null or sec.is_empty():
			continue
		var max_idx: int = 0
		for v in sec.ids:
			if int(v) > max_idx:
				max_idx = int(v)
		var pal: Array = []
		for i in range(max_idx + 1):
			var s: McBlockState = sec.pal[i]
			pal.append([String(s.def_id), s.props.duplicate()])
		sections[str(sy)] = {
			"pal": pal,
			"ids": Marshalls.raw_to_base64(sec.ids),
		}
	return {"cx": col.cx, "cz": col.cz, "sections": sections}

static func decode(dict: Dictionary) -> RefCounted:
	var col: RefCounted = _Column.new(int(dict.get("cx", 0)), int(dict.get("cz", 0)))
	var sections_v: Variant = dict.get("sections", {})
	if not (sections_v is Dictionary):
		return col
	for sy_s: String in sections_v:
		var sy := int(sy_s)
		if sy < 0 or sy >= _Column._SECTION_COUNT:
			continue
		var sec_v: Dictionary = sections_v[sy_s]
		var sec: RefCounted = col.ensure_section(sy)
		var pal_v: Array = sec_v.get("pal", [])
		var pal: Array[McBlockState] = []
		for e_v: Variant in pal_v:
			var e: Array = e_v
			var def_id: StringName = StringName(str(e[0]))
			var props: Dictionary = {}
			if e.size() > 1 and e[1] is Dictionary:
				props = _restore_props(e[1])
			if def_id == &"":
				pal.append(_Section._AIR)
			elif Mc.blocks.has(def_id):
				pal.append(Mc.blocks.state(def_id, props))
			else:
				var s := McBlockState.new()
				s.def_id = def_id
				s.props = props
				pal.append(s)
		if pal.is_empty():
			pal.append(_Section._AIR)
		sec.pal = pal
		var ids_v: Variant = sec_v.get("ids", "")
		var ids := Marshalls.base64_to_raw(str(ids_v))
		if ids.size() == _Section._CELLS:
			sec.ids = ids
	_recompute_heightmap(col)
	col.state = _Column._LOADING
	col.modified = true
	col.save_dirty = false
	return col

static func _restore_props(props: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for k: String in props:
		var v: Variant = props[k]
		if v is String:
			v = StringName(v)
		elif v is float and is_equal_approx(v, floorf(v)):
			v = int(v)
		out[StringName(k)] = v
	return out

static func _recompute_heightmap(col: RefCounted) -> void:
	for x in range(_Topology._SECTION):
		for z in range(_Topology._SECTION):
			var top: int = -1
			for sy in range(_Column._SECTION_COUNT - 1, -1, -1):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				var found := false
				for ly in range(_Topology._SECTION - 1, -1, -1):
					var i: int = x + _Topology._SECTION * (z + _Topology._SECTION * ly)
					if sec.ids[i] != 0:
						top = sy * _Topology._SECTION + ly + _Topology._MIN_Y
						found = true
						break
				if found:
					break
			col.heightmap[x + _Topology._SECTION * z] = top + 1
