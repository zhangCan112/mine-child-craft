## ram.gd — pack
## 职责：Ram goal（票 W9-02 契约 2 实装）：目标 ≤ ram_charge_dist 且可见且 cd==0 → 充能 ram_charge_ticks →
##   launch(水平 × ram_speed_mult × move_speed × 20 + up 0.2)；overlap 0.9 含目标 → damage(ram_damage) → 冷却
## interface: class_name Ram（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity、Mc.entities.overlap、rule_util
## 可测性: headless GUT（test_goals_combat ⑦、test_passive_big ④）
## 禁止事项: 只用 launch / damage(目标) / data / overlap；冷却记 data[&"cd_ram"] 每 tick 递减；目标键 = data["target"]
class_name Ram
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var charge_dist := 12.0  # 数据缺省：触发距离（格；运行时读 rule("ram_charge_dist")）
@export var charge_ticks := 20  # 数据缺省：原地充能时长（tick；rule("ram_charge_ticks")）
@export var speed_mult := 3.0  # 数据缺省：冲撞速度倍率（rule("ram_speed_mult")）
@export var cooldown := 60  # 数据缺省：命中后冷却（tick；rule("ram_cooldown")）
@export var damage := 2.0  # 数据缺省：命中伤害（rule("ram_damage")）
@export var is_target_goal := false

var _launched := false  # 冲撞滞空标记（命中 / 落地后清除）
var _dash := Vector3.ZERO  # 冲撞水平速度（格/秒；逐刻再 launch 抗地面摩擦衰减）


func _init() -> void:
	controls = McGoal.MOVE


func _target_ok(e: McEntity) -> Node3D:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return null
	if t is McEntity and (t as McEntity).health <= 0.0:
		return null
	if t is McPlayer and (t as McPlayer).health <= 0.0:
		return null
	return t


func can_start(e: McEntity) -> bool:
	if int(e.data.get(&"cd_ram", 0)) != 0 or _launched:
		return false
	var t := _target_ok(e)
	if t == null:
		return false
	var d := e.global_position.distance_to(t.global_position)
	if d > _RU.number(&"ram_charge_dist", charge_dist):
		return false
	return e.can_see(t.global_position + Vector3(0, 1.0, 0))  # 胸口视线（脚部原点近距掠地误判）


func can_continue(e: McEntity) -> bool:
	if _target_ok(e) == null:
		return false
	if int(e.data.get(&"charge", -1)) >= 0:
		return true  # 充能中
	return _launched  # 冲撞中（落地未命中由 tick 清 _launched → 下一决策刻 stop）


func start(e: McEntity) -> void:
	e.data[&"charge"] = 0  # 原地充能（M1 简化：停 ≤ ram_charge_ticks）


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"charge")
	_launched = false
	_dash = Vector3.ZERO


func tick(e: McEntity) -> void:
	var cd := int(e.data.get(&"cd_ram", 0))
	if cd > 0:
		e.data[&"cd_ram"] = cd - 1
	var t := _target_ok(e)
	if t == null:
		return
	var chg := int(e.data.get(&"charge", -1))
	if chg >= 0:
		chg += 1
		if chg < int(_RU.number(&"ram_charge_ticks", float(charge_ticks))):
			e.data[&"charge"] = chg
			return
		e.data.erase(&"charge")
		var to_t := t.global_position - e.global_position
		var dir := Vector3(to_t.x, 0, to_t.z).normalized()
		var spd := _RU.number(&"ram_speed_mult", speed_mult) * e.def.move_speed * 20.0
		_dash = dir * spd
		e.launch(_dash + Vector3(0, 0.2 * 20.0, 0))  # 水平 格/刻 × 20 + up 0.2 格/刻（票契约 2）
		e.play_anim(&"attack")
		_launched = true
		return
	# 滞空冲撞：命中判定 = overlap(自身, 0.9) 含目标
	if not _launched:
		return
	e.launch(_dash)  # 逐刻补速（mob 落地摩擦会衰减 velocity，W7-04 slime 同款口径）
	for o_v in Mc.entities.overlap(e.global_position, 0.9,
			McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER):
		if o_v == t:
			t.damage(_RU.number(&"ram_damage", damage),
				{"kind": &"mob_attack", "attacker": e})
			e.data[&"cd_ram"] = int(_RU.number(&"ram_cooldown", float(cooldown)))
			_launched = false
			return
	if e.is_on_floor():
		_launched = false  # 落地未命中 → 本轮结束（cd 不触发）
