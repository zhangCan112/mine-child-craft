extends Node

var _ticks := 600
var _radius := 6
var _out := "test-results/spawn_tick_bench.md"

func _ready() -> void:
	get_tree().create_timer(600.0).timeout.connect(func() -> void:
		print("SPAWN_TICK_BENCH_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("SPAWN_TICK_BENCH_EXIT code=", code)
	get_tree().quit(code)

func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return def_v

func _tick(n := 1) -> void:
	for i in range(n):
		await Mc.clock.tick

func _measure(label: String, rows: Array) -> void:
	var us: Array[int] = []
	var ent0: int = Mc.entities.all().size()
	for i in range(_ticks):
		var t0 := Time.get_ticks_usec()
		Mc.game._spawn_tick(0)
		us.append(Time.get_ticks_usec() - t0)
		if i % 100 == 99:
			await get_tree().process_frame
	var sorted := us.duplicate()
	sorted.sort()
	var total := 0
	for v in us:
		total += v
	var p := func(q: int) -> int:
		return sorted[clampi(int(q * float(sorted.size())), 0, sorted.size() - 1)]
	var ent1: int = Mc.entities.all().size()
	rows.append("| %s | %d | %d | %d | %d | %d | %d | %d |" % [
		label, _ticks, total / _ticks, p.call(0.5), p.call(0.95), us.max(),
		total, ent1 - ent0])
	print("SPAWN_TICK_BENCH %s avg=%d p95=%d max=%d" % [label, total / _ticks, p.call(0.95), us.max()])

func _run() -> int:
	_ticks = maxi(int(_arg("ticks", "600")), 1)
	_radius = maxi(int(_arg("radius", "6")), 1)
	_out = _arg("out", _out)
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": _radius})
	if not ok:
		print("SPAWN_TICK_BENCH_FAIL start_world 未完成")
		return 1
	await _tick(50)
	var rows: Array[String] = []
	await _measure("day（被动节拍 400 tick）", rows)
	Mc.clock.set_time_of_day(18000)
	await _tick(50)
	await _measure("night（敌对节拍 1 tick）", rows)
	var h := Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return {} if name == &"mob_cap" else d)
	await _tick(5)
	await _measure("zero（mob_cap 空 = 早退基线）", rows)
	Mc.hooks.reset(h)
	var md := "# _spawn_tick 耗时实测（bench_spawn_tick）\n\n" \
		+ "> 白盒直调 Mc.game._spawn_tick(0)×N，不含实体模拟 / 网格化；view_radius=%d（%d 列）；seed 1。\n\n" \
		+ "| 段 | N | avg µs | p50 µs | p95 µs | max µs | 合计 µs | Δ实体 |\n|---|---|---|---|---|---|---|---|\n"
	var text := md % [_radius, (2 * _radius + 1) * (2 * _radius + 1)]
	for r in rows:
		text += r + "\n"
	var f := FileAccess.open("res://".path_join(_out), FileAccess.WRITE)
	if f != null:
		f.store_string(text)
		f.close()
	print("SPAWN_TICK_BENCH_OUT %s" % _out)
	return 0
