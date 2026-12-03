## frame_scheduler.gd — internal
## 职责：帧调度器——两档预算、EDIT/STREAM 双车道、同 key 去重、stats（W2-06 基准唯一数据源）
## interface: push(lane, key, job) · cancel(key) · set_budget_usec(u) · pending() · remaining_usec()（内部，票 W2-07）· budget_usec / record / stats（车道常量 _LANE_EDIT/_LANE_STREAM 下划线：T2 禁 public/packs 引用非下划线常量）
## 依赖: Time.get_ticks_usec（墙钟只许出现在本文件，plan §1.4）、ProjectSettings 预算键
## 可测性: headless GUT tests/unit/test_frame_scheduler.gd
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
# 双车道队列：[{key, job}]；_queued: key → lane 做去重
var _queues: Array = [[], []]
var _queued: Dictionary = {}
# 本帧起始墙钟（remaining_usec 只读用；墙钟仍只此文件，计划 §1.4）
var _frame_t0: int = 0


func push(lane: int, key: String, job: Callable) -> void:
	if _queued.has(key):
		return
	var item := {"key": key, "job": job}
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
			var item: Dictionary = q.pop_front()
			_queued.erase(item.key)
			var jt := Time.get_ticks_usec()
			var job: Callable = item.job
			if job.is_valid():
				job.call()
			done += 1
			if Time.get_ticks_usec() - jt > budget_usec:
				over = true
	var last := Time.get_ticks_usec() - t0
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
