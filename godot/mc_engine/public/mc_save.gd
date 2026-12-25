class_name McSave
extends Node

const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _Codec := preload("res://mc_engine/internal/chunk_codec.gd")
const _Archive := preload("res://mc_engine/internal/save_archive.gd")
const _Migration := preload("res://mc_engine/internal/save_migration.gd")
const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _WebImport := preload("res://mc_engine/internal/save_web_import.gd")
const _SaveStatus := preload("res://mc_engine/internal/save_status.gd")

var _fragments: Dictionary = {}

var _frag_owner: Dictionary = {}
var _loading_id: StringName = &""

var _freezing: bool = false

var _loaded_player: Variant = null

var _last_export_path: String = ""

var _last_imported_slot: int = -1

var _web_import = null

var persistence_reliable: bool = false

var _parked: Dictionary = {}

var _last_target: int = -1

func _init() -> void:
	persistence_reliable = OS.is_userfs_persistent()
	Mc.events.on(&"world_started", _on_world_started)
	Mc.events.on(&"world_ended", _on_world_ended)

func save(slot: int = -1) -> Signal:
	var shot := _OneShot.new()
	_do_save(shot, slot)
	return shot.done

func load(slot: int) -> bool:
	_parked.clear()
	var meta := _Migration.migrate_meta(_Format.read_json(_Format.meta_path(slot)))
	if meta.is_empty():
		push_warning("McSave：slot %d 元数据缺失或版本不支持，拒绝载入" % slot)
		return false
	var sp := Vector3.ZERO
	var sp_v: Variant = meta.get("spawn_point")
	if sp_v is Array and (sp_v as Array).size() == 3:
		var a: Array = sp_v
		sp = Vector3(float(a[0]), float(a[1]), float(a[2]))
	Mc.world._begin(int(meta.get("seed", 0)), sp)
	var layer := StringName(String(meta.get("layer", String(_Format._ROOT))))
	if not _Format.same_layer(layer, Mc.world.current_layer()):
		Mc.world.switch_layer(layer)
	var dir := _Format.slot_dir(slot)
	var col_ents: Array = []
	if DirAccess.dir_exists_absolute(dir):
		for f: String in _Format.committed_files(dir):
			var info := _Format.parse_chunk_name(f)
			if info.is_empty() or not _Format.same_layer(info["layer"], layer):
				continue
			var dict := _Format.read_json(dir + f)
			if dict.is_empty():
				push_warning("McSave：列文件坏（%s），该列按生成器重生成" % f)
				continue
			var col = _Codec.decode(_Migration.migrate_chunk(dict))
			col_ents.append_array(_Codec.decode_entities(dict))
			Mc.world._put_column(Vector2i(col.cx, col.cz), col)
	var entities_v: Variant = meta.get("entities", [])
	var all_ents: Array = entities_v if entities_v is Array else []
	all_ents.append_array(col_ents)
	Mc.entities._load_list(all_ents)
	_loaded_player = meta.get("player")
	if _loaded_player is Dictionary:
		var pa_v: Variant = (_loaded_player as Dictionary).get("pos")
		if pa_v is Array and (pa_v as Array).size() >= 3:
			var pa: Array = pa_v
			Mc.world.set_meta(&"loaded_player_pos", Vector3(float(pa[0]), float(pa[1]), float(pa[2])))
	Mc.clock.tick_count = int(meta.get("tick_count", 0))
	Mc.clock.time_of_day = int(meta.get("time_of_day", 0))
	var frags: Dictionary = meta.get("fragments", {})
	for id_v: String in frags:
		var f: Dictionary = frags[id_v]
		var cb_v: Variant = _fragments.get(StringName(id_v), {}).get("on_load") if _fragments.has(StringName(id_v)) else null
		if cb_v is Callable and (cb_v as Callable).is_valid():
			var ok: bool = false
			ok = (cb_v as Callable).call(f.get("data", {}), int(f.get("version", 1)))
			if not bool(ok):
				push_warning("McSave：fragment %s on_load 返回 false" % id_v)
		else:
			push_warning("McSave：fragment %s 未注册 on_load，跳过" % id_v)
	Mc.world.set_meta(&"loaded_frags", frags)
	Mc.events.emit(&"save_loaded", [slot])
	return true

func has(slot: int) -> bool:
	return _Format.has_committed(_Format.meta_path(slot)) or _Format.slot_occupied(slot)

func delete(slot: int) -> bool:
	return _Format.remove_slot(slot)

func list() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var root := "user://mc/"
	if not DirAccess.dir_exists_absolute(root):
		return out
	var slots: Array[int] = []
	for d: String in DirAccess.get_directories_at(root):
		if d.begins_with("slot"):
			var n: int = int(d.trim_prefix("slot"))
			if n >= 0:
				slots.append(n)
	slots.sort()
	for slot in slots:
		var meta := _Format.read_json(_Format.meta_path(slot))
		if _Migration.migrate_meta(meta.duplicate()).is_empty():
			out.append({
				"slot": slot,
				"version": 0,
				"saved_tick": 0,
				"label": "",
				"damaged": true,
			})
			continue
		out.append({
			"slot": slot,
			"version": int(meta.get("format", 0)),
			"saved_tick": int(meta.get("tick_count", 0)),
			"label": str(meta.get("label", "")),
		})
	return out

func export_file() -> bool:
	var slot := _export_slot()
	if slot < 0:
		return false
	DirAccess.make_dir_recursive_absolute(_export_dir())
	var dest := "%sslot%d_%d.zip" % [_export_dir(), slot, Mc.clock.tick_count]
	if not _Archive.export_slot(slot, dest):
		return false
	_last_export_path = dest
	if OS.has_feature("web"):
		var bytes := FileAccess.get_file_as_bytes(dest)
		JavaScriptBridge.download_buffer(bytes, "mc_slot%d.zip" % slot, "application/zip")
	return true

func import_file() -> bool:
	if OS.has_feature("web"):
		return _open_web_picker()
	var src := _pick_import_source()
	if src.is_empty():
		return false
	var new_slot := _Archive.import_zip(src)
	_last_imported_slot = new_slot
	return new_slot >= 0

func _export_dir() -> String:
	return "user://mc/exports/"

func _import_dir() -> String:
	return "user://mc/imports/"

func _export_slot() -> int:
	var slot := _current_slot()
	if slot >= 0 and has(slot):
		return slot
	var entries := list()
	if entries.is_empty():
		return -1
	return int((entries[0] as Dictionary).get("slot", -1))

func _pick_import_source() -> String:
	var src := _latest_zip(_import_dir())
	if not src.is_empty():
		return src
	if not _last_export_path.is_empty() and FileAccess.file_exists(_last_export_path):
		return _last_export_path
	return _latest_zip(_export_dir())

func _latest_zip(dir: String) -> String:
	var best := ""
	if DirAccess.dir_exists_absolute(dir):
		for f: String in DirAccess.get_files_at(dir):
			if not f.ends_with(".zip"):
				continue
			if best.is_empty() or f > best:
				best = f
	if best.is_empty():
		return ""
	return dir + best

func _open_web_picker() -> bool:
	if _web_import == null:
		_web_import = _WebImport.new(_on_web_import_bytes)
	return bool(_web_import.open_picker())

func _on_web_import_bytes(file_name: String, b64: String) -> void:
	var slot := _import_zip_bytes(file_name, Marshalls.base64_to_raw(b64))
	Mc.events.emit(&"mc:import_finished", [slot >= 0, slot])

func _import_zip_bytes(file_name: String, bytes: PackedByteArray) -> int:
	_last_imported_slot = -1
	if bytes.is_empty():
		return -1
	DirAccess.make_dir_recursive_absolute(_import_dir())
	var path := _import_dir() + _safe_zip_name(file_name)
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return -1
	f.store_buffer(bytes)
	f.close()
	var new_slot := _Archive.import_zip(path)
	if new_slot < 0:
		DirAccess.remove_absolute(path)
	_last_imported_slot = new_slot
	return new_slot

func _safe_zip_name(file_name: String) -> String:
	var base := file_name.replace("\\", "/").get_file().lstrip(".")
	var out := ""
	for i in range(base.length()):
		var ch := base[i]
		var plain: bool = (ch >= "a" and ch <= "z") or (ch >= "A" and ch <= "Z") \
			or (ch >= "0" and ch <= "9") or ch == "_" or ch == "-" or ch == "."
		out += ch if plain else "_"
	if out.length() > 60:
		out = out.substr(0, 60)
	if out.to_lower().ends_with(".zip"):
		out = out.substr(0, out.length() - 4)
	if out.is_empty():
		out = "import"
	return out + ".zip"

func register_fragment(id: StringName, on_save: Callable, on_load: Callable) -> void:
	if Mc.world != null and not Mc.world._columns.is_empty():
		push_error("McSave：register_fragment 须在世界开始前调用（%s 被忽略）" % id)
		return
	_fragments[id] = {"on_save": on_save, "on_load": on_load}
	_frag_owner[id] = _loading_id

func _begin_pack(id: StringName) -> void:
	_loading_id = id

func _end_pack() -> void:
	_loading_id = &""

func _rollback(id: StringName) -> void:
	if id == &"":
		return
	for fid_v in _frag_owner.keys():
		if _frag_owner[fid_v] == id:
			var fid: StringName = fid_v
			_frag_owner.erase(fid)
			_fragments.erase(fid)

func _on_unload(col: RefCounted, layer: StringName = &"overworld") -> bool:
	var slot := _current_slot()
	if slot < 0:
		return true
	var path := _Format.chunk_path(slot, col.cx, col.cz, layer)
	if col.modified:
		DirAccess.make_dir_recursive_absolute(_Format.slot_dir(slot))
		var ents: Array = _column_entries(Vector2i(col.cx, col.cz), slot, layer)
		if not _Format.write_json(path, _Codec.encode(col, ents)):
			push_error("McSave：卸载落盘失败 %s" % path)
			_SaveStatus.save_failed(&"unload", slot)
			return false
		col.save_dirty = false
		col.file_ents = ents
		_set_parked(layer, Vector2i(col.cx, col.cz), ents)
	elif FileAccess.file_exists(path):
		DirAccess.remove_absolute(path)
		_set_parked(layer, Vector2i(col.cx, col.cz), [])
	return true

func _entity_list() -> Array:
	if Mc.entities == null:
		return []
	return Mc.entities._save_list()

func _columns() -> Dictionary:
	return Mc.world._columns

func _column_entries(c: Vector2i, slot: int, layer: StringName) -> Array:
	var out: Array = []
	var cols: Dictionary = _columns()
	for entry_v: Variant in _entity_list():
		var entry: Dictionary = entry_v
		if _entry_column(entry) == c and not _regen_dropped(entry, c, cols, slot, layer):
			out.append(entry)
	return out

func _set_parked(layer: StringName, c: Vector2i, ents: Array) -> void:
	if not _parked.has(layer):
		if ents.is_empty():
			return
		_parked[layer] = {}
	var by_col: Dictionary = _parked[layer]
	if ents.is_empty():
		by_col.erase(c)
	else:
		by_col[c] = ents

func _parked_left(layer: StringName) -> Dictionary:
	var out: Dictionary = {}
	var by_col: Dictionary = _parked.get(layer, {})
	for c_v: Variant in by_col:
		var left: Dictionary = {}
		for entry_v: Variant in (by_col[c_v] as Array):
			var id := String((entry_v as Dictionary).get("id", ""))
			left[id] = int(left.get(id, 0)) + 1
		out[c_v] = left
	return out

func _restore_column(cx: int, cz: int, layer: StringName = &"overworld") -> RefCounted:
	_set_parked(layer, Vector2i(cx, cz), [])
	var slot := _current_slot()
	if slot < 0:
		return null
	var path := _Format.chunk_path(slot, cx, cz, layer)
	if not _Format.has_committed(path):
		return null
	var dict := _Format.read_json(path)
	if dict.is_empty():
		push_warning("McSave：列文件坏（%s），该列按生成器重生成" % path)
		return null
	return _Codec.decode(dict)

func _current_slot() -> int:
	if Mc.game == null:
		return -1
	return Mc.game._current_slot

func _same_target(s: int, cur: int) -> bool:
	if cur >= 0:
		return s == cur
	return s == _last_target

func _do_save(shot: RefCounted, slot: int) -> void:
	var s := slot if slot >= 0 else _current_slot()
	if s < 0:
		push_warning("McSave：save 无 current_slot，跳过")
		shot.ok()
		return
	var ok := true
	_freeze(true)
	var dir := _Format.slot_dir(s)
	DirAccess.make_dir_recursive_absolute(dir)
	var cur := _current_slot()
	var full := not _same_target(s, cur)
	if full and cur >= 0:
		ok = _mirror_slot(cur, s)
	var player_dict: Variant = null
	if Mc.game != null and Mc.game.player != null and is_instance_valid(Mc.game.player):
		player_dict = Mc.game.player._save_dict()
	var entities_list: Array = _entity_list()
	var cols: Dictionary = _columns()
	var layer: StringName = Mc.world.current_layer()
	var groups := _split_entities(entities_list, cols, s, layer, full)
	var frags: Dictionary = {}
	for id: StringName in _fragments:
		var cb: Callable = _fragments[id].on_save
		if cb.is_valid():
			frags[str(id)] = {"version": 1, "data": cb.call()}
	if Mc.world.has_meta(&"loaded_frags"):
		var kept: Dictionary = Mc.world.get_meta(&"loaded_frags")
		for id: String in kept:
			if not frags.has(id):
				frags[id] = kept[id]
	var sp: Vector3 = Mc.world.spawn_point
	var meta := {
		"format": _Format._FORMAT,
		"api": Mc.version(),
		"seed": Mc.world.seed,
		"layer": String(Mc.world.current_layer()),
		"tick_count": Mc.clock.tick_count,
		"time_of_day": Mc.clock.time_of_day,
		"spawn_point": [sp.x, sp.y, sp.z],
		"player": player_dict,
		"entities": groups["loose"],
		"fragments": frags,
	}
	var by_chunk: Dictionary = groups["by_chunk"]
	for c: Vector2i in (groups["write"] as Dictionary).keys():
		var col = cols[c]
		var col_ents: Array = by_chunk.get(c, [])
		var col_path := _Format.chunk_path(s, col.cx, col.cz, layer)
		if not _Format.write_json(col_path, _Codec.encode(col, col_ents)):
			push_error("McSave：列写盘失败 %s" % col_path)
			ok = false
			continue
		col.save_dirty = false
		col.file_ents = col_ents
	if ok and not _Format.write_json(_Format.meta_path(s), meta):
		push_error("McSave：meta 写盘失败 %s" % _Format.meta_path(s))
		ok = false
	_freeze(false)
	if ok:
		_last_target = s
		Mc.events.emit(&"save_saved", [s])
	else:
		_SaveStatus.save_failed(&"save", s)
	if OS.has_feature("web"):
		JavaScriptBridge.force_fs_sync()
		await get_tree().create_timer(1.0).timeout
	else:
		await get_tree().process_frame
	shot.ok(ok)

func _freeze(on: bool) -> void:
	if _freezing == on:
		return
	_freezing = on
	if Mc.game != null:
		if Mc.game._streamer != null:
			Mc.game._streamer.frozen = on
		if Mc.game._scheduler != null:
			Mc.game._scheduler.set_process(not on)

func _split_entities(list: Array, cols: Dictionary, slot: int = -1, layer: StringName = &"overworld",
		full: bool = false) -> Dictionary:
	var by_chunk: Dictionary = {}
	var loose: Array = []
	var cur := _current_slot()
	var same_slot := cur >= 0 and slot == cur
	var parked: Dictionary = _parked_left(layer) if cur >= 0 else {}
	for entry_v: Variant in list:
		var entry: Dictionary = entry_v
		var c := _entry_column(entry)
		var col_v: Variant = cols.get(c)
		if _regen_dropped(entry, c, cols, slot, layer):
			continue
		if col_v == null or not col_v.modified:
			if col_v == null and parked.has(c):
				var id := String(entry.get("id", ""))
				var n: int = int((parked[c] as Dictionary).get(id, 0))
				if n > 0:
					parked[c][id] = n - 1
					continue
			loose.append(entry)
			continue
		if not by_chunk.has(c):
			by_chunk[c] = []
		(by_chunk[c] as Array).append(entry)
	var write: Dictionary = {}
	for c: Vector2i in cols.keys():
		var col_v: Variant = cols[c]
		if col_v == null or not col_v.modified:
			continue
		var ents: Array = by_chunk.get(c, [])
		if full or bool(col_v.save_dirty) or _embedded_changed(col_v, ents):
			write[c] = true
			by_chunk[c] = ents
	for c: Vector2i in by_chunk.keys():
		if not write.has(c):
			var col_v: Variant = cols[c]
			if not same_slot or col_v.file_ents.is_empty():
				loose.append_array(by_chunk[c])
			by_chunk.erase(c)
	return {"by_chunk": by_chunk, "loose": loose, "write": write}

func _entry_column(entry: Dictionary) -> Vector2i:
	var pos_a: Array = entry.get("pos", [0, 0, 0])
	return _WorldTopology.chunk_of(_WorldTopology.floor_pos(
		Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2]))))

func _regen_dropped(entry: Dictionary, here: Vector2i, cols: Dictionary, slot: int,
		layer: StringName) -> bool:
	return bool(entry.get("regen", false)) and not _home_column_saved(entry, here, cols, slot, layer)

func _home_column_saved(entry: Dictionary, here: Vector2i, cols: Dictionary, slot: int, layer: StringName) -> bool:
	var home_v: Variant = entry.get("gen_home")
	if not (home_v is Array and (home_v as Array).size() == 2):
		var here_col: Variant = cols.get(here)
		return here_col != null and bool(here_col.modified)
	var home := Vector2i(int((home_v as Array)[0]), int((home_v as Array)[1]))
	var home_col: Variant = cols.get(home)
	if home_col != null:
		return bool(home_col.modified)
	return slot < 0 or _Format.has_committed(_Format.chunk_path(slot, home.x, home.y, layer))

func _embedded_changed(col: RefCounted, ents: Array) -> bool:
	return not col.file_ents.is_empty() and JSON.stringify(col.file_ents) != JSON.stringify(ents)

func _mirror_slot(from: int, to: int) -> bool:
	var src_dir := _Format.slot_dir(from)
	if not DirAccess.dir_exists_absolute(src_dir):
		return true
	var dst_dir := _Format.slot_dir(to)
	var ok := true
	for f: String in _Format.committed_files(src_dir):
		if _Format.parse_chunk_name(f).is_empty():
			continue
		if not _copy_committed(src_dir + f, dst_dir + f):
			push_error("McSave：列文件复制失败 %s" % (dst_dir + f))
			ok = false
	return ok

func _copy_committed(src: String, dst: String) -> bool:
	if FileAccess.file_exists(src):
		return _copy_atomic(src, dst)
	if FileAccess.file_exists(_Format.tmp_path(src)):
		return _copy_atomic(_Format.tmp_path(src), _Format.tmp_path(dst))
	return false

func _copy_atomic(src: String, dst: String) -> bool:
	var in_f := FileAccess.open(src, FileAccess.READ)
	if in_f == null:
		return false
	var bytes := in_f.get_buffer(in_f.get_length())
	in_f.close()
	var tmp := _Format.tmp_path(dst)
	var out_f := FileAccess.open(tmp, FileAccess.WRITE)
	if out_f == null:
		return false
	out_f.store_buffer(bytes)
	out_f.flush()
	var err := out_f.get_error()
	out_f.close()
	if err != OK:
		DirAccess.remove_absolute(tmp)
		return false
	return DirAccess.rename_absolute(tmp, dst) == OK

func _on_world_ended() -> void:
	_parked.clear()
	_last_target = -1

func _on_world_started(_seed: int, _slot: int) -> void:
	_last_target = -1
	var pd: Variant = _loaded_player
	_loaded_player = null
	if Mc.world != null and Mc.world.has_meta(&"loaded_player_pos"):
		Mc.world.remove_meta(&"loaded_player_pos")
	if not (pd is Dictionary) or Mc.game == null or Mc.game.player == null \
			or not is_instance_valid(Mc.game.player):
		return
	var p: McPlayer = Mc.game.player
	p._load_dict(pd)
	var pos := p.global_position
	var c: Vector2i = Mc.world.chunk_of(Vector3i(floori(pos.x), floori(pos.y), floori(pos.z)))
	if not Mc.world.is_loaded(c):
		p.teleport(Mc.world.spawn_point)
