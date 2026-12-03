## mc_packs.gd — public
## 职责：内容包管理器（Mc.packs）；读 manifest → 校验 → 自动登记 data glob → 入口 _setup → 可整包卸载回滚
## interface: load / unload / has / list · signal pack_loaded / pack_unloaded（engine-api §3.12）
## 依赖: Mc（门面：blocks/items/recipes）、McPack 基类、FileAccess / DirAccess / JSON
## 可测性: 零 SceneTree；GUT 黑盒 tests/gate/test_t4 全链验证
## 契约（S7）：W0 只有单包 load(dir)，多包顺序由调用方按「depends 拓扑序 → priority 升序 → id」排好再逐个
##   load（§3.12）；W1 补 load_all() 接管排序。unload 实际序 = _teardown → 回滚（比 API 文字序更合理：
##   teardown 时注册表仍完整），以实现为准。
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
		# 目录不存在：静默 false；manifest 损坏已在 _read_manifest 报错
		return false
	var id := StringName(String(manifest.get("id", "")))
	if id == &"" or String(manifest.get("api", "")) != API_VERSION:
		push_error("McPacks.load：manifest id/api 校验失败（%s）" % pack_dir)
		return false
	if has(id):
		return false
	var deps: Variant = manifest.get("depends", [])
	if not (deps is Array):
		push_error("McPacks.load：%s depends 须为数组" % id)
		return false
	for dep in deps:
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
	# 登记期：注册表归属本包；任一步失败 → 全量回滚，无半加载态（S4：协议收敛为内部守卫）
	_loading_id = id
	_begin_pack(id)
	var ok := true
	if manifest.has("data"):
		ok = _register_data(pack_dir, manifest["data"])
	if ok and entry != null:
		entry._setup()
	_end_pack(id, ok)
	if not ok:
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
	for reg in _registries():
		reg._rollback(id)
	_entries.erase(id)
	_order.erase(id)
	pack_unloaded.emit(id)
	return true


func has(id: StringName) -> bool:
	return _order.has(id)


func list() -> Array[StringName]:
	return _order.duplicate()


# S4：三注册表协议的唯一入口；_end_pack 漏调用时注册表侧 session 守卫会拒绝运行期注册
func _registries() -> Array[Node]:
	return [Mc.blocks, Mc.items, Mc.recipes]


func _begin_pack(id: StringName) -> void:
	for reg in _registries():
		reg._begin_pack(id)


func _end_pack(id: StringName, ok: bool) -> void:
	_loading_id = &""
	for reg in _registries():
		reg._end_pack()
	if not ok:
		for reg in _registries():
			reg._rollback(id)


func _read_manifest(pack_dir: String) -> Dictionary:
	var path := pack_dir + "/manifest.json"
	if not FileAccess.file_exists(path):
		return {}
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not (parsed is Dictionary):
		# S5：损坏的 manifest 必须有诊断；仅目录缺失静默
		push_error("McPacks：manifest 解析失败（%s）" % path)
		return {}
	return parsed


# data glob：W0 只支持 "<子目录>/**/*.tres"，递归收集 .tres 按 kind 分发登记
func _register_data(pack_dir: String, data: Dictionary) -> bool:
	# S6：未知 kind 一次性报，不进文件循环
	for kind in data.keys():
		if kind != "blocks" and kind != "items" and kind != "recipes":
			push_warning("McPacks：未知 data kind「%s」，W1 接入，跳过" % kind)
	for kind in ["blocks", "items", "recipes"]:
		if not data.has(kind):
			continue
		var glob := String(data[kind])
		var i := glob.find(GLOB_ANY)
		if i == -1:
			push_error("McPacks：data glob 仅支持 <子目录>/**/*.tres（%s）" % glob)
			return false
		var subdir := glob.substr(0, i)
		var files := _collect_tres(pack_dir + "/" + subdir)
		files.sort()
		if files.is_empty():
			# R3：glob 归零（目录缺失 / 导出 remap 后漏收）必须报错，不许静默成功
			push_error("McPacks：data glob「%s」无数据文件（%s）" % [glob, pack_dir])
			return false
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
	return true


func _collect_tres(dir_path: String) -> PackedStringArray:
	var out := PackedStringArray()
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return out
	dir.list_dir_begin()
	var entry_name := dir.get_next()
	while entry_name != "":
		# R3：跳过 . 开头（.gdignore 对运行期 DirAccess 无效）；导出后 .tres 变 .tres.remap
		if not entry_name.begins_with("."):
			var full := dir_path.path_join(entry_name)
			if dir.current_is_dir():
				out.append_array(_collect_tres(full))
			elif entry_name.ends_with(".tres") or entry_name.ends_with(".tres.remap"):
				# trim 后交 ResourceLoader.load，其自动解析 remap
				out.append(full.trim_suffix(".remap"))
		entry_name = dir.get_next()
	dir.list_dir_end()
	return out
