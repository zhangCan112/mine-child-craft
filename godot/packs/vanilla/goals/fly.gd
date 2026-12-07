## fly.gd — pack
## 职责：Fly goal（票 W7-04 契约 1 #12 / W8-02 契约 8）环绕 / 俯冲 / 拉高三态（幻翼）；W9-01 契约 2 wander_mode
##   （蝙蝠）：每 rule("wander_interval") tick 取随机球内点写 data["wish3d"]（归一），高度钳 [地面+2, 地面+8]
## interface: class_name Fly（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity（target / rng）、rule_util、Mc.world.get_block
## 可测性: headless GUT（test_goals_move.gd ⑨、test_hostile_others.gd ⑧；test_passive_farm.gd ⑥）
## 禁止事项: 只用 data / play_anim；不做网格寻路（flyer 不 nav_to）；随机只用 e.rng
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
const WANDER_GROUND_MIN := 2.0  # 结构常量：wander 目标高度下界 = 地面 + 2（票 W9-01 契约 2）
const WANDER_GROUND_MAX := 8.0  # 结构常量：wander 目标高度上界 = 地面 + 8（票 W9-01 契约 2）
const WANDER_PROBE := 12  # 结构常量：向下找实心的探测格数（M1 平原 heightmap 口径）

@export var speed_mult := 1.0
@export var wander_mode := false  # 票 W9-01 契约 2：true = 蝙蝠随机游走（无目标环绕 / 俯冲）
@export var ground_min := WANDER_GROUND_MIN  # 票 W9-02 契约 5：wander 高度带下界（蜜蜂 1.0）
@export var ground_max := WANDER_GROUND_MAX  # 票 W9-02 契约 5：wander 高度带上界（蜜蜂 4.0）
@export var is_target_goal := false

var _angle := 0.0  # 每实例环绕相位（e.rng 初始化，确定性）
var _wander_left := 0  # wander 换向倒计时（tick 递减，到 0 重取随机点）


func _init() -> void:
	controls = McGoal.MOVE


func can_start(e: McEntity) -> bool:
	return e.def != null and e.def.physics_kind == &"flyer"


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	_angle = e.rng.randf() * TAU
	_wander_left = 0
	e.data[&"speed_mult"] = speed_mult
	e.play_anim(&"fly")


func stop(e: McEntity) -> void:
	e.data.erase("wish3d")
	e.data.erase("diving")
	e.data.erase(&"speed_mult")


func tick(e: McEntity) -> void:
	if wander_mode:
		_tick_wander(e)
		return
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


# ===== 票 W9-01 契约 2：wander_mode（蝙蝠）=====
func _tick_wander(e: McEntity) -> void:
	_wander_left -= 1
	if _wander_left <= 0:
		_wander_left = int(_RU.number(&"wander_interval", 120.0))
		var d := _RU.number(&"wander_dist", 10.0)
		var dir := Vector3(e.rng.randf_range(-1.0, 1.0), e.rng.randf_range(-1.0, 1.0),
				e.rng.randf_range(-1.0, 1.0))
		if dir.length() < 0.01:
			dir = Vector3.UP
		var point := e.global_position + dir.normalized() * d * e.rng.randf()
		var ground := _ground_y(e)
		point.y = clampf(point.y, ground + ground_min, ground + ground_max)
		var w := point - e.global_position
		if w.length() > 0.01:
			e.data["wish3d"] = w.normalized()
	e.data[&"speed_mult"] = speed_mult


# 向下找实心方块顶面（W9-01 契约 2；M1 平原 = heightmap 口径，无实心 → 自身所在高度）
func _ground_y(e: McEntity) -> float:
	var p := e.global_position
	var x := floori(p.x)
	var z := floori(p.z)
	for dy in WANDER_PROBE:
		var cell := Vector3i(x, floori(p.y) - dy, z)
		var st := Mc.world.get_block(cell)
		if st != null and not st.is_air():
			return float(cell.y + 1)
	return p.y
