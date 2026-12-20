extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Vibrations := preload("res://mc_engine/internal/vibrations.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _CENTER := 0.5

var _step_acc: float = 0
var _swim_acc: float = 0

func stepped(dxz: float, below: McBlockState, at: Vector3, who: Node3D = null) -> void:
	if dxz <= 0:
		return
	var dist := float(_Rule.read(&"audio_step_distance", 0))
	var next := _stride(_step_acc + dxz, dist)
	if next != _step_acc + dxz:
		Mc.audio.play(StringName("step." + String(_group_of(below))), at)
		_Vibrations.emit(_Topo.floor_pos(at), &"step", who)
	_step_acc = next

func swam(dxz: float, at: Vector3) -> void:
	if dxz <= 0:
		return
	var dist := float(_Rule.read(&"audio_swim_distance", 0))
	var next := _stride(_swim_acc + dxz, dist)
	if next != _swim_acc + dxz:
		Mc.audio.play(&"entity.player.swim", at)
	_swim_acc = next

func _stride(acc: float, dist: float) -> float:
	if dist > 0 and acc >= dist:
		return fmod(acc, dist)
	return acc

func enter_water(at: Vector3, fall: float) -> void:
	if fall >= float(_Rule.read(&"audio_splash_fall", 0)):
		Mc.audio.play(&"entity.player.splash", at)

func mine(state: McBlockState, elapsed: int, total: int, pos: Vector3i) -> void:
	if state == null:
		return
	var every := int(_Rule.read(&"audio_dig_hit_ticks", 0))
	if every <= 0 or elapsed <= 0 or total <= every or (elapsed - 1) % every != 0:
		return
	Mc.audio.play(StringName("hit." + String(_group_of(state))), _center(pos))

func eat_bite(at: Vector3, drink: bool) -> void:
	Mc.audio.play(&"entity.generic.drink" if drink else &"entity.generic.eat", at)

func eat_done(at: Vector3, drink: bool) -> void:
	if not drink:
		Mc.audio.play(&"entity.player.burp", at)

func bow_draw(at: Vector3) -> void:
	Mc.audio.play(&"item.bow.draw", at)

func bow_shoot(at: Vector3) -> void:
	Mc.audio.play(&"entity.arrow.shoot", at)

func shield_block(at: Vector3) -> void:
	Mc.audio.play(&"item.shield.block", at)

func hurt(at: Vector3) -> void:
	Mc.audio.play(&"entity.player.hurt", at)

func levelup(at: Vector3) -> void:
	Mc.audio.play(&"entity.player.levelup", at)

func screen_open(node: Node, id: StringName, pos: Vector3i) -> void:
	var at := _center(pos)
	var close_event := StringName("ui." + String(id) + ".close")
	Mc.audio.play(StringName("ui." + String(id) + ".open"), at)
	if node == null:
		return
	node.tree_exited.connect(func() -> void:
		if Mc.game == null or Mc.game.player == null:
			return
		Mc.audio.play(close_event, at))

func _center(pos: Vector3i) -> Vector3:
	return Vector3(pos) + Vector3(_CENTER, _CENTER, _CENTER)

func _group_of(state: McBlockState) -> StringName:
	var grp := &"stone"
	if state != null:
		var d := state.def()
		if d != null and d.sound_group != &"":
			grp = d.sound_group
	return grp
