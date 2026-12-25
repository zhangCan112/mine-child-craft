extends GutTest

const VANILLA := "res://packs/vanilla"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _GenBiomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _GenCaves := preload("res://packs/vanilla/gen/caves_3d.gd")
const _GenOres := preload("res://packs/vanilla/gen/ores_full.gd")
const _GenTreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")
const _GenFlora := preload("res://packs/vanilla/gen/flora_surface.gd")
const _GenStructures := preload("res://packs/vanilla/gen/structures_overworld.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")
const _BiomeBlend := preload("res://mc_engine/internal/biome_blend.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")

const SLOT: int = 7
const SEED: int = 11
const PLATFORM_Y: int = 130
const TEST_OWNER: StringName = &"test:m4_e2e"
const TEST_MOB: StringName = &"test:m4_persist"
const _MISS: Vector3i = Vector3i(1 << 30, 1 << 30, 1 << 30)
const _ORES: Array[StringName] = [
	&"minecraft:coal_ore", &"minecraft:copper_ore", &"minecraft:iron_ore", &"minecraft:gold_ore",
	&"minecraft:lapis_ore", &"minecraft:redstone_ore", &"minecraft:diamond_ore",
	&"minecraft:emerald_ore",
]

var _rule_handle: int = -1

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	_rule_handle = -1
	Mc.entities._rollback(TEST_OWNER)
	_WorldReset.reset_all(self, true)

func _chain_rules(overrides: Dictionary) -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	var base := Mc.hooks.get_hook(&"rule")
	var cb := func(name: StringName, default: Variant) -> Variant:
		var k := String(name)
		if overrides.has(k):
			return overrides[k]
		if base.is_valid():
			return base.call(name, default)
		return default
	_rule_handle = Mc.hooks.set_hook(&"rule", cb, -5)

func _sorted_scripts() -> Array:
	var out: Array = []
	for e_v: Variant in Mc.world._sorted_generators():
		var e: Array = e_v
		var g: RefCounted = e[0]
		out.append(g.get_script())
	return out

func _column_snapshot(col) -> Array:
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	for sy in range(_Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec != null:
			ctx.update(sec.hash_bytes())
	return [ctx.finish().hex_encode(), (col.heightmap as PackedInt32Array).duplicate(),
		(col.biomes as PackedByteArray).duplicate(), (col.biome_pal as Array).duplicate()]

func _count_in(c: Vector2i, id: StringName, y_lo: int, y_hi: int) -> int:
	var col = Mc.world._column_at(c)
	if col == null:
		return 0
	var n: int = 0
	for sy in range(_Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var y0: int = sy * 16 - 64
		if y0 > y_hi or y0 + 15 < y_lo:
			continue
		var idx: int = -1
		for i in range(sec.pal.size()):
			if (sec.pal[i] as McBlockState).def_id == id:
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

func _clean_surface_in(c: Vector2i) -> Vector3i:
	var col = Mc.world._column_at(c)
	if col == null:
		return _MISS
	for lx in range(16):
		for lz in range(16):
			var h: int = col.heightmap[lx + 16 * lz]
			var p := Vector3i((c.x << 4) + lx, h, (c.y << 4) + lz)
			if not Mc.world.get_block(p).is_air():
				continue
			var below := p + Vector3i(0, -1, 0)
			var below_st := Mc.world.get_block(below)
			if below_st.is_air() or Mc.world.fluid_level(below) >= 0:
				continue
			var bd := Mc.blocks.get_def(below_st.def_id)
			if bd == null or bd.hitbox == "none":
				continue
			if not Mc.world.get_block(p + Vector3i(0, 1, 0)).is_air():
				continue
			return p
	return _MISS

func _clean_surface(center: Vector2i) -> Vector3i:
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var p := _clean_surface_in(center + Vector2i(dx, dz))
			if p != _MISS:
				return p
	return _MISS

func _blend_check(pos: Vector3i) -> void:
	var res: Variant = load(VANILLA + "/rules/rules.json")
	assert_true(res is JSON, "rules.json 可加载")
	var rules: Dictionary = (res as JSON).data
	var colors: Dictionary = rules["biome_colors"]
	var radius: int = clampi(int(rules["biome_blend_radius"]), 0, 4)
	var ar: int = 0
	var ag: int = 0
	var ab: int = 0
	var n: int = 0
	for dx in range(-radius, radius + 1):
		for dz in range(-radius, radius + 1):
			var b := Mc.world.get_biome(pos + Vector3i(dx, 0, dz))
			if b == &"" or not colors.has(String(b)):
				continue
			var ch: Array = (colors[String(b)] as Dictionary)["grass"]
			ar += int(ch[0])
			ag += int(ch[1])
			ab += int(ch[2])
			n += 1
	assert_gt(n, 0, "混色窗口 %s 命中非空群系" % str(pos))
	var want := Color(float(ar) / float(n) / 255.0, float(ag) / float(n) / 255.0,
		float(ab) / float(n) / 255.0)
	var got := _BiomeBlend.sample_color(Mc.world, pos, &"grass", Color.BLACK)
	assert_almost_eq(got.r, want.r, 0.0001, "R 通道混色一致 @%s" % str(pos))
	assert_almost_eq(got.g, want.g, 0.0001, "G 通道混色一致 @%s" % str(pos))
	assert_almost_eq(got.b, want.b, 0.0001, "B 通道混色一致 @%s" % str(pos))
	assert_false(got.is_equal_approx(Color.BLACK), "混色结果非回退黑（5×5 邻域加权生效）")

func _underground_check(sc: Vector2i) -> void:
	var seed_v: int = Mc.world.seed
	var deepslate: int = 0
	var ores: int = 0
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var c := sc + Vector2i(dx, dz)
			deepslate += _count_in(c, &"minecraft:deepslate", -60, -1)
			for id: StringName in _ORES:
				ores += _count_in(c, id, -60, 128)
	var cave_air: int = 0
	for lx in range(16):
		for lz in range(16):
			var wx: int = (sc.x << 4) + lx
			var wz: int = (sc.y << 4) + lz
			var hi: int = mini(_GenBiomes.height_at(seed_v, wx, wz) - 4, 40)
			if hi < -53:
				continue
			for y in range(-53, hi + 1):
				if Mc.world.get_block(Vector3i(wx, y, wz)).is_air():
					cave_air += 1
	assert_gt(deepslate, 0, "地下深板岩就位（实测 %d）" % deepslate)
	assert_gt(ores, 0, "多矿脉就位（实测 %d）" % ores)
	assert_gt(cave_air, 0, "3D 洞穴空气就位（实测 %d）" % cave_air)

func _has_deflate_section(col_dict: Dictionary) -> bool:
	var secs: Dictionary = col_dict.get("sections", {})
	for k: String in secs.keys():
		var s_v: Variant = secs[k]
		if s_v is Dictionary and String((s_v as Dictionary).get("codec", "")) == "deflate":
			return true
	return false

func _register_test_mob() -> void:
	Mc.entities._begin_pack(TEST_OWNER)
	if not Mc.entities._defs.has(TEST_MOB):
		var d := McEntityDef.new()
		d.id = TEST_MOB
		d.kind = &"mob"
		d.physics_kind = &"character"
		d.category = &"misc"
		d.max_health = 10.0
		d.hitbox = Vector2(0.5, 0.5)
		d.visual = null
		d.despawns = false
		Mc.entities.register(d)
	Mc.entities._end_pack()

func test_plains_profile_default_wiring_and_reference_parity() -> void:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	assert_true(rule_cb.is_valid(), "vanilla rule 钩子在位")
	assert_eq(String(rule_cb.call(&"worldgen_profile", "")), "overworld", "缺省 worldgen_profile = overworld")
	_chain_rules({"worldgen_profile": "plains"})
	var gens: Array = Mc.world._sorted_generators()
	assert_eq(gens.size(), 4, "plains 档只选 4 个平原生成器（实际 %d）" % gens.size())
	var expect: Array = [_GenTerrain, _GenWater, _GenCoal, _GenTrees]
	if gens.size() == expect.size():
		for i in range(expect.size()):
			var g: RefCounted = gens[i][0]
			assert_eq(String(g.get_meta(&"profile")), "plains", "平原生成器带 plains 档元数据")
			assert_eq(g.get_script(), expect[i], "排序第 %d 位应为既有平原生成器" % i)
	Mc.world._set_seed(SEED)
	var col_a = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_a, "plains 档生成列")
	assert_true(Mc.world._gen_warned.is_empty(), "plains 档生成零越界警告")
	var snap_a := _column_snapshot(col_a)
	Mc.world._columns.clear()
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	for gen_sc in expect:
		Mc.world.register_generator(gen_sc.new())
	Mc.world._set_seed(SEED)
	var col_b = Mc.world._gen_chunk(0, 0)
	assert_not_null(col_b, "参考列（手工挂 4 个平原生成器）")
	var snap_b := _column_snapshot(col_b)
	assert_eq(snap_a[0], snap_b[0], "区段哈希与既有平原逐字节一致")
	assert_true(snap_a[1] == snap_b[1], "heightmap 与既有平原一致")
	assert_true(snap_a[2] == snap_b[2], "群系网格与既有平原一致（plains 恒空）")
	assert_true(snap_a[3] == snap_b[3], "群系调色板与既有平原一致（plains 恒空）")

func test_overworld_profile_streams_biomes_blend_underground() -> void:
	_chain_rules({"worldgen_profile": "overworld"})
	var rule_cb := Mc.hooks.get_hook(&"rule")
	assert_eq(String(rule_cb.call(&"worldgen_profile", "plains")), "overworld", "-5 链式 rule 钩子覆写生效")
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "overworld start_world 完成")
	var scripts := _sorted_scripts()
	assert_eq(scripts.size(), 6, "overworld 档只选 6 个 M4 生成器（实际 %d）" % scripts.size())
	var want: Array = [_GenBiomes, _GenCaves, _GenOres, _GenTreesBiomes, _GenFlora, _GenStructures]
	if scripts.size() == want.size():
		for i in range(want.size()):
			assert_eq(scripts[i], want[i], "M4 生成器按阶段排序第 %d 位" % i)
	for e_v: Variant in Mc.world._sorted_generators():
		var e: Array = e_v
		var g: RefCounted = e[0]
		assert_eq(String(g.get_meta(&"profile")), "overworld", "M4 生成器带 overworld 档元数据")
	var gen_cols: int = 0
	for c: Vector2i in Mc.world._columns.keys():
		var col = Mc.world._columns[c]
		if col != null and col.state >= _Column._GENERATED:
			gen_cols += 1
	assert_gte(gen_cols, 9, "真实区块流式生成多列（实际 %d）" % gen_cols)
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			assert_true(Mc.world.is_loaded(sc + Vector2i(dx, dz)), "出生列 3×3 邻域 is_loaded")
	var seed_v: int = Mc.world.seed
	for d: Vector2i in [Vector2i.ZERO, Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var cc := sc + d
		var pos := Vector3i((cc.x << 4) + 8, 0, (cc.y << 4) + 8)
		var b := Mc.world.get_biome(pos)
		assert_ne(b, &"", "3D 群系可读 %s" % str(cc))
		assert_eq(b, _GenBiomes.biome_at(seed_v, pos.x, pos.z), "群系与分类器一致 %s" % str(cc))
	var center := Vector3i((sc.x << 4) + 8, 0, (sc.y << 4) + 8)
	_blend_check(center)
	_blend_check(Vector3i(center.x, -60, center.z))
	_underground_check(sc)

func test_nav3d_avoids_hazard_in_overworld_scene() -> void:
	_chain_rules({"worldgen_profile": "overworld"})
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	assert_true(Mc.blocks.has(&"minecraft:cactus"), "cactus 已注册")
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var bx: int = sc.x << 4
	var bz: int = sc.y << 4
	var stone := Mc.blocks.state(&"minecraft:stone")
	for i in range(7):
		for dz in range(-1, 2):
			assert_true(Mc.world.edit(Vector3i(bx + 2 + i, PLATFORM_Y, bz + dz), stone, &"test"),
				"平台格 (%d,%d)" % [i, dz])
	var hazard := Vector3i(bx + 5, PLATFORM_Y + 1, bz)
	assert_true(Mc.world.edit(hazard, Mc.blocks.state(&"minecraft:cactus"), &"test"), "走廊中央仙人掌")
	var from := Vector3i(bx + 2, PLATFORM_Y + 1, bz)
	var to := Vector3i(bx + 8, PLATFORM_Y + 1, bz)
	var path: Array[Dictionary] = _Nav3D.find_path(from, to)
	assert_gt(path.size(), 0, "高台走廊 3D 避险路径存在")
	if path.size() == 0:
		return
	assert_eq(path[0].pos, Vector3(from.x + 0.5, float(from.y), from.z + 0.5), "路径起点")
	assert_eq(path[path.size() - 1].pos, Vector3(to.x + 0.5, float(to.y), to.z + 0.5), "路径终点")
	for wp: Dictionary in path:
		var cell := Vector3i(int(wp.pos.x), int(wp.pos.y), int(wp.pos.z))
		assert_ne(cell, hazard, "绕开仙人掌 %s" % str(cell))
		assert_eq(float(wp.pos.y), float(PLATFORM_Y + 1), "全程沿平台层 %s" % str(cell))
	var blocked: Array[Dictionary] = _Nav3D.find_path(from, hazard)
	assert_eq(blocked.size(), 0, "危险格不可站立 → 直达路径为空")

func test_save_v2_roundtrip_restores_blocks_biomes_and_entities() -> void:
	_chain_rules({"worldgen_profile": "overworld", "save_compression": true})
	var rule_cb := Mc.hooks.get_hook(&"rule")
	assert_eq(String(rule_cb.call(&"worldgen_profile", "plains")), "overworld", "profile 覆写生效")
	assert_true(bool(rule_cb.call(&"save_compression", false)), "save_compression 开启")
	var ok: bool = await Mc.game.start_world(
		{"seed": SEED, "view_radius": 2, "ready_radius": 2, "save_slot": SLOT})
	assert_true(ok, "start_world(save_slot) 完成")
	var sc := Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var marker := _clean_surface(sc)
	assert_ne(marker, _MISS, "出生区有干净地表格 %s" % str(marker))
	if marker == _MISS:
		return
	var marker_cc := Vector2i(marker.x >> 4, marker.z >> 4)
	assert_true(Mc.blocks.has(&"minecraft:gold_block"), "gold_block 已注册")
	assert_true(Mc.world.edit(marker, Mc.blocks.state(&"minecraft:gold_block"), &"test"), "标记方块写入")
	var seed_v: int = Mc.world.seed
	var biome_mid := Mc.world.get_biome(Vector3i(marker.x, 0, marker.z))
	var biome_deep := _GenBiomes.biome_at(seed_v, marker.x, marker.z)
	assert_ne(biome_mid, &"", "标记列 3D 群系可读")
	var ent_pos := Vector3(marker.x + 0.5, marker.y + 1.0, marker.z + 0.5)
	_register_test_mob()
	var mob := Mc.entities.spawn(TEST_MOB, ent_pos, {"persistent": true, "token": 42})
	assert_not_null(mob, "持久实体生成")
	if mob == null:
		return
	var saved: bool = await Mc.save.save(SLOT)
	assert_true(saved, "v2 压缩存档写盘")
	var meta: Dictionary = _Format.read_json(_Format.meta_path(SLOT))
	assert_eq(int(meta.get("format", 0)), 2, "盘上 format = 2")
	var col_dict: Dictionary = _Format.read_json(_Format.chunk_path(SLOT, marker_cc.x, marker_cc.y))
	assert_false(col_dict.is_empty(), "修改列随存档落盘")
	assert_true(_has_deflate_section(col_dict), "修改列区段 codec = deflate")
	Mc.entities._rollback(TEST_OWNER)
	Mc.world._end()
	Mc.entities._clear_all()
	assert_true(Mc.world._columns.is_empty(), "清场后列空")
	assert_eq(Mc.entities.all().size(), 0, "清场后实体 0")
	assert_true(Mc.save.load(SLOT), "读档成功")
	assert_eq(Mc.entities._frozen_unknown.size(), 1, "未知持久实体收入冻结表恰 1")
	assert_eq(Mc.entities.all().size(), 0, "未知实体不生成")
	assert_eq(Mc.world.get_block(marker).def_id, &"minecraft:gold_block", "标记方块无损恢复")
	assert_eq(Mc.world.get_biome(Vector3i(marker.x, 0, marker.z)), biome_mid, "3D 群系无损恢复")
	assert_eq(Mc.world.get_biome(Vector3i(marker.x, -60, marker.z)), biome_deep, "深层群系与分类器一致")
	var loaded_col = Mc.world._column_at(marker_cc)
	if loaded_col != null:
		loaded_col.state = _Column._GENERATED
	_register_test_mob()
	assert_eq(Mc.entities._frozen_unknown.size(), 0, "重新注册 def 后冻结表清空")
	assert_eq(Mc.entities.all().size(), 1, "冻结未知实体解冻生成恰 1")
	var back: McEntity = Mc.entities.all()[0]
	assert_eq(back.def.id, TEST_MOB, "实体 id 还原")
	assert_true(bool(back.data.get("persistent", false)), "persistent 标记还原")
	assert_eq(int(back.data.get("token", -1)), 42, "自定义 data 还原")
	assert_almost_eq(back.position.x, ent_pos.x, 0.2, "实体 x 原位")
	assert_almost_eq(back.position.z, ent_pos.z, 0.2, "实体 z 原位")
