## hurt_by_target.gd — pack
## 职责：HurtByTarget goal（票 W7-04 契约 1 #20b，目标类）：data.hurt_by 非空且存活 → start 写 target()；目标死 → can_continue false
## interface: class_name HurtByTarget（extends McGoal；controls = 0 + is_target_goal = true；优先级 1 抢 Nearest 2）
## 依赖: McGoal / McEntity（data）
## 可测性: headless GUT（tests/unit/test_goals_target.gd ⑭）
## 禁止事项: 不自己订阅事件（hurt_by 由 VanillaPack 订阅 entity_hurt 写入，接线 W8）；stop 清 data["target"]
class_name HurtByTarget
extends McGoal

@export var is_target_goal := true


func _init() -> void:
	controls = 0


func _attacker(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null


func _alive(n: Node3D) -> bool:
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false


func can_start(e: McEntity) -> bool:
	var a := _attacker(e)
	return a != null and _alive(a)


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and _alive(t)


func start(e: McEntity) -> void:
	e.data["target"] = _attacker(e)


func stop(e: McEntity) -> void:
	e.data.erase("target")
