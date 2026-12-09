## test_frame_scheduler.gd — test
## 职责：W1-04 帧调度器用例 —— 预算不破、超额只计单 job、key 去重、双车道序、cancel、pending 归零；票 R2-06b STREAM 优先级（pri 升序 / 同 pri FIFO / 缺省 0 = 最高优先级）；票 R2-13 可续 job 4 例（续段回队首保 pri / 到切片预算让出且 loading 档不切 / cancel 续段 / 旧 job 不变）
## interface: test_budget / test_key_dedup / test_lane_order / test_cancel / test_over_budget / test_stream_priority_order / test_stream_priority_default_and_dedup / test_stream_priority_zero_is_highest / test_resumable_requeues_front_keeps_pri / test_slice_budget_yields / test_cancel_continuation / test_legacy_job_unchanged
## 依赖: internal/frame_scheduler.gd（preload）、GUT
## 可测性: headless GUT；判定 = 退出码 + junit
extends GutTest

const FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")

const BUDGET := 1000
const JOB_USEC := 300
# 票 W4-05 ⑧：忙等 job 在负载抖动下实测单帧可达 1900µs（判据意图不变 = 帧用时 < 预算 + 单 job 超额，松驰按实测抖动放宽）
const SINGLE_JOB_SLACK := 1500

var _sched: Node = null


func before_each() -> void:
	_sched = FrameScheduler.new()
	add_child_autofree(_sched)


# 忙等 job：耗时 ≥ JOB_USEC µs（tests/ 不受 T5 约束）
static func _busy_job(usec: int) -> Callable:
	return func() -> void:
		var t := Time.get_ticks_usec() # t2:allow wall_clock
		while Time.get_ticks_usec() - t < usec: # t2:allow wall_clock
			pass


func _run_frames(n: int) -> void:
	for i in range(n):
		await get_tree().process_frame


# 20 个各 ≥ 300 µs 的 job、预算 1000 → 每帧 last_usec < 预算 + 单 job 超额；
# S-02 新语义：帧总耗时 1200 > 预算 → over_budget_frames 每帧 +1（单 job 超额仍单独由 over 判）
func test_budget() -> void:
	_sched.set_budget_usec(BUDGET)
	for i in range(20):
		_sched.push(FrameScheduler._LANE_STREAM, "job_%d" % i, _busy_job(JOB_USEC))
	# 先放掉当前帧（process_frame 信号恢复点早于/晚于 _process 的实测对齐），再开 record 计满 10 个整帧
	await _run_frames(1)
	_sched.record = true
	await _run_frames(10)
	_sched.record = false
	assert_eq(_sched.stats.jobs_done, 20, "20 个 job 全部执行完")
	assert_eq(_sched.pending(), 0, "pending() 归零")
	var per_frame: PackedInt32Array = _sched.stats.per_frame
	assert_eq(per_frame.size(), 10, "record 只追加这 10 帧")
	for i in range(per_frame.size()):
		assert_lt(per_frame[i], BUDGET + SINGLE_JOB_SLACK,
			"帧 %d 用时 %d < 预算 + 单 job 超额" % [i, per_frame[i]])
	# S-02 新语义：帧总耗时（4×300=1200 > 预算 1000）也计超支；每帧 job 数随机器浮动 → 只断言非零
	assert_gt(_sched.stats.over_budget_frames, 0, "帧总耗时 > 预算 → 计超支帧（S-02）")


# 单 job 本身 > 预算 → over_budget_frames 才增长
func test_over_budget() -> void:
	_sched.set_budget_usec(100)
	_sched.push(FrameScheduler._LANE_STREAM, "big", _busy_job(JOB_USEC))
	await _run_frames(2)
	assert_gt(_sched.stats.over_budget_frames, 0, "单 job 300 µs > 预算 100 µs → 计超额帧")
	assert_eq(_sched.stats.jobs_done, 1, "job 开始后不打断")


# 同 key 推两次只执行一次
func test_key_dedup() -> void:
	var count := [0]
	var job := func() -> void:
		count[0] += 1
	_sched.push(FrameScheduler._LANE_STREAM, "same", job)
	_sched.push(FrameScheduler._LANE_STREAM, "same", job)
	assert_eq(_sched.pending(), 1, "同 key 在队 → 第二次忽略")
	await _run_frames(2)
	assert_eq(count[0], 1, "只执行一次")


# 后入队的 EDIT job 先于先入队的 STREAM job
func test_lane_order() -> void:
	var order: Array = []
	_sched.push(FrameScheduler._LANE_STREAM, "s1", func() -> void: order.append("s1"))
	_sched.push(FrameScheduler._LANE_EDIT, "e1", func() -> void: order.append("e1"))
	await _run_frames(1)
	assert_eq(order, ["e1", "s1"], "EDIT 车道先于 STREAM")


# cancel 后不执行
func test_cancel() -> void:
	var count := [0]
	var job := func() -> void:
		count[0] += 1
	_sched.push(FrameScheduler._LANE_STREAM, "gone", job)
	_sched.cancel("gone")
	assert_eq(_sched.pending(), 0, "cancel 后不在队")
	await _run_frames(2)
	assert_eq(count[0], 0, "cancel 后不执行")


# 票 R2-06b：STREAM 车道 pri 小者先出；同 pri 保持入队序（FIFO）
func test_stream_priority_order() -> void:
	var order: Array = []
	_sched.push(FrameScheduler._LANE_STREAM, "a5", func() -> void: order.append("a5"), 5)
	_sched.push(FrameScheduler._LANE_STREAM, "b1", func() -> void: order.append("b1"), 1)
	_sched.push(FrameScheduler._LANE_STREAM, "c1", func() -> void: order.append("c1"), 1)
	_sched.push(FrameScheduler._LANE_STREAM, "d3", func() -> void: order.append("d3"), 3)
	_sched.push(FrameScheduler._LANE_STREAM, "e1", func() -> void: order.append("e1"), 1)
	await _run_frames(1)
	assert_eq(order, ["b1", "c1", "e1", "d3", "a5"], "pri 升序；同 pri 1 保持入队序 b1 → c1 → e1")


# 票 R2-06b：pri 缺省 = 0 ⇒ 与旧行为一致（纯 FIFO）；同 key 重推不更新 pri 也不执行；EDIT 车道不受 pri 影响
func test_stream_priority_default_and_dedup() -> void:
	var order: Array = []
	_sched.push(FrameScheduler._LANE_STREAM, "x", func() -> void: order.append("x"))
	_sched.push(FrameScheduler._LANE_STREAM, "y", func() -> void: order.append("y"), 0)
	_sched.push(FrameScheduler._LANE_STREAM, "x", func() -> void: order.append("x2"), -7)  # 在队 → 忽略
	_sched.push(FrameScheduler._LANE_EDIT, "e", func() -> void: order.append("e"), 9)
	await _run_frames(1)
	assert_eq(order, ["e", "x", "y"], "EDIT 仍最先；STREAM 不带 pri 保持 FIFO；重复 key 不执行")
	_sched.push(FrameScheduler._LANE_STREAM, "z", func() -> void: pass)
	assert_eq(_sched._queues[FrameScheduler._LANE_STREAM][0].pri, 0, "队列项缺省 pri = 0")


# 票 R2-06b：pri = 0 = 「未标优先级 = 最高优先级」——队里已有 pri 3 / 5 时，后 push 的缺省 pri 项下一次先出
#（玩家编辑触发的重网格走 STREAM 车道不带 pri ⇒ 排在远处环的生成之前）
func test_stream_priority_zero_is_highest() -> void:
	var order: Array = []
	_sched.push(FrameScheduler._LANE_STREAM, "far3", func() -> void: order.append("far3"), 3)
	_sched.push(FrameScheduler._LANE_STREAM, "far5", func() -> void: order.append("far5"), 5)
	_sched.push(FrameScheduler._LANE_STREAM, "edit", func() -> void: order.append("edit"))  # 缺省 pri = 0
	await _run_frames(1)
	assert_eq(order, ["edit", "far3", "far5"], "缺省 pri（0）先于 pri 3 / 5；其后仍按 pri 升序")
	# 队首已是 pri 0 时走快路径 pop_front：结果与全扫描一致（0 恒为最小）
	_sched.clear()
	order.clear()
	_sched.push(FrameScheduler._LANE_STREAM, "edit2", func() -> void: order.append("edit2"))
	_sched.push(FrameScheduler._LANE_STREAM, "far1", func() -> void: order.append("far1"), 1)
	await _run_frames(1)
	assert_eq(order, ["edit2", "far1"], "队首 pri 0 快路径 = 最小 pri 先出")


# ===== 票 R2-13 ①：可续 job 4 例 =====

# 三段的可续 job：每次调用记一段并返回下一段，最后一段返回 null
class Seg extends RefCounted:
	var log: Array = []
	var busy_usec: int = 0
	var n: int = 0

	func next() -> Variant:
		log.append(n)
		n += 1
		if busy_usec > 0:
			var t := Time.get_ticks_usec() # t2:allow wall_clock
			while Time.get_ticks_usec() - t < busy_usec: # t2:allow wall_clock
				pass
		return Callable(self, "next") if n < 3 else null


func _three_segments(busy_usec: int) -> Seg:
	var s := Seg.new()
	s.busy_usec = busy_usec
	return s


# ① 续段回同车道队首、保 key 与 pri；同 key 重推被忽略；完成后只计 1 个 job、pending 归零
func test_resumable_requeues_front_keeps_pri() -> void:
	var order: Array = []
	var s := _three_segments(0)
	_sched.push(FrameScheduler._LANE_STREAM, "ra", Callable(s, "next"), 1)
	_sched.push(FrameScheduler._LANE_STREAM, "b", func() -> void: order.append("b"), 1)
	_sched.push(FrameScheduler._LANE_STREAM, "ra", func() -> void: order.append("ra-dup"), 0)  # 在队 → 忽略
	await _run_frames(1)
	assert_eq(s.log, [0, 1, 2], "三段都执行")
	assert_eq(order, ["b"], "同 key 重推不执行")
	assert_eq(_sched.stats.jobs_done, 2, "可续 job 完成只计 1 个（加 b）")
	assert_eq(_sched.pending(), 0, "完成后 pending 归零")


# ② 到切片预算让出：切片 200 µs、每段忙等 300 µs ⇒ 每帧只跑一段；loading 档（预算 = loading 档）不切片 ⇒ 一帧跑完
func test_slice_budget_yields() -> void:
	_sched.set_budget_usec(BUDGET)
	_sched.job_slice_usec = 200
	var s := _three_segments(JOB_USEC)
	_sched.push(FrameScheduler._LANE_STREAM, "r", Callable(s, "next"))
	await _run_frames(1)
	assert_eq(s.log.size(), 1, "第一帧只跑第一段（已到切片预算 200 µs）")
	assert_eq(_sched.pending(), 1, "续段在队，pending 不变")
	await _run_frames(1)
	assert_eq(s.log.size(), 2, "第二帧跑第二段")
	await _run_frames(2)
	assert_eq(s.log, [0, 1, 2], "三段跑完")
	# loading 档：预算 = loading 档 ⇒ slice_usec = 0、should_yield 恒假 ⇒ 一帧连跑
	_sched.set_budget_usec(_sched.loading_budget_usec)
	assert_eq(_sched.slice_usec(), 0, "loading 档切片预算 = 0（不切片）")
	var s2 := _three_segments(JOB_USEC)
	_sched.push(FrameScheduler._LANE_STREAM, "r2", Callable(s2, "next"))
	await _run_frames(1)
	assert_eq(s2.log, [0, 1, 2], "loading 档一帧连跑三段")
	_sched.set_budget_usec(BUDGET)


# ③ cancel 能取消续段：让出后 cancel(key) → 续段不再执行、pending 归零
func test_cancel_continuation() -> void:
	_sched.set_budget_usec(BUDGET)
	_sched.job_slice_usec = 200
	var s := _three_segments(JOB_USEC)
	_sched.push(FrameScheduler._LANE_STREAM, "rc", Callable(s, "next"))
	await _run_frames(1)
	assert_eq(s.log.size(), 1, "前置：第一段已跑、续段在队")
	_sched.cancel("rc")
	assert_eq(_sched.pending(), 0, "cancel 续段后不在队")
	await _run_frames(3)
	assert_eq(s.log.size(), 1, "续段不再执行")


# ④ 旧 job 行为不变：无返回值 / 返回非 Callable 的 job 一次跑完，不回队
func test_legacy_job_unchanged() -> void:
	var calls := [0, 0]
	_sched.push(FrameScheduler._LANE_STREAM, "void", func() -> void: calls[0] += 1)
	_sched.push(FrameScheduler._LANE_STREAM, "int", func() -> int:
		calls[1] += 1
		return 5)
	assert_eq(_sched.pending(), 2, "两 job 在队")
	await _run_frames(1)
	assert_eq(calls, [1, 1], "各执行一次")
	assert_eq(_sched.pending(), 0, "不回队")
	assert_eq(_sched.stats.jobs_done, 2, "各计 1 个")
