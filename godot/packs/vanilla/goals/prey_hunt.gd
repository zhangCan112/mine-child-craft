## prey_hunt.gd — pack
## 职责：PreyHunt goal（票 W9-01 契约 2，目标类 controls = 0）：prey 表内最近实体 ≤ follow_range → data["target"]（MeleeAttack 共用）；night_only → 天光因子 sky/sky_light_max < night_factor_max 才索敌（fox_night_only 覆盖）
## interface: class_name PreyHunt（extends McGoal；controls = 0 + is_target_goal = true；W7-02 偏差 2 口径）
## 依赖: McGoal / McEntity / Mc.entities.overlap / Mc.world.get_sky_light、rule_util
## 可测性: headless GUT（test_passive_farm.gd ⑧：夜锁鸡 ≤ 20 tick、白天不猎）
## 禁止事项: 不自己追击（追击归 MeleeAttack）；随机不用全局 randi；stop 清 data["target"]
class_name PreyHunt
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var prey: Array[StringName] = []  # 猎物 def.id 表（fox = chicken / rabbit / cod / …）
@export var night_only := false  # 昼伏夜出门控（数据缺省；运行时 rule("fox_night_only") 覆盖）
@export var is_target_goal := true


func _init() -> void:
	controls = 0


# 夜门控：night_only（rule 覆盖）真时，天光因子 < night_factor_max 才放行；
# sky_light_max ≤ 0（零包）→ 永不放行（T3 安全，票 W9-01 提示）
func _night_ok(e: McEntity) -> bool:
	if not bool(_RU.value(&"fox_night_only", night_only)):
		return true
	var max_l := _RU.number(&"sky_light_max", 0.0)
	if max_l <= 0.0:
		return false
	var factor := float(Mc.world.get_sky_light(Vector3i(floori(e.global_position.x),
			floori(e.global_position.y), floori(e.global_position.z)))) / max_l
	return factor < _RU.number(&"night_factor_max", 0.0)


func can_start(e: McEntity) -> bool:
	return _nearest(e) != null


func _nearest(e: McEntity) -> McEntity:
	if prey.is_empty() or not _night_ok(e):
		return null
	var best: McEntity = null
	var best_d := INF
	for other in Mc.entities.overlap(e.global_position, e.def.follow_range):
		if other is McEntity and (other as McEntity).def != null \
				and (other as McEntity).def.id in prey and (other as McEntity).health > 0.0:
			var d := e.global_position.distance_to(other.global_position)
			if d < best_d:
				best_d = d
				best = other
	return best


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	return t != null and is_instance_valid(t) and t is McEntity and (t as McEntity).health > 0.0


func start(e: McEntity) -> void:
	var t := _nearest(e)
	if t != null:
		e.data["target"] = t


func stop(e: McEntity) -> void:
	e.data.erase("target")
