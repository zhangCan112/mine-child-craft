## float.gd — pack
## 职责：Float goal（票 W7-04 契约 1 #11）：脚格 is_fluid → data["wish_y"] = 1.0（引擎积分读，接线上报 lead；
##   水中阻力走 water_* rule）
## interface: class_name FloatGoal（extends McGoal；controls = JUMP；bedrock 名 float → 注册表键 Float）
## 依赖: McGoal / McEntity / Mc.world.get_block
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑧：脚格流体 → data.wish_y == 1.0）
## 禁止事项: 只写 data["wish_y"]；不写 _wish / _jump_req
class_name FloatGoal
extends McGoal

@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.JUMP


func _feet_in_fluid(e: McEntity) -> bool:
	var p := e.global_position
	var cell := Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid


func can_start(e: McEntity) -> bool:
	return _feet_in_fluid(e)


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func stop(e: McEntity) -> void:
	e.data.erase("wish_y")


func tick(e: McEntity) -> void:
	e.data["wish_y"] = 1.0
