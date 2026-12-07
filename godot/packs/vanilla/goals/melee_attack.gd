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
@export var angry_gate := false  # 票 W8-02 契约 1：末影人 MeleeAttack——data.angry 真才可开始
@export var dive_gate := false  # 票 W8-02 契约 8：幻翼 MeleeAttack——data.diving 真（俯冲中）才可开始
@export var die_on_hit := false  # 票 W9-01 契约 2：命中后自伤 999（W9-02 蜜蜂蛰后死；本票不用，一并落）
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）


func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK


func can_start(e: McEntity) -> bool:
	_sync_controls(e)
	if angry_gate and not bool(e.data.get("angry", false)):
		return false
	if dive_gate and not bool(e.data.get("diving", false)):
		return false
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
	_sync_controls(e)
	return can_start(e)


# 通道同步（selector 以实时 controls 判标志互斥）：flyer 只持 LOOK——Fly p=1 常驻持 MOVE，
# 若本 goal 也持 MOVE 则恒被挡（幻翼俯冲只会穿过玩家不命中）；俯冲 wish3d 两边同向、由 Fly 持有即可。
# character 保持 MOVE | LOOK。
func _sync_controls(e: McEntity) -> void:
	var flyer := e.def != null and e.def.physics_kind == &"flyer"
	controls = McGoal.LOOK if flyer else McGoal.MOVE | McGoal.LOOK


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
	# 票 W8-02 契约 8：flyer（幻翼）俯冲追击——wish3d 朝目标眼位 × dive_speed_mult；命中 → 拉高 + dive_cd
	if e.def.physics_kind == &"flyer":
		var aim := _aim(t)
		e.data["wish3d"] = (aim - e.global_position).normalized()
		if bool(e.data.get("diving", false)):
			e.data[&"speed_mult"] = _RU.number(&"phantom_dive_speed_mult", 1.0)
		# 触达按瞄准点量（非脚位）：幻翼被玩家碰撞体水平顶开后，脚位 3D 距恒 >1 而瞄准点距 ≈ 半宽和
		var d_fly := e.global_position.distance_to(aim)
		if d_fly <= maxf(_reach(e), 1.0) and cd == 0:
			var dmg_fly := _RU.entry(&"mob_attack", _atk_key(e), 0.0)
			t.damage(dmg_fly, {"kind": &"attack", "attacker": e})
			e.data[&"cd_melee_attack"] = _cooldown(e)
			if die_on_hit:  # 票 W9-02 契约 5：蜜蜂蛰后死亡（flyer 分支同 character 口径）
				e.damage(999.0, {"kind": &"attack", "attacker": e})
			e.data.erase("diving")  # 命中 → 俯冲结束
			e.data[&"dive_cd"] = int(_RU.number(&"phantom_dive_cooldown", 40.0))
		return
	var d := e.global_position.distance_to(t.global_position)
	if d <= _reach(e) and cd == 0:
		var dmg := _RU.entry(&"mob_attack", _atk_key(e), 0.0)
		t.damage(dmg, {"kind": &"attack", "attacker": e})
		e.data[&"cd_melee_attack"] = _cooldown(e)
		if die_on_hit:  # 票 W9-01 契约 2：蛰后死亡（W9-02 蜜蜂口径）
			e.damage(999.0, {"kind": &"attack", "attacker": e})
	elif d > _reach(e):
		_nav_to_cell(e, t.global_position)


# 每 tick 节流：目标格变了才 nav_to（路点推进由引擎做；逐刻重路径会把当前格路点插到队首 → 原地抖动）
func _nav_to_cell(e: McEntity, target: Vector3) -> void:
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(target)


# 攻击表键 = def.id（票 W8-02：史莱姆 M1 用 3 个 def——slime / slime_medium / slime_small 各自 mob_attack）
func _atk_key(e: McEntity) -> StringName:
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
