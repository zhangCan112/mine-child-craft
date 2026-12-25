extends Node

const _LANE_EDIT := 0
const _LANE_STREAM := 1

var budget_usec: int = int(ProjectSettings.get_setting("mc/world/frame_budget_usec", 4000))

var loading_budget_usec: int = int(ProjectSettings.get_setting("mc/world/loading_budget_usec", 12000))
var record: bool = false
var stats: Dictionary = {
	"last_usec": 0,
	"max_usec": 0,
	"frames": 0,
	"jobs_done": 0,
	"over_budget_frames": 0,
	"per_frame": PackedInt32Array(),
}

var trace: Callable = Callable()

static var peak_job_usec: int = 0
static var peak_frame_usec: int = 0
static var _peak_frame: int = 0
static var _peak_job_frame: int = 0

const _P95_N := 120
const _P95_EVERY := 30
static var p95_frame_usec: int = 0
static var _p95_ring := PackedInt32Array()

static var p95_interval_usec: int = 0
static var _p95_iring := PackedInt32Array()
var _prev_t0: int = 0

var _queues: Array = [[], []]
var _queued: Dictionary = {}

var _frame_t0: int = 0
var _running: bool = false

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

func remaining_usec() -> int:
	return budget_usec - (Time.get_ticks_usec() - _frame_t0)

func pending() -> int:
	return _queues[_LANE_EDIT].size() + _queues[_LANE_STREAM].size()

func clear() -> void:
	_queues[_LANE_EDIT].clear()
	_queues[_LANE_STREAM].clear()
	_queued.clear()

var job_slice_usec: int = int(ProjectSettings.get_setting("mc/world/job_slice_usec", 0))
static var _inst = null

func _ready() -> void:
	_inst = self

func slice_usec() -> int:
	if budget_usec >= loading_budget_usec:
		return 0
	return job_slice_usec if job_slice_usec > 0 else budget_usec / 2

static func is_running() -> bool:
	return _inst != null and _inst._running

static func should_yield() -> bool:
	if _inst == null or not _inst._running:
		return false
	var s: int = _inst.slice_usec()
	return s > 0 and Time.get_ticks_usec() - _inst._frame_t0 >= s

func _process(_delta: float) -> void:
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
	_p95_ring.resize(_P95_N)
	_p95_iring.resize(_P95_N)
	_p95_ring[stats.frames % _P95_N] = last
	if _prev_t0 > 0:
		_p95_iring[stats.frames % _P95_N] = maxi(t0 - _prev_t0, 0)
	_prev_t0 = t0
	if stats.frames % _P95_EVERY == 0:
		var s := _p95_ring.duplicate()
		s.sort()
		p95_frame_usec = s[(s.size() * 95) / 100]
		var si := _p95_iring.duplicate()
		si.sort()
		p95_interval_usec = si[(si.size() * 95) / 100]
	stats.frames += 1
	stats.jobs_done += done
	if over or last > budget_usec:
		stats.over_budget_frames += 1
	stats.last_usec = last
	if last > stats.max_usec:
		stats.max_usec = last
	if record:
		var pf: PackedInt32Array = stats.per_frame
		pf.append(last)
		stats.per_frame = pf
