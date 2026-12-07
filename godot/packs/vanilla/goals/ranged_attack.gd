## ranged_attack.gd — pack
## 职责：RangedAttack goal（票 W8-01 契约 5/6）：d < keep → nav 远离；d ∈ (keep, keep + hold_pad] → stop_nav 站桩；d > keep + hold_pad → nav_to(目标)；冷却到 → 眼位 spawn projectile + launch(眼→目标眼位 × speed)，伤害 = randf_range(arrow_damage) 发射时定（V#34；M1 不按速度缩放，记偏差）；d < skeleton_melee_dist → 近战 mob_attack[id]（20 tick 冷却，bedrock 骷髅无近战 goal 的 M1 折衷）
## interface: class_name RangedAttack（extends McGoal；controls = MOVE | LOOK）
## 依赖: McGoal / McEntity / Mc.entities、rule_util
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ②、test_hostile_families.gd ③④⑤⑥）
## 禁止事项: 只用 nav_to / launch / damage / data；不做直射命中判定（扫掠归引擎 _tick_projectile）；
##   箭伤不在物理帧算（发射时定）；eye_ratio 是 @export 数据缺省不写魔数；冷却记 data[&"cd_ranged_attack"]
class_name RangedAttack
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var projectile: StringName = &"minecraft:arrow"
@export var min_dist := 10.0  # 数据缺省；运行时读 rule("ranged_keep_dist")
@export var keep_dist := 0.0  # 票 W8-02 契约 6：> 0 覆盖 keep（女巫 8；0 = rule("ranged_keep_dist")）
@export var cooldown := 60  # 数据缺省；运行时读 rule("ranged_cooldown")
@export var speed := 0.0  # 0 = 读 rule("arrow_speed")（药水 = rule("potion_speed")）
@export var damage := 0.0  # > 0 固定伤；0 = randf_range(rule("arrow_damage"))（药水 = potion_damage）
@export var eye_ratio := 0.85  # 眼位 = hitbox.y × eye_ratio（票 W8-01 契约 5，数据缺省）
@export var hold_pad := 1.0  # 站桩带上沿余量：d ≤ keep + hold_pad 停（验收③ 停距 [9,11]；票面 [keep, keep+3]
#   为 Java seeTime 结构近似——按验收③优先取窄带，偏差记票尾）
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
	return _eye_of(t)


# 目标眼位：实体 = hitbox.y × eye_ratio；玩家 = rule("eye_height_stand")（ packs 缺省 1.0 数据值）
func _eye_of(t: Node3D) -> Vector3:
	if t is McEntity:
		return t.global_position + Vector3(0, (t as McEntity).def.hitbox.y * eye_ratio, 0)
	if t is McPlayer:
		var h := _RU.number(&"eye_height_stand", 1.0)
		return t.global_position + Vector3(0, h, 0)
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
	var eye := _eye_of(e)
	var to_t := t.global_position - eye
	var d := e.global_position.distance_to(t.global_position)  # 距离带 / 近战用脚位（眼位只用于瞄准）
	var keep := _keep_dist()
	if d < _melee_dist():
		# 票 W8-01 契约 6：贴身 < skeleton_melee_dist → 近战（20 tick 冷却，伤 = mob_attack[id]）
		if cd == 0:
			t.damage(_RU.entry(&"mob_attack", e.def.id, 0.0), {"kind": &"attack", "attacker": e})
			e.data[&"cd_ranged_attack"] = _melee_cooldown(e)
			e.play_anim(&"attack")
		return
	if d < keep:
		# 距 < min_dist → 反方向水平退（保持距离；目标格变了才重算路径）
		var dir := Vector3(-to_t.x, 0, -to_t.z).normalized().rotated(Vector3.UP, float(_flee_rot) * 0.25 * PI)
		var target := e.global_position + dir * 4.0
		var cell := Vector3i(floori(target.x), 0, floori(target.z))
		if cell != _nav_cell:
			_nav_cell = cell
			e.nav_to(target)
	elif d <= keep + hold_pad:
		e.stop_nav()  # 站桩射击带
	else:
		_nav_to_cell(e, t.global_position)
	# 票 W9-02 验收②：llama_spit 在 min_dist 下限内不出手（keep 带下限；仅唾沫，骷髅原口径不变）
	if cd == 0 and not (projectile == &"minecraft:llama_spit" and d < min_dist):
		_shoot(e, eye, (_eye_of(t) - eye).normalized())
		e.data[&"cd_ranged_attack"] = _cooldown()


# 每 tick 节流：目标格变了才 nav_to（同 melee_attack 口径，防原地抖动）
func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(target)


# 寻路失败 → 换向重试（一次连接，触发后自动断开）
func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)


func _shoot(e: McEntity, eye: Vector3, dir: Vector3) -> void:
	var extra := {}
	var sp := speed
	var dmg := _dmg(e)
	# 票 W8-02 契约 6：药水口径——速度 / 伤害走 potion_*，附带 splash_radius（溅射结算归引擎 _projectile_hit）
	if projectile == &"minecraft:splash_potion":
		sp = _RU.number(&"potion_speed", speed)
		dmg = _RU.number(&"potion_damage", damage)
		extra = {"splash_radius": _RU.number(&"potion_splash_radius", 0.0)}
	elif projectile == &"minecraft:llama_spit":
		# 票 W9-02 契约 3：羊驼唾沫——速度 / 伤害走 spit_*（rules.json 被动段 B）
		sp = _RU.number(&"spit_speed", speed)
		dmg = _RU.number(&"spit_damage", damage)
	else:
		if sp <= 0.0:
			sp = _RU.number(&"arrow_speed", 0.0)
	var payload := {"owner": e, "damage": dmg}
	payload.merge(extra, true)
	var p := Mc.entities.spawn(projectile, eye + dir * 0.5, payload)
	if p != null:
		p.launch(dir * sp)
		e.play_anim(&"attack")


# 箭伤：> 0 固定（数据覆盖）；0 = randf_range(arrow_damage) 发射时定（票 W8-01 契约 4，随机只用 e.rng）
func _dmg(e: McEntity) -> float:
	if damage > 0.0:
		return damage
	var t: Variant = _RU.value(&"arrow_damage", [0.0, 0.0])
	if t is Array and (t as Array).size() == 2:
		return e.rng.randf_range(float((t as Array)[0]), float((t as Array)[1]))
	return 0.0


func _keep_dist() -> float:
	if keep_dist > 0.0:
		return keep_dist
	return _RU.number(&"ranged_keep_dist", min_dist)


func _cooldown() -> int:
	if projectile == &"minecraft:splash_potion":
		return int(_RU.number(&"witch_throw_cooldown", float(cooldown)))
	if projectile == &"minecraft:llama_spit":
		return int(_RU.number(&"spit_cooldown", float(cooldown)))  # 票 W9-02 契约 3：spit_cooldown 40
	return int(_RU.number(&"ranged_cooldown", float(cooldown)))


# 近战回退：距离 / 冷却 = 20 / mob_attack_speed[id]（票 W8-01 契约 6）
func _melee_dist() -> float:
	return _RU.number(&"skeleton_melee_dist", 0.0)


func _melee_cooldown(e: McEntity) -> int:
	var s := _RU.entry(&"mob_attack_speed", e.def.id, 1.0)
	if s <= 0.0:
		s = 1.0
	return int(20.0 / s)


func _alive(n: Node) -> bool:
	if n == null or not is_instance_valid(n):
		return false
	if n is McEntity:
		return (n as McEntity).health > 0.0
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	return false
