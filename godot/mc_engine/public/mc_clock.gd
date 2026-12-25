class_name McClock
extends Node

signal tick(n: int)
signal phase_changed(phase: StringName)

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const PHYSICS_FRAMES_PER_TICK := 3

var _frames: int = 0
var _next_id: int = 1
var _sched_seq: int = 0
var _phase: StringName = &""

var _scheduled: Array[Dictionary] = []

var tick_count: int = 0
var time_of_day: int = 0

func _init() -> void:
	process_mode = Node.PROCESS_MODE_PAUSABLE
	Mc.events.on(&"world_ended", _on_world_ended)

func _on_world_ended() -> void:
	_scheduled.clear()

func sky_light_factor() -> float:
	var curve_v: Variant = _Rule.value(&"daylight_curve")
	if not (curve_v is Array) or (curve_v as Array).is_empty():
		return 1.0
	var pts: Array = curve_v
	var n := pts.size()
	var tod := float(time_of_day)
	var last_t := float(pts[n - 1][0])
	var last_f := float(pts[n - 1][1])
	var dt := _day_ticks()
	if dt > 0 and tod > last_t:
		var span := float(dt) - last_t
		if span <= 0:
			return last_f
		var k := (tod - last_t) / span
		return last_f + (float(pts[0][1]) - last_f) * k
	for i in range(n - 1):
		var t0 := float(pts[i][0])
		var t1 := float(pts[i + 1][0])
		if tod >= t0 and tod <= t1:
			if t1 <= t0:
				return float(pts[i][1])
			var k := (tod - t0) / (t1 - t0)
			return float(pts[i][1]) + (float(pts[i + 1][1]) - float(pts[i][1])) * k
	return last_f

func schedule(delay_ticks: int, callback: Callable) -> int:
	var d := delay_ticks if delay_ticks > 0 else 1
	var id := _next_id
	_next_id += 1
	_scheduled.append({
		"due": tick_count + d,
		"seq": _sched_seq,
		"id": id,
		"cb": callback,
	})
	_sched_seq += 1
	return id

func cancel(id: int) -> void:
	for i in range(_scheduled.size() - 1, -1, -1):
		if _scheduled[i].id == id:
			_scheduled.remove_at(i)
			return

func set_time_of_day(t: int) -> void:
	var dt := _day_ticks()
	if dt <= 0:
		return
	var cur := tick_count % dt
	if cur == t:
		return
	tick_count += (t - cur + dt) % dt
	_sync_time_of_day(dt)
	if bool(_Rule.read(&"do_daylight_cycle", true)):
		_check_phase()

func _physics_process(_delta: float) -> void:
	_frames += 1
	if _frames < PHYSICS_FRAMES_PER_TICK:
		return
	_frames = 0
	_tick()

func _tick() -> void:
	tick_count += 1
	var dt := _day_ticks()
	if dt <= 0 or bool(_Rule.read(&"do_daylight_cycle", true)):
		_sync_time_of_day(dt)
	_run_due()
	tick.emit(tick_count)
	Mc.events.emit(&"tick", [tick_count])
	_check_phase()

func _sync_time_of_day(dt: int) -> void:
	time_of_day = tick_count % dt if dt > 0 else tick_count

func _run_due() -> void:
	if _scheduled.is_empty():
		return
	_scheduled.sort_custom(_due_less)
	while not _scheduled.is_empty() and _scheduled[0].due <= tick_count:
		var item: Dictionary = _scheduled.pop_front()
		var cb: Callable = item.cb
		if cb.is_valid():
			cb.call()

func _due_less(a: Dictionary, b: Dictionary) -> bool:
	if a.due != b.due:
		return a.due < b.due
	return a.seq < b.seq

func _check_phase() -> void:
	var phases_v: Variant = _Rule.value(&"day_phases")
	var dt := _day_ticks()
	if not (phases_v is Dictionary) or (phases_v as Dictionary).is_empty() or dt <= 0:
		_phase = &"day"
		return
	var p: Dictionary = phases_v
	var ss := int(p.get("sunset_start", 0))
	var ns := int(p.get("night_start", 0))
	var rs := int(p.get("sunrise_start", 0))
	var tod := time_of_day
	var next_phase := &"day"
	if tod >= rs:
		next_phase = &"sunrise"
	elif tod >= ns:
		next_phase = &"night"
	elif tod >= ss:
		next_phase = &"sunset"
	if next_phase != _phase:
		_phase = next_phase
		phase_changed.emit(next_phase)
		if bool(_Rule.read(&"do_daylight_cycle", true)):
			Mc.events.emit(&"phase_changed", [next_phase, time_of_day])

func _day_ticks() -> int:
	var v: Variant = _Rule.value(&"day_ticks")
	return int(v)
