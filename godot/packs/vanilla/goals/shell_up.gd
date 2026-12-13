class_name ShellUp
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const UNFOLDED: Array[String] = ["body", "right_hind_leg", "left_hind_leg",
	"right_front_leg", "left_front_leg"]
const UNDEAD: Array[StringName] = [&"minecraft:zombie", &"minecraft:husk",
	&"minecraft:zombie_villager", &"minecraft:drowned", &"minecraft:skeleton",
	&"minecraft:stray", &"minecraft:bogged"]

@export var trigger_dist := 3.0
@export var hold_ticks := 100
@export var undead_dist := 7.0
@export var scute_interval := 6000
@export var is_target_goal := false

var _left := 0
var _last_hurt: Node3D = null

func _init() -> void:
	controls = McGoal.MOVE

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null

func _hurt_by(e: McEntity) -> Node3D:
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null

func _undead_near(e: McEntity) -> bool:
	var now := _now()
	if now < int(e.data.get(&"shell_scan_at", 0)):
		return bool(e.data.get(&"undead_near", false))
	e.data[&"shell_scan_at"] = now + 40
	var found := false
	for o_v in Mc.entities.overlap(e.global_position,
			_RU.number(&"shell_undead_dist", undead_dist)):
		var o := o_v as McEntity
		if o == null or o == e or o.def == null or o.health <= 0.0:
			continue
		if o.def.id in UNDEAD:
			found = true
			break
	e.data[&"undead_near"] = found
	return found

func _scute_interval() -> int:
	return int(_RU.number(&"armadillo_scute_interval", float(scute_interval)))

func _drop_scute(e: McEntity) -> void:
	e.data[&"scute_next_tick"] = _now() + _scute_interval()
	if not Mc.items.has(&"minecraft:armadillo_scute"):
		return
	Mc.entities.spawn(&"mc:item", e.global_position + Vector3(0, 0.4, 0),
		{"stack": {"item_id": "minecraft:armadillo_scute", "count": 1, "data": {}}})

func can_start(e: McEntity) -> bool:
	if not e.data.has(&"scute_next_tick"):
		e.data[&"scute_next_tick"] = _now() + _scute_interval()
	elif _now() >= int(e.data[&"scute_next_tick"]):
		_drop_scute(e)
	var h := _hurt_by(e)
	if h != null and h != _last_hurt:
		return true
	var p := _player()
	if p != null and e.global_position.distance_to(p.global_position) \
			<= _RU.number(&"shell_trigger_dist", trigger_dist):
		return true
	return _undead_near(e)

func can_continue(e: McEntity) -> bool:
	return _left < int(_RU.number(&"shell_ticks", float(hold_ticks)))

func start(e: McEntity) -> void:
	_left = 0
	_last_hurt = _hurt_by(e)
	e.data["shell"] = true
	e.stop_nav()
	_set_rolled(e, true)
	e.play_anim(&"roll_up")

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("shell")
	e.data.erase(&"shell_scan_at")
	e.data.erase(&"undead_near")
	_left = 0
	_set_rolled(e, false)
	e.play_anim(&"unroll")

func tick(e: McEntity) -> void:
	var h := _hurt_by(e)
	if h != null:
		_last_hurt = h
	_left += 1
	e.stop_nav()

func _set_rolled(e: McEntity, on: bool) -> void:
	var vis := e.get_node_or_null(^"Visual")
	if vis == null:
		return
	var ball := vis.find_child("body_rolled_up", true, false)
	if ball is Node3D:
		(ball as Node3D).visible = on
	for bone in UNFOLDED:
		var n := vis.find_child(bone, true, false)
		if n is Node3D:
			(n as Node3D).visible = not on
