## float.gd — pack
## 职责：Float goal（票 W7-04 契约 1 #11）脚格 is_fluid → data["wish_y"] = 1.0；W9-01 契约 8 slow_fall 变体（鸡）：
##   can_start = not is_on_floor → start 写 data["slow_fall"] = rule("chicken_slow_fall")（引擎 _integrate 消费）
## interface: class_name FloatGoal（extends McGoal；controls = JUMP；bedrock 名 float → 注册表键 Float）
## 依赖: McGoal / McEntity / Mc.world.get_block、rule_util（chicken_slow_fall）
## 可测性: headless GUT（test_goals_move.gd ⑧：脚格流体 → data.wish_y == 1.0；test_passive_farm.gd ⑤）
## 禁止事项: 只写 data["wish_y"] / data["slow_fall"]；不写 _wish / _jump_req
class_name FloatGoal
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var slow_fall := false  # 票 W9-01 契约 8：鸡缓降（空中写 data.slow_fall，引擎 × 垂直速度）
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.JUMP


func _feet_in_fluid(e: McEntity) -> bool:
	var p := e.global_position
	var cell := Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid


func can_start(e: McEntity) -> bool:
	if slow_fall:
		return not e.is_on_floor()  # CharacterBody3D 公开方法（T8 安全；票 W9-01 契约 8）
	return _feet_in_fluid(e)


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	if slow_fall:
		e.data[&"slow_fall"] = _RU.number(&"chicken_slow_fall", 1.0)


func stop(e: McEntity) -> void:
	e.data.erase("wish_y")
	if slow_fall:
		e.data.erase(&"slow_fall")


func tick(e: McEntity) -> void:
	if slow_fall:
		return  # 缓降不写 wish_y；slow_fall 键 start 写 / stop 清（消费端不清，票 W9-01 提示）
	e.data["wish_y"] = 1.0
