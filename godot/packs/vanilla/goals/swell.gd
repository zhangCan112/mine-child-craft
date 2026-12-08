## swell.gd — pack
## 职责：Swell goal（票 W7-04 契约 1 #16 / W8-02 契约 3）：引信可逆 + 满格爆炸，细节见下方注释
## interface: class_name Swell（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity、rule_util（creeper_* / swell_flash_period）
## 可测性: headless GUT（tests/unit/test_hostile_others.gd ②③、test_goals_combat ⑪）
## 禁止事项: 不写 visual.scale / 材质（走 data）；explode 后 despawn(true)（掉落 cause=explosion 归 W8-03 链）；不用 Timer / await
# 口径：目标 ≤ trigger_dist 且 can_see → 引信 +1；满 fuse_ticks → Mc.world.explode(pos, creeper_power, e)
# + despawn(true)；目标 > abort_dist 或不可见 → stop（data.fuse 冻结保留——M1 简化：再靠近 start 续燃，
# 票验收 ③）；白闪经 swell_flash_period 写 data["swell_flash"]；缩放走 data["swell_scale"]
class_name Swell
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var is_target_goal := false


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


# can_continue 假 → stop：fuse 冻结保留（可逆续燃，票 W8-02 契约 3 简化口径）
func can_continue(e: McEntity) -> bool:
	var t := e.target()
	if t == null or not is_instance_valid(t):
		return false
	return e.global_position.distance_to(t.global_position) <= _abort_dist() \
		and e.can_see(t.global_position + Vector3(0, 1.0, 0))


func start(e: McEntity) -> void:
	if not e.data.has("fuse"):
		e.data["fuse"] = 0  # 首次起爆从 0；续燃保留旧值（原版可逆）
	# 票 R2-07 ④：不播烘焙的 swelling 轨（该轨把 swell_amount 固定为 1、是常量 2.8× 终态，叠加实时缩放会
	# 双重放大）；膨胀表现 = 每刻写 data["swell_scale"]（见 tick），引擎 _tick_visual 按它均匀缩放根节点


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("swell_scale")  # fuse 保留 → 下次 start 续燃


func tick(e: McEntity) -> void:
	var fuse := int(e.data.get("fuse", 0))
	var ticks := _fuse_ticks()
	fuse = mini(fuse + 1, ticks)
	if fuse >= ticks and ticks > 0:
		e.data["fuse"] = fuse
		_blow(e)
		return
	e.data["fuse"] = fuse
	var period := int(_RU.number(&"swell_flash_period", 4.0))
	e.data["swell_flash"] = period > 0 and fuse % period < period / 2
	var scale := lerpf(1.0, _RU.number(&"creeper_swell_scale", 1.0), float(fuse) / float(ticks))
	e.data["swell_scale"] = scale


func _blow(e: McEntity) -> void:
	Mc.world.explode(e.global_position, _RU.number(&"creeper_power", 0.0), e)
	e.despawn(true)
