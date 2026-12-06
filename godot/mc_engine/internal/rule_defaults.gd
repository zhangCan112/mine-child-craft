## rule_defaults.gd — internal
## 职责：rule 数值读取的唯一封装——零包结构缺省表（非原版数，原版数值由 VanillaPack 注入）+ rule 钩子赢家查询
## interface: const _DEFAULTS（下划线：T2 禁 public/packs 引用非下划线常量）· static value(name) -> Variant · static read(name, default) -> Variant
##   （偏差：票面 static get 与 Object.get 签名冲突，Godot 4.7 Parse Error，改 read）
## 依赖: Mc.hooks（&"rule" 钩子赢家；引擎内只许经本文件读数值）
## 可测性: 纯静态；GUT tests/unit/test_events_hooks.gd
extends RefCounted

# 零包结构缺省表（t3_numbers.json 已整表登记；不是原版数值）
const _DEFAULTS := {
	&"gravity": 0.5,
	&"vertical_drag": 1.0,
	&"jump_velocity": 0.0,
	&"jump_cooldown_ticks": 2,
	&"ground_accel": 0.5,
	&"ground_drag": 0.5,
	&"air_accel": 0.5,
	&"air_drag": 1.0,
	&"sprint_mult": 1.0,
	&"sneak_mult": 1.0,
	&"step_height": 0.5,
	&"reach_block": 0.0,
	&"reach_entity": 0.0,
	&"fall_safe_distance": 3.0,
	&"player_hitbox_stand": Vector2(0.5, 2.0),
	&"player_hitbox_sneak": Vector2(0.5, 1.5),
	&"eye_height_stand": 1.5,
	&"eye_height_sneak": 1.0,
	&"eye_height_swim": 0.5,
	&"day_ticks": 0,
	&"daylight_curve": [],
	&"day_phases": {},
	&"block_break_cooldown_ticks": 2,
	&"crack_stages": 4,
	&"pickup_delay_ticks": 2,
	&"pickup_delay_thrown_ticks": 4,
	&"item_merge_dist": 0.0,
	&"item_despawn_ticks": 0,
	&"item_pickup_range": 1.0,
	&"item_hitbox": 0.5,
	&"xp_orb_hitbox": 0.5,
	&"item_gravity": 0.5,
	&"item_drag": 1.0,
	&"item_ground_friction": 0.5,
	&"item_throw_speed": 0.5,
	&"item_name_hold_ticks": 10,
	&"item_name_fade_ticks": 2,
	&"hand_swing_ticks": 4,
	&"air_max_ticks": 20,
	&"xp_level_curve": [],
	&"autosave_interval_ticks": 0,
	# ===== 票 W5-04：rule 键全表一次加齐 26 键（计划 §1.3 表；零包缺省皆非原版数）=====
	&"exhaustion": {},  # 疲劳表（VanillaPack exhaustion 钩子经 rule("exhaustion") 取）
	&"exhaustion_threshold": 0,
	&"natural_regeneration": false,
	&"regen_hunger_min": 0,
	&"regen_ticks": 0,
	&"regen_fast_ticks": 0,
	&"regen_fast_cap": 1.0,  # 除数，勿为 0（票 W5-04 提示）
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
	# ===== 票 W7-03：表现层 rule（计划 §1.6 表；零包缺省 0 ⇒ 零包不摆 / 不闪 / 不倒）=====
	&"limb_swing_amp": 0.0,
	&"limb_swing_per_block": 0.0,
	&"hurt_flash_ticks": 0,
	&"death_anim_ticks": 0,
	# ===== 票 W7-04：goal 库参数段（契约 2；零包缺省 0 / 中性 1 ⇒ 零包不游走 / 不注视 / 不加速；原版值只在 VanillaPack rules.json）=====
	&"wander_interval": 0,
	&"wander_dist": 0.0,
	&"look_distance": 0.0,
	&"panic_speed_mult": 1.0,
	&"follow_speed_mult": 1.0,
	&"ranged_keep_dist": 0.0,
	&"ranged_cooldown": 0,
	&"skeleton_melee_dist": 0.0,
	&"spider_hostile_sky_light": 0,
	&"leap_vertical": 0.0,
}


static func value(name: StringName) -> Variant:
	# 欠账四：未知名 rule → push_error 并回缺省（不静默 null）；带显式缺省的 read() 不在此拦
	if not _DEFAULTS.has(name):
		push_error("Rule.value：未知 rule 名 %s，回缺省 null" % name)
	return read(name, _DEFAULTS.get(name, null))


static func read(name: StringName, default: Variant) -> Variant:
	# 取 rule 钩子赢家；无赢家 / 不有效 → 缺省（零包无数值，R-02）
	var cb := Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	if not cb.is_valid():
		return default
	return cb.call(name, default)
