class_name ChickenLayEgg
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

@export var egg_min := 6000
@export var egg_max := 12000
@export var is_target_goal := false

func _init() -> void:
	controls = 0

func _now() -> int:
	return int(Mc.clock.tick_count) if Mc.clock != null else 0

func can_start(e: McEntity) -> bool:
	if bool(e.data.get("baby", false)):
		return false
	if not e.data.has(&"egg_next_tick"):
		e.data[&"egg_next_tick"] = _now() + e.rng.randi_range(
			int(_RU.number(&"chicken_egg_min", float(egg_min))),
			int(_RU.number(&"chicken_egg_max", float(egg_max))))
		return false
	return _now() >= int(e.data[&"egg_next_tick"])

func can_continue(e: McEntity) -> bool:
	return false

func start(e: McEntity) -> void:
	if not Mc.items.has(&"minecraft:egg"):
		e.data[&"egg_next_tick"] = _now() + e.rng.randi_range(
			int(_RU.number(&"chicken_egg_min", float(egg_min))),
			int(_RU.number(&"chicken_egg_max", float(egg_max))))
		return
	Mc.entities.spawn(&"mc:item", e.global_position + Vector3(0, 0.2, 0),
		{"stack": {"item_id": "minecraft:egg", "count": 1, "data": {}}})
	e.data[&"egg_next_tick"] = _now() + e.rng.randi_range(
		int(_RU.number(&"chicken_egg_min", float(egg_min))),
		int(_RU.number(&"chicken_egg_max", float(egg_max))))
