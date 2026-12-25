class_name Pellet
extends McGoal

@export var projectile: StringName = &"trial:pellet"
@export var cooldown := 40
@export var speed := 20.0
@export var damage := 1.0
@export var muzzle_height := 0.5
@export var muzzle_fwd := 0.5

func _init() -> void:
	controls = 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func can_start(e: McEntity) -> bool:
	var p := _player()
	if p == null:
		return false
	return e.global_position.distance_to(p.global_position) <= e.def.follow_range

func can_continue(e: McEntity) -> bool:
	return can_start(e)

func start(e: McEntity) -> void:
	e.data["target"] = _player()
	e.data["cd_pellet"] = 0

func stop(e: McEntity) -> void:
	e.data.erase("target")
	e.data.erase("cd_pellet")

func tick(e: McEntity) -> void:
	var cd := int(e.data.get("cd_pellet", 0))
	if cd > 0:
		cd -= 1
		e.data["cd_pellet"] = cd
	var t := e.target()
	if t == null or cd > 0:
		return
	var dir := (t.global_position - e.global_position).normalized()
	if dir.length_squared() < 0.25:
		return
	var muzzle := e.global_position + Vector3.UP * muzzle_height + dir * muzzle_fwd
	var p := Mc.entities.spawn(projectile, muzzle, {"owner": e, "damage": damage})
	if p == null:
		return
	p.launch(dir * speed)
	e.data["cd_pellet"] = cooldown
	e.play_anim(&"attack")
