class_name AxolotlPlayDead
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const DEFAULT_TICKS := 200
const DEFAULT_CD := 400
const MOVE_EPS := 0.5

@export var is_target_goal := false

var _last_hp := -1.0
var _last_anim := &""

func _init() -> void:
	controls = McGoal.MOVE

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func _ticks() -> int:
	var t := int(_RU.number(&"axolotl_play_dead_ticks", float(DEFAULT_TICKS)))
	return DEFAULT_TICKS if t <= 0 else t

func _cd_ticks() -> int:
	var t := int(_RU.number(&"axolotl_play_dead_cd_ticks", float(DEFAULT_CD)))
	return DEFAULT_CD if t <= 0 else t

func can_start(e: McEntity) -> bool:
	_drive_pose(e, false)
	if e.def == null:
		return false
	var baseline := _last_hp if _last_hp >= 0.0 else e.def.max_health
	var dropped := e.health < baseline - 0.001
	_last_hp = e.health
	if not dropped:
		return false
	if e.health <= 0.0:
		return false
	if e.health > e.def.max_health * 0.5:
		return false
	if Mc.clock == null:
		return false
	return _now() >= int(e.data.get("play_dead_cd_until", 0))

func can_continue(e: McEntity) -> bool:
	if not bool(e.data.get("playing_dead", false)):
		return false
	if Mc.clock == null:
		return false
	return _now() < int(e.data.get("play_dead_until", 0))

func start(e: McEntity) -> void:
	var t := _ticks()
	e.data["playing_dead"] = true
	e.data["play_dead_until"] = _now() + t
	e.data["wish3d"] = Vector3.ZERO
	e.data.erase("look_at")
	e.stop_nav()
	e.add_effect(&"minecraft:regeneration", t, 0)
	e.play_anim(&"play_dead")
	_last_anim = &"play_dead"

func stop(e: McEntity) -> void:
	e.data.erase("playing_dead")
	e.data.erase("play_dead_until")
	if Mc.clock != null:
		e.data["play_dead_cd_until"] = _now() + _cd_ticks()
	_last_anim = &""
	_drive_pose(e, false)

func tick(e: McEntity) -> void:
	_last_hp = e.health
	e.data["wish3d"] = Vector3.ZERO
	_drive_pose(e, true)

func _drive_pose(e: McEntity, dead: bool) -> void:
	if e == null or e.def == null:
		return
	var want := &""
	if dead:
		want = &"play_dead"
	elif _in_water(e):
		want = &"swim"
	elif Vector2(e.velocity.x, e.velocity.z).length() > MOVE_EPS:
		want = &"walk"
	else:
		want = &"idle"
	if want == _last_anim or want == &"":
		return
	_last_anim = want
	e.play_anim(want)

func _in_water(e: McEntity) -> bool:
	var p := e.global_position
	var cell := Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid \
		and st.def().light_emission == 0
