## mc_events.gd — public
## 职责：McEvents 事件总线服务（Mc.events）——订阅 / 派发，快照派发、递归限深、失效 handler 不中断（票 W1-04）
## interface: on(event, handler) -> int · once · off(id) · off_all(owner) · emit(event, args)
## 依赖: 无（纯总线）；引擎事件载荷契约见 engine-api §3.10
## 可测性: headless GUT tests/unit/test_events_hooks.gd
class_name McEvents
extends Node

const MAX_DEPTH := 4

# 欠账四：API §3.10 引擎事件名表（const 不计入 T1 的 M 预算）。VanillaPack / 第三层自定义事件
# 须带 `ns:` 前缀（如 `vanilla:furnace_progress`、`myth:round_won`），不带前缀且不在表内 → push_error
const EVENTS: Array[StringName] = [
	&"block_edited", &"block_broken",
	&"entity_spawned", &"entity_died", &"entity_hurt",
	&"player_changed", &"player_died", &"player_respawned",
	&"recipe_crafted", &"item_picked_up",
	&"item_damaged", &"item_broke",
	&"tick", &"phase_changed",
	&"save_loaded", &"save_saved", &"pack_loaded", &"pack_unloaded",
	&"world_started", &"world_ended",  # 票 W4-06：API §3.10 引擎事件（world_ended 本票补 emit）
	&"furnace_progress",  # 票 W5-03：API §3.10 登记 +1；载荷 [pos: Vector3i, burn: float, cook: float]（比例 0–1）
	&"explosion",  # 票 W8-02：API §3.10 登记 +1；载荷 [center: Vector3, power: float]（McWorld.explode 末尾发）
]

# StringName → Array[{id, handler, owner, once}]
var _subs: Dictionary = {}
var _next_id: int = 1
var _depth: Dictionary = {}
# 欠账四：最近一次 push_error 的消息（私有测试观测口，不新增公开成员）
var _last_error: String = ""


# 名表校验：在 EVENTS 内、或带 `ns:` 前缀（自定义事件）→ 合法；否则 push_error（不阻断）
func _check_name(event: StringName, where: String) -> bool:
	if EVENTS.has(event) or String(event).contains(":"):
		return true
	_last_error = "%s：未知事件名 %s（不在 EVENTS 名表且无 ns: 前缀）" % [where, event]
	push_error(_last_error)
	return false


func on(event: StringName, handler: Callable) -> int:
	return _add(event, handler, false)


func once(event: StringName, handler: Callable) -> int:
	return _add(event, handler, true)


func off(subscription_id: int) -> void:
	_off(subscription_id)


func off_all(owner: Object) -> void:
	if owner == null:
		return
	for event in _subs.keys():
		var arr: Array = _subs[event]
		for i in range(arr.size() - 1, -1, -1):
			if arr[i].owner == owner:
				arr.remove_at(i)


func emit(event: StringName, args: Array = []) -> void:
	# 欠账四：拼错名即报错（不静默）
	_check_name(event, "McEvents.emit")
	# 同名递归深度 > 4 → 报错并丢弃；先快照再派发（handler 里 on/off 安全）
	var d := int(_depth.get(event, 0))
	# 第 d+1 层；深度 > 4（即第 5 层）丢弃
	if d + 1 > MAX_DEPTH:
		_last_error = "McEvents.emit：事件 %s 递归深度超限，本次丢弃" % event
		push_error(_last_error)
		return
	_depth[event] = d + 1
	var snapshot: Array = (_subs.get(event, []) as Array).duplicate()
	for s in snapshot:
		var cb: Callable = s.handler
		if not cb.is_valid():
			push_warning("McEvents.emit：事件 %s 订阅 %d 的 handler 已失效，跳过" % [event, s.id])
			continue
		if s.once:
			_off(s.id)
		cb.callv(args)
	if d == 0:
		_depth.erase(event)
	else:
		_depth[event] = d


func _add(event: StringName, handler: Callable, once_flag: bool) -> int:
	# 欠账四：拼错名即报错（不静默）
	_check_name(event, "McEvents.on")
	if not _subs.has(event):
		_subs[event] = []
	var id := _next_id
	_next_id += 1
	_subs[event].append({
		"id": id,
		"handler": handler,
		"owner": handler.get_object(),
		"once": once_flag,
	})
	return id


func _off(subscription_id: int) -> void:
	for event in _subs.keys():
		var arr: Array = _subs[event]
		for i in range(arr.size() - 1, -1, -1):
			if arr[i].id == subscription_id:
				arr.remove_at(i)
