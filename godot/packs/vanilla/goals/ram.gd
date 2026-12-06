## ram.gd — pack
## 职责：Ram goal（票 W7-04 契约 1 #17）：目标 ≤ 8 格且冷却到 → launch(朝目标 × speed)，命中（≤ 1.5 格）后冷却
##   （山羊 W9–10 用；本票实现 + 单测）
## interface: class_name Ram（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity（launch / rng）
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ⑦：launch 计数 1、命中后 cd_ram == cooldown）
## 禁止事项: 只用 launch / data；冷却记 data[&"cd_ram"] 每 tick 递减
class_name Ram
extends McGoal

const TRIGGER_DIST := 8.0  # 结构常量：触发距离（格）
const HIT_DIST := 1.5  # 结构常量：命中判定距离（格）

@export var speed := 1.2  # 数据缺省：冲撞速度倍率（× move_speed × 20 → 格/秒）
@export var cooldown := 40  # 数据缺省：命中后冷却（tick）
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.MOVE


func _ready_to_ram(e: McEntity) -> bool:
	if int(e.data.get(&"cd_ram", 0)) != 0:
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= TRIGGER_DIST


func can_start(e: McEntity) -> bool:
	return _ready_to_ram(e)


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t)


func start(_e: McEntity) -> void:
	pass  # 冲撞在 tick 首刻发起（保证 start 后冷却已可判）


func stop(e: McEntity) -> void:
	e.stop_nav()


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_ram", 0))
	if cd > 0:
		e.data[&"cd_ram"] = cd - 1
		return
	var t := e.target()
	if t == null:
		return
	var to_t := t.global_position - e.global_position
	var d := to_t.length()
	if d <= HIT_DIST:
		e.data[&"cd_ram"] = cooldown
		return
	if _ready_to_ram(e):
		var dir := Vector3(to_t.x, 0, to_t.z).normalized()
		e.launch(dir * e.def.move_speed * speed * 20.0)
		e.play_anim(&"attack")
