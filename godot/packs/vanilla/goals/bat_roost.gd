class_name BatRoost
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var player_dist := 4.0
@export var roost_chance := 0.02
@export var is_target_goal := false

var _roosting := false

func _init() -> void:
	controls = McGoal.MOVE

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _ceiling_ok(e: McEntity) -> bool:
	var p := e.global_position
	var st := Mc.world.get_block(Vector3i(floori(p.x), floori(p.y) + 1, floori(p.z)))
	return st != null and not st.is_air()

func _player_near(e: McEntity) -> bool:
	var p := _player()
	if p == null:
		return false
	return e.global_position.distance_to(p.global_position) \
		<= _RU.number(&"bat_roost_player_dist", player_dist)

func can_start(e: McEntity) -> bool:
	if bool(e.data.get("roosting", false)):
		return true
	if not _ceiling_ok(e):
		return false
	if bool(e.data.get("force_roost", false)):
		return true
	if _player_near(e):
		return false
	return e.rng.randf() < _RU.number(&"bat_roost_chance", roost_chance)

func can_continue(e: McEntity) -> bool:
	if not _ceiling_ok(e):
		return false
	if _player_near(e):
		return false
	if e.data.has("hurt_by"):
		return false
	return true

func start(e: McEntity) -> void:
	_roosting = true
	e.data["roosting"] = true
	e.data["wish3d"] = Vector3.ZERO
	e.stop_nav()
	e.play_anim(&"resting")

func stop(e: McEntity) -> void:
	_roosting = false
	e.data.erase("roosting")
	e.data.erase("force_roost")
	e.play_anim(&"flying")

func tick(e: McEntity) -> void:
	if _roosting:
		e.data["wish3d"] = Vector3.ZERO
