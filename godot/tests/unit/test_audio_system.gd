extends GutTest

const _PlayerAudio := preload("res://mc_engine/internal/player_audio.gd")
const _Music := preload("res://packs/vanilla/music_director.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const _FIXTURE_OWNER := &"test:goal_fixture"
const _LONG_FRAMES := 88200

func before_each() -> void:
	_WorldReset.reset_all(self)
	_reset_audio()

func after_each() -> void:
	_reset_audio()

func _reset_audio() -> void:
	Mc.audio.stop_music(0)
	var pool = Mc.audio._pool
	pool._stop_loop(0)
	pool._sounds.clear()
	pool._owners.clear()
	pool._prev.clear()
	pool._variant_pos.clear()
	pool._last_play.clear()
	pool._recent_plays.clear()
	pool._prewarmed.clear()
	pool._bgm_history.clear()
	for p_v: Variant in [pool._bgm, pool._bgm_spare, pool._loop, pool._voice]:
		if p_v != null:
			(p_v as AudioStreamPlayer).stop()
	for list: Array in [pool._players2d, pool._players3d]:
		for p: Node in list:
			p.queue_free()
		list.clear()
	pool._play_seq.clear()
	_Weather.current = &"clear"
	for bus: StringName in [&"master", &"music", &"sfx", &"voice"]:
		Mc.audio.set_volume(bus, 1)

func _push_rules(overrides: Dictionary) -> void:
	Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		return overrides.get(name, default))

func _wav(frames: int) -> AudioStreamWAV:
	var s := AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = 22050
	s.stereo = false
	var bytes := PackedByteArray()
	bytes.resize(frames * 2)
	s.data = bytes
	return s

func _short() -> AudioStreamWAV:
	return _wav(64)

func _long() -> AudioStreamWAV:
	return _wav(_LONG_FRAMES)

func _pool():
	return Mc.audio._pool

func _records(event: StringName) -> Array:
	var out: Array = []
	for r: Dictionary in _pool()._recent_plays:
		if r.event == event:
			out.append(r)
	return out

func _records_prefix(prefix: String) -> Array:
	var out: Array = []
	for r: Dictionary in _pool()._recent_plays:
		if String(r.event).begins_with(prefix):
			out.append(r)
	return out

func _stone(open_prop := false) -> McBlockState:
	var def := McBlockDef.new()
	def.id = &"test:stone"
	def.sound_group = &"stone"
	if open_prop:
		def.properties = {&"open": [true, false]}
	var st := McBlockState.new()
	st.def_id = def.id
	st._def = def
	return st

func _player() -> McPlayer:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.global_position = Vector3(1, 1, 1)
	Mc.game.player = p
	return p

func _column() -> void:
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func test_bus_layout_resource_loads() -> void:
	var lay: AudioBusLayout = load("res://default_bus_layout.tres") as AudioBusLayout
	assert_not_null(lay, "default_bus_layout.tres 可加载为 AudioBusLayout")
	if lay == null:
		return
	var snap := _snapshot_buses()
	AudioServer.set_bus_layout(lay)
	assert_eq(AudioServer.bus_count, 4, "应用布局后 Master + 3 条子总线")
	assert_eq(AudioServer.get_bus_index("music"), 1, "music 排第 1")
	assert_eq(AudioServer.get_bus_index("sfx"), 2, "sfx 排第 2")
	assert_eq(AudioServer.get_bus_index("voice"), 3, "voice 排第 3")
	for i in range(1, 4):
		assert_eq(AudioServer.get_bus_send(i), &"Master", "总线 %d 送 Master" % i)
		assert_almost_eq(AudioServer.get_bus_volume_db(i), 0.0, 0.01, "总线 %d 缺省 0 dB" % i)
		assert_false(AudioServer.is_bus_mute(i), "总线 %d 缺省不静音" % i)
	_restore_buses(snap)

func _snapshot_buses() -> Array:
	var out: Array = []
	for i in range(AudioServer.bus_count):
		out.append({"name": AudioServer.get_bus_name(i), "send": AudioServer.get_bus_send(i),
			"mute": AudioServer.is_bus_mute(i), "solo": AudioServer.is_bus_solo(i),
			"bypass": AudioServer.is_bus_bypassing_effects(i),
			"db": AudioServer.get_bus_volume_db(i)})
	return out

func _restore_buses(snap: Array) -> void:
	while AudioServer.bus_count > snap.size():
		AudioServer.remove_bus(AudioServer.bus_count - 1)
	for i in range(snap.size()):
		if i >= AudioServer.bus_count:
			AudioServer.add_bus(i)
		var b: Dictionary = snap[i]
		AudioServer.set_bus_name(i, b.name)
		AudioServer.set_bus_send(i, b.send)
		AudioServer.set_bus_mute(i, b.mute)
		AudioServer.set_bus_solo(i, b.solo)
		AudioServer.set_bus_bypass_effects(i, b.bypass)
		AudioServer.set_bus_volume_db(i, b.db)

func test_bus_layout_wired_to_project() -> void:
	assert_eq(String(ProjectSettings.get_setting("audio/buses/default_bus_layout")),
		"res://default_bus_layout.tres", "工程设置指向独立总线布局")
	for b: String in ["music", "sfx", "voice"]:
		var idx := AudioServer.get_bus_index(b)
		assert_gt(idx, 0, "运行期存在总线 %s" % b)
		if idx > 0:
			assert_eq(AudioServer.get_bus_send(idx), &"Master", "%s 送 Master" % b)

func test_set_volume_per_bus_isolated() -> void:
	var music := AudioServer.get_bus_index("music")
	var sfx := AudioServer.get_bus_index("sfx")
	var voice := AudioServer.get_bus_index("voice")
	Mc.audio.set_volume(&"music", 0.5)
	assert_almost_eq(AudioServer.get_bus_volume_db(music), linear_to_db(0.5), 0.05, "music 0.5")
	assert_almost_eq(AudioServer.get_bus_volume_db(0), 0.0, 0.05, "master 不受 music 影响")
	assert_almost_eq(AudioServer.get_bus_volume_db(sfx), 0.0, 0.05, "sfx 不受 music 影响")
	Mc.audio.set_volume(&"sfx", 0.25)
	assert_almost_eq(AudioServer.get_bus_volume_db(sfx), linear_to_db(0.25), 0.05, "sfx 0.25")
	assert_almost_eq(AudioServer.get_bus_volume_db(music), linear_to_db(0.5), 0.05, "music 不受 sfx 影响")
	Mc.audio.set_volume(&"voice", 0)
	assert_true(AudioServer.is_bus_mute(voice), "voice 0 → 静音")
	assert_false(AudioServer.is_bus_mute(0), "voice 静音不波及 Master")
	Mc.audio.set_volume(&"Voice", 0.5)
	assert_false(AudioServer.is_bus_mute(voice), "大小写别名命中同一总线")
	Mc.audio.set_volume(&"master", 0.5)
	assert_almost_eq(AudioServer.get_bus_volume_db(0), linear_to_db(0.5), 0.05, "master 小写别名")
	Mc.audio.set_volume(&"no_such_bus", 1.0)
	assert_almost_eq(AudioServer.get_bus_volume_db(0), 0.0, 0.05, "未知总线回落 Master")

func test_bus_base_rule_multiplies_user_volume() -> void:
	_push_rules({"audio_bus_base": {"music": 0.5}})
	Mc.audio.set_volume(&"music", 0.5)
	assert_almost_eq(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("music")),
		linear_to_db(0.25), 0.05, "0.5 用户音量 × 0.5 基准")
	Mc.audio.set_volume(&"sfx", 0.5)
	assert_almost_eq(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("sfx")),
		linear_to_db(0.5), 0.05, "无基准条目 → 原值")

func test_settings_keys_drive_buses() -> void:
	var st: RefCounted = load("res://mc_engine/internal/settings.gd").shared()
	assert_eq(float(st._values["volume_music"]), 1.0, "缺省 volume_music 1.0")
	assert_eq(float(st._values["volume_sfx"]), 1.0, "缺省 volume_sfx 1.0")
	assert_eq(float(st._values["volume_voice"]), 1.0, "缺省 volume_voice 1.0")
	st.set_key("volume_music", 0.25)
	st.set_key("volume_sfx", 0.5)
	st.set_key("volume_voice", 0.0)
	Mc.audio._apply_settings()
	assert_almost_eq(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("music")),
		linear_to_db(0.25), 0.05, "设置键 volume_music → music 总线")
	assert_almost_eq(AudioServer.get_bus_volume_db(AudioServer.get_bus_index("sfx")),
		linear_to_db(0.5), 0.05, "设置键 volume_sfx → sfx 总线")
	assert_true(AudioServer.is_bus_mute(AudioServer.get_bus_index("voice")), "设置键 volume_voice → 静音")

func test_spatial_cooldown_dedup() -> void:
	Mc.audio.register_sounds({&"test.hit": _short()})
	Mc.audio.play(&"test.hit", Vector3(1.5, 1.5, 1.5))
	Mc.audio.play(&"test.hit", Vector3(1.7, 1.9, 1.1))
	assert_eq(_records(&"test.hit").size(), 1, "同 tick 同格二连播只记 1 次")
	Mc.audio.play(&"test.hit", Vector3(5.5, 1.5, 1.5))
	assert_eq(_records(&"test.hit").size(), 2, "同 tick 不同格可同播")
	Mc.clock.tick_count += 2
	Mc.audio.play(&"test.hit", Vector3(1.5, 1.5, 1.5))
	assert_eq(_records(&"test.hit").size(), 3, "跨冷却后同格可再播")

func test_prefix_cooldown_and_gain() -> void:
	_push_rules({"audio_cooldown_ticks": 1, "audio_cooldowns": {"hit.": 4},
		"audio_gain": {"hit.": 0.35}})
	Mc.audio.register_sounds({&"hit.stone": _short(), &"test.plain": _short()})
	var t0 := Mc.clock.tick_count
	Mc.audio.play(&"hit.stone", Vector3(2.5, 2.5, 2.5))
	assert_eq(_records(&"hit.stone").size(), 1, "首播")
	Mc.clock.tick_count = t0 + 2
	Mc.audio.play(&"hit.stone", Vector3(2.5, 2.5, 2.5))
	assert_eq(_records(&"hit.stone").size(), 1, "前缀冷却 4 tick：第 2 tick 仍去重")
	Mc.clock.tick_count = t0 + 4
	Mc.audio.play(&"hit.stone", Vector3(2.5, 2.5, 2.5))
	assert_eq(_records(&"hit.stone").size(), 2, "满 4 tick 再播")
	var rec: Dictionary = _records(&"hit.stone")[0]
	assert_almost_eq(float(rec.gain), 0.35, 0.001, "记录携带前缀增益")
	assert_almost_eq(_pool()._players3d[0].volume_linear, 0.35, 0.001, "3D 播放器应用前缀增益")
	Mc.audio.play(&"test.plain")
	assert_almost_eq(float(_records(&"test.plain")[0].gain), 1.0, 0.001, "无前缀条目增益 1")

func test_generic_fallback_for_unregistered_subject() -> void:
	var g := _short()
	Mc.audio.register_sounds({&"entity.generic.hurt": g})
	Mc.audio.play(&"entity.zombie.hurt", Vector3(1, 1, 1))
	var rec := _records(&"entity.zombie.hurt")
	assert_eq(rec.size(), 1, "未登记主体名回落 generic")
	if rec.size() == 1:
		assert_eq(rec[0].target, &"entity.generic.hurt", "解析到 generic 条目")
		assert_eq(rec[0].stream, g, "播放的是 generic 音轨")
	Mc.audio.play(&"dig.stone")
	assert_eq(_records(&"dig.stone").size(), 0, "两段名不做 generic 回落")

func test_3d_cull_and_attenuation_rules() -> void:
	var cam := Camera3D.new()
	add_child_autofree(cam)
	cam.global_position = Vector3.ZERO
	cam.make_current()
	_push_rules({"audio_3d_max_distance": 8.0, "audio_3d_unit_size": 4.0})
	Mc.audio.register_sounds({&"test.far": _short()})
	Mc.audio.play(&"test.far", Vector3(20, 0, 0))
	assert_eq(_records(&"test.far").size(), 0, "超出最大可闻距离不播")
	Mc.audio.play(&"test.far", Vector3(2, 0, 0))
	assert_eq(_records(&"test.far").size(), 1, "距离内正常播")
	if _records(&"test.far").size() == 1:
		var p: AudioStreamPlayer3D = _pool()._players3d[0]
		assert_almost_eq(p.max_distance, 8.0, 0.001, "max_distance 取 rule")
		assert_almost_eq(p.unit_size, 4.0, 0.001, "unit_size 取 rule")
		assert_eq(p.attenuation_model, AudioStreamPlayer3D.ATTENUATION_INVERSE_DISTANCE,
			"反比距离衰减")

func test_start3d_resets_volume_between_events() -> void:
	_push_rules({"audio_gain": {"a.": 0.2}})
	var p3d: Array = _pool()._players3d
	Mc.audio.register_sounds({&"a.quiet": _long(), &"b.loud": _long()})
	Mc.audio.play(&"a.quiet", Vector3(1, 1, 1))
	assert_almost_eq(p3d[0].volume_linear, 0.2, 0.001, "首播应用 0.2 增益")
	p3d[0].stop()
	Mc.audio.play(&"b.loud", Vector3(1, 1, 1))
	assert_eq(p3d.size(), 1, "复用同一 3D 播放器")
	assert_almost_eq(p3d[0].volume_linear, 1.0, 0.001, "复用时音量复位（不继承上一条的增益）")

func test_voice_stealing_when_pool_full() -> void:
	_push_rules({"audio_max_polyphony_desktop": 2})
	var s1 := _long()
	var s2 := _long()
	var s3 := _long()
	Mc.audio.register_sounds({&"test.s1": s1, &"test.s2": s2, &"test.s3": s3})
	Mc.audio.play(&"test.s1")
	Mc.audio.play(&"test.s2")
	Mc.audio.play(&"test.s3")
	assert_eq(_pool()._players2d.size(), 2, "池不超上限 2")
	assert_eq(_records_prefix("test.s").size(), 3, "三声都记录")
	var streams: Array = []
	for p: AudioStreamPlayer in _pool()._players2d:
		streams.append(p.stream)
	assert_false(streams.has(s1), "最老的一声被抢占")
	assert_true(streams.has(s2) and streams.has(s3), "新声与次新声保留")

func test_pitch_jitter_rule() -> void:
	Mc.audio.register_sounds({&"test.j": _short()})
	Mc.audio.play(&"test.j", Vector3(1, 1, 1))
	assert_almost_eq(_pool()._players3d[0].pitch_scale, 1.0, 0.0001, "零包抖动 0 → 音高原样")
	_pool()._players3d[0].stop()
	_push_rules({"audio_pitch_jitter": 0.1})
	for i in 20:
		_pool()._players3d[0].stop()
		Mc.clock.tick_count += 1
		Mc.audio.play(&"test.j", Vector3(1, 1, 1))
		var ps: float = _pool()._players3d[0].pitch_scale
		assert_true(ps >= 0.9 and ps <= 1.1, "抖动后的音高落在 ±10%%（实测 %f）" % ps)
	assert_almost_eq(float(_records(&"test.j").back().pitch), 1.0, 0.0001, "记录仍存请求音高")

func test_bgm_playlist_rotates_without_immediate_repeat() -> void:
	var a := _short()
	var b := _short()
	var c := _short()
	Mc.audio.register_sounds({&"music.day": [a, b, c]})
	Mc.audio.set_music(&"day")
	var pool = _pool()
	assert_eq(pool._bgm_state, &"playing", "零包首曲立即起播")
	assert_true(pool._bgm.stream == a or pool._bgm.stream == b or pool._bgm.stream == c,
		"首曲取自歌单")
	for i in 20:
		pool._bgm.stop()
		pool._on_bgm_finished(pool._bgm)
		assert_eq(pool._bgm_state, &"playing", "曲毕零间隔 → 立即下一首")
	var hist: Array = pool._bgm_history
	assert_eq(hist.size(), 16, "历史环写上限 16")
	var seen := {}
	for s_v: Variant in hist:
		seen[s_v] = true
	assert_eq(seen.size(), 3, "窗口内三首都轮到")
	for i in range(1, hist.size()):
		assert_false(hist[i] == hist[i - 1], "第 %d 首不与上一首相同" % i)

func test_bgm_gap_between_tracks() -> void:
	_push_rules({"audio_bgm_gap_min_ticks": 80, "audio_bgm_gap_max_ticks": 80})
	Mc.audio.register_sounds({&"music.night": [_short(), _short()]})
	Mc.audio.set_music(&"night")
	var pool = _pool()
	pool._bgm.stop()
	pool._on_bgm_finished(pool._bgm)
	assert_eq(pool._bgm_state, &"gap", "曲毕进入静默间隔")
	assert_eq(pool._current_mood, &"night", "间隔期 mood 保持")
	assert_ne(pool._bgm_gap_id, 0, "间隔已挂到时钟")
	var n0: int = pool._bgm_history.size()
	Mc.clock.tick_count += 79
	Mc.clock._run_due()
	assert_eq(pool._bgm_history.size(), n0, "差 1 tick 仍静默")
	Mc.clock.tick_count += 1
	Mc.clock._run_due()
	assert_eq(pool._bgm_history.size(), n0 + 1, "满 80 tick 起下一首")
	assert_eq(pool._bgm_state, &"playing", "间隔结束回到播放")

func test_bgm_first_track_delay() -> void:
	_push_rules({"audio_bgm_first_min_ticks": 16, "audio_bgm_first_max_ticks": 16})
	Mc.audio.register_sounds({&"music.day": [_short()]})
	Mc.audio.set_music(&"day")
	var pool = _pool()
	assert_eq(pool._current_mood, &"day", "mood 立即生效")
	assert_eq(pool._bgm_state, &"gap", "首曲前先等 16 tick")
	assert_false(pool._bgm.playing, "等待期不起播")
	Mc.audio.set_music(&"day")
	assert_eq(pool._bgm_history.size(), 0, "同 mood 重复请求不提前起播")
	Mc.clock.tick_count += 16
	Mc.clock._run_due()
	assert_eq(pool._bgm_state, &"playing", "到点起播")
	assert_eq(pool._bgm_history.size(), 1, "恰好起播 1 次")

func test_bgm_crossfade_on_mood_switch() -> void:
	_push_rules({"audio_bgm_crossfade_sec": 1.2, "audio_bgm_fade_in_sec": 0.5})
	var day := _long()
	var night := _long()
	Mc.audio.register_sounds({&"music.day": [day], &"music.night": [night]})
	Mc.audio.set_music(&"day")
	var pool = _pool()
	var first: AudioStreamPlayer = pool._bgm
	assert_true(first.playing, "日间曲在播")
	Mc.audio.set_music(&"night")
	assert_eq(pool._current_mood, &"night", "切 night 生效")
	assert_false(pool._bgm == first, "切歌换到另一条播放器（交叉淡化）")
	assert_eq(pool._bgm.stream, night, "新播放器载入夜间曲")
	assert_true(pool._bgm.playing, "新曲已起播")
	assert_eq(pool._bgm_spare, first, "旧曲播放器转入淡出位")
	assert_eq(pool._bgm_fades.size(), 1, "旧曲挂了一条淡出补间")
	if pool._bgm_fades.size() == 1:
		assert_eq((pool._bgm_fades[0] as Dictionary).p, first, "淡出的是旧曲播放器")
	assert_almost_eq(pool._bgm.volume_linear, 0.0, 0.0001, "新曲从 0 音量淡入")
	assert_not_null(pool._bgm_tween, "新曲挂了淡入补间")

func test_bgm_same_mood_no_restart_and_stop_cancels_gap() -> void:
	var a := _long()
	Mc.audio.register_sounds({&"music.day": [a]})
	Mc.audio.set_music(&"day")
	var pool = _pool()
	var first: AudioStreamPlayer = pool._bgm
	Mc.audio.set_music(&"day")
	assert_true(pool._bgm == first and first.playing, "同 mood 不换曲不重播")
	_push_rules({"audio_bgm_gap_min_ticks": 80, "audio_bgm_gap_max_ticks": 80})
	pool._bgm.stop()
	pool._on_bgm_finished(pool._bgm)
	assert_eq(pool._bgm_state, &"gap", "曲毕进入间隔")
	Mc.audio.stop_music(0)
	assert_eq(pool._bgm_gap_id, 0, "stop 撤回间隔计划")
	assert_eq(pool._current_mood, &"", "stop 清空 mood")
	assert_eq(pool._bgm_state, &"idle", "stop 回 idle")
	Mc.clock.tick_count += 200
	Mc.clock._run_due()
	assert_eq(pool._bgm_history.size(), 1, "撤回后时钟到点也不再起播")
	Mc.audio.set_music(&"none")
	assert_eq(pool._current_mood, &"", "none → 保持停止")

func test_bgm_fade_in_reaches_full_volume() -> void:
	_push_rules({"audio_bgm_fade_in_sec": 0.3})
	Mc.audio.register_sounds({&"music.day": [_long()]})
	Mc.audio.set_music(&"day")
	var pool = _pool()
	assert_almost_eq(pool._bgm.volume_linear, 0.0, 0.0001, "起播瞬间音量 0")
	for i in 40:
		await get_tree().physics_frame
	assert_almost_eq(pool._bgm.volume_linear, 1.0, 0.01, "淡入完成后到满音量")

func test_voice_ducks_music() -> void:
	_push_rules({"audio_duck_level": 0.15, "audio_duck_sec": 0.0, "audio_unduck_sec": 0.0})
	Mc.audio.register_sounds({&"music.day": [_long()], &"voice.line": _short()})
	Mc.audio.set_music(&"day")
	var pool = _pool()
	assert_almost_eq(pool._bgm.volume_linear, 1.0, 0.0001, "前置：音乐满音量")
	var done: Signal = Mc.audio.play_voice(&"line")
	assert_true(pool._duck_on, "语音起播即进入让路")
	assert_almost_eq(pool._bgm.volume_linear, 0.15, 0.0001, "音乐压到 duck_level")
	var st: String = await done
	assert_eq(st, "played", "语音播完")
	assert_false(pool._duck_on, "语音结束退出让路")
	assert_almost_eq(pool._bgm.volume_linear, 1.0, 0.0001, "音乐回升")

func test_voice_missing_does_not_duck() -> void:
	_push_rules({"audio_duck_level": 0.15})
	Mc.audio.register_sounds({&"music.day": [_long()]})
	Mc.audio.set_music(&"day")
	var st: String = await Mc.audio.play_voice(&"missing.line")
	assert_eq(st, "failed", "未注册语音 → failed")
	assert_false(_pool()._duck_on, "没有语音播报不让路")
	assert_almost_eq(_pool()._bgm.volume_linear, 1.0, 0.0001, "音乐音量不变")

func test_loop_channel() -> void:
	var rain := _long()
	Mc.audio.register_sounds({&"weather.rain": rain})
	var pool = _pool()
	pool._start_loop(&"weather.rain")
	assert_true(pool._loop.playing, "循环起播")
	assert_eq(pool._loop_event, &"weather.rain", "记录循环事件")
	assert_eq(rain.loop_mode, AudioStreamWAV.LOOP_FORWARD, "WAV 流被标成循环")
	assert_eq(rain.loop_end, _LONG_FRAMES, "循环终点 = 末帧")
	var lp: AudioStreamPlayer = pool._loop
	pool._start_loop(&"weather.rain")
	assert_true(pool._loop == lp and lp.playing, "同事件重复请求不重起")
	pool._stop_loop(0)
	assert_false(pool._loop.playing, "停循环")
	assert_eq(pool._loop_event, &"", "循环事件清空")
	pool._stop_loop(0)
	assert_false(pool._loop.playing, "重复停无害")

func test_weather_events_drive_rain_loop() -> void:
	Mc.audio.register_sounds({&"weather.rain": _long()})
	var pool = _pool()
	_Weather.current = &"rain"
	Mc.events.emit(&"weather_changed", [&"rain", false])
	assert_true(pool._loop.playing, "weather_changed rain → 雨声循环")
	_Weather.current = &"clear"
	Mc.events.emit(&"weather_changed", [&"clear", false])
	assert_eq(pool._loop_event, &"", "weather_changed clear → 循环标记清除")
	_Weather.current = &"thunder"
	Mc.events.emit(&"weather_changed", [&"thunder", true])
	assert_eq(pool._loop_event, &"weather.rain", "雷暴同样带雨声")
	Mc.events.emit(&"layer_changed", [&"overworld", &"nether"])
	assert_eq(pool._loop_event, &"", "离开主世界 → 停雨声")
	_Weather.current = &"clear"
	Mc.events.emit(&"layer_changed", [&"nether", &"overworld"])
	assert_eq(pool._loop_event, &"", "回主世界但天晴 → 不起雨声")

func test_door_toggle_and_place_sounds() -> void:
	Mc.audio.register_sounds({&"open.wood": _short(), &"close.wood": _short(),
		&"place.wood": _short(), &"dig.wood": _short()})
	var def := McBlockDef.new()
	def.id = &"test:door"
	def.sound_group = &"wood"
	def.properties = {&"open": [true, false]}
	var closed := McBlockState.new()
	closed.def_id = def.id
	closed.props = {&"open": false}
	closed._def = def
	var opened := McBlockState.new()
	opened.def_id = def.id
	opened.props = {&"open": true}
	opened._def = def
	Mc.events.emit(&"block_edited", [Vector3i(2, 3, 4), closed, opened, &"pack"])
	assert_eq(_records(&"open.wood").size(), 1, "open 翻真 → open.wood")
	assert_eq(_records(&"place.wood").size(), 0, "非 player_place 不播放置音")
	Mc.events.emit(&"block_edited", [Vector3i(2, 3, 4), opened, closed, &"pack"])
	assert_eq(_records(&"close.wood").size(), 1, "open 翻假 → close.wood")
	Mc.events.emit(&"block_edited", [Vector3i(2, 3, 4), null, opened, &"player_place"])
	assert_eq(_records(&"place.wood").size(), 1, "player_place → place.wood")
	assert_eq(_records(&"open.wood").size(), 1, "放置不触发开关音")

func test_attack_feedback_and_crit() -> void:
	Mc.audio.register_sounds({&"entity.player.attack": _short(),
		&"entity.player.attack_crit": _short(), &"entity.generic.hurt": _short()})
	var p := _player()
	var e := McEntity.new()
	add_child_autofree(e)
	e.global_position = Vector3(3, 1, 1)
	Mc.events.emit(&"entity_hurt", [e, 1.0, {"kind": &"attack", "attacker": p}])
	assert_eq(_records(&"entity.generic.hurt").size(), 1, "受击方 hurt")
	assert_eq(_records(&"entity.player.attack").size(), 1, "玩家出手命中 → attack")
	if _records(&"entity.player.attack").size() == 1:
		assert_eq((_records(&"entity.player.attack")[0] as Dictionary).at, p.global_position,
			"出手音定位在玩家")
	Mc.clock.tick_count += 10
	Mc.events.emit(&"entity_hurt", [e, 1.0, {"kind": &"attack", "attacker": p, "crit": true}])
	assert_eq(_records(&"entity.player.attack_crit").size(), 1, "暴击 → attack_crit")
	Mc.clock.tick_count += 10
	Mc.events.emit(&"entity_hurt", [e, 1.0, {"kind": &"fall"}])
	assert_eq(_records(&"entity.player.attack").size(), 1, "摔伤不播出手音")
	Mc.events.emit(&"entity_died", [e, &"attack"])
	assert_eq(_records(&"entity.generic.death").size(), 0, "未登记 death 条目 → 静默不报错")
	Mc.audio.register_sounds({&"entity.generic.death": _short()})
	Mc.clock.tick_count += 10
	Mc.events.emit(&"entity_died", [e, &"attack"])
	assert_eq(_records(&"entity.generic.death").size(), 1, "死亡 → generic.death")

func test_mob_ambient_director() -> void:
	_column()
	var def := McEntityDef.new()
	def.id = &"minecraft:zombie"
	def.category = &"hostile"
	Mc.entities._begin_pack(_FIXTURE_OWNER)
	Mc.entities.register(def)
	Mc.entities._end_pack()
	var p := _player()
	var ent := Mc.entities.spawn(&"minecraft:zombie", Vector3(3, 1, 1), {})
	assert_not_null(ent, "测试生物已生成")
	if ent == null:
		return
	Mc.audio.register_sounds({&"entity.zombie.ambient": _short()})
	_push_rules({"audio_ambient_scan_ticks": 1, "audio_ambient_min_ticks": 80,
		"audio_ambient_max_ticks": 200, "audio_ambient_radius": 16.0})
	await get_tree().physics_frame
	var links = Mc.audio._links
	links._on_tick(1)
	assert_true(ent.has_meta(&"audio_next"), "首扫只登记下次发声时刻")
	assert_eq(_records(&"entity.zombie.ambient").size(), 0, "首扫不齐叫")
	ent.set_meta(&"audio_next", Mc.clock.tick_count - 1)
	links._on_tick(1)
	var rec := _records(&"entity.zombie.ambient")
	assert_eq(rec.size(), 1, "到点叫一声")
	if rec.size() == 1:
		assert_eq((rec[0] as Dictionary).at, ent.global_position, "环境音定位在生物")
		assert_almost_eq(float((rec[0] as Dictionary).pitch), 1.0, 0.0001, "成体音高 1.0")
	assert_gt(int(ent.get_meta(&"audio_next", 0)), Mc.clock.tick_count + 79, "下次时刻重新随机")
	ent.data["baby"] = true
	links._on_tick(1)
	assert_eq(_records(&"entity.zombie.ambient").size(), 1, "未到点不叫")
	Mc.clock.tick_count += 2
	ent.set_meta(&"audio_next", 0)
	_push_rules({"audio_ambient_scan_ticks": 1, "audio_ambient_min_ticks": 80,
		"audio_ambient_max_ticks": 200, "audio_ambient_radius": 16.0, "audio_baby_pitch": 1.3})
	links._on_tick(1)
	var baby := _records(&"entity.zombie.ambient")
	assert_eq(baby.size(), 2, "幼年到点也叫")
	if baby.size() == 2:
		assert_almost_eq(float((baby[1] as Dictionary).pitch), 1.3, 0.0001, "幼年音高 1.3")

func test_birds_ambience_gate() -> void:
	_player()
	Mc.audio.register_sounds({&"ambience.birds": _short()})
	_push_rules({"audio_ambient_scan_ticks": 1, "audio_birds_chance": 1.0})
	Mc.clock.set_time_of_day(6000)
	var links = Mc.audio._links
	links._on_tick(1)
	assert_eq(_records(&"ambience.birds").size(), 1, "晴天白天可闻鸟鸣")
	Mc.clock.tick_count += 1
	_Weather.current = &"rain"
	links._on_tick(1)
	assert_eq(_records(&"ambience.birds").size(), 1, "下雨不鸟鸣")
	_Weather.current = &"clear"
	Mc.events.emit(&"phase_changed", [&"night", 18000])
	links._on_tick(1)
	assert_eq(_records(&"ambience.birds").size(), 1, "夜晚不鸟鸣")
	Mc.events.emit(&"phase_changed", [&"day", 6000])
	_push_rules({"audio_ambient_scan_ticks": 0, "audio_birds_chance": 1.0})
	links._on_tick(1)
	assert_eq(_records(&"ambience.birds").size(), 1, "零包扫描间隔 0 → 环境导演静默")

func test_music_mood_policy() -> void:
	assert_eq(_Music.mood_for(&"overworld", false, false), &"day", "主世界白天 day")
	assert_eq(_Music.mood_for(&"overworld", true, false), &"night", "主世界夜晚 night")
	assert_eq(_Music.mood_for(&"overworld", false, true), &"battle", "主世界遇险 battle")
	assert_eq(_Music.mood_for(&"nether", false, true), &"nether", "下界 nether 优先")
	assert_eq(_Music.mood_for(&"the_end", false, false), &"night", "末地 night")
	var phases := {"sunset_start": 12000, "night_start": 13000, "sunrise_start": 23000}
	assert_false(_Music.is_night(0, phases), "0 点是白天")
	assert_true(_Music.is_night(18000, phases), "午夜是夜晚")
	assert_true(_Music.is_night(22999, phases), "日出前仍是夜晚")
	assert_false(_Music.is_night(23000, phases), "日出起点转白天")
	assert_false(_Music.is_night(18000, {}), "零包无日相表 → 不判夜")

func test_footstep_cadence() -> void:
	Mc.audio.register_sounds({&"step.stone": _short()})
	_push_rules({"audio_step_distance": 1.0})
	var pa := _PlayerAudio.new()
	var st := _stone()
	pa.stepped(0.25, st, Vector3(1, 1, 1))
	pa.stepped(0.25, st, Vector3(1, 1, 1))
	assert_eq(_records(&"step.stone").size(), 0, "累计 0.5 格未到步距")
	pa.stepped(0.5, st, Vector3(1, 1, 1))
	assert_eq(_records(&"step.stone").size(), 1, "累计 1.0 格 → 第一步")
	pa.stepped(0.0, st, Vector3(1, 1, 1))
	assert_eq(_records(&"step.stone").size(), 1, "原地不动不出脚步")
	pa.stepped(0.5, st, Vector3(1, 1, 1))
	pa.stepped(0.25, st, Vector3(1, 1, 1))
	assert_eq(_records(&"step.stone").size(), 1, "再走 0.75 格未满")
	Mc.clock.tick_count += 2
	pa.stepped(0.25, st, Vector3(1, 1, 1))
	assert_eq(_records(&"step.stone").size(), 2, "累计满 1 格 → 第二步")
	var pa0 := _PlayerAudio.new()
	_push_rules({"audio_step_distance": 0})
	pa0.stepped(5.0, st, Vector3(1, 1, 1))
	assert_eq(_records(&"step.stone").size(), 2, "步距 0 → 不出脚步")

func test_swim_and_splash() -> void:
	Mc.audio.register_sounds({&"entity.player.swim": _short(), &"entity.player.splash": _short()})
	_push_rules({"audio_swim_distance": 1.5, "audio_splash_fall": 1.0})
	var pa := _PlayerAudio.new()
	pa.swam(1.0, Vector3(1, 1, 1))
	assert_eq(_records(&"entity.player.swim").size(), 0, "划水 1.0 格未到距")
	pa.swam(0.6, Vector3(1, 1, 1))
	assert_eq(_records(&"entity.player.swim").size(), 1, "累计 1.6 格 → 一次划水")
	pa.enter_water(Vector3(1, 1, 1), 0.5)
	assert_eq(_records(&"entity.player.splash").size(), 0, "下落 0.5 格入水不溅")
	pa.enter_water(Vector3(1, 1, 1), 1.5)
	assert_eq(_records(&"entity.player.splash").size(), 1, "下落 1.5 格入水 → 水花")

func test_mining_hit_cadence() -> void:
	Mc.audio.register_sounds({&"hit.stone": _short()})
	_push_rules({"audio_dig_hit_ticks": 4})
	var pa := _PlayerAudio.new()
	var st := _stone()
	pa.mine(st, 0, 30, Vector3i(1, 1, 1))
	assert_eq(_records(&"hit.stone").size(), 0, "elapsed 0 不敲")
	pa.mine(st, 1, 30, Vector3i(1, 1, 1))
	assert_eq(_records(&"hit.stone").size(), 1, "开敲第 1 tick 即敲击")
	pa.mine(st, 2, 30, Vector3i(1, 1, 1))
	pa.mine(st, 3, 30, Vector3i(1, 1, 1))
	assert_eq(_records(&"hit.stone").size(), 1, "2–3 tick 不重复")
	Mc.clock.tick_count += 10
	pa.mine(st, 5, 30, Vector3i(1, 1, 1))
	assert_eq(_records(&"hit.stone").size(), 2, "第 5 tick 再敲（每 4 tick）")
	assert_eq((_records(&"hit.stone").back() as Dictionary).at, Vector3(1.5, 1.5, 1.5), "敲击定位方块中心")
	pa.mine(st, 1, 4, Vector3i(1, 1, 1))
	pa.mine(st, 1, 2, Vector3i(1, 1, 1))
	assert_eq(_records(&"hit.stone").size(), 2, "瞬破方块（total ≤ 间隔）不敲")
	pa.mine(null, 1, 30, Vector3i(1, 1, 1))
	assert_eq(_records(&"hit.stone").size(), 2, "无方块不敲")

func test_eat_drink_and_action_sounds() -> void:
	Mc.audio.register_sounds({&"entity.generic.eat": _short(), &"entity.generic.drink": _short(),
		&"entity.player.burp": _short(), &"item.bow.draw": _short(),
		&"entity.arrow.shoot": _short(), &"item.shield.block": _short(),
		&"entity.player.hurt": _short(), &"entity.player.levelup": _short()})
	var pa := _PlayerAudio.new()
	var at := Vector3(1, 1, 1)
	pa.eat_bite(at, false)
	pa.eat_bite(at, true)
	assert_eq(_records(&"entity.generic.eat").size(), 1, "普通食物 → eat")
	assert_eq(_records(&"entity.generic.drink").size(), 1, "饮品 → drink")
	pa.eat_done(at, false)
	pa.eat_done(at, true)
	assert_eq(_records(&"entity.player.burp").size(), 1, "吃完打嗝，喝完不打嗝")
	pa.bow_draw(at)
	pa.bow_shoot(at)
	pa.shield_block(at)
	pa.hurt(at)
	pa.levelup(at)
	for ev: StringName in [&"item.bow.draw", &"entity.arrow.shoot", &"item.shield.block",
			&"entity.player.hurt", &"entity.player.levelup"]:
		assert_eq(_records(ev).size(), 1, "%s 各 1 次" % ev)

func test_screen_open_then_close_sound() -> void:
	_player()
	Mc.audio.register_sounds({&"ui.chest.open": _short(), &"ui.chest.close": _short()})
	var pa := _PlayerAudio.new()
	var node := Control.new()
	add_child(node)
	pa.screen_open(node, &"chest", Vector3i(4, 5, 6))
	assert_eq(_records(&"ui.chest.open").size(), 1, "开箱音")
	if _records(&"ui.chest.open").size() == 1:
		assert_eq((_records(&"ui.chest.open")[0] as Dictionary).at, Vector3(4.5, 5.5, 6.5),
			"开箱音定位在箱子")
	Mc.clock.tick_count += 10
	node.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame
	assert_eq(_records(&"ui.chest.close").size(), 1, "屏关（节点离树）→ 关箱音")

func test_screen_close_silent_without_player() -> void:
	Mc.audio.register_sounds({&"ui.chest.open": _short(), &"ui.chest.close": _short()})
	_player()
	var pa := _PlayerAudio.new()
	var node := Control.new()
	add_child(node)
	pa.screen_open(node, &"chest", Vector3i(4, 5, 6))
	Mc.game.player = null
	node.queue_free()
	await get_tree().process_frame
	await get_tree().process_frame
	assert_eq(_records(&"ui.chest.open").size(), 1, "开箱音已出")
	assert_eq(_records(&"ui.chest.close").size(), 0, "世界已收（无玩家）不补关箱音")

func test_hud_button_click_sound() -> void:
	Mc.audio.register_sounds({&"ui.click": _short()})
	var screen := Control.new()
	var btn := Button.new()
	screen.add_child(btn)
	Mc.hud.open(screen)
	var late_box := VBoxContainer.new()
	screen.add_child(late_box)
	var late_btn := Button.new()
	late_box.add_child(late_btn)
	btn.pressed.emit()
	assert_eq(_records(&"ui.click").size(), 1, "开屏时已有的按钮按下 → ui.click")
	Mc.clock.tick_count += 10
	late_btn.pressed.emit()
	assert_eq(_records(&"ui.click").size(), 2, "开屏后才加入的按钮按下 → ui.click")
	Mc.hud.close(screen)
	await get_tree().process_frame
	await get_tree().process_frame
