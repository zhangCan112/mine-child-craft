extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Raid := preload("res://mc_engine/internal/villager_raid.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

var _world = null

var _raid: Dictionary = {}

var _ticks: int = 0

func _init(p_world = null) -> void:
	_world = p_world

func clear() -> void:
	_raid = {}
	_ticks = 0

func active() -> bool:
	return not _raid.is_empty() and bool(_raid.get("active", false))

func wave() -> int:
	return int(_raid.get("wave", 0))

func raider_count() -> int:
	var alive := 0
	for mob_v: Variant in _raid.get("raiders", []):
		if is_instance_valid(mob_v) and mob_v is McEntity and (mob_v as McEntity).health > 0:
			alive += 1
	return alive

func process_tick() -> void:
	if Mc.game == null or Mc.entities == null:
		return
	var pl: McPlayer = Mc.game.player
	if pl == null or not is_instance_valid(pl) or pl.health <= 0:
		return
	if _raid.is_empty():
		_try_start(pl)
		return
	_ticks += 1
	if _ticks % maxi(int(_Rule.value(&"raid_step_ticks")), 1) != 0:
		return
	_Raid.step_raid(_raid)
	if not bool(_raid.get("active", false)):
		_raid = {}

func _try_start(pl: McPlayer) -> void:
	var omen := _rule_id(&"raid_bad_omen_effect")
	if omen == &"":
		return
	var level := 0
	for eff: Dictionary in pl.get_effects():
		if StringName(String(eff.get("id", ""))) != omen:
			continue
		level = maxi(int(eff.get("amplifier", 0)) + 1, level)
	if level <= 0:
		return
	var radius := float(_Rule.value(&"raid_trigger_radius"))
	if radius <= 0:
		return
	var villager := _Raid.nearest_villager(pl.global_position, radius)
	if villager == null:
		return
	_raid = _Raid.start_raid(_Topo.floor_pos(villager.global_position), level)
	_ticks = 0
	pl.remove_effect(omen)

static func _rule_id(key: StringName) -> StringName:
	var v: Variant = _Rule.value(key)
	if (v is String or v is StringName) and String(v) != "":
		return StringName(String(v))
	return &""
