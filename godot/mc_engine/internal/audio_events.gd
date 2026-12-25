extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")

const _PITCH_MIN := 0.5
const _PITCH_MAX := 2
const _CENTER := 0.5
const _LOOP_FADE := 1.0

var _pool = null
var _phase: StringName = &""
var _scan_acc: int = 0
var _precip_kind: StringName = &"none"

func attach(pool) -> void:
	_pool = pool
	Mc.events.on(&"block_broken", _on_block_broken)
	Mc.events.on(&"block_edited", _on_block_edited)
	Mc.events.on(&"explosion", _on_explosion)
	Mc.events.on(&"entity_hurt", _on_entity_hurt)
	Mc.events.on(&"entity_died", _on_entity_died)
	Mc.events.on(&"item_picked_up", _on_item_picked_up)
	Mc.events.on(&"item_broke", _on_item_broke)
	Mc.events.on(&"player_died", _on_player_died)
	Mc.events.on(&"weather_changed", _on_weather_changed)
	Mc.events.on(&"phase_changed", _on_phase_changed)
	Mc.events.on(&"layer_changed", _on_layer_changed)
	Mc.events.on(&"world_ended", _on_world_ended)
	Mc.clock.tick.connect(_on_tick)

func detach() -> void:
	Mc.events.off_all(self)
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_tick):
		Mc.clock.tick.disconnect(_on_tick)
	_pool = null

func _on_block_broken(pos: Vector3i, state: McBlockState, _player) -> void:
	Mc.audio.play(StringName("dig." + String(_group_of(state))), _center(pos))

func _on_block_edited(pos: Vector3i, old: McBlockState, new_st: McBlockState, cause: StringName) -> void:
	if cause == &"player_place" and new_st != null and not new_st.is_air():
		Mc.audio.play(StringName("place." + String(_group_of(new_st))), _center(pos))
		return
	_toggle_sound(pos, old, new_st)

func _toggle_sound(pos: Vector3i, old: McBlockState, new_st: McBlockState) -> void:
	if old == null or new_st == null or old.def_id != new_st.def_id or old.is_air():
		return
	var d := new_st.def()
	if d == null or not d.properties.has(&"open"):
		return
	var half_v: Variant = new_st.get_prop(&"half")
	if half_v != null and str(half_v) == "upper":
		return
	var was := bool(old.get_prop(&"open"))
	var now := bool(new_st.get_prop(&"open"))
	if was == now:
		return
	var verb := "open" if now else "close"
	Mc.audio.play(StringName(verb + "." + String(_group_of(new_st))), _center(pos))

func _on_explosion(center: Vector3, _power: float) -> void:
	Mc.audio.play(&"entity.generic.explode", center)

func _on_entity_hurt(entity, _amount: float, source: Dictionary) -> void:
	var at := _pos_of(entity)
	if entity is McPlayer:
		Mc.audio.play(&"entity.player.hurt", at)
		return
	Mc.audio.play(StringName("entity." + _subject_of(entity) + ".hurt"), at, _pitch_of(entity))
	if StringName(String(source.get("kind", &""))) != &"attack":
		return
	var attacker_v: Variant = source.get("attacker")
	if not (is_instance_valid(attacker_v) and attacker_v is McPlayer):
		return
	var atk := &"entity.player.attack_crit" if bool(source.get("crit", false)) \
		else &"entity.player.attack"
	Mc.audio.play(atk, _pos_of(attacker_v))

func _on_entity_died(entity, _cause: StringName) -> void:
	Mc.audio.play(StringName("entity." + _subject_of(entity) + ".death"), _pos_of(entity),
		_pitch_of(entity))

func _on_item_picked_up(player, _stack: McStack) -> void:
	Mc.audio.play(&"entity.item.pickup", _pos_of(player))

func _on_item_broke(player, _item_id: StringName) -> void:
	Mc.audio.play(&"entity.item.break", _pos_of(player))

func _on_player_died(player) -> void:
	Mc.audio.play(&"entity.player.death", _pos_of(player))

func _on_weather_changed(_state: StringName, _thunder: bool) -> void:
	_sync_rain(_LOOP_FADE)

func _on_phase_changed(phase: StringName, _time: int) -> void:
	_phase = phase

func _on_layer_changed(_from_layer: StringName, to_layer: StringName) -> void:
	if to_layer != &"overworld":
		if _pool != null:
			_pool._stop_loop(_LOOP_FADE)
		return
	_sync_rain(_LOOP_FADE)

func _on_world_ended() -> void:
	_phase = &""
	_scan_acc = 0
	if _pool != null:
		_pool._stop_loop(0)

func _rain_loop_due() -> bool:
	return Mc.world != null and Mc.world.current_layer() == &"overworld" \
		and _Weather.current != &"clear" and _Weather.precip_kind_now() == &"rain"

func _sync_rain(fade: float) -> void:
	if _pool == null:
		return
	_precip_kind = &"rain" if _rain_loop_due() else &"none"
	if _precip_kind == &"rain":
		_pool._start_loop(&"weather.rain")
	else:
		_pool._stop_loop(fade)

func _on_tick(_n: int) -> void:
	var scan := int(_Rule.read(&"audio_ambient_scan_ticks", 0))
	if scan <= 0 or _pool == null or Mc.game == null or Mc.game.player == null \
			or not is_instance_valid(Mc.game.player):
		return
	var kind: StringName = &"rain" if _rain_loop_due() else &"none"
	if kind != _precip_kind:
		_precip_kind = kind
		_sync_rain(_LOOP_FADE)
	_scan_acc += 1
	if _scan_acc < scan:
		return
	_scan_acc = 0
	var pl: Node3D = Mc.game.player
	_tick_birds()
	_tick_mobs(pl.global_position)

func _tick_birds() -> void:
	var chance := float(_Rule.read(&"audio_birds_chance", 0))
	if chance <= 0 or _phase == &"night" or _Weather.current != &"clear":
		return
	if Mc.world == null or Mc.world.current_layer() != &"overworld":
		return
	if _pool._randf() >= chance:
		return
	Mc.audio.play(&"ambience.birds", Vector3.INF)

func _tick_mobs(origin: Vector3) -> void:
	var radius := float(_Rule.read(&"audio_ambient_radius", 0))
	var hi := int(_Rule.read(&"audio_ambient_max_ticks", 0))
	if radius <= 0 or hi <= 0:
		return
	var lo := maxi(int(_Rule.read(&"audio_ambient_min_ticks", 0)), 0)
	var now := Mc.clock.tick_count
	for ent_v: Variant in Mc.entities.overlap(origin, radius, McEntities.LAYER_ENTITY):
		var ent := ent_v as McEntity
		if ent == null or ent.def == null or ent.def.kind != &"mob" or ent.health <= 0:
			continue
		if not ent.has_meta(&"audio_next"):
			ent.set_meta(&"audio_next", now + _pool._randi_range(lo, hi))
			continue
		if now < int(ent.get_meta(&"audio_next", 0)):
			continue
		ent.set_meta(&"audio_next", now + _pool._randi_range(lo, hi))
		Mc.audio.play(StringName("entity." + _subject_of(ent) + ".ambient"),
			ent.global_position, _pitch_of(ent))

func _pos_of(n: Variant) -> Vector3:
	if is_instance_valid(n) and n is Node3D:
		return (n as Node3D).global_position
	return Vector3.INF

func _center(pos: Vector3i) -> Vector3:
	return Vector3(pos) + Vector3(_CENTER, _CENTER, _CENTER)

func _subject_of(ent: Variant) -> String:
	if ent is McEntity and (ent as McEntity).def != null:
		var id := String((ent as McEntity).def.id)
		if id != "":
			var cut := id.rfind(":")
			return id.substr(cut + 1) if cut >= 0 else id
	return "generic"

func _pitch_of(ent: Variant) -> float:
	if not (ent is McEntity):
		return 1.0
	var baby := float(_Rule.read(&"audio_baby_pitch", 0))
	if baby > 0 and bool((ent as McEntity).data.get("baby", false)):
		return clampf(baby, _PITCH_MIN, _PITCH_MAX)
	return 1.0

func _group_of(state: McBlockState) -> StringName:
	var grp := &"stone"
	if state != null:
		var d := state.def()
		if d != null and d.sound_group != &"":
			grp = d.sound_group
	return grp
