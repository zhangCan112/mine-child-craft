class_name McAudio
extends Node

const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Pool := preload("res://mc_engine/internal/audio_pool.gd")
const _Events := preload("res://mc_engine/internal/audio_events.gd")

var _pool = null
var _links = null

func _ready() -> void:
	set_volume(&"master", _Settings_volume())
	_pool = _Pool.new()
	_pool.name = "Pool"
	add_child(_pool)
	_links = _Events.new()
	_links.attach()
	Mc.events.on(&"world_started", _on_world_started)

func _exit_tree() -> void:
	Mc.events.off_all(self)
	if _links != null:
		_links.detach()
		_links = null

func _on_world_started(_seed: int, _slot: int) -> void:
	_pool._prewarm_short_sounds()

func _Settings_volume() -> float:
	return _Settings.volume_master()

func register_sounds(map: Dictionary) -> void:
	_pool._register(map)

func play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void:
	_pool._play(event, at, pitch)

func set_music(mood: StringName) -> void:
	_pool._set_music(mood)

func stop_music(fade := 1.0) -> void:
	_pool._stop_music(fade)

func play_voice(line_id: StringName) -> Signal:
	return _pool._play_voice(line_id)

func set_volume(bus: StringName, linear: float) -> void:
	var idx := AudioServer.get_bus_index(String(bus))
	if idx < 0:
		idx = AudioServer.get_bus_index("Master")
	if idx < 0:
		return
	var v := clampf(linear, 0.0, 1.0)
	AudioServer.set_bus_volume_db(idx, linear_to_db(v))
	AudioServer.set_bus_mute(idx, v <= 0.0)

func _begin_pack(id: StringName) -> void:
	_pool._begin_pack(id)

func _end_pack() -> void:
	_pool._end_pack()

func _rollback(id: StringName) -> void:
	_pool._rollback(id)
