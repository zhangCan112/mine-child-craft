extends GutTest

const _Archive := preload("res://mc_engine/internal/save_archive.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _WebImport := preload("res://mc_engine/internal/save_web_import.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const ZIP_PATH := "user://mc/archive_out/round_trip.zip"
const IMPORTED := "user://mc/imports/"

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

func test_next_free_slot_skips_dir_with_files_but_no_meta() -> void:
	_write_slot(1, _Format._FORMAT)
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(2))
	assert_true(_Format.write_json(_Format.chunk_path(2, 0, 0), {"cx": 0, "cz": 0}),
		"槽 2 只有列文件、没有 meta")
	assert_eq(_Archive.next_free_slot(), 3, "有文件没 meta 的槽不被新建世界选中")
	assert_true(Mc.save.has(2), "这种槽算有存档数据")
	var lst := Mc.save.list()
	assert_eq(lst.size(), 2, "list 列出两个槽")
	assert_true(bool(lst[1].get("damaged", false)), "槽 2 标 damaged")
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(3))
	assert_eq(_Archive.next_free_slot(), 3, "空目录的槽可以复用")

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

func test_import_zip_bytes_round_trip() -> void:
	_write_slot(1, _Format._FORMAT)
	assert_true(_Archive.export_slot(1, ZIP_PATH), "export_slot true")
	var bytes := FileAccess.get_file_as_bytes(ZIP_PATH)
	assert_gt(bytes.size(), 0, "导出字节非空")
	Mc.save._last_imported_slot = -1
	var slot: int = Mc.save._import_zip_bytes("My World (1).ZIP", bytes)
	assert_eq(slot, 2, "字节导入为新槽 2")
	assert_eq(Mc.save._last_imported_slot, 2, "_last_imported_slot 记新槽")
	assert_true(Mc.save.has(2), "slot 2 已建")
	assert_eq(_slot_text(2, "meta.json"), _slot_text(1, "meta.json"), "slot 2 meta 与源一致")
	assert_eq(_slot_text(2, "c_0_0.json"), _slot_text(1, "c_0_0.json"), "slot 2 列与源一致")
	assert_true(Mc.save.has(1), "slot 1 未覆盖")
	assert_true(FileAccess.file_exists(IMPORTED + "My_World__1_.zip"), "字节落盘 imports/<清洗名>.zip")

func test_import_zip_bytes_rejects_invalid() -> void:
	_write_slot(1, _Format._FORMAT)
	DirAccess.make_dir_recursive_absolute(IMPORTED)
	DirAccess.make_dir_recursive_absolute("user://mc/archive_out/")
	var before := _slot_dirs()
	Mc.save._last_imported_slot = 7
	var bad := PackedByteArray([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
	assert_eq(Mc.save._import_zip_bytes("broken.zip", bad), -1, "非 zip 字节 → -1")
	assert_eq(Mc.save._last_imported_slot, -1, "失败不记槽")
	assert_eq(Mc.save._import_zip_bytes("empty.zip", PackedByteArray()), -1, "空字节 → -1")
	_make_zip("user://mc/archive_out/unsupported.zip", ["meta.json"])
	var zbytes := FileAccess.get_file_as_bytes("user://mc/archive_out/unsupported.zip")
	assert_eq(Mc.save._import_zip_bytes("unsupported.zip", zbytes), -1, "format 不支持的 zip → -1")
	assert_false(FileAccess.file_exists(IMPORTED + "broken.zip"), "失败的字节文件已清")
	assert_false(FileAccess.file_exists(IMPORTED + "unsupported.zip"), "失败的 zip 文件已清")
	assert_eq(_slot_dirs(), before, "user://mc/ 目录无新增槽")
	assert_true(Mc.save.has(1), "原有槽完好")

func test_web_bytes_delivery_emits_import_finished() -> void:
	_write_slot(1, _Format._FORMAT)
	assert_true(_Archive.export_slot(1, ZIP_PATH), "export_slot true")
	var got: Array = []
	var sub: int = Mc.events.on(&"mc:import_finished", func(ok: bool, slot: int) -> void:
		got.append([ok, slot]))
	Mc.save._on_web_import_bytes("world.zip", Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(ZIP_PATH)))
	assert_eq(got, [[true, 2]], "成功：mc:import_finished [true, 2]")
	assert_true(Mc.save.has(2), "slot 2 已导入")
	assert_eq(Mc.save.list().size(), 2, "导入后 list 增加 1")
	Mc.save._on_web_import_bytes("bad.zip", Marshalls.raw_to_base64(PackedByteArray([1, 2, 3])))
	Mc.events.off(sub)
	assert_eq(got.size(), 2, "失败也发事件")
	assert_eq(got[1], [false, -1], "失败：mc:import_finished [false, -1]")
	assert_eq(Mc.save.list().size(), 2, "失败不建槽")

func test_import_file_desktop_uses_latest_zip_without_web_helper() -> void:
	_write_slot(1, _Format._FORMAT)
	assert_true(_Archive.export_slot(1, IMPORTED + "slot1_a.zip"), "imports/ 放一份 zip")
	assert_true(_Archive.export_slot(1, IMPORTED + "slot1_b.zip"), "imports/ 再放一份更晚的 zip")
	Mc.save._web_import = null
	Mc.save._last_imported_slot = -1
	assert_true(Mc.save.import_file(), "桌面 import_file 仍走最新 zip 逻辑")
	assert_eq(Mc.save._last_imported_slot, 2, "导入为新槽 2")
	assert_null(Mc.save._web_import, "未建 Web 导入助手（零 JavaScriptBridge 调用路径）")
	assert_eq(Mc.save.list().size(), 2, "导入后 list 增加 1")

func test_safe_zip_name() -> void:
	assert_eq(Mc.save._safe_zip_name("world.zip"), "world.zip", "常规名保持")
	assert_eq(Mc.save._safe_zip_name("../evil/../../x.zip"), "x.zip", "去路径")
	assert_eq(Mc.save._safe_zip_name("My World (1).ZIP"), "My_World__1_.zip", "空白 / 括号 → _，后缀规范小写")
	assert_eq(Mc.save._safe_zip_name("noext"), "noext.zip", "补 .zip")
	assert_eq(Mc.save._safe_zip_name(""), "import.zip", "空名兜底")
	assert_eq(Mc.save._safe_zip_name(".zip"), "zip.zip", "仅后缀")
	assert_eq(Mc.save._safe_zip_name("我的世界.zip"), "____.zip", "非 ASCII → _")
	var long_name := "a".repeat(100) + ".zip"
	assert_eq(Mc.save._safe_zip_name(long_name).length(), 64, "超长名截断到 60 + .zip")

func test_web_import_js_source_markers() -> void:
	var src: String = _WebImport._JS_SRC
	assert_true(src.contains("type=\"file\""), "隐藏 file 输入框")
	assert_true(src.contains("accept=\".zip,application/zip\""), "accept 限定 zip")
	assert_true(src.contains("new FileReader()"), "FileReader 读取")
	assert_true(src.contains("readAsArrayBuffer"), "readAsArrayBuffer")
	assert_true(src.contains("btoa("), "base64 文本传输")
	assert_true(src.contains(".click()"), "打开选择器")
	assert_true(src.contains(_WebImport._CB_PROP), "JS 经约定属性回调 Godot")
	assert_false(src.contains("//"), "JS 内零 // 注释")
	var gd := FileAccess.get_file_as_string("res://mc_engine/internal/save_web_import.gd")
	assert_true(gd.contains("JavaScriptBridge.create_callback"), "GD 侧经 create_callback 建回调")
	assert_true(gd.contains("JavaScriptBridge.get_interface(\"window\")"), "回调挂到 window")

func test_web_import_helper_typeguards_js_args() -> void:
	var got: Array = []
	var helper = _WebImport.new(func(fname: String, b64: String) -> void:
		got.append([fname, b64]))
	helper._on_picked("world.zip", "QUJD")
	helper._on_picked(null, 3)
	assert_eq(got, [["world.zip", "QUJD"], ["", ""]], "JS 参数按 String 透传，非 String 归空")
