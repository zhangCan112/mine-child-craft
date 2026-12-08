## hud_debug.gd — internal
## 职责：常驻组件 `debug`（F3 调试屏，票 W4-03 契约 3）——左上 Label 白字 + 阴影，行高 9 GUI px；
## 每 Mc.clock.tick 刷新（版本 / XYZ / Block / Chunk / Facing / Light / FPS + frame p95 + max job ms（票 R2-03）/ Tick）
## interface: bind(player)（无 class_name）；默认隐藏，显隐由 McHUD._on_action（debug 动作取反）
## 依赖: internal/world_topology、internal/frame_scheduler（static 峰值 / p95，只读）、Mc（clock / version / world / game）、Engine（FPS）
## 可测性: headless GUT tests/unit/test_pause_settings.gd（⑦）；桌面 hud_shot.gd --scene=f3
## 禁止事项: 无 _process / _physics_process（只订 tick）；不用 Time 墙钟（T5）；
##   Engine.get_frames_per_second() 非墙钟 API（票面提示）；文本英文键面（W4-04 只翻 HUD 名称）
extends Control

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
# 票 R2-03：调度器滚动峰值（static 只读；近 60 帧窗口）——F3 一行看卡顿归因
const _Sched := preload("res://mc_engine/internal/frame_scheduler.gd")

var _player = null

@onready var _label: Label = $Info


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false
	Mc.clock.tick.connect(_on_tick)


func bind(player) -> void:
	_player = player


func _on_tick(_n: int) -> void:
	if not visible:
		return
	_refresh()


func _refresh() -> void:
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
