extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Music := preload("res://packs/vanilla/music_director.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const VANILLA := "res://packs/vanilla"
const FAST_TPS := 240

const _MATERIALS: Array[String] = ["stone", "deepslate", "nether", "wood", "bamboo", "grass",
	"gravel", "sand", "snow", "glass", "metal", "anvil", "slime", "honey", "wool"]

const _MOOD_SIZES: Dictionary = {"day": 4, "night": 1, "calm": 2, "battle": 2, "nether": 1}

var _mood_at_start: StringName = &""

func before_all() -> void:
	_WorldReset.reset_all(self)
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	Mc.hooks.set_hook(&"can_spawn", func(_def: McEntityDef, _pos: Vector3, _ctx: Dictionary) -> bool:
		return false)
	Mc.clock.set_time_of_day(6000)
	assert_true(await Mc.game.start_world({"seed": 11, "view_radius": 2, "ready_radius": 1}),
		"进入世界")
	await get_tree().process_frame
	_clear_hostiles()
	_mood_at_start = Mc.audio._pool._current_mood

func after_all() -> void:
	if Mc.game.player != null:
		await Mc.game.end_world(false)
	Engine.physics_ticks_per_second = 60
	_WorldReset.reset_all(self)

func before_each() -> void:
	var pool = Mc.audio._pool
	pool._recent_plays.clear()
	pool._last_play.clear()
	for act: StringName in [&"mc_forward", &"mc_use", &"mc_attack"]:
		Input.action_release(act)
	_clear_hostiles()
	if Mc.game.player != null:
		_look(0)
	await get_tree().process_frame

func after_each() -> void:
	for act: StringName in [&"mc_forward", &"mc_use", &"mc_attack"]:
		Input.action_release(act)
	Mc.hud._close_all()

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

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().process_frame

func _vanilla_subscribes(event: StringName) -> bool:
	var entry: Variant = Mc.packs._entries.get(&"vanilla")
	for s: Dictionary in Mc.events._subs.get(event, []):
		if (s.handler as Callable).get_object() == entry:
			return true
	return false

func _look(pitch: float) -> void:
	var p: McPlayer = Mc.game.player
	p.set("_cam_pitch", pitch)
	var cam: Camera3D = p.get("_camera")
	cam.rotation.x = pitch

func test_manifest_sounds_registered() -> void:
	var pool = Mc.audio._pool
	for ev: StringName in [&"music.calm", &"music.day", &"music.night", &"music.nether",
			&"music.battle", &"entity.player.splash", &"entity.player.swim",
			&"entity.player.attack", &"entity.player.attack_crit", &"entity.player.hurt",
			&"entity.player.death", &"entity.player.burp", &"entity.player.levelup",
			&"item.bow.draw", &"entity.arrow.shoot", &"item.shield.block",
			&"entity.generic.eat", &"entity.generic.drink", &"entity.generic.hurt",
			&"entity.generic.death", &"entity.generic.explode", &"entity.item.pickup",
			&"entity.item.break", &"entity.experience_orb.pickup", &"open.wood", &"close.wood",
			&"open.metal", &"close.metal", &"ui.chest.open", &"ui.chest.close",
			&"ui.generic.open", &"ui.generic.close", &"ui.click", &"ui.advancement",
			&"weather.rain", &"weather.thunder", &"ambience.birds", &"ambience.village",
			&"entity.zombie.ambient", &"entity.cow.ambient", &"entity.sheep.ambient",
			&"entity.zombie.hurt", &"entity.creeper.death"]:
		assert_true(pool._sounds.has(ev), "sounds.json 已登记 %s" % ev)
	for g: String in _MATERIALS:
		for kind: String in ["step", "dig", "place", "hit"]:
			var ev := StringName(kind + "." + g)
			assert_true(pool._sounds.has(ev), "材质 %s 缺 %s" % [g, kind])
	for id: StringName in Mc.blocks._defs.keys():
		var def: McBlockDef = Mc.blocks.get_def(id)
		if def == null or def.is_fluid:
			continue
		assert_true(_MATERIALS.has(String(def.sound_group)), "%s 的 sound_group「%s」有对应音效族" %
			[id, def.sound_group])
	var day: Variant = pool._sounds.get(&"music.day")
	assert_true(day is Array and (day as Array).size() == 4, "music.day 歌单 4 首")
	for mood: StringName in [&"day", &"night", &"calm", &"battle", &"nether"]:
		assert_eq(pool._playlist_for(mood).size(), _MOOD_SIZES[String(mood)],
			"情绪 %s 归一成对应首数的歌单" % mood)
	assert_eq(pool._playlist_for(&"cave").size(), 0, "未提供的情绪歌单为空")
	assert_eq(pool._owners.get(&"music.day", &""), &"vanilla", "音轨归属 vanilla 包")

func test_bgm_autoplays_on_world_enter() -> void:
	var pool = Mc.audio._pool
	assert_eq(_mood_at_start, &"day", "进世界即 set_music(day)（正午前为 day）")
	Mc.audio.set_music(&"day")
	Mc.clock.tick_count += 40
	Mc.clock._run_due()
	assert_eq(pool._bgm_state, &"playing", "首曲延迟到点起播")
	var playlist: Array = pool._sounds.get(&"music.day")
	assert_true(playlist.has(pool._bgm.stream), "播的是 music.day 歌单内的曲子")
	assert_true(pool._bgm.stream is AudioStreamOggVorbis, "BGM 为 Ogg Vorbis 流")
	assert_gt((pool._bgm.stream as AudioStream).get_length(), 20.0, "BGM 时长 > 20 s")
	assert_eq(pool._bgm.bus, &"music", "BGM 走 music 总线")
	assert_eq(AudioServer.get_bus_index(String(pool._bgm.bus)), AudioServer.get_bus_index("music"),
		"music 总线在音频服务器上存在")

func test_bgm_follows_day_night_switch() -> void:
	var pool = Mc.audio._pool
	Mc.audio.set_music(&"day")
	Mc.clock.set_time_of_day(18000)
	assert_eq(pool._current_mood, &"night", "入夜 → set_music(night)")
	Mc.clock.set_time_of_day(6000)
	assert_eq(pool._current_mood, &"day", "回白天 → set_music(day)")
	Mc.clock.set_time_of_day(12500)
	assert_eq(pool._current_mood, &"day", "日落仍算 day（歌单续播不切）")
	assert_eq(_Music.mood_for(&"nether", false, false), &"nether", "下界 → nether 情绪")
	assert_eq(_Music.mood_for(&"the_end", false, false), &"night", "末地 → night 情绪")
	assert_true(_vanilla_subscribes(&"layer_changed"), "vanilla 订阅 layer_changed（切维度切歌）")
	assert_true(_vanilla_subscribes(&"phase_changed"), "vanilla 订阅 phase_changed（昼夜切歌）")
	assert_true(_vanilla_subscribes(&"world_started"), "vanilla 订阅 world_started（进世界起播）")
	assert_true(_vanilla_subscribes(&"world_ended"), "vanilla 订阅 world_ended（退世界停播）")

func test_footsteps_while_walking() -> void:
	var p: McPlayer = Mc.game.player
	Input.action_press(&"mc_forward")
	await _ticks(40)
	Input.action_release(&"mc_forward")
	var steps := _records_prefix("step.")
	assert_gt(steps.size(), 0, "走路出脚步声")
	var ok := false
	for r: Dictionary in steps:
		ok = ok or _MATERIALS.has(String(r.event).get_slice(".", 1))
	assert_true(ok, "脚步事件按材质命名（%s）" % (String(steps[0].event) if steps.size() > 0 else ""))

func test_mining_hit_sound() -> void:
	var p: McPlayer = Mc.game.player
	_look(-PI / 2)
	Input.action_press(&"mc_attack")
	await _ticks(8)
	Input.action_release(&"mc_attack")
	assert_gt(_records_prefix("hit.").size(), 0, "持续挖掘出敲击音")

func test_eat_bites_and_burp() -> void:
	var p: McPlayer = Mc.game.player
	var eat_ticks := int(_Rule.value(&"eat_ticks"))
	p.hunger = 10
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:apple", 2))
	Input.action_press(&"mc_use")
	await _ticks(eat_ticks + 12)
	Input.action_release(&"mc_use")
	var diag := _diag(p) + " eat_left=%d" % int(p.get("_eat_left"))
	assert_gt(_records(&"entity.generic.eat").size(), 3, "进食过程多口咬嚼 " + diag)
	assert_eq(int(p.inventory.get_slot(0).count), 1, "苹果消耗 1 个（eat_ticks=%d 刻内吃完）" % eat_ticks + " " + diag)
	assert_eq(_records(&"entity.player.burp").size(), 1, "吃完一声饱嗝 " + diag)

func test_drink_sound_for_drinkable() -> void:
	var p: McPlayer = Mc.game.player
	var eat_ticks := int(_Rule.value(&"eat_ticks"))
	p.hunger = 10
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:honey_bottle", 2))
	Input.action_press(&"mc_use")
	await _ticks(eat_ticks + 12)
	Input.action_release(&"mc_use")
	assert_gt(_records(&"entity.generic.drink").size(), 0, "饮品 → drink")
	assert_eq(int(p.inventory.get_slot(0).count), 1, "喝完消耗 1 个（确实喝完了）")
	assert_eq(_records(&"entity.player.burp").size(), 0, "喝完不打嗝")

func _flood_feet() -> Dictionary:
	var base := _Topology.floor_pos(Mc.game.player.global_position)
	var before: Dictionary = {}
	for dy: int in [0, 1]:
		var cell := base + Vector3i(0, dy, 0)
		before[cell] = Mc.world.get_block(cell)
		assert_true(Mc.world.edit(cell, Mc.blocks.state(&"minecraft:water"), &"pack"), "落水格放水 %s" % cell)
	return before

func _drain(before: Dictionary) -> void:
	for cell_v: Variant in before:
		var cell := cell_v as Vector3i
		assert_true(Mc.world.edit(cell, before[cell_v] as McBlockState, &"pack"), "落水格还原 %s" % cell)
	Mc.game.player._update_fluid_state()

func test_splash_on_entering_water() -> void:
	var p: McPlayer = Mc.game.player
	p.set("_fall", 3.0)
	var before := _flood_feet()
	p._update_fluid_state()
	assert_true(bool(p.get("_in_water")), "判定入水")
	assert_eq(_records(&"entity.player.splash").size(), 1, "入水水花")
	_drain(before)
	assert_false(bool(p.get("_in_water")), "离水")

func test_no_splash_for_shallow_entry() -> void:
	var p: McPlayer = Mc.game.player
	p.set("_fall", 0.2)
	var before := _flood_feet()
	p._update_fluid_state()
	assert_true(bool(p.get("_in_water")), "判定入水")
	assert_eq(_records(&"entity.player.splash").size(), 0, "缓步入水不溅")
	_drain(before)

func test_bow_draw_and_shoot() -> void:
	var p: McPlayer = Mc.game.player
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:bow", 1))
	p.inventory.set_slot(1, Mc.items.stack(&"minecraft:arrow", 4))
	Input.action_press(&"mc_use")
	await _ticks(8)
	assert_eq(_records(&"item.bow.draw").size(), 1, "拉弓")
	Input.action_release(&"mc_use")
	await _ticks(2)
	assert_eq(_records(&"entity.arrow.shoot").size(), 1, "放箭")

func test_shield_block_and_hurt() -> void:
	var p: McPlayer = Mc.game.player
	p.inventory.set_slot(40, Mc.items.stack(&"minecraft:shield", 1))
	var ahead: Vector3 = Basis(Vector3.UP, p.rotation.y) * Vector3(0, 0, -2)
	var mob := Mc.entities.spawn(&"minecraft:cow", p.global_position + ahead, {})
	assert_not_null(mob, "面前刷一头牛")
	if mob == null:
		return
	Input.action_press(&"mc_use")
	await _ticks(1)
	var dealt := p.damage(3.0, {"kind": &"attack", "attacker": mob})
	assert_false(dealt, "举盾挡下")
	assert_eq(_records(&"item.shield.block").size(), 1, "盾挡音")
	Input.action_release(&"mc_use")
	mob.despawn(false)
	assert_true(p.damage(2.0, {"kind": &"fall"}), "摔伤生效")
	assert_eq(_records(&"entity.player.hurt").size(), 1, "玩家受击音")

func test_chest_open_and_close() -> void:
	var p: McPlayer = Mc.game.player
	_look(0.0)
	var eye := _Topology.floor_pos(p.eye_pos())
	var facing: Vector3 = Basis(Vector3.UP, p.rotation.y) * Vector3(0, 0, -1)
	var chest := eye + Vector3i(int(roundf(facing.x)), 0, int(roundf(facing.z)))
	var before := Mc.world.get_block(chest)
	Mc.world.edit(chest, Mc.blocks.state(&"minecraft:chest"), &"pack")
	var hit := p.look_target()
	assert_true(p._try_use(hit), "对箱子按使用")
	assert_eq(_records(&"ui.chest.open").size(), 1, "开箱音")
	assert_eq(Mc.hud._stack.size(), 1, "箱子界面已开")
	if not Mc.hud._stack.is_empty():
		Mc.hud.close(Mc.hud._stack.back())
	await get_tree().process_frame
	await get_tree().process_frame
	assert_eq(_records(&"ui.chest.close").size(), 1, "关箱音")
	Mc.world.edit(chest, before, &"pack")

func test_menu_button_click_sound() -> void:
	var screen: Control = Mc.hud._open_screen(&"pause", Mc.game.player)
	await get_tree().process_frame
	assert_not_null(screen, "暂停页已开")
	if screen == null:
		return
	(screen.get_node("PanelPause/BtnSettings") as BaseButton).pressed.emit()
	assert_eq(_records(&"ui.click").size(), 1, "菜单按钮按下 → ui.click")

func _clear_hostiles() -> void:
	for e: McEntity in Mc.entities.all():
		if is_instance_valid(e) and e.def != null and e.def.category != &"passive":
			e.despawn(false)

func _diag(p: McPlayer) -> String:
	return "eat_ticks=%d blocked=%s paused=%s tps=%d slot=%d mode=%s dead=%s hp=%.1f pos=%s" % [
		int(_Rule.value(&"eat_ticks")), Mc.input.get("_blocked"), Mc.game.is_paused(),
		Engine.physics_ticks_per_second, p.selected_slot, p.get("_game_mode"), p.get("_dead"),
		float(p.health), str(p.global_position)]

func test_attack_hit_sounds() -> void:
	var p: McPlayer = Mc.game.player
	var ahead: Vector3 = Basis(Vector3.UP, p.rotation.y) * Vector3(0, 0, -2)
	var mob := Mc.entities.spawn(&"minecraft:cow", p.global_position + ahead, {})
	assert_not_null(mob, "面前刷一头牛")
	if mob == null:
		return
	_look(-0.25)
	var aimed := false
	for i in 8:
		await get_tree().physics_frame
		var aim := p.look_target()
		if aim != null and aim.hit_kind == &"entity" and aim.entity == mob:
			aimed = true
			break
	assert_true(aimed, "准星指向牛")
	var attempts := 0
	while _records(&"entity.player.attack").is_empty() and attempts < 3:
		while int(p.get("_f")) == -1:
			await get_tree().physics_frame
		Input.action_press(&"mc_attack")
		await _ticks(2)
		Input.action_release(&"mc_attack")
		attempts += 1
	var diag := _diag(p) + " attempts=%d" % attempts + \
		" mob_pos=%s mob_hp=%.1f" % [str(mob.global_position), float(mob.health)]
	assert_eq(_records(&"entity.player.attack").size(), 1, "命中 → 出手音 " + diag)
	assert_gt(_records(&"entity.cow.hurt").size(), 0, "牛受击音 " + diag)
	mob.despawn(false)

func test_weather_rain_loop_and_thunder() -> void:
	var pool = Mc.audio._pool
	Mc.events.emit(&"mc:set_weather", [&"rain"])
	assert_eq(pool._loop_event, &"weather.rain", "下雨 → 雨声循环")
	assert_true(pool._loop.playing, "循环通道在播")
	var rain: AudioStream = pool._loop.stream
	assert_true(rain is AudioStreamOggVorbis and rain.loop, "雨声为已标循环的 Ogg 流")
	assert_gt(rain.get_length(), 5.0, "雨声素材成段（> 5 s）")
	Mc.events.emit(&"mc:set_weather", [&"thunder"])
	assert_eq(pool._loop_event, &"weather.rain", "雷暴同样带雨声")
	var weather = Mc.world._weather
	var far := _Topology.floor_pos(Mc.game.player.global_position) + Vector3i(6, 0, 0)
	var cell: Variant = weather._top_air_cell(far)
	assert_not_null(cell, "落雷点")
	if cell != null:
		weather._strike_at(cell as Vector3i)
		assert_eq(_records(&"weather.thunder").size(), 1, "落雷 → 雷声")
	Mc.events.emit(&"mc:set_weather", [&"clear"])
	assert_eq(pool._loop_event, &"", "天晴 → 雨声循环停")

func test_mob_ambient_with_pack_sounds() -> void:
	var p: McPlayer = Mc.game.player
	var ahead: Vector3 = Basis(Vector3.UP, p.rotation.y) * Vector3(0, 0, -2)
	var mob := Mc.entities.spawn(&"minecraft:cow", p.global_position + ahead, {})
	assert_not_null(mob, "近处刷一头牛")
	if mob == null:
		return
	var scan := int(_Rule.value(&"audio_ambient_scan_ticks"))
	assert_gt(scan, 0, "环境音扫描间隔为正")
	for i in range(scan):
		Mc.audio._links._on_tick(1)
	assert_true(mob.has_meta(&"audio_next"), "首扫登记下次发声时刻")
	mob.set_meta(&"audio_next", Mc.clock.tick_count - 1)
	for i in range(scan):
		Mc.audio._links._on_tick(1)
	var at: Vector3 = mob.global_position
	var mine := _records(&"entity.cow.ambient").filter(func(r: Variant) -> bool:
		return ((r as Dictionary).at as Vector3).is_equal_approx(at))
	assert_eq(mine.size(), 1, "到点在这头牛的位置哞一声")
	mob.despawn(false)

func _flood_pool(half: int) -> Dictionary:
	var base := _Topology.floor_pos(Mc.game.player.global_position + Vector3(0, 0.1, 0))
	var water := Mc.blocks.state(&"minecraft:water")
	var before: Dictionary = {}
	for dx in range(-half, half + 1):
		for dz in range(-half, half + 1):
			var cell := base + Vector3i(dx, 0, dz)
			before[cell] = Mc.world.get_block(cell)
			Mc.world.edit(cell, water, &"pack")
	return before

func test_swim_strokes_while_moving() -> void:
	var p: McPlayer = Mc.game.player
	var before := _flood_pool(6)
	p._update_fluid_state()
	assert_true(bool(p.get("_in_water")), "腿没入 → 判定在水中")
	p._audio._swim_acc = 0.0
	var waited := -1
	for i in 600:
		if not _lane_blocked(p):
			waited = i
			break
		await get_tree().physics_frame
	assert_gt(waited, -1, "换水后的碰撞体已跟上（前方 2.5 格不再阻挡）")
	var start := p.global_position
	var need := float(_Rule.value(&"audio_swim_distance")) + 0.1
	Input.action_press(&"mc_forward")
	var target := Mc.clock.tick_count + 120
	var wait_ticks := 0
	while Mc.clock.tick_count < target and _moved(p, start) < need:
		await get_tree().physics_frame
		wait_ticks += 1
	Input.action_release(&"mc_forward")
	_drain(before)
	var diag := "等碰撞体 %d 步、走了 %d 步 %.2f 格，swim_acc=%.2f" % [waited, wait_ticks, _moved(p, start),
		float(p._audio._swim_acc)]
	print("AUDIO_SWIM|" + diag + " strokes=%d" % _records(&"entity.player.swim").size())
	assert_gt(_records(&"entity.player.swim").size(), 0, "水中移动出划水声（" + diag + "）")
	assert_eq(_records_prefix("step.").size(), 0, "在水里不出脚步声（" + diag + "）")

func _moved(p: McPlayer, start: Vector3) -> float:
	var now := p.global_position
	return Vector2(now.x, now.z).distance_to(Vector2(start.x, start.z))

func _lane_blocked(p: McPlayer) -> bool:
	for d: float in [0.0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4]:
		if p.test_move(p.global_transform.translated(Vector3(0, 0.02, -d)), Vector3(0, 0, -0.1)):
			return true
	return false

