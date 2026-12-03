## mc_hooks.gd — public
## 职责：McHooks 策略钩子 / 规则点服务（Mc.hooks）——每钩子唯一赢家，priority 小者优先（票 W1-04）
## interface: set_hook(hook, handler, priority) -> int · reset(handle) · get_hook(hook) -> Callable
##   （偏差：API §3.11 字面名 set/get 与 Object 原生方法冲突，Godot 4.7 Parse Error，改 set_hook/get_hook）
## 依赖: 无（纯登记表）；rule 数值读取走 internal/rule_defaults.gd
## 可测性: headless GUT tests/unit/test_events_hooks.gd
class_name McHooks
extends Node

# 登记表：[{handle, hook, handler, priority, seq}]；seq = 全局注册序，同级后注册者赢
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
	# 赢家 = priority 最小者；同级取 seq 最大（后注册者赢）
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
