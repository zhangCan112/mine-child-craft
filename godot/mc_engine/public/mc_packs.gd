## mc_packs.gd — public
## 职责：内容包管理器（Mc.packs）；读 manifest → 校验 → 自动登记 data glob → 入口 _setup → 可整包卸载回滚
## interface: load / unload / has / list · signal pack_loaded / pack_unloaded（engine-api §3.12）
## 依赖: Mc（门面：blocks/items/recipes）、McPack 基类、FileAccess / DirAccess / JSON
## 可测性: 零 SceneTree；GUT 黑盒 tests/gate/test_t4 全链验证
class_name McPacks
extends Node

signal pack_loaded(id: StringName)
signal pack_unloaded(id: StringName)

const API_VERSION := "0.1"
const GLOB_ANY := "/**"

var _order: Array[StringName] = []
var _entries: Dictionary = {}
var _loading_id: StringName = &""


func load(pack_dir: String) -> bool:
	var manifest := _read_manifest(pack_dir)
	if manifest.is_empty():
		# 目录不存在 / manifest 损坏：静默 false（T4 门禁按返回值断言）
		return false
	var id := StringName(String(manifest.get("id", "")))
	if id == &"" or String(manifest.get("api", "")) != API_VERSION:
		push_error("McPacks.load：manifest id/api 校验失败（%s）" % pack_dir)
		return false
	if has(id):
		return false
	for dep in manifest.get("depends", []):
		if not has(StringName(String(dep))):
			push_error("McPacks.load：%s 依赖缺失 %s" % [id, dep])
			return false
	# 入口脚本：可无（纯数据包）
	var entry: McPack = null
	var entry_path := String(manifest.get("entry", ""))
	if entry_path != "":
		var sc := ResourceLoader.load(pack_dir + "/" + entry_path)
		if sc == null:
			push_error("McPacks.load：入口脚本加载失败 %s" % entry_path)
			return false
		var inst: Variant = sc.new()
		if not (inst is McPack):
			push_error("McPacks.load：入口脚本须 extends McPack（%s）" % entry_path)
			return false
		entry = inst as McPack
		entry.id = id
		entry.dir = pack_dir
	# 登记期：注册表归属本包；任一步失败 → 全量回滚，无半加载态
	Mc.blocks._begin_pack(id)
	Mc.items._begin_pack(id)
	Mc.recipes._begin_pack(id)
	var ok := true
	if manifest.has("data"):
		ok = _register_data(pack_dir, manifest["data"])
	if ok and entry != null:
		entry._setup()
	Mc.blocks._end_pack()
	Mc.items._end_pack()
	Mc.recipes._end_pack()
	if not ok:
		Mc.blocks._rollback(id)
		Mc.items._rollback(id)
		Mc.recipes._rollback(id)
		push_error("McPacks.load：包 %s 登记失败，已回滚" % id)
		return false
	_entries[id] = entry
	_order.append(id)
	pack_loaded.emit(id)
	return true


func unload(id: StringName) -> bool:
	if not has(id):
		return false
	var entry: McPack = _entries.get(id)
	if entry != null:
		entry._teardown()
	Mc.blocks._rollback(id)
	Mc.items._rollback(id)
	Mc.recipes._rollback(id)
	_entries.erase(id)
	_order.erase(id)
	pack_unloaded.emit(id)
	return true


func has(id: StringName) -> bool:
	return _order.has(id)


func list() -> Array[StringName]:
	return _order.duplicate()


func _read_manifest(pack_dir: String) -> Dictionary:
	var text := FileAccess.get_file_as_string(pack_dir + "/manifest.json")
	if text == "":
		return {}
	var parsed: Variant = JSON.parse_string(text)
	if not (parsed is Dictionary):
		return {}
	return parsed


# data glob：W0 只支持 "<子目录>/**/*.tres"，递归收集 .tres 按 kind 分发登记
func _register_data(pack_dir: String, data: Dictionary) -> bool:
	for kind in data.keys():
		var glob := String(data[kind])
		var i := glob.find(GLOB_ANY)
		if i == -1:
			push_error("McPacks：data glob 仅支持 <子目录>/**/*.tres（%s）" % glob)
			return false
		var subdir := glob.substr(0, i)
		var files := _collect_tres(pack_dir + "/" + subdir)
		files.sort()
		for f in files:
			var res := ResourceLoader.load(f)
			if res == null:
				push_error("McPacks：资源加载失败 %s" % f)
				return false
			if kind == "blocks":
				if not (res is McBlockDef):
					push_error("McPacks：%s 非 McBlockDef" % f)
					return false
				Mc.blocks.register(res as McBlockDef)
			elif kind == "items":
				if not (res is McItemDef):
					push_error("McPacks：%s 非 McItemDef" % f)
					return false
				Mc.items.register(res as McItemDef)
			elif kind == "recipes":
				if not (res is McRecipe):
					push_error("McPacks：%s 非 McRecipe" % f)
					return false
				Mc.recipes.register(res as McRecipe)
			else:
				# entities 等未知 kind：W1 接入，跳过
				push_warning("McPacks：未知 data kind「%s」，跳过 %s" % [kind, f])
	return true


func _collect_tres(dir_path: String) -> PackedStringArray:
	var out := PackedStringArray()
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return out
	dir.list_dir_begin()
	var entry_name := dir.get_next()
	while entry_name != "":
		var full := dir_path.path_join(entry_name)
		if dir.current_is_dir():
			out.append_array(_collect_tres(full))
		elif entry_name.ends_with(".tres"):
			out.append(full)
		entry_name = dir.get_next()
	dir.list_dir_end()
	return out
