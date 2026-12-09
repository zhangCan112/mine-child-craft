## frame_scheduler.gd — internal
## 职责：帧调度器——两档预算、EDIT/STREAM 双车道、同 key 去重、stats（W2-06 基准唯一数据源）；STREAM 车道可选优先级 pri（小者先出，同 pri FIFO；票 R2-06b）；票 R2-13：可续 job（返回下一段 Callable → 回同车道队首，到切片预算让出；loading 档不切片）
## interface: push(lane, key, job, pri := 0) · cancel(key) · set_budget_usec(u) · pending() · remaining_usec()（内部，票 W2-07）· budget_usec / record / stats（车道常量 _LANE_EDIT/_LANE_STREAM 下划线：T2 禁 public/packs 引用非下划线常量）· trace（票 R2-03 剖析钩子）· static peak_job_usec / peak_frame_usec（F3 只读）· static should_yield() / slice_usec()（票 R2-13）
## 依赖: Time.get_ticks_usec（墙钟只许出现在本文件，plan §1.4）、ProjectSettings 预算键（frame_budget_usec / loading_budget_usec / job_slice_usec）
## 可测性: headless GUT tests/unit/test_frame_scheduler.gd（含 STREAM 优先级序 / 缺省 0 = 最高优先级，票 R2-06b；可续 job 4 例，票 R2-13）
extends Node

const _LANE_EDIT := 0
const _LANE_STREAM := 1

# 预算两档经 ProjectSettings 读入（A-02-补；缺省为工程登记的结构常量，t3_numbers.json file_allow）
var budget_usec: int = int(ProjectSettings.get_setting("mc/world/frame_budget_usec", 4000))
# loading 档预算（start_world 期间；票 W1-06 切档用）
var loading_budget_usec: int = int(ProjectSettings.get_setting("mc/world/loading_budget_usec", 12000))
var record: bool = false
var stats: Dictionary = {
	"last_usec": 0,
	"max_usec": 0,
	"frames": 0,
	"jobs_done": 0,
	# S-02：超支帧计数——单 job > 预算 或 本帧总耗时 > 预算 任一成立即 +1（W2-06 读此计数不漏累积超支）
	"over_budget_frames": 0,
	"per_frame": PackedInt32Array(),
}
# 票 R2-03：剖析钩子（tools/perf_probe 专用）——每 job 完成后回调 trace.call(key, usec, frame)；
# 缺省空 Callable = 每 job 只多一次 is_valid（走动档每帧 ≤ 数十个 job，< 10 µs）
var trace: Callable = Callable()
# 票 R2-03：滚动峰值（近 60 帧窗口：超窗或更大即覆写）——F3 调试屏经 preload 读 static，
# 不必穿 Mc.game._scheduler 缝（T8 基线不升）；stats.max_usec 是进程级单调值，loading 档 12 ms 预算污染它
static var peak_job_usec: int = 0
static var peak_frame_usec: int = 0
static var _peak_frame: int = 0
static var _peak_job_frame: int = 0
# 票 R2-03：近 _P95_N 帧调度耗时（job 合计）的 p95，每 _P95_EVERY 帧重算；F3 一行读
const _P95_N := 120  # t3:allow p95 窗口帧数（剖析结构常量，非玩法数值；票 R2-03）
const _P95_EVERY := 30  # t3:allow p95 重算周期帧数（剖析结构常量；票 R2-03）
static var p95_frame_usec: int = 0
static var _p95_ring := PackedInt32Array()
# 真·帧间隔 p95（近 _P95_N 帧；F3「frame p95」）与本节点上帧 t0
static var p95_interval_usec: int = 0
static var _p95_iring := PackedInt32Array()
var _prev_t0: int = 0
# 双车道队列：[{key, job, pri}]；_queued: key → lane 做去重
var _queues: Array = [[], []]
var _queued: Dictionary = {}
# 本帧起始墙钟（remaining_usec 只读用；墙钟仍只此文件，计划 §1.4）
var _frame_t0: int = 0
var _running: bool = false  # 正在 _process 内（should_yield 只在这期间为真）


# pri（票 R2-06b，只对 STREAM 车道生效）：环距等「越小越急」的整数，小者先出、同 pri 保持 FIFO。
# 语义：pri = 0 = 「未标优先级 = 最高优先级」（0 恒为最小值）⇒ 玩家编辑触发的重网格（不带 pri）排在远处环的
# 生成之前。EDIT 车道仍前插、每帧先排空，与本参数无关。同 key 已在队 → 忽略（不重复、不更新 pri）。
func push(lane: int, key: String, job: Callable, pri: int = 0) -> void:
	if _queued.has(key):
		return
	var item := {"key": key, "job": job, "pri": pri}
	if lane == _LANE_EDIT:
		_queues[_LANE_EDIT].push_front(item)
	else:
		_queues[_LANE_STREAM].append(item)
	_queued[key] = lane


func cancel(key: String) -> void:
	if not _queued.has(key):
		return
	var lane: int = _queued[key]
	var q: Array = _queues[lane]
	for i in range(q.size()):
		if q[i].key == key:
			q.remove_at(i)
			break
	_queued.erase(key)


func set_budget_usec(u: int) -> void:
	budget_usec = u


# 只读：本帧剩余预算 µs（内部；票 W2-07 批量 N 自适应用，可为负）
func remaining_usec() -> int:
	return budget_usec - (Time.get_ticks_usec() - _frame_t0)


func pending() -> int:
	return _queues[_LANE_EDIT].size() + _queues[_LANE_STREAM].size()


# 清空双车道（end_world 时丢弃残队）
func clear() -> void:
	_queues[_LANE_EDIT].clear()
	_queues[_LANE_STREAM].clear()
	_queued.clear()


# ===== 票 R2-13 ①：可续 job =====
# job 可以返回一个 Callable（下一段）而不是返回值：调度器把它放回同车道队首（保 key 与 pri、不重复计入 _queued），
# 并在本帧已用 ≥ 切片预算时停止继续执行、留到下一帧。job 内部用 should_yield() 决定是否让出。
# 切片预算 job_slice_usec：ProjectSettings mc/world/job_slice_usec（> 0 用之；缺省 0 = 走动预算的一半）；
# loading 档（预算 = loading_budget_usec，进场期）不切片——大 job 连跑，行为与之前一致。返回非 Callable 的旧 job 逐字节不变
var job_slice_usec: int = int(ProjectSettings.get_setting("mc/world/job_slice_usec", 0))
static var _inst = null  # should_yield 的静态入口指向当前实例（世界同时只有一个调度器）


func _ready() -> void:
	_inst = self


# 当前切片预算（µs）；0 = 不切片（loading 档）
func slice_usec() -> int:
	if budget_usec >= loading_budget_usec:
		return 0
	return job_slice_usec if job_slice_usec > 0 else budget_usec / 2


# 正在 _process 内执行 job？（streamer 的可续 job 被外部直接调用时据此决定一口气跑完而不是返回续段）
static func is_running() -> bool:
	return _inst != null and _inst._running


# 本帧调度器已用 ≥ 切片预算？（可续 job 在自然边界处问它决定是否让出；不在 _process 内或 loading 档恒为假）
static func should_yield() -> bool:
	if _inst == null or not _inst._running:
		return false
	var s: int = _inst.slice_usec()
	return s > 0 and Time.get_ticks_usec() - _inst._frame_t0 >= s


func _process(_delta: float) -> void:
	# 每帧：先排空 LANE_EDIT 再 LANE_STREAM；每个 job 开始前查剩余预算（开始后不打断）；
	# 可续 job 每段结束若已到切片预算 → 本帧不再执行任何 job（续段留在队首）
	_running = true
	var t0 := Time.get_ticks_usec()
	_frame_t0 = t0
	var done := 0
	var over := false
	var stop := false
	for lane: int in [_LANE_EDIT, _LANE_STREAM]:
		if stop:
			break
		var q: Array = _queues[lane]
		while not q.is_empty():
			if Time.get_ticks_usec() - t0 >= budget_usec:
				break
			# 取队首（EDIT 恒前插先出）；STREAM 取 pri 最小者：队首已是 0（= 最高优先级）即最小 → 直接出，不扫描，
			# 与全扫描结果一致（票 R2-06b；队列长几百，线性扫描即可，不引入堆）
			var item: Dictionary
			if lane == _LANE_EDIT or q[0].pri == 0:
				item = q.pop_front()
			else:
				var best: int = 0
				for i in range(1, q.size()):
					if q[i].pri < q[best].pri:
						best = i
				item = q[best]
				q.remove_at(best)
			var jt := Time.get_ticks_usec()
			var job: Callable = item.job
			var res: Variant = job.call() if job.is_valid() else null
			var continued := res is Callable and (res as Callable).is_valid()
			if continued:
				# 续段回队首：key / pri 不变，_queued 条目保留（同 key 同时刻只有一段在队）
				item.job = res
				q.push_front(item)
			else:
				_queued.erase(item.key)
				done += 1
			var ju := Time.get_ticks_usec() - jt
			if ju > budget_usec:
				over = true
			if trace.is_valid():
				trace.call(item.key, ju, stats.frames)
			if ju > peak_job_usec or stats.frames - _peak_job_frame > 60:
				peak_job_usec = ju
				_peak_job_frame = stats.frames
			if continued and should_yield():
				stop = true
				break
	var last := Time.get_ticks_usec() - t0
	_running = false
	if last > peak_frame_usec or stats.frames - _peak_frame > 60:
		peak_frame_usec = last
		_peak_frame = stats.frames
	# 票 R2-03：近 _P95_N 帧调度耗时环 → p95（每 _P95_EVERY 帧重算一次，F3 读 p95_frame_usec）
	_p95_ring.resize(_P95_N)
	_p95_iring.resize(_P95_N)
	_p95_ring[stats.frames % _P95_N] = last
	# 真·帧间隔（本帧 t0 − 上帧 t0，含渲染 / 物理 / 引擎）p95 —— F3「frame p95」
	if _prev_t0 > 0:
		_p95_iring[stats.frames % _P95_N] = maxi(t0 - _prev_t0, 0)
	_prev_t0 = t0
	if stats.frames % _P95_EVERY == 0:
		var s := _p95_ring.duplicate()
		s.sort()
		p95_frame_usec = s[(s.size() * 95) / 100]  # t3:allow p95 分位（剖析结构常量；票 R2-03）
		var si := _p95_iring.duplicate()
		si.sort()
		p95_interval_usec = si[(si.size() * 95) / 100]  # t3:allow p95 分位（剖析结构常量；票 R2-03）
	stats.frames += 1
	stats.jobs_done += done
	if over or last > budget_usec:
		stats.over_budget_frames += 1
	stats.last_usec = last
	if last > stats.max_usec:
		stats.max_usec = last
	if record:
		# Packed*Array 是 COW 值：从 Dictionary 取出追加后须写回
		var pf: PackedInt32Array = stats.per_frame
		pf.append(last)
		stats.per_frame = pf
