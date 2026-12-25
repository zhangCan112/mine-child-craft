extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _RaidRuntime := preload("res://mc_engine/internal/raid_runtime.gd")

const VANILLA := "res://packs/vanilla"
const SEED: int = 29
const STONE := &"minecraft:stone"
const VILLAGER := &"minecraft:villager"
const PILLAGER := &"minecraft:pillager"
const BAD_OMEN := &"minecraft:bad_omen"
const HERO := &"minecraft:hero_of_the_village"
const _RAIDER_IDS: Array[StringName] = [&"minecraft:pillager", &"minecraft:zombie",
	&"minecraft:witch", &"minecraft:creeper"]

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _begin() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(STONE))
	Mc.clock._tick()

func _ticks(n: int) -> void:
	for i in range(n):
		Mc.clock._tick()

func _rt():
	return Mc.world._raid

func _raiders() -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null \
				and _RAIDER_IDS.has(ent.def.id) and ent.health > 0:
			n += 1
	return n

func _raiders_tagged() -> bool:
	for ent in Mc.entities.all():
		if ent == null or not is_instance_valid(ent) or ent.def == null \
				or not _RAIDER_IDS.has(ent.def.id) or ent.health <= 0:
			continue
		if not bool(ent.data.get("raider", false)):
			return false
	return true

func _kill_raiders() -> void:
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null \
				and _RAIDER_IDS.has(ent.def.id) and ent.health > 0:
			ent.damage(9999.0, {"kind": &"magic"})

func _has_effect(p: McPlayer, id: StringName) -> bool:
	for eff: Dictionary in p.get_effects():
		if StringName(String(eff.get("id", ""))) == id:
			return true
	return false

func _effect(p: McPlayer, id: StringName) -> Dictionary:
	for eff: Dictionary in p.get_effects():
		if StringName(String(eff.get("id", ""))) == id:
			return eff
	return {}

func test_runtime_wired_and_inert_without_bad_omen() -> void:
	_begin()
	var rt = _rt()
	assert_not_null(rt, "McWorld 持有袭击运行时实例")
	assert_eq(rt.get_script(), _RaidRuntime, "实例脚本 = raid_runtime")
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 64.05, 8.5))
	Mc.entities.spawn(VILLAGER, Vector3(8.5, 64, 8.5), {"persistent": true})
	_ticks(25)
	assert_false(rt.active(), "无不祥之兆不触发袭击")
	assert_eq(_raiders(), 0, "无袭击者")
	Mc.world._end()
	assert_false(rt.active(), "world 结束清空袭击")

func test_captain_kill_by_player_grants_bad_omen() -> void:
	var h0 := FX.push_rules({"raid_captain_chance": 0.0})
	_begin()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 64.05, 8.5))
	var plain := Mc.entities.spawn(PILLAGER, Vector3(6.5, 64, 6.5), {"persistent": true})
	assert_not_null(plain, "掠夺者生成")
	assert_false(bool(plain.data.get("captain", false)), "概率 0：普通掠夺者不是队长")
	assert_true(plain.damage(999.0, {"kind": &"attack", "attacker": p}), "玩家击杀普通掠夺者")
	assert_false(_has_effect(p, BAD_OMEN), "非队长不给不祥之兆")
	Mc.hooks.reset(h0)
	var h1 := FX.push_rules({"raid_captain_chance": 1.0})
	var captain := Mc.entities.spawn(PILLAGER, Vector3(6.5, 64, 6.5), {"persistent": true})
	assert_eq(captain.data.get("captain", false), true, "概率 1：掠夺者成为队长")
	var raider := Mc.entities.spawn(PILLAGER, Vector3(5.5, 64, 5.5), {"persistent": true, "raider": true})
	assert_false(bool(raider.data.get("captain", false)), "袭击刷出的掠夺者不当队长")
	assert_true(captain.damage(999.0, {"kind": &"attack", "attacker": p}), "玩家击杀队长")
	assert_true(_has_effect(p, BAD_OMEN), "击杀队长获得不祥之兆")
	assert_eq(int(_effect(p, BAD_OMEN).get("duration", 0)), 120000, "不祥之兆时长 120000 刻")
	Mc.hooks.reset(h1)

func test_raid_triggers_near_villager_runs_three_waves_and_grants_hero() -> void:
	_begin()
	var rt = _rt()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 64.05, 8.5))
	p.add_effect(BAD_OMEN, 120000, 0)
	_ticks(25)
	assert_false(rt.active(), "带不祥之兆但 32 格内无村民 → 不触发")
	assert_true(_has_effect(p, BAD_OMEN), "未触发时不祥之兆保留")
	Mc.entities.spawn(VILLAGER, Vector3(8.5, 64, 8.5), {"persistent": true})
	_ticks(1)
	assert_true(rt.active(), "靠近村民触发袭击")
	assert_false(_has_effect(p, BAD_OMEN), "触发后移除不祥之兆")
	assert_eq(rt.wave(), 0, "第 1 波")
	assert_eq(_raiders(), 4, "第 1 波 4 名袭击者（3 掠夺者 + 1 僵尸）")
	assert_true(_raiders_tagged(), "袭击者带 raider 标记")
	_kill_raiders()
	assert_eq(rt.raider_count(), 0, "第 1 波清空")
	_ticks(19)
	assert_eq(rt.wave(), 0, "不足 raid_step_ticks 不推进")
	_ticks(1)
	assert_eq(rt.wave(), 1, "每 20 刻推进一波")
	assert_eq(_raiders(), 6, "第 2 波 6 名")
	_kill_raiders()
	_ticks(20)
	assert_eq(rt.wave(), 2, "第 3 波")
	assert_eq(_raiders(), 7, "第 3 波 7 名")
	_kill_raiders()
	_ticks(20)
	assert_false(rt.active(), "三波清空 → 袭击胜利")
	assert_true(_has_effect(p, HERO), "胜利授予村庄英雄效果")

func test_raid_bad_omen_level_adds_raiders() -> void:
	_begin()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 64.05, 8.5))
	p.add_effect(BAD_OMEN, 120000, 1)
	Mc.entities.spawn(VILLAGER, Vector3(8.5, 64, 8.5), {"persistent": true})
	_ticks(1)
	assert_true(_rt().active(), "不祥之兆 II 触发袭击")
	assert_eq(_raiders(), 6, "每类袭击者 +1（4 掠夺者 + 2 僵尸）")
	assert_false(_has_effect(p, BAD_OMEN), "触发后移除不祥之兆")
