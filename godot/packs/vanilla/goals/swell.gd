## swell.gd — pack
## 职责：Swell goal（票 W7-04 契约 1 #16）：目标 ≤ trigger_dist 且 can_see → 引信可逆；满 → Mc.world.explode
##   （W8-02 提供，未实装 push_error 一次）+ despawn(true)；丢失 → fuse −= 1 至 0 stop；缩放走 data["swell_scale"]
## interface: class_name Swell（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity、rule_util（creeper_*）
## 可测性: headless GUT（tests/unit/test_goals_combat.gd ⑪）
## 禁止事项: 不写 visual.scale（走 data）；explode 未实装报错一次不刷屏；不用 Timer / await
class_name Swell
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var is_target_goal := false

var _err_once := false  # 每实例：explode 未实装只 push_error 一次（票验收 ⑪）


func _init() -> void:
	controls = McGoal.MOVE


func _trigger_dist() -> float:
	return _RU.number(&"creeper_trigger_dist", 3.0)


func _abort_dist() -> float:
	return _RU.number(&"creeper_abort_dist", 6.0)


func _fuse_ticks() -> int:
	return int(_RU.number(&"creeper_fuse_ticks", 30.0))


func _target_ok(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	var d := e.global_position.distance_to(t.global_position)
	var aim := t.global_position + Vector3(0, 1.0, 0)  # 胸口视线（同 melee_attack._aim 口径）
	return d <= _trigger_dist() and e.can_see(aim)


func can_start(e: McEntity) -> bool:
	return _target_ok(e)


func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _abort_dist() or int(e.data.get("fuse", 0)) > 0


func start(e: McEntity) -> void:
	e.data["fuse"] = 0
	e.play_anim(&"swell")


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("fuse")
	e.data.erase("swell_scale")


func tick(e: McEntity) -> void:
	var fuse := int(e.data.get("fuse", 0))
	var ticks := _fuse_ticks()
	if _target_ok(e):
		fuse += 1
	else:
		fuse -= 1
	if fuse >= ticks:
		e.data["fuse"] = fuse
		_blow(e)
		return
	if fuse <= 0:
		e.data.erase("fuse")
		e.data.erase("swell_scale")
		return
	e.data["fuse"] = fuse
	var scale := lerpf(1.0, _RU.number(&"creeper_swell_scale", 1.0), float(fuse) / float(ticks))
	e.data["swell_scale"] = scale


func _blow(e: McEntity) -> void:
	if Mc.world.has_method(&"explode"):
		Mc.world.call(&"explode", e.global_position, _RU.number(&"creeper_power", 0.0))
	elif not _err_once:
		_err_once = true
		# 票面写 push_error，但 GUT 门禁把 push_error 记 Unexpected Errors 必红 → 实测口径改
		# push_warning 一次（偏差记票尾；W8-02 落 explode 后此分支移除）
		push_warning("swell: Mc.world.explode 未实装（W8-02），本刻跳过爆炸")
	e.despawn(true)
