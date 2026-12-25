extends GutTest

func after_each() -> void:
	_clear_all()
	Mc.hud._close_all()
	AudioServer.set_bus_mute(0, false)
	Mc.audio.set_volume(&"master", 1)
	for err in get_errors():
		err.handled = true

func _clear_all() -> void:
	Mc.audio.stop_music(0)
	var pool = Mc.audio._pool
	pool._sounds.clear()
	pool._owners.clear()
	pool._prev.clear()
	pool._variant_pos.clear()
	pool._last_play.clear()
	pool._recent_plays.clear()
	pool._prewarmed.clear()

func _wav(frames: int) -> AudioStreamWAV:
	var s := AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = 22050
	s.stereo = false
	var bytes := PackedByteArray()
	bytes.resize(frames * 2)
	s.data = bytes
	return s

func _stone_state() -> McBlockState:
	var def := McBlockDef.new()
	def.sound_group = &"stone"
	var st := McBlockState.new()
	st.def_id = &"test:stone"
	st._def = def
	return st

func _records(event: StringName) -> Array:
	var out: Array = []
	for r: Dictionary in Mc.audio._pool._recent_plays:
		if r.event == event:
			out.append(r)
	return out

func _pool_total() -> int:
	var pool = Mc.audio._pool
	return pool._players2d.size() + pool._players3d.size()

func test_register_and_2d_3d_play() -> void:
	Mc.audio.register_sounds({&"test.ui": _wav(64), &"test.hit": _wav(64)})
	Mc.audio.play(&"test.ui")
	Mc.audio.play(&"test.hit", Vector3(1, 2, 3), 1.5)
	var ui := _records(&"test.ui")
	var hit := _records(&"test.hit")
	assert_eq(ui.size(), 1, "2D 播放记录 1 条")
	assert_eq(hit.size(), 1, "3D 播放记录 1 条")
	if ui.size() == 1:
		assert_false(ui[0].is_3d, "Vector3.INF → 2D")
		assert_almost_eq(float(ui[0].pitch), 1.0, 0.001, "缺省音高 1.0")
	if hit.size() == 1:
		assert_true(hit[0].is_3d, "有限坐标 → 3D")
		assert_eq(hit[0].at, Vector3(1, 2, 3), "3D 坐标透传")
		assert_almost_eq(float(hit[0].pitch), 1.5, 0.001, "音高透传")

func test_variant_rotation() -> void:
	var a := _wav(64)
	var b := _wav(96)
	Mc.audio.register_sounds({&"test.var": [a, b]})
	Mc.audio.play(&"test.var")
	Mc.clock.tick_count += 2
	Mc.audio.play(&"test.var")
	var rec := _records(&"test.var")
	assert_eq(rec.size(), 2, "错开冷却两次均记录")
	assert_eq(rec[0].stream, a, "首次选变体一")
	assert_eq(rec[1].stream, b, "次回选变体二")
	assert_eq(int(Mc.audio._pool._variant_pos[&"test.var"]), 2, "轮换指针推进 2")

func test_cooldown_dedup() -> void:
	Mc.audio.register_sounds({&"test.cd": _wav(64)})
	var t0 := Mc.clock.tick_count
	Mc.audio.play(&"test.cd")
	Mc.audio.play(&"test.cd")
	assert_eq(_records(&"test.cd").size(), 1, "同 tick 二连播只记录 1 次")
	Mc.clock.tick_count = t0 + 2
	Mc.audio.play(&"test.cd")
	assert_eq(_records(&"test.cd").size(), 2, "推进 tick ≥ 冷却后可再播")

func test_polyphony_cap() -> void:
	for i in 20:
		Mc.audio.register_sounds({StringName("test.poly_%02d" % i): _wav(64)})
	for i in 20:
		Mc.audio.play(StringName("test.poly_%02d" % i))
	assert_true(_pool_total() <= 16, "池节点总数 ≤ 桌面上限 16（实测 %d）" % _pool_total())
	assert_eq(Mc.audio._pool._recent_plays.size(), 16, "播放记录环写上限 16")

func test_bgm_switch_and_stop() -> void:
	var day := _wav(256)
	var night := _wav(256)
	Mc.audio.register_sounds({&"music.day": day, &"music.night": night})
	Mc.audio.set_music(&"day")
	assert_eq(Mc.audio._pool._current_mood, &"day", "set_music day → current_mood")
	Mc.audio.set_music(&"day")
	assert_eq(Mc.audio._pool._current_mood, &"day", "同 mood 不重播")
	Mc.audio.set_music(&"night")
	assert_eq(Mc.audio._pool._current_mood, &"night", "切 night 生效")
	Mc.audio.stop_music(0)
	assert_eq(Mc.audio._pool._current_mood, &"", "stop_music 清空 mood")
	assert_false(Mc.audio._pool._bgm.playing, "BGM 已停")
	Mc.audio.set_music(&"none")
	assert_eq(Mc.audio._pool._current_mood, &"", "none → 保持停止")

func test_voice_contract() -> void:
	var st1: String = await Mc.audio.play_voice(&"missing.line")
	assert_eq(st1, "failed", "未注册语音 → failed 不挂死")
	Mc.audio.register_sounds({&"ok.line": _wav(128)})
	var st2: String = await Mc.audio.play_voice(&"ok.line")
	assert_eq(st2, "played", "已注册语音 → played")
	Mc.audio.register_sounds({&"voice.hi": _wav(128)})
	var st3: String = await Mc.audio.play_voice(&"hi")
	assert_eq(st3, "played", "voice. 前缀别名命中")

func test_event_auto_dispatch() -> void:
	Mc.audio.register_sounds({
		&"dig.stone": _wav(64),
		&"place.stone": _wav(64),
		&"entity.generic.explode": _wav(64),
		&"entity.generic.hurt": _wav(64),
		&"entity.generic.death": _wav(64),
		&"entity.item.pickup": _wav(64),
		&"entity.item.break": _wav(64),
		&"entity.player.death": _wav(64),
	})
	var st := _stone_state()
	var e := McEntity.new()
	add_child(e)
	e.position = Vector3(3, 4, 5)
	Mc.events.emit(&"block_broken", [Vector3i(2, 3, 4), st, null])
	Mc.events.emit(&"block_edited", [Vector3i(5, 6, 7), null, st, &"player_place"])
	Mc.events.emit(&"block_edited", [Vector3i(5, 6, 7), null, st, &"pack"])
	Mc.events.emit(&"explosion", [Vector3(1, 1, 1), 4.0])
	Mc.events.emit(&"entity_hurt", [e, 5.0, {}])
	Mc.events.emit(&"entity_died", [e, &"attack"])
	Mc.events.emit(&"item_picked_up", [e, McStack.new()])
	Mc.events.emit(&"item_broke", [e, &"test:item"])
	var p := McPlayer.new()
	add_child(p)
	p.position = Vector3(6, 7, 8)
	Mc.events.emit(&"player_died", [p])
	var dig := _records(&"dig.stone")
	assert_eq(dig.size(), 1, "block_broken → dig.stone 1 次")
	if dig.size() == 1:
		assert_true(dig[0].is_3d, "挖掘音效 3D 定位")
		assert_eq(dig[0].at, Vector3(2.5, 3.5, 4.5), "挖掘位置 = 方块中心")
	var place := _records(&"place.stone")
	assert_eq(place.size(), 1, "仅 player_place 发 place.stone")
	if place.size() == 1:
		assert_eq(place[0].at, Vector3(5.5, 6.5, 7.5), "放置位置 = 方块中心")
	var boom := _records(&"entity.generic.explode")
	assert_eq(boom.size(), 1, "explosion → 爆炸音效")
	if boom.size() == 1:
		assert_eq(boom[0].at, Vector3(1, 1, 1), "爆炸位置 = 爆心")
	assert_eq(_records(&"entity.generic.hurt").size(), 1, "entity_hurt → hurt 音效")
	assert_eq(_records(&"entity.generic.death").size(), 1, "entity_died → death 音效")
	assert_eq(_records(&"entity.item.pickup").size(), 1, "item_picked_up → pickup 音效")
	assert_eq(_records(&"entity.item.break").size(), 1, "item_broke → break 音效")
	var death := _records(&"entity.player.death")
	assert_eq(death.size(), 1, "player_died → death 音效")
	if death.size() == 1:
		assert_eq(death[0].at, Vector3(6, 7, 8), "玩家死亡位置 = 玩家坐标")
	Mc.events.emit(&"player_respawned", [p])
	assert_eq(Mc.hud._stack.size(), 0, "respawned → 死亡屏自动关闭")
	e.free()
	p.free()

func test_pack_lifecycle_rollback() -> void:
	var a := _wav(64)
	var b := _wav(96)
	Mc.audio._begin_pack(&"pack_a")
	Mc.audio.register_sounds({&"test.roll": a})
	Mc.audio._end_pack()
	assert_eq(Mc.audio._pool._owners[&"test.roll"], &"pack_a", "归属 pack_a")
	Mc.audio._begin_pack(&"pack_b")
	Mc.audio.register_sounds({&"test.roll": b})
	Mc.audio._end_pack()
	assert_eq(Mc.audio._pool._sounds[&"test.roll"], b, "后包覆盖同名条目")
	Mc.audio._rollback(&"pack_b")
	assert_eq(Mc.audio._pool._sounds[&"test.roll"], a, "卸 pack_b 恢复 pack_a")
	Mc.audio._rollback(&"pack_a")
	assert_false(Mc.audio._pool._sounds.has(&"test.roll"), "卸 pack_a 后摘除")
	assert_false(Mc.audio._pool._owners.has(&"test.roll"), "归属表同步摘除")
	Mc.audio.register_sounds({&"test.free": a})
	assert_eq(Mc.audio._pool._owners[&"test.free"], &"", "无包直注归属空串")
	Mc.audio._rollback(&"pack_a")
	assert_true(Mc.audio._pool._sounds.has(&"test.free"), "空归属不随包回滚")

func test_set_volume_bus_and_mute() -> void:
	Mc.audio.set_volume(&"master", 0.5)
	assert_almost_eq(AudioServer.get_bus_volume_db(0), linear_to_db(0.5), 0.1,
		"master 0.5 → bus0 dB ≈ linear_to_db(0.5)")
	assert_false(AudioServer.is_bus_mute(0), "0.5 → 不静音")
	Mc.audio.set_volume(&"master", 0)
	assert_true(AudioServer.is_bus_mute(0), "0 → bus0 静音")
	Mc.audio.set_volume(&"no_such_bus", 0.5)
	assert_almost_eq(AudioServer.get_bus_volume_db(0), linear_to_db(0.5), 0.1,
		"未知总线回落 Master")
	assert_false(AudioServer.is_bus_mute(0), "回落写入解除静音")

func test_pool_leaving_tree_stops_every_player() -> void:
	var pool = preload("res://mc_engine/internal/audio_pool.gd").new()
	add_child_autofree(pool)
	var flat := AudioStreamPlayer.new()
	var spatial := AudioStreamPlayer3D.new()
	pool.add_child(flat)
	pool.add_child(spatial)
	flat.stream = _wav(22050)
	spatial.stream = _wav(22050)
	flat.play()
	spatial.play()
	assert_true(flat.playing and spatial.playing, "前置：两个播放器在播")
	remove_child(pool)
	assert_false(flat.playing, "音频池离树后 2D 播放器停了")
	assert_false(spatial.playing, "音频池离树后 3D 播放器停了")
	assert_true(flat.stream == null and spatial.stream == null, "离树后播放器不再引用音频流")
