class_name McEvents
extends Node

const MAX_DEPTH := 4

const EVENTS: Array[StringName] = [
	&"block_edited", &"block_broken",
	&"entity_spawned", &"entity_died", &"entity_hurt",
	&"player_changed", &"player_died", &"player_respawned",
	&"recipe_crafted", &"item_picked_up",
	&"item_damaged", &"item_broke",
	&"tick", &"phase_changed",
	&"save_loaded", &"save_saved", &"pack_loaded", &"pack_unloaded",
	&"world_started", &"world_ended",
	&"furnace_progress",
	&"explosion", &"block_group_broken",
	&"weather_changed", &"lightning_struck", &"view_changed",
	&"chat_command", &"gamerule_changed", &"player_slept",
	&"layer_changed", &"advancement_earned", &"vibration",
]

const _EVENT_SET: Dictionary = {
	&"block_edited": true, &"block_broken": true,
	&"entity_spawned": true, &"entity_died": true, &"entity_hurt": true,
	&"player_changed": true, &"player_died": true, &"player_respawned": true,
	&"recipe_crafted": true, &"item_picked_up": true,
	&"item_damaged": true, &"item_broke": true,
	&"tick": true, &"phase_changed": true,
	&"save_loaded": true, &"save_saved": true, &"pack_loaded": true, &"pack_unloaded": true,
	&"world_started": true, &"world_ended": true,
	&"furnace_progress": true,
	&"explosion": true, &"block_group_broken": true,
	&"weather_changed": true, &"lightning_struck": true, &"view_changed": true,
	&"chat_command": true, &"gamerule_changed": true, &"player_slept": true,
	&"layer_changed": true, &"advancement_earned": true, &"vibration": true,
}

var _subs: Dictionary = {}
var _next_id: int = 1
var _depth: Dictionary = {}

var _last_error: String = ""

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
	if not _EVENT_SET.has(event):
		_check_name(event, "McEvents.emit")
	var subs_v: Variant = _subs.get(event)
	if subs_v == null:
		return
	var arr: Array = subs_v
	var n := arr.size()
	if n == 0:
		return
	var d := int(_depth.get(event, 0))
	if d + 1 > MAX_DEPTH:
		_last_error = "McEvents.emit：事件 %s 递归深度超限，本次丢弃" % event
		push_error(_last_error)
		return
	_depth[event] = d + 1
	if n == 1 and not bool(arr[0].once):
		var cb0: Callable = arr[0].handler
		if cb0.is_valid():
			cb0.callv(args)
		else:
			push_warning("McEvents.emit：事件 %s 订阅 %d 的 handler 已失效，跳过" % [event, arr[0].id])
	else:
		var snapshot: Array = arr.duplicate()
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
