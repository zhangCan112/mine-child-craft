extends "res://addons/wyvernbox/inventories/grid_inventory.gd"

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")

var _src: McInventory = null
var _offset: int = 0
var _snap: Array = []
var _busy: bool = false

func setup(src: McInventory, offset: int, cols: int, rows: int) -> void:
	_src = src
	_offset = offset
	width = cols
	height = rows
	item_stack_added.connect(_on_mutated)
	item_stack_changed.connect(_on_mutated)
	item_stack_removed.connect(_on_mutated)
	src.changed.connect(_on_src_changed)

func unbind() -> void:
	if item_stack_added.is_connected(_on_mutated):
		item_stack_added.disconnect(_on_mutated)
	if item_stack_changed.is_connected(_on_mutated):
		item_stack_changed.disconnect(_on_mutated)
	if item_stack_removed.is_connected(_on_mutated):
		item_stack_removed.disconnect(_on_mutated)
	if _src != null and _src.changed.is_connected(_on_src_changed):
		_src.changed.disconnect(_on_src_changed)
	_src = null
	_snap = []

func pull_now() -> void:
	_busy = true
	_Mirror.pull(self, _src, _offset, width)
	_snap = _Mirror.snapshot(self)
	_busy = false

func _on_mutated(_a: Variant = null, _b: Variant = null) -> void:
	if _busy or _src == null:
		return
	_busy = true
	_Mirror.push(self, _src, _offset, _snap)
	_busy = false

func _on_src_changed() -> void:
	if _busy or _src == null:
		return
	pull_now()
