class_name TurtleEggLay
extends McGoal

const _Eco := preload("res://packs/vanilla/m8_ecology.gd")

const _MISS := Vector3i(1 << 28, 1 << 28, 1 << 28)
const _SAND := &"minecraft:sand"
const SCAN_RADIUS := 8
const SCAN_DY := 2
const LAY_STOP := 2.0
const LAY_TARGET_LIFT := 1.0
const NAV_RETRY := 20

@export var is_target_goal := false

var _sand: Vector3i = _MISS
var _nav_at: int = 0

func _init() -> void:
	controls = McGoal.MOVE

func _is_lay_cell(cell: Vector3i) -> bool:
	if Mc.world == null:
		return false
	var ground := Mc.world.get_block(cell)
	if ground == null or ground.def_id != _SAND:
		return false
	var top := Mc.world.get_block(cell + Vector3i(0, 1, 0))
	return top != null and top.is_air()

func _find_lay_cell(e: McEntity) -> Vector3i:
	var p := e.global_position
	var c := Vector3i(floori(p.x), floori(p.y), floori(p.z))
	for r in range(0, SCAN_RADIUS + 1):
		for dy in range(-SCAN_DY, SCAN_DY + 1):
			for dx in range(-r, r + 1):
				for dz in range(-r, r + 1):
					if maxi(absi(dx), absi(dz)) != r:
						continue
					var cell := Vector3i(c.x + dx, c.y + dy, c.z + dz)
					if _is_lay_cell(cell):
						return cell
	return _MISS

func can_start(e: McEntity) -> bool:
	if e == null or not is_instance_valid(e) or e.def == null:
		return false
	if not bool(e.data.get("has_egg", false)) or Mc.world == null:
		return false
	_sand = _find_lay_cell(e)
	return _sand != _MISS

func can_continue(e: McEntity) -> bool:
	return e != null and is_instance_valid(e) \
		and bool(e.data.get("has_egg", false)) and _sand != _MISS

func start(e: McEntity) -> void:
	e.play_anim(&"walk")
	_nav_at = 0

func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase("look_at")
	_sand = _MISS
	_nav_at = 0

func tick(e: McEntity) -> void:
	if _sand == _MISS or Mc.world == null:
		return
	var target := Vector3(_sand) + Vector3(0.5, LAY_TARGET_LIFT, 0.5)
	if e.global_position.distance_to(target) <= LAY_STOP:
		e.stop_nav()
		if _Eco.lay_turtle_egg(e, _sand):
			_sand = _MISS
		return
	e.data["look_at"] = target
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	if now >= _nav_at:
		_nav_at = now + NAV_RETRY
		e.nav_to(target)
