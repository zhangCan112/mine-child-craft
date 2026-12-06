## fly.gd — pack
## 职责：Fly goal（票 W7-04 契约 1 #12 / W8-02 契约 8）：环绕 / 俯冲 / 拉高三态，细节见下方注释
## interface: class_name Fly（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity（target / rng）、rule_util（phantom_dive_speed_mult / phantom_dive_cooldown）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑨、test_hostile_others.gd ⑧）
## 禁止事项: 只用 data / play_anim；不做网格寻路（flyer 不 nav_to）
# 口径：flyer 环绕目标 8–12 格（wish3d 切向 + 保持高度）；目标 ≤ 12 格且 dive_cd == 0 →
# data["diving"] = true、wish3d = 朝目标眼位、speed_mult = phantom_dive_speed_mult（俯冲；
# 命中拉高归 melee_attack flyer 分支）；dive_cd > 0 → 拉高（wish3d 上 + 切向回环）
class_name Fly
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const ORBIT_MIN := 8.0  # 结构常量：环绕半径下界（格，bedrock circle_around_anchor 口径）
const ORBIT_MAX := 12.0  # 结构常量：环绕半径上界（格）
const DIVE_DIST := 12.0  # 结构常量：俯冲触发距离（格，票 W8-02 契约 8）
const RISE_H := 8.0  # 结构常量：命中后拉高目标（格，票 W8-02 契约 8）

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
	e.data.erase("diving")
	e.data.erase(&"speed_mult")


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"dive_cd", 0))
	if cd > 0:
		e.data[&"dive_cd"] = cd - 1
	var t := e.target()
	var center := e.global_position
	var has_t := t != null and is_instance_valid(t)
	if has_t:
		center = t.global_position
	var d := e.global_position.distance_to(center) if has_t else INF
	# 拉高段（命中后 dive_cd 期间）：朝环上点上方 RISE_H 格回环
	if int(e.data.get(&"dive_cd", 0)) > 0:
		e.data.erase("diving")
		e.data[&"speed_mult"] = speed_mult
		e.data["wish3d"] = (_orbit_point(center) + Vector3(0, RISE_H, 0) - e.global_position).normalized()
		return
	# 俯冲：目标 ≤ DIVE_DIST → 朝目标眼位直冲 × dive_speed_mult
	if has_t and d <= DIVE_DIST:
		var aim := center + Vector3(0, 1.0, 0)
		e.data["diving"] = true
		e.data[&"speed_mult"] = _RU.number(&"phantom_dive_speed_mult", 1.0)
		e.data["wish3d"] = (aim - e.global_position).normalized()
		return
	# 环绕：目标 ≥ 12 格 / 无目标 → 切向回环、保持高度
	e.data.erase("diving")
	e.data[&"speed_mult"] = speed_mult
	var toward := _orbit_point(center) - e.global_position
	if toward.length() < 0.01:
		e.data["wish3d"] = Vector3.ZERO
		return
	e.data["wish3d"] = toward.normalized()


# 环绕锚点：目标（或自身）为心、半径 (ORBIT_MIN+ORBIT_MAX)/2、相位 _angle
func _orbit_point(center: Vector3) -> Vector3:
	_angle += TAU / 40.0  # 结构常量：约 2 s 一圈
	var radius := (ORBIT_MIN + ORBIT_MAX) * 0.5
	return center + Vector3(cos(_angle) * radius, 2.0, sin(_angle) * radius)
