extends GutTest

const FarmingBed := preload("res://mc_engine/internal/farming_bed.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"

const PACK: StringName = &"test:fb_blocks"
const SOIL: StringName = &"test:fb_soil"
const CROP: StringName = &"test:fb_crop"
const PLAIN: StringName = &"test:fb_plain"
const WATER: StringName = &"test:fb_water"
const HOSTILE_ID: StringName = &"test:fb_hostile"
const HOSTILE_OWNER: StringName = &"test:fb_entity"
const SLOT: int = 91

var _rule_handles: Array[int] = []

func before_each() -> void:
	_register_blocks()

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	_WorldReset.reset_all(self, true)
	Mc.blocks._rollback(PACK)
	Mc.entities._rollback(HOSTILE_OWNER)

func _register_blocks() -> void:
	Mc.blocks._rollback(PACK)
	Mc.packs._loading_id = PACK
	Mc.blocks._begin_pack(PACK)
	var soil := McBlockDef.new()
	soil.id = SOIL
	Mc.blocks.register(soil)
	var crop := McBlockDef.new()
	crop.id = CROP
	crop.properties = {&"age": [0, 1, 2, 3, 4, 5, 6, 7]}
	Mc.blocks.register(crop)
	var plain := McBlockDef.new()
	plain.id = PLAIN
	Mc.blocks.register(plain)
	var water := McBlockDef.new()
	water.id = WATER
	water.is_fluid = true
	water.is_replaceable = true
	water.hitbox = "none"
	Mc.blocks.register(water)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""

func _register_hostile() -> void:
	Mc.entities._rollback(HOSTILE_OWNER)
	Mc.entities._loading_id = HOSTILE_OWNER
	var def := McEntityDef.new()
	def.id = HOSTILE_ID
	def.kind = &"mob"
	def.physics_kind = &"character"
	def.category = &"hostile"
	def.hitbox = Vector2(0.5, 0.9)
	def.visual = null
	def.despawns = true
	Mc.entities.register(def)
	Mc.entities._loading_id = &""

func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))

func _put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _fill_sky() -> void:
	var col = Mc.world._column_at(Vector2i.ZERO)
	if col == null:
		return
	var sec = col.section_at(_WorldTopology.section_of(1))
	if sec != null:
		sec.sky.fill(15)

func test_block_data_save_roundtrip_and_break_clears() -> void:
	assert_true(Mc.packs.load(VANILLA), "前置：vanilla 载入")
	var ok: bool = await Mc.game.start_world({
		"seed": 1, "view_radius": 3, "ready_radius": 3, "save_slot": SLOT})
	assert_true(ok, "前置：start_world")
	var base: Vector3i = _WorldTopology.floor_pos(Mc.world.spawn_point)
	var sign_pos := base + Vector3i(1, 0, 1)
	var note_pos := base + Vector3i(2, 0, 2)
	assert_true(Mc.world.edit(sign_pos, Mc.blocks.state(PLAIN), &"player_place"), "告示牌落位")
	assert_true(Mc.world.edit(note_pos, Mc.blocks.state(PLAIN), &"player_place"), "音符盒落位")
	var lines: Array[String] = ["甲行", "乙行", "丙行", "丁行"]
	FarmingBed.set_sign_lines(sign_pos, lines)
	var note_data := Mc.world.get_block_data(note_pos)
	note_data["note"] = 2
	Mc.world.set_block_data(note_pos, note_data)
	assert_eq(FarmingBed.get_sign_lines(sign_pos), lines, "存档前 4 行可读")
	assert_eq(int(Mc.world.get_block_data(note_pos).get("note", -1)), 2, "存档前音高 2")
	assert_true(await Mc.save.save(SLOT), "前置：save")
	assert_true(await Mc.game.end_world(false), "前置：end_world")
	ok = await Mc.game.start_world({"save_slot": SLOT})
	assert_true(ok, "前置：存档重载 start_world")
	assert_eq(Mc.world.get_block(sign_pos).def_id, PLAIN, "方块态随存档恢复")
	assert_eq(FarmingBed.get_sign_lines(sign_pos), lines, "重载后告示牌 4 行 100% 恢复")
	assert_eq(int(Mc.world.get_block_data(note_pos).get("note", -1)), 2, "重载后音高恢复 2")
	var again := Mc.world.get_block_data(note_pos)
	again["note"] = int(again.get("note", -1)) + 1
	Mc.world.set_block_data(note_pos, again)
	assert_eq(int(Mc.world.get_block_data(note_pos).get("note", -1)), 3, "音高从恢复值继续 +1 → 3")
	assert_true(Mc.world.edit(sign_pos, McBlockState.new(), &"player_break"), "前置：拆告示牌")
	Mc.world._flush_edits()
	assert_true(Mc.world.get_block_data(sign_pos).is_empty(), "破坏后 block_data 自动清空")

func test_hydration_crop_growth_and_bonemeal() -> void:
	_put_column()
	_set_rules({"crop_growth_chance": 1.0})
	var soil := Vector3i(4, 1, 4)
	var crop_pos := soil + Vector3i(0, 1, 0)
	var probe_far := Vector3i(4, 1, 10)
	var probe_up := Vector3i(13, 1, 4)
	var plain_pos := Vector3i(7, 2, 7)
	var bm_pos := Vector3i(2, 2, 2)
	var placements := [
		[soil, SOIL], [crop_pos, CROP],
		[probe_far, SOIL], [probe_up, SOIL],
		[Vector3i(6, 1, 4), WATER], [Vector3i(9, 1, 10), WATER],
		[Vector3i(13, 2, 4), WATER], [Vector3i(2, 1, 2), SOIL],
		[plain_pos, PLAIN], [bm_pos, CROP],
	]
	for row: Array in placements:
		var p: Vector3i = row[0]
		assert_true(Mc.world.edit(p, Mc.blocks.state(row[1]), &"generation"),
			"落位 %s" % str(p))
	assert_true(FarmingBed.is_hydrated(soil), "水平 ±4 内有水 → 湿润")
	assert_false(FarmingBed.is_hydrated(probe_far), "水平 5 格外 → 干燥")
	assert_true(FarmingBed.is_hydrated(probe_up), "上层（dy 1）有水 → 湿润")
	_fill_sky()
	var rng := RandomNumberGenerator.new()
	rng.seed = 20260412
	var grew := 0
	for _i in range(16):
		if FarmingBed.step_crop(crop_pos, rng):
			grew += 1
	assert_eq(grew, 7, "湿润 + 亮度足 + 命中 1.0 → 恰 7 次 step_crop 增长 0..7")
	assert_eq(int(Mc.world.get_block_data(crop_pos).get("age", -1)), 7, "block_data age 封顶 7")
	assert_eq(int(Mc.world.get_block(crop_pos).get_prop(&"age")), 7, "age 方块属性同步写回")
	assert_false(FarmingBed.step_crop(crop_pos, rng), "满级 step_crop 回 false")
	Mc.world.set_block_data(plain_pos, {"age": 0})
	assert_true(FarmingBed.step_crop(plain_pos, rng), "纯数据 age 0 → 可增长")
	assert_eq(int(Mc.world.get_block_data(plain_pos).get("age", -1)), 1, "纯数据 age 写回 block_data")
	assert_false(Mc.world.get_block(plain_pos).props.has(&"age"), "方块无 age 属性 → 不改方块态")
	var prev := 0
	var guard := 0
	while prev < 7 and guard < 8:
		guard += 1
		assert_true(FarmingBed.apply_bonemeal(bm_pos, rng), "骨粉命中")
		var now := int(Mc.world.get_block_data(bm_pos).get("age", -1))
		assert_gte(now - prev, 2, "单次推进 ≥ 2（%d → %d）" % [prev, now])
		assert_lte(now - prev, 5, "单次推进 ≤ 5（%d → %d）" % [prev, now])
		prev = now
	assert_eq(prev, 7, "骨粉推进封顶 7")
	assert_false(FarmingBed.apply_bonemeal(bm_pos, rng), "满级骨粉回 false")

func test_bed_sleep_spawn_point_and_fallback() -> void:
	_put_column()
	_set_rules({"day_ticks": 1000, "bed_sleep_night_start": 800})
	var bed := Vector3i(4, 1, 4)
	assert_true(Mc.world.edit(bed, Mc.blocks.state(SOIL), &"generation"), "前置：床位方块")
	Mc.world._set_spawn_point(Vector3(8.5, 1, 8.5))
	var p := McPlayer.new()
	add_child_autofree(p)
	var ev := {"n": 0, "who": null, "bed": Vector3i.ZERO}
	Mc.events.on(&"player_slept", func(who: McPlayer, b: Vector3i) -> void:
		ev["n"] += 1
		ev["who"] = who
		ev["bed"] = b)
	Mc.clock.set_time_of_day(300)
	var res := FarmingBed.try_sleep(p, bed)
	assert_true(bool(res.spawn_set), "白天点床 spawn_set")
	assert_false(bool(res.slept), "白天不入睡")
	assert_eq(String(res.reason), "not_night", "白天 reason not_night")
	assert_eq(Mc.clock.time_of_day, 300, "白天点床不跳时间")
	assert_eq(int(ev["n"]), 0, "白天无 player_slept")
	assert_true(bool(Mc.world.get_block_data(bed).get("spawn_override", false)),
		"床位写入 spawn_override")
	assert_true(p.has_meta(&"bed_pos"), "玩家记录 bed_pos")
	assert_eq(p.get_meta(&"bed_pos") as Vector3i, bed, "bed_pos 指向床位")
	assert_eq(FarmingBed.respawn_pos_for(p), Vector3(bed) + Vector3(0.5, 1.0, 0.5),
		"重生点 = 床位安全点")
	_register_hostile()
	var zombie := Mc.entities.spawn(HOSTILE_ID, Vector3(bed) + Vector3(2.5, 0, 0.5))
	assert_ne(zombie, null, "前置：床旁敌对怪")
	Mc.clock.set_time_of_day(900)
	res = FarmingBed.try_sleep(p, bed)
	assert_true(bool(res.spawn_set), "被拒仍绑定重生点")
	assert_false(bool(res.slept), "近距敌对怪 → 不可睡")
	assert_eq(String(res.reason), "hostile_nearby", "reason hostile_nearby")
	assert_eq(Mc.clock.time_of_day, 900, "被拒不跳时间")
	assert_eq(int(ev["n"]), 0, "被拒不发 player_slept")
	if zombie != null:
		Mc.entities._forget(zombie)
		zombie.free()
	Mc.clock.set_time_of_day(900)
	res = FarmingBed.try_sleep(p, bed)
	assert_true(bool(res.slept), "夜晚无怪 → 入睡")
	assert_eq(Mc.clock.time_of_day, 0, "夜晚入睡 time_of_day 归 0")
	assert_eq(int(ev["n"]), 1, "player_slept 恰 1 次")
	assert_eq(ev["who"], p, "载荷 = player")
	assert_eq(ev["bed"] as Vector3i, bed, "载荷 = bed_pos")
	_Weather.current = &"thunder"
	Mc.clock.set_time_of_day(300)
	res = FarmingBed.try_sleep(p, bed)
	assert_true(bool(res.slept), "雷暴白天可睡")
	assert_eq(Mc.clock.time_of_day, 0, "雷暴入睡跳至黎明")
	assert_eq(int(ev["n"]), 2, "雷暴入睡再发 player_slept")
	assert_eq(_Weather.current, &"clear", "入睡后经 mc:set_weather 恢复晴天")
	_Weather.current = &"rain"
	Mc.clock.set_time_of_day(300)
	res = FarmingBed.try_sleep(p, bed)
	assert_false(bool(res.slept), "白天下雨不算可睡")
	assert_eq(Mc.clock.time_of_day, 300, "下雨不跳时间")
	_Weather.current = &"clear"
	assert_true(Mc.world.edit(bed, McBlockState.new(), &"player_break"), "前置：拆床")
	Mc.world._flush_edits()
	assert_eq(FarmingBed.respawn_pos_for(p), Mc.world.spawn_point, "床拆毁 → 回落世界出生点")
	var q := McPlayer.new()
	add_child_autofree(q)
	assert_eq(FarmingBed.respawn_pos_for(q), Mc.world.spawn_point, "未绑床玩家 → 世界出生点")
