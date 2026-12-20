extends GutTest

const _Runtime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Shapes := preload("res://mc_engine/internal/block_shapes.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const SEED: int = 17
const STONE := &"minecraft:stone"
const GLASS := &"minecraft:glass"
const WOOL := &"minecraft:white_wool"
const LEVER := &"minecraft:lever"
const LAMP := &"minecraft:redstone_lamp"
const WIRE := &"minecraft:redstone_wire"
const OBSERVER := &"minecraft:observer"
const COMPARATOR := &"minecraft:comparator"
const TARGET := &"minecraft:target"
const BULB := &"minecraft:copper_bulb"
const DAYLIGHT := &"minecraft:daylight_detector"
const TRAPPED := &"minecraft:trapped_chest"
const CHEST := &"minecraft:chest"
const HOOK := &"minecraft:tripwire_hook"
const TRIPWIRE := &"minecraft:tripwire"
const SCULK := &"minecraft:sculk_sensor"
const CALIBRATED := &"minecraft:calibrated_sculk_sensor"
const LECTERN := &"minecraft:lectern"
const ARROW := &"minecraft:arrow"
const POTION := &"minecraft:splash_potion"
const AIR := "air"

var p: McPlayer = null
var _holder: Node = null
var _rules: Array[int] = []

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load("res://packs/vanilla"), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	for h in _rules:
		FX.pop_rules(h)
	_rules = []
	Mc.game.player = null
	if Mc.world != null and Mc.world._weather != null:
		Mc.world._weather.reset(Mc.world.seed)
	Mc.clock.set_time_of_day(0)
	if p != null and is_instance_valid(p):
		p.free()
	p = null
	if _holder != null and is_instance_valid(_holder):
		_holder.free()
	_holder = null
	while not (Mc.hud._stack as Array).is_empty():
		Mc.hud.close((Mc.hud._stack as Array).back())
	Mc.events.off_all(self)
	_WorldReset.reset_all(self)

func _mc(name: String) -> StringName:
	return StringName("minecraft:" + name)

func _begin() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(STONE))
	Mc.clock._tick()

func _sky_light() -> void:
	var cols: Array = []
	for c_v: Variant in Mc.world._columns.keys():
		cols.append(c_v)
	for c_v: Variant in cols:
		var c: Vector2i = c_v
		var col = Mc.world._column_at(c)
		if col != null:
			Mc.world._recompute_heightmap(col)
			_LightEngine.sky_apply(col)
	for c_v: Variant in cols:
		var c: Vector2i = c_v
		if Mc.world.is_loaded(c):
			_LightEngine.sky_spread(Mc.world, c)

func _place(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"), "预置 %s @ %s" % [id, str(pos)])

func _glass_patch(from: Vector3i, to: Vector3i) -> void:
	for x in range(from.x, to.x + 1):
		for z in range(from.z, to.z + 1):
			_place(Vector3i(x, 63, z), GLASS)

func _settle() -> void:
	Mc.world._notify_ready(Vector2i.ZERO)
	Mc.clock._tick()
	Mc.clock._tick()
	_wait_quiet()

func _wait_quiet(max_ticks: int = 60) -> bool:
	var rt = Mc.world._redstone
	var updates = Mc.world._block_updates
	for i in range(max_ticks):
		if rt.dirty_count() == 0 and (rt._shape_order as Array).is_empty() \
				and (rt._queue as Array).is_empty() and (updates._queue as Array).is_empty() \
				and (updates._deferred as Array).is_empty():
			return true
		_ticks(1)
	return rt.dirty_count() == 0 and (rt._queue as Array).is_empty() \
			and (updates._queue as Array).is_empty()

func _ticks(n: int) -> void:
	for i in range(n):
		Mc.clock._tick()

func _wake(pos: Vector3i) -> void:
	Mc.world._redstone.wake_around(pos)

func _use(pos: Vector3i) -> bool:
	var cb := Mc.hooks.get_hook(&"use_block")
	return bool(cb.call(pos, Mc.world.get_block(pos), p, McStack.new()))

func _flag(pos: Vector3i, key: StringName) -> bool:
	var v: Variant = Mc.world.get_block(pos).get_prop(key)
	return v is bool and bool(v)

func _prop(pos: Vector3i, key: StringName) -> String:
	return str(Mc.world.get_block(pos).get_prop(key))

func _num(pos: Vector3i, key: StringName) -> int:
	var v: Variant = Mc.world.get_block(pos).get_prop(key)
	return int(v) if (v is int or v is float) else -1

func _power(pos: Vector3i) -> int:
	return int(Mc.world.get_block_data(pos).get("power", -1))

func _swap(pos: Vector3i, block: McBlockState) -> void:
	assert_true(Mc.world.edit(pos, block, &"pack"), "运行期改格 %s → %s" % [str(pos), block.def_id])

func _place_by_player(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"player_place"), "以玩家放置的原因放 %s" % id)

func _stuck_arrow(pos: Vector3) -> McEntity:
	var e := Mc.entities.spawn(ARROW, pos, {"stuck": true})
	assert_not_null(e, "钉住的箭生成")
	return e

func _hit_at(pos: Vector3i) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = pos
	h.block = Mc.world.get_block(pos)
	h.normal = Vector3.UP
	h.position = Vector3(pos.x + 0.5, pos.y + 1.0, pos.z + 0.5)
	return h

func _slot(id: StringName, count := 1) -> void:
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(id, count))

func _craft(grid: Array[McStack], width: int) -> StringName:
	var r: Variant = Mc.recipes.match(grid, width)
	return (r as McRecipe).result_id if r != null else &""

func _one(id: StringName) -> McStack:
	return Mc.items.stack(id, 1)

func _none() -> McStack:
	return McStack.new()

func _grid(items: Array) -> Array[McStack]:
	var out: Array[McStack] = []
	for it: Variant in items:
		out.append(_none() if it == null else _one(it))
	return out

func test_sensor_blocks_items_and_recipes_are_registered() -> void:
	for id: StringName in [TARGET, BULB, DAYLIGHT, TRAPPED, HOOK, SCULK, CALIBRATED, _mc("copper_block")]:
		assert_true(Mc.blocks.has(id), "方块 %s 已注册" % id)
		assert_true(Mc.items.has(id), "物品 %s 已注册" % id)
		assert_eq((Mc.items.get_def(id) as McItemDef).place_block, id, "%s 放出自己" % id)
	assert_true(Mc.blocks.has(TRIPWIRE), "方块 tripwire 已注册")
	assert_false(Mc.items.has(TRIPWIRE), "tripwire 没有自己的物品（线放出它）")
	assert_eq(String((Mc.items.get_def(_mc("string")) as McItemDef).place_block), String(TRIPWIRE), "线放出 tripwire")
	for id: StringName in [_mc("amethyst_shard"), _mc("writable_book"), _mc("written_book")]:
		assert_true(Mc.items.has(id), "物品 %s 已注册" % id)
	assert_true((Mc.blocks.get_def(TRAPPED) as McBlockDef).inventory_size == 27, "陷阱箱 27 格")
	assert_eq(String((Mc.blocks.get_def(TRAPPED) as McBlockDef).screen), "chest", "陷阱箱开 chest 屏")
	assert_true((Mc.blocks.get_def(DAYLIGHT) as McBlockDef).properties.has(&"inverted"), "阳光探测器有 inverted")
	assert_true((Mc.blocks.get_def(BULB) as McBlockDef).properties.has(&"lit") \
		and (Mc.blocks.get_def(BULB) as McBlockDef).properties.has(&"powered"), "铜灯有 lit 与 powered")
	assert_eq((Mc.blocks.get_def(BULB) as McBlockDef).light_emission_lit, 15, "铜灯点亮发光 15")
	assert_eq((Mc.blocks.get_def(SCULK) as McBlockDef).light_emission, 1, "幽匿感测体发光 1")
	for facing: String in ["north", "east", "south", "west"]:
		var boxes := _Shapes.boxes_for(Mc.blocks.state(HOOK, {&"facing": facing}))
		assert_eq(boxes.size(), 1, "tripwire 钩 %s：一个碰撞盒" % facing)
	assert_eq(_Shapes.boxes_for(Mc.blocks.state(DAYLIGHT)).size(), 1, "阳光探测器一个碰撞盒")
	var day := _Shapes.boxes_for(Mc.blocks.state(DAYLIGHT))[0] as AABB
	assert_almost_eq(day.end.y - day.position.y, 0.375, 0.001, "阳光探测器高 3/8 格 %s" % str(day))
	var hook := _Shapes.boxes_for(Mc.blocks.state(HOOK, {&"facing": "north"}))[0] as AABB
	assert_true(hook.position.z > 0.8, "朝北的钩子底板贴南侧（附着块在南）%s" % str(hook))
	var hook_e := _Shapes.boxes_for(Mc.blocks.state(HOOK, {&"facing": "east"}))[0] as AABB
	assert_true(hook_e.end.x < 0.2, "朝东的钩子底板贴西侧（附着块在西）%s" % str(hook_e))
	assert_eq(_craft(_grid([null, _mc("redstone"), null, _mc("redstone"), _mc("hay_block"), _mc("redstone"), null, _mc("redstone"), null]), 3),
		TARGET, "标靶：干草块围红石")
	assert_eq(_craft(_grid([_mc("iron_ingot"), null, null, _mc("stick"), null, null, _mc("oak_planks"), null, null]), 3), HOOK,
		"tripwire 钩：铁锭 / 木棍 / 木板 一列")
	assert_eq(_craft(_grid([CHEST, HOOK]), 2), TRAPPED, "陷阱箱：箱子 + 钩")
	assert_eq(_craft(_grid([_mc("copper_ingot"), _mc("copper_ingot"), _mc("copper_ingot"), _mc("copper_ingot"), _mc("copper_ingot"),
		_mc("copper_ingot"), _mc("copper_ingot"), _mc("copper_ingot"), _mc("copper_ingot")]), 3), _mc("copper_block"), "铜块：9 铜锭")
	assert_eq(_craft(_grid([null, _mc("copper_block"), null, _mc("copper_block"), _mc("blaze_rod"), _mc("copper_block"), null,
		_mc("redstone"), null]), 3), BULB, "铜灯：铜块与烈焰棒交错、下方红石")
	assert_eq(_craft(_grid([_mc("glass"), _mc("glass"), _mc("glass"), _mc("quartz"), _mc("quartz"), _mc("quartz"), _mc("oak_slab"),
		_mc("oak_slab"), _mc("oak_slab")]), 3), DAYLIGHT, "阳光探测器：玻璃 / 石英 / 木台阶")
	assert_eq(_craft(_grid([null, _mc("amethyst_shard"), null, _mc("amethyst_shard"), SCULK, _mc("amethyst_shard")]), 3), CALIBRATED,
		"校准幽匿感测体：紫水晶碎片围感测体")

func test_target_emits_by_hit_distance_and_holds_twenty_ticks_for_arrows() -> void:
	_begin()
	_glass_patch(Vector3i(6, 0, 6), Vector3i(10, 0, 10))
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(7, 63, 8), GLASS)
	_place(Vector3i(8, 64, 8), TARGET)
	_place(Vector3i(7, 64, 8), WIRE)
	_place(Vector3i(9, 64, 8), LAMP)
	_place(Vector3i(8, 64, 9), OBSERVER, {&"facing": "south"})
	var target := Vector3i(8, 64, 8)
	var wire := Vector3i(7, 64, 8)
	var lamp := Vector3i(9, 64, 8)
	var obs := Vector3i(8, 64, 9)
	_settle()
	_ticks(2)
	assert_eq(_power(target), -1, "开局标靶没有 power 数据")
	assert_eq(_num(wire, &"power"), 0, "开局线不带电")
	var a := Mc.entities.spawn(ARROW, Vector3(8.5, 64.5, 6.5))
	assert_not_null(a, "箭生成")
	if a == null:
		return
	a.launch(Vector3(0, 0, 10))
	a._projectile_hit(Vector3(8.5, 64.5, 8.0), null)
	assert_eq(_power(target), 15, "正中中心 → 15")
	assert_true(bool(a.data.get("stuck", false)), "箭钉在标靶上")
	var trace: Array = []
	var wires: Array = []
	var lit: Array = []
	var pulses: Array = []
	for i in range(23):
		_ticks(1)
		trace.append(_power(target))
		wires.append(_num(wire, &"power"))
		lit.append(_flag(lamp, &"lit"))
		pulses.append(_flag(obs, &"powered"))
	assert_eq(trace.slice(0, 19).count(15), 19, "箭：之后 19 次观测都是 15（连同命中那一刻共 20 刻）%s" % str(trace))
	assert_eq(trace[19], 0, "第 20 刻归零")
	assert_eq(wires.slice(0, 20).count(15), 20, "贴着的线拿到 15（弱充能）%s" % str(wires))
	assert_eq(wires[20], 0, "归零后线跟着归零")
	assert_false(lit.has(true), "被击中的标靶不给方块充能：相邻的灯不亮")
	assert_true(pulses.has(true), "标靶的 power 变化让面向它的侦测器发脉冲 %s" % str(pulses))
	var b := Mc.entities.spawn(ARROW, Vector3(8.9, 64.9, 6.5))
	b.launch(Vector3(0, 0, 10))
	b._projectile_hit(Vector3(8.9, 64.9, 8.0), null)
	assert_eq(_power(target), 3, "偏离中心 0.4 格 → ceil(15 × (1 − 0.8)) = 3")
	_ticks(1)
	assert_eq(_num(wire, &"power"), 3, "线上的强度也是 3")
	var potion := Mc.entities.spawn(POTION, Vector3(8.5, 64.5, 6.5), {"no_stick": true})
	if potion == null:
		fail_test("喷溅药水实体生成失败")
		return
	potion.launch(Vector3(0, 0, 10))
	potion._projectile_hit(Vector3(8.5, 64.5, 8.0), null)
	assert_eq(_power(target), 15, "喷溅药水打中 → 15")
	_ticks(7)
	assert_eq(_power(target), 15, "其它投射物：7 刻后仍是 15")
	_ticks(1)
	assert_eq(_power(target), 0, "其它投射物 8 刻归零")

func test_target_powered_by_other_redstone_feeds_mechanisms_but_not_dust() -> void:
	_begin()
	_glass_patch(Vector3i(6, 0, 6), Vector3i(10, 0, 10))
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(7, 63, 8), GLASS)
	_place(Vector3i(8, 63, 9), STONE)
	_place(Vector3i(8, 64, 8), TARGET)
	_place(Vector3i(8, 64, 9), LEVER)
	_place(Vector3i(7, 64, 8), WIRE)
	_place(Vector3i(8, 65, 8), LAMP)
	var lever := Vector3i(8, 64, 9)
	var wire := Vector3i(7, 64, 8)
	var lamp := Vector3i(8, 65, 8)
	_settle()
	assert_false(_flag(lamp, &"lit"), "开局灯灭")
	assert_true(_use(lever), "右键拉杆")
	_ticks(5)
	assert_true(_flag(lamp, &"lit"), "被别的红石供电的标靶激活相邻机关（灯亮）")
	assert_eq(_num(wire, &"power"), 0, "但标靶不给红石线供电")
	assert_true(_use(lever), "断电")
	_ticks(3)
	assert_false(_flag(lamp, &"lit"), "断电后灯灭")

func test_copper_bulb_toggles_on_each_rising_edge_and_reads_fifteen_when_lit() -> void:
	_begin()
	_glass_patch(Vector3i(6, 0, 5), Vector3i(10, 0, 10))
	_place(Vector3i(8, 63, 9), STONE)
	_place(Vector3i(7, 63, 7), GLASS)
	_place(Vector3i(8, 63, 7), GLASS)
	_place(Vector3i(8, 63, 6), GLASS)
	_place(Vector3i(8, 64, 9), LEVER)
	_place(Vector3i(8, 64, 8), BULB)
	_place(Vector3i(8, 64, 7), COMPARATOR, {&"facing": "north"})
	_place(Vector3i(8, 64, 6), WIRE)
	var lever := Vector3i(8, 64, 9)
	var bulb := Vector3i(8, 64, 8)
	var out := Vector3i(8, 64, 6)
	_settle()
	_ticks(2)
	assert_false(_flag(bulb, &"lit"), "开局灭")
	assert_eq(_num(out, &"power"), 0, "比较器读灭的铜灯 = 0")
	assert_true(_use(lever), "通电")
	_ticks(5)
	assert_true(_flag(bulb, &"lit"), "上升沿：亮")
	assert_true(_flag(bulb, &"powered"), "powered 指示随供电")
	assert_eq(_num(out, &"power"), 15, "比较器读亮的铜灯 = 15")
	assert_true(_use(lever), "断电")
	_ticks(5)
	assert_true(_flag(bulb, &"lit"), "断电后保持亮")
	assert_false(_flag(bulb, &"powered"), "powered 复位")
	assert_eq(_num(out, &"power"), 15, "亮着就持续输出 15")
	_ticks(10)
	assert_true(_flag(bulb, &"lit"), "持续断电期间不再翻转")
	assert_true(_use(lever), "再通电")
	_ticks(5)
	assert_false(_flag(bulb, &"lit"), "再来一个上升沿：灭")
	assert_eq(_num(out, &"power"), 0, "比较器回到 0")

func test_comparator_reads_measurable_blocks_and_reads_through_a_solid_block() -> void:
	_begin()
	for x in range(5, 15):
		_place(Vector3i(x, 63, 7), GLASS)
		_place(Vector3i(x, 63, 6), GLASS)
	_place(Vector3i(8, 64, 8), _mc("beehive"), {&"honey_level": 5})
	_place(Vector3i(8, 64, 7), COMPARATOR, {&"facing": "north"})
	_place(Vector3i(8, 64, 6), WIRE)
	_place(Vector3i(12, 64, 9), CHEST)
	_place(Vector3i(12, 64, 8), STONE)
	_place(Vector3i(12, 64, 7), COMPARATOR, {&"facing": "north"})
	_place(Vector3i(12, 64, 6), WIRE)
	var hive := Vector3i(8, 64, 8)
	var hive_cmp := Vector3i(8, 64, 7)
	var hive_out := Vector3i(8, 64, 6)
	var box := Vector3i(12, 64, 9)
	var box_cmp := Vector3i(12, 64, 7)
	var box_out := Vector3i(12, 64, 6)
	_settle()
	_ticks(2)
	assert_eq(_num(hive_out, &"power"), 5, "蜂箱蜂蜜量 5 → 5")
	_swap(hive, Mc.blocks.state(_mc("beehive"), {&"honey_level": 2}))
	_ticks(4)
	assert_eq(_num(hive_out, &"power"), 2, "蜂蜜量 2 → 2")
	var inv := Mc.world.get_container(box)
	assert_not_null(inv, "箱子的库存")
	if inv == null:
		return
	inv.set_slot(0, Mc.items.stack(_mc("dirt"), 64))
	_wake(box_cmp)
	_settle()
	assert_eq(_num(box_out, &"power"), 1, "隔着一个石块读箱子：一格满 → floor(1 + 1 ÷ 27 × 14) = 1")
	inv.set_slot(1, Mc.items.stack(_mc("dirt"), 64))
	inv.set_slot(2, Mc.items.stack(_mc("dirt"), 64))
	_wake(box_cmp)
	_ticks(4)
	assert_eq(_num(box_out, &"power"), 2, "三格满 → floor(1 + 3 ÷ 27 × 14) = 2")
	_place(Vector3i(14, 64, 8), _mc("water_cauldron"), {&"level": 2})
	_place(Vector3i(14, 64, 7), COMPARATOR, {&"facing": "north"})
	_place(Vector3i(14, 64, 6), WIRE)
	_place(Vector3i(6, 64, 8), _mc("end_portal_frame"), {&"eye": true})
	_place(Vector3i(6, 64, 7), COMPARATOR, {&"facing": "north"})
	_place(Vector3i(6, 64, 6), WIRE)
	_settle()
	assert_eq(_num(Vector3i(14, 64, 6), &"power"), 2, "装水炼药锅层级 2 → 2")
	assert_eq(_num(Vector3i(6, 64, 6), &"power"), 15, "末地传送门框架有眼 → 15")

func test_lectern_reports_its_page_and_pulses_two_ticks_when_turned() -> void:
	_begin()
	for x in range(5, 15):
		_place(Vector3i(x, 63, 7), GLASS)
		_place(Vector3i(x, 63, 8), GLASS)
		_place(Vector3i(x, 63, 10), GLASS)
	_place(Vector3i(8, 64, 8), LECTERN, {&"facing": "north"})
	_place(Vector3i(8, 64, 9), COMPARATOR, {&"facing": "south"})
	_place(Vector3i(8, 64, 10), WIRE)
	_place(Vector3i(7, 64, 8), WIRE)
	var lect := Vector3i(8, 64, 8)
	var cmp := Vector3i(8, 64, 9)
	var out := Vector3i(8, 64, 10)
	var side := Vector3i(7, 64, 8)
	_settle()
	_ticks(2)
	assert_eq(_num(out, &"power"), 0, "没有书 → 0")
	assert_false(_use(lect), "没有书时右键讲台不被消费")
	var data := Mc.world.get_block_data(lect)
	data["pages"] = 2
	data["page"] = 1
	Mc.world.set_block_data(lect, data)
	_swap(lect, Mc.world.get_block(lect).with({&"has_book": true}))
	_settle()
	assert_eq(_num(out, &"power"), 1, "两页书的第 1 页 → 1")
	for pair: Array in [[1, 2, 1], [2, 2, 15], [1, 15, 1], [8, 15, 8], [15, 15, 15], [15, 16, 14]]:
		data = Mc.world.get_block_data(lect)
		data["page"] = pair[0]
		data["pages"] = pair[1]
		Mc.world.set_block_data(lect, data)
		_wake(cmp)
		_ticks(2)
		assert_eq(_num(out, &"power"), pair[2], "第 %d 页 / 共 %d 页 → %d" % [pair[0], pair[1], pair[2]])
	data = Mc.world.get_block_data(lect)
	data["page"] = 1
	data["pages"] = 1
	Mc.world.set_block_data(lect, data)
	_wake(cmp)
	_ticks(2)
	assert_eq(_num(out, &"power"), 15, "只有一页的书 → 15")
	data = Mc.world.get_block_data(lect)
	data["page"] = 1
	data["pages"] = 2
	Mc.world.set_block_data(lect, data)
	_wake(cmp)
	_ticks(2)
	assert_eq(_num(out, &"power"), 1, "回到第 1 页 / 共 2 页")
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	var pulses: Array = []
	assert_true(p._try_use(_hit_at(lect)), "右键讲台翻页被消费")
	for i in range(5):
		_ticks(1)
		pulses.append(_num(side, &"power"))
	assert_eq(int(Mc.world.get_block_data(lect).get("page", -1)), 2, "页码翻到 2")
	assert_eq(pulses.slice(0, 2).count(15), 2, "翻页发 2 刻满强度脉冲 %s" % str(pulses))
	assert_eq(pulses[4], 0, "脉冲结束")
	assert_eq(_num(out, &"power"), 15, "翻到第 2 页 → 15")
	assert_true(p._try_use(_hit_at(lect)), "再翻")
	assert_eq(int(Mc.world.get_block_data(lect).get("page", -1)), 1, "最后一页再翻回到第 1 页")
	_place(Vector3i(12, 64, 8), LECTERN, {&"facing": "north"})
	_place(Vector3i(12, 64, 9), COMPARATOR, {&"facing": "south"})
	_place(Vector3i(12, 64, 10), WIRE)
	_settle()
	_slot(_mc("written_book"), 1)
	assert_true(p._try_use(_hit_at(Vector3i(12, 64, 8))), "手持成书右键空讲台被消费")
	_settle()
	assert_true(_flag(Vector3i(12, 64, 8), &"has_book"), "讲台标记有书")
	assert_eq(int(Mc.world.get_block_data(Vector3i(12, 64, 8)).get("pages", -1)), 1, "放上的书 1 页")
	assert_eq(_num(Vector3i(12, 64, 10), &"power"), 15, "比较器读讲台 → 15")
	assert_eq(p.inventory.get_slot(p.selected_slot).count, 0, "书从手里消耗")

func test_daylight_detector_follows_time_weather_and_sky_and_inverts_on_use() -> void:
	_begin()
	_place(Vector3i(7, 63, 8), GLASS)
	_place(Vector3i(8, 64, 8), DAYLIGHT)
	_place(Vector3i(7, 64, 8), WIRE)
	var detector := Vector3i(8, 64, 8)
	var wire := Vector3i(7, 64, 8)
	_sky_light()
	assert_eq(Mc.world.get_sky_light(detector), 15, "前置：探测器那一格天光 15")
	_settle()
	Mc.clock.set_time_of_day(5994)
	_ticks(5)
	assert_eq(Mc.clock.time_of_day, 5999, "前置：还差一刻到正午")
	assert_eq(_power(detector), -1, "没到 20 刻的整倍数不更新")
	_ticks(1)
	assert_eq(_power(detector), 15, "正午（时刻 6000，20 的整倍数）→ 15")
	_ticks(1)
	assert_eq(_num(wire, &"power"), 15, "相邻的线拿到 15")
	Mc.clock.set_time_of_day(17983)
	_ticks(20)
	assert_eq(Mc.clock.time_of_day, 18003, "前置：跨过 20 的整倍数")
	assert_eq(_power(detector), 0, "午夜 → 0")
	Mc.clock.set_time_of_day(22790)
	_ticks(10)
	assert_eq(_power(detector), 2, "时刻 22800 晴天表 → 2")
	Mc.world._weather.force_state(&"rain")
	Mc.clock.set_time_of_day(5993)
	_ticks(7)
	assert_eq(_power(detector), 12, "正午下雨 → 12")
	Mc.world._weather.force_state(&"thunder")
	Mc.clock.set_time_of_day(5993)
	_ticks(7)
	assert_eq(_power(detector), 10, "正午雷雨 → 10")
	Mc.world._weather.force_state(&"clear")
	Mc.clock.set_time_of_day(5993)
	_ticks(7)
	assert_eq(_power(detector), 15, "晴天正午 → 15")
	_swap(Vector3i(8, 65, 8), Mc.blocks.state(STONE))
	_settle()
	_sky_light()
	assert_true(Mc.world.get_sky_light(detector) < 15, "前置：盖住后天光下降到 %d" % Mc.world.get_sky_light(detector))
	Mc.clock.set_time_of_day(5993)
	_ticks(7)
	assert_true(_power(detector) < 15, "上面盖一块方块后下降 %d" % _power(detector))
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	assert_true(p._try_use(_hit_at(detector)), "右键阳光探测器被消费")
	assert_true(_flag(detector, &"inverted"), "切到倒置")
	assert_true(_power(detector) > 0, "倒置：盖着的时候立即输出 15 − 天光 %d" % _power(detector))
	_swap(Vector3i(8, 65, 8), McBlockState.new())
	_settle()
	_sky_light()
	Mc.clock.set_time_of_day(5993)
	_ticks(7)
	assert_eq(_power(detector), 0, "倒置、正午露天 → 15 − 15 = 0")
	Mc.clock.set_time_of_day(17983)
	_ticks(20)
	assert_eq(_power(detector), 11, "倒置、午夜露天 → 15 − 4 = 11")
	var rules := FX.push_rules({"daylight_detector_curve": {}})
	_rules.append(rules)
	p._try_use(_hit_at(detector))
	assert_false(_flag(detector, &"inverted"), "再右键切回非倒置")
	Mc.clock.set_time_of_day(5993)
	_ticks(7)
	assert_eq(_power(detector), 0, "没有曲线表 → 0")

func test_trapped_chest_powers_while_a_player_has_it_open() -> void:
	_begin()
	_glass_patch(Vector3i(6, 0, 6), Vector3i(10, 0, 10))
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(7, 63, 8), GLASS)
	_place(Vector3i(8, 64, 8), TRAPPED)
	_place(Vector3i(7, 64, 8), WIRE)
	_place(Vector3i(9, 63, 8), LAMP)
	_place(Vector3i(9, 64, 8), LAMP)
	_place(Vector3i(8, 64, 9), COMPARATOR, {&"facing": "south"})
	_place(Vector3i(8, 64, 10), WIRE)
	var chest := Vector3i(8, 64, 8)
	var wire := Vector3i(7, 64, 8)
	var below := Vector3i(9, 63, 8)
	var beside := Vector3i(9, 64, 8)
	var out := Vector3i(8, 64, 10)
	_settle()
	_ticks(2)
	assert_eq(_power(chest), 0, "开局没人打开：第一次结算写 0")
	assert_false(_flag(below, &"lit") or _flag(beside, &"lit"), "开局灯灭")
	var inv := Mc.world.get_container(chest)
	assert_not_null(inv, "陷阱箱的库存")
	if inv == null:
		return
	inv.set_slot(0, Mc.items.stack(_mc("dirt"), 64))
	var heard: Array = []
	Mc.events.on(&"vibration", func(cell: Vector3i, freq: int, _who) -> void: heard.append([cell, freq]))
	var screen: Control = Mc.hud._open_screen(&"chest", inv, chest)
	assert_not_null(screen, "陷阱箱界面打开")
	_ticks(2)
	assert_true(heard.has([chest, 10]), "打开陷阱箱发 container_open 振动 %s" % str(heard))
	assert_eq(_power(chest), 1, "一个人打开 → 1")
	assert_eq(_num(wire, &"power"), 1, "相邻的线拿到 1")
	assert_true(_flag(below, &"lit"), "强充能下方石块：石块点亮它旁边的灯")
	assert_true(_flag(beside, &"lit"), "激活相邻机关")
	assert_eq(_num(out, &"power"), 1, "比较器读的是满度（一格满 → 1），不是打开信号")
	Mc.hud.close(screen)
	_ticks(2)
	assert_true(heard.has([chest, 9]), "关上陷阱箱发 container_close 振动 %s" % str(heard))
	assert_eq(_power(chest), 0, "关上 → 0")
	assert_false(_flag(below, &"lit") or _flag(beside, &"lit"), "灯灭")
	assert_eq(_num(out, &"power"), 1, "比较器仍读满度")

func test_tripwire_hooks_power_while_an_entity_touches_the_line() -> void:
	_begin()
	_glass_patch(Vector3i(5, 0, 7), Vector3i(12, 0, 9))
	_place(Vector3i(6, 64, 8), STONE)
	_place(Vector3i(11, 64, 8), STONE)
	_place(Vector3i(7, 64, 8), HOOK, {&"facing": "east"})
	_place(Vector3i(8, 64, 8), TRIPWIRE)
	_place(Vector3i(9, 64, 8), TRIPWIRE)
	_place(Vector3i(10, 64, 8), HOOK, {&"facing": "west"})
	_place(Vector3i(6, 65, 8), LAMP)
	_place(Vector3i(7, 65, 8), LAMP)
	_place(Vector3i(8, 65, 8), LAMP)
	_place(Vector3i(7, 64, 9), WIRE)
	var west := Vector3i(7, 64, 8)
	var east := Vector3i(10, 64, 8)
	var w1 := Vector3i(8, 64, 8)
	var w2 := Vector3i(9, 64, 8)
	var anchor_lamp := Vector3i(6, 65, 8)
	var hook_lamp := Vector3i(7, 65, 8)
	var wire_lamp := Vector3i(8, 65, 8)
	var dust := Vector3i(7, 64, 9)
	_settle()
	_ticks(2)
	assert_true(_flag(west, &"attached") and _flag(east, &"attached"), "两端钩子认出回路")
	assert_true(_flag(w1, &"attached") and _flag(w2, &"attached"), "tripwire 认出回路")
	assert_eq(_prop(w1, &"east"), "true", "tripwire 标出东侧相连")
	assert_eq(_prop(w1, &"west"), "true", "tripwire 标出西侧相连")
	assert_false(_flag(west, &"powered") or _flag(east, &"powered"), "开局钩子不带电")
	assert_eq(_num(dust, &"power"), 0, "开局线不带电")
	var arrow := _stuck_arrow(Vector3(8.3, 64.1, 8.3))
	var on_at := -1
	var off_at := -1
	for i in range(1, 40):
		_ticks(1)
		if on_at < 0 and _flag(east, &"powered"):
			on_at = i
			assert_true(_flag(west, &"powered"), "实体碰到 tripwire：两端钩子同时带电")
			assert_eq(_power(west), 15, "钩子输出 15")
			assert_eq(_num(dust, &"power"), 15, "钩子给相邻红石线 15")
		if on_at > 0 and i == on_at + 1:
			assert_true(_flag(anchor_lamp, &"lit"), "钩子强充能附着块（石块再点亮它上面的灯）")
			assert_true(_flag(hook_lamp, &"lit"), "钩子激活相邻机关")
			assert_false(_flag(wire_lamp, &"lit"), "tripwire 自己不发电")
			arrow.collision_layer = 0
		if on_at > 0 and off_at < 0 and not _flag(east, &"powered"):
			off_at = i
			break
	assert_gt(on_at, 0, "钩子被触发")
	assert_gt(off_at, 0, "实体离开后钩子断电")
	assert_eq(off_at - on_at, 10, "激活时长是 10 刻的整数倍：%d 刻" % (off_at - on_at))
	_ticks(3)
	assert_false(_flag(anchor_lamp, &"lit") or _flag(hook_lamp, &"lit"), "断电后灯灭")
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	_slot(_mc("shears"), 1)
	Mc.world.edit(w2, McBlockState.new(), &"player_break")
	_ticks(3)
	assert_false(_flag(west, &"powered") or _flag(east, &"powered"), "剪刀剪断 tripwire 不触发钩子")
	assert_false(_flag(west, &"attached"), "回路断开后钩子不再 attached")
	_swap(w2, Mc.blocks.state(TRIPWIRE))
	_settle()
	assert_true(_flag(west, &"attached"), "接回去后重新 attached")
	_swap(w2, McBlockState.new())
	var held := 0
	for i in range(1, 30):
		_ticks(1)
		if _flag(west, &"powered"):
			held += 1
	assert_eq(held, 10, "tripwire 被破坏：钩子发 10 刻脉冲（观测到 %d 刻带电）" % held)
	assert_false(_flag(west, &"powered"), "脉冲结束后归零")

func test_sculk_sensor_hears_block_placement_with_distance_strength_and_cooldown() -> void:
	_begin()
	for x in range(6, 11):
		for z in range(3, 10):
			_place(Vector3i(x, 63, z), GLASS)
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(8, 64, 8), SCULK)
	_place(Vector3i(7, 64, 8), WIRE)
	_place(Vector3i(9, 63, 8), LAMP)
	_place(Vector3i(9, 64, 8), LAMP)
	_place(Vector3i(8, 64, 9), COMPARATOR, {&"facing": "south"})
	_place(Vector3i(8, 64, 10), WIRE)
	var sensor := Vector3i(8, 64, 8)
	var wire := Vector3i(7, 64, 8)
	var below := Vector3i(9, 63, 8)
	var beside := Vector3i(9, 64, 8)
	var out := Vector3i(8, 64, 10)
	_settle()
	_ticks(2)
	assert_eq(_prop(sensor, &"sculk_sensor_phase"), "inactive", "开局 inactive")
	_place_by_player(Vector3i(8, 64, 5), STONE)
	var trace: Array = []
	var phases: Array = []
	for i in range(1, 50):
		_ticks(1)
		trace.append(_power(sensor))
		phases.append(_prop(sensor, &"sculk_sensor_phase"))
		if i == 5:
			_place_by_player(Vector3i(8, 64, 4), STONE)
	assert_eq(trace.slice(0, 3).count(-1), 3, "信号每刻走 1 格：3 格远的事件 3 刻后才到 %s" % str(trace.slice(0, 10)))
	assert_eq(trace[3], 10, "到达后激活：距离 3 → max(1, 15 − floor(15 ÷ 8 × 3)) = 10")
	assert_eq(phases[3], "active", "激活态")
	assert_eq(trace.slice(3, 33).count(10), 30, "激活 30 刻 %s" % str(trace.slice(30, 36)))
	assert_eq(trace[33], 0, "第 30 刻后归零")
	assert_eq(phases[33], "cooldown", "之后进入冷却")
	assert_eq(phases[42], "cooldown", "冷却持续中（第 10 刻）")
	assert_eq(phases[43], "inactive", "冷却 10 刻后回到 inactive")
	assert_eq(trace.slice(33).count(0), 16, "激活期间的另一次振动（第 5 刻放置）被忽略，之后不再触发")
	_wake(sensor)
	_ticks(60)
	assert_eq(_num(wire, &"power"), 0, "归零后线也是 0")
	_place_by_player(Vector3i(8, 64, 5), GLASS)
	_ticks(4)
	assert_eq(_power(sensor), 10, "冷却结束后再次收到振动")
	_ticks(1)
	assert_eq(_num(wire, &"power"), 10, "相邻的线拿到同样的强度")
	assert_true(_flag(below, &"lit"), "只强充能下方石块（石块点亮它旁边的灯）")
	assert_true(_flag(beside, &"lit"), "激活相邻机关")
	assert_eq(_num(out, &"power"), 13, "背向它的比较器读的是频率（放置方块 = 13）")
	assert_eq(int(Mc.world.get_block_data(sensor).get("frequency", -1)), 13, "频率存进方块数据")

func test_sculk_sensor_range_strength_and_wool_occlusion() -> void:
	_begin()
	for x in range(6, 11):
		for z in range(0, 10):
			_place(Vector3i(x, 63, z), GLASS)
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(8, 64, 8), SCULK)
	var sensor := Vector3i(8, 64, 8)
	_settle()
	_place_by_player(Vector3i(4, 64, 0), STONE)
	_ticks(12)
	assert_eq(_power(sensor), -1, "8 格外的振动收不到（距离 √128 ≈ 11.3）")
	_place_by_player(Vector3i(8, 64, 0), STONE)
	_ticks(8)
	assert_eq(_power(sensor), -1, "8 格远：信号 8 刻才到")
	_ticks(1)
	assert_eq(_power(sensor), 1, "距离 8：15 − floor(15 ÷ 8 × 8) = 0 → 取下限 1")
	_ticks(60)
	assert_eq(_power(sensor), 0, "冷却结束后归零")
	_place(Vector3i(8, 64, 5), WOOL)
	_settle()
	_place_by_player(Vector3i(8, 64, 4), STONE)
	_ticks(10)
	assert_eq(_power(sensor), 0, "中间隔着羊毛的振动被遮挡")

func test_calibrated_sculk_sensor_filters_by_its_input_side() -> void:
	_begin()
	for x in range(6, 12):
		for z in range(0, 10):
			_place(Vector3i(x, 63, z), GLASS)
	_place(Vector3i(8, 63, 8), STONE)
	_place(Vector3i(9, 63, 8), STONE)
	_place(Vector3i(8, 64, 8), CALIBRATED, {&"facing": "east"})
	_place(Vector3i(9, 64, 8), LEVER)
	var sensor := Vector3i(8, 64, 8)
	var lever := Vector3i(9, 64, 8)
	_settle()
	assert_true(_use(lever), "右键拉杆")
	_place_by_player(Vector3i(8, 64, 4), STONE)
	_ticks(6)
	assert_eq(_power(sensor), -1, "输入侧有 15 的信号时只认频率 15：放置方块（13）被滤掉")
	Mc.events.emit(&"vibration", [Vector3i(8, 64, 4), 15, null])
	var trace: Array = []
	var phases: Array = []
	for i in range(1, 30):
		_ticks(1)
		trace.append(_power(sensor))
		phases.append(_prop(sensor, &"sculk_sensor_phase"))
	assert_eq(trace.slice(0, 3).count(-1), 3, "4 格远：3 刻后还没到（每刻 1 格）")
	assert_eq(trace[3], 12, "距离 4 → 15 − floor(15 ÷ 16 × 4) = 12")
	assert_eq(trace.slice(3, 13).count(12), 10, "校准款激活 10 刻")
	assert_eq(phases[12], "active", "第 10 刻仍是激活态")
	assert_eq(phases[13], "cooldown", "之后冷却")
	assert_eq(phases[22], "cooldown", "冷却第 10 刻")
	assert_eq(phases[23], "inactive", "冷却 10 刻后 inactive")
	assert_true(_use(lever), "拉杆断电")
	_ticks(26)
	assert_eq(_prop(sensor, &"sculk_sensor_phase"), "inactive", "拉杆自己的振动（下电 = 频率 9）也激活了一次，等它冷却完")
	_place_by_player(Vector3i(8, 64, 3), STONE)
	_ticks(6)
	assert_eq(_power(sensor), 11, "输入侧没有信号：任何频率都认；距离 5 → 15 − floor(15 ÷ 16 × 5) = 11")
	assert_eq(int(Mc.world.get_block_data(sensor).get("frequency", -1)), 13, "这次收到的是 13")

func test_vibration_event_is_emitted_by_engine_actions() -> void:
	_begin()
	_place(Vector3i(8, 64, 8), SCULK)
	var heard: Array = []
	Mc.events.on(&"vibration", func(cell: Vector3i, freq: int, _who) -> void: heard.append([cell, freq]))
	p = FX.make_player(self, Vector3(12.5, 70.5, 12.5))
	_settle()
	_place_by_player(Vector3i(8, 64, 12), STONE)
	_ticks(1)
	assert_eq(heard.size(), 1, "放置方块发出一次振动事件")
	if heard.size() == 1:
		assert_eq(int(heard[0][1]), 13, "频率 13（block_place）")
		assert_eq(heard[0][0], Vector3i(8, 64, 12), "位置是被放置的方块")
	Mc.world.edit(Vector3i(8, 64, 12), McBlockState.new(), &"player_break")
	_ticks(1)
	assert_eq(heard.size(), 2, "玩家破坏方块发出振动事件")
	if heard.size() == 2:
		assert_eq(int(heard[1][1]), 12, "频率 12（block_destroy）")
	_place_by_player(Vector3i(8, 64, 14), WOOL)
	_ticks(1)
	assert_eq(heard.size(), 2, "放羊毛不产生振动")
	Mc.world.edit(Vector3i(8, 64, 14), McBlockState.new(), &"player_break")
	_ticks(1)
	assert_eq(heard.size(), 2, "剪掉 / 破坏羊毛不产生振动")
	_place(Vector3i(12, 64, 12), CHEST)
	_settle()
	var box_inv := Mc.world.get_container(Vector3i(12, 64, 12))
	assert_not_null(box_inv, "箱子的库存")
	if box_inv == null:
		return
	var plain: Control = Mc.hud._open_screen(&"chest", box_inv, Vector3i(12, 64, 12))
	_ticks(1)
	assert_eq(heard.size(), 3, "打开普通箱子也发振动")
	if heard.size() == 3:
		assert_eq(heard[2], [Vector3i(12, 64, 12), 10], "container_open = 10，位置是箱子那一格")
	Mc.hud.close(plain)
	_ticks(1)
	assert_eq(heard.size(), 4, "关上箱子发振动")
	if heard.size() == 4:
		assert_eq(heard[3], [Vector3i(12, 64, 12), 9], "container_close = 9")
	var steps = preload("res://mc_engine/internal/player_audio.gd").new()
	steps.stepped(1.0, Mc.world.get_block(Vector3i(8, 63, 8)), Vector3(8.5, 64, 8.5), p)
	assert_eq(heard.size(), 5, "走路发 step 振动")
	if heard.size() == 5:
		assert_eq(heard[4], [Vector3i(8, 64, 8), 1], "step = 1，位置是脚下那一格")
	p._sneak = true
	steps.stepped(1.0, Mc.world.get_block(Vector3i(8, 63, 8)), Vector3(8.5, 64, 8.5), p)
	assert_eq(heard.size(), 5, "潜行玩家的脚步不振动")
	p._sneak = false
	_place(Vector3i(8, 64, 10), LEVER)
	_settle()
	assert_true(_use(Vector3i(8, 64, 10)), "右键拉杆")
	_ticks(1)
	assert_true(heard.has([Vector3i(8, 64, 10), 10]), "拉下拉杆：block_activate = 10 %s" % str(heard))
	assert_true(_use(Vector3i(8, 64, 10)), "拉回拉杆")
	_ticks(1)
	assert_true(heard.has([Vector3i(8, 64, 10), 9]), "拉回拉杆：block_deactivate = 9")
	var rules := FX.push_rules({"vibration_frequencies": {}})
	_rules.append(rules)
	_place_by_player(Vector3i(8, 64, 13), STONE)
	_ticks(1)
	assert_eq(heard.size(), 7, "频率表为空时引擎不产生振动")
