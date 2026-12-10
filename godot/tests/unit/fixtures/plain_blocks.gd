extends RefCounted

const PACK_ID: StringName = &"test"
const IDS: Array[StringName] = [
	&"minecraft:bedrock",
	&"minecraft:stone",
	&"minecraft:dirt",
	&"minecraft:grass_block",
	&"minecraft:water",
	&"minecraft:coal_ore",
	&"minecraft:oak_log",
	&"minecraft:oak_leaves",
]

static func register() -> void:
	if Mc.blocks.has(&"minecraft:stone"):
		return
	Mc.packs._loading_id = PACK_ID
	Mc.packs._begin_pack(PACK_ID)
	for id in IDS:
		var d := McBlockDef.new()
		d.id = id
		if id == &"minecraft:water":
			d.is_fluid = true
			d.is_replaceable = true
			d.hitbox = "none"
		Mc.blocks.register(d)
	Mc.packs._end_pack(PACK_ID, true)
	Mc.packs._loading_id = &""

static func rollback() -> void:
	Mc.blocks._rollback(PACK_ID)
