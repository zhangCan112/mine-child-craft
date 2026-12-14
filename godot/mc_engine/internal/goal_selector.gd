extends RefCounted

const _AiTuning := preload("res://mc_engine/internal/ai_tuning.gd")

const EVAL_INTERVAL := 2

var _slots: Array[Dictionary] = []

func add(goal: McGoal, priority: int) -> void:
	var i := _slots.size()
	while i > 0 and int(_slots[i - 1].priority) > priority:
		i -= 1
	_slots.insert(i, {"goal": goal, "priority": priority, "running": false,
		"is_target": (goal as McGoal).controls == 0})

func remove(goal: McGoal, e: McEntity) -> void:
	for i in range(_slots.size() - 1, -1, -1):
		var s: Dictionary = _slots[i]
		if s.goal == goal:
			if s.running:
				(s.goal as McGoal).stop(e)
			_slots.remove_at(i)

func size() -> int:
	return _slots.size()

func tick(e: McEntity) -> void:
	for s in _slots:
		if s.running and not (s.goal as McGoal).can_continue(e):
			(s.goal as McGoal).stop(e)
			s.running = false
	var iv := _AiTuning.eval_interval(e, EVAL_INTERVAL)
	if iv > 0 and (Mc.clock.tick_count + e._seq) % iv == 0:
		_decide(e)
	for s in _slots:
		if s.running:
			(s.goal as McGoal).tick(e)

func _decide(e: McEntity) -> void:
	for s in _slots:
		if s.running or not s.is_target:
			continue
		var cur := _running_target()
		if not cur.is_empty() and int(s.priority) > int(cur.priority):
			continue
		if not (s.goal as McGoal).can_start(e):
			continue
		if not cur.is_empty():
			(cur.goal as McGoal).stop(e)
			cur.running = false
		(s.goal as McGoal).start(e)
		s.running = true
	for s in _slots:
		if s.running or s.is_target:
			continue
		var victims: Array[Dictionary] = []
		var blocked := false
		for r in _slots:
			if not r.running or r.goal == s.goal:
				continue
			if (s.goal as McGoal).controls & (r.goal as McGoal).controls == 0:
				continue
			if int(s.priority) < int(r.priority):
				victims.append(r)
			else:
				blocked = true
				break
		if blocked:
			continue
		if not (s.goal as McGoal).can_start(e):
			continue
		for v in victims:
			(v.goal as McGoal).stop(e)
			v.running = false
		(s.goal as McGoal).start(e)
		s.running = true

func _running_target() -> Dictionary:
	for r in _slots:
		if r.running and r.is_target:
			return r
	return {}
