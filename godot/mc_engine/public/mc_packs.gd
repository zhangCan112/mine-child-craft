class_name McPacks
extends Node

signal pack_loaded(id: StringName)
signal pack_unloaded(id: StringName)

const API_VERSION := "0.1"
const GLOB_ANY := "/**"

const _PackResolver := preload("res://mc_engine/internal/pack_resolver.gd")

var _order: Array[StringName] = []
var _entries: Dictionary = {}
var _loading_id: StringName = &""

var _translations: Dictionary = {}

func load(pack_dir: String) -> bool:
	var manifest := _read_manifest(pack_dir)
	if manifest.is_empty():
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
	_loading_id = id
	_begin_pack(id)
	var ok := true
	if manifest.has("data"):
		ok = _register_data(pack_dir, manifest["data"])
	if ok and manifest.has("sounds"):
		ok = _register_sounds(pack_dir, String(manifest["sounds"]))
	if ok and entry != null:
		entry._setup()
	_end_pack(id, ok)
	if not ok:
		push_error("McPacks.load：包 %s 登记失败，已回滚" % id)
		return false
	_entries[id] = entry
	_order.append(id)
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

func _load_batch(pack_dirs: Array[String]) -> bool:
	var manifests: Array[Dictionary] = []
	var dirs: Dictionary = {}
	for pack_dir in pack_dirs:
		var manifest := _read_manifest(pack_dir)
		if manifest.is_empty():
			push_error("McPacks._load_batch：manifest 缺失或不可读（%s）" % pack_dir)
			return false
		manifests.append(manifest)
		dirs[String(manifest.get("id", ""))] = pack_dir
	var res: Dictionary = _PackResolver.resolve(manifests)
	if not bool(res.get("ok", false)):
		push_error("McPacks._load_batch：拓扑解析拒绝（%s）" % String(res.get("error", "")))
		return false
	var loaded: Array[StringName] = []
	for item in res.get("order", []):
		var m: Dictionary = item
		var id := StringName(String(m.get("id", "")))
		var dir := String(dirs.get(String(id), ""))
		if not self.load(dir):
			push_error("McPacks._load_batch：包 %s 加载失败，逆序回滚整批" % String(id))
			for i in range(loaded.size() - 1, -1, -1):
				unload(loaded[i])
			return false
		loaded.append(id)
	return true

func _registries() -> Array[Node]:
	return [Mc.blocks, Mc.items, Mc.recipes, Mc.entities, Mc.hud, Mc.world, Mc.save, Mc.audio]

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
		push_error("McPacks：manifest 解析失败（%s）" % path)
		return {}
	return parsed

func _register_data(pack_dir: String, data: Dictionary) -> bool:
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
		var i := glob.find(GLOB_ANY)
		if i != -1:
			subdir = glob.substr(0, i)
			var tail := glob.substr(i + GLOB_ANY.length())
			if tail.begins_with("/*.") and tail.length() >= 4:
				ext = tail.substr(2)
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
			push_error("McPacks：data glob「%s」无数据文件（%s）" % [glob, pack_dir])
			return false
		var use_threads: bool = not OS.has_feature("web") and files.size() >= 4 and ext != ".json"
		var threaded: Dictionary = {}
		if use_threads:
			for f in files:
				if ResourceLoader.load_threaded_request(f, "", true) == OK:
					threaded[f] = true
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
						var tag := StringName(String(item.get("tag", "")))
						if tag == &"":
							push_error("McPacks：%s tags 行缺 tag（%s）" % [f, String(item.get("id", "?"))])
							return false
						var ids: Array[StringName] = []
						for id_v: Variant in item.get("ids", []):
							ids.append(StringName(String(id_v)))
						Mc.items.register_tag(tag, ids)
				continue
			var res: Resource = ResourceLoader.load_threaded_get(f) if threaded.has(f) else ResourceLoader.load(f)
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
				if not (res is McEntityDef):
					push_error("McPacks：%s 非 McEntityDef" % f)
					return false
				Mc.entities.register(res as McEntityDef)
	return true

func _register_sounds(pack_dir: String, rel: String) -> bool:
	var path := pack_dir + "/" + rel
	if not FileAccess.file_exists(path):
		push_error("McPacks：sounds 清单缺失 %s" % path)
		return false
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not (parsed is Dictionary):
		push_error("McPacks：sounds 清单须为字典（%s）" % path)
		return false
	var all_paths: Array[String] = []
	for k_v: Variant in (parsed as Dictionary):
		var spec: Variant = (parsed as Dictionary)[k_v]
		if spec is Array:
			for s_v: Variant in (spec as Array):
				all_paths.append(pack_dir + "/" + String(s_v))
		else:
			all_paths.append(pack_dir + "/" + String(spec))
	var use_threads: bool = not OS.has_feature("web") and all_paths.size() >= 4
	var threaded: Dictionary = {}
	if use_threads:
		for sp in all_paths:
			if not threaded.has(sp) and ResourceLoader.load_threaded_request(sp, "", true) == OK:
				threaded[sp] = true
	var map: Dictionary = {}
	for k_v: Variant in (parsed as Dictionary):
		var spec: Variant = (parsed as Dictionary)[k_v]
		var items: Array = []
		if spec is Array:
			items = spec
		else:
			items.append(spec)
		var streams: Array = []
		for s_v: Variant in items:
			var sp2 := pack_dir + "/" + String(s_v)
			var res: Resource = ResourceLoader.load_threaded_get(sp2) if threaded.has(sp2) else ResourceLoader.load(sp2)
			if res == null or not (res is AudioStream):
				push_warning("McPacks：音轨加载失败，跳过 %s（%s）" % [String(s_v), k_v])
				continue
			streams.append(res)
		if not streams.is_empty():
			map[StringName(String(k_v))] = streams[0] if streams.size() == 1 else streams
	if not map.is_empty():
		Mc.audio.register_sounds(map)
	return true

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

func _collect_data(dir_path: String, ext: String, recursive: bool) -> PackedStringArray:
	var out := PackedStringArray()
	var dir := DirAccess.open(dir_path)
	if dir == null:
		return out
	dir.list_dir_begin()
	var entry_name := dir.get_next()
	while entry_name != "":
		if not entry_name.begins_with("."):
			var full := dir_path.path_join(entry_name)
			if dir.current_is_dir():
				if recursive:
					out.append_array(_collect_data(full, ext, true))
			elif entry_name.ends_with(ext):
				out.append(full)
			elif ext == ".tres" and entry_name.ends_with(".tres.remap"):
				out.append(full.trim_suffix(".remap"))
		entry_name = dir.get_next()
	dir.list_dir_end()
	return out
