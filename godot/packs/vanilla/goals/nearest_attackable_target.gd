## nearest_attackable_target.gd — pack
## 职责：NearestAttackableTarget goal（票 W7-04 契约 1 #20a，目标类）：玩家存活 ≤ follow_range + 可见；
##   requires_darkness 真 → can_see 改查有效天光 ≤ rule("spider_hostile_sky_light")（蜘蛛 V#36 亮度门控）
## interface: class_name NearestAttackableTarget（extends McGoal；controls = 0 + is_target_goal = true）
## 依赖: McGoal / McEntity / Mc.game.player / Mc.world.get_sky_light、rule_util
## 可测性: headless GUT（tests/unit/test_goals_target.gd ⑬）
## 禁止事项: 不声明移动标志（与移动 goal 并行）；stop 清 data["target"]
class_name NearestAttackableTarget
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var requires_darkness := false
@export var anger_on_look := false  # 票 W8-02 契约 5：M1 中立（末影人）——被看 / 被击（data.angry）后才索敌
@export var is_target_goal := true


func _init() -> void:
	controls = 0


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func _light_ok(e: McEntity) -> bool:
	if not requires_darkness:
		return true
	var cell := Vector3i(floori(e.global_position.x), floori(e.global_position.y), floori(e.global_position.z))
	return Mc.world.get_sky_light(cell) <= int(_RU.number(&"spider_hostile_sky_light", 0.0))


func can_start(e: McEntity) -> bool:
	# anger_on_look 真：未被激怒（data.angry）→ 不索敌（激怒写入归 VanillaPack tick / entity_hurt 回调）
	if anger_on_look and not bool(e.data.get("angry", false)):
		return false
	var p := _player()
	if p == null:
		return false
	if e.global_position.distance_to(p.global_position) > e.def.follow_range:
		return false
	# requires_darkness 真：can_see 改查有效天光（蜘蛛亮度门控，契约 1 #20a 口径）
	if requires_darkness:
		return _light_ok(e)
	return e.can_see(p.global_position + Vector3(0, 1.0, 0))  # 胸口视线（脚部原点近距掠地误判）


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and _light_ok(e)


func start(e: McEntity) -> void:
	e.data["target"] = _player()


func stop(e: McEntity) -> void:
	e.data.erase("target")
