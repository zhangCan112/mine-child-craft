## avoid.gd — pack
## 职责：Avoid goal（票 W7-04 契约 1 #9）：@export mob_tag（def.id 或 category 匹配）实体 ≤ 6 格 → 远离
##   （M1 敌对不用，猫 M3 用；本票实现 + 单测）
## interface: class_name Avoid（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity / Mc.entities.all()、rule_util（follow_speed_mult）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑦：替身实体 6 格内 can_start 真、远离方向断言）
## 禁止事项: 只用 nav_to / stop_nav / data；扫描用 Mc.entities.all() 每决策刻一次（tick 缓存）
class_name Avoid
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const RANGE := 6.0  # 结构常量：bedrock avoid_mob_type 缺省感知半径（格）
const FLEE_DIST := 8.0  # 结构常量：一次逃离的规划距离（格）

@export var mob_tag: StringName = &""  # 匹配 def.id 或 def.category
@export var speed_mult := 1.0
@export var is_target_goal := false

var _threat: McEntity = null  # 每实例缓存（can_start 决策刻扫、tick 用）
var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）
var _flee_rot := 0  # 逃跑方向 45° 步进尝试（边缘 / 不可达时换向）


func _init() -> void:
	controls = McGoal.MOVE


func _match(e: McEntity, other: McEntity) -> bool:
	if other == e or other.def == null or other.health <= 0.0:
		return false
	if mob_tag == &"":
		return false
	return other.def.id == mob_tag or other.def.category == mob_tag


func _scan(e: McEntity) -> McEntity:
	for other in Mc.entities.all():
		if _match(e, other) and e.global_position.distance_to(other.global_position) <= RANGE:
			return other
	return null


func can_start(e: McEntity) -> bool:
	_threat = _scan(e)
	return _threat != null


func can_continue(e: McEntity) -> bool:
	if _threat == null or not is_instance_valid(_threat):
		return false
	return e.global_position.distance_to(_threat.global_position) <= RANGE


func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)


func stop(e: McEntity) -> void:
	e.stop_nav()
	_threat = null
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)


func tick(e: McEntity) -> void:
	if _threat == null:
		return
	var away := e.global_position - _threat.global_position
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
