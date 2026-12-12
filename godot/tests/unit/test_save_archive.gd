extends GutTest

const _Archive := preload("res://mc_engine/internal/save_archive.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const ZIP_PATH := "user://mc/archive_out/round_trip.zip"

func before_each() -> void:
	_wipe_mc()

func after_each() -> void:
	_WorldReset.reset_all(self)
	_wipe_mc()

func _wipe_mc() -> void:
	var root := "user://mc/"
	if not DirAccess.dir_exists_absolute(root):
		return
	for f: String in DirAccess.get_files_at(root):
		DirAccess.remove_absolute(root + f)
	for d: String in DirAccess.get_directories_at(root):
		for f: String in DirAccess.get_files_at(root + d + "/"):
			DirAccess.remove_absolute(root + d + "/" + f)
		DirAccess.remove_absolute(root + d)

func _write_slot(slot: int, fmt: int) -> void:
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(slot))
	var meta := {"format": fmt, "seed": 42, "label": "RT", "tick_count": 123,
		"entities": [], "fragments": {}}
	assert_true(_Format.write_json(_Format.meta_path(slot), meta), "meta 写入 slot %d" % slot)
	assert_true(_Format.write_json(_Format.chunk_path(slot, 0, 0),
		{"cx": 0, "cz": 0, "payload": "abc"}), "列写入 slot %d" % slot)

func _slot_text(slot: int, fname: String) -> String:
	return FileAccess.get_file_as_string(_Format.slot_dir(slot) + fname)

func _slot_dirs() -> Array:
	var dirs := Array(DirAccess.get_directories_at("user://mc/"))
	dirs.sort()
	return dirs

func _make_zip(path: String, names: Array) -> void:
	var packer := ZIPPacker.new()
	if packer.open(path, ZIPPacker.APPEND_CREATE) != OK:
		return
	for fname: String in names:
		packer.start_file(fname)
		packer.write_file(_entry_bytes(fname))
		packer.close_file()
	packer.close()

func _entry_bytes(fname: String) -> PackedByteArray:
	if fname == "meta.json":
		return JSON.stringify({"format": 999, "seed": 0}).to_utf8_buffer()
	return JSON.stringify({"cx": 0, "cz": 0}).to_utf8_buffer()

func test_export_import_round_trip() -> void:
	_write_slot(1, _Format._FORMAT)
	assert_true(_Archive.export_slot(1, ZIP_PATH), "export_slot true")
	assert_true(FileAccess.file_exists(ZIP_PATH), "zip 文件存在")
	assert_eq(_Archive.next_free_slot(), 2, "下一空槽 = 2")
	var new_slot: int = _Archive.import_zip(ZIP_PATH)
	assert_eq(new_slot, 2, "导入为新槽 2（绝不覆盖 slot 1）")
	assert_eq(_slot_text(2, "meta.json"), _slot_text(1, "meta.json"), "slot 2 meta 与 slot 1 一致")
	assert_eq(_slot_text(2, "c_0_0.json"), _slot_text(1, "c_0_0.json"), "slot 2 列与 slot 1 一致")
	assert_true(Mc.save.has(1), "slot 1 完好未覆盖")
	assert_eq(Mc.save.list().size(), 2, "list 出 2 槽")

func test_bytes_round_trip() -> void:
	_write_slot(1, _Format._FORMAT)
	_write_slot(2, _Format._FORMAT)
	var bytes := _Archive.export_slot_bytes(1)
	assert_gt(bytes.size(), 0, "字节导出非空")
	assert_false(FileAccess.file_exists("user://mc/_tmp_export.zip"), "临时导出文件已删")
	assert_eq(_Archive.import_bytes(bytes), 3, "字节导入 → 新槽 3")
	assert_true(Mc.save.has(3), "slot 3 已建")
	assert_eq(_slot_text(3, "meta.json"), _slot_text(1, "meta.json"), "slot 3 meta 与源一致")
	assert_false(FileAccess.file_exists("user://mc/_tmp_import.zip"), "临时导入文件已删")

func test_rejects_bad_zips() -> void:
	_write_slot(1, _Format._FORMAT)
	DirAccess.make_dir_recursive_absolute("user://mc/archive_out/")
	_make_zip("user://mc/archive_out/traversal.zip", ["../evil.json"])
	_make_zip("user://mc/archive_out/no_meta.zip", ["c_0_0.json"])
	_make_zip("user://mc/archive_out/bad_format.zip", ["meta.json"])
	var before := _slot_dirs()
	assert_eq(_Archive.import_zip("user://mc/archive_out/traversal.zip"), -1, "路径穿越拒绝")
	assert_eq(_Archive.import_zip("user://mc/archive_out/no_meta.zip"), -1, "缺 meta.json 拒绝")
	assert_eq(_Archive.import_zip("user://mc/archive_out/bad_format.zip"), -1, "format ≠ 1 拒绝")
	assert_eq(_slot_dirs(), before, "user://mc/ 目录无污染")
	assert_true(Mc.save.has(1), "原有槽完好")

func test_mcsave_export_import_e2e() -> void:
	_write_slot(1, _Format._FORMAT)
	assert_true(Mc.save.export_file(), "export_file true")
	var exports := DirAccess.get_files_at("user://mc/exports/")
	assert_eq(exports.size(), 1, "导出 zip 已生成")
	assert_true(String(exports[0]).begins_with("slot1_"), "导出文件名含槽号")
	assert_true(Mc.save.import_file(), "import_file true")
	assert_eq(Mc.save._last_imported_slot, 2, "新槽号记入 _last_imported_slot")
	assert_eq(Mc.save.list().size(), 2, "导入后 list 增加 1")
	assert_true(Mc.save.has(1), "原槽未覆盖")
	Mc.save.delete(1)
	Mc.save.delete(2)
	assert_false(Mc.save.export_file(), "无任何槽时 export_file false")
