extends Node

class _VoiceShot extends RefCounted:
	signal done(status: String)

	func _finish(status: String) -> void:
		done.emit(status)

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _RECENT_MAX := 16
const _LAST_PLAY_MAX := 1000
const _BGM_HISTORY_MAX := 16
const _JITTER_MAX := 0.5
const _PITCH_MIN := 0.5
const _PITCH_MAX := 2
const _SFX_BUS := &"sfx"
const _MUSIC_BUS := &"music"
const _VOICE_BUS := &"voice"
const _FULL := 1.0
const _SILENT := 0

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
var _play_seq: Dictionary = {}
var _seq_next: int = 0
var _warm: AudioStreamPlayer = null
var _rng: RandomNumberGenerator = null

var _bgm: AudioStreamPlayer = null
var _bgm_spare: AudioStreamPlayer = null
var _bgm_tween: Tween = null
var _bgm_fades: Array[Dictionary] = []
var _bgm_state: StringName = &"idle"
var _bgm_playlist: Array = []
var _bgm_bag: Array = []
var _bgm_last: AudioStream = null
var _bgm_track: AudioStream = null
var _bgm_history: Array = []
var _bgm_gen: int = 0
var _bgm_gap_id: int = 0
var _duck_on: bool = false

var _loop: AudioStreamPlayer = null
var _loop_event: StringName = &""
var _loop_tween: Tween = null

var _voice: AudioStreamPlayer = null
var _voice_shot: _VoiceShot = null
var _pending_shots: Array = []
var _current_mood: StringName = &""

func _init() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_rng = RandomNumberGenerator.new()
	_rng.seed = 1

func _exit_tree() -> void:
	_kill_active_fade()
	for f: Dictionary in _bgm_fades:
		var t: Tween = f.t
		if t != null and t.is_valid():
			t.kill()
	_bgm_fades.clear()
	if _loop_tween != null and _loop_tween.is_valid():
		_loop_tween.kill()
	for c in get_children():
		if c is AudioStreamPlayer or c is AudioStreamPlayer3D:
			c.stop()
			c.stream = null
	var since := AudioServer.get_time_since_last_mix()
	var fresh := 0
	for _i in range(20):
		OS.delay_msec(8)
		var now := AudioServer.get_time_since_last_mix()
		if now < since:
			fresh += 1
			if fresh >= 2:
				break
		since = now

func _reseed(world_seed: int) -> void:
	if _rng != null:
		_rng.seed = hash([world_seed, &"audio"])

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

func _now() -> int:
	return Mc.clock.tick_count if Mc.clock != null else 0

func _randi_range(lo: int, hi: int) -> int:
	if _rng == null or hi <= lo:
		return lo
	return _rng.randi_range(lo, hi)

func _randf() -> float:
	return _rng.randf() if _rng != null else 0.5

func _resolve(event: StringName) -> StringName:
	if _sounds.has(event):
		return event
	var parts := String(event).split(".")
	if parts.size() == 3:
		var generic := StringName(parts[0] + ".generic." + parts[2])
		if _sounds.has(generic):
			return generic
	return &""

func _cooldown_key(event: StringName, at: Vector3) -> String:
	if not at.is_finite():
		return String(event)
	var cell := Vector3i(floori(at.x), floori(at.y), floori(at.z))
	return "%s@%d,%d,%d" % [event, cell.x, cell.y, cell.z]

func _prefix_value(table: StringName, event: StringName, fallback: Variant) -> Variant:
	var tv: Variant = _Rule.read(table, {})
	if not (tv is Dictionary) or (tv as Dictionary).is_empty():
		return fallback
	var name := String(event)
	var best := ""
	var out: Variant = fallback
	for k_v: Variant in (tv as Dictionary).keys():
		var k := String(k_v)
		if k.length() > best.length() and name.begins_with(k):
			best = k
			out = (tv as Dictionary)[k_v]
	return out

func _cooldown_for(event: StringName) -> int:
	return maxi(int(_prefix_value(&"audio_cooldowns", event,
		_Rule.read(&"audio_cooldown_ticks", 1))), 0)

func _max_cooldown() -> int:
	var out := int(_Rule.read(&"audio_cooldown_ticks", 1))
	var tv: Variant = _Rule.read(&"audio_cooldowns", {})
	if tv is Dictionary:
		for v: Variant in (tv as Dictionary).values():
			out = maxi(out, int(v))
	return maxi(out, 1)

func _gain_for(event: StringName) -> float:
	return clampf(float(_prefix_value(&"audio_gain", event, _FULL)), _SILENT, _FULL)

func _prune_last_play(now: int) -> void:
	if _last_play.size() <= _LAST_PLAY_MAX:
		return
	var horizon := _max_cooldown()
	var stale: Array = []
	for k_v: Variant in _last_play.keys():
		if now - int(_last_play[k_v]) >= horizon:
			stale.append(k_v)
	for k_v: Variant in stale:
		_last_play.erase(k_v)

func _listener_pos() -> Variant:
	var vp := get_viewport()
	if vp != null:
		var cam := vp.get_camera_3d()
		if cam != null:
			return cam.global_position
	if Mc.game != null and Mc.game.player != null \
			and is_instance_valid(Mc.game.player) and Mc.game.player is Node3D:
		return (Mc.game.player as Node3D).global_position
	return null

func _too_far(at: Vector3) -> bool:
	var md := float(_Rule.read(&"audio_3d_max_distance", 0))
	if md <= 0:
		return false
	var lp_v: Variant = _listener_pos()
	if lp_v == null:
		return false
	return (lp_v as Vector3).distance_to(at) > md

func _play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void:
	var target := _resolve(event)
	if target == &"":
		return
	var is3d := at.is_finite()
	if is3d and _too_far(at):
		return
	var now := _now()
	var key := _cooldown_key(event, at)
	var cd := _cooldown_for(event)
	if cd > 0 and _last_play.has(key) and now - int(_last_play[key]) < cd:
		return
	var stream := _pick_stream(target, _sounds.get(target))
	if stream == null:
		return
	_last_play[key] = now
	_prune_last_play(now)
	var gain := _gain_for(event)
	_recent_plays.append({"event": event, "at": at, "pitch": pitch,
		"tick": now, "is_3d": is3d, "stream": stream, "target": target, "gain": gain})
	while _recent_plays.size() > _RECENT_MAX:
		_recent_plays.pop_front()
	if is3d:
		_start3d(stream, at, pitch, gain)
	else:
		_start2d(stream, pitch, gain)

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

func _shuffle(list: Array) -> void:
	for i in range(list.size() - 1, 0, -1):
		var j := _randi_range(0, i)
		var tmp: Variant = list[i]
		list[i] = list[j]
		list[j] = tmp

func _jitter(pitch: float) -> float:
	var j := clampf(float(_Rule.read(&"audio_pitch_jitter", 0)), _SILENT, _JITTER_MAX)
	if j <= 0 or _rng == null:
		return pitch
	return clampf(pitch * (_FULL + _rng.randf_range(-j, j)), _PITCH_MIN, _PITCH_MAX)

func _cap() -> int:
	if Mc.input != null and Mc.input.is_touch:
		return maxi(int(_Rule.read(&"audio_max_polyphony_touch", 8)), 1)
	return maxi(int(_Rule.read(&"audio_max_polyphony_desktop", 16)), 1)

func _total() -> int:
	return _players2d.size() + _players3d.size()

func _touch(p: Node) -> void:
	_seq_next += 1
	_play_seq[p.get_instance_id()] = _seq_next

func _steal(list: Array) -> Node:
	var victim: Node = null
	var best := 0
	for p: Node in list:
		var seq := int(_play_seq.get(p.get_instance_id(), 0))
		if victim == null or seq < best:
			victim = p
			best = seq
	if victim != null:
		victim.call("stop")
	return victim

func _grab2d() -> AudioStreamPlayer:
	for p in _players2d:
		if not p.playing:
			return p
	if _total() < _cap():
		var p := AudioStreamPlayer.new()
		add_child(p)
		_players2d.append(p)
		return p
	if _players2d.is_empty():
		return null
	return _steal(_players2d) as AudioStreamPlayer

func _grab3d() -> AudioStreamPlayer3D:
	for p in _players3d:
		if not p.playing:
			return p
	if _total() < _cap():
		var p := AudioStreamPlayer3D.new()
		add_child(p)
		_players3d.append(p)
		return p
	if _players3d.is_empty():
		return null
	return _steal(_players3d) as AudioStreamPlayer3D

func _bus_of(name: StringName) -> StringName:
	if AudioServer.get_bus_index(String(name)) >= 0:
		return StringName(name)
	return &"Master"

func _start2d(stream: AudioStream, pitch: float, gain: float) -> void:
	var p := _grab2d()
	if p == null:
		return
	p.volume_linear = gain
	p.stream = stream
	p.bus = _bus_of(_SFX_BUS)
	p.pitch_scale = _jitter(pitch)
	_touch(p)
	p.play()

func _start3d(stream: AudioStream, at: Vector3, pitch: float, gain: float) -> void:
	var p := _grab3d()
	if p == null:
		return
	p.volume_linear = gain
	p.stream = stream
	p.bus = _bus_of(_SFX_BUS)
	p.pitch_scale = _jitter(pitch)
	p.attenuation_model = AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE
	var unit := float(_Rule.read(&"audio_3d_unit_size", 0))
	if unit > 0:
		p.unit_size = unit
	p.max_distance = float(_Rule.read(&"audio_3d_max_distance", 0))
	_touch(p)
	p.global_position = at
	p.play()

func _playlist_for(mood: StringName) -> Array:
	var v: Variant = _sounds.get(StringName("music." + String(mood)))
	if v == null:
		v = _sounds.get(mood)
	if v is AudioStream:
		return [v]
	var out: Array = []
	if v is Array:
		for s_v: Variant in (v as Array):
			if s_v is AudioStream:
				out.append(s_v)
	return out

func _bgm_next() -> AudioStream:
	if _bgm_playlist.is_empty():
		return null
	if _bgm_bag.is_empty():
		_bgm_bag = _bgm_playlist.duplicate()
		_shuffle(_bgm_bag)
		if _bgm_bag.size() > 1 and _bgm_bag[0] == _bgm_last:
			var head: Variant = _bgm_bag.pop_front()
			_bgm_bag.push_back(head)
	return _bgm_bag.pop_front() as AudioStream

func _ensure_bgm() -> void:
	if _bgm != null:
		return
	_bgm = _make_bgm_player()
	_bgm_spare = _make_bgm_player()

func _make_bgm_player() -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	add_child(p)
	p.finished.connect(_on_bgm_finished.bind(p))
	return p

func _set_music(mood: StringName) -> void:
	if mood == &"none" or String(mood) == "":
		_stop_music(_FULL)
		return
	var list := _playlist_for(mood)
	if list.is_empty():
		return
	if mood == _current_mood and _bgm_state != &"idle":
		return
	_cancel_bgm_gap()
	_ensure_bgm()
	_kill_active_fade()
	_stop_fades()
	_current_mood = mood
	_bgm_playlist = list
	_bgm_bag.clear()
	if _bgm.playing:
		_bgm_play(_bgm_next())
	else:
		_bgm_schedule_gap(&"audio_bgm_first_min_ticks", &"audio_bgm_first_max_ticks")

func _bgm_play(stream: AudioStream) -> void:
	if stream == null:
		return
	_kill_active_fade()
	_stop_fades()
	var old := _bgm
	_bgm = _bgm_spare
	_bgm_spare = old
	if old != null and old.playing:
		_fade_out(old, float(_Rule.read(&"audio_bgm_crossfade_sec", 0)))
	_bgm_state = &"playing"
	_bgm_track = stream
	_bgm_last = stream
	_bgm_history.append(stream)
	while _bgm_history.size() > _BGM_HISTORY_MAX:
		_bgm_history.pop_front()
	_bgm.bus = _bus_of(_MUSIC_BUS)
	_bgm.pitch_scale = _FULL
	_bgm.stream = stream
	_bgm.volume_linear = _SILENT
	_bgm.play()
	_bgm_fade_to(_bgm_target(), float(_Rule.read(&"audio_bgm_fade_in_sec", 0)))

func _bgm_target() -> float:
	if not _duck_on:
		return _FULL
	return clampf(float(_Rule.read(&"audio_duck_level", 0)), _SILENT, _FULL)

func _bgm_schedule_gap(lo_key: StringName, hi_key: StringName) -> void:
	_bgm_state = &"gap"
	var lo := maxi(int(_Rule.read(lo_key, 0)), 0)
	var hi := maxi(int(_Rule.read(hi_key, 0)), lo)
	var gap := _randi_range(lo, hi)
	if gap <= 0 or Mc.clock == null:
		_bgm_advance()
		return
	_bgm_gen += 1
	var gen := _bgm_gen
	_bgm_gap_id = Mc.clock.schedule(gap, func() -> void:
		if gen == _bgm_gen:
			_bgm_advance())

func _bgm_advance() -> void:
	_bgm_gap_id = 0
	if _current_mood == &"" or _bgm_state != &"gap":
		return
	_bgm_play(_bgm_next())

func _cancel_bgm_gap() -> void:
	_bgm_gen += 1
	if _bgm_gap_id != 0 and Mc.clock != null:
		Mc.clock.cancel(_bgm_gap_id)
	_bgm_gap_id = 0

func _on_bgm_finished(p: AudioStreamPlayer) -> void:
	if p != _bgm or _bgm_state != &"playing":
		return
	_kill_active_fade()
	_cancel_bgm_gap()
	_bgm_schedule_gap(&"audio_bgm_gap_min_ticks", &"audio_bgm_gap_max_ticks")

func _bgm_fade_to(target: float, sec: float) -> void:
	_kill_active_fade()
	if _bgm == null:
		return
	if sec <= 0 or not is_inside_tree():
		_bgm.volume_linear = target
		return
	_bgm_tween = create_tween()
	_bgm_tween.tween_property(_bgm, "volume_linear", target, sec)

func _kill_active_fade() -> void:
	if _bgm_tween != null and _bgm_tween.is_valid():
		_bgm_tween.kill()
	_bgm_tween = null

func _fade_out(p: AudioStreamPlayer, sec: float) -> void:
	if sec <= 0 or not is_inside_tree():
		p.stop()
		return
	var t := create_tween()
	t.tween_property(p, "volume_linear", _SILENT, sec)
	t.tween_callback(p.stop)
	_bgm_fades.append({"p": p, "t": t})

func _stop_fades() -> void:
	for f: Dictionary in _bgm_fades:
		var t: Tween = f.t
		if t != null and t.is_valid():
			t.kill()
		var p: AudioStreamPlayer = f.p
		if p != null and is_instance_valid(p):
			p.stop()
	_bgm_fades.clear()

func _stop_music(fade: float) -> void:
	_current_mood = &""
	_bgm_state = &"idle"
	_bgm_playlist.clear()
	_bgm_bag.clear()
	_duck_on = false
	_cancel_bgm_gap()
	_kill_active_fade()
	_stop_fades()
	if _bgm != null and _bgm.playing:
		_fade_out(_bgm, fade)

func _duck(on: bool) -> void:
	if on:
		if float(_Rule.read(&"audio_duck_level", 0)) <= 0:
			return
		_duck_on = true
		_bgm_fade_to(_bgm_target(), float(_Rule.read(&"audio_duck_sec", 0)))
		return
	if not _duck_on:
		return
	_duck_on = false
	_bgm_fade_to(_bgm_target(), float(_Rule.read(&"audio_unduck_sec", 0)))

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
	_voice.bus = _bus_of(_VOICE_BUS)
	_voice.pitch_scale = _FULL
	_voice.volume_linear = _FULL
	_voice.stream = stream
	_voice.play()
	_duck(true)
	if _voice.playing:
		_voice_shot = shot
		if _voice.finished.is_connected(_on_voice_done):
			_voice.finished.disconnect(_on_voice_done)
		_voice.finished.connect(_on_voice_done, CONNECT_ONE_SHOT)
	else:
		call_deferred("_emit_voice_shot", shot, "played")
	return shot.done

func _emit_voice_shot(shot: _VoiceShot, status: String) -> void:
	_pending_shots.erase(shot)
	if _pending_shots.is_empty():
		_duck(false)
	shot._finish(status)

func _on_voice_done() -> void:
	var s := _voice_shot
	_voice_shot = null
	if s != null:
		_pending_shots.erase(s)
	if _pending_shots.is_empty():
		_duck(false)
	if s != null:
		s._finish("played")

func _wav_frames(w: AudioStreamWAV) -> int:
	var bytes_per := 2 if w.format == AudioStreamWAV.FORMAT_16_BITS else 1
	var channels := 2 if w.stereo else 1
	return w.data.size() / (bytes_per * channels)

func _loopable(stream: AudioStream) -> AudioStream:
	if stream is AudioStreamOggVorbis:
		(stream as AudioStreamOggVorbis).loop = true
	elif stream is AudioStreamWAV:
		var w := stream as AudioStreamWAV
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_begin = 0
		w.loop_end = _wav_frames(w)
	return stream

func _start_loop(event: StringName) -> void:
	var stream := _pick_stream(event, _sounds.get(event))
	if stream == null:
		return
	if _loop == null:
		_loop = AudioStreamPlayer.new()
		add_child(_loop)
	if _loop_event == event and _loop.playing:
		return
	_kill_loop_tween()
	_loop_event = event
	_loop.stream = _loopable(stream)
	_loop.bus = _bus_of(_SFX_BUS)
	_loop.pitch_scale = _FULL
	_loop.volume_linear = _SILENT
	_loop.play()
	_fade_loop(_gain_for(event), float(_Rule.read(&"audio_bgm_fade_in_sec", 0)))

func _stop_loop(fade: float) -> void:
	if _loop == null:
		return
	_kill_loop_tween()
	_loop_event = &""
	if not _loop.playing:
		return
	if fade <= 0 or not is_inside_tree():
		_loop.stop()
		return
	_loop_tween = create_tween()
	_loop_tween.tween_property(_loop, "volume_linear", _SILENT, fade)
	_loop_tween.tween_callback(_loop.stop)

func _fade_loop(target: float, sec: float) -> void:
	_kill_loop_tween()
	if sec <= 0 or not is_inside_tree():
		_loop.volume_linear = target
		return
	_loop_tween = create_tween()
	_loop_tween.tween_property(_loop, "volume_linear", target, sec)

func _kill_loop_tween() -> void:
	if _loop_tween != null and _loop_tween.is_valid():
		_loop_tween.kill()
	_loop_tween = null

func _prewarm_short_sounds() -> void:
	if _warm == null:
		_warm = AudioStreamPlayer.new()
		add_child(_warm)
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
			if _prewarmed.has(s) or s.get_length() > _FULL:
				continue
			_prewarmed[s] = true
			_warm.bus = _bus_of(_SFX_BUS)
			_warm.volume_linear = _SILENT
			_warm.stream = s
			_warm.play()
			_warm.stop()
