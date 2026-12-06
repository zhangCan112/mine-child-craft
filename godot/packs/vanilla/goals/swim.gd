## swim.gd — pack
## 职责：Swim goal（票 W7-04 契约 1 #13）：水中（脚格或头格流体）→ 朝目标 data["wish3d"]（W9–10 水生用；本票实现 + 单测）
## interface: class_name Swim（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity / Mc.world.get_block
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑦：edit 造水池 → data.wish3d 朝目标）
## 禁止事项: 只写 data["wish3d"]；不做网格寻路（水中 nav_grid 不可用）
class_name Swim
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var speed_mult := 1.0
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.MOVE


func _cell_fluid(p: Vector3, dy: float) -> bool:
	var cell := Vector3i(floori(p.x), floori(p.y + dy), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid


func _in_water(e: McEntity) -> bool:
	var p := e.global_position
	return _cell_fluid(p, 0.1) or _cell_fluid(p, e.def.hitbox.y * 0.8)


func can_start(e: McEntity) -> bool:
	return _in_water(e)


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"swim")


func stop(e: McEntity) -> void:
	e.data.erase("wish3d")
	e.data.erase(&"speed_mult")


func tick(e: McEntity) -> void:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		e.data["wish3d"] = Vector3.ZERO
		return
	var dir := t.global_position - e.global_position
	if dir.length() < 0.01:
		e.data["wish3d"] = Vector3.ZERO
		return
	e.data["wish3d"] = dir.normalized()
