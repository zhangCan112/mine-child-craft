extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _Flora := preload("res://packs/vanilla/gen/flora_surface.gd")

const VANILLA := "res://packs/vanilla"
const SEED: int = 20261215
const CHUNKS_PER_BIOME: int = 48
const GRASS := &"minecraft:short_grass"
const DEAD := &"minecraft:dead_bush"
const FLOWERS: Array[StringName] = [&"minecraft:dandelion", &"minecraft:poppy", &"minecraft:blue_orchid",
	&"minecraft:allium", &"minecraft:oxeye_daisy", &"minecraft:cornflower", &"minecraft:lily_of_the_valley"]
const ALL_PLANTS: Array[StringName] = [&"minecraft:short_grass", &"minecraft:dead_bush",
	&"minecraft:dandelion", &"minecraft:poppy", &"minecraft:blue_orchid", &"minecraft:allium",
	&"minecraft:oxeye_daisy", &"minecraft:cornflower", &"minecraft:lily_of_the_valley"]
const GROUND := {
	&"minecraft:plains": &"minecraft:grass_block",
	&"minecraft:forest": &"minecraft:grass_block",
	&"minecraft:birch_forest": &"minecraft:grass_block",
	&"minecraft:taiga": &"minecraft:podzol",
	&"minecraft:snowy_plains": &"minecraft:snow_block",
	&"minecraft:savanna": &"minecraft:grass_block",
	&"minecraft:jungle": &"minecraft:grass_block",
	&"minecraft:swamp": &"minecraft:grass_block",
	&"minecraft:desert": &"minecraft:sand",
	&"minecraft:pale_garden": &"minecraft:grass_block",
	&"minecraft:mushroom_fields": &"minecraft:mycelium",
}

var _rule_handles: Array[int] = []

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")
	Mc.world._set_seed(SEED)

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self)

func _chunk_coords(biome_index: int, k: int) -> Vector2i:
	return Vector2i(40 * biome_index + k, 300)

func _prepare(c: Vector2i, biome: StringName, blocker: bool = false) -> PackedInt32Array:
	var col := _Column.new(c.x, c.y)
	col.state = _Column._GENERATED
	Mc.world._put_column(c, col)
	var ground := Mc.blocks.state(GROUND[biome])
	var stone := Mc.blocks.state(&"minecraft:stone")
	var hs := _Biomes.chunk_heights(SEED, c)
	for lx in range(16):
		for lz in range(16):
			var h: int = hs[(lx << 4) + lz]
			Mc.world.set_biome(Vector3i((c.x << 4) + lx, h, (c.y << 4) + lz), biome)
			Mc.world.edit(Vector3i((c.x << 4) + lx, h, (c.y << 4) + lz), ground, &"generation")
			if blocker and (lx + lz) % 3 == 0:
				Mc.world.edit(Vector3i((c.x << 4) + lx, h + 1, (c.y << 4) + lz), stone, &"generation")
	return hs

func _placements(c: Vector2i, hs: PackedInt32Array) -> Dictionary:
	var out: Dictionary = {}
	for lx in range(16):
		for lz in range(16):
			var h: int = hs[(lx << 4) + lz]
			var st := Mc.world.get_block(Vector3i((c.x << 4) + lx, h + 1, (c.y << 4) + lz))
			for p: StringName in ALL_PLANTS:
				if st.def_id == p:
					out[Vector3i(lx, h + 1, lz)] = p
	return out

func _run(c: Vector2i) -> void:
	var gen: McGenerator = _Flora.new()
	var rng := RandomNumberGenerator.new()
	gen.apply(c, Mc.world, rng)

func _tally(biome: StringName, biome_index: int) -> Dictionary:
	var counts: Dictionary = {}
	for k in range(CHUNKS_PER_BIOME):
		var c := _chunk_coords(biome_index, k)
		var hs := _prepare(c, biome)
		_run(c)
		for p: StringName in _placements(c, hs).values():
			counts[p] = int(counts.get(p, 0)) + 1
	return counts

func test_generator_is_overworld_profile_decorate_after_trees() -> void:
	var gen: McGenerator = _Flora.new()
	assert_eq(gen.stage, &"decorate", "decorate 阶段")
	assert_eq(gen.priority, 30, "优先级 30（树木 25 之后、结构阶段之前）")
	var sorted: Array = Mc.world._sorted_generators()
	var flora_idx := -1
	var trees_idx := -1
	var structs_idx := -1
	for i in range(sorted.size()):
		var g: RefCounted = sorted[i][0]
		if g.get_script() == _Flora:
			flora_idx = i
		elif String(g.get_script().resource_path).ends_with("trees_biomes.gd"):
			trees_idx = i
		elif String(g.get_script().resource_path).ends_with("structures_overworld.gd"):
			structs_idx = i
	assert_gte(flora_idx, 0, "overworld 档含地表花草生成器")
	assert_true(trees_idx < flora_idx and flora_idx < structs_idx, "排序：树木 < 花草 < 结构")
	_rule_handles.append(FX.push_rules({"worldgen_profile": "plains"}))
	for e: Array in Mc.world._sorted_generators():
		assert_false((e[0] as RefCounted).get_script() == _Flora, "plains 档不含地表花草（单群系平原保持原样）")
	var state := {}
	var c := Vector2i.ZERO
	_prepare(c, &"minecraft:plains")
	assert_false(gen.apply_step(c, Mc.world, RandomNumberGenerator.new(), state), "plains 档下 apply_step 立即结束")

func test_every_biome_gets_its_own_flora() -> void:
	var index := 0
	var overall: Dictionary = {}
	for biome: StringName in GROUND.keys():
		var counts := _tally(biome, index)
		for p_v: Variant in counts.keys():
			overall[p_v] = int(overall.get(p_v, 0)) + int(counts[p_v])
		var total := 0
		for n_v: Variant in counts.values():
			total += int(n_v)
		match biome:
			&"minecraft:snowy_plains", &"minecraft:mushroom_fields":
				assert_eq(total, 0, "%s 无地表花草" % biome)
			&"minecraft:desert":
				assert_eq(counts.keys(), [DEAD], "沙漠只有枯木")
				assert_gt(int(counts.get(DEAD, 0)), 0, "沙漠枯木出现")
			&"minecraft:swamp":
				assert_eq(counts.keys().filter(func(k: Variant) -> bool: return k != GRASS), [&"minecraft:blue_orchid"], "沼泽唯一花 = 兰花")
				assert_gt(int(counts.get(&"minecraft:blue_orchid", 0)), 0, "沼泽兰花出现")
			&"minecraft:jungle":
				assert_eq(counts.keys().filter(func(k: Variant) -> bool: return k != GRASS), [&"minecraft:dandelion"], "丛林唯一花 = 蒲公英")
			&"minecraft:taiga", &"minecraft:pale_garden":
				assert_eq(counts.keys(), [GRASS], "%s 只有短草" % biome)
			&"minecraft:savanna":
				assert_eq(counts.keys().filter(func(k: Variant) -> bool: return k != GRASS and k != DEAD), [], "热带草原无花")
				assert_gt(int(counts.get(DEAD, 0)), 0, "热带草原枯木出现")
			&"minecraft:plains":
				for f: StringName in [&"minecraft:dandelion", &"minecraft:poppy", &"minecraft:oxeye_daisy",
						&"minecraft:cornflower", &"minecraft:allium"]:
					assert_gt(int(counts.get(f, 0)), 0, "平原出现 %s" % f)
				assert_false(counts.has(&"minecraft:blue_orchid"), "平原无兰花（沼泽专属）")
			&"minecraft:forest", &"minecraft:birch_forest":
				assert_gt(int(counts.get(&"minecraft:lily_of_the_valley", 0)), 0, "%s 出现铃兰" % biome)
				assert_gt(int(counts.get(&"minecraft:poppy", 0)), 0, "%s 出现虞美人" % biome)
		index += 1
	for p: StringName in ALL_PLANTS:
		assert_gt(int(overall.get(p, 0)), 0, "9 种花草全部有人种（%s）" % p)

func test_plants_only_on_valid_ground_and_never_under_blocks() -> void:
	var index := 0
	for biome: StringName in GROUND.keys():
		for k in range(6):
			var c := _chunk_coords(index, k)
			var hs := _prepare(c, biome, true)
			_run(c)
			var got := _placements(c, hs)
			for pos: Vector3i in got.keys():
				var below := Mc.world.get_block(Vector3i((c.x << 4) + pos.x, pos.y - 1, (c.y << 4) + pos.z))
				assert_eq(below.def_id, GROUND[biome], "%s 植物下方是本土地面" % biome)
				if got[pos] == DEAD:
					assert_true(_is_soil(below.def_id), "枯木只在沙 / 泥土类上")
				else:
					assert_true(below.def_id != &"minecraft:sand", "花草不在沙上")
				assert_false((pos.x + pos.z) % 3 == 0, "上方被石头占据的格子不长植物")
		index += 1

func test_placement_is_deterministic() -> void:
	var c := Vector2i.ZERO
	var hs := PackedInt32Array()
	var first: Dictionary = {}
	for k in range(16):
		c = _chunk_coords(0, k)
		hs = _prepare(c, &"minecraft:plains")
		_run(c)
		first = _placements(c, hs)
		if first.size() > 0:
			break
	assert_gt(first.size(), 0, "平原区块有花草")
	_WorldReset.reset(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包重新载入")
	Mc.world._set_seed(SEED)
	var hs2 := _prepare(c, &"minecraft:plains")
	_run(c)
	assert_eq(_placements(c, hs2), first, "同种子同区块两次生成逐格相同")
	var other := _chunk_coords(0, 1)
	var hs3 := _prepare(other, &"minecraft:plains")
	_run(other)
	assert_ne(_placements(other, hs3), first, "相邻区块布局不同（非平铺）")

func test_real_generation_scatters_flora_on_surface() -> void:
	Mc.world._set_seed(77)
	var found := 0
	var bad := 0
	for cx in range(-2, 3):
		for cz in range(-2, 3):
			Mc.world._gen_chunk(cx, cz)
	for cx in range(-2, 3):
		for cz in range(-2, 3):
			var col = Mc.world._column_at(Vector2i(cx, cz))
			for sy in range(_Column._SECTION_COUNT):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				for i in range(sec.ids.size()):
					var st: McBlockState = sec.pal[sec.ids[i]]
					if st.def_id == &"":
						continue
					for p: StringName in ALL_PLANTS:
						if st.def_id == p:
							found += 1
							var pos := Vector3i((cx << 4) + (i & 15), sy * 16 - 64 + (i >> 8), (cz << 4) + ((i >> 4) & 15))
							var below := Mc.world.get_block(pos + Vector3i(0, -1, 0)).def_id
							if not _is_soil(below):
								bad += 1
	assert_gt(found, 0, "真实 overworld 生成出现地表花草")
	assert_eq(bad, 0, "每株植物下方都是泥土类地面")
	assert_true(Mc.world._gen_warned.is_empty(), "生成期零越界警告")

func _is_soil(id: StringName) -> bool:
	for s: StringName in [&"minecraft:grass_block", &"minecraft:dirt", &"minecraft:podzol", &"minecraft:sand"]:
		if s == id:
			return true
	return false
