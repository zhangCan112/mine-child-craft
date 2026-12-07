## test_goal_selector.gd — test
## 职责：票 W7-02 验收 2 用例——抢占（stop 先于 start / 不反抢）、标志并行、同优先级不互替、can_continue 停启、目标锁、
##   _seq 错峰节拍 + 运行中每刻 tick、nav_to 平地 / 高墙 / stop_nav、同 def 两实例隔离 + 模板不改、target()
## interface: test_preempt / test_parallel / test_same_priority_no_swap / test_can_continue_restart / test_target_lock
## 依赖: Mc.entities / world / blocks、McGoal / McEntityDef、GUT（plain_blocks 夹具 + 自写 FakeGoal）
## 可测性: headless GUT（godot-headless.test.js 包装）；tick 推进 = 3n 物理帧 + 1 process_frame；等信号用超时保护
extends GutTest

const PlainBlocks := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _events: Array = []  # 全局事件序（"start:A" / "stop:A" / "tick:A"），供 stop 先于 start 的序断言
var _defs_done := false  # McEntities 无 rollback → def 只注册一次（跨用例复用）


# 记录 start / stop / tick 计数的假 goal；control 可设，start_parity 记 start 时 tick_count 奇偶（⑥ 节拍）
class FakeGoal extends McGoal:
	var tag := "A"
	var start_ok := true
	var cont_ok := true
	var n_start := 0
	var n_stop := 0
	var n_tick := 0
	var start_parity := -1
	var sink: Array = []
	@export var gain := 5  # 模板属性拷贝断言用（⑧）

	func can_start(_e: McEntity) -> bool:
		return start_ok

	func can_continue(_e: McEntity) -> bool:
		return cont_ok

	func start(_e: McEntity) -> void:
		n_start += 1
		start_parity = Mc.clock.tick_count % 2
		sink.append("start:" + tag)

	func stop(_e: McEntity) -> void:
		n_stop += 1
		sink.append("stop:" + tag)

	func tick(_e: McEntity) -> void:
		n_tick += 1
		sink.append("tick:" + tag)


func before_each() -> void:
	if not _defs_done:
		Mc.packs._loading_id = &"test:w7t"
		Mc.packs._begin_pack(&"test:w7t")
		_register_defs()
		Mc.packs._end_pack(&"test:w7t", true)
		Mc.packs._loading_id = &""
		_defs_done = true
	PlainBlocks.register()
	_put_column()
	_events = []


func after_each() -> void:
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.items._rollback(&"test:w7t")
	Mc.world._columns.clear()
	Mc.packs.unload(&"test:w7t")
	# 票 R1-03：全量复位（钩子表 / Settings / 物理帧率 / 实体缓存）——nav_flat 的共享状态候选之一是上游套件
	# （test_clock）残留的 Engine.physics_ticks_per_second = 240，改 move_and_slide 积分步长
	_WorldReset.reset_all(self)


func _register_defs() -> void:
	var d := McEntityDef.new()
	d.id = &"test:mob"
	d.kind = &"mob"
	d.physics_kind = &"character"
	d.category = &"hostile"
	d.max_health = 10
	d.move_speed = 0.5
	d.follow_range = 16
	d.hitbox = Vector2(0.6, 1.8)
	Mc.entities.register(d)
	var dg := McEntityDef.new()
	dg.id = &"test:mobg"
	dg.kind = &"mob"
	dg.physics_kind = &"character"
	dg.category = &"hostile"
	dg.max_health = 10
	dg.move_speed = 0.5
	dg.follow_range = 16
	dg.hitbox = Vector2(0.6, 1.8)
	var tpl := FakeGoal.new()
	tpl.tag = "T"
	dg.goals = [{"goal": tpl, "priority": 3}]
	Mc.entities.register(dg)


func _put_column() -> void:
	var cscript := preload("res://mc_engine/internal/chunk_column.gd")
	var col := cscript.new(0, 0)
	col.state = cscript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


# 平地：16×16 夹具方块顶面（顶面 y = 0，即 y = -1 层为 grass）+ 同尺寸 StaticBody 供 move_and_slide
func _fixture_floor() -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	assert_true(Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass) > 0, "夹具地块填充")
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child_autofree(body)


func _mob(pos: Vector3, seq := -1) -> McEntity:
	var e := Mc.entities.spawn(&"test:mob", pos)
	assert_ne(e, null, "spawn test:mob")
	if e != null and seq >= 0:
		e._seq = seq
	return e


# 推进 n 个引擎 tick（每 tick 3 物理帧；末尾 process_frame 等末帧处理完）
func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame


# ① 抢占：A(MOVE,3) 运行中 → B(MOVE,1) 加入 → 决策刻 B start 1 次、A stop 1 次，且 stop 先于 start；
#   之后 A can_start 真也不再抢回
func test_preempt() -> void:
	_fixture_floor()
	var e := _mob(Vector3(4.5, 0.1, 4.5), 0)
	var a := FakeGoal.new()
	a.tag = "A"
	a.controls = McGoal.MOVE
	a.sink = _events
	var b := FakeGoal.new()
	b.tag = "B"
	b.controls = McGoal.MOVE
	b.sink = _events
	e.add_goal(a, 3)
	await _ticks(4)
	assert_eq(a.n_start, 1, "A 先启动")
	e.add_goal(b, 1)
	await _ticks(4)
	assert_eq(a.n_stop, 1, "A 被抢占 stop 1 次")
	assert_eq(b.n_start, 1, "B start 1 次")
	var ia := _events.find("stop:A")
	var ib := _events.find("start:B")
	assert_true(ia >= 0 and ib > ia, "stop:A 先于 start:B（序 = %s）" % str(_events))
	await _ticks(6)
	assert_eq(a.n_start, 1, "A 之后不再抢回（priority 3 > 1）")
	assert_eq(b.n_stop, 0, "B 不被同优先级外抢占")


# ② 并行：A(MOVE,3) + B(LOOK,4) 标志不交 → 同刻各 tick 1 次
func test_parallel() -> void:
	_fixture_floor()
	var e := _mob(Vector3(4.5, 0.1, 4.5), 0)
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	var b := FakeGoal.new()
	b.controls = McGoal.LOOK
	e.add_goal(a, 3)
	e.add_goal(b, 4)
	await _ticks(4)
	assert_eq(a.n_start, 1, "A 启动")
	assert_eq(b.n_start, 1, "B 与 A 并行启动（LOOK 不与 MOVE 冲突）")
	var t0 := a.n_tick + b.n_tick
	await _ticks(2)
	assert_eq(a.n_tick + b.n_tick - t0, 4, "2 tick 各 tick 2 次（运行中每刻 tick）")


# ③ 同优先级不互替：A(MOVE,2) 运行中，B(MOVE,2) can_start 真 → 10 决策刻后 B start 0 次
func test_same_priority_no_swap() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5), 0)
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	var b := FakeGoal.new()
	b.controls = McGoal.MOVE
	e.add_goal(a, 2)
	await _ticks(4)
	assert_eq(a.n_start, 1, "A 运行")
	e.add_goal(b, 2)
	await _ticks(20)
	assert_eq(b.n_start, 0, "同优先级永不互替")
	assert_eq(a.n_stop, 0, "A 未被打断")


# ④ can_continue 假 → stop 1 次；下一决策刻 can_start 又真 → 重新 start
func test_can_continue_restart() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5), 0)
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	e.add_goal(a, 3)
	await _ticks(4)
	assert_eq(a.n_start, 1, "首次 start")
	# 同刻关双门：can_continue 假 → stop 一次；can_start 也假 → 不立刻重启（断言窗口确定）
	a.cont_ok = false
	a.start_ok = false
	await _ticks(2)
	assert_eq(a.n_stop, 1, "can_continue 假 → stop 1 次")
	assert_false(e._selector._slots[0].running, "running 假")
	a.cont_ok = true
	a.start_ok = true
	await _ticks(4)
	assert_eq(a.n_start, 2, "can_start 又真 → 重新 start")


# ⑤ 目标锁：T1(controls=0, p=2) 与 M(MOVE,3) 并行；T2(controls=0, p=1) 替换 T1；T3(controls=0, p=3) 不替换 T2
func test_target_lock() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5), 0)
	var t1 := FakeGoal.new()
	t1.tag = "T1"
	var m := FakeGoal.new()
	m.tag = "M"
	m.controls = McGoal.MOVE
	e.add_goal(t1, 2)
	e.add_goal(m, 3)
	await _ticks(4)
	assert_eq(t1.n_start, 1, "T1 运行")
	assert_eq(m.n_start, 1, "M 与目标 goal 并行")
	var t2 := FakeGoal.new()
	t2.tag = "T2"
	e.add_goal(t2, 1)
	await _ticks(4)
	assert_eq(t1.n_stop, 1, "T1 被 T2（priority 1 ≤ 2）替换 stop")
	assert_eq(t2.n_start, 1, "T2 start")
	var t3 := FakeGoal.new()
	t3.tag = "T3"
	e.add_goal(t3, 3)
	await _ticks(4)
	assert_eq(t3.n_start, 0, "T3（priority 3 > 1）不替换 T2")
	assert_eq(t2.n_stop, 0, "T2 不受影响")


# ⑥ 节拍：_seq 偶数实体只在偶 tick_count 决策（start 记奇偶）；运行中 goal 每 tick tick（20 tick = 20 次）
func test_eval_cadence() -> void:
	var e0 := _mob(Vector3(4.5, 0.1, 4.5), 0)
	e0._seq = 0
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	e0.add_goal(a, 3)
	var e1 := _mob(Vector3(6.5, 0.1, 4.5))
	e1._seq = 1
	var b := FakeGoal.new()
	b.controls = McGoal.MOVE
	e1.add_goal(b, 3)
	await _ticks(24)
	assert_true(a.n_start >= 1, "偶 seq 实体已启动")
	assert_eq(a.start_parity, 0, "偶 seq → 偶 tick_count 决策")
	assert_true(b.n_start >= 1, "奇 seq 实体已启动")
	assert_eq(b.start_parity, 1, "奇 seq → 奇 tick_count 决策")
	var t0 := a.n_tick
	await _ticks(20)
	assert_eq(a.n_tick - t0, 20, "运行中 goal 20 tick = tick 20 次")


# ⑦ nav_to：10 格平地 → 保护内 nav_finished(true)；高墙 → nav_finished(false) 且 is_on_floor 不变
func test_nav_flat() -> void:
	_fixture_floor()
	var e := _mob(Vector3(1.5, 0.1, 8.5), 0)
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	e.add_goal(a, 3)
	await _ticks(2)
	var t_us := 0  # t2:allow wall_clock
	var done := [false, false]
	var cb := func(reached: bool) -> void:
		done[0] = true
		done[1] = reached
	e.nav_finished.connect(cb)
	t_us = Time.get_ticks_usec()  # t2:allow wall_clock
	e.nav_to(Vector3(9.5, 0.1, 8.5))
	var guard := 0
	while not done[0] and guard < 60:
		await _ticks(1)
		guard += 1
	var us := Time.get_ticks_usec() - t_us  # t2:allow wall_clock
	print(" nav_to 平地 8 格：耗时 %d µs、%d tick 到点" % [us, guard])
	assert_true(done[0], "nav_finished 已发")
	assert_true(done[1], "平地到达 → true（%d tick）" % guard)
	assert_true(guard >= 10 and guard <= 40, "20–30 tick 量级到点（实测 %d）" % guard)


func test_nav_wall() -> void:
	_fixture_floor()
	var stone := Mc.blocks.state(&"minecraft:stone")
	assert_true(Mc.world.fill(Vector3i(5, 0, 0), Vector3i(1, 2, 16), stone) > 0, "2 格高墙")
	var e := _mob(Vector3(1.5, 0.1, 8.5), 0)
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	e.add_goal(a, 3)
	await _ticks(2)
	var done := [false, false]
	e.nav_finished.connect(func(reached: bool) -> void:
		done[0] = true
		done[1] = reached)
	e.nav_to(Vector3(9.5, 0.1, 8.5))
	var guard := 0
	while not done[0] and guard < 60:
		await _ticks(1)
		guard += 1
	assert_true(done[0], "nav_finished 已发")
	assert_false(done[1], "2 格高墙 → 不可达 false")
	assert_true(e.is_on_floor(), "is_on_floor 不变")


# stop_nav：清路径 + _wish 清零
func test_stop_nav() -> void:
	_fixture_floor()
	var e := _mob(Vector3(1.5, 0.1, 8.5), 0)
	var a := FakeGoal.new()
	a.controls = McGoal.MOVE
	e.add_goal(a, 3)
	await _ticks(2)
	e.nav_to(Vector3(9.5, 0.1, 8.5))
	e.stop_nav()
	assert_eq(e.get("_wish"), Vector3.ZERO, "stop_nav 后 _wish = 0")


# ⑧ 实例隔离：同 def spawn 两只 → goal 实例互不相同、属性互不影响；模板子资源运行后不被改写
func test_instance_isolation() -> void:
	var e1 := Mc.entities.spawn(&"test:mobg", Vector3(4.5, 0.1, 4.5))
	var e2 := Mc.entities.spawn(&"test:mobg", Vector3(6.5, 0.1, 4.5))
	assert_ne(e1, null)
	assert_ne(e2, null)
	if e1 == null or e2 == null:
		return
	var g1: McGoal = e1._selector._slots[0].goal
	var g2: McGoal = e2._selector._slots[0].goal
	assert_ne(g1, g2, "两实例 goal 不同对象")
	assert_ne(g1, e1.def.goals[0].goal, "实例 != 模板")
	g1.gain = 9
	assert_eq(g2.gain, 5, "实例 2 属性不受实例 1 影响")
	await _ticks(6)
	assert_true(g1.n_tick >= 1 and g2.n_tick >= 1, "两实例都在被 tick（互不串；计数差 = 启动刻差 ≤ 1）")
	assert_true(absi(g1.n_tick - g2.n_tick) <= 1, "tick 计数差 ≤ 1（错峰启动差 1 刻）")
	assert_eq((e1.def.goals[0].goal as FakeGoal).gain, 5, "模板子资源属性运行后不变")
	assert_eq((e1.def.goals[0].goal as FakeGoal).n_tick, 0, "模板不被 tick")


# ⑨ target()：data["target"] = 节点 → 返回该节点；清空 → null
func test_target_get() -> void:
	var e := _mob(Vector3(4.5, 0.1, 4.5), 0)
	var other := _mob(Vector3(6.5, 0.1, 4.5))
	assert_null(e.target(), "无目标 → null")
	e.data["target"] = other
	assert_eq(e.target(), other, "data[target] → 返回节点")
	e.data.erase("target")
	assert_null(e.target(), "清空 → null")
