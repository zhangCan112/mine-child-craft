## plain_blocks.gd — test
## 职责：GUT 夹具：注册 W1-05 地形用 8 个方块 def（本票不注册真实 def；W2-01 须沿用同 id）
## interface: register() / rollback()
## 依赖: Mc 门面、McBlockDef、McPacks._begin_pack/_end_pack 注册期协议（包名 trial 约定 &"test"）
## 可测性: tests/unit/test_terrain_plains.gd 与 tools/terrain_stats.gd 复用
## 禁止事项: 不当真实包数据用；water 带流体系；rollback 用 Mc.blocks._rollback(&"test")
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
