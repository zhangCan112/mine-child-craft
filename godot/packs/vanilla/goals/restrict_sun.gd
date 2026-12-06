## restrict_sun.gd — pack
## 职责：RestrictSun goal（票 W7-04 契约 1 #20c）：恒 false 的 stub——找阴影 M3（僵尸族 / 骷髅族白天避光，
##   bedrock flee_sun 未映射本票 goal 行为；偏差记 facts/goal-priorities.md）
## interface: class_name RestrictSun（extends McGoal；controls = MOVE）
## 依赖: McGoal
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑮：can_start 恒 false）
## 禁止事项: 无行为（no-op stub，不写任何状态）
class_name RestrictSun
extends McGoal

@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.MOVE


func can_start(_e: McEntity) -> bool:
	return false  # stub：找阴影 M3
