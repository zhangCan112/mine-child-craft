extends McGenerator

const _HOSTS: Array[StringName] = [&"minecraft:stone", &"minecraft:deepslate"]

func _init() -> void:
	stage = &"decorate"
	priority = 10

func _rule(name: StringName, default: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return default
	return cb.call(name, default)

func _overworld_on() -> bool:
	return String(_rule(&"worldgen_profile", "plains")) == "overworld"

func apply(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator) -> void:
	var state := {}
	while apply_step(chunk_pos, world, rng, state):
		pass

func apply_step(chunk_pos: Vector2i, world: McWorld, rng: RandomNumberGenerator,
		state: Dictionary) -> bool:
	if not state.has("init"):
		if not _overworld_on():
			return false
		var veins_v: Variant = _rule(&"ore_veins", [])
		if not (veins_v is Array) or (veins_v as Array).is_empty():
			return false
		state["init"] = true
		state["veins"] = veins_v
		state["vi"] = 0
	var veins: Array = state["veins"]
	var vi: int = int(state["vi"])
	if vi >= veins.size():
		return false
	var ox: int = chunk_pos.x << 4
	var oz: int = chunk_pos.y << 4
	var vein_v: Variant = veins[vi]
	if vein_v is Dictionary:
		var vein: Dictionary = vein_v
		var block_id := StringName(String(vein.get("block", "")))
		if block_id != &"" and Mc.blocks.has(block_id):
			var lo: int = maxi(int(vein.get("min_y", 0)), -60)
			var hi: int = mini(int(vein.get("max_y", 0)), 319)
			var tries: int = maxi(int(vein.get("tries", 0)), 0)
			var size: int = maxi(int(vein.get("size", 0)), 1)
			if hi >= lo:
				var ore := Mc.blocks.state(block_id)
				for t in range(tries):
					var px: int = ox + rng.randi_range(0, 15)
					var pz: int = oz + rng.randi_range(0, 15)
					var py: int = rng.randi_range(lo, hi)
					for s in range(size):
						var pos := Vector3i(px, py, pz)
						if world.chunk_of(pos) == chunk_pos:
							var host := world.get_block(pos).def_id
							if _HOSTS.has(host):
								world.edit(pos, ore, &"generation")
						px += rng.randi_range(-1, 1)
						py += rng.randi_range(-1, 1)
						pz += rng.randi_range(-1, 1)
	state["vi"] = vi + 1
	return vi + 1 < veins.size()
