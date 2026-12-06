## teleport.gd — pack
## 职责：Teleport goal（票 W7-04 契约 1 #14 / W8-02 契约 5）：冷却 + 夜晚门控 + 近身瞬移，细节见下方注释
## interface: class_name Teleport（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity / Mc.clock、rule_util（range/cooldown 键名经 @export 换：末影人 enderman_teleport_*、嘎枝 creaking_teleport_*）
## 可测性: headless GUT（tests/unit/test_hostile_others.gd ⑤⑨、test_goals_combat ⑩）
## 禁止事项: 只用 teleport / data；随机只用 e.rng；night 判定只读 Mc.clock.sky_light_factor()；不做 Molang
# 口径：data.tp_cd == 0 且（night_only 假 或 天光系数 ≤ night_factor_max）且目标 ≤ range →
# 目标周围抽签候选点（近身口径：半径 ≤ TP_NEAR 格、脚下实心 + 上 2 格可穿过）→ e.teleport(dest)、
# tp_cd = cooldown、play_anim("teleport")；on_look（被直视激怒）归 VanillaPack tick / entity_hurt 回调
# 通道：_init 置 MOVE 只为 add 时不被判成目标 goal（controls == 0）；运行期恒 controls = 0（瞬时动作不占通道）
class_name Teleport
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const TRIES := 16  # 结构常量：候选点抽签次数（票 W8-02 契约 5）
const TP_NEAR := 2.0  # 结构常量：落点半径钳（近身瞬移口径，票验收 ⑨「玩家 ≤ 2 格」）

@export var radius := 16.0  # 数据缺省；运行时读 range_rule 指向的 rule 键
@export var cooldown := 40  # 数据缺省；运行时读 cooldown_rule 指向的 rule 键
@export var night_only := false
@export var on_look := false  # M1 口径：末影人被看激怒归 VanillaPack，本字段只登记 def 意图
@export var range_rule: StringName = &"enderman_teleport_range"
@export var cooldown_rule: StringName = &"enderman_teleport_cooldown"
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.MOVE


func _tp_range() -> float:
	return _RU.number(range_rule, radius)


func _tp_cooldown() -> int:
	return int(_RU.number(cooldown_rule, float(cooldown)))


func _night_ok() -> bool:
	if not night_only:
		return true
	return Mc.clock.sky_light_factor() <= _RU.number(&"night_factor_max", 1.0)


func can_start(e: McEntity) -> bool:
	controls = 0  # 瞬时动作：不持续占用 MOVE/LOOK（否则 p=2 MeleeAttack 恒被标志互斥挡住；is_target 在 add 时已定）
	if int(e.data.get("tp_cd", 0)) != 0:
		return false
	if not _night_ok():
		return false
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _tp_range()


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and _night_ok()


func start(e: McEntity) -> void:
	e.play_anim(&"teleport")


func stop(_e: McEntity) -> void:
	pass


func tick(e: McEntity) -> void:
	var cd := int(e.data.get("tp_cd", 0))
	if cd > 0:
		e.data["tp_cd"] = cd - 1
		return
	if not _night_ok():
		return  # 夜间限定：白天不瞬移（夜间起跑后跨到白天也停手，否则 can_continue 一直在跑）
	var t := e.target()
	if t == null:
		return
	var dest := _pick(e, t)
	if dest != Vector3.ZERO:
		e.teleport(dest)
		e.data["tp_cd"] = _tp_cooldown()


# 近身候选点：目标为心 ≤ min(range, TP_NEAR) 抽签 TRIES 次，脚下实心 + 上 2 格可穿过即取；全失败 → ZERO
func _pick(e: McEntity, t: Node3D) -> Vector3:
	var r := minf(_tp_range(), TP_NEAR)
	var c := t.global_position
	for i in TRIES:
		var ang := e.rng.randf() * TAU
		var dist := e.rng.randf() * r
		var p := Vector3(c.x + cos(ang) * dist, c.y, c.z + sin(ang) * dist)
		var cell := Vector3i(floori(p.x), floori(p.y - 0.5), floori(p.z))
		var ground := Mc.world.get_block(cell)
		if ground == null or ground.is_air():
			continue
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		var head2 := Mc.world.get_block(cell + Vector3i(0, 2, 0))
		if (head == null or head.is_air()) and (head2 == null or head2.is_air()):
			return p
	return Vector3.ZERO
