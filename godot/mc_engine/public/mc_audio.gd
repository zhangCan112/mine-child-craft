class_name McAudio
extends Node

const _OneShot := preload("res://mc_engine/internal/one_shot.gd")

var _sounds: Dictionary = {}

func _ready() -> void:
	set_volume(&"master", _Settings_volume())

func _Settings_volume() -> float:
	return (load("res://mc_engine/internal/settings.gd") as GDScript).volume_master()

func register_sounds(map: Dictionary) -> void:
	for k: Variant in map:
		_sounds[k] = map[k]

func play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void:
	_sounds.get(event)

func set_music(_mood: StringName) -> void:
	pass

func stop_music(_fade := 1.0) -> void:
	pass

func play_voice(_line_id: StringName) -> Signal:
	var shot := _OneShot.new()
	shot.fail()
	return shot.done

func set_volume(bus: StringName, linear: float) -> void:
	var idx := AudioServer.get_bus_index(String(bus))
	if idx < 0:
		idx = AudioServer.get_bus_index("Master")
	if idx < 0:
		return
	var v := clampf(linear, 0.0, 1.0)
	AudioServer.set_bus_volume_db(idx, linear_to_db(v))
	AudioServer.set_bus_mute(idx, v <= 0.0)
