## jump.gd — pack
## 职责：Jump goal（票 W8-02 契约 7，史莱姆）：在地面且冷却 0 → 朝目标跳一格，细节见下方注释
## interface: class_name Jump（extends McGoal；controls = JUMP）
## 依赖: McGoal / McEntity（launch）、rule_util（slime_jump_interval / slime_jump_velocity / slime_jump_speed）
## 可测性: headless GUT（tests/unit/test_hostile_others.gd ⑦）
## 禁止事项: 只用 launch / data；冷却记 data[&"jump_cd"] 每 tick 递减；随机只用 e.rng
# 口径：is_on_floor 且 data.jump_cd == 0 → launch(朝目标水平 × slime_jump_speed + UP × slime_jump_velocity)、
# jump_cd = slime_jump_interval；tick 每刻递减 jump_cd（无目标 → 原地跳，水平零）
class_name Jump
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var interval_key: StringName = &"slime_jump_interval"  # 票 W9-02 契约 6：青蛙 = frog_jump_interval
@export var velocity_key: StringName = &"slime_jump_velocity"  # 票 W9-02 契约 6：青蛙 = frog_jump_velocity
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.JUMP  # 票 W8-04 缺陷修复：原 JUMP|MOVE 长期持有 MOVE 挡住 p3 MeleeAttack（史莱姆
	# 只跳不咬，e2e 实测）；跳跃通道只占 JUMP，移动由 MeleeAttack nav 并行


func can_start(e: McEntity) -> bool:
	if int(e.data.get(&"jump_cd", 0)) != 0 or not e.is_on_floor():
		return false
	return int(_RU.number(interval_key, 0.0)) > 0  # 零包 interval 0 ⇒ 不跳


func can_continue(e: McEntity) -> bool:
	return can_start(e) or int(e.data.get(&"jump_cd", 0)) > 0


func start(e: McEntity) -> void:
	_hop(e)
	e.data[&"jump_cd"] = int(_RU.number(interval_key, 40.0))
	e.play_anim(&"walk")


func stop(e: McEntity) -> void:
	pass


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"jump_cd", 0))
	if cd > 0:
		cd -= 1
		e.data[&"jump_cd"] = cd
		# 票 W9-02 验收⑨：cd 到 0 且已在地面（青蛙原地）→ 直接再跳（不停 goal ⇒ start 不重跑）
		if cd == 0 and e.is_on_floor():
			_hop(e)
			e.data[&"jump_cd"] = int(_RU.number(interval_key, 40.0))


# 跳：朝目标水平 slime_jump_speed（格/刻）+ UP × slime_jump_velocity（格/刻）→ launch（×20 格/秒）
func _hop(e: McEntity) -> void:
	var dir := Vector3.ZERO
	var t := e.target()
	if t != null and is_instance_valid(t):
		var to_t := t.global_position - e.global_position
		dir = Vector3(to_t.x, 0, to_t.z)
		if dir.length() > 0.01:
			dir = dir.normalized()
	var spd := _RU.number(&"slime_jump_speed", 0.0)
	var vel := _RU.number(velocity_key, 0.0)
	e.launch(dir * spd * 20.0 + Vector3(0, vel * 20.0, 0))
