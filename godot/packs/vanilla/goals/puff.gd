class_name Puff
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const SCALE_GAIN := 0.5
const HIT_RADIUS := 0.75
const HURT_AT := 0.5
const RELAX_MULT := 1.5
const FULL := 1.0

@export var is_target_goal := false

func _init() -> void:
	controls = McGoal.MOVE

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _trigger() -> float:
	return _RU.number(&"puff_trigger_dist", 0.0)

func can_start(e: McEntity) -> bool:
	var p := _player()
	if p == null or _trigger() <= 0.0:
		return false
	return e.global_position.distance_to(p.global_position) <= _trigger()

func can_continue(e: McEntity) -> bool:
	return float(e.data.get("puff", 0.0)) > 0.0

func start(e: McEntity) -> void:
	if not e.data.has("puff"):
		e.data["puff"] = 0.0

func stop(e: McEntity) -> void:
	e.data["puff"] = 0.0
	_scale(e, 0.0)

func tick(e: McEntity) -> void:
	var ticks := _RU.number(&"puff_ticks", 0.0)
	if ticks <= 0.0:
		return
	var step := 1.0 / ticks
	var puff := float(e.data.get("puff", 0.0))
	var p := _player()
	var near := p != null and e.global_position.distance_to(p.global_position) <= _trigger() * RELAX_MULT
	puff = minf(FULL, puff + step) if near else maxf(0.0, puff - step)
	e.data["puff"] = puff
	_scale(e, puff)
	if puff >= HURT_AT:
		_sting(e, p)

func _scale(e: McEntity, puff: float) -> void:
	var vis := e.get_node_or_null(^"Visual") as Node3D
	if vis != null:
		vis.scale = Vector3.ONE * (1.0 + SCALE_GAIN * puff)

func _sting(e: McEntity, p: Node3D) -> void:
	if p == null:
		return
	for other in Mc.entities.overlap(e.global_position, e.def.hitbox.x * HIT_RADIUS):
		if other == p:
			p.damage(_RU.number(&"puff_damage", 0.0), {"kind": &"attack", "attacker": e})
			return
