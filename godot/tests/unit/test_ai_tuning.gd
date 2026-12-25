extends GutTest

const _AiTuning := preload("res://mc_engine/internal/ai_tuning.gd")
const _RU := preload("res://packs/vanilla/goals/rule_util.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _rule_handle := -1

class ProbeGoal extends McGoal:
	var starts := 0
	var start_ticks: Array[int] = []
	func can_start(_e: McEntity) -> bool:
		return true
	func can_continue(_e: McEntity) -> bool:
		return false
	func start(_e: McEntity) -> void:
		starts += 1
		start_ticks.append(Mc.clock.tick_count)

func after_each() -> void:
	if _rule_handle >= 0:
		FX.pop_rules(_rule_handle)
		_rule_handle = -1
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)

func test_01_zero_pack_defaults_scale_one() -> void:
	var e := McEntity.new()
	e.def = McEntityDef.new()
	e.def.id = &"test:dummy"
	e.def.move_speed = 0.25
	add_child_autofree(e)
	assert_almost_eq(_AiTuning.move_scale(e), 1.0, 0.0001, "零包行动倍率 = 1.0（方案 A）")
	assert_almost_eq(_AiTuning.reaction_scale(e), 1.0, 0.0001, "零包反应倍率 = 1.0")
	assert_eq(_AiTuning.eval_interval(e, 2), 2, "零包决策间隔 = 2 tick")

func test_02_vanilla_default_matches_mc_pace() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla")
	FX.put_column()
	FX.fill_floor(self)
	var cow := Mc.entities.spawn(&"minecraft:cow", Vector3(4.5, 0.1, 4.5))
	assert_not_null(cow, "牛生成")
	assert_almost_eq(_AiTuning.move_scale(cow), 0.5, 0.0001, "vanilla 默认行动倍率 0.5 对齐 MC 原版")
	assert_almost_eq(_AiTuning.reaction_scale(cow), 1.0, 0.0001, "vanilla 默认反应倍率 1.0")
	cow._wish = Vector3(1, 0, 0)
	cow._integrate()
	assert_almost_eq(cow.velocity.x, 2.0, 0.05, "牛默认移速 ≈ 2.0 格/秒（0.2 × 0.5 × 20）")

func test_03_per_entity_and_override_layering() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla")
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({
		"ai_speed_scale": 1.0,
		"ai_move_speed_scale": 0.5,
		"ai_reaction_scale": 1.0,
		"ai_entity_overrides": {
			"minecraft:zombie": {"move": 2.0, "reaction": 2.0},
			"minecraft:cow": {"move": 0.5, "reaction": 0.5},
		},
	})
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	var c := Mc.entities.spawn(&"minecraft:cow", Vector3(6.5, 0.1, 4.5))
	z.data["baby"] = false
	assert_almost_eq(_AiTuning.move_scale(z), 1.0, 0.0001, "僵尸覆写回 1.0 敏捷档")
	assert_almost_eq(_AiTuning.reaction_scale(z), 2.0, 0.0001, "僵尸反应 2.0")
	assert_eq(_AiTuning.eval_interval(z, 2), 1, "反应 2.0 → 每 1 tick 决策")
	assert_almost_eq(_AiTuning.move_scale(c), 0.25, 0.0001, "牛覆写 0.5 × 全局 0.5 = 0.25")
	assert_eq(_AiTuning.eval_interval(c, 2), 4, "牛反应 0.5 → 每 4 tick 决策")
	z.data["ai_move_speed_scale"] = 1.5
	assert_almost_eq(_AiTuning.move_scale(z), 1.5, 0.0001, "单实体 data 实时叠加生效")
	z._wish = Vector3(1, 0, 0)
	z._integrate()
	assert_almost_eq(z.velocity.x, 0.23 * 1.5 * 20.0, 0.1, "单实体实际速度按倍率缩放")
	z.data["ai_speed_scale"] = 0.5
	assert_almost_eq(_AiTuning.move_scale(z), 0.75, 0.0001, "单实体总控与分项乘积叠加")
	assert_almost_eq(_AiTuning.reaction_scale(z), 1.0, 0.0001, "单实体总控同步缩放反应")

func test_05_rule_snapshot_follows_rehooked_rules_within_same_tick() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla")
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({"ai_speed_scale": 1.0, "ai_move_speed_scale": 1.0,
		"ai_entity_overrides": {}})
	var z1 := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	z1.data["baby"] = false
	z1._wish = Vector3(1, 0, 0)
	z1._integrate()
	assert_almost_eq(z1.velocity.x, 0.23 * 20.0, 0.1, "倍率 1.0 → 4.6")
	FX.pop_rules(_rule_handle)
	_rule_handle = FX.push_rules({"ai_speed_scale": 1.0, "ai_move_speed_scale": 0.5,
		"ai_entity_overrides": {}})
	var z2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	z2.data["baby"] = false
	z2._wish = Vector3(1, 0, 0)
	z2._integrate()
	assert_almost_eq(z2.velocity.x, 0.23 * 0.5 * 20.0, 0.1,
		"同一 tick 内换了规则钩子：新实体须按新倍率（2.3），不得沿用上一份规则快照")

func test_04_reaction_cadence_and_goal_cooldown_orthogonal() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla")
	FX.put_column()
	FX.fill_floor(self)
	var fast := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	var slow := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.5, 0.1, 4.5))
	fast._seq = 0
	slow._seq = 0
	for s_v in (fast._selector._slots as Array).duplicate():
		fast.remove_goal(s_v["goal"] as McGoal)
	for s_v in (slow._selector._slots as Array).duplicate():
		slow.remove_goal(s_v["goal"] as McGoal)
	fast.data["ai_reaction_scale"] = 2.0
	slow.data["ai_reaction_scale"] = 0.25
	var gf := ProbeGoal.new()
	gf.controls = McGoal.MOVE
	var gs := ProbeGoal.new()
	gs.controls = McGoal.MOVE
	fast.add_goal(gf, 1)
	slow.add_goal(gs, 1)
	await FX.push_ticks(self, 16)
	assert_gt(gf.starts, gs.starts * 2,
		"高反应决策频次显著高于低反应（fast=%d vs slow=%d）" % [gf.starts, gs.starts])
	var cd_fast := _RU.scale_ticks(20, fast)
	var cd_slow := _RU.scale_ticks(20, slow)
	assert_eq(cd_fast, 10, "反应 2.0 → 20t 冷却缩为 10t")
	assert_eq(cd_slow, 80, "反应 0.25 → 20t 冷却拉长到 80t")
	slow.data["ai_reaction_scale"] = 0.0
	var s0 := gs.starts
	await FX.push_ticks(self, 10)
	assert_eq(gs.starts, s0, "反应倍率 0 → 暂停新 goal 决策")
