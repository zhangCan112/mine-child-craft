## climb.gd — pack
## 职责：Climb goal（票 W7-04 契约 1 #18）：恒 false 的 stub——爬墙 M3，蜘蛛 M1 按地面走（偏差记 facts/goal-priorities.md）
## interface: class_name Climb（extends McGoal；controls = JUMP）
## 依赖: McGoal
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑮：can_start 恒 false）
## 禁止事项: 无行为（no-op stub，不写任何状态）
class_name Climb
extends McGoal

@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.JUMP


func can_start(_e: McEntity) -> bool:
	return false  # stub：爬墙 M3
