## leap_at_target.gd — pack
## 职责：LeapAtTarget goal（票 W7-04 契约 1 #19）：目标 ≤ rule("spider_leap_dist") 且冷却到且 is_on_floor →
##   launch(朝目标水平 + up × rule("leap_vertical") × 20)，data.leap_cd = cooldown
## interface: class_name LeapAtTarget（extends McGoal；controls = JUMP）
## 依赖: McGoal / McEntity（launch）、rule_util（spider_leap_dist / leap_vertical；spider_leap_cooldown W8-02 落值）
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ⑫：launch 后 velocity.y > 0 且水平朝目标；leap_cd == 40）
## 禁止事项: 只用 launch / data；冷却记 data[&"leap_cd"] 每 tick 递减
class_name LeapAtTarget
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var leap_dist := 4.0  # 数据缺省；运行时读 rule("spider_leap_dist")
@export var cooldown := 40  # 数据缺省；运行时读 rule("spider_leap_cooldown")
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.JUMP  # 票 W8-04 缺陷修复：原 MOVE|JUMP 长期持有 MOVE 挡住 p3 MeleeAttack（扑后原地
	# 僵立不咬，e2e 实测）；跳扑通道只占 JUMP，移动由 MeleeAttack nav 并行


func _leap_dist() -> float:
	return _RU.number(&"spider_leap_dist", leap_dist)


func can_start(e: McEntity) -> bool:
	if int(e.data.get(&"leap_cd", 0)) != 0 or not e.is_on_floor():
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _leap_dist()


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t)


func start(e: McEntity) -> void:
	_leap(e)
	e.data[&"leap_cd"] = int(_RU.number(&"spider_leap_cooldown", float(cooldown)))


func stop(e: McEntity) -> void:
	pass


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"leap_cd", 0))
	if cd > 0:
		e.data[&"leap_cd"] = cd - 1


# 扑跃（票 W8-02 契约 4）：水平 = 朝目标 × rule("leap_horizontal") × 20；垂直 = rule("leap_vertical") × 20
func _leap(e: McEntity) -> void:
	var t := e.target()
	if t == null:
		return
	var to_t := t.global_position - e.global_position
	var dir := Vector3(to_t.x, 0, to_t.z)
	if dir.length() < 0.01:
		return
	var horiz := _RU.number(&"leap_horizontal", 0.0) * 20.0
	var vert := _RU.number(&"leap_vertical", 0.0) * 20.0
	e.launch(dir.normalized() * horiz + Vector3(0, vert, 0))
