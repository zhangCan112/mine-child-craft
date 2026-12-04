## test_events_hooks.gd — test
## 职责：W1-04 McEvents / McHooks / rule_defaults 用例 —— on/once/off、off_all、递归限深、失效 handler、钩子赢家、rule 缺省
## interface: test_events_basics / test_off_all / test_recursion_limit / test_invalid_handler / test_hooks_winner / test_rule_defaults
## 依赖: Mc（门面 autoload）、internal/rule_defaults.gd、GUT
## 可测性: headless GUT；判定 = 退出码 + junit
extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var _rule_handles: Array[int] = []
var _sub_ids: Array[int] = []


func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	for id in _sub_ids:
		Mc.events.off(id)
	_sub_ids.clear()


func _on(event: StringName, handler: Callable) -> int:
	var id := Mc.events.on(event, handler)
	_sub_ids.append(id)
	return id


func _set_rule(table: Dictionary) -> void:
	var h := Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d))
	_rule_handles.append(h)


# push_error 观测隔离：把此前累积的报错标记已处理，防跨用例污染 GUT 错误计数（欠账四名守卫后必要）
func _swallow_errors() -> void:
	for err in get_errors():
		err.handled = true


# 计数用 owner 对象：独立实例 + 独立方法，便于 off_all / 钩子赢家比对
class Counter:
	var hits := 0
	func m1() -> void:
		hits += 1
	func m2() -> void:
		hits += 1
	func m3() -> void:
		hits += 1


func test_events_basics() -> void:
	_swallow_errors()
	var c := Counter.new()
	var c2 := Counter.new()
	# on：每次 emit 都派发（欠账四：自定义事件名须带 ns: 前缀）
	_on(&"gut:e1", Callable(c, "m1"))
	Mc.events.emit(&"gut:e1")
	Mc.events.emit(&"gut:e1")
	assert_eq(c.hits, 2, "on 每次 emit 都派发")
	# once：只派发一次
	var id := Mc.events.once(&"gut:e1", Callable(c2, "m2"))
	Mc.events.emit(&"gut:e1")
	Mc.events.emit(&"gut:e1")
	assert_eq(c.hits, 4, "on 订阅不受 once 影响")
	assert_eq(c2.hits, 1, "once 第二次不再派发")
	# off：退订后不再派发
	Mc.events.off(id)
	Mc.events.emit(&"gut:e1")
	assert_eq(c.hits, 5, "off 只影响被退订者")
	assert_eq(c2.hits, 1, "off 后 once 不再派发")


# off_all(owner) 只删该 owner 的订阅
func test_off_all() -> void:
	_swallow_errors()
	var c1 := Counter.new()
	var c2 := Counter.new()
	_on(&"gut:e2", Callable(c1, "m1"))
	_on(&"gut:e2", Callable(c2, "m2"))
	Mc.events.off_all(c1)
	Mc.events.emit(&"gut:e2")
	assert_eq(c1.hits, 0, "off_all 后 c1 不再派发")
	assert_eq(c2.hits, 1, "off_all 只删该 owner，c2 保留")


# handler 内 emit 同名 5 层 → 第 5 次报错丢弃，计数为 4
func test_recursion_limit() -> void:
	_swallow_errors()
	var count := [0]
	var h := func() -> void:
		count[0] += 1
		Mc.events.emit(&"gut:rec")
	_on(&"gut:rec", h)
	Mc.events.emit(&"gut:rec")
	assert_eq(count[0], 4, "递归深度 > 4 丢弃：同名只派发 4 次")
	assert_push_error_count(1, "第 5 层 push_error 丢弃")


# 失效 Callable 不中断后续 handler
func test_invalid_handler() -> void:
	_swallow_errors()
	var c := Counter.new()
	var dead := Node.new()
	_on(&"gut:e3", Callable(dead, "m1"))
	dead.free()
	_on(&"gut:e3", Callable(c, "m1"))
	Mc.events.emit(&"gut:e3")
	assert_eq(c.hits, 1, "无效 handler 跳过，后续 handler 照常")


# 钩子赢家：priority 最小者赢；同级后注册者赢；reset 后回到此前赢家
func test_hooks_winner() -> void:
	var c1 := Counter.new()
	var c2 := Counter.new()
	var c3 := Counter.new()
	var h1 := Mc.hooks.set_hook(&"h", Callable(c1, "m1"), 0)
	var h2 := Mc.hooks.set_hook(&"h", Callable(c2, "m2"), -10)
	var h3 := Mc.hooks.set_hook(&"h", Callable(c3, "m3"), 0)
	assert_eq(Mc.hooks.get_hook(&"h"), Callable(c2, "m2"), "priority -10 者赢")
	Mc.hooks.reset(h2)
	assert_eq(Mc.hooks.get_hook(&"h"), Callable(c3, "m3"), "reset 后同级后注册者（h3）赢")
	Mc.hooks.reset(h3)
	assert_eq(Mc.hooks.get_hook(&"h"), Callable(c1, "m1"), "再 reset h3 → 首个 h1 赢")
	Mc.hooks.reset(h1)
	assert_eq(Mc.hooks.get_hook(&"h"), Callable(), "全 reset → 空 Callable")


# rule 缺省：零包回缺省表 / default；注册 rule 后回表值
func test_rule_defaults() -> void:
	_swallow_errors()
	# 零包（无 rule 钩子赢家）
	assert_eq(Rule.read(&"x", 7), 7, "Rule.read 未知名 → default")
	assert_almost_eq(Rule.value(&"gravity"), 0.5, 0.0001, "零包 gravity 缺省 0.5")
	assert_null(Rule.value(&"no_such_key"), "未知名且无 default → null（欠账四：已 push_error，此处隔离计数）")
	_swallow_errors()
	# 注册 rule 表
	_set_rule({"x": 42, "gravity": 0.08})
	assert_eq(Rule.read(&"x", 7), 42, "注册后回表值")
	assert_almost_eq(Rule.value(&"gravity"), 0.08, 0.0001, "注册后覆盖缺省")
	assert_eq(Rule.read(&"y", 7), 7, "表未知名仍回 default")
