extends Node

class _VoiceShot extends RefCounted:
	signal done(status: String)

	func _finish(status: String) -> void:
		done.emit(status)

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _RECENT_MAX := 16

var _loading_id: StringName = &""
var _sounds: Dictionary = {}
var _owners: Dictionary = {}
var _prev: Dictionary = {}
var _variant_pos: Dictionary = {}
var _last_play: Dictionary = {}
var _recent_plays: Array[Dictionary] = []
var _prewarmed: Dictionary = {}
var _players2d: Array[AudioStreamPlayer] = []
var _players3d: Array[AudioStreamPlayer3D] = []
var _bgm: AudioStreamPlayer = null
var _bgm_tween: Tween = null
var _voice: AudioStreamPlayer = null
var _voice_shot: _VoiceShot = null
var _pending_shots: Array = []
var _current_mood: StringName = &""

func _init() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS

func _begin_pack(id: StringName) -> void:
	_loading_id = id

func _end_pack() -> void:
	_loading_id = &""

func _register(map: Dictionary) -> void:
	for k_v: Variant in map.keys():
		var k := StringName(String(k_v))
		var v: Variant = map[k_v]
		if not (v is AudioStream) and not (v is Array):
			continue
		if v is Array and (v as Array).is_empty():
			continue
		if _owners.has(k):
			var stack: Array = _prev.get(k, [])
			stack.append({"owner": _owners[k], "value": _sounds[k]})
			_prev[k] = stack
		_sounds[k] = v
		_owners[k] = _loading_id

func _rollback(id: StringName) -> void:
	for k_v: Variant in _owners.keys():
		var k: StringName = k_v
		if _owners[k] != id:
			continue
		var stack: Array = _prev.get(k, [])
		while not stack.is_empty() and stack.back().owner == id:
			stack.pop_back()
		if stack.is_empty():
			_sounds.erase(k)
			_owners.erase(k)
			_prev.erase(k)
		else:
			var top: Dictionary = stack.pop_back()
			_sounds[k] = top.value
			_owners[k] = top.owner
			_prev[k] = stack
	for k_v: Variant in _prev.keys():
		var stack: Array = _prev[k_v]
		var kept: Array = []
		for e_v: Variant in stack:
			var e: Dictionary = e_v
			if e.owner != id:
				kept.append(e)
		if kept.is_empty():
			_prev.erase(k_v)
		else:
			_prev[k_v] = kept

func _play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void:
	var v: Variant = _sounds.get(event)
	if v == null:
		return
	var is3d := at.is_finite()
	var now := 0
	if Mc.clock != null:
		now = Mc.clock.tick_count
	var cd := int(_Rule.read(&"audio_cooldown_ticks", 1))
	if cd > 0 and _last_play.has(event) and now - int(_last_play[event]) < cd:
		return
	var stream := _pick_stream(event, v)
	if stream == null:
		return
	_last_play[event] = now
	_recent_plays.append({"event": event, "at": at, "pitch": pitch,
		"tick": now, "is_3d": is3d, "stream": stream})
	while _recent_plays.size() > _RECENT_MAX:
		_recent_plays.pop_front()
	if is3d:
		_start3d(stream, at, pitch)
	else:
		_start2d(stream, pitch)

func _pick_stream(event: StringName, v: Variant) -> AudioStream:
	if v is AudioStream:
		var single := v as AudioStream
		return single
	if v is Array:
		var arr: Array = v
		if arr.is_empty():
			return null
		var idx := int(_variant_pos.get(event, 0)) % arr.size()
		_variant_pos[event] = idx + 1
		var s: Variant = arr[idx]
		if s is AudioStream:
			var picked := s as AudioStream
			return picked
	return null

func _cap() -> int:
	if Mc.input != null and Mc.input.is_touch:
		return int(_Rule.read(&"audio_max_polyphony_touch", 8))
	return int(_Rule.read(&"audio_max_polyphony_desktop", 16))

func _total() -> int:
	return _players2d.size() + _players3d.size()

func _grab2d() -> AudioStreamPlayer:
	for p in _players2d:
		if not p.playing:
			return p
	if _total() >= _cap():
		return null
	var p := AudioStreamPlayer.new()
	add_child(p)
	_players2d.append(p)
	return p

func _grab3d() -> AudioStreamPlayer3D:
	for p in _players3d:
		if not p.playing:
			return p
	if _total() >= _cap():
		return null
	var p := AudioStreamPlayer3D.new()
	add_child(p)
	_players3d.append(p)
	return p

func _bus_of(name: String) -> StringName:
	if AudioServer.get_bus_index(name) >= 0:
		return StringName(name)
	return &"Master"

func _start2d(stream: AudioStream, pitch: float) -> void:
	var p := _grab2d()
	if p == null:
		return
	p.volume_linear = 1
	p.stream = stream
	p.bus = _bus_of("sfx")
	p.pitch_scale = pitch
	p.play()

func _start3d(stream: AudioStream, at: Vector3, pitch: float) -> void:
	var p := _grab3d()
	if p == null:
		return
	p.stream = stream
	p.bus = _bus_of("sfx")
	p.pitch_scale = pitch
	p.global_position = at
	p.play()

func _set_music(mood: StringName) -> void:
	if mood == &"none" or String(mood) == "":
		_stop_music(1)
		return
	var v: Variant = _sounds.get(StringName("music." + String(mood)))
	if v == null:
		v = _sounds.get(mood)
	var stream := _pick_stream(mood, v)
	if stream == null:
		return
	if mood == _current_mood and _bgm != null and _bgm.playing:
		return
	if _bgm == null:
		_bgm = AudioStreamPlayer.new()
		add_child(_bgm)
	_kill_bgm_tween()
	_bgm.bus = _bus_of("music")
	_bgm.volume_linear = 1
	_bgm.stream = stream
	_bgm.play()
	_current_mood = mood

func _stop_music(fade: float) -> void:
	_current_mood = &""
	if _bgm == null or not _bgm.playing:
		return
	_kill_bgm_tween()
	if fade <= 0 or not is_inside_tree():
		_bgm.stop()
		return
	_bgm_tween = create_tween()
	_bgm_tween.tween_property(_bgm, "volume_linear", 0, fade)
	_bgm_tween.tween_callback(_bgm.stop)

func _kill_bgm_tween() -> void:
	if _bgm_tween != null and _bgm_tween.is_valid():
		_bgm_tween.kill()
	_bgm_tween = null

func _play_voice(line_id: StringName) -> Signal:
	var shot := _VoiceShot.new()
	_pending_shots.append(shot)
	var v: Variant = _sounds.get(line_id)
	if v == null:
		v = _sounds.get(StringName("voice." + String(line_id)))
	var stream := _pick_stream(line_id, v)
	if stream == null:
		call_deferred("_emit_voice_shot", shot, "failed")
		return shot.done
	if _voice == null:
		_voice = AudioStreamPlayer.new()
		add_child(_voice)
	var old := _voice_shot
	if old != null:
		call_deferred("_emit_voice_shot", old, "failed")
	_voice_shot = null
	_voice.bus = _bus_of("voice")
	_voice.stream = stream
	_voice.play()
	if _voice.playing:
		if _voice.finished.is_connected(_on_voice_done):
			_voice.finished.disconnect(_on_voice_done)
		_voice_shot = shot
		_voice.finished.connect(_on_voice_done, CONNECT_ONE_SHOT)
	else:
		call_deferred("_emit_voice_shot", shot, "played")
	return shot.done

func _emit_voice_shot(shot: _VoiceShot, status: String) -> void:
	shot._finish(status)
	_pending_shots.erase(shot)

func _on_voice_done() -> void:
	var s := _voice_shot
	_voice_shot = null
	if s != null:
		s._finish("played")
		_pending_shots.erase(s)

func _prewarm_short_sounds() -> void:
	for v: Variant in _sounds.values():
		var items: Array = []
		if v is AudioStream:
			items.append(v)
		elif v is Array:
			items = v
		for s_v: Variant in items:
			if not (s_v is AudioStream):
				continue
			var s := s_v as AudioStream
			if _prewarmed.has(s) or s.get_length() > 1.0:
				continue
			_prewarmed[s] = true
			var p := _grab2d()
			if p == null:
				return
			p.bus = _bus_of("sfx")
			p.volume_linear = 0
			p.stream = s
			p.play()
			p.stop()
