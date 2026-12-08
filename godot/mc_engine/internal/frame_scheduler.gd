## frame_scheduler.gd — internal
## 职责：帧调度器——两档预算、EDIT/STREAM 双车道、同 key 去重、stats（W2-06 基准唯一数据源）；STREAM 车道可选优先级 pri（小者先出，同 pri FIFO；票 R2-06b）
## interface: push(lane, key, job, pri := 0) · cancel(key) · set_budget_usec(u) · pending() · remaining_usec()（内部，票 W2-07）· budget_usec / record / stats（车道常量 _LANE_EDIT/_LANE_STREAM 下划线：T2 禁 public/packs 引用非下划线常量）· trace（票 R2-03 剖析钩子）· static peak_job_usec / peak_frame_usec（F3 只读）
## 依赖: Time.get_ticks_usec（墙钟只许出现在本文件，plan §1.4）、ProjectSettings 预算键
## 可测性: headless GUT tests/unit/test_frame_scheduler.gd（含 STREAM 优先级序 / 缺省 0 = 最高优先级，票 R2-06b）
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


func _process(_delta: float) -> void:
	# 每帧：先排空 LANE_EDIT 再 LANE_STREAM；每个 job 开始前查剩余预算（开始后不打断）
	var t0 := Time.get_ticks_usec()
	_frame_t0 = t0
	var done := 0
	var over := false
	for lane: int in [_LANE_EDIT, _LANE_STREAM]:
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
			_queued.erase(item.key)
			var jt := Time.get_ticks_usec()
			var job: Callable = item.job
			if job.is_valid():
				job.call()
			done += 1
			var ju := Time.get_ticks_usec() - jt
			if ju > budget_usec:
				over = true
			if trace.is_valid():
				trace.call(item.key, ju, stats.frames)
			if ju > peak_job_usec or stats.frames - _peak_job_frame > 60:
				peak_job_usec = ju
				_peak_job_frame = stats.frames
	var last := Time.get_ticks_usec() - t0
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
