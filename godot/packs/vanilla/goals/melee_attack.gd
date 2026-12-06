## melee_attack.gd — pack
## 职责：MeleeAttack goal（票 W7-04 契约 1 #1）：目标可见且在 follow_range 内 → nav_to 追击；
##   距 ≤ 近战触达且冷却到 → damage(rule("mob_attack")[id])，冷却 = 20 / rule("mob_attack_speed")[id]
## interface: class_name MeleeAttack（extends McGoal；controls = MOVE | LOOK）
## 依赖: McGoal / McEntity、rule_util（mob_attack / mob_attack_speed / melee_reach_pad / follow_speed_mult）
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ①：到达 + 玩家 20 → 17、40 格外 can_start false）
## 禁止事项: 只用 nav_to / damage(target) / data；冷却记 data[&"cd_melee_attack"] 每 tick 递减；随机不用全局 randi
class_name MeleeAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var speed_mult := 1.0  # rule("follow_speed_mult") 缺省回退（数据缺省）
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）


func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK


func can_start(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not _alive(t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	if d > e.def.follow_range or not e.can_see(_aim(t)):
		return false
	return true


# 视线瞄准点：目标胸口（引擎 can_see 以脚部原点为射线终点，近距掠地误判 block——偏差记票尾）
func _aim(t: Node3D) -> Vector3:
	if t is McEntity:
		return t.global_position + Vector3(0, (t as McEntity).def.hitbox.y * 0.6, 0)
	if t is McPlayer:
		return t.global_position + Vector3(0, 1.0, 0)
	return t.global_position


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data[&"cd_melee_attack"] = 0
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"walk")


func stop(e: McEntity) -> void:
	e.stop_nav()
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_melee_attack", 0))
	if cd > 0:
		e.data[&"cd_melee_attack"] = cd - 1
	var t := e.target()
	if t == null:
		return
	var d := e.global_position.distance_to(t.global_position)
	if d <= _reach(e) and cd == 0:
		var dmg := _RU.entry(&"mob_attack", _atk_key(e), 0.0)
		t.damage(dmg, {"kind": &"attack", "attacker": e})
		e.data[&"cd_melee_attack"] = _cooldown(e)
	elif d > _reach(e):
		_nav_to_cell(e, t.global_position)


# 每 tick 节流：目标格变了才 nav_to（路点推进由引擎做；逐刻重路径会把当前格路点插到队首 → 原地抖动）
func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(target)


func _atk_key(e: McEntity) -> Variant:
	if e.def.id == &"minecraft:slime":
		return &"minecraft:slime:%d" % int(e.data.get("size", 1))
	return e.def.id


# 近战触达 = 双方半宽和 + rule("melee_reach_pad")（结构近似）
func _reach(e: McEntity) -> float:
	var t := e.target()
	var pad := _RU.number(&"melee_reach_pad", 0.0)
	var mine := e.def.hitbox.x * 0.5
	var theirs := 0.3
	if t is McEntity:
		theirs = (t as McEntity).def.hitbox.x * 0.5
	elif t is McPlayer:
		theirs = 0.3
	return mine + theirs + pad


func _cooldown(e: McEntity) -> int:
	var speed := _RU.entry(&"mob_attack_speed", e.def.id, 1.0)
	if speed <= 0.0:
		speed = 1.0
	return int(20.0 / speed)


func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
