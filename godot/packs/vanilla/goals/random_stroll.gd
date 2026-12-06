## random_stroll.gd — pack
## 职责：RandomStroll goal（票 W7-04 契约 1 #5/#6）：概率 1 / rule("wander_interval")（e.rng，确定性）→
##   随机点 rule("wander_dist") 内 nav_to，nav_finished 即 stop_nav（_wish 清零）
## interface: class_name RandomStroll（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity（rng / nav_finished）、rule_util（wander_interval / wander_dist）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑤：同种子两次 spawn start 时刻相同；nav_finished 后 _wish = 0）
## 禁止事项: 随机只用 e.rng；不用 Timer / await / 全局 randi；每实例状态（_moving）随 spawn 复制不串
class_name RandomStroll
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var interval := 120  # 数据缺省；运行时读 rule("wander_interval")
@export var dist := 10.0  # 数据缺省；运行时读 rule("wander_dist")
@export var speed_mult := 1.0
@export var is_target_goal := false

var _moving := false  # 每实例状态（spawn 时按脚本复制）


func _init() -> void:
	controls = McGoal.MOVE


func can_start(e: McEntity) -> bool:
	if _moving:
		return false
	var iv := _RU.number(&"wander_interval", float(interval))
	if iv <= 0.0:
		return false
	return e.rng.randf() < 1.0 / iv


func can_continue(e: McEntity) -> bool:
	return _moving


func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")
	_moving = true
	if not e.nav_finished.is_connected(_on_nav_done):
		e.nav_finished.connect(_on_nav_done, CONNECT_ONE_SHOT)
	e.nav_to(_pick(e))


func stop(e: McEntity) -> void:
	_moving = false
	if e.nav_finished.is_connected(_on_nav_done):
		e.nav_finished.disconnect(_on_nav_done)
	e.stop_nav()
	e.data.erase(&"speed_mult")


func tick(_e: McEntity) -> void:
	pass  # 路点推进由引擎 _nav.progress() 做；到点经 nav_finished → stop


# 随机点：脚下 xz 平面 ± dist 内均匀（e.rng，种子随 world.seed 派生 → 确定性）
func _pick(e: McEntity) -> Vector3:
	var d := _RU.number(&"wander_dist", dist)
	var p := e.global_position
	return Vector3(p.x + e.rng.randf_range(-d, d), p.y, p.z + e.rng.randf_range(-d, d))


func _on_nav_done(_reached: bool) -> void:
	_moving = false
