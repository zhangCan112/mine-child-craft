class_name McAudio
extends Node

const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Pool := preload("res://mc_engine/internal/audio_pool.gd")
const _Events := preload("res://mc_engine/internal/audio_events.gd")

const _BUSES: Array[StringName] = [&"music", &"sfx", &"voice"]

var _pool = null
var _links = null

func _ready() -> void:
	_ensure_buses()
	_apply_settings()
	_pool = _Pool.new()
	_pool.name = "Pool"
	add_child(_pool)
	_links = _Events.new()
	_links.attach(_pool)
	Mc.events.on(&"world_started", _on_world_started)

func _exit_tree() -> void:
	Mc.events.off_all(self)
	if _links != null:
		_links.detach()
		_links = null

func _on_world_started(world_seed: int, _slot: int) -> void:
	_pool._reseed(world_seed)
	_pool._prewarm_short_sounds()

func _ensure_buses() -> void:
	if AudioServer.get_bus_index("Master") < 0:
		return
	for b: StringName in _BUSES:
		if AudioServer.get_bus_index(String(b)) >= 0:
			continue
		var idx := AudioServer.bus_count
		AudioServer.add_bus(idx)
		AudioServer.set_bus_name(idx, String(b))
		AudioServer.set_bus_send(idx, &"Master")

func _apply_settings() -> void:
	set_volume(&"master", _Settings.volume_master())
	set_volume(&"music", _Settings.volume_music())
	set_volume(&"sfx", _Settings.volume_sfx())
	set_volume(&"voice", _Settings.volume_voice())

func _bus_index(bus: StringName) -> int:
	var want := String(bus).to_lower()
	for i in range(AudioServer.bus_count):
		if String(AudioServer.get_bus_name(i)).to_lower() == want:
			return i
	if want == "master":
		return AudioServer.get_bus_index("Master")
	return -1

func _bus_base(bus: StringName) -> float:
	var key := String(bus).to_lower()
	var tv: Variant = _Rule.read(&"audio_bus_base", {})
	if tv is Dictionary and (tv as Dictionary).has(key):
		return clampf(float((tv as Dictionary)[key]), 0.0, 1.0)
	return 1.0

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
	var idx := _bus_index(bus)
	if idx < 0:
		idx = AudioServer.get_bus_index("Master")
	if idx < 0:
		return
	var v := clampf(linear, 0.0, 1.0) * _bus_base(bus)
	AudioServer.set_bus_volume_db(idx, linear_to_db(v))
	AudioServer.set_bus_mute(idx, v <= 0.0)

func _begin_pack(id: StringName) -> void:
	_pool._begin_pack(id)

func _end_pack() -> void:
	_pool._end_pack()

func _rollback(id: StringName) -> void:
	_pool._rollback(id)
