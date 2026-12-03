## save_format.gd — internal
## 职责：存档布局与 JSON 读写唯一真源（票 W1-07）：slot 目录 / meta / 列文件路径 + 读写 + 删槽
## interface: FORMAT · slot_dir / meta_path / chunk_path · write_json / read_json · remove_slot
## 依赖: 无（仅 FileAccess / DirAccess；本文件与 chunk_codec 是引擎唯二允许 IO 的存档文件）
## 可测性: 纯静态，可脱离 SceneTree 单测（tests/unit/test_save.gd 间接覆盖）
## 禁止事项: 不给本文件加 class_name；不存墙钟时间戳（只存 tick_count）
extends RefCounted

# 存档格式版本（meta.format；≠ FORMAT → load 返回 false，迁移链后续票）
const _FORMAT: int = 1


# 槽目录（含尾斜杠）
static func slot_dir(slot: int) -> String:
	return "user://mc/slot%d/" % slot


static func meta_path(slot: int) -> String:
	return slot_dir(slot) + "meta.json"


static func chunk_path(slot: int, cx: int, cz: int) -> String:
	return "%sc_%d_%d.json" % [slot_dir(slot), cx, cz]


# 写 JSON（覆盖）；失败 → false
static func write_json(path: String, dict: Dictionary) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(dict))
	f.close()
	return true


# 读 JSON；不存在 → {}；内容坏（截断 / 非对象）→ {} 由调用方判空兜底。
# 用实例 JSON.parse（返回错误码、不打印）——静态 parse_string 失败会打原生 ERROR，
# 坏档负路径用例会被 GUT 计为 Unexpected Error 而红。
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


# 删槽：先删全部文件再删空目录；目录不存在也返回 true
static func remove_slot(slot: int) -> bool:
	var dir := slot_dir(slot)
	if not DirAccess.dir_exists_absolute(dir):
		return true
	for f: String in DirAccess.get_files_at(dir):
		var err := DirAccess.remove_absolute(dir + f)
		if err != OK:
			return false
	return DirAccess.remove_absolute(dir) == OK
