extends Node

const _Column := preload("res://mc_engine/internal/chunk_column.gd")

var _tag := ""
var _count := 300
var _deep := false
var _reps := 5
var _diag := false

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--tag="):
			_tag = arg.get_slice("=", 1)
		elif arg.begins_with("--n="):
			_count = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--reps="):
			_reps = arg.get_slice("=", 1).to_int()
		elif arg == "--deep":
			_deep = true
		elif arg == "--diag":
			_diag = true
		else:
			printerr("item_perf: unknown arg: " + arg)
			get_tree().quit(2)
			return
	_run()

func _run() -> void:
	Mc.packs.load("res://packs/vanilla")
	var stone := Mc.blocks.state(&"minecraft:stone")
	for cx in range(3):
		for cz in range(2):
			var col = _Column.new(cx, cz)
			col.state = _Column._GENERATED
			for lx in range(16):
				for lz in range(16):
					col.set_block(Vector3i(lx, -1, lz), stone)
			Mc.world._put_column(Vector2i(cx, cz), col)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(160, 1, 160)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child(body)
	var p := McPlayer.new()
	p.position = Vector3(1.2, 0.2, 1.2)
	add_child(p)
	Mc.game.player = p
	var items: Array[McEntity] = []
	var y := -1000.0 if _deep else 0.25
	for i in range(_count):
		var gx := 2 + (i % 20) * 2
		var gz := 2 + (i / 20) * 2
		var e := Mc.entities.spawn(&"mc:item", Vector3(float(gx), y, float(gz)), {
			"stack": {"item_id": &"minecraft:stick", "count": 1, "data": {}},
		})
		if e != null:
			items.append(e)
	await get_tree().physics_frame
	for _f in range(30):
		await get_tree().physics_frame
	var rows: Array = []
	_bench(rows, "item_tick", items.size(), func() -> void:
		for e in items:
			if is_instance_valid(e) and not e._dead:
				e._on_clock_tick(0))
	_bench(rows, "item_physics", items.size(), func() -> void:
		for e in items:
			if is_instance_valid(e) and not e._dead:
				e._physics_process(1.0 / 60.0))
	if _diag:
		var cfg: Dictionary = McEntity._item_rules()
		var live: Array[McEntity] = []
		for e in items:
			if is_instance_valid(e) and not e._dead:
				live.append(e)
		if not live.is_empty():
			_bench(rows, "diag_rules", live.size(), func() -> void:
				McEntity._item_rules())
			_bench(rows, "diag_grid", live.size(), func() -> void:
				McEntity._item_grid_tick = -1
				McEntity._item_ensure_grid(int(Mc.clock.tick_count)))
			_bench(rows, "diag_merge", live.size(), func() -> void:
				for e in live:
					e._try_merge(cfg))
			_bench(rows, "diag_pickup", live.size(), func() -> void:
				for e in live:
					e._try_pickup(cfg))
			_bench(rows, "diag_fluid", live.size(), func() -> void:
				for e in live:
					Mc.world.fluid_level(Vector3i(floori(e.global_position.x), floori(e.global_position.y), floori(e.global_position.z))))
			_bench(rows, "diag_support", live.size(), func() -> void:
				for e in live:
					e._item_support_ok())
	var out := {"tag": _tag, "count": items.size(), "deep": _deep, "rows": rows,
		"date": Time.get_datetime_string_from_system()}
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://test-results"))
	var f := FileAccess.open("res://test-results/item_perf_%s%s.json" % [_tag, "_deep" if _deep else "_near"], FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(out, "  "))
		f.close()
	for r: Dictionary in rows:
		print("item_perf[%s]: %s n=%d ns/item=%.1f us/batch=%.1f" % [
			_tag, r["case"], items.size(), float(r["ns_per_item"]), float(r["us_per_batch"])])
	get_tree().quit(0)

func _bench(rows: Array, label: String, n_items: int, fn: Callable) -> void:
	var n_iters := 40
	for _w in range(3):
		fn.call()
	var best := 0
	var samples: Array = []
	for _rep in range(_reps):
		var t0 := Time.get_ticks_usec()
		for _i in range(n_iters):
			fn.call()
		var dt: int = Time.get_ticks_usec() - t0
		samples.append(dt)
		if best == 0 or dt < best:
			best = dt
	var total_ops := n_iters * maxi(n_items, 1)
	rows.append({
		"case": label, "iters": n_iters, "samples_us": samples,
		"us_per_batch": float(best) / float(n_iters),
		"ns_per_item": 1000.0 * float(best) / float(total_ops),
	})
