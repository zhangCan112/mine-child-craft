extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const ZERO_DEFAULTS := {
	&"exhaustion": {},
	&"exhaustion_threshold": 0,
	&"natural_regeneration": false,
	&"regen_hunger_min": 0,
	&"regen_ticks": 0,
	&"regen_fast_ticks": 0,
	&"regen_fast_cap": 1.0,
	&"starve_damage_interval_ticks": 0,
	&"starve_min_health": 0,
	&"sprint_hunger_min": 0,
	&"invulnerable_ticks": 0,
	&"eat_ticks": 0,
	&"eat_slow_mult": 1.0,
	&"drown_damage_ticks": 0,
	&"drown_damage": 0.0,
	&"death_xp_per_level": 0,
	&"death_xp_cap": 0,
	&"respawn_saturation": 0.0,
	&"keep_inventory": false,
	&"water_drag": 1.0,
	&"water_sprint_drag": 1.0,
	&"water_gravity": 0.0,
	&"water_accel": 0.0,
	&"water_swim_up": 0.0,
	&"player_hitbox_swim": Vector2(0.5, 1.0),
	&"do_daylight_cycle": true,
	&"spawn_gen_passive_chance": 0.0,
	&"spawn_gen_group_min": 0,
	&"spawn_gen_group_max": 0,
	&"entity_tick_range": 0,
	&"redstone_reactors": {},
	&"redstone_nonconductors": [],
	&"redstone_wire_connect": {},
	&"redstone_qc": [],
	&"redstone_torch_burnout": {},
	&"redstone_touch_lit": [],
	&"redstone_touch_lit_ticks": 0,
	&"dispenser_behaviors": [],
	&"hopper_routing": {},
	&"powered_rail_chain": 0,
	&"detector_rail_hold_ticks": 0,
	&"redstone_minecarts": {},
	&"entity_containers": {},
	&"minecart_damage_scale": 0,
	&"minecart_break_threshold": 0,
	&"minecart_drag": {},
	&"furnace_minecart_fuel_ticks": 0,
	&"furnace_minecart_fuel_max": 0,
	&"furnace_minecart_speed": 0,
	&"hopper_minecart_rate": 0,
	&"tnt_minecart_fuse_ticks": 0,
	&"redstone_arrow_buttons": [],
	&"redstone_sensors": {},
	&"redstone_weighted_plates": {},
	&"redstone_signal_strong": {},
	&"redstone_lightning_rod": {},
	&"redstone_touch_signal": [],
	&"door_opener_blocks": [],
	&"note_block_instruments": {},
	&"note_block_sounds": {},
	&"note_block_pitch": {},
	&"redstone_measurable": {},
	&"redstone_target": {},
	&"redstone_tripwire": {},
	&"redstone_daylight_detectors": {},
	&"daylight_detector_curve": {},
	&"redstone_viewers": [],
	&"redstone_sculk_sensors": {},
	&"redstone_use_pulses": {},
	&"vibration_frequencies": {},
	&"vibration_occluders": [],
	&"vibration_sneak_quiet": [],
}

func test_zero_packs() -> void:
	assert_eq(Mc.packs.list().size(), 0, "零包启动：McPacks.list() 为空")
	assert_false(Mc.packs.has(&"trial"), "零包启动：无 trial 包")

func test_rule_zero_defaults() -> void:
	for k: StringName in ZERO_DEFAULTS:
		var v: Variant = Rule.value(k)
		assert_eq(v, ZERO_DEFAULTS[k], "零包缺省 %s" % k)

func test_zero_pack_invuln_frames() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	assert_true(p.damage(5.0, {"kind": &"attack"}), "第一次 damage(5) 实际受伤")
	assert_eq(p.health, 15, "20 − 5 = 15")
	assert_true(p.damage(5.0, {"kind": &"attack"}), "零包无敌帧 0 → 连续 damage(5) 仍受伤")
	assert_eq(p.health, 10, "15 − 5 = 10")

func test_zero_pack_sprint_gate() -> void:
	if not InputMap.has_action(&"mc_sprint"):
		var key := InputEventKey.new()
		var bindings: Array[InputEvent] = [key]
		Mc.input.register_action(&"sprint", bindings)
	var p := McPlayer.new()
	add_child_autofree(p)
	p.hunger = 3
	Input.action_press(&"mc_sprint")
	p._pre_move()
	Input.action_release(&"mc_sprint")
	assert_true(p._sprint, "门槛 0 → hunger 3 仍疾跑")

func test_zero_pack_survival_idle() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.hunger = 20
	p.set("_saturation", 5.0)
	var n := {"stats": 0}
	p.stats_changed.connect(func(_pl) -> void: n["stats"] += 1)
	for i in range(1000):
		p._survival_tick()
	assert_eq(p.hunger, 20, "千刻饥饿不变")
	assert_eq(p.saturation, 5.0, "千刻饱和不变")
	assert_eq(p.exhaustion, 0.0, "千刻疲劳不变")
	assert_eq(p.health, 20.0, "千刻生命不变")
	assert_eq(n["stats"], 0, "千刻 stats_changed 0 次")
