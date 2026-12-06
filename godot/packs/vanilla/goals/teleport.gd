## teleport.gd — pack
## 职责：Teleport goal（票 W7-04 契约 1 #14）：目标 ≤ range 且 data.tp_cd == 0 → teleport(可达随机点 ≤ range)，
##   data.tp_cd = cooldown；冷却在 tick 内每刻递减（goal 持续运行期间走完）
## interface: class_name Teleport（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity、rule_util（enderman_teleport_*，W8-02 落值）
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ⑩）
## 禁止事项: 只用 teleport / data；随机只用 e.rng；不做 Molang
class_name Teleport
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const TRIES := 8  # 结构常量：可达点抽签次数

@export var radius := 16.0  # 数据缺省；运行时读 rule("enderman_teleport_range")（名避 GDScript 内建 range）
@export var cooldown := 40  # 数据缺省；运行时读 rule("enderman_teleport_cooldown")
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.MOVE


func _tp_range() -> float:
	return _RU.number(&"enderman_teleport_range", radius)


func _tp_cooldown() -> int:
	return int(_RU.number(&"enderman_teleport_cooldown", float(cooldown)))


func can_start(e: McEntity) -> bool:
	if int(e.data.get("tp_cd", 0)) != 0:
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _tp_range()


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t)


func start(e: McEntity) -> void:
	e.play_anim(&"teleport")


func stop(_e: McEntity) -> void:
	pass


func tick(e: McEntity) -> void:
	var cd := int(e.data.get("tp_cd", 0))
	if cd > 0:
		e.data["tp_cd"] = cd - 1
		return
	var t := e.target()
	if t == null:
		return
	var dest := _pick(e, t)
	if dest != Vector3.ZERO:
		e.teleport(dest)
		e.data["tp_cd"] = _tp_cooldown()


# 可达随机点：目标为心 ≤ range 内抽签 TRIES 次，脚下格实心即取；全失败 → ZERO（本刻不瞬移）
func _pick(e: McEntity, t: Node3D) -> Vector3:
	var r := _tp_range()
	var c := t.global_position
	for i in TRIES:
		var p := Vector3(c.x + e.rng.randf_range(-r, r), c.y, c.z + e.rng.randf_range(-r, r))
		var cell := Vector3i(floori(p.x), floori(p.y - 0.5), floori(p.z))
		var ground := Mc.world.get_block(cell)
		if ground != null and not ground.is_air():
			return p
	return Vector3.ZERO
