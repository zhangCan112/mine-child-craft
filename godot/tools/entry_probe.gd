## entry_probe.gd — tools
## 职责：票 R2-12 契约 ② 实测探针（只读计时）——量 Mc.packs.load(vanilla) 首次墙钟；start_world（新世界，不碰存档）后前 N 个物理帧里
##   Mc 子树物理帧耗时（physics_frame 信号 → 本节点 _physics_process，同 perf_probe 口径），列出 top 10 帧及该帧前后
##   模型懒建缓存新增的 def id（= 预热在该帧建的那个模型）；末尾报预热名单长度、建完耗时、end_world(false) 自退
## interface: 无（独立场景 tools/entry_probe.tscn；参数 --seed= --radius= --frames=）
## 依赖: Mc 门面、packs/vanilla；白盒读 Mc.entities._visual_cache / _prewarm_queue 仅为诊断（tools 不在 T8 扫描域）
## 可测性: 桌面 / headless 实跑 Godot --path godot res://tools/entry_probe.tscn -- --seed=1 --radius=8；输出 [entry_probe] 行供人工抄录
## 禁止事项: 不改 rule、不改引擎状态、不落盘；不进 T1 / T2 / T3 扫描域
extends Node

var _seed := 1
var _radius := 8
var _frames := 240

var _us := PackedInt64Array()
var _new_ids: Array = []  # 每帧：[{frame, ids:[新增 def]}]
var _cache_before: Array = []
var _t_phys := 0
var _recording := false
var _t_started := 0


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--seed="):
			_seed = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--radius="):
			_radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--frames="):
			_frames = arg.get_slice("=", 1).to_int()
		else:
			printerr("entry_probe: unknown arg: " + arg)
			get_tree().quit(2)
			return
	print("[entry_probe] headless=%s user_dir=%s" % [DisplayServer.get_name() == "headless", OS.get_user_data_dir()])
	var t0 := Time.get_ticks_usec()
	Mc.packs.load("res://packs/vanilla")
	print("[entry_probe] packs_load_ms=%.1f" % ((Time.get_ticks_usec() - t0) / 1000.0))
	_cache_before = Mc.entities._visual_cache.keys()
	_recording = true
	get_tree().physics_frame.connect(_on_phys_frame)
	var ts := Time.get_ticks_usec()
	var ok: bool = await Mc.game.start_world({"seed": _seed, "save_slot": -1, "view_radius": _radius})
	print("[entry_probe] started ok=%s start_ms=%.0f prewarm_queue=%d cache=%d" % [
		ok, (Time.get_ticks_usec() - ts) / 1000.0, Mc.entities._prewarm_queue.size(), Mc.entities._visual_cache.size()])
	# 预热建完墙钟：轮询到名单清空
	var tw := Time.get_ticks_usec()
	while not Mc.entities._prewarm_queue.is_empty():
		await get_tree().physics_frame
	print("[entry_probe] prewarm_done_after_start_ms=%.0f cache_total=%d" % [
		(Time.get_ticks_usec() - tw) / 1000.0, Mc.entities._visual_cache.size()])
	var fr := _us.size()
	var sorted := Array(_us)
	sorted.sort()
	var top: Array = []
	for i in range(mini(10, sorted.size())):
		top.append(int(sorted[sorted.size() - 1 - i]))
	var with_model := 0
	for f in _new_ids:
		if not (f["ids"] as Array).is_empty():
			with_model += 1
	print("[entry_probe] phys_frames=%d p50_us=%d p95_us=%d max_us=%d top10_us=%s frames_with_prewarm=%d over_16ms=%d over_8ms=%d" % [
		fr, sorted[sorted.size() / 2] if fr > 0 else 0, sorted[mini(fr - 1, int(fr * 0.95))] if fr > 0 else 0,
		sorted.back() if fr > 0 else 0, str(top), with_model,
		_count_over(sorted, 16667), _count_over(sorted, 8000)])
	for f in _new_ids:
		if not (f["ids"] as Array).is_empty():
			print("[entry_probe] prewarm frame=%d us=%d model=%s" % [f["frame"], f["us"], str(f["ids"])])
	_recording = false
	Mc.game.end_world(false)
	await get_tree().process_frame
	get_tree().quit()


func _count_over(sorted: Array, thr: int) -> int:
	var n := 0
	for v in sorted:
		if int(v) > thr:
			n += 1
	return n


func _on_phys_frame() -> void:
	_t_phys = Time.get_ticks_usec()


func _physics_process(_delta: float) -> void:
	if not _recording or _us.size() >= _frames or _t_phys == 0:
		return
	var us := Time.get_ticks_usec() - _t_phys
	var keys: Array = Mc.entities._visual_cache.keys()
	var added: Array = []
	for k_v: Variant in keys:
		if not _cache_before.has(k_v):
			added.append(String(k_v))
	_cache_before = keys
	_new_ids.append({"frame": _us.size(), "us": us, "ids": added})
	_us.append(us)
