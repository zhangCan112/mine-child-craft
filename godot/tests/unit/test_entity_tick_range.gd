## test_entity_tick_range.gd — test
## 职责: 票 R2-10（lead 裁决追加）实体模拟范围 2 例——rule entity_tick_range 内的 mob 20 tick 位移 > 0；范围外的同种实体位移 = 0 且 goal tick 计数不增；range 0（零包口径）两者都动
## interface: test_out_of_range_frozen / test_range_zero_unlimited（GUT）
## 依赖: goal_fixture（zombie def / 夹具列 / 地板 / 玩家 / tick 推进 / rule 句柄）、vanilla goals/panic（class_name Panic）、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；Mc.game.player 直设为夹具玩家（不开局）；夹具列只有 16 格宽 ⇒ 范围用小值 4
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒读（测试允许）；不 start_world；range 数值由 rule 句柄覆盖，after_each 还原
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const TICKS := 20
const RANGE := 4


# 计 tick 次数的 Panic（范围外的实体连 goal tick 都不该发生）
class CountPanic extends Panic:
	var n_tick: int = 0

	func tick(e: McEntity) -> void:
		n_tick += 1
		super.tick(e)


var _rule_handle := -1


func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)


func after_each() -> void:
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)


# 两只同种僵尸都挂 Panic（威胁 = 夹具玩家）：near 距玩家 1 格，far 距玩家 9 格；返回 [near, far, near_goal, far_goal]
func _spawn_pair(p: McPlayer) -> Array:
	var near := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 8.5))
	var far := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 8.5))
	assert_ne(near, null, "near 僵尸生成")
	assert_ne(far, null, "far 僵尸生成")
	if near == null or far == null:
		return [null, null, null, null]
	var g_near := CountPanic.new()
	var g_far := CountPanic.new()
	near.data["hurt_by"] = p
	far.data["hurt_by"] = p
	near.add_goal(g_near, 1)
	far.add_goal(g_far, 1)
	return [near, far, g_near, g_far]


# ===== ① range 4：near（1 格）20 tick 位移 > 0；far（9 格）位移 = 0 且 goal tick 计数不增 =====
func test_out_of_range_frozen() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": RANGE})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var pair := _spawn_pair(p)
	var near: McEntity = pair[0]
	var far: McEntity = pair[1]
	var g_near: CountPanic = pair[2]
	var g_far: CountPanic = pair[3]
	var near0: Vector3 = near.global_position
	var far0: Vector3 = far.global_position
	await FX.push_ticks(self, TICKS)
	var d_near := near.global_position.distance_to(near0)
	var d_far := far.global_position.distance_to(far0)
	assert_true(d_near > 0.0, "范围内实体 20 tick 位移 > 0（实测 %.3f）" % d_near)
	assert_gt(g_near.n_tick, 0, "前置：范围内 goal 有 tick（实测 %d）" % g_near.n_tick)
	assert_almost_eq(d_far, 0.0, 0.0001, "范围外实体 20 tick 位移 = 0（冻结在原地）")
	assert_eq(g_far.n_tick, 0, "范围外实体 goal tick 计数不增（实测 %d）" % g_far.n_tick)


# ===== ② range 0（零包口径）：两者都动 =====
func test_range_zero_unlimited() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": 0})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var pair := _spawn_pair(p)
	var near: McEntity = pair[0]
	var far: McEntity = pair[1]
	var near0: Vector3 = near.global_position
	var far0: Vector3 = far.global_position
	await FX.push_ticks(self, TICKS)
	assert_true(near.global_position.distance_to(near0) > 0.0, "range 0：近处实体位移 > 0")
	assert_true(far.global_position.distance_to(far0) > 0.0,
		"range 0：远处实体照常运动（实测位移 %.3f）" % far.global_position.distance_to(far0))
