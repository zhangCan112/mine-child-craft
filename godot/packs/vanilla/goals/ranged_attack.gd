## ranged_attack.gd — pack
## 职责：RangedAttack goal（票 W7-04 契约 1 #2）：目标在 [min_dist, follow_range] 内可见 → 距 < min_dist 远离；
##   冷却到 → spawn @export projectile + launch(眼→目标 × speed)，data 记 owner / damage（rule 缺省回 @export）
## interface: class_name RangedAttack（extends McGoal；controls = MOVE | LOOK）
## 依赖: McGoal / McEntity / Mc.entities、rule_util
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ②）
## 禁止事项: 只用 nav_to / launch / data；不做直射命中判定（ballistic 归引擎 W8-01）；冷却记 data[&"cd_ranged_attack"]
class_name RangedAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var projectile: StringName = &"minecraft:arrow"
@export var min_dist := 10.0  # 数据缺省；运行时读 rule("ranged_keep_dist")
@export var keep_dist := 0.0  # 票 W8-02 契约 6：> 0 覆盖 keep（女巫 8；0 = rule("ranged_keep_dist")）
@export var cooldown := 60  # 数据缺省；运行时读 rule("ranged_cooldown")
@export var speed := 0.0  # 0 = 读 rule("arrow_speed")（药水 = rule("potion_speed")）
@export var damage := 0.0  # 0 = 读 rule("arrow_damage")（药水 = rule("potion_damage")）
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）
var _flee_rot := 0  # 拉开方向 45° 步进尝试（边缘 / 不可达时换向）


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


# 视线瞄准点：目标胸口（同 melee_attack._aim 口径——脚部原点射线近距掠地误判）
func _aim(t: Node3D) -> Vector3:
	if t is McEntity:
		return t.global_position + Vector3(0, (t as McEntity).def.hitbox.y * 0.6, 0)
	if t is McPlayer:
		return t.global_position + Vector3(0, 1.0, 0)
	return t.global_position


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data[&"cd_ranged_attack"] = _cooldown()
	e.play_anim(&"walk")
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)


func stop(e: McEntity) -> void:
	e.stop_nav()
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_ranged_attack", 0))
	if cd > 0:
		cd -= 1
		e.data[&"cd_ranged_attack"] = cd
	var t := e.target()
	if t == null:
		return
	var eye := _eye(e)
	var to_t := t.global_position - eye
	var d := to_t.length()
	var keep := _keep_dist()
	if d < keep:
		# 距 < min_dist → 反方向水平退（保持距离；目标格变了才重算路径）
		var dir := Vector3(-to_t.x, 0, -to_t.z).normalized().rotated(Vector3.UP, float(_flee_rot) * 0.25 * PI)
		var target := e.global_position + dir * 4.0
		var cell := Vector3i(floori(target.x), 0, floori(target.z))
		if cell != _nav_cell:
			_nav_cell = cell
			e.nav_to(target)
	elif cd == 0:
		_shoot(e, eye, to_t.normalized())
		e.data[&"cd_ranged_attack"] = _cooldown()


# 寻路失败 → 换向重试（一次连接，触发后自动断开）
func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)


func _shoot(e: McEntity, eye: Vector3, dir: Vector3) -> void:
	var extra := {}
	var sp := speed
	var dmg := _dmg()
	# 票 W8-02 契约 6：药水口径——速度 / 伤害走 potion_*，附带 splash_radius（溅射结算归引擎 _projectile_hit）
	if projectile == &"minecraft:splash_potion":
		sp = _RU.number(&"potion_speed", speed)
		dmg = _RU.number(&"potion_damage", damage)
		extra = {"splash_radius": _RU.number(&"potion_splash_radius", 0.0)}
	else:
		if sp <= 0.0:
			sp = _RU.number(&"arrow_speed", 0.0)
	var payload := {"owner": e, "damage": dmg}
	payload.merge(extra, true)
	var p := Mc.entities.spawn(projectile, eye, payload)
	if p != null:
		p.launch(dir * sp)


func _dmg() -> float:
	if damage > 0.0:
		return damage
	var t: Variant = _RU.value(&"arrow_damage", [0.0, 0.0])
	if t is Array and (t as Array).size() == 2:
		return float((t as Array)[0])
	return 0.0


func _keep_dist() -> float:
	if keep_dist > 0.0:
		return keep_dist
	return _RU.number(&"ranged_keep_dist", min_dist)


func _cooldown() -> int:
	if projectile == &"minecraft:splash_potion":
		return int(_RU.number(&"witch_throw_cooldown", float(cooldown)))
	return int(_RU.number(&"ranged_cooldown", float(cooldown)))


# 眼位近似：脚位 + hitbox.y × 0.8（结构近似，引擎无公开实体 eye 口径）
func _eye(e: McEntity) -> Vector3:
	return e.global_position + Vector3(0, e.def.hitbox.y * 0.8, 0)


func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
