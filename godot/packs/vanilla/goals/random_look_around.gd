## random_look_around.gd — pack
## 职责：RandomLookAround goal（票 W7-04 契约 1 #8）：概率启动（e.rng）→ 随机 data["look_at"]（结构常量距离）
## interface: class_name RandomLookAround（extends McGoal；controls = LOOK）
## 依赖: McGoal / McEntity（rng）
## 可测性: headless GUT（tests/unit/test_goals_look.gd：启动后 data.look_at 非零）
## 禁止事项: 随机只用 e.rng；只写 data["look_at"]
class_name RandomLookAround
extends McGoal

# 结构常量（包内数据缺省口径）：随机注视点水平距离（格）
const LOOK_DIST := 4.0

@export var chance := 60  # 1 / chance 概率（数据缺省）
@export var is_target_goal := false

var _looking := false


func _init() -> void:
	controls = McGoal.LOOK


func can_start(e: McEntity) -> bool:
	if _looking:
		return false
	if chance <= 0:
		return false
	return e.rng.randf() < 1.0 / float(chance)


func can_continue(e: McEntity) -> bool:
	return _looking


func start(e: McEntity) -> void:
	_looking = true


func stop(e: McEntity) -> void:
	_looking = false
	e.data.erase("look_at")


func tick(e: McEntity) -> void:
	var ang := e.rng.randf_range(0.0, TAU)
	var p := e.global_position
	e.data["look_at"] = p + Vector3(cos(ang) * LOOK_DIST, 0.0, sin(ang) * LOOK_DIST)
