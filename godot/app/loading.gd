extends Control

signal finished

var _radius := 2
var _view_radius := 6
var _center := Vector2i.ZERO
var _count := 0
var _t0 := 0
var _hold := false

func _ready() -> void:
	var bg := ColorRect.new()
	bg.color = Color(0.08, 0.09, 0.11)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var label := Label.new()
	label.text = "加载中…"
	label.set_anchors_preset(Control.PRESET_CENTER)
	add_child(label)
	var bar := ProgressBar.new()
	bar.set_anchors_preset(Control.PRESET_CENTER)
	bar.position += Vector2(-100, 30)
	bar.size = Vector2(200, 12)
	add_child(bar)

func start(world_done: Signal, radius: int, ready_radius := -1, hold := false) -> void:
	_view_radius = radius
	_radius = mini(2, radius) if ready_radius < 0 else clampi(ready_radius, 0, radius)
	_count = 0
	_t0 = Time.get_ticks_usec()
	_hold = hold
	visible = true

	if Mc.world.chunk_ready.is_connected(_on_chunk_ready):
		Mc.world.chunk_ready.disconnect(_on_chunk_ready)
	Mc.world.chunk_ready.connect(_on_chunk_ready)

	world_done.connect(_on_world_done)

func _on_chunk_ready(cx: int, cz: int) -> void:
	var sp: Vector3 = Mc.world.spawn_point
	if Mc.world.has_meta(&"loaded_player_pos"):
		var lp_v: Variant = Mc.world.get_meta(&"loaded_player_pos")
		if lp_v is Vector3:
			sp = lp_v
	if sp == Vector3.ZERO:
		return
	_center = Vector2i(int(sp.x) >> 4, int(sp.z) >> 4)

	var need := (2 * _radius + 1) * (2 * _radius + 1)
	var n := 0
	for dx in range(-_radius, _radius + 1):
		for dz in range(-_radius, _radius + 1):
			var col = Mc.world._column_at(_center + Vector2i(dx, dz))
			if col != null and col.state >= 5:
				n += 1
	_count = n
	if _count >= need:
		_finish()

func _on_world_done(_ok: bool) -> void:
	if _count < (2 * _radius + 1) * (2 * _radius + 1):
		_count = (2 * _radius + 1) * (2 * _radius + 1)
	_finish()

func _finish() -> void:
	if not Mc.world.chunk_ready.is_connected(_on_chunk_ready):
		return
	Mc.world.chunk_ready.disconnect(_on_chunk_ready)
	var entry_s := float(Time.get_ticks_usec() - _t0) / 1000000.0
	var dir := "user://bench"
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open(dir + "/entry.json", FileAccess.WRITE)
	if f != null:
		f.store_string("{\"entry_s\":%.3f,\"radius\":%d,\"ready_radius\":%d}" % [entry_s, _view_radius, _radius])
		f.close()
	if not _hold:
		visible = false
	finished.emit()
