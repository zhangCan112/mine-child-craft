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
}


static func value(name: StringName) -> Variant:
	return read(name, _DEFAULTS.get(name, null))


static func read(name: StringName, default: Variant) -> Variant:
	# 取 rule 钩子赢家；无赢家 / 不有效 → 缺省（零包无数值，R-02）
	var cb := Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	if not cb.is_valid():
		return default
	return cb.call(name, default)
