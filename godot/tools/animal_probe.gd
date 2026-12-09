## animal_probe.gd — tools
## 职责：票 R2-10 实测探针（只读计数）——载 vanilla → start_world（seed 1、slot −1 不落盘、R=8）→ 进场后 0 / 30 / 60 s 各报一次：玩家 48 格内被动生物数量与种类、全场被动总数、按类别计数、模拟范围外冻结的 mob 数；60 s 后 end_world(false) 自退
## interface: 无（独立场景 tools/animal_probe.tscn；参数 --seed= --radius= --near= --at=秒,秒,秒）
## 依赖: Mc 门面、packs/vanilla；白盒读 McEntity._frozen 仅为诊断（tools 不在 T8 扫描域）
## 可测性: 桌面实跑 Godot_v4.7.2-stable_win64.exe --path godot res://tools/animal_probe.tscn -- --seed=1；输出 [animal_probe] 行供人工抄录
## 禁止事项: 不改引擎状态、不改 rule、不落盘、不写存档；不进 T1 / T2 / T3 扫描域
extends Node

var _seed := 1
var _radius := 8
var _near := 48.0
var _at: Array = [0, 30, 60]


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--seed="):
			_seed = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--radius="):
			_radius = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--near="):
			_near = float(arg.get_slice("=", 1))
		elif arg.begins_with("--at="):
			_at = []
			for s in arg.get_slice("=", 1).split(","):
				_at.append(int(s))
		else:
			printerr("animal_probe: unknown arg: " + arg)
			get_tree().quit(2)
			return
	print("[animal_probe] headless=%s" % (DisplayServer.get_name() == "headless"))
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	var t0 := Time.get_ticks_msec()
	var ok: bool = await Mc.game.start_world({"seed": _seed, "save_slot": -1, "view_radius": _radius})
	print("[animal_probe] started ok=%s entry_s=%.2f radius=%d" % [ok, float(Time.get_ticks_msec() - t0) / 1000.0, Mc.game._radius])
	var last := 0
	for at_v: Variant in _at:
		var at := int(at_v)
		if at > last:
			await get_tree().create_timer(float(at - last)).timeout
			last = at
		_report("t=%ds" % at)
	Mc.game.end_world(false)
	await get_tree().process_frame
	get_tree().quit()


func _report(tag: String) -> void:
	var p: Vector3 = Mc.game.player.global_position
	var by_id := {}
	var near := 0
	var total := 0
	var by_cat := {}
	var frozen := 0
	for e in Mc.entities.all():
		if e == null or e.def == null:
			continue
		by_cat[String(e.def.category)] = int(by_cat.get(String(e.def.category), 0)) + 1
		if bool(e.get("_frozen")):
			frozen += 1
		if e.def.category != &"passive":
			continue
		total += 1
		if Vector2(e.global_position.x - p.x, e.global_position.z - p.z).length() <= _near:
			near += 1
			by_id[String(e.def.id).replace("minecraft:", "")] = int(by_id.get(String(e.def.id).replace("minecraft:", ""), 0)) + 1
	print("[animal_probe] %s tick=%d time_of_day=%d near%d=%d total_passive=%d by_id_near=%s all_categories=%s frozen=%d" % [
		tag, Mc.clock.tick_count, Mc.clock.time_of_day, int(_near), near, total, str(by_id), str(by_cat), frozen])
