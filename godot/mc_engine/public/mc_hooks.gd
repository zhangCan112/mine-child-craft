class_name McHooks
extends Node

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _RandomTick := preload("res://mc_engine/internal/random_tick.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")

var _entries: Array[Dictionary] = []
var _next_handle: int = 1
var _seq: int = 0
var _resolved: Dictionary = {}
var _by_hook: Dictionary = {}
var _cached_n: int = 0
var _rule_active_handle: int = -1
var _rt_active_handle: int = -1
var _cs_active_handle: int = -1

func _ready() -> void:
	_Rule.bind_entries(_entries)
	_RandomTick.bind_entries(_entries)
	_SpawnEngine.bind_entries(_entries)

func _exit_tree() -> void:
	_entries.clear()
	_by_hook.clear()
	_resolved.clear()
	_cached_n = 0
	_rule_active_handle = -1
	_rt_active_handle = -1
	_cs_active_handle = -1
	_Rule.clear_fast_table()
	_RandomTick.clear_filter()
	_SpawnEngine.set_vanilla_fast(false, -1)
	_Rule.bind_entries([])
	_RandomTick.bind_entries([])
	_SpawnEngine.bind_entries([])

func set_hook(hook: StringName, handler: Callable, priority := 0) -> int:
	if _entries.size() != _cached_n:
		_rebuild_all()
	var h := _next_handle
	_next_handle += 1
	var entry := {
		"handle": h,
		"hook": hook,
		"handler": handler,
		"priority": priority,
		"seq": _seq,
	}
	_entries.append(entry)
	_seq += 1
	_cached_n = _entries.size()
	var list: Array = _by_hook.get(hook, [])
	if list.is_empty():
		_by_hook[hook] = list
	list.append(entry)
	_recompute_hook(hook)
	_sync_rule_fast()
	return h

func reset(handle: int) -> void:
	if _entries.size() != _cached_n:
		_rebuild_all()
	var touched: Array[StringName] = []
	for i in range(_entries.size() - 1, -1, -1):
		if _entries[i].handle == handle:
			var hk: StringName = _entries[i].hook
			_entries.remove_at(i)
			if not touched.has(hk):
				touched.append(hk)
	_cached_n = _entries.size()
	for hk in touched:
		var list: Array = _by_hook.get(hk, [])
		for j in range(list.size() - 1, -1, -1):
			if list[j].handle == handle:
				list.remove_at(j)
		if list.is_empty():
			_by_hook.erase(hk)
			_resolved.erase(hk)
			if hk == &"rule":
				_rule_active_handle = -1
			elif hk == &"random_tick":
				_rt_active_handle = -1
			elif hk == &"can_spawn":
				_cs_active_handle = -1
		else:
			_recompute_hook(hk)
	_sync_rule_fast()

func get_hook(hook: StringName) -> Callable:
	if _entries.is_empty():
		if _cached_n != 0:
			_resolved.clear()
			_by_hook.clear()
			_cached_n = 0
			_rule_active_handle = -1
			_rt_active_handle = -1
			_cs_active_handle = -1
			_Rule.clear_fast_table()
			_RandomTick.clear_filter()
			_SpawnEngine.set_vanilla_fast(false, -1)
		return Callable()
	if _entries.size() != _cached_n:
		_rebuild_all()
	var cb_v: Variant = _resolved.get(hook)
	if cb_v == null:
		return Callable()
	var cb: Callable = cb_v
	if not cb.is_valid():
		return Callable()
	return cb

func _rebuild_all() -> void:
	_resolved.clear()
	_by_hook.clear()
	_rule_active_handle = -1
	_rt_active_handle = -1
	_cs_active_handle = -1
	for e in _entries:
		var hk: StringName = e.hook
		var list: Array = _by_hook.get(hk, [])
		if list.is_empty():
			_by_hook[hk] = list
		list.append(e)
	for hk: StringName in _by_hook.keys():
		_recompute_hook(hk)
	_cached_n = _entries.size()
	_sync_rule_fast()

func _recompute_hook(hook: StringName) -> void:
	var list: Array = _by_hook.get(hook, [])
	if list.is_empty():
		_resolved.erase(hook)
		if hook == &"rule":
			_rule_active_handle = -1
		elif hook == &"random_tick":
			_rt_active_handle = -1
		elif hook == &"can_spawn":
			_cs_active_handle = -1
		return
	var best: Dictionary = {}
	for e in list:
		if best.is_empty() \
				or e.priority < best.priority \
				or (e.priority == best.priority and e.seq > best.seq):
			best = e
	if best.is_empty():
		_resolved.erase(hook)
		if hook == &"rule":
			_rule_active_handle = -1
		elif hook == &"random_tick":
			_rt_active_handle = -1
		elif hook == &"can_spawn":
			_cs_active_handle = -1
		return
	_resolved[hook] = best.handler
	if hook == &"rule":
		_rule_active_handle = int(best.handle)
	elif hook == &"random_tick":
		_rt_active_handle = int(best.handle)
	elif hook == &"can_spawn":
		_cs_active_handle = int(best.handle)

func _sync_rule_fast() -> void:
	if _rule_active_handle > 0 and has_meta(&"rule_fast_table"):
		var meta_v: Variant = get_meta(&"rule_fast_table")
		if meta_v is Array and (meta_v as Array).size() == 2:
			var arr: Array = meta_v
			if int(arr[0]) == _rule_active_handle and arr[1] is Dictionary:
				_Rule.set_fast_table(arr[1] as Dictionary, _entries.size())
			else:
				_Rule.clear_fast_table()
		else:
			_Rule.clear_fast_table()
	else:
		_Rule.clear_fast_table()
	if _rt_active_handle > 0 and has_meta(&"random_tick_filter"):
		var rtm_v: Variant = get_meta(&"random_tick_filter")
		if rtm_v is Array and (rtm_v as Array).size() == 2:
			var rta: Array = rtm_v
			if int(rta[0]) == _rt_active_handle and rta[1] is Dictionary:
				_RandomTick.set_filter(rta[1] as Dictionary, _entries.size())
			else:
				_RandomTick.clear_filter()
		else:
			_RandomTick.clear_filter()
	else:
		_RandomTick.clear_filter()
	if _cs_active_handle > 0 and has_meta(&"can_spawn_vanilla_handle") \
			and int(get_meta(&"can_spawn_vanilla_handle")) == _cs_active_handle:
		_SpawnEngine.set_vanilla_fast(true, _entries.size())
	else:
		_SpawnEngine.set_vanilla_fast(false, -1)
