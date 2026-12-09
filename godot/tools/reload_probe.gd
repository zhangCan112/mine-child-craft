## reload_probe.gd — tools
## 职责：票 R2-12 契约 ① 实测探针（只读计数 + 墙钟拆分）——载 vanilla → 新世界（seed / R / 槽可配）→ 站立 N 秒 → end_world(true) 存档 → 同槽重进 ×N：
##   每次报被动 / 全类别实体数、挂起条目数、冻结数；每次重进报墙钟拆分（start_world 总墙钟、到 save_loaded 的 Mc.save.load 段、
##   离线复算列文件解码段、列入表 LOADING / 新生成计数）；末尾 end_world(false) 自退
## interface: 无（独立场景 tools/reload_probe.tscn；参数 --seed= --radius= --slot= --runs= --wait=）
## 依赖: Mc 门面、packs/vanilla；白盒读 Mc.save._Format / Mc.entities._pending / McEntity._frozen 仅为诊断（tools 不在 T8 扫描域）
## 可测性: 桌面 / headless 实跑 Godot --path godot res://tools/reload_probe.tscn -- --seed=7 --radius=3 --slot=1；
##   必须在沙箱用户目录下跑（子进程环境 APPDATA 指到临时目录，防写脏玩家存档）；输出 [reload_probe] 行供人工抄录
## 禁止事项: 不改 rule、不改引擎状态（只走 Mc.game.start_world / end_world 公开流程）；不进 T1 / T2 / T3 扫描域
extends Node

var _seed := 7
var _radius := 3
var _slot := 1
var _runs := 3
var _wait := 10.0

var _t_call := 0
var _t_load_end := 0
var _ev_id := -1


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--seed="):
			_seed = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--radius="):
			_radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--slot="):
			_slot = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--runs="):
			_runs = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--wait="):
			_wait = float(arg.get_slice("=", 1))
		else:
			printerr("reload_probe: unknown arg: " + arg)
			get_tree().quit(2)
			return
	print("[reload_probe] headless=%s user_dir=%s" % [DisplayServer.get_name() == "headless", OS.get_user_data_dir()])
	var t0 := Time.get_ticks_usec()
	Mc.packs.load("res://packs/vanilla")
	print("[reload_probe] packs_load_ms=%.1f" % ((Time.get_ticks_usec() - t0) / 1000.0))
	_ev_id = Mc.events.on(&"save_loaded", _on_save_loaded)
	if Mc.save.has(_slot):
		Mc.save.delete(_slot)
	# 第 0 轮：新世界（不读档）
	await _one_run(true, "new")
	for i in range(_runs):
		await _one_run(false, "reload%d" % (i + 1))
	Mc.events.off(_ev_id)
	Mc.game.end_world(false)
	await get_tree().process_frame
	get_tree().quit()


func _one_run(fresh: bool, tag: String) -> void:
	var n0 := _count_all()
	var t0 := Time.get_ticks_usec()
	_t_load_end = 0
	var sig: Signal = Mc.game.start_world({"seed": _seed, "save_slot": _slot, "view_radius": _radius})
	var t_call := (Time.get_ticks_usec() - t0) / 1000.0
	var ok: bool = await sig
	var total_ms := (Time.get_ticks_usec() - t0) / 1000.0
	var loaded_cols := 0
	var gen_cols := 0
	for c_v: Vector2i in Mc.world._columns.keys():
		var col = Mc.world._columns[c_v]
		if bool(col.get("modified")):
			loaded_cols += 1
		else:
			gen_cols += 1
	var offline := _offline_decode_ms()
	print("[reload_probe] %s ok=%s start_total_ms=%.0f sync_part_ms=%.1f save_load_to_event_ms=%.1f rest_ms=%.1f offline_decode_ms=%.1f cols=%d" % [
		tag, ok, total_ms, t_call, (_t_load_end - t0) / 1000.0 if _t_load_end > 0 else 0.0,
		(total_ms - (_t_load_end - t0) / 1000.0) if _t_load_end > 0 else total_ms, offline, Mc.world._columns.size()])
	var loaded_n := _count_all() - n0
	await get_tree().create_timer(_wait).timeout
	_report(tag, loaded_n)
	var t1 := Time.get_ticks_usec()
	await Mc.game.end_world(true)
	print("[reload_probe] %s end_world_save_ms=%.0f entities_left_after_end=%d" % [tag, (Time.get_ticks_usec() - t1) / 1000.0, _count_all()])


func _on_save_loaded(_slot: int) -> void:
	_t_load_end = Time.get_ticks_usec()


# 离线复算：槽内列文件逐个 read_json + decode（与 Mc.save.load 同式；不改世界——decode 只建新列对象不入表）
func _offline_decode_ms() -> float:
	var fmt = Mc.save._Format
	var dir: String = fmt.slot_dir(_slot)
	var t0 := Time.get_ticks_usec()
	var n := 0
	if DirAccess.dir_exists_absolute(dir):
		for f: String in DirAccess.get_files_at(dir):
			if not f.begins_with("c_") or not f.ends_with(".json"):
				continue
			var dict: Dictionary = fmt.read_json(dir + f)
			if not dict.is_empty():
				Mc.save._Codec.decode(dict)
				n += 1
	print("[reload_probe] offline_decode_files=%d" % n)
	return (Time.get_ticks_usec() - t0) / 1000.0


func _count_all() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e != null and is_instance_valid(e) and e.def != null:
			n += 1
	return n


func _report(tag: String, delta: int) -> void:
	var by_cat := {}
	var frozen := 0
	var in_loaded := 0
	for e in Mc.entities.all():
		if e == null or not is_instance_valid(e) or e.def == null:
			continue
		var cat := String(e.def.category)
		by_cat[cat] = int(by_cat.get(cat, 0)) + 1
		if bool(e.get("_frozen")):
			frozen += 1
		if Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(floori(e.global_position.x), floori(e.global_position.y), floori(e.global_position.z)))):
			in_loaded += 1
	var pend := 0
	for c_v: Variant in Mc.entities._pending.values():
		pend += (c_v as Array).size()
	print("[reload_probe] %s tick=%d entities=%d(+%d) by_cat=%s count_in_passive=%d frozen=%d in_loaded_col=%d pending=%d" % [
		tag, Mc.clock.tick_count, _count_all(), delta, str(by_cat), Mc.entities.count_in(&"passive"), frozen, in_loaded, pend])
