## tempt.gd — pack
## 职责：Tempt goal（票 W7-04 契约 1 #4 / W9-01 契约 2 扩参）：玩家手持 @export items 任一 → nav_to 玩家；
##   距玩家 > rule("tempt_stop_dist") 才 nav_to（目标格节流），否则 stop_nav + nav_finished(true)（一次）
## interface: class_name Tempt（extends McGoal；controls = MOVE；W9-01：item → items 数组，item 字段保留兼容）
## 依赖: McGoal / McEntity / Mc.game.player / 玩家 inventory.selected_slot、rule_util（follow_speed_mult / tempt_stop_dist）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ④：手持 wheat → nav_to；空手 → can_start false；
##   test_passive_farm.gd ②：距 2.0 内 stop_nav）
## 禁止事项: 不做驯服（狼 Tempt(bone) 只是跟随）；只用 nav_to / stop_nav / data
class_name Tempt
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var item: StringName = &"minecraft:wheat"  # 兼容字段（W9-01 前的单物品口径；items 空 → 回退本值）
@export var items: Array[StringName] = []  # 票 W9-01 契约 2：任一匹配玩家手持即真（烘焙片段写 items）
@export var speed_mult := 1.0
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）
var _stopped := false  # 已进停距（stop_nav + nav_finished(true) 只发一次）


func _init() -> void:
	controls = McGoal.MOVE


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


# 玩家当前手持（selected_slot，-1 视为 0 格）是否命中 items 任一（items 空 → 回退 item 兼容字段）
func _holding(p: McPlayer) -> bool:
	var i := maxi(p.selected_slot, 0)
	var st := p.inventory.get_slot(i)
	if st == null or st.count <= 0:
		return false
	if items.is_empty():
		return st.item_id == item
	return st.item_id in items


func can_start(e: McEntity) -> bool:
	var p := _player()
	return p != null and _holding(p)


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	_stopped = false


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	_stopped = false


func tick(e: McEntity) -> void:
	var p := _player()
	if p == null:
		return
	var dist := e.global_position.distance_to(p.global_position)
	if dist <= _RU.number(&"tempt_stop_dist", 0.0):
		# 停距内：停寻路 + 一次 nav_finished(true)（票 W9-01 契约 2；抵达口径）
		if not _stopped:
			_stopped = true
			_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
			e.stop_nav()
			e.nav_finished.emit(true)
		return
	if _stopped:
		_stopped = false
	var cell := Vector3i(floori(p.global_position.x), 0, floori(p.global_position.z))
	if cell != _nav_cell:  # 目标格变了才重算路径（逐刻重路径 → 原地抖动）
		_nav_cell = cell
		e.nav_to(p.global_position)
