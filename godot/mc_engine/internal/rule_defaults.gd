## rule_defaults.gd — internal
## 职责：rule 数值读取的唯一封装——零包结构缺省表（非原版数，原版数值由 VanillaPack 注入）+ rule 钩子赢家查询；票 G-02：天空昼夜两色（sky_day_color / sky_night_color）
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
	# ===== 票 W7-05：刷怪段（计划 §1.6 表；零包缺省非原版数 ⇒ 区间空 / 抽签恒拒 / 永不烧）=====
	&"spawn_min_dist": 0,
	&"spawn_max_dist": 0,
	&"spawn_max_sky_light": 0,
	&"spawn_sky_roll_max": 0,
	&"spawn_table": {},  # {<biome>: {<def id>: 权重}}（引擎选 def）
	&"spawn_table_extra": {},  # {<def id>: 权重}（非 plains 怪低权重可见，S-08）
	&"spawn_pack_spread": 0,
	&"despawn_far_dist": 0.0,
	&"despawn_near_dist": 0.0,
	&"despawn_idle_ticks": 0,
	&"despawn_chance": 0.0,
	&"daylight_burn_sky_light": 16,  # 缺省 16 ⇒ sky ≤ 15 恒不满足（票契约 4，零包永不烧）
	&"fire_damage_ticks": 0,
	&"fire_damage": 0.0,
	# ===== 票 W8-02：爆炸 / 敌对 7 种段（计划 §1.6 表；零包缺省非原版数 ⇒ 零包不炸不跳不瞬移不索敌）=====
	&"creeper_trigger_dist": 0.0,
	&"creeper_abort_dist": 0.0,
	&"creeper_fuse_ticks": 0,
	&"creeper_swell_scale": 1.0,
	&"creeper_power": 0.0,
	&"swell_flash_period": 0,
	&"explosion_damage": {},  # 原版 {base: 7, mult: 6, add: 1}（VanillaPack rules.json）；缺省空表 ⇒ 伤害 0
	&"explosion_knockback": 0.0,
	&"explosion_resist_cutoff": 0,  # 缺省 0 ⇒ 全部视为抗性 ⇒ 不破坏不伤不击退（零包无爆炸）
	&"explosion_occlusion_mult": 1.0,
	&"explosion_drop_chance": 0.0,
	&"difficulty_scale": 1.0,
	&"spider_leap_dist": 0.0,
	&"spider_leap_cooldown": 0,
	&"leap_horizontal": 0.0,
	&"enderman_teleport_range": 0.0,
	&"enderman_teleport_cooldown": 0,
	&"night_factor_max": 0.5,
	&"potion_speed": 0.0,
	&"potion_damage": 0.0,
	&"potion_splash_radius": 0.0,
	&"witch_throw_cooldown": 0,
	&"slime_jump_interval": 0,
	&"slime_jump_velocity": 0.0,
	&"slime_jump_speed": 0.0,
	&"phantom_dive_speed_mult": 1.0,
	&"phantom_dive_cooldown": 0,
	&"creaking_teleport_range": 0.0,
	&"creaking_teleport_cooldown": 0,
	# ===== 票 W8-01：僵尸 / 骷髅族 + 箭段（计划 §1.6 表；零包缺省非原版数 ⇒ 零包不攻击不射箭箭不消失）=====
	&"mob_attack": {},  # 原版表（rules.json）；缺省空表 ⇒ MeleeAttack 伤 0
	&"mob_attack_speed": {},  # 原版全 1.0（20 tick 一击）；缺省空表 ⇒ _cooldown 回退 1.0
	&"melee_reach_pad": 0.0,
	&"arrow_speed": 0.0,
	&"arrow_damage": [0.0, 0.0],
	&"arrow_stuck_ticks": 0,
	&"arrow_life_ticks": 0,
	&"projectile_gravity": 0.0,
	&"projectile_drag": 1.0,
	# ===== 票 W8-03：战斗段（计划 §1.6 表；零包缺省非原版数 ⇒ 无冷却缩放 / 无击退 / 无暴击 / 空手 0 伤）=====
	&"knockback": {"horizontal": 0.0, "vertical": 0.0},
	&"sprint_knockback_bonus": 0.0,
	&"crit_charge_mult": 1.1,  # 缺省 > 1.0 ⇒ mult ≤ 1 永不暴击（票契约 6）
	&"crit_multiplier": 1.0,
	&"hand_attack_speed": 0.0,
	&"hand_attack_damage": 0.0,
	&"attack_cooldown": {"min": 1, "bias": 0, "span": 0},  # min 1 ⇒ mult ≡ 1（无冷却）
	&"mob_xp": {},  # {<def id>: xp}（VanillaPack xp_reward 实体分支读；原版值 rules.json）
	# ===== 票 W10-02：触控手势段（m1-w9-plan §1.8 表；零包缺省 0 / false ⇒ 触摸无动作，T3 零包无触控映射）=====
	&"tap_ticks": 0,
	&"hold_ticks": 0,
	&"tap_dist": 0,
	&"double_tap_ticks": 0,
	&"touch_look_sens": 0.0,
	&"touch_classic_tap": false,
	# ===== 票 R2-01：视角段（桌面鼠标灵敏度 rad/px，mc_player._apply_look 读；零包 0 ⇒ 视角不动）=====
	&"look_sens": 0.0,
	# ===== 票 W9-04：被动刷怪段（m1-w9-plan §1.8 表；零包缺省非原版数 ⇒ 被动不刷 / 被动 XP 0）=====
	&"mob_cap": {"hostile": 0},  # 原版 {hostile: 70, passive: 10, ambient: 15, aquatic: 5}（零包敌对 0 ⇒ 不刷）
	&"spawn_passive_interval": 0,  # 400 tick 被动 / 环境节拍；0 = 该类不刷
	&"spawn_passive_grass_only": false,  # 被动只刷草方块上（VanillaPack can_spawn 读 ctx.ground）
	&"spawn_table_passive": {},  # {<def id>: 权重}（plains creature，rules.json）
	&"spawn_table_ambient": {},  # {<def id>: 权重}（plains ambient，M1 平原无洞穴留空）
	&"passive_xp": {},  # {<def id>: xp}（VanillaPack xp_reward 被动分支读；原版值 rules.json）
	# ===== 票 R2-10：地形生成动物群段（引擎 internal/spawn_engine.on_column_generated 读；零包缺省 0 ⇒ 新区块不带动物，T3）=====
	&"spawn_gen_passive_chance": 0.0,  # 新生成区块带动物群的概率（0–1）
	&"spawn_gen_group_min": 0,  # 地形生成动物群规模下界（0 = 回落 def.spawn_group）
	&"spawn_gen_group_max": 0,  # 地形生成动物群规模上界（0 = 回落 def.spawn_group）
	# 票 R2-10（lead 裁决）：实体模拟范围（public/mc_entity._out_of_sim_range 读；零包缺省 0 = 不设限，现有行为不变，T3）
	&"entity_tick_range": 0,  # 范围外的 mob 不 tick（格，到玩家的水平距离）
	# ===== 票 W9-03：水生段（引擎读点；零包缺省 1.0 / 0 ⇒ 陆地不减速、离水不窒息，T3 零包）=====
	&"aquatic_land_mult": 1.0,
	&"aquatic_drown_ticks": 0,
	# ===== 票 G-02：天空色段（RGBA 0–255 数组，与原版 jar 色值同写法；零包两键同 = internal/env/day.tres 的白天蓝 ⇒ 天空不随时间变）=====
	&"sky_day_color": [120, 167, 255, 255],  # t3:allow 255 制色值，零包结构缺省非原版数（票 G-02 契约 ②）
	&"sky_night_color": [120, 167, 255, 255],  # t3:allow 255 制色值，零包结构缺省非原版数（票 G-02 契约 ②）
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
