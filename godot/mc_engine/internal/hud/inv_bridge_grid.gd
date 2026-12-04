## inv_bridge_grid.gd — internal
## 职责：二维镜像桥——Wyvernbox GridInventory 子类，语义同 inv_bridge.gd（主格 9×3 / 合成 2×2、3×3 用；票 W3-01 契约 3）
## interface: setup(src, offset, cols, rows) · unbind()（无 class_name，仅 preload）
## 依赖: inv_mirror.gd、McInventory、addons/wyvernbox/inventories/grid_inventory.gd
## 可测性: headless GUT tests/unit/test_inv_bridge.gd
## 禁止事项: 同 inv_bridge.gd（_busy 守卫防回环）
extends "res://addons/wyvernbox/inventories/grid_inventory.gd"

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")

var _src: McInventory = null
var _offset: int = 0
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


# 建桥初帧 pull（置 _busy：pull 中间态会发三信号，无守卫时 push 清槽，实测踩坑，同 inv_bridge.gd）
func pull_now() -> void:
	_busy = true
	_Mirror.pull(self, _src, _offset, width)
	_busy = false


# 镜像被视图操作 → push 回真值（守卫内置位，防 changed 回环）
func _on_mutated(_a: Variant = null, _b: Variant = null) -> void:
	if _busy or _src == null:
		return
	_busy = true
	_Mirror.push(self, _src, _offset)
	_busy = false


# 外部变化 → pull 重建镜像（守卫内置位，clear 的三信号不再 push）
func _on_src_changed() -> void:
	if _busy or _src == null:
		return
	_busy = true
	_Mirror.pull(self, _src, _offset, width)
	_busy = false
