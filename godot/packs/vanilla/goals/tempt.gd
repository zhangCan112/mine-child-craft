## tempt.gd — pack
## 职责：Tempt goal（票 W7-04 契约 1 #4）：玩家手持 @export item → nav_to 玩家（M1 敌对不用，W9–10 被动用；本票实现 + 单测）
## interface: class_name Tempt（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity / Mc.game.player / 玩家 inventory.selected_slot、rule_util（follow_speed_mult）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ④：手持 wheat → nav_to；空手 → can_start false）
## 禁止事项: 不做物品表（Tempt 物品 W9–10）；只用 nav_to / data
class_name Tempt
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var item: StringName = &"minecraft:wheat"
@export var speed_mult := 1.0
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）


func _init() -> void:
	controls = McGoal.MOVE


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


# 玩家当前手持（selected_slot，-1 视为 0 格）是否为 @export item
func _holding(p: McPlayer) -> bool:
	var i := maxi(p.selected_slot, 0)
	var st := p.inventory.get_slot(i)
	return st != null and st.item_id == item and st.count > 0


func can_start(e: McEntity) -> bool:
	var p := _player()
	return p != null and _holding(p)


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)


func tick(e: McEntity) -> void:
	var p := _player()
	if p != null:
		var cell := Vector3i(floori(p.global_position.x), 0, floori(p.global_position.z))
		if cell != _nav_cell:  # 目标格变了才重算路径（逐刻重路径 → 原地抖动）
			_nav_cell = cell
			e.nav_to(p.global_position)
