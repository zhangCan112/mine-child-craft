extends RefCounted

const LATEST_FORMAT := 2

static func migrate_meta(meta: Dictionary) -> Dictionary:
	var fmt := int(meta.get("format", 0))
	if fmt < 1 or fmt > LATEST_FORMAT:
		return {}
	if fmt == LATEST_FORMAT:
		return meta
	meta["format"] = LATEST_FORMAT
	meta["chunk_entities_v2"] = true
	if not meta.has("entities"):
		meta["entities"] = []
	if not meta.has("fragments"):
		meta["fragments"] = {}
	return meta

static func migrate_chunk(dict: Dictionary) -> Dictionary:
	if dict.is_empty():
		return dict
	var sections_v: Variant = dict.get("sections", {})
	if sections_v is Dictionary:
		for sy_s: String in sections_v:
			var sec_v: Variant = sections_v[sy_s]
			if not (sec_v is Dictionary):
				continue
			var sec: Dictionary = sec_v
			if not sec.has("codec"):
				sec["codec"] = "raw"
	if dict.has("biomes") and not dict.has("biomes_codec"):
		dict["biomes_codec"] = "raw"
	return dict
