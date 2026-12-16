extends RefCounted

const _FORMAT: int = 2
const _ROOT: StringName = &"overworld"

static func is_supported(fmt: int) -> bool:
	return fmt >= 1 and fmt <= _FORMAT

static func slot_dir(slot: int) -> String:
	return "user://mc/slot%d/" % slot

static func meta_path(slot: int) -> String:
	return slot_dir(slot) + "meta.json"

static func chunk_path(slot: int, cx: int, cz: int, layer: StringName = &"overworld") -> String:
	if same_layer(layer, _ROOT):
		return "%sc_%d_%d.json" % [slot_dir(slot), cx, cz]
	return "%sc_%s.%d_%d.json" % [slot_dir(slot), safe_layer(layer), cx, cz]

static func safe_layer(layer: StringName) -> String:
	var out := ""
	for ch in String(layer).to_lower():
		if (ch >= "a" and ch <= "z") or (ch >= "0" and ch <= "9"):
			out += ch
		else:
			out += "_"
	return out

static func same_layer(a: StringName, b: StringName) -> bool:
	return safe_layer(a) == safe_layer(b)

static func parse_chunk_name(f: String) -> Dictionary:
	if not (f.begins_with("c_") and f.ends_with(".json")):
		return {}
	var body := f.trim_prefix("c_").trim_suffix(".json")
	var layer: StringName = _ROOT
	var coords := body
	var dot := body.find(".")
	if dot >= 0:
		layer = StringName(body.substr(0, dot))
		coords = body.substr(dot + 1)
	var parts := coords.split("_")
	if parts.size() != 2 or not parts[0].is_valid_int() or not parts[1].is_valid_int():
		return {}
	return {"layer": layer, "cx": int(parts[0]), "cz": int(parts[1])}

static func write_json(path: String, dict: Dictionary) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(dict))
	f.close()
	return true

static func read_json(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		return {}
	var text := FileAccess.get_file_as_string(path)
	if text.is_empty():
		return {}
	var parser := JSON.new()
	if parser.parse(text) != OK:
		return {}
	var parsed: Variant = parser.get_data()
	if not (parsed is Dictionary):
		return {}
	return parsed

static func remove_slot(slot: int) -> bool:
	var dir := slot_dir(slot)
	if not DirAccess.dir_exists_absolute(dir):
		return true
	for f: String in DirAccess.get_files_at(dir):
		var err := DirAccess.remove_absolute(dir + f)
		if err != OK:
			return false
	return DirAccess.remove_absolute(dir) == OK
