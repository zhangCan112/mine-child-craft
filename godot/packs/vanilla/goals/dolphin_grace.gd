class_name DolphinGrace
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const CHECK_INTERVAL := 10
const PACK_RADIUS := 16.0
const GRACE_TICKS := 100

@export var is_target_goal := false

var _check_left := 0
var _last_attacker: Node3D = null

func _init() -> void:
	controls = McGoal.TARGET

func can_start(_e: McEntity) -> bool:
	return true

func can_continue(_e: McEntity) -> bool:
	return true

func tick(e: McEntity) -> void:
	_check_left -= 1
	if _check_left <= 0:
		_check_left = CHECK_INTERVAL
		_grace(e)
	_pack(e)

func _grace(e: McEntity) -> void:
	var r := _RU.number(&"dolphin_grace_radius", 9.0)
	if r <= 0.0:
		return
	var p := Mc.game.player
	if p == null or not is_instance_valid(p) or p.health <= 0.0:
		return
	if not _player_in_water(p):
		return
	if e.global_position.distance_to(p.global_position) > r:
		return
	p.add_effect(&"minecraft:speed", GRACE_TICKS, 0)
	e.data["grace_given"] = true

func _player_in_water(p: Node3D) -> bool:
	var pos := p.global_position
	var cell := Vector3i(floori(pos.x), floori(pos.y + 0.1), floori(pos.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid \
		and st.def().light_emission == 0

func _pack(e: McEntity) -> void:
	var v: Variant = e.data.get("hurt_by")
	if not (v is Node3D) or not is_instance_valid(v as Node3D):
		return
	var attacker := v as Node3D
	if attacker == _last_attacker:
		return
	_last_attacker = attacker
	for other_v in Mc.entities.overlap(e.global_position, PACK_RADIUS):
		var other := other_v as McEntity
		if other == null or other == e or not is_instance_valid(other):
			continue
		if other.def == null or other.def.id != e.def.id or other.health <= 0.0:
			continue
		other.data["hurt_by"] = attacker
