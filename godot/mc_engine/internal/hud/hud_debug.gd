extends "res://mc_engine/internal/hud/hud_resident.gd"

const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _Sched := preload("res://mc_engine/internal/frame_scheduler.gd")

@onready var _label: Label = $Info

func _build() -> void:
	visible = false
	Mc.clock.tick.connect(_on_tick)

func _wire(_pl) -> void:
	pass

func _on_tick(_n: int) -> void:
	if not visible:
		return
	_refresh()

func _refresh(_p: Variant = null) -> void:
	if not visible:
		return
	if _player == null:
		_player = Mc.game.player if Mc.game != null else null
	if _player == null:
		return
	var pos: Vector3 = _player.global_position
	var cell: Vector3i = _Topo.floor_pos(pos)
	var chunk := Vector2i(cell.x >> 4, cell.z >> 4)
	var look: Vector3 = -_player.global_basis.z
	var facing := "north"
	if absf(look.x) > absf(look.z):
		facing = "east" if look.x > 0 else "west"
	else:
		facing = "south" if look.z > 0 else "north"
	var eye: Vector3 = _player.eye_pos()
	var eye_cell: Vector3i = _Topo.floor_pos(eye)
	var lines: Array[String] = [
		"McEngine %s" % Mc.version(),
		"XYZ: %.2f / %.2f / %.2f" % [pos.x, pos.y, pos.z],
		"Block: %d %d %d" % [cell.x, cell.y, cell.z],
		"Chunk: %d %d" % [chunk.x, chunk.y],
		"Facing: %s (%.1f / %.1f)" % [facing, _player.rotation.y, _player.rotation.x],
		"Light: %d %d" % [Mc.world.get_block_light(eye_cell), Mc.world.get_sky_light(eye_cell)],
		"FPS: %d  frame p95 %.1f ms  max job %.1f ms  job p95 %.1f ms" % [Engine.get_frames_per_second(), _Sched.p95_interval_usec * 1.0 / 1000, _Sched.peak_job_usec * 1.0 / 1000, _Sched.p95_frame_usec * 1.0 / 1000],
		"Tick: %d  %d" % [Mc.clock.tick_count, Mc.clock.time_of_day],
	]
	_label.text = "\n".join(lines)
