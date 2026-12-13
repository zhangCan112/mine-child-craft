extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _GenBiomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _GenCaves := preload("res://packs/vanilla/gen/caves_3d.gd")
const _GenOres := preload("res://packs/vanilla/gen/ores_full.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_biomes.gd")

const _PACK_ID: StringName = &"test:overworld"
const _GEN_OWNER: StringName = &"test:overworld_gen"

const _IDS: Array[StringName] = [
	&"minecraft:bedrock", &"minecraft:deepslate", &"minecraft:stone", &"minecraft:dirt",
	&"minecraft:grass_block", &"minecraft:sand", &"minecraft:red_sand", &"minecraft:podzol",
	&"minecraft:snow_block", &"minecraft:water", &"minecraft:lava",
	&"minecraft:coal_ore", &"minecraft:copper_ore", &"minecraft:iron_ore", &"minecraft:gold_ore",
	&"minecraft:lapis_ore", &"minecraft:redstone_ore", &"minecraft:diamond_ore",
	&"minecraft:emerald_ore", &"minecraft:oak_log", &"minecraft:oak_leaves",
	&"minecraft:birch_log", &"minecraft:birch_leaves", &"minecraft:spruce_log",
	&"minecraft:spruce_leaves", &"minecraft:jungle_log", &"minecraft:jungle_leaves",
	&"minecraft:acacia_log", &"minecraft:acacia_leaves", &"minecraft:dark_oak_log",
	&"minecraft:dark_oak_leaves", &"minecraft:cactus", &"minecraft:mycelium",
	&"minecraft:pale_oak_log", &"minecraft:pale_oak_leaves", &"minecraft:bamboo",
	&"minecraft:creaking_heart", &"minecraft:bee_nest",
]

const _LAVA: StringName = &"minecraft:lava"

var _rule_handle: int = -1

func before_each() -> void:
	_WorldReset.reset_all(self)
	_register_blocks()

func after_each() -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	_rule_handle = -1
	if Mc.world != null:
		Mc.world._rollback(_GEN_OWNER)
	Mc.blocks._rollback(_PACK_ID)
	_WorldReset.reset_all(self)

func _register_blocks() -> void:
	if Mc.blocks.has(&"minecraft:deepslate"):
		return
	Mc.packs._loading_id = _PACK_ID
	Mc.packs._begin_pack(_PACK_ID)
	for id in _IDS:
		var d := McBlockDef.new()
		d.id = id
		if id == &"minecraft:water" or id == &"minecraft:lava":
			d.is_fluid = true
			d.hitbox = "none"
		Mc.blocks.register(d)
	Mc.packs._end_pack(_PACK_ID, true)
	Mc.packs._loading_id = &""

func _pack_rules() -> Dictionary:
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	if res is JSON and (res as JSON).data is Dictionary:
		return (res as JSON).data
	return {}

func _push_profile(profile: String) -> void:
	var rules := _pack_rules()
	_rule_handle = _FX.push_rules({
		"worldgen_profile": profile,
		"cave_config": rules.get("cave_config", {}),
		"ore_veins": rules.get("ore_veins", []),
	})

func _fresh_world(p_seed: int) -> void:
	Mc.world._columns.clear()
	Mc.world._rollback(_GEN_OWNER)
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(p_seed)
	Mc.world._begin_pack(_GEN_OWNER)
	for sc in [_GenBiomes, _GenCaves, _GenOres, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()

func _gen_all(cells: Array) -> void:
	for c: Vector2i in cells:
		Mc.world._gen_chunk(c.x, c.y)

func _sha(cx: int, cz: int) -> String:
	var col = Mc.world._column_at(Vector2i(cx, cz))
	assert_not_null(col, "列 %s,%s 应已生成" % [cx, cz])
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	for sy in range(24):
		var sec = col.section_at(sy)
		if sec != null:
			ctx.update(sec.hash_bytes())
	return ctx.finish().hex_encode()

func _biome_state(cx: int, cz: int) -> Array:
	var col = Mc.world._column_at(Vector2i(cx, cz))
	return [col.biomes.duplicate(), col.biome_pal.duplicate()]

func _count_in(cx: int, cz: int, id: StringName, y_lo: int = -64, y_hi: int = 319) -> int:
	var col = Mc.world._column_at(Vector2i(cx, cz))
	var n: int = 0
	for sy in range(24):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var y0: int = sy * 16 - 64
		if y0 > y_hi or y0 + 15 < y_lo:
			continue
		var idx: int = -1
		for i in range(sec.pal.size()):
			if sec.pal[i].def_id == id:
				idx = i
				break
		if idx < 0:
			continue
		for yi in range(16):
			var y: int = y0 + yi
			if y < y_lo or y > y_hi:
				continue
			for z in range(16):
				for x in range(16):
					if sec.ids[x + 16 * (z + 16 * yi)] == idx:
						n += 1
	return n

func _column_empty(cx: int, cz: int) -> bool:
	var col = Mc.world._column_at(Vector2i(cx, cz))
	assert_not_null(col, "列 %s,%s 应存在" % [cx, cz])
	for sy in range(24):
		if col.section_at(sy) != null:
			return false
	return col.biomes.size() == 0

func test_plains_profile_noop() -> void:
	_fresh_world(1)
	_gen_all([Vector2i(0, 0), Vector2i(1, 0)])
	assert_true(_column_empty(0, 0), "无 rule 钩子（缺省 plains）应零写入方块与群系")
	assert_true(_column_empty(1, 0), "无 rule 钩子第二列零写入")
	_push_profile("plains")
	_fresh_world(1)
	_gen_all([Vector2i(0, 0)])
	assert_true(_column_empty(0, 0), "worldgen_profile=plains 应零写入")

func test_biome_variety_and_written_matches_classifier() -> void:
	_push_profile("overworld")
	var seed_v := 20261212
	var found: Dictionary = {}
	for wx in range(-384, 384, 4):
		for wz in range(-384, 384, 4):
			var b := _GenBiomes.biome_at(seed_v, wx, wz)
			if not found.has(b):
				found[b] = Vector2i(wx, wz)
	var names: Array = found.keys()
	assert_gte(names.size(), 5,
		"384×384 采样应出现 ≥5 种群系，实际 %d 种 %s" % [names.size(), str(names)])
	var notable: Array[StringName] = [
		&"minecraft:desert", &"minecraft:forest", &"minecraft:ocean", &"minecraft:snowy_plains",
	]
	var hit := false
	for w in notable:
		if found.has(w):
			hit = true
	assert_true(hit, "应含沙漠/森林/海洋/雪原至少之一，实际 %s" % str(names))
	_fresh_world(seed_v)
	var verified: Array[StringName] = []
	for b_v: Variant in found:
		var b: StringName = b_v
		var p: Vector2i = found[b]
		var c := Vector2i(p.x >> 4, p.y >> 4)
		if Mc.world._column_at(c) == null:
			Mc.world._gen_chunk(c.x, c.y)
		assert_eq(Mc.world.get_biome(Vector3i(p.x, 0, p.y)), b,
			"区块 (%s) y=0 群系应与分类器一致 %s" % [c, b])
		var h := _GenBiomes.height_at(seed_v, p.x, p.y)
		assert_eq(Mc.world.get_biome(Vector3i(p.x, h, p.y)), b,
			"地表群系一致 %s @ %s" % [b, p])
		assert_eq(Mc.world.get_biome(Vector3i(p.x, -60, p.y)), b,
			"深层群系一致 %s" % b)
		if not verified.has(b):
			verified.append(b)
	assert_gte(verified.size(), 5, "真实生成列中验证 ≥5 种群系")

func test_same_seed_blocks_and_biomes_identical() -> void:
	_push_profile("overworld")
	var cells: Array = []
	for x in range(-1, 2):
		for z in range(-1, 2):
			cells.append(Vector2i(x, z))
	_fresh_world(7)
	_gen_all(cells)
	var first := {}
	var biome_snap := {}
	for c: Vector2i in cells:
		first[c] = _sha(c.x, c.y)
		biome_snap[c] = _biome_state(c.x, c.y)
	_fresh_world(7)
	_gen_all(cells)
	for c: Vector2i in cells:
		assert_eq(_sha(c.x, c.y), first[c], "同 seed 方块逐字节相同 %s" % c)
		var got: Array = _biome_state(c.x, c.y)
		assert_eq(got[0], biome_snap[c][0], "同 seed 群系网格逐格相同 %s" % c)
		assert_eq(got[1], biome_snap[c][1], "同 seed 群系调色板相同 %s" % c)

func test_caves_and_deep_lava() -> void:
	_push_profile("overworld")
	var seed_v := 11
	_fresh_world(seed_v)
	var cells: Array = [Vector2i(0, 0), Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1)]
	_gen_all(cells)
	var cave_air: int = 0
	var max_run: int = 0
	var lava_deep: int = 0
	var surface_broken: int = 0
	for cx in range(2):
		for cz in range(2):
			for lx in range(16):
				for lz in range(16):
					var wx: int = (cx << 4) + lx
					var wz: int = (cz << 4) + lz
					var h := _GenBiomes.height_at(seed_v, wx, wz)
					var run: int = 0
					for y in range(-53, 41):
						if Mc.world.get_block(Vector3i(wx, y, wz)).is_air():
							cave_air += 1
							run += 1
							max_run = maxi(max_run, run)
						else:
							run = 0
					if Mc.world.get_block(Vector3i(wx, -54, wz)).def_id == _LAVA:
						lava_deep += 1
					if Mc.world.get_block(Vector3i(wx, h, wz)).is_air():
						surface_broken += 1
	assert_gt(cave_air, 100, "地下 y∈[-53..40] 应有成片洞穴空气（实测 %d 格）" % cave_air)
	assert_gte(max_run, 3, "应存在竖向 ≥3 连片洞腔（实测最大 %d）" % max_run)
	assert_gt(lava_deep, 0, "y=-54 洞底应有岩浆（实测 %d 格）" % lava_deep)
	assert_eq(surface_broken, 0, "地表以上不受洞穴破坏")

func test_ore_height_distribution() -> void:
	_push_profile("overworld")
	_fresh_world(3)
	var cells: Array = []
	for i in range(12):
		cells.append(Vector2i(3 + i * 2, 5 + i * 3))
	_gen_all(cells)
	var deepslate: int = 0
	var diamond_deep: int = 0
	var diamond_any: int = 0
	var iron: int = 0
	var copper: int = 0
	var coal: int = 0
	for c: Vector2i in cells:
		deepslate += _count_in(c.x, c.y, &"minecraft:deepslate")
		diamond_deep += _count_in(c.x, c.y, &"minecraft:diamond_ore", -64, -1)
		diamond_any += _count_in(c.x, c.y, &"minecraft:diamond_ore")
		iron += _count_in(c.x, c.y, &"minecraft:iron_ore")
		copper += _count_in(c.x, c.y, &"minecraft:copper_ore")
		coal += _count_in(c.x, c.y, &"minecraft:coal_ore")
	assert_gt(deepslate, 0, "深层应有深板岩（y<0 全层填充）")
	assert_gt(diamond_deep, 0, "深层 y<0 应有钻石矿（实测 %d）" % diamond_deep)
	assert_gt(diamond_any, 0, "钻石矿全高合计应存在")
	assert_gt(iron, 0, "应有铁矿（实测 %d）" % iron)
	assert_gt(copper, 0, "应有铜矿（实测 %d）" % copper)
	assert_gt(coal, 0, "应有煤矿（实测 %d）" % coal)

func test_trees_by_biome() -> void:
	_push_profile("overworld")
	var seed_v := 20261212
	var found: Dictionary = {}
	for wx in range(-384, 384, 4):
		for wz in range(-384, 384, 4):
			var b := _GenBiomes.biome_at(seed_v, wx, wz)
			if not found.has(b):
				found[b] = Vector2i(wx, wz)
	var expect := {
		&"minecraft:birch_forest": {"kind": "birch", "log": &"minecraft:birch_log",
			"leaf": &"minecraft:birch_leaves"},
		&"minecraft:taiga": {"kind": "spruce", "log": &"minecraft:spruce_log",
			"leaf": &"minecraft:spruce_leaves"},
		&"minecraft:jungle": {"kind": "jungle", "log": &"minecraft:jungle_log",
			"leaf": &"minecraft:jungle_leaves"},
		&"minecraft:desert": {"kind": "cactus", "log": &"minecraft:cactus", "leaf": &""},
		&"minecraft:savanna": {"kind": "acacia", "log": &"minecraft:acacia_log",
			"leaf": &"minecraft:acacia_leaves"},
		&"minecraft:swamp": {"kind": "dark_oak", "log": &"minecraft:dark_oak_log",
			"leaf": &"minecraft:dark_oak_leaves"},
	}
	_fresh_world(seed_v)
	var done: int = 0
	for b_v: Variant in expect:
		var b: StringName = b_v
		if not found.has(b):
			continue
		var spec: Dictionary = expect[b]
		var p: Vector2i = found[b]
		var pc := Vector2i(p.x >> 4, p.y >> 4)
		var target := Vector2i(1 << 22, 1 << 22)
		for r in range(6):
			for dx in range(-r, r + 1):
				for dz in range(-r, r + 1):
					if maxi(absi(dx), absi(dz)) != r:
						continue
					var cand := pc + Vector2i(dx, dz)
					for t in _GenTrees.tree_positions_for(seed_v, cand.x, cand.y):
						if String(t.kind) == String(spec["kind"]):
							target = cand
							break
					if target.x < (1 << 22):
						break
				if target.x < (1 << 22):
					break
			if target.x < (1 << 22):
				break
		assert_true(target.x < (1 << 22), "%s 附近应存在 %s 树区块" % [b, spec["kind"]])
		if target.x >= (1 << 22):
			continue
		if Mc.world._column_at(target) == null:
			Mc.world._gen_chunk(target.x, target.y)
		assert_gt(_count_in(target.x, target.y, spec["log"]), 0,
			"%s 区块应生成 %s" % [b, spec["log"]])
		if spec["leaf"] != &"":
			assert_gt(_count_in(target.x, target.y, spec["leaf"]), 0,
				"%s 区块应生成树叶 %s" % [b, spec["leaf"]])
		done += 1
	assert_gte(done, 4, "应验证 ≥4 种群系树种，实际 %d" % done)

func test_boundary_tree_canopy() -> void:
	_push_profile("overworld")
	var seed_v := 20261212
	var found := {}
	for rx in range(48):
		for rz in range(24):
			var cand := Vector2i(rx - 24, rz - 12)
			for t in _GenTrees.tree_positions_for(seed_v, cand.x, cand.y):
				if String(_GenTrees._SPECIES[t.kind]["shape"]) == "cactus":
					continue
				if int(t.lx) > 1 and int(t.lx) < 14:
					continue
				var nb := cand + Vector2i(1, 0) if int(t.lx) >= 14 else cand - Vector2i(1, 0)
				if not _cross_cells_air(seed_v, t, cand, nb):
					continue
				found = {"c": cand, "t": t}
				break
			if not found.is_empty():
				break
		if not found.is_empty():
			break
	assert_not_null(found.get("t"), "应找到 lx 落在 ±2 边界带且树冠高于邻列地表的树")
	if found.is_empty():
		return
	var c: Vector2i = found["c"]
	var t: Dictionary = found["t"]
	var spec: Dictionary = _GenTrees._SPECIES[t.kind]
	var log_id: StringName = StringName(String(spec["log"]))
	var leaf_id: StringName = StringName(String(spec["leaf"]))
	var nb := c + Vector2i(1, 0) if int(t.lx) >= 14 else c - Vector2i(1, 0)
	var cells := _GenTrees.tree_cells(t, c)
	var cross := {}
	for pos: Vector3i in cells["logs"]:
		if Mc.world.chunk_of(pos) == nb:
			cross[pos] = log_id
	for pos: Vector3i in cells["leaves"]:
		if Mc.world.chunk_of(pos) == nb:
			cross[pos] = leaf_id
	assert_gt(cross.size(), 0, "树冠应跨入邻列 %s（lx=%d）" % [nb, t.lx])
	_fresh_world(seed_v)
	_gen_all([nb, c])
	assert_gt(_count_in(c.x, c.y, log_id), 0, "本列应生成该树原木")
	for pos_v: Variant in cross:
		var pos: Vector3i = pos_v
		var got: StringName = Mc.world.get_block(pos).def_id
		assert_true(got != &"",
			"跨列格 %s 应有方块落位（无切断，期望 %s），实际空" % [pos, cross[pos]])
	var sha_nb := _sha(nb.x, nb.y)
	var sha_c := _sha(c.x, c.y)
	_fresh_world(seed_v)
	_gen_all([c, nb])
	assert_eq(_sha(nb.x, nb.y), sha_nb, "边界树冠邻列生成顺序无关")
	assert_eq(_sha(c.x, c.y), sha_c, "边界树冠本列生成顺序无关")

func _cross_cells_air(p_seed: int, t: Dictionary, c: Vector2i, nb: Vector2i) -> bool:
	var cells := _GenTrees.tree_cells(t, c)
	for pos: Vector3i in cells["leaves"]:
		if Mc.world.chunk_of(pos) != nb:
			continue
		var floor_y: int = maxi(_GenBiomes.height_at(p_seed, pos.x, pos.z), 63)
		if pos.y <= floor_y:
			return false
	return true
