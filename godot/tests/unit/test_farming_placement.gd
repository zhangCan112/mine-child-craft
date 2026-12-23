extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _M5 := preload("res://packs/vanilla/m5_survival.gd")
const _Farm := preload("res://mc_engine/internal/farming_bed.gd")
const _RandomTick := preload("res://mc_engine/internal/random_tick.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const GRASS := &"minecraft:grass_block"
const DIRT := &"minecraft:dirt"
const STONE := &"minecraft:stone"
const FARMLAND := &"minecraft:farmland"
const WHEAT := &"minecraft:wheat"
const WATER := &"minecraft:water"
const BED := &"minecraft:white_bed"
const SLAB := &"minecraft:oak_slab"
const STAIRS := &"minecraft:oak_stairs"
const LADDER := &"minecraft:ladder"
const TORCH := &"minecraft:torch"
const DOOR := &"minecraft:oak_door"
const FURNACE := &"minecraft:furnace"
const LAMP := &"minecraft:redstone_lamp"
const HOE := &"minecraft:iron_hoe"
const PICK := &"minecraft:iron_pickaxe"
const SEEDS := &"minecraft:wheat_seeds"
const BONE_MEAL := &"minecraft:bone_meal"

const SOIL := Vector3i(8, -1, 6)
const SPOT := Vector3i(8, 0, 6)
const HEAD := Vector3i(8, 0, 5)
const SIDE := Vector3i(7, 0, 6)
const WALL := Vector3i(9, 0, 6)
const WALL_TOP := Vector3i(9, 1, 6)
const NOON := 6000
const NIGHT := 18000
const TICKS := 6
const SPEED := 3
const SECTION := 16
const WET := 7
const MOIST := 3

var p: McPlayer = null
var _holder: Node = null
var _rules: Array[int] = []

func before_each() -> void:
	Engine.physics_ticks_per_second = 240
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	_holder = Node.new()
	add_child(_holder)
	FX.fill_floor(_holder)
	p = FX.make_player(self, Vector3(8.0, 0.1, 8.0))
	p.rotation = Vector3.ZERO
	_rules = []

func after_each() -> void:
	for h in _rules:
		FX.pop_rules(h)
	_rules = []
	_Weather.current = &"clear"
	Engine.physics_ticks_per_second = 60
	Mc.game.player = null
	if p != null and is_instance_valid(p):
		p.free()
	p = null
	if _holder != null and is_instance_valid(_holder):
		_holder.free()
	_holder = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _push(extra: Dictionary) -> void:
	_rules.append(FX.push_rules(extra))

func _put(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"), "布景 %s" % String(id))

func _air(pos: Vector3i) -> void:
	assert_true(Mc.world.edit(pos, McBlockState.new(), &"generation"), "清空 %s" % str(pos))

func _hit(pos: Vector3i, normal := Vector3(0, 1, 0), lift := 0.5) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = pos
	h.block = Mc.world.get_block(pos)
	h.normal = normal
	h.position = Vector3(pos) + Vector3(0.5, 0.5, 0.5) + normal * 0.5
	if absf(normal.y) < 0.5:
		h.position.y = float(pos.y) + lift
	return h

func _slot(id: StringName, count := 4, props: Dictionary = {}) -> McStack:
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(id, count, props))
	return p.inventory.get_slot(p.selected_slot)

func _held() -> McStack:
	return p.inventory.get_slot(p.selected_slot)

func _prop(pos: Vector3i, key: StringName) -> String:
	return str(Mc.world.get_block(pos).get_prop(key))

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < n * 12:
		await get_tree().physics_frame
		guard += 1
	await get_tree().process_frame

func _rng() -> RandomNumberGenerator:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	return rng

func _farm(pos: Vector3i) -> void:
	_RandomTick._farm(pos, Mc.world.get_block(pos), _rng())

func _zombie() -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(10.0, 0.1, 6.0))
	assert_ne(e, null, "僵尸就位")
	if e != null:
		for s_v in (e._selector._slots as Array).duplicate():
			e.remove_goal(s_v["goal"] as McGoal)
	return e

func _items() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.kind == &"item":
			n += 1
	return n

func _sum(key: StringName, odd: bool) -> int:
	var total := 0
	for y in range(SECTION):
		if (y % 2 == 1) != odd:
			continue
		for x in range(SECTION):
			for z in range(SECTION):
				total += int(Mc.world.get_block(Vector3i(x, y + SECTION, z)).get_prop(key))
	return total

func _fill_farm_section(striped: bool) -> void:
	for y in range(SECTION):
		var id := WHEAT if striped and y % 2 == 1 else FARMLAND
		var props := {} if id == WHEAT else {&"moisture": WET}
		assert_eq(Mc.world.fill(Vector3i(0, y + SECTION, 0), Vector3i(SECTION, 1, SECTION),
			Mc.blocks.state(id, props)), SECTION * SECTION, "铺 y=%d 层" % y)

func _section(y: int):
	var col = Mc.world._columns[Vector2i.ZERO]
	return col.sections[(y - _Topo._MIN_Y) / SECTION]

func test_hoe_tills_soil_with_moisture_and_wears() -> void:
	var hoe := _slot(HOE)
	var soil := Mc.world.get_block(SOIL)
	assert_false(_M5.on_use_block(SOIL, soil, p, Mc.items.stack(PICK), Callable()), "镐子锄不了地")
	_put(SPOT, STONE)
	assert_false(_M5.on_use_block(SOIL, soil, p, hoe, Callable()), "上方被堵 → 锄不了")
	_air(SPOT)
	assert_true(_M5.on_use_block(SOIL, soil, p, hoe, Callable()), "锄头右键草地")
	assert_eq(Mc.world.get_block(SOIL).def_id, FARMLAND, "草地 → 耕地")
	assert_eq(_prop(SOIL, &"moisture"), "0", "远离水源 → moisture 0")
	assert_eq(int(_held().data.get("damage", 0)), 1, "锄头磨损 1 点")
	assert_false(_M5.on_use_block(SOIL, Mc.world.get_block(SOIL), p, _held(), Callable()),
		"已是耕地 → 再锄无效")
	assert_eq(int(_held().data.get("damage", 0)), 1, "无效使用不磨损")
	_put(Vector3i(4, -1, 6), DIRT)
	_put(Vector3i(4, -1, 9), WATER)
	assert_true(_M5.on_use_block(Vector3i(4, -1, 6), Mc.world.get_block(Vector3i(4, -1, 6)),
		p, _held(), Callable()), "锄泥土")
	assert_eq(_prop(Vector3i(4, -1, 6), &"moisture"), str(WET), "水源 3 格内 → 耕地满水")

func test_creative_hoe_tills_without_wear() -> void:
	Mc.events.emit(&"mc:set_gamemode", [p, &"creative"])
	var hoe := _slot(HOE)
	assert_true(_M5.on_use_block(SOIL, Mc.world.get_block(SOIL), p, hoe, Callable()), "锄头右键草地")
	assert_eq(Mc.world.get_block(SOIL).def_id, FARMLAND, "草地 → 耕地")
	assert_eq(int(_held().data.get("damage", 0)), 0, "创造模式锄地不磨损锄头")

func test_seeds_need_farmland_and_bone_meal_grows() -> void:
	_slot(SEEDS, 8)
	assert_false(p._try_place(_hit(SOIL)), "草地上播不了种")
	assert_true(Mc.world.get_block(SPOT).is_air(), "目标格无变化")
	assert_eq(_held().count, 8, "失败不耗种子")
	_put(SOIL, FARMLAND)
	assert_true(p._try_place(_hit(SOIL)), "耕地上播种")
	assert_eq(Mc.world.get_block(SPOT).def_id, WHEAT, "小麦就位")
	assert_eq(_prop(SPOT, &"age"), "0", "幼苗 age 0")
	assert_eq(_held().count, 7, "种子 −1")
	var meal := _slot(BONE_MEAL, 2)
	assert_true(p._try_use(_hit(SPOT)), "骨粉催熟")
	var grown := int(_prop(SPOT, &"age"))
	assert_gte(grown, 2, "骨粉一次至少推进 2 龄（得到 %d）" % grown)
	assert_lte(grown, 5, "骨粉一次至多推进 5 龄（得到 %d）" % grown)
	assert_eq(_held().count, 1, "骨粉 −1")
	assert_eq(int(Mc.world.get_block_data(SPOT).get(&"age", -1)), grown, "方块数据龄同步")
	_push({&"crop_growth_chance": 1.0, &"crop_light_min": 0})
	_farm(SPOT)
	assert_eq(_prop(SPOT, &"age"), str(grown + 1), "骨粉之后随机刻接着长")
	_put(SPOT, WHEAT, {&"age": WET})
	assert_false(p._try_use(_hit(SPOT)), "成熟后骨粉无效")
	assert_eq(_held().count, 1, "成熟后骨粉不消耗")
	_farm(SPOT)
	assert_eq(_prop(SPOT, &"age"), str(WET), "方块态是龄的唯一真相：过期数据不把满级拉回去")

func test_farm_step_grows_crop_and_waters_farmland() -> void:
	_push({&"crop_growth_chance": 1.0, &"crop_light_min": 0})
	FX.put_water(Vector3i(8, 0, 9))
	_put(SOIL, FARMLAND, {&"moisture": MOIST})
	_put(SPOT, WHEAT, {&"age": MOIST})
	_farm(SPOT)
	assert_eq(_prop(SPOT, &"age"), "4", "随机刻：作物 +1 龄")
	assert_eq(int(Mc.world.get_block_data(SPOT).get("age", -1)), 4, "方块数据同步记龄")
	_farm(SOIL)
	assert_eq(_prop(SOIL, &"moisture"), "4", "随机刻：近水耕地 +1 湿")
	_put(SPOT, WHEAT, {&"age": WET})
	_farm(SPOT)
	assert_eq(_prop(SPOT, &"age"), str(WET), "成熟后不再生长")
	_put(SPOT, WHEAT, {&"age": 2})
	FX.pop_rules(_rules.pop_back())
	_push({&"crop_growth_chance": 1.0, &"crop_light_min": 16})
	_farm(SPOT)
	assert_eq(_prop(SPOT, &"age"), "2", "最低光照 16 高过任何光照 → 不长")
	_push({&"crop_growth_chance": 0.0, &"crop_light_min": 0})
	_farm(SPOT)
	assert_eq(_prop(SPOT, &"age"), "2", "概率 0 → 永不生长")

func test_farmland_dries_and_reverts_without_water() -> void:
	var dry := Vector3i(3, -1, 3)
	_put(dry, FARMLAND, {&"moisture": MOIST})
	_farm(dry)
	assert_eq(_prop(dry, &"moisture"), "2", "无水 → 湿度 −1")
	_put(dry, FARMLAND, {&"moisture": 0})
	_put(Vector3i(3, 0, 3), WHEAT)
	_farm(dry)
	assert_eq(Mc.world.get_block(dry).def_id, FARMLAND, "上面有作物 → 干耕地不退化")
	_air(Vector3i(3, 0, 3))
	_farm(dry)
	assert_eq(Mc.world.get_block(dry).def_id, DIRT, "无水无作物 → 退回泥土")

func test_random_tick_filter_covers_age_and_moisture() -> void:
	var spec: Dictionary = (Mc.hooks.get_meta(&"random_tick_filter") as Array)[1]
	var props: Array = spec.get("props", [])
	assert_true(props.has(&"age"), "过滤表含 age")
	assert_true(props.has(&"moisture"), "过滤表含 moisture")
	_put(SPOT, WHEAT, {&"age": 1})
	_put(SOIL, FARMLAND, {&"moisture": 1})
	Mc.world._flush_edits()
	var marked := 0
	for y in [SOIL.y, SPOT.y]:
		var sec = _section(y)
		_RandomTick._refresh_sec_rt(sec)
		assert_true(bool(sec.rt_any), "y=%d 区段里有可随机刻的方块" % y)
		for i in range(1, sec.pal.size()):
			var st: McBlockState = sec.pal[i]
			if st.def_id == WHEAT or st.def_id == FARMLAND:
				assert_eq(int(sec.rt_mask[i]), 1, "%s 进入随机刻掩码" % String(st.def_id))
				marked += 1
	assert_eq(marked, 2, "小麦与耕地各一条调色板项被标记")

func test_realtime_random_tick_grows_crops() -> void:
	_fill_farm_section(true)
	Mc.world._flush_edits()
	_push({&"crop_growth_chance": 0.0, &"crop_light_min": 0})
	await _ticks(TICKS)
	assert_eq(_sum(&"age", true), 0, "概率 0：实时循环里作物不动")
	var wet0 := _sum(&"moisture", false)
	FX.pop_rules(_rules.pop_back())
	_push({&"crop_growth_chance": 1.0, &"crop_light_min": 0})
	var t0: int = Mc.clock.tick_count
	await _ticks(TICKS)
	var elapsed: int = Mc.clock.tick_count - t0
	var grown := _sum(&"age", true)
	var dried := wet0 - _sum(&"moisture", false)
	assert_gte(elapsed, TICKS, "至少走了 %d 刻" % TICKS)
	assert_eq(grown + dried, SPEED * elapsed,
		"概率 1：%d 刻 × 每区段 %d 次采样 → 生长 %d + 抽干 %d 恰为 %d" % [elapsed, SPEED, grown, dried,
			SPEED * elapsed])
	assert_gt(grown, 0, "其中有作物生长")
	assert_gt(dried, 0, "其中有耕地抽干")

func test_realtime_random_tick_dries_farmland() -> void:
	_fill_farm_section(false)
	Mc.world._flush_edits()
	var t0: int = Mc.clock.tick_count
	await _ticks(TICKS)
	var elapsed: int = Mc.clock.tick_count - t0
	assert_gte(elapsed, TICKS, "至少走了 %d 刻" % TICKS)
	assert_eq(SECTION * SECTION * SECTION * WET - _sum(&"moisture", false) - _sum(&"moisture", true),
		SPEED * elapsed, "无水：%d 刻、每刻 %d 次采样各抽干 1 格" % [elapsed, SPEED])

func test_crop_without_soil_breaks() -> void:
	_put(SPOT, WHEAT)
	_air(SOIL)
	Mc.world._flush_edits()
	await _ticks(4)
	assert_true(Mc.world.get_block(SPOT).is_air(), "脚下无支撑 → 作物脱落")

func test_bed_places_foot_and_head_along_look() -> void:
	_slot(BED, 1)
	_put(HEAD, STONE)
	assert_false(p._try_place(_hit(SOIL)), "床头格被堵 → 放不下")
	assert_true(Mc.world.get_block(SPOT).is_air(), "床脚没放")
	assert_eq(_held().count, 1, "失败不耗床")
	_air(HEAD)
	_air(HEAD + Vector3i(0, -1, 0))
	assert_false(p._try_place(_hit(SOIL)), "床头格下方悬空 → 放不下")
	assert_true(Mc.world.get_block(SPOT).is_air(), "床脚没放")
	_put(HEAD + Vector3i(0, -1, 0), GRASS)
	assert_true(p._try_place(_hit(SOIL)), "放床")
	assert_eq(Mc.world.get_block(SPOT).def_id, BED, "床脚就位")
	assert_eq(_prop(SPOT, &"half"), "foot", "点击格 = foot")
	assert_eq(_prop(HEAD, &"half"), "head", "床头在床脚北侧（玩家朝向）")
	assert_eq(_prop(HEAD, &"facing"), "north", "床朝向 = 玩家视线")
	assert_eq(_held().count, 0, "床 −1")

func test_bed_break_removes_other_half_without_extra_drop() -> void:
	_slot(BED, 1)
	assert_true(p._try_place(_hit(SOIL)), "放床")
	var broken: Array = []
	Mc.events.on(&"block_broken", func(pos: Vector3i, _old, _who) -> void:
		broken.append(pos))
	Mc.world.edit(HEAD, McBlockState.new(), &"player_break")
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	assert_true(Mc.world.get_block(SPOT).is_air(), "拆床头 → 床脚一并移除")
	assert_eq(broken.size(), 1, "block_broken 只报被拆的那一格")
	if broken.size() == 1:
		assert_eq(broken[0] as Vector3i, HEAD, "上报的是床头")
	assert_eq(_items(), 1, "只掉 1 件物品")

func test_bed_sleep_resets_night_and_binds_respawn() -> void:
	_slot(BED, 1)
	assert_true(p._try_place(_hit(SOIL)), "放床")
	Mc.clock.set_time_of_day(NOON)
	var slept: Array = []
	Mc.events.on(&"player_slept", func(who, bed_pos: Vector3i) -> void:
		slept.append([who, bed_pos]))
	var res := _Farm.try_sleep(p, SPOT)
	assert_false(bool(res.get("slept", true)), "白天不入睡")
	assert_eq(String(res.get("reason", "")), "not_night", "原因 not_night")
	assert_eq(Mc.clock.time_of_day, NOON, "白天不跳时间")
	assert_true(p.has_meta(&"bed_pos"), "白天点床也绑定重生点")
	assert_eq(p.get_meta(&"bed_pos") as Vector3i, SPOT, "bed_pos 指向床位")
	assert_eq(_Farm.respawn_pos_for(p), Vector3(SPOT) + Vector3(0.5, 1.0, 0.5), "重生点 = 床上")
	Mc.clock.set_time_of_day(NIGHT)
	var z := _zombie()
	res = _Farm.try_sleep(p, SPOT)
	assert_false(bool(res.get("slept", true)), "附近有敌对怪 → 不可睡")
	assert_eq(String(res.get("reason", "")), "hostile_nearby", "原因 hostile_nearby")
	assert_true(Mc.clock.time_of_day == NIGHT, "被拒不跳时间")
	assert_eq(slept.size(), 0, "被拒不发 player_slept")
	if z != null:
		Mc.entities._forget(z)
		z.free()
	_Weather.current = &"thunder"
	assert_true(p._try_use(_hit(SPOT)), "右键床")
	assert_eq(Mc.clock.time_of_day, 0, "入睡 → 时间归零")
	assert_eq(_Weather.current, &"clear", "入睡 → 天气放晴")
	assert_eq(slept.size(), 1, "player_slept 恰 1 次")
	if slept.size() == 1:
		assert_eq((slept[0] as Array)[0], p, "载荷 = 玩家")
		assert_eq((slept[0] as Array)[1] as Vector3i, SPOT, "载荷 = 床位")
	p.teleport(Vector3(2.0, 4.0, 2.0))
	p.request_respawn()
	assert_true(p.global_position.is_equal_approx(Vector3(SPOT) + Vector3(0.5, 1.0, 0.5)),
		"重生回床边 %s" % str(p.global_position))
	Mc.world.edit(SPOT, McBlockState.new(), &"player_break")
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	assert_eq(_Farm.respawn_pos_for(p), Mc.world.spawn_point, "床拆了 → 回落世界出生点")

func test_slab_bottom_top_and_double_merge() -> void:
	_slot(SLAB, 10)
	assert_true(p._try_place(_hit(SOIL)), "顶面放半砖")
	assert_eq(_prop(SPOT, &"type"), "bottom", "默认下半砖")
	_put(SIDE + Vector3i(0, 1, 0), STONE)
	assert_true(p._try_place(_hit(SIDE + Vector3i(0, 1, 0), Vector3(0, -1, 0))), "点石块底面放半砖")
	assert_eq(_prop(SIDE, &"type"), "top", "底面 → 上半砖")
	_put(WALL, STONE)
	assert_true(p._try_place(_hit(WALL, Vector3(0, 0, 1), 0.4)), "点侧面下半放半砖")
	assert_eq(_prop(WALL + Vector3i(0, 0, 1), &"type"), "bottom", "侧面下半 → 下半砖")
	_air(WALL + Vector3i(0, 0, 1))
	assert_true(p._try_place(_hit(WALL, Vector3(0, 0, 1), 0.6)), "点侧面上半放半砖")
	assert_eq(_prop(WALL + Vector3i(0, 0, 1), &"type"), "top", "侧面上半 → 上半砖")
	var n := _held().count
	assert_true(p._try_place(_hit(SPOT)), "点下半砖顶面 → 合成整砖")
	assert_eq(_prop(SPOT, &"type"), "double", "double")
	assert_eq(_held().count, n - 1, "合并耗 1 块")
	assert_true(p._try_place(_hit(WALL + Vector3i(0, 0, 1), Vector3(0, -1, 0))), "点上半砖底面 → 合成整砖")
	assert_eq(_prop(WALL + Vector3i(0, 0, 1), &"type"), "double", "下半 + 上半 = double")
	assert_true(p._try_place(_hit(WALL + Vector3i(0, 0, 1))), "点整砖顶面 → 上方另放下半砖")
	assert_eq(_prop(WALL + Vector3i(0, 1, 1), &"type"), "bottom", "整砖不参与合并")
	assert_eq(_held().count, 10 - 7, "7 次成功各耗 1 块")

func test_stairs_half_follows_clicked_face() -> void:
	_slot(STAIRS)
	_put(SIDE + Vector3i(0, 1, 0), STONE)
	assert_true(p._try_place(_hit(SIDE + Vector3i(0, 1, 0), Vector3(0, -1, 0))), "点石块底面放楼梯")
	assert_eq(_prop(SIDE, &"half"), "top", "底面 → 上半")
	assert_true(p._try_place(_hit(SOIL)), "点地面放楼梯")
	assert_eq(_prop(SPOT, &"half"), "bottom", "顶面 → 下半")
	assert_eq(_prop(SPOT, &"facing"), "south", "楼梯正面朝玩家")

func test_ladder_and_wall_torch_need_anchored_wall() -> void:
	_put(WALL, STONE)
	_slot(LADDER)
	var side := _hit(WALL, Vector3(-1, 0, 0))
	assert_true(p._try_place(side), "石块西侧面放梯子")
	assert_eq(Mc.world.get_block(SPOT).def_id, LADDER, "梯子贴墙")
	assert_eq(_prop(SPOT, &"facing"), "west", "梯子朝向 = 点击面法线")
	_air(SPOT)
	_put(WALL, SLAB, {&"type": "bottom"})
	assert_false(p._try_place(_hit(WALL, Vector3(-1, 0, 0))), "下半砖侧面挂不住梯子")
	assert_true(Mc.world.get_block(SPOT).is_air(), "梯子没放")
	_slot(TORCH)
	assert_false(p._try_place(_hit(WALL, Vector3(-1, 0, 0))), "下半砖侧面挂不住壁装火把")
	assert_true(Mc.world.get_block(SPOT).is_air(), "火把没放")
	_put(WALL, SLAB, {&"type": "top"})
	assert_true(p._try_place(_hit(WALL, Vector3(-1, 0, 0))), "上半砖侧面挂壁装火把")
	assert_eq(Mc.world.get_block(SPOT).def_id, TORCH, "火把贴墙")
	assert_eq(_prop(SPOT, &"attach"), "wall", "attach = wall")
	_air(SPOT)
	_put(WALL, STONE)
	assert_true(p._try_place(_hit(WALL)), "石块顶面放落地火把")
	assert_eq(_prop(WALL_TOP, &"attach"), "floor", "attach = floor")
	_air(WALL_TOP)
	_slot(LADDER)
	assert_true(p._try_place(_hit(WALL, Vector3(-1, 0, 0))), "石块侧面放梯子")
	Mc.world.edit(WALL, McBlockState.new(), &"pack")
	await _ticks(4)
	assert_true(Mc.world.get_block(SPOT).is_air(), "支撑墙拆掉 → 梯子脱落")

func _use_block(pos: Vector3i) -> bool:
	var cb := Mc.hooks.get_hook(&"use_block")
	return bool(cb.call(pos, Mc.world.get_block(pos), p, McStack.new()))

func test_door_places_two_cells_and_toggles_both_halves() -> void:
	var top := SPOT + Vector3i(0, 1, 0)
	_slot(DOOR, 1)
	_put(top, STONE)
	assert_false(p._try_place(_hit(SOIL)), "门上方被堵 → 放不下")
	assert_true(Mc.world.get_block(SPOT).is_air(), "门没放")
	_air(top)
	assert_true(p._try_place(_hit(SOIL)), "放门")
	assert_eq(_prop(SPOT, &"half"), "lower", "点击格 = 下半")
	assert_eq(_prop(top, &"half"), "upper", "上方一格 = 上半")
	assert_eq(_prop(SPOT, &"facing"), "north", "门与玩家同向：门占靠玩家的一侧、正面背向玩家（原版 DoorBlock 的放置口径）")
	assert_eq(_prop(top, &"facing"), "north", "上下半同向")
	assert_eq(_held().count, 0, "门 −1（只耗一件）")
	assert_true(_use_block(top), "右键上半")
	Mc.world._flush_edits()
	assert_eq(_prop(SPOT, &"open"), "true", "下半跟着开")
	assert_eq(_prop(top, &"open"), "true", "上半开")
	assert_true(_use_block(SPOT), "右键下半")
	Mc.world._flush_edits()
	assert_eq(_prop(SPOT, &"open"), "false", "下半关")
	assert_eq(_prop(top, &"open"), "false", "上半跟着关")
	await _ticks(3)
	assert_eq(Mc.world.get_block(top).def_id, DOOR, "上半靠下半支撑，不会自己脱落")
	Mc.world.edit(SPOT, McBlockState.new(), &"player_break")
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	assert_true(Mc.world.get_block(top).is_air(), "拆下半 → 上半一并移除")
	_slot(DOOR, 1)
	assert_true(p._try_place(_hit(SOIL)), "再放一扇")
	Mc.world.edit(SOIL, McBlockState.new(), &"pack")
	await _ticks(4)
	assert_true(Mc.world.get_block(SPOT).is_air(), "脚下没了 → 下半脱落")
	assert_true(Mc.world.get_block(top).is_air(), "上半随之消失")

func test_atlas_states_follow_block_state() -> void:
	var res: Variant = load("res://packs/vanilla/textures/atlas/block_atlas.json")
	assert_true(res is JSON, "图集映射可加载")
	if not (res is JSON):
		return
	var atlas: Dictionary = (res as JSON).data
	var seen := {}
	for age in range(8):
		var cells := _Mesher.face_cells(WHEAT, true, atlas, 32, Mc.blocks.state(WHEAT, {&"age": age}))
		assert_false(seen.has(cells[0]), "小麦龄 %d 有独立贴图" % age)
		seen[cells[0]] = true
	var lit := _Mesher.face_cells(FURNACE, false, atlas, 32,
		Mc.blocks.state(FURNACE, {&"lit": true, &"facing": "south"}))
	var cold := _Mesher.face_cells(FURNACE, false, atlas, 32,
		Mc.blocks.state(FURNACE, {&"facing": "south"}))
	assert_ne(lit[4], cold[4], "点燃熔炉：南面（正面）换成点燃贴图")
	assert_eq(lit[2], cold[2], "顶面不变")
	assert_eq(lit[5], cold[5], "北面仍是侧面贴图")
	assert_ne(_Mesher.face_cells(LAMP, false, atlas, 32, Mc.blocks.state(LAMP, {&"lit": true}))[2],
		_Mesher.face_cells(LAMP, false, atlas, 32, Mc.blocks.state(LAMP))[2], "红石灯点亮换贴图")
	assert_ne(_Mesher.face_cells(FARMLAND, false, atlas, 32, Mc.blocks.state(FARMLAND, {&"moisture": 0}))[2],
		_Mesher.face_cells(FARMLAND, false, atlas, 32, Mc.blocks.state(FARMLAND, {&"moisture": WET}))[2],
		"干耕地与湿耕地顶面不同")
	assert_ne(_Mesher.face_cells(DOOR, false, atlas, 32, Mc.blocks.state(DOOR, {&"half": "lower"}))[5],
		_Mesher.face_cells(DOOR, false, atlas, 32, Mc.blocks.state(DOOR, {&"half": "upper"}))[5],
		"门上下半贴图不同")
	assert_ne(_Mesher.face_cells(BED, false, atlas, 32, Mc.blocks.state(BED, {&"half": "head"}))[2],
		_Mesher.face_cells(BED, false, atlas, 32, Mc.blocks.state(BED, {&"half": "foot"}))[2],
		"床头带枕头贴图")
