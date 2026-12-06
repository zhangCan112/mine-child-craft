## split.gd — pack
## 职责：Split goal（票 W7-04 契约 1 #15）：data.size > 1 且 health <= 0（entity_died 由 VanillaPack 回调 spawn 2–4 只
##   size/2，W8-02 接线）；goal 只做 can_start 检查，无 tick
## interface: class_name Split（extends McGoal；controls = 0，is_target_goal = false——非目标 goal，选择器目标锁不适用）
## 依赖: McGoal / McEntity（health / data）
## 可测性: headless GUT（tests/unit/test_goals_combat.gd：size > 1 + health 0 → can_start 真；size 1 → false）
## 禁止事项: 不 spawn（回调归 VanillaPack）；无 tick
class_name Split
extends McGoal

@export var is_target_goal := false


func _init() -> void:
	controls = 0


func can_start(e: McEntity) -> bool:
	return int(e.data.get("size", 1)) > 1 and e.health <= 0.0


func can_continue(_e: McEntity) -> bool:
	return false
