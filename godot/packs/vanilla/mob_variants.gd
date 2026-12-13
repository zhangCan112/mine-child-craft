extends RefCounted

const TROPICAL_PRESETS: Array = [
	{"name": "anemone", "tint": [0.98, 0.45, 0.14]},
	{"name": "black_tang", "tint": [0.25, 0.25, 0.28]},
	{"name": "blue_dory", "tint": [0.22, 0.48, 0.96]},
	{"name": "butterfly_fish", "tint": [0.96, 0.90, 0.32]},
	{"name": "cichlid", "tint": [0.25, 0.72, 0.95]},
	{"name": "clownfish", "tint": [0.99, 0.50, 0.16]},
	{"name": "cotton_candy_betta", "tint": [0.96, 0.58, 0.76]},
	{"name": "dottyback", "tint": [0.72, 0.28, 0.82]},
	{"name": "emperor_red_snapper", "tint": [0.92, 0.22, 0.22]},
	{"name": "goatfish", "tint": [0.96, 0.86, 0.55]},
	{"name": "moorish_idol", "tint": [0.92, 0.92, 0.90]},
	{"name": "ornate_butterflyfish", "tint": [0.98, 0.68, 0.30]},
	{"name": "parrotfish", "tint": [0.24, 0.82, 0.74]},
	{"name": "queen_angelfish", "tint": [0.48, 0.88, 0.28]},
	{"name": "red_cichlid", "tint": [0.82, 0.20, 0.24]},
	{"name": "red_lipped_blenny", "tint": [0.76, 0.58, 0.56]},
	{"name": "red_snapper", "tint": [0.95, 0.32, 0.22]},
	{"name": "threadfin", "tint": [0.94, 0.78, 0.36]},
	{"name": "tomato_clownfish", "tint": [0.92, 0.28, 0.18]},
	{"name": "triggerfish", "tint": [0.72, 0.75, 0.78]},
	{"name": "yellowtail_parrotfish", "tint": [0.32, 0.78, 0.68]},
	{"name": "yellow_tang", "tint": [0.98, 0.90, 0.18]},
]

const SHEEP_COLORS: Dictionary = {
	"white": [1.0, 1.0, 1.0],
	"light_gray": [0.78, 0.78, 0.78],
	"gray": [0.45, 0.46, 0.48],
	"black": [0.22, 0.22, 0.25],
	"brown": [0.55, 0.40, 0.26],
	"pink": [0.94, 0.62, 0.72],
	"red": [0.85, 0.25, 0.23],
	"orange": [0.92, 0.55, 0.20],
	"yellow": [0.94, 0.82, 0.26],
	"lime": [0.55, 0.80, 0.25],
	"green": [0.45, 0.58, 0.30],
	"cyan": [0.28, 0.68, 0.70],
	"light_blue": [0.48, 0.72, 0.88],
	"blue": [0.35, 0.44, 0.78],
	"purple": [0.60, 0.36, 0.72],
	"magenta": [0.82, 0.42, 0.78],
}

const SHEEP_NATURAL: Array = [
	["white", 81.8],
	["light_gray", 5.0],
	["gray", 5.0],
	["black", 5.0],
	["brown", 3.0],
	["pink", 0.2],
]

const AXOLOTL_VARIANTS: Dictionary = {
	"lucy": [1.0, 1.0, 1.0],
	"wild": [0.72, 0.56, 0.44],
	"gold": [1.0, 0.92, 0.45],
	"cyan": [0.78, 0.96, 1.0],
	"blue": [0.48, 0.55, 0.98],
}
const AXOLOTL_COMMON: Array = ["lucy", "wild", "gold", "cyan"]
const AXOLOTL_BLUE_ODDS := 1200

const PARROT_VARIANTS: Dictionary = {
	"red_blue": [1.0, 1.0, 1.0],
	"blue": [0.45, 0.68, 1.0],
	"green": [0.52, 0.95, 0.48],
	"cyan": [0.48, 0.92, 0.96],
	"gray": [0.72, 0.72, 0.76],
}

const FROG_VARIANTS: Dictionary = {
	"temperate": [1.0, 1.0, 1.0],
	"cold": [0.55, 0.95, 0.52],
	"warm": [0.96, 0.94, 0.90],
}

const FOX_VARIANTS: Dictionary = {
	"red": [1.0, 1.0, 1.0],
	"snow": [0.95, 0.97, 1.0],
}

const RABBIT_VARIANTS: Dictionary = {
	"brown": [1.0, 1.0, 1.0],
	"gold": [0.92, 0.72, 0.35],
	"white": [0.96, 0.96, 0.98],
	"black": [0.25, 0.24, 0.26],
	"spotted": [0.88, 0.80, 0.70],
	"salt": [0.82, 0.78, 0.74],
}
const RABBIT_TEMPERATE: Array = ["brown", "black", "spotted", "salt"]

const HORSE_VARIANTS: Dictionary = {
	"white": [1.0, 1.0, 1.0],
	"creamy": [0.98, 0.92, 0.78],
	"chestnut": [0.78, 0.52, 0.34],
	"brown": [0.62, 0.44, 0.30],
	"black": [0.30, 0.30, 0.32],
	"gray": [0.72, 0.72, 0.74],
	"dark_brown": [0.44, 0.33, 0.26],
}

const POTION_TINTS: Dictionary = {
	"minecraft:slowness": [0.55, 0.68, 0.85],
	"minecraft:poison": [0.35, 0.88, 0.28],
	"minecraft:weakness": [0.50, 0.48, 0.56],
}
const POTION_BASE_TINT: Array = [0.78, 0.16, 0.22]

const WOLF_ANGRY_TINT: Array = [1.0, 0.68, 0.68]
const WOLF_TAMED_TINT: Array = [1.0, 0.97, 0.94]
const BEE_ANGRY_TINT: Array = [1.0, 0.62, 0.58]
const BEE_NECTAR_TINT: Array = [1.0, 0.96, 0.70]
const NEUTRAL_TINT: Array = [1.0, 1.0, 1.0]

const _FROG_COLD_BIOMES: Dictionary = {
	&"minecraft:snowy_plains": true,
	&"minecraft:taiga": true,
}
const _FROG_WARM_BIOMES: Dictionary = {
	&"minecraft:desert": true,
	&"minecraft:jungle": true,
}
const _SNOWY_BIOMES: Dictionary = {
	&"minecraft:snowy_plains": true,
}

static func apply_on_spawn(e: McEntity) -> void:
	if e == null or e.def == null:
		return
	match e.def.id:
		&"minecraft:tropical_fish":
			_apply_fish(e)
		&"minecraft:sheep":
			_apply_sheep(e)
		&"minecraft:axolotl":
			_apply_axolotl(e)
		&"minecraft:parrot":
			_apply_uniform(e, PARROT_VARIANTS)
		&"minecraft:frog":
			_apply_frog(e)
		&"minecraft:fox":
			_apply_fox(e)
		&"minecraft:rabbit":
			_apply_rabbit(e)
		&"minecraft:horse":
			_apply_uniform(e, HORSE_VARIANTS)
		&"minecraft:splash_potion":
			apply_potion_tint(e)

static func set_sheep_color(e: McEntity, color_name: String) -> bool:
	if e == null or e.def == null or not SHEEP_COLORS.has(color_name):
		return false
	e.data["sheep_color"] = color_name
	e.data["variant"] = color_name
	_write_tint(e, color_name, SHEEP_COLORS)
	return true

static func apply_potion_tint(e: McEntity) -> void:
	if e == null or e.def == null:
		return
	var ids := {}
	var effects_v: Variant = e.data.get("effects", [])
	if effects_v is Array:
		for ef_v in effects_v:
			if ef_v is Dictionary:
				ids[String((ef_v as Dictionary).get("id", ""))] = true
	var out: Array = POTION_BASE_TINT.duplicate()
	for key_v in POTION_TINTS.keys():
		if ids.has(key_v):
			out = (POTION_TINTS[key_v] as Array).duplicate()
			break
	e.data["tint"] = out

static func sync_mood_tint(e: McEntity) -> void:
	if e == null or e.def == null:
		return
	var is_wolf := e.def.id == &"minecraft:wolf"
	var is_bee := e.def.id == &"minecraft:bee"
	if not is_wolf and not is_bee:
		return
	var mood := "wild"
	var tint: Array = NEUTRAL_TINT
	var tamed := false
	if e.target() != null:
		mood = "angry"
		tint = WOLF_ANGRY_TINT if is_wolf else BEE_ANGRY_TINT
	elif is_wolf and bool(e.data.get("tamed", false)):
		mood = "tamed"
		tint = WOLF_TAMED_TINT
		tamed = true
	elif is_bee and bool(e.data.get("has_nectar", false)):
		mood = "nectar"
		tint = BEE_NECTAR_TINT
	if String(e.data.get("mood", "")) != mood:
		e.data["mood"] = mood
		e.data["tint"] = tint.duplicate()
	if tamed and not e.data.has("collar_color"):
		e.data["collar_color"] = "red"

static func tropical_tint(preset_name: String) -> Array:
	for p_v in TROPICAL_PRESETS:
		var p := p_v as Dictionary
		if String(p.get("name", "")) == preset_name:
			var t_v: Variant = p.get("tint", null)
			if t_v is Array:
				return t_v as Array
	return []

static func _apply_fish(e: McEntity) -> void:
	if e.data.has("variant"):
		var tint := tropical_tint(String(e.data["variant"]))
		if tint.size() == 3:
			e.data["tint"] = tint.duplicate()
		return
	var r := _roll_rng(e)
	var preset_v: Variant = TROPICAL_PRESETS[r.randi_range(0, TROPICAL_PRESETS.size() - 1)]
	var preset := preset_v as Dictionary
	var key := String(preset.get("name", ""))
	e.data["variant"] = key
	e.data["tint"] = (preset.get("tint", NEUTRAL_TINT) as Array).duplicate()

static func _apply_sheep(e: McEntity) -> void:
	if e.data.has("variant"):
		set_sheep_color(e, String(e.data["variant"]))
		return
	var r := _roll_rng(e)
	var roll := r.randf() * 100.0
	var acc := 0.0
	for entry_v in SHEEP_NATURAL:
		var entry := entry_v as Array
		acc += float(entry[1])
		if roll < acc:
			set_sheep_color(e, String(entry[0]))
			return
	set_sheep_color(e, "white")

static func _apply_axolotl(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tint(e, String(e.data["variant"]), AXOLOTL_VARIANTS)
		return
	var r := _roll_rng(e)
	var key := ""
	if r.randf() < 1.0 / float(AXOLOTL_BLUE_ODDS):
		key = "blue"
	else:
		key = _pick_name(AXOLOTL_COMMON, r)
	e.data["variant"] = key
	_write_tint(e, key, AXOLOTL_VARIANTS)

static func _apply_uniform(e: McEntity, table: Dictionary) -> void:
	if e.data.has("variant"):
		_write_tint(e, String(e.data["variant"]), table)
		return
	var r := _roll_rng(e)
	var key := _pick_name(table.keys(), r)
	e.data["variant"] = key
	_write_tint(e, key, table)

static func _apply_frog(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tint(e, String(e.data["variant"]), FROG_VARIANTS)
		return
	var biome := _biome_at(e)
	var key := "temperate"
	if _FROG_COLD_BIOMES.has(biome):
		key = "cold"
	elif _FROG_WARM_BIOMES.has(biome):
		key = "warm"
	e.data["variant"] = key
	_write_tint(e, key, FROG_VARIANTS)

static func _apply_fox(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tint(e, String(e.data["variant"]), FOX_VARIANTS)
		return
	var key := "snow" if _SNOWY_BIOMES.has(_biome_at(e)) else "red"
	e.data["variant"] = key
	_write_tint(e, key, FOX_VARIANTS)

static func _apply_rabbit(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tint(e, String(e.data["variant"]), RABBIT_VARIANTS)
		return
	var biome := _biome_at(e)
	var key := ""
	if biome == &"minecraft:desert":
		key = "gold"
	elif _SNOWY_BIOMES.has(biome):
		key = "white"
	if key == "":
		key = _pick_name(RABBIT_TEMPERATE, _roll_rng(e))
	e.data["variant"] = key
	_write_tint(e, key, RABBIT_VARIANTS)

static func _write_tint(e: McEntity, key: String, table: Dictionary) -> void:
	var tint_v: Variant = table.get(key, null)
	if tint_v is Array and (tint_v as Array).size() == 3:
		e.data["tint"] = (tint_v as Array).duplicate()

static func _pick_name(names: Array, r: RandomNumberGenerator) -> String:
	return String(names[r.randi_range(0, names.size() - 1)])

static func _biome_at(e: McEntity) -> StringName:
	if Mc.world == null:
		return &""
	var p := e.global_position
	return Mc.world.get_biome(Vector3i(floori(p.x), floori(p.y), floori(p.z)))

static func _roll_rng(e: McEntity) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	var tick := int(Mc.clock.tick_count) if Mc.clock != null else 0
	r.seed = hash([e.def.id, e.get_instance_id(), tick])
	return r
