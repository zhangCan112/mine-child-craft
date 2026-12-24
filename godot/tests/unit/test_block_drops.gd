extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"
const N := 10000

var _state: Dictionary = {}

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	Mc.events.off_all(self)
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _st(id: StringName) -> McBlockState:
	return Mc.blocks.state(id)

func _tool(id: StringName) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.count = 1
	return s

func _sample(id: StringName, tool: McStack, n: int) -> Dictionary:
	var cb := Mc.hooks.get_hook(&"block_drops")
	assert_true(cb.is_valid(), "block_drops 钩子已注册")
	var counts: Dictionary = {}
	var totals: Dictionary = {}
	for i in range(n):
		for d_v in cb.call(_st(id), tool, &"player_break"):
			var d: McStack = d_v
			counts[d.item_id] = int(counts.get(d.item_id, 0)) + 1
			totals[d.item_id] = int(totals.get(d.item_id, 0)) + d.count
	return {"counts": counts, "totals": totals}

func _pct(res: Dictionary, id: StringName) -> float:
	return 100.0 * float(int((res["counts"] as Dictionary).get(id, 0))) / float(N)

func test_oak_leaves_distribution() -> void:
	var res := _sample(&"minecraft:oak_leaves", McStack.new(), N)
	assert_almost_eq(_pct(res, &"minecraft:oak_sapling"), 5.0, 2.0, "树苗 5% ±2pp")
	assert_almost_eq(_pct(res, &"minecraft:stick"), 2.0, 2.0, "木棍 2% ±2pp")
	assert_almost_eq(_pct(res, &"minecraft:apple"), 0.5, 2.0, "苹果 0.5% ±2pp")
	assert_true(int((res["totals"] as Dictionary).get(&"minecraft:stick", 0))
		>= int((res["counts"] as Dictionary).get(&"minecraft:stick", 0)), "木棍 1-2 根")

func test_gravel_flint() -> void:
	var res := _sample(&"minecraft:gravel", McStack.new(), N)
	assert_almost_eq(_pct(res, &"minecraft:flint"), 10.0, 2.0, "燧石 10% ±2pp")
	var total := _pct(res, &"minecraft:flint") + _pct(res, &"minecraft:gravel")
	assert_almost_eq(total, 100.0, 2.0, "燧石/砂砾互斥合计 100%")

func test_coal_ore() -> void:
	var res := _sample(&"minecraft:coal_ore", _tool(&"minecraft:wooden_pickaxe"), 500)
	assert_eq(int((res["counts"] as Dictionary).get(&"minecraft:coal", 0)), 500, "煤 ×1 / 次")
	var totals: Dictionary = res["totals"]
	assert_eq(int(totals.get(&"minecraft:coal", 0)), 500, "每次恰 1 根煤")
	var hand := _sample(&"minecraft:coal_ore", McStack.new(), 100)
	assert_true((hand["counts"] as Dictionary).is_empty(), "徒手煤矿 → 无掉落")
	var xcb := Mc.hooks.get_hook(&"xp_reward")
	for i in range(200):
		var xp := int(xcb.call({"block": Vector3i.ZERO, "state": _st(&"minecraft:coal_ore")}, {}))
		assert_true(xp >= 0 and xp <= 2, "煤矿 xp ∈ [0,2]")
	var iron := _sample(&"minecraft:coal_ore", _tool(&"minecraft:iron_pickaxe"), 50)
	assert_eq(int((iron["counts"] as Dictionary).get(&"minecraft:coal", 0)), 50, "铁镐挖煤同样掉落")

func test_diamond_ore() -> void:
	var res := _sample(&"minecraft:diamond_ore", _tool(&"minecraft:diamond_pickaxe"), 500)
	assert_eq(int((res["counts"] as Dictionary).get(&"minecraft:diamond", 0)), 500, "钻镐 → 钻石")
	var stone_res := _sample(&"minecraft:diamond_ore", _tool(&"minecraft:stone_pickaxe"), 100)
	assert_true((stone_res["counts"] as Dictionary).is_empty(), "石镐 tier 1 < 需求 2 → 无掉落")
	var xcb := Mc.hooks.get_hook(&"xp_reward")
	for i in range(200):
		var xp := int(xcb.call({"block": Vector3i.ZERO, "state": _st(&"minecraft:diamond_ore")}, {}))
		assert_true(xp >= 3 and xp <= 7, "钻矿 xp ∈ [3,7]")

func test_self_fallback_and_stone() -> void:
	var cb := Mc.hooks.get_hook(&"block_drops")
	var dirt: Array = cb.call(_st(&"minecraft:dirt"), McStack.new(), &"player_break")
	assert_eq(dirt.size(), 1, "表缺 → 自身物品")
	assert_eq((dirt[0] as McStack).item_id, &"minecraft:dirt", "泥土掉泥土")
	var stone := _sample(&"minecraft:stone", _tool(&"minecraft:wooden_pickaxe"), 200)
	assert_eq(int((stone["counts"] as Dictionary).get(&"minecraft:cobblestone", 0)), 200,
		"木镐挖石 → 圆石")
	var hand_stone := _sample(&"minecraft:stone", McStack.new(), 50)
	assert_true((hand_stone["counts"] as Dictionary).is_empty(), "徒手挖石 → 无掉落")
	var none: Array = cb.call(_st(&"minecraft:bedrock"), _tool(&"minecraft:diamond_pickaxe"), &"player_break")
	assert_true(none.is_empty(), "基岩无掉落")

func test_needs_tool_blocks_gate_their_self_drop() -> void:
	var cases := [
		[&"minecraft:iron_block", &"minecraft:wooden_pickaxe", false],
		[&"minecraft:iron_block", &"minecraft:stone_pickaxe", true],
		[&"minecraft:iron_block", &"minecraft:stone_axe", false],
		[&"minecraft:iron_block", &"", false],
		[&"minecraft:copper_block", &"minecraft:wooden_pickaxe", false],
		[&"minecraft:copper_block", &"minecraft:stone_pickaxe", true],
		[&"minecraft:copper_bulb", &"minecraft:stone_pickaxe", true],
		[&"minecraft:lightning_rod", &"minecraft:wooden_pickaxe", false],
		[&"minecraft:lightning_rod", &"minecraft:stone_pickaxe", true],
		[&"minecraft:gold_block", &"minecraft:stone_pickaxe", false],
		[&"minecraft:gold_block", &"minecraft:iron_pickaxe", true],
		[&"minecraft:diamond_block", &"minecraft:stone_pickaxe", false],
		[&"minecraft:diamond_block", &"minecraft:iron_pickaxe", true],
	]
	for c: Array in cases:
		var tool := McStack.new() if c[1] == &"" else _tool(c[1])
		var drops: Array = Mc.hooks.get_hook(&"block_drops").call(_st(c[0]), tool, &"player_break")
		assert_eq(drops.size() == 1 and (drops[0] as McStack).item_id == c[0], c[2],
			"%s + %s" % [c[0], c[1]])
