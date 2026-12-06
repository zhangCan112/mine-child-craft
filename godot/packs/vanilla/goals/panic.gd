## panic.gd — pack
## 职责：Panic goal（票 W7-04 契约 1 #3）：data.hurt_by 非空且存活 → 远离 hurt_by 方向 nav_to；
##   速度倍率写 data[&"speed_mult"] = rule("panic_speed_mult")（引擎积分读，接线上报 lead）
## interface: class_name Panic（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity、rule_util（panic_speed_mult）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ③：wish 方向与玩家→实体同向、speed_mult = 1.5）
## 禁止事项: 只用 nav_to / stop_nav / data；hurt_by 由 VanillaPack entity_hurt 订阅写入（W8 接线）
class_name Panic
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const FLEE_DIST := 8.0  # 结构常量：一次逃离的规划距离（格）

@export var speed_mult := 1.0  # rule("panic_speed_mult") 缺省回退（数据缺省）
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）
var _flee_rot := 0  # 逃跑方向 45° 步进尝试（边缘 / 不可达时换向）


func _init() -> void:
	controls = McGoal.MOVE


func _source(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null


func can_start(e: McEntity) -> bool:
	return _source(e) != null and e.health > 0.0


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"panic_speed_mult", speed_mult)
	e.play_anim(&"walk")
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)


func tick(e: McEntity) -> void:
	var s := _source(e)
	if s == null:
		return
	var away := e.global_position - s.global_position
	away.y = 0
	if away.length() < 0.01:
		return
	var dir := away.normalized().rotated(Vector3.UP, float(_flee_rot) * 0.25 * PI)
	var target := e.global_position + dir * FLEE_DIST
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:  # 目标格变了才重算路径（逐刻重路径 → 原地抖动）
		_nav_cell = cell
		e.nav_to(target)


# 寻路失败 → 换向重试（一次连接，触发后自动断开）
func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
