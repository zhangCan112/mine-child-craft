## goal_selector.gd — internal
## 职责：goal-selector（票 W7-02 契约 2）：单列表、每 2 tick 按 _seq 奇偶错峰决策、标志互斥、优先级抢占（同优先级永不互替）、
##   目标锁（controls = 0 的 goal 同刻最多运行一个，优先级 ≤ 运行中目标才替换）、运行中 goal 每刻 tick（决策刻也 tick）
## interface: add / remove / size / tick（每实体一实例，挂 McEntity._selector；非公开面，public/ 不出现本类型名）
## 依赖: Mc（门面：clock.tick_count）、McEntity（_seq / tick 回调）、McGoal
## 可测性: headless GUT（tests/unit/test_goal_selector.gd 白盒经 obj.get("_slots") 读槽）
## 禁止事项: 无 class_name（T2）；决策序锁死 = ① can_continue → ②②③ 决策（启动 / 目标锁 / 抢占）→ ④ tick；
##   抢占条件 = priority 严格更小 + 标志有交集 + can_start 真，priority == 永不抢占
extends RefCounted

# 错峰评估间隔（结构常量，票 W7-02 契约：每 2 tick 决策一次，(tick_count + e._seq) % 2 == 0 的刻评估）
const EVAL_INTERVAL := 2

# 槽表：[{goal, priority, running, is_target}]，按 priority 升序、同 priority 尾插（加入序）
var _slots: Array[Dictionary] = []


# 按优先级升序插入（同 priority 尾插保持加入序）
func add(goal: McGoal, priority: int) -> void:
	var i := _slots.size()
	while i > 0 and int(_slots[i - 1].priority) > priority:
		i -= 1
	_slots.insert(i, {"goal": goal, "priority": priority, "running": false,
		"is_target": (goal as McGoal).controls == 0})


# 移除（运行中先 stop；entity 提供 stop 上下文）
func remove(goal: McGoal, e: McEntity) -> void:
	for i in range(_slots.size() - 1, -1, -1):
		var s: Dictionary = _slots[i]
		if s.goal == goal:
			if s.running:
				(s.goal as McGoal).stop(e)
			_slots.remove_at(i)


func size() -> int:
	return _slots.size()


# 每刻调（Mc.clock.tick → McEntity._on_clock_tick）：① can_continue → ② 决策（错峰）→ ③ 运行中逐个 tick
func tick(e: McEntity) -> void:
	for s in _slots:
		if s.running and not (s.goal as McGoal).can_continue(e):
			(s.goal as McGoal).stop(e)
			s.running = false
	if (Mc.clock.tick_count + e._seq) % EVAL_INTERVAL == 0:
		_decide(e)
	for s in _slots:
		if s.running:
			(s.goal as McGoal).tick(e)


# 决策序：② 非冲突启动 / 目标锁替换 → ③ 抢占（priority 严格更小 + 标志交集）；一次决策可抢占多个低优先级，
# 按升序遍历天然保证"抢占后本刻不再被反抢"（更小优先级的槽排在后面且 priority == 永不抢占）
func _decide(e: McEntity) -> void:
	for s in _slots:
		if s.running or not (s.goal as McGoal).can_start(e):
			continue
		if s.is_target:
			# 目标锁：新目标 goal 的 priority ≤ 运行中目标 goal → stop 旧、start 新；反之不抢
			var cur := _running_target()
			if not cur.is_empty() and int(s.priority) > int(cur.priority):
				continue
			if not cur.is_empty():
				(cur.goal as McGoal).stop(e)
				cur.running = false
			(s.goal as McGoal).start(e)
			s.running = true
		elif not _conflicts(s):
			(s.goal as McGoal).start(e)
			s.running = true
	for s in _slots:
		if s.running or s.is_target or not (s.goal as McGoal).can_start(e):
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
		for v in victims:
			(v.goal as McGoal).stop(e)
			v.running = false
		(s.goal as McGoal).start(e)
		s.running = true


# 冲突判定：与任一运行中槽标志有交集，或两者皆目标 goal（目标锁互斥由 _decide 替换分支处理）
func _conflicts(s: Dictionary) -> bool:
	for r in _slots:
		if not r.running:
			continue
		if (s.goal as McGoal).controls & (r.goal as McGoal).controls != 0:
			return true
		if s.is_target and r.is_target:
			return true
	return false


# 运行中的目标 goal 槽（至多一个；无 → 空字典）
func _running_target() -> Dictionary:
	for r in _slots:
		if r.running and r.is_target:
			return r
	return {}
