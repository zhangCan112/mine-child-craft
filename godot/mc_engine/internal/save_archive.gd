extends RefCounted

const _Format := preload("res://mc_engine/internal/save_format.gd")
const _TMP_EXPORT := "user://mc/_tmp_export.zip"
const _TMP_IMPORT := "user://mc/_tmp_import.zip"

static func export_slot(slot: int, dest_zip: String) -> bool:
	if not FileAccess.file_exists(_Format.meta_path(slot)):
		return false
	if not _ensure_parent(dest_zip):
		return false
	if FileAccess.file_exists(dest_zip) and DirAccess.remove_absolute(dest_zip) != OK:
		return false
	return _pack(slot, dest_zip)

static func export_slot_bytes(slot: int) -> PackedByteArray:
	DirAccess.make_dir_recursive_absolute("user://mc/")
	if not export_slot(slot, _TMP_EXPORT):
		return PackedByteArray()
	var bytes := FileAccess.get_file_as_bytes(_TMP_EXPORT)
	DirAccess.remove_absolute(_TMP_EXPORT)
	return bytes

static func next_free_slot() -> int:
	var n := 1
	while FileAccess.file_exists(_Format.meta_path(n)) or _Format.slot_occupied(n):
		n += 1
	return n

static func import_zip(zip_path: String) -> int:
	var reader := ZIPReader.new()
	if reader.open(zip_path) != OK:
		return -1
	var plan := _validated(reader)
	if plan.is_empty():
		reader.close()
		return -1
	var slot := next_free_slot()
	var dir := _Format.slot_dir(slot)
	if DirAccess.make_dir_recursive_absolute(dir) != OK:
		reader.close()
		return -1
	var ok := _dump(reader, plan, dir)
	reader.close()
	if not ok:
		_Format.remove_slot(slot)
		return -1
	return slot

static func import_bytes(bytes: PackedByteArray) -> int:
	if bytes.is_empty():
		return -1
	DirAccess.make_dir_recursive_absolute("user://mc/")
	var f := FileAccess.open(_TMP_IMPORT, FileAccess.WRITE)
	if f == null:
		return -1
	f.store_buffer(bytes)
	f.close()
	var slot := import_zip(_TMP_IMPORT)
	DirAccess.remove_absolute(_TMP_IMPORT)
	return slot

static func _ensure_parent(dest_zip: String) -> bool:
	var parent := dest_zip.get_base_dir()
	if parent.is_empty() or DirAccess.dir_exists_absolute(parent):
		return true
	return DirAccess.make_dir_recursive_absolute(parent) == OK

static func _pack(slot: int, dest_zip: String) -> bool:
	var names: Array[String] = []
	var dir := _Format.slot_dir(slot)
	for f: String in DirAccess.get_files_at(dir):
		if f == "meta.json" or (f.begins_with("c_") and f.ends_with(".json")):
			names.append(f)
	names.sort()
	var packer := ZIPPacker.new()
	if packer.open(dest_zip, ZIPPacker.APPEND_CREATE) != OK:
		return false
	for fname: String in names:
		var bytes := FileAccess.get_file_as_bytes(dir + fname)
		if bytes.is_empty() or packer.start_file(fname) != OK:
			packer.close()
			return false
		if packer.write_file(bytes) != OK:
			packer.close()
			return false
		if packer.close_file() != OK:
			packer.close()
			return false
	return packer.close() == OK

static func _validated(reader: ZIPReader) -> Dictionary:
	var meta: Dictionary = {}
	var payload: Array[String] = []
	var seen_meta := false
	for name_v: Variant in reader.get_files():
		var name := String(name_v)
		if name.contains("..") or name.contains("/") or name.contains("\\") or name.contains(":"):
			return {}
		if name == "meta.json":
			seen_meta = true
			meta = _json_of(reader, name)
			if meta.is_empty():
				return {}
			payload.append(name)
			continue
		if name.begins_with("c_") and name.ends_with(".json"):
			payload.append(name)
			continue
		return {}
	if not seen_meta or not _Format.is_supported(int(meta.get("format", 0))):
		return {}
	return {"meta": meta, "payload": payload}

static func _json_of(reader: ZIPReader, fname: String) -> Dictionary:
	var bytes := reader.read_file(fname)
	if bytes.is_empty():
		return {}
	var parsed: Variant = JSON.parse_string(bytes.get_string_from_utf8())
	if not (parsed is Dictionary):
		return {}
	return parsed

static func _dump(reader: ZIPReader, plan: Dictionary, dir: String) -> bool:
	for fname_v: Variant in plan.get("payload", []):
		var fname := String(fname_v)
		var bytes := reader.read_file(fname)
		var f := FileAccess.open(dir + fname, FileAccess.WRITE)
		if bytes.is_empty() or f == null:
			return false
		if not f.store_buffer(bytes):
			f.close()
			return false
		f.close()
	return true
