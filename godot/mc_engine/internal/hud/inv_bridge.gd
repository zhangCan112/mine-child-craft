## inv_bridge.gd — internal
## 职责：一维镜像桥——Wyvernbox Inventory 子类，开屏期间把自身变化 push 回 McInventory、外部变化 pull 进来（票 W3-01 契约 3）
## interface: setup(src, offset, size) · unbind()（无 class_name，仅 preload；快捷栏 9 / 熔炉 3 / 结果 1 用）
## 依赖: inv_mirror.gd、McInventory、addons/wyvernbox/inventories/inventory.gd
## 可测性: headless GUT tests/unit/test_inv_bridge.gd
## 禁止事项: 不自发写盘（autosave 由视图关）；_busy 守卫防 changed 回环
extends "res://addons/wyvernbox/inventories/inventory.gd"

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")

var _src: McInventory = null
var _offset: int = 0
var _busy: bool = false


func setup(src: McInventory, offset: int, size: int) -> void:
	_src = src
	_offset = offset
	width = size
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


# 建桥初帧 pull（置 _busy：pull 的中间态会发三信号，无守卫时 push 会把未建到的格回写清空，实测踩坑）
func pull_now() -> void:
	_busy = true
	_Mirror.pull(self, _src, _offset, width)
	_busy = false


# 镜像被视图操作 → push 回真值（守卫内置位，push 触发的 src.changed 不再 pull）
func _on_mutated(_a: Variant = null, _b: Variant = null) -> void:
	if _busy or _src == null:
		return
	_busy = true
	_Mirror.push(self, _src, _offset)
	_busy = false


# 外部变化（拾取 / 消耗 / 存档回放）→ pull 重建镜像（守卫内置位，clear 触发的三信号不再 push）
func _on_src_changed() -> void:
	if _busy or _src == null:
		return
	_busy = true
	_Mirror.pull(self, _src, _offset, width)
	_busy = false
