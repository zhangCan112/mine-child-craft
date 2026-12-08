## test_goals_move.gd — test
## 职责：票 W7-04 验收 2 移动 / 状态类 goal 用例——Panic③ Tempt④ RandomStroll⑤ Avoid⑦
##   Swim⑦ Float⑧ Fly⑨ WaterAvoiding Climb / RestrictSun⑮ stub
## interface: test_panic / test_tempt / test_random_stroll / test_avoid / test_swim / test_float / test_fly 等
## 依赖: goal_fixture、Mc.entities / world / game、GUT
## 可测性: headless GUT（godot-headless 包装；引擎 data 通道缺口记实测）
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _rule_handle := -1


func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	# W7-04：stroll 确定性用例把概率抬到 1/4（rule 覆盖，after 还原）
	_rule_handle = FX.push_rules({"wander_interval": 4})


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
	# 票 R1-03：全量复位（钩子表 / Settings / 物理帧率 / 实体缓存）——avoid 的共享状态候选 = 上游套件
	# 残留的 Engine.physics_ticks_per_second 240（改 10 tick 内的位移积分）与泄漏 rule 钩子
	_WorldReset.reset_all(self)


# ③ Panic：data.hurt_by = 玩家 → 数 tick 内远离（距玩家拉开）；speed_mult = 1.5
func test_panic() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(2.5, 0.1, 4.5))
	e.data["hurt_by"] = p
	var g := Panic.new()
	assert_true(g.controls == McGoal.MOVE, "controls = MOVE")
	e.add_goal(g, 1)
	var d0 := e.global_position.distance_to(p.global_position)
	await FX.push_ticks(self, 10)
	assert_true(e.global_position.distance_to(p.global_position) > d0 + 1.0,
		"远离玩家（%f → %f）" % [d0, e.global_position.distance_to(p.global_position)])
	assert_almost_eq(float(e.data.get(&"speed_mult", 0.0)), 1.5, 0.001, "speed_mult = panic_speed_mult")
	# 引擎通道：data.speed_mult 进 _integrate ⇒ 水平速度 ≈ move_speed × 1.5 × 20（格/秒）
	var expect: float = float(e.def.move_speed) * 1.5 * 20.0
	var hv := Vector3(e.velocity.x, 0, e.velocity.z).length()
	assert_almost_eq(hv, expect, expect * 0.15, "水平速度 = move_speed × speed_mult × 20（%f）" % hv)


# 票 R2-07 ③：实体贴列缘（x = 15.5，列 (0,0) 唯一已加载列）执行逃离、威胁在列内 → 背向点落在未加载列。
# 20 刻采样：到威胁距离不减、相邻刻位移点积 ≥ 0（无往返）、总位移 > 2 格（修复前目标不可达 → 换向 → 往返抖动）
func test_panic_edge_no_back_and_forth() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(15.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(13.5, 0.1, 8.5))
	e.data["hurt_by"] = p
	e.add_goal(Panic.new(), 1)
	var threat := p.global_position
	var dist_min := e.global_position.distance_to(threat)
	var total := Vector3.ZERO
	var prev_step := Vector3.ZERO
	for i in 20:
		var before := e.global_position
		await FX.push_ticks(self, 1)
		var step := e.global_position - before
		step.y = 0.0
		if step.length() > 0.05 and prev_step.length() > 0.05:
			assert_true(step.dot(prev_step) >= -0.001, "第 %d 刻位移不反向（%s · %s）" % [i, str(step), str(prev_step)])
		if step.length() > 0.05:
			prev_step = step
		total += step
		dist_min = minf(dist_min, e.global_position.distance_to(threat))
	assert_true(dist_min >= 2.0 - 0.35, "到威胁距离不减（最近 %f，起始 2.0）" % dist_min)
	assert_gt(total.length(), 2.0, "20 刻总位移 > 2 格（%f）" % total.length())
	assert_lt(e.global_position.x, 16.0, "未跑出已加载列")


# ④ Tempt：手持 wheat → 逼近玩家；空手 → can_start false
func test_tempt() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(9.5, 0.1, 4.5))  # 票 W9-01：tempt_stop_dist 2.0 已落值——
	# 玩家须在停距外起测（原 2.0 恰在停距内 → Tempt 停 nav 不逼近，W9-01 落 rules 后实测）
	var g := Tempt.new()
	assert_false(g.can_start(e), "空手 can_start false")
	var wheat := Mc.items.stack(&"minecraft:wheat", 1)
	p.inventory.set_slot(maxi(p.selected_slot, 0), wheat)
	assert_true(g.can_start(e), "手持 wheat can_start 真")
	e.add_goal(g, 3)
	var d0 := e.global_position.distance_to(p.global_position)
	await FX.push_ticks(self, 10)
	var d1 := e.global_position.distance_to(p.global_position)
	assert_true(d1 < d0 - 1.0, "nav_to 玩家（逼近 %f → %f）" % [d0, d1])


# ⑤ RandomStroll：同 rng 种子两只 → start 时刻相同；nav_finished → goal stop 且实体已移动
func test_random_stroll() -> void:
	var e1 := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	assert_ne(e1, null)
	assert_ne(e2, null)
	if e1 == null or e2 == null:
		return
	var g1 := RandomStroll.new()
	var g2 := RandomStroll.new()
	for pair in [[e1, g1], [e2, g2]]:
		var mob: McEntity = pair[0]
		mob._seq = 0
		mob.rng.seed = 7
		mob.add_goal(pair[1], 5)
	var starts := [0, 0]
	var stopped := [false, false]
	var p0 := [e1.global_position, e2.global_position]
	for round_i in 60:
		await FX.push_ticks(self, 1)
		for i in 2:
			var mob: McEntity = [e1, e2][i]
			if starts[i] == 0 and float(mob.data.get(&"speed_mult", 0.0)) > 0.0:
				starts[i] = Mc.clock.tick_count
			if not is_instance_valid(mob):
				continue
			var slot: Dictionary = mob._selector._slots[0]
			if starts[i] > 0 and not bool(slot.running):
				stopped[i] = true
	assert_true(starts[0] > 0 and starts[0] == starts[1],
		"同种子 start 时刻相同（%s）" % str(starts))
	assert_true(stopped[0], "nav_finished → goal stop")
	if stopped[0]:
		assert_true(e1.global_position.distance_to(p0[0]) > 0.5, "到点前实体已移动")


# ⑦ Avoid：替身实体 6 格内（tag 匹配 category）→ 数 tick 内远离；tag 不匹配 → false
func test_avoid() -> void:
	var threat := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))  # 威胁在西 → 逃跑向 +x（地板内）
	assert_ne(e, null)
	if e == null:
		return
	var g := Avoid.new()
	g.mob_tag = &"hostile"
	assert_true(g.can_start(e), "6 格内敌对 tag → can_start 真")
	e.add_goal(g, 4)
	var d0 := e.global_position.distance_to(threat.global_position)
	# 票 R1-04 ⑨：替身威胁也带默认 RandomStroll（wander_interval 4 覆盖 ⇒ 1/4 决策刻起步），走不走 / 往哪走随实体 rng
	# 种子（含进程级 _seq）——单跑 / 前序换套件即「威胁斜着追上来」距离拉不开（R1-03 ⑥ 只清 tps / 钩子治不到）。
	# 替身只当「威胁坐标」用：停其物理积分（AI 仍在跑，但不位移），断言对象 = e 的逃离位移
	threat.set_physics_process(false)
	await FX.push_ticks(self, 10)
	assert_true(e.global_position.distance_to(threat.global_position) > d0 + 1.0, "远离威胁")
	g.mob_tag = &"passive"
	assert_false(g.can_start(e), "tag 不匹配 → false")


# ⑦ Swim：edit 造水池 → data.wish3d 朝目标
func test_swim() -> void:
	FX.put_water(Vector3i(3, 0, 3))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.6, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := Swim.new()
	e.data["target"] = FX.make_player(self, Vector3(7.5, 0.1, 4.5))
	assert_true(g.can_start(e), "水中 can_start 真")
	g.start(e)
	g.tick(e)
	var w: Vector3 = e.data.get("wish3d")
	assert_true(w.length() > 0.9, "wish3d 单位向量朝目标")
	var to_t: Vector3 = (e.data["target"].global_position - e.global_position).normalized()
	assert_true(w.dot(to_t) > 0.9, "方向 ≈ 眼→目标")


# ⑧ Float：脚格 is_fluid → data.wish_y == 1.0；离水 → can_start false + stop 清键
func test_float() -> void:
	FX.put_water(Vector3i(3, 0, 3))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.6, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := FloatGoal.new()
	assert_true(g.controls == McGoal.JUMP, "controls = JUMP")
	assert_true(g.can_start(e), "脚格流体 can_start 真")
	g.tick(e)
	assert_eq(float(e.data.get("wish_y", 0.0)), 1.0, "wish_y == 1.0")
	g.stop(e)
	assert_false(e.data.has("wish_y"), "stop 清 wish_y")
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 10.5))
	if e2 != null:
		assert_false(g.can_start(e2), "干地 can_start false")


# ⑨ Fly：flyer def → wish3d 非零且 y ≠ 0
func test_fly() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	e.def = e.def.duplicate()  # 票 W8-04 缺陷修复：直改共享缓存 def 会跨套件污染（worker 同组时
	# test_hostile_families 的 zombie physics 断言吃到 flyer 残留）——duplicate 成实例本地副本
	e.def.physics_kind = &"flyer"  # 幻翼 def（W8-02 落）前以注入口径验证
	var g := Fly.new()
	e.data["target"] = FX.make_player(self, Vector3(7.5, 0.1, 4.5))
	assert_true(g.can_start(e), "flyer can_start 真")
	g.start(e)
	g.tick(e)
	var w: Vector3 = e.data.get("wish3d")
	assert_true(w.length() > 0.9, "wish3d 非零")
	assert_ne(w.y, 0.0, "y 分量 ≠ 0（环绕高度项）")


# WaterAvoiding：水池夹具 → 选点不落流体
func test_water_avoiding() -> void:
	FX.put_water(Vector3i(3, 0, 3))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.5, 0.1, 10.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := WaterAvoidingRandomStroll.new()
	var hit_fluid := false
	for i in 20:
		e.rng.seed = 11 + i
		if g._is_fluid(g._pick(e)):
			hit_fluid = true
	assert_false(hit_fluid, "20 次抽签无流体落点")


# ⑮ stub：Climb / RestrictSun can_start 恒 false
func test_stubs() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	assert_false(Climb.new().can_start(e), "Climb stub 恒 false")
	assert_false(RestrictSun.new().can_start(e), "RestrictSun stub 恒 false")
