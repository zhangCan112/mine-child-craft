extends RefCounted

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static func encode(col: RefCounted, col_entities: Array = []) -> Dictionary:
	var compress := bool(_Rule.value(&"save_compression"))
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
			"ids": _pack_bytes(sec.ids, compress),
			"codec": "deflate" if compress else "raw",
		}
	var out := {"cx": col.cx, "cz": col.cz, "sections": sections}
	_write_biomes(out, col, compress)
	if not col_entities.is_empty():
		out["entities"] = col_entities
	return out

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
		var ids := _unpack_bytes(str(sec_v.get("ids", "")), str(sec_v.get("codec", "raw")),
			_Section._CELLS)
		if ids.size() == _Section._CELLS:
			sec.ids = ids
			sec.non_air = -1
	_restore_biomes(col, dict)
	_recompute_heightmap(col)
	col.state = _Column._LOADING
	col.modified = true
	col.save_dirty = false
	col.file_ents = decode_entities(dict)
	return col

static func decode_entities(dict: Dictionary) -> Array:
	var v: Variant = dict.get("entities", [])
	if v is Array:
		var arr: Array = v
		return arr
	return []

static func _pack_bytes(data: PackedByteArray, compress: bool) -> String:
	if compress:
		return Marshalls.raw_to_base64(data.compress(FileAccess.COMPRESSION_DEFLATE))
	return Marshalls.raw_to_base64(data)

static func _unpack_bytes(b64: String, codec: String, expect: int) -> PackedByteArray:
	var raw := Marshalls.base64_to_raw(b64)
	if raw.is_empty() or codec != "deflate":
		return raw
	return raw.decompress(expect, FileAccess.COMPRESSION_DEFLATE)

static func _write_biomes(out: Dictionary, col: RefCounted, compress: bool) -> void:
	if col.biomes.is_empty() or col.biome_pal.is_empty():
		return
	var pal: Array = []
	for id: StringName in col.biome_pal:
		pal.append(String(id))
	out["biome_pal"] = pal
	out["biomes"] = _pack_bytes(col.biomes, compress)
	out["biomes_codec"] = "deflate" if compress else "raw"

static func _restore_biomes(col: RefCounted, dict: Dictionary) -> void:
	var pal_v: Variant = dict.get("biome_pal", [])
	var bio_v: Variant = dict.get("biomes", "")
	if not (pal_v is Array) or not (bio_v is String) or (bio_v as String).is_empty():
		return
	var expect := 4 * 4 * 4 * _Column._SECTION_COUNT
	var bio := _unpack_bytes(bio_v, str(dict.get("biomes_codec", "raw")), expect)
	if bio.size() != expect:
		return
	var pal: Array[StringName] = []
	for v: Variant in pal_v:
		pal.append(StringName(str(v)))
	if pal.is_empty():
		return
	col.biome_pal = pal
	col.biomes = bio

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
