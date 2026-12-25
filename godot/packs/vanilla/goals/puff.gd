class_name Puff
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const HIT_RADIUS := 0.75
const HURT_AT := 0.5
const RELAX_MULT := 1.5
const FULL := 1.0
const STAGE_MID := 0.35
const STAGE_LARGE := 0.85

@export var is_target_goal := true

var _stage := -1

func _init() -> void:
	controls = 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _trigger() -> float:
	return _RU.number(&"puff_trigger_dist", 0.0)

func _is_threat(n: Node) -> bool:
	if n is McPlayer:
		return (n as McPlayer).health > 0.0
	if n is McEntity:
		var e := n as McEntity
		return e.def != null and e.def.kind == &"mob" and e.health > 0.0 \
			and e.def.category != &"aquatic"
	return false

func _threat_near(e: McEntity, dist: float) -> bool:
	for other in Mc.entities.overlap(e.global_position, dist):
		if other == e:
			continue
		if _is_threat(other):
			return true
	return false

func can_start(e: McEntity) -> bool:
	var d := _trigger()
	if d <= 0.0:
		return false
	return _threat_near(e, d)

func can_continue(e: McEntity) -> bool:
	return float(e.data.get("puff", 0.0)) > 0.0

func start(e: McEntity) -> void:
	if not e.data.has("puff"):
		e.data["puff"] = 0.0
	_stage = -1
	_apply(e, _stage_for(float(e.data["puff"])))

func stop(e: McEntity) -> void:
	e.data["puff"] = 0.0
	_apply(e, 0)

func tick(e: McEntity) -> void:
	var ticks := _RU.number(&"puff_ticks", 0.0)
	if ticks <= 0.0:
		return
	var step := 1.0 / ticks
	var puff := float(e.data.get("puff", 0.0))
	var near := _threat_near(e, _trigger() * RELAX_MULT)
	puff = minf(FULL, puff + step) if near else maxf(0.0, puff - step)
	e.data["puff"] = puff
	_apply(e, _stage_for(puff))
	if puff >= HURT_AT:
		_sting(e)

func _stage_for(puff: float) -> int:
	if puff < STAGE_MID:
		return 0
	if puff < STAGE_LARGE:
		return 1
	return 2

func _apply(e: McEntity, stage: int) -> void:
	e.data["puff_stage"] = stage
	if stage == _stage:
		return
	_stage = stage
	var vis := e.get_node_or_null(^"Visual") as Node3D
	if vis != null:
		_set_stage(vis, stage)

func _set_stage(n: Node, stage: int) -> void:
	for c in n.get_children():
		var b := c as Node3D
		if b != null:
			var nm := String(b.name)
			if nm.begins_with("mid_"):
				b.visible = stage == 1
			elif nm.begins_with("large_"):
				b.visible = stage == 2
			else:
				b.visible = stage == 0
			_set_stage(b, stage)

func _sting(e: McEntity) -> void:
	var poison := int(_RU.number(&"puff_poison_ticks", 120.0))
	var radius := maxf(e.def.hitbox.x * HIT_RADIUS, 0.9)
	for other in Mc.entities.overlap(e.global_position, radius,
			McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER):
		if other == e:
			continue
		if not _is_threat(other):
			continue
		var dmg := _RU.number(&"puff_damage", 0.0)
		other.damage(dmg, {"kind": &"attack", "attacker": e})
		if poison > 0 and other.has_method("add_effect"):
			other.call("add_effect", &"minecraft:poison", poison, 0)
