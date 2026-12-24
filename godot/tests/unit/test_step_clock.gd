extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

class Counter extends Node:
	var steps := 0

	func _physics_process(_delta: float) -> void:
		steps += 1

var _hog: FX.Hog = null
var _counter: Counter = null

func before_each() -> void:
	_hog = FX.Hog.new()
	add_child_autofree(_hog)
	_counter = Counter.new()
	add_child_autofree(_counter)

func test_steps_count_exact_physics_steps() -> void:
	await FX.steps(self, 0)
	var base := _counter.steps
	await FX.steps(self, 7)
	assert_eq(_counter.steps - base, 7, "空闲帧起算：恰好 7 步")
	await FX.steps(self, 1)
	assert_eq(_counter.steps - base, 8, "步首连续调用接着数")
	_hog.usec = 150000
	_hog.active = true
	base = _counter.steps
	await FX.steps(self, 25)
	_hog.active = false
	assert_eq(_counter.steps - base, 25, "一帧补跑多步时仍是恰好 25 步")
	assert_gt(float(_counter.steps - base) / float(maxi(_hog.frames, 1)), 2.0,
		"压载生效：平均每帧不止 2 步（%d 步 / %d 帧）" % [_counter.steps - base, _hog.frames])

func test_steps_same_total_under_slow_frames() -> void:
	await FX.steps(self, 0)
	var plain := _counter.steps
	await FX.steps(self, 40)
	plain = _counter.steps - plain
	for usec in [25000, 60000, 150000]:
		_hog.usec = usec
		_hog.frames = 0
		_hog.active = true
		await FX.steps(self, 1)
		var base := _counter.steps
		await FX.steps(self, 40)
		_hog.active = false
		assert_eq(_counter.steps - base, plain, "%d 微秒压载下 40 步与不压载一致" % usec)
		await FX.steps(self, 2)

func test_ticks_count_exact_clock_ticks() -> void:
	var t0: int = Mc.clock.tick_count
	await FX.ticks(self, 5)
	assert_eq(Mc.clock.tick_count - t0, 5, "不压载：恰好 5 刻")
	_hog.usec = 150000
	_hog.active = true
	t0 = Mc.clock.tick_count
	var base := _counter.steps
	await FX.ticks(self, 7)
	_hog.active = false
	assert_eq(Mc.clock.tick_count - t0, 7, "一帧补跑多步时恰好 7 刻")
	assert_between(_counter.steps - base, 20, 22, "7 刻折合 20 到 22 步（实测 %d）" % (_counter.steps - base))
