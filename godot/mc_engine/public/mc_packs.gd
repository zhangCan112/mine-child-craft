## mc_packs.gd — public
## 职责：内容包管理器（Mc.packs）；读 manifest → 校验 → 自动登记 data glob（blocks/items/recipes/tags/entities）→ 入口 _setup → 可整包卸载回滚（实体 def / 皮肤随包，票 W11-01 G1/G2）
## interface: load / unload / has / list · signal pack_loaded / pack_unloaded（engine-api §3.12）
## 依赖: Mc（门面：blocks/items/recipes/entities/hud/world）、McPack 基类、FileAccess / DirAccess / JSON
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
# 票 W4-04：包 id → 已注册 Translation 数组（unload 时 remove_translation 回滚）
var _translations: Dictionary = {}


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
	# 票 W4-04 契约 2：load 末尾装本包 .po → TranslationServer；manifest locale 非空且
	# ProjectSettings mc/locale 未设覆盖 → set_locale（用户语言优先，引擎不覆盖用户选择）
	if manifest.has("data") and (manifest["data"] as Dictionary).has("lang"):
		if not _load_translations(id, pack_dir, String((manifest["data"] as Dictionary)["lang"])):
			unload(id)
			return false
	var locale := String(manifest.get("locale", ""))
	if locale != "" and String(ProjectSettings.get_setting("mc/locale", "")) == "":
		TranslationServer.set_locale(locale)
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
	# 票 W4-04：卸载本包装进 TranslationServer 的翻译（回滚语义）
	for t: Translation in _translations.get(id, []):
		TranslationServer.remove_translation(t)
	_translations.erase(id)
	_entries.erase(id)
	_order.erase(id)
	pack_unloaded.emit(id)
	return true


func has(id: StringName) -> bool:
	return _order.has(id)


func list() -> Array[StringName]:
	return _order.duplicate()


# S4：注册表协议唯一入口；_end_pack 漏调用时注册表侧 session 守卫会拒绝运行期注册
# 票 W4-05 契约 ⑤：Mc.world 入列（生成器随包注册 / 卸载回滚，API §3.12 原文口径）
# 票 W11-01 G1/G2：Mc.hud（皮肤）入列——API §3.12 "皮肤随包回滚"落地；Mc.entities 待其补 _begin_pack/_end_pack/_rollback
#（W9-03 独占 mc_entity*.gd 期间不改）后入列，届时实体 def 随包回滚
# 票 R2-07 ②：Mc.save 入列——存档片段（register_fragment）随包回滚，卸包不再悬空
func _registries() -> Array[Node]:
	return [Mc.blocks, Mc.items, Mc.recipes, Mc.entities, Mc.hud, Mc.world, Mc.save]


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


# data glob（票 W2-01 契约 5）："**/*.tres" 递归 .tres（W0 口径不变）；"*/*.json" 单层 .json
# 以 JSON 资源（ResourceLoader.load）读 Array[Dictionary] → _from_dict 构造 def
func _register_data(pack_dir: String, data: Dictionary) -> bool:
	# S6：未知 kind 一次性报，不进文件循环（W3 起支持 blocks / items / recipes / tags；
	# W4-04 起 lang 由 _load_translations 单独处理；W11-01 起支持 entities）
	for kind in data.keys():
		if kind != "blocks" and kind != "items" and kind != "recipes" and kind != "tags" \
				and kind != "lang" and kind != "entities":
			push_warning("McPacks：未知 data kind「%s」，W3 起支持 blocks / items / recipes / tags，跳过" % kind)
	for kind in ["blocks", "items", "recipes", "tags", "entities"]:
		if not data.has(kind):
			continue
		var glob := String(data[kind])
		var subdir := glob
		var ext := ".tres"
		var recursive := true
		# 旧口径 "<子目录>/**/*.tres"（递归）；新口径 "<子目录>/*.json"（单层，票 W2-01 契约 5）
		var i := glob.find(GLOB_ANY)
		if i != -1:
			subdir = glob.substr(0, i)
			var tail := glob.substr(i + GLOB_ANY.length())
			if tail.begins_with("/*.") and tail.length() >= 4:
				ext = tail.substr(2) # "/*.tres" → ".tres"
		else:
			var slash := glob.rfind("/")
			if slash == -1:
				push_error("McPacks：data glob 须为 <子目录>/**/*.tres 或 <子目录>/*.json（%s）" % glob)
				return false
			subdir = glob.substr(0, slash)
			var pattern := glob.substr(slash + 1)
			if not pattern.begins_with("*.") or pattern.length() < 3:
				push_error("McPacks：data glob 尾段仅支持 *.tres / *.json（%s）" % glob)
				return false
			ext = pattern.substr(1)
			recursive = false
		var files := _collect_data(pack_dir + "/" + subdir, ext, recursive)
		files.sort()
		if files.is_empty():
			# R3：glob 归零（目录缺失 / 导出 remap 后漏收）必须报错，不许静默成功
			push_error("McPacks：data glob「%s」无数据文件（%s）" % [glob, pack_dir])
			return false
		for f in files:
			if f.ends_with(".json"):
				var jres := ResourceLoader.load(f)
				if jres == null or not (jres is JSON):
					push_error("McPacks：JSON 资源加载失败 %s" % f)
					return false
				var arr: Variant = (jres as JSON).data
				if not (arr is Array):
					push_error("McPacks：%s data 须为 Array[Dictionary]" % f)
					return false
				for item: Dictionary in arr:
					if kind == "blocks":
						Mc.blocks.register(Mc.blocks._from_dict(item))
					elif kind == "items":
						Mc.items.register(Mc.items._from_dict(item))
					elif kind == "recipes":
						Mc.recipes.register(Mc.recipes._from_dict(item))
					else:
						# tags：[{tag, ids}] → Mc.items.register_tag（归属本包，卸载自动回滚）
						var tag := StringName(String(item.get("tag", "")))
						if tag == &"":
							push_error("McPacks：%s tags 行缺 tag（%s）" % [f, String(item.get("id", "?"))])
							return false
						var ids: Array[StringName] = []
						for id_v: Variant in item.get("ids", []):
							ids.append(StringName(String(id_v)))
						Mc.items.register_tag(tag, ids)
				continue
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
			elif kind == "entities":
				# 票 W11-01 G1：实体 def 随包登记（.tres McEntityDef；JSON 批量表 M2+）
				if not (res is McEntityDef):
					push_error("McPacks：%s 非 McEntityDef" % f)
					return false
				Mc.entities.register(res as McEntityDef)
	return true


# 票 W4-04 契约 2：lang glob（"lang/*.po" 单层）→ 每个 .po ResourceLoader.load 得
# Translation → TranslationServer.add_translation 并记录到本包；失败回滚已装件
func _load_translations(id: StringName, pack_dir: String, glob: String) -> bool:
	var slash := glob.rfind("/")
	if slash == -1:
		push_error("McPacks：lang glob 须为 <子目录>/*.po（%s）" % glob)
		return false
	var files := _collect_data(pack_dir + "/" + glob.substr(0, slash), glob.substr(slash + 1).replace("*", ""), false)
	files.sort()
	if files.is_empty():
		push_error("McPacks：lang glob「%s」无 .po（%s）" % [glob, pack_dir])
		return false
	var loaded: Array[Translation] = []
	for f in files:
		var res := ResourceLoader.load(f)
		if res == null or not (res is Translation):
			push_error("McPacks：Translation 加载失败 %s（先 --import 产 .translation）" % f)
			for t in loaded:
				TranslationServer.remove_translation(t)
			return false
		TranslationServer.add_translation(res as Translation)
		loaded.append(res as Translation)
	_translations[id] = loaded
	return true


# 收集数据文件：ext = ".tres"（连带 .tres.remap）或 ".json"；recursive 时下钻子目录
# （W4-04：ext 取自 glob 尾段，".po" 等第三类同样按 endswith 收集）
func _collect_data(dir_path: String, ext: String, recursive: bool) -> PackedStringArray:
	var out := PackedStringArray()
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return out
	dir.list_dir_begin()
	var entry_name := dir.get_next()
	while entry_name != "":
		# R3：跳过 . 开头（.gdignore 对运行期 DirAccess 无效）
		if not entry_name.begins_with("."):
			var full := dir_path.path_join(entry_name)
			if dir.current_is_dir():
				if recursive:
					out.append_array(_collect_data(full, ext, true))
			elif entry_name.ends_with(ext):
				out.append(full)
			elif ext == ".tres" and entry_name.ends_with(".tres.remap"):
				# 导出后 .tres 变 .tres.remap，trim 后交 ResourceLoader.load 自动解析
				out.append(full.trim_suffix(".remap"))
		entry_name = dir.get_next()
	dir.list_dir_end()
	return out
