## mc_save.gd — public
## 职责：McSave 服务（Mc.save）存档 9 成员（engine-api §3.7）：save → Signal（可 await）、load/has/delete/list、
##   读档恢复 meta.entities（McEntities._load_list，W1-07 空位）+ 暂存 meta.player、world_started 后写回玩家（票 W6-04 端到端暴露：此前只写不读，读档后满状态空包）；票 R2-07 ②：片段登记归属包（McPacks._registries 协议，卸包回滚；成员数 9 不变）
## interface: persistence_reliable · save/load/has/delete/list · export_file/import_file（W3–4 stub）· register_fragment
## 依赖: Mc（world/clock/events/game/entities）、internal/{one_shot,save_format,chunk_codec,chunk_column}
## 可测性: headless GUT tests/unit/test_save.gd（round-trip / 挂起恢复 / 坏元数据 / fragment）+ tests/unit/test_day_one_loop.gd ⑫
## 禁止事项: 本文件外引擎文件禁 FileAccess / DirAccess / user://；只存 modified 列（R-09）；不存墙钟
class_name McSave
extends Node

const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _Codec := preload("res://mc_engine/internal/chunk_codec.gd")

# StringName → {on_save: Callable, on_load: Callable}（仅注册期写入）
var _fragments: Dictionary = {}
# 片段归属（票 R2-07 ②）：fragment id → 登记时正在加载的包 id（空 = 引擎项 / 包外登记，不随包回滚）
var _frag_owner: Dictionary = {}
var _loading_id: StringName = &""  # McPacks._begin_pack / _end_pack 写入
# save 协程读列期间的流式冻结标志（契约 3：列不被 unload / 状态推进）
var _freezing: bool = false
# 读档暂存的玩家字段（位置 / 生命 / 饥饿 / 饱和 / 经验 / 背包）：load 期玩家尚未生成 → world_started 后写回，写回即清
var _loaded_player: Variant = null

# Web IDBFS 是否可靠（桌面 true；Web is_userfs_persistent()）
# 偏差：票面 getter 写法会生成 @persistence_reliable_getter，反射 T1 计成员 10 > 9（同 McClock 口径）→ 改 _init 赋值的公开 var
var persistence_reliable: bool = false


func _init() -> void:
	persistence_reliable = OS.is_userfs_persistent()
	Mc.events.on(&"world_started", _on_world_started)


# save(slot) -> Signal：可 await（桌面同步完成；Web force_fs_sync + 等 ≥ 1 s 再发）
func save(slot: int = -1) -> Signal:
	var shot := _OneShot.new()
	_do_save(shot, slot)
	return shot.done


# load(slot)：world._begin(seed) → 列 LOADING 入表（streamer recenter 后走 _gen_commit 推进，
# 契约 2：防 GENERATED 直入表致 recenter 跳过 → 永不 MESH → 挂死）→ tick 恢复 → fragments → 事件
func load(slot: int) -> bool:
	var meta := _Format.read_json(_Format.meta_path(slot))
	var format: int = int(meta.get("format", 0))
	if format != _Format._FORMAT:
		push_warning("McSave：slot %d 元数据 format = %d ≠ %d，拒绝载入" % [slot, format, _Format._FORMAT])
		return false
	# 票 W6-02 契约 3：世界出生点随存档恢复（此前只写不读）——meta.spawn_point 存在才设，随 _begin 一起置位
	# （不另调 Mc.world._set_spawn_point：T8 棘轮 mc_save.gd 基线 11 只减不增）
	var sp := Vector3.ZERO
	var sp_v: Variant = meta.get("spawn_point")
	if sp_v is Array and (sp_v as Array).size() == 3:
		var a: Array = sp_v
		sp = Vector3(float(a[0]), float(a[1]), float(a[2]))
	Mc.world._begin(int(meta.get("seed", 0)), sp)
	# 列文件逐个 decode（只存过的 modified 列；其余由 seed 重生成——R-09）
	var dir := _Format.slot_dir(slot)
	if DirAccess.dir_exists_absolute(dir):
		for f: String in DirAccess.get_files_at(dir):
			if not f.begins_with("c_") or not f.ends_with(".json"):
				continue
			var dict := _Format.read_json(dir + f)
			if dict.is_empty():
				# 截断 / 坏 JSON：告警并跳过——该列按生成器重生成（验收 ④，不崩）
				push_warning("McSave：列文件坏（%s），该列按生成器重生成" % f)
				continue
			var col = _Codec.decode(dict)
			Mc.world._put_column(Vector2i(col.cx, col.cz), col)
	# 票 W6-04 端到端暴露：meta.entities / meta.player 此前只写不读 → 掉落物与玩家状态读档即丢。
	# 实体按 GENERATED 列恢复（未加载列挂起，列就绪自动 spawn）；玩家此刻尚未生成 → 暂存到 world_started 写回
	var entities_v: Variant = meta.get("entities", [])
	Mc.entities._load_list(entities_v if entities_v is Array else [])
	_loaded_player = meta.get("player")
	# tick / 昼夜恢复（计划刻持久化随 W5）
	Mc.clock.tick_count = int(meta.get("tick_count", 0))
	Mc.clock.time_of_day = int(meta.get("time_of_day", 0))
	# fragments：任一失败只告警不拖垮世界
	var frags: Dictionary = meta.get("fragments", {})
	for id_v: String in frags:
		var f: Dictionary = frags[id_v]
		var cb_v: Variant = _fragments.get(StringName(id_v), {}).get("on_load") if _fragments.has(StringName(id_v)) else null
		if cb_v is Callable and (cb_v as Callable).is_valid():
			var ok: bool = false
			# 片段抛错不拖垮世界
			ok = (cb_v as Callable).call(f.get("data", {}), int(f.get("version", 1)))
			if not bool(ok):
				push_warning("McSave：fragment %s on_load 返回 false" % id_v)
		else:
			push_warning("McSave：fragment %s 未注册 on_load，跳过" % id_v)
	Mc.events.emit(&"save_loaded", [slot])
	return true


func has(slot: int) -> bool:
	return FileAccess.file_exists(_Format.meta_path(slot))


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
		if meta.is_empty():
			continue
		out.append({
			"slot": slot,
			"version": int(meta.get("format", 0)),
			"saved_tick": int(meta.get("tick_count", 0)),
			"label": str(meta.get("label", "")),
		})
	return out


# W3–4 接 HUD 文件对话框（本票 stub）
func export_file() -> bool:
	push_warning("W3–4 接 HUD 文件对话框")
	return false


func import_file() -> bool:
	push_warning("W3–4 接 HUD 文件对话框")
	return false


# 仅注册期：世界已开 → push_error 忽略。票 R2-07 ②：登记归属当前加载中的包（_loading_id；包外登记 = 空归属，
# 引擎自注册的 mc:containers 不随任何包回滚），卸包由 _rollback 摘除——此前无注销面，卸包后悬空
func register_fragment(id: StringName, on_save: Callable, on_load: Callable) -> void:
	if Mc.world != null and not Mc.world._columns.is_empty():
		push_error("McSave：register_fragment 须在世界开始前调用（%s 被忽略）" % id)
		return
	_fragments[id] = {"on_save": on_save, "on_load": on_load}
	_frag_owner[id] = _loading_id


# ===== McPacks._registries() 协议（票 R2-07 ②：存档片段随包回滚，与 blocks / items / recipes / 皮肤同一 _begin/_end/_rollback）=====

func _begin_pack(id: StringName) -> void:
	_loading_id = id


func _end_pack() -> void:
	_loading_id = &""


# 卸载回滚：摘除本包登记的片段（空归属 = 引擎项或包外登记，不动）；重复卸载无副作用
func _rollback(id: StringName) -> void:
	if id == &"":
		return
	for fid_v in _frag_owner.keys():
		if _frag_owner[fid_v] == id:
			var fid: StringName = fid_v
			_frag_owner.erase(fid)
			_fragments.erase(fid)


# W1-06 卸载钩子：modified 列落盘；未 modified 但槽内残留同名文件 → 删（旧编辑被生成覆盖）
func _on_unload(col: RefCounted) -> void:
	var slot := _current_slot()
	if slot < 0:
		return
	if col.modified:
		DirAccess.make_dir_recursive_absolute(_Format.slot_dir(slot))
		var data := _Codec.encode(col)
		if not _Format.write_json(_Format.chunk_path(slot, col.cx, col.cz), data):
			push_error("McSave：卸载落盘失败 %s" % _Format.chunk_path(slot, col.cx, col.cz))
		col.save_dirty = false
	elif FileAccess.file_exists(_Format.chunk_path(slot, col.cx, col.cz)):
		DirAccess.remove_absolute(_Format.chunk_path(slot, col.cx, col.cz))


# 卸载后重走回来的恢复钩子（streamer._do_gen 调；验收 ③）：槽内有该列文件 → decode 成列
# （GENERATED，网格由 _gen_commit 推进）；无文件 / 无槽 → null（按生成器重生成——R-09）
func _restore_column(cx: int, cz: int) -> RefCounted:
	var slot := _current_slot()
	if slot < 0:
		return null
	var path := _Format.chunk_path(slot, cx, cz)
	if not FileAccess.file_exists(path):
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


# 协程（save() 启动，不 await）：冻结流式 → 写 meta + 脏列 → 恢复 → 事件 → done
func _do_save(shot: RefCounted, slot: int) -> void:
	var s := slot if slot >= 0 else _current_slot()
	if s < 0:
		# 无槽：只发事件不留盘（end_world(save=true) 无 save_slot 时的空操作）
		push_warning("McSave：save 无 current_slot，跳过")
		shot.ok()
		return
	var ok := true
	_freeze(true)
	var dir := _Format.slot_dir(s)
	DirAccess.make_dir_recursive_absolute(dir)
	# meta（JSON 不识别 Vector3i → 全转数组；player/entities W2-03/05 前为 null / []）
	var player_dict: Variant = null
	if Mc.game != null and Mc.game.player != null and is_instance_valid(Mc.game.player):
		player_dict = Mc.game.player._save_dict()
	var entities_list: Array = []
	if Mc.entities != null:
		entities_list = Mc.entities._save_list()
	var frags: Dictionary = {}
	for id: StringName in _fragments:
		var cb: Callable = _fragments[id].on_save
		if cb.is_valid():
			frags[str(id)] = {"version": 1, "data": cb.call()}
	var sp: Vector3 = Mc.world.spawn_point
	var meta := {
		"format": _Format._FORMAT,
		"api": Mc.version(),
		"seed": Mc.world.seed,
		"tick_count": Mc.clock.tick_count,
		"time_of_day": Mc.clock.time_of_day,
		"spawn_point": [sp.x, sp.y, sp.z],
		"player": player_dict,
		"entities": entities_list,
		"fragments": frags,
	}
	if not _Format.write_json(_Format.meta_path(s), meta):
		push_error("McSave：meta 写盘失败 %s" % _Format.meta_path(s))
		ok = false
	# 只存 modified && save_dirty 的列（R-09：未改动列由 seed 确定性重生成）
	var cols: Dictionary = Mc.world._columns
	for c: Vector2i in cols.keys():
		var col = cols[c]
		if col.modified and col.save_dirty:
			if not _Format.write_json(_Format.chunk_path(s, col.cx, col.cz), _Codec.encode(col)):
				push_error("McSave：列写盘失败 %s" % _Format.chunk_path(s, col.cx, col.cz))
				ok = false
			col.save_dirty = false
	_freeze(false)
	Mc.events.emit(&"save_saved", [s])
	if OS.has_feature("web"):
		# F1b：Web IDBFS 异步落盘——force_fs_sync 后墙钟等 ≥ 1 s 再发 done
		JavaScriptBridge.force_fs_sync()
		await get_tree().create_timer(1.0).timeout
	else:
		# 桌面同步路径也延后一帧发 done：同步 emit 时调用方尚未 await 连接，
		# OneShot 已释放 → "obj is null / connect 失败"（同 ready_at 的 call_deferred 口径）
		await get_tree().process_frame
	shot.ok(ok)


# 契约 3：冻结流式 tick（streamer 不推 unload / recenter；调度器暂停 job 执行）
func _freeze(on: bool) -> void:
	if _freezing == on:
		return
	_freezing = on
	if Mc.game != null:
		if Mc.game._streamer != null:
			Mc.game._streamer.frozen = on
		if Mc.game._scheduler != null:
			Mc.game._scheduler.set_process(not on)


# 票 W6-04 端到端暴露：world_started（start_world 就绪）后把读档暂存的玩家字段写回 McPlayer（位置 / 生命 /
# 饥饿 / 饱和 / 经验 / 背包，McPlayer._load_dict）；存档位置所在列未加载（远离出生点）→ 位置回退出生点、其余照常。
# 新世界（无暂存）为空操作；写回即清，防重入
func _on_world_started(_seed: int, _slot: int) -> void:
	var pd: Variant = _loaded_player
	_loaded_player = null
	if not (pd is Dictionary) or Mc.game == null or Mc.game.player == null \
			or not is_instance_valid(Mc.game.player):
		return
	var p: McPlayer = Mc.game.player
	p._load_dict(pd)
	var pos := p.global_position
	var c: Vector2i = Mc.world.chunk_of(Vector3i(floori(pos.x), floori(pos.y), floori(pos.z)))
	if not Mc.world.is_loaded(c):
		p.teleport(Mc.world.spawn_point)
