## block_updates.gd — internal
## 职责：邻居更新队列（PP 子集：6 邻回调 + 附着支撑检查 + 重力入口留位）——破坏/放置后下一 tick
##   处理，附着失败 1 刻计划刻延迟后破坏为掉落物（票 W2-04 契约 2）
## interface: enqueue_neighbors(pos) · process_tick()
## 依赖: Mc（clock/entities/hooks/world）、world_topology（掉落结算归 internal/break_settlement，票 W4-05）
## 可测性: headless GUT tests/unit/test_block_updates.gd（tick 推进 = await 3 物理帧）
## 禁止事项: 不做 PP/NC 完整语义 / 红石 / 耕地 / 流体入队（M2–3）；不给本文件加 class_name；
##   不在钩子 handler 内 edit/await；支撑判定与放置链同口径（hitbox full 且非流体）
extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")

# PP 发送顺序：西 → 东 → 北 → 南 → 下 → 上（B1 §3.6）
const _NEIGHBOR_ORDER: Array[Vector3i] = [
	Vector3i(-1, 0, 0), Vector3i(1, 0, 0),
	Vector3i(0, 0, -1), Vector3i(0, 0, 1),
	Vector3i(0, -1, 0), Vector3i(0, 1, 0),
]

var _world = null  # McWorld（避免 preload public 造成环）
# 队列本体 + 去重集（同格同 tick 只入一次）
var _queue: Array[Vector3i] = []
var _queued: Dictionary = {}


func _init(p_world = null) -> void:
	_world = p_world


# 6 邻入队（去重集；fluid 不入队 = 静水）
func enqueue_neighbors(pos: Vector3i) -> void:
	for off in _NEIGHBOR_ORDER:
		var p := pos + off
		if not _Topo.in_world(p.y):
			continue
		if _queued.has(p):
			continue
		_queued[p] = true
		_queue.append(p)


# 每 tick 一次（McWorld 的 tick 处理里、edit 结算前调用）；快照清空后逐格支撑检查
func process_tick() -> void:
	if _queue.is_empty():
		return
	var snapshot := _queue
	_queue = []
	_queued.clear()
	for pos in snapshot:
		_check_one(pos)


# 单格支撑检查：def.support == floor → 下方 hitbox full 且非流体；ceiling → 上方同；
# 不满足 → 1 刻计划刻延迟后破坏为 AIR（cause = entity）并走同 player_break 的掉落结算
func _check_one(pos: Vector3i) -> void:
	if _world == null or not _world.is_loaded(_Topo.chunk_of(pos)):
		return
	var state: McBlockState = _world.get_block(pos)
	if state == null or state.is_air():
		return
	var def := state.def()
	if def == null or def.support == &"" or def.support == &"none":
		return
	var anchor := pos + (Vector3i(0, -1, 0) if def.support == &"floor" else Vector3i(0, 1, 0))
	var anchored := false
	var a_state: McBlockState = _world.get_block(anchor)
	if a_state != null and not a_state.is_air():
		var a_def := a_state.def()
		anchored = a_def != null and a_def.hitbox == "full" and not a_def.is_fluid
	if anchored:
		return
	# 附着失败：本身 1 刻计划刻延迟后破坏（B1 §3.7），掉落走 player_break 同路径（cause = entity）
	Mc.clock.schedule(1, func() -> void: _break_detached(pos))


func _break_detached(pos: Vector3i) -> void:
	if _world == null:
		return
	var old: McBlockState = _world.get_block(pos)
	if old == null or old.is_air():
		return
	# 票 W4-05 契约 1：cause = entity，掉落 / 经验结算由 _flush_edits 按 cause 收口（下一 tick 同拍）
	_world.edit(pos, McBlockState.new(), &"entity")
