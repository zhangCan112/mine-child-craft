## look_at_player.gd — pack
## 职责：LookAtPlayer goal（票 W7-04 契约 1 #7）：玩家 ≤ rule("look_distance") → data["look_at"] = 玩家眼位
##   （引擎 _integrate 每刻读 data.look_at 做 look_at、每刻清；goal 不写 position / _look_target）
## interface: class_name LookAtPlayer（extends McGoal；controls = LOOK）
## 依赖: McGoal / McEntity / Mc.game.player、rule_util（look_distance）
## 可测性: headless GUT（tests/unit/test_goals_look.gd ⑥：8 格写、16 格不写、不写 _wish）
## 禁止事项: 只写 data["look_at"]；MOVE 位未声明 → 与移动 goal 并行不冲突
class_name LookAtPlayer
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var distance := 8.0  # 数据缺省；运行时读 rule("look_distance")
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.LOOK


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func can_start(e: McEntity) -> bool:
	var p := _player()
	if p == null:
		return false
	return e.global_position.distance_to(p.global_position) <= _RU.number(&"look_distance", distance)


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func stop(e: McEntity) -> void:
	e.data.erase("look_at")


func tick(e: McEntity) -> void:
	if can_start(e):
		e.data["look_at"] = _player().eye_pos()
