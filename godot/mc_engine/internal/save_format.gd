extends RefCounted

const _FORMAT: int = 2

static func is_supported(fmt: int) -> bool:
	return fmt >= 1 and fmt <= _FORMAT

static func slot_dir(slot: int) -> String:
	return "user://mc/slot%d/" % slot

static func meta_path(slot: int) -> String:
	return slot_dir(slot) + "meta.json"

static func chunk_path(slot: int, cx: int, cz: int) -> String:
	return "%sc_%d_%d.json" % [slot_dir(slot), cx, cz]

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
