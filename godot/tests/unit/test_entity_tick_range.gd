## test_entity_tick_range.gd — test
## 职责: 票 R2-10（lead 裁决追加）实体模拟范围 2 例——rule entity_tick_range 内的 mob 20 tick 位移 > 0；范围外的同种实体位移 = 0 且 goal tick 计数不增；range 0（零包口径）两者都动；票 R2-12 ③ 空闲 mob 物理帧跳步 1 例；甲① 静止 / 冻结不重复摆腿 1 例
## interface: test_out_of_range_frozen / test_range_zero_unlimited / test_idle_mob_skips_slide_and_still_reacts / test_idle_mob_does_not_reapply_swing（GUT）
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
	# 票 R2-12 ③：无 goal 的空闲 def（register 须在列入表前）
	var idle_def := McEntityDef.new()
	idle_def.id = &"test:idler"
	idle_def.kind = &"mob"
	idle_def.category = &"passive"
	idle_def.max_health = 10.0
	idle_def.hitbox = Vector2(0.9, 1.4)
	# 甲① 的摆腿用例要人形骨骼：借 vanilla 僵尸的模型场景（白盒；def 随 vanilla 载入已在）
	var zdef_v: Variant = Mc.entities._defs.get(&"minecraft:zombie")
	if zdef_v is McEntityDef:
		idle_def.visual = (zdef_v as McEntityDef).visual
	Mc.entities.register(idle_def)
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


# ===== 票 R2-12 ③：空闲 mob 跳步——无 goal 的 mob 落地静止后 _idle 真、20 tick 位置不变；launch（击退同通道）后位移 > 0；
# 脚下悬空（teleport 抬高）→ 1 刻内恢复下落并落地；行走中的实体（Panic）不进空闲 =====
func test_idle_mob_skips_slide_and_still_reacts() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": 0})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"test:idler", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "空闲实体生成")
	if e == null:
		return
	e.add_goal(Climb.new(), 9)  # stub（can_start 恒 false）只为让引擎每刻积分（重力 / 落地钳）——同 test_goals_combat ⑫ 口径
	await FX.push_ticks(self, 5)  # 落地
	assert_true(e.is_on_floor(), "前置：已落地")
	assert_true(e._idle, "落地静止后 _idle 真（空闲跳步生效）")
	var p0: Vector3 = e.global_position
	await FX.push_ticks(self, 20)
	assert_almost_eq(e.global_position.distance_to(p0), 0.0, 0.0001, "空闲实体 20 tick 位置不变")
	assert_true(e._idle, "20 tick 后仍空闲")
	# 击退 / 发射：_impulse 通道 → 本刻速度非零 → 不再空闲、有位移
	e.launch(Vector3(2.0, 0.0, 0.0))
	await FX.push_ticks(self, 1)
	assert_false(e._idle, "launch 当刻不再空闲")
	var d1 := e.global_position.distance_to(p0)
	await FX.push_ticks(self, 3)
	assert_gt(d1, 0.05, "launch 后 1 刻内位移 > 0（实测 %.3f）" % d1)
	assert_gt(e.global_position.distance_to(p0), 0.05, "launch 后位移 > 0（实测 %.3f）" % e.global_position.distance_to(p0))
	# 悬空：抬到 3 格高 → 空闲跳步不得把它钉在空中
	var top := e.global_position + Vector3(0, 3, 0)
	e.teleport(top)
	await FX.push_ticks(self, 4)
	assert_lt(e.global_position.y, top.y - 0.1, "teleport 悬空后 4 刻内开始下落（实测 y %.3f < %.3f）" % [e.global_position.y, top.y - 0.1])
	await FX.push_ticks(self, 40)
	assert_true(e.is_on_floor(), "重新落地")
	# 行走中的实体不空闲：带 Panic 的僵尸（威胁 = 夹具玩家）
	var pair := _spawn_pair(p)
	var z: McEntity = pair[0]
	await FX.push_ticks(self, 10)
	assert_false(z._idle, "行走中的实体不进空闲（Panic 写 wish）")
	Mc.entities._defs.erase(&"test:idler")
	Mc.entities._def_owner.erase(&"test:idler")


# ===== 票 R2-12 甲①：静止 / 冻结的 mob 不重复摆腿——落地静止后 20 刻内 limb_swing_per_block 规则读 0 次（姿态只在首刻写一次）；
# 行走的实体（Panic）同期规则读 > 0；模拟范围外冻结的实体同样 0 次 =====
func test_idle_mob_does_not_reapply_swing() -> void:
	_rule_handle = FX.push_rules({"entity_tick_range": 0})
	var p := FX.make_player(self, Vector3(1.5, 0.1, 8.5))
	var reads := {"n": 0}
	var base := Mc.hooks.get_hook(&"rule")
	Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		if name == &"limb_swing_per_block":
			reads["n"] = int(reads["n"]) + 1
		return base.call(name, default) if base.is_valid() else default)
	var e := Mc.entities.spawn(&"test:idler", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "人形空闲实体生成")
	if e == null:
		return
	assert_true(e._visual != null and e._visual.get_meta(&"humanoid", false), "前置：人形模型")
	e.add_goal(Climb.new(), 9)  # 同 ③ 用例：stub goal 让引擎每刻积分
	await FX.push_ticks(self, 5)  # 落地 + 首刻定姿态
	assert_true(e._swing_init, "首刻已写过姿态")
	reads["n"] = 0
	await FX.push_ticks(self, 20)
	assert_eq(int(reads["n"]), 0, "静止实体 20 刻不重复摆腿（规则读 %d 次）" % int(reads["n"]))
	# 冻结：模拟范围压到 1，实体距玩家 5 格 → 范围外；表现层仍每刻跑，但不该重写姿态
	FX.pop_rules(_rule_handle)
	_rule_handle = FX.push_rules({"entity_tick_range": 1})
	reads["n"] = 0
	await FX.push_ticks(self, 10)
	assert_true(e._frozen, "前置：范围外冻结")
	assert_eq(int(reads["n"]), 0, "冻结实体 10 刻不重写摆腿姿态（规则读 %d 次）" % int(reads["n"]))
	# 行走中的实体照常摆腿
	var pair := _spawn_pair(p)
	var z: McEntity = pair[0]
	await FX.push_ticks(self, 5)
	assert_gt(int(reads["n"]), 0, "行走中的实体照常摆腿（规则读 %d 次）" % int(reads["n"]))
	Mc.entities._defs.erase(&"test:idler")
	Mc.entities._def_owner.erase(&"test:idler")
