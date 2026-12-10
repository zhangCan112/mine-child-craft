class_name McHooks
extends Node

var _entries: Array[Dictionary] = []
var _next_handle: int = 1
var _seq: int = 0

func set_hook(hook: StringName, handler: Callable, priority := 0) -> int:
	var h := _next_handle
	_next_handle += 1
	_entries.append({
		"handle": h,
		"hook": hook,
		"handler": handler,
		"priority": priority,
		"seq": _seq,
	})
	_seq += 1
	return h

func reset(handle: int) -> void:
	for i in range(_entries.size() - 1, -1, -1):
		if _entries[i].handle == handle:
			_entries.remove_at(i)

func get_hook(hook: StringName) -> Callable:
	var best: Dictionary = {}
	for e in _entries:
		if e.hook != hook:
			continue
		if best.is_empty() \
				or e.priority < best.priority \
				or (e.priority == best.priority and e.seq > best.seq):
			best = e
	if best.is_empty():
		return Callable()
	var cb: Callable = best.handler
	if not cb.is_valid():
		return Callable()
	return cb
