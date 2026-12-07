## shell_up.gd — pack
## 职责：ShellUp goal（票 W9-02 契约 1，犰狳缩壳）：hurt_by 新一次 或 玩家 ≤ shell_trigger_dist →
##   data["shell"] = true 至 shell_ticks（stop_nav + idle；减伤走 damage_amount，visual.scale 不动）
## interface: class_name ShellUp（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity / Mc.game.player、rule_util
## 可测性: headless GUT（test_passive_big ⑥）
## 禁止事项: 只用 stop_nav / play_anim / data；不写 visual.scale；随机不用全局 randf
class_name ShellUp
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var trigger_dist := 3.0  # 数据缺省：玩家触发距离（rule("shell_trigger_dist")）
@export var hold_ticks := 100  # 数据缺省：缩壳持续（rule("shell_ticks")）
@export var is_target_goal := false

var _left := 0  # 已缩壳 tick 数（内部计时）
var _last_hurt: Node3D = null  # 已响应过的 hurt_by（一次性：离开 100 tick 后 shell 必假，验收 ⑥）


func _init() -> void:
	controls = McGoal.MOVE


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func _hurt_by(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null


func can_start(e: McEntity) -> bool:
	var h := _hurt_by(e)
	if h != null and h != _last_hurt:  # 新的一次受击 → 缩壳
		return true
	var p := _player()
	return p != null and e.global_position.distance_to(p.global_position) \
		<= _RU.number(&"shell_trigger_dist", trigger_dist)


func can_continue(e: McEntity) -> bool:
	return _left < int(_RU.number(&"shell_ticks", float(hold_ticks)))


func start(e: McEntity) -> void:
	_left = 0
	_last_hurt = _hurt_by(e)
	e.data["shell"] = true
	e.stop_nav()
	e.play_anim(&"idle")


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("shell")
	_left = 0


func tick(e: McEntity) -> void:
	var h := _hurt_by(e)
	if h != null:
		_last_hurt = h  # 缩壳中消费 hurt_by（stop 后不因旧受击重启，验收 ⑥）
	_left += 1  # can_continue 假后 selector stop 清 shell（减伤随 shell 键同步解除）
	e.stop_nav()
