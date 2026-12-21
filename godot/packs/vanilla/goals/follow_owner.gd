class_name FollowOwner
extends McGoal

@export var start_dist := 10.0
@export var stop_dist := 3.0
@export var teleport_dist := 16.0
@export var speed_mult := 1.2
@export var is_target_goal := false

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)

func _init() -> void:
	controls = McGoal.MOVE | McGoal.LOOK

func _owner(e: McEntity) -> McPlayer:
	var v: Variant = e.data.get("owner")
	var n: Node = null
	if (v is String or v is StringName) and String(v) == "__player__":
		if Mc.game != null:
			n = Mc.game.player
	elif v is int:
		var r: Variant = instance_from_id(int(v))
		if r is Node:
			n = r as Node
	elif is_instance_valid(v) and v is Node:
		n = v as Node
	if n == null or not is_instance_valid(n):
		if bool(e.data.get("tamed", false)) and v == null and Mc.game != null:
			n = Mc.game.player
		else:
			return null
	if n is McPlayer and (n as McPlayer).health > 0.0:
		if not is_instance_valid(v) or not (v is Node):
			e.data["owner"] = n
		return n as McPlayer
	return null

func _d(e: McEntity, o: McPlayer) -> float:
	return e.global_position.distance_to(o.global_position)

func can_start(e: McEntity) -> bool:
	if not bool(e.data.get("tamed", false)):
		return false
	if bool(e.data.get("sitting", false)):
		return false
	var o := _owner(e)
	if o == null:
		return false
	if e.target() != null:
		return false
	return _d(e, o) > start_dist

func can_continue(e: McEntity) -> bool:
	if not bool(e.data.get("tamed", false)):
		return false
	if bool(e.data.get("sitting", false)):
		return false
	var o := _owner(e)
	if o == null:
		return false
	if e.target() != null:
		return false
	return _d(e, o) > stop_dist

func start(e: McEntity) -> void:
	e.data[&"speed_mult"] = speed_mult
	e.play_anim(&"walk")

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	e.data.erase("look_at")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)

func tick(e: McEntity) -> void:
	var o := _owner(e)
	if o == null:
		return
	e.data["look_at"] = o.global_position + Vector3(0, 1.0, 0)
	var d := _d(e, o)
	if d > teleport_dist and o.is_on_floor():
		var spot := _spot_near(o, e)
		if spot != Vector3.ZERO:
			e.teleport(spot)
			return
	var cell := Vector3i(floori(o.global_position.x), 0, floori(o.global_position.z))
	if cell != _nav_cell:
		_nav_cell = cell
		e.nav_to(o.global_position)

func _spot_near(o: McPlayer, e: McEntity) -> Vector3:
	var base := o.global_position
	for k in range(8):
		var ang := TAU * float(k) / 8.0
		var cand := base + Vector3(cos(ang) * 2.0, 0, sin(ang) * 2.0)
		var cell := Vector3i(floori(cand.x), floori(cand.y), floori(cand.z))
		var ground := Mc.world.get_block(cell + Vector3i(0, -1, 0))
		if ground == null or ground.is_air():
			continue
		var feet := Mc.world.get_block(cell)
		var head := Mc.world.get_block(cell + Vector3i(0, 1, 0))
		if feet != null and not feet.is_air():
			continue
		if head != null and not head.is_air():
			continue
		if cand.distance_to(e.global_position) < 2.0:
			continue
		return cand
	return Vector3.ZERO
