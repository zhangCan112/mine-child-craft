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

const NEUTRAL_TINT: Array = [1.0, 1.0, 1.0]

const WOLF_ANGRY_TEX := "res://packs/vanilla/textures/entity/wolf/wolf_angry.png"
const WOLF_TAME_RED_TEX := "res://packs/vanilla/textures/entity/wolf/wolf_tame_red.png"
const BEE_ANGRY_TEX := "res://packs/vanilla/textures/entity/bee/bee_angry.png"
const BEE_NECTAR_TEX := "res://packs/vanilla/textures/entity/bee/bee_nectar.png"
const BEE_ANGRY_NECTAR_TEX := "res://packs/vanilla/textures/entity/bee/bee_angry_nectar.png"
const SNOW_FOX_TEX := "res://packs/vanilla/textures/entity/fox/snow_fox.png"
const BROWN_MOOSHROOM_TEX := "res://packs/vanilla/textures/entity/cow/brown_mooshroom.png"
const CREEPER_ARMOR_TEX := "res://packs/vanilla/textures/entity/creeper/creeper_armor.png"
const AXOLOTL_WILD_TEX := "res://packs/vanilla/textures/entity/axolotl/axolotl_wild.png"
const AXOLOTL_GOLD_TEX := "res://packs/vanilla/textures/entity/axolotl/axolotl_gold.png"
const AXOLOTL_CYAN_TEX := "res://packs/vanilla/textures/entity/axolotl/axolotl_cyan.png"
const AXOLOTL_BLUE_TEX := "res://packs/vanilla/textures/entity/axolotl/axolotl_blue.png"
const PARROT_BLUE_TEX := "res://packs/vanilla/textures/entity/parrot/parrot_blue.png"
const PARROT_GREEN_TEX := "res://packs/vanilla/textures/entity/parrot/parrot_green.png"
const PARROT_CYAN_TEX := "res://packs/vanilla/textures/entity/parrot/parrot_yellow_blue.png"
const PARROT_GRAY_TEX := "res://packs/vanilla/textures/entity/parrot/parrot_grey.png"
const FROG_COLD_TEX := "res://packs/vanilla/textures/entity/frog/cold_frog.png"
const FROG_WARM_TEX := "res://packs/vanilla/textures/entity/frog/warm_frog.png"
const PANDA_AGGRESSIVE_TEX := "res://packs/vanilla/textures/entity/panda/aggressive_panda.png"
const PANDA_LAZY_TEX := "res://packs/vanilla/textures/entity/panda/lazy_panda.png"
const PANDA_PLAYFUL_TEX := "res://packs/vanilla/textures/entity/panda/playful_panda.png"
const PANDA_WORRIED_TEX := "res://packs/vanilla/textures/entity/panda/worried_panda.png"
const PANDA_WEAK_TEX := "res://packs/vanilla/textures/entity/panda/weak_panda.png"
const PANDA_BROWN_TEX := "res://packs/vanilla/textures/entity/panda/brown_panda.png"

const AXOLOTL_TEXES: Dictionary = {
	"wild": AXOLOTL_WILD_TEX,
	"gold": AXOLOTL_GOLD_TEX,
	"cyan": AXOLOTL_CYAN_TEX,
	"blue": AXOLOTL_BLUE_TEX,
}
const PARROT_TEXES: Dictionary = {
	"blue": PARROT_BLUE_TEX,
	"green": PARROT_GREEN_TEX,
	"cyan": PARROT_CYAN_TEX,
	"gray": PARROT_GRAY_TEX,
}
const FROG_TEXES: Dictionary = {
	"cold": FROG_COLD_TEX,
	"warm": FROG_WARM_TEX,
}
const FOX_TEXES: Dictionary = {
	"snow": SNOW_FOX_TEX,
}
const PANDA_TEXES: Dictionary = {
	"aggressive": PANDA_AGGRESSIVE_TEX,
	"lazy": PANDA_LAZY_TEX,
	"playful": PANDA_PLAYFUL_TEX,
	"worried": PANDA_WORRIED_TEX,
	"weak": PANDA_WEAK_TEX,
	"brown": PANDA_BROWN_TEX,
}
const PANDA_GENES: Array = ["normal", "aggressive", "lazy", "playful", "worried", "weak"]
const PANDA_BROWN_ODDS := 16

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
			_apply_parrot(e)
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
		&"minecraft:panda":
			_apply_panda(e)

static func set_sheep_color(e: McEntity, color_name: String) -> bool:
	if e == null or e.def == null or not SHEEP_COLORS.has(color_name):
		return false
	e.data["sheep_color"] = color_name
	e.data["variant"] = color_name
	e.data.erase("tint")
	e.data["part_tint"] = {"wool": (SHEEP_COLORS[color_name] as Array).duplicate()}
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
	if e.def.id == &"minecraft:wolf":
		_sync_wolf(e)
	elif e.def.id == &"minecraft:bee":
		_sync_bee(e)

static func apply_panda_gene(e: McEntity) -> void:
	if e == null or e.def == null or e.def.id != &"minecraft:panda":
		return
	_write_tex(e, String(e.data.get("gene", "normal")), PANDA_TEXES)

static func toggle_mooshroom_brown(e: McEntity) -> void:
	if e == null or e.def == null or e.def.id != &"minecraft:mooshroom":
		return
	if String(e.data.get("variant", "red")) == "brown":
		e.data["variant"] = "red"
		e.data["texture_path"] = ""
	else:
		e.data["variant"] = "brown"
		e.data["texture_path"] = BROWN_MOOSHROOM_TEX

static func set_creeper_charged(e: McEntity, on: bool) -> void:
	if e == null:
		return
	e.data["charged"] = on
	var aura: Node = null
	var vis := e.get_node_or_null(^"Visual")
	if vis is Node3D:
		aura = (vis as Node3D).find_child("charge_aura", true, false)
	if aura == null:
		aura = e.find_child("charge_aura", true, false)
	if aura != null:
		aura.visible = on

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
		_write_tex(e, String(e.data["variant"]), AXOLOTL_TEXES)
		return
	var r := _roll_rng(e)
	var key := ""
	if r.randf() < 1.0 / float(AXOLOTL_BLUE_ODDS):
		key = "blue"
	else:
		key = _pick_name(AXOLOTL_COMMON, r)
	e.data["variant"] = key
	_write_tex(e, key, AXOLOTL_TEXES)

static func _apply_parrot(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tex(e, String(e.data["variant"]), PARROT_TEXES)
		return
	var r := _roll_rng(e)
	var key := _pick_name(PARROT_VARIANTS.keys(), r)
	e.data["variant"] = key
	_write_tex(e, key, PARROT_TEXES)

static func _apply_frog(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tex(e, String(e.data["variant"]), FROG_TEXES)
		return
	var biome := _biome_at(e)
	var key := "temperate"
	if _FROG_COLD_BIOMES.has(biome):
		key = "cold"
	elif _FROG_WARM_BIOMES.has(biome):
		key = "warm"
	e.data["variant"] = key
	_write_tex(e, key, FROG_TEXES)

static func _apply_fox(e: McEntity) -> void:
	if e.data.has("variant"):
		_write_tex(e, String(e.data["variant"]), FOX_TEXES)
		return
	e.data["variant"] = "snow" if _SNOWY_BIOMES.has(_biome_at(e)) else "red"
	_write_tex(e, String(e.data["variant"]), FOX_TEXES)

static func _apply_panda(e: McEntity) -> void:
	if not e.data.has("gene"):
		var r := _roll_rng(e)
		var gene := "normal"
		if r.randf() < 1.0 / float(PANDA_BROWN_ODDS):
			gene = "brown"
		else:
			gene = _pick_name(PANDA_GENES, r)
		e.data["gene"] = gene
	apply_panda_gene(e)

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

static func _apply_uniform(e: McEntity, table: Dictionary) -> void:
	if e.data.has("variant"):
		_write_tint(e, String(e.data["variant"]), table)
		return
	var r := _roll_rng(e)
	var key := _pick_name(table.keys(), r)
	e.data["variant"] = key
	_write_tint(e, key, table)

static func _sync_wolf(e: McEntity) -> void:
	var mood := "wild"
	var tex := ""
	if e.target() != null:
		mood = "angry"
		tex = WOLF_ANGRY_TEX
	elif bool(e.data.get("tamed", false)):
		mood = "tamed"
		tex = WOLF_TAME_RED_TEX
	_mood_changed(e, mood, tex)
	if mood == "tamed" and not e.data.has("collar_color"):
		e.data["collar_color"] = "red"

static func _sync_bee(e: McEntity) -> void:
	var angry := e.target() != null
	var nectar := bool(e.data.get("has_nectar", false))
	var mood := "calm"
	var tex := ""
	if angry and nectar:
		mood = "angry_nectar"
		tex = BEE_ANGRY_NECTAR_TEX
	elif angry:
		mood = "angry"
		tex = BEE_ANGRY_TEX
	elif nectar:
		mood = "nectar"
		tex = BEE_NECTAR_TEX
	_mood_changed(e, mood, tex)

static func _mood_changed(e: McEntity, mood: String, tex: String) -> bool:
	if String(e.data.get("mood", "")) == mood and e.data.has("texture_path") \
			and String(e.data["texture_path"]) == tex:
		return false
	e.data["mood"] = mood
	e.data["texture_path"] = tex
	e.data.erase("tint")
	return true

static func _write_tex(e: McEntity, key: String, table: Dictionary) -> void:
	e.data["texture_path"] = String(table.get(key, ""))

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
