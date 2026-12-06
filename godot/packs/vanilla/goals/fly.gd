## fly.gd — pack
## 职责：Fly goal（票 W7-04 契约 1 #12）：physics_kind == flyer → 环绕目标 8–12 格，三维 wish 写
##   data["wish3d"]（引擎 flyer 积分读，接线上报 lead；goal 不写 _wish / _wish3d）
## interface: class_name Fly（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity（target / rng）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑨：flyer def → data.wish3d 非零且 y ≠ 0）
## 禁止事项: 只用 data / play_anim；不做网格寻路（flyer 不 nav_to）
class_name Fly
extends McGoal

const ORBIT_MIN := 8.0  # 结构常量：环绕半径下界（格，bedrock circle_around_anchor 口径）
const ORBIT_MAX := 12.0  # 结构常量：环绕半径上界（格）

@export var speed_mult := 1.0
@export var is_target_goal := false

var _angle := 0.0  # 每实例环绕相位（e.rng 初始化，确定性）


func _init() -> void:
	controls = McGoal.MOVE


func can_start(e: McEntity) -> bool:
	return e.def != null and e.def.physics_kind == &"flyer"


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	_angle = e.rng.randf() * TAU
	e.data[&"speed_mult"] = speed_mult
	e.play_anim(&"fly")


func stop(e: McEntity) -> void:
	e.data.erase("wish3d")
	e.data.erase(&"speed_mult")


func tick(e: McEntity) -> void:
	var t := e.target()
	var center := e.global_position
	var radius := (ORBIT_MIN + ORBIT_MAX) * 0.5
	if t != null and is_instance_valid(t):
		center = t.global_position
	_angle += TAU / 40.0  # 结构常量：约 2 s 一圈
	var offset := Vector3(cos(_angle) * radius, 2.0, sin(_angle) * radius)
	var dir := center + offset - e.global_position
	if dir.length() < 0.01:
		e.data["wish3d"] = Vector3.ZERO
		return
	e.data["wish3d"] = dir.normalized()
