## orbit.gd — pack
## 职责：TrialPack 自定义移动 goal Orbit（票 W11-01 契约 1）：绕玩家半径 radius 格轨道行进——每刻按 data["orbit_phase"]
##   推进方位角（每刻 TAU × step）并 nav_to 轨道点；data["orbit_ticks"] 每刻 +1（轨道刻数，T4 白盒计数）
## interface: class_name Orbit（extends McGoal；controls = MOVE）· @export radius / step
## 依赖: McGoal / McEntity / Mc.game.player
## 可测性: headless GUT tests/gate/test_t4_trial_pack.gd ①（orbit_ticks 每刻递增；卸包冻结不增）
## 禁止事项: 只用 nav_to / stop_nav / data（API §3.4）；不读 e._xxx（T8）；不用墙钟
class_name Orbit
extends McGoal

@export var radius := 3.0  # 轨道半径（格；数据缺省）
@export var step := 0.025  # 每刻方位角步进（圈；40 刻一圈）


func _init() -> void:
	controls = McGoal.MOVE


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func can_start(e: McEntity) -> bool:
	return _player() != null


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	# 起始方位 = 当前实体相对玩家的方位（轨道从脚下接续，不跳变）
	var p := _player()
	if p == null:
		return
	var off := e.global_position - p.global_position
	e.data["orbit_phase"] = atan2(off.z, off.x)
	e.data["orbit_ticks"] = int(e.data.get("orbit_ticks", 0))


func stop(e: McEntity) -> void:
	e.stop_nav()


func tick(e: McEntity) -> void:
	var p := _player()
	if p == null:
		return
	e.data["orbit_ticks"] = int(e.data.get("orbit_ticks", 0)) + 1
	var ang := float(e.data.get("orbit_phase", 0.0)) + TAU * step
	e.data["orbit_phase"] = ang
	var point := p.global_position + Vector3(cos(ang), 0.0, sin(ang)) * radius
	point.y = e.global_position.y
	e.nav_to(point)
