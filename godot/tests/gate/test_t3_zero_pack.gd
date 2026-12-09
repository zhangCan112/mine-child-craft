## test_t3_zero_pack.gd — test
## 职责：零包启动断言：McPacks.list 为空、无 trial 包；票 W5-04 扩展：26 新 rule 键零包回缺省、无敌帧 0、疾跑门槛 0、千刻四值不变
## interface: test_zero_packs · test_rule_zero_defaults · test_zero_pack_invuln_frames · test_zero_pack_sprint_gate · test_zero_pack_survival_idle
## 依赖: 门面 Mc（autoload）、internal/rule_defaults、GUT
## 可测性: 需 autoload 场景，headless GUT（godot-headless.test.js 包装）
extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")  # t2:allow 白盒读零包缺省表（票 W5-04 契约 6）

# 计划 §1.3 表 26 键的零包缺省列（皆非原版数；R-02）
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
	# 票 R2-10 契约 ②：地形生成动物群 3 键零包缺省 0（新区块不带动物；原版值只住 VanillaPack）
	&"spawn_gen_passive_chance": 0.0,
	&"spawn_gen_group_min": 0,
	&"spawn_gen_group_max": 0,
	# 票 R2-10（lead 裁决追加）：实体模拟范围零包缺省 0 = 不设限
	&"entity_tick_range": 0,
}


func test_zero_packs() -> void:
	assert_eq(Mc.packs.list().size(), 0, "零包启动：McPacks.list() 为空")
	assert_false(Mc.packs.has(&"trial"), "零包启动：无 trial 包")


# 票 W5-04 契约 6①：26 新键零包回缺省（Rule.value 未知名会 push_error → 漏登 _DEFAULTS 即红）
func test_rule_zero_defaults() -> void:
	for k: StringName in ZERO_DEFAULTS:
		var v: Variant = Rule.value(k)
		assert_eq(v, ZERO_DEFAULTS[k], "零包缺省 %s" % k)


# 票 W5-04 契约 6②：零包 invulnerable_ticks = 0 → damage(5) 后立即再 damage(5) 仍实际受伤
func test_zero_pack_invuln_frames() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	assert_true(p.damage(5.0, {"kind": &"attack"}), "第一次 damage(5) 实际受伤")
	assert_eq(p.health, 15, "20 − 5 = 15")
	assert_true(p.damage(5.0, {"kind": &"attack"}), "零包无敌帧 0 → 连续 damage(5) 仍受伤")
	assert_eq(p.health, 10, "15 − 5 = 10")


# 票 W5-04 契约 6③：零包 sprint_hunger_min = 0 → hunger = 3 按疾跑键仍疾跑
func test_zero_pack_sprint_gate() -> void:
	if not InputMap.has_action(&"mc_sprint"):
		var key := InputEventKey.new()
		var bindings: Array[InputEvent] = [key]
		Mc.input.register_action(&"sprint", bindings)
	var p := McPlayer.new()
	add_child_autofree(p)
	p.hunger = 3
	Input.action_press(&"mc_sprint")  # t2:allow 用例驱动输入（test_player_physics 同款）
	p._pre_move()
	Input.action_release(&"mc_sprint")  # t2:allow 用例驱动输入（test_player_physics 同款）
	assert_true(p._sprint, "门槛 0 → hunger 3 仍疾跑")


# 票 W5-04 契约 6④：零包 _survival_tick 跑 1000 tick 饥饿/饱和/疲劳/生命不变、stats_changed 0 次
func test_zero_pack_survival_idle() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	p.hunger = 20
	p.set("_saturation", 5.0)  # t2:allow 白盒注入隐藏值（票面夹具口径 obj.set）
	var n := {"stats": 0}
	p.stats_changed.connect(func(_pl) -> void: n["stats"] += 1)
	for i in range(1000):
		p._survival_tick()
	assert_eq(p.hunger, 20, "千刻饥饿不变")
	assert_eq(p.saturation, 5.0, "千刻饱和不变")
	assert_eq(p.exhaustion, 0.0, "千刻疲劳不变")
	assert_eq(p.health, 20.0, "千刻生命不变")
	assert_eq(n["stats"], 0, "千刻 stats_changed 0 次")
